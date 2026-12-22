import { TIERS } from '../data/glory.ts';
import { roll } from './glory.ts';

type Roll = ReturnType<typeof roll>;

// The gold wings grow with each four ranks. The crown comes with the final victory.
function crest(level: number) {
  return `<svg class="gl-crest" viewBox="0 0 40 32" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#805332" d="M1 7h38v4h-3v4h-3v4H7v-4H4v-4H1z"/>
    <path fill="#edbb72" d="M1 6h38v2H1zM4 10h32v2H4zM7 14h26v2H7z"/>
    <path fill="#18131e" stroke="#d49c59" stroke-width="2" d="M10 6h20v15l-10 9-10-9z"/>
    <path fill="#94354a" d="M13 9h14v11l-7 6-7-6z"/>
    <path fill="#562036" d="M20 9h7v11l-7 6z"/>
    <path fill="#fff1ba" d="M20 10l4 7-4 6-4-6z"/>
    ${level >= 5 ? '<path fill="#fed88d" d="M0 1l10 4v2H0zM40 1L30 5v2h10z"/>' : ''}
    ${level >= 9 ? '<path fill="#daa461" d="M3 19h5l8 10-8-4zM37 19h-5l-8 10 8-4z"/>' : ''}
    ${level === 12 ? '<path fill="#ffe997" d="M13 1l4 3 3-4 3 4 4-3v6H13z"/>' : ''}
  </svg>`;
}

// Twelve gilt seals, drawn on a twelve-pixel grid.
const seals: Record<string,string> = {
  crown: 'M1 3l3 2 2-4 2 4 3-2-1 5H2zM2 9h8v1H2z',
  'blade.4': 'M11 1v3L6 8l1 2H5L2 7V5l2 1 4-5zM1 9h2v2H1z',
  'wind.4': 'M1 3h7L6 1h3l2 2-2 2H1zM3 6h7L6 8H3zM1 9h5l-4 2z',
  'ember.4': 'M4 0l5 5 1-2 1 5-3 3H7L6 6l-2 5-3-3 1-5 2 3 2-2z',
  'bulwark.4': 'M1 1l5 1 5-1v6l-5 5-5-5zM3 4v2l3 3V4z',
  deathless: 'M1 3l2-2h6l2 2v5H9v3H3V8H1zM2 4v3h3V5zM10 4L7 5v2h3zM5 9h2L6 7z',
  ghost: 'M2 10V4l3-3h2l3 3v7L7 9l-1 2-2-2-3 2zM3 4v2h2V4zM7 4v2h2V4z',
  adored: 'M0 2l4 2 2-3 2 3 4-2-2 5-4 4-4-4zM4 6l2 2 2-2z',
  treasure: 'M4 0l1 3 3 1-3 1-1 4-1-4-3-1 3-1zM9 5l1 2 2 1-2 1-1 3-1-3-2-1 2-1z',
  heart: 'M0 4l3-3 3 2 3-2 3 3-1 3-5 5-5-5zM1 5v1h3l1-1 1 4 2-3h3V5H7L6 6 5 3 3 5z',
  master: 'M6 0l3 3-3 3-3-3zM0 6l3-3 3 3-3 3zM6 6l3-3 3 3-3 3zM6 6l3 3-3 3-3-3z',
  eternal: 'M1 1h10v2L8 6l3 3v2H1V9l3-3-3-3zM4 3l2 2 2-2zM4 9h4L6 7z',
};

export function gongRank(flags: Record<string,boolean>) {
  const r = roll(flags);
  return `<button type="button" class="gl-gong" data-open-titles>${crest(r.level)}
    <span>Rank ${r.level} · ${r.rank}<b class="gl-${r.equipped?.tier ?? 0}">${r.equipped?.name ?? 'No title worn'}</b></span>
    <span>Champion titles ›<b>${r.earned.length} / ${r.titles.length}</b></span></button>`;
}

export function titleBook(r: Roll, tier: number, gong: boolean, focus = '') {
  const list = tier < 0 ? r.earned : r.titles.filter(t => t.tier === tier);
  const tabs = ['Earned', ...TIERS].map((name,i) => {
    const group = i ? r.titles.filter(t => t.tier === i-1) : r.titles;
    return `<button type="button" data-tier="${i-1}" class="gl-${i-1}" aria-pressed="${i-1 === tier}"
      ${i-1 === tier && !focus ? 'data-autofocus' : ''}>${name}<small>${group.filter(t=>t.earned).length} / ${group.length}</small></button>`;
  }).join('');
  const rows = list.map(t => {
    const active = t === r.equipped;
    const tag = t.earned ? 'button' : 'div';
    const attrs = t.earned ? `type="button" data-wear="${t.id}" aria-pressed="${active}" ${focus === t.id ? 'data-autofocus' : ''}` : 'tabindex="0"';
    return `<${tag} class="gl-row gl-${t.tier}" ${attrs}>
      ${seals[t.id] ? `<svg aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 12 12"><path fill="currentColor" fill-rule="evenodd" d="${seals[t.id]}"/></svg>` : '<i aria-hidden="true"></i>'}<span><strong>${t.name}</strong><small>${t.goal}</small></span>
      <b>${active ? 'Worn' : t.earned ? 'Wear' : t.target > 1 ? t.count + '/' + t.target : 'Locked'}</b>
    </${tag}>`;
  }).join('');
  return `<section class="gl-book" data-nav="menu">
    <header>${crest(r.level)}<div>
      <small>Gladiator rank ${r.level} · ${r.defeated}/${r.total} bosses</small><h2>${r.rank}</h2>
      <div class="gl-track">${Array.from({length:r.total},(_,i)=>`<i class="${i < r.defeated ? 'won' : ''}"></i>`).join('')}</div>
      <small>${r.next ? 'Next · ' + r.next.name + ' at ' + r.next.wins + ' different bosses' : 'All five rings conquered'}</small></div>
      <div class="gl-worn gl-${r.equipped?.tier ?? 0}" aria-live="polite"><small>Champion title</small>
      <strong>${r.equipped?.name ?? 'None worn'}</strong></div>
    </header>
    <nav aria-label="Title rarity">${tabs}</nav>
    <div class="gl-list" data-pad-scroll aria-label="Champion titles">${rows || '<p>Defeat a champion to earn your first title.</p>'}</div>
    <footer>${gong ? '<button type="button" class="btn" data-to-gong>Back to gong</button>' : ''}
      <span>Choose an earned title to wear it. Choose it again to remove it.</span></footer>
  </section>`;
}
