/**
 * The world painter and the Undercroft (T-059, D-051): the same land for everyone, every time; no pocket sealed off
 * from the pick; the story's places in ward stone; ores at their depths; forage on floors.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { WORLD_SEED, fbm, hash32, noise } from '../src/game/world/paint.ts';
import { PAINTER_VERSION, UNDERCROFT_COLS, UNDERCROFT_OFFSET, UNDERCROFT_ROWS, undercroft } from '../src/game/world/undercroft.ts';

const T = 16;
const area = undercroft();
const at = (c: number, r: number) => area.tiles[r]?.[c] ?? '';

test('the painter is the same every time and never rolls the game dice', () => {
  const real = Math.random;
  Math.random = () => {
    throw new Error('the painter must not use Math.random');
  };
  try {
    assert.deepEqual(undercroft(), area);
  } finally {
    Math.random = real;
  }
  assert.equal(hash32(WORLD_SEED, 3, 4, 5), hash32(WORLD_SEED, 3, 4, 5));
  for (const v of [noise(WORLD_SEED, 1, 10.5, 3.25, 8, 8), fbm(WORLD_SEED, 2, 100, 50, 30, 13)]) assert.ok(v >= 0 && v < 1);
});

test('the Undercroft is 512 by 192, under the kingdom, and keeps the Old Well id saves name', () => {
  assert.equal(area.id, 'well');
  assert.equal(area.cols, UNDERCROFT_COLS);
  assert.equal(area.rows, UNDERCROFT_ROWS);
  assert.equal(area.tiles.length, 192);
  for (const row of area.tiles) assert.equal(row.length, 512);
  // The shaft lies under the kingdom's well door (column 50).
  assert.equal(area.spawns.entry, (50 + UNDERCROFT_OFFSET) * T + T / 2);
});

test('pinned: a change to the painted land is deliberate (bump PAINTER_VERSION; saved edits of changed chunks are skipped)', () => {
  const digest = createHash('sha256').update(area.tiles.join('\n')).digest('hex').slice(0, 16);
  assert.equal(PAINTER_VERSION, 2);
  assert.equal(digest, PINNED);
});
const PINNED = '5eabdeed58ed3e22';

test('the frame is ward stone; only the well shaft opens at the top', () => {
  const shaft = 50 + UNDERCROFT_OFFSET;
  for (let r = 0; r < area.rows; r++) {
    assert.equal(at(0, r), 'w', `west edge row ${r}`);
    assert.equal(at(area.cols - 1, r), 'w', `east edge row ${r}`);
  }
  for (let c = 0; c < area.cols; c++) {
    assert.equal(at(c, area.rows - 1), 'w', `floor column ${c}`);
    if (Math.abs(c - shaft) > 2) assert.equal(at(c, 0), 'w', `ceiling column ${c}`);
  }
});

test('no pocket is sealed off: every open or breakable tile connects to the landing without crossing ward stone', () => {
  const seen = new Uint8Array(area.cols * area.rows);
  const startC = 50 + UNDERCROFT_OFFSET;
  const stack = [6 * area.cols + startC];
  seen[stack[0]] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    const c = i % area.cols;
    const r = (i - c) / area.cols;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = (r + dr) * area.cols + c + dc;
      const ch = at(c + dc, r + dr);
      if (ch === '' || ch === 'w' || seen[n]) continue;
      seen[n] = 1;
      stack.push(n);
    }
  }
  const sealed: string[] = [];
  for (let r = 0; r < area.rows; r++)
    for (let c = 0; c < area.cols; c++) if (at(c, r) !== 'w' && !seen[r * area.cols + c]) sealed.push(`${c},${r}`);
  assert.deepEqual(sealed.slice(0, 10), [], `${sealed.length} tiles sealed off`);
});

test('ores lie at their depths: copper from the blend, iron in the middle, silver and emberstone deep', () => {
  // A vein starts inside its band and may wander a few rows out of it.
  const first: Record<string, number> = {};
  for (let r = 0; r < area.rows; r++) for (const ch of area.tiles[r]) if ('uive'.includes(ch) && !(ch in first)) first[ch] = r;
  assert.ok(first.u >= 30, `copper from row ${first.u}`);
  assert.ok(first.i >= 74, `iron from row ${first.i}`);
  assert.ok(first.v >= 120, `silver from row ${first.v}`);
  assert.ok(first.e >= 155, `emberstone from row ${first.e}`);
  for (const ch of 'okuive') assert.ok(area.tiles.some((row) => row.includes(ch)), `some ${ch}`);
});

test('forage is set into the ground on open floors: twigs and half-sunk stones, never in rock or ward (T-068)', () => {
  let n = 0;
  for (let r = 0; r < area.rows; r++)
    for (let c = 0; c < area.cols; c++) {
      const ch = at(c, r);
      if (ch !== 'q' && ch !== 'b') continue;
      n++;
      assert.ok(!['.', ':', 'p', 'q', 'b', ''].includes(at(c, r + 1)), `ground under the piece at ${c},${r}`);
      assert.notEqual(at(c, r + 1), 'w', `not on ward stone at ${c},${r}`);
    }
  assert.ok(n >= 120, `${n} pieces`);
  assert.equal(area.forage, undefined, 'nothing lies loose as an item');
});

test('before the pick the root cave holds three twigs and three stones that regrow, all within reach on foot (T-068, R-E2)', () => {
  const regrow = area.regrow!;
  assert.ok(regrow.filter(([, , ch]) => ch === 'q').length >= 3);
  assert.ok(regrow.filter(([, , ch]) => ch === 'b').length >= 3);
  const reach = walkable([50 + UNDERCROFT_OFFSET, 11]);
  for (const [c, r, ch] of regrow) {
    assert.equal(at(c, r), ch, `painted at ${c},${r}`);
    assert.ok(reach.has(`${c},${r + 1}`), `stood by on foot at ${c},${r + 1}`);
  }
});

test('painting is quick enough to run when the game starts', () => {
  // It may try again while the machine is busy with other test files, as in wilds.test.ts.
  const runs: number[] = [];
  do {
    const t0 = performance.now();
    undercroft();
    runs.push(performance.now() - t0);
  } while (runs.at(-1)! >= 400 && runs.length < 20);
  assert.ok(runs.at(-1)! < 400, `under 400 ms in Node: ${runs.map(Math.round).join(', ')} ms`);
});

test('the miners’ shrine stands on ward stone under warded air, and is a place to come back to', () => {
  const shrine = area.entities.find((e) => e.kind === 'shrine')!;
  assert.equal(shrine.id, 'mine');
  const c = Math.floor(shrine.x / T);
  const r = shrine.y / T;
  for (let dc = -2; dc <= 2; dc++) {
    assert.equal(at(c + dc, r), 'w', `pad under ${c + dc}`);
    for (let dr = 1; dr <= 4; dr++) assert.equal(at(c + dc, r - dr), ':', `warded air over ${c + dc},${r - dr}`);
  }
  assert.equal(area.spawns[shrine.id!], shrine.x);
  assert.equal(area.spawnRows?.[shrine.id!], r - 3);
});

test('every foe and every sign, tablet and urn stands on a floor in open air', () => {
  for (const e of area.entities) {
    if (!['foe', 'tablet', 'urn', 'sign', 'shrine'].includes(e.kind)) continue;
    const c = Math.floor(e.x / T);
    const r = e.y / T;
    assert.ok(['.', ':'].includes(at(c, r - 1)), `${e.kind} at ${c},${r - 1} stands in '${at(c, r - 1)}'`);
    assert.ok(!['.', ':', ''].includes(at(c, r)), `${e.kind} at ${c},${r} has a floor`);
  }
});

test('every tile the Undercroft holds is one the game knows: ground the pick breaks, ward, air or plank', () => {
  const known = new Set([...'.:wdrpokuiveqb']);
  const seen = new Set(area.tiles.join(''));
  assert.deepEqual([...seen].filter((ch) => !known.has(ch)), []);
});

test('each place’s title card keeps to its box, and the boxes do not overlap', () => {
  const boxes = area.entities.filter((e) => e.kind === 'trigger').map((e) => ({ t: e.title, b: e.box! }));
  assert.ok(boxes.length >= 4);
  for (const { t, b } of boxes) assert.ok(b && b[0] <= b[2] && b[1] <= b[3], `${t} has a box`);
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, c] = [boxes[i].b, boxes[j].b];
      const apart = a[2] < c[0] || c[2] < a[0] || a[3] < c[1] || c[3] < a[1];
      assert.ok(apart, `${boxes[i].t} and ${boxes[j].t} overlap`);
    }
  // The landing is inside the Old Well's box and outside the mine's.
  const shaft = 50 + UNDERCROFT_OFFSET;
  const inBox = (b: readonly number[], c: number, r: number) => c >= b[0] && c <= b[2] && r >= b[1] && r <= b[3];
  assert.ok(inBox(boxes.find((x) => x.t === 'The Old Well')!.b, shaft, 10));
  assert.ok(!inBox(boxes.find((x) => x.t === 'The Old Mine')!.b, shaft, 10));
});

/**
 * Where the wanderer can get on foot, without digging: stand on a floor (ground or a plank) with two open rows over
 * it; walk or step up one; drop down any open column; jump up to two rows and three columns across open air.
 */
function walkable(from: [number, number]): Set<string> {
  const passable = (c: number, r: number) => ['.', ':', 'p', 'q', 'b'].includes(at(c, r));
  const floor = (c: number, r: number) => at(c, r) !== '' && !['.', ':'].includes(at(c, r));
  const stand = (c: number, r: number) => floor(c, r) && passable(c, r - 1) && passable(c, r - 2);
  const seen = new Set<string>([from.join(',')]);
  const todo = [from];
  const push = (c: number, r: number) => {
    const k = `${c},${r}`;
    if (!seen.has(k) && stand(c, r)) (seen.add(k), todo.push([c, r]));
  };
  while (todo.length) {
    const [c, r] = todo.pop()!;
    for (const dc of [-1, 1]) {
      push(c + dc, r);
      push(c + dc, r - 1);
      // Off an edge: fall down the open column beside.
      if (passable(c + dc, r) && passable(c + dc, r - 1)) {
        let f = r;
        while (passable(c + dc, f) && f < area.rows) f++;
        if (at(c + dc, f) === 'p' || floor(c + dc, f)) push(c + dc, f);
      }
    }
    // Drop through nothing: a plank holds, so only open columns are dropped down (above). Jumps:
    for (let dr = 1; dr <= 2; dr++)
      for (let dc = -3; dc <= 3; dc++) {
        let clear = true;
        for (let rr = r - dr - 2; rr <= r - 1 && clear; rr++) if (!passable(c, rr) || (rr < r - 2 && !passable(c + dc, rr))) clear = rr >= r - dr - 2 && passable(c, rr) && passable(c + dc, rr);
        if (clear) push(c + dc, r - dr);
      }
  }
  return seen;
}

test('the old mine is walked on foot: down its shaft to every gallery and back up to the top', () => {
  const top = walkable([120, 31]);
  for (const [c, r] of [[125, 61], [106, 61], [130, 93], [111, 101]]) assert.ok(top.has(`${c},${r}`), `down to ${c},${r}`);
  const bottom = walkable([130, 93]);
  for (const [c, r] of [[125, 61], [120, 31]]) assert.ok(bottom.has(`${c},${r}`), `back up to ${c},${r}`);
});

test('from the rope a new player walks the landing, the passage and the root cave, and the cellar stays shut', () => {
  const shaft = 50 + UNDERCROFT_OFFSET;
  const reach = walkable([shaft, 11]);
  const dx = shaft - 8;
  for (const c of [dx + 4, dx + 15, dx + 22, dx + 33, dx + 39]) assert.ok([...reach].some((k) => k.startsWith(`${c},`)), `column ${c}`);
  assert.ok(![...reach].some((k) => Number(k.split(',')[0]) >= 245 && Number(k.split(',')[0]) <= 261 && Number(k.split(',')[1]) <= 10), 'not into the cellar');
});
