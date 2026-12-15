/**
 * Tests for the parts of the desktop game's window that need no Electron (T-130, D-110): the server that hands it the
 * game's files (desktop/serve.cjs) and its log (desktop/log.cjs).
 */
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, promises, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { createServer } = require('../desktop/serve.cjs') as { createServer: (folder: string) => (request: Request) => Promise<Response> };
const { createLog, tidy } = require('../desktop/log.cjs') as {
  createLog: (folder: string) => (text: unknown) => void;
  tidy: (text: string, home?: string) => string;
};

function folder(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), 'feiliheim-window-'));
  t.after(() => promises.rm(dir, { recursive: true, force: true, maxRetries: 5 })); // a file just read may still be closing
  return dir;
}

/** A game folder with a secret beside it, and a way to ask for its files. */
function game(t: TestContext) {
  const dir = folder(t);
  const film = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 251));
  mkdirSync(join(dir, 'game', 'bundle'), { recursive: true });
  mkdirSync(join(dir, 'game-secret'));
  writeFileSync(join(dir, 'game', 'index.html'), '<!doctype html><title>Tale of Feiliheim</title>');
  writeFileSync(join(dir, 'game', 'bundle', 'index.js'), 'export {};');
  writeFileSync(join(dir, 'game', 'bundle', 'opening.webm'), film);
  writeFileSync(join(dir, 'game', 'empty.txt'), '');
  writeFileSync(join(dir, 'secret.txt'), 'secret');
  writeFileSync(join(dir, 'game-secret', 'secret.txt'), 'secret');
  const serve = createServer(join(dir, 'game'));
  const ask = (url: string, headers: Record<string, string> = {}, method = 'GET') => serve(new Request(url, { method, headers }));
  return { ask, film };
}

test('a file arrives whole, with its type and the rules the page must keep to', async (t) => {
  const { ask } = game(t);
  for (const url of ['game://app/', 'game://app/index.html', 'game://app/index.html?again#top']) {
    const page = await ask(url);
    assert.equal(page.status, 200);
    assert.equal(page.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.match(await page.text(), /Tale of Feiliheim/);
    const policy = page.headers.get('content-security-policy') ?? '';
    assert.match(policy, /default-src 'none'/);
    assert.ok(!/https?:|\*|'unsafe-eval'|script-src[^;]*'unsafe-inline'/.test(policy), policy);
  }
  const script = await ask('game://app/bundle/index.js');
  assert.equal(script.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal(await script.text(), 'export {};');
  const empty = await ask('game://app/empty.txt');
  assert.equal(empty.status, 200);
  assert.equal(await empty.text(), '');
});

test('the film can be asked for in parts', async (t) => {
  const { ask, film } = game(t);
  const url = 'game://app/bundle/opening.webm';
  const parts: Array<[string, number, number]> = [
    ['bytes=0-', 0, 999],
    ['bytes=100-199', 100, 199],
    ['bytes=-10', 990, 999],
    ['bytes=-5000', 0, 999],
    ['bytes=900-5000', 900, 999],
    ['bytes=999-999', 999, 999],
  ];
  for (const [range, start, end] of parts) {
    const part = await ask(url, { range });
    assert.equal(part.status, 206, range);
    assert.equal(part.headers.get('content-range'), `bytes ${start}-${end}/1000`);
    assert.equal(part.headers.get('content-length'), String(end - start + 1));
    assert.deepEqual(Buffer.from(await part.arrayBuffer()), film.subarray(start, end + 1));
  }
  for (const range of ['bytes=1000-', 'bytes=500-100', 'bytes=-0']) {
    const past = await ask(url, { range });
    assert.equal(past.status, 416, range);
    assert.equal(past.headers.get('content-range'), 'bytes */1000');
  }
  // What it does not understand, it answers with the whole file.
  for (const range of ['bytes=-', 'bytes=0-1,5-9', 'lines=1-2']) {
    const whole = await ask(url, { range });
    assert.equal(whole.status, 200, range);
    assert.equal((await whole.arrayBuffer()).byteLength, 1000);
  }
});

test('asking for the headers brings no body, and nothing but reading is allowed', async (t) => {
  const { ask } = game(t);
  const head = await ask('game://app/bundle/opening.webm', {}, 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-length'), '1000');
  assert.equal(head.body, null);
  assert.equal((await ask('game://app/index.html', {}, 'POST')).status, 405);
});

test('nothing outside the game’s folder can be asked for', async (t) => {
  const { ask } = game(t);
  const outside = [
    'game://app/nowhere.png',
    'game://app/bundle',
    'game://app/../secret.txt',
    'game://app/..%2fsecret.txt',
    'game://app/bundle/..%2f..%2fsecret.txt',
    'game://app/..%5csecret.txt',
    'game://app/%2e%2e%2fgame-secret/secret.txt',
    'game://app/..%2fgame-secret%2fsecret.txt',
    'game://app/C:%2fWindows%2fwin.ini',
    'game://app//localhost/c$/Windows/win.ini',
    'game://app/index.html:stream',
    'game://app/index.html::$DATA',
    'game://app/index.html%00.png',
    'game://app/%',
    'game://elsewhere/index.html',
  ];
  for (const url of outside) {
    const answer = await ask(url);
    assert.equal(answer.status, 404, url);
    assert.equal(await answer.text(), 'Not found');
  }
});

test('the log never names the player’s folder, however the path is written', () => {
  const home = 'C:\\Users\\Ása (home)';
  assert.equal(tidy(`open '${home}\\AppData\\x'`, home), "open '~\\AppData\\x'");
  assert.equal(tidy('at c:/users/ása (home)/AppData/x', home), 'at ~/AppData/x');
  assert.equal(tidy('"C:\\\\Users\\\\Ása (home)\\\\x"', home), '"~\\\\x"');
  assert.equal(tidy('C:%5CUsers%5CÁsa (home)%5Cx', home), '~%5Cx');
  assert.equal(tidy('nothing to hide', home), 'nothing to hide');
});

test('the log keeps one line for each thing, stops at 400 lines a run, and is put aside once it is long', (t) => {
  const dir = folder(t);
  const log = createLog(join(dir, 'logs'));
  log('started');
  log(new Error(`first\n   second, in ${join(homedir(), 'x')}`));
  for (let i = 0; i < 1000; i++) log('x'.repeat(5000));
  const lines = readFileSync(join(dir, 'logs', 'game.log'), 'utf8').trimEnd().split('\n');
  assert.equal(lines.length, 400);
  assert.match(lines[0], /^\d{4}-\d\d-\d\dT[\d:.]+Z started$/);
  assert.match(lines[1], /Error: first \| second, in ~[\\/]x$/);
  assert.match(lines[399], /more lines were left out$/);
  assert.ok(lines.every((line) => line.length < 1600));
  createLog(join(dir, 'logs'))('started again');
  assert.deepEqual(readdirSync(join(dir, 'logs')).sort(), ['game.log', 'game.old.log']);
  assert.match(readFileSync(join(dir, 'logs', 'game.log'), 'utf8'), /^\S+ started again\n$/);
});

test('a log that cannot be written is no reason to stop', (t) => {
  const dir = folder(t);
  writeFileSync(join(dir, 'logs'), 'a file where the folder should be');
  assert.doesNotThrow(() => createLog(join(dir, 'logs'))('started'));
});
