/**
 * Node unit tests for gathering, crafting and the dig rules (T-055, D-048): the bag and its hotbar, the recipes made
 * by hand, which tiles the pick breaks, where blocks may go, the hand's reach and the autotile edge mask.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bag, HOTBAR_SLOTS, ITEMS, RECIPES } from '../src/game/systems/craft.ts';
import { DIGGABLE, REACH, canPlace, digInfo, edgeMask, inReach, setTile, tileAt } from '../src/game/systems/dig.ts';

const T = 16;
const recipe = (id: string) => RECIPES.find((r) => r.id === id)!;

test('the bag counts items, fills the hotbar in order and empties a slot when its item runs out (T-055)', () => {
  const b = new Bag();
  assert.equal(HOTBAR_SLOTS, 9);
  assert.equal(b.add('stick', 2), 2);
  assert.equal(b.add('stone'), 1);
  assert.deepEqual(b.hotbar.slice(0, 3), ['stick', 'stone', null]);
  assert.equal(b.add('stick', 1), 1);
  assert.equal(b.count('stick'), 3);
  assert.deepEqual(b.hotbar.slice(0, 3), ['stick', 'stone', null], 'more of an item keeps its slot');
  assert.equal(b.take('stick', 4), false, 'cannot take more than carried');
  assert.equal(b.count('stick'), 3);
  assert.equal(b.take('stick', 3), true);
  assert.equal(b.count('stick'), 0);
  assert.equal(b.hotbar[0], null, 'its slot empties');
  b.add('soil');
  assert.equal(b.hotbar[0], 'soil', 'the first empty slot is taken again');
  assert.equal(b.add('stone', 5000), 998, 'a stack of blocks holds 999 (T-065)');
  assert.equal(b.count('stone'), 999);
  assert.equal(b.add('stone'), 0);
  assert.deepEqual(b.entries().map(([id]) => id), ['stone', 'soil']);
});

test('the hotbar selection wraps both ways and names the held item (T-055)', () => {
  const b = new Bag();
  b.add('stick');
  assert.equal(b.held, 'stick');
  b.cycle(-1);
  assert.equal(b.selected, 8);
  assert.equal(b.held, null);
  b.cycle(2);
  assert.equal(b.selected, 1);
  b.select(9);
  assert.equal(b.selected, 0);
  b.select(-10);
  assert.equal(b.selected, 8);
});

test('the stone pick takes 3 sticks and 3 stones, and nothing is spent when short (T-055)', () => {
  const b = new Bag();
  const pick = recipe('pick');
  assert.deepEqual(pick.needs, { stick: 3, stone: 3 });
  b.add('stick', 3);
  b.add('stone', 2);
  assert.equal(b.canCraft(pick), false);
  assert.equal(b.craft(pick), false);
  assert.equal(b.count('stick'), 3, 'nothing spent');
  b.add('stone');
  assert.equal(b.craft(pick), true);
  assert.equal(b.count('stone-pick'), 1);
  assert.equal(b.count('stick'), 0);
  assert.equal(b.count('stone'), 0);
  assert.deepEqual(b.hotbar.slice(0, 2), ['stone-pick', null], 'the pick takes the first slot the materials freed');
  b.add('stick', 3);
  b.add('stone', 3);
  assert.equal(b.canCraft(pick), false, 'a tool does not stack, so a second pick does not fit');
  assert.equal(ITEMS['stone-pick'].use, 'tool');
});

test('a stick makes two planks (T-055)', () => {
  const b = new Bag();
  b.add('stick');
  assert.equal(b.craft(recipe('plank')), true);
  assert.equal(b.count('plank'), 2);
  assert.equal(b.count('stick'), 0);
  assert.equal(ITEMS.plank.places, 'p');
  assert.equal(ITEMS.soil.places, 'd');
  assert.equal(ITEMS.stone.places, 'r');
});

test('the pick breaks soil, rock and planks with their drops, and refuses ward stone and every story tile (T-055)', () => {
  const map = ['dr.', 'pw#', 'BX='];
  assert.deepEqual(digInfo(map, 0, 0), { drops: 'soil', time: 0.3, hard: 1 });
  assert.deepEqual(digInfo(map, 1, 0), { drops: 'stone', time: 0.6, hard: 1 });
  assert.deepEqual(digInfo(map, 0, 1), { drops: 'plank', time: 0.15, hard: 1 });
  // A pick breaks only ground no harder than its power (T-065).
  assert.equal(digInfo(map, 1, 0, 0), null);
  assert.deepEqual(digInfo(map, 1, 0, 1)?.drops, 'stone');
  // The kingdom's ground breaks to a pick where an area may be dug (the Wildlands, T-069); the hand checks that first.
  assert.deepEqual(digInfo(map, 2, 1)?.drops, 'soil');
  for (const [c, r] of [[2, 0], [1, 1], [0, 2], [1, 2], [2, 2], [5, 5], [-1, 0]]) assert.equal(digInfo(map, c, r), null, `${c},${r}`);
  assert.deepEqual(Object.keys(DIGGABLE).sort(), [...'#abcdefhijknopqrsuvxyz'].sort());
});

test('a block goes only into air that leans on ground or a plank, inside the area, and never into a body (T-055)', () => {
  const map = ['.....', '..d..', '.....', 'w...p', '.....', '..#..'];
  assert.equal(canPlace(map, 2, 0, T, []), true, 'above soil');
  assert.equal(canPlace(map, 1, 1, T, []), true, 'beside soil');
  assert.equal(canPlace(map, 2, 2, T, []), true, 'below soil');
  assert.equal(canPlace(map, 1, 3, T, []), true, 'beside ward stone');
  assert.equal(canPlace(map, 3, 3, T, []), true, 'beside a plank');
  assert.equal(canPlace(map, 0, 0, T, []), false, 'nothing to lean on');
  assert.equal(canPlace(map, 1, 0, T, []), false, 'a corner is no footing');
  assert.equal(canPlace(map, 2, 4, T, []), true, 'the kingdom ground (#) is footing, for the Wildlands (T-069)');
  assert.equal(canPlace(map, 2, 1, T, []), false, 'not into a tile');
  assert.equal(canPlace(map, 5, 0, T, []), false, 'outside the area');
  assert.equal(canPlace(map, 2, -1, T, []), false);
  // A body overlapping the tile by one pixel blocks it; one touching its edge does not.
  assert.equal(canPlace(map, 2, 0, T, [{ x: 2 * T + 15, y: 0, w: 10, h: 10 }]), false);
  assert.equal(canPlace(map, 2, 0, T, [{ x: 3 * T, y: 0, w: 10, h: 10 }]), true);
  assert.equal(canPlace(map, 2, 0, T, [{ x: 0, y: T, w: 100, h: 10 }]), true);
});

test('the hand reaches 5 tiles across and 4 up or down from the tile at the wanderer centre (T-055)', () => {
  assert.deepEqual(REACH, { cols: 5, rows: 4 });
  const cx = 10 * T + 8;
  const cy = 10 * T + 8;
  assert.deepEqual(tileAt(cx, cy, T), { c: 10, r: 10 });
  assert.equal(inReach(15, 10, cx, cy, T), true);
  assert.equal(inReach(16, 10, cx, cy, T), false);
  assert.equal(inReach(5, 14, cx, cy, T), true);
  assert.equal(inReach(5, 15, cx, cy, T), false);
  assert.equal(inReach(10, 6, cx, cy, T), true);
  assert.equal(inReach(10, 5, cx, cy, T), false);
});

test('setTile edits one tile, and edges open on each side that faces air or a plank (T-055)', () => {
  const map = ['.....', '.ddr.', '.dw..', '.pd..'];
  setTile(map, 4, 0, 'd');
  assert.equal(map[0], '....d');
  // Bits: 1 top, 2 right, 4 bottom, 8 left.
  assert.equal(edgeMask(map, 1, 1), 1 | 8);
  assert.equal(edgeMask(map, 2, 1), 1);
  assert.equal(edgeMask(map, 3, 1), 1 | 2 | 4);
  assert.equal(edgeMask(map, 2, 2), 2);
  assert.equal(edgeMask(map, 1, 2), 8 | 4, 'a plank below opens the bottom edge');
  assert.equal(edgeMask(map, 2, 3), 8 | 2, "the area's edge stays closed");
  assert.equal(edgeMask(map, 4, 0), 4 | 8);
});

test('the bag saves and restores; a stale or forged save cannot break its rules (T-056)', () => {
  const b = new Bag();
  b.add('stick', 4);
  b.add('stone-pick');
  b.select(1);
  const state = b.toState();
  assert.deepEqual(state, { counts: [['stick', 4], ['stone-pick', 1]], hotbar: ['stick', 'stone-pick', null, null, null, null, null, null, null], selected: 1 });
  const c = new Bag();
  c.restore(state);
  assert.deepEqual(c.toState(), state);
  assert.equal(c.held, 'stone-pick');
  // Unknown items go, counts are cut to a stack, a slot may only name a carried item once.
  c.restore({ counts: [['stone', 5000], ['dragonglass', 3], ['pick', 4], ['soil', 0]], hotbar: ['pick', 'pick', 'dragonglass', 'stone', 'soil'], selected: -3 });
  assert.deepEqual(c.entries(), [['stone', ITEMS.stone.stack], ['stone-pick', 1]]);
  assert.deepEqual(c.hotbar.slice(0, 5), ['stone-pick', null, null, 'stone', null]);
  assert.equal(c.selected, HOTBAR_SLOTS - 3);
});

test('the bag says when it changes, so the game saves it (T-056)', () => {
  const b = new Bag();
  let n = 0;
  b.onChange = () => n++;
  b.add('stick', 3);
  b.take('stick');
  b.select(2);
  b.select(2);
  b.add('stone-pick');
  b.add('stone-pick');
  assert.equal(n, 4, 'added, taken, chosen, added; choosing the same slot or a full stack is no change');
});

test('anything carried can be put in a hotbar slot, even with all nine full; a held item swaps places (T-063 review)', () => {
  const b = new Bag();
  const ids = ['stick', 'stone', 'soil', 'plank', 'stone-pick', 'copper-raw', 'copper-bar', 'iron-raw', 'iron-bar'];
  for (const id of ids) b.add(id);
  assert.ok(!b.hotbar.includes(null), 'nine full');
  b.add('copper-pick');
  assert.ok(!b.hotbar.includes('copper-pick'), 'no room by itself');
  b.select(4);
  assert.equal(b.hold('copper-pick'), true);
  assert.equal(b.held, 'copper-pick');
  // Holding something already in another slot swaps the two.
  assert.equal(b.hold('stick', 4), true);
  assert.equal(b.hotbar[0], 'copper-pick');
  assert.equal(b.hotbar[4], 'stick');
  assert.equal(b.hold('silver-pick'), false, 'not carried');
});
