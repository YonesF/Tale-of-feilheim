/**
 * The Maggot Bishop's bane (T-165): He breaks the bread. A loaf of packed maggots heaves up through a blessing burned into
 * the sand where you stood, and at the end of the warning he tears it. The halves crawl apart and tear again: the two
 * quarters that crawl home make the loaf whole, and it bursts in a fountain of grubs; the two that crawl on tear into
 * crumbs, a fast one and a slow one, and they burrow where they stop. A lineage fixed at the cast: every tear and the
 * farthest any piece will crawl are scored on the sand before anything moves.
 *
 * Two shots: the bread (its whole lineage, halves to crumbs and the heap that re-forms) and the bread made whole (the
 * burst), so the burst has a warning of its own, the blessing flaring where it will come.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, stand, type Bane, type Glyph } from '../bane.ts';
import type { Shot } from '../arts.ts';

// ── Tuning knobs ──
/** Its warning before the ring's press scales it (s). */
const TELL = 1;
/** Each step of rage (0 to 2) quickens the whole lineage by this share; the tears stay where they are marked. */
const PACE = 0.1;
/** The halves and the quarters crawl this fast (px/s) at rage 0. */
const CRAWL = 62;
/** One generation (s) at rage 0: the halves tear after it, the quarters after two. Tears fall CRAWL × GEN apart. */
const GEN = 0.6;
/** The crumbs: the fast one and the slow one (px/s at rage 0), both crawling outward, for CRUMBS seconds. */
const FAST = 95;
const SLOW = 40;
const CRUMBS = 0.6;
/** Rage 2 only: the crumbs go on this much longer (s), the fast one on at LATE_ON, the slow one back at LATE_BACK (px/s). */
const LATE = 0.3;
const LATE_ON = 70;
const LATE_BACK = 50;
/** What each generation hurts in: [wide, high] (px), standing on the sand. */
const HALF = [22, 16] as const;
const QUARTER = [16, 12] as const;
const CRUMB = [12, 9] as const;
const LAST = [9, 7] as const;
/** The quarters that meet heap up again for this long (s), this wide, from the first height to the second (px). */
const REFORM = 0.15;
const REFORM_W = 22;
const REFORM_H = [10, 20] as const;
/** Then it bursts for this long (s): a fountain this wide at rage 0 and from rage 1 on, and this high (px). The burst's art
 *  breaks up from its frame 5 (0.25 s at 20 fps), so the column goes dull the moment it stops wounding. */
const BURST = 0.25;
const BURST_W = [32, 34] as const;
const BURST_H = 46;
/** The burst's sprite is shown this long (s): its standing frames while it wounds, then its collapse and the grubs landing. */
const BURST_SHOW = 0.5;
/** The burst's shot lives this long past its wounding (s): only its collapse; the slick it leaves is drawn by the bread. */
const BURST_TAIL = 0.45;
/** The loaf is broken at least this far from either wall (px); a piece stops this far short of one, past its own half. */
const EDGE = 20;
const WALL_PAD = 2;
/** What is left (burrows, the slick) lingers this long and never hurts (s). */
const STAY = 2.5;
/** The wet trail the pieces leave: it fades over this long (s), its sprite is this long (px). */
const TRAIL = 1.2;
const TRAIL_LEN = 40;
/** The slick from the burst: shown from this long after the burst (s), never brighter than SLICK_A once it has soaked a while. */
const SLICK_AT = 0.4;
const SLICK_A = 0.65;
/** Sounds, worked out at rage 1 (within about 0.1 s of rage 0 and 2): the first tear, the second tear and the quarters
 *  coming home, and the burst. Each cue also plays once at that age of the burst's shot, if it still lives: only the
 *  first does, as the thrown grubs land. */
const TEAR_SFX = GEN / (1 + PACE);
const HOME_SFX = (2 * GEN) / (1 + PACE);
const BURST_SFX = HOME_SFX + REFORM;
/** How far either side of the loaf the sand is read for the floor (px), and how finely. */
const SPAN = 184;
const GRAIN = 8;

const BREAD = 0;
const WHOLE = 1;

/** One crawling piece at a moment: its middle, size, the way it crawls, its generation (0 halves .. 3 the last crumbs). */
interface Piece { x: number; w: number; h: number; way: number; gen: number; id: number }

const pace = (s: Shot): number => 1 + PACE * s.q![1]!;
const gen = (s: Shot): number => GEN / pace(s);
/** Where the halves tear (px from the loaf): the same at every rage. */
const TEAR = CRAWL * GEN;
/** When the crumbs stop (s after its warning). */
const over = (s: Shot): number => 2 * gen(s) + CRUMBS + (s.q![1]! >= 2 ? LATE : 0);
/** The floor under x, as read at the cast. */
function floorAt(s: Shot, x: number): number {
  const n = s.q!.length - 2;
  const i = Math.max(0, Math.min(n - 1, Math.round((x - s.x + SPAN) / GRAIN)));
  return s.q![2 + i]!;
}
/** Kept off the walls. */
const inside = (s: Shot, x: number, w: number): number => Math.max(s.l + w / 2 + WALL_PAD, Math.min(s.r - w / 2 - WALL_PAD, x));

/** The whole lineage at age a (a >= 0): halves, then quarters, then crumbs. Fixed at the cast. */
function brood(s: Shot, a: number): Piece[] {
  const k = pace(s);
  const v = CRAWL * k;
  const T = gen(s);
  const out: Piece[] = [];
  const put = (x: number, [w, h]: readonly [number, number], way: number, g: number, id: number): void => {
    out.push({ x: inside(s, x, w), w, h, way, gen: g, id });
  };
  for (const side of [-1, 1]) {
    const o = side < 0 ? 0 : 4;
    if (a < T) put(s.x + side * v * a, HALF, side, 0, o);
    else if (a < 2 * T) {
      put(s.x + side * (TEAR - v * (a - T)), QUARTER, -side, 1, o);
      put(s.x + side * (TEAR + v * (a - T)), QUARTER, side, 1, o + 1);
    } else if (a < 2 * T + CRUMBS) {
      const b = a - 2 * T;
      put(s.x + side * (2 * TEAR + FAST * k * b), CRUMB, side, 2, o + 2);
      put(s.x + side * (2 * TEAR + SLOW * k * b), CRUMB, side, 2, o + 3);
    } else if (s.q![1]! >= 2 && a < 2 * T + CRUMBS + LATE) {
      const b = a - 2 * T - CRUMBS;
      put(s.x + side * (2 * TEAR + FAST * k * CRUMBS + LATE_ON * b), LAST, side, 3, o + 2);
      put(s.x + side * (2 * TEAR + SLOW * k * CRUMBS - LATE_BACK * b), LAST, -side, 3, o + 3);
    }
  }
  return out;
}

/** Where each crumb lies when it stops: [x, way] for each of the four, from the left. */
function rests(s: Shot): [number, number][] {
  const end = over(s) - 1e-6;
  return brood(s, end).map((p) => [p.x, p.way]);
}

/** The farthest any piece crawls on each side: the front edge of the fast crumb at its last. */
function reach(s: Shot): [number, number] {
  const k = pace(s);
  const far = 2 * TEAR + FAST * k * CRUMBS + (s.q![1]! >= 2 ? LATE_ON * LATE : 0);
  const w = (s.q![1]! >= 2 ? LAST : CRUMB)[0];
  return [inside(s, s.x - far, w) - w / 2, inside(s, s.x + far, w) + w / 2];
}

/** The re-formed heap's height at an age of the bread past its second tear (px). */
const heap = (b: number): number => REFORM_H[0] + (REFORM_H[1] - REFORM_H[0]) * ramp(b, 0, REFORM);

export const bane: Bane = {
  id: 'bane.maggot',
  kind: 'maggot',
  name: 'He breaks the bread',
  tell: TELL,
  make: (c) => {
    const x = Math.max(c.l + EDGE, Math.min(c.r - EDGE, c.aim));
    const floors: number[] = [];
    for (let d = -SPAN; d <= SPAN; d += GRAIN) floors.push(c.floor(Math.max(c.l, Math.min(c.r, x + d))));
    const k = 1 + PACE * c.rage;
    const T = GEN / k;
    const end = 2 * T + CRUMBS + (c.rage >= 2 ? LATE : 0);
    return [
      part(bane, { x, y: c.floor(x), life: end + STAY, ail: 'poison', q: [BREAD, c.rage, ...floors] }),
      part(bane, { x, y: c.floor(x), wait: 2 * T + REFORM, life: BURST + BURST_TAIL, ail: 'poison', q: [WHOLE, c.rage, ...floors] }),
    ];
  },
  hurt: (s, a) => {
    if (s.q![0] === WHOLE) {
      if (a >= BURST) return [];
      return [stand(s.x, s.y, BURST_W[s.q![1]! >= 1 ? 1 : 0], BURST_H)];
    }
    if (a >= over(s)) return [];
    const out: Box[] = brood(s, a).map((p) => stand(p.x, floorAt(s, p.x), p.w, p.h));
    const b = a - 2 * gen(s);
    if (b >= 0 && b < REFORM) out.push(stand(s.x, s.y, REFORM_W, heap(b)));
    return out;
  },
  until: (s) => (s.q![0] === WHOLE ? BURST : over(s)),
  look: (s, a, t) => (s.q![0] === WHOLE ? lookWhole(s, a) : lookBread(s, a, t)),
  light: (s, a) => {
    if (s.q![0] === WHOLE) {
      if (a < -0.35 || a >= BURST + 0.2) return [];
      if (a < 0) return [[s.x, s.y - 8, 26, 0.25 + 0.5 * ramp(a, -0.35, 0)]];
      // Full while it wounds; it drops the moment it stops.
      if (a < BURST) return [[s.x, s.y - 26, 62, 0.95]];
      return [[s.x, s.y - 14, 40, 0.4 * (1 - ramp(a, BURST, BURST + 0.2))]];
    }
    if (a < 0) {
      const k = 1 + a / s.wait;
      return [[s.x, s.y - 8, 30 + 14 * k, 0.25 + 0.45 * k]];
    }
    if (a >= over(s)) return [];
    return brood(s, a).slice(0, 4).map((p) => [p.x, floorAt(s, p.x) - p.h / 2, 18 + p.w, 0.4]);
  },
  sound: {
    tell: 'deepBell',
    strike: 'squelch',
    more: [
      { at: TEAR_SFX, sfx: 'squelch' },
      { at: HOME_SFX, sfx: 'squelch' },
      { at: BURST_SFX, sfx: 'hiss' },
    ],
  },
};

// ── What is seen ──

/** Wet trail laid along a stretch the pieces have crawled, from x0 to x1, the moment they finish it (age `at`). */
function trail(s: Shot, a: number, at: number, x0: number, x1: number, out: Glyph[]): void {
  const age = a - at;
  const len = Math.abs(x1 - x0);
  if (age < 0 || age >= TRAIL || len < 6) return;
  const n = len > TRAIL_LEN * 1.25 ? 2 : 1;
  const alpha = ramp(age, 0, 0.08) * (1 - ramp(age, TRAIL - 0.5, TRAIL));
  for (let i = 0; i < n; i++) {
    const x = Math.max(s.l + TRAIL_LEN / 2, Math.min(s.r - TRAIL_LEN / 2, x0 + ((i + 0.5) / n) * (x1 - x0)));
    out.push({ anim: 'maggot.trail', f: Math.min(2, frameAt(age, 2.5)), x, y: floorAt(s, x), flip: x1 < x0, alpha });
  }
}

function lookBread(s: Shot, a: number, t: number): Glyph[] {
  const out: Glyph[] = [];
  const T = gen(s);
  const end = over(s);
  const [farL, farR] = reach(s);
  // What the burst leaves, under everything: a ring of crushed grubs in a slick going dull as it soaks in.
  const sa = a - (2 * T + REFORM) - SLICK_AT;
  if (sa >= 0) {
    const fade = 1 - ramp(a, s.life - 0.8, s.life);
    out.push({ anim: 'maggot.slick', f: Math.min(5, frameAt(sa, 3)), x: s.x, y: s.y, alpha: Math.min(sa < 0.3 ? 1 : SLICK_A, fade) });
  }
  // The wet smear the pieces leave behind them, laid as each stretch is crawled, drying and fading.
  if (a >= 0) {
    const ends = rests(s);
    for (const [j, side] of [-1, 1].entries()) {
      const h = inside(s, s.x + side * TEAR, HALF[0]);
      trail(s, a, T, s.x, h, out);
      const q = inside(s, s.x + side * 2 * TEAR, QUARTER[0]);
      trail(s, a, 2 * T, h, q, out);
      trail(s, a, end, q, ends[j * 2]![0], out);
    }
  }
  // The warning: the sign burns in, the loaf heaves up through it, the sand is scored where it will tear and how far
  // the last crumb will crawl. All of it is plain from the first frame, brightens as the warning runs out, and burns
  // white in its last quarter second.
  const k = a < 0 ? 1 + a / s.wait : 1;
  const hot = a > -0.25 && a < 0;
  const flick = Math.floor(t * 9) % 2;
  const grow = ramp(k, 0, 0.55);
  // The blessing, under the pieces: burned in during the warning, smouldering while the halves are out, flaring as the
  // quarters come home, gone when the bread is whole.
  const home = 2 * T + REFORM;
  if (a < home) {
    const near = ramp(a, 2 * T - 0.45, 2 * T - 0.1);
    const flare = (a > 2 * T - 0.3 && a >= 0) || hot;
    const f = flare ? 2 + (Math.floor(t * 12) % 2) : Math.floor(t * 6) % 2;
    const alpha = a < 0 ? 0.7 + 0.3 * ramp(k, 0, 0.2) : 0.55 + 0.45 * near;
    out.push({ anim: 'maggot.sign', f, x: s.x, y: s.y, alpha });
  }
  const mark = (anim: string, x: number, flip: boolean, alpha: number): void => {
    if (alpha > 0.02) out.push({ anim, f: hot ? 2 : flick, x, y: floorAt(s, x), flip, alpha: Math.min(1, alpha) });
  };
  for (const side of [-1, 1]) {
    const flip = side < 0;
    // A tear in the sand at each tear point, gone as it tears.
    for (const [n, when] of [[1, T], [2, 2 * T]] as const) {
      const x = inside(s, s.x + side * TEAR * n, 8);
      const fade = a < 0 ? ramp(k, 0, 0.18) : 1 - ramp(a, when - 0.12, when);
      mark('maggot.tick', x, flip, fade * (0.75 + 0.25 * grow) * (a < 0 ? 1 : 0.85));
    }
    // A crozier at the farthest reach, until the crumbs are down.
    const fa = a < 0 ? ramp(k, 0.05, 0.3) : 1 - ramp(a, end - 0.2, end + 0.2);
    mark('maggot.bracket', side < 0 ? farL : farR, flip, fa * (0.7 + 0.3 * grow) * (a < 0 ? 1 : 0.85));
  }
  if (a < 0) {
    // The loaf, a lump from the first frame, heaving up by the share of the warning, and breathing once it is up.
    const f = k < 0.75 ? Math.min(4, Math.floor((k / 0.75) * 5)) : 5 + (Math.floor(t * 7) % 2);
    out.push({ anim: 'maggot.rise', f, x: s.x, y: s.y });
    return out;
  }
  // Each tear: wet strings across the rip, grubs spilled. The last tears follow their two crumbs apart.
  const k2 = pace(s);
  const tears: [number, number][] = [[0, s.x]];
  for (const side of [-1, 1]) {
    tears.push([T, inside(s, s.x + side * TEAR, QUARTER[0])]);
    const b = Math.max(0, a - 2 * T);
    tears.push([2 * T, inside(s, s.x + side * (2 * TEAR + ((FAST + SLOW) / 2) * k2 * b), CRUMB[0])]);
  }
  for (const [when, x] of tears) {
    const b = a - when;
    if (b >= 0 && b < 0.3) out.push({ anim: 'maggot.tear', f: frameAt(b, 20), x, y: floorAt(s, x), flip: x < s.x });
  }
  if (a < end) {
    for (const p of brood(s, a)) {
      const anim = p.gen === 0 ? 'maggot.half' : p.gen === 1 ? 'maggot.quarter' : 'maggot.crumb';
      out.push({ anim, f: frameAt(t + p.id * 0.29, p.gen === 0 ? 10 : p.gen === 1 ? 12 : 14), x: p.x, y: floorAt(s, p.x), flip: p.way < 0 });
    }
    // The two quarters that came home heap up again on the blessing.
    const b = a - 2 * T;
    if (b >= 0 && b < REFORM) out.push({ anim: 'maggot.heap', f: Math.min(2, frameAt(b, 20)), x: s.x, y: s.y });
    return out;
  }
  // The crumbs burrow where they stopped, and the dimples close.
  const b = a - end;
  for (const [i, [x, way]] of rests(s).entries()) {
    const at = b - (i % 2) * 0.06;
    if (at < 0) continue;
    out.push({ anim: 'maggot.burrow', f: Math.min(4, frameAt(at, 10)), x, y: floorAt(s, x), flip: way < 0, alpha: 1 - ramp(at, STAY - 1.3, STAY - 0.15) });
  }
  return out;
}

function lookWhole(s: Shot, a: number): Glyph[] {
  // It bursts: a white column, a fountain of grubs, standing as long as it wounds (frames 0 to 4); from frame 5 on it is
  // breaking, dull and falling, so what looks deadly is what wounds. The slick it leaves is drawn by the bread.
  if (a < 0 || a >= BURST_SHOW) return [];
  return [{ anim: 'maggot.burst', f: frameAt(a, 20), x: s.x, y: s.y }];
}
