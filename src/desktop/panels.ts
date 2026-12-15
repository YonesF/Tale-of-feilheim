/**
 * The town's panels in the desktop game: src/game/systems/panels.ts without the portfolio (T-130, D-110). The desktop
 * build reads this file in its place. The buildings become services (D-045); until then only the tomes, the milestones,
 * the two chests and the bonfire open a panel, and everything else in the town speaks (src/desktop/town.ts).
 */
import { art, iconIndex } from '../generated/art.ts';
import { esc } from '../game/systems/widgets.ts';
import type { PanelRequest } from '../game/world/types.ts';
import { journeySorted } from './journey.ts';
import { skillTree } from './skills.ts';

export { renderHelp } from '../game/systems/help.ts';

const head = (kicker: string, title: string) =>
  `<p class="kicker">${esc(kicker)}</p><h2 class="g-panel-title" id="g-panel-h">${esc(title)}</h2>`;

const itemIcon = (key: string, size: number) =>
  `<span class="g-item-icon" style="--i:${iconIndex[key] ?? 0};--s:${size}px;--items:${art.items.w / 16}" aria-hidden="true"></span>`;

function tome(id: string): string {
  const t = skillTree.find((x) => x.id === id);
  if (!t) return nothing();
  return `<div class="g-branch-head">${itemIcon(`branch:${t.id}`, 4)}<div>${head('The Ancient Library', t.name)}</div></div><p>${esc(t.text)}</p>`;
}

function milestone(id: string): string {
  const m = journeySorted.find((x) => x.id === id);
  return m ? `${head('The Forgotten Road', m.title)}<p>${esc(m.text)}</p>` : nothing();
}

function loot(id: string): string {
  if (id === 'deeds')
    return `${head('Treasure', 'The Scroll of Deeds')}
    <p>Inside the chest lies a rolled scroll, sealed in red wax. It is blank: the deeds are yours to write.</p>`;
  return `${head('A hidden stash', 'Behind the wall')}
  <p>A dusty note, folded twice: <em>“Whoever finds this, you look behind the walls that others walk past.”</em></p>`;
}

const bonfire = () => `${head('The Bonfire', 'Rest')}<p>You sit by the fire, and your wounds close. The road will wait.</p>`;

/** For a request the desktop town never makes, so a slip shows a closed book and not an empty frame. */
const nothing = () => `${head('Feilheim', 'Worn away')}<p>Whatever was written here can no longer be read.</p>`;

export function renderPanel(req: PanelRequest): string {
  switch (req.kind) {
    case 'skills':
      return tome(req.branch);
    case 'journey':
      return milestone(req.id);
    case 'loot':
      return loot(req.id);
    case 'contact':
      return bonfire();
    default:
      return nothing();
  }
}

/** The arsenal's items are the portfolio's; no desktop panel lists them. */
export function itemDetail(_id: string): string {
  return '';
}
