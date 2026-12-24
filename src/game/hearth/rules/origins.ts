/**
 * Where a thing comes from, what it is good for and how often one meets it (T-176). Nothing here is written down twice:
 * it is all read off the tables the world itself is made of, so a window can never promise what the land does not hold.
 */
import { HEARTH } from '../data/balance.ts';
import { BEASTS, FOES, KEEPERS } from '../data/foes.ts';
import { MILES } from '../data/goals.ts';
import { KIN } from '../data/herd.ts';
import { CROPS, FISH, ITEMS, itemOf, type Item } from '../data/items.ts';
import { LANDS, STRATA } from '../data/lands.ts';
import { GEMS, LOOT, SURE, URN } from '../data/loot.ts';
import { NIGHTS } from '../data/nights.ts';
import { OBJECTS } from '../data/objects.ts';
import { PEOPLE } from '../data/people.ts';
import { RECIPES, type Recipe } from '../data/recipes.ts';
import { TILES } from '../data/tiles.ts';
import { SEASONS } from '../data/year.ts';
import type { Realm } from '../state.ts';

export type How = 'dug' | 'gathered' | 'grown' | 'caught' | 'left' | 'kept' | 'chest' | 'urn' | 'buried' | 'made' | 'given' | 'won';
/** One way to come by a thing. `at` names the lands and strata it holds for; none means anywhere. */
export interface Origin { readonly how: How; readonly what: string; readonly at: readonly string[]; /** Only shown to whoever has met it. */ readonly dark?: boolean }
const PLACES: ReadonlyMap<string, string> = new Map([...LANDS, ...STRATA].map((l) => [l.id, l.name]));
const NUMBER = [...LANDS, ...STRATA];
const byId = new Map<string, Origin[]>();
const tell = (id: string, o: Origin): void => { const l = byId.get(id) ?? []; const was = l.find((q) => q.how === o.how && q.what === o.what); if (was) l[l.indexOf(was)] = { ...was, at: [...new Set([...was.at, ...o.at])] }; else l.push(o); byId.set(id, l); };
const GEM_IDS = GEMS.map((q) => q.id);
/** The sea of tables, read once. */
(() => {
  const each = (id: string, o: Origin): void => { if (id === 'gem') for (const q of GEM_IDS) tell(q, o); else if (ITEMS.has(id)) tell(id, o); };
  for (const st of STRATA) for (const seam of st.ores) { const t = TILES.find((q) => q?.id === seam.tile); if (t?.drop) each(t.drop, { how: 'dug', what: t.name, at: [st.id] }); }
  for (const t of TILES) if (t?.wild && t.drop && t.drop !== 'keepsake' && !(byId.get(t.drop === 'gem' ? GEM_IDS[0]! : t.drop) ?? []).some((o) => o.how === 'dug')) each(t.drop, { how: 'dug', what: t.drop === 'stone' ? 'rock of any kind' : t.name, at: [] });
  for (const o of OBJECTS.values()) if (o.wild && o.id !== 'crop' && o.id !== 'sprout') for (const [id, , most] of o.wild.drops) if (most > 0) each(id, { how: 'gathered', what: o.name, at: NUMBER.filter((l) => ('trees' in l && l.trees.some((g) => g.k === o.id)) || l.plants.some((g) => g.k === o.id)).map((l) => l.id) });
  each('sapling', { how: 'gathered', what: 'any tree', at: [] });
  for (const [id, name] of CROPS) { each(id, { how: 'grown', what: `${name} seed`, at: [] }); each(`seed-${id}`, { how: 'grown', what: `ripe ${name.toLowerCase()}`, at: [] }); }
  for (const f of FISH) each(f[0], { how: 'caught', what: 'with a rod', at: f[3] === 'surface' ? LANDS.map((l) => l.id) : [f[3]] });
  for (const f of [...FOES, ...BEASTS]) for (const [id] of f.drops) each(id, { how: 'left', what: f.name, at: f.at.filter((n) => n >= 1 && n <= NUMBER.length).map((n) => NUMBER[n - 1]!.id) });
  for (const k of KEEPERS) for (const [id] of k.drops) each(id, { how: 'kept', what: k.name, at: [NUMBER[k.at[0]! - 1]!.id] });
  LOOT.forEach((l, i) => { for (const q of [...l.common, ...l.fine]) if (q.w > 0) each(q.id, { how: 'chest', what: 'Chests', at: i ? [STRATA[i - 1]!.id] : ['above'] }); });
  SURE.forEach((l, i) => { for (const id of l) each(id, { how: 'chest', what: 'Chests', at: i ? [STRATA[i - 1]!.id] : ['above'] }); });
  for (const q of URN) each(q.id, { how: 'urn', what: 'Old urns', at: [] });
  for (const it of ITEMS.values()) { if (it.kind === 'curio') { each(it.id, { how: 'buried', what: 'what glints in the ground', at: [] }); each(it.id, { how: 'chest', what: 'Chests', at: ['any'] }); } if (it.keepsake) each(it.id, { how: 'chest', what: 'Somewhere it was put for safety', at: [] }); }
  for (const r of RECIPES) each(r.out, { how: 'made', what: r.at, at: [] });
  each('honey', { how: 'grown', what: 'a hive with flowers near it', at: [] });
  for (const k of Object.values(KIN)) if (k.gives) each(k.gives, { how: 'grown', what: `a ${k.name} at your ${itemOf(k.house).name.toLowerCase()}`, at: [] });
  for (const p of PEOPLE) for (const [id] of p.gift) each(id, { how: 'given', what: p.id, at: [] });
  for (const z of SEASONS) each(z.feast.gift, { how: 'given', what: `the feast of ${z.feast.name}`, at: [] });
  for (const n of NIGHTS) each(n.gives, { how: 'won', what: n.name, at: [], dark: true });
  for (const [n, id] of MILES) each(id, { how: 'won', what: `${n} kinds of things held`, at: [] });
  each('star-raw', { how: 'won', what: 'whoever walks to where a star came down', at: [] });
  for (const id of ['memory-splinter', 'heartglass']) each(id, { how: 'won', what: 'a Tide that was turned back', at: [] });
  each('sunnivas-lamp', { how: 'won', what: 'the last echo', at: [], dark: true });
})();
export const originsOf = (id: string): readonly Origin[] => byId.get(id) ?? [];

const list = (l: readonly string[], most = 3, or = 'and'): string => { const show = l.slice(0, most); const rest = l.length - show.length; return rest > 0 ? `${show.join(', ')} and ${rest} more` : show.length > 1 ? `${show.slice(0, -1).join(', ')} ${or} ${show.at(-1)}` : show[0] ?? ''; };
const small = (name: string): string => name.replace(/^The /, 'the ');
/** Names of places, of which only those walked are told. */
function where(s: Realm, at: readonly string[]): string {
  if (at.includes('any')) return 'anywhere';
  if (at.length >= LANDS.length && LANDS.every((l) => at.includes(l.id))) return 'in any water above ground';
  if (!at.length) return '';
  const above = at.includes('above');
  const seen = at.filter((k) => s.told.includes(`land:${k}`)).map((k) => small(PLACES.get(k)!));
  const more = at.length - (above ? 1 : 0) > Math.min(2, seen.length);
  const names = seen.length ? `in ${list(seen.slice(0, 2))}` : '';
  if (!above && !names) return 'somewhere you have not walked';
  return `${above ? `above ground${names ? ' and ' : ''}` : ''}${names}${more ? ', and elsewhere' : ''}`;
}
const VERB: Readonly<Record<How, string>> = { dug: 'Dug from', gathered: 'Gathered from', grown: 'From', caught: 'Caught', left: 'Left by', kept: 'Kept by', chest: 'In', urn: 'In', buried: 'Under', made: 'Made at', given: 'Given', won: 'For' };
const ORDER: readonly How[] = ['dug', 'gathered', 'grown', 'caught', 'left', 'made', 'chest', 'urn', 'buried', 'kept', 'given', 'won'];
/** How to come by a thing, in a few words each, the easiest first. `station` names the workshops. */
export function wherefrom(s: Realm, id: string, station: (r: Recipe) => string, knows: (r: Recipe) => boolean, most = 4): string[] {
  const all = originsOf(id);
  const out: string[] = [];
  for (const how of ORDER) {
    const these = all.filter((o) => o.how === how);
    if (!these.length) continue;
    if (how === 'made') { const r = RECIPES.filter((q) => q.out === id); const k = r.filter(knows); out.push(k.some((q) => q.at === 'hand') ? 'Made with your own hands' : k.length ? `Made at ${list([...new Set(k.map(station))], 2, 'or')}` : 'Somebody made these once. You do not know how yet'); continue; }
    if (how === 'left') { const met = [...new Set(these.filter((o) => !o.at.length || o.at.some((k) => s.told.includes(`land:${k}`))).map((o) => o.what))]; out.push(met.length ? `Left by the ${list(met.map((m) => m.toLowerCase()), 3)}` : 'Left by something you have not met'); continue; }
    if (how === 'gathered') { const places = [...new Set(these.flatMap((o) => o.at))]; const w = where(s, places); const from = [...new Set(these.map((o) => o.what.toLowerCase()))]; out.push(`Gathered from ${from.length > 4 ? 'trees of nearly every kind' : list(from, 2)}${w ? `, ${w}` : ''}`); continue; }
    for (const o of these) {
      if (o.how === 'given') { const p = PEOPLE.find((q) => q.id === o.what); out.push(p ? (s.folk[p.id]?.home ? `Given by ${p.name}, once they remember all of it` : 'Given by somebody, once they remember all of it') : `Given at ${o.what}`); continue; }
      if (o.how === 'kept') { out.push(s.keepers.includes(KEEPERS.find((k) => k.name === o.what)!.id) || s.told.includes(`land:${o.at[0]}`) ? `Kept by ${o.what.replace(/^The /, 'the ')}` : 'Kept by something at the bottom of a stratum'); continue; }
      if (o.how === 'won') { out.push(o.dark && !s.known.includes(id) ? 'For whoever outlasts something' : `For ${o.what.replace(/^The /, 'the ')}`); continue; }
      const w = where(s, o.at);
      const what = o.how === 'dug' ? o.what.toLowerCase() : o.how === 'grown' && o.what.endsWith('seed') ? o.what.toLowerCase() : o.how === 'chest' || o.how === 'urn' ? o.what.toLowerCase() : o.what;
      out.push(`${VERB[o.how]} ${what}${w ? `, ${w}` : ''}`);
    }
  }
  return [...new Set(out)].slice(0, most);
}

// ── How often one meets it ───────────────────────────────────────────────────
export const RARITY = Object.freeze(['Plain', 'Good', 'Fine', 'Rare', 'Storied'] as const);
/** The light each of them has about it, in the world and in its socket (hearth.css says the same). */
export const RARE_LIGHT: readonly string[] = Object.freeze(['', '#8fc878', '#74b4f0', '#ffb03c', '#ee86c4']);
const GEAR = new Set<Item['kind']>(['tool', 'weapon', 'offhand', 'armour', 'ammo']);
const STEPS: Readonly<Partial<Record<Item['kind'], readonly [number, number, number]>>> = { object: [50, 150, 400], food: [10, 18, 40], drink: [10, 18, 40], draught: [10, 17, 40], seed: [4, 6, 99], trinket: [0, 90, 200], curio: [0, 26, 50], key: [0, 0, 80], plan: [0, 0, 99], wall: [4, 10, 40], block: [4, 10, 40] };
const rare = new Map<string, number>();
/** 0 plain, 1 good, 2 fine, 3 rare, 4 storied: there is one way to it, and it is not for sale. */
export function rarityOf(id: string): number {
  const was = rare.get(id);
  if (was !== undefined) return was;
  const it = itemOf(id);
  const all = originsOf(id);
  const only = all.length > 0 && all.every((o) => o.how === 'kept' || o.how === 'given' || o.how === 'won');
  let n = 0;
  if (it.keepsake || only) n = 4;
  else if (GEAR.has(it.kind)) n = it.tier >= 10 ? 3 : it.tier >= 7 ? 2 : it.tier >= 4 ? 1 : 0;
  else { const [a, b, c] = STEPS[it.kind] ?? [14, 45, 140]; n = it.worth >= c ? 3 : it.worth >= b ? 2 : it.worth >= a ? 1 : 0; }
  rare.set(id, n);
  return n;
}

// ── What it is good for ──────────────────────────────────────────────────────
const uses = new Map<string, Recipe[]>();
for (const r of RECIPES) for (const [id] of r.needs) { const l = uses.get(id) ?? []; if (!l.some((q) => q.out === r.out)) l.push(r); uses.set(id, l); }
/** Every recipe that asks for it, one for each thing it makes. */
export const usesOf = (id: string): readonly Recipe[] => uses.get(id) ?? [];
/** The next Hearth that asks for it, if there is one still to come. */
export function hearthAsks(level: number, id: string): number { for (let i = level; i < HEARTH.length; i++) if (HEARTH[i]!.needs.some(([k]) => k === id)) return i + 1; return 0; }
