/**
 * Node tests (T-138) for the five horrors of the Far Road: each is harder than the last, every volley of every rage can
 * be escaped by a wanderer who sees it and runs or jumps (no dash, no damage taken), what is drawn is what hurts, and a
 * fight goes through its states cleanly: marks that never move, one blow a volley, rages, the veil, death.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DREAD_FOES } from '../src/game/combat/dreads.ts';
import { HORROR_FOES, Horror, strikeBox, volley, type Strike } from '../src/game/combat/horrors.ts';
import { FoeRegistry, type FoeSpawnContext } from '../src/game/combat/registry.ts';
import { ROAD_FOES } from '../src/game/combat/road.ts';
import { overlap, type Box, type World } from '../src/game/combat/types.ts';
import { DOOM_KEYS, DOOMS, FAR_REST, HORROR_KINDS, HORROR_SITES, HORROR_TIMING, HORRORS, WATCHFIRES } from '../src/game/data/horrors.ts';
import { PHYS, PLAYER_BODY, PLAYER_MOVEMENT } from '../src/game/data/player.ts';
import { ROAD_BOSS_NAMES, ROAD_BOSS_XP, roadHp } from '../src/game/data/road.ts';
import { createRng, type Rng } from '../src/game/engine/rng.ts';
import { MARKERS } from '../src/game/worldmap/atlas.ts';
import { ARENAS, WILDS_BOSSES, biomeAt, surface, wilds } from '../src/game/world/wilds.ts';

const T = 16;
const FLOOR = 320;
const DT = 1 / 60;

function fight(px: number) {
  const body = { x: px - 5, y: FLOOR - PLAYER_BODY.height, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: true };
  const w = {
    time: 0, map: undefined, player: body, reduced: false, playerActive: true, rng: createRng(3), shoves: 0, drops: 0,
    solidAt: (_x: number, y: number) => y >= FLOOR,
    groundAt: (_x: number, y: number) => y >= FLOOR,
    hurtPlayer() {}, shove() { w.shoves++; }, burst() {}, shake() {}, stop() {}, sfx() {}, drop() { w.drops++; }, shock() {},
  };
  return w as unknown as World & { shoves: number; drops: number };
}
const ctx: FoeSpawnContext = { rng: createRng(1), crowPath: () => null } as unknown as FoeSpawnContext;
const hurt = (w: World): Box => ({ x: w.player.x + 1, y: w.player.y + 3, w: w.player.w - 2, h: w.player.h - 3 });

/** The height of the feet after each 60th of a second of a full jump, from the game's own numbers. */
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

/**
 * Whether anyone can live through a volley: every place the wanderer could be is followed step by step from the moment
 * the marks appear. They stand still for `react` seconds, then may run either way, stand, or jump, at the run speed.
 */
function survivable(strikes: readonly Strike[], tell: number, aim: number, react = 0.22): boolean {
  // Thirty steps a second: nothing here crosses a body's width in one.
  const STEP = DT * 2;
  const CELL = PHYS.run * STEP;
  const half = 60;
  const arc = ARC.filter((_, i) => i % 2);
  const air = arc.length;
  let alive = new Set<number>([half * (air + 1)]);
  const last = Math.max(...strikes.map((s) => s.delay + DOOMS[s.doom].live)) + tell;
  for (let f = 1; f * STEP <= last + STEP; f++) {
    const t = f * STEP - tell;
    const boxes = strikes.map((s) => strikeBox(s, t - s.delay, FLOOR)).filter((b): b is Box => b !== null);
    const next = new Set<number>();
    for (const s of alive) {
      const i = Math.floor(s / (air + 1));
      const j = s % (air + 1);
      const moves = f * STEP < react ? [0] : [-1, 0, 1];
      const phases = j > 0 ? [j >= air ? 0 : j + 1] : f * STEP < react ? [0] : [0, 1];
      for (const m of moves) for (const p of phases) {
        const ni = i + m;
        if (ni < 0 || ni > half * 2) continue;
        const y = FLOOR - (p ? arc[p - 1] : 0);
        const me = { x: aim + (ni - half) * CELL - PLAYER_BODY.width / 2 + 1, y: y - PLAYER_BODY.height + 3, w: PLAYER_BODY.width - 2, h: PLAYER_BODY.height - 3 };
        if (!boxes.some((b) => overlap(b, me))) next.add(ni * (air + 1) + p);
      }
    }
    if (!next.size) return false;
    alive = next;
  }
  return true;
}

test('the further out, the harder: health, pace, pay and rages all climb from the Sunken Shore to the Last Dark', () => {
  let from = 0;
  for (const [i, site] of HORROR_SITES.entries()) {
    assert.equal(site.foe, HORROR_KINDS[i]);
    const at = ARENAS[i].col;
    assert.equal(biomeAt(at).id, site.biome);
    assert.ok(at > from);
    from = at;
    if (!i) continue;
    const a = HORRORS[HORROR_KINDS[i - 1]];
    const b = HORRORS[HORROR_KINDS[i]];
    assert.ok(b.hp > a.hp && b.xp > a.xp && b.souls > a.souls, `${b.name} is worth more`);
    assert.ok(b.tell < a.tell && b.rest < a.rest, `${b.name} is quicker`);
    assert.ok(b.rage.length >= a.rage.length, `${b.name} rages as often`);
  }
});

test('no boss of the road is weaker than one met before it, the rare ones included', () => {
  const registry = new FoeRegistry([...ROAD_FOES, ...DREAD_FOES, ...HORROR_FOES]);
  const home = { ...ctx, rng: { next: () => 0, int: () => 0 } as unknown as Rng };
  const bosses = wilds().entities.filter((e) => e.kind === 'foe' && (WILDS_BOSSES as readonly string[]).includes(e.foe!)).sort((a, b) => a.x - b.x);
  assert.equal(bosses.length, 19);
  let last = 0;
  let who = '';
  for (const e of bosses) {
    const hp = registry.spawn(e.foe, e.x, e.y, home)!.hp;
    assert.ok(hp >= last, `${e.foe} (${hp}) at ${e.x / T} after ${who} (${last})`);
    [last, who] = [hp, e.foe!];
  }
  assert.equal(who, 'god');
  assert.equal(roadHp(42, 1500 * T), 42, 'near the town nothing changes');
});

test('every volley of every horror, in every rage, from near and far and either side, can be escaped on foot', () => {
  const seen = new Set<string>();
  for (const kind of HORROR_KINDS) {
    const d = HORRORS[kind];
    for (let rage = 0; rage <= d.rage.length; rage++) for (let turn = 0; turn < 4; turn++) for (const dir of [-1, 1]) for (const gap of [12, 40, 70, 110, 160]) {
      const aim = 1000;
      const strikes = volley(kind, turn, rage, aim - dir * gap, aim, dir);
      assert.ok(strikes.length);
      for (const s of strikes) seen.add(s.doom);
      assert.ok(survivable(strikes, d.tell * HORROR_TIMING.rageTell ** rage, aim), `${kind} turn ${turn} rage ${rage} gap ${gap} dir ${dir}`);
    }
  }
  assert.deepEqual([...seen].sort(), [...DOOM_KEYS].sort(), 'all sixteen rites are used');
});

test('standing still is not an answer: every horror has volleys that catch a wanderer who does not move', () => {
  for (const kind of HORROR_KINDS) {
    const aim = 1000;
    const me = { x: aim - 4, y: FLOOR - 19, w: 8, h: 19 };
    for (let turn = 0; turn < 3; turn++) {
      const s = volley(kind, turn, 1, aim - 70, aim, 1);
      let hit = false;
      for (let t = 0; t < 3; t += DT) if (s.some((q) => { const b = strikeBox(q, t - q.delay, FLOOR); return b !== null && overlap(b, me); })) hit = true;
      assert.ok(hit, `${kind} turn ${turn}`);
    }
  }
});

test('what rolls along the ground is low enough to jump, and nothing hurts before it is seen to land', () => {
  const peak = Math.max(...ARC);
  for (const key of DOOM_KEYS) {
    const d = DOOMS[key];
    if (d.speed) assert.ok(d.h < peak * 0.5, key);
    assert.equal(strikeBox({ doom: key, x: 0, delay: 0, dir: 1 }, 0, FLOOR), null);
    assert.ok(strikeBox({ doom: key, x: 0, delay: 0, dir: 1 }, HORROR_TIMING.land, FLOOR));
    assert.equal(strikeBox({ doom: key, x: 0, delay: 0, dir: 1 }, d.live, FLOOR), null);
  }
});

for (const kind of HORROR_KINDS) {
  test(`${kind}: wakes, locks its marks, lands one blow a volley, rages, and dies once`, () => {
    const w = fight(700);
    const boss = new FoeRegistry(HORROR_FOES).spawn(kind, 600, FLOOR, ctx) as Horror;
    assert.ok(boss instanceof Horror && boss.isBoss);
    assert.equal(ROAD_BOSS_NAMES[kind], HORRORS[kind].name);
    assert.equal(ROAD_BOSS_XP[kind], HORRORS[kind].xp);
    const until = (state: string, max = 600) => {
      for (let i = 0; i < max && boss.state !== state; i++) boss.update(DT, w);
      assert.equal(boss.state, state);
    };
    until('tell');
    const start = hurt(w);
    w.player.x += 90;
    for (let i = 0; i < Math.floor(HORRORS[kind].tell * 60) - 1; i++) {
      boss.update(DT, w);
      assert.equal(boss.attackBox(start), null, 'a warning never hurts');
    }
    until('cast');
    let blows = 0;
    for (let i = 0; i < 400 && boss.state === 'cast'; i++) {
      if (boss.attackBox(start)) blows++;
      boss.update(DT, w);
    }
    assert.equal(blows, 1, 'the mark stayed where it was shown, and struck once');
    until('recover');
    assert.equal(boss.attackBox(), null);

    // Each rage breaks off whatever it was doing and throws the wanderer back.
    for (const [i, at] of HORRORS[kind].rage.entries()) {
      until('cast');
      while (boss.hp > boss.maxHp * at) boss.hit(1, 1, w);
      for (let k = 0; k < 90 && w.shoves <= i; k++) boss.update(DT, w);
      assert.equal(w.shoves, i + 1);
      assert.equal(boss.state, 'roar2');
      assert.equal(boss.attackBox(), null);
    }
    if (HORRORS[kind].veil) {
      w.player.x = 640;
      until('veil', 2400);
      const side = Math.sign(boss.x - w.player.x);
      assert.equal(boss.hurtbox(), null);
      assert.equal(boss.hit(5, 1, w), false);
      until('tell');
      assert.equal(Math.sign(boss.x - w.player.x), -side, 'it comes out on the other side');
    }
    assert.ok(Math.abs(boss.x - 600) <= HORROR_TIMING.roam + 4, 'it keeps to its ground');
    boss.hit(9999, 1, w);
    assert.ok(boss.dead);
    assert.equal(boss.hit(1, 1, w), false);
    assert.equal(boss.hurtbox(), null);
    assert.equal(boss.attackBox(), null);
    assert.equal(w.drops, 1);
    for (let i = 0; i < 130; i++) boss.update(DT, w);
    assert.ok(boss.gone);
  });
}

test('walking away ends the fight, and its wounds stay', () => {
  const w = fight(700);
  const boss = new FoeRegistry(HORROR_FOES).spawn('god', 600, FLOOR, ctx) as Horror;
  for (let i = 0; i < 90; i++) boss.update(DT, w);
  boss.hit(10, 1, w);
  const hp = boss.hp;
  w.player.x = 1400;
  boss.update(DT, w);
  assert.equal(boss.state, 'dormant');
  assert.equal(boss.attackBox(), null);
  assert.equal(boss.hit(10, 1, w), false, 'and it cannot be shot from afar');
  assert.equal(boss.hp, hp);
});

test('four watchfires along the whole road, far apart, two of them a short walk before a horror: safe, level, and where a fall brings you back', () => {
  const land = wilds();
  const top = surface();
  assert.equal(WATCHFIRES.length, 4);
  const cols = WATCHFIRES.map((f) => Math.floor(land.spawns[f.id] / T));
  for (let i = 1; i < cols.length; i++) assert.ok(cols[i] - cols[i - 1] > 1500 && cols[i] - cols[i - 1] < 2500);
  for (const f of WATCHFIRES) {
    const fire = land.entities.find((e) => e.kind === 'shrine' && e.id === f.id)!;
    const c = Math.floor(fire.x / T);
    assert.equal(biomeAt(c).id, f.biome);
    const a = ARENAS.find((x) => x.biome === f.biome);
    if (a) {
      assert.ok(a.col - c > 30 && a.col - c < 60, `${f.name}: ${a.col - c} columns away`);
      assert.ok((a.col - c) * T > HORROR_TIMING.leash + HORRORS[a.foe as keyof typeof HORRORS].reach, 'resting wakes nothing');
    }
    assert.equal(fire.y, top[c] * T);
    assert.ok(Math.abs(land.spawns[f.id] - fire.x) <= 3 * T);
    assert.ok(!land.entities.some((e) => e.kind === 'foe' && Math.abs(e.x / T - c) < 12), 'no foe beside it');
    const mark = MARKERS.find((m) => m.id === f.id)!;
    assert.equal(mark.travel, `wilds:${f.id}`);
    assert.deepEqual(mark.needs, [FAR_REST + f.id]);
  }
});

test('the horrors stand in the middle of wide level ground with nothing else on it', () => {
  const top = surface();
  const foes = wilds().entities.filter((e) => e.kind === 'foe');
  for (const a of ARENAS) {
    for (let c = a.col - 14; c <= a.col + 14; c++) assert.equal(top[c], top[a.col], `${a.foe}: column ${c}`);
    const near = foes.filter((e) => Math.abs(e.x / T - a.col) < 20);
    assert.deepEqual(near.map((e) => e.foe), [a.foe]);
  }
});
