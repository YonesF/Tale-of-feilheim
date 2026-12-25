/**
 * Playing together (T-143, T-180) without a network: rooms of plain links, foes sent as messages and laid over their like, and
 * four games sharing one place through a keeper, its leaving, hits, hurts and the host's book.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, MAX_PLAYERS, PROTOCOL, type Link, type Welcome } from '../src/game/net/room.ts';
import { Together, type Shot, type TogetherHost } from '../src/game/net/together.ts';
import { applyFoe, packFoe } from '../src/game/net/pack.ts';
import { codeFrom, nameWanderer } from '../src/game/net/lobby.ts';
import { emptySave, parseSave } from '../src/game/systems/save.ts';
import { FoeRegistry } from '../src/game/combat/registry.ts';
import { FEILHEIM_FOES, type Foe } from '../src/game/combat/foes.ts';
import { ROAD_FOES } from '../src/game/combat/road.ts';
import { DREAD_FOES } from '../src/game/combat/dreads.ts';
import { HORROR_FOES } from '../src/game/combat/horrors.ts';
import { WRETCH_FOES } from '../src/game/combat/wretches.ts';
import { CRYPT_NEW_FOES } from '../src/game/combat/crypt-foes.ts';
import { KEEPER_FOES } from '../src/game/combat/keepers.ts';
import { SINGERS } from '../src/game/combat/vesper.ts';
import { STAR_FOES } from '../src/game/combat/stars.ts';
import { LEFT, RIGHT, SORENNA_FOE } from '../src/game/combat/sorenna.ts';
import { VERMIN_FOES } from '../src/game/combat/vermin.ts';
import { AURELHEIM_FOES } from '../src/game/aurelheim/foes.ts';
import type { Box, World } from '../src/game/combat/types.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { wilds } from '../src/game/world/wilds.ts';

const FLOOR = 320;
const DT = 1 / 60;
const registry = new FoeRegistry([...FEILHEIM_FOES, ...ROAD_FOES, ...DREAD_FOES, ...HORROR_FOES, ...WRETCH_FOES, ...CRYPT_NEW_FOES, ...KEEPER_FOES, ...SINGERS, ...STAR_FOES, SORENNA_FOE, ...VERMIN_FOES, ...AURELHEIM_FOES]);
const ctx = (seed: number) => ({ tileSize: 16, flags: {}, rng: createRng(seed) });

/** Two ends of one line. What is sent arrives at `pump`, as text, like the real thing. */
const queue: (() => void)[] = [];
const pump = () => {
  while (queue.length) queue.shift()!();
};
function pair(): [Link, Link] {
  const make = (): Link => ({ send() {}, close() {}, onText: null, onClose: null });
  const a = make();
  const b = make();
  let open = true;
  for (const [x, y] of [[a, b], [b, a]] as const) {
    x.send = (text) => {
      if (open) queue.push(() => y.onText?.(text));
    };
    x.close = () => {
      if (!open) return;
      open = false;
      queue.push(() => {
        a.onClose?.();
        b.onClose?.();
      });
    };
  }
  return [a, b];
}
const me = (name: string) => ({ name, look: null, armor: null });

async function fill(n: number, world: Welcome = { progress: { a: 1 }, world: {} }): Promise<Room[]> {
  const host = Room.host('AAAAA', me('Host'));
  host.welcome = () => world;
  const rooms = [host];
  for (let i = 1; i < n; i++) {
    const [h, g] = pair();
    host.admit(h);
    const joined = Room.join('AAAAA', g, me(`G${i}`));
    pump();
    rooms.push((await joined).room);
  }
  return rooms;
}

test('a room holds four, tells everyone who is in it, and turns a fifth and another version away', async () => {
  const rooms = await fill(MAX_PLAYERS);
  for (const r of rooms) assert.deepEqual([...r.players.values()].map((p) => p.name).sort(), ['G1', 'G2', 'G3', 'Host']);
  assert.deepEqual(rooms.map((r) => r.slot), [0, 1, 2, 3]);
  const [h, g] = pair();
  rooms[0].admit(h);
  const fifth = Room.join('AAAAA', g, me('Late'));
  pump();
  await assert.rejects(fifth, /full/);
  const [h2, g2] = pair();
  rooms[0].admit(h2);
  let said = '';
  g2.onText = (t) => (said = t);
  g2.send(JSON.stringify({ t: 'hello', d: { v: PROTOCOL + 1, me: me('Old') } }));
  pump();
  assert.match(said, /different versions/);
});

test('messages reach whom they are for, and nobody can speak as another', async () => {
  const rooms = await fill(3);
  const heard: string[] = [];
  rooms.forEach((r, i) => r.listen((t, d, from) => heard.push(`${i}<${from}:${t}:${JSON.stringify(d)}`)));
  rooms[1].send('x', 1);
  rooms[1].send('y', 2, 2);
  rooms[2].send('z', 3, 0);
  // A forged sender is overwritten.
  (rooms[1] as unknown as { links: Map<number, Link> }).links.get(0)!.send(JSON.stringify({ t: 'w', d: 4, s: 0 }));
  pump();
  assert.deepEqual(heard.sort(), ['0<1:w:4', '0<1:x:1', '0<2:z:3', '2<1:w:4', '2<1:x:1', '2<1:y:2']);
});

test('a guest leaving is told to all; the host leaving ends the room', async () => {
  const rooms = await fill(3);
  const left: string[] = [];
  let ended = 0;
  rooms[0].onLeave = (s) => left.push(`h${s}`);
  rooms[2].onLeave = (s) => left.push(`g${s}`);
  rooms[2].onEnd = () => ended++;
  rooms[1].close();
  pump();
  assert.deepEqual(left.sort(), ['g1', 'h1']);
  rooms[0].close();
  pump();
  assert.equal(ended, 1);
});

const pitWalls = (x: number) => x < 3760 || x > 4240;
function world(player: { x: number }): World {
  return {
    time: 0, map: { cols: 999, rows: 60, size: 16, cell: (_c: number, r: number) => (r >= 20 ? 1 : 0) },
    player: { x: player.x, y: FLOOR - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true }, reduced: true, playerActive: true, rng: createRng(9),
    solidAt: (_x: number, y: number) => y >= FLOOR, groundAt: (_x: number, y: number) => y >= FLOOR,
    hurtPlayer() {}, shove() {}, burst() {}, shake() {}, stop() {}, sfx() {}, drop() {}, shock() {},
  } as unknown as World;
}

const placed = [...new Set(wilds().entities.filter((e) => e.kind === 'foe').map((e) => e.foe!))];
const wardens = WRETCH_FOES.map((e) => e.def.kind);
/** The straw man strikes nobody; a star only passes. */
const HARMLESS = new Set(['dummy', 'wanderstar', 'pit']);
/** These are part of the place, or end in a way of their own. */
const LASTING = new Set(['dummy', 'vent', 'starfall', 'aldric', 'pit']);
/** The blows of these are spent on whom they strike, once each: they are counted, not timed. */
const once = (f: Foe) => 'spent' in f;
// Every realm is played together (T-180), so every foe of every realm is told of like this.
const realms = [...FEILHEIM_FOES, ...CRYPT_NEW_FOES, ...KEEPER_FOES, ...SINGERS, ...STAR_FOES, SORENNA_FOE, ...VERMIN_FOES, ...AURELHEIM_FOES].map((e) => e.def.kind);
for (const kind of new Set([...placed, ...wardens, 'skeleton', ...realms])) {
  test(`a ${kind} sent as a message stands, strikes and dies exactly as the one it was sent from`, () => {
    // A roaming boss may not be at home: find a seed where it is.
    let a: Foe | null = null;
    let b: Foe | null = null;
    const X = kind === 'sorenna' ? (LEFT + RIGHT) / 2 : 4000;
    for (let s = 1; s < 60 && (!a || a.gone); s++) a = registry.spawn(kind, X, FLOOR, ctx(s));
    for (let s = 1; s < 60 && (!b || b.gone); s++) b = registry.spawn(kind, X, FLOOR, ctx(s + 100));
    assert.ok(a && b);
    const who = { x: X - 40 };
    const w = world(who);
    // Blows that are not a box of the foe's own: shocks, spells and slashes, told of as they are cast.
    let casts = 0;
    for (const k of ['shock', 'spawnProjectile', 'spawnBeam', 'spawnRune', 'spawnSlash'] as const) (w as unknown as Record<string, () => void>)[k] = () => void casts++;
    // A boss sleeps until its court is entered.
    for (const f of [a, b] as { wake?(w: World): void; beginBattle?(): void }[]) (f.wake?.(w), f.beginBattle?.());
    if (VERMIN_FOES.some((e) => e.def.kind === kind)) (w as { solidAt: World['solidAt'] }).solidAt = (x, y) => y >= FLOOR || pitWalls(x);
    let strikes = 0;
    let shown = 0;
    // A timer rounded on the way may open or close a blow one frame early: rare, and nothing a player could tell.
    let off = 0;
    // A boss's art is told in one word, and both games make the same of it (T-151).
    let arts = 0;
    (w as { art?: (c: readonly (string | number)[]) => void }).art = (c) => {
      arts++;
      b.arts!.open(JSON.parse(JSON.stringify(c)), () => FLOOR);
    };
    for (let i = 0; i < 60 * 25; i++) {
      (w as { time: number }).time += DT;
      w.player.x = X + Math.sin(i / 160) * 70;
      if (i % 200 === 199) a.hit(1, 1, w);
      if (i >= 60 * 20 && !a.dead) a.hit(30, 1, w);
      a.update(DT, w);
      applyFoe(b, JSON.parse(JSON.stringify(packFoe(a))));
      assert.equal(b.state, a.state);
      assert.equal(b.dead, a.dead);
      const box = { x: w.player.x, y: w.player.y, w: 10, h: 22 };
      const p: Box | null = a.attackBox(box);
      const q: Box | null = b.attackBox(box);
      if (p) strikes++;
      if (q) shown++;
      for (const f of [a, b]) f.arts?.step(DT, w.player.x + 5, w.player.y + 11);
      assert.deepEqual(b.arts?.shots, a.arts?.shots);
      // A box that sweeps or grows by several pixels a frame may be a hair behind.
      if (once(a)) off = Math.abs(shown - strikes);
      else if (Boolean(q) !== Boolean(p) || (p && q && (Math.abs(p.x - q.x) > 2 || Math.abs(p.w - q.w) > 2))) off++;
      assert.equal(Boolean(b.hurtbox()), Boolean(a.hurtbox()));
      b.lights([]);
    }
    assert.ok(strikes + arts + casts > 0 || HARMLESS.has(kind), `${kind} never struck`);
    assert.ok(off <= strikes * 0.15 + 2, `${kind}: ${off} frames of ${strikes} differ`);
    assert.ok(a.dead || LASTING.has(kind), `${kind} still stands`);
    assert.ok(JSON.stringify(packFoe(a)).length < 2500);
  });
}

test('a message cannot reach a foe’s functions, its frozen tables or fields it does not have', () => {
  const f = registry.spawn('ghoul', 100, FLOOR, ctx(1))!;
  const { hp } = f;
  applyFoe(f, JSON.parse('{"__proto__":{"x":1},"constructor":1,"hp":"none","update":1,"brandNew":5,"kind":"god","x":44}'));
  assert.equal(f.hp, hp);
  assert.equal(f.kind, 'ghoul');
  assert.equal(f.x, 44);
  assert.equal(typeof f.update, 'function');
  assert.ok(!('brandNew' in f));
});

/** One game, as far as Together can see it. */
class Game implements TogetherHost {
  place = 'wilds';
  x = 1000;
  list: Foe[] = [];
  log: string[] = [];
  seed: number;
  net!: Together;
  hp = 5;
  constructor(seed: number) {
    this.seed = seed;
  }
  build() {
    this.list = [0, 1, 2].map((i) => registry.spawn(i ? 'hound' : 'ghoul', 1100 + i * 60, FLOOR, ctx(this.seed))!);
    this.net.arrive();
  }
  area = () => this.place;
  shot = (): Shot => ({ area: this.place, x: this.x, y: FLOOR - 22, vx: 0, vy: 0, grounded: true, facing: 1, anim: 'idle', frame: 0, atk: null, skill: null, hp: this.hp, max: 5, active: true, blink: false, time: 1 });
  foes = () => this.list;
  setFoes = (f: Foe[]) => void (this.list = f);
  spawn = (k: string, x: number, y: number) => registry.spawn(k, x, y, ctx(this.seed));
  facing = (_o: unknown, fn: () => void) => fn();
  strike = (f: Foe, d: number, dir: number) => void f.hit(d, dir, world(this));
  hurt = (d: number) => void (this.hp -= d);
  play = (e: readonly unknown[]) => void this.log.push(String(e[0]));
  flag = (k: string) => void this.log.push(`flag ${k}`);
  ordeal = (id: string) => void this.log.push(`ordeal ${id}`);
  setTime = () => undefined;
  changed = () => undefined;
}
const run = (games: Game[], seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) {
    for (const g of games) g.net.update(DT);
    pump();
  }
};
async function four(): Promise<Game[]> {
  const rooms = await fill(4);
  const games = rooms.map((r, i) => {
    const g = new Game(i + 1);
    g.net = new Together(r, g);
    return g;
  });
  for (const g of games) g.build();
  pump();
  run(games, 0.5);
  return games;
}

test('four in one place share one set of foes: the first keeps them, the rest mirror them', async () => {
  const games = await four();
  assert.deepEqual(games.map((g) => g.net.keeps), [true, false, false, false]);
  const [a, ...rest] = games;
  a.list[0].x = 1180;
  a.list[0].hp -= 1;
  run(games, 0.6);
  for (const g of rest) {
    assert.equal(g.list.length, 3);
    assert.deepEqual(g.list.map((f) => f.kind), a.list.map((f) => f.kind));
    assert.equal(g.list[0].hp, a.list[0].hp);
    assert.ok(Math.abs(g.list[0].x - 1180) < 2);
  }
  for (const g of games) assert.equal(g.net.company.length, 3);
});

test('a guest’s hit lands on the keeper’s foe, and its death reaches everyone', async () => {
  const games = await four();
  const foe = games[2].list[1];
  const hp = games[0].list[1].hp;
  assert.equal(foe.hit(1, 1, world(games[2])), true);
  assert.equal(foe.hp, hp, 'a guest decides nothing by itself');
  pump();
  assert.equal(games[0].list[1].hp, hp - 1);
  for (let i = 0; i < hp; i++) foe.hit(1, 1, world(games[2]));
  pump();
  assert.equal(games[0].list[1].dead, true);
  run(games, 0.3);
  for (const g of games) assert.equal(g.list[1].dead, true);
  games[0].list.splice(1, 1);
  run(games, 0.2);
  for (const g of games) assert.equal(g.list.length, 2);
});

test('when the keeper walks away or vanishes, another takes the foes on as they stood', async () => {
  const games = await four();
  games[0].list[0].hp = 2;
  run(games, 0.3);
  games[0].place = 'kingdom';
  games[0].build();
  pump();
  assert.equal(games[1].net.keeps, true);
  assert.equal(games[0].net.keeps, true, 'and keeps the place it went to');
  assert.equal(games[1].list[0].hp, 2);
  run(games, 1.5);
  // Its own functions are back: a hit now lands at once, and the others see it.
  games[1].list[0].hit(1, 1, world(games[1]));
  assert.equal(games[1].list[0].hp, 1);
  run(games, 0.5);
  assert.equal(games[3].list[0].hp, 1);
  games[1].net.room.close();
  pump();
  assert.equal(games[2].net.keeps, true);
  run([games[0], games[2], games[3]], 1.5);
  games[3].list[0].hit(1, 1, world(games[3]));
  pump();
  assert.ok(games[2].list[0].dead);
  // Coming back, the first one is a guest.
  games[0].place = 'wilds';
  games[0].build();
  run([games[0], games[2], games[3]], 1.5);
  assert.equal(games[0].net.keeps, false);
  assert.ok(games[0].list.length <= 3);
});

test('a foe goes for the nearest player; events, flags and ordeals reach those meant to have them', async () => {
  const games = await four();
  games[0].x = 600;
  games[2].x = 1090;
  run(games, 1);
  const foe = games[0].list[0];
  assert.equal(games[0].net.quarry(foe, { x: 600, y: FLOOR - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true }, true)?.slot, 2);
  assert.equal(games[0].net.near(foe), true);
  games[0].net.event(1000, 'sfx', 'bones');
  games[0].net.sure('drop', 1, 2, 3, 0);
  games[1].net.askOrdeal('ordeal-m', 5, 6);
  games[0].net.flag('delve.cellar.0');
  run(games, 0.2);
  assert.ok(games[0].log.includes('ordeal ordeal-m') && !games[2].log.some((l) => l.startsWith('ordeal')));
  for (const i of [1, 2, 3]) for (const what of ['sfx', 'drop', 'flag delve.cellar.0']) assert.ok(games[i].log.includes(what), `${i} ${what}`);
});

test('codes are read kindly', () => {
  assert.equal(codeFrom(' k7-qf2x '), 'K7QF2');
});

test('a wanderer made without a name gets one that stays, and nothing else in the journey changes', () => {
  let raw: string | null = JSON.stringify({ ...emptySave(), character: { ...emptySave().character, souls: 41 } });
  let writes = 0;
  const store = { load: () => raw, save: (t: string) => ((raw = t), writes++, true), backup: () => true };
  assert.equal(nameWanderer(store, '   '), '');
  assert.equal(writes, 0);
  assert.equal(nameWanderer(store, '  Håkon the Grey  '), 'Håkon the Grey');
  const { character } = parseSave(raw).save;
  assert.equal(character.look?.name, 'Håkon the Grey');
  assert.equal(character.souls, 41);
  nameWanderer(store, 'Håkon the Grey');
  assert.equal(writes, 1, 'the same name is not written again');
});

// ── Bug hunt, cycle 1 (NET-1 to NET-7) ─────────────────────────────────
const ids = (g: Game) => g.list.map((f) => (g.net as unknown as { metas: Map<Foe, { id: string }> }).metas.get(f)?.id);

test('a keeper who builds its own place afresh hands it to those who stayed, and takes their foes (NET-1)', async () => {
  const games = (await fill(3)).map((r, i) => {
    const g = new Game(i + 1);
    g.net = new Together(r, g);
    return g;
  });
  for (const g of games) g.build();
  pump();
  run(games, 0.5);
  const [k, a, b] = games;
  k.list[0].hp = 2;
  run(games, 0.3);
  // A rise at a rest in the same place: the area is built again, foes and all.
  k.build();
  pump();
  run(games, 1.5);
  assert.equal(k.net.keeps, false);
  assert.equal(games.filter((g) => g.net.keeps).length, 1);
  const heir = a.net.keeps ? a : b;
  for (const g of games) {
    assert.deepEqual(ids(g), ids(heir), 'everyone holds the same foes');
    assert.equal(g.list[0].hp, 2, 'the fight goes on as it stood');
  }
  // A hit from the one who came back reaches the foe the others fight.
  k.list[1].hit(1, 1, world(k));
  const hp = heir.list[1].hp;
  pump();
  assert.equal(heir.list[1].hp, hp - 1);
  heir.list[0].x = 1190;
  run(games, 0.5);
  for (const g of games) assert.ok(Math.abs(g.list[0].x - 1190) < 2);
});

test('a keeper alone in its place keeps its new foes when it builds it again (NET-1)', async () => {
  const games = (await fill(2)).map((r, i) => {
    const g = new Game(i + 1);
    g.net = new Together(r, g);
    return g;
  });
  games[1].place = 'kingdom';
  for (const g of games) g.build();
  pump();
  run(games, 0.3);
  games[0].build();
  pump();
  run(games, 0.3);
  assert.deepEqual(games.map((g) => g.net.keeps), [true, true]);
  assert.ok(ids(games[0]).every(Boolean));
});

test('foe numbers stay unique when a keeper drops out and comes back in the same slot (NET-2)', async () => {
  const rooms = await fill(3);
  const [host, a, b] = rooms.map((r, i) => {
    const g = new Game(i + 1);
    g.net = new Together(r, g);
    return g;
  });
  host.place = 'kingdom';
  host.build();
  a.build();
  pump();
  run([host, a, b], 0.3);
  b.build();
  pump();
  run([host, a, b], 1);
  assert.equal(a.net.keeps, true);
  a.net.room.close();
  pump();
  assert.equal(b.net.keeps, true);
  // Back in, in the same slot, with a game that counts from the start again.
  const [h, gl] = pair();
  rooms[0].admit(h);
  const joined = Room.join('AAAAA', gl, me('G1'));
  pump();
  const { room } = await joined;
  assert.equal(room.slot, 1);
  const a2 = new Game(7);
  a2.net = new Together(room, a2);
  a2.build();
  pump();
  run([host, a2, b], 1.5);
  b.place = 'kingdom';
  b.build();
  pump();
  run([host, a2, b], 0.3);
  assert.equal(a2.net.keeps, true);
  b.place = 'wilds';
  b.build();
  pump();
  run([host, a2, b], 1.5);
  const ghoul = a2.list[0];
  const born = registry.spawn('hound', 1400, FLOOR, ctx(3))!;
  a2.list.push(born);
  run([host, a2, b], 0.5);
  assert.equal(new Set(ids(a2)).size, 4, 'four foes, four numbers');
  assert.equal(b.list.length, 4, 'the new foe reaches the guest');
  const ghoulHp = ghoul.hp;
  const bornHp = born.hp;
  b.list[0].hit(1, 1, world(b));
  pump();
  assert.equal(ghoul.hp, ghoulHp - 1);
  assert.equal(born.hp, bornHp);
});

test('another player’s cast keeps where it began, and what cannot be read is left out (NET-3)', async () => {
  const games = await four();
  const shot = { ...games[1].shot(), skill: { id: 'ash-comet', t: 0.1, dir: -1, x0: 1234.5, y0: 280, castBounds: { left: 900, right: 1500 } } };
  games[1].net.room.send('me', shot);
  games[2].net.room.send('me', { ...shot, skill: { id: 'ash-comet', t: 0.1, dir: 1, x0: 'x', castBounds: { left: null } } });
  pump();
  assert.deepEqual(games[0].net.others.get(1)!.shot!.skill, shot.skill);
  assert.deepEqual(games[0].net.others.get(2)!.shot!.skill, { id: 'ash-comet', t: 0.1, dir: 1 });
});

test('a player not heard from is held where last seen, not run off forever (NET-4)', async () => {
  const games = await four();
  games[1].net.room.send('me', { ...games[1].shot(), x: 1000, y: 280, vx: 120, vy: 300, grounded: false });
  pump();
  for (let i = 0; i < 60; i++) games[0].net.update(DT);
  const { body } = games[0].net.others.get(1)!;
  const at = { x: body.x, y: body.y };
  assert.ok(Math.abs(body.x - 1000) < 40 && Math.abs(body.y - 280) < 100, `drawn at ${body.x}, ${body.y}`);
  for (let i = 0; i < 60 * 7; i++) games[0].net.update(DT);
  assert.ok(Math.hypot(body.x - at.x, body.y - at.y) < 0.5, 'and stays there');
});

test('a room closing closes the links that have not said hello yet (NET-5)', async () => {
  const [host] = await fill(1);
  const [h] = pair();
  let closed = 0;
  const close = h.close;
  h.close = () => {
    closed++;
    close();
  };
  host.admit(h);
  host.close();
  assert.equal(closed, 1);
  const [h2] = pair();
  h2.close = () => void closed++;
  host.admit(h2);
  assert.equal(closed, 2, 'and turns new ones away');
});

test('a bad message is dropped, never laid over a foe in a shape it cannot use, and a bad welcome ends the join (NET-6)', async () => {
  const guardian = registry.spawn('guardian', 100, FLOOR, ctx(1))!;
  const lists = Object.entries(guardian).filter(([, v]) => Array.isArray(v) && !Object.isFrozen(v));
  assert.ok(lists.some(([k]) => k === 'shards'));
  const into = guardian as unknown as Record<string, unknown>;
  applyFoe(guardian, Object.fromEntries(lists.map(([k]) => [k, { length: 2 }])));
  for (const [k] of lists) assert.ok(Array.isArray(into[k]), `${k} stays a list`);
  const games = await four();
  const keeper = games[0].net.room;
  for (const [t, d] of [['f', [5, []]], ['f', [[5, null], [5]]], ['born', [null, 5]], ['ev', [5, null]], ['foes', 5], ['book', { where: 5 }]] as const) keeper.send(t, d, 1);
  pump();
  run(games, 0.5);
  assert.equal(games[1].list.length, 3, 'the guest still has its foes');
  games[0].list[0].x = 1170;
  run(games, 0.5);
  assert.ok(Math.abs(games[1].list[0].x - 1170) < 2, 'and still hears of them');
  for (const d of [{ slot: 1 }, { slot: 'x', players: [] }, null, { slot: 1, players: [null] }]) {
    const [h, g] = pair();
    h.onText = () => h.send(JSON.stringify({ t: 'welcome', d }));
    const joining = Room.join('AAAAA', g, me('G'), 60_000);
    pump();
    await assert.rejects(joining, /could not read/);
  }
});

test('newcomers see the others as they look now, not as they looked when they came (NET-7)', async () => {
  const rooms = await fill(2);
  rooms[1].rename({ name: 'G1', look: { cape: 'crimson' }, armor: null });
  pump();
  const [h, g] = pair();
  rooms[0].admit(h);
  const joined = Room.join('AAAAA', g, me('Late'));
  pump();
  const { room } = await joined;
  assert.deepEqual(room.players.get(1)?.look, { cape: 'crimson' });
  assert.equal(room.players.get(1)?.name, 'G1');
});

/** Two in the wilds, the host in town; the first in the wilds keeps it, and a foe there has been hurt. */
async function wildsPair(): Promise<[Game, Game, Game[]]> {
  const games = (await fill(3)).map((r, i) => {
    const g = new Game(i + 1);
    g.net = new Together(r, g);
    return g;
  });
  games[0].place = 'kingdom';
  for (const g of games) g.build();
  pump();
  run(games, 0.5);
  const k = games[1].net.keeps ? games[1] : games[2];
  k.list[0].hp = 2;
  run(games, 0.5);
  return [k, k === games[1] ? games[2] : games[1], games];
}
const shared = (games: Game[], label: string) => {
  const here = games.filter((g) => g.place === 'wilds');
  assert.equal(here.filter((g) => g.net.keeps).length, 1, `${label}: one keeper`);
  for (const g of here) {
    assert.equal(g.list.length, 3, `${label}: the place keeps its foes`);
    assert.deepEqual(ids(g), ids(here.find((h) => h.net.keeps)!), `${label}: the same foes for all`);
  }
};

test('two coming back into one place at once never leave it without foes (R-1)', async () => {
  let [k, h, games] = await wildsPair();
  // Both rise at the same rest in the same step (a party wipe).
  k.build();
  h.build();
  pump();
  run(games, 2.5);
  shared(games, 'together');
  [k, h, games] = await wildsPair();
  // The one who stayed comes back too, before the foes have reached the first.
  k.build();
  pump();
  h.build();
  pump();
  run(games, 2.5);
  shared(games, 'one after the other');
});

test('the one who stayed leaving before the foes arrive leaves the place to the other, foes and all (R-1)', async () => {
  const [k, h, games] = await wildsPair();
  k.build();
  pump();
  h.place = 'kingdom';
  h.build();
  pump();
  run(games, 2.5);
  assert.equal(k.net.keeps, true);
  assert.equal(k.list.length, 3);
  k.list[0].x = 1190;
  h.place = 'wilds';
  h.build();
  pump();
  run(games, 1.5);
  shared(games, 'back again');
  assert.ok(Math.abs(h.list[0].x - 1190) < 2);
});

test('a link already let go of cannot change anyone’s look (R-3)', async () => {
  const rooms = await fill(2);
  const link = (rooms[0] as unknown as { links: Map<number, { onText: (t: string) => void }> }).links.get(1)!;
  rooms[1].close();
  pump();
  assert.doesNotThrow(() => link.onText(JSON.stringify({ t: 'info', d: { look: { cape: 'ghost' } } })));
  assert.equal(rooms[0].players.has(1), false);
});
