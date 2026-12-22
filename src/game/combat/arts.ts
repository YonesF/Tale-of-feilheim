/**
 * The engine of the bosses' arts (T-151). An art is a pure list of shots, made the moment it begins; where a shot is
 * depends on its age alone. So what is warned of is what comes, a test can walk through every art, and online each game
 * works out the same shots from one short message.
 *
 * Only `chase` looks at the wanderer as it flies, and in each game it hunts that game's own.
 */
import { ART_RULES, SILK, pressOf, type Ail } from '../data/arts.ts';
import type { Sfx } from '../../scripts/sound.ts';
import type { Foe } from './foes.ts';
import { overlap, type Box, type World } from './types.ts';

/**
 * How a shot moves; a = its age:
 *  bolt   x + vx·a + ax·a²/2, y + vy·a + ay·a²/2, with a wave `c` high and `b` quick; `wall` 1 turns back at the walls
 *  lob    an arc `c` high from (x, y) to (vx, its floor) in `b` s, then it lies there `stay` s as `land`, w2 × h2
 *  hop    along the ground in bounces `c` high and `b` long, turned by walls
 *  ric    thrown off walls, floor and a ceiling `c` over the floor
 *  spin   round (x, y) at a radius b + c·a, from angle p, turning w a second
 *  hang   waits where it is for `b` s, then goes
 *  pend   swings on a rope `c` long from (x, y), `p` wide, `b` quick, beginning at `w`
 *  sweep  a beam `c` long from (x, y), from angle p, turning w a second
 *  link   a line from (x, y) to (vx, vy)
 *  hook   a line from (x, y) at angle p, out to `c` and back
 *  wall   a front moving at vx, `sh` high, with an opening from `b` up to `c` over the floor
 *  pool   lies at (x, y)
 *  field  drags you toward x at vx px/s while it lasts (away if below 0)
 *  gaze   strikes whoever looks at it
 *  chase  hunts at `b` px/s, turning `c` a second
 *  bane   a boss's own attack (T-165): where it hurts at each age is written in its own module (combat/banes/)
 */
export type Motion = 'bolt' | 'lob' | 'hop' | 'ric' | 'spin' | 'hang' | 'pend' | 'sweep' | 'link' | 'hook' | 'wall' | 'pool' | 'field' | 'gaze' | 'chase' | 'bane';

export interface Shot {
  art: string;
  m: Motion;
  /** The warning before it is live (s); the art's own is added to it. */
  wait: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ax: number;
  ay: number;
  b: number;
  c: number;
  p: number;
  w: number;
  /** Its own size (px), and what it leaves behind: how long (s), how big. */
  sw: number;
  sh: number;
  stay: number;
  w2: number;
  h2: number;
  land: string;
  wall: number;
  dmg: number;
  ail: Ail | '';
  /** Dragged toward whoever threw it when it catches you (px/s). */
  pull: number;
  fl: number;
  l: number;
  r: number;
  age: number;
  /** A bane's own numbers (T-165): whatever its module fixed when it began. */
  q?: number[];
}

/**
 * A bane's shape (T-165): where it hurts at an age (never before 0), whether it is spent on whom it strikes, and when
 * it stops wounding if that is before its life ends (what is left after is only to be looked at).
 */
export interface BaneHooks {
  hurt(s: Shot, a: number): readonly Box[];
  spent?: boolean;
  until?(s: Shot): number;
}
const BANES = new Map<string, BaneHooks>();
/** Registered by combat/banes/index.ts, so this engine needs no list of them. */
export function useBane(id: string, hooks: BaneHooks): void {
  BANES.set(id, hooks);
}
export const baneHooks = (id: string): BaneHooks | undefined => BANES.get(id);
/**
 * Where a bane's touch comes from: the middle of the part of it that touches you, so knock-back throws you away from it and a
 * raised guard reads it from the right side (its shot's own x is only an anchor, often on your other side).
 */
function baneFrom(s: Shot, me: Box, at: number): number {
  const h = BANES.get(s.art)?.hurt(s, s.age).find((b) => overlap(b, me));
  return h ? h.x + h.w / 2 : at;
}

/** What an art is made from: where its boss stands and faces, whom it aims at, and the ground between two walls. */
export interface Cast {
  x: number;
  y: number;
  /** Half of its height up: where most things leave it. */
  mid: number;
  h: number;
  dir: 1 | -1;
  aim: number;
  l: number;
  r: number;
  /** 0, 1 or 2: how hurt it is. */
  rage: number;
  seed: number;
  floor(x: number): number;
}
export interface Art {
  name: string;
  tell: number;
  make(c: Cast): Shot[];
  /** Its boss's bane (T-165): the one attack no other boss has. */
  bane?: boolean;
}
export interface Kit {
  color: string;
  /** What its arts sound like as they are let go. */
  voice: Sfx;
  h: number;
  arts: readonly Art[];
}

export const shot = (art: string, m: Motion, o: Partial<Shot> = {}): Shot => ({
  art, m, wait: 0, life: 2, x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, b: 0, c: 0, p: 0, w: 0, sw: 10, sh: 10, stay: 0, w2: 0, h2: 0, land: '',
  wall: 0, dmg: 1, ail: '', pull: 0, fl: 0, l: 0, r: 0, age: 0, ...o,
});

/** Back and forth between two walls. */
const fold = (v: number, lo: number, hi: number): number => {
  const span = Math.max(1, hi - lo);
  const k = (((v - lo) % (2 * span)) + 2 * span) % (2 * span);
  return lo + (k > span ? 2 * span - k : k);
};

/** Where a shot is at its age, as its middle. Only for those that are in one place. */
export function place(s: Shot, a = s.age): [x: number, y: number] {
  switch (s.m) {
    case 'bolt': {
      const x = s.x + s.vx * a + (s.ax * a * a) / 2;
      return [s.wall ? fold(x, s.l + s.sw / 2, s.r - s.sw / 2) : x, s.y + s.vy * a + (s.ay * a * a) / 2 + (s.c ? Math.sin(a * s.b + s.p) * s.c : 0)];
    }
    case 'lob': {
      const k = Math.min(1, a / s.b);
      return [s.x + (s.vx - s.x) * k, s.y + (s.fl - s.sh / 2 - s.y) * k - Math.sin(k * Math.PI) * s.c];
    }
    case 'hop':
      return [fold(s.x + s.vx * a, s.l + s.sw / 2, s.r - s.sw / 2), s.fl - s.sh / 2 - (s.c ? Math.abs(Math.sin((a / s.b) * Math.PI)) * s.c : 0)];
    case 'ric':
      return [fold(s.x + s.vx * a, s.l + s.sw / 2, s.r - s.sw / 2), fold(s.y + s.vy * a, s.fl - s.c, s.fl - s.sh / 2)];
    case 'spin': {
      const q = s.b + s.c * a;
      const t = s.p + s.w * a;
      return [s.x + Math.cos(t) * q, s.y + Math.sin(t) * q];
    }
    case 'hang': {
      const t = Math.max(0, a - s.b);
      return [s.x + s.vx * t, s.y + s.vy * t];
    }
    case 'pend': {
      const t = Math.PI / 2 + s.p * Math.cos(a * s.b + s.w);
      return [s.x + Math.cos(t) * s.c, s.y + Math.sin(t) * s.c];
    }
    case 'wall':
      return [s.x + s.vx * a, s.fl];
    default:
      return [s.x, s.y];
  }
}

/** The line of a beam, a link or a hook at its age: from, to. */
export function line(s: Shot, a = s.age): [x0: number, y0: number, x1: number, y1: number] {
  if (s.m === 'link') return [s.x, s.y, s.vx, s.vy];
  const len = s.m === 'hook' ? s.c * Math.sin(Math.max(0, Math.min(1, a / s.life)) * Math.PI) : s.c;
  const t = s.p + (s.m === 'sweep' ? s.w * a : 0);
  return [s.x, s.y, s.x + Math.cos(t) * len, s.y + Math.sin(t) * len];
}

/** Whether a live shot touches `me`. What is drawn is a pixel or two larger than what hurts. */
export function meets(s: Shot, me: Box, facing = 0): boolean {
  const a = s.age;
  if (a < 0 || a >= s.life) return false;
  switch (s.m) {
    case 'bane':
      return Boolean(BANES.get(s.art)?.hurt(s, a).some((h) => overlap(h, me)));
    case 'field':
      return true;
    case 'gaze':
      return Math.sign(s.x - me.x - me.w / 2) === Math.sign(facing);
    case 'wall': {
      const [x] = place(s);
      if (me.x > x + s.sw / 2 || me.x + me.w < x - s.sw / 2) return false;
      const feet = s.fl - me.y - me.h;
      const head = s.fl - me.y;
      return feet < s.sh && !(feet >= s.b - 1 && head <= s.c + 1);
    }
    case 'sweep':
    case 'link':
    case 'hook': {
      const [x0, y0, x1, y1] = line(s);
      // A hook wounds with its end alone.
      const from = s.m === 'hook' ? 0.86 : 0;
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
      const q = s.sw / 2;
      for (let i = Math.ceil(n * from); i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        const y = y0 + ((y1 - y0) * i) / n;
        if (y <= s.fl && x > me.x - q && x < me.x + me.w + q && y > me.y - q && y < me.y + me.h + q) return true;
      }
      return false;
    }
    case 'pool':
      return overlap({ x: s.x - s.sw / 2, y: s.y - s.sh, w: s.sw, h: s.sh }, me);
    case 'lob':
      if (a >= s.b) return s.stay > 0 && overlap({ x: s.vx - s.w2 / 2, y: s.fl - s.h2, w: s.w2, h: s.h2 }, me);
  }
  const [x, y] = place(s);
  return overlap({ x: x - s.sw / 2, y: y - s.sh / 2, w: s.sw, h: s.sh }, me);
}

/** What touched you: hearts, what it does besides, where from, and which way it drags. */
export interface Touch { dmg: number; ail: Ail | ''; pull: number; from: number; drag: number }

/** The word every game in a room is told: whose art, which, and what it was made from. */
export type ArtCall = [kind: string, art: number, x: number, y: number, dir: number, aim: number, l: number, r: number, rage: number, seed: number, tell: number];

/** What flies is spent on whom it strikes; a beam, a swing or a pool is not. */
const SPENT: ReadonlySet<Motion> = new Set<Motion>(['bolt', 'hop', 'ric', 'hang', 'chase', 'spin']);

/** One boss's arts in flight. Not a plain record, so it is never sent with the foe itself (net/pack.ts). */
/**
 * A kit's arts shuffled, to be taken from the end: every art once before any comes again. In the first of a fight its
 * bane (T-165) is among the first ART_RULES.baneBy taken, so a short fight shows it too.
 */
export function dealArts(arts: readonly Art[], next: () => number, first: boolean): number[] {
  const bag = arts.map((_, i) => i);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  const early = bag.length - Math.min(ART_RULES.baneBy, bag.length);
  const at = first && ART_RULES.baneBy ? bag.findIndex((i) => arts[i]!.bane) : -1;
  if (at >= 0 && at < early) [bag[at], bag[early]] = [bag[early]!, bag[at]!];
  return bag;
}

export class Arsenal {
  readonly kit: Kit;
  shots: Shot[] = [];

  /** Test the soles against live strands, independently of damage immunity and timed ailments. */
  inSilk(body: Box): boolean {
    const feet = body.y + body.h;
    return this.shots.some(s => s.land === 'webnet' && s.age >= s.b + SILK.spread && s.age < s.life - SILK.tear &&
      feet > s.fl - s.h2 && feet <= s.fl + 1 &&
      body.x < s.vx + s.w2 / 2 && body.x + body.w > s.vx - s.w2 / 2);
  }
  /** Until it next throws one while doing something else (s). */
  private next = 1.2;
  private bag: number[] = [];
  private dealt = false;

  constructor(kit: Kit) {
    this.kit = kit;
  }

  /** Every art once, in an order that changes, before any comes again. */
  private draw(w: World): number {
    if (!this.bag.length) {
      this.bag = dealArts(this.kit.arts, () => w.rng.next(), !this.dealt);
      this.dealt = true;
    }
    return this.bag.pop()!;
  }

  /** Begins an art: shows it at once, live after its warning. Returns the warning, and how long it goes on throwing (s). */
  perform(f: Foe, w: World, aim: number, art = this.draw(w)): { tell: number; length: number } {
    const press = pressOf(f.wrath);
    const a = this.kit.arts[art]!;
    const tell = Math.max(ART_RULES.leastTell, a.tell * press.tell);
    const rage = f.hp <= f.maxHp * ART_RULES.rage[1]! ? 2 : f.hp <= f.maxHp * ART_RULES.rage[0]! ? 1 : 0;
    const [l, r] = bounds(w, f.x, f.y);
    const call: ArtCall = [f.kind, art, Math.round(f.x), Math.round(f.y), aim < f.x ? -1 : 1, Math.round(aim), l, r, rage, Math.floor(w.rng.next() * 1e6), Math.round(tell * 1000) / 1000];
    w.art?.(call);
    const made = this.open(call, floorOf(w, f.y));
    return { tell, length: Math.min(2.2, Math.max(0.35, ...made.map((s) => s.wait - tell))) };
  }

  /** The same in every game. */
  open(call: ArtCall, floor: (x: number) => number): Shot[] {
    const [, art, x, y, dir, aim, l, r, rage, seed, tell] = call;
    const a = this.kit.arts[art];
    if (!a) return [];
    const made = a.make({ x, y, mid: y - this.kit.h * 0.55, h: this.kit.h, dir: dir < 0 ? -1 : 1, aim, l, r, rage, seed, floor });
    for (const s of made) {
      s.wait += tell;
      s.age = -s.wait;
      s.l ||= l;
      s.r ||= r;
      s.fl ||= floor(s.m === 'lob' ? s.vx : s.x);
      if (s.m === 'lob') s.life = s.b + s.stay;
    }
    this.shots.push(...made);
    if (this.shots.length > ART_RULES.most) this.shots.splice(0, this.shots.length - ART_RULES.most);
    return made;
  }

  /** Until the last thing in the air that wounds is gone (s). */
  get left(): number {
    let t = 0;
    for (const s of this.shots) if (s.dmg) t = Math.max(t, (s.m === 'bane' ? BANES.get(s.art)?.until?.(s) ?? s.life : s.life) - s.age);
    return t;
  }
  /** Whether the next may begin: many at once would leave no way through, however good you are. */
  clearFor(f: Foe): boolean {
    return this.left <= (pressOf(f.wrath)).overlap;
  }

  /** Keeper: arts over and above what its body does. `own`: its body has blows of its own, and these are its only arts. */
  conduct(f: Foe, dt: number, w: World, own: boolean): void {
    const press = pressOf(f.wrath);
    const gap = own ? press.own : press.gap;
    if (!gap || !w.playerActive || (this.next -= dt) > 0 || !this.clearFor(f)) return;
    this.next = gap * (f.hp < f.maxHp / 3 ? 0.8 : 1);
    this.perform(f, w, w.player.x + w.player.w / 2);
  }

  /** Every game: they fly. (px, py): the middle of this game's wanderer. */
  step(dt: number, px: number, py: number): void {
    if (!this.shots.length) return;
    for (const s of this.shots) {
      s.age += dt;
      if ((s.m === 'bolt' || s.m === 'hang') && s.age > 0) {
        // Out through a wall, or into the ground: it is over.
        const [x, y] = place(s);
        if (x < s.l - 30 || x > s.r + 30 || y > s.fl + 14) s.age = s.life;
        continue;
      }
      if (s.m !== 'chase' || s.age < 0) continue;
      const now = Math.atan2(s.vy, s.vx || 0.001);
      const off = Math.atan2(py - s.y, px - s.x) - now;
      const turn = Math.atan2(Math.sin(off), Math.cos(off));
      const t = now + Math.max(-s.c * dt, Math.min(s.c * dt, turn));
      s.vx = Math.cos(t) * s.b;
      s.vy = Math.sin(t) * s.b;
      s.x += s.vx * dt;
      s.y = Math.min(s.fl - s.sh / 2, s.y + s.vy * dt);
    }
    this.shots = this.shots.filter((s) => s.age < s.life);
  }

  /** What of it touches the wanderer, the worst first. `at`: where its boss stands. */
  touch(me: Box, facing: number, at: number, harmless = false): Touch[] {
    const out: Touch[] = [];
    for (const s of this.shots) {
      if (s.land === 'webnet' || !meets(s, me, facing)) continue;
      if (harmless && s.m !== 'field') continue;
      const from = s.m === 'bane' ? baneFrom(s, me, at) : s.m === 'field' || s.m === 'pool' ? s.x : at;
      out.push({ dmg: s.dmg, ail: s.ail, pull: s.pull, from, drag: s.m === 'field' ? s.vx : 0 });
      if (s.dmg && (SPENT.has(s.m) || (s.m === 'bane' && BANES.get(s.art)?.spent))) s.age = s.life;
    }
    return out.sort((a, b) => b.dmg - a.dmg);
  }

  clear(): void {
    this.shots = [];
  }
}

/** The walls on either side, or as far as an art may reach. */
function bounds(w: World, x: number, y: number): [number, number] {
  let l = x;
  let r = x;
  while (l > x - ART_RULES.reach * 2 && !w.solidAt(l - 4, y - 26)) l -= 4;
  while (r < x + ART_RULES.reach * 2 && !w.solidAt(r + 4, y - 26)) r += 4;
  return [Math.round(l), Math.round(r)];
}

/** The floor under x for something whose feet are at y. */
export const floorOf = (w: World, y: number) => (x: number): number => {
  for (let dy = -48; dy <= 64; dy += 4) if (w.solidAt(x, y + dy) && !w.solidAt(x, y + dy - 4)) return Math.floor((y + dy) / 16) * 16;
  return y;
};
