/** What a dawn brings (T-176): the land gives back, neighbours have worked, and the next day is dealt. */
import { DAY, MODES, OFFER, TIDE } from '../data/balance.ts';
import { itemOf, type Lean } from '../data/items.ts';
import { STRATA, landN, stratumAt } from '../data/lands.ts';
import { objOf } from '../data/objects.ts';
import { RECIPES } from '../data/recipes.ts';
import { CELLS, SOILS, T_AIR, T_FARM, tileId } from '../data/tiles.ts';
import { WAGE } from '../data/ledger.ts';
import { overdue, pinNote, procession } from './ledger.ts';
import { CHEER, isFeast, seasonOf } from '../data/year.ts';
import { nightFor } from '../data/nights.ts';
import { dawnHerd } from './herd.ts';
import { folkOf, roll, rollInt, tally, type Realm } from '../state.ts';
import type { Placed, World } from '../world.ts';
import { add, count, take } from './bag.ts';
import type { Memory } from './light.ts';
import { cropDays } from './lines.ts';
import { forecast, packOf, type Powers } from './trade.ts';
import { open } from './unfold.ts';
import { weatherOf } from './weather.ts';

export interface DawnNote { readonly icon: string; readonly text: string }
export const LEAN_SAYS: Readonly<Record<Lean, readonly [string, string]>> = Object.freeze({
  growth: ['Growth', 'Tomorrow the light is thick with herbs, saplings and wild crops.'],
  vein: ['Veins', 'Tomorrow the rock within the light has grown new ore.'],
  guest: ['Bread', 'Tonight and tomorrow night more of the lost find the way.'],
  wake: ['A wake', 'Tomorrow the old dead rise about the light. They carry what they were buried with.'],
  sky: ['Sky', 'Tomorrow is fair, gems wake in the rock, and a star falls soon.'],
  hush: ['Hush', 'Tomorrow the Forgetting bites half as hard, and splinters gather by the Hearth.'],
});
/** Lays something in the fire. Gives how strong the leading memory has become. */
export function offer(s: Realm, id: string, n: number): number {
  const it = itemOf(id);
  const lean = it.lean ?? 'growth';
  s.hearth.fed[lean] = (s.hearth.fed[lean] ?? 0) + it.burn * n;
  tally(s, 'burned', n);
  return offering(s).force;
}
/** What the fire has been told so far today. */
export function offering(s: Realm): { lean: Lean | null; force: number; sum: number } {
  let lean: Lean | null = null;
  let most = 0;
  for (const [k, v] of Object.entries(s.hearth.fed)) if (v! > most) { most = v!; lean = k as Lean; }
  const force = most < OFFER.least ? 0 : Math.min(OFFER.most, 1 + Math.floor((most - OFFER.least) / OFFER.step));
  return { lean: force ? lean : null, force, sum: most };
}
/** Somewhere in the light with room for it: where the same already lies, then any chest. */
export function deliver(w: World, lit: (t: Placed) => boolean, id: string, n: number): number {
  const chests = [...w.things.values()].filter((t) => t.bag && objOf(t.k).tags.includes('store') && !objOf(t.k).tags.includes('lost') && lit(t));
  chests.sort((a, b) => Number(count(b.bag!, id) > 0) - Number(count(a.bag!, id) > 0));
  for (const t of chests) { if (n <= 0) break; if (t.d?.only && t.d.only !== id) continue; n = add(t.bag!, id, n); }
  return n;
}
/** Grows every crop by a stretch of time. */
export function growCrops(w: World, s: Realm, lit: (c: number, r: number) => boolean, sec: number, garden: (t: Placed) => number, rain: boolean): Placed[] {
  const changed: Placed[] = [];
  const bees = [...w.things.values()].filter((t) => t.k === 'beehive');
  for (const t of w.things.values()) {
    if (t.k !== 'crop' && t.k !== 'sprout') continue;
    const d = (t.d ??= {});
    if (!lit(t.c, t.r)) continue;
    if (rain && w.sky(t.c, t.r)) d.wet = Math.max(Number(d.wet ?? 0), 0.4);
    const wet = Number(d.wet ?? 0) > 0;
    d.wet = Math.max(0, Number(d.wet ?? 0) - sec / DAY.long);
    const was = Number(d.g ?? 0);
    if (was >= 1) continue;
    const days = t.k === 'sprout' ? 3 : cropDays(String(d.seed));
    const by = (wet ? 1 : 0.65) * (Number(d.fed ?? 0) ? 1.25 : 1) * garden(t) * (bees.some((b) => Math.abs(b.c - t.c) < 12 && Math.abs(b.r - t.r) < 8) ? 1.12 : 1) * (s.hearth.gives === 'growth' ? 1 + s.hearth.force * 0.15 : 1);
    d.g = Math.min(1, was + (sec / DAY.long / days) * by);
    if (Math.floor(was * 4) !== Math.floor(Number(d.g) * 4)) changed.push(t);
  }
  return changed;
}
/** What a ripe crop gives, and whether it bears again. */
export function reap(w: World, s: Realm, t: Placed, twice: boolean): [string, number][] {
  const id = String(t.d?.seed ?? '');
  if (!id || Number(t.d?.g ?? 0) < 1) return [];
  const n = (id === 'sunsquash' || id === 'glowgourd' || id === 'nightrose' || id === 'rememberance' ? rollInt(s, 1, 2) : rollInt(s, 2, 4) + seasonOf(s.day).yield) * (twice ? 2 : 1);
  const again = id === 'honeyberry' || id === 'sorrowgrape' || id === 'moonbean';
  t.d!.g = again ? 0.5 : 0;
  if (!again) w.take(t);
  tally(s, 'reaped', n);
  tally(s, `reaped:${id}`, n);
  return [[id, n], ...(again ? [] : [[`seed-${id}`, roll(s) < 0.35 ? 2 : 1] as [string, number]])];
}
/** Cells the light reaches, with a floor to stand on: where things may come up overnight. */
function floorsIn(w: World, m: Memory, under: boolean): [number, number][] {
  const out: [number, number][] = [];
  for (const l of m.lit) {
    const reach = Math.ceil(l.reach);
    for (let c = Math.max(4, Math.floor(l.c - reach)); c <= Math.min(w.cols - 5, l.c + reach); c++) for (let r = Math.max(4, Math.floor(l.r - reach)); r <= Math.min(w.rows - 6, l.r + reach); r++) {
      if (w.get(c, r) !== T_AIR || CELLS[w.get(c, r + 1)] !== 1 || w.wet(c, r) || w.back(c, r) >= 32 || w.any(c, r)) continue;
      if ((r > w.top[c]! + 8) === under && m.has(c, r)) out.push([c, r]);
    }
  }
  return out;
}
export function regrow(w: World, s: Realm, m: Memory): number {
  let n = 0;
  const growth = s.hearth.gives === 'growth' ? s.hearth.force : 0;
  for (const under of [false, true]) {
    const spots = floorsIn(w, m, under);
    // As thick as the wild land, and thicker for an offering of herbs.
    let want = Math.round(spots.length * (under ? 0.02 : 0.045) * (1 + growth * 0.7));
    for (let q = 0; want > 0 && q < 400 && spots.length; q++) {
      const [c, r] = spots[Math.floor(roll(s) * spots.length)]!;
      const list = under ? (stratumAt(r) ?? STRATA[0]!).plants : [...landN(w.land[c]!).plants, ...landN(w.land[c]!).trees];
      let p = roll(s) * list.reduce((a, b) => a + b.p, 0);
      const pick = list.find((g) => (p -= g.p) <= 0) ?? list[0]!;
      const o = objOf(pick.k);
      if (o.tags.includes('cache')) continue;
      const top = r - o.h + 1;
      let ok = w.clear(c, top, o.w, o.h, 1) && (o.on !== 'soil' || SOILS.has(w.get(c, r + 1)));
      for (let x = 0; x < o.w && ok; x++) { if (!w.solid(c + x, r + 1) || w.get(c + x, r + 1) === T_FARM || !tileWild(w.get(c + x, r + 1))) ok = false; for (let y = 0; y < o.h; y++) if (w.get(c + x, r - y) !== T_AIR || w.back(c + x, r - y) >= 32) ok = false; }
      if (o.wild?.tree) for (let x = -3; x <= 3; x++) if (w.thing(c + x, r, 1)) ok = false;
      if (!ok) continue;
      w.put(o.wild?.tree ? 'sprout' : pick.k, c, o.wild?.tree ? r : top, { flip: roll(s) < 0.5, ...(o.wild?.tree ? { d: { tree: pick.k, g: 0.4 } } : {}) });
      want--;
      n++;
    }
  }
  return n;
}
const tileWild = (n: number): boolean => n > 0 && (n <= 14 || n === 20);
/** New ore in rock the light reaches, a little every dawn and much after an offering of ore. */
export function veins(w: World, s: Realm, m: Memory): number {
  const force = s.hearth.gives === 'vein' ? s.hearth.force : 0;
  const gems = s.hearth.gives === 'sky' ? s.hearth.force : 0;
  let made = 0;
  for (const l of m.lit) {
    const deep = l.r > w.top[Math.floor(l.c)]! + 14;
    let seams = Math.round((l.reach / 24) * (1 + force * 1.6 + (gems ? 1 : 0)) * (s.hearth.level >= 6 ? 2 : 1));
    for (let q = 0; seams > 0 && q < 120; q++) {
      const a = roll(s) * Math.PI * 2;
      const e = Math.sqrt(roll(s)) * l.reach;
      const c = Math.round(l.c + Math.cos(a) * e);
      const r = Math.round(l.r + Math.sin(a) * e);
      if (!w.inside(c, r) || r < w.top[c]! + 5 || !tileWild(w.get(c, r)) || !m.has(c, r)) continue;
      const st = deep || r > STRATA[0]!.top ? stratumAt(r) : null;
      const id = gems && roll(s) < 0.4 ? 'ore-gem' : st ? st.ores[Math.floor(roll(s) * st.ores.length)]!.tile : roll(s) < 0.5 ? 'ore-coal' : 'ore-copper';
      const n = tileId(id);
      let x = c;
      let y = r;
      for (let k = rollInt(s, 4, 8); k > 0; k--) { if (tileWild(w.get(x, y)) && !w.any(x, y)) { w.set(x, y, n); made++; } x += rollInt(s, -1, 1); y += rollInt(s, -1, 1); }
      seams--;
    }
  }
  return made;
}
export interface DawnWorld { readonly w: World; readonly s: Realm; readonly m: Memory; readonly power: Powers; readonly lit: (t: Placed) => boolean; readonly reveal: (c: number, r: number, reach: number) => void }
/** Turns the day over. Everything that is not a crop happens here, once. */
export function dawn(q: DawnWorld): DawnNote[] {
  const { w, s, m, power, lit } = q;
  const notes: DawnNote[] = [];
  const say = (icon: string, text: string) => notes.push({ icon, text });
  s.day++;
  s.time = 0;
  tally(s, 'days');
  // The fire.
  const o = offering(s);
  s.hearth.gives = o.lean;
  s.hearth.force = o.lean ? Math.min(OFFER.most, o.force + (power['nature:basalt'] ? 1 : 0)) : 0;
  s.hearth.fed = {};
  s.hearth.offered = o.sum;
  const grown = regrow(w, s, m);
  const ore = veins(w, s, m);
  if (o.lean) say('hearth', `${LEAN_SAYS[o.lean][0]}: the land remembers what you burned.`);
  if (grown > 5) say('honeyberry', 'Things have come up overnight.');
  if (ore > 8) say('copper-raw', 'New ore has grown in the rock.');
  const put = (id: string, n: number) => { const left = deliver(w, lit, id, n); if (!s.known.includes(id)) s.known.push(id); return n - left; };
  if (s.hearth.gives === 'hush') put('memory-splinter', Math.ceil(s.hearth.force / 2));
  if (power.splinters) { const n = Math.floor(power.splinters); if (put('memory-splinter', n)) say('memory-splinter', `${n} memory splinter${n > 1 ? 's have' : ' has'} gathered in the room of memory.`); }
  // The neighbours. Good masters of a homestead have them work faster.
  const busy = (s.hearth.level >= 5 ? 1.5 : 1) * (s.paid ? WAGE.by : 1) * (s.cheer >= s.day ? CHEER.by : 1);
  const at = (id: string) => folkOf(s, id).home;
  const best = (id: string) => at(id) && folkOf(s, id).back >= 3;
  if (at('halla')) {
    const pots = RECIPES.filter((r) => r.at === 'cookfire' && itemOf(r.out).tags.includes('meal') && !r.learn);
    const stores = [...w.things.values()].filter((t) => t.bag && lit(t) && objOf(t.k).tags.includes('store'));
    let n = Math.round((best('halla') ? 4 : 2) * busy);
    let first = '';
    for (const r of pots.sort((a, b) => itemOf(b.out).worth - itemOf(a.out).worth)) while (n > 0 && r.needs.every(([id, k]) => stores.reduce((z, t) => z + count(t.bag!, id), 0) >= k)) {
      for (const [id, k] of r.needs) { let need = k; for (const t of stores) { if (need <= 0) break; need -= take(t.bag!, id, need); } }
      put(r.out, r.n);
      first ||= itemOf(r.out).name.toLowerCase();
      n--;
    }
    say('bread', first ? `Halla has cooked: ${first}.` : 'Halla found nothing in the stores to cook, and baked what she had.');
    if (!first) put('bread', 2);
  }
  if (at('orrin')) {
    const deep = STRATA.filter((st) => s.bells.includes(st.id)).at(-1) ?? STRATA[0]!;
    const ores = deep.ores.map((v) => tileId(v.tile)).filter((n) => n >= 32 && n !== 42 && n !== 43);
    const drop = ({ 32: 'coal', 33: 'copper-raw', 34: 'iron-raw', 35: 'silver-raw', 36: 'ember-raw', 37: 'gilded-raw', 38: 'crimson-raw', 39: 'obsidian-raw', 40: 'gatesteel-raw', 41: 'star-raw', 44: 'salt', 45: 'brimstone' } as Record<number, string>)[ores[Math.floor(roll(s) * ores.length)]!] ?? 'coal';
    const n = Math.round(rollInt(s, 6, 10) * (best('orrin') ? 2 : 1) * busy);
    if (put(drop, n)) say(drop, `Orrin came up from ${deep.name} with ${n} ${itemOf(drop).name.toLowerCase()}.`);
    if (best('orrin') && roll(s) < 0.4) put('crystal-dust', 4);
  }
  if (at('ebba')) { const d = ['mending-draught', 'warding-draught', 'delvers-draught', 'sunwater-draught', 'soulward-draught', 'quickstep-draught'][rollInt(s, 0, 5)]!; if (put(d, Math.round(2 * busy))) say(d, `Ebba has brewed ${itemOf(d).name.toLowerCase()}.`); }
  if (at('isolde')) { put('linen', Math.round(3 * busy)); const st = [...w.things.values()].filter((t) => t.bag && lit(t)); if (st.reduce((z, t) => z + count(t.bag!, 'cave-silk'), 0) >= 4) { let need = 4; for (const t of st) { if (need <= 0) break; need -= take(t.bag!, 'cave-silk', need); } put('royal-velvet', 1); } say('linen', 'Isolde has been at the loom.'); }
  if (at('liv')) { put('honey', Math.round(rollInt(s, 2, 3) * busy)); say('honey', 'Liv has been to see the bees.'); const st = [...w.things.values()].filter((t) => t.bag && lit(t)); if (st.reduce((z, t) => z + count(t.bag!, 'honey'), 0) >= 8) { let need = 4; for (const t of st) { if (need <= 0) break; need -= take(t.bag!, 'honey', need); } put('mead', 6); } }
  if (at('tamsin')) {
    let n = 0;
    for (const t of [...w.things.values()]) if (t.k === 'crop' && lit(t)) { t.d!.wet = 1; if (Number(t.d!.g) >= 1) { const seed = String(t.d!.seed); const { c, r } = t; for (const [id, k] of reap(w, s, t, best('tamsin') && roll(s) < 0.25)) { put(id, id.startsWith('seed-') ? k - 1 : k); n += k; } if (!w.things.has(t.id)) w.put('crop', c, r, { d: { seed, g: 0, wet: 1 } }); } }
    say('watering-can', n ? 'Tamsin has watered the fields and brought in what was ripe.' : 'Tamsin has watered the fields.');
  }
  if (at('maren')) { const rest = w.sites.filter((z) => !z.found); if (rest.length) { const z = rest[Math.floor(roll(s) * rest.length)]!; z.found = true; q.reveal(z.c + z.w / 2, z.r + z.h / 2, 14); say('folded-map', `Maren has drawn in ${z.name}.`); } }
  if (at('wick')) { let n = 0; for (const t of w.things.values()) if (t.d?.out) { delete t.d.out; n++; } if (n) say('matchbox', 'Wick has been round and lit every lamp again.'); }
  // Bees, the strongbox, the compost.
  for (const t of w.things.values()) {
    if (t.k === 'beehive' && lit(t)) { const n = roll(s) < 0.6 ? 1 : 0; if (n) add((t.bag ??= [null]), 'honey', n); }
    if (t.k === 'compost' && t.bag) { const b = t.bag[0]; if (b && b.id !== 'bonemeal') { const n = Math.min(40, b.n); t.bag[0] = { id: 'bonemeal', n: Math.max(1, Math.floor(n / 2)) }; } }
  }
  const tills = [...w.things.values()].filter((t) => t.k === 'till' && lit(t)).length;
  if (tills) { const n = Math.min(400, Math.floor(s.glints * 0.05 * Math.min(2, tills))); if (n > 0) { s.glints += n; say('till', `The strongbox has drawn ${n} glints.`); } }
  dawnHerd(w, s, lit, put, say);
  // The new day.
  s.weather = s.hearth.gives === 'sky' ? 'clear' : weatherOf(s.seed, s.day);
  if (weatherOf(s.seed, s.day + 1) === 'storm' && [...w.things.values()].some((t) => t.k === 'windchime' && lit(t))) say('windchime', 'The wind chime will not be still. There is a storm coming tomorrow.');
  for (const t of w.things.values()) if (t.d?.forced || t.d?.strain) { delete t.d.forced; delete t.d.strain; w.bar(t); }
  for (const k of Object.keys(s.stall.hints)) { s.stall.hints[k]! -= 1; if (s.stall.hints[k]! <= 0) delete s.stall.hints[k]; }
  s.stall.best = Math.max(s.stall.best, s.stall.took);
  if (s.stall.took) say('coin-purse', `The stall took ${s.stall.took} glints for ${s.stall.sold} things last night.`);
  s.stall.sold = 0;
  s.stall.took = 0;
  s.stall.log = [];
  forecast(s);
  s.paid = false;
  if (s.fetch.length) {
    // What finds no room in the chests is kept back, and comes the next night.
    const rest: [string, number][] = [];
    let some = false;
    for (const [id, n] of s.fetch) { const got = put(id, n); if (got) some = true; if (got < n) rest.push([id, n - got]); }
    const [id, n] = s.fetch[0]!;
    if (rest.length) say(rest[0]![0], `There was no room in the chests for all of it: ${rest[0]![1]} ${itemOf(rest[0]![0]).name.toLowerCase()} will come tomorrow.`);
    if (some) say(id, `Brought in the night, as you asked: ${n} ${itemOf(id).name.toLowerCase()}${s.fetch.length > 1 ? ' and the rest of it' : ''}.`);
    s.fetch = rest;
  }
  for (const q of overdue(s)) say(q.id, `Nobody brought the ${itemOf(q.id).name.toLowerCase()}. The note is gone from the counter.`);
  if ([...w.things.values()].some((t) => t.k === 'counter' && lit(t))) { const q = pinNote(s); if (q) say(q.id, `A note at the counter: ${q.n > 1 ? `${q.n} × ` : ''}${itemOf(q.id).name.toLowerCase()}, for ${q.pay} glints.`); }
  if (s.guest && s.guest === s.day - 1) {
    const list: readonly (readonly [string, number])[] = [['memory-splinter', 2], ['heartglass', 1], ['royal-velvet', 2], ['cut-sapphire', 2], ['seed-moonbean', 5], ['star-raw', 1], ['brass-line', 16], ['honey', 8]];
    const [id, n] = list[Math.floor(roll(s) * list.length)]!;
    if (!put(id, n)) s.glints += 60;
    say(id, 'The bed is made, and nobody is in it. Something has been left on the pillow.');
    s.guest = 0;
  }
  if (isFeast(s.day) && s.hearth.level >= CHEER.level) { const f = seasonOf(s.day).feast; notes.unshift({ icon: f.gift, text: `Today is ${f.name}. They ask for ${f.asks} ${f.what}, laid by the Hearth before night.` }); }
  const face = isTide(s) ? nightFor(s.seed, s.day) : null;
  if (face) say('soul-shard', `${face.omen} ${face.name} is tonight.`);
  if (procession(s)) say('soul-shard', 'Lights on the road since midnight. The procession will stop here tonight.');
  for (const t of w.things.values()) if (t.k === 'hearth' && t.d?.dim) delete t.d.dim;
  s.told = s.told.filter((x) => !x.startsWith('came:'));
  if (at('jory')) { const c = [...w.things.values()].find((t) => t.k === 'counter'); if (c) c.d = { ...c.d, pack: JSON.stringify(packOf(s, s.bells.length)) }; }
  if (s.day > s.star.day) { const often = Math.max(1, power.sky ?? 1); s.star = { day: s.day + (s.hearth.gives === 'sky' ? 0 : Math.max(1, Math.round(rollInt(s, 3, 6) / often))), c: rollInt(s, 40, w.cols - 41) }; }
  // A small fire is not worth its notice.
  if (!open(s, 'tide')) s.tide.next = Math.max(s.tide.next, s.day + 2);
  if (s.day > s.tide.next) s.tide.next = s.day + rollInt(s, TIDE.every[0]!, TIDE.every[1]!) - (s.mode === 'grim' ? 1 : 0);
  return notes;
}
/** How many waves a Tide has: more once the land is whole, when they are called the Long Nights. */
export const tideWaves = (s: Realm): number => (s.whole ? TIDE.long.waves : TIDE.waves);
/** How many come in a wave; `weak` is what the watch and the stones take off it. */
export function tideSize(s: Realm, wave: number, weak: number): number {
  const base = Math.min(s.whole ? TIDE.long.most : TIDE.most, (TIDE.base + s.day * TIDE.perDay) * (s.whole ? TIDE.long.more : 1));
  const lesson = s.path === 1 && !s.tide.beaten && s.day < 14 ? TIDE.lesson : 1;
  return Math.max(2, Math.round(base * lesson * MODES[s.mode].tide * weak * (0.7 + Math.min(wave, 3) * 0.2)));
}
export const isTide = (s: Realm): boolean => !s.whole ? s.day === s.tide.next && s.day >= TIDE.first : s.day === s.tide.next;
