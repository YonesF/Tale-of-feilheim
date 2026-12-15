/**
 * Plays the packaged desktop game (T-130, D-110): starts the program that `npm run desktop` made, with a data folder of
 * its own, out of sight and without a sound, drives it over the Chrome DevTools Protocol and reads the files it leaves.
 *
 *   npm run desktop && npm run desktop:smoke
 *
 * It cannot see what needs a real window in front: fullscreen, F11 and Alt+Enter, and losing the focus to another
 * program. Those are tried by hand (docs/production/TESTING_AND_QA.md).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CdpClient, findPageTargetWsUrl, sleep } from './lib/cdp.ts';

import { executable as EXE } from './lib/desktop-paths.ts';
const STEPS = 9;
const TITLE = `document.readyState === 'complete' && Boolean(document.querySelector('[data-title-quit]'))`;
const PLAYING = `!document.querySelector('[data-opening]') && Boolean(document.querySelector('.adv-stage canvas'))`;
const PAUSED = `Boolean(document.querySelector('[data-pause="quit"]'))`;

interface Run {
  proc: ChildProcess;
  /** The program's exit code, once it has ended. */
  ended: Promise<number | null>;
  /** The file Chromium keeps its record of the network in. */
  record: string;
  cdp: CdpClient;
  errors: string[];
  js<T>(expression: string): Promise<T>;
  until(expression: string, what: string, ms?: number): Promise<void>;
  click(selector: string): Promise<void>;
  /** Runs what ends the program, which may be gone before it can answer. end() sees whether it really went. */
  leave(expression: string): Promise<void>;
  key(type: 'rawKeyDown' | 'keyUp', key: string, code: string, vk: number): Promise<unknown>;
  /** Plays the window in front, or one that has lost its place to another. */
  front(on: boolean): Promise<unknown>;
}

const running = new Set<ChildProcess>();

/** Sets a server up on a port nobody uses. */
async function listen(server: Server): Promise<number> {
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  return (server.address() as AddressInfo).port;
}

async function freePort(): Promise<number> {
  const server = createServer();
  const port = await listen(server);
  await new Promise((closed) => server.close(closed));
  return port;
}

let starts = 0;
function launch(data: string, args: string[] = []): Pick<Run, 'proc' | 'ended' | 'record'> {
  const record = join(data, `network-${++starts}.json`);
  const proc = spawn(EXE, ['--unattended', `--user-data-dir=${data}`, `--log-net-log=${record}`, ...args], { stdio: 'ignore' });
  running.add(proc);
  const ended = new Promise<number | null>((done) => proc.once('exit', done));
  void ended.then(() => running.delete(proc));
  return { proc, ended, record };
}

async function start(data: string): Promise<Run> {
  const port = await freePort();
  const { proc, ended, record } = launch(data, [`--remote-debugging-port=${port}`]);
  const cdp = await CdpClient.connect(await findPageTargetWsUrl(port));
  const errors: string[] = [];
  cdp.on('Runtime.exceptionThrown', (p) => {
    const details = p.exceptionDetails as { text?: string; exception?: { description?: string } };
    errors.push(`exception: ${details.exception?.description ?? details.text}`);
  });
  cdp.on('Log.entryAdded', (p) => {
    const entry = p.entry as { level: string; text: string; url?: string };
    if (entry.level === 'error' || entry.level === 'warning') errors.push(`${entry.level}: ${entry.text} ${entry.url ?? ''}`);
  });
  cdp.on('Runtime.consoleAPICalled', (p) => {
    if (p.type !== 'error' && p.type !== 'warning') return;
    errors.push(`console.${p.type}: ${(p.args as Array<{ value?: unknown; description?: string }>).map((a) => a.description ?? a.value).join(' ')}`);
  });
  for (const domain of ['Page', 'Runtime', 'Log']) await cdp.send(`${domain}.enable`);

  // Exercise the video path even on Windows runners configured for reduced motion.
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }],
  });
  const js = <T>(expression: string) => cdp.evaluate<T>(expression);
  const run: Run = {
    proc,
    ended,
    record,
    cdp,
    errors,
    js,
    async until(expression, what, ms = 20_000) {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(25)) if (await js<boolean>(`Boolean(${expression})`)) return;
      const state = await js<string>(`JSON.stringify({
        visible: document.visibilityState, focused: document.hasFocus(),
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        video: [...document.querySelectorAll('video')].map(v => [v.currentTime, v.readyState, v.paused, v.error?.message]),
        panel: document.body.innerText.slice(0, 150)
      })`);
      throw new Error(`timed out waiting for: ${what} ${state}${errors.length ? `\n  ${errors.join('\n  ')}` : ''}`);
    },
    click: (selector) => js<void>(`document.querySelector(${JSON.stringify(selector)}).click()`),
    leave: (expression) => js<void>(expression).catch(() => undefined),
    key: (type, key, code, vk) => cdp.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }),
    front: (on) => cdp.send('Emulation.setFocusEmulationEnabled', { enabled: on }),
  };
  // Nothing here ever has the focus, and a game that begins behind another window waits for its player.
  await run.front(true);
  await run.until(TITLE, 'the title screen');
  return run;
}

function expect(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(what);
}

/**
 * Every address, name and connection in Chromium's record that is not the game's own. The browser part asks for things
 * nobody told it to: it has fetched a spelling dictionary and looked for a proxy server.
 */
function askedOutside(record: string): string[] {
  const { constants, events } = JSON.parse(readFileSync(record, 'utf8')) as {
    constants: { logEventTypes: Record<string, number> };
    events: Array<{ type: number; params?: Record<string, unknown> }>;
  };
  const names = new Map(Object.entries(constants.logEventTypes).map(([name, type]) => [type, name]));
  const found = new Set<string>();
  for (const { type, params } of events) {
    const what = params?.url ?? params?.host ?? params?.address;
    if (typeof what === 'string' && !what.startsWith('game://app/')) found.add(`${names.get(type)} ${what}`);
  }
  return [...found];
}

/** Waits for a program that was told to end, and looks at how it did and whether it kept to itself. */
async function end(run: Run): Promise<void> {
  const code = await Promise.race([run.ended, sleep(10_000).then(() => 'never')]);
  run.cdp.close();
  expect(code === 0, `the program ended with ${code}, not 0`);
  const asked = askedOutside(run.record);
  expect(asked.length === 0, `it went looking outside the game:\n  ${asked.join('\n  ')}`);
}

async function main(): Promise<void> {
  expect(existsSync(EXE), `${EXE} is not there. Run \`npm run desktop\` first.`);
  const began = Date.now();
  const data = mkdtempSync(join(tmpdir(), 'feiliheim-desktop-'));
  const saves = join(data, 'saves');
  const file = (name: string) => join(saves, name);
  const journey = () => {
    let text: string;
    try {
      text = readFileSync(file('adventure.json'), 'utf8');
    } catch {
      text = readFileSync(file('adventure.json.bak'), 'utf8'); // for an instant during every write, this is the newest
    }
    return JSON.parse(text) as { version: number; progress: { chests: string[]; xp: { seenRegions: string[] } }; character: { look?: { cls: string } } };
  };
  /** The places whose title card has been seen, which the game writes down within a second. */
  const seen = () => journey().progress.xp.seenRegions;
  const log = () => readFileSync(join(data, 'logs', 'game.log'), 'utf8');

  let count = 0;
  let run: Run | null = null;
  const step = async (label: string, work: () => Promise<string | void>): Promise<void> => {
    const t0 = Date.now();
    const detail = await work();
    if (run?.errors.length) throw new Error(`${label}:\n  ${run.errors.join('\n  ')}`);
    console.log(`  [${++count}/${STEPS}] ok  ${label}${detail ? ` (${detail})` : ''} — ${Date.now() - t0} ms`);
  };
  const begin = async (from: Run) => {
    await from.until(`document.querySelector('[data-creator-begin]:not(:disabled)')`, 'the creator');
    await from.click('[data-creator-begin]');
  };

  console.log(`desktop smoke: ${EXE}`);
  try {
    await step('The title has a Quit, and nothing is kept in the browser part', async () => {
      const t0 = Date.now();
      run = await start(data);
      const found = await run.js<{ href: string; menu: string[]; kept: number; node: string }>(`({
        href: location.href, kept: localStorage.length, node: typeof process + typeof require,
        menu: [...document.querySelectorAll('[data-title-menu] button')].filter((b) => !b.hidden).map((b) => b.textContent),
      })`);
      expect(found.href === 'game://app/index.html', `the page is ${found.href}`);
      expect(found.menu.at(0) === 'New game' && found.menu.at(-1) === 'Quit', `the menu reads ${found.menu.join(', ')}`);
      expect(found.kept === 0, 'something was written to localStorage');
      expect(found.node === 'undefinedundefined', 'the page can reach Node');
      return `${Date.now() - t0} ms from the click to the title`;
    });

    await step('New game: the film plays, also for who left during it, seeks and gives way to the game', async () => {
      expect(run, 'no game');
      await run.click('[data-start]');
      await run.until(`document.querySelector('[data-creator]')`, 'the creator');
      expect(readdirSync(saves).every((name) => !name.startsWith('adventure')), 'a save was written before Begin');
      await begin(run);
      const film = `document.querySelector('[data-opening] video')`;
      await run.until(`${film}?.currentTime > 1`, 'the film');
      expect(journey().character.look?.cls === 'blade', 'the new wanderer is not on the disk while the film plays');
      await run.leave('window.feilheim.quit()');
      await end(run);
      run = await start(data);
      await run.until(`document.querySelector('[data-start]').textContent === 'Continue'`, 'Continue');
      await run.click('[data-start]');
      await run.until(`${film}?.currentTime > 1`, 'the film again');
      // From the middle of the file, which the window's server must be able to cut out.
      await run.js<void>(`${film}.currentTime = ${film}.duration - 12`);
      await run.until(`!${film}.seeking && ${film}.currentTime > ${film}.duration - 11`, 'the film, further on');
      const size = await run.js<string>(`${film}.videoWidth + ' × ' + ${film}.videoHeight`);
      await run.key('rawKeyDown', 'Escape', 'Escape', 27);
      await run.key('keyUp', 'Escape', 'Escape', 27);
      await run.until(PLAYING, 'the game after the film');
      return size;
    });

    await step('Quitting in mid-play hands over what was not saved yet', async () => {
      expect(run, 'no game');
      // A few steps to the left, behind a hollow wall, is a chest. The game writes it down up to a second after it opens.
      const opened = () => journey().progress.chests.includes('secret');
      await run.key('rawKeyDown', 'a', 'KeyA', 65);
      for (const last = Date.now() + 25_000; !(await run.js<boolean>(`Boolean(document.querySelector('#g-panel-h'))`)); await sleep(50)) {
        expect(Date.now() < last, 'the chest was never opened');
        for (const type of ['rawKeyDown', 'keyUp'] as const) await run.key(type, 'e', 'KeyE', 69);
      }
      const early = !opened();
      await run.leave('window.feilheim.quit()');
      await end(run);
      expect(journey().version === 3 && journey().character.look?.cls === 'blade', 'the save does not hold the new journey');
      expect(opened(), 'the chest he opened last was forgotten');
      return early ? 'a chest he had just opened was only in memory' : 'it was on the disk already';
    });

    await step('The program is killed in mid-step, and the journey goes on from there', async () => {
      run = await start(data);
      expect((await run.js<string>(`document.querySelector('[data-start]').textContent`)) === 'Continue', 'the title does not offer Continue');
      await run.click('[data-start]');
      await run.until(PLAYING, 'the game');
      await run.key('rawKeyDown', 'd', 'KeyD', 68);
      const town = 'kingdom:Feilheim';
      // The ground rises in steps, so he jumps as he goes.
      for (const last = Date.now() + 25_000; !seen().includes(town); await sleep(400)) {
        expect(Date.now() < last, 'the town was never reached');
        for (const type of ['rawKeyDown', 'keyUp'] as const) await run.key(type, ' ', 'Space', 32);
      }
      run.proc.kill();
      await run.ended;
      expect(seen().includes(town), 'the town was forgotten');
      run = await start(data);
      const line = await run.js<string>(`document.querySelector('[data-title-save]').textContent`);
      expect((await run.js<string>(`document.querySelector('[data-start]').textContent`)) === 'Continue', 'no journey after the kill');
      return line;
    });

    await step('The game starts again by itself after a graphics reset, and after a crash', async () => {
      expect(run, 'no game');
      await run.click('[data-start]');
      await run.until(PLAYING, 'the game');
      // What the game has painted ahead is gone with the graphics process, so it comes back at the title and paints again.
      await run.js<void>('window.before = true');
      await run.cdp.send('Browser.crashGpuProcess').catch(() => undefined);
      for (const last = Date.now() + 10_000; !(await run.js<boolean>(`!window.before && ${TITLE}`).catch(() => false)); await sleep(50))
        expect(Date.now() < last, 'the title did not come back');
      run.errors.length = 0; // Chromium may say that it lost the graphics
      expect((await run.js<string>(`document.querySelector('[data-start]').textContent`)) === 'Continue', 'the journey is gone');
      await run.click('[data-start]');
      await run.until(PLAYING, 'the game');
      run.cdp.send('Page.crash').catch(() => undefined); // it cannot answer
      for (const last = Date.now() + 10_000; !log().includes('the page stopped'); await sleep(50)) expect(Date.now() < last, 'the crash was not noticed');
      run.cdp.close();
      const port = Number(run.proc.spawnargs.find((arg) => arg.startsWith('--remote-debugging-port='))!.split('=')[1]);
      const cdp = await CdpClient.connect(await findPageTargetWsUrl(port));
      for (const last = Date.now() + 15_000; !(await cdp.evaluate<boolean>(TITLE).catch(() => false)); await sleep(50))
        expect(Date.now() < last, 'the title did not come back');
      const label = await cdp.evaluate<string>(`document.querySelector('[data-start]').textContent`);
      expect(label === 'Continue', `the title offers ${label}`);
      await cdp.evaluate<void>(`document.querySelector('[data-title-quit]').click()`).catch(() => undefined); // as leave()
      await end(run);
      cdp.close();
    });

    await step('A damaged save is read from the copy beside it', async () => {
      const copy = readFileSync(file('adventure.json.bak'), 'utf8');
      writeFileSync(file('adventure.json'), Buffer.alloc(900));
      run = await start(data);
      expect((await run.js<string>(`document.querySelector('[data-start]').textContent`)) === 'Continue', 'the journey is gone');
      for (const last = Date.now() + 5000; !existsSync(file('adventure.json')); await sleep(20)) expect(Date.now() < last, 'the save was not put back');
      expect(readFileSync(file('adventure.json'), 'utf8') === copy, 'the save is not the copy that lay beside it');
      const aside = readdirSync(saves).filter((name) => name.includes('.damaged-'));
      expect(aside.length === 1 && readFileSync(file(aside[0])).equals(Buffer.alloc(900)), 'the damaged file was not kept');
    });

    await step('New game keeps the old journey, and Quit to desktop ends the program', async () => {
      expect(run, 'no game');
      const old = readFileSync(file('adventure.json'), 'utf8');
      await run.click('[data-new-game]');
      await run.until(`document.querySelector('[data-title-confirm]')`, 'the question');
      await run.click('[data-title-confirm]');
      await run.front(false);
      await begin(run);
      await run.until(PLAYING, 'the new game');
      const copies = readdirSync(saves).filter((name) => name.startsWith('adventure+backup+replaced+'));
      expect(copies.length === 1 && readFileSync(file(copies[0]), 'utf8') === old, 'the old journey was not kept whole');
      await run.until(PAUSED, 'the pause menu of a game that began behind another window');
      await run.front(true);
      await run.click('[data-pause="resume"]');
      // An instant without the focus, as when fullscreen begins, does not pause it; another window in front does.
      await run.js<void>(`window.dispatchEvent(new Event('blur'))`);
      await sleep(400);
      expect(!(await run.js<boolean>(PAUSED)), 'the game paused although its window was in front');
      await run.front(false);
      await run.js<void>(`window.dispatchEvent(new Event('blur'))`);
      await run.until(PAUSED, 'the pause menu, with another window in front');
      await run.front(true);
      await run.click('[data-pause="resume"]');
      await run.key('rawKeyDown', 'Escape', 'Escape', 27);
      await run.until(PAUSED, 'the pause menu');
      await run.leave(`document.querySelector('[data-pause="quit"]').click()`);
      await end(run);
      expect(/ended\n$/.test(log()), 'the log does not end with the end');
    });

    await step('A second start leaves the first one alone', async () => {
      run = await start(data);
      const second = launch(data);
      const code = await Promise.race([second.ended, sleep(10_000).then(() => 'never')]);
      expect(code === 0, `the second one ended with ${code}`);
      expect((await run.js<string>(`document.querySelector('[data-start]').textContent`)) === 'Continue', 'the first one is gone');
    });

    await step('The page can reach nothing outside the game', async () => {
      expect(run, 'no game');
      let reached = 0;
      const outside = createServer((_request, answer) => (reached++, answer.end('reached')));
      outside.on('upgrade', (_request, socket) => (reached++, socket.destroy()));
      const address = `127.0.0.1:${await listen(outside)}`;
      outside.unref(); // if this step fails, the test still ends
      const blocked = await run.js<string[]>(`(async () => {
        const passed = [];
        const tries = {
          fetch: () => fetch('http://${address}/'),
          image: () => new Promise((ok, no) => Object.assign(new Image(), { onload: ok, onerror: no, src: 'http://${address}/x.png' })),
          socket: () => new Promise((ok, no) => Object.assign(new WebSocket('ws://${address}/'), { onopen: ok, onerror: no })),
          disk: () => fetch('file:///C:/Windows/win.ini'),
          script: () => (0, eval)('1'),
        };
        for (const [name, go] of Object.entries(tries)) await Promise.resolve().then(go).then(() => passed.push(name), () => undefined);
        navigator.sendBeacon('http://${address}/');
        window.open('http://${address}/');
        location.assign('http://${address}/');
        await new Promise((r) => setTimeout(r, 700));
        return passed;
      })()`);
      expect(blocked.length === 0, `these got through: ${blocked.join(', ')}`);
      expect((await run.js<string>(`location.href`)) === 'game://app/index.html', 'the page went elsewhere');
      // The one link there is, to the licence texts. (A test run only notes it: they would open on the owner's screen.)
      await run.click('[data-title-credits]');
      await run.cdp.send('Runtime.evaluate', { expression: `document.querySelector('a[href="licenses/README.txt"]').click()`, userGesture: true });
      for (const last = Date.now() + 5000; !log().includes('the licence texts'); await sleep(50)) expect(Date.now() < last, 'the licence link does nothing');
      expect(reached === 0, `${reached} requests left the game`);
      outside.close();
      // Each refusal is told in the console, which is what this step is for.
      run.errors.length = 0;
      await run.leave('window.feilheim.quit()');
      await end(run);
    });

    const bad = log().split('\n').filter((line) => / (?:error|could not|left with)/.test(line) && !/Content Security Policy|violates/.test(line));
    expect(bad.length === 0, `the game's log has errors:\n  ${bad.join('\n  ')}`);
    expect(!log().toLowerCase().includes(tmpdir().toLowerCase()), 'the log names the folder of the one who played');
    console.log(`desktop smoke: ${count}/${STEPS} passed in ${((Date.now() - began) / 1000).toFixed(1)} s`);
  } catch (err) {
    if (existsSync(join(data, 'logs', 'game.log'))) console.error(log().split('\n').slice(-12).join('\n'));
    throw err;
  } finally {
    for (const proc of running) proc.kill();
    await sleep(300);
    rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

main().catch((err) => {
  console.error(`desktop smoke: FAILED — ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
