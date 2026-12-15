import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';

const require = createRequire(import.meta.url);
const { fingerprint, identity, runtimeManager, verifyStream } = require('../desktop/runtime.cjs');
const { selectGame, digest, MANIFEST } = require('../desktop/update.cjs');
const { publicKey, privateKey } = generateKeyPairSync('ed25519');

function fixture(t: TestContext) {
  const home = mkdtempSync(join(tmpdir(), 'feilheim-runtime-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const dir = join(home, 'runtimes', '0.1.6');
  const root = join(dir, 'Tale of Feiliheim');
  mkdirSync(root, { recursive: true });
  const exe = join(root, 'Tale of Feiliheim.exe');
  writeFileSync(exe, 'example');
  const runtime = { id: digest('new'), bytes: 3, sha256: digest('zip'), tree: fingerprint(root) };
  const body = JSON.stringify({ format: 1, version: '0.1.6', files: [['index.html', 4, digest('game')]], runtime });
  const signature = sign(null, Buffer.from(body), privateKey).toString('base64');
  const raw = Buffer.from(JSON.stringify({ body, signature }));
  writeFileSync(join(dir, MANIFEST), raw);
  const launched: string[] = [];
  const options = { home, version: '0.1.5', key: publicKey, id: digest('old'), log() {},
    launch: (file: string) => launched.push(file) };
  return { home, root, dir, exe, launched, options, raw, runtime };
}

test('runtime identity changes for Electron and launcher edits but ignores release number and game assets', t => {
  const { root } = fixture(t);
  const id = identity(root, '45.7.0');
  writeFileSync(join(root, 'package.json'), '{}');
  writeFileSync(join(root, 'index.html'), 'new renderer');
  assert.equal(identity(root, '45.7.0'), id);
  assert.notEqual(identity(root, '45.8.0'), id);
  writeFileSync(join(root, 'main.cjs'), 'new launcher');
  assert.notEqual(identity(root, '45.7.0'), id);
});

test('offline handoff requires the signed file tree and a failed launch cannot loop', t => {
  const { root, exe, launched, options } = fixture(t);
  const old = runtimeManager(options);
  assert.equal(old.resume(), true);
  assert.deepEqual(launched, [exe]);
  assert.equal(old.resume(), false);
  const current = runtimeManager({ ...options, version: '0.1.6' });
  current.ready(exe);
  assert.equal(current.resume(), false);
  writeFileSync(join(root, 'extra.dll'), 'unexpected');
  assert.equal(old.resume(), false);
  rmSync(join(root, 'extra.dll'));
  assert.equal(old.resume(), true);
  current.ready(exe);
  writeFileSync(exe, 'changed');
  assert.equal(old.resume(), false);
});

test('a runtime download failure keeps the old game and a matching shell downloads only game data', async t => {
  const { dir, raw, options, runtime } = fixture(t);
  rmSync(dir, { recursive: true });
  const opts = { ...options, bundled: 'original', get: async (url: string) => url.endsWith('.json') ? raw : Buffer.from('game') };
  let attempts = 0;
  const manager = runtimeManager({ ...options, download: async () => { attempts++; throw Error('offline'); } });
  assert.equal(await selectGame({ ...opts, runtime: manager }), 'original');
  assert.equal(attempts, 1);
  const match = runtimeManager({ ...options, id: runtime.id });
  assert.equal(await selectGame({ ...opts, runtime: match }), join(options.home, 'updates', '0.1.6', 'game'));
  assert.equal(await selectGame({ ...opts, online: false, runtime: manager }), 'original');
});

test('runtime stream rejects truncated, oversized and modified archives', async t => {
  const { home, runtime } = fixture(t);
  for (const text of ['zi', 'zipp', 'bad']) {
    await assert.rejects(verifyStream(Readable.from([Buffer.from(text)]), join(home, text), runtime, () => {}));
  }
  await verifyStream(Readable.from([Buffer.from('zip')]), join(home, 'valid'), runtime, () => {});
});
