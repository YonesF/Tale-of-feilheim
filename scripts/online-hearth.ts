/**
 * Several real games in one Hearthwild (T-180): one opens a world of theirs, two join with its code over WebRTC, and they
 * dig, build, fill a chest, fight, sleep and say goodbye together. Then the first opens it again, and everybody's bag is as it was.
 *
 *   npm run online-hearth                 # its own introduction server, nothing leaves this computer
 *   npm run online-hearth -- --slow       # over a poor line: a tenth to a fifth of a second late, one quick word in twelve lost
 *   npm run online-hearth -- --shots DIR  # keeps a picture of each game
 */
import { sleep, type BrowserSession } from './lib/cdp.ts';
import { DAY } from '../src/game/hearth/data/balance.ts';
import { finish, must, oneHearth, ok, picture, slow, SLOW, together } from './lib/online.ts';

const NAMES = ['Yrsa', 'Halvard', 'Sól'];

await together(3, async (games) => {
  const { host, guests, on, all, until, everybody, same, code } = await oneHearth(games, NAMES);
  must((await all<string>(`return g.s.name + g.w.cols`)).every((x, _, a) => x === a[0]), 'it is the same world');
  ok(`three stand in one Hearthwild, opened with the code ${code}`);
  await sleep(1500);
  for (const [i, s] of games.entries()) await picture(s, `hw-meet-${i}`);

  // Walking, seen by the others.
  await on(host, `g.me.place(g.w.spawn.c * 16, g.w.spawn.r * 16 - 22)`);
  for (const [i, s] of guests.entries()) await on(s, `g.me.place((g.w.spawn.c + ${3 + i * 3}) * 16, g.w.spawn.r * 16 - 40)`);
  await sleep(1200);
  await everybody(`g.company.friendly.every((f) => Math.abs(f.cx - g.me.cx) < 220)`, 'they stand side by side');
  for (const [i, s] of games.entries()) await picture(s, `hw-side-${i}`);

  const held = `(id) => g.s.me.bag.reduce((n, b) => n + (b?.id === id ? b.n : 0), 0) + g.drops.reduce((n, d) => n + (d.from === undefined && d.id === id ? d.n : 0), 0)`;
  const total = async (id: string) => (await all<number>(`return (${held})('${id}')`)).reduce((a, b) => a + b, 0);

  // The fire, and what it gives: to everybody.
  must(await on(host, `for (const d of [4, 5, 6, 3, 7, 8, 2, 9, -3, -4, 10, 11, 12]) { const c = g.w.spawn.c + d; if (g.hands.put(g.hands.item, c, g.w.top[c] - 1)) return true; } return false`), 'the host sets the fire down');
  await everybody(`g.mem.lit.length === 1 && g.s.done.includes('goal:hearth')`, 'the fire burns for all');
  await until(guests[0], `g.guide.now && g.guide.now.step.key !== 'light'`, 'the next thing to do');
  await sleep(600);
  for (const [i, s] of games.entries()) await picture(s, `hw-fire-${i}`);
  ok('the fire is set down by one and burns for all three');

  // One digs; the hole is there for all. Two set a block into the same hole at the same moment.
  const spot = await on<{ c: number; r: number }>(host, `return { c: g.w.spawn.c - 6, r: g.w.top[g.w.spawn.c - 6] }`);
  await on(guests[0], `for (let k = 0; k < 4; k++) g.hands.breakTile(${spot.c} + k, ${spot.r}, g.hands.item)`);
  await everybody(`[0, 1, 2, 3].every((k) => !g.w.solid(${spot.c} + k, ${spot.r}))`, 'the hole is there');
  for (const s of guests) await on(s, `g.s.me.bag[8] = { id: 'plank', n: 10 }; g.select(8)`);
  must(await on(guests[0], `return Boolean(g.hands.item)`), 'planks in hand');
  await Promise.all(guests.map((s) => on(s, `return g.hands.put(g.hands.item, ${spot.c} + 1, ${spot.r}, true)`)));
  await same('two blocks in one hole');
  await until(guests[1], `true`, 'on');
  await sleep(1500);
  const planks = await total('plank');
  must(planks === 19, `one of the two blocks went back into its bag: ${planks} of 19`);
  ok('a hole dug by one is there for all, and two blocks in one place cost one');

  // One chest, and two who take the same heap out of it at the same moment.
  const by = await on<number>(host, `g.wild.harm = () => false; g.s.me.bag[6] = { id: 'timber-chest', n: 1 }; g.s.me.bag[7] = { id: 'timber-bed', n: 3 }; g.select(6);
    for (let d = 2; d < 40; d++) for (const c of [g.w.spawn.c - d, g.w.spawn.c + d]) if (g.hands.put(g.hands.item, c, g.w.top[c] - 1, true)) return c; return -1`);
  must(by > 0, 'the chest stands');
  const chest = `[...g.w.things.values()].find((t) => t.k === 'timber-chest' && t.c <= ${by} && t.c > ${by - 3})`;
  for (const s of guests) await on(s, `g.wild.harm = () => false`);
  const wood = await total('wood');
  await on(host, `const t = ${chest}; t.bag[0] = { id: 'wood', n: 40 }; t.bag[1] = { id: 'stone', n: 7 };`);
  await everybody(`${chest}?.bag[0]?.n === 40`, 'everybody sees what is in the chest');
  await Promise.all(guests.map((s, i) => on(s, `const t = ${chest}; const b = t.bag[0]; b.n -= ${10 + i * 5}; const n = g.s.me.bag.findIndex((q) => !q); g.s.me.bag[n] = { id: 'wood', n: ${10 + i * 5} };`)));
  await same('one chest, two hands');
  must((await on<number>(host, `return ${chest}.bag[0].n`)) === 15, 'what is left of the heap');
  must((await total('wood')) - wood === 25, 'no wood was lost or made');
  ok('two take out of one chest at once, and nothing is lost or doubled');

  // A window open on it is drawn anew when somebody else puts something in.
  await on(guests[0], `g.panels.chest(${chest})`);
  await until(guests[0], `document.querySelectorAll('[data-at^="chest:"]').length > 10`, 'the chest is open');
  await on(guests[1], `(${chest}).bag[5] = { id: 'plank', n: 3 }`);
  await until(guests[0], `document.querySelector('[data-at="chest:5"]')?.textContent.includes('3')`, 'what a friend puts in shows in the open window');
  await picture(guests[0], 'hw-chest');
  await on(guests[0], `g.ui.closePanel()`);
  ok('an open chest shows what a friend puts into it');

  // Something thrown to a friend.
  await on(guests[0], `g.s.me.bag[9] = { id: 'rope', n: 4 }; g.me.facing = 1; const f = g.company.friends.get(2); g.me.place(f.body.x - 40, f.body.y); g.panels.act('dropit', 'rope')`);
  await until(guests[1], `g.s.me.bag.some((b) => b?.id === 'rope' && b.n === 4)`, 'the friend picks it up');
  await sleep(500);
  must((await total('rope')) === 4, 'and it is there once');
  ok('what one throws the other catches');

  // A creature that one game moves, and a friend strikes.
  await on(guests[0], `g.wild.settle = () => undefined; const f = g.wild.spawn('bristle', g.me.cx + 70, g.me.foot - 20, true); f.hp = f.max = 60; window.__f = f`);
  await everybody(`g.wild.foes.some((f) => f.k.id === 'bristle')`, 'the creature is seen by all');
  await sleep(900);
  for (const [i, s] of games.entries()) await picture(s, `hw-foe-${i}`);
  const apart = await Promise.all(games.map((s) => on<number[]>(s, `const f = g.wild.foes.find((f) => f.k.id === 'bristle'); return [Math.round(f.x), Math.round(f.foot)]`)));
  must(apart.every(([x, y]) => Math.abs(x! - apart[0]![0]!) < (slow ? 140 : 60) && Math.abs(y! - apart[0]![1]!) < 40), `it stands at ${JSON.stringify(apart)}`);
  await on(host, `g.me.place(g.company.friends.get(1).body.x, g.company.friends.get(1).body.y); window.__hit = setInterval(() => { const f = g.wild.foes.find((f) => f.k.id === 'bristle'); if (!f || f.st === 'die') clearInterval(window.__hit); else f.damage(8, g.me.cx, 0.2, g.wild.field); }, 150)`);
  await everybody(`!g.wild.foes.some((f) => f.k.id === 'bristle' && f.st !== 'die')`, 'it falls for all');
  ok('a creature is the same for all, and falls under a friend’s blows');

  // The night passes when everybody lies down.
  const bed = await on<number>(host, `g.select(7); for (let d = 2; d < 60; d++) for (const c of [g.w.spawn.c - d, g.w.spawn.c + d]) if (g.hands.put(g.hands.item, c, g.w.top[c] - 1, true)) return c; return -1`);
  must(bed > 0, 'a bed stands');
  // The first day of a new land stands still until its first steps are taken.
  await all(`g.s.path = 0`);
  await on(host, `g.wild.foes.length = 0; g.s.time = ${DAY.long * 0.7}`);
  await everybody(`g.hour > 0.68`, 'evening for all');
  const day = await on<number>(host, `return g.s.day`);
  const liesDown = `const t = [...g.w.things.values()].find((t) => t.k === 'timber-bed'); g.wild.foes.length = 0; g.sleep(t); return g.abed || g.sleeping > 0`;
  must(await on(guests[0], liesDown), 'the first lies down');
  await until(host, `g.company.friends.get(1).abed`, 'the others see it');
  await sleep(900);
  must((await on<number>(host, `return g.s.day`)) === day, 'the night waits for the others');
  await picture(guests[0], 'hw-abed');
  must(await on(host, liesDown), 'the host lies down');
  must(await on(guests[1], liesDown), 'and the last');
  await everybody(`g.s.day === ${day + 1} && !g.abed && !g.sleeping && g.s.me.hp === g.q.full`, 'morning for all', 20_000);
  await same('the morning');
  ok('the night passes when all have lain down');

  // Everybody at once: ten seconds of digging and building over one another.
  await Promise.all(games.map((s, i) => on(s, `const t0 = performance.now(); let k = ${i * 7919 + 1}; const rnd = (n) => { k = Math.imul(k ^ (k >>> 13), 1540483477) + 12345 | 0; return Math.abs(k) % n; };
    g.s.me.bag[8] = { id: 'plank', n: 400 }; g.s.me.bag[5] = { id: 'timber-torch', n: 60 };
    window.__work = setInterval(() => { if (performance.now() - t0 > 10000) { clearInterval(window.__work); window.__work = 0; return; }
      const c = g.w.spawn.c - 14 + rnd(28), r = g.w.top[c] - 3 + rnd(9);
      const n = rnd(10); g.select(n < 3 ? 5 : 8);
      if (n < 5) { if (g.w.solid(c, r)) g.hands.breakTile(c, r, null); } else g.hands.put(g.hands.item, c, r, true); }, 45)`)));
  await sleep(4000);
  // Meanwhile one looks at something else: their game goes on without a picture.
  await on(guests[1], `Object.defineProperty(document, 'hidden', { get: () => window.__away, configurable: true }); window.__away = true; document.dispatchEvent(new Event('visibilitychange')); window.__t0 = g.t`);
  await sleep(2500);
  must((await on<number>(guests[1], `return g.t - window.__t0`)) > 1.8, 'the world goes on in a window that is not looked at');
  await on(guests[1], `window.__away = false; document.dispatchEvent(new Event('visibilitychange'))`);
  await sleep(4500);
  await picture(host, 'hw-work');
  await same('after ten seconds of three building over one another', 20_000);
  must((await all<boolean>(`const b = g.me.body; return !g.w.solid(Math.floor((b.x + 5) / 16), Math.floor((b.y + 8) / 16))`)).every(Boolean), 'and nobody is walled in');
  ok('ten seconds of three building over one another end in the same world, to the last block');

  // One goes home and comes back: their bag, and where they stood, waited for them.
  const bag = `JSON.stringify(g.s.me.bag.map((b) => b && b.id + b.n))`;
  await on(guests[0], `g.drops.length = 0; g.s.me.bag[3] = { id: 'iron-bar', n: 17 }`);
  const mine = await on<string>(guests[0], `return ${bag}`);
  const stood = await on<number>(guests[0], `return Math.round(g.me.body.x)`);
  await on(guests[0], `void g.leave()`);
  await guests[0].waitFor(`/You have left the world of Yrsa/.test(document.querySelector('.hw-worlds')?.textContent ?? '')`, 'the guest is among their own worlds again');
  await until(host, `g.company.friendly.length === 1`, 'the host sees them go');
  must(!(await guests[0].cdp.evaluate(`document.querySelector('.hw-worlds [data-open]') !== null`)), 'the friend’s world is not among theirs');
  const again = async (s: BrowserSession, c: string) => {
    await s.cdp.evaluate(`document.querySelector('.hw-worlds [data-back], .hw-worlds [data-up]').click()`);
    await s.waitFor(`document.querySelector('[data-title-online]:not([hidden])') && !document.querySelector('.hw-worlds')`, 'the title');
    await sleep(700);
    await s.cdp.evaluate(`document.querySelector('[data-title-online]').click()`);
    await s.waitFor(`document.querySelector('[data-online-join]:not(:disabled)')`, 'the online panel');
    await s.cdp.evaluate(`(() => { window.__hearth = null; const i = document.querySelector('[data-online-code]'); i.value = '${c}'; document.querySelector('[data-online-join]').click(); })()`);
    await until(s, `g?.company?.friendly.length`, 'back in the world of the friend', 60_000);
  };
  await again(guests[0], code);
  must((await on<string>(guests[0], `return ${bag}`)) === mine, `the bag is as it was: ${mine} then ${await on<string>(guests[0], `return ${bag}`)}`);
  must(Math.abs((await on<number>(guests[0], `return Math.round(g.me.body.x)`)) - stood) < 40, 'and so is the place');
  if (slow) await on(guests[0], SLOW);
  await same('after coming back');
  ok('a guest who leaves finds their bag and their place again');

  // The host goes: it is said, and everything is kept.
  const last = await on<string>(guests[0], `return ${bag}`);
  await on(host, `void g.leave()`);
  for (const s of guests) await s.waitFor(`/closed their world/.test(document.querySelector('.hw-worlds')?.textContent ?? '')`, 'the guests are told');
  await host.waitFor(`document.querySelector('.hw-worlds [data-open]')`, 'the world is in the host’s list', 20_000);
  await host.cdp.evaluate(`window.__hearth = null; document.querySelector('.hw-worlds [data-open]').click()`);
  await until(host, `g?.t > 0.5 && !g.company`, 'opened alone', 30_000);
  await on(host, `g.panels.pause()`);
  await host.waitFor(`document.querySelector('[data-invite]')`, 'the pause menu offers to invite');
  await picture(host, 'hw-pause-alone');
  await host.cdp.evaluate(`document.querySelector('[data-invite]').click()`);
  await until(host, `g.company?.room.code && document.querySelector('.g-online strong')`, 'opened to friends from the pause menu', 30_000);
  await again(guests[0], await on<string>(host, `return g.company.room.code`));
  await until(host, `document.querySelector('[data-go-to="1"]')`, 'the open menu has a way to them');
  await picture(host, 'hw-pause');
  must((await on<string>(guests[0], `return ${bag}`)) === last, 'what a guest carried is still theirs in a world opened anew');
  ok('the world is saved with everybody’s bag, and opened to friends again from the pause menu');

  // To a friend, and alone again.
  await on(guests[0], `g.me.place(g.me.body.x + 900, 200)`);
  await sleep(2500);
  await host.cdp.evaluate(`document.querySelector('[data-go-to="1"]').click()`);
  await until(host, `Math.abs(g.me.cx - g.company.friends.get(1).cx) < 60`, 'the host stands beside them');
  await sleep(700);
  await picture(host, 'hw-goto');
  await on(host, `g.panels.map()`);
  await sleep(500);
  await picture(host, 'hw-map');
  await on(host, `g.ui.closePanel(); g.panels.pause()`);
  await host.cdp.evaluate(`document.querySelector('[data-uninvite]').click()`);
  await guests[0].waitFor(`/closed their world/.test(document.querySelector('.hw-worlds')?.textContent ?? '')`, 'the guest is told');
  await until(host, `!g.company && !document.querySelector('.g-party') && document.querySelector('[data-invite]')`, 'alone again');
  ok('one goes to a friend from the menu, and plays alone again');

  for (const s of games) s.assertNoErrors('online-hearth');
  finish('online-hearth');
});
