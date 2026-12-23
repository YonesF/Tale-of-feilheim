/**
 * The East Road's bestiary (T-099, D-077; the Wildlands): six foes and three rare bosses. Stats live in data/road.ts, the art in
 * world/road-art.ts (their own sheet, no atlas frames).
 *
 * As foes.ts asks of every foe: each attack passes through a readable wind-up (a pose, a sound, a glow) before it
 * can hurt, and leaves a window to strike back after. The bosses fight in the open (no arena, no gates): their own bar
 * hangs over them, and a site rolls whether its boss is home at all (`RARE_CHANCE`).
 */
import type { Renderer } from '../engine/core.ts';
import { moveBody, PHYS, type Body } from '../engine/physics.ts';
import type { Rng } from '../engine/rng.ts';
import { BEETLE, COLOSSUS, HOUND, IMP, MOORKING, RARE_CHANCE, ROAD_BOSS_NAMES, roadHp, RUSTKNIGHT, THORN, WIGHT, WYRM } from '../data/road.ts';
import { Foe } from './foes.ts';
import type { FoeRegistryEntry, FoeSpawnContext } from './registry.ts';
import { overlap, type Box, type Light, type World } from './types.ts';
import { drawAshMound, drawBoneFall, drawBossBar, drawBreath, drawEmber, drawGraveLight, drawRoadSprite } from '../world/road-art.ts';
import { eased, shaken, struck, warned } from './keys.ts';

const BONE = ['#e7dfce', '#bdb39f', '#8f8676'] as const;
const DUST = ['#50515f', '#3c3d4c', '#6a6976'] as const;
const SOIL = ['#4a3429', '#6b4c3a', '#2e211d'] as const;
const GHOST = ['#b8f7d2', '#5fe09a', '#2b3245'] as const;
const FUR = ['#2a2633', '#433e4f', '#655d72'] as const;
const BRIAR = ['#5c3866', '#b23f74', '#d7b4dc'] as const;
const EMBER = ['#fde3a0', '#f6b462', '#e88b42'] as const;
const ASH = ['#4a4340', '#6e6560', '#2b2624'] as const;
const RUST = ['#8a4b2e', '#b8693a', '#545058'] as const;
const SPARK = ['#f6f1e6', '#f6d98a', '#d99256'] as const;

/** The top of the ground near feet height at x (within two rows up or down), or null where there is none. */
export function surfaceNear(w: World, x: number, y: number): number | null {
  for (let yy = y - 34; yy <= y + 34; yy += 2) if (w.solidAt(x, yy)) return w.solidAt(x, yy - 2) ? null : Math.floor(yy / 16) * 16;
  return null;
}

/** Ground to walk on ahead: level, or one tile up or down (T-099). */
export function footing(w: World, x: number, y: number): boolean {
  return w.groundAt(x, y + 2) || w.groundAt(x, y + 18);
}

/** A wall ahead: two tiles high. A single tile is a step the walkers take. */
export function wallAt(w: World, x: number, y: number): boolean {
  return w.solidAt(x, y - 6) && w.solidAt(x, y - 22);
}

/** The top of the ground at or below y (within six tiles), or y itself if there is none. */
function floorAt(w: World, x: number, y: number): number {
  for (let yy = y; yy < y + 96; yy += 2) if (w.groundAt(x, yy)) return Math.floor(yy / 16) * 16;
  return y;
}

/**
 * The walkers' movement (T-099): as foes.ts walk(), with gravity and ledge sense, but they climb a step one tile
 * high and go down one, so the Wildlands' rolling ground does not pen them in.
 */
export function stride(b: Body, dt: number, w: World): void {
  if (b.vx !== 0) {
    const dir = Math.sign(b.vx);
    const ax = b.x + b.w / 2 + dir * (b.w / 2 + 2);
    const feetY = b.y + b.h;
    const step = w.solidAt(ax, feetY - 10);
    if (step && b.grounded && !w.solidAt(ax, feetY - 26) && !w.solidAt(b.x + b.w / 2, feetY - 18 - b.h)) b.y = Math.floor((feetY - 10) / 16) * 16 - b.h;
    else if (step || (b.grounded && !footing(w, ax, feetY))) b.vx = 0;
  }
  b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.gravity * dt);
  moveBody(b, dt, w.map);
}

function feet(w: World): { px: number; py: number } {
  const p = w.player;
  return { px: p.x + p.w / 2, py: p.y + p.h };
}

function souls(w: World, min: number, span: number): number {
  return min + Math.floor(w.rng.next() * span);
}

function makeBody(x: number, y: number, bw: number, bh: number): Body {
  return { x: x - bw / 2, y: y - bh, w: bw, h: bh, vx: 0, vy: 0, grounded: true };
}

/** The first ground at or below `y` near column x (px), within `depth`; `y` if none. */
function groundBelow(w: World, x: number, y: number, depth: number, solid = false): number {
  for (let yy = Math.floor(y) - 24; yy < y + depth; yy++) if (solid ? w.solidAt(x, yy) : w.groundAt(x, yy)) return yy;
  return y;
}

/** Shared bookkeeping: timers, the hit flash, a fade-out when dying, and the painted sprite. */
abstract class RoadFoe extends Foe {
  protected tick(dt: number): void {
    this.t += dt;
    if (this.flash > 0) this.flash -= dt;
  }

  protected paint(r: Renderer, camX: number, camY: number, pose: string, frame: number, alpha = 1, dy = 0): void {
    drawRoadSprite(r.ctx, this.kind, pose, frame, this.x - camX, this.y - camY + dy, this.facing < 0, alpha, this.flash);
  }

  /** Death frames 0..n-1 spread over `span` s, then a fade over the last `fade` s of `total`. */
  protected deathFrame(span: number, n: number): number {
    return Math.min(n - 1, Math.floor((this.t / span) * n));
  }

  protected fade(total: number, fade = 0.4): number {
    return this.t > total - fade ? Math.max(0, (total - this.t) / fade) : 1;
  }
}

// ── Moor Hound ─────────────────────────────────────────────────────────────────
// Prowls; when it sees you it runs in, stops, crouches low with its eyes flaring, then pounces in an arc.
export class Hound extends RoadFoe {
  readonly kind = 'hound';
  private b: Body;
  private home: number;
  private cooldown = 0;
  private poise = 0;
  private stride = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, HOUND.hp, 'prowl');
    this.damage = HOUND.damage;
    this.b = makeBody(x, y, HOUND.body.width, HOUND.body.height);
    this.home = x;
    this.facing = rng.next() < 0.5 ? -1 : 1;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return { x: this.b.x - 2, y: this.b.y - 3, w: this.b.w + 4, h: this.b.h + 3 };
  }

  attackBox(): Box | null {
    if (this.state !== 'pounce') return null;
    return { x: this.facing > 0 ? this.x - 2 : this.x - 14, y: this.y - 14, w: 16, h: 13 };
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.poise = Math.max(0, this.poise - dt);
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.y;
    const sees = w.playerActive && Math.abs(dx) < HOUND.detection.seeX && Math.abs(dy) < HOUND.detection.rangeY;
    const b = this.b;
    let speed = 0;
    switch (this.state) {
      case 'prowl':
        speed = HOUND.move.prowl;
        if (Math.abs(this.x - this.home) > HOUND.move.roam && Math.sign(this.x - this.home) === this.facing) this.facing = -this.facing;
        if (sees) this.set('chase');
        break;
      case 'chase':
        this.facing = dx > 0 ? 1 : -1;
        if (!sees) this.set('prowl');
        else if (Math.abs(dx) > HOUND.move.stopDist) speed = HOUND.move.run;
        if (sees && Math.abs(dx) < HOUND.pounce.rangeX && this.cooldown <= 0) {
          this.set('crouch');
          w.sfx('rattle');
        }
        break;
      case 'crouch':
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > HOUND.pounce.crouch) {
          this.set('pounce');
          b.vx = this.facing * HOUND.pounce.vx;
          b.vy = -(dy < -8 ? HOUND.pounce.vyHigh : HOUND.pounce.vy);
          b.grounded = false;
          w.sfx('dash');
          w.burst(this.x, this.y - 1, 4, DUST, 30, 1);
        }
        break;
      case 'pounce':
        break;
      case 'recover':
        if (this.t > HOUND.pounce.recover) {
          this.cooldown = HOUND.pounce.cooldown;
          this.set('chase');
        }
        break;
      case 'hurt':
        if (this.t > HOUND.hit.hurt) this.set('chase');
        break;
      case 'dying':
        if (this.t > HOUND.hit.dying) this.gone = true;
        break;
    }
    if (this.state === 'pounce') {
      // The one time it leaves the ground on purpose: its own arc, ledges or not.
      b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.gravity * dt);
      moveBody(b, dt, w.map);
      if ((b.grounded && this.t > 0.08) || this.t > HOUND.pounce.maxAir) {
        this.set('recover');
        w.sfx('thud');
        w.burst(this.x, this.y - 1, 5, DUST, 40, 1);
      }
    } else {
      if (speed > 0) {
        const ahead = this.x + this.facing * 10;
        if (!footing(w, ahead, this.y) || wallAt(w, ahead, this.y)) {
          if (this.state === 'prowl') this.facing = -this.facing;
          speed = 0;
        }
        b.vx = this.facing * speed;
      } else b.vx *= Math.max(0, 1 - 10 * dt);
      stride(b, dt, w);
    }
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
      this.b.vx = dir * HOUND.hit.deathVx;
      w.sfx('bones');
      w.burst(this.x, this.y - 6, 10, FUR, 80, 4, 0.8);
      w.drop(this.x, this.y - 6, souls(w, HOUND.drops.soulsMin, HOUND.drops.soulsSpan), HOUND.drops.flaskChance);
      return true;
    }
    w.burst(this.x - dir * 2, this.y - 6, 4, FUR, 60, 1, 0.5);
    if (this.state !== 'pounce' && this.state !== 'crouch' && this.poise <= 0) this.stagger(dir, HOUND.hit.knockbackVx);
    return true;
  }

  stagger(dir: number, vx: number): boolean {
    if (this.dead) return false;
    this.set('hurt');
    this.b.vx = dir * vx;
    this.facing = -dir;
    this.poise = HOUND.hit.poise;
    return true;
  }

  launch(dir: number, vx: number, vy: number): boolean {
    if (!this.stagger(dir, vx)) return false;
    this.b.vy = -vy;
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    switch (this.state) {
      case 'crouch':
        return this.paint(r, camX, camY, warned(this.t, HOUND.pounce.crouch, 'windup'), 0);
      case 'pounce':
        return this.paint(r, camX, camY, struck(this.t, 'attack'), 0);
      case 'recover':
        return this.paint(r, camX, camY, eased(this.t, HOUND.pounce.recover, 'recover'), 0);
      case 'hurt':
        return this.paint(r, camX, camY, shaken(this.t, HOUND.hit.hurt), 0);
      case 'dying':
        return this.paint(r, camX, camY, 'death', this.deathFrame(0.4, 2), this.fade(HOUND.hit.dying));
      default:
        if (Math.abs(this.b.vx) > 1) this.paint(r, camX, camY, 'move', Math.floor(this.stride / 2.5) % 8);
        else this.paint(r, camX, camY, 'idle', Math.floor(time * 4 + this.phase) % 4);
    }
  }

  lights(out: Light[]): void {
    if (!this.dead) out.push([this.x + this.facing * 11, this.y - 13, this.state === 'crouch' ? 22 : 12, 0.45]);
  }
}

// ── Barrow Wight ────────────────────────────────────────────────────────────────
// Drifts a hand above the ground. Close enough, it draws its blade back over its hood (eyes flare white), then lunges.
export class Wight extends RoadFoe {
  readonly kind = 'wight';
  private home: number;
  private base: number;
  private vx = 0;
  private cooldown = 0;
  private poise = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, WIGHT.hp, 'drift');
    this.damage = WIGHT.damage;
    this.home = x;
    this.base = y;
    this.facing = rng.next() < 0.5 ? -1 : 1;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return { x: this.x - WIGHT.hurtbox.halfWidth, y: this.y - WIGHT.hurtbox.height, w: WIGHT.hurtbox.halfWidth * 2, h: WIGHT.hurtbox.height };
  }

  attackBox(): Box | null {
    if (this.state !== 'lunge' || this.t > WIGHT.lunge.active) return null;
    const a = WIGHT.attackBox;
    return { x: this.facing > 0 ? this.x : this.x - a.reach, y: this.y + a.offsetY, w: a.reach, h: a.height };
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.poise = Math.max(0, this.poise - dt);
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.base;
    const sees = w.playerActive && Math.abs(dx) < WIGHT.detection.seeX && Math.abs(dy) < WIGHT.detection.rangeY;
    let want = 0;
    switch (this.state) {
      case 'drift':
        want = this.facing * WIGHT.move.drift;
        if (Math.abs(this.x - this.home) > 40 && Math.sign(this.x - this.home) === this.facing) this.facing = -this.facing;
        if (sees) this.set('stalk');
        break;
      case 'stalk':
        this.facing = dx > 0 ? 1 : -1;
        if (!sees) this.set('drift');
        else if (Math.abs(dx) > WIGHT.move.stopDist) want = this.facing * WIGHT.move.chase;
        if (sees && Math.abs(dx) < WIGHT.lunge.rangeX && this.cooldown <= 0) {
          this.set('windup');
          w.sfx('blade');
          w.burst(this.x - this.facing * 8, this.y - 36, 3, GHOST, 25, 3, 0.4);
        }
        break;
      case 'windup':
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > WIGHT.lunge.windup) {
          this.set('lunge');
          w.sfx('swing');
        }
        break;
      case 'lunge':
        want = this.t < WIGHT.lunge.active ? this.facing * WIGHT.lunge.speed : 0;
        if (this.t > WIGHT.lunge.active) this.set('recover');
        break;
      case 'recover':
        if (this.t > WIGHT.lunge.recover) {
          this.cooldown = WIGHT.lunge.cooldown;
          this.set('stalk');
        }
        break;
      case 'hurt':
        if (this.t > WIGHT.hit.hurt) this.set('stalk');
        break;
      case 'dying':
        if (this.t > WIGHT.hit.dying) this.gone = true;
        break;
    }
    if (this.state === 'lunge' && this.t < WIGHT.lunge.active) this.vx = want;
    else this.vx += (want - this.vx) * Math.min(1, dt * 6);
    let nx = this.x + this.vx * dt;
    nx = Math.max(this.home - WIGHT.move.leash, Math.min(this.home + WIGHT.move.leash, nx));
    if (wallAt(w, nx + Math.sign(this.vx) * 7, this.base)) {
      nx = this.x;
      this.vx = 0;
    }
    this.x = nx;
    // It follows the lie of the land beneath it, a hover above.
    this.base += (groundBelow(w, this.x, this.base, 64) - this.base) * Math.min(1, dt * 8);
    const hover = this.state === 'dying' ? Math.max(0, WIGHT.hover * (1 - this.t * 3)) : WIGHT.hover + Math.sin(w.time * 2.4 + this.phase) * WIGHT.bob;
    this.y = this.base - hover;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      w.sfx('crumble');
      w.burst(this.x, this.y - 16, 12, GHOST, 70, 3, 0.9);
      w.drop(this.x, this.y - 10, souls(w, WIGHT.drops.soulsMin, WIGHT.drops.soulsSpan), WIGHT.drops.flaskChance);
      return true;
    }
    w.burst(this.x - dir * 2, this.y - 16, 4, GHOST, 50, 3, 0.5);
    if (this.state !== 'lunge' && this.state !== 'windup' && this.poise <= 0) this.stagger(dir, WIGHT.hit.knockbackVx);
    return true;
  }

  stagger(dir: number, vx: number): boolean {
    if (this.dead) return false;
    this.set('hurt');
    this.vx = dir * vx;
    this.facing = -dir;
    this.poise = WIGHT.hit.poise;
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    switch (this.state) {
      case 'windup':
        return this.paint(r, camX, camY, warned(this.t, WIGHT.lunge.windup, 'windup'), 0);
      case 'lunge':
        return this.paint(r, camX, camY, struck(this.t, 'attack'), 0);
      case 'recover':
        return this.paint(r, camX, camY, eased(this.t, WIGHT.lunge.recover, 'recover'), 0);
      case 'hurt':
        return this.paint(r, camX, camY, shaken(this.t, WIGHT.hit.hurt), 0);
      case 'dying':
        return this.paint(r, camX, camY, 'death', this.deathFrame(0.6, 3), this.fade(WIGHT.hit.dying));
      default:
        this.paint(r, camX, camY, 'idle', Math.floor(time * 4 + this.phase) % 4);
    }
  }

  lights(out: Light[]): void {
    if (this.dead) return;
    const hot = this.state === 'windup' || this.state === 'lunge';
    out.push([this.x + this.facing * 3, this.y - 27, hot ? 30 : 18, hot ? 0.8 : 0.5]);
  }
}

// ── Bone Beetle ─────────────────────────────────────────────────────────────────
// Crawls. Seeing you, it curls into a ball of bone (rattling), then rolls at you; blows glance off the rolling shell.
// It ends on its back, kicking: then every blow lands twice as hard.
export class Beetle extends RoadFoe {
  readonly kind = 'beetle';
  private b: Body;
  private home: number;
  private cooldown = 0;
  private poise = 0;
  private stride = 0;
  private spin = 0;
  private glance = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, BEETLE.hp, 'crawl');
    this.damage = BEETLE.damage;
    this.b = makeBody(x, y, BEETLE.body.width, BEETLE.body.height);
    this.home = x;
    this.facing = rng.next() < 0.5 ? -1 : 1;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    const curled = this.state === 'curl' || this.state === 'roll';
    return curled ? { x: this.x - 8, y: this.y - 15, w: 16, h: 15 } : { x: this.b.x - 1, y: this.b.y - 2, w: this.b.w + 2, h: this.b.h + 2 };
  }

  attackBox(): Box | null {
    if (this.state !== 'roll') return null;
    return { x: this.x - 8, y: this.y - 15, w: 16, h: 15 };
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.poise = Math.max(0, this.poise - dt);
    this.glance = Math.max(0, this.glance - dt);
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.y;
    const sees = w.playerActive && Math.abs(dx) < BEETLE.detection.seeX && Math.abs(dy) < BEETLE.detection.rangeY;
    const b = this.b;
    let speed = 0;
    switch (this.state) {
      case 'crawl':
        speed = BEETLE.move.crawl;
        if (Math.abs(this.x - this.home) > BEETLE.move.roam && Math.sign(this.x - this.home) === this.facing) this.facing = -this.facing;
        if (sees && Math.abs(dx) < BEETLE.roll.rangeX && this.cooldown <= 0) {
          this.facing = dx > 0 ? 1 : -1;
          this.set('curl');
          w.sfx('rattle');
        } else if (sees) this.facing = dx > 0 ? 1 : -1;
        break;
      case 'curl':
        if (this.t > BEETLE.roll.curl) {
          this.set('roll');
          w.sfx('charge');
        }
        break;
      case 'roll':
        b.vx = this.facing * BEETLE.roll.speed;
        break;
      case 'dazed':
        if (this.t > BEETLE.roll.dazed) {
          this.cooldown = BEETLE.roll.cooldown;
          this.set('crawl');
        }
        break;
      case 'hurt':
        if (this.t > BEETLE.hit.hurt) this.set('crawl');
        break;
      case 'dying':
        if (this.t > BEETLE.hit.dying) this.gone = true;
        break;
    }
    if (this.state === 'roll') {
      stride(b, dt, w);
      this.spin += (BEETLE.roll.speed * dt) / 4;
      // A ledge, a wall or a spent roll tips it over onto its back.
      if (b.vx === 0 || this.t > BEETLE.roll.maxTime) {
        this.set('dazed');
        b.vx = 0;
        w.sfx('thud');
        w.shake(0.12);
        w.burst(this.x + this.facing * 6, this.y - 6, 6, BONE, 60, 4, 0.5);
      }
    } else {
      if (speed > 0) {
        const ahead = this.x + this.facing * 12;
        if (!footing(w, ahead, this.y) || wallAt(w, ahead, this.y)) {
          this.facing = -this.facing;
          speed = 0;
        }
        b.vx = this.facing * speed;
      } else b.vx *= Math.max(0, 1 - 10 * dt);
      stride(b, dt, w);
    }
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    this.stride += Math.abs(b.vx) * dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    if (this.state === 'roll') {
      // The shell turns the blade.
      if (this.glance <= 0) {
        this.glance = 0.25;
        w.sfx('clang');
        w.burst(this.x - dir * 6, this.y - 9, 5, SPARK, 90, 3, 0.3);
      }
      return false;
    }
    const n = this.state === 'dazed' ? dmg * BEETLE.dazedMultiplier : dmg;
    this.hp -= n;
    this.flash = 0.12;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      this.b.vx = dir * BEETLE.hit.deathVx;
      w.sfx('break');
      w.burst(this.x, this.y - 6, 12, BONE, 90, 4, 0.9);
      w.drop(this.x, this.y - 8, souls(w, BEETLE.drops.soulsMin, BEETLE.drops.soulsSpan), BEETLE.drops.flaskChance);
      return true;
    }
    w.burst(this.x - dir * 2, this.y - 6, 4, BONE, 60, 4, 0.5);
    if (this.state === 'crawl' && this.poise <= 0) this.stagger(dir, BEETLE.hit.knockbackVx);
    return true;
  }

  stagger(dir: number, vx: number): boolean {
    if (this.dead || this.state === 'roll' || this.state === 'dazed') return false;
    this.set('hurt');
    this.b.vx = dir * vx;
    this.poise = BEETLE.hit.poise;
    return true;
  }

  launch(dir: number, vx: number, vy: number): boolean {
    if (!this.stagger(dir, vx)) return false;
    this.b.vy = -vy;
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    switch (this.state) {
      case 'curl':
        if (this.t < 0.16) return this.paint(r, camX, camY, 'lift', this.t < 0.08 ? 0 : 1);
        return this.paint(r, camX, camY, 'windup', 0, 1, this.t > BEETLE.roll.curl * 0.5 ? -(Math.floor(this.t * 20) % 2) : 0);
      case 'roll':
        return this.paint(r, camX, camY, 'attack', Math.floor(this.spin) % 4);
      case 'dazed':
        return this.paint(r, camX, camY, 'dazed', Math.floor(time * 12) % 4);
      case 'hurt':
        return this.paint(r, camX, camY, 'hurt', 0);
      case 'dying':
        return this.paint(r, camX, camY, 'death', this.deathFrame(0.5, 3), this.fade(BEETLE.hit.dying));
      default:
        if (Math.abs(this.b.vx) > 1) this.paint(r, camX, camY, 'move', Math.floor(this.stride / 1.5) % 8);
        else this.paint(r, camX, camY, 'idle', Math.floor(time * 3 + this.phase) % 4);
    }
  }

  lights(out: Light[]): void {
    if (!this.dead) out.push([this.x + this.facing * 11, this.y - 5, this.state === 'curl' ? 18 : 10, 0.4]);
  }
}

// ── Thornling ───────────────────────────────────────────────────────────────────
// Asleep under the soil (untouchable, two thorn tips showing). Step near: the soil heaves and it rises (the warning),
// lashes once, stands exposed for a moment, then sinks back.
export class Thornling extends RoadFoe {
  readonly kind = 'thorn';
  private cooldown = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, THORN.hp, 'hidden');
    this.damage = THORN.damage;
    this.facing = rng.next() < 0.5 ? -1 : 1;
  }

  hurtbox(): Box | null {
    if (this.dead || this.state === 'hidden') return null;
    if (this.state === 'emerge' && this.t < THORN.emerge.hittableAt) return null;
    if (this.state === 'burrow' && this.t > THORN.burrow * 0.6) return null;
    return { x: this.x - THORN.hurtbox.halfWidth, y: this.y - THORN.hurtbox.height, w: THORN.hurtbox.halfWidth * 2, h: THORN.hurtbox.height };
  }

  attackBox(): Box | null {
    if (this.state !== 'lash' || this.t > THORN.lash.active) return null;
    const l = THORN.lash;
    return { x: this.facing > 0 ? this.x : this.x - l.reach, y: this.y - l.height, w: l.reach, h: l.height - 2 };
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.y;
    switch (this.state) {
      case 'hidden':
        if (w.playerActive && this.cooldown <= 0 && Math.abs(dx) < THORN.detection.triggerX && Math.abs(dy) < THORN.detection.rangeY) {
          this.facing = dx > 0 ? 1 : -1;
          this.set('emerge');
          w.sfx('crumble');
          w.burst(this.x, this.y - 2, 8, SOIL, 50, 1, 0.6);
        }
        break;
      case 'emerge':
        if (this.t > THORN.emerge.duration) {
          this.set('lash');
          w.sfx('swing');
        }
        break;
      case 'lash':
        if (this.t > THORN.lash.active + 0.18) this.set('exposed');
        break;
      case 'exposed':
      case 'hurt':
        if (this.t > (this.state === 'hurt' ? THORN.hit.hurt : THORN.exposed)) {
          this.set('burrow');
          w.burst(this.x, this.y - 2, 5, SOIL, 35, 1, 0.5);
        }
        break;
      case 'burrow':
        if (this.t > THORN.burrow) {
          this.set('hidden');
          this.cooldown = THORN.cooldown;
        }
        break;
      case 'dying':
        if (this.t > THORN.hit.dying) this.gone = true;
        break;
    }
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      w.sfx('break');
      w.burst(this.x, this.y - 14, 12, BRIAR, 80, 1, 0.9);
      w.drop(this.x, this.y - 10, souls(w, THORN.drops.soulsMin, THORN.drops.soulsSpan), THORN.drops.flaskChance);
      return true;
    }
    w.burst(this.x - dir * 2, this.y - 14, 4, BRIAR, 60, 1, 0.5);
    if (this.state === 'exposed') this.set('hurt');
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    switch (this.state) {
      case 'hidden':
        return this.paint(r, camX, camY, 'hidden', 0);
      case 'emerge':
        return this.paint(r, camX, camY, 'windup', Math.min(2, Math.floor((this.t / THORN.emerge.duration) * 3)), 1, this.t < 0.2 ? Math.floor(this.t * 40) % 2 : 0);
      case 'lash':
        return this.paint(r, camX, camY, 'attack', this.t < THORN.lash.active ? 0 : 1);
      case 'burrow':
        return this.paint(r, camX, camY, 'burrow', this.t < THORN.burrow / 2 ? 0 : 1);
      case 'hurt':
        return this.paint(r, camX, camY, 'hurt', 0);
      case 'dying':
        return this.paint(r, camX, camY, 'death', this.deathFrame(0.6, 3), this.fade(THORN.hit.dying));
      default:
        this.paint(r, camX, camY, 'idle', Math.floor(time * 5 + this.phase) % 4);
    }
  }

  lights(out: Light[]): void {
    if (this.dead || this.state === 'hidden') return;
    out.push([this.x, this.y - 25, this.state === 'emerge' ? 22 : 14, 0.45]);
  }
}

// ── Cinder Imp ──────────────────────────────────────────────────────────────────
// Hangs in the air beside you. Lifts a coal over its head (it glows brighter and brighter), then lobs it in a slow arc
// at where you stood. The coal is its own: it lives and dies with the imp.
interface Coal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
}
/** How far above its feet an imp lights its coal (px). */
const COAL_LIFT = 24;

export class Imp extends RoadFoe {
  readonly kind = 'imp';
  private vx = 0;
  private vy = 0;
  private side = 1;
  private wait: number;
  private flap = 0;
  private readonly home: number;
  coal: Coal | null = null;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, IMP.hp, 'hang');
    this.damage = IMP.damage;
    this.home = x;
    this.wait = IMP.hover.waitMin + rng.next() * IMP.hover.waitSpan;
    // It hangs above the spot it was set down on.
    this.y = y - 26;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return { x: this.x - IMP.hurtbox.halfWidth, y: this.y - IMP.hurtbox.height - 6, w: IMP.hurtbox.halfWidth * 2, h: IMP.hurtbox.height };
  }

  attackBox(): Box | null {
    const c = this.coal;
    if (!c) return null;
    const r = IMP.throw.radius;
    return { x: c.x - r, y: c.y - r, w: r * 2, h: r * 2 };
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.y;
    switch (this.state) {
      case 'hang':
        this.facing = dx > 0 ? 1 : -1;
        if (w.playerActive && Math.abs(dx) < IMP.detection.seeX && Math.abs(dy) < IMP.detection.rangeY) {
          this.set('hover');
          this.side = dx > 0 ? -1 : 1;
        }
        break;
      case 'hover': {
        const hx = Math.max(this.home - IMP.hover.leash, Math.min(this.home + IMP.hover.leash, px + this.side * IMP.hover.offsetX));
        let hy = py + IMP.hover.offsetY + Math.sin(w.time * 3 + this.phase) * 5;
        // Under a low roof it hovers lower, so its body and the coal it lights stay clear of the stone (BUG-018).
        const T = w.map.size;
        // Both the column it steers to and the one it is in, so a lip it is still under holds it low too (QA3-1).
        for (const cx of [hx, this.x])
          for (let yy = py - 2; yy >= hy - COAL_LIFT; yy -= 2)
            if (w.solidAt(cx, yy)) {
              hy = Math.max(hy, (Math.floor(yy / T) + 1) * T + COAL_LIFT + 1);
              break;
            }
        const k = Math.min(1, dt * IMP.hover.steer);
        this.vx += ((hx - this.x) * 1.5 - this.vx) * k;
        this.vy += ((hy - this.y) * 1.5 - this.vy) * k;
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > this.wait && w.playerActive && !this.coal) {
          this.set('glow');
          w.sfx('kindle');
        }
        break;
      }
      case 'glow':
        this.vx *= Math.max(0, 1 - 6 * dt);
        this.vy *= Math.max(0, 1 - 6 * dt);
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > IMP.throw.glow) {
          // Aimed to land where you stand after `flight` seconds, under the coal's own gravity.
          const T = IMP.throw.flight,
            g = IMP.throw.gravity;
          const sx = this.x + this.facing * 4,
            sy = this.y - COAL_LIFT;
          this.coal = { x: sx, y: sy, vx: Math.max(-120, Math.min(120, (px - sx) / T)), vy: (py - 6 - sy - 0.5 * g * T * T) / T, t: 0 };
          this.set('throw');
          w.sfx('fire');
        }
        break;
      case 'throw':
        if (this.t > IMP.throw.release + IMP.throw.recover) {
          this.set('hover');
          this.wait = IMP.hover.waitMin + w.rng.next() * IMP.hover.waitSpan;
          this.side = w.rng.next() < 0.5 ? -1 : 1;
        }
        break;
      case 'dying':
        this.vy = Math.min(200, this.vy + IMP.death.gravity * dt);
        if (w.solidAt(this.x, this.y + 1)) {
          this.vy = 0;
          this.vx = 0;
        }
        if (this.t > IMP.death.dying) this.gone = true;
        break;
    }
    if (this.state !== 'hang') {
      if (this.state === 'dying') {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
      } else {
        // Each way on its own, lifted over a step of stone but never up through a whole wall of it into the rock
        // above (BUG-018): a way that would bury it is not taken, and the other still is (it rises along a cliff).
        const lift = (): boolean => {
          const top = Math.max(20, this.y - w.map.size);
          let y = this.y;
          while (y > top && w.solidAt(this.x, y)) y -= 1;
          if (w.solidAt(this.x, y)) return false;
          this.y = y;
          return true;
        };
        const x0 = this.x;
        this.x += this.vx * dt;
        if (w.solidAt(this.x, this.y) && !lift()) {
          this.x = x0;
          this.vx = 0;
        }
        const y0 = this.y;
        this.y += this.vy * dt;
        if (w.solidAt(this.x, this.y) && !lift()) {
          this.y = y0;
          this.vy = 0;
        }
      }
    }
    this.flap += dt * (this.state === 'glow' ? 16 : 10);
    const c = this.coal;
    if (c) {
      c.t += dt;
      c.vy += IMP.throw.gravity * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (w.solidAt(c.x, c.y + 2) || c.t > IMP.throw.maxLife) {
        w.sfx('flare');
        w.burst(c.x, c.y, 8, EMBER, 60, 3, 0.5);
        this.coal = null;
      }
    }
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (this.dead) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    w.burst(this.x, this.y - 12, 5, EMBER, 60, 3, 0.4);
    if (this.hp > 0) {
      this.vx = dir * 80;
      return true;
    }
    this.dead = true;
    this.set('dying');
    this.vx = dir * 50;
    this.vy = -40;
    if (this.coal) {
      w.burst(this.coal.x, this.coal.y, 5, EMBER, 40, 3, 0.4);
      this.coal = null;
    }
    w.sfx('crumble');
    w.burst(this.x, this.y - 12, 10, ASH, 70, 1, 1);
    w.drop(this.x, this.y - 10, souls(w, IMP.drops.soulsMin, IMP.drops.soulsSpan), IMP.drops.flaskChance);
    return true;
  }

  draw(r: Renderer, camX: number, camY: number): void {
    const c = this.coal;
    if (c) drawEmber(r.ctx, Math.round(c.x - camX), Math.round(c.y - camY), c.vx, c.vy, c.t);
    switch (this.state) {
      case 'glow':
        return this.paint(r, camX, camY, 'windup', Math.floor(this.t * 12) % 4);
      case 'throw':
        return this.paint(r, camX, camY, this.t < IMP.throw.release ? 'attack' : 'move', Math.floor(this.flap * 2) % 8);
      case 'dying':
        return this.paint(r, camX, camY, 'death', this.t < 0.15 ? 0 : this.vy === 0 ? 2 : 1, this.fade(IMP.death.dying));
      default:
        this.paint(r, camX, camY, 'move', Math.floor(this.flap * 2) % 8);
    }
  }

  lights(out: Light[]): void {
    if (this.coal) out.push([this.coal.x, this.coal.y, 22, 0.8]);
    if (this.dead) return;
    out.push([this.x, this.y - (this.state === 'glow' ? 24 : 12), this.state === 'glow' ? 30 + this.t * 10 : 16, this.state === 'glow' ? 0.85 : 0.55]);
  }
}

// ── Rust Knight ─────────────────────────────────────────────────────────────────
// Slow and patient behind its shield, which turns any blow from the front. It turns slowly, so get behind it; or bait
// the slam: the maul goes up over its helm (eyes flare), the shield drops, and after the blow it is wide open.
export class RustKnight extends RoadFoe {
  readonly kind = 'rustknight';
  private b: Body;
  private cooldown = 0;
  private poise = 0;
  private stride = 0;
  private turnT = 0;
  private blockT = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, RUSTKNIGHT.hp, 'guard');
    this.damage = RUSTKNIGHT.damage;
    this.b = makeBody(x, y, RUSTKNIGHT.body.width, RUSTKNIGHT.body.height);
    this.facing = rng.next() < 0.5 ? -1 : 1;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    return { x: this.b.x - 1, y: this.b.y, w: this.b.w + 2, h: this.b.h };
  }

  attackBox(): Box | null {
    if (this.state !== 'slam' || this.t > RUSTKNIGHT.slam.active) return null;
    const s = RUSTKNIGHT.slam;
    return { x: this.facing > 0 ? this.x : this.x - s.reach, y: this.y - s.height, w: s.reach, h: s.height };
  }

  /** Whether the shield is up and facing a blow pushing in `dir`. */
  private shielded(dir: number): boolean {
    const open = this.state === 'windup' || this.state === 'slam' || this.state === 'recover' || this.state === 'dying';
    return !open && this.facing === -dir;
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.poise = Math.max(0, this.poise - dt);
    this.blockT = Math.max(0, this.blockT - dt);
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.y;
    const sees = w.playerActive && Math.abs(dx) < RUSTKNIGHT.detection.seeX && Math.abs(dy) < RUSTKNIGHT.detection.rangeY;
    const b = this.b;
    let speed = 0;
    // A slow turn: it needs a moment to come about when you slip behind it.
    const turn = (): void => {
      if ((dx > 0 ? 1 : -1) !== this.facing) {
        this.turnT += dt;
        if (this.turnT > RUSTKNIGHT.move.turnDelay) {
          this.facing = -this.facing;
          this.turnT = 0;
          w.sfx('plate');
        }
      } else this.turnT = 0;
    };
    switch (this.state) {
      case 'guard':
        if (sees) this.set('advance');
        break;
      case 'advance':
        turn();
        if (!sees) this.set('guard');
        else if (Math.abs(dx) > RUSTKNIGHT.move.stopDist && (dx > 0 ? 1 : -1) === this.facing) speed = RUSTKNIGHT.move.walk;
        if (sees && Math.abs(dx) < RUSTKNIGHT.slam.rangeX && (dx > 0 ? 1 : -1) === this.facing && this.cooldown <= 0) {
          this.set('windup');
          w.sfx('charge');
        }
        break;
      case 'windup':
        if (this.t > RUSTKNIGHT.slam.windup) {
          this.set('slam');
          w.sfx('slam');
          w.shake(0.25);
          w.burst(this.x + this.facing * 22, this.y - 2, 10, DUST, 70, 1, 0.6);
          w.burst(this.x + this.facing * 22, this.y - 3, 5, RUST, 80, 4, 0.5);
        }
        break;
      case 'slam':
        if (this.t > RUSTKNIGHT.slam.active) this.set('recover');
        break;
      case 'recover':
        if (this.t > RUSTKNIGHT.slam.recover) {
          this.cooldown = RUSTKNIGHT.slam.cooldown;
          this.set('advance');
        }
        break;
      case 'hurt':
        if (this.t > RUSTKNIGHT.hit.hurt) this.set('advance');
        break;
      case 'dying':
        if (this.t > RUSTKNIGHT.hit.dying) this.gone = true;
        break;
    }
    if (speed > 0) {
      const ahead = this.x + this.facing * 10;
      if (!footing(w, ahead, this.y) || wallAt(w, ahead, this.y)) speed = 0;
      b.vx = this.facing * speed;
    } else b.vx *= Math.max(0, 1 - 10 * dt);
    stride(b, dt, w);
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    this.stride += Math.abs(b.vx) * dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    if (this.shielded(dir)) {
      if (this.blockT <= 0) {
        this.blockT = RUSTKNIGHT.blockCooldown;
        w.sfx('clang');
        w.burst(this.x + this.facing * 9, this.y - 18, 6, SPARK, 100, 3, 0.3);
        w.shove(this.x, 90);
      }
      return false;
    }
    this.hp -= dmg;
    this.flash = 0.12;
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      this.b.vx = dir * RUSTKNIGHT.hit.deathVx;
      w.sfx('break');
      w.shake(0.2);
      w.burst(this.x, this.y - 16, 14, RUST, 90, 4, 1);
      w.drop(this.x, this.y - 12, souls(w, RUSTKNIGHT.drops.soulsMin, RUSTKNIGHT.drops.soulsSpan), RUSTKNIGHT.drops.flaskChance);
      return true;
    }
    w.sfx('metal');
    w.burst(this.x - dir * 3, this.y - 16, 5, RUST, 70, 4, 0.5);
    if (this.state !== 'windup' && this.state !== 'slam' && this.poise <= 0) this.stagger(dir, RUSTKNIGHT.hit.knockbackVx);
    return true;
  }

  stagger(dir: number, vx: number): boolean {
    if (this.dead || this.state === 'windup' || this.state === 'slam') return false;
    this.set('hurt');
    this.b.vx = dir * vx;
    this.poise = RUSTKNIGHT.hit.poise;
    return true;
  }

  launch(dir: number, vx: number, vy: number): boolean {
    if (!this.stagger(dir, vx)) return false;
    this.b.vy = -vy * 0.5;
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    switch (this.state) {
      case 'windup':
        return this.paint(r, camX, camY, warned(this.t, RUSTKNIGHT.slam.windup, 'windup'), 0, 1, this.t > RUSTKNIGHT.slam.windup * 0.6 ? -(Math.floor(this.t * 24) % 2) : 0);
      case 'slam':
        return this.paint(r, camX, camY, struck(this.t, 'attack'), 0);
      case 'recover':
        return this.paint(r, camX, camY, eased(this.t, RUSTKNIGHT.slam.recover, 'recover'), 0);
      case 'hurt':
        return this.paint(r, camX, camY, shaken(this.t, RUSTKNIGHT.hit.hurt), 0);
      case 'dying':
        return this.paint(r, camX, camY, 'death', this.deathFrame(0.6, 3), this.fade(RUSTKNIGHT.hit.dying));
      default:
        if (Math.abs(this.b.vx) > 1) this.paint(r, camX, camY, 'move', Math.floor(this.stride / 2.5) % 8);
        else this.paint(r, camX, camY, 'idle', Math.floor(time * 3 + this.phase) % 4);
    }
  }

  lights(out: Light[]): void {
    if (this.dead) return;
    out.push([this.x + this.facing * 2, this.y - 30, this.state === 'windup' ? 26 : 12, this.state === 'windup' ? 0.8 : 0.4]);
  }
}

// ── Rare bosses ─────────────────────────────────────────────────────────────────

/** A boss fought in the open: its bar over its head, a phase change under half health, a rich death. */
export abstract class RoadBoss extends RoadFoe {
  phase2 = false;
  protected awake = false;
  /** Seconds before it picks its next attack. */
  protected rest = 0;

  constructor(x: number, y: number, rng: Rng, hp: number, absent: boolean) {
    super(x, y, rng, roadHp(hp, x), absent ? 'absent' : 'dormant');
    if (absent) {
      // Not home this visit: built gone, so the game drops it on the next frame.
      this.hp = 0;
      this.dead = true;
      this.gone = true;
    }
  }

  get isBoss(): boolean {
    return true;
  }

  /** Where the bar sits above its feet (px). */
  protected abstract readonly barHeight: number;

  /** Returns the box that touches `target` among this frame's live boxes, else the first, else null. */
  /** Where the wanderer stood this frame: Game asks for one box with no target, so the live one that touches them wins. */
  protected seen: Box | null = null;

  protected pick(boxes: Box[], target?: Box): Box | null {
    if (!boxes.length) return null;
    target ??= this.seen ?? undefined;
    if (target) for (const b of boxes) if (overlap(b, target)) return b;
    return boxes[0];
  }

  protected bar(r: Renderer, camX: number, camY: number): void {
    if (!this.awake || this.dead || this.loose) return;
    drawBossBar(r.ctx, this.x - camX, this.y - camY - this.barHeight, this.hp / this.maxHp, ROAD_BOSS_NAMES[this.kind] ?? '', this.phase2);
  }

  /** Fights in a ring (T-146): it neither sleeps nor forgets because you stand far off. */
  loose = false;

  wake(w: World): void {
    this.awake = true;
    this.set('roar');
    w.sfx('roar');
    w.shake(0.35);
  }

  protected defeat(w: World, colors: readonly string[], drops: { souls: number; soulsSpan: number; flaskChance: number }): void {
    this.dead = true;
    this.set('dying');
    w.sfx('roar');
    w.stop(0.25);
    w.shake(0.6);
    w.burst(this.x, this.y - 30, 30, colors, 120, 4, 1.4);
    w.drop(this.x, this.y - 20, souls(w, drops.souls, drops.soulsSpan), drops.flaskChance);
  }

  /** Below half: a roar that throws the player back, and from then on it is faster and adds its third attack. */
  protected checkPhase(w: World): boolean {
    if (this.phase2 || this.hp > this.maxHp / 2) return false;
    this.phase2 = true;
    this.set('roar2');
    w.sfx('roar');
    w.shake(0.5);
    w.stop(0.12);
    w.shove(this.x, 180);
    return true;
  }
}

// ── The Moor King ───────────────────────────────────────────────────────────────
//   cleave   greatsword up behind the crown (0.85 s) → a wide sweep in front (2 hearts) → a long recovery
//   dash     leans back, blade levelled (0.75 s) → glides through you → turns slowly
//   graves   (Phase II) raises a hand of grave-fire → three grave-lights rise in turn where you stand
export class MoorKing extends RoadBoss {
  readonly kind = 'moorking';
  override get brawls(): boolean {
    return true;
  }
  protected readonly barHeight = 100;
  private home: number;
  private base: number;
  private vx = 0;
  private graves: Array<{ x: number; y: number; t: number }> = [];
  private toRaise = 0;
  private raiseT = 0;

  constructor(x: number, y: number, rng: Rng, absent = false) {
    super(x, y, rng, MOORKING.hp, absent);
    this.home = x;
    this.base = y;
    this.facing = -1;
  }

  hurtbox(): Box | null {
    if (this.dead || this.state === 'absent') return null;
    const h = MOORKING.hurtbox;
    return { x: this.x - h.halfWidth, y: this.y - h.height, w: h.halfWidth * 2, h: h.height };
  }

  attackBox(target?: Box): Box | null {
    if (this.dead) return null;
    const boxes: Box[] = [];
    if (this.state === 'cleave' && this.t < MOORKING.cleave.active) {
      const c = MOORKING.cleave;
      boxes.push({ x: this.facing > 0 ? this.x : this.x - c.reach, y: this.y - c.height, w: c.reach, h: c.height });
    }
    if (this.state === 'dash' && this.t < MOORKING.dash.active) boxes.push({ x: this.x + (this.facing > 0 ? 0 : -40), y: this.y - 48, w: 40, h: 40 });
    const g = MOORKING.graves;
    for (const gr of this.graves)
      if (gr.t > g.warn && gr.t < g.warn + g.rise) boxes.push({ x: gr.x - g.width / 2, y: gr.y - g.height, w: g.width, h: g.height });
    return this.pick(boxes, target);
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    if (this.state === 'absent') return;
    this.seen = { x: w.player.x, y: w.player.y, w: w.player.w, h: w.player.h };
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.base;
    const M = MOORKING;
    let want = 0;
    switch (this.state) {
      case 'dormant':
        if (w.playerActive && Math.abs(dx) < M.detection.wakeX && Math.abs(dy) < M.detection.rangeY) {
          this.facing = dx > 0 ? 1 : -1;
          this.wake(w);
        }
        break;
      case 'roar':
      case 'roar2':
        if (this.t > M.roar) {
          this.set('drift');
          this.rest = 0.6;
        }
        break;
      case 'drift': {
        this.facing = dx > 0 ? 1 : -1;
        this.rest -= dt;
        if (this.pursuit) want = this.pursuit.velocity(this, dx, dt, w);
        else if (Math.abs(dx) > M.move.stopDist) want = this.facing * (this.phase2 ? M.move.drift2 : M.move.drift);
        if (this.rest <= 0 && w.playerActive && this.unhurried) {
          const roll = w.rng.next();
          if (this.phase2 && roll < 0.34) {
            this.set('raise');
            this.damage = M.graves.damage;
            w.sfx('toll');
          } else if (Math.abs(dx) < M.cleave.rangeX) {
            this.set('cleaveW');
            this.damage = M.cleave.damage;
            w.sfx('blade');
          } else {
            this.set('dashW');
            this.damage = M.dash.damage;
            w.sfx('charge');
          }
        }
        break;
      }
      case 'cleaveW':
        if (this.t > M.cleave.windup * (this.phase2 ? 0.85 : 1)) {
          this.set('cleave');
          w.sfx('swing');
          w.shake(0.2);
        }
        break;
      case 'cleave':
        if (this.t > M.cleave.active) this.set('recover');
        break;
      case 'dashW':
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > M.dash.windup) {
          this.set('dash');
          w.sfx('dash');
        }
        break;
      case 'dash':
        want = this.t < M.dash.active ? this.facing * M.dash.speed : 0;
        if (this.t > M.dash.active) this.set('recover');
        break;
      case 'raise':
        if (this.t > M.graves.windup) {
          this.set('graves');
          this.toRaise = M.graves.count;
          this.raiseT = 0;
        }
        break;
      case 'graves':
        this.raiseT -= dt;
        if (this.toRaise > 0 && this.raiseT <= 0) {
          this.graves.push({ x: px, y: floorAt(w, px, py - 4), t: 0 });
          this.toRaise--;
          this.raiseT = M.graves.gap;
          w.sfx('rattle');
        }
        if (this.toRaise === 0 && this.graves.length === 0) this.set('recover');
        break;
      case 'recover':
        if (this.t > (this.state === 'recover' ? M.cleave.recover : 0)) {
          this.set('drift');
          this.rest = M.rest.min + w.rng.next() * M.rest.span;
        }
        break;
      case 'dying':
        if (this.t > M.hit.dying) this.gone = true;
        break;
    }
    for (const g of this.graves) {
      const before = g.t;
      g.t += dt;
      if (before <= M.graves.warn && g.t > M.graves.warn) {
        w.sfx('flare');
        w.burst(g.x, this.base - 4, 8, GHOST, 70, 3, 0.6);
      }
    }
    this.graves = this.graves.filter((g) => g.t < M.graves.warn + M.graves.rise + 0.15);
    if (this.state === 'dash' && this.t < M.dash.active) this.vx = want;
    else this.vx += (want - this.vx) * Math.min(1, dt * 4);
    let nx = this.x + this.vx * dt;
    if (!this.loose) nx = Math.max(this.home - M.move.leash, Math.min(this.home + M.move.leash, nx));
    if (w.solidAt(nx + Math.sign(this.vx) * 16, this.base - 20)) {
      nx = this.x;
      this.vx = 0;
    }
    this.x = nx;
    // In the ring (wrath) he keeps over the sand, and does not ride up a ledge he passes under (T-153).
    this.base += (groundBelow(w, this.x, this.base, 80, this.wrath > 0) - this.base) * Math.min(1, dt * 6);
    const hover = this.state === 'dying' ? 0 : M.hover + Math.sin(w.time * 1.8 + this.phase) * 2;
    this.y = this.base - hover;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    w.burst(this.x - dir * 6, this.y - 40, 5, GHOST, 70, 3, 0.5);
    if (this.hp <= 0) {
      this.graves = [];
      this.defeat(w, GHOST, MOORKING.drops);
      return true;
    }
    if (!this.awake) {
      this.facing = -dir;
      this.wake(w);
    }
    this.checkPhase(w);
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    if (this.state === 'absent') return;
    for (const g of this.graves) {
      const M = MOORKING.graves;
      drawGraveLight(r.ctx, Math.round(g.x - camX), Math.round(g.y - camY), g.t > M.warn, g.t > M.warn ? (g.t - M.warn) / M.rise : g.t / M.warn, time, M.width, M.height);
    }
    const shudder = (this.state === 'cleaveW' || this.state === 'dashW') && this.t > 0.4 ? Math.round(Math.sin(time * 60)) : 0;
    this.x += shudder;
    switch (this.state) {
      case 'dormant':
        this.paint(r, camX, camY, 'idle', 0, 0.85);
        break;
      case 'cleaveW':
        this.paint(r, camX, camY, warned(this.t, MOORKING.cleave.windup * (this.phase2 ? 0.85 : 1), 'windup'), 0);
        break;
      case 'cleave':
        this.paint(r, camX, camY, struck(this.t, 'attack'), 0);
        break;
      case 'dashW':
        this.paint(r, camX, camY, warned(this.t, MOORKING.dash.windup, 'dashwind', 'dashlift', 'dashcoil'), 0);
        break;
      case 'dash':
        this.paint(r, camX, camY, struck(this.t, 'dash', 'dashswing'), 0);
        break;
      case 'raise':
      case 'graves':
        this.paint(r, camX, camY, 'raise', Math.floor(time * 8) % 2);
        break;
      case 'roar':
      case 'roar2':
        this.paint(r, camX, camY, this.t < 0.14 ? 'gather' : 'roar', 0);
        break;
      case 'recover':
        this.paint(r, camX, camY, eased(this.t, MOORKING.cleave.recover, 'recover'), 0);
        break;
      case 'dying':
        this.paint(r, camX, camY, 'death', this.deathFrame(1, 3), this.fade(MOORKING.hit.dying, 0.8));
        break;
      default:
        // He leans into it and his cloak streams when he comes for you.
        this.paint(r, camX, camY, Math.abs(this.vx) > 45 ? 'move' : 'idle', Math.floor(time * (Math.abs(this.vx) > 45 ? 9 : 4) + this.phase) % 4);
    }
    this.x -= shudder;
    this.bar(r, camX, camY);
  }

  lights(out: Light[]): void {
    if (this.state === 'absent') return;
    for (const g of this.graves) out.push([g.x, g.y - 20, g.t > MOORKING.graves.warn ? 44 : 20, 0.8]);
    if (this.dead) return;
    const hot = this.state === 'cleaveW' || this.state === 'dashW' || this.state === 'raise' || this.state === 'roar' || this.state === 'roar2';
    out.push([this.x + this.facing * 3, this.y - 74, hot ? 56 : 40, hot ? 0.9 : 0.65]);
  }
}

// ── The Bone Colossus ───────────────────────────────────────────────────────────
//   stomp    rears up on its hind legs (0.95 s) → crashes down in front (2 hearts); in Phase II the stomp sends
//            shockwaves both ways
//   charge   lowers its horns, soul-fire flaring (0.8 s) → runs until a wall, a ledge or its breath gives out
//   rain     (Phase II) throws its head back and roars → bones fall where marks glow on the ground
export class Colossus extends RoadBoss {
  readonly kind = 'colossus';
  override get brawls(): boolean {
    return true;
  }
  protected readonly barHeight = 92;
  private b: Body;
  private stride = 0;
  private bones: Array<{ x: number; y: number; t: number }> = [];

  constructor(x: number, y: number, rng: Rng, absent = false) {
    super(x, y, rng, COLOSSUS.hp, absent);
    this.b = makeBody(x, y, COLOSSUS.body.width, COLOSSUS.body.height);
    this.facing = -1;
  }

  hurtbox(): Box | null {
    if (this.dead || this.state === 'absent') return null;
    return { x: this.b.x - 6, y: this.b.y - 10, w: this.b.w + 12, h: this.b.h + 10 };
  }

  attackBox(target?: Box): Box | null {
    if (this.dead) return null;
    const boxes: Box[] = [];
    if (this.state === 'stomp' && this.t < COLOSSUS.stomp.active) {
      const s = COLOSSUS.stomp;
      boxes.push({ x: this.facing > 0 ? this.x + 6 : this.x - 6 - s.reach, y: this.y - s.height, w: s.reach, h: s.height });
    }
    if (this.state === 'charge') boxes.push({ x: this.facing > 0 ? this.x + 20 : this.x - 50, y: this.y - 40, w: 30, h: 36 });
    const R = COLOSSUS.rain;
    for (const bn of this.bones) if (bn.t > R.warn && bn.t < R.warn + R.fall) boxes.push({ x: bn.x - R.width / 2, y: bn.y - R.height, w: R.width, h: R.height });
    return this.pick(boxes, target);
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    if (this.state === 'absent') return;
    this.seen = { x: w.player.x, y: w.player.y, w: w.player.w, h: w.player.h };
    const C = COLOSSUS;
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.y;
    const b = this.b;
    let speed = 0;
    switch (this.state) {
      case 'dormant':
        if (w.playerActive && Math.abs(dx) < C.detection.wakeX && Math.abs(dy) < C.detection.rangeY) {
          this.facing = dx > 0 ? 1 : -1;
          this.wake(w);
        }
        break;
      case 'roar':
      case 'roar2':
        if (this.t > C.roar) {
          this.set('stalk');
          this.rest = 0.5;
        }
        break;
      case 'stalk': {
        this.facing = dx > 0 ? 1 : -1;
        this.rest -= dt;
        // At a gallop, pulling up with room for its own head between you.
        if (this.pursuit) {
          const vx = this.pursuit.velocity(this, dx, dt, w);
          if (vx) this.facing = Math.sign(vx);
          speed = Math.abs(vx);
        } else if (Math.abs(dx) > C.move.stopDist) speed = this.phase2 ? C.move.walk2 : C.move.walk;
        if (this.rest <= 0 && w.playerActive && this.unhurried) {
          const roll = w.rng.next();
          this.facing = dx > 0 ? 1 : -1;
          if (this.phase2 && roll < 0.3) {
            this.set('rainW');
            this.damage = C.rain.damage;
            w.sfx('roar');
          } else if (Math.abs(dx) < C.stomp.rangeX) {
            this.set('rear');
            this.damage = C.stomp.damage;
            w.sfx('rattle');
          } else if (Math.abs(dx) < C.charge.rangeX) {
            this.set('chargeW');
            this.damage = C.charge.damage;
            w.sfx('charge');
          }
        }
        break;
      }
      case 'rear':
        if (this.t > C.stomp.windup * (this.phase2 ? 0.85 : 1)) {
          this.set('stomp');
          w.sfx('slam');
          w.shake(0.45);
          w.burst(this.x + this.facing * 26, this.y - 2, 14, DUST, 90, 1, 0.8);
          if (this.phase2) {
            w.shock(this.x + this.facing * 26, this.y, 1);
            w.shock(this.x + this.facing * 26, this.y, -1);
          }
        }
        break;
      case 'stomp':
        if (this.t > C.stomp.active) this.set('recover');
        break;
      case 'chargeW':
        this.facing = dx > 0 ? 1 : -1;
        if (this.t > C.charge.windup) {
          this.set('charge');
          w.sfx('dash');
        }
        break;
      case 'charge':
        b.vx = this.facing * C.charge.speed;
        break;
      case 'rainW':
        if (this.t > C.rain.windup) {
          this.set('rain');
          for (let i = 0; i < C.rain.count; i++) {
            const off = (i - (C.rain.count - 1) / 2) * (C.rain.spread / (C.rain.count - 1));
            const bx = px + off + (w.rng.next() - 0.5) * 10;
            this.bones.push({ x: bx, y: floorAt(w, bx, py - 4), t: -i * 0.12 });
          }
        }
        break;
      case 'rain':
        if (this.bones.length === 0) this.set('recover');
        break;
      case 'recover':
        if (this.t > C.stomp.recover) {
          this.set('stalk');
          this.rest = C.rest.min + w.rng.next() * C.rest.span;
        }
        break;
      case 'dying':
        if (this.t > C.hit.dying) this.gone = true;
        break;
    }
    for (const bn of this.bones) {
      const before = bn.t;
      bn.t += dt;
      if (before <= C.rain.warn + C.rain.fall && bn.t > C.rain.warn + C.rain.fall) {
        w.sfx('bones');
        w.burst(bn.x, bn.y - 3, 6, BONE, 70, 4, 0.6);
      }
    }
    this.bones = this.bones.filter((bn) => bn.t < C.rain.warn + C.rain.fall + 0.05);
    if (this.state === 'charge') {
      stride(b, dt, w);
      if (b.vx === 0 || this.t > C.charge.maxTime) {
        // It ran into a wall or the edge, or out of breath: it stands, winded.
        this.set('recover');
        w.sfx('thud');
        w.shake(0.3);
        w.burst(this.x + this.facing * 40, this.y - 10, 8, DUST, 70, 1, 0.6);
      }
    } else {
      if (speed > 0) {
        const ahead = this.x + this.facing * 30;
        if (!footing(w, ahead, this.y) || wallAt(w, ahead, this.y)) speed = 0;
        b.vx = this.facing * speed;
      } else b.vx *= Math.max(0, 1 - 8 * dt);
      stride(b, dt, w);
    }
    this.x = b.x + b.w / 2;
    this.y = b.y + b.h;
    if (this.pursuit && this.state === 'stalk' && this.stride % 42 + Math.abs(b.vx) * dt >= 42) {
      w.sfx('thud');
      w.burst(this.x, this.y - 2, 4, DUST, 42, 1, 0.4);
    }
    this.stride += Math.abs(b.vx) * dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    w.burst(this.x - dir * 10, this.y - 30, 5, BONE, 80, 4, 0.5);
    if (this.hp <= 0) {
      this.bones = [];
      this.defeat(w, BONE, COLOSSUS.drops);
      return true;
    }
    if (!this.awake) {
      this.facing = -dir;
      this.wake(w);
    }
    this.checkPhase(w);
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    if (this.state === 'absent') return;
    const R = COLOSSUS.rain;
    for (const bn of this.bones) {
      if (bn.t < 0) continue;
      const gy = Math.round(bn.y - camY);
      if (bn.t < R.warn) drawBoneFall(r.ctx, Math.round(bn.x - camX), gy, null, time, R.width);
      const k = (bn.t - R.warn * 0.6) / (R.warn * 0.4 + R.fall);
      if (k > 0) drawBoneFall(r.ctx, Math.round(bn.x - camX), gy, Math.round(gy - 160 * (1 - Math.min(1, k))), time, R.width);
    }
    const shudder = (this.state === 'rear' || this.state === 'chargeW') && this.t > 0.4 ? Math.round(Math.sin(time * 60)) : 0;
    this.x += shudder;
    switch (this.state) {
      case 'dormant':
        this.paint(r, camX, camY, 'idle', 0);
        break;
      case 'rear':
        this.paint(r, camX, camY, warned(this.t, COLOSSUS.stomp.windup * (this.phase2 ? 0.85 : 1), 'windup'), 0);
        break;
      case 'stomp':
        this.paint(r, camX, camY, struck(this.t, 'attack'), 0);
        break;
      case 'chargeW':
        // It rakes the road, three times over, and is still for a moment before it comes.
        if (this.t < COLOSSUS.charge.windup - 0.14) this.paint(r, camX, camY, 'paw', Math.floor(this.t * 14) % 4);
        else this.paint(r, camX, camY, 'chargewind', 0);
        break;
      case 'charge':
        this.paint(r, camX, camY, 'run', Math.floor(this.stride / COLOSSUS.move.frame) % 8);
        break;
      case 'roar':
      case 'roar2':
      case 'rainW':
      case 'rain':
        this.paint(r, camX, camY, 'roar', Math.floor(time * 8) % 2);
        break;
      case 'recover':
        this.paint(r, camX, camY, eased(this.t, COLOSSUS.stomp.recover, 'recover'), 0);
        break;
      case 'dying':
        this.paint(r, camX, camY, 'death', this.deathFrame(1.1, 3), this.fade(COLOSSUS.hit.dying, 0.8));
        break;
      default:
        if (Math.abs(this.b.vx) > 1) this.paint(r, camX, camY, 'run', Math.floor(this.stride / COLOSSUS.move.frame) % 8);
        else this.paint(r, camX, camY, 'idle', Math.floor(time * 4) % 4);
    }
    this.x -= shudder;
    this.bar(r, camX, camY);
  }

  lights(out: Light[]): void {
    if (this.state === 'absent' || this.dead) return;
    const hot = this.state === 'rear' || this.state === 'chargeW' || this.state === 'roar' || this.state === 'roar2' || this.state === 'rainW';
    out.push([this.x - this.facing * 6, this.y - 32, hot ? 64 : 48, hot ? 0.9 : 0.65]);
  }
}

// ── The Cinder Wyrm ─────────────────────────────────────────────────────────────
// Swims under the ash (a heaving mound, untouchable) toward you; stops, and the ash cracks and spits sparks (0.85 s);
// then it bursts up in a column (2 hearts). Out of the ash it can be struck: it breathes fire (rears back, jaws glow),
// in Phase II spits three coals, then dives back under.
export class CinderWyrm extends RoadBoss {
  readonly kind = 'wyrm';
  override get brawls(): boolean {
    return true;
  }
  protected readonly barHeight = 100;
  private home: number;
  private coals: Coal[] = [];
  private surfacedFor = 0;
  private did = 0;

  constructor(x: number, y: number, rng: Rng, absent = false) {
    super(x, y, rng, WYRM.hp, absent);
    this.home = x;
    this.facing = -1;
  }

  /** It does not rear and roar like the others: it starts to dig. */
  wake(w: World): void {
    this.awake = true;
    this.set('burrow');
    w.sfx('crumble');
    w.shake(0.2);
  }

  /** Under the ash: nothing to hit. */
  private get buried(): boolean {
    return this.state === 'dormant' || this.state === 'burrow' || this.state === 'warn' || (this.state === 'dive' && this.t > WYRM.dive * 0.5);
  }

  hurtbox(): Box | null {
    if (this.dead || this.state === 'absent' || this.buried) return null;
    const s = WYRM.surfaced;
    return { x: this.x - s.hurtHalfWidth, y: this.y - s.hurtHeight - (this.state === 'breach' ? 20 : 0), w: s.hurtHalfWidth * 2, h: s.hurtHeight };
  }

  attackBox(target?: Box): Box | null {
    if (this.dead) return null;
    const boxes: Box[] = [];
    const B = WYRM.breach;
    if (this.state === 'breach' && this.t < B.active) boxes.push({ x: this.x - B.width / 2, y: this.y - B.height, w: B.width, h: B.height });
    if (this.state === 'breath' && this.t < WYRM.breath.active) {
      const br = WYRM.breath;
      boxes.push({ x: this.facing > 0 ? this.x + 16 : this.x - 16 - br.reach, y: this.y - br.height, w: br.reach, h: br.height });
    }
    const r = WYRM.spit.radius;
    for (const c of this.coals) boxes.push({ x: c.x - r, y: c.y - r, w: r * 2, h: r * 2 });
    return this.pick(boxes, target);
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    if (this.state === 'absent') return;
    this.seen = { x: w.player.x, y: w.player.y, w: w.player.w, h: w.player.h };
    const Y = WYRM;
    const { px, py } = feet(w);
    const dx = px - this.x,
      dy = py - this.y;
    switch (this.state) {
      case 'dormant':
        if (w.playerActive && Math.abs(dx) < Y.detection.wakeX && Math.abs(dy) < Y.detection.rangeY) {
          this.wake(w);
        }
        break;
      case 'burrow': {
        const vx = this.pursuit?.velocity(this, dx, dt, w);
        const dir = vx ? Math.sign(vx) : dx > 0 ? 1 : -1;
        this.facing = dir;
        const sp = vx === undefined ? (this.phase2 ? Y.burrow.speed2 : Y.burrow.speed) : Math.abs(vx);
        const ahead = this.x + dir * 10;
        const top = surfaceNear(w, ahead, this.y);
        if (top !== null && (this.pursuit || (Math.abs(dx) > 4 && Math.abs(this.x + dir * sp * dt - this.home) < 320))) {
          this.x += dir * sp * dt;
          const here = surfaceNear(w, this.x, this.y);
          if (here !== null) this.y = here;
        }
        if (Math.random() < dt * 8) w.burst(this.x, this.y - 2, 1, ASH, 25, 1, 0.5);
        if ((Math.abs(dx) < 6 || this.t > Y.burrow.seek) && w.playerActive && this.unhurried) {
          this.set('warn');
          w.sfx('crumble');
        }
        break;
      }
      case 'warn':
        if (this.t > Y.breach.warn * (this.phase2 ? 0.85 : 1)) {
          this.set('breach');
          this.damage = Y.breach.damage;
          w.sfx('roar');
          w.shake(0.45);
          w.burst(this.x, this.y - 4, 18, ASH, 120, 1, 0.9);
          w.burst(this.x, this.y - 8, 10, EMBER, 110, 3, 0.7);
        }
        break;
      case 'breach':
        if (this.t > 0.6) {
          this.set('surfaced');
          this.surfacedFor = 0;
          this.did = 0;
          this.rest = 0.5;
        }
        break;
      case 'surfaced':
        this.surfacedFor += dt;
        this.rest -= dt;
        this.facing = dx > 0 ? 1 : -1;
        if (this.rest <= 0 && this.did < (this.phase2 ? 2 : 1) && w.playerActive && this.unhurried) {
          this.did++;
          if (this.phase2 && this.did === 2) {
            this.set('spitW');
            this.damage = Y.spit.damage;
          } else {
            this.set('breathW');
            this.damage = Y.breath.damage;
          }
          w.sfx('kindle');
        } else if (this.surfacedFor > Y.surfaced.time) {
          this.set('dive');
          w.sfx('crumble');
        }
        break;
      case 'breathW':
        if (this.t > Y.breath.windup) {
          this.set('breath');
          w.sfx('fire');
        }
        break;
      case 'breath':
        if (this.t > Y.breath.active) {
          this.set('surfaced');
          this.rest = 0.6;
        }
        break;
      case 'spitW':
        if (this.t > Y.spit.windup) {
          const g = Y.spit.gravity,
            T = 1.0;
          for (let i = -1; i <= 1; i++) {
            const tx = px + i * 32;
            const sx = this.x + this.facing * 6,
              sy = this.y - 66;
            this.coals.push({ x: sx, y: sy, vx: (tx - sx) / T, vy: (py - 4 - sy - 0.5 * g * T * T) / T, t: 0 });
          }
          this.set('spit');
          w.sfx('fire');
        }
        break;
      case 'spit':
        if (this.t > 0.4) {
          this.set('surfaced');
          this.rest = 0.6;
        }
        break;
      case 'dive':
        if (this.t > Y.dive) {
          this.set('burrow');
          w.burst(this.x, this.y - 2, 10, ASH, 70, 1, 0.6);
        }
        break;
      case 'roar2':
        if (this.t > Y.roar) {
          this.set('surfaced');
          this.rest = 0.3;
        }
        break;
      case 'dying':
        if (this.t > Y.hit.dying) this.gone = true;
        break;
    }
    for (const c of this.coals) {
      c.t += dt;
      c.vy += Y.spit.gravity * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
    }
    const before = this.coals.length;
    this.coals = this.coals.filter((c) => {
      const out = w.solidAt(c.x, c.y + 2) || c.t > Y.spit.maxLife;
      if (out) w.burst(c.x, c.y, 6, EMBER, 50, 3, 0.4);
      return !out;
    });
    if (this.coals.length < before) w.sfx('flare');
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    w.burst(this.x - dir * 6, this.y - 40, 5, EMBER, 70, 3, 0.5);
    if (this.hp <= 0) {
      this.coals = [];
      this.defeat(w, EMBER, WYRM.drops);
      w.burst(this.x, this.y - 6, 20, ASH, 100, 1, 1.2);
      return true;
    }
    this.checkPhase(w);
    return true;
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    if (this.state === 'absent') return;
    const g = r.ctx;
    const sx = this.x - camX,
      sy = this.y - camY;
    for (const c of this.coals) drawEmber(g, Math.round(c.x - camX), Math.round(c.y - camY), c.vx, c.vy, c.t);
    switch (this.state) {
      case 'dormant':
        drawAshMound(g, Math.round(sx), Math.round(sy), time * 0.3, false);
        return;
      case 'burrow':
        drawAshMound(g, Math.round(sx), Math.round(sy), time, false);
        this.bar(r, camX, camY);
        return;
      case 'warn':
        drawAshMound(g, Math.round(sx), Math.round(sy), time, true);
        this.bar(r, camX, camY);
        return;
      case 'breach': {
        // It rises over the first tenth of a second.
        const k = Math.min(1, this.t / 0.1);
        g.save();
        g.beginPath();
        g.rect(0, 0, r.w, Math.round(sy));
        g.clip();
        this.paint(r, camX, camY, 'breach', 0, 1, Math.round((1 - k) * 80));
        g.restore();
        break;
      }
      case 'breathW':
        this.paint(r, camX, camY, warned(this.t, WYRM.breath.windup, 'windup'), 0);
        break;
      case 'breath': {
        // Its head is down from the first frame: the fire comes out of its jaws, not out of the air below them.
        this.paint(r, camX, camY, 'attack', 0);
        const br = WYRM.breath;
        drawBreath(g, Math.round(sx + this.facing * 30), Math.round(sy - 26), this.facing, Math.round(br.reach * Math.min(1, this.t * 6)), time);
        break;
      }
      case 'spitW':
      case 'spit':
        this.paint(r, camX, camY, 'spit', 0);
        break;
      case 'dive': {
        const k = Math.min(1, this.t / WYRM.dive);
        g.save();
        g.beginPath();
        g.rect(0, 0, r.w, Math.round(sy));
        g.clip();
        this.paint(r, camX, camY, 'dive', 0, 1, Math.round(k * 70));
        g.restore();
        drawAshMound(g, Math.round(sx), Math.round(sy), time, false);
        break;
      }
      case 'roar2':
        this.paint(r, camX, camY, 'breach', 0);
        break;
      case 'dying':
        this.paint(r, camX, camY, 'death', this.deathFrame(1, 3), this.fade(WYRM.hit.dying, 0.8));
        break;
      default:
        this.paint(r, camX, camY, 'idle', Math.floor(time * 4 + this.phase) % 4);
    }
    this.bar(r, camX, camY);
  }

  lights(out: Light[]): void {
    if (this.state === 'absent') return;
    for (const c of this.coals) out.push([c.x, c.y, 20, 0.8]);
    if (this.dead) return;
    if (this.buried) {
      if (this.awake) out.push([this.x, this.y - 2, this.state === 'warn' ? 40 : 16, this.state === 'warn' ? 0.8 : 0.4]);
      return;
    }
    const hot = this.state === 'breathW' || this.state === 'breath' || this.state === 'spitW';
    out.push([this.x + this.facing * 8, this.y - 56, hot ? 60 : 36, hot ? 0.95 : 0.6]);
  }
}

/** A rare-boss site: the boss is home with `RARE_CHANCE`, rolled from the spawn RNG; otherwise it is built gone. */
function rare<T extends Foe>(make: (absent: boolean) => T, ctx: FoeSpawnContext): T {
  return make(!ctx.certain && ctx.rng.next() >= RARE_CHANCE);
}

/** Registry entries for the East Road (the Wildlands). */
export const ROAD_FOES: readonly FoeRegistryEntry[] = Object.freeze([
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'hound' }), create: (x, y, ctx) => new Hound(x, y, ctx.rng) }),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'wight' }), create: (x, y, ctx) => new Wight(x, y, ctx.rng) }),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'beetle' }), create: (x, y, ctx) => new Beetle(x, y, ctx.rng) }),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'thorn' }), create: (x, y, ctx) => new Thornling(x, y, ctx.rng) }),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'imp' }), create: (x, y, ctx) => new Imp(x, y, ctx.rng) }),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'rustknight' }), create: (x, y, ctx) => new RustKnight(x, y, ctx.rng) }),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'moorking' }), create: (x, y, ctx) => rare((a) => new MoorKing(x, y, ctx.rng, a), ctx) }),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'colossus' }), create: (x, y, ctx) => rare((a) => new Colossus(x, y, ctx.rng, a), ctx) }),
  Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind: 'wyrm' }), create: (x, y, ctx) => rare((a) => new CinderWyrm(x, y, ctx.rng, a), ctx) }),
]);
