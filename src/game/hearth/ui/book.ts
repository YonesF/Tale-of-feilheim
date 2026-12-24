/** The book of days (T-176): what one might do next, what makes a room, who lives here, and everything ever held. */
import { MAIN, MILES, TRY } from '../data/goals.ts';
import { ITEMS } from '../data/items.ts';
import { LANDS, STRATA } from '../data/lands.ts';
import { MATERIALS, MATERIAL_IDS } from '../data/materials.ts';
import { PEOPLE } from '../data/people.ts';
import { ECHOES } from '../data/echoes.ts';
import { HAPPENINGS } from '../data/happenings.ts';
import { KIN } from '../data/herd.ts';
import { NIGHTS } from '../data/nights.ts';
import { dayOfSeason, FEAST_DAY, SEASON_DAYS, SEASONS, seasonOf } from '../data/year.ts';
import { GRADE_NAMES, GRADES, roomKind, ROOMS, roomSays } from '../data/rooms.ts';
import { TAG_NAMES } from '../rules/rooms.ts';
import { objOf, OBJECTS } from '../data/objects.ts';
import { esc, sign } from '../../systems/widgets.ts';
import type { HearthGame } from '../game.ts';
import { icon as picture, mini } from './icon.ts';
import { KIND_NAMES } from './words.ts';

export type BookTab = 'aims' | 'year' | 'rooms' | 'folk' | 'lands' | 'things';
const TABS: readonly (readonly [BookTab, string])[] = [['aims', 'What to do'], ['year', 'The year'], ['rooms', 'Rooms'], ['folk', 'Neighbours'], ['lands', 'Lands'], ['things', 'Everything held']];
export function bookPage(g: HearthGame, tab: BookTab): string {
  const body = { aims, year, rooms, folk, lands, things }[tab](g);
  const tabs = TABS.filter(([id]) => id === tab || early(g, id));
  return `<h2 class="g-panel-title hw-vh" id="g-panel-h">Book of days</h2>${tabs.length < 2 ? '' : `<nav class="hw-subtabs">${tabs.map(([id, name]) => `<button type="button" class="hw-group${tab === id ? ' is-on' : ''}" data-booktab="${id}" data-k="book-${id}" aria-pressed="${tab === id}"><span>${name}</span></button>`).join('')}</nav>`}<div class="hw-list kit-scroll hw-bookbody" data-scroll="book-${tab}">${body}</div>`;
}
/** Which chapters there are yet. */
const early = (g: HearthGame, tab: BookTab): boolean => tab === 'aims' || !g.s.path || g.s.hearth.level >= 4 || (tab === 'folk' ? Object.values(g.s.folk).some((f) => f.met) : tab === 'rooms' ? g.rooms.some((q) => q.kind) : tab === 'year' && g.s.day >= 4);
const gift = (list: readonly (readonly [string, number])[]): string => (list.length ? `<span class="hw-gives">${list.map(([id, n]) => `<span title="${esc(ITEMS.get(id)!.name)}">${mini(id)}${n > 1 ? n : ''}</span>`).join('')}</span>` : '');
/** The way so far, the one thing it is at now, and the shape of what is still to come. */
function aims(g: HearthGame): string {
  const { s } = g;
  const ok = (id: string) => s.done.includes(`goal:${id}`);
  const at = MAIN.findIndex((q) => !ok(q.id));
  const now = at < 0 ? null : MAIN[at]!;
  const step = g.guide.now?.step;
  // What is done stays as a row of pictures; what comes is dark, but one can see its outline.
  const way = `<ol class="hw-way">${MAIN.slice(0, at < 0 ? MAIN.length : at + 4).map((q, i) => `<li class="${ok(q.id) ? 'is-met' : i === at ? 'is-now' : 'is-dark'}" title="${esc(ok(q.id) || i === at ? q.title : 'Not yet')}">${mini(q.icon)}</li>`).join('')}</ol>`;
  const head = now ? `<section class="hw-chapter">${picture(now.icon, true)}<div><p class="kicker">${esc(now.part)}</p><h3>${esc(now.title)}</h3><p>${esc(now.says)}</p>${step ? `<p class="hw-chapter-step">${mini(step.id)}<b>${esc(step.text)}${step.want && step.want > 1 ? ` ${Math.min(step.have ?? 0, step.want)}/${step.want}` : ''}</b></p>` : ''}</div>${gift(now.gives)}</section>` : '<p class="hw-say">There is nothing left that anybody would ask of you. Stay as long as you like.</p>';
  const list = TRY.filter((q) => !s.path || q.from <= s.hearth.level || ok(q.id));
  const row = (q: (typeof TRY)[number]) => `<li class="${ok(q.id) ? 'is-met' : ''}">${ok(q.id) ? sign('tick') : mini(q.icon)}<div><b>${esc(q.title)}</b><p>${esc(q.says)}</p></div>${gift(q.gives)}</li>`;
  // A few at a time; what is done makes room for the next.
  const next = list.filter((q) => !ok(q.id)).slice(0, s.path && s.hearth.level < 5 ? 3 : TRY.length);
  const tries = list.length ? `<section class="hw-part"><h3 class="g-h">Things to try</h3><ol class="hw-aims">${[...next, ...list.filter((q) => ok(q.id))].map(row).join('')}</ol></section>` : '';
  const lately = s.lately.length ? `<section class="hw-part"><h3 class="g-h">Lately</h3><ul class="hw-lately">${[...s.lately].reverse().slice(0, 14).map(([day, id, text]) => `<li>${ITEMS.has(id) ? mini(id) : '<i class="hw-mini"></i>'}<span>${esc(text)}</span><em>day ${day}</em></li>`).join('')}</ul></section>` : '';
  return `${head}${way}${tries}${lately}<div class="hw-row"><button type="button" class="btn btn--sm${s.guide ? ' btn--primary' : ''}" data-do="way" data-k="way" aria-pressed="${s.guide}">The spark shows the way: ${s.guide ? 'on' : 'off'}</button></div>`;
}
const FOND = ['It has not made up its mind about you.', 'It comes when it is called.', 'It sleeps where it can see you.', 'It would follow you down the Well.'] as const;
/** The feasts, the nights with a name, what has happened on the road, whoever sleeps in the coop, and the one before. */
function year(g: HearthGame): string {
  const { s } = g;
  const card = (met: boolean, icon: string, name: string, says: string) => `<li class="${met ? 'is-met' : 'is-dark'}">${picture(icon)}<div><b>${esc(name)}</b>${says ? `<p>${esc(says)}</p>` : ''}</div></li>`;
  const now = seasonOf(s.day);
  const to = (SEASONS.indexOf(now) * SEASON_DAYS + FEAST_DAY - 1 - ((s.day - 1) % (SEASON_DAYS * SEASONS.length)) + SEASON_DAYS * SEASONS.length) % (SEASON_DAYS * SEASONS.length);
  const next = to < SEASON_DAYS - dayOfSeason(s.day) + 1 ? `${now.feast.name} is ${to ? `in ${to} ${to === 1 ? 'day' : 'days'}` : 'today'}.` : '';
  const kept = SEASONS.filter((z) => s.known.includes(z.feast.gift)).length;
  const seen = HAPPENINGS.filter((h) => s.happened[h.id] !== undefined).length;
  return `<p class="hw-say">${esc(now.name)}, day ${dayOfSeason(s.day)} of ${SEASON_DAYS}. ${esc(now.says)} ${esc(next)}</p>
    <h3 class="g-h">Feasts<em>${kept} of ${SEASONS.length}</em></h3><ul class="hw-year">${SEASONS.map((z) => card(s.known.includes(z.feast.gift), z.feast.gift, z.feast.name, `${z.name}: ${z.feast.asks} ${z.feast.what}`)).join('')}</ul>
    <h3 class="g-h">Nights that had a name<em>${s.nights.length} of ${NIGHTS.length}</em></h3><ul class="hw-year">${NIGHTS.map((q) => { const ok = s.nights.includes(q.id); return card(ok, q.gives, ok ? q.name : 'Not lived through yet', ok ? q.says : ''); }).join('')}</ul>
    <h3 class="g-h">What has happened<em>${seen} of ${HAPPENINGS.length}</em></h3><ul class="hw-year">${HAPPENINGS.map((h) => { const at = s.happened[h.id]; return card(at !== undefined, ITEMS.has(h.icon) ? h.icon : 'matchbox', at !== undefined ? h.name : 'Something else', at !== undefined ? `Last on day ${at}` : ''); }).join('')}</ul>
    ${s.herd.length ? `<h3 class="g-h">Animals</h3><ul class="hw-year">${s.herd.map((q) => card(true, KIN[q.k].house, q.name, `A ${KIN[q.k].name.toLowerCase()}. ${FOND[Math.min(3, Math.floor(q.fond / 3))]}`)).join('')}</ul>` : ''}
    <h3 class="g-h">The one before<em>${g.echoes.seen} of ${ECHOES.length}</em></h3>${g.echoes.seen ? `<ol class="hw-moments">${ECHOES.slice(0, g.echoes.seen).map((q) => `<li>${esc(q)}</li>`).join('')}</ol>` : '<p class="hw-tipline">Somebody kept a Hearth here before you. It is said that places remember her.</p>'}`;
}
function rooms(g: HearthGame): string {
  const mine = new Map<string, { grade: number; comfort: number; n: number }>();
  for (const q of g.rooms) if (q.kind) { const k = mine.get(q.kind); if (!k || k.grade < q.grade) mine.set(q.kind, { grade: q.grade, comfort: q.comfort, n: (k?.n ?? 0) + 1 }); else k.n++; }
  const say = (id: string) => TAG_NAMES[id] ?? (OBJECTS.has(id) ? objOf(id).name.toLowerCase() : id);
  const mineNow = g.rooms.filter((q) => q.kind).map((q) => `<li><b>${esc(roomKind(q.kind!).name)}</b><em>${GRADE_NAMES[q.grade]}, comfort ${q.comfort}</em><span>${esc(roomSays(roomKind(q.kind!), q.grade))}</span></li>`).join('');
  return `${mineNow ? `<h3 class="g-h">Yours</h3><ul class="hw-roomlist">${mineNow}</ul>` : ''}<p class="hw-say">Sixteen open cells or more, a back wall behind all of them, a floor, a door and a light. What stands in it decides what it is. Comfort makes it good at ${GRADES[1]} and fine at ${GRADES[2]}; a third chair counts for nothing.</p><ul class="hw-roombook">${ROOMS.map((r) => { const m = mine.get(r.id); return `<li class="${m ? 'is-met' : ''}"><div><b>${esc(r.name)}</b>${m ? `<em>${GRADE_NAMES[m.grade]}, comfort ${m.comfort}</em>` : ''}<p>${r.needs.map(([t, n]) => `${n > 1 ? `${n} × ` : ''}${esc(say(t))}`).join(' · ')}</p></div><span>${esc(roomSays(r, m?.grade ?? 0))}</span></li>`; }).join('')}</ul>
    <h3 class="g-h">Furnished in one material alone</h3><p class="hw-tipline">Four things or more, and none of another material.</p><ul class="hw-roombook">${MATERIAL_IDS.map((id) => `<li class="${g.power[`nature:${id}`] ? 'is-met' : ''}"><div><b>${MATERIALS[id].name}</b></div><span>${esc(MATERIALS[id].nature)}</span></li>`).join('')}</ul>`;
}
function folk(g: HearthGame): string {
  const { s } = g;
  return `<p class="hw-say">Twelve lived here. Give one of the lost something that was theirs, and they remember a little. Twice, and they would like to stay: in a bedroom with a light, and something in it they are fond of.</p><ul class="hw-folk">${PEOPLE.map((p) => { const f = s.folk[p.id]; const met = !!f?.back; return `<li class="${f?.home ? 'is-met' : ''}"><div><b>${met ? esc(p.name) : 'Somebody'}</b><em>${met ? esc(p.was) : ''}</em><p>${f?.home ? esc(p.does) : met ? `Fond of: ${esc(p.likes.toLowerCase())}.` : 'Nobody remembers yet.'}</p>${f?.home ? `<p class="hw-tipline">${(f.back ?? 0) >= 3 ? esc(p.best) : 'One memory is still missing.'}</p>` : ''}</div><span class="hw-three">${[0, 1, 2].map((i) => `<i class="${i < (f?.back ?? 0) ? 'is-on' : i < (f?.back ?? 0) + (f?.sold ?? 0) ? 'is-sold' : ''}"></i>`).join('')}</span></li>`; }).join('')}</ul>`;
}
function lands(g: HearthGame): string {
  const { s } = g;
  const row = (id: string, name: string, says: string, danger: number, more: string) => { const k = s.told.includes(`land:${id}`); return `<li class="${k ? 'is-met' : 'is-dark'}"><div><b>${k ? esc(name) : 'Not walked yet'}</b><p>${k ? esc(says) : ''}</p></div><span>${k ? `${'◆'.repeat(danger)}${more}` : ''}</span></li>`; };
  const t = s.tally;
  const n = (k: string) => (t[k] ?? 0).toLocaleString('en-GB');
  return `<h3 class="g-h">Above</h3><ul class="hw-roombook">${LANDS.map((l) => row(l.id, l.name, l.says, l.danger, '')).join('')}</ul><h3 class="g-h">In the Well</h3><ul class="hw-roombook">${STRATA.map((l) => row(l.id, l.name, l.says, l.danger, s.keepers.includes(l.keeper) ? ' · its keeper rests' : '')).join('')}</ul>
    <h3 class="g-h">So far</h3><dl class="hw-stats hw-stats--wide">${([['Days', String(s.day)], ['Hours played', (s.played / 3600).toFixed(1)], ['Trees felled', n('felled')], ['Cells dug', n('dug')], ['Things made', n('made')], ['Pieces built', n('built')], ['Places found', String(s.sites)], ['Sold to the lost', n('sold')], ['Earned at the stall', n('earned')], ['Keepsakes given back', n('given')], ['Foes laid down', n('slain')], ['Tides held', String(s.tide.beaten)], ['Times forgotten', n('lost')]] as const).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
}
function things(g: HearthGame): string {
  const known = new Set(g.s.known);
  const next = MILES.find((q) => q[0] > known.size);
  const kinds = new Map<string, string[]>();
  for (const it of ITEMS.values()) { const l = kinds.get(it.kind) ?? []; l.push(it.id); kinds.set(it.kind, l); }
  return `<p class="hw-say">${known.size} of ${ITEMS.size} things have been in your hands.${next ? ` At ${next[0]} there is something for you.` : ''}</p>${[...kinds].map(([k, ids]) => { const got = ids.filter((id) => known.has(id)).length; return `<section class="hw-part"><h3 class="g-h">${esc(KIND_NAMES[k as keyof typeof KIND_NAMES] ?? k)}<em>${got} of ${ids.length}</em></h3><div class="hw-minis">${ids.map((id) => (known.has(id) ? `<span title="${esc(ITEMS.get(id)!.name)}">${mini(id)}</span>` : `<span class="is-dark" title="Never held">${mini(id)}</span>`)).join('')}</div></section>`; }).join('')}`;
}
