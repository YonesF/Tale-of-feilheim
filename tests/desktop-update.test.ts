import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { selectGame, digest, authenticate } = createRequire(import.meta.url)('../desktop/update.cjs');
const { publicKey, privateKey } = generateKeyPairSync('ed25519');

function setup(t: TestContext) {
  const home = mkdtempSync(join(tmpdir(), 'feilheim-test-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  return { home, version: '0.1.9', key: publicKey, bundled: 'bundled' };
}

function release(version = '0.1.10', path = 'bundle/run.js', data = 'gamemenu') {
  const files = [['index.html', 4, digest('game')], [path, 4, digest('menu')]];
  const body = JSON.stringify({ format: 1, version, files });
  const signature = sign(null, Buffer.from(body), privateKey).toString('base64');
  return async (url: string) => url.endsWith('.json') ? Buffer.from(JSON.stringify({ body, signature })) : Buffer.from(data);
}

test('first launch installs a newer signed game, available immediately and offline', async t => {
  const opts = setup(t);
  const urls: string[] = [];
  const game = await selectGame({ ...opts, get(url: string) { urls.push(url); return release()(url); } });
  assert.equal(readFileSync(join(game, 'bundle/run.js'), 'utf8'), 'menu');
  assert.deepEqual(urls, [
    'https://github.com/YonesF/YonesF-Tale-of-feilheim-releases/releases/latest/download/feilheim-update.json',
    'https://github.com/YonesF/YonesF-Tale-of-feilheim-releases/releases/download/v0.1.10/feilheim-0.1.10.bin',
  ]);
  assert.equal(await selectGame({ ...opts, get() { throw Error('offline'); } }), game);
  assert.equal(await selectGame({ ...opts, get: release('0.1.8') }), game);
  assert.equal(await selectGame({ ...opts, version: '0.2.0', online: false }), opts.bundled);
});

test('invalid key, unsafe paths, corrupt or incomplete downloads never become playable', async t => {
  const opts = setup(t);
  const key = generateKeyPairSync('ed25519').publicKey;
  assert.equal(await selectGame({ ...opts, key, get: release() }), opts.bundled);
  for (const get of [release('0.2.0', '../saves/x.js'), release('0.2.0', 'INDEX.html'),
    release('../bad'), release(undefined, undefined, 'game'), release(undefined, undefined, 'gamefail')]) {
    assert.equal(await selectGame({ ...opts, get }), opts.bundled);
  }
  assert.equal(await selectGame({ ...opts, online: false }), opts.bundled);
});

// Installed games judge an update by the list they were shipped with, so a new file type would strand them (T-167).
test('every file the game ships is of a type installed launchers accept', () => {
  const names = new Set<string>();
  for (const dir of ['public/art', 'public/licenses']) for (const f of readdirSync(dir)) names.add(f);
  for (const f of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
    if (!/\.(ts|css)$/.test(f)) continue;
    for (const m of readFileSync(join('src', f), 'utf8').matchAll(/(?:new URL\(|url\()['"]?(\.[^'"()$]+\.\w+)['"]?\s*(?:, import\.meta\.url)?\)/g)) names.add(m[1]!.split('/').at(-1)!);
  }
  // Browsers without WebM use the MP4; the desktop build leaves it out (vite.desktop.config.ts).
  names.delete('opening.mp4');
  // Workers are built into plain .js files.
  for (const name of ['land-worker.ts', 'clock.ts']) names.delete(name);
  assert.ok(names.has('guardian.txt') && names.size > 30, [...names].join(' '));
  const files = [...names, 'index.html'].map((name) => ['bundle/' + name, 1, digest('x')]).concat([['index.html', 1, digest('x')]]);
  for (const file of files) {
    const body = JSON.stringify({ format: 1, version: '1.0.0', files: [file, ...(file[0] === 'index.html' ? [] : [['index.html', 1, digest('x')]])] });
    const raw = Buffer.from(JSON.stringify({ body, signature: sign(null, Buffer.from(body), privateKey).toString('base64') }));
    assert.doesNotThrow(() => authenticate(raw, publicKey), String(file[0]));
  }
});

test('damaged cache falls back to the previous version and repairs on reconnect', async t => {
  const opts = setup(t);
  const old = await selectGame({ ...opts, get: release() });
  const next = await selectGame({ ...opts, get: release('1.0.0') });
  assert.notEqual(old, next);
  writeFileSync(join(next, 'index.html'), 'fake');
  assert.equal(await selectGame({ ...opts, online: false }), old);
  assert.equal(await selectGame({ ...opts, get: release('1.0.0') }), next);
  assert.equal(readFileSync(join(next, 'index.html'), 'utf8'), 'game');
});
