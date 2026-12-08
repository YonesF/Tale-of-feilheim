/**
 * Player combat system (T-023, D-027): owns the player's health, ward,
 * invulnerability, stun, flash and death state plus damage, shove, death and
 * blade resolution behind a narrow, Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim.
 */
import type { Body } from '../engine/physics.ts';
import type { Feel } from '../engine/feel.ts';
import { PLAYER_BODY, PLAYER_HEALTH } from '../data/player.ts';
import type { Box } from '../combat/types.ts';
import type { PlayerController } from './player.ts';
import type { Sfx } from '../../scripts/sound.ts';

const BLOOD = ['#c45a47', '#a6443c', '#873838'] as const;

/** Side-effect and game-state host provided by Game (stubbed in Node tests). */
export interface CombatHost {
  sfx(name: Sfx): void;
  burst(x: number, y: number, n: number, colors: readonly string[], speed: number, kind?: 1 | 3 | 4, life?: number): void;
  flinchHud(): void;
  hideBossBar(): void;
  showDeathTitle(title: string, subtitle: string): void;
  playerActive(): boolean;
  readonly returning: boolean;
  hasRelic(id: string): boolean;
  /** Handles a lethal hit if the player is in the Aldric fight; returns true if handled. */
  tryAldricDefeat(): boolean;
}

export class PlayerCombat {
  /** Shared physics body (exact same object exposed as Game.player). */
  readonly body: Body;
  readonly pc: PlayerController;
  readonly feel: Feel;
  readonly host: CombatHost;

  hp: number = PLAYER_HEALTH.baseMaxHearts;
  /** Extra hearts from the Blessing of Embers, lost first. */
  ward = 0;
  inv = 0;
  hurtT = 0;
  /** Thrown back without harm (the Guardian's roar, Sentinel block, Aldric aegis). */
  shoveT = 0;
  hurtFlash = 0;
  dying: { t: number } | null = null;

  constructor(body: Body, pc: PlayerController, feel: Feel, host: CombatHost) {
    this.body = body;
    this.pc = pc;
    this.feel = feel;
    this.host = host;
  }

  /** Live vulnerability check (never cached per frame). */
  get vulnerable(): boolean {
    return this.inv <= 0 && this.pc.dashShield <= 0 && this.host.playerActive() && !this.host.returning;
  }

  /** Fresh hurtbox for the current body position (callers may hold across hits). */
  hurtBox(): Box {
    const p = this.body;
    return {
      x: p.x + PLAYER_BODY.hurtInsetX,
      y: p.y + PLAYER_BODY.hurtInsetTop,
      w: p.w - PLAYER_BODY.hurtInsetX * 2,
      h: p.h - PLAYER_BODY.hurtInsetTop,
    };
  }

  /** Advances invulnerability and stun timers on scaled dt, and hurtFlash on real dt. */
  tickTimers(sdt: number, dt: number): void {
    this.inv = Math.max(0, this.inv - sdt);
    this.hurtT = Math.max(0, this.hurtT - sdt);
    this.shoveT = Math.max(0, this.shoveT - sdt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
  }

  /** Clears death, invulnerability and stun timers on area entry (hurtFlash carries over). */
  clearOnEnter(): void {
    this.dying = null;
    this.inv = 0;
    this.hurtT = 0;
    this.shoveT = 0;
  }

  hurtPlayer(dmg: number, fromX: number): void {
    if (!this.vulnerable) return;
    const p = this.body;
    if (this.ward > 0) this.ward--;
    else this.hp = Math.max(0, this.hp - dmg);
    this.inv = PLAYER_HEALTH.invulnerableDuration;
    this.hurtT = PLAYER_HEALTH.hurtStunDuration;
    this.pc.clearActionsOnHurt();
    const dir = Math.sign(p.x + p.w / 2 - fromX) || -this.pc.facing;
    p.vx = dir * PLAYER_HEALTH.knockbackVx;
    p.vy = -PLAYER_HEALTH.knockbackVy;
    this.feel.stop(0.09);
    this.feel.shake(0.42);
    this.hurtFlash = 0.45;
    this.host.flinchHud();
    this.host.sfx('hurt');
    this.host.burst(p.x + p.w / 2, p.y + 8, 8, BLOOD, 90, 3, 0.5);
    if (this.hp <= 0) {
      if (!this.host.tryAldricDefeat()) this.die();
    }
  }

  shove(fromX: number, force: number): void {
    const p = this.body;
    if (!this.host.playerActive() || this.pc.dash || Math.abs(p.x + p.w / 2 - fromX) > PLAYER_HEALTH.shoveRange) return;
    const dir = Math.sign(p.x + p.w / 2 - fromX) || -this.pc.facing;
    p.vx = dir * force;
    p.vy = Math.min(p.vy, -force * PLAYER_HEALTH.shoveUpFactor);
    this.shoveT = PLAYER_HEALTH.shoveStunDuration;
    this.pc.clearAttack();
  }

  die(): void {
    if (this.dying) return;
    this.dying = { t: 0 };
    // A swing or dash in flight ends with you: no blade striking from beyond the grave.
    this.pc.clearActionsOnDeath();
    this.body.vx = 0;
    this.feel.slowmo(0.7, 0.35);
    this.host.hideBossBar();
    this.host.sfx('die');
    this.host.showDeathTitle('The ember gutters…', 'and is rekindled where you last rested');
  }
}
