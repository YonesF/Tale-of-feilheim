/**
 * The four oath keepers of the vigil roads (sculpted anew in T-172). They share a post and nothing else: a stoker with
 * his furnace on his back, a drowned widow under a mourning hat, an astronomer who has not touched the ground in years,
 * and a knight whose crown grew where his head was.
 *
 * One row per keeper, KEEPER_FRAMES columns: standing ×4, walking ×4, the tell ×4, the cast, spent.
 */
import { hex, Pixmap } from '../lib/pixmap.ts';
import { Figure, mat, turn, type Pt } from '../lib/figure.ts';
import { along, p3, rig, step, type Build, type Stance } from './rig.ts';

export const KEEPER_W = 80;
export const KEEPER_H = 72;
export const KEEPER_FEET = 65;
export const KEEPER_FRAMES = 14;

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const canvas = (): Figure => new Figure(KEEPER_W, KEEPER_H, KEEPER_W / 2, KEEPER_FEET - 1);
const WHITE = hex('#ffffff'),
  EMBER = hex('#ff9a3c'),
  COAL = hex('#ffd98a'),
  TIDE = hex('#6ff0dc'),
  FOAM = hex('#dffff6'),
  VIOLET = hex('#b99bff'),
  SUN = hex('#ffe08a');
const h01 = (n: number): number => {
  const v = S(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const star = (f: Figure, x: number, y: number, r: number, c: number): void => {
  for (let i = 1; i <= r; i++) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) f.spot(x + dx, y + dy, i > r * 0.55 ? c : WHITE);
  f.spot(x, y, WHITE);
};

// ── Cinder Sexton ────────────────────────────────────────────────────────────
const SOOT = mat('cloth', '#120b12 #241720 #3d2630 #5d3a3e #86574c');
const APRON = mat('leather', '#1c0f10 #3a1f1a #633825 #915834 #c08a52');
const CAST_IRON = mat('metal', '#0f0b12 #211a24 #3a313c #5d525a #8f8486 #d8cfc6', undefined, '#6e3d2a');
const ASHSKIN = mat('flesh', '#2b1a20 #52353a #7f5a54 #ab8674 #d2b59b');
const HAFT = mat('leather', '#23130f #47291c #6f452b #9b6a42');
const STOKER: Build = { hw: 5.8, spine: 10.6, arm: [6.4, 6.6], leg: [6, 6.2], neck: 3.6 };
interface Stoker extends Stance {
  /** The shovel: a point on its haft, its angle, and how hot the blade is. */
  spade: readonly [number, number, number];
  hot: number;
  bell?: number;
}
function sexton(p: Stoker): Pixmap {
  const f = canvas(),
    j = rig(STOKER, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip;
  // The furnace on his back, its chimney bent by years of doorways.
  const [bx, by] = b(-1.9, 0.62);
  f.limb([[bx - 1, by - 5, 1.7], [bx - 1.6, by - 12, 1.5], [bx - 4, by - 16, 1.7]], CAST_IRON, { smooth: true });
  f.limb([[bx - 5.6, by - 17.6, 1.1], [bx - 2.6, by - 15.4, 1.1]], CAST_IRON, { bias: 1 });
  for (let i = 0; i < 4; i++) f.spot(bx - 5 - i * 1.6 + S(w + i) * 1.2, by - 20 - i * 2.2, i % 2 ? hex('#6b5560') : EMBER);
  f.ball(bx, by + 0.6, 5.8, 6.6, CAST_IRON, { bias: -0.2 });
  for (const q of [-3.4, 3.8]) f.wire([[bx - 5, by + q], [bx, by + q + 1], [bx + 5, by + q]], CAST_IRON, 4);
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 1; c++) if (Math.abs(r) + Math.abs(c) < 4) f.spot(bx - 1 + c, by + 0.6 + r, r % 2 ? hex('#1a0c10') : r === 0 ? COAL : EMBER);
  f.glow(bx - 1, by + 1, 7 + p.hot, EMBER, 0.34);
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    f.limb([p3(h, 2.6), p3(k, 2.2), p3(a, 1.9)], SOOT);
    f.one(() => {
      f.limb([p3(along(k, a, 0.3), 2.3), p3(a, 2)], APRON, { bias: -0.6 });
      f.limb([p3(turn([a[0] - 0.4, a[1] + 1], t, a), 1.6), p3(turn([a[0] + 4, a[1] + 1.3], t, a), 1.3)], APRON, { bias: -0.6 });
    });
    f.wire([along(k, a, 0.34), [along(k, a, 0.34)[0] + 2, along(k, a, 0.34)[1]]], CAST_IRON, 3);
  };
  f.shade = -1;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  f.limb([p3(j.shF, 2.5), p3(j.elF, 2.2), p3(along(j.elF, j.haF, 0.8), 2)], SOOT);
  f.ball(j.haF[0], j.haF[1], 1.6, 1.5, ASHSKIN);
  f.shade = 0;
  // The bell in the off hand.
  const [cx, cy] = [j.haF[0] + 0.6, j.haF[1] + 1];
  const t = p.bell ?? 0;
  const o = (x: number, y: number): Pt => turn([cx + x, cy + y], t, [cx, cy]);
  f.limb([p3(o(0, 0), 0.7), p3(o(0, 2), 0.7)], HAFT);
  f.poly([o(-1.2, 2), o(1.2, 2), o(2.2, 5.6), o(3.6, 7.6), o(-3.6, 7.6), o(-2.2, 5.6)], mat('metal', '#2a1614 #5a3420 #946030 #cf9a48 #f8dc90'), { round: 2 });
  f.spot(...o(0.4, 8.4), COAL);
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  // Coat skirts and a scorched apron.
  const hem = Math.min(-1.6, hy + 8);
  f.cloth([b(-1, 0.3), [hx - 6.4 - fl * 5, hem - 1]], [b(0.1, 0.3), [hx - 0.6 - fl * 3, hem]], SOOT, { folds: 2, phase: w * 0.5, torn: 0.6, seed: 3, deep: 0.9 });
  f.cloth([b(-0.2, 0.5), [hx - 1.4 - fl * 2, hem - 0.6]], [b(1, 0.5), [hx + 5.6 - fl * 2, hem - 0.6]], APRON, { folds: 1, phase: w * 0.4, torn: 0.3, seed: 9, bias: 0.2 });
  for (let i = 0; i < 5; i++) f.spot(hx - 1 + h01(i + 3) * 6, hy + 1 + h01(i + 20) * 5, i % 2 ? hex('#1c0f10') : EMBER, true);
  // Barrel chest, harness, keys.
  f.poly([b(-1, 1), b(0.8, 1.04), b(1.12, 0.6), b(0.8, 0.1), b(-0.9, 0.1), b(-1.1, 0.6)], SOOT, { round: 4 });
  f.poly([b(0, 0.78), b(0.9, 0.78), b(1, 0.12), b(-0.1, 0.12)], APRON, { round: 1.6 });
  f.limb([p3(b(-0.8, 1), 0.8), p3(b(0.1, 0.6), 0.8), p3(b(0.9, 0.14), 0.8)], CAST_IRON, { bias: 0.2 });
  f.wire([b(-1, 0.16), b(1, 0.12)], CAST_IRON, 3);
  f.stamp(['4.4', '323', '4.3'], Math.round(b(-0.4, 0)[0]) - 1, Math.round(b(-0.4, 0)[1]), { 2: [CAST_IRON, 2], 3: [CAST_IRON, 4], 4: [CAST_IRON, 5] });
  // The head: a stoker's hood of iron, a grate where a mouth would be.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  f.cloth([b(-0.9, 1.1), b(-1.2, 0.76)], [b(0.8, 1.2), b(1.1, 0.8)], SOOT, { folds: 1.6, phase: 1, bias: 0.8, torn: 0.3, seed: 2 });
  f.ball(x, y, 4.8, 5, CAST_IRON, { bias: 0.1 });
  f.limb([[x - 4.6, y - 2.4, 1], [x, y - 4.8, 1.3], [x + 4.6, y - 2.6, 1]], CAST_IRON, { smooth: true, bias: 1 });
  f.limb([[x - 1, y - 5, 1.1], [x - 2, y - 7.6, 0.9]], CAST_IRON, { bias: 0.4 });
  f.stamp(['kkkkk', 'keKeK', 'kkkkk', '.k.k.', 'eKeKe', '.k.k.'], x - 0, y - 2, { k: hex('#120a0e'), e: p.hot > 1 ? COAL : EMBER, K: p.hot > 1 ? WHITE : COAL });
  f.glow(x + 2, y + 1, 5, EMBER, 0.32);
  // The shovel, its blade full of someone's name.
  const [sx, sy, a] = p.spade;
  const q = (u: number, v: number): Pt => turn([sx + u, sy + v], a, [sx, sy]);
  f.limb([p3(q(-9, 0), 0.8), p3(q(14, 0), 0.9)], HAFT);
  f.limb([p3(q(-9.6, -1.8), 0.8), p3(q(-9.6, 1.8), 0.8)], CAST_IRON);
  f.poly([q(13, -1.4), q(15, -4), q(20, -3.6), q(23, 0), q(20, 3.6), q(15, 4), q(13, 1.4)], CAST_IRON, { round: 1.6, bias: 0.4 });
  const hotBlade = p.hot > 1 ? [q(16, -2), q(19, -2), q(21, 0), q(19, 2), q(16, 2), q(18, 0), q(17, 0)] : [q(18, -1), q(19, 1), q(17, 1)];
  for (const h of hotBlade) f.spot(...h, p.hot > 1 ? COAL : EMBER);
  f.glow(...q(18, 0), p.hot > 1 ? 9 : 5, EMBER, p.hot > 1 ? 0.42 : 0.24);
  if (p.hot > 1) for (let i = 0; i < 5; i++) f.spot(q(18, 0)[0] - 3 + i * 1.6, q(18, 0)[1] - 5 - h01(i + w) * 5, i % 2 ? COAL : EMBER);
  f.limb([p3(j.shN, 3), p3(j.elN, 2.6), p3(along(j.elN, j.haN, 0.8), 2.4)], SOOT, { bias: 0.3 });
  f.wire([along(j.elN, j.haN, 0.6), [along(j.elN, j.haN, 0.6)[0] + 1, along(j.elN, j.haN, 0.6)[1] + 2.6]], CAST_IRON, 4);
  f.ball(j.haN[0], j.haN[1], 1.9, 1.8, ASHSKIN, { bias: 0.4 });
  f.ball(j.shN[0] - 0.4, j.shN[1] - 0.4, 3.4, 3, CAST_IRON, { bias: 0.2 });
  f.wire([[j.shN[0] - 3, j.shN[1] + 1], [j.shN[0] + 2.4, j.shN[1] + 1.4]], CAST_IRON, 1);
  return f.finish();
}
function sextons(): Pixmap[] {
  const base: Stoker = { hip: [-1, -11.8], lean: 0.24, nod: [1.4, 0.8], near: [-4.6, 0, 0], far: [3.4, 0, 0], handN: [4.6, -14], handF: [11, -17], spade: [4.6, -14, 0.6], hot: 1 };
  return [
    ...Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return sexton({ ...base, hip: [-1, -11.8 + s * 0.4], nod: [1.4, 0.8 + s * 0.4], handF: [11, -17 + s * 0.3], bell: s * 0.1, wave: (i / 4) * TAU });
    }),
    ...Array.from({ length: 4 }, (_, i) => {
      const u = i / 4,
        k = C(u * TAU * 2);
      return sexton({ ...base, hip: [-0.6, -11.4 + k * 0.6], lean: 0.32, near: step(u, 4.6, 3), far: step(u + 0.5, 4.6, 3), handN: [5, -14 + k * 0.6], spade: [5, -14 + k * 0.6, 0.46], bell: S(u * TAU) * 0.34, wave: u * TAU, flow: 0.5 });
    }),
    ...Array.from({ length: 4 }, (_, i) => {
      const u = i / 3;
      return sexton({ ...base, hip: [-2 - u, -11.6 - u * 0.4], lean: 0.1 - u * 0.3, nod: [1, 0.4 - u * 0.6], near: [-6, 0, 0], far: [4, 0, 0], handN: [-2 - u * 4, -19 - u * 6], bendN: -1, handF: [12, -20 - u * 3], spade: [-2 - u * 4, -19 - u * 6, 0.1 - u * 1.6], bell: S(i * 2.2) * 0.5, hot: 1 + u, wave: i, flow: 0 });
    }),
    sexton({ ...base, hip: [1.6, -10], lean: 0.56, nod: [2, 1.4], near: [-6.6, 0, 0.3], far: [6.4, 0, 0], handN: [12, -10], handF: [-1, -14], spade: [10, -10.6, 0.3], bell: -0.4, hot: 2, wave: 3, flow: 0.8 }),
    sexton({ ...base, hip: [-1, -7.4], lean: 0.5, nod: [2, 2], near: [-7, 0, 1], far: [4.6, 0, 0], handN: [4.4, -7.4], handF: [9, -7], spade: [4.4, -7.4, 0.24], bell: 0.1, hot: 0.5, wave: 1 }),
  ];
}

// ── Brine Widow ──────────────────────────────────────────────────────────────
const WEEDS = mat('cloth', '#06141c #0c2630 #154149 #266468 #4a9490 #92cfc2');
const HAIR = mat('cloth', '#040a12 #0a1a26 #15333e #2a5560');
const VEIL = mat('cloth', '#0c2a34 #1d4a52 #3c7a7c #74b3ab #b4e2d4');
const CORAL = mat('bone', '#3a1a2e #7a3444 #bd6458 #ee9f7c #ffdcb8');
const DROWNED = mat('flesh', '#1c3a42 #44706f #82b3a6 #c0e2cc #f2fdf0');
const PEWTER = mat('metal', '#0a1a24 #1c3844 #3b6570 #74a2a4 #b9ded6 #f4fffa', undefined, '#2f5a58');
const WIDOW: Build = { hw: 3.9, spine: 11, arm: [7, 7.4], leg: [5, 5], neck: 5 };
interface Widow extends Stance {
  /** The ferry pole: the hand's place on it is the near hand; its angle. */
  pole: number;
  lamp: number;
  wide?: number;
}
function mourner(p: Widow): Pixmap {
  const f = canvas(),
    j = rig(WIDOW, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    wd = p.wide ?? 0,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  // The long veil behind, heavy with water.
  f.cloth([[x - 5, y - 4], [x - 7 - fl * 5, y + 9], [hx - 10 - fl * 12, hy + 7 + S(w) * 0.8]], [[x, y - 4], [x - 1 - fl * 3, y + 10], [hx - 2 - fl * 8, hy + 9 + S(w) * 0.8]], VEIL, { folds: 2, phase: w * 0.5, torn: 0.6, seed: 2, bias: -1.2, deep: 0.8 });
  f.shade = -1;
  f.limb([p3(j.shF, 1.9), p3(j.elF, 1.6)], WEEDS);
  f.limb([p3(j.elF, 1.5), p3(j.haF, 1.1)], DROWNED);
  f.shade = 0;
  const fingers = (h: Pt, d: number): void => {
    f.ball(h[0], h[1], 1.4, 1.3, DROWNED, { bias: 0.4 });
    for (const q of [-0.5, 0, 0.5]) f.limb([p3(h, 0.7), [h[0] + C(d + q) * 3.8, h[1] + S(d + q) * 3.8, 0.35]], DROWNED);
  };
  fingers(j.haF, p.lamp > 1 ? -1.2 : 0.9);
  // The dress: a bell of black water. Its hem never stops arriving.
  f.cloth([b(-0.7, 0.2), [hx - 5 - wd - fl * 3, hy + 5], [hx - 11 - wd * 2 - fl * 8, 0.4]], [b(0.8, 0.2), [hx + 5 + wd - fl * 2, hy + 5], [hx + 9.6 + wd * 2 - fl * 5, 0.4]], WEEDS, { folds: 4, phase: w * 0.5, seed: 4, deep: 1 });
  for (let i = -24; i < 24; i++) {
    const h = 1.6 + S(i * 0.7 + w) * 1 + S(i * 0.31 - w) * 0.8;
    for (let r = 0; r < h; r++) if (f.has(hx + i, -1 - r) || f.has(hx + i, -3)) f.spot(hx + i, -r, r > h - 1 ? FOAM : r > h - 2 ? TIDE : hex('#2b8a86'), true);
  }
  for (const [px, py, r] of [[-6, 4, 1.4], [-4.4, 6, 1.1], [3.8, 5.4, 1.3], [5.4, 7.6, 1.1]] as const) {
    f.ball(hx + px - fl * 5, hy + py, r, r * 0.9, CORAL);
    f.spot(hx + px - fl * 5, hy + py, hex('#3a1a2e'));
  }
  // Bodice, laced too tight, and ribs of a wreck for stays.
  f.poly([b(-0.9, 0.96), b(0.8, 1), b(0.96, 0.66), b(0.6, 0.1), b(-0.6, 0.1), b(-1, 0.62)], WEEDS, { round: 2.4, bias: 0.3 });
  for (const q of [0.78, 0.56, 0.34]) f.wire([b(-0.1, q + 0.06), b(0.8, q)], PEWTER, 3);
  f.wire([b(-0.64, 0.14), b(0.66, 0.1)], PEWTER, 4);
  f.dot(...b(0.3, 0.9), CORAL, 3);
  // Neck and a face the sea has kept: closed, pale, patient.
  f.limb([p3(b(0.06, 1), 1.4), [x, y + 3, 1.3]], DROWNED, { bias: -1 });
  f.stamp(['.33444.', '3344444', '34kk4kk', '34kE4kE', '3344344', '.334434', '.23kk3.', '..2333.', '...22..'], x - 1, y - 3, { 1: [DROWNED, 0], 2: [DROWNED, 1], 3: [DROWNED, 2], 4: [DROWNED, 3], k: hex('#0b2028'), E: p.lamp > 1 ? FOAM : TIDE });
  // Wet hair in ropes.
  for (let i = 0; i < 3; i++) f.limb([[x - 2.4 - i, y - 2, 1.3], [x - 4 - i * 1.2 - fl * 2, y + 6, 1.2], [x - 3.6 - i * 1.8 - fl * 5 + S(w + i) * 0.8, y + 13 + i, 0.4]], HAIR, { smooth: true, bias: i % 2 ? 0.6 : 0 });
  // The hat: a brim like a shut lid, hung with net, and a reef on it.
  f.limb([[x - 10.6, y - 2.2, 0.8], [x - 5, y - 4.4, 1.7], [x + 1, y - 5, 1.8], [x + 6, y - 4.2, 1.5], [x + 10.4, y - 2.4, 0.7]], WEEDS, { smooth: true, bias: 0.8 });
  f.ball(x - 0.4, y - 6.4, 4.6, 3, WEEDS, { bias: 0.2 });
  f.wire([[x - 4.6, y - 5.6], [x, y - 6], [x + 4.4, y - 5.6]], PEWTER, 4);
  for (const [ox, a, l, r] of [[-4.4, -2.75, 6.4, 1], [-3, -2.2, 8.6, 1.1], [1.6, -0.95, 8.2, 1.1], [3, -0.42, 6, 0.9]] as const) {
    const o: Pt = [x + ox, y - 7],
      t: Pt = [o[0] + C(a) * l, o[1] + S(a) * l],
      m = along(o, t, 0.5);
    f.limb([p3(o, r), p3(m, r * 0.8), p3(t, 0.45)], CORAL);
    f.limb([p3(m, 0.7), [m[0] + (ox < 0 ? -0.6 : 0.6), m[1] - 3.4, 0.4]], CORAL);
    f.limb([p3(along(o, t, 0.76), 0.5), [t[0] + (ox < 0 ? 0.8 : -0.8), t[1] - 2.2, 0.35]], CORAL);
  }
  f.ball(x - 3.6, y - 7.6, 1.5, 1.2, CORAL, { bias: 0.4 });
  for (let c = 7; c <= 9; c += 2) for (let r = 0; r < 5 - (c - 7); r += 2) f.dot(x + c, y - 1 + r, VEIL, 4);
  // The ferry pole, with the drowned lamp on its hook.
  const q = (u: number, v: number): Pt => turn([j.haN[0] + u, j.haN[1] + v], p.pole, j.haN);
  f.limb([p3(q(-14, 0), 0.7), p3(q(19, 0), 0.8)], PEWTER, { bias: -0.6 });
  f.limb([p3(q(18, 0), 0.8), p3(q(22, 1.6), 0.8), p3(q(22, 5), 0.7), p3(q(19.6, 6), 0.5)], PEWTER, { smooth: true });
  const [lx, ly] = q(21, 5.4);
  f.wire([[lx, ly], [lx, ly + 2]], PEWTER, 3);
  f.poly([[lx - 2, ly + 2], [lx + 2, ly + 2], [lx + 2.8, ly + 7], [lx - 2.8, ly + 7]], PEWTER, { round: 1.2 });
  for (let r = 0; r < 3; r++) for (let c = -1; c <= 1; c++) f.spot(lx + c, ly + 3.6 + r, r === 1 || p.lamp > 1 ? FOAM : TIDE);
  f.glow(lx, ly + 4.6, p.lamp > 1 ? 11 : 7, TIDE, p.lamp > 1 ? 0.45 : 0.3);
  // Near arm with a rag of sleeve, dripping.
  f.limb([p3(j.shN, 2.2), p3(j.elN, 1.9)], WEEDS, { bias: 0.5 });
  f.cloth([along(j.shN, j.elN, 0.5), [along(j.shN, j.elN, 0.7)[0] - 1 - fl * 3, j.elN[1] + 7]], [along(j.elN, j.haN, 0.4), [along(j.elN, j.haN, 0.2)[0] - fl * 3, j.elN[1] + 9]], VEIL, { folds: 1.2, phase: w * 0.5, torn: 0.7, seed: 6, bias: -0.4 });
  f.limb([p3(along(j.elN, j.haN, 0.2), 1.5), p3(j.haN, 1.2)], DROWNED);
  f.ball(j.haN[0], j.haN[1], 1.5, 1.4, DROWNED, { bias: 0.5 });
  for (let i = 0; i < 3; i++) f.spot(j.elN[0] - 1 + i * 2, j.elN[1] + 10 + ((w * 2 + i * 3) % 6), TIDE);
  return f.finish();
}
function mourners(): Pixmap[] {
  const base: Widow = { hip: [-1, -14], lean: 0.04, nod: [0.6, 0.6], near: [0, 0, 0], far: [0, 0, 0], handN: [7, -18], handF: [6, -12], pole: -1.5, lamp: 1 };
  return [
    ...Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return mourner({ ...base, hip: [-1, -14 + s * 0.5], handN: [7, -18 + s * 0.5], pole: -1.5 + s * 0.02, wave: (i / 4) * TAU });
    }),
    ...Array.from({ length: 4 }, (_, i) => mourner({ ...base, hip: [0, -13.8 + S((i / 4) * TAU) * 0.6], lean: 0.18, nod: [1.2, 0.8], handN: [8, -18], pole: -1.36 + S((i / 4) * TAU) * 0.05, wave: (i / 4) * TAU, flow: 0.7 })),
    ...Array.from({ length: 4 }, (_, i) => {
      const u = i / 3;
      return mourner({ ...base, hip: [-1, -14 - u * 1.4], lean: -0.04 - u * 0.1, nod: [0.4, -u * 1.2], handN: [6 - u * 9, -20 - u * 10], bendN: u > 0.4 ? -1 : 1, handF: [9 + u * 3, -18 - u * 12], pole: -1.5 - u * 0.2, lamp: 1 + u, wave: i * 1.2, wide: u * 1.6, flow: 0 });
    }),
    mourner({ ...base, hip: [0, -13.4], lean: 0.22, nod: [1.2, 0.8], handN: [12, -17], handF: [12, -22], pole: -0.9, lamp: 2, wave: 4, wide: 2.4, flow: 0.4 }),
    mourner({ ...base, hip: [-1.4, -11], lean: 0.34, nod: [2, 2.6], handN: [7, -15], handF: [8, -12], pole: -1.64, lamp: 0.5, wave: 2, wide: 1.4 }),
  ];
}

// ── Blind Astronomer ─────────────────────────────────────────────────────────
const SCHOLAR = mat('cloth', '#110d2c #231a4e #3e2f7c #6450ab #9583d4 #cfc4f4');
const UNDER = mat('cloth', '#1a1020 #38223a #63405a #96687a #c99e9c');
const PARCH = mat('flesh', '#3a2a44 #6b5168 #a18590 #d3bcb6 #f6ead8');
const BRASS = mat('metal', '#22131c #51302a #8e5d33 #cc9446 #f4cf76 #fff8d0');
const WISP = mat('cloth', '#6c6590 #a8a3c4 #dcd8ea #ffffff');
const SEATED: Build = { hw: 4.2, spine: 10.6, arm: [6.4, 6.6], leg: [6, 6], neck: 4.6 };
interface Seer extends Stance {
  orbit: number;
  open: number;
  /** How far the planets have come out. */
  far2?: number;
}
function augur(p: Seer): Pixmap {
  const f = canvas(),
    j = rig(SEATED, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  // Three planets on tilted rings; the ones behind go first.
  const R = 14 + (p.far2 ?? 0) * 3;
  const cx = hx + 0.6,
    cy = hy - 6;
  const body = (i: number): { x: number; y: number; z: number } => {
    const a = p.orbit + (i * TAU) / 3,
      tilt = -0.28;
    const u = C(a) * R,
      v = S(a) * 5;
    return { x: cx + u * C(tilt) - v * S(tilt), y: cy + u * S(tilt) + v * C(tilt), z: S(a) };
  };
  const planet = (i: number): void => {
    const q = body(i);
    const m = [BRASS, mat('metal', '#14284e #2a5a90 #56a0cc #a8e6f4 #ffffff'), mat('metal', '#46142e #8c2e50 #d2607a #ffa8a8 #fff0e0')][i]!;
    f.ball(q.x, q.y, 3 - i * 0.4, 3 - i * 0.4, m, { bias: 0.4 });
    if (i === 1) f.wire([[q.x - 4, q.y + 1], [q.x + 4, q.y - 1]], BRASS, 4);
    f.glow(q.x, q.y, 5, [SUN, hex('#8fe4ff'), hex('#ff9ab0')][i]!, 0.24);
  };
  // One ring, a clean hoop of brass wire: behind him dull, in front of him bright.
  const track = (front: boolean): void => {
    const pts: Pt[] = [];
    for (let n = 0; n <= 30; n++) {
      const a = (n / 30) * Math.PI + (front ? 0 : Math.PI),
        u = C(a) * R,
        v = S(a) * 5;
      pts.push([cx + u * C(-0.28) - v * S(-0.28), cy + u * S(-0.28) + v * C(-0.28)]);
    }
    f.wire(pts, BRASS, front ? 4 : 2);
  };
  track(false);
  for (let i = 0; i < 3; i++) if (body(i).z <= 0) planet(i);
  // Robe tails that hang from a man who no longer sits on anything.
  f.cloth([b(-0.9, 0.1), [hx - 7 - fl * 5, hy + 6], [hx - 6 - fl * 12 + S(w) * 0.8, -1]], [b(0.6, 0.1), [hx + 2 - fl * 3, hy + 6], [hx + 1.4 - fl * 8 + S(w) * 0.8, -3]], SCHOLAR, { folds: 2.6, phase: w * 0.5, torn: 0.7, seed: 5, bias: -0.9, deep: 1 });
  f.shade = -0.9;
  f.limb([p3(j.shF, 2.2), p3(j.elF, 2), p3(along(j.elF, j.haF, 0.8), 2.4)], SCHOLAR);
  f.shade = 0;
  f.cloth([along(j.elF, j.haF, 0.2), [along(j.elF, j.haF, 0.3)[0] - fl * 3, along(j.elF, j.haF, 0.3)[1] + 6]], [along(j.elF, j.haF, 0.9), [along(j.elF, j.haF, 0.9)[0] - fl * 3, along(j.elF, j.haF, 0.9)[1] + 9]], SCHOLAR, { folds: 1, phase: w, torn: 0.4, seed: 2, trim: BRASS, bias: -1 });
  f.ball(j.haF[0], j.haF[1], 1.3, 1.3, PARCH, { bias: 0.2 });
  // Folded legs under cloth, one bare foot.
  f.limb([[hx - 4, hy + 0.6, 3.2], [hx + 2, hy + 3, 3.1], [hx + 7.4, hy + 1.4, 2.8]], SCHOLAR, { smooth: true, bias: -0.2 });
  f.limb([[hx + 6.6, hy + 2, 3], [hx + 1, hy + 4.4, 2.6], [hx - 4.4, hy + 4.4, 2]], SCHOLAR, { smooth: true, bias: 0.4 });
  f.limb([[hx - 5, hy + 4.8, 1.3], [hx - 7.8, hy + 5.4, 0.9]], PARCH);
  f.cloth([[hx - 3, hy + 3], [hx - 2, hy + 9], [hx - 1 - fl * 6 + S(w + 1) * 0.7, -5]], [[hx + 6, hy + 3], [hx + 5, hy + 8], [hx + 3 - fl * 6 + S(w + 1) * 0.7, -6]], UNDER, { folds: 1.4, phase: w * 0.5 + 1, torn: 0.6, seed: 8, trim: BRASS });
  // Torso, a stole of star tables, prayer beads.
  f.poly([b(-1, 0.98), b(0.9, 1), b(1.1, 0.6), b(0.9, 0), b(-0.9, 0), b(-1.1, 0.6)], SCHOLAR, { round: 3.4 });
  f.poly([b(0.06, 1), b(0.66, 1), b(0.8, 0), b(0.2, 0)], UNDER, { round: 1.2, bias: 0.4 });
  for (const q of [0.84, 0.6, 0.36, 0.14]) f.dot(...b(0.46, q), BRASS, 5);
  f.wire([b(0, 1), b(0.14, 0)], BRASS, 3);
  f.wire([b(0.7, 1), b(0.86, 0)], BRASS, 2);
  // Head: high bald skull, brass band over both eyes, a beard like a comet.
  f.limb([p3(b(0.06, 0.96), 1.7), [x, y + 3, 1.6]], PARCH, { bias: -0.8 });
  f.cloth([b(-0.7, 1.12), b(-1.16, 0.84)], [b(0.8, 1.16), b(1.16, 0.84)], UNDER, { folds: 1.2, bias: 0.6, trim: BRASS });
  f.limb([[x + 2, y + 3.4, 2.1], [x + 2.6 - fl, y + 8, 1.7], [x + 1.2 - fl * 3 + S(w) * 0.5, y + 13.4, 0.5]], WISP, { smooth: true });
  f.ball(x, y - 1.2, 4.2, 4.8, PARCH, { bias: 0.2 });
  f.limb([[x + 3, y + 0.8, 1.1], [x + 4.6, y + 1.6, 0.7]], PARCH, { bias: 0.4 });
  f.limb([[x - 2.6, y + 1.4, 1.2], [x - 4.4, y + 4, 0.8]], WISP);
  f.limb([[x - 4.2, y - 1.4, 1.7], [x + 4.2, y - 1.4, 1.9]], BRASS, { bias: -0.2 });
  const E = p.open > 1 ? WHITE : VIOLET;
  for (const e of [0, 3]) {
    f.spot(x + e, y - 1.4, E);
    for (const [c, d] of [[1, 0], [-1, 0], [0, -1], [0, 1]] as const) f.dot(x + e + c, y - 1.4 + d, BRASS, 0);
  }
  f.glow(x + 2, y - 2, p.open > 1 ? 7 : 4, VIOLET, 0.24);
  // Near arm.
  f.limb([p3(j.shN, 2.6), p3(j.elN, 2.4), p3(along(j.elN, j.haN, 0.84), 2.8)], SCHOLAR, { bias: 0.4 });
  const e = along(j.elN, j.haN, 0.86);
  f.cloth([along(j.elN, j.haN, 0.1), [along(j.elN, j.haN, 0.2)[0] - fl * 3, along(j.elN, j.haN, 0.2)[1] + 7]], [[e[0], e[1] + 1], [e[0] - fl * 3, e[1] + 10]], SCHOLAR, { folds: 1.2, phase: w, torn: 0.4, seed: 4, trim: BRASS, bias: 0.2 });
  f.ball(j.haN[0], j.haN[1], 1.4, 1.4, PARCH, { bias: 0.6 });
  for (const d of [-0.6, 0]) f.limb([p3(j.haN, 0.6), [j.haN[0] + C(d - 0.4) * 3, j.haN[1] + S(d - 0.4) * 3, 0.4]], PARCH);
  if (p.open > 1) for (const h of [j.haN, j.haF]) star(f, Math.round(h[0] + 1), Math.round(h[1] - 4), 3, VIOLET);
  track(true);
  for (let i = 0; i < 3; i++) if (body(i).z > 0) planet(i);
  return f.finish();
}
function augurs(): Pixmap[] {
  const base: Seer = { hip: [-1, -14], lean: 0.06, nod: [0.4, 0.4], near: [0, -4, 0], far: [0, -4, 0], handN: [7, -15], handF: [9, -18], orbit: 0.4, open: 1 };
  return [
    ...Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return augur({ ...base, hip: [-1, -14 + s], handN: [7, -15 + s * 1.4], handF: [9, -18 + s * 0.8], orbit: 0.4 + (i / 4) * (TAU / 3), wave: (i / 4) * TAU });
    }),
    ...Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return augur({ ...base, hip: [0, -14 + s], lean: 0.22, nod: [1, 0.6], handN: [6, -14 + s], handF: [9, -17 + s], orbit: 0.4 + (i / 4) * (TAU / 3), wave: (i / 4) * TAU, flow: 0.7 });
    }),
    ...Array.from({ length: 4 }, (_, i) => {
      const u = i / 3;
      return augur({ ...base, hip: [-1, -14.6 - u * 1.6], lean: -0.06 * u, nod: [0.2, -u * 1.2], handN: [4 - u * 13, -20 - u * 9], bendN: u > 0.3 ? -1 : 1, handF: [10 + u, -21 - u * 9], orbit: 1 + i * 0.9, open: 1 + u, far2: u, wave: i, flow: 0 });
    }),
    augur({ ...base, hip: [-1, -14], lean: 0.2, nod: [1.2, 1], handN: [11, -13], handF: [12, -16], orbit: 4.6, open: 2, far2: 1.4, wave: 4, flow: 0.4 }),
    augur({ ...base, hip: [-1.4, -9.6], lean: 0.34, nod: [2, 2.4], handN: [6, -7], handF: [8, -8], orbit: 5.6, open: 0.5, far2: -1.4, wave: 1 }),
  ];
}

// ── Gilded Apostate ──────────────────────────────────────────────────────────
const GILT = mat('metal', '#2a1418 #61342a #a56a35 #dfa64a #fbdc86 #fffbe0');
const TARNISH = mat('metal', '#1a1220 #37283a #5f4a52 #92776c #c9ae8e #f2e4c4', undefined, '#4f6a58');
const BLOODCAPE = mat('cloth', '#1c0914 #3d1020 #6e1c2c #a5343a #d8675a');
const MAIL = mat('metal', '#130f1c #2a2434 #4a4254 #766c7a #aaa0a6');
const MARSHAL: Build = { hw: 5.6, spine: 12.4, arm: [6.8, 7.2], leg: [7.4, 7.6], neck: 5.6 };
interface Marshal extends Stance {
  /** The greatsword's angle in the near hand. */
  blade: number;
  sun: number;
}
function herald(p: Marshal): Pixmap {
  const f = canvas(),
    j = rig(MARSHAL, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip;
  // The cape, burnt through in the shape of rays.
  f.cloth([b(-0.9, 1.02), b(-1.7 - fl * 0.7, 0.3), [hx - 11 - fl * 13, Math.min(-1, hy + 12 - fl * 5)]], [b(0.3, 1.02), b(-0.3 - fl * 0.4, 0.3), [hx - 1 - fl * 9, Math.min(-1, hy + 13 - fl * 5)]], BLOODCAPE, { folds: 3, phase: w * 0.5, torn: 0.8, seed: 7, deep: 1, bias: -0.2 });
  const plate = (a: Pt, c: Pt, r0: number, r1: number, bias = 0): void => {
    f.limb([p3(a, r0 * 0.8), p3(c, r1 * 0.8)], MAIL);
    f.limb([p3(along(a, c, 0.16), r0), p3(along(a, c, 0.88), r1)], GILT, { bias });
  };
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    plate(h, k, 2.8, 2.4, -0.3);
    plate(k, a, 2.4, 2);
    f.poly([[k[0] - 1.8, k[1] - 1.4], [k[0] + 1, k[1] - 2.6], [k[0] + 3.8, k[1] - 0.4], [k[0] + 1, k[1] + 2.4], [k[0] - 1.6, k[1] + 1.6]], GILT, { round: 1.4, bias: 0.8 });
    f.poly([turn([a[0] - 2.4, a[1] + 2.4], t, a), turn([a[0] - 1.8, a[1] - 0.8], t, a), turn([a[0] + 1.8, a[1] - 0.4], t, a), turn([a[0] + 6.4, a[1] + 1.8], t, a), turn([a[0] + 6.4, a[1] + 2.4], t, a)], GILT, { round: 1.4 });
  };
  f.shade = -1.1;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  plate(j.shF, j.elF, 2.4, 2.1);
  plate(j.elF, j.haF, 2.2, 1.9);
  f.ball(j.haF[0], j.haF[1], 1.8, 1.7, TARNISH);
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  // Tassets and a torn surcoat with the old king's sun picked out of it.
  f.cloth([b(-0.2, 0.24), [hx - 0.6 - fl * 3, hy + 9]], [b(0.74, 0.24), [hx + 4.4 - fl * 3, hy + 9]], BLOODCAPE, { folds: 1.4, phase: w * 0.4, torn: 0.6, seed: 3, trim: GILT });
  for (const [x0, x1, t] of [[-1.04, -0.34, 0.3], [0.56, 1.1, -0.8]] as const) {
    f.poly([b(x0, 0.24), b(x1, 0.24), b(x1 + 0.04, -0.24), b((x0 + x1) / 2, -0.44), b(x0 - 0.06, -0.24)], GILT, { round: 1.4, bias: t });
    f.wire([b(x0, 0), b(x1, 0)], GILT, 1);
  }
  f.poly([b(-0.96, 1), b(0.9, 1.02), b(1.16, 0.66), b(0.7, 0.2), b(-0.72, 0.2), b(-1.08, 0.66)], GILT, { round: 3.4, n: [0.06, -0.06] });
  f.carve([b(0.16, 0.98), b(0.24, 0.24)], 1);
  f.carve([b(-0.86, 0.44), b(0.1, 0.36), b(0.8, 0.46)], -1.8);
  f.carve([b(-0.7, 0.8), b(0, 0.6)], -1.2);
  f.wire([b(-0.76, 0.2), b(0.78, 0.2)], TARNISH, 1);
  // A gorget, and above it no head: a crown of points standing round a small bad sun.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  f.poly([b(-0.56, 1.16), b(0.76, 1.18), b(0.94, 0.92), b(-0.76, 0.92)], GILT, { round: 1.6, bias: 0.5 });
  const spike = (a: number, l: number, r: number, bias: number): void => f.limb([[x + C(a) * 4.4, y + S(a) * 4.4, r], [x + C(a) * l, y + S(a) * l, 0.35]], GILT, { bias });
  for (const [a, l] of [[-2.9, 9], [-2.45, 11.6], [-2, 10], [-1.57, 14], [-1.14, 10], [-0.7, 11.6], [-0.24, 9]] as const) spike(a, l, 1.5, a < -1.57 ? 0.6 : -0.4);
  f.ball(x, y, 5, 5, GILT, { bias: -0.4 });
  const hot = p.sun > 1;
  f.ball(x + 1, y, 3.6, 3.8, mat('flat', ['#2a0d12']));
  f.ball(x + 1, y, 2.6, 2.8, mat('flat', [hot ? '#ffe08a' : '#e8742e']));
  f.ball(x + 1, y, 1.5, 1.6, mat('flat', [hot ? '#ffffff' : '#ffd070']));
  // Its corona is what looks at you: a slit burnt darker.
  f.spot(x + 1, y - 1, hex(hot ? '#e8742e' : '#8a2a1c'));
  f.spot(x + 1, y, hex(hot ? '#e8742e' : '#5a1416'));
  f.spot(x + 1, y + 1, hex(hot ? '#e8742e' : '#8a2a1c'));
  f.limb([[x - 4.6, y + 3.4, 1], [x, y + 5, 1.3], [x + 4.8, y + 3.2, 1]], GILT, { smooth: true, bias: 0.8 });
  f.glow(x + 1, y, hot ? 13 : 8, hot ? SUN : EMBER, 0.36);
  if (hot) star(f, x + 1, y, 6, SUN);
  // The greatsword: a processional cross that was sharpened.
  const q = (u: number, v: number): Pt => turn([j.haN[0] + u, j.haN[1] + v], p.blade, j.haN);
  f.limb([p3(q(-6.4, 0), 0.8), p3(q(3, 0), 0.9)], BLOODCAPE, { bias: 0.6 });
  f.ball(...q(-7.4, 0), 1.5, 1.5, GILT);
  f.poly([q(4, -2), q(21, -2.2), q(26.4, 0), q(21, 2.2), q(4, 2)], TARNISH, { round: 1.7, bias: 0.5 });
  f.carve([q(5, 0), q(20, 0)], -1.6);
  f.wire([q(5, -1.8), q(21, -2)], TARNISH, 5);
  f.limb([p3(q(3.6, -5.6), 0.8), p3(q(3.6, 0), 1.3), p3(q(3.6, 5.6), 0.8)], GILT, { bias: 0.4 });
  for (const v of [-6.2, 6.2]) f.ball(...q(3.6, v), 1.2, 1.2, GILT, { bias: 0.6 });
  if (hot) {
    for (let u = 5; u < 26; u += 1) f.spot(...q(u, 0), u % 3 ? SUN : WHITE);
    f.glow(...q(15, 0), 11, SUN, 0.3);
  }
  // Near arm; a pauldron with a sunburst rim.
  plate(j.shN, j.elN, 2.7, 2.4, 0.2);
  plate(j.elN, j.haN, 2.5, 2.1, 0.3);
  f.ball(j.haN[0], j.haN[1], 2, 1.9, TARNISH, { bias: 0.6 });
  for (const a of [-2.7, -2.2, -1.7]) f.limb([[j.shN[0] + C(a) * 2.6, j.shN[1] + S(a) * 2.6, 1.1], [j.shN[0] + C(a) * 7, j.shN[1] + S(a) * 7, 0.35]], GILT, { bias: 0.4 });
  f.ball(j.shN[0] - 0.2, j.shN[1], 3.8, 3.4, GILT, { bias: 0.3 });
  f.carve([[j.shN[0] - 3, j.shN[1] + 1.4], [j.shN[0], j.shN[1] + 2.4], [j.shN[0] + 3, j.shN[1] + 1.2]], -1.8);
  return f.finish();
}
function heralds(): Pixmap[] {
  const base: Marshal = { hip: [-1, -14.4], lean: 0.02, near: [-5, 0, 0], far: [4, 0, 0], handN: [8.6, -21], handF: [9.4, -17], blade: 1.5, sun: 1 };
  return [
    ...Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return herald({ ...base, hip: [-1, -14.4 + s * 0.4], nod: [0, s * 0.4], handN: [9.6, -27 + s * 0.2], handF: [10, -22 + s * 0.2], wave: (i / 4) * TAU });
    }),
    ...Array.from({ length: 4 }, (_, i) => {
      const u = i / 4,
        k = C(u * TAU * 2);
      return herald({ ...base, hip: [-0.4, -14 + k * 0.7], lean: 0.12, near: step(u, 5.4, 3), far: step(u + 0.5, 5.4, 3), handN: [2, -14 + k * 0.6], handF: [7, -17 + k * 0.4], blade: -2.62, wave: u * TAU, flow: 0.5 });
    }),
    ...Array.from({ length: 4 }, (_, i) => {
      const u = i / 3;
      return herald({ ...base, hip: [-1.6 - u, -14 - u * 0.6], lean: -0.04 - u * 0.16, nod: [0.2, -u * 0.8], near: [-6.4, 0, 0], far: [4.6, 0, 0], handN: [4 - u * 8, -22 - u * 9], bendN: -1, handF: [6 - u * 6, -24 - u * 8], blade: -1.3 - u * 0.75, sun: 1 + u, wave: i, flow: 0 });
    }),
    herald({ ...base, hip: [2, -12.6], lean: 0.48, nod: [1.6, 0.6], near: [-8, 0, 0.4], far: [7.4, 0, 0], handN: [13, -14], handF: [11, -17], blade: 0.22, sun: 2, wave: 3, flow: 1 }),
    herald({ ...base, hip: [-1.6, -9], lean: 0.4, nod: [1.4, 1.6], near: [-7, 0, 1], far: [5.6, 0, 0], handN: [8.4, -22], handF: [9, -19], blade: 1.52, sun: 0.5, wave: 1 }),
  ];
}

export function paintKeepers(): Pixmap {
  const sheet = new Pixmap(KEEPER_W * KEEPER_FRAMES, KEEPER_H * 4);
  [sextons(), mourners(), augurs(), heralds()].forEach((frames, row) => {
    if (frames.length !== KEEPER_FRAMES) throw new Error(`keeper ${row}: ${frames.length} frames`);
    frames.forEach((img, i) => sheet.blit(img, i * KEEPER_W, row * KEEPER_H));
  });
  return sheet;
}
