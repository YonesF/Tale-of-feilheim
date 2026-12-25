/** The title's panel for playing together (T-143, T-180). Node-safe. */
import { cleanLook, DEFAULT_LOOK } from '../data/looks.ts';
import { desktop } from '../../scripts/desktop.ts';
import { SaveManager, type SaveStore } from '../systems/save.ts';
import { esc } from '../systems/widgets.ts';
import { cleanKey } from './room.ts';

/** Whether friends can be reached from here: in the desktop game, and in dev builds. The web edition does not offer it. */
export const canShare = (): boolean => Boolean(desktop?.online || import.meta.env?.DEV);

/** This player's own key (`cleanKey`), made once: a Hearthwild they come back to knows them by it. */
export function guestKey(store: { json<T>(key: string, fallback: T): T; set(key: string, value: string): void }): string {
  const kept = cleanKey(store.json<unknown>('guest', ''));
  if (kept) return kept;
  const key = [...crypto.getRandomValues(new Uint8Array(20))].map((n) => 'abcdefghijklmnopqrstuvwxyz012345'[n & 31]).join('');
  store.set('guest', JSON.stringify(key));
  return key;
}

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
  return `<div class="g-pause g-lobby" data-title-view="online"><p class="kicker">Up to four players</p>
    <h2 class="g-panel-title" id="g-panel-h">Play together</h2>
    <p>One opens a world and reads out its code. The others join with it.</p>
    <div class="g-lobby-row"><label>Your name <input type="text" class="g-lobby-name" data-online-name maxlength="18" autocomplete="off" spellcheck="false" value="${esc(name)}" placeholder="Name your wanderer"${name ? '' : ' data-autofocus'}></label></div>
    <div class="g-lobby-row"><button type="button" class="btn btn--primary" data-online-host${name ? ' data-autofocus' : ''}>Open my journey</button>
      <button type="button" class="btn" data-online-hearth>Open a Hearthwild world</button></div>
    <div class="g-lobby-row"><label>Code <input type="text" data-online-code maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K7QF2"></label>
      <button type="button" class="btn" data-online-join>Join</button></div>
    <p role="status" data-online-says></p>
    <p class="g-faint">In a friend's journey you are your own wanderer, and your souls, levels, armour and finds go home with you. In a friend's Hearthwild your bag and tools wait there for you.</p>
    <p class="g-faint">To connect you directly, the players' games learn each other's internet address, and so do the public services that introduce them (EMQX, HiveMQ and Cloudflare). Play with people you know.</p>
  </div><div class="g-actions"><button type="button" class="btn btn--sm" data-title-back>Back</button></div>`;
}
