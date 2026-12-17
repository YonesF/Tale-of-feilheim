/**
 * Pin tests for balance data tables in src/game/data/ (T-004).
 * Ensures every extracted balance value stays unchanged and every table is
 * deeply frozen so logic cannot mutate shared data at runtime. Also checks that the phase thresholds named in the
 * header of aldric.ts match the ones its code uses (BUG-003).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHYS as PHYSICS_PHYS } from '../src/game/engine/physics.ts';
import { BLADE, DASH, PHYS, PLAYER_BODY, PLAYER_HEALTH, PLAYER_MOVEMENT } from '../src/game/data/player.ts';
import { BLESSINGS, BLESSING_LIST, RELICS, RELIC_IDS } from '../src/game/data/relics.ts';
import { DROPS } from '../src/game/data/drops.ts';
import { LEVELUP_FX, LEVEL_CAP, XP, XP_CURVE, levelFromTotal, xpForLevel, xpToNext } from '../src/game/data/xp.ts';
import { DIGGABLE, LOOSE, PLACEABLE } from '../src/game/systems/dig.ts';
import { ASHEN_ACOLYTE, CROW, CRYPT_WRAITH, DUMMY, GUARDIAN, OATHBOUND, SKELETON } from '../src/game/data/feilheim.ts';
import {
  ALDRIC,
  AURELHEIM_COMBAT,
  DAWN_ARCHER,
  GILDED_CHAMPION,
  ROYAL_SENTINEL,
  ROYAL_SWORDSMAN,
} from '../src/game/data/aurelheim.ts';
import {
  ALDRIC_FINAL_HP,
  ALDRIC_MAX_HP,
  ALDRIC_PATIENCE,
  ALDRIC_PHASE2_HP,
} from '../src/game/aurelheim/aldric.ts';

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
      bladeBonus: 1,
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
  assertDeepFrozen(ASHEN_ACOLYTE, 'ASHEN_ACOLYTE');
  assertDeepFrozen(CRYPT_WRAITH, 'CRYPT_WRAITH');
  assertDeepFrozen(OATHBOUND, 'OATHBOUND');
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
    hp: 40,
    phase2HpDivisor: 2,
    body: { width: 22, height: 44, hurtInsetTop: 4 },
    damage: { sweep: 1, slam: 3, charge: 2, leap: 3, pillar: 2, nova: 3, shard: 1 },
    phase2: { tempoMultiplier: 0.74, roarDuration: 1.15, roarShoveForce: 230 },
    riseDuration: 1.5,
    dyingDuration: 1.7,
    idleDuration: 0.48,
    walk: { speedP1: 110, speedP2: 132, stopRange: 66, maxDuration: 1.6, step: 0.26 },
    ai: {
      chargeRange: 120,
      chargeChanceAtRange: 0.38,
      leapRange: 108,
      leapChanceAtRange: 0.34,
      pillarChanceMid: 0.32,
      sweepRange: 44,
      sweepChanceP1: 0.35,
      sweepChanceP2: 0.38,
      novaRange: 58,
      novaChanceP1: 0.32,
      novaChanceP2: 0.38,
      slamRange: 74,
      sweepAtSlamRangeChanceP2: 0.25,
      maxConsecutiveRepeats: 2,
    },
    slam: {
      windupDuration: 0.72,
      activeDuration: 0.14,
      stateDuration: 0.16,
      recoverDuration: 0.98,
      recoverP2Multiplier: 0.84,
      box: { offsetX: 2, leftOffsetX: 35, offsetY: -36, width: 33, height: 36 },
    },
    charge: {
      windupDuration: 0.68,
      speedP1: 225,
      speedP2: 255,
      maxDuration: 3.0,
      wallCheckGrace: 0.08,
      wallStallFactor: 0.5,
      recoverDuration: 0.5,
      staggerDuration: 1.55,
      box: { offsetX: -10, leftOffsetX: 34, offsetY: -42, width: 44, height: 34 },
    },
    sweep: {
      windupDuration: 0.52,
      activeDuration: 0.16,
      lungeDuration: 0.12,
      lungeSpeed: 165,
      stateDuration: 0.22,
      recoverDuration: 0.58,
      box: { offsetX: 2, leftOffsetX: 34, offsetY: -30, width: 32, height: 24 },
    },
    leap: {
      windupDuration: 0.62,
      flightDuration: 0.52,
      arcHeight: 74,
      blastActive: 0.18,
      blastHalfWidth: 42,
      blastHeight: 36,
      recoverDuration: 0.95,
      recoverP2Multiplier: 0.84,
    },
    pillar: {
      windupDuration: 0.86,
      beatGap: 0.72,
      strikeDuration: 0.3,
      width: 30,
      height: 102,
      countP1: 3,
      countP2: 4,
      minGap: 72,
      recoverDuration: 0.9,
      recoverP2Multiplier: 0.85,
    },
    nova: {
      windupDuration: 0.76,
      pullSpeed: 46,
      strikeDuration: 0.26,
      radius: 66,
      recoverDuration: 0.88,
      recoverP2Multiplier: 0.84,
      shardCountP2: 3,
      shardSpeed: 145,
      shardLife: 1.9,
      shardSize: 12,
    },
    shockwave: { speed: 128, duration: 1.85, damage: 1, box: { halfWidth: 6, height: 10, width: 12 } },
    drops: { souls: 50, flaskChance: 1 },
  });

  assert.equal(ASHEN_ACOLYTE.hp, 4);
  assert.equal(CRYPT_WRAITH.hp, 4);
  assert.equal(OATHBOUND.hp, 9);

  assert.deepEqual(DUMMY, {
    hp: 9999,
    hurtbox: { halfWidth: 7, height: 28, width: 14 },
  });

  assert.deepEqual(DROPS, {
    maxSoulsPerDrop: 40,
    urn: { soulsMin: 1, soulsSpan: 3, flaskChance: 0.18, box: { halfWidth: 5, height: 13, width: 10 } },
    scarcity: { flask: 0.3 },
    hoard: { souls: 110 },
    plainChest: { souls: 12, flaskChance: 0.1 },
    armor: { chest: 0.07, boss: 0.12, lord: 0.35 },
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

test('Aurelheim foes, King Aldric and combat-hazard tables match the original values and are deep-frozen', () => {
  assertDeepFrozen(ROYAL_SWORDSMAN, 'ROYAL_SWORDSMAN');
  assertDeepFrozen(ROYAL_SENTINEL, 'ROYAL_SENTINEL');
  assertDeepFrozen(DAWN_ARCHER, 'DAWN_ARCHER');
  assertDeepFrozen(GILDED_CHAMPION, 'GILDED_CHAMPION');
  assertDeepFrozen(ALDRIC, 'ALDRIC');
  assertDeepFrozen(AURELHEIM_COMBAT, 'AURELHEIM_COMBAT');

  // Re-exported constants kept for existing tests and AurelheimBundle.
  assert.equal(ALDRIC_MAX_HP, ALDRIC.hp);
  assert.equal(ALDRIC_PHASE2_HP, ALDRIC.phase2Hp);
  assert.equal(ALDRIC_FINAL_HP, ALDRIC.finalHp);
  assert.equal(ALDRIC_PATIENCE, ALDRIC.phase2Patience);

  assert.deepEqual(ROYAL_SWORDSMAN, {
    hp: 4,
    damage: 2,
    body: { width: 10, height: 24, hurtPadX: 1, hurtInsetTop: 2 },
    attackBox: { activeDuration: 0.16, offsetX: 2, leftOffsetX: 18, offsetY: -22, width: 16, height: 16 },
    detection: { rangeX: 130, rangeY: 52, loseSightDuration: 2.8 },
    movement: { patrolSpeed: 20, patrolRadius: 46, approachSpeed: 38, approachStopDist: 26, frictionRate: 9 },
    guard: { backstepSpeed: 45, duration: 0.38, cooldown: 2.4, triggerRange: 44, parryKnockbackVx: 55 },
    attack: {
      rangeX: 34,
      rangeY: 28,
      windupDuration: 0.48,
      lungeDuration: 0.12,
      lungeSpeed: 135,
      strikeDuration: 0.24,
      recoverDuration: 0.62,
      cooldown: 0.72,
    },
    hit: { hurtDuration: 0.28, knockbackVx: 95, deathKnockbackVx: 55, poiseCooldown: 0.85, dyingDuration: 2.4 },
    drops: { souls: 3, flaskChance: 0.28 },
  });

  assert.deepEqual(ROYAL_SENTINEL, {
    hp: 5,
    damage: 2,
    body: { width: 14, height: 26, hurtPadX: 1, hurtInsetTop: 2 },
    attackBox: { activeDuration: 0.18, offsetX: 2, leftOffsetX: 20, offsetY: -24, width: 18, height: 20 },
    detection: { rangeX: 136, rangeY: 52, loseSightDuration: 3 },
    movement: { patrolSpeed: 14, patrolRadius: 38, marchSpeed: 22, marchStopDist: 26, turnDelay: 0.35, frictionRate: 10 },
    block: { duration: 0.42, selfKnockbackVx: 35, shoveForce: 95 },
    attack: {
      rangeX: 38,
      rangeY: 28,
      windupDuration: 0.56,
      lungeDuration: 0.15,
      lungeSpeed: 145,
      bashDuration: 0.25,
      recoverDuration: 0.95,
      cooldown: 0.85,
    },
    hit: { hurtDuration: 0.3, knockbackVx: 70, deathKnockbackVx: 50, dyingDuration: 2.4 },
    drops: { souls: 5, flaskChance: 0.35 },
  });

  assert.deepEqual(DAWN_ARCHER, {
    hp: 3,
    damage: 1,
    body: { width: 10, height: 24, hurtPadX: 1, hurtInsetTop: 2 },
    detection: { rangeX: 195, rangeY: 92, shootRangeX: 185 },
    backstep: { triggerRange: 56, speed: 115, duration: 0.28, cooldown: 2.1 },
    shot: {
      initialCooldown: 0.6,
      drawDuration: 0.72,
      glintAt: 0.45,
      aimYScale: 0.65,
      arrowSpeed: 175,
      arrowDamage: 1,
      recoverDuration: 0.75,
      cooldown: 1.05,
    },
    hit: { hurtDuration: 0.28, knockbackVx: 105, deathKnockbackVx: 65, frictionRate: 9, dyingDuration: 2.2 },
    drops: { souls: 4, flaskChance: 0.3 },
  });

  assert.deepEqual(GILDED_CHAMPION, {
    hp: 9,
    damage: 3,
    body: { width: 14, height: 30, hurtPadX: 1, hurtInsetTop: 3 },
    detection: { rangeX: 155, rangeY: 58, loseSightDuration: 3 },
    movement: { patrolSpeed: 18, patrolRadius: 36, engageSpeed: 42, engageStopDist: 34, frictionRate: 9 },
    guard: { duration: 0.52, cooldown: 3.2 },
    combo: {
      triggerRangeX: 44,
      triggerRangeY: 32,
      windupDuration: 0.52,
      slash1ActiveDuration: 0.15,
      slash1LungeDuration: 0.13,
      slash1LungeSpeed: 155,
      slash1Duration: 0.28,
      slash1Box: { offsetX: 2, leftOffsetX: 24, offsetY: -28, width: 22, height: 22 },
      pauseDuration: 0.24,
      pauseFrictionRate: 10,
      slash2ActiveDuration: 0.16,
      slash2LungeDuration: 0.14,
      slash2LungeSpeed: 165,
      slash2Duration: 0.25,
      slash2Box: { offsetX: 2, leftOffsetX: 26, offsetY: -30, width: 24, height: 24 },
      recoverDuration: 0.9,
      cooldown: 0.85,
    },
    hit: { hurtDuration: 0.28, knockbackVx: 75, deathKnockbackVx: 50, poiseCooldown: 1.1, dyingDuration: 2.6 },
    drops: { souls: 10, flaskChance: 0.75 },
  });

  assert.deepEqual(ALDRIC, {
    hp: 44,
    phase2Hp: 27,
    finalHp: 9,
    phase1StallLimit: 42,
    phase2Patience: 55,
    damage: 2,
    body: { width: 20, height: 46, hurtInsetTop: 4 },
    phase2: { tempoMultiplier: 0.82, shiftDuration: 1.15 },
    idleDuration: 0.62,
    walk: { speedP1: 108, speedP2: 128, stopRange: 62, maxDuration: 1.35, approachSpeed: 38, approachStopDist: 34 },
    sand: { tempo: 0.72, haste: 1.3 },
    ai: { slashRange: 76, dominionRangeMin: 54, wardHpDropThreshold: 4, maxConsecutiveRepeats: 2 },
    defence: { wardHits: 1, wardDuration: 1.15, aegisShoveForce: 80 },
    slash: {
      windupDuration: 0.56,
      activeDuration: 0.16,
      lungeDuration: 0.13,
      lungeSpeed: 165,
      stateDuration: 0.24,
      recoverDuration: 0.72,
      box: { offsetX: 2, leftOffsetX: 36, offsetY: -38, width: 34, height: 32 },
    },
    judgment: { windupDuration: 0.52, centerDelay: 0.72, flankOffset: 58, flankDelay: 0.88 },
    crown: {
      windupDuration: 0.55,
      orbCountP1: 3,
      orbCountP2: 4,
      spreadRad: 0.26,
      orbSpeedP1: 118,
      orbSpeedP2: 132,
      orbDamage: 1,
    },
    dominion: { windupDuration: 0.56, offsetsP1: [-44, 44], offsetsP2: [-68, 0, 68], delay: 0.85 },
    castRecoverDuration: 0.88,
  });

  assert.deepEqual(AURELHEIM_COMBAT, {
    projectile: {
      arrowMaxLifetime: 2.4,
      orbMaxLifetime: 3.6,
      defaultDamage: 1,
      arrowBox: { halfWidth: 6, halfHeight: 3, width: 12, height: 6 },
      orbBox: { halfWidth: 5, halfHeight: 5, width: 10, height: 10 },
    },
    beam: { activeDuration: 0.34, halfWidth: 8, width: 16, damage: 2 },
    rune: { activeDuration: 0.42, halfWidth: 10, width: 20, height: 46, damage: 2 },
    barricadeHits: 2,
    timedGate: { openDuration: 6.2, openRate: 2.4, closeRate: 1.4 },
  });
});

test('the header of aldric.ts names the phase thresholds the code uses (BUG-003)', () => {
  const header = readFileSync(new URL('../src/game/aurelheim/aldric.ts', import.meta.url), 'utf8').split('*/')[0];
  const at = (re: RegExp): number => Number(header.match(re)?.[1]);
  assert.equal(at(/Phase I {3}\(hp > (\d+)\)/), ALDRIC_PHASE2_HP, 'Phase I lasts while hp is above ALDRIC.phase2Hp');
  assert.equal(at(/Phase II {2}\(hp <= (\d+)\)/), ALDRIC_PHASE2_HP, 'Phase II starts at ALDRIC.phase2Hp');
  assert.equal(at(/Phase III \(hp <= (\d+)\)/), ALDRIC_FINAL_HP, 'Phase III starts at ALDRIC.finalHp');
});

test('the XP curve, sources, ledger, bosses and level-up moment match the approved spec and are deep-frozen (T-075, D-058)', () => {
  assertDeepFrozen(XP_CURVE, 'XP_CURVE');
  assertDeepFrozen(XP, 'XP');
  assertDeepFrozen(LEVELUP_FX, 'LEVELUP_FX');
  assert.deepEqual(XP_CURVE, { base: 20, linear: 12, quad: 1.5, levelCap: 30 });
  assert.equal(LEVEL_CAP, 30);
  assert.deepEqual(XP, {
    kills: { sexton: 12, mourner: 16, augur: 21, herald: 26, skiff: 7, cantor: 6, maera: 0, crow: 2, skeleton: 5, 'ashen-acolyte': 8, 'crypt-wraith': 9, oathbound: 16, rarch: 6, rsword: 7, rsent: 9, rchamp: 16, dummy: 0, guardian: 0, aldric: 0, hound: 4, wight: 6, beetle: 6, thorn: 5, imp: 7, rustknight: 10, moorking: 120, colossus: 120, wyrm: 120, hart: 85, rime: 115, maw: 175, seraph: 230, bride: 270, gallows: 320, choir: 380, marrow: 450, god: 560, cricket: 600, spider: 700, maggot: 820, fly: 900, centipede: 1080,
      ghoul: 6, lantern: 10, flayer: 16, stalker: 10, bloat: 8, 'ghoul-warden': 110, 'lantern-warden': 140, 'flayer-warden': 190, 'stalker-warden': 170,
      sentry: 8, acolyte: 8, lensbearer: 8, cometling: 5, umbral: 9, prismknight: 13, wanderstar: 25, starfall: 0, sorenna: 0,
      'sentry-elite': 18, 'acolyte-elite': 18, 'lensbearer-elite': 18, 'cometling-elite': 12, 'umbral-elite': 20, 'prismknight-elite': 28 },
    firstKill: 8,
    ledger: { full: 3, half: 6 },
    dig: { k: 1, u: 2, i: 4, v: 6, e: 10 },
    discovery: { chest: 15, milestone: 10, relic: 30, ossuary: 25, illusory: 15, aurelheim: 40, shard: 10, lens: 30, trial: 25, ordeal: 25, region: 10 },
    bosses: { maera: { xp: 160, points: 1 }, sorenna: { xp: 180, points: 1 }, guardian: { xp: 120, points: 1 }, aldric: { xp: 200, points: 1 } },
  });
  assert.deepEqual(LEVELUP_FX, { frame: 0.15, frames: 3, light: 0.3, lightRadius: 28, lightStrength: 0.7, embers: 6, hearts: 1, note: 2.5 });
  // The spec's table (computed exactly): XP for each level and the running total, levels 1 -> 30.
  const steps = Array.from({ length: 29 }, (_, i) => xpToNext(i + 1));
  assert.deepEqual(steps, [20, 34, 50, 70, 92, 118, 146, 178, 212, 250, 290, 334, 380, 430, 482, 538, 596, 658, 722, 790, 860, 934, 1010, 1090, 1172, 1258, 1346, 1438, 1532]);
  assert.equal(xpForLevel(1), 0);
  assert.equal(xpForLevel(2), 20);
  assert.equal(xpForLevel(10), 920);
  assert.equal(xpForLevel(30), 17030);
  // The level from a total: each threshold exactly, the cap, and XP counting on past it.
  assert.equal(levelFromTotal(0), 1);
  assert.equal(levelFromTotal(19), 1);
  assert.equal(levelFromTotal(20), 2);
  assert.equal(levelFromTotal(53), 2);
  assert.equal(levelFromTotal(54), 3);
  for (let l = 1; l <= LEVEL_CAP; l++) assert.equal(levelFromTotal(xpForLevel(l)), l, `level ${l}`);
  assert.equal(levelFromTotal(17029), 29);
  assert.equal(levelFromTotal(10 ** 9), LEVEL_CAP);
});

test('digging pays XP only for bone and ore: never for a tile an item places, nor for forage (T-075, R-P4)', () => {
  for (const ch of PLACEABLE) assert.equal(XP.dig[ch] ?? 0, 0, `placeable tile ${ch}`);
  for (const ch of LOOSE) assert.equal(XP.dig[ch] ?? 0, 0, `forage tile ${ch}`);
  // Every tile that pays is one the pick breaks, and none of them can be placed back.
  for (const ch of Object.keys(XP.dig)) {
    assert.ok(DIGGABLE[ch], `${ch} is diggable`);
    assert.equal(PLACEABLE.includes(ch), false, `${ch} is not placeable`);
  }
  assert.deepEqual(Object.keys(XP.dig).map((ch) => DIGGABLE[ch].drops), ['bone-raw', 'copper-raw', 'iron-raw', 'silver-raw', 'ember-raw']);
});
