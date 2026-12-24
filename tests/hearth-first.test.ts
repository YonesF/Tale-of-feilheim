/** The first hour in the Hearthwild (T-177): what is asked, what is shown, and that one can always do what one is told. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { DAY, HEARTH, PLAYER } from '../src/game/hearth/data/balance.ts';
import { GOALS, MAIN, TRY } from '../src/game/hearth/data/goals.ts';
import { ITEMS, itemOf } from '../src/game/hearth/data/items.ts';
import { KITS, planOf } from '../src/game/hearth/data/kits.ts';
import { objOf, OBJECTS } from '../src/game/hearth/data/objects.ts';
import { recipesFor } from '../src/game/hearth/data/recipes.ts';
import { tileOf } from '../src/game/hearth/data/tiles.ts';
import { makeNow } from '../src/game/hearth/gen/land.ts';
import { add, count, slotFor, take } from '../src/game/hearth/rules/bag.ts';
import { bestTool } from '../src/game/hearth/rules/tools.ts';
import { stands as standsUp, thingFits } from '../src/game/hearth/rules/build.ts';
import { acquaint, known, learn } from '../src/game/hearth/rules/craft.ts';
import { asks, feed, grow, nextFire, reachNow, waits, wants } from '../src/game/hearth/rules/fire.ts';
import { now, power, sourceOf, type Eyes, type Step, toAim } from '../src/game/hearth/rules/next.ts';
import { readRoom } from '../src/game/hearth/rules/rooms.ts';
import { open, type Part } from '../src/game/hearth/rules/unfold.ts';
import { worth, WORTH } from '../src/game/hearth/rules/worth.ts';
import { pack, unpack } from '../src/game/hearth/save.ts';
import { freshRealm, tally, type Realm } from '../src/game/hearth/state.ts';
import type { Slot } from '../src/game/hearth/world.ts';

const PARTS: readonly Part[] = ['bag', 'make', 'build', 'map', 'book', 'dial', 'season', 'ember', 'purse', 'wear', 'burn', 'folk', 'happen', 'letters', 'tide'];
const realm = (): Realm => freshRealm('first-hour', 'Osken', 7, '7', 'steady', 0, 3);

/** Somebody who does exactly what the plaque says, with a bag and a place to put things, and no world. */
class Child {
  s = realm();
  bag: Slot[] = Array.from({ length: 200 }, () => null);
  up = new Set<string>();
  folk = 0;
  goods = 0;
  keeps = false;
  beds = 1;
  given = new Set<string>();
  log: string[] = [];
  eyes: Eyes = { have: (id) => count(this.bag, id), near: (id) => count(this.bag, id), byFire: (id) => count(this.bag, id), fits: () => true, stands: (id) => this.up.has(id), folk: 0, goods: 0, waits: false, keeps: false, due: true, left: false, cold: false, kept: 0, guest: null };
  constructor() { const me = this; this.eyes = { have: (id) => count(me.bag, id), near: (id) => count(me.bag, id), byFire: (id) => count(me.bag, id), fits: () => true, stands: (id) => me.up.has(id), get folk() { return me.folk; }, get goods() { return me.goods; }, waits: false, get keeps() { return me.keeps; }, due: true, left: false, cold: false, get kept() { return Math.max(0, ...Object.values(me.s.folk).filter((f) => !f.home).map((f) => f.back)) + (me.keeps ? 1 : 0); }, get guest() { return me.waits() ? { name: 'Wick', wants: 'light', bed: me.beds > me.folk + 1 ? 2 as const : 0 as const } : null; } }; this.get('hearth', 1); }
  waits() { return Object.values(this.s.folk).find((f) => f.back >= 2 && !f.home); }
  get(id: string, n: number): void { itemOf(id); add(this.bag, id, n); learn(this.s, id); }
  put(id: string): void { this.up.add(id); const o = OBJECTS.get(id); if (o) { if (o.station) this.up.add(o.station); o.tags.forEach((t) => this.up.add(t)); } }
  /** What the goals give is given, once. */
  gifts(): void { for (const g of GOALS) if (!this.given.has(g.id) && g.done(this.s)) { this.given.add(g.id); this.s.done.push(`goal:${g.id}`); for (const [id, n] of g.gives) this.get(id, n); } }
  do(q: Step): void {
    const { s, eyes: e } = this;
    // Everything takes a while, and evening comes in the middle of it.
    s.time += 14;
    if (s.time >= DAY.long) { s.time -= DAY.long; s.day++; }
    const n = Math.max(1, (q.want ?? 1) - (q.have ?? 0));
    switch (q.do) {
      case 'take': { const src = sourceOf(q.id)!; assert.ok(src, `nothing gives ${q.id}`); if (src.tool !== 'hand') assert.ok(power(e, src.tool) >= src.need, `${q.text} without a tool for it`); assert.ok(q.things!.length + q.tiles!.length > 0); this.get(q.id, n); return; }
      case 'make': {
        const r = recipesFor(q.id).find((k) => known(s, k) && (k.at === 'hand' || e.stands(k.at)) && k.needs.every(([id, m]) => e.have(id) >= m));
        assert.ok(r, `${q.text}: it cannot be made`);
        r.needs.forEach(([id, m]) => take(this.bag, id, m)); this.get(r.out, r.n); tally(s, `made:${r.out}`); return;
      }
      case 'put': {
        assert.ok(e.have(q.id) > 0, `${q.text}: it is not there`); take(this.bag, q.id, 1);
        const kit = KITS.find((k) => k.id === q.id);
        if (q.id.endsWith('-bed')) this.beds++;
        if (kit) { kit.things.forEach(([t]) => this.put(t)); if (q.id === 'cottage') s.done.push('room'); } else this.put(q.id);
        if (q.id === 'hearth') { s.done.push('hearth'); s.hearth.thing = 1; }
        return;
      }
      case 'use':
        if (q.key.startsWith('feed:')) { assert.ok(feed(s, [this.bag]).length, 'nothing to give'); if (!nextFire(s)) return; if (grow(s, this.folk)) this.log.push(`level ${s.hearth.level}`); if (s.hearth.level >= HEARTH.length) s.whole = true; return; }
        if (q.key.startsWith('hunt:') || q.key.startsWith('face:')) { this.get(q.id, 1); return; }
        if (q.key === 'grow') { assert.ok(grow(s, this.folk)); s.whole = s.hearth.level >= HEARTH.length; return; }
        if (q.key === 'sleep') { tally(s, 'slept'); s.day++; s.time = DAY.morning * DAY.long; return; }
        if (q.key === 'nap') { s.time = DAY.open * DAY.long; return; }
        if (q.key === 'shelf') { this.goods = 1; return; }
        if (q.key === 'serve') { tally(s, 'sold'); return; }
        if (q.key === 'keepsake' || q.key === 'two') { s.done.push('keepsake'); this.keeps = true; return; }
        if (q.key === 'back') { tally(s, 'given'); this.keeps = false; const f = (s.folk[`p${this.folk}`] ??= { back: 0, sold: 0, home: false, bed: 0, met: true, talk: 0 }); f.back++; return; }
        if (q.key === 'well') { s.bells.push('rootways'); return; }
        if (q.key === 'nameless') { s.keepers.push('nameless'); this.get('nameless-mask', 1); return; }
        throw new Error(`Nobody knows how to do ${q.key}`);
      case 'wait':
        if (q.key === 'comes') { this.waits()!.home = true; this.folk++; return; }
        throw new Error(`The plaque only says "${q.text}", and nobody knows how`);
    }
  }
  /** Plays until something is so; returns how many things there were to do. */
  until(ok: () => boolean, most = 900): number {
    let n = 0;
    for (; !ok(); n++) {
      assert.ok(n < most, `never got there: ${this.log.slice(-6).join(' | ')}`);
      this.gifts();
      if (ok()) break;
      const q = now(this.s, this.eyes)?.step;
      if (!q) { assert.ok((this.s.time / DAY.long) < DAY.open, `nothing to do in the evening of day ${this.s.day}, level ${this.s.hearth.level}`); this.s.time = DAY.open * DAY.long; continue; }
      this.log.push(q.text);
      this.do(q);
    }
    return n;
  }
}

test('one thing at a time: from an empty world to the end of the land the plaque never asks for what cannot be done', () => {
  const k = new Child();
  const first = k.until(() => k.s.hearth.level >= 2);
  assert.ok(first <= 14, `${first} things before the fire grows for the first time`);
  k.until(() => k.s.hearth.level >= 3);
  assert.deepEqual([...new Set(k.log)].slice(0, 9), ['Light the fire', 'Chop wood', 'Feed the fire', 'Break stone', 'level 2', 'Build a workbench', 'Put the workbench down', 'Build a small house', 'Put the small house down']);
  k.until(() => k.s.whole);
  assert.equal(k.s.hearth.level, HEARTH.length);
  for (const g of MAIN) assert.ok(g.done(k.s), `${g.title} was passed by`);
});
test('the plaque says little, has a picture for everything, and never two verbs', () => {
  const k = new Child();
  const seen = new Set<string>();
  for (let n = 0; n < 900 && !k.s.whole; n++) {
    k.gifts();
    const q = now(k.s, k.eyes)?.step;
    if (!q) { k.s.time = DAY.open * DAY.long; continue; }
    if (!seen.has(q.text)) { seen.add(q.text); assert.ok(q.text.length <= 42, q.text); assert.ok(ITEMS.has(q.id), `${q.id} has no picture`); assert.ok(!/ and | or /.test(q.text), q.text); }
    k.do(q);
  }
  assert.ok(seen.size > 25);
});
test('the first fire asks for one kind of thing, takes whatever it will want, and shows with every handful that it is worth it', () => {
  const s = realm();
  assert.equal(asks(s).length, 2);
  assert.deepEqual(wants(s).map((q) => q.id), ['wood']);
  const bag: Slot[] = [{ id: 'wood', n: 5 }, { id: 'stone', n: 9 }, null];
  const was = reachNow(s);
  assert.deepEqual(feed(s, [bag]), [['wood', 5], ['stone', 9]]);
  assert.ok(reachNow(s) > was, 'the light did not move');
  assert.ok(waits(s, 0));
  add(bag, 'wood', 7); feed(s, [bag]);
  assert.deepEqual(wants(s).map((q) => q.id), ['stone']);
  add(bag, 'stone', 1); feed(s, [bag]);
  assert.ok(grow(s, 0));
  assert.equal(s.hearth.level, 2);
  assert.ok(reachNow(s) >= HEARTH[1]!.reach);
});
test('little is there at first, nothing that has shown itself goes away, and old worlds keep everything', () => {
  const k = new Child();
  const shown = (): Part[] => PARTS.filter((p) => open(k.s, p));
  assert.deepEqual(shown(), []);
  let was = shown();
  let most = 0;
  for (let n = 0; n < 900 && !k.s.whole; n++) {
    k.gifts();
    const q = now(k.s, k.eyes)?.step;
    if (!q) { k.s.time = DAY.open * DAY.long; continue; }
    k.do(q);
    const is = shown();
    for (const p of was) assert.ok(is.includes(p), `${p} went away again`);
    if (k.s.hearth.level === 1) most = Math.max(most, is.length);
    was = is;
  }
  assert.ok(most <= 1, `${most} parts of the glass while the first fire is still small`);
  const old = realm(); old.path = 0;
  assert.deepEqual(PARTS.filter((p) => !open(old, p)), []);
});
test('what is worth making is a handful, and what the plaque asks for is among it', () => {
  const k = new Child();
  for (let n = 0; n < 900 && !k.s.whole; n++) {
    k.gifts();
    const q = now(k.s, k.eyes)?.step ?? null;
    if (!q) { k.s.time = DAY.open * DAY.long; continue; }
    const list = worth(k.s, k.eyes, new Set(), q);
    assert.ok(list.length <= WORTH);
    if (q.do === 'make') assert.ok(list.some((r) => r.out === q.id), `${q.text} is not offered`);
    assert.equal(new Set(list.map((r) => r.out)).size, list.length);
    k.do(q);
  }
});
test('a ready-made house stands, piece by piece, and is a room one can sleep in', () => {
  for (const kit of KITS) for (const flip of [false, true]) {
    const w = makeNow(7);
    const plan = planOf(kit.id, flip, (t) => objOf(t).w);
    const { c, r } = { c: w.spawn.c + 20, r: w.top[w.spawn.c]! - 30 };
    for (let i = 0; i < plan.w * plan.h; i++) { const [x, y] = [c + (i % plan.w), r + Math.floor(i / plan.w)]; if (plan.tiles[i]) w.set(x, y, plan.tiles[i]!); if (plan.walls[i]) w.setBack(x, y, plan.walls[i]!); }
    for (const t of plan.things) { assert.equal(thingFits(w, objOf(t.k), c + t.x, r + t.y), null, `${kit.id}: ${t.k}`); w.put(t.k, c + t.x, r + t.y, { flip: t.flip }); }
    for (const t of w.things.values()) if (t.c >= c && t.c < c + plan.w && t.r >= r && t.r < r + plan.h) assert.ok(standsUp(w, t), `${kit.id}: ${t.k} hangs in the air`);
    if (kit.id !== 'cottage') continue;
    const room = readRoom(w, c + 5, r + 5);
    assert.ok(typeof room !== 'string', String(room));
    assert.equal((room as { kind: string }).kind, 'bedroom');
  }
});
test('wood, loose stones, copper and clay lie close to where one arrives, and nothing that is shut', () => {
  for (const seed of [0, 3, 7, 12, 31, 88, 2024]) {
    const w = makeNow(seed);
    const { c } = w.spawn;
    const near = (ok: (k: string) => boolean, far: number) => [...w.things.values()].filter((t) => Math.abs(t.c - c) <= far && Math.abs(t.r - w.spawn.r) < 16 && ok(t.k)).length;
    assert.ok(near((k) => !!objOf(k).wild?.drops.some(([id]) => id === 'wood'), 42) >= 6, `trees in ${seed}`);
    assert.ok(near((k) => k === 'stone-heap', 42) >= 4, `stones in ${seed}`);
    const n: Record<string, number> = {};
    for (let x = c - 40; x <= c + 40; x++) for (let y = w.top[x]!; y < w.top[x]! + 16; y++) { const id = tileOf(w.get(x, y)).drop; if (id) n[id] = (n[id] ?? 0) + 1; }
    assert.ok((n['copper-raw'] ?? 0) >= 8, `${n['copper-raw']} copper in ${seed}`);
    assert.ok((n.clay ?? 0) >= 6, `${n.clay} clay in ${seed}`);
    for (const t of w.things.values()) if (t.d?.z !== undefined && Math.abs(t.r - w.spawn.r) < 20) assert.ok(Math.abs(t.c - c) > 40, `something shut stands by the first fire of ${seed}`);
  }
});
test('the hand finds the tool by itself, and what cannot be used does not fill the bar', () => {
  const bag: Slot[] = [{ id: 'bread', n: 1 }, { id: 'timber-pick', n: 1 }, { id: 'stone-pick', n: 1 }, { id: 'timber-axe', n: 1 }];
  assert.equal(bestTool(bag, 'pick', 0)?.id, 'stone-pick');
  assert.equal(bestTool(bag, 'axe', 0)?.id, 'timber-axe');
  assert.equal(bestTool([null], 'axe', 0), null);
  assert.equal(slotFor('timber-axe', PLAYER.hot), 0);
  assert.equal(slotFor('copper-raw', PLAYER.hot), PLAYER.hot);
  const b: Slot[] = Array.from({ length: PLAYER.bag }, () => null);
  add(b, 'copper-raw', 3, slotFor('copper-raw', PLAYER.hot));
  assert.ok(b.slice(0, PLAYER.hot).every((q) => q === null));
  assert.equal(count(b, 'copper-raw'), 3);
});
test('a world from before is not made small again', () => {
  const w = makeNow(5);
  const s = realm();
  const raw = s as unknown as Record<string, unknown>;
  s.hearth.level = 5; s.day = 40;
  delete raw.path; delete (s.hearth as unknown as Record<string, unknown>).given;
  const back = unpack(pack(w, s)).s;
  assert.equal(back.path, 0);
  assert.equal(back.hearth.level, 5);
  assert.deepEqual(PARTS.filter((p) => !open(back, p)), []);
  assert.ok(reachNow(back) >= HEARTH[4]!.reach);
});
test('every aim has a picture, and what is only for trying waits for its fire', () => {
  for (const g of GOALS) { assert.ok(ITEMS.has(g.icon), g.id); for (const [id, n] of g.gives) assert.ok(ITEMS.has(id) && n > 0, id); }
  assert.ok(TRY.filter((g) => g.from <= 2).length <= 3);
});
test('beyond level three: what was dropped is fetched first, a pair in hand means resting until evening, and nothing beyond the fire is asked for', () => {
  const k = new Child();
  k.until(() => k.s.hearth.level >= 3);
  k.until(() => now(k.s, k.eyes)?.goal?.aim?.[0] === 'feed' && now(k.s, k.eyes)?.step.key === 'two');
  const eyes = (o: Partial<Eyes>): Eyes => Object.defineProperties({ ...o }, Object.fromEntries((Object.keys(Object.getOwnPropertyDescriptors(k.eyes)) as (keyof Eyes)[]).filter((q) => !(q in o)).map((q) => [q, { get: () => k.eyes[q] }]))) as Eyes;
  assert.equal(now(k.s, eyes({ left: true }))!.step.key, 'satchel');
  // With a full bag nobody is sent to a chest, which opens only once, nor to a bench.
  assert.equal(now(k.s, eyes({ kept: 1, keeps: false, fits: () => false }))?.step.key, 'room');
  assert.equal(toAim(k.s, eyes({ fits: () => false }), ['keepsake'])?.key, 'room');
  assert.equal(toAim(k.s, eyes({}), ['keepsake'])?.key, 'keepsake');
  // Nobody is sent on, not even for what they dropped, while their ember goes out.
  assert.equal(now(k.s, eyes({ left: true, cold: true }))!.step.text, 'Go back to the fire');
  k.s.tide.next = 99;
  const at = (h: number, o: Partial<Eyes>) => { k.s.time = h * DAY.long; return now(k.s, eyes(o))?.step.key ?? null; };
  assert.equal(at(0.3, { keeps: true, kept: 2 }), 'nap');
  assert.equal(at(0.7, { keeps: true, kept: 2, waits: true }), 'give');
  assert.equal(at(0.7, { keeps: true, kept: 2, due: false }), 'sleep');
  // In the night of a Tide nobody comes and nobody sleeps; the end of the land is not the answer to that.
  k.s.day = 9; k.s.tide.next = 9;
  assert.equal(at(0.7, { keeps: true, kept: 2 }), null);
});
test('what lies in a chest out of reach is fetched, and nothing is asked for that cannot be done from here', () => {
  const k = new Child();
  k.until(() => now(k.s, k.eyes)?.step.key === 'make:market');
  const far = (id: string): Eyes => Object.defineProperties({}, Object.fromEntries((Object.keys(Object.getOwnPropertyDescriptors(k.eyes)) as (keyof Eyes)[]).map((q) => [q, { get: () => (q === 'near' || q === 'byFire' ? (x: string) => (x === id ? 0 : k.eyes.have(x)) : k.eyes[q]) }]))) as Eyes;
  const step = now(k.s, far('wood'))!.step;
  assert.equal(step.key, 'fetch:wood');
  assert.equal(step.holds, 'wood');
  assert.equal(now(k.s, k.eyes)!.step.key, 'make:market', 'and at the chest it can be built');
});
test('with a full bag one is asked to make room, not to dig what cannot be picked up', () => {
  const k = new Child();
  k.until(() => now(k.s, k.eyes)?.step.do === 'take');
  const full = (o: Partial<Eyes>): Eyes => Object.defineProperties({ ...o }, Object.fromEntries((Object.keys(Object.getOwnPropertyDescriptors(k.eyes)) as (keyof Eyes)[]).filter((q) => !(q in o)).map((q) => [q, { get: () => k.eyes[q] }]))) as Eyes;
  assert.equal(now(k.s, full({ fits: () => false }))!.step.text, 'Make room in your bag');
  assert.equal(now(k.s, full({ fits: () => false, stands: (id) => id === 'store' || k.eyes.stands(id) }))!.step.text, 'Put something in the chest');
});
test('coal in somebody’s barrel is known as soon as it is at hand, so the window offers what the plaque asks for', () => {
  const k = new Child();
  k.until(() => k.s.hearth.level === 3);
  const s = k.s;
  s.known = s.known.filter((id) => id !== 'coal' && id !== 'iron-bar');
  s.known.push('iron-raw');
  const step: Step = { key: 'make:iron-bar', do: 'make', id: 'iron-bar', text: 'Make iron bar', at: 'furnace' };
  const offered = () => worth(s, k.eyes, new Set(['furnace']), step).some((r) => r.out === 'iron-bar');
  assert.equal(offered(), false);
  const barrel: Slot[] = [{ id: 'coal', n: 7 }, { id: 'lamp-key', n: 1 }, null];
  assert.equal(acquaint(s, [barrel]), 1, 'a keepsake is still found, not listed');
  assert.equal(offered(), true);
  assert.equal(acquaint(s, [barrel]), 0);
});
