/**
 * Node unit tests for the hand (T-055, D-048): aiming by mouse, stick and keys, breaking a tile over its time with
 * the pick, placing blocks with a repeat, the reach and the warded world, and items falling and being pulled in.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DROP_SETTLE, Hand, PLACE_REPEAT, type HandInput, type HandWorld } from '../src/game/systems/hand.ts';
import { canPlace, setTile } from '../src/game/systems/dig.ts';
import type { AreaDef } from '../src/game/world/types.ts';

const T = 16;

/** A small editable cave: the wanderer (12 × 24) stands on row 6 at column 4. */
function world(rows: string[], editable = true): HandWorld & { edits: string[]; player: { x: number; y: number; w: number; h: number } } {
  const area = { id: 'well', cols: rows[0].length, rows: rows.length, tiles: rows, editable, forage: [] } as unknown as AreaDef;
  const edits: string[] = [];
  const w = {
    area,
    tileSize: T,
    player: { x: 4 * T + 2, y: 6 * T - 24, w: 12, h: 24 },
    facing: 1 as 1 | -1,
    bodies: [] as { x: number; y: number; w: number; h: number }[],
    floorAt: (c: number, r: number) => 'drwp'.includes(area.tiles[r]?.[c] ?? 'w'),
    editTile(c: number, r: number, ch: string) {
      setTile(area.tiles, c, r, ch);
      edits.push(`${c},${r}=${ch}`);
    },
    edits,
  };
  w.bodies = [w.player];
  return w;
}
const MAP = () => ['dddddddddd', 'd........d', 'd........d', 'd........d', 'd........d', 'd........d', 'dddddrrrrd', 'dddddddddd'];
const idle = (o: Partial<HandInput> = {}): HandInput => ({ pointer: null, stick: null, use: false, up: false, down: false, ...o });
const at = (c: number, r: number) => ({ x: c * T + 5, y: r * T + 5 });
const step = (h: Hand, w: HandWorld, inp: HandInput, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) h.update(1 / 60, w, inp);
};

test('the pick breaks soil in 0.3 s and rock in 0.6 s, dropping what it was, only while Use is held on one tile (T-055)', () => {
  const w = world(MAP());
  const h = new Hand();
  h.bag.add('stone-pick');
  step(h, w, idle({ pointer: at(4, 6), use: true }), 0.25);
  assert.equal(w.area.tiles[6][4], 'd', 'not yet');
  assert.ok(h.mining && h.mining.t > 0.2);
  step(h, w, idle({ pointer: at(4, 6), use: true }), 0.1);
  assert.equal(w.area.tiles[6][4], '.');
  assert.deepEqual(w.edits, ['4,6=.']);
  assert.deepEqual(h.dropsIn('well').map((d) => d.item), ['soil']);
  // Letting go resets the work on a tile; moving to another tile does too.
  step(h, w, idle({ pointer: at(5, 6), use: true }), 0.5);
  step(h, w, idle({ pointer: at(5, 6) }), 1 / 60);
  assert.equal(h.mining, null);
  step(h, w, idle({ pointer: at(5, 6), use: true }), 0.5);
  assert.equal(w.area.tiles[6][5], 'r', 'rock still holds after 0.5 s of fresh work');
  step(h, w, idle({ pointer: at(5, 6), use: true }), 0.15);
  assert.equal(w.area.tiles[6][5], '.');
});

test('nothing breaks out of reach, in ward stone, or anywhere in an area that is not editable (T-055)', () => {
  const rows = MAP();
  rows[6] = 'ddddwddddd';
  const w = world(rows);
  const h = new Hand();
  h.bag.add('stone-pick');
  step(h, w, idle({ pointer: at(4, 6), use: true }), 2);
  assert.equal(w.area.tiles[6][4], 'w');
  assert.equal(h.cursor?.ok, false);
  step(h, w, idle({ pointer: at(9, 7), use: true }), 2);
  assert.equal(w.area.tiles[7][9], '.', '5 columns across and 2 rows down is in reach');
  const far = world(['d'.repeat(16), ...MAP().slice(1).map((r) => r + 'dddddd')]);
  const h2 = new Hand();
  h2.bag.add('stone-pick');
  step(h2, far, idle({ pointer: at(10, 6), use: true }), 2);
  assert.equal(far.area.tiles[6][10], 'd', '6 columns away is out of reach');
  const locked = world(MAP(), false);
  const h3 = new Hand();
  h3.bag.add('stone-pick');
  step(h3, locked, idle({ pointer: at(4, 6), use: true }), 2);
  assert.equal(locked.area.tiles[6][4], 'd');
  assert.deepEqual(locked.edits, []);
});

test('a held block places one tile every 0.15 s while Use is held, and only where it may go (T-055)', () => {
  const w = world(MAP());
  const h = new Hand();
  h.bag.add('soil', 3);
  assert.equal(PLACE_REPEAT, 0.15);
  // Air beside the wall at column 1, rows 1–5.
  h.update(1 / 60, w, idle({ pointer: at(1, 5), use: true }));
  assert.equal(w.area.tiles[5][1], 'd');
  assert.equal(h.bag.count('soil'), 2);
  h.update(1 / 60, w, idle({ pointer: at(1, 4), use: true }));
  assert.equal(w.area.tiles[4][1], '.', 'the repeat waits');
  step(h, w, idle({ pointer: at(1, 4), use: true }), 0.15);
  assert.equal(w.area.tiles[4][1], 'd');
  // Not into the wanderer's own tiles, and not into the air with nothing to lean on.
  step(h, w, idle({ pointer: at(4, 5), use: true }), 0.3);
  assert.equal(w.area.tiles[5][4], '.');
  step(h, w, idle({ pointer: at(4, 2), use: true }), 0.3);
  assert.equal(w.area.tiles[2][4], '.');
  assert.equal(h.bag.count('soil'), 1);
  step(h, w, idle({ pointer: at(1, 3), use: true }), 0.3);
  assert.equal(h.bag.count('soil'), 0);
  assert.equal(h.bag.held, null, 'the slot empties with the last block');
  step(h, w, idle({ pointer: at(1, 2), use: true }), 0.3);
  assert.equal(w.area.tiles[2][1], '.');
});

test('the keys aim ahead at the middle or the feet, below with Down and above with Up; the stick steps out by reach (T-055)', () => {
  const w = world(MAP());
  const h = new Hand();
  h.bag.add('stone-pick');
  // Column 5 ahead is open at rows 4 and 5, so the pick looks for the tile ahead and finds none: it aims at the middle.
  assert.deepEqual(h.aim(w, idle()), { c: 5, r: 5 });
  assert.deepEqual(h.aim(w, idle({ down: true })), { c: 4, r: 6 });
  assert.deepEqual(h.aim(w, idle({ up: true })), { c: 4, r: 3 });
  w.area.tiles[5] = 'd....d...d';
  assert.deepEqual(h.aim(w, idle()), { c: 5, r: 5 }, 'the tile at the feet when the middle is open');
  (w as { facing: 1 | -1 }).facing = -1;
  assert.deepEqual(h.aim(w, idle()), { c: 3, r: 5 });
  assert.deepEqual(h.aim(w, idle({ stick: { x: 1, y: -0.5 } })), { c: 9, r: 3 });
  assert.deepEqual(h.aim(w, idle({ stick: { x: 1, y: -0.5 }, pointer: at(2, 2) })), { c: 2, r: 2 }, 'the mouse wins');
});

test('items fall to the floor, wait, are pulled in and land in the bag; forage lies ready once (T-055)', () => {
  const w = world(MAP());
  const h = new Hand();
  w.player.x = 1 * T + 2;
  h.drop('well', 'stone', 8 * T + 8, 2 * T);
  step(h, w, idle(), 1);
  const d = h.dropsIn('well')[0];
  assert.equal(d.y, 6 * T, 'it lies on the floor');
  assert.equal(h.bag.count('stone'), 0, 'too far to pull in');
  w.player.x = 7 * T;
  step(h, w, idle(), 1);
  assert.equal(h.bag.count('stone'), 1);
  assert.equal(h.dropsIn('well').length, 0);
  const area = { ...w.area, forage: [{ item: 'stick', x: 30, y: 6 * T }, { item: 'nonsense', x: 40, y: 6 * T }] } as AreaDef;
  h.enter(area);
  assert.deepEqual(h.dropsIn('well').map((x) => [x.item, x.age]), [['stick', DROP_SETTLE]]);
  h.enter(area);
  assert.equal(h.dropsIn('well').length, 1, 'gathered forage does not come back');
});

test('forage counts as gathered only once picked up, by its place, and comes back from a save (T-056)', () => {
  const w = world(MAP());
  const h = new Hand();
  h.bag.add('stone-pick');
  const area = { ...w.area, forage: [{ item: 'stick', x: 8 * T, y: 6 * T }, { item: 'stone', x: 2 * T, y: 6 * T }] } as AreaDef;
  h.enter(area);
  assert.deepEqual(h.gatheredKeys(), [], 'laid out is not gathered');
  // Pick up the stone only (the stick is out of reach).
  w.player.x = 1 * T + 2;
  step(h, w, idle(), 1);
  assert.equal(h.bag.count('stone'), 1);
  assert.equal(h.bag.count('stick'), 0);
  assert.deepEqual(h.gatheredKeys(), [`well:${2 * T},${6 * T}`]);
  // A dug tile's item lies there too; forage still lying is not saved as a drop (the area lays it again).
  h.drop('well', 'soil', 7 * T, 6 * T);
  step(h, w, idle(), 1);
  const drops = h.dropsState();
  assert.equal(drops.well.length, 1);
  assert.equal(drops.well[0][0], 'soil');
  // A new session from that save: the stone stays gathered, the stick and the soil lie where they were.
  const again = new Hand();
  again.restore(h.gatheredKeys(), { ...drops, nowhere: [['nonsense', 0, 0]] });
  again.enter(area);
  assert.deepEqual(again.dropsIn('well').map((d) => d.item).sort(), ['soil', 'stick']);
  assert.equal(again.dropsIn('nowhere' as never).length, 0);
});

test('before there is a pick, forage taken comes back on the next visit, so it can never run short (R-E2, T-056)', () => {
  const w = world(MAP());
  const h = new Hand();
  const area = { ...w.area, forage: [{ item: 'stone', x: 2 * T, y: 6 * T }] } as AreaDef;
  w.player.x = 1 * T + 2;
  h.enter(area);
  step(h, w, idle(), 1);
  assert.equal(h.bag.count('stone'), 1);
  assert.deepEqual(h.gatheredKeys(), [], 'not counted without a pick');
  h.enter(area);
  assert.equal(h.dropsIn('well').length, 1, 'it lies there again');
  step(h, w, idle(), 1);
  assert.equal(h.bag.count('stone'), 2);
  // With a pick, what is taken stays taken.
  h.bag.add('stone-pick');
  h.enter(area);
  step(h, w, idle(), 1);
  assert.equal(h.bag.count('stone'), 3);
  assert.deepEqual(h.gatheredKeys(), [`well:${2 * T},${6 * T}`]);
  h.enter(area);
  assert.equal(h.dropsIn('well').length, 0);
});

test('a station on the ground the pick breaks comes away with it, and no block is built on a station (T-063 review)', () => {
  const w = world(MAP());
  const h = new Hand();
  h.bag.add('stone-pick');
  setTile(w.area.tiles, 6, 5, 'n');
  step(h, w, idle({ pointer: at(6, 6), use: true }), 0.7);
  assert.equal(w.area.tiles[6][6], '.', 'the rock under it is broken');
  assert.equal(w.area.tiles[5][6], '.', 'the workbench came away');
  assert.ok(h.dropsIn('well').some((d) => d.item === 'timber-station'), 'it lies there to be taken');
  assert.equal(canPlace(['.....', '.n.r.', 'rrrrr'].map((s) => s), 1, 0, T, [], 'h'), false, 'nothing on a station');
});

test('another pick taken up mid-strike starts the strike again at its own pace (T-063 review)', () => {
  const w = world(MAP());
  const h = new Hand();
  h.bag.add('iron-pick');
  h.bag.add('stone-pick');
  h.bag.select(h.bag.hotbar.indexOf('iron-pick'));
  step(h, w, idle({ pointer: at(6, 6), use: true }), 0.2);
  assert.equal(h.mining?.pick, 'iron-pick');
  h.bag.select(h.bag.hotbar.indexOf('stone-pick'));
  step(h, w, idle({ pointer: at(6, 6), use: true }), 1 / 60);
  assert.equal(h.mining?.pick, 'stone-pick');
  assert.ok(h.mining!.t < 0.05, 'started again');
  assert.equal(h.mining!.time, 0.6);
});

test('an item saved where the ground has since changed is lifted out of it, never lost in the rock (T-059)', () => {
  const h = new Hand();
  h.restore([], { well: [['stone', 3 * T + 8, 7 * T], ['soil', 3 * T + 8, 3 * T], ['stick', 3 * T + 8, 2 * T]] });
  const tiles = ['ddddd', 'd...d', 'd...d', 'd...d', 'ddddd', 'ddddd', 'ddddd', 'ddddd'];
  h.unbury('well', (c, r) => tiles[r]?.[c] === '.', T);
  const ys = h.dropsIn('well').map((d) => [d.item, d.y / T]);
  assert.deepEqual(ys, [['stone', 4], ['soil', 3], ['stick', 2]]);
  h.restore([], { well: [['stone', 3 * T + 8, 2 * T]] });
  h.unbury('well', () => false, T);
  assert.equal(h.dropsIn('well').length, 0, 'nowhere open: let go');
});

test('forage set into the ground breaks under any hand, even an empty one, falls with the ground under it, and the keys reach for it (T-068)', () => {
  const rows = MAP();
  rows[5] = 'd...qb...d';
  const w = world(rows);
  const h = new Hand();
  // Nothing in hand: the twig at the feet ahead breaks in 0.2 s and drops a stick.
  w.player.x = 3 * T + 2;
  step(h, w, idle({ use: true }), 0.3);
  assert.equal(w.area.tiles[5][4], '.', 'the keys aimed at the twig ahead and broke it');
  assert.deepEqual(h.dropsIn('well').map((d) => d.item), ['stick']);
  // A block in hand does not build into a stone: it breaks it.
  h.bag.add('stone', 2);
  step(h, w, idle({ pointer: at(5, 5), use: true }), 0.27);
  assert.equal(w.area.tiles[5][5], '.');
  // Forage on ground that is dug comes away into the bag's reach.
  const w2 = world(['dddddddddd', 'd........d', 'd........d', 'd........d', 'd........d', 'd.....q..d', 'dddddrrrrd', 'dddddddddd']);
  const h2 = new Hand();
  h2.bag.add('stone-pick');
  step(h2, w2, idle({ pointer: at(6, 6), use: true }), 0.7);
  assert.equal(w2.area.tiles[5][6], '.', 'the twig fell with the rock under it');
  assert.deepEqual(h2.dropsIn('well').map((d) => d.item).sort(), ['stick', 'stone']);
});

test('the first pick: the landing regrows only while there is no pick and not enough to make one (T-068, R-E2)', () => {
  const h = new Hand();
  assert.ok(h.needsFirstPick());
  h.bag.add('stick', 3);
  h.bag.add('stone', 2);
  assert.ok(h.needsFirstPick(), 'one stone short');
  h.bag.add('stone', 1);
  assert.equal(h.needsFirstPick(), false, 'enough to make it');
  h.bag.take('stick', 3);
  h.bag.add('stone-pick');
  assert.equal(h.needsFirstPick(), false, 'a pick is carried');
});

test('past reach the mouse aims along the way: the first ground for the pick, the air before it for a block (D-056)', () => {
  const wide = () => world(['d'.repeat(16), ...MAP().slice(1).map((r) => r + 'dddddd')]);
  const w = wide();
  const h = new Hand();
  h.bag.add('stone-pick');
  // The wanderer's middle is (4, 5); the mouse is ten columns east, past the wall at column 9.
  assert.deepEqual(h.aim(w, idle({ pointer: at(14, 5) })), { c: 9, r: 5 });
  h.update(1 / 60, w, idle({ pointer: at(14, 5) }));
  assert.deepEqual(h.cursor, { c: 9, r: 5, ok: true });
  const w2 = wide();
  const h2 = new Hand();
  h2.bag.add('soil', 2);
  assert.deepEqual(h2.aim(w2, idle({ pointer: at(14, 5) })), { c: 8, r: 5 });
  h2.update(1 / 60, w2, idle({ pointer: at(14, 5), use: true }));
  assert.equal(w2.area.tiles[5][8], 'd', 'the block goes on the face pointed at');
  // In reach the tile under the mouse is the one, even behind another.
  assert.deepEqual(h.aim(w, idle({ pointer: at(9, 7) })), { c: 9, r: 7 });
});

test('no box trails the mouse over open air, past reach, or in a warded area; refused ground shows one (D-056)', () => {
  const open = ['d'.repeat(16), ...Array.from({ length: 5 }, () => 'd' + '.'.repeat(14) + 'd'), 'd'.repeat(16), 'd'.repeat(16)];
  const w = world(open);
  const h = new Hand();
  h.bag.add('stone-pick');
  h.update(1 / 60, w, idle({ pointer: at(6, 3) }));
  assert.equal(h.cursor, null, 'air in reach');
  h.update(1 / 60, w, idle({ pointer: at(14, 1) }));
  assert.equal(h.cursor, null, 'sky past reach: the way meets no ground');
  h.update(1 / 60, w, idle({ pointer: at(5, 6) }));
  assert.deepEqual(h.cursor, { c: 5, r: 6, ok: true });
  const ward = world(open.map((r, i) => (i === 6 ? 'ddddwddddddddddd' : r)));
  const hw = new Hand();
  hw.bag.add('stone-pick');
  hw.update(1 / 60, ward, idle({ pointer: at(4, 6) }));
  assert.deepEqual(hw.cursor, { c: 4, r: 6, ok: false }, 'ward stone in reach is marked, refused');
  const locked = world(MAP(), false);
  const hl = new Hand();
  hl.bag.add('stone-pick');
  hl.update(1 / 60, locked, idle({ pointer: at(4, 6) }));
  assert.equal(hl.cursor, null, 'nothing is marked where nothing can be dug');
  const hb = new Hand();
  hb.bag.add('soil', 1);
  hb.update(1 / 60, w, idle({ pointer: at(6, 3) }));
  assert.deepEqual(hb.cursor, { c: 6, r: 3, ok: false }, 'a block over air with nothing to lean on is refused, and shown');
  hb.update(1 / 60, w, idle({ pointer: at(6, 6) }));
  assert.equal(hb.cursor, null, 'a block over ground: nothing to mark');
});

test('a block past reach over the sky marks nothing, and one aimed at a corner goes beside the ground (D-056 review)', () => {
  const open = ['d'.repeat(16), ...Array.from({ length: 5 }, () => 'd' + '.'.repeat(14) + 'd'), 'd'.repeat(16), 'd'.repeat(16)];
  const w = world(open);
  const h = new Hand();
  h.bag.add('soil', 2);
  for (const p of [at(14, 1), at(15, 2)]) {
    h.update(1 / 60, w, idle({ pointer: p }));
    assert.equal(h.cursor, null, `nothing slides along the edge of the reach (${p.x}, ${p.y})`);
  }
  // A lone block at (8, 2) in the air, met diagonally from the wanderer's middle (4, 5) toward (12, -1).
  const lone = world(open.map((r, i) => (i === 2 ? 'd.......d......d' : r)));
  const hl = new Hand();
  hl.bag.add('soil', 2);
  const aim = hl.aim(lone, idle({ pointer: { x: 12 * T + 5, y: -1 * T + 5 } }));
  assert.ok(
    (aim.c === 8 && aim.r === 3) || (aim.c === 7 && aim.r === 2),
    `the open tile beside the block, not its corner: ${JSON.stringify(aim)}`,
  );
});
