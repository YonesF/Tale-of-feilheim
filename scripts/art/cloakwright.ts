/**
 * The Cloakwright's stall in Feilheim (T-046, D-038): a plum awning with a gold trim, a sign, three capes on a rail
 * and a counter with folded cloth. One frame, 44 × 42, packed after the atlas's other frames so none of them moves.
 */
import { Pixmap } from '../lib/pixmap.ts';
import { P } from './palette.ts';

export const STALL_W = 44;
export const STALL_H = 42;

/** A cape hanging from the rail at (x, top): narrow at the shoulders, wider and ragged at the hem. */
function cape(img: Pixmap, x: number, top: number, len: number, dark: typeof P.red2, mid: typeof P.red2, light: typeof P.red2, trim: typeof P.red2): void {
  for (let r = 0; r < len; r++) {
    const spread = Math.min(3, Math.floor(r / 4));
    const x0 = x - spread;
    const x1 = x + 6 + spread;
    for (let c = x0; c <= x1; c++) {
      const edge = c === x0 || c === x1;
      const fold = (c - x0) % 3 === 2;
      img.put(c, top + r, edge ? dark : fold ? mid : light);
    }
  }
  // A ragged hem: every other pixel hangs one lower, and the shoulders catch the trim.
  const last = top + len;
  const spread = Math.min(3, Math.floor((len - 1) / 4));
  for (let c = x - spread; c <= x + 6 + spread; c += 2) img.put(c, last, dark);
  img.hline(x, x + 6, top, trim);
}

export function paintCapeStall(): Pixmap {
  const img = new Pixmap(STALL_W, STALL_H);

  // Posts.
  for (const x of [2, 40]) {
    img.rect(x, 9, 2, 33, P.wood2);
    img.vline(x, 9, 41, P.wood3);
  }

  // The sign above the awning, with three gold studs for a name the world has not learned to read.
  img.rect(14, 0, 16, 5, P.wood2);
  img.hline(14, 29, 0, P.wood4);
  img.hline(14, 29, 4, P.wood1);
  for (const x of [18, 22, 26]) img.put(x, 2, P.gold3);
  img.put(21, 2, P.gold2);
  img.put(23, 2, P.gold2);

  // The awning: plum stripes, a gold trim and a scalloped hem.
  for (let y = 5; y <= 10; y++)
    for (let x = 0; x < STALL_W; x++) img.put(x, y, Math.floor(x / 4) % 2 ? P.mys1 : P.mys2);
  img.hline(0, STALL_W - 1, 5, P.mys3);
  img.hline(0, STALL_W - 1, 10, P.gold2);
  for (let x = 0; x < STALL_W; x += 4) {
    img.hline(x, x + 2, 11, Math.floor(x / 4) % 2 ? P.mys1 : P.mys2);
    img.put(x + 1, 12, P.gold1);
  }

  // The rail and three capes: crimson, night and ember-lined.
  img.hline(4, 39, 14, P.gold2);
  img.hline(4, 39, 15, P.gold0);
  cape(img, 8, 15, 13, P.red1, P.red2, P.red3, P.gold3);
  cape(img, 19, 15, 11, P.far1, P.far2, P.far3, P.far4);
  cape(img, 30, 15, 13, P.mys1, P.mys2, P.mys3, P.fire3);

  // The counter, with a folded cloth on top.
  img.rect(1, 31, 42, 11, P.wood1);
  img.hline(0, 43, 30, P.wood4);
  img.hline(0, 43, 31, P.wood3);
  for (const x of [11, 22, 33]) img.vline(x, 32, 41, P.wood0);
  img.hline(1, 42, 41, P.wood0);
  img.rect(26, 27, 9, 3, P.red3);
  img.hline(26, 34, 27, P.red4);
  img.hline(26, 34, 29, P.red2);
  img.rect(7, 28, 6, 2, P.far3);
  img.hline(7, 12, 28, P.far4);
  return img;
}
