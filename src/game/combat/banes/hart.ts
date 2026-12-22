/**
 * The Hollow Hart's bane (T-165): "In velvet". It rears and stamps, and its next rack comes up through the sand instead of
 * its skull: a stag's antlers in raw, bleeding velvet burst up in a wave that rolls from beyond you back to its hooves,
 * buds becoming forked beams as the velvet splits and hangs off them in ribbons. The wave runs the way you should: at the
 * Hart. Run with it and the antlers under your feet are young (hop the odd bud) until you reach its feet; stand still in
 * the band and a rack grows through you.
 *
 * Its pictures are scripts/banes/hart.mjs: the stamp at its hooves, from which a crack runs out along the sand and opens
 * into a mark wherever a rack will rise (lit twice in the wave's own order during the warning, the ghost of the rack to
 * come standing over each); the blast as each breaks through (the first, farthest one bigger); the rack growing (its
 * frame chosen by the height of its hurt box, so what wounds is what is drawn), its collapse into ash and chips, and the
 * stain it leaves.
 *
 * One shot is one band of racks; at rage 2 a short second band rises behind the Hart too, a little later, so that only
 * the ground about its hooves stays clear (and when the Hart has its back to a wall, so that the band in front of it is
 * short, that band behind it rises with it at every rage).
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, stand, type Bane, type Glyph } from '../bane.ts';

/** Tuning knobs: every number that decides how it plays. */
/** Between two racks' centres (px), and how wide one hurts: the 6 px between them is too narrow to stand in. */
const PITCH = 26;
const WIDTH = 20;
/** The band begins this far beyond the wanderer (px), so that backing away is no escape for long. */
const REACH = 120;
/** No rack comes up nearer the Hart than this (centre, px): its hooves are the safe ground. */
const CLEAR = 34;
/** The most racks in the band at rage 0 and 1, and at rage 2 (when a second band rises behind it). */
const MOST = 11;
const MOST_RAGED = 7;
/** Rage 2: the band behind the Hart begins this far behind it (px), has at most this many racks, and waits this long (s). */
const BEHIND = 116;
const BEHIND_MOST = 4;
const BEHIND_WAIT = 0.45;
/** With fewer racks than this before it (its back to a wall), the band behind it rises too, with the first, at any rage. */
const FEW = 3;
/** A rack is kept this far from either wall (px, centre). */
const EDGE = 12;
/** Between one rack starting to rise and the next (s): the wave rolls toward the Hart at PITCH / WAVE px/s. */
const WAVE = 0.09;
/** How fast a rack grows: its height is GROW * (time since it began)^2 px, at rage 0 and from rage 1. */
const GROW = 80;
const GROW_RAGED = 92;
/** Its full height (px): under the Colosseum's low ledge tops (32 px), and too tall to stand in. */
const TALL = 28;
/** Lower than this (px) it does not hurt yet (about 0.27 s at GROW): by then its buds and their bone points show. */
const LEAST = 6;
/** The first rack stands until this age (s), and each after it a little later, so they fall in the order they rose. */
const STAND = 1.3;
const RIPPLE = 0.045;
/** Its collapse (s: hart.crumble, 10 frames at 10 fps) and its stain (s: hart.stain, 4 frames at 3 fps, held, then fading). */
const CRUMBLE = 1;
const STAIN = 1.8;
const STAIN_FADE = 0.6;
/** The blast at a rack's root (hart.burst: 5 frames at 30 fps), and the first rack's bigger one (hart.burst-hero: 7 at 24). */
const BURST = 5 / 30;
const HERO = 7 / 24;
/** The first rack's flare: this wide a light, this long after it starts (s). */
const HERO_LIGHT = 44;
const HERO_LIT = 0.15;
/** The stamp at its hooves as the warning begins (s: hart.stamp, 4 frames at 16 fps). */
const STAMP = 0.25;
/** The crack runs from its hooves out to the farthest mark in this long (s): each mark appears as it arrives. */
const CRACK_RUN = 0.3;
/** The warning's pulses: the shares of the warning at which they set off from the far end, how far apart in it two
 * racks light (share per rack), and how long each stays lit. */
const PULSES = [0.3, 0.54];
const PULSE_STEP = 0.022;
const PULSE_LIT = 0.07;
/** In the last share of the warning the marks heave and bleed. */
const DUE = 0.78;

/** The rack's box heights, frame by frame (scripts/banes/hart.mjs RACK_H). */
const GROWN = [2, 4, 6, 8, 11, 14, 17, 20, 23, 26, 28];

/*
 * A shot's numbers: x and y the first rack's place and floor, b how fast it grows (GROW), p which band (0 the one before
 * the Hart, 1 behind it); q: [dir, n, the Hart's x and floor, then x and floor of each rack in the order they rise].
 */
type Band = { b: number; q?: number[] };
const count = (s: Band): number => s.q?.[1] ?? 0;
const hartX = (s: Band): number => s.q![2]!;
const hartY = (s: Band): number => s.q![3]!;
const rackX = (s: Band, i: number): number => s.q![4 + 2 * i]!;
const rackY = (s: Band, i: number): number => s.q![5 + 2 * i]!;
/** When rack i begins to rise, and when it begins to fall (ages). */
const riseAt = (i: number): number => WAVE * i;
const fallAt = (i: number): number => STAND + RIPPLE * i;
/** How tall rack i is d s after it began. */
const heightAt = (s: Band, d: number): number => Math.min(TALL, s.b * d * d);

/** The racks of a band: from `from`, a PITCH apart in the way `step`, while they keep CLEAR of the Hart; at most `most`. */
function lay(from: number, step: 1 | -1, x: number, most: number): number[] {
  const out: number[] = [];
  for (let k = 0; k < most; k++) {
    const p = from + step * k * PITCH;
    if (Math.abs(p - x) < CLEAR || Math.sign(p - x) === step) break;
    out.push(p);
  }
  return out;
}

/** One rack's look at age a of its band. */
function rack(s: Parameters<Bane['look']>[0], a: number, t: number, i: number, out: Glyph[]): void {
  const x = rackX(s, i), y = rackY(s, i), n = count(s);
  // Its pictures are drawn with the Hart to their left: mirrored when it is to the right, so the beams sweep toward it.
  const flip = hartX(s) > x;
  const d = a - riseAt(i), fall = fallAt(i);
  if (d < 0) {
    // ── Its mark on the sand: there once the crack from the hooves reaches it; escalating, lit as the pulses run past,
    // heaving and bleeding as it is due ──
    if (a + s.wait < (CRACK_RUN * (n - i)) / n) return;
    const k = 1 + a / s.wait;
    let f = k < 0.36 ? 0 : k < 0.5 ? 1 : k < 0.64 ? 2 : 3;
    for (const p0 of PULSES) {
      const at = k - (p0 + PULSE_STEP * i);
      if (at >= 0 && at < PULSE_LIT) f = at < PULSE_LIT / 2 ? 4 : 5;
    }
    if (a >= 0 || k >= DUE) f = 6 + (Math.floor(t * 14 + i) % 2);
    out.push({ anim: 'hart.mark', f, x, y, flip });
    return;
  }
  if (a < fall) {
    // ── Rising: the frame no shorter than its hurt box; once grown, forked, then held, dripping ──
    const h = heightAt(s, d);
    let f = GROWN.findIndex((g) => g >= h - 1e-6);
    if (h >= TALL) f = d - Math.sqrt(TALL / s.b) < 0.08 ? 10 : 11 + (Math.floor(t * 8 + i) % 4);
    out.push({ anim: 'hart.rack', f, x, y, flip });
    if (i === 0 && s.p === 0) {
      if (d < HERO) out.push({ anim: 'hart.burst-hero', f: frameAt(d, 24), x, y, flip });
    } else if (d < BURST) out.push({ anim: 'hart.burst', f: frameAt(d, 30), x, y, flip });
    return;
  }
  const e = a - fall;
  if (e < CRUMBLE) {
    out.push({ anim: 'hart.crumble', f: frameAt(e, 10), x, y, flip });
    return;
  }
  const g = e - CRUMBLE;
  // Two pictures of stain (frames 0 to 3 and 4 to 7), so that neighbours differ.
  const pic = (i + s.p) % 2 ? 4 : 0;
  if (g < STAIN) out.push({ anim: 'hart.stain', f: pic + Math.min(3, frameAt(g, 3)), x, y, flip, alpha: 1 - ramp(g, STAIN - STAIN_FADE, STAIN) });
}

export const bane: Bane = {
  id: 'bane.hart',
  kind: 'hart',
  name: 'In velvet',
  tell: 0.95,
  make: (c) => {
    const dir = c.dir;
    const g = c.rage >= 1 ? GROW_RAGED : GROW;
    const clampX = (v: number): number => Math.max(c.l + EDGE, Math.min(c.r - EDGE, v));
    // Before it: from beyond the wanderer back toward its hooves.
    const far = clampX(c.aim + REACH * dir);
    let front = lay(far, (-dir) as 1 | -1, c.x, c.rage >= 2 ? MOST_RAGED : MOST);
    if (!front.length) front = [far];
    const bands = [front];
    // Behind it: at rage 2, a little later; and whenever the band before it is short, with it.
    const late = c.rage >= 2;
    if (late || front.length < FEW) {
      const back = lay(clampX(c.x - BEHIND * dir), dir, c.x, BEHIND_MOST);
      if (back.length) bands.push(back);
    }
    return bands.map((xs, band) => {
      const q = [dir, xs.length, c.x, c.floor(c.x), ...xs.flatMap((x) => [x, c.floor(x)])];
      const n = xs.length;
      return part(bane, {
        x: xs[0]!, y: c.floor(xs[0]!), b: g, p: band, wait: band && late ? BEHIND_WAIT : 0,
        life: fallAt(n - 1) + CRUMBLE + STAIN, dmg: 1, q,
      });
    });
  },
  hurt: (s, a): Box[] => {
    const out: Box[] = [];
    for (let i = 0; i < count(s); i++) {
      const d = a - riseAt(i);
      if (d < 0 || a >= fallAt(i)) continue;
      const h = heightAt(s, d);
      if (h >= LEAST) out.push(stand(rackX(s, i), rackY(s, i), WIDTH, h));
    }
    return out;
  },
  until: (s) => fallAt(count(s) - 1),
  look: (s, a, t) => {
    const out: Glyph[] = [];
    // ── The stamp: as the warning begins it rears and brings its hooves down, and the sand cracks under them ──
    const since = a + s.wait;
    if (s.p === 0 && since < STAMP) out.push({ anim: 'hart.stamp', f: frameAt(since, 16), x: hartX(s), y: hartY(s), flip: s.q![0]! < 0 });
    for (let i = 0; i < count(s); i++) rack(s, a, t, i, out);
    return out;
  },
  light: (s, a) => {
    const out: [number, number, number, number][] = [];
    for (let i = 0; i < count(s); i += 2) {
      const d = a - riseAt(i), x = rackX(s, i), y = rackY(s, i);
      if (d < 0) out.push([x, y - 4, 22, 0.15 + 0.25 * Math.max(0, Math.min(1, 1 + a / s.wait))]);
      else if (i === 0 && s.p === 0 && d < HERO_LIT) out.push([x, y - 12, HERO_LIGHT, 1]);
      else if (a < fallAt(i)) out.push([x, y - 10, 30, d < BURST ? 0.9 : 0.5]);
      else if (a < fallAt(i) + CRUMBLE) out.push([x, y - 4, 22, 0.3 * (1 - (a - fallAt(i)) / CRUMBLE)]);
    }
    return out;
  },
  // The sand cracks over the rising racks; bone splinters up through it, again and again as the wave nears the Hart; the
  // velvet tears wet; the racks fall to chips.
  sound: {
    tell: 'crumble',
    strike: 'break',
    more: [{ at: 0.3, sfx: 'squelch' }, { at: 0.36, sfx: 'break' }, { at: 0.72, sfx: 'break' }, { at: STAND, sfx: 'bones' }],
  },
};
