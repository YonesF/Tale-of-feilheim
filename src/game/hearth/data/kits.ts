/**
 * Whole buildings that go up by themselves (T-177). Somebody who has never built anything gets a house out of two
 * dozen wood and one click, and sees from it what a house is made of; every plank of it can be taken down and set elsewhere.
 */
import type { Blueprint } from '../state.ts';
import { still } from './still.ts';
import { tileId, WALLS } from './tiles.ts';

export interface Kit {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  /** What it says once it stands. */
  readonly says: string;
  /** Read from the top. The last row is the floor, let into the ground; `+` is a wall behind, `o` a window behind. */
  readonly plan: readonly string[];
  /** What stands in it: the upper left cell, as the plan is drawn. */
  readonly things: ReadonlyArray<readonly [string, number, number]>;
}
const FRONT: Readonly<Record<string, string>> = { r: 'thatch-roof', '#': 'timber-block', f: 'timber-block' };
const BACK: Readonly<Record<string, string>> = { '+': 'timber-wall', o: 'window-wall' };
export const KITS: readonly Kit[] = still([
  {
    id: 'cottage', name: 'Small house', note: 'A whole house in one go: walls, two doors, a light and a bed. Put it down near the fire.', says: 'It has a door and a bed. You could sleep here.',
    plan: [
      '....rrr....',
      '..rrrrrrr..',
      'rrrrrrrrrrr',
      '.#+++++++#.',
      '.++++oo+++.',
      '.++++oo+++.',
      '.+++++++++.',
      '.fffffffff.',
    ],
    things: [['timber-door', 1, 4], ['timber-door', 9, 4], ['timber-bed', 6, 5], ['timber-lantern', 3, 3]],
  },
  {
    id: 'market', name: 'Market stand', note: 'A counter, a shelf and a lamp under a roof, ready for the first customer.', says: 'Put something on the shelf. The lost come by at night.',
    plan: [
      '..rrrrrrr..',
      'rrrrrrrrrrr',
      '.+++++++++.',
      '.+++++++++.',
      '.+++++++++.',
      '.+++++++++.',
      '.fffffffff.',
    ],
    things: [['timber-pillar', 1, 3], ['timber-pillar', 9, 3], ['counter', 2, 4], ['shelf-plain', 6, 4], ['timber-lantern', 5, 2]],
  },
]);
export const kitOf = (id: string): Kit => { const k = KITS.find((q) => q.id === id); if (!k) throw new Error(`No kit ${id}`); return k; };
const wallId = (id: string): number => WALLS.find((w) => w?.id === id)!.n;
const plans = new Map<string, Blueprint>();
/** The same as a drawing, turned round if asked. */
export function planOf(id: string, flip: boolean, wide: (thing: string) => number): Blueprint {
  const key = `${id}:${flip}`;
  const was = plans.get(key);
  if (was) return was;
  const k = kitOf(id);
  const w = k.plan[0]!.length;
  const h = k.plan.length;
  const tiles: number[] = [];
  const walls: number[] = [];
  for (const row of k.plan) for (let x = 0; x < w; x++) { const q = row[flip ? w - 1 - x : x]!; tiles.push(FRONT[q] ? tileId(FRONT[q]) : 0); walls.push(BACK[q] ? wallId(BACK[q]) : 0); }
  const things = k.things.map(([t, x, y]) => ({ k: t, x: flip ? w - x - wide(t) : x, y, flip }));
  const plan: Blueprint = { name: k.name, w, h, tiles, walls, things };
  plans.set(key, plan);
  return plan;
}
