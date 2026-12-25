/** A guest in a friend's journey (T-180): whose road it is, what comes home, and that no stored journey can be lost by it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bringHome, guestStore, isRoad, visit, welcomeTo } from '../src/game/net/guest.ts';
import { guestKey } from '../src/game/net/lobby.ts';
import { cleanKey } from '../src/game/net/room.ts';
import { asGuest, bonusPoints, ROAD_POINT } from '../src/game/systems/growth.ts';
import { emptySave, parseSave, SaveManager, type Save, type SaveStore } from '../src/game/systems/save.ts';
import { seal, VIGILS, vigilIds } from '../src/game/data/vigils.ts';

const save = (fill: (s: Save) => void): Save => {
  const s = emptySave();
  fill(s);
  return s;
};
const cupboard = (raw: string | null) => {
  const c = { raw, writes: 0, copies: [] as string[], load: () => c.raw, save: (t: string) => ((c.raw = t), c.writes++, true), backup: (_r: string, t: string) => (c.copies.push(t), true) };
  return c satisfies SaveStore & Record<string, unknown>;
};

const mine = save((s) => {
  s.character.souls = 77;
  s.progress.xp.total = 500;
  s.progress.chests = ['c.home'];
  s.progress.read = ['l.home'];
  Object.assign(s.progress.flags, { 'way.home': true, 'honours.duel.wins.3': true, 'forge.sword': true });
});
const theirs = save((s) => {
  s.character.souls = 9000;
  s.progress.xp.total = 90000;
  s.progress.chests = ['c.host'];
  Object.assign(s.progress.flags, { guardian: true, 'delve.cellar.0': true, 'honours.duel.wins.40': true, 'quest.hunt.1': true });
});

test('a guest walks the host’s road as themself, and is told nothing of who the host is', () => {
  const sent = welcomeTo(theirs);
  assert.ok(!/9000|honours|quest|c\.host/.test(JSON.stringify(sent)));
  const there = parseSave(visit(mine, sent)).save;
  assert.equal(there.character.souls, 77);
  assert.equal(there.progress.xp.total, 500);
  assert.deepEqual(there.progress.chests, ['c.home']);
  assert.deepEqual(Object.keys(there.progress.flags).filter((k) => there.progress.flags[k]).sort(), ['delve.cellar.0', 'forge.sword', 'guardian', 'honours.duel.wins.3']);
  assert.equal(mine.character.souls, 77);
});

test('whatever a host sends, a guest has a journey that can be read', () => {
  for (const progress of [null, 5, 'x', [], { flags: 7 }, { flags: [] }, { flags: { guardian: 'yes', ['x'.repeat(400)]: true, __proto__: { a: true } } }, { xp: { total: 1e9 }, chests: ['all'], flags: { 'forge.sword': true, 'honours.duel.wins.99': true } }]) {
    const read = parseSave(visit(mine, { progress, world: progress }));
    assert.equal(read.status, 'ok');
    assert.equal(read.save.progress.xp.total, 500);
    assert.deepEqual(read.save.progress.chests, ['c.home']);
    assert.ok(!read.save.progress.flags['honours.duel.wins.99']);
  }
});

test('what a guest earns comes home, and their own road stays where it was', () => {
  const there = parseSave(visit(mine, welcomeTo(theirs))).save;
  there.character.souls = 400;
  there.progress.xp.total = 2000;
  there.progress.chests.push('c.far');
  there.progress.read.push('l.far');
  delete there.progress.flags['honours.duel.wins.3'];
  Object.assign(there.progress.flags, { 'honours.duel.wins.4': true, maera: true, 'way.far': true, 'quest.hunt.2': true });
  const home = bringHome(mine, there);
  assert.equal(home.character.souls, 400);
  assert.equal(home.progress.xp.total, 2000);
  assert.deepEqual(home.progress.chests, ['c.home', 'c.far']);
  assert.deepEqual(home.progress.read, ['l.home', 'l.far']);
  assert.deepEqual(Object.keys(home.progress.flags).filter((k) => home.progress.flags[k]).sort(), ['forge.sword', 'honours.duel.wins.4', 'quest.hunt.2', 'way.home']);
});

test('one untouched copy is laid by before the first write of a visit, and every write keeps the road', () => {
  const before = JSON.stringify(mine);
  const home = cupboard(before);
  const manager = new SaveManager(guestStore(home, visit(mine, welcomeTo(theirs))));
  assert.equal(home.writes, 0, 'joining alone writes nothing');
  for (const souls of [100, 200, 300]) {
    manager.save.character.souls = souls;
    manager.markDirty();
    manager.flush();
  }
  assert.deepEqual(home.copies, [before]);
  const now = parseSave(home.raw).save;
  assert.equal(now.character.souls, 300);
  assert.ok(!now.progress.flags.guardian);
  assert.equal(now.progress.flags['way.home'], true);
});

test('a stored journey that cannot be read, or cannot be copied, is left exactly as it is', () => {
  const raw = visit(mine, welcomeTo(theirs));
  for (const bad of ['{ broken', JSON.stringify({ ...emptySave(), version: 999 })]) {
    const home = cupboard(bad);
    assert.equal(guestStore(home, raw).save(raw), false);
    assert.equal(home.raw, bad);
  }
  const full = { ...cupboard(JSON.stringify(mine)), backup: () => false };
  assert.equal(guestStore(full, raw).save(raw), false);
  assert.equal(full.writes, 0);
  const none = cupboard(null);
  assert.equal(guestStore(none, raw).save(raw), true, 'with nothing stored there is nothing to lose');
  assert.equal(parseSave(none.raw).save.character.souls, 77);
});

test('a road’s skill point is the wanderer’s: counted once at home, once away, and never given by the host’s road', () => {
  const id = vigilIds[0]!;
  const road = Object.fromEntries((VIGILS[id].guards as readonly number[]).map((c) => [seal(id, c), true]));
  const walkedIt = save((s) => void Object.assign(s.progress.flags, road));
  const fresh = save(() => undefined);
  const atHome = bonusPoints(walkedIt);
  assert.equal(atHome, bonusPoints(fresh) + 1);

  const away = parseSave(visit(walkedIt, welcomeTo(fresh))).save;
  asGuest(away);
  assert.equal(bonusPoints(away), atHome, 'walked at home, still theirs in a journey that has not');
  const guest = parseSave(visit(fresh, welcomeTo(walkedIt))).save;
  asGuest(guest);
  assert.equal(bonusPoints(guest), bonusPoints(fresh), 'the host’s road is not theirs');

  // Walked beside the host: kept, and not counted twice when they walk it at home as well.
  guest.character.tree.bonusPoints.push(ROAD_POINT + id);
  assert.equal(bonusPoints(guest), atHome);
  const home = parseSave(JSON.stringify(bringHome(fresh, guest))).save;
  assert.equal(bonusPoints(home), atHome);
  Object.assign(home.progress.flags, road);
  assert.equal(bonusPoints(home), atHome);
});

test('only the road is told of, and a guest’s key is made once', () => {
  for (const k of ['guardian', 'maera', 'sorenna', 'ossuary', 'aurelheimCompleted', 'delve.cellar.0', 'seal.thorn.12', 'way.ashfen', 'stjern.shard.3', 'far.rest.2', 'road.ordeal.x', 'map.wilds.fen']) assert.ok(isRoad(k), k);
  for (const k of ['aurelheimEntered', 'honours.duel.wins.3', 'forge.sword', 'quest.a', 'paid.a', 'colosseum.x', 'way.', 'way.' + 'x'.repeat(99), 'constructor', '__proto__']) assert.ok(!isRoad(k), k);
  const kept = new Map<string, string>();
  const box = { json: <T,>(k: string, or: T): T => (kept.has(k) ? (JSON.parse(kept.get(k)!) as T) : or), set: (k: string, v: string) => void kept.set(k, v) };
  const key = guestKey(box);
  assert.ok(cleanKey(key));
  assert.equal(guestKey(box), key);
});
