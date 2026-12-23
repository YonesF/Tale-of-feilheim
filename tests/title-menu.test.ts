/** Tests for the title's carved menu and its lettering (T-167, scripts/art/title-menu.ts and wordmark.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STONE, capital, course, lineCourse, menuStones, plinth } from '../scripts/art/title-menu.ts';
import { paintWordmark } from '../scripts/art/wordmark.ts';
import { readFileSync } from 'node:fs';

test('each course has solid stone under its words and looks different idle, chosen and pressed', () => {
  for (const kind of ['main', 'item'] as const) {
    const idle = course(kind, 'idle', 1), lit = course(kind, 'lit', 1), down = course(kind, 'down', 1);
    assert.notDeepEqual(idle.data, lit.data);
    assert.notDeepEqual(lit.data, down.data);
    for (const p of [idle, lit, down]) {
      assert.equal(p.w, STONE.w);
      assert.equal(p.h, kind === 'main' ? STONE.main : STONE.item);
      for (let y = 2; y < p.h - 2; y++) for (let x = 8; x < p.w - 8; x++) assert.equal(p.get(x, y) & 255, 255, `${kind} hole at ${x},${y}`);
    }
  }
  const sheet = menuStones();
  assert.equal(sheet.w, STONE.w * 3);
  assert.equal(sheet.h, STONE.main + STONE.item * 6);
  assert.ok(capital().w > STONE.w && plinth().w > capital().w && lineCourse().h === STONE.line);
});

test('the stylesheet lays the stones out in the sizes they are carved in', () => {
  const css = readFileSync(new URL('../src/styles/base.css', import.meta.url), 'utf8');
  for (const rule of [`--stone: calc(${STONE.w} * var(--dot))`, `height: calc(${STONE.item} * var(--dot))`, `height: calc(${STONE.main} * var(--dot))`,
    `height: calc(${STONE.cap} * var(--dot))`, `height: calc(${STONE.base} * var(--dot))`, `${STONE.w * 3} * var(--dot)`]) assert.ok(css.includes(rule), rule);
  const big = paintWordmark(1), small = paintWordmark(0.64);
  assert.ok(css.includes(`width: calc(${big.w} * var(--dot));\n  height: calc(${big.h} * var(--dot));`), `logo ${big.w}×${big.h}`);
  assert.ok(css.includes(`width: calc(${small.w} * var(--dot));\n  height: calc(${small.h} * var(--dot));`), `small logo ${small.w}×${small.h}`);
});
