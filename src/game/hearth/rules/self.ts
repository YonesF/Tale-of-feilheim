/** What the wanderer can do right now (T-176): worn things, food, draughts, rooms and moods, added up in one place. */
import { MODES, PLAYER } from '../data/balance.ts';
import { itemOf, type Boon, type Item } from '../data/items.ts';
import { MATERIALS, type MaterialId } from '../data/materials.ts';
import { folkOf, type Realm } from '../state.ts';
import type { Powers } from './trade.ts';

export type Stats = { -readonly [K in keyof Required<Boon>]: number } & { full: number; most: number; suit: MaterialId | null };
const KEYS = ['hearts', 'mend', 'ember', 'drain', 'speed', 'leap', 'dig', 'might', 'guard', 'luck', 'light', 'price', 'reach', 'leech', 'crit', 'sight', 'breath', 'fall'] as const;
export function statsOf(s: Realm, power: Powers): Stats {
  const q = Object.fromEntries(KEYS.map((k) => [k, 0])) as Record<(typeof KEYS)[number], number>;
  const give = (b: Boon | undefined, by = 1) => { if (b) for (const k of KEYS) if (b[k]) q[k] += b[k]! * by; };
  const me = s.me;
  const suits: (MaterialId | null)[] = [];
  for (const [slot, id] of Object.entries(me.worn)) {
    if (!id) { if (slot === 'helm' || slot === 'cuirass' || slot === 'greaves') suits.push(null); continue; }
    const it = itemOf(id);
    if (slot === 'helm' || slot === 'cuirass' || slot === 'greaves') suits.push(it.mat ?? null);
    if (it.guard) q.guard += it.guard;
    give(it.boon);
  }
  for (const l of [me.food, me.drink, ...me.draughts]) if (l && l.left > 0) give(itemOf(l.id).boon);
  const suit = suits[0] && suits.every((m) => m === suits[0]) ? suits[0]! : null;
  // A whole suit of one material carries the material's gift.
  if (suit === 'bone') q.luck += 0.1;
  if (suit === 'copper') q.dig += 0.1;
  if (suit === 'silver') q.might += 0.08;
  if (suit === 'ember') q.drain -= 0.15;
  if (suit === 'gilded') { q.price += 0.05; q.luck += 0.1; }
  if (suit === 'crimson') q.leech += 0.02;
  if (suit === 'obsidian') q.crit += 0.1;
  if (suit === 'gatesteel') { q.speed += 0.06; q.drain -= 0.2; }
  if (suit === 'stone' || suit === 'iron' || suit === 'basalt') q.guard += 0.03;
  if (power.song) q.drain -= power.song;
  if (folkOf(s, 'corvin').home && folkOf(s, 'corvin').back >= 3) q.drain -= 0.2;
  if (folkOf(s, 'isolde').home && folkOf(s, 'isolde').back >= 3) q.guard += 0.05;
  if (power.lore) q.ember += power.lore;
  if (s.hearth.gives === 'hush') q.drain -= Math.min(0.7, 0.4 + s.hearth.force * 0.06);
  q.guard = Math.min(0.8, q.guard);
  const full = Math.min(PLAYER.most + 4, PLAYER.hearts + me.hearts + q.hearts + me.rest + me.extra);
  return { ...q, full, most: 100 * (1 + q.ember), suit } as Stats;
}
/** Damage of a plain blow with it, before luck. One heart of might is ten of a foe's. */
export const mightOf = (it: Item | null, q: Stats): number => 10 * (it?.arms?.might ?? PLAYER.bare) * (1 + q.might);
export const hurtBy = (s: Realm, hearts: number, q: Stats): number => Math.max(0.25, Math.round(hearts * MODES[s.mode].hurt * (1 - q.guard) * 4) / 4);
/** What a suit adds, in words. */
export const suitSays = (m: MaterialId): string => ({
  timber: '', stone: 'A little steadier under a blow.', bone: 'More luck.', copper: 'You dig a tenth faster.', iron: 'A little steadier under a blow.', silver: 'You strike a twelfth harder.',
  ember: 'Your ember burns a seventh slower.', gilded: 'Better prices, more luck.', crimson: 'Your blows give back life.', basalt: 'A little steadier under a blow.', obsidian: 'One blow in ten more finds the gap.', gatesteel: 'Quicker on your feet, and the ember lasts a fifth longer.',
}[m] ?? MATERIALS[m].gift);
