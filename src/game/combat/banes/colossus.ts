/**
 * The Bone Colossus's bane (T-165): The spine goes swimming. Its soul-fire runs down into the Bonefields and strings the
 * buried vertebrae of its dead herd into one long raw spine, which breaches and dives through the sand in great arches
 * fixed at the cast, rib stubs paddling like a centipede's legs. The arches never move; the body flows through them.
 * Stand in a dive gap (the body is under the sand there) or under a high crown (it passes well over your head) until
 * the tail has gone under.
 *
 * One shot: the whole train. Its path (arches over the sand, dips under it between them) is laid out at the cast and
 * every bone follows it, a fixed distance behind the skull. A bone hurts only while it is over the sand.
 */
import type { Box } from '../types.ts';
import type { Shot } from '../arts.ts';
import { about, frameAt, part, ramp, roll, type Bane, type Glyph } from '../bane.ts';

// ── Tuning knobs ──
/** Its warning before the ring's press scales it (s). */
const TELL = 1;
/**
 * How many arches, by rage (0, 1, 2). They alternate high and low; the one nearest the aim is always low (the second,
 * unless a wall pushed the layout).
 */
const ARCHES = [3, 3, 4] as const;
/** Each arch's span over the sand, and the dive gap between two arches, where the body runs under the sand (px). */
const SPAN = 56;
const GAP = 32;
/** The crown of a high arch and of a low one, over the sand (the path of the bones' middles, px). */
const HIGH = 40;
const LOW = 18;
/** How deep the path runs under the sand in a gap (px): only timing; nothing there is seen or hurts. */
const DEEP = 12;
/** The first arch begins this far behind the aim (px), so that the second (low) arch is centred on it. */
const LEAD = 116;
/** The whole layout keeps this far off either wall (px). */
const EDGE = 6;
/** How many bones in the train, the skull first, by rage. */
const SEGS = [9, 10, 11] as const;
/** The bones follow each other this far apart along the path (px). */
const STEP = 12;
/** How fast the skull runs along the path, by rage (px/s). */
const SPEED = [280, 290, 320] as const;
/** What a bone and the skull hurt in: a square about its middle (px), cut off at the sand. */
const BONE = 10;
const SKULL = 12;
/** A bone hurts only while its middle is at least this high over the sand (px). */
const SHOW = 2;
/** A bone is drawn once its middle is this high (px): lower, it would show under the sand. */
const DRAWN = 0;
/** What is left (craters, loose vertebrae) lingers this long after an arch's tail has gone under, and never hurts (s). */
const STAY = 2.4;
/** The spray where the skull breaches or dives (s, the sprite's 6 frames at 16 fps). */
const SPLASH = 0.375;
/** The warning's sprites burn hot from this share of it on. */
const HOT = 0.62;
/** Spent vertebrae left lying on the crater rims once the whole spine has gone under, by rage. */
const LOOSE = [2, 2, 3] as const;
/** A crater holds whole this long after its arch's tail has gone under, then the sand eats it in three steps (s). */
const HOLD = 1.6;
/** The warning's arches show this faint at first and this strong at the end: the cord marks, the body is not there yet. */
const TELL_ALPHA = [0.45, 0.7] as const;
/** Ichor drips off the bones riding high (middle at least DRIP_H over the sand): how many, how often each falls (s). */
const DRIPS = 3;
const DRIP_EVERY = 0.36;
const DRIP_H = 10;
/** How fast a drip falls (px/s²). */
const DRIP_G = 420;

// The animations' frames (scripts/banes/colossus.mjs).
/** Angles a bone or the skull is baked at (radians, + dives), two frames each: paddle or jaw. */
const ANGLES = [-60, -40, -20, 0, 20, 40, 60].map((d) => (d * Math.PI) / 180);
/** Arch frames: 0..2 its warning flowing, 3..5 the same burning hot, 6..7 live (the pits open, the line still marking it). */
const WARM = 0;
const BURN = 3;
const LIVE = 6;

/** q: [arches, dir, first hole x, bones, speed, seed, rage, parity (0: arch 0 high), floor under each arch...] */
const K = (s: Shot): number => s.q![0]!;
const DIR = (s: Shot): number => s.q![1]!;
const N = (s: Shot): number => s.q![3]!;
const V = (s: Shot): number => s.q![4]!;
/** Whether arch j runs high: they alternate, the parity fixed at the cast so the one nearest the aim is low. */
const HIGHJ = (s: Shot, j: number): boolean => (j + s.q![7]!) % 2 === 0;
/** The sand's y under arch j. */
const FL = (s: Shot, j: number): number => s.q![8 + j]!;

/** The path, sampled a pixel apart: x, height over the sand (below 0 under it), the sand's y, and the length so far. */
interface Path {
  x: number[];
  h: number[];
  fl: number[];
  cum: number[];
  /** Its whole length (px). */
  len: number;
  /** Where along it each arch begins and ends (px). */
  from: number[];
  to: number[];
}
const PATHS = new WeakMap<number[], Path>();

function pathOf(s: Shot): Path {
  const q = s.q!;
  const had = PATHS.get(q);
  if (had) return had;
  const k = K(s), dir = DIR(s), x0 = q[2]!;
  const fl = (j: number): number => FL(s, Math.max(0, Math.min(k - 1, j)));
  const p: Path = { x: [], h: [], fl: [], cum: [], len: 0, from: [], to: [] };
  const put = (x: number, h: number, f: number): void => {
    const n = p.x.length;
    const d = n ? Math.hypot(x - p.x[n - 1]!, f - h - (p.fl[n - 1]! - p.h[n - 1]!)) : 0;
    p.x.push(x);
    p.h.push(h);
    p.fl.push(f);
    p.cum.push(n ? p.cum[n - 1]! + d : 0);
  };
  for (let j = 0; j < k; j++) {
    const a0 = x0 + dir * j * (SPAN + GAP);
    const top = HIGHJ(s, j) ? HIGH : LOW;
    p.from.push(p.x.length ? p.cum[p.cum.length - 1]! : 0);
    for (let i = p.x.length ? 1 : 0; i <= SPAN; i++) {
      const u = i / SPAN;
      put(a0 + dir * i, top * 4 * u * (1 - u), fl(j));
    }
    p.to.push(p.cum[p.cum.length - 1]!);
    if (j < k - 1)
      for (let i = 1; i <= GAP; i++) {
        const u = i / GAP;
        put(a0 + dir * (SPAN + i), -DEEP * Math.sin(Math.PI * u), fl(j) + (fl(j + 1) - fl(j)) * u);
      }
  }
  p.len = p.cum[p.cum.length - 1]!;
  PATHS.set(q, p);
  return p;
}

/** Where along the path a length d falls: [x, height over the sand, the sand's y, the slope as an angle (+ dives)]. */
function at(p: Path, d: number): [number, number, number, number] {
  let lo = 0, hi = p.cum.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (p.cum[m]! <= d) lo = m;
    else hi = m;
  }
  const u = Math.max(0, Math.min(1, (d - p.cum[lo]!) / Math.max(1e-6, p.cum[hi]! - p.cum[lo]!)));
  const x = p.x[lo]! + (p.x[hi]! - p.x[lo]!) * u;
  const h = p.h[lo]! + (p.h[hi]! - p.h[lo]!) * u;
  const f = p.fl[lo]! + (p.fl[hi]! - p.fl[lo]!) * u;
  const a = Math.max(0, lo - 2), b = Math.min(p.x.length - 1, hi + 2);
  const ang = Math.atan2(p.h[a]! - p.h[b]!, Math.abs(p.x[b]! - p.x[a]!));
  return [x, h, f, ang];
}

/** When the tail has gone under at the end of arch j (s after its warning). */
const gone = (s: Shot, p: Path, j: number): number => (p.to[j]! + STEP * (N(s) - 1)) / V(s);
/** When the last bone is under the sand for good. */
const over = (s: Shot): number => gone(s, pathOf(s), K(s) - 1);

/** Each arch's middle and the hole at either end: [middle x, high?, the sand's y]. */
function arches(s: Shot): [number, boolean, number][] {
  const out: [number, boolean, number][] = [];
  for (let j = 0; j < K(s); j++) out.push([s.q![2]! + DIR(s) * (j * (SPAN + GAP) + SPAN / 2), HIGHJ(s, j), FL(s, j)]);
  return out;
}

export const bane: Bane = {
  id: 'bane.colossus',
  kind: 'colossus',
  name: 'The spine goes swimming',
  tell: TELL,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    let k: number = ARCHES[rage]!;
    // A narrow room takes fewer arches.
    while (k > 2 && SPAN * k + GAP * (k - 1) > c.r - c.l - 2 * EDGE) k--;
    const W = SPAN * k + GAP * (k - 1);
    let x0 = c.aim - c.dir * LEAD;
    const lo = Math.min(x0, x0 + c.dir * W), hi = Math.max(x0, x0 + c.dir * W);
    if (lo < c.l + EDGE) x0 += c.l + EDGE - lo;
    else if (hi > c.r - EDGE) x0 -= hi - (c.r - EDGE);
    const floors: number[] = [];
    // Clamped, the layout may have slid under the wanderer by any amount: the arch nearest the aim is made the low one.
    let near = 0;
    for (let j = 0; j < k; j++) {
      const x = x0 + c.dir * (j * (SPAN + GAP) + SPAN / 2);
      floors.push(c.floor(x));
      if (Math.abs(x - c.aim) < Math.abs(x0 + c.dir * (near * (SPAN + GAP) + SPAN / 2) - c.aim)) near = j;
    }
    const mid = x0 + (c.dir * W) / 2;
    const q = [k, c.dir, x0, SEGS[rage]!, SPEED[rage]!, c.seed % 100000, rage, (near + 1) % 2, ...floors];
    const s = part(bane, { x: mid, y: c.floor(mid), life: 1, q });
    s.life = over(s) + STAY;
    return [s];
  },
  hurt: (s, a) => {
    const p = pathOf(s);
    const head = V(s) * a;
    const out: Box[] = [];
    for (let i = 0; i < N(s); i++) {
      const d = head - STEP * i;
      if (d < 0 || d > p.len) continue;
      const [x, h, f] = at(p, d);
      if (h < SHOW) continue;
      const w = i ? BONE : SKULL;
      const b = about(x, f - h, w, w);
      b.h = Math.min(b.h, f - b.y);
      out.push(b);
    }
    return out;
  },
  until: (s) => over(s),
  look: (s, a, t) => {
    const p = pathOf(s);
    const dir = DIR(s);
    const flip = dir < 0;
    const back: Glyph[] = [];
    const mid: Glyph[] = [];
    const train: Glyph[] = [];
    const spray: Glyph[] = [];
    const list = arches(s);
    const tick = Math.floor(t * 8) % 3;
    // The arches: the warning flowing along each in ghost vertebrae, burning hot as it runs out; while live, each still
    // marked (dimmer, its pits gaping) until its tail has gone under; then a pair of craters, closing.
    if (a < 0) {
      const k = 1 + a / s.wait;
      const alpha = TELL_ALPHA[0] + (TELL_ALPHA[1] - TELL_ALPHA[0]) * ramp(k, 0, 0.35);
      for (const [x, high, f] of list) back.push({ anim: high ? 'colossus.arch-hi' : 'colossus.arch-lo', f: (k < HOT ? WARM : BURN) + tick, x, y: f, flip, alpha });
      // Bumps run under the sand in each gap, the way the body will go.
      for (let j = 0; j < list.length - 1; j++) {
        const x = s.q![2]! + dir * (j * (SPAN + GAP) + SPAN + GAP / 2);
        mid.push({ anim: 'colossus.ripple', f: Math.floor(t * 6) % 2, x, y: (list[j]![2] + list[j + 1]![2]) / 2, flip, alpha: 0.5 + 0.5 * ramp(k, 0.15, 0.6) });
      }
      return [...back, ...mid];
    }
    const head = V(s) * a;
    list.forEach(([x, high, f], j) => {
      const end = gone(s, p, j);
      if (a < end) back.push({ anim: high ? 'colossus.arch-hi' : 'colossus.arch-lo', f: LIVE + (Math.floor(t * 6) % 2), x, y: f, flip });
      else if (a - end < STAY) {
        const e = a - end;
        const fr = e < 0.5 ? 0 : e < HOLD ? 1 : Math.min(4, 2 + Math.floor(((e - HOLD) / (STAY - HOLD)) * 3));
        back.push({ anim: 'colossus.craters', f: fr, x, y: f, flip });
      }
    });
    // The body under the sand in a gap shows as a bump running there.
    for (let j = 0; j < list.length - 1; j++) {
      const lo = p.to[j]!, hi = p.from[j + 1]!;
      let under = false;
      for (let i = 0; i < N(s); i++) {
        const d = head - STEP * i;
        if (d > lo + 4 && d < hi - 4) under = true;
      }
      if (under) mid.push({ anim: 'colossus.ripple', f: Math.floor(t * 12) % 2, x: s.q![2]! + dir * (j * (SPAN + GAP) + SPAN + GAP / 2), y: (list[j]![2] + list[j + 1]![2]) / 2, flip });
    }
    // Ichor drips off the bones riding high, falling to splash on the sand under the arch (only to be looked at).
    const drips: Glyph[] = [];
    for (let m = 0; m < DRIPS; m++) {
      const i = 2 + m * 3;
      if (i >= N(s)) break;
      const tau = (a + m * 0.13) % DRIP_EVERY, ar = a - tau, d = V(s) * ar - STEP * i;
      if (ar < 0 || d < 0 || d > p.len) continue;
      const [x, h, f] = at(p, d);
      if (h < DRIP_H) continue;
      const y = f - h + 5 + 0.5 * DRIP_G * tau * tau;
      if (y < f - 1) drips.push({ anim: 'colossus.drip', f: tau < 0.05 ? 0 : 1, x, y, flip });
      else if (tau < Math.sqrt((2 * (h - 6)) / DRIP_G) + 0.12) drips.push({ anim: 'colossus.drip', f: 2, x, y: f - 1, flip });
    }
    mid.push(...drips);
    // Spent vertebrae left lying on the crater rims once the whole spine has gone under: dull, cold, a twitch now and then.
    const n = LOOSE[Math.max(0, Math.min(2, s.q![6]!))]!;
    for (let i = 0; i < n; i++) {
      const since = a - over(s) - 0.1 - 0.15 * i;
      if (since < 0 || since > STAY - 0.1 - 0.15 * i) continue;
      const j = Math.min(list.length - 1, Math.floor(roll(s.q![5]!, i) * list.length));
      const side = (roll(s.q![5]!, 7) < 0.5 ? -1 : 1) * (i % 2 ? -1 : 1);
      const x = list[j]![0] + side * (SPAN / 2 - 10 + 6 * roll(s.q![5]!, i + 3));
      const twitch = Math.floor(t * 6 + i * 7) % 9 === 0 ? 1 : 0;
      mid.push({ anim: 'colossus.loose', f: twitch, x: Math.max(s.l + 8, Math.min(s.r - 8, x)), y: list[j]![2], flip: side < 0, alpha: 1 - ramp(since, STAY - 0.8 - 0.15 * i, STAY - 0.1 - 0.15 * i) });
    }
    // The train, the tail first so the skull lies over it.
    for (let i = N(s) - 1; i >= 0; i--) {
      const d = head - STEP * i;
      if (d < 0 || d > p.len) continue;
      const [x, h, f, ang] = at(p, d);
      if (h < DRAWN) continue;
      let b = 0;
      for (let m = 1; m < ANGLES.length; m++) if (Math.abs(ANGLES[m]! - ang) < Math.abs(ANGLES[b]! - ang)) b = m;
      const beat = i ? Math.floor(t * 12 + i * 0.5) % 2 : Math.floor(t * 9) % 2;
      train.push({ anim: i ? 'colossus.bone' : 'colossus.skull', f: b * 2 + beat, x, y: f - h, flip });
    }
    // Sand and bone chips burst where the skull breaches and where it dives. Only the first breach gets the whole
    // white-green hero flash; later breaches begin a frame into it, and a dive only throws up the sand closing over it.
    list.forEach(([x, , f], j) => {
      for (const [d, way] of [[p.from[j]!, 1], [p.to[j]!, -1]] as const) {
        const skip = way < 0 ? 2 : j ? 1 : 0;
        const b = a - d / V(s);
        if (b >= 0 && b < SPLASH - skip / 16) spray.push({ anim: 'colossus.breach', f: skip + frameAt(b, 16), x: x + (way * -SPAN * dir) / 2, y: f, flip: way > 0 ? flip : !flip });
      }
    });
    const all = [...back, ...train, ...spray];
    // At most 16: what lingers gives way first. The bones lie over the spray, so the last of them never hide in the dust.
    return [...back, ...mid.slice(0, Math.max(0, 16 - all.length)), ...spray, ...train];
  },
  light: (s, a) => {
    if (a < 0) {
      const k = 1 + a / s.wait;
      return arches(s).flatMap(([x, , f]): [number, number, number, number][] => [
        [x - SPAN / 2, f - 2, 14 + 10 * k, 0.2 + 0.4 * k],
        [x + SPAN / 2, f - 2, 14 + 10 * k, 0.2 + 0.4 * k],
      ]);
    }
    if (a >= over(s)) return [];
    const p = pathOf(s);
    const out: [number, number, number, number][] = [];
    // The skull burns brightest; every third bone carries its own light down the train.
    for (let i = 0; i < N(s); i += 3) {
      const d = V(s) * a - STEP * i;
      if (d < 0 || d > p.len) continue;
      const [x, h, f] = at(p, d);
      if (h > -4) out.push(i ? [x, f - h, 22, 0.5] : [x, f - h, 36, 0.7]);
    }
    return out;
  },
  sound: {
    tell: 'crumble',
    strike: 'rattle',
    more: [
      { at: 0.5, sfx: 'bones' },
      { at: 0.88, sfx: 'rattle' },
    ],
  },
};
