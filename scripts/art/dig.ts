/**
 * Digging and building art (T-055, D-048): the dig site's soil, rock and ward stone with their autotile edges,
 * placed planks, the cracks of a tile breaking, the items' icons and the old well in the town. It is a sheet of
 * its own (`public/art/dig.png`), so no frame of the main atlas moves.
 */
import { Pixmap, bayer, hex, rng, type Color } from '../lib/pixmap.ts';
import { P } from './palette.ts';
import { RAMPS } from './icons/core.ts';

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

/** Soil threaded with dry roots (T-059): the sticks of the Undercroft's upper stratum. */
function roots(seed: number): Pixmap {
  const r = rng(seed);
  const img = ground(seed, P.wood0, P.st1, P.wood2, P.wood1);
  for (let k = 0; k < 2; k++) {
    let x = 1 + Math.floor(r() * 13);
    for (let y = 0; y < TILE; y++) {
      img.set(x, y, y % 4 === 0 ? P.wood4 : P.wood3);
      if (r() < 0.35) x = Math.max(0, Math.min(15, x + (r() < 0.5 ? -1 : 1)));
      if (r() < 0.12) img.set(Math.min(15, x + 1), y, P.wood2);
    }
  }
  return img;
}

/** Soil packed with old bones seeping from the Hollow Crypt (T-059). */
function bones(seed: number): Pixmap {
  const r = rng(seed);
  const img = ground(seed, P.wood0, P.st1, P.wood2, P.wood1);
  const b = RAMPS.bone;
  for (let k = 0; k < 3; k++) {
    const x = 1 + Math.floor(r() * 11);
    const y = 2 + Math.floor(r() * 12);
    const long = 2 + Math.floor(r() * 3);
    img.hline(x, x + long, y, b[3]);
    img.hline(x, x + long, y + 1, b[1]);
    img.set(x - 1, y, b[4]);
    img.set(x + long + 1, y, b[4]);
  }
  return img;
}

/**
 * Rock with an ore vein (T-059): lumps in the metal's own ramp, each lit on its upper right as ART_DIRECTION asks,
 * so copper, iron, silver and emberstone read apart at a glance. Ember glows (T-057 lights it).
 */
function ore(seed: number, ramp: readonly Color[], glow: boolean): Pixmap {
  const r = rng(seed);
  const img = rock(seed);
  const lumps = 4 + Math.floor(r() * 2);
  for (let k = 0; k < lumps; k++) {
    const x = 1 + Math.floor(r() * 12);
    const y = 1 + Math.floor(r() * 12);
    img.rect(x, y, 3, 2, ramp[2]);
    img.set(x, y + 2, ramp[1]);
    img.set(x + 1, y + 2, ramp[1]);
    img.set(x + 2, y, ramp[3]);
    if (glow || k % 2 === 0) img.set(x + 2, y, ramp[4]);
  }
  return img;
}

/**
 * A built brick wall (T-063) in a material's ramp: courses of two bricks, offset each row, lit on the upper edge and
 * the right of each brick (light from the upper right), mortar in the darkest step. Tiles side by side join up.
 */
function bricks(ramp: readonly Color[]): Pixmap {
  const img = new Pixmap(TILE, TILE);
  img.rect(0, 0, TILE, TILE, ramp[0]);
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    const off = row % 2 === 0 ? 0 : 4;
    for (let k = -1; k < 2; k++) {
      const x0 = Math.max(0, off + k * 8);
      const x1 = Math.min(TILE, off + k * 8 + 7);
      if (x1 <= x0) continue;
      img.rect(x0, y, x1 - x0, 3, ramp[2]);
      img.hline(x0, x1 - 1, y, ramp[3]);
      img.vline(x1 - 1, y, y + 2, ramp[3]);
      img.hline(x0, x1 - 1, y + 2, ramp[1]);
    }
  }
  img.set(5, 1, ramp[4]);
  img.set(13, 9, ramp[4]);
  return img;
}

/** A built timber block (T-063): boards with a frame and pegs. */
function timberBlock(): Pixmap {
  const t = RAMPS.timber;
  const img = new Pixmap(TILE, TILE);
  img.rect(0, 0, TILE, TILE, t[2]);
  for (const y of [5, 10]) img.hline(1, 14, y, t[1]);
  img.hline(0, 15, 0, t[3]);
  img.vline(15, 0, 15, t[3]);
  img.hline(0, 15, 15, t[0]);
  img.vline(0, 0, 15, t[1]);
  for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]]) img.set(x, y, t[4]);
  return img;
}

/**
 * Forage set into the ground (T-068, D-053): a twig stuck in a little mound of soil with moss at its foot, standing on
 * the tile below. It is drawn on open air and breaks by hand into a stick.
 */
function twig(v: number): Pixmap {
  const img = new Pixmap(TILE, TILE);
  const pal = { a: P.wood4, b: P.wood3, c: P.wood2, d: P.wood1, s: P.wood0, g: P.moss0, m: P.moss1, n: P.moss2 };
  img.ascii(
    [
      '................',
      '................',
      '...........a....',
      '..........ab....',
      '....a.....b.....',
      '....ab...ab.....',
      '.....b..ab......',
      '.....bbab.......',
      '......ab........',
      '......ab........',
      '......ab........',
      '.....cab........',
      '....nmab.m......',
      '...gnmabmnm.....',
      '..ddsdcbdsdd....',
      '.dsssssssssd....',
    ],
    pal,
    v === 0 ? 1 : 3,
    0,
    v === 1,
  );
  return img;
}

/** A stone half sunk in the soil (T-068): lit from the upper right, with a pebble beside it. It breaks by hand. */
function pebble(v: number): Pixmap {
  const img = new Pixmap(TILE, TILE);
  const s = RAMPS.stone;
  const pal = { e: s[4], a: s[3], b: s[2], c: s[1], k: s[0], d: P.wood1, o: P.wood0, m: P.moss1 };
  img.ascii(
    [
      '......caae......',
      '.....cbbaaae....',
      '....cbbbbbaae...',
      '...cbbbbbbbbae..',
      '..mcbbbbbbbbbam.',
      '..dckbbbbbbbkcdd',
      '.dooddddddddddoo',
    ],
    pal,
    v === 0 ? 0 : -1,
    9,
    v === 1,
  );
  img.ascii(['.ca', 'kcc'], pal, v === 0 ? 1 : 12, 13);
  return img;
}

/** Frostfell's snow (T-069): a cool ramp for a moonlit night, never paper white. */
const SNOW = { deep: hex('#4c5876'), shade: hex('#7a89a8'), mid: hex('#aab8d0'), lit: hex('#d8e1ef'), glint: hex('#eef3fa') } as const;

/**
 * A cap of snow laid over the kingdom's grassy ground top (T-069): 16 × 8, drawn 3 px above the tile so it sits on the
 * ground, with a few drips into the soil. `side` rounds it off where the ground drops away to the left or right.
 */
function snowcap(v: number, side: '' | 'l' | 'r'): Pixmap {
  const img = new Pixmap(TILE, 8);
  const r = rng(860 + v * 3 + (side === 'l' ? 1 : side === 'r' ? 2 : 0));
  for (let x = 0; x < TILE; x++) {
    // A bumpy top: rows 0–2 vary by column; the body runs to row 5, drips go lower.
    let y0 = 1 + Math.floor(r() * 2);
    if (side === 'l' && x < 3) y0 = 3 - x + 1;
    if (side === 'r' && x > 12) y0 = x - 12 + 1;
    const y1 = 5 + (r() < 0.25 ? 1 + Math.floor(r() * 2) : 0);
    for (let y = y0; y <= y1; y++) img.set(x, y, y === y0 ? SNOW.lit : y >= y1 - 1 ? SNOW.shade : SNOW.mid);
    if (y1 > 5) img.set(x, y1, SNOW.deep);
    // Light from the upper right: a glint on the right of each bump.
    if (r() < 0.2) img.set(x, y0, SNOW.glint);
  }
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
  // Added after every earlier frame, so none of them moves on the sheet (T-059, T-063).
  // The Undercroft's ground: two of each, so a vein does not read as a stamp.
  for (let v = 0; v < 2; v++) {
    parts.push([`roots-${v}`, roots(740 + v)], [`bone-${v}`, bones(750 + v)]);
    parts.push([`copper-${v}`, ore(760 + v, RAMPS.copper, false)], [`iron-${v}`, ore(770 + v, RAMPS.iron, false)]);
    parts.push([`silver-${v}`, ore(780 + v, RAMPS.silver, false)], [`ember-${v}`, ore(790 + v, RAMPS.ember, true)]);
  }
  // What the wanderer builds (T-063).
  parts.push(['block-timber', timberBlock()]);
  for (const m of ['stone', 'bone', 'copper', 'iron', 'silver', 'ember'] as const) parts.push([`bricks-${m}`, bricks(RAMPS[m])]);
  // Forage set into the ground (T-068).
  for (let v = 0; v < 2; v++) parts.push([`twig-${v}`, twig(v)], [`pebble-${v}`, pebble(v)]);
  // Frostfell's snow over the kingdom's ground (T-069).
  for (let v = 0; v < 3; v++) parts.push([`snowcap-${v}`, snowcap(v, '')]);
  parts.push(['snowcap-l', snowcap(0, 'l')], ['snowcap-r', snowcap(1, 'r')]);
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
