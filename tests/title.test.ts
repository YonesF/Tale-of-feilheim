/**
 * Tests for the main menu (T-047, D-037): what the title reads from a stored journey, the credits,
 * and New game's `startOver()`, which backs a journey up before it writes a new one.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SAVE_BACKUP_REPLACED_PREFIX,
  SAVE_KEY,
  createLocalStorageSaveStore,
  emptyBag,
  emptyTree,
  parseSave,
  startOver,
  type StorageLike,
} from '../src/game/systems/save.ts';
import { FILM_CREDITS, FONT_CREDITS, renderCredits, renderNewGame, titleState } from '../src/game/systems/title.ts';
import type { HeroLook } from '../src/game/data/looks.ts';

const NOW = '2026-12-11T12:00:00.000Z';
const LOOK: HeroLook = { cls: 'ember', hair: 'braid', hairColour: 'frost', skin: 'umber', face: 'beard', cape: 'none', helm: false };

function journey(character: Record<string, unknown>): string {
  return JSON.stringify({ version: 1, createdAt: NOW, updatedAt: NOW, progress: { chests: ['c'], read: [], flags: { guardian: true } }, character });
}

/** In-memory storage; `fail` makes setItem throw for keys it matches. */
function memory(initial: Record<string, string> = {}, fail: (key: string) => boolean = () => false): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key)! : null),
    setItem: (key, value) => {
      if (fail(key)) throw new Error('quota');
      data.set(key, value);
    },
  };
}

test('titleState: nothing stored offers only a new game', () => {
  assert.deepEqual(titleState(null), { kind: 'none', summary: '' });
  assert.deepEqual(titleState('  '), { kind: 'none', summary: '' });
});

test('titleState: a journey names its class, souls, relics and day', () => {
  const wind = journey({ relics: ['emberheart'], souls: 42, look: { ...LOOK, cls: 'wind' } });
  assert.deepEqual(titleState(wind), { kind: 'saved', summary: 'Wind · 42 souls · 1 relic · 11 Dec 2026' });
  // A save from before looks existed is the Blade wanderer; no relics leaves them out.
  assert.equal(titleState(journey({ relics: [], souls: 1 })).summary, 'Blade · 1 soul · 11 Dec 2026');
});

test('titleState: newer and unreadable saves say so instead of a summary', () => {
  assert.equal(titleState(JSON.stringify({ version: 99 })).kind, 'newer');
  assert.equal(titleState('{not json').kind, 'unreadable');
  assert.match(titleState('{not json').summary, /keeps a copy/);
});

test('startOver backs the journey up, then writes a fresh save with the new look', () => {
  const old = journey({ relics: ['emberheart'], souls: 42 });
  const storage = memory({ [SAVE_KEY]: old });
  assert.equal(startOver(createLocalStorageSaveStore(storage), LOOK, NOW), 'started');
  assert.equal(storage.data.get(`${SAVE_BACKUP_REPLACED_PREFIX}${NOW}`), old);
  const fresh = parseSave(storage.data.get(SAVE_KEY)!, NOW);
  assert.equal(fresh.status, 'ok');
  assert.deepEqual(fresh.save.character, { relics: [], souls: 0, look: LOOK, bag: emptyBag(), tree: emptyTree() });
  assert.equal(fresh.save.progress.flags.guardian, false);
  assert.deepEqual(fresh.save.progress.chests, []);
});

test('startOver backs up even a save it cannot read or one from a newer version', () => {
  for (const old of ['{not json', JSON.stringify({ version: 99, character: { souls: 7 } })]) {
    const storage = memory({ [SAVE_KEY]: old });
    assert.equal(startOver(createLocalStorageSaveStore(storage), LOOK, NOW), 'started');
    assert.equal(storage.data.get(`${SAVE_BACKUP_REPLACED_PREFIX}${NOW}`), old);
  }
});

test('startOver never overwrites a journey it could not back up', () => {
  const old = journey({ relics: [], souls: 9 });
  const storage = memory({ [SAVE_KEY]: old }, (key) => key.startsWith(SAVE_BACKUP_REPLACED_PREFIX));
  assert.equal(startOver(createLocalStorageSaveStore(storage), LOOK, NOW), 'kept');
  assert.equal(storage.data.get(SAVE_KEY), old);
});

test('startOver keeps the journey when the new one cannot be written', () => {
  const old = journey({ relics: [], souls: 9 });
  const storage = memory({ [SAVE_KEY]: old }, (key) => key === SAVE_KEY);
  assert.equal(startOver(createLocalStorageSaveStore(storage), LOOK, NOW), 'kept');
  assert.equal(storage.data.get(SAVE_KEY), old);
  assert.equal(storage.data.get(`${SAVE_BACKUP_REPLACED_PREFIX}${NOW}`), old);
});

test('startOver with nothing stored writes no backup, and reports storage that cannot write', () => {
  const storage = memory();
  assert.equal(startOver(createLocalStorageSaveStore(storage), LOOK, NOW), 'started');
  assert.deepEqual([...storage.data.keys()], [SAVE_KEY]);
  assert.equal(startOver(createLocalStorageSaveStore(memory({}, () => true)), LOOK, NOW), 'unwritable');
});

test('the credits name every font as public/licenses/README.txt records it', () => {
  const readme = readFileSync(new URL('../public/licenses/README.txt', import.meta.url), 'utf8');
  const html = renderCredits();
  for (const f of FONT_CREDITS) {
    for (const part of [f.name, f.by, f.licence]) assert.ok(readme.includes(part), `README.txt lacks "${part}"`);
    assert.ok(html.includes(f.name), `the credits lack ${f.name}`);
  }
  assert.match(html, /href="licenses\/README\.txt"/);
});

test('the credits name the opening film\'s works by others as public/licenses/README.txt records them', () => {
  const readme = readFileSync(new URL('../public/licenses/README.txt', import.meta.url), 'utf8');
  const html = renderCredits();
  assert.match(html, /<dt>Opening film<\/dt>/);
  for (const f of FILM_CREDITS) {
    for (const part of [f.work, f.by, f.licence]) assert.ok(readme.includes(part), `README.txt lacks "${part}"`);
    assert.ok(html.includes(`<strong>${f.work}</strong> by ${f.by}`), `the credits lack ${f.work}`);
  }
});

test('New game asks first, with keeping the journey focused', () => {
  const html = renderNewGame({ kind: 'saved', summary: 'Wind · 42 souls' });
  assert.match(html, /data-title-back data-autofocus>Keep my journey</);
  assert.match(html, /Wind · 42 souls/);
  assert.match(html, /data-title-confirm/);
});
