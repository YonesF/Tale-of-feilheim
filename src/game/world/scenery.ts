/**
 * The realms' scenery (T-170), painted by scripts/art/scenery and laid here: the ground and masonry of every place, cut
 * by tile from blocks 8 × 8 tiles large, and the great walls behind the rooms, with the deep that shows through them.
 * Nothing here decides what is solid: it reads the same tiles the physics does, and only draws them.
 *
 * Every tile's look depends on its own cell and those within `REACH` of it, so the renderer's chunks and bands join
 * without a seam and an edit repaints exactly what it changed (T-054, T-055). No DOM at import.
 */
import { SCENERY } from '../../generated/scenery.ts';
import { styleAt } from './stjernheim.ts';
import type { Tone } from './firelight.ts';
import type { AreaDef } from './types.ts';

type Ink = CanvasRenderingContext2D;

export interface ScenerySheets {
  mass: HTMLImageElement;
  crypt: HTMLImageElement;
  deep: HTMLImageElement;
  air: HTMLImageElement;
  props: HTMLImageElement;
  walls: HTMLImageElement;
  shops: HTMLImageElement;
  fen: HTMLImageElement;
  /** Aurelheim's houses, statues and stonework. */
  sun: HTMLImageElement;
  /** Stjernheim's gatehouse and its dividing tower. */
  star: HTMLImageElement;
  /** What sways: things hung from ceilings, and grass. */
  life: HTMLImageElement;
  /** The cities beyond the four vigils. */
  cities: HTMLImageElement;
  /** What grows, breaks and lies in the lands of the East Road, on two sheets. */
  lands: readonly HTMLImageElement[];
}

const T = 16;
const CELL = SCENERY.mass.cell;
const COLS = SCENERY.mass.cols;
/** How many tiles away an open tile still changes how a solid one is drawn: its gloom deepens this far in. */
export const REACH = 4;

/** Tiles you see through or past: everything else is matter, and hides the edges of what stands beside it. */
const AIR = new Set(['.', ':', '=', '^', 'C', 'G', 't', 'p', 'q', 'b', 'n', 'f', 'a', 'W', 'K', 'T']);
/** The same by character code: the ground asks it of some sixty tiles for every one it paints. */
const OPEN = new Uint8Array(256);
for (const ch of AIR) OPEN[ch.charCodeAt(0)] = 1;
const LAID = new Set(['#', 'B', 'F', '=']);
/** Ground that can be dug (T-055, T-059): the block it is cut from, and the row of the vein cell lying in it. */
const DUG: Readonly<Record<string, readonly [string, number]>> = { d: ['soil', -1], o: ['soil', 0], k: ['soil', 1], r: ['stone', -1], u: ['stone', 2], i: ['stone', 3], v: ['stone', 4], e: ['stone', 5], w: ['ward', 6] };
const BUILT = 'hsjcxyz';
const VEIN = SCENERY.mass.vein;

const index = new Map<string, number>(SCENERY.mass.ids.map((id, i) => [id, i]));
const cell = (id: string): number => index.get(id) ?? 0;
/** Where the second painting of a natural ground lies, by block. */
const ALT = SCENERY.mass.ids.map((id) => (SCENERY.mass.alt as unknown as Readonly<Record<string, readonly number[]>>)[id]);

/** The night of a place (T-170): the colour its dark is made of and how much of it, and what drifts in its air. */
export interface Ambience {
  shade: readonly [number, number, number];
  /** Share of the area's darkness kept. */
  keep: number;
  mote: string;
  /** Pixels a second the motes rise (falling when negative). */
  rise: number;
  mist: number;
}
const NIGHT: Readonly<Record<string, Ambience>> = {
  crypt: { shade: [9, 9, 20], keep: 0.76, mote: '#8a86a0', rise: 2, mist: 0.5 },
  moon: { shade: [8, 14, 30], keep: 0.66, mote: '#b9cdea', rise: -3, mist: 0.75 },
  cinder: { shade: [22, 8, 12], keep: 0.75, mote: '#f08a3c', rise: 9, mist: 0.34 },
  pit: { shade: [13, 9, 11], keep: 0.74, mote: '#8d8078', rise: 3, mist: 0.6 },
  oath: { shade: [8, 12, 26], keep: 0.74, mote: '#a9b4cc', rise: 2, mist: 0.4 },
  vow: { shade: [17, 9, 13], keep: 0.73, mote: '#e8a45a', rise: 6, mist: 0.4 },
  // The delves, each in its own colour; the Hush keeps nearly all its dark, for the dark is what it is.
  cellar: { shade: [18, 11, 9], keep: 0.72, mote: '#c99a5a', rise: 2, mist: 0.2 },
  barrow: { shade: [6, 14, 14], keep: 0.76, mote: '#8fb09a', rise: 2, mist: 0.6 },
  foundry: { shade: [24, 9, 7], keep: 0.7, mote: '#ffa04a', rise: 16, mist: 0.2 },
  undercrown: { shade: [12, 9, 26], keep: 0.72, mote: '#b9a4f0', rise: 3, mist: 0.4 },
  oubliette: { shade: [15, 11, 10], keep: 0.78, mote: '#a08a70', rise: -2, mist: 0.4 },
  rootvault: { shade: [22, 7, 18], keep: 0.7, mote: '#f0a0b8', rise: -4, mist: 0.4 },
  moonwell: { shade: [5, 14, 26], keep: 0.7, mote: '#bfeaf4', rise: 4, mist: 0.7 },
  hush: { shade: [7, 8, 17], keep: 0.86, mote: '#59607c', rise: 0, mist: 0.2 },
  cradle: { shade: [24, 5, 9], keep: 0.72, mote: '#ff8a8a', rise: 5, mist: 0.4 },
  well: { shade: [13, 10, 9], keep: 0.78, mote: '#8f7a64', rise: -2, mist: 0.2 },
  undercroft: { shade: [10, 10, 15], keep: 0.78, mote: '#8a86a0', rise: -1, mist: 0.2 },
};
/** The ambience at a column, fading from one stretch to the next over twelve columns. */
export function ambience(a: AreaDef, col: number): Ambience | null {
  if (a.id !== 'crypt') return NIGHT[a.id] ?? null;
  let k = 0;
  while (k + 1 < CRYPT_STONE.length && CRYPT_STONE[k + 1][0] <= col) k++;
  const here = NIGHT[CRYPT_STONE[k][1]];
  const next = CRYPT_STONE[k + 1];
  const last = CRYPT_STONE[k][0];
  const toNext = next ? next[0] - col : 99;
  const other = toNext < 6 ? NIGHT[next[1]] : k > 0 && col - last < 6 ? NIGHT[CRYPT_STONE[k - 1][1]] : null;
  if (!other) return here;
  const f = 0.5 - Math.min(toNext, col - last) / 12;
  const mix = (p: number, q: number) => p + (q - p) * f;
  return { ...here, shade: [0, 1, 2].map((i) => Math.round(mix(here.shade[i], other.shade[i]))) as unknown as Ambience['shade'], keep: mix(here.keep, other.keep), mist: mix(here.mist, other.mist) };
}

/** The crypt's stone, by column: where each begins. */
const CRYPT_STONE: ReadonlyArray<readonly [number, string]> = [[0, 'crypt'], [75, 'moon'], [103, 'cinder'], [144, 'pit'], [184, 'oath'], [224, 'crypt'], [239, 'vow']];

/** Which block a tile is cut from: by place, and in the Wildlands by the land it lies in. */
export function massOf(a: AreaDef, c: number, ch: string, r = 0): number {
  switch (a.id) {
    case 'crypt': {
      let id = 'crypt';
      for (const [from, name] of CRYPT_STONE) if (c >= from) id = name;
      return cell(id);
    }
    case 'wilds':
      if (ch === 'B') return cell('ruin');
      return cell(a.biomes?.[Math.max(0, Math.min(a.biomes.length - 1, c))] ?? 'r');
    case 'kingdom':
      return cell(ch === 'B' ? 'ruin' : 'kingdom');
    case 'stjernheim':
      return cell(styleAt(c, r));
    case 'aurelheim':
      return cell(ch === 'P' ? 'sunpave' : ch === '#' ? 'aurelheim' : 'marble');
    default:
      if (index.has(a.id)) return cell(a.id);
      return cell(a.theme === 'cave' ? 'cave' : a.theme === 'interior' ? 'hall' : ch === 'B' ? 'ruin' : a.theme === 'kingdom' ? 'kingdom' : 'crypt');
  }
}

/** Whether this tile is one the scenery lays (the rest stay the renderer's own). */
export const lays = (ch: string): boolean => LAID.has(ch) || ch in DUG || BUILT.includes(ch) || ch === 'p' || ch === 'q' || ch === 'b';

const mod = (n: number, m: number): number => ((n % m) + m) % m;
function hash(c: number, r: number): number {
  let h = Math.imul(c, 374761393) + Math.imul(r, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Which of a ground's three paintings lies in an eight-tile block: any for the even ones, and for the odd one that neither neighbour has. */
function painting(bx: number, by: number): number {
  const even = (x: number) => hash(x + 5, by) % 3;
  if (!(bx & 1)) return even(bx);
  const l = even(bx - 1);
  const r = even(bx + 1);
  return l !== r ? 3 - l - r : (l + 1 + (hash(bx, by) & 1)) % 3;
}

/** One 16 × 16 piece of the vein cell. */
function vein(g: Ink, sheet: HTMLImageElement, i: number, x: number, y: number): void {
  const k = SCENERY.mass.ids.length;
  g.drawImage(sheet, (k % COLS) * CELL.w + (i % VEIN.cols) * T, Math.floor(k / COLS) * CELL.h + Math.floor(i / VEIN.cols) * T, T, T, x, y, T, T);
}

/** One tile of a place's masonry, for a wall that is not one: what hides a secret must look like its neighbours. */
export function layStone(g: Ink, sheet: HTMLImageElement, a: AreaDef, c: number, r: number, x: number, y: number): void {
  layTile(g, sheet, a, massOf(a, c, 'B', r), c, r, x, y, undefined, true);
}

/** One tile of a ledge one can drop through: an end, a middle, or the whole of a short one. */
function layLedge(g: Ink, sheet: HTMLImageElement, a: AreaDef, m: number, c: number, r: number): void {
  const row = a.tiles[r], ch = row[c], l = row[c - 1] !== ch, e = row[c + 1] !== ch;
  const k = l && e ? 6 : l ? 0 : e ? 5 : 1 + (hash(c, r) % 4);
  g.drawImage(sheet, (m % COLS) * CELL.w + 32 + k * T, Math.floor(m / COLS) * CELL.h + CELL.body + CELL.cap, T, CELL.cap, c * T, r * T - CELL.over, T, CELL.cap);
}

/** How far, in pixels, the ground on the right of a joint reaches over it at this height: earth wanders, dressed stone is toothed in. */
function reach(col: number, y: number, built: boolean): number {
  if (built) { const k = Math.floor(y / 8); return (k & 1 ? 11 : -5) + (hash(col, k) % 5) - 2; }
  const wave = (n: number, k: number) => { const i = Math.floor(y / n), f = y / n - i, s = f * f * (3 - 2 * f), v = (j: number) => (hash(col * 7 + k, j) % 1000) / 500 - 1; return v(i) + (v(i + 1) - v(i)) * s; };
  return Math.round(Math.max(-14, Math.min(14, wave(19, 1) * 12 + wave(7, 2) * 5)));
}
/** The neighbouring ground's share of a tile beside a joint (T-171), so no two of them meet in a ruled line. */
function joint(g: Ink, sheet: HTMLImageElement, a: AreaDef, m: number, c: number, r: number, side: -1 | 1, x: number, y: number): void {
  const ch = a.tiles[r]?.[c + side];
  if (!ch || !LAID.has(ch) || ch in DUG) return;
  const n = massOf(a, c + side, ch, r);
  if (n === m) return;
  const col = side > 0 ? c + 1 : c, built = !ALT[m] || !ALT[n], alt = ALT[n];
  const p = alt ? painting(Math.floor(c / 8), Math.floor(r / 8)) : 0;
  const sx = (p ? alt[p * 2 - 2] : (n % COLS) * CELL.w) + mod(c, 8) * T, sy = (p ? alt[p * 2 - 1] : Math.floor(n / COLS) * CELL.h) + mod(r, 8) * T;
  const w = (j: number) => Math.min(T, side * reach(col, r * T + j, built));
  for (let j = 0; j < T;) {
    const k = w(j);
    let e = j + 1;
    while (e < T && w(e) === k) e++;
    if (k > 0) {
      const dx = side > 0 ? T - k : 0;
      g.drawImage(sheet, sx + dx, sy + j, k, e - j, x + dx, y + j, k, e - j);
      g.fillStyle = 'rgba(6, 5, 12, .5)';
      g.fillRect(side > 0 ? x + dx : x + k - 1, y + j, 1, e - j);
      if (built && w(e) !== k) g.fillRect(x + dx, y + e - 1, k, 1);
    }
    j = e;
  }
}

/** One solid tile: its body, the gloom inside it, and what its open sides wear. */
function layTile(g: Ink, sheet: HTMLImageElement, a: AreaDef, m: number, c: number, r: number, x: number, y: number, dug?: readonly [string, number], direct = false): void {
  const at = (p: number, q: number): string => a.tiles[q]?.[p] ?? (q < 0 ? '.' : 'B');
  const air = (p: number, q: number): boolean => AIR.has(at(p, q));
  const ox = (m % COLS) * CELL.w;
  const oy = Math.floor(m / COLS) * CELL.h;
  const cut = (sx: number, sy: number, w: number, h: number, dx: number, dy: number) => g.drawImage(sheet, ox + sx, oy + sy, w, h, x + dx, y + dy, w, h);
  const u = mod(c, 8) * T;
  const h = hash(c, r);
  // Three paintings of each natural ground, taken eight tiles at a time.
  const alt = ALT[m];
  const p = alt ? painting(Math.floor(c / 8), Math.floor(r / 8)) : 0;
  if (p) g.drawImage(sheet, alt[p * 2 - 2] + u, alt[p * 2 - 1] + mod(r, 8) * T, T, T, x, y, T, T);
  else cut(u, mod(r, 8) * T, T, T, 0, 0);
  if (!dug) { joint(g, sheet, a, m, c, r, -1, x, y); joint(g, sheet, a, m, c, r, 1, x, y); }
  const up = air(c, r - 1);
  const left = air(c - 1, r);
  const right = air(c + 1, r);
  const down = r + 1 < a.rows && air(c, r + 1);
  if (dug) {
    // Soil runs over the stone beside it, so the two never meet on the grid.
    if (dug[0] === 'stone') for (let s = 0; s < 4; s++) if (DUG[at(c + [0, 1, 0, -1][s], r + [-1, 0, 1, 0][s])]?.[0] === 'soil') vein(g, sheet, VEIN.spill + s * 4 + ((h >>> (s * 3)) % 4), x, y);
    if (dug[1] >= 0) vein(g, sheet, dug[1] * VEIN.cols + (h % 8), x, y);
  } else if (!up && !left && !right && !down && h % 47 === 0) cut(160, ((h >>> 8) % 4) * T, T, T, 0, 0);
  if (!up || left || right || down) gloom(g, a, c, r, x, y);
  const v = mod(r, 8) * T;
  if (left || right) {
    // Its ragged edge is bitten out of the chunk it is painted on; straight on the screen there would be nothing behind.
    if (!direct) {
      g.globalCompositeOperation = 'destination-out';
      if (left) cut(144, v, 8, T, 0, 0);
      if (right) cut(152, v, 8, T, 8, 0);
      g.globalCompositeOperation = 'source-over';
    }
    if (left) cut(128, v, 8, T, 0, 0);
    if (right) cut(136, v, 8, T, 8, 0);
  }
  if (up) {
    if (left && right) {
      cut(0, CELL.body + CELL.cap, 8, CELL.cap, 0, -CELL.over);
      cut(24, CELL.body + CELL.cap, 8, CELL.cap, 8, -CELL.over);
    } else if (left || right) cut(left ? 0 : T, CELL.body + CELL.cap, T, CELL.cap, 0, -CELL.over);
    else if (p) g.drawImage(sheet, alt[p * 2 - 2] + u, alt[p * 2 - 1] + CELL.body, T, CELL.cap, x, y - CELL.over, T, CELL.cap);
    else cut(u, CELL.body, T, CELL.cap, 0, -CELL.over);
  }
  if (down) cut(u, CELL.body + CELL.cap * 2, T, 12, 0, T);
}

/** The wall round its sand, one stretch after another from `x0` on; `y` is where its bowls stand. */
export function drawRingFace(g: Ink, sheet: HTMLImageElement, x0: number, y: number, to: number): void {
  const p = (SCENERY.walls.at as unknown as Record<string, readonly number[]>).ringface;
  for (let x = x0 - p[2]; x < to; x += p[2]) g.drawImage(sheet, p[0], p[1], p[2], p[3], x, y, p[2], p[3]);
}

/** One of the ring's small pieces: what lies in the sand (0–5), or the corbel of a ledge (6). */
export function drawRelic(g: Ink, sheet: HTMLImageElement, k: number, x: number, y: number): void {
  const p = (SCENERY.walls.at as unknown as Record<string, readonly number[]>).relics, last = k === 6;
  g.drawImage(sheet, p[0] + k * 22, p[1], last ? 20 : 22, last ? 18 : 14, x, y, last ? 20 : 22, last ? 18 : 14);
}
/** Its far side, against the sky. */
export function drawRim(g: Ink, sheet: HTMLImageElement, x: number, y: number): void {
  const p = (SCENERY.walls.at as unknown as Record<string, readonly number[]>).rim;
  g.drawImage(sheet, p[0], p[1], p[2], p[3], x, y, p[2], p[3]);
}

/** The Colosseum's end: its great wall with the beasts' gate in it, mirrored at the far side. */
export function drawRingWall(g: Ink, sheet: HTMLImageElement, x: number, y: number, flip: boolean): void {
  const p = (SCENERY.walls.at as unknown as Record<string, readonly number[]>).ring;
  g.save();
  if (flip) { g.translate(x + p[2], y); g.scale(-1, 1); } else g.translate(x, y);
  g.drawImage(sheet, p[0], p[1], p[2], p[3], 0, 0, p[2], p[3]);
  g.restore();
}

/** A shadow's steps, two pixels each, thinning out over `n` pixels. */
const fade = (k: number, n: number): string[] => Array.from({ length: n / 2 }, (_, i) => `rgba(5, 5, 11, ${(k * (1 - (i * 2) / n)).toFixed(3)})`);
const UNDER = fade(0.44, 12);
const BENEATH = fade(0.3, 6);
const BESIDE = fade(0.36, 8);
const FACING = fade(0.22, 4);

/** Lays the ground and masonry of columns [c0, c1) and rows [r0, r1), in the area's own pixels; with `only`, just those tiles. */
export function layMass(g: Ink, sheet: HTMLImageElement, a: AreaDef, c0: number, r0: number, c1: number, r1: number, only?: string): void {
  const tiles = a.tiles;
  const at = (c: number, r: number): string => tiles[r]?.[c] ?? (r < 0 ? '.' : 'B');
  const air = (c: number, r: number): boolean => AIR.has(at(c, r));
  // The shadow the masonry throws on the wall behind it: deep under a ceiling, less beside a wall (the light is from the
  // upper left). Only where there is a wall behind: under the sky there is nothing for it to fall on.
  if (!only) for (let r = r0; r < Math.min(a.rows, r1); r++)
    for (let c = Math.max(0, c0); c < Math.min(a.cols, c1); c++) {
      if (!air(c, r) || (a.outdoor && r <= (a.horizon?.[c] ?? a.rows))) continue;
      const x = c * T;
      const y = r * T;
      const down = (s: readonly string[]) => s.forEach((k, j) => { g.fillStyle = k; g.fillRect(x, y + j * 2, T, 2); });
      if (!air(c, r - 1)) down(UNDER);
      else if (at(c, r - 1) === '=') down(BENEATH);
      if (!air(c - 1, r)) for (let i = 0; i < BESIDE.length; i++) { g.fillStyle = BESIDE[i]; g.fillRect(x + i * 2, y, 2, T); }
      if (!air(c + 1, r)) for (let i = 0; i < FACING.length; i++) { g.fillStyle = FACING[i]; g.fillRect(x + T - 2 - i * 2, y, 2, T); }
    }
  if (only) for (let r = Math.max(0, r0 - 1); r < Math.min(a.rows, r1 + 1); r++)
    for (let c = Math.max(0, c0 - 1); c < Math.min(a.cols, c1 + 1); c++) if (only.includes(tiles[r][c])) { if (tiles[r][c] === '=') layLedge(g, sheet, a, massOf(a, c, '=', r), c, r); else layTile(g, sheet, a, massOf(a, c, tiles[r][c], r), c, r, c * T, r * T); }
  if (only) return;
  // What grows on a top reaches into the row above, an underside into the row below, and a lip over the tile beside.
  for (let r = Math.max(0, r0 - 1); r < Math.min(a.rows, r1 + 1); r++)
    for (let c = Math.max(0, c0 - 1); c < Math.min(a.cols, c1 + 1); c++) {
      const ch = tiles[r][c];
      if (!lays(ch)) continue;
      const dug = DUG[ch];
      const m = dug ? cell(dug[0]) : ch === 'p' ? cell('kingdom') : massOf(a, c, ch, r);
      const x = c * T;
      const y = r * T;
      const h = hash(c, r);
      if (ch === 'q' || ch === 'b') { vein(g, sheet, VEIN.forage + (ch === 'b' ? 4 : 0) + (h % 4), x, y); continue; }
      if (BUILT.includes(ch)) {
        vein(g, sheet, VEIN.brick + BUILT.indexOf(ch) * 4 + mod(r, 2) * 2 + mod(c, 2), x, y);
        // A dressed face: light along what is open above and to the left, dark below and to the right.
        if (air(c, r - 1)) { g.fillStyle = 'rgba(255, 240, 214, 0.34)'; g.fillRect(x, y, T, 1); }
        if (air(c - 1, r)) { g.fillStyle = 'rgba(255, 240, 214, 0.16)'; g.fillRect(x, y, 1, T); }
        g.fillStyle = 'rgba(5, 5, 10, 0.55)';
        if (air(c + 1, r)) g.fillRect(x + T - 1, y, 1, T);
        if (air(c, r + 1)) g.fillRect(x, y + T - 2, T, 2);
        continue;
      }
      if (ch === '=' || ch === 'p') {
        layLedge(g, sheet, a, m, c, r);
        continue;
      }
      layTile(g, sheet, a, m, c, r, x, y, dug);
    }
}

/**
 * The dark inside the ground: none at its skin, deeper with every step from open air. Drawn in quarters of a tile, each
 * as dark as its nearest air is far; for each quarter the tiles round it are listed from the nearest out, with the dark
 * that air there would leave, so the first open one answers.
 */
const DEEPEST = 0.78;
const NEAR = [0, 1, 2, 3].map((q) => {
  const px = 0.25 + (q & 1) * 0.5;
  const py = 0.25 + (q >> 1) * 0.5;
  const list: { a: number; b: number; d: number; k: number }[] = [];
  for (let b = -REACH; b <= REACH; b++)
    for (let a = -REACH; a <= REACH; a++) {
      const d = Math.hypot(Math.max(0, a - px, px - (a + 1)), Math.max(0, b - py, py - (b + 1)));
      const k = Math.min(DEEPEST, Math.max(0, Math.round((d - 0.7) * 5) / 5) * 0.27);
      if (k < DEEPEST) list.push({ a, b, d, k });
    }
  return list.sort((m, n) => m.d - n.d);
});
const INK = new Map<number, readonly [string, string]>();
for (const { k } of [...NEAR.flat(), { k: DEEPEST }]) INK.set(k, [`rgba(6, 6, 12, ${k.toFixed(2)})`, `rgba(48, 24, 30, ${(k * 0.55).toFixed(2)})`]);

function gloom(g: Ink, area: AreaDef, c: number, r: number, x: number, y: number): void {
  const tiles = area.tiles;
  const tone = area.theme === 'aurelheim' ? 1 : 0;
  const dark = (q: number): number => {
    for (const { a, b, k } of NEAR[q]) {
      const row = r + b < 0 ? null : tiles[r + b];
      // Above the place is air, beyond its other sides stone.
      if (row === null || (row !== undefined && c + a >= 0 && c + a < row.length && OPEN[row.charCodeAt(c + a)])) return k;
    }
    return DEEPEST;
  };
  const k0 = dark(0);
  const k1 = dark(1);
  const k2 = dark(2);
  const k3 = dark(3);
  if (k0 === k1 && k1 === k2 && k2 === k3) {
    if (k0 > 0) { g.fillStyle = INK.get(k0)![tone]; g.fillRect(x, y, T, T); }
    return;
  }
  const put = (k: number, dx: number, dy: number) => { if (k > 0) { g.fillStyle = INK.get(k)![tone]; g.fillRect(x + dx, y + dy, 8, 8); } };
  put(k0, 0, 0);
  put(k1, 8, 0);
  put(k2, 0, 8);
  put(k3, 8, 8);
}

// ── The Hollow Crypt ──────────────────────────────────────────────────────────────────────────────────────────────

/** The older halls behind the crypt's openings, slipping by at a third of the pace. */
export function drawCryptDeep(g: Ink, deep: HTMLImageElement, w: number, camX: number, camY: number): void {
  const W = deep.width;
  const off = mod(Math.floor(camX * 0.34), W);
  for (let x = -off; x < w; x += W) g.drawImage(deep, x, Math.round(-camY * 0.5));
}

/** The crypt's far wall, straight from its painting. */
export function drawCryptWall(g: Ink, wall: HTMLImageElement, w: number, h: number, camX: number, camY: number): void {
  const x0 = Math.max(0, camX);
  const y0 = Math.max(0, camY);
  const x1 = Math.min(wall.width, camX + w);
  const y1 = Math.min(wall.height, camY + h);
  if (x1 > x0 && y1 > y0) g.drawImage(wall, x0, y0, x1 - x0, y1 - y0, x0 - camX, y0 - camY, x1 - x0, y1 - y0);
}

const WICKS: ReadonlyArray<readonly number[]> = SCENERY.crypt.candles;
/** Every candle within the view, west to east. */
export function wicks(camX: number, w: number, fn: (x: number, y: number, i: number) => void): void {
  let lo = 0;
  let hi = WICKS.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (WICKS[m][0] < camX - 24) lo = m + 1; else hi = m; }
  for (let i = lo; i < WICKS.length && WICKS[i][0] < camX + w + 24; i++) fn(WICKS[i][0], WICKS[i][1], i);
}

const FLAME = ['#fff6dc', '#fde3a0', '#f6b462', '#e88b42'];
/** The candles' flames: three or four pixels each, never two alike. `t` 0 holds them still. */
export function drawWicks(g: Ink, w: number, camX: number, camY: number, t: number): void {
  wicks(camX, w, (x, y, i) => {
    const s = t ? Math.sin(t * (7 + (i % 5)) + i * 2.1) : 0;
    const tall = t ? Math.sin(t * (5 + (i % 3)) + i * 1.3) > 0.2 : i % 2 === 0;
    const X = Math.round(x - camX);
    const Y = Math.round(y - camY);
    g.fillStyle = FLAME[0];
    g.fillRect(X, Y, 1, 1);
    g.fillStyle = FLAME[1];
    g.fillRect(X, Y - 1, 1, 1);
    g.fillStyle = FLAME[tall ? 2 : 3];
    g.fillRect(X + (s > 0.6 ? 1 : s < -0.6 ? -1 : 0), Y - 2, 1, 1);
    if (tall) { g.fillStyle = FLAME[3]; g.fillRect(X + (s > 0.3 ? 1 : 0), Y - 3, 1, 1); }
  });
}

// ── Air ───────────────────────────────────────────────────────────────────────────────────────────────────────────

const BEAMS: ReadonlyArray<readonly number[]> = SCENERY.crypt.beams;
/** Every opening that lets light into the view: its place, and whose light it is. */
export function beams(camX: number, w: number, fn: (x: number, y: number, kind: number) => void): void {
  for (const [x, y, k] of BEAMS) if (x > camX - 120 && x < camX + w + 60) fn(x, y, k);
}

/**
 * Light standing in the crypt's air, laid on after the dark by adding: shafts from its windows, breathing slowly, mist
 * along the floor in two layers that slide past each other, and motes. `t` 0 holds all of it still.
 */
export function drawAir(g: Ink, air: HTMLImageElement, a: AreaDef, ents: ReadonlyArray<{ sprite?: string; x: number; y: number }>, w: number, h: number, camX: number, camY: number, t: number): void {
  const amb = ambience(a, (camX + w / 2) / T);
  const B = SCENERY.air.beam;
  const M = SCENERY.air.mist;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const shaft = (x: number, y: number, k: number) => {
    g.globalAlpha = 0.62 + Math.sin(t * 0.6 + x) * 0.12;
    g.drawImage(air, k * B.w, 0, B.w, B.h, Math.round(x - 30 - camX), Math.round(y - 16 - camY), B.w, B.h);
  };
  if (a.id === 'crypt') beams(camX, w, shaft);
  // A house's own windows let the moon in.
  else if (a.theme === 'interior') for (const e of ents) if (e.sprite === 'prop.window' && e.x > camX - 120 && e.x < camX + w + 60) shaft(e.x, e.y - 50, 0);
  if (amb && amb.mist > 0 && a.id === 'crypt') {
    const floor = 12 * T + 8 - camY;
    for (const [layer, pace, drift, strength] of [[0, 1, 5, 0.8], [1, 1.18, -8, 0.6]] as const) {
      const off = mod(Math.floor(camX * pace + t * drift), M.w);
      g.globalAlpha = amb.mist * strength;
      for (let x = -off; x < w; x += M.w) g.drawImage(air, 0, B.h + layer * M.h, M.w, M.h, x, floor - M.h + layer * 3, M.w, M.h);
    }
  }
  g.restore();
  if (amb) motes(g, w, h, camX, camY, t, amb);
}

/** Dust, ash or embers hanging in the view, each on its own slow path. */
export function motes(g: Ink, w: number, h: number, camX: number, camY: number, t: number, amb: Ambience, n = 30): void {
  g.fillStyle = amb.mote;
  for (let i = 0; i < n; i++) {
    const near = 0.7 + (i % 4) * 0.12;
    const x = mod(i * 97.3 + Math.sin(t * 0.35 + i * 1.7) * 14 - camX * near, w + 8) - 4;
    const y = mod(i * 61.7 + Math.cos(t * 0.28 + i) * 6 - t * amb.rise * (0.6 + (i % 5) * 0.2) - camY * near, h + 8) - 4;
    const pulse = Math.sin(t * (0.5 + (i % 3) * 0.23) + i * 2.4);
    if (pulse < -0.35) continue;
    g.globalAlpha = 0.16 + Math.max(0, pulse) * 0.44;
    g.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  g.globalAlpha = 1;
}

/** Firelight lying on a floor: a streak under each flame, on the worn lip of the stone. */
export function sheen(g: Ink, a: AreaDef, x: number, y: number, camX: number, camY: number, strength: number, tone = '232, 139, 66'): void {
  const c = Math.floor(x / T);
  let r = Math.floor(y / T);
  const end = Math.min(a.rows, r + 9);
  while (r < end && AIR.has(a.tiles[r]?.[c] ?? 'B')) r++;
  if (r >= end) return;
  const fall = 1 - (r * T - y) / (9 * T);
  if (fall <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const [half, j, k] of [[30, 0, 0.16], [19, 0, 0.18], [22, 1, 0.12], [10, 1, 0.14], [13, 2, 0.08], [7, 3, 0.07]] as const) {
    g.fillStyle = `rgba(${tone}, ${(k * strength * fall).toFixed(3)})`;
    g.fillRect(Math.round(x - half - camX), r * T + j - camY, half * 2, 1);
  }
  g.restore();
}

// ── The other walls ───────────────────────────────────────────────────────────────────────────────────────────────

const WALLS = SCENERY.walls.at as unknown as Readonly<Record<string, readonly number[]>>;
export const hasWall = (id: string): boolean => id in WALLS;

/** A plate that joins itself on every side, laid over the view at a share of the camera's way. */
export function drawPlate(g: Ink, sheet: HTMLImageElement, id: string, w: number, h: number, camX: number, camY: number, pace = 0.6): void {
  const [sx, sy, W, H] = WALLS[id];
  const ox = mod(Math.floor(camX * pace), W);
  const oy = mod(Math.floor(camY * pace), H);
  for (let y = -oy; y < h; y += H) for (let x = -ox; x < w; x += W) g.drawImage(sheet, sx, sy, W, H, x, y, W, H);
}

/** What shines in a plate's own painting: where, how far, whose colour, how strongly. */
const SHINES = SCENERY.walls.shines as unknown as Readonly<Record<string, ReadonlyArray<readonly [number, number, number, Tone, number]>>>;
export function plateLights(id: string, w: number, h: number, camX: number, camY: number, fn: (x: number, y: number, r: number, tone: Tone, k: number, i: number) => void, pace = 0.6): void {
  const list = SHINES[id];
  const p = WALLS[id];
  if (!list || !p) return;
  const ox = mod(Math.floor(camX * pace), p[2]);
  const oy = mod(Math.floor(camY * pace), p[3]);
  for (let y = -oy; y < h; y += p[3]) for (let x = -ox; x < w; x += p[2]) list.forEach(([lx, ly, r, tone, k], i) => { if (x + lx > -r && x + lx < w + r && y + ly > -r && y + ly < h + r) fn(x + lx, y + ly, r, tone, k, i); });
}

/** The one wall of a house, where it stands. */
export function drawHouseWall(g: Ink, sheet: HTMLImageElement, id: string, camX: number, camY: number): void {
  const [sx, sy, W, H] = WALLS[id];
  g.drawImage(sheet, sx, sy, W, H, -camX, -camY, W, H);
}

/** The back of a ruin, from its floor up, only as much of it as the building holds. */
export function drawRuinWall(g: Ink, sheet: HTMLImageElement, x0: number, y0: number, x1: number, y1: number, w: number, h: number, camX: number, camY: number): void {
  const [sx, sy, W, H] = WALLS.ruin;
  const a = Math.max(x0, camX);
  const b = Math.min(x1, camX + w);
  for (let top = y1 - H; top > y0 - H; top -= H) {
    const t = Math.max(top, y0, camY - 1);
    const u = Math.min(top + H, y1, camY + h);
    if (u <= t) continue;
    for (let x = a; x < b; ) {
      const off = mod(x - x0, W);
      const n = Math.min(W - off, b - x);
      g.drawImage(sheet, sx + off, sy + t - top, n, u - t, x - camX, t - camY, n, u - t);
      x += n;
    }
  }
  // It has not kept its top: courses stand here and there above the rest, each with the sky's light along it.
  if (y0 < camY - 30 || y0 > camY + h) return;
  const first = mod(y0 - y1, H);
  for (let i = Math.floor((a - x0) / 9); i * 9 < b - x0; i++) {
    const l = Math.max(a, x0 + i * 9), n = Math.min(b, x0 + i * 9 + 9) - l;
    const broad = hash(Math.floor(i / 7), x0) % 4, own = hash(i, x0 + 3) % 3, tall = Math.max(0, broad * 7 + own * 3 - 6);
    if (n <= 0 || !tall) continue;
    const off = mod(l - x0, W), k = Math.min(n, W - off), v = Math.min(H - tall, mod(first - tall, H));
    g.drawImage(sheet, sx + off, sy + v, k, tall, l - camX, y0 - tall - camY, k, tall);
    g.fillStyle = 'rgba(158, 178, 196, .42)';
    g.fillRect(l - camX, y0 - tall - camY, k, 1);
    g.fillStyle = 'rgba(6, 8, 14, .5)';
    g.fillRect(l - camX + k - 1, y0 - tall - camY + 1, 1, tall - 1);
  }
}
