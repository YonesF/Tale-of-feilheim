/**
 * Node unit tests for PlayerCombat (T-023, D-027).
 * Drives PlayerCombat directly with a stub CombatHost, real Feel, real
 * PlayerController, shared Body on a flat TileMap, and real foes from
 * FEILHEIM_FOES — asserting exact equality against tests/balance-baseline.json
 * where scenarios match.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import { Feel } from '../src/game/engine/feel.ts';
import { BLADE, PLAYER_BODY, PLAYER_HEALTH } from '../src/game/data/player.ts';
import { FoeRegistry } from '../src/game/combat/registry.ts';
import { FEILHEIM_FOES, type Foe, type Guardian } from '../src/game/combat/foes.ts';
import type { Box, World } from '../src/game/combat/types.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { PlayerController, type PlayerAttack, type PlayerHost } from '../src/game/systems/player.ts';
import { PlayerCombat, type CombatHost } from '../src/game/systems/combat.ts';
import type { Sfx } from '../src/scripts/sound.ts';

const T = 16;
const DT = 1 / 60;
const FLOOR_ROW = 12;
const FLOOR_Y = FLOOR_ROW * T;

interface BaselineShape {
  browser: {
    blade: {
      boxW: number;
      boxH: number;
      activeStartFrame: number;
      activeEndFrame: number;
      damageBase: number;
      damageBloodstone: number;
      groundedRecoilVx: number;
    };
    health: {
      hpLossOnHit: number;
      wardBlocksHit: boolean;
      hurtInvInitial: number;
      hurtInvFrames: number;
      hurtStunInitial: number;
      hurtStunFrames: number;
      knockbackVx: number;
      knockbackVy: number;
      hurtHitstop: number;
      shoveInRangeVx: number;
      shoveInRangeVy: number;
      shoveInRangeT: number;
      shoveOutOfRangeVx: number;
    };
  };
}

const BASELINE = JSON.parse(
  readFileSync(new URL('./balance-baseline.json', import.meta.url), 'utf8'),
) as BaselineShape;

function makeMap(): TileMap {
  const cols = 60;
  const rows = 15;
  return {
    cols,
    rows,
    size: T,
    cell(c: number, r: number): Cell {
      if (c <= 0 || c >= cols - 1 || r >= FLOOR_ROW) return Cell.Solid;
      return Cell.Air;
    },
  };
}

function makeRegistry(): FoeRegistry {
  const reg = new FoeRegistry();
  reg.registerAll(FEILHEIM_FOES);
  return reg;
}

interface BurstCall {
  x: number;
  y: number;
  n: number;
  colors: readonly string[];
  speed: number;
}

interface CombatRig {
  body: Body;
  pc: PlayerController;
  feel: Feel;
  combat: PlayerCombat;
  map: TileMap;
  world: World;
  sfxLog: Sfx[];
  bursts: BurstCall[];
  events: string[];
  flinchCount: number;
  hideBossCount: number;
  deathTitles: Array<{ title: string; subtitle: string }>;
  aldricDefeatCalls: number;
  breakablesCalls: Array<{ box: Box; atk: PlayerAttack }>;
  setActive(v: boolean): void;
  setReturning(v: boolean): void;
  setAldricFight(v: boolean): void;
  startSwing(dir?: number): PlayerAttack;
}

function makeRig(opts?: {
  x?: number;
  y?: number;
  grounded?: boolean;
  facing?: number;
  relics?: string[];
  reduced?: boolean;
}): CombatRig {
  const map = makeMap();
  const relics = new Set(opts?.relics ?? []);
  const sfxLog: Sfx[] = [];
  const bursts: BurstCall[] = [];
  const events: string[] = [];
  const deathTitles: Array<{ title: string; subtitle: string }> = [];
  const breakablesCalls: Array<{ box: Box; atk: PlayerAttack }> = [];
  let active = true;
  let returning = false;
  let aldricFight = false;
  let flinchCount = 0;
  let hideBossCount = 0;
  let aldricDefeatCalls = 0;

  const body: Body = {
    x: opts?.x ?? 120,
    y: opts?.y ?? FLOOR_Y - PLAYER_BODY.height,
    w: PLAYER_BODY.width,
    h: PLAYER_BODY.height,
    vx: 0,
    vy: 0,
    grounded: opts?.grounded ?? true,
  };

  const playerHost: PlayerHost = {
    sfx: (name) => void sfxLog.push(name),
    landingDust: () => {},
    dashBurst: () => {},
    onTriedStrike: () => {},
    onTriedDash: () => {},
    hasRelic: (id) => relics.has(id),
    hasWindBlessing: () => false,
  };
  const pc = new PlayerController(body, playerHost);
  pc.facing = opts?.facing ?? 1;

  const feel = new Feel(opts?.reduced ?? false);

  const host: CombatHost = {
    sfx: (name) => {
      sfxLog.push(name);
      events.push(`sfx:${name}`);
    },
    burst: (x, y, n, colors, speed) => {
      bursts.push({ x, y, n, colors, speed });
      events.push(`burst:${n}`);
    },
    flinchHud: () => {
      flinchCount++;
      events.push('flinch');
    },
    hideBossBar: () => {
      hideBossCount++;
      events.push('hideBoss');
    },
    showDeathTitle: (title, subtitle) => {
      deathTitles.push({ title, subtitle });
      events.push('deathTitle');
    },
    playerActive: () => active,
    get returning() {
      return returning;
    },
    hasRelic: (id) => relics.has(id),
    tryAldricDefeat: () => {
      if (!aldricFight) return false;
      aldricDefeatCalls++;
      events.push('aldricDefeat');
      return true;
    },
    strikeBreakables: (box, atk) => {
      breakablesCalls.push({ box, atk });
      events.push('breakables');
    },
  };

  const combat = new PlayerCombat(body, pc, feel, host);

  const world: World = {
    time: 0,
    map,
    player: body,
    reduced: opts?.reduced ?? false,
    get playerActive() {
      return active;
    },
    rng: createRng(1013),
    solidAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) === Cell.Solid,
    groundAt: (x, y) => map.cell(Math.floor(x / T), Math.floor(y / T)) !== Cell.Air,
    hurtPlayer: (dmg, fromX) => combat.hurtPlayer(dmg, fromX),
    shove: (fromX, force) => combat.shove(fromX, force),
    burst: (x, y, n, colors, speed) => {
      bursts.push({ x, y, n, colors, speed });
      events.push(`worldBurst:${n}`);
    },
    shake: (a) => feel.shake(a),
    stop: (s) => feel.stop(s),
    sfx: (name) => void sfxLog.push(name),
    drop: () => {},
    shock: () => {},
  };

  const startSwing = (dir = pc.facing): PlayerAttack => {
    const atk: PlayerAttack = { t: BLADE.activeStart, dir, hit: new Set(), struck: false };
    pc.atk = atk;
    return atk;
  };

  return {
    body,
    pc,
    feel,
    combat,
    map,
    world,
    sfxLog,
    bursts,
    events,
    get flinchCount() {
      return flinchCount;
    },
    get hideBossCount() {
      return hideBossCount;
    },
    deathTitles,
    get aldricDefeatCalls() {
      return aldricDefeatCalls;
    },
    breakablesCalls,
    setActive: (v) => {
      active = v;
    },
    setReturning: (v) => {
      returning = v;
    },
    setAldricFight: (v) => {
      aldricFight = v;
    },
    startSwing,
  };
}

test('damage clamps hp at 0, sets baseline inv/stun/knockback/hitstop, and returns fresh hurtBox', () => {
  const rig = makeRig({ x: 120 });
  const hb1 = rig.combat.hurtBox();
  const hb2 = rig.combat.hurtBox();
  assert.notEqual(hb1, hb2, 'hurtBox() must return a fresh Box each call');
  assert.deepEqual(hb1, {
    x: 120 + PLAYER_BODY.hurtInsetX,
    y: rig.body.y + PLAYER_BODY.hurtInsetTop,
    w: PLAYER_BODY.width - PLAYER_BODY.hurtInsetX * 2,
    h: PLAYER_BODY.height - PLAYER_BODY.hurtInsetTop,
  });

  const cx = rig.body.x + rig.body.w / 2;
  rig.pc.atk = { t: 0.06, dir: 1, hit: new Set(), struck: false };
  rig.pc.dash = { t: 0.04, dir: 1 };
  const hpBefore = rig.combat.hp;
  rig.combat.hurtPlayer(1, cx - 20);

  assert.equal(hpBefore - rig.combat.hp, BASELINE.browser.health.hpLossOnHit);
  assert.equal(rig.combat.inv, BASELINE.browser.health.hurtInvInitial);
  assert.equal(rig.combat.hurtT, BASELINE.browser.health.hurtStunInitial);
  assert.equal(rig.body.vx, BASELINE.browser.health.knockbackVx);
  assert.equal(rig.body.vy, BASELINE.browser.health.knockbackVy);
  assert.equal(rig.feel.hitstop, BASELINE.browser.health.hurtHitstop);
  assert.equal(rig.combat.hurtFlash, 0.45);
  assert.equal(rig.pc.atk, null);
  assert.equal(rig.pc.dash, null);
  assert.equal(rig.flinchCount, 1);
  assert.ok(rig.sfxLog.includes('hurt'));
  assert.equal(rig.bursts[0].n, 8);

  // Overkill damage clamps hp cleanly to 0 (never negative).
  rig.combat.inv = 0;
  rig.combat.hurtPlayer(99, cx - 20);
  assert.equal(rig.combat.hp, 0);
});

test('Blessing of Embers ward absorbs a whole multi-damage hit without touching hp', () => {
  const rig = makeRig({ x: 120 });
  rig.combat.ward = 1;
  const hpBefore = rig.combat.hp;
  rig.combat.hurtPlayer(2, rig.body.x + rig.body.w / 2 - 20);

  const wardBlocksHit = rig.combat.ward === 0 && rig.combat.hp === hpBefore;
  assert.equal(wardBlocksHit, BASELINE.browser.health.wardBlocksHit);
  assert.equal(rig.combat.inv, BASELINE.browser.health.hurtInvInitial);

  // Even a massive 10-damage blow is absorbed completely by 1 ward heart.
  rig.combat.inv = 0;
  rig.combat.ward = 1;
  rig.combat.hurtPlayer(10, rig.body.x + rig.body.w / 2 - 20);
  assert.equal(rig.combat.ward, 0);
  assert.equal(rig.combat.hp, hpBefore);
});

test('vulnerability refuses hits during invulnerability, dash shield, inactive player and pit return', () => {
  const rig = makeRig({ x: 120 });
  const fromX = rig.body.x - 10;

  // 1. Invulnerability
  rig.combat.inv = 0.5;
  assert.equal(rig.combat.vulnerable, false);
  rig.combat.hurtPlayer(1, fromX);
  assert.equal(rig.combat.hp, PLAYER_HEALTH.baseMaxHearts);
  rig.combat.inv = 0;

  // 2. Dash shield
  rig.pc.dashShield = 0.1;
  assert.equal(rig.combat.vulnerable, false);
  rig.combat.hurtPlayer(1, fromX);
  assert.equal(rig.combat.hp, PLAYER_HEALTH.baseMaxHearts);
  rig.pc.dashShield = 0;

  // 3. Inactive player
  rig.setActive(false);
  assert.equal(rig.combat.vulnerable, false);
  rig.combat.hurtPlayer(1, fromX);
  assert.equal(rig.combat.hp, PLAYER_HEALTH.baseMaxHearts);
  rig.setActive(true);

  // 4. Returning from pit
  rig.setReturning(true);
  assert.equal(rig.combat.vulnerable, false);
  rig.combat.hurtPlayer(1, fromX);
  assert.equal(rig.combat.hp, PLAYER_HEALTH.baseMaxHearts);
  rig.setReturning(false);

  // Live check: now vulnerable again, first hit succeeds and second hit immediately fails.
  assert.equal(rig.combat.vulnerable, true);
  rig.combat.hurtPlayer(1, fromX);
  assert.equal(rig.combat.hp, PLAYER_HEALTH.baseMaxHearts - 1);
  assert.equal(rig.combat.vulnerable, false);
  rig.combat.hurtPlayer(1, fromX);
  assert.equal(rig.combat.hp, PLAYER_HEALTH.baseMaxHearts - 1);
});

test('knockback pushes away from fromX and falls back to -facing when centred', () => {
  const rig = makeRig({ x: 120, facing: 1 });
  const cx = rig.body.x + rig.body.w / 2;

  // Hit from right -> knocked left
  rig.combat.hurtPlayer(1, cx + 15);
  assert.equal(rig.body.vx, -BASELINE.browser.health.knockbackVx);

  // Hit from left -> knocked right
  rig.combat.inv = 0;
  rig.combat.hurtPlayer(1, cx - 15);
  assert.equal(rig.body.vx, BASELINE.browser.health.knockbackVx);

  // Centred (fromX === cx) while facing right -> knocked left (-facing)
  rig.combat.inv = 0;
  rig.pc.facing = 1;
  rig.combat.hurtPlayer(1, cx);
  assert.equal(rig.body.vx, -BASELINE.browser.health.knockbackVx);

  // Centred while facing left -> knocked right (-facing)
  rig.combat.inv = 0;
  rig.pc.facing = -1;
  rig.combat.hurtPlayer(1, cx);
  assert.equal(rig.body.vx, BASELINE.browser.health.knockbackVx);
});

test('shove enforces range, refuses dash/inactive, ignores inv/dashShield, keeps faster upward vy, and clears only atk', () => {
  // In-range baseline match
  const rig = makeRig({ x: 120 });
  const cx = rig.body.x + rig.body.w / 2;
  rig.combat.shove(cx - 30, 220);
  assert.equal(rig.body.vx, BASELINE.browser.health.shoveInRangeVx);
  assert.equal(rig.body.vy, BASELINE.browser.health.shoveInRangeVy);
  assert.equal(rig.combat.shoveT, BASELINE.browser.health.shoveInRangeT);

  // Out-of-range (> 90 px) refused
  const out = makeRig({ x: 120 });
  out.combat.shove(out.body.x + out.body.w / 2 - 100, 220);
  assert.equal(out.body.vx, BASELINE.browser.health.shoveOutOfRangeVx);
  assert.equal(out.combat.shoveT, 0);

  // Refused while dashing
  const dashing = makeRig({ x: 120 });
  dashing.pc.dash = { t: 0.05, dir: 1 };
  dashing.body.vx = 265;
  dashing.combat.shove(dashing.body.x + dashing.body.w / 2 + 20, 220);
  assert.equal(dashing.body.vx, 265);
  assert.equal(dashing.combat.shoveT, 0);
  assert.notEqual(dashing.pc.dash, null);

  // Refused while inactive
  const inactive = makeRig({ x: 120 });
  inactive.setActive(false);
  inactive.combat.shove(inactive.body.x + inactive.body.w / 2 - 20, 220);
  assert.equal(inactive.body.vx, 0);
  assert.equal(inactive.combat.shoveT, 0);

  // NOT stopped by inv or dashShield; clears ONLY atk and preserves dashShield + faster upward vy
  const shielded = makeRig({ x: 120 });
  shielded.combat.inv = 0.8;
  shielded.pc.dashShield = 0.12;
  shielded.startSwing(1);
  shielded.body.vy = -250; // faster upward than -220 * 0.55 = -121
  shielded.combat.shove(shielded.body.x + shielded.body.w / 2 - 20, 220);
  assert.equal(shielded.body.vx, 220);
  assert.equal(shielded.body.vy, -250, 'Math.min keeps faster upward vy');
  assert.equal(shielded.combat.shoveT, PLAYER_HEALTH.shoveStunDuration);
  assert.equal(shielded.pc.atk, null, 'shove clears active attack');
  assert.equal(shielded.pc.dashShield, 0.12, 'shove must not clear dashShield');
});

test('lethal damage calls die() once only, and routes Aldric-fight lethal hits to host without calling die()', () => {
  // Normal lethal hit -> die()
  const rig = makeRig({ x: 120 });
  rig.combat.hp = 1;
  rig.pc.dashShield = 0;
  rig.combat.hurtPlayer(1, rig.body.x - 10);

  assert.equal(rig.combat.hp, 0);
  assert.deepEqual(rig.combat.dying, { t: 0 });
  assert.equal(rig.body.vx, 0, 'die() zeroes vx after hurtPlayer knockback');
  assert.equal(rig.pc.atk, null);
  assert.equal(rig.pc.dash, null);
  assert.equal(rig.pc.dashShield, 0);
  assert.equal(rig.feel.timeScale, 0.35, 'die() starts slowmo(0.7, 0.35)');
  assert.equal(rig.hideBossCount, 1);
  assert.equal(rig.deathTitles.length, 1);
  assert.deepEqual(rig.deathTitles[0], {
    title: 'The ember gutters…',
    subtitle: 'and is rekindled where you last rested',
  });
  assert.equal(rig.sfxLog.filter((s) => s === 'die').length, 1);

  // Second call to die() is a no-op
  rig.combat.dying!.t = 0.5;
  rig.combat.die();
  assert.equal(rig.combat.dying!.t, 0.5);
  assert.equal(rig.hideBossCount, 1);
  assert.equal(rig.deathTitles.length, 1);
  assert.equal(rig.sfxLog.filter((s) => s === 'die').length, 1);

  // Aldric-fight lethal branch -> stub host handles it, die() NOT called
  const aldricRig = makeRig({ x: 120 });
  aldricRig.setAldricFight(true);
  aldricRig.combat.hp = 1;
  aldricRig.combat.hurtPlayer(1, aldricRig.body.x - 10);
  assert.equal(aldricRig.combat.hp, 0);
  assert.equal(aldricRig.aldricDefeatCalls, 1);
  assert.equal(aldricRig.combat.dying, null);
  assert.equal(aldricRig.deathTitles.length, 0);
});

test('timers tick inv/hurtT/shoveT on sdt and hurtFlash on dt, matching baseline frame counts; clearOnEnter preserves hurtFlash', () => {
  const rig = makeRig({ x: 120 });
  rig.combat.hurtPlayer(1, rig.body.x - 10);
  rig.feel.hitstop = 0;

  let invFrames = 0;
  let stunFrames = 0;
  for (let f = 1; f <= 120; f++) {
    rig.combat.tickTimers(DT, DT);
    if (rig.combat.inv > 0) invFrames = f;
    if (rig.combat.hurtT > 0) stunFrames = f;
    if (rig.combat.inv <= 0 && rig.combat.hurtT <= 0) break;
  }
  assert.equal(invFrames, BASELINE.browser.health.hurtInvFrames);
  assert.equal(stunFrames, BASELINE.browser.health.hurtStunFrames);

  // Under slowmo (sdt !== dt), inv/hurtT/shoveT tick by sdt while hurtFlash ticks by real dt.
  rig.combat.inv = 1;
  rig.combat.hurtT = 0.24;
  rig.combat.shoveT = 0.3;
  rig.combat.hurtFlash = 0.45;
  rig.feel.slowmo(0.7, 0.35);
  const sdt = DT * rig.feel.timeScale;
  rig.combat.tickTimers(sdt, DT);

  assert.equal(rig.combat.inv, 1 - sdt);
  assert.equal(rig.combat.hurtT, 0.24 - sdt);
  assert.equal(rig.combat.shoveT, 0.3 - sdt);
  assert.equal(rig.combat.hurtFlash, 0.45 - DT);

  // clearOnEnter clears dying, inv, hurtT, shoveT but carries hurtFlash over.
  rig.combat.dying = { t: 1.2 };
  const flashBefore = rig.combat.hurtFlash;
  rig.combat.clearOnEnter();
  assert.equal(rig.combat.dying, null);
  assert.equal(rig.combat.inv, 0);
  assert.equal(rig.combat.hurtT, 0);
  assert.equal(rig.combat.shoveT, 0);
  assert.equal(rig.combat.hurtFlash, flashBefore);
});

test('resolveBlade enforces active window, base vs Bloodstone damage, once-per-swing, refused hits and view bounds', () => {
  const reg = makeRegistry();
  const spawnCtx = { tileSize: T, flags: {}, rng: createRng(1014) };

  // Active window check using real PlayerController swing advance
  const winRig = makeRig({ x: 120 });
  let startFrame = -1;
  let endFrame = -1;
  winRig.pc.atk = { t: 0, dir: 1, hit: new Set(), struck: false };
  for (let f = 1; f <= 30; f++) {
    winRig.pc.advanceSwing(DT);
    let hitThisFrame = false;
    const probe = {
      kind: 'probe',
      x: 138,
      y: FLOOR_Y,
      dead: false,
      gone: false,
      isBoss: false,
      hurtbox: () => ({ x: 132, y: FLOOR_Y - 20, w: 10, h: 20 }),
      attackBox: () => null,
      update: () => {},
      hit: () => {
        hitThisFrame = true;
        return true;
      },
    } as unknown as Foe;
    winRig.combat.resolveBlade([probe], winRig.world, 0, 400);
    if (hitThisFrame) {
      if (startFrame === -1) startFrame = f;
      endFrame = f;
    }
    winRig.pc.finishSwingIfDone();
    if (!winRig.pc.atk) break;
  }
  assert.equal(startFrame, BASELINE.browser.blade.activeStartFrame);
  assert.equal(endFrame, BASELINE.browser.blade.activeEndFrame);

  // Base vs Bloodstone damage & once-per-swing against a real Skeleton
  for (const [relics, expectedDmg] of [
    [[], BASELINE.browser.blade.damageBase],
    [['bloodstone'], BASELINE.browser.blade.damageBloodstone],
  ] as const) {
    const rig = makeRig({ x: 120, relics: [...relics] });
    const skel = reg.spawn('skeleton', 142, FLOOR_Y, spawnCtx)!;
    // Let Skeleton rise until hittable.
    for (let i = 0; i < 40 && !skel.hurtbox(); i++) skel.update(DT, rig.world);
    assert.ok(skel.hurtbox(), 'Skeleton should be hittable after rising');

    const hp0 = skel.hp;
    rig.startSwing(1);
    // Call resolveBlade on multiple active frames -> must strike once only!
    rig.combat.resolveBlade([skel], rig.world, 0, 400);
    rig.pc.atk!.t = 0.08;
    rig.combat.resolveBlade([skel], rig.world, 0, 400);
    rig.pc.atk!.t = 0.12;
    rig.combat.resolveBlade([skel], rig.world, 0, 400);
    assert.equal(hp0 - skel.hp, expectedDmg);
  }

  // Refused hit (Guardian roaring) is NOT added to atk.hit, so the same swing hits once roar ends
  const roarRig = makeRig({ x: 120 });
  const boss = reg.spawn('guardian', 148, FLOOR_Y, spawnCtx) as Guardian;
  boss.wake();
  for (let i = 0; i < 120 && boss.state !== 'idle'; i++) boss.update(DT, roarRig.world);
  // Drop boss across half-HP so it enters 'roar' (where hit() returns false).
  boss.hp = 13;
  boss.hit(1, 1, roarRig.world);
  assert.equal(boss.state, 'roar');
  const hpDuringRoar = boss.hp;

  const atk = roarRig.startSwing(1);
  roarRig.combat.resolveBlade([boss], roarRig.world, 0, 400);
  assert.equal(boss.hp, hpDuringRoar, 'roaring Guardian refuses hit');
  assert.equal(atk.hit.has(boss), false, 'refused foe must NOT be added to atk.hit');

  // Advance Guardian out of roar and resolve the exact same swing again -> now it hits!
  for (let i = 0; i < 90 && boss.state === 'roar'; i++) boss.update(DT, roarRig.world);
  assert.notEqual(boss.state, 'roar');
  roarRig.combat.resolveBlade([boss], roarRig.world, 0, 400);
  assert.equal(boss.hp, hpDuringRoar - 1);
  assert.equal(atk.hit.has(boss), true);

  // View window skips foes outside [viewL, viewR]
  const viewRig = makeRig({ x: 120 });
  const dummy = reg.spawn('dummy', 142, FLOOR_Y, spawnCtx)!;
  viewRig.startSwing(1);
  viewRig.combat.resolveBlade([dummy], viewRig.world, 200, 400); // dummy.x = 142 < 200
  assert.equal(viewRig.bursts.length, 0, 'foe outside viewL..viewR is skipped');
  viewRig.combat.resolveBlade([dummy], viewRig.world, 0, 140); // dummy.x = 142 > 140
  assert.equal(viewRig.bursts.length, 0, 'foe past viewR is skipped');
});

test('resolveBlade applies impact weights, struck flag, grounded-only recoil, and calls strikeBreakables after foes', () => {
  const reg = makeRegistry();
  const spawnCtx = { tileSize: T, flags: {}, rng: createRng(1014) };

  // 1. Dummy (weight 0.3): struck stays false, hitstop = 0.035 + 0.3 * 0.045, spark burst = 6 + round(1.8) = 8, recoil applied
  const dummyRig = makeRig({ x: 120, grounded: true });
  const dummy = reg.spawn('dummy', 142, FLOOR_Y, spawnCtx)!;
  const dummyAtk = dummyRig.startSwing(1);
  dummyRig.combat.resolveBlade([dummy], dummyRig.world, 0, 400);
  assert.equal(dummyRig.feel.hitstop, 0.035 + 0.3 * 0.045);
  assert.equal(dummyAtk.struck, false, 'dummy must not set atk.struck');
  assert.equal(dummyRig.body.vx, BASELINE.browser.blade.groundedRecoilVx);
  // Spark burst from impact() is the last burst after dummy's own straw burst
  const dummySpark = dummyRig.bursts[dummyRig.bursts.length - 1];
  assert.equal(dummySpark.n, 6 + Math.round(0.3 * 6));

  // Verify ordering: foe hit bursts/sfx happen BEFORE strikeBreakables hook, with exact bladeBox
  const breakIdx = dummyRig.events.lastIndexOf('breakables');
  const hitSfxIdx = dummyRig.events.lastIndexOf('sfx:hit');
  assert.ok(hitSfxIdx >= 0 && breakIdx > hitSfxIdx, 'strikeBreakables must run after foes');
  assert.equal(dummyRig.breakablesCalls.length, 1);
  assert.deepEqual(dummyRig.breakablesCalls[0].box, dummyRig.pc.bladeBox(1));
  assert.equal(dummyRig.breakablesCalls[0].atk, dummyAtk);

  // 2. Regular foe alive (weight 0.5) while airborne -> no recoil, struck = true
  const airRig = makeRig({ x: 120, grounded: false });
  const skel = reg.spawn('skeleton', 142, FLOOR_Y, spawnCtx)!;
  for (let i = 0; i < 40 && !skel.hurtbox(); i++) skel.update(DT, airRig.world);
  const airAtk = airRig.startSwing(1);
  airRig.combat.resolveBlade([skel], airRig.world, 0, 400);
  assert.equal(airRig.feel.hitstop, 0.035 + 0.5 * 0.045);
  assert.equal(airAtk.struck, true);
  assert.equal(airRig.body.vx, 0, 'airborne swing must not apply grounded recoil');
  assert.equal(airRig.bursts[airRig.bursts.length - 1].n, 6 + Math.round(0.5 * 6));

  // 3. Boss alive (weight 0.6)
  const bossRig = makeRig({ x: 120, grounded: true });
  const boss = reg.spawn('guardian', 148, FLOOR_Y, spawnCtx) as Guardian;
  boss.wake();
  for (let i = 0; i < 120 && boss.state !== 'idle'; i++) boss.update(DT, bossRig.world);
  bossRig.startSwing(1);
  bossRig.combat.resolveBlade([boss], bossRig.world, 0, 400);
  assert.equal(bossRig.feel.hitstop, 0.035 + 0.6 * 0.045);
  assert.equal(bossRig.bursts[bossRig.bursts.length - 1].n, 6 + Math.round(0.6 * 6));

  // 4. Killing blow (weight 1.0)
  const killRig = makeRig({ x: 120, grounded: true });
  const dyingSkel = reg.spawn('skeleton', 142, FLOOR_Y, spawnCtx)!;
  for (let i = 0; i < 40 && !dyingSkel.hurtbox(); i++) dyingSkel.update(DT, killRig.world);
  dyingSkel.hp = 1;
  killRig.startSwing(1);
  killRig.combat.resolveBlade([dyingSkel], killRig.world, 0, 400);
  assert.equal(dyingSkel.dead, true);
  assert.equal(killRig.feel.hitstop, 0.035 + 1 * 0.045);
  assert.equal(killRig.bursts[killRig.bursts.length - 1].n, 6 + Math.round(1 * 6));
});
