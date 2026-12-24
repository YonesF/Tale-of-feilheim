/** Four days a year on which nobody works (T-176): what a feast asks for, and what it leaves behind. */
import { itemOf, type Item } from '../data/items.ts';
import { objOf } from '../data/objects.ts';
import { CHEER, dayOfSeason, isFeast, seasonOf, suits, type Season } from '../data/year.ts';
import { tally, type Realm } from '../state.ts';
import type { Slot } from '../world.ts';
import { take } from './bag.ts';
import { credit } from './ledger.ts';

const lamp = (it: Item): boolean => !!it.object && objOf(it.object).cat === 'light';
export const suitsFeast = (z: Season, id: string): boolean => suits(z.id, itemOf(id), lamp);
export function forFeast(s: Realm, bags: readonly Slot[][]): { season: Season; have: number; kept: boolean } | null {
  if (!isFeast(s.day) || s.hearth.level < CHEER.level) return null;
  const season = seasonOf(s.day);
  let have = 0;
  for (const b of bags) for (const q of b) if (q && suitsFeast(season, q.id)) have += q.n;
  return { season, have, kept: s.feast === s.day };
}
/** Lays out what it asks for, the plainest first. Gives what everybody brought in return. */
export function keepFeast(s: Realm, bags: readonly Slot[][]): { season: Season; gives: [string, number][] } | null {
  const q = forFeast(s, bags);
  if (!q || q.kept || q.have < q.season.feast.asks) return null;
  const ids = [...new Set(bags.flatMap((b) => b.flatMap((x) => (x && suitsFeast(q.season, x.id) ? [x.id] : []))))].sort((a, b) => itemOf(a).worth - itemOf(b).worth);
  let need = q.season.feast.asks;
  for (const id of ids) for (const b of bags) { if (need <= 0) break; need -= take(b as Slot[], id, need); }
  s.feast = s.day;
  s.cheer = s.day + CHEER.days;
  tally(s, 'feasts');
  tally(s, `feast:${q.season.id}`);
  credit(s, 'fair', CHEER.name);
  const first = !s.known.includes(q.season.feast.gift);
  return { season: q.season, gives: first ? [[q.season.feast.gift, 1], ['memory-splinter', 2]] : [['memory-splinter', 4], ['heartglass', 1]] };
}
export const feastIn = (day: number): number => (4 - dayOfSeason(day) + 7) % 7;
