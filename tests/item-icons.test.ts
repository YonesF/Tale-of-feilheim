/**
 * Node unit tests for the item icons (T-065, D-050): every catalogue item paints from a real template and real ramps,
 * the sheet is one indexed palette (so the PNG stays small), painting is deterministic, each icon fills its cell
 * without spilling, and the generated sheet was built for this catalogue.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CATALOGUE } from '../src/game/data/catalogue.ts';
import { ITEM_ICONS } from '../src/generated/item-icons.ts';
import { iconColours, ICON } from '../scripts/art/icons/core.ts';
import { itemIconOf, itemSheet, SHEET_COLS, TEMPLATES } from '../scripts/art/icons/index.ts';
import { createHash } from 'node:crypto';

const sheet = itemSheet(CATALOGUE);

test('every item paints, from the ramps alone, into one palette of at most 256 colours (T-065)', () => {
  const allowed = iconColours();
  const used = new Set<number>();
  for (let i = 0; i < sheet.data.length; i += 4) {
    const c = ((sheet.data[i] << 24) | (sheet.data[i + 1] << 16) | (sheet.data[i + 2] << 8) | sheet.data[i + 3]) >>> 0;
    if (c === 0) continue;
    assert.equal(sheet.data[i + 3], 255, 'no half-transparent pixels');
    assert.ok(allowed.has(c), `colour ${c.toString(16)} is not a ramp colour`);
    used.add(c);
  }
  assert.ok(used.size + 1 <= 256, `${used.size} colours`);
});

test('each icon fills its cell: not empty, not a speck, and every template is used (T-065)', () => {
  const usedTemplates = new Set(CATALOGUE.map((it) => it.icon.t));
  for (const t of Object.keys(TEMPLATES)) assert.ok(usedTemplates.has(t), `template ${t} is never used`);
  for (const it of CATALOGUE) {
    const img = itemIconOf(it);
    let n = 0;
    let x0 = ICON;
    let x1 = -1;
    let y0 = ICON;
    let y1 = -1;
    for (let y = 0; y < ICON; y++)
      for (let x = 0; x < ICON; x++)
        if (img.get(x, y) !== 0) {
          n++;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    assert.ok(n >= 24, `${it.id}: only ${n} pixels`);
    assert.ok(Math.max(x1 - x0, y1 - y0) >= 7, `${it.id}: ${x1 - x0 + 1} × ${y1 - y0 + 1}, too small to read`);
  }
});

test('the sheet paints the same bytes twice, and no two items share an icon unless they share a template and ramps (T-065)', () => {
  assert.deepEqual(itemSheet(CATALOGUE).data, sheet.data);
  const seen = new Map<string, string>();
  for (const it of CATALOGUE) {
    const key = createHash('sha1').update(itemIconOf(it).data).digest('hex');
    const spec = `${it.icon.t}|${it.icon.p}|${it.icon.s ?? ''}|${it.icon.a ?? ''}|${it.icon.g}`;
    const other = seen.get(key);
    if (other) assert.equal(other.split('#')[1], spec, `${it.id} looks exactly like ${other.split('#')[0]}`);
    seen.set(key, `${it.id}#${spec}`);
  }
});

test('the generated sheet was painted for this catalogue and is an indexed PNG (T-065)', () => {
  const hash = createHash('sha1').update(CATALOGUE.map((it) => `${it.id}:${it.icon.t}`).join(',')).digest('hex').slice(0, 8);
  assert.equal(ITEM_ICONS.count, CATALOGUE.length, 'run npm run art');
  assert.equal(ITEM_ICONS.catalogue, hash, 'run npm run art');
  assert.equal(ITEM_ICONS.cols, SHEET_COLS);
  assert.equal(ITEM_ICONS.w, SHEET_COLS * ICON);
  assert.equal(ITEM_ICONS.h, Math.ceil(CATALOGUE.length / SHEET_COLS) * ICON);
  const png = readFileSync(new URL('../public/art/item-icons.png', import.meta.url));
  assert.equal(png[25], 3, 'colour type 3: indexed');
});
