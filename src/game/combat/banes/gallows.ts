/**
 * The Gallows King's bane (T-165): the long drop. The crowd stamps, and the condemned come down out of the dark on ropes
 * hung from nothing, hooded in sewn sacks like his own head, and hang over the sand; under each a trapdoor opens, and
 * a tally scratched beside it says which goes first. One after another each is given the long drop: the rope pays out,
 * the heels smash into the sand, the rope snaps taut and yanks the body back up, it comes down again, and when the rope
 * parts it bursts into crows. A rebound read: clear the column as it drops, and do not step back under until the crows.
 *
 * What hurts is each body alone, two boxes where its picture is (the shift and the hood, the legs), from the moment it
 * is let go until its rope parts; the trapdoors, tallies, drips, dust, crows and stains are only to be looked at.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, stand, type Bane, type Glyph } from '../bane.ts';

/** Where the hanged hang before the drop, their toes over the sand (px): above anything a jump reaches. */
const HANG = 78;
/** How fast they fall (px/s²): from HANG to the sand in LAND seconds. */
const FALL = 475;
const LAND = Math.sqrt(HANG / FALL);
/** On the rope after the heels hit: toes at REST − AMP·e^(−DAMP·τ)·cos(2π·BOB·τ) px over the sand. Up to 42, down to 16. */
const REST = 26;
const AMP = 26;
const DAMP = 1.91;
const BOB = 2;
/** When the rope parts after a body is let go (s): it stops wounding and bursts into crows. */
const CUT = 1.0;
/** When a falling body starts to wound (s after it is let go): it hurts only once its toes are below the posts (34 px)
 *  and the low ledge (32), so a wanderer on the high ledge (64) is never hit by a body passing them. Toes at about 29 px. */
const DROP_LIVE = 0.32;
/** Between the columns (px), and how near a wall one may hang (px). */
const GAP = 18;
const EDGE = 10;
/** Between one drop and the next (s), by rage. */
const STEP = [0.34, 0.3, 0.25];
/** How many hang, by rage. */
const COUNT = [3, 4, 5];
/** What is left after the last rope parts (s): crows, a stain, the hood; it does not wound. */
const AFTER = 2.5;
/** How long the crows of a burst stay in sight (s): gallows.crows, 10 frames at 10 fps. */
const CROWS = 1.0;
/** The bodies' frames (scripts/banes/gallows.mjs, gallows.hanged) and where each hurts, from its toes: [dx, top, w, h]. */
const BOXES: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [], [], [],
  [[0, -31, 10, 19], [0, -12, 6, 12]],
  [[0, -31, 10, 19], [0, -12, 6, 12]],
  [[1, -33, 10, 21], [0, -11, 7, 11]],
  [[1, -33, 10, 21], [0, -11, 7, 11]],
  [[1, -33, 10, 21], [1.5, -11, 5, 11]],
  [[1, -33, 10, 21], [-1.5, -11, 5, 11]],
  [[1.5, -33, 10, 21], [0, -11, 5, 11]],
  [[1, -33, 10, 21], [0, -10, 8, 8]],
  [[1.5, -33, 10, 21], [0, -12, 6, 12]],
];

/** The toes' height over the sand (px) at t seconds after a body is let go. */
function heightAt(t: number): number {
  if (t <= 0) return HANG;
  if (t < LAND) return HANG - FALL * t * t;
  const u = t - LAND;
  return REST - AMP * Math.exp(-DAMP * u) * Math.cos(2 * Math.PI * BOB * u);
}
/** Whether the rope is pulling it up at t (after the heels hit). */
function rising(t: number): boolean {
  const u = t - LAND;
  const w = 2 * Math.PI * BOB;
  return DAMP * Math.cos(w * u) + w * Math.sin(w * u) > 0;
}
/** Its picture at t seconds after it is let go (0 ≤ t < CUT). */
function bodyFrame(t: number): number {
  if (t < LAND - 0.035) return 3 + (Math.floor(t * 14) % 2);
  if (t < LAND + 0.05) return 5;
  if (t < LAND + 0.11) return 6;
  if (t > CUT - 0.12) return 11;
  if (!rising(t)) return 9;
  return heightAt(t) < 20 ? 10 : 7 + (Math.floor((t - LAND) * 12) % 2);
}

/** The bodies of a shot: where each hangs, the sand under it, and when it is let go. */
function bodies(s: { q?: number[] }): { x: number; fl: number; at: number }[] {
  const [n = 0, step = 0.3] = s.q ?? [];
  const out: { x: number; fl: number; at: number }[] = [];
  for (let i = 0; i < n; i++) out.push({ x: s.q![2 + 2 * i]!, fl: s.q![3 + 2 * i]!, at: i * step });
  return out;
}
const lastOf = (s: { q?: number[] }): number => ((s.q?.[0] ?? 1) - 1) * (s.q?.[1] ?? 0.3) + CUT;

export const bane: Bane = {
  id: 'bane.gallows',
  kind: 'gallows',
  name: 'The long drop',
  tell: 0.95,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const w = c.dir;
    // The first over the wanderer, then one beyond, one behind, further each way; a place past a wall is skipped.
    const xs: number[] = [];
    for (let j = 0; xs.length < COUNT[rage]! && j < 12; j++) {
      const k = j === 0 ? 0 : (j % 2 ? 1 : -1) * Math.ceil(j / 2);
      const x = Math.round(c.aim + k * GAP * w);
      if (x >= c.l + EDGE && x <= c.r - EDGE) xs.push(x);
    }
    const step = STEP[rage]!;
    const q = [xs.length, step];
    for (const x of xs) q.push(x, c.floor(x));
    // The hanged twitch at their own times: only to be looked at.
    q.push(Math.floor(roll(c.seed, 1) * 16));
    const x0 = xs[0] ?? c.aim;
    return [part(bane, { x: x0, y: c.floor(x0), life: (xs.length - 1) * step + CUT + AFTER, dmg: 1, ail: 'web', q })];
  },
  until: (s) => lastOf(s),
  hurt: (s, a) => {
    if (a < 0) return [];
    const out: Box[] = [];
    for (const b of bodies(s)) {
      const t = a - b.at;
      if (t < DROP_LIVE || t >= CUT) continue;
      const y = Math.round(b.fl - heightAt(t));
      for (const [dx, top, w, h] of BOXES[bodyFrame(t)]!) out.push(stand(b.x + dx, y + top + h, w, h));
    }
    return out;
  },
  look: (s, a, t) => {
    const all = bodies(s);
    const twitch = s.q?.[2 + 2 * all.length] ?? 0;
    const since = a + s.wait;
    const next = all.findIndex((b) => b.at > a);
    const out: Glyph[] = [];
    all.forEach((b, i) => {
      const tp = a - b.at;
      if (tp < 0) {
        // Its warning: lowered out of the dark, hanging, twitching faster as its drop nears; under it the trapdoor
        // opens and drips, then flares white-hot as it goes; the tally says when.
        const k = ramp(since, 0, s.wait + b.at);
        const down = 1 - ramp(since, 0, 0.32 * s.wait);
        const left = -tp;
        const f = left < 0.17 ? 2 : Math.floor(t * (3 + 7 * k) + i * 1.7 + twitch) % 2;
        out.push({ anim: 'gallows.hanged', f, x: b.x, y: Math.round(b.fl - HANG - 56 * down * down), alpha: ramp(since, 0, 0.12) });
        // The next to drop stands its posts taller and brighter (frames 10-13), so the order shows in the big shapes too.
        const tf = k < 0.1 ? 0 : k < 0.2 ? 1 : left < 0.15 ? 7 : (i === next ? 10 : 3) + (Math.floor(t * 10 + i) % 4);
        out.push({ anim: 'gallows.trap', f: tf, x: b.x, y: b.fl, alpha: ramp(since, 0, 0.08) });
        if (k > 0.15) out.push({ anim: 'gallows.tally', f: i, x: b.x, y: b.fl + 5, alpha: i === next ? 1 : 0.35 });
        return;
      }
      if (tp < CUT) {
        // Let go: it falls, the heels hit, the rope yanks it up and lets it down again; the trapdoor stays open under it.
        out.push({ anim: 'gallows.trap', f: 8 + (Math.floor(t * 8) % 2), x: b.x, y: b.fl });
        if (tp >= LAND && tp < LAND + 0.5) out.push({ anim: 'gallows.slam', f: frameAt(tp - LAND, 20), x: b.x, y: b.fl });
        out.push({ anim: 'gallows.hanged', f: bodyFrame(tp), x: b.x, y: Math.round(b.fl - heightAt(tp)) });
        return;
      }
      // The rope parts: crows, and what is left on the sand.
      const d = tp - CUT;
      if (d < CROWS) out.push({ anim: 'gallows.crows', f: frameAt(d, 10), x: b.x, y: Math.round(b.fl - heightAt(CUT)) });
      if (d < AFTER) out.push({ anim: 'gallows.stain', f: Math.min(7, frameAt(d, 3.2)), x: b.x, y: b.fl, alpha: 1 - ramp(d, AFTER - 0.35, AFTER) });
    });
    return out;
  },
  light: (s, a) => {
    const out: [number, number, number, number][] = [];
    for (const b of bodies(s)) {
      const tp = a - b.at;
      if (tp < 0) out.push([b.x, b.fl - 10, 30, 0.25 + 0.35 * ramp(a, -s.wait, b.at)]);
      else if (tp < CUT) out.push([b.x, b.fl - 8, 26, 0.45]);
      // The spent body tears open dull: a weak glow, so white-hot stays the snap's alone ('it hurts now').
      else if (tp < CUT + 0.5) out.push([b.x, b.fl - heightAt(CUT) - 16, 22, 0.2 * (1 - ramp(tp, CUT, CUT + 0.5))]);
    }
    return out;
  },
  // The strike is the rope paying out; every heel in the sand thuds (STEP[1] keeps the drift under 0.1 s at any rage).
  sound: {
    tell: 'galleryStamp',
    strike: 'rattle',
    more: [
      { at: LAND, sfx: 'thud' },
      { at: LAND + 0.02, sfx: 'bones' },
      { at: LAND, sfx: 'galleryGasp' },
      { at: LAND + STEP[1]!, sfx: 'thud' },
      { at: LAND + 2 * STEP[1]!, sfx: 'thud' },
      { at: CUT, sfx: 'caw' },
    ],
  },
};

