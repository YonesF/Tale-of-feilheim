/**
 * The vermin of the Colosseum's last ring (T-146): five crawling things, each worse than the one before, and the pit
 * itself, which throws in more the deeper you go. Units: px, s and hearts. Every rot (strike) shows its exact box for the
 * wind-up before it can harm, and a shown mark never moves. Deep-frozen; no browser globals.
 */
import { deepFreeze } from './freeze.ts';

/** `go`: how it crosses the ground between volleys: the time it takes (s), how high (px), and what it lands as. */
export const VERMIN = deepFreeze({
  cricket: { name: 'THE SCREAMING CRICKET', row: 0, hp: 150, tell: 0.72, rest: 0.95, rage: [0.5], stand: 70, width: 62, height: 58, color: '#d8ff7a', go: { time: 0.95, arc: 118, doom: 'stomp' } },
  spider: { name: 'THE WIDOW OF HOOKS', row: 1, hp: 175, tell: 0.7, rest: 0.9, rage: [0.6, 0.3], stand: 84, width: 74, height: 62, color: '#ff4a5c', go: { time: 1.62, arc: 94, doom: 'stomp' } },
  maggot: { name: 'THE MAGGOT BISHOP', row: 2, hp: 205, tell: 0.74, rest: 0.95, rage: [0.6, 0.3], stand: 92, width: 78, height: 112, color: '#c8f06a', go: { time: 1.3, arc: 0, doom: null } },
  fly: { name: 'THE LORD OF FLIES', row: 3, hp: 225, tell: 0.66, rest: 0.85, rage: [0.66, 0.33], stand: 96, width: 66, height: 74, color: '#ffb03a', go: { time: 0.75, arc: 46, doom: null } },
  centipede: { name: 'THE THOUSAND-LEGGED KING', row: -1, hp: 270, tell: 0.64, rest: 0.8, rage: [0.7, 0.4, 0.15], stand: 110, width: 52, height: 64, color: '#ff7a2a', go: { time: 1, arc: 0, doom: null } },
} as const);
export type VerminKind = keyof typeof VERMIN;
export const VERMIN_KINDS = Object.keys(VERMIN) as VerminKind[];

/**
 * The strikes, one row each of rot-fx.png: the box drawn and deadly (w, h), hearts, and for those that travel their speed
 * (px/s) and life (s). `lift` is how far a flying one's box floats over the floor: under it you stand, over the low
 * ones you jump.
 */
export const ROTS = deepFreeze({
  // The pit's own.
  spear: { w: 16, h: 92, damage: 2, speed: 0, live: 0.2, lift: 0 },
  skull: { w: 22, h: 17, damage: 2, speed: 150, live: 1.5, lift: 0 },
  wisp: { w: 22, h: 14, damage: 2, speed: 165, live: 1.5, lift: 27 },
  geyser: { w: 30, h: 72, damage: 2, speed: 0, live: 0.22, lift: 0 },
  // The cricket's.
  chirr: { w: 26, h: 17, damage: 2, speed: 190, live: 1.2, lift: 0 },
  stomp: { w: 74, h: 34, damage: 3, speed: 0, live: 0.2, lift: 0 },
  kick: { w: 60, h: 42, damage: 3, speed: 0, live: 0.18, lift: 0 },
  // The spider's.
  silk: { w: 14, h: 104, damage: 3, speed: 0, live: 0.2, lift: 0 },
  web: { w: 50, h: 18, damage: 2, speed: 0, live: 0.3, lift: 0 },
  fangs: { w: 48, h: 40, damage: 3, speed: 0, live: 0.2, lift: 0 },
  // The maggot's.
  bile: { w: 34, h: 86, damage: 3, speed: 0, live: 0.22, lift: 0 },
  grub: { w: 28, h: 17, damage: 2, speed: 125, live: 1.9, lift: 0 },
  // The fly's.
  swarm: { w: 34, h: 16, damage: 3, speed: 175, live: 1.5, lift: 27 },
  dive: { w: 62, h: 46, damage: 3, speed: 0, live: 0.2, lift: 0 },
  // The centipede's.
  venom: { w: 30, h: 78, damage: 3, speed: 0, live: 0.22, lift: 0 },
  legs: { w: 22, h: 60, damage: 3, speed: 0, live: 0.2, lift: 0 },
  breach: { w: 50, h: 96, damage: 4, speed: 0, live: 0.24, lift: 0 },
} as const);
export type Rot = keyof typeof ROTS;
export const ROT_KEYS = Object.keys(ROTS) as Rot[];

/** vermin.png: sixteen frames to a creature, then the centipede's parts at nine angles. rot-fx.png: one row a strike. */
export const VERMIN_SHEET = deepFreeze({
  cell: { w: 224, h: 172, x: 112, y: 164, cols: 8, frames: 16 },
  /** The Widow continues after the wing rows. Keep the first eight frames in her original row. */
  stride: [1, 4, 5],
  pose: { idle: [0, 4], tell: [4, 3], cast: [7, 2], go: [9, 3], roar: [12, 1], death: [13, 3] },
  /** The king's parts: square cells, a row to a part, a column to an angle (degrees): from leaning back past upright to straight down. */
  part: { size: 128, angles: 16, from: -135, step: 15, rows: ['neck', 'torso0', 'torso1', 'torso2', 'torso3', 'maw0', 'maw1', 'back0', 'back1', 'back2', 'back3', 'thin0', 'thin2', 'tail', 'head', 'bite'] },
  rot: { w: 112, h: 124, x: 56, y: 116, tell: 8, strike: 10 },
} as const);

export const VERMIN_TIMING = deepFreeze({
  land: 0.05,
  fade: 0.3,
  roar: 1.1,
  death: 2,
  rageTell: 0.93,
  rageRest: 0.85,
  /** The ground at either wall nothing walks onto (px). */
  margin: 26,
});

/** The king's body and runs. */
export const KING = deepFreeze({
  segments: 19,
  /** Which part each length of him is, from the head back: hood, upright belly, crawling back, thin end, and the tail. */
  hood: 3,
  belly: 7,
  thin: 14,
  /** Between two segments (px). */
  gap: 19,
  /** The run across the pit: the head's speed (px/s), more with each rage, its deadly box, and how long he takes to fall into it (s). The body harms nobody. */
  rush: { speed: 285, rage: 35, box: [40, 26], damage: 4, rear: 0.62, fall: 0.24 },
  /** The leap out of the sand, mark to mark: its time (s), its height (px), and how long it is under before (s). */
  leap: { time: 0.95, height: 132, under: 0.9 },
  /** How he stands: the line of his back from the head to the sand (px ahead of his feet, px over the floor's line). */
  stance: [[36, 112], [14, 122], [-4, 112], [-13, 90], [-13, 64], [-8, 38], [-14, 12], [-44, 2], [-74, 14], [-106, 10], [-140, 0], [-176, 0], [-204, 4], [-240, 10]],
  /** The middle of a crawling length over the sand (px). */
  ride: 22,
});

/** The pit's throws, by how deep the bout is (0 nothing … 6): which, in turn, and the pause between volleys (s). */
export const PIT: readonly { every: number; throws: readonly string[] }[] = deepFreeze([
  { every: 0, throws: [] },
  { every: 7.5, throws: ['spears'] },
  { every: 6.6, throws: ['spears', 'skull'] },
  { every: 5.8, throws: ['skull', 'spears', 'wisp'] },
  { every: 5.2, throws: ['geysers', 'skull', 'wisp', 'spears'] },
  { every: 4.6, throws: ['geysers', 'crossfire', 'spears', 'wisp'] },
  { every: 4.2, throws: ['geysers', 'crossfire', 'spears', 'crossfire'] },
]);
/** The pit's warning is longer than any boss's: it is the second thing to watch (s). */
export const PIT_TELL = 1.05;
/** How many of its own pauses the pit will wait for the champion's art to pass before it throws anyway (T-153). */
export const PIT_PATIENCE = 2.5;
