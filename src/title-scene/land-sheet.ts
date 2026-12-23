/**
 * The title land (T-110): a sheet is one parallax layer painted once as a material map (what each pixel is made of,
 * which way it faces, how it catches snow), and recoloured for each light and season by land-light.ts. Pure: no DOM.
 */
import { h01, vnoise } from './land-util.ts';

/** Materials. Ids index the table in land-light.ts. */
export const M = {
  EMPTY: 0, ROCK: 1, CLIFF: 2, STONE: 3, ROOF: 4, WINDOW: 5, WOOD: 6, PINE: 7, LEAF: 8, GRASS: 9, DIRT: 10,
  STEEL: 11, CAPE: 12, BANNER: 13, GATE: 14, GOLD: 15, BRANCH: 16, SNOW: 17, PLUME: 18, LEATHER: 19, ICE: 20,
  WATER: 21, MOSS: 22, FAR: 23, BLOSSOM: 24, FLOWER: 25, EMBER: 26, IRON: 27, HORN: 28, BRONZE: 29, PLASTER: 30,
} as const;
export const MAT_COUNT = 31;

/** Edge flags: the neighbour on that side is farther back (or empty). */
export const EL = 1, ER = 2, ET = 4, EB = 8, ETZ = 16;

export interface Sheet {
  name: string;
  /** Top-left in native pixels, and size. */
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** Parallax depth, 0 far .. 1 near. */
  depth: number;
  /** Haze target: 'air' fades toward the sky's horizon colour, 'dark' toward a deep shadow. */
  hazeTo: 'air' | 'dark';
  /** Snow that never melts here (0..1), for high peaks. */
  snowBase: number;
  /** How strongly this layer catches rim light (0..1). */
  rim: number;
  /** How much the light's shading flattens out (far layers read as soft silhouettes), 0..1. */
  flat: number;
  /** How far apart in depth two neighbours must lie to count as an edge: 0 for painted layers, more for sculpted ones. */
  ztol: number;
  mat: Uint8Array;
  /** Normal: 7 bits x, 7 bits y, each 0..127 for -1..1. */
  nrm: Uint16Array;
  /** Brightness offset (crevices, brick joints, texture), -128..127 ≈ -1..1 of the light range. */
  tex: Int8Array;
  /** Snow key: lower catches snow sooner. */
  sk: Uint8Array;
  /** Variation: per tree, per window, per blob. */
  vr: Uint8Array;
  /** What shows when leaves are gone (BRANCH or EMPTY). */
  under: Uint8Array;
  /** Haze amount 0..255. */
  hz: Uint8Array;
  edge: Uint8Array;
  z: Uint8Array;
  /** A stable random byte per pixel (for leaves, flowers). */
  rnd: Uint8Array;
  /** How much of the ember's light reaches the pixel, 0..255 (shadowed and facing it, baked). */
  emb: Uint8Array;
}

export function makeSheet(name: string, x0: number, y0: number, w: number, h: number, depth: number, opts: Partial<Pick<Sheet, 'hazeTo' | 'snowBase' | 'rim' | 'flat' | 'ztol'>> = {}): Sheet {
  const n = w * h;
  return {
    name, x0, y0, w, h, depth,
    hazeTo: opts.hazeTo ?? 'air', snowBase: opts.snowBase ?? 0, rim: opts.rim ?? 1, flat: opts.flat ?? 0, ztol: opts.ztol ?? 0,
    mat: new Uint8Array(n), nrm: new Uint16Array(n), tex: new Int8Array(n), sk: new Uint8Array(n).fill(255),
    vr: new Uint8Array(n), under: new Uint8Array(n), hz: new Uint8Array(n), edge: new Uint8Array(n), z: new Uint8Array(n), rnd: new Uint8Array(n), emb: new Uint8Array(n),
  };
}

const q = (v: number): number => {
  const r = Math.round((v + 1) * 63.5);
  return r < 0 ? 0 : r > 127 ? 127 : r;
};
export const encN = (nx: number, ny: number): number => (q(nx) << 7) | q(ny);
export const decNx = (n: number): number => (n >> 7) / 63.5 - 1;
export const decNy = (n: number): number => (n & 127) / 63.5 - 1;

/** Paint one pixel (world coordinates) if it is at or in front of what is there. */
export function put(s: Sheet, x: number, y: number, mat: number, z: number, nx: number, ny: number, tex = 0, vr = 0): void {
  x = Math.floor(x) - s.x0;
  y = Math.floor(y) - s.y0;
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
  const i = y * s.w + x;
  if (s.mat[i] && s.z[i] > z) return;
  const prev = s.mat[i];
  s.under[i] = mat === M.LEAF ? (prev === M.BRANCH || prev === M.WOOD ? prev : s.under[i] && prev === M.LEAF ? s.under[i] : 0) : 0;
  s.mat[i] = mat;
  s.z[i] = z;
  s.nrm[i] = encN(nx, ny);
  s.tex[i] = Math.max(-128, Math.min(127, Math.round(tex * 100)));
  s.vr[i] = vr;
}

/** Read the material at a world pixel (0 outside). */
export function matAt(s: Sheet, x: number, y: number): number {
  x = Math.floor(x) - s.x0;
  y = Math.floor(y) - s.y0;
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return 0;
  return s.mat[y * s.w + x];
}

export function setTex(s: Sheet, x: number, y: number, tex: number): void {
  x = Math.floor(x) - s.x0;
  y = Math.floor(y) - s.y0;
  if (x < 0 || y < 0 || x >= s.w || y >= s.h) return;
  const i = y * s.w + x;
  s.tex[i] = Math.max(-128, Math.min(127, Math.round(tex * 100)));
}

/** An ellipse lit like a sphere (or a blob, with a noisy rim). */
export function blob(s: Sheet, cx: number, cy: number, rx: number, ry: number, mat: number, z: number, vr = 0, rough = 0, seed = 0, tex: (x: number, y: number) => number = () => 0): void {
  for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++)
    for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      let d = dx * dx + dy * dy;
      if (rough) d += (h01(x, y, seed) - 0.5) * rough + (vnoise(x * 0.4, y * 0.4, seed + 3) - 0.5) * rough;
      if (d > 1) continue;
      put(s, x, y, mat, z, dx * 0.9, dy * 0.9 - 0.15, tex(x, y), vr);
    }
}

/** A polygon (even-odd), with a fixed normal or a normal by position. */
export function poly(s: Sheet, pts: readonly number[], mat: number, z: number, normal: (x: number, y: number) => [number, number], tex: (x: number, y: number) => number = () => 0, vr = 0): void {
  let minY = Infinity, maxY = -Infinity;
  for (let i = 1; i < pts.length; i += 2) { minY = Math.min(minY, pts[i]); maxY = Math.max(maxY, pts[i]); }
  const n = pts.length / 2;
  const xs: number[] = [];
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const sy = y + 0.5;
    xs.length = 0;
    for (let i = 0; i < n; i++) {
      const ax = pts[i * 2], ay = pts[i * 2 + 1];
      const bx = pts[((i + 1) % n) * 2], by = pts[((i + 1) % n) * 2 + 1];
      if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) {
        const [nx, ny] = normal(x, y);
        put(s, x, y, mat, z, nx, ny, tex(x, y), vr);
      }
  }
}

/** A rectangle. */
export function rect(s: Sheet, x: number, y: number, w: number, h: number, mat: number, z: number, normal: (x: number, y: number) => [number, number], tex: (x: number, y: number) => number = () => 0, vr = 0): void {
  for (let yy = Math.floor(y); yy < y + h; yy++)
    for (let xx = Math.floor(x); xx < x + w; xx++) {
      const [nx, ny] = normal(xx, yy);
      put(s, xx, yy, mat, z, nx, ny, tex(xx, yy), vr);
    }
}

/** A line, 1 px, Bresenham. */
export function line(s: Sheet, x0: number, y0: number, x1: number, y1: number, mat: number, z: number, nx = 0, ny = 0, tex = 0, vr = 0): void {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    put(s, x0, y0, mat, z, nx, ny, tex, vr);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

const COVER = new Set<number>([M.GRASS, M.DIRT, M.MOSS, M.FAR, M.ROCK]);

/**
 * Snow on a faceted rock face: only facets that face up hold it, as a cap a few pixels thick along their top where
 * the facet above leans back (a ledge), with a soft, uneven lower edge; whole stretches of the face stay bare, so
 * the snow reads as ledges and drifts, never as a web along every joint. Returns the snow key (255: never).
 */
function ledgeSnow(s: Sheet, x: number, y: number, ny: number, wx: number, wy: number, seed: number): number {
  if (ny > -0.28) return 255;
  const { w, mat, nrm } = s;
  const i = y * w + x;
  // How far below the top of its facet this pixel lies.
  let fd = 0;
  while (fd < 7 && y - fd - 1 >= 0 && mat[i - (fd + 1) * w] === M.CLIFF && nrm[i - (fd + 1) * w] === nrm[i]) fd++;
  const ty = y - fd - 1;
  if (ty < 0) return 255;
  const above = mat[ty * w + x];
  // A ledge: the facet above faces out more than this one (or moss or sky lies above it).
  if (above === M.CLIFF && decNy(nrm[ty * w + x]) < ny + 0.25) return 255;
  // Stretches of the face that stay bare.
  const patch = vnoise(wx * 0.07, wy * 0.09, seed + 31);
  if (patch < 0.47) return 255;
  const thick = 2 + (-ny - 0.28) * 7 + (patch - 0.47) * 4 + (vnoise(wx * 0.5, wy * 0.3, seed + 32) - 0.5) * 2.5 + (h01(wx, 0, seed + 34) - 0.5) * 1.6;
  if (fd >= Math.min(6, thick)) return 255;
  return 110 + (fd / thick) * 90 + h01(wx, wy, seed + 33) * 30;
}

/**
 * After painting: which sides face the back (for rim light), and where snow settles: on top edges first, then on
 * upward faces and the ground, never on walls. `bias(x, y)` lowers the key (more snow), e.g. with altitude.
 */
export function finish(s: Sheet, hz: (x: number, y: number) => number, bias: (x: number, y: number) => number = () => 0, seed = 7): void {
  const { w, h, mat, z, edge, sk, nrm, ztol } = s;
  // Open sky: empty pixels reachable from the top or the sides. Holes (under arches, between piers) are not sky.
  const sky = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let sp = 0;
  const seedSky = (i: number) => { if (!mat[i] && !sky[i]) { sky[i] = 1; stack[sp++] = i; } };
  for (let x = 0; x < w; x++) seedSky(x);
  for (let y = 0; y < h; y++) { seedSky(y * w); seedSky(y * w + w - 1); }
  while (sp) {
    const i = stack[--sp];
    const x = i % w, y = (i - x) / w;
    if (x > 0) seedSky(i - 1);
    if (x < w - 1) seedSky(i + 1);
    if (y > 0) seedSky(i - w);
    if (y < h - 1) seedSky(i + w);
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const m = mat[i];
      if (!m) continue;
      const zi = z[i];
      // Rim light only where open sky (or what lies behind the layer) shows.
      let e = 0;
      if (x > 0 && sky[i - 1]) e |= EL;
      if (x < w - 1 && sky[i + 1]) e |= ER;
      if (y > 0 && sky[i - w]) e |= ET;
      if (y < h - 1 && sky[i + w]) e |= EB;
      // Snow settles on any top that something lower lies behind.
      if (y === 0 || !mat[i - w] || z[i - w] + ztol < zi) e |= ETZ;
      edge[i] = e;
      // A contact shadow where a nearer part overlaps this one, so parts read apart.
      let occ = 0;
      if (x > 0 && mat[i - 1] && z[i - 1] > zi + ztol) occ++;
      if (x < w - 1 && mat[i + 1] && z[i + 1] > zi + ztol) occ++;
      if (y > 0 && mat[i - w] && z[i - w] > zi + ztol) occ += 2;
      if (occ) s.tex[i] = Math.max(-128, s.tex[i] - 10 * Math.min(3, occ));
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const m = mat[i];
      if (!m) continue;
      const wx = x + s.x0, wy = y + s.y0;
      s.rnd[i] = (h01(wx, wy, seed + 9) * 256) | 0;
      s.hz[i] = Math.max(0, Math.min(255, Math.round(hz(wx, wy) * 255)));
      if (m === M.WINDOW || m === M.GATE || m === M.WATER || m === M.STEEL || m === M.CAPE || m === M.PLUME || m === M.GOLD || m === M.LEATHER) continue;
      const n = vnoise(wx * 0.35, wy * 0.5, seed) * 0.6 + h01(wx, wy, seed + 1) * 0.4;
      const ny = decNy(nrm[i]);
      let k: number;
      // Depth of the snow: how many pixels below a top edge of the same surface.
      let depth = 0;
      while (depth < 4 && y - depth >= 0 && !(edge[(y - depth) * w + x] & ETZ)) depth++;
      if (depth === 0) k = 8 + n * 70;
      else if (depth === 1) k = 60 + n * 80;
      else if (depth === 2 && ny < 0.1) k = 140 + n * 90;
      else if (m === M.ROOF) k = 70 + n * 150 + (ny + 1) * 40;
      else if (m === M.CLIFF) k = ledgeSnow(s, x, y, ny, wx, wy, seed);
      else if (ny < -0.55) k = 120 + (ny + 1) * 150 + n * 60;
      else if (COVER.has(m) && ny < 0.2) k = 150 + n * 90;
      else k = 255;
      if (k < 255) k -= bias(wx, wy) * 255;
      sk[i] = Math.max(0, Math.min(255, Math.round(k)));
    }
  // No lone flecks or slivers of snow on rock: a cap runs at least three pixels wide.
  const keep = (i: number) => sk[i] < 255;
  for (let y = 0; y < h; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if ((mat[i] !== M.CLIFF && mat[i] !== M.MOSS) || !keep(i)) continue;
      if (!((keep(i - 1) && keep(i + 1)) || (keep(i - 1) && keep(i - 2)) || (keep(i + 1) && keep(i + 2)))) sk[i] = 255;
    }
}
