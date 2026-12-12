/**
 * Node unit tests for Save v2's terrain edits (T-056, D-049): a chunk's edits encoded against the area as built,
 * applied back all or nothing, checked by the dig rules, and skipped when the chunk's ground has since changed.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyChunk, applyEdits, chunkHash, chunkKey, encodeChunk } from '../src/game/systems/edits.ts';
import { editAllowed, setTile } from '../src/game/systems/dig.ts';
import { well } from '../src/game/world/well.ts';

const site = () => {
  const a = well();
  return { a, orig: [...a.tiles] as readonly string[] };
};

test('a chunk as built has no edits; one changed and changed back is stored as nothing (T-056)', () => {
  const { a, orig } = site();
  for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) assert.equal(encodeChunk(orig, a.tiles, a.cols, a.rows, cx, cy), null);
  const r = a.tiles.findIndex((row, i) => i > 13 && row[40] === 'd');
  setTile(a.tiles, 40, r, '.');
  assert.ok(encodeChunk(orig, a.tiles, a.cols, a.rows, 1, 0));
  setTile(a.tiles, 40, r, 'd');
  assert.equal(encodeChunk(orig, a.tiles, a.cols, a.rows, 1, 0), null);
});

test('edits round-trip in every chunk of the Old Well, runs and all (T-056)', () => {
  const { a, orig } = site();
  // A tunnel (one run), a stair of soil (single tiles) and rock dug out across a chunk edge.
  for (let c = 20; c < 45; c++) if (a.tiles[30][c] === 'd' || a.tiles[30][c] === 'r') setTile(a.tiles, c, 30, '.');
  for (let i = 0; i < 5; i++) if (a.tiles[12 - i][30 + i] === '.') setTile(a.tiles, 30 + i, 12 - i, 'd');
  for (let r = 28; r < 36; r++) if (a.tiles[r][31] === 'r' || a.tiles[r][31] === 'd') setTile(a.tiles, 31, r, '.');
  const saved: Record<string, string> = {};
  for (let cy = 0; cy < 2; cy++)
    for (let cx = 0; cx < 2; cx++) {
      const s = encodeChunk(orig, a.tiles, a.cols, a.rows, cx, cy);
      if (s) saved[`${cx},${cy}`] = s;
    }
  assert.ok(Object.keys(saved).length >= 3, 'the edits reach several chunks');
  const fresh = [...orig];
  const { applied, skipped } = applyEdits(fresh, orig, a.cols, a.rows, saved, editAllowed);
  assert.deepEqual(skipped, []);
  assert.equal(applied.length, Object.keys(saved).length);
  assert.deepEqual(fresh, a.tiles);
  assert.equal(chunkKey(31, 33), '0,1');
  assert.equal(chunkKey(40, 12), '1,0');
});

test('a saved edit can never open ward stone or fill warded air, and a bad chunk changes nothing (T-056)', () => {
  const { a, orig } = site();
  const forged = [...orig];
  // Row 11 of the landing is ward stone (columns 2–17); row 8 at columns 3–16 is warded air.
  setTile(forged, 5, 11, '.');
  const s = encodeChunk(orig, forged, a.cols, a.rows, 0, 0)!;
  const live = [...orig];
  assert.equal(applyChunk(live, orig, a.cols, a.rows, '0,0', s, editAllowed), false);
  assert.deepEqual(live, orig);
  const filled = [...orig];
  setTile(filled, 8, 8, 'd');
  assert.equal(orig[8][8], ':');
  assert.equal(applyChunk([...orig], orig, a.cols, a.rows, '0,0', encodeChunk(orig, filled, a.cols, a.rows, 0, 0)!, editAllowed), false);
  // Only air, or a tile an item places, may be written.
  assert.equal(editAllowed('d', 'w'), false);
  assert.equal(editAllowed('d', '#'), false);
  assert.equal(editAllowed('r', '.'), true);
  assert.equal(editAllowed('.', 'p'), true);
  assert.equal(editAllowed(':', 'd'), false);
  assert.equal(editAllowed('w', '.'), false);
});

test('edits on a chunk whose ground has changed, or that do not parse or fit, are skipped (T-056)', () => {
  const { a, orig } = site();
  const dug = [...orig];
  const r = orig.findIndex((row, i) => i > 13 && row[40] === 'd');
  setTile(dug, 40, r, '.');
  const s = encodeChunk(orig, dug, a.cols, a.rows, 1, 0)!;
  // A later version of the world: the same chunk built differently.
  const repainted = [...orig];
  setTile(repainted, 50, 20, repainted[20][50] === 'd' ? 'r' : 'd');
  assert.notEqual(chunkHash(repainted, a.cols, a.rows, 1, 0), chunkHash(orig, a.cols, a.rows, 1, 0));
  const live = [...repainted];
  assert.equal(applyChunk(live, repainted, a.cols, a.rows, '1,0', s, editAllowed), false);
  assert.deepEqual(live, repainted);
  const hash = s.slice(0, 8);
  for (const [key, bad] of [
    ['9,9', s],
    ['1,0', `${hash}|`],
    ['1,0', `${hash}|1,x.`],
    ['1,0', `${hash}|0,0.`],
    ['1,0', `${hash}|1023,5.`],
    ['1,0', `zzzzzzzz|0,1.`],
    ['x', s],
  ] as const)
    assert.equal(applyChunk([...orig], orig, a.cols, a.rows, key, bad, editAllowed), false, `${key} ${bad}`);
});

test('a chunk dug to a checkerboard, the worst case, stays a few kilobytes (T-056)', () => {
  const { a, orig } = site();
  for (let r = 32; r < 48; r++) for (let c = 32; c < 64; c++) if ((r + c) % 2 === 0 && 'dr'.includes(a.tiles[r][c])) setTile(a.tiles, c, r, '.');
  const s = encodeChunk(orig, a.tiles, a.cols, a.rows, 1, 1)!;
  assert.ok(s.length < 5000, `${s.length} characters`);
  const fresh = [...orig];
  assert.equal(applyChunk(fresh, orig, a.cols, a.rows, '1,1', s, editAllowed), true);
  assert.deepEqual(fresh, a.tiles);
});
