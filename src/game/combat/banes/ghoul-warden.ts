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
const LEVEL = 2;
/** After it dies: its pieces twitch and crumble (s), and its trail is gone by GONE (s). */
const SHED = 1.5;
const GONE = 2.5;
/** The strip fades this fast once it strikes (s); a tick stays this long after its bite (s). */
const FADE = 0.25;
const TICK = 0.25;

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
const LAST = 4;

/** Where the worm is at age a: its tail along its way from the Cellarer (px) and its frame; null before and after. */
function pose(q: readonly number[], a: number): { rear: number; f: number } | null {
  const T = q[BEAT]!;
  const n = q[COUNT]!;
  if (a < 0) return null;
  const k = Math.floor(a / T);
  if (k >= n) return null;
  const u = a / T - k;
  const rear = q[START]! + STEP * k;
  if (u < 0.5) return { rear, f: Math.min(Math.floor(u * 16), k === n - 1 ? q[LAST]! : 7) };
  // It dies stretched, at the end of its last reach.
  if (k === n - 1) return null;
  const j = Math.min(7, Math.floor((u - 0.5) * 16));
  return { rear: rear + REACH[7] - PULL[j]!, f: 8 + j };
}

/** When it dies (its age, s). */
const death = (q: readonly number[]): number => (q[COUNT]! - 0.5) * q[BEAT]!;
/** Where its head bites down last: the end of the crawl (px along its way). */
const reach = (q: readonly number[]): number => q[START]! + STEP * (q[COUNT]! - 1) + REACH[q[LAST]!]!;

/** One worm: which way, where its tail lands, how many reaches at most, its inch, and how much later than the cast. */
function worm(c: Cast, d: 1 | -1, drop: number, most: number, T: number, wait: number): Shot {
  const y = c.floor(c.x + d * drop);
  // How far along its way it may crawl: to a wall, or to where the floor steps.
  let room = d > 0 ? c.r - WALL - c.x : c.x - c.l - WALL;
  for (let p = drop; p <= drop + STEP * (most - 1) + REACH[7]; p += 4)
    if (Math.abs(c.floor(c.x + d * p) - y) > LEVEL) {
      room = Math.min(room, p - 4);
      break;
    }
  // Pressed to a wall, its tail lands further back: it always has one reach.
  const start = Math.min(drop, room - REACH[0]);
  let n = 0;
  let last = 7;
  for (let k = 0; k < most; k++) {
    const left = room - start - STEP * k;
    if (left < REACH[0]) break;
    n++;
    if (left < REACH[7]) {
      last = REACH.findLastIndex((s) => s <= left);
      break;
    }
  }
  const q = [d, start, T, Math.max(1, n), last];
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
    const out = [worm(c, c.dir, DROP, REACHES, T, 0)];
    if (c.rage >= 2) out.push(worm(c, c.dir > 0 ? -1 : 1, DROP_BACK, REACHES_BACK, T, LATE));
    return out;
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
    const flip = d < 0;
    const at = (p: number): number => s.x + d * p;
    const end = death(q);
    const far = reach(q);
    const k = 1 + a / s.wait;
    const behind = s.wait > LATE + 1e-6 && d !== q[WAY] ? false : s.wait > LATE * 0.999 && a < LATE - s.wait + 1e-9;
    void behind;
    const out: Glyph[] = [];
    const first = s.wait - (s.wait - (s.age - a + s.wait)) >= 0;
    void first;
    const back = s.q!.length > 5 ? s.q![5]! > 0 : false;
    void back;
    const second = s.wait > 0 && Math.abs(s.wait - Math.round(s.wait * 1000) / 1000) < 1 && false;
    void second;
    // The strip along the whole crawl, filling out from the Cellarer, and fading as it strikes.
    const strip = a < 0 ? 0.55 + 0.45 * k : 1 - ramp(a, 0, FADE);
    if (strip > 0) {
      const tiles = Math.max(1, Math.ceil((far - start) / 32));
      for (let i = 0; i < tiles; i++) {
        const fill = a < 0 ? Math.max(0, Math.min(1, (k * tiles) / 0.6 - i)) : 1;
        if (fill <= 0) continue;
        const from = i === tiles - 1 && tiles > 1 ? far - 32 : start + 32 * i;
        out.push({ anim: 'ghoul-warden.mark', f: fill < 1 ? Math.floor(fill * 4) : 4 + (Math.floor(t * 8) % 4), x: at(from), y: s.y, flip, alpha: strip });
      }
    }
    // Where its head will bite down, flashing to its beat; the last is the bracket where it dies.
    for (let j = 0; j < n - 1; j++) {
      const bite = (j + 0.5) * T;
      if (a > bite + TICK) continue;
      const since = a < 0 ? (((a - 0.5 * T) % T) + T) % T : a - bite;
      out.push({ anim: 'ghoul-warden.tick', f: since < 0 ? 3 : Math.min(3, frameAt(since, 12)), x: at(start + STEP * j + REACH[7]), y: s.y, flip, alpha: a < 0 ? 0.5 + 0.5 * k : 1 });
    }
    if (a < end + 0.3) out.push({ anim: 'ghoul-warden.end', f: Math.floor(t * 8) % 4, x: at(far), y: s.y, flip, alpha: a < 0 ? 0.5 + 0.5 * k : 1 - ramp(a, end, end + 0.3) });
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
  sound: { tell: 'squelch', strike: 'mandible', more: [{ at: 0.27, sfx: 'squelch' }, { at: 0.81, sfx: 'squelch' }, { at: 1.37, sfx: 'crumble' }] },
};
