/**
 * The wanderer's look layers (T-044): every hero frame painted once per layer, on a grid of 24 × 24 cells with one
 * row per layer and one column per frame. The game recolours the hair and skin layers and stacks the chosen ones
 * over the atlas's hero frames (`src/game/systems/look.ts`).
 *
 * Stacked in `LAYER_ORDER`, the Blade body, the Blade helm and the front layer give back the atlas's own frames pixel
 * for pixel; `heroLookSheet()` checks that and throws if they differ.
 */
import { Pixmap, hex, type Color } from '../lib/pixmap.ts';
import { armorLayer } from './armor.ts';
import { PIECES } from '../../src/game/data/armor.ts';
import { P } from './palette.ts';
import { heroFrames, heroCombatFrames, heroLayer, HERO_COLORS, type HeroLayerHooks } from './sprites.ts';
import { CAPES, FACES, HAIR_COLOURS, HAIR_STYLES, HERO_CLASSES, SKIN_TONES } from '../../src/game/data/looks.ts';

export const LOOK_CELL = 24;

const HAIR = HAIR_COLOURS[0].ramp;
const SKIN = SKIN_TONES[0].ramp;

/** Head-slot palette: outline, skin (z dark, S mid, s light), eyes, hair (a dark, A mid, x light) and face marks. */
const HEAD_PAL: Record<string, Color> = {
  o: P.abyss,
  z: hex(SKIN[0]),
  S: hex(SKIN[1]),
  s: hex(SKIN[2]),
  E: P.st1,
  a: hex(HAIR[0]),
  A: hex(HAIR[1]),
  x: hex(HAIR[2]),
  r: P.red3,
  e: P.fire2,
  w: P.st9,
};

const BARE_HEAD = [
  '....................',
  '....................',
  '....................',
  '.......oooooo.......',
  '......ozSsssso......',
  '......ozSsssso......',
  '......ozSsEsEo......',
  '......ozSssszo......',
  '.......ozSSzo.......',
];

const FACE_ROWS: Record<string, string[]> = {
  freckles: ['', '', '', '', '', '........z..z', '', '........z.z.z'],
  stache: ['', '', '', '', '', '', '', '.........aAAa', '........a...a'],
  rune: ['', '', '', '', '........w', '.........w', '........w', '.........w'],
  patch: ['', '', '', '', '.......o', '........oo', '..........oo', '..........o'],
  scar: ['', '', '', '', '...........r', '............r', '', '...........r'],
  paint: ['', '', '', '', '', '.........e', '........ee.e', '.........e'],
  beard: ['', '', '', '', '', '', '', '.......aAAAAa', '........aAAa', '.........aa'],
};

const HAIR_ROWS: Record<string, string[]> = {
  curls: ['', '.......aa.aa', '.....aaAAaAAa', '....aAxAAAxAAa', '....aAAaAxAaA', '.....aAa.aa.a', '.....aAa', '......a'],
  coils: ['......aa.aa', '....aaAAaAAaa', '...aAAAxAAxAAa', '...aAxAAAAAAaxa', '...aAAAaAAaAAa', '....aAAAa..a', '....aaAAa', '.....aAa', '......a'],
  locs: ['', '........aaaa', '......aaAxAAa', '.....aAxAAaAAa', '.....AaAaA.aA', '....aAaAa..a', '....aA.aA', '....aA.a', '....Aa.a', '...aAa.x', '...aA..a', '...aA..', '....x'],
  bob: ['', '.........aaa', '......aaaAAxa', '.....aAAxxAAAa', '.....aAAAaaaaa', '.....aAAa', '.....aAAa', '.....aAAa', '.....aaaa'],
  tail: ['', '......aaaaaa', '..aaaaxAAxxAa', '.aAAAxAAaaaaa', '.aAa..aAAa', '.aA...aa', '.aA', '.aA', '..aA', '..aa', '...a'],
  hawk: ['........aaa', '......aaAAxa', '.....aAxAAxAa', '.....aAaaAAaa', '.....aa..aa', '.....a'],
  cropped: ['', '', '.......aaaaa', '......aAAAxxa', '......aAAa', '......aa'],
  long: ['', '', '.......aaaaa', '......aAAAxxa', '.....aAAAa', '.....aAAa', '.....aAAa', '.....aAa', '....aAAa', '....aAa', '....aa'],
  braid: ['', '', '.......aaaaa', '......aAAAxxa', '......aAAa', '.....aAa', '.....aa', '....aAa', '....aa', '....aAa', '....aa', '.....x'],
  topknot: ['........aa', '.......aAxa', '........aa', '.......aAAAa', '......aa'],
  wild: ['', '......a.a.a', '.....aAaAaAa', '....aAAAxxAAa', '.....aAAa..a', '....aAAa', '.....aa'],
};

const pad = (rows: string[]): string[] => rows.map((r) => r.padEnd(20, '.'));

/** The class helms: the Blade's is the wanderer's own horned helm. */
function classHelm(id: string): HeroLayerHooks['head'] {
  const cls = HERO_CLASSES.find((c) => c.id === id)!;
  const pal: Record<string, Color> = {
    ...HERO_COLORS,
    c: hex(cls.cloak[0]),
    C: hex(cls.cloak[1]),
    K: hex(cls.cloak[2]),
    k: hex(cls.cloak[3]),
    w: P.st9,
  };
  if (id === 'wind')
    return {
      pal,
      rows: pad([
        '',
        '........ooooo',
        '......ooCCCCKo',
        '.....oCCCCCKKKo',
        '....oCCCCKovvvo',
        '....ocCCCKovwvo',
        '....ocCCCKovvvo',
        '...occCCCKKovo',
        '...occCCCKKKoo',
      ]),
    };
  if (id === 'ember')
    return {
      pal,
      rows: pad([
        '',
        '.......ooooo',
        '......oCCCCKo',
        '.....oCCCCCKKo',
        '.....ogGGeGGgo',
        '....ocCvvvvvvo',
        '....ocCvvveveo',
        '....occCvvvvvo',
        '.....occCvvoo',
      ]),
    };
  if (id === 'bulwark')
    return {
      pal,
      rows: pad([
        '',
        '',
        '......oooooooo',
        '.....o34455556o',
        '.....o34455556o',
        '.....o3vvvvvv6o',
        '.....o34445556o',
        '.....o3445G556o',
        '.....oo344555oo',
      ]),
    };
  return 'helm';
}

interface CapeStyle {
  ramp: readonly [Color, Color, Color];
  trim?: Color;
  /** Rows below the shoulders. */
  length: number;
  ragged?: boolean;
}

const CAPE_STYLES: Record<string, CapeStyle> = {
  mantle: { ramp: [P.st5, P.st6, P.st7], length: 8 },
  long: { ramp: [hex('#15161f'), hex('#1f2030'), hex('#2c2e44')], length: 14 },
  tattered: { ramp: [P.red1, P.red2, P.red3], length: 13, ragged: true },
  ember: { ramp: [hex('#140f12'), hex('#21171a'), hex('#33232a')], trim: P.fire2, length: 13 },
  royal: { ramp: [P.red2, P.red3, P.red4], trim: P.gold3, length: 14 },
};

/** A cape hanging from the shoulders behind the body, blown back more as the scarf flows (0..2). */
function paintCape(style: CapeStyle): HeroLayerHooks['cape'] {
  return (img, hx, hy, flow) => {
    const top = hy + 9;
    const bottom = Math.min(23, top + style.length);
    for (let y = top; y <= bottom; y++) {
      const d = y - top;
      const left = hx + 6 - Math.round(d * (0.34 + 0.16 * flow)) - (d > 1 ? 1 : 0);
      const right = hx + 11;
      for (let x = left; x <= right; x++) {
        if (style.ragged && bottom - y < 3 && (x * 7 + y * 3) % 4 === 0) continue;
        let c: Color;
        if (x === left || y === bottom) c = P.abyss;
        else if (x === left + 1) c = style.trim ?? style.ramp[2];
        else c = (x - left) % 3 === 0 ? style.ramp[0] : style.ramp[1];
        img.put(x, y, c);
      }
    }
  };
}

/** Paints all 23 hero frames with the hooks set, in the atlas's key order. */
function paintFrames(hooks: Partial<HeroLayerHooks>): Map<string, Pixmap> {
  const saved = { ...heroLayer };
  Object.assign(heroLayer, { cape: null, body: false, head: 'none', front: false }, hooks);
  const out = new Map<string, Pixmap>();
  try {
    for (const set of [heroFrames(), heroCombatFrames()])
      for (const [anim, frames] of Object.entries(set)) frames.forEach((f, i) => out.set(`hero.${anim}.${i}`, f));
  } finally {
    Object.assign(heroLayer, saved);
  }
  return out;
}

const recolour = (frames: Map<string, Pixmap>, map: Map<Color, Color>) =>
  new Map([...frames].map(([k, f]) => [k, f.recolor(map)] as const));

export interface HeroLookSheet {
  img: Pixmap;
  layers: string[];
  frames: string[];
}

/** Builds the layer sheet, and checks that the default layers stack into `atlasFrames` exactly. */
export function heroLookSheet(atlasFrames: ReadonlyMap<string, Pixmap>): HeroLookSheet {
  const layers = new Map<string, Map<string, Pixmap>>();
  const body = paintFrames({ body: true });
  const blade = HERO_CLASSES[0];
  for (const cls of HERO_CLASSES) {
    const map = new Map<Color, Color>();
    cls.cloak.forEach((c, i) => map.set(hex(blade.cloak[i]), hex(c)));
    cls.scarf.forEach((c, i) => map.set(hex(blade.scarf[i]), hex(c)));
    layers.set(`body.${cls.id}`, recolour(body, map));
  }
  for (const cls of HERO_CLASSES) layers.set(`helm.${cls.id}`, paintFrames({ head: classHelm(cls.id) }));
  layers.set('head', paintFrames({ head: { rows: BARE_HEAD, pal: HEAD_PAL } }));
  for (const f of FACES) if (FACE_ROWS[f.id]) layers.set(`face.${f.id}`, paintFrames({ head: { rows: pad(FACE_ROWS[f.id]), pal: HEAD_PAL } }));
  for (const h of HAIR_STYLES) if (HAIR_ROWS[h.id]) layers.set(`hair.${h.id}`, paintFrames({ head: { rows: pad(HAIR_ROWS[h.id]), pal: HEAD_PAL } }));
  for (const c of CAPES) if (CAPE_STYLES[c.id]) layers.set(`cape.${c.id}`, paintFrames({ cape: paintCape(CAPE_STYLES[c.id]) }));
  for (const p of PIECES) layers.set('armor.' + p.id, paintFrames(armorLayer(p)));
  layers.set('front', paintFrames({ front: true }));

  const frames = [...atlasFrames.keys()];
  const names = [...layers.keys()];
  const img = new Pixmap(frames.length * LOOK_CELL, names.length * LOOK_CELL);
  names.forEach((name, row) => frames.forEach((key, col) => img.blit(layers.get(name)!.get(key)!, col * LOOK_CELL, row * LOOK_CELL)));

  // The default look must rebuild the atlas's wanderer exactly, or the game would draw a different hero.
  for (const key of frames) {
    const want = atlasFrames.get(key)!;
    const got = new Pixmap(want.w, want.h);
    for (const name of ['body.blade', 'helm.blade', 'front']) got.blit(layers.get(name)!.get(key)!, 0, 0);
    for (let y = 0; y < want.h; y++)
      for (let x = 0; x < want.w; x++)
        if (got.get(x, y) !== want.get(x, y)) throw new Error(`hero look: ${key} differs from the atlas at ${x},${y}`);
  }
  return { img, layers: names, frames };
}
