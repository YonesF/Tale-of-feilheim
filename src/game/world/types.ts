/** World data types for Adventure Mode. */

export type AreaId = import('../data/vigils.ts').Vigil | import('../data/delves.ts').DelveId | import('./havens.ts').RoomId | import('./havens.ts').Haven | 'kingdom' | 'hall' | 'library' | 'guild' | 'crypt' | 'aurelheim' | 'well' | 'wilds' | 'colosseum' | 'champions' | 'vesper' | 'stjernheim';

/** Open foe kind id; entries are registered in FoeRegistry and verified by tests/foe-registry.test.ts (D-025). */
export type FoeKind = string;

export type PanelRequest =
  | { kind: 'about' }
  | { kind: 'deed'; id: string }
  | { kind: 'skills'; branch: string }
  | { kind: 'quests'; focus?: string }
  | { kind: 'journey'; id: string }
  | { kind: 'arsenal' }
  | { kind: 'contact' }
  | { kind: 'loot'; id: string };

export interface EntityDef {
  kind:
    | 'npc'
    | 'sign'
    | 'door'
    | 'chest'
    | 'bonfire'
    | 'milestone'
    | 'lectern'
    | 'board'
    | 'pedestal'
    | 'stall'
    | 'portrait'
    | 'decor'
    | 'torch'
    | 'lamp'
    | 'facade'
    | 'trigger'
    | 'crow'
    | 'wisp'
    // Adventure: the crypt
    | 'shrine'
    | 'tablet'
    | 'urn'
    | 'flask'
    | 'foe'
    | 'blade'
    | 'chain'
    // Realm II: portal & Aurelheim interactive props
    | 'portal'
    | 'plate';
  /** Position in pixels: x = centre, y = feet (bottom). Chains and blades hang from (x, y). */
  x: number;
  y: number;
  /** Atlas frame prefix, e.g. 'npc.elder' or 'prop.banner'. */
  sprite?: string;
  name?: string;
  lines?: string[];
  panel?: PanelRequest;
  /** Door target. */
  to?: { area: AreaId; spawn: string };
  /** Persistent id for chests / milestones / shrines. */
  id?: string;
  /** Title card text for triggers. */
  title?: string;
  subtitle?: string;
  /**
   * A trigger with a box (T-059) names its place and shows its card only while the wanderer's feet are inside these
   * tiles, inclusive: columns c0..c1, rows r0..r1. Without one, a trigger fires on passing its x, at any height.
   */
  box?: readonly [c0: number, r0: number, c1: number, r1: number];
  /** Interaction verb shown in the hint. */
  verb?: string;
  flip?: boolean;
  /** Draw behind the tiles' entity layer (facades, windows). */
  back?: boolean;
  /** Which foe stands here. */
  foe?: FoeKind;
  /** Random spawn group: only some members of a group appear on each descent. */
  group?: string;
  /** A chest holding one of the crypt's relics. */
  relic?: boolean;
  /** What a chest pays the first time it is opened, straight into the purse (T-142) (souls). */
  souls?: number;
  /** Light in the dark: radius and strength. */
  glow?: readonly [number, number];
  /** Chain length or pendulum length in pixels. */
  len?: number;
  /** Pendulum swing (radians either side), period (s) and phase (0..1). */
  amp?: number;
  period?: number;
  offset?: number;
}

/** An item lying where the wanderer can pick it up (T-055): a dry root's stick, a loose stone. */
export interface ForageDef {
  /** An item id of `systems/craft.ts`. */
  item: string;
  /** Position in pixels: x = centre, y = the floor it lies on. */
  x: number;
  y: number;
}

export interface AreaDef {
  counter?: import('./havens.ts').Counter;
  id: AreaId;
  name: string;
  subtitle: string;
  cols: number;
  rows: number;
  /** One string per row; see tile legend in areas.ts. */
  tiles: string[];
  outdoor: boolean;
  /** Which tile art and backdrop to use. */
  theme: 'kingdom' | 'interior' | 'crypt' | 'aurelheim' | 'cave';
  entities: EntityDef[];
  spawns: Record<string, number>;
  /** Areas taller than the view (T-053): the row from which each spawn looks down for its floor (default: the top). */
  spawnRows?: Record<string, number>;
  /** Locations for the minimap / fast travel (outdoor only). */
  landmarks?: Array<{ label: string; x: number }>;
  /** Darkness of the lighting overlay (0 = none). */
  dark?: number;
  /** How many members of each random spawn group appear per descent. */
  groups?: Record<string, number>;
  /** Column range open to the night sky. */
  sky?: readonly [number, number];
  /** The boss arena: the player crossing `trigger` (px) closes the gates (columns) over `rows`. */
  arena?: { trigger: number; gates: readonly [number, number]; rows: readonly [number, number] };
  /** The pick and the hand work here (T-055); everywhere else the terrain is warded whole. */
  editable?: boolean;
  /** Items lying ready to gather when the area is first entered (T-055). */
  forage?: ForageDef[];
  /**
   * Forage set into the ground that grows back on entering while the wanderer has no pick and not enough to make one
   * (T-068): [column, row, tile]. It keeps the first pick within reach whatever was spent before it (R-E2).
   */
  regrow?: ReadonlyArray<readonly [number, number, string]>;
  /** The row the outdoor sky's horizon sits on (T-069); 12, the kingdom's ground, when absent. */
  skyRow?: number;
  /** The ground's top row per column, where it rolls (T-069): used for surface lighting and camera framing. */
  horizon?: readonly number[];
  /** One letter per column naming its biome (T-069): 'r' the Reach, 'f' the Ashwood, 's' Frostfell. */
  biomes?: string;
}
