/**
 * A world as bytes, and back (T-176). First a line of JSON with the state and everything that stands in the world, then
 * the ground, run-length packed. The same bytes are what an exported file holds. What a file says is checked before it is
 * believed: a broken one is refused with a reason, and nothing already saved is touched.
 */
import { HAPPENINGS } from './data/happenings.ts';
import { HEARTH, MODES, PLAYER } from './data/balance.ts';
import { GOALS } from './data/goals.ts';
import { ITEMS } from './data/items.ts';
import { OBJECTS, objOf } from './data/objects.ts';
import { SIZE } from './data/lands.ts';
import { TILES, WALLS } from './data/tiles.ts';
import { mendBag } from './rules/bag.ts';
import { GUESTS_KEPT, LATELY, OWN_TALLY, SAVE_VERSION, WORN, freshGuest, freshRealm, type Blueprint, type Guest, type Kept, type Note, type Realm, type Tame } from './state.ts';
import type { Card, Pack } from './store.ts';
import { World, type Placed, type Slot } from './world.ts';

const MAGIC = 'HEARTHWILD';
/** Runs of one byte: value, then length as 7-bit pieces. */
export function squeeze(a: Uint8Array): Uint8Array {
  const out = new Uint8Array(a.length * 2 + 16);
  let k = 0;
  for (let i = 0; i < a.length; ) {
    const v = a[i]!;
    let n = 1;
    while (i + n < a.length && a[i + n] === v) n++;
    out[k++] = v;
    for (let q = n; ; ) { if (q < 128) { out[k++] = q; break; } out[k++] = (q & 127) | 128; q >>>= 7; }
    i += n;
  }
  return out.slice(0, k);
}
export function unsqueeze(a: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let k = 0;
  for (let i = 0; i < a.length; ) {
    const v = a[i++]!;
    let n = 0;
    for (let s = 0; ; s += 7) { const b = a[i++]; if (b === undefined) throw new Error('The ground of this world is cut short.'); n += (b & 127) * 2 ** s; if (b < 128) break; }
    if (k + n > size) throw new Error('The ground of this world does not fit.');
    out.fill(v, k, k + n);
    k += n;
  }
  if (k !== size) throw new Error('Some of the ground of this world is missing.');
  return out;
}
/** Sum over the bytes, to notice a file that was damaged on the way. */
function sum(a: Uint8Array): number { let h = 0x811c9dc5; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i]!, 0x01000193) >>> 0; return h; }
const LAYERS = ['tile', 'wall', 'water', 'seen'] as const;

export function pack(w: World, s: Realm): Uint8Array {
  const parts = [...LAYERS.map((k) => squeeze(w[k])), squeeze(w.land), new Uint8Array(w.top.buffer.slice(0))];
  const things = [...w.things.values()].map((t) => [t.id, t.k, t.c, t.r, t.flip ? 1 : 0, t.bag ? t.bag.map((b) => (b ? [b.id, b.n] : 0)) : 0, t.d ?? 0]);
  const ground = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { ground.set(p, at); at += p.length; }
  const head = JSON.stringify({ magic: MAGIC, v: SAVE_VERSION, cols: w.cols, rows: w.rows, sizes: parts.map((p) => p.length), sum: sum(ground), state: s, things, sites: w.sites, landings: w.landings, spawn: w.spawn });
  const text = new TextEncoder().encode(head);
  const out = new Uint8Array(4 + text.length + ground.length);
  new DataView(out.buffer).setUint32(0, text.length, true);
  out.set(text, 4);
  out.set(ground, 4 + text.length);
  return out;
}
export function cardOf(s: Realm, bytes: number): Card {
  return { id: s.id, name: s.name, seedText: s.seedText, mode: s.mode, day: s.day, level: s.hearth.level, folk: Object.values(s.folk).filter((f) => f.home).length, played: Math.round(s.played), made: s.made, saved: s.saved, bytes, land: s.land, v: SAVE_VERSION };
}
export function toPack(w: World, s: Realm, now: number): Pack { s.saved = now; const body = pack(w, s); return { card: cardOf(s, body.length), body }; }

export const num = (v: unknown, d: number, lo = -Infinity, hi = Infinity): number => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
export const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
export const strings = (v: unknown, most = 5000): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, most) : []);

export function unpack(a: Uint8Array): { w: World; s: Realm } {
  if (a.length < 8) throw new Error('This is not a world.');
  const n = new DataView(a.buffer, a.byteOffset, a.byteLength).getUint32(0, true);
  if (n < 2 || n > a.length - 4) throw new Error('This is not a world.');
  let head: Record<string, unknown>;
  try { head = obj(JSON.parse(new TextDecoder().decode(a.subarray(4, 4 + n)))); } catch { throw new Error('This is not a world.'); }
  if (head.magic !== MAGIC) throw new Error('This is not a world of the Hearthwild.');
  if (num(head.v, 0) > SAVE_VERSION) throw new Error('This world was saved by a newer version of the game.');
  const cols = num(head.cols, 0);
  const rows = num(head.rows, 0);
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 64 || rows < 64 || cols * rows > SIZE.cols * SIZE.rows * 8) throw new Error('This world has no proper size.');
  const sizes = Array.isArray(head.sizes) ? head.sizes.map((x) => num(x, -1)) : [];
  const ground = a.subarray(4 + n);
  if (sizes.length !== 6 || sizes.reduce((x, y) => x + y, 0) !== ground.length || sum(ground) !== head.sum) throw new Error('The ground of this world is damaged.');
  const w = new World(cols, rows);
  let at = 0;
  const next = (k: number) => { const p = ground.subarray(at, at + sizes[k]!); at += sizes[k]!; return p; };
  LAYERS.forEach((k, i) => w[k].set(unsqueeze(next(i), cols * rows)));
  w.land.set(unsqueeze(next(4), cols));
  w.top.set(new Int16Array(next(5).slice().buffer));
  // A tile this version does not know (from a world that was edited) becomes air rather than an error.
  for (let i = 0; i < w.tile.length; i++) { if (!TILES[w.tile[i]!]) w.tile[i] = 0; if (!WALLS[w.wall[i]!]) w.wall[i] = 0; if (w.water[i]! > 8) w.water[i] = 8; }
  for (const raw of Array.isArray(head.things) ? head.things : []) {
    if (!Array.isArray(raw)) continue;
    const [id, k, c, r, flip, bag, d] = raw as unknown[];
    if (typeof k !== 'string' || !OBJECTS.has(k) || !Number.isInteger(id) || (id as number) < 1 || (id as number) > 65535 || w.things.has(id as number)) continue;
    const o = objOf(k);
    const cc = num(c, -1);
    const rr = num(r, -1);
    if (!w.inside(cc, rr) || !w.inside(cc + o.w - 1, rr + o.h - 1)) continue;
    const extra: Partial<Placed> = {};
    const slots = Array.isArray(bag) ? bag.map((b): Slot => (Array.isArray(b) ? { id: String(b[0]), n: Number(b[1]) } : null)) : null;
    if (slots) extra.bag = mendBag(slots, Math.max(slots.length, o.slots ?? 0));
    else if (o.slots) extra.bag = mendBag([], o.slots);
    if (d && typeof d === 'object') extra.d = mendMarks(d);
    w.put(k, cc, rr, { flip: flip === 1, ...extra }, id as number);
  }
  if (Array.isArray(head.sites)) w.sites = head.sites.filter((x) => x && typeof x === 'object' && typeof x.name === 'string' && Number.isFinite(x.c) && Number.isFinite(x.r));
  if (Array.isArray(head.landings)) w.landings = head.landings.filter((x) => x && typeof x === 'object' && typeof x.stratum === 'string' && Number.isFinite(x.c) && Number.isFinite(x.r));
  const sp = obj(head.spawn);
  w.spawn = { c: num(sp.c, Math.floor(cols / 2), 0, cols - 1), r: num(sp.r, 90, 0, rows - 1) };
  return { w, s: mendRealm(obj(head.state), w) };
}
/** What a thing says about itself: words, numbers and yes or no, and nothing else. */
export function mendMarks(v: unknown): NonNullable<Placed['d']> { const out: NonNullable<Placed['d']> = {}; for (const [q, x] of Object.entries(obj(v))) if (typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))) out[q] = x; return out; }
export function mendNote(v: unknown, day: number): Note | null { const q = obj(v); return typeof q.id === 'string' && ITEMS.has(q.id) ? { id: q.id, n: Math.floor(num(q.n, 1, 1, 99)), pay: Math.floor(num(q.pay, 1, 1, 1e7)), until: Math.floor(num(q.until, day, 0)), hand: Math.floor(num(q.hand, 0, 0)), ...(Array.isArray(q.gift) && ITEMS.has(String(q.gift[0])) ? { gift: [String(q.gift[0]), Math.floor(num(q.gift[1], 1, 1, 99))] as [string, number] } : {}) } : null; }
export function mendKept(v: unknown): Kept | null { const q = obj(v); return ['hen', 'ewe', 'cat', 'hound'].includes(q.k as string) ? { k: q.k as Tame, name: String(q.name ?? '').slice(0, 16), home: Math.floor(num(q.home, 0, 0)), fond: num(q.fond, 0, 0, 10), pet: Math.floor(num(q.pet, 0, 0)), stay: q.stay === true } : null; }
export function mendPin(v: unknown): Realm['pins'][number] | null { const p = obj(v); return Number.isFinite(p.c) && Number.isFinite(p.r) ? { c: p.c as number, r: p.r as number, t: String(p.t ?? '').slice(0, 24) } : null; }
export function mendDraft(v: unknown): Blueprint | null { const b = obj(v) as unknown as Blueprint; return Number.isInteger(b.w) && Number.isInteger(b.h) && b.w > 0 && b.h > 0 && b.w * b.h <= 4096 && Array.isArray(b.tiles) && Array.isArray(b.walls) && Array.isArray(b.things) && b.tiles.length === b.w * b.h && b.walls.length === b.w * b.h ? b : null; }
export const mendSold = (v: unknown): [string, number][] => (Array.isArray(v) ? v : []).filter((q): q is [string, number] => Array.isArray(q) && ITEMS.has(q[0]) && Number.isFinite(q[1])).slice(-60);
export const mendFetch = (v: unknown): [string, number][] => (Array.isArray(v) ? v : []).filter((q): q is [string, number] => Array.isArray(q) && ITEMS.has(q[0]) && Number.isFinite(q[1])).map(([k, n]) => [k, Math.max(1, Math.min(999, Math.floor(n)))]);
const some = <T>(v: unknown, mend: (x: unknown) => T | null, most: number): T[] => (Array.isArray(v) ? v : []).map(mend).filter((x): x is NonNullable<typeof x> => x !== null).slice(0, most) as T[];
/** Goals that came with the main line (T-177). */
const AFTERWARDS = new Set(['wood', 'sleep', 'level3', 'level6', 'level7', 'level8']);
/** Reads a state field by field into a fresh one, so that an older save gains what is new and a bent one is straightened. */
export function mendRealm(raw: Record<string, unknown>, w: World): Realm {
  const mode = typeof raw.mode === 'string' && raw.mode in MODES ? (raw.mode as Realm['mode']) : 'steady';
  const id = typeof raw.id === 'string' && /^[\w-]{4,40}$/.test(raw.id) ? raw.id : `w${Math.floor(num(raw.seed, 1)).toString(36)}x`;
  const s = freshRealm(id, typeof raw.name === 'string' ? raw.name.slice(0, 40) : 'A land', num(raw.seed, 1, 0, 4294967295) >>> 0, typeof raw.seedText === 'string' ? raw.seedText.slice(0, 40) : '', mode, num(raw.made, 0, 0), num(raw.gen, 1, 1));
  s.saved = num(raw.saved, s.made, 0);
  s.played = num(raw.played, 0, 0);
  s.day = Math.floor(num(raw.day, 1, 1));
  s.time = num(raw.time, 0, 0);
  s.roll = num(raw.roll, s.seed) >>> 0;
  mendMe(s.me, raw.me, w);
  s.glints = Math.floor(num(raw.glints, 0, 0, 1e9));
  s.known = [...new Set([...s.known, ...strings(raw.known).filter((q) => ITEMS.has(q))])];
  s.plans = strings(raw.plans).filter((q) => ITEMS.has(q));
  const h = obj(raw.hearth);
  s.hearth.level = Math.floor(num(h.level, 1, 1, HEARTH.length));
  s.hearth.thing = Math.floor(num(h.thing, 0, 0));
  s.hearth.fed = Object.fromEntries(Object.entries(obj(h.fed)).map(([k, v]) => [k, num(v, 0, 0)]));
  s.hearth.gives = typeof h.gives === 'string' ? (h.gives as Realm['hearth']['gives']) : null;
  s.hearth.force = num(h.force, 0, 0, 6);
  s.hearth.offered = num(h.offered, 0, 0);
  s.hearth.given = Object.fromEntries(Object.entries(obj(h.given)).filter(([k]) => ITEMS.has(k)).map(([k, v]) => [k, Math.floor(num(v, 0, 0, 9999))]));
  // A world from before the fire was fed bit by bit keeps the light it had, and everything it had open.
  s.path = raw.path === 1 ? 1 : 0;
  s.guide = typeof raw.guide === 'boolean' ? raw.guide : s.path === 1;
  s.hearth.least = num(h.least, s.path ? 0 : 24, 0, 200);
  s.lately = mendLately(raw.lately);
  for (const [k, v] of Object.entries(obj(raw.folk))) { const f = obj(v); s.folk[k] = { back: Math.floor(num(f.back, 0, 0, 3)), sold: Math.floor(num(f.sold, 0, 0, 3)), home: f.home === true, bed: Math.floor(num(f.bed, 0, 0)), met: f.met === true, talk: Math.floor(num(f.talk, 0, 0)) }; }
  const st = obj(raw.stall);
  s.stall = { open: st.open === true, wants: strings(st.wants, 5), glut: typeof st.glut === 'string' ? st.glut : '', sold: num(st.sold, 0, 0), took: num(st.took, 0, 0), best: num(st.best, 0, 0), log: mendSold(st.log), hints: Object.fromEntries(Object.entries(obj(st.hints)).filter(([k]) => ITEMS.has(k)).map(([k, v]) => [k, num(v, 0, 0)])), asks: Object.fromEntries(Object.entries(obj(st.asks)).filter(([k, v]) => ITEMS.has(k) && Number(v) >= 1).map(([k, v]) => [k, Math.floor(num(v, 1, 1, 1e7))])), keep: st.keep === true, name: num(st.name, Math.min(60, num(obj(raw.tally).sold, 0, 0) / 2), 0, 1e6) };
  s.notes = some(raw.notes, (q) => mendNote(q, s.day), 6);
  s.fetch = mendFetch(raw.fetch);
  s.paid = raw.paid === true;
  s.happened = Object.fromEntries(Object.entries(obj(raw.happened)).filter(([k]) => HAPPENINGS.some((h) => h.id === k)).map(([k, v]) => [k, Math.floor(num(v, 0, -99))]));
  s.feast = Math.floor(num(raw.feast, 0, 0));
  s.cheer = Math.floor(num(raw.cheer, 0, 0));
  s.guest = Math.floor(num(raw.guest, 0, 0));
  for (const [k, v] of Object.entries(obj(raw.ribbons))) if (k.length < 24 && v === true) s.ribbons[k] = true;
  s.herd = some(raw.herd, mendKept, 40);
  s.nights = strings(raw.nights, 40);
  const tide = obj(raw.tide);
  s.tide = { next: num(tide.next, s.day + 3, 0), beaten: num(tide.beaten, 0, 0) };
  const star = obj(raw.star);
  s.star = { day: num(star.day, 0, 0), c: num(star.c, 0, 0, w.cols - 1) };
  if (typeof raw.weather === 'string') s.weather = raw.weather;
  s.bells = strings(raw.bells, 12);
  s.keepers = strings(raw.keepers, 12);
  s.done = strings(raw.done);
  s.told = strings(raw.told);
  // Goals that did not exist when an older world was made and are long behind it: ticked off without a word or a present.
  if (!s.path) for (const g of GOALS) if (!s.done.includes(`goal:${g.id}`) && !['level4', 'level5'].includes(g.id) && AFTERWARDS.has(g.id) && g.done(s)) s.done.push(`goal:${g.id}`);
  s.favourites = strings(raw.favourites).filter((q) => ITEMS.has(q));
  s.wish = mendWish(raw.wish);
  s.sites = num(raw.sites, 0, 0);
  s.pins = some(raw.pins, mendPin, 60);
  s.blueprints = some(raw.blueprints, mendDraft, 24);
  for (const [k, v] of Object.entries(obj(raw.tally))) s.tally[k] = num(v, 0);
  s.land = typeof raw.land === 'string' ? raw.land.slice(0, 32) : '';
  s.whole = raw.whole === true;
  s.guests = Object.fromEntries(Object.entries(obj(raw.guests)).filter(([k]) => /^[a-z0-9]{8,40}$/.test(k)).map(([k, v]) => [k, mendGuest(v, w, s)] as const).sort((a, b) => b[1].day - a[1].day).slice(0, GUESTS_KEPT));
  return s;
}
/** One wanderer: where they stand, how they are, what they carry and wear. */
function mendMe(to: Realm['me'], raw: unknown, w: World): void {
  const me = obj(raw);
  to.x = num(me.x, w.spawn.c * 16, 0, w.cols * 16);
  to.y = num(me.y, w.spawn.r * 16, -200, w.rows * 16);
  to.hearts = Math.floor(num(me.hearts, 0, 0, PLAYER.most - PLAYER.hearts));
  to.hp = num(me.hp, PLAYER.hearts, 0.5, 40);
  to.ember = num(me.ember, 100, 0, 1000);
  to.hot = Math.floor(num(me.hot, 0, 0, PLAYER.hot - 1));
  if (Array.isArray(me.bag)) to.bag = mendBag(me.bag, PLAYER.bag);
  const worn = obj(me.worn);
  for (const k of WORN) { const v = worn[k]; to.worn[k] = typeof v === 'string' && ITEMS.has(v) ? v : null; }
  const boon = (v: unknown) => { const b = obj(v); return typeof b.id === 'string' && ITEMS.has(b.id) ? { id: b.id, left: num(b.left, 0, 0, 7200) } : null; };
  to.food = boon(me.food);
  to.drink = boon(me.drink);
  to.draughts = (Array.isArray(me.draughts) ? me.draughts : []).map(boon).filter((b) => b !== null).slice(0, 12);
  to.rest = num(me.rest, 0, 0);
  to.extra = num(me.extra, 0, 0, 10);
}
const mendLately = (v: unknown): Realm['lately'] => (Array.isArray(v) ? v : []).filter((q): q is [number, string, string] => Array.isArray(q) && Number.isFinite(q[0]) && ITEMS.has(q[1]) && typeof q[2] === 'string').slice(-LATELY);
const mendWish = (v: unknown): string[] => [...new Set(strings(v).filter((q) => ITEMS.has(q)))].slice(0, 3);
/** A friend who was here, or says how they are now (T-180). Of the fire there is one, and a friend never carries it off. */
export function mendGuest(v: unknown, w: World, s: Pick<Realm, 'day' | 'path'>): Guest {
  const q = obj(v);
  const g = freshGuest(typeof q.name === 'string' ? q.name.slice(0, 24) : '', Math.floor(num(q.day, s.day, 0)), s.path);
  if (!q.me) { g.me.x = 0; g.me.y = 0; return g; }
  mendMe(g.me, q.me, w);
  g.favourites = strings(q.favourites).filter((k) => ITEMS.has(k));
  g.wish = mendWish(q.wish);
  g.guide = q.guide === true;
  g.lately = mendLately(q.lately);
  for (const [k, n] of Object.entries(obj(q.tally))) if (OWN_TALLY.test(k)) g.tally[k] = num(n, 0);
  return g;
}
