/**
 * A body for anything that stands on two legs (T-172): a build gives the bones, a stance where the hips, hands and feet
 * are, and `rig()` finds the joints between them. The painters hang armour, rags and flesh on what it returns.
 */
import { elbow, lerp, turn, type Figure, type Mat, type Pt, type Pt3 } from '../lib/figure.ts';
import type { Color } from '../lib/pixmap.ts';

export interface Build {
  /** Half the shoulders' width, and the spine's length. */
  hw: number;
  spine: number;
  /** Upper arm and forearm, thigh and shin. */
  arm: Pt;
  leg: Pt;
  /** From the shoulders to the middle of the head. */
  neck: number;
}

export interface Stance {
  hip: Pt;
  /** The torso's lean: positive forward. */
  lean: number;
  nod?: Pt;
  /** Feet: [x, y, the toes' turn]; y is 0 on the ground and negative above it. */
  near: Pt3;
  far: Pt3;
  handN: Pt;
  handF: Pt;
  bendN?: number;
  bendF?: number;
  /** Which way the knees fold: −1 forward (people), 1 back (beasts). */
  knee?: number;
  /** Where the cloth's wave is, and how far it streams. */
  wave?: number;
  flow?: number;
}

export interface Bones {
  hip: Pt;
  neck: Pt;
  head: Pt;
  shN: Pt;
  shF: Pt;
  elN: Pt;
  elF: Pt;
  haN: Pt;
  haF: Pt;
  hiN: Pt;
  hiF: Pt;
  knN: Pt;
  knF: Pt;
  anN: Pt;
  anF: Pt;
  /** A point on the torso: x in half widths (−1 back, 1 front), y from the hips (0) to the shoulders (1). */
  b(x: number, y: number): [number, number];
}

export const reach = (a: Pt, b: Pt, l: number): [number, number] => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return d <= l ? [b[0], b[1]] : [a[0] + ((b[0] - a[0]) * l) / d, a[1] + ((b[1] - a[1]) * l) / d];
};
export const p3 = (p: Pt, r: number): Pt3 => [p[0], p[1], r];
export const along = (a: Pt, b: Pt, t: number): [number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

export function rig(u: Build, s: Stance): Bones {
  const b = (x: number, y: number): [number, number] => turn([s.hip[0] + x * u.hw, s.hip[1] - y * u.spine], s.lean, s.hip);
  const neck = b(0.1, 1.04),
    shN = b(-0.45, 0.88),
    shF = b(0.62, 0.9);
  const haN = reach(shN, s.handN, (u.arm[0] + u.arm[1]) * 0.98),
    haF = reach(shF, s.handF, (u.arm[0] + u.arm[1]) * 0.98);
  const hiN: Pt = [s.hip[0] - u.hw * 0.24, s.hip[1]],
    hiF: Pt = [s.hip[0] + u.hw * 0.28, s.hip[1]];
  const lift = u.leg[1] * 0.3;
  const len = (u.leg[0] + u.leg[1]) * 0.99;
  const anN = reach(hiN, [s.near[0], s.near[1] - lift], len),
    anF = reach(hiF, [s.far[0], s.far[1] - lift], len);
  const kb = s.knee ?? -1;
  return {
    hip: s.hip, neck, b, shN, shF, haN, haF, hiN, hiF, anN, anF,
    head: [neck[0] + (s.nod?.[0] ?? 0) + u.neck * 0.12, neck[1] - u.neck + (s.nod?.[1] ?? 0)],
    elN: elbow(shN, haN, u.arm[0], u.arm[1], s.bendN ?? 1), elF: elbow(shF, haF, u.arm[0], u.arm[1], s.bendF ?? 1),
    knN: elbow(hiN, anN, u.leg[0], u.leg[1], kb), knF: elbow(hiF, anF, u.leg[0], u.leg[1], kb),
  };
}

/** The run and walk paths of a foot, as shares of the reach and the lift: down with the ground, then through. */
const STEP: readonly (readonly [number, number, number, number])[] = [
  [0, 1, 0, -0.3], [0.14, 0.52, 0, 0], [0.32, -0.3, 0, 0], [0.46, -1, 0.06, 0.5], [0.6, -1.12, 0.62, 0.95], [0.74, -0.35, 1, 0.55], [0.88, 0.7, 0.62, 0], [1, 1, 0, -0.3],
];
export function step(u: number, reachX: number, liftY: number): Pt3 {
  const p = ((u % 1) + 1) % 1;
  const i = STEP.findIndex((k) => k[0] > p),
    a = STEP[i - 1],
    b = STEP[i],
    t = (p - a[0]) / (b[0] - a[0]);
  return [lerp(a[1], b[1], t) * reachX, -lerp(a[2], b[2], t) * liftY, lerp(a[3], b[3], t) * Math.min(1, liftY / 4)];
}

/** A sword, or any straight blade, from the hand along an angle: the edge catches the light down its whole length. */
export function sword(f: Figure, [x, y]: Pt, angle: number, len: number, w: number, blade: Mat, hilt: Mat, { guard = 2.4, grip = 2.6, notch = 0, runes }: { guard?: number; grip?: number; notch?: number; runes?: readonly Color[] } = {}): void {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const at = (u: number, v: number): Pt => [x + c * u - s * v, y + s * u + c * v];
  const edge: Pt[] = [at(1.4, -w), at(len * 0.78, -w * 0.92), at(len, w * 0.1), at(len * 0.78, w), at(1.4, w)];
  if (notch) edge.splice(1, 0, at(len * 0.44, -w), at(len * 0.48, -w * 0.1), at(len * 0.53, -w * 0.96));
  f.poly(edge, blade, { round: Math.max(0.8, w * 0.9), bias: 0.8 });
  if (runes) {
    // A groove down the middle of the blade, and what is written in it: strokes of two lengths, never two alike together.
    f.carve([at(3, 0), at(len * 0.8, 0)], -2);
    for (let u = 4, i = 0; u < len * 0.74; u += 3 + (i % 3 === 1 ? 1 : 0), i++) {
      f.spot(...at(u, 0), runes[i % runes.length]!);
      if (i % 2) f.spot(...at(u + 1, 0), runes[(i + 1) % runes.length]!);
    }
  }
  f.wire([at(1.2, -guard), at(1.2, guard)], hilt, hilt.c.length - 2);
  f.wire([at(-0.6, 0), at(-grip, 0)], hilt, 1);
  f.dot(...at(-grip - 0.8, 0), hilt, hilt.c.length - 1);
}

type Pose = { readonly [key: string]: unknown };
const NOT_BETWEEN = new Set(['bendN', 'bendF', 'knee']);
/**
 * The pose `k` of the way from `a` to `b`, for the drawings between two keys (T-173): under 0 it gathers, past 1 it carries
 * through. Everything travels straight, so `set` puts right what swings on an arc: a hand going over the head, its blade.
 */
export function between<P extends object>(a: P, b: P, k: number, set: Partial<P> = {}): P {
  const A = a as Pose,
    B = b as Pose,
    out: Record<string, unknown> = {};
  const mid = (p: unknown, q: unknown): unknown => {
    if (typeof p === 'number' && typeof q === 'number') return lerp(p, q, k);
    if (Array.isArray(p) && Array.isArray(q) && p.length === q.length) return p.map((v, i) => mid(v, q[i]));
    return k < 0.5 ? p : q;
  };
  for (const key of new Set([...Object.keys(A), ...Object.keys(B)])) {
    const p = A[key],
      q = B[key];
    out[key] = p === undefined ? q : q === undefined ? p : NOT_BETWEEN.has(key) ? (k < 0.5 ? p : q) : mid(p, q);
  }
  return { ...out, ...set } as P;
}
