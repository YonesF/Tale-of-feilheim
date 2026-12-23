/**
 * Node tests (T-150) for how the bosses come for you: each runs at whoever it fights, faster than they can walk away,
 * pulls up at arm's length, harms nobody by running, owes its rest first, and on the road keeps off ledges and near home.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DREAD_FOES } from '../src/game/combat/dreads.ts';
import { Guardian } from '../src/game/combat/foes.ts';
import { HORROR_FOES } from '../src/game/combat/horrors.ts';
import { FoeRegistry, type FoeSpawnContext } from '../src/game/combat/registry.ts';
import { ROAD_FOES } from '../src/game/combat/road.ts';
import { chases, gaitOf, runFrame } from '../src/game/combat/sprint.ts';
import type { World } from '../src/game/combat/types.ts';
import { VERMIN_SHEET } from '../src/game/data/vermin.ts';
import { VERMIN_FOES } from '../src/game/combat/vermin.ts';
import { WRETCH_FOES } from '../src/game/combat/wretches.ts';
import { FLIGHT, GAITS, HUNT, type Runner } from '../src/game/data/gaits.ts';
import { PHYS, PLAYER_BODY } from '../src/game/data/player.ts';
import { COLOSSUS, MOORKING } from '../src/game/data/road.ts';
import { GUARDIAN } from '../src/game/data/feilheim.ts';
import { ALDRIC } from '../src/game/data/aurelheim.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { Cell, type TileMap } from '../src/game/engine/physics.ts';
import { RUN_FRAMES, gait, joint, widowStep } from '../src/game/world/gait.ts';

const T = 16;
const DT = 1 / 60;
const FLOOR = 18 * T;
const registry = new FoeRegistry([...ROAD_FOES, ...DREAD_FOES, ...HORROR_FOES, ...WRETCH_FOES, ...VERMIN_FOES]);

/** A pit from wall to wall; `edge`: there is no floor right of it (px). */
function pit(px: number, edge = Infinity) {
  const solid = (x: number, y: number) => x < 4 * T || x >= 60 * T || (y >= FLOOR && x < edge);
  const map = { cols: 64, rows: 20, size: T, cell: (c: number, r: number) => (solid(c * T + 8, r * T + 8) ? Cell.Solid : Cell.Air) } as unknown as TileMap;
  const w = {
    time: 0, map, reduced: false, playerActive: true, rng: createRng(5),
    player: { x: px - 5, y: FLOOR - PLAYER_BODY.height, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: true },
    solidAt: solid, groundAt: solid,
    hurtPlayer() {}, shove() {}, burst() {}, shake() {}, stop() {}, sfx() {}, drop() {}, shock() {},
  };
  return w as unknown as World;
}
const ctx = (): FoeSpawnContext => ({ tileSize: T, flags: {}, rng: createRng(2), certain: true });

const RUNNERS = [...(Object.keys(GAITS) as Runner[]), 'moorking', 'colossus'];
for (const kind of RUNNERS)
  test(`${kind} runs at you, harms nobody on the way, and pulls up`, () => {
    const w = pit(420);
    const f = registry.spawn(kind, 800, FLOOR, ctx())!;
    if ('loose' in f) f.loose = true;
    (f as unknown as { wake?(w: World): void }).wake?.(w);
    const glides = (gaitOf(kind)?.row ?? 0) < 0;
    let best = 0;
    let near = Infinity;
    for (let i = 0; i < 60 * 14; i++) {
      const from = f.x;
      const was = f.state;
      f.update(DT, w);
      f.arts?.step(DT, w.player.x + 5, w.player.y + 11);
      const running = ['hunt', 'stalk', 'drift'].includes(was) && f.state === was;
      if (running) {
        best = Math.max(best, Math.abs(f.x - from) / DT);
        assert.equal(f.attackBox(), null, 'the run is not a blow');
      }
      near = Math.min(near, Math.abs(f.x - w.player.x - 5));
      // The wanderer gets well away after every volley.
      if (was !== f.state && ['recover', 'rest'].includes(f.state)) w.player.x = f.x < 512 ? f.x + 240 : f.x - 240;
    }
    if (!glides) assert.ok(best > PHYS.run * 1.1, `${kind} at ${best.toFixed(0)} px/s cannot catch a wanderer`);
    else assert.ok(best > 50, `${kind} at ${best.toFixed(0)} px/s hardly moves`);
    assert.ok(near < 170, `${kind} came no nearer than ${near.toFixed(0)}`);
  });

test('the Guardian and King Aldric run too, and the king still walks to the fallen', () => {
  for (const s of [GUARDIAN.walk.speedP1, ALDRIC.walk.speedP1, COLOSSUS.move.walk, MOORKING.move.drift]) assert.ok(s > PHYS.run);
  assert.ok(ALDRIC.walk.approachSpeed < 50);
  const w = pit(300);
  const g = new Guardian(700, FLOOR, createRng(1));
  g.state = 'idle';
  const from = g.x;
  for (let i = 0; i < 20; i++) g.update(DT, w);
  assert.ok(from - g.x > 25, 'he does not stand between two blows');
});

test('the opening after a volley is kept: spent and still first, and no volley sooner than its rest', () => {
  for (const [kind, rest] of [['hart', 1.22], ['gallows', 1.04]] as const) {
    const w = pit(720);
    const f = registry.spawn(kind, 800, FLOOR, ctx())!;
    (f as unknown as { wake(w: World): void }).wake(w);
    const until = (s: string) => { for (let i = 0; i < 900 && f.state !== s; i++) f.update(DT, w); assert.equal(f.state, s); };
    until('recover');
    const at = f.x;
    let t = 0;
    for (; f.state !== 'tell' && t < 5; t += DT) {
      f.update(DT, w);
      if (t < rest * 0.85 * HUNT.spent - DT * 2) assert.equal(f.x, at);
    }
    assert.ok(t >= rest * 0.85 - DT * 3, `${kind} struck again after ${t.toFixed(2)} s`);
  }
});

test('the cricket and the spider leap, then run in and use their volleys, and so on', () => {
  for (const kind of ['cricket', 'spider']) {
    const w = pit(420);
    const f = registry.spawn(kind, 700, FLOOR, ctx())!;
    (f as unknown as { wake(w: World): void }).wake(w);
    const seen: string[] = [];
    for (let i = 0; i < 60 * 30; i++) {
      const was = f.state;
      f.update(DT, w);
      f.arts!.step(DT, w.player.x + 5, w.player.y + 11);
      if (f.state !== was) seen.push(f.state);
    }
    assert.ok(seen.filter((s) => s === 'go').length >= 3 && seen.filter((s) => s === 'tell').length >= 3 && seen.includes('hunt'), `${kind}: ${seen.join(' ')}`);
  }
});

test('on the road none of them runs off a ledge or far from where it waits', () => {
  for (const kind of ['hart', 'maw', 'gallows', 'marrow']) {
    const w = pit(690, 660);
    const f = registry.spawn(kind, 600, FLOOR, ctx())!;
    (f as unknown as { wake(w: World): void }).wake(w);
    for (let i = 0; i < 600; i++) {
      f.update(DT, w);
      assert.ok(f.x < 660 && f.y === FLOOR, `${kind} at ${f.x}, ${f.y}`);
    }
    const far = pit(740);
    const g = registry.spawn(kind, 500, FLOOR, ctx())!;
    (g as unknown as { wake(w: World): void }).wake(far);
    for (let i = 0; i < 900; i++) {
      far.player.x = Math.min(900, g.x + 190);
      g.update(DT, far);
      assert.ok(Math.abs(g.x - 500) <= 156, `${kind} strayed to ${g.x}`);
    }
  }
});

test('a stride: the foot goes back with the ground, comes forward lifted, and the knee keeps the bones whole', () => {
  for (let i = 0; i < 40; i++) {
    const [x, y] = gait(i / 40, 20, 10, 0.4);
    assert.ok(Math.abs(x) <= 20.001 && y <= 0 && y >= -10.001);
    if (i / 40 < 0.4) assert.equal(y, 0);
    const [kx, ky] = joint(0, -30, x, y, 20, 20, 1);
    assert.ok(Math.abs(Math.hypot(kx, ky + 30) - 20) < 0.01);
  }
  const g = GAITS.hart;
  assert.deepEqual([...new Set(Array.from({ length: 92 }, (_, i) => runFrame(g, i)))], [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.ok(chases(g, g.stop + 5, true) && !chases(g, g.stop + 5, false) && !chases(g, g.stop - 1, true));
});

test('every running sheet holds eight pictures a row, and a row for everyone in it', () => {
  for (const [file, w, h, kinds, wings] of [
    ['dreads-run', 168, 136, ['hart', 'maw'], ['rime', 'seraph']],
    ['horrors-run', 208, 184, ['gallows', 'marrow'], []],
    ['vermin-run', 224, 172, ['cricket', 'spider'], ['cricket', 'fly']],
    ['wretches-run', 144, 124, ['ghoul-warden', 'flayer-warden', 'stalker-warden'], []],
  ] as const) {
    const png = readFileSync(new URL(`../src/game/world/${file}.png`, import.meta.url));
    const extra = file === 'vermin-run' ? VERMIN_SHEET.stride.length - 1 : 0;
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [w * RUN_FRAMES, h * (kinds.length + wings.length + extra)], file);
    wings.forEach((k,i) => assert.equal(FLIGHT[k].row, kinds.length + i, k));
    kinds.forEach((k, i) => assert.equal(GAITS[k].row, i, k));
  }
});

test('the Widow always has support and planted claws hold still as the body advances', () => {
  const cycle = GAITS.spider.cycle;
  assert.deepEqual(VERMIN_SHEET.stride, [GAITS.spider.row, FLIGHT.fly.row + 1, FLIGHT.fly.row + 2]);
  for (let frame = 0; frame < 240; frame++) {
    let feet = 0;
    for (const near of [true, false]) for (let i = 0; i < 4; i++) {
      const [x, y] = widowStep(frame / 240, i, near, cycle);
      const [next, lift] = widowStep((frame + 1) / 240, i, near, cycle);
      if (y === 0) feet++;
      if (y === 0 && lift === 0) assert.ok(Math.abs(next - x + cycle / 240) < 1e-8);
      assert.ok(y <= 0);
    }
    assert.ok(feet >= 4);
  }
});
