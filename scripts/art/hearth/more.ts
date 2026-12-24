/** Levers and lifts, houses for animals, the banners of the Long Nights, and the rooms that want to be understood (T-176). */
import { hex, withAlpha } from '../../lib/pixmap.ts';
import { ramp, type Ramp } from '../scenery/carve.ts';
import { BONE, EMBERGLASS, GOLD, IRON } from '../scenery/ramps.ts';
import { ORDERS } from '../../../src/game/hearth/data/vaults.ts';
import type { Bench } from './bench.ts';
import { DAMASK, GOLDEN, GREEN, MAT, NIGHT, PALE, RUSTY } from './ground.ts';
import { LINENS } from './sets.ts';
import { cog, planks } from './works.ts';

type Paint = (b: Bench, f: number) => void;
const W = MAT.timber!; const S = MAT.stone!; const I = MAT.iron!; const C = MAT.copper!; const M = MAT.silver!;
const soot = ramp('050506 0c0c0f 16161b 222229 33333c 494954 666672 8c8c98');
const DARKWOOD = ramp('0f0906 20120b 352014 4c2f1d 654128 82573a a3754f c79e74');
const STRAW = ramp('3a2a0e 5f4718 8a6a26 b08c38 cfae54 e6cb7c f6e4a8 fff8d8');
const WOOL = ramp('5a5048 7e7266 a2978a c2b8aa dcd4c6 eee8dc fbf8f0 ffffff');
const roof = (b: Bench, x0: number, x1: number, y0: number, y1: number, peak: number, r: Ramp): void => {
  const n = Math.round((y1 - y0) / 2.6);
  for (let k = n; k >= 0; k--) { const v = k / n; const l = peak + (x0 - peak) * v; const q = peak + (x1 - peak) * v; const y = y0 + (y1 - y0) * v; b.poly([[l - 1, y + 2.6], [peak - 1.4 + (l - peak) * 0.82, y - 0.4], [peak + 1.4 + (q - peak) * 0.82, y - 0.4], [q + 1, y + 2.6]], r, 7 - v * 1.4, { bev: 0.8, skin: 'cloth', t: (k % 2) * 0.03 }); for (let x = l; x < q; x += 2.3) b.cut(x + (k % 2), y, x + (k % 2), y + 2.6, 0.1, 0.8); }
};
const glyph = (b: Bench, x: number, y: number, n: number, r: Ramp, k = 1, z = 6, t = 0.1): void => {
  if (n === 0) { b.ball(x, y, 1.5 * k, 1.5 * k, r, z, t); for (let a = 0; a < 6.2; a += 0.785) b.bar(x + Math.cos(a) * 2.4 * k, y + Math.sin(a) * 2.4 * k, 0.3 * k, x + Math.cos(a) * 3.4 * k, y + Math.sin(a) * 3.4 * k, 0.3 * k, r, z, t); }
  else if (n === 1) b.ring(x + 0.4 * k, y, 2.5 * k, 1.5 * k, r, z, t, 0.9, 5.4);
  else if (n === 2) { for (let i = 0; i < 5; i++) { const a = -1.571 + i * 1.2566; b.bar(x, y, 0.7 * k, x + Math.cos(a) * 3.3 * k, y + Math.sin(a) * 3.3 * k, 0.24 * k, r, z, t); } }
  else { b.bar(x, y + 3.2 * k, 0.45 * k, x, y - 1 * k, 0.4 * k, r, z, t); for (const [d, v] of [[2.2, 0.8], [1.6, -0.9]] as const) for (const q of [-1, 1]) b.bar(x, y + v * k + 0.8 * k, 0.4 * k, x + q * d * k, y + (v - 1) * k, 0.3 * k, r, z, t); b.bar(x, y - 1 * k, 0.4 * k, x, y - 3.3 * k, 0.24 * k, r, z, t); }
};
const night = (r: Ramp, trim: Ramp, draw: (b: Bench) => void): Paint => (b) => {
  // A long pennon with a ragged end, on a spear: these were won.
  b.bar(8, -1, 0.7, 8, 3, 0.7, I, 5); b.poly([[8, -5], [9.8, -1], [8, 0.6], [6.2, -1]], M, 6, { bev: 0.8 }); b.bar(0.6, 2.6, 0.9, 15.4, 2.6, 0.9, W, 4); for (const x of [0.6, 15.4]) b.ball(x, 2.6, 1.2, 1.2, M, 5);
  b.cloth(1.4, 3, 13.2, 25, r, 1, { folds: 1.4, hem: trim, rag: 4.4, seed: 2 }); b.box(1.6, 4, 12.8, 1.4, trim, 3.2, { bev: 0.5 }); draw(b);
};
export const MORE: Record<string, Paint> = {
  // ── What a house shows the road ───────────────────────────────────────────
  chimney: (b) => {
    // 16 × 32: rough courses, a capstone, and a hood of slates on four feet over it.
    // It goes on below its own two tiles, for a roof that slopes away under it.
    for (let k = 0; k < 9; k++) for (let i = 0; i < 2; i++) b.box(2 + i * 6.2 - (k % 2) * 1.2 + (i && k % 2 ? 1.2 : 0), 10 + k * 3.8, i ? 6 - (k % 2) * 0.2 : 5.8 + (k % 2) * 1.2, 3.6, S, 3 + ((k * 3 + i) % 3) * 0.3, { skin: 'stone', round: 1, bev: 1 });
    b.box(0.6, 7.6, 14.8, 3, S, 5, { skin: 'stone', bev: 1.2 });
    b.box(3.4, 5, 9.2, 2.8, soot, 1, { bev: 0, t: -0.2 });
    for (const x of [2.4, 11.8]) b.box(x, 3.6, 1.8, 4.4, S, 4, { skin: 'stone', bev: 0.6 });
    b.poly([[-0.4, 4.4], [8, 0.4], [16.4, 4.4], [15, 5.4], [1, 5.4]], MAT.basalt!, 6, { skin: 'stone', bev: 1 });
    b.way([[3, 28], [4, 22], [2.6, 17]], 0.5, 0.3, GREEN, 6); for (const [x, y] of [[4.4, 24], [2.6, 20.4], [3.6, 17]] as const) b.ball(x, y, 1.2, 1, GREEN, 7, 0.06);
  },
  'clay-chimney': (b) => {
    const B = ramp('2e120c 5a2216 853421 a94a2e c4643f d98a5e eab088 f8d8b8');
    for (let k = 0; k < 7; k++) for (let i = 0; i < 3; i++) { const x = 1.6 + i * 4.4 - (k % 2) * 2; const l = Math.max(1.4, x); const q = Math.min(14.4, x + 4.2); if (q > l) b.box(l, 18.4 + k * 3.4, q - l, 3.2, B, 3 + ((k + i) % 2) * 0.3, { round: 0.6, bev: 0.8, t: ((k * 5 + i) % 3) * 0.03 - 0.03 }); }
    b.box(0.6, 16, 14.8, 2.8, S, 5, { skin: 'stone', bev: 1 });
    for (const [x, h] of [[4.6, 11], [11.2, 8.4]] as const) { b.turn(x, 16 - h, [[1.6, 3], [1.2, 2.4], [h - 4.8, 2.5], [2, 3]], C, 4); b.box(x - 1.8, 15.4 - h, 3.6, 1.2, soot, 8, { bev: 0, t: -0.2 }); }
  },
  weathercock: (b, f) => {
    // A cock of copper that turns a little on its rod; four letters under it, none of them agreed upon.
    b.box(5, 29, 6, 3, S, 3, { skin: 'stone' }); b.bar(8, 10, 0.7, 8, 30, 0.9, I, 3, 0.05);
    b.bar(1.6, 20, 0.5, 14.4, 20, 0.5, I, 4, 0.06); for (const x of [1.6, 14.4]) b.ball(x, 20, 1, 1, GOLD, 5); b.ball(8, 20, 1.6, 1.6, GOLD, 5);
    const q = [1, 0.72, 0.9, 0.66][f % 4]!;
    const X = (v: number): number => 8 + (v - 8) * q;
    b.poly([[X(1), 3], [X(3.4), 1], [X(5), 5], [X(9), 6], [X(10.4), 3], [X(12), 1.4], [X(14), 2.6], [X(15.6), 3.8], [X(13.4), 4.6], [X(12), 9], [X(9), 11.6], [X(5.6), 11], [X(3), 7.6]], C, 5, { skin: 'metal', bev: 1.2 });
    b.poly([[X(11.4), 1.6], [X(12), -0.8], [X(13), 0.6], [X(14), -0.4], [X(14.2), 2]], DAMASK.red!, 6, { bev: 0.5 }); b.dot(X(13.2), 2.8, soot, 8, -0.2);
    for (const k of [0, 1, 2]) b.cut(X(1.8 + k), 2.6 + k * 0.6, X(5 + k * 0.4), 6.4 + k * 0.6);
  },
  awning: (b, f) => {
    // 48 × 16: cloth on two iron arms, its scallops moving one after another.
    b.box(0, 0, 48, 2, W, 5, { skin: 'wood', bev: 0.8 });
    for (const x of [2, 45]) b.bar(x + 0.5, 1, 0.6, x + 0.5, 12, 0.6, I, 1);
    for (let k = 0; k < 8; k++) {
      const x = k * 6; const y = 11.4 + Math.sin(f * 1.57 + k * 0.8) * 0.8;
      const r = k % 2 ? PALE : DAMASK.red!;
      b.poly([[x, 1.6], [x + 6, 1.6], [x + 6, y], [x + 4.8, y + 2.4], [x + 3, y + 3.2], [x + 1.2, y + 2.4], [x, y]], r, 4 - Math.abs(k - 3.5) * 0.1, { skin: 'cloth', bev: 1.2 });
      b.cut(x, 2, x, y, 0.14);
    }
    b.box(0, 9.6, 48, 0.9, GOLD, 6, { bev: 0.3 });
  },
  'window-box': (b) => {
    // 32 × 16: a trough on brackets, geraniums hanging over it.
    b.box(1, 9, 30, 5.4, W, 3, { skin: 'wood', bev: 1 }); b.box(0.4, 8.4, 31.2, 1.5, W, 4, { skin: 'wood', bev: 0.5 }); for (const x of [5, 25]) b.poly([[x, 14], [x + 2, 14], [x, 16]], I, 3, { bev: 0.4 });
    for (let k = 0; k < 15; k++) { const x = 2 + k * 2; b.ball(x, 7 + ((k * 5) % 3) * 0.7, 1.9, 1.7, GREEN, 5, ((k * 7) % 5) * 0.03 - 0.06); }
    for (const [x, y] of [[4, 11], [13, 12.4], [21, 11.4], [28, 12.6]] as const) { b.way([[x, 8], [x + 0.6, y]], 0.5, 0.3, GREEN, 6); b.ball(x + 0.6, y, 1.4, 1.2, GREEN, 7, 0.04); }
    for (let k = 0; k < 9; k++) { const x = 3 + k * 3.2; const y = 4.4 + ((k * 11) % 4) * 0.9; const r = k % 3 === 1 ? PALE : DAMASK.red!; for (const [i, j] of [[0, 0], [1.3, 0.4], [-1.1, 0.6], [0.2, 1.3]] as const) b.ball(x + i, y + j, 1.1, 1, r, 8, 0.08); }
  },
  'cabinet-of-days': (b) => {
    // 48 × 48: little drawers by the dozen, each with a label and a different thing let into its face.
    b.box(1, 6, 46, 40, DARKWOOD, 2, { skin: 'wood', bev: 1.6 }); b.box(0, 3.4, 48, 3.4, W, 5, { skin: 'wood', bev: 1.2 }); b.box(0, 44, 48, 3, W, 5, { skin: 'wood', bev: 1.2 });
    b.poly([[10, 3.6], [24, -5], [38, 3.6]], W, 4, { skin: 'wood', bev: 1.4 }); b.ring(24, 0.4, 2.6, 1, GOLD, 7); b.ball(24, 0.4, 1.7, 1.7, EMBERGLASS, 8, 0.1);
    const G = ['5a1420 a02838 e05a6a ffd0d8', '102a5a 2450a0 5a90e0 d0e8ff', '0f3a22 1f7a48 58c088 d8ffe8', '4a2a08 a06a18 e8b040 fff0b8', '2a1450 5a30a0 9a70e0 ecd8ff'].map((q) => ramp(q));
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) {
      const X = 3 + x * 7.1; const Y = 8 + y * 7.2; const k = x * 7 + y * 5;
      if (x === 2 && y === 1) { b.box(X, Y, 14, 14.2, soot, 1, { bev: 0, t: -0.1 }); b.box(X + 1, Y + 11.4, 12, 1.4, W, 4, { skin: 'wood', bev: 0.4 }); b.fire(X + 7, Y + 11.4, 4, 8, 1, 3, 4); b.glass(X, Y, 14, 14.2, hex('#ffd98a'), 40); b.ring(X + 7, Y + 7, 8.6, 0.6, GOLD, 6, 0, 0, 6.2832, 0.9); continue; }
      if ((x === 2 || x === 3) && (y === 1 || y === 2)) continue;
      b.box(X, Y, 6.5, 6.6, W, 3.4 + (k % 3) * 0.2, { skin: 'wood', bev: 0.9, t: ((k * 3) % 5) * 0.02 - 0.04 });
      b.box(X + 1.2, Y + 0.9, 4, 1.4, PALE, 5, { bev: 0, t: 0.02 });
      if (k % 4 === 0) b.gem(X + 3.2, Y + 4.4, 1.3, G[k % 5]!, GOLD, 6); else if (k % 4 === 1) b.ring(X + 3.2, Y + 4.2, 1.4, 0.7, GOLD, 6); else b.ball(X + 3.2, Y + 4.4, 1, 1, k % 4 === 2 ? GOLD : BONE, 6);
    }
  },
  lever: (b, f) => {
    b.box(1.4, 12.4, 13.2, 3.6, S, 2, { skin: 'stone', bev: 1 }); b.box(3, 10.4, 10, 2.8, I, 3, { bev: 0.9, skin: 'metal' }); b.box(5, 10.8, 6, 1.2, soot, 5, { bev: 0, t: -0.16 });
    const x = f ? 13.4 : 2.6; b.bar(8, 12, 1, x, 3.4, 0.7, I, 6, 0.04); b.ball(x, 2.8, 1.9, 1.9, f ? DAMASK.red! : EMBERGLASS, 7, f ? 0.1 : -0.02); b.spark(x - 0.7, 2, hex('#fff0d8')); b.ball(8, 12, 1.5, 1.5, GOLD, 7); for (const q of [3.8, 11.8]) b.dot(q, 14, IRON, 5, 0.2);
  },
  'floor-plate': (b, f) => {
    b.box(1, 13.6, 30, 2.4, S, 2, { skin: 'stone', bev: 0.8 }); const y = f ? 13.4 : 11.4; b.box(3, y, 26, f ? 1.8 : 3, I, 4, { skin: 'metal', bev: 0.8 }); b.box(5, y + 0.4, 22, 0.9, GOLD, 5, { bev: 0.3, t: f ? 0.1 : -0.08 }); for (const x of [4, 27.4]) b.dot(x, y + 0.6, M, 7, 0.2); b.cut(16, y, 16, y + 2.4, 0.2, 1);
  },
  'dusk-eye': (b, f) => {
    b.ball(8, 8, 7, 7, S, 1, 0, 0.6); b.ring(8, 8, 5.8, 1.7, C, 4, 0, 0, 6.2832); for (let a = 0.4; a < 6.6; a += 1.047) b.dot(8 + Math.cos(a) * 5.8, 8 + Math.sin(a) * 5.8, GOLD, 7, 0.2);
    if (f) { b.ball(8, 8, 4.4, 3.8, PALE, 3, 0.1); b.ball(8, 8, 2.3, 2.6, NIGHT, 6, 0.1); b.ball(8, 8, 1, 1.4, soot, 8, -0.2); b.spark(7, 6.6, hex('#ffffff')); b.spark(9, 9, hex('#c9b4ff')); } else { b.ball(8, 8, 4.4, 3.8, C, 3, -0.08); b.way([[3.8, 8.2], [6, 9.6], [8, 10.1], [10, 9.6], [12.2, 8.2]], 0.45, 0.45, soot, 6, -0.1); for (const x of [5.6, 8, 10.4]) b.bar(x, 10, 0.3, x + (x - 8) * 0.24, 12, 0.3, soot, 6); }
  },
  hatch: (b, f) => {
    b.box(0, 0, 32, 1.6, I, 3, { bev: 0.5, skin: 'metal' });
    if (f) { b.box(0, 0, 3.4, 15, DARKWOOD, 3, { skin: 'upright', bev: 0.8 }); b.box(28.6, 0, 3.4, 15, DARKWOOD, 3, { skin: 'upright', bev: 0.8 }); for (const y of [4, 11]) { b.box(-0.2, y, 3.8, 1.4, I, 5, { bev: 0.5 }); b.box(28.4, y, 3.8, 1.4, I, 5, { bev: 0.5 }); } return; }
    for (let k = 0; k < 8; k++) b.box(k * 4, 0.6, 4, 6.2, W, 2 + (k % 2) * 0.3, { skin: 'upright', bev: 0.6, t: ((k * 5) % 3) * 0.03 - 0.03 }); b.box(0, 5.6, 32, 1.4, I, 4, { bev: 0.5 }); for (const x of [4, 26]) { b.box(x, 0.2, 2.2, 6.6, I, 5, { bev: 0.5 }); b.dot(x + 0.7, 2, M, 7, 0.2); } b.ring(16, 4, 2.2, 0.9, GOLD, 6);
  },
  'lift-wheel': (b) => {
    for (const x of [0, 28.4]) b.box(x, 2, 3.6, 30, W, 2, { skin: 'upright' }); b.box(-1, 0, 34, 4, W, 4, { skin: 'wood' }); for (const x of [1.4, 30]) { b.dot(x, 1.6, IRON, 7, 0.2); b.bar(x, 5, 0.6, x + (x < 9 ? 5 : -5), 3.8, 0.6, I, 4); } b.box(14.6, 3, 2.8, 8, I, 3, { bev: 0.6 });
    cog(b, 16, 14, 7.4, 14, C, 0.2, 3); b.ball(16, 14, 2.2, 2.2, GOLD, 7); for (const x of [8.4, 23.6]) b.bar(x, 14, 0.5, x, 32, 0.5, STRAW, 2); b.box(24.4, 9, 3, 10, I, 2.4, { bev: 0.7 }); cog(b, 25.8, 21, 3, 8, I, 0.1, 4);
  },
  ropeway: (b) => {
    b.box(6, 4, 4, 60, W, 2, { skin: 'upright', bev: 1.2 }); b.box(2.6, 60, 10.8, 4, S, 3, { skin: 'stone' }); b.bar(6, 52, 1, 1.4, 61, 1, W, 2); b.bar(10, 52, 1, 14.6, 61, 1, W, 2); b.box(1, 2.4, 14, 3.4, W, 4, { skin: 'wood' }); b.ball(8, 5, 4, 4, I, 5, 0, 0.6); b.ring(8, 5, 3, 1, C, 7); b.ball(8, 5, 1, 1, GOLD, 8); for (const y of [14, 15.4, 16.8]) b.bar(5.6, y, 0.6, 10.4, y, 0.6, STRAW, 5); b.cloth(10, 18, 5.4, 8, DAMASK.red!, 3, { folds: 0.8, rag: 1.6 });
  },
  coop: (b) => {
    // 48 × 32: boards on short legs, a thatch, a round door with a plank to it.
    for (const x of [6, 39]) b.box(x, 24, 3, 8, W, 1, { skin: 'upright' }); planks(b, 5, 12, 38, 14, W, 2, 3.5); b.box(4, 25, 40, 1.8, DARKWOOD, 4, { skin: 'wood' }); roof(b, 1, 47, 0, 11.6, 24, STRAW); b.bar(20, 0, 1.2, 28, 0, 1.2, STRAW, 9, 0.06);
    b.box(12, 15, 9, 9.8, soot, 1, { bev: 0, round: 4, t: -0.12 }); b.ring(16.5, 19, 5, 1.2, DARKWOOD, 5, 0, 3.2, 6.24); b.poly([[12, 25.4], [21, 25.4], [15, 32], [5, 32]], W, 5, { skin: 'wood', bev: 0.6 }); for (let k = 0; k < 3; k++) b.bar(11.4 - k * 2.2, 27 + k * 1.8, 0.5, 19.4 - k * 2.2, 27 + k * 1.8, 0.5, DARKWOOD, 7);
    b.box(28, 15.4, 10, 7, soot, 1, { bev: 0, t: -0.1 }); for (let k = 0; k < 4; k++) b.bar(29 + k * 2.6, 15.4, 0.3, 29 + k * 2.6, 22.4, 0.3, I, 5); b.box(27.2, 14.6, 11.6, 1.2, DARKWOOD, 5); b.box(27.2, 22, 11.6, 1.2, DARKWOOD, 5); for (const [x, y] of [[30, 21], [33, 21.6], [36, 21]] as const) b.bar(x, y, 0.5, x + 1.6, y - 1.8, 0.3, STRAW, 4); b.dot(8, 27, STRAW, 4, 0.1); b.dot(25, 31, STRAW, 4, 0.1);
  },
  manger: (b) => {
    for (const x of [3, 26]) { b.bar(x, 4, 0.9, x + 4, 15.6, 0.9, W, 2); b.bar(x + 4, 4, 0.9, x, 15.6, 0.9, W, 1); } for (let k = 0; k < 13; k++) b.bar(4 + k * 1.9, 6 - ((k * 7) % 4) * 0.5, 0.5, 6 + k * 1.8 + ((k * 5) % 3 - 1) * 1.6, 0.6 + ((k * 3) % 4) * 0.6, 0.35, STRAW, 3 + (k % 2), (k % 3) * 0.05); b.poly([[1, 5.4], [31, 5.4], [27, 12.6], [5, 12.6]], W, 4, { skin: 'wood', bev: 0.8 }); b.cut(2.4, 8.8, 29.6, 8.8, 0.18, 1); b.box(0.4, 4.6, 31.2, 1.6, DARKWOOD, 6, { skin: 'wood' }); for (const x of [6, 24.6]) b.dot(x, 7, IRON, 7, 0.2);
  },
  'cat-basket': (b) => { b.ball(8, 9, 7, 2.8, DAMASK.red!, 1, 0.04, 0.4); b.ball(8, 8.8, 4.6, 1.6, WOOL, 3, 0, 0.4); for (const [y, R] of [[10.6, 7.2], [12.6, 7], [14.6, 6]] as const) { b.ring(8, y, R, 1.9, STRAW, 5, 0, 0.05, 3.1, 0.3); } for (let k = 0; k < 6; k++) b.cut(2.6 + k * 2.1, 11, 2.9 + k * 2, 15.4, 0.14, 0.8); b.way([[1.2, 9.6], [2.6, 7.2], [8, 6], [13.4, 7.2], [14.8, 9.6]], 0.9, 0.9, STRAW, 2); },
  kennel: (b) => { planks(b, 4, 13, 24, 19, W, 2, 4, true); roof(b, -0.4, 32.4, 1, 13, 16, RUSTY); b.bar(12.6, 0.8, 1.1, 19.4, 0.8, 1.1, DARKWOOD, 9); b.box(10, 18, 12, 14, soot, 1, { bev: 0, round: 5.6, t: -0.12 }); b.ring(16, 23.6, 6.6, 1.6, DARKWOOD, 5, 0, 3.14, 6.28); for (const x of [8.6, 21.8]) b.box(x, 23, 1.6, 9, DARKWOOD, 5); b.poly([[12.4, 13.6], [19.6, 13.6], [19.6, 16.8], [12.4, 16.8]], GOLDEN, 6, { bev: 0.6 }); b.bar(14, 15.2, 0.6, 18, 15.2, 0.6, BONE, 8); for (const x of [13.8, 18.2]) for (const y of [14.8, 15.7]) b.dot(x, y, BONE, 9, 0.1); b.ball(28, 30.6, 3, 1.4, S, 5); b.ball(28, 29.8, 2, 0.6, MAT.silver!, 7); for (let k = 0; k < 6; k++) b.bar(11 + k * 2, 31.6, 0.4, 12.4 + k * 1.9, 30.4, 0.3, STRAW, 4); },
  'patchwork-quilt': (b) => { b.bar(0, 1.6, 0.9, 32, 1.6, 0.9, W, 5); for (const x of [0, 32]) b.ball(x, 1.6, 1.3, 1.3, GOLD, 6); const Q = [DAMASK.red!, DAMASK.blue!, WOOL, DAMASK.green!, GOLDEN, DAMASK.violet!, LINENS, RUSTY]; for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) { const r = Q[(i * 3 + j * 5 + ((i * j) % 3)) % Q.length]!; const x = 1.4 + i * 4.9; const y = 2.4 + j * 5.4; b.box(x, y, 4.9, 5.4, r, 2 + Math.sin(i * 1.4 + j * 0.6) * 0.6, { skin: 'cloth', bev: 0.8 }); if ((i + j) % 3 === 0) { b.dot(x + 2, y + 2.4, WOOL, 5, 0.1); b.dot(x + 2.8, y + 1.6, WOOL, 5, 0.1); } else if ((i + j) % 3 === 1) b.bar(x + 1, y + 4, 0.3, x + 3.8, y + 1.2, 0.3, WOOL, 4, -0.1); } for (let k = 0; k < 15; k++) b.bar(2 + k * 2, 29.6, 0.4, 2 + k * 2, 31.2, 0.3, WOOL, 3); },
  'banner-motes': night(soot, DAMASK.violet!, (b) => { for (let k = 0; k < 34; k++) { const a = k * 2.399; const R = Math.sqrt(k) * 0.98; b.dot(8 + Math.cos(a) * R, 15 + Math.sin(a) * R * 1.4, k % 5 ? GOLDEN : EMBERGLASS, 5, 0.12 - k * 0.006); } }),
  'banner-moths': night(DAMASK.blue!, PALE, (b) => { for (const d of [-1, 1]) { b.poly([[8, 12], [8 + d * 5.6, 8.4], [8 + d * 6, 13], [8 + d * 2.4, 15.4]], PALE, 4, { bev: 0.8 }); b.poly([[8, 14], [8 + d * 4.4, 16], [8 + d * 3, 21], [8 + d * 0.8, 18]], PALE, 4, { bev: 0.8, t: -0.08 }); b.ball(8 + d * 4, 11.6, 1.1, 1.1, NIGHT, 6, 0.1); b.way([[8, 10.6], [8 + d * 1.6, 8], [8 + d * 3, 7.2]], 0.3, 0.3, PALE, 5); } b.bar(8, 11, 1, 8, 18, 0.6, soot, 6, 0.1); }),
  'banner-march': night(DAMASK.green!, GOLD, (b) => { b.poly([[5.6, 7.6], [9.6, 7.6], [9.4, 15], [12.6, 17.4], [12.6, 20], [5, 20]], DARKWOOD, 4, { bev: 1.2 }); b.box(4.8, 19.8, 8.2, 1.6, soot, 6, { bev: 0.4, t: 0.1 }); b.box(5.4, 7.4, 4.4, 1.8, GOLD, 6, { bev: 0.5 }); for (const y of [11, 13, 15]) b.bar(7, y, 0.35, 9.4, y + 0.5, 0.35, LINENS, 7); }),
  'banner-kiln': night(DAMASK.red!, EMBERGLASS, (b) => { b.poly([[3, 14], [5, 10], [6, 7], [8, 9.4], [10.4, 7], [11, 10.4], [13.6, 13.4], [13, 15.4], [9.4, 16], [9, 20], [4.4, 19]], soot, 4, { bev: 1.2, t: 0.08 }); b.dot(8.6, 11.8, EMBERGLASS, 8, 0.3); b.dot(9.4, 11.8, EMBERGLASS, 8, 0.2); for (const [x, y] of [[5, 22], [8, 23.6], [11, 21.6]] as const) b.bar(x, y, 0.8, x + 0.4, y - 2.4, 0.2, EMBERGLASS, 5, 0.1); }),
  'banner-eyes': night(DAMASK.violet!, M, (b) => { for (const [x, y, R] of [[8, 14, 4.6], [4.4, 8.4, 1.9], [11.8, 8.2, 1.7], [4.6, 20.4, 1.7], [11.6, 20.6, 2]] as const) { b.ball(x, y, R, R * 0.62, PALE, 4, 0.08, 0.6); b.ball(x, y, R * 0.46, R * 0.5, NIGHT, 6, 0.06); b.dot(x, y, soot, 9, -0.1); } }),
  'banner-nobody': night(WOOL, soot, (b) => { for (const x of [3.6, 12.4]) { b.ball(x, 10, 1.7, 2, soot, 3, 0.1); b.poly([[x - 2.2, 21], [x - 1.8, 13], [x + 1.8, 13], [x + 2.2, 21]], soot, 3, { bev: 1, t: 0.08 }); } b.after((p) => { for (let a = 0; a < 40; a++) { const u = a / 40; const x = u < 0.5 ? 8 + Math.sin(u * 12.56) * 1.9 : 8 + (u < 0.75 ? -1 : 1) * 2; const y = u < 0.5 ? 9.6 - Math.cos(u * 12.56) * 2.1 : 13 + ((u * 4) % 1) * 8; if (a % 2) p.set(Math.floor(b.X(x)), Math.floor(b.Y(y)), withAlpha(0x5a5048ff, 190)); } }); }),
  'glyph-lamp': (b, f) => {
    const n = f % 4; const on = f >= 4; b.box(2.4, 28.6, 11.2, 3.4, S, 2, { skin: 'stone', bev: 1 }); b.poly([[4, 28.6], [4.8, 15], [11.2, 15], [12, 28.6]], S, 3, { skin: 'stone', bev: 1.6 }); b.box(3, 13, 10, 2.4, S, 5, { skin: 'stone', bev: 0.8 }); b.ball(8, 11.6, 6, 2.2, C, 5, 0, 0.7); b.ball(8, 10.6, 4.6, 1, soot, 7, -0.1);
    glyph(b, 8, 21.6, n, on ? GOLDEN : M, 1, 6, on ? 0.16 : 0.02); if (on) { b.fire(8, 11, 7.4, 11, f, 4, 3 + n); b.after((p) => { for (let i = 0; i < 6; i++) p.set(Math.floor(b.X(4 + i * 1.6)), Math.floor(b.Y(13)), hex('#ffd98a')); }); } else b.way([[7.6, 10.4], [7, 8], [8, 6], [7.4, 4]], 0.35, 0.2, soot, 6, 0.12);
  },
  'glyph-mural': (b, f) => {
    // Plaster on old brick, 64 × 32: four walkers from left to right, the first of them foremost.
    b.poly([[1, 3], [20, 1], [44, 2.4], [62.4, 1], [63, 28], [47, 30.6], [22, 29.4], [2, 31]], LINENS, 1, { skin: 'stone', bev: 1.6, t: -0.12 }); b.box(3, 25, 58, 1.2, RUSTY, 3, { bev: 0.3, t: -0.04 });
    const order = ORDERS[f]!; const inks = [RUSTY, DAMASK.blue!, GREEN, DAMASK.violet!];
    [...order].forEach((ch, i) => { const x = 10 + i * 15; b.ball(x - 3.4, 14.6, 1.6, 1.9, DARKWOOD, 3, 0); b.poly([[x - 6.2, 25], [x - 5, 16.4], [x - 1.8, 16.4], [x - 0.8, 25]], inks[i]!, 3, { bev: 0.8, t: -0.04 }); b.bar(x - 3, 18, 0.7, x + 1.4, 14.6, 0.5, inks[i]!, 4); b.box(x + 0.6, 13, 2.4, 2.4, GOLDEN, 5, { bev: 0.4, t: 0.12 }); glyph(b, x + 2, 7, Number(ch), i === 0 ? EMBERGLASS : DARKWOOD, 1.05, 4, i === 0 ? 0.08 : 0); for (let k = 0; k <= i; k++) b.dot(x - 5 + k * 1.8, 27.4, DARKWOOD, 4, -0.04); });
    b.cut(26, 2, 29, 12, 0.12, 0.8); b.cut(29, 12, 27, 18, 0.1, 0.8); b.cut(52, 30, 54, 22, 0.12, 0.8);
  },
};
export { STRAW, WOOL };
