/** The rules of the Hearthwild (T-176): building, rooms, crafting, the brass line, the stall, the dawn. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { itemOf } from '../src/game/hearth/data/items.ts';
import { objOf } from '../src/game/hearth/data/objects.ts';
import { RECIPES } from '../src/game/hearth/data/recipes.ts';
import { T_LINE, tileId, wallId } from '../src/game/hearth/data/tiles.ts';
import { add, count, room, take } from '../src/game/hearth/rules/bag.ts';
import { thingFits, tileFits, type Where } from '../src/game/hearth/rules/build.ts';
import { known, make } from '../src/game/hearth/rules/craft.ts';
import { isTide, offer, offering, tideSize, tideWaves } from '../src/game/hearth/rules/day.ts';
import { readNets, run, type LineAir } from '../src/game/hearth/rules/lines.ts';
import { bedFor, powers, readRoom } from '../src/game/hearth/rules/rooms.ts';
import { choose, fairPrice, giveBack, keepsakesOf, moodOf, sell, shown, wantsIt, type Buyer } from '../src/game/hearth/rules/trade.ts';
import { WANTS } from '../src/game/hearth/data/people.ts';
import { freshRealm } from '../src/game/hearth/state.ts';
import { World, type Slot } from '../src/game/hearth/world.ts';

const FLOOR = 20;
/** A flat field under an open sky. */
function field(): World {
  const w = new World(60, 40);
  for (let c = 0; c < 60; c++) { w.top[c] = FLOOR; for (let r = FLOOR; r < 40; r++) w.set(c, r, tileId('stone-block')); }
  return w;
}
const realm = () => freshRealm('w-test', 'Test', 7, '7', 'steady', 0, 1);
const nobody: Where = { me: null, lit: () => true };
/** A closed timber room with a door on its left side. */
function hut(w: World, c0: number, wide = 10, high = 5): void {
  const block = tileId('timber-block');
  for (let x = 0; x < wide; x++) { w.set(c0 + x, FLOOR - high - 1, block); if (x && x < wide - 1) for (let y = 1; y <= high; y++) w.setBack(c0 + x, FLOOR - y, wallId('timber-wall')); }
  for (let y = 1; y <= high; y++) { if (y > 3) w.set(c0, FLOOR - y, block); w.set(c0 + wide - 1, FLOOR - y, block); }
  w.put('timber-door', c0, FLOOR - 3);
}

test('a block wants a free place with something to hold on to, and never inside you', () => {
  const w = field();
  const n = tileId('timber-block');
  assert.equal(tileFits(w, n, 10, FLOOR - 1, nobody), null);
  assert.ok(tileFits(w, n, 10, FLOOR, nobody), 'taken');
  assert.ok(tileFits(w, n, 10, FLOOR - 6, nobody), 'in the air');
  assert.ok(tileFits(w, n, 10, FLOOR - 1, { ...nobody, me: { x: 158, y: (FLOOR - 2) * 16, w: 12, h: 30 } }), 'on somebody');
  for (const [c, r] of [[-1, 5], [60, 5], [5, -1], [5, 40]] as const) assert.ok(tileFits(w, n, c, r, nobody), `edge ${c},${r}`);
});
test('furniture stands on floors, lamps hang from ceilings, and nothing shares a place', () => {
  const w = field();
  const bed = objOf('timber-bed');
  const lamp = objOf('timber-lantern');
  assert.equal(thingFits(w, bed, 10, FLOOR - bed.h), null);
  assert.ok(thingFits(w, bed, 10, FLOOR - bed.h - 2));
  assert.ok(thingFits(w, lamp, 10, FLOOR - 4), 'no ceiling');
  w.put('timber-bed', 10, FLOOR - bed.h);
  assert.ok(thingFits(w, bed, 11, FLOOR - bed.h), 'taken');
  w.set(20, FLOOR - 5, tileId('timber-block'));
  assert.equal(thingFits(w, lamp, 20, FLOOR - 4), null);
});
test('a closed room is known by what is in it, and an open one says what it lacks', () => {
  const w = field();
  hut(w, 10);
  assert.match(String(readRoom(w, 14, FLOOR - 1)), /light|lamp|dark/i);
  w.put('timber-bed', 12, FLOOR - objOf('timber-bed').h);
  w.put('timber-lantern', 15, FLOOR - 5);
  const q = readRoom(w, 14, FLOOR - 1);
  assert.ok(typeof q !== 'string' && q.kind === 'bedroom', JSON.stringify(q));
  assert.ok(Object.keys(powers([q as Exclude<typeof q, string>])).length > 0);
  w.set(15, FLOOR - 6, 0);
  assert.equal(typeof readRoom(w, 14, FLOOR - 1), 'string');
});
test('the first neighbour is glad of any bed; whoever comes later takes one only in a room it would like', () => {
  const w = field();
  hut(w, 10, 12);
  const bed = w.put('timber-bed', 12, FLOOR - objOf('timber-bed').h);
  w.put('timber-lantern', 15, FLOOR - 5);
  const read = () => [readRoom(w, 14, FLOOR - 1) as Exclude<ReturnType<typeof readRoom>, string>];
  const other = { halla: { back: 2, sold: 0, home: true, bed: 99999, met: true, talk: 0 } };
  assert.equal(bedFor(w, read(), {}, 'brew'), bed.id);
  assert.equal(bedFor(w, read(), other, 'brew'), 0);
  w.put('alembic', 17, FLOOR - objOf('alembic').h);
  assert.equal(bedFor(w, read(), other, 'brew'), bed.id);
  assert.equal(bedFor(w, read(), { halla: { back: 2, sold: 0, home: true, bed: bed.id, met: true, talk: 0 } }, 'brew'), 0);
});
test('a bag takes what it has room for and gives the rest back', () => {
  const bag: Slot[] = [null, null];
  const most = itemOf('stone').stack;
  assert.equal(add(bag, 'stone', most * 2 + 5), 5);
  assert.equal(room(bag, 'stone'), 0);
  assert.equal(add(bag, 'wood', 1), 1);
  assert.equal(take(bag, 'stone', 7), 7);
  assert.equal(count(bag, 'stone'), most * 2 - 7);
  assert.equal(take(bag, 'wood', 1), 0);
});
test('making takes exactly what it says, and nothing at all when something is short', () => {
  const s = realm();
  const q = RECIPES.find((r) => r.out === 'workbench')!;
  const need = q.needs[0]![1];
  const bag: Slot[] = Array.from({ length: 6 }, () => null);
  add(bag, 'wood', need - 1);
  s.known.push('wood');
  assert.ok(known(s, q));
  assert.equal(typeof make(s, q, [bag], new Set(['hand']), {}), 'string');
  assert.equal(count(bag, 'wood'), need - 1);
  add(bag, 'wood', 1);
  assert.notEqual(typeof make(s, q, [bag], new Set(['hand']), {}), 'string');
  assert.equal(count(bag, 'wood'), 0);
  assert.equal(count(bag, 'workbench'), 1);
});
test('a brass line carries ore from one chest to the furnace and bars into a chest', () => {
  const w = field();
  const s = realm();
  for (let x = 5; x <= 26; x++) w.set(x, FLOOR - 1, T_LINE);
  w.put('windwheel', 5, FLOOR - 4);
  const from = w.put('timber-chest', 12, FLOOR - 1 - objOf('timber-chest').h + 1, { bag: Array.from({ length: 10 }, () => null) });
  w.put('auto-smelter', 17, FLOOR - 2);
  add(from.bag!, 'copper-raw', 10);
  add(from.bag!, 'coal', 5);
  const air: LineAir = { wind: 1, bonus: 0, less: 0, lit: () => true, changed: () => undefined, wet: () => undefined, reap: () => [] };
  const [n] = readNets(w);
  assert.equal(n!.machines.length, 2);
  assert.equal(n!.stores.length, 1);
  for (let i = 0; i < 200; i++) run(w, s, n!, 0.5, air);
  assert.deepEqual([count(from.bag!, 'copper-raw'), count(from.bag!, 'copper-bar'), count(from.bag!, 'coal')], [0, 5, 0]);
  add(from.bag!, 'copper-raw', 4);
  add(from.bag!, 'coal', 4);
  for (let i = 0; i < 60; i++) run(w, s, n!, 0.5, { ...air, wind: 0 });
  assert.equal(count(from.bag!, 'copper-raw'), 4, 'without wind it stands still');
});
test('in a new world nothing is out of favour before the first sales', () => {
  const s = realm();
  const it = itemOf('honeyberry');
  s.stall.wants = []; s.stall.glut = WANTS.find((w) => wantsIt(it, w.id))!.id;
  s.path = 0;
  const low = fairPrice(s, it, {});
  assert.ok(low < it.worth);
  s.path = 1; s.tally.sold = 0;
  assert.equal(fairPrice(s, it, {}), it.worth);
  const b: Buyer = { who: null, purse: 99, want: 'warmth', left: 1, seen: [] };
  const shelf = { id: 1, k: 'shelf-plain', c: 0, r: 0, bag: [{ id: 'honeyberry', n: 3 }] } as never;
  assert.ok(choose(s, b, [{ shelf, slot: 0, it, price: it.worth, fine: 0 } as never], {})!.buys);
  s.tally.sold = 20;
  assert.equal(fairPrice(s, it, {}), low);
});
test('a fair price sells, a mad one does not, and a glut lowers it', () => {
  const w = field();
  const s = realm();
  const it = itemOf('copper-bar');
  const shelf = w.put('shelf-plain', 10, FLOOR - objOf('shelf-plain').h, { bag: [{ id: it.id, n: 3 }, null, null] });
  const fair = fairPrice(s, it, {});
  assert.equal(moodOf(1, fair), 'bargain');
  assert.equal(moodOf(fair * 5, fair), 'never');
  const guest = (): Buyer => ({ who: null, purse: 9999, want: 'metal', left: 3, seen: [] });
  let bought = 0;
  for (let i = 0; i < 40; i++) { const o = choose(s, guest(), shown(w), {}); if (o?.buys) bought++; }
  assert.ok(bought > 20, `${bought} of 40`);
  shelf.d = { ...shelf.d, p0: fair * 9 };
  for (let i = 0; i < 40; i++) assert.ok(!choose(s, guest(), shown(w), {})?.buys);
  shelf.d = { ...shelf.d, p0: fair };
  const was = s.glints;
  const paid = sell(s, shown(w)[0]!, false);
  assert.ok(paid > 0);
  assert.equal(s.glints, was + paid);
  assert.equal(shelf.bag![0]!.n, 2);
});
test('what is given back is remembered, and the third time is the last', () => {
  const s = realm();
  const all = keepsakesOf('ebba');
  assert.equal(all.length, 3);
  all.forEach((id, i) => assert.deepEqual(giveBack(s, id), { who: 'ebba', back: i + 1 }));
});
test('the fire leans the way it is fed', () => {
  const s = realm();
  assert.equal(offering(s).lean, null);
  assert.ok(offer(s, 'copper-raw', 30) > 0);
  assert.equal(offering(s).lean, 'vein');
});
test('the first Tide gives a week’s grace', () => {
  const s = realm();
  for (s.day = 1; s.day < 6; s.day++) { s.tide.next = s.day; assert.ok(!isTide(s) || s.day >= 5, `day ${s.day}`); }
});

test('in a new world the first Tide comes with half its number, and only the first', () => {
  const s = realm(), old = realm();
  s.path = 1; old.path = 0;
  s.day = old.day = 5;
  const size = (q: typeof s) => [1, 2, 3].map((n) => tideSize(q, n, 1)).reduce((a, b) => a + b, 0);
  const lesson = size(s), full = size(old);
  assert.ok(lesson <= Math.ceil(full * 0.65), `${lesson} of ${full}`);
  s.tide.beaten = 1;
  assert.equal(size(s), full, 'the second comes as it always did');
  s.tide.beaten = 0; s.day = old.day = 14;
  assert.equal(size(s), size(old), 'and whoever puts it off for a fortnight has had time enough');
});

test('once the land is whole the Tides are Long Nights: more waves, and more in each', () => {
  const s = realm();
  s.day = 20;
  const before = [1, 2, 3].map((n) => tideSize(s, n, 1));
  assert.equal(tideWaves(s), 3);
  assert.ok(before[2]! > before[0]!, 'a Tide grows as the night goes on');
  s.whole = true;
  s.tide.next = 20;
  assert.ok(isTide(s));
  assert.equal(tideWaves(s), 4);
  [1, 2, 3].forEach((n, i) => assert.ok(tideSize(s, n, 1) > before[i]!, `wave ${n}`));
  assert.equal(tideSize(s, 4, 1), tideSize(s, 3, 1), 'the last wave is no larger than the third');
  s.day = 400;
  assert.ok(tideSize(s, 4, 1) <= 32, 'and it never outgrows what a homestead can meet');
  assert.ok(tideSize(s, 1, 0.4) < tideSize(s, 1, 1), 'the watch and the stones take some of it off');
});
