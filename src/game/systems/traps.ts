/**
 * Level traps, pit return and safe-footing capture (T-025, D-029): owns
 * crumbling slabs, spike pits, timed spikes and pendulum collision helpers
 * behind a narrow, Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim or world/areas.ts.
 */
import { Cell, type Body, type TileMap } from '../engine/physics.ts';
import type { Renderer } from '../engine/core.ts';
import type { Lighting } from '../engine/light.ts';
import { PLAYER_HEALTH } from '../data/player.ts';
import { overlap } from '../combat/types.ts';
import type { PlayerCombat } from './combat.ts';
import type { Sfx } from '../../scripts/sound.ts';

export interface Crumble {
  c: number;
  r: number;
  /** 0 whole, 1 cracking under you, 2 fallen. */
  state: 0 | 1 | 2;
  t: number;
}

export interface SpikeTile {
  c: number;
  r: number;
  timed: boolean;
}

export interface PendulumTarget {
  kind: string;
  x: number;
  y: number;
  amp?: number;
  period?: number;
  offset?: number;
  len?: number;
}

/** Side-effect and live game-state host provided by Game (stubbed in Node tests). */
export interface TrapsHost {
  sfx(name: Sfx): void;
  /** Stone crumble burst (Game supplies STONE and applies reduced-motion count halving). */
  stoneBurst(x: number, y: number, n: number, speed: number, kind: 4, life: number): void;
  readonly time: number;
  playerActive(): boolean;
  startPitFade(onBlack: () => void): void;
  snapPrev(x: number, y: number): void;
}

export class Traps {
  readonly body: Body;
  readonly combat: PlayerCombat;
  readonly tileSize: number;
  readonly host: TrapsHost;

  /** Crumbling slabs in tile order (row by row). */
  crumbles: Crumble[] = [];
  /** Pit spikes and timed spikes in tile order (row by row). */
  spikes: SpikeTile[] = [];
  /** Last solid footing recorded for pit returns (assignable for harness setup). */
  safe = { x: 0, y: 0 };
  /** Where the area was entered: the footing a pit return falls back to once the last one is dug away. */
  entry = { x: 0, y: 0 };
  /** True while a pit-return fade is running in (assignable for harness setup). */
  returning = false;

  constructor(body: Body, combat: PlayerCombat, tileSize: number, host: TrapsHost) {
    this.body = body;
    this.combat = combat;
    this.tileSize = tileSize;
    this.host = host;
  }

  /** Empties slabs and spikes at the start of buildArea(). */
  clearForArea(): void {
    this.spikes = [];
    this.crumbles = [];
  }

  /** Adds a crumbling slab in tile-scan order during buildArea(). */
  addCrumble(c: number, r: number): void {
    this.crumbles.push({ c, r, state: 0, t: 0 });
  }

  /** Adds a spike tile in tile-scan order during buildArea(). */
  addSpike(c: number, r: number, timed: boolean): void {
    this.spikes.push({ c, r, timed });
  }

  /** Clears returning during enter() after combat/controller clears. */
  clearReturningOnEnter(): void {
    this.returning = false;
  }

  /** Resets safe footing to a fresh object at the spawn position during enter(). */
  setSafeOnEnter(x: number, y: number): void {
    this.safe = { x, y };
    this.entry = { x, y };
  }

  /**
   * A tile was dug or set down (T-055). If it lies under or within the last safe footing, that footing is gone,
   * and a pit return falls back to where the area was entered rather than over open air (BUG-007).
   */
  tileChanged(c: number, r: number): void {
    const s = this.safe;
    const p = this.body;
    const T = this.tileSize;
    const l = Math.floor((s.x + 1) / T);
    const rr = Math.floor((s.x + p.w - 1) / T);
    const top = Math.floor(s.y / T);
    const feet = Math.floor((s.y + p.h + 1) / T);
    if (c >= l && c <= rr && r >= top && r <= feet) this.safe = { ...this.entry };
  }

  /** Timed spikes: 0 sheathed, 1 rising (warning) or retracting, 2 bared. */
  spikePhase(c: number): 0 | 1 | 2 {
    const t = (this.host.time + c * 0.04) % 2.4;
    return t < 1.1 ? 0 : t < 1.5 ? 1 : t < 2.3 ? 2 : 1;
  }

  /** Pendulum blade head (cutting edge centre) and its angle. */
  bladeHead(e: Pick<PendulumTarget, 'x' | 'y' | 'amp' | 'period' | 'offset' | 'len'>): [number, number, number] {
    const a = (e.amp ?? 0.8) * Math.sin((this.host.time / (e.period ?? 2) + (e.offset ?? 0)) * Math.PI * 2);
    const len = (e.len ?? 80) + 8;
    return [e.x + Math.sin(a) * len, e.y + Math.cos(a) * len, a];
  }

  /** Record solid footing only when both feet are clear of spike tiles. */
  recordSafeFooting(map: TileMap, cells: Uint8Array): void {
    const p = this.body;
    if (p.grounded && !this.returning && !this.combat.dying) {
      const T = this.tileSize;
      const row = Math.floor((p.y + p.h + 1) / T);
      const l = Math.floor((p.x + 1) / T);
      const rr = Math.floor((p.x + p.w - 1) / T);
      const cols = map.cols;
      if (row < map.rows && cells[row * cols + l] === Cell.Solid && cells[row * cols + rr] === Cell.Solid) {
        // The pit floor is solid too. This runs before damage, so even a shielded
        // landing or a retracted spike must leave the last safe position intact.
        if (this.spikes.some(s => s.r === row - 1 && s.c >= l && s.c <= rr)) return;
        this.safe.x = p.x;
        this.safe.y = p.y;
      }
    }
  }

  /** Advances crumbling slabs (crack, fall, return) on scaled dt in tile order. */
  updateSlabs(dt: number, map: TileMap, cells: Uint8Array): void {
    const p = this.body;
    const T = this.tileSize;
    const cols = map.cols;
    // Crumbling slabs: crack under your weight, fall, return.
    for (const s of this.crumbles) {
      s.t += dt;
      const onIt = p.grounded && Math.abs(p.y + p.h - s.r * T) < 1.5 && p.x + p.w > s.c * T && p.x < s.c * T + T;
      if (s.state === 0 && onIt) {
        s.state = 1;
        s.t = 0;
        this.host.sfx('crumble');
        // Both halves of a two-tile slab go together.
        for (const o of this.crumbles)
          if (o !== s && o.r === s.r && Math.abs(o.c - s.c) === 1 && o.state === 0) {
            o.state = 1;
            o.t = 0;
          }
      } else if (s.state === 1 && s.t > 0.5) {
        s.state = 2;
        s.t = 0;
        cells[s.r * cols + s.c] = Cell.Air;
        this.host.stoneBurst(s.c * T + 8, s.r * T + 4, 6, 50, 4, 0.8);
      } else if (s.state === 2 && s.t > 3) {
        const blocked = p.x + p.w > s.c * T && p.x < s.c * T + T && p.y < s.r * T + 8 && p.y + p.h > s.r * T;
        if (!blocked) {
          s.state = 0;
          s.t = 0;
          cells[s.r * cols + s.c] = Cell.OneWay;
        }
      }
    }
  }

  /** Resolves spike pits, timed spikes and pendulums when the player is active and not returning. */
  updateHazards(ents: readonly PendulumTarget[]): void {
    if (!this.host.playerActive() || this.returning) return;
    const p = this.body;
    const T = this.tileSize;
    const box = this.combat.hurtBox();
    // Spikes: pits send you back to solid ground; timed spikes bounce you off.
    for (const s of this.spikes) {
      if (s.timed && this.spikePhase(s.c) !== 2) continue;
      if (!overlap(box, { x: s.c * T + 2, y: s.r * T + 8, w: T - 4, h: 8 })) continue;
      if (s.timed) {
        if (this.combat.vulnerable) {
          this.combat.hurtPlayer(PLAYER_HEALTH.hazards.spikeDamage, s.c * T + 8);
          p.vy = -PLAYER_HEALTH.hazards.timedSpikeBounceVy;
        }
      } else {
        const wasAlive = this.combat.hp > 0;
        if (this.combat.vulnerable || this.combat.inv > 0) {
          if (this.combat.vulnerable) this.combat.hurtPlayer(PLAYER_HEALTH.hazards.spikeDamage, s.c * T + 8);
          if (wasAlive && this.combat.hp > 0) this.pitReturn();
        }
      }
      break;
    }
    // Pendulums.
    for (const e of ents) {
      if (e.kind !== 'blade' || Math.abs(e.x - p.x) > 140) continue;
      const [hx, hy] = this.bladeHead(e);
      const nx = Math.max(box.x, Math.min(hx, box.x + box.w));
      const ny = Math.max(box.y, Math.min(hy, box.y + box.h));
      if (Math.hypot(hx - nx, hy - ny) < PLAYER_HEALTH.hazards.pendulumHitRadius && this.combat.vulnerable) {
        // Knocked along with the swing.
        const moving = Math.sign(Math.cos((this.host.time / (e.period ?? 2) + (e.offset ?? 0)) * Math.PI * 2)) || 1;
        this.combat.hurtPlayer(PLAYER_HEALTH.hazards.pendulumDamage, hx - moving * 20);
      }
    }
  }

  /** Starts a fast fade that returns the player to the last recorded solid footing. */
  pitReturn(): void {
    this.returning = true;
    this.host.startPitFade(() => {
      const p = this.body;
      p.x = this.safe.x;
      p.y = this.safe.y;
      p.vx = 0;
      p.vy = 0;
      this.host.snapPrev(p.x, p.y);
      this.returning = false;
    });
  }

  /** Draws crumbling slabs (whole, cracking wobble, falling drop, fading return) culled to view. */
  drawSlabs(r: Renderer, camX: number, camY: number, reduced: boolean): void {
    const T = this.tileSize;
    const w = r.w;
    const time = this.host.time;
    for (const s of this.crumbles) {
      if (!(s.c * T > camX - T && s.c * T < camX + w + T)) continue;
      const x = s.c * T - camX;
      const y = s.r * T - camY;
      if (s.state === 0) r.draw('tile.crumble-0', x, y);
      else if (s.state === 1) r.draw(s.t > 0.25 ? 'tile.crumble-2' : 'tile.crumble-1', x + (reduced ? 0 : Math.round(Math.sin(time * 60 + s.c))), y);
      else if (s.t < 0.5) r.draw('tile.crumble-2', x, y + s.t * s.t * 400, false, 1 - s.t * 2);
      else if (s.t > 2.6) r.draw('tile.crumble-0', x, y, false, Math.min(1, (s.t - 2.6) / 0.4) * 0.5);
    }
  }

  /** Adds lit top-edge rims in the crypt darkness pass for non-fallen slabs in view. */
  drawRims(L: Lighting, camX: number, camY: number, viewW: number, rim: number): void {
    const T = this.tileSize;
    for (const s of this.crumbles)
      if (s.state < 2 && s.c * T + T > camX && s.c * T < camX + viewW) L.edge(s.c * T + 1 - camX, s.r * T - camY, T - 2, rim);
  }
}
