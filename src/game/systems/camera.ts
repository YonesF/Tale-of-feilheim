/**
 * The camera's height (T-053, D-044; pays TD-019).
 *
 * Areas one screen tall (15 rows) keep today's framing exactly: the camera's y is fixed, the ground near the bottom of
 * the view and, outdoors, a strip of sky above the world's top. Taller areas get a vertical camera that frames the
 * floor the wanderer stands on, holds still through ordinary jumps, follows falls with a look-ahead, and never lets the
 * wanderer leave the view. Pure, so tests/camera.test.ts runs it without a browser; game.ts owns the state.
 */
import { deepFreeze } from '../data/freeze.ts';

/** The tallest view worth drawing, and the height of every area made before T-053 (rows). */
export const VIEW_ROWS = 15;

/** Framing for areas taller than the view. */
export const CAM_V = deepFreeze({
  /** Where the floor being framed sits, as a share of the view's height from its top (ratio). */
  feetAt: 0.68,
  /** The wanderer's head never comes closer than this to the view's top edge (px). */
  topMargin: 56,
  /** The wanderer's feet never come closer than this to the view's bottom edge (px). */
  bottomMargin: 40,
  /** Falling faster than this starts the downward look-ahead (px/s). */
  leadFrom: 160,
  /** Look-ahead per px/s of fall speed above `leadFrom` (s). */
  lead: 0.25,
  /** The most the camera looks ahead below a fall (px); reached near the 360 px/s terminal fall. */
  leadMax: 48,
  /** Easing rate towards the framing (1/s); the horizontal camera uses 7. */
  ease: 6,
  /** Closer than this to its framing, the camera settles on it (px). */
  settle: 0.25,
});

/** The body the camera frames: the wanderer's box, fall speed and footing. */
export interface FramedBody {
  readonly y: number;
  readonly h: number;
  readonly vy: number;
  readonly grounded: boolean;
}

/** The vertical camera's memory: the feet height of the floor it frames (px). */
export interface VerticalCam {
  anchor: number;
}

export interface CamYBounds {
  readonly min: number;
  readonly max: number;
}

/** True for areas taller than one view; only they get the vertical camera. */
export function isTall(rows: number): boolean {
  return rows > VIEW_ROWS;
}

/** Today's fixed height: the area's bottom (`areaH`, px) at the view's bottom, less the outdoor strip of sky (px). */
export function fixedCamY(areaH: number, outdoor: boolean, viewH: number): number {
  return areaH - viewH - (outdoor ? 8 : 0);
}

/** How far the camera may travel: from the area's top (a strip of sky above it outdoors) to `fixedCamY()`. */
export function camYBounds(areaH: number, outdoor: boolean, viewH: number): CamYBounds {
  const max = fixedCamY(areaH, outdoor, viewH);
  return { min: Math.min(outdoor ? -8 : 0, max), max };
}

const clamp = (v: number, b: CamYBounds) => Math.max(b.min, Math.min(b.max, v));

/** The look-ahead below a fast fall past the framed floor (px); the way down from an ordinary jump has none. */
export function lookAhead(st: VerticalCam, body: FramedBody): number {
  if (body.grounded || body.vy <= CAM_V.leadFrom || body.y + body.h < st.anchor) return 0;
  return Math.min(CAM_V.leadMax, (body.vy - CAM_V.leadFrom) * CAM_V.lead);
}

/** Where the camera wants to be, on a whole pixel: the framed floor at `feetAt`, plus the look-ahead. */
export function camYTarget(st: VerticalCam, body: FramedBody, viewH: number, b: CamYBounds): number {
  return clamp(Math.round(st.anchor - viewH * CAM_V.feetAt + lookAhead(st, body)), b);
}

/** Frames the body at once (entering an area, a resize): the floor under its feet becomes the anchor. */
export function snapCamY(st: VerticalCam, body: FramedBody, viewH: number, b: CamYBounds): number {
  st.anchor = body.y + body.h;
  return camYTarget(st, body, viewH, b);
}

/**
 * One step of the vertical camera. Standing frames the floor; jumping holds the frame until the head nears the top;
 * falling below the framed floor follows the feet, looking ahead; the hard margins keep the body in view.
 */
export function followCamY(y: number, st: VerticalCam, body: FramedBody, viewH: number, b: CamYBounds, dt: number): number {
  const feet = body.y + body.h;
  if (body.grounded || feet > st.anchor) st.anchor = feet;
  const want = camYTarget(st, body, viewH, b);
  let next = y + (want - y) * Math.min(1, dt * CAM_V.ease);
  if (Math.abs(want - next) < CAM_V.settle) next = want;
  next = Math.min(next, body.y - CAM_V.topMargin);
  next = Math.max(next, feet + CAM_V.bottomMargin - viewH);
  return clamp(next, b);
}

/** The area the camera frames: its height in tiles, and whether sky shows above it. */
export interface FramedArea {
  readonly rows: number;
  readonly outdoor: boolean;
}

/**
 * The camera's height in any area: the fixed height when the area is one view tall (as before T-053), otherwise the
 * vertical camera, snapped on entering or resizing and followed each step.
 */
export function cameraY(
  area: FramedArea,
  tile: number,
  viewH: number,
  y: number,
  st: VerticalCam,
  body: FramedBody,
  snap: boolean,
  dt = 0,
): number {
  if (!isTall(area.rows)) return fixedCamY(area.rows * tile, area.outdoor, viewH);
  const b = camYBounds(area.rows * tile, area.outdoor, viewH);
  return snap ? snapCamY(st, body, viewH, b) : followCamY(y, st, body, viewH, b, dt);
}
