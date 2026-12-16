/** The online test's panel on the title, and the save a guest plays on (T-143). Node-safe. */
import { parseSave, type Save } from '../systems/save.ts';
import type { Welcome } from './room.ts';

export const codeFrom = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

export function renderOnline(): string {
  return `<div class="g-pause g-lobby" data-title-view="online"><p class="kicker">Test · up to four players</p>
    <h2 class="g-panel-title" id="g-panel-h">Play together</h2>
    <p>One of you opens a world and reads out its code. The others write the code and join.</p>
    <div class="g-lobby-row"><button type="button" class="btn btn--primary" data-online-host data-autofocus>Open my world</button></div>
    <div class="g-lobby-row"><label>Code <input type="text" data-online-code maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QF2"></label>
      <button type="button" class="btn" data-online-join>Join</button></div>
    <p role="status" data-online-says></p>
    <p class="g-faint">You play as your own wanderer in the host's world. Nothing in the test is saved. Open: the town, Hartgate, the Undercroft, the East Road and its dungeons.</p>
    <p class="g-faint">To connect you directly, the players' games learn each other's internet address, and so do the public services that introduce them (EMQX, HiveMQ and Cloudflare). Play with people you know.</p>
  </div><div class="g-actions"><button type="button" class="btn btn--sm" data-title-back>Back</button></div>`;
}

/**
 * The save a guest plays on: their own wanderer and XP in the host's world. It goes through the same reading as any
 * stored save, so nothing the host sends can be of the wrong shape.
 */
export function onlineWorld(own: Save, world: Welcome): string {
  const progress = world.progress && typeof world.progress === 'object' ? world.progress : own.progress;
  const merged = { ...own, progress: { ...progress, xp: own.progress.xp }, world: world.world && typeof world.world === 'object' ? world.world : own.world };
  return JSON.stringify(parseSave(JSON.stringify(merged)).save);
}
