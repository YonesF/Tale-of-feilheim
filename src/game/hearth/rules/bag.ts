/** Bags, chests and everything else with slots (T-176). Pure: a bag is an array of stacks and nothing. */
import { ITEMS, itemOf, type Item } from '../data/items.ts';
import type { Slot } from '../world.ts';

export const count = (bag: readonly Slot[], id: string): number => bag.reduce((n, s) => n + (s?.id === id ? s.n : 0), 0);
/** How many of a thing still fit. */
export function room(bag: readonly Slot[], id: string): number {
  const most = itemOf(id).stack;
  return bag.reduce((n, s) => n + (s === null ? most : s.id === id ? Math.max(0, most - s.n) : 0), 0);
}
const HANDY = new Set(['tool', 'weapon', 'food', 'drink', 'draught', 'use', 'block', 'wall', 'object']);
/** Where a thing that is picked up looks for a free slot first: what the hand can use in the bar, the rest behind it. */
export const slotFor = (id: string, hot: number): number => (HANDY.has(itemOf(id).kind) ? 0 : hot);
/** Puts things in and gives back how many did not fit. Fills stacks before it opens new slots, the first of them at `from`. */
export function add(bag: Slot[], id: string, n: number, from = 0): number {
  const most = itemOf(id).stack;
  for (let pass = 0; pass < 2 && n > 0; pass++) for (let k0 = 0; k0 < bag.length && n > 0; k0++) {
    const i = (k0 + from) % bag.length;
    const s = bag[i]!;
    if (pass === 0 ? !s || s.id !== id || s.n >= most : s !== null) continue;
    const k = Math.min(n, most - (s?.n ?? 0));
    bag[i] = { id, n: (s?.n ?? 0) + k };
    n -= k;
  }
  return n;
}
/** Takes things out, from the last slot first, and says how many it got. */
export function take(bag: Slot[], id: string, n: number): number {
  let got = 0;
  for (let i = bag.length - 1; i >= 0 && got < n; i--) {
    const s = bag[i];
    if (!s || s.id !== id) continue;
    const k = Math.min(n - got, s.n);
    s.n -= k;
    got += k;
    if (s.n <= 0) bag[i] = null;
  }
  return got;
}
/** Moves a stack, or part of it, onto another slot: joins, fills or changes places. */
export function shift(from: Slot[], i: number, to: Slot[], j: number, n = Infinity): boolean {
  const a = from[i];
  if (!a || (from === to && i === j)) return false;
  const b = to[j] ?? null;
  const k = Math.min(n, a.n);
  if (b && b.id === a.id) {
    const fits = Math.min(k, itemOf(a.id).stack - b.n);
    if (fits <= 0) return false;
    b.n += fits;
    a.n -= fits;
  } else if (!b) {
    to[j] = { id: a.id, n: k };
    a.n -= k;
  } else {
    if (k < a.n) return false;
    to[j] = a;
    from[i] = b;
    return true;
  }
  if (a.n <= 0) from[i] = null;
  return true;
}
/** Sends a whole slot into another bag, wherever it fits. */
export function send(from: Slot[], i: number, to: Slot[]): number {
  const a = from[i];
  if (!a) return 0;
  const left = add(to, a.id, a.n);
  const moved = a.n - left;
  if (left > 0) a.n = left; else from[i] = null;
  return moved;
}
const ORDER: readonly Item['kind'][] = ['tool', 'weapon', 'offhand', 'ammo', 'armour', 'trinket', 'food', 'drink', 'draught', 'use', 'raw', 'part', 'seed', 'block', 'wall', 'object', 'keepsake', 'curio', 'key', 'plan'];
/** Joins stacks and lays them in order; the first `keep` slots stay as they are. */
export function tidy(bag: Slot[], keep = 0): void {
  const all = new Map<string, number>();
  for (let i = keep; i < bag.length; i++) { const s = bag[i]; if (s) all.set(s.id, (all.get(s.id) ?? 0) + s.n); bag[i] = null; }
  const ids = [...all.keys()].sort((a, b) => { const x = itemOf(a); const y = itemOf(b); return ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind) || y.tier - x.tier || x.name.localeCompare(y.name); });
  let i = keep;
  for (const id of ids) for (let n = all.get(id)!; n > 0; i++) { const k = Math.min(n, itemOf(id).stack); bag[i] = { id, n: k }; n -= k; }
}
/** Everything of the bag that the chest already has some of. */
export function stow(from: Slot[], to: Slot[], keep = 0): number {
  const has = new Set(to.flatMap((s) => (s ? [s.id] : [])));
  let n = 0;
  for (let i = keep; i < from.length; i++) if (from[i] && has.has(from[i]!.id)) n += send(from, i, to);
  return n;
}
/** A bag from a save: what it does not know is dropped, what is too much is cut. */
export function mendBag(raw: unknown, size: number): Slot[] {
  const list = Array.isArray(raw) ? raw : [];
  return Array.from({ length: Math.max(size, 0) }, (_, i) => {
    const s = list[i] as { id?: unknown; n?: unknown } | null | undefined;
    if (!s || typeof s.id !== 'string' || !ITEMS.has(s.id)) return null;
    const n = Math.floor(Number(s.n));
    return n > 0 ? { id: s.id, n: Math.min(n, itemOf(s.id).stack) } : null;
  });
}
