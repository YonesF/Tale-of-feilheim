/**
 * What the ground and the walls of the Hearthwild are made of (T-176). A tile is one byte in the world's arrays, and its
 * number is written into saves: numbers are never reused or moved, only added.
 */
import { Cell } from '../../engine/physics.ts';
import { MATERIALS, MATERIAL_IDS, type MaterialId } from './materials.ts';

export type Look =
  /** Cut from a ground of the ground sheet; -1 takes the ground of the place it lies in. */
  | { readonly k: 'ground'; readonly g: string }
  /** Ore lying in the ground of its place. */
  | { readonly k: 'ore'; readonly v: number }
  /** Built: a pattern of the block sheet. */
  | { readonly k: 'block'; readonly b: string }
  | { readonly k: 'plank'; readonly b: string }
  | { readonly k: 'roof'; readonly b: string }
  | { readonly k: 'ladder'; readonly b: string }
  | { readonly k: 'line' }
  | { readonly k: 'water' }
  | { readonly k: 'farm' }
  | { readonly k: 'none' };

export interface Tile {
  readonly n: number;
  readonly id: string;
  readonly name: string;
  readonly cell: 0 | 1 | 2;
  /** Seconds to break with a tool of speed 1. */
  readonly hp: number;
  /** The tool power it takes (`Material.power`); 0 is a bare hand. 99 never breaks. */
  readonly need: number;
  /** What it gives, and how much. */
  readonly drop: string | null;
  readonly look: Look;
  /** Natural ground: the land may grow back over it, and it is never "built". */
  readonly wild: boolean;
  /** How much light is lost passing through, 0 to 15. */
  readonly dim: number;
  /** Light it gives off, 0 to 15, and how warm. */
  readonly glow: number;
  readonly sound: 'soil' | 'stone' | 'wood' | 'metal' | 'glass';
}

const list: (Tile | undefined)[] = [];
const byId = new Map<string, Tile>();
function add(n: number, id: string, name: string, cell: 0 | 1 | 2, hp: number, need: number, drop: string | null, look: Look, more: Partial<Tile> = {}): void {
  if (list[n] || byId.has(id)) throw new Error(`Tile ${n} ${id} is taken`);
  const t: Tile = Object.freeze({ n, id, name, cell, hp, need, drop, look: Object.freeze(look), wild: false, dim: cell === Cell.Solid ? 4 : 1, glow: 0, sound: 'stone', ...more });
  list[n] = t;
  byId.set(id, t);
}

add(0, 'air', 'Air', 0, 0, 99, null, { k: 'none' });
// Ground of the lands and the strata.
const GROUND: ReadonlyArray<readonly [number, string, string, number, number, string, Tile['sound']]> = [
  [1, 'mead', 'Meadow earth', 0.34, 0, 'soil', 'soil'],
  [2, 'rust', 'Heath earth', 0.34, 0, 'soil', 'soil'],
  [3, 'frost', 'Frozen ground', 0.6, 1, 'stone', 'stone'],
  [4, 'mire', 'Fen peat', 0.32, 0, 'soil', 'soil'],
  [5, 'ribs', 'Pale earth', 0.36, 0, 'soil', 'soil'],
  [6, 'glass', 'Glass sand', 0.4, 1, 'sand', 'glass'],
  [7, 'petal', 'Orchard earth', 0.34, 0, 'soil', 'soil'],
  [8, 'cinder', 'Cinder rock', 0.7, 1, 'stone', 'stone'],
  [9, 'rootway', 'Rooted loam', 0.42, 0, 'soil', 'soil'],
  [10, 'cistern', 'Drowned slate', 0.85, 1, 'stone', 'stone'],
  [11, 'lantern', 'Lantern rock', 1, 2, 'stone', 'stone'],
  [12, 'kiln', 'Kiln rock', 1.3, 4, 'basalt-raw', 'stone'],
  [13, 'quarter', 'Sunken masonry', 1.6, 5, 'stone', 'stone'],
  [14, 'quiet', 'Quiet stone', 2, 6, 'grave-ash', 'stone'],
  [15, 'edge', 'The end of remembering', 1, 99, '', 'stone'],
  [16, 'earth', 'Laid earth', 0.3, 0, 'soil', 'soil'],
  [17, 'rubble', 'Field rock', 0.6, 1, 'stone', 'stone'],
];
for (const [n, id, name, hp, need, drop, sound] of GROUND) add(n, id, name, 1, hp, need, drop || null, { k: 'ground', g: id }, { wild: true, sound });
add(18, 'farmland', 'Tilled earth', 1, 0.3, 0, 'soil', { k: 'farm' }, { sound: 'soil' });
add(19, 'water', 'Water', 0, 0, 99, null, { k: 'water' }, { dim: 2 });
add(20, 'sand', 'Sand', 1, 0.28, 0, 'sand', { k: 'ground', g: 'sand' }, { wild: true, sound: 'soil' });
add(21, 'clay', 'Clay', 1, 0.4, 0, 'clay', { k: 'ore', v: 14 }, { wild: true, sound: 'soil' });
/** Old masonry of the sealed rooms: it does not give until its door is opened, and is plain ruin after that. */
add(23, 'ruin', 'Old masonry', 1, 0.7, 1, 'stone', { k: 'block', b: 'ruin' }, { sound: 'stone' });
add(24, 'vault', 'Sealed masonry', 1, 1, 99, 'stone', { k: 'block', b: 'vault' }, { sound: 'stone' });
add(22, 'line', 'Brass line', 0, 0.1, 0, 'brass-line', { k: 'line' }, { dim: 0, sound: 'metal' });

/** Ore: number, id, name, power needed, seconds, what it gives, row of the vein sheet, glow. */
export const ORES: ReadonlyArray<readonly [number, string, string, number, number, string, number, number]> = [
  [32, 'ore-coal', 'Coal seam', 1, 0.7, 'coal', 0, 0],
  [33, 'ore-copper', 'Copper ore', 2, 0.9, 'copper-raw', 1, 0],
  [34, 'ore-iron', 'Iron ore', 3, 1.1, 'iron-raw', 2, 0],
  [35, 'ore-silver', 'Silver ore', 4, 1.3, 'silver-raw', 3, 2],
  [36, 'ore-ember', 'Ember ore', 5, 1.5, 'ember-raw', 4, 8],
  [37, 'ore-gilded', 'Gold ore', 5, 1.5, 'gilded-raw', 5, 3],
  [38, 'ore-crimson', 'Bloodglass', 6, 1.8, 'crimson-raw', 6, 6],
  [39, 'ore-obsidian', 'Nightglass', 7, 2.2, 'obsidian-raw', 7, 5],
  [40, 'ore-gatesteel', 'Gatesteel ore', 6, 2, 'gatesteel-raw', 8, 5],
  [41, 'ore-star', 'Star iron', 5, 1.6, 'star-raw', 9, 10],
  [42, 'ore-gem', 'Gem pocket', 3, 1.2, 'gem', 10, 4],
  [43, 'ore-bone', 'Buried bones', 0, 0.5, 'bone', 11, 0],
  [44, 'ore-salt', 'Salt vein', 1, 0.6, 'salt', 12, 0],
  [45, 'ore-brimstone', 'Brimstone', 2, 0.8, 'brimstone', 13, 2],
];
for (const [n, id, name, need, hp, drop, v, glow] of ORES) add(n, id, name, 1, hp, need, drop, { k: 'ore', v }, { wild: true, glow, sound: need > 1 ? 'metal' : 'stone' });
add(46, 'buried', 'Something buried', 1, 0.6, 0, 'keepsake', { k: 'ore', v: 15 }, { wild: true, glow: 4, sound: 'soil' });

const SOUND: Partial<Record<MaterialId, Tile['sound']>> = { timber: 'wood', copper: 'metal', iron: 'metal', silver: 'metal', gilded: 'metal', gatesteel: 'metal', crimson: 'glass', obsidian: 'glass', ember: 'metal' };
MATERIAL_IDS.forEach((id, i) => {
  const mat = MATERIALS[id];
  const sound = SOUND[id] ?? 'stone';
  const glow = id === 'ember' ? 6 : 0;
  add(64 + i, `${id}-block`, `${mat.name} block`, 1, 0.45, 0, `${id}-block`, { k: 'block', b: id }, { sound, glow });
  if (id !== 'timber') add(80 + i, `${id}-brick`, `${mat.name} brick`, 1, 0.45, 0, `${id}-brick`, { k: 'block', b: `${id}-brick` }, { sound, glow });
  add(96 + i, `${id}-platform`, `${mat.name} walkway`, 2, 0.25, 0, id === 'timber' ? 'plank' : `${id}-platform`, { k: 'plank', b: id }, { sound, dim: 0 });
  add(112 + i, `${id}-ladder`, `${mat.name} ladder`, 0, 0.25, 0, `${id}-ladder`, { k: 'ladder', b: id }, { sound, dim: 0 });
});
const EXTRA: ReadonlyArray<readonly [number, string, string, Tile['sound'], Look['k'], number]> = [
  [128, 'thatch-roof', 'Thatch roof', 'wood', 'roof', 4],
  [129, 'clay-roof', 'Clay tile roof', 'stone', 'roof', 4],
  [130, 'slate-roof', 'Slate roof', 'stone', 'roof', 4],
  [131, 'copper-roof', 'Green copper roof', 'metal', 'roof', 4],
  [132, 'glass-roof', 'Glass roof', 'glass', 'roof', 0],
  [133, 'glass-block', 'Glass pane', 'glass', 'block', 0],
  [134, 'plaster-block', 'Lime plaster', 'stone', 'block', 4],
  [135, 'cobble-block', 'Field cobble', 'stone', 'block', 4],
  [136, 'hedge-block', 'Clipped hedge', 'soil', 'block', 3],
  [137, 'lamp-block', 'Lampstone', 'glass', 'block', 1],
  [138, 'star-block', 'Star iron block', 'metal', 'block', 4],
  [139, 'path-block', 'Paving', 'stone', 'block', 4],
];
for (const [n, id, name, sound, k, dim] of EXTRA) add(n, id, name, 1, 0.4, 0, id, { k, b: id.replace(/-(roof|block)$/, '') } as Look, { sound, dim, glow: id === 'lamp-block' ? 13 : id === 'star-block' ? 5 : 0 });

export const TILES: readonly (Tile | undefined)[] = Object.freeze(list);
export const tileOf = (n: number): Tile => TILES[n] ?? TILES[0]!;
export function tileId(id: string): number {
  const t = byId.get(id);
  if (!t) throw new Error(`No tile ${id}`);
  return t.n;
}
export const hasTile = (id: string): boolean => byId.has(id);

/** Fast tables by tile number, for the loops that ask a hundred thousand times a second. */
export const CELLS = new Uint8Array(256);
export const DIM = new Uint8Array(256);
export const GLOW = new Uint8Array(256);
export const WILD = new Uint8Array(256);
export const LADDER = new Uint8Array(256);
for (const t of list) {
  if (!t) continue;
  CELLS[t.n] = t.cell;
  DIM[t.n] = t.dim;
  GLOW[t.n] = t.glow;
  WILD[t.n] = t.wild ? 1 : 0;
  LADDER[t.n] = t.look.k === 'ladder' ? 1 : 0;
}
export const T_AIR = 0;
export const T_WATER = 19;
export const T_EARTH = 16;
export const T_RUBBLE = 17;
export const T_FARM = 18;
export const T_EDGE = 15;
export const T_LINE = 22;
export const T_RUIN = 23;
export const T_VAULT = 24;
export const T_BURIED = 46;
/** Soils that grass grows on and seeds can be sown in once tilled. */
export const SOILS: ReadonlySet<number> = new Set([1, 2, 4, 5, 7, 9, 16]);

// ── Walls behind the rooms ──────────────────────────────────────────────────

export interface Wall {
  readonly n: number;
  readonly id: string;
  readonly name: string;
  readonly drop: string | null;
  /** The pattern: a ground (natural) or one of the wall sheet's. */
  readonly look: string;
  readonly wild: boolean;
  /** Lets daylight in. */
  readonly clear: boolean;
}
const walls: (Wall | undefined)[] = [];
const wallById = new Map<string, Wall>();
function wall(n: number, id: string, name: string, drop: string | null, look: string, wild = false, clear = false): void {
  const w = Object.freeze({ n, id, name, drop, look, wild, clear });
  walls[n] = w;
  wallById.set(id, w);
}
wall(0, 'none', 'Open air', null, '');
for (const [n, id, name] of GROUND) if (n < 15) wall(n, `wild-${id}`, name, null, id, true);
MATERIAL_IDS.forEach((id, i) => wall(32 + i, `${id}-wall`, `${MATERIALS[id].name} wall`, `${id}-wall`, id));
const WALLS_EXTRA: ReadonlyArray<readonly [number, string, string, boolean]> = [
  [48, 'plaster-wall', 'Plaster and beam wall', false],
  [49, 'red-wall', 'Red papered wall', false],
  [50, 'blue-wall', 'Blue papered wall', false],
  [51, 'green-wall', 'Green papered wall', false],
  [52, 'violet-wall', 'Violet papered wall', false],
  [53, 'window-wall', 'Leaded window', true],
  [54, 'lattice-wall', 'Garden lattice', true],
  [55, 'shelf-wall', 'Wall of books', false],
  [56, 'glass-wall', 'Glass wall', true],
  [57, 'cobble-wall', 'Field cobble wall', false],
];
for (const [n, id, name, clear] of WALLS_EXTRA) wall(n, id, name, id, id.replace(/-wall$/, ''), false, clear);
/** Walls of ruins: they stand where the generator put them, and may be taken down for stone. */
wall(60, 'ruin-wall', 'Old wall', 'stone', 'ruin');
wall(61, 'vault-wall', 'Vault wall', 'stone', 'vault');
export const WALLS: readonly (Wall | undefined)[] = Object.freeze(walls);
export const wallOf = (n: number): Wall => WALLS[n] ?? WALLS[0]!;
export function wallId(id: string): number {
  const w = wallById.get(id);
  if (!w) throw new Error(`No wall ${id}`);
  return w.n;
}
export const hasWall = (id: string): boolean => wallById.has(id);
/** 0 open, 1 natural, 2 built, 3 built and clear. */
export const WALL_KIND = new Uint8Array(256);
for (const w of walls) if (w) WALL_KIND[w.n] = w.n === 0 ? 0 : w.wild ? 1 : w.clear ? 3 : 2;
