/**
 * Node tests for the East Road's ruins and delves (T-142): every chest, door and far side is reached with the game's
 * own jump and collisions, no dash, no ability and no damage; pieces are drawn square; rewards and doors match.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { delve, DELVE_IDS, OPEN_DELVES, ROOMS, SECRET_DOORS, wardenFlag, wardensLeft, wardensOf } from '../src/game/data/delves.ts';
import { GARRISON, ORDEAL, ROADSIDE, RUINS, ROAD_PAY, payAt, wavesAt } from '../src/game/data/roadside.ts';
import { PHYS, PLAYER_MOVEMENT } from '../src/game/data/player.ts';
import { Cell, moveBody, type Body, type TileMap } from '../src/game/engine/physics.ts';
import { cellOfTile } from '../src/game/systems/area.ts';
import { buildDelve } from '../src/game/world/delves.ts';
import type { AreaDef } from '../src/game/world/types.ts';
import { RUIN_SITES, surface, wilds } from '../src/game/world/wilds.ts';

const T = 16;
const DT = 1 / 60;
const mapOf = (a: AreaDef): TileMap => ({ cols: a.cols, rows: a.rows, size: T, cell: (c, r) => cellOfTile(a.tiles[r]?.[c] ?? '#', a.theme) });

/** How the stick and the jump are held: direction now, direction after `turn` frames, and whether it starts with a jump. */
const MOVES: readonly (readonly [boolean, number, number, number])[] = [
  [false, -1, -1, 0], [false, 1, 1, 0],
  [true, 0, 0, 0], [true, -1, -1, 0], [true, 1, 1, 0],
  ...[8, 16, 24].flatMap((n) => [[true, 0, 1, n], [true, 0, -1, n], [true, 1, 0, n], [true, -1, 0, n]] as const),
];

/** Every tile the wanderer's feet can come to rest in, from (c, r), within columns lo..hi. */
function walk(a: AreaDef, c: number, r: number, lo = 0, hi = a.cols - 1): Set<number> {
  const map = mapOf(a);
  const seen = new Set<number>();
  const todo: [number, number, number][] = [];
  const add = (cc: number, rr: number, x = cc * T + 3) => {
    const k = rr * a.cols + cc;
    if (cc < lo || cc > hi || seen.has(k)) return;
    seen.add(k);
    todo.push([cc, rr, x]);
  };
  add(c, r);
  while (todo.length) {
    const [c0, r0, x0] = todo.pop()!;
    for (const [jump, first, then, turn] of MOVES) {
      const b: Body = { x: x0, y: (r0 + 1) * T - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
      if (jump) { b.vy = -PHYS.jump; b.grounded = false; }
      for (let i = 0; i < 150; i++) {
        const dir = i < turn ? first : then;
        const want = dir * PHYS.run;
        const rate = PHYS.accel * (b.grounded ? 1 : PHYS.airControl) * DT;
        b.vx += Math.max(-rate, Math.min(rate, want - b.vx));
        const pull = b.vy > 0 ? PLAYER_MOVEMENT.fallGravityMultiplier : Math.abs(b.vy) < PLAYER_MOVEMENT.apexVyThreshold ? PLAYER_MOVEMENT.apexGravityMultiplier : 1;
        b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.gravity * pull * DT);
        moveBody(b, DT, map, 3);
        const cc = Math.floor((b.x + 5) / T);
        const rr = Math.floor((b.y + b.h - 1) / T);
        if (a.tiles[rr]?.[cc] === '^') break;
        if (b.grounded && (jump || (cc !== c0 && Math.abs(b.x - cc * T - 3) < 3))) { add(cc, rr, b.x); break; }
        if (b.grounded && i > 20) break;
      }
    }
  }
  return seen;
}
const stands = (a: AreaDef, seen: Set<number>, e: { x: number; y: number }) => {
  const c = Math.floor(e.x / T);
  const r = e.y / T - 1;
  return [0, -1, 1].some((d) => seen.has(r * a.cols + c + d));
};

test('every piece is drawn square, with a floor row inside or just under it', () => {
  for (const [k, p] of Object.entries(RUINS)) for (const row of p.rows) assert.equal(row.length, p.rows[0].length, `${k}: "${row}"`);
  for (const [k, p] of Object.entries(ROOMS)) {
    p.rows.forEach((row, i) => assert.equal(row.length, p.rows[0].length, `${k} row ${i}`));
    assert.ok(p.in <= p.rows.length && p.out <= p.rows.length, k);
  }
});

const road = wilds();
const top = surface();

test('every ruin stands on level road, and can be crossed and plundered on foot from both sides', () => {
  assert.equal(RUIN_SITES.length, Object.values(ROADSIDE).flat().length);
  assert.ok(RUIN_SITES.length > 50);
  for (const s of RUIN_SITES) {
    const name = `${s.biome} ${s.ruin} at ${s.c0}`;
    for (let c = s.c0 - 2; c <= s.c1 + 2; c++) assert.equal(top[c], top[s.c0], `${name}: level`);
    const row = top[s.c0] - 1;
    const east = walk(road, s.c0 - 2, row, s.c0 - 3, s.c1 + 3);
    assert.ok(east.has(row * road.cols + s.c1 + 2), `${name}: crossed eastward`);
    const west = walk(road, s.c1 + 2, row, s.c0 - 3, s.c1 + 3);
    assert.ok(west.has(row * road.cols + s.c0 - 2), `${name}: crossed westward`);
    for (const e of road.entities)
      if ((e.kind === 'chest' || e.kind === 'door') && e.x > s.c0 * T && e.x < (s.c1 + 1) * T) assert.ok(stands(road, east, e), `${name}: ${e.id} in reach`);
  }
});

for (const id of DELVE_IDS)
  test(`${delve(id).name} is walked from the door to the vault and back, with every chest in reach`, () => {
    const a = buildDelve(id);
    const spawn = (k: string): [number, number] => {
      const c = Math.floor(a.spawns[k] / T);
      let r = a.spawnRows![k];
      const map = mapOf(a);
      while (map.cell(c, r + 1) !== Cell.Solid) r++;
      return [c, r];
    };
    const seen = walk(a, ...spawn('entry'));
    const chests = a.entities.filter((e) => e.kind === 'chest');
    assert.ok(chests.some((e) => e.id === `delve-${id}-vault`));
    for (const e of [...chests, ...a.entities.filter((x) => x.kind === 'door')]) assert.ok(stands(a, seen, e), `${e.id ?? 'door'} at ${Math.floor(e.x / T)},${e.y / T} in reach`);
    const back = walk(a, ...spawn('far'));
    assert.ok(stands(a, back, a.entities.find((e) => e.kind === 'door')!), 'and the way back');
    const wardens = a.entities.filter((e) => e.foe?.endsWith('-warden'));
    assert.deepEqual(wardens.map((e) => e.foe), wardensOf(id));
    for (const e of a.entities) if (e.kind !== 'blade') {
      const below = a.tiles[e.y / T + (e.foe === 'imp' ? 1 : 0)]?.[Math.floor(e.x / T)];
      if (e.kind !== 'torch') assert.ok(below && '#=C'.includes(below), `${e.kind} ${e.foe ?? ''} at ${e.x / T} stands on something`);
    }
    for (const e of a.entities) if (e.to) assert.ok(road.spawns[e.to.spawn] !== undefined, `${e.to.spawn} is on the road`);
    // Nothing waits within reach of either door.
    for (const e of a.entities) if (e.kind === 'foe') for (const s of Object.values(a.spawns)) assert.ok(Math.abs(e.x - s) > 80 || e.foe!.endsWith('-warden'), `${e.foe} at the door`);
  });

test('each delve leads further along the road than it began, and its far door stays shut until the warden falls', () => {
  for (const id of OPEN_DELVES) {
    assert.ok(road.spawns[`exit.${id}`] - road.spawns[`mouth.${id}`] > 300 * T, id);
    assert.equal(wardensLeft(id, {}), 1);
    assert.equal(wardensLeft(id, { [wardenFlag(id, 0)]: true }), 0);
  }
  assert.equal(wardensLeft('cradle', { [wardenFlag('cradle', 0)]: true }), 2);
  assert.deepEqual(SECRET_DOORS.map((s) => s.to), DELVE_IDS.filter((id) => delve(id).secret));
  for (const s of SECRET_DOORS) {
    const door = road.entities.find((e) => e.id === `secret.${s.to}`)!;
    assert.ok(door, s.to);
    // It is found, not signposted: not on the compass.
    assert.ok(!road.landmarks!.some((l) => Math.abs(l.x - door.x) < 8));
  }
});

test('the road pays more the further out, and every chest has a name of its own', () => {
  const chests = [...road.entities, ...DELVE_IDS.flatMap((id) => buildDelve(id).entities)].filter((e) => e.kind === 'chest');
  assert.equal(new Set(chests.map((e) => e.id)).size, chests.length);
  for (const e of chests) assert.ok(e.souls! > 0);
  assert.ok(payAt(ROAD_PAY.chest, 12) > 2 * payAt(ROAD_PAY.chest, 0));
  const vaults = OPEN_DELVES.map((id) => delve(id).reward);
  assert.deepEqual(vaults, [...vaults].sort((a, b) => a - b));
});

test('there is a cursed stone in all lands but Frostfell, and its waves grow eastward', () => {
  const stones = road.entities.filter((e) => e.id?.startsWith('ordeal-'));
  assert.equal(stones.length, 12);
  const weight = (land: number) => wavesAt(land).join('').split('').reduce((n, ch) => n + (ch === 'F' ? 2 : 1), 0);
  for (let i = 1; i < 13; i++) assert.ok(weight(i) >= weight(i - 1));
  assert.ok(ORDEAL.leave > ORDEAL.spread);
  assert.deepEqual(Object.keys(GARRISON), Object.keys(ROADSIDE));
});
