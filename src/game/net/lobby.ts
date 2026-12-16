/** The online test's panel on the title, and the save a guest plays on (T-143). Node-safe. */
import { cleanLook, DEFAULT_LOOK } from '../data/looks.ts';
import { parseSave, SaveManager, type Save, type SaveStore } from '../systems/save.ts';
import { esc } from '../systems/widgets.ts';
import type { Welcome } from './room.ts';

export const codeFrom = (text: string): string => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

/**
 * Gives the stored wanderer a name, as the creator would have (T-145): wanderers made without one had no way to get it.
 * Returns the name as it was kept, or '' when there is nothing in it to keep.
 */
export function nameWanderer(store: SaveStore, typed: string): string {
  const saves = new SaveManager(store);
  const look = cleanLook({ ...(saves.save.character.look ?? DEFAULT_LOOK), name: typed });
  const name = look?.name ?? '';
  if (look && name && name !== saves.save.character.look?.name) {
    saves.save.character.look = look;
    saves.markDirty();
  }
  saves.dispose();
  return name;
}

/** `name`: the wanderer's, if they have one. */
export function renderOnline(name = ''): string {
  return `<div class="g-pause g-lobby" data-title-view="online"><p class="kicker">Test · up to four players</p>
    <h2 class="g-panel-title" id="g-panel-h">Play together</h2>
    <p>One opens a world and reads out its code. The others join with it.</p>
    <div class="g-lobby-row"><label>Your name <input type="text" class="g-lobby-name" data-online-name maxlength="18" autocomplete="off" spellcheck="false" value="${esc(name)}" placeholder="Name your wanderer"${name ? '' : ' data-autofocus'}></label></div>
    <div class="g-lobby-row"><button type="button" class="btn btn--primary" data-online-host${name ? ' data-autofocus' : ''}>Open my world</button></div>
    <div class="g-lobby-row"><label>Code <input type="text" data-online-code maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QF2"></label>
      <button type="button" class="btn" data-online-join>Join</button></div>
    <p role="status" data-online-says></p>
    <p class="g-faint">You play as your own wanderer in the host's world. Nothing that happens there is saved.</p>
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
