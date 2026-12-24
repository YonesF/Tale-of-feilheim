import assert from 'node:assert/strict';
import test from 'node:test';
import { ECHO_AT, ECHOES } from '../src/game/hearth/data/echoes.ts';
import { foeOf } from '../src/game/hearth/data/foes.ts';
import { HAPPEN, HAPPENINGS, LETTERS } from '../src/game/hearth/data/happenings.ts';
import { HERD, KIN, NAMES } from '../src/game/hearth/data/herd.ts';
import { GOALS, MILES } from '../src/game/hearth/data/goals.ts';
import { ITEMS } from '../src/game/hearth/data/items.ts';
import { nightFor, NIGHTS } from '../src/game/hearth/data/nights.ts';
import { objOf, OBJECTS } from '../src/game/hearth/data/objects.ts';
import '../src/game/hearth/data/recipes.ts';
import { answers, pulls, RIBBONS } from '../src/game/hearth/data/ribbons.ts';
import { ORDERS, VAULTS, type VaultHow } from '../src/game/hearth/data/vaults.ts';
import { dayOfSeason, isFeast, seasonOf, SEASON_DAYS, SEASONS } from '../src/game/hearth/data/year.ts';
import { makeLand } from '../src/game/hearth/gen/land.ts';
import { SITES } from '../src/game/hearth/gen/sites.ts';
import { forFeast, keepFeast } from '../src/game/hearth/rules/feast.ts';
import { dawnHerd, GIFTS, TAME } from '../src/game/hearth/rules/herd.ts';
import { thingFits } from '../src/game/hearth/rules/build.ts';
import { WEATHER, weatherOf } from '../src/game/hearth/rules/weather.ts';
import { add, count } from '../src/game/hearth/rules/bag.ts';
import { freshRealm, type Realm } from '../src/game/hearth/state.ts';
import { pack, unpack } from '../src/game/hearth/save.ts';
import { tileId } from '../src/game/hearth/data/tiles.ts';
import { World, type Placed, type Slot } from '../src/game/hearth/world.ts';

const land = (seed: number): World => { const it = makeLand(seed); let q = it.next(); while (!q.done) q = it.next(); return q.value; };
const realm = (): Realm => freshRealm('w1', 'Test', 7, '7', 'steady', 0, 2);
const yard = (): World => { const w = new World(120, 60); for (let c = 0; c < 120; c++) for (let r = 40; r < 60; r++) w.set(c, r, tileId('stone-block')); return w; };

test('whatever a happening, a feast, a night or an animal hands over, exists', () => {
  const real = (id: string, why: string) => assert.ok(ITEMS.has(id), `${why}: no ${id}`);
  for (const h of HAPPENINGS) { if (h.icon !== 'guest-child') real(h.icon, h.id); assert.ok(h.says && h.weight > 0 && h.rest > 0, h.id); if (h.weather) assert.ok(h.weather in WEATHER, h.id); }
  for (const id of HAPPEN.crows) real(id, 'the crows');
  for (const [id] of HAPPEN.cart) real(id, 'the cart');
  for (const z of SEASONS) real(z.feast.gift, z.name);
  for (const q of NIGHTS) { real(q.gives, q.name); for (const id of q.mix) assert.ok(foeOf(id), `${q.id}: ${id}`); }
  for (const k of TAME) { assert.ok(objOf(KIN[k].house)); for (const id of KIN[k].likes) real(id, k); if (KIN[k].gives) real(KIN[k].gives!, k); assert.ok(NAMES[k].length >= KIN[k].room * 2); }
  for (const id of GIFTS) real(id, 'the cat');
  for (const [at, id] of MILES) { real(id, `${at} kinds`); assert.ok(at < ITEMS.size); }
  for (const q of GOALS) for (const [id] of q.gives) real(id, q.id);
  assert.ok(LETTERS.length >= 4 && ECHOES.length === 12);
  assert.ok(Object.keys(ECHO_AT).length >= ECHOES.length, 'more moments than places for them');
  for (const k of Object.keys(ECHO_AT)) assert.ok(SITES.some((p) => p.kind === k), `no site ${k}`);
});
test('the year goes round: four seasons of a week, one feast in each, and weather that knows which', () => {
  assert.equal(SEASONS.length, 4);
  const seen = new Set<string>();
  let feasts = 0;
  for (let d = 1; d <= SEASON_DAYS * 4; d++) { seen.add(seasonOf(d).id); if (isFeast(d)) feasts++; }
  assert.equal(seen.size, 4);
  assert.equal(feasts, 4);
  assert.equal(seasonOf(1).id, seasonOf(1 + SEASON_DAYS * 4).id);
  assert.equal(dayOfSeason(1), 1);
  const white = new Map<string, number>();
  const high = new Map<string, number>();
  for (let y = 0; y < 60; y++) for (let k = 0; k < SEASON_DAYS; k++) { const a = weatherOf(5, y * 28 + 21 + k + 1); const b = weatherOf(5, y * 28 + 7 + k + 1); white.set(a, (white.get(a) ?? 0) + 1); high.set(b, (high.get(b) ?? 0) + 1); }
  assert.ok((white.get('snow') ?? 0) > (high.get('snow') ?? 0) * 2, `snow: ${white.get('snow')} in the white weeks, ${high.get('snow')} at midsummer`);
});
test('every feast can be kept, once, with plain things, and gives its pin the first time', () => {
  for (const [k, z] of SEASONS.entries()) {
    const s = realm();
    s.day = k * SEASON_DAYS + 4;
    s.hearth.level = 3;
    assert.ok(isFeast(s.day));
    const bag: Slot[] = Array.from({ length: 40 }, () => null);
    assert.equal(keepFeast(s, [bag]), null);
    const fit = [...ITEMS.values()].filter((it) => { const b: Slot[] = [{ id: it.id, n: 1 }]; return forFeast(s, [b])!.have > 0; });
    assert.ok(fit.length >= 3, `${z.feast.name}: ${fit.length} kinds would do`);
    const plain = fit.sort((a, b) => a.worth - b.worth)[0]!;
    add(bag, plain.id, z.feast.asks);
    const got = keepFeast(s, [bag]);
    assert.ok(got && got.gives.some(([id]) => id === z.feast.gift), z.feast.name);
    assert.equal(count(bag, plain.id), 0);
    add(bag, plain.id, z.feast.asks);
    assert.equal(keepFeast(s, [bag]), null, 'twice in a day');
    assert.ok(s.cheer > s.day);
  }
});
test('an animal comes to an empty house with food by, one a night, and gives what it gives', () => {
  const w = yard();
  const s = realm();
  const coop = w.put('coop', 20, 38);
  const chest = w.put('timber-chest', 26, 39, { bag: Array.from({ length: 24 }, () => null) });
  const got: Record<string, number> = {};
  const said: string[] = [];
  const dawn = () => dawnHerd(w, s, () => true, (id, n) => { got[id] = (got[id] ?? 0) + n; return n; }, (_i, t) => said.push(t));
  dawn();
  assert.equal(s.herd.length, 0);
  assert.match(said.join(), /empty/);
  add(chest.bag!, 'emberwheat', 5);
  for (let i = 0; i < 6; i++) { s.day++; dawn(); }
  assert.equal(s.herd.length, KIN.hen.room);
  assert.equal(count(chest.bag!, 'emberwheat'), 2, 'each came for one');
  assert.equal(new Set(s.herd.map((q) => q.name)).size, 3);
  assert.ok((got.egg ?? 0) >= 9);
  // A house taken down turns nobody out.
  w.take(coop);
  s.day++;
  dawn();
  assert.equal(s.herd.length, 3);
  assert.ok(s.herd.every((q) => q.home === 0));
  assert.ok(HERD.most > 0);
});
test('the first Tides have no face; later ones do, and the same world always has the same', () => {
  for (let d = 1; d < 10; d++) for (let seed = 1; seed < 40; seed++) assert.equal(nightFor(seed, d), null);
  const seen = new Set<string>();
  let plain = 0;
  for (let seed = 1; seed < 60; seed++) for (let d = 36; d < 60; d += 6) { const q = nightFor(seed, d); assert.equal(q, nightFor(seed, d)); if (q) seen.add(q.id); else plain++; }
  assert.equal(seen.size, NIGHTS.length);
  assert.ok(plain > 20 && plain < 150);
});
test('ribbons: everything that pulls and everything that answers is something one can build', () => {
  const pull = [...OBJECTS.values()].filter(pulls);
  assert.deepEqual(pull.map((o) => o.id).sort(), ['dusk-eye', 'floor-plate', 'lever']);
  for (const o of OBJECTS.values()) if (pulls(o) || answers(o)) if (o.cat !== 'wild') assert.ok(ITEMS.has(o.id), o.id);
  assert.ok([...OBJECTS.values()].filter((o) => o.cat !== 'wild' && answers(o)).length > 60);
  assert.equal(RIBBONS.length, 6);
});
test('a trapdoor holds everybody up until it is opened', () => {
  const w = yard();
  for (const c of [30, 31]) for (let r = 40; r < 46; r++) w.set(c, r, 0);
  assert.equal(thingFits(w, objOf('hatch'), 30, 40), null);
  const t = w.put('hatch', 30, 40);
  assert.equal(w.forPlayer.cell(30, 40), 1);
  t.d = { open: true, up: true };
  w.bar(t);
  assert.equal(w.forPlayer.cell(30, 40), 0);
  assert.equal(w.forFoe.cell(31, 40), 0);
});
test('rooms that want to be understood: all there, all solvable, and none can be dug into', () => {
  const how = new Set<string>();
  for (const seed of [3, 7, 11]) {
    const w = land(seed);
    const rooms = new Map<string, Placed[]>();
    for (const t of w.things.values()) if (t.d?.z !== undefined) rooms.set(String(t.d.z), [...(rooms.get(String(t.d.z)) ?? []), t]);
    assert.ok(rooms.size >= 7, `${rooms.size} rooms in seed ${seed}`);
    for (const [z, list] of rooms) {
      const gate = list.find((t) => t.d!.how);
      assert.ok(gate?.d?.sealed, `${z} has no gate`);
      const kind = String(gate!.d!.how) as VaultHow;
      how.add(kind);
      assert.ok(VAULTS[kind]);
      assert.equal(w.forPlayer.cell(gate!.c, gate!.r + 1), 1, 'the gate stands open');
      assert.ok(list.some((t) => t.d!.clue === kind), `${kind} ${z} says nothing`);
      const lamps = list.filter((t) => t.d!.glyph !== undefined).sort((a, b) => a.c - b.c);
      if (kind === 'order' || kind === 'song' || kind === 'lights') assert.equal(lamps.length, 4, `${kind} ${z}`);
      if (kind === 'order' || kind === 'song') { assert.ok(ORDERS.includes(String(gate!.d!.order))); assert.deepEqual(lamps.map((t) => t.d!.glyph).sort(), [0, 1, 2, 3]); }
      if (kind === 'order') { const wall = list.find((t) => t.k === 'glyph-mural'); assert.equal(wall?.d?.order, gate!.d!.order, 'the wall remembers something else'); }
      if (kind === 'weigh') { assert.equal(list.filter((t) => t.k === 'floor-plate').length, 3); assert.ok([...w.things.values()].filter((t) => t.k === 'crate' && Math.abs(t.c - gate!.c) < 20 && t.r === gate!.r + 2).length >= 2, 'too few crates'); }
      if (kind === 'lights') {
        const start = lamps.reduce((a, t, i) => a | (t.d!.out ? 0 : 1 << i), 0);
        assert.notEqual(start, 15);
        let best = false;
        for (let m = 0; m < 16; m++) { let q = start; for (let k = 0; k < 4; k++) if (m & (1 << k)) for (const j of [k - 1, k, k + 1]) if (j >= 0 && j < 4) q ^= 1 << j; if (q === 15) best = true; }
        assert.ok(best, 'cannot be lit');
      }
    }
    // The chest behind it is behind it.
    for (const s of w.sites) if (['lamphall', 'neighbours', 'songroom', 'weighhouse'].includes(s.kind)) assert.ok([...w.things.values()].filter((t) => t.d?.tier !== undefined && t.c >= s.c && t.c < s.c + s.w && t.r >= s.r && t.r < s.r + s.h).length >= 2, `${s.name} is empty`);
  }
  assert.deepEqual([...how].sort(), ['lights', 'moon', 'order', 'song', 'weigh']);
});
test('a save keeps the year, the animals, the ribbons and the nights, and an older one opens without them', () => {
  const w = new World(400, 200);
  const s = realm();
  s.herd.push({ k: 'hound', name: 'Bram', home: 0, fond: 4, pet: 3, stay: false });
  s.ribbons.red = true;
  s.nights.push('moths');
  s.feast = 4; s.cheer = 7; s.guest = 2; s.happened.stag = 3;
  const back = unpack(pack(w, s));
  assert.deepEqual(back.s.herd, s.herd);
  assert.deepEqual([back.s.ribbons, back.s.nights, back.s.feast, back.s.cheer, back.s.guest, back.s.happened], [{ red: true }, ['moths'], 4, 7, 2, { stag: 3 }]);
  const old = realm() as unknown as Record<string, unknown>;
  for (const k of ['herd', 'ribbons', 'nights', 'feast', 'cheer', 'guest', 'happened']) delete old[k];
  const was = unpack(pack(w, old as unknown as Realm));
  assert.deepEqual([was.s.herd, was.s.ribbons, was.s.nights, was.s.cheer], [[], {}, [], 0]);
});
