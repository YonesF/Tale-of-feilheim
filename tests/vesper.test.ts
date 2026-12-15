import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unlocked, vesper } from '../src/game/world/vesper.ts';
import { PHYS } from '../src/game/data/player.ts';
import { FEN } from '../src/game/data/vesper.ts';
import { Singer } from '../src/game/combat/vesper.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { emptySave, parseSave } from '../src/game/systems/save.ts';
import { grant } from '../src/game/systems/growth.ts';
import { Cell } from '../src/game/engine/physics.ts';
import { cellOfTile } from '../src/game/systems/area.ts';
import type { World } from '../src/game/combat/types.ts';

import { overlap } from '../src/game/combat/types.ts';

function fixture(kind: keyof typeof FEN.hp = 'maera') {
  let drops = 0;
  const f = new Singer(kind, 1640, 192, createRng(1));
  const player = { x: 1610, y: 170, w: 10, h: 22 };
  const w = {
    player,
    playerActive: true,
    solidAt: () => false,
    drop: () => drops++,
    burst() {},
    shake() {},
    sfx() {},
  } as unknown as World;
  const step = (n: number) => {
    for (let i = 0; i < n; i++) f.update(1 / 60, w);
  };
  return { f, w, step, player, drops: () => drops };
}

test('Vesperfen, Stjernheim and Aurelheim require sequential victories even on old completed saves', () => {
  const s = emptySave();
  const flags = s.progress.flags;
  assert.ok(!unlocked('vesper', flags));
  assert.ok(!unlocked('aurelheim', { maera: true }));
  flags.guardian = flags.aurelheimCompleted = true;
  assert.ok(unlocked('vesper', flags));
  assert.ok(!unlocked('aurelheim', flags));
  flags.maera = true;
  assert.equal(grant(s, { kind: 'boss', boss: 'maera' }).gained, 160);
  const loaded = parseSave(JSON.stringify(s)).save;
  assert.ok(unlocked('stjernheim', loaded.progress.flags));
  assert.ok(!unlocked('aurelheim', loaded.progress.flags), 'Aurelheim waits for Sorenna, on old saves too');
  assert.ok(unlocked('aurelheim', { ...loaded.progress.flags, sorenna: true }));
  assert.equal(grant(loaded, { kind: 'boss', boss: 'maera' }).gained, 0);
  assert.deepEqual(loaded.character.tree.bonusPoints, ['maera']);
});

test('Vesperfen collision grid, checkpoint floors, side passage and full-height seals', () => {
  const a = vesper();
  for (const row of a.tiles) assert.equal(row.length, a.cols);
  for (const x of Object.values(a.spawns)) assert.equal(a.tiles[12][Math.floor(x / 16)], '#');
  for (const c of a.arena!.gates)
    for (let y = 0; y < 12; y++) {
      const ch = a.tiles[y][c];
      assert.equal(cellOfTile(ch, a.theme, { gateClosed: true }), Cell.Solid);
      assert.equal(cellOfTile(ch, a.theme), Cell.Air);
    }
  for (let x = 44; x <= 52; x++)
    for (let y = 10; y <= 11; y++) assert.notEqual(cellOfTile(a.tiles[y][x], a.theme), Cell.Solid);
  for (const x of Object.values(a.spawns))
    for (const e of a.entities) {
      if (e.kind === 'foe' && e.foe !== 'maera') assert.ok(Math.abs(x - e.x) > FEN.notice);
    }
  assert.ok(FEN.portal < FEN.exit);
  assert.ok(!a.entities.some((e) => e.kind === 'portal' || e.to?.area === 'aurelheim'));
});

function advance(f: Singer, w: World, state: string) {
  if (f.state === 'sealed') f.wake();
  for (let i = 0; i < 250 && f.state !== state; i++) f.update(1 / 60, w);
  assert.equal(f.state, state);
}

test('Bellfall locks its path, falls through space and rewards baiting Maera beneath it', () => {
  for (const bait of [true, false]) {
    const { f, w, player, step } = fixture();
    f.pattern = 1;
    if (bait) player.x = f.x - 5;
    advance(f, w, 'warn');
    assert.equal(f.move, 'bellfall');
    const aim = f.target;
    player.x += 60;
    assert.equal(f.attackBox(), null);
    advance(f, w, 'strike');
    const box = f.attackBox()!;
    assert.equal(box.x + box.w / 2, aim);
    assert.ok(box.y + box.h < player.y);
    step(15);
    assert.ok(overlap(f.attackBox()!, { ...player, x: aim - 5 }));
    assert.equal(f.attackBox(player), null);
    advance(f, w, 'rest');
    assert.equal(f.recovery, bait ? FEN.bellfall.stagger : FEN.recover);
    assert.equal(f.attackBox(), null);
  }
});

test('Choir answers in the original gaps, ward expires on recovery and never blocks the first hit', () => {
  const { f, w, player } = fixture();
  f.second = true;
  advance(f, w, 'warn');
  assert.ok(f.hit(1, 1, w));
  assert.equal(f.hit(1, 1, w), false);
  advance(f, w, 'strike');
  const start = player.x;
  assert.ok(f.attackBox(player));
  player.x += FEN.step / 2;
  assert.equal(f.attackBox(player), null);
  advance(f, w, 'warn');
  assert.equal(f.move, 'answer');
  assert.equal(f.attackBox(), null);
  advance(f, w, 'strike');
  assert.ok(f.warded);
  assert.ok(f.attackBox(player));
  assert.equal(f.attackBox({ ...player, x: start }), null);
  advance(f, w, 'rest');
  assert.ok(!f.warded && f.hit(1, 1, w));
});

test('Tides converge once, can be jumped and clear immediately on the dirge', () => {
  const { f, w, player, step } = fixture();
  f.pattern = 3;
  advance(f, w, 'warn');
  assert.equal(f.move, 'tide');
  assert.equal(f.attackBox(), null);
  advance(f, w, 'strike');
  assert.equal(f.attackBox(player), null);
  step(33);
  assert.ok(overlap(f.attackBox(player)!, player));
  assert.ok(!overlap(f.attackBox(player)!, { ...player, y: player.y - 24 }));
  const before = f.x;
  assert.ok(f.hit(14, 1, w));
  assert.equal(f.attackBox(), null);
  advance(f, w, 'warn');
  assert.ok(Math.abs(Math.abs(before - f.x) - FEN.retreat) < 0.001);
  assert.equal(f.move, 'choir');
});

test('Both phrases leave punish windows, including at range, without three repeated moves', () => {
  for (const second of [true, false])
    for (const far of [true, false]) {
      const { f, w, player } = fixture();
      f.second = second;
      const moves: string[] = [];
      for (let n = 0; n < 12; n++) {
        player.x = f.x + (far ? 120 : 15);
        advance(f, w, 'warn');
        moves.push(f.move);
        assert.equal(f.attackBox(), null);
        advance(f, w, 'strike');
        advance(f, w, 'rest');
        assert.ok(f.hurtbox() && !f.attackBox());
        assert.ok(f.recovery >= FEN.fast);
        if (n >= 2) assert.ok(new Set(moves.slice(-3)).size > 1);
      }
    }
});

test('Maera is sealed until entry, a jumped toll extends recovery, choir has safe gaps', () => {
  const { f, w, step, player } = fixture();
  step(200);
  assert.equal(f.hit(99, 1, w), false);
  f.wake();
  step(110);
  assert.equal(f.move, 'toll');
  assert.equal(f.attackBox(), null);
  step(40);
  assert.equal(f.attackBox()?.h, FEN.wave);
  player.y -= 30;
  step(102);
  assert.ok(f.echoed);
  assert.equal(f.state, 'rest');
  assert.ok(f.hit(99, 1, w));
  assert.equal(f.hp, 14);
  assert.equal(f.attackBox(), null);
  assert.equal(f.hit(99, 1, w), false);
  step(90);
  assert.equal(f.move, 'choir');
  const aim = f.target;
  player.x += 35;
  step(30);
  assert.equal(f.attackBox(player), null);
  player.x = aim + FEN.step;
  assert.ok(f.attackBox(player));
  assert.ok(f.hit(14, 1, w));
  assert.equal(f.attackBox(), null);
  assert.equal(f.hit(1, 1, w), false);
  step(60);
  assert.ok(f.gone);
});

test('The reed vent cannot be farmed, and singers lock their aim before striking', () => {
  for (const kind of ['vent', 'cantor', 'skiff'] as const) {
    const { f, w, step, player, drops } = fixture(kind);
    player.x = f.x - 5;
    step(40);
    assert.equal(f.state, 'warn');
    assert.equal(f.attackBox(), null);
    const aim = f.target;
    player.x += 50;
    step(10);
    assert.equal(f.target, aim);
    assert.ok(f.attackBox());
    if (kind === 'skiff') assert.ok(f.x > 1640);
    f.hit(20, 1, w);
    f.hit(20, 1, w);
    assert.equal(drops(), kind === 'vent' ? 0 : 1);
  }
});

test('Reeds wait until a runner is close enough to cross the eruption', () => {
  const { f, w, player, step } = fixture('vent');
  player.x = f.x - FEN.ventNotice - player.w / 2 - 1;
  step(60);
  assert.equal(f.state, 'seek');
  player.x += 1;
  step(1);
  assert.equal(f.state, 'warn');
  advance(f, w, 'strike');
  assert.ok(overlap(f.attackBox()!, { ...player, x: player.x + PHYS.run * f.warning }));
});

test('Maera wards short casts after one hit and allows repeated counters during recovery', () => {
  for (const move of ['toll', 'rush', 'pillar'] as const) {
    const { f, w } = fixture();
    f.pattern = FEN.firstPhrase.indexOf(move);
    advance(f, w, 'warn');
    assert.equal(f.move, move);
    assert.ok(f.hit(1, 1, w));
    advance(f, w, 'strike');
    assert.equal(f.hit(1, 1, w), false);
    advance(f, w, 'rest');
    assert.ok(f.hit(1, 1, w));
    assert.ok(f.hit(1, 1, w));
  }
});

test('Skiff Bearer closes before the two-sided sweep and stays put through recovery', () => {
  const { f, w, player, step } = fixture('skiff');
  f.pattern = 1;
  player.x = f.x - FEN.reach;
  step(5);
  assert.equal(f.state, 'seek');
  advance(f, w, 'warn');
  const start = f.x;
  assert.equal(f.move, 'sweep');
  assert.equal(f.attackBox(player), null);
  advance(f, w, 'strike');
  for (const d of [-1, 1]) {
    const near = { ...player, x: f.x + d * 22 };
    assert.ok(overlap(f.attackBox(near)!, near));
    assert.ok(!overlap(f.attackBox(near)!, { ...near, y: near.y - 26 }));
  }
  advance(f, w, 'rest');
  assert.equal(f.x, start);
  assert.equal(f.attackBox(), null);
});

test('Cantor fires down the locked lane, stops before masonry, then changes attacks', () => {
  const { f, w, player, step } = fixture('cantor');
  player.x = f.x + 70;
  w.solidAt = (x, y) => x >= f.x + 52 && y > f.y - 24;
  advance(f, w, 'warn');
  assert.equal(f.move, 'orb');
  assert.ok(f.paths[0] > 0 && f.paths[0] < 52);
  player.x = f.x - 30;
  advance(f, w, 'strike');
  while (f.state === 'strike') {
    const b = f.attackBox()!;
    assert.ok(b.x + b.w < f.x + 52 && b.x + b.w / 2 >= f.x);
    step(1);
  }
  advance(f, w, 'warn');
  assert.equal(f.move, 'pillar');
});

test('Maera sends low lights outward and recalls them above a grounded player', () => {
  const { f, w, player, step } = fixture();
  f.second = true;
  f.pattern = 1;
  advance(f, w, 'warn');
  assert.equal(f.move, 'lanterns');
  assert.equal(f.attackBox(), null);
  assert.deepEqual(f.paths, [-126, 126]);
  advance(f, w, 'strike');
  step(20);
  const out = f.zones();
  for (const b of out) {
    const standing = { ...player, x: b.x + 2 };
    assert.ok(overlap(f.attackBox(standing)!, standing));
    assert.ok(!overlap(b, { ...standing, y: standing.y - 30 }));
  }
  advance(f, w, 'warn');
  assert.equal(f.move, 'return');
  assert.equal(f.attackBox(), null);
  advance(f, w, 'strike');
  step(20);
  for (const b of f.zones()) {
    const standing = { ...player, x: b.x + 2 };
    assert.ok(!overlap(b, standing));
    assert.ok(overlap(b, { ...standing, y: standing.y - 30 }));
  }
  assert.ok(f.hit(99, 1, w));
  assert.equal(f.attackBox(), null);
});
