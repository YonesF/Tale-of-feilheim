/**
 * Tests for the desktop game's save files (T-130, D-110): desktop/store.cjs on a real folder. What a full disk, a virus
 * scanner or a power cut would do is played by a file system that fails when it is told to.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileStorage, type DesktopBridge } from '../src/scripts/desktop.ts';
import { SAVE_BACKUP_V2_KEY, SaveManager, createLocalStorageSaveStore, startOver } from '../src/game/systems/save.ts';

interface Files {
  load(): void;
  entries(): Record<string, string>;
  write(key: unknown, text: unknown): boolean;
  remove(key: string): void;
  flush(): boolean;
}
interface Options {
  fs?: unknown;
  log?: (line: string) => void;
  onTrouble?: (err: NodeJS.ErrnoException) => void;
}
const { SaveFiles } = createRequire(import.meta.url)('../desktop/store.cjs') as { SaveFiles: new (dir: string, options?: Options) => Files };

const KEY = 'yf:adventure';
const journey = (souls: number) => JSON.stringify({ version: 3, souls });

/** The folders of these tests. They go when the run ends: a text that a disk refused is still tried after its test. */
const folders: string[] = [];
process.on('exit', () => folders.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

function folder(): string {
  const dir = fs.mkdtempSync(join(tmpdir(), 'feiliheim-saves-'));
  folders.push(dir);
  return dir;
}

/** The save files of `dir`, read as at a start. */
function open(dir: string, options?: Options): Files {
  const files = new SaveFiles(dir, options);
  files.load();
  return files;
}

/** What the game saves to: the page's side over these files, as desktop/preload.cjs joins the two. */
const gameOver = (files: Files) =>
  createLocalStorageSaveStore(
    fileStorage({ saved: files.entries(), write: (key, text) => files.write(key, text), remove: (key) => files.remove(key) } as DesktopBridge),
  );

const read = (dir: string, name: string) => fs.readFileSync(join(dir, name), 'utf8');
const fault = (code: string) => Object.assign(new Error(code), { code });

/** Waits for the disk, which the background writes reach in their own time. */
async function until(what: string, ready: () => boolean): Promise<void> {
  for (const end = Date.now() + 5000; Date.now() < end; await new Promise((r) => setTimeout(r, 5))) if (ready()) return;
  assert.fail(`timed out: ${what}`);
}

/** The real file system, but `broken(step, path)` may throw before any step that opens, flushes, moves or reads a file. */
function flaky(broken: (step: 'open' | 'flush' | 'rename' | 'read', path: string) => void) {
  return {
    ...fs,
    openSync: (path: string, flags: string) => (broken('open', path), fs.openSync(path, flags)),
    fsyncSync: (fd: number) => (broken('flush', ''), fs.fsyncSync(fd)),
    renameSync: (from: string, to: string) => (broken('rename', from), fs.renameSync(from, to)),
    readFileSync: (path: string) => (broken('read', path), fs.readFileSync(path)),
    promises: {
      ...fs.promises,
      open: async (path: string, flags: string) => {
        broken('open', path);
        const file = await fs.promises.open(path, flags);
        const sync = file.sync.bind(file);
        return Object.assign(file, { sync: async () => (broken('flush', path), sync()) });
      },
    },
  };
}

test('a text is back at the next start, under its own key, in a file a person can find and read', () => {
  const dir = folder();
  const kept = 'yf:adventure:backup:replaced:2026-12-15T16:05:00.123Z';
  const files = open(join(dir, 'made on the way'));
  assert.equal(files.write(KEY, journey(1)), true);
  assert.equal(files.write(kept, 'Feilheim — “ᚠ” 🜂'), true);
  assert.equal(files.flush(), true);
  assert.deepEqual(fs.readdirSync(join(dir, 'made on the way')).sort(), [
    'adventure+backup+replaced+2026-12-15T16+05+00.123Z.json',
    'adventure.json',
  ]);
  assert.deepEqual(open(join(dir, 'made on the way')).entries(), { [KEY]: journey(1), [kept]: 'Feilheim — “ᚠ” 🜂' });
});

test('a new file is on the disk before write() says yes, and write() says no when it is not', () => {
  const dir = folder();
  let full = false;
  const files = open(dir, {
    fs: flaky((step) => {
      if (full && step === 'open') throw fault('ENOSPC');
    }),
  });
  assert.equal(files.write('yf:adventure:backup:v2', journey(1)), true);
  assert.equal(read(dir, 'adventure+backup+v2.json'), journey(1));
  full = true;
  assert.equal(files.write(KEY, journey(2)), false, 'the game must hear that its copy was not made');
  assert.deepEqual(fs.readdirSync(dir), ['adventure+backup+v2.json'], 'a failed write leaves nothing behind');
});

test('a new text that the disk refuses is not forgotten: flush() says no until the disk has taken it', async () => {
  const dir = folder();
  let full = true;
  const files = open(dir, {
    fs: flaky((step) => {
      if (full && step === 'open') throw fault('ENOSPC');
    }),
  });
  assert.equal(files.write(KEY, journey(1)), false);
  assert.equal(files.write(KEY, journey(2)), false);
  assert.deepEqual(files.entries(), { [KEY]: journey(2) }, 'a page that has to start again finds its journey');
  assert.equal(files.flush(), false, 'and a player who leaves is asked first');
  full = false;
  await until('the text', () => fs.existsSync(join(dir, 'adventure.json')));
  assert.equal(read(dir, 'adventure.json'), journey(2));
  assert.equal(files.write(KEY, journey(3)), true);
  assert.equal(files.flush(), true);
});

test('a copy of a journey that the disk refused is let go: nobody is asked about it, and it does not turn up later', async () => {
  const dir = folder();
  let full = false;
  const files = open(dir, {
    fs: flaky((step) => {
      if (full && step === 'open') throw fault('ENOSPC');
    }),
  });
  files.write(KEY, journey(1));
  full = true;
  assert.equal(files.write('yf:adventure:backup:replaced:2026-12-15T16:05:00.123Z', journey(1)), false);
  assert.equal(files.flush(), true, 'the journey itself is on the disk');
  full = false;
  await new Promise((r) => setTimeout(r, 400));
  assert.deepEqual(fs.readdirSync(dir), ['adventure.json']);
});

test('a journey begun on a full disk is the one that Continue finds, before and after there is room', async () => {
  const dir = folder();
  let full = true;
  const files = open(dir, {
    fs: flaky((step) => {
      if (full && step === 'open') throw fault('ENOSPC');
    }),
  });
  const game = gameOver(files);
  assert.equal(startOver(game, { cls: 'blade', hair: 'cropped', hairColour: 'ash', skin: 'fair', face: 'plain', cape: 'none', helm: false }), 'unwritable');
  const first = new SaveManager(game, { debounceMs: 60_000 });
  first.save.character.souls = 41;
  first.markDirty();
  assert.equal(first.flush(), false, 'the game hears that it is not safe yet');
  assert.equal(new SaveManager(game).save.character.souls, 41);
  full = false;
  await until('the journey', () => fs.existsSync(join(dir, 'adventure.json')));
  assert.equal(new SaveManager(game).save.character.souls, 41);
  assert.equal(new SaveManager(gameOver(open(dir))).save.character.souls, 41, 'and the next day');
});

test('an older journey waits for its copy, and a player who leaves before that is asked', async () => {
  const dir = folder();
  const older = JSON.stringify({ ...new SaveManager(gameOver(open(join(dir, 'other')))).save, version: 2 });
  fs.writeFileSync(join(dir, 'adventure.json'), older);
  let full = true;
  const files = open(dir, {
    fs: flaky((step) => {
      if (full && step === 'open') throw fault('ENOSPC');
    }),
  });
  const mgr = new SaveManager(gameOver(files), { debounceMs: 60_000 });
  assert.equal(mgr.loadResult.status, 'migrated');
  mgr.save.character.souls = 41;
  mgr.markDirty();
  assert.equal(mgr.flush(), false);
  assert.equal(files.flush(), false, 'something is not on the disk, so the window asks');
  assert.equal(read(dir, 'adventure.json'), older, 'never written over without its copy');
  // The page may have to start again meanwhile. A copy that only the window holds is no proof to it.
  const again = new SaveManager(gameOver(files), { debounceMs: 60_000 });
  again.markDirty();
  assert.equal(again.flush(), false);
  assert.equal(files.flush(), false);
  assert.equal(read(dir, 'adventure.json'), older);
  full = false;
  assert.equal(mgr.flush(), true);
  assert.equal(files.flush(), true);
  const next = open(dir).entries();
  assert.equal(next[SAVE_BACKUP_V2_KEY], older);
  assert.equal(JSON.parse(next[KEY]!).character.souls, 41);
});

test('a text is flushed to the disk before it takes the place of the one before', async () => {
  const dir = folder();
  const steps: string[] = [];
  const files = open(dir, { fs: flaky((step, path) => void (step !== 'read' && steps.push(path.endsWith('.json') ? 'set the old one aside' : step))) });
  const one = ['open', 'flush', 'set the old one aside', 'rename'];
  files.write(KEY, journey(1));
  assert.deepEqual(steps.splice(0), one, 'a new file');
  files.write(KEY, journey(2));
  await until('the second text', () => steps.length === 4 && read(dir, 'adventure.json') === journey(2));
  assert.deepEqual(steps.splice(0), one, 'in the background');
  files.write(KEY, journey(3));
  steps.splice(0);
  assert.equal(files.flush(), true);
  assert.deepEqual(steps, one, 'at the last moment');
});

test('a known file follows in the background with its newest text, and the one before stays as .bak', async () => {
  const dir = folder();
  let opened = 0;
  const files = open(dir, { fs: flaky((step) => void (step === 'open' && opened++)) });
  files.write(KEY, journey(0));
  for (let souls = 1; souls <= 50; souls++) assert.equal(files.write(KEY, journey(souls)), true);
  assert.equal(read(dir, 'adventure.json'), journey(0), 'write() waited for the disk');
  await until('the newest text', () => read(dir, 'adventure.json') === journey(50));
  assert.ok(opened <= 4, `50 texts in a row took ${opened} files`);
  files.write(KEY, journey(51));
  await until('the text after it', () => fs.existsSync(join(dir, 'adventure.json')) && read(dir, 'adventure.json') === journey(51));
  assert.equal(read(dir, 'adventure.json.bak'), journey(50));
  assert.equal(files.flush(), true);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['adventure.json', 'adventure.json.bak']);
});

test('flush() writes at once, and a background write that was under way does not bring the older text back', async () => {
  const dir = folder();
  const files = open(dir);
  files.write(KEY, journey(0));
  for (let souls = 1; souls <= 20; souls++) {
    files.write(KEY, journey(souls * 10));
    // At a different moment of the background write every time.
    for (let turn = 0; turn < souls % 7; turn++) await new Promise((r) => setImmediate(r));
    files.write(KEY, journey(souls * 10 + 1));
    assert.equal(files.flush(), true);
    for (let look = 0; look < 12; look++) {
      assert.equal(read(dir, 'adventure.json'), journey(souls * 10 + 1));
      await new Promise((r) => setTimeout(r, 1));
    }
  }
  await until('the temporary files to go', () => fs.readdirSync(dir).length === 2);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['adventure.json', 'adventure.json.bak']);
});

test('a damaged file is set aside and the .bak read in its place', () => {
  for (const damage of ['', '\0'.repeat(300), journey(2).slice(0, 12), Buffer.from([0x7b, 0xff, 0xfe, 0x7d])]) {
    const dir = folder();
    fs.writeFileSync(join(dir, 'adventure.json'), damage);
    fs.writeFileSync(join(dir, 'adventure.json.bak'), journey(1));
    const lines: string[] = [];
    const files = open(dir, { log: (line) => lines.push(line) });
    assert.deepEqual(files.entries(), { [KEY]: journey(1) });
    assert.equal(files.flush(), true);
    assert.equal(read(dir, 'adventure.json'), journey(1), 'the good text is the file again');
    const kept = fs.readdirSync(dir).filter((name) => name.startsWith('adventure.json.damaged-'));
    assert.equal(kept.length, 1);
    assert.deepEqual(fs.readFileSync(join(dir, kept[0])), Buffer.from(damage));
    assert.deepEqual(lines, ['adventure.json: damaged, read from its .bak']);
    // And the file that was set aside is never taken for a save.
    assert.deepEqual(open(dir).entries(), { [KEY]: journey(1) });
  }
});

test('a power cut between the two steps of a write costs that one text: the .bak is read', () => {
  // Before the first step the new text may be half there. Between the two it is whole, but nothing says how old it is.
  for (const left of [journey(8).slice(0, 5), journey(8)]) {
    const dir = folder();
    fs.writeFileSync(join(dir, 'adventure.json.bak'), journey(7));
    fs.writeFileSync(join(dir, 'adventure.json.3.tmp'), left);
    const files = open(dir);
    assert.deepEqual(files.entries(), { [KEY]: journey(7) });
    assert.equal(files.flush(), true);
    assert.equal(read(dir, 'adventure.json'), journey(7));
    assert.ok(!fs.existsSync(join(dir, 'adventure.json.3.tmp')));
  }
});

test('with no good copy at all the game gets what there is, so that it can say so, and nothing is written over', async () => {
  const cut = '{"version":3,';
  const cases: Array<[file: string | null, bak: string, text: string, line: string[]]> = [
    [cut, '', cut, []],
    [cut, '{"ver', cut, ['adventure.json: damaged, and its .bak is damaged']],
    [null, cut, cut, ['adventure.json: missing, and its .bak is damaged']],
    ['', cut, cut, ['adventure.json: damaged, and its .bak is damaged']],
  ];
  for (const [file, bak, text, line] of cases) {
    const dir = folder();
    if (file !== null) fs.writeFileSync(join(dir, 'adventure.json'), file);
    fs.writeFileSync(join(dir, 'adventure.json.bak'), bak);
    const lines: string[] = [];
    const files = open(dir, { log: (said) => lines.push(said) });
    assert.deepEqual(files.entries(), { [KEY]: text });
    assert.deepEqual(lines, line);
    if (file) assert.equal(read(dir, 'adventure.json'), file);
    // Two saves later the damaged .bak is still there, under another name.
    for (const souls of [1, 2]) assert.equal(files.write(KEY, journey(souls)) && files.flush(), true);
    const kept = fs.readdirSync(dir).filter((name) => name.startsWith('adventure.json.bak.damaged-'));
    assert.deepEqual(kept.map((name) => read(dir, name)), bak ? [bak] : []);
  }
  const empty = folder();
  fs.writeFileSync(join(empty, 'adventure.json'), '');
  assert.deepEqual(open(empty).entries(), {}, 'an empty file is no journey');
});

test('a file that holds anything but the game’s JSON counts as damaged, and only the sound key may hold a word', () => {
  for (const other of ['not a save', '   \r\n', 'off']) {
    const dir = folder();
    fs.writeFileSync(join(dir, 'adventure.json'), other);
    fs.writeFileSync(join(dir, 'adventure.json.bak'), journey(41));
    fs.writeFileSync(join(dir, 'sound.json'), 'off');
    fs.writeFileSync(join(dir, 'sound.json.bak'), 'on');
    assert.deepEqual(open(dir).entries(), { [KEY]: journey(41), 'yf:sound': 'off' });
    assert.deepEqual(fs.readdirSync(dir).filter((name) => name.startsWith('sound')), ['sound.json', 'sound.json.bak'], 'nothing was set aside');
  }
});

test('a folder that a player moved away is made again, with everything in it', async () => {
  const dir = join(folder(), 'saves');
  let full = false;
  const files = open(dir, {
    fs: flaky((step) => {
      if (full && step === 'open') throw fault('ENOSPC');
    }),
  });
  const all = (souls: number) => ({ [KEY]: journey(souls), 'yf:capes': '["ember"]' });
  for (const [key, text] of Object.entries(all(1))) assert.equal(files.write(key, text), true);
  // In the background…
  fs.renameSync(dir, `${dir} of Monday`);
  files.write(KEY, journey(2));
  const there = (name: string) => fs.existsSync(join(dir, name));
  await until('both files', () => there('adventure.json') && there('capes.json') && fs.readdirSync(dir).length === 2);
  assert.deepEqual(open(dir).entries(), all(2));
  // …and at the last moment, while a text still waits for its next try.
  full = true;
  files.write(KEY, journey(3));
  await new Promise((r) => setTimeout(r, 50));
  full = false;
  fs.renameSync(dir, `${dir} of Tuesday`);
  assert.equal(files.flush(), true);
  assert.deepEqual(open(dir).entries(), all(3));
  // One that was deleted stays away for as long as there is nothing new to keep.
  await until('the temporary files to go', () => !fs.readdirSync(dir).some((name) => name.endsWith('.tmp')));
  fs.rmSync(dir, { recursive: true });
  assert.equal(files.flush(), true);
  assert.equal(fs.existsSync(dir), false);
});

test('a save that was put back with a read-only mark does not stop the ones after it', () => {
  const dir = folder();
  fs.writeFileSync(join(dir, 'adventure.json'), journey(1));
  fs.chmodSync(join(dir, 'adventure.json'), 0o444);
  const files = open(dir);
  for (const souls of [2, 3, 4]) {
    files.write(KEY, journey(souls));
    assert.equal(files.flush(), true);
    assert.equal(read(dir, 'adventure.json'), journey(souls));
  }
});

test('a save that was put back with capitals in its name is the same save, as it is to Windows', { skip: process.platform !== 'win32' }, () => {
  const dir = folder();
  fs.writeFileSync(join(dir, 'Adventure.JSON'), journey(777));
  const files = open(dir);
  assert.deepEqual(files.entries(), { [KEY]: journey(777) });
  files.write(KEY, journey(778));
  assert.equal(files.flush(), true);
  assert.deepEqual([read(dir, 'adventure.json'), read(dir, 'adventure.json.bak')], [journey(778), journey(777)]);
});

test('a save that is there but cannot be read stops the start', () => {
  const dir = folder();
  fs.writeFileSync(join(dir, 'adventure.json'), journey(1));
  const held = flaky((step) => {
    if (step === 'read') throw fault('EBUSY');
  });
  assert.throws(() => open(dir, { fs: held }), { code: 'EBUSY' });
  assert.equal(read(dir, 'adventure.json'), journey(1));
});

test('a file that another program holds for a moment is tried again', () => {
  const dir = folder();
  let busy = 0;
  const files = open(dir, {
    fs: flaky((step) => {
      if (step === 'rename' && busy-- > 0) throw fault('EPERM');
    }),
  });
  busy = 3;
  assert.equal(files.write(KEY, journey(1)), true);
  assert.equal(read(dir, 'adventure.json'), journey(1));
});

test('a file that was held for too long does not take the patience from the next one', () => {
  const dir = folder();
  let busy = Infinity;
  const files = open(dir, {
    fs: flaky((step) => {
      if (step === 'rename' && busy-- > 0) throw fault('EPERM');
    }),
  });
  assert.equal(files.write('yf:opening', '{"version":1}'), false);
  busy = 3;
  assert.equal(files.write(KEY, journey(1)), true);
  assert.equal(read(dir, 'adventure.json'), journey(1));
});

test('a scanner that opens every new file for a moment keeps none from its place', async () => {
  const dir = folder();
  const told: unknown[] = [];
  const made = new Map<string, number>();
  const files = open(dir, {
    onTrouble: (err) => told.push(err.code),
    fs: flaky((step, path) => {
      if (step === 'open') made.set(path, performance.now());
      if (step === 'rename' && performance.now() - (made.get(path) ?? -Infinity) < 40) throw fault('EPERM');
    }),
  });
  assert.equal(files.write(KEY, journey(0)), true);
  for (let souls = 1; souls <= 5; souls++) {
    files.write(KEY, journey(souls));
    await until(`text ${souls}`, () => fs.existsSync(join(dir, 'adventure.json')) && read(dir, 'adventure.json') === journey(souls));
  }
  assert.equal(made.size, 6, 'one file for each text: a second one would only be scanned in its turn');
  assert.deepEqual(told, []);
});

test('a text that had to wait for a busy file never takes the place of a newer one, or of a save that was deleted', async () => {
  const dir = folder();
  let busy = false;
  let misses = 0;
  const files = open(dir, {
    fs: flaky((step, path) => {
      if (!busy || step !== 'rename' || !path.endsWith('.tmp')) return;
      misses++;
      throw fault('EBUSY');
    }),
  });
  /** A text whose file is busy at the first try, and free again after it. */
  const held = async (souls: number) => {
    [busy, misses] = [true, 0];
    files.write(KEY, journey(souls));
    await until('the first try', () => misses > 0);
    busy = false;
  };
  const settled = () => until('the temporary files to go', () => !fs.readdirSync(dir).some((name) => name.endsWith('.tmp')));
  files.write(KEY, journey(1));
  await held(2);
  files.write(KEY, journey(3));
  assert.equal(files.flush(), true);
  await settled();
  assert.equal(read(dir, 'adventure.json'), journey(3));
  await held(4);
  files.remove(KEY);
  await settled();
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('a write that keeps failing is told at the third miss, tried again for as long as it takes, and then kept', async (t) => {
  const dir = folder();
  let full = false;
  const told: Array<string | undefined> = [];
  const files = open(dir, {
    onTrouble: (err) => told.push(err.code),
    fs: flaky((step) => {
      if (full && step === 'open') throw fault('ENOSPC');
    }),
  });
  files.write(KEY, journey(1));
  full = true;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const settle = async () => {
    for (let turn = 0; turn < 20; turn++) await new Promise((r) => setImmediate(r));
  };
  assert.equal(files.write(KEY, journey(2)), true);
  await settle();
  t.mock.timers.tick(250);
  await settle();
  assert.deepEqual(told, [], 'two misses are nothing to worry the player with');
  t.mock.timers.tick(1000);
  await settle();
  assert.deepEqual(told, ['ENOSPC']);
  assert.equal(read(dir, 'adventure.json'), journey(1), 'the last good text is untouched');
  for (let again = 0; again < 5; again++) {
    t.mock.timers.tick(5000);
    await settle();
  }
  assert.deepEqual(told, ['ENOSPC'], 'and it is told once');
  full = false;
  t.mock.timers.tick(5000);
  t.mock.timers.reset();
  await until('the text after the disk had room again', () => fs.existsSync(join(dir, 'adventure.json')) && read(dir, 'adventure.json') === journey(2));
});

test('flush() says when something is still only in memory', () => {
  const dir = folder();
  let full = false;
  const files = open(dir, {
    fs: flaky((step) => {
      if (full && step === 'open') throw fault('ENOSPC');
    }),
  });
  files.write(KEY, journey(1));
  full = true;
  files.write(KEY, journey(2));
  assert.equal(files.flush(), false);
  full = false;
  assert.equal(files.flush(), true);
  assert.equal(read(dir, 'adventure.json'), journey(2));
});

test('flush() is patient, even a moment after a write that failed', () => {
  const dir = folder();
  let busy = 0;
  const files = open(dir, {
    fs: flaky((step) => {
      if (step === 'rename' && busy-- > 0) throw fault('EPERM');
    }),
  });
  files.write(KEY, journey(1));
  busy = Infinity;
  assert.equal(files.write('yf:sound', 'off'), false);
  files.write(KEY, journey(2));
  busy = 3;
  assert.equal(files.flush(), true, 'it may be the last chance');
  assert.equal(read(dir, 'adventure.json'), journey(2));
});

test('remove() takes the .bak along, so the text does not come back', async () => {
  const dir = folder();
  const files = open(dir);
  files.write(KEY, journey(1));
  files.write(KEY, journey(2));
  files.flush();
  /** The save's files. A background write that was under way clears its temporary one away in its own time. */
  const left = () => fs.readdirSync(dir).filter((name) => !name.endsWith('.tmp'));
  assert.equal(left().length, 2);
  // A save that a player put back may be marked read-only.
  for (const name of left()) fs.chmodSync(join(dir, name), 0o444);
  files.remove(KEY);
  files.remove('yf:never-there');
  assert.deepEqual(left(), []);
  // And once more while a text is on its way to the disk.
  files.write(KEY, journey(3));
  files.write(KEY, journey(4));
  files.remove(KEY);
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(left(), []);
  await until('the last temporary file to go', () => fs.readdirSync(dir).length === 0);
  assert.deepEqual(open(dir).entries(), {});
});

test('only the game’s own keys and texts are kept, and none can name another folder', () => {
  const dir = folder();
  const files = open(dir);
  const refused: Array<[unknown, unknown]> = [
    ['adventure', 'x'],
    ['yf:', 'x'],
    ['yf:../../elsewhere', 'x'],
    ['yf:..\\elsewhere', 'x'],
    ['yf:a/b', 'x'],
    ['yf:a+b', 'x'],
    ['yf:a b', 'x'],
    [`yf:${'a'.repeat(121)}`, 'x'],
    [7, 'x'],
    [KEY, { version: 3 }],
    [KEY, null],
    [KEY, 'x'.repeat(32 * 1024 * 1024 + 1)],
  ];
  for (const [key, text] of refused) assert.equal(files.write(key, text), false, String(key).slice(0, 30));
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('files that are not saves are left where they are', () => {
  const dir = folder();
  fs.writeFileSync(join(dir, 'notes.txt'), 'mine');
  fs.writeFileSync(join(dir, 'a copy of adventure.json'), journey(9));
  for (const unpacked of ['old', 'adventure-old.json']) fs.mkdirSync(join(dir, unpacked));
  assert.deepEqual(open(dir).entries(), {});
  assert.deepEqual(fs.readdirSync(dir).sort(), ['a copy of adventure.json', 'adventure-old.json', 'notes.txt', 'old']);
});
