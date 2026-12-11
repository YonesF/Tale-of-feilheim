/**
 * Save v1 persistence (D-016, T-003): schema, v0 -> v1 migration, storage
 * adapter, backups and debounced writes.
 *
 * T-044 added the optional `character.look`: absent until a character is made on the "Start your adventure"
 * screen, dropped when it is not a record, and cleaned field by field otherwise (`cleanLook()`).
 *
 * T-047 added `startOver()`: New game on the main menu backs up the stored journey before it writes a new one.
 *
 * Pure TypeScript with no top-level browser globals so Node tests can import
 * and exercise it directly. Storage access never throws.
 */

import { cleanLook, type HeroLook } from '../data/looks.ts';

export const CURRENT_SAVE_VERSION = 1;
export const SAVE_KEY = 'yf:adventure';
export const SAVE_BACKUP_V0_KEY = 'yf:adventure:backup:v0';
export const SAVE_BACKUP_CORRUPTED_PREFIX = 'yf:adventure:backup:corrupted:';
export const SAVE_BACKUP_REPLACED_PREFIX = 'yf:adventure:backup:replaced:';
/** Minimum delay before a debounced write flushes to storage (at most once per second). */
export const SAVE_DEBOUNCE_MS = 1000;

export const CORRUPTED_SAVE_NOTICE =
  'Your saved progress could not be read. A copy was kept and a new save was started.';
export const CORRUPTED_SAVE_BACKUP_FAILED_NOTICE =
  'Your saved progress could not be read. A backup could not be written, so your save was left untouched and progress in this session will not be saved.';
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

export type BackupReason = 'v0' | 'corrupted' | 'replaced';

/** Minimal key-value storage subset matching localStorage (injectable for tests). */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Storage boundary for the adventure save. Backed by localStorage today;
 * replaceable by filesystem or Steam Cloud later without touching game logic.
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
  save: SaveV1;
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
  /** Raw legacy v0 string kept for retry if the initial v0 backup failed. */
  pendingV0BackupRaw?: string;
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

/** Creates a fresh, empty Save v1 with ISO timestamps. */
export function emptySave(now = new Date().toISOString()): SaveV1 {
  return {
    version: CURRENT_SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    progress: {
      chests: [],
      read: [],
      flags: makeFlags(),
    },
    character: {
      relics: [],
      souls: 0,
    },
  };
}

/** Upgrades a version 0 save object into Save v1, preserving every field. */
function migrateV0ToV1(raw: Record<string, unknown>, now: string): SaveV1 {
  return {
    version: CURRENT_SAVE_VERSION,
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

/** Validates and normalises a parsed v1 object, returning null if its shape is corrupt. */
function normalizeV1(raw: Record<string, unknown>, now: string): SaveV1 | null {
  if (!isRecord(raw.progress) || !isRecord(raw.character)) return null;
  const { progress, character } = raw;
  if (progress.chests !== undefined && !Array.isArray(progress.chests)) return null;
  if (progress.read !== undefined && !Array.isArray(progress.read)) return null;
  if (progress.flags !== undefined && !isRecord(progress.flags)) return null;
  if (character.relics !== undefined && !Array.isArray(character.relics)) return null;
  if (character.souls !== undefined && (typeof character.souls !== 'number' || !Number.isFinite(character.souls))) return null;

  const createdAt = cleanIsoDate(raw.createdAt, now);
  const updatedAt = cleanIsoDate(raw.updatedAt, createdAt);
  return {
    version: CURRENT_SAVE_VERSION,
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

/**
 * Migrates any parsed save object up to CURRENT_SAVE_VERSION step by step.
 * Throws if the object is not a valid save or is from a newer version than supported.
 */
export function migrate(raw: unknown, now = new Date().toISOString()): SaveV1 {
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
 * - On first v0 -> v1 migration, backs up the untouched v0 text before persisting v1.
 *   If the backup fails, v0 is left untouched and pendingV0BackupRaw is set so SaveManager
 *   retries the backup before any write.
 * - On corrupted data, backs up the untouched raw text under a timestamped key; if that
 *   backup succeeds, immediately writes a fresh v1 save so saving resumes normally. If the
 *   backup fails, stays read-only so the unreadable save is left untouched.
 * - On a newer version, leaves storage completely untouched and marks the session read-only.
 */
export function loadSave(store: SaveStore, now = new Date().toISOString()): SaveLoadResult {
  const raw = store.load();
  const result = parseSave(raw, now);

  if (result.status === 'migrated' && raw !== null) {
    const backedUp = store.backup('v0', raw, now);
    result.backedUp = backedUp;
    // Never overwrite the original v0 save unless its backup is safely stored.
    if (backedUp) {
      store.save(JSON.stringify(result.save));
    } else {
      result.pendingV0BackupRaw = raw;
    }
  } else if (result.status === 'corrupted' && raw !== null) {
    const backedUp = store.backup('corrupted', raw, now);
    result.backedUp = backedUp;
    if (backedUp) {
      // Backup is safe: replace the unreadable value with a fresh v1 save so later visits save normally.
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
 * Creates a SaveStore backed by localStorage (or an injected StorageLike).
 * Every method catches storage errors (private mode, disabled storage, quota)
 * so save access never throws.
 */
export function createLocalStorageSaveStore(storage?: StorageLike): SaveStore {
  const resolveStorage = (): StorageLike | null => {
    if (storage) return storage;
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
      const key =
        reason === 'v0'
          ? SAVE_BACKUP_V0_KEY
          : `${reason === 'replaced' ? SAVE_BACKUP_REPLACED_PREFIX : SAVE_BACKUP_CORRUPTED_PREFIX}${timestamp ?? new Date().toISOString()}`;
      try {
        // Keep the first untouched v0 copy permanently once recorded.
        if (reason === 'v0' && s.getItem(key) !== null) return true;
        s.setItem(key, raw);
        return true;
      } catch {
        /* backup failed (storage full or disabled): caller avoids overwriting */
        return false;
      }
    },
  };
}

/**
 * What New game did (T-047, D-037): `started` wrote the new journey; `unwritable` had nothing to replace and
 * storage cannot write, so the game keeps the look in memory; `kept` changed nothing, because the stored journey
 * could not be backed up or the new one could not be written.
 */
export type StartOverResult = 'started' | 'unwritable' | 'kept';

/**
 * New game on the main menu: copies the stored text (any version, readable or not) under a timestamped
 * `replaced` backup key, then writes a fresh Save v1 carrying the chosen look. It never overwrites a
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
 * Owns the live SaveV1 instance for a play session, coalescing writes to at most
 * once per debounceMs and flushing immediately on area changes, exit and page hide.
 */
export class SaveManager {
  readonly loadResult: SaveLoadResult;
  readonly save: SaveV1;
  readonly readOnly: boolean;
  readonly notice: string | null;

  private store: SaveStore;
  private debounceMs: number;
  private now: () => string;
  private schedule: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  private cancel: (handle: ReturnType<typeof setTimeout>) => void;
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private pendingV0Backup: string | null = null;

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
    this.pendingV0Backup = this.loadResult.pendingV0BackupRaw ?? null;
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
    if (this.pendingV0Backup !== null) {
      // Retry the v0 backup before writing; never overwrite the v0 save while backup fails.
      if (!this.store.backup('v0', this.pendingV0Backup, this.now())) return false;
      this.pendingV0Backup = null;
    }
    this.save.updatedAt = this.now();
    const ok = this.store.save(JSON.stringify(this.save));
    if (ok) this.dirty = false;
    return ok;
  }

  /** Flushes any pending changes and prevents future scheduled writes. */
  dispose(): void {
    this.flush();
    this.disposed = true;
  }
}
