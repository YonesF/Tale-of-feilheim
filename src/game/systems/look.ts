/**
 * The wanderer's look (T-044, D-036): which layers of `public/art/hero-look.png` a look stacks, how its hair and
 * skin are recoloured, and painting it over the atlas's hero frames.
 *
 * `lookLayers()` and `lookRecolour()` are pure and Node-tested; the painters need a DOM canvas and run only in the
 * browser, when the game starts and on the "Start your adventure" screen.
 */
import type { Armor } from '../data/armor.ts';
import { HERO_LOOK } from '../../generated/hero-look.ts';
import { drawsAsAtlas, DYES, EYES, heroClass, HAIR_COLOURS, SKIN_TONES, type HeroLook } from '../data/looks.ts';

type Frame = readonly [number, number, number, number];

/** The sheet's layers this look stacks, back to front. */
export function lookLayers(look: HeroLook, armor?: Armor): string[] {
  const out: string[] = [`body.${look.cls}`];
  const worn = armor?.equipped;
  for (const id of [worn?.leggings, worn?.boots, worn?.chestplate]) if (id) out.push('armor.' + id);
  // Over the coat and the back of the armour, under the head (T-175): behind them it could not be seen.
  if (look.cape !== 'none') out.push(`cape.${look.cape}`);
  if (worn?.helmet) out.push('armor.' + worn.helmet);
  else if (look.helm) out.push(`helm.${look.cls}`);
  else {
    out.push('head');
    if (look.face !== 'plain') out.push(`face.${look.face}`);
    if (look.hair !== 'shorn') out.push(`hair.${look.hair}`);
  }
  out.push('front');
  return out.filter((name) => HERO_LOOK.layers.includes(name as never));
}

/** Layers painted with the first hair and skin ramps, which the look recolours. */
export function isRecoloured(layer: string): boolean {
  return layer === 'head' || layer.startsWith('face.') || layer.startsWith('hair.');
}

const rgb = (hex: string): number => parseInt(hex.slice(1), 16);

/** Maps the sheet's hair and skin shades (0xRRGGBB) to the look's; the identity when the look keeps them. */
export function lookRecolour(look: HeroLook): Map<number, number> {
  const map = new Map<number, number>();
  const hair = HAIR_COLOURS.find((c) => c.id === look.hairColour) ?? HAIR_COLOURS[0];
  const skin = SKIN_TONES.find((c) => c.id === look.skin) ?? SKIN_TONES[0];
  HAIR_COLOURS[0].ramp.forEach((c, i) => map.set(rgb(c), rgb(hair.ramp[i])));
  SKIN_TONES[0].ramp.forEach((c, i) => map.set(rgb(c), rgb(skin.ramp[i])));
  return map;
}

/** A look's own layers, recoloured once, over the sheet every other layer is drawn from. */
export interface LookSheet {
  sheet: CanvasImageSource;
  /** Which row of `own` holds a recoloured layer. */
  rows: ReadonlyMap<string, number>;
  own: HTMLCanvasElement | null;
}

const { cell, frameW, frameH } = HERO_LOOK;
/** Where the feet stand in a frame, from its left edge and top: the point `drawLook` puts on the ground. */
const FOOT = { x: frameW / 2, y: frameH - 1 };

/** Recolours the look's hair, skin, eyes and dyed cloth: only those layers, not the whole sheet. */
export function recolouredSheet(sheet: HTMLImageElement, look: HeroLook): LookSheet {
  const head = lookRecolour(look);
  const eyes = EYES.find(e => e.id === look.eyes);
  if (eyes) head.set(rgb(EYES[0].ramp[1]), rgb(eyes.ramp[1]));
  const dye = DYES.find(d => d.id === look.dye && d.id !== 'class');
  const cloth = new Map<number, number>();
  if (dye) {
    const [shadow, mid, light] = dye.ramp.map(rgb);
    const highlight = ((mid & 0xfefefe) + (light & 0xfefefe)) >> 1;
    const shades = [shadow, mid, highlight, light];
    heroClass(look.cls).cloak.forEach((c, i) => cloth.set(rgb(c), shades[i]));
  }
  const body = 'body.' + look.cls;
  const layers = [...(dye ? [body] : []), 'head', `face.${look.face}`, `hair.${look.hair}`].filter((l) => HERO_LOOK.layers.includes(l as never));
  const own = document.createElement('canvas');
  own.width = HERO_LOOK.w;
  own.height = layers.length * cell;
  const g = own.getContext('2d', { willReadFrequently: true })!;
  layers.forEach((layer, row) => {
    g.drawImage(sheet, 0, HERO_LOOK.layers.indexOf(layer as never) * cell, own.width, cell, 0, row * cell, own.width, cell);
    const map = layer === body ? cloth : head;
    const data = g.getImageData(0, row * cell, own.width, cell);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] === 0) continue;
      const to = map.get((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
      if (to === undefined) continue;
      px[i] = to >> 16;
      px[i + 1] = (to >> 8) & 255;
      px[i + 2] = to & 255;
    }
    g.putImageData(data, 0, row * cell);
  });
  return { sheet, own, rows: new Map(layers.map((l, i) => [l, i])) };
}

/** Stacks one hero frame of the look into `g` at (dx, dy), `w` × `h` pixels from the cell's top left. */
export function drawLookFrame(
  g: CanvasRenderingContext2D,
  from: LookSheet,
  look: HeroLook,
  frame: string,
  dx: number,
  dy: number,
  w: number = frameW,
  h: number = frameH,
  armor?: Armor,
): void {
  const col = HERO_LOOK.frames.indexOf(frame as never);
  if (col < 0) return;
  for (const layer of lookLayers(look, armor)) {
    const own = from.rows.get(layer);
    if (own !== undefined) g.drawImage(from.own!, col * cell, own * cell, w, h, dx, dy, w, h);
    else g.drawImage(from.sheet, col * cell, HERO_LOOK.layers.indexOf(layer as never) * cell, w, h, dx, dy, w, h);
  }
}

/** The same with the feet on (x, y): what the pictures in the panels use. */
export function drawLook(g: CanvasRenderingContext2D, from: LookSheet, look: HeroLook, frame: string, x: number, y: number, armor?: Armor): void {
  drawLookFrame(g, from, look, frame, x - FOOT.x, y - FOOT.y, frameW, frameH, armor);
}

/**
 * The atlas the game draws from: the atlas itself for today's wanderer, otherwise a copy with every hero frame
 * replaced by the look's stacked layers.
 */
export function paintHeroAtlas(
  atlas: HTMLImageElement,
  sheet: HTMLImageElement | undefined,
  look: HeroLook,
  frames: Record<string, Frame>,
  armor?: Armor,
): HTMLImageElement | HTMLCanvasElement {
  if (!sheet || (drawsAsAtlas(look) && !Object.keys(armor?.equipped ?? {}).length)) return atlas;
  const c = document.createElement('canvas');
  c.width = atlas.naturalWidth || atlas.width;
  c.height = atlas.naturalHeight || atlas.height;
  const g = c.getContext('2d')!;
  g.drawImage(atlas, 0, 0);
  const coloured = recolouredSheet(sheet, look);
  for (const key of HERO_LOOK.frames) {
    const f = frames[key];
    if (!f) continue;
    g.clearRect(f[0], f[1], f[2], f[3]);
    drawLookFrame(g, coloured, look, key, f[0], f[1], f[2], f[3], armor);
  }
  return c;
}
