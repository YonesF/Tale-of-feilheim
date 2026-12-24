/**
 * What tells one land of the East Road from the next (T-171): thirteen lands, and for each its own trees, its own stones,
 * and its verge, the ground that lies between the road and the far country with whatever that land leaves lying in it.
 * Keys are the biome letters of src/game/world/wilds.ts. Colours start from the land's own backdrop, so a tree belongs to
 * the sky behind it.
 */
import { bayer, mix, Pixmap, rng, type Color } from '../../lib/pixmap.ts';
import { paletteFor } from '../../../src/game/world/road-backdrop.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { menhir } from './delves.ts';
import { foliage, LEAVES, trunk } from './grove.ts';
import { angel, chain, longBone, mourner, pier, skull } from './ornament.ts';
import { piece, type Prop } from './props.ts';
import { BONE, EMBERGLASS, GOLD, IRON, MOONGLASS, STONE, WOOD } from './ramps.ts';
import { cage, casks, ribs, wheel } from './walls.ts';

type Rand = () => number;
export const LANDS = 'rfsmbcthdgnae';
const col = (n: number): Color => (((n << 8) | 255) >>> 0) as Color;

const BARK: Readonly<Record<string, Ramp>> = {
  r: ramp('10090f 211219 361e26 502f33 6d4642 8d6354 af866e d2b292'),
  f: ramp('09090b 131316 1f1f23 2f2f34 45454a 626166 86858a b4b2b4'),
  s: ramp('0c1220 172136 26344e 3a4a68 566885 7a8ca6 a7b7cb dfe9f2'),
  m: ramp('090d0c 131b18 202b26 303e36 47564a 647362 8a977f b5bfa2'),
  b: ramp('171310 2c251e 463c31 64584a 877a67 aa9d87 cdc2aa eee7d2'),
  c: ramp('070506 100b0c 1b1314 2a1e1e 3e2d2b 583f39 7a594d a07c6a'),
  t: ramp('0c0814 191026 2a1b3d 3f2a58 5a3e76 7a5896 a07cb8 cbaad8'),
  h: ramp('0c0c13 181822 272734 3a3a49 535262 716f7f 9693a0 c2bfc6'),
  d: ramp('06100f 0d1f20 163334 214b4a 336a64 4f8c80 7bb3a0 b7dcc4'),
  g: ramp('0f0709 1f0f12 351a1c 4f2a28 6d3e37 8e584a b27d64 d6aa88'),
  n: ramp('0d0818 1d1230 33204f 4e3576 7052a2 987ccb c4afea f2eaff'),
  a: ramp('1b0f18 34202c 543846 785666 9d7c88 c0a4aa ddcaca f8eeea'),
  e: ramp('050305 0c070b 160d13 23151d 35222b 4d333b 6d4c50 947069'),
};
const LAVA = ramp('2a0a06 5a1808 8f2c0a c44c10 ee7a1e ffab40 ffd880 fff6d0');

/** Forking limbs until the twigs give out; `tip` is told where each ends, `along` of every piece on the way. */
export function bare(c: Carving, bark: Ramp, x0: number, b: number, r: Rand, o: { len: number; R: number; a?: number; spread?: number; deep?: number; fall?: number; tip?: (x: number, y: number, a: number) => void; along?: (x: number, y: number, R: number, deep: number) => void }): void {
  const { spread = 0.8, deep: last = 5, fall = 0 } = o;
  const grow = (x: number, y: number, a: number, len: number, R: number, deep: number) => {
    const bend = (r() - 0.5) * 0.9, n = Math.max(3, Math.round(len / 4));
    for (let i = 0; i < n; i++) {
      const x1 = x + Math.cos(a) * (len / n), y1 = y + Math.sin(a) * (len / n), R1 = R * (1 - 0.34 / n);
      limb(c, bark, x, y, R, x1, y1, R1, 2 + R, { t: deep > 2 ? -0.05 : 0 });
      o.along?.(x, y, R, deep);
      x = x1; y = y1; R = R1; a += bend / n + (r() - 0.5) * 0.16 + (deep > 1 ? fall * 0.03 : 0);
      if (deep > 0 && deep < 4 && r() < 0.22) { let tx = x, ty = y, ta = a + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.5); for (let q = 0; q < 5 + r() * 7; q++) { c.over(tx, ty, bark, 2, 0.02); tx += Math.cos(ta); ty += Math.sin(ta); ta += (r() - 0.5) * 0.4; } }
    }
    if (R < 0.62 || deep > last) { o.tip?.(x, y, a); return; }
    const kids = deep === 0 ? 3 : 2;
    for (let q = 0; q < kids; q++) grow(x, y, a + (q - (kids - 1) / 2) * (spread + r() * 0.35) + (r() - 0.5) * 0.3 - Math.sin(a + Math.PI / 2) * 0.12, len * (0.6 + r() * 0.2), R * (0.62 + r() * 0.12), deep + 1);
  };
  grow(x0, b - 6, o.a ?? -Math.PI / 2, o.len, o.R, 0);
  for (let q = -3; q <= 3; q++) limb(c, bark, x0 + q * 1.3, b - 11 + Math.abs(q), o.R * 0.5, x0 + q * o.R, b + 1, 1, 4 - Math.abs(q) * 0.5);
  for (let y = b - 50; y < b; y++) for (let x = x0 - 20; x < x0 + 20; x++) if (Math.sin((x + Math.sin(y / 7) * 2) * 2.4) > 0.55) c.nudge(x, y, -0.7, -0.05);
}
/** Cracks that hold a light: they wander up from the foot. */
export function cracks(c: Carving, r: Rand, x: number, b: number, tall: number, hot: Ramp, n = 3): void {
  for (let k = 0; k < n; k++) { let X = x + (k - (n - 1) / 2) * 3, y = b - 3; for (let j = 0; j < tall * (0.6 + r() * 0.4); j++) { if (c.at(Math.round(X), Math.round(y)) > 0) { c.put(X, y, hot, 5, 0.42 - (j / tall) * 0.3); if (j % 3 === 0 && c.at(Math.round(X) + 1, Math.round(y)) > 0) c.put(X + 1, y, hot, 5, 0.1); } y -= 1; X += r() < 0.36 ? (r() < 0.5 ? -1 : 1) : 0; } }
}
export const shard = (c: Carving, r: Ramp, x: number, y: number, a: number, len: number, w: number, z: number, t = 0): void => {
  for (let i = 0; i <= len; i += 0.5) { const q = i < len * 0.3 ? 0.55 + (i / len) * 1.5 : (1 - i / len) / 0.7; for (let v = -w * q; v <= w * q; v += 0.5) c.over(x + Math.cos(a) * i - Math.sin(a) * v, y + Math.sin(a) * i + Math.cos(a) * v, r, z + 1 - Math.abs(v) * 0.2, t + (v < -0.2 * w ? 0.26 : v > 0.35 * w ? -0.16 : 0.04)); }
};

type Tree = (c: Carving, cx: number, b: number, r: Rand, k: number) => void;
export const crown = (cx: number, y: number, w: number, h: number, n: number, R: number, r: Rand): Array<[number, number, number, number]> => Array.from({ length: n }, (_v, i): [number, number, number, number] => { const a = i * 2.4, q = Math.sqrt((i + 0.5) / n); return [cx + Math.cos(a) * q * w, y + Math.sin(a) * q * h, R * (0.8 + r() * 0.4), Math.sin(a) * 3]; }).sort((p, q) => p[1] - q[1]);
const TREES: Readonly<Record<string, Tree>> = {
  // The Reach: maples that have not finished falling.
  r: (c, cx, b, r, k) => { const cr = crown(cx + 4, b - 84, 38, 20 + k * 4, 13, 13, r); trunk(c, BARK.r, cx, b, b - 48, 5, 5, cr.filter((_q, i) => i % 2 === 0).map(([x, y]) => [x, y + 4] as const), r, 0); foliage(c, LEAVES.red, cr, 9, r, { t: 0.02 }); for (let q = 0; q < 26; q++) c.put(cx + (r() - 0.5) * 70, b - r() * 3, LEAVES.red, 6, r() * 0.2); },
  // The Ashwood: what a fire left standing, still warm inside.
  f: (c, cx, b, r, k) => {
    const tall = 112 - k * 14; let px = cx, py = b - 2;
    for (let i = 1; i <= 24; i++) { const v = i / 24, x = cx + Math.sin(v * 3 + k * 2) * 5, y = b - 2 - v * tall, R = 7 * (1 - v * 0.62); limb(c, BARK.f, px, py, R + 0.4, x, y, R, 2); px = x; py = y; }
    // Split at the head: it ends in splinters, not in twigs.
    for (const [q, l] of k ? [[-2, 3], [-1, 6], [0, 17], [1, 10], [2, 2]] : [[-2, 12], [-1, 19], [0, 9], [1, 4], [2, 1]]) limb(c, BARK.f, px + q * 0.9, py + 6, 1.3, px + q * 0.9 + (k ? 1 : -1) * l * 0.12, py - l, 0.3, 4 - Math.abs(q) * 0.6, { t: 0.02 });
    for (const [v, d, l] of [[0.42, -1, 26], [0.56, 1, 32], [0.7, -1, 20], [0.8, 1, 13]] as const) { const x = cx + Math.sin(v * 3 + k * 2) * 5, y = b - v * tall; let X = x, Y = y, a = d > 0 ? -0.5 : Math.PI + 0.5; for (let i = 0; i < l; i++) { const nx = X + Math.cos(a), ny = Y + Math.sin(a); limb(c, BARK.f, X, Y, 2.4 * (1 - i / l) + 0.4, nx, ny, 2.4 * (1 - i / l) + 0.3, 2); X = nx; Y = ny; a += d * -0.02 + (r() - 0.5) * 0.24; } }
    for (let q = -3; q <= 3; q++) limb(c, BARK.f, cx + q * 1.6, b - 12, 3, cx + q * 6.4, b + 1, 1, 3);
    cracks(c, r, cx, b, 66, LAVA, 2);
    // Ash lies along whatever is level.
    for (let y = b - tall - 20; y < b; y++) for (let x = 0; x < c.w; x++) if (c.at(x, y) > 0 && c.at(x, y - 1) <= 0 && r() < 0.6) c.nudge(x, y, 0.4, 0.3);
  },
  // Frostfell: pines that have not seen their own green for years.
  s: (c, cx, b, r, k) => {
    const tall = 116 - k * 18; limb(c, BARK.s, cx, b, 4, cx, b - tall, 1, 0);
    const G = ramp('0b1a24 122a34 1c3f48 2c5860 437479 648f90 90b2b0 c4d8d6'), SNOW = ramp('4a5f84 6a82a8 8ea6c8 b0c6e0 cfe0f0 e6f1fa f8fcff ffffff');
    for (let tier = 0; tier < 9; tier++) { const v = tier / 9, y = b - 12 - v * (tall - 18), w = (31 - k * 5) * (1 - v) ** 0.86 + 3; for (let i = -w; i <= w; i += 0.8) { const u = Math.abs(i) / w, drop = u * u * 9 + (r() - 0.3) * 2, h = 11 * (1 - u * 0.6); for (let j = 0; j < h; j++) c.put(cx + i, y + drop - h * 0.5 + j, G, 3 + tier * 1.3 + (1 - u) * 3 - j * 0.16, (i < 0 ? 0.08 : -0.1) - (j / h) * 0.24 + (r() - 0.5) * 0.1); const s = 4.4 - u * 2 + Math.sin(i * 0.8 + tier) * 1.1; for (let j = 0; j < s; j++) c.put(cx + i, y + drop - h * 0.5 - 1 + j, SNOW, 6 + tier * 1.3 + (1 - u) * 3, (i < 0 ? 0.12 : -0.16) - (j / s) * 0.22); if (r() < 0.08) for (let j = 0; j < 3 + r() * 5; j++) c.put(cx + i, y + drop + h * 0.5 + j, MOONGLASS, 8 + tier, 0.36 - j * 0.03); } }
    for (let i = -20; i <= 20; i++) for (let j = 0; j < 5 - (i / 9) ** 2; j++) c.put(cx + i, b - j, SNOW, 8, -0.06 + (j > 2 ? 0.1 : 0));
  },
  // The Barrow Moor: thorns grown sideways, away from a wind that never stops; rags tied for the dead.
  m: (c, cx, b, r, k) => { const tips: Array<[number, number]> = []; bare(c, BARK.m, cx - 18, b, r, { len: 26, R: 5.4, a: -Math.PI / 2 + 0.34 + k * 0.1, spread: 0.6, fall: 1.4, tip: (x, y) => tips.push([x, y]) }); foliage(c, LEAVES.moss, tips.filter((_t, i) => i % 3 === 0).map(([x, y], i) => [x, y, 5 + (i % 3), i % 4] as const), 8, r, { t: -0.04 }); for (const [x, y] of tips.filter((_t, i) => i % 5 === 1)) { const len = 8 + r() * 13; for (let j = 0; j < len; j++) for (let i = 0; i < 3 - j / len * 1.6; i++) c.put(x + i + Math.sin(j * 0.4) * 1.2, y + j, k ? ramp('2a1516 4c2626 743a34 9a5a4a c0846a e0b494') : BONE, 14, -0.04 - (j / len) * 0.16 + (i === 0 ? 0.12 : 0)); } },
  // The Bonefields: something's back, that a wood was going to be hung on.
  b: (c, cx, b, r, k) => {
    let x = cx, y = b - 2; const pts: Array<[number, number]> = [];
    for (let i = 0; i < 17; i++) { const v = i / 17, R = 6 - v * 3.4; egg(c, BONE, x, y, R, 3.4, 5, 0.9, 0.02); for (const d of [-1, 1]) limb(c, BONE, x + d * R * 0.6, y, 1.4, x + d * (R + 4), y - 4 + v * 2, 0.6, 4, { t: 0.04 }); pts.push([x, y]); x += Math.sin(v * 5 + k * 2.4) * 2.4; y -= 6 - v * 1.4; }
    for (let q = 4; q < 16; q += 2) { const [X, Y] = pts[q]; for (const d of [-1, 1]) { const w = 34 - Math.abs(q - 9) * 2.4; let px = X, py = Y; for (let i = 1; i <= 14; i++) { const v = i / 14, nx = X + d * Math.sin(v * 1.9) * w, ny = Y - 16 * v + 30 * v ** 2.6; limb(c, BONE, px, py, 2.1 - v * 1.4, nx, ny, 2.1 - v * 1.5, 3 - v, { t: d < 0 ? 0.04 : -0.06 }); px = nx; py = ny; } } }
    skull(c, x - 3, y - 2, 9, r, 0); egg(c, BONE, x, y - 1, 6, 5.4, 8, 0.8, 0.06); for (const d of [-1, 1]) { egg(c, BONE, x + d * 2.4, y - 1, 1.5, 1.7, 9, 0, -0.5); let px = x + d * 4, py = y - 4; for (let i = 1; i <= 9; i++) { const v = i / 9, nx = x + d * (4 + Math.sin(v * 2.2) * 13), ny = y - 4 - v * 15; limb(c, BONE, px, py, 2 - v * 1.6, nx, ny, 1.9 - v * 1.6, 8, { t: 0.06 }); px = nx; py = ny; } }
    for (let q = 0; q < 4; q++) longBone(c, cx - 22 + q * 11, b - 2 - (q % 2) * 2, 12, 6, 0);
  },
  // The Cinder Wastes: burning from the root, and in no hurry.
  c: (c, cx, b, r, k) => { const tips: Array<[number, number]> = []; bare(c, BARK.c, cx, b, r, { len: 33 - k * 5, R: 6, a: -Math.PI / 2 + (k ? 0.2 : -0.12), spread: 0.7, deep: 4, tip: (x, y) => tips.push([x, y]), along: (x, y, R, deep) => { if (deep < 3 && r() < 0.5) c.put(x + (r() - 0.5) * R, y, LAVA, 9, 0.3 - deep * 0.12); } }); cracks(c, r, cx, b, 48, LAVA, 4); for (const [x, y] of tips) { c.put(x, y, LAVA, 8, 0.4); c.put(x, y - 1, LAVA, 8, 0.24); } for (let q = 0; q < 20; q++) c.put(cx + (r() - 0.5) * 40, b - r() * 3, LAVA, 7, r() * 0.4 - 0.1); },
  // The Thornwood: two trunks strangling one another, in flower.
  t: (c, cx, b, r, k) => {
    for (const s of [0, 1]) { let px = cx, py = b; for (let i = 1; i <= 40; i++) { const v = i / 40, a = v * 9 + s * Math.PI + k, x = cx + Math.sin(a) * (10 - v * 5) + (s ? 1 : -1) * v * v * 20, y = b - v * 92, R = 5 * (1 - v * 0.74); limb(c, BARK.t, px, py, R, x, y, R, 5 + Math.cos(a) * 4, { t: Math.cos(a) * 0.05 }); if (i % 2 === 0) for (const d of [-1, 1]) limb(c, BARK.t, x + d * R * 0.8, y, 1.1, x + d * (R + 5), y - 4, 0.3, 6 + Math.cos(a) * 4, { t: 0.14 }); px = x; py = y; } bare(c, BARK.t, px, py + 6, r, { len: 13, R: 1.7, a: -Math.PI / 2 + (s ? 0.8 : -0.8), spread: 0.9, deep: 3 }); }
    for (const [dx, dy, R] of [[-26, -84, 9], [24, -88, 10], [-8, -98, 8], [-34, -70, 6], [36, -72, 7]] as const) foliage(c, LEAVES.briar, [[cx + dx, b + dy, R, 0]], 10, r, { t: 0.05 });
    for (let q = 0; q < 12; q++) { const a = r() * 6.28, d = 12 + r() * 30, x = cx + Math.cos(a) * d, y = b - 80 + Math.sin(a) * d * 0.6; egg(c, LEAVES.petal, x, y, 2.6, 2.2, 16, 1, 0.1); c.put(x, y, GOLD, 20, 0.3); }
  },
  // The Hollow Crown: a plane tree of the royal avenue, still in its ring of stone, still railed off.
  h: (c, cx, b, r, k) => {
    bare(c, BARK.h, cx, b - 6, r, { len: 40 - k * 4, R: 5, a: -Math.PI / 2, spread: 0.6 }); for (let y = b - 60; y < b - 8; y++) for (let x = cx - 9; x < cx + 9; x++) if (c.at(x, y) > 0 && c.rough(x * 1.4, y, 7, 2) > 0.14) c.nudge(x, y, -0.4, 0.18);
    turned(c, STONE.oath, cx, b - 11, [[3, 25, 7], [6, 23, 6], [3, 26, 8]], 5, { flat: true, t: 0.02 });
    for (let x = cx - 24; x <= cx + 24; x += 4) { limb(c, IRON, x, b - 10, 0.8, x, b - 27, 0.7, 16, { t: 0.08 }); c.put(x, b - 29, IRON, 17, 0.24); c.put(x, b - 28, IRON, 17, 0.2); } for (const y of [b - 24, b - 14]) for (let x = cx - 25; x <= cx + 25; x++) c.put(x, y, IRON, 17, 0.12);
  },
  // The Sunken Shore: standing on its roots, waiting for a tide that has gone out for good.
  d: (c, cx, b, r, k) => {
    for (let q = 0; q < 9; q++) { const u = (q / 8) * 2 - 1, X = cx + u * 34; let px = cx + u * 4, py = b - 44; for (let i = 1; i <= 12; i++) { const v = i / 12, x = cx + u * 4 + (X - cx - u * 4) * Math.sin(v * 1.57), y = b - 44 + 45 * v ** 1.7; limb(c, BARK.d, px, py, 2.8 - v * 1.4, x, y, 2.8 - v * 1.5, 4 - Math.abs(u) * 3); px = x; py = y; } }
    bare(c, BARK.d, cx, b - 36, r, { len: 26, R: 5.4, a: -Math.PI / 2 + (k ? 0.16 : -0.16), spread: 0.9, fall: 0.6 });
    for (let x = 0; x < c.w; x += 2) { let y = 0; while (y < b - 40 && c.at(x, y) <= 0) y++; if (y < b - 44 && r() < 0.5) { const l = 8 + r() * 26; for (let j = 0; j < l; j++) c.put(x + Math.sin(j * 0.2 + x) * 1.2, y + j, LEAVES.weed, 9, -0.1 + ((j + x) % 4 === 0 ? 0.16 : 0)); } }
    for (let q = 0; q < 34; q++) { const x = cx + (r() - 0.5) * 60, y = b - r() * 40; if (c.at(Math.round(x), Math.round(y)) > 0) egg(c, STONE.moon, x, y, 1.3, 1.1, 10, 0.8, 0.14); }
  },
  // The Gallowmarch: it has carried more than birds.
  g: (c, cx, b, r, k) => {
    bare(c, BARK.g, cx + (k ? 10 : -10), b, r, { len: 36, R: 6, a: -Math.PI / 2 + (k ? -0.24 : 0.24), spread: 0.8, deep: 4 }); const d = k ? -1 : 1; let px = cx - d * 4, py = b - 66; for (let i = 1; i <= 14; i++) { const v = i / 14, x = cx - d * 4 + d * v * 50, y = b - 66 - Math.sin(v * 2.2) * 12; limb(c, BARK.g, px, py, 3.4 - v * 2, x, y, 3.3 - v * 2, 8); px = x; py = y; }
    const X = cx + d * 34; cage(c, X, b - 42, 9, r); for (const [x, l] of [[cx + d * 18, 20], [cx + d * 25, 12]] as const) { for (let j = 0; j < l; j++) c.put(x + (j % 6 === 0 ? 0 : 0), b - 76 + j, BONE, 10, -0.2 + (j % 2) * 0.12); for (let a = 0; a < 6.3; a += 0.4) c.put(x + Math.cos(a) * 2, b - 73 + l + Math.sin(a) * 3, BONE, 10, -0.06); }
    for (const [x, y, s] of [[cx - d * 14, b - 92, 1], [cx + d * 42, b - 79, -1]] as const) { egg(c, IRON, x, y - 3, 3.4, 2.4, 14, 1, -0.2); egg(c, IRON, x + s * 3, y - 6, 1.8, 1.7, 14, 1, -0.16); c.put(x + s * 5, y - 6, IRON, 14, 0.2); limb(c, IRON, x - s * 2, y - 3, 1.2, x - s * 7, y, 0.5, 14, { t: -0.2 }); }
  },
  // The Glass Nave: it grew as crystals do, all at once.
  n: (c, cx, b, r, k) => {
    const G = [BARK.n, ramp('101c34 1c3458 2f5684 4a7eac 74a8cc a6cee4 d6ecf4 ffffff'), ramp('2a0c28 4c1a48 7a2f6e a94e94 d07cb4 eaaed0 f8dae8 ffffff')];
    const fork = (x: number, y: number, a: number, len: number, w: number, deep: number) => { shard(c, G[0], x, y, a, len, w, 3 + w, deep ? 0.06 : 0); if (deep > 3) return; const ex = x + Math.cos(a) * len * 0.72, ey = y + Math.sin(a) * len * 0.72; for (const s of deep ? [-1, 1] : [-1, 0, 1]) fork(ex - Math.cos(a) * r() * len * 0.2, ey, a + s * (0.5 + r() * 0.3) + (r() - 0.5) * 0.2, len * (0.58 + r() * 0.16), w * 0.66, deep + 1); if (deep > 1) for (let q = 0; q < 3; q++) shard(c, G[1 + ((q + deep) % 2)], ex, ey, a + (q - 1) * 0.8 + (r() - 0.5) * 0.5, 7 + r() * 8, 2.6, 14, 0.12); };
    fork(cx, b + 2, -Math.PI / 2 + (k ? 0.12 : -0.08), 58, 7, 0); for (let q = -3; q <= 3; q++) shard(c, G[0], cx + q * 5, b + 2, -Math.PI / 2 + q * 0.26, 18 - Math.abs(q) * 3, 3.4, 8 - Math.abs(q), 0.08);
  },
  // The Pale Orchard: bone-white, and it has never stopped flowering.
  a: (c, cx, b, r, k) => { const cr = crown(cx, b - 78, 42, 22, 15, 12, r); trunk(c, BARK.a, cx, b, b - 42, 5.4, k ? 7 : -7, cr.filter((_q, i) => i % 2 === 0).map(([x, y]) => [x, y + 5] as const), r, 1); foliage(c, LEAVES.petal, cr, 10, r, { t: 0.08 }); for (let q = 0; q < 40; q++) c.put(cx + (r() - 0.5) * 84, b - r() * 3, LEAVES.petal, 7, 0.1 + r() * 0.2); },
  // The Last Dark: a tree's idea of itself, coming apart.
  e: (c, cx, b, r, k) => {
    let x = cx, y = b; for (let i = 0; i < 9; i++) { const v = i / 9, w = 9 - v * 6, h = 9.4 - v * 2.6, nx = cx + Math.sin(v * 7 + k * 2) * 8, gap = i > 3 ? (i - 3) * 1.2 : 0; for (let j = 0; j < h; j++) for (let q = -w; q <= w; q++) { const u = q / w, cut = (q + j * 0.6 + i * 3) % 9; c.put(x + (nx - x) * (j / h) + q, y - j, BARK.e, 4 + (1 - Math.abs(u)) * w * 0.6 + (Math.abs(cut) < 1 ? -1 : 0), 0.04 + (u < -0.6 ? 0.2 : u > 0.5 ? -0.12 : 0)); } x = nx; y -= h + gap; }
    for (let q = 0; q < 13; q++) { const a = -2.8 + (q / 12) * 2.46, l = 12 + r() * 16; shard(c, BARK.e, x + Math.cos(a) * (5 + r() * 15), y + 5 + Math.sin(a) * (4 + r() * 9), a, l, 2.8, 6, 0.08); }
    cracks(c, r, cx, b, 84, ramp('3a1206 6e2a08 a84e10 e08020 ffb440 ffd880 fff2c0'), 3);
  },
};

/** The land's stones, two cuts: what they are made of decides how they break. */
const ROCK: Readonly<Record<string, readonly [Ramp, 'worn' | 'split' | 'prism' | 'shard', Ramp?]>> = {
  r: [ramp('100b13 1e1621 302533 46384a 625166 827086 a695a6 cfc2cc'), 'worn'], f: [BARK.f, 'split'], s: [ramp('101a2c 1c2a44 2d4062 435c84 6680a6 90a8c6 c0d2e4 f4faff'), 'split'],
  m: [ramp('0a100f 151f1c 23302b 35453d 4d5e52 6d7d6c 94a28c c0cab0'), 'worn'], b: [BARK.b, 'worn'], c: [BARK.c, 'prism', LAVA], t: [BARK.t, 'split'], h: [BARK.h, 'split'], d: [BARK.d, 'worn'],
  g: [BARK.g, 'worn'], n: [BARK.n, 'shard'], a: [BARK.a, 'worn'], e: [BARK.e, 'prism', ramp('3a1206 6e2a08 a84e10 e08020 ffb440 ffd880 fff2c0')],
};
function stones(c: Carving, land: string, cx: number, b: number, r: Rand, size = 1): void {
  const [s, how, hot] = ROCK[land];
  if (how === 'shard') { for (let q = 0; q < 6; q++) shard(c, s, cx + (q - 2.5) * 5 * size, b + 1, -Math.PI / 2 + (q - 2.5) * 0.2 + (r() - 0.5) * 0.2, (9 + r() * 13) * size, 3.4 * size, 3 + (q % 2) * 2, 0.06); return; }
  if (how === 'prism') { for (let q = 0; q < 6; q++) { const x = cx + (q - 2.5) * 5.4 * size, h = (7 + r() * 14) * size, w = 2.6 * size; for (let j = 0; j < h; j++) for (let i = -w; i <= w; i++) c.put(x + i, b - j, s, 3 + (q % 2) * 1.6, (i < -w * 0.4 ? 0.14 : i > w * 0.4 ? -0.16 : 0) + (j > h - 2 ? 0.2 : 0)); if (hot && q % 2) for (let j = 0; j < h * 0.7; j++) c.put(x + w + 0.6 + (j % 5 === 0 ? 1 : 0), b - j, hot, 4.4, 0.3 - (j / h) * 0.4); } return; }
  const n = 2 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const x = cx + ((i - (n - 1) / 2) * 11 + (r() - 0.5) * 4) * size, R = (6 + r() * 5) * size, h = (7 + r() * (i === 1 ? 11 : 6)) * size, tilt = (r() - 0.5) * 0.7;
    for (let y = Math.floor(b - h); y <= b; y++) for (let q = Math.floor(-R); q <= R; q++) {
      const u = q / R, v = (b - y) / h, dome = how === 'worn' ? 1 - Math.abs(u) ** 2.6 - v ** 2.4 + c.rough(x + q, y, 7) * 0.24 : 1.05 - Math.max(Math.abs(u + v * tilt * 0.4), v + u * tilt, Math.abs(u) * 0.7 + v * 0.62) + c.rough(x + q, y, 9) * 0.1;
      if (dome <= 0) continue;
      const f = how === 'worn' ? Math.min(Math.sqrt(dome), 1.02 - v * 0.42 - u * 0.2, 0.98 + u * 0.5, 1.04 - u * 0.62) : Math.min(0.3 + dome * 2, 0.9 - u * 0.4 + v * 0.1, 0.9 + u * 0.7);
      c.over(x + q, y, s, f * 7 * size + c.rough(x + q, y, 4) * 1.1 + i * 0.2, land === 's' && v > 0.62 + c.rough(x + q, 3, 6) * 0.4 ? 0.34 : 0);
    }
  }
  if (land === 'm' || land === 'd') for (let q = 0; q < 60; q++) { const x = Math.round(cx + (r() - 0.5) * 40 * size), y = Math.round(b - r() * 14 * size); if (c.at(x, y) > 0) c.nudge(x, y, 0.4, 0.1); }
}
export function landProps(land: string): Prop[] {
  const out: Prop[] = [], i = LANDS.indexOf(land);
  for (let k = 0; k < 2; k++) {
    out.push({ name: `tree.${land}.${k}`, img: piece(116, 134, 1800 + i * 7 + k, (c, cx, b, r) => TREES[land](c, cx, b, r, k), { base: 0.46, gain: 0.44, cast: 0.22 }) });
    out.push({ name: `rock.${land}.${k}`, img: piece(44, 28, 1900 + i * 7 + k, (c, cx, b, r) => stones(c, land, cx, b, r)) });
  }
  return out;
}

// ── The verge ─────────────────────────────────────────────────────────────────────────────────────────────────────
export const VERGE = { w: 640, h: 136, ground: 76 } as const;
interface Lie { c: Carving; g: Ramp; at: (x: number) => number; r: Rand; land: string }
type Verge = (o: Lie) => void;
const tuft = ({ c, at, r }: Lie, ink: Ramp, x: number, tall: number, n: number, lean = 0.3): void => { for (let k = 0; k < n; k++) { const X = x + (r() - 0.5) * n * 1.3, h = tall * (0.5 + r() * 0.6), l = (r() - 0.4) * lean; for (let j = 0; j < h; j++) c.put(X + l * j + (l * j * j) / 40, at(X) + 1 - j, ink, 6, -0.04 + (j / h) * 0.22 + (r() - 0.5) * 0.06); } };
const cross = ({ c, at }: Lie, s: Ramp, x: number, h: number, lean: number): void => { const b = at(x) + 3; limb(c, s, x, b, 1.9, x + lean * h, b - h, 1.7, 5, { t: 0.04 }); limb(c, s, x + lean * h * 0.7 - 6, b - h * 0.68, 1.6, x + lean * h * 0.7 + 6, b - h * 0.72, 1.6, 6, { t: 0.08 }); };
const fence = ({ c, at, r }: Lie, s: Ramp, x0: number, x1: number): void => { for (let x = x0; x < x1; x += 13) { const l = (r() - 0.5) * 5; limb(c, s, x, at(x) + 2, 1.5, x + l, at(x) - 15 - r() * 3, 1.3, 5, { t: 0.04 }); } for (const h of [5, 11]) for (let x = x0 - 3; x < x1; x++) if ((x * 7) % 61 > 9) for (let j = 0; j < 2; j++) c.put(x, at(x) - h + j + Math.sin(x * 0.12) * 1.2, s, 6, 0.1 - j * 0.12); };
const pool = ({ c, at }: Lie, w: Ramp, x: number, half: number): void => { const y = at(x) + 5; for (let j = 0; j < 9; j++) { const k = half * Math.sqrt(1 - ((j - 4) / 5) ** 2); for (let i = -k; i <= k; i++) c.put(x + i, y + j, w, 0, (j === 0 ? 0.34 : 0.02) - j * 0.02 + ((Math.round(i) * 3 + j * 11) % 17 < 5 && j % 2 ? 0.16 : 0)); } };
const column = ({ c, at }: Lie, s: Ramp, x: number, h: number, half = 6): void => { const b = at(x) + 3; pier(c, s, x, b - h, b, 5, { half, plain: true, seed: x }); for (let j = 0; j < 15; j++) for (let i = -half - 7; i <= half + 7; i++) if (c.rough(x + i, j, 6, 2) * 14 + j < 9) c.hole(x + i, b - h + j - 1); };

const VERGES: Readonly<Record<string, Verge>> = {
  r: (o) => { const { c, at, r, g } = o; for (let x = 0; x < 640; x += 9) tuft(o, LEAVES.red, x, 7, 6); fence(o, BARK.r, 40, 190); for (const [x, h, l] of [[230, 24, 0.1], [262, 19, -0.14], [420, 26, 0.05], [574, 21, 0.12]] as const) cross(o, STONE.moon, x, h, l); for (const x of [330, 500]) { trunk(c, BARK.r, x, at(x) + 3, at(x) - 30, 3.4, 3, [[x - 14, at(x) - 46], [x + 16, at(x) - 48]], r, 3); foliage(c, LEAVES.red, crown(x + 2, at(x) - 48, 22, 11, 8, 8, r), 8, r, { t: -0.04 }); } casks(c, 212, at(212) + 2, 2, 5, 6); wheel(c, 452, at(452) - 8, 12, 5, 0, WOOD); void g; },
  f: (o) => { const { c, at, r } = o; for (const [x, h, l] of [[30, 58, 0.06], [76, 34, -0.1], [140, 66, 0.02], [214, 26, 0.2], [262, 54, -0.05], [330, 70, 0.04], [396, 30, -0.16], [450, 60, 0.03], [520, 40, 0.1], [590, 64, -0.03]] as const) { const b = at(x) + 3; limb(c, BARK.f, x, b, 4.4, x + l * h, b - h, 2, 3); for (let q = -2; q <= 2; q++) limb(c, BARK.f, x + l * h + q, b - h + 4, 1, x + l * h + q * 1.6, b - h - 3 - ((q + x) % 3) * 3, 0.4, 4, { t: 0.08 }); if (h > 50) for (const d of [-1, 1]) limb(c, BARK.f, x + l * h * 0.6, b - h * (0.55 + d * 0.07), 1.4, x + l * h * 0.6 + d * 15, b - h * (0.74 + d * 0.07), 0.5, 3); cracks(c, r, x, b, h * 0.4, LAVA, 1); } for (const [x, w] of [[110, 40], [296, 46], [484, 36]] as const) { limb(c, BARK.f, x - w / 2, at(x) - 3, 5, x + w / 2, at(x) - 5, 4, 6, { t: 0.04 }); egg(c, BARK.f, x + w / 2, at(x) - 5, 2, 4.2, 9, 0.4, 0.2); } for (let k = 0; k < 320; k++) { const x = r() * 640; c.put(x, at(x) + r() * 8, BARK.f, 4, 0.2 + r() * 0.2); } },
  s: (o) => { const { c, at, r } = o; const SN = ramp('3a5078 4f6a94 6d8ab2 8eaacc aec6e0 cde0f0 e8f3fb ffffff'); for (const x of [60, 176, 300, 402, 548]) { const h = 34 + (x % 5) * 6; limb(c, BARK.s, x, at(x) + 3, 2, x, at(x) - h, 0.8, 2); for (let t = 0; t < 6; t++) { const v = t / 6, y = at(x) - 4 - v * (h - 6), w = 13 * (1 - v) + 2; for (let i = -w; i <= w; i++) { const u = Math.abs(i) / w; for (let j = 0; j < 6 * (1 - u * 0.5); j++) c.put(x + i, y + u * u * 4 + j - 3, j < 2.4 - u ? SN : BARK.d, 4 + t, (i < 0 ? 0.08 : -0.12) - j * 0.02); } } } for (const [x, w] of [[122, 30], [236, 40], [360, 26], [474, 44], [606, 30]] as const) for (let i = -w; i <= w; i++) { const u = i / w, top = 15 * (1 - u * u) ** 1.7 * (1 - u * 0.36) + c.rough(x + i, 9, 17, 2) * 2.4, X = x + i; for (let j = -5; j < top; j++) { const v = top - j; c.put(X, at(X) + 1 - j, SN, 6, (v < 1.6 ? 0.2 : 0.02) - u * 0.12 - Math.min(0.26, v * 0.024) + Math.sin((v + c.rough(X, j, 26, 2) * 9) * 0.9) * 0.05); } } for (const x of [240, 482]) { const b = at(x) - 2, sd = lancet(x, b - 14, 12, b, 1.2); mould(c, STONE.moon, sd, [x - 12, b - 34, x + 12, b], [{ from: 0, to: 4, z: 5, as: 'roll', t: 0.04 }, { from: 4, to: 7, z: 4, as: 'flat' }], { stones: 11, cx: x, cy: b - 14, base: b }); } fence(o, BARK.s, 316, 390); void r; },
  m: (o) => { const { c, at, r } = o; const s = ROCK.m[0], WET = ramp('0c1716 14231f 1f3630 30504a 4a7268 6f9a8a a0c6b2 d8f0dc'); for (const [x, half] of [[96, 34], [300, 46], [470, 30], [604, 26]] as const) pool(o, WET, x, half); for (const [x, h, half] of [[190, 46, 8], [214, 54, 9], [240, 42, 7], [372, 30, 6], [534, 50, 8]] as const) menhir(c, s, x, at(x) + 4, h, half, 4, x, 0); limb(c, s, 182, at(200) - 46, 5, 222, at(200) - 49, 5, 9, { t: 0.06 }); for (let x = 0; x < 640; x += 6) if (c.rough(x, 40, 50, 2) > -0.08) tuft(o, LEAVES.moss, x, 9, 5); for (const x of [58, 134, 256, 344, 440, 506, 578]) { tuft(o, LEAVES.weed, x, 26, 9, 0.16); for (let k = 0; k < 4; k++) { const X = x + (r() - 0.5) * 12, h = 20 + r() * 9; for (let j = 0; j < 5; j++) c.put(X, at(x) - h + j, WOOD, 8, 0.12); } } cross(o, WOOD, 410, 22, 0.2); limb(c, WOOD, 20, at(20) + 2, 1.4, 24, at(20) - 30, 1.2, 6); egg(c, EMBERGLASS, 27, at(20) - 24, 2.6, 3.4, 8, 0.4, 0.4); },
  b: (o) => { const { c, at, r } = o; const s = BARK.b; for (const [x, R, h, n] of [[96, 30, 46, 5], [330, 40, 58, 6], [548, 26, 38, 4]] as const) ribs(c, x, at(x) + 4, R, h, 4, n); for (const [x, k] of [[200, 1], [446, 1.3]] as const) { const y = at(x) - 9 * k; egg(c, s, x, y, 21 * k, 15 * k, 4, 0.7, 0.04); egg(c, s, x + 17 * k, y + 6 * k, 14 * k, 8 * k, 6, 0.6, 0.02); egg(c, s, x + 5 * k, y - 2 * k, 5.4 * k, 5 * k, 14, 0, -0.5); egg(c, s, x + 25 * k, y + 3 * k, 2.4 * k, 1.8 * k, 14, 0, -0.44); for (let q = 0; q < 8; q++) limb(c, BONE, x + (7 + q * 3) * k, y + 11 * k, 1.2 * k, x + (7.4 + q * 3) * k, y + 16 * k, 0.6, 10, { t: 0.12 }); let px = x - 10 * k, py = y - 11 * k; for (let i = 1; i <= 10; i++) { const v = i / 10, nx = x - (10 + Math.sin(v * 2) * 17) * k, ny = y - (11 + v * 19) * k; limb(c, BONE, px, py, (3.2 - v * 2.4) * k, nx, ny, (3 - v * 2.4) * k, 8, { t: 0.04 }); px = nx; py = ny; } } for (let k = 0; k < 42; k++) { const x = r() * 640; if (k % 3) longBone(c, x, at(x) + 1 + r() * 9, 7 + r() * 9, 6, -0.04); else skull(c, x, at(x) - 3 + r() * 7, 7, r, -0.02); } for (let x = 0; x < 640; x += 17) tuft(o, LEAVES.ash, x, 6, 3); },
  c: (o) => { const { c, at, r } = o; for (const [x, n, h] of [[40, 9, 44], [170, 6, 26], [290, 11, 58], [440, 7, 34], [560, 9, 50]] as const) for (let q = 0; q < n; q++) { const X = x + (q - n / 2) * 7, H = h * (1 - Math.abs(q - n / 2) / n) * (0.7 + r() * 0.5), b = at(X) + 4; for (let j = 0; j < H; j++) for (let i = -3; i <= 3; i++) c.put(X + i, b - j, BARK.c, 5 + (q % 2) * 1.4, (i < -1 ? 0.12 : i > 1 ? -0.14 : 0) + (j > H - 2 ? 0.22 : 0) - (j % 13 === 0 ? 0.1 : 0)); if (q % 3 === 1) for (let j = 0; j < H * 0.8; j++) c.put(X + 4, b - j, LAVA, 5, 0.3 - (j / H) * 0.44); } for (const [x0, l] of [[80, 60], [210, 54], [350, 66], [486, 50]] as const) { for (let i = 0; i < l; i++) { const e = Math.sin((i / l) * Math.PI) ** 0.6, wide = 1 + e * 3.4 + c.rough(x0 + i, 3, 9, 2) * 2.4, mid = at(x0 + i) + 7 + c.rough(x0 + i, 21, 26, 2) * 3; for (let j = -Math.ceil(wide) - 2; j <= wide + 2; j++) { const k = Math.abs(j) / wide, crust = c.rough((x0 + i) * 0.8, j * 2.4 + x0, 7, 2); if (k > 1) c.put(x0 + i, mid + j, BARK.c, 5, j < 0 ? 0.2 : -0.06); else if (crust > 0.2 && e > 0.4) c.put(x0 + i, mid + j, BARK.c, 3, 0.02 + crust * 0.2); else c.put(x0 + i, mid + j, LAVA, 1, 0.36 - k * 0.42 + crust * 0.3); } } } for (const x of [120, 396, 514]) { limb(c, BARK.c, x, at(x) + 3, 3, x + 5, at(x) - 38, 1.4, 5); limb(c, BARK.c, x + 3, at(x) - 22, 1.8, x + 17, at(x) - 34, 0.6, 5); limb(c, BARK.c, x + 3, at(x) - 26, 1.6, x - 11, at(x) - 36, 0.5, 5); cracks(c, r, x + 1, at(x), 22, LAVA, 2); } },
  t: (o) => { const { c, at, r } = o; for (const [x, R] of [[40, 30], [130, 42], [236, 26], [320, 46], [424, 34], [520, 44], [600, 24]] as const) { let px = x - R, py = at(x) + 6; for (let i = 1; i <= 34; i++) { const v = i / 34, a = Math.PI * (1 - v), X = x + Math.cos(a) * R, y = at(x) + 6 - Math.sin(a) * R * 1.24 + Math.sin(v * 17) * 1.6; limb(c, BARK.t, px, py, 3.2 - Math.abs(v - 0.5) * 1.6, X, y, 3.2 - Math.abs(v - 0.5) * 1.6, 4 + (x % 3)); if (i % 3 === 0) { const d = i % 2 ? 1 : -1; limb(c, BARK.t, X, y, 1.2, X + Math.cos(a) * 7 * d, y - Math.sin(a) * 7 * d, 0.3, 6, { t: 0.18 }); } if (i % 11 === 5) { egg(c, LEAVES.petal, X, y, 3, 2.6, 12, 1, 0); c.put(X, y, GOLD, 16, 0.3); } px = X; py = y; } } for (let x = 0; x < 640; x += 10) tuft(o, LEAVES.briar, x, 8, 5); for (const x of [180, 470]) { mourner(c, BARK.h, x, at(x) + 3, 42, 3, { t: 0.02, turn: x > 300 ? -1 : 1 }); } void r; },
  h: (o) => { const { c, at, r } = o; const s = BARK.h; for (const [x, h] of [[30, 58], [92, 34], [154, 66], [376, 60], [438, 26], [500, 52], [622, 40]] as const) column(o, s, x, h); ashlar(c, s, 0, 74, 640, 9, { z: 5, high: [8, 9], long: [20, 34], seed: 3, wrap: true, t: 0.04, when: (x, y) => y > at(x) - 5 }); // A king's head, lying where it rolled.
    const X = 262, Y = at(262) - 12; egg(c, s, X, Y, 25, 28, 6, 0.6, 0.04); egg(c, s, X - 14, Y + 4, 6, 10, 20, 0.6, 0.04); for (const d of [-1, 1]) { limb(c, s, X - 4 + d * 11 - 5, Y - 6, 2, X - 4 + d * 11 + 5, Y - 5, 1.8, 24, { t: 0.1 }); egg(c, s, X - 4 + d * 11, Y - 1, 4, 2, 23, 0, -0.36); } limb(c, s, X - 4, Y - 4, 2, X - 5, Y + 7, 3.2, 26, { t: 0.1 }); for (let i = -7; i <= 7; i++) c.put(X - 4 + i, Y + 13 + Math.abs(i) * 0.16, s, 22, -0.36); for (let q = -3; q <= 3; q++) { limb(c, GOLD, X + q * 7, Y - 21 + Math.abs(q), 3, X + q * 8.4, Y - 34 - (q % 2 ? 0 : 7), 0.8, 20 - Math.abs(q), { t: -0.1 }); } for (let i = -23; i <= 23; i++) for (let j = 0; j < 5; j++) c.put(X + i, Y - 22 + j + (i / 23) ** 2 * 4, GOLD, 22 - Math.abs(i) * 0.3, -0.06 + (j === 0 ? 0.14 : 0)); for (let k = 0; k < 40; k++) { const x = r() * 640; egg(c, s, x, at(x) + 1 + r() * 4, 2 + r() * 5, 2 + r() * 3, 6, 0.8, 0); } },
  d: (o) => { const { c, at, r } = o; const WET = ramp('08201f 0f3634 1a5250 2b7470 479a90 74c2b0 aee6d0 e8fff0'); for (const [x, half] of [[84, 44], [250, 60], [420, 40], [566, 50]] as const) pool(o, WET, x, half); for (const [x, d] of [[180, 1], [486, -1]] as const) { const b = at(x) + 3; for (let q = -4; q <= 4; q++) { let px = x + q * 11, py = b; for (let i = 1; i <= 10; i++) { const v = i / 10, X = x + q * 11 + d * (4 + q) * 0.7 * v * v, y = b - Math.sin(v * 1.5) * (40 - Math.abs(q) * 5); limb(c, BARK.d, px, py, 2.4 - v * 1.2, X, y, 2.3 - v * 1.2, 5 - Math.abs(q) * 0.3); px = X; py = y; } } limb(c, BARK.d, x - 48, b - 3, 3.4, x + 48, b - 3, 3.4, 8, { t: 0.05 }); } { const x = 338, b = at(338) + 4; limb(c, IRON, x, b, 2.8, x + 14, b - 48, 2.4, 6, { t: 0.05 }); for (let a = 0; a < 6.3; a += 0.1) egg(c, IRON, x + 15.6 + Math.cos(a) * 5, b - 53 + Math.sin(a) * 5, 1.2, 1.2, 7, 1, 0.08); limb(c, IRON, x + 1, b - 38, 1.8, x + 24, b - 32, 1.8, 7, { t: 0.08 }); for (const d of [-1, 1]) { let px = x, py = b; for (let i = 1; i <= 9; i++) { const v = i / 9, X = x + d * Math.sin(v * 1.7) * 21, y = b - v * v * 17; limb(c, IRON, px, py, 2.8 - v, X, y, 2.7 - v, 6, { t: 0.04 }); px = X; py = y; } } chain(c, x + 16, at(338) - 46, at(338) - 30, 7, 0); } for (let x = 0; x < 640; x += 8) if (c.rough(x, 40, 44, 2) > 0) tuft(o, LEAVES.weed, x, 20, 5, 0.14); for (const x of [30, 292, 612]) { limb(c, BARK.d, x, at(x) + 3, 2.4, x + 3, at(x) - 34, 2, 5); limb(c, BARK.d, x + 9, at(x) + 3, 2, x + 9, at(x) - 22, 1.8, 4); } void r; },
  g: (o) => { const { c, at, r } = o; for (const [x, h] of [[36, 34], [52, 46], [68, 30], [214, 40], [232, 52], [398, 36], [414, 28], [560, 44], [576, 34], [594, 50]] as const) { limb(c, BARK.g, x, at(x) + 3, 1.9, x + (x % 3) - 1, at(x) - h, 1, 5); if (h > 33) skull(c, x - 3, at(x) - h - 5, 7, r, 0); } { const x = 132, b = at(132) + 2; wheel(c, x, b - 58, 23, 5, 0, WOOD); limb(c, BARK.g, x, b, 3.4, x, b - 56, 2.6, 4); for (let k = 0; k < 4; k++) { limb(c, BONE, x - 14 + k * 9, b - 61, 1.2, x - 16 + k * 10, b - 46 + (k % 2) * 5, 0.8, 9, { t: -0.06 }); } } { const x = 312, b = at(312) + 1; limb(c, WOOD, x - 30, b - 13, 3, x + 28, b - 16, 3, 7, { t: 0.04 }); for (let i = -26; i < 28; i += 6) limb(c, WOOD, x + i, b - 15, 1.3, x + i + 2, b - 29, 1, 6, { t: 0.02 }); limb(c, WOOD, x + 28, b - 15, 1.8, x + 48, b, 1.2, 7); for (const dx of [-14, 13]) wheel(c, x + dx, b - 8, 10, 9, 0, WOOD); skull(c, x - 6, b - 21, 9, r, 0); skull(c, x + 4, b - 22, 9, r, 0); } { const x = 486, b = at(486) + 2; limb(c, WOOD, x - 22, b, 2.6, x - 22, b - 60, 2.2, 5); limb(c, WOOD, x + 22, b, 2.6, x + 22, b - 60, 2.2, 5); limb(c, WOOD, x - 29, b - 60, 2.6, x + 29, b - 60, 2.6, 7, { t: 0.06 }); cage(c, x, b - 42, 7, r); } for (let x = 0; x < 640; x += 11) tuft(o, LEAVES.red, x, 6, 4); },
  n: (o) => { const { c, at, r } = o; const s = BARK.n, glass = [ramp('101c34 1c3458 2f5684 4a7eac 74a8cc a6cee4 d6ecf4 ffffff'), ramp('2a0c28 4c1a48 7a2f6e a94e94 d07cb4 eaaed0 f8dae8 ffffff'), ramp('2a1808 543010 8a5618 c08228 e8b04a f8d684 fff0c0 ffffff')]; for (const [x, half, h] of [[84, 17, 62], [292, 22, 72], [514, 16, 56]] as const) { const b = at(x) + 3, sp = b - h + half, sd = lancet(x, sp, half, b, 1.3), box = [x - half, b - h - 8, x + half, b] as const; inside(sd, box, (X, y) => { const u = Math.floor((X - x + 60) / 8), v = Math.floor((y + ((u % 2) * 4)) / 9), lead = (Math.round(X) - x + 60) % 8 === 0 || Math.floor(y + (u % 2) * 4) % 9 === 0, gone = c.rough(u * 13, v * 11, 16, 1) > 0.18; if (gone && !lead) return; c.put(X, y, lead ? IRON : glass[(u * 5 + v * 3) % 3], 2, lead ? 0 : -0.04 + ((u * 7 + v * 11) % 5) * 0.05); }); mould(c, s, sd, box, [{ from: 0, to: 3, z: 6, as: 'roll', t: 0.06 }, { from: 3, to: 6, z: 5, as: 'flat' }], { stones: 15, cx: x, cy: sp, base: b }); } for (const x of [24, 160, 212, 372, 430, 600]) { const n = 5 + (x % 3); for (let q = 0; q < n; q++) shard(c, q % 3 ? s : glass[q % 2], x + (q - n / 2) * 6, at(x) + 4, -Math.PI / 2 + (q - n / 2) * 0.17, 15 + r() * 24 * (1 - Math.abs(q - n / 2) / n), 3.4, 4 + (q % 2) * 3, 0.04); } for (let k = 0; k < 60; k++) { const x = r() * 640; shard(c, glass[k % 3], x, at(x) + 3 + r() * 6, -r() * 3.14, 3 + r() * 4, 1.4, 6, 0.1); } },
  a: (o) => { const { c, at, r } = o; for (const x of [52, 168, 284, 400, 516, 612]) { const b = at(x) + 3, cr = crown(x, b - 48, 27, 12, 9, 8, r); trunk(c, BARK.a, x, b, b - 26, 3.2, (x % 3) * 2 - 2, cr.filter((_q, i) => i % 2 === 0).map(([X, y]) => [X, y + 3] as const), r, 3); foliage(c, LEAVES.petal, cr, 8, r, { t: -0.06 }); } fence(o, BARK.a, 204, 256); { const x = 340, b = at(340); casks(c, x, b + 2, 1, 6, 6); limb(c, WOOD, x + 14, b + 2, 1.3, x + 24, b - 34, 1.1, 6); limb(c, WOOD, x + 22, b + 2, 1.3, x + 28, b - 34, 1.1, 6); for (let j = 0; j < 6; j++) limb(c, WOOD, x + 15 + j * 1.7, b - 4 - j * 5, 0.9, x + 22 + j, b - 4 - j * 5, 0.9, 7, { t: 0.1 }); } for (let k = 0; k < 420; k++) { const x = r() * 640; c.put(x, at(x) + r() * 9, LEAVES.petal, 6, r() * 0.24 - 0.04); } for (let x = 0; x < 640; x += 13) tuft(o, LEAVES.briar, x, 6, 3); },
  e: (o) => { const { c, at, r } = o; const s = BARK.e, HOT = ramp('3a1206 6e2a08 a84e10 e08020 ffb440 ffd880 fff2c0'); for (const [x, h, w, l] of [[44, 60, 9, 0.08], [120, 36, 13, -0.1], [214, 70, 8, 0.03], [312, 44, 16, 0.06], [420, 64, 10, -0.06], [508, 32, 12, 0.14], [596, 56, 8, -0.04]] as const) { const b = at(x) + 4; for (let j = 0; j < h; j++) { const v = j / h, half = w * (1 - v * 0.42), top = v > 0.86 ? (v - 0.86) * w * 5 : 0; for (let i = -half + top; i <= half; i++) c.put(x + i + l * j, b - j, s, 5 + (i < -half * 0.4 ? 0.6 : 0), (i < -half * 0.45 + top ? 0.18 : i > half * 0.5 ? -0.14 : 0)); } cracks(c, r, x + l * h * 0.3, b, h * 0.8, HOT, 1); } { angel(c, s, 266, at(266) + 3, 58, 4, { t: 0.06, brokenWing: 1 }); } for (let k = 0; k < 16; k++) { const x = r() * 640, y = at(x) - 26 - r() * 40; for (let j = 0; j < 4 + r() * 4; j++) for (let i = -4 + j * 0.7; i <= 4 - j * 0.7; i++) c.put(x + i, y + j, s, 6, j === 0 ? 0.3 : -0.04); } for (let k = 0; k < 9; k++) { const x0 = r() * 640; for (let i = 0; i < 24 + r() * 20; i++) c.put(x0 + i, at(x0 + i) + 4 + Math.sin(i * 0.4) * 1.6, HOT, 4, 0.2 - (i % 9 < 2 ? 0.2 : 0)); } },
};
/** What grows along the nearer lip, and how tall. */
const LIP: Readonly<Record<string, readonly [Ramp | null, number]>> = { r: [LEAVES.red, 9], f: [LEAVES.ash, 6], s: [null, 0], m: [LEAVES.moss, 11], b: [LEAVES.ash, 7], c: [null, 0], t: [LEAVES.briar, 10], h: [LEAVES.ash, 5], d: [LEAVES.weed, 13], g: [LEAVES.red, 7], n: [null, 0], a: [LEAVES.petal, 6], e: [null, 0] };
/** How high the ground of each verge rolls. */
const ROLL: Readonly<Record<string, number>> = { r: 7, f: 5, s: 8, m: 4, b: 9, c: 6, t: 6, h: 1, d: 3, g: 7, n: 1, a: 7, e: 5 };

export function verge(land: string): Pixmap {
  const { w: W, h: H, ground } = VERGE, i = LANDS.indexOf(land);
  const c = new Carving(W, H + 30, 2000 + i, true), r = rng(2100 + i * 17);
  const far = paletteFor(land, 2), near = paletteFor(land, 3);
  const [d, b, f, rim, haze] = [near.dark, near.base, far.base, far.rim, far.fog].map(col);
  // The land's earth, from its own near dark to the light its sky lays along an edge.
  const g: Ramp = [d, b, mix(b, f, 0.6), f, mix(f, haze, 0.4), mix(haze, rim, 0.34), mix(haze, rim, 0.7), rim];
  const at = (x: number) => { const a = (x / W) * 6.28318; return Math.round(ground - (Math.sin(a * 3 + i) * 0.4 + Math.sin(a * 7 + i * 2) * 0.24 + c.rough(Math.cos(a) * 160 + 400, Math.sin(a) * 160 + 400, 40, 2) * 1.2) * ROLL[land]); };
  for (let x = 0; x < W; x++) { const top = at(x); for (let y = top; y < H + 20; y++) { const v = y - top; c.put(x, y, g, c.rough(x, y, 13, 3) * 4.4 - v * 0.02, (v < 2 ? 0.24 : 0.02) - Math.min(0.34, v * 0.008) + Math.sin((y + c.rough(x, y, 40, 2) * 22) * 0.5) * 0.03); } }
  VERGES[land]({ c, g, at, r, land });
  // A second lip of ground, nearer the road and in the shade: the same land, seen from its dark side.
  const lip = (x: number) => { const a = (x / W) * 6.28318; return Math.round(ground + 27 - Math.sin(a * 2 + i * 1.7) * 3 - Math.sin(a * 5 + i) * 2 - c.rough(Math.cos(a) * 130 + 900, Math.sin(a) * 130 + 900, 34, 2) * 8); };
  for (let x = 0; x < W; x++) for (let y = lip(x); y < H + 20; y++) { const v = y - lip(x); c.put(x, y, g, 7 + c.rough(x + 300, y, 11, 3) * 4, (v < 2 ? 0.16 : -0.08) - Math.min(0.24, v * 0.01)); }
  const low: Lie = { c, g, at: lip, r, land }, [ink, tall] = LIP[land];
  if (ink) for (let x = 0; x < W; x += 5) if (c.rough(x, 70, 40, 2) > -0.12) tuft(low, ink, x, tall, 5, 0.3);
  for (let k = 0; k < 9; k++) { const x = 30 + k * 70 + r() * 30; if (x < W - 26) stones(c, land, x, lip(x) + 4, r, 0.6 + r() * 0.5); }
  const art = c.lit({ base: 0.4, gain: 0.42, cast: 0.2, grain: 0.08, seed: 40 + i });
  // Set back from the road: a little of the land's air in all of it, and its foot gone into the dark.
  const out = new Pixmap(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = art.get(x, y); if (!(p & 255)) continue; const v = Math.max(0, (y - ground - 10) / (H - ground - 10)); out.put(x, y, mix(mix(p, haze, 0.24), d, Math.floor(Math.min(1, v * 1.15) * 6 + bayer(x, y) * 0.9) / 6)); }
  return out;
}
