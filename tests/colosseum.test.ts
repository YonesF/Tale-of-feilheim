/**
 * The Colosseum (T-146): the ladder only climbs and holds every boss there is, a run goes bout by bout with the fighters
 * healed between, every volley of the vermin and of the pit can be lived through on foot, and each champion can be
 * woken, fought and felled in the ring.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blow, BOUTS, COLOSSEUM, COL_FLAGS, RINGS, soulsFor } from '../src/game/data/colosseum.ts';
import { KING, PIT, PIT_TELL, ROTS, ROT_KEYS, VERMIN, VERMIN_KINDS, VERMIN_SHEET, VERMIN_TIMING } from '../src/game/data/vermin.ts';
import { HORROR_KINDS } from '../src/game/data/horrors.ts';
import { DREADS } from '../src/game/data/dreads.ts';
import { PHYS, PLAYER_BODY, PLAYER_MOVEMENT } from '../src/game/data/player.ts';
import { Centipede, kingRow, kingTurn, Pit, STANCE, pitVolley, rotBox, VERMIN_FOES, verminVolley, type RotStrike } from '../src/game/combat/vermin.ts';
import { FEILHEIM_FOES, type Foe } from '../src/game/combat/foes.ts';
import { ROAD_FOES } from '../src/game/combat/road.ts';
import { DREAD_FOES } from '../src/game/combat/dreads.ts';
import { HORROR_FOES } from '../src/game/combat/horrors.ts';
import { WRETCH_FOES } from '../src/game/combat/wretches.ts';
import { SINGERS, setHall } from '../src/game/combat/vesper.ts';
import { setStage, SORENNA_FOE } from '../src/game/combat/sorenna.ts';
import { AURELHEIM_FOES } from '../src/game/aurelheim/foes.ts';
import type { KingAldric } from '../src/game/aurelheim/aldric.ts';
import { FoeRegistry } from '../src/game/combat/registry.ts';
import { overlap, type Box, type World } from '../src/game/combat/types.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { strike } from '../src/game/systems/mods.ts';
import { Colosseum, type ColosseumHost } from '../src/game/systems/colosseum.ts';
import { colosseum } from '../src/game/world/colosseum.ts';

const T = 16;
const DT = 1 / 60;
const FLOOR = COLOSSEUM.floor * T;
const LEFT = COLOSSEUM.ring[0] * T;
const RIGHT = (COLOSSEUM.ring[1] + 1) * T;
const registry = new FoeRegistry([...FEILHEIM_FOES, ...ROAD_FOES, ...DREAD_FOES, ...HORROR_FOES, ...WRETCH_FOES, ...VERMIN_FOES, ...SINGERS, SORENNA_FOE, ...AURELHEIM_FOES]);
const ctx = (seed: number) => ({ tileSize: T, flags: {}, rng: createRng(seed), certain: true });

function ring(x = COLOSSEUM.you * T): World & { heard: Set<string> } {
  const heard = new Set<string>();
  const solid = (px: number, py: number) => py >= FLOOR || px < LEFT || px >= RIGHT;
  return {
    time: 0, player: { x: x - 5, y: FLOOR - 22, w: 10, h: 22, vx: 0, vy: 0, grounded: true }, playerActive: true, reduced: false, rng: createRng(4), heard,
    map: { cols: COLOSSEUM.cols, rows: COLOSSEUM.rows, size: T, cell: (c: number, r: number) => (solid(c * T + 1, r * T + 1) ? 1 : 0) },
    solidAt: solid, groundAt: solid, hurtPlayer() {}, shove() {}, burst() {}, shake() {}, stop() {}, sfx: (n: string) => void heard.add(n), drop() {}, shock() {},
    spawnProjectile() {}, spawnBeam() {}, spawnRune() {}, spawnSlash() {}, bark() {},
  } as unknown as World & { heard: Set<string> };
}

test('twenty-five bouts in five rings: every boss of the game once, and the five vermin last', () => {
  assert.equal(BOUTS.length, 25);
  const kinds = BOUTS.map((b) => b.kind);
  assert.equal(new Set(kinds).size, 25);
  for (const k of [...HORROR_KINDS, ...Object.keys(DREADS), 'moorking', 'colossus', 'wyrm', 'guardian', 'maera', 'sorenna', 'aldric', 'ghoul-warden', 'lantern-warden', 'flayer-warden', 'stalker-warden'])
    assert.ok(kinds.includes(k), k);
  assert.deepEqual(kinds.slice(-5), [...VERMIN_KINDS]);
  for (const k of kinds) assert.ok(registry.has(k), k);
});

test('each bout is harder than the one before: it stands longer, never hits softer, and the pit throws no less', () => {
  for (let i = 1; i < BOUTS.length; i++) {
    const [a, b] = [BOUTS[i - 1]!, BOUTS[i]!];
    assert.ok(b.vigor > a.vigor, b.name);
    assert.ok(b.pit >= a.pit, b.name);
    assert.ok(blow(i, 2) >= blow(i - 1, 2) && blow(i, 9) >= blow(i - 1, 9), b.name);
    assert.ok(soulsFor(i, false) > soulsFor(i - 1, false) && soulsFor(i, true) < soulsFor(i, false));
  }
  assert.equal(blow(0, 3), 1, 'the first ring is gentle');
  assert.equal(blow(24, 1), 3);
  for (let i = 1; i < PIT.length; i++) assert.ok(PIT[i]!.throws.length && (i === 1 || PIT[i]!.every < PIT[i - 1]!.every));
});

// ── The run ──
function run(flags: Record<string, boolean> = {}, players = 1) {
  const log: string[] = [];
  let up = true;
  let boss: Foe | null = null;
  let pit: Pit | null = null;
  const host: ColosseumHost = {
    flags: () => flags, players: () => players, standing: () => up,
    spawn: (b) => {
      boss = registry.spawn(BOUTS[b]!.kind, COLOSSEUM.them * T, FLOOR, ctx(b + 1));
      pit = registry.spawn('pit', 300, FLOOR, ctx(2)) as Pit;
      return { boss: boss!, pit };
    },
    clear: () => void log.push('clear'), rouse: () => void log.push('rouse'), fade: (fn) => fn(),
    begin: (b) => void log.push(`begin ${b}`), won: (b, s, last) => void log.push(`won ${b} ${s}${last ? ' last' : ''}`), over: (b) => void log.push(`over ${b}`), bar() {},
    choose: (b) => void log.push(`choose ${b}`), ready: () => ready,
  };
  let ready = false;
  const c = new Colosseum(host);
  const pass = (s: number) => {
    for (let i = 0; i < s * 60; i++) c.update(DT);
  };
  return { c, log, flags, pass, kill: () => void (boss!.dead = true), fall: () => void (up = false), chosen: (v: boolean) => void (ready = v), boss: () => boss!, pit: () => pit! };
}

test('a run from the first gong to the last: name, fight, healing, the next; and the crown once', () => {
  const r = run();
  r.c.start(0);
  for (let b = 0; b < 25; b++) {
    assert.equal(r.c.bout, b);
    assert.equal(r.pit().on, false, 'nothing is thrown before the fight');
    r.pass(COLOSSEUM.intro + 0.1);
    assert.equal(r.c.phase, 'fight');
    assert.equal(r.pit().on, true);
    assert.ok(Math.abs(r.boss().maxHp * r.boss().vigor * (BOUTS[b]!.share ?? 1) - BOUTS[b]!.vigor) < 1e-6);
    r.kill();
    r.pass(0.1);
    assert.equal(r.pit().on, false);
    assert.ok(r.log.at(-1)!.startsWith(`won ${b} ${soulsFor(b, false) + (b === 24 ? COLOSSEUM.crown : 0)}`));
    r.pass(COLOSSEUM.after + (b === 24 ? 3.1 : 0.1));
    if (b === 24) break;
    assert.equal(r.log.at(-1), `choose ${b}`);
    r.pass(4);
    assert.equal(r.c.phase, 'choice', 'it waits for the cards');
    r.chosen(true);
    r.pass(0.05);
    r.chosen(false);
  }
  assert.equal(r.c.running, false);
  assert.ok(r.flags[COL_FLAGS.won]);
  assert.equal(r.log.filter((l) => l === 'rouse').length, 25);
});

test('when the last fighter falls the run ends, and the next begins at the first bout', () => {
  const r = run();
  r.c.start(4);
  r.pass(COLOSSEUM.intro + 1);
  r.kill();
  r.chosen(true);
  r.pass(COLOSSEUM.after + 0.2);
  assert.equal(r.c.bout, 5);
  r.pass(3);
  r.fall();
  r.pass(0.1);
  assert.deepEqual(r.log.slice(-2), ['clear', 'over 5']);
  assert.equal(r.c.running, false);
  r.c.start();
  assert.equal(r.c.bout, 0);
});

test('when the one who ran it leaves, the next takes the bout up from its beginning', () => {
  const r = run({}, 2);
  r.c.mirror(7, 'fight');
  r.pass(0.1);
  assert.deepEqual([r.c.bout, r.c.phase], [7, 'intro']);
  r.c.reset();
  r.c.mirror(7, 'choice');
  r.chosen(true);
  r.pass(0.1);
  assert.equal(r.c.bout, 8);
});

test('more fighters, a deeper pit', () => {
  for (const [players, depth] of [[1, 1], [2, 2], [4, 4]] as const) {
    const r = run({}, players);
    r.c.start(5);
    assert.equal(r.pit().depth, depth);
  }
});

// ── Fairness ──
const ARC = (() => {
  const out: number[] = [];
  let y = 0;
  let vy = PHYS.jump;
  do {
    const g = PHYS.gravity * (vy < 0 ? PLAYER_MOVEMENT.fallGravityMultiplier : Math.abs(vy) < PLAYER_MOVEMENT.apexVyThreshold ? PLAYER_MOVEMENT.apexGravityMultiplier : 1);
    vy = Math.max(-PHYS.maxFall, vy - g * DT);
    y += vy * DT;
    out.push(Math.max(0, y));
  } while (y > 0);
  return out;
})();

/** Whether anyone can live through these boxes (seconds → boxes), walking and jumping, from `aim`, `react` s after t = 0. */
function survivable(boxesAt: (t: number) => Box[], last: number, aim: number, react = 0.22): boolean {
  const STEP = DT * 2;
  const CELL = PHYS.run * STEP;
  const half = 110;
  const arc = ARC.filter((_, i) => i % 2);
  const air = arc.length;
  let alive = new Set<number>([half * (air + 1)]);
  for (let f = 1; f * STEP <= last + STEP; f++) {
    const boxes = boxesAt(f * STEP);
    const next = new Set<number>();
    for (const s of alive) {
      const i = Math.floor(s / (air + 1));
      const j = s % (air + 1);
      const early = f * STEP < react;
      for (const m of early ? [0] : [-1, 0, 1]) for (const p of j > 0 ? [j >= air ? 0 : j + 1] : early ? [0] : [0, 1]) {
        const ni = i + m;
        const x = aim + (ni - half) * CELL;
        if (ni < 0 || ni > half * 2 || x < LEFT + 6 || x > RIGHT - 6) continue;
        const me = { x: x - PLAYER_BODY.width / 2 + 1, y: FLOOR - (p ? arc[p - 1]! : 0) - PLAYER_BODY.height + 3, w: PLAYER_BODY.width - 2, h: PLAYER_BODY.height - 3 };
        if (!boxes.some((b) => overlap(b, me))) next.add(ni * (air + 1) + p);
      }
    }
    if (!next.size) return false;
    alive = next;
  }
  return true;
}
const volley = (list: RotStrike[], tell: number, aim: number) => {
  const inside = list.filter((s) => ROTS[s.rot].speed > 0 || (s.x > LEFT + 8 && s.x < RIGHT - 8));
  return survivable((t) => inside.map((s) => rotBox(s, t - tell - s.delay, FLOOR)).filter((b): b is Box => b !== null), tell + Math.max(0, ...inside.map((s) => s.delay + ROTS[s.rot].live)), aim);
};

for (const kind of VERMIN_KINDS)
  test(`every volley of ${VERMIN[kind].name}, in every rage, from anywhere in the ring, can be escaped on foot`, () => {
    const d = VERMIN[kind];
    for (let rage = 0; rage <= d.rage.length; rage++) for (let turn = 0; turn < 4; turn++) for (const aim of [LEFT + 24, 240, 352, 470, RIGHT - 24]) for (const gap of [-150, -84, -30, 30, 84, 150]) {
      const x = aim + gap;
      if (x < LEFT + 50 || x > RIGHT - 50) continue;
      assert.ok(volley(verminVolley(kind, turn, rage, x, aim, gap > 0 ? -1 : 1), d.tell * VERMIN_TIMING.rageTell ** rage, aim), `${kind} turn ${turn} rage ${rage} from ${gap} at ${aim}`);
    }
  });

test('every throw of the pit can be escaped on foot, and its leapers’ landings too', () => {
  for (const what of new Set(PIT.flatMap((p) => p.throws))) for (const n of [0, 1]) for (const aim of [LEFT + 24, 240, 352, RIGHT - 24]) assert.ok(volley(pitVolley(what, n, aim, LEFT, RIGHT), PIT_TELL, aim), `${what} ${n} at ${aim}`);
  for (const kind of ['cricket', 'spider'] as const) for (const aim of [LEFT + 60, 352, RIGHT - 60]) assert.ok(volley([{ rot: 'stomp', x: aim, delay: 0, dir: 1 }], VERMIN[kind].go.time, aim), kind);
  for (const aim of [240, 352, 470]) assert.ok(volley([{ rot: 'breach', x: aim, delay: 0, dir: 1 }, { rot: 'breach', x: aim + 150, delay: KING.leap.time, dir: 1 }], KING.leap.under, aim), 'breach');
});

test('the king’s run can be jumped: only his head is deadly, at any rage', () => {
  for (let rage = 0; rage <= 3; rage++) {
    const speed = KING.rush.speed + rage * KING.rush.rage;
    const [w, h] = KING.rush.box;
    for (const gap of [60, 140, 300]) {
      const rear = KING.rush.rear * VERMIN_TIMING.rageTell ** rage;
      assert.ok(survivable((t) => (t < rear ? [] : [{ x: 352 - gap + speed * (t - rear) - w / 2, y: FLOOR - h, w, h }]), rear + 1.2, 352), `rage ${rage} from ${gap}`);
    }
  }
});

test('the king stands upright over a crawling tail, and every length of him has a picture whichever way it points', () => {
  assert.equal(STANCE.length, KING.segments);
  assert.ok(STANCE[0]![1] > 90 && STANCE[0]![0] > 0, 'his head is high, and ahead of his feet');
  for (let i = 1; i < STANCE.length; i++) assert.ok(Math.abs(Math.hypot(STANCE[i]![0] - STANCE[i - 1]![0], STANCE[i]![1] - STANCE[i - 1]![1]) - KING.gap) < 4, `length ${i}`);
  for (let i = 0; i < KING.segments; i++) for (let step = 0; step < 4; step++) for (const open of [true, false]) assert.ok(kingRow(i, step, open, open) >= 0);
  for (let a = -180; a < 180; a += 5) {
    const [col] = kingTurn(Math.cos((a / 180) * Math.PI), Math.sin((a / 180) * Math.PI));
    assert.ok(col >= 0 && col < VERMIN_SHEET.part.angles);
  }
});

test('what is thrown is marked, stands inside the ring and has a picture of its own', () => {
  assert.equal(ROT_KEYS.length, 17);
  for (const k of ROT_KEYS) {
    const d = ROTS[k];
    assert.ok(d.lift === 0 || d.lift >= PLAYER_BODY.height, `${k} flies over a standing head`);
    if (d.speed && !d.lift) assert.ok(d.h <= 18, `${k} is low enough to jump`);
  }
});

// ── The champions in the ring ──
for (const [i, b] of BOUTS.entries())
  test(`bout ${i + 1}, ${b.name}: wakes in the ring, strikes, stays inside it, and falls after about ${b.vigor} hits`, () => {
    setStage(LEFT, RIGHT);
    setHall(COLOSSEUM.ring[0] - 1, COLOSSEUM.ring[1] + 1);
    const w = ring();
    const f = registry.spawn(b.kind, COLOSSEUM.them * T, FLOOR, ctx(i + 1))!;
    assert.ok(f && !f.gone && !f.dead);
    f.vigor = b.vigor / (f.maxHp * (b.share ?? 1));
    f.facing = -1;
    if ('loose' in f) f.loose = true;
    if (b.kind === 'aldric') {
      const king = f as KingAldric;
      king.patient = true;
      king.onFinalOverwhelm = () => {
        king.hp = 0;
        king.dead = true;
      };
    }
    (f as unknown as { wake?(w: World): void }).wake?.(w);
    let strikes = 0;
    let hits = 0;
    const step = (hit: boolean) => {
      (w as { time: number }).time += DT;
      // The wanderer keeps moving over the ring, now near, now far.
      w.player.x = (LEFT + RIGHT) / 2 + Math.sin(w.time * 0.5) * 190;
      if (f instanceof Centipede) f.near = { x: w.player.x, y: w.player.y };
      f.update(DT, w);
      if (f.attackBox({ x: w.player.x, y: w.player.y, w: 10, h: 22 })) strikes++;
      if (hit && f.hurtbox() && strike(f, 1, 1, w)) hits++;
      assert.ok(f.x > LEFT - 40 && f.x < RIGHT + 40, `${b.kind} at ${f.x} in ${f.state}`);
    };
    for (let s = 0; s < 60 * 40; s++) step(false);
    assert.ok(strikes > 0 || ['aldric', 'sorenna', 'guardian', 'maera'].includes(b.kind), `${b.kind} never struck`);
    for (let s = 0; s < 60 * 520 && !f.dead; s++) step(s % 12 === 0);
    assert.ok(f.dead, `${b.kind} stands at ${f.hp} of ${f.maxHp} in ${f.state} after ${hits}`);
    assert.ok(hits >= b.vigor * 0.6 && hits <= b.vigor * 1.9 + 4, `${hits} hits for ${b.vigor}`);
    if (b.kind === 'centipede') assert.ok(w.heard.has('skitter'), 'its feet are heard');
    setStage();
    setHall();
  });

test('the ring: level sand between two walls, a way out, and a gong', () => {
  const a = colosseum();
  assert.ok(a.tiles.length === a.rows && a.tiles.every((r) => r.length === a.cols));
  for (let c = COLOSSEUM.ring[0]; c <= COLOSSEUM.ring[1]; c++) {
    assert.equal(a.tiles[COLOSSEUM.floor]![c], '#');
    for (let r = 0; r < COLOSSEUM.floor; r++) assert.equal(a.tiles[r]![c], '.');
  }
  assert.deepEqual(a.entities.map((e) => e.kind), ['door', 'tablet']);
  assert.equal(RINGS.length, 5);
});
