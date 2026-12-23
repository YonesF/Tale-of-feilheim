/**
 * Aurelheim's Royal Order and its king, sculpted anew (T-172): the Swordsman, the Sentinel, the Dawn Archer, the Gilded
 * Champion and King Aldric. Ivory, gold and the Order's sky blue, worn by people who have stood in the same noon too
 * long. Crimson stays what it has always been here: the corruption, and nothing else.
 *
 * Weapons end where the attack boxes end (tests/aurelheim.test.ts measures them); every state keeps its frame name.
 */
import { hex, Pixmap, type Color } from '../lib/pixmap.ts';
import { Figure, mat, turn, type Mat, type Pt } from '../lib/figure.ts';
import { CLOTH, CRIM } from './aurelheim-paint.ts';
import { between, along, p3, rig, step, sword, type Bones, type Build, type Stance } from './rig.ts';

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const css = (c: Color): string => `#${(c >>> 8).toString(16).padStart(6, '0')}`;

const STEEL = mat('metal', '#1c2438 #37455c #61758a #93a7b8 #cbd9e2 #ffffff');
const GILT = mat('metal', '#33201c #6b4323 #a97630 #dcab4a #f6d680 #fff9dc');
const IVORY = mat('cloth', '#4a4058 #7e7284 #b4a8ab #ddd4c8 #f6f2e6 #fffdf6');
const PLATE = mat('metal', '#3d3650 #6f6880 #a9a2ac #dbd4cb #f7f3e8 #ffffff');
const SKY = mat('cloth', ['#142743', ...CLOTH.slice(0, 6).map(css)]);
const MAIL = mat('metal', '#141a2c #2b3448 #4b586e #77879a #aebdc8');
const HIDE = mat('leather', '#1d1418 #3d2a24 #664733 #916a48 #bd9468');
const SKIN = mat('flesh', '#4f3444 #8a6462 #bf957f #e6c4a4 #fbe6cc');
const SNOW = mat('cloth', '#5d5a78 #9793ab #c9c6d4 #ecebf0 #ffffff');
const ASH = mat('leather', '#2c1c1c #5a3a2a #8c6240 #c0935c #ecc88c');
const EYE = CRIM[3],
  EYEHOT = CRIM[4],
  EYEWHITE = CRIM[5];
const VOID = hex('#1a1426');
const SUNLIT = hex('#fff3b8');

const star = (f: Figure, x: number, y: number, r: number, c: Color, core: Color): void => {
  for (let i = 1; i <= r; i++) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) f.spot(x + dx, y + dy, i > r * 0.55 ? c : core);
  f.spot(x, y, core);
};
/** An arm or a leg in plates over mail. */
const plated = (f: Figure, a: Pt, c: Pt, r0: number, r1: number, m: Mat, bias = 0): void => {
  f.limb([p3(a, r0 * 0.8), p3(c, r1 * 0.8)], MAIL);
  f.limb([p3(along(a, c, 0.16), r0), p3(along(a, c, 0.88), r1)], m, { bias });
};
const sabaton = (f: Figure, a: Pt, t: number, m: Mat, l = 5.4): void => f.poly([turn([a[0] - 2.2, a[1] + 2.4], t, a), turn([a[0] - 1.7, a[1] - 0.8], t, a), turn([a[0] + 1.7, a[1] - 0.5], t, a), turn([a[0] + l, a[1] + 1.7], t, a), turn([a[0] + l, a[1] + 2.4], t, a)], m, { round: 1.4 });
const knee = (f: Figure, k: Pt, m: Mat, r = 1): void => f.poly([[k[0] - 1.6 * r, k[1] - 1.2 * r], [k[0] + 0.9 * r, k[1] - 2.3 * r], [k[0] + 3.2 * r, k[1] - 0.3], [k[0] + 0.8 * r, k[1] + 2.1 * r], [k[0] - 1.4 * r, k[1] + 1.4 * r]], m, { round: 1.3, bias: 0.8 });

// ── Royal Swordsman ──────────────────────────────────────────────────────────
const DUELLIST: Build = { hw: 4.2, spine: 10, arm: [5.6, 5.8], leg: [6.4, 6.6], neck: 4.8 };
interface Blade extends Stance {
  blade: number | null;
  /** How the visor looks: 1 the glint, 0 out. */
  eye?: number;
}
function swordsman(p: Blade): Pixmap {
  const f = new Figure(56, 48, 28, 47),
    j = rig(DUELLIST, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  // The half cape hangs from one shoulder; the plume streams the same way.
  f.cloth([b(-0.8, 1.02), b(-1.5 - fl, 0.4), [hx - 8 - fl * 9, Math.min(-2, hy + 8 - fl * 5)]], [b(0.1, 1.02), b(-0.2 - fl * 0.5, 0.4), [hx - 1.6 - fl * 7, Math.min(-2, hy + 9 - fl * 5)]], SKY, { folds: 2.4, phase: w * 0.5, torn: 0.3, seed: 4, trim: GILT, deep: 0.9 });
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    plated(f, h, k, 2.1, 1.8, STEEL, -0.3);
    plated(f, k, a, 1.8, 1.5, STEEL);
    knee(f, k, GILT, 0.8);
    sabaton(f, a, t, STEEL, 4.8);
  };
  f.shade = -1;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  plated(f, j.shF, j.elF, 1.8, 1.6, STEEL);
  plated(f, j.elF, j.haF, 1.7, 1.4, STEEL);
  f.ball(j.haF[0], j.haF[1], 1.4, 1.3, HIDE, { bias: 0.8 });
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  // Tabard with the Order's sun.
  f.cloth([b(-0.72, 0.9), b(-0.76, 0.24), [hx - 3.4 - fl * 3, hy + 6.4]], [b(0.76, 0.92), b(0.8, 0.24), [hx + 4 - fl * 3, hy + 6]], SKY, { folds: 1.8, phase: w * 0.4, torn: 0.2, seed: 2, trim: GILT, bias: 0.4 });
  f.poly([b(-0.96, 1), b(0.88, 1.02), b(1.08, 0.7), b(0.76, 0.42), b(-0.7, 0.42), b(-1.02, 0.7)], STEEL, { round: 2.8 });
  f.poly([b(-0.12, 0.98), b(0.6, 0.98), b(0.62, 0.42), b(-0.06, 0.42)], SKY, { round: 0.8, bias: 0.6 });
  star(f, Math.round(b(0.26, 0.7)[0]), Math.round(b(0.26, 0.7)[1]), 1, GILT.c[4], GILT.c[5]);
  f.limb([p3(b(-0.8, 0.26), 0.8), p3(b(0.84, 0.24), 0.8)], HIDE);
  f.dot(...b(0.3, 0.25), GILT, 5);
  // Helm: a visor drawn to a beak, and a feather plume.
  f.limb([p3(b(-0.3, 1.04), 1.5), p3(b(0.6, 1.04), 1.4)], STEEL, { bias: -0.8 });
  for (let i = 0; i < 3; i++) f.limb([[x - 1, y - 4.6, 1.2], [x - 3.4 - i * 0.7, y - 8.6 + i * 1.3, 1.9], [x - 7.6 - i * 0.6 - fl * 3, y - 7 + i * 2.4 + S(w + i) * 0.5, 1.5], [x - 10 - fl * 4, y - 3 + i * 2.6 + S(w + i) * 0.8, 0.5]], SKY, { smooth: true, bias: 1 - i * 0.8 });
  f.stamp(['...2344..', '..234554.', '.12345543', '.12344443', '.1ggGGGHg', '.12kkkkkk', '.1234e4e5', '..1234543', '..112343.', '...1122..'], x - 4, y - 5, {
    1: [STEEL, 0], 2: [STEEL, 2], 3: [STEEL, 3], 4: [STEEL, 4], 5: [STEEL, 5], g: [GILT, 1], G: [GILT, 3], H: [GILT, 5], k: VOID, e: [STEEL, 1],
  });
  if (p.eye !== 0) {
    f.spot(x + 1, y, EYE);
    f.spot(x + 2, y, EYEHOT);
    f.spot(x + 4, y, EYE);
  }
  // Sword and near arm.
  if (p.blade !== null) sword(f, j.haN, p.blade, 12, 1.15, STEEL, GILT, { guard: 2.6, grip: 2.4 });
  plated(f, j.shN, j.elN, 2, 1.8, STEEL, 0.2);
  plated(f, j.elN, j.haN, 1.9, 1.6, STEEL, 0.3);
  f.ball(j.haN[0], j.haN[1], 1.6, 1.5, HIDE, { bias: 1 });
  f.ball(j.shN[0] - 0.2, j.shN[1] + 0.2, 2.9, 2.6, STEEL, { bias: 0.4 });
  f.wire([[j.shN[0] - 2.4, j.shN[1] + 1.8], [j.shN[0], j.shN[1] + 2.8], [j.shN[0] + 2.4, j.shN[1] + 1.6]], GILT, 4);
  return f.finish();
}
export function swordsmanFrames(): Record<string, Pixmap[]> {
  const base: Blade = { hip: [-0.6, -12.6], lean: 0.05, near: [-3.4, 0, 0], far: [3, 0, 0], handN: [5.4, -14.6], handF: [7, -16.4], blade: 0.86 };
  const UP: Blade = { ...base, hip: [-2.2, -11.8], lean: -0.2, nod: [0.8, 0.4], near: [-6, 0, 0], far: [4.4, 0, 0], handN: [-6.4, -23.4], handF: [8.4, -18.6], bendN: -1, blade: -2.5, wave: 2 };
  const CUT: Blade = { ...base, hip: [1, -11], lean: 0.4, nod: [1.4, 0.6], near: [-6.8, 0, 0.4], far: [6, 0, 0], handN: [7.6, -15.6], handF: [-3.4, -14.4], blade: 0.1, wave: 3, flow: 0.8 };
  const LOW: Blade = { ...base, hip: [-2, -12], lean: -0.3, nod: [-1, 0.4], near: [-3, 0, 0], far: [4.4, -1, -0.2], handN: [6.4, -20.4], handF: [7, -22], bendN: -1, blade: -0.5, wave: 1, flow: -0.4 };
  const REEL: Blade = { ...base, hip: [-1.4, -11], lean: -0.14, nod: [0.4, 1], near: [-4, 0, 0], far: [4, 0, 0], handN: [6, -13], handF: [5, -12], blade: 1, wave: 1 };
  return {
    idle: Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return swordsman({ ...base, hip: [-0.6, -12.6 + s * 0.35], nod: [0.3, s * 0.4], handN: [5.4, -14.6 + s * 0.5], wave: (i / 4) * TAU });
    }),
    walk: Array.from({ length: 8 }, (_, i) => {
      const u = i / 8,
        k = C(u * TAU * 2);
      return swordsman({ ...base, hip: [0, -12.3 + k * 0.7], lean: 0.14, near: step(u, 5.4, 3.4), far: step(u + 0.5, 5.4, 3.4), handN: [4.6 + S(u * TAU) * 1.4, -14 + k * 0.4], handF: [5.6 - S(u * TAU) * 2, -15.4], blade: 0.7, wave: u * TAU * 2, flow: 0.5 });
    }),
    guard: [swordsman({ ...base, hip: [-1.4, -11.8], lean: -0.06, near: [-5, 0, 0], far: [4, 0, 0], handN: [7.4, -17.4], handF: [6.6, -14.8], blade: -1.34, wave: 1 })],
    windup: [swordsman(UP)],
    strike: [
      swordsman(CUT),
      swordsman({ ...base, hip: [0.6, -11], lean: 0.34, nod: [1.2, 0.8], near: [-6.2, 0, 0.3], far: [5.4, 0, 0], handN: [8.8, -10.6], handF: [-3, -13.4], blade: 0.94, wave: 4, flow: 0.4 }),
    ],
    hurt: [swordsman(LOW)],
    // Between the keys (T-173).
    lift: [swordsman(between<Blade>(base, UP, 0.55, { handN: [2, -23.6], bendN: 1, blade: -1.1 }))],
    coil: [swordsman(between<Blade>(base, UP, 1.14, { wave: 3 }))],
    swing: [swordsman(between<Blade>(UP, CUT, 0.5, { handN: [6.4, -25], bendN: 1, blade: -0.9 }))],
    rise: [swordsman(between<Blade>(LOW, base, 0.55))],
    flinch: [swordsman(between<Blade>(REEL, base, 0.5))],
    death: [
      swordsman(REEL),
      swordsman({ ...base, hip: [-1.4, -6.8], lean: 0.24, nod: [1.4, 2], near: [-6, 0, 1.2], far: [4, 0, 0], handN: [7, -13.4], handF: [7.4, -11], blade: 1.5, eye: 0, wave: 2 }),
      swordsman({ ...base, hip: [-2.4, -4.6], lean: 0.74, nod: [2, 3.4], near: [-8, 0, 1.3], far: [2.6, 0, 0.2], handN: [8.6, -4], handF: [8, -3], blade: 0.24, eye: 0, wave: 3 }),
    ],
  };
}

// ── Royal Sentinel ───────────────────────────────────────────────────────────
const WALL: Build = { hw: 6.2, spine: 10.4, arm: [6, 6], leg: [5.4, 5.6], neck: 3.6 };
interface Wall extends Stance {
  /** The shield: its middle and its tilt. */
  door: readonly [number, number, number];
  eye?: number;
}
function sentinel(p: Wall): Pixmap {
  const f = new Figure(60, 46, 30, 45),
    j = rig(WALL, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  // A short, thick mantle, more blanket than cape.
  f.cloth([b(-0.9, 0.94), b(-1.4, 0.3), [hx - 8.6 - fl * 5, Math.min(-1.4, hy + 7)]], [b(0.2, 0.94), b(0, 0.3), [hx - 1 - fl * 4, Math.min(-1.4, hy + 7.4)]], IVORY, { folds: 2.4, phase: w * 0.4, torn: 0.4, seed: 5, trim: GILT, bias: -0.6 });
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    plated(f, h, k, 2.9, 2.6, PLATE, -0.6);
    plated(f, k, a, 2.7, 2.3, PLATE, -0.2);
    knee(f, k, GILT);
    sabaton(f, a, t, PLATE, 5.6);
  };
  f.shade = -1.2;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  f.cloth([b(-0.6, 0.2), [hx - 3 - fl * 2, hy + 6]], [b(0.6, 0.2), [hx + 3.4 - fl * 2, hy + 6]], SKY, { folds: 1.6, phase: w * 0.4, torn: 0.2, seed: 3, trim: GILT });
  f.poly([b(-1, 0.98), b(0.96, 1), b(1.16, 0.6), b(0.94, 0.12), b(-0.9, 0.12), b(-1.12, 0.6)], PLATE, { round: 4.4 });
  f.carve([b(-1, 0.44), b(0, 0.34), b(1, 0.44)], -1.8);
  f.carve([b(-0.94, 0.26), b(0, 0.18), b(0.94, 0.26)], -1.6);
  f.limb([p3(b(-0.9, 0.12), 0.9), p3(b(0.94, 0.1), 0.9)], GILT);
  // No neck: a great bell of a helm set straight into the collar, and a mane of white horsehair down the back.
  f.limb([[x - 2, y - 3.6, 1.6], [x - 5.6, y - 3, 2.2], [x - 8 - fl * 2, y + 2, 1.8], [x - 8.6 - fl * 4 + S(w) * 0.6, y + 7.4, 0.6]], SNOW, { smooth: true, bias: -0.4 });
  f.poly([b(-0.72, 1.14), b(0.8, 1.16), b(1, 0.86), b(-0.94, 0.84)], GILT, { round: 1.8 });
  f.stamp(['...23455..', '..2345665.', '.123445543', '.123444443', '.1gGGHHHGg', '.1kkkkkkkk', '.1234H4444', '.1233Hk4k3', '.1123H4k42', '..112Gk3k.', '...11G22..'], x - 5, y - 6, {
    1: [PLATE, 0], 2: [PLATE, 1], 3: [PLATE, 2], 4: [PLATE, 3], 5: [PLATE, 4], 6: [PLATE, 5], g: [GILT, 1], G: [GILT, 3], H: [GILT, 4], k: VOID,
  });
  if (p.eye !== 0) {
    f.spot(x + 1, y - 1, EYEHOT);
    f.spot(x + 3, y - 1, EYEHOT);
  }
  f.limb([[x - 0.6, y - 6, 0.9], [x - 2.4, y - 7, 0.9]], GILT, { bias: 0.6 });
  // Shoulders like doorposts.
  const pauldron = ([sx, sy]: Pt, far: boolean): void => {
    f.shade = far ? -0.9 : 0;
    f.ball(sx, sy + 2.4, 4.2, 2.8, PLATE, { bias: -0.4 });
    f.ball(sx, sy, 4.4, 3.2, PLATE, { bias: 0.3 });
    f.wire([[sx - 4, sy + 1.6], [sx, sy + 3], [sx + 4, sy + 1.6]], GILT, 4);
    f.wire([[sx - 3.6, sy + 4.4], [sx, sy + 5.4], [sx + 3.6, sy + 4.4]], GILT, 3);
    f.shade = 0;
  };
  // The shield: a chapel door in sky blue. The far arm is strapped behind it.
  const [dx, dy, t] = p.door;
  const o = (u: number, v: number): Pt => turn([dx + u, dy + v], t, [dx, dy]);
  f.shade = -0.6;
  plated(f, j.shF, j.elF, 2.5, 2.2, PLATE);
  plated(f, j.elF, o(-2, 0), 2.4, 2, PLATE);
  f.shade = 0;
  pauldron([j.shF[0] + 0.6, j.shF[1]], true);
  const arch = (r: number): Pt[] => [o(-5.6 + r, 12.4 - r), o(-5.6 + r, -7 + r * 0.6), o(-3.6 + r * 0.6, -10.6 + r), o(0, -12.6 + r), o(3.8 - r * 0.6, -10.6 + r), o(5.6 - r, -7 + r * 0.6), o(5.6 - r, 12.4 - r)];
  f.poly(arch(0), GILT, { round: 1.4 });
  f.poly(arch(1.6), SKY, { round: 3.2, bias: 0.5 });
  f.limb([p3(o(0, -10.4), 0.7), p3(o(0, 10.6), 0.7)], GILT, { bias: 0.2 });
  for (const [a, l] of [[0, 3.6], [0.52, 2.6], [1.05, 3.6], [1.57, 2.6], [2.1, 3.6], [2.62, 2.6]] as const) f.wire([o(C(a) * l, -2 + S(a) * l), o(-C(a) * l, -2 - S(a) * l)], GILT, 4);
  f.ball(...o(0, -2), 2.3, 2.3, GILT, { bias: 0.8 });
  for (const v of [-6.4, 4.6, 9.4]) f.wire([o(-4, v), o(-1.4, v)], GILT, 2), f.wire([o(1.4, v), o(4, v)], GILT, 2);
  // A mace held low behind it, on this side.
  const m = (u: number, v: number): Pt => turn([j.haN[0] + u, j.haN[1] + v], 2.2, j.haN);
  f.limb([p3(m(-2, 0), 0.7), p3(m(8, 0), 0.8)], HIDE);
  f.ball(...m(9.4, 0), 2.3, 2.3, GILT);
  for (const a of [0, 1.05, 2.1, 3.14, 4.2, 5.2]) f.dot(...m(9.4 + C(a) * 2.6, S(a) * 2.6), GILT, 5);
  plated(f, j.shN, j.elN, 2.6, 2.4, PLATE, 0.1);
  plated(f, j.elN, j.haN, 2.5, 2.2, PLATE, 0.2);
  f.ball(j.haN[0], j.haN[1], 2, 1.9, GILT);
  pauldron(j.shN, false);
  return f.finish();
}
export function sentinelFrames(): Record<string, Pixmap[]> {
  const base: Wall = { hip: [-2.4, -10.8], lean: 0.08, near: [-4.6, 0, 0], far: [2.6, 0, 0], handN: [-4.6, -11.6], handF: [7, -14], bendN: -1, door: [9, -13, 0.02] };
  const UP: Wall = { ...base, hip: [-4, -10], lean: -0.16, nod: [1, 0.4], near: [-7, 0, 0], far: [2.6, 0, -0.1], door: [2.6, -13.6, -0.16], handN: [-9, -13], wave: 2 };
  const CUT: Wall = { ...base, hip: [0.6, -9.6], lean: 0.44, nod: [1, 1], near: [-7.4, 0, 0.5], far: [6.4, 0, 0], door: [13.4, -14, 0.1], handN: [-5, -10], wave: 3, flow: 1 };
  const LOW: Wall = { ...base, hip: [-1.6, -9.8], lean: 0.3, nod: [1.6, 1.6], near: [-6, 0, 0], far: [4, 0, 0], door: [12, -11.6, 0.42], handN: [-3, -9], wave: 1 };
  const REEL: Wall = { ...base, hip: [-3.4, -10.2], lean: -0.26, nod: [-0.8, 0.6], near: [-5.4, 0, 0], far: [4.6, -0.8, -0.2], door: [11.6, -13.4, 0.34], handN: [-9, -15], wave: 1, flow: -0.4 };
  return {
    idle: Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return sentinel({ ...base, hip: [-2.4, -10.8 + s * 0.3], nod: [0, s * 0.4], door: [9, -13 + s * 0.2, 0.02], wave: (i / 4) * TAU });
    }),
    walk: Array.from({ length: 8 }, (_, i) => {
      const u = i / 8,
        k = C(u * TAU * 2);
      return sentinel({ ...base, hip: [-2, -10.4 + k * 0.6], lean: 0.12, near: step(u, 5, 2.6), far: step(u + 0.5, 5, 2.6), door: [9.4, -13.6 + k * 0.7, 0.04], handN: [-4.4 + S(u * TAU), -11.4], wave: u * TAU * 2, flow: 0.4 });
    }),
    block: [sentinel({ ...base, hip: [-3.4, -9.4], lean: 0.2, nod: [0.8, 1.4], near: [-8, 0, 0], far: [2.6, 0, 0], door: [8.4, -13, -0.1], wave: 1 })],
    windup: [sentinel(UP)],
    bash: [
      sentinel(CUT),
      sentinel({ ...base, hip: [0.2, -9.8], lean: 0.34, nod: [1, 1], near: [-7, 0, 0.3], far: [6, 0, 0], door: [12.6, -13.6, 0.06], handN: [-5, -11], wave: 4, flow: 0.6 }),
    ],
    recover: [sentinel(LOW)],
    hurt: [sentinel(REEL)],
    lift: [sentinel(between<Wall>(base, UP, 0.5))],
    coil: [sentinel(between<Wall>(base, UP, 1.2, { wave: 3 }))],
    swing: [sentinel(between<Wall>(UP, CUT, 0.55))],
    rise: [sentinel(between<Wall>(LOW, base, 0.55))],
    flinch: [sentinel(between<Wall>(REEL, base, 0.5))],
    death: [
      sentinel({ ...base, hip: [-2.4, -9.6], lean: -0.08, nod: [0.6, 1.2], door: [11, -12.4, 0.2], handN: [-6, -9], wave: 1 }),
      sentinel({ ...base, hip: [-2.4, -6.4], lean: 0.2, nod: [1.4, 1.8], near: [-7, 0, 1.2], far: [2.6, 0, 0], door: [10, -11.6, 0.1], handN: [-6, -4], eye: 0, wave: 2 }),
      sentinel({ ...base, hip: [-3, -5], lean: 0.5, nod: [2, 2.6], near: [-8, 0, 1.3], far: [2, 0, 0], door: [11, -9.4, 0.62], handN: [-5, -3], eye: 0, wave: 3 }),
    ],
  };
}

// ── Dawn Archer ──────────────────────────────────────────────────────────────
const SCOUT: Build = { hw: 3.6, spine: 9.8, arm: [6, 6.4], leg: [6.6, 6.8], neck: 4.4 };
interface Scout extends Stance {
  /** The bow is in the far hand: its tilt, and how far the string is drawn (px); null when the arrow has gone. */
  tilt: number;
  pull: number | null;
  eye?: number;
}
function archer(p: Scout): Pixmap {
  const f = new Figure(56, 48, 28, 47),
    j = rig(SCOUT, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  // Quiver across the back, a hand of arrows in it.
  f.limb([p3(b(-0.7, 0.1), 1.6), p3(b(-1.9, 1.02), 1.9)], HIDE);
  f.wire([b(-1.4, 0.6), b(-2.1, 0.76)], GILT, 4);
  for (const [u, v] of [[-2.7, 1.42], [-2.2, 1.56], [-1.7, 1.5]] as const) {
    f.limb([p3(b(-1.8, 1), 0.5), p3(b(u, v), 0.5)], ASH);
    f.limb([p3(b(u, v), 1), p3(b(u - 0.28, v + 0.16), 0.8)], SKY, { bias: 1 });
  }
  // The cloak: long at the back, cut to tails by thorns.
  f.cloth([b(-0.7, 1.06), b(-1.3 - fl, 0.4), [hx - 7 - fl * 11, Math.min(-3, hy + 8 - fl * 5)]], [b(0.2, 1.04), b(-0.1 - fl * 0.6, 0.4), [hx - 0.6 - fl * 9, Math.min(-4, hy + 7 - fl * 5)]], SKY, { folds: 2.4, phase: w * 0.5, torn: 0.9, seed: 9, deep: 1, bias: -0.7 });
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    f.limb([p3(h, 1.9), p3(k, 1.6), p3(a, 1.3)], IVORY, { bias: -0.8 });
    f.one(() => {
      f.limb([p3(along(k, a, 0.1), 1.9), p3(a, 1.5)], HIDE);
      f.limb([p3(turn([a[0], a[1] + 1.1], t, a), 1.3), p3(turn([a[0] + 3.4, a[1] + 1.4], t, a), 1)], HIDE);
    });
    f.wire([[along(k, a, 0.14)[0] - 1.6, along(k, a, 0.14)[1]], [along(k, a, 0.14)[0] + 1.8, along(k, a, 0.14)[1] - 0.4]], GILT, 3);
  };
  f.shade = -1;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  // Coat of ivory linen under a leather cuirass.
  f.cloth([b(-0.84, 0.4), [hx - 3.8 - fl * 4, hy + 5]], [b(0.84, 0.4), [hx + 3.8 - fl * 3, hy + 5]], IVORY, { folds: 2, phase: w * 0.4, torn: 0.3, seed: 6, trim: GILT });
  f.poly([b(-0.9, 1), b(0.86, 1), b(1, 0.62), b(0.7, 0.14), b(-0.7, 0.14), b(-0.96, 0.62)], HIDE, { round: 2.4 });
  f.limb([p3(b(-0.8, 0.98), 0.6), p3(b(0.7, 0.2), 0.6)], SKY, { bias: 0.8 });
  f.wire([b(-0.74, 0.14), b(0.76, 0.12)], GILT, 4);
  f.dot(...b(0.2, 0.62), GILT, 5);
  // The bow, taller than the archer's reach: gilded horn, the arrow a line of dawn.
  const [gx, gy] = j.haF;
  const o = (u: number, v: number): Pt => turn([gx + u, gy + v], p.tilt, [gx, gy]);
  const bend = p.pull ? p.pull * 0.16 : 0;
  const tipA = o(-3.4 - bend, -12.6 + bend * 0.6),
    tipB = o(-3.4 - bend, 12.6 - bend * 0.6);
  const nock = p.pull ? o(-3.4 - p.pull, 0) : along(tipA, tipB, 0.5);
  f.limb([p3(tipA, 0.5), p3(o(-0.4, -8.6), 1), p3(o(1.6, -4), 1.1), p3(o(0.2, 0), 1), p3(o(1.6, 4), 1.1), p3(o(-0.4, 8.6), 1), p3(tipB, 0.5)], GILT, { smooth: true, bias: 0.3 });
  f.limb([p3(tipA, 0.5), p3(o(-1.4 - bend, -14.2), 0.5)], GILT, { bias: 1 });
  f.limb([p3(tipB, 0.5), p3(o(-1.4 - bend, 14.2), 0.5)], GILT, { bias: 1 });
  f.wire([tipA, nock, tipB], SNOW, 3);
  f.shade = -0.4;
  f.limb([p3(j.shF, 1.7), p3(j.elF, 1.5)], IVORY);
  f.limb([p3(j.elF, 1.6), p3(j.haF, 1.3)], HIDE, { bias: 0.6 });
  f.shade = 0;
  f.ball(gx, gy, 1.4, 1.4, HIDE, { bias: 1.2 });
  if (p.pull) {
    const head = o(5.4, 0);
    f.wire([nock, head], GILT, 5);
    star(f, Math.round(head[0]), Math.round(head[1]), p.pull > 6 ? 3 : 1, GILT.c[4], SUNLIT);
    f.glow(head[0], head[1], p.pull > 6 ? 8 : 5, SUNLIT, 0.32);
  }
  // Hood and half mask: gold where a mouth should be, two red points above it.
  f.cloth([b(-0.6, 1.2), b(-1.24, 0.78)], [b(0.9, 1.2), b(1.2, 0.84)], SKY, { folds: 1.4, bias: 0.4, trim: GILT });
  f.limb([[x - 0.6, y - 3, 3.6], [x - 3.4, y - 4.4, 2.2], [x - 6.4 - fl * 2, y - 3 + S(w) * 0.4, 0.6]], SKY, { smooth: true, bias: 0.3 });
  f.ball(x, y, 4.2, 4.5, SKY, { bias: 0.2 });
  f.ball(x + 1.5, y + 0.4, 2.7, 3.3, mat('flat', ['#1a1426']));
  f.stamp(['4555', '3454', '.343', '..3.'], x, y + 1, { 3: [GILT, 2], 4: [GILT, 3], 5: [GILT, 5] });
  if (p.eye !== 0) {
    f.spot(x + 1, y - 0.6, EYEHOT);
    f.spot(x + 3, y - 0.6, EYEHOT);
  }
  f.wire([[x + 0.4, y - 4], [x + 3.8, y - 2.4], [x + 4.4, y + 0.6]], GILT, 4);
  f.limb([p3(j.shN, 1.9), p3(j.elN, 1.7)], IVORY, { bias: 0.4 });
  f.limb([p3(j.elN, 1.8), p3(j.haN, 1.4)], HIDE, { bias: 0.8 });
  f.wire([along(j.elN, j.haN, 0.3), [along(j.elN, j.haN, 0.3)[0] + 1, along(j.elN, j.haN, 0.3)[1] + 1.6]], GILT, 4);
  f.ball(j.haN[0], j.haN[1], 1.4, 1.4, SKIN, { bias: 0.4 });
  f.ball(j.shN[0], j.shN[1] + 0.2, 2.5, 2.2, HIDE, { bias: 0.8 });
  return f.finish();
}
export function archerFrames(): Record<string, Pixmap[]> {
  const base: Scout = { hip: [-1, -13], lean: 0.04, near: [-3, 0, 0], far: [2.6, 0, 0], handN: [2.6, -14], handF: [8, -14.6], tilt: 0.28, pull: null };
  const drawn = (pull: number): Scout => ({ ...base, hip: [-1.6, -12.2], lean: -0.08, nod: [0.8, 0], near: [-5, 0, 0], far: [4.4, 0, 0], handF: [10.6, -21], handN: [10.6 - 3.4 - pull, -21], bendN: 1, tilt: 0, pull });
  return {
    idle: Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return archer({ ...base, hip: [-1, -13 + s * 0.35], nod: [0.2, s * 0.4], handF: [8, -14.6 + s * 0.4], wave: (i / 4) * TAU });
    }),
    walk: Array.from({ length: 4 }, (_, i) => archer({ ...base, lean: 0.12, near: step(i / 4, 5, 3), far: step(i / 4 + 0.5, 5, 3), wave: (i / 4) * TAU, flow: 0.5 })),
    draw: [archer({ ...drawn(3.6), wave: 1 }), archer({ ...drawn(9), lean: -0.14, wave: 2 })],
    fire: [archer({ ...base, hip: [-1.2, -12.2], lean: -0.02, nod: [1, 0], near: [-5, 0, 0], far: [4.4, 0, 0], handF: [11, -21], handN: [-6.4, -21.4], bendN: -1, tilt: 0.06, pull: 0, wave: 3, flow: 0.5 })],
    step: [archer({ ...base, hip: [-1, -14.4], lean: 0.22, nod: [1, 0], near: [-7, -2.4, 0.4], far: [5, -4, -0.2], handF: [9, -17], handN: [-3, -18], tilt: 0.5, wave: 2, flow: -1 })],
    hurt: [archer({ ...base, hip: [-2.4, -12.2], lean: -0.32, nod: [-1, 0.4], near: [-3.4, 0, 0], far: [3.6, -1, -0.2], handF: [8, -18], handN: [4, -21], tilt: 0.7, wave: 1, flow: -0.5 })],
    death: [
      archer({ ...base, hip: [-1.6, -11], lean: -0.1, nod: [0.4, 1], handF: [7, -12], tilt: 0.6, wave: 1 }),
      archer({ ...base, hip: [-1.6, -7], lean: 0.24, nod: [1.4, 2], near: [-6.4, 0, 1.2], far: [3.4, 0, 0], handF: [8, -9], handN: [5, -8], tilt: 0.9, eye: 0, wave: 2 }),
      archer({ ...base, hip: [-2.6, -4.6], lean: 0.8, nod: [2, 3.4], near: [-8.4, 0, 1.3], far: [2, 0, 0.2], handF: [10, -3], handN: [6, -2.4], tilt: 1.44, eye: 0, wave: 3 }),
    ],
  };
}

// ── Gilded Champion ──────────────────────────────────────────────────────────
const PALADIN: Build = { hw: 5.6, spine: 12.6, arm: [7, 7.2], leg: [8, 8.2], neck: 5.4 };
function champion(p: Blade): Pixmap {
  const f = new Figure(76, 60, 38, 59),
    j = rig(PALADIN, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  // A long cape, ivory out and sky within; the lining turns over at the hem.
  const L: Pt[] = [b(-0.9, 1.04), b(-1.7 - fl * 0.8, 0.34), [hx - 11 - fl * 15, Math.min(-0.8, hy + 14 - fl * 6)]],
    R: Pt[] = [b(0.4, 1.04), b(-0.2 - fl * 0.5, 0.34), [hx - 0.6 - fl * 11, Math.min(-0.8, hy + 14 - fl * 6)]];
  f.cloth(L, R, SKY, { folds: 3, phase: w * 0.5, torn: 0.2, seed: 4, deep: 1, bias: -0.8 });
  f.cloth(L.map(([a, c], i) => [a, c - i * 1.6]), R.map(([a, c], i) => [a - i * 1.8, c - i * 2]), IVORY, { folds: 3, phase: w * 0.5, torn: 0.3, seed: 6, trim: GILT, trimRows: 2, deep: 1 });
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    plated(f, h, k, 2.9, 2.5, PLATE, -0.4);
    plated(f, k, a, 2.5, 2.1, GILT);
    f.wire([along(k, a, 0.2), along(k, a, 0.86)], GILT, 5);
    knee(f, k, GILT, 1.15);
    sabaton(f, a, t, GILT, 6.4);
  };
  f.shade = -1.1;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  plated(f, j.shF, j.elF, 2.4, 2.1, PLATE);
  plated(f, j.elF, j.haF, 2.3, 1.9, GILT);
  f.ball(j.haF[0], j.haF[1], 1.8, 1.7, GILT);
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  f.cloth([b(-0.24, 0.2), [hx - 1 - fl * 4, hy + 10]], [b(0.6, 0.2), [hx + 3.8 - fl * 4, hy + 10]], SKY, { folds: 1.2, phase: w * 0.4, torn: 0.1, seed: 3, trim: GILT, trimRows: 2, bias: 0.4 });
  for (const [x0, x1, t] of [[-1.04, -0.3, 0.4], [0.5, 1.08, -0.8]] as const) {
    f.poly([b(x0, 0.24), b(x1, 0.24), b(x1 + 0.06, -0.3), b((x0 + x1) / 2, -0.52), b(x0 - 0.08, -0.3)], PLATE, { round: 1.8, bias: t });
    f.wire([b(x0 - 0.06, -0.26), b((x0 + x1) / 2, -0.46), b(x1 + 0.04, -0.26)], GILT, 4);
  }
  // Ivory cuirass, a gold sun inlaid over the whole breast.
  f.poly([b(-0.98, 1), b(0.92, 1.02), b(1.18, 0.66), b(0.72, 0.2), b(-0.7, 0.2), b(-1.1, 0.66)], PLATE, { round: 3.6 });
  const s0 = b(0.2, 0.68);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + 0.2;
    f.wire([[s0[0] + C(a) * 2, s0[1] + S(a) * 2], [s0[0] + C(a) * (i % 2 ? 3 : 4.4), s0[1] + S(a) * (i % 2 ? 3 : 4.4)]], GILT, 3);
  }
  f.ball(s0[0], s0[1], 1.9, 1.9, GILT, { bias: 0.8 });
  f.carve([b(-0.8, 0.4), b(0.1, 0.32), b(0.8, 0.42)], -1.6);
  f.limb([p3(b(-0.74, 0.2), 0.9), p3(b(0.78, 0.18), 0.9)], GILT);
  f.dot(...b(0.24, 0.19), SKY, 5);
  // Helm: a face of gold, closed eyes modelled in it, and wings.
  f.poly([b(-0.6, 1.16), b(0.74, 1.18), b(0.94, 0.94), b(-0.8, 0.92)], GILT, { round: 1.6 });
  const wing = (s: number, back: number): void => {
    f.shade = back;
    // One wing, swept back off the temple: three long feathers stepped under a gold leading edge.
    const o = s * 3;
    f.poly([[x - 1 + o, y - 1], [x - 3.4 + o, y - 6], [x - 8 + o, y - 15.4], [x - 8.4 + o, y - 11], [x - 11.4 + o, y - 11.6], [x - 10.4 + o, y - 7.6], [x - 13 + o, y - 7], [x - 9.6 + o, y - 2.6], [x - 4 + o, y + 1]], PLATE, { round: 1.6, bias: 0.4 });
    f.carve([[x - 3.6 + o, y - 3.4], [x - 8.2 + o, y - 10.4]], -1.7);
    f.carve([[x - 3.8 + o, y - 1.2], [x - 10 + o, y - 7]], -1.7);
    f.limb([[x - 1 + o, y - 0.6, 1.3], [x - 3.6 + o, y - 6.6, 1.1], [x - 7.8 + o, y - 15, 0.4]], GILT, { smooth: true, bias: 0.8 });
    f.shade = 0;
  };
  wing(0.8, -1.4);
  f.stamp(['...3455...', '..234565..', '.12345665.', '.123444554', '.1gGGHHHGg', '.12455HI54', '.124kkH4kk', '.1234GHI43', '..123GH43.', '..11k3k3..', '...12G2...'], x - 5, y - 6, {
    1: [GILT, 0], 2: [PLATE, 1], 3: [PLATE, 2], 4: [PLATE, 3], 5: [PLATE, 4], 6: [PLATE, 5], g: [GILT, 1], G: [GILT, 3], H: [GILT, 4], I: [GILT, 5], k: VOID,
  });
  if (p.eye !== 0) {
    f.spot(x, y, EYE);
    f.spot(x + 4, y, EYEHOT);
    f.spot(x, y + 1, CRIM[1]);
  }
  f.limb([[x - 2, y - 6.4, 0.9], [x + 1, y - 8, 1], [x + 3.4, y - 6, 0.6]], GILT, { smooth: true, bias: 0.8 });
  wing(-0.2, 0);
  // The sovereign's gift: a gold greatsword with a sky-blue grip.
  if (p.blade !== null) {
    sword(f, j.haN, p.blade, 20.6, 1.9, PLATE, GILT, { guard: 4, grip: 4.6, runes: [GILT.c[3]!, GILT.c[4]!] });
    const q = (u: number, v: number): Pt => turn([j.haN[0] + u, j.haN[1] + v], p.blade!, j.haN);
    f.wire([q(2, 0), q(15, 0)], GILT, 4);
    f.dot(...q(1.2, 0), SKY, 6);
  }
  plated(f, j.shN, j.elN, 2.6, 2.3, PLATE, 0.2);
  plated(f, j.elN, j.haN, 2.5, 2.1, GILT, 0.2);
  f.ball(j.haN[0], j.haN[1], 1.9, 1.8, GILT, { bias: 0.4 });
  // Pauldron: a lion's brow in three lames.
  const [px, py] = j.shN;
  f.limb([[px - 2.4, py - 2, 1.2], [px - 5.4, py - 6, 0.5]], GILT, { bias: 0.6 });
  f.ball(px, py + 2.6, 3.8, 2.6, PLATE, { bias: -0.2 });
  f.ball(px, py, 4.3, 3.4, GILT, { bias: 0.3 });
  f.wire([[px - 3.8, py + 1.8], [px, py + 3], [px + 3.8, py + 1.6]], PLATE, 5);
  f.carve([[px - 2, py - 0.6], [px, py + 0.6], [px + 2.2, py - 0.8]], -1.8);
  return f.finish();
}
export function championFrames(): Record<string, Pixmap[]> {
  const base: Blade = { hip: [-1, -16.4], lean: 0.02, near: [-4, 0, 0], far: [3.4, 0, 0], handN: [6.4, -17.4], handF: [8.6, -19.4], blade: 0.86 };
  const UP: Blade = { ...base, hip: [-3, -14.2], lean: -0.22, nod: [1, 0.4], near: [-8, 0, 0], far: [5.4, 0, 0], handN: [-7.4, -30], handF: [-3, -31], bendN: -1, bendF: -1, blade: -2.5, wave: 2, flow: 0 };
  const CUT: Blade = { ...base, hip: [1.4, -13], lean: 0.44, nod: [1.8, 0.6], near: [-8.4, 0, 0.4], far: [8, 0, 0], handN: [5.6, -19], handF: [4, -20], blade: 0.24, wave: 3, flow: 0.9 };
  const OVER: Blade = { ...base, hip: [2.2, -14], lean: 0.24, nod: [1.4, 0], near: [-9, 0, 0.6], far: [7, 0, 0], handN: [8.4, -27], handF: [6.6, -26], blade: -0.5, wave: 4, flow: 1.1 };
  const LOW: Blade = { ...base, hip: [-0.6, -12.2], lean: 0.32, nod: [1.8, 1.6], near: [-7.4, 0, 0.2], far: [5.4, 0, 0], handN: [9, -10.6], handF: [8, -14], blade: 0.5, wave: 1 };
  const REEL: Blade = { ...base, hip: [-2.6, -14.4], lean: -0.28, nod: [-1, 0.6], near: [-4.6, 0, 0], far: [5.4, -1, -0.2], handN: [7, -24], handF: [8, -26], bendN: -1, blade: -0.3, wave: 1, flow: -0.4 };
  return {
    idle: Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return champion({ ...base, hip: [-1, -16.4 + s * 0.4], nod: [0.2, s * 0.5], handN: [6.4, -18.4 + s * 0.5], wave: (i / 4) * TAU });
    }),
    walk: Array.from({ length: 8 }, (_, i) => {
      const u = i / 8,
        k = C(u * TAU * 2);
      return champion({ ...base, hip: [-0.4, -15 + k * 0.8], lean: 0.12, near: step(u, 6.6, 3.8), far: step(u + 0.5, 6.6, 3.8), handN: [5.4 + S(u * TAU), -17 + k * 0.5], handF: [7 - S(u * TAU) * 2, -18], blade: 0.7, wave: u * TAU * 2, flow: 0.45 });
    }),
    guard: [champion({ ...base, hip: [-2, -14.4], lean: -0.04, near: [-7, 0, 0], far: [5, 0, 0], handN: [9.6, -20], handF: [9, -16.6], blade: -1.32, wave: 1 })],
    windup: [champion(UP)],
    slash1: [champion(CUT)],
    slash2: [champion(OVER)],
    recover: [champion(LOW)],
    hurt: [champion(REEL)],
    lift: [champion(between<Blade>(base, UP, 0.55, { handN: [3.6, -29], handF: [5, -28], bendN: 1, bendF: 1, blade: -1.1 }))],
    coil: [champion(between<Blade>(base, UP, 1.12, { wave: 3 }))],
    swing: [champion(between<Blade>(UP, CUT, 0.5, { handN: [8, -31], handF: [7, -30], bendN: 1, bendF: 1, blade: -0.9 }))],
    // Down past the hip and up again on the other side: the second cut starts where the first one ends.
    turn: [champion(between<Blade>(CUT, OVER, 0.5, { handN: [9.4, -14], handF: [8, -16], blade: 0.7 }))],
    rise: [champion(between<Blade>(LOW, base, 0.55))],
    flinch: [champion(between<Blade>(REEL, base, 0.5))],
    death: [
      champion({ ...base, hip: [-1.6, -13], lean: -0.1, nod: [0.4, 1.2], handN: [7, -15], handF: [6, -14], blade: 1, wave: 1 }),
      champion({ ...base, hip: [-2, -8.6], lean: 0.2, nod: [1.4, 2], near: [-8, 0, 1.2], far: [5, 0, 0], handN: [9, -20], handF: [9, -17], blade: Math.PI / 2, eye: 0, wave: 2 }),
      champion({ ...base, hip: [-2.6, -6], lean: 0.56, nod: [2.4, 3.4], near: [-9.4, 0, 1.3], far: [3.8, 0, 0], handN: [10, -8], handF: [9, -5], blade: 0.4, eye: 0, wave: 3 }),
    ],
  };
}

// ── King Aldric ──────────────────────────────────────────────────────────────
const KING: Build = { hw: 6.4, spine: 15, arm: [8.6, 9], leg: [11, 11.6], neck: 6.2 };
interface King extends Stance {
  blade: number | null;
  /** 1 the eyes burn, 2 the light goes red, 3 it has him. */
  rage: number;
  /** What is in the far hand: a gathered light of this radius. */
  orb?: number;
  run?: boolean;
  wide?: number;
}
function aldric(p: King): Pixmap {
  const f = new Figure(120, 88, 60, 87),
    j: Bones = rig(KING, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    wd = p.wide ?? 0,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  const lit = p.rage > 1 ? CRIM[4] : SUNLIT;
  // The sun that never sets hangs behind his head, and it is cracked.
  const R = 11.4;
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16 + 0.1;
    if (i === 3 || i === 4 || i === 5) continue;
    f.limb([[x + C(a) * R, y + S(a) * R, 1], [x + C(a) * (R + (i % 2 ? 3 : 5.6)), y + S(a) * (R + (i % 2 ? 3 : 5.6)), 0.35]], GILT, { bias: 0.2 });
  }
  f.one(() => {
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * TAU;
      if (a > 1 && a < 2.2) continue;
      f.ball(x + C(a) * R, y + S(a) * R, 1.2, 1.2, GILT);
    }
  });
  if (p.rage > 1) for (let i = 0; i < 26; i++) f.spot(x + C((i / 26) * TAU) * (R - 2.4), y + S((i / 26) * TAU) * (R - 2.4), CRIM[i % 3 ? 2 : 4]);
  // The cloak: a train of ivory and ermine, sky blue inside, that has gathered the dust of forty years of noon.
  const hem = Math.min(-0.4, hy + 25 - fl * 3);
  const L: Pt[] = [b(-1.05, 1.04), b(-1.9 - fl * 0.7 - wd * 0.2, 0.3), [hx - 14 - wd - fl * 13, hy + 11], [hx - 20 - wd * 2 - fl * 24, hem]],
    Q: Pt[] = [b(0.6, 1.04), b(0.2 - fl * 0.4, 0.3), [hx - 0.6 - fl * 8, hy + 11], [hx + 1.4 - fl * 17, hem]];
  f.cloth(L, Q, SKY, { folds: 4, phase: w * 0.4, torn: 0.2, seed: 3, deep: 1.1, bias: -1 });
  f.cloth(L.map(([a, c], i) => [a, c - (i > 1 ? 2.4 : 0)]), Q.map(([a, c], i) => [a - (i > 1 ? 3.4 + i : 0), c - (i > 1 ? 2.4 : 0)]), IVORY, { folds: 4, phase: w * 0.4 + 0.6, torn: 0.35, seed: 8, deep: 1.1, trim: GILT, trimRows: 2, bias: -0.2 });
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    plated(f, h, k, 3, 2.7, GILT, -0.6);
    plated(f, k, a, 2.6, 2.2, GILT);
    knee(f, k, GILT, 1.3);
    sabaton(f, a, t, GILT, 7);
  };
  const arm = (sh: Pt, el: Pt, ha: Pt, far: boolean): void => {
    f.shade = far ? -0.9 : 0;
    f.limb([p3(sh, 3.3), p3(el, 3)], IVORY, { bias: 0.2 });
    // The robe's sleeve hangs open from a gauntlet that no longer fits the arm inside it.
    f.cloth([along(sh, el, 0.5), [along(sh, el, 0.8)[0] - 1 - fl * 4, along(sh, el, 0.8)[1] + 9]], [along(el, ha, 0.4), [along(el, ha, 0.2)[0] - fl * 4 + S(w) * 0.5, along(el, ha, 0.2)[1] + 12]], IVORY, { folds: 1.6, phase: w * 0.5, seed: far ? 2 : 5, trim: GILT, deep: 1 });
    f.limb([p3(along(el, ha, 0.1), 2.5), p3(along(el, ha, 0.86), 2)], GILT, { bias: 0.2 });
    f.carve([along(el, ha, 0.5), [along(el, ha, 0.5)[0] + 1, along(el, ha, 0.5)[1] + 2.4]], -1.6);
    f.ball(ha[0], ha[1], 2.1, 2, GILT, { bias: 0.4 });
    f.shade = 0;
  };
  f.shade = -1;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  f.shade = 0;
  if (p.bendF !== -1 || p.orb) arm(j.shF, j.elF, j.haF, true);
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  // Robes to the ground, split for the stride.
  const len = p.run ? 14 : 20.6 - Math.max(0, 25 + hy) * 0.9,
    rh = Math.min(-1.4, hy + len);
  f.cloth([b(-0.86, 0.1), [hx - 6.4 - wd * 0.4 - fl * 4, hy + 9], [hx - 9 - wd - fl * 10, rh]], [b(0.2, 0.06), [hx + 0.4 - fl * 3, hy + 9], [hx - 0.6 - fl * 7, rh]], IVORY, { folds: 2.4, phase: w * 0.4, seed: 6, trim: GILT, trimRows: 2, deep: 1.1, torn: 0.15 });
  f.cloth([b(0.24, 0.06), [hx + 2.6 - fl * 3, hy + 9], [hx + 3 - fl * 6, rh]], [b(0.96, 0.1), [hx + 7 + wd * 0.4 - fl * 2, hy + 9], [hx + 9 + wd - fl * 5, rh]], IVORY, { folds: 1.6, phase: w * 0.4 + 2, seed: 9, trim: GILT, trimRows: 2, deep: 1, torn: 0.15, bias: -0.7 });
  f.cloth([b(-0.06, 0.12), [hx - 0.6 - fl * 3, hy + 8], [hx - 1.2 - fl * 7, rh - 2]], [b(0.6, 0.12), [hx + 4 - fl * 3, hy + 8], [hx + 4.4 - fl * 6, rh - 2]], SKY, { folds: 1, phase: w * 0.4 + 1, seed: 4, trim: GILT, trimRows: 3, bias: 0.5 });
  for (const [v, r] of [[5, 1], [10, 1]] as const) if (hy + v < rh - 5) star(f, Math.round(hx + 1.8 - fl * 4), Math.round(hy + v), r, GILT.c[4], GILT.c[5]);
  // Cuirass of gold; under the ribs of it, nothing much.
  f.poly([b(-1, 1), b(0.94, 1.02), b(1.16, 0.68), b(0.82, 0.12), b(-0.8, 0.12), b(-1.12, 0.66)], GILT, { round: 4 });
  f.carve([b(-0.94, 0.5), b(0.1, 0.4), b(0.96, 0.52)], -1.8);
  f.carve([b(-0.84, 0.3), b(0.1, 0.22), b(0.84, 0.3)], -1.6);
  for (const q of [-0.5, 0.68]) f.carve([b(q, 0.9), b(q * 0.8, 0.5)], -1);
  f.limb([p3(b(-0.86, 0.1), 1.2), p3(b(0.88, 0.08), 1.2)], SKY, { bias: 0.6 });
  f.wire([b(-0.86, 0.16), b(0.88, 0.14)], GILT, 5);
  if (p.rage > 1) for (const pts of [[b(-0.6, 0.86), b(-0.2, 0.62), b(-0.36, 0.36)], [b(0.8, 0.8), b(0.46, 0.56), b(0.6, 0.3)]]) for (let i = 0; i < 2; i++) for (let t = 0; t < 1; t += 0.12) f.spot(...along(pts[i]!, pts[i + 1]!, t), p.rage > 2 ? EYEHOT : EYE, true);
  // Ermine at the throat.
  f.limb([p3(b(-1, 0.98), 2.6), p3(b(-0.2, 1.14), 2.6), p3(b(0.9, 1), 2.4)], SNOW, { smooth: true });
  for (const [u, v] of [[-0.9, 0.9], [-0.44, 1.06], [0.1, 1], [0.66, 0.98]] as const) f.spot(...b(u, v), hex('#4a4058'), true);
  // Head: a long, starved, magnificent face.
  f.limb([[x - 3, y - 3, 2.4], [x - 5, y + 3, 2.8], [x - 6 - fl * 2, y + 10, 2.4], [x - 7 - fl * 6 + S(w) * 0.8, y + 18, 0.6]], SNOW, { smooth: true, bias: -0.5 });
  f.stamp(['.hhH4444..', 'hhH344554.', 'hH23445544', 'hH2BBB4BBB', 'hh2keEkkeE', 'hh2344k455', '.hh344k554', '.hH2WWWWW.', '.hWWkkkWW.', '..WWWWWWW.'], x - 4, y - 4, {
    2: [SKIN, 1], 3: [SKIN, 2], 4: [SKIN, 3], 5: [SKIN, 4], h: [SNOW, 1], H: [SNOW, 3], B: [SNOW, 4], W: [SNOW, 3], k: hex('#4f3444'), e: p.rage > 1 ? EYEHOT : EYE, E: p.rage > 2 ? EYEWHITE : EYEHOT,
  });
  // The beard, in locks, tucked into nothing.
  for (const [a, l, o] of [[-0.4, 13, -0.7], [2.4, 17.6, 0.3], [4.6, 13.4, -0.4], [1, 15.4, 0.6]] as const) f.limb([[x + a, y + 5, 2.2], [x + a * 0.9 - fl * 2, y + 5 + l * 0.5, 2.1], [x + a * 0.6 - fl * 5 + S(w + a) * 0.5, y + 4 + l, 0.5]], SNOW, { smooth: true, bias: o });
  f.dot(x + 2, y + 5, SNOW, 0);
  // The crown: seven points, one snapped. It has grown into the bone.
  for (const [a, h, r] of [[-5, 6, 1.2], [-3.2, 8.4, 1.3], [-0.6, 7, 1.3], [1.6, 12, 1.5], [4, 3, 1.3], [5.8, 7, 1.1]] as const) f.limb([[x + a, y - 5, r], [x + a * 1.12, y - 5 - h, h < 4 ? 0.9 : 0.4]], GILT, { bias: a < 0 ? 0.5 : 0 });
  f.limb([[x - 5.4, y - 4.8, 1.3], [x + 0.6, y - 5.8, 1.7], [x + 6.2, y - 4.6, 1.2]], GILT, { smooth: true, bias: 0.5 });
  f.carve([[x - 5, y - 3.8], [x + 0.6, y - 4.4], [x + 6, y - 3.6]], -1.6);
  for (const [a, c] of [[-3, SKY.c[4]], [1.4, p.rage > 1 ? EYEHOT : CRIM[3]], [4.6, SKY.c[4]]] as const) f.spot(x + a, y - 5.4, c as Color);
  f.glow(x + 3, y + 0.4, 4 + p.rage, CRIM[4], 0.16 + p.rage * 0.05);
  if (p.rage > 2) {
    f.glow(x + 1, y - 8, 11, CRIM[4], 0.34);
    for (let i = 0; i < 6; i++) f.spot(x - 6 + i * 2.6, y - 17 - ((i * 7) % 5), i % 2 ? CRIM[4] : CRIM[3]);
  }
  // Light in the far hand.
  if (p.orb) {
    const [ox, oy] = [j.haF[0] + 3.4, j.haF[1] - 1.6];
    f.ball(ox, oy, p.orb + 1, p.orb + 1, mat('flat', [css(p.rage > 1 ? CRIM[2] : GILT.c[3])]));
    f.ball(ox, oy, p.orb, p.orb, mat('flat', [css(p.rage > 1 ? CRIM[4] : GILT.c[4])]));
    f.ball(ox, oy, p.orb * 0.5, p.orb * 0.5, mat('flat', ['#ffffff']));
    star(f, Math.round(ox), Math.round(oy), Math.round(p.orb * 2), lit, hex('#ffffff'));
    f.glow(ox, oy, p.orb * 3.4, lit, 0.4);
  }
  // The Sovereign's Blade: ivory steel round a core of gold.
  if (p.blade !== null) {
    sword(f, j.haN, p.blade, 27, 2.2, PLATE, GILT, { guard: 5.4, grip: 5, runes: [GILT.c[4]!, GILT.c[3]!] });
    const q = (u: number, v: number): Pt => turn([j.haN[0] + u, j.haN[1] + v], p.blade!, j.haN);
    f.wire([q(2.4, 0), q(20, 0)], GILT, 4);
    for (const v of [-5.6, 5.6]) f.ball(...q(1.2, v), 1.1, 1.1, GILT, { bias: 0.8 });
    f.spot(...q(1.2, 0), p.rage > 1 ? EYEHOT : CRIM[3]);
    if (p.rage > 1) for (let u = 4; u < 25; u += 2) f.spot(...q(u, 0), CRIM[3]);
  }
  arm(j.shN, j.elN, j.haN, false);
  // Pauldrons: suns, half set.
  const pauldron = ([sx, sy]: Pt, far: boolean): void => {
    f.shade = far ? -0.9 : 0;
    for (const a of [-2.9, -2.4, -1.9, -1.4]) f.limb([[sx + C(a) * 3.4, sy + S(a) * 3.4, 1.1], [sx + C(a) * 7.4, sy + S(a) * 7.4, 0.35]], GILT, { bias: 0.4 });
    f.ball(sx, sy + 2.6, 4.6, 2.9, GILT, { bias: -0.5 });
    f.ball(sx, sy, 4.9, 3.8, GILT, { bias: 0.3 });
    f.wire([[sx - 4.2, sy + 2], [sx, sy + 3.4], [sx + 4.2, sy + 1.8]], PLATE, 5);
    f.shade = 0;
  };
  pauldron(j.shN, false);
  return f.finish();
}
export function aldricFrames(): Record<string, Pixmap[]> {
  const base: King = { hip: [-1, -24.4], lean: 0.06, nod: [1, 0.6], near: [-4, 0, 0], far: [4.4, 0, 0], handN: [9.4, -30], handF: [8, -26], blade: Math.PI / 2 - 0.02, rage: 1 };
  const walk = (i: number): Pixmap => {
    const u = i / 4,
      k = C(u * TAU * 2);
    return aldric({ ...base, hip: [-0.6, -24.2 + k * 0.6], lean: 0.1, near: step(u, 5, 2), far: step(u + 0.5, 5, 2), handN: [6.4, -23 + k * 0.4], blade: 0.94, wave: u * TAU, flow: 0.24 });
  };
  const UP: King = { ...base, hip: [-3.4, -23], lean: -0.22, nod: [1.6, 0.6], near: [-9, 0, 0], far: [6.4, 0, -0.05], handN: [-9, -45], handF: [12, -34], bendN: -1, blade: -2.44, wave: 1, flow: 0.06 };
  const CUT: King = { ...base, hip: [2.4, -20.6], lean: 0.44, nod: [2.4, 1], near: [-11, 0, 0.4], far: [10.4, 0, 0], handN: [9, -26], handF: [-6, -25], blade: 0.14, wave: 3, flow: 0.8 };
  const LOW: King = { ...base, hip: [-2.4, -24], lean: -0.1, nod: [1, 0], near: [-6, 0, 0], far: [5, 0, 0], handN: [-9.4, -26], handF: [12, -48], bendF: 1, orb: 2.6, blade: 2.1, rage: 2, wave: 2, wide: 1, flow: 0 };
  const CALL: King = { ...base, hip: [0.4, -22.6], lean: 0.26, nod: [1.8, 0.6], near: [-8, 0, 0.1], far: [7, 0, 0], handN: [-9, -22], handF: [18, -34], orb: 3.4, blade: 2.5, rage: 2, wave: 3, flow: 0.6 };
  const LOOSE: King = { ...base, hip: [-1, -24], lean: 0.02, nod: [0.8, 0.8], handN: [8, -37], handF: [10, -34], blade: -Math.PI / 2 + 0.06, wave: 1, wide: 1 };
  return {
    idle: Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return aldric({ ...base, hip: [-1, -24.4 + s * 0.4], nod: [1, 0.6 + s * 0.5], handN: [9.4, -30 + s * 0.2], wave: (i / 4) * TAU });
    }),
    walk: [0, 1, 2, 3].map(walk),
    run: Array.from({ length: 8 }, (_, i) => {
      const u = i / 8,
        k = C(u * TAU * 2 - 0.8),
        s = S(u * TAU);
      return aldric({ ...base, run: true, hip: [0.6, -22.4 + k * 1.2], lean: 0.32 + s * 0.02, nod: [1.8, 0.4 + k * 0.4], near: step(u, 11.6, 7), far: step(u + 0.5, 11.6, 7), handN: [-9 - s * 2, -24 + k * 0.6], handF: [12 + s * 3, -29], blade: Math.PI - 0.5 + s * 0.05, wave: u * TAU * 2, flow: 0.8 });
    }),
    slashWind: [aldric(UP)],
    slash: [
      aldric(CUT),
      aldric({ ...base, hip: [1.6, -20.6], lean: 0.36, nod: [2.2, 1.6], near: [-10, 0, 0.3], far: [9, 0, 0], handN: [13, -16], handF: [-5, -22], blade: 0.62, wave: 4, flow: 0.4 }),
    ],
    castWind: [aldric(LOW)],
    cast: [aldric(CALL)],
    // Between the keys (T-173).
    lift: [aldric(between<King>(base, UP, 0.55, { handN: [5, -43], bendN: 1, blade: -1 }))],
    coil: [aldric(between<King>(base, UP, 1.1, { wave: 2 }))],
    swing: [aldric(between<King>(UP, CUT, 0.5, { handN: [12, -44], bendN: 1, blade: -0.86 }))],
    rise: [aldric(between<King>(LOW, base, 0.5))],
    reach: [aldric(between<King>(base, CALL, 0.5, { orb: 1.2 }))],
    ebb: [aldric(between<King>(LOOSE, base, 0.55, { orb: 0, rage: 1 }))],
    ward: [aldric(LOOSE)],
    phase2: [aldric({ ...base, hip: [-1, -25.4], lean: -0.14, nod: [0.2, -1.4], near: [-5, -0.6, 0.2], far: [4, -1.4, 0.3], handN: [-13, -44], handF: [16, -46], bendN: -1, bendF: 1, orb: 2.4, blade: -2.1, rage: 3, wave: 2, wide: 4, flow: 0 })],
    finalCast: [aldric({ ...base, hip: [-1, -26], lean: -0.18, nod: [0, -2], near: [-4, -2.4, 0.5], far: [3.4, -3.4, 0.6], handN: [-11, -52], handF: [14, -53], bendN: -1, bendF: 1, orb: 4, blade: -1.9, rage: 3, wave: 4, wide: 6, flow: -0.1 })],
    standOver: [aldric({ ...base, hip: [-1, -24], lean: 0.16, nod: [2.6, 2.4], handN: [9, -24], blade: 1.02, rage: 3, wave: 1 })],
  };
}
