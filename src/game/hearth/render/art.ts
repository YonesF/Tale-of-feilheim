/** The sandbox's pictures (T-176): loaded once a world is opened, each twice, as it is and as the Forgetting left it. */
import { HEARTH_ART, HEARTH_CUTS, HEARTH_ICON, HEARTH_ICON_COLS, type Cell, type Packed } from '../../../generated/hearth.ts';
import { ITEM_ICONS } from '../../../generated/item-icons.ts';

export type Ink = CanvasRenderingContext2D;
export type Picture = HTMLImageElement | HTMLCanvasElement;
export interface Twice { readonly as: Picture; readonly ash: Picture }
export const canvas = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const inkOf = (c: HTMLCanvasElement, read = false): Ink => { const g = c.getContext('2d', read ? { willReadFrequently: true } : undefined); if (!g) throw new Error('Canvas 2D is not available'); g.imageSmoothingEnabled = false; return g; };
function load(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error(`Could not load ${url}`)); i.src = url; });
}
/** All colour gone, and most of the dark with it: a land like a drawing left in the sun. */
function ashen(img: HTMLImageElement): HTMLCanvasElement {
  const c = canvas(img.naturalWidth, img.naturalHeight);
  const g = inkOf(c, true);
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  const p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const l = p[i]! * 0.34 + p[i + 1]! * 0.5 + p[i + 2]! * 0.16;
    const v = 30 + l * 0.72 + (l * l) / 1400;
    p[i] = v * 0.97; p[i + 1] = v * 0.97; p[i + 2] = v * 1.05 + 3;
  }
  g.putImageData(d, 0, 0);
  return c;
}
export interface HearthArt {
  readonly grounds: Twice; readonly blocks: Twice; readonly walls: Twice; readonly seams: Twice; readonly things: Twice; readonly trees: Twice; readonly plates: Twice;
  readonly foes: Picture; readonly folk: Picture; readonly icons: Picture; readonly items: Picture;
}
export async function loadArt(step: (share: number) => void): Promise<HearthArt> {
  const names = ['grounds', 'blocks', 'walls', 'seams', 'things', 'trees', 'plates', 'foes', 'folk'] as const;
  let n = 0;
  const one = async (url: string) => { const i = await load(url); step(++n / (names.length + 2)); return i; };
  const [list, icons, items] = await Promise.all([Promise.all(names.map((k) => one(HEARTH_ART[k].url))), one(HEARTH_ART.iconsWorld.url), one(ITEM_ICONS.world.url)]);
  const out: Record<string, unknown> = { icons, items };
  names.forEach((k, i) => { out[k] = k === 'foes' || k === 'folk' ? list[i]! : { as: list[i]!, ash: ashen(list[i]!) }; });
  return out as unknown as HearthArt;
}
/** An item's picture in the world, 16 × 16. */
export function drawItem(g: Ink, art: HearthArt, id: string, x: number, y: number, size = 16): void {
  const n = HEARTH_ICON[id];
  if (n === undefined) return;
  const own = n < 0;
  const i = own ? -1 - n : n;
  const cols = own ? HEARTH_ICON_COLS : ITEM_ICONS.cols;
  g.drawImage(own ? art.icons : art.items, (i % cols) * 16, Math.floor(i / cols) * 16, 16, 16, Math.round(x), Math.round(y), size, size);
}
/** Draws a packed picture so that the corner (or the feet) it was painted from lies on (x, y). */
export function drawAt(g: Ink, img: Picture, sheet: Packed, name: string, x: number, y: number, flip = false, wide = 0): boolean {
  const f: Cell | undefined = sheet.at[name];
  if (!f) return false;
  const [sx, sy, w, h, ox, oy] = f;
  const X = Math.round(x);
  const Y = Math.round(y) - oy;
  if (!flip) { g.drawImage(img, sx, sy, w, h, X - ox, Y, w, h); return true; }
  g.save();
  // Turned about the middle of its place (things) or about its feet (whoever walks).
  g.translate(X * 2 + wide, 0);
  g.scale(-1, 1);
  g.drawImage(img, sx, sy, w, h, X - ox, Y, w, h);
  g.restore();
  return true;
}
export const cutsFor = (k: string): number => HEARTH_CUTS[k] ?? 1;
export const SHEETS = HEARTH_ART;
