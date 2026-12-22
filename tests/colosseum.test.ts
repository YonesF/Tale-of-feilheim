/**
 * The Colosseum (T-146): the ladder only climbs and holds every boss there is, a run goes bout by bout with the fighters
 * healed between, every volley of the vermin and of the pit can be lived through on foot, and each champion can be
 * woken, fought and felled in the ring.
 */
import { airborne, launch, wingFrame } from '../src/game/combat/flight.ts';
import { FLIGHT, type Flier } from '../src/game/data/gaits.ts';
import { Pursuit } from '../src/game/combat/pursuit.ts';
import { PURSUIT } from '../src/game/data/pursuit.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blow, BOUTS, COLOSSEUM, COL_FLAGS, RINGS, soulsFor, wrathOf } from '../src/game/data/colosseum.ts';
import { pressOf, WRATH } from '../src/game/data/arts.ts';
import { KING, PIT, PIT_PATIENCE, PIT_TELL, ROTS, ROT_KEYS, VERMIN, VERMIN_SHEET, VERMIN_TIMING } from '../src/game/data/vermin.ts';
import { HORROR_KINDS } from '../src/game/data/horrors.ts';
import { DREADS } from '../src/game/data/dreads.ts';
import { PHYS, PLAYER_BODY, PLAYER_MOVEMENT } from '../src/game/data/player.ts';
import { Centipede, kingRow, kingTurn, Pit, STANCE, pitVolley, rotBox, VERMIN_FOES, type RotStrike } from '../src/game/combat/vermin.ts';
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
import { moveBody } from '../src/game/engine/physics.ts';
import { LEAP } from '../src/game/data/gaits.ts';
import { onLedge } from '../src/game/systems/player.ts';
import { strike } from '../src/game/systems/mods.ts';
import { Colosseum, fallenText, type ColosseumHost } from '../src/game/systems/colosseum.ts';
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

test('twenty-five bouts in five rings: every boss of the game once, and King Aldric last', () => {
  assert.equal(BOUTS.length, 25);
  const kinds = BOUTS.map((b) => b.kind);
  assert.equal(new Set(kinds).size, 25);
  for (const k of [...HORROR_KINDS, ...Object.keys(DREADS), 'moorking', 'colossus', 'wyrm', 'guardian', 'maera', 'sorenna', 'aldric', 'ghoul-warden', 'lantern-warden', 'flayer-warden', 'stalker-warden'])
    assert.ok(kinds.includes(k), k);
  assert.deepEqual(kinds.slice(-6), ['cricket', 'spider', 'maggot', 'fly', 'centipede', 'aldric']);
  for (const k of kinds) assert.ok(registry.has(k), k);
});

test('each bout is harder than the one before: it stands longer, never hits softer, and the pit throws no less', () => {
  for (let i = 1; i < BOUTS.length; i++) {
    const [a, b] = [BOUTS[i - 1]!, BOUTS[i]!];
    assert.ok(b.vigor > a.vigor, b.name);
    assert.ok(b.pit >= a.pit, b.name);
    assert.ok(blow(i, 2) >= blow(i - 1, 2) && blow(i, 9) >= blow(i - 1, 9), b.name);
    assert.ok(soulsFor(i, false) > soulsFor(i - 1, false) && soulsFor(i, true) < soulsFor(i, false));
    // It climbs bout by bout (T-153): the arts press a little harder at each, and no bout raises two things at once.
    assert.ok(wrathOf(i) > wrathOf(i - 1) && pressOf(wrathOf(i)).tell < pressOf(wrathOf(i - 1)).tell && pressOf(wrathOf(i)).rest <= pressOf(wrathOf(i - 1)).rest, b.name);
    const raised = [b.pit > a.pit, b.blow[0] > a.blow[0], b.blow[1] > a.blow[1], pressOf(wrathOf(i)).chain > pressOf(wrathOf(i - 1)).chain].filter(Boolean).length;
    assert.ok(raised <= 1, `${b.name} raises ${raised} things at once`);
    assert.ok(b.vigor / a.vigor < 1.85, `${b.name} stands ${(b.vigor / a.vigor).toFixed(2)} times as long as the one before`);
  }
  assert.equal(blow(0, 3), 1, 'the first bouts are gentle');
  assert.equal(blow(19, 1), 1, 'a graze costs one heart until the last ring');
  assert.deepEqual([blow(24, 1), blow(24, 9)], [2, 4]);
  assert.deepEqual([wrathOf(0), wrathOf(24)], [1, 5]);
  for (let n = 0; n < WRATH.length; n++) assert.deepEqual(pressOf(n), WRATH[n], 'at a whole wrath the row itself');
  assert.ok(pressOf(1.5).gap > 5.2 && pressOf(1.5).tell === (WRATH[1]!.tell + WRATH[2]!.tell) / 2, 'between two rows, between their numbers');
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

test('a champion felled in the same step as the last fighter is a win, not a fall (BUG-012)', () => {
  const r = run();
  r.c.start(3);
  r.pass(COLOSSEUM.intro + 1);
  assert.equal(r.c.phase, 'fight');
  r.kill();
  r.fall();
  r.c.update(DT);
  assert.ok(r.log.at(-1)!.startsWith('won 3 '), 'the bout is won');
  assert.ok(!r.log.includes('over 3'), 'and the run is not over');
  assert.equal(r.flags[COL_FLAGS.bout + 3], true, 'the bout is kept');
  // A fall with the champion still up ends the run as before.
  const s = run();
  s.c.start(3);
  s.pass(COLOSSEUM.intro + 1);
  s.fall();
  s.c.update(DT);
  assert.deepEqual(s.log.slice(-2), ['clear', 'over 3']);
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
    f.wrath = wrathOf(i);
    f.pursuit = new Pursuit(f.kind, T);
    const arms = f.arts!;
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
      const flying = arms.shots.length;
      if (f.rages) arms.conduct(f, DT, w, f.brawls);
      if (arms.shots.length > flying) strikes++;
      arms.step(DT, w.player.x + 5, w.player.y + 11);
      assert.ok(arms.shots.length <= 130);
      if (hit && f.hurtbox() && strike(f, 1, 1, w)) hits++;
      assert.ok(f.x > LEFT - 40 && f.x < RIGHT + 40, `${b.kind} at ${f.x} in ${f.state}`);
    };
    let shown = 0;
    const perform = arms.perform.bind(arms);
    arms.perform = (...a) => (shown++, perform(...a));
    for (let s = 0; s < 60 * 40; s++) step(false);
    // The deeper the ring, the less it pauses.
    assert.ok(shown >= [7, 8, 7, 7, 10][BOUTS[i]!.ring]!, `${b.kind} used its arts ${shown} times in 40 s (${strikes})`);
    for (let s = 0; s < 60 * 520 && !f.dead; s++) step(s % 12 === 0);
    assert.ok(f.dead, `${b.kind} stands at ${f.hp} of ${f.maxHp} in ${f.state} after ${hits}`);
    assert.ok(hits >= b.vigor * 0.6 && hits <= b.vigor * 1.9 + 4, `${hits} hits for ${b.vigor}`);
    if (b.kind === 'centipede') assert.ok(w.heard.has('skitter'), 'its feet are heard');
    setStage();
    setHall();
  });

test('the ring: level sand between two walls, gates to town and the Hall of Champions, and a gong', () => {
  const a = colosseum();
  assert.ok(a.tiles.length === a.rows && a.tiles.every((r) => r.length === a.cols));
  for (let c = COLOSSEUM.ring[0]; c <= COLOSSEUM.ring[1]; c++) {
    assert.equal(a.tiles[COLOSSEUM.floor]![c], '#');
    for (let r = 0; r < COLOSSEUM.floor; r++) assert.equal(a.tiles[r]![c], COLOSSEUM.ledges.some(([row, from, to]) => r === row && c >= from && c <= to) ? '=' : '.');
  }
  // The ledges (T-153): mirrored, clear of the gate, the gong and where the fighters stand, and each within a jump.
  for (const [row, from, to] of COLOSSEUM.ledges) {
    assert.ok(COLOSSEUM.ledges.some(([r, f, t]) => r === row && f === COLOSSEUM.cols - 1 - to && t === COLOSSEUM.cols - 1 - from), `row ${row}, ${from}-${to} has its mirror`);
    for (const keep of [COLOSSEUM.gate, COLOSSEUM.gate + 3, COLOSSEUM.gong]) assert.ok(keep < from || keep > to);
    assert.ok(row === COLOSSEUM.floor - 2 || COLOSSEUM.ledges.some(([r, f, t]) => r === row + 2 && (Math.abs(f - to) <= 2 || Math.abs(from - t) <= 2)), 'two tiles above the sand, or above a ledge beside it');
  }
  assert.deepEqual(a.entities.map(e => e.kind), ['door', 'door', 'tablet']);
  assert.deepEqual(a.entities.filter(e => e.kind === 'door').map(e => e.to?.area), ['kingdom', 'champions']);
  assert.equal(a.entities[2]!.id, 'gong');
  assert.equal(RINGS.length, 5);
});

test('each champion fells you with a line of its own under YOU DIED: it names the champion, fits the screen, and no two are alike (T-152)', () => {
  const said = new Set<string>();
  for (const b of BOUTS) {
    const who = b.name.replace(/^The /, '').split(',')[0]!;
    assert.ok(b.death.includes(who), `${b.kind}: "${b.death}" names ${who}`);
    assert.ok(b.death.length <= 70, `${b.kind}: ${b.death.length} characters`);
    assert.match(b.death, /^[A-Z].*\.$/, `${b.kind}: one or two whole sentences`);
    assert.ok(!b.death.includes("'"), `${b.kind}: the typographic apostrophe`);
    assert.ok(!said.has(b.death), `${b.kind}: said before`);
    said.add(b.death);
  }
});

test('the death screen says where the run ended and what the fall cost, or what you wait for (T-152)', () => {
  assert.deepEqual(fallenText(9, 3, false), { line: BOUTS[9]!.death, where: 'The Bone Ring · Bout 10 of 25', after: 'The house takes back its 3 cards' });
  assert.equal(fallenText(0, 1, false).after, 'The house takes back its card');
  assert.equal(fallenText(0, 0, false).after, '', 'nothing held, nothing to take back');
  assert.deepEqual(fallenText(24, 9, true), { line: BOUTS[24]!.death, where: 'The Pit · Bout 25 of 25', after: 'Your company fights on · You rise if they win' });
  assert.equal(fallenText(25, 0, false).line, 'You fell to the house.');
  assert.ok(COLOSSEUM.fallen.early > 0 && COLOSSEUM.fallen.early < COLOSSEUM.fallen.hold, 'a moment to read it before a key may end it');
});

// ── The ledges and those who climb them (T-153) ──
const ledgeAt = (px: number, py: number) => COLOSSEUM.ledges.some(([r, a, b]) => Math.floor(py / T) === r && px >= a * T && px < (b + 1) * T);
/** The ring as the game builds it: the sand, the walls, and the ledges as one-way ground. */
function ledged(): World & { heard: Set<string> } {
  const w = ring();
  const solid = w.solidAt;
  return Object.assign(w, {
    groundAt: (x: number, y: number) => solid(x, y) || ledgeAt(x, y),
    map: { cols: COLOSSEUM.cols, rows: COLOSSEUM.rows, size: T, cell: (c: number, r: number) => (solid(c * T + 1, r * T + 1) ? 1 : ledgeAt(c * T + 1, r * T + 1) ? 2 : 0) },
  });
}
const [LOW, HIGH] = [(COLOSSEUM.floor - 2) * T, (COLOSSEUM.floor - 4) * T];

test('the ledges are within a jump: the low ones from the sand, the high ones from the low, and Down + Jump lets you through', () => {
  const w = ledged();
  const body = (x: number, feet: number) => ({ x: x - PLAYER_BODY.width / 2, y: feet - PLAYER_BODY.height, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: true });
  // A held jump, as the player's controller makes it: lighter at the top, heavier on the way down.
  const jump = (b: ReturnType<typeof body>, vx: number) => {
    b.vy = -PHYS.jump;
    b.vx = vx;
    b.grounded = false;
    for (let s = 0; s < 120 && !b.grounded; s++) {
      const g = b.vy > 0 ? PHYS.gravity * PLAYER_MOVEMENT.fallGravityMultiplier : Math.abs(b.vy) < PLAYER_MOVEMENT.apexVyThreshold ? PHYS.gravity * PLAYER_MOVEMENT.apexGravityMultiplier : PHYS.gravity;
      b.vy = Math.min(PHYS.maxFall, b.vy + g * DT);
      moveBody(b, DT, w.map);
    }
    return b.y + b.h;
  };
  const [, lowFrom, lowTo] = COLOSSEUM.ledges.find(([r]) => r * T === LOW)!;
  const [, highFrom] = COLOSSEUM.ledges.find(([r, a]) => r * T === HIGH && a > lowTo)!;
  assert.equal(jump(body((lowFrom + 1) * T, FLOOR), 0), LOW, 'from the sand onto a low ledge');
  assert.equal(jump(body((lowTo + 1) * T - 4, LOW), PHYS.run), HIGH, 'from the low ledge onto the high one beside it');
  assert.equal(jump(body((highFrom + 1) * T, FLOOR), 0), FLOOR, 'the high ledge is out of reach from the sand');
  // Down + Jump: the nudge the controller gives, and the fall does the rest.
  const b = body((highFrom + 1) * T, HIGH);
  assert.ok(onLedge(w.map, b), 'it stands on a ledge');
  assert.ok(!onLedge(w.map, body((lowFrom + 1) * T, FLOOR)), 'the sand is no ledge');
  b.y += 1.5;
  b.grounded = false;
  for (let s = 0; s < 60 && !b.grounded; s++) {
    b.vy = Math.min(PHYS.maxFall, b.vy + PHYS.gravity * DT);
    moveBody(b, DT, w.map);
  }
  assert.equal(b.y + b.h, FLOOR, 'through the ledge and down to the sand');
});

for (const kind of ['ghoul-warden', 'flayer-warden', 'cricket', 'aldric', 'stalker-warden'])
  test(`${BOUTS.find((b) => b.kind === kind)!.name} comes after you onto the ledges, and down again`, () => {
    setStage(LEFT, RIGHT);
    setHall(COLOSSEUM.ring[0] - 1, COLOSSEUM.ring[1] + 1);
    const w = ledged();
    const i = BOUTS.findIndex((b) => b.kind === kind);
    const f = registry.spawn(kind, COLOSSEUM.them * T, FLOOR, ctx(i + 1))!;
    f.vigor = 1e6;
    f.facing = -1;
    f.wrath = wrathOf(i);
    f.pursuit = new Pursuit(f.kind, T);
    if ('loose' in f) f.loose = true;
    if (kind === 'aldric') (f as KingAldric).patient = true;
    (f as unknown as { wake?(w: World): void }).wake?.(w);
    /** The wanderer stands at (x, feet): how long until the champion's feet are on that level, or -1. */
    const until = (x: number, feet: number, limit: number): number => {
      w.player.x = x - 5;
      w.player.y = feet - 22;
      for (let s = 0; s < limit * 60; s++) {
        (w as { time: number }).time += DT;
        f.update(DT, w);
        if (f.rages) f.arts!.conduct(f, DT, w, f.brawls);
        f.arts!.step(DT, w.player.x + 5, w.player.y + 11);
        assert.ok(f.y <= FLOOR + 0.01 && f.y >= HIGH - 80, `${kind} at height ${f.y}`);
        if (Math.abs(f.y - feet) < 0.5) return s / 60;
      }
      return -1;
    };
    const [, lowFrom, lowTo] = COLOSSEUM.ledges.find(([r]) => r * T === LOW)!;
    const [, highFrom, highTo] = COLOSSEUM.ledges.find(([r]) => r * T === HIGH)!;
    until(250, FLOOR, 4);
    const up = until((lowFrom + 1.5) * T, LOW, 16);
    assert.ok(up >= LEAP.tell, `${kind} on the low ledge after ${up} s, and not without its crouch`);
    assert.ok(until((highFrom + 1.5) * T, HIGH, 20) >= 0, `${kind} on the high ledge`);
    assert.ok(until(330, FLOOR, 16) >= 0, `${kind} back on the sand`);
    // The very ends of a ledge are no place to hide either: one foot on it, the champion coming from the open side.
    for (const [x, feet, what] of [[(lowTo + 1) * T - 1, LOW, 'the low ledge’s end'], [(highTo + 1) * T + 3, HIGH, 'the high ledge’s end, half off it'], [highFrom * T + 1, HIGH, 'its other end']] as const) {
      assert.ok(until(x, feet, 24) >= 0, `${kind} at ${what}`);
      assert.ok(until(360, FLOOR, 16) >= 0, `${kind} down again from ${what}`);
    }
    setStage();
    setHall();
  });

test('one threat at a time: the pit holds its arm while the champion’s art is in the air, though not for ever', () => {
  const w = ring();
  const pit = registry.spawn('pit', 22 * T, FLOOR, ctx(3)) as unknown as Pit;
  pit.on = true;
  pit.depth = 3;
  const wait = PIT[3]!.every;
  const pass = (s: number) => {
    for (let i = 0; i < s * 60; i++) pit.update(DT, w);
  };
  pit.hold = true;
  pass(wait * 1.5);
  assert.equal(pit.state, 'wait', 'held back past its own pause');
  pit.hold = false;
  pass(0.1);
  assert.equal(pit.state, 'throw', 'let go, it throws at once');
  pass(20);
  pit.hold = true;
  pass(wait * PIT_PATIENCE + 12);
  assert.ok(w.heard.has('cheer') && PIT_PATIENCE > 1.5, 'and a champion that never rests cannot silence it');
});

test('every champion can break away from either gate even with its quarry behind it', () => {
  assert.deepEqual(Object.keys(PURSUIT).sort(), BOUTS.map(b => b.kind).sort());
  for (const { kind } of BOUTS) {
    const radius = PURSUIT[kind as keyof typeof PURSUIT].radius;
    for (const left of [true, false]) {
      const start = left ? LEFT + radius : RIGHT - radius;
      const w = ring(left ? LEFT + 5 : RIGHT - 5);
      const f = registry.spawn(kind, start, FLOOR, ctx(12))!;
      const plan = new Pursuit(kind, T);
      let far = 0;
      for (let i = 0; i < 240; i++) {
        f.t += DT;
        f.x += plan.velocity(f, w.player.x + 5 - f.x, DT, w) * DT;
        assert.ok(f.x >= LEFT + radius && f.x <= RIGHT - radius, kind);
        far = Math.max(far, Math.abs(f.x - start));
      }
      assert.ok(far > 30, kind);
    }
  }
});

test('vermin move after release, hold their tells and land where promised', () => {
  for (const kind of Object.keys(VERMIN)) {
    const w = ring(320);
    const f = registry.spawn(kind, COLOSSEUM.them * T, FLOOR, ctx(42))!;
    f.pursuit = new Pursuit(kind, T);
    f.wrath = wrathOf(BOUTS.findIndex(b => b.kind === kind));
    (f as unknown as { wake(w: World): void }).wake(w);
    let travel = 0, wall = false, landed = false;
    for (let i = 0; i < 1800; i++) {
      (w as { time: number }).time += DT;
      const { x, state } = f;
      f.update(DT, w);
      f.arts!.step(DT, w.player.x + 5, w.player.y + 11);
      if (state === 'tell') assert.equal(f.x, x);
      if (state === 'cast' && f.state === 'cast') travel += Math.abs(x - f.x);
      if (kind === 'spider' && state === 'go') {
        wall ||= f.x < LEFT + 44 || f.x > RIGHT - 44;
        assert.equal(f.attackBox(), null);
        if (f.state === 'cast') {
          assert.equal(f.x, 320);
          landed = true;
        }
      }
    }
    assert.ok(travel > 200, kind);
    if (kind === 'spider') assert.ok(wall && landed);
  }
});

test('four winged champions cross the sand in the air and land before marking another attack', () => {
  for (const kind of ['rime', 'seraph', 'cricket', 'fly']) {
    const f = registry.spawn(kind, COLOSSEUM.them * T, FLOOR, ctx(7))!;
    const w = ring(310);
    f.wrath = wrathOf(BOUTS.findIndex(b => b.kind === kind));
    f.pursuit = new Pursuit(kind, T);
    if ('loose' in f) f.loose = true;
    (f as unknown as { wake(w: World): void }).wake(w);
    let height = 0, travel = 0, landed = false;
    for (let i = 0; i < 900; i++) {
      (w as { time: number }).time += DT;
      const x = f.x;
      f.update(DT, w);
      if (f.rages) f.arts!.conduct(f, DT, w, f.brawls);
      f.arts!.step(DT, 310, FLOOR - 11);
      const body = f.hurtbox();
      if (!body) continue;
      const up = f.y - body.y - body.h;
      if (up > 15) {
        height = Math.max(height, up);
        travel += Math.abs(f.x - x);
        assert.ok(f.x > LEFT && f.x < RIGHT);
        assert.ok(f.state === 'hunt' || f.state === 'cast', kind);
        assert.equal(f.attackBox(), null);
      }
      if (height && f.state === 'tell') {
        assert.ok(up < 15);
        landed = true;
        break;
      }
    }
    assert.ok(landed && travel > 60 && height > 23, kind + ' altitude ' + height + ' distance ' + travel);
  }
});

test('wingbeats change speed and all three routes land inside the gates without repeating', () => {
  for (const kind of Object.keys(FLIGHT) as Flier[]) {
    const w = ring(320);
    const f = registry.spawn(kind, 220, FLOOR, ctx(17))!;
    const routes = new Set<number>();
    let last = -1;
    for (let i = 0; i < 24; i++) {
      const edge = FLIGHT[kind].radius;
      f.x = i % 2 ? LEFT + edge : RIGHT - edge;
      const pass = launch(kind, f.x, i % 3 ? 320 : f.x, w, last);
      assert.notEqual(pass.route, last);
      last = pass.route;
      routes.add(last);
      const frames = new Set<number>();
      const speeds = new Set<number>();
      for (let n = 0; n < 130; n++) {
        const before = pass.strokes;
        if (!airborne(f, pass, DT, w)) break;
        frames.add(wingFrame(pass));
        speeds.add(Math.round((pass.strokes - before) / DT * 10));
        assert.ok(f.x >= LEFT + edge && f.x <= RIGHT - edge, kind);
        assert.ok(pass.up >= 0 && pass.up <= FLIGHT[kind].height + .01, kind);
      }
      assert.equal(pass.up, 0);
      assert.ok(Math.abs(f.x - pass.to) < .001);
      assert.equal(frames.size, 8);
      assert.ok(speeds.size > 1);
    }
    assert.equal(routes.size, 3);
  }
});
