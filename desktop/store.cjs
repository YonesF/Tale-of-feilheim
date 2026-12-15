'use strict';
/**
 * The desktop game's save files (T-130, D-110): one readable file for each text the game stores, `yf:adventure` in
 * adventure.json. Plain Node, no Electron, so tests/desktop-store.test.ts runs it against a real folder.
 *
 *  - No file is ever half written. A text goes to a temporary file, is flushed to the disk, and then takes the place of
 *    the old file, which stays beside it as .bak. Cut off at any moment, the file or its .bak is whole.
 *  - A new file is on the disk before write() says yes: the game asks for a copy of a journey before it writes over
 *    that journey (startOver() in src/game/systems/save.ts). A known file follows in the background, its newest text
 *    only, so play never waits for the disk.
 *  - No text is forgotten. One that the disk will not take is tried again until it does, and flush() says no till then.
 *    Only a refused copy of a journey about to be replaced is let go, because the game then leaves that journey alone.
 *  - Nothing that cannot be read is written over. A damaged file is set aside and its .bak read instead. A file that
 *    another program holds makes load() throw, so the game never starts as if there were no journey.
 */
const nodeFs = require('node:fs');
const path = require('node:path');
const { isUtf8 } = require('node:buffer');

const PREFIX = 'yf:';
/** What the game may store under: letters, digits and `: . _ -`, so a key can never name another folder. */
const KEY = /^yf:[A-Za-z0-9:._-]{1,120}$/;
/** The one key whose text is a plain word, `off`. Every other text is JSON. */
const PLAIN = 'yf:sound';
/** The copies that the game makes before it changes or replaces a journey. One that is there is proof to it (save.ts). */
const COPY = /:backup:/;
/** Those it makes before it replaces one. Refused such a copy, it leaves the journey as it is. */
const LET_GO = /:backup:(replaced|corrupted):/;
/** The most characters in one text: many times a long journey's save. */
const MAX_CHARS = 32 * 1024 * 1024;
/** What Windows answers while another program, such as a virus scanner, has the file open for a moment. */
const BUSY = new Set(['EPERM', 'EACCES', 'EBUSY']);
/** A busy file is tried again after each of these waits (ms)… */
const PATIENCE = [15, 30, 60, 120, 240, 500, 1000];
/** …but a page that stands still until its new file is there waits for the first few only. */
const BRIEF = PATIENCE.slice(0, 5);
/** A background write that failed is tried again after these waits (ms), the last one for as long as it takes. */
const BACKOFF = [250, 1000, 5000];

/** Windows forbids `:` in a file's name and no key holds a `+`, so the two names map onto each other exactly. */
const nameOf = (key) => `${key.slice(PREFIX.length).replaceAll(':', '+')}.json`;
const keyOf = (name) => PREFIX + name.slice(0, -'.json'.length).replaceAll('+', ':');

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const sleepSync = (ms) => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** Runs `work`, again after each wait while the file is busy. Any other error, or one wait too many, is thrown. */
function patiently(work, waits = PATIENCE) {
  for (const ms of waits) {
    try {
      return work();
    } catch (err) {
      if (!BUSY.has(err.code)) throw err;
      sleepSync(ms);
    }
  }
  return work();
}

/** Whether a file's bytes are a text the game wrote. A crash or a failing disk leaves an empty file, zeros or half a JSON. */
function isSound(key, bytes, text) {
  if (!text.trim() || text.includes('\0') || !isUtf8(bytes)) return false;
  if (key === PLAIN) return true;
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

class SaveFiles {
  #dir;
  #fs;
  #log;
  #onTrouble;
  /** By key: the text, its revision, the revision the disk has, and whether the disk ever had one (`known`). */
  #entries = new Map();
  #count = 0;

  /** `onTrouble(err)` hears of a file whose background write keeps failing. `fs` is replaced only by the tests. */
  constructor(dir, { fs = nodeFs, log = () => {}, onTrouble = () => {} } = {}) {
    this.#dir = dir;
    this.#fs = fs;
    this.#log = log;
    this.#onTrouble = onTrouble;
  }

  /** Reads the folder, making it when there is none. Throws when a file is there and cannot be read. */
  load() {
    this.#entries.clear();
    patiently(() => this.#fs.mkdirSync(this.#dir, { recursive: true }));
    const names = new Set();
    for (const found of this.#fs.readdirSync(this.#dir)) {
      // To Windows Adventure.json is adventure.json, and a player may have put a save back under that name. Only the names
      // of copies, which hold a `+`, have capitals of their own.
      const name = found.includes('+') ? found : found.toLowerCase();
      // What a write left when it was cut off. The text before it is whole, in the file or its .bak.
      if (name.endsWith('.tmp')) this.#discard(path.join(this.#dir, name));
      else names.add(name.replace(/\.bak$/, ''));
    }
    for (const name of names) {
      const key = keyOf(name);
      if (!name.endsWith('.json') || !KEY.test(key)) continue;
      const file = path.join(this.#dir, name);
      const own = this.#read(key, file);
      const before = own?.sound ? null : this.#read(key, `${file}.bak`);
      const wrong = own ? 'damaged' : 'missing';
      if (before?.sound) {
        this.#log(`${name}: ${wrong}, read from its .bak`);
        if (own) this.#setAside(file);
        this.#entries.set(key, { text: before.text, rev: 1, disk: 0, known: true });
        continue;
      }
      if (before?.text) {
        this.#log(`${name}: ${wrong}, and its .bak is damaged`);
        this.#setAside(`${file}.bak`);
      }
      // With no good copy the game gets what there is. It says so, and keeps a copy before it starts afresh (save.ts).
      const text = own?.text || before?.text;
      if (text) this.#entries.set(key, { text, rev: 1, disk: 1, known: true });
    }
    for (const [key, entry] of this.#entries) this.#work(key, entry);
  }

  /** Every text by its key, the ones that the disk has not taken yet as well, but of the copies only those it has. */
  entries() {
    const there = [...this.#entries].filter(([key, entry]) => entry.known || !COPY.test(key));
    return Object.fromEntries(there.map(([key, entry]) => [key, entry.text]));
  }

  /** Keeps a text. False when it is not one of the game's, or when a new file is not on the disk yet. */
  write(key, text) {
    if (typeof key !== 'string' || typeof text !== 'string' || !KEY.test(key) || text.length > MAX_CHARS) return false;
    const before = this.#entries.get(key);
    const entry = before ?? { text, rev: 1, disk: 0, known: false };
    if (!before) this.#entries.set(key, entry);
    else if (entry.text !== text) {
      entry.text = text;
      entry.rev++;
    }
    // The page waits for a busy disk once. After that the waiting is done in the background.
    if (!entry.known && this.#writeNow(key, entry, before ? [] : BRIEF) && LET_GO.test(key)) this.#entries.delete(key);
    this.#work(key, entry);
    return entry.known;
  }

  remove(key) {
    if (!this.#entries.delete(key)) return;
    const file = this.#file(key);
    // The .bak goes first: left alone, it would bring the text back at the next start.
    for (const gone of [`${file}.bak`, file]) {
      try {
        patiently(() => this.#unlink(gone), BRIEF);
      } catch (err) {
        this.#log(`${path.basename(gone)}: not removed (${err.code ?? err.message})`);
      }
    }
  }

  /** Puts on the disk, now, whatever is still only in memory. True when the disk has everything. */
  flush() {
    if (this.#due().length) this.#mend();
    let waits = PATIENCE;
    for (const [key, entry] of this.#due()) {
      const err = this.#writeNow(key, entry, waits);
      if (!err) continue;
      this.#log(`${nameOf(key)}: not written (${err.code ?? err.message})`);
      waits = []; // one file that will not go says enough about the disk: the others are tried without waiting
    }
    return this.#due().length === 0;
  }

  #file(key) {
    return path.join(this.#dir, nameOf(key));
  }

  /** A name no other file has, from this run or from one before. */
  #temp(file) {
    return `${file}.${process.pid}-${++this.#count}.tmp`;
  }

  #due() {
    return [...this.#entries].filter(([, entry]) => entry.disk < entry.rev);
  }

  /** The file's text and whether it is sound, or null when there is no such file. */
  #read(key, file) {
    const bytes = patiently(() => {
      try {
        return this.#fs.readFileSync(file);
      } catch (err) {
        if (err.code === 'ENOENT' || err.code === 'EISDIR') return null;
        throw err;
      }
    });
    if (!bytes) return null;
    const text = bytes.toString('utf8').replace(/^\uFEFF/, '');
    return { text, sound: isSound(key, bytes, text) };
  }

  #setAside(file) {
    const kept = `${file}.damaged-${new Date().toISOString().replace(/[:.]/g, '')}`;
    try {
      patiently(() => this.#fs.renameSync(file, kept));
    } catch (err) {
      this.#log(`${path.basename(file)}: not set aside (${err.code ?? err.message})`);
    }
  }

  /** Takes a file away, if there is one. Electron's rmSync() would wait on a busy file by itself and leave a read-only one. */
  #unlink(file) {
    try {
      this.#fs.unlinkSync(file);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }

  #discard(file) {
    try {
      this.#unlink(file);
    } catch {
      /* a leftover is harmless, and the next start tries again */
    }
  }

  /** A player may move the folder away while the game is open. It is made again, and everything goes into the new one. */
  #mend() {
    try {
      if (!this.#fs.mkdirSync(this.#dir, { recursive: true })) return;
    } catch {
      return; // opening a file in it says why
    }
    this.#log('the saves folder was gone, and was made again');
    for (const [key, entry] of this.#entries) {
      entry.disk = 0;
      this.#work(key, entry);
    }
  }

  /** The new text takes the file's place, and the old one becomes the .bak. Between the two steps, load() finds the .bak. */
  #swap(temp, file) {
    const bak = `${file}.bak`;
    try {
      this.#fs.renameSync(file, bak);
    } catch (err) {
      if (err.code === 'EPERM') this.#unlock(bak);
      if (err.code !== 'ENOENT') throw err;
    }
    this.#fs.renameSync(temp, file);
  }

  /** A save that a player put back may be marked read-only, and so is the .bak it became. Windows replaces no such file. */
  #unlock(bak) {
    try {
      this.#fs.chmodSync(bak, 0o666);
    } catch {
      /* it was something else, and the next try will tell */
    }
  }

  /** Writes a text while the game waits. Returns what went wrong, or null. */
  #writeNow(key, entry, waits) {
    this.#mend();
    const file = this.#file(key);
    const temp = this.#temp(file);
    try {
      // Nobody can be holding a file that is new, so a folder that refuses it is not waited for.
      const fd = this.#fs.openSync(temp, 'w');
      try {
        this.#fs.writeFileSync(fd, entry.text);
        this.#fs.fsyncSync(fd);
      } finally {
        this.#fs.closeSync(fd);
      }
      patiently(() => this.#swap(temp, file), waits);
      entry.disk = entry.rev;
      entry.known = true;
      return null;
    } catch (err) {
      this.#discard(temp);
      return err;
    }
  }

  async #writeSoon(key, entry) {
    this.#mend();
    const { text, rev } = entry;
    const file = this.#file(key);
    const temp = this.#temp(file);
    try {
      const out = await this.#fs.promises.open(temp, 'w');
      try {
        await out.writeFile(text);
        await out.sync();
      } finally {
        await out.close();
      }
      for (const ms of [...PATIENCE, 0]) {
        // While the disk was busy, flush() may have written this text or a newer one, or remove() taken it away. The swap
        // itself waits for nothing, so neither can happen halfway through it.
        if (this.#entries.get(key) !== entry || entry.disk >= rev) return this.#discard(temp);
        try {
          this.#swap(temp, file);
          entry.disk = rev;
          entry.known = true;
          return;
        } catch (err) {
          if (!ms || !BUSY.has(err.code)) throw err;
        }
        // A scanner has the new file open. The same one is tried again: another would only be scanned in its turn.
        await sleep(ms);
      }
    } catch (err) {
      this.#discard(temp);
      throw err;
    }
  }

  /** Writes a key's newest text in the background, until the disk has it. */
  async #work(key, entry) {
    if (entry.working) return;
    entry.working = true;
    try {
      for (let misses = 0; this.#entries.get(key) === entry && entry.disk < entry.rev; ) {
        try {
          await this.#writeSoon(key, entry);
          misses = 0;
        } catch (err) {
          if (misses === 0) this.#log(`${nameOf(key)}: not written yet (${err.code ?? err.message})`);
          if (misses === BACKOFF.length - 1) this.#onTrouble(err);
          // unref: a disk that never recovers must not keep the program alive once everything else in it has ended.
          await new Promise((again) => setTimeout(again, BACKOFF[Math.min(misses, BACKOFF.length - 1)]).unref());
          misses++;
        }
      }
    } finally {
      // Nothing waits between the last look at the text and this, so no write() can slip in between and be forgotten.
      entry.working = false;
    }
  }
}

module.exports = { SaveFiles };
