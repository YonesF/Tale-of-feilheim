import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_RECIPES, Bag } from '../src/game/systems/craft.ts';
import { discardItem, newBagView, renderBag } from '../src/game/systems/bag-ui.ts';

const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

test('the bag screen shows each carried item once: the hotbar is its first row and the grid holds the rest (T-067)', () => {
  const bag = new Bag();
  for (let i = 0; i < 9; i++) bag.add(['stick', 'stone', 'soil', 'plank', 'stone-pick', 'timber-station', 'copper-raw', 'copper-bar', 'bone-raw'][i]);
  bag.add('iron-raw');
  const html = renderBag(bag, '', new Set(), newBagView());
  assert.equal(count(html, /data-hslot="/g), 9);
  assert.equal(count(html, /data-item="/g), 1, 'only the item off the hotbar is in the grid');
  assert.match(html, /data-item="iron-raw"/);
  assert.equal(count(html, /class="g-islot[^"]*"[^>]*data-item=|<span class="g-islot is-empty"/g), 40, 'the grid keeps four rows of ten');
});

test('an item picked from the hotbar can be put back in the bag, and unhold empties its slot', () => {
  const bag = new Bag();
  bag.add('stick', 3);
  const view = { ...newBagView(), picked: 'stick' };
  assert.match(renderBag(bag, '', new Set(), view), /data-unhold/);
  assert.ok(bag.unhold('stick'));
  assert.equal(bag.hotbar.includes('stick'), false);
  assert.equal(bag.count('stick'), 3, 'still carried');
  assert.equal(bag.unhold('stick'), false);
  assert.doesNotMatch(renderBag(bag, '', new Set(), view), /data-unhold/, 'nothing to take off when it is not held');
});

test('crafting shows one tab per station, its recipes as slots, and a Craft button only enabled when it can be made', () => {
  const bag = new Bag();
  bag.add('stick', 3);
  bag.add('stone', 3);
  const hand = renderBag(bag, '', new Set(), newBagView());
  assert.equal(count(hand, /data-tab="/g), 4);
  assert.equal(count(hand, /data-recipe="/g), ALL_RECIPES.filter((r) => r.at === 'hand').length);
  assert.match(hand, /data-craft="[^"]+" data-autofocus>Craft/, 'the first recipe that can be made is chosen');
  const far = renderBag(bag, '', new Set(), { ...newBagView(), tab: 'furnace' });
  assert.match(far, /No furnace near/);
  assert.match(far, /aria-disabled="true">Craft/);
  const near = renderBag(bag, '', new Set(['furnace']), { ...newBagView(), tab: 'furnace' });
  assert.doesNotMatch(near, /No furnace near/);
});

test('the bin confirms one item at a time and undo restores its slot without duplicating it', () => {
  const bag = new Bag();
  bag.add('stick', 2);
  const view = newBagView();
  view.picked = 'stick';
  assert.match(discardItem(bag, view), /confirm/);
  assert.equal(bag.count('stick'), 2);
  discardItem(bag, view);
  assert.equal(bag.count('stick'), 1);
  discardItem(bag, view);
  discardItem(bag, view);
  assert.equal(bag.count('stick'), 2);
  assert.equal(bag.held, 'stick');
  bag.add('stone');
  bag.unhold('stone');
  view.picked = 'stone';
  discardItem(bag, view);
  discardItem(bag, view);
  assert.equal(bag.count('stone'), 0);
  discardItem(bag, view);
  assert.equal(bag.count('stone'), 1);
  assert.equal(bag.hotbar.includes('stone'), false);
});
