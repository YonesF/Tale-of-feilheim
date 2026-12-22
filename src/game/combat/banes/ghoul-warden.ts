/**
 * Its lodger (T-165), the Cellarer's bane. The Cellarer starves because something in it eats first: it heaves its
 * tapeworm onto the sand, pale, segmented and glistening, and the thing inches after you. A reach, long and flat along
 * the floor; then a pull that rears it into a wet loop. One low, slow body with a beat you can read: keep ahead of it
 * (it is slower than you run), hop it when it is short, or dash through. At rage 2 a second one comes out of its back
 * the other way, and only the ground under the Cellarer stays clear.
 *
 * The worm moves frame by frame, eight frames to a reach and eight to a pull, and it hurts as the frame that is drawn:
 * REACH, PULL, LOOP, TAIL and HEAD below are scripts/banes/ghoul-warden.mjs's own numbers, so no box runs ahead of the
 * picture. Its warning is a strip of bile along the whole crawl, ticks where its head will bite down, flashing to its
 * beat, and a bracket where it dies.
 */
import type { Cast, Shot } from '../arts.ts';
import type { Box } from '../types.ts';
import { frameAt, part, ramp, type Bane, type Glyph } from '../bane.ts';

// ── Tuning knobs ──
/** One inch of it, a reach and a pull, at rage 0, 1 and 2 (s): it hurries as the Cellarer weakens. */
const INCH = [0.6, 0.54, 0.5] as const;
/** How many times the worm reaches (with a pull between each two): the first, and the second at rage 2. */
const REACHES = 3;
const REACHES_BACK = 2;
/** Where its tail lands, along its way from the Cellarer's feet (px): the first ahead, the second behind. */
const DROP = 16;
const DROP_BACK = 12;
/** How long after the first the second comes out of its back (s). */
const LATE = 0.45;
/** What hurts of it lying flat, from the floor up (px); the painter draws it 6 high. */
const FLAT = 5;
/** It stops this far short of a wall (px), and where the floor steps by more than LEVEL (px): there it dies. */
const WALL = 6;
/** Pressed this close to a wall (px past its feet), a worm has no room to come out: at rage 2 the second stays in. */
const MOST_BACK = 24;
const LEVEL = 2;
/** After it dies: its pieces twitch and crumble (s), and its trail is gone by GONE (s). */
const SHED = 1.5;
const GONE = 2.5;
/**
 * Once it strikes, the strip stays on the ground its head has still to cover, at LIVE (0 to 1), and each tile of it goes
 * over PASS (s) once the head is past; what lies behind the head as it lands goes over FADE (s). Before it strikes the
 * strip is WARN + (1 - WARN) as the warning runs out, 0 to 1. A tick stays TICK (s) after its bite.
 */
const LIVE = 0.7;
const PASS = 0.15;
const FADE = 0.25;
const WARN = 0.75;
const TICK = 0.25;
/** How much of the warning the strip takes to run out to its end (0 to 1). */
const FILL = 0.6;
/** Where in an inch its head bites down (0 to 1): the reach's seventh frame of sixteen. */
const BITE = 6 / 16;
/**
 * The worm pours out of its jaw this long before it strikes (s), three frames of the retch at RETCH_FPS: it hits the sand
 * as it goes live, flashes white for two frames, and its bile is in the air and splatting until RETCH_END (s).
 */
const RETCH_FPS = 16;
const RETCH = 3 / RETCH_FPS;
const RETCH_END = 10 / RETCH_FPS - RETCH;
/** Its trail glints wet for GLINT (s) after it is laid, then dulls, and crusts SCAB (s) after the worm dies. */
const GLINT = 0.5;
const SCAB = 0.6;

// ── Its frames: the painter's own numbers (scripts/banes/ghoul-warden.mjs) ──
/** The span of each reach frame, tail to head (px): its head goes out fast and slows. */
const REACH = [20, 28, 35, 41, 45, 48, 51, 52] as const;
/** The span of each pull frame (px), and how high its loop stands (px): its tail comes up under a loop. */
const PULL = [52, 49, 44, 38, 30, 24, 19, 16] as const;
const LOOP = [9, 14, 18, 20, 20, 18, 14, 9] as const;
/** In a pull, its tail grips the first TAIL px and its head the last HEAD px; the loop stands between. */
const TAIL = 4;
const HEAD = 8;
/** How far it gets in one inch (px): stretched, less bunched. */
const STEP = REACH[7] - PULL[7];

/** The loop's height over the floor at w, 0 to 1 between where it stands: steep sides and a round top. */
const bump = (w: number): number => (w <= 0 || w >= 1 ? 0 : Math.cbrt(1 - Math.abs(2 * w - 1) ** 3));

/** What hurts in each of its 16 frames: [from, to] along it from its tail (px), [bottom, top] up from the floor (px). */
const BODY: readonly (readonly (readonly [number, number, number, number])[])[] = [
  ...REACH.map((S) => [[1, S - 1, 0, FLAT] as const]),
  ...PULL.map((S, j) => {
    const H = LOOP[j]!;
    const a = TAIL;
    const b = S - HEAD;
    if (b - a < 10) return [[1, S - 1, 0, H - 2] as const];
    // The centre of its body stands at 3 px, the radius of its body, plus the loop.
    const up = (x: number): number => 3 + (H - 6) * bump((x - a) / (b - a));
    return [
      [0, a + 3, 0, up(a + 3) + 1] as const,
      [a + 3, b - 3, H - 6, H] as const,
      [b - 3, b + 2, 0, up(b - 3) + 1] as const,
      [b + 2, S - 1, 0, 4] as const,
    ];
  }),
];

/** A worm's own numbers, in its shot's q. */
const WAY = 0;
const START = 1;
const BEAT = 2;
const COUNT = 3;
/** How far along its way its head may go (px): a wall, or where the floor steps. */
const ROOM = 4;
/** 1 for the second worm, the one out of its back. */
const BACK = 5;

/** Where its tail lies as inch k begins (px along its way): an inch on from the last, or bunched against the end. */
const rearOf = (q: readonly number[], k: number): number => Math.min(q[START]! + STEP * k, q[ROOM]! - REACH[0]);
/** Its longest reach frame from tail r, short of the end; and where its head then bites (px along its way). */
const fit = (q: readonly number[], r: number, f = 7): number => {
  while (f > 0 && r + REACH[f]! > q[ROOM]!) f--;
  return f;
};
const headOf = (q: readonly number[], k: number): number => {
  const r = rearOf(q, k);
  return r + REACH[fit(q, r)]!;
};

/**
 * Where the worm is at age a: its tail along its way from the Cellarer (px) and its frame; null before and after. At a
 * wall its head stops and it bunches: shorter reaches, lower loops, the same beat.
 */
function pose(q: readonly number[], a: number): { rear: number; f: number } | null {
  const T = q[BEAT]!;
  const n = q[COUNT]!;
  if (a < 0) return null;
  const k = Math.floor(a / T);
  if (k >= n) return null;
  const u = a / T - k;
  const r = rearOf(q, k);
  if (u < 0.5) return { rear: r, f: fit(q, r, Math.min(7, Math.floor(u * 16))) };
  // It dies stretched, at the end of its last reach.
  if (k === n - 1) return null;
  const head = headOf(q, k);
  // Its pull starts from as long as it got; pinned, it stays long enough for its next reach.
  let j = Math.min(7, Math.floor((u - 0.5) * 16));
  while (j < 7 && PULL[j]! > head - r) j++;
  const next = rearOf(q, k + 1);
  while (j > 0 && head - PULL[j]! > next) j--;
  return { rear: head - PULL[j]!, f: 8 + j };
}

/** Where its head has got to at age a (px along its way): it never goes back. */
function headAt(q: readonly number[], a: number): number {
  const at = pose(q, a);
  if (!at) return a < 0 ? q[START]! : reach(q);
  return at.rear + (at.f < 8 ? REACH[at.f]! : PULL[at.f - 8]!);
}
/** When its head first gets to p (its age, s; to a 60th): the strip there is spent from then on. */
function passes(q: readonly number[], p: number): number {
  const end = death(q);
  for (let a = 0; a < end; a += 1 / 60) if (headAt(q, a) >= p) return a;
  return end;
}
/** The tiles of its strip: from where (px along its way) and how long (8, 16, 24 or 32 px, the painter's widths). */
function tilesOf(q: readonly number[]): { from: number; w: number }[] {
  const start = q[START]!;
  const far = reach(q);
  const out: { from: number; w: number }[] = [];
  for (let p = start; p < far - 0.5; p += 32) {
    const rest = far - p;
    if (rest >= 32) out.push({ from: p, w: 32 });
    else {
      const w = Math.min(32, Math.ceil(rest / 8) * 8);
      out.push({ from: far - w, w });
    }
  }
  return out;
}

/** When it dies (its age, s). */
const death = (q: readonly number[]): number => (q[COUNT]! - 0.5) * q[BEAT]!;
/** Where its head bites down last: the end of the crawl (px along its way). */
const reach = (q: readonly number[]): number => headOf(q, q[COUNT]! - 1);

/** One worm: which way, where its tail lands, how many inches, its inch, and how much later than the cast. */
function worm(c: Cast, d: 1 | -1, drop: number, n: number, T: number, wait: number, may = false): Shot | null {
  const y = c.floor(c.x + d * drop);
  // How far along its way it may crawl: to a wall, or to where the floor steps.
  let room = d > 0 ? c.r - WALL - c.x : c.x - c.l - WALL;
  for (let p = drop; p <= drop + STEP * (n - 1) + REACH[7]; p += 4)
    if (Math.abs(c.floor(c.x + d * p) - y) > LEVEL) {
      room = Math.min(room, p - 4);
      break;
    }
  // Pressed to a wall, its tail lands further back: it always has one whole reach.
  const start = Math.min(drop, room - REACH[7]);
  if (may && start < -MOST_BACK) return null;
  const q = [d, start, T, n, room, d === c.dir ? 0 : 1];
  return part(bane, { x: c.x, y, wait, life: death(q) + GONE, q });
}

/** A box along a worm's way: [from, to] past its tail, [bottom, top] over the floor. */
function box(s: Shot, rear: number, [x0, x1, y0, y1]: readonly [number, number, number, number]): Box {
  const d = s.q![WAY]!;
  return { x: d > 0 ? s.x + rear + x0 : s.x - rear - x1, y: s.y - y1, w: x1 - x0, h: y1 - y0 };
}

export const bane: Bane = {
  id: 'bane.ghoul-warden',
  kind: 'ghoul-warden',
  name: 'Its lodger',
  tell: 0.9,
  make: (c) => {
    const T = INCH[Math.max(0, Math.min(2, c.rage))]!;
    const out = [worm(c, c.dir, DROP, REACHES, T, 0), c.rage >= 2 ? worm(c, c.dir > 0 ? -1 : 1, DROP_BACK, REACHES_BACK, T, LATE, true) : null];
    return out.filter((s): s is Shot => s !== null);
  },
  hurt: (s, a) => {
    const at = pose(s.q!, a);
    return at ? BODY[at.f]!.map((b) => box(s, at.rear, b)) : [];
  },
  until: (s) => death(s.q!),
  look: (s, a, t) => {
    const q = s.q!;
    const d = q[WAY]!;
    const T = q[BEAT]!;
    const n = q[COUNT]!;
    const start = q[START]!;
    const back = q[BACK]! > 0;
    const flip = d < 0;
    const at = (p: number): number => s.x + d * p;
    const end = death(q);
    const far = reach(q);
    const k = Math.max(0, 1 + a / s.wait);
    const warn = a < 0 ? (WARN + (1 - WARN) * k) * (back ? 0.8 : 1) : 1;
    const out: Glyph[] = [];
    // The band of bile along the whole crawl, running out from the Cellarer as the warning runs. Once it strikes it stays
    // on the ground the head has still to cover, and goes from each stretch as the head gets past.
    const tiles = tilesOf(q);
    tiles.forEach(({ from, w }, i) => {
      let alpha: number;
      let fill = 1;
      if (a < 0) {
        alpha = (WARN + (1 - WARN) * k) * (back ? 0.8 : 1);
        fill = Math.max(0, Math.min(1, (k * tiles.length) / FILL - i));
      } else {
        const gone = passes(q, from + w - 4);
        alpha = LIVE * (1 - ramp(a, gone, gone + (gone <= 0 ? FADE : PASS)));
      }
      if (fill <= 0 || alpha <= 0) return;
      const most = w / 8 - 1;
      const f = fill < 1 ? Math.min(most, Math.floor(fill * (most + 1))) : w === 32 ? 4 + (Math.floor(t * 8) % 4) : most;
      out.push({ anim: 'ghoul-warden.mark', f, x: at(from), y: s.y, flip, alpha });
    });
    // Where its head will bite down, flashing one after another in its own beat before it comes; the bracket where it dies.
    const P = Math.max(1, n - 1) * T;
    for (let j = 0; j < n - 1; j++) {
      const bite = (j + BITE) * T;
      if (a > bite + TICK || headOf(q, j) > far - 6) continue;
      const since = a < bite ? (((a - bite) % P) + P) % P : a - bite;
      out.push({ anim: 'ghoul-warden.tick', f: Math.min(3, frameAt(since, 12)), x: at(headOf(q, j)), y: s.y, flip, alpha: a < 0 ? warn : 1 });
    }
    if (a < end + 0.3) out.push({ anim: 'ghoul-warden.end', f: Math.floor(t * 8) % 4, x: at(far), y: s.y, flip, alpha: a < 0 ? warn : 1 - ramp(a, end, end + 0.3) });
    // Its gut heaves: bile strings from its jaw to where it will land, then the worm pours out and hits the sand as it strikes.
    if (!back && a < -RETCH) out.push({ anim: 'ghoul-warden.heave', f: Math.min(5, Math.floor(k * 6)), x: at(start), y: s.y, flip });
    // The slime its tail leaves each time it lifts: wet while it crawls, then dull, crusted and gone.
    for (let j = 0; j < n - 1; j++) {
      const from = (j + 0.5) * T;
      if (a < from) continue;
      const fade = 1 - ramp(a, end + 1.2, end + GONE - 0.1);
      const f = a - from < GLINT / 2 ? 0 : a - from < GLINT ? 1 : a < end + SCAB ? 2 : 3;
      if (fade > 0) out.push({ anim: 'ghoul-warden.smear', f, x: at(rearOf(q, j) - 2), y: s.y, flip, alpha: fade });
    }
    // The worm itself, frame by frame as it hurts.
    const now = pose(q, a);
    if (now) out.push({ anim: 'ghoul-warden.worm', f: now.f, x: at(now.rear), y: s.y, flip });
    // Over it as it lands: the rope of it still falling from the jaw, the white hit, the bile flying and splatting.
    if (a >= -RETCH && a < RETCH_END) out.push({ anim: 'ghoul-warden.retch', f: frameAt(a + RETCH, RETCH_FPS), x: at(start), y: s.y, flip });
    // How it dies: rigid, apart, its pieces curling, drying, crumbling where it stopped.
    if (a >= end) {
      const fade = 1 - ramp(a, end + SHED, end + GONE - 0.05);
      if (fade > 0) out.push({ anim: 'ghoul-warden.shed', f: Math.min(11, frameAt(a - end, 8)), x: at(far - 3.6), y: s.y, flip, alpha: fade });
    }
    return out;
  },
  light: (s, a) => {
    const q = s.q!;
    const d = q[WAY]!;
    const at = pose(q, a);
    if (a < 0) {
      const k = 1 + a / s.wait;
      return [[s.x + d * (q[START]! + 8), s.y - 6, 24 + 20 * k, 0.25 + 0.35 * k], [s.x + d * ((q[START]! + reach(q)) / 2), s.y - 2, 40, 0.3 * k]];
    }
    return at ? [[s.x + d * (at.rear + 24), s.y - 8, 36, 0.5]] : [];
  },
  // Its keys rattle as it starts to heave, its gut squelches as the bile strings reach the sand, its hooks click into
  // the sand as it lands and at each bite after, and its pieces crumble. The cues are fixed ages, so they are set to the
  // middle inch (INCH[1]): at rage 0 they come up to 0.15 s early, at rage 2 up to 0.1 s late. The first bite (0.2 s)
  // is the strike's own click.
  sound: {
    tell: 'rattle',
    strike: 'mandible',
    more: [
      { at: -0.45, sfx: 'squelch' },
      ...Array.from({ length: REACHES - 1 }, (_, j) => ({ at: (j + 1 + BITE) * INCH[1], sfx: 'mandible' as const })),
      { at: (REACHES - 0.5) * INCH[1] + 0.05, sfx: 'crumble' },
    ],
  },
};
