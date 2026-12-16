/**
 * Tests for the player settings (T-009, D-034): parsing and clamping, newer-version protection,
 * the yf:sound mute request (at load and on a running page), the volume curve and the resolution (T-083).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LEGACY_SOUND_KEY,
  SETTINGS_KEY,
  defaultSettings,
  loadSettings,
  parseSettings,
  type KeyValueStore,
} from '../src/scripts/settings.ts';
import { soundEnabled, volumeGain } from '../src/scripts/sound.ts';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { data: Map<string, string>; writes: number } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    writes: 0,
    get: (k) => data.get(k) ?? null,
    set(k, v) {
      this.writes++;
      data.set(k, v);
    },
    remove: (k) => void data.delete(k),
  };
}

test('defaults: every volume 100, shake on, motion follows the system, resolution Auto', () => {
  assert.deepEqual(defaultSettings(), {
    version: 1,
    volume: { master: 100, music: 100, effects: 100, ambience: 100 },
    screenShake: true,
    motion: 'system',
    resolution: 'auto',
    zoom: 'normal',
  });
});

test('parseSettings() falls back to the defaults for nothing, broken JSON and non-objects', () => {
  for (const raw of [null, '', '{', 'null', '42', '"x"', '[1,2]']) {
    const r = parseSettings(raw);
    assert.deepEqual(r.settings, defaultSettings(), `raw ${raw}`);
    assert.equal(r.writable, true, `raw ${raw}`);
  }
});

test('parseSettings() keeps valid fields, clamps and rounds volumes, and defaults the rest', () => {
  const r = parseSettings(JSON.stringify({ version: 1, volume: { master: 150, music: -5, effects: 33.4, ambience: 'loud' }, screenShake: 'no', motion: 'sideways' }));
  assert.deepEqual(r.settings, {
    version: 1,
    volume: { master: 100, music: 0, effects: 33, ambience: 100 },
    screenShake: true,
    motion: 'system',
    resolution: 'auto',
    zoom: 'normal',
  });
  const ok = parseSettings(JSON.stringify({ version: 1, volume: { master: 0, music: 80 }, screenShake: false, motion: 'reduce' }));
  assert.deepEqual(ok.settings.volume, { master: 0, music: 80, effects: 100, ambience: 100 });
  assert.equal(ok.settings.screenShake, false);
  assert.equal(ok.settings.motion, 'reduce');
  assert.equal(parseSettings(JSON.stringify({ motion: 'full' })).settings.motion, 'full');
});

test('parseSettings() reads the resolution (T-083): the four choices kept, anything else Auto', () => {
  for (const res of ['auto', '1280x720', '1600x900', '1920x1080'] as const) {
    assert.equal(parseSettings(JSON.stringify({ version: 1, resolution: res })).settings.resolution, res);
  }
  for (const bad of ['1024x768', '1280X720', 'AUTO', '', 1280, null, true, ['1280x720'], { w: 1280 }]) {
    const r = parseSettings(JSON.stringify({ version: 1, resolution: bad }));
    assert.equal(r.settings.resolution, 'auto', `resolution ${JSON.stringify(bad)}`);
    assert.equal(r.writable, true);
  }
});

test('settings stored before T-083 still read as version 1, keep their values and gain Auto', () => {
  const old = { version: 1, volume: { master: 0, music: 40, effects: 70, ambience: 10 }, screenShake: false, motion: 'reduce' };
  const r = parseSettings(JSON.stringify(old));
  assert.equal(r.writable, true);
  assert.deepEqual(r.settings, { ...old, resolution: 'auto', zoom: 'normal' });
});

test('settings from a newer build are left alone', () => {
  const r = parseSettings(JSON.stringify({ version: 2, volume: { master: 10 } }));
  assert.deepEqual(r.settings, defaultSettings());
  assert.equal(r.writable, false);
});

test("loadSettings(): yf:sound 'off' becomes master 0, is stored, and the old key goes", () => {
  const kv = memoryStore({ [LEGACY_SOUND_KEY]: 'off' });
  const r = loadSettings(kv);
  assert.equal(r.settings.volume.master, 0);
  assert.equal(kv.data.has(LEGACY_SOUND_KEY), false);
  assert.equal(JSON.parse(kv.data.get(SETTINGS_KEY)!).volume.master, 0);
});

test("loadSettings(): yf:sound 'off' mutes stored settings too and keeps the other values", () => {
  const kv = memoryStore({
    [SETTINGS_KEY]: JSON.stringify({ version: 1, volume: { master: 70, music: 40, effects: 100, ambience: 100 }, screenShake: false, motion: 'full' }),
    [LEGACY_SOUND_KEY]: 'off',
  });
  const r = loadSettings(kv);
  assert.deepEqual(r.settings.volume, { master: 0, music: 40, effects: 100, ambience: 100 });
  assert.equal(r.settings.screenShake, false);
  assert.equal(r.settings.motion, 'full');
  assert.equal(JSON.parse(kv.data.get(SETTINGS_KEY)!).volume.master, 0);
  assert.equal(kv.data.has(LEGACY_SOUND_KEY), false);
});

test("loadSettings(): any other yf:sound value is just removed", () => {
  const kv = memoryStore({ [LEGACY_SOUND_KEY]: 'on' });
  assert.equal(loadSettings(kv).settings.volume.master, 100);
  assert.equal(kv.data.has(LEGACY_SOUND_KEY), false);
});

test('loadSettings() writes nothing when there is nothing to migrate', () => {
  const kv = memoryStore();
  assert.deepEqual(loadSettings(kv).settings, defaultSettings());
  assert.equal(kv.writes, 0);
  assert.equal(kv.data.size, 0);
});

test("loadSettings() honours yf:sound 'off' for this visit but keeps a newer build's settings and the old key", () => {
  const newer = JSON.stringify({ version: 2, volume: { master: 10 } });
  const kv = memoryStore({ [SETTINGS_KEY]: newer, [LEGACY_SOUND_KEY]: 'off' });
  const r = loadSettings(kv);
  assert.equal(r.settings.volume.master, 0);
  assert.equal(r.writable, false);
  assert.equal(kv.data.get(SETTINGS_KEY), newer);
  assert.equal(kv.data.get(LEGACY_SOUND_KEY), 'off');
});

test('volumeGain(): the square of the slider; master at 100 % keeps the old 0.6', () => {
  assert.equal(volumeGain('master', 100), 0.6);
  assert.equal(volumeGain('master', 0), 0);
  assert.equal(volumeGain('music', 100), 1);
  assert.equal(volumeGain('music', 50), 0.25);
  assert.equal(volumeGain('effects', 0), 0);
  assert.ok(Math.abs(volumeGain('master', 50) - 0.15) < 1e-12);
});

test("soundEnabled(): yf:sound 'off' set on a running page silences sound at once (rule 11)", () => {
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
    assert.equal(soundEnabled(), true);
    data.set('yf:sound', 'off');
    assert.equal(soundEnabled(), false);
  } finally {
    delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});
