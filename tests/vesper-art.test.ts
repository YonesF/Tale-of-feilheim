import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paintVesper } from '../scripts/art/vesper.ts';
import { vesper } from '../src/game/world/vesper.ts';

test('Vesperfen has deterministic scenery and a continuous rim at every collision surface', () => {
  const sheet = paintVesper();
  const area = vesper();
  const height = area.rows * 16;
  assert.equal(sheet.w, area.cols * 16);
  assert.equal(sheet.h, height * 2);
  assert.deepEqual(sheet.data, paintVesper().data);
  for (const [row, tiles] of area.tiles.entries()) {
    for (let c = 0; c < tiles.length; c++) {
      if (tiles[c] !== '=' && tiles[c] !== '#') continue;
      if (area.tiles[row - 1]?.[c] === '#') continue;
      for (let i = 0; i < 16; i++) {
        assert.equal(sheet.get(c * 16 + i, height + row * 16) & 255, 255, `gap at tile ${c},${row} pixel ${i}`);
      }
    }
  }
});
