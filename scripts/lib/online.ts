/**
 * Several real games at once (T-143, T-180): headless browsers that find each other through an introduction server of
 * their own, so nothing leaves this computer. Shared by scripts/online-smoke.ts, online-courts.ts, online-hearth.ts and online-nights.ts.
 */
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep, withBrowserSession, type BrowserSession } from './cdp.ts';

/** `--real` goes through the public servers the game uses; `--shots DIR` keeps pictures. */
export const real = process.argv.includes('--real');
export const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1]! : null;

/** An MQTT broker, as far as the game uses one: whoever listens at a topic gets what is posted to it. */
function introducer(): Promise<Server> {
  const here = new Map<string, Set<Socket>>();
  const say = (s: Socket, body: Buffer) =>
    s.write(Buffer.concat([body.length < 126 ? Buffer.from([0x82, body.length]) : Buffer.from([0x82, 126, body.length >> 8, body.length & 255]), body]));
  const server = createServer();
  server.on('upgrade', (req, socket: Socket) => {
    const key = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Protocol: mqtt\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`);
    let held: Buffer = Buffer.alloc(0);
    socket.on('data', (chunk: Buffer) => {
      held = Buffer.concat([held, chunk]);
      for (;;) {
        if (held.length < 6) return;
        let n = held[1]! & 127;
        let at = 2;
        if (n === 126) {
          n = held.readUInt16BE(2);
          at = 4;
        }
        if (held.length < at + 4 + n) return;
        const mask = held.subarray(at, at + 4);
        const p = Buffer.from(held.subarray(at + 4, at + 4 + n)).map((b, i) => b ^ mask[i & 3]!);
        const op = held[0]! & 15;
        held = held.subarray(at + 4 + n);
        if (op === 8) return void socket.end();
        let body = 1;
        while (p[body]! & 128) body++;
        body++;
        const topic = (o: number) => Buffer.from(p.subarray(o + 2, o + 2 + ((p[o]! << 8) | p[o + 1]!))).toString();
        if (p[0]! >> 4 === 1) say(socket, Buffer.from([0x20, 2, 0, 0]));
        else if (p[0]! >> 4 === 8) {
          const t = topic(body + 2);
          here.set(t, (here.get(t) ?? new Set()).add(socket));
          say(socket, Buffer.from([0x90, 3, 0, 1, 0]));
        } else if (p[0]! >> 4 === 3) for (const s of here.get(topic(body)) ?? []) say(s, Buffer.from(p));
      }
    });
    const gone = () => here.forEach((set) => set.delete(socket));
    socket.on('close', gone);
    socket.on('error', gone);
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

const server = real ? null : await introducer();
/** Goes after the address of each game. */
export const address = server ? `?introducer=ws://127.0.0.1:${(server.address() as AddressInfo).port}` : '';

/** Runs `fn` with `n` browsers open at once. */
export async function together(n: number, fn: (s: BrowserSession[]) => Promise<void>, open: BrowserSession[] = []): Promise<void> {
  if (open.length === n) return fn(open);
  return withBrowserSession(`feil-online-${open.length}-`, (s) => together(n, fn, [...open, s]));
}

let step = 0;
export const ok = (what: string) => console.log(`  [${++step}] ok  ${what}`);
export function must(cond: unknown, what: string): asserts cond {
  if (!cond) throw new Error(what);
}
export async function picture(s: BrowserSession, name: string): Promise<void> {
  if (!shots) return;
  const { data } = (await s.cdp.send('Page.captureScreenshot', { format: 'png' })) as { data: string };
  writeFileSync(join(shots, `${name}.png`), Buffer.from(data, 'base64'));
}
export function finish(what: string): never {
  server?.close();
  console.log(`${what}: ${step}/${step} passed${real ? ', through the public servers' : ''}`);
  process.exit(0);
}

/** `--slow`: a poor line, a tenth to a fifth of a second late, with one quick word in twelve lost. */
export const slow = process.argv.includes('--slow');
export const SLOW = `const r = g.company.room; if (!r.__send) { const send = r.__send = r.send.bind(r); const late = () => 90 + Math.random() * 120; const line = []; let free = 0;
  r.send = (t, d, to, fast) => { const text = JSON.stringify(d ?? null); if (fast) { if (Math.random() > 1 / 12) setTimeout(() => send(t, JSON.parse(text), to, true), late()); return; }
    line.push(() => send(t, JSON.parse(text), to, false)); free = Math.max(free, performance.now() + late()); setTimeout(() => line.shift()(), free - performance.now()); }; }`;

/** Opens a new land of the Hearthwild with `games[0]` and lets the others in; and what one needs to see that they all keep the same one. */
export async function oneHearth(games: BrowserSession[], names: string[]) {
  const [host, ...guests] = games as [BrowserSession, BrowserSession, BrowserSession];
  const on = <T>(s: BrowserSession, code: string) => s.cdp.evaluate<T>(`(() => { const g = window.__hearth; ${code} })()`);
  const all = <T>(code: string) => Promise.all(games.map((s) => on<T>(s, code)));
  /** How things stand in each game, for whoever has to find out why something did not come. */
  const report = () => all<string>(`return !g ? document.body.innerText.slice(0, 200) : JSON.stringify({ t: g.t, day: g.s.day, time: g.s.time, hp: g.s.me.hp, lost: g.lost, abed: g.abed, sleeping: g.sleeping, page: g.panels.page, running: g.loop.isRunning, at: [g.me.body.x, g.me.body.y], foes: g.wild.foes.map((f) => f.k.id + f.st), friends: g.company && [...g.company.friends.values()].map((f) => [f.name, f.here, f.body.x, f.body.y, f.abed]) })`).catch(() => []);
  const until = (s: BrowserSession, expr: string, what: string, ms = 15_000) => s.waitFor(`(() => { const g = window.__hearth; return ${expr}; })()`, what, ms).catch(async (err) => { console.log((await report()).join('\n')); throw err; });
  const everybody = (expr: string, what: string, ms?: number) => Promise.all(games.map((s, i) => until(s, expr, `${what} (${names[i]})`, ms)));

  // A wanderer each, then the panel.
  await Promise.all(games.map(async (s, i) => {
    await s.cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await s.cdp.send('Page.navigate', { url: s.baseUrl + address });
    await s.waitFor(`document.querySelector('[data-title-online]:not([hidden])')`, 'title');
    await s.cdp.evaluate(`document.querySelector('[data-title-online]').click()`);
    await s.waitFor(`document.querySelector('[data-creator-begin]:not(:disabled)')`, 'creator');
    await s.cdp.evaluate(`(() => { const n = document.querySelector('[data-creator-name]'); n.value = '${names[i]}'; n.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-creator-begin]').click(); })()`);
    await s.waitFor(`document.querySelector('[data-online-hearth]')`, 'online panel');
  }));

  // A new land, opened to friends as one goes in.
  await host.cdp.evaluate(`document.querySelector('[data-online-hearth]').click()`);
  await host.waitFor(`document.querySelector('.hw-worlds [data-new], .hw-worlds [data-make]')`, 'the list of worlds', 30_000);
  must(await host.cdp.evaluate(`/your friends/.test(document.querySelector('.hw-worlds').textContent)`), 'the list says what the world is chosen for');
  await host.cdp.evaluate(`document.querySelector('.hw-worlds [data-new]')?.click()`);
  await host.waitFor(`document.querySelector('.hw-worlds [data-make]')`, 'a new land');
  await host.cdp.evaluate(`document.querySelector('.hw-worlds [data-make]').click()`);
  await until(host, `g?.company?.room.code`, 'the world is open', 60_000);
  const code = await on<string>(host, `return g.company.room.code`);
  const join = async (s: BrowserSession) => {
    await s.waitFor(`document.querySelector('[data-online-join]:not(:disabled)')`, 'join ready');
    await s.cdp.evaluate(`(() => { const i = document.querySelector('[data-online-code]'); i.value = '${code}'; document.querySelector('[data-online-join]').click(); })()`);
    await until(s, `g?.company?.friendly.length`, 'in the world of a friend', 60_000);
  };
  for (const s of guests) await join(s);
  const others = games.length - 1;
  await everybody(`g.company.friendly.length === ${others} && document.querySelectorAll('.g-party-row').length === ${others}`, 'all see each other');
  if (slow) await all(SLOW);

  // What a world is made of, in one number: the ground, the water, and what stands where with what in it.
  const sum = `const mix = (h, n) => Math.imul(h ^ n, 16777619); const of = (a) => { let h = 7; for (const x of a) h = mix(h, x); return h >>> 0; };
    const text = (s) => of([...s].map((x) => x.charCodeAt(0)));
    const things = [...g.w.things.values()].map((t) => t.k + ',' + t.c + ',' + t.r + ',' + (t.bag ?? []).map((b) => b ? b.id + b.n : '').join('.') + ',' + (t.d?.open ?? '') + (t.d?.out ?? '')).sort();`;
  const same = async (what: string, ms = 12_000) => {
    const end = Date.now() + ms;
    for (;;) {
      const seen = await all<string>(`${sum} return JSON.stringify([of(g.w.tile), of(g.w.wall), of(g.w.water), things.length, text(things.join(';')), g.s.glints, g.s.hearth.level])`);
      if (seen.every((x) => x === seen[0])) return;
      if (Date.now() > end) {
        const lists = await all<string[]>(`${sum} return things`);
        const odd = lists.map((l, i) => l.filter((x) => !lists[(i + 1) % lists.length]!.includes(x)).slice(0, 5));
        throw new Error(`${what}: the worlds differ ${seen.join(' ')} ${JSON.stringify(odd)}`);
      }
      await sleep(250);
    }
  };
  return { host, guests, on, all, until, everybody, same, code };
}
