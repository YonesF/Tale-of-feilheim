/**
 * The living title scene (T-110): shared types. The scene is painted in code in native pixels, a 480 × 270 view of
 * a world that runs from x = LEFT to x = W (wide screens see more to the left), and drawn to a canvas at the
 * screen's resolution, so slow motion stays smooth while the pixels stay crisp.
 */
export const W = 480;
export const H = 270;
/** The world's left edge in native pixels: wide windows show more of the land west of the view. */
export const LEFT = -160;

export const SEASONS = ['autumn', 'winter', 'spring', 'summer'] as const;
export type SeasonId = (typeof SEASONS)[number];

/** The world's state at a moment: time of day, season and weather, all continuous so everything can fade. */
export interface Env {
  /** Scene seconds since the cycle began. */
  t: number;
  /** Time of day, 0..1: 0 midnight, 0.25 sunrise, 0.5 noon, 0.75 sunset. */
  day: number;
  /** Season position, 0..4, wrapping: 0 autumn, 1 winter, 2 spring, 3 summer. */
  season: number;
  /** Blend weights of the four seasons, summing to 1 (at most two non-zero). */
  weights: Readonly<Record<SeasonId, number>>;
  /** The sun and the moon in native pixels; alt is -1 (far below) .. 1 (high); phase 0..1 (0.5 full). */
  sun: { x: number; y: number; alt: number };
  moon: { x: number; y: number; alt: number; phase: number };
  /** Daylight, 0 deep night .. 1 full day. */
  light: number;
  /** Sunrise or sunset glow, 0..1. */
  warmth: number;
  /** Snow lying on the ground and roofs, 0..1. */
  snow: number;
  /** What falls, and how much (0..1). */
  precip: { kind: 'none' | 'snow' | 'rain' | 'petals' | 'leaves'; amount: number };
  /** Northern lights, 0..1. */
  aurora: number;
  /** Valley mist, 0..1. */
  fog: number;
  /** Wind, -1..1 (negative blows west). */
  wind: number;
  /** Cloud cover, 0..1. */
  cloud: number;
}

/** How a frame is drawn: the context is already transformed so 1 unit = 1 native pixel. */
export interface Frame {
  ctx: CanvasRenderingContext2D;
  /** Native-to-canvas scale (device pixels per native pixel), for 1-device-pixel details. */
  s: number;
  /** The native x range on screen (LEFT ≤ viewL < viewR ≤ W) and the y range (0..viewB). */
  viewL: number;
  viewR: number;
  viewB: number;
  /** Pointer parallax, -1..1, eased: layers shift by depth × px (a few native pixels at most). */
  px: number;
  py: number;
  /** Seconds since the last frame (0 for a still frame, and for the first frame after the scene wakes). */
  dt: number;
  /**
   * A still frame (a held frame, or reduced motion): whatever is drawn in slices over frames (the land's light,
   * the sky's one-off painting) is finished at once. A moving frame never is, even its first (dt = 0).
   */
  still: boolean;
  /** Real seconds, for animation that runs regardless of the cycle (flicker, flutter). */
  now: number;
  /** Reduced motion: draw a still, calm frame (no falling particles, no flicker). */
  reduced: boolean;
}
