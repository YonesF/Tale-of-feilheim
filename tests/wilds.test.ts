import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { BIOMES, WILDS_COLS, WILDS_ROWS, WILDS_SURFACE, WILDS_VERSION, biomeAt, surface, wilds } from '../src/game/world/wilds.ts';
import { readFileSync } from 'node:fs';
import { DIGGABLE } from '../src/game/systems/dig.ts';

const T = 16;
const area = wilds();
const at = (c: number, r: number) => area.tiles[r]?.[c] ?? '';

test('the Wildlands are painted the same every time, without Math.random (T-069)', () => {
  const real = Math.random;
  Math.random = () => {
    throw new Error('Math.random used');
  };
  try {
    assert.deepEqual(wilds().tiles, area.tiles);
  } finally {
    Math.random = real;
  }
  assert.equal(area.cols, WILDS_COLS);
  assert.equal(area.rows, WILDS_ROWS);
  assert.ok(area.tiles.every((l) => l.length === WILDS_COLS));
});

const PINNED = '4d73c4924219aef1';
test('pinned: a change to the painted land is deliberate (bump WILDS_VERSION; saved edits of changed chunks are skipped)', () => {
  assert.equal(WILDS_VERSION, 1);
  assert.equal(createHash('sha256').update(area.tiles.join('\n')).digest('hex').slice(0, 16), PINNED);
});

test('the surface is walked without a pick: no step of more than two rows, level by the gate', () => {
  const top = surface();
  for (let c = 1; c < WILDS_COLS; c++) assert.ok(Math.abs(top[c] - top[c - 1]) <= 2, `step at ${c}`);
  for (let c = 0; c < 12; c++) assert.equal(top[c], WILDS_SURFACE);
  for (let c = 1; c < WILDS_COLS - 1; c++) {
    assert.equal(at(c, top[c]), '#', `ground top at ${c}`);
    assert.ok(['.', 'q', 'b'].includes(at(c, top[c] - 1)), `open above the ground at ${c}`);
  }
});

test('three biomes run west to east, named by boxes that do not overlap, with the kingdom look in the Reach', () => {
  assert.equal(area.biomes!.length, WILDS_COLS);
  assert.deepEqual([...new Set(area.biomes!)], ['r', 'f', 's']);
  for (const b of BIOMES) assert.equal(biomeAt(b.from).id, b.id);
  assert.equal(area.theme, 'kingdom');
  assert.equal(area.outdoor, true);
  assert.equal(area.editable, true);
  assert.equal(area.skyRow, WILDS_SURFACE);
  const boxes = area.entities.filter((e) => e.kind === 'trigger').map((e) => e.box!);
  assert.equal(boxes.length, 3);
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i - 1][2] < boxes[i][0]);
});

test('walls close the ends and ward stone the bottom; every tile is one the game knows', () => {
  for (let r = 0; r < WILDS_ROWS - 2; r++) {
    assert.equal(at(0, r), 'B');
    assert.equal(at(WILDS_COLS - 1, r), 'B');
  }
  for (let c = 0; c < WILDS_COLS; c++) assert.equal(at(c, WILDS_ROWS - 1), 'w');
  const known = new Set([...'.#Bwdruivqb']);
  assert.deepEqual([...new Set(area.tiles.join(''))].filter((ch) => !known.has(ch)), []);
  // Everything but the walls and the ward is dug with a pick, or broken by hand.
  for (const ch of '#druivqb') assert.ok(ch in DIGGABLE, ch);
});

test('the East Road joins the kingdom and the Wildlands both ways, and everything stands on the ground', () => {
  // areas.ts needs the browser's atlas, so the kingdom's side is read from its source.
  const src = readFileSync(new URL('../src/game/world/areas.ts', import.meta.url), 'utf8');
  assert.match(src, /to: \{ area: 'wilds', spawn: 'west' \}/);
  assert.match(src, /\beast: px\(\d+\)/);
  assert.ok('west' in area.spawns);
  const back = area.entities.find((e) => e.kind === 'door' && e.to?.area === 'kingdom')!;
  assert.equal(back.to!.spawn, 'east', 'the road home lands on the kingdom\'s east spawn');
  for (const e of area.entities) {
    if (e.kind === 'trigger') continue;
    const c = Math.floor(e.x / T);
    const r = e.y / T;
    assert.ok(Number.isInteger(r), `${e.sprite} at a tile edge`);
    assert.equal(at(c, r), '#', `${e.sprite} stands on ground at ${c},${r}`);
  }
});

test('ore lies in the rock under the grass: copper and iron, and silver only under Frostfell', () => {
  const count = (ch: string, pred: (c: number) => boolean = () => true) => {
    let n = 0;
    for (let r = 0; r < WILDS_ROWS; r++) for (let c = 0; c < WILDS_COLS; c++) if (at(c, r) === ch && pred(c)) n++;
    return n;
  };
  assert.ok(count('u') > 100, `copper ${count('u')}`);
  assert.ok(count('i') > 40, `iron ${count('i')}`);
  assert.ok(count('v') > 10, `silver ${count('v')}`);
  assert.equal(count('v', (c) => biomeAt(c).id !== 's'), 0);
});

test('painting is quick enough to run when the game starts', () => {
  const t0 = performance.now();
  wilds();
  assert.ok(performance.now() - t0 < 400);
});
