/**
 * The world painter's primitives (T-059, D-051): a fixed-seed hash, value noise and a tile grid, so the land around
 * the handmade set pieces is the same for every player and every run (R-R2, R-R4). Never `Math.random`, never the
 * game's seeded stream (so `measure` stays exact), never `Date`; only `+ − × ÷` and `Math.floor` on numbers, which
 * IEEE 754 makes the same everywhere. Each layer (strata, caves, veins, forage …) hashes with its own salt, so
 * changing one leaves the others' streams alone. Pure and Node-safe.
 */

/** The world's seed: fixed for ever (a different seed is a different world, and every saved edit would be stale). */
export const WORLD_SEED = 0x5eedf311;

/** A 32-bit hash of (seed, a, b, salt): the same mixing as the renderer's tile hash, salted apart from it. */
export function hash32(seed: number, a: number, b: number, salt: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(salt, 2246822519) + seed) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 16), 2654435761);
  return (h ^ (h >>> 15)) >>> 0;
}

/** A hash as a number in [0, 1). */
export const rand01 = (seed: number, a: number, b: number, salt: number): number => hash32(seed, a, b, salt) / 4294967296;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Value noise in [0, 1): a lattice of cells `sx` × `sy` tiles, blended smoothly between its corners. */
export function noise(seed: number, salt: number, x: number, y: number, sx: number, sy: number): number {
  const fx = x / sx;
  const fy = y / sy;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = smooth(fx - x0);
  const ty = smooth(fy - y0);
  const a = hash32(seed, x0, y0, salt) / 4294967296;
  const b = hash32(seed, x0 + 1, y0, salt) / 4294967296;
  const c = hash32(seed, x0, y0 + 1, salt) / 4294967296;
  const d = hash32(seed, x0 + 1, y0 + 1, salt) / 4294967296;
  const top = a + (b - a) * tx;
  const bottom = c + (d - c) * tx;
  return top + (bottom - top) * ty;
}

/** Fractal noise in [0, 1): `octaves` layers of value noise, each half the size and half the weight. */
export function fbm(seed: number, salt: number, x: number, y: number, sx: number, sy: number, octaves = 3): number {
  let sum = 0;
  let weight = 0;
  let w = 1;
  for (let o = 0; o < octaves; o++) {
    sum += noise(seed, salt + o * 7919, x, y, sx * w, sy * w) * w;
    weight += w;
    w *= 0.5;
  }
  return sum / weight;
}

/** A tile grid of character codes, written in place and joined into rows once at the end. */
export class Grid {
  readonly g: Uint8Array;
  readonly cols: number;
  readonly rows: number;
  constructor(cols: number, rows: number, fill = '.') {
    this.cols = cols;
    this.rows = rows;
    this.g = new Uint8Array(cols * rows).fill(fill.charCodeAt(0));
  }

  inside(c: number, r: number): boolean {
    return c >= 0 && r >= 0 && c < this.cols && r < this.rows;
  }

  /** The tile at (c, r); '' outside. */
  at(c: number, r: number): string {
    return this.inside(c, r) ? String.fromCharCode(this.g[r * this.cols + c]) : '';
  }

  set(c: number, r: number, ch: string): void {
    if (this.inside(c, r)) this.g[r * this.cols + c] = ch.charCodeAt(0);
  }

  /** Fills columns c0..c1 and rows r0..r1, inclusive. */
  fill(c0: number, c1: number, r0: number, r1: number, ch: string): void {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) this.set(c, r, ch);
  }

  /** Writes a handmade piece's rows at (c0, r0); a space in the piece leaves the tile under it. */
  stamp(piece: readonly string[], c0: number, r0: number): void {
    piece.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== ' ') this.set(c0 + i, r0 + j, row[i]);
    });
  }

  /** The grid as the row strings an `AreaDef` holds. */
  toRows(): string[] {
    const out: string[] = [];
    for (let r = 0; r < this.rows; r++) out.push(String.fromCharCode(...this.g.subarray(r * this.cols, (r + 1) * this.cols)));
    return out;
  }
}

/** A mask of tiles the painter must leave alone (the set pieces and a margin round them). */
export class Mask {
  private readonly m: Uint8Array;
  readonly cols: number;
  readonly rows: number;
  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.m = new Uint8Array(cols * rows);
  }

  /** Protects columns c0..c1 and rows r0..r1, inclusive, plus `margin` tiles round them. */
  protect(c0: number, c1: number, r0: number, r1: number, margin = 0): void {
    for (let r = Math.max(0, r0 - margin); r <= Math.min(this.rows - 1, r1 + margin); r++)
      for (let c = Math.max(0, c0 - margin); c <= Math.min(this.cols - 1, c1 + margin); c++) this.m[r * this.cols + c] = 1;
  }

  has(c: number, r: number): boolean {
    return c < 0 || r < 0 || c >= this.cols || r >= this.rows || this.m[r * this.cols + c] === 1;
  }
}
