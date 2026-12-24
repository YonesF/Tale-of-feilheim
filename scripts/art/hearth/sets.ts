/**
 * The furniture of the twelve materials (T-176): each is joined in its own way. A leg, a board, a finial and a mark are
 * decided once for a material; chairs, beds, doors, lamps and the rest are built from those, so a room of bone never
 * looks like a room of iron painted over.
 */
import { hex } from '../../lib/pixmap.ts';
import { ramp, type Ramp } from '../scenery/carve.ts';
import { skull } from '../scenery/ornament.ts';
import { EMBERGLASS, GOLD, IRON } from '../scenery/ramps.ts';
import { Bench, type P2, type Skin } from './bench.ts';
import { DAMASK, GLOW, GOLDEN, GREEN, MAT, NIGHT, PALE, TRIM } from './ground.ts';

export type MatId = 'timber' | 'stone' | 'bone' | 'copper' | 'iron' | 'silver' | 'ember' | 'gilded' | 'crimson' | 'basalt' | 'obsidian' | 'gatesteel';
export interface Style { id: MatId; r: Ramp; trim: Ramp; cloth: Ramp; skin: Skin; light: Ramp }
const LINEN = ramp('241c1a 453730 6c594b 957f69 b9a489 d6c6aa ece0c8 fbf5e4');
const s = (id: MatId, cloth: Ramp, skin: Skin, light: Ramp = GOLDEN): Style => ({ id, r: MAT[id]!, trim: TRIM[id]!, cloth, skin, light });
export const STYLES: Readonly<Record<MatId, Style>> = {
  timber: s('timber', DAMASK.red!, 'wood'), stone: s('stone', DAMASK.blue!, 'stone'), bone: s('bone', LINEN, 'plain'), copper: s('copper', DAMASK.green!, 'metal'), iron: s('iron', DAMASK.red!, 'metal'),
  silver: s('silver', DAMASK.blue!, 'metal', ramp('24305e 3f529a 6482cc 93b0ec c2d8fb e6f1ff ffffff ffffff')), ember: s('ember', ramp('1c0a08 361310 5a2118 853522 b05430 d67e45 f0ad69 ffdba0'), 'stone', EMBERGLASS), gilded: s('gilded', DAMASK.red!, 'metal'),
  crimson: s('crimson', ramp('1c0510 360b1f 5a1531 842646 b0425f d56a80 f0a0a8 ffd8d6'), 'gem', ramp('4a1024 7e1c38 b5344e de5c6c f6939a ffc6c2 ffe8e2 ffffff')), basalt: s('basalt', DAMASK.violet!, 'stone', EMBERGLASS), obsidian: s('obsidian', DAMASK.violet!, 'gem', NIGHT), gatesteel: s('gatesteel', ramp('07161a 0f2a30 1b434a 2c626a 45868c 6cadae a2d2cf dff3ee'), 'metal', GLOW),
};
export const LINENS = LINEN;

/** What holds things up. */
export function leg(b: Bench, st: Style, x: number, y0: number, y1: number, w = 2.4, side: -1 | 0 | 1 = 0): void {
  const { r, trim } = st;
  const h = y1 - y0;
  switch (st.id) {
    case 'timber': b.box(x - w / 2, y0, w, h, r, 1.4, { skin: 'upright', bev: 0.8 }); return;
    case 'stone': b.poly([[x - w * 0.6, y0], [x + w * 0.6, y0], [x + w * 0.9, y1], [x - w * 0.9, y1]], r, 1.4, { skin: 'stone' }); return;
    case 'bone': b.bar(x, y0 + 1, w * 0.36, x, y1 - 1, w * 0.36, r, 1.6); for (const y of [y0 + 1, y1 - 1]) for (const d of [-1, 1]) b.ball(x + d * w * 0.34, y, w * 0.42, w * 0.42, r, 2, 0.06); return;
    case 'copper': b.bar(x, y0, w * 0.38, x, y1, w * 0.38, r, 1.6); for (const y of [y0 + h * 0.2, y1 - 1.2]) b.box(x - w * 0.6, y, w * 1.2, 1.3, trim, 3, { bev: 0.6 }); return;
    case 'iron': b.bar(x, y0, w * 0.28, x, y1 - 1.4, w * 0.28, r, 1.6, 0.06); if (h > 5) b.ring(x + (side || 1) * 1.5, y1 - 1.7, 1.4, 0.9, r, 1.6, 0.06, 0, 4.6); return;
    case 'silver': b.turn(x, y0, [[h * 0.16, w * 0.46], [h * 0.34, w * 0.3], [h * 0.14, w * 0.5], [h * 0.36, w * 0.28]], r, 1.6, 0.03); return;
    case 'ember': b.box(x - w * 0.6, y0, w * 1.2, h, r, 1.4, { skin: 'stone', bev: 1 }); b.bar(x + 0.3, y0 + 1, 0.35, x - 0.4, y1 - 1, 0.35, EMBERGLASS, 2.4, 0.06, true); return;
    case 'gilded': b.turn(x, y0, [[h * 0.12, w * 0.6, 0.6], [h * 0.3, w * 0.34], [h * 0.16, w * 0.6, 0.6], [h * 0.26, w * 0.34], [h * 0.16, w * 0.62, 0.6]], r, 1.6, 0.02); return;
    case 'crimson': b.way([[x, y0], [x + side * 1.4, y0 + h * 0.35], [x + side * 0.4, y0 + h * 0.75], [x + side * 1.8, y1]], w * 0.5, w * 0.3, r, 1.8); b.ball(x + side * 1.6, y1 - 0.8, 1.2, 0.9, GOLD, 2.4); return;
    case 'basalt': for (const [i, q] of [[-0.6, 0], [0.2, 1]] as const) b.box(x + i * w, y0 + q, w * 0.75, h - q, r, 1.4 + q * 0.5, { bev: 0.9, t: q * 0.05 }); return;
    case 'obsidian': b.poly([[x - w * 0.7, y0], [x + w * 0.7, y0], [x + side * 0.9 + 0.35, y1], [x + side * 0.9 - 0.35, y1]], r, 1.6, { skin: 'gem', bev: 0.8 }); return;
    case 'gatesteel': b.box(x - w * 0.42, y0, w * 0.84, h, r, 1.5, { bev: 0.8 }); if (h > 6) b.ring(x, y0 + h * 0.45, 1.5, 0.9, trim, 2.2, 0.04); return;
  }
}
/** A flat of the material, its edge worked as the material allows. */
export function board(b: Bench, st: Style, x: number, y: number, w: number, h: number, z = 2, o: { t?: number; plain?: boolean } = {}): void {
  const { r, trim } = st;
  const { t = 0, plain = false } = o;
  switch (st.id) {
    case 'timber': b.box(x, y, w, h, r, z, { skin: h > w ? 'upright' : 'wood', bev: 0.8, t }); if (!plain) for (const X of [x + 1.4, x + w - 2.4]) b.dot(X, y + h / 2 - 0.5, IRON, z + 1.6, 0.2); break;
    case 'stone': b.box(x, y, w, h, r, z, { skin: 'stone', bev: 1.2, t }); if (!plain) { b.cut(x + w * 0.62, y, x + w * 0.56, y + h); b.hole(x, y, 0.9, 0.9); } break;
    case 'bone': { const n = Math.max(1, Math.round(h / 3)); for (let i = 0; i < n; i++) { const Y = y + ((i + 0.5) * h) / n; const R = (h / n) * 0.42; b.bar(x + 1.4, Y, R, x + w - 1.4, Y, R, r, z, t); for (const X of [x + 1, x + w - 1]) b.ball(X, Y, R * 1.24, R * 1.24, r, z + 0.4, t + 0.05); } break; }
    case 'copper': b.box(x, y, w, h, r, z, { skin: 'metal', bev: 1, t }); b.box(x, y + h - Math.min(1.4, h * 0.4), w, Math.min(1.4, h * 0.4), trim, z + 0.4, { bev: 0.6, t }); if (!plain) for (let X = x + 1.6; X < x + w - 1; X += 4) b.dot(X, y + 0.6, r, z + 2, 0.26); break;
    case 'iron': b.box(x, y, w, h, r, z, { skin: 'metal', bev: 0.8, t }); if (!plain) for (let X = x + 1.2; X < x + w - 1; X += 3) b.dot(X, y + h / 2 - 0.5, r, z + 2, 0.28); break;
    case 'silver': b.box(x, y, w, h, r, z, { skin: 'metal', bev: 1.1, t }); if (!plain && h >= 2.6) b.box(x + 1, y + h / 2 - 0.5, w - 2, 1, trim, z + 1, { bev: 0, t }); break;
    case 'ember': b.box(x, y, w, h, r, z, { skin: 'stone', bev: 1.1, t }); if (!plain) { let X = x + 1.5; while (X < x + w - 2) { const e = X + 2 + b.rand() * 3; b.bar(X, y + h * (0.3 + b.rand() * 0.4), 0.35, Math.min(x + w - 1, e), y + h * (0.3 + b.rand() * 0.4), 0.35, EMBERGLASS, z + 1.2, 0.1, true); X = e + 2; } } break;
    case 'gilded': b.box(x, y, w, h, r, z, { skin: 'metal', bev: 1.1, t }); if (!plain && h >= 2.4) for (let X = x + 3; X < x + w - 2; X += 5) b.dot(X, y + h / 2 - 0.6, trim, z + 2.2, 0.16); break;
    case 'crimson': b.box(x, y, w, h, r, z, { skin: 'gem', bev: 1, t }); if (!plain) b.box(x, y, w, 0.9, GOLD, z + 1.2, { bev: 0, t: 0.04 }); break;
    case 'basalt': { const n = Math.max(1, Math.round(w / 5)); for (let i = 0; i < n; i++) b.box(x + (i * w) / n, y + (i % 2) * Math.min(0.8, h * 0.2), w / n, h - (i % 2) * Math.min(0.8, h * 0.2), r, z + (i % 2) * 0.5, { bev: 0.9, t: t + (i % 2) * 0.05, skin: 'stone' }); break; }
    case 'obsidian': b.box(x, y, w, h, r, z, { skin: 'gem', bev: 0.9, t }); if (!plain) b.box(x, y, w, 0.7, NIGHT, z + 1.4, { bev: 0, t: 0.16 }); break;
    case 'gatesteel': b.box(x, y, w, h, r, z, { skin: 'metal', bev: 0.9, t }); if (!plain && h >= 2) b.box(x + 1, y + h / 2 - 0.4, w - 2, 0.9, trim, z + 1.2, { bev: 0, t: 0.02 }); break;
  }
}
export function finial(b: Bench, st: Style, x: number, y: number, R = 1.5, d: -1 | 0 | 1 = 0): void {
  switch (st.id) {
    case 'timber': b.ball(x, y - R * 0.6, R, R, st.r, 3, 0.06); return;
    case 'stone': b.poly([[x - R, y], [x, y - R * 1.7], [x + R, y]], st.r, 2.4, { skin: 'stone' }); return;
    case 'bone': skull(b.c, Math.round(b.X(x - 2.6)), Math.round(b.Y(y - 4)), 3 * b.S, b.rand, 0.02); return;
    case 'copper': b.ball(x, y - R * 0.6, R, R, st.trim, 3, 0.04); b.dot(x - 0.5, y - R * 1.9, st.r, 4, 0.2); return;
    case 'iron': b.bar(x, y, R * 0.5, x, y - R * 2.6, 0.2, st.r, 3, 0.12); return;
    case 'silver': b.ring(x, y - R * 1.1, R * 0.9, 0.9, st.r, 3, 0.08, 0.6, 4.6); return;
    case 'ember': b.fire(x, y + 0.4, R * 2, R * 2.8, 1, 4, 3); return;
    case 'gilded': b.turn(x, y - R * 2.2, [[R * 0.6, R * 0.3], [R * 1, R * 0.9], [R * 0.6, R * 0.5]], st.r, 3, 0.05); return;
    case 'crimson': b.gem(x, y - R * 0.7, R * 0.9, st.r, GOLD, 4); return;
    case 'basalt': b.box(x - R * 0.7, y - R * 1.6, R * 1.4, R * 1.6, st.r, 2.6, { bev: 0.7 }); return;
    case 'obsidian': b.poly([[x - R * 0.8, y], [x + d * R * 0.8, y - R * 3], [x + R * 0.8, y]], st.r, 2.8, { skin: 'gem', bev: 0.7 }); return;
    case 'gatesteel': b.ring(x, y - R * 1.1, R, 0.9, st.trim, 3, 0.06); return;
  }
}
/** The mark a maker of that material leaves. */
export function mark(b: Bench, st: Style, x: number, y: number, R: number, z = 4): void {
  switch (st.id) {
    case 'timber': for (let i = 0; i < 3; i++) b.way([[x, y + R], [x + (i - 1) * R * 0.7, y], [x + (i - 1) * R * 0.5, y - R]], 0.45, 0.3, st.r, z, -0.16); return;
    case 'stone': b.ring(x, y, R, 0.8, st.r, z - 1, -0.14); b.cut(x - R, y, x + R, y); b.cut(x, y - R, x, y + R); return;
    case 'bone': skull(b.c, Math.round(b.X(x - 2.6)), Math.round(b.Y(y - 2.6)), z * b.S, b.rand, 0.02); return;
    case 'copper': for (let a = 0; a < 6.28; a += 1.047) b.ball(x + Math.cos(a) * R * 0.7, y + Math.sin(a) * R * 0.7, R * 0.42, R * 0.42, st.trim, z, 0.02); b.ball(x, y, R * 0.4, R * 0.4, st.r, z + 0.6, 0.1); return;
    case 'iron': b.bar(x, y - R, 0.5, x, y + R, 0.5, st.r, z, 0.12); b.bar(x - R, y, 0.5, x + R, y, 0.5, st.r, z, 0.12); b.ring(x, y, R * 0.6, 0.8, st.r, z, 0.08); return;
    case 'silver': b.ring(x, y, R, 1, st.trim, z, 0.06, 0.7, 5.6); return;
    case 'ember': b.poly([[x - R * 0.7, y + R], [x, y - R * 1.2], [x + R * 0.7, y + R]], EMBERGLASS, z, { bev: 1, t: 0.02 }); return;
    case 'gilded': for (let i = -1; i <= 1; i++) b.poly([[x + i * R * 0.7 - R * 0.4, y + R * 0.7], [x + i * R * 0.9, y - R], [x + i * R * 0.7 + R * 0.4, y + R * 0.7]], st.trim, z, { bev: 0.6 }); return;
    case 'crimson': b.gem(x, y, R * 0.7, st.r, GOLD, z); return;
    case 'basalt': b.poly([[x - R, y], [x - R * 0.5, y - R * 0.9], [x + R * 0.5, y - R * 0.9], [x + R, y], [x + R * 0.5, y + R * 0.9], [x - R * 0.5, y + R * 0.9]], EMBERGLASS, z, { bev: 0.8, t: -0.06 }); return;
    case 'obsidian': b.poly([[x, y - R * 1.3], [x + R * 0.6, y], [x, y + R * 1.3], [x - R * 0.6, y]], NIGHT, z, { bev: 0.7, t: 0.1 }); return;
    case 'gatesteel': b.ring(x, y, R, 0.9, st.trim, z, 0.06); b.ball(x, y, R * 0.36, R * 0.36, st.trim, z + 0.6, 0.12); return;
  }
}

type Build = (b: Bench, st: Style, f: number) => void;

const chair: Build = (b, st) => {
  // 16 × 32, seat at 19, facing right.
  leg(b, st, 3, 20, 32, 2.2, -1);
  leg(b, st, 12.6, 20, 32, 2.2, 1);
  const back: Partial<Record<MatId, () => void>> = {
    timber: () => { leg(b, st, 3, 4, 20); leg(b, st, 11.6, 5, 19); for (const y of [6, 10, 14]) b.box(3, y, 9, 2.2, st.r, 1.8, { skin: 'wood', bev: 0.7 }); finial(b, st, 3, 4, 1.4); finial(b, st, 11.6, 5, 1.4); },
    stone: () => { b.poly([[1.6, 20], [1.6, 7], [4, 4], [10, 4], [12.4, 7], [12.4, 20]], st.r, 1.2, { skin: 'stone', bev: 1.6 }); mark(b, st, 7, 11, 2.6, 2.4); },
    bone: () => { b.way([[7, 20], [6.6, 12], [7, 5]], 1.2, 1, st.r, 2.4); for (const y of [8, 11, 14, 17]) for (const d of [-1, 1]) b.way([[7, y], [7 + d * 3.4, y - 1.4], [7 + d * 4.6, y + 1.2]], 0.8, 0.5, st.r, 2, d < 0 ? 0.06 : -0.04); finial(b, st, 7, 6); },
    copper: () => { b.ball(7, 10.6, 6, 6, st.r, 1, 0, 0.35); b.ring(7, 10.6, 5.6, 1.3, st.trim, 2.4); mark(b, st, 7, 10.6, 2.8, 3); b.box(5.6, 15, 2.8, 6, st.r, 1); },
    iron: () => { b.way([[2.4, 20], [2.4, 6], [7, 3], [11.6, 6], [11.6, 20]], 0.7, 0.7, st.r, 2, 0.06); for (const d of [-1, 1]) { b.ring(7 + d * 2.1, 9, 1.8, 0.8, st.r, 2, 0.04); b.ring(7 + d * 2.1, 14, 1.8, 0.8, st.r, 2, 0.04); } b.bar(7, 4, 0.5, 7, 20, 0.5, st.r, 1.8, 0.04); finial(b, st, 7, 3.4, 1.2); },
    silver: () => { for (const d of [-1, 1]) b.way([[7 + d * 2, 20], [7 + d * 5.4, 14], [7 + d * 3, 8], [7 + d * 4.6, 4]], 0.9, 0.7, st.r, 2, 0.05); for (const x of [5.6, 7, 8.4]) b.bar(x, 8, 0.3, x, 19, 0.3, st.trim, 1.4, 0.1); b.box(3, 6.6, 8, 1.4, st.r, 2.4, { bev: 0.6 }); },
    ember: () => { b.poly([[1.4, 20], [2, 8], [4.4, 10], [7, 3], [9.4, 10], [12, 8], [12.4, 20]], st.r, 1.2, { skin: 'stone', bev: 1.4 }); mark(b, st, 7, 13.4, 2.8, 2.6); },
    gilded: () => { b.box(2, 7, 10, 13, st.r, 1.4, { bev: 1.6, round: 2 }); b.box(3.8, 9, 6.4, 9.4, st.cloth, 2, { bev: 1.4, skin: 'cloth' }); for (const [x, y] of [[4.6, 11], [8.4, 11], [6.6, 14]] as const) b.dot(x, y, st.r, 4, 0.1); for (const x of [2.8, 7, 11.2]) finial(b, st, x, 7.4 - (x === 7 ? 1.4 : 0), 1.4); },
    crimson: () => { b.way([[2.6, 20], [1.6, 12], [4, 5], [7, 6.6], [10, 5], [12.4, 12], [11.4, 20]], 1, 1, st.r, 2.4); b.poly([[3.4, 19], [2.8, 12], [4.6, 7], [7, 8.4], [9.4, 7], [11.2, 12], [10.6, 19]], st.cloth, 1, { bev: 2, skin: 'cloth' }); finial(b, st, 7, 6.4, 1.6); },
    basalt: () => { for (const [x, y] of [[1.6, 8], [4.6, 3], [7.8, 5], [10.6, 10]] as const) b.box(x, y, 3.2, 20 - y, st.r, 1.4 + (x > 4 && x < 9 ? 0.5 : 0), { bev: 1, skin: 'stone', t: x > 7 ? -0.05 : 0.03 }); },
    obsidian: () => { for (const [x, X, y] of [[2.6, 0.6, 7], [5.2, 4.4, 2], [8.4, 9.4, 3.4], [11, 13.2, 8]] as const) b.poly([[x - 1.7, 20], [X, y], [x + 1.8, 20]], st.r, 1.6, { skin: 'gem', bev: 0.9, t: x < 7 ? 0.05 : -0.04 }); },
    gatesteel: () => { b.ring(7, 9.6, 5, 1.5, st.r, 2); b.ring(7, 9.6, 3.2, 0.8, st.trim, 2.4, 0.06); b.bar(7, 14.6, 1, 7, 20, 1, st.r, 1.8); b.ball(7, 9.6, 1, 1, st.trim, 3, 0.16); },
  };
  back[st.id]!();
  board(b, st, 1.4, 18.6, 13, 2.8, 2.6);
  if (st.id !== 'timber' && st.id !== 'basalt' && st.id !== 'obsidian') b.box(2.2, 16.6, 11, 2.4, st.cloth, 2.8, { bev: 1.1, round: 1, skin: 'cloth' });
};
const table: Build = (b, st) => {
  // 32 × 16: the top at 1, a slab one can stand things on.
  if (st.id === 'stone' || st.id === 'basalt') for (const x of [6, 26]) leg(b, st, x, 4, 16, 5, x < 16 ? -1 : 1);
  else if (st.id === 'bone') { for (const d of [-1, 1]) { b.way([[16, 9], [16 + d * 7, 6], [16 + d * 11, 4]], 1.5, 1.1, st.r, 2, d < 0 ? 0.04 : -0.04); b.way([[16, 9], [16 + d * 6, 13], [16 + d * 9, 16]], 1.5, 1.1, st.r, 2, d < 0 ? 0.04 : -0.04); } finial(b, st, 16, 12.4); }
  else if (st.id === 'copper' || st.id === 'gatesteel') { b.turn(16, 4, [[4, 3], [2, 4.4, 1], [5, 2.6], [1, 7]], st.r, 1.6); b.box(8, 14.4, 16, 1.6, st.r, 2, { bev: 0.8 }); mark(b, st, 16, 9, 2.4, 5); }
  else { leg(b, st, 4, 4, 16, 2.6, -1); leg(b, st, 28, 4, 16, 2.6, 1); }
  if (st.id === 'timber') b.box(4, 11, 24, 1.6, st.r, 1, { skin: 'wood', bev: 0.6 });
  if (st.id === 'iron') { for (const d of [-1, 1]) b.way([[16, 5], [16 + d * 5, 10], [16 + d * 11, 13]], 0.6, 0.5, st.r, 1.2); b.ring(16, 8, 2.4, 0.9, st.r, 1.6); }
  if (st.id === 'silver') for (const d of [-1, 1]) b.way([[16 + d * 11, 5], [16 + d * 6, 7.4], [16, 5]], 0.7, 0.6, st.trim, 1.6);
  if (st.id === 'gilded' || st.id === 'crimson') { b.cloth(6, 4, 20, 5, st.cloth, 1.4, { folds: 5, hem: GOLD, sag: 0 }); }
  if (st.id === 'ember') b.box(6, 4, 20, 3, st.r, 1, { skin: 'stone' });
  if (st.id === 'obsidian') b.poly([[8, 4], [24, 4], [17, 10], [15, 10]], st.r, 1.2, { skin: 'gem' });
  board(b, st, 0.4, 1, 31.2, 3.4, 3);
};
const bed: Build = (b, st) => {
  // 48 × 32: headboard on the left.
  const L = LINEN;
  b.box(3, 23, 42, 5, st.r, 1.2, { skin: st.skin, bev: 1 });
  leg(b, st, 5, 26, 32, 3, -1); leg(b, st, 44, 24, 32, 3, 1);
  // Mattress, blanket, pillow.
  b.box(4, 18, 41, 6, L, 2, { bev: 2, round: 2, skin: 'cloth', t: -0.05 });
  b.box(17, 17, 28, 8.4, st.cloth, 2.6, { bev: 2.4, round: 2, skin: 'cloth' });
  for (const [x, l] of [[22, 6], [29, 8], [36, 7]] as const) b.cut(x, 18, x + 3, 18 + l, 0.09, 0.6);
  b.box(17, 17, 5, 8, L, 3, { bev: 1.4, skin: 'cloth', t: 0.04 });
  b.box(6, 14, 10, 6, L, 3, { bev: 2.6, round: 2.4, skin: 'cloth', t: 0.1 });
  if (st.id !== 'timber' && st.id !== 'stone') b.box(17, 23.6, 28, 1.6, st.trim, 3.4, { bev: 0.6 });
  // The headboard is what a bed is known by.
  const head: Record<MatId, () => void> = {
    timber: () => { leg(b, st, 3, 5, 32, 3); for (const y of [8, 12, 16, 20]) b.box(1.6, y, 3.6, 3, st.r, 1.6, { skin: 'wood' }); finial(b, st, 3, 5, 1.8); },
    stone: () => b.poly([[0.6, 32], [0.6, 7], [3, 3], [5.6, 7], [5.6, 32]], st.r, 1.8, { skin: 'stone', bev: 1.6 }),
    bone: () => { leg(b, st, 3, 6, 32, 4); for (const y of [10, 14, 18]) b.way([[3, y], [7, y - 3], [10, y - 1]], 1, 0.5, st.r, 2); finial(b, st, 3, 6); },
    copper: () => { leg(b, st, 3, 4, 32, 3.4); b.ring(3, 8, 3.4, 1.3, st.trim, 2.6); },
    iron: () => { for (const x of [1.4, 5]) b.bar(x, 6, 0.6, x, 32, 0.6, st.r, 2, 0.06); b.ring(3.2, 6, 1.9, 1, st.r, 2, 0.06, 3.14, 6.28); for (const y of [11, 16, 21]) b.ring(3.2, y, 1.6, 0.8, st.r, 2, 0.04); finial(b, st, 3.2, 4.4, 1.2); },
    silver: () => { leg(b, st, 3, 5, 32, 4); b.ring(4.6, 6, 3.6, 1.2, st.r, 2.4, 0.06, 2.6, 6.8); b.bar(3, 0, 0.7, 40, 0.4, 0.5, st.r, 2, 0.05); b.bar(3, 0, 0.7, 3, 6, 0.8, st.r, 2, 0.05); b.cloth(3, 0.6, 13, 18, st.cloth, 0.6, { folds: 3, hem: st.r, rag: 0 }); b.cloth(16, 0.6, 24, 3.4, st.cloth, 1, { folds: 6, hem: st.r }); b.bar(40, 0.4, 0.6, 44, 24, 0.7, st.r, 1, 0.04); },
    ember: () => { b.poly([[0.4, 32], [0.6, 9], [2.6, 12], [3.6, 3], [5, 11], [6.4, 32]], st.r, 1.8, { skin: 'stone' }); mark(b, st, 3.4, 18, 1.8, 3); },
    gilded: () => { leg(b, st, 3, 5, 32, 4); b.box(0.8, 7, 5, 14, st.r, 2, { bev: 1.4, round: 2 }); mark(b, st, 3.3, 13, 1.8, 3.4); finial(b, st, 3, 6, 2); b.box(42.6, 14, 3.6, 12, st.r, 2, { bev: 1.2, round: 1.6 }); finial(b, st, 44.4, 14, 1.6); },
    crimson: () => { b.way([[3, 32], [1.6, 20], [4, 10], [2, 4]], 1.6, 1.2, st.r, 2); b.ball(3, 4, 2, 2, GOLD, 3); b.cloth(3, 3, 8, 12, st.cloth, 0.8, { folds: 2, hem: GOLD, rag: 2 }); },
    basalt: () => { b.box(0.4, 9, 3.2, 23, st.r, 1.8, { skin: 'stone' }); b.box(3, 4, 3.4, 28, st.r, 2.2, { skin: 'stone', t: 0.04 }); },
    obsidian: () => { b.poly([[0.6, 32], [-1.4, 5], [4.4, 18], [4.6, 32]], st.r, 2, { skin: 'gem' }); b.poly([[3, 32], [4.6, 1], [7, 32]], st.r, 2.4, { skin: 'gem', t: 0.05 }); },
    gatesteel: () => { b.box(1, 14, 4, 18, st.r, 1.8, { bev: 1 }); b.ring(3.2, 9, 4.6, 1.5, st.r, 2); b.ring(3.2, 9, 2.6, 0.8, st.trim, 2.4, 0.08); },
  };
  head[st.id]();
};
const BOOKS: readonly Ramp[] = [DAMASK.red!, DAMASK.blue!, DAMASK.green!, DAMASK.violet!, MAT.timber!, LINEN];
export function books(b: Bench, x0: number, x1: number, base: number, high: number, z: number): void {
  let x = x0;
  while (x < x1 - 1) {
    const q = b.rand();
    const w = 1.2 + Math.floor(b.rand() * 2.4);
    const h = high * (0.66 + b.rand() * 0.34);
    if (q < 0.1) { x += w; continue; }
    const r = BOOKS[Math.floor(b.rand() * BOOKS.length)]!;
    if (x + w > x1) break;
    b.box(x, base - h, w, h, r, z, { bev: 0.6, t: (b.rand() - 0.5) * 0.1 });
    if (h > 5) b.box(x, base - h + 1.2, w, 0.8, GOLD, z + 0.8, { bev: 0, t: -0.06 });
    x += w;
  }
}
const bookcase: Build = (b, st) => {
  b.box(1.4, 3, 29.2, 44, st.r, -1.4, { bev: 0, t: -0.3 });
  for (const y of [15, 26, 37]) books(b, 3.4, 28.8, y, 8.4, 0.2);
  // What a scholar of that sort keeps beside the books.
  if (st.id === 'bone') skull(b.c, Math.round(b.X(20)), Math.round(b.Y(21)), 3 * b.S, b.rand, 0.02);
  else b.turn(23, 38.6, [[1.4, 1.2], [3, 2.4], [2.6, 1.8]], st.trim, 1.6);
  b.box(6, 41, 10, 4.6, LINEN, 0.6, { bev: 0.8, skin: 'cloth', t: -0.08 });
  for (const y of [15, 26, 37]) board(b, st, 2, y, 28, 1.8, 2, { plain: true });
  board(b, st, 0.6, 3.4, 2.8, 44.6, 2.4, { plain: true }); board(b, st, 28.6, 3.4, 2.8, 44.6, 2.4, { plain: true });
  board(b, st, 0, 45.4, 32, 2.6, 3);
  board(b, st, 0, 1.6, 32, 3, 3);
  mark(b, st, 16, 1.6, 2.6, 4.4);
  finial(b, st, 2, 1.8, 1.4, -1); finial(b, st, 30, 1.8, 1.4, 1);
};
const door: Build = (b, st, f) => {
  if (f === 1) {
    // Open: seen from its edge, against the left of its frame.
    b.box(0.4, 0, 2.2, 48, st.r, 1, { bev: 0.8, t: -0.12 });
    board(b, st, 2, 1, 4.4, 47, 2.4, { plain: true, t: -0.04 });
    for (const y of [9, 24, 39]) b.box(1.6, y, 5, 1.6, st.id === 'iron' ? st.r : IRON, 3.4, { bev: 0.5 });
    b.ball(6.6, 26, 1, 1, GOLD, 4, 0.1);
    return;
  }
  b.box(0.4, 0, 15.2, 48, st.r, 0, { bev: 0.8, t: -0.16 });
  const inner: Record<MatId, () => void> = {
    timber: () => { for (const x of [1.6, 5.8, 10]) b.box(x, 1.4, 4.2, 46.6, st.r, 1.6, { skin: 'upright', bev: 0.7 }); for (const y of [9, 24, 39]) { b.box(1.6, y, 12.6, 2.2, IRON, 3, { bev: 0.7 }); for (const x of [3, 7, 11]) b.dot(x, y + 0.6, IRON, 5, 0.26); } },
    stone: () => { b.poly([[1.4, 48], [1.4, 8], [4, 3], [8, 1], [12, 3], [14.6, 8], [14.6, 48]], st.r, 1.4, { skin: 'stone', bev: 1.8 }); mark(b, st, 8, 14, 3.6, 3); b.cut(8, 20, 8, 47, 0.2, 1.4); },
    bone: () => { for (const x of [3.4, 8, 12.6]) { b.bar(x, 4, 1.5, x, 45, 1.5, st.r, 1.6); for (const y of [3.4, 46]) b.ball(x, y, 2, 1.8, st.r, 2, 0.05); } for (const y of [12, 34]) b.bar(2, y, 1.1, 14, y, 1.1, st.r, 3); mark(b, st, 8, 22, 3, 5); },
    copper: () => { for (const y of [1.6, 17, 32.4]) { b.box(1.6, y, 12.8, 14.6, st.r, 1.6, { skin: 'metal', bev: 1.4 }); mark(b, st, 8, y + 7.3, 3, 3.4); for (const [x, Y] of [[2.6, 1], [12.4, 1], [2.6, 12.4], [12.4, 12.4]] as const) b.dot(x, y + Y, st.trim, 4, 0.14); } },
    iron: () => { b.box(1.6, 1.4, 12.8, 46.6, st.r, 1.4, { skin: 'metal', bev: 1, t: -0.05 }); for (const y of [3, 14, 25, 36]) { b.box(1.6, y, 12.8, 1.6, st.r, 2.6, { bev: 0.6, t: 0.06 }); for (let x = 2.4; x < 14; x += 3) b.dot(x, y + 0.2, st.r, 4.6, 0.3); } b.box(5, 6.4, 6, 5, st.r, 0, { bev: 0, t: -0.5 }); for (const x of [6, 8, 10]) b.bar(x, 6.4, 0.4, x, 11.4, 0.4, st.r, 2, 0.1); },
    silver: () => { b.box(1.6, 1.4, 12.8, 46.6, st.r, 1.4, { skin: 'metal', bev: 1.4 }); for (const y of [4, 26]) b.box(3.4, y, 9.2, y === 4 ? 18 : 19, st.trim, 1.6, { bev: 1.2, round: 3, t: -0.18 }); mark(b, st, 8, 13, 3.4, 4); for (let y = 29; y < 44; y += 4) b.poly([[8, y - 2], [9.6, y], [8, y + 2], [6.4, y]], st.r, 3, { bev: 0.6 }); },
    ember: () => { b.poly([[1.4, 48], [1.4, 5], [8, 1], [14.6, 5], [14.6, 48]], st.r, 1.4, { skin: 'stone', bev: 1.8 }); for (let y = 6; y < 46; y += 8) b.way([[2.4, y + 5], [6, y + 2], [9, y + 6], [13.6, y + 1]], 0.5, 0.35, EMBERGLASS, 3, 0.02); mark(b, st, 8, 23, 3.6, 4); },
    gilded: () => { b.box(1.6, 1.4, 12.8, 46.6, st.r, 1.4, { skin: 'metal', bev: 1.4 }); for (const y of [4, 19, 34]) { b.box(3.4, y, 9.2, 11.4, st.trim, 2, { bev: 1.4, round: 1.4, t: -0.06 }); b.poly([[8, y + 1.4], [11, y + 5.7], [8, y + 10], [5, y + 5.7]], st.r, 3, { bev: 1 }); } },
    crimson: () => { b.box(1.6, 1.4, 12.8, 46.6, st.r, 1.4, { skin: 'gem', bev: 1.4 }); b.way([[2.6, 4], [8, 8], [13.4, 4]], 0.7, 0.7, GOLD, 3); b.way([[2.6, 45], [8, 41], [13.4, 45]], 0.7, 0.7, GOLD, 3); b.way([[8, 8], [8, 41]], 0.6, 0.6, GOLD, 3); b.gem(8, 24, 2.4, st.light, GOLD, 5); },
    basalt: () => { for (const [x, y] of [[1.4, 4], [5.8, 1], [10.2, 3]] as const) b.box(x, y, 4.5, 48 - y, st.r, 1.4 + (x === 5.8 ? 0.6 : 0), { skin: 'stone', bev: 1.2, t: x > 9 ? -0.04 : 0.03 }); mark(b, st, 8, 22, 2.8, 4.4); },
    obsidian: () => { b.poly([[1.4, 48], [1.4, 10], [8, 0.6], [14.6, 10], [14.6, 48]], st.r, 1.4, { skin: 'gem', bev: 1.6 }); b.way([[8, 4], [4, 16], [11, 27], [6, 38], [8, 47]], 0.4, 0.4, NIGHT, 3, 0.16); mark(b, st, 8, 21, 3, 4); },
    gatesteel: () => { b.box(1.6, 1.4, 12.8, 46.6, st.r, 1.4, { skin: 'metal', bev: 1.2 }); b.ring(8, 16, 5, 1.4, st.r, 3, 0.06); b.ring(8, 16, 3, 0.9, st.trim, 3.4, 0.08); for (const x of [4, 8, 12]) b.box(x - 0.5, 27, 1, 18, st.trim, 2.6, { bev: 0 }); b.cut(8, 1.4, 8, 47, 0.2, 1); },
  };
  inner[st.id]();
  b.ball(12.6, 26, 1.3, 1.3, st.id === 'gilded' ? IRON : GOLD, 5, 0.1);
};
const pillar: Build = (b, st) => {
  // 16 × 48, behind what stands in the room.
  const { r } = st;
  if (st.id === 'timber') { leg(b, st, 8, 4, 45, 6); for (const d of [-1, 1]) b.bar(8, 13, 1.2, 8 + d * 6.6, 4, 1.2, r, 1.2); board(b, st, 1, 1, 14, 3.4, 2.6); board(b, st, 2, 44.4, 12, 3.6, 2.6); return; }
  if (st.id === 'bone') { for (let y = 6; y < 44; y += 5) { b.ball(8, y + 2, 3.8, 2.8, r, 1.4); for (const d of [-1, 1]) b.bar(8 + d * 2, y + 2, 1, 8 + d * 6, y + 0.6, 0.6, r, 1.2, d < 0 ? 0.05 : -0.05); } finial(b, st, 8, 6, 2); board(b, st, 2, 44, 12, 4, 2.4); return; }
  if (st.id === 'basalt') { for (const [x, y] of [[2, 3], [6, 0.6], [10, 2]] as const) b.box(x, y, 4.2, 48 - y, r, 1.4 + (x === 6 ? 0.8 : 0), { skin: 'stone', bev: 1.2 }); return; }
  if (st.id === 'obsidian') { b.poly([[3, 48], [5, 22], [2.4, 0], [13.6, 0], [11, 22], [13, 48]], r, 1.4, { skin: 'gem', bev: 2 }); mark(b, st, 8, 23, 3, 4); return; }
  if (st.id === 'iron') { for (const x of [4, 12]) b.bar(x, 3, 1, x, 46, 1, r, 1.6, 0.05); for (let y = 6; y < 44; y += 9) { b.way([[4, y], [12, y + 8]], 0.6, 0.6, r, 1.2); b.way([[12, y], [4, y + 8]], 0.6, 0.6, r, 1.2); } board(b, st, 1.4, 0.6, 13.2, 3, 2.6); board(b, st, 1.4, 45, 13.2, 3, 2.6); return; }
  b.turn(8, 1, [[2.4, 7.2, 1], [1.6, 5.6], [2.4, 6.4, 0.6]], r, 1.6);
  b.each(3.4, 7, 12.6, 43, (x, _y, px, py) => { const u = (x - 8) / 4.8; const flute = Math.cos((x - 8) * 2.6) * 0.6; b.c.put(px, py, r, (1.4 + Math.sqrt(Math.max(0, 1 - u * u)) * 3 + flute) * b.S + b.rough(px, py, 5) * 0.8, 0); });
  b.turn(8, 42.6, [[2, 5.4, 0.6], [1.6, 6.4], [2.6, 7.4, 1]], r, 1.6);
  if (st.id === 'ember') b.way([[6, 8], [9, 18], [6.6, 28], [9.4, 41]], 0.5, 0.4, EMBERGLASS, 5, 0.04);
  else if (st.id !== 'stone') { b.box(3, 22, 10, 4, st.trim, 5, { bev: 0.9 }); mark(b, st, 8, 24, 2.2, 7); }
};
const chest: Build = (b, st) => {
  // 32 × 16.
  const body = (o: { t?: number } = {}) => { board(b, st, 2, 6.6, 28, 9.4, 1.6, { plain: true, ...o }); };
  if (st.id === 'bone') { for (let y = 7.5; y < 16; y += 2.8) { b.bar(3.4, y, 1.3, 28.6, y, 1.3, st.r, 1.6); } for (const x of [3, 29]) b.bar(x, 6, 1.6, x, 15, 1.6, st.r, 2.4); b.way([[3, 6], [7, 2], [16, 0.8], [25, 2], [29, 6]], 1.6, 1.6, st.r, 2.6); for (const x of [9, 13, 19, 23]) b.way([[x, 6.4], [x + (x < 16 ? 0.6 : -0.6), 2]], 0.9, 0.7, st.r, 2, -0.03); mark(b, st, 16, 7.6, 2.4, 6); return; }
  body();
  if (st.id === 'timber') for (const y of [9.6, 12.8]) b.cut(2.4, y, 29.6, y, 0.18, 1);
  if (st.id === 'stone') { b.cut(11, 7, 11, 15.6); b.cut(21, 7, 21, 15.6); }
  if (st.id === 'basalt') { for (const x of [7, 25]) b.box(x - 1.4, 5, 2.8, 11, st.r, 3, { bev: 0.8 }); }
  // The lid: round for soft stuff, stepped for stone, a ridge for crystal.
  if (st.id === 'crimson' || st.id === 'obsidian') b.poly([[1.4, 7], [5, 1.4], [27, 1.4], [30.6, 7]], st.r, 2.4, { skin: 'gem', bev: 1.8 });
  else if (st.id === 'stone' || st.id === 'basalt') { b.box(1, 3.6, 30, 3.4, st.r, 2.6, { skin: 'stone' }); b.box(4, 1.4, 24, 2.4, st.r, 2.2, { skin: 'stone' }); }
  else b.each(1.2, 0.8, 30.8, 7, (x, y, px, py) => { const v = (y - 0.8) / 6.2; const top = Math.min(1, (x - 1.2) / 2.6, (30.8 - x) / 2.6); if (v < (1 - top) * 0.5) return; b.c.put(px, py, st.r, (2 + Math.sin(v * 2.2) * 2.6) * b.S + b.rough(st.id === 'timber' ? px * 0.3 : px, py * 2, 4) * 0.9, 0.1 - v * 0.12); });
  b.box(1.2, 6.4, 29.6, 0.9, st.r, 0, { bev: 0, t: -0.34 });
  const band = st.id === 'timber' ? IRON : st.trim;
  if (st.id !== 'stone' && st.id !== 'basalt') for (const x of [5, 24.6]) { b.box(x, 1, 2.4, 15, band, 4.6, { bev: 0.7 }); b.dot(x + 0.7, 3, band, 7, 0.26); b.dot(x + 0.7, 12, band, 7, 0.26); }
  b.box(13.4, 5, 5.2, 5, st.id === 'timber' ? IRON : st.trim, 5, { bev: 0.9, round: 1 });
  if (st.id !== 'timber' && st.id !== 'stone') mark(b, st, 16, 7.4, 1.7, 7);
  else b.box(15.4, 6.8, 1.2, 1.8, IRON, 5, { bev: 0, t: -0.5 });
};

/** Fire of a material's own colour. */
const COLD: readonly MatId[] = ['silver', 'obsidian', 'gatesteel', 'crimson'];
export function lightOf(b: Bench, st: Style, x: number, base: number, w: number, h: number, f: number, seed = 1): void {
  if (!COLD.includes(st.id)) { b.fire(x, base, w, h, f, 4, seed); return; }
  const q = st.light;
  b.after((p) => {
    const W = Math.max(2, w * b.S); const H = Math.max(2.6, h * b.S); const X = b.X(x) - 0.5; const Y = Math.round(b.Y(base)) - 1;
    for (let j = 0; j <= H; j++) { const v = j / H; const half = (W / 2) * Math.min(1, 0.5 + v * 3) * (1 - v) ** 0.8; const sway = Math.sin(v * 4 - (f / 4) * 6.283 + seed) * W * 0.12 * v; for (let i = Math.floor(X - W); i <= X + W; i++) { const d = Math.abs(i - X - sway) / Math.max(0.5, half); if (d < 1) p.put(i, Y - j, q[Math.max(2, Math.min(7, Math.floor((1 - d) * 4 + 4 - v * 3)))]!); } }
  });
}
const torch: Build = (b, st, f) => {
  // Held by an arm from the wall behind, or standing: the same stem.
  if (st.id === 'timber') { b.bar(8, 15.6, 0.9, 8, 8, 1.1, st.r, 1.6); b.box(6.2, 6.6, 3.6, 2.6, LINEN, 2.4, { bev: 0.8, t: -0.16 }); }
  else { leg(b, st, 8, 8, 16, 2.2); board(b, st, 5, 6.6, 6, 2.2, 2.6, { plain: true }); if (st.id !== 'stone') mark(b, st, 8, 11, 1.2, 4); }
  lightOf(b, st, 8, 7.4, 5, 8.6, f, 2);
};
const lantern: Build = (b, st) => {
  b.bar(8, 0, 0.4, 8, 3, 0.4, IRON, 2, 0.1);
  const { r } = st;
  if (st.id === 'bone') { b.ball(8, 8.6, 5, 5.4, st.light, 0.4, 0.06, 0.4); for (const x of [-4, -1.4, 1.4, 4]) b.way([[8, 2.8], [8 + x, 8], [8, 14.6]], 0.6, 0.6, r, 3); finial(b, st, 8, 5.4); return; }
  const round = st.id === 'copper' || st.id === 'silver' || st.id === 'gilded' || st.id === 'gatesteel';
  if (round) { b.ball(8, 8.6, 4.8, 4.8, st.light, 0.6, 0.12, 0.5); b.ring(8, 8.6, 4.8, 1, r, 2.4); b.bar(8, 4, 0.4, 8, 13, 0.4, r, 3); }
  else { b.box(3.8, 4.6, 8.4, 8.6, st.light, 0.4, { bev: 1.6, t: 0.06 }); for (const x of [3.6, 11.4]) b.box(x - 0.2, 4, 1.2, 9.6, r, 2.4, { bev: 0.5 }); b.box(7.5, 4.6, 0.9, 8.6, r, 2, { bev: 0 }); }
  if (st.id === 'ember') b.poly([[2.6, 4.6], [8, 1], [13.4, 4.6]], r, 2.6, { skin: 'stone' }); else b.turn(8, 2, [[1, 1.4], [1.4, 3.4], [1.2, 5.2, 0.6]], r, 2.4);
  b.turn(8, 13, [[1.2, 5, 0.6], [1, 3], [0.9, 1.2]], r, 2.4);
  if (st.id === 'crimson' || st.id === 'obsidian') for (const x of [3.6, 12.4]) b.poly([[x - 1, 13], [x, 16.4], [x + 1, 13]], r, 2.6, { skin: 'gem', bev: 0.6 });
  b.spark(7, 7, 0xffffffff);
};
const candle: Build = (b, st, f) => {
  const wax = LINEN;
  const n: ReadonlyArray<readonly [number, number]> = st.id === 'timber' || st.id === 'stone' ? [[8, 6]] : st.id === 'gilded' || st.id === 'silver' || st.id === 'iron' ? [[3.4, 7], [8, 4.4], [12.6, 7]] : [[5.6, 8], [10, 5.6]];
  if (n.length === 3) { b.way([[3.4, 9.4], [5, 11.6], [8, 11], [11, 11.6], [12.6, 9.4]], 0.7, 0.7, st.r, 2, 0.05); b.turn(8, 9, [[4.4, 0.9], [1.4, 2.4], [1.2, 3.8, 0.4]], st.r, 2); }
  else if (st.id === 'bone') { b.ball(8, 13, 4, 2.6, st.r, 1.4); finial(b, st, 8, 14); }
  else board(b, st, 3.4, 13, 9.2, 3, 1.8, { plain: true });
  for (const [x, y] of n) { b.box(x - 1.2, y, 2.4, n.length === 3 ? (x === 8 ? 5 : 3) : 13.4 - y, wax, 2.4, { bev: 0.9, t: 0.08 }); b.dot(x - 0.5, y - 1, IRON, 3, -0.2); lightOf(b, st, x, y - 0.2, 2.2, 4, f, x); }
};
const chandelier: Build = (b, st, f) => {
  // 48 × 32.
  for (let y = 0; y < 11; y += 2) b.ring(24, y + 1, 0.9, 0.6, IRON, 1, 0.1);
  const arms = st.id === 'timber' ? 0 : 1;
  const { r } = st;
  const spots: P2[] = st.id === 'timber' || st.id === 'stone' || st.id === 'copper' ? [[6, 17], [18, 18], [30, 18], [42, 17]] : [[5, 16], [14, 20], [24, 22], [34, 20], [43, 16]];
  if (!arms) { b.box(3, 20, 42, 3, r, 2, { skin: 'wood', bev: 0.9 }); for (const x of [7, 41]) b.way([[24, 10], [x, 20]], 0.5, 0.5, IRON, 1, 0.08); b.ball(24, 11, 2.4, 2.4, r, 2); }
  else if (st.id === 'stone' || st.id === 'copper') { b.ring(24, 19, 19, 2.6, r, 2, 0, 0, 6.2832, 0.2); for (const x of [6, 18, 30, 42]) b.way([[24, 10], [x, 18]], 0.4, 0.4, IRON, 1, 0.08); b.turn(24, 9, [[2, 1.4], [3, 2.6]], r, 2.4); }
  else if (st.id === 'bone') { b.way([[24, 9], [24, 24]], 1.6, 1.4, r, 2); for (const [x, y] of spots) if (x !== 24) b.way([[24, 18], [(24 + x) / 2, 24], [x, y + 3]], 1.3, 0.8, r, 2.2, x < 24 ? 0.05 : -0.04); finial(b, st, 24, 26, 2); }
  else if (st.id === 'basalt' || st.id === 'obsidian') { for (const [x, y] of spots) b.poly([[24, 10], [x - 2.4, y + 3], [x + 2.4, y + 3]], r, x === 24 ? 2.6 : 1.6, { skin: 'gem', bev: 0.8 }); b.poly([[19, 14], [24, 31], [29, 14]], r, 3, { skin: 'gem' }); }
  else { b.turn(24, 9, [[2, 1.2], [3, 3], [4, 1.6], [3, 3.6], [4, 1.8], [3, 2.6], [2, 1]], r, 2.6); for (const [x, y] of spots) if (x !== 24) b.way([[24, 20], [24 + (x - 24) * 0.35, 27], [24 + (x - 24) * 0.8, 26], [x, y + 3]], 0.9, 0.7, r, 2, x < 24 ? 0.05 : -0.03); if (st.id === 'silver' || st.id === 'gilded' || st.id === 'crimson') for (const [x, y] of spots) if (x !== 24) { b.bar(x, y + 4, 0.3, x, y + 7, 0.3, IRON, 1); b.gem(x, y + 8, 1, st.light, undefined, 3); } if (st.id === 'gatesteel') b.ring(24, 19, 15, 1.2, st.trim, 1.6, 0.04, 0, 6.2832, 0.3); }
  for (const [x, y] of spots) { b.turn(x, y + 2, [[1.2, 2.2, 0.6], [1, 1]], r, 3); b.box(x - 1, y - 1.6, 2, 4, LINEN, 3, { bev: 0.8, t: 0.08 }); lightOf(b, st, x, y - 1.2, 3, 6, f, x); }
};
export const SETS: Readonly<Record<string, Build>> = { chair, table, bed, bookcase, door, pillar, chest, torch, lantern, candle, chandelier };
export const WARM = hex('#ffd08a');
export { PALE, GREEN };
