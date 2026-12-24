/**
 * What is there to be seen yet (T-177). The game shows a thing when it first has a use, and never takes it away again.
 * One table, asked by the glass, the windows, the events and the nights; worlds from before it have everything open.
 */
import { itemOf } from '../data/items.ts';
import { MAIN, type Goal } from '../data/goals.ts';
import type { Realm } from '../state.ts';

export type Part = 'bag' | 'make' | 'build' | 'map' | 'book' | 'dial' | 'season' | 'ember' | 'purse' | 'wear' | 'burn' | 'folk' | 'happen' | 'letters' | 'tide' | 'worlds';
const n = (s: Realm, k: string): number => s.tally[k] ?? 0;
const RULES: Readonly<Record<Part, (s: Realm) => boolean>> = Object.freeze({
  bag: (s) => s.hearth.level >= 2 || n(s, 'fed') > 0,
  make: (s) => s.hearth.level >= 2,
  build: (s) => s.hearth.level >= 2 && (n(s, 'made:workbench') > 0 || s.hearth.level >= 3),
  map: (s) => s.day >= 2 || s.hearth.level >= 3,
  book: (s) => s.hearth.level >= 2,
  dial: (s) => s.hearth.level >= 2,
  season: (s) => s.hearth.level >= 3 || s.day >= 4,
  ember: (s) => s.done.includes('out'),
  purse: (s) => n(s, 'sold') > 0 || (s.glints > 0 && s.hearth.level >= 3),
  wear: (s) => s.known.some((id) => itemOf(id).slot !== undefined || (itemOf(id).arms !== undefined && id !== 'timber-sword')),
  burn: (s) => s.hearth.level >= 3 || n(s, 'burned') > 0,
  folk: (s) => s.hearth.level >= 3 || Object.keys(s.folk).some((k) => s.folk[k]!.met),
  happen: (s) => s.hearth.level >= 2 && s.day >= 2,
  letters: (s) => s.hearth.level >= 3,
  tide: (s) => s.hearth.level >= 3,
  worlds: () => true,
});
/** Open by itself, or because somebody has already looked for it. */
export const open = (s: Realm, p: Part): boolean => s.path === 0 || RULES[p](s) || s.told.includes(`open:${p}`);
/** Somebody has looked for it: from now on it stays. Nothing is ever refused for being early. */
export function unlock(s: Realm, p: Part): void { if (!open(s, p)) s.told.push(`open:${p}`); }
/** The aim on the main line, in order; a later one may stand in for one that has to wait for its hour. */
export const line = (s: Realm): Goal[] => MAIN.filter((g) => !s.done.includes(`goal:${g.id}`) && !g.done(s));
/** Few enough recipes that they can all be looked at: then they stand there as large cards, without groups or a search. */
export const FEW = 26;
