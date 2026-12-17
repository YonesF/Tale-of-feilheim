/**
 * Feilheim and Hollow Crypt enemy & boss balance tables (T-004):
 * Restless Skeleton, Cursed Crow, the Forgotten Guardian (plus its shockwaves)
 * and the Training Dummy.
 *
 * Every value is copied verbatim from src/game/combat/foes.ts and game.ts.
 * Deep-frozen and free of browser globals.
 */
import { deepFreeze } from './freeze.ts';

/** Restless Skeleton (Hollow Crypt regular melee foe). */
export const SKELETON = deepFreeze({
  /** Maximum health (HP). */
  hp: 3,
  /** Contact damage of its lunge (hearts). */
  damage: 1,
  /** Physics collider and hurtbox margins (px). */
  body: { width: 10, height: 24, hurtPadX: 1, hurtInsetTop: 2 },
  /** Active strike hit box relative to feet centre (px) and active window (s). */
  attackBox: { activeDuration: 0.16, offsetX: 1, leftOffsetX: 15, offsetY: -20, width: 14, height: 16 },
  /** Awareness and aggro ranges (px, s). */
  detection: { wakeRangeX: 80, seeRangeX: 120, rangeY: 48, loseSightDuration: 2.5 },
  /** Patrol, chase and drag values (px, px/s, 1/s). */
  movement: { patrolSpeed: 16, patrolRadius: 40, chaseSpeed: 34, chaseStopDist: 20, frictionRate: 9 },
  /** Dormant-to-awake rise timings (s). */
  rise: {
    /** Seconds into the rise when bones gather and become hittable (s). */
    hittableAt: 0.35,
    /** Total rise duration before chasing (s). */
    duration: 0.9,
  },
  /** Lunge attack trigger range, timings and speed (px, s, px/s). */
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
  /** Stagger, knockback, poise and death timings (s, px/s). */
  hit: {
    hurtDuration: 0.3,
    knockbackVx: 110,
    deathKnockbackVx: 60,
    poiseCooldown: 0.9,
    dyingDuration: 3.6,
  },
  /** Rewards on defeat: 3..5 souls (soulsMin + floor(random * soulsSpan)), 25% flask. */
  drops: { soulsMin: 3, soulsSpan: 3, flaskChance: 0.25 },
});

/** Cursed Crow (Hollow Crypt flying diver). */
export const CROW = deepFreeze({
  /** Maximum health (HP). */
  hp: 1,
  /** Contact damage of its dive (hearts). */
  damage: 1,
  /** Horizontal roam radius in tiles either side of spawn (tiles). */
  roamTiles: 7,
  /** Hurtbox dimensions around feet centre (px). */
  hurtbox: { halfWidth: 7, height: 11, width: 14 },
  /** Dive hit box around feet centre (px). */
  attackBox: { halfWidth: 5, offsetY: -9, width: 10, height: 8 },
  /** Perch wake-up detection box relative to crow (px). */
  detection: { rangeX: 92, rangeYAbove: -24, rangeYBelow: 140 },
  /** Initial takeoff impulse and duration (px/s, s). */
  takeoff: { vx: 30, vy: -75, duration: 0.4 },
  /** Hover positioning, steering and wait intervals (px, s, 1/s). */
  hover: {
    /** Initial hover wait before first dive: waitMin + random() * waitSpan (s). */
    waitMin: 1.2,
    waitSpan: 1,
    /** Hover wait after recovering from a dive: postRecoverWaitMin + random() * postRecoverWaitSpan (s). */
    postRecoverWaitMin: 1.1,
    postRecoverWaitSpan: 1.1,
    offsetX: 44,
    offsetY: -46,
    steerRate: 4,
    pullGain: 2.6,
    leashPadding: 40,
    minY: 28,
  },
  /** Telegraph and dive speed/duration (s, 1/s, px/s). */
  dive: { telegraphDuration: 0.5, telegraphDampRate: 8, speed: 185, maxDuration: 0.9 },
  /** Post-dive recovery impulse and duration (ratio, px/s, 1/s, s). */
  recover: { bounceVxFactor: 0.25, bounceVy: -70, targetVy: -45, liftRate: 3, dampRate: 2, duration: 0.75 },
  /** Death fall knockback, gravity and lifetime (px/s, px/s², s). */
  death: { knockbackVx: 70, knockbackVy: -60, gravity: 520, maxFall: 260, duration: 1.4 },
  /** Rewards on defeat: 1..2 souls (soulsMin + floor(random * soulsSpan)), 10% flask. */
  drops: { soulsMin: 1, soulsSpan: 2, flaskChance: 0.1 },
});

/** The Forgotten Guardian (Realm I Hollow Crypt boss — expanded 6-move PixelFX kit). */
export const GUARDIAN = deepFreeze({
  /** Maximum health (HP). */
  hp: 40,
  /** Phase II triggers when HP drops to or below maxHp / phase2HpDivisor (divisor). */
  phase2HpDivisor: 2,
  /** Physics collider and hurtbox top inset (px). */
  body: { width: 22, height: 44, hurtInsetTop: 4 },
  /** Damage per attack type (hearts). */
  damage: {
    /** Quick low sweep damage (hearts). */
    sweep: 1,
    /** Overhead slam damage (hearts). */
    slam: 3,
    /** Arena-crossing charge damage (hearts). */
    charge: 2,
    /** Ember Leap crater impact damage (hearts). */
    leap: 3,
    /** Ashfall Pillar eruption damage (hearts). */
    pillar: 2,
    /** Crucible Nova detonation damage (hearts). */
    nova: 3,
    /** Phase II Crucible Nova ember shard damage (hearts). */
    shard: 1,
  },
  /** Phase II modifiers and roar transition (ratio, s, px/s). */
  phase2: { tempoMultiplier: 0.74, roarDuration: 1.15, roarShoveForce: 230 },
  /** Wake-up rise duration (s). */
  riseDuration: 1.5,
  /** Death collapse duration before onDefeat fires (s). */
  dyingDuration: 1.7,
  /** Base idle pause before choosing the next action (s, scaled by tempo in Phase II). */
  idleDuration: 0.48,
  /** The run at you (T-150): speeds, where it ends, its longest, and the time between footfalls (px/s, px, s). */
  walk: { speedP1: 110, speedP2: 132, stopRange: 66, maxDuration: 1.6, step: 0.26 },
  /** Attack selection distance thresholds and weights (px, ratio, count). */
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
  /** Overhead slam timings and hit box (s, ratio, px). */
  slam: {
    windupDuration: 0.72,
    activeDuration: 0.14,
    stateDuration: 0.16,
    recoverDuration: 0.98,
    recoverP2Multiplier: 0.84,
    box: { offsetX: 2, leftOffsetX: 35, offsetY: -36, width: 33, height: 36 },
  },
  /** Running charge speeds, timings, wall-stagger rule and hit box (s, px/s, ratio, px). */
  charge: {
    windupDuration: 0.68,
    speedP1: 225,
    speedP2: 255,
    /** Long enough to cross the full 31-tile chamber so it always ends against a wall (s). */
    maxDuration: 3.0,
    wallCheckGrace: 0.08,
    wallStallFactor: 0.5,
    recoverDuration: 0.5,
    staggerDuration: 1.55,
    box: { offsetX: -10, leftOffsetX: 34, offsetY: -42, width: 44, height: 34 },
  },
  /** Close-range low sweep timings, lunge speed and hit box (s, px/s, px). */
  sweep: {
    windupDuration: 0.52,
    activeDuration: 0.16,
    lungeDuration: 0.12,
    lungeSpeed: 165,
    stateDuration: 0.22,
    recoverDuration: 0.58,
    box: { offsetX: 2, leftOffsetX: 34, offsetY: -30, width: 32, height: 24 },
  },
  /** Ember Leap Slam: vaulted leap to locked player X, crater blast on landing (+ P2 twin shockwaves) (s, px, ratio). */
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
  /** Ashfall Pillars: telegraphed floor sigils erupting into fire columns (P2 fires a shifted second wave) (s, px, count, ratio). */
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
  /** Crucible Nova: inward ember draw (slower than run) followed by radial detonation (+ P2 ember shards) (s, px/s, px, count, ratio). */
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
  /** Phase II ground shockwaves spawned on slam & leap impact (px/s, s, hearts, px). */
  shockwave: {
    speed: 128,
    duration: 1.85,
    damage: 1,
    box: { halfWidth: 6, height: 10, width: 12 },
  },
  /** Guaranteed rewards on defeat (souls, flask chance 0..1). */
  drops: { souls: 50, flaskChance: 1 },
});

/** Ashen Acolyte (Hollow Crypt Ember Order censer-caster). */
export const ASHEN_ACOLYTE = deepFreeze({
  /** Maximum health (HP). */
  hp: 4,
  /** Attack damage (hearts). */
  damage: 1,
  /** Physics collider and hurtbox margins (px). */
  body: { width: 12, height: 26, hurtPadX: 2, hurtInsetTop: 2 },
  /** Awareness and aggro ranges (px, s). */
  detection: { wakeRangeX: 185, seeRangeX: 215, rangeY: 64, loseSightDuration: 3.0 },
  /** Patrol, spacing and drag values (px, px/s, 1/s). */
  movement: {
    patrolSpeed: 15,
    patrolRadius: 36,
    approachSpeed: 28,
    retreatSpeed: 34,
    preferredMinX: 66,
    preferredMaxX: 145,
    frictionRate: 9,
  },
  /** Cinder Bolt horizontal projectile attack (s, px/s, px). */
  bolt: {
    warn: 0.68,
    speed: 150,
    range: 176,
    size: 12,
    strikeHold: 0.24,
    recover: 0.85,
    cooldown: 1.0,
  },
  /** Ember Pillar ground sigil eruption under the wanderer (s, px). */
  pillar: {
    warn: 0.78,
    strike: 0.28,
    width: 24,
    height: 76,
    reachX: 156,
    recover: 0.95,
    cooldown: 1.15,
  },
  /** Stagger, knockback, poise and death timings (s, px/s). */
  hit: { hurtDuration: 0.28, knockbackVx: 105, poiseCooldown: 0.9, dyingDuration: 0.85 },
  /** Rewards on defeat: 5..7 souls, 28% flask. */
  drops: { soulsMin: 5, soulsSpan: 3, flaskChance: 0.28 },
});

/** Crypt Wraith (Hollow Crypt spectral scythe stalker). */
export const CRYPT_WRAITH = deepFreeze({
  /** Maximum health (HP). */
  hp: 4,
  /** Attack damage (hearts). */
  damage: 2,
  /** Physics collider and hurtbox margins (px). */
  body: { width: 12, height: 26, hurtPadX: 2, hurtInsetTop: 2 },
  /** Awareness and aggro ranges (px, s). */
  detection: { wakeRangeX: 175, seeRangeX: 210, rangeY: 68, loseSightDuration: 3.0 },
  /** Drift and chase movement (px, px/s, 1/s). */
  movement: { patrolSpeed: 22, patrolRadius: 48, chaseSpeed: 48, hoverAmp: 3, frictionRate: 8 },
  /** Soul Reap wide scythe slash (px, s, px/s). */
  reap: {
    rangeX: 56,
    rangeY: 32,
    warn: 0.58,
    strike: 0.2,
    lungeSpeed: 115,
    lungeDuration: 0.12,
    width: 40,
    height: 28,
    recover: 0.85,
    cooldown: 0.85,
  },
  /** Phantom Step blink behind/beside the wanderer on safe stone, always followed by a full reap warn (px, s). */
  blink: {
    minRangeX: 64,
    maxRangeX: 165,
    fadeDuration: 0.48,
    appearDuration: 0.16,
    offsetBehind: 34,
    cooldown: 3.6,
  },
  /** Stagger, knockback, poise and death timings (s, px/s). */
  hit: { hurtDuration: 0.26, knockbackVx: 115, poiseCooldown: 0.85, dyingDuration: 0.8 },
  /** Rewards on defeat: 6..8 souls, 30% flask. */
  drops: { soulsMin: 6, soulsSpan: 3, flaskChance: 0.3 },
});

/** Oathbound Sentinel (Hollow Crypt shielded Ember Order halberd elite). */
export const OATHBOUND = deepFreeze({
  /** Maximum health (HP). */
  hp: 9,
  /** Attack damage by move (hearts). */
  damage: { cleave: 3, fissure: 2 },
  /** Physics collider and hurtbox margins (px). */
  body: { width: 16, height: 32, hurtPadX: 2, hurtInsetTop: 2 },
  /** Awareness and aggro ranges (px, s). */
  detection: { wakeRangeX: 165, seeRangeX: 195, rangeY: 56, loseSightDuration: 3.2 },
  /** Patrol and march movement (px, px/s, 1/s). */
  movement: { patrolSpeed: 14, patrolRadius: 44, marchSpeed: 28, stopDist: 34, frictionRate: 10 },
  /** Frontal heater shield guard while idle/patrolling/marching (px/s, s). */
  guard: { shoveForce: 85, clangCooldown: 0.32 },
  /** Cinder Cleave heavy overhead halberd chop (px, s, px/s). */
  cleave: {
    rangeX: 54,
    rangeY: 34,
    warn: 0.64,
    strike: 0.2,
    lungeSpeed: 120,
    lungeDuration: 0.1,
    width: 42,
    height: 34,
    recover: 1.05,
    cooldown: 0.95,
  },
  /** Ember Fissure halberd slam sending 3 staggered ember spikes along the floor (px, s, count). */
  fissure: {
    minRangeX: 52,
    maxRangeX: 150,
    warn: 0.76,
    first: 28,
    step: 30,
    count: 3,
    every: 0.14,
    live: 0.2,
    width: 22,
    height: 38,
    recover: 1.0,
    cooldown: 1.35,
  },
  /** Stagger, knockback, poise and death timings (s, px/s). */
  hit: { hurtDuration: 0.22, knockbackVx: 55, poiseCooldown: 1.6, dyingDuration: 1.1 },
  /** Rewards on defeat: 10..14 souls, 60% flask. */
  drops: { soulsMin: 10, soulsSpan: 5, flaskChance: 0.6 },
});

/** Training dummy in the Awakening Grounds. */
export const DUMMY = deepFreeze({
  /** Effectively infinite practice health (HP). */
  hp: 9999,
  /** Hurtbox around bottom-centre position (px). */
  hurtbox: { halfWidth: 7, height: 28, width: 14 },
});
