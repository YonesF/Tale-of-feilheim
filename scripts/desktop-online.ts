/**
 * Makes the online test's own Windows program (T-143): the local desktop edition with the current game in it and a window
 * that may reach the other players, in a folder and with saves of its own.
 *
 *   npm run desktop:online             release/Tale of Feiliheim Online Test/, then two of them play together
 *   npm run desktop:online -- --zip    the same, and a zip to hand out
 *
 * The released program's window code is not touched: it stays shut off from the network, and its identity, which the
 * updater compares, stays the same. What differs is changed here in the copy, and a line that is no longer there as
 * expected stops the build.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { CdpClient, findPageTargetWsUrl, sleep } from './lib/cdp.ts';
import { gameName, hasDesktop, releases } from './lib/desktop-paths.ts';
import { tar } from './lib/electron.ts';
import { filesIn, findPrivateDetails } from './lib/private-details.ts';

const NAME = `${gameName} Online Test`;
const FOLDER = join(releases, NAME);
const APP = join(FOLDER, 'resources', 'app');
const EXE = join(FOLDER, `${NAME}.exe`);
const ZIP = join(releases, 'Tale-of-Feiliheim-Online-Test.zip');
/** The only places the window may reach, besides the players themselves. Must match src/game/net/webrtc.ts. */
const BROKERS = ['wss://broker.emqx.io:8084', 'wss://broker.hivemq.com:8884'];
const HOSTS = ['broker.emqx.io', 'broker.hivemq.com', 'stun.cloudflare.com', '*.local'];

const net = readFileSync('src/game/net/webrtc.ts', 'utf8');
for (const b of [...BROKERS, 'stun:stun.cloudflare.com']) if (!net.includes(b)) throw new Error(`webrtc.ts no longer uses ${b}`);

function change(file: string, edits: readonly (readonly [string, string])[]): void {
  let text = readFileSync(join(APP, file), 'utf8');
  for (const [from, to] of edits) {
    if (text.split(from).length !== 2) throw new Error(`${file}: expected once: ${from}`);
    text = text.replace(from, () => to);
  }
  writeFileSync(join(APP, file), text);
}

async function make(): Promise<void> {
  if (!hasDesktop()) throw new Error('Make the desktop edition first: npm run desktop');
  rmSync(ZIP, { force: true });
  rmSync(FOLDER, { recursive: true, force: true });
  const base = join(releases, gameName);
  const skip = join(base, 'resources', 'app', 'game');
  cpSync(base, FOLDER, { recursive: true, filter: (from) => from !== skip });
  renameSync(join(FOLDER, `${gameName}.exe`), EXE);
  for (const name of ['main.cjs', 'preload.cjs', 'serve.cjs', 'store.cjs', 'log.cjs', 'update.cjs', 'runtime.cjs', 'updates.json']) cpSync(join('desktop', name), join(APP, name));

  process.env.NODE_ENV = 'production';
  await build({ configFile: 'vite.desktop.config.ts', build: { outDir: join(APP, 'game') }, logLevel: 'error' });
  for (const name of ['art', 'licenses', 'favicon.svg']) cpSync(join('public', name), join(APP, 'game', name), { recursive: true });

  change('main.cjs', [
    [`const NAME = '${gameName}';`, `const NAME = '${NAME}';`],
    // A test is not updated: the released game would take its place.
    ['  if (!unattended) runtime = runtimeManager({', '  if (false) runtime = runtimeManager({'],
    ['online: !unattended, log, runtime,', 'online: false, log, runtime,'],
    ["(_request, answer) => answer({ cancel: true }));", `(request, answer) => answer({ cancel: !${JSON.stringify(BROKERS)}.some((b) => request.url.startsWith(b + '/')) }));`],
    ["'MAP * ~NOTFOUND'", `'MAP * ~NOTFOUND${HOSTS.map((h) => `, EXCLUDE ${h}`).join('')}'`],
    // The world belongs to everyone in it, so it goes on behind another window.
    ['backgroundThrottling: !unattended,', 'backgroundThrottling: false,'],
    // The first time, the wanderer of the real game comes along. Only read from there.
    [
      'function openSaves() {',
      `function openSaves() {
  const real = path.join(app.getPath('appData'), '${gameName}', 'saves');
  if (!unattended && !fs.existsSync(path.join(home, 'saves')) && fs.existsSync(real)) {
    try { fs.cpSync(real, path.join(home, 'saves'), { recursive: true }); } catch (err) { log('journey not copied: ' + err.code); }
  }`,
    ],
  ]);
  change('serve.cjs', [[`"connect-src 'self'"`, `"connect-src 'self' ${BROKERS.join(' ')}"`]]);
  change('preload.cjs', [["contextBridge.exposeInMainWorld('feilheim', {", "contextBridge.exposeInMainWorld('feilheim', {\n  online: true,"]]);
  change('package.json', [[`"productName": "${gameName}"`, `"productName": "${NAME}"`]]);
  writeFileSync(join(FOLDER, 'README.txt'), readFileSync('desktop/README-online.txt', 'utf8').replace(/\r?\n/g, '\r\n'));
  const wrong = await findPrivateDetails([...filesIn(APP), join(FOLDER, 'README.txt')], FOLDER);
  if (wrong.length) throw new Error(`The package holds what must stay out of it:\n  ${wrong.join('\n  ')}`);
}

const procs: ChildProcess[] = [];
const homes: string[] = [];
async function open(): Promise<{ js: <T>(code: string) => Promise<T>; until: (code: string, what: string, ms?: number) => Promise<void> }> {
  const server = createServer();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address() as AddressInfo;
  await new Promise((r) => server.close(r));
  const home = mkdtempSync(join(tmpdir(), 'feil-online-'));
  homes.push(home);
  procs.push(spawn(EXE, ['--unattended', `--user-data-dir=${home}`, `--remote-debugging-port=${port}`], { stdio: 'ignore' }));
  const cdp = await CdpClient.connect(await findPageTargetWsUrl(port));
  const js = <T>(code: string) => cdp.evaluate<T>(code);
  const until = async (code: string, what: string, ms = 40_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await js<boolean>(`Boolean(${code})`)) return;
    throw new Error(`timed out waiting for: ${what}; the page says: ${await js<string>('document.body.innerText.slice(0, 600)')}`);
  };
  return { js, until };
}

/** Two copies of the finished program meet through the public servers, as the player and a friend will. */
async function tryIt(): Promise<void> {
  const [a, b] = [await open(), await open()];
  for (const g of [a, b]) {
    await g.until(`document.querySelector('[data-title-online]:not([hidden])')`, 'the title offers the test');
    await g.js(`document.querySelector('[data-title-online]').click()`);
    await g.until(`document.querySelector('[data-creator-begin]:not(:disabled)')`, 'the creator');
    await g.js(`document.querySelector('[data-creator-begin]').click()`);
    await g.until(`document.querySelector('[data-online-host]')`, 'the online panel');
  }
  await a.js(`document.querySelector('[data-online-host]').click()`);
  await a.until(`/Code \\w{5}/.test(document.querySelector('.g-party')?.textContent)`, 'a world with a code');
  const code = (await a.js<string>(`document.querySelector('.g-party').textContent`)).slice(5, 10);
  await b.js(`(() => { const i = document.querySelector('[data-online-code]'); i.value = '${code}'; document.querySelector('[data-online-join]').click(); })()`);
  for (const g of [a, b]) await g.until(`document.querySelectorAll('.g-party-row').length === 1 && !/Arriving/.test(document.querySelector('.g-party').textContent)`, 'they see each other');
  console.log(`tried: two copies of the finished program met through code ${code}`);
}

await make();
try {
  await tryIt();
} finally {
  for (const p of procs) p.kill();
  await sleep(1500);
  for (const h of homes) rmSync(h, { recursive: true, force: true, maxRetries: 5 });
}
console.log(`folder: ${FOLDER}`);
if (process.argv.includes('--zip')) {
  tar(['-a', '-cf', ZIP, NAME], releases);
  console.log(`zip: ${ZIP} (${(statSync(ZIP).size / 1048576).toFixed(0)} MB)`);
}
process.exit(0);
