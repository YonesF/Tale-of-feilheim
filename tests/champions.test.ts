import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptySave, parseSave } from '../src/game/systems/save.ts';
import { BOUTS, COL_FLAGS } from '../src/game/data/colosseum.ts';
import { TROPHIES } from '../src/game/data/trophies.ts';
import { honours, recordWin, winLabel } from '../src/game/systems/honours.ts';
import { Favour, GIFT_Y } from '../src/game/systems/favour.ts';
import { champions } from '../src/game/world/champions.ts';
import { colosseum } from '../src/game/world/colosseum.ts';

test('both hall exits lead to a floor spawn and each champion has a distinct inspectable trophy', () => {
  const hall = champions(), ring = colosseum();
  assert.equal(ring.entities.find(e => e.id === 'hall-gate')?.to?.area, hall.id);
  const doors = hall.entities.filter(e => e.kind === 'door');
  assert.equal(doors.length, 2);
  for (const e of doors) {
    assert.equal(e.to!.area, ring.id);
    assert.ok(ring.spawns[e.to!.spawn]);
  }
  const mounts = hall.entities.filter(e => e.kind === 'pedestal');
  assert.equal(mounts.length, BOUTS.length);
  assert.equal(new Set(TROPHIES.map(t => t.rows.join())).size, BOUTS.length);
  for (const [i, e] of mounts.entries()) {
    assert.equal(e.name, BOUTS[i]!.name);
    assert.equal(e.id, 'trophy.' + i);
    assert.equal(hall.tiles[e.y / 16]![e.x / 16], 'B');
    assert.match(TROPHIES[i]!.rows.join(''), /^[.smhwgxey]+$/);
  }
});

test('first wins and repeat wins survive save round trips separately for all 25 champions', () => {
  const save = emptySave();
  const f = save.progress.flags;
  for (const [i] of BOUTS.entries()) {
    assert.equal(honours(f, i).wins, 0);
    f[COL_FLAGS.bout + i] = true; // Host raises this before the win callback.
    for (let j = 0; j <= i; j++) recordWin(f, i, j === 0, []);
  }
  const result = parseSave(JSON.stringify(save));
  assert.equal(result.status, 'ok');
  for (const [i] of BOUTS.entries()) {
    const h = honours(result.save.progress.flags, i);
    assert.equal(h.wins, i + 1);
    assert.equal(h.minimum, false);
  }
  assert.equal(Object.keys(f).filter(k => k.includes('.wins.')).length, 25);
});

test('an old clear is a lower bound, including after another victory and reload', () => {
  const save = emptySave();
  save.progress.flags[COL_FLAGS.bout + 2] = true;
  assert.equal(winLabel(honours(save.progress.flags, 2)), '1+ victories');
  recordWin(save.progress.flags, 2, false, []);
  assert.equal(winLabel(honours(parseSave(JSON.stringify(save)).save.progress.flags, 2)), '2+ victories');
});

test('only collected keepsakes on victorious bouts fill sockets, and they persist independently', () => {
  const flags = emptySave().progress.flags;
  const f = new Favour();
  f.points = 100;
  f.offer([{ seat: 5, x: 95, bank: 0 }, { seat: 17, x: 323, bank: 0 }], 216, 0);
  f.watch(2, 3, .4, 0);
  f.collect(f.gifts[0]!.target, GIFT_Y, () => undefined);
  assert.equal(honours(flags, 0).ruby, false);
  recordWin(flags, 0, true, f.gifts);
  assert.deepEqual(honours(flags, 0), { wins: 1, minimum: false, ruby: true, azure: false });
  recordWin(flags, 0, false, [{ ...f.gifts[1]!, taken: true }]);
  assert.deepEqual(honours(flags, 0), { wins: 2, minimum: false, ruby: true, azure: true });
  assert.equal(honours(flags, 1).azure, false);
});
