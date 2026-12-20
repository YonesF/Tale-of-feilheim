/**
 * The online test with four real games (T-143): four headless browsers make a wanderer each, one opens a world, three
 * join with its code over WebRTC, and they share foes, hits, an ordeal, digging, a dungeon and a farewell.
 *
 *   npm run online-smoke                 # its own introduction server, nothing leaves this computer
 *   npm run online-smoke -- --real       # through the public servers the game uses
 *   npm run online-smoke -- --shots DIR  # keeps a picture of each game
 */
import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep, withBrowserSession, type BrowserSession } from './lib/cdp.ts';
import { BOUTS } from '../src/game/data/colosseum.ts';

const real = process.argv.includes('--real');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const N = 4;
const NAMES = ['Yrsa', 'Håkon the Grey', 'Sól', 'Bran'];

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
const address = server ? `?introducer=ws://127.0.0.1:${(server.address() as AddressInfo).port}` : '';

/** Runs `fn` with `n` browsers open at once. */
async function together(n: number, fn: (s: BrowserSession[]) => Promise<void>, open: BrowserSession[] = []): Promise<void> {
  if (open.length === n) return fn(open);
  return withBrowserSession(`feil-online-${open.length}-`, (s) => together(n, fn, [...open, s]));
}

let step = 0;
const ok = (what: string) => console.log(`  [${++step}] ok  ${what}`);
function must(cond: unknown, what: string): asserts cond {
  if (!cond) throw new Error(what);
}

await together(N, async (games) => {
  const [host, ...guests] = games;
  const on = <T>(s: BrowserSession, code: string) => s.cdp.evaluate<T>(`(() => { const g = window.__game; ${code} })()`);
  const all = <T>(code: string) => Promise.all(games.map((s) => on<T>(s, code)));
  const until = (s: BrowserSession, expr: string, what: string, ms = 20_000) => s.waitFor(`(() => { const g = window.__game; return ${expr}; })()`, what, ms);

  // A wanderer each, then the panel.
  for (const [i, s] of games.entries()) {
    await s.cdp.send('Page.navigate', { url: s.baseUrl + address });
    await s.waitFor(`document.querySelector('[data-title-online]:not([hidden])')`, 'title');
    await s.cdp.evaluate(`document.querySelector('[data-title-online]').click()`);
    await s.waitFor(`document.querySelector('[data-creator-begin]:not(:disabled)')`, 'creator');
    // Two name their wanderer in the creator; the other two leave it empty, as many did, and are asked for it later.
    if (i < 2) await s.cdp.evaluate(`(() => { const n = document.querySelector('[data-creator-name]'); n.value = '${NAMES[i]}'; n.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await s.cdp.evaluate(`document.querySelector('[data-creator-begin]').click()`);
    await s.waitFor(`document.querySelector('[data-online-host]')`, 'online panel');
    if (i < 2) must((await s.cdp.evaluate<string>(`document.querySelector('[data-online-name]').value`)) === NAMES[i], 'the panel knows the name from the creator');
    else {
      await s.cdp.evaluate(`(() => { document.querySelector('[data-online-code]').value = 'ABCDE'; document.querySelector('[data-online-join]').click(); })()`);
      await s.waitFor(`/name first/.test(document.querySelector('[data-online-says]').textContent)`, 'a nameless wanderer is asked for a name');
      await s.cdp.evaluate(`document.querySelector('[data-online-name]').value = '${NAMES[i]}'`);
    }
  }
  ok('each makes a wanderer and comes to the online panel');

  await guests[0].cdp.evaluate(`(() => { const i = document.querySelector('[data-online-code]'); i.value = 'ZZZZZ'; document.querySelector('[data-online-join]').click(); })()`);
  await guests[0].waitFor(`/No world answered/.test(document.querySelector('[data-online-says]').textContent)`, 'an unknown code is said to be one', 30_000);
  ok('a wrong code is answered in words');

  await host.cdp.evaluate(`document.querySelector('[data-online-host]').click()`);
  await until(host, `g?.together?.room.code`, 'host in their world', 30_000);
  const code = await on<string>(host, `return g.together.room.code`);
  for (const s of guests) {
    await s.waitFor(`!document.querySelector('[data-online-join]').disabled`, 'join ready');
    await s.cdp.evaluate(`(() => { const i = document.querySelector('[data-online-code]'); i.value = ' ${code.toLowerCase()} '; i.dispatchEvent(new Event('input')); document.querySelector('[data-online-join]').click(); })()`);
  }
  for (const s of guests) await until(s, `g?.together`, 'guest in the world', 40_000);
  for (const s of games) await until(s, `g.together.company.length === 3`, 'all four see each other');
  for (const [i, s] of games.entries()) {
    await s.waitFor(`document.querySelectorAll('.g-party-row b').length === 3`, 'the list of players');
    const seen = await s.cdp.evaluate<string[]>(`[...document.querySelectorAll('.g-party-row b')].map((b) => b.textContent)`);
    must(seen.sort().join() === NAMES.filter((_, k) => k !== i).sort().join(), `game ${i} sees ${seen}`);
    must((await s.cdp.evaluate<string>(`JSON.parse(localStorage.getItem('yf:adventure')).character.look.name`)) === NAMES[i], 'the name stays with the wanderer');
  }
  ok(`four joined with code ${code} and see each other in the town`);

  // Out on the road, beside a lone foe.
  await on(host, `g.enter('wilds', 'west', false)`);
  await until(host, `g.area.id === 'wilds' && g.together.keeps`, 'host keeps the road');
  const foe = await on<{ x: number; y: number }>(host, `
    const f = g.foes.find((f) => f.kind === 'hound' && f.x > 900 && !f.dead); g.combat.hp = 5;
    g.player.x = f.x - 60; g.player.y = f.y - 24; return { x: f.x, y: f.y };`);
  for (const s of guests) {
    await until(s, `g.together.others.get(0).shot.area === 'wilds' && g.together.others.get(0).shot.x > 800`, 'the host is seen to go');
    await on(s, `g.goTo(0)`);
  }
  for (const s of games) await until(s, `g.area.id === 'wilds' && g.together.company.length === 3`, 'all on the road');
  for (const s of guests) await until(s, `g.foes.length > 100`, 'the host’s foes arrive');
  const counts = await all<number>(`return g.foes.length`);
  must(Math.max(...counts) - Math.min(...counts) <= 1, `foes: ${counts}`);
  ok(`Go to a friend works, and all four have the same ${counts[0]} foes`);

  // Four blades, one hound. The wanderers are made safe so only the foe can fall.
  await all(`g.combat.hurtPlayer = () => undefined;`);
  const where = await all<[number, number]>(`const f = g.foes.filter((f) => f.kind === 'hound').sort((a, b) => Math.abs(a.x - ${foe.x}) - Math.abs(b.x - ${foe.x}))[0]; return [Math.round(f.x), Math.round(f.y)];`);
  must(where.every(([x]) => Math.abs(x - where[0][0]) < 40), `the hound stands at ${JSON.stringify(where)}`);
  await all(`g.cam.x = g.player.x - g.r.w / 2; g.player.x += [0, 34, -30, 62][g.together.room.slot];`);
  await sleep(1500);
  if (shots) for (const [i, s] of games.entries()) {
    const { data } = (await s.cdp.send('Page.captureScreenshot', { format: 'png' })) as { data: string };
    writeFileSync(join(shots, `road-${i}.png`), Buffer.from(data, 'base64'));
  }
  const souls = await all<number>(`return g.save.character.souls`);
  await on(guests[2], `
    const f = g.foes.filter((f) => f.kind === 'hound').sort((a, b) => Math.abs(a.x - ${foe.x}) - Math.abs(b.x - ${foe.x}))[0];
    window.__t = f; const t = setInterval(() => { if (f.dead) clearInterval(t); else f.hit(1, 1, g.api); }, 120);`);
  await until(guests[2], `window.__t.dead`, 'a guest fells the hound');
  for (const s of games) await until(s, `g.foes.filter((f) => f.kind === 'hound' && !f.dead && Math.abs(f.x - ${foe.x}) < 90).length === 0`, 'it falls for everyone');
  await sleep(700);
  const soulsLying = await all<number>(`return g.loot.pickups.filter((k) => k.kind === 'soul').length + g.save.character.souls`);
  must(soulsLying.every((n, i) => n > souls[i]), `souls for each: ${souls} then ${soulsLying}`);
  ok('a guest’s blade fells a foe for all four, and each gets souls');

  // A blow of the keeper's foe on a guest.
  await all(`delete g.combat.hurtPlayer;`);

  // Panels do not stop the world.
  await on(host, `g.openPause()`);
  must(await host.cdp.evaluate<boolean>(`Boolean(document.querySelector('[data-go-to]')) && /${code}/.test(document.querySelector('.g-online').textContent)`), 'the pause menu shows the code and the friends');
  const t0 = await on<number>(host, `return g.time`);
  await sleep(1200);
  const t1 = await on<number>(host, `return g.time`);
  must(t1 > t0 + 0.2, `the world goes on under the host’s menu: ${t0} then ${t1}, loop ${await on(host, 'return g.loop.isRunning')}, hidden ${await on(host, 'return document.hidden')}, held ${await on(host, 'return g.feel.hitstop')}, frame ${await on(host, 'return JSON.stringify(g.perf)')}`);
  if (shots) {
    const { data } = (await host.cdp.send('Page.captureScreenshot', { format: 'png' })) as { data: string };
    writeFileSync(join(shots, 'pause.png'), Buffer.from(data, 'base64'));
  }
  await on(host, `g.ui.closePanel()`);
  ok('the pause menu shows the code, and the world goes on under it');

  // Digging.
  const dug = await on<[number, number]>(guests[0], `const c = Math.floor(g.player.x / 16) + 3; let r = 0; while (g.area.tiles[r][c] !== '#') r++; g.editTile(c, r, '.'); return [c, r];`);
  for (const s of games) await until(s, `g.area.tiles[${dug[1]}][${dug[0]}] === '.' && g.grid.cells[${dug[1]} * g.area.cols + ${dug[0]}] === 0`, 'the hole is there for all');
  ok('a tile dug by one is gone for all');

  // An ordeal a guest begins.
  await all(`const e = g.ents.find((e) => e.id?.startsWith('ordeal-')); g.player.x = e.x - 5; g.player.y = e.y - 24; g.combat.hp = g.maxHp;`);
  await sleep(400);
  await on(guests[1], `g.interact(g.ents.find((e) => e.id?.startsWith('ordeal-')))`);
  await until(host, `g.ordeals.active`, 'the keeper runs the ordeal');
  for (const s of games) await s.waitFor(`/ordeal/i.test(document.querySelector('.g-root, #adventure').textContent)`, 'the ordeal’s bar shows for all');
  await all(`g.combat.hurtPlayer = () => undefined;`);
  const before = await all<number>(`return g.save.character.souls`);
  await on(guests[0], `const t = setInterval(() => { for (const f of g.foes) if (!f.dead && Math.abs(f.x - g.player.x) < 300) f.hit(9, 1, g.api); }, 250); window.__kill = t;`);
  for (const [i, s] of games.entries()) await until(s, `g.save.character.souls >= ${before[i]} + 70`, 'everyone is paid', 40_000);
  await on(guests[0], `clearInterval(window.__kill)`);
  ok('a guest wakes a cursed stone, they win it together and all are paid');

  // The waystones, and each other on the map and the compass.
  await on(guests[2], `const e = g.ents.find((e) => e.id === 'way-e'); g.player.x = e.x - 5; g.player.y = e.y - 24; g.interact(e); g.combat.hurtPlayer = () => undefined;`);
  for (const s of games) await until(s, `g.save.progress.flags['way.e'] && g.ents.find((e) => e.id === 'way-e').lit`, 'the stone is awake for all');
  await on(host, `g.combat.hp = 2; g.openMap()`);
  await host.waitFor(`document.querySelectorAll('.wm-friend').length === 3 && document.querySelector('[data-marker="way-e"]')`, 'three friends and the stone on the map');
  const far = `[...document.querySelectorAll('.wm-friend')].map((e) => Number(e.style.getPropertyValue('--fy')))`;
  await host.waitFor(`(() => { const x = ${far}; return Math.max(...x) - Math.min(...x) > 0.05; })()`, 'the one who went far stands apart on the map, which moves with them');
  await sleep(1500);
  if (shots) {
    const { data } = (await host.cdp.send('Page.captureScreenshot', { format: 'png' })) as { data: string };
    writeFileSync(join(shots, 'map.png'), Buffer.from(data, 'base64'));
  }
  const level = await on<number>(host, `g.ui.closePanel(); g.enter('wilds', 'way-e'); return g.save.progress.xp.total;`);
  await until(host, `Math.abs(g.player.x - g.ents.find((e) => e.id === 'way-e').x) < 60 && g.fade.dir === 0`, 'the host travels to the stone');
  const after = await on<number[]>(host, `return [g.combat.hp, g.maxHp, g.save.progress.xp.total]`);
  must(after[0]! < after[1]! - 1, `travelling by stone heals nothing: ${after[0]} of ${after[1]}, XP ${level} then ${after[2]}`);
  await host.waitFor(`document.querySelectorAll('.g-mm-friend').length === 3 && document.querySelectorAll('.g-mm-friend.is-west').length === 2`, 'the compass points west to the two left behind');
  await sleep(1500);
  if (shots) {
    const { data } = (await host.cdp.send('Page.captureScreenshot', { format: 'png' })) as { data: string };
    writeFileSync(join(shots, 'stone.png'), Buffer.from(data, 'base64'));
  }
  ok('a waystone woken by one is awake for all, and friends show on the map and the compass');

  // The Colosseum (T-146), two together: the second strikes the gong, one falls and rises as the bout is won.
  const pair = [guests[0], guests[1]] as const;
  for (const s of pair) {
    await on(s, `delete g.combat.hurtPlayer; g.combat.hp = g.maxHp; g.enter('colosseum', 'entry')`);
    await until(s, `g.area.id === 'colosseum' && g.fade.dir === 0`, 'the gates open', 30_000);
  }
  await until(pair[0], `g.together.keeps && g.together.company.length === 1`, 'the first in keeps the sand');
  await on(pair[1], `g.interact(g.ents.find((e) => e.id === 'gong'))`);
  // The gong first asks which class to fight as (T-158): the guest takes the Bulwark's, for this run only.
  await until(pair[1], `document.querySelectorAll('[data-gong] [data-class]').length === 4`, 'the gong asks who steps onto the sand');
  await on(pair[1], `document.querySelector('[data-class="bulwark"]').click()`);
  await until(pair[1], `g.heroLook.cls === 'bulwark' && g.trial.look.cls !== 'bulwark'`, 'the guest fights as a Bulwark, and is still their own outside');
  for (const s of pair) await until(s, `g.colosseum.running && g.foes.some((f) => f.kind === 'ghoul-warden')`, 'the first champion stands before both');
  await until(pair[0], `g.colosseum.phase === 'fight'`, 'the fight begins');
  must((await on<number>(pair[0], `return g.foes.find((f) => f.kind === 'pit').depth`)) === 1, 'the pit is deeper for two');
  await on(pair[0], `g.combat.inv = 0; g.combat.hp = 1; g.combat.hurtPlayer(3, g.player.x + 20)`);
  await until(pair[0], `g.combat.dying && g.combat.dying.t > 3`, 'one falls, and waits');
  // The death screen (T-152) while the other fights on: a light veil, and what the fallen waits for.
  await until(pair[0], `Boolean(document.querySelector('.g-fallen.is-waiting:not([hidden])')) && document.querySelector('.g-fallen-after').textContent === 'Your company fights on · You rise if they win'`, 'the fallen sees the screen, and waits');
  await on(pair[1], `g.combat.hurtPlayer = () => undefined; const t = setInterval(() => { const f = g.foes.find((f) => f.kind === 'ghoul-warden'); if (!f || f.dead) clearInterval(t); else f.hit(0.8 / (f.vigor || 1), 1, g.api); }, 90);`);
  for (const s of pair) await until(s, `g.save.progress.flags['colosseum.bout.0'] && !g.combat.dying && g.combat.hp === g.maxHp`, 'both win it, and the fallen rises whole', 40_000);
  await until(pair[0], `document.querySelector('.g-fallen').hidden`, 'the death screen goes with the win');
  // Each is dealt cards of their own (T-148); the next champion waits until both have chosen.
  for (const s of pair) await until(s, `g.boonStep === 'cards' && document.querySelectorAll('[data-boon]').length === 4`, 'both are dealt four cards', 20_000);
  await sleep(1600);
  if (shots) {
    const { data } = (await pair[1].cdp.send('Page.captureScreenshot', { format: 'png' })) as { data: string };
    writeFileSync(join(shots, 'cards.png'), Buffer.from(data, 'base64'));
  }
  const choose = async (s: (typeof pair)[number], i: number) => {
    await on(s, `g.takeBoon(g.boonOffer[${i}])`);
    await until(s, `g.boonStep === 'tree' && g.points >= 1`, 'a skill point follows the card', 10_000);
    await on(s, `g.ui.closePanel()`);
    // The next champion waits for the Ready button (T-159).
    await until(s, `g.boonStep === 'ready' && !document.querySelector('.g-ready').hidden`, 'the Ready button shows', 10_000);
    await on(s, `document.querySelector('.g-ready').click()`);
    await until(s, `g.boonStep === null`, 'ready is said', 10_000);
  };
  await choose(pair[1], 0);
  await sleep(1200);
  must((await on<string>(pair[0], `return g.colosseum.phase`)) === 'choice', 'the next bout waits for the one still choosing');
  await choose(pair[0], 1);
  must((await Promise.all(pair.map((s) => on<number>(s, `return g.trial.hand.length`)))).every((n) => n >= 1), 'each holds a hand of their own');
  for (const s of pair) await until(s, `g.colosseum.bout === 1 && g.foes.some((f) => f.kind === 'hart')`, 'the next champion comes for both', 20_000);
  // The king of it, seen from both sides: his whole length is there for the one who only mirrors him.
  await on(pair[0], `g.colosseum.reset(); g.foes = []; g.colosseum.start(23)`);
  for (const s of pair) await until(s, `g.colosseum.bout === 23 && g.foes.some((f) => f.kind === 'centipede' && f.segs.length > 10)`, 'the thousand-legged king for both', 20_000);
  // His arts are told in one word, and fly in both games (T-151).
  for (const s of pair) await until(s, `g.foes.some((f) => f.kind === 'centipede' && f.arts.shots.length > 0)`, 'the boss’s arts in both games', 20_000);
  await sleep(4500);
  if (shots) for (const [i, s] of pair.entries()) {
    const { data } = (await s.cdp.send('Page.captureScreenshot', { format: 'png' })) as { data: string };
    writeFileSync(join(shots, `colosseum-${i}.png`), Buffer.from(data, 'base64'));
  }
  const heads = await Promise.all(pair.map((s) => on<number>(s, `return g.foes.find((f) => f.kind === 'centipede').x`)));
  must(Math.abs(heads[0]! - heads[1]!) < 90, `the king’s head at ${heads}`);
  for (const s of pair) await on(s, `delete g.combat.hurtPlayer; g.combat.inv = 0; g.combat.hp = 1; g.combat.hurtPlayer(3, g.player.x + 20)`);
  for (const s of pair) await until(s, `!document.querySelector('.g-fallen').hidden && !document.querySelector('.g-fallen').classList.contains('is-waiting') && document.querySelector('.g-fallen-line').textContent === ${JSON.stringify(BOUTS[23]!.death)}`, 'both fall: each sees the king’s own line on the death screen');
  for (const s of pair) await until(s, `!g.colosseum.running && !g.combat.dying && g.combat.hp === g.maxHp && g.foes.every((f) => f.kind !== 'centipede') && g.trial.hand.length === 0`, 'both fall: the run is over, the cards are gone and both stand again', 30_000);
  for (const s of pair) {
    await on(s, `g.combat.hurtPlayer = () => undefined; g.enter('wilds', 'way-e')`);
    await until(s, `g.area.id === 'wilds' && g.fade.dir === 0 && !g.trial`, 'back on the road, themselves again');
  }
  ok('two fight in the Colosseum: one gong, one champion, the fallen rises with the win, each chooses a card, and both falling ends it');

  // Down into a delve, and the keeper's farewell.
  const slot = await on<number>(guests[0], `return g.together.room.slot`);
  await on(guests[0], `g.enter('cellar', 'entry')`);
  await until(guests[0], `g.area.id === 'cellar' && g.together.keeps && g.foes.length > 3`, 'a guest keeps the dungeon it enters first');
  await until(guests[1], `g.together.others.get(${slot}).shot.area === 'cellar'`, 'the first is seen to go down');
  await on(guests[1], `g.goTo(${slot})`);
  await until(guests[1], `g.area.id === 'cellar' && !g.together.keeps && g.foes.length > 3`, 'the next one mirrors it');
  await on(guests[0], `g.enter('crypt', 'entry')`);
  await sleep(600);
  must((await on<string>(guests[0], `return g.area.id`)) === 'cellar', 'the crypt is closed in the test');
  await on(guests[0], `g.exit()`);
  await until(guests[1], `g.together.keeps && g.foes.length > 3 && g.together.others.size === 2`, 'the one left there takes over');
  for (const s of [host, guests[2]]) await until(s, `g.together.others.size === 2`, 'the leaver is gone from the list');
  ok('a guest leaves a dungeon, and the one left takes over its foes');

  const kept = await guests[0].cdp.evaluate<{ souls: number }>(`JSON.parse(localStorage.getItem('yf:adventure')).character`);
  must(kept.souls === 0, `nothing was saved (souls ${kept.souls})`);
  await on(host, `g.exit()`);
  for (const s of [guests[1], guests[2]]) await s.waitFor(`!document.querySelector('[data-title]').hidden`, 'back at the title when the host leaves');
  ok('nothing was saved, and the host leaving brings everyone to the title');
  for (const s of games) s.assertNoErrors('the online test');
});
server?.close();
console.log(`online smoke: ${step}/${step} passed${real ? ', through the public servers' : ''}`);
process.exit(0);
