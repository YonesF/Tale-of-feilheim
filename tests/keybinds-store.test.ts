/**
 * The stored keyboard layout (SAVE-7): `yf:keyboard-v2` keeps the changed slots by slot id, so adding a key binding
 * cannot reset a custom layout; an old `yf:keyboard-v1` array is still read by the slots it was written for.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseKeys, slots } from '../src/game/engine/keybinds.ts';

const defaults = slots.map((s) => s.code);
/** A new copy of the module, so it reads the storage this test sets up. */
const fresh = (n: number) => `../src/game/engine/keybinds.ts?stored=${n}`;
const at = (row: string, index = 0) => slots.findIndex((s) => s.row === row && s.index === index);

test('a v2 layout lays only its changed slots over the defaults, by slot id', () => {
  const keys = parseKeys({ 'interact:0': 'KeyV', 'hotbar:2': 'KeyB' });
  const want = [...defaults];
  want[at('interact')] = 'KeyV';
  want[at('hotbar', 2)] = 'KeyB';
  assert.deepEqual(keys, want);
  // Slots this build does not have (a row removed, or written by a newer build) and unsafe codes are left out, and the
  // rest of the layout still counts.
  assert.deepEqual(parseKeys({ 'interact:0': 'KeyV', 'hotbar:2': 'KeyB', 'fly:0': 'KeyN', 'map:0': 'Escape', constructor: 'KeyT', 'bag:0': 7 }), want);
});

test('a v2 layout always leaves every slot one key of its own, as a confirmed swap does', () => {
  // A slot given a key that a default slot holds swaps with it: the case of a binding added later whose default key the
  // player had already taken for something else.
  const keys = parseKeys({ 'interact:0': 'KeyQ' });
  assert.equal(keys[at('interact')], 'KeyQ');
  assert.equal(keys[at('skill2')], 'KeyE');
  assert.equal(new Set(keys).size, keys.length);
  const both = parseKeys({ 'interact:0': 'KeyQ', 'skill2:0': 'KeyQ' });
  assert.equal(new Set(both).size, both.length);
});

test('an old v1 array is read by the slots it was written for', () => {
  // Every slot moved one place on: only a reading in the right slot order gives this back.
  const rotated = [...defaults.slice(1), defaults[0]];
  assert.deepEqual(parseKeys(rotated), rotated);
});

test('a stored v1 layout loads, and the next change is kept as v2 with the v1 copy removed', async () => {
  const data = new Map<string, string>();
  const custom = [...defaults];
  custom[at('interact')] = 'KeyV';
  data.set('yf:keyboard-v1', JSON.stringify(custom));
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) },
  });
  const kb: typeof import('../src/game/engine/keybinds.ts') = await import(fresh(1));
  assert.equal(kb.keyAction('KeyV'), 'interact');
  assert.ok(kb.setKey(at('map'), 'KeyN'));
  assert.equal(data.has('yf:keyboard-v1'), false);
  assert.deepEqual(JSON.parse(data.get('yf:keyboard-v2')!), { 'interact:0': 'KeyV', 'map:0': 'KeyN' });
  const again: typeof import('../src/game/engine/keybinds.ts') = await import(fresh(2));
  assert.equal(again.keyAction('KeyV'), 'interact');
  assert.equal(again.keyAction('KeyN'), 'map');
  again.resetKeys();
  assert.equal(data.has('yf:keyboard-v2'), false);
});
