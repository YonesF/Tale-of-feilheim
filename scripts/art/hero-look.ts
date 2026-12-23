/**
 * The wanderer's look layers (T-044, repainted for T-172): every hero frame painted once per layer, on a grid of
 * square cells with one row per layer and one column per frame. The game recolours the hair and skin layers and stacks
 * the chosen ones over the atlas's hero frames (`src/game/systems/look.ts`).
 *
 * The figure itself is `wanderer.ts` and its clothes `wanderer-dress.ts`. Stacked in `LAYER_ORDER`, the Blade body, the
 * Blade helm and the front layer are the atlas's own frames; `heroFrames()` builds them from the same three layers.
 */
import { Pixmap } from '../lib/pixmap.ts';
import { mat, type Figure } from '../lib/figure.ts';
import { PIECES } from '../../src/game/data/armor.ts';
import { CAPES, FACES, HAIR_STYLES, HERO_CLASSES, type HeroClass } from '../../src/game/data/looks.ts';
import { HERO_ANIMS, HERO_H, HERO_W, flat, headAt, newFigure, paintBody, paintFront, type Pose } from './wanderer.ts';
import { bareHead, CAPE_STYLES, classHelm, faceLayer, hairLayer, paintCape, paintPiece } from './wanderer-dress.ts';

export const LOOK_CELL = Math.max(HERO_W, HERO_H);

type Finish = Parameters<Figure['finish']>[0];
type Painter = (f: Figure, p: Pose) => void;

const POSES: readonly (readonly [string, Pose])[] = Object.entries(HERO_ANIMS).flatMap(([anim, poses]) => poses.map((p, i) => [`hero.${anim}.${i}`, p] as const));

function layer(paint: Painter, finish?: Finish): Map<string, Pixmap> {
  return new Map(
    POSES.map(([key, p]) => {
      const f = newFigure();
      paint(f, p);
      return [key, f.finish(finish)] as const;
    }),
  );
}

const body = (cls: HeroClass): Map<string, Pixmap> => {
  const dress = { cloak: mat('cloth', cls.cloak), scarf: mat('cloth', cls.scarf), cls: cls.id };
  return layer((f, p) => paintBody(f, p, dress));
};
const head = (paint: ReturnType<typeof classHelm>, finish?: Finish): Map<string, Pixmap> =>
  layer((f, p) => {
    const h = headAt(p);
    paint(f, h.x, h.y, h.quarter, p);
  }, finish);

let own: Map<string, Pixmap>[] | null = null;
const ownLayers = (): Map<string, Pixmap>[] => (own ??= [body(HERO_CLASSES[0]), head(classHelm(HERO_CLASSES[0].id)), layer((f, p) => paintFront(f, p))]);

/** The wanderer's own frames for the atlas, by key: the Blade's body, helm and what it carries. */
export function heroFrames(): Map<string, Pixmap> {
  const layers = ownLayers();
  return new Map(POSES.map(([key]) => [key, flat(...layers.map((l) => l.get(key)!))] as const));
}

export interface HeroLookSheet {
  img: Pixmap;
  layers: string[];
  frames: string[];
}

/** Builds the layer sheet, and checks that the default layers stack into `atlasFrames` exactly. */
export function heroLookSheet(atlasFrames: ReadonlyMap<string, Pixmap>): HeroLookSheet {
  const layers = new Map<string, Map<string, Pixmap>>();
  const [blade, helm, front] = ownLayers();
  const soft: Finish = { sweep: false, rim: 0 };
  for (const cls of HERO_CLASSES) layers.set(`body.${cls.id}`, cls.id === 'blade' ? blade : body(cls));
  for (const cls of HERO_CLASSES) layers.set(`helm.${cls.id}`, cls.id === 'blade' ? helm : head(classHelm(cls.id)));
  layers.set('head', head(bareHead, soft));
  for (const f of FACES) {
    const paint = faceLayer(f.id);
    if (paint) layers.set(`face.${f.id}`, head(paint, { ...soft, line: false }));
  }
  for (const h of HAIR_STYLES) {
    const paint = hairLayer(h.id);
    if (paint) layers.set(`hair.${h.id}`, head(paint, soft));
  }
  for (const c of CAPES) if (CAPE_STYLES[c.id]) layers.set(`cape.${c.id}`, layer((f, p) => paintCape(f, p, CAPE_STYLES[c.id])));
  for (const piece of PIECES) layers.set('armor.' + piece.id, layer((f, p) => paintPiece(f, p, piece, headAt(p))));
  layers.set('front', front);

  const frames = [...atlasFrames.keys()];
  const names = [...layers.keys()];
  const img = new Pixmap(frames.length * LOOK_CELL, names.length * LOOK_CELL);
  names.forEach((name, row) => frames.forEach((key, col) => img.blit(layers.get(name)!.get(key)!, col * LOOK_CELL, row * LOOK_CELL)));

  // The default look must rebuild the atlas's wanderer exactly, or the game would draw a different hero.
  for (const key of frames) {
    const want = atlasFrames.get(key)!;
    const got = flat(...['body.blade', 'helm.blade', 'front'].map((name) => layers.get(name)!.get(key)!));
    for (let y = 0; y < want.h; y++)
      for (let x = 0; x < want.w; x++)
        if (got.get(x, y) !== want.get(x, y)) throw new Error(`hero look: ${key} differs from the atlas at ${x},${y}`);
  }
  return { img, layers: names, frames };
}
