/**
 * Pin tests for balance data tables in src/game/data/ (T-004).
 * Ensures every extracted balance value stays unchanged and every table is
 * deeply frozen so logic cannot mutate shared data at runtime.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHYS as PHYSICS_PHYS } from '../src/game/engine/physics.ts';
import { BLADE, DASH, PHYS, PLAYER_BODY, PLAYER_HEALTH, PLAYER_MOVEMENT } from '../src/game/data/player.ts';
import { BLESSINGS, BLESSING_LIST, RELICS, RELIC_IDS } from '../src/game/data/relics.ts';
import { DROPS } from '../src/game/data/drops.ts';
import { CROW, DUMMY, GUARDIAN, SKELETON } from '../src/game/data/feilheim.ts';

function assertDeepFrozen(value: unknown, label: string): void {
  if (typeof value !== 'object' || value === null) return;
  assert.ok(Object.isFrozen(value), `${label} must be frozen`);
  for (const [key, child] of Object.entries(value)) {
    assertDeepFrozen(child, `${label}.${key}`);
  }
}

test('player movement, blade, dash and health tables match the original values and are deep-frozen', () => {
  assert.strictEqual(PHYSICS_PHYS, PHYS);
  assertDeepFrozen(PHYS, 'PHYS');
  assertDeepFrozen(PLAYER_BODY, 'PLAYER_BODY');
  assertDeepFrozen(PLAYER_MOVEMENT, 'PLAYER_MOVEMENT');
  assertDeepFrozen(BLADE, 'BLADE');
  assertDeepFrozen(DASH, 'DASH');
  assertDeepFrozen(PLAYER_HEALTH, 'PLAYER_HEALTH');

  assert.deepEqual(PHYS, {
    gravity: 900,
    maxFall: 360,
    run: 92,
    accel: 900,
    decel: 1300,
    airControl: 0.65,
    jump: 282,
    jumpCut: 110,
    coyote: 0.1,
    buffer: 0.12,
  });

  assert.deepEqual(PLAYER_BODY, {
    width: 10,
    height: 22,
    hurtInsetX: 1,
    hurtInsetTop: 3,
  });

  assert.deepEqual(PLAYER_MOVEMENT, {
    attackSlowFactor: 0.35,
    airDecelFactor: 0.4,
    stunDecelFactor: 0.35,
    fallGravityMultiplier: 1.35,
    apexGravityMultiplier: 0.55,
    apexVyThreshold: 45,
  });

  assert.deepEqual(BLADE, {
    activeStart: 0.05,
    activeEnd: 0.14,
    chainAt: 0.2,
    doneAt: 0.27,
    buffer: 0.16,
    damage: 1,
    box: { offsetX: 1, leftOffsetX: 31, offsetY: -5, width: 30, height: 27 },
    groundedRecoilVx: 30,
    crackedWallHits: 3,
  });

  assert.deepEqual(DASH, {
    duration: 0.16,
    speed: 265,
    cooldown: 0.45,
    wallBounceCooldown: 0.3,
    shieldExtra: 0.04,
    buffer: 0.12,
  });

  assert.deepEqual(PLAYER_HEALTH, {
    baseMaxHearts: 5,
    invulnerableDuration: 1.0,
    hurtStunDuration: 0.24,
    knockbackVx: 150,
    knockbackVy: 170,
    shoveRange: 90,
    shoveUpFactor: 0.55,
    shoveStunDuration: 0.3,
    flaskHeal: 2,
    respawnDelay: 2.3,
    shrineRestDuration: 1.1,
    hazards: {
      spikeDamage: 1,
      timedSpikeBounceVy: 230,
      pendulumDamage: 1,
      pendulumHitRadius: 9,
    },
  });
});

test('relics and blessings tables match the original values, texts and order and are deep-frozen', () => {
  assertDeepFrozen(RELICS, 'RELICS');
  assertDeepFrozen(RELIC_IDS, 'RELIC_IDS');
  assertDeepFrozen(BLESSINGS, 'BLESSINGS');
  assertDeepFrozen(BLESSING_LIST, 'BLESSING_LIST');

  assert.deepEqual(RELIC_IDS, ['emberheart', 'phantom-sigil', 'bloodstone', 'wanderers-grace']);
  assert.deepEqual(RELICS, {
    emberheart: {
      name: 'Emberheart',
      text: 'Your heart burns brighter — one more heart.',
      extraHearts: 1,
    },
    'phantom-sigil': {
      name: 'Phantom Sigil',
      text: 'Your dash recovers faster and shields you longer.',
      dashCooldown: 0.28,
      dashShieldExtra: 0.12,
    },
    bloodstone: {
      name: 'Bloodstone',
      text: 'Your blade bites deeper — double damage.',
      bladeDamage: 2,
    },
    'wanderers-grace': {
      name: 'Wanderer’s Grace',
      text: 'You move faster on your feet.',
      runMultiplier: 1.15,
    },
  });

  assert.deepEqual(BLESSINGS, {
    ward: {
      id: 'ward',
      name: 'Blessing of Embers',
      text: 'A warding heart shields you on this descent.',
      wardHearts: 1,
    },
    wind: {
      id: 'wind',
      name: 'Blessing of Wind',
      text: 'Your dash recovers twice as fast on this descent.',
      dashCooldownMultiplier: 0.5,
    },
    souls: {
      id: 'souls',
      name: 'Blessing of Souls',
      text: 'Fallen foes leave twice the souls on this descent.',
      soulDropMultiplier: 2,
    },
  });
  assert.deepEqual(
    BLESSING_LIST.map((b) => b.id),
    ['ward', 'wind', 'souls'],
  );
});

test('Feilheim foes, Guardian and drops tables match the original values and are deep-frozen', () => {
  assertDeepFrozen(SKELETON, 'SKELETON');
  assertDeepFrozen(CROW, 'CROW');
  assertDeepFrozen(GUARDIAN, 'GUARDIAN');
  assertDeepFrozen(DUMMY, 'DUMMY');
  assertDeepFrozen(DROPS, 'DROPS');

  assert.deepEqual(SKELETON, {
    hp: 3,
    damage: 1,
    body: { width: 10, height: 24, hurtPadX: 1, hurtInsetTop: 2 },
    attackBox: { activeDuration: 0.16, offsetX: 1, leftOffsetX: 15, offsetY: -20, width: 14, height: 16 },
    detection: { wakeRangeX: 80, seeRangeX: 120, rangeY: 48, loseSightDuration: 2.5 },
    movement: { patrolSpeed: 16, patrolRadius: 40, chaseSpeed: 34, chaseStopDist: 20, frictionRate: 9 },
    rise: { hittableAt: 0.35, duration: 0.9 },
    attack: {
      rangeX: 30,
      rangeY: 26,
      windupDuration: 0.5,
      lungeDuration: 0.12,
      lungeSpeed: 140,
      strikeDuration: 0.24,
      recoverDuration: 0.6,
      cooldown: 0.8,
    },
    hit: { hurtDuration: 0.3, knockbackVx: 110, deathKnockbackVx: 60, poiseCooldown: 0.9, dyingDuration: 3.6 },
    drops: { soulsMin: 3, soulsSpan: 3, flaskChance: 0.25 },
  });

  assert.deepEqual(CROW, {
    hp: 1,
    damage: 1,
    roamTiles: 7,
    hurtbox: { halfWidth: 7, height: 11, width: 14 },
    attackBox: { halfWidth: 5, offsetY: -9, width: 10, height: 8 },
    detection: { rangeX: 92, rangeYAbove: -24, rangeYBelow: 140 },
    takeoff: { vx: 30, vy: -75, duration: 0.4 },
    hover: {
      waitMin: 1.2,
      waitSpan: 1,
      postRecoverWaitMin: 1.1,
      postRecoverWaitSpan: 1.1,
      offsetX: 44,
      offsetY: -46,
      steerRate: 4,
      pullGain: 2.6,
      leashPadding: 40,
      minY: 28,
    },
    dive: { telegraphDuration: 0.5, telegraphDampRate: 8, speed: 185, maxDuration: 0.9 },
    recover: { bounceVxFactor: 0.25, bounceVy: -70, targetVy: -45, liftRate: 3, dampRate: 2, duration: 0.75 },
    death: { knockbackVx: 70, knockbackVy: -60, gravity: 520, maxFall: 260, duration: 1.4 },
    drops: { soulsMin: 1, soulsSpan: 2, flaskChance: 0.1 },
  });

  assert.deepEqual(GUARDIAN, {
    hp: 24,
    phase2HpDivisor: 2,
    body: { width: 22, height: 44, hurtInsetTop: 4 },
    damage: { sweep: 1, slam: 2, charge: 2 },
    phase2: { tempoMultiplier: 0.78, roarDuration: 1.1, roarShoveForce: 220 },
    riseDuration: 1.5,
    dyingDuration: 1.7,
    idleDuration: 0.55,
    walk: { speedP1: 27, speedP2: 36, stopRange: 66, maxDuration: 1.8 },
    ai: {
      chargeRange: 120,
      chargeChanceAtRange: 0.6,
      sweepRange: 44,
      sweepChanceP1: 0.4,
      sweepChanceP2: 0.55,
      slamRange: 70,
      sweepAtSlamRangeChanceP2: 0.3,
      maxConsecutiveRepeats: 2,
    },
    slam: {
      windupDuration: 0.75,
      activeDuration: 0.14,
      stateDuration: 0.16,
      recoverDuration: 1.05,
      recoverP2Multiplier: 0.85,
      box: { offsetX: 2, leftOffsetX: 35, offsetY: -36, width: 33, height: 36 },
    },
    charge: {
      windupDuration: 0.7,
      speedP1: 215,
      speedP2: 235,
      maxDuration: 2.6,
      wallCheckGrace: 0.08,
      wallStallFactor: 0.5,
      recoverDuration: 0.5,
      staggerDuration: 1.6,
      box: { offsetX: -10, leftOffsetX: 34, offsetY: -42, width: 44, height: 34 },
    },
    sweep: {
      windupDuration: 0.55,
      activeDuration: 0.16,
      lungeDuration: 0.12,
      lungeSpeed: 160,
      stateDuration: 0.22,
      recoverDuration: 0.6,
      box: { offsetX: 2, leftOffsetX: 34, offsetY: -30, width: 32, height: 24 },
    },
    shockwave: { speed: 125, duration: 1.6, damage: 1, box: { halfWidth: 6, height: 10, width: 12 } },
    drops: { souls: 30, flaskChance: 1 },
  });

  assert.deepEqual(DUMMY, {
    hp: 9999,
    hurtbox: { halfWidth: 7, height: 28, width: 14 },
  });

  assert.deepEqual(DROPS, {
    maxSoulsPerDrop: 40,
    urn: { soulsMin: 1, soulsSpan: 3, flaskChance: 0.18, box: { halfWidth: 5, height: 13, width: 10 } },
    relicChestFallback: { souls: 12, flaskChance: 0.5 },
    keepsakeChest: { souls: 12, flaskChance: 1 },
    pickup: {
      collectDelay: 0.3,
      soulCollectRadius: 9,
      soulMagnetDelay: 0.45,
      soulMagnetRadius: 80,
      soulMagnetAccelMax: 900,
      soulMagnetAccelBase: 220,
      soulMagnetDrag: 4,
      gravity: 620,
      maxFall: 300,
      bounceMinVy: 40,
      bounceRestitution: 0.35,
      bounceFriction: 0.6,
      flaskBox: { halfWidth: 5, height: 11, width: 10 },
      relicRiseDuration: 0.9,
      relicRiseSpeed: 22,
      relicChaseRate: 6,
      relicCollectRadius: 8,
    },
  });
});
