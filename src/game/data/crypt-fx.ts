/**
 * Frame table of the Hollow Crypt's combat effect sheet (`world/crypt-fx.png`), shared by
 * `scripts/bake-crypt-fx.mjs` (which paints it from scratch with PixelFX core) and `world/crypt-art.ts`.
 * Each effect occupies its own row; `ox, oy` is the anchor inside each frame (feet, impact point or projectile centre).
 */
import { deepFreeze } from './freeze.ts';

export interface CryptFx {
  w: number;
  h: number;
  ox: number;
  oy: number;
  frames: number;
  fps: number;
  loop: boolean;
}

const fx = (w: number, h: number, ox: number, oy: number, frames: number, fps: number, loop = false): CryptFx => ({
  w,
  h,
  ox,
  oy,
  frames,
  fps,
  loop,
});

export const CRYPT_FX = deepFreeze({
  // Ashen Acolyte
  cinderGather: fx(48, 48, 24, 24, 10, 18, true),
  cinderOrb: fx(36, 36, 18, 18, 8, 20, true),
  ashRune: fx(52, 28, 26, 22, 10, 16, true),
  emberPillar: fx(48, 104, 24, 96, 12, 24),
  // Crypt Wraith
  wraithMist: fx(60, 60, 30, 48, 10, 22),
  wraithOmen: fx(48, 48, 24, 42, 10, 18, true),
  soulScythe: fx(80, 66, 22, 42, 9, 26),
  // Oathbound Sentinel
  cinderCleave: fx(92, 78, 28, 66, 10, 24),
  emberSpike: fx(44, 58, 22, 52, 10, 24),
  // The Forgotten Guardian
  guardSlam: fx(128, 76, 64, 64, 12, 24),
  guardSweep: fx(104, 58, 26, 42, 9, 26),
  guardCharge: fx(76, 54, 22, 34, 8, 22, true),
  guardRoar: fx(156, 104, 78, 78, 12, 22),
  craterMark: fx(96, 36, 48, 26, 10, 18, true),
  emberCrater: fx(160, 108, 80, 92, 14, 24),
  pyrePillar: fx(72, 136, 36, 126, 14, 24),
  cruciblePull: fx(156, 94, 78, 68, 12, 18, true),
  cinderNova: fx(176, 132, 88, 92, 14, 24),
  emberShard: fx(32, 32, 16, 16, 8, 24, true),
});

export type CryptFxId = keyof typeof CRYPT_FX;

/** Row top offset (px) for each effect, in table order. */
export const CRYPT_FX_ROWS: Readonly<Record<CryptFxId, number>> = (() => {
  let y = 0;
  const out = {} as Record<CryptFxId, number>;
  for (const id of Object.keys(CRYPT_FX) as CryptFxId[]) {
    out[id] = y;
    y += CRYPT_FX[id].h;
  }
  return Object.freeze(out);
})();
