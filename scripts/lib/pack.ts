/** Many small pictures on one sheet, each cut down to its own pixels: name → [x, y, w, h, anchor x, anchor y]. */
import { Pixmap } from './pixmap.ts';

export type Cell = [x: number, y: number, w: number, h: number, ox: number, oy: number];
export function packSheet(pictures: Record<string, { img: Pixmap; ox: number; oy: number }>, W = 1024): { img: Pixmap; frames: Record<string, Cell> } {
  const cut = Object.entries(pictures).map(([name, { img, ox, oy }]) => {
    let x0 = img.w,
      y0 = img.h,
      x1 = 0,
      y1 = 0;
    for (let y = 0; y < img.h; y++)
      for (let x = 0; x < img.w; x++)
        if (img.data[(y * img.w + x) * 4 + 3]) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x + 1);
          y1 = Math.max(y1, y + 1);
        }
    const out = new Pixmap(x1 - x0, y1 - y0);
    out.blit(img, -x0, -y0);
    return { name, img: out, ox: ox - x0, oy: oy - y0 };
  });
  cut.sort((a, b) => b.img.h - a.img.h || b.img.w - a.img.w || (a.name < b.name ? -1 : 1));
  const frames: Record<string, Cell> = {};
  let x = 0,
    y = 0,
    row = 0;
  for (const c of cut) {
    if (x + c.img.w > W) (x = 0), (y += row + 1), (row = 0);
    frames[c.name] = [x, y, c.img.w, c.img.h, c.ox, c.oy];
    x += c.img.w + 1;
    row = Math.max(row, c.img.h);
  }
  const img = new Pixmap(W, y + row);
  for (const c of cut) img.blit(c.img, frames[c.name]![0], frames[c.name]![1]);
  return { img, frames };
}
