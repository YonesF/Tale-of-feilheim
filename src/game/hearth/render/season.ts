/**
 * The year's clothes (T-176): grass, leaves and far hills in the colours of the season, mixed from the sheets that are
 * there. Only what the Hearth remembers has a season; the ash beyond it keeps none.
 */
import type { SeasonId } from '../data/year.ts';
import { canvas, inkOf, SHEETS, type HearthArt, type Picture, type Twice } from './art.ts';

type RGB = readonly [number, number, number];
type Kind = 'tree' | 'grass' | 'hill';
const ramp = (s: string): readonly RGB[] => s.split(' ').map((h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)] as const);
/** For each season and each kind of green the colours it turns to, dark to light; two of them take turns in patches. */
const TURNS: Readonly<Record<SeasonId, Partial<Record<Kind, readonly (readonly RGB[])[]>>>> = {
  thaw: {
    tree: [ramp('12240f 23451c 3f7228 6da33a a3cf58 dcf19a'), ramp('1b2a12 3a5a22 66903a 9cc45a cfe68a f4fbc8')],
    grass: [ramp('16290f 2b4f1c 4d8230 7db544 b4dd66 e6f7a8')],
    hill: [ramp('2c5230 447a3c 6aa44c 96c864 c4e48c ecf8c0')],
  },
  high: {},
  fall: {
    tree: [ramp('260c0a 561a12 8e3318 c85a22 ee9438 ffd278'), ramp('2e1a08 643c0e a26a16 d89c2c f4c858 fff0b0'), ramp('2c1208 5e280e 964a16 cc7a26 eeac46 ffdf94')],
    grass: [ramp('231c0c 453a16 756022 a68a36 cfb458 f0dfa0'), ramp('24200e 494418 716c28 9a923c c2b75c e8dea0')],
    hill: [ramp('4e4a24 78703a a49a50 c8bc6c e2d892 f6f0c8'), ramp('5a4622 8c6e30 bc9844 dcbc64 eed88e faf0c4'), ramp('54331c 8a5426 bc7c34 daa24e ecc67c f8e6b0')],
  },
  white: {
    tree: [ramp('16242c 2f4854 587684 93b0c0 d4e4f0 ffffff')],
    grass: [ramp('25384c 47637e 7898b4 aec8de deecf8 ffffff')],
    hill: [ramp('5c7892 7f9cb6 a4bfd6 c6daea e2eef8 fbfeff')],
  },
};
const hash = (x: number, y: number): number => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise that comes round again after `wrap` pixels, so that a strip laid end to end shows no joint. */
function soft(x: number, y: number, n: number, wrap = 1024): number {
  const m = wrap / n;
  const X = Math.floor(x / n) % m; const Y = Math.floor(y / n);
  const Q = (X + 1) % m;
  const s = (k: number) => k * k * (3 - 2 * k);
  const u = s(x / n - Math.floor(x / n)); const v = s(y / n - Y);
  const a = hash(X, Y) + (hash(Q, Y) - hash(X, Y)) * u;
  const b = hash(X, Y + 1) + (hash(Q, Y + 1) - hash(X, Y + 1)) * u;
  return a + (b - a) * v;
}
const PATCH: Readonly<Record<Kind, number>> = { tree: 8, grass: 32, hill: 32 };
/** Turns whatever is green in a part of a canvas. */
function turn(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, kind: Kind, season: SeasonId, blossom = false, down = 0): void {
  const list = TURNS[season][kind];
  if (!list || w < 1 || h < 1) return;
  const img = g.getImageData(x0, y0, w, h);
  const p = img.data;
  const n = PATCH[kind];
  const wrap = kind === 'grass' ? 128 : kind === 'hill' ? w : 1024;
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    if (p[o + 3]! < 8) continue;
    const r = p[o]!; const q = p[o + 1]!; const b = p[o + 2]!;
    if ((q < r * 0.99 && (kind !== 'tree' || q < r * 0.84 || b > q * 0.72)) || q < b * 1.07 || Math.max(r, q, b) - Math.min(r, q, b) < 12) continue;
    const l = (r * 0.3 + q * 0.56 + b * 0.14) / 255;
    const k = Math.max(0, Math.min(1, (l - 0.05) / (kind === 'hill' ? 0.75 : 0.66)));
    const v = list.length < 2 ? 0 : soft(x, y + down, n, wrap) * 0.8 + soft(x, y + down, 4, wrap) * 0.2;
    let c = list[Math.min(list.length - 1, Math.floor(v * list.length))]!;
    if (blossom && k > 0.34 && soft(x + x0 + 90, y + y0, 6) * 0.7 + hash(x + x0, y + y0) * 0.3 > 0.6) c = BLOSSOM;
    const at = k * (c.length - 1);
    const i = Math.min(c.length - 2, Math.floor(at));
    const f = at - i;
    for (let j = 0; j < 3; j++) p[o + j] = Math.round(c[i]![j]! + (c[i + 1]![j]! - c[i]![j]!) * f);
  }
  g.putImageData(img, x0, y0);
}
const BLOSSOM = ramp('6e3a4e b06a84 e29ab0 f8c6d4 ffe6ec ffffff');
const copy = (pic: Picture): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } => { const w = 'naturalWidth' in pic ? pic.naturalWidth : pic.width; const h = 'naturalHeight' in pic ? pic.naturalHeight : pic.height; const c = canvas(w, h); const g = inkOf(c, true); g.drawImage(pic, 0, 0); return { c, g }; };
/** What of the smaller things out of doors goes with the year. */
const GREEN = ['bush-honeyberry', 'flax', 'emberwheat-wild', 'roundroot-wild', 'madder', 'woad', 'weld', 'reeds', 'sunsquash-wild', 'sprout'];
const LANDS_AT = 8;

/** The same pictures dressed for a season, a piece at a time, so that no frame waits for the year. */
export function* dressing(art: HearthArt, season: SeasonId): Generator<void, HearthArt> {
  if (season === 'high') return art;
  const trees = copy(art.trees.as);
  for (const [name, at] of Object.entries(SHEETS.trees.at)) {
    if (name.startsWith('tree-pine') && season !== 'white') continue;
    if (season === 'white' && /^tree-(rust|petal|char|pine)/.test(name)) { laden(trees.g, at[0], at[1], at[2], Math.round(at[3] * 0.72)); yield; continue; }
    turn(trees.g, at[0], at[1], at[2], at[3], 'tree', season, season === 'thaw' && name.startsWith('tree-oak'));
    yield;
  }
  const grounds = copy(art.grounds.as);
  for (let i = 0; i < LANDS_AT; i++) {
    const x = (i % SHEETS.grounds.cols) * 176;
    const y = Math.floor(i / SHEETS.grounds.cols) * 196;
    turn(grounds.g, x, y, 176, 196, 'grass', season);
    if (season === 'white') snowed(grounds.g, x, y + 128, 128, 28);
    if (season === 'white') snowed(grounds.g, x, y + 156, 32, 28);
    yield;
  }
  // Tufts on opened earth go with the year as well; whether snow lies on it depends on what is over it.
  const e = SHEETS.grounds.ids.indexOf('earth');
  if (e >= 0) turn(grounds.g, (e % SHEETS.grounds.cols) * 176, Math.floor(e / SHEETS.grounds.cols) * 196, 176, 196, 'grass', season);
  yield;
  const things = copy(art.things.as);
  for (const [name, at] of Object.entries(SHEETS.things.at)) if (GREEN.some((q) => name === q || name.startsWith(`${q}.`))) turn(things.g, at[0], at[1], at[2], at[3], 'grass', season);
  const as = (c: HTMLCanvasElement, was: Twice): Twice => ({ as: c, ash: was.ash });
  return { ...art, trees: as(trees.c, art.trees), grounds: as(grounds.c, art.grounds), things: as(things.c, art.things) };
}
/** Snow in a crown that keeps its own leaves: where the light falls on it, and on every twig that has nothing over it. */
function laden(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number): void {
  const img = g.getImageData(x0, y0, w, h);
  const p = img.data;
  const was = p.slice();
  const c = TURNS.white.tree![0]!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4;
    if (was[o + 3]! < 128) continue;
    let up = 0;
    while (up < 7 && y - up - 1 >= 0 && was[((y - up - 1) * w + x) * 4 + 3]! >= 128) up++;
    const l = (was[o]! * 0.36 + was[o + 1]! * 0.5 + was[o + 2]! * 0.14) / 255;
    const deep = 2 + soft(x + x0, y, 4) * 4;
    const on = up < deep ? 1 : l > 0.46 + soft(x + x0, y, 8) * 0.22 ? 0.8 : 0;
    if (!on) continue;
    const k = up < deep && up > 0 ? c[5]! : c[Math.min(5, 2 + Math.floor(l * 5))]!;
    for (let j = 0; j < 3; j++) p[o + j] = Math.round(was[o + j]! + ((up === 0 ? c[3]![j]! : k[j]!) - was[o + j]!) * on);
  }
  g.putImageData(img, x0, y0);
}
/** Snow over far slopes that were never green. */
function paled(g: CanvasRenderingContext2D, y0: number, w: number, h: number): void {
  const img = g.getImageData(0, y0, w, h);
  const p = img.data;
  for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o += 4) {
    if (p[o + 3]! < 8) continue;
    const [r, q, b] = [p[o]!, p[o + 1]!, p[o + 2]!];
    if (Math.max(r, q, b) - Math.min(r, q, b) < 26) continue;
    const l = (r * 0.36 + q * 0.5 + b * 0.14) / 255;
    const k = 0.5 + soft(x, y + y0, 16, w) * 0.34;
    const t = [150 + l * 118, 172 + l * 100, 200 + l * 70];
    for (let j = 0; j < 3; j++) p[o + j] = Math.min(255, Math.round(p[o + j]! + (t[j]! - p[o + j]!) * k));
  }
  g.putImageData(img, 0, y0);
}
/** Snow along the upper edge of a strip of ground. */
function snowed(g: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number): void {
  const img = g.getImageData(x0, y0, w, h);
  const p = img.data;
  for (let x = 0; x < w; x++) {
    let y = 0;
    // Blades that stand alone stick out of it; the snow begins where the ground closes.
    while (y < h && (p[(y * w + x) * 4 + 3]! < 128 || (y < h - 1 && p[((y + 1) * w + x) * 4 + 3]! < 128))) y++;
    const deep = 3 + Math.round(soft(x + x0, 7, 5) * 4);
    for (let k = 0; k < deep && y + k < h; k++) {
      const o = ((y + k) * w + x) * 4;
      const c = k === 0 ? [255, 255, 255] : k < deep - 2 ? [236, 244, 252] : k === deep - 2 ? [206, 222, 240] : [160, 184, 212];
      p[o] = c[0]!; p[o + 1] = c[1]!; p[o + 2] = c[2]!; p[o + 3] = 255;
    }
  }
  g.putImageData(img, x0, y0);
}
/** A far view in this season's colours, on a canvas of its own. */
export function* dressHill(pic: Picture, at: readonly number[], season: SeasonId): Generator<void, HTMLCanvasElement> {
  const c = canvas(at[2]!, at[3]!);
  const g = inkOf(c, true);
  g.drawImage(pic, at[0]!, at[1]!, at[2]!, at[3]!, 0, 0, at[2]!, at[3]!);
  for (let y = 0; y < at[3]!; y += 20) { turn(g, 0, y, at[2]!, Math.min(20, at[3]! - y), 'hill', season, false, y); if (season === 'white') paled(g, y, at[2]!, Math.min(20, at[3]! - y)); yield; }
  return c;
}
/** The colours of single blades of grass, dark and light. */
export const BLADES: Readonly<Record<SeasonId, readonly [string, string, string]>> = { thaw: ['#4d8230', '#7db544', '#b4dd66'], high: ['#2f6a2c', '#4f9438', '#86c050'], fall: ['#756022', '#a68a36', '#cfb458'], white: ['#7898b4', '#aec8de', '#eef6ff'] };
/** What comes down from a tree by itself: how many, and in which colours. */
export const SHED: Readonly<Record<SeasonId, { readonly n: number; readonly of: readonly string[] }>> = { thaw: { n: 2, of: ['#ffd6e0', '#fff4f4', '#f0a8bc'] }, high: { n: 0, of: ['#86c050'] }, fall: { n: 4, of: ['#e08a34', '#c8542c', '#f0b848', '#a83c20'] }, white: { n: 1, of: ['#ffffff', '#dfeaf6'] } };
