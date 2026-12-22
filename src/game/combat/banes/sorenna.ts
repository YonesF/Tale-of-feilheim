/**
 * Sorenna's bane (T-165): it has been holding its breath. The sky she stopped has not breathed in an age. Her hour hand
 * falls out of the dial and stabs into the sand as a pole, and the sky's lung, a lattice of calcified star-eyes strung on
 * wet grey membrane, takes one ragged breath around it: out, held, in with a gasp, and half out again before it dies with
 * its breath held. The lattice only ever dilates about the pole, so every gap in it moves at its own speed: the gap by
 * the pole shuts on the gasp, the next one never stands still and must be ridden, and the last star can be hopped
 * (nothing hangs over it). Under the cage stars keep your feet on the sand.
 *
 * Every rage shares one timeline (out, held, gasp, half out, held: END 2.3 s), so its sounds land alike; rage scales only
 * how wide it breathes (GMAX, G2), how many stars hang low (N) and how many in the cage (CAGE).
 *
 * The shape: the clot on the pole (a box that narrows as the lattice spreads), a low row of star-eyes at the pole ±
 * j·g(a), and a high row (the cage) at the pole ± h·g(a), g(a) the spacing of the breath. Its pictures are
 * scripts/banes/sorenna.mjs.
 */
import type { Shot } from '../arts.ts';
import type { Box } from '../types.ts';
import { about, frameAt, part, ramp, stand, type Bane, type Glyph } from '../bane.ts';

/** The spacing the warning's ghost lattice starts clenched at (px), and the spacing it has bloomed to as it strikes. */
const GK = 14;
const G0 = 30;
/** How far apart the stars are at the top of the first breath, by rage (px). */
const GMAX = [50, 54, 58] as const;
/** How deep the second, last half-breath goes, by rage (px): gentle at rage 0, as deep as the first at rage 2. */
const G2 = [42, 50, 58] as const;
/** Low stars on each side of the pole, by rage (with CAGE, GMAX and G2 the only things rage changes). */
const N = [2, 3, 3] as const;
/** The cage stars, at these multiples of the spacing from the pole, by rage: over the gap by the pole, and the next. */
const CAGE = [[-0.5, 0.5], [-1.5, -0.5, 0.5, 1.5], [-1.5, -0.5, 0.5, 1.5]] as const;
/** The breath (s after the warning): out (GMAX), held, in with a gasp (back to G0), out again (G2), held; then it dies. */
const OUT = 0.8;
const HOLD = 0.3;
const IN = 0.55;
const OUT2 = 0.5;
const HOLD2 = 0.15;
/** When the lattice stops wounding (s): the end of the breath. */
const END = OUT + HOLD + IN + OUT2 + HOLD2;
/** The aftermath, harmless (s): stars calcify (CALC) and drop as husks, starspit stains steam and fade. */
const CALC = 0.3;
const AFTER = 2.0;
/** How hard the husks fall (px/s²), how long they lie split before they are stains (s), and how long the stains last (s). */
const FALL = 950;
const LIE = 0.2;
const STAIN = 1.3;
/** The clot's half-width (px) is CLOT0 plus CLOT_K of how far the lattice is short of its widest. */
const CLOT0 = 6;
const CLOT_K = 0.5;
/** The low row: star boxes STAR_W x STAR_H standing LOW_LIFT off the sand; the cage row's boxes CAGE_W square, centred CAGE_Y up. */
const STAR_W = 12;
const STAR_H = 14;
const LOW_LIFT = 7;
const CAGE_W = 12;
const CAGE_Y = 48;
/** Middle of the low row above the sand (px): where the stars, strands and the low band hang. */
const LOW_Y = LOW_LIFT + STAR_H / 2;
/** A star whose middle is closer than this to a wall is not there (px): it bursts on the wall. */
const WALL = 6;
/** The pole keeps this much room past two full spacings from either wall (px). */
const ROOM = 12;
/** The pole is planted this far from the wanderer, toward the middle of the ring (px), so they start inside the clot. */
const BESIDE = 18;
/** The warning (shares of it): the bands print in [0, PRINT]; the ghost lattice blooms from GK to G0 in BLOOM; the ghost
 *  stars light at LIT; the high band hands over to the cage's ghosts at CAGE_IN; everything flares in the last HOT s. */
const PRINT = 0.2;
const BLOOM = [0.15, 0.85] as const;
const LIT = 0.6;
const CAGE_IN = 0.7;
const HOT = 0.15;
/** The end caps of the bands stand this far past the last star's middle (px): its half-width. */
const CAP = 6;
/** Pictures (scripts/banes/sorenna.mjs): the clot's widths by frame, the strand's spans by frame, the band tile lengths. */
const CLOT_W = [12, 18, 24, 30, 36, 42] as const;
const SPANS = [14, 21, 28, 35, 42, 49, 56] as const;
/** Each strand picture spans two gaps (pole to star 1 to star 2); after SPANS come the torn ones, one per rage. */
const TORN = SPANS.length;
/** The band picture's frame that is only the wet lip at its end, kept as the mark of the reach once the breath is out. */
const LIP = 8;
/** The high band is printed fainter than the low (a share of its alpha), so it never looks like a ledge to stand on. */
const HIGH_A = 0.6;
/** In the breath the low band withdraws outward into its two lips over BAND_OUT s; they stay at LIP_A. */
const BAND_OUT = 0.25;
const LIP_A = 0.7;
/** After the breath: what was still lit (lips, strands, star lights) dies over FADE s; the stains fade over their last STAIN_FADE s. */
const FADE = 0.15;
const STAIN_FADE = 0.8;
const TILE = 32;
const TILES = 4;
/** The breath's burst plays at 16 fps for 8 frames, the gasp at 12 for 6. */
const BURST = 0.5;
/** Floors are read every SAMPLE px across the whole reach once, at the cast. */
const SAMPLE = 16;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (v: number, a: number, b: number): number => {
  const u = ramp(v, a, b);
  return u * u * (3 - 2 * u);
};

/** q: [pole, rage index, first floor sample's x, hand leans to (-1, 1), floors...]. */
const pole = (s: Shot): number => s.q![0]!;
const rk = (s: Shot): 0 | 1 | 2 => s.q![1]! as 0 | 1 | 2;
function ground(s: Shot, x: number): number {
  const q = s.q!;
  return q[4 + clamp(Math.round((x - q[2]!) / SAMPLE), 0, q.length - 5)]!;
}

/** The breath's segments [from, to, seconds], by rage. */
const BREATH = (k: 0 | 1 | 2): [number, number, number][] => [
  [G0, GMAX[k], OUT],
  [GMAX[k], GMAX[k], HOLD],
  [GMAX[k], G0, IN],
  [G0, G2[k], OUT2],
  [G2[k], G2[k], HOLD2],
];
/** The lattice's spacing at age a >= 0 (px). */
function gap(k: 0 | 1 | 2, a: number): number {
  let t = Math.max(0, a);
  let g = G0;
  for (const [from, to, d] of BREATH(k)) {
    if (t <= d) return from + (to - from) * smooth(t, 0, d);
    t -= d;
    g = to;
  }
  return g;
}
/** The ghost lattice's spacing in the warning, k from 0 to 1. */
const ghostGap = (k: number): number => GK + (G0 - GK) * smooth(k, BLOOM[0], BLOOM[1]);
/** The clot's half-width at spacing g. */
const clotHalf = (k: 0 | 1 | 2, g: number): number => CLOT0 + CLOT_K * Math.max(0, GMAX[k] - g);
/** The clot picture that holds a clot of half-width hw. */
const clotFrame = (hw: number): number => {
  const i = CLOT_W.findIndex((w) => w >= 2 * hw);
  return i < 0 ? CLOT_W.length - 1 : i;
};
/** Where the low stars are (multiples of g), and the cage's. */
const lows = (k: 0 | 1 | 2): number[] => Array.from({ length: 2 * N[k] }, (_, i) => (i < N[k] ? -(i + 1) : i - N[k] + 1));
/** The reach of the low band and the high band from the pole (px), to the outer edge of the last star. */
const lowReach = (k: 0 | 1 | 2): number => N[k] * GMAX[k] + CAP;
const highReach = (k: 0 | 1 | 2): number => Math.max(...CAGE[k].map(Math.abs)) * GMAX[k] + CAP;
/** Whether a star at x is between the walls. */
const inside = (s: Shot, x: number): boolean => x >= s.l + WALL && x <= s.r - WALL;
/** Its strand picture for a span. */
const spanFrame = (len: number): number => {
  let best = 0;
  SPANS.forEach((v, i) => {
    if (Math.abs(v - len) < Math.abs(SPANS[best]! - len)) best = i;
  });
  return best;
};

/** A band of the warning from the pole to `reach` on both sides, `y` its middle, its tiles growing out to `grown`;
 *  `len` overrides the tile's length (0: the lip alone). */
function band(s: Shot, grown: number, reach: number, y: number, hot: boolean, alpha: number, out: Glyph[], len?: number): void {
  const P = pole(s);
  if (grown <= 0) return;
  const L = len ?? Math.min(TILES * TILE, Math.ceil(grown / TILE) * TILE);
  const f = L <= 0 ? LIP : L / TILE - 1 + (hot ? TILES : 0);
  for (const w of [-1, 1]) out.push({ anim: 'sorenna.band', f, x: P + w * grown, y, flip: w < 0, alpha });
  // Past one tile's length the middle is left bare: an open span covers it.
  if (grown > TILES * TILE - TILE / 2 && reach > TILES * TILE) out.push({ anim: 'sorenna.span', f: hot ? 1 : 0, x: P, y, alpha });
}

export const bane: Bane = {
  id: 'bane.sorenna',
  kind: 'sorenna',
  name: 'It has been holding its breath',
  tell: 1.1,
  make: (c) => {
    const k = clamp(Math.round(c.rage), 0, 2) as 0 | 1 | 2;
    const d = Math.sign((c.l + c.r) / 2 - c.aim) || c.dir;
    const lo = c.l + 2 * GMAX[k] + ROOM;
    const hi = c.r - 2 * GMAX[k] - ROOM;
    const P = lo <= hi ? clamp(c.aim + d * BESIDE, lo, hi) : (c.l + c.r) / 2;
    const reach = lowReach(k) + SAMPLE;
    const first = P - reach;
    const floors = Array.from({ length: Math.ceil((2 * reach) / SAMPLE) + 1 }, (_, i) => c.floor(first + i * SAMPLE));
    return [part(bane, { x: P, y: c.floor(P), life: END + AFTER, q: [P, k, first, c.x < P ? -1 : 1, ...floors] })];
  },
  hurt: (s, a) => {
    if (a < 0 || a > END) return [];
    const k = rk(s);
    const P = pole(s);
    const g = gap(k, a);
    const hw = clotHalf(k, g);
    const out: Box[] = [stand(P, ground(s, P) - LOW_LIFT, 2 * hw, STAR_H)];
    for (const j of lows(k)) {
      const x = P + j * g;
      if (inside(s, x)) out.push(stand(x, ground(s, x) - LOW_LIFT, STAR_W, STAR_H));
    }
    for (const h of CAGE[k]) {
      const x = P + h * g;
      if (inside(s, x)) out.push(about(x, ground(s, x) - CAGE_Y, CAGE_W, CAGE_W));
    }
    return out;
  },
  until: () => END,
  look: (s, a, t) => {
    const out: Glyph[] = [];
    const k = rk(s);
    const P = pole(s);
    const F = ground(s, P);
    const lean = s.q![3]! < 0;

    if (a < 0) {
      // The warning: the hand stabs in, the clot swells on it, the bands print outward like breath on glass, and the
      // ghost lattice blooms open from a clenched knot to where it will be when it breathes.
      const kk = 1 + a / s.wait;
      const hot = a > -HOT;
      const grow = smooth(kk, 0, PRINT);
      const pulse = 0.82 + 0.18 * Math.sin(t * (6 + 10 * kk));
      band(s, lowReach(k) * grow, lowReach(k), F - LOW_Y, hot, hot ? 1 : pulse, out);
      if (kk < CAGE_IN) band(s, highReach(k) * grow, 0, F - CAGE_Y, false, HIGH_A * pulse * (1 - 0.6 * ramp(kk, CAGE_IN - 0.08, CAGE_IN)), out);
      const g = ghostGap(kk);
      const star = hot ? 2 : kk >= LIT ? 1 : 0;
      for (const w of [-1, 1]) out.push({ anim: 'sorenna.strand', f: spanFrame(g), x: P, y: F - LOW_Y, flip: w < 0, alpha: 0.5 + 0.4 * kk });
      const hw = clotHalf(k, G0);
      out.push({ anim: 'sorenna.hilum', f: Math.round(clotFrame(hw) * smooth(kk, 0.02, 0.9)), x: P, y: F, flip: lean, alpha: ramp(kk, 0, 0.04) });
      for (const j of lows(k)) {
        const x = P + j * g;
        if (inside(s, x)) out.push({ anim: 'sorenna.star', f: star, x, y: ground(s, x) - LOW_Y });
      }
      if (kk >= CAGE_IN)
        for (const h of CAGE[k]) {
          const x = P + h * g;
          if (inside(s, x)) out.push({ anim: 'sorenna.star', f: star, x, y: ground(s, x) - CAGE_Y, alpha: ramp(kk, CAGE_IN, CAGE_IN + 0.06) });
        }
      return out;
    }

    if (a <= END) {
      // The breath. The low band withdraws outward into its two wet lips, which keep marking how far it reaches; the
      // clot narrows as the lattice spreads and swells again in the held breath before the gasp; the eyes roll, out of
      // step, and bulge as it gasps.
      const g = gap(k, a);
      const gasping = a > OUT + HOLD && a < OUT + HOLD + IN;
      const left = 1 - ramp(a, 0, BAND_OUT);
      const full = Math.min(TILES, Math.ceil(lowReach(k) / TILE));
      band(s, lowReach(k), 0, F - LOW_Y, false, LIP_A + (0.75 - LIP_A) * left, out, TILE * Math.ceil(full * left));
      for (const w of [-1, 1]) out.push({ anim: 'sorenna.strand', f: spanFrame(g), x: P, y: F - LOW_Y, flip: w < 0 });
      const held = a > OUT + HOLD * 0.35 && a <= OUT + HOLD ? 1 : 0;
      out.push({ anim: 'sorenna.hilum', f: Math.min(CLOT_W.length - 1, clotFrame(clotHalf(k, g)) + held), x: P, y: F, flip: lean });
      const eye = (i: number): number => (gasping ? 7 : 3 + ((frameAt(a, 10) + i * 3) % 4));
      lows(k).forEach((j, i) => {
        const x = P + j * g;
        if (inside(s, x)) out.push({ anim: 'sorenna.star', f: eye(i), x, y: ground(s, x) - LOW_Y });
      });
      CAGE[k].forEach((h, i) => {
        const x = P + h * g;
        if (inside(s, x)) out.push({ anim: 'sorenna.star', f: eye(i + 1), x, y: ground(s, x) - CAGE_Y });
      });
      // The exhale bursts out of the clot at the strike and again on the half-breath; the gasp sucks back in.
      const second = OUT + HOLD + IN;
      if (a < BURST) out.push({ anim: 'sorenna.breath', f: frameAt(a, 16), x: P, y: F, flip: lean });
      else if (a >= OUT + HOLD && a < OUT + HOLD + BURST) out.push({ anim: 'sorenna.gasp', f: frameAt(a - OUT - HOLD, 12), x: P, y: F });
      else if (a >= second && a < second + BURST) out.push({ anim: 'sorenna.breath', f: frameAt(a - second, 16), x: P, y: F, flip: !lean });
      return out;
    }

    // The aftermath: it dies with its breath held. The stars calcify where they hang, crack and drop to the sand as husks,
    // split, and leave starspit that steams away; the strands tear; the clot withers and the hand is drawn back up.
    const u = a - END;
    const g = gap(k, END);
    const gone = ramp(u, 0, 0.7);
    out.push({ anim: 'sorenna.hilum', f: Math.max(0, Math.round(clotFrame(clotHalf(k, g)) * (1 - gone))), x: P, y: F - 26 * gone * gone, flip: lean, alpha: 1 - gone });
    // The lips die with the breath, a beat after it.
    if (u < FADE) band(s, lowReach(k), 0, F - LOW_Y, false, LIP_A * (1 - u / FADE), out, 0);
    if (u < 0.6) for (const w of [-1, 1]) out.push({ anim: 'sorenna.strand', f: TORN + k, x: P, y: F - LOW_Y, flip: w < 0, alpha: 1 - ramp(u, 0.1, 0.6) });
    const husk = (x: number, up: number): void => {
      const f = ground(s, x);
      const rest = f - 8;
      const y0 = f - up;
      const drop = Math.sqrt((2 * Math.max(0, rest - y0)) / FALL);
      if (u < CALC) {
        out.push({ anim: 'sorenna.husk', f: Math.min(3, Math.floor((u / CALC) * 4)), x, y: y0 });
        return;
      }
      const v = u - CALC;
      if (v < drop) {
        out.push({ anim: 'sorenna.husk', f: 4 + Math.min(1, Math.floor((v / Math.max(drop, 0.01)) * 2)), x, y: Math.min(rest, y0 + 0.5 * FALL * v * v) });
        return;
      }
      const w = v - drop;
      if (w < LIE) {
        out.push({ anim: 'sorenna.husk', f: 6 + (w > LIE / 2 ? 1 : 0), x, y: rest });
        return;
      }
      const z = w - LIE;
      if (z < STAIN) out.push({ anim: 'sorenna.stain', f: Math.min(5, Math.floor((z / STAIN) * 6)), x, y: f, alpha: 1 - ramp(z, STAIN - STAIN_FADE, STAIN) });
    };
    for (const j of lows(k)) {
      const x = P + j * g;
      if (inside(s, x)) husk(x, LOW_Y);
    }
    for (const h of CAGE[k]) {
      const x = P + h * g;
      if (inside(s, x)) husk(x, CAGE_Y);
    }
    return out;
  },
  light: (s, a) => {
    const k = rk(s);
    const P = pole(s);
    const F = ground(s, P);
    if (a < 0) {
      const kk = 1 + a / s.wait;
      return [[P, F - LOW_Y, 30, 0.25 + 0.45 * kk]];
    }
    if (a > END) {
      // A last gasp of light as it dies, then the stars' lights go out a beat later than the breath.
      const u = a - END;
      const g = gap(k, END);
      const out: [number, number, number, number][] = [[P, F - LOW_Y, u < 0.06 ? 46 : 40, u < 0.06 ? 0.95 : 0.7 * (1 - ramp(u, 0.06, 0.6))]];
      const fade = 0.5 * (1 - ramp(u, 0, FADE));
      if (fade > 0) {
        for (const j of lows(k)) if (inside(s, P + j * g)) out.push([P + j * g, F - LOW_Y, 22, fade]);
        for (const h of CAGE[k]) if (inside(s, P + h * g)) out.push([P + h * g, F - CAGE_Y, 22, fade]);
      }
      return out;
    }
    const g = gap(k, a);
    const out: [number, number, number, number][] = [[P, F - LOW_Y, 40, 0.7]];
    for (const j of lows(k)) if (inside(s, P + j * g)) out.push([P + j * g, F - LOW_Y, 22, 0.5]);
    for (const h of CAGE[k]) if (inside(s, P + h * g)) out.push([P + h * g, F - CAGE_Y, 22, 0.5]);
    return out;
  },
  sound: {
    tell: 'hiss',
    strike: 'gust',
    more: [
      // The hand's wet crack as it stabs into the sand, just after the warning's hiss begins.
      { at: -0.95, sfx: 'thud' },
      { at: OUT, sfx: 'undertow' },
      { at: OUT + HOLD + IN, sfx: 'gust' },
      { at: END, sfx: 'crumble' },
      // The low husks land, then the cage's.
      { at: END + CALC + 0.12, sfx: 'squelch' },
      { at: END + CALC + 0.3, sfx: 'squelch' },
    ],
  },
};
