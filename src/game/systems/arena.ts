/**
 * Boss arena state and Forgotten Guardian boss flow (T-026, D-030): owns the
 * shared arena phase and portcullis gate map plus the Guardian's lock-in,
 * body block, shockwaves, victory sequence and drawing behind a narrow,
 * Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim or world/areas.ts.
 */
import type { Body, TileMap } from '../engine/physics.ts';
import type { Feel } from '../engine/feel.ts';
import type { Guardian } from '../combat/foes.ts';
import type { PlayerController } from './player.ts';
import type { PlayerCombat } from './combat.ts';
import type { SaveV1 } from './save.ts';
import type { Sfx } from '../../scripts/sound.ts';

export type ArenaPhase = 'idle' | 'intro' | 'fight' | 'won';

export interface GateState {
  closed: boolean;
  k: number;
}

export interface Shock {
  x: number;
  y: number;
  dir: number;
  t: number;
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
  showTitle(title: string, subtitle: string): void;
  showBoss(name: string, frac: number): void;
  hideBoss(): void;
  writeSave(): void;
  unlockGuardian(): void;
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
  readonly save: SaveV1;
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
    save: SaveV1,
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

  /** Attaches the Forgotten Guardian spawned in buildArea(). */
  attachGuardian(guardian: Guardian, onDefeat: () => void): void {
    guardian.onDefeat = onDefeat;
    this.boss = guardian;
  }

  /** Pushes a new ground shockwave onto the current shocks array (World.shock). */
  spawnShock(x: number, y: number, dir: number): void {
    this.shocks.push({ x, y, dir, t: 0 });
  }
}
