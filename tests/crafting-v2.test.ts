/**
 * Crafting v2 (T-063): stations set down in the world, the Undercroft's ores behind ever stronger picks, and blocks to
 * build with. The chain must be playable end to end: everything live can be had from the ground and the recipes.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALL_RECIPES, Bag, ITEMS, recipesAt, type CraftAt } from '../src/game/systems/craft.ts';
import { DIGGABLE, GROUND, STATIONS, canPlace, digInfo, digTime, stationsNear } from '../src/game/systems/dig.ts';
import { cellOfTile } from '../src/game/systems/area.ts';
import { Cell } from '../src/game/engine/physics.ts';

const live = Object.values(ITEMS).filter((i) => i.status === 'live');
const power = (id: string) => ITEMS[id].power ?? 0;

test('every live item can be had: from the ground, from forage, or made from what can be had', () => {
  // What the world gives: forage (sticks, stones) and what the pick breaks, gated by the best pick yet made.
  const have = new Set<string>(['stick', 'stone']);
  let best = 0;
  for (let round = 0; round < 50; round++) {
    let grew = false;
    for (const d of Object.values(DIGGABLE)) if (d.hard <= best && !have.has(d.drops)) (have.add(d.drops), (grew = true));
    for (const r of ALL_RECIPES) {
      if (have.has(r.makes) || !Object.keys(r.needs).every((id) => have.has(id))) continue;
      // A station's recipe needs that station made first.
      const station = { workbench: 'timber-station', furnace: 'stone-station', anvil: 'copper-station', hand: '' }[r.at];
      if (station && !have.has(station)) continue;
      have.add(r.makes);
      grew = true;
    }
    for (const id of have) if (ITEMS[id].family === 'pick') best = Math.max(best, power(id));
    if (!grew) break;
  }
  assert.deepEqual(live.map((i) => i.id).filter((id) => !have.has(id)), [], 'unreachable live items');
});

test('each ore needs the pick before it: stone breaks bone and copper, copper breaks iron, iron silver, silver emberstone', () => {
  const tiles = ['kuive'];
  const breaks = (pick: string) => [...'kuive'].filter((_, c) => digInfo(tiles, c, 0, power(pick)) !== null).join('');
  assert.equal(breaks('stone-pick'), 'ku');
  assert.equal(breaks('copper-pick'), 'kui');
  assert.equal(breaks('iron-pick'), 'kuiv');
  assert.equal(breaks('silver-pick'), 'kuive');
  // Picks rise: every live pick is at least as strong as the one it needs to be made.
  assert.ok(power('stone-pick') < power('copper-pick') && power('copper-pick') < power('iron-pick') && power('iron-pick') < power('silver-pick'));
});

test('a stronger pick digs faster; the stone pick keeps its T-055 times', () => {
  assert.equal(digTime(DIGGABLE.d, power('stone-pick')), DIGGABLE.d.time);
  assert.equal(digTime(DIGGABLE.r, power('stone-pick')), DIGGABLE.r.time);
  assert.ok(digTime(DIGGABLE.r, power('iron-pick')) < DIGGABLE.r.time);
  assert.ok(digTime(DIGGABLE.i, power('silver-pick')) < digTime(DIGGABLE.i, power('copper-pick')));
});

test('what is built comes back to any pick, and blocks are solid ground while stations stand open', () => {
  for (const it of live) {
    if (!it.places) continue;
    const d = DIGGABLE[it.places];
    assert.ok(d, `${it.id} places '${it.places}', which the pick must break`);
    assert.equal(d.drops, it.id, `${it.places} gives back ${it.id}`);
    assert.equal(d.hard, 1, `${it.id} comes back to the first pick (R-E2)`);
    const solid = cellOfTile(it.places, 'cave') === Cell.Solid;
    if (it.places in STATIONS) assert.equal(cellOfTile(it.places, 'cave'), Cell.Air, `${it.id} stands open`);
    else if (it.places !== 'p') assert.ok(solid && GROUND.includes(it.places), `${it.id} is solid ground`);
  }
  for (const ch of 'okuive') assert.equal(cellOfTile(ch, 'cave'), Cell.Solid, ch);
});

test('a station stands on ground, nothing else; a block may lean on anything', () => {
  const map = ['.....', '.....', 'rr...'];
  assert.equal(canPlace(map, 0, 1, 16, [], 'n'), true, 'on rock');
  assert.equal(canPlace(map, 3, 1, 16, [], 'n'), false, 'over air');
  assert.equal(canPlace(['.....', 'r....', '.....'], 1, 1, 16, [], 'f'), false, 'beside rock only');
  assert.equal(canPlace(['.....', 'r....', '.....'], 1, 1, 16, [], 's'), true, 'a brick leans beside');
});

test('the bag offers a station’s recipes only beside one; hand recipes always', () => {
  const T = 16;
  const tiles = ['..........', '..........', 'n.........', 'rrrrrrrrrr'];
  const near = stationsNear(tiles, 3 * T, 2 * T, T);
  assert.deepEqual([...near], ['workbench']);
  const far = stationsNear(['...........n', 'rrrrrrrrrrrr'], 0, 0, T);
  assert.equal(far.size, 0, 'eleven tiles off is out of reach');
  const at = (s: Set<CraftAt>) => new Set(recipesAt(s).map((r) => r.at));
  assert.deepEqual([...at(new Set())], ['hand']);
  assert.ok(at(new Set<CraftAt>(['furnace'])).has('furnace'));
  // Smelting: two ore make a bar.
  const bag = new Bag();
  bag.add('copper-raw', 4);
  const bar = ALL_RECIPES.find((r) => r.id === 'copper-bar')!;
  assert.equal(bar.at, 'furnace');
  assert.ok(bag.craft(bar) && bag.craft(bar));
  assert.equal(bag.count('copper-bar'), 2);
  assert.equal(bag.craft(bar), false);
});
