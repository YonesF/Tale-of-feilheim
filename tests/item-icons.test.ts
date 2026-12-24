/**
 * Node unit tests for the item icons (T-065, T-175, D-144): every catalogue item paints from a real template and real
 * ramps, each sheet is one indexed palette (so the PNG stays small), painting is deterministic, each icon fills its
 * cell without spilling, no two items look alike, and the generated sheets were built for this catalogue.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOGUE } from '../src/game/data/catalogue.ts';
import { ITEM_ICONS } from '../src/generated/item-icons.ts';
import { WORLD, iconColours, type Size } from '../scripts/art/icons/core.ts';
import { itemIconOf, itemSheet, SHEET_COLS, TEMPLATES } from '../scripts/art/icons/index.ts';
import { UNITS } from '../scripts/art/icons/sculpt.ts';
import { createHash } from 'node:crypto';

const SIZES: readonly [string, Size][] = [['slot', 1], ['large', 2], ['world', WORLD]];
const sheets = new Map(SIZES.map(([name, S]) => [name, itemSheet(CATALOGUE, S)]));

test('every item paints, from the ramps alone, into one palette of at most 256 colours (T-065)', () => {
  const allowed = iconColours();
  assert.ok(allowed.size + 1 <= 256, `${allowed.size} colours in the ramps`);
  for (const [name, sheet] of sheets)
    for (let i = 0; i < sheet.data.length; i += 4) {
      const c = ((sheet.data[i] << 24) | (sheet.data[i + 1] << 16) | (sheet.data[i + 2] << 8) | sheet.data[i + 3]) >>> 0;
      if (c === 0) continue;
      assert.equal(sheet.data[i + 3], 255, `${name}: no half-transparent pixels`);
      assert.ok(allowed.has(c), `${name}: colour ${c.toString(16)} is not a ramp colour`);
    }
});

test('each icon fills its cell: large enough to read, whole, and every template is used (T-065, T-175)', () => {
  const usedTemplates = new Set(CATALOGUE.map((it) => it.icon.t));
  for (const t of Object.keys(TEMPLATES)) assert.ok(usedTemplates.has(t), `template ${t} is never used`);
  for (const it of CATALOGUE) {
    const img = itemIconOf(it);
    let n = 0;
    let x0 = UNITS;
    let x1 = -1;
    let y0 = UNITS;
    let y1 = -1;
    for (let y = 0; y < UNITS; y++)
      for (let x = 0; x < UNITS; x++)
        if (img.get(x, y) !== 0) {
          n++;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    assert.ok(n >= 90, `${it.id}: only ${n} pixels`);
    assert.ok(Math.max(x1 - x0, y1 - y0) >= 17, `${it.id}: ${x1 - x0 + 1} × ${y1 - y0 + 1}, too small to read`);
  }
});

test('the sheet paints the same bytes twice, and no two items look alike (T-065, T-175)', () => {
  assert.deepEqual(itemSheet(CATALOGUE).data, sheets.get('slot')!.data);
  for (const [name, S] of SIZES) {
    const seen = new Map<string, string>();
    for (const it of CATALOGUE) {
      const key = createHash('sha1').update(itemIconOf(it, S).data).digest('hex');
      assert.ok(!seen.has(key), `${name}: ${it.id} looks exactly like ${seen.get(key)}`);
      seen.set(key, it.id);
    }
  }
});

test('the generated sheets were painted for this catalogue and are indexed PNGs (T-065, T-175)', () => {
  const hash = createHash('sha1').update(CATALOGUE.map((it) => `${it.id}:${it.icon.t}`).join(',')).digest('hex').slice(0, 8);
  assert.equal(ITEM_ICONS.count, CATALOGUE.length, 'run npm run art');
  assert.equal(ITEM_ICONS.catalogue, hash, 'run npm run art');
  assert.equal(ITEM_ICONS.cols, SHEET_COLS);
  for (const [name, meta, file] of [['slot', ITEM_ICONS, 'item-icons'], ['large', ITEM_ICONS.large, 'item-icons-large'], ['world', ITEM_ICONS.world, 'item-icons-world']] as const) {
    const sheet = sheets.get(name)!;
    assert.equal(meta.cell * SHEET_COLS, sheet.w, name);
    assert.deepEqual([meta.w, meta.h], [sheet.w, sheet.h], `${name}: run npm run art`);
    const png = readFileSync(new URL(`../public/art/${file}.png`, import.meta.url));
    assert.equal(png[25], 3, `${name}: colour type 3: indexed`);
  }
});
