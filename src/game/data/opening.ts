/**
 * The opening film, "The Fall of the Golden Crown" (T-082, D-060): the player's timings, levels and caption size, and
 * the kneel that follows it in play. Pure, deep-frozen and free of browser globals, so Node tests import it.
 */
import { deepFreeze } from './freeze.ts';

/** The film's player (`playOpening()` in src/game/systems/opening.ts). */
export const FILM = deepFreeze({
  /** The film's level at full master volume, before the slider's square law (× of the video's full scale). */
  gain: 0.85,
  /** The film's shape until its own size is known: the poster and the letterbox use it (width ÷ height). */
  aspect: 16 / 9,
  /** The control bar, Skip with it, first shows this long after the film appears, not under a hand still on Begin (s). */
  barAfter: 1,
  /** The control bar hides after this long without input (s). */
  barHide: 2.5,
  /** A skip ramps the film's volume to silence and fades its picture (`--op-fade`) over this long, then stops it (s). */
  skipRamp: 0.25,
  /** On the way into play, the game's wind starts this long before the film's end, so it is rising at the cut (s). */
  windLead: 2,
  /** A film that should be playing but has not moved for this long has stalled: its words carry on without it (s). */
  stallAfter: 15,
  /** The safety timer: a film still running this long past its own length, in playing time, is given up (s). */
  safetyMargin: 15,
  /** A caption's size: this share of the video's displayed height (fraction of the height). */
  captionScale: 0.048,
  /** …never smaller than this (CSS px). */
  captionMinPx: 14,
  /** A caption takes at most this many lines; a longer one is set smaller, down to `captionMinPx` (lines). */
  captionLines: 2,
  /** …and counts as longer only past this much of a further line, so rounding never shrinks it (lines). */
  captionLineSlack: 0.5,
  /** Below this picture width the captions may take nearly all of it, to keep to two lines on a phone (CSS px). */
  captionNarrowBelow: 600,
  /** How often the watchdog looks for a stall and the safety timer (s). */
  watchEvery: 0.5,
});

/** The handover into play: `Game.start()` with `GameOptions.opening` (T-082). */
export const OPENING = deepFreeze({
  /**
   * The kneel-and-rise after the film, as the memory's end wakes the captain (`awakeningT`): the wanderer kneels
   * until 0.35 s are left, then stands, and input waits until it is over (s).
   */
  kneel: 1.25,
  /** The HUD fades in over this long under the first frames (game.ts hands it to game.css as `--hud-fade`) (s). */
  hudFade: 0.25,
  /** The fade's class comes off this long after `hudFade`, as the fade starts with the first frame (s). */
  hudFadeSlack: 0.1,
});
