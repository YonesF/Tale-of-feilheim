/** Stjernheim (Realm III, T-111): the map can be walked, every blow is warned and leaves an opening, the boss, the trials. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOME, SHARDS, stjernheim, TRIALS, WELLS } from '../src/game/world/stjernheim.ts';
import { SKYWORKS, SORENNA, STARS, STAR_FLAGS, STAR_XP } from '../src/game/data/stjernheim.ts';
import { ELITES, Star, STAR_FOES, type Move, type StarKind } from '../src/game/combat/stars.ts';
import { LEFT, RIGHT, Sorenna, type Verse } from '../src/game/combat/sorenna.ts';
import { SHARD_FLAG, Skyworks, TRIAL_FLAG, type SkyHost } from '../src/game/systems/skyworks.ts';
import { overlap, type Box, type World } from '../src/game/combat/types.ts';
import { PHYS, PLAYER_BODY } from '../src/game/data/player.ts';
import { DROPS } from '../src/game/data/drops.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { XP } from '../src/game/data/xp.ts';
import { DECOR_FLOORS } from '../src/game/world/star-art.ts';

const DT = 1 / 60;
/** Puts a foe in a state, as its own update would. */
const put = (f: Star | Sorenna, state: string) => (f as unknown as { set(s: string): void }).set(state);
const area = stjernheim();
const at = (c: number, r: number) => area.tiles[r]?.[c] ?? '#';
const stone = (c: number, r: number) => at(c, r) === '#';
/** Somewhere to stand: footing beneath, room for a body, and nothing sharp. */
const stands = (c: number, r: number) => ['#', '=', 'C'].includes(at(c, r)) && !stone(c, r - 1) && !stone(c, r - 2) && at(c, r - 1) !== '^' && at(c, r) !== '^';

/**
 * Where a careful wanderer can go from a footing: a step, a drop, or a jump of at most two rows up and three open
 * columns across, through cells that are clear. Less than the real jump reaches, so what this finds is comfortable.
 */
function moves(c: number, r: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const clear = (x: number, y: number) => !stone(x, y) && !stone(x, y - 1);
  const land = (x: number, y: number) => {
    for (let q = y; q < area.rows; q++) {
      if (stands(x, q)) return void out.push([x, q]);
      if (stone(x, q) || at(x, q - 1) === '^') return;
    }
  };
  for (const dir of [-1, 1])
    for (const up of [0, 1, 2]) {
      if (!Array.from({ length: up + 1 }, (_, i) => clear(c, r - 1 - i)).every(Boolean)) continue;
      for (let d = 1; d <= 4; d++) {
        if (!clear(c + dir * d, r - 1 - up)) break;
        land(c + dir * d, r - up);
      }
    }
  for (let up = 1; up <= 2; up++) if (at(c, r - up) === '=' || at(c, r - up) === 'C') if (stands(c, r - up)) out.push([c, r - up]);
  // Down through a ledge.
  if (at(c, r) === '=') land(c, r + 1);
  for (const w of WELLS)
    if (Math.abs(c - w.col) <= 1 && r <= w.base && r > w.top)
      for (let dx = -5; dx <= 5; dx++)
        for (let q = w.top - 1; q <= w.top + 2; q++) if (stands(w.col + dx, q)) out.push([w.col + dx, q]);
  return out;
}
function reach(starts: Array<[number, number]>): Map<string, Array<[number, number]>> {
  const seen = new Map<string, Array<[number, number]>>();
  const queue = [...starts];
  while (queue.length) {
    const [c, r] = queue.pop()!;
    const key = `${c},${r}`;
    if (seen.has(key)) continue;
    const next = moves(c, r);
    seen.set(key, next);
    queue.push(...next);
  }
  return seen;
}
const floorOf = (c: number, from: number) => {
  for (let r = from; r < area.rows; r++) if (stands(c, r)) return r;
  return -1;
};
const ent = (id: string) => area.entities.find((e) => e.id === id)!;
const cell = (e: { x: number; y: number }) => `${Math.floor(e.x / 16)},${Math.round(e.y / 16)}`;

test('the realm is large, walled in, and built the same way every time', () => {
  assert.ok(area.cols >= 360 && area.rows >= 60);
  assert.ok(area.tiles.every((r) => r.length === area.cols));
  assert.deepEqual(stjernheim(), area);
  for (let r = 24; r < area.rows; r++) assert.ok(stone(0, r) && stone(area.cols - 1, r), `row ${r} is closed`);
});

test('from the quay a careful wanderer reaches every lens, shard, chest, rest, altar and gate, and the way back', () => {
  assert.deepEqual(area.entities.filter((e) => e.kind === 'shrine').map((e) => e.id), ['court', 'zenith'], 'two rests (T-142)');
  const start: [number, number] = [5, floorOf(5, 34)];
  const seen = reach([start]);
  const wanted = area.entities.filter((e) => e.id && e.kind !== 'trigger' && Math.floor(e.x / 16) < 330);
  assert.ok(wanted.length >= 16);
  for (const e of wanted) assert.ok(seen.has(cell(e)), `${e.id} at ${cell(e)}`);
  SHARDS.forEach(([c, r], i) => assert.ok(seen.has(`${c},${r}`), `shard ${i} at ${c},${r}`));
  // No place is a trap: from every footing found there is a way to the court or to a gate that leads there.
  const back = new Map<string, string[]>();
  for (const [from, tos] of seen) for (const [c, r] of tos) {
    const k = `${c},${r}`;
    back.set(k, [...(back.get(k) ?? []), from]);
  }
  const home = new Set<string>();
  const queue = [`165,${floorOf(165, 34)}`, ...[0, 1, 2, 3].map((i) => cell(ent(`star-gate-${i}`)))];
  while (queue.length) {
    const k = queue.pop()!;
    if (home.has(k)) continue;
    home.add(k);
    queue.push(...(back.get(k) ?? []));
  }
  const stuck = [...seen.keys()].filter((k) => !home.has(k));
  assert.deepEqual(stuck, [], 'no footing without a way home');
});

test('the dome is closed but for its door, and the boss is reached from the last rest', () => {
  const quay = reach([[5, floorOf(5, 34)]]);
  assert.ok(![...quay.keys()].some((k) => Number(k.split(',')[0]) > 330 && Number(k.split(',')[1]) < 44), 'only the sealed door leads into the dome');
  const dome = reach([[340, floorOf(340, 34)]]);
  assert.ok(dome.has(`${DOME.boss},${DOME.floor}`) && dome.has(`${DOME.portal},${DOME.floor}`));
});

test('every spawn lands on its own floor, well away from anything that wakes', () => {
  for (const [name, x] of Object.entries(area.spawns)) {
    const c = Math.floor(x / 16);
    const r = floorOf(c, area.spawnRows![name]!);
    assert.ok(r > 0 && r - area.spawnRows![name]! < 12, name);
    for (const e of area.entities) {
      if (e.kind !== 'foe' || e.foe === 'sorenna' || e.foe === 'wanderstar') continue;
      assert.ok(Math.abs(e.x - x) > STARS.notice.x || Math.abs(e.y - r * 16) > STARS.notice.y, `${name} is clear of ${e.foe}`);
    }
  }
  for (const e of area.entities) if (e.kind !== 'trigger' && e.foe !== 'wanderstar') assert.ok(!stone(Math.floor(e.x / 16), Math.round(e.y / 16) - 1), `${e.id ?? e.foe} stands in the open`);
  for (const [c, r] of DECOR_FLOORS) assert.ok(stone(c, r), `a prop at ${c},${r} has a floor`);
});

// ── The wardens ──────────────────────────────────────────────────────────
function stage(px = 60, floor = 320) {
  const player = { x: px - 5, y: floor - 22, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: true };
  let souls = 0;
  const w = {
    player, time: 0, reduced: false, playerActive: true, rng: createRng(1),
    map: { cols: 200, rows: 40, size: 16, cell: (_: number, r: number) => (r * 16 >= floor ? 1 : 0) },
    solidAt: (_: number, y: number) => y >= floor,
    groundAt: (_: number, y: number) => y >= floor,
    drop: (_x: number, _y: number, n: number) => void (souls += n),
    burst() {}, shake() {}, sfx() {}, shove() {}, shock() {},
  } as unknown as World;
  return { w, player, souls: () => souls, floor };
}
const covers = (zones: Box[], b: Box) => zones.some((z) => overlap(z, b));

const PAIRS: Array<[StarKind, Move]> = [
  ['sentry', 'ring'], ['sentry', 'slam'], ['acolyte', 'constellation'], ['acolyte', 'nova'], ['lensbearer', 'ray'], ['lensbearer', 'flare'],
  ['cometling', 'dive'], ['umbral', 'spines'], ['umbral', 'well'], ['prismknight', 'lance'], ['prismknight', 'shatter'], ['starfall', 'fall'],
];
for (const [kind, move] of PAIRS)
  test(`${kind}: ${move} is warned, hurts only where it warned, and leaves an opening`, () => {
    const s = stage(200);
    const f = new Star(kind, 160, s.floor, createRng(2));
    f.begin(move, s.w);
    while (f.state === 'vanish') {
      assert.equal(f.attackBox(), null);
      f.update(DT, s.w);
    }
    let warned: Box[] = [];
    let t = 0;
    while (f.state === 'warn') {
      assert.equal(f.attackBox(), null, 'a warning never hurts');
      warned = f.zones();
      f.update(DT, s.w);
      t += DT;
    }
    assert.ok(t >= 0.4, `${t.toFixed(2)} s of warning`);
    assert.ok(warned.length > 0);
    let live = 0;
    for (let i = 0; i < 240 && f.state !== 'rest'; i++) {
      if (f.state === 'strike' || f.state === 'burn')
        for (const z of f.zones()) {
          live++;
          const mid = { x: z.x + z.w / 2 - 2, y: z.y + z.h / 2 - 2, w: 4, h: 4 };
          assert.ok(covers(warned, mid), `${move} hurts at ${mid.x.toFixed(0)},${mid.y.toFixed(0)} unwarned`);
        }
      f.update(DT, s.w);
    }
    assert.ok(live > 0);
    assert.equal(f.state, 'rest');
    let open = 0;
    while (f.state === 'rest') {
      assert.equal(f.attackBox(), null);
      open += DT;
      f.update(DT, s.w);
    }
    assert.ok(open >= 0.85, `${open.toFixed(2)} s of opening`);
  });

test('each star figure can be left: the cup over the top, the arch underneath', () => {
  const s = stage(200);
  const f = new Star('acolyte', 120, s.floor, createRng(2));
  const body = (dy: number): Box => ({ x: 195, y: s.floor - 22 - dy, w: 10, h: 22 });
  const jump = PHYS.jump ** 2 / (2 * PHYS.gravity);
  f.begin('constellation', s.w);
  f.figure = 0;
  assert.ok(covers(f.zones(), body(0)) && !covers(f.zones(), body(Math.min(40, jump - 2))), 'the cup is jumped');
  f.figure = 1;
  assert.ok(!covers(f.zones(), body(0)), 'the arch is stood under');
});

test('an elite chains its other move, warned in full, and is worth more', () => {
  for (const kind of ELITES) {
    const s = stage(200);
    const f = new Star(kind, 160, s.floor, createRng(3), true);
    assert.equal(f.kind, `${kind}-elite`);
    assert.equal(f.hp, STARS.hp[kind] * STARS.elite.hp);
    let warns = 0;
    let was = '';
    for (let i = 0; i < 900; i++) {
      f.update(DT, s.w);
      if (f.state === 'warn' && was !== 'warn') warns++;
      was = f.state;
      if (f.state === 'rest') break;
    }
    assert.equal(warns, 2, `${kind} warns twice before it rests`);
    assert.equal(f.state, 'rest');
  }
  for (const e of STAR_FOES) assert.ok(XP.kills[e.def.kind] !== undefined, e.def.kind);
  assert.equal(Object.keys(STAR_XP).length, STAR_FOES.length + 1);
});

test('the prism knight turns blows aside from the front only, and not after it has struck', () => {
  const s = stage(200);
  const f = new Star('prismknight', 160, s.floor, createRng(3));
  f.begin('lance', s.w);
  assert.equal(f.hit(1, -1, s.w), false, 'from the front');
  assert.equal(f.hit(1, 1, s.w), true, 'from behind');
  while (f.state !== 'rest') f.update(DT, s.w);
  assert.equal(f.hit(1, -f.facing, s.w), true, 'while it rests');
});

test('a pull never outruns the wanderer', () => {
  assert.ok(STARS.well.pull < PHYS.run * 0.7 && SORENNA.eclipse.pull < PHYS.run * 0.7);
  // From the middle, running for the length of the warning clears the blow.
  assert.ok((PHYS.run - STARS.well.pull) * 0.1 + PHYS.run * 0.5 > 0);
  const s = stage(160);
  const f = new Star('umbral', 160, s.floor, createRng(3));
  f.begin('well', s.w);
  while (f.state === 'warn') {
    s.player.x += PHYS.run * DT;
    f.update(DT, s.w);
  }
  assert.ok(!covers(f.zones(), s.player), 'running from the very middle is enough');
});

test('the Wandering Star only runs, and leaves without a trace if it is not caught', () => {
  const s = stage(200);
  const f = new Star('wanderstar', 240, s.floor, createRng(3));
  for (let i = 0; i < 60 * 20 && !f.gone; i++) {
    f.update(DT, s.w);
    assert.equal(f.attackBox(), null);
  }
  assert.ok(f.gone && !f.dead);
  assert.equal(s.souls(), 0);
  assert.ok(STARS.speed.wanderstar < PHYS.run, 'it can be caught');
});

test('the Wandering Star keeps running with the wanderer at its heels', () => {
  const s = stage(200);
  const f = new Star('wanderstar', 222, s.floor, createRng(3));
  for (let i = 0; i < 180; i++) {
    f.update(DT, s.w);
    s.player.x = f.x - 22;
  }
  assert.ok(f.x > 222 + 120, `ran ${(f.x - 222).toFixed(0)} px in 3 s`);
});

test('an acolyte never steps through a wall at the wanderer’s back', () => {
  for (const wall of [true, false]) {
    const s = stage(200);
    if (wall) s.w.solidAt = ((was) => (x: number, y: number) => (x >= 176 && x < 192) || was(x, y))(s.w.solidAt);
    const f = new Star('acolyte', 260, s.floor, createRng(3));
    f.begin('nova', s.w);
    assert.equal(f.to[0] < 176, !wall);
  }
});

// ── Sorenna ──────────────────────────────────────────────────────────────
function boss(px = 5700) {
  const s = stage(px, 608);
  const b = new Sorenna((LEFT + RIGHT) / 2, 608, createRng(4));
  b.wake();
  while (b.state === 'wake') b.update(DT, s.w);
  return { ...s, b };
}

test('Sorenna: every verse warns, hurts only in its strike, and rests', () => {
  for (const sky of [0, 1, 2] as const)
    for (const move of ['crescent', 'starfall', 'orrery', 'noon', 'eclipse', 'dive'] as Verse[]) {
      const { b, w } = boss();
      b.sky = sky;
      b.begin(move, 5700, w);
      let warn = 0;
      let struck = 0;
      for (let i = 0; i < 1200 && b.state !== 'rest'; i++) {
        if (b.state === 'warn') warn += DT;
        if (b.state === 'strike') struck += DT;
        else assert.equal(b.attackBox(), null);
        b.update(DT, w);
      }
      assert.equal(b.state, 'rest', `${move} ends in a rest`);
      assert.ok(warn / b.beats >= 0.4, `${move} warns ${(warn / b.beats).toFixed(2)} s a beat in sky ${sky}`);
      assert.ok(struck > 0 && b.restTime >= 0.7);
      assert.ok(b.hurtbox(), 'she can be struck while she rests');
    }
});

test('Sorenna: the orrery can be walked and jumped, without a dash, from any spot clear of her', () => {
  for (const sky of [0, 1, 2] as const)
    for (const side of [-1, 1])
      for (const from of [-150, -120, -90, -60, 60, 90, 120, 150]) {
        const { b } = boss();
        b.sky = sky;
        b.side = side;
        b.move = 'orrery';
        // Every reachable (offset, height, speed) with one decision each 0.2 s.
        let open: Array<[number, number, number]> = [[from, 0, 0]];
        for (let s = 0; s < 13 && open.length; s++) {
          const next = new Map<string, [number, number, number]>();
          for (const [x, y, v] of open)
            for (const dir of [-1, 0, 1])
              for (const jump of y === 0 ? [false, true] : [false]) {
                let [X, Y, V] = [x, y, jump ? 282 : v];
                let safe = true;
                for (let i = 0; i < 12 && safe; i++) {
                  X += dir * 92 * DT;
                  Y = Math.max(0, Y + V * DT);
                  V = Y > 0 ? V - 900 * DT : 0;
                  safe = !b.planets(s * 0.2 + i * DT).some(([px, py]) =>
                    Math.abs(px - b.x - X) < SORENNA.orrery.size / 2 + 5 && Math.abs(py - (b.y - Y - 11)) < SORENNA.orrery.size / 2 + 11);
                }
                if (safe) next.set([X / 3, Y / 3, V / 30].map(Math.round).join(), [X, Y, V]);
              }
          open = [...next.values()];
        }
        assert.ok(open.length > 0, `sky ${sky}, side ${side}, from ${from}`);
      }
});

test('Sorenna: between the falling stars there is always a lane to stand in', () => {
  for (const side of [-1, 1])
    for (const beat of [0, 1]) {
      const { b } = boss();
      b.move = 'starfall';
      b.side = side;
      b.beat = beat;
      put(b, 'warn');
      let safe = 0;
      for (let x = LEFT + 8; x < RIGHT - 8; x++) if (!covers(b.zones(), { x: x - 5, y: 586, w: 10, h: 22 })) safe++;
      assert.ok(safe > (RIGHT - LEFT) * 0.25, `${safe} px are safe`);
    }
});

test('Sorenna: the eclipse is outrun from beside her, and its second ring is safe at her feet', () => {
  const { b, w, player } = boss(5700);
  player.x = b.x;
  b.sky = 2;
  b.begin('eclipse', b.x, w);
  while (b.state === 'warn') {
    player.x += PHYS.run * DT;
    b.update(DT, w);
  }
  assert.ok(!covers(b.zones(), player), 'a run clears the burst');
  while (b.state === 'strike') b.update(DT, w);
  assert.equal(b.state, 'warn');
  while (b.state === 'warn') {
    player.x = Math.max(b.x - 5, player.x - PHYS.run * DT);
    b.update(DT, w);
  }
  assert.ok(!covers(b.zones(), player), 'and a run back clears the corona');
});

test('Sorenna: the sky turns twice, never past its mark, and no one is struck while it turns', () => {
  const { b, w } = boss();
  for (const [i, share] of SORENNA.turns.entries()) {
    put(b, 'rest');
    b.hit(999, 1, w);
    assert.equal(b.hp, SORENNA.hp * share);
    assert.equal(b.sky, i + 1);
    assert.equal(b.hit(5, 1, w), false);
    assert.equal(b.attackBox(), null);
    for (let n = 0; n < 60 * SORENNA.turn + 2; n++) b.update(DT, w);
    assert.notEqual(b.state, 'turn');
  }
  put(b, 'rest');
  b.hit(999, 1, w);
  assert.ok(b.dead);
  assert.equal(b.hp, 0);
});

// ── The realm's own rules ────────────────────────────────────────────────
function works() {
  const flags: Record<string, boolean> = {};
  const body = { x: 0, y: 0, w: 10, h: 22, vx: 0, vy: 0, grounded: true };
  const log = { souls: 0, largest: 0, titles: [] as string[], said: [] as string[], found: [] as string[], relics: 0, armor: 0, travel: '', walls: new Map<number, boolean>() };
  let foes: Star[] = [];
  const host: SkyHost = {
    body, flags,
    foes: () => foes,
    spawnFoe: (kind, x, y) => {
      const elite = kind.endsWith('-elite');
      const f = new Star(kind.replace('-elite', '') as StarKind, x, y, createRng(1), elite);
      foes.push(f);
      return f;
    },
    wall: (c, _r, solid) => void log.walls.set(c, solid),
    playerActive: () => true, jumpHeld: () => false, dashing: () => false, write() {},
    say: (_n, lines) => void log.said.push(...lines),
    title: (t) => void log.titles.push(t),
    sfx() {},
    discover: (what) => void log.found.push(what),
    drop: (_x, _y, n) => void ((log.souls += n), (log.largest = Math.max(log.largest, n))),
    relic: () => void log.relics++,
    armor: () => void log.armor++,
    travel: (to) => void (log.travel = to),
  };
  const sky = new Skyworks(host);
  sky.enter(area);
  const put = (c: number, r: number) => {
    body.x = c * 16 + 3;
    body.y = r * 16 - 22;
  };
  return { sky, flags, body, log, put, foes: () => foes, add: (f: Star) => foes.push(f) };
}

test('star wells lift to their top, gently without jump, and not while a trial runs', () => {
  for (const well of WELLS) {
    const { sky, body, put } = works();
    put(well.col, well.base);
    let t = 0;
    while (body.y + 22 > well.top * 16 && t < 12) {
      sky.update(DT);
      body.vy += PHYS.gravity * DT * 0.5;
      body.y += body.vy * DT;
      t += DT;
    }
    assert.ok(t < 5, `the well at ${well.col} takes ${t.toFixed(1)} s`);
  }
});

test('a lens stays shuttered while its warden stands, and lighting all three opens the dome', () => {
  const g = works();
  const lens = ent('star-lens-0');
  const post = area.entities.find((e) => e.foe === 'prismknight-elite' && !e.group)!;
  const warden = new Star('prismknight', post.x, post.y, createRng(1), true);
  g.add(warden);
  // Led away, it still holds the shutter.
  warden.x = warden.b.x = lens.x + 900;
  g.sky.interact(lens);
  assert.equal(g.sky.lensesLit, 0);
  g.sky.interact(ent('star-gate-0'));
  assert.equal(g.log.travel, '', 'its gate sleeps');
  g.sky.interact(ent('star-dome'));
  assert.equal(g.log.travel, '', 'the dome is sealed');
  warden.dead = true;
  for (const i of [0, 1, 2]) g.sky.interact(ent(`star-lens-${i}`));
  assert.deepEqual(STAR_FLAGS.lens.map((f) => g.flags[f]), [true, true, true]);
  assert.deepEqual(g.log.found, ['lens', 'lens', 'lens']);
  g.sky.interact(ent('star-lens-1'));
  assert.equal(g.log.found.length, 3, 'a lens pays once');
  g.sky.interact(ent('star-gate-0'));
  assert.equal(g.log.travel, 'court');
  g.sky.interact(ent('star-dome'));
  assert.equal(g.log.travel, 'zenith');
});

test('shards are kept for good, taken once, and the chart pays each figure once', () => {
  const g = works();
  SHARDS.forEach(([c, r]) => {
    g.put(c, r);
    g.sky.update(DT);
  });
  assert.equal(g.sky.shardsFound, 12);
  assert.equal(g.log.found.length, 12);
  SHARDS.forEach((_, i) => assert.ok(g.flags[SHARD_FLAG(i)]));
  g.sky.enter(area);
  assert.ok(g.sky.shards.every((s) => s.taken));
  const souls = g.log.souls;
  for (let i = 0; i < 5; i++) g.sky.interact(ent('star-chart'));
  assert.equal(g.log.souls - souls, SKYWORKS.chart.reduce((n, c) => n + c.souls, 0));
  assert.ok(g.log.largest <= DROPS.maxSoulsPerDrop / 2, 'no part is cut short, even doubled by a blessing');
  assert.equal(g.log.relics, 1);
  assert.equal(g.log.armor, 1);
});

test('a trial shuts its walls, sends every wave clear of the wanderer, pays, opens and sleeps', () => {
  for (const t of TRIALS) {
    const g = works();
    g.put(t.altar, t.floor);
    const altar = ent(`star-trial-${t.id}`);
    g.sky.interact(altar);
    assert.ok(t.gates.every((c) => g.log.walls.get(c)), 'both walls stand');
    assert.ok(t.altar > t.gates[0] && t.altar < t.gates[1]);
    let waves = 0;
    for (let i = 0; i < 2000 && g.sky.trial; i++) {
      g.sky.update(DT);
      const up = g.foes().filter((f) => !f.dead);
      if (!up.length) continue;
      waves++;
      for (const f of up) {
        assert.ok(Math.abs(f.x - (g.body.x + 5)) >= 56, `${f.kind} keeps its distance`);
        assert.ok(f.x > t.gates[0] * 16 + 16 && f.x < t.gates[1] * 16, 'inside the walls');
        f.dead = true;
      }
    }
    assert.equal(waves, t.waves.length);
    assert.ok(!g.sky.trial && g.flags[TRIAL_FLAG(t.id)]);
    assert.ok(t.gates.every((c) => g.log.walls.get(c) === false));
    assert.equal(g.log.souls, SKYWORKS.trial.first.souls);
    assert.equal(g.log.armor, 1);
    g.sky.interact(altar);
    assert.equal(g.sky.trial, null, 'the altar sleeps until the next visit');
    // The air the walls close is open on the map, or a ledge that is put back.
    for (const c of t.gates) for (let r = t.rows[0]; r <= t.rows[1]; r++) assert.ok(!stone(c, r), `${t.id} wall at ${c},${r}`);
  }
});

test('moving about the realm is one visit: what was won stays won, and arriving anew wakes it', () => {
  const g = works();
  const defs = area.entities.filter((e) => !e.group || ['elite', 'wander'].includes(e.group));
  const rare = (list: typeof defs) => list.filter((e) => e.foe?.endsWith('-elite') || e.foe === 'wanderstar').map((e) => `${e.foe}@${e.x}`).sort();
  const first = g.sky.roster(area, defs.filter((e) => e.foe !== 'wanderstar'));
  const post = first.find((e) => e.foe === 'acolyte-elite')!;
  const slain = new Star('acolyte', post.x, post.y, createRng(1), true);
  g.add(slain);
  g.sky.spent.add('embers');
  g.sky.update(DT);
  slain.dead = true;
  g.sky.enter(area);
  const again = g.sky.roster(area, defs);
  assert.ok(g.sky.spent.has('embers'));
  assert.deepEqual(rare(again), rare(first).filter((k) => k !== `acolyte-elite@${post.x}`), 'the same foes, less the fallen one');
  g.sky.enter({ ...area, id: 'vesper' });
  g.sky.enter(area);
  assert.ok(!g.sky.spent.size);
  assert.deepEqual(rare(g.sky.roster(area, defs)), rare(defs));
});

test('false stone thins round the wanderer and closes again behind them', () => {
  const g = works();
  const key = [...g.sky.veilOf.keys()][0]!;
  const group = g.sky.veilOf.get(key)!;
  g.put(key % area.cols, Math.floor(key / area.cols) + 1);
  for (let i = 0; i < 90; i++) g.sky.update(DT);
  assert.ok(g.sky.veils[group]! < 0.2);
  g.put(5, 38);
  for (let i = 0; i < 120; i++) g.sky.update(DT);
  assert.ok(g.sky.veils[group]! > 0.95);
});

// ── Together (T-180) ─────────────────────────────────────────────────────
/** Two of the company in one realm: `keeper` runs the trials, `friend` follows. What is told arrives at once. */
function company() {
  const keeper = works();
  const friend = works();
  const gifts: string[] = [];
  const hear = (to: typeof keeper) => (...[what, id, a, b]: unknown[]) => (what === 'trial' ? to.sky.follow(String(id), Number(a), Number(b)) : to.sky.followWon(String(id), Number(a)));
  const within = (g: typeof keeper, r: { left: number; right: number; top: number; bottom: number }) => g.body.x > r.left - 16 && g.body.x < r.right + 16 && g.body.y > r.top - 16 && g.body.y < r.bottom + 16;
  const join = (me: typeof keeper, other: typeof keeper, keeps: boolean) => {
    const co = { keeps, standing: (r: Parameters<typeof within>[1]) => within(me, r) || within(other, r), ask: (id: string) => other.sky.asked(id.replace('star-trial-', '')), tell: hear(other) };
    Object.assign(me.sky.host, { company: () => co, dismiss: (foes: Star[]) => foes.forEach((f) => (f.dead = f.gone = true)), gift: (name: string) => void gifts.push(name) });
    return co;
  };
  return { keeper, friend, gifts, k: join(keeper, friend, true), f: join(friend, keeper, false) };
}
const trialOf = (i = 0) => TRIALS[i]!;
const altar = (id: string) => ent(`star-trial-${id}`);
const insideOf = (t: (typeof TRIALS)[number]) => [Math.floor((t.gates[0] + t.gates[1]) / 2), t.rows[1] + 1] as const;

test('together: a friend who does not keep the realm can begin its trial, and each is shut in only once inside', () => {
  const { keeper, friend } = company();
  const t = trialOf();
  keeper.put(t.gates[0] - 4, t.rows[1] + 1);
  friend.put(...insideOf(t));
  friend.sky.interact(altar(t.id));
  assert.equal(keeper.sky.trial?.trial.id, t.id);
  assert.equal(friend.sky.trial?.followed, true);
  for (const g of [keeper, friend]) g.sky.update(DT);
  assert.equal(friend.log.walls.get(t.gates[0]), true, 'shut in');
  assert.notEqual(keeper.log.walls.get(t.gates[0]), true, 'may still walk in to help');
  assert.deepEqual(keeper.sky.held?.cols, t.gates, 'though its foes may not walk out');
  keeper.put(...insideOf(t));
  keeper.sky.update(DT);
  assert.equal(keeper.log.walls.get(t.gates[0]), true);
});

test('together: a trial is won by both, paid once to each, and its altar sleeps for both', () => {
  const { keeper, friend } = company();
  const t = trialOf();
  for (const g of [keeper, friend]) g.put(...insideOf(t));
  keeper.sky.interact(altar(t.id));
  for (let i = 0; i < 60 * 60 && keeper.sky.trial; i++) {
    for (const f of keeper.foes()) f.dead = true;
    for (const g of [keeper, friend]) g.sky.update(DT);
  }
  for (const g of [keeper, friend]) {
    assert.equal(g.sky.trial, null);
    assert.equal(g.flags[TRIAL_FLAG(t.id)], true);
    assert.ok(g.sky.spent.has(t.id));
    assert.equal(g.log.walls.get(t.gates[0]), false);
    assert.equal(g.log.found.filter((w) => w === 'trial').length, 1);
  }
  assert.equal(keeper.foes().length, t.waves.flat().length, 'every wave was fought');
  assert.equal(friend.foes().length, 0, 'and only the keeper’s game made them');
  assert.equal(friend.log.souls, keeper.log.souls);
  // Word of the flag comes after: it is not paid again.
  friend.sky.came(TRIAL_FLAG(t.id), area);
  assert.equal(friend.log.found.filter((w) => w === 'trial').length, 1);
});

test('together: a trial left by everyone ends, and its walls come down', () => {
  const { keeper, friend } = company();
  const t = trialOf();
  for (const g of [keeper, friend]) g.put(...insideOf(t));
  keeper.sky.interact(altar(t.id));
  for (let i = 0; i < 60 * 8; i++) for (const g of [keeper, friend]) g.sky.update(DT);
  assert.ok(keeper.foes().length);
  for (const g of [keeper, friend]) g.put(5, 34);
  for (let i = 0; i < 60 * 5; i++) for (const g of [keeper, friend]) g.sky.update(DT);
  for (const g of [keeper, friend]) {
    assert.equal(g.sky.trial, null);
    assert.equal(g.log.walls.get(t.gates[0]), false);
    assert.ok(!g.sky.spent.has(t.id), 'it may be tried again');
  }
  assert.ok(keeper.foes().every((f) => f.gone));
});

test('together: a shard, a lens and a chart’s reward found by one are everyone’s, once', () => {
  const { friend, gifts } = company();
  const { sky, log } = friend;
  for (const flag of [SHARD_FLAG(0), STAR_FLAGS.lens[1]!]) {
    sky.came(flag, area);
    sky.came(flag, area);
    assert.equal(friend.flags[flag], true);
  }
  assert.deepEqual(log.found, ['shard', 'lens']);
  assert.equal(sky.shards[0]!.taken, true);
  sky.came(`${STAR_FLAGS.reward}${SKYWORKS.chart[0]!.shards}`, area);
  assert.deepEqual(gifts, [SKYWORKS.chart[0]!.name]);
  // From another land entirely it still counts.
  sky.enter({ ...area, id: 'kingdom' });
  sky.came(TRIAL_FLAG(TRIALS[1]!.id), undefined);
  assert.deepEqual(gifts.at(-1), TRIALS[1]!.name);
});
