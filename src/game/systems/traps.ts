/**
 * Level traps, pit return and safe-footing capture (T-025, D-029): owns
 * crumbling slabs, spike pits, timed spikes and pendulum collision helpers
 * behind a narrow, Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim or world/areas.ts.
 */
import type { Body } from '../engine/physics.ts';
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
  }
}
