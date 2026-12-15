/**
 * Stjernheim (Realm III), after Vesperfen and before Aurelheim: the observatory above the clouds, whose wardens
 * stopped the sky so that one golden day would never end.
 *
 * The Orrery Court is the middle of it. Three wings leave the court, each with a lens at its far end: the Drifting
 * Isles above, the Silent Archive to the east, the Glass Deeps below. The three lenses open the Zenith Dome.
 *
 * Tiles: the legend of areas.ts, with '^' glass thorns, 't' timed thorns, 'C' crumbling slabs and 'I' false stone.
 * Rows 0–43 are open air, 46–65 the caverns. Deterministic: the same map in every game (R-R2).
 */
import type { AreaDef, EntityDef } from './types.ts';

const T = 16;
export const COLS = 380;
export const ROWS = 66;
/** The court's floor, and the dome's. */
const FLOOR = 38;
/** Rows from here down belong to the Glass Deeps. */
export const DEEP_ROW = 44;

export type Style = 'isle' | 'archive' | 'glass' | 'dome';
/** Which stone a tile is cut from. */
export function styleAt(col: number, row: number): Style {
  if (col >= 326) return 'dome';
  if (row >= DEEP_ROW) return 'glass';
  if (col >= 211 && row >= 19) return 'archive';
  return 'isle';
}

export interface StarWell { col: number; base: number; top: number }
export const WELLS: readonly StarWell[] = [
  { col: 186, base: 38, top: 22 }, // the court up to the Isles
  { col: 151, base: 60, top: 35 }, // the Deeps back to the court
  { col: 299, base: 43, top: 36 }, // out of the Archive's cellar
  { col: 96, base: 38, top: 21 }, // the field up to the Isles
];

/** The twelve star shards: [column, the row of the floor beneath]. */
export const SHARDS: ReadonlyArray<readonly [number, number]> = [
  [50, 32], [122, 36], [155, 12], [64, 21],
  [248, 13], [320, 19], [295, 43], [244, 32],
  [58, 54], [104, 54], [218, 54], [304, 55],
];

export interface Trial {
  id: string;
  name: string;
  /** Barrier columns, and the rows they close. */
  gates: readonly [number, number];
  rows: readonly [number, number];
  floor: number;
  altar: number;
  waves: ReadonlyArray<readonly string[]>;
}
export const TRIALS: readonly Trial[] = [
  {
    id: 'embers', name: 'Trial of Falling Embers', gates: [76, 108], rows: [0, 37], floor: 38, altar: 92,
    waves: [['cometling', 'cometling'], ['sentry', 'cometling', 'cometling'], ['sentry', 'acolyte', 'cometling']],
  },
  {
    id: 'mirrors', name: 'Trial of Mirrors', gates: [249, 278], rows: [50, 59], floor: 60, altar: 264,
    waves: [['umbral', 'cometling'], ['lensbearer', 'lensbearer'], ['prismknight', 'lensbearer'], ['prismknight', 'prismknight']],
  },
  {
    id: 'crown', name: 'Trial of the Open Sky', gates: [287, 315], rows: [0, 18], floor: 19, altar: 301,
    waves: [['acolyte', 'cometling', 'cometling'], ['sentry', 'lensbearer'], ['acolyte', 'prismknight'], ['sentry-elite', 'acolyte-elite']],
  },
];

/** The boss's dome. */
export const DOME = { gates: [346, 375] as const, floor: FLOOR, boss: 361, portal: 371 };

const px = (c: number) => c * T + T / 2;
const at = (c: number, row: number) => ({ x: px(c), y: row * T });

type Grid = string[][];

/** [column, width, row, kind]: 'i' an island of stone, '=' a plank, 'C' crumbling slabs. */
type Ledge = readonly [number, number, number, 'i' | '=' | 'C'];
const LEDGES: readonly Ledge[] = [
  // The Falling Field: up to the first shard, and over the hollow hill.
  [39, 4, 36, '='], [44, 4, 34, '='], [49, 4, 32, '='],
  [111, 3, 35, '='], [115, 3, 33, '='],
  // The bridge over the shaft in the court.
  [143, 11, 36, '='],
  // The Drifting Isles, west from the court's well.
  [176, 8, 24, 'i'], [170, 4, 22, '='], [160, 8, 21, 'i'], [154, 4, 19, 'C'], [144, 8, 18, 'i'],
  [138, 4, 20, 'C'], [128, 8, 21, 'i'], [122, 4, 19, '='], [110, 10, 17, 'i'], [104, 4, 19, 'C'],
  [98, 4, 21, '='], [84, 11, 22, 'i'], [79, 3, 20, '='], [75, 2, 18, '='], [62, 11, 16, 'i'],
  [57, 3, 18, 'C'], [52, 3, 20, 'C'], [40, 10, 21, 'i'], [35, 3, 19, '='], [30, 3, 17, '='], [14, 14, 15, 'i'],
  // A higher way, for the third shard, and the ledge hidden under an island for the fourth.
  [146, 3, 16, '='], [150, 2, 14, '='], [154, 3, 12, '='],
  [59, 2, 20, '='], [62, 7, 21, '='],
  // East from the well to the Archive's roof, and the islands over it.
  [189, 8, 24, 'i'], [199, 4, 22, '='], [205, 4, 20, '='],
  [236, 4, 17, '='], [241, 4, 15, '='], [246, 6, 13, 'i'], [254, 3, 13, 'C'], [259, 3, 11, '='], [264, 8, 10, 'i'],
  // The Archive's stairs.
  [316, 4, 36, '='], [313, 3, 34, '='], [214, 4, 30, '='], [218, 3, 28, '='],
  // The Glass Deeps.
  [45, 4, 59, '='], [50, 4, 57, '='], [55, 6, 54, 'i'], [52, 2, 55, '='],
  [114, 4, 57, '='], [110, 3, 55, '='],
  [186, 4, 57, '='], [191, 4, 55, '='],
  [211, 3, 56, '='], [215, 6, 54, 'i'],
  [298, 4, 57, '='], [303, 4, 55, '='],
];

/** Runs of [first column, value], each lasting until the next. */
type Runs = ReadonlyArray<readonly [number, number]>;
const FIELD: Runs = [[1, 38], [20, 37], [28, 36], [36, 38], [54, 37], [58, 36], [67, 37], [74, 38], [110, 37], [118, 36], [127, 37], [132, 38]];
const DEEP_FLOOR: Runs = [[16, 60], [30, 59], [38, 61], [56, 60], [70, 58], [80, 60], [96, 61], [112, 59], [126, 60], [168, 61], [184, 59], [198, 60], [210, 58], [224, 60], [280, 61], [294, 59], [310, 60]];
const DEEP_ROOF: Runs = [[16, 50], [40, 48], [66, 50], [80, 47], [98, 48], [112, 47], [140, 45], [156, 47], [190, 49], [206, 47], [236, 49], [280, 48], [300, 50], [320, 49]];

function valueOf(runs: Runs, c: number): number {
  let v = runs[0]![1];
  for (const [from, to] of runs) if (c >= from) v = to;
  return v;
}

function carve(): Grid {
  const g: Grid = Array.from({ length: ROWS }, () => Array<string>(COLS).fill('.'));
  const fill = (c0: number, c1: number, r0: number, r1: number, ch: string) => {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) g[r]![c] = ch;
  };
  // The ground of the field and the court, and the rock under it.
  for (let c = 1; c < 326; c++) fill(c, c, c < 211 ? valueOf(FIELD, c) : FLOOR, 45, '#');
  // The caverns.
  fill(1, 15, 46, ROWS - 1, '#');
  for (let c = 16; c < 326; c++) {
    fill(c, c, 46, valueOf(DEEP_ROOF, c), '#');
    fill(c, c, valueOf(DEEP_FLOOR, c), ROWS - 1, '#');
  }
  // The shaft from the court down into them.
  fill(146, 151, FLOOR, 45, '.');
  // Pits with glass thorns: three columns wide, so a running jump clears them.
  const pit = (c: number, floor: number) => {
    fill(c, c + 2, floor, floor + 1, '.');
    fill(c, c + 2, floor + 2, floor + 2, '^');
  };
  pit(62, 36);
  for (const c of [90, 134, 176, 204, 286]) pit(c, valueOf(DEEP_FLOOR, c));

  // The hollow hill: false stone on its west side.
  fill(118, 126, 31, 35, '#');
  fill(120, 125, 33, 35, '.');
  fill(118, 119, 33, 35, 'I');

  // The Silent Archive: three floors in one hall, walked east, then west, then east.
  fill(211, 323, 19, 20, '#');
  fill(211, 213, 19, 34, '#');
  fill(322, 325, 19, 45, '#');
  fill(214, 311, 32, 33, '#');
  fill(222, 321, 26, 27, '#');
  // Shelves to climb over on the ground floor.
  for (const c of [228, 252, 276]) fill(c, c + 1, 36, 37, '#');
  for (const c of [238, 239, 240, 264, 265, 266]) g[37]![c] = 't';
  for (const c of [226, 227, 228, 292, 293]) g[31]![c] = 't';
  fill(268, 275, 32, 33, '.');
  fill(268, 275, 32, 32, 'C');
  fill(256, 263, 26, 27, '.');
  fill(259, 260, 26, 26, '=');
  for (const c of [236, 237, 280, 281, 282]) g[25]![c] = 't';
  // A false floor over the cellar, and the way its well comes out.
  fill(286, 301, 40, 42, '.');
  fill(289, 290, FLOOR, 39, 'I');
  fill(298, 300, FLOOR, 39, 'I');
  // The roof's parapets.
  fill(224, 229, 17, 18, '#');
  fill(272, 277, 17, 18, '#');

  // A sealed cell hung from nothing in the Deeps.
  fill(100, 109, 50, 55, '#');
  fill(102, 107, 52, 53, '.');
  fill(108, 109, 52, 53, 'I');

  // The Zenith Dome, behind the mountain.
  fill(326, 333, 0, ROWS - 1, '#');
  fill(334, COLS - 1, FLOOR, ROWS - 1, '#');
  for (let r = 0; r < FLOOR; r++) g[r]![DOME.gates[0]] = g[r]![DOME.gates[1]] = 'G';

  for (const [c, w, r, kind] of LEDGES) {
    if (kind !== 'i') {
      fill(c, c + w - 1, r, r, kind);
      continue;
    }
    // Islands taper away below.
    for (let k = 0; k < Math.min(4, Math.ceil(w / 3)); k++) fill(c + k, c + w - 1 - k, r + k, r + k, '#');
  }
  // The walls of the world.
  fill(0, 0, 0, ROWS - 1, '#');
  fill(COLS - 1, COLS - 1, 0, ROWS - 1, '#');
  return g;
}

const foe = (kind: string, c: number, row: number, group?: string): EntityDef => ({ kind: 'foe', foe: kind, ...at(c, row), ...(group ? { group } : {}) });
const sign = (c: number, row: number, name: string, lines: string[]): EntityDef => ({ kind: 'sign', ...at(c, row), sprite: 'prop.signpost', verb: 'Read', name, lines });
const shrine = (c: number, row: number, id: string, name: string): EntityDef => ({ kind: 'shrine', ...at(c, row), id, sprite: 'prop.shrine', verb: 'Rest', name });
const chest = (c: number, row: number, id: string, rest: Partial<EntityDef>): EntityDef => ({ kind: 'chest', ...at(c, row), id, verb: 'Open', ...rest });
const place = (title: string, subtitle: string, box: readonly [number, number, number, number]): EntityDef => ({ kind: 'trigger', x: px(box[0]), y: 0, title, subtitle, box });

function entities(): EntityDef[] {
  return [
    // ── Places ──
    place('The Skyquay', 'Where the drowned light comes up', [1, 22, 27, 43]),
    place('The Falling Field', 'Mind what the sky lets go', [28, 26, 131, 43]),
    place('The Orrery Court', 'Three lenses, one door', [132, 26, 210, 45]),
    place('The Drifting Isles', 'Nothing holds them but habit', [1, 0, 210, 25]),
    place('The Silent Archive', 'Every night that was, shelved', [211, 21, 325, 43]),
    place('The Open Roof', 'As near as the stars allow', [211, 0, 325, 20]),
    place('The Glass Deeps', 'Where the fallen light pools', [16, 46, 325, 65]),
    place('The Zenith Dome', 'The sky has stood still here', [334, 0, 379, 65]),

    // ── The Skyquay ──
    { kind: 'door', ...at(3, 38), sprite: 'prop.door', verb: 'Return to Meridian Reach', to: { area: 'meridian', spawn: 'return' } },
    shrine(8, 38, 'quay', 'Skyquay shrine'),
    sign(12, 38, 'The wardens’ notice', [
      'They stopped the sky above the golden kingdom, so that its last day would never end.',
      'Light the three lenses and the dome will open. One lies above the court, one beyond it, one beneath.',
      'Crowned foes are stronger and carry three times the souls. They change their watch each time you come.',
    ]),
    sign(26, 37, 'Scratched in the stone', ['Stand in a star well and it will lift you. Hold {jump} to rise faster.']),

    // ── The Falling Field ──
    foe('sentry', 34, 36),
    foe('cometling', 45, 34),
    foe('starfall', 56, 37),
    foe('acolyte', 70, 37),
    foe('starfall', 116, 37),
    foe('sentry', 130, 37),
    foe('sentry-elite', 60, 36, 'elite'),
    chest(124, 36, 'star-hill', { verb: 'Search', name: 'A warden’s satchel', lines: ['A child’s drawing of a moving sky. On the back: “Was it like this?”'] }),

    // ── The Orrery Court ──
    sign(138, 38, 'The way down', ['The Glass Deeps. Step off the bridge; the well beside it brings you back.']),
    { kind: 'tablet', ...at(160, 38), id: 'star-chart', sprite: 'star.chart', verb: 'Study', name: 'The star chart' },
    shrine(165, 38, 'court', 'Court shrine'),
    { kind: 'tablet', ...at(173, 38), id: 'star-dome', sprite: 'star.dome', verb: 'Ascend', name: 'The Zenith door' },
    sign(181, 38, 'The way up', ['The Drifting Isles. Their lens is at the western end.']),
    sign(205, 38, 'The way on', ['The Silent Archive. Read quietly. Climb to the last floor.']),
    foe('wanderstar', 196, 38, 'wander'),

    // ── The Drifting Isles ──
    foe('cometling', 164, 21),
    foe('acolyte', 148, 18),
    foe('cometling', 132, 21),
    foe('lensbearer', 130, 21),
    shrine(114, 17, 'isles', 'Shrine of the Long Drop'),
    foe('sentry', 88, 22),
    foe('cometling', 78, 20),
    foe('prismknight', 67, 16),
    foe('lensbearer', 70, 16, 'isle'),
    foe('cometling', 66, 16, 'isle'),
    foe('acolyte', 45, 21),
    foe('sentry', 43, 21),
    foe('acolyte-elite', 47, 21, 'elite'),
    foe('wanderstar', 86, 22, 'wander'),
    foe('prismknight-elite', 23, 15),
    { kind: 'tablet', ...at(18, 15), id: 'star-lens-0', sprite: 'star.lens', verb: 'Light the lens', name: 'Lens of Dawn' },
    { kind: 'tablet', ...at(15, 15), id: 'star-gate-0', sprite: 'star.gate', verb: 'Step through', name: 'To the court' },
    chest(156, 12, 'star-high', { name: 'Forgotten Keepsake', lines: ['A brass swallow. It still points at where the sun ought to be.'] }),

    // ── The roof ──
    foe('lensbearer', 220, 19),
    foe('acolyte', 238, 19),
    foe('sentry', 256, 19),
    foe('cometling', 249, 13),
    foe('cometling', 267, 10),
    foe('lensbearer-elite', 262, 19, 'elite'),
    foe('wanderstar', 282, 19, 'wander'),
    chest(268, 10, 'star-crow', { relic: true, verb: 'Recover relic', name: 'The highest island' }),

    // ── The Silent Archive ──
    foe('sentry', 222, 38),
    foe('lensbearer', 246, 38),
    foe('umbral', 258, 38),
    foe('prismknight', 272, 38),
    foe('acolyte', 283, 38),
    foe('umbral', 306, 38),
    sign(285, 38, 'A cataloguer’s note', ['Four shelves are listed on this floor and three are standing. Mind your step by the fourth.']),
    chest(292, 43, 'star-cellar', { name: 'The unlisted shelf', lines: ['The warden’s diary: “She asked us to stop it for one day. Nobody asked her to start it again.”'] }),
    shrine(305, 32, 'archive', 'Reading-room shrine'),
    foe('lensbearer', 284, 32),
    foe('prismknight', 262, 32),
    foe('acolyte', 250, 32),
    foe('umbral', 238, 32),
    foe('sentry-elite', 246, 32, 'elite'),
    foe('wanderstar', 234, 32, 'wander'),
    foe('sentry', 232, 26),
    foe('acolyte', 246, 26),
    foe('lensbearer', 270, 26),
    foe('prismknight', 276, 26),
    foe('umbral', 290, 26),
    foe('acolyte-elite', 304, 26),
    { kind: 'tablet', ...at(315, 26), id: 'star-lens-1', sprite: 'star.lens', verb: 'Light the lens', name: 'Lens of Noon' },
    { kind: 'tablet', ...at(319, 26), id: 'star-gate-1', sprite: 'star.gate', verb: 'Step through', name: 'To the court' },

    // ── The Glass Deeps ──
    shrine(157, 60, 'deeps', 'Shrine of the Pooled Light'),
    foe('umbral', 130, 60),
    foe('cometling', 122, 59),
    foe('lensbearer', 116, 59),
    foe('umbral', 99, 61),
    foe('sentry', 85, 60),
    foe('prismknight', 75, 58),
    foe('umbral-elite', 66, 60, 'elite'),
    foe('cometling', 60, 60),
    foe('acolyte', 48, 61),
    foe('umbral', 41, 61),
    foe('wanderstar', 106, 61, 'wander'),
    foe('umbral-elite', 31, 59),
    { kind: 'tablet', ...at(22, 60), id: 'star-lens-2', sprite: 'star.lens', verb: 'Light the lens', name: 'Lens of Dusk' },
    { kind: 'tablet', ...at(18, 60), id: 'star-gate-2', sprite: 'star.gate', verb: 'Step through', name: 'To the court' },
    chest(105, 54, 'star-cell', { name: 'A sealed cell', lines: ['Scratched inside the door: “The day is beautiful. Please let it be over.”'] }),
    foe('cometling', 171, 61),
    foe('umbral', 182, 61),
    foe('lensbearer', 194, 59),
    foe('sentry', 201, 60),
    foe('prismknight', 220, 58),
    foe('acolyte', 232, 60),
    foe('cometling', 240, 60),
    foe('prismknight-elite', 244, 60, 'elite'),
    foe('umbral', 292, 61),
    foe('prismknight', 302, 59),
    foe('acolyte', 308, 59),
    foe('wanderstar', 316, 60, 'wander'),
    chest(321, 60, 'star-deep', { name: 'The bottom of the sky', lines: ['A lens ground by hand, too late and too small. The note says: “For Sorenna, so she can rest her eyes.”'] }),
    { kind: 'tablet', ...at(324, 60), id: 'star-gate-3', sprite: 'star.gate', verb: 'Step through', name: 'To the court' },

    // ── The trials ──
    ...TRIALS.map((t): EntityDef => ({ kind: 'tablet', ...at(t.altar, t.floor), id: `star-trial-${t.id}`, sprite: 'star.trial', verb: 'Begin', name: t.name })),

    // ── The Zenith Dome ──
    { kind: 'tablet', ...at(336, 38), id: 'star-gate-4', sprite: 'star.gate', verb: 'Step through', name: 'To the court' },
    shrine(340, 38, 'zenith', 'Last shrine'),
    sign(343, 38, 'The last entry', [
      'Sorenna keeps the hour. She has not slept since the day she stopped it.',
      'Her stars fall in a row: stand between them. Dash through the noon light.',
      'When the sky goes dark, run from her. If it rings twice, run back.',
      'She falls hard. Strike while she is down.',
    ]),
    foe('sorenna', DOME.boss, DOME.floor),
  ];
}

export function stjernheim(): AreaDef {
  return {
    id: 'stjernheim',
    name: 'Stjernheim',
    subtitle: 'The kingdom that stopped the sky',
    cols: COLS,
    rows: ROWS,
    theme: 'cave',
    outdoor: false,
    dark: 0.1,
    tiles: carve().map((row) => row.join('')),
    entities: entities(),
    spawns: { entry: px(5), quay: px(8), court: px(165), isles: px(114), archive: px(305), deeps: px(157), zenith: px(340), memory: px(369) },
    // Which floor each spawn looks for, from the row above it.
    spawnRows: { entry: 34, quay: 34, court: 34, isles: 14, archive: 29, deeps: 55, zenith: 34, memory: 34 },
    groups: { elite: 3, wander: 1, isle: 1 },
    arena: { trigger: px(DOME.gates[0] + 3), gates: DOME.gates, rows: [0, FLOOR - 1] },
  };
}
