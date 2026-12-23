/**
 * The drowned chapel's voices (T-172). Maera, last cantor, went down with her bell and rose wearing it: the bell for a
 * gown, the organ's pipes for wings, a mitre with a small bell still in it. Her choir followed in their hoods; the
 * ferrymen came to fetch them all and stayed.
 *
 * The bell's bronze turns to verdigris in its shadows, the drowned flesh to sea water; the only warm things are gilt.
 */
import { hex, Pixmap } from '../lib/pixmap.ts';
import { elbow, Figure, mat, turn, type Mat, type Pt } from '../lib/figure.ts';
import { SINGER_ART, SINGER_HEIGHT, SINGER_WIDTH, singerCell, type SingerRow } from '../../src/game/world/singer-sheet.ts';
import { along, p3, rig, step, type Stance } from './rig.ts';
import { buried } from './road-foes.ts';

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const BELL = mat('metal', '#0a1820 #173a40 #35645a #7a7a4a #c79a55 #f4d288', '#070d16');
const BLOODBELL = mat('metal', '#140d18 #33202e #5e3c3e #93603f #d3914e #f8d08a', '#0a0710');
const PIPE = mat('metal', '#101622 #26363f #4a5f60 #83917d #c9c79d #fbf3cf', '#080b14');
const GILT = mat('metal', '#33201c #704627 #b0803a #e8bf62 #fff3c0');
const GOWN = mat('cloth', '#081520 #10303a #1d5058 #35807a #70b8a2');
const REDGOWN = mat('cloth', '#1a0914 #3f1224 #741f33 #ab3a44 #e2705f');
const VEIL = mat('cloth', '#2a4550 #5a7f80 #95b3a5 #cfdcc4 #fbf8dd');
const DROWNED = mat('flesh', '#1f3340 #4b6b70 #86a39a #c0d0b8 #eff0d2');
const HAIR = mat('cloth', '#050a14 #0c1826 #17303c #2c5058');
const WEED = mat('cloth', '#0a1712 #17301f #2d512f #5a7c41');
const VOID = mat('flat', ['#060a12']);
const REED = mat('leather', '#241c18 #4d3b27 #81683c #b49a5c #e2cd8c');
const OAR = mat('leather', '#17121a #38282a #61443a #916a4b #c49b6c');
const CLOAK = mat('cloth', '#0c1420 #1a2834 #2c4149 #48645f #789180');
const IRON = mat('metal', '#0f121b #252a36 #464f5a #747f83 #b3b8aa', undefined, '#6e4530');
const JADE = hex('#53ddbe'),
  PEARL = hex('#fff2bd'),
  FIRE = hex('#ffbd69'),
  BLOOD = hex('#ff5a4a');

/** A hand bell on its chain: `a` is how far it has swung. */
function handbell(f: Figure, x: number, y: number, a: number, m: Mat, size = 1): void {
  const q = (u: number, v: number): Pt => turn([x + u * size, y + v * size], a, [x, y]);
  f.wire([[x, y], q(0, 3)], GILT, 2);
  f.poly([q(-1.4, 3), q(1.4, 3), q(2.6, 5.4), q(3, 8), q(4.4, 10), q(-4.4, 10), q(-3, 8), q(-2.6, 5.4)], m, { round: 2, bias: 0.4 });
  f.limb([p3(q(-4.2, 10), 0.7), p3(q(4.2, 10), 0.7)], GILT, { bias: 0.4 });
  f.dot(...q(0, 11.4), GILT, 4);
}

interface Cantor {
  /** The bell's tilt and how high it hangs. */
  tilt: number;
  up: number;
  lean: number;
  nod: Pt;
  near: Pt;
  far: Pt;
  /** The mouth: 0 shut, 1 open, 2 all its light. */
  sing: 0 | 1 | 2;
  w: number;
  /** The hand bells' swing. */
  ring: number;
  /** How the hair streams: back (+) and up. */
  hair: Pt;
  gone?: number;
}
function maera(p: Cantor, cracked: boolean): Figure {
  const at = SINGER_ART.maera,
    f = new Figure(at.w, at.h, at.ox, at.oy);
  const metal = cracked ? BLOODBELL : BELL,
    gown = cracked ? REDGOWN : GOWN,
    light = cracked ? BLOOD : JADE,
    w = p.w;
  const waist: Pt = [0, -27 - p.up];
  const B = (u: number, v: number): Pt => turn([u, waist[1] + v], p.tilt, waist);
  const T = (u: number, v: number): Pt => turn([waist[0] + u, waist[1] - v], p.lean, [waist[0], waist[1]]);
  const neck = T(0.6, 15.6),
    hx = Math.round(neck[0] + 1.4 + p.nod[0]),
    hy = Math.round(neck[1] - 5.4 + p.nod[1]);
  // The chapel's organ stands behind her shoulders, tallest at its towers, as it stood behind her in life.
  const fan = (side: 1 | -1): void => {
    for (let i = 4; i >= 0; i--) {
      const a = p.lean * 0.7 + side * (0.05 + i * 0.062) + S(w + i) * 0.006,
        c = T(side * (3.4 + i * 2.7) - 1, 6 + i * 0.8),
        r1 = 17 + [2, 4.6, 8, 12, 9][i] + (side < 0 ? 1.5 : 0),
        q = (r: number, v = 0): Pt => [c[0] + S(a) * r + C(a) * v, c[1] - C(a) * r + S(a) * v];
      const wide = [1.4, 1.5, 1.6, 1.9, 1.5][i];
      f.shade = side > 0 ? -0.8 : -0.2;
      f.limb([p3(q(0), 0.6), p3(q(5), wide), p3(q(r1), wide)], PIPE, { bias: i % 2 ? -0.3 : 0.2 });
      f.limb([p3(q(r1 - 0.4), wide * 0.9), p3(q(r1 + 0.6), wide * 0.9)], GILT, { bias: 0.3 });
      // The mouth of the pipe, and the breath in it.
      f.dot(...q(9, -0.5), VOID, 0);
      f.dot(...q(9, 0.6), VOID, 0);
      f.carve([q(10.6, -1), q(10.6, 1)], 1.2);
      if (p.sing) f.spot(...q(9, 0), p.sing > 1 ? PEARL : light);
    }
    // The rail that holds them, pointed over the tower.
    f.limb([p3(T(side * 3, 20), 0.6), p3(T(side * 9, 25), 0.7), p3(T(side * 17.4, 22.4), 0.6)], GILT, { smooth: true, bias: -0.4 });
    f.shade = 0;
  };
  fan(1);
  fan(-1);
  // Hair that still hangs in the water.
  const hair = (k: number, len: number, r: number, bias: number): void => {
    const [sx, sy] = p.hair;
    f.limb(
      Array.from({ length: 6 }, (_, i) => {
        const u = i / 5;
        return [hx - 3 - u * len * sx + S(w - u * 4 + k) * u * 2.6, hy - 1 + u * len * (0.55 + k * 0.16) - u * sy * len, r * (1 - u * 0.82)] as const;
      }),
      HAIR, { smooth: true, bias },
    );
  };
  hair(0, 26, 2.8, 0);
  hair(1.6, 23, 2.4, 0.5);
  hair(3.2, 18, 2, 0.9);
  // What hangs out of the bell: the gown's end, dragging.
  const drag = -p.tilt * 14;
  f.cloth([B(-13, 19), [-14 + drag, -5], [-17 + drag * 1.7 + S(w) * 1, 0]], [B(12, 19), [9 + drag, -5], [9 + drag * 1.4 + S(w + 1) * 0.8, 0]], gown, { folds: 4.2, phase: w * 0.4, torn: 0.8, seed: 5, deep: 1, bias: -0.7 });
  // The dark inside the lip.
  const lip = Array.from({ length: 17 }, (_, i): Pt => B(C((i / 16) * TAU) * 18, 22.4 + S((i / 16) * TAU) * 1.9));
  f.poly(lip, VOID);
  if (p.sing) for (let i = -3; i <= 3; i++) f.spot(...B(i * 3.4, 23), i % 2 ? light : PEARL);
  // The bell.
  const half: readonly (readonly [number, number])[] = [[3.6, -1], [6.4, 1.4], [8.6, 4.6], [10, 9], [11.4, 13.4], [13.6, 17.2], [17, 20.4], [19.2, 22.4]];
  f.poly([...half.map(([u, v]) => B(-u, v)), ...[...half].reverse().map(([u, v]) => B(u, v))], metal, { round: 9, bias: -0.1 });
  const band = (v: number, u: number, r: number, m: Mat, bias = 0.3): void => f.limb([p3(B(-u, v - 0.4), r), p3(B(0, v + 1.2), r), p3(B(u, v - 0.4), r)], m, { smooth: true, bias });
  band(3, 7, 0.6, GILT);
  // The drowned in relief: seven small singers around the waist of the bell.
  for (let i = -3; i <= 3; i++) {
    const u = S(i * 0.4) * 11.4;
    f.carve([B(u, 8.2), B(u, 12.4)], 1.5);
    f.carve([B(u + 1.2, 8.8), B(u + 1.2, 12.4)], -1.5);
    f.dot(...B(u, 7), metal, 4);
  }
  band(14.4, 11.8, 0.55, metal, 1.6);
  band(20.6, 17, 0.85, GILT, 0);
  for (const [u, v, n] of [[-9, 16, 4], [-6, 16.6, 3], [4, 16.6, 5], [9.4, 15.4, 3]] as const) for (let i = 0; i < n; i++) f.dot(...B(u, v + i), WEED, i === 0 ? 3 : 2);
  // Barnacles on the lip.
  for (const [u, v] of [[-14, 19.6], [-12.4, 18.6], [12, 19.4]] as const) f.dot(...B(u, v), VEIL, 3);
  if (cracked) {
    const run = [B(5.4, 22), B(4, 18), B(6.6, 14.6), B(4.6, 11), B(6.2, 7.4), B(5, 4)];
    f.wire(run, VOID, 0);
    for (const q of [B(4, 18), B(6.4, 14.6), B(5, 11.4), B(5.4, 9)]) f.spot(...q, BLOOD);
    f.spot(...B(6.6, 14), PEARL);
    f.glow(...B(5.4, 13), 9, BLOOD, 0.32);
  }
  // Far arm.
  const arm = (sh: Pt, ha: Pt, sh0: number, a: number, bend: number): void => {
    f.shade = sh0;
    const el = elbow(sh, ha, 9.6, 9.6, bend);
    handbell(f, ha[0], ha[1] + 1, a, metal);
    // A sleeve as wide as a bell's mouth, hanging from the forearm.
    const k = along(el, ha, 0.62);
    f.limb([p3(el, 1.4), p3(ha, 1)], DROWNED, { bias: 0.4 });
    f.cloth([p3(sh, 0) as unknown as Pt, [el[0] - 2.4, el[1] + 1.4], [k[0] - 3.4 + S(w) * 0.6, k[1] + 9]].map((q) => [q[0], q[1]] as Pt), [[sh[0] + 2, sh[1] - 1], [el[0] + 2.2, el[1] - 1.4], [k[0] + 1.6, k[1] + 0.6]], gown, { folds: 1.8, phase: w * 0.4, torn: 0.5, seed: 9, deep: 0.8, bias: 0.3 });
    f.limb([p3(sh, 2.6), p3(el, 1.9), p3(k, 1.8)], gown, { bias: 0.6 });
    f.ball(ha[0], ha[1], 1.4, 1.3, DROWNED, { bias: 0.8 });
    f.shade = 0;
  };
  arm(T(3, 13), p.far, -0.9, -p.ring, p.far[1] < T(3, 13)[1] ? -1 : 1);
  // A long thin body, the stole over it.
  f.poly([T(-3.4, -1), T(-3, 6), T(-4.4, 13), T(-1.4, 15.6), T(3, 15.4), T(4.2, 12.6), T(3, 6), T(3.6, -1)], gown, { round: 2.6 });
  for (const v of [3, 5.6, 8.2]) f.wire([T(-2.6, v), T(0.4, v - 1), T(3, v)], gown, 4);
  f.limb([p3(T(-3.6, 14), 1.6), p3(T(0.6, 12.4), 1.4), p3(T(3.8, 13.6), 1.2)], VEIL, { smooth: true, bias: 0.2 });
  f.cloth([T(0.2, 12.6), T(0.8, 2), B(0.6, 8)], [T(2.6, 12.8), T(3.2, 2), B(4.4, 8 + S(w) * 0.4)], VEIL, { folds: 0.8, phase: 1, deep: 0.6, bias: -0.7, trim: GILT, trimRows: 1 });
  f.dot(...T(1.8, 8), GILT, 4);
  f.dot(...T(2.2, 4), GILT, 3);
  // Head: drowned, blindfolded with her own veil, the mouth never still.
  f.limb([p3(T(0.4, 14.6), 1.5), [hx - 0.6, hy + 2.6, 1.4]], DROWNED, { bias: -0.6 });
  f.poly([[hx - 4, hy - 3], [hx - 4.6, hy + 2], [hx - 5.6, hy + 9 + S(w) * 0.5], [hx - 2, hy + 8], [hx - 1.4, hy + 2], [hx, hy - 3]], VEIL, { round: 1.4, bias: -0.6 });
  f.stamp(
    p.sing ? ['.23333..', '2334444.', '2vvVVVV.', '23344345', '.233kk4.', '.233kk3.', '..2333..'] : ['.23333..', '2334444.', '2vvVVVV.', '23344345', '.23334..', '.223kk..', '..2333..'],
    hx - 3, hy - 3, { 2: [DROWNED, 1], 3: [DROWNED, 3], 4: [DROWNED, 4], 5: [DROWNED, 4], v: [gown, 0], V: [gown, 1], k: p.sing ? (p.sing > 1 ? PEARL : light) : [DROWNED, 0] },
  );
  // Tears of gilt run from under the blindfold.
  f.spot(hx + 2, hy, FIRE);
  f.spot(hx + 2, hy + 1, hex('#c98a45'));
  if (p.sing) f.glow(hx + 2, hy + 3, p.sing > 1 ? 7 : 5, light, 0.16);
  // The mitre: a belfry on her brow, one side of it lost when the bell cracks.
  const M = (u: number, v: number): Pt => turn([hx + 0.4 + u, hy - 3.4 - v], p.lean * 0.6, [hx + 0.4, hy - 3.4]);
  f.poly([M(-1.4, 1), M(-1.8, 7), M(0.2, 11.4), M(2.2, 7), M(1.8, 1)], VOID);
  handbell(f, ...(M(0.2, 8.6) as [number, number]), S(w) * 0.2 + p.ring * 0.5, GILT, 0.52);
  f.limb([p3(M(-4, 0), 1.2), p3(M(0.6, -0.4), 1.3), p3(M(4.4, 0.4), 1.1)], GILT, { smooth: true, bias: 0.3 });
  f.limb([p3(M(-3.6, 1), 1), p3(M(-3.4, 7), 0.9), p3(M(-0.2, 13.4), 0.8), p3(M(0.2, 18.4), 0.4)], GILT, { smooth: true, bias: 0.6 });
  if (!cracked) f.limb([p3(M(3.8, 1), 0.9), p3(M(3.6, 7), 0.8), p3(M(0.6, 13.4), 0.8)], GILT, { smooth: true, bias: -0.4 });
  else f.limb([p3(M(3.8, 1), 0.9), p3(M(4.2, 4.6), 0.7), p3(M(5.6, 6.4), 0.4)], GILT, { bias: -0.4 });
  for (const [u, l] of [[-5, 6], [5.4, cracked ? 2 : 5]] as const) f.limb([p3(M(u * 0.8, 0.4), 0.8), p3(M(u * 1.16, l), 0.4)], GILT, { bias: 0.4 });
  f.spot(...M(0.6, -0.6), light);
  arm(T(-3.4, 13), p.near, 0, p.ring, p.near[1] < T(-3.4, 13)[1] ? 1 : -1);
  // Water running off the lip.
  for (let i = -2; i <= 2; i++) {
    const [x, y] = B(i * 7.4 + 1, 23.6),
      d = (w / TAU + i * 0.37 + 2) % 1;
    if (!p.gone) f.spot(x, Math.min(-0.5, y + 1 + d * 4), hex('#8fd8cc'));
  }
  return f;
}
function maeraFrame(n: number, cracked: boolean): Figure {
  const base: Cantor = { tilt: 0, up: 2, lean: 0, nod: [0, 0], near: [-10, -27], far: [13, -28], sing: 0, w: n, ring: 0, hair: [0.75, 0.12] };
  const m = (o: Partial<Cantor>): Figure => maera({ ...base, ...o }, cracked);
  if (n < 6) {
    const w = (n / 6) * TAU,
      s = S(w);
    return m({ w, tilt: s * 0.055, up: 2 + C(w) * 0.7, lean: -s * 0.03, near: [-11 + s * 0.8, -26 - C(w)], far: [13 + s * 0.8, -28 - C(w - 0.7)], ring: s * 0.26 });
  }
  if (n < 9) {
    // Both bells over her head, the throat open.
    const k = [0.45, 0.85, 1][n - 6];
    return m({ tilt: -0.05 - k * 0.09, up: 2 + k * 3, lean: -0.05 - k * 0.09, nod: [-k * 0.8, -k * 0.6], near: [-11 - k * 6, -26 - k * 27], far: [13 + k * 5, -28 - k * 28], sing: k < 0.5 ? 0 : k < 1 ? 1 : 2, ring: k * 0.5, hair: [0.7, 0.2 + k * 0.4] });
  }
  if (n < 11) return m({ up: 4 + (n - 9), tilt: 0, lean: -0.04, near: [-20 - (n - 9), -40], far: [21 + (n - 9), -41], sing: n === 9 ? 1 : 2, ring: (n - 9.5) * 0.6, hair: [0.5, 0.7] });
  if (n < 13) return m({ up: n === 11 ? 1 : 0, tilt: n === 11 ? 0.2 : 0.13, lean: n === 11 ? 0.26 : 0.2, nod: [0.8, 0.4], near: [8, -27 + (n - 11) * 3], far: [18, -31 + (n - 11) * 3], sing: 2, ring: n === 11 ? -0.9 : -0.4, hair: [1.05, 0.5] });
  if (n < 15) return m({ up: -1, tilt: 0.03, lean: 0.42, nod: [1.4, 2.4 + (n - 13) * 0.6], near: [7, -20 + (n - 13) * 0.6], far: [15, -21 + (n - 13) * 0.6], w: n * 0.7, hair: [0.18, -0.24] });
  if (n < 17) return m({ up: 4 + (n - 15) * 1.4, tilt: (n - 15.5) * 0.1, lean: 0.1, nod: [0.4, 1.4], near: [7, -36], far: [-3, -37], sing: 0, hair: [0.4, 1.25 + (n - 15) * 0.1], w: n * 2.2, ring: (n - 15.5) * 0.5 });
  const k = n - 17;
  return m({ up: -1 - k * 0.6, tilt: [0.1, 0.24, 0.36][k], lean: [0.6, 0.95, 1.25][k], nod: [1.6, 3], near: [[9, -14], [13, -8], [16, -4]][k] as unknown as Pt, far: [[17, -16], [22, -9], [26, -5]][k] as unknown as Pt, hair: [0.3, [0.2, 0.7, 1.1][k]], w: n, gone: 1 });
}

/** One of the choir: a hood, a hymnal gone to pulp, and the mouth the water got in by. */
function cantor(n: number): Figure {
  const at = SINGER_ART.cantor,
    f = new Figure(at.w, at.h, at.ox, at.oy);
  const pose = n < 4 ? 'idle' : n < 7 ? 'raise' : n < 9 ? 'strike' : n < 11 ? 'rest' : 'fall';
  const w = pose === 'idle' ? (n / 4) * TAU : n * 1.4;
  const k = pose === 'raise' ? [0.4, 0.8, 1][n - 4] : 0;
  const up = pose === 'raise' ? 1 + k * 1.6 : pose === 'strike' ? 0.6 : pose === 'rest' ? -1.6 : pose === 'fall' ? -5 - (n - 11) * 5 : 0.8 + S(w) * 0.8;
  const lean = pose === 'strike' ? 0.2 : pose === 'rest' ? 0.34 : pose === 'raise' ? -0.1 * k : pose === 'fall' ? 0.3 + (n - 11) * 0.2 : 0.03;
  const sing = pose === 'raise' ? (k < 0.5 ? 1 : 2) : pose === 'strike' ? 2 : 0;
  const hip: Pt = [0, -11 - up];
  const T = (u: number, v: number): Pt => turn([hip[0] + u, hip[1] - v], lean, hip);
  // Robe, wet through, its end lost in the mist.
  f.cloth([T(-3, 9), [-5.4, -9 - up], [-9 - S(w) * 0.8, -0.4]], [T(3, 9), [5, -9 - up], [7 + S(w + 1) * 0.7, -0.4]], GOWN, { folds: 3, phase: 0.6 + w * 0.16, torn: 0.8, seed: 4, deep: 1 });
  f.cloth([T(0.4, 8), T(0.8, -1), [0.6, -5.4 - up * 0.5]], [T(2.2, 8), T(2.6, -1), [2.6 + S(w) * 0.3, -5 - up * 0.5]], VEIL, { folds: 0.8, deep: 0.5, bias: -0.8, trim: GILT, trimRows: 1 });
  f.wire([T(-4, 0), T(0, -0.8), T(4, 0)], WEED, 3);
  f.wire([T(-2, -0.6), [T(-2, 0)[0] - 0.6, T(-2, 0)[1] + 5]], WEED, 2);
  // Shoulder cape and the peaked hood.
  f.cloth([T(-2.4, 12), T(-6, 7), T(-5.6, 3.4)], [T(2.8, 12), T(5, 7), T(3.4, 4)], GOWN, { folds: 1.8, phase: 2, torn: 0.4, seed: 2, bias: 0.6, deep: 0.8 });
  const q = T(1.6, 14.4),
    x = Math.round(q[0] + (pose === 'rest' ? 1 : 0)),
    y = Math.round(q[1] + (pose === 'rest' || pose === 'fall' ? 1.6 : 0));
  f.poly([[x - 5, y + 3], [x - 5, y - 2], [x - 6.6, y - 7.4], [x - 1.6, y - 6.2], [x + 3, y - 4.4], [x + 4.6, y - 1], [x + 4, y + 4], [x, y + 5]], GOWN, { round: 2.6, bias: 0.3 });
  f.stamp(sing ? ['.kkkk.', 'k2334.', 'kE3E4.', 'k23345', '.2mm3.', '.2mm3.', '..23..'] : ['.kkkk.', 'k2334.', 'kE3E4.', 'k23345', '.2333.', '.2kk3.', '..23..'], x - 1, y - 3, { k: hex('#060a12'), 2: [DROWNED, 1], 3: [DROWNED, 2], 4: [DROWNED, 3], 5: [DROWNED, 4], E: hex('#060a12'), m: sing > 1 ? PEARL : JADE });
  f.limb([[x - 4, y - 1, 0.7], [x - 0.4, y - 5, 0.7], [x + 3.6, y - 3.6, 0.6]], GILT, { smooth: true, bias: 0.2 });
  if (sing) f.glow(x + 2, y + 1, sing > 1 ? 8 : 5, JADE, 0.34);
  // The hymnal, open on the far arm.
  const far: Pt = pose === 'fall' ? T(6, 0) : [T(7, 4)[0], T(7, 4)[1] - k * 1];
  f.shade = -0.8;
  f.limb([p3(T(2.6, 9), 1.8), p3(T(4.6, 5), 1.6), p3(far, 1.3)], GOWN);
  f.shade = 0;
  const pb = f;
  pb.poly([[far[0] - 2, far[1] - 2.4], [far[0] + 1.6, far[1] - 1], [far[0] + 1.6, far[1] + 2], [far[0] - 2, far[1] + 0.6]], VEIL, { round: 0, bias: -0.2 });
  pb.poly([[far[0] + 1.6, far[1] - 1], [far[0] + 5, far[1] - 2.8], [far[0] + 5, far[1] + 0.2], [far[0] + 1.6, far[1] + 2]], VEIL, { round: 0, bias: 0.6 });
  pb.carve([[far[0] - 1, far[1] - 0.6], [far[0] + 1, far[1] + 0.4]], -1.4);
  pb.carve([[far[0] + 2.6, far[1] - 0.2], [far[0] + 4.4, far[1] - 1.2]], -1.4);
  // The near hand and its bell.
  const near: Pt = pose === 'raise' ? [T(-5, 6)[0] - k * 1.4, T(-5, 6)[1] - 4 - k * 11] : pose === 'strike' ? [T(8, 8)[0] - (n - 7), T(8, 8)[1] + (n - 7) * 2] : pose === 'rest' ? [-2, -6] : pose === 'fall' ? [-4, -4 + (n - 11)] : [-5.4 + S(w) * 0.4, -10 - up];
  const sh = T(-2.8, 9),
    el = elbow(sh, near, 6, 6, near[1] < sh[1] ? 1 : -1);
  handbell(f, near[0], near[1] + 0.6, pose === 'strike' ? -0.8 : pose === 'raise' ? 0.4 * k : S(w) * 0.2, BELL, 0.72);
  f.limb([p3(sh, 2.1), p3(el, 1.8), p3(along(el, near, 0.7), 1.9)], GOWN, { bias: 0.7 });
  f.ball(near[0], near[1], 1.3, 1.2, DROWNED, { bias: 0.8 });
  return f;
}

const FERRY = { hw: 4.2, spine: 9.4, arm: [5.6, 5.6], leg: [5, 5.2], neck: 4.8 } as const;
interface Ferry extends Stance {
  /** The oar's angle in the hands, and how far along it they hold. */
  oar: number;
  hold?: number;
  lamp?: number;
}
/** The ferryman: bent under a reed hat, a cloak of rushes, his lantern on the end of an oar worn to a blade. */
function ferry(p: Ferry): Figure {
  const at = SINGER_ART.skiff,
    f = new Figure(at.w, at.h, at.ox, at.oy),
    j = rig(FERRY, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  const leg = (hi: Pt, kn: Pt, an: Pt, foot: Stance['near'], sh: number): void => {
    f.shade = sh;
    f.limb([p3(hi, 2), p3(kn, 1.6), p3(an, 1.4)], CLOAK, { bias: -0.6 });
    f.limb([p3(along(kn, an, 0.5), 1.5), p3(an, 1.3)], VEIL, { bias: -1.4 });
    const t = turn([foot[0] + 3.4, foot[1] - 0.6], foot[2], [foot[0], foot[1]]);
    f.limb([[an[0], an[1] + 0.8, 1.2], [foot[0] + 0.4, foot[1] - 0.9, 1], [t[0], t[1], 0.7]], OAR, { bias: -0.2 });
    f.shade = 0;
  };
  // Cloak of rushes, behind.
  f.cloth([b(-0.8, 1), b(-1.9 - fl, 0.3), [hx - 8 - fl * 8, hy + 6 + S(w) * 0.6]], [b(0.6, 1), b(0.4, 0.3), [hx + 1 - fl * 4, hy + 6.6]], REED, { folds: 4.4, phase: w * 0.3, torn: 1, seed: 3, deep: 1.1, bias: -1.2 });
  leg(j.hiF, j.knF, j.anF, p.far, -1);
  f.shade = -0.9;
  f.limb([p3(j.shF, 1.8), p3(j.elF, 1.5)], CLOAK);
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near, 0);
  f.poly([b(-0.9, 1), b(0.8, 1), b(1, 0.6), b(0.8, 0), b(-0.8, 0), b(-1.1, 0.6)], CLOAK, { round: 2.6 });
  f.cloth([b(-0.9, 0.1), [hx - 5 - fl * 3, hy + 5]], [b(0.9, 0.1), [hx + 4 - fl * 2, hy + 5]], CLOAK, { folds: 2.4, torn: 0.6, seed: 6, phase: w * 0.4, deep: 0.9 });
  f.limb([p3(b(-0.86, 0.12), 0.9), p3(b(0.9, 0.1), 0.9)], OAR, { bias: 0.4 });
  // Coins for the crossing, never spent, on a string.
  for (let i = 0; i < 4; i++) f.dot(...b(0.86 - i * 0.12, 0.8 - i * 0.2), GILT, i % 2 ? 3 : 4);
  // The head: a skull's jaw in the hat's dark, two lights.
  f.stamp(['kkkkkk.', 'kEkkEk.', 'k2343k.', '.24k4..', '.2333..', '..34...'], x - 2, y - 2, { k: hex('#070a12'), E: JADE, 2: [DROWNED, 1], 3: [DROWNED, 2], 4: [DROWNED, 4] });
  f.glow(x + 1, y, 5, JADE, 0.3);
  f.limb([[x - 1, y + 3.6, 1], [x - 0.4 + S(w) * 0.3, y + 8, 0.9], [x - 1 + S(w - 1) * 0.6, y + 11, 0.3]], VEIL, { smooth: true, bias: -0.4 });
  const c = p.lean * 0.5,
    h = (u: number, v: number): Pt => turn([x + 0.4 + u, y - 2.6 + v], c, [x + 0.4, y - 2.6]);
  f.poly([h(-9.4, 1.4), h(-5, -1.6), h(-0.6, -6.4), h(0.8, -6.4), h(5, -2), h(9.6, 0.8), h(5, 1.4), h(0, 1.8), h(-5, 1.8)], REED, { round: 2.2, bias: 0.2 });
  for (const u of [-5.6, -2.6, 0.4, 3.4, 6.2]) f.carve([h(u, 0.8), h(u * 0.24, -5)], u < 0 ? -1 : -1.3);
  f.limb([p3(h(-9.2, 1.4), 0.5), p3(h(0, 1.6), 0.6), p3(h(9.4, 0.9), 0.5)], REED, { smooth: true, bias: 1.4 });
  f.limb([p3(h(-1.6, -5.4), 0.8), p3(h(1.8, -5), 0.7)], WEED);
  // The oar through both hands, its lantern at the back end.
  const o = (r: number, v = 0): Pt => [j.haN[0] + C(p.oar) * r - S(p.oar) * v, j.haN[1] + S(p.oar) * r + C(p.oar) * v],
    a0 = -(p.hold ?? 14),
    a1 = a0 + 40;
  const end = o(a0),
    sway = p.lamp ?? S(w) * 0.12;
  f.wire([end, [end[0] - S(sway) * 3, end[1] + 3]], IRON, 3);
  const lx = end[0] - S(sway) * 5,
    ly = end[1] + 6;
  f.poly([[lx - 1.8, ly - 3], [lx + 1.9, ly - 3], [lx + 2.4, ly + 1.6], [lx - 2.2, ly + 1.6]], IRON, { round: 0.8 });
  f.spot(lx - 0.5, ly - 1.4, PEARL);
  f.spot(lx - 0.5, ly - 0.4, JADE);
  f.spot(lx + 0.5, ly - 0.9, JADE);
  f.glow(lx, ly, 5, JADE, 0.22);
  f.limb([p3(o(a0), 0.7), p3(o(a1 - 12), 0.8)], OAR, { bias: 0.6 });
  f.poly([o(a1 - 13, -0.8), o(a1 - 9, -2), o(a1 - 1.6, -2.2), o(a1, -0.4), o(a1 - 1, 1.8), o(a1 - 9, 2), o(a1 - 13, 0.8)], OAR, { round: 1.2, bias: 0.7 });
  f.limb([p3(o(a1 - 1.6, -2), 0.6), p3(o(a1, -0.2), 0.6), p3(o(a1 - 1.2, 1.8), 0.6)], IRON, { bias: 1 });
  f.carve([o(a1 - 11, 0), o(a1 - 3, 0)], -1.3);
  f.limb([p3(j.elF, 1.5), p3(j.haF, 1.1)], CLOAK, { bias: -0.6 });
  f.ball(j.haF[0], j.haF[1], 1.2, 1.1, DROWNED, { bias: 0.2 });
  f.limb([p3(j.shN, 2.2), p3(j.elN, 1.8), p3(along(j.elN, j.haN, 0.8), 1.5)], CLOAK, { bias: 0.6 });
  f.ball(j.haN[0], j.haN[1], 1.4, 1.3, DROWNED, { bias: 0.8 });
  // Rushes over the near shoulder.
  f.cloth([b(-1.2, 1.06), b(-2 - fl * 0.6, 0.5)], [b(0.4, 1.1), b(-0.3, 0.44)], REED, { folds: 2.6, torn: 1, seed: 8, phase: w * 0.3, deep: 0.9, bias: -0.2 });
  return f;
}
function ferryFrame(n: number): Figure {
  const base: Ferry = { hip: [-1, -10.4], lean: 0.24, nod: [1, 0], near: [-3.4, 0, 0], far: [3.2, 0, 0], handN: [6.6, -12.4], handF: [8.4, -19], oar: 1.8, hold: 28, wave: n };
  const m = (o: Partial<Ferry>): Figure => ferry({ ...base, ...o });
  if (n < 4) {
    const w = (n / 4) * TAU;
    return m({ hip: [-1, -10.4 + S(w) * 0.4], wave: w });
  }
  if (n < 12) {
    const u = (n - 4) / 8,
      a = step(u, 5, 3.2),
      c = step(u + 0.5, 5, 3.2),
      dip = C(u * TAU * 2) * 0.6;
    return m({ hip: [-0.6, -10.4 + dip], lean: 0.3, near: a, far: c, handN: [6.4 + S(u * TAU) * 1.2, -13 + dip], handF: [8.4 + S(u * TAU) * 1.6, -19 + dip], oar: 1.78 - S(u * TAU) * 0.1, wave: u * TAU, flow: 0.3 });
  }
  // The rush: couched like a lance, then all his weight behind it.
  if (n < 14) return m({ hip: [-4 - (n - 12), -9], lean: 0.32, near: [-8, 0, 0], far: [3, 0, 0], handN: [-7, -12.6], handF: [1, -13.6], oar: 0.08, hold: 22, wave: n, lamp: 0.3 });
  if (n < 16) return m({ hip: [0, -8.6], lean: 0.66, nod: [1, 1], near: [-9, -0.6 * (n - 14), 0.4], far: [6, 0, 0], handN: [-3, -12], handF: [6, -12.4], oar: 0.03, hold: 23, wave: n * 2, flow: 1.3, lamp: 0.9 });
  // The sweep: wound up behind him, then round.
  if (n < 18) return m({ hip: [-2, -9.6], lean: 0.02, near: [-6, 0, 0], far: [4, 0, 0], handN: [-7, -17 - (n - 16)], handF: [-1, -20 - (n - 16)], oar: -2.5 - (n - 16) * 0.12, hold: 10, wave: n, lamp: -0.3 });
  if (n < 21) {
    const k = n - 18;
    return m({ hip: [0, -9.2], lean: 0.36, near: [-6, 0, 0], far: [5, 0, 0], handN: [[4, -15], [5, -10], [-5, -10]][k] as unknown as Pt, handF: [[8, -17], [10, -9.4], [2, -11.4]][k] as unknown as Pt, oar: [-0.34, 0.14, 2.96][k], hold: 12, wave: n * 1.4, flow: 0.7, lamp: 1 });
  }
  if (n < 23) return m({ hip: [-1, -9 + (n - 21) * 0.5], lean: 0.56, nod: [1.4, 1.6], handN: [7.4, -10], handF: [9, -16], oar: 1.84, hold: 30, wave: n });
  const k = n - 23;
  return m({ hip: [-2 + k * 2, -6 + k * 2.4], lean: 0.8 + k * 0.5, nod: [1.4, 2.4], near: [-7, 0, 0], far: [3, 0, 0], handN: [6 + k * 3, -6 + k * 3], handF: [12 + k * 2, -5 + k * 3], oar: 0.3 - k * 0.22, hold: 12, wave: n });
}

/** Reeds cut like pan pipes: a cold light in them while they breathe in, gold when they are about to blow. */
function vent(n: number): Figure {
  const at = SINGER_ART.vent,
    f = new Figure(at.w, at.h, at.ox, at.oy);
  const k = n < 2 ? 0 : n < 5 ? [0.35, 0.7, 1][n - 2] : 0.85,
    hot = n > 1;
  const reeds = [[-12, 5, -0.34], [-8.6, 9, -0.2], [-5, 7, -0.12], [-1.8, 13, -0.03], [1.8, 10, 0.05], [5.2, 12, 0.14], [8.6, 7, 0.22], [12, 5.4, 0.36]] as const;
  // Leaves behind them, bent over by their own weight.
  for (const [x, u, v] of [[-9, -15, -7], [-3, -9, -13], [4, 11, -13], [9, 16, -6]] as const) f.limb([[x, 0, 1], [(x + u) / 2, v * 0.8, 0.8], [u + S(n * 1.7) * 0.5, v * 0.72, 0.3]], WEED, { smooth: true, bias: u < 0 ? 0.4 : 0 });
  reeds.forEach(([x, h, a], i) => {
    const l = h * (1 + k * 0.22),
      a1 = a + (n === 1 ? 0.03 : hot ? S(n * 2.4 + i) * 0.05 : 0),
      q = (r: number, u = 0): Pt => [x + S(a1) * r + C(a1) * u, -C(a1) * r + S(a1) * u];
    f.poly([q(-1, -1.3), q(l - 0.4, -1.3), q(l + 1.6, 1.3), q(-1, 1.3)], REED, { round: 1.3, bias: i % 2 ? -0.2 : 0.4 });
    for (let r = 3.4; r < l - 2; r += 3.6) f.carve([q(r, -1.2), q(r, 1.2)], -1.6);
    f.spot(...q(l - 0.2, 0.3), hot ? PEARL : JADE);
    f.spot(...q(l - 1.4, 0.1), hot ? FIRE : hex('#2e8081'));
    if (hot) f.glow(...q(l, 0), 5, FIRE, 0.36);
  });
  f.limb([[-14, 0.4, 1], [-6, -0.6, 1.4], [4, -0.4, 1.4], [14, 0.4, 1]], WEED, { smooth: true, bias: -0.4 });
  return f;
}

export function singerSheet(): Pixmap {
  const img = new Pixmap(SINGER_WIDTH, SINGER_HEIGHT);
  const put = (row: SingerRow, count: number, paint: (n: number) => Figure): void => {
    const at = SINGER_ART[row];
    for (let n = 0; n < count; n++) {
      const pic = paint(n).finish();
      if (row !== 'skiff') buried(pic, at.oy);
      img.blit(pic, ...singerCell(at, n));
    }
  };
  put('maera', 20, (n) => maeraFrame(n, false));
  put('cracked', 20, (n) => maeraFrame(n, true));
  put('cantor', 13, cantor);
  put('skiff', 25, ferryFrame);
  put('vent', 6, vent);
  return img;
}
/** One picture, for looking at. */
export const paintSinger = (row: SingerRow, n: number): Pixmap =>
  (row === 'maera' || row === 'cracked' ? maeraFrame(n, row === 'cracked') : row === 'cantor' ? cantor(n) : row === 'skiff' ? ferryFrame(n) : vent(n)).finish();
