/**
 * King Aldric's bane (T-165): The line of succession. Every king before him steps out of him in order, the same crown on
 * every head, each longer dead than the last: gilt over grey, then rot, then bone, then something that crawls. In the
 * warning they peel out of him one from the last like husks, half-formed and see-through, and stand in a line toward
 * you; under each a gilded strip marks exactly the sand it will stride over: solid for the two tall ones that must be
 * dashed or kept away from, dashed with crimson up-chevrons for the low, rotten ones that can be hopped. At the strike
 * they snap solid with a burst of gilt dust and ichor at their feet and lunge in one fast stride, the farthest striding
 * farthest, shedding gilt, grubs and bone and smearing the sand; then they turn and kneel to him, spent, and crumble
 * into heaps of gold leaf, bone and grubs on blood-dark stains that soak into the sand.
 *
 * One shot. What hurts is each king's body, a box where it stands, only while it strides; the strips, the husks, the
 * bursts, the flakes, the kneel and the heaps are only to be looked at (scripts/banes/aldric.mjs draws them). Near him
 * find the gap between two strips; far out, hop the low, rotten ones as they come, or stand past the last strip.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, stand, type Bane, type Glyph } from '../bane.ts';
import type { Shot } from '../arts.ts';

// ── Tuning knobs ──
/** Its warning before the ring's press scales it (s). */
const TELL = 1.2;
/** Kings in the line at rage 0; one more for each step of rage (at most two more). */
const KINGS = 5;
/** The first king's line begins this far in front of him (px). */
const LEAD = 12;
/** The spacing the line stretches to (px): the wanderer's distance plus REACH, shared by the kings, kept within [G_LO, G_HI]. */
const REACH = 36;
const G_LO = 52;
const G_HI = 72;
/** Toward a near wall the spacing may close up to this (px) so that more of them fit. */
const G_SQUEEZE = 32;
/** How much the spacing grows in the stride (px): king i strides i times this. The farthest king never strides more than
 *  FAR (its strip must fit one 128 px picture), so with more kings (rage) each strides a little less, the line reaching
 *  further with more bodies in it. The start spacing never closes under SPREAD_MIN of the end spacing. */
const SPREAD = 20;
const FAR = 108;
const SPREAD_MIN = 0.5;
/** Each king's body (px): this wide, TALL high for the first and SHRINK less for each after it, never under LOWEST. */
const WIDE = 14;
const TALL = 46;
const SHRINK = 6;
const LOWEST = 14;
/** A king no higher than this (px) can be hopped (the wanderer jumps 42.6): its strip is dashed, its chevrons point up. */
const HOP = 34;
/** A king stands no nearer a wall than this (px); one that would stride past it never steps out. */
const WALL = 8;
/** The stride (s), eased in and out, the only time the kings wound; then the kneel (s): bowed to him, spent, harmless. */
const STRIDE = 0.75;
const KNEEL = 0.3;
/** What is left (s): the heaps crumble and sink, the stains soak in; nothing wounds. The last FADE of it they fade out. */
const AFTER = 2.6;
const FADE = 1.2;
/** The warning, as shares of it: when the first king peels out of him, how far apart the next ones follow, how long each
 *  takes to step out, how long its strip takes to gild its whole path, and when every crown flares white. */
const PEEL_AT = 0.04;
const PEEL_GAP = 0.065;
const PEEL_LEN = 0.16;
const GILD_LEN = 0.24;
const FLARE = 0.76;
/** In the warning the kings are husks still forming: at most this opaque (GHOST, plus GHOST_HOT as the crowns flare). */
const GHOST = 0.4;
const GHOST_HOT = 0.15;
/** The strike: every crown white for HERO (s); a burst of gilt dust and ichor at each king's feet for RISE (s), while the
 *  strips are not drawn (the burst takes their place, then the strips show only what is still ahead). */
const HERO = 0.2;
const RISE = 0.25;
const RISE_FPS = 20;
/** The crumble (s): its first frames fast (CRUMBLE_FPS), the rest of the heap's frames slow (HEAP_FPS); the farthest goes first by RIPPLE a king. */
const CRUMBLE_FPS = 12;
const HEAP_FPS = 2.5;
const RIPPLE = 0.035;
/** The ruin begins this far (s) into its crack, so the kneeling body is never shown whole twice. */
const CRACKED = 0.08;
/** The stride frames change every STEP_PX px a king has walked, so its feet keep to the sand. */
const STEP_PX = 6;

// ── The pictures (scripts/banes/aldric.mjs) ──
/** aldric.king: seven ranks of rot, four frames each: two strides, the crown flared white, the kneel. */
const RANK_FRAMES = 4;
/** aldric.stride: the gilded strips, STRIP_MIN + f * STRIP_STEP px long. Frames 0 to SOLID_N - 1 are the solid ones (the
 *  tall kings), the next HOP_N the dashed ones (the kings low enough to hop). */
const STRIP_MIN = 14;
const STRIP_STEP = 12;
const SOLID_N = 5;
const HOP_N = 10;
/** aldric.peel, aldric.rise and aldric.ruin: their frames, the ruin's first RUIN_FAST of them its crumble. */
const PEEL_N = 5;
const RUIN_FAST = 5;
const RUIN_N = 10;

const smooth = (u: number): number => u * u * (3 - 2 * u);
const easeOut = (u: number): number => 1 - (1 - u) * (1 - u) * (1 - u);
const heightOf = (i: number): number => Math.max(LOWEST, TALL - SHRINK * (i - 1));

/** The numbers make() fixes: [dir, X0, g0, g1, kings, twitch]. */
const numbers = (s: Shot): { dir: number; x0: number; g0: number; g1: number; n: number; tw: number } => {
  const [dir = 1, x0 = s.x, g0 = 40, g1 = 52, n = 0, tw = 0] = s.q ?? [];
  return { dir, x0, g0, g1, n, tw };
};
/** The spacing at age a: the start spacing all through the warning, then the stride. */
const gapAt = (g0: number, g1: number, a: number): number => (a <= 0 ? g0 : g0 + (g1 - g0) * smooth(Math.min(1, a / STRIDE)));

export const bane: Bane = {
  id: 'bane.aldric',
  kind: 'aldric',
  name: 'The line of succession',
  tell: TELL,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const want = KINGS + rage;
    const wish = Math.max(G_LO, Math.min(G_HI, (Math.abs(c.aim - c.x) + REACH) / want));
    // Toward a near wall the line closes up (never under G_SQUEEZE) and the kings with no room left never step out.
    const room = (dir: number): number => (dir > 0 ? c.r - WALL - c.x - LEAD : c.x - LEAD - c.l - WALL);
    const gapFor = (dir: number): number => Math.max(G_SQUEEZE, Math.min(wish, room(dir) / want));
    const fit = (dir: number): number => Math.max(0, Math.min(want, Math.floor(room(dir) / gapFor(dir))));
    // The line goes toward the wanderer; if not one king has room there, it goes the other way.
    let dir: number = c.dir;
    if (!fit(dir) && fit(-dir)) dir = -dir;
    const n = fit(dir);
    const g1 = gapFor(dir);
    const g0 = Math.max(g1 * SPREAD_MIN, g1 - Math.min(SPREAD, FAR / Math.max(1, n)));
    const x0 = c.x + dir * LEAD;
    const tw = Math.floor(roll(c.seed, 1) * 8);
    return [part(bane, { x: c.x, y: c.floor(c.x), life: STRIDE + KNEEL + AFTER, dmg: 1, q: [dir, x0, g0, g1, n, tw] })];
  },
  until: () => STRIDE,
  hurt: (s, a) => {
    if (a < 0 || a >= STRIDE) return [];
    const { dir, x0, g0, g1, n } = numbers(s);
    const g = gapAt(g0, g1, a);
    const out: Box[] = [];
    for (let i = 1; i <= n; i++) out.push(stand(x0 + dir * i * g, s.y, WIDE, heightOf(i)));
    return out;
  },
  look: (s, a, t) => {
    const { dir, x0, g0, g1, n, tw } = numbers(s);
    const out: Glyph[] = [];
    const y = s.y;
    const flip = dir < 0;
    /** King i's gilded strip from x `from` to x `to` (a world interval), anchored at its outer end: solid for the tall
     *  kings, dashed with up-chevrons for those low enough to hop. */
    const strip = (i: number, from: number, to: number, alpha: number): void => {
      const len = Math.abs(to - from);
      if (len < 4) return;
      const hop = heightOf(i) <= HOP;
      const most = hop ? HOP_N : SOLID_N;
      const k = Math.max(0, Math.min(most - 1, Math.ceil((len - STRIP_MIN) / STRIP_STEP)));
      const L = STRIP_MIN + k * STRIP_STEP;
      const f = hop ? SOLID_N + k : k;
      const lo = Math.min(from, to);
      const hi = Math.max(from, to);
      // Its outer end is exact; it may reach a few px further in (where the king stands, never past where it strides).
      if (dir > 0) out.push({ anim: 'aldric.stride', f, x: hi - L, y, alpha });
      else out.push({ anim: 'aldric.stride', f, x: lo + L, y, alpha, flip: true });
    };
    if (a < 0) {
      // The warning: the kings peel out of him one from the last, husks still forming, and stand at their start spacing;
      // under each, its strip gilds the whole path it will stride. In the last quarter every crown flares white.
      const k = 1 + a / s.wait;
      const hot = ramp(k, FLARE - 0.12, FLARE);
      for (let i = 1; i <= n; i++) {
        const u = (k - PEEL_AT - PEEL_GAP * (i - 1)) / PEEL_LEN;
        if (u < 0) continue;
        const from = i === 1 ? s.x : x0 + dir * (i - 1) * g0;
        const to = x0 + dir * i * g0;
        const x = from + (to - from) * easeOut(Math.min(1, u));
        if (u < 0.7) out.push({ anim: 'aldric.peel', f: Math.min(PEEL_N - 1, Math.floor((u / 0.7) * PEEL_N)), x: from, y, flip });
        if (u >= 0.6) {
          const v = ramp(k, PEEL_AT + PEEL_GAP * (i - 1) + PEEL_LEN * 0.6, PEEL_AT + PEEL_GAP * (i - 1) + PEEL_LEN * 0.6 + GILD_LEN);
          const end = x0 + dir * i * g1 + dir * (WIDE / 2);
          const start = to - dir * (WIDE / 2);
          strip(i, start, start + (end - start) * Math.max(0.12, v), 0.8 + 0.2 * hot);
        }
        const flare = k >= FLARE && Math.floor(t * 14 + i) % 3 !== 0;
        const f = (i - 1) * RANK_FRAMES + (u < 1 ? Math.floor(u * 4) % 2 : flare ? 2 : 0);
        out.push({ anim: 'aldric.king', f, x, y, flip, alpha: (GHOST + GHOST_HOT * hot) * (0.5 + 0.5 * ramp(u, 0, 0.45)) });
      }
      return out;
    }
    if (a < STRIDE) {
      // The strike: they snap solid, every crown white, a burst at each one's feet; then the stride, what is still to be
      // strode over gilded ahead of each.
      const g = gapAt(g0, g1, a);
      for (let i = 1; i <= n; i++) {
        if (a < RISE) out.push({ anim: 'aldric.rise', f: frameAt(a, RISE_FPS), x: x0 + dir * i * g0, y, flip: ((i + tw) % 2 === 0) !== flip });
        else strip(i, x0 + dir * i * g - dir * (WIDE / 2), x0 + dir * i * g1 + dir * (WIDE / 2), 1);
      }
      for (let i = 1; i <= n; i++) {
        const walked = i * (g - g0);
        const f = (i - 1) * RANK_FRAMES + (a < HERO ? 2 : Math.floor(walked / STEP_PX + i) % 2);
        out.push({ anim: 'aldric.king', f, x: x0 + dir * i * g, y, flip });
      }
      return out;
    }
    if (a < STRIDE + KNEEL) {
      // Spent: they turn and kneel to him.
      for (let i = 1; i <= n; i++) out.push({ anim: 'aldric.king', f: (i - 1) * RANK_FRAMES + 3, x: x0 + dir * i * g1, y, flip });
      return out;
    }
    // After: each crumbles where it knelt, the farthest first, into a heap on a stain that squirms and sinks.
    const d = a - STRIDE - KNEEL;
    for (let i = 1; i <= n; i++) {
      const e = d + CRACKED + (i - 1) * RIPPLE;
      const fast = e * CRUMBLE_FPS < RUIN_FAST;
      const f = fast ? frameAt(e, CRUMBLE_FPS) : Math.min(RUIN_N - 1, RUIN_FAST + frameAt(e - RUIN_FAST / CRUMBLE_FPS, HEAP_FPS));
      out.push({ anim: 'aldric.ruin', f, x: x0 + dir * i * g1, y, flip: ((i + tw) % 2 === 0) !== flip, alpha: 1 - ramp(d, AFTER - FADE, AFTER - 0.05) });
    }
    return out;
  },
  light: (s, a) => {
    const { dir, x0, g0, g1, n } = numbers(s);
    const out: [number, number, number, number][] = [];
    if (a >= STRIDE + KNEEL) {
      const d = a - STRIDE - KNEEL;
      for (let i = 1; i <= n; i++) out.push([x0 + dir * i * g1, s.y - 4, 16, 0.25 * (1 - ramp(d, AFTER - FADE, AFTER - 0.05))]);
      return out;
    }
    const g = gapAt(g0, g1, a);
    const k = a < 0 ? 1 + a / s.wait : 1;
    for (let i = 1; i <= n; i++) {
      const h = a >= STRIDE ? heightOf(i) / 2 : heightOf(i);
      const x = x0 + dir * i * g;
      if (a >= 0 && a < HERO) out.push([x, s.y - h / 2, 40, 1]);
      else out.push([x, s.y - h - 3, 26, a < 0 ? 0.25 + 0.4 * k : i >= 3 ? 0.8 : 0.6]);
    }
    return out;
  },
  sound: {
    tell: 'chime',
    strike: 'bones',
    more: [
      { at: -0.22, sfx: 'rattle' },
      { at: 0.25, sfx: 'skitter' },
      { at: STRIDE, sfx: 'plate' },
      { at: STRIDE + KNEEL, sfx: 'crumble' },
      { at: STRIDE + KNEEL + 0.3, sfx: 'squelch' },
    ],
  },
};
