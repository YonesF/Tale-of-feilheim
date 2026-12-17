/**
 * The East Road's bestiary (T-099, D-077; the Wildlands past Frostfell): six foes and three rare bosses, balanced against the
 * Restless Skeleton (data/feilheim.ts SKELETON: 3 HP, 1 heart, a 0.5 s wind-up, chase at 34 px/s).
 *
 * Early foes (hound, wight) sit near a skeleton; the later ones are tougher. What a blow costs follows
 * the foe's weight (T-142): light foes 1 heart, armed ones 2, the Rust Knight and the bosses' big blows 3. Every attack has a wind-up (s) before its live window and a recovery after it.
 * Deep-frozen and free of browser globals, so Node tests import it directly.
 */
import { DREADS } from './dreads.ts';
import { HORRORS } from './horrors.ts';
import { deepFreeze } from './freeze.ts';

/** The chance (0..1) that a rare-boss site holds its boss on this visit, rolled from the spawn RNG. */
export const RARE_CHANCE = 0.3;

/**
 * The further out, the harder (T-138): from column `from` on, no boss of the road has less health than this floor, which
 * rises eastward. So a Moor King met in the Hollow Crown is worth more fear than the one in his own barrows.
 */
export const FAR_FLOOR = deepFreeze({ from: 2800, hp: 56, perColumn: 0.0041 });
export function roadHp(base: number, x: number): number {
  const col = Math.floor(x / 16);
  return col < FAR_FLOOR.from ? base : Math.max(base, Math.round(FAR_FLOOR.hp + (col - FAR_FLOOR.from) * FAR_FLOOR.perColumn));
}

/** Moor Hound: a lean grave-dog of the Barrow Moor; crouches, then pounces. */
export const HOUND = deepFreeze({
  hp: 3,
  damage: 1,
  body: { width: 16, height: 11 },
  detection: { seeX: 150, rangeY: 48 },
  move: { prowl: 20, run: 72, stopDist: 40, roam: 48 },
  /** `vyHigh`: the leap at a wanderer standing higher, enough to clear a step one tile up (T-099). */
  pounce: { rangeX: 76, crouch: 0.48, vx: 150, vy: 150, vyHigh: 330, maxAir: 0.9, recover: 0.75, cooldown: 1.1 },
  hit: { hurt: 0.28, knockbackVx: 120, deathVx: 70, poise: 0.8, dying: 1.4 },
  drops: { soulsMin: 3, soulsSpan: 3, flaskChance: 0.2 },
});

/** Barrow Wight: a hovering, shrouded swordsman; drifts close, then a telegraphed lunge. */
export const WIGHT = deepFreeze({
  hp: 4,
  damage: 2,
  /** Hovers this high above the ground it spawned on (px), bobbing by `bob` (px). */
  hover: 6,
  bob: 2,
  hurtbox: { halfWidth: 7, height: 24 },
  detection: { seeX: 140, rangeY: 64 },
  move: { drift: 14, chase: 30, leash: 180, stopDist: 30 },
  lunge: { rangeX: 46, windup: 0.62, speed: 170, active: 0.24, recover: 0.75, cooldown: 1.0 },
  attackBox: { reach: 22, offsetY: -22, height: 16 },
  hit: { hurt: 0.3, knockbackVx: 90, deathVx: 40, poise: 1.0, dying: 1.3 },
  drops: { soulsMin: 4, soulsSpan: 3, flaskChance: 0.25 },
});

/** Bone Beetle: an armoured crawler of the Bonefields; curls, rolls at you, lies dazed on its back after. */
export const BEETLE = deepFreeze({
  hp: 6,
  damage: 2,
  body: { width: 20, height: 12 },
  detection: { seeX: 140, rangeY: 40 },
  move: { crawl: 18, roam: 40 },
  roll: { rangeX: 120, curl: 0.6, speed: 135, maxTime: 1.5, dazed: 1.4, cooldown: 1.2 },
  /** Hits on the curled shell glance off; on its back it takes extra damage (multiplier). */
  dazedMultiplier: 2,
  hit: { hurt: 0.25, knockbackVx: 70, deathVx: 30, poise: 1.2, dying: 1.4 },
  drops: { soulsMin: 5, soulsSpan: 3, flaskChance: 0.25 },
});

/** Thornling: a briar that hides in the ground, bursts up with a telegraph and lashes, then sinks back. */
export const THORN = deepFreeze({
  hp: 3,
  damage: 1,
  detection: { triggerX: 44, rangeY: 40 },
  emerge: { duration: 0.55, hittableAt: 0.3 },
  lash: { active: 0.22, reach: 36, height: 22 },
  exposed: 1.1,
  burrow: 0.45,
  cooldown: 1.3,
  hurtbox: { halfWidth: 6, height: 24 },
  hit: { hurt: 0.2, dying: 1.2 },
  drops: { soulsMin: 4, soulsSpan: 2, flaskChance: 0.2 },
});

/** Cinder Imp: a winged ember-spirit; hangs in the air, glows, throws a slow ember arc. */
export const IMP = deepFreeze({
  hp: 2,
  damage: 1,
  hurtbox: { halfWidth: 6, height: 12 },
  detection: { seeX: 170, rangeY: 140 },
  hover: { offsetX: 64, offsetY: -52, steer: 3, leash: 220, waitMin: 1.3, waitSpan: 1.1 },
  throw: { glow: 0.75, release: 0.2, recover: 0.6, flight: 1.05, gravity: 170, maxLife: 3, radius: 4 },
  death: { gravity: 260, dying: 1.2 },
  drops: { soulsMin: 5, soulsSpan: 3, flaskChance: 0.3 },
});

/** Rust Knight: a slow, heavy knight of the Hollow Crown; its shield turns hits from the front; overhead slam. */
export const RUSTKNIGHT = deepFreeze({
  hp: 9,
  damage: 3,
  body: { width: 14, height: 30 },
  detection: { seeX: 150, rangeY: 48 },
  move: { walk: 16, turnDelay: 0.55, stopDist: 22 },
  slam: { rangeX: 34, windup: 0.85, active: 0.16, recover: 1.05, cooldown: 1.2, reach: 34, height: 30 },
  /** Seconds between two block sparks (a blade held against the shield keeps glancing off). */
  blockCooldown: 0.3,
  hit: { hurt: 0.3, knockbackVx: 60, deathVx: 30, poise: 2.2, dying: 1.6 },
  drops: { soulsMin: 8, soulsSpan: 5, flaskChance: 0.4 },
});

/** The Moor King: a giant crowned wight who rules the barrows. */
export const MOORKING = deepFreeze({
  hp: 42,
  hover: 6,
  hurtbox: { halfWidth: 14, height: 58 },
  detection: { wakeX: 150, rangeY: 90 },
  move: { drift: 112, drift2: 135, stopDist: 48, leash: 260 },
  cleave: { rangeX: 64, windup: 0.85, active: 0.2, recover: 0.95, reach: 56, height: 44, damage: 3 },
  dash: { windup: 0.75, speed: 230, active: 0.5, recover: 0.9, damage: 2 },
  /** Phase II: grave-lights rise under the player three times in a row. */
  graves: { windup: 0.6, count: 3, warn: 0.7, rise: 0.25, gap: 0.45, width: 18, height: 40, recover: 0.8, damage: 2 },
  roar: 1.1,
  rest: { min: 0.7, span: 0.6 },
  hit: { dying: 2.6 },
  drops: { souls: 60, soulsSpan: 20, flaskChance: 1 },
});

/** The Bone Colossus: the skeleton of an ancient beast, walking again. */
export const COLOSSUS = deepFreeze({
  hp: 55,
  body: { width: 52, height: 44 },
  detection: { wakeX: 160, rangeY: 90 },
  /** The gallop (px/s), where it pulls up (px), and the ground each of its eight pictures covers (px). */
  move: { walk: 105, walk2: 128, stopDist: 50, frame: 11 },
  stomp: { rangeX: 60, windup: 0.95, active: 0.18, recover: 1.0, reach: 46, height: 26, damage: 3 },
  charge: { rangeX: 220, windup: 0.8, speed: 175, maxTime: 1.3, recover: 1.1, damage: 2 },
  /** Phase II: bones fall where marks glow on the ground. */
  rain: { windup: 0.7, count: 5, spread: 120, warn: 0.85, fall: 0.2, width: 14, height: 26, recover: 0.9, damage: 1 },
  roar: 1.2,
  rest: { min: 0.8, span: 0.6 },
  hit: { dying: 3 },
  drops: { souls: 70, soulsSpan: 25, flaskChance: 1 },
});

/** The Cinder Wyrm: a serpent that swims through the ash and bursts out of it. */
export const WYRM = deepFreeze({
  hp: 46,
  detection: { wakeX: 170, rangeY: 100 },
  burrow: { speed: 70, speed2: 95, seek: 1.4 },
  breach: { warn: 0.85, active: 0.3, width: 26, height: 72, damage: 3 },
  /** Out of the ash after a breach: hittable, and may breathe fire (s). */
  surfaced: { time: 2.4, hurtHalfWidth: 13, hurtHeight: 46 },
  breath: { windup: 0.7, active: 0.65, reach: 64, height: 30, damage: 2 },
  /** Phase II: spits three embers in an arc while surfaced. */
  spit: { windup: 0.6, count: 3, gravity: 170, maxLife: 2.6, radius: 4, damage: 1 },
  dive: 0.5,
  roar: 1.1,
  hit: { dying: 2.6 },
  drops: { souls: 65, soulsSpan: 25, flaskChance: 1 },
});

/** The kinds of the East Road, by id. */
export const ROAD_KINDS = deepFreeze(['hound', 'wight', 'beetle', 'thorn', 'imp', 'rustknight'] as const);
export const ROAD_BOSSES = deepFreeze(['moorking', 'colossus', 'wyrm', 'hart', 'rime', 'maw', 'seraph', 'bride', 'gallows', 'choir', 'marrow', 'god'] as const);

/** XP per kill, by kind, for data/xp.ts (bosses give a lump instead: ROAD_BOSS_XP). */
export const ROAD_XP: Readonly<Record<string, number>> = deepFreeze({
  hound: 4,
  wight: 6,
  beetle: 6,
  thorn: 5,
  imp: 7,
  rustknight: 10,
  moorking: 0,
  colossus: 0,
  wyrm: 0,
  hart: 0, rime: 0, maw: 0, seraph: 0,
  bride: 0, gallows: 0, choir: 0, marrow: 0, god: 0,
});

/** The rare bosses' lump XP. */
export const ROAD_BOSS_XP: Readonly<Record<string, number>> = deepFreeze({
  moorking: 120,
  colossus: 120,
  wyrm: 120,
  ...Object.fromEntries(Object.entries(DREADS).map(([id,d])=>[id,d.xp])),
  ...Object.fromEntries(Object.entries(HORRORS).map(([id, d]) => [id, d.xp])),
});

/** Names shown over the rare bosses' health bars. */
export const ROAD_BOSS_NAMES: Readonly<Record<string, string>> = deepFreeze({
  moorking: 'THE MOOR KING',
  colossus: 'THE BONE COLOSSUS',
  wyrm: 'THE CINDER WYRM',
  ...Object.fromEntries(Object.entries(DREADS).map(([id,d])=>[id,d.name])),
  ...Object.fromEntries(Object.entries(HORRORS).map(([id, d]) => [id, d.name])),
});
