import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMPASS, bearing, compassRow, nearestMark } from '../src/game/systems/compass.ts';
import { compassArt } from '../scripts/art/compass.ts';
import { BIOMES } from '../src/game/world/wilds.ts';

test('the compass points toward the closest place from either side, with a stable midpoint', () => {
  const well = { label: 'Well', col: 50.5 };
  const hall = { label: 'Hall', col: 56.5 };
  const marks = [well, hall];
  assert.equal(nearestMark(marks, 53.5), well);
  assert.equal(nearestMark(marks, 54), hall);
  assert.equal(nearestMark([], 0), undefined);
  assert.equal(bearing(well, 50.5), 'Well');
  assert.equal(bearing(well, 51.5), '◀  Well · 1 tile');
  assert.equal(bearing(hall, 50.5), 'Hall · 6 tiles  ▶');
});

test('the compass strip has distinct glyphs and covers each East Road marker', () => {
  const sheet = compassArt();
  assert.deepEqual([sheet.w, sheet.h], [9, COMPASS.length * 9]);
  const cells = new Set<string>();
  for (const label of COMPASS) {
    const start = compassRow(label) * 9 * 9 * 4;
    const bytes = sheet.data.slice(start, start + 9 * 9 * 4);
    assert.ok(bytes.some(Boolean), label);
    cells.add(Buffer.from(bytes).toString('hex'));
  }
  assert.equal(cells.size, COMPASS.length);
  for (const biome of BIOMES.slice(1)) assert.ok(compassRow(biome.name.replace(/^The /, '')) > 0);
  assert.equal(compassRow('Unknown'), 0);
});
