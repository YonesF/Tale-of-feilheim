/** Help (H, and Controls in the pause menu): how to play, in both the web and the desktop edition. */
import { TOWN } from '../../content/town.ts';
import { controlRows, type PromptDevice } from './prompts.ts';
import { esc, keycaps } from './widgets.ts';

/** The controls list: the keys, the touch pads or the gamepad buttons, whichever was used last (D-035). */
export function renderHelp(device: PromptDevice): string {
  return `<p class="kicker">How to play</p><h2 class="g-panel-title" id="g-panel-h">Controls</h2>
  <dl class="g-keys">${controlRows(device).map(([k, v]) => `<div><dt>${keycaps(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  ${TOWN.help.map((note) => `<p class="g-faint">${esc(note)}</p>`).join('\n  ')}`;
}
