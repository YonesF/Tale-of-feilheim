/**
 * The five horrors of the Far Road (T-138): the bosses past the Hollow Crown, one to a land, each harder than the last.
 *
 * They share one rhythm. A wind-up marks the ground where each strike will land and then never moves the mark; the
 * strikes fall in turn; a rest follows, when the horror closes in and can be punished. What grows eastward is how much
 * of that rhythm is left to the wanderer: shorter wind-ups, shorter rests, longer volleys, more rages, and, for the
 * Choir and the God, the dark itself to step through. tests/horrors.test.ts proves every volley can be escaped.
 */
import { HUNT } from '../data/gaits.ts';
import { pressOf } from '../data/arts.ts';
import { HORRORS, HORROR_KINDS, HORROR_SHEET as SHEET, HORROR_TIMING as TIMING, type HorrorKind } from '../data/horrors.ts';
import type { Renderer } from '../engine/core.ts';
import type { Rng } from '../engine/rng.ts';
import type { FoeRegistryEntry } from './registry.ts';
import { RoadBoss } from './road.ts';
import { chases, footfall, gaitOf, runFrame, tread } from './sprint.ts';
import type { Box, Light, World } from './types.ts';

let sheet: HTMLImageElement | undefined;
let runs: HTMLImageElement | undefined;
/** The baked sheet (scripts/bake-horrors.mjs): the creatures, then their rites. */
export function setHorrorArt(image: HTMLImageElement, running: HTMLImageElement): void {
  runs = running;
  sheet = image;
}

export class Horror extends RoadBoss {
  readonly kind: HorrorKind;
  /** Too tall for a bar over its head: the HUD's great one is its own (Game.frameHorror). */
  protected readonly barHeight = 0;
  private readonly home: number;
  private rage = 0;
  private turn = 0;
  private tell = 0;
  private length = 0;
  /** How many arts have come one upon another. */
  private chained = 0;
  private veiled = false;
  private still = false;
  /** On its way to you, how far it has run (px), and what is left of its rest (s) (T-150). */
  private going = false;
  private ran = 0;
  private owed = 0;

  constructor(kind: HorrorKind, x: number, y: number, rng: Rng) {
    super(x, y, rng, HORRORS[kind].hp, false);
    this.kind = kind;
    this.home = x;
    this.damage = 2;
  }

  /** How many rages it has passed: its song grows with them (T-139). */
  get fury(): number {
    return this.rage;
  }

  /** Awake and not yet dead: the HUD shows its bar and the camera makes room for it. */
  get fighting(): boolean {
    return this.awake && !this.dead;
  }

  hurtbox(): Box | null {
    if (this.dead || this.state === 'veil') return null;
    const { width: w, height: h } = HORRORS[this.kind];
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  private away(w: World): boolean {
    // In the ring a jump from a ledge does not put it to sleep (T-153).
    return !this.loose && (Math.abs(w.player.x + w.player.w / 2 - this.x) > TIMING.leash || Math.abs(w.player.y + w.player.h - this.y) > TIMING.leashY);
  }

  hit(dmg: number, _dir: number, w: World): boolean {
    if (this.dead || this.state === 'veil' || this.away(w)) return false;
    const d = HORRORS[this.kind];
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 0.1;
    if (!this.hp) {
      this.defeat(w, [d.color, '#fff3d6', '#2a1830'], { souls: d.souls, soulsSpan: 12, flaskChance: 1 });
    } else if (!this.awake) this.wake(w);
    return true;
  }

  /** Walks `dx` along the ground: never off a ledge, into a wall or far from where it waits. */
  private creep(dx: number, w: World): boolean {
    const nx = this.x + dx;
    if (!this.loose && Math.abs(nx - this.home) > TIMING.roam && Math.abs(nx - this.home) > Math.abs(this.x - this.home)) return false;
    const ny = tread(w, nx, this.y, (Math.sign(dx) * HORRORS[this.kind].width) / 2);
    if (ny === null) return false;
    this.x = nx;
    this.y = ny;
    return true;
  }

  update(dt: number, w: World): void {
    this.tick(dt);
    this.still = w.reduced;
    if (this.dead) {
      if (this.t >= TIMING.death) this.gone = true;
      return;
    }
    const d = HORRORS[this.kind];
    const aim = w.player.x + w.player.w / 2;
    const dx = aim - this.x;
    if (!w.playerActive || this.away(w)) {
      if (this.state !== 'dormant') this.set('dormant');
      this.awake = false;
      return;
    }
    if (!this.awake) {
      if (Math.abs(dx) <= d.reach) {
        this.facing = dx < 0 ? -1 : 1;
        this.wake(w);
      }
      return;
    }
    const next = d.rage[this.rage];
    if (next !== undefined && this.hp <= this.maxHp * next && this.state !== 'veil') {
      this.rage++;
      this.phase2 = true;
      this.turn = 0;
      this.set('roar2');
      w.sfx('roar');
      w.shake(0.55);
      w.stop(0.12);
      w.shove(this.x, 180);
      w.burst(this.x, this.y - d.height * 0.6, 26, [d.color, '#fff3d6'], 130, 3, 0.9);
      return;
    }
    switch (this.state) {
      case 'tell':
        if (this.t >= this.tell) {
          this.set('cast');
          w.shake(0.16);
        }
        return;
      case 'cast':
        if (this.t >= this.length) {
          const press = pressOf(this.wrath);
          if (++this.chained < press.chain) return this.hunt(0);
          this.chained = 0;
          this.rest = d.rest * TIMING.rageRest ** this.rage * press.rest;
          this.set('recover');
        }
        return;
      case 'veil':
        if (!this.veiled && this.t >= TIMING.veil / 2) {
          // It comes out on your other side, if the ground there will hold it.
          this.veiled = true;
          const far = aim + Math.sign(dx || 1) * d.stand;
          const to = this.loose ? far : Math.max(this.home - TIMING.roam, Math.min(this.home + TIMING.roam, far));
          const way = Math.sign(to - this.x);
          while (Math.abs(to - this.x) > 4 && this.creep(way * 4, w));
          w.burst(this.x, this.y - 40, 18, [d.color, '#1a1024'], 70, 3, 0.8);
        }
        if (this.t < TIMING.veil) return;
        this.facing = dx < 0 ? -1 : 1;
        this.begin(w, aim);
        return;
      case 'recover':
        this.facing = dx < 0 ? -1 : 1;
        // Spent and still for the first of its rest; then it comes for you.
        if (this.t >= this.rest * HUNT.spent) this.hunt(this.rest * (1 - HUNT.spent));
        return;
      case 'hunt': {
        this.facing = dx < 0 ? -1 : 1;
        const g = gaitOf(this.kind)!;
        const vx = this.pursuit?.velocity(this, dx, dt, w);
        if (vx) this.facing = Math.sign(vx);
        const step = (vx === undefined ? g.speed + g.rage * this.rage : Math.abs(vx)) * dt;
        this.going = (vx === undefined ? chases(g, Math.abs(dx), this.going) : !!vx) && this.creep(this.facing * step, w);
        if (this.going) {
          footfall(w, g, this.ran, this.ran + step, this.x, this.y, this.facing);
          this.ran += step;
        }
        if (this.t < this.owed || (this.going && this.t < this.owed + g.time) || !this.arts!.clearFor(this)) return;
        this.going = false;
        this.facing = aim < this.x ? -1 : 1;
        if (d.veil && this.rage && this.turn % 2 === 1) {
          this.veiled = false;
          this.set('veil');
          w.sfx('kindle');
          w.burst(this.x, this.y - 50, 22, [d.color, '#1a1024'], 60, 3, 0.8);
          return;
        }
        this.begin(w, aim);
        return;
      }
      default:
        this.facing = dx < 0 ? -1 : 1;
        if (this.t >= TIMING.roar) this.hunt(0);
    }
  }

  private hunt(owed: number): void {
    this.owed = owed;
    this.going = false;
    this.set('hunt');
  }

  private begin(w: World, aim: number): void {
    this.turn++;
    const { tell, length } = this.arts!.perform(this, w, aim);
    this.tell = tell;
    this.length = length;
    this.set('tell');
    w.sfx('kindle');
  }

  lights(out: Light[]): void {
    if (this.dead) return;
    const h = HORRORS[this.kind].height;
    const on = this.awake && this.state !== 'veil';
    out.push([this.x, this.y - h * 0.6, on ? 78 : 30, on ? (this.state === 'tell' ? 1 : 0.8) : 0.5]);
  }

  private frame(time: number): number {
    const P = SHEET.pose;
    const step = (p: readonly [number, number] | readonly number[], u: number) => p[0] + Math.max(0, Math.min(p[1] - 1, Math.floor(u * p[1])));
    if (this.dead) return step(P.death, this.t / TIMING.death);
    switch (this.state) {
      case 'dormant': return P.dormant[0] + (Math.floor(time * 1.2 + this.phase) % 2);
      case 'tell': return step(P.tell, this.t / this.tell);
      case 'cast': return P.cast[0] + (Math.floor(this.t * 7) % P.cast[1]);
      case 'recover': return P.recover[0];
      case 'hunt': return P.idle[0] + (Math.floor(time * (this.going ? 13 : 7)) % P.idle[1]);
      case 'roar': case 'roar2': return P.roar[0];
      case 'veil': {
        const u = Math.abs(this.t / TIMING.veil - 0.5) * 2;
        return step(P.death, 1 - u);
      }
      default: return P.idle[0] + (Math.floor(time * 7) % P.idle[1]);
    }
  }

  draw(r: Renderer, camX: number, camY: number, time: number): void {
    if (!sheet) return;
    const g = r.ctx;
    const d = HORRORS[this.kind];
    const C = SHEET.boss;
    const f = this.frame(time);
    const X = Math.round(this.x - camX + ((this.state === 'roar' || this.state === 'roar2') && !this.still ? Math.sin(this.t * 70) * 1.4 : 0));
    const Y = Math.round(this.y - camY) + 1;
    g.save();
    g.translate(X, Y);
    g.scale(this.facing, 1);
    if (this.flash > 0) g.globalAlpha = 0.55;
    const gait = gaitOf(this.kind)!;
    if (this.state === 'hunt' && this.going && gait.row >= 0 && runs) g.drawImage(runs, runFrame(gait, this.ran) * C.w, gait.row * C.h, C.w, C.h, -C.x, -C.y, C.w, C.h);
    else g.drawImage(sheet, (f % C.cols) * C.w, (d.row * 2 + Math.floor(f / C.cols)) * C.h, C.w, C.h, -C.x, -C.y, C.w, C.h);
    g.restore();
    // What it gives off, thicker with every rage.
    if (this.awake && !this.dead && this.state !== 'veil') {
      g.fillStyle = d.color;
      const n = 8 + this.rage * 9;
      for (let i = 0; i < n; i++) {
        const u = (time * (0.22 + (i % 5) * 0.05) + i * 0.37) % 1;
        g.globalAlpha = (1 - u) * 0.75;
        g.fillRect(Math.round(X + Math.sin(i * 12.9 + u * 3) * (d.width * 0.7 + (i % 4) * 9)), Math.round(Y - 6 - u * d.height * 0.9), 1, i % 3 ? 1 : 2);
      }
      g.globalAlpha = 1;
    }
  }
}

export const HORROR_FOES: readonly FoeRegistryEntry[] = Object.freeze(
  HORROR_KINDS.map((kind) => Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind }), create: (x, y, ctx) => new Horror(kind, x, y, ctx.rng) })),
);
