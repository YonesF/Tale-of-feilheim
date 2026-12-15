import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedKey, hotbarIndex, keyAction, keyOwner, keyNames, parseKeys, resetKeys, setKey, slots } from '../src/game/engine/keybinds.ts';
import { actName, controlRows, fillControls, skipName, tipText } from '../src/game/systems/prompts.ts';
import { renderKeyEditor } from '../src/game/systems/key-editor.ts';

test('keyboard settings reject unsafe, partial or duplicate bindings without losing defaults', () => {
  const original = slots.map(s => s.code);
  const custom = [...original];
  custom[0] = 'KeyV';
  assert.deepEqual(parseKeys(custom), custom);
  for (const bad of [null, {}, [], custom.slice(1), ...['Escape', 'Tab', 'KeyD', 'constructor', '<script>'].map(code => [code, ...custom.slice(1)])])
    assert.deepEqual(parseKeys(bad), original);
  assert.ok(original.every(allowedKey));
  assert.equal(keyAction('Escape'), 'back');
  assert.equal(renderKeyEditor().match(/data-bind="/g)?.length, original.length);
});

test('keyboard changes update hints and help, leaving the pad alone', () => {
  try {
    assert.ok(setKey(keyOwner('KeyE'), 'KeyV'));
    assert.equal(keyAction('KeyE'), undefined);
    assert.equal(keyAction('KeyV'), 'interact');
    assert.equal(keyAction('Enter'), 'interact');
    assert.equal(actName('keyboard'), 'V');
    assert.equal(skipName('keyboard'), 'Space / V');
    assert.equal(fillControls('Press {interact}.', 'keyboard'), 'Press V.');
    assert.match(tipText('move', 'keyboard'), /V — Talk/);
    assert.ok(controlRows('keyboard').some(([keys]) => keys === 'V / Enter'));
    assert.equal(actName('gamepad'), 'Y');
  } finally { resetKeys(); }
});

test('a collision requires confirmation, including swaps with alternate keys and hotbar slots', () => {
  try {
    const index = keyOwner('KeyZ');
    assert.equal(setKey(index, 'Escape'), false);
    assert.equal(setKey(index, 'Digit3'), false);
    assert.equal(hotbarIndex('Digit3'), 2);
    assert.equal(keyAction('KeyZ'), 'jump');
    assert.equal(setKey(index, 'Digit3', true), true);
    assert.equal(hotbarIndex('Digit3'), -1);
    assert.equal(hotbarIndex('KeyZ'), 2);
    assert.equal(keyAction('Digit3'), 'jump');
    assert.deepEqual(keyNames('jump'), ['Space', '3', 'K']);
  } finally { resetKeys(); }
  assert.equal(keyAction('KeyZ'), 'jump');
  assert.equal(hotbarIndex('Digit3'), 2);
});
