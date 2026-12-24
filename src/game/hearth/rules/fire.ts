/**
 * The fire at the middle of it all (T-177). It wants something, one gives it what one has, and its light grows with every
 * bit. When it has had all of it, and enough neighbours sit round it, it is a size larger and something new begins.
 */
import { HEARTH, HEARTH_GROWS, type HearthLevel } from '../data/balance.ts';
import { tally, type Realm } from '../state.ts';
import type { Slot } from '../world.ts';
import { count, take } from './bag.ts';

/** What it would become next; null at the end. */
export const nextFire = (s: Realm): HearthLevel | null => HEARTH[s.hearth.level] ?? null;
export interface Want { readonly id: string; readonly given: number; readonly want: number }
/** Everything it asks for on its way to the next size, and how much of it it has had. */
export const asks = (s: Realm): Want[] => (nextFire(s)?.needs ?? []).map(([id, want]) => ({ id, want, given: Math.min(want, s.hearth.given[id] ?? 0) }));
/** What it asks for at this moment. The first fire asks for one thing at a time. */
export function wants(s: Realm): Want[] { const left = asks(s).filter((q) => q.given < q.want); return s.path && s.hearth.level === 1 ? left.slice(0, 1) : left; }
/** How much of all that it has had, 0 to 1. */
export function fedShare(s: Realm): number { const all = asks(s); return all.length ? all.reduce((n, q) => n + q.given / q.want, 0) / all.length : 0; }
/** How far its light should go now. */
export function reachNow(s: Realm): number {
  const at = HEARTH[s.hearth.level - 1]!.reach;
  const next = nextFire(s);
  return Math.max(s.hearth.least, at + (next ? (next.reach - at) * HEARTH_GROWS * fedShare(s) : 0));
}
/** What of it lies in these bags: whatever it wants for this size, also what it has not asked for yet. */
export function offerable(s: Realm, bags: readonly (readonly Slot[])[]): [string, number][] {
  return asks(s).flatMap((q) => { const n = Math.min(q.want - q.given, bags.reduce((k, b) => k + count(b, q.id), 0)); return n > 0 ? [[q.id, n] as [string, number]] : []; });
}
/** Gives it all of that. Says what went in. */
export function feed(s: Realm, bags: Slot[][]): [string, number][] {
  const list = offerable(s, bags);
  for (const [id, n] of list) {
    let left = n;
    for (const b of bags) { if (left <= 0) break; left -= take(b, id, left); }
    s.hearth.given[id] = (s.hearth.given[id] ?? 0) + n;
    tally(s, 'fed', n);
  }
  return list;
}
/** Why it does not grow yet, or null when it is ready to. */
export function waits(s: Realm, folk: number): string | null {
  const next = nextFire(s);
  if (!next) return 'It cannot grow any further.';
  if (asks(s).some((q) => q.given < q.want)) return 'It is still hungry.';
  return folk < next.folk ? `It waits for ${next.folk === 1 ? 'a neighbour' : `${next.folk} neighbours`} to sit beside it. You have ${folk || 'none'}.` : null;
}
/** Grows, if it can. */
export function grow(s: Realm, folk: number): boolean {
  if (waits(s, folk)) return false;
  s.hearth.level++;
  s.hearth.given = {};
  return true;
}
