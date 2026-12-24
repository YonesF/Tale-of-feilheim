/** What an item says about itself in the windows (T-176). */
import { ARMS, MODES } from '../data/balance.ts';
import { itemOf, type Boon, type Item, type Kind } from '../data/items.ts';
import { objOf } from '../data/objects.ts';
import { personOf } from '../data/people.ts';
import type { Recipe } from '../data/recipes.ts';
import { known, STATION_NAMES } from '../rules/craft.ts';
import { hearthAsks, RARITY, rarityOf, usesOf, wherefrom } from '../rules/origins.ts';
import { TAG_NAMES } from '../rules/rooms.ts';
import { GIFT_SAYS } from '../hands.ts';
import { LEAN_SAYS } from '../rules/day.ts';
import { cropDays } from '../rules/lines.ts';
import { mightOf } from '../rules/self.ts';
import { esc } from '../../systems/widgets.ts';
import type { HearthGame } from '../game.ts';
import { icon, mini } from './icon.ts';

export const KIND_NAMES: Readonly<Record<Kind, string>> = { raw: 'Gathered', part: 'Material', tool: 'Tool', weapon: 'Arm', armour: 'Armour', trinket: 'Trinket', offhand: 'Off hand', ammo: 'Ammunition', food: 'Food', drink: 'Drink', draught: 'Draught', seed: 'Seed', block: 'Building block', wall: 'Back wall', object: 'Furnishing', keepsake: 'Keepsake', curio: 'Curio', key: 'Key', plan: 'Plan', use: 'For the road' } as Record<Kind, string>;
const pct = (n: number): string => `${n > 0 ? '+' : '−'}${Math.abs(Math.round(n * 100))}%`;
const plain = (n: number): string => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
const BOONS: Readonly<Record<keyof Boon, (n: number) => string>> = {
  hearts: (n) => `${plain(n)} heart${Math.abs(n) === 1 ? '' : 's'}`, mend: (n) => `Mends ${n} hearts a minute`, ember: (n) => `${pct(n)} ember carried`, drain: (n) => (n < 0 ? `Ember burns ${Math.round(-n * 100)}% slower` : `Ember burns ${Math.round(n * 100)}% faster`),
  speed: (n) => `${pct(n)} speed`, leap: (n) => `${pct(n)} jump`, dig: (n) => `${pct(n)} digging`, might: (n) => `${pct(n)} might`, guard: (n) => `Turns ${Math.round(n * 100)}% of a blow`, luck: (n) => `${pct(n)} luck`, light: (n) => `${plain(n)} light`, price: (n) => `${pct(n)} prices`,
  reach: (n) => `${plain(n)} reach`, leech: (n) => `${Math.round(n * 100)}% of blows come back as life`, crit: (n) => `${pct(n)} chance of a great blow`, sight: (n) => `Shows ore within ${n} paces`, breath: (n) => `${pct(n)} breath`, fall: (n) => `${pct(n)} safer falls`,
};
export const boonLines = (b: Boon | undefined): string[] => (b ? Object.entries(b).filter(([, n]) => n).map(([k, n]) => BOONS[k as keyof Boon](n as number)) : []);
/** What changes if this is put on in place of what is worn: only what differs, better or worse. */
const SHORT: Readonly<Record<keyof Boon, readonly [name: string, share: boolean]>> = { hearts: ['hearts', false], mend: ['hearts a minute', false], ember: ['ember', true], drain: ['ember burned', true], speed: ['speed', true], leap: ['jump', true], dig: ['digging', true], might: ['might', true], guard: ['guard', true], luck: ['luck', true], light: ['light', false], price: ['prices', true], reach: ['reach', false], leech: ['life from blows', true], crit: ['great blows', true], sight: ['ore sight', false], breath: ['breath', true], fall: ['softer falls', true] };
export function against(g: HearthGame, it: Item): string {
  const slot = it.arms ? 'weapon' : it.slot && it.slot !== 'trinket' ? it.slot : null;
  if (!slot) return '';
  const id = g.s.me.worn[slot];
  if (!id) return '';
  if (id === it.id) return '<p class="hw-against"><span>You are wearing this.</span></p>';
  const was = itemOf(id);
  const rows: string[] = [];
  const put = (n: number, name: string, share: boolean, good = n > 0) => { const v = share ? Math.round(n * 100) : Math.round(n * 10) / 10; if (v) rows.push(`<b class="${good ? 'is-up' : 'is-down'}">${v > 0 ? '+' : '−'}${Math.abs(v)}${share ? '%' : ''} ${name}</b>`); };
  const hits = (q: Item) => (q.arms ? (mightOf(q, g.q) * ARMS[q.arms.kind]!.might) / ARMS[q.arms.kind]!.time : 0);
  if (it.arms || was.arms) put(Math.round(hits(it) - hits(was)), 'damage a second', false);
  put((it.guard ?? 0) + (it.boon?.guard ?? 0) - (was.guard ?? 0) - (was.boon?.guard ?? 0), 'guard', true);
  for (const k of Object.keys(SHORT) as (keyof Boon)[]) if (k !== 'guard') { const n = (it.boon?.[k] ?? 0) - (was.boon?.[k] ?? 0); put(n, SHORT[k][0], SHORT[k][1], k === 'drain' ? n < 0 : n > 0); }
  return `<p class="hw-against"><span>Against ${esc(was.name.toLowerCase())}:</span>${rows.join('') || '<span>much the same.</span>'}</p>`;
}
/** What it goes into, as pictures one can follow, and what else asks for it. */
export function into(g: HearthGame, id: string, most = 12): string {
  // At the very beginning a thing is only what it is.
  if (g.s.path && g.s.hearth.level < 3) return '';
  const all = usesOf(id);
  const next = hearthAsks(g.s.hearth.level, id);
  const asks = next ? `<p class="hw-tipline">The Hearth will ask for it at level ${next}.</p>` : '';
  if (!all.length) return asks;
  const mine = all.filter((r) => known(g.s, r));
  if (!mine.length) return asks;
  const rest = mine.length - most;
  return `<div class="hw-into"><h3 class="g-h">Goes into</h3><div class="hw-intos">${mine.slice(0, most).map((r) => `<button type="button" class="hw-use" data-into="${r.out}" data-k="into-${r.out}" title="${esc(itemOf(r.out).name)}" aria-label="${esc(itemOf(r.out).name)}: how it is made">${mini(r.out)}</button>`).join('')}${rest > 0 ? `<span>and ${rest} more</span>` : ''}</div>${asks}</div>`;
}
/** Where it comes from. What one could not go and do yet is only said when there is nothing better. */
const from = (g: HearthGame, id: string): string => { const all = wherefrom(g.s, id, (r: Recipe) => STATION_NAMES[r.at], (r) => known(g.s, r) || g.hungry.some((q) => q.id === r.out)); const sure = all.filter((t) => !t.includes('you have not')); const l = sure.length ? sure : all; return l.length ? `<div class="hw-from"><h3 class="g-h">Where from</h3><ul>${l.map((t) => `<li>${esc(t)}.</li>`).join('')}</ul></div>` : ''; };
/** Its virtues, one a line. */
export function lines(g: HearthGame, it: Item): string[] {
  const out: string[] = [];
  if (it.arms) {
    const k = ARMS[it.arms.kind]!;
    out.push(`${Math.round(mightOf(it, g.q) * k.might)} damage · ${(1 / k.time).toFixed(1)} a second`);
    out.push(k.says);
    if (it.arms.gift) out.push(GIFT_SAYS[it.arms.gift] ?? '');
  }
  if (it.tool) { const t = it.tool; if (!t.does) out.push(`${t.axe ? 'Fells trees' : 'Breaks rock'}${t.speed > 1 ? `, ${t.speed.toFixed(1)}× as fast as timber` : ''}`); else out.push(({ hoe: 'Tills earth, so that it can be sown', can: 'Waters a field', bucket: 'Lifts water and sets it down', rod: 'Fishes; press again when the float goes under', mallet: 'Turns and takes up furnishings whole' })[t.does]); }
  if (it.guard) out.push(`Turns ${Math.round(it.guard * 1000) / 10}% of a blow`);
  if (it.heals) out.push(`Mends ${it.heals} heart${it.heals === 1 ? '' : 's'}`);
  if (it.warms) out.push(it.warms >= 1 ? 'Fills your ember' : `Fills ${Math.round(it.warms * 100)}% of your ember`);
  out.push(...boonLines(it.boon));
  if (it.lasts) out.push(`For ${it.lasts >= 1 ? `${it.lasts} minute${it.lasts === 1 ? '' : 's'}` : `${Math.round(it.lasts * 60)} seconds`}`);
  if (it.grows) out.push(it.object === 'sprout' ? 'Plant it in earth; it will be a tree' : `Sow it in tilled earth. Ripe in ${cropDays(it.grows)} days in the light`);
  if (it.object && !it.grows) {
    const o = objOf(it.object);
    if (o.comfort) out.push(`${o.comfort} comfort`);
    if (o.light) out.push(`Light, ${o.light[0]}`);
    if (o.slots) out.push(`Holds ${o.slots} stacks`);
    if (o.shows) out.push(`Shows ${o.shows} goods at the stall`);
    if (o.machine) out.push(o.machine.turn > 0 ? `Gives ${o.machine.turn} turns to a brass line` : o.machine.turn < 0 ? `Asks ${-o.machine.turn} turns of a brass line` : 'Works on a brass line');
    const tags = o.tags.map((t) => TAG_NAMES[t]).filter(Boolean);
    if (tags.length && (!g.s.path || g.s.hearth.level >= 3)) out.push(`Counts as ${[...new Set(tags)].slice(0, 4).join(', ')}`);
  }
  return out.filter(Boolean);
}
/** `made`: shown beside its own recipe, which says better where it comes from. */
export function card(g: HearthGame, id: string, more = '', made = false, brief = false): string {
  const it = itemOf(id);
  const burns = it.burn ? `Burns for ${it.burn}${it.lean ? `, and leans to ${LEAN_SAYS[it.lean][0].toLowerCase()}` : ''}.` : '';
  const rank = rarityOf(id);
  return `<div class="hw-card${rank ? ` hw-r${rank}` : ''}"><span class="hw-card-pic">${icon(id, true)}</span><div class="hw-card-head"><p class="hw-card-kind">${esc(KIND_NAMES[it.kind] ?? '')}${rank ? ` · <i class="hw-rarity">${RARITY[rank]}</i>` : ''}</p><p class="hw-card-name">${esc(it.name)}</p></div>
    ${brief ? '' : `<p class="hw-card-note">${esc(it.note)}</p>`}${it.keepsake && (g.power.lore || g.s.told.includes(`read:${id}`)) ? `<p class="hw-card-note">It was ${esc(personOf(it.keepsake.of).name)}’s.</p>` : ''}
    <ul class="hw-card-lines">${brief ? '' : lines(g, it).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>${brief ? '' : against(g, it)}
    <p class="hw-card-foot">${it.worth && g.opened('purse') ? `<span><i class="hw-coin" aria-hidden="true"></i>${it.worth}</span>` : ''}${burns && (brief || !g.s.path) ? `<span>${burns}</span>` : ''}</p>${more}${made ? '' : from(g, id)}${brief ? '' : into(g, id)}</div>`;
}
export { MODES };
