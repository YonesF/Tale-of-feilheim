/**
 * Player controller (T-006, D-026): owns the player's movement, jump, dash,
 * swing, afterimage and animation state behind a narrow, Node-safe interface.
 * No browser globals at import time; side effects go through PlayerHost.
 */
import type { Action, Renderer } from '../engine/core.ts';
import type { Body } from '../engine/physics.ts';
import { BLADE } from '../data/player.ts';
import type { Box } from '../combat/types.ts';
import type { Sfx } from '../../scripts/sound.ts';

export interface PlayerAttack {
  t: number;
  dir: number;
  hit: Set<object>;
  struck: boolean;
}

export interface PlayerDash {
  t: number;
  dir: number;
}

export interface PlayerAnim {
  name: string;
  frame: number;
  t: number;
}

export interface PlayerGhost {
  key: string;
  x: number;
  y: number;
  flip: boolean;
  life: number;
}

/** Minimal read-only input slice read by the player controller. */
export interface PlayerInput {
  isDown(a: Action): boolean;
  wasPressed(a: Action): boolean;
}

/** Side-effect and modifier host provided by Game (stubbed in Node tests). */
export interface PlayerHost {
  sfx(name: Sfx): void;
  landingDust(x: number, y: number): void;
  dashBurst(x: number, y: number): void;
  onTriedStrike(): void;
  onTriedDash(): void;
  hasRelic(id: string): boolean;
  hasWindBlessing(): boolean;
}

export class PlayerController {
  /** Shared physics body (exact same object exposed as Game.player). */
  readonly body: Body;
  readonly host: PlayerHost;

  facing = 1;
  coyote = 0;
  buffer = 0;
  atk: PlayerAttack | null = null;
  atkBuffer = 0;
  dash: PlayerDash | null = null;
  dashBuffer = 0;
  dashCd = 0;
  dashShield = 0;
  airDash = true;
  anim: PlayerAnim = { name: 'idle', frame: 0, t: 0 };
  ghosts: PlayerGhost[] = [];
  ghostT = 0;

  constructor(body: Body, host: PlayerHost) {
    this.body = body;
    this.host = host;
  }

  /** The blade's reach: exactly the drawn crescent (fx.slash spans 1-31px from the spine). */
  bladeBox(dir: number): Box {
    const p = this.body;
    const cx = p.x + p.w / 2;
    return {
      x: dir > 0 ? cx + BLADE.box.offsetX : cx - BLADE.box.leftOffsetX,
      y: p.y + BLADE.box.offsetY,
      w: BLADE.box.width,
      h: BLADE.box.height,
    };
  }

  /** Clears only afterimages on area build. */
  clearGhosts(): void {
    this.ghosts = [];
  }

  /** Clears in-flight attack and dash on area entry (cooldowns, buffers, facing and anim carry over). */
  clearActionsOnEnter(): void {
    this.atk = null;
    this.dash = null;
  }

  /** Clears in-flight attack and dash when taking damage. */
  clearActionsOnHurt(): void {
    this.atk = null;
    this.dash = null;
  }

  /** Clears only an in-flight attack (e.g. shove). */
  clearAttack(): void {
    this.atk = null;
  }

  /** Clears in-flight attack, dash and dash shield on death or scripted defeat. */
  clearActionsOnDeath(): void {
    this.atk = null;
    this.dash = null;
    this.dashShield = 0;
  }
}

export type { Renderer };
