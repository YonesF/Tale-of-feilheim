/**
 * What stands on the Far Road (T-138): twenty props and the five lands' own ground, baked by scripts/bake-far-road.mjs
 * into far-road.png. Names and places live here so the baker and the game cannot disagree. No DOM at import.
 */

/** Four to a land, west to east: the Sunken Shore, the Gallowmarch, the Glass Nave, the Pale Orchard, the Last Dark. */
export const FAR_PROPS = [
  'steeple', 'bell', 'wreck', 'reeds',
  'gallows', 'wheel', 'cage', 'stakes',
  'window', 'pipes', 'mourner', 'candles',
  'blossom', 'roots', 'skulls', 'sapling',
  'obelisk', 'shards', 'hand', 'chains',
] as const;
export type FarProp = (typeof FAR_PROPS)[number];
export const FAR_CELL = { w: 112, h: 128, x: 56, y: 124, cols: 10 } as const;

/** The lands with ground of their own, and its strip: four 16 px turns of 14 rows, hung 5 px over the tile's top. */
export const FAR_LANDS = 'dgnae';
export const FAR_CAP = { w: 16, h: 14, turns: 4, over: 5, y: FAR_CELL.h * 2 } as const;

let sheet: HTMLImageElement | undefined;
export function setFarArt(image: HTMLImageElement): void {
  sheet = image;
}

/** Draws `far.<name>` with its feet at (x, y). */
export function drawFarProp(g: CanvasRenderingContext2D, sprite: string, x: number, y: number): void {
  const i = FAR_PROPS.indexOf(sprite.slice(4) as FarProp);
  if (!sheet || i < 0) return;
  const C = FAR_CELL;
  g.drawImage(sheet, (i % C.cols) * C.w, Math.floor(i / C.cols) * C.h, C.w, C.h, Math.round(x - C.x), Math.round(y - C.y), C.w, C.h);
}

/** Lays a far land's ground over the top of a tile at (x, y). False where the land has none, so the red grass stays. */
export function drawFarCap(g: CanvasRenderingContext2D, biome: string | undefined, col: number, x: number, y: number): boolean {
  const row = biome ? FAR_LANDS.indexOf(biome) : -1;
  if (row < 0 || !sheet) return false;
  const C = FAR_CAP;
  g.drawImage(sheet, ((col * 7) % C.turns) * C.w, C.y + row * C.h, C.w, C.h, x, y - C.over, C.w, C.h);
  return true;
}
