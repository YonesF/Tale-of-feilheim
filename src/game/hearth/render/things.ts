/** Everything that stands in the world, drawn from the sandbox's sheets (T-176). */
import { objOf } from '../data/objects.ts';
import { ORDERS } from '../data/vaults.ts';
import type { Placed } from '../world.ts';
import { cutsFor, drawAt, drawItem, SHEETS, type HearthArt, type Ink, type Picture } from './art.ts';
import { hash } from './ground.ts';

/** Which of its pictures a thing shows now. */
export function frameOf(t: Placed, time: number, still: boolean): string {
  const o = objOf(t.k);
  if (t.k === 'crop') return `crop.${t.d?.seed}.${Math.min(4, Math.floor(Number(t.d?.g ?? 0) * 4 + 0.001))}`;
  const cuts = cutsFor(t.k);
  if (t.k === 'sprout') return `sprout.${Math.min(2, Math.floor(Number(t.d?.g ?? 0) * 3))}`;
  if (cuts > 1) return `${t.k}.${hash(t.c, 7 + (t.id % 3)) % cuts}`;
  if (o.frames <= 1) return t.k;
  if (t.k === 'hearth') return `${t.k}.${Number(t.d?.stage ?? 0) * 6 + (still ? 0 : Math.floor(time * o.fps + t.id * 1.7) % 6)}`;
  if (t.k === 'camp-ring') return `${t.k}.${t.d?.lit ? 1 + (Math.floor(time * 7) % 4) : 0}`;
  if (t.k === 'glyph-lamp') return `${t.k}.${Number(t.d?.glyph ?? 0) + (t.d?.out ? 0 : 4)}`;
  if (t.k === 'glyph-mural') return `${t.k}.${Math.max(0, ORDERS.indexOf(String(t.d?.order)))}`;
  if (o.fps === 0) return `${t.k}.${t.d?.open ? 1 : 0}`;
  if (still || (o.machine && !t.d?.on) || t.d?.out) return `${t.k}.0`;
  return `${t.k}.${Math.floor(time * o.fps * Number(t.d?.pace ?? 1) + t.id * 1.7) % o.frames}`;
}
export function drawThing(g: Ink, art: HearthArt, t: Placed, camX: number, camY: number, time: number, ash: boolean, still: boolean, shake = 0, wind = 0): void {
  const o = objOf(t.k);
  const tree = t.k.startsWith('tree-');
  const sheet = tree ? SHEETS.trees : SHEETS.things;
  const img = tree ? (ash ? art.trees.ash : art.trees.as) : ash ? art.things.ash : art.things.as;
  const x = t.c * 16 - camX + shake;
  const y = t.r * 16 - camY;
  if (tree && !still && !t.k.endsWith('-rib') && !t.k.endsWith('-glass')) { bend(g, img, frameOf(t, time, still), x, y, t.flip, o.w * 16, time * (1 + wind * 0.35) - t.c * 0.5, t.k === 'tree-cap' ? 0.5 : 0.8 + wind * 1.3); return; }
  if (t.d?.out) g.globalAlpha = 0.86;
  drawAt(g, img, sheet, frameOf(t, time, still), x, y, t.flip, o.w * 16);
  g.globalAlpha = 1;
  if (o.shows && t.bag) {
    // Goods stand on their shelves as they are: a stack is one thing with others behind it.
    const n = o.shows;
    const small = o.w > 1;
    t.bag.forEach((b, i) => {
      if (!b || i >= n) return;
      if (!small) { drawItem(g, art, b.id, x, y + 2, 16); return; }
      const perRow = o.h > 2 ? 2 : n;
      const cw = (o.w * 16 - 4) / perRow;
      const X = x + 2 + (i % perRow) * cw + (cw - 12) / 2;
      const Y = o.h > 2 ? y + 9 + Math.floor(i / perRow) * 15 : y + 8;
      g.drawImage(small ? iconTile(art, b.id) : iconTile(art, b.id), Math.round(X), Math.round(Y));
    });
  }
}
/** A tree in the wind: its foot stands, its crown goes over by a few pixels, in bands of the same shift. */
function bend(g: Ink, img: Picture, name: string, x: number, y: number, flip: boolean, wide: number, t: number, by: number): void {
  const f = SHEETS.trees.at[name];
  if (!f) return;
  const [sx, sy, w, h, ox, oy] = f;
  const X = Math.round(x);
  const Y = Math.round(y) - oy;
  const over = Math.sin(t * 0.9) * 0.62 + Math.sin(t * 2.3 + 1) * 0.38;
  const at = (j: number): number => { const k = Math.max(0, 1 - (j + 6) / (h * 0.86)); return Math.round(over * by * 1.7 * k * Math.sqrt(k) + Math.sin(t * 3.1 + j * 0.11) * 0.34 * by * k); };
  g.save();
  if (flip) { g.translate(X * 2 + wide, 0); g.scale(-1, 1); }
  let from = 0;
  let is = at(0);
  for (let j = 6; j < h + 6; j += 6) { const q = j >= h ? 999 : at(j); if (q === is) continue; const to = Math.min(h, j); g.drawImage(img, sx, sy + from, w, to - from, X - ox + is * (flip ? -1 : 1), Y + from, w, to - from); from = to; is = q; }
  g.restore();
}
const tiles = new Map<string, HTMLCanvasElement>();
/** An item at twelve pixels, dropped by halves of its own rows so it keeps its edges. */
function iconTile(art: HearthArt, id: string): HTMLCanvasElement {
  let c = tiles.get(id);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 12;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  const full = document.createElement('canvas');
  full.width = full.height = 16;
  drawItem(full.getContext('2d')!, art, id, 0, 0);
  g.drawImage(full, 0, 0, 16, 16, 0, 0, 12, 12);
  tiles.set(id, c);
  return c;
}
