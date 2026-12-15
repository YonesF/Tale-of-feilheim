/**
 * Makes the desktop edition for Windows (T-130, D-110): builds the game without the portfolio, puts it into an official
 * Electron, gives the program its name, icon and details, makes sure nothing private is inside, and zips the folder.
 *
 *   npm run desktop              release/Tale of Feiliheim/ and release/Tale-of-Feiliheim-<version>-windows.zip
 *   npm run desktop -- --no-zip  the folder only
 *
 * Runs on Windows. The first run downloads Electron (151 MB) into node_modules/.cache/electron. release/ is never
 * committed. Test the result with `npm run desktop:smoke`.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { build } from 'vite';
import { faviconImage } from './art/icons.ts';
import { ELECTRON, electronZip, tar, turnFusesOff } from './lib/electron.ts';
import { filesIn, findPrivateDetails } from './lib/private-details.ts';
import { ICON_SIZES, enlarge, iconGroup, iconImage, versionResource } from './lib/win-resources.ts';

import { application as APP, desktopRoot, executable as EXE, gameName as NAME, hasDesktop, releases, release as OUT } from './lib/desktop-paths.ts';

const refresh = process.argv.includes('--refresh');
const FOLDER = join(OUT, NAME);
const stage = refresh && hasDesktop() ? mkdtempSync(join(OUT, '.update-')) : OUT;
const GAME = join(stage, 'game');

/** The window's own code, which desktop/package.json starts. */
const SHELL = ['package.json', 'main.cjs', 'preload.cjs', 'serve.cjs', 'store.cjs', 'log.cjs', 'update.cjs', 'runtime.cjs', 'updates.json'];
/** What the game uses of public/. The rest of it, public/assets, is the portfolio's. */
const PUBLIC = ['art', 'licenses', 'favicon.svg'];

const { version, author } = JSON.parse(readFileSync('desktop/package.json', 'utf8')) as { version: string; author: string };
const ZIP = join(releases, `${NAME.replaceAll(' ', '-')}-${version}-windows.zip`);
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const sizeOf = (folder: string) => filesIn(folder).reduce((sum, f) => sum + statSync(f).size, 0);

async function buildGame(): Promise<void> {
  // A dev server can launch the refresh, but desktop output always ships production code.
  process.env.NODE_ENV = 'production';
  console.log('game: building it without the portfolio');
  await build({ configFile: 'vite.desktop.config.ts', build: { outDir: GAME }, logLevel: 'error' });
  for (const name of PUBLIC) cpSync(join('public', name), join(GAME, name), { recursive: true });
}

async function unpackElectron(): Promise<void> {
  console.log(`window: Electron ${ELECTRON.version}`);
  const zip = await electronZip(resolve(desktopRoot, 'node_modules/.cache/electron'));
  try {
    // The zip goes first, so there is never one beside a folder it was not made from.
    rmSync(ZIP, { force: true });
    rmSync(FOLDER, { recursive: true, force: true });
  } catch (err) {
    throw new Error(`${OUT}: the last package could not be removed. Is the game still running from there?`, { cause: err });
  }
  mkdirSync(FOLDER, { recursive: true });
  tar(['-xf', zip], FOLDER);
  renameSync(join(FOLDER, 'electron.exe'), EXE);
  // Electron's own licence, under a name nobody takes for the game's.
  renameSync(join(FOLDER, 'LICENSE'), join(FOLDER, 'LICENSE.electron.txt'));
  // The page Electron shows when there is no app.
  rmSync(join(FOLDER, 'resources', 'default_app.asar'));
}

/** The program's switches, then its icon and details. */
function dressProgram(): void {
  console.log(`program: switches ${turnFusesOff(EXE)}, icon and details`);
  const parts = join(OUT, 'exe-parts');
  rmSync(parts, { recursive: true, force: true });
  mkdirSync(parts);
  const images = ICON_SIZES.map((size) => ({ size, data: iconImage(enlarge(faviconImage(), size / 16)) }));
  images.forEach(({ data }, i) => writeFileSync(join(parts, `3-${i + 1}.bin`), data));
  writeFileSync(join(parts, '14-1.bin'), iconGroup(images));
  const copyright = `© 2026 ${author}. All rights reserved.`;
  writeFileSync(join(parts, '16-1.bin'), versionResource({ version, product: NAME, company: author, copyright, file: `${NAME}.exe` }));
  const script = resolve('scripts/lib/exe-resources.ps1');
  const args = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned', '-File', script, '-Exe', EXE, '-Parts', parts];
  const run = spawnSync('powershell.exe', args, { encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`The icon and details could not be set: ${run.stderr || run.error?.message || run.status}`);
  rmSync(parts, { recursive: true });
}

function addGame(): void {
  mkdirSync(APP, { recursive: true });
  for (const name of SHELL) cpSync(join('desktop', name), join(APP, name));
  cpSync(GAME, join(APP, 'game'), { recursive: true });
  const readme = readFileSync('desktop/README.txt', 'utf8').replace('{version}', version);
  writeFileSync(join(FOLDER, 'README.txt'), readme.replace(/\r?\n/g, '\r\n'));
}

/** Electron's own files are the ones it published, so only what this script added is searched. */
async function checkPrivacy(): Promise<void> {
  const added = [...filesIn(APP), join(FOLDER, 'README.txt')];
  const wrong = await findPrivateDetails(added, FOLDER);
  if (wrong.length) throw new Error(`The package holds what must stay out of it, so it was not zipped:\n  ${wrong.join('\n  ')}`);
  console.log(`privacy: nothing from the portfolio in the ${added.length} files added to Electron's`);
}

function zip(): void {
  tar(['-a', '-cf', ZIP, NAME], OUT);
  const sha = createHash('sha256').update(readFileSync(ZIP)).digest('hex');
  console.log(`zip: ${ZIP}\n  ${megabytes(statSync(ZIP).size)}, SHA-256 ${sha}`);
}

// Prepare and check the whole update before publishing. Keep old hashed chunks
// available to a running session, and publish the new entry page last.
async function refreshLocal(): Promise<void> {
  if (stage === OUT || !hasDesktop()) return;
  if (JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')).name !== 'tale-of-feiliheim-desktop')
    throw new Error('Unexpected desktop application at ' + APP);
  if (process.argv.includes('--paint')) {
    const result = spawnSync(process.execPath, ['scripts/build-art.ts'], { stdio: 'inherit', windowsHide: true });
    if (result.status !== 0) throw new Error('Art build failed');
  }
  await buildGame();
  for (const name of SHELL) cpSync(join('desktop', name), join(stage, name));
  const files = filesIn(stage);
  const wrong = await findPrivateDetails(files, stage);
  if (wrong.length) throw new Error('Desktop privacy check failed: ' + wrong.join(', '));
  const entry = join(GAME, 'index.html');
  for (const file of [...files.filter(file => file !== entry), entry]) {
    const dest = join(APP, relative(stage, file));
    // Unchanged files (especially the playing film) need no replacement.
    if (existsSync(dest) && statSync(dest).size === statSync(file).size &&
        readFileSync(dest).equals(readFileSync(file))) continue;
    mkdirSync(dirname(dest), { recursive: true });
    renameSync(file, dest);
  }
  console.log('Updated for next launch: ' + EXE);
}

if (refresh) {
  try { await refreshLocal(); }
  finally { if (stage !== OUT) rmSync(stage, { recursive: true, force: true }); }
} else {
  if (process.platform !== 'win32') throw new Error('The desktop edition is made on Windows.');
  await buildGame();
  await unpackElectron();
  dressProgram();
  addGame();
  await checkPrivacy();
  console.log(`folder: ${FOLDER}\n  ${megabytes(sizeOf(FOLDER))}, the game itself ${megabytes(sizeOf(APP))}`);
  if (!process.argv.includes('--no-zip')) zip();
}
