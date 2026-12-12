/**
 * Digging and building art (T-055, D-048): the dig site's soil, rock and ward stone with their autotile edges,
 * placed planks, the cracks of a tile breaking, the items' icons and the old well in the town. It is a sheet of
 * its own (`public/art/dig.png`), so no frame of the main atlas moves.
 */
import { Pixmap, bayer, rng, type Color } from '../lib/pixmap.ts';
import { P } from './palette.ts';

const TILE = 16;

function ground(seed: number, base: Color, dark: Color, light: Color, fleck: Color): Pixmap {
  const r = rng(seed);
  const img = new Pixmap(TILE, TILE);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) img.set(x, y, bayer(x, y) < 0.18 ? dark : base);
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(r() * 14) + 1;
    const y = Math.floor(r() * 14) + 1;
    img.set(x, y, fleck);
    if (r() > 0.5) img.set(x + 1, y, light);
  }
  return img;
}

function rock(seed: number): Pixmap {
  const r = rng(seed);
  const img = new Pixmap(TILE, TILE);
  img.rect(0, 0, TILE, TILE, P.st2);
  // Two or three slabs with lit tops and dark seams.
  const cuts = [0, 5 + Math.floor(r() * 3), 11 + Math.floor(r() * 2), TILE];
  for (let i = 0; i < 3; i++) {
    const y0 = cuts[i];
    const y1 = cuts[i + 1];
    img.rect(0, y0, TILE, y1 - y0, i === 1 ? P.st3 : P.st2);
    img.hline(0, 15, y0, P.st4);
    if (y1 < TILE) img.hline(0, 15, y1 - 1, P.st1);
    const seam = 3 + Math.floor(r() * 10);
    img.vline(seam, y0 + 1, y1 - 1, P.st1);
  }
  for (let i = 0; i < 4; i++) img.set(Math.floor(r() * 16), Math.floor(r() * 16), P.st5);
  return img;
}

function ward(v: number): Pixmap {
  const img = new Pixmap(TILE, TILE);
  img.rect(0, 0, TILE, TILE, P.st3);
  img.hline(0, 15, 0, P.st6);
  img.vline(0, 0, 15, P.st5);
  img.hline(0, 15, 15, P.st1);
  img.vline(15, 0, 15, P.st1);
  img.rect(2, 2, 12, 12, P.st4);
  img.rect(3, 3, 10, 10, P.st3);
  // The Ember Order's rune, faintly lit.
  const rune = v === 0 ? ['..#..', '.#.#.', '#...#', '.#.#.', '..#..'] : ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'];
  img.ascii(rune, { '#': P.fire1 }, 5, 5);
  img.set(7, 7, P.fire3);
  return img;
}

function plank(): Pixmap {
  const img = new Pixmap(TILE, TILE);
  img.rect(0, 0, TILE, 4, P.wood2);
  img.hline(0, 15, 0, P.wood4);
  img.hline(0, 15, 3, P.wood0);
  img.vline(7, 1, 2, P.wood1);
  img.set(2, 1, P.wood3);
  img.set(12, 2, P.wood3);
  // Pegs under each end.
  img.rect(1, 4, 2, 2, P.wood1);
  img.rect(13, 4, 2, 2, P.wood1);
  return img;
}

/** An exposed face: a lit lip on top, a shadow under a ceiling, a dark rim at the sides. */
function edge(side: 1 | 2 | 4 | 8): Pixmap {
  const img = new Pixmap(TILE, TILE);
  if (side === 1) {
    img.hline(0, 15, 0, P.par2);
    img.hline(0, 15, 1, P.par0);
    for (let x = 0; x < 16; x += 3) img.set(x, 2, P.st4);
  } else if (side === 4) {
    img.hline(0, 15, 15, P.st0);
    img.hline(0, 15, 14, P.st1);
    for (let x = 1; x < 16; x += 4) img.set(x, 13, P.st1);
  } else {
    const x0 = side === 2 ? 15 : 0;
    const x1 = side === 2 ? 14 : 1;
    img.vline(x0, 0, 15, P.st0);
    for (let y = 0; y < 16; y += 2) img.set(x1, y, P.st1);
  }
  return img;
}

/** Cracks growing as a tile breaks, stage 0 (first chip) to 3 (about to give). */
function crack(stage: number): Pixmap {
  const img = new Pixmap(TILE, TILE);
  const lines: Array<[number, number, number, number]> = [
    [8, 7, 5, 3],
    [8, 7, 12, 10],
    [8, 7, 3, 12],
    [8, 7, 13, 2],
    [5, 3, 2, 1],
    [12, 10, 14, 14],
    [3, 12, 1, 15],
    [13, 2, 15, 5],
  ];
  const n = 2 + stage * 2;
  for (const [x0, y0, x1, y1] of lines.slice(0, n)) img.line(x0, y0, x1, y1, P.st0);
  return img;
}

function icon(rows: readonly string[], pal: Record<string, Color>): Pixmap {
  const img = new Pixmap(12, 12);
  img.ascii(rows, pal, 0, 0);
  return img;
}

const ICONS: Record<string, Pixmap> = {
  stick: icon(
    ['..........ab', '.........ab.', '........ab..', '.......ab...', '......ab.b..', '.....ab.....', '....ab......', '...ab.......', '..ab........', '.ab.........', 'ab..........', 'b...........'],
    { a: P.wood3, b: P.wood1 },
  ),
  stone: icon(
    ['............', '............', '............', '....aaa.....', '...abbbaa...', '..abbbbbba..', '..bbcbbbbb..', '.bbbbbbcbbc.', '.cbbbbbbbbc.', '..cccbbbccc.', '....ccccc...', '............'],
    { a: P.st8, b: P.st6, c: P.st4 },
  ),
  soil: icon(
    ['............', '............', '............', '.....aa.....', '...aabbaa...', '..abbbbbba..', '.abbcbbbbba.', '.bbbbbbcbbb.', 'cbbcbbbbbbbc', '.cccbbbbccc.', '...cccccc...', '............'],
    { a: P.wood3, b: P.wood1, c: P.wood0 },
  ),
  plank: icon(
    ['............', '............', '............', '............', 'aaaaaaaaaaaa', 'bbbbbcbbbbbb', 'bbbbbcbbbbbb', 'dddddddddddd', '.e........e.', '.e........e.', '............', '............'],
    { a: P.wood4, b: P.wood2, c: P.wood1, d: P.wood0, e: P.wood1 },
  ),
  pick: icon(
    ['...aaaaa....', '.aabbbbbaa..', 'ab.....dbba.', 'b......d..ba', '.......d...b', '......d.....', '.....d......', '....d.......', '...d........', '..d.........', '.d..........', 'd...........'],
    { a: P.st8, b: P.st5, d: P.wood3 },
  ),
};

/** The old well in Feilheim's square: a ring of stone, a beam, a rope going down into the dark. */
function well(): Pixmap {
  const img = new Pixmap(32, 28);
  // Posts and beam.
  img.rect(3, 2, 2, 16, P.wood1);
  img.rect(27, 2, 2, 16, P.wood1);
  img.vline(3, 2, 17, P.wood2);
  img.rect(1, 1, 30, 2, P.wood2);
  img.hline(1, 30, 1, P.wood3);
  img.rect(13, 3, 6, 3, P.wood1);
  img.vline(16, 6, 15, P.par1);
  // The bucket hanging over the dark.
  img.rect(14, 12, 4, 4, P.wood1);
  img.hline(14, 17, 12, P.wood3);
  // Stone ring.
  for (let x = 0; x < 32; x++)
    for (let y = 16; y < 28; y++) img.set(x, y, (Math.floor(x / 5) + Math.floor((y - 16) / 4)) % 2 ? P.st3 : P.st2);
  for (let y = 16; y < 28; y += 4) img.hline(0, 31, y, P.st1);
  img.hline(0, 31, 16, P.st5);
  img.rect(4, 17, 24, 2, P.st0);
  return img;
}

/** The sheet and where each frame lies on it. */
export function digSheet(): { img: Pixmap; frames: Record<string, [number, number, number, number]> } {
  const parts: Array<[string, Pixmap]> = [];
  for (let v = 0; v < 3; v++) {
    parts.push([`soil-${v}`, ground(700 + v, P.wood0, P.st1, P.wood2, P.wood1)]);
    parts.push([`rock-${v}`, rock(720 + v)]);
  }
  parts.push(['ward-0', ward(0)], ['ward-1', ward(1)], ['plank', plank()]);
  for (const side of [1, 2, 4, 8] as const) parts.push([`edge-${side}`, edge(side)]);
  for (let s = 0; s < 4; s++) parts.push([`crack-${s}`, crack(s)]);
  for (const [id, img] of Object.entries(ICONS)) parts.push([`item.${id}`, img]);
  parts.push(['well', well()]);
  const W = 256;
  const frames: Record<string, [number, number, number, number]> = {};
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const [name, img] of parts) {
    if (x + img.w > W) {
      x = 0;
      y += rowH + 1;
      rowH = 0;
    }
    frames[name] = [x, y, img.w, img.h];
    x += img.w + 1;
    rowH = Math.max(rowH, img.h);
  }
  const sheet = new Pixmap(W, y + rowH);
  for (const [name, img] of parts) sheet.blit(img, frames[name][0], frames[name][1]);
  return { img: sheet, frames };
}
