/**
 * Expanded Hollow Crypt bestiary (Realm I):
 *   - Ashen Acolyte: Ember Order censer-caster (Cinder Bolt + Ember Pillar)
 *   - Crypt Wraith: spectral scythe stalker (Soul Reap + safe Phantom Step)
 *   - Oathbound Sentinel: shielded Ember Order halberd elite (frontal guard, Cinder Cleave + Ember Fissure)
 *
 * Every attack obeys R-C1 (readable wind-up with locked aim), R-C2 (fair recovery window),
 * R-C8 (hazards clear on death), and uses only `w.rng` for gameplay decisions.
 */
import type { Renderer } from '../engine/core.ts';
import type { Body } from '../engine/physics.ts';
import type { Rng } from '../engine/rng.ts';
import { ASHEN_ACOLYTE, CRYPT_WRAITH, OATHBOUND } from '../data/feilheim.ts';
import { Foe, walk } from './foes.ts';
import { overlap, type Box, type Light, type World } from './types.ts';
import type { FoeRegistryEntry } from './registry.ts';
import { drawCryptFoe } from '../world/crypt-art.ts';
import { into, through } from './keys.ts';

const EMBER = ['#fde3a0', '#f6b462', '#e88b42'] as const;
const MYSTIC = ['#d7c9eb', '#9580b5', '#5a4a78'] as const;
const SPARK = ['#f6f1e6', '#e3c891', '#c5a46d'] as const;
const ASH = ['#7e7c8a', '#50515f', '#3c3d4c'] as const;

export type CryptFoeKind = 'ashen-acolyte' | 'crypt-wraith' | 'oathbound';

/** Find the floor y directly under (x, y) within `reach` pixels, or null if open pit / buried in stone. */
function findFloor(w: World, x: number, y: number, reach = 96): number | null {
  const s = w.map.size;
  const top = Math.floor((y - 1) / s) * s;
  for (let d = 0; d <= reach; d += s) {
    const fy = top + d;
    if (w.groundAt(x, fy + 2) && !w.solidAt(x, fy - 6) && !w.solidAt(x, fy - 18)) return fy;
  }
  return null;
}

/** Check that a body of width `bw` and height `bh` fits cleanly on solid ground at (cx, fy). */
function fitsAt(w: World, cx: number, fy: number, bw: number, bh: number): boolean {
  const hw = bw / 2;
  if (!w.groundAt(cx - hw + 1, fy + 2) || !w.groundAt(cx + hw - 1, fy + 2)) return false;
  for (const dy of [4, Math.round(bh * 0.5), bh - 2]) {
    if (w.solidAt(cx - hw, fy - dy) || w.solidAt(cx + hw, fy - dy)) return false;
  }
  return true;
}

/** Shared base class for Realm I's expanded PixelFX foes (also used by render.ts to widen culling for ranged/telegraph FX). */
export abstract class CryptFoe extends Foe {
  abstract override readonly kind: CryptFoeKind;
  reduced = false;
  clock = 0;

  /** Sprite row index in public/art/crypt-foes.png (0 acolyte, 1 wraith, 2 oathbound). */
  abstract readonly sheetRow: 0 | 1 | 2;
  /** Current sprite frame index 0..16: 0-3 stand, 4-9 move, 10-13 the two attacks, 14 hurt, 15-16 fallen. */
  abstract frameIndex(): number;
  /** Columns 17–21 (T-173): into the first blow, through it, into the second, through it, and up again from the rest. */
  /** Exact hurt boxes for any active attack or active warning telegraph. */
  abstract zones(): Box[];

  override draw(r: Renderer, camX: number, camY: number, time: number): void {
    drawCryptFoe(r, this, camX, camY, time);
  }
}

// ── Ashen Acolyte ─────────────────────────────────────────────────────────
export interface CinderOrb {
  x: number;
  y: number;
  startX: number;
  dir: number;
  t: number;
}

export class AshenAcolyte extends CryptFoe {
  readonly kind = 'ashen-acolyte' as const;
  readonly sheetRow = 0 as const;
  private readonly b: Body;
  private readonly home: number;
  private cooldown = 0;
  private lost = 0;
  private stride = 0;
  private poise = 0;
  private nextMove: 'bolt' | 'pillar' = 'bolt';
  /** What it is resting from: a thrown bolt, or the pillar still burning out where it rose. */
  get threwBolt(): boolean {
    return this.nextMove === 'pillar';
  }

  /** Live horizontal cinder orb, if any (cleared on hit wall, range cap, or death). */
  orb: CinderOrb | null = null;
  /** Locked ground position for Ember Pillar warning & eruption. */
  pillarX = 0;
  pillarY = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, ASHEN_ACOLYTE.hp, 'patrol');
    this.damage = ASHEN_ACOLYTE.damage;
    this.b = {
      x: x - ASHEN_ACOLYTE.body.width / 2,
      y: y - ASHEN_ACOLYTE.body.height,
      w: ASHEN_ACOLYTE.body.width,
      h: ASHEN_ACOLYTE.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.home = x;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    const { hurtPadX, hurtInsetTop } = ASHEN_ACOLYTE.body;
    return {
      x: this.b.x - hurtPadX,
      y: this.b.y + hurtInsetTop,
      w: this.b.w + hurtPadX * 2,
      h: this.b.h - hurtInsetTop,
    };
  }

  zones(): Box[] {
    const out: Box[] = [];
    if (this.orb) {
      const sz = ASHEN_ACOLYTE.bolt.size;
      out.push({ x: this.orb.x - sz / 2, y: this.orb.y - sz / 2, w: sz, h: sz });
    }
    if (this.state === 'pillarWarn' || this.state === 'pillarStrike') {
      const { width, height } = ASHEN_ACOLYTE.pillar;
      out.push({ x: this.pillarX - width / 2, y: this.pillarY - height, w: width, h: height });
    }
    return out;
  }

  override attackBox(target?: Box): Box | null {
    if (this.dead) return null;
    const live: Box[] = [];
    if (this.orb) {
      const sz = ASHEN_ACOLYTE.bolt.size;
      live.push({ x: this.orb.x - sz / 2, y: this.orb.y - sz / 2, w: sz, h: sz });
    }
    if (this.state === 'pillarStrike') {
      const { width, height } = ASHEN_ACOLYTE.pillar;
      live.push({ x: this.pillarX - width / 2, y: this.pillarY - height, w: width, h: height });
    }
    if (!live.length) return null;
    return (target ? live.find((z) => overlap(z, target)) : live[0]) ?? null;
  }

  frameIndex(): number {
    if (this.dead) return this.t < 0.16 ? 15 : 16;
    if (this.state === 'hurt') return this.t > ASHEN_ACOLYTE.hit.hurtDuration * 0.6 ? 21 : 14;
    if (this.state === 'recover') return this.t > (this.nextMove === 'bolt' ? ASHEN_ACOLYTE.pillar.recover : ASHEN_ACOLYTE.bolt.recover) - 0.16 ? 21 : 14;
    if (this.state === 'boltWarn') return into(this.t, 17, 10);
    if (this.state === 'boltStrike') return through(this.t, 18, 11);
    if (this.state === 'pillarWarn') return into(this.t, 19, 12);
    if (this.state === 'pillarStrike') return through(this.t, 20, 13);
    if (Math.abs(this.b.vx) > 6) return 4 + (Math.floor(this.stride * 8) % 6);
    return Math.floor((this.clock + this.phase) * 3.6) % 4;
  }

  update(dt: number, w: World): void {
    this.reduced = w.reduced;
    this.clock += dt;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.poise = Math.max(0, this.poise - dt);

    // Tick any active orb independently of state, clearing it on wall, max range, or death.
    if (this.dead) {
      this.orb = null;
      this.b.vx *= Math.exp(-ASHEN_ACOLYTE.movement.frictionRate * dt);
      walk(this.b, dt, w);
      this.x = this.b.x + this.b.w / 2;
      this.y = this.b.y + this.b.h;
      this.gone = this.t >= ASHEN_ACOLYTE.hit.dyingDuration;
      return;
    }

    if (this.orb) {
      this.orb.t += dt;
      this.orb.x += this.orb.dir * ASHEN_ACOLYTE.bolt.speed * dt;
      const hitWall = w.solidAt(this.orb.x + this.orb.dir * 5, this.orb.y);
      const expired = Math.abs(this.orb.x - this.orb.startX) >= ASHEN_ACOLYTE.bolt.range;
      if (hitWall || expired) {
        w.burst(this.orb.x, this.orb.y, 7, EMBER, 75, 3, 0.35);
        this.orb = null;
      }
    }

    const px = w.player.x + w.player.w / 2;
    const py = w.player.y + w.player.h;
    const dx = px - this.x;
    const dy = py - this.y;
    const distX = Math.abs(dx);
    const sees = w.playerActive && distX < ASHEN_ACOLYTE.detection.seeRangeX && Math.abs(dy) < ASHEN_ACOLYTE.detection.rangeY;
    const wakes = w.playerActive && distX < ASHEN_ACOLYTE.detection.wakeRangeX && Math.abs(dy) < ASHEN_ACOLYTE.detection.rangeY;

    switch (this.state) {
      case 'patrol': {
        this.b.vx = this.facing * ASHEN_ACOLYTE.movement.patrolSpeed;
        const ahead = this.x + this.facing * 12;
        if (
          Math.abs(this.x - this.home) > ASHEN_ACOLYTE.movement.patrolRadius ||
          !w.groundAt(ahead, this.y + 4) ||
          w.solidAt(ahead, this.y - 10)
        ) {
          this.facing = -this.facing;
          this.b.vx = 0;
        }
        if (wakes) {
          this.lost = 0;
          this.facing = dx < 0 ? -1 : 1;
          this.set('reposition');
        }
        break;
      }
      case 'reposition': {
        this.facing = dx < 0 ? -1 : 1;
        if (sees) this.lost = 0;
        else this.lost += dt;
        if (this.lost > ASHEN_ACOLYTE.detection.loseSightDuration) {
          this.set('patrol');
          break;
        }
        if (this.cooldown <= 0 && sees) {
          // Pick alternating move; prefer pillar if target stands on a ledge above/below.
          const wantPillar =
            this.nextMove === 'pillar' || (Math.abs(dy) > 28 && distX <= ASHEN_ACOLYTE.pillar.reachX);
          if (wantPillar && distX <= ASHEN_ACOLYTE.pillar.reachX) {
            const fy = findFloor(w, px, py, 96);
            if (fy !== null) {
              this.pillarX = px;
              this.pillarY = fy;
              this.b.vx = 0;
              this.nextMove = 'bolt';
              this.set('pillarWarn');
              w.sfx('kindle');
              break;
            }
          }
          if (!this.orb && Math.abs(dy) < 42) {
            this.b.vx = 0;
            this.nextMove = 'pillar';
            this.set('boltWarn');
            w.sfx('kindle');
            break;
          }
        }
        // Maintain preferred caster spacing without stepping off ledges.
        if (distX < ASHEN_ACOLYTE.movement.preferredMinX) {
          this.b.vx = -this.facing * ASHEN_ACOLYTE.movement.retreatSpeed;
        } else if (distX > ASHEN_ACOLYTE.movement.preferredMaxX) {
          this.b.vx = this.facing * ASHEN_ACOLYTE.movement.approachSpeed;
        } else {
          this.b.vx = 0;
        }
        break;
      }
      case 'boltWarn':
        this.b.vx = 0;
        if (this.t >= ASHEN_ACOLYTE.bolt.warn) {
          this.orb = {
            x: this.x + this.facing * 14,
            y: this.y - 16,
            startX: this.x + this.facing * 14,
            dir: this.facing,
            t: 0,
          };
          w.sfx('flare');
          w.burst(this.orb.x, this.orb.y, 7, EMBER, 75, 3);
          this.set('boltStrike');
        }
        break;
      case 'boltStrike':
        this.b.vx = 0;
        if (this.t >= ASHEN_ACOLYTE.bolt.strikeHold) {
          this.cooldown = ASHEN_ACOLYTE.bolt.cooldown;
          this.set('recover');
        }
        break;
      case 'pillarWarn':
        this.b.vx = 0;
        if (this.t >= ASHEN_ACOLYTE.pillar.warn) {
          w.sfx('slam');
          w.shake(0.05);
          w.burst(this.pillarX, this.pillarY - 8, 12, EMBER, 95, 3, 0.45);
          this.set('pillarStrike');
        }
        break;
      case 'pillarStrike':
        this.b.vx = 0;
        if (this.t >= ASHEN_ACOLYTE.pillar.strike) {
          this.cooldown = ASHEN_ACOLYTE.pillar.cooldown;
          this.set('recover');
        }
        break;
      case 'recover':
        this.b.vx *= Math.exp(-ASHEN_ACOLYTE.movement.frictionRate * dt);
        if (this.t >= (this.nextMove === 'bolt' ? ASHEN_ACOLYTE.pillar.recover : ASHEN_ACOLYTE.bolt.recover)) {
          this.set('reposition');
        }
        break;
      case 'hurt':
        this.b.vx *= Math.exp(-ASHEN_ACOLYTE.movement.frictionRate * dt);
        if (this.t >= ASHEN_ACOLYTE.hit.hurtDuration) this.set('reposition');
        break;
    }

    walk(this.b, dt, w);
    this.x = this.b.x + this.b.w / 2;
    this.y = this.b.y + this.b.h;
    if (Math.abs(this.b.vx) > 6) this.stride += dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (this.dead) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    w.burst(this.x, this.y - 14, 7, EMBER, 85, 3);
    if (this.hp <= 0) {
      this.dead = true;
      this.orb = null;
      this.set('dying');
      this.b.vx = dir * 55;
      w.sfx('bones');
      w.burst(this.x, this.y - 12, 14, [...EMBER, ...ASH], 95, 4);
      const souls = ASHEN_ACOLYTE.drops.soulsMin + Math.floor(w.rng.next() * ASHEN_ACOLYTE.drops.soulsSpan);
      w.drop(this.x, this.y - 12, souls, ASHEN_ACOLYTE.drops.flaskChance);
      return true;
    }
    if (this.poise <= 0 && this.state !== 'boltStrike' && this.state !== 'pillarStrike') {
      this.b.vx = dir * ASHEN_ACOLYTE.hit.knockbackVx;
      this.poise = ASHEN_ACOLYTE.hit.poiseCooldown;
      this.set('hurt');
    }
    return true;
  }

  override stagger(dir: number, vx: number): boolean {
    if (this.dead) return false;
    this.b.vx = dir * vx;
    this.poise = ASHEN_ACOLYTE.hit.poiseCooldown;
    this.set('hurt');
    return true;
  }

  override launch(dir: number, vx: number, vy: number): boolean {
    if (!this.stagger(dir, vx)) return false;
    this.b.vy = -vy;
    this.b.grounded = false;
    return true;
  }

  override lights(out: Light[]): void {
    if (this.dead) return;
    // Censer lantern glow
    const warn = this.state === 'boltWarn' || this.state === 'pillarWarn';
    out.push([this.x + this.facing * 8, this.y - 22, warn ? 44 : 26, warn ? 0.55 : 0.3]);
    if (this.orb) out.push([this.orb.x, this.orb.y, 40, 0.6]);
    if (this.state === 'pillarWarn') out.push([this.pillarX, this.pillarY - 4, 42, 0.45]);
    if (this.state === 'pillarStrike') out.push([this.pillarX, this.pillarY - 34, 72, 0.85]);
  }
}

// ── Crypt Wraith ──────────────────────────────────────────────────────────
export class CryptWraith extends CryptFoe {
  readonly kind = 'crypt-wraith' as const;
  readonly sheetRow = 1 as const;
  private readonly b: Body;
  private readonly home: number;
  private cooldown = 0;
  private blinkCd = 0;
  private lost = 0;
  private stride = 0;
  private poise = 0;

  /** Locked blink destination (always safe stone, shown by wraithOmen during blinkFade). */
  blinkX = 0;
  blinkY = 0;
  /** Origin position where wraithMist lingers during blinkFade. */
  fadeX = 0;
  fadeY = 0;

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, CRYPT_WRAITH.hp, 'patrol');
    this.damage = CRYPT_WRAITH.damage;
    this.b = {
      x: x - CRYPT_WRAITH.body.width / 2,
      y: y - CRYPT_WRAITH.body.height,
      w: CRYPT_WRAITH.body.width,
      h: CRYPT_WRAITH.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.home = x;
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    // Untargetable only while dissolved mid-blink.
    if (this.state === 'blinkFade' && this.t > 0.14) return null;
    const { hurtPadX, hurtInsetTop } = CRYPT_WRAITH.body;
    return {
      x: this.b.x - hurtPadX,
      y: this.b.y + hurtInsetTop,
      w: this.b.w + hurtPadX * 2,
      h: this.b.h - hurtInsetTop,
    };
  }

  zones(): Box[] {
    if (this.state !== 'reapWarn' && this.state !== 'reapStrike') return [];
    const { width, height } = CRYPT_WRAITH.reap;
    const x = this.facing > 0 ? this.x - 4 : this.x - width + 4;
    return [{ x, y: this.y - height - 2, w: width, h: height }];
  }

  override attackBox(target?: Box): Box | null {
    if (this.dead || this.state !== 'reapStrike') return null;
    const z = this.zones();
    return (target ? z.find((box) => overlap(box, target)) : z[0]) ?? null;
  }

  frameIndex(): number {
    if (this.dead) return this.t < 0.16 ? 15 : 16;
    if (this.state === 'hurt') return this.t > CRYPT_WRAITH.hit.hurtDuration * 0.6 ? 21 : 14;
    if (this.state === 'recover') return this.t > CRYPT_WRAITH.reap.recover - 0.16 ? 21 : 14;
    if (this.state === 'reapWarn') return into(this.t, 17, 10);
    if (this.state === 'reapStrike') return through(this.t, 18, 11);
    if (this.state === 'blinkFade') return into(this.t, 19, 12);
    if (this.state === 'blinkAppear') return through(this.t, 20, 13);
    if (Math.abs(this.b.vx) > 6) return 4 + (Math.floor(this.stride * 8) % 6);
    return Math.floor((this.clock + this.phase) * 4) % 4;
  }

  private pickBlinkTarget(w: World, px: number, py: number, dx: number): readonly [number, number] | null {
    const behindDir = dx >= 0 ? 1 : -1; // behind player relative to wraith's side
    const candidates = [
      px + behindDir * CRYPT_WRAITH.blink.offsetBehind,
      px - behindDir * CRYPT_WRAITH.blink.offsetBehind,
    ];
    for (const cx of candidates) {
      const fy = findFloor(w, cx, py, 64);
      if (fy !== null && fitsAt(w, cx, fy, this.b.w, this.b.h)) return [cx, fy] as const;
    }
    return null;
  }

  update(dt: number, w: World): void {
    this.reduced = w.reduced;
    this.clock += dt;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.blinkCd = Math.max(0, this.blinkCd - dt);
    this.poise = Math.max(0, this.poise - dt);

    if (this.dead) {
      this.b.vx *= Math.exp(-CRYPT_WRAITH.movement.frictionRate * dt);
      walk(this.b, dt, w);
      this.x = this.b.x + this.b.w / 2;
      this.y = this.b.y + this.b.h;
      this.gone = this.t >= CRYPT_WRAITH.hit.dyingDuration;
      return;
    }

    const px = w.player.x + w.player.w / 2;
    const py = w.player.y + w.player.h;
    const dx = px - this.x;
    const dy = py - this.y;
    const distX = Math.abs(dx);
    const sees = w.playerActive && distX < CRYPT_WRAITH.detection.seeRangeX && Math.abs(dy) < CRYPT_WRAITH.detection.rangeY;
    const wakes = w.playerActive && distX < CRYPT_WRAITH.detection.wakeRangeX && Math.abs(dy) < CRYPT_WRAITH.detection.rangeY;

    switch (this.state) {
      case 'patrol': {
        this.b.vx = this.facing * CRYPT_WRAITH.movement.patrolSpeed;
        const ahead = this.x + this.facing * 12;
        if (
          Math.abs(this.x - this.home) > CRYPT_WRAITH.movement.patrolRadius ||
          !w.groundAt(ahead, this.y + 4) ||
          w.solidAt(ahead, this.y - 10)
        ) {
          this.facing = -this.facing;
          this.b.vx = 0;
        }
        if (wakes) {
          this.lost = 0;
          this.facing = dx < 0 ? -1 : 1;
          this.set('stalk');
        }
        break;
      }
      case 'stalk': {
        this.facing = dx < 0 ? -1 : 1;
        if (sees) this.lost = 0;
        else this.lost += dt;
        if (this.lost > CRYPT_WRAITH.detection.loseSightDuration) {
          this.set('patrol');
          break;
        }
        // Close reap if in melee reach
        if (distX <= CRYPT_WRAITH.reap.rangeX && Math.abs(dy) <= CRYPT_WRAITH.reap.rangeY && this.cooldown <= 0 && w.playerActive) {
          this.b.vx = 0;
          this.set('reapWarn');
          w.sfx('blade');
          break;
        }
        // Mid-range Phantom Step onto safe ground, always followed by full reap wind-up
        if (
          this.blinkCd <= 0 &&
          w.playerActive &&
          distX >= CRYPT_WRAITH.blink.minRangeX &&
          distX <= CRYPT_WRAITH.blink.maxRangeX &&
          Math.abs(dy) < 56
        ) {
          const dest = this.pickBlinkTarget(w, px, py, dx);
          if (dest) {
            this.fadeX = this.x;
            this.fadeY = this.y;
            this.blinkX = dest[0];
            this.blinkY = dest[1];
            this.b.vx = 0;
            this.blinkCd = CRYPT_WRAITH.blink.cooldown;
            this.set('blinkFade');
            w.sfx('dash');
            w.burst(this.x, this.y - 14, 10, MYSTIC, 65, 3, 0.4);
            break;
          }
        }
        this.b.vx = distX > 24 ? this.facing * CRYPT_WRAITH.movement.chaseSpeed : 0;
        break;
      }
      case 'blinkFade':
        this.b.vx = 0;
        if (this.t >= CRYPT_WRAITH.blink.fadeDuration) {
          this.b.x = this.blinkX - this.b.w / 2;
          this.b.y = this.blinkY - this.b.h;
          this.b.vx = 0;
          this.b.vy = 0;
          this.x = this.blinkX;
          this.y = this.blinkY;
          this.facing = px < this.x ? -1 : 1;
          w.sfx('gust');
          w.burst(this.x, this.y - 14, 10, MYSTIC, 80, 3, 0.35);
          this.set('blinkAppear');
        }
        break;
      case 'blinkAppear':
        this.b.vx = 0;
        if (this.t >= CRYPT_WRAITH.blink.appearDuration) {
          this.facing = px < this.x ? -1 : 1;
          this.set('reapWarn');
          w.sfx('blade');
        }
        break;
      case 'reapWarn':
        this.b.vx = 0;
        if (this.t >= CRYPT_WRAITH.reap.warn) {
          this.b.vx = this.facing * CRYPT_WRAITH.reap.lungeSpeed;
          w.sfx('swing');
          w.burst(this.x + this.facing * 14, this.y - 16, 8, MYSTIC, 95, 3);
          this.set('reapStrike');
        }
        break;
      case 'reapStrike':
        if (this.t > CRYPT_WRAITH.reap.lungeDuration) {
          this.b.vx *= Math.exp(-CRYPT_WRAITH.movement.frictionRate * dt);
        }
        if (this.t >= CRYPT_WRAITH.reap.strike) {
          this.b.vx = 0;
          this.cooldown = CRYPT_WRAITH.reap.cooldown;
          this.set('recover');
        }
        break;
      case 'recover':
        this.b.vx *= Math.exp(-CRYPT_WRAITH.movement.frictionRate * dt);
        if (this.t >= CRYPT_WRAITH.reap.recover) this.set('stalk');
        break;
      case 'hurt':
        this.b.vx *= Math.exp(-CRYPT_WRAITH.movement.frictionRate * dt);
        if (this.t >= CRYPT_WRAITH.hit.hurtDuration) this.set('stalk');
        break;
    }

    if (this.state !== 'blinkFade') {
      walk(this.b, dt, w);
      this.x = this.b.x + this.b.w / 2;
      this.y = this.b.y + this.b.h;
    }
    if (Math.abs(this.b.vx) > 6) this.stride += dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (!this.hurtbox()) return false;
    this.hp -= dmg;
    this.flash = 0.12;
    w.burst(this.x, this.y - 14, 7, MYSTIC, 90, 3);
    if (this.hp <= 0) {
      this.dead = true;
      this.set('dying');
      this.b.vx = dir * 60;
      w.sfx('break');
      w.burst(this.x, this.y - 14, 15, MYSTIC, 100, 3, 0.55);
      const souls = CRYPT_WRAITH.drops.soulsMin + Math.floor(w.rng.next() * CRYPT_WRAITH.drops.soulsSpan);
      w.drop(this.x, this.y - 12, souls, CRYPT_WRAITH.drops.flaskChance);
      return true;
    }
    if (this.poise <= 0 && this.state !== 'reapStrike') {
      this.b.vx = dir * CRYPT_WRAITH.hit.knockbackVx;
      this.poise = CRYPT_WRAITH.hit.poiseCooldown;
      this.set('hurt');
    }
    return true;
  }

  override stagger(dir: number, vx: number): boolean {
    if (!this.hurtbox()) return false;
    this.b.vx = dir * vx;
    this.poise = CRYPT_WRAITH.hit.poiseCooldown;
    this.set('hurt');
    return true;
  }

  override launch(dir: number, vx: number, vy: number): boolean {
    if (!this.stagger(dir, vx)) return false;
    this.b.vy = -vy;
    this.b.grounded = false;
    return true;
  }

  override lights(out: Light[]): void {
    if (this.dead) return;
    if (this.state === 'blinkFade') {
      out.push([this.blinkX, this.blinkY - 12, 46, 0.55]);
      return;
    }
    const bright = this.state === 'reapWarn' || this.state === 'reapStrike';
    out.push([this.x, this.y - 16, bright ? 48 : 28, bright ? 0.55 : 0.28]);
  }
}

// ── Oathbound Sentinel ────────────────────────────────────────────────────
export class OathboundSentinel extends CryptFoe {
  readonly kind = 'oathbound' as const;
  readonly sheetRow = 2 as const;
  private readonly b: Body;
  private readonly home: number;
  private cooldown = 0;
  private lost = 0;
  private stride = 0;
  private poise = 0;
  private clangCd = 0;
  private spikesFired = 0;

  /** Locked floor coordinates for Ember Fissure spikes. */
  fissurePts: Array<readonly [number, number]> = [];
  /** The last fissure, for the drawing of its spikes going down again; empty after a cleave. */
  spentPts: Array<readonly [number, number]> = [];

  constructor(x: number, y: number, rng: Rng) {
    super(x, y, rng, OATHBOUND.hp, 'patrol');
    this.damage = OATHBOUND.damage.cleave;
    this.b = {
      x: x - OATHBOUND.body.width / 2,
      y: y - OATHBOUND.body.height,
      w: OATHBOUND.body.width,
      h: OATHBOUND.body.height,
      vx: 0,
      vy: 0,
      grounded: true,
    };
    this.home = x;
  }

  /** Heater shield held firmly in front while patrolling or marching; swung back during attacks & recovery. */
  get guarded(): boolean {
    return !this.dead && (this.state === 'patrol' || this.state === 'march');
  }

  hurtbox(): Box | null {
    if (this.dead) return null;
    const { hurtPadX, hurtInsetTop } = OATHBOUND.body;
    return {
      x: this.b.x - hurtPadX,
      y: this.b.y + hurtInsetTop,
      w: this.b.w + hurtPadX * 2,
      h: this.b.h - hurtInsetTop,
    };
  }

  zones(): Box[] {
    if (this.state === 'cleaveWarn' || this.state === 'cleaveStrike') {
      const { width, height } = OATHBOUND.cleave;
      const x = this.facing > 0 ? this.x - 2 : this.x - width + 2;
      return [{ x, y: this.y - height, w: width, h: height }];
    }
    if (this.state === 'fissureWarn' || this.state === 'fissureStrike') {
      const { every, live, width, height } = OATHBOUND.fissure;
      return this.fissurePts
        .map((pt, i) => ({ pt, i }))
        .filter(({ i }) => this.state === 'fissureWarn' || (this.t >= i * every && this.t < i * every + live))
        .map(({ pt }) => ({ x: pt[0] - width / 2, y: pt[1] - height, w: width, h: height }));
    }
    return [];
  }

  override attackBox(target?: Box): Box | null {
    if (this.dead || (this.state !== 'cleaveStrike' && this.state !== 'fissureStrike')) return null;
    const z = this.zones();
    return (target ? z.find((box) => overlap(box, target)) : z[0]) ?? null;
  }

  frameIndex(): number {
    if (this.dead) return this.t < 0.16 ? 15 : 16;
    if (this.state === 'hurt') return this.t > OATHBOUND.hit.hurtDuration * 0.6 ? 21 : 14;
    if (this.state === 'recover') return this.t > (this.damage === OATHBOUND.damage.cleave ? OATHBOUND.cleave.recover : OATHBOUND.fissure.recover) - 0.16 ? 21 : 14;
    if (this.state === 'cleaveWarn') return into(this.t, 17, 10);
    if (this.state === 'cleaveStrike') return through(this.t, 18, 11);
    if (this.state === 'fissureWarn') return into(this.t, 19, 12);
    if (this.state === 'fissureStrike') return through(this.t, 20, 13);
    if (Math.abs(this.b.vx) > 5) return 4 + (Math.floor(this.stride * 7) % 6);
    return Math.floor((this.clock + this.phase) * 3) % 4;
  }

  private planFissure(w: World): Array<readonly [number, number]> {
    const pts: Array<readonly [number, number]> = [];
    const { first, step, count } = OATHBOUND.fissure;
    for (let i = 0; i < count; i++) {
      const cx = this.x + this.facing * (first + i * step);
      if (w.solidAt(cx, this.y - 12)) break;
      if (!w.groundAt(cx, this.y + 4)) break;
      pts.push([cx, this.y] as const);
    }
    return pts;
  }

  update(dt: number, w: World): void {
    this.reduced = w.reduced;
    this.clock += dt;
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.poise = Math.max(0, this.poise - dt);
    this.clangCd = Math.max(0, this.clangCd - dt);

    if (this.dead) {
      this.fissurePts = [];
      this.b.vx *= Math.exp(-OATHBOUND.movement.frictionRate * dt);
      walk(this.b, dt, w);
      this.x = this.b.x + this.b.w / 2;
      this.y = this.b.y + this.b.h;
      this.gone = this.t >= OATHBOUND.hit.dyingDuration;
      return;
    }

    const px = w.player.x + w.player.w / 2;
    const py = w.player.y + w.player.h;
    const dx = px - this.x;
    const dy = py - this.y;
    const distX = Math.abs(dx);
    const sees = w.playerActive && distX < OATHBOUND.detection.seeRangeX && Math.abs(dy) < OATHBOUND.detection.rangeY;
    const wakes = w.playerActive && distX < OATHBOUND.detection.wakeRangeX && Math.abs(dy) < OATHBOUND.detection.rangeY;

    switch (this.state) {
      case 'patrol': {
        this.b.vx = this.facing * OATHBOUND.movement.patrolSpeed;
        const ahead = this.x + this.facing * 14;
        if (
          Math.abs(this.x - this.home) > OATHBOUND.movement.patrolRadius ||
          !w.groundAt(ahead, this.y + 4) ||
          w.solidAt(ahead, this.y - 14)
        ) {
          this.facing = -this.facing;
          this.b.vx = 0;
        }
        if (wakes) {
          this.lost = 0;
          this.facing = dx < 0 ? -1 : 1;
          this.set('march');
        }
        break;
      }
      case 'march': {
        this.facing = dx < 0 ? -1 : 1;
        if (sees) this.lost = 0;
        else this.lost += dt;
        if (this.lost > OATHBOUND.detection.loseSightDuration) {
          this.set('patrol');
          break;
        }
        if (this.cooldown <= 0 && w.playerActive && Math.abs(dy) <= OATHBOUND.cleave.rangeY) {
          if (distX <= OATHBOUND.cleave.rangeX) {
            this.b.vx = 0;
            this.damage = OATHBOUND.damage.cleave;
            this.set('cleaveWarn');
            w.sfx('charge');
            break;
          }
          if (distX >= OATHBOUND.fissure.minRangeX && distX <= OATHBOUND.fissure.maxRangeX) {
            const pts = this.planFissure(w);
            if (pts.length > 0) {
              this.fissurePts = pts;
              this.spikesFired = 0;
              this.b.vx = 0;
              this.damage = OATHBOUND.damage.fissure;
              this.set('fissureWarn');
              w.sfx('kindle');
              break;
            }
          }
        }
        this.b.vx = distX > OATHBOUND.movement.stopDist ? this.facing * OATHBOUND.movement.marchSpeed : 0;
        break;
      }
      case 'cleaveWarn':
        this.b.vx = 0;
        if (this.t >= OATHBOUND.cleave.warn) {
          this.b.vx = this.facing * OATHBOUND.cleave.lungeSpeed;
          this.damage = OATHBOUND.damage.cleave;
          w.sfx('slam');
          w.shake(0.06);
          w.burst(this.x + this.facing * 20, this.y - 4, 10, EMBER, 95, 4);
          this.spentPts = [];
          this.set('cleaveStrike');
        }
        break;
      case 'cleaveStrike':
        if (this.t > OATHBOUND.cleave.lungeDuration) {
          this.b.vx *= Math.exp(-OATHBOUND.movement.frictionRate * dt);
        }
        if (this.t >= OATHBOUND.cleave.strike) {
          this.b.vx = 0;
          this.cooldown = OATHBOUND.cleave.cooldown;
          this.set('recover');
        }
        break;
      case 'fissureWarn':
        this.b.vx = 0;
        if (this.t >= OATHBOUND.fissure.warn) {
          this.spikesFired = 0;
          this.damage = OATHBOUND.damage.fissure;
          w.sfx('thud');
          w.shake(0.05);
          this.set('fissureStrike');
        }
        break;
      case 'fissureStrike': {
        this.b.vx = 0;
        const { every, live } = OATHBOUND.fissure;
        while (this.spikesFired < this.fissurePts.length && this.t >= this.spikesFired * every) {
          const pt = this.fissurePts[this.spikesFired]!;
          w.sfx('spikes');
          w.burst(pt[0], pt[1] - 4, 8, EMBER, 85, 3, 0.35);
          this.spikesFired++;
        }
        const total = every * Math.max(0, this.fissurePts.length - 1) + live;
        if (this.t >= total) {
          this.spentPts = this.fissurePts;
          this.fissurePts = [];
          this.cooldown = OATHBOUND.fissure.cooldown;
          this.set('recover');
        }
        break;
      }
      case 'recover':
        this.b.vx *= Math.exp(-OATHBOUND.movement.frictionRate * dt);
        if (this.t >= (this.damage === OATHBOUND.damage.cleave ? OATHBOUND.cleave.recover : OATHBOUND.fissure.recover)) {
          this.set('march');
        }
        break;
      case 'hurt':
        this.b.vx *= Math.exp(-OATHBOUND.movement.frictionRate * dt);
        if (this.t >= OATHBOUND.hit.hurtDuration) this.set('march');
        break;
    }

    walk(this.b, dt, w);
    this.x = this.b.x + this.b.w / 2;
    this.y = this.b.y + this.b.h;
    if (Math.abs(this.b.vx) > 5) this.stride += dt;
  }

  hit(dmg: number, dir: number, w: World): boolean {
    if (this.dead) return false;
    // Frontal heater shield blocks blows from the front while patrolling or marching.
    if (this.guarded && dir === -this.facing) {
      if (this.clangCd <= 0) {
        this.clangCd = OATHBOUND.guard.clangCooldown;
        w.sfx('clang');
        w.burst(this.x + this.facing * 12, this.y - 16, 6, SPARK, 85, 3);
        w.shove(this.x, OATHBOUND.guard.shoveForce);
      }
      return false;
    }
    this.hp -= dmg;
    this.flash = 0.12;
    w.burst(this.x, this.y - 16, 8, EMBER, 85, 3);
    if (this.hp <= 0) {
      this.dead = true;
      this.fissurePts = [];
      this.set('dying');
      this.b.vx = dir * 45;
      w.sfx('slam');
      w.shake(0.06);
      w.burst(this.x, this.y - 14, 18, [...EMBER, ...ASH], 105, 4);
      const souls = OATHBOUND.drops.soulsMin + Math.floor(w.rng.next() * OATHBOUND.drops.soulsSpan);
      w.drop(this.x, this.y - 14, souls, OATHBOUND.drops.flaskChance);
      return true;
    }
    if (this.poise <= 0 && (this.state === 'patrol' || this.state === 'march' || this.state === 'recover')) {
      this.b.vx = dir * OATHBOUND.hit.knockbackVx;
      this.poise = OATHBOUND.hit.poiseCooldown;
      this.set('hurt');
    }
    return true;
  }

  override stagger(dir: number, vx: number): boolean {
    if (this.dead) return false;
    this.fissurePts = [];
    this.b.vx = dir * vx * 0.7;
    this.poise = OATHBOUND.hit.poiseCooldown;
    this.set('hurt');
    return true;
  }

  override launch(dir: number, vx: number, vy: number): boolean {
    if (!this.stagger(dir, vx)) return false;
    this.b.vy = -vy * 0.7;
    this.b.grounded = false;
    return true;
  }

  override lights(out: Light[]): void {
    if (this.dead) return;
    const hot = this.state === 'cleaveWarn' || this.state === 'cleaveStrike' || this.state === 'fissureWarn';
    out.push([this.x + this.facing * 4, this.y - 24, hot ? 46 : 24, hot ? 0.52 : 0.24]);
    if (this.state === 'fissureWarn') {
      for (const pt of this.fissurePts) out.push([pt[0], pt[1] - 4, 34, 0.4]);
    } else if (this.state === 'fissureStrike') {
      const { every, live } = OATHBOUND.fissure;
      this.fissurePts.forEach((pt, i) => {
        if (this.t >= i * every && this.t < i * every + live) out.push([pt[0], pt[1] - 18, 52, 0.72]);
      });
    }
  }
}

/** Registry entries for the expanded Hollow Crypt bestiary. */
export const CRYPT_NEW_FOES: readonly FoeRegistryEntry[] = Object.freeze([
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'ashen-acolyte' }),
    create: (x, y, ctx) => new AshenAcolyte(x, y, ctx.rng),
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'crypt-wraith' }),
    create: (x, y, ctx) => new CryptWraith(x, y, ctx.rng),
  }),
  Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: 'oathbound' }),
    create: (x, y, ctx) => new OathboundSentinel(x, y, ctx.rng),
  }),
]);
