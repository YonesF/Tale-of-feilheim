/**
 * Tests for the save (D-016, T-003; v2 in T-056): v0 -> v1 -> v2 migration, backups, corrupted and
 * newer-version protection, storage error safety, debounced writes and round trips.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CORRUPTED_SAVE_BACKUP_FAILED_NOTICE,
  CORRUPTED_SAVE_NOTICE,
  CURRENT_SAVE_VERSION,
  NEWER_SAVE_NOTICE,
  SAVE_BACKUP_CORRUPTED_PREFIX,
  SAVE_BACKUP_REPLACED_PREFIX,
  SAVE_BACKUP_V0_KEY,
  SAVE_BACKUP_V1_KEY,
  SAVE_BACKUPS_KEPT,
  SAVE_DROPS_PER_AREA,
  SAVE_HOTBAR_SLOTS,
  cleanBag,
  cleanWorld,
  pruneBackups,
  SAVE_DEBOUNCE_MS,
  SAVE_KEY,
  SaveManager,
  createLocalStorageSaveStore,
  loadSave,
  migrate,
  parseSave,
  emptyBag,
  type Save,
  type StorageLike,
} from '../src/game/systems/save.ts';

/** In-memory StorageLike that records every write for assertions. */
function makeMemoryStorage(initial: Record<string, string> = {}): StorageLike & {
  data: Map<string, string>;
  writes: Array<{ key: string; value: string }>;
} {
  const data = new Map<string, string>(Object.entries(initial));
  const writes: Array<{ key: string; value: string }> = [];
  return {
    data,
    writes,
    getItem(key: string): string | null {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
      writes.push({ key, value });
    },
  };
}

/** Deterministic fake timer queue for testing debounce without wall-clock sleeps. */
function makeFakeClock() {
  let nextId = 1;
  const tasks = new Map<number, { fn: () => void; ms: number }>();
  return {
    tasks,
    schedule(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
      const id = nextId++;
      tasks.set(id, { fn, ms });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    cancel(handle: ReturnType<typeof setTimeout>): void {
      tasks.delete(handle as unknown as number);
    },
    runAll(): void {
      const pending = [...tasks.entries()];
      tasks.clear();
      for (const [, task] of pending) task.fn();
    },
  };
}

test('an empty version 0 save migrates to the current version with defaults and keeps a backup', () => {
  const rawV0 = '{}';
  const mem = makeMemoryStorage({ [SAVE_KEY]: rawV0 });
  const store = createLocalStorageSaveStore(mem);
  const now = '2026-12-07T18:00:00.000Z';

  const result = loadSave(store, now);

  assert.equal(result.status, 'migrated');
  assert.equal(result.fromVersion, 0);
  assert.equal(result.readOnly, false);
  assert.equal(result.notice, null);
  assert.equal(result.backedUp, true);
  assert.deepEqual(result.save, {
    version: 2,
    createdAt: now,
    updatedAt: now,
    progress: {
      chests: [],
      read: [],
      flags: {
        guardian: false,
        ossuary: false,
        aurelheimEntered: false,
        aurelheimCompleted: false,
      },
      gathered: [],
    },
    character: {
      relics: [],
      souls: 0,
      bag: emptyBag(),
    },
    world: { edits: {}, drops: {} },
  });
  assert.equal(mem.data.get(SAVE_BACKUP_V0_KEY), rawV0);
  assert.deepEqual(JSON.parse(mem.data.get(SAVE_KEY)!), result.save);
});

test('a partial version 0 save keeps its fields and fills missing ones with defaults', () => {
  const rawV0 = JSON.stringify({
    chests: ['secret'],
    souls: 19,
    guardian: true,
  });
  const mem = makeMemoryStorage({ [SAVE_KEY]: rawV0 });
  const store = createLocalStorageSaveStore(mem);
  const now = '2026-12-07T18:01:00.000Z';

  const result = loadSave(store, now);

  assert.equal(result.status, 'migrated');
  assert.deepEqual(result.save.progress.chests, ['secret']);
  assert.deepEqual(result.save.progress.read, []);
  assert.deepEqual(result.save.progress.flags, {
    guardian: true,
    ossuary: false,
    aurelheimEntered: false,
    aurelheimCompleted: false,
  });
  assert.deepEqual(result.save.character, { relics: [], souls: 19, bag: emptyBag() });
  assert.equal(mem.data.get(SAVE_BACKUP_V0_KEY), rawV0);
});

test('a full version 0 save migrates every field and preserves the first v0 backup on reload', () => {
  const rawV0 = JSON.stringify({
    chests: ['secret', 'hill', 'relic1'],
    read: ['m1', 'tablet-1'],
    relics: ['emberheart', 'bloodstone', 'phantom-sigil'],
    souls: 145,
    guardian: true,
    ossuary: true,
    aurelheimEntered: true,
    aurelheimCompleted: true,
  });
  const mem = makeMemoryStorage({ [SAVE_KEY]: rawV0 });
  const store = createLocalStorageSaveStore(mem);
  const t1 = '2026-12-07T18:02:00.000Z';

  const first = loadSave(store, t1);
  assert.equal(first.status, 'migrated');
  assert.equal(first.backedUp, true);
  assert.deepEqual(first.save, {
    version: 2,
    createdAt: t1,
    updatedAt: t1,
    progress: {
      chests: ['secret', 'hill', 'relic1'],
      read: ['m1', 'tablet-1'],
      flags: {
        guardian: true,
        ossuary: true,
        aurelheimEntered: true,
        aurelheimCompleted: true,
      },
      gathered: [],
    },
    character: {
      relics: ['emberheart', 'bloodstone', 'phantom-sigil'],
      souls: 145,
      bag: emptyBag(),
    },
    world: { edits: {}, drops: {} },
  });
  assert.equal(mem.data.get(SAVE_BACKUP_V0_KEY), rawV0);

  // Loading again reads the migrated v1 directly without re-migrating or altering the v0 backup.
  const writesBeforeReload = mem.writes.length;
  const second = loadSave(store, '2026-12-07T18:05:00.000Z');
  assert.equal(second.status, 'ok');
  assert.deepEqual(second.save, first.save);
  assert.equal(mem.writes.length, writesBeforeReload);
  assert.equal(mem.data.get(SAVE_BACKUP_V0_KEY), rawV0);
});

test('a corrupted save is backed up under a timestamped key, starts a fresh save and resumes saving', () => {
  const cases = ['{not valid json', '[]', 'null', JSON.stringify({ version: 1, progress: 'bad' })];

  for (const [i, rawBad] of cases.entries()) {
    const t1 = `2026-12-07T18:0${i}:00.000Z`;
    const t2 = `2026-12-07T18:0${i}:30.000Z`;
    const mem = makeMemoryStorage({ [SAVE_KEY]: rawBad });
    const store = createLocalStorageSaveStore(mem);
    const clock = makeFakeClock();
    let now = t1;
    const mgr = new SaveManager(store, { now: () => now, schedule: clock.schedule, cancel: clock.cancel });

    assert.equal(mgr.loadResult.status, 'corrupted', `expected corrupted for ${rawBad}`);
    assert.equal(mgr.readOnly, false);
    assert.equal(mgr.notice, CORRUPTED_SAVE_NOTICE);
    assert.equal(mgr.loadResult.backedUp, true);

    const backupKey = `${SAVE_BACKUP_CORRUPTED_PREFIX}${t1}`;
    assert.equal(mem.data.get(backupKey), rawBad);
    const freshStored = JSON.parse(mem.data.get(SAVE_KEY)!) as Save;
    assert.equal(freshStored.version, CURRENT_SAVE_VERSION);
    assert.equal(freshStored.character.souls, 0);

    // Reloading without progress sees the fresh v1 save and does NOT create another backup.
    const backupCountBeforeReload = [...mem.data.keys()].filter((k) =>
      k.startsWith(SAVE_BACKUP_CORRUPTED_PREFIX),
    ).length;
    const reload = new SaveManager(store, { now: () => t2, schedule: clock.schedule, cancel: clock.cancel });
    assert.equal(reload.loadResult.status, 'ok');
    assert.equal(reload.notice, null);
    assert.equal(
      [...mem.data.keys()].filter((k) => k.startsWith(SAVE_BACKUP_CORRUPTED_PREFIX)).length,
      backupCountBeforeReload,
    );

    // Subsequent progress saves normally.
    now = t2;
    mgr.save.character.souls += 10;
    mgr.markDirty();
    clock.runAll();
    assert.equal((JSON.parse(mem.data.get(SAVE_KEY)!) as Save).character.souls, 10);
    assert.equal(mem.data.get(backupKey), rawBad);
  }

  // A second corruption at a later timestamp writes a separate key and never overwrites the earlier copy.
  const tFirst = '2026-12-07T18:10:00.000Z';
  const tSecond = '2026-12-07T18:11:00.000Z';
  const mem = makeMemoryStorage({ [SAVE_KEY]: '{corrupt-1' });
  const store = createLocalStorageSaveStore(mem);
  loadSave(store, tFirst);
  mem.data.set(SAVE_KEY, '{corrupt-2');
  loadSave(store, tSecond);
  assert.equal(mem.data.get(`${SAVE_BACKUP_CORRUPTED_PREFIX}${tFirst}`), '{corrupt-1');
  assert.equal(mem.data.get(`${SAVE_BACKUP_CORRUPTED_PREFIX}${tSecond}`), '{corrupt-2');
});

test('a corrupted save stays read-only if its backup cannot be written', () => {
  const rawBad = '{cannot-back-me-up';
  const stored = new Map<string, string>([[SAVE_KEY, rawBad]]);
  let saveKeyWrites = 0;
  const failingBackupStorage: StorageLike = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => {
      if (key.startsWith(SAVE_BACKUP_CORRUPTED_PREFIX)) throw new Error('QuotaExceededError');
      if (key === SAVE_KEY) saveKeyWrites++;
      stored.set(key, value);
    },
  };
  const clock = makeFakeClock();
  const mgr = new SaveManager(createLocalStorageSaveStore(failingBackupStorage), {
    now: () => '2026-12-07T18:12:00.000Z',
    schedule: clock.schedule,
    cancel: clock.cancel,
  });

  assert.equal(mgr.loadResult.status, 'corrupted');
  assert.equal(mgr.loadResult.backedUp, false);
  assert.equal(mgr.readOnly, true);
  assert.equal(mgr.notice, CORRUPTED_SAVE_BACKUP_FAILED_NOTICE);
  assert.equal(stored.get(SAVE_KEY), rawBad);

  mgr.save.character.souls += 5;
  mgr.markDirty();
  clock.runAll();
  assert.equal(mgr.flush(), false);
  mgr.dispose();

  assert.equal(saveKeyWrites, 0);
  assert.equal(stored.get(SAVE_KEY), rawBad);
});

test('a save from a newer version is left untouched and never overwritten', () => {
  const rawFuture = JSON.stringify({
    version: CURRENT_SAVE_VERSION + 1,
    createdAt: '2027-01-01T00:00:00.000Z',
    updatedAt: '2027-01-01T00:00:00.000Z',
    futureField: ['keep-me'],
  });
  const mem = makeMemoryStorage({ [SAVE_KEY]: rawFuture });
  const store = createLocalStorageSaveStore(mem);
  const clock = makeFakeClock();
  const mgr = new SaveManager(store, { schedule: clock.schedule, cancel: clock.cancel });

  assert.equal(mgr.loadResult.status, 'newer-version');
  assert.equal(mgr.loadResult.foundVersion, CURRENT_SAVE_VERSION + 1);
  assert.equal(mgr.readOnly, true);
  assert.equal(mgr.notice, NEWER_SAVE_NOTICE);
  assert.equal(mgr.loadResult.backedUp, false);
  assert.equal(mem.writes.length, 0);

  mgr.save.character.souls = 99;
  mgr.markDirty();
  clock.runAll();
  assert.equal(mgr.flush(), false);
  mgr.dispose();

  assert.equal(mem.writes.length, 0);
  assert.equal(mem.data.get(SAVE_KEY), rawFuture);
  assert.equal(mem.data.has(SAVE_BACKUP_V0_KEY), false);
  assert.equal([...mem.data.keys()].some((k) => k.startsWith(SAVE_BACKUP_CORRUPTED_PREFIX)), false);
});

test('saving and reloading a fresh save round-trips every field cleanly', () => {
  const mem = makeMemoryStorage();
  const store = createLocalStorageSaveStore(mem);
  let timestamp = '2026-12-07T18:10:00.000Z';
  const clock = makeFakeClock();

  const writer = new SaveManager(store, {
    now: () => timestamp,
    schedule: clock.schedule,
    cancel: clock.cancel,
  });
  assert.equal(writer.loadResult.status, 'fresh');

  writer.save.progress.chests.push('secret', 'relic2');
  writer.save.progress.read.push('m1', 't2');
  writer.save.progress.flags.guardian = true;
  writer.save.progress.flags.ossuary = true;
  writer.save.progress.flags.aurelheimEntered = true;
  writer.save.progress.flags.aurelheimCompleted = true;
  writer.save.character.relics.push('emberheart', 'wanderers-grace');
  writer.save.character.souls = 77;

  timestamp = '2026-12-07T18:12:34.000Z';
  writer.markDirty();
  assert.equal(writer.flush(), true);

  const reader = new SaveManager(store, {
    now: () => '2026-12-07T18:20:00.000Z',
    schedule: clock.schedule,
    cancel: clock.cancel,
  });
  assert.equal(reader.loadResult.status, 'ok');
  assert.equal(reader.readOnly, false);
  assert.equal(reader.notice, null);
  const expected: Save = {
    version: 2,
    createdAt: '2026-12-07T18:10:00.000Z',
    updatedAt: '2026-12-07T18:12:34.000Z',
    progress: {
      chests: ['secret', 'relic2'],
      read: ['m1', 't2'],
      flags: {
        guardian: true,
        ossuary: true,
        aurelheimEntered: true,
        aurelheimCompleted: true,
      },
      gathered: [],
    },
    character: {
      relics: ['emberheart', 'wanderers-grace'],
      souls: 77,
      bag: emptyBag(),
    },
    world: { edits: {}, drops: {} },
  };
  assert.deepEqual(reader.save, expected);
});

test('debounced writes coalesce rapid updates into one write and flush immediately when requested', () => {
  const mem = makeMemoryStorage();
  const store = createLocalStorageSaveStore(mem);
  const clock = makeFakeClock();
  const mgr = new SaveManager(store, { schedule: clock.schedule, cancel: clock.cancel });

  // Simulate 20 rapid soul pickups within a single frame/burst.
  for (let i = 0; i < 20; i++) {
    mgr.save.character.souls++;
    mgr.markDirty();
  }
  assert.equal(mem.writes.length, 0);
  assert.equal(clock.tasks.size, 1);
  assert.equal([...clock.tasks.values()][0].ms, SAVE_DEBOUNCE_MS);

  // Firing the single scheduled timer persists all 20 souls in one write.
  clock.runAll();
  assert.equal(mem.writes.length, 1);
  assert.equal((JSON.parse(mem.data.get(SAVE_KEY)!) as Save).character.souls, 20);

  // Flushing when clean does nothing.
  assert.equal(mgr.flush(), false);
  assert.equal(mem.writes.length, 1);

  // An immediate flush (area change, exit, visibilitychange, pagehide) cancels the pending timer and writes once.
  mgr.save.character.souls += 5;
  mgr.markDirty();
  assert.equal(clock.tasks.size, 1);
  assert.equal(mgr.flush(), true);
  assert.equal(clock.tasks.size, 0);
  assert.equal(mem.writes.length, 2);
  assert.equal((JSON.parse(mem.data.get(SAVE_KEY)!) as Save).character.souls, 25);

  // dispose() flushes pending changes and ignores any later markDirty() calls.
  mgr.save.character.souls += 3;
  mgr.markDirty();
  mgr.dispose();
  assert.equal(mem.writes.length, 3);
  assert.equal((JSON.parse(mem.data.get(SAVE_KEY)!) as Save).character.souls, 28);
  mgr.save.character.souls += 1;
  mgr.markDirty();
  assert.equal(clock.tasks.size, 0);
});

test('storage errors never throw and a failed v0 backup never overwrites the original v0 save', () => {
  const throwingStorage: StorageLike = {
    getItem() {
      throw new Error('SecurityError');
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
  };
  const throwingStore = createLocalStorageSaveStore(throwingStorage);
  assert.equal(throwingStore.load(), null);
  assert.equal(throwingStore.save('{}'), false);
  assert.equal(throwingStore.backup('v0', '{}'), false);
  const mgr = new SaveManager(throwingStore);
  assert.equal(mgr.loadResult.status, 'fresh');
  mgr.save.character.souls = 4;
  mgr.markDirty();
  assert.equal(mgr.flush(), false);
  mgr.dispose();

  // Through SaveManager: if the v0 backup fails on load, SaveManager retries it before any write
  // and skips writing v1 while the backup still fails, then writes once the backup succeeds.
  const rawV0 = JSON.stringify({ souls: 33, guardian: true });
  const stored = new Map<string, string>([[SAVE_KEY, rawV0]]);
  let failV0Backup = true;
  let backupAttempts = 0;
  let saveWrites = 0;
  const flakyStorage: StorageLike = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => {
      if (key === SAVE_BACKUP_V0_KEY) {
        backupAttempts++;
        if (failV0Backup) throw new Error('QuotaExceededError');
      }
      if (key === SAVE_KEY) saveWrites++;
      stored.set(key, value);
    },
  };
  const clock = makeFakeClock();
  const guardedMgr = new SaveManager(createLocalStorageSaveStore(flakyStorage), {
    now: () => '2026-12-07T18:30:00.000Z',
    schedule: clock.schedule,
    cancel: clock.cancel,
  });

  assert.equal(guardedMgr.loadResult.status, 'migrated');
  assert.equal(guardedMgr.loadResult.backedUp, false);
  assert.equal(backupAttempts, 1);
  assert.equal(saveWrites, 0);
  assert.equal(stored.get(SAVE_KEY), rawV0);

  // Debounced write and explicit flush both retry backup and skip overwriting v0 while it fails.
  guardedMgr.save.character.souls = 40;
  guardedMgr.markDirty();
  clock.runAll();
  assert.equal(backupAttempts, 2);
  assert.equal(saveWrites, 0);
  assert.equal(stored.get(SAVE_KEY), rawV0);

  assert.equal(guardedMgr.flush(), false);
  assert.equal(backupAttempts, 3);
  assert.equal(saveWrites, 0);
  assert.equal(stored.get(SAVE_KEY), rawV0);

  // Once storage accepts the backup, the next flush backs up v0 and upgrades yf:adventure to v1.
  failV0Backup = false;
  assert.equal(guardedMgr.flush(), true);
  assert.equal(backupAttempts, 4);
  assert.equal(saveWrites, 1);
  assert.equal(stored.get(SAVE_BACKUP_V0_KEY), rawV0);
  const upgraded = JSON.parse(stored.get(SAVE_KEY)!) as Save;
  assert.equal(upgraded.version, CURRENT_SAVE_VERSION);
  assert.equal(upgraded.character.souls, 40);
  assert.equal(upgraded.progress.flags.guardian, true);

  // migrate() rejects non-objects and newer versions directly.
  assert.throws(() => migrate(null));
  assert.throws(() => migrate({ version: CURRENT_SAVE_VERSION + 1 }));
});

/** A StorageLike with localStorage's key(), length and removeItem(), so backups can be pruned. */
function makeFullStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
  };
}

const V1_TEXT = JSON.stringify({
  version: 1,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
  progress: { chests: ['secret'], read: ['m1'], flags: { guardian: true, ossuary: false, aurelheimEntered: true, aurelheimCompleted: false } },
  character: { relics: ['emberheart'], souls: 12, look: { cls: 'wind', hair: 'long', hairColour: 'ash', skin: 'fair', face: 'plain', cape: 'none', helm: false } },
});

test('a v1 save upgrades to v2 with an empty bag and an unchanged world, kept once under backup:v1 (T-056)', () => {
  const mem = makeMemoryStorage({ [SAVE_KEY]: V1_TEXT, [SAVE_BACKUP_V0_KEY]: '{"souls":1}' });
  const now = '2026-12-12T09:00:00.000Z';
  const r = loadSave(createLocalStorageSaveStore(mem), now);
  assert.equal(r.status, 'migrated');
  assert.equal(r.fromVersion, 1);
  assert.equal(r.backedUp, true);
  assert.equal(mem.data.get(SAVE_BACKUP_V1_KEY), V1_TEXT);
  assert.equal(mem.data.get(SAVE_BACKUP_V0_KEY), '{"souls":1}', 'the v0 copy is left alone; before T-056 the v1 text was filed as v0');
  const v1 = JSON.parse(V1_TEXT);
  assert.deepEqual(r.save, {
    ...v1,
    version: 2,
    progress: { ...v1.progress, gathered: [] },
    character: { ...v1.character, bag: { counts: [], hotbar: Array(SAVE_HOTBAR_SLOTS).fill(null), selected: 0 } },
    world: { edits: {}, drops: {} },
  });
  assert.deepEqual(JSON.parse(mem.data.get(SAVE_KEY)!), r.save);
  // A v0 save still upgrades through v1 to v2 and is filed under v0.
  const mem0 = makeMemoryStorage({ [SAVE_KEY]: '{"souls":5}' });
  const r0 = loadSave(createLocalStorageSaveStore(mem0), now);
  assert.equal(r0.save.version, 2);
  assert.equal(mem0.data.get(SAVE_BACKUP_V0_KEY), '{"souls":5}');
  assert.equal(mem0.data.has(SAVE_BACKUP_V1_KEY), false);
});

test('a failed v1 backup leaves the v1 save untouched until a retry succeeds (T-056)', () => {
  const stored = new Map<string, string>([[SAVE_KEY, V1_TEXT]]);
  let fail = true;
  const flaky: StorageLike = {
    getItem: (k) => stored.get(k) ?? null,
    setItem: (k, v) => {
      if (k === SAVE_BACKUP_V1_KEY && fail) throw new Error('QuotaExceededError');
      stored.set(k, v);
    },
  };
  const clock = makeFakeClock();
  const mgr = new SaveManager(createLocalStorageSaveStore(flaky), { now: () => '2026-12-12T09:00:00.000Z', schedule: clock.schedule, cancel: clock.cancel });
  assert.equal(mgr.loadResult.status, 'migrated');
  assert.deepEqual(mgr.loadResult.pendingBackup, { reason: 'v1', raw: V1_TEXT });
  mgr.save.character.souls = 13;
  mgr.markDirty();
  assert.equal(mgr.flush(), false);
  assert.equal(stored.get(SAVE_KEY), V1_TEXT);
  fail = false;
  assert.equal(mgr.flush(), true);
  assert.equal(stored.get(SAVE_BACKUP_V1_KEY), V1_TEXT);
  assert.equal(JSON.parse(stored.get(SAVE_KEY)!).version, 2);
});

test('a v2 save round-trips the bag, the forage gathered, the edits and the items lying about (T-056)', () => {
  const mem = makeMemoryStorage();
  const store = createLocalStorageSaveStore(mem);
  const clock = makeFakeClock();
  const writer = new SaveManager(store, { now: () => '2026-12-12T09:00:00.000Z', schedule: clock.schedule, cancel: clock.cancel });
  // The game copies its live bag and drops in just before each write.
  const bag = { counts: [['stone', 12], ['pick', 1]] as Array<[string, number]>, hotbar: ['stone', 'pick', null, null, null, null, null, null, null], selected: 1 };
  writer.beforeWrite = () => {
    writer.save.character.bag = bag;
    writer.save.progress.gathered = ['well:40,160'];
    writer.save.world.drops = { well: [['soil', 320, 96]] };
  };
  writer.save.world.edits = { well: { '1,0': 'deadbeef|3,2.' } };
  writer.markDirty();
  assert.equal(writer.flush(), true);
  const reader = new SaveManager(store, { now: () => '2026-12-12T10:00:00.000Z', schedule: clock.schedule, cancel: clock.cancel });
  assert.equal(reader.loadResult.status, 'ok');
  assert.deepEqual(reader.save.character.bag, bag);
  assert.deepEqual(reader.save.progress.gathered, ['well:40,160']);
  assert.deepEqual(reader.save.world, { edits: { well: { '1,0': 'deadbeef|3,2.' } }, drops: { well: [['soil', 320, 96]] } });
});

test('a v2 save with a damaged bag or world is cleaned field by field, not thrown away (T-056)', () => {
  assert.deepEqual(
    cleanBag({ counts: [['stone', 5.7], ['stone', 2], ['soil', 0], [3, 4], 'x', ['pick', 1]], hotbar: ['pick', 'pick', 'soil', 'stone', 7], selected: 42 }),
    { counts: [['stone', 5], ['pick', 1]], hotbar: ['pick', null, null, 'stone', null, null, null, null, null], selected: SAVE_HOTBAR_SLOTS - 1 },
  );
  assert.deepEqual(cleanBag('nope'), { counts: [], hotbar: Array(SAVE_HOTBAR_SLOTS).fill(null), selected: 0 });
  const many = Array.from({ length: SAVE_DROPS_PER_AREA + 5 }, (_, i) => ['stone', i, 0]);
  const w = cleanWorld({ edits: { well: { '0,0': 'a|1,1.', 'x,y': 'a', '1,1': 7 }, kingdom: 'bad' }, drops: { well: [...many, ['soil', 'x', 1]] } });
  assert.deepEqual(w.edits, { well: { '0,0': 'a|1,1.' } });
  assert.equal(w.drops.well.length, SAVE_DROPS_PER_AREA);
  assert.deepEqual(w.drops.well[0], ['stone', 5, 0], 'the newest are kept');
  // Only the root's shape decides corruption, as in v1.
  const ok = parseSave(JSON.stringify({ version: 2, progress: {}, character: { bag: 'x' }, world: { edits: 3 } }));
  assert.equal(ok.status, 'ok');
  assert.equal(parseSave(JSON.stringify({ version: 2, progress: {}, character: {}, world: 'flat' })).status, 'corrupted');
  assert.equal(parseSave(JSON.stringify({ version: 3, progress: {}, character: {} })).status, 'newer-version');
});

test('timestamped backups are pruned to the newest few of each kind; the v0 and v1 copies stay (T-056)', () => {
  const s = makeFullStorage({ [SAVE_BACKUP_V0_KEY]: 'v0', [SAVE_BACKUP_V1_KEY]: 'v1', [SAVE_KEY]: 'live' });
  const store = createLocalStorageSaveStore(s);
  for (let i = 0; i < 6; i++) {
    assert.equal(store.backup('replaced', `r${i}`, `2026-12-12T09:0${i}:00.000Z`), true);
    assert.equal(store.backup('corrupted', `c${i}`, `2026-12-12T09:0${i}:00.000Z`), true);
  }
  const of = (p: string) => [...s.data.keys()].filter((k) => k.startsWith(p)).sort();
  assert.equal(of(SAVE_BACKUP_REPLACED_PREFIX).length, SAVE_BACKUPS_KEPT);
  assert.equal(of(SAVE_BACKUP_CORRUPTED_PREFIX).length, SAVE_BACKUPS_KEPT);
  assert.equal(s.data.get(of(SAVE_BACKUP_REPLACED_PREFIX)[0]), 'r3');
  assert.equal(s.data.get(SAVE_BACKUP_V0_KEY), 'v0');
  assert.equal(s.data.get(SAVE_BACKUP_V1_KEY), 'v1');
  assert.equal(s.data.get(SAVE_KEY), 'live');
  // A storage without key()/removeItem() is left as it is.
  assert.equal(pruneBackups(makeMemoryStorage(), SAVE_BACKUP_REPLACED_PREFIX), 0);
});

test('items lying about are capped to the newest few per area when written, not only when read (T-056)', () => {
  const mem = makeMemoryStorage();
  const clock = makeFakeClock();
  const mgr = new SaveManager(createLocalStorageSaveStore(mem), { now: () => '2026-12-12T09:00:00.000Z', schedule: clock.schedule, cancel: clock.cancel });
  mgr.beforeWrite = () => {
    mgr.save.world.drops = { well: Array.from({ length: SAVE_DROPS_PER_AREA + 50 }, (_, i): [string, number, number] => ['stone', i, 0]) };
  };
  mgr.markDirty();
  assert.equal(mgr.flush(), true);
  const stored = JSON.parse(mem.data.get(SAVE_KEY)!) as Save;
  assert.equal(stored.world.drops.well.length, SAVE_DROPS_PER_AREA);
  assert.deepEqual(stored.world.drops.well[0], ['stone', 50, 0]);
});
