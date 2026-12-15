/**
 * Tests for the living title scene's clock (T-110, src/title-scene/clock.ts): the day and the seasons turn without
 * jumps, the cycle opens on an autumn sunset, winter brings snow and the northern lights, and ?titleTime sets the start.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAY, PERIOD, START_DAY, envAt, startTime, titleSpeed, wrapTime } from '../src/title-scene/clock.ts';
import { SEASONS, type Env } from '../src/title-scene/types.ts';

const YEAR = DAY * 4;
/** Scene time of the given time of day on day n (n = 0 is the opening day). */
const at = (n: number, day: number): number => (n + day - START_DAY) * DAY;
const seasonAt = (t: number): string => {
  const w = envAt(t).weights;
  return SEASONS.reduce((a, b) => (w[b] > w[a] ? b : a));
};

function numbers(e: Env): Record<string, number> {
  return {
    light: e.light, warmth: e.warmth, snow: e.snow, aurora: e.aurora, fog: e.fog, wind: e.wind, cloud: e.cloud,
    sunAlt: e.sun.alt, moonAlt: e.moon.alt, moonPhase: e.moon.phase,
    autumn: e.weights.autumn, winter: e.weights.winter, spring: e.weights.spring, summer: e.weights.summer,
    precip: e.precip.amount,
  };
}

test('envAt(): no jumps — every value moves only a little between t and t + 0.1 over two years', () => {
  const STEP = 0.1;
  let prev = envAt(-STEP);
  for (let t = 0; t < 2 * YEAR; t += STEP) {
    const e = envAt(t);
    const a = numbers(prev), b = numbers(e);
    for (const k of Object.keys(a)) assert.ok(Math.abs(a[k]! - b[k]!) < 0.02, `${k} jumps at t=${t.toFixed(1)}: ${a[k]} → ${b[k]}`);
    // Positions move smoothly where they can be seen (the moon speeds up below the horizon).
    assert.ok(Math.hypot(e.sun.x - prev.sun.x, e.sun.y - prev.sun.y) < 1, `sun jumps at t=${t}`);
    assert.ok(Math.hypot(e.moon.x - prev.moon.x, e.moon.y - prev.moon.y) < 1.5, `moon jumps at t=${t}`);
    const dd = Math.abs(e.day - prev.day);
    assert.ok(Math.min(dd, 1 - dd) < 0.001, `day jumps at t=${t}`);
    const ds = Math.abs(e.season - prev.season);
    assert.ok(Math.min(ds, 4 - ds) < 0.01, `season jumps at t=${t}`);
    // A kind of weather changes only while hardly anything falls.
    if (e.precip.kind !== prev.precip.kind) assert.ok(Math.max(e.precip.amount, prev.precip.amount) < 0.03, `precip pops at t=${t}`);
    prev = e;
  }
});

test('envAt(): the season weights sum to 1, at most two at once, and every value stays in range', () => {
  for (let t = -YEAR; t < 2 * YEAR; t += 1.7) {
    const e = envAt(t);
    const w = SEASONS.map((s) => e.weights[s]);
    assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - 1) < 1e-9, `weights sum at t=${t}`);
    assert.ok(w.filter((v) => v > 0).length <= 2, `more than two seasons at t=${t}`);
    for (const [k, v] of Object.entries(numbers(e))) {
      const lo = k === 'wind' || k.endsWith('Alt') ? -1 : 0;
      assert.ok(v >= lo - 1e-9 && v <= 1 + 1e-9, `${k} = ${v} out of range at t=${t}`);
    }
    assert.ok(e.day >= 0 && e.day < 1 && e.season >= 0 && e.season < 4);
  }
});

test('envAt(0): the cycle opens on an autumn sunset sliding into night', () => {
  const e = envAt(0);
  assert.equal(e.weights.autumn, 1);
  assert.ok(Math.abs(e.day - 0.7) < 0.03, `day ${e.day}`);
  assert.ok(e.warmth > 0.5, `warm glow ${e.warmth}`);
  assert.ok(e.sun.alt > 0 && e.sun.alt < 0.35, `the sun is low: ${e.sun.alt}`);
  assert.equal(e.snow, 0);
  assert.ok(envAt(30).light < 0.05, 'night has fallen within half a minute');
  assert.ok(envAt(30).moon.alt > 0.3, 'the moon is up');
});

test('envAt(): the sun rises at day 0.25 and sets at 0.75; light follows, with long golden hours', () => {
  for (let n = 0; n < 6; n++) {
    assert.ok(Math.abs(envAt(at(n, 0.25)).sun.alt) < 1e-9, 'sunrise');
    assert.ok(Math.abs(envAt(at(n, 0.75)).sun.alt) < 1e-9, 'sunset');
    assert.ok(envAt(at(n, 0.5)).sun.alt > 0.999, 'noon');
    assert.ok(envAt(at(n, 0.5)).light > 0.99 && envAt(at(n, 0.0)).light < 0.01);
    assert.ok(envAt(at(n, 0.25)).warmth > 0.9 && envAt(at(n, 0.75)).warmth > 0.9);
    assert.ok(envAt(at(n, 0.5)).warmth < 0.01 && envAt(at(n, 0.0)).warmth < 0.01);
    assert.ok(envAt(at(n, 0.0)).moon.alt > 0.9, 'the moon is high at midnight');
    assert.ok(envAt(at(n, 0.27)).fog > envAt(at(n, 0.5)).fog, 'mist is thicker at dawn than at noon');
  }
});

test('envAt(): the seasons run autumn → winter → spring → summer → autumn, one a day, changing after midnight', () => {
  const order = ['autumn', 'winter', 'spring', 'summer'];
  for (let n = 0; n < 9; n++) assert.equal(seasonAt(at(n, 0.6)), order[n % 4], `day ${n}`);
  // The change happens between midnight and dawn, over about 40 s.
  const t0 = at(0, 0.925), t1 = at(0, 0.925 + 0.25);
  assert.equal(envAt(t0 - 1).weights.autumn, 1);
  assert.ok(envAt((t0 + t1) / 2).weights.winter > 0.3 && envAt((t0 + t1) / 2).weights.autumn > 0.3);
  assert.equal(envAt(t1 + 1).weights.winter, 1);
  assert.ok(t1 - t0 >= 35 && t1 - t0 <= 45);
});

test('envAt(): the first night brings aurora, snow, then a dawn over snow; snow lies through winter and melts in spring', () => {
  const aur = Math.max(...[0, 4, 8, 12, 16, 20].map((s) => envAt(at(0, 0.86) + s).aurora));
  assert.ok(aur > 0.5, `aurora on the first night: ${aur}`);
  let snowing = false;
  for (let d = 0.95; d < 1.35; d += 0.01) if (envAt(at(0, d)).precip.kind === 'snow' && envAt(at(0, d)).precip.amount > 0.3) snowing = true;
  assert.ok(snowing, 'snow falls in the small hours of the first winter');
  assert.ok(envAt(at(1, 0.3)).snow > 0.6, 'dawn over snow');
  assert.ok(envAt(at(1, 0.9)).snow > 0.9, 'snow lies in winter');
  assert.equal(envAt(at(2, 0.9)).snow, 0, 'melted by the spring evening');
  assert.equal(envAt(at(3, 0.6)).snow, 0, 'no snow in summer');
  for (let y = 0; y < 3; y++) assert.ok(envAt(at(1 + 4 * y, 0.7)).snow > 0.9, `snow lies every winter (${y})`);
});

test('envAt(): winter nights have the northern lights sometimes; summer and spring days never', () => {
  let winterNights = 0, withAurora = 0;
  for (let y = 0; y < 12; y++) {
    const n = 1 + 4 * y;
    winterNights++;
    let best = 0;
    for (let d = 0.8; d < 1.15; d += 0.01) best = Math.max(best, envAt(at(n, d)).aurora);
    if (best > 0.3) withAurora++;
    for (const d of [0.4, 0.5, 0.6]) {
      assert.equal(envAt(at(n + 1, d)).aurora, 0);
      assert.equal(envAt(at(n + 2, d)).aurora, 0);
    }
  }
  assert.ok(withAurora >= 2 && withAurora < winterNights, `aurora on ${withAurora} of ${winterNights} winter nights`);
});

test('envAt(): each season gets its own weather', () => {
  const kinds = (n: number) => {
    const seen = new Set<string>();
    for (let y = 0; y < 6; y++) for (let d = 0; d < 1; d += 0.02) {
      const e = envAt(at(n + 4 * y, d));
      if (e.weights[SEASONS[n % 4]!] === 1 && e.precip.amount > 0.05) seen.add(e.precip.kind);
    }
    return seen;
  };
  assert.deepEqual([...kinds(4)], ['leaves']);
  assert.ok(kinds(1).has('snow') && !kinds(1).has('rain'));
  assert.ok(kinds(2).has('rain') || kinds(2).has('petals'));
  assert.equal(kinds(3).size, 0, 'summer is clear');
});

test('startTime(): ?titleTime=<s> sets the start; anything else starts at the opening sunset', () => {
  assert.equal(startTime(''), 0);
  assert.equal(startTime('?titleTime=120'), 120);
  assert.equal(startTime('?titleSpeed=20&titleTime=37.5'), 37.5);
  assert.equal(startTime('?titleTime=-40'), -40);
  assert.equal(startTime('?titleTime=abc'), 0);
  assert.equal(startTime('?titleTime=Infinity'), 0);
  // Absurd starts fold into the clock's finite range.
  for (const q of ['1e308', '-1e308', '1e12', '-1e7']) {
    const v = startTime('?titleTime=' + q);
    assert.ok(Number.isFinite(v) && v >= -PERIOD && v < 2 * PERIOD, `${q} → ${v}`);
  }
  assert.equal(startTime('?titleTime='), 0);
  assert.equal(startTime('?other=1'), 0);
});

test('envAt(): deterministic', () => {
  for (const t of [0, 13.37, 500, 9999.9]) assert.deepEqual(envAt(t), envAt(t));
});

test('titleSpeed(): ?titleSpeed=<x> sets the speed, held to 0.1..200; anything else is 1', () => {
  assert.equal(titleSpeed(''), 1);
  assert.equal(titleSpeed('?titleSpeed=20'), 20);
  assert.equal(titleSpeed('?titleSpeed=0'), 0.1);
  assert.equal(titleSpeed('?titleSpeed=-5'), 0.1);
  assert.equal(titleSpeed('?titleSpeed=1e9'), 200);
  assert.equal(titleSpeed('?titleSpeed=Infinity'), 1);
  assert.equal(titleSpeed('?titleSpeed=abc'), 1);
  assert.equal(titleSpeed('?titleSpeed='), 1);
});

test('wrapTime(): finite, the identity through the first two periods, and repeating after', () => {
  assert.equal(wrapTime(NaN), 0);
  assert.equal(wrapTime(Infinity), 0);
  assert.equal(wrapTime(-Infinity), 0);
  for (const t of [-100, 0, 37.5, PERIOD - 1, PERIOD, 2 * PERIOD - 0.25]) assert.equal(wrapTime(t), t);
  assert.ok(Math.abs(wrapTime(2 * PERIOD + 5) - (PERIOD + 5)) < 1e-6);
  for (const t of [1e12, -1e12, 1e300, -1e300]) {
    const w = wrapTime(t);
    assert.ok(Number.isFinite(w) && w >= -PERIOD && w < 2 * PERIOD, `${t} → ${w}`);
    assert.ok(Number.isFinite(envAt(t).light), `envAt(${t})`);
  }
});

test('envAt(): the world repeats after PERIOD, so the clock wraps without a seam', () => {
  // After the first year the world is periodic: t and t + PERIOD look the same.
  for (const t of [PERIOD + 3, PERIOD + 1234.5, PERIOD + 4 * DAY + 77, 1.5 * PERIOD]) {
    const a = numbers(envAt(t)), b = numbers(envAt(t + PERIOD - 1e-7));
    for (const k of Object.keys(a)) assert.ok(Math.abs(a[k]! - b[k]!) < 1e-3, `${k} differs at t=${t}: ${a[k]} vs ${b[k]}`);
  }
  // Across the wrap (2 × PERIOD → PERIOD) and across the first period's end, every value moves only a little.
  for (const edge of [PERIOD, 2 * PERIOD]) {
    let prev = envAt(edge - 20);
    for (let t = edge - 20 + 0.1; t < edge + 20; t += 0.1) {
      const e = envAt(t);
      const a = numbers(prev), b = numbers(e);
      for (const k of Object.keys(a)) assert.ok(Math.abs(a[k]! - b[k]!) < 0.02, `${k} jumps at t=${t.toFixed(1)}`);
      prev = e;
    }
  }
});
