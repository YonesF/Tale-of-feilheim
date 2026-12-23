/**
 * How the title lies on a screen (T-167): the size of the native pixel, and where the Guardian, the cliff and the
 * wanderer stand around the menu. Pure, so every size can be tested.
 */
import { H } from './types.ts';

/** How the screen is divided: the native pixel's size in device pixels, the view in native pixels, and its shape. */
export interface Fit { n: number; vw: number; vh: number; shape: 'wide' | 'short' | 'side' | 'tall' }

/**
 * The native pixel for a screen of cw × ch device pixels: a whole number of them, so pixels stay even and sharp.
 * Wide screens show at least 330 native pixels of height (300 where the next size down would look small); tall ones
 * are as large as lets the menu's stone fit across. Low ones (a phone on its side) set the logo beside the menu
 * instead of over it, so the menu can be large enough for a finger.
 */
export function fitFor(cw: number, ch: number, dpr = 1): Fit {
  const tall = cw / ch < 1.15, side = !tall && ch / dpr < 480;
  let n: number;
  if (tall) n = Math.min(Math.floor(cw / 190), Math.floor(ch / 370));
  else if (side) n = Math.min(Math.floor(ch / 232), Math.floor(cw / 430));
  else {
    n = Math.floor(ch / 330);
    if (ch / Math.max(1, n) > 480 && ch / (n + 1) >= 300) n++;
    n = Math.min(n, Math.floor(cw / 390));
  }
  n = Math.max(1, n);
  const vw = Math.ceil(cw / n), vh = Math.ceil(ch / n);
  return { n, vw, vh, shape: tall ? 'tall' : side ? 'side' : vh < 350 || vw < 600 ? 'short' : 'wide' };
}

/** Where things stand in the view (native px from its top left): the Guardian's axis, the world's top, the cliff. */
export interface Stage { gx: number; oy: number; tip: number; turf: number; heroX: number; hearthX: number }

/**
 * Stages the scene around the menu. Wide: the cliff runs in from the left under the menu's stone and ends past it,
 * the wanderer near its tip, the Guardian over the valley at the right. Tall: the Guardian rises between the logo
 * and the menu, and the cliff's turf lies along the menu's top.
 */
export function stageFor(f: Fit, menuRight: number, menuTop: number, logoBottom: number): Stage {
  const { vw, vh } = f;
  if (f.shape === 'tall') {
    const turf = Math.round(menuTop) + 3;
    return {
      gx: Math.round(vw * 0.57), oy: Math.round(Math.max(turf - 250, Math.min(turf - 190, logoBottom - 26))),
      tip: vw + 230, turf, heroX: -230 - vw + 34, hearthX: -230 - vw + 74,
    };
  }
  if (f.shape === 'side') {
    const gx = Math.max(Math.round(menuRight) + 150, vw - 84);
    return { gx, oy: Math.max(vh - H, -14), tip: Math.min(gx - 40, Math.round(menuRight) + 128), turf: vh - 14, heroX: -46, hearthX: -84 };
  }
  let gx = Math.round(vw * 0.715);
  // Far wider than the scene is composed for: the Guardian stays within reach of the menu.
  gx = Math.min(gx, Math.round(menuRight) + 420);
  gx = Math.max(gx, Math.min(vw - 96, Math.round(menuRight) + 196));
  const tip = Math.min(Math.round(menuRight) + 142, gx - 66);
  // Never behind the menu, however narrow the screen.
  const heroX = Math.max(-56, Math.round(menuRight) + 30 - tip);
  return { gx, oy: Math.max(vh - H, -20), tip, turf: vh - (f.shape === 'short' ? 26 : 40), heroX, hearthX: heroX - 40 };
}
