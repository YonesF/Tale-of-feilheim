/**
 * The tile world in chunks (T-054, D-047): an area's tiles are painted for drawing in squares of
 * CHUNK × CHUNK tiles, each painted when it first nears the view, painted again only when it goes stale,
 * and let go once the view has left it far behind. The cells stay one flat array per area (`AreaGrid.cells`).
 * Pure and Node-safe: geometry and bookkeeping only, no canvases.
 */

/** Tiles along each side of a chunk. */
export const CHUNK = 32;

/** How far beyond the view (px) chunks are painted ahead of need, a band of rows a frame (T-071). */
export const CHUNK_AHEAD = 128;

/** Rows of a chunk painted ahead of need in one frame (T-071, TD-043): a chunk takes CHUNK / BAND_ROWS frames. */
export const BAND_ROWS = 8;

/** How far beyond the view (px) painted chunks are kept; farther ones are let go. */
export const CHUNK_KEEP = 384;

/** A rectangle of tiles: columns [c0, c1) and rows [r0, r1). */
export interface TileRect {
  readonly c0: number;
  readonly r0: number;
  readonly c1: number;
  readonly r1: number;
}

/** Chunk columns over an area `cols` tiles wide. */
export function chunkCols(cols: number): number {
  return Math.ceil(cols / CHUNK);
}

/** Chunk rows over an area `rows` tiles tall. */
export function chunkRows(rows: number): number {
  return Math.ceil(rows / CHUNK);
}

/** The tiles chunk (cx, cy) holds; the last chunk of a row or column is cut to the area. */
export function chunkTiles(cx: number, cy: number, cols: number, rows: number): TileRect {
  return {
    c0: cx * CHUNK,
    r0: cy * CHUNK,
    c1: Math.min(cols, (cx + 1) * CHUNK),
    r1: Math.min(rows, (cy + 1) * CHUNK),
  };
}

/**
 * Calls `fn` for each chunk of an area of `cols × rows` tiles of `tile` px that meets the pixel rectangle
 * [x, x + w) × [y, y + h): row by row, left to right.
 */
export function forEachChunkIn(
  x: number,
  y: number,
  w: number,
  h: number,
  cols: number,
  rows: number,
  tile: number,
  fn: (cx: number, cy: number) => void,
): void {
  // Cut the rectangle to the area first, so one that lies wholly outside meets no chunk.
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(cols * tile, x + w);
  const y1 = Math.min(rows * tile, y + h);
  if (x1 <= x0 || y1 <= y0) return;
  const span = CHUNK * tile;
  const cx1 = Math.ceil(x1 / span);
  const cy1 = Math.ceil(y1 / span);
  for (let cy = Math.floor(y0 / span); cy < cy1; cy++) for (let cx = Math.floor(x0 / span); cx < cx1; cx++) fn(cx, cy);
}

interface Painted<T> {
  readonly cx: number;
  readonly cy: number;
  readonly item: T;
  readonly version: number;
}

/**
 * The painted chunks of one layer. A chunk goes stale when `invalidate()` touches one of its tiles, and is
 * painted again before it is next drawn; `keepOnly()` lets go of chunks far from the view.
 */
export class ChunkStore<T> {
  private cols = 0;
  private rows = 0;
  private ccols = 0;
  /** The version each chunk should be painted at; `invalidate()` raises it. */
  private wanted = new Uint32Array(0);
  private readonly painted = new Map<number, Painted<T>>();

  /** Lets go of every chunk and sizes the store for an area of `cols × rows` tiles. */
  reset(cols: number, rows: number): void {
    this.cols = cols;
    this.rows = rows;
    this.ccols = chunkCols(cols);
    this.wanted = new Uint32Array(this.ccols * chunkRows(rows));
    this.painted.clear();
  }

  /** The chunk's painted item if it is up to date, else null. */
  fresh(cx: number, cy: number): T | null {
    const p = this.painted.get(cy * this.ccols + cx);
    return p && p.version === this.wanted[cy * this.ccols + cx] ? p.item : null;
  }

  /** Keeps a newly painted item for chunk (cx, cy), up to date as of now, and returns it. */
  put(cx: number, cy: number, item: T): T {
    const k = cy * this.ccols + cx;
    this.painted.set(k, { cx, cy, item, version: this.wanted[k] });
    return item;
  }

  /** Marks every chunk holding a tile of columns [c0, c1) and rows [r0, r1) as stale. */
  invalidate(c0: number, r0: number, c1: number, r1: number): void {
    // Tiles outside the area belong to no chunk.
    const a = Math.max(0, c0);
    const b = Math.max(0, r0);
    const e = Math.min(this.cols, c1);
    const f = Math.min(this.rows, r1);
    if (e <= a || f <= b) return;
    const cx1 = Math.ceil(e / CHUNK);
    const cy1 = Math.ceil(f / CHUNK);
    for (let cy = Math.floor(b / CHUNK); cy < cy1; cy++) {
      for (let cx = Math.floor(a / CHUNK); cx < cx1; cx++) this.wanted[cy * this.ccols + cx]++;
    }
  }

  /** Lets go of painted chunks that do not meet the pixel rectangle [x, x + w) × [y, y + h); returns how many. */
  keepOnly(x: number, y: number, w: number, h: number, tile: number): number {
    const span = CHUNK * tile;
    let dropped = 0;
    for (const [k, p] of this.painted) {
      // The chunk's own pixels: the last of a row or column is cut to the area.
      const px = p.cx * span;
      const py = p.cy * span;
      const pw = Math.min(span, this.cols * tile - px);
      const ph = Math.min(span, this.rows * tile - py);
      if (px < x + w && px + pw > x && py < y + h && py + ph > y) continue;
      this.painted.delete(k);
      dropped++;
    }
    return dropped;
  }

  /** How many chunks are painted, stale ones included. */
  get size(): number {
    return this.painted.size;
  }

  /** Each painted chunk, stale ones included; a chunk painted again keeps its place in the order. */
  forEach(fn: (cx: number, cy: number, item: T, fresh: boolean) => void): void {
    for (const [k, p] of this.painted) fn(p.cx, p.cy, p.item, p.version === this.wanted[k]);
  }
}
