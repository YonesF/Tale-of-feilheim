/**
 * What the games of a shared world agree on besides its ground (T-180): the purse, the fire, the neighbours, what is
 * known and what has been done. The host's word is the truth; everyone else acts at once and sends what they changed.
 *
 * The state is laid out as a flat list of keys, and the first letter says how two hands on the same thing are settled:
 * `+` adds up (two who spend from one purse both pay), `#` is there or is not, `=` is as the last one left it. A guest
 * keeps what it has sent until the host has answered, and lays it on top of whatever the host says meanwhile, so nothing
 * done with one's own hands ever flickers.
 *
 * Whatever belongs to one wanderer alone (state.me, what they keep in sight, their own small counts) is not in it. Pure:
 * no room, no picture (tests/hearth-net.test.ts).
 */
import { ITEMS } from '../data/items.ts';
import { HEARTH } from '../data/balance.ts';
import { WEATHER } from '../rules/weather.ts';
import { mendDraft, mendFetch, mendKept, mendNote, mendPin, mendSold, num, strings } from '../save.ts';
import { folkOf, OWN_TALLY, type Blueprint, type Realm } from '../state.ts';
import type { World } from '../world.ts';

export type Val = string | number | boolean | null;
export type Op = [key: string, value: Val];
export type Flat = Map<string, Val>;

/** Said of one wanderer's day. */
const OWN_TOLD = /^bath:/;
const LISTS = { known: 'known', plans: 'plans', done: 'done', told: 'told', bells: 'bells', keepers: 'keepers', nights: 'nights' } as const;
type List = keyof typeof LISTS;
const isList = (k: string): k is List => k in LISTS;
/** A drawing is large and never changes, so it is written out once. */
const drafts = new WeakMap<Blueprint, { name: string; text: string }>();
const draftText = (b: Blueprint): string => { let q = drafts.get(b); if (!q || q.name !== b.name) { q = { name: b.name, text: JSON.stringify(b) }; drafts.set(b, q); } return q.text; };

export function flat(s: Realm, w: World): Flat {
  const m: Flat = new Map();
  const { hearth: h, stall: st } = s;
  const sum = (k: string, n: number | undefined) => { if (n) m.set(`+${k}`, n); };
  sum('glints', s.glints); sum('sites', s.sites); sum('offered', h.offered); sum('sold', st.sold); sum('took', st.took); sum('beaten', s.tide.beaten);
  for (const k in h.fed) sum(`fed:${k}`, h.fed[k as keyof typeof h.fed]);
  for (const k in h.given) sum(`given:${k}`, h.given[k]);
  for (const k in s.tally) if (!OWN_TALLY.test(k)) sum(`tally:${k}`, s.tally[k]);
  for (const k in s.folk) { const f = s.folk[k]!; sum(`folk:${k}:back`, f.back); sum(`folk:${k}:sold`, f.sold); sum(`folk:${k}:talk`, f.talk); if (f.home || f.bed || f.met) m.set(`=folk:${k}`, `${f.home ? 1 : 0},${f.bed},${f.met ? 1 : 0}`); }
  for (const k in LISTS) for (const v of s[LISTS[k as List]]) if (k !== 'told' || !OWN_TOLD.test(v)) m.set(`#${k}:${v}`, true);
  for (const v of s.notes) m.set(`#note:${JSON.stringify(v)}`, true);
  for (const v of s.pins) m.set(`#pin:${JSON.stringify(v)}`, true);
  for (const v of s.blueprints) m.set(`#draft:${draftText(v)}`, true);
  w.sites.forEach((z, i) => { if (z.found) m.set(`#site:${i}`, true); if (z.open) m.set(`#room:${i}`, true); });
  w.landings.forEach((l, i) => { if (l.rung) m.set(`#rung:${i}`, true); });
  const last = (k: string, v: Val) => { if (v !== null && v !== '' && v !== 0 && v !== false && v !== '[]') m.set(`=${k}`, v); };
  last('level', h.level); last('thing', h.thing); last('gives', h.gives); last('force', h.force); last('least', h.least);
  last('open', st.open); last('keep', st.keep); last('glut', st.glut); last('best', st.best); last('name', st.name); last('wants', JSON.stringify(st.wants)); last('log', JSON.stringify(st.log));
  for (const k in st.hints) last(`hint:${k}`, st.hints[k]!);
  for (const k in st.asks) last(`ask:${k}`, st.asks[k]!);
  for (const k in s.happened) m.set(`=happened:${k}`, s.happened[k]!);
  for (const k in s.ribbons) last(`ribbon:${k}`, s.ribbons[k]!);
  last('fetch', JSON.stringify(s.fetch)); last('herd', JSON.stringify(s.herd)); last('weather', s.weather); last('next', s.tide.next); last('star', `${s.star.day},${s.star.c}`);
  last('paid', s.paid); last('feast', s.feast); last('cheer', s.cheer); last('guest', s.guest); last('land', s.land); last('whole', s.whole);
  return m;
}
/** Where a sum lives. */
function sumAt(s: Realm, key: string): [Record<string, number>, string] | null {
  const [a, b, c] = key.split(':') as [string, string | undefined, string | undefined];
  switch (a) {
    case 'glints': case 'sites': return [s as unknown as Record<string, number>, a];
    case 'offered': return [s.hearth as unknown as Record<string, number>, a];
    case 'sold': case 'took': return [s.stall as unknown as Record<string, number>, a];
    case 'beaten': return [s.tide as unknown as Record<string, number>, a];
    case 'fed': return b && b.length < 12 ? [s.hearth.fed as Record<string, number>, b] : null;
    case 'given': return b && ITEMS.has(b) ? [s.hearth.given, b] : null;
    // An item's name may be part of a count, so the rest of the key belongs to it.
    case 'tally': { const k = key.slice(6); return k && k.length < 60 && !OWN_TALLY.test(k) ? [s.tally, k] : null; }
    case 'folk': return b && b.length < 20 && (c === 'back' || c === 'sold' || c === 'talk') ? [folkOf(s, b) as unknown as Record<string, number>, c] : null;
    default: return null;
  }
}
const parsed = (v: Val): unknown => { try { return typeof v === 'string' ? JSON.parse(v) : null; } catch { return null; } };
/** An entry of a list, put in or taken out. */
function setOne(s: Realm, w: World, key: string, on: boolean): boolean {
  const at = key.indexOf(':');
  const k = key.slice(0, at);
  const v = key.slice(at + 1);
  if (at < 1) return false;
  if (isList(k)) {
    if (v.length > 4000 || ((k === 'known' || k === 'plans') && !ITEMS.has(v)) || (k === 'told' && OWN_TOLD.test(v))) return false;
    const list = s[LISTS[k]];
    const i = list.indexOf(v);
    if (on === i >= 0) return false;
    if (on) list.push(v); else list.splice(i, 1);
    return true;
  }
  const same = <T>(list: T[], text: (x: T) => string, mend: (x: unknown) => T | null, most: number): boolean => {
    const i = list.findIndex((x) => text(x) === v);
    if (on === i >= 0) return false;
    if (!on) { list.splice(i, 1); return true; }
    const one = mend(parsed(v));
    if (one === null || list.length >= most) return false;
    list.push(one);
    return true;
  };
  if (k === 'note') return same(s.notes, (x) => JSON.stringify(x), (x) => mendNote(x, s.day), 6);
  if (k === 'pin') return same(s.pins, (x) => JSON.stringify(x), mendPin, 60);
  if (k === 'draft') return same(s.blueprints, draftText, mendDraft, 24);
  const i = Number(v);
  if (k === 'site' || k === 'room') { const z = w.sites[i]; const f = k === 'site' ? 'found' : 'open'; if (!z || !!z[f] === on) return false; z[f] = on; return true; }
  if (k === 'rung') { const l = w.landings[i]; if (!l || l.rung === on) return false; l.rung = on; return true; }
  return false;
}
/** A value that is as the last one left it; null puts it back to nothing. */
function setLast(s: Realm, w: World, key: string, v: Val): boolean {
  const { hearth: h, stall: st } = s;
  const at = key.indexOf(':');
  const k = at < 0 ? key : key.slice(0, at);
  const id = at < 0 ? '' : key.slice(at + 1);
  const put = <O, F extends keyof O>(o: O, f: F, x: O[F]): boolean => { if (o[f] === x) return false; o[f] = x; return true; };
  const text = (x: unknown, was: unknown): boolean => JSON.stringify(x) !== JSON.stringify(was);
  switch (k) {
    case 'level': return put(h, 'level', Math.floor(num(v, 1, 1, HEARTH.length)));
    case 'thing': return put(h, 'thing', Math.floor(num(v, 0, 0, 65535)));
    case 'gives': return put(h, 'gives', (typeof v === 'string' && ['growth', 'vein', 'guest', 'wake', 'sky', 'hush'].includes(v) ? v : null) as typeof h.gives);
    case 'force': return put(h, 'force', num(v, 0, 0, 6));
    case 'least': return put(h, 'least', num(v, 0, 0, 200));
    case 'open': return put(st, 'open', v === true);
    case 'keep': return put(st, 'keep', v === true);
    case 'glut': return put(st, 'glut', typeof v === 'string' ? v.slice(0, 40) : '');
    case 'best': return put(st, 'best', num(v, 0, 0));
    case 'name': return put(st, 'name', num(v, 0, 0, 1e6));
    case 'wants': { const x = strings(parsed(v), 5); return text(x, st.wants) && ((st.wants = x), true); }
    case 'log': { const x = mendSold(parsed(v)); return text(x, st.log) && ((st.log = x), true); }
    case 'hint': case 'ask': { const o = k === 'hint' ? st.hints : st.asks; if (!ITEMS.has(id)) return false; const n = num(v, 0, 0, 1e7); if ((o[id] ?? 0) === n) return false; if (n) o[id] = n; else delete o[id]; return true; }
    case 'happened': { if (!id || id.length > 30) return false; const n = v === null ? undefined : Math.floor(num(v, 0, -99)); if (s.happened[id] === n) return false; if (n === undefined) delete s.happened[id]; else s.happened[id] = n; return true; }
    case 'ribbon': { if (!id || id.length > 23 || !!s.ribbons[id] === (v === true)) return false; s.ribbons[id] = v === true; return true; }
    case 'fetch': { const x = mendFetch(parsed(v)); return text(x, s.fetch) && ((s.fetch = x), true); }
    case 'herd': {
      const list = parsed(v);
      const x = (Array.isArray(list) ? list : []).map(mendKept).filter((q) => q !== null).slice(0, 40);
      if (!text(x, s.herd)) return false;
      // Each animal stays the one it was: its body holds on to it.
      const old = [...s.herd];
      s.herd = x.map((q) => { const i = old.findIndex((z) => z.k === q.k && z.home === q.home); return i < 0 ? q : Object.assign(old.splice(i, 1)[0]!, q); });
      return true;
    }
    case 'weather': return put(s, 'weather', typeof v === 'string' && WEATHER[v] ? v : 'clear');
    case 'next': return put(s.tide, 'next', Math.floor(num(v, 0, 0)));
    case 'star': { const [d, c] = String(v ?? '').split(',').map((q) => Math.floor(num(q, 0, 0))); if (s.star.day === (d ?? 0) && s.star.c === (c ?? 0)) return false; s.star = { day: d ?? 0, c: Math.min(w.cols - 1, c ?? 0) }; return true; }
    case 'paid': return put(s, 'paid', v === true);
    case 'feast': case 'cheer': case 'guest': return put(s, k, Math.floor(num(v, 0, 0)));
    case 'land': return put(s, 'land', typeof v === 'string' ? v.slice(0, 32) : '');
    case 'whole': return put(s, 'whole', v === true);
    case 'folk': { if (!id || id.length > 19) return false; const [a, b, c] = String(v ?? '0,0,0').split(','); const f = folkOf(s, id); const bed = Math.floor(num(b, 0, 0, 65535)); if (f.home === (a === '1') && f.bed === bed && f.met === (c === '1')) return false; f.home = a === '1'; f.bed = bed; f.met = c === '1'; return true; }
    default: return false;
  }
}
/** Writes one key as it stands now. Says whether that changed anything. */
export function put(s: Realm, w: World, key: string, v: Val): boolean {
  if (typeof key !== 'string') return false;
  if (key[0] === '#') return setOne(s, w, key.slice(1), v === true);
  if (key[0] === '=') return setLast(s, w, key.slice(1), v);
  const at = key[0] === '+' ? sumAt(s, key.slice(1)) : null;
  if (!at) return false;
  const [o, k] = at;
  const n = Math.max(0, Math.min(1e9, num(v, 0)));
  if ((o[k] ?? 0) === n) return false;
  // What has been given to the fire is gone once it has grown, not nought.
  if (!n && (o === s.hearth.given || o === s.hearth.fed)) delete o[k]; else o[k] = n;
  return true;
}
const sumOf = (s: Realm, key: string): number => { const at = sumAt(s, key.slice(1)); return at ? at[0][at[1]] ?? 0 : 0; };
/** What is different: a sum by how much, everything else as it is now, and null for what is gone. */
export function changes(was: Flat, now: Flat): Op[] {
  const out: Op[] = [];
  for (const [k, v] of now) { const old = was.get(k); if (old !== v) out.push([k, k[0] === '+' ? (v as number) - ((old as number | undefined) ?? 0) : v]); }
  for (const [k, v] of was) if (!now.has(k)) out.push([k, k[0] === '+' ? -(v as number) : null]);
  return out;
}

/** The host's side: takes what guests changed, and says how things stand. */
export class HostLedger {
  private seen: Flat;
  /** What a guest has laid a hand on: they are told how it stands even if nothing came of it. */
  private readonly touched = new Set<string>();
  constructor(s: Realm, w: World) { this.seen = flat(s, w); }
  /** Does what a guest did. Gives what that changed here. */
  take(s: Realm, w: World, ops: unknown): Op[] {
    const out: Op[] = [];
    for (const q of Array.isArray(ops) ? ops : []) {
      if (!Array.isArray(q) || typeof q[0] !== 'string') continue;
      const [key, v] = q as Op;
      this.touched.add(key);
      if (put(s, w, key, key[0] === '+' ? sumOf(s, key) + num(v, 0, -1e9, 1e9) : v)) out.push([key, v]);
    }
    return out;
  }
  /** Everything that has changed since the last time, whoever changed it. */
  tell(s: Realm, w: World): Op[] {
    const now = flat(s, w);
    const keys = new Set(changes(this.seen, now).map((q) => q[0]));
    for (const k of this.touched) keys.add(k);
    this.touched.clear();
    this.seen = now;
    return [...keys].map((k) => [k, now.get(k) ?? null]);
  }
}
/** A guest's side: what it knows the host to know, and what it has done since. */
export class GuestLedger {
  private seen: Flat;
  private pend: { n: number; ops: Map<string, Val> }[] = [];
  constructor(s: Realm, w: World) { this.seen = flat(s, w); }
  /** What was done here since the last time, to be sent as number `n`. */
  mine(s: Realm, w: World, n: number): Op[] {
    const now = flat(s, w);
    const ops = changes(this.seen, now);
    this.seen = now;
    if (ops.length) this.pend.push({ n, ops: new Map(ops) });
    return ops;
  }
  /** What the host says, who has everything up to number `ack`. Call `mine` first. Gives what changed here. */
  take(s: Realm, w: World, ack: number, facts: unknown): Op[] {
    this.pend = this.pend.filter((q) => q.n > ack);
    const out: Op[] = [];
    for (const q of Array.isArray(facts) ? facts : []) {
      if (!Array.isArray(q) || typeof q[0] !== 'string') continue;
      const [key, v] = q as Op;
      let to: Val = v;
      if (key[0] === '+') { let n = num(v, 0); for (const p of this.pend) n += (p.ops.get(key) as number | undefined) ?? 0; to = Math.max(0, n); }
      else if (this.pend.some((p) => p.ops.has(key))) continue;
      if (put(s, w, key, to)) out.push([key, to]);
    }
    if (out.length) this.seen = flat(s, w);
    return out;
  }
}
