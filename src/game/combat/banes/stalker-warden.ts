/**
 * Too many elbows (T-165), the bane of the Usher of the Undercrown: it is always the knife behind you. At your back a seam
 * sewn shut in the air tears open, and a long grey arm, sewn together out of more arms than one, unfolds over your head an
 * elbow at a time, sets its needle in the sand in front of you and draws it back along the sand to the seam.
 *
 * What hurts: each segment of the arm once it lies still overhead (two beads along it, 31 px up and higher, so only a jump
 * meets them), and the needle from the moment it is driven in until it rests by the seam. Nothing else: the dust, the
 * ichor, the sparks and the scratch it leaves are only to be looked at.
 *
 * The way through: before it strikes, get out from under the arm, past the mark where the needle comes down (the Usher's
 * side; the Usher itself does not hurt) or behind the seam; caught under it, keep your feet on the sand and dash through
 * the needle as it is drawn past.
 *
 * Its pictures are scripts/banes/stalker-warden.mjs, which keeps SEG, WRIST and POSE alike with this file.
 */
import type { Box } from '../types.ts';
import { about, frameAt, part, ramp, stand, type Bane, type Glyph } from '../bane.ts';

// ── Tuning knobs ──
/** One segment of the arm, joint to joint (px). */
const SEG = 22;
/** How many segments it unfolds, by rage (0, 1, 2); fewer where the walls stand too close for them. */
const COUNT = [4, 5, 5];
/** How each arm lies once unfolded: its first segment's angle under the level (deg, below 0 it rises out of the seam), and the bend at every elbow (deg). */
const POSE: Readonly<Record<number, readonly [number, number]>> = { 3: [-6, 28], 4: [-20, 25], 5: [-26, 20] };
/** How high the wrist hangs over the sand (px): the needle reaches from it to the sand. */
const WRIST = 34;
/** The needle's hurt box, standing on the sand under the wrist (px). */
const BLADE_W = 6;
const BLADE_H = 32;
/** A laid segment hurts as two beads this big (px), at a quarter and three quarters of its length. */
const BEAD = 6;
/** The share of the arm's reach that lies behind the wanderer, on the far side from the Usher; the rest lies before them. */
const BEHIND = 0.55;
/** How near a wall the seam or the needle may come (px). */
const EDGE = 12;
/** Seconds for all its segments to swing out over the top, one after another. */
const UNFOLD = 0.42;
/** Seconds from the hand's coming out to the needle's being driven into the sand, and to the scrape's beginning. */
const DRIVE = 0.075;
const STAB = 0.1;
/** How fast the needle is drawn back along the sand (px/s), by rage. */
const SPEED = [180, 200, 220];
/** The needle stops this far short of the seam (px), and rests there this long, still sharp (s). */
const SHORT = 8;
const HOLD = 0.08;
/** Seconds for the arm to be snatched back into the seam once the needle is spent. */
const SNATCH = 0.12;
/** Seconds the seam takes to sew itself shut and the scratch to cool, after the last hurt. */
const AFTER = 1.5;
/** Glyph frames: the seam's warning steps, and the scratch tiles' width (px). */
const SEAM_STEPS = 7;
const MARK_STEPS = 6;
const TILE = 32;

const D2R = Math.PI / 180;
const K = 'stalker-warden.';

/** The laid arm in its own frame (u along the reach, v down), the shoulder at (0, 0): its joints. */
function laid(n: number): [number, number][] {
  const [t1, b] = POSE[n] ?? POSE[4]!;
  const out: [number, number][] = [[0, 0]];
  for (let k = 0; k < n; k++) {
    const t = (t1 + k * b) * D2R;
    const [u, v] = out[k]!;
    out.push([u + SEG * Math.cos(t), v + SEG * Math.sin(t)]);
  }
  return out;
}
const reachOf = (n: number): number => laid(n)[n]![0];
const dropOf = (n: number): number => laid(n)[n]![1];

/** A chain of n segments, the same bend at every elbow, from the shoulder to a wrist `d` away at angle `phi`. */
function curl(n: number, d: number, phi: number): [number, number][] {
  const chord = (b: number): number => (b < 1e-6 ? n * SEG : (SEG * Math.sin((n * b) / 2)) / Math.sin(b / 2));
  let lo = 0;
  let hi = (2 * Math.PI) / n - 1e-4;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (chord(m) > d) lo = m;
    else hi = m;
  }
  const b = (lo + hi) / 2;
  const t1 = phi - ((n - 1) * b) / 2;
  const out: [number, number][] = [[0, 0]];
  for (let k = 0; k < n; k++) {
    const [u, v] = out[k]!;
    out.push([u + SEG * Math.cos(t1 + k * b), v + SEG * Math.sin(t1 + k * b)]);
  }
  return out;
}

/** Its numbers: q = [e (which way the arm reaches from the seam), n, the stab's x, the seam's height, the scrape's speed]. */
const read = (s: { x: number; q?: number[] }) => {
  const [e = 1, n = 4, xh = 0, hs = 57, v = 180] = s.q ?? [];
  const reach = Math.abs(xh - s.x);
  const scrape = UNFOLD + STAB;
  const end = scrape + Math.max(0, reach - SHORT) / v;
  return { e, n, xh, hs, v, reach, scrape, end, last: end + HOLD };
};

/** Where the needle stands on the sand at age a. */
function needle(s: { x: number; q?: number[] }, a: number): number {
  const { e, xh, v, scrape, end, reach } = read(s);
  if (a < scrape) return xh;
  if (a >= end) return s.x + e * Math.min(SHORT, reach);
  return xh - e * v * (a - scrape);
}

/** The arm's joints in the world at age a, and how many of its segments are out (the last may still be swinging). */
function arm(s: { x: number; y: number; q?: number[] }, a: number): { joints: [number, number][]; out: number } {
  const { e, n, hs, scrape, last } = read(s);
  const top = s.y - hs;
  const at = (j: [number, number][]): [number, number][] => j.map(([u, v]) => [s.x + e * u, top + v]);
  const base = laid(n);
  if (a < UNFOLD) {
    // Segment k swings out over the top during its own share of the unfolding: from straight up to where it lies.
    const step = UNFOLD / n;
    const k = Math.min(n - 1, Math.floor(a / step));
    const p = Math.min(1, (a - k * step) / step);
    const [t1, b] = POSE[n] ?? POSE[4]!;
    const goal = t1 + k * b;
    const g = 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2;
    const t = (-90 + (goal + 90) * g) * D2R;
    const j = base.slice(0, k + 1);
    const [u, v] = j[k]!;
    j.push([u + SEG * Math.cos(t), v + SEG * Math.sin(t)]);
    return { joints: at(j), out: k + 1 };
  }
  if (a < scrape) return { joints: at(base), out: n };
  const x = needle(s, a);
  const du = Math.max(0.5, (x - s.x) * e);
  const dv = hs - WRIST;
  const joints = at(curl(n, Math.hypot(du, dv), Math.atan2(dv, du)));
  if (a < last) return { joints, out: n };
  const gone = Math.ceil(n * (1 - ramp(a, last, last + SNATCH)));
  return { joints: joints.slice(0, gone + 1), out: gone };
}

/** A segment between two joints: the frame for its angle (every 10 degrees, 0 to 90), mirrored for the rest. */
function limb(x0: number, y0: number, x1: number, y1: number): Glyph {
  let deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  if (deg < 0) deg += 180;
  const flip = deg > 90;
  return { anim: `${K}seg`, f: Math.round((flip ? 180 - deg : deg) / 10), x: (x0 + x1) / 2, y: (y0 + y1) / 2, flip, front: true };
}

export const bane: Bane = {
  id: 'bane.stalker-warden',
  kind: 'stalker-warden',
  name: 'Too many elbows',
  tell: 1,
  make: (c) => {
    let n = COUNT[Math.max(0, Math.min(2, c.rage))]!;
    while (n > 3 && reachOf(n) + 2 * EDGE > c.r - c.l) n--;
    const reach = reachOf(n);
    const e = -c.dir;
    const lo = c.l + EDGE;
    const hi = c.r - EDGE;
    // The seam opens behind you, on the far side from the Usher; the needle comes down before you.
    let xs = Math.max(lo, Math.min(hi, c.aim + c.dir * BEHIND * reach));
    let xh = xs + e * reach;
    if (xh < lo || xh > hi) {
      xh = Math.max(lo, Math.min(hi, xh));
      xs = Math.max(lo, Math.min(hi, xh - e * reach));
    }
    const y = c.floor(Math.max(c.l, Math.min(c.r, c.aim)));
    const v = SPEED[Math.max(0, Math.min(2, c.rage))]!;
    const shot = part(bane, { x: Math.round(xs), y, life: 0, q: [e, n, Math.round(xh), WRIST + dropOf(n), v] });
    shot.life = read(shot).last + AFTER;
    return [shot];
  },
  until: (s) => read(s).last,
  hurt: (s, a) => {
    const { n, scrape, last } = read(s);
    const out: Box[] = [];
    if (a < scrape) {
      // The laid segments: two beads along each, high over the sand.
      const { joints } = arm(s, Math.max(a, UNFOLD));
      for (let k = 1; k <= n; k++) {
        if (a < (k * UNFOLD) / n) break;
        const [x0, y0] = joints[k - 1]!;
        const [x1, y1] = joints[k]!;
        for (const q of [0.25, 0.75]) out.push(about(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, BEAD, BEAD));
      }
    }
    if (a >= UNFOLD + DRIVE && a < last) out.push(stand(needle(s, a), s.y, BLADE_W, BLADE_H));
    return out;
  },
  look: (s, a, t) => {
    const { e, n, hs, scrape, end, last, reach, v } = read(s);
    const flip = e < 0;
    const top = s.y - hs;
    const out: Glyph[] = [];
    if (a < 0) {
      // Its warning: the seam's stitches pop one by one; the arm's path, the needle's mark and its scrape are drawn in violet.
      const k = Math.max(0, Math.min(0.999, 1 + a / s.wait));
      out.push({ anim: `${K}mark${n}`, f: Math.min(MARK_STEPS - 1, Math.floor(k * MARK_STEPS)), x: s.x, y: s.y, flip, alpha: 0.45 + 0.55 * ramp(k, 0, 0.35) });
      out.push({ anim: `${K}seam`, f: Math.min(SEAM_STEPS - 1, Math.floor(k * SEAM_STEPS)), x: s.x, y: top, flip, alpha: ramp(k, 0, 0.12) * 0.6 + 0.4 });
      return out;
    }
    // The scratch it leaves, a tile at a time once the needle is past it, cooling.
    const len = Math.max(0, reach - SHORT);
    const tiles = Math.max(1, Math.ceil(len / TILE));
    const each = len / tiles;
    for (let i = 0; i < tiles; i++) {
      const since = a - (scrape + ((i + 1) * each) / v);
      if (since < 0) continue;
      out.push({ anim: `${K}scar`, f: frameAt(since, 6), x: s.x + e * (reach - (i + 0.5) * each), y: s.y, flip, alpha: 1 - ramp(a, s.life - 0.45, s.life) });
    }
    // The seam: torn open, held open while the arm is out, then sewn shut.
    if (a < last) out.push({ anim: `${K}seam`, f: a < 0.05 ? SEAM_STEPS : SEAM_STEPS + 1 + (frameAt(a, 7) % 2), x: s.x, y: top, flip });
    else out.push({ anim: `${K}close`, f: frameAt(a - last, 10), x: s.x, y: top, flip });
    // Where the needle comes down, until it does.
    if (a < UNFOLD + DRIVE) out.push({ anim: `${K}mark${n}`, f: MARK_STEPS - 1 - (frameAt(a, 12) % 2), x: s.x, y: s.y, flip, alpha: 1 - 0.6 * ramp(a, 0, UNFOLD + DRIVE) });
    if (a < last + SNATCH) {
      const { joints, out: m } = arm(s, a);
      for (let k = 1; k <= m; k++) out.push(limb(joints[k - 1]![0], joints[k - 1]![1], joints[k]![0], joints[k]![1]));
      // The elbows, each split and weeping once it has snapped open.
      for (let k = 1; k < m; k++) {
        const born = Math.min(UNFOLD, (k * UNFOLD) / n);
        out.push({ anim: `${K}elbow`, f: a - born < 0.125 ? frameAt(a - born, 24) : 3 + (frameAt(a - born + k * 0.13, 9) % 3), x: joints[k]![0], y: joints[k]![1], flip, front: true });
      }
      if (a >= UNFOLD && a < last) {
        const h = a - UNFOLD;
        const f = h < DRIVE ? Math.min(2, Math.floor((h / DRIVE) * 3)) : h < STAB + 0.03 ? 3 : 4 + (frameAt(a, 12) % 2);
        out.push({ anim: `${K}hand`, f, x: needle(s, a), y: s.y, flip, front: true });
      }
      if (a >= scrape && a < end) out.push({ anim: `${K}scrape`, f: frameAt(a, 16), x: needle(s, a), y: s.y, flip, front: true });
    }
    void t;
    return out;
  },
  light: (s, a) => {
    const { hs, last } = read(s);
    const out: [number, number, number, number][] = [];
    if (a < last + 0.4) out.push([s.x, s.y - hs, 46, a < 0 ? 0.3 + 0.4 * (1 + a / s.wait) : 0.75 * (1 - ramp(a, last, last + 0.4))]);
    if (a >= UNFOLD && a < last) out.push([needle(s, a), s.y - 6, 30, 0.6]);
    return out;
  },
  sound: { tell: 'bones', strike: 'squelch', more: [{ at: UNFOLD + DRIVE, sfx: 'metal' }, { at: UNFOLD + STAB, sfx: 'hiss' }] },
};
