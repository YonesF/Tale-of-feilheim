/**
 * What comes at a Hearthwild world, and who comes to live in it, with three real games in it (T-180): the fire is fed by a
 * guest, the Blank Tide stood out together, a keeper woken, handed on and laid to rest, a soul given back what was its own,
 * a neighbour spoken with, a lift ridden, a sealed room opened, and one who falls is on their feet again.
 *
 *   npm run online-nights                 # its own introduction server, nothing leaves this computer
 *   npm run online-nights -- --slow       # over a poor line
 *   npm run online-nights -- --shots DIR  # keeps a picture of each game
 */
import { sleep } from './lib/cdp.ts';
import { DAY } from '../src/game/hearth/data/balance.ts';
import { finish, must, oneHearth, ok, picture, slow, together } from './lib/online.ts';

const NAMES = ['Yrsa', 'Halvard', 'Sól'];

await together(3, async (games) => {
  const { host, guests, on, all, until, everybody, same } = await oneHearth(games, NAMES);
  const shoot = async (name: string) => { for (const [i, s] of games.entries()) await picture(s, `${name}-${i}`); };
  /** Everybody beside the host, a step apart. */
  const gather = async () => { for (const [i, s] of guests.entries()) await on(s, `const f = g.company.friends.get(0); g.me.place(f.body.x + ${i ? -24 : 24}, f.body.y)`); };
  const has = `(id) => g.s.me.bag.reduce((n, b) => n + (b?.id === id ? b.n : 0), 0) + g.drops.reduce((n, d) => n + (d.from === undefined && d.id === id ? d.n : 0), 0)`;
  await all(`g.s.path = 0; g.wild.harm = () => false`);
  must(await on(host, `for (const d of [4, 5, 6, 3, 7, 8, 2, 9, -3, -4, 10, 11, 12]) { const c = g.w.spawn.c + d; if (g.hands.put(g.hands.item, c, g.w.top[c] - 1)) return true; } return false`), 'the fire is set down');
  await everybody(`g.mem.lit.length === 1`, 'the fire burns for all');

  // A guest feeds it, and it grows for everybody.
  await on(guests[0], `const h = g.hearthThing(); g.me.place(h.c * 16 + 18, (h.r + 2) * 16 - 22); ['wood', 'stone'].forEach((id, i) => { g.s.me.bag[10 + i] = { id, n: 90 }; });
    window.__feed = setInterval(() => { if (g.s.hearth.level >= 2) clearInterval(window.__feed); else g.tend(g.hearthThing()); }, 400)`);
  await everybody(`g.s.hearth.level >= 2`, 'the fire has grown for all', 30_000);
  await sleep(900);
  await shoot('nights-fire');
  await same('the fire');
  ok('a guest feeds the fire, and it grows for all');

  // Water poured by a guest runs in the host's game, and is the same for all.
  const c0 = await on<number>(host, `return g.w.spawn.c - 22`);
  await on(guests[1], `for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) g.hands.breakTile(${c0} + k, g.w.top[${c0} + k] + j, null); const r = g.w.top[${c0} + 2]; g.w.water[(r - 1) * g.w.cols + ${c0} + 2] = 8; g.poured(${c0} + 2, r - 1)`);
  await until(host, `(() => { let n = 0; for (let c = ${c0 - 6}; c < ${c0 + 12}; c++) for (let r = g.w.top[c] - 4; r < g.w.top[c] + 8; r++) n += g.w.wet(c, r); return n >= 6; })()`, 'the water has run');
  await sleep(1200);
  await same('the water');
  ok('water poured by a guest runs for all');

  // The Tide.
  await on(host, `g.s.day = 9; g.s.tide.next = 9; g.s.time = ${DAY.long * 0.69}; const h = g.hearthThing(); g.me.place(h.c * 16 + 18, (h.r + 2) * 16 - 22)`);
  await sleep(600);
  await gather();
  await everybody(`Boolean(g.wild.tide)`, 'the Tide has come to all', 30_000);
  await everybody(`g.wild.foes.filter((f) => !f.beast).length >= 2`, 'and what comes with it is seen by all', 30_000);
  await sleep(2500);
  await shoot('nights-tide');
  const moved = await all<number>(`return g.wild.foes.filter((f) => !f.beast && f.far === null).length`);
  must(moved.reduce((a, b) => a + b, 0) > 0, 'somebody moves them');
  await all(`window.__fight = setInterval(() => { for (const f of g.wild.foes) if (!f.beast && f.st !== 'die' && Math.abs(f.x - g.me.cx) < 420) f.damage(40, g.me.cx, 0.1, g.wild.field); }, 200)`);
  // Hours are long: the waves are called one after another.
  await on(host, `window.__hurry = setInterval(() => { if (g.wild.tide) g.wild.tide.t = Math.min(g.wild.tide.t, 0.5); else clearInterval(window.__hurry); }, 100)`);
  await everybody(`!g.wild.tide && g.s.tide.beaten === 1`, 'it turns for all', 60_000);
  await all(`clearInterval(window.__fight)`);
  await until(host, `(${has})('memory-splinter') >= 3`, 'the host has what it left');
  for (const s of guests) await until(s, `(${has})('memory-splinter') >= 3`, 'and so has each guest');
  await shoot('nights-turned');
  await same('after the Tide');
  ok('the Blank Tide comes to all, is stood out together, and leaves each their own');

  // A keeper: more of it for three; it stays awake while anybody stands up to it, and goes on in another's game when its own walks off.
  const seal = await on<{ x: number; y: number; id: string }>(host, `g.s.time = ${DAY.long * 0.2}; g.wild.foes.length = 0; const t = [...g.w.things.values()].filter((t) => t.k === 'keeper-seal').sort((a, b) => a.r - b.r)[0]; return { x: t.c * 16 + 18, y: (t.r + 2) * 16 - 24, id: t.d.keeper }`);
  await all(`g.me.place(${seal.x}, ${seal.y})`);
  await sleep(1200);
  await on(host, `g.wild.wake([...g.w.things.values()].find((t) => t.k === 'keeper-seal' && t.d.keeper === '${seal.id}'))`);
  await everybody(`g.wild.keeper?.k.id === '${seal.id}'`, 'the keeper stands before all');
  await sleep(1500);
  await shoot('nights-keeper');
  const whole = await all<number>(`return g.wild.keeper.max`);
  must(whole.every((n) => n === whole[0]), `it is as strong for all: ${whole}`);
  await on(host, `g.me.place(g.me.body.x + 1600, g.me.body.y - 300)`);
  await until(host, `!g.wild.keeper || g.wild.keeper.far !== null`, 'the host lets go of it');
  await until(guests[0], `g.wild.keeper && g.wild.keeper.st !== 'die'`, 'it still stands');
  await sleep(800);
  must((await Promise.all(guests.map((s) => on<number>(s, `return g.wild.keeper?.far === null ? 1 : 0`)))).reduce((a, b) => a + b, 0) === 1, 'one of the two who stayed moves it now');
  await on(host, `g.me.place(${seal.x}, ${seal.y})`);
  await sleep(1500);
  await Promise.all(games.map((s) => on(s, `window.__fight = setInterval(() => { const f = g.wild.keeper; if (f && f.st !== 'die') f.damage(f.max / 24, g.me.cx, 0.1, g.wild.field); }, 260)`)));
  await everybody(`g.s.keepers.includes('${seal.id}') && !g.wild.keeper`, 'it rests, for all', 60_000);
  await all(`clearInterval(window.__fight)`);
  must((await on<number>(host, `return g.s.keepers.filter((k) => k === '${seal.id}').length`)) === 1, 'and is laid to rest once');
  await sleep(900);
  const left = await all<number>(`return g.drops.filter((d) => d.from === undefined).length + g.s.me.bag.filter(Boolean).length`);
  must(left.every((n) => n > 1), `it left something for each: ${left}`);
  ok('a keeper is fought together, goes on when the first walks away, and leaves something for each');

  // A soul waits by the fire; what was its own is in a guest's hand.
  await on(host, `g.wild.foes.length = 0; const h = g.hearthThing(); g.me.place(h.c * 16 + 18, (h.r + 2) * 16 - 22)`);
  await sleep(700);
  await gather();
  await on(host, `g.s.time = ${DAY.long * 0.72}; const q = g.town.add({ who: 'halla', look: 'halla', kind: 'guest', lost: true, x: g.me.cx + 40, y: g.me.foot, doing: 'wait', to: g.me.cx + 40 }); q.fade = 1`);
  await until(guests[0], `g.town.walkers.some((q) => q.who === 'halla' && q.far === 0 && q.fade > 0.5)`, 'the guest sees it');
  await shoot('nights-soul');
  await on(guests[0], `g.s.me.bag[13] = { id: 'ladle', n: 1 }; g.s.known.push('ladle'); g.town.give(g.town.walkers.find((q) => q.who === 'halla'), 'ladle')`);
  await everybody(`g.s.folk.halla?.back === 1`, 'it remembers a little, for all');
  await until(guests[0], `g.ui.busy`, 'and says so');
  await on(guests[0], `g.ui.endDialogue?.()`);
  ok('a guest gives a soul of the host’s game back what was its own');

  // Somebody lives here: seen by all where the host's game has them, and spoken with by a guest.
  await on(host, `g.s.folk.halla = { back: 3, sold: 0, home: true, bed: 0, met: true, talk: 0 }; g.town.walkers.length = 0; g.s.time = ${DAY.long * 0.3}`);
  await until(host, `g.town.walkers.some((q) => q.who === 'halla' && q.kind === 'folk')`, 'she is at home');
  for (const s of guests) await until(s, `g.town.walkers.some((q) => q.who === 'halla' && q.kind === 'folk' && q.far === 0)`, 'and seen by the guests');
  await sleep(1500);
  const at = await all<number>(`return Math.round(g.town.walkers.find((q) => q.who === 'halla').x)`);
  must(Math.max(...at) - Math.min(...at) < (slow ? 60 : 30), `she stands at ${at}`);
  await on(guests[1], `g.town.talk(g.town.walkers.find((q) => q.who === 'halla'))`);
  await until(guests[1], `g.ui.busy`, 'she answers');
  await until(host, `g.s.folk.halla.talk === 1`, 'and has said it, for all');
  await on(guests[1], `g.ui.endDialogue()`);
  ok('a neighbour is where she is for all, and speaks with a guest');

  // A lift: the guest rides, the others see them on its boards.
  const shaft = await on<{ c: number; r: number }>(host, `const c = g.w.spawn.c - 40; const r = g.w.top[c] - 6; for (let k = 0; k < 26; k++) for (const x of [c, c + 1]) { const t = g.w.any(x, r + k); if (t) g.w.take(t); g.w.set(x, r + k, 0); } g.w.put('lift-wheel', c, r, {}); g.changed(); return { c, r }`);
  await everybody(`g.mech.cars.length === 1`, 'the lift hangs for all');
  await on(guests[0], `const q = g.mech.cars[0]; g.me.place(q.t.c * 16 + 11, q.y - 22)`);
  await until(guests[0], `g.mech.cars[0].on`, 'the guest stands on it');
  await sleep(500);
  await on(guests[0], `const q = g.mech.cars[0]; q.mine = true; q.to = q.foot`);
  await on(host, `g.me.place(${shaft.c} * 16 - 30, g.w.top[${shaft.c - 2}] * 16 - 22); window.__gap = []; window.__see = setInterval(() => { const q = g.mech.cars[0], f = g.company.friends.get(1); if (Math.abs(q.v) > 10) window.__gap.push(Math.abs(f.foot - q.y)); }, 16)`);
  await until(guests[0], `Math.abs(g.mech.cars[0].y - g.mech.cars[0].foot) < 1 && Math.abs(g.me.foot - g.mech.cars[0].y) < 4`, 'they come down with it', 30_000);
  await until(host, `Math.abs(g.mech.cars[0].y - g.mech.cars[0].foot) < 1`, 'and it is down there for the host');
  const gap = await on<number[]>(host, `clearInterval(window.__see); return window.__gap`);
  must(gap.length > 20 && Math.max(...gap) < (slow ? 10 : 3), `a friend stands on the boards on the way: ${gap.length} looks, at most ${Math.max(...gap)} px off`);
  ok('a guest rides a lift, and is seen to stand on it');

  // A sealed room, solved by a guest while another stands by.
  const room = await on<{ x: number; y: number; id: number } | null>(guests[0], `const t = [...g.w.things.values()].find((t) => t.d?.how && t.d.sealed); return t ? { x: t.c * 16 + 4, y: t.r * 16, id: t.id } : null`);
  must(room, 'there is a sealed room');
  for (const s of guests) await on(s, `g.me.place(${room.x}, ${room.y}); window.__had = (${has})('memory-splinter')`);
  await sleep(600);
  await on(guests[0], `g.vaults.solve([...g.vaults.rooms.values()].find((q) => q.gate?.id === ${room.id}))`);
  await everybody(`!g.w.things.get(${room.id}).d.sealed && g.w.things.get(${room.id}).d.open === true && g.s.tally.vaults === 1`, 'it stands open for all');
  for (const s of guests) await until(s, `(${has})('memory-splinter') > window.__had`, 'both have what lay in it');
  ok('a sealed room opened by one is open for all, and pays whoever stood by');

  // One falls: the others see it, what they carried lies there, and they are on their feet again.
  await on(host, `const h = g.hearthThing(); g.me.place(h.c * 16 + 18, (h.r + 2) * 16 - 22)`);
  await sleep(600);
  await gather();
  await on(guests[1], `delete g.wild.harm; g.me.place(g.me.body.x - 700, g.me.body.y - 60); g.s.me.bag[12] = { id: 'iron-bar', n: 8 }`);
  await sleep(700);
  await on(guests[1], `g.me.safe = 0; g.hurt(99, 'blow')`);
  await until(guests[1], `g.lost`, 'one falls');
  await until(host, `g.company.friends.get(2).lost && /Fallen/.test(document.querySelector('.g-party').textContent)`, 'the others see that they have');
  await until(guests[1], `!g.lost && g.s.me.hp > 1`, 'and are on their feet again', 20_000);
  await until(host, `!g.company.friends.get(2).lost`, 'which is seen as well');
  await same('after one has fallen');
  const packs = await all<number>(`return [...g.w.things.values()].filter((t) => t.k === 'satchel-lost').length`);
  must(packs.every((n) => n === packs[0]), `what they carried lies there for all: ${packs}`);
  ok('one who falls gets up again, and all see it');

  for (const s of games) s.assertNoErrors('online-nights');
  finish('online-nights');
});
