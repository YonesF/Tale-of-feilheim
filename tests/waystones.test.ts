/** The waystones of the East Road (T-144): one to each land, easy to reach, safe beside, on the map once awake. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANDS, landOf, WAY, WAYSTONES, waySpawn } from '../src/game/data/waystones.ts';
import { WATCHFIRES } from '../src/game/data/horrors.ts';
import { emptySave, parseSave } from '../src/game/systems/save.ts';
import { flagOf, MARKERS, visibleMarkers } from '../src/game/worldmap/atlas.ts';
import { biomeAt, BIOMES, surface, wilds } from '../src/game/world/wilds.ts';

const T = 16;
const road = wilds();
const top = surface();

test('every land of the road has one waystone, a few steps in, on level ground and clear of foes, fires and ruins', () => {
  assert.deepEqual(LANDS, BIOMES.map((b) => b.id));
  for (const b of BIOMES) {
    const stones = road.entities.filter((e) => e.id === waySpawn(b.id));
    assert.equal(stones.length, 1, b.name);
    const c = Math.floor(stones[0].x / T);
    assert.equal(biomeAt(c).id, b.id);
    assert.ok(c - b.from < 40, `${b.name}: ${c - b.from} columns in`);
    assert.equal(stones[0].y, top[c] * T);
    assert.ok(top[c - 1] === top[c] && top[c + 1] === top[c]);
    for (const e of road.entities) {
      if (e.kind === 'foe') assert.ok(Math.abs(e.x / T - c) >= 8, `${e.foe} beside the ${b.name} stone`);
      else if (e !== stones[0] && !['decor', 'trigger', 'torch', 'blade'].includes(e.kind)) assert.ok(Math.abs(e.x / T - c) >= 4, `${e.kind} on the ${b.name} stone`);
    }
    assert.ok(Math.abs(road.spawns[waySpawn(b.id)] - stones[0].x) <= 3 * T);
  }
});

test('a stone shows on the map and can be travelled to once it is awake, and stays so in the save', () => {
  const save = emptySave();
  const areas = new Set(['wilds']);
  for (const b of LANDS) save.progress.flags[flagOf(`wilds.${b}`)] = true;
  assert.ok(!visibleMarkers(save.progress.flags, areas).some((m) => m.kind === 'waystone'));
  save.progress.flags[WAY + 'm'] = true;
  const { flags } = parseSave(JSON.stringify(save)).save.progress;
  assert.deepEqual(visibleMarkers(flags, areas).filter((m) => m.kind === 'waystone').map((m) => m.travel), ['wilds:way-m']);
  assert.equal(MARKERS.filter((m) => m.kind === 'waystone').length, 13);
});

test('a waystone is no rest: the road’s fires are as few as before', () => {
  assert.deepEqual(road.entities.filter((e) => e.kind === 'shrine').map((e) => e.id).sort(), WATCHFIRES.map((f) => f.id).sort());
  assert.equal(landOf('way-r'), 'r');
  for (const id of [undefined, 'way-', 'way-z', 'way-constructor', 'ordeal-r']) assert.equal(landOf(id), null);
  assert.equal(new Set(LANDS.map((b) => WAYSTONES[b].name)).size, 13);
});
