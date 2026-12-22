/**
 * Too many elbows (T-165), the bane of the Usher of the Undercrown: it is always the knife behind you. At your back a seam
 * sewn shut in the air tears open, and a long grey arm, sewn together out of more arms than one, unfolds over your head an
 * elbow at a time, sets its needle in the sand in front of you and draws it back along the sand to the seam.
 *
 * What hurts: each segment of the arm from the moment it lies still overhead until the needle rests by the seam (two beads
 * along it, the bone spurs broken out of its underside, 35 px up and higher, so only a jump meets them; as the needle is
 * drawn home the arm folds back into the seam over it, still wounding, all but the segment sliding in), and the needle from
 * the moment it is driven in until it rests by the seam. So for the whole of the drag the needle and the arm over it are
 * one hooked shape, a blade on the sand under a roof, swept back into the seam behind you and shortening as it goes.
 * Nothing else: the dust, the ichor, the sparks and the scratch it leaves are only to be looked at.
 *
 * The way through: before it strikes, get out from under the arm, past the mark where the needle comes down (the Usher's
 * side; the Usher itself does not hurt) or behind the seam. Caught under it, the needle cannot be hopped (the elbows are
 * waiting over it): keep your feet on the sand and dash through the needle as it is drawn past.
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
/** Where along a segment its beads lie (share of its length, from the shoulder end). */
const BEADS = [0.25, 0.75] as const;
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
/** While the needle is dragged home the arm draws itself back into the seam: a segment goes in once the shoulder-to-wrist
 *  span is under FOLD of what the segments left would reach, sliding in over SLIDE seconds (so it never coils up). */
const FOLD = 0.8;
const SLIDE = 0.06;
/** The middle of the seam's slit, below the shoulder (px): where a segment going in ends up. */
const SLIT = -2;
/** Seconds the seam takes to sew itself shut and the scratch to cool, after the last hurt. */
const AFTER = 1.8;
/** How long the scratch and the stains stay whole before they fade out at the very end of the aftermath (s). */
const SCAR_FADE = 0.6;
/** Glyph frames: the seam's warning steps, the needle column's, the scratch tiles' width and the scrape-line tiles' (px). */
const SEAM_STEPS = 7;
const FALL_STEPS = 4;
const TILE = 32;
const TRAIL = 48;
/** The chevrons' spacing in a scrape-line tile (px): tiles overlap, laid a whole number of these apart, so they agree. */
const CHEV = 16;
/** The scrape line's march (fps, 4 frames) and its white flash (frame 4) about the moment the needle goes in (s, from it). */
const MARCH = 12;
const FLASH = [-0.05, 0.07] as const;
/** The seam's torn-open hero frame holds this long (s), with a flash of light at the seam. */
const TEAR = 0.08;
/** The warning's pips along the arm's path: by what share of the warning all are in, and when the first flares (the rest
 *  follow in the order the arm will unfold). Until they flare they stay dim, so the needle's mark and the scrape line
 *  under it are the first thing read: the arm only threatens a jumper. */
const PIP_IN = 0.35;
const PIP_FLARE = 0.7;
const PIP_DIM = 0.35;
/** Seconds the needle's bite in the sand shows (5 frames at 15 fps). */
const BITE = 0.33;

const D2R = Math.PI / 180;
const K = 'stalker-warden.';
type Pt = [number, number];

/** The laid arm in its own frame (u along the reach, v down), the shoulder at (0, 0): its joints. */
function laid(n: number): Pt[] {
  const [t1, b] = POSE[n] ?? POSE[4]!;
  const out: Pt[] = [[0, 0]];
  for (let k = 0; k < n; k++) {
    const t = (t1 + k * b) * D2R;
    const [u, v] = out[k]!;
    out.push([u + SEG * Math.cos(t), v + SEG * Math.sin(t)]);
  }
  return out;
}
const reachOf = (n: number): number => laid(n)[n]![0];
const dropOf = (n: number): number => laid(n)[n]![1];

/** A chain of n segments, the same bend at every elbow, from the shoulder to a wrist `d` away at angle `phi`; never bent
 *  past 2π/(n+1) at an elbow, so it can never close into a ring. */
function curl(n: number, d: number, phi: number): Pt[] {
  const chord = (b: number): number => (b < 1e-6 ? n * SEG : (SEG * Math.sin((n * b) / 2)) / Math.sin(b / 2));
  let lo = 0;
  let hi = (2 * Math.PI) / (n + 1);
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (chord(m) > d) lo = m;
    else hi = m;
  }
  const b = (lo + hi) / 2;
  const t1 = phi - ((n - 1) * b) / 2;
  const out: Pt[] = [[0, 0]];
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

/** The arm at age a: its joints in the world, how many segments are out (the last may still be swinging), how strongly it
 *  is drawn, and, while the needle is drawn home, the segment sliding back into the seam ([its far end, its near end, alpha]). */
function arm(s: { x: number; y: number; q?: number[] }, a: number): { joints: Pt[]; out: number; alpha: number; slide?: [Pt, Pt, number] } {
  const { e, n, hs, v, scrape, last } = read(s);
  const top = s.y - hs;
  const at = (p: Pt): Pt => [s.x + e * p[0], top + p[1]];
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
    const [u, w] = j[k]!;
    j.push([u + SEG * Math.cos(t), w + SEG * Math.sin(t)]);
    return { joints: j.map(at), out: k + 1, alpha: 1 };
  }
  if (a < scrape) return { joints: base.map(at), out: n, alpha: 1 };
  // Drawn home: the wrist rides the needle back, and whenever the span grows short the shoulder-most segment slides back
  // into the seam, so the elbows fold away behind the wrist instead of coiling up.
  const chain = (t: number): { joints: Pt[]; slide?: [Pt, Pt, number] } => {
    const du = Math.max(0.5, (needle(s, t) - s.x) * e);
    const dv = hs - WRIST;
    const d = Math.hypot(du, dv);
    let m = n;
    while (m > 2 && d < (m - 1) * SEG * FOLD) m--;
    const sl = m < n ? ramp(m * SEG * FOLD - d, 0, v * SLIDE * 0.8) : 1;
    if (sl >= 1) return { joints: curl(m, d, Math.atan2(dv, du)) };
    // The first elbow slides back to the seam, and the segment going in turns from where it lay to lie along the slit,
    // under the seam's lips, fading.
    const j1 = curl(m + 1, d, Math.atan2(dv, du))[1]!;
    const P: Pt = [j1[0] * (1 - sl), j1[1] * (1 - sl)];
    const rest = curl(m, Math.hypot(du - P[0], dv - P[1]), Math.atan2(dv - P[1], du - P[0])).map(([u, w]): Pt => [u + P[0], w + P[1]]);
    const t0 = Math.atan2(j1[1], j1[0]);
    const th = t0 + (Math.PI / 2 - t0) * sl;
    const [cu, cv] = [(j1[0] / 2) * (1 - sl), (j1[1] / 2) * (1 - sl) + SLIT * sl];
    const [hu, hv] = [(SEG / 2) * Math.cos(th), (SEG / 2) * Math.sin(th)];
    return { joints: rest, slide: [[cu - hu, cv - hv], [cu + hu, cv + hv], 1 - sl] };
  };
  if (a < last) {
    const { joints, slide } = chain(a);
    return { joints: joints.map(at), out: joints.length - 1, alpha: 1, slide: slide && [at(slide[0]), at(slide[1]), slide[2]] };
  }
  // Snatched back: what is left of it is pulled into the seam, fading.
  const u = ramp(a, last, last + SNATCH);
  const j = chain(last).joints.map(at).map(([x, y]): Pt => [x + (s.x - x) * u * u, y + (top - y) * u * u]);
  return { joints: j, out: j.length - 1, alpha: 1 - u };
}

/** Where the laid arm will hurt: two beads along each segment, at a quarter and three quarters of it. */
function pips(s: { x: number; y: number; q?: number[] }): Pt[] {
  const { joints } = arm(s, UNFOLD);
  const out: Pt[] = [];
  for (let k = 1; k < joints.length; k++) {
    const [x0, y0] = joints[k - 1]!;
    const [x1, y1] = joints[k]!;
    for (const q of BEADS) out.push([x0 + (x1 - x0) * q, y0 + (y1 - y0) * q]);
  }
  return out;
}

/** A segment between two joints: the frame for its angle (every 10 degrees, 0 to 90), mirrored for the rest. */
function limb(x0: number, y0: number, x1: number, y1: number, alpha = 1): Glyph {
  let deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
  if (deg < 0) deg += 180;
  const flip = deg > 90;
  return { anim: `${K}seg`, f: Math.round((flip ? 180 - deg : deg) / 10), x: (x0 + x1) / 2, y: (y0 + y1) / 2, flip, alpha };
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
    if (a >= last) return out;
    if (a < scrape) {
      // The laid segments: two beads along each, high over the sand.
      pips(s).forEach(([x, y], i) => {
        if (a >= ((Math.floor(i / 2) + 1) * UNFOLD) / n) out.push(about(x, y, BEAD, BEAD));
      });
    } else {
      // Drawn home, it still wounds all along what is left of it overhead (not the segment sliding into the seam): a roof
      // over the needle, so whoever is caught under it cannot hop the needle and must keep their feet down and dash.
      const { joints } = arm(s, a);
      for (let k = 1; k < joints.length; k++) {
        const [x0, y0] = joints[k - 1]!;
        const [x1, y1] = joints[k]!;
        for (const q of BEADS) out.push(about(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, BEAD, BEAD));
      }
    }
    if (a >= UNFOLD + DRIVE) out.push(stand(needle(s, a), s.y, BLADE_W, BLADE_H));
    return out;
  },
  look: (s, a, t) => {
    const { e, n, xh, hs, scrape, end, last, reach, v } = read(s);
    const flip = e < 0;
    const top = s.y - hs;
    const out: Glyph[] = [];
    const len = Math.max(0, reach - SHORT);
    const stab = UNFOLD + DRIVE;
    // The way the needle will be dragged back to the seam: a bright groove with chevrons marching along it toward the seam.
    // It flashes white as the needle goes in, and while the needle is drawn home it shows the way still ahead of it.
    const trail = (alpha: number): void => {
      const count = Math.max(1, Math.ceil(len / TRAIL));
      const f = a - stab >= FLASH[0] && a - stab < FLASH[1] ? 4 : frameAt(a + s.wait, MARCH) % 4;
      const done = a < scrape ? 0 : (xh - needle(s, a)) * e;
      const h = TRAIL / 2;
      for (let i = 0; i < count; i++) {
        // From the stab mark to the seam, tiles a whole number of chevrons apart; each fades once the needle is past it.
        const mid = count < 2 ? len / 2 : h + CHEV * Math.round((i * (len - TRAIL)) / (count - 1) / CHEV);
        const k = alpha * (1 - ramp(done, mid - h / 2, mid + h / 2));
        if (k > 0.02) out.push({ anim: `${K}trail`, f, x: xh - e * mid, y: s.y, flip, alpha: k });
      }
    };
    const beads = pips(s);
    if (a < 0) {
      // Its warning. First and brightest, what a grounded wanderer must read: the column where the needle comes down and
      // the scrape line from it back to the seam. Behind them the seam's stitches pop one by one, and the arm's path is a
      // dim dotted line of pips that flares, in the order the arm will unfold, only near the end.
      const k = Math.max(0, Math.min(0.999, 1 + a / s.wait));
      out.push({ anim: `${K}seam`, f: Math.min(SEAM_STEPS - 1, Math.floor(k * SEAM_STEPS)), x: s.x, y: top, flip, alpha: 0.6 + 0.4 * ramp(k, 0, 0.15) });
      trail(0.75 + 0.25 * ramp(k, 0, 0.3));
      out.push({ anim: `${K}fall`, f: Math.min(FALL_STEPS - 1, Math.floor(k * FALL_STEPS)), x: xh, y: s.y, flip, alpha: 0.75 + 0.25 * ramp(k, 0, 0.2) });
      beads.forEach(([x, y], i) => {
        const u = i / beads.length;
        const born = PIP_IN * u;
        if (k < born) return;
        const flare = PIP_FLARE + (1 - PIP_FLARE) * 0.8 * u;
        const f = k >= flare ? 2 : k >= PIP_FLARE ? 1 : 0;
        const alpha = f ? 1 : PIP_DIM + 0.2 * ramp(k, born, PIP_FLARE);
        out.push({ anim: `${K}pip`, f, x, y, alpha });
      });
      return out;
    }
    // The scratch it leaves, a tile at a time, cut open behind the needle as it passes, cooling; whole until the very end,
    // then fading.
    const tiles = Math.max(1, Math.ceil(len / TILE));
    const each = len / tiles;
    const gone = 1 - ramp(a, s.life - SCAR_FADE, s.life);
    for (let i = 0; i < tiles; i++) {
      const since = a - (scrape + (i * each) / v);
      if (since < 0) continue;
      out.push({ anim: `${K}scar`, f: Math.min(5, frameAt(since, 6)), x: s.x + e * (reach - (i + 0.5) * each), y: s.y, flip, alpha: gone });
    }
    const A = a < last + SNATCH ? arm(s, a) : undefined;
    // The segment sliding back into the seam goes under the seam's lips.
    if (A?.slide) {
      const [[x0, y0], [x1, y1], k] = A.slide;
      out.push(limb(x0, y0, x1, y1, k * A.alpha));
    }
    // The seam: torn open, held open while the arm is out, then sewn shut.
    if (a < last) out.push({ anim: `${K}seam`, f: a < TEAR ? SEAM_STEPS : SEAM_STEPS + 1 + (frameAt(a, 7) % 2), x: s.x, y: top, flip });
    else out.push({ anim: `${K}close`, f: Math.min(6, frameAt(a - last, 10)), x: s.x, y: top, flip, alpha: gone });
    // Where the needle comes down, flickering hot, until it does; the way back, bright, until the needle has passed.
    if (a < stab) out.push({ anim: `${K}fall`, f: FALL_STEPS - 1 - (frameAt(a, 12) % 2), x: xh, y: s.y, flip });
    if (a < end) trail(0.85 + 0.15 * ramp(a, 0, stab));
    // The arm's path, each pip until its segment swings out over it.
    beads.forEach(([x, y], i) => {
      if (a < (Math.floor(i / 2) * UNFOLD) / n) out.push({ anim: `${K}pip`, f: 2 - (frameAt(a, 12) % 2), x, y });
    });
    // The needle's bite in the sand.
    if (a >= stab && a < stab + BITE) out.push({ anim: `${K}bite`, f: frameAt(a - stab, 15), x: xh, y: s.y, flip });
    if (A) {
      const { joints, out: m, alpha } = A;
      for (let k = 1; k <= m; k++) out.push(limb(joints[k - 1]![0], joints[k - 1]![1], joints[k]![0], joints[k]![1], alpha));
      // The elbows, each split and weeping once it has snapped open.
      for (let k = 1; k < m; k++) {
        const born = Math.min(UNFOLD, (k * UNFOLD) / n);
        out.push({ anim: `${K}elbow`, f: a - born < 0.125 ? Math.min(1, frameAt(a - born, 16)) : 2 + (frameAt(a - born + k * 0.13, 9) % 3), x: joints[k]![0], y: joints[k]![1], flip, alpha });
      }
      if (a >= UNFOLD && a < last) {
        const h = a - UNFOLD;
        const f = h < DRIVE ? Math.min(1, Math.floor((h / DRIVE) * 2)) : h < STAB + 0.03 ? 2 : 3 + (frameAt(a, 12) % 2);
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
    if (a < last + 0.4) out.push([s.x, s.y - hs, 46, a < 0 ? 0.3 + 0.4 * (1 + a / s.wait) : a < TEAR ? 0.9 : 0.75 * (1 - ramp(a, last, last + 0.4))]);
    if (a >= UNFOLD && a < last) out.push([needle(s, a), s.y - 6, 30, 0.6]);
    return out;
  },
  // A knuckle cracks in the seam as the warning begins and again, closer, just before it strikes; the seam tears; the
  // needle goes in with a ring of steel and is dragged home with a rasp.
  sound: {
    tell: 'bones',
    strike: 'squelch',
    more: [
      { at: -0.3, sfx: 'bones' },
      { at: UNFOLD + DRIVE, sfx: 'metal' },
      { at: UNFOLD + STAB, sfx: 'blade' },
    ],
  },
};
