/**
 * The world map's parchment (T-091, D-068): the whole MAP_W × MAP_H map painted by code from the atlas, in the
 * manner of a hand-drawn fantasy realm map: aged parchment with stains and burnt edges, an inked coast with ripple
 * lines out to sea, hatched mountains, clustered tree glyphs, rivers, roads, small town and ruin glyphs, two framed
 * cartouches on the sea (the land beneath Feilheim, and Aurelheim as it is remembered), a compass rose and a
 * meander border. No text: the names are laid over it by the screen (screen.ts), and the ground under each label
 * anchor is kept calm so they stay readable.
 *
 * Deterministic (fixed seeds, never `Math.random`) and pure: it runs in Node and in the browser alike.
 */

import { Pixmap, bayer, fbm, hex, mix, rng, valueNoise, type Color } from '../../../scripts/lib/pixmap.ts';
import {
  BUILDINGS,
  FORESTS,
  INSETS,
  LAKES,
  LAND,
  MAP_H,
  MAP_W,
  MOUNTAINS,
  REGIONS,
  RIVERS,
  ROADS,
  ROUTES,
  UNDERCROFT,
  placeOf,
  type Pt,
} from './atlas.ts';

const W = MAP_W;
const H = MAP_H;

// ── Palette ─────────────────────────────────────────────────────────────

const ramp = (...hs: string[]): Color[] => hs.map((h) => hex(h));

/** Ground ramps, light to dark: the land, the sea, ash under burned woods, marsh, Aurelheim's gold, the deep. */
const RAMPS: readonly Color[][] = [
  ramp('#f1dfb2', '#e7d09d', '#d9bc86', '#c7a56e', '#ab8653', '#825e38', '#573b21', '#35230f'),
  ramp('#e0d6ad', '#d2c69d', '#c0b088', '#a9966e', '#8a7550', '#635035', '#40321d', '#281d10'),
  ramp('#e9d8b0', '#dccaa0', '#c9b38a', '#b09872', '#8e7756', '#65533c', '#413426', '#261d13'),
  ramp('#e6d9a8', '#d8ca95', '#c5b57e', '#ad9b67', '#8c7b4e', '#645634', '#40371f', '#261f10'),
  ramp('#f8e8b2', '#f1d78f', '#e5c16d', '#d2a54f', '#b08036', '#835c25', '#583c15', '#36240a'),
  ramp('#e3cfa2', '#d2b98a', '#bea172', '#a6875a', '#876a43', '#634b2d', '#43311c', '#2a1e10'),
];
const R_LAND = 0;
const R_SEA = 1;
const R_ASH = 2;
const R_MARSH = 3;
const R_GOLD = 4;
const R_DEEP = 5;

const INK = hex('#35251a');
const INK_SOFT = hex('#69503a');
const INK_FAINT = hex('#927858');
const INK_WARM = hex('#5c3b16');
const PAPER_HI = hex('#f7ebc8');
const SNOW = hex('#f8f2e0');
const SNOW_SH = hex('#d3ccbb');
const STONE = hex('#dcc596');
const STONE_SH = hex('#a98b60');
const ROOF = hex('#94593a');
const ROOF_SH = hex('#6c3c24');
const CANOPY = [hex('#bfa066'), hex('#97784a'), hex('#6c5434')];
const PINE = [hex('#8a764c'), hex('#5a482c')];
const DEAD = hex('#4f453b');
const DEAD_HI = hex('#76695a');
const EMBER = hex('#d8a040');
const GOLD_HI = hex('#fbe7a0');
const GOLD = hex('#e7b54a');
const GOLD_SH = hex('#b4802c');
const FLOWER = hex('#fff5d8');
const WATER = hex('#d0c59e');

// ── Geometry helpers ───────────────────────────────────────────────────

/** Fills `out` with `val` for every pixel whose centre lies inside `poly` (even-odd). */
function scanPoly(poly: readonly Pt[], out: Uint8Array, val = 1): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const xs: number[] = [];
  const n = poly.length;
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
    const sy = y + 0.5;
    xs.length = 0;
    for (let i = 0; i < n; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % n]!;
      if (a[1] <= sy !== b[1] <= sy) xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, Math.ceil(xs[k]! - 0.5));
      const x1 = Math.min(W - 1, Math.ceil(xs[k + 1]! - 0.5) - 1);
      for (let x = x0; x <= x1; x++) out[y * W + x] = val;
    }
  }
}

function inPoly(poly: readonly Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToEdge(poly: readonly Pt[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j]!;
    const [bx, by] = poly[i]!;
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

function bbox(poly: readonly Pt[]): [number, number, number, number] {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}

/** Chamfer distance (1, √2) from every pixel to the nearest pixel where `src` is set. */
function distanceFrom(src: Uint8Array): Float32Array {
  const d = new Float32Array(W * H);
  const D = Math.SQRT2;
  let t = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (src[i]) continue;
      let v = 1e6;
      if (x > 0 && (t = d[i - 1]! + 1) < v) v = t;
      if (y > 0) {
        if ((t = d[i - W]! + 1) < v) v = t;
        if (x > 0 && (t = d[i - W - 1]! + D) < v) v = t;
        if (x < W - 1 && (t = d[i - W + 1]! + D) < v) v = t;
      }
      d[i] = v;
    }
  for (let y = H - 1; y >= 0; y--)
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      let v = d[i]!;
      if (v === 0) continue;
      if (x < W - 1 && (t = d[i + 1]! + 1) < v) v = t;
      if (y < H - 1) {
        if ((t = d[i + W]! + 1) < v) v = t;
        if (x < W - 1 && (t = d[i + W + 1]! + D) < v) v = t;
        if (x > 0 && (t = d[i + W - 1]! + D) < v) v = t;
      }
      d[i] = v;
    }
  return d;
}

/** A smooth curve through `pts` (Catmull-Rom), sampled about every `step` pixels, with its progress 0..1. */
function curve(pts: readonly Pt[], step = 0.5): { x: number; y: number; t: number; nx: number; ny: number }[] {
  const out: { x: number; y: number; t: number; nx: number; ny: number }[] = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(n - 1, i + 2)]!;
    const steps = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let s = 0; s < steps; s++) {
      const u = s / steps;
      const u2 = u * u;
      const u3 = u2 * u;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      out.push({ x: cr(p0[0], p1[0], p2[0], p3[0]), y: cr(p0[1], p1[1], p2[1], p3[1]), t: 0, nx: 0, ny: 0 });
    }
  }
  const last = pts[n - 1]!;
  out.push({ x: last[0], y: last[1], t: 0, nx: 0, ny: 0 });
  let len = 0;
  const acc = [0];
  for (let i = 1; i < out.length; i++) acc.push((len += Math.hypot(out[i]!.x - out[i - 1]!.x, out[i]!.y - out[i - 1]!.y)));
  for (let i = 0; i < out.length; i++) {
    const a = out[Math.max(0, i - 1)]!;
    const b = out[Math.min(out.length - 1, i + 1)]!;
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    out[i]!.t = len ? acc[i]! / len : 0;
    out[i]!.nx = -(b.y - a.y) / l;
    out[i]!.ny = (b.x - a.x) / l;
  }
  return out;
}

/** The y of a route of [column, x, y] anchors at map x (for the inset passages). */
function routeY(route: readonly (readonly [number, number, number])[], x: number): number {
  if (x <= route[0]![1]) return route[0]![2];
  for (let i = 1; i < route.length; i++) {
    const [, x1, y1] = route[i]!;
    if (x <= x1) {
      const [, x0, y0] = route[i - 1]!;
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1);
    }
  }
  return route[route.length - 1]![2];
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

// ── The painter ─────────────────────────────────────────────────────────

// ── Whole-map passes ────────────────────────────────────────────────────
// Each hot loop lives in its own small function, so the engine optimises it on its own and fast.

type Noise = (x: number, y: number) => number;

/** The land, its coast warped by noise into a hand-drawn line, and the Mere inside it. */
function landAndWater(nWarp: Noise, nFine: Noise): { lake: Uint8Array; water: Uint8Array; dry: Uint8Array } {
  const N = W * H;
  const base = new Uint8Array(N);
  scanPoly(LAND, base);
  // The land runs off the map at the frame: extend it outward so the warp never opens a sea at the border.
  for (let y = 0; y < H; y++) {
    const cy = clamp(y, 12, 388);
    const edgeRow = cy !== y;
    for (let x = edgeRow ? 0 : 629; x < W; x++) base[y * W + x] = base[cy * W + Math.min(x, 628)]!;
  }
  // Distance to the polygon's edge, signed by side: one chamfer from the pixels on either side of it.
  const edge = new Uint8Array(N);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const b = base[i];
      if (base[i - 1] !== b || base[i + 1] !== b || base[i - W] !== b || base[i + W] !== b) edge[i] = 1;
    }
  const dEdge = distanceFrom(edge);
  const land = new Uint8Array(N);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const sd = base[i] ? dEdge[i]! + 0.5 : -(dEdge[i]! + 0.5);
      if (sd > 9) land[i] = 1;
      else if (sd > -9) {
        const warp = (fbm(nWarp, x / 20, y / 20, 3) - 0.5) * 13 + (nFine(x / 4, y / 4) - 0.5) * 2.4;
        land[i] = sd + warp > 0 ? 1 : 0;
      }
    }
  const lake = new Uint8Array(N);
  for (const lk of LAKES) {
    const [x0, y0, x1, y1] = bbox(lk);
    for (let y = Math.floor(y0) - 8; y <= y1 + 8; y++)
      for (let x = Math.floor(x0) - 8; x <= x1 + 8; x++) {
        const i = y * W + x;
        const sd = (inPoly(lk, x + 0.5, y + 0.5) ? 1 : -1) * distToEdge(lk, x + 0.5, y + 0.5);
        const warp = (fbm(nWarp, x / 9 + 50, y / 9, 2) - 0.5) * 7;
        if (land[i] && sd + warp > 0) lake[i] = 1;
      }
  }
  // The chapel stands on an islet at the Mere's edge.
  const chapel = BUILDINGS.find((b) => b.kind === 'chapel');
  if (chapel)
    for (let y = -5; y <= 5; y++)
      for (let x = -5; x <= 5; x++) if (x * x + y * y * 1.4 <= 17) lake[(chapel.at[1] + 2 + y) * W + chapel.at[0] + x] = 0;
  const water = new Uint8Array(N);
  const dry = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const w = !land[i] || lake[i] ? 1 : 0;
    water[i] = w;
    dry[i] = 1 - w;
  }
  return { lake, water, dry };
}

/** Tea rings on the paper: [x, y, radius]. */
const RINGS: readonly (readonly [number, number, number])[] = [
  [446, 318, 19],
  [566, 286, 13],
  [338, 128, 11],
  [90, 216, 15],
];

/**
 * The paper's darkness at each pixel: the slow part (stains, the burnt edge) on a coarse grid sampled
 * bilinearly, a fine grain, and a few tea rings.
 */
function paperField(nStain: Noise, nBurn: Noise, nGrain: Noise): Float32Array {
  const G = 4;
  const gw = Math.ceil(W / G) + 2;
  const gh = Math.ceil(H / G) + 2;
  const coarse = new Float32Array(gw * gh);
  for (let gy = 0; gy < gh; gy++)
    for (let gx = 0; gx < gw; gx++) {
      const x = gx * G;
      const y = gy * G;
      const e = Math.max(0, Math.min(x, y, W - 1 - x, H - 1 - y));
      let vig = e < 70 ? ((70 - e) / 70) ** 2.2 * 0.55 : 0;
      if (vig > 0) vig *= 0.45 + fbm(nBurn, x / 16, y / 16, 3) * 1.1;
      const st = fbm(nStain, x / 72, y / 72, 4);
      coarse[gy * gw + gx] = 0.07 + Math.max(0, st - 0.44) * 0.95 + vig;
    }
  // The grain, at half resolution (it is smooth over about five pixels).
  const hw = (W >> 1) + 2;
  const grain = new Float32Array(hw * ((H >> 1) + 2));
  for (let gy = 0; gy < (H >> 1) + 2; gy++) for (let gx = 0; gx < hw; gx++) grain[gy * hw + gx] = (nGrain(gx * 0.4, gy * 0.4) - 0.5) * 0.12;
  const v = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const iy = y >> 2;
    const ty = (y & 3) / G;
    for (let x = 0; x < W; x++) {
      const ix = x >> 2;
      const tx = (x & 3) / G;
      const i = iy * gw + ix;
      const a = coarse[i]! + (coarse[i + 1]! - coarse[i]!) * tx;
      const b = coarse[i + gw]! + (coarse[i + gw + 1]! - coarse[i + gw]!) * tx;
      const gi = (y >> 1) * hw + (x >> 1);
      const g0 = (x & 1) === 0 ? grain[gi]! : (grain[gi]! + grain[gi + 1]!) * 0.5;
      const g1 = (x & 1) === 0 ? grain[gi + hw]! : (grain[gi + hw]! + grain[gi + hw + 1]!) * 0.5;
      v[y * W + x] = a + (b - a) * ty + ((y & 1) === 0 ? g0 : (g0 + g1) * 0.5);
    }
  }
  for (const [rx, ry, rr] of RINGS)
    for (let y = ry - rr - 2; y <= ry + rr + 2; y++)
      for (let x = rx - rr - 2; x <= rx + rr + 2; x++) {
        const d = Math.hypot(x - rx, y - ry);
        if (d < rr + 1.5) v[y * W + x] += Math.abs(d - rr) < 0.9 ? 0.12 : d < rr ? 0.035 : 0;
      }
  return v;
}

/** Ash under the burned woods, marsh about the Mere: their ground tinted, with ragged edges. */
function tintGround(water: Uint8Array, rampOf: Uint8Array, nWarp: Noise): void {
  for (const f of FORESTS) {
    if (f.kind !== 'dead' && f.kind !== 'reed') continue;
    const id = f.kind === 'dead' ? R_ASH : R_MARSH;
    const [x0, y0, x1, y1] = bbox(f.shape);
    for (let y = Math.floor(y0) - 8; y <= y1 + 8; y++)
      for (let x = Math.floor(x0) - 8; x <= x1 + 8; x++) {
        const i = y * W + x;
        if (water[i]) continue;
        const wx = x + (nWarp(x / 7 + 9, y / 7) - 0.5) * 14;
        const wy = y + (nWarp(x / 7, y / 7 + 9) - 0.5) * 14;
        if (inPoly(f.shape, wx, wy)) rampOf[i] = id;
      }
  }
}

/**
 * Quantises the paper into ramp steps with an ordered dither (the sea a touch darker, more so by the shore) and
 * writes the pixels. Returns the ripple field: the distance from the shore, wobbled by noise near it.
 */
function groundPass(pm: Pixmap, paperV: Float32Array, water: Uint8Array, dShore: Float32Array, rampOf: Uint8Array, idxOf: Uint8Array, nRip: Noise): Float32Array {
  const f = new Float32Array(W * H);
  const data = pm.data;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let v = paperV[i]!;
      if (water[i]) {
        rampOf[i] = R_SEA;
        v += 0.05;
        const d = dShore[i]!;
        if (d < 4) v += (4 - d) * 0.06;
        f[i] = d < 14 ? d + (nRip(x / 8, y / 8) - 0.5) * 1.8 : d;
      }
      const k = Math.floor(v * 7 + bayer(x, y));
      const idx = k < 0 ? 0 : k > 7 ? 7 : k;
      idxOf[i] = idx;
      const c = RAMPS[rampOf[i]!]![idx]!;
      data[i * 4] = c >>> 24;
      data[i * 4 + 1] = (c >>> 16) & 255;
      data[i * 4 + 2] = (c >>> 8) & 255;
      data[i * 4 + 3] = 255;
    }
  return f;
}

/**
 * The water's ink: ripple lines out to sea and in the Mere, following the shore at a few distances (the outermost
 * broken), and the coast itself, every land pixel that touches water.
 */
function waterInk(pm: Pixmap, water: Uint8Array, lake: Uint8Array, f: Float32Array, nRip: Noise): void {
  const SEA = [3.4, 6.6, 10.6];
  const MERE = [2.6, 5.2];
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!water[i]) {
        if (water[i - 1] || water[i + 1] || water[i - W] || water[i + W]) pm.put(x, y, INK);
        continue;
      }
      const d = f[i]!;
      if (d > 13.5) continue;
      const levels = lake[i] ? MERE : SEA;
      for (let k = 0; k < levels.length; k++) {
        const lv = levels[k]!;
        if (d < lv) continue;
        if (f[i - 1]! < lv || f[i + 1]! < lv || f[i - W]! < lv || f[i + W]! < lv) {
          if (k === 2 && nRip(x / 5 + 30, y / 5) > 0.58) continue;
          pm.put(x, y, k === 0 ? INK_SOFT : INK_FAINT);
        }
      }
    }
}

interface Calm {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/** Paints the whole map, deterministically. */
export function paintWorldMap(): Pixmap {
  const pm = new Pixmap(W, H);
  const N = W * H;

  const nStain = valueNoise(0x51a1);
  const nGrain = valueNoise(0x62b2);
  const nBurn = valueNoise(0x73c3);
  const nWarp = valueNoise(0x84d4);
  const nFine = valueNoise(0x95e5);
  const nRip = valueNoise(0xa6f6);

  // ── Land, water and the paper ──
  const { lake, water, dry } = landAndWater(nWarp, nFine);
  const dShore = distanceFrom(dry);
  const rampOf = new Uint8Array(N);
  const idxOf = new Uint8Array(N);
  const paperV = paperField(nStain, nBurn, nGrain);
  const paper = (x: number, y: number): number => paperV[y * W + x]!;
  tintGround(water, rampOf, nWarp);
  const ripField = groundPass(pm, paperV, water, dShore, rampOf, idxOf, nRip);
  const ground = (x: number, y: number, delta = 0): Color => {
    x = clamp(Math.round(x), 0, W - 1);
    y = clamp(Math.round(y), 0, H - 1);
    const i = y * W + x;
    return RAMPS[rampOf[i]!]![clamp(idxOf[i]! + delta, 0, 7)]!;
  };
  waterInk(pm, water, lake, ripField, nRip);

  // ── Calm ground under the labels ──
  const calm: Calm[] = [];
  for (const r of REGIONS) {
    if (r.scale === 'sea') {
      calm.push({ x: r.label[0], y: r.label[1], rx: 7, ry: r.name.length * 1.5 + 4 });
      continue;
    }
    const half = r.name.length * (r.scale === 'realm' ? 1.9 : 1.35) + 2;
    const thick = r.scale === 'realm' ? 6 : 4.5;
    const steep = Math.abs(r.tilt ?? 0) > 45;
    calm.push({ x: r.label[0], y: r.label[1], rx: steep ? thick : half, ry: steep ? half : thick });
  }
  const isCalm = (x: number, y: number) => calm.some((c) => ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2 < 1);

  // ── Rivers and roads ──
  const busy = new Uint8Array(N);
  const mark = (x: number, y: number, r = 1) => {
    for (let yy = -r; yy <= r; yy++)
      for (let xx = -r; xx <= r; xx++) {
        const px = Math.round(x) + xx;
        const py = Math.round(y) + yy;
        if (px >= 0 && py >= 0 && px < W && py < H) busy[py * W + px] = 1;
      }
  };
  const river = new Uint8Array(N);
  RIVERS.forEach((rv, ri) => {
    const nRv = valueNoise(0xb000 + ri);
    const pts = curve(rv).map((p) => {
      const off = ((nRv(p.t * 18, 0) - 0.5) * 6 + (nRv(p.t * 60, 5) - 0.5) * 1.5) * Math.min(1, p.t * 8, (1 - p.t) * 12);
      return { x: p.x + p.nx * off, y: p.y + p.ny * off, t: p.t };
    });
    const brush = (p: { x: number; y: number; t: number }) => 1 + 2.1 * p.t ** 1.1;
    for (const p of pts) {
      const w = brush(p);
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      const cells: [number, number][] = [[0, 0]];
      if (w >= 1.7) cells.push([1, 0], [0, 1], [1, 1]);
      if (w >= 2.6) cells.push([-1, 0], [0, -1], [2, 0], [0, 2], [-1, 1], [1, -1], [2, 1], [1, 2]);
      for (const [dx, dy] of cells) {
        if (water[(y + dy) * W + x + dx]) continue;
        pm.put(x + dx, y + dy, INK);
        river[(y + dy) * W + x + dx] = 1;
      }
      mark(p.x, p.y, 2);
    }
    for (const p of pts) {
      const w = brush(p);
      if (w < 2.6) continue;
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) if (!water[(y + dy) * W + x + dx]) pm.put(x + dx, y + dy, WATER);
    }
  });
  for (const road of ROADS) {
    const pts = curve(road.path, 0.35);
    let along = 0;
    let lx = pts[0]!.x;
    let ly = pts[0]!.y;
    let lastPx = -1;
    let lastPy = -1;
    for (const p of pts) {
      along += Math.hypot(p.x - lx, p.y - ly);
      lx = p.x;
      ly = p.y;
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (x === lastPx && y === lastPy) continue;
      lastPx = x;
      lastPy = y;
      mark(x, y, 1);
      if (water[y * W + x]) continue;
      if (river[y * W + x]) {
        // A bridge: the deck in pale stone, rails in ink.
        pm.put(x, y, STONE);
        pm.put(x, y - 1, INK);
        pm.put(x, y + 1, INK);
        continue;
      }
      if (road.dashed && along % 5 >= 3) continue;
      pm.put(x, y, INK_SOFT);
      if (!road.dashed) pm.put(x, y + 1, ground(x, y + 1, -1));
    }
  }

  // ── Glyphs: mountains, trees and buildings, painted back to front ──
  type Glyph = { key: number; draw: () => void };
  const glyphs: Glyph[] = [];
  for (const b of BUILDINGS) mark(b.at[0], b.at[1], Math.ceil(b.size / 2) + (b.kind === 'town' ? 2 : b.kind === 'spire' ? 6 : 3));
  const free = (x0: number, y0: number, x1: number, y1: number, needLand = true): boolean => {
    for (let y = Math.floor(y0); y <= y1; y += 2)
      for (let x = Math.floor(x0); x <= x1; x += 2) {
        if (x < 9 || y < 9 || x > W - 10 || y > H - 10) return false;
        const i = y * W + x;
        if (busy[i]) return false;
        if (needLand && water[i]) return false;
      }
    // No part of the glyph may reach into a label's calm ground.
    return !calm.some((c) => ((clamp(c.x, x0, x1) - c.x) / c.rx) ** 2 + ((clamp(c.y, y0, y1) - c.y) / c.ry) ** 2 < 1);
  };

  /** Jittered grid candidates inside a shape, with their depth into it (0 at the edge, 1 at the deepest). */
  const scatter = (shape: readonly Pt[], step: number, seed: number, rag = 12) => {
    const r = rng(seed);
    const [x0, y0, x1, y1] = bbox(shape);
    const pts: { x: number; y: number; depth: number; r: () => number }[] = [];
    let deepest = 1;
    for (let gy = y0; gy <= y1; gy += step)
      for (let gx = x0 + ((Math.round((gy - y0) / step) & 1) * step) / 2; gx <= x1; gx += step) {
        const x = Math.round(gx + (r() - 0.5) * step * 0.8);
        const y = Math.round(gy + (r() - 0.5) * step * 0.8);
        const roll = r();
        // Ragged edges: the shape is tested through a warp, and thins out toward its rim.
        const wx = x + (nWarp(x / 9 + 17, y / 9) - 0.5) * rag;
        const wy = y + (nWarp(x / 9, y / 9 + 17) - 0.5) * rag;
        if (!inPoly(shape, wx, wy)) continue;
        const d = inPoly(shape, x, y) ? distToEdge(shape, x, y) : 0;
        if (d < 5 && roll < 0.3 - d * 0.05) continue;
        deepest = Math.max(deepest, d);
        pts.push({ x, y, depth: d, r: rng(seed ^ ((x * 7919 + y * 104729) >>> 0) ^ Math.floor(roll * 1e6)) });
      }
    for (const p of pts) p.depth /= deepest;
    return pts;
  };

  // Mountains.
  MOUNTAINS.forEach((m, mi) => {
    const step = m.kind === 'hill' ? 9 : 10;
    for (const p of scatter(m.shape, step, 0x3000 + mi * 31)) {
      const t = Math.sqrt(p.depth);
      const w = m.kind === 'hill' ? Math.round(8 + t * 4 + p.r() * 3) : Math.round(10 + t * 15 + p.r() * 4);
      const h = m.kind === 'hill' ? Math.round(3 + t * 1.5 + p.r() * 1.5) : Math.round(w * (0.68 + p.r() * 0.26));
      const half = Math.floor(w / 2);
      if (!free(p.x - half, p.y - h + 2, p.x + half, p.y + 1)) continue;
      const rr = p.r;
      glyphs.push({ key: p.y, draw: () => peak(p.x, p.y, w, h, m.kind, rr) });
    }
  });

  const peak = (cx: number, by: number, w: number, h: number, kind: 'crag' | 'snow' | 'hill', r: () => number) => {
    const half = Math.floor(w / 2);
    const ax = Math.round((r() - 0.5) * w * 0.3);
    const knots: [number, number][] = [[-half, 0], [ax, h], [half, 0]];
    if (kind !== 'hill') {
      knots.push([Math.round((ax - half) / 2 + (r() - 0.5) * 2), h * (0.42 + r() * 0.22)]);
      knots.push([Math.round((ax + half) / 2 + (r() - 0.5) * 2), h * (0.38 + r() * 0.24)]);
      if (kind === 'crag' && r() < 0.6) knots.push([ax + 2, h * (0.8 + r() * 0.1)]);
    }
    knots.sort((a, b) => a[0] - b[0]);
    const top: number[] = [];
    for (let x = -half; x <= half; x++) {
      let hx = 0;
      if (kind === 'hill') {
        const u = x / (half + 0.5);
        hx = h * Math.pow(Math.max(0, 1 - u * u), 0.55);
      } else
        for (let k = 1; k < knots.length; k++) {
          const [x0, h0] = knots[k - 1]!;
          const [x1, h1] = knots[k]!;
          if (x >= x0 && x <= x1) {
            hx = h0 + ((h1 - h0) * (x - x0)) / (x1 - x0 || 1);
            break;
          }
        }
      top.push(by - Math.round(hx));
    }
    const snowLine = by - h * (0.48 + r() * 0.14);
    for (let x = -half; x <= half; x++) {
      const px = cx + x;
      const t = top[x + half]!;
      if (kind === 'hill') {
        for (let py = t + 1; py <= by; py++) pm.put(px, py, ground(px, py, py - t <= 2 && x < half * 0.3 ? -1 : 0));
        continue;
      }
      const lit = x < ax || (x === ax && r() < 0.5);
      for (let py = t + 1; py <= by; py++) {
        let c: Color;
        if (kind === 'snow' && py < snowLine + ((x * 3) & 1)) c = lit ? SNOW : (px + py) % 4 === 0 ? INK_FAINT : SNOW_SH;
        else if (lit) c = ground(px, py, py > by - 2 ? 0 : -1);
        else c = (px + py) % 3 === 0 || (py - t < 2 && (px + py) % 3 === 1) ? INK_SOFT : ground(px, py, 1);
        pm.put(px, py, c);
      }
    }
    // The outline: the ridge line, open at the foot.
    for (let x = -half; x < half; x++) pm.line(cx + x, top[x + half]!, cx + x + 1, top[x + half + 1]!, INK);
    if (kind !== 'hill') {
      // The spine down from the summit, and a short shadow at the foot.
      const sx = cx + ax;
      const ex = sx + Math.max(1, Math.round(w * 0.12));
      const ey = by - Math.round(h * 0.35);
      pm.line(sx, by - h + 1, ex, ey, INK);
      const f0 = Math.round((ax + half) / 2);
      for (let x = f0; x <= half; x++) pm.put(cx + x, by + 1, INK_SOFT);
    } else {
      for (let k = 0; k < 3; k++) {
        const sx = cx + Math.round(half * (0.15 + k * 0.3));
        const sy = top[sx - cx + half]! + 2;
        if (sy < by) pm.line(sx, sy, sx - 1, Math.min(by, sy + 1), INK_FAINT);
      }
    }
  };

  // Forests.
  FORESTS.forEach((f, fi) => {
    const step = f.kind === 'grove' ? 4.2 : f.kind === 'pine' ? 4.6 : f.kind === 'dead' ? 5.4 : 5.2;
    for (const p of scatter(f.shape, step, 0x5000 + fi * 37, 20)) {
      const r = p.r;
      if (f.kind === 'pine') {
        const h = Math.round(5 + p.depth * 2 + r() * 2);
        if (!free(p.x - 2, p.y - h, p.x + 2, p.y)) continue;
        glyphs.push({ key: p.y, draw: () => pine(p.x, p.y, h) });
      } else if (f.kind === 'grove') {
        const rad = 2.3 + p.depth * 0.8 + r() * 0.9;
        if (!free(p.x - rad, p.y - rad * 2 - 1, p.x + rad, p.y)) continue;
        glyphs.push({ key: p.y, draw: () => grove(p.x, p.y, rad) });
      } else if (f.kind === 'dead') {
        const h = Math.round(4 + p.depth * 2 + r() * 3);
        if (!free(p.x - 2, p.y - h, p.x + 2, p.y)) continue;
        glyphs.push({ key: p.y, draw: () => dead(p.x, p.y, h, r) });
      } else {
        if (!free(p.x - 2, p.y - 5, p.x + 2, p.y + 1)) continue;
        glyphs.push({ key: p.y, draw: () => reed(p.x, p.y, r) });
        // Pools of open water among the reeds.
        if (r() < 0.45 && free(p.x + 2, p.y + 1, p.x + 6, p.y + 2)) {
          const sx = p.x + 2 + Math.floor(r() * 2);
          glyphs.push({ key: p.y - 4, draw: () => pm.hline(sx, sx + 2 + Math.floor(r() * 2), p.y + 2, INK_FAINT) });
        }
      }
    }
  });

  const pine = (cx: number, by: number, h: number) => {
    const body = h - 1;
    for (let i = 0; i < body; i++) {
      const y = by - h + i;
      const hw = Math.floor((i + 1) * 0.42);
      for (let x = -hw; x <= hw; x++) {
        const edge = x === -hw || x === hw || i === body - 1 || i === 0;
        pm.put(cx + x, y, edge ? (x < 0 && i !== body - 1 && i !== 0 ? INK_SOFT : INK) : x < 0 ? PINE[0]! : PINE[1]!);
      }
    }
    pm.put(cx, by, INK);
  };
  const grove = (cx: number, by: number, rad: number, pal: readonly Color[] = CANOPY, ink: Color = INK) => {
    const cy = by - rad - 1;
    pm.put(cx, by, ink);
    pm.put(cx, by - 1, ink);
    const R = Math.ceil(rad) + 1;
    for (let py = Math.floor(cy - R); py <= Math.ceil(cy + R); py++)
      for (let px = cx - R; px <= cx + R; px++) {
        const x = px - cx;
        const y = py - cy;
        const d = Math.hypot(x, y * 1.1);
        if (d > rad + 0.35) continue;
        if (d > rad - 0.75) {
          pm.put(px, py, ink);
          continue;
        }
        const l = (-x - y) / rad + (bayer(px, py) - 0.5) * 0.5;
        pm.put(px, py, l > 0.45 ? pal[0]! : l > -0.35 ? pal[1]! : pal[2]!);
      }
  };
  const dead = (cx: number, by: number, h: number, r: () => number) => {
    pm.vline(cx, by - h, by, DEAD);
    pm.put(cx + 1, by, INK);
    pm.put(cx - 1, by, INK_SOFT);
    const b1 = by - Math.round(h * 0.5);
    const b2 = by - Math.round(h * 0.75);
    const lx = r() < 0.5 ? -1 : 1;
    pm.put(cx + lx, b1 - 1, DEAD);
    pm.put(cx + lx * 2, b1 - 2, DEAD_HI);
    pm.put(cx - lx, b2 - 1, DEAD);
    if (r() < 0.6) pm.put(cx - lx * 2, b2 - 2, DEAD_HI);
    if (r() < 0.5) {
      pm.put(cx - 1, by - h - 1, DEAD_HI);
      pm.put(cx + 1, by - h - 1, DEAD_HI);
    }
    // A last ember in a few of the stumps.
    if (r() < 0.05) pm.put(cx, by - 1, EMBER);
  };
  const reed = (cx: number, by: number, r: () => number) => {
    // A fan of blades rising from one root, a cattail head in the middle, and a glint of water at its foot.
    pm.vline(cx, by - 3, by, INK_SOFT);
    pm.put(cx, by - 4, INK);
    if (r() < 0.7) pm.put(cx, by - 5, INK);
    pm.put(cx - 1, by - 2, INK_SOFT);
    pm.put(cx - 2, by - 3, INK_FAINT);
    if (r() < 0.6) pm.put(cx - 2, by - 4, INK_FAINT);
    pm.put(cx + 1, by - 2, INK_SOFT);
    pm.put(cx + 2, by - 3, INK_FAINT);
    if (r() < 0.4) pm.put(cx + 2, by - 4, INK_FAINT);
    if (r() < 0.5) {
      pm.put(cx - 1, by + 1, WATER);
      pm.put(cx + 1, by + 1, WATER);
      pm.put(cx + 2, by + 1, INK_FAINT);
    }
  };

  // Buildings.
  for (const b of BUILDINGS) {
    const [x, y] = b.at;
    if (b.kind === 'town') glyphs.push({ key: y + 8, draw: () => town(x, y, b.size) });
    else if (b.kind === 'mausoleum') glyphs.push({ key: y + 4, draw: () => mausoleum(x, y) });
    else if (b.kind === 'spire') glyphs.push({ key: y + 9, draw: () => spire(x, y) });
    else if (b.kind === 'chapel') glyphs.push({ key: y + 4, draw: () => chapelGlyph(x, y) });
    else glyphs.push({ key: y + 3, draw: () => ruin(x, y, b.size) });
  }

  const sprite = (rows: readonly string[], cx: number, cy: number, pal: Record<string, Color>) => {
    const w = rows[0]!.length;
    pm.ascii(rows, pal, Math.round(cx - w / 2), Math.round(cy - rows.length / 2));
  };
  const STONE_PAL: Record<string, Color> = { I: INK, L: STONE, S: STONE_SH, d: INK_SOFT, R: ROOF, r: ROOF_SH, g: GOLD, e: EMBER, w: PAPER_HI };

  const house = (x: number, by: number, tall: boolean, dark: boolean) => {
    const rows = tall
      ? ['..I..', '.IRI.', 'IRRrI', 'IIIII', 'ILdSI', 'ILLSI', 'IIIII']
      : ['.II..', 'IRRI.', 'RRRrI', 'IIIII', 'ILdSI', 'IIIII'];
    const pal = dark ? { ...STONE_PAL, R: ROOF_SH, r: INK_SOFT } : STONE_PAL;
    pm.ascii(rows, pal, x - 2, by - rows.length + 1);
  };
  const town = (cx: number, cy: number, size: number) => {
    const rx = size / 2;
    const ry = size / 3.2;
    const r = rng(0x7a11);
    // The square inside the walls.
    for (let y = -ry; y <= ry; y++)
      for (let x = -rx; x <= rx; x++)
        if ((x / rx) ** 2 + (y / ry) ** 2 < 0.92) pm.put(Math.round(cx + x), Math.round(cy + y), ground(cx + x, cy + y, -1));
    const ring = (from: number, to: number) => {
      for (let a = from; a <= to; a += 0.02) {
        const x = Math.round(cx + Math.cos(a) * rx);
        const y = Math.round(cy + Math.sin(a) * ry);
        if (Math.abs(y - cy) <= 1 && Math.abs(Math.abs(x - cx) - rx) < 2) continue; // the gates
        pm.put(x, y - 2, INK);
        pm.put(x, y - 1, STONE);
        pm.put(x, y, Math.sin(a) > 0 ? STONE_SH : STONE);
        pm.put(x, y + 1, INK);
      }
    };
    const tower = (a: number) => {
      const x = Math.round(cx + Math.cos(a) * rx);
      const y = Math.round(cy + Math.sin(a) * ry);
      pm.ascii(['I.I.I', 'IIIII', 'ILLSI', 'ILdSI', 'ILLSI', 'IIIII'], STONE_PAL, x - 2, y - 4);
    };
    ring(Math.PI, 2 * Math.PI);
    for (const a of [Math.PI * 1.25, Math.PI * 1.5, Math.PI * 1.75]) tower(a);
    // Houses, back to front, with the keep among them.
    const spots: [number, number][] = [];
    for (let y = cy - ry + 3; y <= cy + ry; y += 3.4)
      for (let x = cx - rx + 3; x <= cx + rx - 3; x += 4.6) {
        const jx = Math.round(x + (r() - 0.5) * 2);
        const jy = Math.round(y + (r() - 0.5) * 1.5);
        if (((jx - cx) / (rx - 2)) ** 2 + ((jy - cy) / (ry - 1)) ** 2 > 1) continue;
        if (Math.abs(jx - (cx + 3)) < 4 && jy < cy + 1) continue;
        spots.push([jx, jy]);
      }
    let keepDone = false;
    spots.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of spots) {
      if (!keepDone && y >= cy - 1) {
        keep(cx + 3, cy);
        keepDone = true;
      }
      house(x, y, r() < 0.35, r() < 0.3);
    }
    if (!keepDone) keep(cx + 3, cy);
    ring(0, Math.PI);
    for (const a of [0, Math.PI * 0.3, Math.PI * 0.7, Math.PI]) tower(a);
  };
  const keep = (cx: number, by: number) => {
    sprite(
      [
        '..R....',
        '..Rr...',
        '..I....',
        'I.I.I.I',
        'IIIIIII',
        'ILLLSSI',
        'ILdLdSI',
        'ILLLSSI',
        'ILLdSSI',
        'ILLLSSI',
        'ILLdSSI',
        'IIIIIII',
      ],
      cx,
      by - 6,
      STONE_PAL,
    );
  };
  const mausoleum = (cx: number, cy: number) => {
    sprite(
      ['....I....', '...ILLI..', '..ILLLSI.', '.ILLLLSSI', 'IIIIIIIII', '.ILdLdSI.', '.ILdLdSI.', '.ILdLdSI.', 'IIIIIIIII'],
      cx,
      cy,
      STONE_PAL,
    );
  };
  const spire = (cx: number, cy: number) => {
    // A tall bell spire, its point broken off, on a stepped plinth among the crags.
    sprite(
      [
        '....I....',
        '....I....',
        '...ILI...',
        '...ILSI..',
        '..ILLS.I.',
        '..ILLSIS.',
        '..IIIIII.',
        '..ILddSI.',
        '..IdgdSI.',
        '..IdgdSI.',
        '..IIIIII.',
        '..ILLSSI.',
        '..ILdSSI.',
        '..ILLSSI.',
        '..ILLSSI.',
        '..ILdSSI.',
        '..ILLSSI.',
        '..ILLSSI.',
        '.IILLSSII',
        '.ILLLSSSI',
        'IIIIIIIII',
        'ILLLLSSSI',
        'IIIIIIIII',
      ],
      cx,
      cy - 2,
      STONE_PAL,
    );
    pm.put(cx + 5, cy + 9, STONE_SH);
    pm.put(cx + 6, cy + 9, INK_SOFT);
    pm.put(cx - 5, cy + 9, INK_SOFT);
  };
  const chapelGlyph = (cx: number, cy: number) => {
    sprite(['..I....', '.ILI...', '.ILI...', 'IRRRI..', 'IIIIIII', 'ILdLLSI', 'ILdLLSI', 'IIIIIII'], cx + 1, cy, STONE_PAL);
  };
  const ruin = (cx: number, cy: number, size: number) => {
    if (size >= 8)
      sprite(['.I.......', 'ILI..III.', 'ILSIIL.SI', 'ILSI.I.SI', 'ILSI...SI', 'ILSI.I.SI', 'IIII.IIII'], cx, cy, STONE_PAL);
    else sprite(['.I..I.', 'ILIILI', 'ILIILI', 'ILI.SI', 'IIIIII'], cx, cy, STONE_PAL);
  };

  // The open country between: grass tufts, a lone tree, a low rise.
  (() => {
    const r = rng(0x0bea);
    const shapes = [...MOUNTAINS.map((m) => m.shape), ...FORESTS.map((f) => f.shape)].map((shape) => ({ shape, box: bbox(shape) }));
    for (let gy = 12; gy < H - 12; gy += 10)
      for (let gx = 12 + (((gy / 10) | 0) % 2) * 6; gx < W - 12; gx += 12) {
        const x = Math.round(gx + (r() - 0.5) * 9);
        const y = Math.round(gy + (r() - 0.5) * 7);
        const roll = r();
        const rr = rng(((x * 73856093) ^ (y * 19349663)) >>> 0);
        if (roll < 0.3) continue;
        if (shapes.some(({ shape, box: [bx0, by0, bx1, by1] }) => x > bx0 - 5 && x < bx1 + 5 && y > by0 - 5 && y < by1 + 5 && (inPoly(shape, x, y) || distToEdge(shape, x, y) < 5)))
          continue;
        if (roll < 0.8) {
          if (!free(x - 1, y - 2, x + 6, y + 1)) continue;
          glyphs.push({
            key: y,
            draw: () => {
              const c = rr() < 0.5 ? INK_FAINT : INK_SOFT;
              pm.put(x, y, c);
              pm.put(x + 1, y - 1, c);
              pm.put(x + 2, y, c);
              if (rr() < 0.6) {
                pm.put(x + 3, y - 1, c);
                pm.put(x + 4, y, c);
              }
            },
          });
        } else if (roll < 0.85) {
          continue;
        } else if (roll < 0.9) {
          const rad = 2.6 + rr() * 0.8;
          if (!free(x - 3, y - 7, x + 3, y)) continue;
          glyphs.push({ key: y, draw: () => grove(x, y, rad) });
        } else {
          if (!free(x - 5, y - 4, x + 5, y + 1)) continue;
          glyphs.push({ key: y, draw: () => peak(x, y, 9 + Math.floor(rr() * 3), 3, 'hill', rr) });
        }
      }
  })();

  glyphs.sort((a, b) => a.key - b.key);
  for (const g of glyphs) g.draw();

  // ── Wave marks on the open sea ──
  (() => {
    const r = rng(0x9a9a);
    const inInset = (x: number, y: number) =>
      Object.values(INSETS).some((s) => x > s.x - 6 && x < s.x + s.w + 6 && y > s.y - 6 && y < s.y + s.h + 6);
    for (let gy = 14; gy < H - 12; gy += 13)
      for (let gx = 14 + (((gy / 13) | 0) & 1) * 9; gx < W - 14; gx += 19) {
        const x = Math.round(gx + (r() - 0.5) * 8);
        const y = Math.round(gy + (r() - 0.5) * 6);
        if (r() < 0.25) continue;
        let ok = true;
        for (let yy = -3; yy <= 4 && ok; yy++)
          for (let xx = -4; xx <= 7 && ok; xx++) {
            const i = (y + yy) * W + x + xx;
            if (!water[i] || dShore[i]! < 12.5 || lake[i]) ok = false;
          }
        if (!ok || inInset(x, y) || Math.hypot(x - 46, y - 250) < 28 || isCalm(x, y) || isCalm(x + 5, y)) continue;
        pm.put(x + 1, y, INK_SOFT);
        pm.put(x + 2, y, INK_SOFT);
        pm.put(x, y + 1, INK_SOFT);
        pm.put(x + 3, y + 1, INK_SOFT);
        pm.put(x + 4, y + 1, INK_FAINT);
        if (r() < 0.6) {
          pm.put(x + 4, y + 1, INK_SOFT);
          pm.put(x + 5, y, INK_SOFT);
          pm.put(x + 6, y, INK_FAINT);
        }
      }
  })();

  // ── The insets ──
  const inset = (s: { x: number; y: number; w: number; h: number }, rampId: number, lift: number) => {
    const { x, y, w, h } = s;
    // A shadow on the sea, then the paper, then the double frame.
    for (let yy = y + 2; yy <= y + h + 1; yy++)
      for (let xx = x + 2; xx <= x + w + 1; xx++) {
        if (xx < x + w && yy < y + h) continue;
        pm.put(xx, yy, ground(xx, yy, 2));
      }
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        const i = yy * W + xx;
        rampOf[i] = rampId;
        idxOf[i] = clamp(Math.floor((paper(xx, yy) * 0.75 - lift) * 7 + bayer(xx, yy)), 0, 7);
        pm.put(xx, yy, RAMPS[rampId]![idxOf[i]!]!);
      }
    const frame = (o: number, c: Color) => {
      pm.hline(x + o, x + w - 1 - o, y + o, c);
      pm.hline(x + o, x + w - 1 - o, y + h - 1 - o, c);
      pm.vline(x + o, y + o, y + h - 1 - o, c);
      pm.vline(x + w - 1 - o, y + o, y + h - 1 - o, c);
    };
    frame(0, INK);
    frame(1, PAPER_HI);
    frame(2, INK);
    for (const [cx, cy] of [[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]] as const) {
      pm.rect(cx - 1, cy - 1, 3, 3, INK);
      pm.put(cx, cy, GOLD);
    }
  };

  // Beneath Feilheim: a cut-away of the ground, the crypt's halls and the Undercroft's strata.
  (() => {
    const s = INSETS.beneath;
    inset(s, R_LAND, 0.02);
    const x0 = s.x + 3;
    const x1 = s.x + s.w - 4;
    const y0 = s.y + 3;
    const y1 = s.y + s.h - 4;
    const nS = valueNoise(0xc0c0);
    const surfY: number[] = [];
    const strata = [322, 346, UNDERCROFT.y, 368, 378];
    const seams: number[][] = strata.map(() => []);
    for (let x = 0; x <= x1 + 1; x++) {
      surfY.push(s.y + 13 + Math.round((nS(x / 9, 3) - 0.5) * 2.5));
      strata.forEach((sy, k) => seams[k]!.push(sy + Math.round((nS(x / 11, sy) - 0.5) * 4)));
    }
    const surf = (x: number) => surfY[x]!;
    const layerAt = (x: number, y: number) => {
      let k = 0;
      for (const seam of seams) if (y >= seam[x]!) k++;
      return k;
    };
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        if (y <= surf(x)) continue;
        const k = layerAt(x, y);
        rampOf[i] = R_DEEP;
        const v = 0.16 + k * 0.07 + (fbm(nS, x / 10, y / 5, 2) - 0.5) * 0.2;
        idxOf[i] = clamp(Math.floor(v * 7 + bayer(x, y)), 0, 7);
        pm.put(x, y, RAMPS[R_DEEP]![idxOf[i]!]!);
        // The strata's seams, dotted.
        if (k > 0 && layerAt(x, y - 1) < k && (x & 1) === 0) pm.put(x, y, INK_FAINT);
      }
    // The surface: a line of ground with grass on it.
    for (let x = x0; x <= x1; x++) {
      const y = surf(x);
      pm.put(x, y, INK);
      if ((x * 7) % 5 === 0) pm.put(x, y - 1, INK_SOFT);
    }
    // The Undercroft: tunnels wind through its layers.
    const u = UNDERCROFT;
    const nT = valueNoise(0xd0d0);
    const hollow = new Uint8Array((u.w + 1) * (u.h + 1));
    const ux = (x: number, y: number) => (y - u.y) * (u.w + 1) + (x - u.x);
    const placeU = (col: number, row: number) => placeOf('well', col, row)!;
    const chambers: [number, number, number, number][] = [];
    const mine = placeU(125, 61);
    const order = placeU(307, 124);
    chambers.push([mine[0], mine[1], 6, 3], [order[0], order[1], 7, 3]);
    const carve = (x: number, y: number, rad: number) => {
      for (let yy = Math.floor(y - rad); yy <= Math.ceil(y + rad); yy++)
        for (let xx = Math.floor(x - rad); xx <= Math.ceil(x + rad); xx++) {
          if (xx < u.x + 1 || xx > Math.min(u.x + u.w, x1) - 1 || yy < u.y + 1 || yy > Math.min(u.y + u.h, y1) - 1) continue;
          if ((xx - x) ** 2 + (yy - y) ** 2 > rad * rad + 0.3) continue;
          if (((xx - 104) / 38) ** 2 + ((yy - 382) / 5) ** 2 < 1) continue;
          hollow[ux(xx, yy)] = 1;
        }
    };
    // Tunnels: winding worm paths, mostly level, a few dropping a layer; one runs from the well's foot.
    {
      const r = rng(0xd0d0);
      const starts: [number, number, number][] = [[176, u.y + 3, Math.PI]];
      for (let k = 0; k < 8; k++) starts.push([u.x + 6 + r() * (u.w - 12), u.y + 4 + r() * (u.h - 8), r() < 0.5 ? 0 : Math.PI]);
      for (const [sx, sy, a0] of starts) {
        let x = sx;
        let y = sy;
        let a = a0 + (r() - 0.5) * 0.5;
        const len = 26 + r() * 34;
        for (let k = 0; k < len; k++) {
          a += (nT(k / 9 + sx, sy) - 0.5) * 0.9;
          a -= Math.sin(a) * Math.cos(a) * 0.12;
          x += Math.cos(a);
          y += Math.sin(a) * 0.6;
          if (y < u.y + 3 || y > u.y + u.h - 4) a = -a;
          carve(x, y, 1.1);
        }
      }
    }
    for (const [cx, cy, rx, ry] of chambers)
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) carve(x, y, 0.5);
    // Crumbs of hollow too small to read as a tunnel are filled in.
    for (let pass = 0; pass < 2; pass++)
      for (let y = u.y + 1; y < u.y + u.h; y++)
        for (let x = u.x + 1; x < u.x + u.w; x++) {
          const i = ux(x, y);
          if (!hollow[i]) continue;
          let n = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) n += hollow[i + dy * (u.w + 1) + dx]!;
          if (n < 3) hollow[i] = 0;
        }
    for (let y = u.y; y <= u.y + u.h; y++)
      for (let x = u.x; x <= Math.min(u.x + u.w, x1); x++) {
        if (y > y1) continue;
        const i = ux(x, y);
        if (hollow[i]) {
          pm.put(x, y, ground(x, y, 3));
          continue;
        }
        const near =
          (x > u.x && hollow[i - 1]) || (x < u.x + u.w && hollow[i + 1]) || (y > u.y && hollow[i - (u.w + 1)]) || (y < u.y + u.h && hollow[i + u.w + 1]);
        if (near) pm.put(x, y, INK_SOFT);
      }
    // A few seams of ore in the deep.
    {
      const r = rng(0x0de);
      for (let k = 0; k < 26; k++) {
        const x = Math.round(u.x + 4 + r() * (u.w - 8));
        const y = Math.round(u.y + 2 + r() * (u.h - 4));
        if (((x - 104) / 40) ** 2 + ((y - 382) / 5) ** 2 < 1 || hollow[ux(x, y)]) continue;
        pm.put(x, y, r() < 0.4 ? GOLD : STONE);
      }
    }
    // The Old Well's shaft, with its rope, from the surface down into the Undercroft.
    {
      const wx = 176;
      const top = surf(wx);
      pm.ascii(['.III.', 'ILdSI', 'I...I'], STONE_PAL, wx - 2, top - 3);
      for (let y = top + 1; y <= u.y + 2; y++) {
        pm.put(wx - 2, y, INK);
        pm.put(wx - 1, y, ground(wx, y, 3));
        pm.put(wx, y, (y & 3) === 0 ? STONE : INK_FAINT);
        pm.put(wx + 1, y, ground(wx, y, 3));
        pm.put(wx + 2, y, INK);
      }
    }
    // The Hollow Crypt: a stair down from the mausoleum, a corridor of halls, the Guardian's chamber and the ferry.
    const route = ROUTES.crypt!;
    const cxs = route[0]![1] - 4;
    const cxe = route[route.length - 1]![1] + 4;
    const halls: [number, number, number][] = [];
    for (const [col, wdt, hgt] of [[12, 9, 9], [46, 7, 7], [76, 11, 10], [122, 9, 9], [186, 10, 9], [231, 9, 9], [255, 17, 13]] as const) {
      const p = placeOf('crypt', col)!;
      halls.push([Math.round(p[0]), wdt, hgt]);
    }
    const floorY: number[] = [];
    for (let x = 0; x <= cxe + 4; x++) floorY.push(Math.round(routeY(route, x)) + 1);
    const inHall = (x: number, y: number) => {
      const fy = floorY[x]!;
      for (const [hx, hw, hh] of halls) {
        const dx = Math.abs(x - hx);
        if (dx > hw / 2) continue;
        const arch = hh - Math.round(((dx / (hw / 2)) ** 2) * 3);
        if (y <= fy && y > fy - arch) return true;
      }
      return x >= cxs && x <= cxe && y <= fy && y > fy - 5;
    };
    for (let y = 318; y <= 348; y++)
      for (let x = cxs - 2; x <= cxe + 2; x++) {
        if (inHall(x, y)) pm.put(x, y, ground(x, y, 3 + (bayer(x, y) < 0.3 ? 1 : 0)));
        else if (inHall(x - 1, y) || inHall(x + 1, y) || inHall(x, y - 1) || inHall(x, y + 1)) pm.put(x, y, INK);
      }
    // Pillars in the halls, a moon window over the cloister, braziers at the shrines, the Guardian's seat.
    for (const [hx, hw] of halls) {
      const fy = Math.round(routeY(route, hx)) + 1;
      if (hw >= 9) {
        pm.vline(hx - Math.floor(hw / 2) + 2, fy - 5, fy, STONE_SH);
        pm.vline(hx + Math.floor(hw / 2) - 2, fy - 5, fy, STONE_SH);
      }
      pm.put(hx, fy - 1, EMBER);
      pm.put(hx, fy - 2, GOLD);
    }
    {
      const p = placeOf('crypt', 76)!;
      const fy = Math.round(routeY(route, p[0])) + 1;
      pm.disc(Math.round(p[0]), fy - 7, 1.2, PAPER_HI);
    }
    // The stair from the mausoleum down to the crypt's door.
    {
      const sx = route[0]![1] - 6;
      const top = surf(sx);
      sprite(['..I..', '.ILI.', 'IIIII', 'ILdSI'], sx, top - 2, STONE_PAL);
      const fy = Math.round(routeY(route, cxs)) + 1;
      for (let y = top + 1; y <= fy - 4; y++) {
        pm.put(sx - 3, y, INK);
        pm.put(sx + 3, y, INK);
        for (let x = sx - 2; x <= sx + 2; x++) pm.put(x, y, ground(x, y, 3));
        if ((y - top) % 3 === 0) pm.hline(sx - 2 + ((y - top) % 6 === 0 ? 0 : 1), sx + 2, y, STONE);
      }
    }
    // The bell ferry's portal at the crypt's end.
    {
      const ex = route[route.length - 1]![1];
      const fy = Math.round(routeY(route, ex)) + 1;
      for (let a = 0; a < Math.PI * 2; a += 0.15) pm.put(Math.round(ex + 3 + Math.cos(a) * 2.5), Math.round(fy - 3 + Math.sin(a) * 3.5), GOLD);
      pm.put(ex + 3, fy - 3, PAPER_HI);
    }
  })();

  /** Aurelheim's palace: a golden hall, a domed keep and two towers, each with a banner. */
  const palace = (cx: number, by: number) => {
    const ROOF_A = hex('#d98e32');
    const ROOF_B = hex('#a9621e');
    const BANNER = hex('#b8442a');
    const box = (bx0: number, by0: number, bx1: number, by1: number, split: number) => {
      for (let y = by0; y <= by1; y++)
        for (let x = bx0; x <= bx1; x++) {
          const edge = x === bx0 || x === bx1 || y === by0 || y === by1;
          pm.put(x, y, edge ? INK_WARM : x <= split ? GOLD_HI : GOLD);
        }
    };
    const roof = (rx: number, base: number, half: number, h: number) => {
      for (let i = 0; i <= h; i++) {
        const y = base - i;
        const hw = Math.round(half * (1 - i / h));
        for (let x = rx - hw; x <= rx + hw; x++) pm.put(x, y, x === rx - hw || x === rx + hw ? INK_WARM : x < rx ? ROOF_A : ROOF_B);
      }
      pm.put(rx, base - h - 1, INK_WARM);
    };
    const banner = (x: number, y: number) => {
      pm.vline(x, y - 3, y, INK_WARM);
      pm.put(x + 1, y - 3, BANNER);
      pm.put(x + 2, y - 3, BANNER);
      pm.put(x + 1, y - 2, BANNER);
    };
    // Towers either side.
    for (const tx of [cx - 9, cx + 9]) {
      box(tx - 2, by - 12, tx + 2, by, tx);
      pm.put(tx, by - 9, INK_SOFT);
      pm.put(tx, by - 5, INK_SOFT);
      roof(tx, by - 13, 3, 5);
      banner(tx, by - 19);
    }
    // The hall, crenellated, with a row of windows and the great door.
    box(cx - 7, by - 8, cx + 7, by, cx + 2);
    for (let x = cx - 7; x <= cx + 7; x += 2) pm.put(x, by - 9, INK_WARM);
    for (let x = cx - 5; x <= cx + 5; x += 3) if (Math.abs(x - cx) > 1) pm.put(x, by - 5, INK_SOFT);
    pm.rect(cx - 1, by - 3, 3, 3, INK_SOFT);
    pm.put(cx, by - 4, INK_SOFT);
    // The keep with its golden dome.
    box(cx - 3, by - 15, cx + 3, by - 8, cx);
    pm.put(cx, by - 12, INK_SOFT);
    for (let y = -4; y <= 0; y++)
      for (let x = -4; x <= 4; x++) {
        const d = Math.hypot(x, y * 1.25);
        if (d > 4.2) continue;
        pm.put(cx + x, by - 16 + y, d > 3.3 ? INK_WARM : x - y < 1 ? GOLD_HI : GOLD_SH);
      }
    pm.vline(cx, by - 23, by - 21, INK_WARM);
    pm.put(cx, by - 24, GOLD);
    banner(cx, by - 24);
    pm.hline(cx - 12, cx + 12, by + 1, INK_WARM);
  };

  // Aurelheim: a golden memory of the sunlit kingdom, its road rising east to the palace.
  (() => {
    const s = INSETS.aurelheim;
    inset(s, R_GOLD, 0.06);
    const x0 = s.x + 3;
    const x1 = s.x + s.w - 4;
    const y0 = s.y + 3;
    const y1 = s.y + s.h - 4;
    const route = ROUTES.aurelheim!;
    const pts: Pt[] = route.map(([, x, y]) => [x, y] as const);
    const path = curve(pts, 0.35);
    const pal: Record<string, Color> = { I: INK_WARM, L: GOLD_HI, S: GOLD, s: GOLD_SH, d: INK_SOFT, R: GOLD, r: GOLD_SH, g: GOLD, w: FLOWER, e: EMBER };
    const roadAt = (x: number) => routeY(route, x);
    const calmA = (x: number, y: number) => ((x - 80) / 26) ** 2 + ((y - 90) / 5) ** 2 < 1 || isCalm(x, y);
    // Soft hills behind the palace and along the north.
    {
      const r = rng(0xa0a0);
      const hills: [number, number, number][] = [];
      for (let k = 0; k < 9; k++) hills.push([Math.round(96 + r() * 46), Math.round(22 + r() * 12), Math.round(10 + r() * 8)]);
      for (let k = 0; k < 5; k++) hills.push([Math.round(40 + r() * 50), Math.round(30 + r() * 14), Math.round(10 + r() * 8)]);
      hills.sort((a, b) => a[1] - b[1]);
      for (const [hx, hy, hw] of hills) {
        if (hy > roadAt(hx) - 7) continue;
        peak(hx, hy, hw, 3 + Math.round(hw / 6), 'hill', rng(hx * 31 + hy));
      }
    }
    // A stream from the north, under a bridge at the Sunlit Crossing.
    const bridge = placeOf('aurelheim', 8)!;
    const stream = curve([[14, 14], [17, 34], [20, 56], [bridge[0], bridge[1]], [28, 88], [30, 94]], 0.4);
    for (const p of stream) {
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      if (y < y0 || y > y1) continue;
      const wide = p.t > 0.3;
      pm.put(x - 1, y, INK_WARM);
      pm.put(x, y, wide ? WATER : INK_WARM);
      if (wide) pm.put(x + 1, y, INK_WARM);
    }
    // Fields of ripe grain north of the road.
    for (const [fx, fy, fw, fh] of [[34, 50, 13, 7], [50, 47, 11, 8], [38, 59, 16, 6], [58, 57, 9, 5]] as const) {
      for (let y = fy; y < fy + fh; y++)
        for (let x = fx + Math.floor((y - fy) / 2); x < fx + fw + Math.floor((y - fy) / 2); x++) {
          if (y - roadAt(x) > -4) continue;
          pm.put(x, y, (y - fy) % 2 === 0 ? GOLD_SH : GOLD_HI);
        }
    }
    // Meadow flowers and grass along the road.
    {
      const r = rng(0xf10f);
      for (let k = 0; k < 520; k++) {
        const x = Math.round(x0 + 2 + r() * (x1 - x0 - 4));
        const y = Math.round(y0 + 2 + r() * (y1 - y0 - 4));
        const d = Math.abs(y - roadAt(x));
        const pick = r();
        if (d < 3 || d > 30 || calmA(x, y) || y < roadAt(x) - 14 || (x < 70 && y < 66 && y < roadAt(x))) continue;
        if (pick < 0.45) {
          pm.put(x, y, r() < 0.5 ? FLOWER : GOLD_HI);
          pm.put(x, y + 1, GOLD_SH);
        } else {
          pm.put(x, y, GOLD_SH);
          pm.put(x + 1, y - 1, GOLD_SH);
        }
      }
    }
    // Golden woods to the south-west and south-east, and a few trees by the hills.
    {
      const r = rng(0x7ee5);
      const trees: [number, number, number][] = [];
      const woods: readonly [number, number, number, number, number][] = [
        [34, 88, 20, 6, 16],
        [126, 76, 20, 14, 34],
        [100, 84, 8, 4, 6],
        [62, 40, 10, 5, 6],
      ];
      for (const [wx, wy, rx, ry, n] of woods)
        for (let k = 0; k < n * 3; k++) {
          const a = r() * Math.PI * 2;
          const d = Math.sqrt(r());
          const x = Math.round(wx + Math.cos(a) * rx * d);
          const y = Math.round(wy + Math.sin(a) * ry * d);
          if (y > y1 || y - 7 < y0 || x < x0 + 3 || x > x1 - 3) continue;
          if (Math.abs(y - roadAt(x)) < 6 || calmA(x, y) || calmA(x, y - 5) || Math.abs(x - bridge[0] - 2) < 5) continue;
          if (trees.some(([tx, ty]) => Math.abs(tx - x) < 4 && Math.abs(ty - y) < 3)) continue;
          trees.push([x, y, 2.4 + r() * 1.1]);
        }
      trees.sort((a, b) => a[1] - b[1]);
      for (const [x, y, rad] of trees) grove(x, y, rad, [GOLD_HI, GOLD, GOLD_SH], INK_WARM);
    }
    // The road itself, two pixels wide, and the bridge.
    for (const p of path) {
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      pm.put(x, y, GOLD_SH);
      pm.put(x, y + 1, INK_WARM);
      pm.put(x, y - 1, (x & 1) === 0 ? GOLD_HI : GOLD);
    }
    sprite(['IIIIIII', 'LLLLLLL', 'IsIIIsI'], bridge[0], bridge[1], pal);
    // The silent town astride the road.
    {
      const t = placeOf('aurelheim', 179)!;
      const r = rng(0x70c0);
      const houses: [number, number][] = [];
      for (let k = 0; k < 11; k++) {
        const hx = Math.round(t[0] - 11 + r() * 22);
        const ry = roadAt(hx);
        const side = r() < 0.5 ? -1 : 1;
        const hy = Math.round(ry + (side < 0 ? -2 - r() * 4 : 7 + r() * 4));
        if (houses.some(([x, y]) => Math.abs(x - hx) < 5 && Math.abs(y - hy) < 4)) continue;
        houses.push([hx, hy]);
      }
      houses.sort((a, b) => a[1] - b[1]);
      for (const [hx, hy] of houses) pm.ascii(['..I..', '.IRI.', 'IRRrI', 'IIIII', 'ILdSI', 'IIIII'], pal, hx - 2, hy - 5);
    }
    // The palace garden: beds of round bushes and a fountain below the last climb.
    {
      const end = route[route.length - 1]!;
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 6; k++) {
          const bx = 100 + k * 4 + (row & 1) * 2;
          const byy = Math.round(roadAt(bx)) + 6 + row * 3;
          if (k === 3 && row === 1) continue;
          pm.ascii(['.I.', 'ISI', '.I.'], { I: INK_WARM, S: (k + row) % 2 ? GOLD_SH : GOLD }, bx - 1, byy - 1);
        }
      const fx = 112;
      const fy = Math.round(roadAt(fx)) + 9;
      pm.disc(fx, fy, 2.3, INK_WARM);
      pm.disc(fx, fy, 1.3, WATER);
      pm.put(fx, fy - 1, FLOWER);
      palace(end[1] - 2, end[2] + 4);
    }
  })();

  // ── The compass rose ──
  (() => {
    const cx = 46;
    const cy = 250;
    for (let a = 0; a < Math.PI * 2; a += 0.04) {
      pm.put(Math.round(cx + Math.cos(a) * 10.5), Math.round(cy + Math.sin(a) * 10.5), INK_SOFT);
      if (Math.round(a / 0.04) % 4 === 0) pm.put(Math.round(cx + Math.cos(a) * 13), Math.round(cy + Math.sin(a) * 13), INK_SOFT);
    }
    const tri = (a: Pt, b: Pt, c: Pt, col: Color) => {
      const [x0, y0, x1, y1] = bbox([a, b, c]);
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++)
        for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
          const w0 = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area;
          const w1 = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area;
          if (w0 >= -0.02 && w1 >= -0.02 && 1 - w0 - w1 >= -0.02) pm.put(x, y, col);
        }
    };
    const point = (k: number) => {
      const th = (k * Math.PI) / 4 - Math.PI / 2;
      const R = k % 2 ? 9 : k === 0 ? 20 : 17;
      const bw = k % 2 ? 2.2 : 3.4;
      const tip: Pt = [cx + Math.cos(th) * R, cy + Math.sin(th) * R];
      const s1: Pt = [cx + Math.cos(th - Math.PI / 2) * bw, cy + Math.sin(th - Math.PI / 2) * bw];
      const s2: Pt = [cx + Math.cos(th + Math.PI / 2) * bw, cy + Math.sin(th + Math.PI / 2) * bw];
      const c0: Pt = [cx, cy];
      tri(c0, tip, s1, k % 2 ? INK_SOFT : INK);
      tri(c0, tip, s2, k % 2 ? STONE : PAPER_HI);
      pm.line(tip[0], tip[1], s1[0], s1[1], INK);
      pm.line(tip[0], tip[1], s2[0], s2[1], INK);
    };
    for (const k of [1, 3, 5, 7]) point(k);
    for (const k of [2, 4, 6, 0]) point(k);
    pm.disc(cx, cy, 1.6, INK);
    pm.put(cx, cy, GOLD);
    // A fleur over the north point.
    pm.put(cx, cy - 23, INK);
    pm.put(cx - 1, cy - 22, INK);
    pm.put(cx + 1, cy - 22, INK);
    pm.put(cx, cy - 22, GOLD);
  })();

  // ── Fold creases ──
  for (const fx of [213, 427])
    for (let y = 8; y < H - 8; y++) {
      pm.set(fx, y, hex('#3a2a18', 30));
      pm.set(fx + 1, y, hex('#fff6dc', 46));
    }
  for (const fy of [133, 266])
    for (let x = 8; x < W - 8; x++) {
      pm.set(x, fy, hex('#3a2a18', 30));
      pm.set(x, fy + 1, hex('#fff6dc', 46));
    }

  // ── The border: a meander band between ink rules ──
  (() => {
    const band = ['.#####', '.#...#', '.#.#.#', '...#.#', '####.#'];
    const bandPaper = RAMPS[R_LAND]![3]!;
    const along = (i: number, j: number, flip: boolean): Color => {
      // i runs along the edge, j across it (0 outer .. 7 inner).
      if (j === 0) return INK;
      if (j === 7) return INK;
      if (j === 6) return mix(bandPaper, INK, 0.15);
      const row = flip ? 4 - (j - 1) : j - 1;
      const ch = band[row]![((i % 6) + 6) % 6]!;
      return ch === '#' ? INK : bandPaper;
    };
    for (let x = 0; x < W; x++)
      for (let j = 0; j < 8; j++) {
        pm.put(x, j, along(x, j, false));
        pm.put(x, H - 1 - j, along(x, j, true));
      }
    for (let y = 8; y < H - 8; y++)
      for (let j = 0; j < 8; j++) {
        pm.put(j, y, along(y, j, false));
        pm.put(W - 1 - j, y, along(y, j, true));
      }
    // Corner blocks with a gilded knot.
    for (const [cx, cy] of [[0, 0], [W - 8, 0], [0, H - 8], [W - 8, H - 8]] as const) {
      pm.rect(cx, cy, 8, 8, INK);
      pm.rect(cx + 1, cy + 1, 6, 6, bandPaper);
      pm.rect(cx + 2, cy + 2, 4, 4, INK);
      pm.put(cx + 3, cy + 3, GOLD);
      pm.put(cx + 4, cy + 4, GOLD);
      pm.put(cx + 3, cy + 4, GOLD_SH);
      pm.put(cx + 4, cy + 3, GOLD_SH);
    }
  })();

  return pm;
}
