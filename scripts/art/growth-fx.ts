/**
 * The level-up moment's effect (T-075, D-058): `fx.kindleup`, an ember ring that kindles at the wanderer's feet and
 * rises off him as sparks, then motes. Three frames of 24 × 40, anchored at the feet, shown 0.15 s each.
 *
 * Painted in blows.ts (T-173) with the brush every effect shares; the light is added at runtime by the light pass, not painted
 * in. The frames are packed in the rows below the Cloakwright's stall, after the class skills' frames, so no other
 * frame moves; they are their own sheet in code (`growthFxSprites()`) with their own count pin, so the class skills'
 * pin stays as it is.
 */
import type { Pixmap } from '../lib/pixmap.ts';
import { kindleupFrames } from './blows.ts';

export const KINDLEUP_W = 24;
export const KINDLEUP_H = 40;
/** The level-up's frames, named as the atlas keys them. */
export function growthFxSprites(): Array<{ name: string; img: Pixmap }> {
  return kindleupFrames().map((img, i) => ({ name: `fx.kindleup.${i}`, img }));
}
