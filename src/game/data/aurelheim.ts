/**
 * Realm II — Aurelheim enemy, King Aldric and combat-hazard balance tables (T-004).
 *
 * LAZY-LOADING BOUNDARY: import this module ONLY from src/game/aurelheim/*
 * (and Node tests) so Vite keeps Aurelheim in its separate lazy chunk.
 * Deep-frozen and free of browser globals.
 */
import { deepFreeze } from './freeze.ts';

/** Royal Swordsman (Aurelheim primary melee knight). */
export const ROYAL_SWORDSMAN = deepFreeze({
  /** Maximum health (HP). */
  hp: 4,
  /** Slash contact damage (hearts). */
  damage: 2,
  /** Physics collider and hurtbox margins (px). */
  body: { width: 10, height: 24, hurtPadX: 1, hurtInsetTop: 2 },
  /** Active strike hit box relative to feet centre (px) and active window (s). */
  attackBox: { activeDuration: 0.16, offsetX: 2, leftOffsetX: 18, offsetY: -22, width: 16, height: 16 },
  /** Sight ranges and aggro drop delay (px, s). */
  detection: { rangeX: 130, rangeY: 52, loseSightDuration: 2.8 },
  /** Patrol, approach and damping values (px/s, px, 1/s). */
  movement: { patrolSpeed: 20, patrolRadius: 46, approachSpeed: 38, approachStopDist: 26, frictionRate: 9 },
  /** Brief defensive guard back-step and frontal parry (px/s, s, px). */
  guard: { backstepSpeed: 45, duration: 0.38, cooldown: 2.4, triggerRange: 44, parryKnockbackVx: 55 },
  /** Slash range, wind-up, lunge and recovery timings (px, s, px/s). */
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
  /** Hurt stagger, knockback, poise and death lifetime (s, px/s). */
  hit: { hurtDuration: 0.28, knockbackVx: 95, deathKnockbackVx: 55, poiseCooldown: 0.85, dyingDuration: 2.4 },
  /** Fixed defeat reward (souls, flask chance 0..1). */
  drops: { souls: 3, flaskChance: 0.28 },
});

/** Royal Sentinel (Aurelheim heavy tower-shield knight). */
export const ROYAL_SENTINEL = deepFreeze({
  /** Maximum health (HP). */
  hp: 5,
  /** Shield bash damage (hearts). */
  damage: 2,
  /** Physics collider and hurtbox margins (px). */
  body: { width: 14, height: 26, hurtPadX: 1, hurtInsetTop: 2 },
  /** Active bash hit box relative to feet centre (px) and active window (s). */
  attackBox: { activeDuration: 0.18, offsetX: 2, leftOffsetX: 20, offsetY: -24, width: 18, height: 20 },
  /** Sight ranges and aggro drop delay (px, s). */
  detection: { rangeX: 136, rangeY: 52, loseSightDuration: 3 },
  /** Patrol, march, slow turn delay and friction (px/s, px, s, 1/s). */
  movement: { patrolSpeed: 14, patrolRadius: 38, marchSpeed: 22, marchStopDist: 26, turnDelay: 0.35, frictionRate: 10 },
  /** Frontal shield block reaction and pushback (s, px/s). */
  block: { duration: 0.42, selfKnockbackVx: 35, shoveForce: 95 },
  /** Shield bash range, wind-up, lunge and generous punish recovery (px, s, px/s). */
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
  /** Hurt stagger, knockback and death lifetime (s, px/s). */
  hit: { hurtDuration: 0.3, knockbackVx: 70, deathKnockbackVx: 50, dyingDuration: 2.4 },
  /** Fixed defeat reward (souls, flask chance 0..1). */
  drops: { souls: 5, flaskChance: 0.35 },
});

/** Dawn Archer (Aurelheim ranged scout). */
export const DAWN_ARCHER = deepFreeze({
  /** Maximum health (HP). */
  hp: 3,
  /** Base foe contact damage (hearts). */
  damage: 1,
  /** Physics collider and hurtbox margins (px). */
  body: { width: 10, height: 24, hurtPadX: 1, hurtInsetTop: 2 },
  /** Sight and firing ranges (px). */
  detection: { rangeX: 195, rangeY: 92, shootRangeX: 185 },
  /** Nimble backstep when player closes in (px, px/s, s). */
  backstep: { triggerRange: 56, speed: 115, duration: 0.28, cooldown: 2.1 },
  /** Bow draw telegraph, arrow velocity/damage and firing cadence (s, ratio, px/s, hearts). */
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
  /** Hurt stagger, knockback, friction and death lifetime (s, px/s, 1/s). */
  hit: { hurtDuration: 0.28, knockbackVx: 105, deathKnockbackVx: 65, frictionRate: 9, dyingDuration: 2.2 },
  /** Fixed defeat reward (souls, flask chance 0..1). */
  drops: { souls: 4, flaskChance: 0.3 },
});

/** Gilded Champion (Aurelheim elite two-hit combo knight). */
export const GILDED_CHAMPION = deepFreeze({
  /** Maximum health (HP). */
  hp: 9,
  /** Slash contact damage (hearts). */
  damage: 3,
  /** Physics collider and hurtbox margins (px). */
  body: { width: 14, height: 30, hurtPadX: 1, hurtInsetTop: 3 },
  /** Sight ranges and aggro drop delay (px, s). */
  detection: { rangeX: 155, rangeY: 58, loseSightDuration: 3 },
  /** Patrol, engage and friction values (px/s, px, 1/s). */
  movement: { patrolSpeed: 18, patrolRadius: 36, engageSpeed: 42, engageStopDist: 34, frictionRate: 9 },
  /** Royal guard stance duration and cooldown (s). */
  guard: { duration: 0.52, cooldown: 3.2 },
  /** Two-hit golden combo ranges, timings, lunge speeds and hit boxes (px, s, px/s, 1/s). */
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
  /** Hurt stagger, knockback, poise and death lifetime (s, px/s). */
  hit: { hurtDuration: 0.28, knockbackVx: 75, deathKnockbackVx: 50, poiseCooldown: 1.1, dyingDuration: 2.6 },
  /** Fixed defeat reward (souls, flask chance 0..1). */
  drops: { souls: 10, flaskChance: 0.75 },
});

/** King Aldric, the Radiant Sovereign (Realm II boss; scripted 3-phase defeat). */
export const ALDRIC = deepFreeze({
  /** Maximum health (HP). */
  hp: 44,
  /** HP threshold triggering Phase II reveal (HP). */
  phase2Hp: 27,
  /** Final HP clamp triggering Phase III overwhelming judgment (HP). */
  finalHp: 9,
  /** Safety net: Phase I stalls for this long before revealing Phase II (s). */
  phase1StallLimit: 42,
  /** Phase II patience: evading for this long ends the duel without recognition (s). */
  phase2Patience: 55,
  /** Sovereign's Blade contact damage (hearts). */
  damage: 2,
  /** Physics collider and hurtbox top inset (px). */
  body: { width: 20, height: 46, hurtInsetTop: 4 },
  /** Phase II speed-up and transition pause (ratio, s). */
  phase2: { tempoMultiplier: 0.82, shiftDuration: 1.15 },
  /** Base idle pause before choosing the next action (s, scaled by tempo in Phase II). */
  idleDuration: 0.62,
  /** Walk speeds, engagement stop range and cinematic defeat approach (px/s, px, s). */
  walk: { speedP1: 108, speedP2: 128, stopRange: 62, maxDuration: 1.35, approachSpeed: 38, approachStopDist: 34 },
  /** On the sand of the Colosseum (T-151): the share of his wind-ups and rests he takes, and how much faster he runs. */
  sand: { tempo: 0.72, haste: 1.3 },
  /** Attack selection distance thresholds and repeat cap (px, HP, count). */
  ai: { slashRange: 76, dominionRangeMin: 54, wardHpDropThreshold: 4, maxConsecutiveRepeats: 2 },
  /** Divine Protection ward and Radiant Aegis deflection (hits, s, px/s). */
  defence: { wardHits: 1, wardDuration: 1.15, aegisShoveForce: 80 },
  /** Sovereign's Blade timings, lunge speed and hit box (s, px/s, px). */
  slash: {
    windupDuration: 0.56,
    activeDuration: 0.16,
    lungeDuration: 0.13,
    lungeSpeed: 165,
    stateDuration: 0.24,
    recoverDuration: 0.72,
    box: { offsetX: 2, leftOffsetX: 36, offsetY: -38, width: 34, height: 32 },
  },
  /** Royal Judgment descending pillar timings and Phase II flank offset (s, px). */
  judgment: { windupDuration: 0.52, centerDelay: 0.72, flankOffset: 58, flankDelay: 0.88 },
  /** Crown of Radiance orb fan count, angular spread, speed and damage (count, rad, px/s, hearts). */
  crown: {
    windupDuration: 0.55,
    orbCountP1: 3,
    orbCountP2: 4,
    spreadRad: 0.26,
    orbSpeedP1: 118,
    orbSpeedP2: 132,
    orbDamage: 1,
  },
  /** Sacred Dominion floor rune wind-up, horizontal offsets and eruption delay (s, px). */
  dominion: { windupDuration: 0.56, offsetsP1: [-44, 44], offsetsP2: [-68, 0, 68], delay: 0.85 },
  /** Shared post-cast recovery duration (s, scaled by tempo in Phase II). */
  castRecoverDuration: 0.88,
});

/** Aurelheim combat projectiles, beams, floor runes, barricades and timed gate (exposed via AurelheimBundle). */
export const AURELHEIM_COMBAT = deepFreeze({
  /** Dawn Archer arrows and Aldric orbs (s, hearts, px). */
  projectile: {
    arrowMaxLifetime: 2.4,
    orbMaxLifetime: 3.6,
    defaultDamage: 1,
    arrowBox: { halfWidth: 6, halfHeight: 3, width: 12, height: 6 },
    orbBox: { halfWidth: 5, halfHeight: 5, width: 10, height: 10 },
  },
  /** Royal Judgment vertical light pillars (s, px, hearts). */
  beam: { activeDuration: 0.34, halfWidth: 8, width: 16, damage: 2 },
  /** Sacred Dominion floor rune eruptions (s, px, hearts). */
  rune: { activeDuration: 0.42, halfWidth: 10, width: 20, height: 46, damage: 2 },
  /** Swings needed to break an Aurelheim wooden barricade (hits). */
  barricadeHits: 2,
  /** Pressure-plate gilded gate timing (s, 1/s). */
  timedGate: { openDuration: 6.2, openRate: 2.4, closeRate: 1.4 },
});
