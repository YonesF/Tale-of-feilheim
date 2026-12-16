/**
 * How much of the world one screen shows (T-147): whole screen pixels to an art pixel, so nothing ever blurs, and fewer
 * of them the further out the player sets the camera. Pure: tests/view.test.ts.
 */
import type { Zoom } from '../../scripts/settings.ts';

/** The widest and tallest view the zoomed-out camera may show (art px): past this the wanderer is lost in it. */
export const ZOOM_MAX = { w: 720, h: 372 } as const;
const SHARE: Record<Zoom, number> = { normal: 1, far: 0.75, farthest: 0.6 };

/**
 * Screen pixels to an art pixel in a view of `devW` × `devH` screen pixels. `areaW` (art px) is how wide the place is: a
 * room narrower than the view would only gain walls of nothing, so there the camera stays as near as it must.
 */
export function viewScale(devW: number, devH: number, portrait: boolean, zoom: Zoom = 'normal', areaW = Infinity): number {
  const base = Math.max(1, Math.min(Math.round(devH / (portrait ? 230 : 216)), Math.floor(devW / 184)));
  if (zoom === 'normal') return base;
  const least = Math.max(Math.ceil(devW / Math.min(ZOOM_MAX.w, areaW)), Math.ceil(devH / ZOOM_MAX.h));
  return Math.max(1, Math.min(base, Math.max(Math.round(base * SHARE[zoom]), least)));
}

/** The steps that differ from each other on a screen of this size: a small one may have only one step out, or none. */
export function zoomSteps(devW: number, devH: number, portrait: boolean): Zoom[] {
  const [normal, far, farthest] = (['normal', 'far', 'farthest'] as const).map((z) => viewScale(devW, devH, portrait, z)) as [number, number, number];
  return ['normal', ...(far < normal ? (['far'] as const) : []), ...(farthest < far ? (['farthest'] as const) : [])];
}
