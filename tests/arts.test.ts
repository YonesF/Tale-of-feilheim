/**
 * Node tests (T-151) for the bosses' arts: no two bosses share one, every art can be lived through by someone who runs,
 * jumps and dashes well, what is shown is what comes, and two games in one room see the same.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Arsenal, meets, place, type Shot } from '../src/game/combat/arts.ts';
import { KITS } from '../src/game/combat/kits.ts';
import { AILS, ART_RULES, SILK, pressOf } from '../src/game/data/arts.ts';
import { BOUTS, COLOSSEUM, wrathOf } from '../src/game/data/colosseum.ts';
import { DASH, PHYS, PLAYER_BODY, PLAYER_MOVEMENT } from '../src/game/data/player.ts';

const T = 16;
const DT = 1 / 60;
const L = COLOSSEUM.ring[0] * T;
const R = (COLOSSEUM.ring[1] + 1) * T;
const FLOOR = COLOSSEUM.floor * T;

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
 * Whether a very good wanderer lives through these shots untouched: every place and height they could be in is followed,
 * thirty times a second, each with the soonest they could dash there. A dash goes flat, through anything, and then has to
 * be waited for. What hunts is left out: the search cannot say where it would be.
 */
function survivable(shots: readonly Shot[], aim: number, width = 160, react = 0.2): boolean {
  const STEP = DT * 2;
  const CELL = PHYS.run * STEP;
  const arc = ARC.filter((_, i) => i % 2);
  const air = arc.length;
  const dash = Math.round(DASH.duration / STEP);
  const dashCells = Math.round((DASH.speed * STEP) / CELL);
  const cool = Math.round(DASH.cooldown / STEP);
  const lo = Math.ceil((L + 6 - aim) / CELL);
  const n = Math.floor((R - 6 - aim) / CELL) - lo + 1;
  const row = air + 1;
  /** Place and height to the steps until a dash is ready. */
  let alive = new Map<number, number>([[-lo * row, 0]]);
  /** Those in a dash: place, height, way, steps left. */
  let dashing = new Set<string>();
  const last = Math.max(...shots.map((s) => s.life + s.wait));
  const flying = shots.filter((s) => s.m !== 'chase').map((s) => ({ ...s }));
  for (let f = 1; f * STEP <= last + STEP; f++) {
    for (const s of flying) s.age = f * STEP - s.wait;
    const live = flying.filter((s) => s.age >= 0 && s.age < s.life && s.dmg);
    const fields = flying.filter((s) => s.m === 'field' && s.age >= 0 && s.age < s.life);
    const free = f * STEP >= react;
    const seen = new Map<number, boolean>();
    const next = new Map<number, number>();
    const nextDash = new Set<string>();
    const hit = (i: number, j: number, face: number): boolean => {
      const k = (i * row + j) * 2 + (face > 0 ? 1 : 0);
      let v = seen.get(k);
      if (v === undefined) {
        const me = { x: aim + (i + lo) * CELL - PLAYER_BODY.width / 2 + 1, y: FLOOR - (j ? arc[j - 1]! : 0) - PLAYER_BODY.height + 3, w: PLAYER_BODY.width - 2, h: PLAYER_BODY.height - 3 };
        v = live.some((s) => meets(s, me, face));
        seen.set(k, v);
      }
      return v;
    };
    const put = (i: number, j: number, cd: number, faces: readonly number[]): void => {
      if (i < 0 || i >= n || faces.every((q) => hit(i, j, q))) return;
      const k = i * row + j;
      const was = next.get(k);
      if (was === undefined || cd < was) next.set(k, cd);
    };
    const drag = (i: number): number => {
      const v = fields.reduce((a, s) => a + s.vx * Math.sign(s.x - (aim + (i + lo) * CELL)), 0) * (STEP / CELL);
      return Math.floor(f * v) - Math.floor((f - 1) * v);
    };
    for (const [k, cd] of alive) {
      const i = Math.floor(k / row) + drag(Math.floor(k / row));
      const j = k % row;
      const fall = j > 0 ? (j >= air ? 0 : j + 1) : 0;
      const c = Math.max(0, cd - 1);
      for (const m of free ? [0, -1, 1] : [0]) {
        put(i + m, fall, c, m ? [m] : [-1, 1]);
        if (free && !j) put(i + m, 1, c, m ? [m] : [-1, 1]);
      }
      if (free && !cd) for (const way of [-1, 1]) nextDash.add(`${i + way * dashCells},${j},${way},${dash - 1}`);
    }
    for (const d of dashing) {
      const [i, j, way, left] = d.split(',').map(Number) as [number, number, number, number];
      const ni = Math.max(0, Math.min(n - 1, i + way * dashCells));
      if (left > 1) nextDash.add(`${ni},${j},${way},${left - 1}`);
      else put(ni, j, cool, [way]);
    }
    if (!next.size && !nextDash.size) return false;
    alive = next;
    dashing = nextDash;
    // One way through is enough: only so many are followed, spread over all there are. If they fail, all of them are.
    if (alive.size > width) {
      const every = alive.size / width;
      const all = [...alive];
      alive = new Map(Array.from({ length: width }, (_, i) => all[Math.min(all.length - 1, Math.floor(i * every + ((f * 0.37) % every)))]!));
    }
    if (dashing.size > width / 4) {
      const all = [...dashing];
      dashing = new Set(Array.from({ length: Math.floor(width / 4) }, (_, i) => all[Math.floor((i * all.length * 4) / width)]!));
    }
  }
  return true;
}

const shotsOf = (kind: string, art: number, x: number, aim: number, rage: number, seed = 7): Shot[] => {
  const kit = KITS[kind]!;
  const wrath = wrathOf(BOUTS.findIndex((b) => b.kind === kind));
  return new Arsenal(kit).open([kind, art, x, FLOOR, aim < x ? -1 : 1, aim, L, R, rage, seed, Math.max(ART_RULES.leastTell, kit.arts[art]!.tell * pressOf(wrath).tell)], () => FLOOR);
};

test('every boss of the Colosseum has arts of its own, three at least, and no two share one', () => {
  const names = new Set<string>();
  const looks = new Map<string, string>();
  for (const b of BOUTS) {
    const kit = KITS[b.kind];
    assert.ok(kit && kit.arts.length >= 3, b.kind);
    for (const [i, a] of kit.arts.entries()) {
      assert.ok(!names.has(a.name), a.name);
      names.add(a.name);
      for (const s of shotsOf(b.kind, i, 400, 300, 2)) {
        const who = looks.get(s.art);
        assert.ok(!who || who === b.kind, `${s.art} is thrown by ${who} and ${b.kind}`);
        looks.set(s.art, b.kind);
        if (s.ail) assert.ok(AILS[s.ail]);
      }
    }
  }
  assert.ok(names.size >= 90, `${names.size} arts`);
});

/** Where the boss stands, where you do, and the roll of the dice: the middle, close by, and with your back to either wall. */
const WHERE = [[460, 250, 7], [330, 270, 41], [200, 480, 7], [250, 84, 41], [140, 84, 7], [460, 622, 41], [570, 622, 7], [420, 345, 41], [250, 400, 7], [560, 180, 7]] as const;

for (const b of BOUTS)
  test(`every art of ${b.name} can be lived through, hurt or whole, near and far`, () => {
    const bad: string[] = [];
    for (const [i, a] of KITS[b.kind]!.arts.entries())
      for (const rage of [0, 2]) for (const [x, aim, seed] of WHERE)
        if (!survivable(shotsOf(b.kind, i, x, aim, rage, seed), aim) && !survivable(shotsOf(b.kind, i, x, aim, rage, seed), aim, 1200)) bad.push(`${a.name}, rage ${rage}, from ${x} at ${aim}, seed ${seed}`);
    assert.deepEqual(bad, []);
  });

test('what hunts is slower than a wanderer, soon gone, and cannot turn on the spot', () => {
  for (const [kind, kit] of Object.entries(KITS))
    for (let i = 0; i < kit.arts.length; i++) for (const s of shotsOf(kind, i, 400, 300, 2)) if (s.m === 'chase') assert.ok(s.b < PHYS.run && s.c < 2.5 && s.life < 5, `${kind} ${s.art}`);
});

test('two games told of one art see the same shots, and nothing is live before its warning', () => {
  for (const [kind, kit] of Object.entries(KITS))
    for (let i = 0; i < kit.arts.length; i++) {
      const a = shotsOf(kind, i, 400, 300, 1);
      assert.deepEqual(a, shotsOf(kind, i, 400, 300, 1));
      for (const s of a) {
        assert.ok(s.wait >= ART_RULES.leastTell - 1e-9, `${kind} ${s.art} comes after ${s.wait.toFixed(2)} s`);
        assert.equal(meets(s, { x: 0, y: 0, w: 900, h: 900 }, 1), false);
        assert.ok(Number.isFinite(place(s, 1)[0]) && Number.isFinite(place(s, 1)[1]));
      }
    }
});

test('Widow silk slows only feet in open nets and never leaves a timed hit', () => {
  const arms = new Arsenal(KITS.spider!);
  const [s] = arms.open(['spider', 0, 400, FLOOR, -1, 300, L, R, 0, 7, 0.55], () => FLOOR);
  assert.ok(s);
  const body = { x: s.vx - 5, y: FLOOR - 22, w: 10, h: 22 };
  for (const age of [-0.1, 0.2, s.b, s.b + SILK.spread - 0.01]) {
    s.age = age;
    assert.equal(arms.inSilk(body), false);
  }
  s.age = s.b + SILK.spread;
  assert.ok(arms.inSilk(body));
  assert.deepEqual(arms.touch(body, 1, 400), []);
  assert.equal(arms.inSilk({ ...body, y: body.y - s.h2 }), false);
  assert.equal(arms.inSilk({ ...body, x: s.vx + s.w2 / 2 }), false);
  assert.equal(arms.inSilk({ ...body, x: s.vx - s.w2 / 2 - body.w }), false);
  assert.ok(arms.inSilk(body));
  s.age = s.life - SILK.tear;
  assert.equal(arms.inSilk(body), false);
  s.age = s.b + 1;
  arms.clear();
  assert.equal(arms.inSilk(body), false);
});

test('each Widow volley has escape lanes even at the gates', () => {
  for (const aim of [L, L + 60, 350, R - 60, R]) for (const rage of [0, 1, 2]) {
    const nets = shotsOf('spider', 0, 420, aim, rage).sort((a, b) => a.vx - b.vx);
    assert.ok(nets.length >= 2 && nets.length <= 2 + rage);
    for (const [i, s] of nets.entries()) {
      assert.ok(s.vx - s.w2 / 2 >= L && s.vx + s.w2 / 2 <= R);
      if (i) assert.ok(s.vx - nets[i - 1]!.vx >= s.w2 + 24);
    }
  }
});
