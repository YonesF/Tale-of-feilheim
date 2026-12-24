/** The stall's good name, the notes left at its counter, and what glints buy (T-176). */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { ITEMS, KEEPSAKES, itemOf } from '../src/game/hearth/data/items.ts';
import { EXTRAS, FETCH, NOTES, RANKS } from '../src/game/hearth/data/ledger.ts';
import { objOf } from '../src/game/hearth/data/objects.ts';
import { count } from '../src/game/hearth/rules/bag.ts';
import { askFetch, canFetch, credit, fillNote, nextKeepsake, overdue, payWage, pinNote, rankNo, wageOf } from '../src/game/hearth/rules/ledger.ts';
import { guestCount } from '../src/game/hearth/rules/trade.ts';
import { freshRealm, type Realm } from '../src/game/hearth/state.ts';
import type { Slot } from '../src/game/hearth/world.ts';

const realm = (seed = 7): Realm => freshRealm('w-test', 'Test', seed, '7', 'steady', 0, 1);
const busy = (seed: number, level: number, name: number): Realm => { const s = realm(seed); s.hearth.level = level; s.stall.name = name; s.day = 9; s.known = [...s.known, 'copper-bar', 'iron-bar', 'iron-sword', 'silver-sword', 'root-stew', 'linen', 'timber-chair', 'iron-raw', 'silver-raw', 'mending-draught', 'honeyberry', 'silver-dace', 'workbench', 'ladle', 'cistern-pearl']; return s; };

test('the stall climbs by fair sales and answered notes, and falls by greed', () => {
  const s = realm();
  assert.equal(rankNo(s), 0);
  let rose = null;
  for (let i = 0; i < RANKS[1]!.at; i++) rose ??= credit(s, 'fair');
  assert.equal(rose?.name, RANKS[1]!.name);
  assert.ok(guestCount(s, {}, 0) > guestCount(realm(), {}, 0), 'more come');
  for (let i = 0; i < 9; i++) credit(s, 'no');
  assert.equal(rankNo(s), 0);
  credit(s, 'robbed');
  assert.equal(s.stall.name, 0, 'never below nothing');
  RANKS.slice(1).forEach((r, i) => assert.ok(r.at > RANKS[i]!.at && r.guests >= RANKS[i]!.guests && r.purse >= RANKS[i]!.purse));
});
test('a note asks for something one can bring, never for a memory, a relic or a workbench', () => {
  for (let seed = 1; seed < 120; seed++) {
    const s = busy(seed, 1 + (seed % 9), 260);
    while (pinNote(s)) { /* as many as there is room for */ }
    assert.equal(s.notes.length, RANKS[4]!.notes);
    assert.equal(new Set(s.notes.map((q) => q.id)).size, s.notes.length, 'no two for the same');
    for (const q of s.notes) {
      const it = itemOf(q.id);
      assert.ok(!it.keepsake && !it.tags.includes('relic') && !(it.object && objOf(it.object).station), q.id);
      assert.ok(q.n >= 1 && q.n <= (NOTES.most[it.kind] ?? 2) && q.pay > it.worth * q.n, `${q.n} × ${q.id} for ${q.pay}`);
      assert.ok(q.until > s.day);
    }
  }
});
test('handing over takes exactly what was asked and pays once; a note nobody answers costs a little', () => {
  const s = busy(3, 4, 40);
  const q = pinNote(s)!;
  const bag: Slot[] = [{ id: q.id, n: q.n - 1 }, null];
  if (q.n > 1) assert.equal(fillNote(s, 0, [bag]), null, 'one short');
  bag[1] = { id: q.id, n: 3 };
  const had = s.glints;
  const name = s.stall.name;
  assert.equal(fillNote(s, 0, [bag])!.note.id, q.id);
  assert.equal(count(bag, q.id), 2);
  assert.equal(s.glints, had + q.pay);
  assert.ok(s.stall.name > name);
  assert.equal(fillNote(s, 0, [bag]), null, 'only once');
  const late = pinNote(s)!;
  s.day = late.until + 1;
  const before = s.stall.name;
  assert.equal(overdue(s).length, 1);
  assert.equal(s.notes.length, 0);
  assert.ok(s.stall.name < before);
});
test('what may be fetched has been held before and costs more than it sells for', () => {
  const s = busy(5, 5, 40);
  s.glints = 100;
  assert.ok(canFetch(s, itemOf('iron-raw')));
  for (const id of ['ladle', 'cistern-pearl', 'gatesteel-raw', 'iron-sword', 'star-raw']) assert.ok(!canFetch(s, itemOf(id)), id);
  assert.equal(askFetch(s, 'iron-raw', 1), null);
  assert.ok(100 - s.glints > itemOf('iron-raw').worth * 1.66, 'dearer than anybody pays for it');
  assert.match(askFetch(s, 'silver-raw', 10)!, /glints/);
  s.glints = 1e6;
  assert.match(askFetch(s, 'iron-raw', FETCH.most)!, /carry/);
  assert.ok(FETCH.price > 1.45 * 1.4, 'no circle of fetching and selling pays');
});
test('wages are paid once a day and only where somebody lives', () => {
  const s = realm();
  s.glints = 1000;
  assert.equal(wageOf(s), 0);
  assert.equal(payWage(s), false);
  s.folk.halla = { back: 2, sold: 0, home: true, bed: 1, met: true, talk: 0 };
  assert.equal(payWage(s), true);
  assert.equal(payWage(s), false);
});
test('the earth gives every keepsake once, and brings two of one person together sooner than chance would', () => {
  const pairAt = (fair: boolean) => { let sum = 0; for (let seed = 1; seed <= 300; seed++) { const s = realm(seed * 977); const by: Record<string, number> = {}; let k = 0; const pool = KEEPSAKES.map((q) => q[0]); for (;;) { const id = fair ? nextKeepsake(s)! : pool.splice((seed * 7919 + k * 104729) % pool.length, 1)[0]!; k++; s.known.push(id); const who = itemOf(id).keepsake!.of; if ((by[who] = (by[who] ?? 0) + 1) === 2) break; } sum += k; } return sum / 300; };
  assert.ok(pairAt(true) < pairAt(false) - 0.8, `${pairAt(true)} against ${pairAt(false)}`);
  const s = realm();
  const got = new Set<string>();
  for (let id = nextKeepsake(s); id; id = nextKeepsake(s)) { assert.ok(!got.has(id)); got.add(id); s.known.push(id); }
  assert.equal(got.size, KEEPSAKES.length);
});
test('every picture a message asks for is there', () => {
  EXTRAS.flat().forEach(([id]) => assert.ok(ITEMS.has(id), id));
  const dir = new URL('../src/game/hearth/', import.meta.url);
  const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
  for (const f of files) for (const m of readFileSync(new URL(f.replaceAll('\\', '/'), dir), 'utf8').matchAll(/\b(?:note|say)\('([a-z][a-z-]+)', [`'"]/g)) assert.ok(ITEMS.has(m[1]!), `${f}: ${m[1]}`);
});
