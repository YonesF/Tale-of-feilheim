/**
 * Save persistence (D-016, T-003): schema, v0 -> v1 -> v2 -> v3 migration, storage
 * adapter, backups and debounced writes.
 *
 * T-075 (D-058) made Save v3: experience (`progress.xp`: the total, the anti-grind ledger, the first kills and the
 * regions seen) and the skill tree's state (`character.tree`: ranks, the two ability slots, respecs and the bosses'
 * bonus points; nothing spends points before T-076). A v2 save is backed up once under `backup:v2` before it is
 * upgraded, and its items lying in the old Old Well are moved 198 columns east, into the Undercroft (TD-044).
 *
 * T-179 (D-148): nothing is dug, built, gathered or crafted in the story any more; that is the Hearthwild's alone. The
 * shape and the version did not change. The bag, the forage gathered, the edits and the items left lying that an older
 * save holds are read, cleaned and written back exactly as before, and nothing in the game reads them, so no journey
 * loses anything it held.
 *
 * T-056 (D-049) made Save v2: the bag (`character.bag`), the forage gathered (`progress.gathered`), and the world the
 * player changed (`world.edits`, per area and chunk, encoded against the area's original tiles,
 * and `world.drops`, the items left lying). A v1 save is backed up once under `backup:v1` before it is upgraded, and
 * the timestamped backups are pruned to the newest few, since a large world makes each copy larger.
 *
 * T-044 added the optional `character.look`: absent until a character is made on the "Start your adventure"
 * screen, dropped when it is not a record, and cleaned field by field otherwise (`cleanLook()`).
 *
 * T-047 added `startOver()`: New game on the main menu backs up the stored journey before it writes a new one.
 *
 * Pure TypeScript with no top-level browser globals so Node tests can import
 * and exercise it directly. Storage access never throws.
 */

import { savedFiles } from '../../scripts/desktop.ts';
import { cleanArmor, type Armor } from '../data/armor.ts';
import { cleanLook, type HeroLook } from '../data/looks.ts';

export const CURRENT_SAVE_VERSION = 3;
export const SAVE_KEY = 'yf:adventure';
export const SAVE_BACKUP_V0_KEY = 'yf:adventure:backup:v0';
/** The untouched v1 text, kept once when a v1 save is first upgraded to v2 (T-056). */
export const SAVE_BACKUP_V1_KEY = 'yf:adventure:backup:v1';
/** The untouched v2 text, kept once when a v2 save is first upgraded to v3 (T-075). */
export const SAVE_BACKUP_V2_KEY = 'yf:adventure:backup:v2';
/**
 * How far the v2 -> v3 step moves the items a v2 save left lying in the old Old Well (px, TD-044): from the Old Well's
 * shaft (its own column 8) to the same shaft in the Undercroft (column 206), 198 columns of 16 px; the rows are the
 * same in both maps. Neither map is in the game any more (D-148); the numbers are theirs for good.
 */
export const SAVE_V2_WELL_SHIFT_PX = (50 + 156 - 8) * 16;
/**
 * The old Old Well's size in px (64 × 48 tiles). Save v2 outlived it: from T-059 to T-075 a v2 save
 * already held Undercroft coordinates. Only a `well` list lying wholly inside this box is in Old Well coordinates and
 * moved; any item outside it marks the list as the Undercroft's, left as it is.
 */
export const SAVE_V2_OLD_WELL_PX = { w: 64 * 16, h: 48 * 16 } as const;
/** How many timestamped backups of each kind (corrupted, replaced) are kept; older ones are removed (T-056). */
export const SAVE_BACKUPS_KEPT = 3;
/** The hotbar's length in a save. */
export const SAVE_HOTBAR_SLOTS = 9;
/** Items lying in one area that a save keeps; the rest are dropped oldest first. */
export const SAVE_DROPS_PER_AREA = 200;
export const SAVE_BACKUP_CORRUPTED_PREFIX = 'yf:adventure:backup:corrupted:';
export const SAVE_BACKUP_REPLACED_PREFIX = 'yf:adventure:backup:replaced:';
/** The journey as it stood before its wanderer last walked in a friend's (T-180): one copy, renewed each time. */
export const SAVE_BACKUP_JOINED_KEY = 'yf:adventure:backup:joined';
/** Minimum delay before a debounced write flushes to storage (at most once per second). */
export const SAVE_DEBOUNCE_MS = 1000;

export const CORRUPTED_SAVE_NOTICE =
  'Your saved progress could not be read. A copy was kept and a new save was started.';
export const CORRUPTED_SAVE_BACKUP_FAILED_NOTICE =
  'Your saved progress could not be read. A backup could not be written, so your save was left untouched and progress in this session will not be saved.';
/** Shown while writes fail (SAVE-3): a full or blocked browser storage. The game keeps trying on the next change. */
export const SAVE_WRITE_FAILED_NOTICE =
  'Your progress could not be saved: the browser refused to store it (its storage may be full). The game keeps trying.';
export const NEWER_SAVE_NOTICE =
  'Your save is from a newer version of the game. It was left untouched, and progress in this session will not be saved.';

/** Known v1 progress flags (additional boolean flags are preserved across loads). */
export interface SaveFlags extends Record<string, boolean> {
  guardian: boolean;
  ossuary: boolean;
  aurelheimEntered: boolean;
  aurelheimCompleted: boolean;
}

/** Version 1 adventure save format (D-016). */
export interface SaveV1 {
  version: 1;
  createdAt: string;
  updatedAt: string;
  progress: {
    chests: string[];
    read: string[];
    flags: SaveFlags;
  };
  character: {
    relics: string[];
    souls: number;
    /** The look and class chosen on the "Start your adventure" screen (T-044); absent until a character is made. */
    look?: HeroLook;
  };
}

/** The bag in a save (T-056): what is carried, the hotbar's slots and the slot in hand. Item ids are plain strings,
 * so a save survives items being added. Kept, and read by nothing, since T-179. */
export interface SaveBag {
  /** Items carried and how many, in the order first gathered. */
  counts: Array<[string, number]>;
  /** SAVE_HOTBAR_SLOTS long; each id at most once, and only ids with a count. */
  hotbar: Array<string | null>;
  selected: number;
}

/** The world as the player changed it (T-056). Kept, and read by nothing, since T-179. */
export interface SaveWorld {
  /** Area id -> chunk key "cx,cy" -> that chunk's edits, as "hash|runs". */
  edits: Record<string, Record<string, string>>;
  /** Area id -> items left lying there: [item id, x px, y px]. */
  drops: Record<string, Array<[string, number, number]>>;
}

/** Version 2 adventure save format (D-049, T-056): v1 plus the bag, the forage gathered and the changed world. */
export interface SaveV2 {
  version: 2;
  createdAt: string;
  updatedAt: string;
  progress: {
    chests: string[];
    read: string[];
    flags: SaveFlags;
    /** Forage picked up, by place: `${areaId}:${x},${y}` (never by list position, so a repainted area keeps them). */
    gathered: string[];
  };
  character: {
    relics: string[];
    souls: number;
    look?: HeroLook;
    bag: SaveBag;
  };
  world: SaveWorld;
}

/**
 * Experience (T-075, D-058). Only the total is kept; the level is derived from it by `levelFromTotal()` in
 * `data/xp.ts`. Foe kinds, area ids and region keys are plain strings, so a save survives content changes.
 */
export interface SaveXp {
  /** Every XP point earned (whole, at least 0); it keeps counting past the level cap. */
  total: number;
  /** Kills per `"areaId:kind"` since the last level-up (the anti-grind ledger; cleared on every level-up). */
  ledger: Record<string, number>;
  /** Foe kinds killed at least once (the first-kill bonus is paid once per kind per save). */
  firstKills: string[];
  /** Region title cards seen at least once, as `"areaId:title"`. */
  seenRegions: string[];
}

/**
 * The skill tree (T-075 stores it; T-076 spends it). Node ids are kebab-case strings, so a save survives the tree
 * changing; ids the game no longer knows are dropped and refunded when it restores the tree (T-076).
 */
export interface SaveTree {
  /** Ranks learned per node id (each at least 1). Empty until T-076. */
  ranks: Record<string, number>;
  /** The two ability slots; `null` in slot 1 means the class's own skill (the default). */
  slots: [string | null, string | null];
  /** Respecs paid for, which sets the next respec's price (whole, at least 0). */
  respecs: number;
  /** Bosses whose bonus skill point has been earned (`'guardian'`, `'aldric'`), each once per save. */
  bonusPoints: string[];
}

/** Version 3 adventure save format (D-058, T-075): v2 plus experience and the skill tree's state. */
export interface SaveV3 {
  version: 3;
  createdAt: string;
  updatedAt: string;
  progress: SaveV2['progress'] & { xp: SaveXp };
  character: SaveV2['character'] & { tree: SaveTree; armor?: Armor };
  world: SaveWorld;
}

/** The live save shape. */
export type Save = SaveV3;

export type BackupReason = 'v0' | 'v1' | 'v2' | 'corrupted' | 'replaced' | 'joined';
/** The older versions whose untouched text is kept once, under its own key, when first upgraded. */
export type UpgradeBackupReason = 'v0' | 'v1' | 'v2';

/** Minimal key-value storage subset matching localStorage (injectable for tests). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  /** Present on localStorage; used to prune old backups. Optional so simple test stores still work. */
  removeItem?(key: string): void;
  readonly length?: number;
  key?(index: number): string | null;
}

/**
 * Storage boundary for the adventure save. Backed by localStorage in a browser and by files in the desktop game
 * (T-130); replaceable by Steam Cloud later without touching game logic.
 * None of these methods may throw.
 */
export interface SaveStore {
  load(): string | null;
  save(raw: string): boolean;
  backup(reason: BackupReason, raw: string, timestamp?: string): boolean;
}

export type SaveLoadStatus = 'fresh' | 'ok' | 'migrated' | 'corrupted' | 'newer-version';

export interface SaveLoadResult {
  status: SaveLoadStatus;
  save: Save;
  /** True when the stored save must not be overwritten (newer version, or corrupted backup failed). */
  readOnly: boolean;
  /** Short player-facing notice when the save could not be loaded normally, else null. */
  notice: string | null;
  /** Present when status === 'migrated'. */
  fromVersion?: number;
  /** Present when status === 'newer-version'. */
  foundVersion?: number;
  /** True when a backup was written during load (first v0 migration or corrupted save). */
  backedUp: boolean;
  /** The untouched older save, kept for retry if its backup on upgrade failed (`v0`, `v1` or `v2`, by `fromVersion`). */
  pendingBackup?: { reason: UpgradeBackupReason; raw: string };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function cleanSouls(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

function cleanIsoDate(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value)) ? value : fallback;
}

function makeFlags(source?: Record<string, unknown>): SaveFlags {
  const flags: SaveFlags = {
    guardian: false,
    ossuary: false,
    aurelheimEntered: false,
    aurelheimCompleted: false,
  };
  if (source) {
    for (const [key, val] of Object.entries(source)) {
      if (typeof val === 'boolean') flags[key] = val;
    }
  }
  return flags;
}

/** An empty bag: nothing carried, every slot empty, the first in hand. */
export function emptyBag(): SaveBag {
  return { counts: [], hotbar: Array.from({ length: SAVE_HOTBAR_SLOTS }, () => null), selected: 0 };
}

/** No experience yet (T-075). */
export function emptyXp(): SaveXp {
  return { total: 0, ledger: {}, firstKills: [], seenRegions: [] };
}

/** An untouched skill tree (T-075): nothing learned, the class's own skill in slot 1, no respecs, no bonus points. */
export function emptyTree(): SaveTree {
  return { ranks: {}, slots: [null, null], respecs: 0, bonusPoints: [] };
}

/** Creates a fresh, empty save with ISO timestamps. */
export function emptySave(now = new Date().toISOString()): Save {
  return {
    version: 3,
    createdAt: now,
    updatedAt: now,
    progress: {
      chests: [],
      read: [],
      flags: makeFlags(),
      gathered: [],
      xp: emptyXp(),
    },
    character: {
      relics: [],
      souls: 0,
      bag: emptyBag(),
      tree: emptyTree(),
    },
    world: { edits: {}, drops: {} },
  };
}

/** Upgrades a version 0 save object into Save v1, preserving every field. */
function migrateV0ToV1(raw: Record<string, unknown>, now: string): SaveV1 {
  return {
    version: 1,
    createdAt: now,
    updatedAt: now,
    progress: {
      chests: cleanStringList(raw.chests),
      read: cleanStringList(raw.read),
      flags: {
        guardian: Boolean(raw.guardian),
        ossuary: Boolean(raw.ossuary),
        aurelheimEntered: Boolean(raw.aurelheimEntered),
        aurelheimCompleted: Boolean(raw.aurelheimCompleted),
      },
    },
    character: {
      relics: cleanStringList(raw.relics),
      souls: cleanSouls(raw.souls),
    },
  };
}

/**
 * Validates and normalises a parsed v1 object, returning null if its shape is corrupt. A bad `souls` value is not
 * structural (JSON writes NaN and Infinity as null): `cleanSouls` turns it into 0 and the journey is kept.
 */
function normalizeV1(raw: Record<string, unknown>, now: string): SaveV1 | null {
  if (!isRecord(raw.progress) || !isRecord(raw.character)) return null;
  const { progress, character } = raw;
  if (progress.chests !== undefined && !Array.isArray(progress.chests)) return null;
  if (progress.read !== undefined && !Array.isArray(progress.read)) return null;
  if (progress.flags !== undefined && !isRecord(progress.flags)) return null;
  if (character.relics !== undefined && !Array.isArray(character.relics)) return null;

  const createdAt = cleanIsoDate(raw.createdAt, now);
  const updatedAt = cleanIsoDate(raw.updatedAt, createdAt);
  return {
    version: 1,
    createdAt,
    updatedAt,
    progress: {
      chests: cleanStringList(progress.chests),
      read: cleanStringList(progress.read),
      flags: makeFlags(isRecord(progress.flags) ? progress.flags : undefined),
    },
    character: {
      relics: cleanStringList(character.relics),
      souls: cleanSouls(character.souls),
      ...lookField(character.look),
    },
  };
}

/** The optional look (T-044): kept, cleaned, when it is a record; left out otherwise. */
function lookField(raw: unknown): { look?: HeroLook } {
  const look = cleanLook(raw);
  return look ? { look } : {};
}

/** Upgrades a normalised v1 save to v2 (T-056): every v1 field kept, an empty bag and an unchanged world added. */
function migrateV1ToV2(v1: SaveV1): SaveV2 {
  return {
    version: 2,
    createdAt: v1.createdAt,
    updatedAt: v1.updatedAt,
    progress: { ...v1.progress, gathered: [] },
    character: { ...v1.character, bag: emptyBag() },
    world: { edits: {}, drops: {} },
  };
}

const finiteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * The bag, cleaned field by field: counts are whole and at least 1, each id once, the hotbar exactly SAVE_HOTBAR_SLOTS long with
 * only carried ids, each once, and the slot in hand within it.
 */
export function cleanBag(raw: unknown): SaveBag {
  const bag = emptyBag();
  if (!isRecord(raw)) return bag;
  const seen = new Set<string>();
  if (Array.isArray(raw.counts)) {
    for (const e of raw.counts) {
      if (!Array.isArray(e) || typeof e[0] !== 'string' || !finiteNumber(e[1])) continue;
      const n = Math.floor(e[1]);
      if (n < 1 || seen.has(e[0])) continue;
      seen.add(e[0]);
      bag.counts.push([e[0], n]);
    }
  }
  if (Array.isArray(raw.hotbar)) {
    const placed = new Set<string>();
    for (let i = 0; i < SAVE_HOTBAR_SLOTS; i++) {
      const id = raw.hotbar[i];
      if (typeof id === 'string' && seen.has(id) && !placed.has(id)) {
        bag.hotbar[i] = id;
        placed.add(id);
      }
    }
  }
  if (finiteNumber(raw.selected)) bag.selected = Math.min(SAVE_HOTBAR_SLOTS - 1, Math.max(0, Math.floor(raw.selected)));
  return bag;
}

/** The changed world, cleaned entry by entry: edits are strings under "cx,cy" keys; drops are [id, x, y] with finite
 * numbers, the newest SAVE_DROPS_PER_AREA kept. */
export function cleanWorld(raw: unknown): SaveWorld {
  const world: SaveWorld = { edits: {}, drops: {} };
  if (!isRecord(raw)) return world;
  if (isRecord(raw.edits)) {
    for (const [area, chunks] of Object.entries(raw.edits)) {
      if (!isRecord(chunks)) continue;
      const out: Record<string, string> = {};
      for (const [key, s] of Object.entries(chunks)) if (/^\d+,\d+$/.test(key) && typeof s === 'string' && s.length > 0) out[key] = s;
      if (Object.keys(out).length) world.edits[area] = out;
    }
  }
  if (isRecord(raw.drops)) {
    for (const [area, list] of Object.entries(raw.drops)) {
      if (!Array.isArray(list)) continue;
      const out: Array<[string, number, number]> = [];
      for (const d of list) if (Array.isArray(d) && typeof d[0] === 'string' && finiteNumber(d[1]) && finiteNumber(d[2])) out.push([d[0], d[1], d[2]]);
      if (out.length) world.drops[area] = out.slice(-SAVE_DROPS_PER_AREA);
    }
  }
  return world;
}

/** A whole number of at least 0, or 0 (T-075). */
function cleanCount(value: unknown): number {
  return finiteNumber(value) ? Math.max(0, Math.floor(value)) : 0;
}

/** A record of whole counts of at least 1 under string keys; other entries are dropped (T-075). */
function cleanCounts(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(raw)) return out;
  for (const [key, n] of Object.entries(raw)) if (finiteNumber(n) && Math.floor(n) >= 1) out[key] = Math.floor(n);
  return out;
}

/** Experience, cleaned field by field (T-075): a damaged field falls back to its default, the rest is kept. */
export function cleanXp(raw: unknown): SaveXp {
  if (!isRecord(raw)) return emptyXp();
  return {
    total: cleanCount(raw.total),
    ledger: cleanCounts(raw.ledger),
    firstKills: cleanStringList(raw.firstKills),
    seenRegions: cleanStringList(raw.seenRegions),
  };
}

/**
 * The skill tree, cleaned field by field (T-075): ranks are whole and at least 1, the slots exactly two ids or
 * nulls (an id at most once), respecs whole and at least 0, bonus points a list of distinct ids. Whether an id still
 * names a node is the game's to check, since only it knows the tree (T-076).
 */
export function cleanTree(raw: unknown): SaveTree {
  const tree = emptyTree();
  if (!isRecord(raw)) return tree;
  tree.ranks = cleanCounts(raw.ranks);
  if (Array.isArray(raw.slots)) {
    const a = typeof raw.slots[0] === 'string' ? raw.slots[0] : null;
    const b = typeof raw.slots[1] === 'string' && raw.slots[1] !== a ? raw.slots[1] : null;
    tree.slots = [a, b];
  }
  tree.respecs = cleanCount(raw.respecs);
  tree.bonusPoints = cleanStringList(raw.bonusPoints);
  return tree;
}

/** Validates and normalises a parsed v2 object, returning null if its shape is corrupt. */
function normalizeV2(raw: Record<string, unknown>, now: string): SaveV2 | null {
  const v1 = normalizeV1(raw, now);
  if (!v1) return null;
  const progress = raw.progress as Record<string, unknown>;
  const character = raw.character as Record<string, unknown>;
  if (progress.gathered !== undefined && !Array.isArray(progress.gathered)) return null;
  if (raw.world !== undefined && !isRecord(raw.world)) return null;
  return {
    version: 2,
    createdAt: v1.createdAt,
    updatedAt: v1.updatedAt,
    progress: { ...v1.progress, gathered: cleanStringList(progress.gathered) },
    character: { ...v1.character, bag: cleanBag(character.bag) },
    world: cleanWorld(raw.world),
  };
}

/**
 * Upgrades a normalised v2 save to v3 (T-075): every v2 field kept, no experience and an untouched tree added, and
 * the items lying in `well` moved SAVE_V2_WELL_SHIFT_PX east (TD-044) when they were saved in the small Old Well's
 * columns, which lie 198 columns west of the same place in the Undercroft. A list with any item outside the Old Well
 * was written after the Undercroft replaced it (T-059), already in Undercroft coordinates, and is not moved.
 */
function migrateV2ToV3(v2: SaveV2): SaveV3 {
  const drops = { ...v2.world.drops };
  const old = SAVE_V2_OLD_WELL_PX;
  if (drops.well && drops.well.every(([, x, y]) => x >= 0 && x < old.w && y >= 0 && y < old.h))
    drops.well = drops.well.map(([id, x, y]): [string, number, number] => [id, x + SAVE_V2_WELL_SHIFT_PX, y]);
  return {
    version: 3,
    createdAt: v2.createdAt,
    updatedAt: v2.updatedAt,
    progress: { ...v2.progress, xp: emptyXp() },
    character: { ...v2.character, tree: emptyTree() },
    world: { edits: v2.world.edits, drops },
  };
}

/** Validates and normalises a parsed v3 object, returning null if its shape is corrupt. */
function normalizeV3(raw: Record<string, unknown>, now: string): SaveV3 | null {
  const v2 = normalizeV2(raw, now);
  if (!v2) return null;
  const progress = raw.progress as Record<string, unknown>;
  const character = raw.character as Record<string, unknown>;
  if (progress.xp !== undefined && !isRecord(progress.xp)) return null;
  if (character.tree !== undefined && !isRecord(character.tree)) return null;
  return {
    version: 3,
    createdAt: v2.createdAt,
    updatedAt: v2.updatedAt,
    progress: { ...v2.progress, xp: cleanXp(progress.xp) },
    character: { ...v2.character, tree: cleanTree(character.tree),
      ...(character.armor ? { armor: cleanArmor(character.armor, v2.character.look?.cls ?? 'blade') } : {}) },
    world: v2.world,
  };
}

/**
 * Migrates any parsed save object up to CURRENT_SAVE_VERSION step by step.
 * Throws if the object is not a valid save or is from a newer version than supported.
 */
export function migrate(raw: unknown, now = new Date().toISOString()): Save {
  if (!isRecord(raw)) {
    throw new Error('Save root must be a JSON object.');
  }
  const versionField = raw.version;
  let version: number;
  if (versionField === undefined) {
    version = 0;
  } else if (typeof versionField === 'number' && Number.isInteger(versionField) && versionField >= 0) {
    version = versionField;
  } else {
    throw new Error(`Invalid save version: ${String(versionField)}`);
  }

  if (version > CURRENT_SAVE_VERSION) {
    throw new Error(`Save version ${version} is newer than supported version ${CURRENT_SAVE_VERSION}.`);
  }

  let current: unknown = raw;
  if (version === 0) {
    current = migrateV0ToV1(raw, now);
    version = 1;
  }

  if (version === 1 && isRecord(current)) {
    const valid = normalizeV1(current, now);
    if (!valid) throw new Error('Save data has an invalid structure.');
    return migrateV2ToV3(migrateV1ToV2(valid));
  }

  if (version === 2 && isRecord(current)) {
    const valid = normalizeV2(current, now);
    if (!valid) throw new Error('Save data has an invalid structure.');
    return migrateV2ToV3(valid);
  }

  if (version === 3 && isRecord(current)) {
    const valid = normalizeV3(current, now);
    if (valid) return valid;
  }
  throw new Error('Save data has an invalid structure.');
}

/** Parses raw JSON text from storage and classifies its load outcome without mutating storage. */
export function parseSave(raw: string | null, now = new Date().toISOString()): SaveLoadResult {
  if (raw === null || raw.trim() === '') {
    return { status: 'fresh', save: emptySave(now), readOnly: false, notice: null, backedUp: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'corrupted', save: emptySave(now), readOnly: true, notice: CORRUPTED_SAVE_NOTICE, backedUp: false };
  }

  if (!isRecord(parsed)) {
    return { status: 'corrupted', save: emptySave(now), readOnly: true, notice: CORRUPTED_SAVE_NOTICE, backedUp: false };
  }

  const versionField = parsed.version;
  let version: number;
  if (versionField === undefined) {
    version = 0;
  } else if (typeof versionField === 'number' && Number.isInteger(versionField) && versionField >= 0) {
    version = versionField;
  } else {
    return { status: 'corrupted', save: emptySave(now), readOnly: true, notice: CORRUPTED_SAVE_NOTICE, backedUp: false };
  }

  if (version > CURRENT_SAVE_VERSION) {
    return {
      status: 'newer-version',
      save: emptySave(now),
      readOnly: true,
      notice: NEWER_SAVE_NOTICE,
      foundVersion: version,
      backedUp: false,
    };
  }

  try {
    const migrated = migrate(parsed, now);
    if (version < CURRENT_SAVE_VERSION) {
      return {
        status: 'migrated',
        save: migrated,
        readOnly: false,
        notice: null,
        fromVersion: version,
        backedUp: false,
      };
    }
    return { status: 'ok', save: migrated, readOnly: false, notice: null, backedUp: false };
  } catch {
    return { status: 'corrupted', save: emptySave(now), readOnly: true, notice: CORRUPTED_SAVE_NOTICE, backedUp: false };
  }
}

/**
 * Loads the adventure save through a SaveStore:
 * - On upgrading an older save (v0, v1 or v2), backs up the untouched text under that version's key before
 *   persisting the current version. If the backup fails, the old save is left untouched and pendingBackup is set so SaveManager
 *   retries the backup before any write.
 * - On corrupted data, backs up the untouched raw text under a timestamped key; if that
 *   backup succeeds, immediately writes a fresh save so saving resumes normally. If the
 *   backup fails, stays read-only so the unreadable save is left untouched.
 * - On a newer version, leaves storage completely untouched and marks the session read-only.
 */
export function loadSave(store: SaveStore, now = new Date().toISOString()): SaveLoadResult {
  const raw = store.load();
  const result = parseSave(raw, now);

  if (result.status === 'migrated' && raw !== null) {
    // The untouched older text is kept under its own version's key (T-056 fixed v1 being filed as v0; T-075 added v2).
    const reason: UpgradeBackupReason = result.fromVersion === 0 ? 'v0' : result.fromVersion === 1 ? 'v1' : 'v2';
    const backedUp = store.backup(reason, raw, now);
    result.backedUp = backedUp;
    // Never overwrite the older save unless its backup is safely stored.
    if (backedUp) {
      store.save(JSON.stringify(result.save));
    } else {
      result.pendingBackup = { reason, raw };
    }
  } else if (result.status === 'corrupted' && raw !== null) {
    const backedUp = store.backup('corrupted', raw, now);
    result.backedUp = backedUp;
    if (backedUp) {
      // Backup is safe: replace the unreadable value with a fresh save so later visits save normally.
      result.readOnly = false;
      result.notice = CORRUPTED_SAVE_NOTICE;
      store.save(JSON.stringify(result.save));
    } else {
      result.readOnly = true;
      result.notice = CORRUPTED_SAVE_BACKUP_FAILED_NOTICE;
    }
  }

  return result;
}

/**
 * Creates a SaveStore backed by localStorage, the desktop game's save files, or an injected StorageLike.
 * Every method catches storage errors (private mode, disabled storage, quota)
 * so save access never throws.
 */
export function createLocalStorageSaveStore(storage?: StorageLike): SaveStore {
  const resolveStorage = (): StorageLike | null => {
    if (storage) return storage;
    if (savedFiles) return savedFiles;
    try {
      return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
    } catch {
      /* accessing localStorage itself can throw in restricted contexts */
      return null;
    }
  };

  return {
    load(): string | null {
      const s = resolveStorage();
      if (!s) return null;
      try {
        return s.getItem(SAVE_KEY);
      } catch {
        /* storage unavailable: treat as absent */
        return null;
      }
    },

    save(raw: string): boolean {
      const s = resolveStorage();
      if (!s) return false;
      try {
        s.setItem(SAVE_KEY, raw);
        return true;
      } catch {
        /* storage full or disabled: progress stays in memory for this visit */
        return false;
      }
    },

    backup(reason: BackupReason, raw: string, timestamp?: string): boolean {
      const s = resolveStorage();
      if (!s) return false;
      const once = reason === 'v0' || reason === 'v1' || reason === 'v2';
      if (reason === 'joined') {
        try {
          s.setItem(SAVE_BACKUP_JOINED_KEY, raw);
          return true;
        } catch {
          return false;
        }
      }
      const prefix = reason === 'replaced' ? SAVE_BACKUP_REPLACED_PREFIX : SAVE_BACKUP_CORRUPTED_PREFIX;
      const key =
        reason === 'v0'
          ? SAVE_BACKUP_V0_KEY
          : reason === 'v1'
            ? SAVE_BACKUP_V1_KEY
            : reason === 'v2'
              ? SAVE_BACKUP_V2_KEY
              : `${prefix}${timestamp ?? new Date().toISOString()}`;
      try {
        // Keep the first untouched copy of an older version permanently once recorded.
        if (once && s.getItem(key) !== null) return true;
        s.setItem(key, raw);
      } catch {
        /* backup failed (storage full or disabled): caller avoids overwriting */
        return false;
      }
      if (!once) pruneBackups(s, prefix, key);
      return true;
    },
  };
}

/**
 * Removes all but the newest SAVE_BACKUPS_KEPT backups under a timestamped prefix (T-056), and never the one just `made`:
 * the clock may have gone back, or a player may have renamed the desktop game's files so that they sort after it. Never
 * throws.
 */
export function pruneBackups(s: StorageLike, prefix: string, made?: string): number {
  try {
    if (typeof s.key !== 'function' || typeof s.removeItem !== 'function' || typeof s.length !== 'number') return 0;
    const keys: string[] = [];
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k !== null && k.startsWith(prefix)) keys.push(k);
    }
    // ISO timestamps sort as text in time order.
    keys.sort();
    const old = keys.slice(0, Math.max(0, keys.length - SAVE_BACKUPS_KEPT)).filter((k) => k !== made);
    for (const k of old) s.removeItem(k);
    return old.length;
  } catch {
    /* pruning is best effort */
    return 0;
  }
}

/**
 * What New game did (T-047, D-037): `started` wrote the new journey; `unwritable` had nothing to replace and
 * storage cannot write, so the game keeps the look in memory; `kept` changed nothing, because the stored journey
 * could not be backed up or the new one could not be written.
 */
export type StartOverResult = 'started' | 'unwritable' | 'kept';

/**
 * New game on the main menu: copies the stored text (any version, readable or not) under a timestamped
 * `replaced` backup key, then writes a fresh save carrying the chosen look. It never overwrites a
 * journey it could not back up. Achievements and settings live under other keys and stay.
 */
export function startOver(store: SaveStore, look: HeroLook, now = new Date().toISOString()): StartOverResult {
  const raw = store.load();
  if (raw !== null && raw.trim() !== '' && !store.backup('replaced', raw, now)) return 'kept';
  const save = emptySave(now);
  const clean = cleanLook(look);
  if (clean) save.character.look = clean;
  if (store.save(JSON.stringify(save))) return 'started';
  return raw === null ? 'unwritable' : 'kept';
}

export interface SaveManagerOptions {
  debounceMs?: number;
  now?: () => string;
  schedule?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  cancel?: (handle: ReturnType<typeof setTimeout>) => void;
}

/**
 * Owns the live save for a play session, coalescing writes to at most
 * once per debounceMs and flushing immediately on area changes, exit and page hide.
 */
export class SaveManager {
  readonly loadResult: SaveLoadResult;
  readonly save: Save;
  readonly readOnly: boolean;
  readonly notice: string | null;
  /**
   * Called when writes start failing (with SAVE_WRITE_FAILED_NOTICE) and when one succeeds again (with null), so the
   * player learns that progress is no longer being kept (SAVE-3). The failed change stays dirty and is retried.
   */
  onWriteProblem: ((notice: string | null) => void) | null = null;
  private failing = false;

  private store: SaveStore;
  private debounceMs: number;
  private now: () => string;
  private schedule: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  private cancel: (handle: ReturnType<typeof setTimeout>) => void;
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private pendingBackup: { reason: UpgradeBackupReason; raw: string } | null = null;

  constructor(store: SaveStore, opts: SaveManagerOptions = {}) {
    this.store = store;
    this.debounceMs = opts.debounceMs ?? SAVE_DEBOUNCE_MS;
    this.now = opts.now ?? (() => new Date().toISOString());
    this.schedule = opts.schedule ?? ((fn, ms) => setTimeout(fn, ms));
    this.cancel = opts.cancel ?? ((handle) => clearTimeout(handle));

    this.loadResult = loadSave(store, this.now());
    this.save = this.loadResult.save;
    this.readOnly = this.loadResult.readOnly;
    this.notice = this.loadResult.notice;
    this.pendingBackup = this.loadResult.pendingBackup ?? null;
  }

  /** What was put away while the wanderer is lent another's kit (the Colosseum, T-148); every write stores this instead. */
  private kept: Pick<Save['character'], 'relics' | 'tree' | 'armor' | 'look'> | null = null;

  /** Lends a kit for a while, and with `look` another class to fight as (T-158). The real one is untouched, and is what is saved. */
  lend(kit: Pick<Save['character'], 'relics' | 'tree' | 'armor' | 'look'>): void {
    const c = this.save.character;
    this.kept ??= { relics: c.relics, tree: c.tree, armor: c.armor, look: c.look };
    Object.assign(c, kit);
  }

  /** The player's own skill tree, also while the Colosseum lends a beginner's (BUG-014: what levels ease is theirs). */
  get ownTree(): Save['character']['tree'] {
    return (this.kept ?? this.save.character).tree;
  }

  /** The wanderer's own things back. */
  giveBack(): void {
    if (!this.kept) return;
    Object.assign(this.save.character, this.kept);
    this.kept = null;
  }

  /** Marks the save dirty and schedules a debounced write (no-op if read-only). */
  markDirty(): void {
    if (this.readOnly || this.disposed) return;
    this.dirty = true;
    if (this.timer !== null) return;
    this.timer = this.schedule(() => {
      this.timer = null;
      this.flush();
    }, this.debounceMs);
  }

  /** Writes immediately if dirty, cancelling any pending debounced write. */
  flush(): boolean {
    if (this.timer !== null) {
      this.cancel(this.timer);
      this.timer = null;
    }
    if (this.readOnly || !this.dirty) return false;
    if (this.pendingBackup !== null) {
      // Retry the older version's backup before writing; never overwrite it while its backup fails.
      if (!this.store.backup(this.pendingBackup.reason, this.pendingBackup.raw, this.now())) return this.wrote(false);
      this.pendingBackup = null;
    }
    // Items lying about are capped on write as on read, so a long session cannot grow the save without bound.
    for (const [area, list] of Object.entries(this.save.world.drops))
      if (list.length > SAVE_DROPS_PER_AREA) this.save.world.drops[area] = list.slice(-SAVE_DROPS_PER_AREA);
    this.save.updatedAt = this.now();
    const ok = this.store.save(JSON.stringify(this.kept ? { ...this.save, character: { ...this.save.character, ...this.kept } } : this.save));
    if (ok) this.dirty = false;
    return this.wrote(ok);
  }

  /** Tells onWriteProblem when writes start failing or work again (SAVE-3), and passes the result on. */
  private wrote(ok: boolean): boolean {
    if (ok === this.failing) {
      this.failing = !ok;
      this.onWriteProblem?.(ok ? null : SAVE_WRITE_FAILED_NOTICE);
    }
    return ok;
  }

  /** Flushes any pending changes and prevents future scheduled writes. */
  dispose(): void {
    this.flush();
    this.disposed = true;
  }
}
