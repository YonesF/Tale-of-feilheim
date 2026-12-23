/**
 * The small movements of still places (T-171): what hangs from a ceiling swings a little, mist lies along a floor, water
 * gathers under a stone and falls, grass bends before the wind and before whoever walks through it, and leaves come down.
 *
 * Everything is found once per place from its tiles and then only looked up, and every movement is a function of the clock:
 * nothing is stored, nothing touches the simulation. With reduced motion the clock stands at 0 and all of it hangs still.
 */
import { SCENERY } from '../../generated/scenery.ts';
import type { AreaDef } from './types.ts';

type Ink = CanvasRenderingContext2D;
const T = 16;
const AT = SCENERY.life.at as unknown as Readonly<Record<string, readonly number[]>>;
const MIST = SCENERY.air.mist;
const MIST_Y = SCENERY.air.beam.h;
const solid = (ch: string | undefined): boolean => ch !== undefined && '#BFdokruiveRPMhsjcxyz'.includes(ch);
const open = (ch: string | undefined): boolean => ch === '.' || ch === ':';
const mod = (n: number, m: number): number => ((n % m) + m) % m;
function hash(a: number, b: number): number {
  let h = Math.imul(a, 374761393) + Math.imul(b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Which of the hung things a column takes from: the crypt's own only where its halls are dry and whole. */
function hangs(a: AreaDef, c: number): string | null {
  if (a.id === 'crypt') return c < 75 ? 'crypt' : c >= 146 && c < 182 ? 'oubliette' : null;
  const id: string = a.id;
  // Two of the vigils have their own chains and censers down already.
  if (id === 'charnel' || id === 'orbits') return null;
  return `hang.${id}.0` in AT ? id : null;
}
/** Where water comes through: one ceiling tile in so many. */
const WET: Readonly<Record<string, number>> = { crypt: 13, cellar: 17, barrow: 9, oubliette: 9, moonwell: 6, hush: 19, well: 12, undercroft: 12, soundings: 7, charnel: 21 };
const DROP: Readonly<Record<string, string>> = { moonwell: '#bfeaf4', soundings: '#a8dcf0', crypt: '#9fb4d0' };

interface Hung { x: number; y: number; c: number; r: number; key: string; phase: number }
interface Drip { x: number; y: number; c: number; r: number; every: number; phase: number }
interface Found { tiles: string[]; hung: Hung[]; drips: Drip[] }
const found = new WeakMap<AreaDef, Found>();

/** Looks a place over once: where something hangs and where it drips, west to east. */
export function survey(a: AreaDef): Found {
  const known = found.get(a);
  if (known && known.tiles === a.tiles) return known;
  const hung: Hung[] = [], drips: Drip[] = [];
  const near = (x: number, y: number, h: number) => a.entities.some((e) => Math.abs(e.x - x) < 22 && e.y > y && e.y - 44 < y + h);
  const wet = WET[a.id];
  // The vigils' halls go on above the view, so what hangs in them comes down from its edge.
  const roof = (c: number, r: number) => (r < 0 ? a.rows <= 15 && a.id !== 'crypt' : solid(a.tiles[r][c]));
  let last = -99, kind = 0;
  if (!a.outdoor) for (let c = 1; c < a.cols - 1; c++) for (let r = 0; r < a.rows - 1; r++) {
    if (!open(a.tiles[r][c]) || !roof(c, r - 1)) continue;
    const x = c * T + 8, y = r * T;
    if (wet && hash(c * 3 + 1, r) % wet === 0) drips.push({ x: x + (hash(c, r) % 9) - 4, y, c, r, every: 2.6 + (hash(r, c) % 40) / 10, phase: (hash(c, r + 9) % 100) / 14 });
    const from = hangs(a, c);
    if (!from || c - last < 9 || hash(c, r + 31) % 3) continue;
    let n = 0;
    while (`hang.${from}.${n}` in AT) n++;
    const key = `hang.${from}.${kind % n}`, h = AT[key][3], half = AT[key][2] / 2;
    // It needs a ceiling as wide as itself, and air enough under it that nobody mistakes it for something in the way.
    const deep = Math.ceil(h / T) + 2, side = Math.ceil((half - 8) / T);
    let fits = !near(x, y, h);
    for (let q = -side; fits && q <= side; q++) { if (!roof(c + q, r - 1)) fits = false; for (let k = 0; fits && k < deep; k++) if (!open(a.tiles[r + k]?.[c + q])) fits = false; }
    if (!fits) continue;
    hung.push({ x, y, c, r, key, phase: (hash(c, r) % 628) / 100 });
    last = c;
    kind++;
  }
  const f = { tiles: a.tiles, hung, drips };
  found.set(a, f);
  return f;
}

/** What hangs on this side of the far wall, behind everyone: each swings from its ceiling, the lower the further. */
export function drawHung(g: Ink, sheet: HTMLImageElement, a: AreaDef, camX: number, camY: number, w: number, h: number, t: number): void {
  for (const o of survey(a).hung) {
    if (o.x < camX - 40) continue;
    if (o.x > camX + w + 40) break;
    const [sx, sy, pw, ph, ax] = AT[o.key], y = o.y - camY;
    // A tile dug away takes with it what hung there.
    if (y > h || y + ph < 0 || (o.r > 0 && !solid(a.tiles[o.r - 1][o.c]))) continue;
    const swing = Math.sin(t * 0.9 + o.phase) * 0.7 + Math.sin(t * 0.37 + o.phase * 3) * 0.5, x = Math.round(o.x - camX) - ax;
    for (let j = 0; j < ph; j += 4) { const v = j / ph; g.drawImage(sheet, sx, sy + j, pw, Math.min(4, ph - j), x + Math.round(swing * v * v * 3.4 + Math.sin(t * 1.7 + o.phase - v * 2.6) * v * 0.7), y + j, pw, Math.min(4, ph - j)); }
  }
}

/** Mist along every floor in view, thickest over the middle of it, before the stone is laid over its foot. */
export function drawFloorMist(g: Ink, air: HTMLImageElement, a: AreaDef, strength: number, camX: number, camY: number, w: number, h: number, t: number): void {
  if (strength <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const c0 = Math.max(0, Math.floor(camX / T)), c1 = Math.min(a.cols - 1, Math.floor((camX + w) / T));
  for (let r = Math.max(1, Math.floor(camY / T)); r <= Math.min(a.rows - 1, Math.floor((camY + h) / T) + 1); r++) {
    const bare = (c: number) => solid(a.tiles[r][c]) && open(a.tiles[r - 1]?.[c]);
    for (let c = c0; c <= c1; c++) {
      if (!bare(c)) continue;
      let l = 0, e = 0;
      while (l < 5 && bare(c - l - 1)) l++;
      while (e < 5 && bare(c + e + 1)) e++;
      const k = Math.min(l, e, 4) / 4;
      if (k <= 0) continue;
      const x = c * T - camX, y = r * T - camY + 4;
      for (const [layer, drift, s] of [[0, 5, 0.8], [1, -8, 0.6]] as const) {
        const sx = mod(Math.floor(c * T + t * drift), MIST.w), n = Math.min(T, MIST.w - sx);
        g.globalAlpha = strength * s * k;
        g.drawImage(air, sx, MIST_Y + layer * MIST.h, n, MIST.h, x, y - MIST.h, n, MIST.h);
        if (n < T) g.drawImage(air, 0, MIST_Y + layer * MIST.h, T - n, MIST.h, x + n, y - MIST.h, T - n, MIST.h);
      }
    }
  }
  g.restore();
}

/** Water that gathers under a stone, lets go, and breaks on whatever is below. */
export function drawDrips(g: Ink, a: AreaDef, camX: number, camY: number, w: number, h: number, t: number): void {
  if (!t) return;
  g.fillStyle = DROP[a.id] ?? '#93a7b8';
  for (const d of survey(a).drips) {
    if (d.x < camX - 4) continue;
    if (d.x > camX + w + 4) break;
    if (d.y > camY + h || d.y < camY - 260 || (d.r > 0 && !solid(a.tiles[d.r - 1][d.c]))) continue;
    const s = mod(t + d.phase, d.every), x = Math.round(d.x - camX), y = d.y - camY + 2;
    if (s < 0.9) { g.globalAlpha = 0.5 * s; g.fillRect(x, y, 1, s > 0.55 ? 2 : 1); continue; }
    let r = d.r;
    while (r < a.rows && r < d.r + 16 && !solid(a.tiles[r][d.c]) && a.tiles[r][d.c] !== '=') r++;
    const fall = r * T - d.y - 3, u = s - 0.9, down = 260 * u * u, land = Math.sqrt(fall / 260);
    if (u < land) { g.globalAlpha = 0.62; g.fillRect(x, Math.round(y + down), 1, 2 + (u > 0.3 ? 2 : 0)); } else if (u - land < 0.24) {
      const q = Math.floor((u - land) / 0.08), fy = Math.round(y + fall);
      g.globalAlpha = 0.6 - q * 0.17;
      g.fillRect(x - 1 - q, fy - (q === 1 ? 2 : 1), 1, 1); g.fillRect(x + 1 + q, fy - (q === 1 ? 2 : 1), 1, 1); if (!q) g.fillRect(x - 1, fy, 3, 1);
    }
  }
  g.globalAlpha = 1;
}

/** The grass of the land, tuft by tuft along the ground: gusts run through it, and it leans away from whoever wades in. */
export function drawGrass(g: Ink, sheet: HTMLImageElement, a: AreaDef, camX: number, camY: number, w: number, h: number, t: number, who: number, feet: number): void {
  const c1 = Math.min(a.cols - 2, Math.floor((camX + w) / T) + 1);
  for (let c = Math.max(1, Math.floor(camX / T) - 1); c <= c1; c++) {
    if (hash(c, 77) % 5 > 1) continue;
    const top = a.horizon?.[c];
    const r = top !== undefined && top > 0 && top < a.rows ? top : a.tiles.findIndex((row) => solid(row[c]));
    if (r < 1 || a.tiles[r][c] !== '#' || !open(a.tiles[r - 1][c])) continue;
    const y = r * T - camY;
    if (y < 0 || y > h + 20) continue;
    const x = c * T + (hash(c, 5) % 12) + 2, land = a.id === 'wilds' ? a.biomes?.[c] ?? 'r' : 'k';
    const near = Math.abs(who - x) < 13 && Math.abs(feet - r * T) < 14;
    const gust = Math.sin(t * 1.5 - x * 0.021) * 1.1 + Math.sin(t * 3.7 + x * 0.6) * 0.5 + 0.4;
    const bend = near ? (who < x ? 4 : 0) : t ? Math.max(0, Math.min(4, Math.round(gust) + 2)) : 2;
    const p = AT[`tuft.${land}.${hash(c, 9) & 1}.${bend}`];
    if (p) g.drawImage(sheet, p[0], p[1], p[2], p[3], x - p[4] - camX, y - p[3] + 2, p[2], p[3]);
  }
}

/** What each land lets fall, light side and dark, and how it goes: across and down (pixels a second), and how many are in view. */
const FALLS: Readonly<Record<string, readonly [string, string, number, number, number]>> = {
  r: ['#e88850', '#8c3430', -17, 15, 11], a: ['#ffd4dc', '#c47890', -11, 10, 14], k: ['#b09a58', '#5c4c34', -14, 13, 6], f: ['#8c8884', '#4c4a4c', -6, 7, 12], h: ['#8a8468', '#4c4840', -15, 12, 5],
  g: ['#c86838', '#6c2820', -20, 13, 6], n: ['#d8c8ff', '#7c6cb4', -4, 6, 7], t: ['#e8a8cc', '#7c4a80', -6, 8, 8], e: ['#5c4448', '#2c1c24', -9, 6, 9],
};
/** Leaves, petals and flakes on the wind between the eye and the road, each turning over as it falls. */
export function drawFalling(g: Ink, land: string, camX: number, camY: number, w: number, h: number, t: number): void {
  const f = FALLS[land];
  if (!f || !t) return;
  const [light, dark, across, down, n] = f, H = h + 24, W = w + 40;
  for (let i = 0; i < n; i++) {
    const near = 1 + (i % 3) * 0.12, pace = 0.7 + (hash(i, 3) % 60) / 100, turn = t * (1.6 + (i % 4) * 0.5) + i * 2.1;
    const x = Math.round(mod(hash(i, 1) % 9973 + t * across * pace + Math.sin(turn * 0.6) * 9 - camX * near, W) - 20), y = Math.round(mod(hash(i, 2) % 9973 + t * down * pace + Math.cos(turn * 0.6) * 3 - camY * near, H) - 12);
    const face = Math.floor(mod(turn, 4)), side = (i & 1) === 0;
    g.fillStyle = face === 1 || face === 3 ? dark : light;
    if (face === 0) { g.fillRect(x, y, 3, 1); g.fillRect(x + (side ? 1 : 0), y + 1, 2, 1); } else if (face === 1) { g.fillRect(x, y, 2, 1); g.fillRect(x + 1, y + 1, 1, 1); } else if (face === 2) { g.fillRect(x, y, 2, 2); g.fillRect(x + 2, y + (side ? 0 : 1), 1, 1); } else g.fillRect(x, y, 1, 2);
  }
}
