/** The night stall (T-176): what the lost are after, what they think a thing is worth, and what they do about it. */
import { DAY, HEARTH, STALL } from '../data/balance.ts';
import { ITEMS, KEEPSAKES, itemOf, type Item } from '../data/items.ts';
import { WANTS } from '../data/people.ts';
import { objOf } from '../data/objects.ts';
import { folkOf, roll, rollInt, tally, type Realm } from '../state.ts';
import type { Placed, World } from '../world.ts';
import { COLLECT, PROCESSION } from '../data/ledger.ts';
import { take } from './bag.ts';
import { collects, credit, isCollector, procession, rankOf } from './ledger.ts';

export type Powers = Readonly<Record<string, number>>;
export const wantsIt = (it: Item, want: string): boolean => {
  const w = WANTS.find((q) => q.id === want);
  return !!w && w.kinds.includes(it.kind) && (!w.tags || w.tags.some((t) => it.tags.includes(t)));
};
/** What the lost will be after tomorrow: three things, and one they have had enough of. */
export function forecast(s: Realm): void {
  const ids = WANTS.map((w) => w.id);
  const picks: string[] = [];
  while (picks.length < 3) { const q = ids[Math.floor(roll(s) * ids.length)]!; if (!picks.includes(q)) picks.push(q); }
  s.stall.wants = picks;
  const rest = ids.filter((q) => !picks.includes(q));
  s.stall.glut = rest[Math.floor(roll(s) * rest.length)]!;
}
/** What nobody cares for today. In a new world there is no such thing until a few sales are made: a first evening without one tells nobody why. */
export const dull = (s: Realm): string => (s.path === 1 && (s.tally.sold ?? 0) < STALL.learnt ? '' : s.stall.glut);
/** What a guest tonight would call a thing's right price. */
export function fairPrice(s: Realm, it: Item, power: Powers, fine = 0): number {
  let by = 1 + (power.price ?? 0) + fine + (power['nature:gilded'] ? 0.1 : 0) + (power.tongue ?? 0);
  if (s.stall.wants.some((w) => wantsIt(it, w))) by *= STALL.want;
  else if (dull(s) && wantsIt(it, dull(s))) by *= STALL.glut;
  if (it.kind === 'curio' && power.curios) by *= 1 + power.curios;
  if (folkOf(s, 'corvin').home) by *= 1.1;
  // The same thing night after night grows dull: a twentieth less for each sold lately, to a floor.
  by *= Math.max(0.6, 1 - 0.05 * Math.max(0, (s.stall.hints[it.id] ?? 0) - 3));
  return Math.max(1, Math.round(it.worth * by));
}
export type Mood = 'bargain' | 'fair' | 'dear' | 'never' | 'poor';
export function moodOf(asked: number, fair: number): Mood {
  const q = asked / fair;
  return q <= 0.82 ? 'bargain' : q <= STALL.fair ? 'fair' : q <= STALL.dear ? 'dear' : 'never';
}
/** Bound for the price one may ask. */
export const priceSpan = (it: Item): [number, number] => [Math.max(1, Math.floor(it.worth * STALL.low)), Math.max(2, Math.ceil(it.worth * STALL.high))];
/**
 * A shelf remembers what stood in each place and how many (w, m), and with it what was asked (p). Something else set down
 * there is asked for at its own price: what was last asked for such a thing, or what it is worth.
 */
export function settleShelf(s: Realm, t: Placed): void {
  t.bag?.forEach((b, i) => {
    if (!b || !ITEMS.has(b.id)) return;
    const d = (t.d ??= {});
    const was = d[`w${i}`];
    if (was !== b.id) { d[`w${i}`] = b.id; d[`m${i}`] = b.n; const ask = s.stall.asks[b.id]; if (ask) d[`p${i}`] = ask; else if (was !== undefined) delete d[`p${i}`]; } else if (b.n > Number(d[`m${i}`] ?? 0)) d[`m${i}`] = b.n;
  });
}
/** Asks another price for what stands in a place; the same thing is asked for at that price on every shelf. */
export function ask(s: Realm, w: World, id: string, price: number): void {
  s.stall.asks[id] = price;
  for (const t of w.things.values()) if (objOf(t.k).shows) t.bag?.forEach((b, i) => { if (b?.id === id) (t.d ??= {})[`p${i}`] = price; });
}
/** Sets out again what has been sold, out of the chests. How many things went on the shelves. */
export function restock(s: Realm, w: World, stores: readonly Placed[], lit: (t: Placed) => boolean): number {
  let n = 0;
  for (const t of w.things.values()) {
    if (!objOf(t.k).shows || !t.bag || !lit(t)) continue;
    settleShelf(s, t);
    for (let i = 0; i < t.bag.length; i++) {
      const id = String(t.d?.[`w${i}`] ?? '');
      if (!ITEMS.has(id) || itemOf(id).keepsake || (t.bag[i] && t.bag[i]!.id !== id)) continue;
      let want = Number(t.d?.[`m${i}`] ?? 1) - (t.bag[i]?.n ?? 0);
      for (const c of stores) { if (want <= 0) break; const got = take(c.bag!, id, want); if (!got) continue; want -= got; n += got; if (t.bag[i]) t.bag[i]!.n += got; else t.bag[i] = { id, n: got }; }
    }
  }
  return n;
}
/** Hands enough in the village for one of them to see to the shelves. */
export const HANDS = 3;
export interface Shown { readonly shelf: Placed; readonly slot: number; readonly it: Item; readonly n: number; readonly price: number; readonly fine: number }
/** Everything on the shelves with a price on it. */
export function shown(w: World): Shown[] {
  const list: Shown[] = [];
  for (const t of w.things.values()) {
    const o = objOf(t.k);
    if (!o.shows || !t.bag) continue;
    const fine = o.tags.includes('splendid') ? 0.12 : o.tags.includes('fine') ? 0.05 : o.tags.includes('plinth') ? 0.08 : 0;
    t.bag.forEach((b, i) => { if (b && ITEMS.has(b.id)) list.push({ shelf: t, slot: i, it: itemOf(b.id), n: b.n, price: Number(t.d?.[`p${i}`] ?? itemOf(b.id).worth), fine }); });
  }
  return list;
}
export interface Buyer { /** Who it is, if anybody. */ readonly who: string | null; purse: number; readonly want: string; left: number; seen: string[]; /** Pays more for what is fine, rare or from before. */ readonly keen?: boolean }
export function guestCount(s: Realm, power: Powers, lures: number): number {
  const n = STALL.guests + STALL.perLevel * (s.hearth.level - 1) + (power.guests ?? 0) + lures * 2 + (folkOf(s, 'liv').back >= 3 && folkOf(s, 'liv').home ? 2 : 0) + (s.hearth.gives === 'guest' ? s.hearth.force * 1.5 : 0) + rankOf(s).guests;
  return Math.min(30, Math.round(n * (procession(s) ? PROCESSION.guests : 1)));
}
/** Whom the night brings: those with something of theirs on the shelf or in your hands come first. */
export function newGuest(s: Realm, mine: readonly string[], here: ReadonlySet<string>): Buyer {
  const owners = [...new Set(mine.map((id) => itemOf(id).keepsake!.of))].filter((p) => !here.has(p) && !s.told.includes(`came:${p}:${s.day}`) && folkOf(s, p).back < 3 && !folkOf(s, p).home);
  const rich = HEARTH[s.hearth.level - 1]!.reach / 24;
  const purse = Math.round((34 + s.day * 3) * rich ** 2.1 * (0.5 + roll(s) * 1.6) * rankOf(s).purse);
  const want = roll(s) < 0.6 ? s.stall.wants[rollInt(s, 0, s.stall.wants.length - 1)] ?? 'warmth' : WANTS[rollInt(s, 0, WANTS.length - 1)]!.id;
  // Until somebody lives here nothing matters more than the first to come home, and it is the first through the door.
  if (owners.length && (roll(s) < 0.8 || !Object.values(s.folk).some((f) => f.home))) { const who = owners[Math.floor(roll(s) * owners.length)]!; s.told.push(`came:${who}:${s.day}`); return { who, purse, want, left: 1, seen: [] }; }
  if (isCollector(s)) return { who: null, purse: Math.round(purse * COLLECT.purse), want: 'curios', left: 2, seen: [], keen: true };
  return { who: null, purse, want, left: roll(s) < 0.3 ? 2 : 1, seen: [] };
}
export interface Choice { readonly at: Shown; readonly mood: Mood; readonly buys: boolean; readonly own: boolean }
/** Looks along the shelves and makes up its mind. */
export function choose(s: Realm, b: Buyer, goods: readonly Shown[], power: Powers): Choice | null {
  if (b.who) { const own = goods.find((g) => g.it.keepsake?.of === b.who); if (own) return { at: own, mood: 'fair', buys: false, own: true }; }
  const list = goods.filter((g) => !g.it.keepsake && !b.seen.includes(`${g.shelf.id}:${g.slot}`));
  if (!list.length) return null;
  const worthTo = (g: Shown) => fairPrice(s, g.it, power, g.fine + (b.keen && collects(g.it) ? COLLECT.pays : 0));
  const mark = (g: Shown) => {
    const fair = worthTo(g);
    return ((b.keen ? collects(g.it) : wantsIt(g.it, b.want)) ? 3 : 0) + Math.max(-2, 1.5 - (g.price / fair)) * 1.4 + (g.price > b.purse ? -3 : 0) + (g.shelf.k === 'plinth' ? 1 : 0) + roll(s) * 1.6;
  };
  const at = list.map((g) => [mark(g), g] as const).sort((x, y) => y[0] - x[0])[0]![1];
  b.seen.push(`${at.shelf.id}:${at.slot}`);
  const fair = worthTo(at);
  if (at.price > b.purse && at.price > fair * 0.7) return { at, mood: 'poor', buys: false, own: false };
  const mood = moodOf(at.price, fair);
  const q = at.price / fair;
  const buys = mood === 'bargain' || mood === 'fair' ? true : mood === 'dear' ? roll(s) < 0.9 - ((q - STALL.fair) / (STALL.dear - STALL.fair)) * 0.8 : false;
  return { at, mood, buys, own: false };
}
/** Takes one of a stack off the shelf and the glints in. Gives what was paid. */
export function sell(s: Realm, g: Shown, served: boolean, mood: Mood = 'fair', by = 1): number {
  const slot = g.shelf.bag![g.slot];
  if (!slot || slot.id !== g.it.id) return 0;
  if (--slot.n <= 0) g.shelf.bag![g.slot] = null;
  const paid = Math.round(g.price * (served ? 1 + STALL.served : 1));
  s.glints += paid;
  s.stall.sold++;
  if (mood === 'bargain' || mood === 'fair') credit(s, mood, by);
  s.stall.took += paid;
  s.stall.hints[g.it.id] = (s.stall.hints[g.it.id] ?? 0) + 1;
  s.stall.log.push([g.it.id, paid]);
  if (s.stall.log.length > 60) s.stall.log.shift();
  tally(s, 'sold');
  tally(s, 'earned', paid);
  return paid;
}
/** Giving a keepsake back, or taking the money for it. */
export function giveBack(s: Realm, id: string): { who: string; back: number } {
  const k = itemOf(id).keepsake!;
  const f = folkOf(s, k.of);
  f.met = true;
  f.back = Math.min(3, f.back + 1);
  credit(s, 'given');
  tally(s, 'given');
  return { who: k.of, back: f.back };
}
export const keepsakesOf = (who: string): string[] => KEEPSAKES.filter((k) => k[2] === who).map((k) => k[0]);
/** What Jory (and the caravan) will pay on the spot, and what a thing costs from his pack. */
export const quickPrice = (it: Item): number => Math.floor(it.worth * STALL.sellDirect);
export const packPrice = (s: Realm, it: Item): number => Math.max(2, Math.ceil(it.worth * (folkOf(s, 'jory').back >= 3 ? 1.35 : 1.7)));
/** Something for his pack each dawn: useful things, a curio, now and then a key or a plan. */
export function packOf(s: Realm, deep: number): [string, number][] {
  const tier = Math.min(12, 3 + s.hearth.level + deep);
  const good = [...ITEMS.values()].filter((it) => it.worth > 0 && it.tier <= tier && ((it.kind === 'seed') || it.kind === 'draught' || it.kind === 'curio' || (it.kind === 'raw' && !it.tags.includes('ore')) || it.kind === 'part' && !it.tags.includes('relic') || it.kind === 'ammo' || it.kind === 'plan' || (it.kind === 'trinket' && it.tier <= tier - 2) || (it.kind === 'key' && it.tier <= tier - 1)));
  const n = folkOf(s, 'jory').back >= 3 ? 14 : 8;
  const out: [string, number][] = [];
  for (let q = 0; out.length < n && q < 200; q++) {
    const it = good[Math.floor(roll(s) * good.length)]!;
    const rare = it.kind === 'plan' || it.kind === 'trinket' || it.kind === 'key';
    if ((rare && roll(s) < 0.7) || out.some(([id]) => id === it.id)) continue;
    out.push([it.id, rare || it.kind === 'curio' ? 1 : it.stack >= 999 ? rollInt(s, 4, 15) : rollInt(s, 1, 4)]);
  }
  return out;
}
export const stallHours = (h: number): boolean => h >= DAY.open && h < DAY.home;
