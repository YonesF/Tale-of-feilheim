import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  BIOMES,
  BOSS_SITES,
  FLIER_LIFT,
  RUIN_SITES,
  WILDS_BOSSES,
  WILDS_COLS,
  WILDS_FOES,
  WILDS_ROWS,
  WILDS_SURFACE,
  WILDS_VERSION,
  biomeAt,
  surface,
  wilds,
} from '../src/game/world/wilds.ts';
import { readFileSync } from 'node:fs';
import { DIGGABLE } from '../src/game/systems/dig.ts';

const T = 16;
const area = wilds();
const at = (c: number, r: number) => area.tiles[r]?.[c] ?? '';
/** A ruin's columns (T-142): tests/delves.test.ts walks those. */
const ruined = (c: number) => RUIN_SITES.some((s) => c >= s.c0 && c <= s.c1);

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

const PINNED = '142fc2e18c349e52';
test('pinned: a change to the painted land is deliberate (bump WILDS_VERSION; saved edits of changed chunks are skipped)', () => {
  assert.equal(WILDS_VERSION, 4);
  assert.equal(createHash('sha256').update(area.tiles.join('\n')).digest('hex').slice(0, 16), PINNED);
});

test('the surface is walked without a pick: no step of more than two rows, level by the gate', () => {
  const top = surface();
  for (let c = 1; c < WILDS_COLS; c++) assert.ok(Math.abs(top[c] - top[c - 1]) <= 2, `step at ${c}`);
  for (let c = 0; c < 12; c++) assert.equal(top[c], WILDS_SURFACE);
  for (let c = 1; c < WILDS_COLS - 1; c++) {
    if (ruined(c)) continue;
    assert.equal(at(c, top[c]), '#', `ground top at ${c}`);
    assert.ok(['.', 'q', 'b'].includes(at(c, top[c] - 1)), `open above the ground at ${c}`);
  }
});

test('thirteen biomes run west to east, named by boxes that do not overlap, with the kingdom look in the Reach', () => {
  assert.equal(area.biomes!.length, WILDS_COLS);
  assert.deepEqual([...new Set(area.biomes!)], ['r', 'f', 's', 'm', 'b', 'c', 't', 'h', 'd', 'g', 'n', 'a', 'e']);
  assert.deepEqual(
    BIOMES.map((b) => b.from),
    [0, 400, 820, 1280, 2040, 2800, 3560, 4320, 5120, 5760, 6400, 7040, 7680],
  );
  assert.equal(area.landmarks!.length, BIOMES.length + 15, 'the gate, biome borders, four permanent hunts, five horrors and six delves');
  for (const b of BIOMES) assert.equal(biomeAt(b.from).id, b.id);
  assert.equal(area.theme, 'kingdom');
  assert.equal(area.outdoor, true);
  assert.equal(area.editable, true);
  assert.equal(area.skyRow, WILDS_SURFACE);
  const boxes = area.entities.filter((e) => e.kind === 'trigger').map((e) => e.box!);
  assert.equal(boxes.length, BIOMES.length);
  for (let i = 1; i < boxes.length; i++) assert.ok(boxes[i - 1][2] < boxes[i][0]);
});

test('walls close the ends and ward stone the bottom; every tile is one the game knows', () => {
  for (let r = 0; r < WILDS_ROWS - 2; r++) {
    assert.equal(at(0, r), 'B');
    assert.equal(at(WILDS_COLS - 1, r), 'B');
  }
  for (let c = 0; c < WILDS_COLS; c++) assert.equal(at(c, WILDS_ROWS - 1), 'w');
  const known = new Set([...'.#Bwdruivqb=C^tI']);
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
  // The gate stands a few steps from the Cloakwright's stall, and the way home lands beside it (T-140).
  const col = (re: RegExp) => Number(re.exec(src)?.[1]);
  const stall = col(/kind: 'stall', \.\.\.at\((\d+)\)/);
  const gate = col(/kind: 'door', \.\.\.at\((\d+)\), sprite: 'prop\.gate', to: \{ area: 'wilds'/);
  assert.ok(gate > stall && gate - stall <= 8, `gate ${gate}, stall ${stall}`);
  assert.ok(Math.abs(col(/\beast: px\((\d+)\)/) - gate) <= 2);
  const back = area.entities.find((e) => e.kind === 'door' && e.to?.area === 'kingdom')!;
  assert.equal(back.to!.spawn, 'east', 'the road home lands on the kingdom\'s east spawn');
  for (const e of area.entities) {
    if (e.kind === 'trigger') continue;
    const c = Math.floor(e.x / T);
    if (ruined(c)) continue;
    const r = e.y / T + (e.foe === 'imp' ? FLIER_LIFT : 0);
    assert.ok(Number.isInteger(r), `${e.sprite} at a tile edge`);
    assert.equal(at(c, r), '#', `${e.sprite} stands on ground at ${c},${r}`);
  }
});

test('ore lies in the rock under the grass: copper and iron, and silver only under Frostfell, the Hollow Crown, the Glass Nave and the Last Dark', () => {
  const count = (ch: string, pred: (c: number) => boolean = () => true) => {
    let n = 0;
    for (let r = 0; r < WILDS_ROWS; r++) for (let c = 0; c < WILDS_COLS; c++) if (at(c, r) === ch && pred(c)) n++;
    return n;
  };
  assert.ok(count('u') > 100, `copper ${count('u')}`);
  assert.ok(count('i') > 40, `iron ${count('i')}`);
  assert.ok(count('v') > 10, `silver ${count('v')}`);
  assert.equal(count('v', (c) => !['s', 'h', 'n', 'e'].includes(biomeAt(c).id)), 0);
  assert.ok(count('v', (c) => biomeAt(c).id === 'h') > 5, 'silver under the Hollow Crown');
});

const colOf = (e: { x: number }) => Math.floor(e.x / T);
const foes = area.entities.filter((e) => e.kind === 'foe' && !ruined(colOf(e)));
const isBoss = (id: string | undefined) => (WILDS_BOSSES as readonly string[]).includes(id!);

test('foes walk the Wildlands: known kinds, on level ground, apart, and none by the gate or a border', () => {
  const top = surface();
  assert.ok(foes.length > 100, `${foes.length} foes`);
  for (const e of foes) {
    assert.ok([...WILDS_FOES, ...WILDS_BOSSES].includes(e.foe as never), `known foe ${e.foe}`);
    const c = colOf(e);
    assert.equal(e.x, c * T + T / 2);
    assert.equal(e.y, (top[c] - (e.foe === 'imp' ? FLIER_LIFT : 0)) * T, `${e.foe} at ${c}: feet on the surface`);
    assert.ok(top[c - 1] === top[c] && top[c + 1] === top[c], `${e.foe} at ${c} on level ground`);
    assert.ok(c >= 40, `${e.foe} at ${c} stands back from the gate`);
    for (const b of BIOMES.slice(1)) assert.ok(Math.abs(c - (b.from + 2)) > 8, `${e.foe} at ${c} away from the ${b.name} title`);
    if (!isBoss(e.foe)) assert.ok((biomeAt(c).foes as readonly string[]).includes(e.foe!), `${e.foe} belongs in ${biomeAt(c).name}`);
  }
  const cols = foes.map(colOf).sort((a, b) => a - b);
  for (let i = 1; i < cols.length; i++) assert.ok(cols[i] - cols[i - 1] >= 10, `foes at ${cols[i - 1]} and ${cols[i]} too close`);
});

test('the land grows busier eastward: more foes per thousand columns in the Last Dark than in the Reach', () => {
  const per = (i: number) => {
    const from = BIOMES[i].from;
    const to = BIOMES[i + 1]?.from ?? WILDS_COLS;
    return (foes.filter((e) => !isBoss(e.foe) && colOf(e) >= from && colOf(e) < to).length * 1000) / (to - from);
  };
  const first = per(0);
  const last = per(BIOMES.length - 1);
  assert.ok(last > first * 2, `Reach ${first.toFixed(1)}, Last Dark ${last.toFixed(1)}`);
  for (let i = 0; i < BIOMES.length; i++) assert.ok(per(i) > 0, `foes in ${BIOMES[i].name}`);
});

test('ten rare sites and nine permanent bosses all have room to fight', () => {
  const sites = foes.filter((e) => isBoss(e.foe));
  assert.equal(sites.length, BOSS_SITES.length);
  const where = sites.map((e) => `${biomeAt(colOf(e)).id}:${e.foe}`).sort();
  assert.deepEqual(where, ['a:marrow', 'b:colossus', 'b:colossus', 'c:wyrm', 'c:wyrm', 'd:bride', 'e:god', 'f:hart', 'g:gallows', 'h:moorking', 'h:seraph', 'h:wyrm', 'm:moorking', 'm:moorking', 'n:choir', 's:rime', 't:colossus', 't:maw', 't:moorking']);
  const top = surface();
  for (const s of sites) {
    const c = colOf(s);
    for (let k = -2; k <= 2; k++) assert.equal(top[c + k], top[c], `${s.foe} at ${c} on wide level ground`);
    for (const o of foes) if (o !== s) assert.ok(Math.abs(colOf(o) - c) >= 24, `${o.foe} at ${colOf(o)} too near the ${s.foe} at ${c}`);
  }
});

test('the road ends at a signpost before the east wall', () => {
  const sign = area.entities.find((e) => e.kind === 'sign' && e.name === 'The end of the road');
  assert.ok(sign, 'the last signpost');
  assert.ok(colOf(sign) > WILDS_COLS - 20 && colOf(sign) < WILDS_COLS - 1);
  assert.equal(at(WILDS_COLS - 1, 10), 'B');
  assert.equal(at(5119, 10), '.', 'the old wall is gone');
});

test('painting is quick enough to run when the game starts', () => {
  // One run alone also times whatever else the machine is doing, such as the other test files. So it may try again until
  // one run is inside the limit; painting that is truly too slow never gets one.
  const runs: number[] = [];
  do {
    const t0 = performance.now();
    wilds();
    runs.push(performance.now() - t0);
  } while (runs.at(-1)! >= 250 && runs.length < 40);
  assert.ok(runs.at(-1)! < 250, `${runs.map(Math.round).join(', ')} ms`);
});
