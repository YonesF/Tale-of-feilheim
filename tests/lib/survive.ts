/**
 * The fairness search (T-151, shared since T-165): whether a very good wanderer lives through a set of shots in the
 * Colosseum’s ring, untouched. tests/arts.test.ts proves every art with it, tests/banes.test.ts every bane, and
 * scripts/preview-bane.mjs runs it while a bane is being made.
 */
import { meets, type Shot } from '../../src/game/combat/arts.ts';
import { COLOSSEUM } from '../../src/game/data/colosseum.ts';
import { DASH, PHYS, PLAYER_BODY, PLAYER_MOVEMENT } from '../../src/game/data/player.ts';

export const T = 16;
export const DT = 1 / 60;
export const L = COLOSSEUM.ring[0] * T;
export const R = (COLOSSEUM.ring[1] + 1) * T;
export const FLOOR = COLOSSEUM.floor * T;

export const ARC = (() => {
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
 * be waited for. What hunts is left out: the search cannot say where it would be. `walls` and `floor`: the Colosseum's
 * ring unless told otherwise (a boss's own room out in the world, T-165).
 */
export function survivable(shots: readonly Shot[], aim: number, width = 160, react = 0.2, walls: readonly [number, number] = [L, R], floor = FLOOR): boolean {
  const STEP = DT * 2;
  const CELL = PHYS.run * STEP;
  const arc = ARC.filter((_, i) => i % 2);
  const air = arc.length;
  const dash = Math.round(DASH.duration / STEP);
  const dashCells = Math.round((DASH.speed * STEP) / CELL);
  const cool = Math.round(DASH.cooldown / STEP);
  const lo = Math.ceil((walls[0] + 6 - aim) / CELL);
  const n = Math.floor((walls[1] - 6 - aim) / CELL) - lo + 1;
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
        const me = { x: aim + (i + lo) * CELL - PLAYER_BODY.width / 2 + 1, y: floor - (j ? arc[j - 1]! : 0) - PLAYER_BODY.height + 3, w: PLAYER_BODY.width - 2, h: PLAYER_BODY.height - 3 };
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
