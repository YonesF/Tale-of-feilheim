/**
 * Stjernheim, the observatory above the clouds: balance for its foes, its boss, its star wells, lenses, shards and
 * trials. World units are pixels, times seconds, speeds px/s, health in sword hits. Deep-frozen and free of browser
 * globals. The map itself is in world/stjernheim.ts.
 */
import { deepFreeze } from './freeze.ts';

/** The save flags the realm keeps (`progress.flags` holds any boolean, so no save version changes). */
export const STAR_FLAGS = deepFreeze({
  boss: 'sorenna',
  lens: ['stjern.lens.isles', 'stjern.lens.archive', 'stjern.lens.deeps'],
  shard: 'stjern.shard.', // + index
  trial: 'stjern.trial.', // + id
  rest: 'stjern.rest.', // + shrine id
  reward: 'stjern.chart.', // + shards needed
});

/** Every foe warns before it hurts (`warn`) and stands open after (`rest`). */
export const STARS = deepFreeze({
  hp: { sentry: 5, acolyte: 4, lensbearer: 4, cometling: 2, umbral: 5, prismknight: 8, starfall: 1, wanderstar: 3 },
  /** Hearts a blow costs, by weight; an elite's costs one more (T-142). */
  damage: { sentry: 2, acolyte: 1, lensbearer: 1, cometling: 1, umbral: 2, prismknight: 2, starfall: 2, wanderstar: 1 },
  /** An elite has this many times the health, pays this many times the souls, and follows one attack with another. */
  elite: { hp: 2, souls: 3, flask: 0.6, link: 0.3 },
  souls: { sentry: 7, acolyte: 7, lensbearer: 7, cometling: 4, umbral: 8, prismknight: 12, starfall: 0, wanderstar: 30 },
  flask: 0.22, // chance per kill
  fade: 0.7, // s a fallen foe takes to go
  notice: { x: 136, y: 56 }, // awareness, px
  speed: { sentry: 44, acolyte: 40, lensbearer: 52, cometling: 62, umbral: 0, prismknight: 34, starfall: 0, wanderstar: 78 },
  hurt: 0.22, // s a light foe flinches
  poise: 1.6, // s before it can flinch again
  knock: 95,

  // Astrolabe Sentry
  ring: { warn: 0.62, out: 0.5, hang: 0.12, back: 0.5, range: 112, size: 14, low: 11, rest: 0.95 },
  slam: { warn: 0.56, strike: 0.18, reach: 48, height: 14, near: 46, rest: 1.0 },
  // Star Acolyte
  constellation: { warn: 0.86, strike: 0.28, thick: 9, step: 7, rest: 1.0 },
  nova: { vanish: 0.34, behind: 34, warn: 0.52, strike: 0.18, radius: 34, rest: 1.15 },
  hover: 13, // px the acolyte's feet float over the floor
  // Lensbearer
  ray: { warn: 1.0, lock: 0.58, strike: 0.24, range: 200, low: 12, thick: 8, rest: 1.15, near: 78 },
  flare: { warn: 0.44, strike: 0.14, radius: 32, rest: 0.95, near: 40 },
  // Cometling
  dive: { warn: 0.52, speed: 270, max: 0.75, size: 12, crater: 0.55, craterW: 26, craterH: 12, rest: 1.05, height: 58 },
  // Gravity Leech
  well: { near: 78, warn: 0.95, pull: 36, strike: 0.2, radius: 36, height: 38, rest: 1.25 },
  spines: { warn: 0.6, first: 22, step: 24, count: 4, every: 0.12, live: 0.18, width: 16, height: 24, rest: 1.05 },
  // Prism Knight: blows from the front glance off until it has struck.
  lance: { warn: 0.68, strike: 0.46, speed: 235, width: 26, height: 20, rest: 1.25, far: 118 },
  shatter: { warn: 0.66, strike: 0.62, speed: 178, size: 9, from: 13, rise: [0, 78, 156], rest: 1.1, near: 62 },
  // A falling star over the open field: ground only, and only where its patch lies.
  fall: { near: 96, patch: 40, warn: 0.85, strike: 0.2, width: 30, height: 30, rest: 1.5 },
  // The Wandering Star never attacks. It runs, and is gone when its light is spent.
  wander: { wake: 92, life: 15, hop: 210 },
});

/** Sorenna, who keeps the stopped sky. */
export const SORENNA = deepFreeze({
  hp: 66,
  /** Hearts a blow of hers costs; her dive and the eclipse cost `great` (T-142). */
  damage: 2,
  great: 3,
  /** Health shares at which the sky turns (a guarded pause, all attacks cleared). */
  turns: [0.68, 0.34],
  wake: 1.9,
  turn: 1.7,
  fade: 1.6,
  stride: 60,
  keep: 52, // px she keeps from the wanderer between attacks
  seek: 0.5, // longest walk before the next attack, s
  /** Rest after each attack, by phase (s). */
  rest: [1.0, 0.86, 0.74],
  hurtbox: { width: 22, height: 46 },
  crescent: { blink: 0.3, warn: 0.58, strike: 0.18, reach: 60, height: 34, gap: 0.4, stand: 40 },
  starfall: { warn: 0.8, every: 0.15, live: 0.16, width: 30, height: 46, step: 56 },
  /** `count`: planets in each phase. */
  orrery: { warn: 0.75, strike: 2.6, count: [3, 4, 4], from: 24, to: 118, spin: 1.4, size: 13, centre: 26 },
  noon: { warn: 0.95, strike: 1.65, width: 14 },
  eclipse: { warn: 1.4, strike: 0.26, radius: 80, pull: 26, corona: 0.72, safe: 46, outer: 160 },
  dive: { warn: 0.78, lock: 0.3, strike: 0.16, width: 46, height: 40, wave: 0.62, speed: 150, size: 13, rest: 1.75 },
  phrases: [
    ['crescent', 'starfall', 'dive', 'orrery', 'noon'],
    ['noon', 'crescent', 'eclipse', 'dive', 'starfall', 'orrery'],
    ['eclipse', 'dive', 'orrery', 'crescent', 'noon', 'starfall'],
  ] as const,
});

/** The realm's own ground rules. */
export const SKYWORKS = deepFreeze({
  /** A star well lifts whoever stands in it, faster with jump held (px/s); its column's half width (px). */
  well: { lift: 236, half: 10, ease: 26 },
  shard: { reach: 15, souls: 4 },
  /** What the star chart gives for so many shards. */
  chart: [
    { shards: 4, name: 'The Lantern', souls: 40 },
    { shards: 8, name: 'The Ferry', souls: 60, relic: true },
    { shards: 12, name: 'The Open Hand', souls: 120, armor: true },
  ],
  trial: {
    between: 1.0, // s between waves
    first: { souls: 35, armor: true },
    again: { souls: 10 },
  },
  /** How fast a false wall clears once the wanderer is in it (1/s). */
  veil: 5,
});

export const STAR_XP = deepFreeze({
  sentry: 8, acolyte: 8, lensbearer: 8, cometling: 5, umbral: 9, prismknight: 13, wanderstar: 25, starfall: 0,
  'sentry-elite': 18, 'acolyte-elite': 18, 'lensbearer-elite': 18, 'cometling-elite': 12, 'umbral-elite': 20, 'prismknight-elite': 28,
  sorenna: 0,
});
