/**
 * Player balance tables (T-004): movement physics, body/hurtbox, blade, dash,
 * health, damage, knockback, shove, healing and hazards.
 *
 * Every value is copied verbatim from the original logic (no rescaling; D-010
 * remains Proposed under Q-005). Deep-frozen and free of browser globals.
 */
import { deepFreeze } from './freeze.ts';

/** Core platformer movement physics (re-exported by src/game/engine/physics.ts). */
export const PHYS = deepFreeze({
  /** Base downward gravity (px/s²). */
  gravity: 900,
  /** Terminal downward fall speed (px/s). */
  maxFall: 360,
  /** Base horizontal top run speed (px/s). */
  run: 92,
  /** Horizontal ground acceleration (px/s²). */
  accel: 900,
  /** Horizontal ground deceleration when no direction is held (px/s²). */
  decel: 1300,
  /** Share of ground acceleration available while airborne (ratio). */
  airControl: 0.65,
  /** Jump take-off upward speed (px/s). */
  jump: 282,
  /** Upward speed cap when the jump button is released early for a short hop (px/s). */
  jumpCut: 110,
  /** Grace period to still jump after walking off a ledge (s). */
  coyote: 0.1,
  /** Input buffer window for a jump pressed shortly before landing (s). */
  buffer: 0.12,
});

/** Player physics collider dimensions and hurtbox insets. */
export const PLAYER_BODY = deepFreeze({
  /** Physics collider width (px). */
  width: 10,
  /** Physics collider height (px). */
  height: 22,
  /** Horizontal hurtbox inset from each side of the body collider (px). */
  hurtInsetX: 1,
  /** Top hurtbox inset from the top of the body collider (px). */
  hurtInsetTop: 3,
});

/** Ground/air movement modifiers applied around PHYS in Game.update(). */
export const PLAYER_MOVEMENT = deepFreeze({
  /** Grounded run-speed multiplier while mid-swing (ratio). */
  attackSlowFactor: 0.35,
  /** Share of ground deceleration applied while airborne with no horizontal input (ratio). */
  airDecelFactor: 0.4,
  /** Share of ground deceleration applied while stunned, shoved or dying (ratio). */
  stunDecelFactor: 0.35,
  /** Gravity multiplier while falling downward (ratio). */
  fallGravityMultiplier: 1.35,
  /** Gravity multiplier near jump apex while holding jump (ratio). */
  apexGravityMultiplier: 0.55,
  /** Vertical speed band defining the jump apex float window (px/s). */
  apexVyThreshold: 45,
});

/** Player-only handling. Keep normal run, jump arcs and dash travel independent. */
export const FLOW = deepFreeze({
  turnBrake: 2100, // px/s² while holding against momentum on foot
  airTurnBrake: 1500,
  cornerAssist: 3, // px of head clearance on ascent
  vaultBoost: 60, // extra px/s on a forward jump out of a grounded dash
  vaultDecay: 300, // px/s²
});

/** Player blade swing timings, hit box, damage and recoil. */
export const BLADE = deepFreeze({
  /** Time after swing start when the blade hit box becomes active (s). */
  activeStart: 0.05,
  /** Time after swing start when the blade hit box stops hitting (s). */
  activeEnd: 0.14,
  /** Earliest time in a swing when a second swing can chain (s). */
  chainAt: 0.2,
  /** Total duration of one swing (s). */
  doneAt: 0.27,
  /** Attack input buffer duration (s). */
  buffer: 0.16,
  /** Base blade damage per hit without Bloodstone (hearts / HP). */
  damage: 1,
  /** Blade hit box relative to player centre x and top y, matching the drawn crescent. */
  box: {
    /** Right-facing x offset from player centre (px). */
    offsetX: 1,
    /** Left-facing x offset subtracted from player centre (px). */
    leftOffsetX: 31,
    /** Vertical offset from player top y (px). */
    offsetY: -5,
    /** Hit box width (px). */
    width: 30,
    /** Hit box height (px). */
    height: 27,
  },
  /** Backward velocity kick applied when landing a hit while grounded (px/s). */
  groundedRecoilVx: 30,
  /** Swings needed to shatter the hollow crypt's cracked ossuary wall (hits). */
  crackedWallHits: 3,
});

/** Player dash timings, speed, shield and cooldowns. */
export const DASH = deepFreeze({
  /** Active dash travel duration (s). */
  duration: 0.16,
  /** Horizontal speed during dash (px/s). */
  speed: 265,
  /** Base cooldown after a full dash without Phantom Sigil or Blessing of Wind (s). */
  cooldown: 0.45,
  /** Fixed cooldown when a dash is cut short by colliding with a wall (s). */
  wallBounceCooldown: 0.3,
  /** Invulnerability shield extension beyond dash duration without Phantom Sigil (s). */
  shieldExtra: 0.04,
  /** Dash input buffer duration (s). */
  buffer: 0.12,
});

/** Player health, taking damage, knockback, shove, healing, respawn and trap hazards. */
export const PLAYER_HEALTH = deepFreeze({
  /** Base maximum health without Emberheart (hearts). */
  baseMaxHearts: 5,
  /** Post-hit invulnerability window (s). */
  invulnerableDuration: 1.0,
  /** Control lock / hurt pose duration after taking a hit (s). */
  hurtStunDuration: 0.24,
  /** Horizontal knockback speed on taking damage (px/s). */
  knockbackVx: 150,
  /** Upward knockback speed on taking damage (px/s). */
  knockbackVy: 170,
  /** Maximum horizontal distance from a shove origin that affects the player (px). */
  shoveRange: 90,
  /** Upward impulse as a fraction of horizontal shove force (ratio). */
  shoveUpFactor: 0.55,
  /** Control lock duration after being shoved (s). */
  shoveStunDuration: 0.3,
  /** Hearts restored immediately on collecting an ember flask (hearts). */
  flaskHeal: 2,
  /** Delay after death before respawning at the last rested shrine (s). */
  respawnDelay: 2.3,
  /** Duration of resting kneel at a shrine (s). */
  shrineRestDuration: 1.1,
  /** Environmental hazard damage and bounce values. */
  hazards: {
    /** Damage dealt by spike pits and timed spikes (hearts). */
    spikeDamage: 1,
    /** Upward bounce speed applied by timed spikes (px/s). */
    timedSpikeBounceVy: 230,
    /** Damage dealt by pendulum blades (hearts). */
    pendulumDamage: 1,
    /** Cutting-edge collision radius of a pendulum blade head (px). */
    pendulumHitRadius: 9,
  },
});
