/**
 * The sandbox's sheets (T-176): public/art/hearth-*.png and src/generated/hearth.ts. Run by `npm run art` after the rest,
 * or alone with `node scripts/art/hearth/build.ts`. It touches no picture of the story.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OBJECTS } from '../../../src/game/hearth/data/objects.ts';
import { ITEMS, OWN_ICONS } from '../../../src/game/hearth/data/items.ts';
import { POSE_COUNT } from '../../../src/game/hearth/data/foes.ts';
import { packSheet } from '../../lib/pack.ts';
import type { Pixmap } from '../../lib/pixmap.ts';
import { encodePNG } from '../../lib/png.ts';
import { fit } from '../scenery/fit.ts';
import { BLOCK_COLS, BLOCKS, CLEAR, GROUND_COLS, GROUNDS, ORE_CUTS, paintBlocks, paintGrounds, paintSeams, paintWalls, WALL_SIZE } from './ground.ts';
import { ORDER, paintCreature } from './hollows.ts';
import { ownSheet, OWN_COLS } from './iconsheet.ts';
import { carveCrop, carveObject, CROPS_CARVED, cutsOf } from './objects.ts';
import { FOLK, paintPerson, PERSON_POSES } from './people.ts';
import { ownPlates } from './plates.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ART = join(ROOT, 'public', 'art');
type Laid = Record<string, { img: Pixmap; ox: number; oy: number }>;
type Sheet = { url: string; w: number; h: number };

export function buildHearth(base = '.'): string[] {
  mkdirSync(ART, { recursive: true });
  const said: string[] = [];
  const save = (name: string, img: Pixmap): Sheet => {
    const png = encodePNG(img);
    writeFileSync(join(ART, name), png);
    said.push(`${name} ${img.w}×${img.h} ${(png.length / 1024).toFixed(0)} KB`);
    return { url: `${base}/art/${name}?v=${createHash('sha1').update(png).digest('hex').slice(0, 8)}`, w: img.w, h: img.h };
  };
  const packed = (name: string, laid: Laid, w = 1024, n?: number): Sheet & { at: Record<string, readonly number[]> } => {
    const s = packSheet(laid, w);
    return { ...save(name, n === 0 ? s.img : fit(s.img, n)), at: s.frames };
  };
  const things: Laid = {};
  const trees: Laid = {};
  const cuts: Record<string, number> = {};
  for (const o of OBJECTS.values()) {
    if (o.id === 'crop') continue;
    const n = Math.max(o.frames, cutsOf(o));
    if (cutsOf(o) > 1) cuts[o.id] = cutsOf(o);
    for (let f = 0; f < n; f++) (o.id.startsWith('tree-') ? trees : things)[n > 1 ? `${o.id}.${f}` : o.id] = carveObject(o, f);
  }
  for (const c of CROPS_CARVED) for (let s = 0; s < 5; s++) things[`crop.${c}.${s}`] = carveCrop(c, s);
  const foes: Laid = {};
  for (const id of ORDER) for (let f = 0; f < POSE_COUNT; f++) foes[`${id}.${f}`] = paintCreature(id, f);
  const folk: Laid = {};
  for (const id of FOLK) for (let f = 0; f < PERSON_POSES; f++) { folk[`${id}.${f}`] = paintPerson(id, f, false); folk[`${id}.lost.${f}`] = paintPerson(id, f, true); }
  const walls = paintWalls();
  const plates = ownPlates();
  const meta = {
    grounds: { ...save('hearth-grounds.png', fit(paintGrounds())), ids: GROUNDS.map((g) => g.id), cols: GROUND_COLS },
    blocks: { ...save('hearth-blocks.png', fit(paintBlocks())), ids: BLOCKS.map((g) => g.id), cols: BLOCK_COLS },
    walls: { ...save('hearth-walls.png', fit(walls.img)), at: walls.at, size: WALL_SIZE, clear: CLEAR },
    seams: { ...save('hearth-seams.png', paintSeams()), cuts: ORE_CUTS },
    things: packed('hearth-things.png', things),
    trees: packed('hearth-trees.png', trees),
    foes: packed('hearth-foes.png', foes),
    folk: packed('hearth-folk.png', folk),
    icons: save('hearth-icons.png', ownSheet(OWN_ICONS, 24)),
    iconsLarge: save('hearth-icons-large.png', ownSheet(OWN_ICONS, 48)),
    iconsWorld: save('hearth-icons-world.png', ownSheet(OWN_ICONS, 16)),
    plates: { ...save('hearth-plates.png', plates.img), at: plates.at },
  };
  const own = Object.fromEntries(OWN_ICONS.map((id, i) => [id, i]));
  const icon: Record<string, number> = {};
  for (const it of ITEMS.values()) icon[it.id] = 'cat' in it.icon ? it.icon.cat : -1 - own[it.icon.own]!;
  const line = (k: string, v: unknown): string => `  ${k}: ${JSON.stringify(v)},`;
  writeFileSync(
    join(ROOT, 'src', 'generated', 'hearth.ts'),
    `/** Made by scripts/art/hearth/build.ts. Do not edit: run \`npm run art\`. */\n/** [x, y, w, h, and where its corner or feet lie in it]. */\nexport type Cell = readonly [number, number, number, number, number, number];\nexport interface Sheet { readonly url: string; readonly w: number; readonly h: number }\nexport interface Packed extends Sheet { readonly at: Readonly<Record<string, Cell>> }\nexport const HEARTH_ART: {\n  readonly grounds: Sheet & { readonly ids: readonly string[]; readonly cols: number };\n  readonly blocks: Sheet & { readonly ids: readonly string[]; readonly cols: number };\n  readonly walls: Sheet & { readonly at: Readonly<Record<string, readonly [number, number]>>; readonly size: number; readonly clear: readonly string[] };\n  readonly seams: Sheet & { readonly cuts: number };\n  readonly things: Packed;\n  readonly trees: Packed;\n  readonly foes: Packed;\n  readonly folk: Packed;\n  readonly icons: Sheet;\n  readonly iconsLarge: Sheet;\n  readonly iconsWorld: Sheet;\n  readonly plates: Sheet & { readonly at: Readonly<Record<string, readonly [number, number, number, number]>> };\n} = {\n${Object.entries(meta).map(([k, v]) => line(k, v)).join('\n')}\n};\n/** Item → cell: 0 and up in the catalogue's sheet, below 0 in the sandbox's own (−1 is its first). */\nexport const HEARTH_ICON: Readonly<Record<string, number>> = ${JSON.stringify(icon)};\nexport const HEARTH_ICON_COLS = ${OWN_COLS};\n/** Things that stand about in numbers are cut so many ways. */\nexport const HEARTH_CUTS: Readonly<Record<string, number>> = ${JSON.stringify(cuts)};\n`,
  );
  return said;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) for (const s of buildHearth()) console.log(s);
