/**
 * The Hollow Crypt's order of the dead (T-172), into their own sheet (`public/art/crypt-foes.png`): one row each, one
 * column a frame, facing right, feet on the row CRYPT_FOE_FEET.
 *   row 0  Ashen Acolyte       a monk burnt in his own rite: ash-grey rags, a bone mask, a censer on a chain
 *   row 1  Crypt Wraith        ribs and long arms in a rotting veil, nothing below the waist, a scythe of cold light
 *   row 2  Oathbound Sentinel  a shield-bearer nailed into his vows: tower shield, halberd, chains and wax seals
 *
 * Frames: 0–3 stand, 4–9 move, 10–11 first attack (wind up, strike), 12–13 second attack, 14 hurt and recovering,
 * 15–16 falling and fallen. `CryptFoe.frameIndex()` picks them.
 */
import { hex, Pixmap } from '../lib/pixmap.ts';
import { Figure, mat, turn, type Pt } from '../lib/figure.ts';
import { between, along, p3, rig, step, type Build, type Stance } from './rig.ts';

export const CRYPT_FOE_W = 88;
export const CRYPT_FOE_H = 64;
export const CRYPT_FOE_FEET = 62;
export const CRYPT_FOE_FRAMES = 22;
export const CRYPT_FOE_ROWS = ['ashen-acolyte', 'crypt-wraith', 'oathbound'] as const;

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const DARK = hex('#0a0810');
const BONE = mat('bone', '#2c2229 #5b4a48 #8f7c6a #bfae90 #e2d6b8 #f8f0da');
const HOT = hex('#fff0bc'),
  FIRE = hex('#ffab46'),
  COAL = hex('#d9541d');
const canvas = (): Figure => new Figure(CRYPT_FOE_W, CRYPT_FOE_H, CRYPT_FOE_W / 2, CRYPT_FOE_FEET - 1);

// ── Ashen Acolyte ────────────────────────────────────────────────────────────
const ASH = mat('cloth', '#120f14 #231e25 #3a333b #574d53 #7b6f70');
const CHAR = mat('cloth', '#0d0a0e #19141a #2a2228 #3e3236');
const STOLE = mat('cloth', '#2b0f12 #581d1b #8c3222 #c25a2c');
const BURNT = mat('flesh', '#1b1013 #3a2022 #613831 #8a5644');
const BRONZE = mat('metal', '#21161a #4a2f22 #7d5329 #b98541 #edca82', undefined, '#4f7a62');
const POLE = mat('metal', '#17151d #2e2b36 #4d4a55 #7c7879', undefined, '#5c3a2c');
const MONK: Build = { hw: 3.9, spine: 9.6, arm: [5.4, 6], leg: [5.4, 5.6], neck: 4 };

interface Monk extends Stance {
  /** The staff: where its foot and its crook are. */
  staff: readonly [Pt, Pt];
  /** The censer's swing from hanging straight down, and how hot it burns. */
  swing: number;
  heat: number;
  hem?: number;
}
function acolyte(p: Monk): Pixmap {
  const f = canvas(),
    j = rig(MONK, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0,
    hem = p.hem ?? -0.7;
  const drawStaff = (): void => {
    const [a, t] = p.staff;
    f.limb([p3(a, 0.6), p3(t, 0.65)], POLE, { bias: 0.4 });
    const u = Math.atan2(t[1] - a[1], t[0] - a[0]);
    const crook = [t, turn([t[0] + 2.2, t[1] + 1], u, t), turn([t[0] + 3.2, t[1] + 3.4], u, t), turn([t[0] + 1.6, t[1] + 5], u, t)] as const;
    f.limb(crook.map((q) => p3(q, 0.6)), BRONZE, { smooth: true });
    const hook = crook[2];
    const c: Pt = [hook[0] + S(p.swing) * 6.4, hook[1] + C(p.swing) * 6.4];
    f.wire([hook, along(hook, c, 0.6)], POLE, 3);
    // The censer: a pierced bronze lamp with a peaked lid.
    const [x, y] = [Math.round(c[0]), Math.round(c[1])];
    const e = p.heat > 1 ? HOT : FIRE,
      E = p.heat > 1 ? FIRE : COAL;
    f.stamp(['..4..', '.343.', '34543', '2EeE2', '1eEe1', '23432', '.121.'], x - 2, y - 3, { 1: [BRONZE, 0], 2: [BRONZE, 1], 3: [BRONZE, 2], 4: [BRONZE, 3], 5: [BRONZE, 4], e, E });
    f.glow(x + 0.5, y + 1, p.heat > 1 ? 12 : 8, COAL, p.heat > 1 ? 0.5 : 0.32);
    // Smoke, a pixel at a time.
    for (let i = 0; i < 4; i++) f.spot(x + 0.5 - S(p.swing) * (4 + i * 2) + S(w + i * 1.3) * 1.3, y - 6 - i * 2.4, [hex('#8a7c78'), hex('#6d6266'), hex('#544b54'), hex('#3f3843')][i]);
  };
  f.shade = -0.8;
  f.limb([p3(j.anF, 1.5), [j.anF[0] + 2.6, j.anF[1] + 1.1, 1]], BURNT);
  f.shade = 0;
  f.limb([p3(j.anN, 1.6), [j.anN[0] + 2.6, j.anN[1] + 1.1, 1.1]], BURNT);
  // Three layers of robe, the innermost burnt away the most; embers still eat the hems.
  const bk = b(-0.9, 0.3),
    fr = b(0.9, 0.3);
  f.cloth([bk, [p.hip[0] - 5.4 - fl * 3, p.hip[1] + 4], [p.hip[0] - 7.4 - fl * 6, hem]], [fr, [p.hip[0] + 4.4 - fl, p.hip[1] + 4], [p.hip[0] + 6.4 - fl * 3, hem]], CHAR, { folds: 3, phase: w * 0.5, torn: 0.35, seed: 3, trim: STOLE, trimRows: 1, deep: 0.9 });
  f.cloth([b(-0.95, 0.9), [bk[0] - 0.8, bk[1]], [p.hip[0] - 7 - fl * 5, hem - 3.4]], [b(0.95, 0.92), [fr[0] + 0.6, fr[1]], [p.hip[0] + 5.4 - fl * 2, hem - 3.4]], ASH, { folds: 2.6, phase: w * 0.5 + 1, torn: 0.6, seed: 8, deep: 0.95 });
  f.poly([b(-0.1, 0.94), b(0.6, 0.94), [p.hip[0] + 3.6 - fl * 2, p.hip[1] + 6], [p.hip[0] + 1.6 - fl * 2, p.hip[1] + 7], [p.hip[0] + 0.4 - fl * 2, p.hip[1] + 5.6]], STOLE, { round: 1.2, bias: -0.2 });
  f.wire([b(-0.92, 0.18), b(0, 0.08), b(0.92, 0.16)], BRONZE, 2);
  f.carve([[p.hip[0] + 2.2 - fl, p.hip[1] - 3], [p.hip[0] + 2.4 - fl * 2, p.hip[1] + 5]], -1);
  f.dot(b(0.3, 0.62)[0], b(0.3, 0.62)[1], BRONZE, 4);
  // Far sleeve.
  f.shade = -0.7;
  f.limb([p3(j.shF, 2.2), p3(j.elF, 2.2), p3(along(j.elF, j.haF, 0.6), 2.5)], ASH);
  f.ball(j.haF[0], j.haF[1], 1.3, 1.2, BURNT, { bias: 0.8 });
  f.shade = 0;
  drawStaff();
  // Cowl: a scorched peak, and the mask of a saint with its mouth sawn open.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  f.cloth([b(-0.6, 1.16), b(-1.3, 0.92), b(-1.2, 0.62)], [b(0.8, 1.12), b(1.2, 0.9), b(0.9, 0.66)], ASH, { folds: 1.6, phase: 1.2, torn: 0.3, seed: 5, bias: 0.5 });
  f.stamp(['...23.....', '...234....', '..12344...', '..123444..', '.12334444.', '.1233kbccd', '1233kbbcdd', '1233kbEcEd', '1123kbbcdd', '.112kabkkc', '.1122abkkc', '..1122abb.', '...11.a...'], x - 5, y - 8, {
    1: [ASH, 0], 2: [ASH, 1], 3: [ASH, 2], 4: [ASH, 3], k: DARK, a: [BONE, 1], b: [BONE, 2], c: [BONE, 3], d: [BONE, 4], E: p.heat > 1 ? HOT : FIRE,
  });
  if (p.heat > 1) f.glow(x + 2, y + 1, 3.4, COAL, 0.3);
  // Near sleeve, wide and hanging, and a blackened hand.
  f.limb([p3(j.shN, 2.6), p3(j.elN, 2.5), p3(along(j.elN, j.haN, 0.62), 2.8)], ASH, { bias: 0.4 });
  f.poly([along(j.elN, j.haN, -0.1), along(j.elN, j.haN, 0.8), [along(j.elN, j.haN, 0.6)[0] - 1, along(j.elN, j.haN, 0.6)[1] + 5.4]], ASH, { round: 1.6 });
  f.ball(j.haN[0], j.haN[1], 1.5, 1.4, BURNT, { bias: 1 });
  return f.finish();
}
function acolyteHeap(k: number): Pixmap {
  const f = canvas();
  if (k === 0) return acolyte({ hip: [-3, -6.4], lean: 0.5, nod: [1.6, 1.4], near: [-6, 0, 0], far: [1, 0, 0], handN: [6, -4], handF: [7, -5], staff: [[-3, -2], [15, -9]], swing: -0.2, heat: 0, hem: -0.7, flow: 0.2 });
  f.cloth([[-12, -3.6], [-15, -0.4]], [[7, -4.8], [10, -0.4]], CHAR, { folds: 5, torn: 0.5, seed: 4, trim: STOLE });
  f.cloth([[-8, -5.6], [-12, -1.6]], [[4, -6.4], [6, -2]], ASH, { folds: 4, torn: 0.6, seed: 6, deep: 0.9 });
  f.limb([[-9, -2, 0.6], [15, -1.4, 0.6]], POLE, { bias: 0.6 });
  f.stamp(['.234.', '2kk4k', '2kk4k', '12343', '.1kk2', '..12.'], 7, -7, { 1: [BONE, 1], 2: [BONE, 2], 3: [BONE, 3], 4: [BONE, 4], k: DARK });
  f.stamp(['.343.', '2EkE2', '23432'], 15, -4, { 2: [BRONZE, 1], 3: [BRONZE, 2], 4: [BRONZE, 3], k: DARK, E: hex('#6b2a18') });
  return f.finish();
}
/**
 * The drawings between a row's keys (T-173), in columns 17–21: into the first blow and through it, the same for the
 * second, and up again from the rest. The keys are where they always were: 10–13 the blows, 14 the rest.
 */
function tweens<P extends object>(p: readonly P[], lift: Partial<P>, swing: Partial<P>, lift2: Partial<P>, swing2: Partial<P>): P[] {
  return [between(p[0]!, p[10]!, 0.55, lift), between(p[10]!, p[11]!, 0.5, swing), between(p[0]!, p[12]!, 0.55, lift2), between(p[12]!, p[13]!, 0.5, swing2), between(p[14]!, p[0]!, 0.5)];
}
function acolytes(): Pixmap[] {
  const base: Monk = { hip: [-0.6, -10.8], lean: 0.16, nod: [0.8, 0], near: [-3.4, 0, 0], far: [2.2, 0, 0], handN: [7.6, -17], handF: [5, -12], staff: [[8.4, -0.6], [8.4, -29]], swing: 0, heat: 1 };
  const P: readonly Monk[] = [
    ...Array.from({ length: 4 }, (_, i): Monk => {
      const s = S((i / 4) * TAU);
      return { ...base, hip: [-0.6, -10.8 + s * 0.4], nod: [0.8, s * 0.5], swing: C((i / 4) * TAU) * 0.22, wave: (i / 4) * TAU };
    }),
    ...Array.from({ length: 6 }, (_, i): Monk => {
      const u = i / 6,
        s = S(u * TAU),
        k = C(u * TAU * 2);
      return { ...base, hip: [-0.2, -10.6 + k * 0.6], lean: 0.24, near: step(u, 4, 2), far: step(u + 0.5, 4, 2), handN: [8, -17 + k * 0.5], staff: [[7.4 + s * 1.6, -1 - Math.max(0, C(u * TAU)) * 2.4], [9.4 - s * 0.6, -29 + k * 0.5]], swing: -0.1 + s * 0.4, wave: u * TAU, flow: 0.45 };
    }),
    // The cinder bolt: the censer whirled back over the shoulder, then flung out straight.
    { ...base, hip: [-2, -10], lean: -0.16, nod: [1.4, 0.4], near: [-5.4, 0, 0], far: [3, 0, 0], handN: [5.4, -22], handF: [2.4, -15], staff: [[-1, -9.4], [10.6, -33]], swing: 0.5, heat: 2, wave: 1, flow: 0.1 },
    { ...base, hip: [1, -9.2], lean: 0.44, nod: [1.8, 0.6], near: [-6, 0, 0.3], far: [5, 0, 0], handN: [10.4, -16.6], handF: [5, -15], staff: [[-3, -14.4], [19.6, -18.4]], swing: 1.25, heat: 2, wave: 3, flow: 1 },
    // The pillar: both hands high, then the staff driven into the floor.
    { ...base, hip: [-1.4, -11.4], lean: -0.1, nod: [0.6, -1.2], near: [-4, 0, 0], far: [2.4, 0, 0], handN: [5.4, -29], handF: [7, -27], bendN: -1, staff: [[5.4, -17], [6.6, -42]], swing: -0.5, heat: 2, wave: 2, flow: 0 },
    { ...base, hip: [0.4, -7.8], lean: 0.5, nod: [1.8, 1.4], near: [-6.4, 0, 0.3], far: [5, 0, 0], handN: [11, -12.4], handF: [10.4, -16], staff: [[11.4, -0.6], [11, -25]], swing: 0.85, heat: 2, wave: 4, flow: 0.7 },
    { ...base, hip: [-2.4, -9.4], lean: -0.26, nod: [-1.8, 0.8], near: [-6, 0, 0], far: [1.6, 0, 0], handN: [6, -12], handF: [6.4, -20], staff: [[4.4, -1], [12.4, -22]], swing: 0.7, heat: 0.5, wave: 1.4, flow: -0.5 },
  ];
  return [
    ...P.map(acolyte), acolyteHeap(0), acolyteHeap(1),
    ...tweens(P, { staff: [[4, -7], [14, -31]] }, { staff: [[-3, -17], [16, -30]] }, {}, { handN: [9, -24], staff: [[9, -10], [10, -34]] }).map(acolyte),
  ];
}

// ── Crypt Wraith ─────────────────────────────────────────────────────────────
const VEIL = mat('cloth', '#100c1d #211839 #382a5a #57457f #8470a8 #b6a6cf');
const DEPTH = mat('cloth', '#0b0815 #150f24 #221936');
const OLD = mat('bone', '#241d2b #4c4154 #7c6f7c #aea2a0 #ddd3c4');
const COLD = mat('metal', '#251d45 #4a3f86 #7f78c4 #b9b8ee #f1f0ff');
const HAFT = mat('leather', '#130f1a #2a2231 #473a45 #6a5a5c');
const SOUL = hex('#efeaff'),
  VIOL = hex('#8c7ae6');
const SHADE: Build = { hw: 4.6, spine: 10.4, arm: [7.6, 8], leg: [5, 5], neck: 4.2 };

interface Shade extends Stance {
  /** The scythe: its butt and head, and which way the blade hooks (−1 back, 1 forward). */
  scythe?: readonly [Pt, Pt, number];
  /** 0 whole, 1 coming apart. */
  fade?: number;
  /** How wide the veil spreads. */
  wide?: number;
}
function wraith(p: Shade): Pixmap {
  const f = canvas(),
    j = rig(SHADE, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.2,
    wd = p.wide ?? 0,
    hx = p.hip[0],
    hy = p.hip[1];
  // The back of the veil, hanging in strips that never reach the ground.
  for (let i = 0; i < 5; i++) {
    const x = hx - 7 + i * 3.4 - wd * (2 - i) * -0.6,
      l = 11 + ((i * 7) % 5) * 1.6;
    f.limb([[x, hy - 4, 2], [x - fl * 5 + S(w + i) * 0.8, hy + l * 0.45, 1.5], [x - fl * 11 + S(w + i * 1.4 + 1) * 1.8, Math.min(-1.4, hy + l), 0.45]], i % 2 ? DEPTH : VEIL, { smooth: true, bias: -1 });
  }
  if (p.scythe) scythe(p.scythe);
  // Far arm.
  f.shade = -1;
  f.limb([p3(j.shF, 0.9), p3(j.elF, 0.8)], OLD);
  f.limb([p3(j.elF, 0.9), p3(j.haF, 0.7)], OLD);
  f.shade = 0;
  f.limb([p3(j.shF, 2.2), p3(along(j.shF, j.elF, 0.8), 2)], VEIL, { bias: -1 });
  // Hollow chest: ribs over the dark.
  f.poly([b(-0.86, 1), b(0.9, 1), b(0.96, 0.5), b(0.5, -0.1), b(-0.6, -0.1), b(-0.94, 0.5)], DEPTH, { round: 1.4 });
  for (const [y, l, r, t] of [[0.9, -0.2, 0.9, 4], [0.7, -0.24, 0.98, 4], [0.5, -0.2, 0.9, 3], [0.3, -0.1, 0.66, 2]] as const) f.wire([b(l, y - 0.03), b(0.4, y + 0.04), b(r, y - 0.04)], OLD, t);
  f.wire([b(0.16, 0.96), b(0.08, 0.5), b(0.1, -0.1)], OLD, 3);
  const [sx, sy] = b(0.3, 0.56);
  f.spot(sx, sy, SOUL);
  f.spot(sx, sy + 1, VIOL);
  f.glow(sx, sy, 6, VIOL, 0.5);
  // Front of the veil: open down the breast, torn to points.
  f.cloth([b(-0.6, 1.1), [b(-1.2, 0.3)[0] - wd, b(-1.2, 0.3)[1]], [hx - 9 - fl * 9 - wd * 2, Math.min(-2.4, hy + 11)]], [b(-0.06, 1.06), b(-0.1, 0.3), [hx - 1 - fl * 8, Math.min(-2.4, hy + 11)]], VEIL, { folds: 1.8, phase: w * 0.5, torn: 0.95, seed: 7, deep: 0.95 });
  f.cloth([b(0.7, 1.04), b(0.66, 0.24), [hx + 1.8 - fl * 7, Math.min(-2.4, hy + 9)]], [b(1.08, 0.98), [b(1.28, 0.2)[0] + wd, b(1.28, 0.2)[1]], [hx + 7 - fl * 6 + wd * 2, Math.min(-2.4, hy + 9)]], VEIL, { folds: 1, phase: w * 0.5 + 2, torn: 0.95, seed: 2, deep: 0.9, bias: -0.4 });
  // The hood and a long skull far back in it.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  f.limb([[x - 2, y - 5, 2.2], [x - 6 - fl * 3, y - 5.4, 1.4], [x - 10 - fl * 6, y - 3 + S(w) * 1.2, 0.5]], VEIL, { smooth: true });
  f.stamp(['...3444...', '..344555..', '.23445555.', '.2344kkk5.', '2344kkbcc5', '2334kabccd', '2334kEkcEk', '1233kabkcc', '1233k1akab', '.1223kkbkb', '..122kkak4', '...1223334'], x - 5, y - 7, {
    1: [VEIL, 0], 2: [VEIL, 1], 3: [VEIL, 2], 4: [VEIL, 3], 5: [VEIL, 4], k: DARK, a: [OLD, 1], b: [OLD, 2], c: [OLD, 3], d: [OLD, 4], E: SOUL,
  });
  f.glow(x + 2, y, 4, VIOL, 0.35);
  // Near arm: a sleeve in ribbons, then only bone, the fingers too long.
  f.limb([p3(j.shN, 2.5), p3(along(j.shN, j.elN, 0.9), 2.3)], VEIL, { bias: 0.5 });
  f.limb([p3(j.elN, 1), p3(j.haN, 0.8)], OLD);
  f.poly([along(j.shN, j.elN, 0.5), j.elN, [j.elN[0] - 2 - fl * 3, j.elN[1] + 6.4], [along(j.shN, j.elN, 0.5)[0] - 2, along(j.shN, j.elN, 0.5)[1] + 5]], VEIL, { round: 1.2 });
  f.ball(j.haN[0], j.haN[1], 1.3, 1.2, OLD, { bias: 0.6 });
  if (!p.scythe) for (const a of [-0.5, 0.1, 0.7]) f.wire([j.haN, [j.haN[0] + C(a) * 3.6, j.haN[1] + S(a) * 3.6]], OLD, 3);
  function scythe([a, h, dir]: readonly [Pt, Pt, number]): void {
    f.limb([p3(a, 0.65), p3(along(a, h, 0.5), 0.8), p3(h, 0.75)], HAFT, { bias: 0.6 });
    const u = Math.atan2(h[1] - a[1], h[0] - a[0]);
    // The blade grows out of the haft's head: a crescent, thick at the root, cold along the inside.
    const q = (x0: number, y0: number): Pt => turn([h[0] + x0, h[1] + y0 * dir], u, h);
    f.poly([q(-1.4, 0), q(1.6, 0), q(2.6, 5), q(1, 10.4), q(-3.4, 15.4), q(-1.8, 10), q(-1.6, 5)], COLD, { round: 2.4, bias: 0.4 });
    f.wire([q(-1.4, 1), q(-1.4, 5), q(-1.8, 9.6), q(-3.2, 14.6)], COLD, 4);
    f.ball(h[0], h[1], 1.3, 1.3, OLD);
    f.glow(...q(0, 8), 7, VIOL, 0.3);
  }
  const img = f.finish();
  if (p.fade) {
    // It comes apart from the hem up, square by square.
    for (let yy = 0; yy < img.h; yy++)
      for (let xx = 0; xx < img.w; xx++) {
        const cell = ((xx >> 1) * 7 + (yy >> 1) * 13 + (((xx >> 1) * (yy >> 1)) % 5) * 3) % 16;
        if (cell / 16 < p.fade * (0.35 + (0.9 * yy) / img.h)) img.data[(yy * img.w + xx) * 4 + 3] = 0;
      }
  }
  return img;
}
function wraiths(): Pixmap[] {
  const base: Shade = { hip: [-1, -14], lean: 0.14, nod: [1.4, 0.4], near: [0, 0, 0], far: [0, 0, 0], handN: [6.4, -19], handF: [10, -22], bendN: 1, scythe: [[-5, -8.6], [15.6, -31], 1] };
  const at = (hx: number, hy: number, o: Partial<Shade> = {}): Shade => ({ ...base, hip: [hx, hy], ...o });
  const gone: Shade = at(-1, -11, { lean: 0.4, nod: [2, 2], handN: [6, -8], handF: [9, -8], scythe: undefined, fade: 0.55, wide: 2 });
  const P: readonly Shade[] = [
    ...Array.from({ length: 4 }, (_, i): Shade => {
      const s = S((i / 4) * TAU);
      return at(-1, -14 + s, { handN: [6.4, -19 + s], handF: [10, -22 + s], scythe: [[-5, -8.6 + s], [15.6, -31 + s], 1], wave: (i / 4) * TAU, flow: 0.15 });
    }),
    ...Array.from({ length: 6 }, (_, i): Shade => {
      const s = S((i / 6) * TAU);
      return at(0, -13.6 + s, { lean: 0.36, nod: [2, 0.6], handN: [6, -16.6 + s], handF: [10.6, -20 + s], scythe: [[-6, -9 + s], [17, -26.6 + s], 1], wave: (i / 6) * TAU, flow: 0.8 });
    }),
    // The reap: drawn far back behind the hood, then one flat sweep.
    at(-4, -15, { lean: -0.24, nod: [1, 0.4], handN: [-9, -27], handF: [-1, -29], bendN: -1, bendF: -1, scythe: [[3, -23], [-20, -38], -1], wave: 1, flow: -0.2, wide: 1 }),
    at(4, -13, { lean: 0.55, nod: [2.4, 1], handN: [16, -17.6], handF: [21, -18.4], scythe: [[4, -15.6], [31, -20], 1], wave: 3, flow: 1.4 }),
    // The step through the dark: folded into itself, then flung open.
    at(-1, -12, { lean: 0.3, nod: [1, 2], handN: [3, -15], handF: [4, -18], scythe: undefined, wave: 2, flow: 0, wide: -2, fade: 0.36 }),
    at(-1, -16, { lean: -0.12, nod: [0.8, -0.6], handN: [-13, -27], handF: [14, -28], bendN: -1, scythe: undefined, wave: 4, flow: 0, wide: 4 }),
    at(-3, -12.4, { lean: -0.3, nod: [-1.6, 0.8], handN: [7, -12], handF: [9, -14], scythe: [[-5, -11], [17, -9], 1], wave: 2.2, flow: -0.6 }),
    { ...gone, fade: 0.3 },
    { ...gone, hip: [-1, -7.4], lean: 0.8, fade: 0.62 },
  ];
  return [
    ...P.map(wraith),
    ...tweens(P, { handN: [3, -29], handF: [8, -31], bendN: 1, bendF: 1, scythe: [[-3, -20], [12, -41], 1] }, { handN: [9, -30], handF: [14, -33], bendN: 1, bendF: 1, scythe: [[-2, -22], [21, -37], 1] }, { fade: 0.14 }, { fade: 0.2, bendN: -1 }).map(wraith),
  ];
}

// ── Oathbound Sentinel ───────────────────────────────────────────────────────
const PLATE = mat('metal', '#0d0c13 #1b1a26 #302f3f #4d4d5f #787a87 #aeaeac #e2ddca', undefined, '#5a3a30');
const MAIL = mat('metal', '#0c0b11 #181722 #2b2a38 #43424f', undefined, '#4a2f2a');
const RUSTY = mat('metal', '#1d1115 #41241f #6e4029 #a2683a #d9a765', undefined, '#8f4a26');
const CLOAK = mat('cloth', '#17070d #360e17 #5e1a20 #87302a');
const WAX = mat('flesh', '#4a0f16 #8c1f22 #c43c30');
const VELLUM = mat('bone', '#5c4a3a #97825f #cdb98a #efe2bb');
const OAK = mat('leather', '#150e11 #2c1c1b #4c3227 #714e36');
const EDGE = mat('flat', ['#ffc86a']);
const KNIGHT: Build = { hw: 6.6, spine: 12.4, arm: [6.8, 7], leg: [7.8, 8], neck: 5 };

interface Oath extends Stance {
  /** The halberd: butt and head; `edge` turns the axe to the front (1) or the back (−1). */
  pole: readonly [Pt, Pt, number];
  /** Where the tower shield's middle is, and its tilt. */
  shield: Pt3x;
  heat: number;
}
type Pt3x = readonly [number, number, number];
function halberd(f: Figure, [a, h, edge]: readonly [Pt, Pt, number], heat: number): void {
  const u = Math.atan2(h[1] - a[1], h[0] - a[0]);
  const q = (x: number, y: number): Pt => turn([h[0] + x, h[1] + y * edge], u, h);
  f.limb([p3(a, 0.85), p3(h, 0.85)], OAK, { bias: 0.8 });
  f.poly([q(-0.4, -1), q(-0.4, 1), q(5.4, 0.9), q(9.4, 0), q(5.4, -0.9)], PLATE, { round: 1.2, bias: 0.6 });
  // A crescent axe: narrow at the socket, its horns reaching past the edge.
  f.poly([q(-5.4, 0.6), q(-6, 3), q(-10.4, 6.6), q(-8, 9), q(-3.4, 10), q(1.4, 9), q(3.6, 6.4), q(-0.8, 3), q(-1.4, 0.6)], PLATE, { round: 2.2, bias: -0.1 });
  f.wire([q(-9.6, 7), q(-7.6, 8.4), q(-3.4, 9.4), q(1, 8.4), q(2.8, 6.8)], PLATE, 6);
  f.poly([q(-4.6, -0.6), q(-3.4, -5.4), q(-1.6, -0.6)], PLATE, { round: 1.2 });
  f.wire([q(-8, 0.6), q(-8, -0.6)], RUSTY, 3);
  if (heat > 0) {
    // The iron's edge, still hot from the forge that killed him.
    if (heat > 1) f.wire([q(-7.6, 8.4), q(-3.4, 9.4), q(1, 8.4)], EDGE, 0);
    f.glow(...q(-3.4, 9), 5, COAL, heat > 1 ? 0.45 : 0.15);
  }
}
function leg(f: Figure, h: Pt, k: Pt, a: Pt, t: number): void {
  f.limb([p3(h, 3), p3(k, 2.5)], MAIL);
  f.limb([p3(along(h, k, 0.45), 3), p3(along(h, k, 0.85), 2.7)], PLATE);
  f.one(() => {
    f.limb([p3(along(k, a, 0.15), 2.4), p3(along(k, a, 0.5), 2.5), p3(a, 1.8)], PLATE);
    f.limb([p3(turn([a[0] - 1, a[1] + 1], t, a), 1.6), p3(turn([a[0] + 3.8, a[1] + 1.3], t, a), 1.2)], PLATE);
  });
  f.ball(k[0] + 0.5, k[1], 2.3, 2.2, PLATE, { bias: 0.6 });
  f.wire([[a[0] - 1.6, a[1] - 3], [a[0] + 1.6, a[1] - 2.8]], RUSTY, 3);
}
/** A wax seal and the strip of vellum it nails down. */
function vow(f: Figure, [x, y]: Pt, l: number, sway: number): void {
  f.limb([[x, y, 0.9], [x + sway * 0.4, y + l * 0.5, 0.9], [x + sway, y + l, 0.8]], VELLUM);
  f.carve([[x, y + 2], [x + sway * 0.8, y + l - 1]], -1);
  f.ball(x, y, 1.2, 1.2, WAX);
}
function towerShield(f: Figure, [x, y, t]: Pt3x, heat: number): void {
  const q = (a: number, b: number): Pt => turn([x + a, y + b], t, [x, y]);
  f.poly([q(-5.4, -9.6), q(0.4, -11.4), q(5.8, -9.6), q(6, 7), q(0.4, 12), q(-5.4, 7)], PLATE, { round: 2.6, n: [0.05, -0.1], bias: -0.5 });
  f.wire([q(-4.6, -8.8), q(0.4, -10.4), q(5, -8.8), q(5.2, 6.4), q(0.4, 10.8), q(-4.6, 6.4), q(-4.6, -8.8)], RUSTY, 3);
  f.carve([q(0.4, -9.4), q(0.4, 9.6)], 1.4);
  f.carve([q(-4, -1), q(4.6, -1)], -1.6);
  f.carve([q(2, 3), q(4.4, 6.4)], -2);
  // The Order's flame, hammered in and still warm.
  const e = heat > 1 ? HOT : FIRE;
  for (const [a, b, c] of [[0, -5.4, COAL], [0, -4.4, COAL], [-1, -3.4, COAL], [0, -3.4, e], [1, -3.4, COAL], [-1, -2.4, COAL], [0, -2.4, e], [1, -2.4, COAL], [2, -4.4, COAL]] as const) f.spot(...q(a + 0.5, b), c, true);
  f.glow(...q(0.5, -3), 5, COAL, 0.3);
  vow(f, q(-2.8, 1.4), 5.6, 0.4);
}
function oathbound(p: Oath): Pixmap {
  const f = canvas(),
    j = rig(KNIGHT, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1;
  f.cloth([b(-0.8, 1), [b(-1.5, 0.2)[0] - fl * 5, b(-1.5, 0.2)[1]], [p.hip[0] - 9 - fl * 11, -2.4 - fl * 3]], [b(0.2, 1), b(0, 0.2), [p.hip[0] + 1 - fl * 9, -2.4 - fl * 3]], CLOAK, { folds: 3, phase: w * 0.5, torn: 0.9, seed: 9, deep: 0.9 });
  const arm = (sh: Pt, el: Pt, ha: Pt): void => {
    f.limb([p3(sh, 2.8), p3(el, 2.3)], MAIL);
    f.limb([p3(along(el, ha, 0.05), 2.5), p3(along(el, ha, 0.8), 2.1)], PLATE);
    f.ball(ha[0], ha[1], 2.1, 2, PLATE, { bias: 0.4 });
    // Chain wound round the forearm: he cannot put the weapon down.
    for (const t of [0.25, 0.5, 0.75]) {
      const [x, y] = along(el, ha, t);
      f.dot(x - 1, y + 0.6, RUSTY, 3);
      f.dot(x + 0.6, y - 0.6, RUSTY, 4);
    }
  };
  f.shade = -1;
  leg(f, j.hiF, j.knF, j.anF, p.far[2]);
  f.shade = 0;
  leg(f, j.hiN, j.knN, j.anN, p.near[2]);
  const behind = p.pole[2] < 0;
  if (behind) halberd(f, p.pole, p.heat);
  f.cloth([b(-0.86, 0.18), b(-1, -0.5)], [b(0.9, 0.18), b(1, -0.46)], MAIL, { folds: 4, torn: 0.3, seed: 8 });
  f.cloth([b(-0.3, 0.2), [b(-0.3, -0.9)[0] - fl * 3, b(-0.3, -0.9)[1]]], [b(0.5, 0.2), [b(0.56, -0.9)[0] - fl * 3, b(0.56, -0.9)[1]]], CLOAK, { folds: 1.2, phase: w, torn: 0.5, seed: 1, bias: 0.6 });
  // Slab of a breastplate, split open once and stapled.
  f.poly([b(-0.96, 0.98), b(0.96, 0.98), b(1.04, 0.6), b(0.76, 0.16), b(-0.74, 0.16), b(-1, 0.6)], PLATE, { round: 3.4, n: [0.1, -0.12], bias: -0.2 });
  f.carve([b(-0.8, 0.42), b(0.8, 0.42)], -1.6);
  f.carve([b(0.5, 0.94), b(0.24, 0.7), b(0.44, 0.5)], -2.4);
  f.wire([b(-0.76, 0.14), b(0.78, 0.14)], RUSTY, 3);
  vow(f, b(-0.44, 0.7), 5, -0.4 + S(w) * 0.4);
  f.wire([b(-0.9, 0.9), b(-0.1, 0.36), b(0.8, 0.2)], RUSTY, 2);
  // Far shoulder and the shield it carries.
  f.shade = -0.8;
  f.ball(j.shF[0] + 0.8, j.shF[1] - 0.2, 4.2, 3.4, PLATE);
  arm(j.shF, j.elF, j.haF);
  f.shade = 0;
  // Head: a tall flat-topped helm under a half-moon crest, chained shut.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  f.limb([p3(b(-0.4, 1.02), 1.9), p3(b(0.6, 1.02), 1.9)], MAIL);
  f.limb([[x - 7.4, y - 5.4, 0.5], [x - 5.8, y - 9, 1.1], [x, y - 10.8, 1.5], [x + 5.8, y - 9, 1.1], [x + 7.4, y - 5.4, 0.5]], RUSTY, { smooth: true, bias: 0.3 });
  const e = p.heat > 1 ? HOT : FIRE;
  f.stamp(['...3443...', '.23455544.', '.23455554.', '.23444554.', 'aabbbccddb', '12kkkkkkk3', '12kkeEkeE3', '1233kk4kk4', '.123344k43', '.12k3k4k4.', '.12k3k4k4.', '..1233443.', '...12233..'], x - 5, y - 8, {
    1: [PLATE, 1], 2: [PLATE, 2], 3: [PLATE, 3], 4: [PLATE, 4], 5: [PLATE, 5], a: [RUSTY, 1], b: [RUSTY, 2], c: [RUSTY, 3], d: [RUSTY, 4], k: DARK, e, E: COAL,
  });
  f.wire([[x - 5, y + 3], [x - 2, y + 5], [x + 2, y + 5], [x + 4, y + 3]], RUSTY, 3);
  if (p.heat > 0) f.glow(x + 1, y - 1, 4, COAL, p.heat > 1 ? 0.4 : 0.2);
  towerShield(f, p.shield, p.heat);
  if (!behind) halberd(f, p.pole, p.heat);
  arm(j.shN, j.elN, j.haN);
  f.one(() => {
    f.ball(j.shN[0] - 0.6, j.shN[1] + 1.6, 4, 2.8, PLATE, { bias: -0.6 });
    f.ball(j.shN[0] - 0.4, j.shN[1] - 0.6, 4.2, 3.4, PLATE, { bias: 0.2 });
  });
  f.carve([[j.shN[0] - 4.4, j.shN[1] + 1], [j.shN[0], j.shN[1] + 2], [j.shN[0] + 3.4, j.shN[1] + 1.2]], -1.8);
  f.dot(j.shN[0] - 0.6, j.shN[1] - 0.6, RUSTY, 4);
  return f.finish();
}
function oathFallen(): Pixmap {
  const f = canvas();
  f.cloth([[-14, -4], [-20, -0.4]], [[6, -6], [8, -0.4]], CLOAK, { folds: 5, torn: 0.6, seed: 3 });
  halberd(f, [[-20, -1.4], [23, -2.4], -1], 0);
  f.poly([[-11, -1], [-10, -7.4], [-2, -9.6], [4, -7], [5, -1]], PLATE, { round: 3.4 });
  f.carve([[-9, -4.4], [4, -4.8]], -1.6);
  vow(f, [-4, -7], 5, -1);
  towerShield(f, [13, -4.6, 1.3], 0.5);
  f.ball(-14, -2.6, 3.4, 2.6, PLATE);
  f.stamp(['..23443.', '.1234454', 'abbccdd4', '1kkkkkk3', '12k3k443', '.1233443'], -4, -14, { 1: [PLATE, 1], 2: [PLATE, 2], 3: [PLATE, 3], 4: [PLATE, 4], 5: [PLATE, 5], a: [RUSTY, 1], b: [RUSTY, 2], c: [RUSTY, 3], d: [RUSTY, 4], k: DARK });
  return f.finish();
}
function oaths(): Pixmap[] {
  const base: Oath = { hip: [-1, -15], lean: 0.06, near: [-5, 0, 0], far: [4, 0, 0], handN: [-8, -20], handF: [9, -18], bendN: -1, pole: [[-9, -0.8], [-9.4, -40], -1], shield: [11, -15, 0.03], heat: 1 };
  const P: readonly Oath[] = [
    ...Array.from({ length: 4 }, (_, i): Oath => {
      const s = S((i / 4) * TAU);
      return { ...base, hip: [-1, -15 + s * 0.4], nod: [0.4, s * 0.5], shield: [11, -15 + s * 0.4, 0.03], wave: (i / 4) * TAU };
    }),
    ...Array.from({ length: 6 }, (_, i): Oath => {
      const u = i / 6,
        k = C(u * TAU * 2),
        s = S(u * TAU);
      return { ...base, hip: [-0.4, -14.6 + k * 0.7], lean: 0.12, nod: [0.8, k * 0.4], near: step(u, 5.4, 3), far: step(u + 0.5, 5.4, 3), handN: [-8 + s * 0.6, -20 + k * 0.6], pole: [[-9 + s * 0.6, -3 + k * 0.8], [-9.8 + s * 0.6, -42 + k * 0.8], -1], shield: [11 + s * 0.4, -15 + k * 0.7, 0.05], wave: u * TAU, flow: 0.4 };
    }),
    // The cleave: shield flung wide, the axe hung high behind, then through the floor.
    { ...base, hip: [-3, -14.4], lean: -0.22, nod: [1, 0.4], near: [-8, 0, 0], far: [5, 0, 0], handN: [-7, -36], handF: [11, -24], bendN: -1, pole: [[4, -26], [-18, -50], -1], shield: [14, -20, -0.24], heat: 2, wave: 1 },
    { ...base, hip: [2.4, -12.4], lean: 0.5, nod: [1.8, 1], near: [-9, 0, 0.3], far: [8, 0, 0], handN: [15.6, -17], handF: [2, -14], pole: [[3, -23], [34, -8.6], 1], shield: [-1, -12, 0.5], heat: 2, wave: 3, flow: 1 },
    // The fissure: the butt lifted in both hands, then driven down.
    { ...base, hip: [-1.4, -15.4], lean: -0.1, nod: [0.6, 0], near: [-6, 0, 0], far: [4.4, 0, 0], handN: [9, -30], handF: [10, -26], pole: [[11, -9], [9, -52], 1], shield: [13, -20, -0.1], heat: 2, wave: 2 },
    { ...base, hip: [1, -12], lean: 0.44, nod: [1.4, 1.2], near: [-8.4, 0, 0.3], far: [7, 0, 0], handN: [14.4, -15], handF: [5, -13], pole: [[16.4, -0.8], [14.6, -42], 1], shield: [4, -11, 0.3], heat: 2, wave: 4, flow: 0.8 },
    { ...base, hip: [-1.4, -12.6], lean: 0.36, nod: [1.6, 2], near: [-7, 0, 0], far: [5.6, 0, 0], handN: [11, -14], handF: [6, -12], pole: [[2, -20], [27, -4.4], 1], shield: [7, -11.4, 0.36], heat: 0.5, wave: 1, flow: 0.2 },
    { ...base, hip: [-3, -8.6], lean: 0.4, nod: [1.8, 2.6], near: [-10, 0, 1.2], far: [5, 0, 0], handN: [10, -12], handF: [7, -8], pole: [[10.6, -0.8], [12, -32], 1], shield: [9, -8.4, 0.5], heat: 0, wave: 0, flow: 0 },
  ];
  return [
    ...P.map(oathbound), oathFallen(),
    ...tweens(P, { pole: [[2, -14], [-12, -46], -1] }, { handN: [9, -33], bendN: 1, pole: [[-3, -25], [22, -44], 1] }, { handN: [7, -25], bendN: 1, pole: [[8, -5], [11, -46], 1], shield: [15, -17, -0.06] }, {}).map(oathbound),
  ];
}

export function paintCryptFoes(): Pixmap {
  const sheet = new Pixmap(CRYPT_FOE_W * CRYPT_FOE_FRAMES, CRYPT_FOE_H * CRYPT_FOE_ROWS.length);
  [acolytes(), wraiths(), oaths()].forEach((frames, row) => {
    if (frames.length !== CRYPT_FOE_FRAMES) throw new Error(`${CRYPT_FOE_ROWS[row]}: ${frames.length} frames`);
    frames.forEach((img, i) => sheet.blit(img, i * CRYPT_FOE_W, row * CRYPT_FOE_H));
  });
  return sheet;
}
