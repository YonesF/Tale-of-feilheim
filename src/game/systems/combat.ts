/**
 * Player combat system (T-023, D-027): owns the player's health, ward,
 * invulnerability, stun, flash and death state plus damage, shove, death and
 * blade resolution behind a narrow, Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim.
 */
import type { Body } from '../engine/physics.ts';
import type { Feel } from '../engine/feel.ts';
import { BLADE, PLAYER_BODY, PLAYER_HEALTH } from '../data/player.ts';
import { TREE_FX } from '../data/tree.ts';
import { overlap, type Box, type World } from '../combat/types.ts';
import type { Foe } from '../combat/foes.ts';
import { PlayerController, type PlayerAttack } from './player.ts';
import { hostMods, strike, swingDamage, type Mods } from './mods.ts';
import type { Sfx } from '../../scripts/sound.ts';

const SPARK = ['#f6f1e6', '#e3c891', '#fde3a0'] as const;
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
  /** Strikes non-foe breakables (urns, hollow wall, Aurelheim barricades) after foes. */
  strikeBreakables(box: Box, atk: PlayerAttack): void;
  /**
   * The Shield Bash's guard (T-048) and Warding Bell's (T-077): true when it turned this blow aside, a number when the
   * blow broke through softened (the bell cracked: that much lands). Left out, nothing is blocked.
   */
  guard?(fromX: number, dmg: number): boolean | number;
  /** The modifier aggregate (T-076, TD-016). Left out, it is built from `hasRelic`. */
  mods?(): Mods;
  /** The skill tree's keywords (T-076). Left out, no node does anything here. */
  tree?: CombatTree;
}

/** What the skill tree's keywords add to the blade and to taking blows (T-076; `TreeEffects` in keywords.ts). */
export interface CombatTree {
  /** The blade's damage on `f` for swing `a`, before the boss cap (HP). */
  bladeDamage(f: Foe, a: PlayerAttack): number;
  /** The extra freeze an Opening Strike earns on `f` (s). */
  extraStop(f: Foe): number;
  /** A blade hit landed. */
  bladeLanded(f: Foe, a: PlayerAttack, opening: boolean): void;
  /** A blow touched the wanderer inside a dash's shield (Close Call). */
  dodged(): void;
  /** A guard or a ward heart took a blow (Ward Riposte). */
  shielded(): void;
  /** A blow got through. */
  hurt(): void;
  /** A blow would take the last heart: true if Last Stand saved you. */
  lastStand(): boolean;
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
    if (!this.vulnerable) {
      // Close Call (T-076): a blow that meets the dash's shield, checked before the early return.
      if (this.pc.dashShield > 0 && this.inv <= 0 && this.host.playerActive() && !this.host.returning) this.host.tree?.dodged();
      return;
    }
    const g = this.host.guard?.(fromX, dmg);
    if (g === true) {
      this.host.tree?.shielded();
      return;
    }
    if (typeof g === 'number') dmg = g;
    const p = this.body;
    let saved = false;
    if (this.ward > 0) {
      this.ward--;
      this.host.tree?.shielded();
    } else if (this.hp - dmg <= 0 && this.host.tree?.lastStand()) {
      // Last Stand (T-076): the blow leaves one heart.
      this.hp = 1;
      saved = true;
    } else this.hp = Math.max(0, this.hp - dmg);
    this.host.tree?.hurt();
    this.inv = PLAYER_HEALTH.invulnerableDuration + (this.host.mods?.().safe ?? 0) + (saved ? TREE_FX.lastStand.invulnerable : 0);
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

  /** Poison or fire takes a heart without a blow (T-151): no knockback, no safety after it, and never the last one. */
  wither(): void {
    if (this.hp <= 1 || this.dying || !this.host.playerActive()) return;
    this.hp--;
    this.hurtFlash = 0.3;
    this.host.flinchHud();
    this.host.sfx('hurt');
  }

  shove(fromX: number, force: number): void {
    const p = this.body;
    if (!this.host.playerActive() || this.pc.dashing || Math.abs(p.x + p.w / 2 - fromX) > PLAYER_HEALTH.shoveRange) return;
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

  /**
   * Resolves the blade against foes in view, then calls the host breakables hook. The damage comes from the modifier
   * aggregate and the tree's keywords (T-076) and reaches the foe through the boss cap (`strike`).
   */
  resolveBlade(foes: readonly Foe[], world: World, viewL: number, viewR: number): void {
    const a = this.pc.atk;
    if (!a) return;
    const w = PlayerController.swingTimes(a);
    if (a.t < w.start || a.t >= w.end) return;
    // The Third Cut strikes with the Rising Arc's crescent (T-076).
    const box = a.n === 3 ? this.pc.arcBox(a.dir) : this.pc.bladeBox(a.dir);
    const tree = this.host.tree;
    const base = tree ? 0 : swingDamage(this.host.mods?.() ?? hostMods(this.host), a.n ?? 1);
    for (const f of foes) {
      if (a.hit.has(f) || f.x < viewL || f.x > viewR) continue;
      const hb = f.hurtbox();
      if (!hb || !overlap(box, hb)) continue;
      const extra = tree ? tree.extraStop(f) : 0;
      if (!strike(f, tree ? tree.bladeDamage(f, a) : base, a.dir, world)) continue;
      a.hit.add(f);
      tree?.bladeLanded(f, a, extra > 0);
      const ix = Math.max(hb.x, Math.min(hb.x + hb.w, box.x + (a.dir > 0 ? 0 : box.w)));
      const iy = Math.max(hb.y, Math.min(hb.y + hb.h, box.y + box.h / 2));
      this.impact(ix, iy, a.dir, f.dead ? 1 : f.isBoss ? 0.6 : f.kind === 'dummy' ? 0.3 : 0.5, extra);
      if (f.kind !== 'dummy') a.struck = true;
    }
    this.host.strikeBreakables(box, a);
  }

  private impact(x: number, y: number, dir: number, weight: number, extraStop = 0): void {
    this.feel.stop(0.035 + weight * 0.045 + extraStop);
    this.feel.shake(0.08 + weight * 0.16);
    this.host.sfx('hit');
    this.host.burst(x, y, 6 + Math.round(weight * 6), SPARK, 120 + weight * 60, 3, 0.35);
    // A little recoil sells the weight of the blow.
    if (this.body.grounded) this.body.vx -= dir * BLADE.groundedRecoilVx;
  }
}
