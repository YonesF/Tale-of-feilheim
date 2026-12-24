import { TIERS } from '../data/glory.ts';
import { roll } from './glory.ts';
import { signIcon } from './signs.ts';

type Roll = ReturnType<typeof roll>;

/** The gladiator's arms (T-175): wings from the fifth rank, crossed blades from the ninth, a crown with the last. */
const crest = (level: number) => `<i class="gl-crest" aria-hidden="true" style="background-image:var(--kit-rank-${level >= 12 ? 4 : level >= 9 ? 3 : level >= 5 ? 2 : 1})"></i>`;

/** Twelve titles have a likeness of their own; the others are medals in the metal of their tier. */
const LIKENESS: Record<string, string> = {
  crown: 'medal.crown', 'blade.4': 'class.blade', 'wind.4': 'class.wind', 'ember.4': 'class.ember', 'bulwark.4': 'class.bulwark',
  deathless: 'medal.deathless', ghost: 'medal.ghost', adored: 'medal.adored', treasure: 'medal.treasure', heart: 'medal.heart', master: 'medal.master', eternal: 'medal.eternal',
};
const badge = (id: string, tier: number, earned: boolean) => signIcon(LIKENESS[id] ?? (earned ? `medal.${tier}` : 'medal.locked'));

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
      ${badge(t.id, t.tier, t.earned)}<span><strong>${t.name}</strong><small>${t.goal}</small></span>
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
