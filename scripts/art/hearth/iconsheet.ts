/** The bag's pictures (T-176): the sandbox's own things by hand, its objects from their own carvings, its blocks from their own stone. */
import { Pixmap } from '../../lib/pixmap.ts';
import { OBJECTS } from '../../../src/game/hearth/data/objects.ts';
import { Bench } from './bench.ts';
import { BLOCK_COLS, BLOCKS, paintBlocks, paintWalls } from './ground.ts';
import { OWN } from './icons.ts';
import { carveObject, seedOf } from './objects.ts';

export const ICON = 24;
const NAMES = BLOCKS.map((m) => m.id);
let blocks: Pixmap | null = null;
let walls: ReturnType<typeof paintWalls> | null = null;
const lit = (c: number, k: number): number => {
  const f = (s: number): number => { const v = (c >>> s) & 255; return Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))); };
  return ((f(24) << 24) | (f(16) << 16) | (f(8) << 8) | (c & 255)) >>> 0;
};
const outline = (p: Pixmap, ink = 0x0b090cff): void => {
  const was = p.data.slice();
  const has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < p.w && y < p.h && was[(y * p.w + x) * 4 + 3]! > 0;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!has(x, y) && (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1))) p.put(x, y, ink);
};
/** A block as a cube, its faces cut from the very stone it is laid with. */
function cube(name: string, n: number): Pixmap {
  const p = new Pixmap(n, n);
  blocks ??= paintBlocks();
  const i = NAMES.indexOf(name);
  const [X, Y] = [(i % BLOCK_COLS) * 176, Math.floor(i / BLOCK_COLS) * 196];
  const q = n / 24;
  const w = Math.round(15 * q);
  const d = Math.round(6 * q);
  const [x0, y0] = [Math.round(1.5 * q), Math.round(7.5 * q)];
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) p.put(x0 + x, y0 + y, blocks.get(X + 16 + x, Y + 16 + y));
  for (let k = 0; k < d; k++) for (let x = 0; x < w; x++) p.put(x0 + x + k + 1, y0 - k - 1, lit(blocks.get(X + 16 + x, Y + 16 + ((k * 2) % 16)), 1.26));
  for (let k = 0; k < d; k++) for (let y = 0; y < w; y++) p.put(x0 + w + k, y0 + y - k, lit(blocks.get(X + 16 + ((k * 2) % 16), Y + 16 + y), 0.62));
  outline(p);
  return p;
}
/** A roof as a little gable of its own covering. */
function gable(name: string, n: number): Pixmap {
  const p = new Pixmap(n, n);
  blocks ??= paintBlocks();
  const i = NAMES.indexOf(name);
  const [X, Y] = [(i % BLOCK_COLS) * 176, Math.floor(i / BLOCK_COLS) * 196];
  const q = n / 24;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x + 0.5) / q; const v = (y + 0.5) / q;
    const back = v > 4 && v < 18.5 && u > 7 + (18.5 - v) * 0.55 && u < 22.6 - Math.max(0, 7 - v) * 0;
    const top = 4 + Math.abs(u - 8.6) * 1.52;
    if (v > top && v < 20 && u < 16.4 && u > 0.8) p.put(x, y, lit(blocks.get(X + 16 + (x % 64), Y + 16 + (y % 64)), v < top + 2.2 ? 1.3 : 0.52));
    else if (back && v > 4 && u > 8.6 + (v - 4) * 0.62 && u < 17 + (v - 4) * 0.42) p.put(x, y, lit(blocks.get(X + 16 + ((x + y) % 64), Y + 16 + (y % 64)), 1));
  }
  outline(p);
  return p;
}
/** A made wall as a hung panel; one with holes keeps them. */
function panel(name: string, n: number): Pixmap {
  walls ??= paintWalls();
  const at = walls.at[name]!;
  const p = new Pixmap(n, n);
  const q = n / 24;
  const [x0, y0, w, h] = [Math.round(3 * q), Math.round(3 * q), Math.round(17 * q), Math.round(17 * q)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = walls.img.get(at[0]! + x, at[1]! + y); if (c & 255) p.put(x0 + x, y0 + y, lit(c, 1.24)); }
  const e = Math.max(1, Math.round(1.6 * q));
  for (let k = 0; k < e; k++) for (let i = 0; i < w; i++) { p.put(x0 + i + k + 1, y0 + h + k, lit(p.get(x0 + Math.min(w - 1, i), y0 + h - 1) || 0x40383cff, 0.44)); p.put(x0 + w + k, y0 + i + k + 1, lit(p.get(x0 + w - 1, y0 + Math.min(h - 1, i)) || 0x40383cff, 0.44)); }
  outline(p);
  return p;
}
const fitIn = (img: Pixmap, n: number): Pixmap => {
  let [x0, y0, x1, y1] = [img.w, img.h, 0, 0];
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.data[(y * img.w + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
  const p = new Pixmap(n, n);
  p.blit(img, Math.round((n - (x1 - x0)) / 2) - x0, Math.round((n - (y1 - y0)) / 2) - y0);
  return p;
};
const ROOFS: Record<string, string> = { 'thatch-roof': 'thatch', 'clay-roof': 'clay', 'slate-roof': 'slate', 'copper-roof': 'copper-roof', 'glass-roof': 'glass-roof' };
/** One picture, `n` pixels square. */
export function ownIcon(id: string, n: number): Pixmap {
  const draw = OWN[id];
  if (draw) {
    const b = new Bench(24, 24, (n - 2) / 24, 2 / ((n - 2) / 24), seedOf(id));
    draw(b);
    return fitIn(b.finish({ cast: 0 }).img, n);
  }
  if (ROOFS[id]) return gable(ROOFS[id]!, n);
  if (id.endsWith('-block') && NAMES.includes(id.slice(0, -6))) return cube(id.slice(0, -6), n);
  if (id.endsWith('-wall')) return panel(id.slice(0, -5), n);
  const o = OBJECTS.get(id);
  if (!o) throw new Error(`No picture for ${id}`);
  // The largest carving that still fits with its overhang.
  for (let S = Math.min((n - 3) / Math.max(o.w, o.h) / 16, n / 24 * 1.4); S > 0.1; S *= 0.93) {
    const { img } = carveObject(o, 0, S);
    let [x0, y0, x1, y1] = [img.w, img.h, 0, 0];
    for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.data[(y * img.w + x) * 4 + 3]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
    if (x1 - x0 <= n && y1 - y0 <= n) return fitIn(img, n);
  }
  throw new Error(`${id} does not fit its slot`);
}
export const OWN_COLS = 32;
export function ownSheet(ids: readonly string[], n: number): Pixmap {
  const sheet = new Pixmap(OWN_COLS * n, Math.ceil(ids.length / OWN_COLS) * n);
  ids.forEach((id, i) => sheet.blit(ownIcon(id, n), (i % OWN_COLS) * n, Math.floor(i / OWN_COLS) * n));
  return sheet;
}

