/**
 * Node unit tests for the item catalogue (T-065, D-050): its size, stable ids, the tiers × families grid, that every
 * item has a use and a note (R-P1), that only live items can be gathered or made, and that every recipe names items
 * that exist.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOGUE, CATALOGUE_RECIPES, FAMILIES, ICON_INDEX, ITEM_ALIASES, MATERIALS, item } from '../src/game/data/catalogue.ts';
import { HOTBAR_SLOTS, ITEMS, RECIPES } from '../src/game/systems/craft.ts';
import { SAVE_HOTBAR_SLOTS } from '../src/game/systems/save.ts';
import { DIGGABLE, PLACEABLE } from '../src/game/systems/dig.ts';

test('the catalogue holds at least 500 items, each id once, in a fixed order the icon sheet follows (T-065)', () => {
  assert.ok(CATALOGUE.length >= 500, `${CATALOGUE.length} items`);
  assert.equal(new Set(CATALOGUE.map((it) => it.id)).size, CATALOGUE.length);
  CATALOGUE.forEach((it, i) => assert.equal(ICON_INDEX.get(it.id), i));
  for (const it of CATALOGUE) assert.match(it.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, it.id);
});

test('the twelve tiers each give every family that fits them (T-065)', () => {
  assert.equal(MATERIALS.length, 12);
  for (const [i, m] of MATERIALS.entries())
    for (const f of FAMILIES) {
      const fits = (!f.kinds || (f.kinds as readonly string[]).includes(m.kind)) && !f.skip?.includes(m.id);
      const found = CATALOGUE.filter((it) => it.material === m.id && it.family === f.id);
      assert.equal(found.length, fits ? 1 : 0, `${m.id} ${f.id}`);
      if (fits) assert.equal(found[0].tier, i + 1);
    }
  // "Common crafted": every tier crafts a sword, a spear, a bow and a hammer.
  for (const m of MATERIALS) for (const f of ['sword', 'spear', 'bow', 'warhammer']) assert.ok(CATALOGUE_RECIPES.some((r) => r.makes === `${m.id}-${f}`), `${m.id}-${f}`);
  // Picks get stronger tier by tier.
  const picks = CATALOGUE.filter((it) => it.family === 'pick').map((it) => it.power ?? 0);
  assert.deepEqual(picks, [...picks].sort((a, b) => a - b));
});

test('every item says what it is for and has a sane stack; gear and trinkets never stack (R-P1, T-065)', () => {
  for (const it of CATALOGUE) {
    assert.ok(it.name.trim().length > 1, it.id);
    assert.ok(it.note.trim().length >= 12, `${it.id}: "${it.note}"`);
    assert.ok(Number.isInteger(it.stack) && it.stack >= 1 && it.stack <= 999, it.id);
    if (['weapon', 'armour', 'trinket', 'tool'].includes(it.use) && it.family !== 'arrows') assert.equal(it.stack, 1, it.id);
    assert.ok([0, 1, 2].includes(it.icon.g), it.id);
  }
});

test('rare weapons are found, never made: only dungeons and bosses give them (T-065)', () => {
  const rare = CATALOGUE.filter((it) => it.source === 'dungeon' || it.source === 'boss');
  assert.ok(rare.length >= 40, `${rare.length} rare items`);
  for (const it of rare) assert.equal(CATALOGUE_RECIPES.some((r) => r.makes === it.id), false, `${it.id} has a recipe`);
});

test('only live items can be had: the live set is the dig site’s, and every recipe names real items (T-065, T-063)', () => {
  const live = CATALOGUE.filter((it) => it.status === 'live').map((it) => it.id).sort();
  assert.deepEqual(live, [
    ...['plank', 'soil', 'stick', 'stone', 'stone-pick', 'timber-block', 'timber-station', 'stone-brick', 'stone-station'],
    ...['bone', 'copper', 'iron', 'silver', 'ember'].flatMap((m) => [`${m}-raw`, `${m}-brick`, `${m}-pick`, ...(m === 'bone' ? [] : [`${m}-bar`])]),
    'copper-station',
  ].sort());
  for (const r of CATALOGUE_RECIPES) {
    assert.ok(item(r.makes), `${r.id} makes ${r.makes}`);
    for (const id of Object.keys(r.needs)) assert.ok(item(id), `${r.id} needs ${id}`);
    assert.ok(r.count >= 1);
  }
  // What the bag offers by hand makes live items from live items, so nothing offered is out of reach.
  assert.deepEqual(RECIPES.map((r) => r.id).sort(), ['pick', 'plank', 'timber-station']);
  for (const r of RECIPES) for (const id of Object.keys(r.needs)) assert.equal(ITEMS[id].status, 'live', `${r.id} needs ${id}`);
  // What the ground drops and the blocks place are live and agree with the dig rules.
  for (const d of Object.values(DIGGABLE)) assert.equal(ITEMS[d.drops].status, 'live');
  assert.deepEqual([...PLACEABLE].sort(), [...'acdfhjnprsxyz'].sort());
});

test('old ids still load: the T-055 pick is the stone pick, and the save keeps the hotbar’s length (T-065)', () => {
  assert.equal(ITEM_ALIASES.pick, 'stone-pick');
  assert.equal(item('pick')?.id, 'stone-pick');
  for (const to of Object.values(ITEM_ALIASES)) assert.ok(ITEMS[to], to);
  for (const from of Object.keys(ITEM_ALIASES)) assert.equal(ITEMS[from], undefined, `${from} is both an alias and an item`);
  assert.equal(SAVE_HOTBAR_SLOTS, HOTBAR_SLOTS);
});
