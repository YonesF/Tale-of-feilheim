/**
 * The atlas of the world map (T-091, D-068): one source for both the painted parchment (paint.ts) and the
 * screen over it (screen.ts), so a marker always sits on the place the art shows.
 *
 * Coordinates are in map pixels: MAP_W × MAP_H, x east, y south. Each area of the game is laid along a route
 * of anchors (column → point), so a place or the wanderer is put on the map from the column it stands at.
 * Pure data and functions: no DOM, so the tests can read all of it.
 */
import { LANDS, WAY, WAYSTONES, waySpawn, type Land } from '../data/waystones.ts';
import { TOWN } from '../../content/town.ts';

export const MAP_W = 640;
export const MAP_H = 400;

export type Pt = readonly [number, number];

// ── The land ────────────────────────────────────────────────────────────

/** The land, clockwise; everything outside it is sea. The two insets sit on the sea in the west. */
export const LAND: readonly Pt[] = [
  [160, 6], [634, 6], [634, 394], [420, 394], [396, 378], [372, 388], [346, 376], [336, 394], [214, 394],
  [206, 372], [212, 350], [204, 320], [188, 300], [176, 288], [150, 282], [128, 268], [118, 246], [100, 232],
  [108, 212], [92, 196], [104, 178], [96, 160], [112, 140], [130, 128], [150, 118], [158, 100], [170, 84],
  [162, 62], [176, 42], [166, 22],
];

/** Open water inside the land: the Drowned Mere in Vesperfen. */
export const LAKES: readonly (readonly Pt[])[] = [
  [[282, 318], [300, 310], [320, 314], [330, 328], [322, 344], [300, 350], [282, 342], [276, 330]],
];

/** Rivers, from source to mouth (drawn wider toward the mouth). */
export const RIVERS: readonly (readonly Pt[])[] = [
  // The Emberwater: from the crags, past the town's east side, down into the Mere.
  [[300, 64], [296, 96], [290, 128], [280, 160], [272, 186], [268, 204], [270, 228], [278, 256], [288, 284], [298, 310]],
  // The Frostrill, out of Frostfell into the Ashwood.
  [[600, 96], [584, 126], [560, 150], [536, 176], [520, 206], [512, 240], [516, 280], [528, 320], [536, 360], [540, 394]],
];

export interface Road {
  path: readonly Pt[];
  /** A track drawn in dashes (the ferry runs under the ground; the old ways are faint). */
  dashed?: boolean;
}

export const ROADS: readonly Road[] = [
  // The kingdom's road: the Awakening Grounds, the town, the Forgotten Road, the Bonfire, the East Road.
  { path: [[168, 214], [182, 212], [196, 214], [214, 210], [230, 206], [250, 203], [270, 202], [300, 200], [330, 198], [360, 195], [384, 192], [402, 190]] },
  // The East Road through the Wildlands.
  { path: [[402, 190], [440, 186], [474, 180], [505, 172], [545, 158], [575, 140], [612, 124],
    [616, 164], [600, 206], [608, 236], [600, 260], [590, 286], [582, 304], [592, 328], [584, 346], [566, 356], [548, 366],
    [524, 374], [498, 376], [470, 372], [448, 360], [434, 342], [430, 322], [438, 302], [452, 286], [474, 280], [496, 288]], dashed: true },
  // The bell ferry's way, beneath the ground from the mausoleum to Vesperfen.
  { path: [[196, 216], [206, 240], [222, 266], [238, 288], [248, 300]], dashed: true },
];

export type MountainKind = 'crag' | 'snow' | 'hill';
/** Mountain country: peaks are scattered inside each shape, larger toward its middle. */
export const MOUNTAINS: readonly { kind: MountainKind; shape: readonly Pt[] }[] = [
  // The Northern Crags, with the Bell Spire on them.
  { kind: 'crag', shape: [[186, 18], [330, 14], [430, 26], [500, 34], [512, 70], [470, 92], [400, 96], [340, 104], [300, 112], [250, 118], [214, 104], [190, 70]] },
  // Frostfell's snowy heights.
  { kind: 'snow', shape: [[512, 24], [628, 14], [630, 170], [600, 150], [570, 128], [548, 100], [520, 76]] },
  // Low hills by the Awakening Grounds and south of the road.
  { kind: 'hill', shape: [[176, 228], [214, 226], [226, 246], [204, 262], [178, 252]] },
  { kind: 'hill', shape: [[340, 214], [392, 212], [404, 238], [366, 252], [338, 240]] },
  { kind: 'hill', shape: [[420, 200], [470, 196], [480, 226], [440, 236], [418, 222]] },
];

export type ForestKind = 'dead' | 'pine' | 'grove' | 'reed';
export const FORESTS: readonly { kind: ForestKind; shape: readonly Pt[] }[] = [
  // The Ashen Wood: burned, west past the illusory wall.
  { kind: 'dead', shape: [[118, 176], [164, 166], [176, 196], [168, 230], [140, 252], [120, 236], [112, 206]] },
  // The Ashwood: where the old trees died standing.
  { kind: 'dead', shape: [[478, 140], [540, 128], [552, 164], [536, 206], [496, 214], [474, 190]] },
  // Pines below Frostfell.
  { kind: 'pine', shape: [[548, 170], [600, 158], [626, 190], [610, 230], [566, 226], [546, 200]] },
  // Groves about the town and the Reach.
  { kind: 'grove', shape: [[214, 170], [244, 164], [252, 184], [226, 192], [210, 186]] },
  { kind: 'grove', shape: [[300, 150], [336, 140], [350, 166], [320, 178], [298, 170]] },
  { kind: 'grove', shape: [[416, 150], [450, 146], [458, 168], [428, 172]] },
  { kind: 'pine', shape: [[420, 270], [480, 258], [500, 300], [470, 340], [430, 332], [412, 300]] },
  { kind: 'grove', shape: [[560, 260], [620, 250], [628, 330], [580, 350], [556, 310]] },
  // Vesperfen's reed beds about the Mere.
  { kind: 'reed', shape: [[240, 292], [282, 290], [276, 312], [266, 340], [250, 352], [236, 330]] },
  { kind: 'reed', shape: [[330, 300], [366, 304], [372, 340], [350, 366], [334, 352], [338, 326]] },
];

/** Settlements and ruins drawn as clusters of buildings. */
export const BUILDINGS: readonly { kind: 'town' | 'mausoleum' | 'spire' | 'chapel' | 'ruin'; at: Pt; size: number }[] = [
  { kind: 'town', at: [246, 200], size: 26 },
  { kind: 'mausoleum', at: [196, 210], size: 8 },
  { kind: 'spire', at: [262, 58], size: 10 },
  { kind: 'chapel', at: [292, 318], size: 6 },
  { kind: 'ruin', at: [338, 340], size: 8 },
  { kind: 'ruin', at: [604, 116], size: 6 },
  // Stjernheim's towers, on the highest of the crags.
  { kind: 'spire', at: [404, 52], size: 10 },
  { kind: 'spire', at: [446, 44], size: 12 },
  { kind: 'chapel', at: [482, 50], size: 7 },
];

/** The two insets painted on the sea: the land beneath Feilheim, and Aurelheim as it is remembered. */
export const INSETS = {
  aurelheim: { x: 8, y: 10, w: 144, h: 88, title: 'Aurelheim', subtitle: 'A memory' },
  beneath: { x: 8, y: 298, w: 192, h: 94, title: 'Beneath Feilheim', subtitle: 'The Hollow Crypt · the Undercroft' },
} as const;

// ── The areas along their routes ────────────────────────────────────────

/** Anchors [column, x, y], columns rising. Between anchors the place is interpolated. */
type Route = readonly (readonly [number, number, number])[];

export const ROUTES: Readonly<Record<string, Route>> = {
  kingdom: [
    [0, 168, 214], [12, 182, 212], [22, 196, 214], [48, 226, 206], [56, 232, 205], [66, 240, 204], [76, 248, 203],
    [88, 256, 203], [101, 270, 202], [185, 384, 192], [199, 402, 190],
  ],
  // The streets span the short walk at each threshold.
  hartgate: [[0,195,214],[53,199,218]],
  lastbell: [[0,240,298],[53,248,300]],
  meridian: [[0,379,56],[53,386,57]],
  vigil: [[0,498,57],[53,504,54]],
  // The rooms stand in the town: their whole width is their door.
  hall: [[0, 234, 202], [99, 234, 202]],
  library: [[0, 242, 201], [99, 242, 201]],
  guild: [[0, 250, 200], [99, 250, 200]],
  wilds: [[0, 404, 190], [200, 440, 186], [400, 474, 180], [620, 505, 172], [820, 545, 158], [1050, 575, 140], [1279, 612, 124],
    // The long road (T-099): south down the east side, through five more lands to the Hollow Crown.
    [1600, 616, 164], [2040, 600, 206], [2400, 608, 236], [2800, 600, 260], [3200, 590, 286], [3560, 582, 304],
    [3900, 592, 328], [4320, 584, 346], [4700, 566, 356], [5119, 548, 366],
    // The Far Road (T-138): past the Crown it turns inland, and in on itself, until it stops.
    [5440, 524, 374], [5760, 498, 376], [6080, 470, 372], [6400, 448, 360], [6720, 434, 342], [7040, 430, 322], [7360, 438, 302], [7680, 452, 286],
    [8000, 474, 280], [8319, 496, 288]],
  vesper: [[0, 248, 300], [20, 260, 306], [39, 276, 306], [60, 296, 302], [87, 342, 312], [100, 354, 330], [119, 344, 354]],
  // In the insets.
  crypt: [
    [0, 22, 336], [18, 30, 336], [46, 44, 338], [74, 58, 340], [103, 74, 342],
    [143, 96, 340], [183, 118, 342], [223, 140, 342], [238, 150, 342], [271, 170, 340], [287, 182, 336],
  ],
  aurelheim: [[0, 20, 78], [55, 42, 74], [115, 66, 66], [182, 92, 58], [242, 116, 48], [299, 138, 40]],
};

/** The Undercroft is deep as well as wide: its rows run down the inset too. */
export const UNDERCROFT = { cols: 512, rows: 192, x: 16, y: 356, w: 178, h: 32 } as const;

/** Stjernheim is built on many levels over the crags: its rows run down the map as its columns run across. */
export const STJERNHEIM = { cols: 380, rows: 66, x: 384, y: 24, w: 118, h: 58 } as const;

/** Where `col` (and, in the Undercroft and Stjernheim, `row`) of `area` lies on the map; null for an area the map does not know. */
export function placeOf(area: string, col: number, row = 0): Pt | null {
  if (area === 'well' || area === 'stjernheim') {
    const u = area === 'well' ? UNDERCROFT : STJERNHEIM;
    const cx = Math.min(Math.max(col / (u.cols - 1), 0), 1);
    const cy = Math.min(Math.max(row / (u.rows - 1), 0), 1);
    return [u.x + cx * u.w, u.y + cy * u.h];
  }
  const r = ROUTES[area];
  if (!r) return null;
  if (col <= r[0]![0]) return [r[0]![1], r[0]![2]];
  for (let i = 1; i < r.length; i++) {
    const [c1, x1, y1] = r[i]!;
    if (col <= c1) {
      const [c0, x0, y0] = r[i - 1]!;
      const t = (col - c0) / (c1 - c0 || 1);
      return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
    }
  }
  const last = r[r.length - 1]!;
  return [last[1], last[2]];
}

// ── Regions, their names and what has been found ───────────────────────

export type Flags = Readonly<Record<string, boolean>>;

/** The map's own flags in the save (`progress.flags`, which keeps any boolean): `map.<region>`. */
export const flagOf = (region: string) => `map.${region}`;

export interface Region {
  id: string;
  name: string;
  /** realm: the big names; region: a land within; sea: water. */
  scale: 'realm' | 'region' | 'sea';
  label: Pt;
  /** Letters tilted (degrees), as map makers follow the land. */
  tilt?: number;
  /** The haze over it until found: centre and radii. Absent for what is always known. */
  fog?: { at: Pt; rx: number; ry: number; clip?: { x: number; y: number; w: number; h: number } };
  /** A land inside another region's haze: found with it (its name stays hidden till then). */
  partOf?: string;
  /** Older saves: flags that prove the region was reached before the map kept its own. */
  provenBy?: readonly string[];
  /** Places the map shows by name but no road reaches yet. */
  rumour?: boolean;
}

export const REGIONS: readonly Region[] = [
  { id: 'feilheim', name: 'Feilheim', scale: 'realm', label: [240, 177] },
  { id: 'awakening', name: 'The Awakening Grounds', scale: 'region', label: [216, 238] },
  { id: 'road', name: 'The Forgotten Road', scale: 'region', label: [352, 218], tilt: -3 },
  { id: 'wilds', name: 'The Wildlands', scale: 'realm', label: [516, 238], fog: { at: [516, 176], rx: 124, ry: 92 } },
  { id: 'wilds.r', name: 'The Feilheim Reach', scale: 'region', label: [440, 204], fog: { at: [440, 186], rx: 40, ry: 30 } },
  { id: 'wilds.f', name: 'The Ashwood', scale: 'region', label: [510, 120], fog: { at: [510, 172], rx: 46, ry: 40 } },
  { id: 'wilds.s', name: 'Frostfell', scale: 'region', label: [584, 92], fog: { at: [586, 120], rx: 50, ry: 70 } },
  { id: 'wilds.m', name: 'The Barrow Moor', scale: 'region', label: [560, 190], fog: { at: [608, 182], rx: 30, ry: 32 } },
  { id: 'wilds.b', name: 'The Bonefields', scale: 'region', label: [556, 218], fog: { at: [604, 228], rx: 32, ry: 26 } },
  { id: 'wilds.c', name: 'The Cinder Wastes', scale: 'region', label: [548, 272], fog: { at: [598, 270], rx: 34, ry: 24 } },
  { id: 'wilds.t', name: 'The Thornwood', scale: 'region', label: [540, 318], fog: { at: [588, 314], rx: 36, ry: 22 } },
  { id: 'wilds.h', name: 'The Hollow Crown', scale: 'region', label: [590, 372], fog: { at: [566, 362], rx: 52, ry: 24 } },
  { id: 'wilds.d', name: 'The Sunken Shore', scale: 'region', label: [508, 358], fog: { at: [514, 374], rx: 32, ry: 20 } },
  { id: 'wilds.g', name: 'The Gallowmarch', scale: 'region', label: [440, 389], fog: { at: [466, 368], rx: 30, ry: 22 } },
  { id: 'wilds.n', name: 'The Glass Nave', scale: 'region', label: [396, 344], fog: { at: [430, 338], rx: 28, ry: 24 } },
  { id: 'wilds.a', name: 'The Pale Orchard', scale: 'region', label: [396, 306], fog: { at: [438, 302], rx: 28, ry: 24 } },
  { id: 'wilds.e', name: 'The Last Dark', scale: 'region', label: [478, 264], fog: { at: [480, 288], rx: 32, ry: 24 } },
  { id: 'crags', name: 'The Northern Crags', scale: 'region', label: [354, 101], tilt: 2 },
  { id: 'stjernheim', name: 'Stjernheim', scale: 'realm', label: [443, 18], fog: { at: [443, 54], rx: 70, ry: 40 }, provenBy: ['sorenna'] },
  { id: 'spire', name: 'The Bell Spire', scale: 'region', label: [254, 82], rumour: true },
  { id: 'ashen', name: 'The Ashen Wood', scale: 'region', label: [142, 214], tilt: -80, rumour: true },
  { id: 'vesper', name: 'Vesperfen', scale: 'realm', label: [300, 284], fog: { at: [300, 326], rx: 70, ry: 46 }, provenBy: ['maera'] },
  { id: 'mere', name: 'The Drowned Mere', scale: 'region', label: [304, 360], partOf: 'vesper' },
  { id: 'sea', name: 'The Grey Sea', scale: 'sea', label: [52, 196], tilt: -84 },
  { id: 'crypt', name: 'The Hollow Crypt', scale: 'region', label: [80, 326], fog: { at: [80, 338], rx: 66, ry: 12 }, provenBy: ['guardian', 'ossuary'] },
  { id: 'well', name: 'The Undercroft', scale: 'region', label: [160, 352], fog: { at: [104, 372], rx: 92, ry: 18 } },
  { id: 'aurelheim', name: 'Aurelheim', scale: 'region', label: [80, 90], fog: { at: [80, 54], rx: 120, ry: 72, clip: { x: 11, y: 13, w: 138, h: 82 } }, provenBy: ['aurelheimEntered'] },
];

/** Whether a region has been found: always for one with no haze, else by its flag or an older one. */
export function found(flags: Flags, region: string): boolean {
  const r = REGIONS.find((x) => x.id === region);
  if (r?.partOf) return found(flags, r.partOf);
  if (!r || !r.fog) return true;
  if (flags[flagOf(region)]) return true;
  return Boolean(r.provenBy?.some((f) => flags[f]));
}

/** The region the wanderer stands in, for the haze to lift. */
export function regionAt(area: string, col: number): string | null {
  if (area === 'wilds') {
    for (const [from, id] of [[7680, 'e'], [7040, 'a'], [6400, 'n'], [5760, 'g'], [5120, 'd'], [4320, 'h'], [3560, 't'], [2800, 'c'], [2040, 'b'], [1280, 'm'], [820, 's'], [400, 'f']] as const) if (col >= from) return `wilds.${id}`;
    return 'wilds.r';
  }
  if (area === 'crypt' || area === 'well' || area === 'vesper' || area === 'stjernheim' || area === 'aurelheim') return area;
  return null;
}

/**
 * Notes that the wanderer has reached `area` at `col`: sets the region's flag (and the Wildlands' own) in
 * `flags`. Returns true when something new was found, so the caller can save.
 */
export function noteDiscovery(flags: Record<string, boolean>, area: string, col: number): boolean {
  const region = regionAt(area, col);
  if (!region) return false;
  let changed = false;
  for (const id of region.startsWith('wilds.') ? ['wilds', region] : [region]) {
    if (!flags[flagOf(id)]) {
      flags[flagOf(id)] = true;
      changed = true;
    }
  }
  return changed;
}

// ── The markers ─────────────────────────────────────────────────────────

export type MarkerKind = 'town' | 'service' | 'shrine' | 'waystone' | 'boss' | 'dungeon' | 'portal' | 'landmark' | 'home';

export const KIND_NAMES: Readonly<Record<MarkerKind, string>> = {
  home: 'Where you wake',
  town: 'Town',
  service: 'Service',
  shrine: 'Rest point',
  waystone: 'Waystone',
  boss: 'Boss',
  dungeon: 'Way down',
  portal: 'Portal',
  landmark: 'Landmark',
};

export interface Marker {
  id: string;
  name: string;
  kind: MarkerKind;
  /** The region it belongs to: it shows once the region is found. */
  region: string;
  /** Where it stands: the area and column (a spawn's column when it has one), and a row in the Undercroft and Stjernheim. */
  area: string;
  col: number;
  row?: number;
  /** The spawn of `area` it stands at: the screen checks the column against the game's own areas. */
  spawn?: string;
  /** One line about it. */
  about: string;
  /** Fast travel: `area:spawn`, as the old map's buttons. */
  travel?: string;
  /** Flags that must all be set for it to show (a portal opened by a boss). */
  needs?: readonly string[];
  /** A boss's flag once it is beaten. */
  beatenBy?: string;
}

/** Where each land's waystone stands (T-144), by column: the test holds them to the painted road. */
const WAY_COLS: Readonly<Record<Land, number>> = { r: 24, f: 408, s: 827, m: 1288, b: 2049, c: 2811, t: 3568, h: 4327, d: 5127, g: 5767, n: 6407, a: 7048, e: 7687 };

export const MARKERS: readonly Marker[] = [
  // The waystones show, and can be travelled to, once they are awake.
  ...LANDS.map((b): Marker => ({
    id: waySpawn(b), name: WAYSTONES[b].name, kind: 'waystone', region: `wilds.${b}`, area: 'wilds', col: WAY_COLS[b] - 2, spawn: waySpawn(b),
    about: WAYSTONES[b].about, travel: `wilds:${waySpawn(b)}`, needs: [WAY + b],
  })),
  // Feilheim and the kingdom's road.
  { id: 'start', name: 'Awakening Grounds', kind: 'home', region: 'awakening', area: 'kingdom', col: 11, spawn: 'start', about: 'Where the wanderer woke. A crow watches the wall to the west.', travel: 'kingdom:start' },
  { id: 'crypt-door', name: 'The Mausoleum', kind: 'dungeon', region: 'awakening', area: 'kingdom', col: 21, spawn: 'crypt', about: 'Through Hartgate to the Hollow Crypt. The lodge, smith, market and archive line the road.', travel: 'kingdom:crypt' },
  { id: 'town', name: 'Feilheim', kind: 'town', region: 'feilheim', area: 'kingdom', col: 62, about: 'The town of memories: the Hall, the Library, the Guild and the smithy.', travel: 'kingdom:hall' },
  { id: 'well', name: 'The Old Well', kind: 'dungeon', region: 'feilheim', area: 'kingdom', col: 50, spawn: 'well', about: 'A rope down into the Undercroft, where the ground can be dug.' },
  { id: 'hall', name: 'Hall of Memories', kind: 'landmark', region: 'feilheim', area: 'hall', col: 3, about: TOWN.places.hall, travel: 'hall:entry' },
  { id: 'library', name: 'Ancient Library', kind: 'landmark', region: 'feilheim', area: 'library', col: 3, about: TOWN.places.library, travel: 'library:entry' },
  { id: 'guild', name: 'Guild Hall', kind: 'landmark', region: 'feilheim', area: 'guild', col: 3, about: TOWN.places.guild, travel: 'guild:entry' },
  { id: 'smith', name: 'Blacksmith', kind: 'service', region: 'feilheim', area: 'kingdom', col: 85, spawn: 'smith', about: 'Tools and their making.', travel: 'kingdom:smith' },
  { id: 'cloakwright', name: 'The Cloakwright', kind: 'service', region: 'feilheim', area: 'kingdom', col: 94, spawn: 'cloakwright', about: 'Capes, for souls.', travel: 'kingdom:cloakwright' },
  { id: 'road', name: 'The Forgotten Road', kind: 'landmark', region: 'road', area: 'kingdom', col: 103, spawn: 'road', about: TOWN.places.road, travel: 'kingdom:road' },
  { id: 'colosseum', name: 'The Colosseum', kind: 'dungeon', region: 'road', area: 'kingdom', col: 109, spawn: 'arena', about: 'Twenty-five bouts before a house full of bones, each worse than the last.', travel: 'kingdom:arena' },
  { id: 'bonfire', name: 'The Bonfire', kind: 'shrine', region: 'road', area: 'kingdom', col: 181, spawn: 'bonfire', about: TOWN.places.bonfire, travel: 'kingdom:bonfire' },
  { id: 'east', name: 'The East Road', kind: 'landmark', region: 'road', area: 'kingdom', col: 101, spawn: 'east', about: 'The gate beside the Cloakwright, out into the Wildlands.', travel: 'kingdom:east' },
  // The Wildlands.
  { id: 'reach', name: 'The Feilheim Reach', kind: 'landmark', region: 'wilds.r', area: 'wilds', col: 120, about: 'Open ground east of the town, good for forage.' },
  { id: 'ashwood', name: 'The Ashwood', kind: 'landmark', region: 'wilds.f', area: 'wilds', col: 600, about: 'Where the old trees died standing.' },
  { id: 'frostfell', name: 'Frostfell', kind: 'landmark', region: 'wilds.s', area: 'wilds', col: 1040, about: 'Snow on the high ground, and the oldest stone.' },
  // The long road (T-099): rare bosses roam its lands, so none is marked.
  { id: 'moor', name: 'The Barrow Moor', kind: 'landmark', region: 'wilds.m', area: 'wilds', col: 1640, about: 'Mist over the barrows. Wights walk here, and some nights a crowned one.' },
  { id: 'bonefields', name: 'The Bonefields', kind: 'landmark', region: 'wilds.b', area: 'wilds', col: 2420, about: 'The bones of giants. Not all of them lie still.' },
  { id: 'cinder', name: 'The Cinder Wastes', kind: 'landmark', region: 'wilds.c', area: 'wilds', col: 3180, about: 'Ash and embers under a burning mountain. Something swims in the ash.' },
  { id: 'thornwood', name: 'The Thornwood', kind: 'landmark', region: 'wilds.t', area: 'wilds', col: 3940, about: 'A forest of briars that bite back.' },
  { id: 'hollowcrown', name: 'The Hollow Crown', kind: 'landmark', region: 'wilds.h', area: 'wilds', col: 4900, about: 'A fallen city where the maps end. The road does not.' },
  // The Far Road (T-138). Each horror is always home: its place is marked once its land is found.
  { id: 'bride', name: 'The Drowned Bride', kind: 'boss', region: 'wilds.d', area: 'wilds', col: 5516, about: 'She was married to the water. It has been generous with guests.' },
  { id: 'gallowsking', name: 'The Gallows King', kind: 'boss', region: 'wilds.g', area: 'wilds', col: 6156, about: 'Hanged from his own scaffold, and still carrying it.' },
  { id: 'glasschoir', name: 'The Choir of Glass', kind: 'boss', region: 'wilds.n', area: 'wilds', col: 6796, about: 'One congregation, one robe, one mouth.' },
  { id: 'marrowqueen', name: 'The Marrow Queen', kind: 'boss', region: 'wilds.a', area: 'wilds', col: 7436, about: 'The blossom grows out of her. She feeds it.' },
  { id: 'devouredgod', name: 'The Devoured God', kind: 'boss', region: 'wilds.e', area: 'wilds', col: 8204, about: 'It ate the sun. The sun is still burning.' },
  { id: 'shorefire', name: 'The Wreckers’ Fire', kind: 'shrine', region: 'wilds.d', area: 'wilds', col: 5478, spawn: 'shorefire', about: 'Driftwood and lamp oil, a short walk from the water she keeps.', travel: 'wilds:shorefire', needs: ['far.rest.shorefire'] },
  { id: 'orchardfire', name: 'The Gardener’s Fire', kind: 'shrine', region: 'wilds.a', area: 'wilds', col: 7398, spawn: 'orchardfire', about: 'Dead branches only. He was careful about that.', travel: 'wilds:orchardfire', needs: ['far.rest.orchardfire'] },
  // The road's other two fires and the mouths of its delves (T-142). What has no mouth is not on any map.
  { id: 'moorfire', name: 'The Pilgrim’s Ember', kind: 'shrine', region: 'wilds.m', area: 'wilds', col: 1331, spawn: 'moorfire', about: 'The first fire on the road, and a long way from the second.', travel: 'wilds:moorfire', needs: ['far.rest.moorfire'] },
  { id: 'thornfire', name: 'The Woodcutter’s Fire', kind: 'shrine', region: 'wilds.t', area: 'wilds', col: 3609, spawn: 'thornfire', about: 'The axe is still in the stump. So is the hand.', travel: 'wilds:thornfire', needs: ['far.rest.thornfire'] },
  { id: 'delve-cellar', name: 'The Root Cellar', kind: 'dungeon', region: 'wilds.f', area: 'wilds', col: 529, spawn: 'mouth.cellar', about: 'A stair under the dead trees. It comes up in the snow.' },
  { id: 'delve-barrow', name: 'The Barrow of Nine Kings', kind: 'dungeon', region: 'wilds.m', area: 'wilds', col: 1550, spawn: 'mouth.barrow', about: 'Nine names over the door. One has been scratched out from inside.' },
  { id: 'delve-foundry', name: 'The Slag Foundry', kind: 'dungeon', region: 'wilds.c', area: 'wilds', col: 3070, spawn: 'mouth.foundry', about: 'Heat comes up the stair. So does the sound of work.' },
  { id: 'delve-undercrown', name: 'The Undercrown', kind: 'dungeon', region: 'wilds.h', area: 'wilds', col: 4602, spawn: 'mouth.undercrown', about: 'A street leads down, with lamps still lit along it.' },
  { id: 'delve-oubliette', name: 'The Hangman’s Oubliette', kind: 'dungeon', region: 'wilds.g', area: 'wilds', col: 5957, spawn: 'mouth.oubliette', about: 'A hatch under the gallows. The bolt is on this side.' },
  { id: 'delve-rootvault', name: 'The Root Vault', kind: 'dungeon', region: 'wilds.a', area: 'wilds', col: 7227, spawn: 'mouth.rootvault', about: 'The roots go down here. Something at the bottom is feeding them.' },
  // Beneath Feilheim: the Hollow Crypt.
  { id: 'crypt-shrine1', name: 'Shrine of the First Flame', kind: 'shrine', region: 'crypt', area: 'crypt', col: 12, spawn: 'shrine1', about: 'The crypt’s first rest.' },
  { id: 'crypt-cloister', name: 'The Broken Cloister', kind: 'landmark', region: 'crypt', area: 'crypt', col: 76, spawn: 'cloister', about: 'Moonlight through a fallen vault, past the Trial of Steps.' },
  { id: 'crypt-vigil', name: 'Shrine of the Dying Vigil', kind: 'shrine', region: 'crypt', area: 'crypt', col: 186, spawn: 'vigil', about: 'A rest past the Charnel Pit, before the Hall of the Oathbound.' },
  { id: 'crypt-shrine2', name: 'The Last Sanctuary', kind: 'landmark', region: 'crypt', area: 'crypt', col: 231, spawn: 'shrine2', about: 'The hall before the gate. Its flame is cold.' },
  { id: 'guardian', name: 'The Forgotten Guardian', kind: 'boss', region: 'crypt', area: 'crypt', col: 255, about: 'The crypt’s keeper. Beating it opens the bell ferry.', beatenBy: 'guardian' },
  { id: 'ferry', name: 'The Bell Ferry', kind: 'portal', region: 'crypt', area: 'crypt', col: 263, spawn: 'portal', about: 'Lastbell Wharf and its lodges stand before Vesperfen.', travel: 'crypt:portal', needs: ['guardian'] },
  // Beneath Feilheim: the Undercroft.
  { id: 'mine', name: 'Shrine of the Old Mine', kind: 'shrine', region: 'well', area: 'well', col: 125, row: 61, spawn: 'mine', about: 'A rest deep in the old workings.' },
  { id: 'order', name: 'The Ember Order’s Chamber', kind: 'landmark', region: 'well', area: 'well', col: 307, row: 124, about: 'Where the Order kept its last watch.' },
  // Vesperfen.
  { id: 'vesper-entry', name: 'The Quay', kind: 'portal', region: 'vesper', area: 'vesper', col: 4, spawn: 'entry', about: 'Where the bell ferry comes in.', needs: ['guardian'] },
  { id: 'reed', name: 'Reed Chapel', kind: 'landmark', region: 'vesper', area: 'vesper', col: 39, spawn: 'reed', about: 'A chapel among the reeds. Nobody keeps its flame.', needs: ['guardian'] },
  { id: 'choir', name: 'The Last Ferry', kind: 'shrine', region: 'vesper', area: 'vesper', col: 87, spawn: 'choir', about: 'Rest before the crossing.', needs: ['guardian'] },
  { id: 'maera', name: 'Maera', kind: 'boss', region: 'vesper', area: 'vesper', col: 100, about: 'The bells answer her. Beating her opens the way up to Stjernheim.', needs: ['guardian'], beatenBy: 'maera' },
  { id: 'memory', name: 'The Way Up', kind: 'portal', region: 'vesper', area: 'vesper', col: 111, spawn: 'memory', about: 'A column of light up to Meridian Reach and Stjernheim.', travel: 'vesper:memory', needs: ['guardian', 'maera'] },
  // Stjernheim. A rest can be travelled to once it has been kindled.
  { id: 'star-quay', name: 'The Skyquay', kind: 'landmark', region: 'stjernheim', area: 'stjernheim', col: 8, row: 38, spawn: 'quay', about: 'Where the light sets you down, on a quay for ships that flew.', needs: ['maera'] },
  { id: 'star-court', name: 'The Orrery Court', kind: 'shrine', region: 'stjernheim', area: 'stjernheim', col: 165, row: 38, spawn: 'court', about: 'The great orrery, the star chart and the sealed door. Three wings leave it.', travel: 'stjernheim:court', needs: ['maera', 'stjern.rest.court'] },
  { id: 'star-isles', name: 'The Long Drop', kind: 'landmark', region: 'stjernheim', area: 'stjernheim', col: 114, row: 17, spawn: 'isles', about: 'High in the Drifting Isles, on the long way west to the Lens of Dawn.', needs: ['maera'] },
  { id: 'star-archive', name: 'The Reading Room', kind: 'landmark', region: 'stjernheim', area: 'stjernheim', col: 305, row: 32, spawn: 'archive', about: 'Deep in the Silent Archive, under the Lens of Noon.', needs: ['maera'] },
  { id: 'star-deeps', name: 'The Pooled Light', kind: 'landmark', region: 'stjernheim', area: 'stjernheim', col: 157, row: 60, spawn: 'deeps', about: 'In the Glass Deeps. The Lens of Dusk lies west of it.', needs: ['maera'] },
  { id: 'star-zenith', name: 'The Zenith Shrine', kind: 'shrine', region: 'stjernheim', area: 'stjernheim', col: 340, row: 38, spawn: 'zenith', about: 'The last rest before the dome.', travel: 'stjernheim:zenith', needs: ['maera', 'stjern.rest.zenith'] },
  { id: 'sorenna', name: 'Sorenna', kind: 'boss', region: 'stjernheim', area: 'stjernheim', col: 355, row: 38, about: 'She stopped the sky to keep one golden day. Three lenses open her door.', needs: ['maera'], beatenBy: 'sorenna' },
  { id: 'star-memory', name: 'The Memory Portal', kind: 'portal', region: 'stjernheim', area: 'stjernheim', col: 369, row: 38, spawn: 'memory', about: 'The Gilded Vigil stands before the memory of Aurelheim.', travel: 'stjernheim:memory', needs: ['guardian', 'maera', 'sorenna'] },
  // Aurelheim, a memory.
  { id: 'au-crossing', name: 'The Sunlit Crossing', kind: 'shrine', region: 'aurelheim', area: 'aurelheim', col: 8, spawn: 'au-crossing', about: 'A meadow and a bridge, and the first knight.' },
  { id: 'au-town', name: 'The Silent Kingdom', kind: 'landmark', region: 'aurelheim', area: 'aurelheim', col: 179, spawn: 'au-town', about: 'A shuttered town under decrees.' },
  { id: 'au-approach', name: 'The Crown’s Approach', kind: 'landmark', region: 'aurelheim', area: 'aurelheim', col: 237, spawn: 'au-approach', about: 'The threshold before the court.' },
  { id: 'aldric', name: 'King Aldric', kind: 'boss', region: 'aurelheim', area: 'aurelheim', col: 270, about: 'The king of the Sunlit Court. The memory ends with him.', beatenBy: 'aurelheimCompleted' },
];

/** A marker shows once its region is found and its needs are met, and only for an area the game has. */
export function visibleMarkers(flags: Flags, areas: ReadonlySet<string>): Marker[] {
  return MARKERS.filter((m) => areas.has(m.area) && found(flags, m.region) && (m.needs ?? []).every((f) => flags[f]));
}

/**
 * The next step of the story, highlighted on the map: the first boss not yet beaten, or (while it is still
 * hidden) the way to it. A game without Vesperfen (`areas` lacks it) goes from the Guardian straight to the memory.
 */
export function objective(flags: Flags, areas?: ReadonlySet<string>): { marker: string; way: string; text: string } | null {
  if (!flags.guardian) return { marker: 'guardian', way: 'crypt-door', text: 'Optional: face the Forgotten Guardian beneath the mausoleum. It opens the bell ferry.' };
  if (!flags.maera && (!areas || areas.has('vesper'))) return { marker: 'maera', way: 'ferry', text: 'Take the bell ferry to Vesperfen and face Maera.' };
  if (!flags.sorenna && (!areas || areas.has('stjernheim'))) return { marker: 'sorenna', way: 'memory', text: 'Rise to Stjernheim, light its three lenses and face Sorenna.' };
  if (!flags.aurelheimCompleted) return { marker: 'aldric', way: 'star-memory', text: 'Enter the golden memory and reach King Aldric.' };
  return null;
}
