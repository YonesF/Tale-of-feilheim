/**
 * Tests for the game's side of its desktop window (T-130, D-110): with a bridge on `window.feilheim`, saves go to files,
 * fullscreen is the window's, and nothing meant for another window reaches the game. The bridge must be there before the
 * modules load, so this file plays the desktop game from its first line; every other test file plays the browser.
 */
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { DesktopBridge } from '../src/scripts/desktop.ts';

const files = new Map<string, string>([['yf:sound', 'off']]);
const asked: string[] = [];
const told: Array<() => void> = [];
let refuses: (key: string) => boolean = () => false;
let full = false;
let inFront = true;
let coarse = false;

const bridge: DesktopBridge = {
  saved: Object.fromEntries(files),
  write(key, text) {
    if (refuses(key)) return false;
    files.set(key, text);
    return true;
  },
  remove: (key) => void files.delete(key),
  isFullscreen: () => full,
  setFullscreen: (on) => void asked.push(`fullscreen ${on}`),
  onFullscreen: (changed) => void told.push(changed),
  quit: () => void asked.push('quit'),
};
Object.assign(globalThis, {
  feilheim: bridge,
  window: { matchMedia: () => ({ matches: coarse }), ontouchstart: null },
  document: { hasFocus: () => inFront, querySelectorAll: () => [] },
});

const { desktop, dropReturnClick, fileStorage, isAway, savedFiles, touchButtons } = await import('../src/scripts/desktop.ts');
const { store } = await import('../src/scripts/storage.ts');
const { SAVE_BACKUP_REPLACED_PREFIX, SAVE_BACKUP_V2_KEY, SAVE_KEY, SaveManager, createLocalStorageSaveStore, pruneBackups, startOver } = await import(
  '../src/game/systems/save.ts'
);
const { fullscreenState, initDisplay, setFullscreen } = await import('../src/scripts/display.ts');
const { usePads } = await import('../src/game/engine/gamepad.ts');
const { neverPlayed, renderCredits, renderNewGame } = await import('../src/game/systems/title.ts');

beforeEach(() => {
  refuses = () => false;
  full = false;
  asked.length = 0;
});

test('a setting is read from the files and written to them', () => {
  assert.equal(desktop, bridge);
  assert.equal(store.get('sound'), 'off');
  store.set('sound', 'on');
  assert.equal(files.get('yf:sound'), 'on');
  store.set('settings', '{"shake":false}');
  assert.deepEqual(store.json('settings', null), { shake: false });
  store.remove('settings');
  assert.equal(files.has('yf:settings'), false);
  assert.equal(store.get('settings'), null);
});

test('a text the disk has not taken yet is read back, as the window keeps it, but a copy of a journey is not', () => {
  refuses = () => true;
  assert.throws(() => savedFiles!.setItem('yf:capes', '["ember"]'), 'the game hears that it is not safe yet');
  assert.equal(store.get('capes'), '["ember"]', 'or the next cape would be written over the first');
  assert.throws(() => savedFiles!.setItem(SAVE_BACKUP_V2_KEY, '{}'));
  assert.equal(savedFiles!.getItem(SAVE_BACKUP_V2_KEY), null);
  refuses = () => false;
  savedFiles!.setItem(SAVE_BACKUP_V2_KEY, '{}');
  assert.equal(savedFiles!.getItem(SAVE_BACKUP_V2_KEY), '{}');
  for (const key of ['yf:capes', SAVE_BACKUP_V2_KEY]) savedFiles!.removeItem!(key);
});

const look = { cls: 'blade', hair: 'cropped', hairColour: 'ash', skin: 'fair', face: 'plain', cape: 'none', helm: false } as const;

test('a journey that was left during the film still has its film to come, until the game has saved it once', () => {
  const saves = createLocalStorageSaveStore();
  assert.equal(neverPlayed(saves.load()), false, 'no journey');
  assert.equal(startOver(saves, look, '2026-12-15T09:00:00.000Z'), 'started');
  assert.equal(neverPlayed(saves.load()), true);
  const game = new SaveManager(saves);
  assert.equal(neverPlayed(saves.load()), true, 'opening it changes nothing');
  game.markDirty();
  assert.equal(game.flush(), true);
  assert.equal(neverPlayed(saves.load()), false);
  assert.equal(neverPlayed('{"version":0,"souls":3}'), false, 'a save from before there were dates');
  assert.equal(neverPlayed('{not json'), false);
  savedFiles!.removeItem!(SAVE_KEY);
});

test('New game keeps the old journey as a file of its own, and is refused when that cannot be written', () => {
  const saves = createLocalStorageSaveStore();
  assert.equal(startOver(saves, look, '2026-12-15T10:00:00.000Z'), 'started');
  const first = files.get(SAVE_KEY);
  assert.ok(first);
  refuses = (key) => key.startsWith(SAVE_BACKUP_REPLACED_PREFIX);
  assert.equal(startOver(saves, look, '2026-12-15T11:00:00.000Z'), 'kept');
  assert.equal(files.get(SAVE_KEY), first);
  refuses = () => false;
  for (const hour of [12, 13, 14, 15, 16]) assert.equal(startOver(saves, look, `2026-12-15T${hour}:00:00.000Z`), 'started');
  // Old copies are found by walking the files' names, so the walk must work here too.
  assert.equal([...files.keys()].filter((key) => key.startsWith(SAVE_BACKUP_REPLACED_PREFIX)).length, 3);
});

test('the files walk like localStorage: by number, and every one of them', () => {
  const held = fileStorage({ ...bridge, saved: { 'yf:a': '1', 'yf:b': '2' } });
  assert.equal(held.length, 2);
  assert.deepEqual([held.key!(0), held.key!(1), held.key!(2)], ['yf:a', 'yf:b', null]);
  assert.equal(held.getItem('yf:c'), null);
  assert.equal(pruneBackups(held, 'yf:'), 0);
});

test('the fullscreen switch asks the window, and shows what the window says', () => {
  assert.equal(fullscreenState(), 'off');
  setFullscreen(true);
  assert.deepEqual(asked, ['fullscreen true']);
  assert.equal(fullscreenState(), 'off', 'nothing has changed until the window has');
  full = true;
  assert.equal(fullscreenState(), 'on');
  setFullscreen(true);
  assert.deepEqual(asked, ['fullscreen true'], 'it already is');
  setFullscreen(false);
  assert.deepEqual(asked, ['fullscreen true', 'fullscreen false']);
});

test('F11 and Alt+Enter fill the screen and leave it again, and the switch in Settings follows the window', () => {
  const shown: string[] = [];
  const keys: Array<(e: unknown) => void> = [];
  const knob = { setAttribute: (name: string, value: string) => shown.push(`${name} ${value}`), removeAttribute() {}, querySelector: () => null, closest: () => null };
  Object.assign(document, { documentElement: { dataset: {} }, addEventListener() {}, querySelectorAll: () => [knob] });
  Object.assign(window, { addEventListener: (type: string, listener: (e: unknown) => void) => type === 'keydown' && keys.push(listener) });
  initDisplay({ style: { removeProperty() {} } } as unknown as HTMLElement);
  /** Whether the game gets to hear of the key as well. */
  const heard = (key: string, more: object = {}): boolean => {
    let passed = true;
    for (const listener of keys) listener({ key, ...more, preventDefault() {}, stopImmediatePropagation: () => (passed = false) });
    return passed;
  };
  const turns = (on: boolean) => {
    full = on;
    for (const changed of told) changed();
  };
  assert.equal(heard('F11'), false);
  assert.equal(heard('F11', { repeat: true }), false);
  assert.deepEqual(asked.splice(0), ['fullscreen true'], 'once, however long it is held');
  turns(true);
  assert.equal(heard('Enter', { altKey: true }), false);
  assert.equal(heard('Enter', { repeat: true }), false, 'Alt was let go first, and Enter would press the button in focus');
  assert.deepEqual(asked.splice(0), ['fullscreen false']);
  turns(false);
  assert.deepEqual(shown, ['aria-checked true', 'aria-checked false']);
  for (const [key, more] of [['Enter', {}], ['Enter', { altKey: true, ctrlKey: true }], ['F10', {}]] as const) assert.equal(heard(key, more), true);
  assert.deepEqual(asked, []);
});

test('the game is away while another window is in front, or its own is out of sight', () => {
  inFront = false;
  assert.equal(isAway(), true);
  inFront = true;
  assert.equal(isAway(), false);
  Object.assign(document, { hidden: true });
  assert.equal(isAway(), true, 'out of sight, whatever the page thinks of its focus');
  Object.assign(document, { hidden: false });
});

test('the click that brings the game to the front presses nothing but Resume, and the next one does', (t) => {
  const listeners = new Map<string, (e: unknown) => void>();
  Object.assign(window, { addEventListener: (type: string, listener: (e: unknown) => void) => void listeners.set(type, listener) });
  let now = 5000;
  t.mock.method(performance, 'now', () => now);
  dropReturnClick();
  /** Whether the page gets to hear of it. `detail` counts a mouse's clicks; Enter and the game's own have none. */
  const heard = (type: string, detail = 1, button = '[data-pause="quit"]'): boolean => {
    let passed = true;
    const target = { closest: (selector: string) => (selector.split(', ').includes(button) ? target : null) };
    listeners.get(type)!({ detail, target, preventDefault() {}, stopImmediatePropagation: () => (passed = false) });
    return passed;
  };
  assert.deepEqual([heard('pointerdown'), heard('click')], [true, true]);
  listeners.get('focus')!({});
  now += 5;
  for (const resume of ['[data-pause="resume"]', '[data-op="resume"]'])
    assert.deepEqual([heard('pointerdown', 1, resume), heard('click', 1, resume)], [true, true], 'what they came for, in the menu and over the film');
  assert.equal(heard('pointerdown'), false);
  now += 900;
  assert.equal(heard('click'), false, 'the same press, however long the button was held');
  assert.equal(heard('click', 0), true, 'Enter, or the gamepad');
  assert.deepEqual([heard('pointerdown'), heard('click')], [true, true]);
});

test('the pad is not heard while another window is in front, and a button still held on the way back is no press', () => {
  const frames: FrameRequestCallback[] = [];
  let down = false;
  const pad = () => ({ connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down && i === 0, value: down && i === 0 ? 1 : 0 })) });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { getGamepads: () => [pad()] } });
  Object.assign(globalThis, { requestAnimationFrame: (cb: FrameRequestCallback) => frames.push(cb) });
  let turned = () => {};
  let fronted = () => {};
  Object.assign(window, { addEventListener: (type: string, listener: () => void) => type === 'focus' && (fronted = listener) });
  Object.assign(document, { addEventListener: (type: string, listener: () => void) => type === 'visibilitychange' && (turned = listener) });
  let now = 0;
  let heard = 0;
  let presses: string[] = [];
  const play = new AbortController();
  usePads(play.signal, (f) => (heard++, presses.push(...f.pressed)));
  /** What is pressed in the next `ms`, as the game hears it. */
  const hears = (ms: number): string[] => {
    presses = [];
    for (const end = now + ms; now < end; ) frames.splice(0).forEach((cb) => cb((now += 16)));
    return presses;
  };
  const press = (ms: number): string[] => {
    down = false;
    hears(32);
    down = true;
    return hears(ms);
  };
  assert.deepEqual(press(32), ['a']);
  inFront = false;
  heard = 0;
  assert.deepEqual(press(500), [], 'the other window’s');
  assert.equal(heard, 0);
  inFront = true;
  assert.deepEqual(hears(500), [], 'held since before the way back');
  assert.ok(heard > 0);
  assert.deepEqual(press(32), ['a']);
  // A game that stutters has not been left…
  down = false;
  hears(32);
  now += 5000;
  down = true;
  assert.deepEqual(hears(500), ['a'], 'a press after a long frame counts');
  // …but out of sight the page stands still and sees nothing of the pad.
  down = false;
  hears(32);
  turned();
  now += 5000;
  turned();
  down = true;
  assert.deepEqual(hears(500), [], 'pressed while the window was out of sight');
  assert.deepEqual(press(32), ['a']);
  // A window that is put away stands still too, and the page may hear of that only when it is back.
  down = false;
  hears(500);
  now += 5000;
  fronted();
  down = true;
  assert.deepEqual(hears(500), [], 'pressed while the window was put away');
  assert.deepEqual(press(32), ['a']);
  // The button that brings the window back goes down in the very moment it comes.
  inFront = false;
  down = false;
  hears(500);
  inFront = true;
  down = true;
  assert.deepEqual(hears(500), [], 'the press that brought the window back');
  play.abort();
});

test('the touch buttons show only where touch is the main way to point', () => {
  coarse = false;
  assert.equal(touchButtons(), false, 'a laptop with a touch screen keeps its keys');
  coarse = true;
  assert.equal(touchButtons(), true);
});

test('the menus speak of a saves folder and name what the window is made of', () => {
  const asks = renderNewGame({ kind: 'saved', summary: 'Wanderer' } as Parameters<typeof renderNewGame>[0]);
  assert.match(asks, /your saves folder/);
  assert.ok(!/browser/.test(asks));
  const credits = renderCredits();
  assert.match(credits, /<strong>Electron<\/strong>/);
  assert.equal(credits.match(/<dt>/g)!.length, 4, 'no line of its own: the list just fits a window of 1280 × 720');
});
