/**
 * The title land (T-110): seeded hashes and noise. Everything the land paints is stable from frame to frame, so it
 * draws on these instead of Math.random.
 */

/** A 32-bit hash of two integers and a seed. */
export function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return h >>> 0;
}

/** A hash in [0, 1). */
export function h01(x: number, y: number, seed = 0): number {
  return hash(x, y, seed) / 4294967296;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Smooth value noise in [0, 1). */
export function vnoise(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(x - ix), fy = smooth(y - iy);
  const a = h01(ix, iy, seed), b = h01(ix + 1, iy, seed);
  const c = h01(ix, iy + 1, seed), d = h01(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractal value noise in [0, 1). */
export function fbm(x: number, y: number, seed = 0, oct = 4): number {
  let sum = 0, amp = 0.5, norm = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(x * f, y * f, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

/** 1D smooth noise, for ridgelines. */
export function noise1(x: number, seed = 0): number {
  return vnoise(x, 0.5, seed);
}

/** A 4 × 4 ordered-dither matrix, in (0, 1). */
export const BAYER4 = new Float32Array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16));

export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (a: number, b: number, v: number): number => smooth(clamp((v - a) / (b - a)));

/** Value noise that repeats every `period` lattice cells along x (period an integer). */
export function vnoiseP(x: number, y: number, period: number, seed = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(x - ix), fy = smooth(y - iy);
  const x0 = ((ix % period) + period) % period, x1 = (x0 + 1) % period;
  const a = h01(x0, iy, seed), b = h01(x1, iy, seed);
  const c = h01(x0, iy + 1, seed), d = h01(x1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** Fractal noise repeating every `period` cells of its first octave along x. */
export function fbmP(x: number, y: number, period: number, seed = 0, oct = 4): number {
  let sum = 0, amp = 0.5, norm = 0, f = 1;
  for (let i = 0; i < oct; i++) {
    sum += vnoiseP(x * f, y * f, period * f, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}
