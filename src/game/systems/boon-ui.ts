/** The Colosseum's card table (T-148): four cards turned over, one taken; and the hand held, small, at the screen's edge. */
import { BOON_IDS, BOON_SHEET as S, BOONS, type BoonId } from '../data/boons.ts';
import { countOf } from './boons.ts';

const SHEET = new URL('../world/boons.png', import.meta.url).href;
/** The baked cards' address, to load them before they are dealt. */
export const boonSheet = (): string => SHEET;
const cell = (i: number) => `--x:${(i % S.cols) * S.w};--y:${Math.floor(i / S.cols) * S.h}`;
const at = (id: BoonId) => cell(BOON_IDS.indexOf(id));

/** The cards held, each kind once with how many there are of it. */
export function renderHand(hand: readonly BoonId[]): string {
  return [...new Set(hand)]
    .map((id) => {
      const n = countOf(hand, id);
      const label = `${BOONS[id]!.name}: ${BOONS[id]!.text}${n > 1 ? `, ${n} times` : ''}`;
      return `<li class="g-mini is-${BOONS[id]!.suit}" style="${at(id)}" title="${label}" aria-label="${label}"><i></i>${n > 1 ? `<b>${n}</b>` : ''}</li>`;
    })
    .join('');
}

export function renderBoons(offer: readonly BoonId[], hand: readonly BoonId[], bout: string): string {
  return `<div class="g-boons" data-boons style="--sheet:url('${SHEET}');--cols:${S.cols}">
    <p class="g-kicker">${bout}</p>
    <h2 id="g-panel-h" class="g-boons-title">The house deals you a hand</h2>
    <p class="g-boons-lead">Keep one. It stays with you until you leave, or until you all fall.</p>
    <div class="g-boon-row">${offer
      .map((id, i) => {
        const b = BOONS[id]!;
        return `<button type="button" class="g-boon is-${b.suit}" data-boon="${id}"${i ? '' : ' data-autofocus'} style="--i:${i}" aria-label="${b.name}. ${b.text}. ${b.flavour}">
          <span class="g-boon-turn" aria-hidden="true">
            <span class="g-boon-face" style="${at(id)}"><span><strong>${b.text}</strong><em>${b.name}</em></span></span>
            <span class="g-boon-face g-boon-back" style="${cell(BOON_IDS.length)}"></span>
          </span></button>`;
      })
      .join('')}</div>
    <p class="g-boon-word" aria-hidden="true">${BOONS[offer[0]!]!.flavour}</p>
    <div class="g-boon-foot">${hand.length ? `<p>Your hand</p><ul class="g-minis">${renderHand(hand)}</ul>` : '<p>Your hand is empty</p>'}</div>
  </div>`;
}

/** Keys on the table: ◀ ▶ walk along the cards, 1–4 take one. */
export function wireBoons(root: HTMLElement): void {
  const cards = [...root.querySelectorAll<HTMLButtonElement>('[data-boon]')];
  // What is said of whoever you look at.
  const word = root.querySelector('.g-boon-word');
  for (const c of cards) for (const when of ['focus', 'pointerenter'] as const) c.addEventListener(when, () => word && (word.textContent = BOONS[c.dataset.boon!]!.flavour));
  root.addEventListener('keydown', (e) => {
    const on = cards.indexOf(document.activeElement as HTMLButtonElement);
    const to = e.key === 'ArrowRight' || e.key === 'd' ? on + 1 : e.key === 'ArrowLeft' || e.key === 'a' ? on - 1 : null;
    if (to !== null) cards[(Math.max(on < 0 ? 0 : to, -1) + cards.length) % cards.length]!.focus();
    else if (/^[1-4]$/.test(e.key)) cards[Number(e.key) - 1]?.click();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
}

/**
 * The choice at the gong (T-158): which class to fight the run as. A picture and a line for each; the one you are is
 * marked and focused. `data-class` on each button; the canvases are painted by the game.
 */
export function renderGong(classes: readonly { id: string; name: string; lean: string }[], current: string, own: string, rank = ''): string {
  return `<div class="g-gong" data-gong data-nav="menu">
    <p class="kicker">The Ossuary Colosseum</p>
    <h2 class="g-panel-title" id="g-gong-h">Who steps onto the sand?</h2>
    <p class="g-gong-lead">Choose a class for this run and the gong is struck. Your own class waits for you at the gate.</p>
    <ul class="g-gong-list" aria-labelledby="g-gong-h">${classes
      .map((c) => `<li><button type="button" class="btn g-gong-class" data-class="${c.id}"${c.id === current ? ' aria-current="true" data-autofocus' : ''}>
        <canvas width="24" height="24" class="g-gong-pic" data-gong-pic="${c.id}" aria-hidden="true"></canvas>
        <span class="g-gong-name">${c.name}${c.id === own ? ' <small>· your own</small>' : ''}</span>
        <span class="g-gong-lean">${c.lean}</span>
      </button></li>`)
      .join('')}</ul>
    ${rank}
  </div>`;
}
