/**
 * Drops, chests, urns and pickup physics balance tables (T-004).
 *
 * Every value is copied verbatim from Game.resolveBlade(), Game.interact(),
 * Game.drop(), Game.relicFrom() and Game.updatePickups().
 * Deep-frozen and free of browser globals.
 */
import { deepFreeze } from './freeze.ts';

/** Soul drops, flask drop probabilities and pickup behaviour. */
export const DROPS = deepFreeze({
  /** Hard cap on souls spawned by a single drop() call, even under Blessing of Souls (souls). */
  maxSoulsPerDrop: 40,
  /** Breakable crypt urns. */
  urn: {
    /** Minimum souls dropped by a shattered urn (souls). */
    soulsMin: 1,
    /** Integer span added via Math.floor(Math.random() * soulsSpan) -> 1..3 (souls). */
    soulsSpan: 3,
    /** Probability of dropping an ember flask (0..1). */
    flaskChance: 0.18,
    /** Urn hit box around its bottom-centre position (px). */
    box: { halfWidth: 5, height: 13, width: 10 },
  },
  /** Fallback drop when opening a relic chest after all relics are already owned. */
  relicChestFallback: {
    /** Souls dropped instead of a duplicate relic (souls). */
    souls: 12,
    /** Probability of dropping an ember flask (0..1). */
    flaskChance: 0.5,
  },
  /** Lore keepsake chest drop (e.g. Aurelheim sun-medallion chest). */
  keepsakeChest: {
    /** Souls dropped on first open (souls). */
    souls: 12,
    /** Probability of dropping an ember flask (0..1). */
    flaskChance: 1,
  },
  /** Pickup motion, magnetisation and collection rules. */
  pickup: {
    /** Minimum age before a soul or flask pickup can be collected (s). */
    collectDelay: 0.3,
    /** Distance from player centre within which a soul is collected (px). */
    soulCollectRadius: 9,
    /** Minimum age before a soul begins magnetising toward the player (s). */
    soulMagnetDelay: 0.45,
    /** Maximum distance at which a soul magnetises toward the player (px). */
    soulMagnetRadius: 80,
    /** Extra magnetic acceleration when right next to the player (px/s²). */
    soulMagnetAccelMax: 900,
    /** Base magnetic acceleration at the edge of the magnet radius (px/s²). */
    soulMagnetAccelBase: 220,
    /** Velocity damping rate while magnetising (1/s). */
    soulMagnetDrag: 4,
    /** Gravity applied to unmagnetised pickups (px/s²). */
    gravity: 620,
    /** Terminal downward speed of falling pickups (px/s). */
    maxFall: 300,
    /** Minimum downward speed needed to bounce off the floor (px/s). */
    bounceMinVy: 40,
    /** Vertical speed retained on a floor bounce (ratio). */
    bounceRestitution: 0.35,
    /** Horizontal speed retained on a floor bounce (ratio). */
    bounceFriction: 0.6,
    /** Ember flask pickup overlap box around its bottom-centre position (px). */
    flaskBox: { halfWidth: 5, height: 11, width: 10 },
    /** Time a spawned relic rises before flying to the player (s). */
    relicRiseDuration: 0.9,
    /** Upward rise speed of a spawned relic (px/s). */
    relicRiseSpeed: 22,
    /** Exponential homing rate after relicRiseDuration (1/s). */
    relicChaseRate: 6,
    /** Distance from player centre at which a flying relic is granted (px). */
    relicCollectRadius: 8,
  },
});
