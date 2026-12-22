/**
 * Node tests for one-way platforms (TD-013, T-030): bodies, foes and dropped souls meeting a `Cell.OneWay` platform,
 * through the game's own `AreaGrid`, `moveBody()`, `walk()` and `Loot`, the way `Game` wires them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cell, moveBody, type Body } from '../src/game/engine/physics.ts';
import { Feel } from '../src/game/engine/feel.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { PHYS } from '../src/game/data/player.ts';
import { AreaGrid, type AreaHost } from '../src/game/systems/area.ts';
import { Loot, type LootHost } from '../src/game/systems/pickups.ts';
import type { PlayerCombat } from '../src/game/systems/combat.ts';
import { emptySave } from '../src/game/systems/save.ts';
import { Skeleton } from '../src/game/combat/foes.ts';
import { RoyalSwordsman } from '../src/game/aurelheim/foes.ts';
import type { World } from '../src/game/combat/types.ts';
import type { AreaDef } from '../src/game/world/types.ts';

const T = 16;
const DT = 1 / 60;
/** A one-way platform 4 tiles wide (columns 8–11) over an open floor, with the player far off to the right. */
const PLATFORM_ROW = 8;
const TOP = PLATFORM_ROW * T;
const LEFT = 8 * T;
const RIGHT = 12 * T;
const FLOOR = 13 * T;
const COLS = 60;

function tiles(): string[] {
  const rows: string[] = [];
  for (let r = 0; r < 14; r++) {
    if (r === PLATFORM_ROW) rows.push('.'.repeat(8) + '='.repeat(4) + '.'.repeat(COLS - 12));
    else if (r === 13) rows.push('#'.repeat(COLS));
    else rows.push('.'.repeat(COLS));
  }
  return rows;
}

/** The real AreaGrid built from the tiles above; plain tiles touch none of the host's hooks. */
function makeGrid(): AreaGrid {
  const area: AreaDef = {
    id: 'crypt',
    name: 'One-way test',
    subtitle: '',
    cols: COLS,
    rows: 14,
    tiles: tiles(),
    outdoor: false,
    theme: 'crypt',
    entities: [],
    spawns: { entry: T },
  };
  const unused = (): never => {
    throw new Error('plain tiles should not reach the host');
  };
  const host: AreaHost = {
    sfx: unused,
    stoneBurst: unused,
    emitParticle: unused,
    writeSave: unused,
    unlockOssuary: unused,
    unlockIllusory: unused,
    addCrumble: unused,
    addSpike: unused,
    spikePhase: unused,
    isGateClosed: () => false,
    rng: createRng(30),
  };
  const body: Body = { x: 50 * T, y: FLOOR - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
  const grid = new AreaGrid(body, new Feel(false), emptySave(), T, host);
  grid.build(area);
  return grid;
}

/** The foes' world as `Game` builds it: the grid's map, `solidAt()` and `groundAt()`, and a player far away. */
function makeWorld(grid: AreaGrid): World {
  return {
    time: 0,
    map: grid.map,
    player: { x: 50 * T, y: FLOOR - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true },
    reduced: false,
    playerActive: true,
    rng: createRng(30),
    solidAt: (x, y) => grid.solidAt(x, y),
    groundAt: (x, y) => grid.groundAt(x, y),
    hurtPlayer: () => {},
    shove: () => {},
    burst: () => {},
    shake: () => {},
    stop: () => {},
    sfx: () => {},
    drop: () => {},
    shock: () => {},
  };
}

/** Steps a body under gravity until it comes to rest, for at most 4 s. */
function fall(body: Body, grid: AreaGrid): void {
  for (let i = 0; i < 240; i++) {
    body.vy = Math.min(PHYS.maxFall, body.vy + PHYS.gravity * DT);
    moveBody(body, DT, grid.map);
    if (body.grounded && body.vy === 0) return;
  }
}

test('the grid treats the platform as ground but not as solid', () => {
  const grid = makeGrid();
  assert.equal(grid.map.cell(9, PLATFORM_ROW), Cell.OneWay);
  assert.equal(grid.groundAt(LEFT + 1, TOP + 1), true, 'something to stand on');
  assert.equal(grid.solidAt(LEFT + 1, TOP + 1), false, 'nothing to bump into');
  assert.equal(grid.groundAt(LEFT - 1, TOP + 1), false, 'air beside it');
});

test('moveBody() lands a falling body on a one-way platform, and lets it through from below or from inside', () => {
  const grid = makeGrid();
  const above: Body = { x: LEFT + 20, y: TOP - 22 - 30, w: 10, h: 22, vx: 0, vy: 0, grounded: false };
  fall(above, grid);
  assert.equal(above.y + above.h, TOP, 'falling from above, it stands on the platform');
  assert.equal(above.grounded, true);

  const jumper: Body = { x: LEFT + 20, y: FLOOR - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
  jumper.vy = -Math.sqrt(2 * PHYS.gravity * (FLOOR - TOP + 24));
  let highest = jumper.y + jumper.h;
  for (let i = 0; i < 240 && !(jumper.grounded && jumper.vy === 0 && i > 0); i++) {
    jumper.vy = Math.min(PHYS.maxFall, jumper.vy + PHYS.gravity * DT);
    moveBody(jumper, DT, grid.map);
    highest = Math.min(highest, jumper.y + jumper.h);
  }
  assert.ok(highest < TOP, `jumping from below, its feet rise past the platform's top (${highest} < ${TOP})`);
  assert.equal(jumper.y + jumper.h, TOP, 'and it comes down onto the platform');

  const inside: Body = { x: LEFT + 20, y: TOP + 6 - 22, w: 10, h: 22, vx: 0, vy: 60, grounded: false };
  fall(inside, grid);
  assert.equal(inside.y + inside.h, FLOOR, 'feet already below its top fall through to the floor');
});

test('a body held level (a dash) with its feet inside a plank is not standing on it; one on its top is (BUG-039)', () => {
  const grid = makeGrid();
  // A dash sets vy = 0 every step: the "resting" branch decides whether there is ground.
  const dashing: Body = { x: LEFT + 20, y: TOP + 6 - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: false };
  moveBody(dashing, DT, grid.map);
  assert.equal(dashing.grounded, false, 'feet 6 px into the plank: in the air');
  const standing: Body = { x: LEFT + 20, y: TOP - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
  moveBody(standing, DT, grid.map);
  assert.equal(standing.grounded, true, 'feet on its top: standing');
});

/** Runs a foe for `seconds`, recording the range of its feet. */
function patrol(foe: { x: number; y: number; facing: number; update(dt: number, w: World): void }, w: World, seconds: number) {
  const seen = { minX: foe.x, maxX: foe.x, ys: new Set<number>(), turns: 0 };
  let facing = foe.facing;
  for (let i = 0; i < seconds * 60; i++) {
    foe.update(DT, w);
    seen.minX = Math.min(seen.minX, foe.x);
    seen.maxX = Math.max(seen.maxX, foe.x);
    seen.ys.add(foe.y);
    if (foe.facing !== facing) seen.turns++;
    facing = foe.facing;
  }
  return seen;
}

test('a patrolling skeleton walks a one-way platform edge to edge and never steps off', () => {
  const grid = makeGrid();
  const w = makeWorld(grid);
  const sk = new Skeleton(LEFT + 2 * T, TOP, createRng(30), false);
  assert.equal(sk.state, 'patrol');
  const seen = patrol(sk, w, 30);
  assert.deepEqual([...seen.ys], [TOP], 'its feet stay on the platform');
  assert.equal(sk.state, 'patrol', 'the player far away never wakes it');
  assert.ok(seen.minX > LEFT && seen.maxX < RIGHT, `it stays over the platform (${seen.minX}..${seen.maxX})`);
  assert.ok(seen.minX < LEFT + 12 && seen.maxX > RIGHT - 12, `it walks to both edges (${seen.minX}..${seen.maxX})`);
  assert.ok(seen.turns >= 4, `it turns at the edges (${seen.turns} turns)`);
});

test('a patrolling royal swordsman walks a one-way platform edge to edge and never steps off', () => {
  const grid = makeGrid();
  const w = makeWorld(grid);
  const rs = new RoyalSwordsman(LEFT + 2 * T, TOP, createRng(30));
  const seen = patrol(rs, w, 30);
  assert.deepEqual([...seen.ys], [TOP], 'its feet stay on the platform');
  assert.equal(rs.state, 'patrol');
  assert.ok(seen.minX > LEFT && seen.maxX < RIGHT, `it stays over the platform (${seen.minX}..${seen.maxX})`);
  assert.ok(seen.minX < LEFT + 12 && seen.maxX > RIGHT - 12, `it walks to both edges (${seen.minX}..${seen.maxX})`);
  assert.ok(seen.turns >= 4, `it turns at the edges (${seen.turns} turns)`);
});

test('a skeleton lunging at a player past the edge of a one-way platform stops at the edge', () => {
  const grid = makeGrid();
  const w = makeWorld(grid);
  // The player hangs in the air just past the platform's right edge, level with it: in reach, but off the platform.
  w.player.x = RIGHT + 16 - w.player.w / 2;
  w.player.y = TOP - w.player.h;
  const sk = new Skeleton(LEFT + 2 * T, TOP, createRng(30), false);
  const states = new Set<string>();
  let maxX = sk.x;
  for (let i = 0; i < 5 * 60; i++) {
    sk.update(DT, w);
    states.add(sk.state);
    assert.equal(sk.y, TOP, 'its feet stay on the platform');
    maxX = Math.max(maxX, sk.x);
  }
  assert.ok(states.has('strike'), 'it lunges at the player');
  assert.ok(maxX < RIGHT, `the lunge stops at the edge (${maxX} < ${RIGHT})`);
});

test('souls dropped over a one-way platform bounce and come to rest on it, or on the floor past its edges', () => {
  const grid = makeGrid();
  const player: Body = { x: 50 * T, y: FLOOR - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
  const host: LootHost = {
    sfx: () => {},
    burst: () => {},
    emitParticle: () => {},
    showTitle: () => {},
    unlockRelicsAchievement: () => {},
    groundAt: (x, y) => grid.groundAt(x, y),
    time: 0,
    hasSoulsBlessing: () => false,
    maxHp: 5,
    hasRelic: () => false,
    writeSave: () => {},
    rng: createRng(30),
  };
  const combat = { hp: 5, dying: false, hurtBox: () => ({ ...player }) } as unknown as PlayerCombat;
  const loot = new Loot(player, combat, new Feel(false), emptySave(), T, host);
  loot.drop(LEFT + 2 * T, TOP - 8, 12, 0);
  assert.equal(loot.pickups.length, 12);
  for (let i = 0; i < 4 * 60; i++) loot.updatePickups(DT);
  let onPlatform = 0;
  for (const k of loot.pickups) {
    assert.equal(k.taken, false);
    assert.equal(k.vy, 0, `soul at x ${k.x.toFixed(1)} has come to rest`);
    const over = k.x >= LEFT && k.x < RIGHT;
    assert.equal(k.y, over ? TOP : FLOOR, `soul at x ${k.x.toFixed(1)} rests ${over ? 'on the platform' : 'on the floor'}`);
    if (over) onPlatform++;
  }
  assert.ok(onPlatform >= 6, `most souls land on the platform (${onPlatform} of 12)`);
});
