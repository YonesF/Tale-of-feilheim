/**
 * The level-up moment's effect (T-075, D-058): `fx.kindleup`, an ember ring that kindles at the wanderer's feet and
 * rises off him as sparks, then motes. Three frames of 24 × 40, anchored at the feet, shown 0.15 s each.
 *
 * Painted the way the class skills' effects are (D-039, docs/production/ART_DIRECTION.md): a short flame-and-gold
 * ramp with a white-hot core (fire6, then fire4 and gold4, par4 for the crown spark), soft edges only through the
 * 4 × 4 Bayer dither, `put` with no blended smears, and the light added at runtime by the light pass, not painted
 * in. The frames are packed in the rows below the Cloakwright's stall, after the class skills' frames, so no other
 * frame moves; they are their own sheet in code (`growthFxSprites()`) with their own count pin, so the class skills'
 * pin stays as it is.
 */
import { bayer, Pixmap, type Color } from '../lib/pixmap.ts';
import { P } from './palette.ts';

export const KINDLEUP_W = 24;
export const KINDLEUP_H = 40;
/** The ring's centre: the middle of the feet, two rows above the frame's bottom (px). */
const RING = { x: 11.5, y: 37.5, rx: 11.5, ry: 2 } as const;

/** The ring at the feet: a fire6 line across its middle, fire4 and gold4 at its rim, its ends dithered away. */
function ring(img: Pixmap, broken: number): void {
  for (let y = 34; y < KINDLEUP_H; y++)
    for (let x = 0; x < KINDLEUP_W; x++) {
      const dx = (x - RING.x) / RING.rx;
      const dy = (y - RING.y) / RING.ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1.05 || d < 0.45) continue;
      // The far ends of the ring thin out through the dither; `broken` breaks the whole ring up (frame 1).
      if (Math.abs(dx) > 0.8 && bayer(x, y) < 0.5) continue;
      if (broken > 0 && bayer(x + 1, y) < broken) continue;
      const core = Math.abs(y - RING.y) < 0.6 && Math.abs(dx) < 0.7;
      const c: Color = core ? P.fire6 : d > 0.85 ? (bayer(x, y + 2) < 0.5 ? P.gold4 : P.fire4) : P.fire4;
      img.put(x, y, c);
    }
}

/** Frame 0: the ring kindles at the feet. */
function frame0(): Pixmap {
  const img = new Pixmap(KINDLEUP_W, KINDLEUP_H);
  ring(img, 0);
  return img;
}

/** Frame 1: six single sparks rise up to 24 px, a par4 crown spark over them, and the ring breaks up. */
function frame1(): Pixmap {
  const img = new Pixmap(KINDLEUP_W, KINDLEUP_H);
  ring(img, 0.5);
  const sparks: Array<[number, number, Color]> = [
    [3, 30, P.gold4],
    [7, 22, P.fire6],
    [10, 27, P.gold4],
    [14, 19, P.fire6],
    [17, 25, P.gold4],
    [20, 31, P.fire6],
  ];
  for (const [x, y, c] of sparks) {
    img.put(x, y, c);
    // A one-pixel trail under each spark, in the dimmer colour.
    img.put(x, y + 1, P.fire4);
  }
  // The crown: a small par4 plus at the top of the rise, its centre white-hot.
  const cx = 11;
  const cy = 14;
  for (const [x, y] of [[cx, cy - 1], [cx - 1, cy], [cx + 1, cy], [cx, cy + 1]]) img.put(x, y, P.gold4);
  img.put(cx, cy, P.par4);
  return img;
}

/** Frame 2: three motes near the top, half of each removed by the dither as they fade. */
function frame2(): Pixmap {
  const img = new Pixmap(KINDLEUP_W, KINDLEUP_H);
  const motes: Array<[number, number, Color]> = [
    [6, 8, P.fire6],
    [12, 3, P.gold4],
    [17, 10, P.fire6],
  ];
  for (const [mx, my, c] of motes)
    for (let y = my; y < my + 2; y++)
      for (let x = mx; x < mx + 2; x++) {
        if (bayer(x, y) < 0.5) continue;
        img.put(x, y, c);
      }
  return img;
}

/** The level-up's frames, named as the atlas keys them. */
export function growthFxSprites(): Array<{ name: string; img: Pixmap }> {
  return [frame0(), frame1(), frame2()].map((img, i) => ({ name: `fx.kindleup.${i}`, img }));
}
