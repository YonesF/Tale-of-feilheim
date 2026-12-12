/**
 * The Undercroft (T-059, D-051): the Old Well grown into the first stratum under Feilheim, 512 × 192 tiles. The owner
 * chose "Save v2, then a huge Undercroft (Recommended)". The world painter (`paint.ts`) lays the strata, caves, roots
 * and ore veins from a fixed seed, the same for every player (R-R2, R-R4), around set pieces written by hand: the
 * Old Well's landing and its first passage, an old mine, the Smithy's cellar, the Hollow Crypt's warded shell, the
 * Ember Order's sealed chamber and the seal over the gate at the bottom. The story's places are ward stone (R-E3).
 *
 * The area keeps the id `well` (saves and the kingdom's door name it); its columns sit under the kingdom's with an
 * offset of 156, so the Old Well's shaft (kingdom column 50) comes down at column 206.
 *
 * Tile legend, beyond areas.ts:
 *   d soil   r rock   o roots in soil (sticks)   k bone deposit   u copper ore   i iron ore   v silver ore
 *   e emberstone   w ward stone (never yields)   : warded air (open; takes no block)   p plank (one-way)
 */
import type { AreaDef, EntityDef, ForageDef } from './types.ts';
import { Grid, Mask, WORLD_SEED, fbm, hash32, rand01 } from './paint.ts';

const T = 16;
export const UNDERCROFT_COLS = 512;
export const UNDERCROFT_ROWS = 192;
/** Kingdom column k lies over Undercroft column k + OFFSET. */
export const UNDERCROFT_OFFSET = 156;
/** The painter's version: a change to its output is deliberate, and its chunk hashes are pinned in tests. */
export const PAINTER_VERSION = 1;

/** Each layer's salt, so changing one leaves the others' streams alone. */
const SALT = { band: 1, lens: 2, pocket: 3, root: 4, cave: 5, worm: 6, vein: 7, forage: 8, mix: 9 } as const;

const COLS = UNDERCROFT_COLS;
const ROWS = UNDERCROFT_ROWS;
const SHAFT = 50 + UNDERCROFT_OFFSET;
/** The Old Well's set pieces were drawn at the well's own column 8; they move by this much. */
const DX = SHAFT - 8;

const SOLID = 'drokuive';
const px = (c: number) => c * T + T / 2;
const feet = (r: number) => r * T;

/** Where each stratum ends, per column, with its boundary wandering a few rows (1-D noise). */
function bands(c: number): { soil: number; blend: number; deep: number } {
  const n = (salt: number, amp: number) => Math.round((fbm(WORLD_SEED, SALT.band * 100 + salt, c, 0, 40, 1, 3) - 0.5) * amp);
  return { soil: 40 + n(1, 12), blend: 56 + n(2, 10), deep: 150 + n(3, 12) };
}

/** The strata: soil with rock lenses and roots, a blend, rock with soil pockets, deep rock. */
function strata(g: Grid): void {
  for (let c = 0; c < COLS; c++) {
    const b = bands(c);
    for (let r = 0; r < ROWS; r++) {
      let ch: string;
      if (r < b.soil) {
        ch = fbm(WORLD_SEED, SALT.lens, c, r, 24, 10) > 0.7 ? 'r' : 'd';
        if (ch === 'd' && fbm(WORLD_SEED, SALT.root, c, r, 10, 6) > 0.62 && rand01(WORLD_SEED, c, r, SALT.root) < 0.45) ch = 'o';
      } else if (r < b.blend) ch = rand01(WORLD_SEED, c, r, SALT.mix) < (r - b.soil) / Math.max(1, b.blend - b.soil) ? 'r' : 'd';
      else ch = fbm(WORLD_SEED, SALT.pocket, c, r, 40, 20) > 0.7 ? 'd' : 'r';
      g.set(c, r, ch);
    }
  }
}

/** Caves: wide galleries (noise stretched 2:1 for a platformer), tighter near the top and the bottom. */
function caves(g: Grid, mask: Mask): void {
  for (let r = 2; r < ROWS - 6; r++) {
    const t = r < 30 ? 0.71 : r < 150 ? 0.63 : 0.67;
    for (let c = 1; c < COLS - 1; c++) {
      if (mask.has(c, r)) continue;
      if (fbm(WORLD_SEED, SALT.cave, c, r, 30, 13, 3) > t) g.set(c, r, '.');
    }
  }
}

/** Worm tunnels: one per chunk below the soil, three rows tall, wandering mostly sideways. */
function worms(g: Grid, mask: Mask): void {
  for (let cy = 1; cy < ROWS / 32; cy++)
    for (let cx = 0; cx < COLS / 32; cx++) {
      const h = hash32(WORLD_SEED, cx, cy, SALT.worm);
      let c = cx * 32 + (h % 32);
      let r = cy * 32 + ((h >>> 8) % 32);
      let dir = (h >>> 16) & 1 ? 1 : -1;
      for (let s = 0; s < 70; s++) {
        for (let dr = -1; dr <= 1; dr++) for (const dc of [0, dir]) if (!mask.has(c + dc, r + dr) && r + dr > 1 && r + dr < ROWS - 6) g.set(c + dc, r + dr, '.');
        const k = hash32(WORLD_SEED, c, r, SALT.worm * 1000 + s);
        c += dir;
        if (k % 7 === 0) r += (k >>> 4) & 1 ? 1 : -1;
        if (k % 53 === 0) dir = -dir;
        if (c < 2 || c > COLS - 3) break;
      }
    }
}

/** Every open run in a column is made at least three tiles tall, so the wanderer (two tiles) fits through. */
const AIR = 46; // '.'

function headroom(g: Grid, mask: Mask): void {
  const open = (c: number, r: number) => g.g[r * COLS + c] === AIR;
  for (let c = 1; c < COLS - 1; c++) {
    let r = 1;
    while (r < ROWS - 1) {
      if (!open(c, r)) {
        r++;
        continue;
      }
      let end = r;
      while (end + 1 < ROWS - 1 && open(c, end + 1)) end++;
      let k = end - r + 1;
      for (let top = r - 1; k < 3 && top > 1 && !mask.has(c, top); k++, top--) g.set(c, top, '.');
      // Where it cannot grow up (the top rows, or a piece above), it grows down instead.
      for (; k < 3 && end + 1 < ROWS - 6 && !mask.has(c, end + 1); k++) g.set(c, ++end, '.');
      r = end + 1;
    }
  }
  // Lone specks of ground in open space read as noise: clear them.
  for (let r = 2; r < ROWS - 6; r++)
    for (let c = 2; c < COLS - 2; c++) {
      if (open(c, r) || !SOLID.includes(g.at(c, r)) || mask.has(c, r)) continue;
      const n = +open(c + 1, r) + +open(c - 1, r) + +open(c, r + 1) + +open(c, r - 1);
      if (n >= 3) g.set(c, r, '.');
    }
}

/** Ore veins: short walks through rock, deeper ores lower and rarer, more of them the deeper the chunk. */
const VEINS: ReadonlyArray<{ ch: string; from: number; to: number; per: number; len: number; into: string }> = [
  { ch: 'u', from: 34, to: 120, per: 3, len: 7, into: 'r' },
  { ch: 'i', from: 80, to: 170, per: 3, len: 6, into: 'r' },
  { ch: 'v', from: 125, to: 184, per: 2, len: 5, into: 'r' },
  { ch: 'e', from: 160, to: 185, per: 1, len: 4, into: 'r' },
];

function veins(g: Grid, mask: Mask): void {
  VEINS.forEach((v, vi) => {
    for (let cy = 0; cy < ROWS / 32; cy++)
      for (let cx = 0; cx < COLS / 32; cx++)
        for (let n = 0; n < v.per; n++) {
          const h = hash32(WORLD_SEED, cx * 8 + n, cy, (SALT.vein * 10 + vi) * 1000);
          let c = cx * 32 + (h % 32);
          let r = cy * 32 + ((h >>> 5) % 32);
          if (r < v.from || r > v.to) continue;
          const len = 2 + ((h >>> 10) % v.len);
          for (let s = 0; s < len; s++) {
            if (!mask.has(c, r) && v.into.includes(g.at(c, r))) g.set(c, r, v.ch);
            const k = hash32(WORLD_SEED, c, r, (SALT.vein * 10 + vi) * 1000 + 1 + s);
            if (k & 1) c += (k >>> 1) & 1 ? 1 : -1;
            else r += (k >>> 2) & 1 ? 1 : -1;
          }
        }
  });
  // Bone seeps from the Hollow Crypt's ossuaries into the soil and rock round its shell.
  for (let r = 4; r < 60; r++)
    for (let c = 150; c < 206; c++) {
      if (mask.has(c, r) || !'dr'.includes(g.at(c, r))) continue;
      if (fbm(WORLD_SEED, 99_000, c, r, 6, 4) > 0.74) g.set(c, r, 'k');
    }
}

/** The handmade pieces: written over the painted land, with the mask keeping caves and veins out of them. */
interface Piece {
  /** Columns and rows it covers, inclusive, and the margin the painter keeps clear round it. */
  readonly rect: readonly [number, number, number, number];
  readonly margin: number;
  draw(g: Grid): void;
}

const fill = (g: Grid, c0: number, c1: number, r0: number, r1: number, ch: string) => g.fill(c0, c1, r0, r1, ch);

const PIECES: readonly Piece[] = [
  // The Old Well's landing and shaft, and the low passage east into the root cave: walkable both ways before there
  // is a pick, and warded air, so it can never be walled off (R-E2).
  {
    rect: [DX + 2, DX + 41, 0, 14],
    margin: 2,
    draw(g) {
      fill(g, DX + 2, DX + 41, 0, 14, 'd');
      fill(g, DX + 6, DX + 10, 0, 5, 'w');
      fill(g, DX + 7, DX + 9, 0, 5, ':');
      fill(g, DX + 3, DX + 16, 6, 10, ':');
      fill(g, DX + 2, DX + 17, 11, 11, 'w');
      fill(g, DX + 17, DX + 27, 8, 11, ':');
      fill(g, DX + 17, DX + 27, 12, 12, 'd');
      fill(g, DX + 28, DX + 41, 7, 12, '.');
      fill(g, DX + 28, DX + 41, 13, 13, 'd');
      for (let c = DX + 28; c <= DX + 41; c += 3) g.set(c, 14, 'o');
    },
  },
  // The old mine: a shaft five wide with short planks two rows apart, left and right in turn, so it is climbed by
  // jumps of two rows and left by dropping down the open middle; a gallery's side always has a plank at its floor.
  {
    rect: [104, 150, 6, 104],
    margin: 1,
    draw(g) {
      fill(g, 109, 113, 6, 100, '.');
      for (let r = 9; r <= 99; r += 2) {
        const left = r === 61 || ((r - 9) / 2) % 2 === 0;
        const right = r === 31 || r === 61 || r === 93 || !left;
        if (left && r !== 31 && r !== 93) fill(g, 109, 110, r, r, 'p');
        if (right) fill(g, 112, 113, r, r, 'p');
      }
      for (const [r, c0, c1] of [[30, 114, 148], [60, 104, 108], [60, 114, 140], [92, 114, 146]] as const) {
        fill(g, c0, c1, r - 3, r, '.');
        fill(g, c0, c1, r + 1, r + 1, 'r');
        for (let c = c0 + 4; c <= c1; c += 9) fill(g, c, c, r - 3, r, 'p');
      }
      fill(g, 108, 114, 101, 101, 'r');
      // The miners' shrine on the second landing's gallery: it stands on ward stone, and the air over it is warded,
      // so nothing is dug from under it or built over it (R-E3).
      fill(g, 122, 128, 61, 61, 'w');
      fill(g, 123, 127, 57, 60, ':');
    },
  },
  // The Smithy's cellar (kingdom column 88): a room under the old town, its ceiling warded.
  {
    rect: [244, 262, 1, 11],
    margin: 1,
    draw(g) {
      fill(g, 244, 262, 1, 1, 'w');
      fill(g, 245, 261, 2, 9, '.');
      fill(g, 244, 262, 10, 11, 'r');
      fill(g, 249, 253, 6, 6, 'p');
      fill(g, 256, 260, 5, 5, 'p');
    },
  },
  // The Hollow Crypt's shell under the mausoleum: ward stone all through. The crypt is its own place, reached by its
  // own stair; a tablet in an alcove below says so.
  {
    rect: [166, 190, 4, 31],
    margin: 1,
    draw(g) {
      fill(g, 166, 190, 4, 27, 'w');
      fill(g, 173, 183, 28, 30, '.');
      fill(g, 172, 184, 31, 31, 'w');
    },
  },
  // The Ember Order's sealed chamber, deep in the rock: ward walls, one soft seam of rock on its west side.
  {
    rect: [300, 314, 120, 128],
    margin: 2,
    draw(g) {
      fill(g, 300, 314, 120, 128, 'w');
      fill(g, 301, 313, 121, 127, '.');
      fill(g, 300, 300, 124, 127, 'r');
    },
  },
  // The seal over the gate: a warded hall at the bottom; the gate is deeper still.
  {
    rect: [244, 268, 176, 191],
    margin: 2,
    draw(g) {
      fill(g, 244, 268, 176, 186, 'w');
      fill(g, 247, 265, 179, 185, '.');
      // The walls are three stones thick; a seam of rock runs through each side, so the pick can always reach in.
      fill(g, 244, 246, 181, 185, 'r');
      fill(g, 266, 268, 181, 185, 'r');
    },
  },
];

/** Forage on open floors: per chunk, the floor tiles ranked by hash; sticks high up where the roots are. */
function forage(g: Grid, mask: Mask): ForageDef[] {
  const out: ForageDef[] = [];
  for (let cy = 0; cy < ROWS / 32; cy++)
    for (let cx = 0; cx < COLS / 32; cx++) {
      const spots: Array<{ c: number; r: number; h: number }> = [];
      for (let r = cy * 32; r < cy * 32 + 32; r++)
        for (let c = cx * 32; c < cx * 32 + 32; c++) {
          if (mask.has(c, r) || r < 2 || r > ROWS - 3) continue;
          if (g.at(c, r) === '.' && g.at(c, r - 1) === '.' && SOLID.includes(g.at(c, r + 1))) spots.push({ c, r, h: hash32(WORLD_SEED, c, r, SALT.forage) });
        }
      spots.sort((a, b) => a.h - b.h || a.r - b.r || a.c - b.c);
      const take = cy < 2 ? 3 : cy < 4 ? 2 : 1;
      for (const s of spots.slice(0, take)) out.push({ item: s.r < 60 && (s.h & 3) !== 0 ? 'stick' : 'stone', x: px(s.c), y: feet(s.r + 1) });
    }
  return out;
}

export function undercroft(): AreaDef {
  const g = new Grid(COLS, ROWS, 'd');
  const mask = new Mask(COLS, ROWS);
  for (const p of PIECES) mask.protect(p.rect[0], p.rect[1], p.rect[2], p.rect[3], p.margin);
  strata(g);
  caves(g, mask);
  worms(g, mask);
  headroom(g, mask);
  veins(g, mask);
  for (const p of PIECES) p.draw(g);
  // The frame: nothing is dug out of the world. Only the well's shaft opens at the top.
  fill(g, 0, 0, 0, ROWS - 1, 'w');
  fill(g, COLS - 1, COLS - 1, 0, ROWS - 1, 'w');
  fill(g, 0, COLS - 1, ROWS - 2, ROWS - 1, 'w');
  for (let c = 0; c < COLS; c++) if (c < SHAFT - 2 || c > SHAFT + 2) g.set(c, 0, 'w');

  const entities: EntityDef[] = [
    { kind: 'trigger', x: px(SHAFT), y: feet(11), title: 'The Old Well', subtitle: 'The Undercroft, under Feilheim', box: [DX + 2, 0, DX + 41, 14] },
    { kind: 'door', x: px(SHAFT), y: feet(11), sprite: 'dig.rope', to: { area: 'kingdom', spawn: 'well' }, verb: 'Climb up' },
    {
      kind: 'sign',
      x: px(DX + 13),
      y: feet(11),
      sprite: 'prop.signpost',
      name: 'Scratched stone',
      verb: 'Read',
      lines: [
        'Whoever dug this well found the old stone first. The marked blocks do not break; leave them be.',
        'Sticks and stones lie on the floor: three of each make a pick. Open your bag with {bag} to make it, then hold {use} on the soil.',
      ],
    },
    { kind: 'trigger', x: px(111), y: feet(30), title: 'The Old Mine', subtitle: 'Worked out, or so they said', box: [104, 6, 150, 104] },
    {
      kind: 'tablet',
      x: px(130),
      y: feet(31),
      sprite: 'prop.tablet',
      name: "Miner's tally",
      verb: 'Read',
      lines: [
        'These drifts are worked bare. Copper still shows in the rock below the soil, iron deeper, and silver deeper again, where it turns cold.',
        'We stopped where the veins glowed. Whatever burns down there is not ours to dig.',
      ],
    },
    { kind: 'shrine', x: px(125), y: feet(61), sprite: 'prop.shrine', id: 'mine', name: 'Shrine of the Old Mine', verb: 'Rest' },
    // The mine's dead still walk its galleries: placed by hand (R-R3), one at each landing and two at the deepest.
    { kind: 'foe', foe: 'skeleton', x: px(138), y: feet(31) },
    { kind: 'foe', foe: 'skeleton', x: px(137), y: feet(61) },
    { kind: 'foe', foe: 'skeleton', x: px(130), y: feet(93) },
    { kind: 'foe', foe: 'skeleton', x: px(143), y: feet(93) },
    { kind: 'urn', x: px(248), y: feet(10), sprite: 'prop.urn' },
    {
      kind: 'tablet',
      x: px(178),
      y: feet(31),
      sprite: 'prop.tablet',
      name: 'Warded wall',
      verb: 'Read',
      lines: ['Behind this stone lie the Hollow Crypt and its dead. Its stair is under the mausoleum, not here.'],
    },
    { kind: 'trigger', x: px(307), y: feet(127), title: 'The Ember Order', subtitle: 'A sealed chamber', box: [299, 119, 315, 129] },
    {
      kind: 'tablet',
      x: px(307),
      y: feet(128),
      sprite: 'prop.tablet',
      name: 'Ember Order seal',
      verb: 'Read',
      lines: [
        'We sealed the soft ways under the town so nothing would climb them. The gate is deeper still.',
        'If you have cut your way in here, you have the patience the Order wanted. Keep going down.',
      ],
    },
    { kind: 'urn', x: px(304), y: feet(128), sprite: 'prop.urn' },
    { kind: 'urn', x: px(311), y: feet(128), sprite: 'prop.urn' },
    { kind: 'trigger', x: px(256), y: feet(185), title: 'The Seal', subtitle: 'The gate is deeper still', box: [243, 175, 269, 187] },
    {
      kind: 'tablet',
      x: px(256),
      y: feet(186),
      sprite: 'prop.tablet',
      name: 'The last seal',
      verb: 'Read',
      lines: ['Here the Order laid its deepest stone. What it holds back is below, and the way down is not yet yours.'],
    },
  ];
  const handmade: ForageDef[] = [
    { item: 'stick', x: px(DX + 4), y: feet(11) },
    { item: 'stone', x: px(DX + 15), y: feet(11) },
    { item: 'stick', x: px(DX + 22), y: feet(12) },
    { item: 'stone', x: px(DX + 26), y: feet(12) },
    { item: 'stick', x: px(DX + 31), y: feet(13) },
    { item: 'stick', x: px(DX + 36), y: feet(13) },
    { item: 'stone', x: px(DX + 39), y: feet(13) },
    { item: 'stone', x: px(DX + 33), y: feet(13) },
    { item: 'stick', x: px(306), y: feet(128) },
    { item: 'stick', x: px(309), y: feet(128) },
  ];
  return {
    id: 'well',
    name: 'The Undercroft',
    subtitle: 'Under Feilheim',
    cols: COLS,
    rows: ROWS,
    tiles: g.toRows(),
    outdoor: false,
    theme: 'cave',
    dark: 0.62,
    editable: true,
    entities,
    forage: [...handmade, ...forage(g, mask)],
    spawns: { entry: px(SHAFT), mine: px(125) },
    spawnRows: { entry: 6, mine: 58 },
  };
}
