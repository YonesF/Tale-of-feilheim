/**
 * The next thing the hands can do (T-177). An aim is taken apart until what is left can be done with one tool in one
 * place: to feed the fire copper one needs bars, for bars a furnace, for ore a better pick, for that a workbench, and for
 * that ten wood. Read off the same tables the world is made of, so it cannot point at anything that does not work.
 */
import { DAY } from '../data/balance.ts';
import type { Aim, Goal } from '../data/goals.ts';
import { KEEPERS } from '../data/foes.ts';
import { ITEMS, itemOf, KEEPSAKES } from '../data/items.ts';
import { KITS } from '../data/kits.ts';
import { OBJECTS, objOf } from '../data/objects.ts';
import { recipesFor, type Recipe } from '../data/recipes.ts';
import { TILES } from '../data/tiles.ts';
import { hour, type Realm } from '../state.ts';
import { known, STATION_NAMES } from './craft.ts';
import { isTide } from './day.ts';
import { nextFire, waits, wants } from './fire.ts';
import { line } from './unfold.ts';

/** `put`: from the hand into the world. `take`: chop, break, dig or pick. `make`: at a station, or by hand. `use`: go there and use it. */
export type Do = 'put' | 'take' | 'make' | 'use' | 'wait';
export interface Step {
  /** Changes when there is something else to do. */
  readonly key: string;
  readonly do: Do;
  /** The item it is about, and its picture. */
  readonly id: string;
  readonly text: string;
  readonly have?: number;
  readonly want?: number;
  /** Where to look for it: things by kind, then cells by number. */
  readonly things?: readonly string[];
  readonly tiles?: readonly number[];
  /** The tool the hand should hold. */
  readonly tool?: 'axe' | 'pick' | 'hand';
  /** For making: where. */
  readonly at?: string;
  /** Of several doors to a keeper, the one it is about. */
  readonly keeper?: string;
  /** Only chests of the house that hold this. */
  readonly holds?: string;
  /** Only chests with a keepsake in them. */
  readonly keeps?: boolean;
  /** What it is for, when that is another thing: "for a furnace". */
  readonly why?: string;
}
export interface Eyes {
  readonly have: (id: string) => number;
  /** Of that, what the hands reach from here, and what is close enough for the fire: a chest at the far end of the light is not. */
  readonly near: (id: string) => number;
  readonly byFire: (id: string) => number;
  /** Whether the bag has room for one. */
  readonly fits: (id: string) => boolean;
  /** Whether such a thing stands in the light; stations by their name. */
  readonly stands: (id: string) => boolean;
  readonly folk: number;
  /** Goods on the shelves. */
  readonly goods: number;
  /** Somebody stands at the stand for something that was theirs. */
  readonly waits: boolean;
  /** A keepsake in the bag, in a chest or on a shelf. */
  readonly keeps: boolean;
  /** Its owner has not been here yet tonight. */
  readonly due: boolean;
  /** What was dropped where one fell, lately, still lies there. */
  readonly left: boolean;
  /** Out of the light, and the ember nearly gone. */
  readonly cold: boolean;
  /** Of whoever is nearest to moving in: how much of theirs is given back or lies ready. */
  readonly kept: number;
  /** Who would move in, and what is there for them: no bed, a bed but nothing they are fond of, or all of it. */
  readonly guest: { readonly name: string; readonly wants: string; readonly bed: 0 | 1 | 2 } | null;
}
interface Source { readonly tool: 'axe' | 'pick' | 'hand'; readonly need: number; readonly things: string[]; readonly tiles: number[] }
const sources = new Map<string, Source>();
for (const o of OBJECTS.values()) if (o.wild && !['crop', 'sprout'].includes(o.id)) for (const [id, least, , p] of o.wild.drops) {
  if (least < 1 || p < 0.7) continue;
  const was = sources.get(id);
  // The easiest way to it counts: what needs less, and only one kind of tool.
  if (!was || o.wild.need < was.need || (o.wild.need === was.need && was.tool === 'pick' && o.wild.tool === 'axe')) sources.set(id, { tool: o.wild.tool, need: o.wild.need, things: [o.id], tiles: [] });
  else if (was.tool === o.wild.tool && was.need === o.wild.need) was.things.push(o.id);
}
for (const t of TILES) if (t?.wild && t.drop && t.drop !== 'gem' && t.need < 90) {
  const was = sources.get(t.drop);
  // A seam lies under every hill; the one kind of tree that gives the same may stand at the other end of the world.
  if (!was || (was.tool === 'axe' && t.drop !== 'wood')) sources.set(t.drop, { tool: 'pick', need: t.need, things: [], tiles: [t.n] });
  else if (was.tool === 'pick' && !was.things.length && t.need < was.need) sources.set(t.drop, { ...was, need: t.need, tiles: [t.n] });
  else if (was.tool === 'pick') was.tiles.push(t.n);
}
// Which stone lies in a pocket nobody knows until it is open: any pocket will do.
for (const t of TILES) if (t?.wild && t.drop === 'gem') for (const it of ITEMS.values()) if (it.id.startsWith('rough-')) sources.set(it.id, { tool: 'pick', need: t.need, things: [], tiles: [t.n] });
export const sourceOf = (id: string): Source | null => sources.get(id) ?? null;

const an = (name: string): string => (/s$/.test(name) && !/ss$/.test(name) ? name : `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`);
const low = (id: string): string => itemOf(id).name.toLowerCase();
const VERB: Readonly<Record<string, string>> = { wood: 'Chop wood', stone: 'Break stone', 'copper-raw': 'Dig copper', 'iron-raw': 'Dig iron', 'silver-raw': 'Dig silver', 'gilded-raw': 'Dig gold', 'ember-raw': 'Dig ember ore', 'memory-splinter': 'Find memory splinters' };
const takes = (id: string, s: Source): string => VERB[id] ?? (id.startsWith('rough-') ? `Look for ${an(id.slice(6))} in the rock` : null) ?? `${s.tool === 'axe' ? 'Chop' : s.tool === 'pick' ? 'Dig' : 'Pick'} ${low(id).replace(/ ore$/, '')}`;
const HIDDEN: Readonly<Record<string, { readonly text: string; readonly things: readonly string[] }>> = { 'memory-splinter': { text: 'Look for splinters in old chests', things: ['#cache'] } };
/** What only one keeper has. */
const CARRY = new Map(KEEPERS.flatMap((k) => k.drops.filter(([, , , p]) => p >= 1).map(([id]) => [id, k] as const)).filter(([id]) => !sources.has(id) && !HIDDEN[id]));
const kits = new Set(KITS.map((k) => k.id));
const placed = (id: string): boolean => kits.has(id) || itemOf(id).object !== undefined;
/** How well the tools one owns bite. */
export function power(e: Eyes, tool: 'axe' | 'pick'): number { let best = -1; for (const it of ITEMS.values()) { const p = it.tool?.[tool]; if (p !== undefined && p > best && e.have(it.id) > 0) best = p; } return best; }
/** Every pick and axe, the plainest first. */
const TOOLS = Object.freeze([...ITEMS.values()].filter((it) => it.tool && !it.tool.does).sort((a, b) => a.tier - b.tier));
const gated = (s: Realm, r: Recipe): boolean => !!r.learn && !known(s, r);

/** One has it, but it lies in a chest out of reach. */
const fetch = (id: string, why?: string): Step => ({ key: `fetch:${id}`, do: 'use', id, text: `Fetch ${placed(id) || itemOf(id).tool ? `the ${low(id)}` : low(id)} from the chest`, things: ['#store'], holds: id, ...(why ? { why } : {}) });
/** What lies on the ground cannot be picked up with a full bag. */
const space = (e: Eyes): Step => ({ key: 'room', do: 'use', id: 'timber-chest', ...(e.stands('store') ? { text: 'Put something in the chest', things: ['#store'] } : { text: 'Make room in your bag' }) });
/** Puts down what one has, or goes for it first. */
const down = (e: Eyes, id: string, text: string, why?: string): Step => (e.near(id) > 0 ? { key: `put:${id}`, do: 'put', id, text, ...(why ? { why } : {}) } : fetch(id, why));

/** What to do to have so many of a thing; null when one has them. `seen` keeps it out of circles. */
export function toHave(s: Realm, e: Eyes, id: string, want: number, why?: string, seen: readonly string[] = []): Step | null {
  const have = e.have(id);
  if (have >= want) return null;
  if (seen.includes(id) || seen.length > 12) return null;
  const on = [...seen, id];
  const src = sourceOf(id);
  const made = recipesFor(id).filter((r) => !gated(s, r) && !r.needs.some(([k]) => on.includes(k)));
  const count = { have, want, ...(why ? { why } : {}) };
  const dig = (): Step | null => {
    if (!src) return null;
    if (src.tool !== 'hand' && power(e, src.tool) < src.need) {
      const tool = TOOLS.find((it) => (it.tool![src.tool as 'axe'] ?? -1) >= src.need && recipesFor(it.id).some((r) => !gated(s, r)));
      return tool ? toHave(s, e, tool.id, 1, id, on) : null;
    }
    const own = src.tool === 'hand' ? [] : TOOLS.filter((it) => (it.tool![src.tool as 'axe'] ?? -1) >= src.need && e.have(it.id) > 0);
    if (own.length && !own.some((it) => e.near(it.id) > 0)) return fetch(own[0]!.id, id);
    if (!e.fits(id)) return space(e);
    return { key: `take:${id}`, do: 'take', id, text: takes(id, src), tool: src.tool, things: src.things, tiles: src.tiles, ...count };
  };
  // What lies about is picked up; what does not is made.
  if (src && (src.tool === 'hand' || src.need <= 1 || !made.length)) { const q = dig(); if (q) return q; }
  let best: Step | null = null;
  for (const r of made) {
    const times = Math.ceil((want - have) / r.n);
    const station = r.at !== 'hand' && !e.stands(r.at) ? OBJECTS.get(r.at) ?? null : null;
    let step: Step | null = station ? toSet(s, e, station.id, id, on) : null;
    for (const [k, n] of r.needs) step ??= toHave(s, e, k, n * times, id, on);
    const far = step ? undefined : r.needs.find(([k, n]) => e.near(k) < n);
    if (far) step = fetch(far[0], id);
    if (!step && (!station || e.stands(station.id))) step = !e.fits(id) ? space(e) : { key: `make:${id}`, do: 'make', id, text: `${placed(id) ? 'Build' : 'Make'} ${want - have > 1 ? low(id) : an(low(id))}`, at: r.at, ...(r.at !== 'hand' ? { things: [r.at] } : {}), ...count };
    if (step?.do === 'make' && step.id === id) return step;
    best ??= step;
  }
  if (best) return best;
  const q = dig();
  if (q) return q;
  // What nobody makes and no ground holds lies where somebody once put it by.
  const holds = CARRY.get(id);
  if (holds) return { key: `face:${id}`, do: 'use', id, text: `Face ${holds.name.replace(/^The /, 'the ')}`, things: ['keeper-seal'], keeper: holds.id, ...count };
  if (HIDDEN[id]) return { key: `hunt:${id}`, do: 'use', id, ...HIDDEN[id], ...count };
  return { key: `find:${id}`, do: 'wait', id, text: `Find ${low(id)}`, ...count };
}
/** What to do to have a thing standing in the light. */
export function toSet(s: Realm, e: Eyes, id: string, why?: string, seen: readonly string[] = []): Step | null {
  if (!kits.has(id) && e.stands(id)) return null;
  if (e.have(id) > 0) return down(e, id, `Put the ${low(id)} down`, why);
  return toHave(s, e, id, 1, why, seen);
}
/** What to do to feed the fire. */
export function toFeed(s: Realm, e: Eyes): Step | null {
  if (!nextFire(s)) return null;
  const list = wants(s);
  const give = (id: string, given: number, want: number): Step => ({ key: `feed:${id}`, do: 'use', id, text: 'Feed the fire', things: ['hearth'], have: given, want });
  // The first fire is close by and shows what a little does; later one comes when one has all of it.
  for (const q of list) { const left = q.want - q.given; const some = s.hearth.level === 1 ? Math.min(4, left) : left; if (e.have(q.id) >= some) return e.byFire(q.id) >= some ? give(q.id, q.given, q.want) : fetch(q.id, 'hearth'); }
  for (const q of list) {
    const step = toHave(s, e, q.id, q.want - q.given, 'hearth');
    // What the fire has had already counts too.
    if (step) return step.id === q.id && step.want === q.want - q.given ? { ...step, have: q.given + (step.have ?? 0), want: q.want } : step;
  }
  if (list.length) return null;
  return waits(s, e.folk) ? toAim(s, e, ['neighbour']) ?? (e.kept < 2 ? another(e) : rest(s, e)) : { key: 'grow', do: 'use', id: 'hearth', text: 'Let the fire grow', things: ['hearth'] };
}
/** A chest opens once, and what it holds falls out: there has to be room for it before one goes. */
const roomy = (e: Eyes, step: Step): Step => (e.fits(KEEPSAKES[0]![0]) ? step : space(e));
/** One keepsake more, counted towards somebody who has had one. */
function another(e: Eyes): Step { return roomy(e, { key: 'two', do: 'use', id: 'timber-chest', text: 'Find another keepsake', things: ['#cache'], keeps: true, ...(e.kept ? { have: 1, want: 2 } : {}) }); }
/** All is ready, and only the night can bring whoever it is for. */
function rest(s: Realm, e: Eyes): Step | null {
  const day = hour(s) < DAY.open;
  // In the night of a Tide nobody comes, and nobody sleeps.
  if (!day && isTide(s)) return null;
  if (!e.stands('bed')) return toSet(s, e, 'timber-bed');
  return { key: day ? 'nap' : 'sleep', do: 'use', id: 'timber-bed', text: day ? 'Rest until evening' : 'Go to bed', things: ['#bed'] };
}
/** The thing of a kind that asks for least. */
function easiest(s: Realm, tag: string): string {
  let best = 'timber-bed';
  let cost = 1e9;
  for (const it of ITEMS.values()) {
    if (!it.object || !(it.object === tag || objOf(it.object).tags.includes(tag))) continue;
    for (const r of recipesFor(it.id)) { const k = r.needs.reduce((a, [id, n]) => a + n * (1 + itemOf(id).tier * 3), 0); if (!gated(s, r) && k < cost) { cost = k; best = it.id; } }
  }
  return best;
}
export function toAim(s: Realm, e: Eyes, aim: Aim): Step | null {
  const h = hour(s);
  switch (aim[0]) {
    // In a friend's new world the fire is theirs to set down (T-180).
    case 'light': return e.have('hearth') < 1 ? { key: 'light', do: 'wait', id: 'hearth', text: 'Stay with your friend until the fire burns' } : { key: 'light', do: 'put', id: 'hearth', text: 'Light the fire' };
    case 'feed': return toFeed(s, e);
    case 'set': return toSet(s, e, aim[1]);
    case 'sleep': {
      if (h < DAY.open || h >= DAY.late) return null;
      if (e.stands('bed')) return { key: 'sleep', do: 'use', id: 'timber-bed', text: 'Go to bed', things: ['#bed'] };
      return toSet(s, e, 'timber-bed');
    }
    case 'sell': {
      if (!e.stands('counter')) return toSet(s, e, 'market');
      if (e.waits) return toAim(s, e, ['back']);
      if (!e.goods) return { key: 'shelf', do: 'use', id: 'shelf-plain', text: 'Put something on the shelf', things: ['#shelf'] };
      return h >= DAY.open && h < DAY.home && !isTide(s) ? { key: 'serve', do: 'use', id: 'counter', text: 'Wait at the counter', things: ['counter'] } : null;
    }
    case 'keepsake': return roomy(e, { key: 'keepsake', do: 'use', id: 'timber-chest', text: 'Find an old chest', things: ['#cache'], keeps: true });
    case 'back': {
      if (!e.stands('counter')) return toSet(s, e, 'market');
      // Its owner comes by night, and knows it is there; by day there is something else to do.
      if (e.waits) return { key: 'give', do: 'use', id: 'memory-splinter', text: 'Speak to the one who waits', things: ['counter'] };
      if (e.keeps) return e.due && h >= DAY.open && h < DAY.home && !isTide(s) ? { key: 'back', do: 'use', id: 'memory-splinter', text: 'Wait at the counter', things: ['counter'] } : null;
      return another(e);
    }
    case 'well': return { key: 'well', do: 'use', id: 'alarm-bell', text: 'Find the bell in the Well', things: ['well-bell'] };
    case 'neighbour': {
      const q = e.guest;
      if (!q) return toAim(s, e, ['back']);
      if (q.bed === 2) return { key: 'comes', do: 'wait', id: 'timber-bed', text: `${q.name} is on the way` };
      const id = q.bed ? easiest(s, q.wants) : 'timber-bed';
      return e.have(id) > 0 ? down(e, id, q.bed ? `Put the ${low(id)} by the free bed` : 'Put the bed in the house') : toHave(s, e, id, 1, 'timber-bed');
    }
    case 'nameless': return { key: 'nameless', do: 'use', id: 'nameless-mask', text: 'Go down to the Quiet', things: ['keeper-seal'], keeper: 'nameless' };
  }
}
export interface Now { readonly goal: Goal | null; readonly wish: string | null; readonly step: Step }
/** What to do now: for what somebody has chosen to keep in sight, or else for the main line. */
export function now(s: Realm, e: Eyes): Now | null {
  // No errand is worth freezing for: nothing else is asked until one is warm.
  if (e.cold) return { goal: null, wish: null, step: { key: 'warm', do: 'use', id: 'hearth', text: 'Go back to the fire', things: ['hearth'] } };
  for (const id of s.wish) { const step = placed(id) ? (e.have(id) > 0 ? down(e, id, `Put the ${low(id)} down`) : toHave(s, e, id, 1)) : toHave(s, e, id, 1); if (step) return { goal: null, wish: id, step }; }
  if (e.left) return { goal: null, wish: null, step: { key: 'satchel', do: 'use', id: 'coin-purse', text: 'Fetch what you dropped', things: ['satchel-lost'] } };
  for (const goal of line(s)) {
    const step = toAim(s, e, goal.aim!);
    if (step) return { goal, wish: null, step };
    // Nothing beyond the fire's next size makes sense before it has grown.
    if (goal.aim![0] === 'feed') return null;
  }
  return null;
}
export { STATION_NAMES, objOf };
