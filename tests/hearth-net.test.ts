/** A world several games keep at once (T-180): however the messages cross, everybody ends up with the same one. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { HEARTH } from '../src/game/hearth/data/balance.ts';
import { objOf } from '../src/game/hearth/data/objects.ts';
import { TILES } from '../src/game/hearth/data/tiles.ts';
import { Clock, LATE, Track } from '../src/game/hearth/net/track.ts';
import { Ground, lineOf, type Parcel } from '../src/game/hearth/net/ground.ts';
import { GuestLedger, HostLedger, flat, put, type Op } from '../src/game/hearth/net/ledger.ts';
import { add, count, take } from '../src/game/hearth/rules/bag.ts';
import { pack, unpack } from '../src/game/hearth/save.ts';
import { folkOf, freshRealm, tally, type Realm } from '../src/game/hearth/state.ts';
import { World } from '../src/game/hearth/world.ts';

function first(): { w: World; s: Realm } {
  const w = new World(96, 96);
  for (let c = 0; c < 96; c++) for (let r = 50; r < 96; r++) w.set(c, r, 1);
  w.sites = [{ kind: 'house', name: 'A house', c: 4, r: 40, w: 6, h: 6 }, { kind: 'vault', name: 'A room', c: 20, r: 70, w: 6, h: 6 }];
  w.landings = [{ stratum: 'x', c: 3, r: 60, rung: false }];
  w.put('timber-chest', 10, 49, { bag: [{ id: 'wood', n: 40 }, { id: 'stone', n: 20 }, ...Array.from({ length: objOf('timber-chest').slots! - 2 }, () => null)] });
  const s = freshRealm('w-test-1', 'Here', 7, 'seven', 'steady', 1, 1);
  s.glints = 500;
  return { w, s };
}
/** A room of plain queues: everything a side says waits until it is delivered. */
class Table {
  readonly games: { w: World; s: Realm; ground: Ground; book: HostLedger | GuestLedger; n: number }[] = [];
  readonly back: [number, string, number][] = [];
  readonly refused: [number, number, string][] = [];
  private readonly up: { from: number; n: number; s: Op[]; g: Parcel | null }[] = [];
  private readonly down: ({ a: number[]; s: Op[]; g: Parcel | null } | { no: number })[][] = [];
  private readonly acks = [0, 0, 0, 0];
  constructor(guests: number) {
    const host = first();
    const bytes = pack(host.w, host.s);
    for (let slot = 0; slot <= guests; slot++) {
      const { w, s } = slot ? unpack(bytes) : host;
      const ground: Ground = new Ground(w, slot, { body: () => undefined, back: (a, b, c) => void this.back.push([a, b, c]), refuse: (a, b, c) => { this.refused.push([a, b, c]); this.down[a]!.push({ no: b }); } });
      w.onCell = (c, r) => ground.cell(c, r);
      w.onThing = (t, gone) => ground.thing(t, gone);
      this.games.push({ w, s, ground, book: slot ? new GuestLedger(s, w) : new HostLedger(s, w), n: 0 });
      if (slot) this.down[slot] = [];
    }
  }
  /** One guest says what it did. */
  say(slot: number): void {
    const g = this.games[slot]!;
    g.ground.look(1e4);
    const n = ++g.n;
    const parcel = g.ground.tell(n);
    this.up.push({ from: slot, n, s: (g.book as GuestLedger).mine(g.s, g.w, n), g: parcel });
  }
  /** The host does the oldest thing that was said. */
  hostHears(): boolean {
    const m = this.up.shift();
    if (!m) return false;
    const h = this.games[0]!;
    const { g, s } = JSON.parse(JSON.stringify(m)) as typeof m;
    if (g) h.ground.obey(m.from, g);
    (h.book as HostLedger).take(h.s, h.w, s);
    this.acks[m.from] = m.n;
    return true;
  }
  hostSays(): void {
    const h = this.games[0]!;
    h.ground.look(1e4);
    const m = JSON.parse(JSON.stringify({ a: this.acks, g: h.ground.tell(), s: (h.book as HostLedger).tell(h.s, h.w) })) as { a: number[]; s: Op[]; g: Parcel | null };
    for (let k = 1; k < this.games.length; k++) this.down[k]!.push(m);
  }
  guestHears(slot: number): boolean {
    const m = this.down[slot]!.shift();
    if (!m) return false;
    const g = this.games[slot]!;
    if ('no' in m) { g.ground.unput(m.no); return true; }
    this.say(slot);
    if (m.g) g.ground.hear(m.a[slot]!, m.g); else g.ground.hear(m.a[slot]!, null);
    (g.book as GuestLedger).take(g.s, g.w, m.a[slot]!, m.s);
    return true;
  }
  settle(): void {
    for (let k = 0; k < 6; k++) {
      for (let q = 1; q < this.games.length; q++) this.say(q);
      while (this.hostHears());
      this.hostSays();
      for (let q = 1; q < this.games.length; q++) while (this.guestHears(q));
    }
  }
  same(what = ''): void {
    const h = this.games[0]!;
    const print = (g: { w: World; s: Realm }) => ({
      state: [...flat(g.s, g.w)].map((q) => q.join(' ')).sort(),
      tiles: Buffer.from(g.w.tile).toString('base64'), walls: Buffer.from(g.w.wall).toString('base64'), water: Buffer.from(g.w.water).toString('base64'),
      things: [...g.w.things.values()].map((t) => `${t.id} ${t.k} ${t.c} ${t.r} ${lineOf({ ...t, ...(t.d ? { d: Object.fromEntries(Object.entries(t.d).sort()) } : {}) })}`).sort(),
    });
    for (const g of this.games.slice(1)) assert.deepEqual(print(g), print(h), what);
  }
}

test('a friend is seen to walk evenly, however unevenly the word of them arrives', () => {
  const clock = new Clock();
  const track = new Track();
  // Theirs runs 5000 ms behind ours; a word every 66 ms, 20 to 70 ms on its way, and every ninth lost.
  const words = Array.from({ length: 90 }, (_, k) => ({ at: k * 66 + 5000 + 20 + ((k * 37) % 50), t: k * 66, x: k * 66 * 0.12 })).filter((_, k) => k % 9 !== 8);
  let last = NaN;
  for (let now = 5000; now < 10500; now += 1000 / 60) {
    while (words[0] && words[0].at <= now) { const q = words.shift()!; clock.heard(q.t, now); track.push(q.t, q.x, 0); }
    track.go(clock.shown(now));
    if (now > 5600) { const step = track.x - last; assert.ok(step > 1.2 && step < 2.8, `${step} px at ${now}`); }
    last = track.x;
  }
  assert.ok(Math.abs(track.x - (10500 - 5000 - LATE - 40) * 0.12) < 6, String(track.x));
  // Fetched to the other end of the land they are there at once, and do not run.
  track.push(20000, 4000, 0);
  track.go(20000);
  assert.equal(track.x, 4000);
});
test('two who spend from one purse both pay, and what is learned is learned for all', () => {
  const t = new Table(2);
  const [h, a, b] = t.games as [Table['games'][0], Table['games'][0], Table['games'][0]];
  a.s.glints -= 100;
  b.s.glints -= 50;
  h.s.glints += 7;
  a.s.known.push('stone');
  b.s.known.push('stone', 'wood');
  tally(a.s, 'made:bread', 2);
  tally(b.s, 'made:bread', 1);
  folkOf(b.s, 'halla').back++;
  a.s.stall.asks.wood = 9;
  t.settle();
  for (const g of t.games) {
    assert.equal(g.s.glints, 357);
    assert.equal(g.s.tally['made:bread'], 3);
    assert.equal(g.s.folk.halla!.back, 1);
    assert.deepEqual(g.s.known.filter((k) => k === 'stone'), ['stone']);
    assert.equal(g.s.stall.asks.wood, 9);
  }
  t.same();
});
test('what one has just done is not undone by a word that was on its way', () => {
  const t = new Table(1);
  const [h, a] = t.games as [Table['games'][0], Table['games'][0]];
  h.w.set(5, 50, 2);
  h.s.stall.open = true;
  h.s.glints = 480;
  t.hostSays();
  // Meanwhile the guest digs the same cell, and spends.
  a.w.set(5, 50, 0);
  a.s.glints -= 100;
  a.s.stall.glut = 'wood';
  t.guestHears(1);
  assert.equal(a.w.get(5, 50), 0, 'the cell stays dug');
  assert.equal(a.s.glints, 380, 'and the purse is what the host has, less what was just spent');
  assert.equal(a.s.stall.open, true);
  t.settle();
  assert.equal(h.w.get(5, 50), 0);
  assert.equal(h.s.glints, 380);
  t.same();
});
test('two take out of one chest: nothing is lost and nothing is doubled', () => {
  const t = new Table(2);
  const [h, a, b] = t.games as [Table['games'][0], Table['games'][0], Table['games'][0]];
  const chest = (g: Table['games'][0]) => [...g.w.things.values()].find((q) => q.k === 'timber-chest')!;
  const held = chest(a).bag;
  assert.equal(take(chest(a).bag!, 'wood', 15), 15);
  assert.equal(take(chest(b).bag!, 'wood', 10), 10);
  add(chest(b).bag!, 'clay', 5);
  add(chest(h).bag!, 'coal', 3);
  t.settle();
  assert.equal(chest(a).bag, held, 'a window that looks into it still does');
  for (const g of t.games) { assert.equal(count(chest(g).bag!, 'wood'), 15); assert.equal(count(chest(g).bag!, 'stone'), 20); assert.equal(count(chest(g).bag!, 'clay'), 5); assert.equal(count(chest(g).bag!, 'coal'), 3); }
  t.same();
});
test('two things in one place: the first stands, and the other is given back', () => {
  const t = new Table(2);
  const [h, a, b] = t.games as [Table['games'][0], Table['games'][0], Table['games'][0]];
  const mine = a.w.put('timber-chest', 30, 49);
  const other = b.w.put('timber-chest', 30, 49);
  assert.notEqual(mine.id, other.id, 'each game numbers its own');
  t.say(1);
  t.say(2);
  t.settle();
  assert.deepEqual(t.refused, [[2, other.id, 'timber-chest']]);
  assert.equal(h.w.thing(30, 49, 1)?.id, mine.id);
  assert.equal(b.w.thing(30, 49, 1)?.id, mine.id);
  t.same();
});
test('two blocks for one hole: the first stays, and the second goes back into the hand it came from', () => {
  const t = new Table(2);
  const [h, a, b] = t.games as [Table['games'][0], Table['games'][0], Table['games'][0]];
  const brick = TILES.findIndex((q) => q && !q.wild && q.drop && q.drop !== 'gem');
  const other = TILES.findIndex((q, i) => q && i > brick && !q.wild && q.drop && q.drop !== 'gem' && q.drop !== TILES[brick]!.drop);
  a.w.set(30, 40, brick);
  b.w.set(30, 40, other);
  // In another hole one sets a block and the other papers the back of it: both are there in the end.
  a.w.set(31, 40, brick);
  b.w.setBack(31, 40, 1);
  t.settle();
  assert.equal(h.w.get(30, 40), brick);
  assert.deepEqual(t.back, [[2, TILES[other]!.drop, 1]]);
  assert.deepEqual([h.w.get(31, 40), h.w.back(31, 40)], [brick, 1]);
  t.same();
});
test('nothing a guest sends can bend the world', () => {
  const t = new Table(1);
  const h = t.games[0]!;
  const before = [...flat(h.s, h.w)].join('|');
  h.ground.obey(1, { c: [1e9, 1, 1, 5, 250, 1, -4, 1, 1, 7, 1], u: [3, 'x', 1e8, 4], t: [[1, 5, 'no-such-thing', 4, 4, 0, 0, 0], [1, 6, 'timber-chest', 4, 4, 0, 0, 0], [1, 5, 'timber-chest', 95, 95, 0, 0, 0], [3, 777, 1, { a: {} }, 'x'], 'x', null] });
  (h.book as HostLedger).take(h.s, h.w, [['+glints', 'x'], ['+me', 5], ['=level', 99], ['#known:nothing-like-it', true], ['=weather', 'fire'], ['+tally:slots', 9], ['=folk:', '1'], ['#told:bath:3', true], [5], null, ['constructor', 1], ['=herd', '[{"k":"wolf"}]'], ['#pin:{', true]]);
  assert.equal(h.s.hearth.level, HEARTH.length, 'a fire of ninety-nine is the largest there is');
  h.s.hearth.level = 1;
  assert.equal([...flat(h.s, h.w)].join('|'), before);
  assert.equal(h.w.things.size, 1);
  assert.equal(put(h.s, h.w, '+glints', -5), true);
  assert.equal(h.s.glints, 0);
});
test('three games at work, the words between them late and crossing: the same world in the end', () => {
  let q = 20261225;
  const dice = (n: number) => { q = (Math.imul(q ^ (q >>> 15), 2246822519) + 0x9e3779b9) >>> 0; q ^= q >>> 13; return (q >>> 0) % n; };
  for (let run = 0; run < 120; run++) {
    const t = new Table(3);
    const ids = ['wood', 'stone', 'clay', 'coal'];
    for (let step = 0; step < 260; step++) {
      const g = t.games[dice(4)]!;
      const things = [...g.w.things.values()];
      const one = things[dice(things.length || 1)];
      switch (dice(15)) {
        case 0: case 1: g.w.set(dice(96), 40 + dice(20), dice(5)); break;
        case 2: g.w.setBack(dice(96), 40 + dice(20), dice(4)); break;
        case 3: { const c = dice(90); if (g.w.clear(c, 45, 2, 2, 1)) g.w.put('timber-chest', c, 45); break; }
        case 4: if (one && things.length > 3) g.w.take(one); break;
        case 5: if (one?.bag) add(one.bag, ids[dice(4)]!, 1 + dice(9)); break;
        case 6: if (one?.bag) take(one.bag, ids[dice(4)]!, 1 + dice(9)); break;
        case 7: if (one) { one.d = { ...one.d, [['a', 'b', 'lock'][dice(3)]!]: dice(3) ? dice(9) : 'x' }; if (!dice(3)) delete one.d.a; } break;
        case 8: g.s.glints = Math.max(0, g.s.glints + dice(60) - 28); tally(g.s, `did${dice(3)}`); break;
        case 9: { const k = ids[dice(4)]!; if (!g.s.known.includes(k)) g.s.known.push(k); break; }
        case 10: g.s.hearth.given.wood = dice(3) ? (g.s.hearth.given.wood ?? 0) + 2 : 0; g.s.stall.name = dice(50); break;
        case 11: g.s.pins.push({ c: dice(96), r: dice(96), t: 'x' }); if (g.s.pins.length > 4) g.s.pins.shift(); break;
        case 12: g.s.weather = ['clear', 'rain', 'storm'][dice(3)]!; g.w.sites[dice(2)]!.found = true; break;
        case 13: g.s.herd = dice(3) ? [...g.s.herd, { k: 'hen', name: 'Pip', home: dice(5), fond: 1, pet: 0, stay: true }] : []; break;
        default: if (!g.s.told.length || dice(2)) { const k = `z${dice(9)}`; if (!g.s.told.includes(k)) g.s.told.push(k); } else g.s.told.shift();
      }
      switch (dice(6)) { case 0: t.say(1 + dice(3)); break; case 1: t.hostHears(); break; case 2: t.hostSays(); break; case 3: case 4: t.guestHears(1 + dice(3)); break; default: }
    }
    t.settle();
    t.same(`run ${run}`);
  }
});
