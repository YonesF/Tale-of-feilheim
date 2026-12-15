/**
 * Node unit tests for PlayerController (T-006, D-026).
 * Runs directly on a small TileMap with a stub PlayerHost (no browser globals)
 * and asserts exact parity with the pre-extraction values recorded in
 * tests/balance-baseline.json.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cell, PHYS, type Body, type TileMap } from '../src/game/engine/physics.ts';
import type { Action } from '../src/game/engine/core.ts';
import { BLADE, DASH, PLAYER_BODY } from '../src/game/data/player.ts';
import { CLASS_LEANS, type ClassLean } from '../src/game/data/looks.ts';
import { PlayerController, type PlayerHost, type PlayerInput } from '../src/game/systems/player.ts';
import type { Sfx } from '../src/scripts/sound.ts';

const T = 16;
const DT = 1 / 60;
const FLOOR_ROW = 12;
const FLOOR_Y = FLOOR_ROW * T;

interface BaselineShape {
  browser: {
    run: {
      base: { distance1s: number; finalVx: number };
      wanderersGrace: { distance1s: number; finalVx: number };
    };
    jump: {
      full: { heightPx: number; apexFrames: number; totalAirFrames: number };
      shortCut: { heightPx: number; apexFrames: number; totalAirFrames: number };
    };
    blade: {
      boxW: number;
      boxH: number;
      chainFrame: number;
      doneFrame: number;
    };
    dash: {
      base: DashBaseline;
      phantomSigil: DashBaseline;
      blessingOfWind: DashBaseline;
      phantomSigilAndWind: DashBaseline;
      wallBounceCooldown: number;
    };
  };
}

interface DashBaseline {
  initialVx: number;
  initialShield: number;
  durationFrames: number;
  distancePx: number;
  postDashVx: number;
  shieldFrames: number;
  cooldownAfterDash: number;
  cooldownFrames: number;
}

const BASELINE = JSON.parse(
  readFileSync(new URL('./balance-baseline.json', import.meta.url), 'utf8'),
) as BaselineShape;

/** Flat open room with solid border walls at cols 0 and 59, floor at row 12, and optional one-way ledge. */
function makeMap(ledge?: { c0: number; c1: number; row: number }): TileMap {
  const cols = 60;
  const rows = 15;
  return {
    cols,
    rows,
    size: T,
    cell(c: number, r: number): Cell {
      if (c <= 0 || c >= cols - 1 || r >= FLOOR_ROW) return Cell.Solid;
      if (ledge && r === ledge.row && c >= ledge.c0 && c <= ledge.c1) return Cell.OneWay;
      return Cell.Air;
    },
  };
}

interface StubInput extends PlayerInput {
  down: Set<Action>;
  pressed: Set<Action>;
  endFrame(): void;
}

function makeInput(): StubInput {
  const down = new Set<Action>();
  const pressed = new Set<Action>();
  return {
    down,
    pressed,
    isDown: (a) => down.has(a),
    wasPressed: (a) => pressed.has(a),
    endFrame: () => pressed.clear(),
  };
}

interface Rig {
  body: Body;
  pc: PlayerController;
  inp: StubInput;
  map: TileMap;
  sfxLog: Sfx[];
  dustCount: number;
  dashBurstCount: number;
  step(opts?: { aim?: number; locked?: boolean; stunned?: boolean; dying?: boolean; nearPresent?: boolean }): void;
}

function makeRig(opts?: {
  x?: number;
  y?: number;
  grounded?: boolean;
  coyote?: number;
  relics?: string[];
  wind?: boolean;
  map?: TileMap;
  lean?: ClassLean;
}): Rig {
  const map = opts?.map ?? makeMap();
  const relics = new Set(opts?.relics ?? []);
  const wind = opts?.wind ?? false;
  const sfxLog: Sfx[] = [];
  let dustCount = 0;
  let dashBurstCount = 0;
  const body: Body = {
    x: opts?.x ?? 120,
    y: opts?.y ?? FLOOR_Y - PLAYER_BODY.height,
    w: PLAYER_BODY.width,
    h: PLAYER_BODY.height,
    vx: 0,
    vy: 0,
    grounded: opts?.grounded ?? true,
  };
  const host: PlayerHost = {
    sfx: (name) => void sfxLog.push(name),
    landingDust: () => {
      dustCount++;
    },
    dashBurst: () => {
      dashBurstCount++;
    },
    onTriedStrike: () => {},
    onTriedDash: () => {},
    hasRelic: (id) => relics.has(id),
    hasWindBlessing: () => wind,
    ...(opts?.lean ? { lean: () => opts.lean! } : {}),
  };
  const pc = new PlayerController(body, host);
  pc.coyote = opts?.coyote ?? PHYS.coyote;
  const inp = makeInput();

  return {
    body,
    pc,
    inp,
    map,
    sfxLog,
    get dustCount() {
      return dustCount;
    },
    get dashBurstCount() {
      return dashBurstCount;
    },
    step(stepOpts = {}) {
      const locked = stepOpts.locked ?? false;
      const stunned = stepOpts.stunned ?? false;
      const dying = stepOpts.dying ?? false;
      const nearPresent = stepOpts.nearPresent ?? false;
      pc.tickTimers(DT);
      let move = 0;
      if (!locked && !stunned) {
        if (inp.isDown('left')) move -= 1;
        if (inp.isDown('right')) move += 1;
      }
      pc.stepMovement(DT, map, inp, move, nearPresent, locked, stunned, dying, stepOpts.aim);
      if (pc.advanceSwing(DT)) pc.finishSwingIfDone();
      pc.ageGhosts(DT);
      pc.updateAnimation(DT, stunned, dying, 0, false);
      inp.endFrame();
    },
  };
}

test('run speed cap and 1 s distance match the pre-extraction baseline (base and Wanderer’s Grace)', () => {
  const base = makeRig({ x: 120 });
  const startBase = base.body.x;
  base.inp.down.add('right');
  for (let i = 0; i < 60; i++) base.step();
  assert.equal(base.body.vx, BASELINE.browser.run.base.finalVx);
  assert.equal(base.body.x - startBase, BASELINE.browser.run.base.distance1s);

  const grace = makeRig({ x: 120, relics: ['wanderers-grace'] });
  const startGrace = grace.body.x;
  grace.inp.down.add('right');
  for (let i = 0; i < 60; i++) grace.step();
  assert.equal(grace.body.vx, BASELINE.browser.run.wanderersGrace.finalVx);
  assert.equal(grace.body.x - startGrace, BASELINE.browser.run.wanderersGrace.distance1s);
});

test('full jump and short-cut jump apex heights and air frames match the baseline', () => {
  const runJump = (hold: boolean) => {
    const rig = makeRig({ x: 120 });
    const startY = rig.body.y;
    let minY = startY;
    let apexFrames = 0;
    let totalAirFrames = 0;
    rig.inp.pressed.add('jump');
    if (hold) rig.inp.down.add('jump');
    for (let f = 1; f <= 120; f++) {
      rig.step();
      if (rig.body.y < minY) {
        minY = rig.body.y;
        apexFrames = f;
      }
      if (!rig.body.grounded) totalAirFrames = f;
      else if (f > 2) break;
    }
    return { heightPx: startY - minY, apexFrames, totalAirFrames, sfx: rig.sfxLog, dust: rig.dustCount };
  };

  const full = runJump(true);
  assert.equal(full.heightPx, BASELINE.browser.jump.full.heightPx);
  assert.equal(full.apexFrames, BASELINE.browser.jump.full.apexFrames);
  assert.equal(full.totalAirFrames, BASELINE.browser.jump.full.totalAirFrames);
  assert.ok(full.sfx.includes('jump') && full.sfx.includes('land'));
  assert.equal(full.dust, 1);

  const shortCut = runJump(false);
  assert.equal(shortCut.heightPx, BASELINE.browser.jump.shortCut.heightPx);
  assert.equal(shortCut.apexFrames, BASELINE.browser.jump.shortCut.apexFrames);
  assert.equal(shortCut.totalAirFrames, BASELINE.browser.jump.shortCut.totalAirFrames);
  assert.ok(full.heightPx > shortCut.heightPx);
});

test('coyote window allows jumping shortly after leaving a ledge and refuses late jumps', () => {
  const ledgeMap = makeMap({ c0: 10, c1: 14, row: 8 });
  const ledgeY = 8 * T - PLAYER_BODY.height;

  // Inside coyote window (3 airborne frames < 0.10 s = 6 frames).
  const early = makeRig({ x: 14 * T + 8, y: ledgeY, grounded: true, map: ledgeMap });
  early.inp.down.add('right');
  let air = 0;
  let jumpedEarly = false;
  for (let i = 0; i < 30; i++) {
    if (!early.body.grounded) {
      air++;
      if (air === 3) {
        early.inp.pressed.add('jump');
        early.inp.down.add('jump');
      }
    }
    early.step();
    if (early.body.vy < -200) {
      jumpedEarly = true;
      break;
    }
  }
  assert.equal(jumpedEarly, true, 'jump inside coyote window must succeed');

  // After coyote window (8 airborne frames > 0.10 s).
  const late = makeRig({ x: 14 * T + 8, y: ledgeY, grounded: true, map: ledgeMap });
  late.inp.down.add('right');
  air = 0;
  let minVyLate = 0;
  for (let i = 0; i < 25; i++) {
    if (!late.body.grounded) {
      air++;
      if (air === 8) {
        late.inp.pressed.add('jump');
        late.inp.down.add('jump');
      }
    }
    late.step();
    minVyLate = Math.min(minVyLate, late.body.vy);
  }
  assert.equal(minVyLate, 0, 'jump after coyote window expires must not fire');
});

test('jump buffer pressed shortly before landing fires as soon as the player touches down', () => {
  const rig = makeRig({ x: 120, y: FLOOR_Y - PLAYER_BODY.height - 14, grounded: false, coyote: 0 });
  rig.body.vy = 160;
  // Press jump in mid-air (buffer = 0.12 s), land within a few frames, and verify take-off.
  rig.inp.pressed.add('jump');
  rig.inp.down.add('jump');
  let launched = false;
  for (let f = 1; f <= 12; f++) {
    rig.step();
    if (rig.body.vy < -200) {
      launched = true;
      break;
    }
  }
  assert.equal(launched, true, 'buffered jump must trigger upon landing');
});

test('one air dash is allowed per airtime and refills upon landing', () => {
  const rig = makeRig({ x: 120, y: 20, grounded: false, coyote: 0 });
  rig.inp.pressed.add('dash');
  rig.step();
  assert.notEqual(rig.pc.dash, null, 'first air dash should start');
  assert.equal(rig.pc.airDash, false, 'airDash should be spent');

  // Step until the first dash and its 0.45 s cooldown have both finished while still airborne.
  for (let i = 0; i < 38; i++) rig.step();
  assert.equal(rig.body.grounded, false, 'player should still be airborne');
  assert.equal(rig.pc.dashCd, 0, 'dash cooldown should have expired');

  // Second air dash attempt must be refused while airborne.
  rig.inp.pressed.add('dash');
  rig.step();
  assert.equal(rig.pc.dash, null, 'second air dash must be refused before landing');

  // Once the player lands, airDash refills and dashing works again.
  for (let i = 0; i < 40 && !rig.body.grounded; i++) rig.step();
  assert.equal(rig.body.grounded, true);
  rig.pc.dashBuffer = 0;
  rig.pc.dash = null;
  rig.pc.dashCd = 0;
  rig.inp.pressed.add('dash');
  rig.step();
  assert.notEqual(rig.pc.dash, null, 'dash should succeed again after landing');
});

test('dash duration, distance, shield and cooldown match the baseline across Phantom Sigil and Blessing of Wind', () => {
  const measureDash = (relics: string[], wind: boolean): DashBaseline => {
    const rig = makeRig({ x: 120, relics, wind });
    const startX = rig.body.x;
    rig.inp.pressed.add('dash');
    rig.step();
    const initialVx = rig.body.vx;
    const initialShield = rig.pc.dashShield;
    let durationFrames = 1;
    let shieldFrames = rig.pc.dashShield > 0 ? 1 : 0;
    let postDashVx = 0;
    let cooldownAfterDash = 0;
    let distancePx = 0;
    let cooldownFrames = 0;
    for (let f = 2; f <= 120; f++) {
      const wasDashing = rig.pc.dash !== null;
      rig.step();
      if (rig.pc.dash !== null) durationFrames = f;
      if (wasDashing && rig.pc.dash === null) {
        distancePx = rig.body.x - startX;
        postDashVx = rig.body.vx;
        cooldownAfterDash = rig.pc.dashCd;
      }
      if (rig.pc.dashShield > 0) shieldFrames = f;
      if (rig.pc.dash === null && rig.pc.dashCd > 0) cooldownFrames++;
      if (rig.pc.dash === null && rig.pc.dashShield <= 0 && rig.pc.dashCd <= 0) break;
    }
    return {
      initialVx,
      initialShield,
      durationFrames,
      distancePx,
      postDashVx,
      shieldFrames,
      cooldownAfterDash,
      cooldownFrames,
    };
  };

  assert.deepEqual(measureDash([], false), BASELINE.browser.dash.base);
  assert.deepEqual(measureDash(['phantom-sigil'], false), BASELINE.browser.dash.phantomSigil);
  assert.deepEqual(measureDash([], true), BASELINE.browser.dash.blessingOfWind);
  assert.deepEqual(measureDash(['phantom-sigil'], true), BASELINE.browser.dash.phantomSigilAndWind);

  // Wall-bounce dash cooldown matches baseline.
  const wall = makeRig({ x: 18 });
  wall.pc.facing = -1;
  wall.inp.pressed.add('dash');
  wall.step();
  assert.equal(wall.pc.dash, null);
  assert.equal(wall.pc.dashCd, BASELINE.browser.dash.wallBounceCooldown);
});

test('blade box, swing chain window and swing completion match the baseline', () => {
  const rig = makeRig({ x: 120 });
  const box = rig.pc.bladeBox(1);
  assert.equal(box.w, BASELINE.browser.blade.boxW);
  assert.equal(box.h, BASELINE.browser.blade.boxH);

  // Measure swing completion frame.
  rig.inp.pressed.add('attack');
  let doneFrame = -1;
  for (let f = 1; f <= 30; f++) {
    rig.step();
    if (rig.pc.atk === null) {
      doneFrame = f;
      break;
    }
  }
  assert.equal(doneFrame, BASELINE.browser.blade.doneFrame);

  // Measure earliest chain frame.
  const chainRig = makeRig({ x: 120 });
  chainRig.inp.pressed.add('attack');
  chainRig.step();
  const firstAtk = chainRig.pc.atk;
  assert.notEqual(firstAtk, null);
  let chainFrame = -1;
  for (let f = 2; f <= 30; f++) {
    chainRig.inp.pressed.add('attack');
    chainRig.step();
    if (chainRig.pc.atk !== null && chainRig.pc.atk !== firstAtk) {
      chainFrame = f;
      break;
    }
  }
  assert.equal(chainFrame, BASELINE.browser.blade.chainFrame);
});

test('a jump cancels the swing tail once past activeEnd, but preserves the active swing before activeEnd', () => {
  // Jumping during the active window (before BLADE.activeEnd = 0.14 s) keeps atk alive.
  const activeRig = makeRig({ x: 120 });
  activeRig.inp.pressed.add('attack');
  for (let f = 1; f <= 4; f++) activeRig.step();
  assert.ok(activeRig.pc.atk && activeRig.pc.atk.t < BLADE.activeEnd);
  activeRig.inp.pressed.add('jump');
  activeRig.inp.down.add('jump');
  activeRig.step();
  assert.ok(activeRig.body.vy < -200, 'jump should still fire during active swing');
  assert.notEqual(activeRig.pc.atk, null, 'active swing must not be cancelled before BLADE.activeEnd');

  // Jumping in the tail (atk.t >= BLADE.activeEnd = 0.14 s) cancels atk immediately.
  const tailRig = makeRig({ x: 120 });
  tailRig.inp.pressed.add('attack');
  for (let f = 1; f <= 9; f++) tailRig.step();
  assert.ok(tailRig.pc.atk && tailRig.pc.atk.t >= BLADE.activeEnd);
  tailRig.inp.pressed.add('jump');
  tailRig.inp.down.add('jump');
  tailRig.step();
  assert.ok(tailRig.body.vy < -200, 'jump should fire during swing tail');
  assert.equal(tailRig.pc.atk, null, 'jump must cancel the swing tail once atk.t >= BLADE.activeEnd');
});

test('class leans scale the run speed and the dash cooldown; the Blade lean changes nothing (T-044)', () => {
  const run = (lean?: ClassLean) => {
    const rig = makeRig({ x: 120, lean });
    const start = rig.body.x;
    rig.inp.down.add('right');
    for (let i = 0; i < 60; i++) rig.step();
    return { vx: rig.body.vx, distance: rig.body.x - start };
  };
  const dashCooldown = (lean?: ClassLean) => {
    const rig = makeRig({ x: 120, lean });
    rig.inp.pressed.add('dash');
    rig.step();
    for (let f = 0; f < 60 && rig.pc.dash !== null; f++) rig.step();
    return rig.pc.dashCd;
  };
  assert.deepEqual(run(CLASS_LEANS.blade), run());
  assert.equal(dashCooldown(CLASS_LEANS.blade), dashCooldown());
  assert.equal(run().vx, PHYS.run);
  assert.equal(run(CLASS_LEANS.bulwark).vx, PHYS.run * 0.94);
  assert.ok(run(CLASS_LEANS.bulwark).distance < run().distance);
  assert.equal(run(CLASS_LEANS.wind).vx, PHYS.run);
  // The cooldown is set on the frame the dash ends, before any of it ticks away.
  assert.equal(dashCooldown(), DASH.cooldown);
  assert.equal(dashCooldown(CLASS_LEANS.wind), DASH.cooldown * 0.8);
  assert.equal(dashCooldown(CLASS_LEANS.bulwark), DASH.cooldown);
});

test('a full-speed reversal takes three grounded or four airborne steps without snapping to full speed', () => {
  for (const grounded of [true, false]) {
    for (const dir of [-1, 1]) {
      const r = makeRig({ grounded, y: grounded ? undefined : 100 });
      r.body.vx = dir * PHYS.run;
      r.inp.down.add(dir > 0 ? 'left' : 'right');
      for (let i = 0; i < (grounded ? 2 : 3); i++) r.step();
      assert.ok(r.body.vx * dir > 0);
      r.step();
      assert.ok(r.body.vx * dir < 0 && Math.abs(r.body.vx) < 10);
    }
  }
});

test('a forward jump buffered during a grounded dash carries speed briefly and keeps the normal cooldown', () => {
  for (const dir of [-1, 1]) {
    const r = makeRig({ x: 320 });
    r.inp.down.add(dir > 0 ? 'right' : 'left');
    r.inp.pressed.add('dash');
    r.step();
    r.inp.down.add('jump');
    r.inp.pressed.add('jump');
    while (r.pc.dash) r.step();
    assert.equal(r.body.vx * dir, PHYS.run + 60);
    assert.equal(r.body.vy, -PHYS.jump + PHYS.gravity * DT);
    assert.equal(r.pc.dashCd, DASH.cooldown);
    assert.equal(r.dashBurstCount, 2);
    for (let i = 0; i < 12; i++) r.step();
    assert.equal(r.body.vx * dir, PHYS.run);
    assert.equal(r.sfxLog.filter(s => s === 'jump').length, 1);
  }
});

test('a stopped dash jump gets no boost, and an air dash cannot jump again', () => {
  for (const grounded of [true, false]) {
    const r = makeRig({ grounded, coyote: 0, y: grounded ? undefined : 80 });
    if (!grounded) r.inp.down.add('right');
    r.inp.pressed.add('dash');
    r.inp.pressed.add('jump');
    r.inp.down.add('jump');
    do r.step(); while (r.pc.dash);
    assert.equal(r.sfxLog.includes('jump'), grounded);
    assert.equal(r.body.vx, PHYS.run);
    assert.equal(r.dashBurstCount, grounded ? 1 : 0);
  }
});

test('a rising head clears a three-pixel lip on either side but a deeper ceiling stops it', () => {
  const map = makeMap();
  const cell = map.cell;
  map.cell = (x, y) => x === 8 && y === 9 ? Cell.Solid : cell(x, y);
  for (const edge of [118, 144]) {
    for (const overlap of [3, 4]) {
      const x = edge + (edge === 118 ? overlap : -overlap);
      const r = makeRig({ map, x, y: 162, grounded: false });
      r.body.vy = -240;
      r.inp.down.add('jump');
      r.step();
      assert.equal(r.body.x, overlap === 3 ? edge : x);
      assert.equal(r.body.vy < 0, overlap === 3);
    }
  }
});

test('only a connected swing restores stride during recovery', () => {
  for (const struck of [true, false]) {
    const r = makeRig();
    r.inp.down.add('right');
    r.inp.pressed.add('attack');
    r.step();
    r.pc.atk!.struck = struck;
    for (let i = 0; i < 13; i++) r.step();
    assert.ok(r.pc.atk);
    assert.equal(r.body.vx > PHYS.run * .6, struck);
  }
});

test('cursor turns an idle player, allows backpedalling and commits the swing to its original side', () => {
  const { pc, body, inp, step } = makeRig();
  step({ aim: -1 });
  assert.equal(pc.facing, -1);
  inp.down.add('right');
  step({ aim: -1 });
  assert.ok(body.vx > 0);
  assert.equal(pc.facing, -1);
  inp.pressed.add('attack');
  step({ aim: -1 });
  assert.equal(pc.atk?.dir, -1);
  step({ aim: 1 });
  assert.equal(pc.facing, -1);
  for (let i = 0; i < 45; i++) step();
  assert.equal(pc.facing, 1);
});

test('movement directs a dash even when aiming back, and locked poses ignore the cursor', () => {
  const { pc, inp, step } = makeRig();
  step({ aim: -1, locked: true });
  assert.equal(pc.facing, 1);
  inp.down.add('right');
  inp.pressed.add('dash');
  step({ aim: -1 });
  assert.equal(pc.dash?.dir, 1);
});
