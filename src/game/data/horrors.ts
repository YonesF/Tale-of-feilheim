/**
 * The five horrors of the Far Road (T-138): what waits past the Hollow Crown, one to a land, each worse than the last.
 *
 * Units: px, s and hearts. Every rite (strike) shows its exact footprint on the ground for `tell` seconds before it can
 * harm, and never moves that mark once shown. Deep-frozen and free of browser globals, so Node tests import it directly.
 */
import { deepFreeze } from './freeze.ts';

export const HORRORS = deepFreeze({
  bride: { name: 'THE DROWNED BRIDE', title: 'The Drowned Bride · Wed to the Water', row: 0, hp: 78, xp: 270, souls: 44, tell: 0.78, rest: 1.12, rage: [0.5], reach: 150, stand: 62, glide: 26, veil: false, width: 34, height: 92, color: '#58f0d8' },
  gallows: { name: 'THE GALLOWS KING', title: 'The Gallows King · Hanged and Crowned', row: 1, hp: 92, xp: 320, souls: 52, tell: 0.74, rest: 1.04, rage: [0.5], reach: 156, stand: 70, glide: 30, veil: false, width: 38, height: 104, color: '#ff8a4a' },
  choir: { name: 'THE CHOIR OF GLASS', title: 'The Choir of Glass · One Mouth, All Voices', row: 2, hp: 108, xp: 380, souls: 60, tell: 0.7, rest: 0.96, rage: [0.6, 0.25], reach: 162, stand: 84, glide: 22, veil: true, width: 46, height: 106, color: '#d58bff' },
  marrow: { name: 'THE MARROW QUEEN', title: 'The Marrow Queen · Who Feeds the Orchard', row: 3, hp: 126, xp: 450, souls: 70, tell: 0.66, rest: 0.88, rage: [0.6, 0.3], reach: 168, stand: 74, glide: 52, veil: false, width: 56, height: 88, color: '#ff4d6a' },
  god: { name: 'THE DEVOURED GOD', title: 'The Devoured God · It Ate the Sun', row: 4, hp: 150, xp: 560, souls: 90, tell: 0.62, rest: 0.8, rage: [0.66, 0.33], reach: 176, stand: 88, glide: 30, veil: true, width: 52, height: 118, color: '#ffd98a' },
} as const);
export type HorrorKind = keyof typeof HORRORS;
export const HORROR_KINDS = Object.keys(HORRORS) as HorrorKind[];

/** Where each waits: its land, and how far across it (0 the west border, 1 the east). Always there; a new visit, a rematch. */
export const HORROR_SITES = deepFreeze([
  { foe: 'bride', biome: 'd', at: 0.62 },
  { foe: 'gallows', biome: 'g', at: 0.62 },
  { foe: 'choir', biome: 'n', at: 0.62 },
  { foe: 'marrow', biome: 'a', at: 0.62 },
  { foe: 'god', biome: 'e', at: 0.84 },
] as const);

/**
 * The watchfires (T-138): where a fall brings you back to, and a place to travel to once lit. There were five, all on
 * the Far Road; since T-142 four stand along the whole of it, so each is a long way from the next. `at` is how far
 * across its land one burns; without it, it burns a short walk before that land's horror. `FAR_REST + id` is the flag a lit one leaves in the save.
 */
export const FAR_REST = 'far.rest.';
export const WATCHFIRES = deepFreeze([
  { id: 'moorfire', biome: 'm', at: 0.07, name: 'The Pilgrim’s Ember' },
  { id: 'thornfire', biome: 't', at: 0.07, name: 'The Woodcutter’s Fire' },
  { id: 'shorefire', biome: 'd', name: 'The Wreckers’ Fire' },
  { id: 'orchardfire', biome: 'a', name: 'The Gardener’s Fire' },
] as const);

/**
 * The rites, one row each in horrors.png: the box that is both drawn and deadly (w, h), its damage in hearts and, for
 * the ones that roll along the ground, their speed (px/s) and how long they live (s). What rolls is low enough to jump.
 */
export const DOOMS = deepFreeze({
  hands: { w: 34, h: 34, damage: 2, speed: 0, live: 0.2 },
  tide: { w: 30, h: 17, damage: 1, speed: 150, live: 1 },
  bell: { w: 38, h: 58, damage: 3, speed: 0, live: 0.2 },
  noose: { w: 18, h: 88, damage: 2, speed: 0, live: 0.2 },
  hook: { w: 58, h: 16, damage: 1, speed: 0, live: 0.2 },
  blade: { w: 40, h: 66, damage: 3, speed: 0, live: 0.2 },
  pipe: { w: 24, h: 92, damage: 3, speed: 0, live: 0.22 },
  scream: { w: 34, h: 17, damage: 1, speed: 165, live: 0.95 },
  pane: { w: 30, h: 48, damage: 2, speed: 0, live: 0.2 },
  fang: { w: 46, h: 38, damage: 3, speed: 0, live: 0.2 },
  thread: { w: 14, h: 104, damage: 2, speed: 0, live: 0.22 },
  bloom: { w: 36, h: 32, damage: 2, speed: 0, live: 0.2 },
  eclipse: { w: 54, h: 54, damage: 3, speed: 0, live: 0.22 },
  grasp: { w: 42, h: 74, damage: 3, speed: 0, live: 0.2 },
  rift: { w: 40, h: 17, damage: 2, speed: 190, live: 0.9 },
  corona: { w: 20, h: 112, damage: 2, speed: 0, live: 0.22 },
} as const);
export type Doom = keyof typeof DOOMS;
export const DOOM_KEYS = Object.keys(DOOMS) as Doom[];

/** The sheet: boss cells first (two rows of eleven per horror), the rites under them (one row each, warning then strike). */
export const HORROR_SHEET = deepFreeze({
  boss: { w: 208, h: 184, x: 104, y: 176, cols: 11, frames: 22 },
  /** First frame and count of each pose. */
  pose: { idle: [0, 6], tell: [6, 4], cast: [10, 3], recover: [13, 1], roar: [14, 1], death: [15, 5], dormant: [20, 2] },
  doom: { w: 96, h: 152, x: 48, y: 144, tell: 10, strike: 14 },
} as const);

export const HORROR_TIMING = deepFreeze({
  /** A strike is seen this long before it is felt (s). */
  land: 0.05,
  /** How long a spent strike takes to fade, harmless (s). */
  fade: 0.3,
  roar: 1.05,
  death: 1.9,
  /** Each rage shortens wind-ups and rests by these factors. */
  rageTell: 0.93,
  rageRest: 0.84,
  /** Out of reach past this it sleeps again and keeps its wounds (px). */
  leash: 250,
  leashY: 130,
  /** It never strays further than this from where it waits (px). */
  roam: 150,
  /** Gone into the dark and out again, untouchable and harmless (s). */
  veil: 0.7,
});
