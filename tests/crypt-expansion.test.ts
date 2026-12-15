/**
 * Comprehensive tests for the Realm I Hollow Crypt expansion:
 *   - 288-column layout integrity, shrine safety, pendulum clearance & traversal bounds
 *   - Ashen Acolyte, Crypt Wraith, Oathbound Sentinel combat state machines (R-C1, R-C2, R-C8)
 *   - Upgraded Forgotten Guardian 6-move PixelFX kit, Phase II escalations, safe pillar gaps & hazard cleanup
 *   - Baked PixelFX (`crypt-fx.png`) and sprite sheet (`crypt-foes.png`) asset integrity
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodePNG } from '../scripts/lib/png-decode.ts';
import { crypt, CRYPT_PORTAL_COL, CRYPT_REGIONS } from '../src/game/world/crypt.ts';
import { CRYPT_FX, CRYPT_FX_ROWS, type CryptFxId } from '../src/game/data/crypt-fx.ts';
import { ASHEN_ACOLYTE, CROW, CRYPT_WRAITH, GUARDIAN, OATHBOUND, SKELETON } from '../src/game/data/feilheim.ts';
import { PHYS } from '../src/game/data/player.ts';
import { AshenAcolyte, CryptWraith, OathboundSentinel } from '../src/game/combat/crypt-foes.ts';
import { Guardian } from '../src/game/combat/foes.ts';
import { overlap, type Light, type World } from '../src/game/combat/types.ts';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { cellOfTile } from '../src/game/systems/area.ts';

const T = 16;
const DT = 1 / 60;
const area = crypt();

function buildMap(closedGates: ReadonlySet<number> = new Set()): TileMap {
  return {
    cols: area.cols,
    rows: area.rows,
    size: T,
    cell: (c, r) => {
      if (c < 0 || c >= area.cols) return Cell.Solid;
      if (r < 0) return Cell.Air;
      if (r >= area.rows) return Cell.Solid;
      const ch = area.tiles[r]![c]!;
      return cellOfTile(ch, 'crypt', { gateClosed: closedGates.has(c) });
    },
  };
}

function makeRoomWorld(
  playerX: number,
  playerY = 12 * T - 22,
  opts?: { leftWall?: number; rightWall?: number; pit?: readonly [number, number]; seed?: number },
): {
  w: World;
  player: Body;
  shocks: Array<{ x: number; y: number; dir: number }>;
  sfx: string[];
  shoves: number[];
  drops: Array<{ souls: number; flask: number }>;
} {
  const leftCol = opts?.leftWall ?? 0;
  const rightCol = opts?.rightWall ?? 32;
  const cols = rightCol + 2;
  const rows = 15;
  const map: TileMap = {
    cols,
    rows,
    size: T,
    cell: (c, r) => {
      if (c <= leftCol || c >= rightCol) return Cell.Solid;
      if (r <= 1) return Cell.Solid;
      if (r >= 12) {
        if (opts?.pit && c >= opts.pit[0] && c <= opts.pit[1]) return Cell.Air;
        return Cell.Solid;
      }
      return Cell.Air;
    },
  };
  const player: Body = { x: playerX - 5, y: playerY, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
  const shocks: Array<{ x: number; y: number; dir: number }> = [];
  const sfx: string[] = [];
  const shoves: number[] = [];
  const drops: Array<{ souls: number; flask: number }> = [];
  const w: World = {
    time: 0,
    map,
    player,
    reduced: false,
    playerActive: true,
    rng: createRng(opts?.seed ?? 20261215),
    solidAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) === Cell.Solid,
    groundAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) !== Cell.Air,
    hurtPlayer: () => {},
    shove: (_fromX, force) => void shoves.push(force),
    burst: () => {},
    shake: () => {},
    stop: () => {},
    sfx: (name) => void sfx.push(name),
    drop: (_x, _y, souls, flask) => void drops.push({ souls, flask }),
    shock: (x, y, dir) => void shocks.push({ x, y, dir }),
  };
  return { w, player, shocks, sfx, shoves, drops };
}

// ── 1. Expanded Hollow Crypt Layout Integrity ───────────────────────────────

test('expanded Hollow Crypt has 288 cols, 10 regions, 4 safe shrines, and valid entity placements', () => {
  assert.equal(area.cols, 288);
  assert.equal(area.rows, 15);
  assert.equal(CRYPT_REGIONS.length, 10);
  const arena = area.arena!;
  assert.deepEqual(arena.gates, [239, 271]);
  assert.equal(arena.gates[1] - arena.gates[0] - 1, 31, 'expanded chamber has 31 interior tiles');
  assert.ok(CRYPT_PORTAL_COL > arena.gates[0] && CRYPT_PORTAL_COL < arena.gates[1], 'portal sits inside chamber');

  const map = buildMap();
  const wakeRanges: Record<string, number> = {
    skeleton: SKELETON.detection.wakeRangeX,
    crow: CROW.detection.rangeX,
    'ashen-acolyte': ASHEN_ACOLYTE.detection.wakeRangeX,
    'crypt-wraith': CRYPT_WRAITH.detection.wakeRangeX,
    oathbound: OATHBOUND.detection.wakeRangeX,
    guardian: 0, // wakes only via arena trigger
  };

  const shrines = area.entities.filter((e) => e.kind === 'shrine');
  assert.deepEqual(
    shrines.map((s) => s.id),
    ['shrine1', 'cloister', 'vigil', 'shrine2'],
  );

  for (const s of shrines) {
    const col = Math.floor(s.x / T);
    const row = Math.floor(s.y / T);
    assert.equal(row, 12, `shrine ${s.id} stands on floor row 12`);
    assert.equal(map.cell(col, row), Cell.Solid, `shrine ${s.id} has solid stone beneath`);
    assert.equal(map.cell(col, row - 1), Cell.Air, `shrine ${s.id} has open air above`);
    for (const f of area.entities) {
      if (f.kind !== 'foe' || !f.foe) continue;
      const wake = wakeRanges[f.foe] ?? 185;
      if (wake > 0) {
        assert.ok(
          Math.abs(f.x - s.x) > wake,
          `foe ${f.foe} at x=${f.x} would wake at shrine ${s.id} (x=${s.x}, dist=${Math.abs(f.x - s.x)}, wake=${wake})`,
        );
      }
    }
  }

  // Every chest, tablet, door, and grounded foe stands on support with clear head space
  for (const e of area.entities) {
    if (!['chest', 'tablet', 'door', 'foe'].includes(e.kind)) continue;
    const col = Math.floor(e.x / T);
    const row = Math.floor(e.y / T);
    assert.notEqual(map.cell(col, row), Cell.Air, `${e.kind} (${e.id ?? e.foe ?? e.name}) at col ${col} row ${row} must have support`);
    assert.notEqual(map.cell(col, row - 1), Cell.Solid, `${e.kind} (${e.id ?? e.foe ?? e.name}) at col ${col} row ${row} must not sit inside solid stone`);
  }

  // Charnel chest on high rafters (col 170 row 6) must be clear of every pendulum's swing arc
  const charnel = area.entities.find((e) => e.kind === 'chest' && e.id === 'charnel')!;
  assert.ok(charnel, 'charnel keepsake chest exists');
  for (const blade of area.entities.filter((e) => e.kind === 'blade')) {
    const maxSwingX = (blade.len ?? 90) * Math.sin(blade.amp ?? 0.85);
    const chestMinY = charnel.y - 22;
    const bladeLowestY = blade.y + (blade.len ?? 90);
    const clearsX = Math.abs(blade.x - charnel.x) > maxSwingX + 12;
    const clearsY = bladeLowestY < chestMinY;
    assert.ok(clearsX || clearsY || Math.abs(blade.x - charnel.x) > 48, `pendulum at x=${blade.x} is too close to charnel chest at x=${charnel.x}`);
  }
});

// ── 2. New Crypt Bestiary Behaviour ─────────────────────────────────────────

test('Ashen Acolyte fires wall-stopped Cinder Bolts, locks Ember Pillar aim (R-C1), and clears orb on death (R-C8)', () => {
  const { w, player } = makeRoomWorld(220, 12 * T - 22, { leftWall: 0, rightWall: 28 });
  const a = new AshenAcolyte(340, 12 * T, w.rng);

  // Step until boltWarn -> boltStrike spawns an orb
  let sawBoltWarn = false;
  let sawOrb = false;
  for (let i = 0; i < 180; i++) {
    a.update(DT, w);
    if (a.state === 'boltWarn') sawBoltWarn = true;
    if (a.orb) {
      sawOrb = true;
      break;
    }
  }
  assert.ok(sawBoltWarn, 'Acolyte entered boltWarn before firing');
  assert.ok(sawOrb && a.orb, 'Acolyte spawned Cinder Orb');
  assert.ok(a.attackBox() !== null, 'live Cinder Orb exposes attackBox');

  // Step until orb despawns by range cap or wall, then Acolyte shifts to Ember Pillar
  let sawPillarWarn = false;
  let lockedX = 0;
  let sawPillarStrike = false;
  for (let i = 0; i < 360; i++) {
    a.update(DT, w);
    if (a.state === 'pillarWarn') {
      if (!sawPillarWarn) {
        sawPillarWarn = true;
        lockedX = a.pillarX;
        // Move player away mid-warn: aim MUST stay locked (R-C1)!
        player.x = 120;
      } else {
        assert.equal(a.pillarX, lockedX, 'Ember Pillar aim stays locked during warning');
      }
    }
    if (a.state === 'pillarStrike') {
      sawPillarStrike = true;
      const box = a.attackBox();
      assert.ok(box && Math.abs(box.x + box.w / 2 - lockedX) < 1, 'pillar strike hits exact locked X');
      break;
    }
  }
  assert.ok(sawPillarWarn && sawPillarStrike, 'Acolyte executed full Ember Pillar cycle');

  // Kill while an orb is live -> orb must clear immediately (R-C8)
  a.orb = { x: 250, y: 12 * T - 16, startX: 300, dir: -1, t: 0.1 };
  a.hit(99, 1, w);
  assert.equal(a.dead, true);
  assert.equal(a.orb, null, 'live Cinder Orb cleared on death');
});

test('Crypt Wraith Phantom Step blinks only onto safe stone and always warns before Soul Reap (R-C1)', () => {
  // Pit at cols 12..16 right behind the player (player standing at col 17.5 -> x=280, wraith at col 24 -> x=384)
  const { w } = makeRoomWorld(280, 12 * T - 22, { leftWall: 0, rightWall: 30, pit: [12, 16] });
  const wr = new CryptWraith(384, 12 * T, w.rng);

  let sawFade = false;
  let sawAppear = false;
  let sawReapWarn = false;
  let sawReapStrike = false;
  for (let i = 0; i < 300; i++) {
    wr.update(DT, w);
    if (wr.state === 'blinkFade') {
      sawFade = true;
      // Blink target must NOT be over the pit (cols 12..16 = x 192..272)!
      const destCol = Math.floor(wr.blinkX / T);
      assert.ok(destCol < 12 || destCol > 16, `blink destination col ${destCol} must not be over pit 12..16`);
      assert.equal(wr.attackBox(), null, 'no hitbox during blinkFade');
    }
    if (wr.state === 'blinkAppear') {
      sawAppear = true;
      assert.equal(wr.attackBox(), null, 'never instant hit on blinkAppear (R-C1)');
    }
    if (wr.state === 'reapWarn') {
      sawReapWarn = true;
      assert.equal(wr.attackBox(), null, 'no hitbox during reapWarn');
    }
    if (wr.state === 'reapStrike') {
      sawReapStrike = true;
      assert.ok(wr.attackBox() !== null, 'reapStrike exposes Soul Reap hitbox');
      break;
    }
  }
  assert.ok(sawFade && sawAppear && sawReapWarn && sawReapStrike, 'Wraith completed safe blink -> appear -> warn -> reap');
});

test('Oathbound Sentinel blocks frontal blows while marching, opens on flank/attacks, and fires staggered Ember Fissures', () => {
  const { w, player, sfx, shoves } = makeRoomWorld(220, 12 * T - 22, { leftWall: 0, rightWall: 30 });
  const o = new OathboundSentinel(330, 12 * T, w.rng);
  o.facing = -1;

  // Frontal hit while guarded (dir=+1 hits facing=-1 from front) -> deflected!
  assert.equal(o.guarded, true);
  assert.equal(o.hit(2, 1, w), false, 'frontal strike blocked by heater shield');
  assert.equal(o.hp, OATHBOUND.hp, 'blocked hit deals 0 damage');
  assert.ok(sfx.includes('clang') && shoves.length > 0, 'shield block plays clang & shoves player');

  // Flank hit from behind (dir=-1 while facing=-1) -> full damage!
  assert.equal(o.hit(2, -1, w), true, 'flank strike bypasses frontal guard');
  assert.equal(o.hp, OATHBOUND.hp - 2);

  // Trigger Ember Fissure at mid-range (player at 220, sentinel at 330 -> dist 110 in 52..150)
  let sawFissureWarn = false;
  let sawFissureStrike = false;
  let frontalHitDuringAttack = false;
  for (let i = 0; i < 200; i++) {
    o.update(DT, w);
    if (o.state === 'fissureWarn') {
      sawFissureWarn = true;
      assert.equal(o.guarded, false, 'shield opens during fissureWarn');
      assert.equal(o.fissurePts.length, 3, '3 fissure spikes locked on open floor');
      if (!frontalHitDuringAttack) {
        assert.equal(o.hit(1, 1, w), true, 'frontal hit lands while shield is swung open');
        frontalHitDuringAttack = true;
      }
    }
    if (o.state === 'fissureStrike') {
      sawFissureStrike = true;
      assert.ok(o.attackBox() !== null, 'fissure spike is live');
      assert.equal(o.damage, OATHBOUND.damage.fissure);
      break;
    }
  }
  assert.ok(sawFissureWarn && sawFissureStrike && frontalHitDuringAttack);

  // Close-range Cinder Cleave deals 2 damage
  player.x = o.x - 36;
  o.state = 'march';
  o.t = 0;
  let sawCleave = false;
  for (let i = 0; i < 240; i++) {
    o.update(DT, w);
    if (o.state === 'cleaveStrike') {
      sawCleave = true;
      assert.equal(o.damage, OATHBOUND.damage.cleave);
      assert.ok(o.attackBox() !== null);
      break;
    }
  }
  assert.ok(sawCleave, 'Oathbound Sentinel performed 2-damage Cinder Cleave at close range');
});

// ── 3. Upgraded Forgotten Guardian (6-Move PixelFX Kit) ─────────────────────

test('upgraded Forgotten Guardian exercises all 6 attacks deterministically with zero Math.random() gameplay coupling', () => {
  const arena = area.arena!;
  const left = (arena.gates[0] + 1) * T;
  const right = arena.gates[1] * T;
  const map = buildMap(new Set(arena.gates));

  const runFight = (seed: number, noise: number) => {
    const orig = Math.random;
    Math.random = () => (noise === 0 ? 0.13 : 0.87);
    try {
      const player: Body = { x: (left + right) / 2, y: 12 * T - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
      const rng = createRng(seed);
      const w: World = {
        time: 0,
        map,
        player,
        reduced: false,
        playerActive: true,
        rng,
        solidAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) === Cell.Solid,
        groundAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) !== Cell.Air,
        hurtPlayer: () => {},
        shove: () => {},
        burst: () => {},
        shake: () => {},
        stop: () => {},
        sfx: () => {},
        drop: () => {},
        shock: () => {},
      };
      const boss = new Guardian(right - 64, 12 * T, rng);
      boss.state = 'idle';
      const seen = new Set<string>();
      const trace: string[] = [];
      let prev = '';
      for (let i = 0; i < 6000; i++) {
        player.x = (left + right) / 2 - 5 + Math.sin(i / 65) * ((right - left) / 2 - 28);
        if (i === 3000) {
          for (let k = 0; k < 40 && !boss.phase2; k++) boss.hit(1, 1, w);
        }
        boss.update(DT, w);
        if (boss.state !== prev) {
          prev = boss.state;
          seen.add(boss.state);
          trace.push(boss.state);
        }
      }
      return { seen, trace: trace.join(',') };
    } finally {
      Math.random = orig;
    }
  };

  const a = runFight(20261215, 0);
  const b = runFight(20261215, 1);
  assert.equal(a.trace, b.trace, 'Guardian AI & state sequence must ignore Math.random()');

  for (const wind of ['slamWind', 'chargeWind', 'sweepWind', 'leapWind', 'pillarWind', 'novaWind']) {
    assert.ok(a.seen.has(wind), `Guardian must use ${wind} over a full fight (saw: ${[...a.seen].join(', ')})`);
  }
});

test('Guardian Ember Leap, Ashfall Pillars (with P2 shifted wave & safe gaps), Crucible Nova (+ P2 shards) and R-C8 cleanup', () => {
  const { w, player, shocks } = makeRoomWorld(220, 12 * T - 22, { leftWall: 0, rightWall: 31 });
  const boss = new Guardian(380, 12 * T, w.rng);
  boss.wake();
  while (boss.state === 'rise') boss.update(DT, w);

  // 1. Ember Leap Slam in Phase II -> high arc, crater blast, twin shockwaves
  boss.phase2 = true;
  boss.hp = 18;
  boss.leapStartX = boss.x;
  boss.leapTargetX = 220;
  boss.state = 'leapWind';
  boss.t = 0;
  let maxArc = 0;
  let sawBlast = false;
  for (let i = 0; i < 160; i++) {
    boss.update(DT, w);
    if (boss.leapArcY > maxArc) maxArc = boss.leapArcY;
    if (boss.state === 'leapBlast') {
      sawBlast = true;
      assert.equal(boss.damage, GUARDIAN.damage.leap);
      assert.ok(boss.attackBox() !== null);
      break;
    }
  }
  assert.ok(maxArc > 50, `Ember Leap reached peak arc ${maxArc}`);
  assert.ok(sawBlast, 'Ember Leap triggered leapBlast on landing');
  assert.equal(shocks.length, 2, 'Phase II Ember Leap spawns twin ground shockwaves');

  // 2. Ashfall Pillars in Phase II -> wave 1 + shifted wave 2 with guaranteed safe gaps
  boss.state = 'pillarWind';
  boss.pillarBeat = 0;
  boss.pillarXs = [120, 220, 320, 420];
  boss.t = 0;
  let sawBeat0 = false;
  let sawBeat1 = false;
  let wave1Xs: number[] = [];
  let wave2Xs: number[] = [];
  for (let i = 0; i < 240; i++) {
    boss.update(DT, w);
    if (boss.state === 'pillarStrike' && boss.pillarBeat === 0 && !sawBeat0) {
      sawBeat0 = true;
      wave1Xs = [...boss.pillarXs];
      assert.equal(boss.damage, GUARDIAN.damage.pillar);
      assert.ok(boss.zones().length === wave1Xs.length);
    }
    if (boss.state === 'pillarStrike' && boss.pillarBeat === 1 && !sawBeat1) {
      sawBeat1 = true;
      wave2Xs = [...boss.pillarXs];
      break;
    }
  }
  assert.ok(sawBeat0 && sawBeat1, 'Phase II Ashfall Pillars fires two waves');
  assert.notDeepEqual(wave1Xs, wave2Xs, 'second wave shifts into the previous safe gaps');
  for (let i = 1; i < wave2Xs.length; i++) {
    assert.ok(
      wave2Xs[i]! - wave2Xs[i - 1]! >= GUARDIAN.pillar.minGap - 2,
      `wave 2 pillars maintain safe gap (${wave2Xs[i]! - wave2Xs[i - 1]!}px)`,
    );
  }

  // 3. Crucible Nova in Phase II -> inward draw slower than PHYS.run, 2 dmg nova, 3 1-dmg ember shards
  assert.ok(GUARDIAN.nova.pullSpeed < PHYS.run * 0.6, 'Crucible pull is comfortably outrunnable');
  player.x = boss.x - 100;
  const startPlayerX = player.x;
  boss.state = 'novaWind';
  boss.t = 0;
  let sawNova = false;
  for (let i = 0; i < 120; i++) {
    boss.update(DT, w);
    if (boss.state === 'novaStrike') {
      sawNova = true;
      assert.ok(player.x > startPlayerX, 'Crucible Nova wind-up pulls player gently inward');
      assert.equal(boss.damage, GUARDIAN.damage.nova);
      assert.equal(boss.shards.length, GUARDIAN.nova.shardCountP2, 'Phase II Crucible Nova spawns 3 Ember Shards');
      break;
    }
  }
  assert.ok(sawNova, 'Crucible Nova detonated');

  // Verify shard hits deal 1 damage (not 2) once novaStrike ends
  boss.state = 'novaRecover';
  boss.t = 0;
  const shard = boss.shards[0]!;
  const shardTarget = { x: shard.x - 2, y: shard.y - 2, w: 4, h: 4 };
  const shardHit = boss.attackBox(shardTarget);
  assert.ok(shardHit && overlap(shardHit, shardTarget), 'Ember Shard hits overlapping player box');
  assert.equal(boss.damage, GUARDIAN.damage.shard, 'Ember Shard deals 1 heart');

  // Lights emitted during active shards
  const lights: Light[] = [];
  boss.lights(lights);
  assert.ok(lights.length >= 1 + boss.shards.length, 'Guardian emits lights for body and active shards');

  // 4. R-C8 hazard cleanup on death
  boss.hit(999, 1, w);
  assert.equal(boss.dead, true);
  assert.equal(boss.shards.length, 0, 'all Ember Shards cleared on death (R-C8)');
  assert.equal(boss.pillarXs.length, 0, 'all Ashfall Pillars cleared on death (R-C8)');
  assert.equal(boss.leapArcY, 0, 'leap offset reset cleanly on death');
});

// ── 4. Baked PixelFX & Sprite Sheet Asset Integrity ─────────────────────────

test('baked crypt-fx.png and crypt-foes.png decode cleanly and contain non-empty frames for every effect and foe', () => {
  const fxPng = decodePNG(readFileSync(new URL('../src/game/world/crypt-fx.png', import.meta.url)));
  const ids = Object.keys(CRYPT_FX) as CryptFxId[];
  assert.equal(ids.length, 19, 'all 19 bespoke Realm I PixelFX effects are defined');

  const expectedW = Math.max(...ids.map((id) => CRYPT_FX[id].w * CRYPT_FX[id].frames));
  const expectedH = ids.reduce((sum, id) => sum + CRYPT_FX[id].h, 0);
  assert.equal(fxPng.w, expectedW, 'crypt-fx.png width matches widest animation strip');
  assert.equal(fxPng.h, expectedH, 'crypt-fx.png height matches stacked rows');

  for (const id of ids) {
    const spec = CRYPT_FX[id];
    const rowY = CRYPT_FX_ROWS[id];
    for (let f = 0; f < spec.frames; f++) {
      let lit = 0;
      const x0 = f * spec.w;
      for (let y = rowY; y < rowY + spec.h; y++) {
        for (let x = x0; x < x0 + spec.w; x++) {
          if (fxPng.data[(y * fxPng.w + x) * 4 + 3]! > 0) lit++;
        }
      }
      assert.ok(lit > 0, `crypt-fx.png ${id} frame ${f} must not be blank`);
    }
  }

  const foesPng = decodePNG(readFileSync(new URL('../public/art/crypt-foes.png', import.meta.url)));
  assert.equal(foesPng.w, 52 * 10, 'crypt-foes.png width = 10 frames × 52 px');
  assert.equal(foesPng.h, 44 * 3, 'crypt-foes.png height = 3 foes × 44 px');
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 10; col++) {
      let lit = 0;
      for (let y = row * 44; y < (row + 1) * 44; y++) {
        for (let x = col * 52; x < (col + 1) * 52; x++) {
          if (foesPng.data[(y * foesPng.w + x) * 4 + 3]! > 0) lit++;
        }
      }
      assert.ok(lit > 0, `crypt-foes.png row ${row} frame ${col} must not be blank`);
    }
  }
});
