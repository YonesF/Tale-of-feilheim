/** Making things (T-176): what one knows, what one has, and what the rooms add. */
import { HEARTH } from '../data/balance.ts';
import { itemOf } from '../data/items.ts';
import { objOf, type StationId } from '../data/objects.ts';
import { RECIPES, type Recipe } from '../data/recipes.ts';
import { folkOf, roll, tally, type Realm } from '../state.ts';
import type { Placed, Slot, World } from '../world.ts';
import { add, count, room, take } from './bag.ts';

/** Stations within arm's reach; the bare hand always counts. */
export function stationsNear(w: World, c: number, r: number, reach = 7): Set<StationId> {
  const s = new Set<StationId>(['hand']);
  for (const t of w.near(c, r, reach)) { const k = objOf(t.k).station; if (k) s.add(k); }
  if (s.has('deepforge')) { s.add('furnace'); s.add('anvil'); }
  return s;
}
/** Chests one may use from here: close by, or with a storehouse all of them in the light. */
export function storesNear(w: World, c: number, r: number, far: ((t: Placed) => boolean) | null, reach = 14): Placed[] {
  const list: Placed[] = [];
  for (const t of w.things.values()) {
    if (!t.bag) continue;
    const o = objOf(t.k);
    if (!o.tags.includes('store') || o.tags.includes('lost')) continue;
    if ((Math.abs(t.c - c) <= reach && Math.abs(t.r - r) <= reach) || far?.(t)) list.push(t);
  }
  return list;
}
export function known(s: Realm, q: Recipe): boolean {
  if (q.learn) {
    const [kind, what, step] = q.learn.split(':');
    if (kind === 'plan' && !s.plans.includes(what!)) return false;
    if (kind === 'hearth' && s.hearth.level < Number(what)) return false;
    if (kind === 'who' && folkOf(s, what!).back < Number(step)) return false;
  }
  return q.at === 'hand' || s.known.includes(q.out) || q.needs.every(([id]) => s.known.includes(id));
}
/** Which things are still missing for a recipe one half knows: shown as a hint in the book. */
export const nearlyKnown = (s: Realm, q: Recipe): boolean => !known(s, q) && q.needs.some(([id]) => s.known.includes(id));
export function howLearned(q: Recipe): string | null {
  if (!q.learn) return null;
  const [kind, what] = q.learn.split(':');
  return kind === 'plan' ? `Taught by the ${itemOf(what!).name.toLowerCase()}` : kind === 'hearth' ? `Needs a Hearth of level ${what}` : 'Somebody would have to show you';
}
export const learn = (s: Realm, id: string): boolean => (s.known.includes(id) ? false : (s.known.push(id), true));
export function have(bags: readonly (readonly Slot[])[], id: string): number { return bags.reduce((n, b) => n + count(b, id), 0); }
/** How many times it could be made with what is at hand. */
export function times(bags: readonly (readonly Slot[])[], q: Recipe): number { return Math.min(999, ...q.needs.map(([id, n]) => Math.floor(have(bags, id) / n))); }
const TIMBER = new Set(['block', 'wall']);
/** Makes a thing once. The bag pays before the chests do. Says how many came out, or why nothing did. */
export function make(s: Realm, q: Recipe, bags: Slot[][], near: ReadonlySet<StationId>, power: Readonly<Record<string, number>>): { n: number; free: boolean } | string {
  if (!near.has(q.at)) return `You need ${STATION_NAMES[q.at]} for that.`;
  if (!known(s, q)) return 'You do not know how yet.';
  if (times(bags, q) < 1) return 'Something is missing.';
  const it = itemOf(q.out);
  let n = q.n;
  if (TIMBER.has(it.kind) && power.carpentry) n = Math.round(n * (1 + power.carpentry));
  if (q.at === 'loom' && power.cloth) n += Math.floor(n * power.cloth + roll(s));
  if (it.kind === 'draught' && power.draughts && roll(s) < power.draughts) n *= 2;
  if (it.tags.includes('cut') && power.gems && roll(s) < power.gems) n *= 2;
  if (room(bags[0]!, q.out) < n) return 'Your bag is full.';
  let free = false;
  for (const [id, want] of q.needs) {
    let need = want;
    if (id.endsWith('-bar') && power.forge) for (let k = 0; k < want; k++) if (roll(s) < power.forge) { need--; free = true; }
    for (const b of bags) { if (need <= 0) break; need -= take(b, id, need); }
  }
  add(bags[0]!, q.out, n);
  learn(s, q.out);
  tally(s, 'made', n);
  tally(s, `made:${q.out}`, n);
  return { n, free };
}
export const STATION_NAMES: Readonly<Record<StationId, string>> = Object.freeze({
  hand: 'your hands', workbench: 'a workbench', furnace: 'a furnace', anvil: 'an anvil', cookfire: 'a cookfire', alembic: 'an alembic', loom: 'a loom', jeweller: 'a lapidary wheel', tinker: 'a tinker’s bench', kiln: 'a kiln', scriptorium: 'a scrivener’s desk', deepforge: 'a deep forge',
});
export const allRecipes = RECIPES;
/** Can the Hearth be raised, and if not, why. */
export function raise(s: Realm, bags: Slot[][], folk: number, pay: boolean): string | null {
  const next = HEARTH[s.hearth.level];
  if (!next) return 'It cannot grow any further.';
  if (folk < next.folk) return `It waits for ${next.folk} neighbour${next.folk === 1 ? '' : 's'}; you have ${folk}.`;
  const lack = next.needs.find(([id, n]) => have(bags, id) < n);
  if (lack) return `It needs ${lack[1]} ${itemOf(lack[0]).name.toLowerCase()}.`;
  if (pay) {
    for (const [id, n] of next.needs) { let need = n; for (const b of bags) { if (need <= 0) break; need -= take(b, id, need); } }
    s.hearth.level++;
  }
  return null;
}
