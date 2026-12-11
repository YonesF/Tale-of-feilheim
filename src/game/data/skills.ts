/**
 * Class skills (T-048, D-039): one signature skill per class, on R (LB on a gamepad, Skill on touch), ready from the
 * first step and recharging in five seconds. `PlayerController` runs their timing and movement and
 * `src/game/systems/skills.ts` their hits, the ember bolt and the effects.
 *
 * Every skill has a readable wind-up, a release, a freeze on contact and a recovery, in that order. Node-safe and
 * deep-frozen. Ids are saved nowhere, but docs and tests name them, so never rename one.
 */
import { deepFreeze } from './freeze.ts';
import type { ClassId } from './looks.ts';

export type SkillId = 'rising-arc' | 'phantom-step' | 'ember-bolt' | 'shield-bash';

/** Which skill each class carries. */
export const CLASS_SKILL: Readonly<Record<ClassId, SkillId>> = Object.freeze({
  blade: 'rising-arc',
  wind: 'phantom-step',
  ember: 'ember-bolt',
  bulwark: 'shield-bash',
});

/** Shared by every skill. */
export const SKILL_RULES = deepFreeze({
  /** Seconds from a cast until the skill can be used again. */
  cooldown: 5,
  /** A press this early still casts once the wanderer is free (s). */
  buffer: 0.12,
});

/** Blade: a short wind-up, then a great crescent sweeping from in front up over the head. */
export const RISING_ARC = deepFreeze({
  name: 'Rising Arc',
  short: 'Arc',
  text: 'A great crescent that sweeps up over your head: 2 damage, and foes are thrown back.',
  /** The blade drawn back: nothing hits yet (s). */
  windup: 0.14,
  /** The sweep hits until this time (s). */
  activeEnd: 0.26,
  /** The cast ends (s). */
  doneAt: 0.42,
  damage: 2,
  /**
   * The reach, relative to the wanderer's centre x (facing right; mirrored when facing left) and the top of the body
   * (px): exactly the crescent the sweep draws (R-C3), so what you see is what hits.
   */
  box: { back: 8, forward: 35, above: 24, height: 48 },
  /** Where the crescent's frames are drawn: their top-left this far behind the centre and above the body's top (px). */
  sprite: { back: 8, above: 30 },
  /** Run speed while planted, as a share of the run (ratio). */
  plantedSlow: 0.2,
  /** How hard a foe that can stagger is thrown back (px/s). */
  staggerVx: 170,
  /** The freeze when the sweep lands (s). */
  hitstop: 0.1,
});

/** Wind: a long dash through foes; a phantom lingers where it began and cuts everything passed. */
export const PHANTOM_STEP = deepFreeze({
  name: 'Phantom Step',
  short: 'Step',
  text: 'A long dash nothing can touch; your phantom lingers and cuts every foe you passed for 1.',
  /** Travel time (s) at `speed` (px/s): about four and a half tiles. */
  duration: 0.22,
  speed: 330,
  /** Untouchable for the travel plus this (s). */
  shieldExtra: 0.12,
  /** The phantom cuts this long after the dash ends (s). */
  strikeDelay: 0.08,
  /** The phantom fades over this (s). */
  fade: 0.45,
  damage: 1,
  /** The cut covers the path, from this far above the body's top to its feet (px). */
  above: 6,
  /** The freeze when the cut lands (s). */
  hitstop: 0.06,
});

/** Ember: a bolt of flame that flies until it hits something, then bursts. */
export const EMBER_BOLT = deepFreeze({
  name: 'Ember Bolt',
  short: 'Bolt',
  text: 'A bolt of flame that flies until it hits something, then bursts for 2.',
  /** The flame gathers in the hand: the bolt leaves at this time (s). */
  windup: 0.12,
  /** The cast ends (s). */
  doneAt: 0.3,
  /** Run speed while casting, as a share of the run (ratio). */
  plantedSlow: 0.35,
  speed: 240,
  /** A bolt that hits nothing burns out after this (s). */
  life: 1.6,
  damage: 2,
  /** Where the bolt leaves the hand, from the wanderer's centre x and top (px). */
  hand: { forward: 9, down: 9 },
  /** The bolt's hit box, centred on it (px). */
  box: { w: 10, h: 8 },
  /** How long the burst shows (s). */
  burst: 0.3,
  /** The freeze when the bolt bursts on a foe (s). */
  hitstop: 0.08,
});

/** Bulwark: a short charge behind a raised guard that blocks blows from the front. */
export const SHIELD_BASH = deepFreeze({
  name: 'Shield Bash',
  short: 'Bash',
  text: 'A short charge behind your guard; blows from the front are blocked, and the foe you hit takes 1 and is stunned.',
  /** The guard comes up: no movement yet (s). */
  windup: 0.1,
  /** The charge runs until this time (s). */
  chargeEnd: 0.34,
  /** The cast ends (s). */
  doneAt: 0.46,
  /** Charge speed (px/s): about three tiles. */
  speed: 200,
  damage: 1,
  /** Foes are stunned this long; bosses are not stunned (s). */
  stun: 1.2,
  /** The bash's reach in front of the body (px). */
  reach: 12,
  /** The wanderer bounces back off the foe (px/s). */
  recoilVx: 90,
  /** The freeze when the bash lands (s). */
  hitstop: 0.12,
});

export const SKILLS = Object.freeze({
  'rising-arc': RISING_ARC,
  'phantom-step': PHANTOM_STEP,
  'ember-bolt': EMBER_BOLT,
  'shield-bash': SHIELD_BASH,
});

/** The skill a class carries. */
export function skillOf(cls: ClassId): SkillId {
  return CLASS_SKILL[cls];
}
