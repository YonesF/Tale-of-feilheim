/**
 * Node unit tests for the chunked tile world (T-054, D-047): chunk geometry, which chunks a view meets, and the
 * store that knows which chunks are painted, which went stale and which to let go.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHUNK,
  CHUNK_AHEAD,
  CHUNK_KEEP,
  ChunkStore,
  chunkCols,
  chunkRows,
  chunkTiles,
  forEachChunkIn,
} from '../src/game/systems/chunks.ts';

const T = 16;

/** The chunks meeting a pixel rectangle, as "cx,cy" in visiting order. */
function met(x: number, y: number, w: number, h: number, cols: number, rows: number): string[] {
  const out: string[] = [];
  forEachChunkIn(x, y, w, h, cols, rows, T, (cx, cy) => out.push(`${cx},${cy}`));
  return out;
}

/** The store's painted chunks as "cx,cy:item" (stale ones marked "!"), in painting order. */
function held(s: ChunkStore<string>): string[] {
  const out: string[] = [];
  s.forEach((cx, cy, item, fresh) => out.push(`${cx},${cy}:${item}${fresh ? '' : '!'}`));
  return out;
}

test('a chunk is 32 × 32 tiles; chunks are painted 128 px ahead of the view and kept 384 px behind it', () => {
  assert.equal(CHUNK, 32);
  assert.equal(CHUNK_AHEAD, 128);
  assert.equal(CHUNK_KEEP, 384);
});

test('chunk counts round up, and the last chunk of a row or column is cut to the area', () => {
  assert.deepEqual([chunkCols(0), chunkCols(1), chunkCols(32), chunkCols(33), chunkCols(200), chunkCols(300)], [0, 1, 1, 2, 7, 10]);
  assert.deepEqual([chunkRows(15), chunkRows(48), chunkRows(64), chunkRows(65)], [1, 2, 2, 3]);
  // The kingdom is 200 × 15: six full columns of chunks, then one 8 tiles wide; every chunk is 15 rows tall.
  assert.deepEqual(chunkTiles(0, 0, 200, 15), { c0: 0, r0: 0, c1: 32, r1: 15 });
  assert.deepEqual(chunkTiles(6, 0, 200, 15), { c0: 192, r0: 0, c1: 200, r1: 15 });
  // A tall area: the second row of chunks starts at row 32 and is cut at the bottom.
  assert.deepEqual(chunkTiles(1, 1, 50, 48), { c0: 32, r0: 32, c1: 50, r1: 48 });
});

test('a view meets the chunks under it, row by row and left to right, and nothing outside the area', () => {
  // Kingdom, 421 × 235 view with the 8 px sky strip above the area: inside chunk 0, then across the seam at 512.
  assert.deepEqual(met(0, -8, 421, 235, 200, 15), ['0,0']);
  assert.deepEqual(met(91, -8, 421, 235, 200, 15), ['0,0']);
  assert.deepEqual(met(92, -8, 421, 235, 200, 15), ['0,0', '1,0']);
  // The last chunk is cut: 192–199 is 3072–3199 px, so a view ending at 3200 meets chunks 5 and 6.
  assert.deepEqual(met(2779, -8, 421, 235, 200, 15), ['5,0', '6,0']);
  // A tall area 50 × 48 tiles: a view across both seams meets four chunks, the top row first.
  assert.deepEqual(met(400, 400, 421, 235, 50, 48), ['0,0', '1,0', '0,1', '1,1']);
  // Exactly at a seam: a view starting at 512 px meets only the chunks right of it; one ending there, only those left.
  assert.deepEqual(met(512, 0, 100, 100, 50, 48), ['1,0']);
  assert.deepEqual(met(412, 0, 100, 100, 50, 48), ['0,0']);
  // Wholly outside the area: right of it, below it, left of it, above it; and an empty rectangle.
  assert.deepEqual(met(800, 0, 100, 100, 50, 48), []);
  assert.deepEqual(met(0, 768, 100, 100, 50, 48), []);
  assert.deepEqual(met(-100, 0, 100, 100, 50, 48), []);
  assert.deepEqual(met(0, -100, 100, 100, 50, 48), []);
  assert.deepEqual(met(10, 10, 0, 100, 50, 48), []);
  // Partly outside: only the part over the area counts.
  assert.deepEqual(met(700, 700, 500, 500, 50, 48), ['1,1']);
});

test('the store paints a chunk once, and an invalidated chunk is stale until it is painted again', () => {
  const s = new ChunkStore<string>();
  s.reset(50, 48);
  assert.equal(s.fresh(0, 0), null);
  assert.equal(s.put(0, 0, 'a'), 'a');
  s.put(1, 1, 'b');
  assert.equal(s.fresh(0, 0), 'a');
  assert.equal(s.size, 2);
  // Tiles 31–32 of row 40 belong to chunks (0, 1) and (1, 1): only (1, 1) is painted, and it goes stale.
  s.invalidate(31, 40, 33, 41);
  assert.equal(s.fresh(1, 1), null);
  assert.equal(s.fresh(0, 0), 'a');
  assert.deepEqual(held(s), ['0,0:a', '1,1:b!']);
  // A chunk painted after it went stale is fresh, as is one never painted before the invalidation.
  s.put(1, 1, 'c');
  s.put(0, 1, 'd');
  assert.deepEqual(held(s), ['0,0:a', '1,1:c', '0,1:d']);
  // Column 32 starts chunk 1: [0, 32) touches chunk 0 only, and a rectangle outside the area touches nothing.
  s.invalidate(0, 0, 32, 1);
  assert.deepEqual(held(s), ['0,0:a!', '1,1:c', '0,1:d']);
  s.invalidate(50, 0, 60, 48);
  s.invalidate(0, 48, 50, 60);
  s.invalidate(-5, -5, 0, 0);
  s.invalidate(10, 10, 10, 20);
  assert.deepEqual(held(s), ['0,0:a!', '1,1:c', '0,1:d']);
  // Invalidating twice still needs only one new paint.
  s.invalidate(40, 40, 41, 41);
  s.invalidate(40, 40, 41, 41);
  s.put(1, 1, 'e');
  assert.equal(s.fresh(1, 1), 'e');
  // A reset lets go of everything.
  s.reset(10, 10);
  assert.equal(s.size, 0);
  assert.equal(s.fresh(0, 0), null);
});

test('the store keeps only the chunks meeting a rectangle, measured by their own size where the area cuts them', () => {
  const s = new ChunkStore<string>();
  s.reset(200, 15);
  for (let cx = 0; cx < 7; cx++) s.put(cx, 0, String(cx));
  // Keep 1000–1999 px: chunks 1 (512–1023), 2 and 3 (1536–2047).
  assert.equal(s.keepOnly(1000, 0, 1000, 240, T), 4);
  assert.deepEqual(held(s), ['1,0:1', '2,0:2', '3,0:3']);
  // Chunk 6 holds only 3072–3199 px: a rectangle from 3200 does not meet it.
  s.put(6, 0, '6');
  assert.equal(s.keepOnly(3200, 0, 500, 240, T), 4);
  assert.equal(s.size, 0);
  // Edges: a rectangle ending exactly where a chunk starts does not meet it; one pixel more does.
  s.put(1, 0, '1');
  assert.equal(s.keepOnly(0, 0, 512, 240, T), 1);
  s.put(1, 0, '1');
  assert.equal(s.keepOnly(0, 0, 513, 240, T), 0);
  assert.deepEqual(held(s), ['1,0:1']);
  // Height counts too: below the area's 240 px nothing is met.
  assert.equal(s.keepOnly(0, 240, 4000, 100, T), 1);
});
