/** The camera's distance (T-147): whole pixels, never nearer than normal, never past the most a view may show. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ZOOM_MAX, viewScale, zoomSteps } from '../src/game/engine/view.ts';

test('Normal is the scale it always was', () => {
  for (const [w, h, s] of [[1280, 720, 3], [1600, 900, 4], [1920, 1080, 5], [2560, 1440, 7], [3840, 2160, 10], [640, 360, 2], [300, 200, 1]] as const) assert.equal(viewScale(w, h, false), s, `${w} × ${h}`);
  assert.equal(viewScale(390, 844, true), 2);
});

test('further out is a whole step or more, and never shows more than it may', () => {
  for (const [w, h] of [[1280, 720], [1264, 705], [1600, 900], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160]] as const) {
    const [n, far, farthest] = (['normal', 'far', 'farthest'] as const).map((z) => viewScale(w, h, false, z)) as [number, number, number];
    assert.ok(far < n && farthest <= far, `${w} × ${h}: ${n}, ${far}, ${farthest}`);
    for (const s of [far, farthest]) assert.ok(Number.isInteger(s) && w / s <= ZOOM_MAX.w && h / s <= ZOOM_MAX.h, `${w} × ${h} at ${s}`);
  }
});

test('a room narrower than the view stays near, and equal steps are not offered twice', () => {
  assert.equal(viewScale(1920, 1080, false, 'farthest', 416), 5);
  assert.equal(viewScale(1920, 1080, false, 'farthest', 704), 3);
  assert.deepEqual(zoomSteps(1280, 720, false), ['normal', 'far']);
  assert.deepEqual(zoomSteps(1920, 1080, false), ['normal', 'far', 'farthest']);
  assert.deepEqual(zoomSteps(300, 200, false), ['normal']);
});
