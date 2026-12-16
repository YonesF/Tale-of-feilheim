/**
 * Two copies of the local desktop game play together (T-143) through the public services, as a player and a friend will:
 * each makes a wanderer, one opens a world, the other joins with its code. Their saves are folders of their own, deleted
 * afterwards. It needs the internet, so it is run by hand and not by the release.
 *
 *   npm run build && npm run desktop:online
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CdpClient, findPageTargetWsUrl, sleep } from './lib/cdp.ts';
import { executable as EXE, hasDesktop } from './lib/desktop-paths.ts';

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

/** What ways in this computer can offer a player in another home, told without the addresses themselves. */
async function routes(js: <T>(code: string) => Promise<T>): Promise<string[]> {
  return js<string[]>(`(async () => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }] });
    pc.createDataChannel('x');
    const found = [];
    pc.onicecandidate = (e) => e.candidate && found.push(e.candidate.type + '/' + e.candidate.protocol + (e.candidate.address?.includes(':') ? '/ipv6' : ''));
    await pc.setLocalDescription(await pc.createOffer());
    await new Promise((r) => setTimeout(r, 5000));
    pc.close();
    return found;
  })()`);
}

/** Two copies of the finished program meet through the public servers, as the player and a friend will. */
async function tryIt(): Promise<void> {
  const [a, b] = [await open(), await open()];
  const found = await routes(a.js);
  console.log(`ways in: ${found.join(', ')}`);
  // Without this one, two copies on one computer still meet, but two homes never would.
  if (!found.includes('srflx/udp') && !found.some((x) => x.endsWith('/ipv6'))) throw new Error('This program cannot learn its own internet address.');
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

if (!hasDesktop()) throw new Error('Make the desktop edition first: npm run desktop');
try {
  await tryIt();
} finally {
  for (const p of procs) p.kill();
  await sleep(1500);
  for (const h of homes) rmSync(h, { recursive: true, force: true, maxRetries: 5 });
}
process.exit(0);
