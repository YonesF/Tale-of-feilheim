/** The Hearth and the wonders, the stations, the stall, the stores, the machines and the watch (T-176). */
import { hex, withAlpha } from '../../lib/pixmap.ts';
import { ramp, type Ramp } from '../scenery/carve.ts';
import { BONE, EMBERGLASS, GOLD, IRON, STONE } from '../scenery/ramps.ts';
import type { Bench } from './bench.ts';
import { DAMASK, DEEPGLOW, GEARS, GLOW, GOLDEN, GREEN, LAND, MAT, NIGHT } from './ground.ts';
import { books, leg, lightOf, LINENS, mark, STYLES } from './sets.ts';

export type Paint = (b: Bench, f: number) => void;
const W = MAT.timber!; const S = MAT.stone!; const C = MAT.copper!; const I = MAT.iron!; const BA = MAT.basalt!; const GS = MAT.gatesteel!;
const DARKWOOD = ramp('0f0906 20120b 352014 4c2f1d 654128 82573a a3754f c79e74');
const GLASS = hex('#9ed2d6');
const TAU = Math.PI * 2;
const soot = ramp('050506 0c0c0f 16161b 222229 33333c 494954 666672 8c8c98');

/** A toothed wheel, turned by `a`. */
export function cog(b: Bench, x: number, y: number, R: number, teeth: number, r: Ramp, a: number, z = 3, hub = 0.3): void {
  b.each(x - R - 2, y - R - 2, x + R + 2, y + R + 2, (u, v, px, py) => {
    const d = Math.hypot(u - x, v - y);
    const q = Math.atan2(v - y, u - x) + a;
    const edge = R + (Math.cos(q * teeth) > 0.1 ? 1.3 : -0.4);
    if (d > edge) return;
    const spoke = Math.abs(((q * 4) / TAU) % 1) < 0.22 || Math.abs(((q * 4) / TAU) % 1) > 0.78;
    if (R > 4 && d > R * hub + 1 && d < R * 0.68 && !spoke) return;
    b.c.put(px, py, r, (z + (d > R * 0.68 ? 0.9 : 0.2) + (d < R * hub ? 1.2 : 0)) * b.S, 0.02 - (d > R - 0.6 ? 0.04 : 0));
  });
  b.dot(x - 0.5, y - 0.5, IRON, z + 3, 0.1);
}
/** Light that moves on a pane or in a slot. */
const glow = (b: Bench, x: number, y: number, w: number, h: number, r: Ramp, f: number, z = 1): void => b.each(x, y, x + w, y + h, (u, v, px, py) => b.c.put(px, py, r, z * b.S, 0.14 + Math.sin(u * 1.1 + f * 1.57) * 0.1 + Math.sin(v * 1.7 - f * 1.57) * 0.1 - ((v - y) / h) * 0.1));
const ashlars = (b: Bench, x: number, y: number, w: number, h: number, r: Ramp, z: number, high = 5): void => {
  b.box(x, y, w, h, r, z, { skin: 'stone', bev: 0.8 });
  for (let k = 0, v = y; v < y + h - 1; v += high, k++) { b.cut(x, v + high - 0.5, x + w, v + high - 0.5, 0.18, 1.2); for (let u = x + (k % 2 ? 3 : 7); u < x + w - 1; u += 8) b.cut(u, v, u, Math.min(y + h - 1, v + high - 1), 0.16, 1); }
};
export const planks = (b: Bench, x: number, y: number, w: number, h: number, r: Ramp, z: number, each = 4, up = false): void => {
  if (up) for (let u = x; u < x + w - 0.5; u += each) b.box(u, y, Math.min(each, x + w - u), h, r, z, { skin: 'upright', bev: 0.7, t: ((u * 7) % 3) * 0.02 - 0.02 });
  else for (let v = y; v < y + h - 0.5; v += each) b.box(x, v, w, Math.min(each, y + h - v), r, z, { skin: 'wood', bev: 0.7, t: ((v * 7) % 3) * 0.02 - 0.02 });
};
/** Water in a basin, its light moving. */
export const pool = (b: Bench, x: number, y: number, w: number, h: number, f: number): void => b.tint(x, y, x + w, y + h, (u, v) => { const q = Math.sin(u * 0.9 + f * 1.57 + v) > 0.72; return v - y < 1 ? hex('#cdeff0') : q ? hex('#8cc9d2') : v - y < h * 0.5 ? hex('#3f8a9e') : hex('#28627c'); });

export const WORKS: Record<string, Paint> = {
  // ── Wonders ───────────────────────────────────────────────────────────────
  hearth: (b, all) => {
    // 48 × 48, four times over, as its keeper gives to it: a fire between field stones; the iron bowl on its feet; the
    // bowl between two stones with the names cut into them; and at last the one the whole land is seen by.
    const f = all % 6;
    const stage = Math.floor(all / 6);
    const embers = (x0: number, x1: number, y: number) => b.each(x0, y, x1, y + 3, (x, _y, px, py) => { if (b.rough(px, py, 3) > -0.1) b.c.put(px, py, EMBERGLASS, 3 * b.S, 0.05 + ((x * 7 + f) % 3) * 0.06); });
    if (stage === 0) {
      for (const [x, R] of [[7, 5.6], [14, 5], [34, 5.2], [41, 5.8], [20, 4.6], [28, 4.8]] as const) b.ball(x, 46.4 - R * 0.5, R, R * 0.8, S, x > 16 && x < 32 ? 0.6 : 2, (x % 3) * 0.02 - 0.03);
      for (const [x, y, X, Y] of [[10, 44, 27, 35], [38, 44, 21, 35], [16, 45, 32, 39], [31, 45, 18, 38]] as const) { b.bar(x, y, 2.1, X, Y, 1.7, DARKWOOD, 4, -0.03); b.ball(x, y, 1.7, 1.7, W, 4.6, 0.06); }
      embers(14, 34, 41);
      for (const [x, R] of [[12, 4.4], [24, 4], [36, 4.4], [18, 3.4], [30, 3.6]] as const) b.ball(x, 47 - R * 0.6, R, R * 0.7, S, 6, 0.03);
      b.fire(24, 42, 15, 25, f, 5, 5, true); b.fire(18, 43, 7, 13, (f + 2) % 6, 5, 9); b.fire(30, 43, 8, 14, (f + 4) % 6, 5, 12);
      return;
    }
    const trim = stage === 3 ? GOLDEN : GOLD;
    const bowl = stage === 3 ? GOLD : IRON;
    for (const [x, R] of [[5, 5], [12, 6], [36, 6], [43, 5], [20, 5.4], [28, 5.6]] as const) b.ball(x, 46 - R * 0.5, R, R * 0.86, S, x > 14 && x < 34 ? 0.6 : 2, (x % 3) * 0.02 - 0.03);
    b.box(2, 45, 44, 3, S, 2.4, { skin: 'stone', bev: 1 });
    if (stage >= 2) for (const d of [-1, 1]) {
      // The standing stones: a name in each, and the names are lit.
      const x = 24 + d * 19.4;
      b.poly([[x - 4.6, 47], [x - 4, 16 + (d > 0 ? 3 : 0)], [x - 1, 11 + (d > 0 ? 2 : 0)], [x + 3.4, 14], [x + 4.6, 47]], S, 5, { skin: 'stone', bev: 1.4 });
      for (let k = 0; k < 4; k++) { const y = 20 + k * 6; b.bar(x - 1.6, y, 0.45, x - 1.6, y + 3.6, 0.45, EMBERGLASS, 8, 0.2); if (k % 2) b.bar(x - 1.6, y + 1, 0.4, x + 1.6, y + 2.6, 0.4, EMBERGLASS, 8, 0.2); else { b.bar(x - 1.6, y + 0.3, 0.4, x + 1.4, y + 1.6, 0.4, EMBERGLASS, 8, 0.2); b.bar(x + 1.4, y + 1.6, 0.4, x - 1.6, y + 2.8, 0.4, EMBERGLASS, 8, 0.2); } }
      b.box(x - 5, 43.6, 10, 1.6, trim, 6, { bev: 0.6 });
      if (stage === 3) {
        // Antlers over it, and a small lamp from each.
        b.way([[x, 13], [x - d * 1, 5], [x - d * 5, -1], [x - d * 11, -5]], 1.5, 0.6, BONE, 9, 0.04);
        for (const [p, q, X, Y] of [[-1, 5, 4, 0], [-4, 0.4, 0, -5], [-7.4, -2.6, -6, -8]] as const) b.bar(x + d * p, q, 0.9, x + d * X, Y, 0.35, BONE, 9, 0.05);
        b.bar(x + d * 3.6, 1, 0.25, x + d * 3.6, 5, 0.25, bowl, 9); b.box(x + d * 3.6 - 1.7, 5, 3.4, 4.4, GOLDEN, 10, { bev: 0.8, t: 0.12 }); b.box(x + d * 3.6 - 2.1, 4.4, 4.2, 1, trim, 11, { bev: 0.3 }); b.box(x + d * 3.6 - 2.1, 9, 4.2, 1, trim, 11, { bev: 0.3 });
      }
    }
    for (const d of [-1, 1]) b.way([[24 + d * 9, 33], [24 + d * 13, 40], [24 + d * 12, 47]], 1.5, 1.2, bowl, 6, 0.05);
    b.way([[24, 36], [24, 46]], 1.4, 1.2, bowl, 5);
    b.each(9, 26, 39, 39, (x, y, px, py) => { const u = (x - 24) / 15; const v = (y - 26) / 13; if (v > Math.sqrt(Math.max(0, 1 - u * u))) return; b.c.put(px, py, bowl, (6 + Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 5) * b.S, 0.02 - v * 0.1); });
    b.box(8, 24.6, 32, 2.8, trim, 10, { bev: 1, skin: 'metal' });
    for (let k = 0; k < 7; k++) { const x = 12.5 + k * 3.9; b.poly([[x, 29.5], [x + 1.3, 31.6], [x, 33.7], [x - 1.3, 31.6]], stage === 3 ? EMBERGLASS : GOLD, 13, { bev: 0.6 }); }
    for (const [x, y, X, Y] of [[14, 27, 28, 21], [34, 27, 20, 21], [18, 27, 26, 23]] as const) b.bar(x, y, 1.7, X, Y, 1.4, DARKWOOD, 5, -0.06);
    embers(12, 36, 24);
    const k = stage === 3 ? 1.24 : stage === 2 ? 1.1 : 1;
    b.fire(24, 27, 19 * k, 30 * k, f, 6, 5, true); b.fire(17, 27, 8 * k, 15 * k, (f + 2) % 6, 6, 9); b.fire(31, 27, 9 * k, 17 * k, (f + 4) % 6, 6, 12);
    if (stage === 3) b.fire(24, 27, 8, 20, (f + 1) % 6, 6, 20, true);
  },
  waylight: (b, f) => {
    // 16 × 48: a cairn as tall as a person with a lamp let into its head.
    let y = 47.4;
    for (const [R, h, x] of [[7.4, 7, 8], [6.4, 6, 8.6], [5.6, 6, 7.4], [5, 5.6, 8.4]] as const) { b.ball(x, y - h / 2, R, h * 0.62, S, 2, 0.02); y -= h * 0.86; }
    b.box(4.6, 25, 6.8, 2.4, S, 4, { skin: 'stone' });
    b.box(4.8, 13.6, 6.4, 11.6, GOLDEN, 1, { bev: 2, t: 0.04 });
    for (const x of [4, 11]) b.box(x, 13, 1.2, 12.4, IRON, 3, { bev: 0.4 });
    b.poly([[2.4, 13.4], [8, 6], [13.6, 13.4]], S, 3.4, { skin: 'stone' });
    b.ring(8, 5, 1.6, 0.9, IRON, 3, 0.1);
    b.fire(8, 24.6, 5, 9.4, f, 4, 3);
    b.way([[4, 31], [2.4, 35], [3.4, 40]], 0.4, 0.3, GREEN, 5); b.way([[12, 33], [13.6, 38]], 0.4, 0.3, GREEN, 5);
  },
  'well-winch': (b) => {
    // 48 × 48: the mouth of the Deep Well, a windlass and a roof over it.
    ashlars(b, 4, 33, 40, 15, S, 2);
    b.box(2, 31, 44, 3.4, S, 4, { skin: 'stone', bev: 1.2 });
    b.box(9, 34.6, 30, 0.8, S, 1, { t: -0.3, bev: 0 });
    for (const x of [8, 37]) b.box(x, 9, 3.4, 24, W, 3, { skin: 'upright' });
    b.poly([[0, 12], [24, 0], [48, 12], [46, 14.4], [24, 4], [2, 14.4]], DARKWOOD, 5, { skin: 'wood' });
    for (let k = 0; k < 5; k++) { b.cut(6 + k * 4, 11 - k * 2, 8 + k * 4, 13 - k * 2); b.cut(42 - k * 4, 11 - k * 2, 40 - k * 4, 13 - k * 2); }
    b.bar(7, 19, 2.6, 41, 19, 2.6, W, 3, 0.02);
    for (let x = 17; x < 31; x += 1.6) b.bar(x, 16.6, 0.7, x + 0.6, 21.4, 0.7, LINENS, 5, -0.05);
    b.bar(24, 21, 0.6, 24, 31, 0.6, LINENS, 2, -0.06);
    b.way([[41, 19], [45, 19], [45, 25], [47.4, 25]], 0.8, 0.8, IRON, 4, 0.08);
    for (const x of [8.8, 37.8]) b.box(x - 1, 17, 3.6, 3.6, IRON, 6, { bev: 0.8 });
    mark(b, STYLES.gatesteel, 24, 41, 3.6, 4);
  },
  gate: (b, f) => {
    // 48 × 64: two posts of gatesteel and a ring that stands open onto somewhere else.
    b.tint(8, 8, 40, 60, (x, y) => { const d = Math.hypot((x - 24) / 15.4, (y - 33) / 24.4); if (d > 1) return null; const a = Math.atan2(y - 33, x - 24); const s = Math.sin(a * 3 + d * 9 - f * 1.57) + Math.sin(a * 5 - d * 14 + f * 1.57) * 0.5; return s > 0.9 ? hex('#e6fff6') : s > 0.45 ? hex('#8ee6d6') : s > -0.2 ? hex('#3f9ea3') : s > -0.8 ? hex('#24647a') : hex('#173c56'); });
    b.ring(24, 33, 17.4, 4.4, GS, 3, 0.02, 0, TAU, 1.5);
    b.ring(24, 33, 15.2, 1.2, GLOW, 5, 0.08, 0, TAU, 1.56);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.39; b.gem(24 + Math.cos(a) * 17.6, 33 + Math.sin(a) * 26.4, 1.5, GLOW, GS, 6); }
    for (const x of [3, 39]) { b.box(x, 50, 6, 14, BA, 3, { skin: 'stone' }); b.box(x - 1.6, 60, 9.2, 4, BA, 4, { skin: 'stone' }); }
    b.box(8, 60.6, 32, 3.4, BA, 2, { skin: 'stone' });
    for (let x = 12; x < 38; x += 4) b.dot(x, 61.8, GLOW, 4, 0.12);
  },
  'road-door': (b, f) => {
    // The East Road's own door, standing in the grass with no wall to it.
    b.box(3, 4, 6, 60, STONE.cryptNear, 2, { skin: 'stone', bev: 1.6 }); b.box(39, 4, 6, 60, STONE.cryptNear, 2, { skin: 'stone', bev: 1.6 });
    for (const x of [3, 39]) for (let y = 12; y < 62; y += 9) b.cut(x, y, x + 6, y, 0.2, 1.4);
    b.poly([[1, 9], [8, 0], [40, 0], [47, 9], [39, 11], [34, 7], [14, 7], [9, 11]], STONE.cryptNear, 3, { skin: 'stone', bev: 1.6 });
    b.tint(9, 7, 39, 64, (x, y) => { const v = (y - 7) / 57; if (v < 0.13 && Math.abs(x - 24) > 10.4 + v * 40) return null; const d = Math.hypot(x - 24, (y - 42) * 1.1); const ray = Math.sin(Math.atan2(y - 42, x - 24) * 9 + f * 1.26) > 0.5 && d > 9; if (d < 6) return hex('#fffbe2'); if (d < 9) return hex('#ffe9b0'); if (y > 52) return y < 53.4 ? hex('#ffd890') : hex(y > 58 ? '#5a3338' : '#7e4a40'); const k = d / 34; return k < 0.36 ? hex(ray ? '#ffe2a0' : '#fbcb80') : k < 0.62 ? hex(ray ? '#fbcb80' : '#eaa863') : hex(ray ? '#eaa863' : '#c97f55'); });
    for (const x of [10, 38]) b.box(x - 1, 8, 1.6, 56, GOLD, 3, { bev: 0.5 });
    b.gem(24, 3.6, 2.2, EMBERGLASS, GOLD, 6);
    b.way([[4, 60], [2, 50], [5, 42], [2.4, 34]], 0.6, 0.4, GREEN, 6); b.way([[44, 62], [46, 52], [43, 46]], 0.6, 0.4, GREEN, 6);
  },

  // ── Stations ──────────────────────────────────────────────────────────────
  workbench: (b) => {
    // 48 × 32.
    for (const x of [6, 41]) { b.box(x - 2.2, 16, 4.4, 16, W, 2, { skin: 'upright' }); b.box(x - 3, 29.6, 6, 2.4, W, 3, { skin: 'wood' }); }
    b.box(5, 24, 38, 2.4, W, 1.6, { skin: 'wood' }); b.box(10, 20.6, 13, 3.6, LINENS, 2, { bev: 1, t: -0.12 }); b.bar(27, 22.6, 1.2, 38, 22.6, 1.2, W, 2);
    b.box(1, 12, 46, 4.6, W, 4, { skin: 'wood', bev: 1 });
    for (const x of [12, 24, 36]) b.cut(x, 12, x, 16, 0.16, 1);
    // A vice, a saw, a plane and a row of shavings.
    b.box(41, 7, 4, 6, I, 5, { bev: 1 }); b.box(37, 8, 2, 4.4, I, 5, { bev: 0.6 }); b.bar(39, 10, 0.6, 47.6, 10, 0.6, I, 4, 0.1);
    b.poly([[5, 11.6], [19, 7.6], [20, 9.6], [6, 12.4]], I, 5, { bev: 0.5, t: 0.08 }); b.box(18.4, 5.4, 4.6, 5, DARKWOOD, 5.6, { round: 1.4 });
    b.box(26, 8.6, 8.6, 3.4, DARKWOOD, 5, { round: 1 }); b.ball(28, 7.6, 1.3, 1.4, DARKWOOD, 6); b.bar(32, 8.6, 0.6, 33.4, 6.4, 0.5, I, 6, 0.1);
    // Tools on a board behind.
    b.box(6, 0, 28, 4.4, DARKWOOD, 0.4, { skin: 'wood' });
    for (const [x, h] of [[9, 5], [14, 6], [19, 4], [24, 6], [29, 5]] as const) { b.bar(x, 3, 0.6, x, 3 + h * 0.6, 0.6, W, 2); b.box(x - 1.2, 3 + h * 0.5, 2.4, 2.4, I, 2.4, { bev: 0.6 }); }
  },
  furnace: (b, f) => {
    // 32 × 48.
    b.poly([[2, 48], [3, 18], [9, 10], [23, 10], [29, 18], [30, 48]], S, 2, { skin: 'stone', bev: 1.6 });
    for (let k = 0; k < 7; k++) { const y = 15 + k * 4.8; b.cut(3, y, 29, y, 0.16, 1.2); for (let x = 5 + (k % 2) * 4; x < 29; x += 8) b.cut(x, y, x, y + 4.4, 0.14, 1); }
    b.box(11, 0, 10, 12, S, 1.6, { skin: 'stone' }); b.box(9.6, 0, 12.8, 2.6, S, 3, { skin: 'stone' });
    b.box(8, 25, 16, 16, soot, 0, { bev: 0, round: 6, t: -0.2 }); b.ring(16, 32.4, 8.4, 2.2, C, 4, 0, Math.PI, TAU); b.box(6.6, 32, 2.6, 9, C, 4); b.box(22.8, 32, 2.6, 9, C, 4);
    b.fire(16, 41, 13, 13, f, 4, 4); b.fire(11.4, 41, 5, 7, (f + 2) % 4, 4, 7);
    for (let x = 10; x < 23; x += 3) b.after((p) => { const X = Math.floor(b.X(x)); for (let y = Math.floor(b.Y(34)); y < b.Y(41); y++) p.put(X, y, IRON[2]!); });
    b.box(4, 41, 24, 2.6, I, 4.6, { bev: 0.8 }); b.box(1, 45, 30, 3, S, 4, { skin: 'stone' });
    b.box(12, 17, 8, 4, soot, 1, { round: 1.4, t: -0.2 }); b.after((p) => { for (let i = 0; i < 6; i++) p.put(Math.floor(b.X(13 + i)), Math.floor(b.Y(19)), EMBERGLASS[(i + f) % 2 ? 4 : 5]!); });
  },
  anvil: (b) => {
    // 32 × 16.
    b.poly([[9, 16], [10, 11], [22, 11], [23, 16]], DARKWOOD, 2, { skin: 'wood' }); b.box(9.4, 12, 13.4, 1, I, 4, { bev: 0.4 });
    b.poly([[12, 11.4], [13.6, 7], [18.4, 7], [20, 11.4]], I, 3); b.poly([[1, 2.4], [9, 2], [25, 2], [30, 3], [30, 5.6], [22, 7.4], [11, 7.4], [6, 5]], I, 4, { bev: 1.6 });
    b.box(9, 2, 21, 1.2, I, 6, { bev: 0, t: 0.18 }); b.bar(20, 1.4, 0.7, 29, -2.4, 0.7, W, 6); b.box(18, -1.4, 4.4, 3.6, I, 7, { bev: 1 });
  },
  cookfire: (b, f) => {
    // 32 × 32.
    for (const x of [4, 10, 22, 28]) b.ball(x, 29, 3.8, 2.8, S, 2, (x % 4) * 0.02);
    b.bar(7, 29, 1.6, 21, 26, 1.4, DARKWOOD, 3); b.bar(25, 29, 1.6, 11, 26, 1.4, DARKWOOD, 3.4);
    b.fire(16, 29, 14, 13, f, 4, 6); b.fire(9.4, 29, 5, 7, (f + 1) % 4, 4, 2);
    for (const d of [-1, 1]) b.bar(16 + d * 13, 31, 0.9, 16 + d * 8, 2, 0.8, W, 2.4, 0.02);
    b.bar(5, 5, 0.9, 27, 5, 0.9, W, 3);
    b.after((p) => { for (let y = b.Y(6); y < b.Y(10); y++) p.put(Math.floor(b.X(16)), Math.floor(y), IRON[(Math.floor(y) % 2) + 4]!); });
    const pot = [[1.4, 7.4, 1], [2, 6.8], [4, 7.4], [3, 6]] as const; b.turn(16, 9.6, pot, soot, 6, 0.08); b.ring(16, 10, 7, 0.8, IRON, 6, 0.1, Math.PI, TAU, 0.8);
    b.tint(10, 8.4, 22, 10, (x) => (Math.sin(x * 1.4 + f * 1.6) > 0.4 ? hex('#e8c07a') : hex('#a86a38')));
  },
  alembic: (b, f) => {
    // 32 × 32.
    b.box(2, 25, 28, 3, W, 3, { skin: 'wood' }); for (const x of [5, 27]) b.box(x - 1.4, 27, 2.8, 5, W, 2, { skin: 'upright' });
    b.ring(9, 21, 3, 1, I, 3, 0.05); b.bar(6, 24.6, 0.6, 12, 24.6, 0.6, I, 3);
    b.turn(9, 8, [[1, 2.2], [3, 1.4], [1.4, 1.8]], C, 2); b.glass(3.6, 12, 11, 11, GLASS, 90, 5.4); b.tint(4.4, 17.4, 13.8, 22.4, (x, y) => (Math.hypot((x - 9) / 5, (y - 17) / 5.4) < 1 ? (Math.sin(x * 2 + y + f * 1.6) > 0.7 ? hex('#d8ffc0') : hex('#5fae5e')) : null));
    b.way([[9, 8.4], [13, 4.6], [19, 7], [23, 14]], 1.2, 0.8, C, 4, 0.02);
    b.glass(18.6, 14, 9, 10.6, GLASS, 90, 3); b.tint(19.4, 19, 27, 24, (x) => (Math.sin(x * 1.7 - f * 1.6) > 0.6 ? hex('#ffd8ff') : hex('#8a5ab4'))); b.after((p) => p.put(Math.floor(b.X(23)), Math.floor(b.Y(15 + f)), hex('#c8a0f0')));
    b.fire(9, 25, 4, 4, f, 4, 3); b.turn(29.6, 19, [[1, 0.8], [5, 1.5]], GREEN, 3); books(b, 13.4, 18, 25, 5, 2);
  },
  loom: (b) => {
    // 32 × 48.
    for (const x of [2.4, 26.4]) b.box(x, 2, 3.4, 46, W, 3, { skin: 'upright' }); for (const y of [2, 38]) b.box(1, y, 30, 3.2, W, 4, { skin: 'wood' }); b.box(0, 45.4, 9, 2.6, W, 4); b.box(23, 45.4, 9, 2.6, W, 4);
    b.bar(4, 8, 1.6, 28, 8, 1.6, DARKWOOD, 4); b.bar(4, 34, 1.8, 28, 34, 1.8, DARKWOOD, 4);
    for (let x = 6; x < 26; x += 1.6) b.bar(x, 9, 0.3, x, 33, 0.3, LINENS, 1.4, x % 3 < 1.6 ? 0.05 : -0.05, true);
    b.each(6, 21, 26, 34, (x, y, px, py) => { const u = Math.abs(((x - 6) % 10) - 5); const v = Math.abs(((y - 21) % 8) - 4); const r = u + v * 1.2 < 3 ? GOLD : u + v * 1.2 < 4.6 ? DAMASK.blue! : DAMASK.red!; b.c.put(px, py, r, (2.4 + ((Math.floor(px) + Math.floor(py)) % 2) * 0.4) * b.S, 0.02); });
    b.box(4, 18, 24, 1.8, W, 4.6, { bev: 0.6 }); b.poly([[12, 16], [15, 15], [20, 16], [15, 17.4]], DARKWOOD, 6); b.ball(9, 41.6, 2.4, 2.4, DAMASK.red!, 5); b.ball(14, 42, 2, 2, DAMASK.blue!, 5);
  },
  jeweller: (b) => {
    // 32 × 32.
    leg(b, STYLES.gilded, 4, 16, 32, 2.6, -1); leg(b, STYLES.gilded, 28, 16, 32, 2.6, 1); b.box(3, 14, 26, 5, DARKWOOD, 2, { skin: 'wood' }); for (const x of [8, 16, 24]) b.ball(x, 16.6, 0.9, 0.9, GOLD, 5);
    b.box(1, 11.4, 30, 3, DARKWOOD, 4, { skin: 'wood', bev: 1 }); b.box(4, 10.4, 15, 1.2, DAMASK.blue!, 5, { bev: 0.4 });
    for (const [x, r] of [[6, MAT.crimson!], [10, GLOW], [14, NIGHT], [17, GOLDEN]] as const) b.gem(x, 9.6, 1.2, r, undefined, 6);
    b.way([[25, 11], [27, 4], [22, 1.4]], 0.8, 0.7, GOLD, 4); b.ring(20, 2.6, 2.8, 1, GOLD, 5, 0.04); b.glass(17.6, 0.2, 4.8, 4.8, GLASS, 120, 2.4); b.box(24, 10, 5, 1.6, GOLD, 5);
  },
  kiln: (b, f) => {
    // 32 × 32: a round clay oven.
    b.each(2, 5, 30, 32, (x, y, px, py) => { const u = (x - 16) / 14; const v = (y - 19) / (y < 19 ? 14 : 40); const d = u * u + v * v; if (d > 1) return; b.c.put(px, py, LAND.kiln, (2 + Math.sqrt(1 - d) * 7) * b.S + b.rough(px, py, 5), 0.04); });
    for (const y of [12, 18, 24]) b.cut(4, y, 28, y + 0.6, 0.1, 0.8); b.box(13, 0, 6, 7, LAND.kiln, 3, { skin: 'stone' }); b.box(12, 0, 8, 2, LAND.kiln, 4.6);
    b.box(10, 18, 12, 11, soot, 1, { round: 5, bev: 0, t: -0.2 }); b.ring(16, 23.6, 6.6, 1.8, BA, 6, 0.04, Math.PI, TAU); b.fire(16, 29, 9, 9, f, 4, 8); b.box(8, 29, 16, 3, BA, 6, { skin: 'stone' }); b.box(1, 30, 30, 2, S, 3, { skin: 'stone' });
  },
  tinker: (b) => {
    // 48 × 32.
    for (const x of [5, 41]) b.box(x, 15, 3, 17, I, 2); b.box(4, 26, 40, 2, I, 2); b.box(1, 12, 46, 4, C, 4, { skin: 'metal' }); for (let x = 3; x < 46; x += 5) b.dot(x, 13.4, C, 6, 0.24);
    cog(b, 14, 22, 5, 9, GEARS, 0.2, 4); cog(b, 23, 21, 3.6, 7, I, 0.5, 4); cog(b, 33, 5, 5, 9, GEARS, 0, 4); b.box(4, 3, 12, 9.4, DARKWOOD, 3, { skin: 'wood' }); for (const y of [3.6, 7.8]) { b.box(5, y, 10, 3.4, DARKWOOD, 4.6, { bev: 0.6 }); b.dot(9.6, y + 1.2, GEARS, 7, 0.2); }
    b.way([[20, 12], [20, 5], [26, 1.4]], 0.9, 0.7, GEARS, 4); b.ball(27, 2, 1.8, 1.2, GEARS, 5); b.spark(27, 3.4, hex('#fff4c0')); b.bar(36, 11, 0.7, 45, 8, 0.6, I, 6, 0.1); b.box(43, 6.4, 3, 3, W, 6);
  },
  scriptorium: (b) => {
    // 32 × 32: a sloped desk, a quill, and a candle that has been moved closer.
    for (const x of [4, 25]) b.box(x, 18, 3, 14, DARKWOOD, 2, { skin: 'upright' }); b.box(4, 27, 24, 2, DARKWOOD, 2, { skin: 'wood' }); b.box(2, 15, 28, 5, DARKWOOD, 3, { skin: 'wood' });
    b.poly([[2, 15], [5, 5], [27, 5], [30, 15]], W, 4, { skin: 'wood', bev: 1.2 }); b.poly([[7, 13.6], [9, 6], [15.6, 6.6], [16, 14]], LINENS, 5.4, { bev: 0.6, t: 0.08 }); b.poly([[16, 14], [16.4, 6.6], [23, 6], [25, 13.6]], LINENS, 5.4, { bev: 0.6, t: 0.02 });
    for (const y of [8, 10, 12]) { b.cut(9.4, y, 14.6, y + 0.4, 0.2, 0.2); b.cut(17.4, y + 0.4, 22.6, y, 0.2, 0.2); }
    b.way([[24, 11], [27, 5], [30, -1]], 0.5, 1, LINENS, 7, 0.08); b.turn(28, 11.6, [[1, 1], [2.4, 1.6]], NIGHT, 6); b.box(3, 0.6, 2.2, 5, LINENS, 6, { t: 0.08 }); b.fire(4, 1, 2.6, 4.6, 1, 4, 2); b.box(2, 5, 4.6, 1.4, GOLD, 6);
  },
  deepforge: (b, f) => {
    // 48 × 48: a forge that burns with what is under the world.
    b.poly([[3, 48], [5, 24], [12, 14], [36, 14], [43, 24], [45, 48]], BA, 2, { skin: 'stone', bev: 1.8 });
    for (const [x, y] of [[8, 8], [13, 3], [18, 0], [27, 1], [32, 4], [37, 9]] as const) b.box(x, y, 4.6, 26 - y * 0.6, BA, 3, { skin: 'stone', bev: 1.2, t: (x % 3) * 0.02 - 0.02 });
    b.box(11, 24, 26, 18, soot, 0, { round: 9, bev: 0, t: -0.2 }); b.ring(24, 33, 13, 2.8, GS, 5, 0.03, Math.PI, TAU); for (const x of [10, 35.4]) b.box(x, 33, 2.8, 11, GS, 5);
    for (let k = 0; k < 5; k++) { const a = Math.PI + ((k + 0.5) / 5) * Math.PI; b.gem(24 + Math.cos(a) * 13, 33 + Math.sin(a) * 13, 1.2, GLOW, undefined, 8); }
    b.fire(24, 43, 20, 19, f, 4, 11); lightOf(b, STYLES.gatesteel, 24, 43, 9, 11, f, 4); b.box(6, 43, 36, 5, BA, 5, { skin: 'stone' }); b.way([[9, 46], [18, 45], [27, 46.6], [39, 45]], 0.5, 0.4, EMBERGLASS, 7, 0.06);
  },

  // ── The stall ─────────────────────────────────────────────────────────────
  counter: (b) => {
    // 48 × 32.
    b.box(2, 14, 44, 18, DARKWOOD, 2, { skin: 'wood' }); for (const x of [4, 18.4, 32.8]) { b.box(x, 17, 11.6, 13, W, 3, { skin: 'upright', bev: 1.6 }); b.poly([[x + 5.8, 19.4], [x + 8.6, 23.5], [x + 5.8, 27.6], [x + 3, 23.5]], GOLD, 4, { bev: 0.8 }); }
    b.box(0, 10.6, 48, 4, W, 5, { skin: 'wood', bev: 1.2 }); b.box(0, 14, 48, 1, DARKWOOD, 2, { bev: 0, t: -0.2 });
    // Scales, a ledger, a bell, and a lamp for people who only come at night.
    b.bar(9, 10, 0.6, 9, 2, 0.6, GOLD, 5); b.bar(4, 3, 0.5, 14, 2.4, 0.5, GOLD, 5); for (const [x, y] of [[4, 7], [14, 6]] as const) { b.bar(x, 3, 0.25, x - 1.6, y, 0.25, GOLD, 4); b.bar(x, 3, 0.25, x + 1.6, y, 0.25, GOLD, 4); b.ball(x, y + 0.4, 2.4, 1, GOLD, 5); } b.box(7, 9.4, 4, 1.4, GOLD, 6);
    b.poly([[19, 10.8], [20, 8.4], [28.6, 8.4], [29.6, 10.8]], LINENS, 6, { t: 0.08 }); b.ball(33.6, 9, 2, 1.8, GOLD, 6, 0.06); b.dot(33.2, 6.6, GOLD, 8, 0.2);
    b.box(39, 1, 6, 9, GOLDEN, 5, { bev: 1.6, t: 0.06 }); for (const x of [38.6, 44.4]) b.box(x, 0.6, 1, 10, IRON, 7, { bev: 0.4 }); b.turn(42, -2, [[1, 1], [1.8, 3.6]], IRON, 7);
  },
  'shelf-plain': (b) => { b.box(2, 4, 28, 26, DARKWOOD, -1, { bev: 0, t: -0.16 }); for (const x of [0.6, 28.4]) b.box(x, 0, 3, 32, W, 3, { skin: 'upright' }); for (const y of [14, 28.6]) b.box(0.6, y, 30.8, 2.4, W, 4, { skin: 'wood' }); b.box(0, 0, 32, 2.6, W, 4, { skin: 'wood' }); },
  'shelf-iron': (b) => { for (const x of [1.4, 28.6]) b.bar(x + 0.6, 1, 1, x + 0.6, 47, 1, I, 3, 0.05); for (const y of [15, 30, 45]) { b.box(0.6, y, 30.8, 2, W, 3, { skin: 'wood' }); b.box(0.6, y + 1.6, 30.8, 1, I, 4, { bev: 0.4 }); } b.way([[2, 3], [9, 0.6], [16, 4], [23, 0.6], [30, 3]], 0.7, 0.7, I, 3, 0.05); b.ring(16, 6.6, 2, 0.8, I, 3, 0.06); for (const x of [2, 30]) b.ball(x, 1, 1.5, 1.5, I, 4, 0.1); },
  'shelf-gold': (b) => { b.box(1.6, 3, 28.8, 43, DAMASK.violet!, -1, { bev: 0, skin: 'cloth', t: -0.05 }); for (const x of [0.4, 28.4]) b.turn(x + 1.6, 3, [[2, 1.8], [40, 1.2], [3, 2]], GOLD, 3); for (const y of [16, 30.6, 45]) { b.box(0.6, y, 30.8, 1.4, GOLD, 5, { bev: 0.5 }); } b.box(0, 0, 32, 3.6, GOLD, 5, { bev: 1.2 }); b.gem(16, 1.8, 1.7, MAT.crimson!, GOLD, 7); b.glass(3.4, 3.6, 25, 41, GLASS, 26); },
  plinth: (b) => { b.box(1, 26, 14, 6, MAT.obsidian!, 3, { skin: 'gem' }); b.turn(8, 13, [[1.4, 6.4, 1], [2, 5], [8.6, 4.2], [2, 5.4]], MAT.obsidian!, 3); b.cloth(2.4, 11.6, 11.2, 5, DAMASK.violet!, 6, { folds: 2.4, hem: GOLD }); b.ball(8, 11.6, 5.4, 1.4, DAMASK.violet!, 8, 0.08); mark(b, STYLES.obsidian, 8, 21.6, 2, 8); },
  'shop-sign': (b) => { b.bar(1, 3, 0.8, 15, 3, 0.8, IRON, 2, 0.06); b.way([[2, 3], [5, 6], [2, 9]], 0.5, 0.4, IRON, 2, 0.05); for (const x of [4, 12]) b.bar(x, 3, 0.35, x, 9, 0.35, IRON, 2, 0.1); b.box(1.4, 8.4, 13.2, 16, W, 2.4, { skin: 'wood', bev: 1.4, round: 2 }); b.ring(8, 16.4, 4.4, 1, GOLD, 4); mark(b, STYLES.ember, 8, 16.6, 2.6, 5); },
  till: (b) => { b.box(2, 6, 12, 9.6, DARKWOOD, 2, { skin: 'wood', bev: 1.2 }); b.box(1, 13.6, 14, 2.4, GOLD, 3, { bev: 0.8 }); b.box(3.4, 8, 9.2, 4.4, GOLD, 4, { bev: 1 }); b.dot(7.6, 9.8, IRON, 6, -0.2); b.poly([[3, 6.4], [5, 2.4], [11, 2.4], [13, 6.4]], GOLD, 3, { bev: 1 }); for (const x of [5, 8, 11]) b.dot(x - 0.4, 4, IRON, 6, 0.1); },
  'keepsake-table': (b) => { b.turn(16, 14, [[2, 3], [3, 2], [2, 3.6], [6, 2], [2, 4], [3, 8.6]], DARKWOOD, 2); b.cloth(2, 11, 28, 12, DAMASK.violet!, 4, { folds: 5, hem: GOLD, rag: 1 }); b.ball(16, 11, 14.4, 2, DAMASK.violet!, 6, 0.08); b.box(5, 5, 1.6, 6, LINENS, 7, { t: 0.1 }); b.fire(5.8, 5.4, 2.6, 4.6, 1, 4, 5); b.ring(14, 8, 2.2, 0.9, GOLD, 8); b.box(20, 4.4, 5.6, 6.4, GOLD, 7, { bev: 1 }); b.box(21, 5.4, 3.6, 4.4, NIGHT, 7.6, { bev: 0.6, t: 0.1 }); b.ball(28, 10, 1.4, 1.2, MAT.bone!, 8); },

  // ── Stores ────────────────────────────────────────────────────────────────
  crate: (b) => { b.box(0.6, 0.6, 14.8, 15.4, W, 1.4, { skin: 'wood', bev: 0.8 }); for (const y of [5.4, 10.4]) b.cut(1, y, 15, y, 0.18, 1); for (const y of [0.4, 13]) b.box(0.4, y, 15.2, 2.8, W, 3, { skin: 'wood', bev: 0.8 }); for (const x of [0.4, 12.8]) b.box(x, 0.4, 2.8, 15.4, W, 3.4, { skin: 'upright', bev: 0.8 }); b.way([[3, 12.6], [13, 3.4]], 1.1, 1.1, W, 3, 0.03); for (const [x, y] of [[1.2, 1.2], [13.6, 1.2], [1.2, 14], [13.6, 14]] as const) b.dot(x, y, IRON, 6, 0.2); },
  barrel: (b) => { b.each(1, 0.4, 15, 16, (x, y, px, py) => { const v = (y - 0.4) / 15.6; const R = 5.8 + Math.sin(v * Math.PI) * 1.4; const u = (x - 8) / R; if (Math.abs(u) > 1) return; b.c.put(px, py, W, (1 + Math.sqrt(1 - u * u) * 5 + (Math.abs(((x * 1) % 2.8) - 1.4) < 0.4 ? -0.7 : 0)) * b.S, 0); }); for (const y of [2.4, 6.6, 11.4]) b.each(1, y, 15, y + 1.3, (x, v, px, py) => { const q = v / 15.6; const R = 6 + Math.sin(q * Math.PI) * 1.4; const u = (x - 8) / R; if (Math.abs(u) <= 1) b.c.put(px, py, IRON, (2.4 + Math.sqrt(1 - u * u) * 5) * b.S, 0.06); }); b.ball(8, 1, 5, 1, W, 5, 0.1); },
  icebox: (b) => { b.box(1, 2, 30, 14, MAT.silver!, 2, { skin: 'metal', bev: 1.4 }); b.box(0.4, 1, 31.2, 3, W, 4, { skin: 'wood' }); for (const x of [2.6, 16.8]) b.box(x, 5.4, 12.6, 9, LAND.frost, 3, { bev: 1.4 }); for (const x of [13.4, 17.6]) b.box(x, 8, 1.2, 3, GOLD, 5, { bev: 0.4 }); for (const x of [4, 9, 14, 20, 25]) b.poly([[x, 4], [x + 1, 4], [x + 0.5, 6 + (x % 3)]], LAND.frost, 6, { bev: 0, t: 0.34 }); b.ball(8, 1, 5, 1.6, LAND.frost, 5, 0.4); },
  'arms-rack': (b) => { for (const y of [6, 24]) b.box(1, y, 30, 3, DARKWOOD, 2, { skin: 'wood' }); b.bar(6, 2, 0.9, 6, 30, 0.7, I, 4, 0.1); b.box(3.4, 20, 5.2, 1.6, GOLD, 5); b.bar(6, 21, 0.8, 6, 27, 0.8, DARKWOOD, 5); b.bar(15, 1, 0.6, 15, 31, 0.6, W, 4); b.poly([[15, 1], [20, 3], [21, 8], [15, 10]], I, 5, { bev: 1 }); b.bar(25, 5, 0.6, 25, 31, 0.6, W, 4); b.poly([[25, -1], [27, 4], [25, 7], [23, 4]], I, 5, { bev: 0.8, t: 0.05 }); },
  'hopper-chest': (b) => { b.box(1, 6, 14, 10, C, 2, { skin: 'metal' }); b.poly([[0.6, 1], [15.4, 1], [12, 7], [4, 7]], C, 3, { bev: 1.2 }); b.box(2, 1, 12, 1.6, soot, 2, { bev: 0, t: -0.2 }); b.box(5.4, 9, 5.2, 4, GEARS, 4); b.dot(7.6, 10.4, IRON, 6, 0); for (const x of [2, 13]) b.dot(x, 14, C, 5, 0.24); },

  // ── Machines ──────────────────────────────────────────────────────────────
  windwheel: (b, f) => {
    // 48 × 64.
    for (const d of [-1, 1]) b.bar(24 + d * 11, 63, 1.4, 24 + d * 2, 24, 1.1, W, 2, d < 0 ? 0.03 : -0.05); for (const y of [34, 44, 54]) b.box(24 - (y - 20) * 0.24 - 1.4, y, (y - 20) * 0.48 + 2.8, 1.8, W, 2.6, { skin: 'wood' }); b.box(9, 61, 30, 3, W, 3, { skin: 'wood' });
    const a0 = (f / 4) * (TAU / 6); for (let k = 0; k < 6; k++) { const a = a0 + (k * TAU) / 6; const c = Math.cos(a); const s = Math.sin(a); b.bar(24, 21, 0.9, 24 + c * 21, 21 + s * 21, 0.6, W, 5); b.poly([[24 + c * 5 - s * 0.6, 21 + s * 5 + c * 0.6], [24 + c * 21 - s * 0.6, 21 + s * 21 + c * 0.6], [24 + c * 20 - s * 6.4, 21 + s * 20 + c * 6.4], [24 + c * 7 - s * 4, 21 + s * 7 + c * 4]], LINENS, 4, { bev: 0.8, skin: 'cloth', t: -s * 0.06 - 0.02 }); for (const q of [10, 15]) b.cut(24 + c * q, 21 + s * q, 24 + c * q - s * 5, 21 + s * q + c * 5, 0.14, 0.6); }
    b.ball(24, 21, 3.2, 3.2, GEARS, 7); b.dot(23.4, 20.2, GEARS, 11, 0.2); cog(b, 24, 52, 5, 9, GEARS, a0 * 2, 5);
  },
  waterwheel: (b, f) => {
    // 48 × 48.
    const a0 = (f / 4) * (TAU / 10); b.ring(24, 24, 20, 2.2, W, 3, -0.02); b.ring(24, 24, 15, 1.4, DARKWOOD, 3);
    for (let k = 0; k < 10; k++) { const a = a0 + (k * TAU) / 10; const c = Math.cos(a); const s = Math.sin(a); if (k % 2 === 0) b.bar(24, 24, 1, 24 + c * 20, 24 + s * 20, 0.9, W, 4, 0.02); b.poly([[24 + c * 16 - s * 1, 24 + s * 16 + c * 1], [24 + c * 23.4 - s * 1, 24 + s * 23.4 + c * 1], [24 + c * 23.4 + s * 1.6, 24 + s * 23.4 - c * 1.6], [24 + c * 16 + s * 1.6, 24 + s * 16 - c * 1.6]], DARKWOOD, 5, { bev: 0.6 }); }
    b.ball(24, 24, 3.4, 3.4, I, 7); cog(b, 24, 24, 5, 8, GEARS, a0, 6, 0.5); for (const x of [2, 42]) b.box(x, 28, 4, 20, W, 1, { skin: 'upright' }); b.tint(4, 41, 44, 48, (x, y) => (Math.sin(x * 0.7 + f * 1.57) + y * 0.3 > 13.6 ? withAlpha(hex('#9fd8dc'), 190) : withAlpha(hex('#3f8a9e'), 90)));
  },
  boiler: (b, f) => {
    // 32 × 48.
    b.box(3, 14, 26, 26, C, 2, { skin: 'metal', bev: 3, round: 5 }); for (const y of [18, 27, 36]) { b.box(3, y, 26, 1.6, GEARS, 5, { bev: 0.5 }); for (let x = 5; x < 28; x += 4) b.dot(x, y + 0.2, GEARS, 7, 0.2); }
    b.box(8, 29, 16, 9, soot, 3, { round: 2, bev: 0, t: -0.2 }); b.box(7, 28, 18, 1.6, I, 6); b.fire(16, 38, 12, 8, f, 4, 5); for (const x of [10, 14, 18, 22]) b.after((p) => { for (let y = Math.floor(b.Y(29.6)); y < b.Y(38); y++) p.put(Math.floor(b.X(x)), y, IRON[3]!); });
    b.box(2, 39, 28, 9, S, 3, { skin: 'stone' }); b.cut(2, 43.4, 30, 43.4); b.box(20, 0, 6, 15, C, 2); b.box(18.8, 0, 8.4, 2.4, GEARS, 4); b.ring(10, 22, 3.4, 1.2, GEARS, 6); b.ball(10, 22, 2.6, 2.6, LINENS, 5, 0.1); b.after((p) => { const a = -2.4 + (f % 2) * 0.3; for (let q = 0; q < 2.4 * b.S; q++) p.put(Math.floor(b.X(10) + Math.cos(a) * q), Math.floor(b.Y(22) + Math.sin(a) * q), hex('#8a2a2a')); });
    b.tint(17, -9, 29, 0, (x, y) => { const v = (0 - y) / 9; const d = Math.hypot(x - 23 - Math.sin(v * 5 + f * 1.57) * 2, 0) / (2 + v * 3.4); return d < 1 && Math.sin(x * 2 + y * 3 + f * 3) > v * 1.4 - 0.7 ? withAlpha(hex('#c8c4cc'), Math.round(150 - v * 90)) : null; });
  },
  'auto-smelter': (b, f) => {
    // 32 × 32.
    b.box(2, 8, 28, 22, I, 2, { skin: 'metal', bev: 2, round: 3 }); b.poly([[8, 1], [24, 1], [20, 8], [12, 8]], C, 3); b.box(9, 1, 14, 1.4, soot, 4, { bev: 0, t: -0.2 }); glow(b, 7, 14, 12, 8, EMBERGLASS, f, 1); b.box(6, 13, 14, 1.4, I, 5); b.box(6, 21.6, 14, 1.4, I, 5); for (const x of [6, 12.4, 18.6]) b.box(x, 13, 1.4, 10, I, 5, { bev: 0.4 });
    cog(b, 25, 17, 3.6, 8, GEARS, f * 0.2, 5); b.box(1, 28, 30, 4, BA, 3, { skin: 'stone' }); b.box(9, 25, 10, 3.4, GEARS, 5); b.box(26, 24, 6, 3, C, 4);
  },
  drill: (b, f) => {
    // 32 × 48.
    for (const x of [2, 26.6]) b.box(x, 4, 3.4, 44, I, 2); b.box(1, 2, 30, 4, I, 4); b.box(7, 8, 18, 12, C, 3, { skin: 'metal', bev: 1.6, round: 2 }); cog(b, 16, 14, 5, 9, GEARS, f * 0.17, 5); for (const x of [8.6, 22.4]) b.dot(x, 9.4, C, 6, 0.24);
    b.box(14, 20, 4, 8, I, 3); const y0 = 27 + (f % 2); b.each(8, y0, 24, 47, (x, y, px, py) => { const v = (y - y0) / 20; const R = 7.4 * (1 - v) + 0.4; const u = (x - 16) / R; if (Math.abs(u) > 1) return; const g = Math.sin((x - 16) * 0.5 + (y - f * 1.6) * 1.1); b.c.put(px, py, I, (2 + Math.sqrt(1 - u * u) * R * 0.8 + g * 1.2) * b.S, 0.05 + g * 0.05); }); for (const x of [1, 25]) b.box(x, 45.4, 6, 2.6, BA, 4, { skin: 'stone' });
  },
  harvester: (b, f) => {
    // 32 × 32.
    b.box(8, 12, 18, 12, C, 3, { skin: 'metal', bev: 1.8, round: 2 }); b.box(10, 5, 9, 8, W, 2, { skin: 'wood' }); b.box(11.4, 7, 6, 4, soot, 3, { bev: 0, t: -0.15 }); cog(b, 9, 26, 5, 8, I, f * 0.2, 5); cog(b, 23, 26, 5, 8, I, f * 0.2 + 0.3, 5); b.way([[25, 14], [30, 11], [31, 6]], 1, 0.8, GEARS, 4);
    const a = -0.6 + Math.sin((f / 4) * TAU) * 0.4; for (const q of [0, 0.5]) b.way([[8, 17], [3, 17 + (a + q) * 6], [-2, 19 + (a + q) * 8]], 0.9, 0.4, I, 5, 0.1); b.gem(22, 16, 1.5, EMBERGLASS, GEARS, 6); for (const x of [12, 16]) b.dot(x, 20, C, 6, 0.24);
  },
  sprinkler: (b, f) => { b.box(3, 13, 10, 3, C, 3, { bev: 0.8 }); b.turn(8, 4, [[1.6, 2.4, 0.6], [2, 1.4], [3, 2.6], [3, 1.6]], C, 3); b.box(3, 4.4, 10, 1.4, GEARS, 5, { bev: 0.4 }); b.after((p) => { for (let k = 0; k < 10; k++) { const d = k % 2 ? 1 : -1; const v = ((k * 0.37 + f / 4) % 1); const x = 8 + d * (3 + v * 13); const y = 4.6 - Math.sin(v * Math.PI) * 6 + v * v * 9; p.set(Math.floor(b.X(x)), Math.floor(b.Y(y)), v < 0.5 ? hex('#d6f2f4') : hex('#7cc0cc')); } }); },
  mill: (b, f) => {
    // 32 × 32.
    b.box(3, 22, 26, 10, W, 2, { skin: 'wood', bev: 1.2 }); for (const x of [10, 21]) b.cut(x, 22, x, 32); b.box(5, 16, 22, 6, S, 4, { skin: 'stone', bev: 2, round: 2 }); b.box(6, 10, 20, 6, S, 4.6, { skin: 'stone', bev: 2, round: 2, t: 0.04 }); for (let k = 0; k < 5; k++) { const x = 7 + ((k * 4.4 + f * 1.1) % 19); b.cut(x, 11, x, 15, 0.18, 1); }
    b.poly([[9, 1], [23, 1], [18, 9.6], [14, 9.6]], W, 4, { skin: 'wood' }); b.ball(16, 1.6, 5.6, 1.2, GOLDEN, 5, -0.06); b.way([[26, 13], [31, 12], [31, 8]], 0.8, 0.8, I, 5); b.poly([[1, 24], [6, 23], [6, 26], [1, 28]], W, 4); b.ball(2, 30, 3, 2, LINENS, 4, 0.14);
  },
  crusher: (b, f) => {
    // 32 × 48.
    b.box(2, 38, 28, 10, BA, 3, { skin: 'stone' }); b.box(5, 34, 22, 5, I, 4, { bev: 1.4 }); for (const x of [2.6, 26]) b.box(x, 2, 3.4, 37, I, 3); b.box(1, 0.6, 30, 4, I, 5); for (const x of [4, 10, 16, 22, 28]) b.dot(x - 0.5, 2, I, 7, 0.26);
    const y = [8, 14, 21, 12][f]!; b.box(14, 4, 4, y - 2, I, 2); b.box(7, y, 18, 12, BA, 5, { skin: 'stone', bev: 1.8 }); b.box(6, y + 1, 20, 2, GEARS, 7, { bev: 0.6 }); mark(b, STYLES.basalt, 16, y + 7, 2.6, 7); if (f === 2) for (let k = 0; k < 7; k++) b.spark(4 + k * 4, 31 - (k % 3) * 3, hex('#ffd890')); else b.ball(16, 33, 4, 2.4, S, 5);
  },
  hopper: (b) => { b.poly([[0.6, 1], [15.4, 1], [10.4, 10], [5.6, 10]], I, 2, { bev: 1.4 }); b.box(1.4, 1, 13.2, 1.8, soot, 2, { bev: 0, t: -0.2 }); b.box(0.4, 0.4, 15.2, 1.4, GEARS, 4, { bev: 0.4 }); b.box(6, 9.6, 4, 6.4, C, 3); b.box(5, 12, 6, 1.6, GEARS, 5, { bev: 0.5 }); },
  assembler: (b, f) => {
    // 32 × 32.
    b.box(1, 20, 30, 12, GS, 2, { skin: 'metal', bev: 1.6 }); for (const x of [4, 13, 22]) b.box(x, 23, 6, 5, soot, 3, { bev: 0.6, t: -0.1 }); b.box(0.6, 17.6, 30.8, 3.2, I, 5, { bev: 0.8 }); for (let x = 1; x < 30; x += 3) b.cut(x + ((f * 0.8) % 3), 18, x + ((f * 0.8) % 3), 20, 0.16, 0.8);
    const h = [0, 3, 6, 3][f]!; for (const [x, d] of [[7, 1], [25, -1]] as const) { b.box(x - 1.6, 2, 3.2, 16, I, 3); b.way([[x, 5], [x + d * 5, 5], [x + d * 6, 9 + h]], 1.1, 0.8, GEARS, 5); b.ball(x, 5, 2, 2, GEARS, 6); } b.box(13.6, 13.6, 4.8, 4, GOLDEN, 6, { bev: 1 }); for (const x of [6, 15, 24]) b.dot(x, 25, GLOW, 6, 0.1 + ((f + x) % 2) * 0.1); if (f === 2) { b.spark(12.6, 14, hex('#fff6d0')); b.spark(19.4, 12.6, hex('#fff6d0')); }
  },
  'soul-lure': (b, f) => {
    // 32 × 48: a cage with a light in it that says a name over and over.
    b.box(3, 42, 26, 6, MAT.obsidian!, 3, { skin: 'gem' }); b.box(6, 38, 20, 4.4, MAT.obsidian!, 4, { skin: 'gem' }); b.tint(6, 6, 26, 40, (x, y) => { const d = Math.hypot((x - 16) / 8, (y - 24) / 13); const s = d + Math.sin(x * 0.8 + y * 0.5 - f * 1.57) * 0.12; return s < 0.25 ? hex('#ffffff') : s < 0.42 ? hex('#e6dcff') : s < 0.62 ? withAlpha(hex('#b49af0'), 220) : s < 0.9 ? withAlpha(hex('#6b55c8'), 120) : null; });
    for (const d of [-1, -0.4, 0.4, 1]) b.way([[16, 4], [16 + d * 9, 12], [16 + d * 10, 26], [16 + d * 8, 39]], 0.8, 0.8, IRON, 5, d < 0 ? 0.07 : -0.02); for (const y of [13, 26]) b.ring(16, y, 9.6, 1, IRON, 6, 0.05, 0, Math.PI, 0.22); b.turn(16, 0, [[2, 1], [2, 2.4], [2, 3.6]], MAT.obsidian!, 6); for (const x of [6, 26]) b.gem(x, 40, 1.2, DEEPGLOW, undefined, 7);
  },

  // ── The watch ─────────────────────────────────────────────────────────────
  'spike-row': (b) => { b.box(0.6, 12.6, 30.8, 3.4, DARKWOOD, 2, { skin: 'wood' }); for (let k = 0; k < 7; k++) { const x = 3 + k * 4.4; const t = (k % 2) * 2; b.poly([[x - 1.6, 13.4], [x + (k - 3) * 0.6, 1 + t], [x + 1.6, 13.4]], k % 3 === 1 ? I : W, 3, { bev: 0.8, t: 0.04 }); b.box(x - 1.8, 11.4, 3.6, 1.4, IRON, 5, { bev: 0.4 }); } },
  'watch-lamp': (b) => { b.box(6, 20, 4, 26, I, 2, { bev: 1.2 }); b.box(3, 44, 10, 4, BA, 3, { skin: 'stone' }); for (const y of [26, 36]) b.box(5, y, 6, 1.6, GEARS, 4, { bev: 0.5 }); b.ball(8, 12, 7, 7.4, I, 2, 0, 0.6); b.ball(8, 12, 5, 5.2, ramp('24305e 3f529a 6482cc 93b0ec c2d8fb e6f1ff ffffff ffffff'), 6, 0.14); b.ball(8, 12, 2, 2.2, ramp('6482cc 93b0ec c2d8fb e6f1ff ffffff ffffff ffffff ffffff'), 9, 0.3); b.poly([[1, 7], [8, 1], [15, 7]], I, 7, { bev: 1 }); for (const d of [-1, 1]) b.way([[8 + d * 7, 9], [8 + d * 8.4, 15], [8 + d * 5, 20]], 0.8, 0.7, I, 6, 0.05); },
  'bell-bow': (b) => { b.box(12, 20, 8, 12, W, 2, { skin: 'upright' }); b.box(8, 29.4, 16, 2.6, W, 3, { skin: 'wood' }); b.box(3, 13, 25, 4, W, 4, { skin: 'wood' }); b.way([[25, 1], [29, 8], [27.4, 15], [29, 22], [25, 29]], 1.2, 0.9, I, 5, 0.06); b.way([[25, 1.6], [11, 15], [25, 28.6]], 0.35, 0.35, LINENS, 6, 0.1); b.bar(8, 14.4, 0.7, 32, 14.4, 0.6, I, 7, 0.1); b.ball(6, 21, 2.6, 3, GOLD, 5); b.bar(6, 17, 0.4, 6, 20, 0.4, IRON, 4); },
  'alarm-bell': (b) => { b.bar(1, 3, 0.9, 14, 3, 0.9, IRON, 2, 0.06); b.way([[2, 3], [6, 8], [2, 12]], 0.5, 0.5, IRON, 1.6); b.bar(9, 3, 0.6, 9, 8, 0.6, IRON, 3); b.turn(9, 8, [[2, 2], [3, 3.4], [5, 4.4], [2, 6, 0.6]], GOLD, 3); b.ball(9, 21.4, 1.3, 1.4, IRON, 3); b.bar(9, 21, 0.4, 9, 31, 0.4, LINENS, 2); b.ball(9, 30.6, 1.2, 1.6, DAMASK.red!, 3); },
  portcullis: (b, f) => {
    const h = f ? 8 : 47; for (const x of [0.4, 13]) b.box(x, 0, 2.6, 48, S, 1.6, { skin: 'stone' }); b.box(0.4, 0, 15.2, 5, S, 4, { skin: 'stone' });
    for (const x of [3.4, 6.6, 9.8, 12]) { b.box(x - 0.6, 3, 1.6, h - 4, I, 2.6, { bev: 0.5 }); b.poly([[x - 0.8, h - 2], [x + 0.2, h + 0.8], [x + 1.2, h - 2]], I, 2.6, { bev: 0.4 }); } for (let y = 9; y < h - 3; y += 7) { b.box(2.6, y, 11, 1.6, I, 3.6, { bev: 0.5 }); for (const x of [3.4, 6.6, 9.8]) b.dot(x - 0.4, y + 0.2, I, 6, 0.28); }
  },
  'ward-stone': (b) => { b.poly([[2, 31], [2.6, 9], [6, 2], [10.6, 1], [13.4, 8], [14, 31]], BA, 2, { skin: 'stone', bev: 2 }); b.box(0.6, 29, 14.8, 3, BA, 4, { skin: 'stone' }); mark(b, STYLES.obsidian, 8, 12, 2.6, 5); b.ring(8, 12, 4.4, 0.7, NIGHT, 5, 0.12); b.way([[8, 18], [6, 21], [9, 23], [7, 26]], 0.4, 0.4, NIGHT, 5, 0.16); },
};
