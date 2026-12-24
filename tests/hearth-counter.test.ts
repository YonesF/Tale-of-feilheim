/** What the windows promise (T-176): where things come from, how rare they are, what they are for; and shelves that remember. */
import { Raising } from '../src/game/hearth/raising.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ITEMS, itemOf } from '../src/game/hearth/data/items.ts';
import { LANDS, STRATA } from '../src/game/hearth/data/lands.ts';
import { objOf } from '../src/game/hearth/data/objects.ts';
import { RECIPES } from '../src/game/hearth/data/recipes.ts';
import { HEARTH } from '../src/game/hearth/data/balance.ts';
import { count } from '../src/game/hearth/rules/bag.ts';
import { inTheWay, thingFits, trade, twin } from '../src/game/hearth/rules/build.ts';
import { STATION_NAMES } from '../src/game/hearth/rules/craft.ts';
import { hearthAsks, originsOf, RARITY, rarityOf, usesOf, wherefrom } from '../src/game/hearth/rules/origins.ts';
import { tileId } from '../src/game/hearth/data/tiles.ts';
import { ask, restock, settleShelf, shown } from '../src/game/hearth/rules/trade.ts';
import { mendRealm } from '../src/game/hearth/save.ts';
import { freshRealm, type Realm } from '../src/game/hearth/state.ts';
import { Guide } from '../src/game/hearth/guide.ts';
import { Hands } from '../src/game/hearth/hands.ts';
import { sourceOf } from '../src/game/hearth/rules/next.ts';
import { BUBBLES, Wanderer } from '../src/game/hearth/player.ts';
import { Town } from '../src/game/hearth/town.ts';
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

/** As much of the running game as setting up a house asks for. */
const site = (w: World, lit: (c: number) => boolean): Raising => new Raising({ w, t: 0, hands: { flip: false }, mem: { lit: [1], has: (c: number) => lit(c) } } as never);
const wide = (): World => { const w = new World(200, 60); for (let c = 0; c < 200; c++) for (let r = 30; r < 60; r++) w.set(c, r, tileId('earth')); return w; };
test('a house finds a place on ground full of holes, and prefers even ground', () => {
  const w = wide();
  // Ten cells of pits, over and over: nowhere is it level within four.
  for (let c = 0; c < 200; c++) { const d = [0, 0, 0, 5, 5, 5, 6, 6, 2, 2][c % 10]!; for (let r = 30; r < 30 + d; r++) w.set(c, r, 0); }
  const a = site(w, () => true);
  const plan = a.plan('market');
  const q = a.corner(plan, 100, 30);
  assert.equal(a.no(plan, q.c, q.r), null);
  assert.ok(a.no(plan, q.c, q.r, 2), 'the ground is uneven there');
  // With level ground a few cells on, it goes there instead.
  const v = wide();
  for (let c = 90; c < 104; c++) for (let r = 30; r < 36; r++) if (c % 7 < 3) v.set(c, r, 0);
  const b = site(v, () => true);
  const p = b.corner(plan, 97, 30);
  assert.equal(b.no(plan, p.c, p.r, 0), null);
});
test('where no house fits near by, the flame leads to the nearest place in the light', () => {
  const w = wide();
  for (let c = 70; c < 132; c += 3) w.put('workbench', c, 28);
  const a = site(w, (c) => c > 20 && c < 180);
  const plan = a.plan('market');
  const near = a.corner(plan, 100, 29);
  assert.ok(a.no(plan, near.c, near.r), 'nothing fits from here');
  const to = a.spot('market', 100, 29);
  assert.ok(to);
  const b = site(w, (c) => c > 20 && c < 180);
  const there = b.corner(plan, Math.floor(to.x / 16), Math.floor(to.y / 16));
  assert.equal(b.no(plan, there.c, there.r), null);
  // One click is enough from here: the flame need not lead anywhere.
  assert.equal(a.spot('market', 160, 29), null);
  // And where the light ends there is none to lead to.
  assert.equal(site(w, () => false).spot('market', 100, 29), null);
});
test('what is in the way is named as one or as many', () => {
  for (const n of ['Stones', 'Reeds', 'Red curtains']) assert.equal(inTheWay(n), `${n} are in the way.`);
  for (const n of ['Birch', 'Portcullis', 'Gate of ways', 'The wall that remembers', 'Copper press']) assert.equal(inTheWay(n), `${n} is in the way.`);
});
test('whoever waits is spoken to before the shelf beside one, once the plaque speaks of them', () => {
  const g = { guide: { now: null as unknown } };
  const town = new Town(g as never);
  town.walkers.push({ who: 'jory', kind: 'guest', doing: 'wait', fade: 1, x: 100, y: 200 } as never, { who: null, kind: 'guest', doing: 'look', fade: 1, x: 260, y: 200 } as never);
  assert.equal(town.near(120, 200)?.who, 'jory');
  assert.equal(town.near(145, 200), null);
  g.guide.now = { step: { key: 'give' } };
  assert.equal(town.near(145, 200)?.who, 'jory');
  assert.equal(town.near(165, 200), null);
  // Only the one who waits, and never for a click, which has its own small reach.
  assert.equal(town.near(220, 200), null);
  assert.equal(town.near(145, 200, 16), null);
});
test('the breath under water can be seen before it kills', () => {
  const w = new World(40, 60);
  for (let c = 0; c < 40; c++) for (let r = 10; r < 60; r++) w.set(c, r, tileId('earth'));
  for (let c = 10; c < 30; c++) for (let r = 12; r < 40; r++) { w.set(c, r, 0); w.water[r * w.cols + c] = 8; }
  let hurt = 0;
  const host = new Proxy({ hurt: () => { hurt++; } } as Record<string, unknown>, { get: (o, k) => o[k as string] ?? (() => {}) });
  const p = new Wanderer(w, host as never);
  const none = { left: false, right: false, up: false, down: false, jump: false, jumped: false, dash: false } as never;
  p.place(20 * 16, 36 * 16);
  assert.equal(p.bubbles, null);
  const seen: (number | null)[] = [];
  for (let i = 0; i < 60 * 14 && !hurt; i++) { p.step(1 / 60, none, { speed: 1, leap: 1, fall: 1, breath: 1, dash: 1 } as never, false); if (seen.at(-1) !== p.bubbles) seen.push(p.bubbles); }
  assert.deepEqual(seen.filter((n) => n !== null), [...Array.from({ length: BUBBLES }, (_, i) => BUBBLES - i), 0]);
});
test('the spark never points at ground the hand would refuse', () => {
  const w = new World(200, 120);
  const rock = sourceOf('stone')!.tiles[0]!;
  for (let c = 0; c < 200; c++) for (let r = 20; r < 120; r++) w.set(c, r, tileId('earth'));
  // At the bottom of a pit, with a furnace on the nearest stone and a little more of it to the side.
  for (let r = 20; r < 60; r++) for (let c = 98; c < 103; c++) w.set(c, r, 0);
  for (let c = 98; c < 103; c++) w.set(c, 60, rock);
  w.put('furnace', 99, 60 - objOf('furnace').h);
  const g = { w, me: { cx: 100 * 16, cy: 58 * 16, foot: 60 * 16 }, s: { day: 1, hearth: { thing: -1 } }, drops: [], rooms: [] } as Record<string, unknown>;
  const hands = new Hands(g as never);
  g.hands = hands;
  const guide = new Guide(g as never);
  const find = (): { x: number; y: number } | null => { (guide as unknown as { now: unknown }).now = { step: { key: 'take:stone', do: 'take', id: 'stone', tiles: [rock], things: [] } }; return (guide as unknown as { find: () => { x: number; y: number } | null }).find(); };
  const at = find();
  assert.ok(at);
  const [c, r] = [Math.floor(at.x / 16), Math.floor(at.y / 16)];
  assert.equal(w.get(c, r), rock);
  assert.equal(hands.above(c, r), null);
  assert.ok(hands.above(100, 60), 'the furnace stands on it');
});
test('a keepsake lying somewhere is pointed at before any chest', () => {
  const w = new World(200, 60);
  for (let c = 0; c < 200; c++) for (let r = 30; r < 60; r++) w.set(c, r, tileId('earth'));
  const step = { key: 'two', do: 'use', id: 'timber-chest', things: ['#cache'], keeps: true };
  const g = { w, me: { cx: 60 * 16, cy: 28 * 16, foot: 30 * 16 }, s: { day: 9, hearth: { thing: -1 } }, drops: [] as unknown[], rooms: [] } as Record<string, unknown>;
  g.hands = new Hands(g as never);
  const guide = new Guide(g as never) as unknown as { now: unknown; find: () => { x: number; id: number } | null };
  guide.now = { step };
  const chest = w.put('cache-wood', 64, 30 - objOf('cache-wood').h);
  chest.d = { keep: 'matchbox', tier: 0 };
  assert.equal(guide.find()?.id, chest.id);
  // In what one dropped, even days ago and with the bag too full for it then.
  const pack = w.put('satchel-lost', 150, 30 - objOf('satchel-lost').h, { bag: [{ id: 'wood', n: 3 }, { id: 'lamp-key', n: 1 }], d: { rest: 1, day: 1 } } as never);
  assert.equal(guide.find()?.id, pack.id);
  (g.drops as unknown[]).push({ id: 'matchbox', n: 1, x: 100 * 16, y: 29 * 16, t: 5 });
  assert.equal(guide.find()?.x, 100 * 16);
});
test('the spark prefers dry ore to ore under water', () => {
  const w = new World(200, 90);
  const rock = sourceOf('stone')!.tiles[0]!;
  for (let c = 0; c < 200; c++) for (let r = 30; r < 90; r++) w.set(c, r, tileId('earth'));
  const g = { w, me: { cx: 60 * 16, cy: 28 * 16, foot: 30 * 16 }, s: { day: 1, hearth: { thing: -1 } }, drops: [], rooms: [] } as Record<string, unknown>;
  g.hands = new Hands(g as never);
  const guide = new Guide(g as never) as unknown as { now: unknown; find: () => { x: number } | null; again: () => void };
  guide.now = { step: { key: 'take:stone', do: 'take', id: 'stone', tiles: [rock], things: [] } };
  // Under a pool close by, and dry a little farther off.
  w.set(66, 45, rock); w.set(66, 44, 0); w.water[44 * w.cols + 66] = 8;
  assert.equal(Math.floor(guide.find()!.x / 16), 66, 'when there is no other');
  w.set(80, 45, rock);
  guide.again();
  assert.equal(Math.floor(guide.find()!.x / 16), 80);
});
