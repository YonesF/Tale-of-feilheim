/**
 * The desktop game's window, as the page sees it (T-130, D-110). desktop/preload.cjs puts a bridge on `window.feilheim`
 * before the page runs. A browser has none: there `desktop` is null, and everything stays as the web edition has it.
 */
import type { StorageLike } from '../game/systems/save.ts';

/** What desktop/preload.cjs offers. desktop/main.cjs answers each call. */
export interface DesktopBridge {
  /** The text of every save file by its key (`yf:…`), read before the page ran. */
  readonly saved: Readonly<Record<string, string>>;
  /**
   * Keeps a text. A new file is on the disk once this returns true, and a known one follows within moments. False: the disk
   * would not take the new file yet. The window goes on trying, and asks before it closes without it.
   */
  write(key: string, text: string): boolean;
  remove(key: string): void;
  isFullscreen(): boolean;
  setFullscreen(on: boolean): void;
  /** Calls `changed` after every move into or out of fullscreen, the game's own and F11's. */
  onFullscreen(changed: () => void): void;
  quit(): void;
  /** The window lets the game reach the other players of a shared world (T-143). Windows made before that lack both. */
  readonly online?: boolean;
  /** A shared world goes on while another window is in front. */
  setShared?(on: boolean): void;
}

/** The bridge, or null in a browser. */
export const desktop: DesktopBridge | null = (globalThis as { feilheim?: DesktopBridge }).feilheim ?? null;

/**
 * localStorage's shape over the save files. Like localStorage, it throws when a text is not safely kept. The window holds on
 * to that text all the same, so it is read back here too: a game that found nothing would write something else over it.
 * Only a journey's copy must be on the disk to be found, because the game takes one that is there for proof (save.ts).
 */
export function fileStorage(bridge: DesktopBridge): StorageLike {
  const held = new Map(Object.entries(bridge.saved));
  return {
    get length() {
      return held.size;
    },
    key: (i) => [...held.keys()][i] ?? null,
    getItem: (key) => held.get(key) ?? null,
    setItem(key, text) {
      const kept = bridge.write(key, text);
      if (kept || !key.includes(':backup:')) held.set(key, text);
      if (!kept) throw new Error('The save file is not on the disk yet.');
    },
    removeItem(key) {
      if (held.delete(key)) bridge.remove(key);
    },
  };
}

/** The desktop game's save files, or null in a browser, which keeps everything in localStorage. */
export const savedFiles: StorageLike | null = desktop && fileStorage(desktop);

/** Whether another window is in front of the desktop game, or its own is out of sight. Never true in a browser. */
export const isAway = (): boolean => desktop !== null && (document.hidden || !document.hasFocus());

/** How long after the window comes to the front a press is still the one that brought it there (ms). */
const RETURN_PRESS = 200;
/** What whoever comes back is most likely after, in the pause menu and over the film. It costs nothing, so the first click counts. */
const RESUME = '[data-pause="resume"], [data-op="resume"]';

/**
 * Lets go of the click that brings the desktop game back to the front. Windows hands it on to the page, where it would
 * press whatever lies under the pointer: in the pause menu, which opened by itself, that may be Quit to desktop.
 */
export function dropReturnClick(): void {
  if (!desktop) return;
  let back = -Infinity;
  let returning = false;
  const drop = (e: Event) => {
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('focus', () => (back = performance.now()));
  window.addEventListener(
    'pointerdown',
    (e) => {
      returning = performance.now() - back < RETURN_PRESS && !(e.target as Element).closest(RESUME);
      if (returning) drop(e);
    },
    true,
  );
  // A click without a count is not the mouse's: Enter made it, or the game did for a gamepad.
  window.addEventListener('click', (e) => void (returning && e.detail > 0 && drop(e)), true);
}

/**
 * Whether the touch buttons belong on the screen. A browser shows them wherever touch works. The desktop game shows them
 * only where touch is the main way to point, so a laptop with a touch screen keeps its keys.
 */
export const touchButtons = (): boolean =>
  window.matchMedia('(pointer: coarse)').matches || (!desktop && 'ontouchstart' in window);
