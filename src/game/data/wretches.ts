/**
 * The wretches (T-142): five foes of the East Road and its delves, and the four wardens grown out of them.
 *
 * One rhythm for all: close in, mark the ground, strike, stand open. Units: px, s, hearts. What a blow costs follows the
 * foe's weight, 1 to 3 hearts. A strike's box is what is drawn and what hurts. Deep-frozen; no DOM.
 */
import { deepFreeze } from './freeze.ts';

/** Each strike's box (px) and how long it is live (s). */
export const BLOWS = deepFreeze({
  claw: { w: 34, h: 22, live: 0.14 },
  flame: { w: 20, h: 62, live: 0.2 },
  cleave: { w: 58, h: 42, live: 0.16 },
  stab: { w: 40, h: 18, live: 0.14 },
  burst: { w: 84, h: 46, live: 0.18 },
} as const);
export type Blow = keyof typeof BLOWS;
export const BLOW_KEYS = Object.keys(BLOWS) as Blow[];

/** `near`: how close it comes before it strikes. `keep`: it backs away when closer than this. `sees`: across, up/down. */
export const WRETCHES = deepFreeze({
  ghoul: { name: 'Gravewretch', hp: 5, damage: 1, speed: 48, near: 40, keep: 0, sees: [170, 48], tell: 0.5, rest: 0.75, width: 16, height: 22, souls: [4, 3], flask: 0.2, xp: 6, color: '#9fe07a' },
  lantern: { name: 'Corpse Lantern', hp: 7, damage: 2, speed: 30, near: 150, keep: 70, sees: [190, 72], tell: 0.82, rest: 1.35, width: 16, height: 38, souls: [8, 4], flask: 0.25, xp: 10, color: '#7be8d0' },
  flayer: { name: 'The Flayer', hp: 18, damage: 3, speed: 24, near: 46, keep: 0, sees: [170, 56], tell: 0.95, rest: 1.35, width: 24, height: 46, souls: [14, 6], flask: 0.4, xp: 16, color: '#ff6a4a' },
  stalker: { name: 'Veilstalker', hp: 5, damage: 2, speed: 40, near: 96, keep: 0, sees: [150, 52], tell: 0.56, rest: 1.0, width: 14, height: 34, souls: [7, 4], flask: 0.2, xp: 10, color: '#b48cff' },
  bloat: { name: 'Plague Bloat', hp: 6, damage: 3, speed: 26, near: 26, keep: 0, sees: [140, 44], tell: 1.0, rest: 0.4, width: 22, height: 28, souls: [6, 3], flask: 0.2, xp: 8, color: '#d6e05a' },
  'ghoul-warden': { name: 'The Cellarer', hp: 62, damage: 2, speed: 62, near: 58, keep: 0, sees: [300, 130], tell: 0.6, rest: 0.95, width: 26, height: 34, souls: [40, 10], flask: 1, xp: 110, color: '#9fe07a' },
  'lantern-warden': { name: 'The Ninth King’s Lamp', hp: 74, damage: 2, speed: 38, near: 170, keep: 66, sees: [320, 130], tell: 0.82, rest: 1.2, width: 24, height: 56, souls: [46, 10], flask: 1, xp: 140, color: '#7be8d0' },
  'flayer-warden': { name: 'The Foreman', hp: 96, damage: 3, speed: 32, near: 70, keep: 0, sees: [320, 130], tell: 0.92, rest: 1.15, width: 36, height: 68, souls: [56, 12], flask: 1, xp: 190, color: '#ff6a4a' },
  'stalker-warden': { name: 'The Usher of the Undercrown', hp: 80, damage: 3, speed: 46, near: 150, keep: 0, sees: [320, 130], tell: 0.62, rest: 0.95, width: 22, height: 50, souls: [52, 12], flask: 1, xp: 170, color: '#b48cff' },
} as const);
export type WretchKind = keyof typeof WRETCHES;
export const WRETCH_KINDS = Object.keys(WRETCHES) as WretchKind[];
export const isWarden = (kind: string): boolean => kind.endsWith('-warden');

export const WRETCH_TIMING = deepFreeze({
  /** A stalker's step out of sight, untouchable, before it stands behind you. */
  veil: 0.42,
  /** Where it comes out, behind the wanderer (px). */
  behind: 26,
  /** The spent blow fades, harmless. */
  fade: 0.22,
  hurt: 0.24,
  /** Between two flinches. */
  poise: 1.3,
  knock: 95,
  dying: 0.9,
  roam: 44,
  /** A warden under half health: its wind-ups and rests shorten by this factor. */
  fury: 0.84,
});

/** wretches.png: foes' rows, then wardens' rows under them, and the blows to the right of the foes. */
export const WRETCH_SHEET = deepFreeze({
  small: { w: 96, h: 80, x: 48, y: 74 },
  warden: { w: 144, h: 124, x: 72, y: 116, scale: 1.55 },
  frames: 20,
  pose: { idle: [0, 4], move: [4, 6], tell: [10, 3], strike: [13, 2], rest: [15, 2], dying: [17, 3] },
  blow: { w: 96, h: 80, x: 48, y: 74, frames: 6 },
} as const);
