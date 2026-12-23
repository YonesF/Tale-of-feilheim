/**
 * The living title scene (T-110, T-167): shared types. The scene is painted in native pixels onto small canvases (about
 * 640 × 360) that the page shows enlarged by a whole number of device pixels, so every pixel is the same size and
 * sharp. World x counts from the Guardian's axis, from LEFT to W; y = H is the foot of a 360 px tall view.
 */
import type { Planes } from './planes.ts';

export const W = 440;
export const H = 360;
/** The world's left edge in native pixels: wide windows show more of the land west of the view. */
export const LEFT = -900;
/** The Guardian's helm, which the sun and the moon come to stand behind. */
export const HELM = { x: -6, y: 84 };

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

/** How a frame is drawn: every plane's context is moved so its units are world pixels. */
export interface Frame {
  planes: Planes;
  /** The plane in front of everything (falling things, sparks), at the screen's own resolution. */
  air: CanvasRenderingContext2D;
  /** Rounds a world place in `air` to a device pixel. */
  snap(v: number): number;
  /** The world's x and y range on screen. */
  viewL: number;
  viewR: number;
  viewT: number;
  viewB: number;
  /** Where the cliff's tip and turf lie, and the wanderer on it (world px); whether the screen is tall. */
  cliffX: number;
  cliffY: number;
  heroX: number;
  hearthX: number;
  tall: boolean;
  /** The menu's focused or pointed-at item, as the light it throws: its place (world px) and strength 0..1. */
  lit: { x: number; y: number; k: number };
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
