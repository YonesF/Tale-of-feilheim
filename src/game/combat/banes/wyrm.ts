/**
 * The Cinder Wyrm's bane (T-165): "It comes to a head". The wyrm's heat cooks the sand like skin and it comes up in
 * slag boils, each with something long and kicking inside. From the first instant of the warning every boil's whole
 * burst is painted on the sand where it will stand: a stepped dome, a wide low skirt under a tall narrow core, with one,
 * two or three molten pips for the order it goes. Then the seeds swell into long low welts of skin that hurt, fast at
 * first and slower as they ripen, until neighbours all but touch: the free sand between them shrinks beat by beat and is
 * gone. They tear in three beats by size, the small ones first, the middling next, the fat ones last and widest, and
 * where a boil has burst is the only ground left to stand on: wait in the closing gap beside the small one, step into
 * its crater the moment it is spent (or hop the low welts and get out past the row). Each burst leaves a crater with
 * the half-cooked wyrmling in it, twitching, and a splash of slag cooling to black glass (harmless).
 *
 * Its pictures: scripts/banes/wyrm.mjs (the marks, the blister, the bursts and the remains share the sizes below).
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, stand, type Bane, type Glyph } from '../bane.ts';

/** The boils by size: small, middling, fat. W x H the welt when ripe (px): low enough to hop, and wide enough that two
 * neighbours 60 px apart all but meet (by the middling beat the sand between a fat one and a middling one is 15 px,
 * all of it under the middling's skirt; the small one's gap is 23 px when it bursts). F its fuse after the warning (s);
 * R the burst's skirt half-reach and hs its height; c the burst's core half-width and hc its height (px). The welt stays
 * inside its own mark. Nothing reaches 32 px up. */
const SIZE = [
  { W: 30, H: 8, F: 0.4, R: 22, hs: 8, c: 11, hc: 18, id: 's' },
  { W: 44, H: 9, F: 0.85, R: 34, hs: 9, c: 16, hc: 22, id: 'm' },
  { W: 52, H: 10, F: 1.3, R: 46, hs: 10, c: 22, hc: 26, id: 'l' },
] as const;
const S = 0;
const M = 1;
const L = 2;
/** Between two boils (px). */
const PITCH = 60;
/** The middle boil keeps this far off the walls (px): the row is centred on the wanderer as far as it can be. */
const CENTRE_EDGE = 72;
/** A boil closer to a wall than this is not grown (px). */
const EDGE = 14;
/** The boils by rage, slot (in pitches from the middle) and size; at rage 1 a small one more on the side away from the boss. */
const ROW: readonly (readonly [number, number])[][] = [
  [[-2, M], [-1, L], [0, S], [1, L], [2, M]],
  [[-2, M], [-1, L], [0, S], [1, L], [2, M]],
  [[-3, S], [-2, M], [-1, L], [0, S], [1, L], [2, M], [3, S]],
];
/** A seed is this big at the strike (px), and swells to its size's W x H by its fuse: fast at first, slowing as it
 * ripens (eased by SWELL: 1 even, 2 a quadratic ease-out). */
const SEED_W = 6;
const SEED_H = 4;
const SWELL = 2;
/** The welt's frames (scripts/banes/wyrm.mjs): frame k (1..WELTS) is drawn 8 + 4k px wide, every box at least 2 px
 * narrower than the frame it shows in. */
const WELTS = 12;
/** How long a burst hurts (s): five frames of the burst at 28 a second. */
const BURST_FPS = 28;
const BURST = 5 / BURST_FPS;
/** What is left (a crater, the wyrmling, the cooling slag) lies this long (s), fading over its last FADE. */
const REMAIN = 1.8;
const FADE = 0.55;
const REMAIN_FPS = 3.5;
/** The marks: dim breathing (4 a second) until this share of the warning, then a fast bright flare (12 a second). */
const FLARE_AT = 0.6;
/** At the strike every mark flashes white-hot (its ripe frame) this long (s), then steps back to a quiet outline at
 * QUIET alpha over the swelling, so what hurts now (the bursts) outshines what hurts later. */
const PULSE = 0.06;
const QUIET = 0.48;
/** Before its own burst a mark flickers white-hot (its ripe frame) against the quiet one at this rate (frames a
 * second) for this long (s): the boil about to tear. */
const RIPE = 0.3;
const RIPE_FPS = 16;
/** The mark's frames: 0-1 dim, 2-3 bright, 4 ripe. */
const F_QUIET = 1;
const F_RIPE = 4;
/** The wyrmling inside kicks: the blister mirrored this many times a second. */
const KICK = 8;
/** The fat beat's wet tear sounds this long (s) after its fire: a cue of its own (game.ts keys cues by their age), so
 * the mixer plays both. */
const WET = 0.02;

/** A boil in a shot's q (after q[0], the size): where, its floor, mirrored. */
const B = 3;
interface Boil {
  x: number;
  fl: number;
  flip: boolean;
}
const boils = (q: readonly number[]): Boil[] => {
  const out: Boil[] = [];
  for (let i = 1; i + B <= q.length; i += B) out.push({ x: q[i]!, fl: q[i + 1]!, flip: q[i + 2] === 1 });
  return out;
};
const sizeOf = (q: readonly number[]): (typeof SIZE)[number] => SIZE[q[0]!]!;
/** A box kept between the walls. */
const inside = (b: Box, l: number, r: number): Box => {
  const x0 = Math.max(l, b.x);
  const x1 = Math.min(r, b.x + b.w);
  return { x: x0, y: b.y, w: Math.max(0, x1 - x0), h: b.h };
};
/** The body's size at age a: from the seed to ripe. */
const bodyAt = (z: (typeof SIZE)[number], a: number): [number, number] => {
  const u = 1 - Math.pow(1 - Math.max(0, Math.min(1, a / z.F)), SWELL);
  return [SEED_W + (z.W - SEED_W) * u, SEED_H + (z.H - SEED_H) * u];
};
/** The welt's frame for a body w wide. */
const weltOf = (w: number): number => Math.max(1, Math.min(WELTS, Math.ceil((w + 2 - 8) / 4 - 1e-6)));

export const bane: Bane = {
  id: 'bane.wyrm',
  kind: 'wyrm',
  name: 'It comes to a head',
  tell: 1,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const lo = c.l + CENTRE_EDGE;
    const hi = c.r - CENTRE_EDGE;
    const A = Math.round(hi >= lo ? Math.max(lo, Math.min(hi, c.aim)) : (c.l + c.r) / 2);
    const away = Math.sign(c.aim - c.x) || c.dir;
    const row = [...ROW[rage]!];
    if (rage === 1) row.push([3 * away, S]);
    const q: number[][] = [[S], [M], [L]];
    row.forEach(([k, z], i) => {
      const x = A + k * PITCH;
      if (x < c.l + EDGE || x > c.r - EDGE) return;
      q[z]!.push(x, c.floor(x), (i + c.seed) % 2);
    });
    return q
      .filter((qq) => qq.length > 1)
      .map((qq) => {
        const z = sizeOf(qq);
        return part(bane, { x: qq[1]!, y: qq[2]!, life: z.F + BURST + REMAIN, dmg: 1, ail: 'burn', q: qq });
      });
  },
  hurt: (s, a) => {
    const q = s.q!;
    const z = sizeOf(q);
    const out: Box[] = [];
    if (a >= z.F + BURST) return out;
    for (const b of boils(q)) {
      if (a < z.F) {
        const [w, h] = bodyAt(z, a);
        out.push(stand(b.x, b.fl, w, h));
      } else {
        out.push(stand(b.x, b.fl, 2 * z.R, z.hs), stand(b.x, b.fl, 2 * z.c, z.hc));
      }
    }
    return out.map((b) => inside(b, s.l, s.r)).filter((b) => b.w > 0);
  },
  look: (s, a, t) => {
    const q = s.q!;
    const z = sizeOf(q);
    const k = ramp(a, -s.wait, 0);
    const ground: Glyph[] = [];
    const marks: Glyph[] = [];
    const bodies: Glyph[] = [];
    for (const b of boils(q)) {
      if (a < z.F) {
        // The mark: the whole burst to come, on the sand. Breathing dim, then a fast bright flare as the strike nears;
        // a white-hot flash at the strike, then a quiet outline over the swelling, until it flickers white-hot just
        // before its own beat.
        let f: number;
        let alpha: number;
        if (a < 0 && k < FLARE_AT) {
          f = Math.floor(t * 4) % 2;
          alpha = 0.62 + 0.28 * (k / FLARE_AT) + 0.1 * Math.sin(t * Math.PI * 4);
        } else if (a < 0) {
          f = 2 + (Math.floor(t * 12) % 2);
          alpha = 1;
        } else if (a < PULSE) {
          f = F_RIPE;
          alpha = 1;
        } else if (a < z.F - RIPE) {
          f = F_QUIET;
          alpha = QUIET + 0.04 * Math.sin(t * Math.PI * 3);
        } else {
          f = Math.floor(t * RIPE_FPS) % 2 === 0 ? F_RIPE : F_QUIET;
          alpha = f === F_RIPE ? 1 : 0.6;
        }
        marks.push({ anim: `wyrm.mark-${z.id}`, f, x: b.x, y: b.fl, alpha: Math.min(1, alpha), flip: b.flip });
        // The seed, then the welt swelling long and low round the wyrmling, kicking.
        if (a < 0) bodies.push({ anim: 'wyrm.blister', f: 0, x: b.x, y: b.fl, flip: b.flip });
        else bodies.push({ anim: 'wyrm.blister', f: weltOf(bodyAt(z, a)[0]), x: b.x, y: b.fl, flip: (Math.floor(t * KICK) % 2 === 1) !== b.flip });
      } else if (a < z.F + BURST) {
        bodies.push({ anim: `wyrm.burst-${z.id}`, f: Math.min(4, frameAt(a - z.F, BURST_FPS)), x: b.x, y: b.fl, flip: b.flip });
      } else {
        const u = a - z.F - BURST;
        if (u < REMAIN) ground.push({ anim: `wyrm.remains-${z.id}`, f: Math.min(5, frameAt(u, REMAIN_FPS)), x: b.x, y: b.fl, flip: b.flip, alpha: 1 - ramp(u, REMAIN - FADE, REMAIN) });
      }
    }
    return [...ground, ...marks, ...bodies];
  },
  light: (s, a) => {
    const q = s.q!;
    const z = sizeOf(q);
    const k = ramp(a, -s.wait, 0);
    const out: [number, number, number, number][] = [];
    for (const b of boils(q)) {
      if (a < 0) out.push([b.x, b.fl - 6, z.R * 0.6, 0.12 + 0.3 * k]);
      else if (a < z.F) {
        const [w, h] = bodyAt(z, a);
        out.push([b.x, b.fl - h / 2, 12 + w * 0.5, 0.5 + 0.3 * (a / z.F)]);
      }
      else if (a < z.F + BURST) out.push([b.x, b.fl - z.hc / 2, z.R + 14, 0.9]);
      else if (a < z.F + BURST + REMAIN) out.push([b.x, b.fl - 3, 18, 0.45 * (1 - (a - z.F - BURST) / REMAIN)]);
    }
    return out;
  },
  sound: { tell: 'hiss', strike: 'crumble', more: [{ at: SIZE[S].F, sfx: 'squelch' }, { at: SIZE[M].F, sfx: 'squelch' }, { at: SIZE[L].F, sfx: 'fire' }, { at: SIZE[L].F + WET, sfx: 'squelch' }] },
  until: (s) => sizeOf(s.q!).F + BURST,
};
