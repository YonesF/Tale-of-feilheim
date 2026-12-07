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

/** The Forgotten Guardian (Realm I Hollow Crypt boss). */
export const GUARDIAN = deepFreeze({
  /** Maximum health (HP). */
  hp: 24,
  /** Phase II triggers when HP drops to or below maxHp / phase2HpDivisor (divisor). */
  phase2HpDivisor: 2,
  /** Physics collider and hurtbox top inset (px). */
  body: { width: 22, height: 44, hurtInsetTop: 4 },
  /** Damage per attack type (hearts). */
  damage: {
    /** Quick low sweep damage (hearts). */
    sweep: 1,
    /** Overhead slam damage (hearts). */
    slam: 2,
    /** Arena-crossing charge damage (hearts). */
    charge: 2,
  },
  /** Phase II modifiers and roar transition (ratio, s, px/s). */
  phase2: { tempoMultiplier: 0.78, roarDuration: 1.1, roarShoveForce: 220 },
  /** Wake-up rise duration (s). */
  riseDuration: 1.5,
  /** Death collapse duration before onDefeat fires (s). */
  dyingDuration: 1.7,
  /** Base idle pause before choosing the next action (s, scaled by tempo in Phase II). */
  idleDuration: 0.55,
  /** Stalking walk speeds and duration cap (px/s, px, s). */
  walk: { speedP1: 27, speedP2: 36, stopRange: 66, maxDuration: 1.8 },
  /** Attack selection distance thresholds and weights (px, ratio, count). */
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
  /** Overhead slam timings and hit box (s, ratio, px). */
  slam: {
    windupDuration: 0.75,
    activeDuration: 0.14,
    stateDuration: 0.16,
    recoverDuration: 1.05,
    recoverP2Multiplier: 0.85,
    box: { offsetX: 2, leftOffsetX: 35, offsetY: -36, width: 33, height: 36 },
  },
  /** Running charge speeds, timings, wall-stagger rule and hit box (s, px/s, ratio, px). */
  charge: {
    windupDuration: 0.7,
    speedP1: 215,
    speedP2: 235,
    /** Long enough to cross the whole chamber so it always ends against a wall (s). */
    maxDuration: 2.6,
    wallCheckGrace: 0.08,
    wallStallFactor: 0.5,
    recoverDuration: 0.5,
    staggerDuration: 1.6,
    box: { offsetX: -10, leftOffsetX: 34, offsetY: -42, width: 44, height: 34 },
  },
  /** Close-range low sweep timings, lunge speed and hit box (s, px/s, px). */
  sweep: {
    windupDuration: 0.55,
    activeDuration: 0.16,
    lungeDuration: 0.12,
    lungeSpeed: 160,
    stateDuration: 0.22,
    recoverDuration: 0.6,
    box: { offsetX: 2, leftOffsetX: 34, offsetY: -30, width: 32, height: 24 },
  },
  /** Phase II ground shockwaves spawned on slam impact (px/s, s, hearts, px). */
  shockwave: {
    speed: 125,
    duration: 1.6,
    damage: 1,
    box: { halfWidth: 6, height: 10, width: 12 },
  },
  /** Guaranteed rewards on defeat (souls, flask chance 0..1). */
  drops: { souls: 30, flaskChance: 1 },
});

/** Training dummy in the Awakening Grounds. */
export const DUMMY = deepFreeze({
  /** Effectively infinite practice health (HP). */
  hp: 9999,
  /** Hurtbox around bottom-centre position (px). */
  hurtbox: { halfWidth: 7, height: 28, width: 14 },
});
