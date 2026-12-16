import { deepFreeze } from './freeze.ts';

/** Vesperfen. World units are pixels, times seconds, speeds px/s, health in sword hits. */
export const FEN = deepFreeze({
  gate: 91,
  exit: 117,
  portal: 114, // columns
  hp: { cantor: 3, skiff: 4, maera: 28, vent: 1 },
  /** Hearts a blow costs, by weight (T-142). */
  damage: { cantor: 1, skiff: 2, maera: 2, vent: 1 },
  notice: 104, // maximum awareness distance in px
  ventNotice: 72, // px, so a running player reaches the reeds as they erupt
  stride: 56,
  reach: 54,
  lunge: 180,
  wake: 1.65,
  dirge: 1.3,
  recover: 0.9,
  fast: 0.68,
  fade: 0.94,
  silence: 1.55, // seconds stunned when the player clears the toll
  warning: 0.72,
  secondWarning: 0.56,
  pulse: 0.22,
  // Maera's phrases. The choir answers on the offbeat without taking fresh aim.
  firstPhrase: ['toll', 'bellfall', 'rush', 'tide', 'pillar', 'lanterns'] as const,
  lastPhrase: ['choir', 'lanterns', 'tide', 'bellfall', 'rush', 'toll'] as const,
  returnWarning: 0.64, // s after choir before the gaps sound
  bellfall: { warning: 0.94, width: 40, height: 36, drop: 52, fall: 0.24, grounded: 0.16, stagger: 1.85 }, // s, px
  tide: { warning: 0.68, distance: 94, travel: 0.58, width: 16, height: 14 }, // s, px to the meeting point
  retreat: 104, // px drift during the invulnerable dirge, toward open ground

  // Sprite centres measured from the caster's feet in px. All timings in seconds.
  lantern: { size: 16, low: 10, high: 40, range: 126, travel: 0.64, turn: 0.55, warning: 0.7 },
  sweep: { radius: 33, height: 19, warning: 0.58, duration: 0.2 },
  rush: 0.46,
  ventRest: 1.4,
  column: 30,
  wave: 15,
  step: 72,
  toll: 0.5,
  souls: 7,
  flask: 0.25,
});
