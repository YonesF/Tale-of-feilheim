'use strict';
// Keep the extracted original intact. Even a read-only installation can launch a newer signed copy.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const { pipeline } = require('node:stream/promises');
const { authenticate, compare, digest, MANIFEST, versionPattern } = require('./update.cjs');

const NAME = 'Tale of Feiliheim';
const MAX = 512 * 1024 * 1024;
const HASH = /^[a-f0-9]{64}$/;
const archive = version => 'Tale-of-Feiliheim-' + version + '-windows.zip';
const executable = dir => path.join(dir, NAME, NAME + '.exe');

// Ignore the release number and renderer assets when deciding whether a full download is needed.
function identity(app, electron) {
  const shell = fs.readdirSync(app).filter(name => name.endsWith('.cjs') || name === 'updates.json').sort();
  return digest(JSON.stringify([electron, ...shell.map(name => [name, digest(fs.readFileSync(path.join(app, name)))])]));
}

// Cover the exact collection of files, including DLLs and preload code, before each handoff.
function fingerprint(root) {
  const entries = [];
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  function walk(dir) {
    for (const name of fs.readdirSync(dir).sort()) {
      const file = path.join(dir, name);
      const stat = fs.lstatSync(file);
      if (stat.isSymbolicLink()) throw Error('Unexpected runtime link');
      if (stat.isDirectory()) { walk(file); continue; }
      if (!stat.isFile()) throw Error('Unexpected runtime entry');
      const hash = createHash('sha256');
      const fd = fs.openSync(file, 'r');
      try {
        let count;
        while ((count = fs.readSync(fd, buffer)) > 0) hash.update(buffer.subarray(0, count));
      } finally { fs.closeSync(fd); }
      entries.push([path.relative(root, file).replaceAll('\\', '/'), hash.digest('hex')]);
    }
  }
  walk(root);
  return digest(JSON.stringify(entries));
}

async function fetchArchive(url, file, runtime, progress) {
  const response = await fetch(url, { signal: AbortSignal.timeout(600000) });
  if (!response.ok) throw Error('Runtime HTTP ' + response.status);
  await verifyStream(response.body, file, runtime, progress);
}

async function verifyStream(source, file, runtime, progress) {
  let bytes = 0;
  const hash = createHash('sha256');
  await pipeline(source, async function* (chunks) {
    for await (const chunk of chunks) {
      bytes += chunk.length;
      if (bytes > runtime.bytes) throw Error('Oversized runtime');
      hash.update(chunk);
      progress(bytes / runtime.bytes);
      yield chunk;
    }
  }, fs.createWriteStream(file, { flags: 'wx' }));
  if (bytes !== runtime.bytes || hash.digest('hex') !== runtime.sha256) throw Error('Damaged runtime download');
}

function unpack(dir) {
  return new Promise((resolve, reject) => {
    const tar = path.join(process.env.SystemRoot, 'System32', 'tar.exe');
    const child = spawn(tar, ['-xf', 'download.zip'], { cwd: dir, windowsHide: true, stdio: 'ignore' });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve() : reject(Error('Runtime extraction failed')));
  });
}

function check(dir, info) {
  if (fs.lstatSync(dir).isSymbolicLink() || fs.lstatSync(path.join(dir, NAME)).isSymbolicLink() ||
      !fs.existsSync(executable(dir)) || fingerprint(path.join(dir, NAME)) !== info.runtime.tree)
    throw Error('Damaged runtime installation');
}

function runtimeManager({ home, version, id, key, log, launch, download = fetchArchive }) {
  const root = path.join(home, 'runtimes');
  const pending = dir => path.join(dir, 'starting');
  const versions = () => fs.existsSync(root) ? fs.readdirSync(root).filter(v => versionPattern.test(v))
    .sort((a, b) => compare(b, a)) : [];

  function handoff(dir) {
    fs.writeFileSync(pending(dir), '', { flag: 'wx' });
    launch(executable(dir));
    return true;
  }

  function resume() {
    for (const v of versions()) {
      if (compare(v, version) <= 0) break;
      const dir = path.join(root, v);
      if (fs.existsSync(pending(dir))) continue;
      try {
        const info = authenticate(fs.readFileSync(path.join(dir, MANIFEST)), key);
        if (info.version !== v || !info.runtime) continue;
        check(dir, info);
        return handoff(dir);
      } catch (error) { log('Skipping runtime ' + v + ': ' + error.message); }
    }
    return false;
  }

  async function install(info, raw, base, progress) {
    const { runtime, version: next } = info;
    if (!runtime || runtime.id === id) return false;
    if (!HASH.test(runtime.id) || !HASH.test(runtime.tree) || !HASH.test(runtime.sha256) ||
        !Number.isSafeInteger(runtime.bytes) || runtime.bytes < 1 || runtime.bytes > MAX ||
        !versionPattern.test(next) || compare(next, version) <= 0) throw Error('Invalid runtime release');
    const dest = path.join(root, next);
    if (fs.existsSync(pending(dest))) throw Error('Previous runtime launch failed');
    fs.mkdirSync(root, { recursive: true });
    const stage = fs.mkdtempSync(path.join(root, '.partial-'));
    try {
      progress(0);
      const zip = path.join(stage, 'download.zip');
      await download(base + 'download/v' + next + '/' + archive(next), zip, runtime, progress);
      await unpack(stage);
      fs.unlinkSync(zip);
      check(stage, info);
      fs.writeFileSync(path.join(stage, MANIFEST), raw);
      if (fs.existsSync(dest)) fs.renameSync(dest, stage + '-damaged');
      fs.renameSync(stage, dest);
      return handoff(dest);
    } finally { fs.rmSync(stage, { recursive: true, force: true }); }
  }

  function ready(exe) {
    const dir = path.join(root, version);
    if (exe !== executable(dir)) return;
    fs.rmSync(pending(dir), { force: true });
    // Retain one earlier installation for recovery, plus the original portable game.
    const older = versions().filter(v => compare(v, version) < 0);
    for (const v of older.slice(1)) {
      const old = path.join(root, v);
      if (fs.existsSync(path.join(old, MANIFEST))) fs.rmSync(old, { recursive: true, force: true });
    }
  }
  return { id, resume, install, ready };
}

module.exports = { archive, identity, fingerprint, runtimeManager, verifyStream };
