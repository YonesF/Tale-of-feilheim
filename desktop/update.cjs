'use strict';
// Only the main process checks GitHub. No credentials, page-supplied URLs or executable installers.
const fs = require('node:fs');
const path = require('node:path');
const { createHash, verify } = require('node:crypto');
const config = require('./updates.json');
const MAX = 128 * 1024 * 1024;
const LIMIT = 256 * 1024;
const MANIFEST = 'feilheim-update.json';
const versionPattern = /^(?:0|[1-9]\d{0,7})(?:\.(?:0|[1-9]\d{0,7})){2}$/;
const digest = data => createHash('sha256').update(data).digest('hex');
const payload = version => 'feilheim-' + version + '.bin';

function compare(a, b) {
  const [x, y, z] = a.split('.').map(Number);
  const [i, j, k] = b.split('.').map(Number);
  return x - i || y - j || z - k;
}

// The signed order, sizes and digests define the exact slices of one download.
function authenticate(raw, key) {
  if (raw.length > LIMIT) throw Error('Oversized manifest');
  const { body, signature } = JSON.parse(raw);
  if (!verify(null, Buffer.from(body), key, Buffer.from(signature, 'base64'))) throw Error('Invalid update signature');
  const { format, version, files, runtime } = JSON.parse(body);
  if (format !== 1 || typeof version !== 'string' || !versionPattern.test(version) || !Array.isArray(files))
    throw Error('Unsupported release');
  const names = new Set();
  let bytes = 0;
  for (const [name, size, hash] of files) {
    if (typeof name !== 'string' || !/^(?:[a-z0-9_-]+\/)*[a-z0-9_-][a-z0-9_.-]*\.(css|html|jpg|js|json|png|svg|txt|webm|webp|woff2)$/i.test(name)
        || /(?:^|\/)(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|\/)/i.test(name) || names.has(name.toLowerCase())
        || !Number.isSafeInteger(size) || size < 0 || size > MAX || !/^[a-f0-9]{64}$/.test(hash))
      throw Error('Invalid file in update');
    names.add(name.toLowerCase());
    bytes += size;
  }
  if (!names.has('index.html') || !bytes || bytes > MAX) throw Error('Incomplete or oversized release');
  return { version, files, bytes, runtime };
}

async function download(url, limit, progress) {
  const response = await fetch(url, { signal: AbortSignal.timeout(progress ? 120000 : 4500) });
  if (!response.ok) throw Error('GitHub HTTP ' + response.status);
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > limit) throw Error('Download too large');
    chunks.push(chunk);
    progress?.(size / limit);
  }
  return Buffer.concat(chunks);
}

function check(data, size, hash) {
  if (data.length !== size || digest(data) !== hash) throw Error('Damaged update file');
}

function cached(root, bundled, version, key, log, runtime) {
  if (fs.existsSync(root)) {
    const versions = fs.readdirSync(root).filter(v => versionPattern.test(v) && compare(v, version) > 0);
    for (const v of versions.sort((a, b) => compare(b, a))) {
      try {
        const dir = path.join(root, v);
        const game = path.join(dir, 'game');
        const info = authenticate(fs.readFileSync(path.join(dir, MANIFEST)), key);
        if (runtime && info.runtime && runtime.id !== info.runtime.id) continue;
        if (info.version !== v) throw Error('Wrong cache version');
        for (const [name, size, hash] of info.files) check(fs.readFileSync(path.join(game, name)), size, hash);
        return { game, version: v };
      } catch (error) { log('Skipping damaged ' + v + ': ' + error.message); }
    }
  }
  return { game: bundled, version };
}

function install(root, info, raw, data) {
  if (data.length !== info.bytes) throw Error('Interrupted download');
  fs.mkdirSync(root, { recursive: true });
  const stage = fs.mkdtempSync(path.join(root, '.partial-'));
  const dest = path.join(root, info.version);
  try {
    let offset = 0;
    for (const [name, size, hash] of info.files) {
      const file = path.join(stage, 'game', name);
      const slice = data.subarray(offset, offset + size);
      check(slice, size, hash);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, slice, { flag: 'wx' });
      offset += size;
    }
    fs.writeFileSync(path.join(stage, MANIFEST), raw);
    // A matching directory here failed verification above. Never overwrite a running game.
    if (fs.existsSync(dest)) fs.renameSync(dest, stage + '-damaged');
    fs.renameSync(stage, dest);
    return path.join(dest, 'game');
  } finally { fs.rmSync(stage, { recursive: true, force: true }); }
}

async function selectGame({ home, bundled, version, online = true, runtime, key = config.key, get = download,
  log = () => {}, progress = () => {} }) {
  const root = path.join(home, 'updates');
  const releases = 'https://github.com/' + config.repository + '/releases/';
  let current = { game: bundled, version };
  try {
    if (runtime?.resume()) return null;
    current = cached(root, bundled, version, key, log, runtime);
    if (!online) return current.game;
    const raw = await get(releases + 'latest/download/' + MANIFEST, LIMIT);
    const info = authenticate(raw, key);
    if (compare(info.version, current.version) <= 0) return current.game;
    if (runtime && await runtime.install(info, raw, releases, f => progress(f, true))) return null;
    progress(0);
    const data = await get(releases + 'download/v' + info.version + '/' + payload(info.version), info.bytes, progress);
    const game = install(root, info, raw, data);
    log('Installed game ' + info.version);
    // Keep the previous working release for offline recovery.
    try {
      for (const v of fs.readdirSync(root)) {
        if (versionPattern.test(v) && compare(v, current.version) < 0 && fs.existsSync(path.join(root, v, MANIFEST)))
          fs.rmSync(path.join(root, v), { recursive: true, force: true });
      }
    } catch (error) { log('Update cleanup deferred: ' + error.message); }
    return game;
  } catch (error) {
    log('Update unavailable: ' + error.message);
    return current.game;
  }
}

module.exports = { selectGame, authenticate, compare, digest, payload, MANIFEST, versionPattern };
