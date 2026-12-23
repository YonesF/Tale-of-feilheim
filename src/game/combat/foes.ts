/**
 * The bestiary of the Hollow Crypt. Every foe is a small state machine whose
 * attacks always pass through a readable wind-up (pose, sound, glint) before
 * they can hurt, and always leave a window to strike back afterwards.
 */
import type { Renderer } from '../engine/core.ts';
import { moveBody, PHYS, type Body } from '../engine/physics.ts';
import { CROW, DUMMY, GUARDIAN, SKELETON } from '../data/feilheim.ts';
import { overlap, type Box, type Light, type World } from './types.ts';
import type { Rng } from '../engine/rng.ts';
import { Arsenal } from './arts.ts';
import { KITS } from './kits.ts';
import type { FoeRegistryEntry } from './registry.ts';
import type { CryptFxId } from '../data/crypt-fx.ts';
import { drawGuardianFx } from '../world/crypt-art.ts';

export const FLASH = '#f6f1e6';
const BONE = ['#e7dfce', '#bdb39f', '#8f8676'] as const;
const DUST = ['#50515f', '#3c3d4c', '#6a6976'] as const;
const FEATHER = ['#14151d', '#352a47', '#2e2f3c'] as const;
/** Rows under the feet line in a flying crow's pictures (`CROW_PAD` in `scripts/art/bestiary.ts`). */
const CROW_WING_ROOM = 5;
const STRAW = ['#c5a46d', '#97794a', '#e3c891'] as const;
const EMBER = ['#fde3a0', '#f6b462', '#e88b42'] as const;
const GLINT = ['#c45a47', '#f6b462'] as const;
/** Tint for a crow about to dive. */
const WARN = '#c45a47';

export type { FoeKind } from '../world/types.ts';
import type { FoeKind } from '../world/types.ts';
import { eased, shaken, struck, warned } from './keys.ts';

export abstract class Foe {
  abstract readonly kind: FoeKind;
  /** Feet position: x is the centre, y the bottom. */
  x: number;
  y: number;
  hp: number;
  readonly maxHp: number;
  facing = -1;
  state: string;
  /** Seconds spent in the current state. */
  t = 0;
  flash = 0;
  /** Defeated: no longer hittable or harmful. */
  dead = false;
  /** Finished its death animation: removed from the world. */
  gone = false;
  /** How many hits its health is worth, as a share of it (T-146): `strike()` divides by this. 1 everywhere but the ring. */
  vigor = 1;
  pursuit?: import('./pursuit.ts').Pursuit;
  /** How hard it presses (data/arts.ts WRATH): 0 in the world, 1 to 5 in the rings of the Colosseum (T-151). */
  wrath = 0;
  private arsenal: Arsenal | null | undefined;
  /** The arts only a boss of its kind has (T-151), or null. */
  get arts(): Arsenal | null {
    if (this.arsenal === undefined) this.arsenal = KITS[this.kind] ? new Arsenal(KITS[this.kind]!) : null;
    return this.arsenal;
  }
  /** Whether its body is busy with blows of its own, so its arts come by the clock (combat/arts.ts `conduct`). */
  get brawls(): boolean {
    return false;
  }
  /** For those who brawl: a blow of the body waits until the last art is nearly over, so the two take turns (T-151). */
  protected get unhurried(): boolean {
    return !this.wrath || !this.arts || this.arts.clearFor(this);
  }
  /** Awake, and not yet fallen: its arts may fly. Those who brawl throw them between two blows, never during one. */
  get rages(): boolean {
    if (this.brawls && !['idle', 'walk', 'drift', 'stalk', 'seek', 'rest', 'recover', 'burrow', 'surfaced', 'slamRecover', 'chargeRecover', 'sweepRecover', 'leapRecover', 'pillarRecover', 'novaRecover', 'slashRecover'].includes(this.state)) return false;
    return !this.dead && !['dormant', 'waiting', 'sealed', 'wake', 'rise', 'absent', 'defeated', 'dying', 'roar', 'roar2', 'standOver', 'finalCast', 'roam', 'leap', 'leapBlast', 'breach', 'dive'].includes(this.state);
  }
  /** Damage dealt by this foe's attack. */
  damage = 1;
  /** Offsets the idle animation and the crow's hover bob; rolled from the spawn RNG (T-011). */
  protected readonly phase: number;

  constructor(x: number, y: number, rng: Rng, hp: number, state: string) {
    this.x = x;
    this.y = y;
    this.hp = hp;
    this.maxHp = hp;
    this.state = state;
    this.phase = rng.next() * 10;
  }

  protected set(state: string): void {
    this.state = state;
    this.t = 0;
  }

  get isBoss(): boolean {
    return false;
  }

  /** Seconds left stunned by a Shield Bash (T-048): Game skips its turn, so it neither moves nor attacks. */
  stunT = 0;

  /** Thrown back by a Rising Arc (T-048), whatever it was doing. Returns whether it staggered; most foes stand firm. */
  stagger(_dir: number, _vx: number): boolean {
    return false;
  }

  /**
   * Launched by High Crescent II (T-076): thrown back as by `stagger`, and up at `vy` (px/s) where the foe has a body
   * that can leave the ground. Returns whether it was thrown at all.
   */
  launch(dir: number, vx: number, _vy: number): boolean {
    return this.stagger(dir, vx);
  }

  abstract hurtbox(): Box | null;
  /** The live part of an attack, if one is happening this frame. */
  attackBox(_target?: Box): Box | null {
    return null;
  }
  abstract update(dt: number, w: World): void;
  abstract draw(r: Renderer, camX: number, camY: number, time: number): void;
  /** Applies a hit from the player; `dir` is the direction it pushes. Returns whether it landed. */
  abstract hit(dmg: number, dir: number, w: World): boolean;
  lights(_out: Light[]): void {}

  protected sprite(r: Renderer, key: string, camX: number, camY: number, alpha = 1): void {
    const flip = this.facing < 0;
    r.drawFeet(key, this.x - camX, this.y - camY + 1, flip, alpha);
    if (this.flash > 0) r.drawFeet(key, this.x - camX, this.y - camY + 1, flip, Math.min(1, this.flash * 9) * alpha, FLASH);
  }
}

/** Walking foes share gravity and ledge-aware movement. */
export function walk(b: Body, dt: number, w: World): void {
  if (b.vx !== 0) {
    // Never step (or get knocked) off a ledge or into a wall.
    const ahead = b.x + b.w / 2 + Math.sign(b.vx) * (b.w / 2 + 2);
    if (!w.groundAt(ahead, b.y + b.h + 2) || w.solidAt(ahead, b.y + b.h - 10)) b.vx = 0;
  }
  b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.gravity * dt);
  moveBody(b, dt, w.map);
}

// ── Restless Skeleton ─────────────────────────────────────────────────────
// Sleeps as a pile of bones and pulls itself together when you come near.
// One telegraphed lunge: the blade rises and glints, then falls.
export class Skeleton extends Foe {
  readonly kind = 'skeleton';
  private b: Body;
  private home: number;
  private cooldown = 0;
  private lost = 0;
  private stride = 0;
  /** Seconds until it can be staggered again. */
  private poise = 0;

  constructor(x: number, y: number, rng: Rng, dormant = true) {
    super(x, y, rng, SKELETON.hp, dormant ? 'dormant' : 'patrol');
    this.damage = SKELETON.damage;
    this.b = {
      x: x - SKELETON.body.width / 2,
      y: y - SKELETON.body.height,
      w: SKELETON.body.width,
      h: SKELETON.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.home = x;
    this.facing = rng.next() < 0.5 ? -1 : 1;
  }

  hurtbox(): Box | null {
    // Once the bones start knitting together (the second frame of the rise) they can be struck.
    if (this.dead || this.state === 'dormant' || (this.state === 'rise' && this.t < SKELETON.rise.hittableAt)) return null;
    return {
      x: this.b.x - SKELETON.body.hurtPadX,
      y: this.b.y + SKELETON.body.hurtInsetTop,
      w: this.b.w + SKELETON.body.hurtPadX * 2,
      h: this.b.h - SKELETON.body.hurtInsetTop,
    };
  }

  attackBox(): Box | null {
    if (this.state !== 'strike' || this.t > SKELETON.attackBox.activeDuration) return null;
    // The thrust's drawn tip is 12px from the spine; the box ends just past it.
    return {
      x: this.facing > 0 ? this.x + SKELETON.attackBox.offsetX : this.x - SKELETON.attackBox.leftOffsetX,
      y: this.y + SKELETON.attackBox.offsetY,
      w: SKELETON.attackBox.width,
      h: SKELETON.attackBox.height,
    };
  }

  update(dt: number, w: World): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.poise = Math.max(0, this.poise - dt);
    const p = w.player;
    const dx = p.x + p.w / 2 - this.x;
    const dy = p.y + p.h - this.y;
    const sees = w.playerActive && Math.abs(dx) < SKELETON.detection.seeRangeX && Math.abs(dy) < SKELETON.detection.rangeY;
    const b = this.b;
    let speed = 0;
    switch (this.state) {
      case 'dormant':
        if (w.playerActive && Math.abs(dx) < SKELETON.detection.wakeRangeX && Math.abs(dy) < SKELETON.detection.rangeY) {
          this.set('rise');
          this.facing = dx > 0 ? 1 : -1;
          w.sfx('rattle');
          w.burst(this.x, this.y - 3, 6, DUST, 30, 1);
        }
        break;
      case 'rise':
        if (this.t > SKELETON.rise.duration) this.set('chase');
        break;
      case 'patrol':
        speed = SKELETON.movement.patrolSpeed;
        if (Math.abs(this.x - this.home) > SKELETON.movement.patrolRadius && Math.sign(this.x - this.home) === this.facing) this.facing = -this.facing;
        if (sees) this.set('chase');
        break;
      case 'chase':
        this.facing = dx > 0 ? 1 : -1;
        this.lost = sees ? 0 : this.lost + dt;
        if (this.lost > SKELETON.detection.loseSightDuration) this.set('patrol');
        if (Math.abs(dx) > SKELETON.movement.chaseStopDist) speed = SKELETON.movement.chaseSpeed;
        if (Math.abs(dx) < SKELETON.attack.rangeX && Math.abs(dy) < SKELETON.attack.rangeY && this.cooldown <= 0 && w.playerActive) {
          this.set('windup');
          w.sfx('rattle');
        }
        break;
      case 'windup':
        if (this.t > SKELETON.attack.windupDuration) {
          this.set('strike');
          w.sfx('swing');
        }
        break;
      case 'strike':
        if (this.t < SKELETON.attack.lungeDuration) b.vx = this.facing * SKELETON.attack.lungeSpeed;
        if (this.t > SKELETON.attack.strikeDuration) this.set('recover');
        break;
      case 'recover':
        if (this.t > SKELETON.attack.recoverDuration) {
          this.cooldown = SKELETON.attack.cooldown;
          this.set('chase');
        }
        break;
      case 'hurt':
        if (this.t > SKELETON.hit.hurtDuration) this.set('chase');
        break;
      case 'dying':
        if (this.t > SKELETON.hit.dyingDuration) this.gone = true;
        break;
    }
    if (speed > 0) {
      const ahead = this.x + this.facing * 8;
      if (!w.groundAt(ahead, this.y + 2) || w.solidAt(ahead, this.y - 12)) {
        if (this.state === 'patrol') this.facing = -this.facing;
        speed = 0;
      }
      b.vx = this.facing * speed;
    } else if (this.state === 'strike' || this.state === 'hurt' || this.state === 'recover' || this.state === 'dying') {
      if (this.state !== 'strike' || this.t >= SKELETON.attack.lungeDuration) b.vx *= Math.max(0, 1 - SKELETON.movement.frictionRate * dt);
    } else b.vx = 0;
    walk(b, dt, w);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    this.stride += Math.abs(b.vx) * dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      this.b.vx = dir * SKELETON.hit.deathKnockbackVx;
      w.sfx('bones');
      w.burst(this.x, this.y - 14, 10, BONE, 90, 4, 0.9);
      w.drop(
        this.x,
        this.y - 10,
        SKELETON.drops.soulsMin + Math.floor(w.rng.next() * SKELETON.drops.soulsSpan),
        SKELETON.drops.flaskChance,
      );
      return true;
    }
    w.burst(this.x - dir * 2, this.y - 14, 4, BONE, 70, 4, 0.6);
    // Once its blade is raised it is committed and will not flinch, and it only
    // staggers now and then, so mashing gets answered with a lunge. Struck while
    // still pulling itself together, it keeps rising.
    if (this.state !== 'strike' && this.state !== 'windup' && this.state !== 'rise' && this.poise <= 0) {
      this.set('hurt');
      this.b.vx = dir * SKELETON.hit.knockbackVx;
      this.facing = -dir;
      this.poise = SKELETON.hit.poiseCooldown;
    }
    return true;
  }

  stagger(dir: number, vx: number): boolean {
    if (this.dead || this.state === 'dormant' || this.state === 'rise') return false;
    this.set('hurt');
    this.b.vx = dir * vx;
    this.facing = -dir;
    this.poise = SKELETON.hit.poiseCooldown;
    return true;
  }

  launch(dir: number, vx: number, vy: number): boolean {
    if (!this.stagger(dir, vx)) return false;
    this.b.vy = -vy;
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    let key: string;
    switch (this.state) {
      case 'dormant':
        key = 'skel.death.2';
        break;
      case 'rise':
        key = this.t < 0.35 ? 'skel.death.2' : this.t < 0.65 ? 'skel.death.1' : 'skel.death.0';
        break;
      case 'windup':
        key = `skel.${warned(this.t, SKELETON.attack.windupDuration, 'windup')}.0`;
        break;
      case 'strike':
        key = this.t < 0.034 ? 'skel.swing.0' : 'skel.strike.0';
        break;
      case 'recover':
        key = this.t > SKELETON.attack.recoverDuration - 0.16 ? 'skel.rise.0' : 'skel.strike.1';
        break;
      case 'hurt':
        key = `skel.${shaken(this.t, SKELETON.hit.hurtDuration)}.0`;
        break;
      case 'dying':
        key = `skel.death.${this.t < 0.15 ? 0 : this.t < 0.35 ? 1 : 2}`;
        break;
      default:
        key = Math.abs(this.b.vx) > 1 ? `skel.walk.${Math.floor(this.stride / 2.5) % 8}` : `skel.idle.${Math.floor(time * 3.4 + this.phase) % 4}`;
    }
    const alpha = this.state === 'dying' && this.t > 2.9 ? Math.max(0, 1 - (this.t - 2.9) / 0.7) : 1;
    this.sprite(r, key, camX, camY, alpha);
  }

  lights(out: Light[]): void {
    if (this.dead) return;
    // Ember eyes keep it readable in the dark; the raised blade flares.
    out.push([this.x + this.facing, this.y - 18, this.state === 'windup' ? 28 : 20, this.state === 'dormant' ? 0.3 : 0.6]);
  }
}

// ── Cursed Crow ───────────────────────────────────────────────────────────
// Circles above, hangs still and shrieks, then dives in a straight line at
// where you stood. One hit brings it down.
export class Crow extends Foe {
  readonly kind = 'crow';
  private vx = 0;
  private vy = 0;
  private side = 1;
  private wait = 1.4;
  private flap = 0;
  private readonly x0: number;
  private readonly x1: number;

  constructor(x: number, y: number, rng: Rng, x0: number, x1: number) {
    super(x, y, rng, CROW.hp, 'perch');
    this.damage = CROW.damage;
    this.x0 = x0;
    this.x1 = x1;
    this.wait = CROW.hover.waitMin + rng.next() * CROW.hover.waitSpan;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return { x: this.x - CROW.hurtbox.halfWidth, y: this.y - CROW.hurtbox.height, w: CROW.hurtbox.width, h: CROW.hurtbox.height };
  }

  attackBox(): Box | null {
    return this.state === 'dive'
      ? { x: this.x - CROW.attackBox.halfWidth, y: this.y + CROW.attackBox.offsetY, w: CROW.attackBox.width, h: CROW.attackBox.height }
      : null;
  }

  update(dt: number, w: World): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    const p = w.player;
    const px = p.x + p.w / 2;
    const dx = px - this.x;
    const dy = p.y + p.h / 2 - (this.y - 6);
    switch (this.state) {
      case 'perch':
        this.facing = dx > 0 ? 1 : -1;
        if (w.playerActive && Math.abs(dx) < CROW.detection.rangeX && dy > CROW.detection.rangeYAbove && dy < CROW.detection.rangeYBelow) {
          this.set('takeoff');
          this.side = dx > 0 ? -1 : 1;
          w.sfx('caw');
        }
        break;
      case 'takeoff':
        this.vy = CROW.takeoff.vy;
        this.vx = this.side * CROW.takeoff.vx;
        if (this.t > CROW.takeoff.duration) this.set('hover');
        break;
      case 'hover': {
        const hx = Math.max(this.x0, Math.min(this.x1, px + this.side * CROW.hover.offsetX));
        const hy = p.y + CROW.hover.offsetY + Math.sin(w.time * 3 + this.phase) * 6;
        const k = Math.min(1, dt * CROW.hover.steerRate);
        this.vx += ((hx - this.x) * CROW.hover.pullGain - this.vx) * k;
        this.vy += ((hy - this.y) * CROW.hover.pullGain - this.vy) * k;
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > this.wait && w.playerActive) {
          this.set('telegraph');
          w.sfx('caw');
          w.burst(this.x + this.facing * 4, this.y - 8, 4, GLINT, 35, 3, 0.35);
        }
        break;
      }
      case 'telegraph':
        this.vx *= Math.max(0, 1 - CROW.dive.telegraphDampRate * dt);
        this.vy *= Math.max(0, 1 - CROW.dive.telegraphDampRate * dt);
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > CROW.dive.telegraphDuration) {
          const ax = px - this.x;
          const ay = p.y + p.h - 4 - this.y;
          const len = Math.hypot(ax, ay) || 1;
          this.vx = (ax / len) * CROW.dive.speed;
          this.vy = (ay / len) * CROW.dive.speed;
          this.facing = this.vx > 0 ? 1 : -1;
          this.set('dive');
        }
        break;
      case 'dive':
        if (this.t > CROW.dive.maxDuration || w.solidAt(this.x, this.y + 1) || w.solidAt(this.x + this.facing * 7, this.y - 6)) {
          this.set('recover');
          this.vx *= CROW.recover.bounceVxFactor;
          this.vy = CROW.recover.bounceVy;
          if (w.solidAt(this.x, this.y + 1)) w.burst(this.x, this.y, 4, DUST, 30, 1);
        }
        break;
      case 'recover':
        this.vy += (CROW.recover.targetVy - this.vy) * Math.min(1, dt * CROW.recover.liftRate);
        this.vx *= Math.max(0, 1 - CROW.recover.dampRate * dt);
        if (this.t > CROW.recover.duration) {
          this.set('hover');
          this.wait = CROW.hover.postRecoverWaitMin + w.rng.next() * CROW.hover.postRecoverWaitSpan;
          this.side = w.rng.next() < 0.5 ? -1 : 1;
        }
        break;
      case 'dying':
        this.vy = Math.min(CROW.death.maxFall, this.vy + CROW.death.gravity * dt);
        if (w.solidAt(this.x, this.y + 1)) {
          this.vy = 0;
          this.vx = 0;
        }
        if (this.t > CROW.death.duration) this.gone = true;
        break;
    }
    if (this.state !== 'perch') {
      this.x = Math.max(this.x0 - CROW.hover.leashPadding, Math.min(this.x1 + CROW.hover.leashPadding, this.x + this.vx * dt));
      this.y = Math.max(CROW.hover.minY, this.y + this.vy * dt);
      if (this.state !== 'dying' && this.state !== 'dive') {
        // Never drift into the floor.
        while (this.y > 20 && w.solidAt(this.x, this.y)) this.y -= 1;
      }
    }
    this.flap += dt * (this.state === 'telegraph' ? 22 : this.state === 'takeoff' ? 16 : 10);
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (this.dead) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    this.dead = true;
    this.set('dying');
    this.vx = dir * CROW.death.knockbackVx;
    this.vy = CROW.death.knockbackVy;
    w.sfx('caw');
    w.burst(this.x, this.y - 6, 9, FEATHER, 70, 1, 1.1);
    w.drop(
      this.x,
      this.y - 6,
      CROW.drops.soulsMin + Math.floor(w.rng.next() * CROW.drops.soulsSpan),
      CROW.drops.flaskChance,
    );
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    let key: string;
    if (this.state === 'perch') key = `crow.perch.${Math.floor(time * 0.6 + this.phase) % 2}`;
    else if (this.state === 'dive') key = 'crow.dive.0';
    else if (this.state === 'dying') key = 'crow.hurt.0';
    else key = `crow.fly.${Math.floor(this.flap) % 4}`;
    const alpha = this.state === 'dying' && this.t > 1 ? Math.max(0, 1 - (this.t - 1) / 0.4) : 1;
    // A flying picture keeps room under the feet line for the beat of the wings.
    if (this.state !== 'perch') camY -= CROW_WING_ROOM;
    this.sprite(r, key, camX, camY, alpha);
    // About to dive: it pulses ember-red so the warning reads even in the dark.
    if (this.state === 'telegraph') r.drawFeet(key, this.x - camX, this.y - camY + 1, this.facing < 0, 0.3 + 0.3 * Math.sin(this.t * 28), WARN);
  }

  lights(out: Light[]): void {
    if (!this.dead) out.push([this.x, this.y - 6, this.state === 'telegraph' ? 26 : this.state === 'perch' ? 12 : 18, this.state === 'perch' ? 0.35 : 0.6]);
  }
}

// ── The Forgotten Guardian ────────────────────────────────────────────────
// Three attacks, each with its own wind-up and its own opening:
//   overhead slam   sword rises (0.75s) → slam → long recovery beside you
//   charge          drops low, core flares → runs the arena → staggers on the wall
// ── The Forgotten Guardian ────────────────────────────────────────────────
// A towering hollow shell of Ember Order iron, dragging a broadsword through
// the ash. Six telegraphed attacks across two escalating phases:
//   slam            raise overhead → heavy strike → long recovery (P2: twin shockwaves)
//   charge          crouch & roar → full-arena rush → wall stagger (opening)
//   sweep           crouch → low forward lunge (jump it) → brief recovery
//   leap            crouch & lock target → vaulted arc → Ember Crater blast (P2: twin shockwaves)
//   pillar          raise blade → Ashfall floor sigils → Pyre Pillars (P2: shifted 2nd wave)
//   nova            crouch & inward draw → Crucible Nova burst (P2: 3 Ember Shards)
// Below half health it roars (throwing you back, clearing hazards, untouchable
// while it does), speeds up and escalates every signature rite.

export interface GuardianShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
}

/** Three-slab circular hitbox approximation for Crucible Nova. */
function discZones(cx: number, cy: number, r: number): Box[] {
  return [
    { x: cx - r, y: cy - r * 0.42, w: r * 2, h: r * 0.84 },
    { x: cx - r * 0.76, y: cy - r * 0.72, w: r * 1.52, h: r * 1.44 },
    { x: cx - r * 0.42, y: cy - r * 0.94, w: r * 0.84, h: r * 1.88 },
  ];
}

/** Wall-safe horizontal draw used during Crucible Nova wind-up (slower than player run). */
function pullPlayerToward(w: World, toX: number, speed: number, dt: number): void {
  const p = w.player;
  const dx = toX - (p.x + p.w / 2);
  if (!w.playerActive || Math.abs(dx) < 6) return;
  const step = Math.sign(dx) * speed * dt;
  const edge = (step > 0 ? p.x + p.w : p.x) + step;
  if (!w.solidAt(edge, p.y + 1) && !w.solidAt(edge, p.y + p.h / 2) && !w.solidAt(edge, p.y + p.h - 2)) p.x += step;
}

export class Guardian extends Foe {
  readonly kind = 'guardian';
  private b: Body;
  phase2 = false;
  clock = 0;
  floorY: number;
  override get brawls(): boolean {
    return true;
  }
  private stride = 0;
  private stepT = 0;
  private last: string[] = [];
  /** Called once when the death animation settles. */
  onDefeat: (() => void) | null = null;
  private settled = false;
  /** Fallen, and its defeat not yet settled (onDefeat runs after GUARDIAN.dyingDuration): the win is still to be kept. */
  get settling(): boolean {
    return this.dead && !this.settled;
  }
  /** The visitor prefers reduced motion: no shudder on the wind-ups. */
  private still = false;

  /** Detected interior wall bounds of the Guardian's chamber (px). */
  private arenaLeft = 0;
  private arenaRight = 0;
  private arenaReady = false;

  /** Ember Leap Slam state (read by drawGuardianFx). */
  leapStartX = 0;
  leapTargetX = 0;
  leapArcY = 0;

  /** Ashfall Pillars locked ground X positions & Phase II second-wave counter. */
  pillarXs: number[] = [];
  pillarBeat = 0;

  /** Phase II Crucible Nova ember shards (cleared on roar & death). */
  shards: GuardianShard[] = [];

  /** Active one-shot PixelFX playing over impact and smoothly fading into recovery. */
  fxKind: CryptFxId | null = null;
  fxT = 0;
  fxX = 0;
  fxY = 0;
  fxFlip = false;
  fxPillars: number[] = [];

  constructor(x: number, y: number, rng: Rng, defeated = false) {
    super(x, y, rng, GUARDIAN.hp, defeated ? 'defeated' : 'dormant');
    this.floorY = y;
    this.b = {
      x: x - GUARDIAN.body.width / 2,
      y: y - GUARDIAN.body.height,
      w: GUARDIAN.body.width,
      h: GUARDIAN.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.facing = -1;
    if (defeated) {
      this.dead = true;
      this.hp = 0;
    }
  }

  get isBoss(): boolean {
    return true;
  }

  protected override set(state: string): void {
    super.set(state);
    this.damage =
      state === 'sweep'
        ? GUARDIAN.damage.sweep
        : state === 'charge'
          ? GUARDIAN.damage.charge
          : state === 'leapBlast'
            ? GUARDIAN.damage.leap
            : state === 'pillarStrike'
              ? GUARDIAN.damage.pillar
              : state === 'novaStrike'
                ? GUARDIAN.damage.nova
                : GUARDIAN.damage.slam;
  }

  get awake(): boolean {
    return this.state !== 'dormant' && this.state !== 'defeated';
  }

  wake(): void {
    if (this.state === 'dormant') this.set('rise');
  }

  private playFx(kind: CryptFxId, x: number, y: number, flip = false, pillars?: number[]): void {
    this.fxKind = kind;
    this.fxT = 0;
    this.fxX = x;
    this.fxY = y;
    this.fxFlip = flip;
    this.fxPillars = pillars ? [...pillars] : [];
  }

  private clearHazards(): void {
    this.shards = [];
    this.pillarXs = [];
    this.pillarBeat = 0;
    this.leapArcY = 0;
    this.b.y = this.floorY - this.b.h;
    this.y = this.floorY;
  }

  private probeArena(w: World): void {
    if (this.arenaReady) return;
    this.arenaReady = true;
    const probeY = this.floorY - 24;
    let lx = this.x;
    for (let step = 0; step < 80; step++) {
      if (w.solidAt(lx - 8, probeY)) break;
      lx -= 8;
    }
    let rx = this.x;
    for (let step = 0; step < 80; step++) {
      if (w.solidAt(rx + 8, probeY)) break;
      rx += 8;
    }
    this.arenaLeft = lx;
    this.arenaRight = Math.max(lx + 160, rx);
  }

  /** Computes evenly spaced Ashfall Pillar ground positions with guaranteed safe dodge gaps. */
  private planPillars(px: number, shift: boolean): number[] {
    const innerL = this.arenaLeft + 26;
    const innerR = this.arenaRight - 26;
    const count = this.phase2 ? GUARDIAN.pillar.countP2 : GUARDIAN.pillar.countP1;
    const span = Math.max(120, innerR - innerL);
    const step = Math.max(GUARDIAN.pillar.minGap, span / count);

    if (shift && this.pillarXs.length > 0) {
      const shifted: number[] = [];
      for (let i = 0; i < this.pillarXs.length - 1; i++) {
        shifted.push(Math.round((this.pillarXs[i]! + this.pillarXs[i + 1]!) / 2));
      }
      const first = this.pillarXs[0]!;
      const last = this.pillarXs[this.pillarXs.length - 1]!;
      if (first - innerL >= GUARDIAN.pillar.minGap * 0.65) shifted.unshift(Math.round((innerL + first) / 2));
      if (innerR - last >= GUARDIAN.pillar.minGap * 0.65 && shifted.length < count) {
        shifted.push(Math.round((last + innerR) / 2));
      }
      if (shifted.length > 0) return shifted.slice(0, count);
    }

    const anchor = Math.max(innerL + 8, Math.min(innerR - 8, Math.round(px)));
    const xs = [anchor];
    for (let k = 1; xs.length < count && k <= count + 2; k++) {
      const left = Math.round(anchor - k * step);
      const right = Math.round(anchor + k * step);
      if (left >= innerL && xs.length < count) xs.push(left);
      if (right <= innerR && xs.length < count) xs.push(right);
    }
    xs.sort((a, b) => a - b);
    return xs;
  }

  hurtbox(): Box | null {
    if (this.dead || this.state === 'dormant' || this.state === 'rise') return null;
    return {
      x: this.b.x,
      y: this.b.y - this.leapArcY + GUARDIAN.body.hurtInsetTop,
      w: this.b.w,
      h: this.b.h - GUARDIAN.body.hurtInsetTop,
    };
  }

  /** Active area-of-effect & shard hurtboxes (excluding classic melee boxes). */
  zones(): Box[] {
    const out: Box[] = [];
    if (this.state === 'leapBlast' && this.t < GUARDIAN.leap.blastActive) {
      const { blastHalfWidth, blastHeight } = GUARDIAN.leap;
      out.push({ x: this.x - blastHalfWidth, y: this.floorY - blastHeight, w: blastHalfWidth * 2, h: blastHeight });
    }
    if (this.state === 'pillarStrike') {
      const { width, height } = GUARDIAN.pillar;
      for (const px of this.pillarXs) {
        out.push({ x: px - width / 2, y: this.floorY - height, w: width, h: height });
      }
    }
    if (this.state === 'novaStrike') {
      out.push(...discZones(this.x, this.y - 24, GUARDIAN.nova.radius));
    }
    const sz = GUARDIAN.nova.shardSize;
    for (const s of this.shards) {
      out.push({ x: s.x - sz / 2, y: s.y - sz / 2, w: sz, h: sz });
    }
    return out;
  }

  override attackBox(target?: Box): Box | null {
    if (this.dead) return null;
    const f = this.facing;
    // Classic melee hitboxes: end right where the drawn greatsword ends (verified by adventure.test.ts).
    if (this.state === 'slam' && this.t < GUARDIAN.slam.activeDuration) {
      this.damage = GUARDIAN.damage.slam;
      const box = GUARDIAN.slam.box;
      const b = { x: f > 0 ? this.x + box.offsetX : this.x - box.leftOffsetX, y: this.y + box.offsetY, w: box.width, h: box.height };
      if (!target || overlap(b, target)) return b;
    }
    if (this.state === 'charge') {
      this.damage = GUARDIAN.damage.charge;
      const box = GUARDIAN.charge.box;
      const b = { x: f > 0 ? this.x + box.offsetX : this.x - box.leftOffsetX, y: this.y + box.offsetY, w: box.width, h: box.height };
      if (!target || overlap(b, target)) return b;
    }
    if (this.state === 'sweep' && this.t < GUARDIAN.sweep.activeDuration) {
      this.damage = GUARDIAN.damage.sweep;
      const box = GUARDIAN.sweep.box;
      const b = { x: f > 0 ? this.x + box.offsetX : this.x - box.leftOffsetX, y: this.y + box.offsetY, w: box.width, h: box.height };
      if (!target || overlap(b, target)) return b;
    }

    // Expanded PixelFX attacks (Ember Leap crater, Ashfall Pillars, Crucible Nova)
    if (this.state === 'leapBlast' && this.t < GUARDIAN.leap.blastActive) {
      this.damage = GUARDIAN.damage.leap;
      const { blastHalfWidth, blastHeight } = GUARDIAN.leap;
      const b = { x: this.x - blastHalfWidth, y: this.floorY - blastHeight, w: blastHalfWidth * 2, h: blastHeight };
      if (!target || overlap(b, target)) return b;
    }
    if (this.state === 'pillarStrike') {
      this.damage = GUARDIAN.damage.pillar;
      const { width, height } = GUARDIAN.pillar;
      const boxes = this.pillarXs.map((px) => ({ x: px - width / 2, y: this.floorY - height, w: width, h: height }));
      const hit = target ? boxes.find((b) => overlap(b, target)) : boxes[0];
      if (hit) return hit;
    }
    if (this.state === 'novaStrike') {
      this.damage = GUARDIAN.damage.nova;
      const boxes = discZones(this.x, this.y - 24, GUARDIAN.nova.radius);
      const hit = target ? boxes.find((b) => overlap(b, target)) : boxes[0];
      if (hit) return hit;
    }

    // Phase II Crucible Nova ember shards
    if (this.shards.length > 0) {
      const sz = GUARDIAN.nova.shardSize;
      const boxes = this.shards.map((s) => ({ x: s.x - sz / 2, y: s.y - sz / 2, w: sz, h: sz }));
      const hit = target ? boxes.find((b) => overlap(b, target)) : boxes[0];
      if (hit) {
        this.damage = GUARDIAN.damage.shard;
        return hit;
      }
    }
    return null;
  }

  /** His footfalls as he runs. */
  private tramp(dt: number, w: World): void {
    this.stepT += dt;
    if (this.stepT <= GUARDIAN.walk.step) return;
    this.stepT = 0;
    w.shake(0.05);
    w.sfx('thud');
  }

  private choose(w: World): void {
    this.probeArena(w);
    const p = w.player;
    const px = p.x + p.w / 2;
    const dx = px - this.x;
    const dist = Math.abs(dx);
    this.facing = dx > 0 ? 1 : -1;
    const roll = w.rng.next();
    let next: string;
    if (dist > GUARDIAN.ai.chargeRange) {
      if (roll < GUARDIAN.ai.chargeChanceAtRange) next = 'chargeWind';
      else if (roll < GUARDIAN.ai.chargeChanceAtRange + GUARDIAN.ai.leapChanceAtRange) next = 'leapWind';
      else if (roll < 0.8) next = 'pillarWind';
      else next = 'walk';
    } else if (dist < GUARDIAN.ai.sweepRange) {
      const sweepP = this.phase2 ? GUARDIAN.ai.sweepChanceP2 : GUARDIAN.ai.sweepChanceP1;
      const novaP = this.phase2 ? GUARDIAN.ai.novaChanceP2 : GUARDIAN.ai.novaChanceP1;
      if (roll < sweepP) next = 'sweepWind';
      else if (roll < sweepP + novaP) next = 'novaWind';
      else next = 'slamWind';
    } else if (dist < GUARDIAN.ai.slamRange) {
      if (roll < 0.34) next = 'slamWind';
      else if (roll < 0.58) next = 'novaWind';
      else if (roll < 0.78) next = 'sweepWind';
      else next = 'pillarWind';
    } else {
      const midMoves = ['walk', 'slamWind', 'chargeWind', 'leapWind', 'pillarWind'] as const;
      next = midMoves[Math.floor(roll * midMoves.length)]!;
    }
    // Never the same attack three times running.
    if (this.last.length >= GUARDIAN.ai.maxConsecutiveRepeats && this.last[0] === next && this.last[1] === next) {
      const alt: Record<string, string> = {
        chargeWind: 'leapWind',
        leapWind: 'pillarWind',
        pillarWind: 'slamWind',
        slamWind: 'novaWind',
        novaWind: 'sweepWind',
        sweepWind: 'slamWind',
        walk: 'chargeWind',
      };
      next = alt[next] ?? 'slamWind';
    }
    this.last.unshift(next);
    this.last.length = Math.min(this.last.length, GUARDIAN.ai.maxConsecutiveRepeats);

    if (next === 'leapWind') {
      this.leapStartX = this.x;
      this.leapTargetX = Math.max(this.arenaLeft + 26, Math.min(this.arenaRight - 26, Math.round(px)));
      this.leapArcY = 0;
      this.facing = this.leapTargetX >= this.x ? 1 : -1;
      w.sfx('roar');
    } else if (next === 'pillarWind') {
      this.pillarBeat = 0;
      this.pillarXs = this.planPillars(px, false);
      w.sfx('kindle');
    } else if (next === 'novaWind') {
      w.sfx('charge');
    } else if (next === 'chargeWind' || next === 'slamWind') {
      w.sfx('roar');
    }
    this.set(next);
  }

  update(dt: number, w: World): void {
    this.t += dt;
    this.clock += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.fxKind) {
      this.fxT += dt;
      if (this.fxT > 1.1) {
        this.fxKind = null;
        this.fxPillars = [];
      }
    }
    this.still = w.reduced;
    const b = this.b;
    const tempo = this.phase2 ? GUARDIAN.phase2.tempoMultiplier : 1;
    const p = w.player;
    const px = p.x + p.w / 2;
    const dx = px - this.x;

    // Tick active Phase II ember shards (always cleared on wall, lifetime, roar, or death)
    if (this.shards.length > 0 && !this.dead) {
      const keep: GuardianShard[] = [];
      for (const s of this.shards) {
        s.t += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.t >= GUARDIAN.nova.shardLife || w.solidAt(s.x, s.y)) {
          w.burst(s.x, s.y, 5, EMBER, 70, 3, 0.3);
        } else {
          keep.push(s);
        }
      }
      this.shards = keep;
    }

    let vx = 0;
    let skipWalk = false;
    switch (this.state) {
      case 'dormant':
      case 'defeated':
        break;
      case 'rise':
        this.probeArena(w);
        if (this.t < 0.05) w.shake(0.3);
        if (this.t > GUARDIAN.riseDuration) this.set('idle');
        break;
      case 'idle':
        this.probeArena(w);
        this.facing = dx > 0 ? 1 : -1;
        // He does not wait for you between two blows (T-150).
        if (this.pursuit) {
          vx = this.pursuit.velocity(this, dx, dt, w);
          if (Math.abs(vx) > 15) this.tramp(dt, w);
        } else if (w.playerActive && Math.abs(dx) > GUARDIAN.walk.stopRange) {
          vx = this.facing * (this.phase2 ? GUARDIAN.walk.speedP2 : GUARDIAN.walk.speedP1);
          this.tramp(dt, w);
        }
        if (this.t > GUARDIAN.idleDuration * tempo && w.playerActive && this.unhurried) this.choose(w);
        break;
      case 'walk':
        this.facing = dx > 0 ? 1 : -1;
        vx = this.facing * (this.phase2 ? GUARDIAN.walk.speedP2 : GUARDIAN.walk.speedP1);
        this.tramp(dt, w);
        if ((Math.abs(dx) < GUARDIAN.walk.stopRange || this.t > GUARDIAN.walk.maxDuration) && this.unhurried) this.choose(w);
        break;
      case 'slamWind':
        if (this.t > GUARDIAN.slam.windupDuration * tempo) {
          this.set('slam');
          const tipX = this.x + this.facing * 32;
          this.playFx('guardSlam', tipX, this.y, this.facing < 0);
          w.shake(0.55);
          w.sfx('slam');
          w.burst(tipX, this.y - 2, 14, DUST, 90, 1, 0.8);
          w.burst(tipX, this.y - 4, 8, EMBER, 120, 3, 0.5);
          if (this.phase2) {
            w.shock(tipX, this.y, 1);
            w.shock(tipX, this.y, -1);
          }
        }
        break;
      case 'slam':
        if (this.t > GUARDIAN.slam.stateDuration) this.set('slamRecover');
        break;
      case 'slamRecover':
        if (this.t > GUARDIAN.slam.recoverDuration * (this.phase2 ? GUARDIAN.slam.recoverP2Multiplier : 1)) this.set('idle');
        break;
      case 'chargeWind':
        if (this.t > GUARDIAN.charge.windupDuration * tempo) {
          this.set('charge');
          w.sfx('dash');
        }
        if (Math.random() < dt * 20) w.burst(this.x + this.facing * 30, this.y - 30, 1, EMBER, 20, 3, 0.4);
        break;
      case 'charge':
        // Runs until the wall stops it, so slipping past always earns the stagger.
        vx = this.facing * (this.phase2 ? GUARDIAN.charge.speedP2 : GUARDIAN.charge.speedP1);
        if (Math.random() < dt * 30) w.burst(this.x - this.facing * 8, this.y - 2, 1, DUST, 30, 1, 0.5);
        if (this.t > GUARDIAN.charge.maxDuration) this.set('chargeRecover');
        break;
      case 'chargeRecover':
        if (this.t > GUARDIAN.charge.recoverDuration) this.set('idle');
        break;
      case 'sweepWind':
        if (this.t > GUARDIAN.sweep.windupDuration * tempo) {
          this.set('sweep');
          this.playFx('guardSweep', this.x + this.facing * 12, this.y - 16, this.facing < 0);
          w.sfx('swing');
        }
        break;
      case 'sweep':
        vx = this.t < GUARDIAN.sweep.lungeDuration ? this.facing * GUARDIAN.sweep.lungeSpeed : 0;
        if (this.t > GUARDIAN.sweep.stateDuration) this.set('sweepRecover');
        break;
      case 'sweepRecover':
        if (this.t > GUARDIAN.sweep.recoverDuration) this.set('idle');
        break;
      case 'leapWind':
        if (this.t > GUARDIAN.leap.windupDuration * tempo) {
          this.leapStartX = this.x;
          this.leapArcY = 0;
          w.sfx('dash');
          w.burst(this.x, this.y - 4, 10, DUST, 90, 1, 0.5);
          this.set('leap');
        }
        break;
      case 'leap': {
        skipWalk = true;
        const u = Math.min(1, this.t / GUARDIAN.leap.flightDuration);
        const nx = this.leapStartX + (this.leapTargetX - this.leapStartX) * u;
        this.leapArcY = 4 * u * (1 - u) * GUARDIAN.leap.arcHeight;
        b.x = nx - b.w / 2;
        b.y = this.floorY - b.h;
        this.x = nx;
        this.y = this.floorY;
        if (u >= 1) {
          this.leapArcY = 0;
          this.set('leapBlast');
          this.playFx('emberCrater', this.x, this.floorY);
          w.shake(0.65);
          w.sfx('slam');
          w.burst(this.x, this.floorY - 4, 18, DUST, 110, 4, 0.7);
          w.burst(this.x, this.floorY - 6, 14, EMBER, 135, 3, 0.55);
          if (this.phase2) {
            w.shock(this.x, this.floorY, 1);
            w.shock(this.x, this.floorY, -1);
          }
        }
        break;
      }
      case 'leapBlast':
        if (this.t > GUARDIAN.leap.blastActive) this.set('leapRecover');
        break;
      case 'leapRecover':
        if (this.t > GUARDIAN.leap.recoverDuration * (this.phase2 ? GUARDIAN.leap.recoverP2Multiplier : 1)) this.set('idle');
        break;
      case 'pillarWind': {
        const dur = this.pillarBeat > 0 ? GUARDIAN.pillar.beatGap : GUARDIAN.pillar.windupDuration * tempo;
        if (this.t > dur) {
          this.set('pillarStrike');
          this.playFx('pyrePillar', this.x, this.floorY, false, this.pillarXs);
          w.shake(0.45);
          w.sfx('slam');
          w.sfx('flare');
          for (const pxCol of this.pillarXs) {
            w.burst(pxCol, this.floorY - 6, 10, EMBER, 115, 3, 0.5);
          }
        }
        break;
      }
      case 'pillarStrike':
        if (this.t > GUARDIAN.pillar.strikeDuration) {
          if (this.phase2 && this.pillarBeat === 0) {
            this.pillarBeat = 1;
            this.pillarXs = this.planPillars(px, true);
            w.sfx('kindle');
            this.set('pillarWind');
          } else {
            this.pillarXs = [];
            this.pillarBeat = 0;
            this.set('pillarRecover');
          }
        }
        break;
      case 'pillarRecover':
        if (this.t > GUARDIAN.pillar.recoverDuration * (this.phase2 ? GUARDIAN.pillar.recoverP2Multiplier : 1)) {
          this.set('idle');
        }
        break;
      case 'novaWind':
        pullPlayerToward(w, this.x, GUARDIAN.nova.pullSpeed, dt);
        if (this.t > GUARDIAN.nova.windupDuration * tempo) {
          this.set('novaStrike');
          this.playFx('cinderNova', this.x, this.y - 24);
          w.shake(0.55);
          w.sfx('flare');
          w.sfx('slam');
          w.burst(this.x, this.y - 24, 18, EMBER, 145, 3, 0.6);
          if (this.phase2) {
            const spd = GUARDIAN.nova.shardSpeed;
            const sy = this.y - 16;
            const dirs: ReadonlyArray<readonly [number, number]> = [
              [-1, -0.05],
              [1, -0.05],
              [this.facing * 0.92, -0.38],
            ];
            for (const [dvx, dvy] of dirs.slice(0, GUARDIAN.nova.shardCountP2)) {
              this.shards.push({ x: this.x + Math.sign(dvx) * 14, y: sy, vx: dvx * spd, vy: dvy * spd, t: 0 });
            }
          }
        }
        break;
      case 'novaStrike':
        if (this.t > GUARDIAN.nova.strikeDuration) this.set('novaRecover');
        break;
      case 'novaRecover':
        if (this.t > GUARDIAN.nova.recoverDuration * (this.phase2 ? GUARDIAN.nova.recoverP2Multiplier : 1)) this.set('idle');
        break;
      case 'stagger':
        if (this.t > GUARDIAN.charge.staggerDuration) this.set('idle');
        break;
      case 'roar':
        if (this.t > GUARDIAN.phase2.roarDuration) this.set('idle');
        break;
      case 'dying':
        if (Math.random() < dt * 25) w.burst(this.x + (Math.random() - 0.5) * 20, this.y - 10 - Math.random() * 30, 1, EMBER, 30, 3, 0.8);
        if (this.t > GUARDIAN.dyingDuration && !this.settled) {
          this.settled = true;
          w.shake(0.6);
          w.sfx('slam');
          w.burst(this.x, this.y - 6, 22, DUST, 110, 4, 1);
          this.onDefeat?.();
        }
        if (this.t > GUARDIAN.dyingDuration) this.state = 'defeated';
        break;
    }

    if (!skipWalk) {
      b.vx = vx;
      const before = b.x;
      walk(b, dt, w);
      if (this.state === 'charge' && this.t > GUARDIAN.charge.wallCheckGrace && Math.abs(b.x - before) < Math.abs(vx) * dt * GUARDIAN.charge.wallStallFactor) {
        // Ran into the wall: the opening the charge was hiding.
        this.set('stagger');
        w.shake(0.6);
        w.stop(0.08);
        w.sfx('slam');
        w.burst(this.x + this.facing * 14, this.y - 26, 12, DUST, 90, 4, 0.8);
      }
      this.x = b.x + b.w / 2;
      this.y = b.y + b.h;
      if (b.grounded) this.floorY = this.y;
      this.stride += Math.abs(b.x - before);
    }
  }

  hit(dmg: number, _dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    if (this.state === 'roar') {
      // Blows glance off while it roars.
      w.burst(this.x, this.y - 30, 3, EMBER, 60, 3, 0.3);
      return false;
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 0.1;
    w.burst(this.x, this.y - 26 - this.leapArcY, 5, EMBER, 80, 3, 0.4);
    if (this.hp <= 0) {
      this.dead = true;
      this.clearHazards();
      this.fxKind = null;
      this.set('dying');
      w.stop(0.2);
      w.shake(0.7);
      w.sfx('roar');
      w.drop(this.x, this.y - 30, GUARDIAN.drops.souls, GUARDIAN.drops.flaskChance);
      return true;
    }
    if (!this.phase2 && this.hp <= this.maxHp / GUARDIAN.phase2HpDivisor) {
      this.phase2 = true;
      this.clearHazards();
      this.set('roar');
      w.shove(this.x, GUARDIAN.phase2.roarShoveForce);
      w.shake(0.5);
      w.sfx('roar');
      w.burst(this.x, this.y - 30, 16, EMBER, 140, 3, 0.7);
    }
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    let key: string;
    const tempo = this.phase2 ? GUARDIAN.phase2.tempoMultiplier : 1,
      G = GUARDIAN,
      t = this.t;
    switch (this.state === 'idle' && Math.abs(this.b.vx) > 1 ? 'walk' : this.state) {
      case 'dormant':
        key = 'guard.death.0';
        break;
      case 'rise':
        key = t < 0.8 ? 'guard.death.0' : t < 1 ? 'guard.rise.0' : 'guard.idle.0';
        break;
      case 'walk':
        key = `guard.run.${Math.floor(this.stride / 5.2) % 8}`;
        break;
      case 'slamWind':
        key = `guard.${warned(t, G.slam.windupDuration * tempo, 'raise')}.0`;
        break;
      case 'pillarWind':
      case 'pillarStrike':
      case 'novaStrike':
      case 'roar':
        key = t < 0.08 && this.state !== 'pillarStrike' ? 'guard.lift.0' : 'guard.raise.0';
        break;
      case 'leap':
        key = t < G.leap.flightDuration * 0.5 ? 'guard.raise.0' : t < G.leap.flightDuration * 0.66 ? 'guard.swing.0' : 'guard.slam.0';
        break;
      case 'slam':
        key = `guard.${struck(t, 'slam')}.0`;
        break;
      case 'leapBlast':
        key = 'guard.slam.0';
        break;
      case 'slamRecover':
        key = `guard.${eased(t, G.slam.recoverDuration * (this.phase2 ? G.slam.recoverP2Multiplier : 1), 'slam', 'heave')}.0`;
        break;
      case 'leapRecover':
        key = `guard.${eased(t, G.leap.recoverDuration * (this.phase2 ? G.leap.recoverP2Multiplier : 1), 'slam', 'heave')}.0`;
        break;
      case 'chargeWind':
      case 'sweepWind':
      case 'leapWind':
      case 'novaWind': {
        const long = (this.state === 'chargeWind' ? G.charge : this.state === 'sweepWind' ? G.sweep : this.state === 'leapWind' ? G.leap : G.nova).windupDuration * tempo;
        key = `guard.${warned(t, long, 'crouch', 'sink', 'brace')}.0`;
        break;
      }
      case 'charge':
      case 'sweep':
        key = `guard.${struck(t, 'charge', 'thrust')}.0`;
        break;
      case 'stagger':
        key = t < 0.09 ? 'guard.reel.0' : `guard.${eased(t, G.charge.staggerDuration, 'stagger')}.0`;
        break;
      case 'dying':
        key = 'guard.death.0';
        break;
      case 'defeated':
        key = 'guard.death.1';
        break;
      default:
        key = `guard.idle.${Math.floor(time * 3) % 4}`;
    }
    // Wind-up shudder (suppressed under reduced motion; lights & PixelFX carry the telegraph cleanly).
    const winding =
      this.state === 'slamWind' ||
      this.state === 'chargeWind' ||
      this.state === 'leapWind' ||
      this.state === 'novaWind' ||
      this.state === 'pillarWind';
    const shudder = !this.still && winding && this.t > 0.3 ? Math.round(Math.sin(time * 60)) : 0;
    const savedY = this.y;
    this.x += shudder;
    this.y = savedY - Math.round(this.leapArcY);
    this.sprite(r, key, camX, camY);
    this.x -= shudder;
    this.y = savedY;
    drawGuardianFx(r, this, camX, camY, time);
  }

  lights(out: Light[]): void {
    if (this.state === 'defeated') return;
    const hot =
      this.state.endsWith('Wind') ||
      this.state === 'roar' ||
      this.state === 'leapBlast' ||
      this.state === 'novaStrike' ||
      this.state === 'pillarStrike';
    out.push([this.x + this.facing, this.y - this.leapArcY - 30, hot ? 52 : this.phase2 ? 34 : 26, hot ? 0.92 : 0.6]);
    if (this.state === 'leapWind' || this.state === 'leap') {
      out.push([this.leapTargetX, this.floorY - 8, 54, 0.55]);
    }
    if (this.state === 'leapBlast') {
      out.push([this.x, this.floorY - 12, 92, 0.95]);
    }
    if (this.state === 'pillarWind') {
      for (const pxCol of this.pillarXs) out.push([pxCol, this.floorY - 6, 46, 0.5]);
    } else if (this.state === 'pillarStrike') {
      for (const pxCol of this.pillarXs) out.push([pxCol, this.floorY - 42, 86, 0.9]);
    }
    if (this.state === 'novaWind') {
      out.push([this.x, this.y - 24, 72, 0.65]);
    } else if (this.state === 'novaStrike') {
      out.push([this.x, this.y - 24, 110, 0.95]);
    }
    for (const s of this.shards) {
      out.push([s.x, s.y, 38, 0.65]);
    }
  }
}

// ── Training dummy ────────────────────────────────────────────────────────
// A straw post that can take any number of hits: somewhere safe to try the blade.
export class Dummy extends Foe {
  readonly kind = 'dummy';
  private wobble = 0;
  private dir = 1;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, DUMMY.hp, 'idle');
  }

  hurtbox(): Box {
    return { x: this.x - DUMMY.hurtbox.halfWidth, y: this.y - DUMMY.hurtbox.height, w: DUMMY.hurtbox.width, h: DUMMY.hurtbox.height };
  }

  update(dt: number): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
    this.wobble = Math.max(0, this.wobble - dt);
  }

  hit(_dmg: number, dir: number, w: World): boolean {
    this.flash = 0.1;
    this.wobble = 0.32;
    this.dir = dir;
    w.burst(this.x, this.y - 15, 6, STRAW, 70, 1, 0.7);
    return true;
  }

  draw(r: Renderer, camX: number, camY: number): void {
    const f = this.wobble > 0.16 ? (this.dir > 0 ? 1 : 2) : this.wobble > 0.04 ? (this.dir > 0 ? 2 : 1) : 0;
    r.drawFeet(`prop.dummy.${f}`, this.x - camX, this.y - camY + 1);
    if (this.flash > 0) r.drawFeet(`prop.dummy.${f}`, this.x - camX, this.y - camY + 1, false, Math.min(1, this.flash * 9), FLASH);
  }
}

/** Stateless registry entries for Realm I (Feilheim and the Hollow Crypt). */
export const FEILHEIM_FOES: readonly FoeRegistryEntry[] = Object.freeze([
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'skeleton' }),
    create: (x, y, ctx) => new Skeleton(x, y, ctx.rng),
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'crow' }),
    create: (x, y, ctx) => {
      const range = CROW.roamTiles * ctx.tileSize;
      return new Crow(x, y, ctx.rng, x - range, x + range);
    },
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'guardian' }),
    create: (x, y, ctx) => new Guardian(x, y, ctx.rng, Boolean(ctx.flags.guardian)),
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'dummy' }),
    create: (x, y, ctx) => new Dummy(x, y, ctx.rng),
  }),
]);
