/**
 * Node unit tests for Traps (T-025, D-029).
 * Drives Traps directly with a stub TrapsHost, real PlayerCombat, real
 * PlayerController, real Feel and shared Body on a test-owned TileMap + cell grid,
 * asserting exact equality with PLAYER_HEALTH.hazards and tests/balance-baseline.json.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Cell, type Body, type TileMap } from '../src/game/engine/physics.ts';
import { Feel } from '../src/game/engine/feel.ts';
import { PLAYER_BODY, PLAYER_HEALTH } from '../src/game/data/player.ts';
import { PlayerController, type PlayerHost } from '../src/game/systems/player.ts';
import { PlayerCombat, type CombatHost } from '../src/game/systems/combat.ts';
import { Traps, type PendulumTarget, type TrapsHost } from '../src/game/systems/traps.ts';
import type { Sfx } from '../src/scripts/sound.ts';

const T = 16;
const DT = 1 / 60;
const COLS = 30;
const ROWS = 15;
const FLOOR_ROW = 12;
const FLOOR_Y = FLOOR_ROW * T;

interface BaselineShape {
  browser: {
    health: {
      baseMaxHp: number;
      hpLossOnHit: number;
      hurtInvInitial: number;
      hurtStunInitial: number;
      knockbackVx: number;
      knockbackVy: number;
      hurtHitstop: number;
    };
  };
}

const BASELINE = JSON.parse(
  readFileSync(new URL('./balance-baseline.json', import.meta.url), 'utf8'),
) as BaselineShape;

interface TrapsRig {
  body: Body;
  cells: Uint8Array;
  map: TileMap;
  pc: PlayerController;
  feel: Feel;
  combat: PlayerCombat;
  traps: Traps;
  sfxLog: Sfx[];
  stoneBursts: Array<{ x: number; y: number; n: number; speed: number; kind: 4; life: number }>;
  pitFades: Array<() => void>;
  snappedPrev: Array<{ x: number; y: number }>;
  setTime(t: number): void;
  setActive(active: boolean): void;
}

function makeRig(opts?: { x?: number; y?: number; grounded?: boolean; hp?: number }): TrapsRig {
  const cells = new Uint8Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      cells[r * COLS + c] = c === 0 || c === COLS - 1 || r >= FLOOR_ROW ? Cell.Solid : Cell.Air;
    }
  }
  const map: TileMap = {
    cols: COLS,
    rows: ROWS,
    size: T,
    cell: (c, r) => cells[r * COLS + c] as Cell,
  };

  const body: Body = {
    x: opts?.x ?? 4 * T,
    y: opts?.y ?? FLOOR_Y - PLAYER_BODY.height,
    w: PLAYER_BODY.width,
    h: PLAYER_BODY.height,
    vx: 0,
    vy: 0,
    grounded: opts?.grounded ?? true,
  };

  let time = 0;
  let active = true;
  const sfxLog: Sfx[] = [];
  const stoneBursts: TrapsRig['stoneBursts'] = [];
  const pitFades: Array<() => void> = [];
  const snappedPrev: Array<{ x: number; y: number }> = [];

  const feel = new Feel(false);
  const pcHost: PlayerHost = {
    sfx: (name) => sfxLog.push(name),
    landingDust: () => {},
    dashBurst: () => {},
    onTriedStrike: () => {},
    onTriedDash: () => {},
    hasRelic: () => false,
    hasWindBlessing: () => false,
  };
  const pc = new PlayerController(body, pcHost);

  let trapsRef!: Traps;
  const combatHost: CombatHost = {
    sfx: (name) => sfxLog.push(name),
    burst: () => {},
    flinchHud: () => {},
    hideBossBar: () => {},
    showDeathTitle: () => {},
    playerActive: () => active,
    get returning() {
      return trapsRef.returning;
    },
    hasRelic: () => false,
    tryAldricDefeat: () => false,
    strikeBreakables: () => {},
  };
  const combat = new PlayerCombat(body, pc, feel, combatHost);
  combat.hp = opts?.hp ?? BASELINE.browser.health.baseMaxHp;

  const trapsHost: TrapsHost = {
    sfx: (name) => sfxLog.push(name),
    stoneBurst: (x, y, n, speed, kind, life) => stoneBursts.push({ x, y, n, speed, kind, life }),
    get time() {
      return time;
    },
    playerActive: () => active,
    startPitFade: (onBlack) => pitFades.push(onBlack),
    snapPrev: (x, y) => snappedPrev.push({ x, y }),
  };
  const traps = new Traps(body, combat, T, trapsHost);
  trapsRef = traps;

  return {
    body,
    cells,
    map,
    pc,
    feel,
    combat,
    traps,
    sfxLog,
    stoneBursts,
    pitFades,
    snappedPrev,
    setTime: (t: number) => {
      time = t;
    },
    setActive: (v: boolean) => {
      active = v;
    },
  };
}

test('spikePhase() follows the 2.4 s cycle, exact 1.1 / 1.5 / 2.3 boundaries and 0.04 s column stagger', () => {
  const rig = makeRig();
  const phaseAt = (t: number, c = 0) => {
    rig.setTime(t);
    return rig.traps.spikePhase(c);
  };

  assert.equal(phaseAt(0), 0);
  assert.equal(phaseAt(1.0999), 0);
  assert.equal(phaseAt(1.1), 1);
  assert.equal(phaseAt(1.4999), 1);
  assert.equal(phaseAt(1.5), 2);
  assert.equal(phaseAt(2.2999), 2);
  assert.equal(phaseAt(2.3), 1);
  assert.equal(phaseAt(2.3999), 1);
  assert.equal(phaseAt(2.4), 0);
  assert.equal(phaseAt(3.9), 2);

  // 0.04 s stagger per column
  assert.equal(phaseAt(1.46, 0), 1);
  assert.equal(phaseAt(1.46, 1), 2);
  assert.equal(phaseAt(1.46, 20), 2);
  assert.equal(phaseAt(1.46, 21), 1);
  assert.equal(phaseAt(1.46, 24), 0);
});

test('timed spikes stay safe in phases 0 and 1, hurt and bounce in phase 2 after damage, and respect vulnerability', () => {
  const rig = makeRig({ x: 5 * T + 2, y: FLOOR_Y - PLAYER_BODY.height });
  rig.traps.addSpike(5, 11, true);

  // Phase 0 (0.2 + 5*0.04 = 0.4)
  rig.setTime(0.2);
  rig.traps.updateHazards([]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp);
  assert.equal(rig.body.vy, 0);

  // Phase 1 rising (1.0 + 0.2 = 1.2) and retracting (2.15 + 0.2 = 2.35)
  rig.setTime(1.0);
  rig.traps.updateHazards([]);
  rig.setTime(2.15);
  rig.traps.updateHazards([]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp);
  assert.equal(rig.body.vy, 0);

  // Phase 2 (1.5 + 0.2 = 1.7): hurts by spikeDamage and overrides vy to -timedSpikeBounceVy AFTER knockback
  rig.setTime(1.5);
  rig.traps.updateHazards([]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.spikeDamage);
  assert.equal(PLAYER_HEALTH.hazards.spikeDamage, BASELINE.browser.health.hpLossOnHit);
  assert.equal(rig.combat.inv, BASELINE.browser.health.hurtInvInitial);
  assert.equal(rig.combat.hurtT, BASELINE.browser.health.hurtStunInitial);
  assert.equal(rig.feel.hitstop, BASELINE.browser.health.hurtHitstop);
  assert.equal(rig.body.vy, -PLAYER_HEALTH.hazards.timedSpikeBounceVy);
  assert.notEqual(rig.body.vy, BASELINE.browser.health.knockbackVy, 'timed spike bounce overwrites hurt knockback vy');
  assert.equal(rig.pitFades.length, 0);

  // Still invulnerable: no second hit, vy untouched
  rig.body.vy = 0;
  rig.traps.updateHazards([]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.spikeDamage);
  assert.equal(rig.body.vy, 0);

  // Dash shield up with inv = 0: not vulnerable -> nothing happens
  rig.combat.inv = 0;
  rig.pc.dashShield = 0.1;
  rig.traps.updateHazards([]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.spikeDamage);
  assert.equal(rig.body.vy, 0);
});

test('spike pits damage and return, return without damage when invulnerable, kill without return at 1 heart, and ignore dash shield', () => {
  // 1) Full health: damage + pitReturn
  const rig = makeRig({ x: 5 * T + 2, y: FLOOR_Y - PLAYER_BODY.height });
  rig.traps.addSpike(5, 11, false);
  rig.traps.updateHazards([]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.spikeDamage);
  assert.equal(rig.combat.inv, BASELINE.browser.health.hurtInvInitial);
  assert.equal(rig.traps.returning, true);
  assert.equal(rig.pitFades.length, 1);

  // 2) Invulnerable: 0 damage, STILL triggers pitReturn
  rig.traps.returning = false;
  const hpAfterFirst = rig.combat.hp;
  rig.traps.updateHazards([]);
  assert.equal(rig.combat.hp, hpAfterFirst);
  assert.equal(rig.traps.returning, true);
  assert.equal(rig.pitFades.length, 2);

  // 3) Lethal at 1 heart: death without pitReturn
  const lethal = makeRig({ x: 5 * T + 2, y: FLOOR_Y - PLAYER_BODY.height, hp: 1 });
  lethal.traps.addSpike(5, 11, false);
  lethal.traps.updateHazards([]);
  assert.equal(lethal.combat.hp, 0);
  assert.notEqual(lethal.combat.dying, null);
  assert.equal(lethal.traps.returning, false);
  assert.equal(lethal.pitFades.length, 0);

  // 4) Dash shield up and inv = 0: nothing happens
  const shielded = makeRig({ x: 5 * T + 2, y: FLOOR_Y - PLAYER_BODY.height });
  shielded.traps.addSpike(5, 11, false);
  shielded.pc.dashShield = 0.1;
  shielded.combat.inv = 0;
  shielded.traps.updateHazards([]);
  assert.equal(shielded.combat.hp, BASELINE.browser.health.baseMaxHp);
  assert.equal(shielded.traps.returning, false);
  assert.equal(shielded.pitFades.length, 0);

  // 5) Spike box edges: { x: c*T + 2, y: r*T + 8, w: T - 4, h: 8 } = [82, 94] x [184, 192] for (5, 11).
  // Player hurtBox is [p.x + 1, p.x + 9] x [p.y + 3, p.y + 22]. Pin each edge 1 px outside vs 1 px inside.
  const spikeHits = (x: number, y: number): boolean => {
    const r = makeRig({ x, y });
    r.traps.addSpike(5, 11, false);
    r.traps.updateHazards([]);
    return r.pitFades.length === 1 && r.combat.hp === BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.spikeDamage;
  };
  assert.equal(spikeHits(73, 168), false, 'left edge: hurtBox right (82) touching spike left (82) misses');
  assert.equal(spikeHits(74, 168), true, 'left edge: hurtBox right (83) 1 px inside spike left (82) hits');
  assert.equal(spikeHits(93, 168), false, 'right edge: hurtBox left (94) touching spike right (94) misses');
  assert.equal(spikeHits(92, 168), true, 'right edge: hurtBox left (93) 1 px inside spike right (94) hits');
  assert.equal(spikeHits(83, 162), false, 'top edge: hurtBox bottom (184) touching spike top (184) misses');
  assert.equal(spikeHits(83, 163), true, 'top edge: hurtBox bottom (185) 1 px inside spike top (184) hits');
  assert.equal(spikeHits(83, 189), false, 'bottom edge: hurtBox top (192) touching spike bottom (192) misses');
  assert.equal(spikeHits(83, 188), true, 'bottom edge: hurtBox top (191) 1 px inside spike bottom (192) hits');
});

test('first overlapping spike ends the loop on a small map where a timed spike sits next to a pit', () => {
  // Timed spike at col 5 (x in [82, 94]), pit spike at col 6 (x in [98, 110]).
  // Player at x = 92 has hurtBox x in [93, 101], overlapping BOTH spikes simultaneously.
  const rig = makeRig({ x: 92, y: FLOOR_Y - PLAYER_BODY.height });
  rig.traps.addSpike(5, 11, true);
  rig.traps.addSpike(6, 11, false);

  // Timed spike bared (phase 2) & player vulnerable -> timed spike hits & breaks before pit is checked
  rig.setTime(1.5);
  rig.traps.updateHazards([]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.spikeDamage);
  assert.equal(rig.body.vy, -PLAYER_HEALTH.hazards.timedSpikeBounceVy);
  assert.equal(rig.traps.returning, false, 'pit spike was not reached after timed spike broke loop');

  // Timed spike still bared while player is invulnerable -> STILL overlaps and breaks without triggering adjacent pit
  rig.traps.updateHazards([]);
  assert.equal(rig.traps.returning, false, 'overlapping bared timed spike breaks loop even when not hurting');

  // Timed spike sheathed (phase 0) -> skipped by continue, so adjacent pit IS reached and triggers pitReturn (while invulnerable)
  rig.setTime(0.2);
  rig.traps.updateHazards([]);
  assert.equal(rig.traps.returning, true, 'sheathed timed spike continues to the pit spike');
  assert.equal(rig.pitFades.length, 1);
});

test('hazard gate skips spikes and pendulums while !playerActive() or returning', () => {
  const rig = makeRig({ x: 5 * T + 2, y: FLOOR_Y - PLAYER_BODY.height });
  rig.traps.addSpike(5, 11, false);
  const blade: PendulumTarget = { kind: 'blade', x: rig.body.x + 5, y: rig.body.y - 78, len: 80, amp: 0, period: 2, offset: 0 };

  // Give inv > 0 over a pit spike so pitReturn() WOULD fire in either gated state if updateHazards() lacked its gate.
  rig.combat.inv = 0.5;
  rig.setActive(false);
  rig.traps.updateHazards([blade]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp);
  assert.equal(rig.traps.returning, false, '!playerActive() blocks pitReturn even when inv > 0');
  assert.equal(rig.pitFades.length, 0);

  rig.setActive(true);
  rig.traps.returning = true;
  rig.traps.updateHazards([blade]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp);
  assert.equal(rig.pitFades.length, 0, 'returning blocks pitReturn even when inv > 0');

  // Lifting both gates with inv > 0 still active proves the pit return actually fires when ungated.
  rig.traps.returning = false;
  rig.traps.updateHazards([blade]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp);
  assert.equal(rig.traps.returning, true);
  assert.equal(rig.pitFades.length, 1);

  // Ungated and vulnerable (inv = 0): pit damages and returns.
  rig.traps.returning = false;
  rig.combat.inv = 0;
  rig.traps.updateHazards([blade]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.spikeDamage);
  assert.equal(rig.pitFades.length, 2);
});

test('crumbling slabs crack with partner (1-frame order offset), fall after 0.5 s and return after 3 s once unblocked', () => {
  const rig = makeRig();
  // Pair A at (4,10)-(5,10) and Pair B at (8,10)-(9,10) in tile order
  for (const c of [4, 5, 8, 9]) {
    rig.cells[10 * COLS + c] = Cell.OneWay;
    rig.traps.addCrumble(c, 10);
  }
  const [s4, s5, s8, s9] = rig.traps.crumbles;

  // Step onto LEFT half (4, 10): partner (5, 10) is later in array so gets t += DT on same frame
  rig.body.x = 4 * T + 3;
  rig.body.y = 10 * T - rig.body.h;
  rig.body.grounded = true;
  rig.traps.updateSlabs(DT, rig.map, rig.cells);
  assert.equal(s4.state, 1);
  assert.equal(s5.state, 1);
  assert.equal(s4.t, 0);
  assert.equal(s5.t, DT, 'partner later in array advances by DT on the same frame');
  assert.equal(rig.sfxLog.filter((s) => s === 'crumble').length, 1, 'partner cracks silently');

  // Step onto RIGHT half (9, 10): partner (8, 10) was already visited earlier, so both end the frame at t = 0
  rig.body.x = 9 * T + 3;
  rig.body.y = 10 * T - rig.body.h;
  rig.traps.updateSlabs(DT, rig.map, rig.cells);
  assert.equal(s8.state, 1);
  assert.equal(s9.state, 1);
  assert.equal(s8.t, 0, 'partner earlier in array stays at t = 0 until next frame');
  assert.equal(s9.t, 0);
  assert.equal(rig.sfxLog.filter((s) => s === 'crumble').length, 2);

  // Move player away; advance s4 up to t = 0.5 (not fallen yet), then one tiny step past 0.5 -> falls!
  rig.body.x = 2 * T;
  rig.body.y = FLOOR_Y - rig.body.h;
  s4.t = 0.45;
  rig.traps.updateSlabs(0.05, rig.map, rig.cells);
  assert.equal(s4.state, 1, 'at exact t = 0.5 slab has not fallen yet (strict > 0.5)');
  assert.equal(rig.cells[10 * COLS + 4], Cell.OneWay);

  rig.stoneBursts.length = 0;
  rig.traps.updateSlabs(DT, rig.map, rig.cells);
  assert.equal(s4.state, 2);
  assert.equal(s4.t, 0);
  assert.equal(rig.cells[10 * COLS + 4], Cell.Air);
  const burst4 = rig.stoneBursts.find((b) => b.x === 4 * T + 8 && b.y === 10 * T + 4);
  assert.deepEqual(burst4, { x: 4 * T + 8, y: 10 * T + 4, n: 6, speed: 50, kind: 4, life: 0.8 });

  // Unblocked fallen slab stays fallen at exact t = 3 (strict > 3), then returns on the next step
  s4.t = 3;
  rig.traps.updateSlabs(0, rig.map, rig.cells);
  assert.equal(s4.state, 2, 'unblocked fallen slab stays fallen at exact t = 3');
  assert.equal(s4.t, 3);
  assert.equal(rig.cells[10 * COLS + 4], Cell.Air);

  rig.traps.updateSlabs(DT, rig.map, rig.cells);
  assert.equal(s4.state, 0, 'unblocked fallen slab returns on the first step past t = 3');
  assert.equal(s4.t, 0);
  assert.equal(rig.cells[10 * COLS + 4], Cell.OneWay);

  // Let partner s5 fall naturally, then block s5 by overlapping its top 8 px (y in [160, 168]) past t = 3 s
  s5.t = 0.5;
  rig.traps.updateSlabs(DT, rig.map, rig.cells);
  assert.equal(s5.state, 2);
  assert.equal(rig.cells[10 * COLS + 5], Cell.Air);

  s5.t = 2.99;
  rig.body.x = 5 * T + 3;
  rig.body.y = 10 * T + 4; // y = 164 < 168 and y + 22 = 186 > 160 -> blocked!
  rig.traps.updateSlabs(DT, rig.map, rig.cells);
  assert.equal(s5.state, 2, 'blocked slab stays fallen past 3 s');
  assert.ok(s5.t > 3, 't keeps growing while blocked');
  assert.equal(rig.cells[10 * COLS + 5], Cell.Air);

  // Clear the top 8 px (y = 10*T + 8 = 168 -> not < 168): returns immediately on the very first clear frame
  rig.body.y = 10 * T + 8;
  rig.traps.updateSlabs(DT, rig.map, rig.cells);
  assert.equal(s5.state, 0);
  assert.equal(s5.t, 0);
  assert.equal(rig.cells[10 * COLS + 5], Cell.OneWay);
});

test('pendulums compute head with/without defaults, enforce 140 px reach, exact hit radius, vulnerability and knockback direction', () => {
  const rig = makeRig();

  // Defaults: amp = 0.8, period = 2, offset = 0, len = 80 (+8 = 88)
  const defBlade: PendulumTarget = { kind: 'blade', x: 200, y: 30 };
  rig.setTime(0);
  assert.deepEqual(rig.traps.bladeHead(defBlade), [200, 118, 0]);
  rig.setTime(0.5);
  const [hxDef, hyDef, aDef] = rig.traps.bladeHead(defBlade);
  assert.ok(Math.abs(aDef - 0.8) < 1e-12);
  assert.ok(Math.abs(hxDef - (200 + Math.sin(0.8) * 88)) < 1e-12);
  assert.ok(Math.abs(hyDef - (30 + Math.cos(0.8) * 88)) < 1e-12);

  // Explicit parameters (crypt pendulum)
  const customBlade: PendulumTarget = { kind: 'blade', x: 960, y: 30, len: 92, amp: 0.85, period: 2.2, offset: 0.25 };
  rig.setTime(0);
  const [hxC, hyC, aC] = rig.traps.bladeHead(customBlade);
  assert.ok(Math.abs(aC - 0.85) < 1e-12);
  assert.ok(Math.abs(hxC - (960 + Math.sin(0.85) * 100)) < 1e-12);
  assert.ok(Math.abs(hyC - (30 + Math.cos(0.85) * 100)) < 1e-12);

  // 140 px horizontal reach gate on a long pendulum (head reaches x = 100 + 208 = 308 at t = 1)
  const longBlade: PendulumTarget = { kind: 'blade', x: 100, y: 120, len: 200, amp: Math.PI / 2, period: 4, offset: 0 };
  rig.setTime(1);
  // Head is at (308, 120). Place player at x = 303 (|100 - 303| = 203 > 140) right on top of the head -> skipped!
  rig.body.x = 303;
  rig.body.y = 110;
  rig.traps.updateHazards([longBlade]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp, 'pendulum beyond 140 px of p.x is skipped');
  // Now use a blade with len = 135 (head reaches x = 100 + 143 = 243) and player at x = 240 (|100 - 240| = 140 <= 140) -> HITS!
  const reachBlade: PendulumTarget = { kind: 'blade', x: 100, y: 120, len: 135, amp: Math.PI / 2, period: 4, offset: 0 };
  rig.body.x = 240;
  rig.body.y = 110;
  rig.traps.updateHazards([reachBlade]);
  assert.equal(rig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.pendulumDamage);

  // Hit radius boundary: dist === pendulumHitRadius (9) misses; dist = 8.9 hits
  const radRig = makeRig();
  const r = PLAYER_HEALTH.hazards.pendulumHitRadius;
  const b: PendulumTarget = { kind: 'blade', x: 200, y: 30, len: 92, amp: 0.85, period: 2.2, offset: 0 };
  radRig.setTime(0); // head at (200, 130)
  radRig.body.y = 120; // hurtBox y in [123, 142], contains 130
  radRig.body.x = 200 + r - 1; // hurtBox.x = 200 + r -> exact dist = r (strict < misses)
  radRig.traps.updateHazards([b]);
  assert.equal(radRig.combat.hp, BASELINE.browser.health.baseMaxHp, 'exact distance === pendulumHitRadius misses');

  radRig.body.x = 200 + r - 1.1; // hurtBox.x = 200 + r - 0.1 -> dist = r - 0.1 < r (hits!)
  radRig.traps.updateHazards([b]);
  assert.equal(radRig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.pendulumDamage);
  assert.equal(radRig.body.vx, BASELINE.browser.health.knockbackVx, 'rightward swing (cos > 0) knocks player right');

  // Vulnerable gate: inv > 0 refuses hit
  const hpAfterRight = radRig.combat.hp;
  radRig.traps.updateHazards([b]);
  assert.equal(radRig.combat.hp, hpAfterRight);

  // Leftward swing (t = period / 2 = 1.1 -> cos(pi) = -1, moving = -1, source = hx + 20) -> knocks player LEFT
  const leftRig = makeRig({ x: 195, y: 120 });
  leftRig.setTime(1.1);
  leftRig.traps.updateHazards([b]);
  assert.equal(leftRig.combat.hp, BASELINE.browser.health.baseMaxHp - PLAYER_HEALTH.hazards.pendulumDamage);
  assert.equal(leftRig.body.vx, -BASELINE.browser.health.knockbackVx, 'leftward swing (cos < 0) knocks player left');

  // Exact apex (t = period / 4 = 0.55 -> cos(pi/2) ~ 0): moving falls back to +1 via `|| 1` when cos === 0
  const apexRig = makeRig({ x: 200 + Math.sin(0.85) * 100 - 5, y: 30 + Math.cos(0.85) * 100 - 10 });
  // Use period = 4, t = 0, offset = 0.25 with Math.cos(Math.PI / 2) or exact zero-cos check via period=4, t=1 -> sin(pi/2)=1
  // With exact amp = 0 and offset = 0.25, Math.cos(Math.PI/2) is tiny positive (~6e-17) so Math.sign is +1 either way -> pushes right
  apexRig.setTime(0.55);
  apexRig.traps.updateHazards([b]);
  assert.equal(apexRig.body.vx, BASELINE.browser.health.knockbackVx);
});

test('landing on the solid bottom of a spike pit cannot replace the return point', () => {
  for (const x of [5 * T - 6, 6 * T + 2, 8 * T - 4]) {
    const rig = makeRig({ x: 3 * T, grounded: true });
    for (let c = 5; c < 8; c++) rig.traps.addSpike(c, FLOOR_ROW - 1, false);
    rig.traps.recordSafeFooting(rig.map, rig.cells);
    const ledge = { ...rig.traps.safe };
    rig.body.x = x;
    // Movement grounds the player before the hazard pass, even during dash immunity.
    rig.pc.dashShield = .1;
    rig.traps.recordSafeFooting(rig.map, rig.cells);
    rig.traps.updateHazards([]);
    assert.deepEqual(rig.traps.safe, ledge);
    rig.pc.dashShield = 0;
    rig.traps.recordSafeFooting(rig.map, rig.cells);
    rig.traps.updateHazards([]);
    assert.equal(rig.pitFades.length, 1);
    rig.pitFades[0]();
    assert.equal(rig.body.x, ledge.x);
    assert.equal(rig.body.y, ledge.y);
    rig.traps.updateHazards([]);
    assert.equal(rig.pitFades.length, 1, 'no second return while invulnerable');
  }
});

test('footing dug away from under the return point sends a pit return back to the entry instead (BUG-007)', () => {
  const rig = makeRig({ x: 3 * T, grounded: true });
  rig.traps.setSafeOnEnter(T + 2, FLOOR_Y - PLAYER_BODY.height);
  const entry = { ...rig.traps.safe };
  // A block set down as a bridge: the wanderer stands on it, so it becomes the return point.
  rig.body.x = 6 * T + 2;
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  const bridge = { ...rig.traps.safe };
  assert.equal(bridge.x, 6 * T + 2);
  // Tiles elsewhere, or beside the footing, change nothing.
  rig.traps.tileChanged(2, FLOOR_ROW);
  rig.traps.tileChanged(8, FLOOR_ROW);
  rig.traps.tileChanged(6, FLOOR_ROW + 1);
  assert.deepEqual(rig.traps.safe, bridge);
  // Dug from under the feet: the next return goes back to the entry.
  rig.cells[FLOOR_ROW * COLS + 6] = Cell.Air;
  rig.traps.tileChanged(6, FLOOR_ROW);
  assert.deepEqual(rig.traps.safe, entry);
  // A block set down where the body would stand counts as well.
  rig.body.x = 3 * T + 2;
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  rig.traps.tileChanged(3, FLOOR_ROW - 1);
  assert.deepEqual(rig.traps.safe, entry);
  rig.traps.addSpike(6, FLOOR_ROW + 1, false);
  rig.traps.pitReturn();
  rig.pitFades[0]();
  assert.equal(rig.body.x, entry.x);
  assert.equal(rig.body.y, entry.y);
});

test('retracted spikes are unsafe for returns, but the floor next to them is safe', () => {
  const rig = makeRig({ x: 5 * T - PLAYER_BODY.width, grounded: true });
  rig.traps.addSpike(5, FLOOR_ROW - 1, true);
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.equal(rig.traps.safe.x, rig.body.x);
  rig.body.x = 5 * T;
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.equal(rig.traps.safe.x, 5 * T - PLAYER_BODY.width);
  rig.body.x = 6 * T;
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.equal(rig.traps.safe.x, rig.body.x);
});

test('safe footing records only when grounded on two Solid cells, mutating safe in place', () => {
  const rig = makeRig({ x: 4 * T + 2, y: FLOOR_Y - PLAYER_BODY.height, grounded: true });
  // Make col 6 Air (pit edge after col 5) and col 8 OneWay
  rig.cells[FLOOR_ROW * COLS + 6] = Cell.Air;
  rig.cells[FLOOR_ROW * COLS + 8] = Cell.OneWay;
  const safeObj = rig.traps.safe;

  // 1) Two Solid cells -> updates safe in place
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.equal(rig.traps.safe, safeObj, 'mutates safe object in place');
  assert.deepEqual(rig.traps.safe, { x: 4 * T + 2, y: FLOOR_Y - PLAYER_BODY.height });
  const saved = { ...rig.traps.safe };

  // 2) Half over edge (left foot col 5 Solid, right foot col 6 Air) -> refused
  rig.body.x = 5 * T + 10; // x+1 = 91 (col 5), x+9 = 99 (col 6)
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.deepEqual(rig.traps.safe, saved);

  // 3) On OneWay cell (col 8) -> refused
  rig.body.x = 8 * T + 2;
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.deepEqual(rig.traps.safe, saved);

  // 4) Airborne above Solid cells -> refused
  rig.body.x = 3 * T + 2;
  rig.body.grounded = false;
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.deepEqual(rig.traps.safe, saved);

  // 5) Grounded on Solid cells while returning -> refused
  rig.body.grounded = true;
  rig.traps.returning = true;
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.deepEqual(rig.traps.safe, saved);

  // 6) Grounded on Solid cells while dying -> refused
  rig.traps.returning = false;
  rig.combat.dying = { t: 0 };
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.deepEqual(rig.traps.safe, saved);

  // 7) Below map bottom (row >= map.rows) -> refused safely
  rig.combat.dying = null;
  rig.body.y = ROWS * T;
  rig.traps.recordSafeFooting(rig.map, rig.cells);
  assert.deepEqual(rig.traps.safe, saved);
});

test('pitReturn() sets returning, starts fade via host, reads safe live on callback, zeroes velocity, snaps prev and clears returning', () => {
  const rig = makeRig({ x: 10 * T, y: 13 * T });
  rig.body.vx = 120;
  rig.body.vy = 210;
  rig.traps.setSafeOnEnter(3 * T, FLOOR_Y - PLAYER_BODY.height);
  const initialSafeObj = rig.traps.safe;

  rig.traps.pitReturn();
  assert.equal(rig.traps.returning, true);
  assert.equal(rig.pitFades.length, 1);
  // Not teleported until fade reaches black
  assert.equal(rig.body.x, 10 * T);
  assert.equal(rig.snappedPrev.length, 0);

  // Mutate safe before callback runs: callback must read safe live at invocation time
  initialSafeObj.x = 5 * T + 4;
  initialSafeObj.y = FLOOR_Y - PLAYER_BODY.height - 16;
  rig.pitFades[0]();

  assert.equal(rig.body.x, 5 * T + 4);
  assert.equal(rig.body.y, FLOOR_Y - PLAYER_BODY.height - 16);
  assert.equal(rig.body.vx, 0);
  assert.equal(rig.body.vy, 0);
  assert.deepEqual(rig.snappedPrev, [{ x: 5 * T + 4, y: FLOOR_Y - PLAYER_BODY.height - 16 }]);
  assert.equal(rig.traps.returning, false);
});
