/**
 * The East Road's backdrop (T-099, D-077): the Wildlands' distance, painted from scratch in code and never repeating.
 *
 * Four parallax layers (far range, hills, landmarks, near silhouettes) are drawn over the star sky. Each layer is cut
 * into fixed-width tiles; a tile's pixels are a pure function of its layer and index (and the land's biomes), built
 * from deterministic hashes of the layer's own world coordinate, so walking far always shows new shapes and the same
 * place always looks the same. Every biome has its own palette and set pieces, and where two biomes meet the layers
 * dissolve into each other. A few landmarks stand at fixed places (the town's lights behind you, Frostfell's
 * high peak, the Moor's great circle and lantern, the Great Skull, the volcano, the Thorn Mother) and the Hollow
 * Crown's citadel grows nearer as one walks its ruins.
 *
 * The generator (masks, palettes, shading into RGBA bytes) is pure and runs in Node; only `drawRoadBackdrop` touches
 * the DOM, caching painted tiles in canvases (an LRU of `CACHE_MAX`), building at most a few per frame.
 */

import { BACK, HOLLOW, LAMP, paintScene, sceneAt } from './road-scenes.ts';

export const TILE_W = 256;
export const TILE_H = 216;
/** The ground line's row inside a layer tile: it sits on the caller's `groundY`. */
export const BASE_Y = 176;
/** Parallax factors of the four layers, far to near. */
export const LAYERS: readonly number[] = [0.08, 0.16, 0.28, 0.42];
export const CACHE_MAX = 48;
/** Columns over which two biomes cross-fade (in the land's own columns, projected per layer). */
const BLEND_COLS = 36;
// New lands go at the end: a letter's place seeds its shapes.
const BIOMES = 'rfsmbcthdgnae';

// Materials of a layer mask.
const M_BASE = 1;
const M_DARK = 2;
const M_LIGHT = 3;
const M_GLOW = 4;
const M_ACC = 5;
const M_HALO = 6;
const M_AUR = 7;
const M_CLOUD = 8;
const M_SUNLIT = 9;
const M_LEAF = 10;
const M_CRAG = 11;
const M_CLIFF = 12;
const M_MASONRY = 13;
/** Two more lights, for glass: cold and warm. */
const M_COLD = 14;
const M_WARM = 15;
/** Blossom in its own shade. */
const M_PETAL = 16;
/** Flower in the mass, four tones from shade to light. */
const M_BLOOM = 40;
/** Bone and pale stone turned from the light. */
const M_SHADE = 17;

// ---------------------------------------------------------------------------------------------------------------
// Hashing and noise

function h2(a: number, b: number): number {
  let x = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x9e3779b9, 0x165667b1);
  x ^= x >>> 15;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function rngOf(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise1(x: number, seed: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  const a = h2(i, seed);
  return a + (h2(i + 1, seed) - a) * s;
}

/** 1D fractal noise in [0, 1). */
export function fbm1(x: number, seed: number, oct = 3): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  for (let k = 0; k < oct; k++) {
    sum += noise1(x, seed + k * 101) * amp;
    norm += amp;
    amp *= 0.5;
    x *= 2.03;
  }
  return sum / norm;
}

/** Ridged noise in [0, 1]: sharp crests, for mountains. */
function ridged(x: number, seed: number): number {
  const n = fbm1(x, seed, 4);
  return 1 - Math.abs(2 * n - 1);
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in (0, 1). */
export function bayer(x: number, y: number): number {
  return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}

function mix(a: number, b: number, t: number): number {
  const r = (a >> 16) & 255, g = (a >> 8) & 255, c = a & 255;
  return (Math.round(r + (((b >> 16) & 255) - r) * t) << 16) | (Math.round(g + (((b >> 8) & 255) - g) * t) << 8) | Math.round(c + ((b & 255) - c) * t);
}

// ---------------------------------------------------------------------------------------------------------------
// Palettes

interface BiomeColors {
  /** Silhouette base, far to near (atmosphere makes the far ones lighter against the night). */
  layers: [number, number, number, number];
  rim: number;
  fog: number;
  haze: number;
  light: number;
  acc: number;
  glow: number;
  /** Fog band height and strength near the ground line, and the far layer's horizon haze. */
  fogH: number;
  fogK: number;
  hazeH: number;
  hazeK: number;
}

const COLORS: Record<string, BiomeColors> = {
  // The Feilheim Reach: plum hills, red leaves, grey graves, the town's warm lights behind.
  r: { layers: [0x694060, 0x392643, 0x23172b, 0x120d1d], rim: 0xffad82, fog: 0xab5060, haze: 0xaf5367, light: 0x926175, acc: 0x98253b, glow: 0xffb050, fogH: 28, fogK: 0.5, hazeH: 50, hazeK: 0.45 },
  // The Ashwood: grey dead forest under a colourless night.
  f: { layers: [0x29292f, 0x1f2024, 0x17171b, 0x0e0e11], rim: 0x777986, fog: 0x393a42, haze: 0x2a2b33, light: 0x7c7c84, acc: 0x403c3c, glow: 0xd08040, fogH: 30, fogK: 0.55, hazeH: 44, hazeK: 0.4 },
  // Frostfell: blue peaks, snow, pines, a pale aurora.
  s: { layers: [0x2e3a54, 0x233149, 0x1a263b, 0x111a2b], rim: 0xa8c0e4, fog: 0x42557a, haze: 0x2a4658, light: 0xdce8f6, acc: 0x1d3a36, glow: 0x9fe8c8, fogH: 26, fogK: 0.45, hazeH: 56, hazeK: 0.4 },
  // The Barrow Moor: green-grey moor drowned in mist, pale stones, one lantern.
  m: { layers: [0x24322f, 0x1c2826, 0x151e1d, 0x0d1413], rim: 0x72948a, fog: 0x667c76, haze: 0x2a3a3c, light: 0x7a807a, acc: 0x3c3224, glow: 0xffd070, fogH: 54, fogK: 0.85, hazeH: 64, hazeK: 0.5 },
  // The Bonefields: dun dunes and the bleached bones of dead giants.
  b: { layers: [0x302b28, 0x272320, 0x1d1a17, 0x13110f], rim: 0x948a76, fog: 0x443d34, haze: 0x342c26, light: 0xcfc4a8, acc: 0x8a806c, glow: 0x7fd8c4, fogH: 30, fogK: 0.5, hazeH: 50, hazeK: 0.4 },
  // The Cinder Wastes: black rock, ash, lava and a red sky.
  c: { layers: [0x26161a, 0x1d1012, 0x160b0d, 0x0e0708], rim: 0xb0482e, fog: 0x521c14, haze: 0x6a1c10, light: 0x3e3638, acc: 0x2c2426, glow: 0xff7a2a, fogH: 36, fogK: 0.6, hazeH: 140, hazeK: 0.6 },
  // The Thornwood: purple-black briars.
  t: { layers: [0x281d36, 0x1e152c, 0x160e21, 0x0d0815], rim: 0x8462aa, fog: 0x36284e, haze: 0x2c1c44, light: 0x5e4878, acc: 0x401634, glow: 0xd27aff, fogH: 34, fogK: 0.55, hazeH: 56, hazeK: 0.45 },
  // The Hollow Crown: grey-violet stone of a dead city.
  h: { layers: [0x282836, 0x1f1f2c, 0x181821, 0x0f0f17], rim: 0x9290aa, fog: 0x36364c, haze: 0x302a3c, light: 0x605e70, acc: 0x26242f, glow: 0xffc060, fogH: 30, fogK: 0.5, hazeH: 56, hazeK: 0.45 },
  // The Sunken Shore: black water, drowned steeples, green light from under.
  d: { layers: [0x1d4048, 0x163038, 0x0f2128, 0x081318], rim: 0x86e0d0, fog: 0x2f7072, haze: 0x2b6a6c, light: 0x4f8a84, acc: 0x1f5148, glow: 0x7cf5dc, fogH: 34, fogK: 0.6, hazeH: 70, hazeK: 0.5 },
  // The Gallowmarch: rust and dried blood under a red moon.
  g: { layers: [0x4a2028, 0x34161d, 0x220e14, 0x12070b], rim: 0xe07a50, fog: 0x7a2e28, haze: 0x9a3a2a, light: 0x8a5a4a, acc: 0x5e1a1c, glow: 0xff9a50, fogH: 34, fogK: 0.55, hazeH: 90, hazeK: 0.55 },
  // The Glass Nave: violet stone, and windows lit from no side at all.
  n: { layers: [0x3a2c5c, 0x2a1f46, 0x1c1431, 0x0f0a1d], rim: 0xb49ae0, fog: 0x54408a, haze: 0x6a4a94, light: 0x8274a8, acc: 0x6a2a6e, glow: 0xf0a0ff, fogH: 30, fogK: 0.5, hazeH: 70, hazeK: 0.5 },
  // The Pale Orchard: blossom, bone-white, over ground the colour of wine.
  a: { layers: [0x6e4058, 0x4c2a40, 0x301a2b, 0x190d18], rim: 0xffc0c4, fog: 0xa8607a, haze: 0xc07088, light: 0xd8b8b4, acc: 0xe8a0ac, glow: 0xff5a74, fogH: 36, fogK: 0.55, hazeH: 72, hazeK: 0.5 },
  // The Last Dark: nothing but edges.
  e: { layers: [0x1f1420, 0x160d18, 0x0e0810, 0x070408], rim: 0xc8622e, fog: 0x3c1a1e, haze: 0x4a1c1c, light: 0x4a3644, acc: 0x2a1218, glow: 0xffb650, fogH: 26, fogK: 0.5, hazeH: 60, hazeK: 0.5 },
};

export interface LayerPalette {
  base: number;
  rim: number;
  dark: number;
  light: number;
  lightRim: number;
  acc: number;
  accDark: number;
  glow: number;
  halo: number;
  fog: number;
  haze: number;
  aur: number;
  mist: number;
}

const palCache = new Map<string, LayerPalette>();
function palOf(b: string, layer: number): LayerPalette {
  const k = b + layer;
  let p = palCache.get(k);
  if (!p) palCache.set(k, (p = paletteFor(b, layer)));
  return p;
}

function biomeKey(b: string): string {
  return BIOMES.includes(b) && b.length === 1 ? b : 'r';
}

/** A biome's colours on one layer (0 far to 3 near). Unknown biomes fall back to the Reach. */
export function paletteFor(biome: string, layer: number): LayerPalette {
  const c = COLORS[biomeKey(biome)];
  const L = Math.max(0, Math.min(3, layer));
  const base = c.layers[L];
  const light = mix(c.light, base, [0.5, 0.4, 0.36, 0.5][L]);
  return {
    base,
    rim: mix(base, c.rim, [0.42, 0.36, 0.3, 0.24][L]),
    dark: mix(base, 0x000000, 0.4),
    light,
    lightRim: mix(light, 0xffffff, 0.22),
    acc: mix(c.acc, base, [0.5, 0.34, 0.26, 0.3][L]),
    accDark: mix(mix(c.acc, base, [0.5, 0.34, 0.26, 0.3][L]), base, 0.5),
    glow: c.glow,
    halo: mix(c.glow, base, 0.62),
    fog: mix(base, c.fog, 0.55),
    haze: c.haze,
    aur: mix(c.glow, c.haze, 0.45),
    mist: mix(mix(base, c.fog, 0.55), 0x9fb4ae, 0.3),
  };
}

/** A light colour wash render.ts may lay over the scene in a biome, or null for none. */
export function backdropTint(biome: string): string | null {
  switch (biome) {
    case 'f': return 'rgba(120, 122, 132, 0.06)';
    case 's': return 'rgba(150, 172, 214, 0.10)';
    case 'm': return 'rgba(120, 150, 140, 0.08)';
    case 'b': return 'rgba(200, 186, 150, 0.05)';
    case 'c': return 'rgba(220, 70, 30, 0.09)';
    case 't': return 'rgba(120, 60, 160, 0.08)';
    case 'h': return 'rgba(160, 150, 120, 0.05)';
    case 'd': return 'rgba(50, 160, 160, 0.08)';
    case 'g': return 'rgba(200, 60, 30, 0.08)';
    case 'n': return 'rgba(150, 90, 220, 0.07)';
    case 'a': return 'rgba(255, 150, 170, 0.06)';
    case 'e': return 'rgba(60, 10, 20, 0.12)';
    default: return null;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Projection between a layer's coordinate and the land's columns

/** The land's column at the screen centre when layer pixel `lx` (layer `f`) is at the screen centre. */
export function colForLayerX(lx: number, f: number, viewW: number, tile: number): number {
  return ((lx - viewW / 2) / f + viewW / 2) / tile;
}

/** The layer pixel that sits at the screen centre when column `col`'s middle is there. */
export function layerXForCol(col: number, f: number, viewW: number, tile: number): number {
  return f * (col * tile + tile / 2 - viewW / 2) + viewW / 2;
}

export interface BiomeMix {
  a: string;
  b: string;
  /** Weight of `b`, 0 to 1. */
  t: number;
}

/** The biome at a (fractional) column, with its neighbour and a weight where two meet. */
export function biomeMix(col: number, biomeAt: (col: number) => string): BiomeMix {
  const W = BLEND_COLS / 2;
  const lo = Math.floor(col - W);
  const hi = Math.floor(col + W);
  const a = biomeKey(biomeAt(lo));
  const b = biomeKey(biomeAt(hi));
  if (a === b) return { a, b, t: 0 };
  // The first column (lo, hi] whose biome is not `a`.
  let l = lo;
  let h = hi;
  while (h - l > 1) {
    const m = (l + h) >> 1;
    if (biomeKey(biomeAt(m)) === a) l = m;
    else h = m;
  }
  const t = Math.max(0, Math.min(1, (col - h) / BLEND_COLS + 0.5));
  return { a, b, t };
}

/** Soft noise over a plane, 0 to 1. */
function grain2(x: number, y: number, round = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), N = round && X + 1 === round ? 0 : X + 1;
  const p = h2(X, Y + 500), q = h2(N, Y + 500), m = h2(X, Y + 501), n = h2(N, Y + 501);
  return (p + (q - p) * a) * (1 - b) + (m + (n - m) * a) * b;
}

// ---------------------------------------------------------------------------------------------------------------
// Masks

const MW = TILE_W + 2;

/** A material mask for one tile, with one column of margin either side for the rim light. */
class Mask {
  m: Uint8Array;
  x0: number;
  constructor(x0: number, w = MW, h = TILE_H) {
    this.m = new Uint8Array(w * h);
    this.x0 = x0;
    this.w = w;
    this.h = h;
  }
  w: number;
  h: number;
  set(x: number, y: number, v: number): void {
    const tx = Math.round(x) - this.x0;
    const ty = Math.round(y);
    if (tx < 0 || tx >= this.w || ty < 0 || ty >= this.h) return;
    this.m[ty * this.w + tx] = v;
  }
  get(x: number, y: number): number {
    const tx = Math.round(x) - this.x0;
    const ty = Math.round(y);
    if (tx < 0 || tx >= this.w || ty < 0 || ty >= this.h) return 0;
    return this.m[ty * this.w + tx];
  }
  span(x: number, y0: number, y1: number, v: number): void {
    const tx = Math.round(x) - this.x0;
    if (tx < 0 || tx >= this.w) return;
    const a = Math.max(0, Math.round(Math.min(y0, y1)));
    const b = Math.min(this.h - 1, Math.round(Math.max(y0, y1)));
    for (let y = a; y <= b; y++) this.m[y * this.w + tx] = v;
  }
  rect(x: number, y: number, w: number, h: number, v: number): void {
    const xa = Math.round(x);
    for (let i = 0; i < Math.round(w); i++) this.span(xa + i, y, y + h - 1, v);
  }
  /** A filled ellipse; `top` keeps only its upper half (mounds). */
  ell(cx: number, cy: number, rx: number, ry: number, v: number, top = false): void {
    for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
      const k = 1 - (dx * dx) / (rx * rx);
      if (k < 0) continue;
      const dy = Math.round(Math.sqrt(k) * ry);
      this.span(cx + dx, cy - dy, top ? cy : cy + dy, v);
    }
  }
  /** A triangle with a horizontal base from xa to xb at yb and its apex at (ax, ay). */
  tri(xa: number, xb: number, yb: number, ax: number, ay: number, v: number): void {
    for (let x = Math.round(xa); x <= Math.round(xb); x++) {
      let y: number;
      if (x <= ax) y = ax === xa ? ay : yb + ((ay - yb) * (x - xa)) / (ax - xa);
      else y = ax === xb ? ay : yb + ((ay - yb) * (xb - x)) / (xb - ax);
      this.span(x, y, yb, v);
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, r: number, v: number): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const w = Math.max(1, Math.round(r));
    const o = Math.floor((w - 1) / 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n) - o;
      const y = Math.round(y0 + ((y1 - y0) * i) / n) - o;
      this.rect(x, y, w, w, v);
    }
  }
  /** A quadratic curve. */
  curve(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, r0: number, r1: number, v: number): void {
    const n = Math.max(4, Math.ceil((Math.abs(x1 - x0) + Math.abs(y1 - y0)) * 0.9));
    let px = x0;
    let py = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
      const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
      this.line(px, py, x, y, r0 + (r1 - r0) * t, v);
      px = x;
      py = y;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Height lines

/** Height of a layer's land above the ground line at layer pixel x, per biome. */
export function heightAt(biome: string, layer: number, x: number): number {
  const b = biomeKey(biome);
  const s = 1000 + layer * 7919 + BIOMES.indexOf(b) * 131;
  switch (layer) {
    case 0:
      switch (b) {
        case 's': return 44 + 86 * ridged(x / 74, s);
        case 'c': return 26 + 62 * ridged(x / 60, s);
        case 'm': return 14 + 44 * fbm1(x / 120, s);
        case 'b': return 14 + 28 * fbm1(x / 140, s);
        case 'f': return 30 + 44 * fbm1(x / 100, s);
        case 't': return 28 + 50 * ridged(x / 90, s);
        case 'h': return 12 + 10 * fbm1(x / 120, s);
        case 'd': return 5 + 5 * fbm1(x / 150, s);
        case 'g': return 20 + 40 * fbm1(x / 90, s);
        case 'n': return 14 + 12 * fbm1(x / 130, s);
        case 'a': return 22 + 46 * fbm1(x / 100, s);
        case 'e': return 18 + 74 * ridged(x / 46, s) ** 2;
        default: return 26 + 50 * fbm1(x / 110, s);
      }
    case 1:
      switch (b) {
        case 's': return 16 + 34 * fbm1(x / 64, s);
        case 'm': return 8 + 12 * fbm1(x / 90, s);
        case 'b': return 10 + 18 * fbm1(x / 80, s);
        case 'c': return 10 + 22 * fbm1(x / 50, s);
        case 'f': return 26 + 12 * fbm1(x / 40, s);
        case 't': return 22 + 16 * fbm1(x / 36, s);
        case 'h': return 8 + 6 * fbm1(x / 60, s);
        case 'd': return 3 + 4 * fbm1(x / 110, s);
        case 'g': return 12 + 20 * fbm1(x / 56, s);
        case 'n': return 8 + 5 * fbm1(x / 80, s);
        case 'a': return 12 + 24 * fbm1(x / 66, s);
        case 'e': return 8 + 30 * ridged(x / 34, s) ** 2;
        default: return 14 + 24 * fbm1(x / 60, s);
      }
    case 2:
      return (b === 's' ? 8 : 4) + 8 * fbm1(x / 50, s);
    default:
      return 2 + 6 * fbm1(x / 40, s);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Set pieces

interface Ctx {
  mk: Mask;
  layer: number;
  biome: string;
  lx0: number;
  lx1: number;
  /** Ground line (screen row inside the tile) at layer pixel x. */
  gy: (x: number) => number;
}

/** Calls fn for every hashed cell whose feature might reach [lx0, lx1]. */
function cells(c: Ctx, cw: number, maxW: number, seed: number, fn: (x: number, r: () => number, cell: number) => void): void {
  for (let k = Math.floor((c.lx0 - maxW) / cw); k <= Math.floor((c.lx1 + maxW) / cw); k++) {
    const r = rngOf(Math.floor(h2(k, seed) * 4294967296));
    fn(k * cw + Math.floor(r() * cw * 0.8), r, k);
  }
}

function deadTree(mk: Mask, x: number, gy: number, h: number, r: () => number, w: number, leaves: number): void {
  mk.line(x, gy, x + (r() - 0.5) * 4, gy - h, w, M_BASE);
  const n = 3 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const y = gy - h * (0.4 + 0.6 * r());
    const d = r() < 0.5 ? -1 : 1;
    const len = h * (0.2 + 0.3 * r());
    const ex = x + d * len;
    const ey = y - len * (0.4 + r() * 0.6);
    mk.curve(x, y, x + d * len * 0.5, y - len * 0.1, ex, ey, Math.max(1, w - 1), 1, M_BASE);
    if (leaves && r() < leaves) mk.ell(ex, ey, 3 + r() * 4, 2 + r() * 3, M_ACC);
  }
}

function pine(mk: Mask, x: number, gy: number, h: number, w: number, snow: boolean): void {
  const tiers = Math.max(2, Math.round(h / 9));
  for (let i = 0; i < tiers; i++) {
    const yb = gy - 2 - (h * i) / tiers * 0.85;
    const ww = w * (1 - i / tiers) + 1;
    mk.tri(x - ww, x + ww, yb, x, yb - h / tiers - 3, M_ACC);
    if (snow) for (let k = -Math.floor(ww * 0.6); k <= Math.floor(ww * 0.6); k++) mk.set(x + k, yb - h / tiers - 1 + Math.abs(k) * 0.9, M_LIGHT);
  }
  mk.set(x, gy - h - 3, snow ? M_LIGHT : M_ACC);
  mk.span(x, gy, gy - 3, M_BASE);
}

function headstones(mk: Mask, x: number, gy: number, r: () => number, s: number): void {
  const n = 3 + Math.floor(r() * 5);
  for (let i = 0; i < n; i++) {
    const sx = x + i * (5 + r() * 4) * s;
    const h = (4 + r() * 4) * s;
    if (r() < 0.35) {
      mk.rect(sx, gy - h - 2 * s, Math.max(1, s), h + 2 * s, M_LIGHT);
      mk.rect(sx - s, gy - h - s, 3 * s, Math.max(1, s), M_LIGHT);
    } else {
      mk.rect(sx - s, gy - h, 3 * s, h, M_LIGHT);
      mk.set(sx, gy - h - 1, M_LIGHT);
    }
  }
}

function ribcage(mk: Mask, x: number, gy: number, len: number, H: number, w: number, r: () => number): void {
  const n = 5 + Math.floor(r() * 5);
  const dir = r() < 0.5 ? -1 : 1;
  let pX = 0;
  let pY = 0;
  for (let i = 0; i < n; i++) {
    const xi = x + (len * i) / (n - 1);
    const hi = H * Math.pow(Math.sin((Math.PI * (i + 0.6)) / (n + 0.2)), 0.7);
    const tx = xi + dir * hi * 0.28;
    const ty = gy - hi;
    mk.curve(xi - dir * hi * 0.12, gy + 2, xi - dir * hi * 0.35, gy - hi * 0.8, tx, ty, w, Math.max(1, w - 1), M_LIGHT);
    if (i > 0) mk.line(pX, pY, tx, ty, w + 1, M_LIGHT);
    pX = tx;
    pY = ty;
  }
}

function skull(mk: Mask, x: number, gy: number, s: number, r: () => number): void {
  // Half sunk and leaning on its jaw (T-170): dome, brow, a long tapering muzzle, a cheekbone and the teeth below it.
  const cy = gy - 10 * s;
  const horned = r() < 0.7;
  if (horned) mk.curve(x - 7 * s, cy - 5 * s, x - 22 * s, cy - 10 * s, x - 17 * s, cy - 25 * s, 4 * s, 1, M_SHADE);
  mk.ell(x - 2 * s, cy, 12 * s, 9 * s, M_SHADE);
  for (let i = 0; i <= 24 * s; i++) { const v = i / (24 * s); mk.span(x + i, cy - (5.4 - 3.6 * v + Math.sin(v * 9) * 0.5) * s, cy + (6.4 - 1.2 * v) * s, M_SHADE); }
  mk.ell(x - 3 * s, cy - 2 * s, 10 * s, 6.6 * s, M_LIGHT);
  for (let i = 0; i <= 22 * s; i++) { const v = i / (24 * s); mk.span(x + i, cy - (5.4 - 3.6 * v + Math.sin(v * 9) * 0.5) * s, cy + (1.6 - 1.4 * v) * s, M_LIGHT); }
  mk.line(x - 6 * s, cy + 5 * s, x + 9 * s, cy + 3 * s, 2 * s, M_LIGHT);
  mk.ell(x + 3.4 * s, cy - 0.6 * s, 3.6 * s, 2.8 * s, M_DARK);
  mk.ell(x + 19 * s, cy - 0.8 * s, 2.2 * s, 1.1 * s, M_DARK);
  mk.ell(x - 7 * s, cy + 3 * s, 1.8 * s, 2.4 * s, M_DARK);
  for (let i = 0; i < 7; i++) { const tx = x + (3 + i * 3) * s; mk.tri(tx - 1.1 * s, tx + 1.1 * s, cy + 5 * s, tx, cy + 5 * s, M_LIGHT); mk.span(tx, cy + 5 * s, cy + (i % 3 === 1 ? 7.4 : 9) * s, M_LIGHT); }
  mk.curve(x - 9 * s, gy, x + 4 * s, gy - 1 * s, x + 22 * s, gy - 2.4 * s, 2 * s, s, M_SHADE);
  if (horned) mk.curve(x - 3 * s, cy - 7 * s, x - 12 * s, cy - 20 * s, x + 4 * s, cy - 26 * s, 3.4 * s, 1, M_LIGHT);
}

function briar(mk: Mask, x: number, gy: number, H: number, r0: number, r: () => number): void {
  const ph = r() * 6.28;
  const fq = 2 + r() * 3;
  const amp = 4 + r() * 10;
  const n = Math.ceil(H);
  let px = x;
  let py = gy + 2;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const cx = x + Math.sin(t * fq + ph) * amp * t + (t > 0.85 ? (t - 0.85) * 40 * Math.sign(Math.sin(ph)) : 0);
    const cy = gy - t * H;
    mk.line(px, py, cx, cy, Math.max(1, r0 * (1 - t) + 1), M_BASE);
    if (i % 5 === 0 && t < 0.92) {
      const d = (i / 5) % 2 ? 1 : -1;
      const tl = 2 + (1 - t) * 4;
      mk.line(cx, cy, cx + d * (r0 * (1 - t) / 2 + tl), cy - tl * 0.6, 1, M_ACC);
    }
    px = cx;
    py = cy;
  }
}

function tower(mk: Mask, x: number, gy: number, w: number, h: number, r: () => number, lit: number): void {
  mk.rect(x, gy - h, w, h, M_BASE);
  // A broken, jagged top.
  for (let i = 0; i < w; i++) {
    const cut = Math.floor(noise1((x + i) / 3, 77) * h * 0.25 * (r() < 0.5 ? 1 : 0.4));
    mk.span(x + i, gy - h, gy - h + cut, 0);
  }
  if (r() < 0.4) mk.tri(x - 1, x + w, gy - h + 1, x + w / 2, gy - h - w * 1.2, M_BASE);
  for (let y = gy - h + 8; y < gy - 6; y += 9 + Math.floor(r() * 4)) {
    const wx = x + Math.floor(w / 2) - 1;
    const lt = r() < lit;
    mk.rect(wx, y, 2, 3, lt ? M_GLOW : M_DARK);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Fixed landmarks

/** The high watch above a pilgrim viaduct. Negative space between the
 * piers lets the more distant crags pass underneath as the camera moves. */
function highWatch(m: Mask, x: number, r: () => number): void {
  const deck = BASE_Y - 53;
  for (let dx = -142; dx <= 104; dx++) {
    const a = (dx + 143) % 27 - 13;
    const atBank = Math.max(0, Math.abs(dx + 19) - 100);
    const depth = atBank ? 56 : Math.abs(a) >= 11 ? 56 : 18 - Math.round(Math.sqrt(121 - a * a));
    m.span(x + dx, deck, deck + depth, M_BASE);
    if (atBank) m.span(x + dx, deck - Math.round(atBank * 0.3), deck, M_BASE);
    if (a === 11) m.span(x + dx, deck + 4, deck + 39, M_DARK);
    if (a === 13) {
      m.span(x + dx, deck - 5, deck, M_BASE);
      m.set(x + dx, deck - 5, M_GLOW);
    }
  }
  for (let i = -51; i <= 51; i++) {
    const edge = Math.max(0, Math.abs(i) - 30);
    const rock = deck - 5 + Math.round(edge * 1.6 + fbm1(i / 5, 333) * 12);
    m.span(x + i, rock, BASE_Y, M_DARK);
    if (i % 7 !== 0) m.span(x + i, rock, rock + 6 + fbm1(i / 4, 481) * 21, M_CLIFF);
    if (i % 7 === 1) m.span(x + i, rock + 1, rock + 7, M_BASE);
  }
  for (const [d, width, height, roof] of [[-20, 4, 36, 16], [12, 5, 47, 19], [0, 8, 56, 24], [-9, 4, 43, 17], [22, 3, 31, 12], [-29, 3, 24, 10]]) {
    const u = x + d;
    const y = deck - height;
    m.rect(u - width, y, width * 2 + 1, height, M_BASE);
    m.rect(u + 1, y, width, height - 3, M_DARK);
    m.rect(u - width - 1, y, width * 2 + 3, 3, M_DARK);
    m.tri(u - width - 2, u + width + 2, y, u, y - roof, M_BASE);
    m.tri(u, u + width + 1, y, u, y - roof + 2, M_DARK);
    m.span(u, y - roof - 5, y - roof, M_BASE);
    m.span(u - width, y + 3, deck - 10, M_MASONRY);
    m.line(u - width - 1, y - 1, u, y - roof, 1, M_MASONRY);
    m.rect(u - width - 1, y + 2, width * 2 + 3, 1, M_MASONRY);
    if (width === 8) {
      m.ell(u, y - 6, 3, 3, M_DARK);
      m.ell(u, y - 6, 2, 2, M_GLOW);
      m.rect(u - 2, y - 6, 5, 1, M_BASE);
      m.span(u, y - 8, y - 4, M_BASE);
    }
    if (width >= 5) {
      m.tri(u, u + 12, y - roof - 5, u, y - roof - 1, M_ACC);
      m.set(u, y - roof - 6, M_GLOW);
    }
    for (let j = 5; j < height - 8; j += 9) {
      for (let i = 2 - width; i < width; i += 4) {
        m.span(u + i, y + j, y + j + 3, r() < 0.46 ? M_GLOW : M_DARK);
      }
    }
  }
  for (let i = -37; i < 36; i += 6) {
    const y = deck - 9 - Math.round(r() * 7);
    m.rect(x + i, y, 7, deck - y, M_DARK);
    m.tri(x + i - 1, x + i + 7, y, x + i + 3, y - 7, M_BASE);
    if (r() < 0.8) m.rect(x + i + 2, y + 1, 1, 2, M_GLOW);
  }
}

function maple(m: Mask, x: number, g: number, h: number, r: () => number): void {
  const bend = Math.round(r() * 14 - 7);
  const fork = g - h * 0.43;
  m.curve(x, g, x - bend, g - h * 0.14, x + bend, fork, 6, 3, M_BASE);
  m.line(x - 5, g, x, g - 11, 2, M_BASE);
  const heads: [number, number, number][] = [];
  for (let j = 0; j < 7; j++) {
    const u = x + bend + (j - 3) * h * 0.13;
    const v = g - h * (0.97 - Math.abs(j - 3) * 0.1 - r() * 0.13);
    m.curve(x + bend, fork, x + bend + (u - x - bend) * 0.4, fork - h * 0.12, u, v, 2, 0.8, M_BASE);
    heads.push([u, v, 13 + r() * 7], [u + (r() - 0.5) * 16, v + 9 + r() * 6, 9 + r() * 5]);
  }
  // The crown closes over the fork: only the foot of a bough shows under it.
  for (const [dx, dy, s] of [[-0.16, 0.6, 0.17], [0.17, 0.62, 0.16], [0, 0.7, 0.2]]) heads.push([x + bend + dx * h, g - dy * h, s * h]);
  for (const [u, v, s] of heads.sort((p, q) => p[1] - q[1])) mass(m, u, v, s, s * 0.6);
}

/** A chapel tower standing in the water it drowned in, leaning a little, one window still lit. */
function drowned(mk: Mask, x: number, gy: number, w: number, h: number, lean: number, r: () => number): void {
  for (let y = 0; y < h; y++) mk.rect(x - w / 2 + lean * (y / h), gy - y, w, 1, M_BASE);
  mk.tri(x + lean - w * 0.75, x + lean + w * 0.75, gy - h, x + lean * 1.5, gy - h - w * 2.1, M_BASE);
  mk.span(x + lean * 1.5, gy - h - w * 2.1 - 4, gy - h - w * 2, M_BASE);
  if (w > 7) mk.rect(x + lean * 1.5 - 1, gy - h - w * 2.1 - 3, 3, 1, M_BASE);
  mk.rect(x + lean * 0.8 - 1, gy - h * 0.82, w > 9 ? 3 : 2, w > 9 ? 6 : 3, r() < 0.7 ? M_GLOW : M_DARK);
  // Its light lies broken on the water under it.
  for (let i = 2; i < 26; i += 2) if (r() < 0.75) mk.rect(x - w * 0.4 + (r() - 0.5) * 6, gy + i, w * (0.3 + r() * 0.5), 1, i % 4 ? M_MASONRY : M_HALO);
}

/** A gallows with whoever is still on it. */
function gibbet(mk: Mask, x: number, gy: number, h: number, d: number, r: () => number): void {
  const t = Math.max(1, Math.round(h / 22));
  mk.line(x, gy, x + 1, gy - h, t, M_BASE);
  mk.line(x - d * 2, gy - h, x + d * h * 0.5, gy - h + 1, t, M_BASE);
  mk.line(x, gy - h * 0.76, x + d * h * 0.2, gy - h, t, M_BASE);
  // Whoever hangs there: the head fallen to one side, the arms straight down, a robe that ends in rags.
  const hx = x + d * h * 0.42;
  const top = gy - h + h * (0.16 + r() * 0.16);
  const s = Math.max(1, h * 0.05);
  mk.span(hx, gy - h, top, M_MASONRY);
  const long = h * (0.26 + r() * 0.08);
  for (let j = 0; j < long; j++) {
    const v = j / long, w = s * (v < 0.12 ? 0.6 + v * 5 : 1.2 - Math.sin(v * 2.4) * 0.34 + v * 0.3);
    for (let i = -Math.round(w); i <= Math.round(w); i++) if (v < 0.78 || h2(Math.round(hx) + i, 77) > (v - 0.78) * 3.4) mk.set(hx + i, top + s * 1.5 + j, i < -w * 0.2 ? M_ACC : i > w * 0.5 ? M_DARK : M_BLOOM);
  }
  for (const q of [-1, 1]) mk.line(hx + q * s * 1.2, top + s * 2.4, hx + q * s * 1.5, top + s * 2 + long * 0.56, Math.max(1, s * 0.34), M_LIGHT);
  for (const q of [-0.5, 0.6]) mk.line(hx + q * s, top + s * 1.5 + long * 0.9, hx + q * s * 1.1, top + s * 1.5 + long * (1.16 + q * 0.06), Math.max(1, s * 0.34), M_LIGHT);
  mk.ell(hx + d * s * 0.5, top + s * 0.8, s * 0.8, s, M_LIGHT);
  if (s > 3) mk.set(hx + d * s * 0.7, top + s * 0.9, M_DARK);
}

/** A pointed window with its glass in, lit. `w` is half its width. */
function lancet(mk: Mask, x: number, gy: number, w: number, h: number, broken: boolean): void {
  for (let i = -w; i <= w; i++) {
    const top = gy - h + w * 1.5 * (1 - Math.sqrt(Math.max(0, 1 - ((Math.abs(i) + w * 0.2) / (w * 1.25)) ** 2)));
    for (let y = Math.round(top); y < gy; y++) {
      if (Math.abs(i) >= w - Math.max(1, w * 0.14) || y < top + Math.max(1, w * 0.16)) {
        mk.set(x + i, y, M_MASONRY);
        continue;
      }
      const cell = Math.max(3, Math.round(w / 2.6));
      const a = Math.floor((i + 400) / cell);
      const b = Math.floor((y + 400) / (cell * 1.3));
      if ((i + 400) % cell === 0 || Math.floor((y + 400) % (cell * 1.3)) === 0) mk.set(x + i, y, M_DARK);
      else if (!broken || h2(a + x, b) > 0.34) mk.set(x + i, y, [M_GLOW, M_COLD, M_WARM, M_ACC, M_COLD][Math.floor(h2(a * 3 + x, b * 5) * 5)]);
    }
  }
}

/** One mass of a tree's crown. */
/**
 * How ragged a crown is at a place, and how light: its sprays and clumps, which come round every 512 pixels and are worked
 * out once. The crowns lie three and four deep, so each place is asked for again and again.
 */
const CROWN_W = 512;
const ragged = new Float32Array(CROWN_W * TILE_H).fill(NaN);
const lightOf = new Float32Array(CROWN_W * TILE_H);
function crown(X: number, Y: number): number {
  const x = X & (CROWN_W - 1), k = Y * CROWN_W + x;
  if (ragged[k] !== ragged[k]) {
    const spray = grain2(x / 3.2, Y / 2.1, 160) - 0.5, clump = grain2(x / 8, Y / 6.5 + 40, 64) - 0.5;
    ragged[k] = spray * 0.7 + clump * 0.5;
    lightOf[k] = spray * 0.9 + clump * 1.1;
  }
  return k;
}

function mass(mk: Mask, ex: number, ey: number, rx: number, ry: number): void {
  for (let dy = -Math.ceil(ry * 1.2); dy <= ry * 1.2; dy++) for (let dx = -Math.ceil(rx * 1.2); dx <= rx * 1.2; dx++) {
    const d = (dx / rx) ** 2 + (dy / ry) ** 2;
    if (d > 1.6) continue;
    const X = Math.round(ex + dx), Y = Math.round(ey + dy);
    if (X < mk.x0 || X >= mk.x0 + mk.w || Y < 0 || Y >= TILE_H) continue;
    const k = crown(X, Y);
    if (d + ragged[k] > 1) continue;
    const lit = -(dy / ry) * 0.5 - (dx / rx) * 0.34 + lightOf[k];
    mk.set(X, Y, lit > 0.52 ? M_BLOOM + 3 : lit > 0.08 ? M_BLOOM + 2 : lit > -0.4 ? M_BLOOM + 1 : M_BLOOM);
  }
}

/** A tree in flower: a bare bent trunk under heaps of blossom. */
function flowering(mk: Mask, x: number, gy: number, h: number, r: () => number): void {
  const bend = (r() - 0.5) * h * 0.24;
  const w = Math.max(1, h / 14);
  mk.curve(x, gy, x - bend * 0.6, gy - h * 0.3, x + bend, gy - h * 0.6, w * 1.5, w * 0.8, M_BASE);
  const heads: [number, number, number][] = [];
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI * (0.08 + 0.168 * k + r() * 0.05);
    const ex = x + bend + Math.cos(a) * h * 0.42;
    const ey = gy - h * 0.6 + Math.sin(a) * h * 0.36;
    mk.curve(x + bend, gy - h * 0.58, x + bend + Math.cos(a) * h * 0.16, ey + h * 0.06, ex, ey, w * 0.6, 0.8, M_BASE);
    heads.push([ex, ey, h * (0.13 + r() * 0.06)]);
  }
  // The heart of the crown closes over the fork, so a tree is a tree and not a hand held up.
  for (const [dx, dy, s] of [[-0.2, 0.7, 0.17], [0.19, 0.68, 0.16], [0, 0.8, 0.2], [-0.02, 0.62, 0.15]]) heads.push([x + bend + dx * h, gy - dy * h, h * s]);
  // Every head is a mass of flower: ragged at its edge, lit from the upper left, broken into sprays that catch the light
  // or fall into the shade of the ones above (T-171).
  for (const [ex, ey, s] of heads.sort((p, q) => p[1] - q[1])) mass(mk, ex, ey, s * 1.6, s * 0.98);
}

/** A piece of land that hangs where it broke. */
function adrift(mk: Mask, x: number, y: number, w: number, r: () => number): void {
  for (let i = -w; i <= w; i++) mk.span(x + i, y, y + (1 - Math.abs(i) / w) ** 0.7 * w * (0.7 + 0.6 * noise1((x + i) / 3, 31)), M_BASE);
  for (let i = -w + 2; i < w - 1; i += 3) if (r() < 0.6) mk.tri(x + i - 1, x + i + 1, y, x + i, y - 3 - r() * w * 0.4, M_BASE);
  mk.span(x + (r() - 0.5) * w * 0.6, y + w * 0.2, y + w * 0.6, M_GLOW);
}

interface Landmark {
  col: number;
  layer: number;
  kind: 'watch' | 'town' | 'peak' | 'circle' | 'lantern' | 'skull' | 'volcano' | 'thornmother' | 'minster' | 'hangingtree' | 'nave' | 'firstblossom' | 'reach';
}

/** Landmarks at fixed places along the road (columns of the land). */
export const LANDMARKS: readonly Landmark[] = [
  { col: 65, layer: 1, kind: 'watch' },
  { col: -60, layer: 0, kind: 'town' },
  { col: 1040, layer: 0, kind: 'peak' },
  { col: 1600, layer: 2, kind: 'circle' },
  { col: 1740, layer: 2, kind: 'lantern' },
  { col: 2420, layer: 1, kind: 'skull' },
  { col: 3180, layer: 0, kind: 'volcano' },
  { col: 3940, layer: 0, kind: 'thornmother' },
  { col: 5440, layer: 1, kind: 'minster' },
  { col: 6080, layer: 1, kind: 'hangingtree' },
  { col: 6720, layer: 0, kind: 'nave' },
  { col: 7360, layer: 1, kind: 'firstblossom' },
  { col: 8000, layer: 0, kind: 'reach' },
];

/** The volcano's crater in its layer tile (above the ground line) and half its base. */
export const VOLCANO = { col: 3180, craterH: 128, halfW: 110 };

function paintLandmark(c: Ctx, lm: Landmark, x: number): void {
  const mk = c.mk;
  const gy = BASE_Y - heightAt(c.biome, c.layer, x);
  const r = rngOf(lm.col * 31 + 7);
  switch (lm.kind) {
    case 'watch':
      highWatch(mk, x, r);
      break;
    case 'town': {
      // Feilheim's roofs and spire, warm windows, a glow on the low sky.
      for (let i = -56; i <= 56; i++)
        for (let y = BASE_Y - 70; y < BASE_Y - 20; y++) {
          const d = Math.hypot(i / 56, (y - (BASE_Y - 30)) / 40);
          if (d < 1 && d < 0.86 + 0.14 * fbm1(y / 5, 3) && mk.get(x + i, y) === 0) mk.set(x + i, y, M_HALO);
        }
      for (let i = -40; i < 40; i += 7 + Math.floor(r() * 4)) {
        const hh = 8 + r() * 12;
        mk.rect(x + i, BASE_Y - 24 - hh, 7, hh + 30, M_BASE);
        mk.tri(x + i - 1, x + i + 7, BASE_Y - 24 - hh, x + i + 3, BASE_Y - 30 - hh, M_BASE);
        if (r() < 0.8) mk.rect(x + i + 2, BASE_Y - 20 - hh * 0.6, 1, 2, M_GLOW);
        if (r() < 0.5) mk.rect(x + i + 4, BASE_Y - 22 - hh * 0.3, 1, 1, M_GLOW);
      }
      mk.rect(x - 3, BASE_Y - 70, 6, 50, M_BASE);
      mk.tri(x - 4, x + 3, BASE_Y - 70, x, BASE_Y - 92, M_BASE);
      mk.set(x, BASE_Y - 60, M_GLOW);
      break;
    }
    case 'peak': {
      const top = BASE_Y - 150;
      mk.tri(x - 90, x + 80, BASE_Y, x - 6, top, M_BASE);
      mk.tri(x - 40, x + 30, BASE_Y - 60, x + 14, BASE_Y - 128, M_BASE);
      for (let y = top; y < top + 44; y++)
        for (let xx = x - 50; xx <= x + 50; xx++)
          if (mk.get(xx, y) === M_BASE && (y - top < 18 || noise1(xx / 5, 9) > (y - top - 18) / 30)) mk.set(xx, y, M_LIGHT);
      break;
    }
    case 'circle': {
      // A great ring of standing stones on a low rise, the far ones smaller.
      mk.ell(x, gy + 2, 60, 6, M_BASE, true);
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        const sx = x + Math.cos(a) * 44;
        const back = Math.sin(a) < 0;
        const hh = (back ? 12 : 20) + r() * 6;
        const ww = back ? 3 : 5;
        if (r() < 0.15) mk.rect(sx - ww, gy - 3, ww * 2 + 3, 3, M_LIGHT);
        else {
          const x0 = Math.round(sx - ww / 2);
          const y0 = Math.round(gy - hh + (back ? -3 : 0));
          mk.rect(x0, y0, ww, hh, M_LIGHT);
          mk.set(x0, y0, 0);
          mk.set(x0 + ww - 1, y0, 0);
        }
        if (!back && r() < 0.4) mk.rect(sx - ww / 2 - 1, gy - hh - 3, ww + 10, 3, M_LIGHT);
      }
      mk.rect(x - 2, gy - 8, 5, 8, M_DARK);
      break;
    }
    case 'lantern': {
      mk.line(x, gy, x + 1, gy - 26, 2, M_BASE);
      mk.line(x + 1, gy - 26, x + 7, gy - 27, 1, M_BASE);
      mk.ell(x + 7, gy - 21, 5, 5, M_HALO);
      mk.rect(x + 6, gy - 24, 3, 5, M_BASE);
      mk.rect(x + 7, gy - 23, 1, 3, M_GLOW);
      break;
    }
    case 'skull': {
      skull(mk, x, gy, 2.4, r);
      ribcage(mk, x - 150, gy, 120, 34, 2, r);
      break;
    }
    case 'volcano': {
      const top = BASE_Y - VOLCANO.craterH;
      const hw = VOLCANO.halfW;
      for (let i = -hw; i <= hw; i++) {
        const k = Math.abs(i) / hw;
        const y = top + (BASE_Y - top) * Math.pow(Math.max(0, k - 0.12) / 0.88, 1.6) + noise1((x + i) / 4, 5) * 4;
        mk.span(x + i, k < 0.12 ? top + 2 : y, BASE_Y + 40, M_BASE);
      }
      // The crater's lip and glow, and lava runs down the slopes.
      for (let i = -9; i <= 9; i++) {
        const d = Math.round(4 - Math.abs(i) * 0.3);
        mk.span(x + i, top, top + 1 + d, 0);
        mk.set(x + i, top + 2 + d, Math.abs(i) < 7 ? M_GLOW : M_HALO);
      }
      for (const d of [-1, 1, 0.4]) {
        let lx = x + d * 4;
        for (let y = top + 3; y < BASE_Y - 10; y++) {
          lx += d * (0.4 + noise1(y / 6, 11 + d) * 0.6);
          if (mk.get(Math.round(lx), y)) mk.set(lx, y, (y & 3) === 0 && y > top + 50 ? M_HALO : M_GLOW);
          if (y > top + 30 + d * 20 && noise1(y / 9, 3) < 0.3) break;
        }
      }
      break;
    }
    case 'minster': {
      // The cathedral the sea took: three towers, the rose between them, and all of it again in the water.
      const g = BASE_Y - 2;
      for (const [d, w, h, l] of [[-34, 17, 62, -5], [34, 17, 76, 4], [0, 12, 96, 1]] as const) drowned(mk, x + d, g, w, h, l, r);
      mk.rect(x - 30, g - 44, 60, 46, M_BASE);
      mk.tri(x - 32, x + 32, g - 44, x, g - 66, M_BASE);
      for (let a = 0; a < 64; a++) for (let q = 0; q < 12; q++) mk.set(x + Math.cos((a / 32) * Math.PI) * q, g - 42 + Math.sin((a / 32) * Math.PI) * q, q > 10 ? M_MASONRY : a % 8 === 0 || q === 5 ? M_DARK : M_GLOW);
      for (const d of [-20, 20]) lancet(mk, x + d, g - 8, 4, 22, false);
      for (let i = 0; i < 18; i++) mk.rect(x - 46 + r() * 80, g + 3 + i, 4 + r() * 18, 1, i % 3 ? M_MASONRY : M_HALO);
      break;
    }
    case 'hangingtree': {
      // One oak, and a whole village's worth of rope.
      mk.curve(x, gy + 4, x - 12, gy - 40, x + 6, gy - 70, 15, 9, M_BASE);
      for (const [ex, ey, cx, cy] of [[-78, -84, -40, -96], [-52, -112, -22, -92], [-8, -128, -2, -100], [42, -122, 18, -96], [80, -92, 42, -100], [66, -66, 34, -80]]) {
        mk.curve(x + 4, gy - 66, x + cx, gy + cy, x + ex, gy + ey, 7, 1, M_BASE);
        mk.curve(x + cx, gy + cy + 5, x + ex * 0.8, gy + ey - 12, x + ex * 0.7, gy + ey - 22, 3, 1, M_BASE);
        for (const q of [0.55, 0.78, 0.96]) {
          const bx = Math.round(x + ex * q);
          const by = gy + cy + (ey - cy) * q + 4;
          const l = 10 + r() * 22;
          mk.span(bx, by, by + l, M_MASONRY);
          mk.ell(bx, by + l + 1, 2, 2, M_LIGHT);
          mk.rect(bx - 1, by + l + 3, 3, 9, M_ACC);
          mk.span(bx, by + l + 12, by + l + 15, M_LIGHT);
        }
      }
      for (const d of [-1, 1]) mk.curve(x, gy, x + d * 16, gy - 7, x + d * 34, gy + 4, 7, 2, M_BASE);
      mk.ell(x - 2, gy - 36, 4, 7, M_DARK);
      mk.set(x - 3, gy - 37, M_GLOW);
      mk.set(x, gy - 37, M_GLOW);
      break;
    }
    case 'nave': {
      // The west front, standing alone: a rose as wide as a street, lancets under it, towers worn to needles.
      const g = BASE_Y - 8;
      mk.rect(x - 50, g - 96, 100, 110, M_BASE);
      mk.tri(x - 52, x + 52, g - 96, x, g - 134, M_BASE);
      for (const d of [-1, 1]) {
        mk.rect(x + d * 58 - 9, g - 112, 18, 126, M_BASE);
        mk.tri(x + d * 58 - 10, x + d * 58 + 10, g - 112, x + d * 58, g - 160, M_BASE);
        for (let y = 20; y < 104; y += 14) mk.rect(x + d * 58 - 1, g - y, 3, 7, y % 4 ? M_WARM : M_GLOW);
        mk.curve(x + d * 100, g + 6, x + d * 92, g - 48, x + d * 66, g - 70, 5, 3, M_BASE);
      }
      for (let yy = -30; yy <= 30; yy++) for (let xx = -30; xx <= 30; xx++) {
        const q = Math.hypot(xx, yy);
        if (q > 30) continue;
        const n = q < 9 ? 6 : q < 19 ? 12 : 18;
        const a = ((Math.atan2(yy, xx) + Math.PI) / (Math.PI * 2)) * n;
        const lead = Math.min(Math.abs(q - 9), Math.abs(q - 19), Math.abs(q - 30)) < 1 || (Math.min(a % 1, 1 - (a % 1)) * q * 6.28) / n < 0.8;
        mk.set(x + xx, g - 80 + yy, q > 28.6 ? M_MASONRY : lead ? M_DARK : [M_GLOW, M_COLD, M_WARM, M_ACC][(Math.floor(a) + (q < 9 ? 0 : q < 19 ? 1 : 2)) % 4]);
      }
      for (const d of [-32, -11, 11, 32]) lancet(mk, x + d, g + 2, 8, 44, false);
      break;
    }
    case 'firstblossom':
      flowering(mk, x, gy + 4, 136, r);
      for (const d of [-1, 1]) for (let k = 1; k < 4; k++) mk.curve(x, gy, x + d * 9 * k, gy - 10, x + d * 17 * k, gy + 5, 5, 2, M_LIGHT);
      mk.ell(x - 1, gy - 34, 4, 8, M_DARK);
      mk.span(x - 1, gy - 36, gy + 2, M_GLOW);
      break;
    case 'reach': {
      // A hand the size of a hill, not quite closed on the sun.
      const g = BASE_Y - 10;
      mk.curve(x - 8, g + 20, x - 12, g - 20, x, g - 52, 34, 26, M_BASE);
      for (const [d, ex, ey, cx, cy] of [[-18, -52, -104, -46, -72], [-7, -26, -140, -26, -96], [5, 12, -148, 4, -104], [15, 46, -124, 34, -88], [17, 66, -62, 46, -34]]) {
        mk.curve(x + d, g - 48, x + cx, g + cy, x + ex, g + ey, 11, 5, M_BASE);
        mk.curve(x + ex, g + ey, x + ex * 0.95, g + ey - 12, x + ex * 0.72, g + ey - 13, 4, 1, M_LIGHT);
      }
      for (let i = 0; i < 4; i++) mk.curve(x - 14 + i * 8, g - 44, x - 18 + i * 9, g - 20, x - 14 + i * 7, g + 6, 1, 1, i % 2 ? M_HALO : M_GLOW);
      break;
    }
    case 'thornmother': {
      for (let i = 0; i < 5; i++) briar(mk, x + (i - 2) * 9, BASE_Y - heightAt(c.biome, 0, x), 110 + r() * 40 - Math.abs(i - 2) * 22, 9 - Math.abs(i - 2) * 2, r);
      mk.set(x + 2, BASE_Y - 120, M_GLOW);
      break;
    }
  }
}

/** Painted widths for enumerating fixed landmarks around a tile. */
const LM_W = 160;

// ---------------------------------------------------------------------------------------------------------------
// Each biome's layers

/** The works of men in this layer's distance (T-170), each on the ground of its own cell. */
function paintScenes(c: Ctx): void {
  const { mk, layer: L, biome: b } = c;
  if (L !== 1 && L !== 2) return;
  cells(c, L === 1 ? 196 : 372, 130, 91000 + L * 577 + BIOMES.indexOf(b) * 13, (x, r, cell) => {
    const kind = sceneAt(b, L, cell);
    if (r() < 0.16 || !kind) return;
    const s = paintScene(kind, L === 1 ? 0.62 + r() * 0.22 : 1.12 + r() * 0.3, r);
    const flip = r() < 0.4;
    const half = s.w >> 1;
    // It stands on the lowest ground under it, so no part of it hangs.
    let foot = 0;
    for (let i = -half + 6; i < half - 6; i += 3) foot = Math.max(foot, c.gy(x + i));
    foot = Math.min(foot, c.gy(x) + 14) + 1;
    const at = (i: number, j: number) => s.at(flip ? -i : i, j);
    for (let i = -half; i < s.w - half; i++) for (let j = 0; j < s.h; j++) {
      const v = at(i, j);
      if (!v) continue;
      const top = !at(i, j + 1) || (v !== BACK && at(i, j + 1) === BACK);
      const left = !at(i - 1, j) || at(i - 1, j) === BACK;
      const right = !at(i + 1, j) || at(i + 1, j) === BACK;
      // Lit along its tops and its left, turned from the light on its right, coursed with stone between.
      const course = j % 5 === 0 || (i + (Math.floor(j / 5) % 2) * 4 + 400) % 8 === 0;
      mk.set(x + i, foot - j, v === LAMP ? M_GLOW : v === HOLLOW ? M_DARK : v === BACK ? (top ? M_CLIFF : M_DARK) : top ? M_MASONRY : left ? M_CRAG : right ? M_DARK : course && h2(x + i, j) < 0.34 ? M_DARK : h2((x + i) >> 2, j >> 1) < 0.1 ? M_CRAG : M_CLIFF);
    }
  });
}

function paintBiome(c: Ctx, viewW: number, tile: number): void {
  const { mk, layer: L, biome: b } = c;
  const gy = c.gy;
  if (L === 0) {
    // Long wind-torn banks with narrow undersides catching the last light.
    cells(c, 138, 108, 841, (x, r) => {
      const y = 48 + Math.floor(r() * 53);
      const size = 22 + Math.round(r() * 44);
      const seed = x + 391;
      for (let i = -size; i <= size; i++) {
        const u = i / size;
        const height = Math.round((1 - u * u) * (fbm1(i / 15, seed, 4) * 21 - 4));
        if (height < 1) continue;
        const edge = Math.round(y - i * 0.08 + 3 * fbm1(i / 12, seed + 1));
        mk.span(x + i, edge - height, edge, M_CLOUD);
        if (height > 2 && u > -0.6) mk.set(x + i, edge, M_SUNLIT);
        if (height > 6 && u < 0.7) mk.set(x + i, edge - Math.floor(height / 3), M_MASONRY);
      }
      for (let i = 0; i < 6; i++) {
        const dx = Math.round((r() - 0.5) * size * 2);
        mk.rect(x + dx - 12, y + 4 - dx * 0.08 + r() * 4, 4 + r() * 29, 1, M_CLOUD);
      }
    });
    if (b === 'r' || b === 'f' || b === 'h') {
      const ridge = (u: number) => 32 + 37 * ridged(u / 58, 719) + 34 * fbm1(u / 108, 6) + 7 * fbm1(u / 5, 209);
      for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) {
        const y = BASE_Y - ridge(x);
        const slope = ridge(x) - ridge(x - 4);
        mk.span(x, y, BASE_Y, M_BASE);
        if (slope > 0) mk.span(x, y, y + 1 + 1.8 * slope, M_CRAG);
        if (slope < -1) mk.span(x, y + 1, y + 1 - 1.6 * slope, M_CLIFF);
        if (slope > 3) mk.span(x, y, y + 1, M_SUNLIT);
      }
    }
  }
  // The land itself.
  for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) mk.span(x, gy(x), TILE_H - 1, M_BASE);
  const seed = 50000 + L * 1009 + BIOMES.indexOf(b) * 7;
  paintScenes(c);

  switch (b) {
    case 'r':
      if (L === 0) cells(c, 60, 20, seed, (x, r) => { if (r() < 0.5) deadTree(mk, x, gy(x) + 1, 6 + r() * 6, r, 1, 0); });
      if (L === 1)
        cells(c, 22, 16, seed, (x, r) => {
          if (r() < 0.7) {
            const g = gy(x) + 2;
            mk.span(x, g, g - 6, M_BASE);
            const crowns = Array.from({ length: 4 }, (_v, k) => [x + (k - 1.5) * 4 + (r() - 0.5) * 5, g - 7 - r() * 7 - (k % 3 ? 3 : 0), 4.5 + r() * 3] as const);
            for (const [u, v, s] of crowns.sort((p, q) => p[1] - q[1])) mass(mk, u, v, s, s * 0.66);
          }
        });
      if (L === 2)
        cells(c, 70, 40, seed, (x, r) => {
          const v = r();
          if (v < 0.35) headstones(mk, x, gy(x) + 1, r, 1);
          else if (v < 0.7) maple(mk, x, gy(x) + 1, 28 + r() * 22, r);
          else if (v < 0.78) {
            const g = gy(x) + 1;
            mk.rect(x - 6, g - 14, 12, 14, M_LIGHT);
            mk.tri(x - 8, x + 8, g - 14, x, g - 22, M_LIGHT);
            mk.rect(x - 2, g - 9, 4, 9, M_DARK);
            mk.set(x, g - 5, M_GLOW);
          }
        });
      if (L === 3)
        cells(c, 64, 60, seed, (x, r) => {
          const v = r();
          if (v < 0.45) {
            const g = gy(x) + 2;
            maple(mk, x, g, 48 + r() * 32, r);
          } else if (v < 0.7) for (let k = 0; k < 6; k++) mk.rect(x + k * 7, gy(x) - 9, 2, 10, M_BASE);
        });
      break;

    case 'f':
      if (L === 0) for (let x = c.lx0; x <= c.lx1; x++) if (h2(x, seed) < 0.4) mk.span(x, gy(x), gy(x) - 2 - h2(x, seed + 1) * 6, M_BASE);
      if (L === 1)
        for (let x = c.lx0 - 2; x <= c.lx1 + 2; x++) {
          if (h2(x, seed) < 0.22) {
            const top = gy(x) - 8 - h2(x, seed + 1) * 26;
            mk.span(x, gy(x), top, M_BASE);
            if (h2(x, seed + 2) < 0.5) mk.line(x, top + 6, x + (h2(x, seed + 3) < 0.5 ? -3 : 3), top + 2, 1, M_BASE);
          }
        }
      if (L === 2)
        cells(c, 34, 30, seed, (x, r) => {
          if (r() < 0.06) {
            const g = gy(x) + 1;
            mk.rect(x - 6, g - 60, 12, 60, M_BASE);
            mk.rect(x - 9, g - 64, 18, 5, M_BASE);
            for (let k = 0; k < 18; k += 4) if (r() < 0.6) mk.rect(x - 9 + k, g - 67, 2, 3, M_BASE);
            mk.rect(x - 1, g - 50, 2, 4, M_DARK);
          } else if (r() < 0.85) deadTree(mk, x, gy(x) + 1, 40 + r() * 50, r, 2 + Math.floor(r() * 2), 0);
        });
      if (L === 3)
        cells(c, 80, 60, seed, (x, r) => {
          const v = r();
          if (v < 0.55) {
            const g = gy(x) + 2;
            const w = 6 + r() * 5;
            mk.curve(x, g, x + (r() - 0.5) * 20, g - 120, x + (r() - 0.5) * 30, -10, w, w - 2, M_BASE);
            mk.curve(x - w, g, x - w * 2, g - 4, x - w * 3, g + 2, 3, 2, M_BASE);
            mk.curve(x + w, g, x + w * 2, g - 5, x + w * 3, g + 2, 3, 2, M_BASE);
            for (let k = 0; k < 3; k++) {
              const y = g - 50 - r() * 80;
              const d = r() < 0.5 ? -1 : 1;
              mk.curve(x, y, x + d * 14, y - 6, x + d * (24 + r() * 16), y - 18 - r() * 14, 3, 1, M_BASE);
            }
          } else if (v < 0.7) mk.line(x - 30, gy(x) - 2, x + 20, gy(x) - 4, 5, M_BASE);
        });
      break;

    case 's':
      if (L === 0) {
        // Snow on the high ground, and the aurora's curtains in the sky.
        for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) {
          const top = gy(x);
          const hh = BASE_Y - top;
          const line = Math.min(top + 6 + 18 * fbm1(x / 7, seed + 3), BASE_Y - 108 + 16 * fbm1(x / 9, seed + 2));
          for (let y = top; y < line; y++) mk.set(x, y, M_LIGHT);
          if (hh > 64) mk.span(x, top, top + 1, M_LIGHT);
          const ay = 34 + 14 * Math.sin(x / 41) + 10 * fbm1(x / 30, seed);
          const len = 18 + 26 * fbm1(x / 23, seed + 5);
          for (let y = Math.round(ay); y < ay + len && y < top - 4; y++)
            if ((1 - (y - ay) / len) * fbm1(x / 12, seed + 9) > 0.16) mk.set(x, y, M_AUR);
        }
      }
      if (L === 1) {
        for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) mk.span(x, gy(x), gy(x) + 2, M_LIGHT);
        cells(c, 16, 10, seed, (x, r) => { if (r() < 0.6) pine(mk, x, gy(x) + 2, 10 + r() * 12, 3 + r() * 2, r() < 0.5); });
      }
      if (L === 2) {
        for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) mk.span(x, gy(x), gy(x) + 1, M_LIGHT);
        cells(c, 30, 20, seed, (x, r) => {
          const v = r();
          if (v < 0.12) mk.tri(x - 4, x + 4, gy(x) + 1, x + (r() - 0.5) * 4, gy(x) - 30 - r() * 30, M_LIGHT);
          else if (v < 0.8) pine(mk, x, gy(x) + 2, 26 + r() * 26, 6 + r() * 3, true);
        });
      }
      if (L === 3) {
        for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) mk.span(x, gy(x), gy(x) + 2, M_LIGHT);
        cells(c, 70, 40, seed, (x, r) => {
          const v = r();
          if (v < 0.45) pine(mk, x, gy(x) + 2, 60 + r() * 50, 14 + r() * 6, true);
          else if (v < 0.7) mk.ell(x, gy(x) + 2, 14 + r() * 14, 5 + r() * 4, M_LIGHT, true);
        });
      }
      break;

    case 'm':
      if (L === 0)
        cells(c, 90, 40, seed, (x, r) => {
          const v = r();
          if (v < 0.4) mk.ell(x, gy(x) + 2, 14 + r() * 20, 6 + r() * 8, M_BASE, true);
          else if (v < 0.6) deadTree(mk, x, gy(x) + 1, 8 + r() * 8, r, 1, 0);
          else if (v < 0.7) for (let k = 0; k < 4; k++) mk.rect(x + k * 4, gy(x) - 4 - (k % 2) * 2, 2, 5 + (k % 2) * 2, M_LIGHT);
        });
      if (L === 1)
        cells(c, 80, 50, seed, (x, r) => {
          if (r() < 0.6) {
            const g = gy(x) + 2;
            const rx = 18 + r() * 22;
            const ry = 8 + r() * 10;
            mk.ell(x, g, rx, ry, M_BASE, true);
            if (r() < 0.6) {
              mk.rect(x - 3, g - 6, 6, 6, M_DARK);
              mk.rect(x - 4, g - 7, 8, 1, M_LIGHT);
              mk.span(x - 4, g, g - 7, M_LIGHT);
              mk.span(x + 3, g, g - 7, M_LIGHT);
            }
            if (r() < 0.4) mk.rect(x + rx * 0.3, g - ry - 5, 2, 6, M_LIGHT);
          }
        });
      if (L === 2)
        cells(c, 100, 60, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 1;
          if (v < 0.3) {
            for (let i = 0; i < 7; i++) {
              const a = (i / 7) * Math.PI * 2 + r();
              const back = Math.sin(a) < 0;
              const hh = (back ? 7 : 11) + r() * 4;
              const sx = Math.round(x + Math.cos(a) * 22 - 1);
              const sy = g - hh - (back ? 2 : 0);
              mk.rect(sx, sy, back ? 2 : 3, hh, M_LIGHT);
              if (!back) mk.set(sx + 2, sy, 0);
            }
          } else if (v < 0.6) {
            const hh = 14 + r() * 14;
            mk.rect(x - 2, g - hh, 5, hh, M_LIGHT);
            mk.set(x + 2, g - hh, 0);
          } else if (v < 0.75) deadTree(mk, x, g, 18 + r() * 14, r, 1, 0);
        });
      if (L === 3)
        cells(c, 30, 20, seed, (x, r) => {
          if (r() < 0.7) mk.ell(x, gy(x) + 2, 5 + r() * 8, 3 + r() * 4, M_ACC, true);
          if (r() < 0.25) for (let k = 0; k < 5; k++) mk.line(x, gy(x), x + (k - 2) * 2, gy(x) - 8 - r() * 8, 1, M_BASE);
        });
      break;

    case 'b':
      if (L === 0) cells(c, 120, 60, seed, (x, r) => { if (r() < 0.45) ribcage(mk, x, gy(x) + 1, 30 + r() * 30, 12 + r() * 12, 1, r); });
      if (L === 1)
        cells(c, 110, 90, seed, (x, r) => {
          const v = r();
          if (v < 0.45) ribcage(mk, x, gy(x) + 2, 50 + r() * 50, 22 + r() * 22, 2, r);
          else if (v < 0.7) skull(mk, x, gy(x) + 2, 1 + r() * 0.6, r);
        });
      if (L === 2)
        cells(c, 90, 100, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.3) ribcage(mk, x, g, 80 + r() * 60, 50 + r() * 40, 3, r);
          else if (v < 0.65) {
            const d = r() < 0.5 ? -1 : 1;
            const hh = 20 + r() * 30;
            mk.curve(x, g, x + d * hh * 0.1, g - hh, x + d * hh * 0.6, g - hh * 1.1, 4, 1, M_LIGHT);
          } else if (v < 0.75) mk.ell(x, g - 2, 6, 3, M_LIGHT);
        });
      if (L === 3)
        cells(c, 50, 40, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.3) {
            mk.line(x, g, x + 16, g - 4, 3, M_LIGHT);
            mk.ell(x, g - 1, 3, 3, M_LIGHT);
            mk.ell(x + 16, g - 5, 3, 3, M_LIGHT);
          } else if (v < 0.45) {
            const d = r() < 0.5 ? -1 : 1;
            for (let k = 0; k < 3; k++) mk.curve(x + k * 8, g, x + k * 8 + d * 4, g - 30, x + k * 8 + d * 16, g - 34 - k * 4, 4, 1, M_LIGHT);
          }
        });
      break;

    case 'c':
      if (L === 1) {
        for (let x = c.lx0; x <= c.lx1; x++) if (fbm1(x / 14, seed) > 0.62) mk.set(x, gy(x) + 1 + (h2(x, seed) < 0.3 ? 1 : 0), M_GLOW);
        cells(c, 70, 20, seed, (x, r) => {
          if (r() < 0.4) {
            const g = gy(x) + 1;
            mk.tri(x - 10, x + 10, g, x, g - 9, M_BASE);
            mk.rect(x - 1, g - 9, 3, 1, M_GLOW);
            mk.rect(x - 2, g - 11, 5, 2, M_HALO);
          }
        });
      }
      if (L === 2)
        cells(c, 40, 20, seed, (x, r) => {
          if (r() < 0.6) {
            const g = gy(x) + 2;
            const hh = 14 + r() * 40;
            const lean = (r() - 0.5) * 10;
            mk.tri(x - 4 - hh * 0.1, x + 4 + hh * 0.1, g, x + lean, g - hh, M_BASE);
            mk.line(x + lean, g - hh + 1, x - 2 - hh * 0.05, g - 2, 1, M_HALO);
          }
        });
      if (L === 3) {
        for (let x = c.lx0; x <= c.lx1; x++) if (fbm1(x / 9, seed + 3) > 0.68) mk.set(x, gy(x) + 2, M_GLOW);
        cells(c, 60, 30, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.35) mk.ell(x, g, 10 + r() * 14, 6 + r() * 10, M_BASE, true);
          else if (v < 0.6) {
            mk.line(x, g, x + (r() - 0.5) * 6, g - 26 - r() * 20, 4, M_BASE);
            mk.line(x, g - 20, x + 8, g - 30, 2, M_BASE);
            mk.set(x, g - 6, M_GLOW);
          }
        });
      }
      break;

    case 't':
      if (L === 0) cells(c, 40, 20, seed, (x, r) => { if (r() < 0.5) briar(mk, x, gy(x) + 2, 12 + r() * 14, 2, r); });
      if (L === 1) {
        for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) if (h2(x, seed) < 0.3) mk.line(x, gy(x), x + (h2(x, seed + 1) - 0.5) * 6, gy(x) - 3 - h2(x, seed + 2) * 7, 1, M_BASE);
        cells(c, 26, 30, seed, (x, r) => {
          if (r() < 0.6) {
            const g = gy(x) + 2;
            const w = 8 + r() * 14;
            mk.curve(x - w, g, x, g - w * 1.4, x + w, g, 2, 2, M_BASE);
          }
        });
      }
      if (L === 2)
        cells(c, 46, 40, seed, (x, r) => {
          const v = r();
          if (v < 0.62) briar(mk, x, gy(x) + 2, 50 + r() * 70, 4 + r() * 3, r);
          else if (v < 0.7) {
            const y = gy(x) - 20 - r() * 30;
            mk.ell(x, y, 3, 3, M_HALO);
            mk.set(x, y, M_GLOW);
          }
        });
      if (L === 3)
        cells(c, 70, 60, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.5) {
            const w = 20 + r() * 30;
            mk.curve(x - w, g, x - w * 0.2, g - w * 1.8, x + w, g + 2, 5, 3, M_BASE);
            for (let k = 0; k < 8; k++) {
              const t = (k + 1) / 9;
              const px = (1 - t) * (1 - t) * (x - w) + 2 * (1 - t) * t * (x - w * 0.2) + t * t * (x + w);
              const py = (1 - t) * (1 - t) * g + 2 * (1 - t) * t * (g - w * 1.8) + t * t * (g + 2);
              mk.line(px, py, px + (k % 2 ? 4 : -4), py - 5, 1, M_BASE);
            }
          } else if (v < 0.75) briar(mk, x, g, 70 + r() * 60, 7, r);
        });
      break;

    case 'd':
      // Water to the horizon. What stands in it was the town.
      if (L < 3) for (let y = BASE_Y - 3 + L; y < BASE_Y + 30; y += 2) cells(c, 34, 24, seed + y, (x, r) => { if (r() < 0.6) mk.rect(x, y, 3 + r() * 20, 1, r() < 0.25 ? M_HALO : M_MASONRY); });
      if (L === 0) cells(c, 44, 20, seed, (x, r) => { if (r() < 0.7) drowned(mk, x, gy(x) + 1, 4 + r() * 4, 10 + r() * 22, (r() - 0.5) * 5, r); });
      if (L === 1) cells(c, 92, 30, seed, (x, r) => { if (r() < 0.6) drowned(mk, x, gy(x) + 2, 9 + r() * 5, 22 + r() * 30, (r() - 0.5) * 14, r); });
      if (L === 2)
        cells(c, 74, 40, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.3) drowned(mk, x, g, 14 + r() * 5, 30 + r() * 26, (r() - 0.5) * 22, r);
          else if (v < 0.55) {
            // A mast, its shrouds, and the bow still over the water.
            mk.line(x, g, x + 8, g - 46 - r() * 20, 2, M_BASE);
            mk.line(x - 8, g - 34, x + 20, g - 39, 1, M_BASE);
            mk.line(x + 7, g - 44, x + 26, g - 4, 1, M_BASE);
            mk.tri(x + 10, x + 38, g + 1, x + 37, g - 17, M_BASE);
          } else if (v < 0.75) for (let k = 0; k < 5; k++) mk.line(x + k * 8, g, x + k * 8 + (r() - 0.5) * 4, g - 8 - r() * 12, 3, M_BASE);
        });
      if (L === 3) cells(c, 26, 18, seed, (x, r) => { if (r() < 0.7) for (let k = 0; k < 7; k++) { const h = 10 + r() * 24; mk.curve(x + k * 2, gy(x) + 2, x + k * 2, gy(x) - h * 0.6, x + k * 2 + (r() - 0.3) * 12, gy(x) - h, 1, 1, M_BASE); } });
      break;

    case 'g':
      if (L === 0) cells(c, 26, 14, seed, (x, r) => { if (r() < 0.62) gibbet(mk, x, gy(x) + 1, 12 + r() * 12, r() < 0.5 ? -1 : 1, r); });
      if (L === 1)
        cells(c, 56, 30, seed, (x, r) => {
          const v = r();
          if (v < 0.55) gibbet(mk, x, gy(x) + 2, 30 + r() * 24, r() < 0.5 ? -1 : 1, r);
          else if (v < 0.8) deadTree(mk, x, gy(x) + 1, 18 + r() * 20, r, 2, 0);
        });
      if (L === 2)
        cells(c, 86, 50, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.5) gibbet(mk, x, g, 62 + r() * 34, r() < 0.5 ? -1 : 1, r);
          else if (v < 0.78) {
            // A breaking wheel on its post.
            const hh = 40 + r() * 24;
            mk.line(x, g, x, g - hh, 3, M_BASE);
            for (let a = 0; a < 80; a++) { const q = (a / 40) * Math.PI; mk.rect(x + Math.cos(q) * 19, g - hh + Math.sin(q) * 5, 2, 2, M_BASE); }
            for (const q of [0, 0.8, 1.6, 2.4]) mk.line(x - Math.cos(q) * 18, g - hh - Math.sin(q) * 5, x + Math.cos(q) * 18, g - hh + Math.sin(q) * 5, 1, M_BASE);
            mk.rect(x + 8, g - hh + 2, 2, 12 + r() * 9, M_LIGHT);
            mk.rect(x - 11, g - hh + 2, 2, 8 + r() * 9, M_LIGHT);
          }
        });
      if (L === 3)
        cells(c, 58, 50, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.3) for (let k = 0; k < 5; k++) { const h = 16 + r() * 30; mk.line(x + k * 8, g, x + k * 8 + (r() - 0.5) * 8, g - h, 3, M_BASE); mk.ell(x + k * 8, g - h, 3, 4, M_LIGHT); }
          else if (v < 0.55) gibbet(mk, x, g, 100 + r() * 30, r() < 0.5 ? -1 : 1, r);
        });
      break;

    case 'n':
      if (L === 0) cells(c, 20, 14, seed, (x, r) => {
        const g = gy(x) + 2;
        const v = r();
        if (v < 0.4) lancet(mk, x, g, 3 + Math.floor(r() * 3), 18 + r() * 24, r() < 0.4);
        else if (v < 0.8) { const h = 24 + r() * 46; mk.rect(x - 2, g - h, 4, h, M_BASE); mk.tri(x - 3, x + 2, g - h, x - 0.5, g - h - 16, M_BASE); }
      });
      if (L === 1) {
        // An arcade that runs the length of the land, whole bays of it fallen.
        for (let k = Math.floor(c.lx0 / 34) - 1; k <= Math.floor(c.lx1 / 34) + 1; k++) {
          if (h2(k, seed) < 0.22) continue;
          const x = k * 34 + 17;
          const g = gy(x) + 2;
          lancet(mk, x, g, 11, 44, h2(k, seed + 1) < 0.45);
          mk.rect(x - 18, g - 54, 4, 54, M_BASE);
          mk.tri(x - 19, x - 13, g - 54, x - 16, g - 70, M_BASE);
          if (h2(k, seed + 2) > 0.3) mk.rect(x - 14, g - 47, 30, 4, M_BASE);
        }
      }
      if (L === 2)
        cells(c, 96, 50, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.42) {
            lancet(mk, x, g, 18, 84 + r() * 16, r() < 0.5);
            for (const d of [-1, 1]) { mk.rect(x + d * 22 - 3, g - 92, 6, 92, M_BASE); mk.tri(x + d * 22 - 4, x + d * 22 + 4, g - 92, x + d * 22, g - 112, M_BASE); }
          } else if (v < 0.7) {
            // A flying buttress with nothing left to hold.
            mk.rect(x - 4, g - 78, 9, 78, M_BASE);
            mk.tri(x - 5, x + 5, g - 78, x, g - 98, M_BASE);
            mk.curve(x + 4, g - 62, x + 26, g - 60, x + 36, g - 18 - r() * 14, 5, 3, M_BASE);
          }
        });
      if (L === 3)
        cells(c, 62, 40, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.35) for (let k = 0; k < 9; k++) { const h = 6 + r() * 13; mk.rect(x + k * 4, g - h, 2, h, M_LIGHT); mk.set(x + k * 4, g - h - 2, M_WARM); mk.set(x + k * 4, g - h - 3, M_GLOW); }
          else if (v < 0.6) { const h = 60 + r() * 50; mk.rect(x - 6, g - h, 12, h, M_BASE); for (let i = 0; i < 12; i++) mk.span(x - 6 + i, g - h, g - h + h2(i + x, 3) * 12, 0); for (const d of [-3, 2]) mk.span(x + d, g - h + 16, g - 5, M_DARK); }
        });
      break;

    case 'a':
      if (L === 0) cells(c, 15, 12, seed, (x, r) => { if (r() < 0.8) flowering(mk, x, gy(x) + 2, 12 + r() * 12, r); });
      if (L === 1) cells(c, 34, 24, seed, (x, r) => { if (r() < 0.78) flowering(mk, x, gy(x) + 2, 28 + r() * 18, r); });
      if (L === 2)
        cells(c, 84, 50, seed, (x, r) => {
          const v = r();
          if (v < 0.62) flowering(mk, x, gy(x) + 2, 62 + r() * 30, r);
          else if (v < 0.8) ribcage(mk, x, gy(x) + 2, 44 + r() * 20, 22 + r() * 14, 2, r);
        });
      if (L === 3) {
        for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) if (h2(x, seed) < 0.6) mk.span(x, gy(x) - h2(x, seed + 1) * 3, gy(x) + 1, M_ACC);
        cells(c, 120, 70, seed, (x, r) => { if (r() < 0.5) flowering(mk, x, gy(x) + 3, 108 + r() * 26, r); });
      }
      break;

    case 'e':
      if (L === 0) cells(c, 70, 24, seed, (x, r) => { if (r() < 0.8) adrift(mk, x, 60 + r() * 66, 6 + r() * 13, r); });
      if (L === 1) {
        for (let x = c.lx0; x <= c.lx1; x++) if (fbm1(x / 12, seed) > 0.64) mk.set(x, gy(x) + 1, M_GLOW);
        cells(c, 58, 24, seed, (x, r) => {
          const v = r();
          if (v < 0.5) { const h = 34 + r() * 50; mk.tri(x - 5, x + 5, gy(x) + 2, x + (r() - 0.5) * 9, gy(x) - h, M_BASE); mk.span(x, gy(x) - h * 0.6, gy(x) - h * 0.2, M_GLOW); }
          else if (v < 0.8) adrift(mk, x, 84 + r() * 46, 9 + r() * 12, r);
        });
      }
      if (L === 2)
        cells(c, 88, 50, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.4) { const h = 70 + r() * 50; mk.tri(x - 11, x + 11, g, x + 3, g - h, M_BASE); let q = x; for (let y = g - h * 0.8; y < g - 4; y++) { q += (h2(y, x) - 0.5) * 1.8; mk.set(q, y, (Math.round(y) & 7) < 5 ? M_GLOW : M_HALO); } }
          else if (v < 0.7) { const d = r() < 0.5 ? -1 : 1; for (let k = 0; k < 4; k++) mk.curve(x + k * 10, g, x + k * 10 - d * 14, g - 42 - k * 7, x + k * 10 + d * 14, g - 64 - k * 8, 6, 1, M_BASE); }
          else if (v < 0.85) adrift(mk, x, 76 + r() * 40, 16 + r() * 12, r);
        });
      if (L === 3) cells(c, 66, 44, seed, (x, r) => { const g = gy(x) + 2; const v = r(); if (v < 0.4) for (let k = 0; k < 4; k++) mk.tri(x + k * 9 - 5, x + k * 9 + 6, g, x + k * 9 + (r() - 0.5) * 14, g - 14 - r() * 34, M_BASE); else if (v < 0.55) mk.rect(x, g - 1, 22, 1, M_GLOW); });
      break;

    case 'h':
      if (L === 0)
        cells(c, 16, 16, seed, (x, r) => {
          const g = gy(x) + 1;
          const v = r();
          if (v < 0.75) {
            const w = 8 + Math.floor(r() * 10);
            const hh = 14 + r() * 40 * (0.4 + fbm1(x / 200, seed));
            // Broken along the top, and darker than the mountains it stands before.
            for (let i = 0; i < w; i++) mk.span(x + i, g - hh + (h2(x + i, seed + 4) < 0.5 ? h2(x + i, seed + 5) * hh * 0.3 : 0), g, M_CLIFF);
            if (r() < 0.15) mk.set(x + 2 + Math.floor(r() * (w - 4)), g - hh * 0.5, M_GLOW);
          } else if (v < 0.9) {
            const hh = 40 + r() * 40;
            mk.rect(x, g - hh, 4, hh, M_CLIFF);
            if (r() < 0.6) mk.tri(x - 1, x + 4, g - hh, x + 1.5, g - hh - 10, M_CLIFF);
          }
        });
      if (L === 1) {
        // The outer walls: crenellated, broken in places, round towers.
        for (let x = c.lx0 - 1; x <= c.lx1 + 1; x++) {
          const broken = fbm1(x / 40, seed) > 0.62;
          const wall = broken ? 4 + fbm1(x / 6, seed + 1) * 10 : 26;
          const top = gy(x) - wall;
          mk.span(x, gy(x), top, M_BASE);
          if (!broken && ((x >> 2) & 1) === 0) mk.span(x, top, top - 3, M_BASE);
        }
        cells(c, 90, 20, seed, (x, r) => { if (r() < 0.6) tower(mk, x, gy(x) + 1, 12 + Math.floor(r() * 6), 40 + r() * 24, r, 0.15); });
      }
      if (L === 2)
        cells(c, 80, 40, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.45) tower(mk, x, g, 18 + Math.floor(r() * 10), 60 + r() * 60, r, 0.1);
          else if (v < 0.7) {
            // A standing arch of a fallen hall.
            const w = 30 + r() * 20;
            mk.rect(x, g - 40, 6, 40, M_BASE);
            mk.rect(x + w, g - 30 - r() * 14, 6, 44, M_BASE);
            mk.curve(x + 3, g - 40, x + w / 2 + 3, g - 62, x + w + 3, g - 40, 5, 5, M_BASE);
          }
        });
      if (L === 3)
        cells(c, 60, 40, seed, (x, r) => {
          const v = r();
          const g = gy(x) + 2;
          if (v < 0.35) {
            for (let k = 0; k < 5; k++) mk.ell(x + (r() - 0.5) * 30, g, 5 + r() * 8, 3 + r() * 6, M_BASE, true);
          } else if (v < 0.6) {
            const hh = 30 + r() * 50;
            mk.rect(x - 4, g - hh, 9, hh, M_BASE);
            mk.rect(x - 6, g - 4, 13, 4, M_BASE);
            for (let i = 0; i < 9; i++) mk.span(x - 4 + i, g - hh, g - hh + h2(i + x, 3) * 8, 0);
            mk.span(x - 2, g - hh + 10, g - 6, M_DARK);
            mk.span(x + 2, g - hh + 10, g - 6, M_DARK);
          } else if (v < 0.68) {
            // A fallen crowned head.
            mk.ell(x, g - 8, 10, 9, M_LIGHT);
            mk.rect(x - 10, g - 20, 20, 4, M_LIGHT);
            for (let k = 0; k < 5; k++) mk.tri(x - 10 + k * 5, x - 7 + k * 5, g - 20, x - 8.5 + k * 5, g - 25, M_LIGHT);
            mk.rect(x - 5, g - 10, 3, 2, M_DARK);
            mk.rect(x + 3, g - 10, 3, 2, M_DARK);
          }
        });
      break;
  }

  // Fixed landmarks of this biome on this layer.
  for (const lm of LANDMARKS) {
    if (lm.layer !== L) continue;
    const x = Math.round(layerXForCol(lm.col, LAYERS[L], viewW, tile));
    if (x < c.lx0 - LM_W || x > c.lx1 + LM_W) continue;
    paintLandmark(c, lm, x);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Shading

function shadeAt(mask: Uint8Array, w: number, i: number, x: number, y: number, pal: LayerPalette): number {
  const v = mask[i];
  const up = y > 0 ? mask[i - w] : 0;
  const left = mask[i - 1];
  switch (v) {
    case M_BASE:
    case M_DARK:
    case M_ACC: {
      if (v === M_BASE && (up === 0 || up === M_AUR || up === M_HALO)) return pal.rim;
      if (v === M_BASE && (left === 0 || left === M_AUR) && bayer(x, y) < 0.5) return pal.rim;
      if (v === M_ACC && (up === 0 || up === M_AUR)) return mix(pal.acc, pal.rim, 0.45);
      if (v === M_ACC && mask[i + w] !== M_ACC && bayer(x, y) < 0.6) return pal.accDark;
      if (v === M_ACC && (left === 0 || left === M_AUR) && bayer(x, y) < 0.5) return mix(pal.acc, pal.rim, 0.3);
      if (v === M_ACC && mask[i + 1] === M_ACC && mask[i + w + 1] !== M_ACC && bayer(x, y) < 0.3) return pal.accDark;
      return v === M_DARK ? pal.dark : v === M_ACC ? pal.acc : pal.base;
    }
    case M_LIGHT:
      if (up !== M_LIGHT && up !== M_DARK) return pal.lightRim;
      if (mask[i + 1] !== M_LIGHT) return mix(pal.light, pal.base, 0.45);
      if (mask[i + 2] !== M_LIGHT && bayer(x, y) < 0.5) return mix(pal.light, pal.base, 0.25);
      return pal.light;
    case M_SHADE: return mix(pal.light, pal.dark, up === M_SHADE ? 0.52 : 0.34);
    case M_LEAF: return mix(pal.acc, pal.glow, up === M_LEAF ? 0.16 : 0.35);
    case M_CRAG: return mix(pal.base, pal.rim, 0.54);
    case M_CLIFF: return mix(pal.dark, pal.base, 0.42);
    case M_MASONRY: return mix(pal.rim, pal.base, 0.57);
    case M_CLOUD: return mix(pal.dark, 0x302141, 0.45);
    case M_SUNLIT: return mix(pal.base, pal.glow, 0.36);
    case M_GLOW:
      return pal.glow;
    case M_PETAL: return mix(pal.acc, pal.base, 0.4);
    case M_BLOOM: return mix(pal.acc, pal.base, 0.62);
    case M_BLOOM + 1: return mix(pal.acc, pal.base, 0.34);
    case M_BLOOM + 2: return mix(pal.acc, pal.rim, 0.06);
    case M_BLOOM + 3: return mix(pal.acc, pal.rim, 0.42);
    case M_COLD: return mix(pal.base, bayer(x, y) < 0.3 ? 0x9ad8ff : 0x4a7ad8, 0.74);
    case M_WARM: return mix(pal.base, bayer(x, y) < 0.3 ? 0xffe2a0 : 0xe89a3c, 0.78);
    case M_HALO:
      return pal.halo;
    case M_AUR:
      return pal.aur;
  }
  return -1;
}

/**
 * Paints one layer tile into RGBA bytes (TILE_W x TILE_H; transparent where the sky shows). Pure and deterministic:
 * the same layer, index, biomes, view width and tile size always give the same bytes.
 */
/**
 * The form of a hill or a mountain's side (T-170): slopes that catch the light and slopes that turn from it, long and
 * steep far off, low and rolling near, in flat tones with a hard edge between them.
 */
function relief(x: number, y: number, layer: number, tones: readonly number[]): number {
  const steep = layer < 2;
  const u = steep ? x + (y - 60) * 0.85 : x * 0.42 + y * 2.6;
  const v = steep ? x - (y - 60) * 0.7 : x * 0.42 - y * 2.2;
  const a = wave(0, u, steep ? 15 : 24, 811 + layer) * 0.6 + wave(1, v, steep ? 11 : 19, 823 + layer) * 0.4 + (wave(2, x * 0.2 + y * 1.7, 1, 829) - 0.5) * 0.12;
  return tones[a > 0.68 ? 0 : a > 0.57 ? 1 : a < 0.27 ? 4 : a < 0.38 ? 3 : 2];
}
const tonesOf = (pal: LayerPalette): readonly number[] => [mix(pal.base, pal.rim, 0.24), mix(pal.base, pal.rim, 0.11), pal.base, mix(pal.base, pal.dark, 0.24), mix(pal.base, pal.dark, 0.5)];

/**
 * Three lines of noise, remembered. A tile asks for the same few thousand values fifty thousand times over; each is worked
 * out once, at a tenth of a pixel, and kept until its place in the ring is wanted for another.
 */
const RING = 16384;
const kept = [0, 1, 2].map(() => ({ at: new Int32Array(RING).fill(-2147483648), scale: 0, seed: 0, value: new Float32Array(RING) }));
function wave(line: number, x: number, scale: number, seed: number): number {
  const w = kept[line], q = Math.round(x * 10), k = q & (RING - 1);
  if (w.scale !== scale || w.seed !== seed) { w.at.fill(-2147483648); w.scale = scale; w.seed = seed; }
  if (w.at[k] !== q) { w.at[k] = q; w.value[k] = noise1(q / 10 / scale, seed); }
  return w.value[k];
}

/** How much of its own strength a light in the sky keeps: these are veils, the night shows through them. */
const VEIL = new Float32Array(256).fill(1);
VEIL[M_HALO] = 0.2;
VEIL[M_AUR] = 0.24;

/** Mist in seven sheets, their edges drifting: `t` 0 to 1 becomes a share of the mist's colour (T-170). */
const sheet = (t: number, drift: number): number => Math.max(0, Math.min(1, Math.round(t * 7 + drift) / 7));

export function paintTile(layer: number, index: number, biomeAt: (col: number) => string, viewW = 384, tile = 16): Uint8ClampedArray {
  const job = startTile(layer, index, biomeAt, viewW, tile);
  while (!stepTile(job, TILE_W));
  return job.out;
}

/** A tile on its way: its lands' shapes first, one to a step, and then its columns from the left. */
interface TileJob { layer: number; index: number; viewW: number; tile: number; mixes: BiomeMix[]; todo: string[]; masks: Map<string, Uint8Array>; x: number; out: Uint8ClampedArray }

function startTile(layer: number, index: number, biomeAt: (col: number) => string, viewW: number, tile: number): TileJob {
  const f = LAYERS[layer];
  const lx0 = index * TILE_W;
  // Which biome each column shows, and the cross-fade.
  const mixes: BiomeMix[] = [];
  const used = new Set<string>();
  for (let x = 0; x < TILE_W; x++) {
    const m = biomeMix(colForLayerX(lx0 + x, f, viewW, tile), biomeAt);
    mixes.push(m);
    used.add(m.a);
    if (m.t > 0) used.add(m.b);
  }
  return { layer, index, viewW, tile, mixes, todo: [...used], masks: new Map(), x: 0, out: new Uint8ClampedArray(TILE_W * TILE_H * 4) };
}

/** Goes on with a tile, by one land's shapes or by so many columns; true once it is whole. */
function stepTile(job: TileJob, columns: number): boolean {
  const { layer, mixes, masks, out } = job;
  const lx0 = job.index * TILE_W;
  const lx1 = lx0 + TILE_W - 1;
  const b = job.todo.pop();
  if (b !== undefined) {
    const mk = new Mask(lx0 - 1);
    const gy = (x: number) => Math.round(BASE_Y - heightAt(b, layer, x));
    paintBiome({ mk, layer, biome: b, lx0, lx1, gy }, job.viewW, job.tile);
    masks.set(b, mk.m);
    return false;
  }
  const end = Math.min(TILE_W, job.x + columns);
  let tonesA: readonly number[] = [], tonesB: readonly number[] = [], of = '';
  for (let x = job.x; x < end; x++) {
    const m = mixes[x];
    const ax = lx0 + x;
    const mkA = masks.get(m.a) as Uint8Array;
    const mkB = masks.get(m.b) ?? mkA;
    const palA = palOf(m.a, layer);
    const palB = palOf(m.b, layer);
    if (of !== m.a + m.b) { of = m.a + m.b; tonesA = tonesOf(palA); tonesB = tonesOf(palB); }
    const cA = COLORS[m.a];
    const cB = COLORS[m.b];
    const mistA = m.a === 'm' && layer > 0 ? BASE_Y - 24 - layer * 6 - 10 * fbm1(ax / 50, 71 + layer) : -99;
    const mistB = m.b === 'm' && layer > 0 ? BASE_Y - 24 - layer * 6 - 10 * fbm1(ax / 50, 71 + layer) : -99;
    const drift = fbm1(ax / 26, 311 + layer) * 1.6 - 0.8;
    // One land at a pixel: its colour, and how solid it is. The fog, the haze and the mist are veils laid over it.
    let alpha = 0;
    const look = (mk: Uint8Array, pal: LayerPalette, tones: readonly number[], c: BiomeColors, mist: number, y: number): number => {
      const i = y * MW + x + 1;
      const v = mk[i];
      let col = v ? shadeAt(mk, MW, i, ax, y, pal) : -1;
      if (v === M_BASE && col === pal.base) col = relief(ax, y, layer, tones);
      alpha = 1;
      if (col >= 0) {
        alpha = VEIL[v];
        // Ground fog: the low land fades into mist, sheet by sheet.
        if ((v === M_BASE || v === M_ACC || v === M_DARK) && y > BASE_Y - c.fogH) {
          const t = Math.min(1, (y - (BASE_Y - c.fogH)) / c.fogH) * c.fogK * (layer === 3 ? 0.5 : 1);
          col = mix(col, pal.fog, sheet(t, drift));
        }
        // The Moor's mist banks drift through the middle distance.
        if (mist > 0 && v !== M_GLOW && v !== M_HALO && Math.abs(y - mist) < 5) col = mix(col, pal.mist, Math.abs(y - mist) < 2.5 ? 0.3 : 0.16);
        return col;
      }
      if (layer === 0 && y > BASE_Y - c.hazeH) {
        // The far layer's horizon haze (the Wastes' red glow, the town's warmth, Frostfell's cold).
        alpha = sheet((y - (BASE_Y - c.hazeH)) / c.hazeH, drift) * c.hazeK;
        return pal.haze;
      }
      if (mist > 0 && layer === 1 && y > BASE_Y - 40) {
        alpha = sheet((y - (BASE_Y - 40)) / 40, drift) * 0.3;
        return pal.mist;
      }
      alpha = 0;
      return 0;
    };
    for (let y = 0; y < TILE_H; y++) {
      let col = look(mkA, palA, tonesA, cA, mistA, y);
      let a = alpha;
      // At a pass one land dissolves into the next.
      if (m.t > 0) {
        const colB = look(mkB, palB, tonesB, cB, mistB, y);
        const b = alpha;
        const sum = a * (1 - m.t) + b * m.t;
        if (sum > 0) col = mix(col, colB, (b * m.t) / sum);
        a = sum;
      }
      if (a <= 0) continue;
      const o = (y * TILE_W + x) * 4;
      out[o] = (col >> 16) & 255;
      out[o + 1] = (col >> 8) & 255;
      out[o + 2] = col & 255;
      out[o + 3] = Math.round(a * 255);
    }
  }
  job.x = end;
  return end >= TILE_W;
}

// ---------------------------------------------------------------------------------------------------------------
// The Hollow Crown's citadel: one sprite, painted at a few sizes, that grows nearer along the ruins.

export const CITADEL = { col: 5096, start: 4300, factor: 0.015, w: 240, h: 190 };
export const CITADEL_SCALES: readonly number[] = [0.34, 0.46, 0.6, 0.76, 0.92];

/** Paints the citadel at a scale into RGBA bytes; returns its size too. */
export function paintCitadel(s: number): { w: number; h: number; data: Uint8ClampedArray } {
  const W = Math.ceil(CITADEL.w * s) + 2;
  const H = Math.ceil(CITADEL.h * s) + 2;
  const mk = new Mask(0, W, H);
  const r = rngOf(4242);
  const X = (v: number) => 1 + v * s;
  const Y = (v: number) => H - 1 - (CITADEL.h - v) * s;
  // The rock it stands on.
  mk.ell(X(120), Y(190), 120 * s, 26 * s, M_BASE, true);
  // The outer wall and its broken towers.
  mk.rect(X(24), Y(140), 192 * s, 50 * s, M_BASE);
  for (let i = 24; i < 216; i += 8) if (r() < 0.8) mk.rect(X(i), Y(146), 4 * s, 6 * s, M_BASE);
  for (const tx of [14, 58, 172, 208]) {
    const th = 70 + r() * 30;
    mk.rect(X(tx), Y(190 - th), 18 * s, th * s, M_BASE);
    for (let i = 0; i < 18; i++) if (r() < 0.4) mk.rect(X(tx + i), Y(190 - th), Math.max(1, s), (4 + r() * 10) * s, 0);
    mk.rect(X(tx + 7), Y(190 - th + 18), Math.max(1, 3 * s), Math.max(1, 4 * s), r() < 0.5 ? M_GLOW : M_DARK);
  }
  // The keep.
  mk.rect(X(74), Y(70), 92 * s, 120 * s, M_BASE);
  // The crown: five great spikes, the fourth broken, a band of lit gems.
  const spikes: [number, number][] = [[78, 36], [99, 26], [120, 62], [141, 12], [162, 36]];
  for (const [sx, sh] of spikes) mk.tri(X(sx - 10), X(sx + 10), Y(72), X(sx), Y(72 - sh), M_BASE);
  mk.line(X(141), Y(60), X(150), Y(58), Math.max(1, 2 * s), 0);
  mk.rect(X(74), Y(76), 92 * s, Math.max(1, 3 * s), M_LIGHT);
  for (let i = 0; i < 5; i++) mk.rect(X(80 + i * 20), Y(75), Math.max(1, 2 * s), Math.max(1, 2 * s), M_GLOW);
  // The central spire and its tall window.
  mk.rect(X(116), Y(20), 8 * s, 60 * s, M_BASE);
  mk.tri(X(114), X(126), Y(20), X(120), Y(0), M_BASE);
  mk.rect(X(119), Y(30), Math.max(1, 2 * s), Math.max(2, 8 * s), M_GLOW);
  // The great gate, dark, and a few lit windows.
  mk.rect(X(110), Y(160), 20 * s, 30 * s, M_DARK);
  for (let i = 0; i < 6; i++) mk.rect(X(84 + r() * 70), Y(90 + r() * 50), Math.max(1, 2 * s), Math.max(1, 3 * s), r() < 0.5 ? M_GLOW : M_DARK);
  // A crack down the keep.
  let cx = 100;
  for (let y = 70; y < 150; y += 2) {
    cx += (r() - 0.5) * 3;
    mk.set(X(cx), Y(y), M_DARK);
  }
  const pal = paletteFor('h', 1);
  const data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      let col = shadeAt(mk.m, W, i, x, y, pal);
      if (col < 0) continue;
      if (mk.m[i] === M_BASE && y > H * 0.75) col = mix(col, pal.fog, sheet((y - H * 0.75) / (H * 0.25), 0) * 0.5);
      const o = i * 4;
      data[o] = (col >> 16) & 255;
      data[o + 1] = (col >> 8) & 255;
      data[o + 2] = col & 255;
      data[o + 3] = 255;
    }
  return { w: W, h: H, data };
}

/** Which citadel size shows when the screen centre is at a column, or -1 before its ruins begin. */
export function citadelScaleIndex(centerCol: number): number {
  if (centerCol < CITADEL.start) return -1;
  const t = Math.max(0, Math.min(1, (centerCol - CITADEL.start) / (CITADEL.col - CITADEL.start)));
  return Math.min(CITADEL_SCALES.length - 1, Math.floor(t * CITADEL_SCALES.length));
}

/** The citadel's screen x (its centre) for a camera. */
export function citadelScreenX(camX: number, viewW: number, tile: number): number {
  return (CITADEL.col * tile + tile / 2 - camX - viewW / 2) * CITADEL.factor + viewW / 2;
}

// ---------------------------------------------------------------------------------------------------------------
// Browser side: tile cache and drawing

type Surface = HTMLCanvasElement;

const cache = new Map<string, Surface>();
const citadels: (Surface | null)[] = [];
let cacheKey = '';

function toCanvas(data: Uint8ClampedArray, w: number, h: number): Surface {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const cx = cv.getContext('2d') as CanvasRenderingContext2D;
  const img = cx.createImageData(w, h);
  img.data.set(data);
  cx.putImageData(img, 0, 0);
  return cv;
}

// A fixed moon above moving ridges. The sky dissolves between two paintings
// at a pass, so there is never a second moon at the edge of a scrolling tile.
const SKY: Record<string, [number, number, number]> = {
  r: [0x25204e, 0x905079, 0xffac71],
  f: [0x172440, 0x525576, 0xbb8290],
  s: [0x102551, 0x306087, 0x8fdfd8],
  m: [0x142538, 0x36585e, 0xdaa776],
  b: [0x24203a, 0x655167, 0xe49b77],
  c: [0x291731, 0x842d43, 0xff863c],
  t: [0x211747, 0x683478, 0xe07b99],
  h: [0x19183d, 0x544274, 0xf5a983],
  d: [0x06202c, 0x17525a, 0x62c8b8],
  g: [0x2a0c18, 0x7a2426, 0xff7a3c],
  n: [0x1a0f3e, 0x5a3494, 0xd68ad8],
  a: [0x2c1640, 0xa04a72, 0xffb6b4],
  e: [0x07040c, 0x1c0a14, 0x5c2018],
};
/** The moon keeps its place and changes its mind: bone over the old lands, sick over the far ones. [lit, low, rim, halo] */
const MOON: Record<string, [number, number, number, number]> = {
  d: [0xd8fff0, 0x9fe0d0, 0xc0f4e4, 0x7fe8d8],
  g: [0xff8a5a, 0xd84a30, 0xffa070, 0xff5a30],
  n: [0xf4e4ff, 0xd0aef8, 0xe8d0ff, 0xc890ff],
  a: [0xffece6, 0xffb8bc, 0xffd8d4, 0xff9aa8],
};
const SKY_H = 228;

export function paintRoadSky(biome: string, width: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * SKY_H * 4);
  paintSkyColumns(out, biome, width, 0, width);
  return out;
}

/** Columns `from` to `to` of a sky; the stars come with the last of them. */
function paintSkyColumns(out: Uint8ClampedArray, biome: string, width: number, from: number, to: number): void {
  const [night, dusk, light] = SKY[biomeKey(biome)];
  const moon = Math.round(width * 0.55);
  const put = (x: number, y: number, color: number) => {
    if (x < 0 || x >= width || y < 0 || y >= SKY_H) return;
    const i = (y * width + x) * 4;
    out[i] = color >> 16;
    out[i + 1] = (color >> 8) & 255;
    out[i + 2] = color & 255;
    out[i + 3] = 255;
  };
  const ramp = [0x0a0b11, night, dusk, light];
  const [lit, low, limb, halo] = MOON[biome] ?? [0xfff2c2, 0xffd692, 0xffe4ac, 0xffc387];
  for (let x = from; x < to; x++) {
    const dx = x - moon;
    for (let y = 0; y < SKY_H; y++) {
      const dy = y - 121;
      const d = Math.sqrt(dx * dx + dy * dy);
      const grain = bayer(x, y);
      const v = Math.min(2.99, Math.max(0, (y - 30) / 51));
      const k = Math.floor(v);
      let col = mix(ramp[k], ramp[k + 1], Math.min(1, Math.round((v - k) * 14 + (grain - 0.5) * 0.3) / 14));
      if (d < 86) {
        const glow = Math.pow(1 - d / 86, 3);
        col = mix(col, halo, Math.round(glow * 24) / 24);
        if (Math.abs(d - 26) < 0.46 && grain < 0.58) col = mix(col, 0xffdf9d, 0.35);
        if (biome === 'e') {
          // The Last Dark has no moon. Something stands in front of the sun and does not move on.
          const a = Math.atan2(dy, dx);
          const ray = 31 + 22 * Math.abs(Math.sin(a * 5 + Math.sin(a * 3) * 0.8)) ** 6 + 5 * Math.sin(a * 11) ** 2;
          const k = 1 - (d - 30) / (ray - 24);
          if (d > 30 && k > 0) {
            const v = k * 4 + (grain - 0.5) * 1.5;
            col = v > 3.3 ? 0xfff4d0 : v > 2.3 ? 0xffc860 : v > 1.3 ? 0xe8702c : v > 0.5 ? 0x8a2a20 : col;
          }
          if (d <= 30) col = d > 29 ? 0xfff6dc : 0x020104;
        } else if (d <= 19) {
          const shade = (dx - 8) ** 2 + (dy + 6) ** 2 < 17 ** 2;
          col = shade ? mix(col, night, 0.68) : dy < 5 ? lit : low;
          if (d > 18) col = limb;
        }
      }
      put(x, y, col);
    }
  }
  if (to < width) return;
  const r = rngOf(1889);
  for (let i = 0; i < width * 0.62; i++) {
    const x = Math.floor(r() * width);
    const y = Math.floor(36 + r() * 106);
    if ((x - moon) ** 2 + (y - 121) ** 2 < (biome === 'e' ? 58 : 27) ** 2) continue;
    if (i % 16 === 0) {
      for (let j = -2; j <= 2; j++) put(x, y + j, 0xc0959e);
      put(x - 1, y, 0xe7afb1);
      put(x + 1, y, 0xe7afb1);
      put(x, y, 0xffefc1);
    } else put(x, y, i % 4 ? mix(dusk, 0xffe7c2, 0.32) : 0xfad8bb);
  }
}

const skies = new Map<string, Surface>();

/** Forgets every painted tile (e.g. when the land's biomes change). */
export function clearRoadBackdrop(): void {
  cache.clear();
  ahead = null;
  skies.clear();
  dawning = null;
  citadels.length = 0;
}

/** At most this many tiles are painted per frame; the rest come on the next frames. */
const BUILD_PER_FRAME = 3;
/** Columns of the next tile painted in one frame, while nothing is waited for. */
const SLICE = 40;
let ahead: TileJob | null = null;
/** The next land's sky, painted ahead in the same way: how far off it is looked for, in map columns, and how much a frame. */
const SKY_AHEAD = 40;
const SKY_SLICE = 24;
let dawning: { key: string; biome: string; out: Uint8ClampedArray; x: number } | null = null;

export interface RoadBackdropOpts {
  camX: number;
  groundY: number;
  viewW: number;
  viewH: number;
  time: number;
  biomeAt: (col: number) => string;
  tile: number;
  reduced: boolean;
}

/**
 * Draws the Wildlands' distance over the star sky: four parallax layers of painted tiles, the citadel, and a few
 * cheap animated specks (embers, snow, smoke, wisps; none when `reduced`).
 */
export function drawRoadBackdrop(ctx: CanvasRenderingContext2D, o: RoadBackdropOpts): void {
  const key = `${o.viewW}:${o.tile}`;
  if (key !== cacheKey) {
    clearRoadBackdrop();
    cacheKey = key;
  }
  let budget = BUILD_PER_FRAME;
  const top = Math.round(o.groundY) - BASE_Y;
  const centerCol = (o.camX + o.viewW / 2) / o.tile;
  const sky = biomeMix(centerCol, o.biomeAt);
  // The land one stands in and one to each side.
  const keepSky = (key: string, image: Surface) => {
    skies.delete(key);
    skies.set(key, image);
    if (skies.size > 3) skies.delete(skies.keys().next().value as string);
  };
  const drawSky = (b: string, alpha: number) => {
    const key = b + o.viewW;
    let image = skies.get(key);
    if (!image) {
      image = toCanvas(paintRoadSky(b, o.viewW), o.viewW, SKY_H);
      budget--;
    }
    keepSky(key, image);
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, 0, top + BASE_Y - SKY_H);
    ctx.globalAlpha = 1;
  };
  drawSky(sky.a, 1);
  if (sky.t > 0) drawSky(sky.b, sky.t);
  const get = (L: number, idx: number): Surface | null => {
    const k = `${L}:${idx}`;
    const hit = cache.get(k);
    if (hit) {
      cache.delete(k);
      cache.set(k, hit);
      return hit;
    }
    if (budget <= 0) return null;
    budget--;
    // Wanted now: what is left of it is painted at once.
    const job = ahead?.layer === L && ahead.index === idx ? ahead : startTile(L, idx, o.biomeAt, o.viewW, o.tile);
    if (job === ahead) ahead = null;
    while (!stepTile(job, TILE_W));
    return keep(job);
  };
  const keep = (job: TileJob): Surface => {
    const cv = toCanvas(job.out, TILE_W, TILE_H);
    cache.set(`${job.layer}:${job.index}`, cv);
    while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string);
    return cv;
  };
  // A brief, distant streak under the clouds, with a new bearing each time.
  const cycle = Math.floor((o.time + 9) / 17);
  const t = (o.time + 9) % 17;
  if (!o.reduced && t < 1.3) {
    const x = o.viewW * (0.12 + 0.56 * h2(cycle, 41)) + t * 84;
    ctx.fillStyle = '#fff1c8';
    for (let i = 0; i < 25; i++) {
      ctx.globalAlpha = Math.sin(t * Math.PI / 1.3) * (1 - i / 25) ** 2;
      ctx.fillRect(Math.round(x - i), Math.round(top + 19 + (84 * t - i) * 0.4), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
  const visible: [number, number][] = [];
  for (let L = 0; L < LAYERS.length; L++) {
    const off = o.camX * LAYERS[L];
    const i0 = Math.floor(off / TILE_W);
    const i1 = Math.floor((off + o.viewW - 1) / TILE_W);
    for (let i = i0; i <= i1; i++) {
      const cv = get(L, i);
      if (cv) ctx.drawImage(cv, Math.round(i * TILE_W - off), top);
    }
    visible.push([i0, i1]);
    if (L === 0) {
      drawFarLife(ctx, o, top, centerCol);
      drawCitadel(ctx, o, top, centerCol);
    }
  }
  // Under the near layer's tiles, its ground goes on down to the screen's foot.
  const bottom = top + TILE_H;
  if (bottom < o.viewH) {
    const m = biomeMix(centerCol, o.biomeAt);
    ctx.fillStyle = hexOf(paletteFor(m.t > 0.5 ? m.b : m.a, 3).fog);
    ctx.fillRect(0, bottom, o.viewW, o.viewH - bottom);
  }
  // Nothing to wait for: the neighbours are painted ahead of time, a slice to a frame, so walking never waits on a tile and
  // no single frame pays for a whole one (T-171).
  if (budget === BUILD_PER_FRAME && sky.t === 0 && !dawning) {
    const next = [SKY_AHEAD, -SKY_AHEAD].map((d) => biomeMix(centerCol + d, o.biomeAt).a).find((b) => !skies.has(b + o.viewW));
    if (next) dawning = { key: next + o.viewW, biome: next, out: new Uint8ClampedArray(o.viewW * SKY_H * 4), x: 0 };
  }
  if (budget === BUILD_PER_FRAME && dawning) {
    const to = Math.min(o.viewW, dawning.x + SKY_SLICE);
    paintSkyColumns(dawning.out, dawning.biome, o.viewW, dawning.x, to);
    dawning.x = to;
    if (to === o.viewW) { keepSky(dawning.key, toCanvas(dawning.out, o.viewW, SKY_H)); dawning = null; }
  } else if (budget === BUILD_PER_FRAME) {
    for (let L = 0; L < LAYERS.length && !ahead; L++) {
      const [i0, i1] = visible[L];
      const next = [i1 + 1, i0 - 1].find((i) => !cache.has(`${L}:${i}`));
      if (next !== undefined) ahead = startTile(L, next, o.biomeAt, o.viewW, o.tile);
    }
    if (ahead && stepTile(ahead, SLICE)) { keep(ahead); ahead = null; }
  }
  if (!o.reduced) drawSpecks(ctx, o, centerCol);
}

function hexOf(c: number): string {
  return `#${c.toString(16).padStart(6, '0')}`;
}

/** Smoke over the volcano, drawn just above the far layer. */
function drawFarLife(ctx: CanvasRenderingContext2D, o: RoadBackdropOpts, top: number, centerCol: number): void {
  if (o.reduced || Math.abs(centerCol - VOLCANO.col) > 260) return;
  const lx = Math.round(layerXForCol(VOLCANO.col, LAYERS[0], o.viewW, o.tile));
  const sx = lx - o.camX * LAYERS[0];
  const sy = top + BASE_Y - VOLCANO.craterH;
  if (sx < -80 || sx > o.viewW + 80) return;
  ctx.fillStyle = '#3a2a2c';
  for (let i = 0; i < 9; i++) {
    const t = (o.time * 0.08 + i / 9) % 1;
    const r = 3 + t * 14;
    ctx.globalAlpha = 0.55 * (1 - t);
    ctx.fillRect(Math.round(sx - r + Math.sin(i * 2.1 + o.time * 0.3) * 4 + t * 26), Math.round(sy - 4 - t * 90), Math.round(r * 2), Math.round(r * 1.4));
  }
  ctx.globalAlpha = 0.25 + 0.1 * Math.sin(o.time * 1.7);
  ctx.fillStyle = '#ff6a20';
  ctx.fillRect(Math.round(sx - 8), Math.round(sy - 3), 16, 2);
  ctx.globalAlpha = 1;
}

function drawCitadel(ctx: CanvasRenderingContext2D, o: RoadBackdropOpts, top: number, centerCol: number): void {
  const k = citadelScaleIndex(centerCol);
  if (k < 0) return;
  let cv = citadels[k];
  if (!cv) {
    const p = paintCitadel(CITADEL_SCALES[k]);
    cv = toCanvas(p.data, p.w, p.h);
    citadels[k] = cv;
  }
  const sx = Math.round(citadelScreenX(o.camX, o.viewW, o.tile) - cv.width / 2);
  if (sx > o.viewW || sx + cv.width < 0) return;
  // Past the Crown's last wall it sinks behind you (T-138).
  const fade = Math.min(1, (centerCol - CITADEL.start) / 60, (CITADEL.col + 130 - centerCol) / 90);
  if (fade <= 0) return;
  if (fade < 1) ctx.globalAlpha = fade;
  ctx.drawImage(cv, sx, top + BASE_Y - cv.height + 10);
  ctx.globalAlpha = 1;
}

/** A few drifting specks per biome: embers in the Wastes, snow in Frostfell, wisps in the Thornwood and the Moor. */
function drawSpecks(ctx: CanvasRenderingContext2D, o: RoadBackdropOpts, centerCol: number): void {
  const m = biomeMix(centerCol, o.biomeAt);
  const weight = (b: string) => (m.a === b ? 1 - m.t : 0) + (m.b === b && m.t > 0 ? m.t : 0);
  const W = o.viewW;
  const H = o.viewH;
  const t = o.time;
  // A little flock leads east, banking together and then gliding.
  const reach = weight('r');
  if (reach > 0) {
    const u = ((t * 11 + W * 0.27 - o.camX * 0.105) % (W + 120) + W + 120) % (W + 120);
    ctx.fillStyle = '#24142c';
    ctx.globalAlpha = reach;
    for (let i = 0; i < 5; i++) {
      const x = Math.round(u - 48 - 11 * i);
      const y = Math.round(o.groundY - 109 + 7 * Math.sin(t * 0.63 + i * 0.4) + (i % 2 ? -1 : 1) * i * 3);
      const flap = Math.round(Math.sin(t * 6.8 + i) * 1.25);
      ctx.fillRect(x, y, 1, 1);
      ctx.fillRect(x - 2, y + flap, 2, 1);
      ctx.fillRect(x + 1, y + flap, 2, 1);
    }
    ctx.globalAlpha = 1;
  }
  const ember = weight('c');
  if (ember > 0) {
    const n = Math.round(28 * ember);
    for (let i = 0; i < n; i++) {
      const sp = 10 + h2(i, 1) * 18;
      const y = H - ((t * sp + h2(i, 2) * H) % (H + 20));
      const x = (((h2(i, 3) * W * 1.5 - o.camX * 0.5 + Math.sin(t * 1.3 + i) * 8) % W) + W) % W;
      ctx.fillStyle = h2(i, 4) < 0.3 ? '#ffd070' : '#ff6a28';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  // The far lands' own weather: blossom, ash and cinders, and the light that leaks out of broken glass.
  const petals = weight('a');
  if (petals > 0) {
    const n = Math.round(46 * petals);
    for (let i = 0; i < n; i++) {
      const sp = 9 + h2(i, 11) * 15;
      const y = (t * sp + h2(i, 12) * H) % H;
      const x = (((h2(i, 13) * W * 1.5 - o.camX * (0.3 + h2(i, 14) * 0.5) - t * 16 + Math.sin(t * 1.1 + i) * 11) % W) + W) % W;
      ctx.fillStyle = i % 9 === 0 ? '#e0405c' : i % 2 ? '#ffd4d4' : '#f2a4b2';
      ctx.fillRect(Math.round(x), Math.round(y), Math.sin(t * 5 + i) > 0 ? 2 : 1, 1);
    }
  }
  const ash = weight('e') + weight('g') * 0.6;
  if (ash > 0) {
    const n = Math.round(34 * ash);
    for (let i = 0; i < n; i++) {
      const y = H - ((t * (7 + h2(i, 15) * 13) + h2(i, 16) * H) % (H + 10));
      const x = (((h2(i, 17) * W * 1.5 - o.camX * 0.45 + Math.sin(t * 0.7 + i) * 12) % W) + W) % W;
      ctx.fillStyle = i % 4 === 0 ? '#ff9a40' : '#5a3a3e';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  const motes = weight('n') + weight('d') * 0.7;
  if (motes > 0) {
    const n = Math.round(20 * motes);
    for (let i = 0; i < n; i++) {
      const x = (((h2(i, 18) * W * 2 - o.camX * 0.4 + Math.sin(t * 0.4 + i * 2) * 16) % W) + W) % W;
      const y = H * 0.2 + h2(i, 19) * H * 0.6 + Math.sin(t * 0.6 + i) * 9;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.7 + i * 2.3);
      ctx.fillStyle = weight('d') > weight('n') ? '#8cf4dc' : ['#f4b0ff', '#8cc4ff', '#ffd890'][i % 3];
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
  const snow = weight('s');
  if (snow > 0) {
    const n = Math.round(40 * snow);
    ctx.fillStyle = '#dce8f6';
    for (let i = 0; i < n; i++) {
      const sp = 8 + h2(i, 5) * 14;
      const y = (t * sp + h2(i, 6) * H) % H;
      const x = (((h2(i, 7) * W * 1.3 - o.camX * (0.3 + h2(i, 8) * 0.4) + Math.sin(t * 0.8 + i) * 6) % W) + W) % W;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  const wisp = weight('t') + weight('m') * 0.6;
  if (wisp > 0) {
    const n = Math.round(8 * wisp);
    ctx.fillStyle = weight('t') >= weight('m') * 0.6 ? '#c070ff' : '#c8e0c0';
    for (let i = 0; i < n; i++) {
      const x = (((h2(i, 9) * W * 2 - o.camX * 0.35 + Math.sin(t * 0.5 + i * 3) * 20) % W) + W) % W;
      const y = H * 0.35 + h2(i, 10) * H * 0.4 + Math.sin(t * 0.9 + i) * 6;
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t * 2 + i * 1.7);
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}
