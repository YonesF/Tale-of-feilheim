/**
 * The Eyeless Sun's bane (T-165): the last one who looked. It raises the last wanderer who looked at it, a statue now,
 * hands clawed at its face, eyes boiled to white stone, and throws its halo up as a false sun. At noon the whole ring
 * burns but that statue's shadow, which swings across the sand like the hand of a sundial; at noon itself the statue
 * weeps molten gold down its face, so the wanderer who hid in front of it must step round behind it as the shade
 * comes round.
 *
 * What hurts is the light: the ring left and right of the shade from the sand to TOP, the air over the statue's head,
 * and the air over the shadow's wedge in three steps that follow its slope but never come below HEAD (stand anywhere
 * on the violet and you are safe; a jump in the shade burns); from noon on also the molten gold at the statue's face,
 * which the statue marks early in the warning with a thread of gold to the sand and pours well before. The shade's
 * wedge is drawn a frame at a time (scripts/banes/seraph.mjs), and where it hurts steps with those frames. The statue,
 * the sun, the dial of eye-stalks, the blisters and the scorch are only to be looked at.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, type Bane, type Glyph } from '../bane.ts';

const { PI, cos, sin, tan, max, min, round, floor, abs } = Math;
const DEG = PI / 180;

/** The statue (px): half its width and its height. Its shadow is cast from the top of its far side. */
const HW = 10;
const H = 40;
/** How far beyond the wanderer the statue rises (px), by rage. Further means more walking in the warning. */
const AWAY = [40, 48, 56];
/** How long the false sun takes to cross from its rising to its setting (s), by rage: the burn. */
const CROSS = [1.6, 1.475, 1.35];
/** Its elevation when it ignites (deg), by rage; it sets at 180 minus this. Higher: a shorter shade to start in. */
const DAWN = [45, 48.5, 52];
/** How high the light burns over the sand (px): far over any jump from the floor. */
const TOP = 104;
/** Over the shade's wedge the light never comes lower than this (px): just over a standing wanderer's head (21). */
const HEAD = 22;
/** The statue's weeping, before noon (s before T/2): the gold brims at its eyes, then pours (the pour hurts from T/2). */
const BRIM = 0.6;
const POUR = 0.35;
/** The shadow is drawn at 8 elevations from 45 deg to noon (frame 8, no wedge at all): its length at each (px). */
const STEPS = 8;
const LEN = Array.from({ length: STEPS + 1 }, (_, i) => (i === STEPS ? 0 : H / tan((45 + (i * 45) / STEPS) * DEG)));
/** The molten gold at the statue's face from noon on (px from its middle toward its face, and how high). */
const POUR_IN = 3;
const POUR_OUT = 12;
const POUR_UP = 20;
/** The light's tiles (px wide; scripts/banes/seraph.mjs) and how many at most: a ring wider than that burns round the statue. */
const TILE = 96;
const MOST_TILES = 7;
/** What is left after (s): scorch, the shade's pale print, the cinders of the sun, the rubble. It does not wound. */
const AFTER = 2.0;
/** How long a blister takes to swell, burst and smoke (s) before another rises somewhere else. */
const BLISTER = 0.62;
/** How far up the sun hangs from the statue's foot (px), on its arc. */
const ARC = 112;
/** The sun is kept this far inside the walls (px), so its whole disc and rays hang in the ring. */
const SUN_IN = 22;

/** The numbers make() keeps in q. */
const Q = { side: 0, cross: 1, dawn: 2, from: 3, to: 4, tiles: 5, bx: 6, by: 7, twitch: 8 } as const;
const qOf = (s: { q?: number[] }, k: number, d = 0): number => s.q?.[k] ?? d;

/** The sun's elevation at age a (rad from the rising side's horizon), 0 to PI. */
const sunAt = (s: { q?: number[] }, a: number): number => {
  const d = qOf(s, Q.dawn, 45) * DEG;
  return d + (PI - 2 * d) * Math.max(0, Math.min(1, a / qOf(s, Q.cross, 1.6)));
};
/** The wedge frame at age a (0 at 45 deg .. 8 at noon), and the way its shadow falls (-1 or 1). */
function wedgeAt(s: { q?: number[] }, a: number): { i: number; way: number } {
  const p = sunAt(s, a);
  const e = min(p, PI - p) / DEG;
  const i = Math.max(0, min(STEPS, round(((e - 45) * STEPS) / 45)));
  const side = qOf(s, Q.side, 1);
  // Before noon the sun is on its rising side and the shadow falls the other way; after, the other way round.
  return { i, way: p < PI / 2 ? -side : side };
}
/** A box between two xs (either order), from y0 up to y1 over the sand at fl (heights in px over it). */
const span = (x0: number, x1: number, fl: number, lo: number, hi: number): Box => ({ x: min(x0, x1), y: fl - hi, w: abs(x1 - x0), h: hi - lo });

export const bane: Bane = {
  id: 'bane.seraph',
  kind: 'seraph',
  name: 'The last one who looked',
  tell: 1.1,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, round(c.rage)));
    const w = c.dir;
    const away = AWAY[rage]!;
    // The statue rises beyond the wanderer; against a wall, before them; never on top of the Eyeless Sun.
    let xs = c.aim + w * away;
    if (xs < c.l + 24 || xs > c.r - 24) xs = c.aim - w * away;
    if (abs(xs - c.x) < 40) xs = c.x + w * 40;
    xs = round(Math.max(c.l + 16, Math.min(c.r - 16, xs)));
    const side = xs >= c.x ? 1 : -1;
    // The light's tiles: across the whole ring, or round the statue if the ring is wider than they reach.
    const n = min(MOST_TILES, Math.ceil((c.r - c.l) / TILE));
    const mid = n * TILE >= c.r - c.l ? (c.l + c.r) / 2 : Math.max(c.l + (n * TILE) / 2, Math.min(c.r - (n * TILE) / 2, xs));
    const from = round(mid - (n * TILE) / 2);
    return [
      part(bane, {
        x: xs, y: c.floor(xs), life: CROSS[rage]! + AFTER, dmg: 1, ail: 'dark',
        q: [side, CROSS[rage]!, DAWN[rage]!, from, from + n * TILE, n, round(c.x), round(c.y - c.h * 0.86), floor(roll(c.seed, 3) * 97)],
      }),
    ];
  },
  until: (s) => qOf(s, Q.cross, 1.6),
  hurt: (s, a) => {
    const T = qOf(s, Q.cross, 1.6);
    if (a < 0 || a >= T) return [];
    const fl = s.y, xs = s.x;
    const L = max(s.l, qOf(s, Q.from, s.l)), R = min(s.r, qOf(s, Q.to, s.r));
    const { i, way } = wedgeAt(s, a);
    const g = LEN[i]!;
    const near = xs + way * HW;
    const tip = near + way * g;
    const back = xs - way * HW;
    const lo = min(back, tip), hi = max(back, tip);
    const out: Box[] = [];
    // Every box kept between the walls (and the light's tiles); one left with no width is dropped.
    const put = (x0: number, x1: number, low: number): void => {
      const a0 = Math.max(L, min(x0, x1)), a1 = min(R, max(x0, x1));
      if (a1 - a0 > 0.5) out.push(span(a0, a1, fl, low, TOP));
    };
    // The burning ring either side of the shade.
    put(L, lo, 0);
    put(hi, R, 0);
    // The light over the statue's head and over the wedge, stepping down with its slope.
    // No step falls below HEAD: anywhere on the violet a standing wanderer is safe; a jump in it burns.
    if (g >= 6) {
      put(back, near + (way * g) / 3, H);
      put(near + (way * g) / 3, near + (way * 2 * g) / 3, max((2 * H) / 3, HEAD));
      put(near + (way * 2 * g) / 3, tip, max(H / 3, HEAD));
    } else put(back, tip, H);
    // From noon the statue weeps molten gold down its face, toward the Eyeless Sun.
    if (a >= T / 2) {
      const f = -qOf(s, Q.side, 1);
      const a0 = Math.max(L, min(xs + f * POUR_IN, xs + f * POUR_OUT)), a1 = min(R, max(xs + f * POUR_IN, xs + f * POUR_OUT));
      if (a1 - a0 > 0.5) out.push(span(a0, a1, fl, 0, POUR_UP));
    }
    return out;
  },
  look: (s, a, t) => {
    const T = qOf(s, Q.cross, 1.6);
    const side = qOf(s, Q.side, 1);
    const twitch = qOf(s, Q.twitch);
    const fl = s.y, xs = s.x;
    const from = qOf(s, Q.from, s.l), n = qOf(s, Q.tiles, 6);
    const face = -side;
    const out: Glyph[] = [];
    // Blisters swell and burst on the burning sand, away from where the shade sweeps; once the light is out, the last
    // of them only smoke (from 'smoke', the age the light went out).
    const blisters = (a: number, smoke: number): void => {
      for (let b = 0; b < 4; b++) {
        const at = (smoke || a) + b * 0.17 + roll(twitch, b) * 0.1;
        const cyc = floor(at / BLISTER);
        const age = smoke ? 0.25 + (a - smoke) : at - cyc * BLISTER;
        const L = max(s.l, from) + 12, R = min(s.r, from + n * TILE) - 12;
        let x = L + roll(twitch + cyc * 7, b * 3 + 1) * (R - L);
        if (abs(x - xs) < 62) x = xs + (x < xs ? -1 : 1) * (62 + roll(cyc, b) * 30);
        if (x < L || x > R) continue;
        out.push({ anim: 'seraph.blister', f: min(5, frameAt(age, 12)), x: round(x), y: fl, alpha: smoke ? 1 - ramp(a - smoke, 0.3, 0.8) : 1 });
      }
    };
    // shimmer: in the burn, tiles side by side take its two shimmers turn about (their sores differ), so no row of
    // them repeats every tile.
    const tiles = (f: number, alpha: number, flip = false, shimmer = -1): void => {
      for (let k = 0; k < n; k++) {
        const g = shimmer < 0 ? f : f + ((shimmer + k) % 2);
        out.push({ anim: 'seraph.glare', f: g, x: from + TILE / 2 + k * TILE, y: fl, alpha, flip });
      }
    };
    const statue = (f: number, alpha = 1): void => {
      out.push({ anim: 'seraph.statue', f, x: xs, y: fl, flip: face > 0, alpha });
    };
    const sunXY = (p: number): [number, number] => [
      Math.max(s.l + SUN_IN, Math.min(s.r - SUN_IN, xs + side * ARC * cos(p))),
      fl - ARC * sin(p),
    ];
    if (a < 0) {
      // The warning: the statue claws up out of the sand, the halo lifts off the Eyeless Sun and goes to hang low on the
      // far side, the heat climbs from the sand to the light's ceiling, the dial of eye-stalks opens round the statue's
      // foot and the first shade lies ghosted where it will be at the strike.
      const k = 1 + a / s.wait;
      const since = a + s.wait;
      tiles(min(3, floor(k * 4)), 0.85 + 0.15 * k);
      // The dial's eyes look the way the statue faces: toward the wanderer.
      out.push({ anim: 'seraph.dial', f: since < 0.1 ? 0 : since < 0.24 ? 1 : k < 0.6 ? 2 : 3, x: xs, y: fl, flip: face > 0 });
      if (since > 0.16) {
        const { i, way } = wedgeAt(s, 0);
        out.push({ anim: 'seraph.shade', f: i, x: xs, y: fl, flip: way < 0, alpha: 0.45 + 0.5 * ramp(k, 0.15, 0.85) });
      }
      statue(since < 0.07 ? 0 : since < 0.15 ? 1 : k < 0.86 ? 2 : 3);
      const [ex, ey] = sunXY(sunAt(s, 0));
      const bx = qOf(s, Q.bx, xs), by = qOf(s, Q.by, fl - 60);
      const u = ramp(k, 0.08, 0.7);
      const e = 1 - (1 - u) ** 3;
      // It arcs up off the Eyeless Sun's head and over, then hangs, shivering hotter.
      const x = bx + (ex - bx) * e;
      const y = by + (ey - by) * e - 46 * sin(PI * u);
      out.push({ anim: 'seraph.sun', f: k < 0.45 ? floor(t * 10) % 2 : k < 0.86 ? 2 : 3, x, y });
      return out;
    }
    if (a < T) {
      // Noon: white light falls through the whole ring in shafts that lean with the sun, the sand blisters and pops,
      // the shade swings round the statue, the statue crazes and at noon weeps molten gold.
      const p = sunAt(s, a);
      const e = min(p, PI - p) / DEG;
      const lean = Math.max(0, min(3, round((e - 45) / 15)));
      const sunSide = p < PI / 2 ? side : -side;
      tiles(4 + lean * 2, 1, sunSide > 0, frameAt(a, 9) + (twitch & 1));
      // Watching, and now and then all the eyes twitch at once.
      out.push({ anim: 'seraph.dial', f: (frameAt(a, 7) + twitch) % 4 === 1 ? 5 : 4, x: xs, y: fl, flip: face > 0 });
      const { i, way } = wedgeAt(s, a);
      out.push({ anim: 'seraph.shade', f: i, x: xs, y: fl, flip: way < 0 });
      statue(a < T / 2 - BRIM ? 3 : a < T / 2 - POUR ? 4 : 5 + (frameAt(a, 8) % 2));
      blisters(a, 0);
      const [x, y] = sunXY(p);
      out.push({ anim: 'seraph.sun', f: a < 0.06 ? 4 : a < 0.12 ? 5 : 6 + (frameAt(a, 10) % 2), x, y });
      return out;
    }
    // After: the light goes out at once; the sand is scorched glassy brown but for the pale print of the shade's
    // sweep; the sun gutters and drops as cinders; the statue cracks, slumps to rubble and an eye rolls out.
    const d = a - T;
    const fade = 1 - ramp(d, AFTER - 0.8, AFTER);
    tiles(d < 0.1 ? 12 : d < 0.3 ? 13 : d < 0.9 ? 14 : 15, fade);
    out.push({ anim: 'seraph.dial', f: 6, x: xs, y: fl, flip: face > 0, alpha: 1 - ramp(d, 0.2, 0.9) });
    out.push({ anim: 'seraph.shade', f: 9, x: xs, y: fl, alpha: fade });
    out.push({ anim: 'seraph.shade', f: 9, x: xs, y: fl, flip: true, alpha: fade });
    // The rubble and its rolled-out eye stay whole longest: the last thing left to look at.
    statue(d < 0.12 ? 7 : d < 0.35 ? 8 : 9, 1 - ramp(d, AFTER - 0.4, AFTER));
    if (d < 0.8) blisters(a, T);
    const [x, y] = sunXY(PI - qOf(s, Q.dawn, 45) * DEG);
    out.push({ anim: 'seraph.sun', f: d < 0.25 ? 8 : 9, x, y: y + 30 * d * d, alpha: 1 - ramp(d, 0.5, 1.2) });
    return out;
  },
  light: (s, a) => {
    const T = qOf(s, Q.cross, 1.6);
    const side = qOf(s, Q.side, 1);
    const fl = s.y, xs = s.x;
    if (a < 0) {
      const k = 1 + a / s.wait;
      return [[xs, fl - 20, 60 + 80 * k, 0.25 + 0.35 * k]];
    }
    if (a < T) {
      const p = sunAt(s, a);
      return [
        [xs + side * ARC * cos(p), fl - ARC * sin(p), 220, 0.95],
        [xs, fl - 40, 300, 0.6],
      ];
    }
    const d = a - T;
    return [[xs, fl - 6, 90, 0.4 * (1 - ramp(d, 0.2, 1.6))]];
  },
  // A heavy stone thud as the statue claws up out of the sand (0.88 s before the strike: inside the shortest warning,
  // 1.1 x 0.82 s); the squelch of the gold pouring comes before noon at every rage (T/2 is 0.675 s at the least); the
  // crumble falls between the statue's cracking at rage 2 (1.35 s) and at rage 0 (1.6 s).
  sound: {
    tell: 'lightCast',
    strike: 'flare',
    more: [{ at: -0.88, sfx: 'thud' }, { at: 0.05, sfx: 'hiss' }, { at: 0.6, sfx: 'squelch' }, { at: 1.5, sfx: 'crumble' }],
  },
};
