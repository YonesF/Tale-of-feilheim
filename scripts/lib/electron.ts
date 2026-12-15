/**
 * Electron, the window the desktop game runs in (T-130, D-110): fetched once from its own GitHub releases, checked
 * against a fingerprint written down here, and never installed as a package. Windows, 64-bit.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, openSync, closeSync, readFileSync, renameSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

/**
 * The one version the game ships. To change it: set the version, and take the new fingerprint from SHASUMS256.txt on that
 * release's page. 45.7.0's was checked on 2026-12-15 against that list and against checksums.json in Electron's npm package.
 */
export const ELECTRON = Object.freeze({
  version: '45.7.0',
  sha256: '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82',
});

const ZIP = `electron-v${ELECTRON.version}-win32-x64.zip`;

async function fingerprint(file: string): Promise<string> {
  const hash = createHash('sha256');
  await pipeline(createReadStream(file), hash);
  return hash.digest('hex');
}

/** The checked zip in `cache`, downloaded (151 MB) when it is not there yet. */
export async function electronZip(cache: string): Promise<string> {
  const file = join(cache, ZIP);
  if (!existsSync(file)) {
    const url = `https://github.com/electron/electron/releases/download/v${ELECTRON.version}/${ZIP}`;
    console.log(`  downloading ${url}`);
    mkdirSync(cache, { recursive: true });
    const answer = await fetch(url);
    if (!answer.ok || !answer.body) throw new Error(`Electron could not be downloaded: ${answer.status} for ${url}`);
    await pipeline(Readable.fromWeb(answer.body as Parameters<typeof Readable.fromWeb>[0]), createWriteStream(`${file}.part`));
    renameSync(`${file}.part`, file);
  }
  const found = await fingerprint(file);
  if (found !== ELECTRON.sha256) {
    rmSync(file);
    throw new Error(`${ZIP} is not the file Electron published (${found}), so it was deleted. Run this again to download it afresh.`);
  }
  return file;
}

/** Windows' own tar, which also reads and writes zips. Git's has the same name and does not. */
const TAR = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');

export function tar(args: string[], cwd: string): void {
  const run = spawnSync(TAR, args, { cwd, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`tar ${args.join(' ')} failed: ${run.stderr || run.error?.message || run.status}`);
}

/** Where Electron's switches start in its program file: this mark, a layout version, their number, then one byte each. */
const FUSE_MARK = 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX';
/**
 * Switches meant for developers, turned off in the game: running it as plain Node.js (0), Node options from outside (2),
 * Node's debugger (3) and extra rights for pages opened from the disk (7).
 */
export const FUSES_OFF: readonly number[] = [0, 2, 3, 7];

/** Reads the switches of a program file: `1` on, `0` off, `r` removed by Electron. */
export function readFuses(exe: string): { at: number; state: string } {
  const bytes = readFileSync(exe);
  const mark = bytes.indexOf(FUSE_MARK, 0, 'latin1');
  if (mark < 0 || bytes.indexOf(FUSE_MARK, mark + 1, 'latin1') >= 0) throw new Error(`${exe}: its switches were not found`);
  const at = mark + FUSE_MARK.length + 2;
  if (bytes[at - 2] !== 1) throw new Error(`${exe}: its switches have a layout this script does not know (${bytes[at - 2]})`);
  return { at, state: bytes.toString('latin1', at, at + bytes[at - 1]) };
}

export function turnFusesOff(exe: string): string {
  const { at, state } = readFuses(exe);
  const file = openSync(exe, 'r+');
  try {
    for (const i of FUSES_OFF) if (state[i] === '1') writeSync(file, Buffer.from('0'), 0, 1, at + i);
  } finally {
    closeSync(file);
  }
  return readFuses(exe).state;
}
