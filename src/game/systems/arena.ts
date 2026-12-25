/**
 * Boss arena state and Forgotten Guardian boss flow (T-026, D-030): owns the
 * shared arena phase and portcullis gate map plus the Guardian's lock-in,
 * body block, shockwaves, victory sequence and drawing behind a narrow,
 * Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim or world/areas.ts.
 */
import { Cell, type Body, type TileMap } from '../engine/physics.ts';
import type { Renderer } from '../engine/core.ts';
import type { Feel } from '../engine/feel.ts';
import type { Lighting } from '../engine/light.ts';
import { GUARDIAN } from '../data/feilheim.ts';
import { overlap } from '../combat/types.ts';
import type { Guardian } from '../combat/foes.ts';
import type { PlayerController } from './player.ts';
import type { PlayerCombat } from './combat.ts';
import type { Save } from './save.ts';
import type { Sfx } from '../../scripts/sound.ts';

export type ArenaPhase = 'idle' | 'intro' | 'fight' | 'won';

/** The share of its health at which the Guardian changes, notched into its bar. */
const PHASES = [1 / GUARDIAN.phase2HpDivisor];

export interface GateState {
  closed: boolean;
  k: number;
}

export interface Shock {
  x: number;
  y: number;
  dir: number;
  t: number;
  /** Who threw it: a shock dies with the one that threw it (BUG-011). */
  from?: { readonly dead: boolean } | null;
}

export interface ArenaDef {
  trigger: number;
  gates: readonly [number, number];
  rows: readonly [number, number];
}

/** Side-effect and live game-state host provided by Game (stubbed in Node tests). */
export interface ArenaHost {
  sfx(name: Sfx): void;
  /** Portcullis landing burst (Game supplies STONE and applies reduced-motion count halving). */
  stoneBurst(x: number, y: number, n: number, speed: number, kind: 1, life: number): void;
  emitParticle(x: number, y: number, vx: number, vy: number, life: number, color: string, size: number, kind: 0): void;
  showTitle(title: string, subtitle: string, tone?: 'triumph'): void;
  showBoss(name: string, frac: number, marks?: readonly number[]): void;
  hideBoss(): void;
  writeSave(): void;
  unlockGuardian(): void;
  /** The Guardian was beaten in a fight (T-075: its lump XP and bonus point, paid once per save). */
  bossWon?(): void;
  relicFrom(x: number, y: number): void;
  later(fn: () => void, ms: number): void;
  spawnCryptPortal(animate: boolean): void;
  solidAt(x: number, y: number): boolean;
  playerActive(): boolean;
  currentArena(): ArenaDef | undefined;
  currentMap(): TileMap;
  currentCells(): Uint8Array;
}

export class BossArena {
  readonly body: Body;
  readonly pc: PlayerController;
  readonly combat: PlayerCombat;
  readonly feel: Feel;
  readonly save: Save;
  readonly tileSize: number;
  readonly host: ArenaHost;

  arena: ArenaPhase = 'idle';
  gates = new Map<number, GateState>();
  boss: Guardian | null = null;
  shocks: Shock[] = [];

  constructor(
    body: Body,
    pc: PlayerController,
    combat: PlayerCombat,
    feel: Feel,
    save: Save,
    tileSize: number,
    host: ArenaHost,
  ) {
    this.body = body;
    this.pc = pc;
    this.combat = combat;
    this.feel = feel;
    this.save = save;
    this.tileSize = tileSize;
    this.host = host;
  }

  /** Clears portcullis gates at the start of buildArea(). */
  clearGates(): void {
    this.gates.clear();
  }

  /** Sets initial arena phase and gate states during buildArea(), before the tile scan. */
  setupArea(areaId: string, arena: ArenaDef | undefined): void {
    this.arena = areaId === 'crypt' && this.save.progress.flags.guardian ? 'won' : 'idle';
    if (arena) {
      // The way in stays open until the fight starts; in the crypt the way out opens when the Guardian falls.
      this.gates.set(arena.gates[0], { closed: false, k: 0 });
      const lockExit = areaId === 'crypt' ? !this.save.progress.flags.guardian : false;
      this.gates.set(arena.gates[1], { closed: lockExit, k: lockExit ? 1 : 0 });
    }
  }

  /** Clears the Guardian reference and active shockwaves before spawning area entities. */
  clearBossAndShocks(): void {
    this.boss = null;
    this.shocks = [];
  }

  /** Attaches the Forgotten Guardian spawned in buildArea() and wires its victory hook. */
  attachGuardian(guardian: Guardian): void {
    guardian.onDefeat = () => this.winBoss();
    this.boss = guardian;
  }

  /** The Guardian has fallen and its win is not settled yet: no leaving now, or the win is lost (BUG-016). */
  get settling(): boolean {
    return Boolean(this.boss?.settling && this.arena === 'fight');
  }

  /** Pushes a new ground shockwave onto the current shocks array (World.shock). */
  spawnShock(x: number, y: number, dir: number, from: { readonly dead: boolean } | null = null): void {
    this.shocks.push({ x, y, dir, t: 0, from });
  }

  /** Closes or opens a portcullis column; closing turns its cells Solid immediately. */
  setGate(col: number, closed: boolean): void {
    const g = this.gates.get(col);
    if (!g || g.closed === closed) return;
    g.closed = closed;
    const a = this.host.currentArena();
    // Solid the moment it starts to fall; open once it has lifted halfway.
    if (closed && a) {
      const cols = this.host.currentMap().cols;
      const cells = this.host.currentCells();
      for (let r = a.rows[0]; r <= a.rows[1]; r++) cells[r * cols + col] = Cell.Solid;
    }
    this.host.sfx('gate');
    this.feel.shake(0.2);
  }

  /** Advances every arena portcullis gate in map order on scaled dt. */
  updateGates(dt: number, arena: ArenaDef, map: TileMap, cells: Uint8Array): void {
    const T = this.tileSize;
    for (const [col, g] of this.gates) {
      const was = g.k;
      g.k = g.closed ? Math.min(1, g.k + dt * 3) : Math.max(0, g.k - dt * 1.6);
      if (!g.closed && was >= 0.5 && g.k < 0.5) {
        for (let r = arena.rows[0]; r <= arena.rows[1]; r++) cells[r * map.cols + col] = Cell.Air;
      }
      if (g.closed && was < 1 && g.k >= 1) {
        this.host.stoneBurst(col * T + 8, (arena.rows[1] + 1) * T - 2, 6, 50, 1, 0.5);
      }
    }
  }

  /** Runs the Forgotten Guardian half of updateArena(): lock-in and boss bar refresh. */
  updateGuardian(arena: ArenaDef): void {
    const boss = this.boss;
    if (!boss) return;
    const p = this.body;
    if (this.arena === 'idle' && !boss.dead && p.x > arena.trigger && this.host.playerActive()) {
      this.arena = 'fight';
      this.setGate(arena.gates[0], true);
      boss.wake();
      this.host.showTitle('The Forgotten Guardian', 'Last of the Ember Order');
    }
    if (this.arena === 'fight' && !this.combat.dying) this.showBar();
  }

  showBar(): void {
    const { boss } = this;
    if (boss) this.host.showBoss('The Forgotten Guardian', boss.hp / boss.maxHp, PHASES);
  }

  /**
   * The Guardian is a wall of armour: you cannot stroll through it or hide
   * behind it, only dash past (the dash's i-frames carry you through).
   */
  blockByBoss(): void {
    const boss = this.boss;
    if (!boss || boss.dead || !boss.awake || boss.state === 'charge' || this.pc.dash || !this.host.playerActive()) return;
    const hb = boss.hurtbox();
    if (!hb) return;
    const p = this.body;
    if (p.x + p.w <= hb.x || p.x >= hb.x + hb.w || p.y + p.h <= hb.y + 6 || p.y >= hb.y + hb.h) return;
    const toLeft = p.x + p.w / 2 < boss.x;
    const x = toLeft ? hb.x - p.w : hb.x + hb.w;
    // Never shove the wanderer into a wall; if the way is shut, let them overlap.
    const probe = toLeft ? x + 1 : x + p.w - 1;
    if (this.host.solidAt(probe, p.y + 2) || this.host.solidAt(probe, p.y + p.h - 2)) return;
    p.x = x;
    if (toLeft ? p.vx > 0 : p.vx < 0) p.vx = 0;
  }

  /** Advances ground shockwaves in array order on scaled dt, then filters expired ones. */
  updateShocks(sdt: number): void {
    for (const s of this.shocks) {
      const sw = GUARDIAN.shockwave;
      if (s.from?.dead) {
        s.t = 99;
        continue;
      }
      s.t += sdt;
      s.x += s.dir * sw.speed * sdt;
      if (this.host.solidAt(s.x + s.dir * sw.box.halfWidth, s.y - 4)) s.t = 99;
      if (
        s.t < sw.duration &&
        overlap({ x: s.x - sw.box.halfWidth, y: s.y - sw.box.height, w: sw.box.width, h: sw.box.height }, this.combat.hurtBox())
      ) {
        this.combat.hurtPlayer(sw.damage, s.x - s.dir * 10);
      }
      if (Math.random() < sdt * 30) this.host.emitParticle(s.x, s.y - 2, -s.dir * 20, -20, 0.4, '#f6b462', 1, 0);
    }
    if (this.shocks.length) this.shocks = this.shocks.filter((s) => s.t < GUARDIAN.shockwave.duration);
  }

  /** Settles the Forgotten Guardian's defeat in exact order. */
  winBoss(): void {
    const a = this.host.currentArena();
    this.arena = 'won';
    this.save.progress.flags.guardian = true;
    this.host.writeSave();
    this.host.unlockGuardian();
    this.host.bossWon?.();
    this.feel.slowmo(0.9, 0.35);
    this.host.showTitle('Rest now, Guardian', 'The gate is open', 'triumph');
    if (a) {
      this.setGate(a.gates[0], false);
      this.setGate(a.gates[1], false);
    }
    if (this.boss) this.host.relicFrom(this.boss.x, this.boss.y - 30);
    this.host.later(() => this.host.hideBoss(), 1400);
    // After a brief beat of silence, the ancient golden memory portal awakens in the chamber!
    this.host.later(() => this.host.spawnCryptPortal(true), 1200);
  }

  /** Draws visible non-Aurelheim arena portcullises in map order. */
  drawGates(r: Renderer, arena: ArenaDef | undefined, camX: number, camY: number): void {
    if (!arena) return;
    const T = this.tileSize;
    const w = r.w;
    for (const [col, g] of this.gates) {
      if (!(col * T > camX - T && col * T < camX + w + T) || g.k <= 0) continue;
      const x = col * T - camX;
      const top = arena.rows[0] * T - camY;
      const height = (arena.rows[1] - arena.rows[0] + 1) * T;
      const shown = Math.round(height * g.k);
      const ctx = r.ctx;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, top, T, shown + 4);
      ctx.clip();
      for (let yy = top + shown - height; yy < top + shown; yy += T) r.draw('tile.gate', x, yy);
      r.draw('tile.gate-foot', x, top + shown);
      ctx.restore();
    }
  }

  /** Draws ground shockwaves after foes in render(). */
  drawShocks(r: Renderer, camX: number, camY: number): void {
    for (const s of this.shocks) r.drawFeet(`fx.shock.${Math.floor(s.t * 14) % 3}`, s.x - camX, s.y - camY + 1, s.dir < 0);
  }

  /** Adds shockwave lights to the crypt darkness pass after loot lights. */
  addShockLights(L: Lighting, camX: number, camY: number): void {
    for (const s of this.shocks) L.light(s.x - camX, s.y - 6 - camY, 22, 0.8);
  }
}
