/**
 * The wanderer (T-172): one skeleton, a pose per frame, and the clothes hung on it, painted a layer at a time for
 * `hero-look.ts`. Facing right; the near arm is the sword arm and the far one carries the lantern.
 *
 * The collision body stays 10 × 22 with its feet on y = 0: the helm, the horns and the cloth reach past it, nothing else
 * does. Frames keep their old order within each animation, so gameplay reads the same moments.
 */
import { Pixmap, hex, type Color } from '../lib/pixmap.ts';
import { Figure, elbow, lerp, mat, turn, type Mat, type Pt, type Pt3 } from '../lib/figure.ts';

export const HERO_W = 40;
export const HERO_H = 36;
const OX = 20;
const OY = 35;

/** Everything a frame needs to know about the body; lengths in pixels, angles in radians. */
export interface Pose {
  hip: Pt;
  /** The torso's lean: positive forward. */
  lean: number;
  /** The head's own shift from the neck. */
  nod: Pt;
  /** Near and far feet: ankle over [x, y], and the toes' turn (positive points them down). */
  near: Pt3;
  far: Pt3;
  /** Hands. */
  sword: Pt;
  lamp: Pt;
  /** Which way the elbows fold. */
  bendN?: number;
  bendF?: number;
  /** Cloth: how far it streams behind (0 hangs, 1 flies), how much it is lifted, and where its wave is. */
  flow: number;
  lift?: number;
  wave: number;
  /** The drawn blade: its angle from the hand, 0 straight ahead, positive down. Absent: it is in the scabbard. */
  blade?: number;
  /** The lantern stands on the ground here instead of hanging from the hand. */
  lampAt?: Pt;
  /** Lying down: the whole figure is laid out by hand. */
  lying?: boolean;
  squash?: number;
}

const S = Math.sin;
const TAU = Math.PI * 2;

/** The run's foot path: stance along the ground, heel up behind, knee through. */
const STRIDE: readonly (readonly [number, number, number, number])[] = [
  [0, 5.6, 0, -0.35], [0.12, 3, 0, 0], [0.28, -2, 0, 0], [0.42, -6, -0.6, 0.6], [0.56, -7.2, -4.6, 1.2], [0.7, -2.4, -6.2, 0.7], [0.84, 3.6, -4.2, 0.1], [1, 5.6, 0, -0.35],
];
function stride(p: number): Pt3 {
  p = ((p % 1) + 1) % 1;
  const i = STRIDE.findIndex((k) => k[0] > p);
  const a = STRIDE[i - 1],
    b = STRIDE[i],
    t = (p - a[0]) / (b[0] - a[0]);
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
}

export const HERO_ANIMS: Readonly<Record<string, readonly Pose[]>> = {
  idle: Array.from({ length: 6 }, (_, i): Pose => {
    const b = S((i / 6) * TAU);
    return { hip: [-0.4, -11.3 - b * 0.12], lean: 0.05, nod: [0, b * 0.35], near: [-4, 0, 0], far: [2.5, 0, 0], sword: [1.2, -12.9 - b * 0.4], lamp: [6.4, -13.9 - b * 0.45], flow: 0.14 + 0.05 * S((i / 6) * TAU + 1), wave: (i / 6) * TAU };
  }),
  walk: Array.from({ length: 8 }, (_, i): Pose => {
    const p = i / 8 - 0.09,
      bob = Math.cos(p * TAU * 2 - 1.1);
    const sw = S(p * TAU + 0.5);
    return { hip: [0.2, -10.8 + bob * 0.75], lean: 0.27, nod: [0.5, 0.2 + S(p * TAU * 2) * 0.35], near: stride(p), far: stride(p + 0.5), sword: [-1.2 - sw * 5.2, -12.4 - Math.max(0, -sw) * 2.4], lamp: [6.6 + sw * 1.9, -13.6 - sw * 0.9], flow: 0.78 + 0.12 * S(p * TAU * 2), wave: p * TAU * 2 };
  }),
  jump: [0, 1].map((i): Pose => ({ hip: [0, -11.4], lean: 0.14, nod: [0.3, -0.4], near: [-3.6, -1.4, 0.95], far: [3.4, -4.6, 0.25], sword: [-4.6, -14.6], lamp: [6.2, -15.6], flow: 0.42, lift: -0.35, wave: i * Math.PI + 0.6 })),
  fall: [0, 1].map((i): Pose => ({ hip: [0, -11.8], lean: 0.06, nod: [0.2, 0.7], near: [-4, -2.6, 0.7], far: [3.2, -1.2, 0.35], sword: [-6.4, -16.4], lamp: [6.8, -17], flow: 0.6, lift: 0.95, wave: i * Math.PI })),
  sit: [0, 1].map((i): Pose => ({ hip: [-2.6, -3.2], lean: 0.2 + i * 0.03, nod: [0.8, 1 + i * 0.5], near: [4.6, 0, -0.1], far: [7.2, 0, -0.1], sword: [3.2, -7.2 + i * 0.3], lamp: [5.6, -7.8], flow: 0.05, wave: i * 1.2, lampAt: [11.5, 0] })),
  attack: [
    { hip: [-1.4, -10], lean: -0.16, nod: [0.4, 0.2], near: [-5, 0, 0], far: [3.6, 0, -0.12], sword: [-4.6, -21.4], lamp: [4.8, -15.2], bendN: -1, flow: 0.3, wave: 0.4, blade: -2.15 },
    { hip: [2.4, -9.4], lean: 0.44, nod: [0.5, 0.2], near: [-5.6, 0, 0.25], far: [6.4, 0, 0], sword: [10.4, -13.4], lamp: [-3.6, -12.4], flow: 0.95, wave: 1.6, blade: 0.12 },
    { hip: [2.2, -9.2], lean: 0.5, nod: [0.5, 0.5], near: [-5.6, 0, 0.3], far: [6.2, 0, 0], sword: [8.4, -8.2], lamp: [-4, -13], flow: 0.7, wave: 2.8, blade: 0.86 },
    { hip: [0.9, -10.2], lean: 0.26, nod: [0.3, 0.3], near: [-4.4, 0, 0.1], far: [4.6, 0, 0], sword: [6.4, -10.4], lamp: [-2.6, -12.6], flow: 0.4, wave: 3.9, blade: 0.45 },
  ],
  dash: [0, 1].map((i): Pose => ({ hip: [-0.6, -8.4], lean: 0.98, nod: [0.9, -0.7], near: [-9.2, -2.6 - i * 0.8, 1], far: [4.4 - i, -0.6, 0.1], sword: [-4.8, -10.8], lamp: [7.4, -9.4], flow: 1.15, wave: i * Math.PI, lift: 0.1 })),
  hurt: [{ hip: [-0.8, -10.4], lean: -0.36, nod: [-0.9, 0.3], near: [-4.6, 0, 0], far: [3.8, -0.8, -0.45], sword: [-7.2, -13.6], lamp: [6, -17.6], bendN: -1, flow: 0.3, lift: 0.4, wave: 2 }],
  death: [
    { hip: [-1.2, -10.2], lean: -0.46, nod: [-1.2, 0.2], near: [-4.4, 0, 0], far: [4.2, -1, -0.5], sword: [-7.6, -14.2], lamp: [5.6, -18], bendN: -1, flow: 0.3, lift: 0.5, wave: 1.4 },
    { hip: [-1.6, -7.2], lean: 0.12, nod: [0.4, 1], near: [-6.4, 0, 1.2], far: [3, 0, 0], sword: [-1.2, -7.8], lamp: [5.4, -7.6], flow: 0.18, lift: 0.3, wave: 2.4 },
    { hip: [-2, -4.8], lean: 0.42, nod: [1, 1.7], near: [-7.4, 0, 1.4], far: [-3.2, 0, 1.4], sword: [2.4, -4.2], lamp: [5.6, -3.2], flow: 0.05, wave: 3.2, lampAt: [8.6, 0] },
    { hip: [-2.6, -4], lean: 1, nod: [1.3, 1.6], near: [-8.4, 0, 1.4], far: [-5, 0, 1.4], sword: [5.2, -1.6], lamp: [7.6, -1.4], flow: 0.05, wave: 4, lampAt: [11, 0] },
    { hip: [-3, -2.2], lean: 1.5, nod: [0, 0], near: [-13, -0.6, 1.4], far: [-12, 0, 1.4], sword: [8, -0.8], lamp: [9, -0.8], flow: 0, wave: 0, lying: true, lampAt: [12.5, 0] },
  ],
};

// ── Materials every class shares ─────────────────────────────────────────────
export const STEEL = mat('metal', '#12141f #232838 #3b4358 #5d677d #8b94a1 #d8d6cc');
const MAIL = mat('metal', '#14151f #272a39 #40455a #63697c #8e94a0');
export const LEATHER = mat('leather', '#16111a #2a1f26 #453338 #6a4f48 #96724f');
const SHEATH = mat('leather', '#17121d #2a2130 #453749 #6d5b6c', '#130f18');
export const GOLD = mat('metal', '#3a2320 #704823 #ad7a30 #e2b75a #fff0b4');
export const HORN = mat('bone', '#2a2028 #57463c #8c775e #c2ad84 #ead9ae');
export const DARK = hex('#0a0910');
const HOT = hex('#fff6d0');
export const EMBER = hex('#ffb24a');
const COAL = hex('#d9662a');

export interface Dress {
  cloak: Mat;
  scarf: Mat;
  cls: string;
}

export interface Joints {
  hip: Pt;
  neck: Pt;
  head: Pt;
  shoulderN: Pt;
  shoulderF: Pt;
  elbowN: Pt;
  elbowF: Pt;
  handN: Pt;
  handF: Pt;
  hipN: Pt;
  hipF: Pt;
  kneeN: Pt;
  kneeF: Pt;
  ankleN: Pt;
  ankleF: Pt;
  /** A point on the torso: x across (−1 back to 1 front, in half widths of 4), y from the hips (0) to the neck (1). */
  body(x: number, y: number): [number, number];
}

const SPINE = 8.9;

export function joints(p: Pose): Joints {
  const [hx, hy] = p.hip;
  const body = (x: number, y: number): [number, number] => turn([hx + x * 4, hy - y * SPINE], p.lean, p.hip);
  const neck = body(0.08, 1.02);
  const reach = (a: Pt, b: Pt, l: number): [number, number] => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return d <= l ? [b[0], b[1]] : [a[0] + ((b[0] - a[0]) * l) / d, a[1] + ((b[1] - a[1]) * l) / d];
  };
  const shoulderN = body(-0.42, 0.86),
    shoulderF = body(0.62, 0.88);
  const handN = reach(shoulderN, p.sword, 8.4),
    handF = reach(shoulderF, p.lamp, 8.2);
  const hipN: Pt = [hx - 0.9, hy + 0.2],
    hipF: Pt = [hx + 1.1, hy + 0.2];
  const ankle = (f: Pt3): [number, number] => [f[0] - 0.2, f[1] - 1.7];
  const ankleN = reach(hipN, ankle(p.near), 10.6),
    ankleF = reach(hipF, ankle(p.far), 10.6);
  return {
    hip: p.hip, neck, head: [neck[0] + 0.5 + p.nod[0], neck[1] - 4 + p.nod[1]], shoulderN, shoulderF, handN, handF,
    elbowN: elbow(shoulderN, handN, 4.3, 4.3, p.bendN ?? 1), elbowF: elbow(shoulderF, handF, 4.2, 4.2, p.bendF ?? 1),
    hipN, hipF, ankleN, ankleF, kneeN: elbow(hipN, ankleN, 5.3, 5.4, -1), kneeF: elbow(hipF, ankleF, 5.3, 5.4, -1), body,
  };
}

export const p3 = (p: Pt, r: number): Pt3 => [p[0], p[1], r];

/** A boot or a greave with its foot: the shin, the heel and the toes turned by `t`. */
export function foot(f: Figure, knee: Pt, ankle: Pt, t: number, m: Mat, sole: Mat, size = 1): void {
  f.one(() => {
    f.limb([p3([lerp(knee[0], ankle[0], 0.22), lerp(knee[1], ankle[1], 0.22)], 1.75 * size), p3(ankle, 1.45 * size)], m);
    const toe = turn([ankle[0] + 2.5 * size, ankle[1] + 0.75], t, ankle),
      heel = turn([ankle[0] - 0.5, ankle[1] + 0.6], t, ankle);
    f.limb([p3(heel, 1.2 * size), p3(toe, 0.9 * size)], m);
  });
  const a = turn([ankle[0] - 1.6, ankle[1] + 1.4], t, ankle),
    b = turn([ankle[0] + 2.9 * size, ankle[1] + 1.4], t, ankle);
  f.wire([a, b], sole, 0);
}

/** The lantern: a brass cage round a live coal. `x`, `y` is its ring. */
export function lantern(f: Figure, x: number, y: number): void {
  x = Math.round(x) - 0.5;
  y = Math.round(y);
  f.stamp(['.gG.', '.gG.', 'gGHG', 'kEWk', 'kWEk', 'gCOg'], x - 1.5, y, {
    g: [GOLD, 1], G: [GOLD, 3], H: [GOLD, 4], k: [GOLD, 0], E: EMBER, W: HOT, C: COAL, O: EMBER,
  });
}

/** The lantern's ring, on the hand or on the ground. */
export function lampAt(p: Pose, j: Joints): Pt {
  return p.lampAt ? [p.lampAt[0], p.lampAt[1] - 6] : [j.handF[0] + 0.6, j.handF[1] + 0.6];
}

/** Its warmth on whatever layer is being painted. */
export function lampGlow(f: Figure, p: Pose, j: Joints): void {
  const [x, y] = lampAt(p, j);
  f.glow(Math.round(x), Math.round(y) + 3.5, 5.5, hex('#f08a3c'), 0.3);
}

export const wavy = (p: Pose, k: number, a = 1): number => S(p.wave + k) * a;

/** The scarf's two tails, streaming from the back of the neck. */
function scarfTails(f: Figure, p: Pose, j: Joints, m: Mat): void {
  const L = p.lift ?? 0;
  const run = Math.min(1, p.flow);
  const tail = (len: number, drop: number, k: number, r: number): void => {
    const [x, y] = [j.neck[0] - 2.4, j.neck[1] + 0.4];
    const ang = lerp(1.25, 0.12, run) - L * 0.75;
    const pts: Pt3[] = [0, 0.33, 0.66, 1].map((t): Pt3 => {
      const a = ang + drop * t;
      return [x - Math.cos(a) * len * t - 0.6 * t, y + S(a) * len * t + wavy(p, k - t * 3.4, 1.3 * t), lerp(r, r * 0.72, t)];
    });
    f.limb(pts, m, { smooth: true });
  };
  tail(12.5, 0.16, 0, 1.25);
  tail(9, 0.5, 1.4, 1.1);
}

/** The body layer: everything the wanderer wears but the cape, the head and the drawn blade. */
export function paintBody(f: Figure, p: Pose, d: Dress): void {
  const j = joints(p);
  const { cloak, scarf } = d;
  if (p.lying) return lyingBody(f, d);
  const L = p.lift ?? 0;
  const b = j.body;

  // The far arm, with the lantern.
  f.shade = -1;
  f.limb([p3(j.shoulderF, 1.7), p3(j.elbowF, 1.45), p3(j.handF, 1.2)], cloak);
  f.shade = 0;

  // Coat tails behind the legs: they hang to the calf and stream back at a run.
  const back = lerp(2.4, 11.5, p.flow),
    down = lerp(10.4, 4.4, Math.min(1, p.flow)) - L * 7;
  const seat = Math.min(-0.6, j.hip[1] + down);
  f.cloth(
    [b(-0.92, 0.25), [j.hip[0] - 3.6 - back * 0.45, j.hip[1] + down * 0.42 + wavy(p, 0, 0.6)], [j.hip[0] - 3 - back, seat + wavy(p, -1.6, 1)]],
    [b(0.45, 0.12), [j.hip[0] + 0.4 - back * 0.3, j.hip[1] + down * 0.55], [j.hip[0] + 0.6 - back * 0.72, Math.min(-0.4, j.hip[1] + down * 1.04)]],
    cloak, { folds: 2.2, phase: p.wave * 0.5, torn: 0.55, seed: 4, bias: -0.6 },
  );

  // Legs: mail to the knee, a knee cop, a tall boot.
  f.shade = -1;
  f.limb([p3(j.hipF, 2.1), p3(j.kneeF, 1.75)], MAIL);
  foot(f, j.kneeF, j.ankleF, p.far[2], LEATHER, LEATHER);
  f.ball(j.kneeF[0] + 0.2, j.kneeF[1], 1.6, 1.7, STEEL);
  f.shade = 0;
  f.limb([p3(j.hipN, 2.3), p3(j.kneeN, 1.9)], MAIL);
  foot(f, j.kneeN, j.ankleN, p.near[2], LEATHER, LEATHER);
  f.ball(j.kneeN[0] + 0.3, j.kneeN[1], 1.8, 1.8, STEEL);

  // The torso: a breastplate over the coat, its front skirt parted over the thigh.
  f.cloth([b(-0.75, 0.2), [j.hip[0] - 3.4 - p.flow * 1.4, j.hip[1] + 5 - L * 2.4]], [b(0.86, 0.2), [j.hip[0] + 3.3 - p.flow * 0.9, j.hip[1] + 4.2 - L * 2.4]], cloak, { folds: 1.5, phase: 1.2 + wavy(p, 0, 0.4), torn: 0.35, seed: 9 });
  f.poly([b(-0.98, 0.94), b(0.92, 0.94), b(1.02, 0.56), b(0.74, 0.12), b(-0.76, 0.12), b(-1, 0.5)], STEEL, { round: 2.6, n: [0.12, -0.12] });
  f.carve([b(0.42, 0.86), b(0.5, 0.2)], 0.9);
  f.carve([b(-0.4, 0.4), b(0.9, 0.36)], -0.9);
  // The belt, its buckle, and the strap across the chest.
  f.one(() => f.limb([p3(b(-0.8, 0.14), 0.8), p3(b(0.8, 0.12), 0.8)], LEATHER));
  f.dot(...b(0.42, 0.13), GOLD, 4);
  f.dot(b(0.42, 0.13)[0] + 1, b(0.42, 0.13)[1], GOLD, 2);

  const drawn = p.blade !== undefined;

  // The mantle over the shoulders, the scarf's tails across it, then the near arm.
  const mb = lerp(0.6, 4.4, p.flow);
  f.cloth(
    [b(-0.5, 1.1), [b(-1.3, 0.72)[0] - mb * 0.5, b(-1.3, 0.72)[1] - L], [b(-1.55, -0.12)[0] - mb, b(-1.55, -0.12)[1] - L * 4 + wavy(p, -0.8, 0.7)]],
    [b(0.3, 1.08), b(-0.05, 0.75), [b(-0.42, 0.1)[0] - mb * 0.55, b(-0.42, 0.1)[1] - L * 2.5]],
    cloak, { folds: 1.6, phase: 0.6, torn: 0.5, seed: 2, bias: 0.3 },
  );
  scarfTails(f, p, j, scarf);
  if (!drawn) nearArm(f, j, d);

  // The scarf round the neck.
  f.one(() => {
    f.limb([p3(b(-0.72, 1), 1.35), p3(b(0.1, 0.9), 1.6), p3(b(0.86, 1.02), 1.25)], scarf);
  });
  f.carve([b(-0.4, 1.02), b(0.5, 0.92)], -0.9);

  // The far hand and what it carries.
  f.ball(j.handF[0], j.handF[1], 1.3, 1.3, LEATHER, { bias: 0.4 });
  lampGlow(f, p, j);
  if (drawn) nearArm(f, j, d);
}

function nearArm(f: Figure, j: Joints, d: Dress): void {
  f.limb([p3(j.shoulderN, 1.9), p3(j.elbowN, 1.55), p3([lerp(j.elbowN[0], j.handN[0], 0.5), lerp(j.elbowN[1], j.handN[1], 0.5)], 1.4)], d.cloak);
  f.one(() => {
    f.limb([p3([lerp(j.elbowN[0], j.handN[0], 0.3), lerp(j.elbowN[1], j.handN[1], 0.3)], 1.6), p3([lerp(j.elbowN[0], j.handN[0], 0.85), lerp(j.elbowN[1], j.handN[1], 0.85)], 1.25)], STEEL);
  });
  f.ball(j.handN[0], j.handN[1], 1.35, 1.3, LEATHER, { bias: 0.6 });
  // A pauldron of three lames.
  const [x, y] = j.shoulderN;
  f.one(() => {
    f.ball(x - 0.3, y + 0.7, 2.7, 2.3, STEEL);
    f.ball(x, y - 0.5, 2.4, 1.9, STEEL, { bias: 0.4 });
  });
  f.carve([[x - 2.6, y + 1], [x + 2, y + 1.3]], -1.4);
  f.dot(x + 0.2, y + 2.4, GOLD, 3);
}

function lyingBody(f: Figure, d: Dress): void {
  f.cloth([[-13, -5.4], [-15.5, -0.4]], [[5.5, -6.8], [6.5, -0.4]], d.cloak, { folds: 4, phase: 1, deep: 0.8, torn: 0.2, seed: 3 });
  foot(f, [-9, -2.4], [-13.4, -1.6], 1.35, LEATHER, LEATHER);
  f.limb([[-9, -2.6, 2], [-3, -3, 2.4]], MAIL);
  f.cloth([[-7, -6.6], [-10, -1.6]], [[4, -7.4], [2, -1.2]], d.cloak, { folds: 3, phase: 0.4, torn: 0.3, seed: 6, bias: 0.3 });
  f.poly([[-1, -6.4], [6, -6.8], [7, -2], [0, -1.4]], STEEL, { round: 2.6 });
  f.limb([[3, -4.6, 1.9], [6, -1.6, 1.5], [10, -1, 1.3]], d.cloak);
  f.ball(3, -5, 2.6, 2.2, STEEL);
  f.limb([[6.6, -6, 1.6], [7.4, -2.4, 1.6]], d.scarf);
  f.limb([[5.4, -7, 1.2], [1.4, -8.2, 1.1], [-3.4, -7.2, 1]], d.scarf, { smooth: true });
}

/** The scabbard on the near hip, with the sword's hilt while it is sheathed. */
function scabbard(f: Figure, p: Pose, j: Joints): void {
  const drawn = p.blade !== undefined;
  const hilt = j.body(0.16, 0.12),
    slope = lerp(0.62, 0.3, Math.min(1, p.flow)) + (p.hip[1] > -6 ? -0.35 : 0);
  const tip: Pt = [hilt[0] - Math.cos(slope) * 9.6, Math.min(-0.8, hilt[1] + S(slope) * 9.6)];
  f.limb([p3(hilt, 0.8), p3(tip, 0.6)], SHEATH, { bias: 0.3 });
  f.dot(tip[0], tip[1], GOLD, 3);
  if (!drawn) {
    const [ux, uy] = [Math.cos(slope), -S(slope)];
    f.wire([[hilt[0] + ux * 1.6 - 0.4, hilt[1] + uy * 1.6 - 1.2], [hilt[0] + ux * 1.6 + 0.8, hilt[1] + uy * 1.6 + 1]], GOLD, 3);
    f.wire([[hilt[0] + ux * 2.4, hilt[1] + uy * 2.4], [hilt[0] + ux * 4.6, hilt[1] + uy * 4.6]], LEATHER, 2);
    f.dot(hilt[0] + ux * 5.4, hilt[1] + uy * 5.4, GOLD, 4);
  }
}

/** What is carried in front of any armour: the scabbard on the hip, the lantern, and the drawn sword in the near hand. */
export function paintFront(f: Figure, p: Pose): void {
  const j = joints(p);
  if (!p.lying) scabbard(f, p, j);
  lantern(f, ...lampAt(p, j));
  if (p.blade === undefined) return;
  const [x, y] = j.handN;
  const c = Math.cos(p.blade),
    s = S(p.blade);
  const at = (u: number, v: number): Pt => [x + c * u - s * v, y + s * u + c * v];
  f.poly([at(1.6, -1.05), at(11.4, -0.95), at(14.2, 0.1), at(11.4, 1.05), at(1.6, 1.05)], STEEL, { round: 0.9, bias: 1.1 });
  f.one(() => f.wire([at(1.4, -2.4), at(1.4, 2.4)], GOLD, 3));
  f.ball(x, y, 1.45, 1.4, LEATHER, { bias: 0.8 });
  f.wire([at(-1.6, 0), at(-2.4, 0)], GOLD, 4);
}

// ── Heads ────────────────────────────────────────────────────────────────────

/** The Blade's horned helm: a closed great helm with a brass brow, two swept horns, and the coals of the wanderer's eyes. */
export function bladeHelm(f: Figure, x: number, y: number, quarter = 0): void {
  if (!quarter) {
    f.shade = -0.8;
    f.limb([[x + 2.8, y - 2, 0.9], [x + 4.6, y - 2.8, 0.8], [x + 5.4, y - 4.6, 0.6], [x + 5.1, y - 6.8, 0.4]], HORN, { smooth: true });
    f.shade = 0;
  }
  f.stamp(HELM, x - 4, y - 4.5, {
    0: [STEEL, 0], 1: [STEEL, 1], 2: [STEEL, 2], 3: [STEEL, 3], 4: [STEEL, 4], 5: [STEEL, 5], g: [GOLD, 0], G: [GOLD, 1], H: [GOLD, 2], I: [GOLD, 3], k: DARK, e: EMBER, c: COAL,
  }, quarter);
  if (!quarter) f.limb([[x - 2.8, y - 1.8, 1.05], [x - 4.8, y - 2.6, 0.95], [x - 5.9, y - 4.7, 0.7], [x - 5.6, y - 7.4, 0.42]], HORN, { smooth: true });
  // Fallen: one horn stands up out of the grass, the other is under the helm.
  else f.limb([[x + 1.8, y - 2.8, 1.05], [x + 2.6, y - 4.6, 0.95], [x + 4.7, y - 5.7, 0.7], [x + 7.4, y - 5.4, 0.42]], HORN, { smooth: true });
}
const HELM = [
  '..2343..',
  '.123454.',
  '12234453',
  '11222G31',
  '12kkkGkk',
  '12kekHek',
  '1223k4k2',
  '.123k3k.',
  '..12332.',
];
export function newFigure(): Figure {
  return new Figure(HERO_W, HERO_H, OX, OY);
}

/** Where the head sits in a frame, on whole pixels, and whether it lies on its side. */
export function headAt(p: Pose): { x: number; y: number; quarter: number } {
  if (p.lying) return { x: 10, y: -4.5, quarter: 1 };
  const [x, y] = joints(p).head;
  return { x: Math.round(x), y: Math.round(y - 0.5) + 0.5, quarter: 0 };
}

export function flat(...layers: Pixmap[]): Pixmap {
  const out = new Pixmap(HERO_W, HERO_H);
  for (const l of layers) out.blit(l, 0, 0);
  return out;
}

export type { Color };
