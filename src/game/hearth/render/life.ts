/**
 * Small things that move by themselves (T-176): smoke, sparks, fireflies, butterflies, a flock far up, blades of grass,
 * rain on stone, water from a cave's roof, and the light that falls in at a window. Every one of them follows from the
 * clock and from where it is, so none is kept, saved or stepped.
 */
import { DAY } from '../data/balance.ts';
import { stratumAt } from '../data/lands.ts';
import { objOf } from '../data/objects.ts';
import { SOILS, TILES, WALL_KIND } from '../data/tiles.ts';
import type { SeasonId } from '../data/year.ts';
import { burns } from '../rules/smoke.ts';
import type { Weather } from '../rules/weather.ts';
import type { Placed, World } from '../world.ts';
import { canvas, inkOf, type Ink } from './art.ts';
import { hash } from './ground.ts';
import { BLADES, SHED } from './season.ts';

export interface Air {
  readonly w: World; readonly camX: number; readonly camY: number; readonly vw: number; readonly vh: number;
  readonly t: number; readonly hour: number; readonly day: number; readonly weather: Weather; readonly season: SeasonId; readonly still: boolean;
  /** Row of the first roof or ground under the sky. */
  readonly roof: (c: number) => number;
  /** Whether a spot is remembered: nothing lives in the ash. */
  readonly lit: (x: number, y: number) => boolean;
  readonly under: boolean;
  /** How bright a tile is, 0 to 1. */
  readonly bright: (c: number, r: number) => number;
  readonly windows: readonly Window[];
}
/** An opening with glass in it, the floor under it, and how far its light can go to either side. */
export interface Window { readonly c: number; readonly r: number; readonly wide: number; readonly high: number; readonly floor: number; readonly left: number; readonly right: number }
/** The windows in a part of the world. */
export function windowsIn(w: World, c0: number, r0: number, c1: number, r1: number): Window[] {
  const out: Window[] = [];
  const glass = (c: number, r: number) => WALL_KIND[w.back(c, r)] === 3 && !w.solid(c, r) && r < w.top[Math.max(0, Math.min(w.cols - 1, c))]! + 6;
  for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
    if (!glass(c, r) || glass(c - 1, r) || glass(c, r - 1)) continue;
    let wide = 1; while (wide < 6 && glass(c + wide, r)) wide++;
    let high = 1; while (high < 9 && glass(c, r + high)) high++;
    let floor = r + high; while (floor < r + high + 9 && !w.solid(c, floor)) floor++;
    if (!w.solid(c, floor)) continue;
    let left = c; while (left > c - 7 && !w.solid(left - 1, floor - 1)) left--;
    let right = c + wide - 1; while (right < c + wide + 6 && !w.solid(right + 1, floor - 1)) right++;
    out.push({ c, r, wide, high, floor, left, right });
  }
  return out;
}
type Halo = (o: Ink, x: number, y: number, r: number, t: readonly [number, number, number], a: number) => void;
const TUFTS = new Int16Array(4096);
const part = (n: number): number => n - Math.floor(n);
const rnd = (n: number, k = 0): number => (hash(n, k) % 10007) / 10007;
const GREENS = new Set(['mead', 'petal', 'mire']);
/** Far up, behind everything: a flock by day, and once in a while a star that falls. */
export function drawHigh(o: Ink, a: Air): void {
  if (a.under || a.still) return;
  const { t, vw, vh } = a;
  if (a.day > 0.5 && a.weather.dim < 0.22) {
    const n = Math.floor(t / 41);
    const p = (t / 41 - n) * 1.5;
    if (p < 1 && rnd(n, 3) < (a.season === 'fall' || a.season === 'thaw' ? 0.95 : 0.55)) {
      const dir = rnd(n, 4) < 0.5 ? 1 : -1;
      const x0 = dir > 0 ? -60 + p * (vw + 160) : vw + 60 - p * (vw + 160);
      const y0 = vh * (0.12 + rnd(n, 5) * 0.2) + Math.sin(p * 5) * 7;
      const many = 5 + (hash(n, 6) % 5);
      o.fillStyle = 'rgba(38,42,74,.62)';
      for (let i = 0; i < many; i++) {
        const k = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 ? 1 : -1);
        const x = Math.round(x0 - dir * Math.abs(k) * 7 + Math.sin(t * 0.8 + i) * 1.5);
        const y = Math.round(y0 + k * 4 + Math.sin(t * 1.1 + i * 2) * 1.2);
        const up = Math.sin(t * 7 + i * 1.3) > 0;
        o.fillRect(x, y, 2, 1); o.fillRect(x - 2, y + (up ? -1 : 1), 2, 1); o.fillRect(x + 2, y + (up ? -1 : 1), 2, 1);
      }
    }
  }
  if (a.day < 0.3 && a.weather.dim < 0.22) {
    const n = Math.floor(t / 23);
    const p = (t - n * 23) / 0.8;
    if (p < 1 && rnd(n, 8) < 0.5) { const x = rnd(n, 9) * vw; const y = vh * 0.08 + rnd(n, 10) * vh * 0.22; for (let i = 0; i < 14; i++) { o.fillStyle = `rgba(240,246,255,${(1 - i / 14) * 0.8 * Math.sin(p * Math.PI)})`; o.fillRect(Math.round(x + p * 90 - i * 2), Math.round(y + p * 34 - i * 0.76), 2, 1); } }
  }
}
/** Among the things, and lit as they are. */
export function drawNear(f: Ink, a: Air, list: readonly Placed[], smokes: ReadonlySet<number>): void {
  const { w, camX, camY, vw, vh, t, still, weather, season } = a;
  const wind = weather.wind;
  // Smoke goes up, and then where the wind goes.
  for (const q of list) if (smokes.has(q.id)) {
    const x0 = q.c * 16 + 8 - camX;
    const y0 = q.r * 16 - camY;
    for (let i = 0; i < 9; i++) {
      const p = still ? i / 9 : part(t * 0.11 + i / 9 + q.id * 0.37);
      const r = 1.6 + p * 6.4;
      const x = x0 + Math.sin(p * 5 + i * 2 + t * 0.2) * (1 + p * 4) + p * p * wind * 42;
      const y = y0 - 1 - p * 58;
      const c = puff(Math.round(r), Math.max(1, Math.round((p < 0.08 ? 5 : 1 - p) * 8)), (i + q.id) & 3);
      f.drawImage(c, Math.round(x) - (c.width >> 1), Math.round(y) - (c.height >> 1));
    }
  }
  if (a.under) { drips(f, a); return; }
  const c0 = Math.floor(camX / 16) - 1;
  const c1 = Math.ceil((camX + vw) / 16) + 1;
  // Blades that stand over the rest and bend; one colour after another, which is a good deal quicker.
  const [d, m, l] = BLADES[season];
  let n0 = 0;
  const flowers: [number, number, string][] = [];
  for (let c = c0; c <= c1; c++) {
    const r = a.roof(c);
    const y = r * 16 - camY;
    if (y < -8 || y > vh + 8 || !SOILS.has(w.get(c, r))) continue;
    const look = TILES[w.get(c, r)]!.look;
    if (look.k !== 'ground' || !GREENS.has(look.g) || !a.lit(c * 16 + 8, r * 16 - 4)) continue;
    const h = hash(c, 41);
    for (let i = 0; i < 3 + (h % 3) && n0 < TUFTS.length - 4; i++) {
      const k = hash(c * 7 + i, 43);
      TUFTS[n0++] = c * 16 + (k % 16) - camX;
      TUFTS[n0++] = y;
      TUFTS[n0++] = 4 + ((k >>> 5) % 5);
      TUFTS[n0++] = still ? 0 : Math.round(Math.sin(t * (1.2 + wind * 0.7) - (c * 16 + i * 5) * 0.045) * (0.5 + wind * 0.75));
    }
    // Something in flower, here and there, while it is warm.
    if (h % 5 === 0 && (season === 'thaw' || season === 'high')) flowers.push([c * 16 + 3 + (h % 9) - camX, y, ['#ffffff', '#ffe28a', '#f4a8c0', '#b8a4f0'][(h >>> 6) % 4]!]);
  }
  f.fillStyle = d;
  for (let i = 0; i < n0; i += 4) { const low = TUFTS[i + 2]! >> 1; f.fillRect(TUFTS[i]!, TUFTS[i + 1]! - low, 1, low + 1); }
  f.fillStyle = m;
  for (let i = 0; i < n0; i += 4) { const high = TUFTS[i + 2]!; f.fillRect(TUFTS[i]! + (TUFTS[i + 3]! >> 1), TUFTS[i + 1]! - high + 1, 1, high - (high >> 1) - 1 || 1); }
  f.fillStyle = l;
  for (let i = 0; i < n0; i += 4) f.fillRect(TUFTS[i]! + TUFTS[i + 3]!, TUFTS[i + 1]! - TUFTS[i + 2]!, 1, 1);
  for (const [x, y, col] of flowers) { const s = still ? 0 : Math.round(Math.sin(t * 1.4 - (x + camX) * 0.044) * (0.4 + wind * 0.5)); f.fillStyle = d; f.fillRect(x, y - 6, 1, 6); f.fillStyle = col; f.fillRect(x - 1 + s, y - 8, 3, 1); f.fillRect(x + s, y - 9, 1, 3); f.fillStyle = '#ffd45e'; f.fillRect(x + s, y - 8, 1, 1); }
  if (still) return;
  // What trees let go of.
  const shed = SHED[season];
  for (const q of list) {
    if (!q.k.startsWith('tree-') || q.k === 'tree-rib' || q.k === 'tree-glass' || q.k === 'tree-cap' || q.k === 'tree-char') continue;
    const x0 = q.c * 16 + 8;
    const y1 = (q.r + objOf(q.k).h) * 16;
    if (!a.lit(x0, y1 - 40)) continue;
    const of = q.k === 'tree-petal' ? SHED.thaw.of : q.k === 'tree-rust' ? SHED.fall.of : q.k === 'tree-pine' ? SHED.high.of : shed.of;
    const n = (q.k === 'tree-petal' || q.k === 'tree-rust' ? 3 : q.k === 'tree-pine' ? 0 : shed.n) + (wind > 1.2 ? 2 : 0);
    for (let i = 0; i < n; i++) {
      const p = part(t * (0.07 + rnd(q.id, i) * 0.05) + rnd(q.id, i + 9));
      const y = y1 - 74 + rnd(q.id, i + 20) * 24 + p * 74;
      if (y > y1 - 1) continue;
      const x = x0 + (rnd(q.id, i + 30) - 0.5) * 62 + Math.sin(p * 9 + i) * 7 + p * wind * 34;
      f.fillStyle = of[(i + Math.floor(t / 14)) % of.length]!;
      f.globalAlpha = Math.min(1, p * 8, (1 - p) * 8);
      const s = Math.floor(p * 18 + i) % 3;
      f.fillRect(Math.round(x - camX), Math.round(y - camY), s === 0 ? 3 : 2, s === 1 ? 2 : 1);
    }
    f.globalAlpha = 1;
  }
  // Butterflies, while the sun is on something green.
  if (a.day > 0.62 && weather.dim < 0.2 && season !== 'white' && season !== 'fall') for (let k = Math.floor((camX - 60) / 150); k <= Math.floor((camX + vw + 60) / 150); k++) {
    if (hash(k, 61) % 3 === 2) continue;
    const x = k * 150 + 75 + Math.sin(t * 0.31 + k * 2.1) * 46 + Math.sin(t * 1.3 + k) * 9;
    const c = Math.floor(x / 16);
    const r = a.roof(c);
    if (!SOILS.has(w.get(c, r)) || !a.lit(x, r * 16 - 12)) continue;
    const y = r * 16 - 17 - Math.abs(Math.sin(t * 0.47 + k * 1.7)) * 24 + Math.sin(t * 5 + k) * 2;
    const open = Math.sin(t * 17 + k * 3) > -0.2;
    const X = Math.round(x - camX); const Y = Math.round(y - camY);
    const [u, v] = ([['#f4b13c', '#7a3a14'], ['#ffffff', '#b9c6e6'], ['#8fb8ff', '#2c4a9a'], ['#f28ab0', '#8a2c54']] as const)[hash(k, 62) % 4]!;
    f.fillStyle = '#1a1018'; f.fillRect(X, Y - 1, 1, 4);
    f.fillStyle = u;
    if (open) { f.fillRect(X - 3, Y - 2, 3, 2); f.fillRect(X + 1, Y - 2, 3, 2); f.fillRect(X - 2, Y, 2, 2); f.fillRect(X + 1, Y, 2, 2); f.fillStyle = v; f.fillRect(X - 3, Y - 2, 1, 1); f.fillRect(X + 3, Y - 2, 1, 1); f.fillRect(X - 2, Y + 1, 1, 1); f.fillRect(X + 2, Y + 1, 1, 1); } else { f.fillRect(X - 1, Y - 3, 1, 4); f.fillRect(X + 1, Y - 3, 1, 4); }
  }
  // Rain, where it lands.
  if (weather.fall === 'rain') for (let i = 0; i < 20; i++) {
    const n = Math.floor(t * 5 + i / 20);
    const p = part(t * 5 + i / 20);
    const x = Math.round(rnd(n, i) * vw);
    const r = a.roof(Math.floor((x + camX) / 16));
    const y = r * 16 - camY - (SOILS.has(w.get(Math.floor((x + camX) / 16), r)) ? 2 : 1);
    if (y < 0 || y > vh) continue;
    f.fillStyle = p < 0.34 ? 'rgba(214,234,250,.7)' : p < 0.67 ? 'rgba(214,234,250,.45)' : 'rgba(214,234,250,.2)';
    const s = 1 + Math.floor(p * 3);
    f.fillRect(x - s, y - 1 - Math.round(Math.sin(p * 3.1) * 2), 1, 1); f.fillRect(x + s, y - 1 - Math.round(Math.sin(p * 3.1) * 2), 1, 1); if (p < 0.4) f.fillRect(x, y - 2, 1, 2);
  }
  // Wind one can see.
  if (wind > 1.1) for (let i = 0; i < 4; i++) {
    const n = Math.floor(t * 0.42 + i * 0.27);
    const p = part(t * 0.42 + i * 0.27);
    const y0 = 40 + rnd(n, i + 70) * (vh * 0.62);
    const x0 = rnd(n, i + 80) * vw * 0.7 - 40 + p * 190;
    f.fillStyle = '#f6faff';
    for (let k = 0; k < 26; k++) { const q = k / 26; f.globalAlpha = 0.36 * Math.sin(p * Math.PI) * q; const curl = q > 0.8 ? (q - 0.8) * 5 : 0; f.fillRect(Math.round(x0 + k * 2.1 - curl * 5), Math.round(y0 + Math.sin(q * 4 + p * 3) * 3 - curl * 7), 2, 1); }
    f.globalAlpha = 1;
  }
}
const puffs = new Map<number, HTMLCanvasElement>();
const GRID = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** A ball of smoke: lit from above on the left, and full of holes in a set pattern where it is thinning out. */
function puff(r: number, thick: number, cut: number): HTMLCanvasElement {
  const key = r * 64 + Math.min(8, thick) * 4 + cut;
  let c = puffs.get(key);
  if (c) return c;
  const n = r * 2 + 5;
  c = canvas(n, n);
  const g = inkOf(c);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (x - n / 2 + 0.5) / (r + 0.6);
    const dy = (y - n / 2 + 0.5) / (r + 0.6);
    const an = Math.atan2(dy, dx);
    const d = Math.hypot(dx, dy) * (1 + 0.16 * Math.sin(an * 3 + cut * 1.7) + 0.09 * Math.sin(an * 5 + cut));
    if (d > 1 || (Math.min(8, thick) / 8) * (1.5 - d * 0.7) * 16 < GRID[(y & 3) * 4 + (x & 3)]! + 0.5) continue;
    const l = -dx * 0.45 - dy * 0.75;
    g.fillStyle = l > 0.42 ? '#efeef4' : l > 0.02 ? '#cfccd8' : l > -0.4 ? '#aaa6b6' : '#86829a';
    g.fillRect(x, y, 1, 1);
  }
  puffs.set(key, c);
  return c;
}
/** Water gathers under a stone, and lets go. */
function drips(f: Ink, a: Air): void {
  const { w, camX, camY, vw, vh, t, still } = a;
  if (still) return;
  const r0 = Math.max(1, Math.floor(camY / 16));
  const r1 = Math.min(w.rows - 2, Math.ceil((camY + vh) / 16));
  for (let c = Math.floor(camX / 16); c <= Math.ceil((camX + vw) / 16); c++) {
    const h = hash(c, 91);
    if (h % 6) continue;
    for (let r = r0; r < r1; r++) {
      if (!w.solid(c, r) || w.solid(c, r + 1) || w.solid(c, r + 2) || hash(c, r) % 3 || WALL_KIND[w.back(c, r + 1)]! >= 2) continue;
      let k = r + 1;
      while (k < r + 18 && !w.solid(c, k) && !w.wet(c, k)) k++;
      if (k >= r + 18) continue;
      const p = part(t * 0.22 + (hash(c, r) % 97) / 97);
      const x = c * 16 + 3 + (h % 10) - camX;
      const y0 = (r + 1) * 16 + 2 - camY;
      const y1 = k * 16 - camY + (w.wet(c, k) ? 3 : -1);
      f.fillStyle = 'rgba(176,216,240,.85)';
      if (p < 0.62) f.fillRect(x, y0, 1, 1 + Math.floor(p * 5)); else {
        const q = (p - 0.62) / 0.38 * 4.5;
        const y = y0 + 4 + q * q * 160;
        if (y < y1) f.fillRect(x, Math.round(y), 1, 3); else { const s = (y - y1) / 60; if (s < 1) { f.fillStyle = `rgba(214,238,250,${0.8 * (1 - s)})`; const b = 1 + Math.floor(s * 4); f.fillRect(x - b, y1 - Math.round(Math.sin(s * 3) * 3), 1, 1); f.fillRect(x + b, y1 - Math.round(Math.sin(s * 3) * 3), 1, 1); f.fillRect(x - b, y1 + 1, b * 2 + 1, 1); } }
      }
      break;
    }
  }
}
/** What shines: added to the picture after the dark has been laid over it. */
export function drawShine(o: Ink, a: Air, list: readonly Placed[], halo: Halo): void {
  const { w, camX, camY, vw, t, still, weather, season } = a;
  const dark = 1 - Math.min(1, a.day * 1.1);
  beams(o, a);
  if (dark > 0.4) panes(o, a, dark);
  // Sparks out of whatever burns.
  if (!still) for (const q of list) {
    if (!burns(q)) continue;
    const big = q.k === 'hearth';
    const small = q.k.endsWith('-torch');
    const x0 = (q.c + objOf(q.k).w / 2) * 16 - camX;
    const y0 = q.r * 16 + (big ? 16 : small ? 2 : 14) - camY;
    const n = big ? 7 + Number(q.d?.stage ?? 0) * 2 : small ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const s = 0.3 + rnd(q.id, i) * 0.35;
      const p = part(t * s + rnd(q.id, i + 5));
      const k = Math.floor(t * s + rnd(q.id, i + 5));
      const x = x0 + (rnd(k * 31 + i, q.id) - 0.5) * (big ? 26 : 7) + Math.sin(p * 6 + i) * (2 + p * 6) + p * p * weather.wind * (a.under ? 0 : 14);
      const y = y0 - p * (big ? 84 : small ? 20 : 34);
      o.fillStyle = p < 0.35 ? '#ffe9a8' : p < 0.7 ? '#ff9a3c' : '#c4481c';
      o.globalAlpha = (1 - p) * (0.55 + 0.45 * Math.sin(t * 19 + i * 5));
      o.fillRect(Math.round(x), Math.round(y), 1, i % 4 === 0 ? 2 : 1);
    }
    o.globalAlpha = 1;
  }
  if (a.under) { motes(o, a, halo); return; }
  // Fireflies over the grass, on nights that are fit for it.
  if (dark > 0.55 && !weather.fall && season !== 'white' && !still) {
    const step = season === 'high' ? 46 : 74;
    for (let k = Math.floor((camX - 40) / step); k <= Math.floor((camX + vw + 40) / step); k++) {
      const h = hash(k, 17);
      const x = k * step + (h % step) + Math.sin(t * 0.37 + k * 1.9) * 20 + Math.sin(t * 0.9 + k) * 6;
      const c = Math.floor(x / 16);
      const r = a.roof(c);
      if (!SOILS.has(w.get(c, r)) || !a.lit(x, r * 16 - 10)) continue;
      const y = r * 16 - 10 - Math.abs(Math.sin(t * 0.29 + k * 2.3)) * 34 + Math.sin(t * 1.7 + k) * 3 - camY;
      const b = Math.max(0, Math.sin(t * (0.9 + (h % 7) * 0.09) + k * 4.1));
      const q = b * b * (dark - 0.4);
      if (q < 0.03) continue;
      halo(o, x - camX, y, 9, [0.72, 1, 0.42], 0.34 * q);
      o.globalAlpha = Math.min(1, q * 2); o.fillStyle = '#f4ffb0'; o.fillRect(Math.round(x - camX), Math.round(y), 1, 1); if (b > 0.8) o.fillRect(Math.round(x - camX) - 1, Math.round(y), 3, 1);
      o.globalAlpha = 1;
    }
  }
}
const DEEP: Readonly<Record<string, readonly [string, readonly [number, number, number], number]>> = {
  rootway: ['#c8f09a', [0.6, 1, 0.45], -5], cistern: ['#bfeaff', [0.5, 0.8, 1], -3], lantern: ['#ffe6a8', [1, 0.8, 0.4], -7], kiln: ['#ffb45e', [1, 0.5, 0.2], -26], quarter: ['#d8c8ff', [0.7, 0.55, 1], 6], quiet: ['#ffffff', [0.8, 0.85, 1], 4],
};
/** What hangs in the air down there, by the depth. */
function motes(o: Ink, a: Air, halo: Halo): void {
  const st = stratumAt(Math.floor((a.camY + a.vh / 2) / 16));
  const q = st && DEEP[st.id];
  if (!q || a.still) return;
  const { t, vw, vh, camX, camY, w } = a;
  for (let i = 0; i < 24; i++) {
    const deep = 0.5 + rnd(i, 101) * 0.6;
    const x = ((rnd(i, 102) * 1700 - camX * deep + Math.sin(t * 0.4 + i) * 14) % (vw + 20) + vw + 20) % (vw + 20) - 10;
    const y = ((rnd(i, 103) * 1300 + t * q[2] * deep - camY * deep) % (vh + 20) + vh + 20) % (vh + 20) - 10;
    if (w.solid(Math.floor((x + camX) / 16), Math.floor((y + camY) / 16))) continue;
    const b = Math.max(0, Math.sin(t * (0.6 + rnd(i, 104)) + i * 2.4));
    if (b < 0.1) continue;
    o.globalAlpha = b * 0.6; o.fillStyle = q[0]; o.fillRect(Math.round(x), Math.round(y), 1, 1); o.globalAlpha = 1;
    if (i % 5 === 0) halo(o, x, y, 6, q[1], 0.16 * b);
  }
}
/** Lamplight in the glass after dark. */
function panes(o: Ink, a: Air, dark: number): void {
  const { w, camX, camY } = a;
  for (const q of a.windows) for (let r = q.r; r < q.r + q.high; r++) for (let c = q.c; c < q.c + q.wide; c++) {
    if (c * 16 + 16 < camX || c * 16 > camX + a.vw || WALL_KIND[w.back(c, r)] !== 3 || w.solid(c, r)) continue;
    const k = Math.max(0, a.bright(c, r) - 0.36) * dark;
    if (k < 0.04) continue;
    const x = c * 16 - camX; const y = r * 16 - camY;
    o.fillStyle = `rgba(255,140,50,${Math.min(0.42, k * 0.85)})`; o.fillRect(x, y, 16, 16);
    o.fillStyle = `rgba(255,226,170,${Math.min(0.5, k * 0.7)})`;
    const s = (c * 5 + r * 3) % 7;
    for (let i = 0; i < 6; i++) { o.fillRect(x + 3 + i, y + 9 + (s % 3) - i, 2, 1); if (i < 3) o.fillRect(x + 8 + i, y + 12 - i, 1, 1); }
  }
}
/** The light that comes in at a window and lies on the floor: gold by day, red at its end, and blue from the moon. */
function beams(o: Ink, a: Air): void {
  const { camX, camY, vw, vh, hour, t, still, weather } = a;
  if (a.under) return;
  const night = hour > DAY.night && hour < DAY.late;
  const p = night ? (hour - 0.67) / 0.31 : (hour + 0.03) / 0.7;
  const might = night ? 0.05 * Math.min(1, (hour - DAY.night) / 0.05) * (1 - weather.dim * 1.6) : 0.12 * Math.min(1, a.day * 1.2) * (1 - weather.dim * 2.4);
  if (might < 0.008) return;
  const lean = (0.5 - Math.max(0, Math.min(1, p))) * 1.7;
  const low = !night && (hour > 0.5 || hour < 0.06);
  const col = night ? '150,184,255' : low ? '255,176,110' : '255,232,176';
  for (const { c, r, wide, high, floor, left, right } of a.windows) {
    if ((right + 1) * 16 < camX || left * 16 > camX + vw || floor * 16 < camY || r * 16 > camY + vh) continue;
    const y0 = r * 16; const y1 = (r + high) * 16; const yf = floor * 16;
    const x0 = c * 16; const x1 = (c + wide) * 16;
    // Two shapes in steps, a broad pale one and a narrower one in it, each filled once.
    const fade = o.createLinearGradient(0, y0 - camY, 0, yf - camY);
    fade.addColorStop(0, `rgba(${col},${might * 0.58})`); fade.addColorStop(1, `rgba(${col},${might * 0.22})`);
    o.fillStyle = fade;
    for (const slim of [0, 0.2]) {
      o.beginPath();
      for (let y = y0; y < yf; y += 4) {
        const far = lean * (y - y0); const near = lean * Math.max(0, y - y1);
        const p0 = Math.max(left * 16, Math.min(x0 + far, x0 + near)); const p1 = Math.min((right + 1) * 16, Math.max(x1 + far, x1 + near));
        if (p1 <= p0) continue;
        const W = Math.round((p1 - p0) / 2) * 2; const q = Math.round((W * slim) / 2) * 2;
        o.rect(Math.round(p0 / 2) * 2 - camX + q, y - camY, W - q * 2, 4);
      }
      o.fill();
    }
    // Where it lies on the boards.
    const a0 = Math.max(left * 16, Math.min(x0 + lean * (yf - y0), x0 + lean * (yf - y1))); const a1 = Math.min((right + 1) * 16, Math.max(x1 + lean * (yf - y0), x1 + lean * (yf - y1)));
    if (a1 > a0) { o.fillStyle = `rgba(${col},${might * 2.4})`; o.fillRect(Math.round(a0 - camX), yf - 1 - camY, Math.round(a1 - a0), 1); o.fillStyle = `rgba(${col},${might * 1.2})`; o.fillRect(Math.round(a0 - camX) + 2, yf - camY, Math.round(a1 - a0) - 4, 2); }
    // Dust that only shows while it is in it.
    if (!still && !night) for (let i = 0; i < 7; i++) {
      const u = part(rnd(c * 9 + i, r) + t * (0.012 + rnd(i, c) * 0.014));
      const y = y0 + (yf - y0) * u; const x = x0 + (wide * 16) * rnd(c + i, 55) + lean * (y - y0) * rnd(i, 56) + Math.sin(t * 0.6 + i * 2) * 4;
      if (x < left * 16 || x > (right + 1) * 16) continue;
      o.fillStyle = `rgba(255,246,220,${0.55 * Math.sin(u * Math.PI) * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 3))})`; o.fillRect(Math.round(x - camX), Math.round(y - camY), 1, 1);
    }
  }
}
