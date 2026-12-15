/**
 * The frame table of Stjernheim's effect sheet (`world/stjernheim-fx.png`), read by the baker that paints it
 * (`scripts/bake-stjernheim-fx.mjs`) and by the game that draws it. Each effect has a row of its own.
 * `ox, oy` is the anchor inside a frame: the feet, the point of impact or the middle of a projectile.
 */
import { deepFreeze } from './freeze.ts';

export interface StarFx {
  w: number;
  h: number;
  ox: number;
  oy: number;
  frames: number;
  fps: number;
  loop: boolean;
}

const fx = (w: number, h: number, ox: number, oy: number, frames: number, fps: number, loop = false): StarFx => ({ w, h, ox, oy, frames, fps, loop });

export const STAR_FX = deepFreeze({
  // Warnings
  gather: fx(64, 64, 32, 32, 12, 18, true),
  // Astrolabe Sentry
  ring: fx(36, 36, 18, 18, 8, 22, true),
  slam: fx(120, 52, 60, 46, 12, 24),
  // Star Acolyte
  node: fx(28, 28, 14, 14, 8, 22),
  nova: fx(96, 96, 48, 48, 12, 26),
  // Lensbearer
  muzzle: fx(52, 52, 26, 26, 8, 24),
  flare: fx(92, 92, 46, 46, 12, 26),
  // Cometling
  comet: fx(40, 40, 20, 22, 8, 20, true),
  crater: fx(72, 52, 36, 46, 14, 20),
  // Gravity Leech
  well: fx(128, 72, 64, 60, 14, 16, true),
  implode: fx(128, 84, 64, 66, 12, 26),
  spine: fx(36, 48, 18, 42, 10, 26),
  // Prism Knight
  lance: fx(60, 44, 14, 28, 8, 24, true),
  shard: fx(22, 22, 11, 11, 8, 22, true),
  // Falling stars, small and great
  fallstar: fx(64, 112, 32, 104, 12, 26),
  // Sorenna
  crescent: fx(112, 76, 34, 60, 10, 28),
  planet: fx(34, 34, 17, 17, 12, 16, true),
  noon: fx(56, 32, 28, 0, 8, 20, true),
  eclipse: fx(216, 152, 108, 110, 14, 26),
  corona: fx(48, 72, 24, 64, 10, 20, true),
  divewave: fx(34, 34, 17, 28, 8, 22, true),
  impact: fx(152, 96, 76, 84, 14, 24),
  // The realm
  bloom: fx(88, 88, 44, 44, 16, 22),
  crown: fx(44, 24, 22, 14, 12, 14, true),
  wellwind: fx(36, 64, 18, 0, 12, 16, true),
  birth: fx(64, 72, 32, 62, 14, 20),
  barrier: fx(28, 32, 14, 0, 12, 16, true),
});

export type StarFxId = keyof typeof STAR_FX;

/** Where each row starts, in table order. */
export const STAR_FX_ROWS: Readonly<Record<StarFxId, number>> = (() => {
  let y = 0;
  const out = {} as Record<StarFxId, number>;
  for (const id of Object.keys(STAR_FX) as StarFxId[]) {
    out[id] = y;
    y += STAR_FX[id].h;
  }
  return Object.freeze(out);
})();
