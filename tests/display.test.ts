/**
 * Tests for the display settings (T-083, D-061): the frame's fit for each resolution, and the Display tab's two new
 * names as Settings hands them on (pause.ts's applySettingChange passes them to applyDisplayChange; pause.ts itself
 * needs Vite's import.meta.env and does not load in Node).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDisplayChange,
  fitFrame,
  fullscreenNote,
  fullscreenState,
  resolutionSize,
  screenOptions,
  zoomMeasuresInWindowPixels,
  FULLSCREEN_REFUSED_NOTE,
  RESOLUTION_LABELS,
} from '../src/scripts/display.ts';
import { RESOLUTIONS, getSettings } from '../src/scripts/settings.ts';

const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`);

test('resolutionSize(): Auto has none; each size is its width and height in screen pixels', () => {
  assert.equal(resolutionSize('auto'), null);
  assert.deepEqual(resolutionSize('1280x720'), { w: 1280, h: 720 });
  assert.deepEqual(resolutionSize('1600x900'), { w: 1600, h: 900 });
  assert.deepEqual(resolutionSize('1920x1080'), { w: 1920, h: 1080 });
  for (const r of RESOLUTIONS) {
    const s = resolutionSize(r);
    if (s) near(s.w / s.h, 16 / 9, `${r} is 16:9`);
    assert.ok(RESOLUTION_LABELS[r], `${r} has a label`);
  }
});

test('fitFrame(): Auto fills the window unscaled, at any density', () => {
  for (const dpr of [1, 1.25, 2]) assert.deepEqual(fitFrame(1600, 900, 'auto', dpr), { cssW: 1600, cssH: 900, scale: 1, left: 0, top: 0 });
  assert.deepEqual(fitFrame(360, 640, 'auto', 3), { cssW: 360, cssH: 640, scale: 1, left: 0, top: 0 });
});

test('fitFrame(): a size in a 16:9 window fills it, scaled up or down, with no bars', () => {
  const up = fitFrame(1600, 900, '1280x720', 1);
  assert.deepEqual([up.cssW, up.cssH, up.left, up.top], [1280, 720, 0, 0]);
  near(up.scale, 1.25, 'scale');
  const same = fitFrame(1920, 1080, '1920x1080', 1);
  assert.deepEqual(same, { cssW: 1920, cssH: 1080, scale: 1, left: 0, top: 0 });
  const down = fitFrame(1280, 720, '1920x1080', 1);
  near(down.scale, 2 / 3, 'scale');
  assert.deepEqual([down.left, down.top], [0, 0]);
});

test('fitFrame(): the CSS size is the size at any density, so a dense screen lays out like a window of that size', () => {
  const f = fitFrame(1280, 720, '1280x720', 2);
  assert.deepEqual([f.cssW, f.cssH], [1280, 720]);
  near(f.scale, 1, 'scale');
  const g = fitFrame(1536, 864, '1920x1080', 1.25);
  assert.deepEqual([g.cssW, g.cssH], [1920, 1080]);
  near(g.scale, 0.8, 'scale');
});

test('fitFrame(): a window of another shape keeps 16:9 and centres it, bars snapped to whole screen pixels', () => {
  const wide = fitFrame(1920, 900, '1600x900', 1);
  near(wide.scale, 1, 'scale');
  assert.deepEqual([wide.left, wide.top], [160, 0]);
  const tall = fitFrame(1280, 1024, '1280x720', 1);
  near(tall.scale, 1, 'scale');
  assert.deepEqual([tall.left, tall.top], [0, 152]);
  // 1366 × 768 at 1.5 (slightly wider than 16:9): the 1280 × 720 frame fills the height, 910.2 of 910.7 CSS wide.
  const odd = fitFrame(1366 / 1.5, 768 / 1.5, '1280x720', 1.5);
  near(odd.cssH * odd.scale, 768 / 1.5, 'height');
  assert.ok(odd.cssW * odd.scale <= 1366 / 1.5 + 1e-9 && odd.cssH * odd.scale <= 768 / 1.5 + 1e-9, 'the frame fits');
  for (const v of [odd.left, odd.top]) near(v * 1.5, Math.round(v * 1.5), 'snapped to a screen pixel');
  // A phone in portrait: a fixed size would be a thin band in the middle (the Settings never offer it on touch).
  const phone = fitFrame(360, 640, '1280x720', 3);
  assert.ok(phone.top > 0 && phone.left === 0);
});

test('fitFrame(): an empty window or a broken density never gives NaN', () => {
  assert.deepEqual(fitFrame(0, 0, '1280x720', 1), { cssW: 0, cssH: 0, scale: 1, left: 0, top: 0 });
  for (const dpr of [0, -1, Number.NaN, Infinity]) {
    const f = fitFrame(1600, 900, '1280x720', dpr);
    assert.deepEqual([f.cssW, f.cssH], [1280, 720], `dpr ${dpr} counts as 1`);
    assert.ok(Number.isFinite(f.scale) && Number.isFinite(f.left) && Number.isFinite(f.top));
  }
});

test('without a browser: no fullscreen, no resolution offered, and the notes', () => {
  assert.equal(fullscreenState(), 'unavailable');
  assert.deepEqual(screenOptions(), { fullscreen: 'unavailable', resolution: false });
  assert.match(fullscreenNote('browser'), /F11/);
  assert.equal(fullscreenNote('off'), '');
  assert.equal(fullscreenNote('on'), '');
});

test('the refusal note names what works; zoom is used only where it measures in window pixels', () => {
  assert.match(FULLSCREEN_REFUSED_NOTE, /click/);
  assert.match(FULLSCREEN_REFUSED_NOTE, /key/);
  // A 10 px box inside zoom: 2 — standardized zoom measures 20, legacy zoom and no zoom measure 10.
  assert.equal(zoomMeasuresInWindowPixels(20), true);
  assert.equal(zoomMeasuresInWindowPixels(20.2), true);
  assert.equal(zoomMeasuresInWindowPixels(10), false);
  assert.equal(zoomMeasuresInWindowPixels(0), false);
  assert.equal(zoomMeasuresInWindowPixels(Number.NaN), false);
});

test('applyDisplayChange(): resolution is stored, fullscreen is live, anything else is not its business', () => {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, String(v)),
      removeItem: (k: string) => void data.delete(k),
    },
  });
  try {
    assert.equal(getSettings().resolution, 'auto');
    assert.equal(applyDisplayChange({ name: 'resolution', value: '1600x900' }), true);
    assert.equal(getSettings().resolution, '1600x900');
    assert.equal(JSON.parse(data.get('yf:settings')!).resolution, '1600x900');
    for (const value of ['800x600', 1280, true, '']) {
      assert.equal(applyDisplayChange({ name: 'resolution', value }), false, `resolution ${String(value)}`);
    }
    assert.equal(getSettings().resolution, '1600x900');
    // Fullscreen is never stored; with no document it does nothing and throws nothing.
    const before = data.get('yf:settings');
    assert.equal(applyDisplayChange({ name: 'fullscreen', value: true }), true);
    assert.equal(applyDisplayChange({ name: 'fullscreen', value: 'on' }), false);
    assert.equal(data.get('yf:settings'), before);
    assert.equal('fullscreen' in JSON.parse(before!), false);
    for (const name of ['screenShake', 'motion', 'volume.master', 'resolution.w']) {
      assert.equal(applyDisplayChange({ name, value: true }), false, name);
    }
    assert.equal(applyDisplayChange({ name: 'resolution', value: 'auto' }), true);
    assert.equal(getSettings().resolution, 'auto');
  } finally {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});
