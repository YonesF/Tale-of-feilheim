/**
 * The brass line (T-176): machines and chests that touch the same line share its turn and its goods. Nets are read again
 * only when something is built; every half second they do their work. Goods need no belts to watch: the line hands them on.
 */
import { CROPS, itemOf } from '../data/items.ts';
import { stratumAt } from '../data/lands.ts';
import { objOf, type MachineDef } from '../data/objects.ts';
import { RECIPES } from '../data/recipes.ts';
import { T_LINE, tileOf, tileId } from '../data/tiles.ts';
import { roll, tally, type Realm } from '../state.ts';
import type { Placed, Slot, World } from '../world.ts';
import { add, count, room, take } from './bag.ts';

export interface Net { readonly cells: number[]; readonly machines: Placed[]; readonly stores: Placed[]; made: number; asked: number; share: number }
/** Reads every line of the world. Machines that touch no line stand alone and do what they can. */
export function readNets(w: World): Net[] {
  const nets: Net[] = [];
  const seen = new Set<number>();
  const placed = new Set<number>();
  const machine = (t: Placed) => objOf(t.k).machine;
  for (let i = 0; i < w.tile.length; i++) {
    if (w.tile[i] !== T_LINE || seen.has(i)) continue;
    const cells: number[] = [];
    const touch = new Map<number, Placed>();
    const queue = [i];
    seen.add(i);
    while (queue.length) {
      const j = queue.pop()!;
      cells.push(j);
      const x = j % w.cols;
      const y = (j - x) / w.cols;
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (!w.inside(x + dx, y + dy)) continue;
        const k = j + dy * w.cols + dx;
        if (w.tile[k] === T_LINE && !seen.has(k)) { seen.add(k); queue.push(k); }
        const t = w.thing(x + dx, y + dy, 1);
        if (t) touch.set(t.id, t);
      }
    }
    nets.push(net(w, cells, [...touch.values()]));
    for (const t of touch.values()) if (machine(t)) placed.add(t.id);
  }
  for (const t of w.things.values()) if (machine(t) && !placed.has(t.id)) nets.push(net(w, [], [t]));
  return nets;
}
function net(w: World, cells: number[], touch: Placed[]): Net {
  const stores = new Map<number, Placed>();
  for (const t of touch) {
    const o = objOf(t.k);
    if (t.bag && !o.machine && o.tags.includes('store') && !o.tags.includes('lost')) stores.set(t.id, t);
    if (o.machine?.kind === 'hopper') for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const q = w.thing(t.c + x, t.r + y, 1); if (q?.bag && objOf(q.k).tags.includes('store')) stores.set(q.id, q); }
  }
  return { cells, machines: touch.filter((t) => objOf(t.k).machine), stores: [...stores.values()], made: 0, asked: 0, share: 0 };
}
const FUEL: Readonly<Record<string, number>> = Object.freeze({ coal: 1, brimstone: 1.6, emberdust: 2.4, resin: 0.7, wood: 0.35 });
export interface LineAir { readonly wind: number; readonly bonus: number; readonly less: number; readonly lit: (t: Placed) => boolean; readonly changed: (t: Placed) => void; readonly wet: (c: number, r: number) => void; readonly reap: (t: Placed) => [string, number][] }

/** Takes from the net, chest by chest; from the machine's own bag last. */
function pull(n: Net, own: Slot[] | undefined, id: string, k: number): boolean {
  const bags = [...n.stores.map((t) => t.bag!), ...(own ? [own] : [])];
  if (bags.reduce((q, b) => q + count(b, id), 0) < k) return false;
  for (const b of bags) { if (k <= 0) break; k -= take(b, id, k); }
  return true;
}
const accepts = (t: Placed, id: string): boolean => !t.d?.only || t.d.only === id;
const fits = (n: Net, own: Slot[] | undefined, id: string, k: number): boolean => n.stores.some((t) => accepts(t, id) && room(t.bag!, id) >= k) || (!!own && room(own, id) >= k);
function push(n: Net, own: Slot[] | undefined, id: string, k: number): void {
  // A chest set to a thing gets it first.
  for (const t of [...n.stores].sort((a, b) => Number(b.d?.only === id) - Number(a.d?.only === id))) { if (k <= 0) return; if (accepts(t, id)) k = add(t.bag!, id, k); }
  if (k > 0 && own) add(own, id, k);
}
const has = (n: Net, own: Slot[] | undefined, id: string): number => n.stores.reduce((q, t) => q + count(t.bag!, id), own ? count(own, id) : 0);
/** One stretch of time for a net. */
export function run(w: World, s: Realm, n: Net, dt: number, air: LineAir): void {
  let made = 0;
  let asked = 0;
  for (const t of n.machines) {
    const m = objOf(t.k).machine!;
    const d = (t.d ??= {});
    if (m.turn > 0) {
      let on = m.kind === 'wind' ? (t.r < w.top[t.c]! + 4 || w.sky(t.c, t.r) ? air.wind : 0) : m.kind === 'water' ? 1 : 0;
      if (m.kind === 'boiler') {
        d.fuel = Math.max(0, Number(d.fuel ?? 0) - dt);
        if (d.fuel <= 0) for (const [id, by] of Object.entries(FUEL)) if (has(n, t.bag, id) > 0) { pull(n, t.bag, id, 1); d.fuel = m.every * by; break; }
        on = Number(d.fuel) > 0 ? 1 : 0;
      }
      if (!air.lit(t)) on = 0;
      d.on = on > 0;
      made += m.turn * on;
    } else if (m.turn < 0) {
      const wants = !d.off && air.lit(t) && ready(w, n, t, m);
      d.want = wants;
      if (wants) asked += Math.max(1, -m.turn - air.less);
    }
  }
  made *= 1 + air.bonus;
  n.made = made;
  n.asked = asked;
  n.share = asked > 0 ? Math.min(1, made / asked) : 0;
  for (const t of n.machines) {
    const m = objOf(t.k).machine!;
    if (m.turn >= 0) continue;
    const d = t.d!;
    const on = !!d.want && n.share > 0.05;
    d.on = on;
    if (!on || !m.every) continue;
    d.t = Number(d.t ?? 0) + dt * n.share;
    for (let guard = 0; Number(d.t) >= m.every && guard < 60; guard++) { d.t = Number(d.t) - m.every; if (!ready(w, n, t, m)) { d.t = 0; break; } work(w, s, n, t, m, air); }
  }
}
/** What a net gives and is asked for, read off its machines, for a game that only looks on (T-180). */
export function gauge(n: Net, air: Pick<LineAir, 'wind' | 'bonus' | 'less'>): void {
  let made = 0;
  let asked = 0;
  for (const t of n.machines) { const m = objOf(t.k).machine!; if (m.turn > 0 && t.d?.on) made += m.turn * (m.kind === 'wind' ? air.wind : 1); else if (m.turn < 0 && t.d?.want) asked += Math.max(1, -m.turn - air.less); }
  n.made = made * (1 + air.bonus);
  n.asked = asked;
  n.share = asked > 0 ? Math.min(1, n.made / asked) : 0;
}
const ORES_IN = ['copper', 'iron', 'silver', 'ember', 'gilded', 'gatesteel', 'star'] as const;
const MILL: ReadonlyArray<readonly [string, number, string, number]> = [['emberwheat', 2, 'flour', 1], ['bone', 1, 'bonemeal', 3], ['cindercorn', 2, 'flour', 1]];
function ready(w: World, n: Net, t: Placed, m: MachineDef): boolean {
  switch (m.kind) {
    case 'smelter': return ORES_IN.some((o) => has(n, t.bag, `${o}-raw`) >= 2 && fits(n, t.bag, `${o}-bar`, 1)) && has(n, t.bag, 'coal') >= 1;
    case 'crusher': return ORES_IN.some((o) => has(n, t.bag, `${o}-raw`) >= 4 && fits(n, t.bag, `${o}-bar`, 3));
    case 'mill': return MILL.some(([a, k, b, z]) => has(n, t.bag, a) >= k && fits(n, t.bag, b, z));
    case 'drill': return fits(n, t.bag, 'stone', 1) && !!vein(w, t);
    case 'assembler': { const q = RECIPES.find((r) => r.out === t.d?.makes); return !!q && q.needs.every(([id, k]) => has(n, t.bag, id) >= k) && fits(n, t.bag, q.out, q.n); }
    default: return true;
  }
}
/** What lies under a borer: the ore of its stratum. Near the grass only stone, coal and clay. */
function vein(w: World, t: Placed): readonly { id: string; w: number }[] | null {
  const r = t.r + 3;
  if (!w.solid(t.c, r) && !w.solid(t.c + 1, r)) return null;
  const st = r > w.top[t.c]! + 10 ? stratumAt(r) : null;
  if (!st) return [{ id: 'stone', w: 5 }, { id: 'coal', w: 2 }, { id: 'copper-raw', w: 1 }, { id: 'clay', w: 2 }];
  return [{ id: 'stone', w: 1.5 }, ...st.ores.map((o) => ({ id: tileOf(tileId(o.tile)).drop === 'gem' ? 'crystal-dust' : tileOf(tileId(o.tile)).drop!, w: o.per }))];
}
function work(w: World, s: Realm, n: Net, t: Placed, m: MachineDef, air: LineAir): void {
  switch (m.kind) {
    case 'smelter': case 'crusher': {
      const four = m.kind === 'crusher';
      const o = ORES_IN.find((q) => has(n, t.bag, `${q}-raw`) >= (four ? 4 : 2) && fits(n, t.bag, `${q}-bar`, four ? 3 : 1));
      if (!o) return;
      pull(n, t.bag, `${o}-raw`, four ? 4 : 2);
      if (!four) pull(n, t.bag, 'coal', 1);
      push(n, t.bag, `${o}-bar`, four ? 3 : 1);
      if (!s.known.includes(`${o}-bar`)) s.known.push(`${o}-bar`);
      break;
    }
    case 'mill': { const q = MILL.find(([a, k, b, z]) => has(n, t.bag, a) >= k && fits(n, t.bag, b, z)); if (q) { pull(n, t.bag, q[0], q[1]); push(n, t.bag, q[2], q[3]); } break; }
    case 'drill': {
      const list = vein(w, t)!;
      let q = roll(s) * list.reduce((a, b) => a + b.w, 0);
      for (const v of list) { q -= v.w; if (q <= 0) { if (fits(n, t.bag, v.id, 1)) push(n, t.bag, v.id, 1); break; } }
      break;
    }
    case 'assembler': { const q = RECIPES.find((r) => r.out === t.d?.makes)!; for (const [id, k] of q.needs) pull(n, t.bag, id, k); push(n, t.bag, q.out, q.n); break; }
    case 'harvester': for (const [id, k] of air.reap(t)) push(n, t.bag, id, k); break;
    case 'sprinkler': { const o = objOf(t.k); for (let x = -o.reach!; x <= o.reach!; x++) for (let y = -2; y <= 3; y++) air.wet(t.c + x, t.r + y); break; }
    default: return;
  }
  tally(s, 'worked');
  air.changed(t);
}
/** Days a crop takes. */
export const cropDays = (id: string): number => CROPS.find((c) => c[0] === id)?.[3] ?? 3;
export const cropLabel = (id: string): string => itemOf(id).name;
