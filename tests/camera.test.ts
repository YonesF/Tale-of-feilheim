/**
 * Node unit tests for the vertical camera (T-053, D-044; TD-019).
 * Areas one view tall keep today's fixed height; taller areas frame the floor the wanderer stands on, hold through
 * jumps, follow falls with a capped look-ahead, settle on their framing and never lose the wanderer.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHYS, PLAYER_BODY } from '../src/game/data/player.ts';
import {
  CAM_V,
  VIEW_ROWS,
  camYBounds,
  camYTarget,
  cameraY,
  fixedCamY,
  followCamY,
  isTall,
  lookAhead,
  roadHorizonY,
  snapCamY,
  type CamYBounds,
  type VerticalCam,
} from '../src/game/systems/camera.ts';

const T = 16;
const DT = 1 / 60;
const VIEW = 240;
const H = PLAYER_BODY.height;
const body = (feet: number, vy = 0, grounded = true) => ({ y: feet - H, h: H, vy, grounded });

test('areas one view tall keep the fixed height game.ts used before T-053', () => {
  assert.equal(VIEW_ROWS, 15);
  assert.equal(isTall(15), false);
  assert.equal(isTall(16), true);
  // The old camY(): rows * T - view height - (outdoor ? 8 : 0).
  for (const viewH of [240, 216, 200, 158]) {
    assert.equal(fixedCamY(15 * T, true, viewH), 15 * T - viewH - 8);
    assert.equal(fixedCamY(15 * T, false, viewH), 15 * T - viewH);
  }
  assert.equal(fixedCamY(15 * T, true, 240), -8, 'outdoors a strip of sky shows above the world');
  assert.equal(fixedCamY(15 * T, false, 240), 0);
});

test('cameraY() keeps one-view areas at the fixed height whatever the body does, and frames taller ones', () => {
  const st: VerticalCam = { anchor: 0 };
  for (const viewH of [240, 216, 200, 158]) {
    for (const outdoor of [true, false]) {
      const fixed = fixedCamY(15 * T, outdoor, viewH);
      assert.equal(cameraY({ rows: 15, outdoor }, T, viewH, 0, st, body(3 * T, 300, false), true), fixed);
      assert.equal(cameraY({ rows: 15, outdoor }, T, viewH, fixed, st, body(14 * T, -200, false), false, DT), fixed);
    }
  }
  assert.equal(st.anchor, 0, 'one-view areas leave the vertical camera alone');
  const tall = { rows: 40, outdoor: false };
  const b = camYBounds(40 * T, false, VIEW);
  assert.equal(cameraY(tall, T, VIEW, 0, st, body(30 * T), true), snapCamY({ anchor: 0 }, body(30 * T), VIEW, b));
  assert.equal(st.anchor, 30 * T, 'snapping set the anchor');
  const followed = cameraY(tall, T, VIEW, 0, st, body(30 * T), false, DT);
  assert.equal(followed, followCamY(0, { anchor: 30 * T }, body(30 * T), VIEW, b, DT));
  assert.ok(followed > 0, 'following moves towards the framing');
});

test('a tall area\'s camera runs from its top (a strip of sky outdoors) down to the fixed height', () => {
  assert.deepEqual(camYBounds(40 * T, false, VIEW), { min: 0, max: 40 * T - VIEW });
  assert.deepEqual(camYBounds(40 * T, true, VIEW), { min: -8, max: 40 * T - VIEW - 8 });
  // An area shorter than the view pins both ends to the fixed height.
  assert.deepEqual(camYBounds(10 * T, false, VIEW), { min: 10 * T - VIEW, max: 10 * T - VIEW });
});

test('snapping frames the floor under the feet at feetAt, on a whole pixel', () => {
  const b = camYBounds(60 * T, false, VIEW);
  const st: VerticalCam = { anchor: 0 };
  const y = snapCamY(st, body(30 * T), VIEW, b);
  assert.equal(st.anchor, 30 * T);
  assert.equal(y, Math.round(30 * T - VIEW * CAM_V.feetAt));
  assert.equal(y, 317, 'the floor sits 68% down a 240 px view');
  assert.ok(Number.isInteger(y));
  // Near the top or bottom the bounds win.
  assert.equal(snapCamY(st, body(3 * T), VIEW, b), b.min);
  assert.equal(snapCamY(st, body(60 * T), VIEW, b), b.max);
});

test('an ordinary jump does not move the camera', () => {
  const b = camYBounds(60 * T, false, VIEW);
  const st: VerticalCam = { anchor: 0 };
  const floor = 30 * T;
  let y = snapCamY(st, body(floor), VIEW, b);
  const start = y;
  // A full jump arc at the wanderer's own take-off speed and gravity (about 44 px high).
  let feet = floor;
  let vy = -PHYS.jump;
  for (let i = 0; i < 120 && (i === 0 || feet < floor); i++) {
    vy += PHYS.gravity * DT;
    feet = Math.min(floor, feet + vy * DT);
    y = followCamY(y, st, body(feet, vy, feet >= floor), VIEW, b, DT);
    assert.equal(y, start, `frame ${i}: the camera held still`);
  }
  assert.equal(st.anchor, floor);
});

test('landing on a higher floor eases the camera up until it settles on the new framing', () => {
  const b = camYBounds(60 * T, false, VIEW);
  const st: VerticalCam = { anchor: 0 };
  let y = snapCamY(st, body(30 * T), VIEW, b);
  const high = 26 * T;
  const want = camYTarget({ anchor: high }, body(high), VIEW, b);
  const seen: number[] = [];
  for (let i = 0; i < 90; i++) {
    y = followCamY(y, st, body(high), VIEW, b, DT);
    seen.push(y);
  }
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] <= seen[i - 1], 'moves one way only');
  assert.ok(seen[0] < Math.round(30 * T - VIEW * CAM_V.feetAt), 'starts moving on the first frame');
  assert.equal(y, want, 'settles exactly on the framing');
});

test('a fall is followed and looked ahead of, the look-ahead capped at leadMax', () => {
  const b = camYBounds(120 * T, false, VIEW);
  const st: VerticalCam = { anchor: 0 };
  let feet = 10 * T;
  let y = snapCamY(st, body(feet), VIEW, b);
  let vy = 0;
  let maxLead = 0;
  for (let i = 0; i < 240; i++) {
    vy = Math.min(PHYS.maxFall, vy + PHYS.gravity * DT);
    feet += vy * DT;
    y = followCamY(y, st, body(feet, vy, false), VIEW, b, DT);
    assert.equal(st.anchor, feet, 'the anchor follows the feet down');
    maxLead = Math.max(maxLead, lookAhead(st, body(feet, vy, false)));
    assert.equal(camYTarget(st, body(feet, vy, false), VIEW, b), Math.max(b.min, Math.min(b.max, Math.round(feet - VIEW * CAM_V.feetAt + lookAhead(st, body(feet, vy, false))))));
    assert.ok(feet + CAM_V.bottomMargin <= y + VIEW + 1e-9, `frame ${i}: the feet stay above the bottom margin`);
  }
  assert.equal(maxLead, Math.min(CAM_V.leadMax, (PHYS.maxFall - CAM_V.leadFrom) * CAM_V.lead));
  assert.equal(maxLead, CAM_V.leadMax, 'the cap is reached at terminal fall speed');
});

test('whatever happens, the wanderer stays in view and the camera inside its bounds', () => {
  const b: CamYBounds = camYBounds(80 * T, true, VIEW);
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let run = 0; run < 200; run++) {
    const st: VerticalCam = { anchor: rnd() * 80 * T };
    let y = b.min + rnd() * (b.max - b.min);
    for (let i = 0; i < 30; i++) {
      const feet = 2 * T + rnd() * 78 * T;
      const bd = body(feet, (rnd() - 0.3) * 600, rnd() > 0.5);
      y = followCamY(y, st, bd, VIEW, b, DT * (1 + rnd() * 3));
      assert.ok(y >= b.min && y <= b.max, 'inside the bounds');
      if (y > b.min) assert.ok(bd.y - CAM_V.topMargin >= y - 1e-9, 'head below the top margin unless at the top');
      if (y < b.max) assert.ok(feet + CAM_V.bottomMargin <= y + VIEW + 1e-9, 'feet above the bottom margin unless at the bottom');
    }
  }
});

test('the East Road holds its frame over small hills, ordinary jumps and dips', () => {
  const area = { rows: 112, outdoor: true, horizon: [40, 39, 38, 39, 40, 41, 42] };
  const st = { anchor: 0 };
  const start = cameraY(area, T, VIEW, 0, st, body(40 * T), true);
  let y = start;
  for (const col of [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0]) {
    const x = (col + 0.5) * T;
    for (const lift of [0, 22, 44, 22, 2, 0]) {
      const player = { ...body(area.horizon[col] * T - lift, lift === 2 ? 270 : 0, !lift), x };
      y = cameraY(area, T, VIEW, y, st, player, false, DT);
      assert.equal(y, start);
      assert.equal(roadHorizonY(area.horizon, x, y, VIEW, T), Math.round(VIEW * CAM_V.feetAt));
    }
  }
});

test('the road follows long climbs and returns to normal fall tracking below ground', () => {
  const area = { rows: 112, outdoor: true, horizon: [40, 34] };
  for (const height of [158, 216, 240]) {
    const st = { anchor: 0 };
    const start = cameraY(area, T, height, 0, st, body(40 * T), true);
    let y = start;
    for (let i = 0; i < 90; i++) {
      y = cameraY(area, T, height, y, st, { ...body(34 * T), x: T }, false, DT);
    }
    assert.ok(y < start);
    assert.ok(34 * T - H - y > 0);
    for (let step = 1; step <= 70; step++) {
      const feet = 34 * T + step * 6;
      y = cameraY(area, T, height, y, st, { ...body(feet, 360, false), x: T }, false, DT);
      assert.ok(feet - y <= height - CAM_V.bottomMargin);
    }
    assert.equal(st.anchor, 34 * T + 420);
    assert.ok(roadHorizonY(area.horizon, T, y, height, T) < 0);
  }
});
