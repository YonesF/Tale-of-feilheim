import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOSSEUM as C } from '../src/game/data/colosseum.ts';
import { occupied, STANDS } from '../src/game/world/gallery.ts';
import { hecklers, jeer, type Volley } from '../src/game/world/tomatoes.ts';

test('defeat throws leave occupied seats and land inside the ring before respawn', () => {
  for (const width of [240, 421, 640, 800]) {
    for (let seed = 0; seed < 100; seed++) {
      const cam = Math.max(0, C.cols * 16 - width) * seed / 99;
      const throws = hecklers(cam, width, cam + width / 2, seed);
      assert.equal(throws.length, 17);
      assert.equal(new Set(throws.map(s => s.seat * 4 + s.bank)).size, throws.length);
      assert.ok(throws[0]!.release + throws[0]!.flight < C.fallen.early);
      for (const shot of throws) {
        assert.ok(occupied(shot.seat, shot.bank));
        const origin = shot.x - Math.round(cam * STANDS);
        assert.ok(origin >= 15 && origin <= width - 15);
        assert.ok(shot.target > (C.ring[0] + 1) * 16 && shot.target < C.ring[1] * 16);
        assert.ok(shot.target > cam && shot.target < cam + width);
        assert.ok(shot.release + shot.flight + .53 < C.fallen.hold);
      }
    }
  }
});

test('quiet jeers follow four throws only after the whole party falls', () => {
  const fall: Volley = { t: 0, over: null, tomatoes: hecklers(23, 421, 210, 5) };
  const calls: string[] = [];
  const step = () => {
    fall.t += 1 / 60;
    jeer(fall, 1 / 60, 23, 421, (voice, gain, pan) => {
      assert.ok(gain > 0 && gain <= .021);
      assert.ok(Math.abs(pan) <= .55);
      calls.push(voice);
    });
  };
  for (let i = 0; i < 180; i++) step();
  assert.deepEqual(calls, []);
  fall.over = fall.t;
  for (let i = 0; i < 300; i++) step();
  assert.deepEqual(calls, ['boo', 'yell', 'boo', 'yell']);
});
