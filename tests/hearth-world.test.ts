import assert from 'node:assert/strict';
import test from 'node:test';
import { SIZE, STRATA } from '../src/game/hearth/data/lands.ts';
import { seedOf } from '../src/game/hearth/gen/noise.ts';
import { check, makeNow } from '../src/game/hearth/gen/land.ts';
import { ITEMS } from '../src/game/hearth/data/items.ts';
import { objOf, OBJECTS } from '../src/game/hearth/data/objects.ts';
import { tileOf } from '../src/game/hearth/data/tiles.ts';
import { stands } from '../src/game/hearth/rules/build.ts';
import { World } from '../src/game/hearth/world.ts';

const print = (w: World) => { let h = 0; for (const a of [w.tile, w.wall, w.water]) for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i]!, 0x01000193) >>> 0; for (const t of w.things.values()) for (const ch of `${t.k},${t.c},${t.r},${JSON.stringify(t.d ?? 0)}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0; return h; };

test('the same seed gives the same land to the cell, another seed another', () => {
  const a = makeNow(20261224);
  assert.equal(print(a), print(makeNow(20261224)));
  assert.notEqual(print(a), print(makeNow(20261225)));
});
test('many seeds all give a land one can live in', () => {
  for (const seed of [0, 1, 2, 3, 7, 42, 99, 1234, 77777, 4294967295, seedOf('Feiliheim'), seedOf('the bridge')]) {
    const w = makeNow(seed);
    assert.deepEqual(check(w), [], `seed ${seed}`);
    assert.equal(w.cols, SIZE.cols);
  }
});
test('the well goes all the way down and every landing can be stood on', () => {
  const w = makeNow(5);
  assert.equal(w.landings.length, STRATA.length);
  const well = w.sites.find((s) => s.kind === 'well')!;
  const mid = well.c + 5;
  for (let r = well.r + 3; r < w.landings.at(-1)!.r; r++) assert.ok([mid - 2, mid - 1, mid, mid + 1, mid + 2].some((c) => !w.solid(c, r)), `blocked at ${r}`);
  for (const l of w.landings) { assert.ok(!w.solid(l.c, l.r) && !w.solid(l.c, l.r - 1), l.stratum); assert.ok(w.solid(l.c, l.r + 1), l.stratum); }
});
test('from the start one can walk, climb and fall to every landing without a tool', () => {
  const w = makeNow(11);
  const seen = new Uint8Array(w.tile.length);
  const queue = [w.spawn.r * w.cols + w.spawn.c];
  seen[queue[0]!] = 1;
  while (queue.length) { const i = queue.pop()!; const c = i % w.cols; const r = (i - c) / w.cols; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { if (!w.inside(c + x, r + y) || w.solid(c + x, r + y)) continue; const j = i + y * w.cols + x; if (!seen[j]) { seen[j] = 1; queue.push(j); } } }
  for (const l of w.landings) assert.ok(seen[l.r * w.cols + l.c], l.stratum);
});
test('whatever stands in a new land has room and does not overlap', () => {
  const w = makeNow(31);
  for (const t of w.things.values()) { const o = objOf(t.k); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) assert.equal(w.thing(t.c + x, t.r + y, o.layer), t, `${t.k} at ${t.c},${t.r}`); }
});
test('nothing in a new land hangs in the air or stands in a wall', () => {
  for (const seed of [2024, 5]) { const w = makeNow(seed); assert.deepEqual([...w.things.values()].filter((t) => !stands(w, t)).map((t) => `${t.k} at ${t.c},${t.r}`), [], `seed ${seed}`); }
});
test('there is rock for the first furnace close under the first fire', () => {
  for (const seed of [7, 42, 99, seedOf('osken')]) {
    const w = makeNow(seed);
    let n = 0;
    for (let c = w.spawn.c - 20; c <= w.spawn.c + 20; c++) for (let r = w.top[c]!; r < w.top[c]! + 22; r++) if (tileOf(w.get(c, r)).drop === 'stone') n++;
    assert.ok(n >= 60, `seed ${seed} has ${n}`);
  }
});
test('words and numbers make seeds, the same ones each time', () => {
  assert.equal(seedOf('42'), 42);
  assert.equal(seedOf(' home '), seedOf('home'));
  assert.notEqual(seedOf('home'), seedOf('Home'));
  assert.equal(seedOf('99999999999') >>> 0, seedOf('99999999999'));
});
test('whatever has room inside has it from the start, and the old barrels are never empty', () => {
  const w = makeNow(31);
  const list = [...w.things.values()].filter((t) => objOf(t.k).slots);
  for (const t of list) assert.equal(t.bag?.length, objOf(t.k).slots, `${t.k} at ${t.c},${t.r}`);
  const kegs = list.filter((t) => t.k === 'barrel' || t.k === 'crate');
  assert.ok(kegs.length > 10, `${kegs.length} barrels and crates`);
  for (const t of kegs) { const got = t.bag!.filter((b) => b !== null); assert.ok(got.length >= 1); for (const b of got) assert.ok(ITEMS.has(b.id) && b.n > 0, b.id); }
  // The same seed fills them with the same things.
  assert.deepEqual([...makeNow(31).things.values()].filter((t) => t.k === 'barrel').map((t) => t.bag), kegs.filter((t) => t.k === 'barrel').map((t) => t.bag));
  for (const o of OBJECTS.values()) if (o.slots) { const q = new World(40, 40); assert.equal(q.put(o.id, 5, 5).bag?.length, o.slots, o.id); }
});
