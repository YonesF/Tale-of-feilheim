import { sign } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { application, releases } from './lib/desktop-paths.ts';
import { ELECTRON } from './lib/electron.ts';
import windows from '../desktop/runtime.cjs';
import updater from '../desktop/update.cjs';

if (!process.argv.includes('--archive')) throw Error('Run npm run desktop:release to build and test first');
const read = file => JSON.parse(readFileSync(join(application, file), 'utf8'));
const { version } = read('package.json');
const root = join(application, 'game');
const parts = [];
const files = [];
for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (entry.isDirectory()) continue;
  if (!entry.isFile()) throw Error('Unexpected link in game');
  const file = join(entry.parentPath, entry.name);
  const data = readFileSync(file);
  parts.push(data);
  files.push([file.slice(root.length + 1).replaceAll('\\', '/'), data.length, updater.digest(data)]);
}
// The release environment exposes the key to this step alone. Local builds keep using the publisher's key.
const key = process.env.GITHUB_ACTIONS === 'true'
  ? Buffer.from(process.env.FEILHEIM_SIGNING_KEY || '', 'base64')
  : readFileSync(join(process.env.LOCALAPPDATA, 'FeiliheimPublisher', 'release.pem'));
if (!key.length) throw Error('Missing Windows release signing key');
const zip = readFileSync(join(releases, windows.archive(version)));
const runtime = {
  id: windows.identity(application, ELECTRON.version),
  tree: windows.fingerprint(dirname(dirname(application))),
  bytes: zip.length,
  sha256: updater.digest(zip),
};
const body = JSON.stringify({ format: 1, version, files, runtime });
const signature = sign(null, Buffer.from(body), key).toString('base64');
const raw = Buffer.from(JSON.stringify({ body, signature }));
const info = updater.authenticate(raw, read('updates.json').key);
writeFileSync(join(releases, updater.payload(version)), Buffer.concat(parts));
writeFileSync(join(releases, updater.MANIFEST), raw);
console.log('Signed v' + version, files.length, 'files,', info.bytes, 'bytes in', releases);
