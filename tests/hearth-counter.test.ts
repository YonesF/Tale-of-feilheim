/** What the windows promise (T-176): where things come from, how rare they are, what they are for; and shelves that remember. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEMS, itemOf } from '../src/game/hearth/data/items.ts';
import { LANDS, STRATA } from '../src/game/hearth/data/lands.ts';
import { objOf } from '../src/game/hearth/data/objects.ts';
import { RECIPES } from '../src/game/hearth/data/recipes.ts';
import { HEARTH } from '../src/game/hearth/data/balance.ts';
import { count } from '../src/game/hearth/rules/bag.ts';
import { thingFits, trade, twin } from '../src/game/hearth/rules/build.ts';
import { STATION_NAMES } from '../src/game/hearth/rules/craft.ts';
import { hearthAsks, originsOf, RARITY, rarityOf, usesOf, wherefrom } from '../src/game/hearth/rules/origins.ts';
import { ask, restock, settleShelf, shown } from '../src/game/hearth/rules/trade.ts';
import { mendRealm } from '../src/game/hearth/save.ts';
import { freshRealm, type Realm } from '../src/game/hearth/state.ts';
import { World } from '../src/game/hearth/world.ts';

const realm = (): Realm => freshRealm('w-test', 'Test', 7, '7', 'steady', 0, 2);
const tell = (s: Realm, id: string, knows = true): string[] => wherefrom(s, id, (r) => STATION_NAMES[r.at], () => knows, 9);
const ground = (): World => { const w = new World(60, 40); for (let c = 0; c < 60; c++) for (let r = 20; r < 40; r++) w.set(c, r, 64); return w; };

test('every thing can say where it comes from, and names no place that does not hold it', () => {
  const places = new Set<string>([...LANDS, ...STRATA].map((l) => l.id));
  for (const it of ITEMS.values()) {
    const all = originsOf(it.id);
    assert.ok(all.length > 0, `${it.id} comes from nowhere`);
    for (const o of all) for (const k of o.at) assert.ok(places.has(k) || k === 'above' || k === 'any', `${it.id}: ${k}`);
    assert.ok(tell(realm(), it.id).length > 0, it.id);
  }
});
test('a place nobody has walked keeps its name', () => {
  const s = realm();
  const dark = tell(s, 'iron-raw').join(' ');
  for (const l of [...LANDS, ...STRATA]) assert.ok(!dark.toLowerCase().includes(l.name.toLowerCase()), dark);
  s.told.push('land:cistern');
  assert.match(tell(s, 'iron-raw').join(' '), /the Drowned Cisterns, and elsewhere/);
  assert.match(tell(s, 'iron-bar', false).join(' '), /You do not know how yet/);
});
test('rarity goes from plain to storied, and what cannot be bought or made stands at the top', () => {
  assert.equal(RARITY.length, 5);
  const seen = [0, 0, 0, 0, 0];
  for (const it of ITEMS.values()) seen[rarityOf(it.id)]!++;
  for (const n of seen) assert.ok(n > 20, seen.join());
  assert.equal(rarityOf('wood'), 0);
  assert.equal(rarityOf('root-heart'), 4);
  assert.ok(rarityOf('obsidian-pick') > rarityOf('iron-pick') && rarityOf('iron-pick') >= rarityOf('timber-pick'));
});
test('what a thing goes into is what the recipes ask for, and the Hearth is not forgotten', () => {
  for (const r of RECIPES) for (const [id] of r.needs) assert.ok(usesOf(id).some((q) => q.out === r.out), `${id} into ${r.out}`);
  HEARTH.forEach((h, i) => { for (const [id] of h.needs) { const n = hearthAsks(Math.max(1, i), id); assert.ok(n > 0 && n <= i + 1, `${id} at ${i + 1}`); } });
  assert.equal(hearthAsks(HEARTH.length, 'wood'), 0);
});
test('a finer piece takes the place of a plainer one, with all that was in it and whoever sleeps there', () => {
  const w = ground();
  const old = w.put('timber-chest', 10, 19, { bag: [{ id: 'wood', n: 5 }, null, { id: 'coal', n: 2 }], d: { only: 'x' } });
  const finer = objOf('gilded-chest');
  assert.ok(thingFits(w, finer, 10, 19), 'the way is not free');
  assert.equal(twin(w, finer, 10, 19), old);
  assert.equal(twin(w, finer, 11, 19), null, 'only exactly there');
  assert.equal(twin(w, objOf('timber-chest'), 10, 19), null, 'never for its own like');
  assert.equal(twin(w, objOf('iron-table'), 10, 19), null, 'a table is no chest');
  assert.deepEqual(trade(w, old, finer), []);
  const now = w.thing(10, 19, 1)!;
  assert.equal(now.k, 'gilded-chest');
  assert.equal(now.id, old.id, 'who had it still has it');
  assert.equal(now.bag!.length, finer.slots);
  assert.equal(count(now.bag!, 'wood') + count(now.bag!, 'coal'), 7);
  // Back into a smaller one: what does not fit is handed back, never lost.
  now.bag = Array.from({ length: finer.slots! }, () => ({ id: 'wood', n: 1 }));
  const small = objOf('timber-chest');
  const over = trade(w, now, small);
  assert.equal(over.length, finer.slots! - small.slots!);
  assert.equal(count(w.thing(10, 19, 1)!.bag!, 'wood') + over.length, finer.slots);
});
test('a shelf asks for each thing its own price, whatever stood there before', () => {
  const s = realm();
  const w = ground();
  const t = w.put('shelf-plain', 10, 18, { bag: [{ id: 'bread', n: 3 }, null] });
  settleShelf(s, t);
  ask(s, w, 'bread', 3);
  assert.equal(shown(w)[0]!.price, 3);
  t.bag![0] = { id: 'silver-sword', n: 1 };
  settleShelf(s, t);
  assert.equal(shown(w)[0]!.price, itemOf('silver-sword').worth, 'a sword for the price of bread');
  t.bag![1] = { id: 'bread', n: 1 };
  settleShelf(s, t);
  assert.equal(shown(w)[1]!.price, 3, 'and bread for what was last asked');
});
test('what was sold is set out again out of the chests, as many as there were and no more', () => {
  const s = realm();
  const w = ground();
  const t = w.put('shelf-plain', 10, 18, { bag: [{ id: 'bread', n: 3 }, { id: 'ladle', n: 1 }, null] });
  const chest = w.put('timber-chest', 20, 19, { bag: [{ id: 'bread', n: 10 }, { id: 'ladle', n: 1 }] });
  settleShelf(s, t);
  t.bag![0]!.n = 1;
  t.bag![1] = null;
  assert.equal(restock(s, w, [chest], () => true), 2);
  assert.equal(t.bag![0]!.n, 3);
  assert.equal(t.bag![1], null, 'a keepsake is never put up twice');
  assert.equal(count(chest.bag!, 'bread'), 8);
  assert.equal(restock(s, w, [chest], () => true), 0);
  t.bag![0] = null;
  assert.equal(restock(s, w, [chest], () => false), 0, 'nobody goes out of the light');
});
test('what is kept in sight, the prices and the hand at the shelves are saved, and nonsense is not', () => {
  const s = realm();
  const w = ground();
  s.wish = ['workbench', 'iron-chest'];
  s.stall.asks = { bread: 4 };
  s.stall.keep = true;
  const back = mendRealm(JSON.parse(JSON.stringify(s)), w);
  assert.deepEqual(back.wish, s.wish);
  assert.deepEqual(back.stall.asks, { bread: 4 });
  assert.equal(back.stall.keep, true);
  const odd = JSON.parse(JSON.stringify(s));
  odd.wish = ['nothing-at-all', 'workbench', 'workbench', 7];
  odd.stall.asks = { bread: -4, nothing: 3 };
  delete odd.stall.keep;
  const mended = mendRealm(odd, w);
  assert.deepEqual(mended.wish, ['workbench']);
  assert.deepEqual(mended.stall.asks, {});
  assert.equal(mended.stall.keep, false);
});
