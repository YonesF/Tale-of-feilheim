/**
 * How the bosses come for you (T-150). Between two volleys a boss no longer waits where it stands: it runs at whoever it
 * fights, faster than they can run away, and pulls up at arm's length. The run itself harms nobody. The next volley is
 * still marked on the ground, for as long as before, and comes no sooner than its rest allows.
 *
 * Units: px, s. Deep-frozen; no browser globals.
 */
import { deepFreeze } from './freeze.ts';

/**
 * `speed` (px/s; a wanderer runs 92) and `rage`, what each rage adds to it. `stop`: how near it pulls up (px). `time`: the
 * longest run before it strikes from where it is (s). `cycle`: the ground one whole stride covers (px). `row`: its row in
 * its family's running sheet, or -1 for what has no legs and glides. `step`: the sound of its feet.
 */
export interface Gait { speed: number; rage: number; stop: number; time: number; cycle: number; row: number; step: 'thud' | 'skitter' | null }

export const GAITS = deepFreeze({
  // dreads-run.png
  hart: { speed: 190, rage: 25, stop: 50, time: 1.3, cycle: 92, row: 0, step: 'thud' },
  maw: { speed: 125, rage: 20, stop: 50, time: 1.4, cycle: 36, row: 1, step: 'skitter' },
  rime: { speed: 105, rage: 15, stop: 56, time: 1.2, cycle: 60, row: -1, step: null },
  seraph: { speed: 110, rage: 15, stop: 58, time: 1.2, cycle: 60, row: -1, step: null },
  // horrors-run.png
  gallows: { speed: 150, rage: 20, stop: 62, time: 1.4, cycle: 120, row: 0, step: 'thud' },
  marrow: { speed: 165, rage: 18, stop: 66, time: 1.4, cycle: 64, row: 1, step: 'skitter' },
  bride: { speed: 80, rage: 14, stop: 62, time: 1.2, cycle: 60, row: -1, step: null },
  choir: { speed: 66, rage: 10, stop: 84, time: 1.1, cycle: 60, row: -1, step: null },
  god: { speed: 105, rage: 14, stop: 80, time: 1.2, cycle: 60, row: -1, step: null },
  // vermin-run.png
  cricket: { speed: 150, rage: 22, stop: 60, time: 1.5, cycle: 56, row: 0, step: 'skitter' },
  spider: { speed: 165, rage: 18, stop: 66, time: 1.5, cycle: 84, row: 1, step: 'skitter' },
  // wretches-run.png: the wardens run until they are near enough to strike (data/wretches.ts `near`).
  'ghoul-warden': { speed: 140, rage: 20, stop: 46, time: 0, cycle: 62, row: 0, step: null },
  'flayer-warden': { speed: 112, rage: 18, stop: 56, time: 0, cycle: 93, row: 1, step: 'thud' },
  'stalker-warden': { speed: 130, rage: 18, stop: 120, time: 0, cycle: 100, row: 2, step: null },
  'lantern-warden': { speed: 72, rage: 12, stop: 136, time: 0, cycle: 60, row: -1, step: null },
} as const) satisfies Readonly<Record<string, Gait>>;
export type Runner = keyof typeof GAITS;

export const HUNT = deepFreeze({
  /** The share of its rest a boss spends spent and still: the opening. Then it comes on. */
  spent: 0.45,
  /** Once it has pulled up it lets you step this much further off before it runs again (px). */
  slack: 22,
});

/**
 * A boss that follows the wanderer onto a ledge or off it (T-153). Seconds and px: how long the wanderer must have
 * stood on another level before it heeds (`heed`), its crouch before the jump, which is the warning (`tell`), how
 * soon it may change level again (`again`), what counts as another level (`level`), how far up it can jump
 * (`reach`), how much higher than the ledge its jump carries (`spare`), how near under the wanderer it must stand
 * (`under`), and the step it takes further in when they stand at a ledge's very end (`step`). The jump harms nobody.
 */
export const LEAP = deepFreeze({ heed: 1.2, tell: 0.45, again: 2.5, level: 24, reach: 72, spare: 8, under: 4, step: 10 });

// Colosseum passes. Heights and clearances in px, duration in seconds, beats per second.
// Wing rows follow the two ground rows on each family's movement sheet.
export const FLIGHT = deepFreeze({
  rime:    { height: 74, duration: 1.58, radius: 52, beat: 2.5, row: 2 },
  seraph:  { height: 94, duration: 1.44, radius: 52, beat: 3.4, row: 3 },
  cricket: { height: 43, duration: 0.98, radius: 66, beat: 5.5, row: 2 },
  fly:     { height: 64, duration: 1.42, radius: 74, beat: 7, row: 3 },
});
export type Flier = keyof typeof FLIGHT;
