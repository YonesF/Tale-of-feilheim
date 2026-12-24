/** What the lost say to each other about the stall (T-176): its good name, the notes they leave, and what glints are good for. */
import { ITEMS, KEEPSAKES, itemOf, type Item } from '../data/items.ts';
import { objOf } from '../data/objects.ts';
import { COLLECT, CREDIT, EXTRAS, FETCH, HANDS, NOTES, PROCESSION, RANKS, WAGE, type Rank } from '../data/ledger.ts';
import { RECIPES } from '../data/recipes.ts';
import { roll, rollInt, tally, type Note, type Realm } from '../state.ts';
import type { Placed, Slot } from '../world.ts';
import { take } from './bag.ts';
import { have, known } from './craft.ts';

export function rankNo(s: Realm): number { let n = 0; for (let i = 0; i < RANKS.length; i++) if (s.stall.name >= RANKS[i]!.at) n = i; return n; }
export const rankOf = (s: Realm): Rank => RANKS[rankNo(s)]!;
/** Good or bad word of the stall. Gives the rank if it has just risen to it. */
export function credit(s: Realm, why: keyof typeof CREDIT, by = 1): Rank | null {
  const was = rankNo(s);
  s.stall.name = Math.max(0, Math.round((s.stall.name + CREDIT[why] * by) * 10) / 10);
  const now = rankNo(s);
  return now > was ? RANKS[now]! : null;
}
export const collects = (it: Item): boolean => it.kind === 'curio' || it.kind === 'trinket' || it.tier >= 8 || it.tags.includes('gem');
export const isCollector = (s: Realm): boolean => rankNo(s) >= COLLECT.rank && roll(s) < COLLECT.chance;
export const procession = (s: Realm): boolean => rankNo(s) >= PROCESSION.rank && s.day % PROCESSION.every === 0;

// ── Notes ────────────────────────────────────────────────────────────────────
const ASKED = new Set<Item['kind']>(['part', 'tool', 'weapon', 'offhand', 'armour', 'food', 'drink', 'draught', 'object', 'raw', 'ammo']);
/** Whether somebody could sensibly ask for it: made or grown here, held before, and nobody's memory. */
function askable(can: ReadonlySet<string>, it: Item): boolean {
  if (!ASKED.has(it.kind) || it.worth < 2 || it.keepsake || it.tags.includes('relic')) return false;
  if (it.object && ['wonder', 'wild', 'trade', 'station', 'machine'].includes(objOf(it.object).cat)) return false;
  if (it.kind === 'raw' && !it.tags.some((t) => ['crop', 'fish', 'gem', 'hide'].includes(t))) return false;
  return can.has(it.id);
}
/** Pins one more note, if the stall is spoken of enough and there is room. */
export function pinNote(s: Realm): Note | null {
  const rank = rankNo(s);
  if (s.notes.length >= RANKS[rank]!.notes) return null;
  const can = new Set([...s.known, ...RECIPES.filter((r) => known(s, r)).map((r) => r.out)]);
  const list = [...ITEMS.values()].filter((it) => askable(can, it) && !s.notes.some((q) => q.id === it.id));
  if (!list.length) return null;
  const aim = NOTES.worth * s.hearth.level ** NOTES.grow * (0.7 + roll(s) * 0.7);
  // A thing of about the right worth: a few dear ones, or a dozen plain ones, never forty.
  const most = (it: Item) => Math.min(it.stack > 1 ? it.stack : 2, NOTES.most[it.kind] ?? 2);
  const fits = list.filter((it) => it.worth <= aim * 1.3 && it.worth * most(it) >= aim * 0.35);
  const from = fits.length ? fits : list;
  const it = from[Math.floor(roll(s) * from.length)]!;
  const n = Math.max(1, Math.min(most(it), Math.round(aim / it.worth)));
  const extra = roll(s) < NOTES.extra ? EXTRAS[rank]![Math.floor(roll(s) * EXTRAS[rank]!.length)]! : null;
  const note: Note = { id: it.id, n, pay: Math.max(3, Math.round(it.worth * n * (NOTES.pays + rank * NOTES.perRank))), until: s.day + rollInt(s, NOTES.days[0]!, NOTES.days[1]!), hand: Math.floor(roll(s) * HANDS.length), ...(extra ? { gift: [extra[0], extra[1]] as [string, number] } : {}) };
  s.notes.push(note);
  return note;
}
/** Hands over what a note asks for, out of whatever is at hand. */
export function fillNote(s: Realm, i: number, bags: Slot[][]): { note: Note; rose: Rank | null } | null {
  const q = s.notes[i];
  if (!q || have(bags, q.id) < q.n) return null;
  let need = q.n;
  for (const b of bags) { if (need <= 0) break; need -= take(b, q.id, need); }
  s.notes.splice(i, 1);
  s.glints += q.pay;
  tally(s, 'notes');
  tally(s, 'earned', q.pay);
  return { note: q, rose: credit(s, 'note') };
}
/** At first light: what was not brought in time is taken down again. Gives those that went unanswered. */
export function overdue(s: Realm): Note[] {
  const late = s.notes.filter((q) => q.until < s.day);
  s.notes = s.notes.filter((q) => q.until >= s.day);
  for (let i = 0; i < late.length; i++) credit(s, 'late');
  return late;
}

// ── What glints are good for ─────────────────────────────────────────────────
export const canFetch = (s: Realm, it: Item): boolean => rankNo(s) >= FETCH.rank && s.known.includes(it.id) && (it.kind === 'raw' || it.kind === 'part') && it.worth > 0 && !it.keepsake && !it.tags.includes('relic') && it.id !== 'star-raw' && it.id !== 'star-bar' && it.id !== 'memory-splinter';
export const fetchPrice = (it: Item, n: number): number => Math.max(1, Math.ceil(it.worth * FETCH.price * n));
export const fetching = (s: Realm): number => s.fetch.reduce((n, q) => n + q[1], 0);
/** Asks for something to be here by morning. Says why not, if not. */
export function askFetch(s: Realm, id: string, n: number): string | null {
  const it = itemOf(id);
  if (!canFetch(s, it)) return 'Nobody knows where to find that.';
  if (fetching(s) + n > FETCH.most) return 'That is all anybody can carry in one night.';
  const p = fetchPrice(it, n);
  if (s.glints < p) return 'You have not enough glints.';
  s.glints -= p;
  const was = s.fetch.find((q) => q[0] === id);
  if (was) was[1] += n; else s.fetch.push([id, n]);
  tally(s, 'fetched', n);
  return null;
}
export const wageOf = (s: Realm): number => { const n = Object.values(s.folk).filter((f) => f.home).length; return n ? WAGE.base + n * (WAGE.each + (s.hearth.level - 1) * WAGE.perLevel) : 0; };
export function payWage(s: Realm): boolean { const p = wageOf(s); if (!p || s.paid || s.glints < p) return false; s.glints -= p; s.paid = true; tally(s, 'wages'); return true; }
/** The second keepsake of somebody whose first has been found: it is always the next to turn up. Two make a neighbour. */
export function secondOf(s: Realm): string | null {
  const by = new Map<string, string[]>();
  for (const q of KEEPSAKES) if (s.known.includes(q[0])) by.set(q[2], [...(by.get(q[2]) ?? []), q[0]]);
  for (const [who, had] of by) if (had.length === 1) return KEEPSAKES.find((q) => q[2] === who && q[0] !== had[0])![0];
  return null;
}
/** An old chest is about to be opened: if it holds a stranger’s keepsake, it changes places with the one that belongs with the last. */
export function together(s: Realm, things: Iterable<Placed>, t: Placed): void {
  const keep = t.d?.keep;
  const id = secondOf(s);
  if (!keep || !id || keep === id || itemOf(String(keep)).keepsake!.of === itemOf(id).keepsake!.of) return;
  for (const q of things) if (q.d?.keep === id && !q.d.open) { q.d.keep = keep; t.d!.keep = id; return; }
}
/**
 * Which keepsake the earth gives up next. Whoever already has one of theirs above ground is a little likelier to get the
 * next: two memories make a neighbour, and nobody should have to dig up eleven strangers first.
 */
export function nextKeepsake(s: Realm): string | null {
  const left = KEEPSAKES.filter((q) => !s.known.includes(q[0]));
  if (!left.length) return null;
  const had = (who: string) => KEEPSAKES.filter((q) => q[2] === who && s.known.includes(q[0])).length;
  const second = secondOf(s);
  if (second) return second;
  const list = left.map((q) => ({ id: q[0], w: had(q[2]) === 2 ? 1.6 : 1 }));
  let q = roll(s) * list.reduce((a, b) => a + b.w, 0);
  return (list.find((b) => (q -= b.w) <= 0) ?? list[0]!).id;
}
