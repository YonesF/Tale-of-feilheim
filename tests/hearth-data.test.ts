import assert from 'node:assert/strict';
import test from 'node:test';
import { BEASTS, FOES, KEEPERS } from '../src/game/hearth/data/foes.ts';
import { CATALOGUE } from '../src/game/data/catalogue.ts';
import { CROPS, FISH, ITEMS, KEEPSAKES, OWN_ICONS, itemOf } from '../src/game/hearth/data/items.ts';
import { LANDS, STRATA } from '../src/game/hearth/data/lands.ts';
import { GEMS, LOCKS, LOOT, SURE, URN } from '../src/game/hearth/data/loot.ts';
import { MATERIALS, MATERIAL_IDS } from '../src/game/hearth/data/materials.ts';
import { OBJECTS } from '../src/game/hearth/data/objects.ts';
import { PEOPLE } from '../src/game/hearth/data/people.ts';
import { RECIPES, recipesFor } from '../src/game/hearth/data/recipes.ts';
import { KIN } from '../src/game/hearth/data/herd.ts';
import { NIGHTS } from '../src/game/hearth/data/nights.ts';
import { SEASONS } from '../src/game/hearth/data/year.ts';
import { MILES } from '../src/game/hearth/data/goals.ts';
import { ROOMS } from '../src/game/hearth/data/rooms.ts';
import { HEARTH } from '../src/game/hearth/data/balance.ts';
import { ORES, TILES, tileId } from '../src/game/hearth/data/tiles.ts';

/** Every way a thing can come into somebody's hands without being made. */
export function found(): Set<string> {
  const got = new Set<string>(['wood', 'sapling', 'soil', 'stone', 'sand', 'clay']);
  for (const o of OBJECTS.values()) for (const [id] of o.wild?.drops ?? []) if (ITEMS.has(id)) got.add(id);
  for (const t of TILES) if (t?.wild && t.drop && ITEMS.has(t.drop)) got.add(t.drop);
  for (const l of LOOT) for (const q of [...l.common, ...l.fine]) got.add(q.id);
  for (const q of [...GEMS, ...URN]) got.add(q.id);
  for (const l of SURE) for (const id of l) got.add(id);
  for (const k of KEEPSAKES) got.add(k[0]);
  for (const f of FISH) got.add(f[0]);
  for (const it of ITEMS.values()) if (it.kind === 'curio') got.add(it.id);
  // Off foes and beasts (data/foes.ts), out of hives, for a keeper's fall.
  for (const k of [...FOES, ...BEASTS, ...KEEPERS]) for (const [id] of k.drops) got.add(id);
  // Out of the hives; from the Tide that was turned back; from the star that fell.
  for (const id of ['honey', 'memory-splinter', 'heartglass']) got.add(id);
  for (const p of PEOPLE) for (const [id] of p.gift) got.add(id);
  // From whoever lives in the coop and at the manger; from the feasts, the Long Nights, and the one before.
  for (const k of Object.values(KIN)) if (k.gives) got.add(k.gives);
  for (const z of SEASONS) got.add(z.feast.gift);
  for (const q of NIGHTS) got.add(q.gives);
  got.add('sunnivas-lamp');
  // For having held a great many kinds of things.
  for (const [, id] of MILES) got.add(id);
  return got;
}
test('every item has a picture, a name, a note and a worth of its own', () => {
  const names = new Map<string, string>();
  for (const it of ITEMS.values()) {
    assert.ok(it.name && it.note, it.id);
    assert.ok(it.worth > 0, `${it.id} is worth nothing`);
    assert.ok(!names.has(it.name), `${it.id} and ${names.get(it.name)} are both called ${it.name}`);
    names.set(it.name, it.id);
    if ('cat' in it.icon) assert.ok(CATALOGUE[it.icon.cat]);
  }
  assert.ok(OWN_ICONS.length > 200);
});
test('two items never share a picture', () => {
  const seen = new Map<string, string>();
  for (const it of ITEMS.values()) { const k = 'cat' in it.icon ? `c${it.icon.cat}` : it.icon.own; assert.ok(!seen.has(k), `${it.id} looks like ${seen.get(k)}`); seen.set(k, it.id); }
});
test('everything can be had: found, grown, won or made, starting from bare hands', () => {
  const got = found();
  for (const c of CROPS) if (got.has(`seed-${c[0]}`)) got.add(c[0]);
  const plans = new Set([...got].filter((id) => itemOf(id).kind === 'plan'));
  for (let moved = true; moved; ) {
    moved = false;
    for (const r of RECIPES) {
      if (got.has(r.out) || !r.needs.every(([id]) => got.has(id))) continue;
      if (r.at !== 'hand' && !got.has(r.at) && !(r.at === 'furnace' || r.at === 'anvil') ) continue;
      if (r.learn?.startsWith('plan:') && !plans.has(r.learn.slice(5))) continue;
      got.add(r.out);
      moved = true;
    }
  }
  const lost = [...ITEMS.keys()].filter((id) => !got.has(id));
  assert.deepEqual(lost, []);
});
test('every raw thing is good for something', () => {
  const used = new Set(RECIPES.flatMap((r) => r.needs.map((n) => n[0])));
  for (const h of HEARTH) for (const [id] of h.needs) used.add(id);
  const idle = [...ITEMS.values()].filter((it) => (it.kind === 'raw' || it.kind === 'part') && !used.has(it.id) && !it.tags.includes('fish') && !it.burn && it.worth < 3);
  assert.deepEqual(idle.map((i) => i.id), []);
});
test('no circle of making and selling pays', () => {
  for (const r of RECIPES) {
    const cost = r.needs.reduce((n, [id, k]) => n + itemOf(id).worth * k, 0);
    const gain = itemOf(r.out).worth * r.n;
    // Made things earn their work, up to half again; nothing becomes many times what went in.
    assert.ok(gain <= Math.max(cost * 1.75, cost + r.n), `${r.out}: ${cost} becomes ${gain}`);
  }
  // Nothing made goes back into what it was made of.
  for (const r of RECIPES) for (const [id, k] of r.needs) for (const back of recipesFor(id)) for (const [b, n] of back.needs) if (b === r.out) assert.ok((r.n / k) * (back.n / n) <= 1, `${r.out} and ${id} turn into each other for ever`);
});
test('every tool bites what its place in the order promises', () => {
  const need = new Map(ORES.map((o) => [o[1], o[3]]));
  const reach = (id: string) => Math.max(...MATERIAL_IDS.filter((m) => m !== 'timber').map((m) => (MATERIALS[m].tier <= MATERIALS[id as 'iron'].tier ? MATERIALS[m].power : 0)));
  assert.ok(MATERIALS.timber.power >= need.get('ore-coal')!);
  assert.ok(MATERIALS.stone.power >= need.get('ore-copper')!);
  for (const [ore, tool] of [['ore-iron', 'copper'], ['ore-silver', 'iron'], ['ore-ember', 'silver'], ['ore-gilded', 'silver'], ['ore-crimson', 'ember'], ['ore-gatesteel', 'ember'], ['ore-obsidian', 'crimson']] as const) assert.ok(reach(tool) >= need.get(ore)!, `${tool} does not bite ${ore}`);
  // And the strata themselves can be dug with what the stratum above gives.
  const rock = (n: number) => TILES[n]!.need;
  assert.ok(MATERIALS.stone.power >= rock(10) && MATERIALS.copper.power >= rock(11) && MATERIALS.iron.power >= rock(12) && MATERIALS.silver.power >= rock(13) && MATERIALS.ember.power >= rock(14));
});
test('the lands, the loot and the people ask for things that exist', () => {
  for (const l of [...LANDS, ...STRATA]) for (const g of [...('trees' in l ? l.trees : []), ...l.plants]) assert.ok(OBJECTS.has(g.k), g.k);
  for (const s of STRATA) for (const o of s.ores) assert.ok(tileId(o.tile) > 0);
  for (const l of LOOT) for (const q of [...l.common, ...l.fine]) assert.ok(ITEMS.has(q.id), q.id);
  for (const l of SURE) for (const id of l) assert.ok(ITEMS.has(id), id);
  for (const o of OBJECTS.values()) for (const [id] of o.wild?.drops ?? []) assert.ok(id === 'gem' || ITEMS.has(id), `${o.id} gives ${id}`);
  for (const id of LOCKS) if (id) assert.equal(itemOf(id).kind, 'key');
  assert.equal(PEOPLE.length, 12);
  for (const p of PEOPLE) {
    assert.equal(KEEPSAKES.filter((k) => k[2] === p.id).length, 3, p.id);
    for (const [id] of p.gift) assert.ok(ITEMS.has(id), id);
    assert.ok([...OBJECTS.values()].some((o) => o.id === p.wants || o.tags.includes(p.wants)), `${p.id} wants ${p.wants}`);
  }
  for (const r of ROOMS) for (const [tag, n] of r.needs) assert.ok([...OBJECTS.values()].filter((o) => o.cat !== 'wild' && (o.id === tag || o.tags.includes(tag) || o.station === tag)).length > 0 && n > 0, `${r.id}: ${tag}`);
  for (const h of HEARTH) for (const [id] of h.needs) assert.ok(ITEMS.has(id), id);
});
