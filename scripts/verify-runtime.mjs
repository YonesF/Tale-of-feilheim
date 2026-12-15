// Exercise the same stream, Windows extractor and offline handoff as the portable launcher.
import assert from 'node:assert/strict';
import { createReadStream, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { releases } from './lib/desktop-paths.ts';
import { ELECTRON } from './lib/electron.ts';
import windows from '../desktop/runtime.cjs';
import updater from '../desktop/update.cjs';

const { key } = JSON.parse(readFileSync('desktop/updates.json'));
const raw = readFileSync(join(releases, updater.MANIFEST));
const info = updater.authenticate(raw, key);
const archive = windows.archive(info.version);
const home = mkdtempSync(join(tmpdir(), 'feilheim-verify-'));
try {
  const launches = [];
  const options = {
    home, key, version: '0.0.0', id: updater.digest('previous release'),
    log: console.log, launch: file => launches.push(file),
    download(url, file, runtime, progress) {
      assert.equal(url, 'download/v' + info.version + '/' + archive);
      return windows.verifyStream(createReadStream(join(releases, archive)), file, runtime, progress);
    },
  };
  const old = windows.runtimeManager(options);
  assert.equal(await old.install(info, raw, '', () => {}), true);
  const [exe] = launches;
  const app = join(home, 'runtimes', info.version, 'Tale of Feiliheim', 'resources', 'app');
  assert.equal(JSON.parse(readFileSync(join(app, 'package.json'))).version, info.version);
  const id = windows.identity(app, ELECTRON.version);
  assert.equal(id, info.runtime.id);
  const current = windows.runtimeManager({ ...options, version: info.version, id });
  current.ready(exe);
  assert.equal(current.resume(), false);
  assert.equal(old.resume(), true);
  assert.deepEqual(launches, [exe, exe]);
  console.log('Verified Windows upgrade and offline selection for', info.version);
} finally {
  rmSync(home, { recursive: true, force: true, maxRetries: 3 });
}
