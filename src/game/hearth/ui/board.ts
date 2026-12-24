/** The board by the road (T-176): how the stall is spoken of, who has asked for what, what is coming, and what glints are good for. */
import { HANDS, RANKS, FETCH } from '../data/ledger.ts';
import { ITEMS, itemOf } from '../data/items.ts';
import { have } from '../rules/craft.ts';
import { canFetch, fetching, fetchPrice, rankNo, wageOf } from '../rules/ledger.ts';
import { CHEER, dayOfSeason, seasonOf, SEASON_DAYS } from '../data/year.ts';
import { feastIn } from '../rules/feast.ts';
import { WEATHER, weatherOf } from '../rules/weather.ts';
import { esc } from '../../systems/widgets.ts';
import type { HearthGame } from '../game.ts';
import { icon, mini } from './icon.ts';

const coin = (n: number): string => `<span class="hw-pay"><i class="hw-coin" aria-hidden="true"></i>${n.toLocaleString('en-GB')}</span>`;
export function rankLine(g: HearthGame): string {
  const { s } = g;
  const n = rankNo(s);
  const now = RANKS[n]!;
  const next = RANKS[n + 1];
  const share = next ? (s.stall.name - now.at) / (next.at - now.at) : 1;
  return `<div class="hw-rank"><p class="hw-rank-name">${esc(now.name)}</p><span class="hw-trough" role="img" aria-label="${Math.round(share * 100)}% to the next"><span class="hw-fill" style="--p:${Math.max(0, Math.min(1, share)).toFixed(3)}"></span></span><p class="hw-tipline">${esc(now.opens)}${next ? ` <b>${esc(next.name)}</b>: ${esc(next.opens)}` : ''}</p></div>`;
}
export function notesHtml(g: HearthGame): string {
  const { s } = g;
  if (!s.notes.length) return `<p class="hw-tipline">${rankNo(s) ? 'Nobody has left a note today. They come at first light.' : 'Notes come once the stall is spoken of. Sell at a fair price, and give back what was theirs.'}</p>`;
  const bags = g.bags();
  return `<ul class="hw-asks">${s.notes.map((q, i) => { const it = itemOf(q.id); const got = have(bags, q.id); const left = q.until - s.day; return `<li class="hw-ask${got >= q.n ? ' is-ready' : ''}" data-tip="${q.id}">${icon(q.id)}<div><b>${esc(it.name)}${q.n > 1 ? ` × ${q.n}` : ''}</b><p>“${esc(HANDS[q.hand % HANDS.length]!)}”</p><p class="hw-askpay">${coin(q.pay)}${q.gift ? `<span class="hw-pay">${mini(q.gift[0])}${q.gift[1] > 1 ? q.gift[1] : ''} ${esc(itemOf(q.gift[0]).name.toLowerCase())}</span>` : ''}<em>${left <= 0 ? 'today only' : left === 1 ? 'until tomorrow' : `${left} days yet`}</em></p></div><div class="hw-askdo"><span>${Math.min(got, 999)} / ${q.n}</span><button type="button" class="btn btn--sm${got >= q.n ? ' btn--primary' : ''}" data-do="fill" data-id="${i}" data-k="fill-${i}"${got >= q.n ? '' : ' disabled'}>Hand over</button></div></li>`; }).join('')}</ul>`;
}
function coming(g: HearthGame): string {
  const { s } = g;
  const w = WEATHER[weatherOf(s.seed, s.day + 1)]!;
  const tide = s.tide.next - s.day;
  const lines: [string, string][] = [[seasonOf(s.day).name, `day ${dayOfSeason(s.day)} of ${SEASON_DAYS}`], ['Tomorrow', w.name]];
  const near = feastIn(s.day);
  if (s.hearth.level >= CHEER.level) lines.push([seasonOf(s.day + near).feast.name, near === 0 ? 'today' : near === 1 ? 'tomorrow' : `in ${near} days`]);
  lines.push([s.whole ? 'The Long Night' : 'The Tide', tide <= 0 ? 'tonight' : tide === 1 ? 'tomorrow night' : `in ${tide} nights`]);
  if (s.hearth.level >= 4) { const n = (4 - (s.day % 4)) % 4; lines.push(['The caravan', n === 0 ? 'today, until dusk' : n === 1 ? 'tomorrow' : `in ${n} days`]); }
  return `<dl class="hw-stats hw-coming">${lines.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
}
export function boardHtml(g: HearthGame, info: string): string {
  const { s } = g;
  const wage = wageOf(s);
  const busy = fetching(s);
  const list = rankNo(s) >= FETCH.rank ? [...ITEMS.values()].filter((it) => canFetch(s, it)).sort((a, b) => a.tier - b.tier || a.worth - b.worth) : [];
  return `<div class="hw-cols"><section class="hw-stallside"><h3 class="g-h">How it is spoken of</h3>${rankLine(g)}
      <h3 class="g-h">What is coming</h3>${coming(g)}
      <h3 class="g-h">The village</h3>${wage ? `<button type="button" class="btn btn--sm" data-do="wages" data-k="wages"${s.paid || s.glints < wage ? ' disabled' : ''}>${s.paid ? 'Paid for today' : `A day’s wages: ${wage}`}</button><p class="hw-tipline">${s.paid ? 'They are at it. Look at dawn.' : 'Everybody who lives here does twice as much by dawn.'}</p>` : '<p class="hw-tipline">Nobody lives here yet but you.</p>'}</section>
    <section class="hw-mid"><div class="hw-list kit-scroll" data-scroll="board"><h3 class="g-h">Notes at the counter</h3>${notesHtml(g)}
      <h3 class="g-h">Have it fetched by morning${busy ? `<em>${busy} of ${FETCH.most} on the way</em>` : ''}</h3>${list.length ? `${s.fetch.length ? `<p class="hw-fetching">${s.fetch.map(([id, n]) => `<span>${mini(id)}${n}</span>`).join('')}</p>` : ''}<div class="hw-fetches">${list.map((it) => `<button type="button" class="hw-good" data-fetch="${it.id}" data-tip="${it.id}" data-k="fetch-${it.id}"${s.glints < fetchPrice(it, 1) || busy >= FETCH.most ? ' disabled' : ''}>${icon(it.id)}<span>${esc(it.name)}</span><b><i class="hw-coin" aria-hidden="true"></i>${fetchPrice(it, 1)}</b></button>`).join('')}</div><p class="hw-tipline">One at a click, ten with Shift. It lies in your chests at first light.</p>` : `<p class="hw-tipline">When the stall is <b>${esc(RANKS[FETCH.rank]!.name.toLowerCase())}</b>, somebody will go and find for you whatever you have held before.</p>`}</div></section>
    <aside class="hw-info" data-info>${info}</aside></div>`;
}
