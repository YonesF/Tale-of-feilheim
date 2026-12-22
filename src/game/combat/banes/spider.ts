/**
 * The Widow of Hooks' bane (T-165): "Faces she has finished with". The three faces pressed out of her back (and a fourth
 * when she is hurt) tear loose, push up through the sand round the wanderer and go off on their long bone hooks, to a plan
 * fixed at the cast. A face is two heights. Squatting on the sand it listens, jaw working, low enough to hop. To go, it
 * coils, then rears up on its hooks like a harvestman and stalks across at the height of a face, its legs spidering
 * over whoever stands under it; at its next stop it drops onto the sand, flicks its ichor, and listens again. At the end
 * of its run it drops one last time, flips onto its back like a dead insect, hooks curling in, and sinks.
 *
 * Its warning: her silk strung across the lane at exactly the height the faces will run (two beaded strands, the band
 * between them is what hurts), and one of her foot-hooks driven into the sand where each face will next drop. So a face
 * on the move is over your head and the answer is to keep your feet on the sand and let it go over, or walk under it
 * into the place it has just left; a face sitting still is under your feet and the answer is to step round it or hop it,
 * never while one is going over; and the one thing never to do is stand on a hook as a face comes down onto it. A dash
 * goes through any of them.
 *
 * Each face is one shot with one box that follows its body; each later face waits its own delay after the ring's warning.
 * The first face's shot also carries the silk (and its fall), so it lives until the last face is done.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, stand, type Bane, type Glyph } from '../bane.ts';

/**
 * The faces' plans: [delay after the warning (s), start u, then (stop u, hold s) pairs, end u], u in px from the aim
 * along the way they run (the boss's facing, turned by a roll). Each face hurts from its delay until it lands at its end.
 * A hold takes in the drop at its start and the coil and rear at its end, so it is never under DROP + COIL + REAR.
 * The dance: the first face drops on the wanderer, the next two either side of it, a pace off, and sit; so the wanderer
 * is left in a pocket between two of them. Then the outer two rear up and cross over the middle one, each dropping into
 * the pocket on the far side, and later cross back out past where they began. Whoever is in a pocket keeps their feet
 * down and walks under the face that is coming for it, into the place it has just left (or hops the middle one). The
 * fourth, when she is hurt, sits on the open sand beyond and then runs the length of the lane to the other side.
 */
const PLANS: readonly (readonly number[])[] = [
  [0.0, -118, 0, 1.2, 78],
  [0.2, 124, 40, 0.55, -20, 0.5, 44],
  [0.36, -80, -40, 0.5, 20, 0.5, -44],
  [0.62, 96, 66, 0.8, -78],
];
/** How many faces by rage: the first three, then all four. */
const FACES = [3, 4, 4];
/** A run's speed by rage (px/s): straight, reared, starting and stopping dead. */
const SPEED = [200, 200, 225];
/** The holds by rage, as a share of the plan's. */
const HOLD = [1, 1, 0.85];
/** Every point of a plan moves by up to half of this either way (px), by roll(). */
const JITTER = 10;
/** The dance slides at most this far (px) away from a wall it would meet; what still meets the wall closes up. */
const SLIDE = 60;
/** A face keeps this far from the walls (px): its middle. */
const EDGE = 14;
/** A face's hurt box (px): its flesh, w wide and h high, and how far off the sand its underside is at each height. */
const BOX_W = 16;
const LOW_H = 13;
/** Reared (running): from HIGH to HIGH + HIGH_H over the sand, over a standing wanderer (22 px), under a jumping one. */
const HIGH = 24;
const HIGH_H = 14;
/** Half up (rearing, or dropping onto a stop): from MID to MID + MID_H. */
const MID = 10;
const MID_H = 14;
/** How long (s) a face takes to rear up before a run, and to drop at its end; and how long it coils before rearing. */
const REAR = 0.07;
const DROP = 0.07;
const COIL = 0.15;
/** At its end it squats this long (s) after the drop, still hurting, before it dies. */
const LAND = 0.12;
/** After it dies it flips, curls and sinks for so long (s): harmless. */
const SINK = 1.66;
/** The silk falls this long after the last face is done (s): harmless. */
const FALL = 2.0;
/** The ichor flicked as it lands, and the wet drag behind it, show this long (s), fading over the last FADE. */
const SPAT = 0.7;
const FADE = 0.3;
/** Warning progress (0 to 1) at which the marks turn hot, the eyes flash open, and stay open. */
const HOT = 0.7;
const FLASH = 0.9;
const OPEN = 0.97;
/** The strike: the silk's white core this long (s) after age 0, then its hot frames at full until STRIKE_HOT. */
const STRIKE_WHITE = 0.05;
const STRIKE_HOT = 0.12;
/** A later stop's hook, shown while the face holds before it. */
const TICK_LATER = 0.8;
/** The silk tile's width (px), as scripts/banes/spider.mjs draws it. */
const TILE = 128;

/** The animations' rates (frames a second), as scripts/banes/spider.mjs bakes them. */
const RUN_FPS = 12;
const FREEZE_FPS = 12;
/** The silk's shimmer (two frames a variant). */
const SILK_FPS = 6;
const SPAT_FPS = 20;
/** The spatter's last frame: its splats and pool, held while they fade. */
const SPAT_LAST = 5;
/** The silk's fall: 6 frames a variant. */
const FALL_FRAMES = 6;
const FALL_FPS = 3;
/** The run's frames: 0-3 its stride, 4 its first step (white), 5 half up (rearing or dropping). */
const HERO_FRAME = 4;
const HALF_FRAME = 5;
/** The freeze's coil frame. */
const COIL_FRAME = 3;
const SINK_FPS = 6;

/** A shot's q: [face, delay, silk lo, silk hi, last (s after the warning, when the last face is done), keys..., each (t, x)]. */
const HEAD = 5;
interface Path {
  face: number;
  delay: number;
  lo: number;
  hi: number;
  last: number;
  /** (age, x): between two keys it runs straight, reared; two keys at one x are a hold (the first is its rear). */
  keys: [number, number][];
}
const pathOf = (q: readonly number[]): Path => {
  const keys: [number, number][] = [];
  for (let i = HEAD; i + 1 < q.length; i += 2) keys.push([q[i]!, q[i + 1]!]);
  return { face: q[0]!, delay: q[1]!, lo: q[2]!, hi: q[3]!, last: q[4]!, keys };
};
/** When a face lands at its end, and when it stops hurting. */
const endOf = (p: Path): number => p.keys[p.keys.length - 1]![0];
const doneOf = (p: Path): number => endOf(p) + DROP + LAND;

type Mode = 'wait' | 'rear' | 'run' | 'drop' | 'hold' | 'coil' | 'land' | 'dead';
/** Where a face is at age a, what it is doing, the way it last went (1 right, -1 left), the way it goes next, and since when. */
const where = (p: Path, a: number): { x: number; mode: Mode; way: number; next: number; since: number } => {
  const K = p.keys;
  const first = Math.sign(K[2]![1] - K[1]![1]) || 1;
  if (a < 0) return { x: K[0]![1], mode: 'wait', way: first, next: first, since: a };
  let way = first;
  for (let i = 1; i < K.length; i++) {
    const [t0, x0] = K[i - 1]!;
    const [t1, x1] = K[i]!;
    if (a >= t1) {
      if (x1 !== x0) way = Math.sign(x1 - x0);
      continue;
    }
    if (x1 !== x0) return { x: x0 + ((x1 - x0) * (a - t0)) / (t1 - t0), mode: 'run', way: Math.sign(x1 - x0), next: Math.sign(x1 - x0), since: a - t0 };
    const after = K[i + 1];
    const next = after ? Math.sign(after[1] - x1) || way : way;
    if (i === 1) return { x: x0, mode: 'rear', way: next, next, since: a - t0 };
    const s = a - t0;
    const r = t1 - a;
    const mode: Mode = s < DROP ? 'drop' : r < REAR ? 'rear' : r < REAR + COIL ? 'coil' : 'hold';
    return { x: x0, mode, way, next, since: s };
  }
  const s = a - endOf(p);
  return { x: K[K.length - 1]![1], mode: s < DROP ? 'drop' : s < DROP + LAND ? 'land' : 'dead', way, next: way, since: s };
};

/** The ages a face arrives at a stop (or its end), with where and from which way. */
const arrivals = (p: Path): [number, number, number][] => {
  const out: [number, number, number][] = [];
  for (let i = 1; i < p.keys.length; i++) {
    const [t, x] = p.keys[i]!;
    const x0 = p.keys[i - 1]![1];
    if (x !== x0) out.push([t, x, Math.sign(x - x0)]);
  }
  return out;
};

export const bane: Bane = {
  id: 'bane.spider',
  kind: 'spider',
  name: 'Faces she has finished with',
  tell: 0.95,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const v = SPEED[rage]!;
    const way = (roll(c.seed, 3) < 0.5 ? 1 : -1) * c.dir;
    const lo = c.l + EDGE;
    const hi = Math.max(lo, c.r - EDGE);
    const plans = PLANS.slice(0, FACES[rage]).map((plan, f) => {
      const [delay, ...rest] = plan as [number, ...number[]];
      const us = [rest[0]!];
      const holds: number[] = [];
      for (let i = 1; i < rest.length - 1; i += 2) {
        us.push(rest[i]!);
        holds.push(rest[i + 1]! * HOLD[rage]!);
      }
      us.push(rest[rest.length - 1]!);
      // each point's offset from the middle of the dance, in the world's way
      return { delay, holds, ds: us.map((u, j) => way * (u + (roll(c.seed, 10 + 4 * f + j) - 0.5) * JITTER)) };
    });
    // By a wall the dance slides away from it a little (SLIDE at most, so the wall is never out of its reach), and the
    // side that still meets the wall closes up toward the middle, so no face stacks on another against the wall.
    const dmin = Math.min(...plans.flatMap((p) => p.ds));
    const dmax = Math.max(...plans.flatMap((p) => p.ds));
    const fits = Math.max(lo - dmin, Math.min(hi - dmax, c.aim));
    const mid = Math.max(lo, Math.min(hi, Math.max(c.aim - SLIDE, Math.min(c.aim + SLIDE, fits))));
    const kl = Math.min(1, (mid - lo) / Math.max(1, -dmin));
    const kr = Math.min(1, (hi - mid) / Math.max(1, dmax));
    const paths = plans.map(({ delay, holds, ds }, f) => {
      const xs = ds.map((d) => Math.max(lo, Math.min(hi, Math.round(mid + d * (d < 0 ? kl : kr)))));
      // it rears where it rose, then runs from stop to stop
      const keys: [number, number][] = [[0, xs[0]!], [REAR, xs[0]!]];
      let t = REAR;
      for (let j = 1; j < xs.length; j++) {
        // a wall can fold two points together: a run of nothing is still a short run
        const from = keys[keys.length - 1]![1];
        const to = xs[j]! === from ? from + (from > lo ? -2 : 2) : xs[j]!;
        t += Math.max(0.02, Math.abs(to - from) / v);
        keys.push([t, to]);
        if (j < xs.length - 1) {
          t += holds[j - 1]!;
          keys.push([t, to]);
        }
      }
      return { face: f, delay, keys, done: t + DROP + LAND };
    });
    const all = paths.flatMap((p) => p.keys.map((k) => k[1]));
    const slo = Math.max(c.l, Math.min(...all) - BOX_W / 2 - 3);
    const shi = Math.min(c.r, Math.max(...all) + BOX_W / 2 + 3);
    const last = Math.max(...paths.map((p) => p.delay + p.done));
    return paths.map((p) => {
      const x0 = p.keys[0]![1];
      const life = Math.max(p.done + SINK, p.face === 0 ? last - p.delay + FALL : 0);
      const q = [p.face, p.delay, slo, shi, last, ...p.keys.flatMap((k) => [Math.round(k[0] * 1000) / 1000, k[1]])];
      return part(bane, { x: x0, y: c.floor(x0), wait: p.delay, life, dmg: 1, ail: 'slip', q });
    });
  },
  hurt: (s, a) => {
    const p = pathOf(s.q!);
    if (a < 0 || a >= doneOf(p)) return [];
    const { x, mode } = where(p, a);
    if (mode === 'run') return [stand(x, s.y - HIGH, BOX_W, HIGH_H)];
    if (mode === 'rear' || mode === 'drop') return [stand(x, s.y - MID, BOX_W, MID_H)];
    const out: Box[] = [stand(x, s.y, BOX_W, LOW_H)];
    return out;
  },
  look: (s, a, t) => {
    const p = pathOf(s.q!);
    const fl = s.y;
    const g = a + p.delay;
    const tell = Math.max(0.01, s.wait - p.delay);
    const k = ramp(g, -tell, 0);
    const hot = g >= 0 || k >= HOT;
    const shimmer = Math.floor(t * SILK_FPS) % 2;
    const silk: Glyph[] = [];
    const marks: Glyph[] = [];
    const body: Glyph[] = [];
    // The silk, carried by the first face: two strands strung over every place a face will run, at the height its face
    // will run, hotter as the strike nears, a white core along both as it lands; it hangs while any face still runs,
    // then snaps and falls onto the sand and shrivels. Its tiles alternate two variants so the mirrored end is not the
    // first tile reflected.
    if (p.face === 0) {
      const span = p.hi - p.lo;
      const n = Math.max(2, Math.min(3, Math.ceil(span / TILE)));
      const tiles: [number, boolean, number][] = [[p.lo, false, 0]];
      if (n === 3) tiles.push([p.lo + (span - TILE) / 2, false, 1], [p.hi, true, 0]);
      else tiles.push([p.hi, true, 1]);
      if (g < p.last) {
        const strike = g >= 0 && g < STRIKE_HOT;
        const alpha = strike ? 1 : g < 0 ? 0.6 + 0.4 * k : 0.85;
        for (const [x, flip, v] of tiles) {
          const f = g >= 0 && g < STRIKE_WHITE ? 8 + v : 4 * v + ((hot && g < 0) || strike ? 2 : 0) + shimmer;
          silk.push({ anim: 'spider.silk', f, x, y: fl, flip, alpha });
        }
      } else {
        const u = g - p.last;
        for (const [x, flip, v] of tiles) {
          const f = Math.min(FALL_FRAMES - 1, frameAt(u, FALL_FPS)) + FALL_FRAMES * v;
          silk.push({ anim: 'spider.silk.fall', f, x, y: fl, flip, alpha: 1 - ramp(u, FALL - 0.4, FALL) });
        }
      }
    }
    const arr = arrivals(p);
    const here = where(p, a);
    // The hook driven in where the face will next drop, leaning the way it will come: the first from the start of the
    // warning, each later one from the moment the face lands on the stop before it, until it drops onto it; hot as it
    // coils, rears and runs for it. Its height varies by face and stop so close hooks do not stand in a row.
    for (let i = 0; i < arr.length; i++) {
      const [ta, x, w] = arr[i]!;
      if (a >= ta + DROP) continue;
      if (i > 0 && a < arr[i - 1]![0]) break;
      const hv = (p.face + i) % 3;
      const live = here.mode === 'coil' || here.mode === 'rear' || here.mode === 'run' || (here.mode === 'drop' && a >= ta);
      const hotTick = i === 0 ? hot : live;
      const alpha = i === 0 ? (g < 0 ? 0.55 + 0.45 * k : 1) : hotTick ? 1 : TICK_LATER;
      marks.push({ anim: 'spider.lane.tick', f: hv * 2 + (hotTick ? 1 : 0), x, y: fl, flip: w < 0, alpha });
      break;
    }
    // The ichor it flicks as it comes down on a stop, and the wet drag its hooks leave on the sand behind it.
    if (a >= 0) {
      let at: [number, number, number] | undefined;
      for (const r of arr) if (r[0] + DROP <= a) at = r;
      if (at) {
        const u = a - at[0] - DROP;
        if (u < SPAT) marks.push({ anim: 'spider.face.spatter', f: Math.min(SPAT_LAST, frameAt(u, SPAT_FPS)), x: at[1], y: fl, flip: at[2] < 0, alpha: 1 - ramp(u, SPAT - FADE, SPAT) });
      }
    }
    const flip = here.way < 0;
    if (a < 0 && g >= 0 && -a < COIL) {
      // A later face, risen and waiting: it coils just before it rears.
      body.push({ anim: 'spider.face.freeze', f: COIL_FRAME, x: here.x, y: fl, flip: here.next < 0 });
    } else if (a < 0) {
      // Rising: the sand bulges and the face pushes up, sockets dark, her hooks clawing up round it; it twitches faster
      // as the strike nears; its eyes light white, then burn red. A later face waits so.
      let f: number;
      if (g >= 0 || k >= OPEN) f = 7;
      else if (k >= FLASH) f = 6;
      else {
        const r = ramp(k, 0.04 * p.face, 0.4 + 0.04 * p.face);
        f = r < 1 ? Math.min(4, Math.floor(r * 5)) : 4 + (Math.floor(t * (5 + 12 * k)) % 2);
      }
      body.push({ anim: 'spider.face.rise', f, x: here.x, y: fl, flip });
    } else if (here.mode === 'run') {
      // reared on its hooks, stalking; its first step white
      const f = a - REAR < 0.05 ? HERO_FRAME : frameAt(a, RUN_FPS) % 4;
      body.push({ anim: 'spider.face.run', f, x: here.x, y: fl, flip });
    } else if (here.mode === 'rear' || here.mode === 'drop') {
      body.push({ anim: 'spider.face.run', f: HALF_FRAME, x: here.x, y: fl, flip: (here.mode === 'rear' ? here.next : here.way) < 0 });
    } else if (here.mode === 'coil') {
      // coiled to go, its glint on the side it will go
      body.push({ anim: 'spider.face.freeze', f: COIL_FRAME, x: here.x, y: fl, flip: here.next < 0 });
    } else if (here.mode === 'hold' || here.mode === 'land') {
      body.push({ anim: 'spider.face.freeze', f: frameAt(here.since - DROP, FREEZE_FPS) % 3, x: here.x, y: fl, flip });
    } else {
      const u = here.since - DROP - LAND;
      if (u < SINK) body.push({ anim: 'spider.face.sink', f: frameAt(u, SINK_FPS), x: here.x, y: fl, flip, alpha: 1 - ramp(u, SINK - 0.3, SINK) });
    }
    return [...silk, ...marks, ...body];
  },
  light: (s, a) => {
    const p = pathOf(s.q!);
    const g = a + p.delay;
    const k = ramp(g, -(s.wait - p.delay), 0);
    if (a >= doneOf(p)) return [];
    const { x, mode } = where(p, a);
    const up = mode === 'run' ? HIGH + HIGH_H / 2 : mode === 'rear' || mode === 'drop' ? MID + MID_H / 2 : 7;
    return [[x, s.y - up, a >= 0 ? 22 : 16, a >= 0 ? 0.5 : 0.15 + 0.35 * k]];
  },
  // tell: the faces tearing loose; strike: the first face rears and runs; then it drops on the wanderer's spot, the outer
  // two click their jaws as they coil, and rear and cross over it.
  sound: { tell: 'squelch', strike: 'skitter', more: [{ at: 0.72, sfx: 'squelch' }, { at: 1.1, sfx: 'mandible' }, { at: 1.22, sfx: 'skitter' }] },
  until: (s) => doneOf(pathOf(s.q!)),
};
