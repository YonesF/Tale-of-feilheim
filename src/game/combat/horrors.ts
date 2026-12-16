/**
 * The five horrors of the Far Road (T-138): the bosses past the Hollow Crown, one to a land, each harder than the last.
 *
 * They share one rhythm. A wind-up marks the ground where each strike will land and then never moves the mark; the
 * strikes fall in turn; a rest follows, when the horror closes in and can be punished. What grows eastward is how much
 * of that rhythm is left to the wanderer: shorter wind-ups, shorter rests, longer volleys, more rages, and, for the
 * Choir and the God, the dark itself to step through. tests/horrors.test.ts proves every volley can be escaped.
 */
import { DOOMS, DOOM_KEYS, HORRORS, HORROR_KINDS, HORROR_SHEET as SHEET, HORROR_TIMING as TIMING, type Doom, type HorrorKind } from '../data/horrors.ts';
import type { Renderer } from '../engine/core.ts';
import type { Rng } from '../engine/rng.ts';
import type { FoeRegistryEntry } from './registry.ts';
import { RoadBoss } from './road.ts';
import { overlap, type Box, type Light, type World } from './types.ts';

let sheet: HTMLImageElement | undefined;
/** The baked sheet (scripts/bake-horrors.mjs): the creatures, then their rites. */
export function setHorrorArt(image: HTMLImageElement): void {
  sheet = image;
}

/** One strike of a volley: where its middle stands, when it goes live after the wind-up, and which way it rolls. */
export interface Strike {
  doom: Doom;
  x: number;
  delay: number;
  dir: number;
}

/**
 * A horror's volley: pure, so the tests can walk through every one. `x` is where the horror stands, `aim` where the
 * wanderer stood as it began, `dir` the way from one to the other, `rage` how many rages it has passed.
 */
export function volley(kind: HorrorKind, turn: number, rage: number, x: number, aim: number, dir: number): Strike[] {
  const out: Strike[] = [];
  const at = (doom: Doom, cx: number, delay = 0, way = dir) => out.push({ doom, x: Math.round(cx), delay, dir: way });
  switch (kind) {
    case 'bride':
      if (turn % 3 === 0) {
        at('hands', aim);
        for (const s of [-1, 1]) at('hands', aim + s * 44, 0.3);
        if (rage) at('hands', aim, 0.72);
      } else if (turn % 3 === 1) {
        at('bell', aim);
        at('tide', x + dir * 26, 0.4);
        if (rage) at('tide', x + dir * 26, 1.05);
      } else {
        for (let i = 0; i < 4; i++) at('hands', x + dir * (34 + i * 38), i * 0.17);
        if (rage) at('bell', aim, 0.95);
      }
      break;
    case 'gallows':
      if (turn % 3 === 0) {
        at('noose', aim);
        for (const s of [-1, 1]) at('noose', aim + s * 34, 0.28);
        if (rage) for (const s of [-1, 1]) at('noose', aim + s * 68, 0.56);
        if (rage) at('noose', aim, 0.62);
      } else if (turn % 3 === 1) {
        at('hook', x + dir * 46);
        at('hook', x + dir * 104, 0.2);
        at('blade', aim, 0.72);
        if (rage) at('blade', aim + dir * 54, 1.04);
      } else {
        at('blade', aim);
        at('blade', aim + dir * 56, 0.34);
        if (rage) {
          at('blade', aim - dir * 56, 0.68);
          at('hook', aim, 1.24);
        }
      }
      break;
    case 'choir':
      if (turn % 3 === 0) {
        // Two combs of pipes, the second standing in the gaps of the first.
        for (let i = -2; i <= 2; i++) at('pipe', aim + i * 52);
        for (let i = -2; i < 2; i++) at('pipe', aim + 26 + i * 52, 0.56);
        if (rage) for (let i = -2; i <= 2; i++) at('pipe', aim + i * 52, 1.12);
      } else if (turn % 3 === 1) {
        for (const s of [-1, 1]) at('scream', x + s * 24, 0, s);
        at('pane', aim, 0.62);
        if (rage) for (const s of [-1, 1]) at('scream', x + s * 24, 1, s);
        if (rage > 1) for (const s of [-1, 1]) at('pane', aim + s * 42, 1.34);
      } else {
        for (const s of [-1, 1]) at('pane', aim + s * 84);
        for (const s of [-1, 1]) at('pane', aim + s * 44, 0.28);
        at('pane', aim, 0.56);
        if (rage) for (const s of [-1, 1]) at('pipe', aim + s * 26, 1.02);
      }
      break;
    case 'marrow':
      if (turn % 3 === 0) {
        at('fang', aim);
        at('fang', aim + dir * 60, 0.28);
        if (rage) at('fang', aim - dir * 60, 0.56);
        if (rage > 1) at('bloom', aim, 0.94);
      } else if (turn % 3 === 1) {
        // Threads drawn across the ground from her side to yours: stand between two of them.
        for (let i = -3; i <= 3; i++) at('thread', aim + dir * i * 32, (i + 3) * 0.1);
        if (rage) for (let i = -3; i < 3; i++) at('thread', aim - dir * (i * 32 + 16), 0.98 + (i + 3) * 0.1);
      } else {
        at('bloom', aim);
        for (const s of [-1, 1]) at('bloom', aim + s * 52, 0.32);
        if (rage) {
          at('bloom', aim, 0.72);
          for (const s of [-1, 1]) at('fang', aim + s * 98, 0.72);
        }
      }
      break;
    case 'god': {
      const turns = rage ? 4 : 3;
      if (turn % turns === 0) {
        for (let i = -3; i <= 3; i++) at('corona', aim + i * 48);
        for (let i = -3; i < 3; i++) at('corona', aim + 24 + i * 48, 0.5);
        if (rage) for (let i = -3; i <= 3; i++) at('corona', aim + i * 48, 1);
      } else if (turn % turns === 1) {
        for (const s of [-1, 1]) at('rift', x + s * 30, 0, s);
        at('grasp', aim, 0.6);
        if (rage) at('grasp', aim + dir * 56, 0.94);
        if (rage > 1) for (const s of [-1, 1]) at('rift', x + s * 30, 1.4, s);
      } else if (turn % turns === 2) {
        at('eclipse', aim);
        for (const s of [-1, 1]) at('eclipse', aim + s * 70, 0.38);
        if (rage) at('eclipse', aim, 0.84);
      } else {
        for (const s of [-1, 1]) at('grasp', aim + s * 98);
        for (const s of [-1, 1]) at('grasp', aim + s * 52, 0.26);
        at('grasp', aim, 0.54);
        for (const s of [-1, 1]) at('rift', x + s * 30, 1.1, s);
        if (rage > 1) at('eclipse', aim, 1.5);
      }
      break;
    }
  }
  return out;
}

/** The box of a strike `age` seconds after it went live, standing on `floor`; null when it is not deadly. */
export function strikeBox(s: Strike, age: number, floor: number): Box | null {
  const d = DOOMS[s.doom];
  // The first moment is the drawing's own: what falls has to land before it can hurt.
  if (age < TIMING.land || age >= d.live) return null;
  return { x: s.x + s.dir * d.speed * age - d.w / 2, y: floor - d.h, w: d.w, h: d.h };
}

/** The land's top under a column, near the height it was last seen; platforms overhead do not count. */
function surface(w: World, x: number, y: number): number {
  for (let dy = -64; dy <= 80; dy += 4) if (w.solidAt(x, y + dy) && !w.solidAt(x, y + dy - 4)) return Math.floor((y + dy) / 16) * 16;
  return y;
}

interface Mark extends Strike {
  floor: number;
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
  private marks: Mark[] = [];
  private spent = false;
  private struck = -1;
  private veiled = false;
  private still = false;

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

  attackBox(target?: Box): Box | null {
    if (this.dead || this.state !== 'cast' || this.spent || this.stunT > 0) return null;
    for (const m of this.marks) {
      const box = strikeBox(m, this.t - m.delay, m.floor);
      if (!box || (target && !overlap(box, target))) continue;
      this.damage = DOOMS[m.doom].damage;
      // One blow a volley. The wanderer is thrown clear and may go on dodging.
      if (target) this.spent = true;
      return box;
    }
    return null;
  }

  private away(w: World): boolean {
    return (!this.loose && Math.abs(w.player.x + w.player.w / 2 - this.x) > TIMING.leash) || Math.abs(w.player.y + w.player.h - this.y) > TIMING.leashY;
  }

  hit(dmg: number, _dir: number, w: World): boolean {
    if (this.dead || this.state === 'veil' || this.away(w)) return false;
    const d = HORRORS[this.kind];
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 0.1;
    if (!this.hp) {
      this.marks = [];
      this.defeat(w, [d.color, '#fff3d6', '#2a1830'], { souls: d.souls, soulsSpan: 12, flaskChance: 1 });
    } else if (!this.awake) this.wake(w);
    return true;
  }

  /** Walks `dx` along the ground: never off a ledge, into a wall or far from where it waits. */
  private creep(dx: number, w: World): boolean {
    const nx = this.x + dx;
    if (Math.abs(nx - this.home) > TIMING.roam && Math.abs(nx - this.home) > Math.abs(this.x - this.home)) return false;
    const ny = surface(w, nx, this.y);
    if (Math.abs(ny - this.y) > 34 || !w.groundAt(nx, ny + 3) || w.solidAt(nx, ny - 24)) return false;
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
      this.marks = [];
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
      this.marks = [];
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
          this.spent = false;
          this.struck = -1;
        }
        return;
      case 'cast': {
        for (const m of this.marks) if (DOOMS[m.doom].speed && this.t > m.delay) m.floor = surface(w, m.x + m.dir * DOOMS[m.doom].speed * (this.t - m.delay), m.floor);
        // Each beat of the volley lands with its own weight.
        const due = this.marks.filter((m) => this.t >= m.delay && m.delay > this.struck);
        if (due.length) {
          this.struck = Math.max(...due.map((m) => m.delay));
          const heavy = due.some((m) => DOOMS[m.doom].h > 50);
          w.sfx(this.kind === 'gallows' ? 'blade' : this.kind === 'marrow' ? 'bones' : this.kind === 'bride' && heavy ? 'toll' : 'flare');
          w.shake(heavy ? 0.26 : 0.16);
        }
        if (this.t >= this.length) {
          this.marks = [];
          this.rest = d.rest * TIMING.rageRest ** this.rage;
          this.set('recover');
        }
        return;
      }
      case 'veil':
        if (!this.veiled && this.t >= TIMING.veil / 2) {
          // It comes out on your other side, if the ground there will hold it.
          this.veiled = true;
          const to = Math.max(this.home - TIMING.roam, Math.min(this.home + TIMING.roam, aim + Math.sign(dx || 1) * d.stand));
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
        // Spent for the first third of its rest, then it comes on again.
        if (this.t > this.rest * 0.35 && Math.abs(dx) > d.stand) this.creep(this.facing * d.glide * (1 + this.rage * 0.2) * dt, w);
        if (this.t < this.rest) return;
        if (d.veil && this.rage && this.turn % 2 === 1) {
          this.veiled = false;
          this.set('veil');
          w.sfx('kindle');
          w.burst(this.x, this.y - 50, 22, [d.color, '#1a1024'], 60, 3, 0.8);
          return;
        }
        this.begin(w, aim);
        return;
      default:
        this.facing = dx < 0 ? -1 : 1;
        if (this.t >= TIMING.roar) this.begin(w, aim);
    }
  }

  private begin(w: World, aim: number): void {
    const d = HORRORS[this.kind];
    this.tell = d.tell * TIMING.rageTell ** this.rage;
    this.marks = volley(this.kind, this.turn++, this.rage, this.x, aim, this.facing).map((s) => ({ ...s, floor: surface(w, s.x, this.y) }));
    this.length = Math.max(...this.marks.map((m) => m.delay + DOOMS[m.doom].live)) + TIMING.fade * 0.5;
    this.set('tell');
    w.sfx('kindle');
  }

  lights(out: Light[]): void {
    if (this.dead) return;
    const h = HORRORS[this.kind].height;
    const on = this.awake && this.state !== 'veil';
    out.push([this.x, this.y - h * 0.6, on ? 78 : 30, on ? (this.state === 'tell' ? 1 : 0.8) : 0.5]);
    if (this.state === 'cast') for (const m of this.marks) {
      const age = this.t - m.delay, d = DOOMS[m.doom];
      if (age >= 0 && age < d.live) out.push([m.x + m.dir * d.speed * age, m.floor - Math.min(40, d.h / 2), 44, 0.8]);
    }
  }

  private frame(time: number): number {
    const P = SHEET.pose;
    const step = (p: readonly [number, number] | readonly number[], u: number) => p[0] + Math.max(0, Math.min(p[1] - 1, Math.floor(u * p[1])));
    if (this.dead) return step(P.death, this.t / TIMING.death);
    switch (this.state) {
      case 'dormant': return P.dormant[0] + (Math.floor(time * 1.2 + this.phase) % 2);
      case 'tell': return step(P.tell, this.t / this.tell);
      case 'cast': return step(P.cast, (this.t - Math.max(0, this.struck)) / 0.34);
      case 'recover': return this.t < this.rest * 0.4 ? P.recover[0] : P.idle[0] + (Math.floor(time * 7) % P.idle[1]);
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
    g.drawImage(sheet, (f % C.cols) * C.w, (d.row * 2 + Math.floor(f / C.cols)) * C.h, C.w, C.h, -C.x, -C.y, C.w, C.h);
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
    if (this.stunT > 0) return;
    const S = SHEET.doom;
    const top = HORROR_KINDS.length * 2 * C.h;
    for (const m of this.marks) {
      const age = this.t - (this.state === 'tell' ? this.tell : 0) - m.delay;
      const D = DOOMS[m.doom];
      if (age < -this.tell || age >= D.live + TIMING.fade) continue;
      let k: number;
      if (age < 0) k = Math.min(S.tell - 1, Math.floor((1 + age / this.tell) * S.tell));
      else if (D.speed) k = S.tell + (age < D.live ? Math.floor(age * 20) % 9 : 9 + Math.min(4, Math.floor(((age - D.live) / TIMING.fade) * 5)));
      else k = S.tell + Math.min(S.strike - 1, Math.floor((age / (D.live + TIMING.fade)) * S.strike));
      g.save();
      g.translate(Math.round(m.x + m.dir * D.speed * Math.max(0, age) - camX), Math.round(m.floor - camY));
      g.scale(D.speed || m.doom === 'hook' ? m.dir : 1, 1);
      g.drawImage(sheet, k * S.w, top + DOOM_KEYS.indexOf(m.doom) * S.h, S.w, S.h, -S.x, -S.y, S.w, S.h);
      g.restore();
    }
  }
}

export const HORROR_FOES: readonly FoeRegistryEntry[] = Object.freeze(
  HORROR_KINDS.map((kind) => Object.freeze<FoeRegistryEntry>({ def: Object.freeze({ kind }), create: (x, y, ctx) => new Horror(kind, x, y, ctx.rng) })),
);
