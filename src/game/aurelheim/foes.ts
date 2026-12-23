/**
 * The Corrupted Royal Order — 4 completely original knight enemies for Aurelheim:
 *   1. RoyalSwordsman  Primary knight: patrols, cautiously advances, telegraphed slash, brief defensive guard-step.
 *   2. RoyalSentinel   Heavy tower-shield bearer: blocks frontal blows, slow march, telegraphed shield bash, clear vulnerable recovery.
 *   3. DawnArcher      Light-armored ranged scout: keeps distance, visibly telegraphed high-contrast arrows, nimble backstep when approached.
 *   4. GildedChampion  Elite ivory-and-gold palace knight: disciplined 2-hit golden combo, guard stance, fair punish window.
 *
 * Restrained corruption clues: subtle crimson visor eyes, unwavering loyalist whispers,
 * and faint crimson shimmer on select defeats.
 */
import type { Renderer } from '../engine/core.ts';
import { type Body } from '../engine/physics.ts';
import { Foe, walk } from '../combat/foes.ts';
import type { Box, World } from '../combat/types.ts';
import type { FoeRegistryEntry } from '../combat/registry.ts';
import type { Rng } from '../engine/rng.ts';
import { DAWN_ARCHER, GILDED_CHAMPION, ROYAL_SENTINEL, ROYAL_SWORDSMAN } from '../data/aurelheim.ts';
import { KingAldric } from './aldric.ts';
import { eased, shaken, struck, warned } from '../combat/keys.ts';

const GOLD_SPARK = ['#fff5d4', '#ebd07e', '#d4af58'] as const;
const STEEL_SPARK = ['#ecf2f6', '#cbd5dd', '#a7b3bd'] as const;
const CRIMSON_MIST = ['#a51f32', '#d43248', '#ff5c6e'] as const;
const DUST = ['#e8e3d1', '#c6bfa9', '#a09884'] as const;

const LOYAL_LINES = [
  'His Majesty brings peace.',
  'Doubt is corruption.',
  'Only the Crown endures.',
  'There is no darkness here.',
] as const;

let barkIdx = 0;
function nextLoyalLine(): string {
  return LOYAL_LINES[barkIdx++ % LOYAL_LINES.length];
}

// ── 1. Royal Swordsman ────────────────────────────────────────────────────
export class RoyalSwordsman extends Foe {
  readonly kind = 'rsword' as const;
  private b: Body;
  private home: number;
  private cooldown = 0;
  private guardCd = 0;
  private lost = 0;
  private stride = 0;
  private poise = 0;
  private spoke = false;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, ROYAL_SWORDSMAN.hp, 'patrol');
    this.damage = ROYAL_SWORDSMAN.damage;
    this.b = {
      x: x - ROYAL_SWORDSMAN.body.width / 2,
      y: y - ROYAL_SWORDSMAN.body.height,
      w: ROYAL_SWORDSMAN.body.width,
      h: ROYAL_SWORDSMAN.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.home = x;
    this.facing = -1;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return {
      x: this.b.x - ROYAL_SWORDSMAN.body.hurtPadX,
      y: this.b.y + ROYAL_SWORDSMAN.body.hurtInsetTop,
      w: this.b.w + ROYAL_SWORDSMAN.body.hurtPadX * 2,
      h: this.b.h - ROYAL_SWORDSMAN.body.hurtInsetTop,
    };
  }

  attackBox(): Box | null {
    if (this.state !== 'strike' || this.t > ROYAL_SWORDSMAN.attackBox.activeDuration) return null;
    const ab = ROYAL_SWORDSMAN.attackBox;
    return { x: this.facing > 0 ? this.x + ab.offsetX : this.x - ab.leftOffsetX, y: this.y + ab.offsetY, w: ab.width, h: ab.height };
  }

  update(dt: number, w: World): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.guardCd = Math.max(0, this.guardCd - dt);
    this.poise = Math.max(0, this.poise - dt);

    const p = w.player;
    const dx = p.x + p.w / 2 - this.x;
    const dy = p.y + p.h - this.y;
    const dist = Math.abs(dx);
    const sees = w.playerActive && dist < ROYAL_SWORDSMAN.detection.rangeX && Math.abs(dy) < ROYAL_SWORDSMAN.detection.rangeY;
    const b = this.b;
    let speed = 0;

    switch (this.state) {
      case 'patrol':
        speed = ROYAL_SWORDSMAN.movement.patrolSpeed;
        if (Math.abs(this.x - this.home) > ROYAL_SWORDSMAN.movement.patrolRadius && Math.sign(this.x - this.home) === this.facing)
          this.facing = -this.facing;
        if (sees) {
          this.set('approach');
          this.facing = dx > 0 ? 1 : -1;
        }
        break;
      case 'approach':
        this.facing = dx > 0 ? 1 : -1;
        this.lost = sees ? 0 : this.lost + dt;
        if (this.lost > ROYAL_SWORDSMAN.detection.loseSightDuration) this.set('patrol');
        if (dist > ROYAL_SWORDSMAN.movement.approachStopDist) speed = ROYAL_SWORDSMAN.movement.approachSpeed;
        if (dist < ROYAL_SWORDSMAN.attack.rangeX && Math.abs(dy) < ROYAL_SWORDSMAN.attack.rangeY && this.cooldown <= 0 && w.playerActive) {
          this.set('windup');
          w.sfx('metal');
          w.burst(this.x + this.facing * 4, this.y - 24, 3, GOLD_SPARK, 40, 3, 0.25);
        }
        break;
      case 'guard':
        // Disciplined brief defensive back-step with raised sword
        b.vx = -this.facing * ROYAL_SWORDSMAN.guard.backstepSpeed;
        if (this.t > ROYAL_SWORDSMAN.guard.duration) {
          this.guardCd = ROYAL_SWORDSMAN.guard.cooldown;
          this.set('approach');
        }
        break;
      case 'windup':
        if (this.t > ROYAL_SWORDSMAN.attack.windupDuration) {
          this.set('strike');
          w.sfx('swing');
        }
        break;
      case 'strike':
        if (this.t < ROYAL_SWORDSMAN.attack.lungeDuration) b.vx = this.facing * ROYAL_SWORDSMAN.attack.lungeSpeed;
        if (this.t > ROYAL_SWORDSMAN.attack.strikeDuration) this.set('recover');
        break;
      case 'recover':
        if (this.t > ROYAL_SWORDSMAN.attack.recoverDuration) {
          this.cooldown = ROYAL_SWORDSMAN.attack.cooldown;
          this.set('approach');
        }
        break;
      case 'hurt':
        if (this.t > ROYAL_SWORDSMAN.hit.hurtDuration) {
          if (this.guardCd <= 0 && dist < ROYAL_SWORDSMAN.guard.triggerRange) this.set('guard');
          else this.set('approach');
        }
        break;
      case 'dying':
        if (this.t > ROYAL_SWORDSMAN.hit.dyingDuration) this.gone = true;
        break;
    }

    if (speed > 0) {
      const ahead = this.x + this.facing * 9;
      if (!w.groundAt(ahead, this.y + 2) || w.solidAt(ahead, this.y - 12)) {
        if (this.state === 'patrol') this.facing = -this.facing;
        speed = 0;
      }
      b.vx = this.facing * speed;
    } else if (this.state === 'strike' || this.state === 'hurt' || this.state === 'recover' || this.state === 'dying') {
      if (this.state !== 'strike' || this.t >= ROYAL_SWORDSMAN.attack.lungeDuration)
        b.vx *= Math.max(0, 1 - ROYAL_SWORDSMAN.movement.frictionRate * dt);
    } else if (this.state !== 'guard') {
      b.vx = 0;
    }

    walk(b, dt, w);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    this.stride += Math.abs(b.vx) * dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    // Brief defensive parry if struck from the front during guard stance
    if (this.state === 'guard' && dir === -this.facing) {
      w.sfx('clang');
      w.burst(this.x + this.facing * 8, this.y - 14, 6, STEEL_SPARK, 90, 3, 0.3);
      this.b.vx = dir * ROYAL_SWORDSMAN.guard.parryKnockbackVx;
      return false;
    }
    this.hp -= dmg;
    this.flash = 0.11;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      this.b.vx = dir * ROYAL_SWORDSMAN.hit.deathKnockbackVx;
      w.sfx('hit');
      w.burst(this.x, this.y - 14, 7, STEEL_SPARK, 85, 3, 0.55);
      // Restrained crimson dissipation shimmer hinting at hidden manipulation
      w.burst(this.x, this.y - 16, 4, CRIMSON_MIST, 45, 3, 0.65);
      if (!this.spoke) {
        this.spoke = true;
        w.bark?.(this.x, this.y - 46, nextLoyalLine());
      }
      w.drop(this.x, this.y - 10, ROYAL_SWORDSMAN.drops.souls, ROYAL_SWORDSMAN.drops.flaskChance);
      return true;
    }
    w.burst(this.x - dir * 2, this.y - 14, 4, STEEL_SPARK, 75, 3, 0.35);
    if (this.state !== 'strike' && this.state !== 'windup' && this.poise <= 0) {
      this.set('hurt');
      this.b.vx = dir * ROYAL_SWORDSMAN.hit.knockbackVx;
      this.facing = -dir;
      this.poise = ROYAL_SWORDSMAN.hit.poiseCooldown;
    }
    return true;
  }

  stagger(dir: number, vx: number): boolean {
    if (this.dead) return false;
    this.set('hurt');
    this.b.vx = dir * vx;
    this.facing = -dir;
    this.poise = ROYAL_SWORDSMAN.hit.poiseCooldown;
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    let key: string;
    switch (this.state) {
      case 'guard':
        key = 'rsword.guard.0';
        break;
      case 'windup':
        key = `rsword.${warned(this.t, ROYAL_SWORDSMAN.attack.windupDuration, 'windup')}.0`;
        break;
      case 'strike':
        key = `rsword.${struck(this.t, 'strike')}.0`;
        break;
      case 'recover':
        key = this.t > ROYAL_SWORDSMAN.attack.recoverDuration - 0.16 ? 'rsword.rise.0' : 'rsword.strike.1';
        break;
      case 'hurt':
        key = `rsword.${shaken(this.t, ROYAL_SWORDSMAN.hit.hurtDuration)}.0`;
        break;
      case 'dying':
        key = `rsword.death.${this.t < 0.2 ? 0 : this.t < 0.5 ? 1 : 2}`;
        break;
      default:
        key = Math.abs(this.b.vx) > 2 ? `rsword.walk.${Math.floor(this.stride / 3) % 8}` : `rsword.idle.${Math.floor(time * 4 + this.phase) % 4}`;
    }
    const alpha = this.state === 'dying' && this.t > 1.7 ? Math.max(0, 1 - (this.t - 1.7) / 0.7) : 1;
    this.sprite(r, key, camX, camY, alpha);
  }
}

// ── 2. Royal Sentinel (Heavy Shield-Bearing Knight) ───────────────────────
export class RoyalSentinel extends Foe {
  readonly kind = 'rsent' as const;
  private b: Body;
  private home: number;
  private cooldown = 0;
  private lost = 0;
  private stride = 0;
  private blockFlash = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, ROYAL_SENTINEL.hp, 'patrol');
    this.damage = ROYAL_SENTINEL.damage;
    this.b = {
      x: x - ROYAL_SENTINEL.body.width / 2,
      y: y - ROYAL_SENTINEL.body.height,
      w: ROYAL_SENTINEL.body.width,
      h: ROYAL_SENTINEL.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.home = x;
    this.facing = -1;
  }

  /** True when the Sentinel's heavy tower shield is raised in front. */
  get shielding(): boolean {
    return !this.dead && (this.state === 'patrol' || this.state === 'march' || this.state === 'block');
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return {
      x: this.b.x - ROYAL_SENTINEL.body.hurtPadX,
      y: this.b.y + ROYAL_SENTINEL.body.hurtInsetTop,
      w: this.b.w + ROYAL_SENTINEL.body.hurtPadX * 2,
      h: this.b.h - ROYAL_SENTINEL.body.hurtInsetTop,
    };
  }

  attackBox(): Box | null {
    if (this.state !== 'bash' || this.t > ROYAL_SENTINEL.attackBox.activeDuration) return null;
    const ab = ROYAL_SENTINEL.attackBox;
    return { x: this.facing > 0 ? this.x + ab.offsetX : this.x - ab.leftOffsetX, y: this.y + ab.offsetY, w: ab.width, h: ab.height };
  }

  update(dt: number, w: World): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.blockFlash > 0) this.blockFlash -= dt;
    this.cooldown = Math.max(0, this.cooldown - dt);

    const p = w.player;
    const dx = p.x + p.w / 2 - this.x;
    const dy = p.y + p.h - this.y;
    const dist = Math.abs(dx);
    const sees = w.playerActive && dist < ROYAL_SENTINEL.detection.rangeX && Math.abs(dy) < ROYAL_SENTINEL.detection.rangeY;
    const b = this.b;
    let speed = 0;

    switch (this.state) {
      case 'patrol':
        speed = ROYAL_SENTINEL.movement.patrolSpeed;
        if (Math.abs(this.x - this.home) > ROYAL_SENTINEL.movement.patrolRadius && Math.sign(this.x - this.home) === this.facing)
          this.facing = -this.facing;
        if (sees) {
          this.set('march');
          this.facing = dx > 0 ? 1 : -1;
        }
        break;
      case 'march':
        // Turns slowly so a player who dashes behind has a clean flank punish!
        if (this.t > ROYAL_SENTINEL.movement.turnDelay && Math.sign(dx) !== 0 && Math.sign(dx) !== this.facing) {
          this.facing = dx > 0 ? 1 : -1;
          this.t = 0;
        }
        this.lost = sees ? 0 : this.lost + dt;
        if (this.lost > ROYAL_SENTINEL.detection.loseSightDuration) this.set('patrol');
        if (dist > ROYAL_SENTINEL.movement.marchStopDist) speed = ROYAL_SENTINEL.movement.marchSpeed;
        if (dist < ROYAL_SENTINEL.attack.rangeX && Math.abs(dy) < ROYAL_SENTINEL.attack.rangeY && this.cooldown <= 0 && w.playerActive) {
          this.facing = dx > 0 ? 1 : -1;
          this.set('windup');
          w.sfx('metal');
          w.burst(this.x + this.facing * 8, this.y - 16, 4, GOLD_SPARK, 45, 3, 0.3);
        }
        break;
      case 'block':
        if (this.t > ROYAL_SENTINEL.block.duration) {
          // Immediately answers a blocked strike with a telegraphed shield bash!
          this.set('windup');
          w.sfx('metal');
        }
        break;
      case 'windup':
        if (this.t > ROYAL_SENTINEL.attack.windupDuration) {
          this.set('bash');
          w.sfx('thud');
        }
        break;
      case 'bash':
        if (this.t < ROYAL_SENTINEL.attack.lungeDuration) b.vx = this.facing * ROYAL_SENTINEL.attack.lungeSpeed;
        if (this.t > ROYAL_SENTINEL.attack.bashDuration) {
          this.set('recover');
          w.burst(this.x + this.facing * 12, this.y - 3, 5, DUST, 40, 1, 0.45);
        }
        break;
      case 'recover':
        // Clear vulnerable recovery period with shield swung open!
        if (this.t > ROYAL_SENTINEL.attack.recoverDuration) {
          this.cooldown = ROYAL_SENTINEL.attack.cooldown;
          this.set('march');
        }
        break;
      case 'hurt':
        if (this.t > ROYAL_SENTINEL.hit.hurtDuration) this.set('march');
        break;
      case 'dying':
        if (this.t > ROYAL_SENTINEL.hit.dyingDuration) this.gone = true;
        break;
    }

    if (speed > 0) {
      const ahead = this.x + this.facing * 10;
      if (!w.groundAt(ahead, this.y + 2) || w.solidAt(ahead, this.y - 14)) {
        if (this.state === 'patrol') this.facing = -this.facing;
        speed = 0;
      }
      b.vx = this.facing * speed;
    } else if (this.state === 'bash' || this.state === 'hurt' || this.state === 'recover' || this.state === 'dying') {
      if (this.state !== 'bash' || this.t >= ROYAL_SENTINEL.attack.lungeDuration)
        b.vx *= Math.max(0, 1 - ROYAL_SENTINEL.movement.frictionRate * dt);
    } else {
      b.vx = 0;
    }

    walk(b, dt, w);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    this.stride += Math.abs(b.vx) * dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    // Blocks frontal attacks (`dir` is blade travel direction; frontal means `dir === -this.facing`)!
    // Attacks from behind (`dir === this.facing`) OR during recover/windup/hurt deal full damage!
    if (this.shielding && dir === -this.facing) {
      this.blockFlash = 0.18;
      this.set('block');
      this.b.vx = dir * ROYAL_SENTINEL.block.selfKnockbackVx;
      w.sfx('clang');
      w.shove(this.x, ROYAL_SENTINEL.block.shoveForce);
      w.burst(this.x + this.facing * 10, this.y - 16, 8, GOLD_SPARK, 95, 3, 0.32);
      return false;
    }
    this.hp -= dmg;
    this.flash = 0.12;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      this.b.vx = dir * ROYAL_SENTINEL.hit.deathKnockbackVx;
      w.sfx('hit');
      w.burst(this.x, this.y - 15, 9, GOLD_SPARK, 90, 3, 0.6);
      w.burst(this.x, this.y - 17, 5, CRIMSON_MIST, 50, 3, 0.7);
      w.bark?.(this.x, this.y - 46, 'Stand firm… for the Light…');
      w.drop(this.x, this.y - 12, ROYAL_SENTINEL.drops.souls, ROYAL_SENTINEL.drops.flaskChance);
      return true;
    }
    w.burst(this.x - dir * 3, this.y - 16, 5, STEEL_SPARK, 80, 3, 0.35);
    if (this.state === 'recover') {
      this.set('hurt');
      this.b.vx = dir * ROYAL_SENTINEL.hit.knockbackVx;
    }
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    let key: string;
    switch (this.state) {
      case 'block':
        key = 'rsent.block.0';
        break;
      case 'windup':
        key = `rsent.${warned(this.t, ROYAL_SENTINEL.attack.windupDuration, 'windup')}.0`;
        break;
      case 'bash':
        key = this.t > ROYAL_SENTINEL.attack.bashDuration - 0.08 ? 'rsent.bash.1' : `rsent.${struck(this.t, 'bash')}.0`;
        break;
      case 'recover':
        key = `rsent.${eased(this.t, ROYAL_SENTINEL.attack.recoverDuration, 'recover')}.0`;
        break;
      case 'hurt':
        key = `rsent.${shaken(this.t, ROYAL_SENTINEL.hit.hurtDuration)}.0`;
        break;
      case 'dying':
        key = `rsent.death.${this.t < 0.2 ? 0 : this.t < 0.5 ? 1 : 2}`;
        break;
      default:
        key = Math.abs(this.b.vx) > 1.5 ? `rsent.walk.${Math.floor(this.stride / 3) % 8}` : `rsent.idle.${Math.floor(time * 3.4 + this.phase) % 4}`;
    }
    const alpha = this.state === 'dying' && this.t > 1.7 ? Math.max(0, 1 - (this.t - 1.7) / 0.7) : 1;
    this.sprite(r, key, camX, camY, alpha);
  }
}

// ── 3. Dawn Archer (Ranged Royal Scout) ───────────────────────────────────
export class DawnArcher extends Foe {
  readonly kind = 'rarch' as const;
  private b: Body;
  private cooldown: number = DAWN_ARCHER.shot.initialCooldown;
  private stepCd = 0;
  private stride = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, DAWN_ARCHER.hp, 'watch');
    this.damage = DAWN_ARCHER.damage;
    this.b = {
      x: x - DAWN_ARCHER.body.width / 2,
      y: y - DAWN_ARCHER.body.height,
      w: DAWN_ARCHER.body.width,
      h: DAWN_ARCHER.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.facing = -1;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return {
      x: this.b.x - DAWN_ARCHER.body.hurtPadX,
      y: this.b.y + DAWN_ARCHER.body.hurtInsetTop,
      w: this.b.w + DAWN_ARCHER.body.hurtPadX * 2,
      h: this.b.h - DAWN_ARCHER.body.hurtInsetTop,
    };
  }

  update(dt: number, w: World): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.stepCd = Math.max(0, this.stepCd - dt);

    const p = w.player;
    const dx = p.x + p.w / 2 - this.x;
    const dy = p.y + p.h / 2 - (this.y - 14);
    const dist = Math.abs(dx);
    const sees = w.playerActive && dist < DAWN_ARCHER.detection.rangeX && Math.abs(dy) < DAWN_ARCHER.detection.rangeY;
    const b = this.b;

    switch (this.state) {
      case 'watch':
        if (sees) {
          this.facing = dx > 0 ? 1 : -1;
          // Reposition away if player gets close, otherwise prepare visibly telegraphed shot
          if (dist < DAWN_ARCHER.backstep.triggerRange && this.stepCd <= 0) {
            this.set('backstep');
            w.sfx('dash');
          } else if (this.cooldown <= 0 && dist < DAWN_ARCHER.detection.shootRangeX) {
            this.set('draw');
            w.sfx('bow');
          }
        }
        break;
      case 'backstep': {
        const away = dx > 0 ? -1 : 1;
        const ahead = this.x + away * 10;
        if (w.groundAt(ahead, this.y + 2) && !w.solidAt(ahead, this.y - 12)) {
          b.vx = away * DAWN_ARCHER.backstep.speed;
        } else {
          b.vx = 0;
        }
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > DAWN_ARCHER.backstep.duration) {
          this.stepCd = DAWN_ARCHER.backstep.cooldown;
          b.vx = 0;
          this.set('watch');
        }
        break;
      }
      case 'draw':
        this.facing = dx > 0 ? 1 : -1;
        b.vx = 0;
        // Clear 0.72s visible bow draw & golden arrow glint before release!
        if (this.t > DAWN_ARCHER.shot.glintAt && this.t - dt <= DAWN_ARCHER.shot.glintAt) {
          w.burst(this.x + this.facing * 12, this.y - 15, 3, GOLD_SPARK, 30, 3, 0.22);
        }
        if (this.t > DAWN_ARCHER.shot.drawDuration) {
          const len = Math.hypot(dx, dy * DAWN_ARCHER.shot.aimYScale) || 1;
          const spd = DAWN_ARCHER.shot.arrowSpeed;
          w.spawnProjectile?.({
            kind: 'arrow',
            x: this.x + this.facing * 10,
            y: this.y - 15,
            vx: (dx / len) * spd,
            vy: ((dy * DAWN_ARCHER.shot.aimYScale) / len) * spd,
            damage: DAWN_ARCHER.shot.arrowDamage,
          });
          w.sfx('arrow');
          this.set('recover');
        }
        break;
      case 'recover':
        b.vx = 0;
        if (this.t > DAWN_ARCHER.shot.recoverDuration) {
          this.cooldown = DAWN_ARCHER.shot.cooldown;
          this.set('watch');
        }
        break;
      case 'hurt':
        b.vx *= Math.max(0, 1 - DAWN_ARCHER.hit.frictionRate * dt);
        if (this.t > DAWN_ARCHER.hit.hurtDuration) this.set('watch');
        break;
      case 'dying':
        b.vx *= Math.max(0, 1 - DAWN_ARCHER.hit.frictionRate * dt);
        if (this.t > DAWN_ARCHER.hit.dyingDuration) this.gone = true;
        break;
    }

    walk(b, dt, w);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    this.stride += Math.abs(b.vx) * dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    this.hp -= dmg;
    this.flash = 0.11;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      this.b.vx = dir * DAWN_ARCHER.hit.deathKnockbackVx;
      w.sfx('hit');
      w.burst(this.x, this.y - 14, 7, GOLD_SPARK, 85, 3, 0.5);
      w.burst(this.x, this.y - 16, 3, CRIMSON_MIST, 40, 3, 0.6);
      w.drop(this.x, this.y - 10, DAWN_ARCHER.drops.souls, DAWN_ARCHER.drops.flaskChance);
      return true;
    }
    w.burst(this.x - dir * 2, this.y - 14, 4, STEEL_SPARK, 70, 3, 0.3);
    this.set('hurt');
    this.b.vx = dir * DAWN_ARCHER.hit.knockbackVx;
    this.facing = -dir;
    return true;
  }

  stagger(dir: number, vx: number): boolean {
    if (this.dead) return false;
    this.set('hurt');
    this.b.vx = dir * vx;
    this.facing = -dir;
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    let key: string;
    switch (this.state) {
      case 'draw':
        key = this.t < 0.36 ? 'rarch.draw.0' : 'rarch.draw.1';
        break;
      case 'backstep':
        key = 'rarch.step.0';
        break;
      case 'recover':
        key = this.t < 0.18 ? 'rarch.fire.0' : 'rarch.idle.0';
        break;
      case 'hurt':
        key = 'rarch.hurt.0';
        break;
      case 'dying':
        key = `rarch.death.${this.t < 0.18 ? 0 : this.t < 0.45 ? 1 : 2}`;
        break;
      default:
        key = `rarch.idle.${Math.floor(time * 4 + this.phase) % 4}`;
    }
    const alpha = this.state === 'dying' && this.t > 1.5 ? Math.max(0, 1 - (this.t - 1.5) / 0.7) : 1;
    this.sprite(r, key, camX, camY, alpha);
  }
}

// ── 4. Gilded Champion (Elite Palace Guard) ───────────────────────────────
export class GildedChampion extends Foe {
  readonly kind = 'rchamp' as const;
  private b: Body;
  private home: number;
  private cooldown = 0;
  private guardCd = 0;
  private stride = 0;
  private poise = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, GILDED_CHAMPION.hp, 'patrol');
    this.damage = GILDED_CHAMPION.damage;
    this.b = {
      x: x - GILDED_CHAMPION.body.width / 2,
      y: y - GILDED_CHAMPION.body.height,
      w: GILDED_CHAMPION.body.width,
      h: GILDED_CHAMPION.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.home = x;
    this.facing = -1;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return {
      x: this.b.x - GILDED_CHAMPION.body.hurtPadX,
      y: this.b.y + GILDED_CHAMPION.body.hurtInsetTop,
      w: this.b.w + GILDED_CHAMPION.body.hurtPadX * 2,
      h: this.b.h - GILDED_CHAMPION.body.hurtInsetTop,
    };
  }

  attackBox(): Box | null {
    if (this.state === 'slash1' && this.t < GILDED_CHAMPION.combo.slash1ActiveDuration) {
      const box = GILDED_CHAMPION.combo.slash1Box;
      return { x: this.facing > 0 ? this.x + box.offsetX : this.x - box.leftOffsetX, y: this.y + box.offsetY, w: box.width, h: box.height };
    }
    if (this.state === 'slash2' && this.t < GILDED_CHAMPION.combo.slash2ActiveDuration) {
      const box = GILDED_CHAMPION.combo.slash2Box;
      return { x: this.facing > 0 ? this.x + box.offsetX : this.x - box.leftOffsetX, y: this.y + box.offsetY, w: box.width, h: box.height };
    }
    return null;
  }

  update(dt: number, w: World): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.guardCd = Math.max(0, this.guardCd - dt);
    this.poise = Math.max(0, this.poise - dt);

    const p = w.player;
    const dx = p.x + p.w / 2 - this.x;
    const dy = p.y + p.h - this.y;
    const dist = Math.abs(dx);
    const sees = w.playerActive && dist < GILDED_CHAMPION.detection.rangeX && Math.abs(dy) < GILDED_CHAMPION.detection.rangeY;
    const b = this.b;
    let speed = 0;

    switch (this.state) {
      case 'patrol':
        speed = GILDED_CHAMPION.movement.patrolSpeed;
        if (Math.abs(this.x - this.home) > GILDED_CHAMPION.movement.patrolRadius && Math.sign(this.x - this.home) === this.facing)
          this.facing = -this.facing;
        if (sees) {
          this.set('engage');
          this.facing = dx > 0 ? 1 : -1;
          w.bark?.(this.x, this.y - 60, 'None pass.');
        }
        break;
      case 'engage':
        this.facing = dx > 0 ? 1 : -1;
        if (!sees) {
          if (this.t > GILDED_CHAMPION.detection.loseSightDuration) this.set('patrol');
          break;
        }
        if (dist > GILDED_CHAMPION.movement.engageStopDist) speed = GILDED_CHAMPION.movement.engageSpeed;
        if (dist < GILDED_CHAMPION.combo.triggerRangeX && Math.abs(dy) < GILDED_CHAMPION.combo.triggerRangeY && this.cooldown <= 0) {
          this.set('windup');
          w.sfx('metal');
          w.burst(this.x + this.facing * 4, this.y - 30, 5, GOLD_SPARK, 55, 3, 0.3);
        }
        break;
      case 'guard':
        b.vx = 0;
        if (this.t > GILDED_CHAMPION.guard.duration) {
          this.guardCd = GILDED_CHAMPION.guard.cooldown;
          this.set('windup');
          w.sfx('metal');
        }
        break;
      case 'windup':
        if (this.t > GILDED_CHAMPION.combo.windupDuration) {
          this.set('slash1');
          w.sfx('swing');
          w.spawnSlash?.(this.x + this.facing * 10, this.y - 16, this.facing, false);
        }
        break;
      case 'slash1':
        if (this.t < GILDED_CHAMPION.combo.slash1LungeDuration) b.vx = this.facing * GILDED_CHAMPION.combo.slash1LungeSpeed;
        if (this.t > GILDED_CHAMPION.combo.slash1Duration) {
          // Smooth 2-hit royal combo! Turns toward player before second arc
          this.facing = dx > 0 ? 1 : -1;
          this.set('comboPause');
        }
        break;
      case 'comboPause':
        b.vx *= Math.max(0, 1 - GILDED_CHAMPION.combo.pauseFrictionRate * dt);
        if (this.t > GILDED_CHAMPION.combo.pauseDuration) {
          this.set('slash2');
          w.sfx('swing');
          w.spawnSlash?.(this.x + this.facing * 12, this.y - 18, this.facing, false);
        }
        break;
      case 'slash2':
        if (this.t < GILDED_CHAMPION.combo.slash2LungeDuration) b.vx = this.facing * GILDED_CHAMPION.combo.slash2LungeSpeed;
        if (this.t > GILDED_CHAMPION.combo.slash2Duration) this.set('recover');
        break;
      case 'recover':
        // Generous fair punish window after completing 2-hit combo
        if (this.t > GILDED_CHAMPION.combo.recoverDuration) {
          this.cooldown = GILDED_CHAMPION.combo.cooldown;
          this.set('engage');
        }
        break;
      case 'hurt':
        if (this.t > GILDED_CHAMPION.hit.hurtDuration) this.set('engage');
        break;
      case 'dying':
        if (this.t > GILDED_CHAMPION.hit.dyingDuration) this.gone = true;
        break;
    }

    if (speed > 0) {
      const ahead = this.x + this.facing * 10;
      if (!w.groundAt(ahead, this.y + 2) || w.solidAt(ahead, this.y - 14)) {
        if (this.state === 'patrol') this.facing = -this.facing;
        speed = 0;
      }
      b.vx = this.facing * speed;
    } else if (this.state !== 'slash1' && this.state !== 'slash2') {
      b.vx *= Math.max(0, 1 - GILDED_CHAMPION.movement.frictionRate * dt);
    }

    walk(b, dt, w);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    this.stride += Math.abs(b.vx) * dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    if (this.state === 'guard' && dir === -this.facing) {
      w.sfx('clang');
      w.burst(this.x + this.facing * 10, this.y - 18, 8, GOLD_SPARK, 100, 3, 0.35);
      return false;
    }
    this.hp -= dmg;
    this.flash = 0.11;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      this.b.vx = dir * GILDED_CHAMPION.hit.deathKnockbackVx;
      w.sfx('hit');
      w.burst(this.x, this.y - 18, 12, GOLD_SPARK, 110, 3, 0.7);
      w.burst(this.x, this.y - 20, 8, CRIMSON_MIST, 65, 3, 0.85);
      w.bark?.(this.x, this.y - 60, 'For… the Radiant…');
      w.drop(this.x, this.y - 14, GILDED_CHAMPION.drops.souls, GILDED_CHAMPION.drops.flaskChance);
      return true;
    }
    w.burst(this.x - dir * 2, this.y - 18, 5, GOLD_SPARK, 80, 3, 0.35);
    // Raises royal guard briefly after taking damage while idle/engaging
    if (this.state === 'engage' && this.guardCd <= 0) {
      this.set('guard');
      this.facing = -dir;
      return true;
    }
    if (this.state === 'recover' && this.poise <= 0) {
      this.set('hurt');
      this.b.vx = dir * GILDED_CHAMPION.hit.knockbackVx;
      this.poise = GILDED_CHAMPION.hit.poiseCooldown;
    }
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    let key: string;
    switch (this.state) {
      case 'guard':
        key = 'rchamp.guard.0';
        break;
      case 'windup':
        key = `rchamp.${warned(this.t, GILDED_CHAMPION.combo.windupDuration, 'windup')}.0`;
        break;
      case 'comboPause':
        // The blade is already low: it turns over there and comes back up.
        key = 'rchamp.turn.0';
        break;
      case 'slash1':
        key = `rchamp.${struck(this.t, 'slash1')}.0`;
        break;
      case 'slash2':
        key = 'rchamp.slash2.0';
        break;
      case 'recover':
        key = `rchamp.${eased(this.t, GILDED_CHAMPION.combo.recoverDuration, 'recover')}.0`;
        break;
      case 'hurt':
        key = `rchamp.${shaken(this.t, GILDED_CHAMPION.hit.hurtDuration)}.0`;
        break;
      case 'dying':
        key = `rchamp.death.${this.t < 0.2 ? 0 : this.t < 0.55 ? 1 : 2}`;
        break;
      default:
        key = Math.abs(this.b.vx) > 2 ? `rchamp.walk.${Math.floor(this.stride / 3.5) % 8}` : `rchamp.idle.${Math.floor(time * 3.4 + this.phase) % 4}`;
    }
    const alpha = this.state === 'dying' && this.t > 1.9 ? Math.max(0, 1 - (this.t - 1.9) / 0.7) : 1;
    this.sprite(r, key, camX, camY, alpha);
  }
}

/** Stateless registry entries for Realm II (Aurelheim; stays inside the lazy chunk). */
export const AURELHEIM_FOES: readonly FoeRegistryEntry[] = Object.freeze([
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'rsword' }),
    create: (x, y, ctx) => new RoyalSwordsman(x, y, ctx.rng),
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'rsent' }),
    create: (x, y, ctx) => new RoyalSentinel(x, y, ctx.rng),
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'rarch' }),
    create: (x, y, ctx) => new DawnArcher(x, y, ctx.rng),
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'rchamp' }),
    create: (x, y, ctx) => new GildedChampion(x, y, ctx.rng),
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'aldric' }),
    create: (x, y, ctx) => new KingAldric(x, y, ctx.rng),
  }),
]);
