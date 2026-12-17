/**
 * Node tests for the wretches, their wardens and the cursed stones (T-142): every volley of every one can be walked or
 * jumped out of, marks never move, what a blow costs follows the foe's weight, and an ordeal pays once and can be lost.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onslaught, Wretch, WRETCH_FOES, type Hit } from '../src/game/combat/wretches.ts';
import { overlap, type Box, type World } from '../src/game/combat/types.ts';
import type { Foe } from '../src/game/combat/foes.ts';
import { PHYS, PLAYER_BODY, PLAYER_MOVEMENT } from '../src/game/data/player.ts';
import { BLOWS, isWarden, WRETCHES, WRETCH_KINDS } from '../src/game/data/wretches.ts';
import { GARRISON, ORDEAL, payAt, ROAD_PAY, wavesAt } from '../src/game/data/roadside.ts';
import { DELVES } from '../src/game/data/delves.ts';
import { createRng } from '../src/game/engine/rng.ts';
import { Cell } from '../src/game/engine/physics.ts';
import { Ordeals } from '../src/game/systems/ordeals.ts';
import { Loot } from '../src/game/systems/pickups.ts';
import { DROPS } from '../src/game/data/drops.ts';

const T = 16;
const FLOOR = 320;
const DT = 1 / 60;

function arena(px: number) {
  const w = {
    time: 0, reduced: false, playerActive: true, rng: createRng(3), drops: [] as number[],
    map: { cols: 200, rows: 30, size: T, cell: (_c: number, r: number) => (r >= 20 ? Cell.Solid : Cell.Air) },
    player: { x: px - 5, y: FLOOR - PLAYER_BODY.height, w: PLAYER_BODY.width, h: PLAYER_BODY.height, vx: 0, vy: 0, grounded: true },
    solidAt: (_x: number, y: number) => y >= FLOOR, groundAt: (_x: number, y: number) => y >= FLOOR,
    hurtPlayer() {}, shove() {}, burst() {}, shake() {}, stop() {}, sfx() {}, shock() {}, drop(_x: number, _y: number, n: number) { w.drops.push(n); },
  };
  return w as unknown as World & { drops: number[] };
}

const ARC: number[] = (() => {
  const out: number[] = [];
  let y = 0;
  let vy = PHYS.jump;
  do {
    vy = Math.max(-PHYS.maxFall, vy - PHYS.gravity * (vy < 0 ? PLAYER_MOVEMENT.fallGravityMultiplier : Math.abs(vy) < PLAYER_MOVEMENT.apexVyThreshold ? PLAYER_MOVEMENT.apexGravityMultiplier : 1) * DT);
    y += vy * DT;
    out.push(Math.max(0, y));
  } while (y > 0);
  return out;
})();

/** Follows every place a wanderer could be who stands still for 0.22 s, then runs, stands or jumps (as horrors.test.ts). */
function survivable(hits: readonly Hit[], tell: number, aim: number): boolean {
  const STEP = DT * 2;
  const CELL = PHYS.run * STEP;
  const half = 60;
  const arc = ARC.filter((_, i) => i % 2);
  const n = arc.length + 1;
  let alive = new Set<number>([half * n]);
  const last = tell + Math.max(...hits.map((h) => h.delay + BLOWS[h.blow].live));
  for (let f = 1; f * STEP <= last + STEP; f++) {
    const t = f * STEP - tell;
    const live: Box[] = hits.filter((h) => t >= h.delay && t < h.delay + BLOWS[h.blow].live).map((h) => ({ x: h.x - BLOWS[h.blow].w / 2, y: FLOOR - BLOWS[h.blow].h, w: BLOWS[h.blow].w, h: BLOWS[h.blow].h }));
    const next = new Set<number>();
    const still = f * STEP < 0.22;
    for (const s of alive) for (const m of still ? [0] : [-1, 0, 1]) for (const p of s % n ? [((s % n) + 1) % n] : still ? [0] : [0, 1]) {
      const i = Math.floor(s / n) + m;
      if (i < 0 || i > half * 2) continue;
      const me = { x: aim + (i - half) * CELL - 4, y: FLOOR - (p ? arc[p - 1] : 0) - PLAYER_BODY.height + 3, w: 8, h: PLAYER_BODY.height - 3 };
      if (!live.some((b) => overlap(b, me))) next.add(i * n + p);
    }
    if (!next.size) return false;
    alive = next;
  }
  return true;
}

test('every volley of every wretch and warden, calm or furious, from either side, can be escaped on foot', () => {
  for (const kind of WRETCH_KINDS) {
    const d = WRETCHES[kind];
    // A warden's are arts of its own: tests/arts.test.ts.
    if (isWarden(kind)) continue;
    for (let turn = 0; turn < 6; turn++) for (const dir of [-1, 1]) for (const gap of [8, d.near * 0.4, d.near * 0.8, d.near]) {
      const aim = 1600;
      assert.ok(survivable(onslaught(kind as Parameters<typeof onslaught>[0], turn, aim - dir * gap, aim, dir), d.tell, aim), `${kind}, turn ${turn}, ${gap} px off`);
    }
  }
});

test('what a blow costs is one, two or three hearts, by weight, and a warden is worth many of its kind', () => {
  assert.deepEqual([...new Set(WRETCH_KINDS.map((k) => WRETCHES[k].damage))].sort(), [1, 2, 3]);
  assert.equal(WRETCHES.ghoul.damage, 1);
  assert.equal(WRETCHES.stalker.damage, 2);
  assert.equal(WRETCHES.flayer.damage, 3);
  for (const k of WRETCH_KINDS.filter(isWarden)) {
    const small = WRETCHES[k.replace('-warden', '') as keyof typeof WRETCHES];
    assert.ok(WRETCHES[k].hp > small.hp * 4 && WRETCHES[k].xp > small.xp * 4 && WRETCHES[k].damage >= small.damage, k);
  }
  const placed = new Set([...Object.values(DELVES).flatMap((d) => [...d.light, d.heavy, ...d.warden.split(' ')]), ...Object.values(GARRISON).flatMap((g) => [...g.light, g.heavy])]);
  for (const k of WRETCH_KINDS) assert.ok(placed.has(k), `${k} stands somewhere`);
});

test('each one hunts, marks, strikes where it marked, rests, and pays once as it dies', () => {
  for (const { def, create } of WRETCH_FOES) {
    const w = arena(1600);
    const f = create(1600 - 30, FLOOR, { tileSize: T, flags: {}, rng: createRng(5) }) as Wretch;
    let struck = false;
    let marked = false;
    for (let i = 0; i < 60 * 8 && !struck; i++) {
      const was = f.state;
      f.update(DT, w);
      if (was !== 'tell' && f.state === 'tell') marked = true;
      if (f.state === 'tell') assert.ok(!f.attackBox() && (f.arts?.shots ?? []).every((s) => s.age < 0), `${def.kind}: a mark harms no one`);
      if (f.state === 'strike' && (f.attackBox() || f.arts?.shots.length)) {
        assert.ok(marked, `${def.kind} never strikes unmarked`);
        struck = true;
      }
    }
    assert.ok(struck, `${def.kind} strikes`);
    if (def.kind === 'bloat') {
      for (let i = 0; i < 60; i++) f.update(DT, w);
      assert.ok(f.gone && !w.drops.length, 'the bloat is its own blow, and pays nothing for it');
      continue;
    }
    for (let i = 0; i < 60 * 4 && f.state !== 'rest'; i++) f.update(DT, w);
    assert.equal(f.state, 'rest', def.kind);
    for (let i = 0; i < 40 && !f.dead; i++) f.hit(9, 1, w);
    assert.ok(f.dead);
    f.hit(9, 1, w);
    assert.equal(w.drops.length, 1, def.kind);
    assert.equal(f.attackBox(), null);
  }
});

function stone(id = 'ordeal-g') {
  const log: string[] = [];
  let x = 1000;
  let up = true;
  const flags: Record<string, boolean> = {};
  const foes: { kind: string; x: number; dead: boolean }[] = [];
  let paid = 0;
  const o = new Ordeals({
    flags: () => flags, playerX: () => x, standing: () => up,
    spawn: (kind, fx) => { const f = { kind, x: fx, dead: false }; foes.push(f); return f as unknown as Foe; },
    dismiss: (gone) => log.push(`dismiss ${gone.length}`), title: (t) => log.push(t), bar() {}, hideBar() {}, pay: (_x, _y, n) => { paid += n; }, won: () => log.push('won'), sfx() {},
  });
  const run = (s: number) => { for (let i = 0; i < s * 60; i++) o.update(DT); };
  return { o, log, flags, foes, run, begin: () => o.begin({ id, x: 1000, y: 100 }), move: (n: number) => { x = n; }, fall: () => { up = false; }, paid: () => paid };
}

test('an ordeal rises wave by wave, never on top of you, pays in full once and a little after', () => {
  const s = stone();
  const land = Object.keys(GARRISON).indexOf('g');
  for (const want of [payAt(ROAD_PAY.ordeal, land), ROAD_PAY.ordeal.again]) {
    const had = s.paid();
    s.begin();
    for (const wave of wavesAt(land)) {
      s.foes.length = 0;
      s.run(ORDEAL.pause + 0.1);
      assert.equal(s.foes.length, wave.length);
      for (const f of s.foes) assert.ok(Math.abs(f.x - 1000) >= ORDEAL.clear);
      s.run(2);
      assert.ok(s.o.active, 'it waits for the last of them');
      for (const f of s.foes) f.dead = true;
      s.run(0.05);
    }
    assert.ok(!s.o.active);
    assert.equal(s.paid() - had, want);
    s.begin();
    assert.ok(!s.o.active, 'one win a visit');
    s.o.clear();
  }
  assert.equal(s.log.filter((l) => l === 'won').length, 1);
  assert.ok(s.flags[`${ORDEAL.flag}g`]);
});

test('an ordeal is lost by leaving it or by falling, and takes its dead with it', () => {
  for (const lose of ['move', 'fall'] as const) {
    const s = stone();
    s.begin();
    s.run(ORDEAL.pause + 0.1);
    if (lose === 'move') s.move(1000 + ORDEAL.leave + 1);
    else s.fall();
    s.run(0.05);
    assert.ok(!s.o.active);
    assert.ok(s.log.includes('dismiss 3'), s.log.join());
    assert.equal(s.paid(), 0);
  }
});

test('flasks are scarce: an uncertain one is rarer than it says, a certain one is certain', () => {
  const drops = (roll: number, chance: number) => {
    const host = { hasSoulsBlessing: () => false, rng: { next: () => roll } };
    const loot = new Loot({} as never, {} as never, {} as never, {} as never, T, host as never);
    loot.drop(0, 0, 0, chance);
    return loot.pickups.length;
  };
  assert.equal(drops(DROPS.scarcity.flask * 0.5 - 0.001, 0.5), 1);
  assert.equal(drops(DROPS.scarcity.flask * 0.5 + 0.001, 0.5), 0);
  assert.equal(drops(0.999, 1), 1);
  assert.ok(DROPS.armor.chest <= 0.1 && DROPS.armor.boss < 0.2);
});
