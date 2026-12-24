/**
 * The lands from afar (T-176): for each of the eight a far range and a near one, 512 pixels round and drawn so that they
 * join. Air lies between them, so the far is paler and flatter than the near.
 */
import { hex, mix, Pixmap, rng, type Color } from '../../lib/pixmap.ts';

export const PLATE_W = 512;
const FAR_H = 120;
const NEAR_H = 104;
type Pal = readonly [string, string, string, string, string];
const TAU = Math.PI * 2;
/** A line of hills that joins at the ends: whole waves only. */
const ridge = (seed: number, amp: number, waves: readonly number[], sharp = 0): ((x: number) => number) => {
  const r = rng(seed);
  const w = waves.map((n) => [n, r() * TAU, (0.6 + r() * 0.6) / Math.sqrt(n)] as const);
  return (x) => { let s = 0; for (const [n, p, a] of w) { const v = Math.sin((x / PLATE_W) * TAU * n + p); s += (sharp ? (1 - Math.abs(v)) * 2 - 1 : v) * a; } return s * amp; };
};
class Plate {
  readonly p: Pixmap;
  readonly h: number;
  constructor(h: number) { this.h = h; this.p = new Pixmap(PLATE_W, h); }
  put(x: number, y: number, c: Color): void { const X = ((Math.round(x) % PLATE_W) + PLATE_W) % PLATE_W; const Y = Math.round(y); if (Y >= 0 && Y < this.h) this.p.put(X, Y, c); }
  /** Ground under a line: a lit edge, then darker by bands, broken up along `grain`. */
  land(line: (x: number) => number, pal: Pal, seed: number, o: { lit?: number; band?: number; grain?: number; face?: (x: number) => number } = {}): void {
    const { lit = 2, band = 13, grain = 5 } = o;
    const c = pal.map((q) => hex(q));
    const n = ridge(seed + 9, grain, [3, 7, 13, 29, 41]);
    for (let x = 0; x < PLATE_W; x++) {
      const y0 = Math.round(line(x));
      const slope = line(x + 3) - line(x - 3);
      for (let y = Math.max(0, y0); y < this.h; y++) {
        const d = y - y0 + n(x * 1.0 + y * 2.3) * 0.7 + slope * 1.4;
        const k = y - y0 < lit && slope < 2.4 ? 4 : d < band * 0.7 ? 3 : d < band * 1.7 ? 2 : d < band * 3.2 ? 1 : 0;
        this.put(x, y, c[k]!);
      }
    }
  }
  /** A round crown on a stem, lit from the upper left. */
  crown(x: number, y: number, r: number, pal: Pal, stem = 0): void {
    const c = pal.map((q) => hex(q));
    for (let j = 0; j < stem; j++) for (let i = 0; i < Math.max(1, r * 0.2); i++) this.put(x + i, y + r * 0.6 + j, c[0]!);
    for (let j = -r; j <= r * 0.8; j++) for (let i = -r * 1.16; i <= r * 1.16; i++) { const d = (i / (r * 1.16)) ** 2 + (j / r) ** 2 + (Math.sin(i * 1.9 + j * 1.1 + x) * 0.14); if (d < 1) { const l = -i * 0.6 - j; this.put(x + i, y + j, c[l > r * 0.62 ? 4 : l > r * 0.1 ? 3 : l > -r * 0.5 ? 2 : 1]!); } }
  }
  pine(x: number, y: number, h: number, pal: Pal, snow = false): void {
    const c = pal.map((q) => hex(q));
    for (let j = 0; j < h; j++) { const t = (j % 5) / 5; const w = (j / h) * h * 0.27 * (0.72 + t * 0.4); for (let i = -w; i <= w; i++) this.put(x + i, y - h + j, c[snow && t < 0.22 && j > 2 ? 4 : i < -w * 0.2 ? 2 : 1]!); }
  }
  pole(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, c: Color, lit?: Color): void {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let k = 0; k <= n; k++) { const v = k / n; const r = r0 + (r1 - r0) * v; const x = x0 + (x1 - x0) * v; const y = y0 + (y1 - y0) * v; for (let i = -r; i <= r; i += 0.5) this.put(x + i, y, lit && i < -r * 0.3 ? lit : c); }
  }
}
interface View { far: (r: () => number) => Plate; near: (r: () => number) => Plate }
const P = { mead: { f: ['#5f8a8c', '#6f9a94', '#82ac9c', '#98bfa6', '#bcd8b4'], n: ['#2c5440', '#3a6a48', '#4c8050', '#669a5c', '#9cc476'] } } satisfies Record<string, { f: Pal; n: Pal }>;
const near = (h = NEAR_H): Plate => new Plate(h);
const far = (): Plate => new Plate(FAR_H);
const along = (r: () => number, n: number, f: (x: number, k: number) => void): void => { for (let k = 0; k < n; k++) f(((k + 0.2 + r() * 0.6) / n) * PLATE_W, k); };

export const VIEWS: Record<string, View> = {
  mead: {
    far: () => { const q = far(); const a = ridge(11, 11, [1, 2, 3, 5]); q.land((x) => 46 + a(x), P.mead.f, 1); const b = ridge(12, 8, [2, 3, 5]); q.land((x) => 78 + b(x), ['#4f7a74', '#5c8a7c', '#6e9c84', '#86b08e', '#a8c89c'], 2); return q; },
    near: (r) => { const q = near(); const a = ridge(13, 8, [1, 3, 4]); const line = (x: number): number => 48 + a(x); along(r, 13, (x, k) => { if (k % 4 !== 3) q.crown(x, line(x) - 7 - r() * 4, 6 + r() * 6, P.mead.n, 9); }); q.land(line, P.mead.n, 3); for (const x of [120, 132, 146]) q.pole(x, line(x) + 4, x + 1, line(x) - 11 - (x % 5), 2.6, 2, hex('#6c7c78'), hex('#a4b0a0')); return q; },
  },
  rust: {
    far: (r) => { const q = far(); const a = ridge(21, 13, [1, 2, 4]); const line = (x: number): number => 52 + a(x); const pal: Pal = ['#7a4a58', '#8e565a', '#a4665c', '#bd7c62', '#dba074']; along(r, 46, (x) => q.crown(x, line(x) - 1, 5 + r() * 4, pal)); q.land(line, pal, 4); return q; },
    near: (r) => { const q = near(); const a = ridge(22, 7, [1, 2, 5]); const line = (x: number): number => 56 + a(x); const pals: Pal[] = [['#3a1a20', '#5e2820', '#8a3a22', '#b85628', '#e8903e'], ['#42200f', '#6e3a18', '#a06020', '#cc8a2c', '#f2c052'], ['#34141e', '#561c24', '#7c2628', '#a83c2e', '#d86a40']]; along(r, 30, (x, k) => q.crown(x, line(x) - 9 - r() * 9, 8 + r() * 7, pals[k % 3]!, 14)); q.land(line, ['#2c1620', '#42201f', '#5c2e24', '#7a4228', '#a86434'], 5); return q; },
  },
  frost: {
    far: () => { const q = far(); const a = ridge(31, 26, [2, 3, 5, 8], 1); q.land((x) => 50 + a(x), ['#7a92b8', '#8ba4c6', '#a2bad6', '#c0d4e6', '#f2f8fc'], 6, { lit: 6, band: 11, grain: 9 }); const b = ridge(32, 16, [3, 5, 7], 1); q.land((x) => 82 + b(x), ['#667ea6', '#7690b4', '#8ea8c8', '#b2c8de', '#e8f1f8'], 7, { lit: 4, band: 9 }); return q; },
    near: (r) => { const q = near(); const a = ridge(33, 9, [1, 2, 4]); const line = (x: number): number => 54 + a(x); const pal: Pal = ['#1e3450', '#28425e', '#38566e', '#5a7a8e', '#e4eef6']; along(r, 34, (x) => q.pine(x, line(x) + 4, 18 + r() * 24, pal, true)); q.land(line, ['#6a84a8', '#829cbc', '#a2bad2', '#c8d8e6', '#f6fafc'], 8, { lit: 5 }); along(r, 9, (x) => q.pine(x, line(x) + 16 + r() * 10, 26 + r() * 14, ['#16283e', '#1e344c', '#2c485e', '#486878', '#f0f6fa'], true)); return q; },
  },
  mire: {
    far: (r) => { const q = far(); const a = ridge(41, 5, [1, 2, 3]); const line = (x: number): number => 72 + a(x); const pal: Pal = ['#5c7a76', '#68887e', '#789888', '#8caa94', '#aac2a4']; along(r, 8, (x) => { const y = line(x) + 3; const w = 9 + r() * 5; for (let j = 0; j < 9; j++) for (let i = -w * (j / 9); i <= w * (j / 9); i++) q.put(x + i, y - 13 + j, hex(i < 0 ? '#7a948c' : '#5e7c78')); for (let j = 0; j < 6; j++) for (let i = -w * 0.72; i < w * 0.72; i++) q.put(x + i, y - 4 + j, hex('#6a8880')); }); q.pole(300, 78, 303, 34, 3, 2, hex('#5e7c78'), hex('#7a948c')); q.pole(303, 36, 303, 24, 4, 0.4, hex('#546f6e'), hex('#7a948c')); q.land(line, pal, 9); return q; },
    near: (r) => { const q = near(); const a = ridge(42, 4, [1, 3, 5]); const line = (x: number): number => 66 + a(x); const d = hex('#1c3630'); const l = hex('#35564a'); const br = (x: number, y: number, an: number, len: number, w: number): void => { const X = x + Math.cos(an) * len; const Y = y + Math.sin(an) * len; q.pole(x, y, X, Y, w, w * 0.6, d, l); if (len > 5) { br(X, Y, an - 0.3 - r() * 0.4, len * 0.68, w * 0.6); br(X, Y, an + 0.3 + r() * 0.4, len * 0.68, w * 0.6); } else for (let j = 0; j < 6 + r() * 12; j++) q.put(X, Y + j, hex('#3e6450')); }; along(r, 11, (x) => br(x, line(x) + 3, -1.57 + (r() - 0.5) * 0.4, 15 + r() * 8, 2)); q.land(line, ['#16302c', '#1e3e36', '#2c5244', '#406a52', '#6e9268'], 10); for (let k = 0; k < 90; k++) { const x = r() * PLATE_W; const y = line(x) + 12 + r() * 26; for (let i = 0; i < 6 + r() * 14; i++) q.put(x + i, y, hex('#7ea89a')); } return q; },
  },
  ribs: {
    far: (r) => { const q = far(); const a = ridge(51, 6, [1, 2]); const line = (x: number): number => 76 + a(x); for (let k = 0; k < 9; k++) { const x = 110 + k * 27; const h = 58 - Math.abs(k - 4) * 6; let [px, py] = [x, line(x) + 4]; for (let i = 1; i <= 22; i++) { const v = i / 22; const X = x + Math.sin(v * 2.7) * 17 - v * 9; const Y = line(x) + 4 - v * h; q.pole(px, py, X, Y, 3.6 * (1 - v) + 0.7, 3.4 * (1 - v) + 0.6, hex('#a89a92'), hex('#d6c8b4')); [px, py] = [X, Y]; } } q.land(line, ['#8a7a80', '#9c8a88', '#b09c92', '#c6b29e', '#e4d2b4'], 11); void r; return q; },
    near: (r) => { const q = near(); const a = ridge(52, 9, [1, 2, 3]); const line = (x: number): number => 58 + a(x); along(r, 7, (x, k) => { let [px, py] = [x, line(x) + 4]; const s = k % 2 ? 1 : -1; const h = 22 + r() * 22; for (let i = 1; i <= 14; i++) { const v = i / 14; const X = x + s * (Math.sin(v * 2.4) * 10 - v * 4); const Y = line(x) + 4 - v * h; q.pole(px, py, X, Y, 2.6 * (1 - v) + 0.6, 2.4 * (1 - v) + 0.5, hex('#7c6a62'), hex('#cbb898')); [px, py] = [X, Y]; } }); q.land(line, ['#4a3a42', '#5e4a4c', '#7a6058', '#987c68', '#cbb088'], 12); return q; },
  },
  glass: {
    far: () => { const q = far(); const a = ridge(61, 14, [1, 2, 3]); const st = (x: number): number => 60 + Math.round(a(x) / 9) * 9; q.land(st, ['#c08a78', '#cf9a80', '#dfae8c', '#ecc49c', '#fbe2b6'], 13, { lit: 3, band: 9 }); return q; },
    near: (r) => { const q = near(); const a = ridge(62, 9, [1, 2, 4]); const line = (x: number): number => 60 + a(x); along(r, 9, (x) => { for (const [d, h, w] of [[-6, 16, 3], [0, 30 + r() * 14, 4.4], [6, 20, 3]] as const) for (let j = 0; j < h; j++) { const ww = w * (1 - j / h) + 0.4; for (let i = -ww; i <= ww; i++) q.put(x + d + i + j * d * 0.02, line(x) + 4 - j, hex(i < -ww * 0.3 ? '#b4f0ea' : i < ww * 0.4 ? '#5cb8bc' : '#348690')); } }); q.land(line, ['#8a5648', '#a56a50', '#c2845a', '#dca26c', '#f6d08e'], 14); return q; },
  },
  petal: {
    far: (r) => { const q = far(); const a = ridge(71, 10, [1, 2, 3]); const line = (x: number): number => 58 + a(x); const pal: Pal = ['#a07e9e', '#b48cac', '#c89eba', '#dcb4c8', '#f2d2da']; along(r, 40, (x) => q.crown(x, line(x) - 1, 5 + r() * 4, pal)); q.land(line, pal, 15); return q; },
    near: (r) => { const q = near(); const a = ridge(72, 8, [1, 2, 4]); const line = (x: number): number => 56 + a(x); along(r, 22, (x, k) => q.crown(x, line(x) - 10 - r() * 6, 8 + r() * 6, k % 3 ? ['#6e2e56', '#96406c', '#c26288', '#e492a8', '#ffd0d0'] : ['#7c4a72', '#a86a90', '#cc92ae', '#eabaca', '#ffeae8'], 14)); q.land(line, ['#3e4a4e', '#4c6054', '#62785a', '#86966a', '#bcc08c'], 16); return q; },
  },
  cinder: {
    far: () => { const q = far(); const a = ridge(81, 9, [2, 3, 5], 1); const cone = (x: number): number => Math.max(0, 62 - Math.abs(x - 330) * 0.62); const line = (x: number): number => 84 + a(x) - (cone(x) > 54 ? 54 - (cone(x) - 54) * 0.4 : cone(x)); q.land(line, ['#54303c', '#663a40', '#7a4844', '#945a4a', '#c07a54'], 17, { band: 10 }); for (const [x0, l, d] of [[330, 40, 0.2], [322, 30, -0.5], [338, 34, 0.6]] as const) { let x: number = x0; for (let j = 0; j < l; j++) { x += d * 0.8 + Math.sin(j * 0.7) * 0.7; for (let i = 0; i < 2; i++) q.put(x + i, line(x0) + 2 + j, hex(i ? '#ff9a3c' : '#ffd070')); } } return q; },
    near: (r) => { const q = near(); const a = ridge(82, 12, [2, 3, 5], 1); const line = (x: number): number => 60 + a(x); along(r, 17, (x) => { const h = 16 + r() * 22; q.pole(x, line(x) + 4, x + (r() - 0.5) * 8, line(x) - h, 2, 0.5, hex('#1c0f14'), hex('#40262a')); for (const s of [0.4, 0.62]) q.pole(x, line(x) + 4 - h * s, x + (r() < 0.5 ? -8 : 8), line(x) - h * s - 7, 1, 0.4, hex('#1c0f14')); }); q.land(line, ['#1a0d14', '#28141a', '#3a1e20', '#542c28', '#8a4634'], 18); for (let k = 0; k < 16; k++) { let x = r() * PLATE_W; const y0 = line(x) + 8 + r() * 14; for (let j = 0; j < 12; j++) { x += (r() - 0.4) * 3; q.put(x, y0 + j, hex(r() < 0.4 ? '#ffc060' : '#ee6a22')); } } return q; },
  },
};
/** Every view on one sheet: name → [x, y, w, h]. */
export function ownPlates(): { img: Pixmap; at: Record<string, [number, number, number, number]> } {
  const ids = Object.keys(VIEWS);
  const img = new Pixmap(PLATE_W * 2, ids.length * FAR_H);
  const at: Record<string, [number, number, number, number]> = {};
  ids.forEach((id, i) => {
    const v = VIEWS[id]!;
    const f = v.far(rng(700 + i));
    const n = v.near(rng(800 + i));
    img.blit(f.p, 0, i * FAR_H);
    img.blit(n.p, PLATE_W, i * FAR_H);
    at[`${id}.far`] = [0, i * FAR_H, PLATE_W, FAR_H];
    at[`${id}.near`] = [PLATE_W, i * FAR_H, PLATE_W, NEAR_H];
  });
  return { img, at };
}
void mix;
