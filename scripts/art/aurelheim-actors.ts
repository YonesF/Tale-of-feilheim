/**
 * Aurelheim's Royal Order, its king and their light magic (T-049, D-040). The five figures are sculpted in
 * aurelheim-court.ts (T-172) and handed on from here; the light-magic effects are painted below.
 */
import { Pixmap, bayer, withAlpha, type Color } from '../lib/pixmap.ts';
import { A } from './aurelheim-palette.ts';
import { courtFx } from './blows.ts';
import { CLOTH, selout } from './aurelheim-paint.ts';

export { aldricFrames, archerFrames, championFrames, sentinelFrames, swordsmanFrames } from './aurelheim-court.ts';

// ── Aurelheim Combat & Boss Light-Magic VFX ────────────────────────────

export function aurelheimFx(): Record<string, Pixmap[]> {
  const out: Record<string, Pixmap[]> = {};

  // Dawn arrow: an ivory shaft, a bright steel head, sky-blue fletching.
  out['fx.arrow'] = [0, 1].map((f) => {
    const img = new Pixmap(18, 7);
    // A thin ash shaft with a gold-lit top edge.
    img.hline(3, 12, 3, A.wood3);
    img.hline(5, 11, 3, A.wood4);
    img.set(8, 3, A.gold5);
    // A bright steel broadhead pointing forward.
    img.set(13, 2, A.steel4);
    img.hline(13, 15, 3, A.steel5);
    img.set(16, 3, A.steel6);
    img.set(13, 4, A.steel2);
    img.set(14, 3, A.steel6);
    // Sky-blue fletching.
    img.hline(1, 3, 2, CLOTH[4]);
    img.hline(1, 3, 4, CLOTH[2]);
    img.set(0, 1, CLOTH[5]);
    img.set(0, 5, CLOTH[3]);
    img.set(2, 3, A.ivory5);
    selout(img);
    // A gold glint trailing on the second frame.
    if (f === 1) {
      img.put(16, 3, A.sun4);
      img.put(17, 3, withAlpha(A.gold6, 200));
    }
    return img;
  });

  // The sovereign's cut, the pillar of judgment, the crown's orbs and the seal on the floor (blows.ts, T-173).
  Object.assign(out, courtFx());

  // Warm radial glows (sunlight, and the corruption's crimson).
  const makeGlow = (r: number, color: Color) => {
    const img = new Pixmap(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++)
      for (let x = 0; x < r * 2; x++) {
        const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
        if (d >= 1) continue;
        const k = (1 - d) ** 2.2;
        if (bayer(x, y) < k * 1.1) img.put(x, y, withAlpha(color, Math.round(k * 130)));
      }
    return img;
  };
  out['glow.sun'] = [makeGlow(40, A.sun2)];
  out['glow.crimson'] = [makeGlow(22, A.crim3)];

  return out;
}
