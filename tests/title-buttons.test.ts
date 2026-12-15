import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titleButton } from '../scripts/art/title-button.ts';

test('title plates have transparent steps, solid faces and distinct states', () => {
  const play = titleButton(true, true);
  const idle = titleButton(false, false);
  const lit = titleButton(false, true);
  assert.notDeepEqual(idle.data, lit.data);
  assert.ok(play.h > idle.h);
  for (const plate of [play, idle, lit]) {
    for (const x of [0, plate.w - 1]) {
      assert.equal(plate.get(x, 0), 0);
      assert.equal(plate.get(x, plate.h - 1), 0);
    }
    for (let y = 5; y < plate.h - 6; y++) {
      for (let x = 5; x < plate.w - 5; x++) assert.equal(plate.get(x, y) & 255, 255);
    }
  }
});
