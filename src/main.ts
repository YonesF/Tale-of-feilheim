/**
 * The page around the game: the title screen and its main menu, the stage the game mounts into,
 * and the achievement toasts. On the portfolio this was the Adventure Mode overlay
 * (src/scripts/adventure.ts); here the title screen takes the place of the website, so leaving
 * the game returns to it.
 */
import './styles/fonts.css';
import './styles/tokens.css';
import './generated/kit.css';
import './styles/base.css';
import './styles/kit.css';
import { art } from './generated/art.ts';
import { uiIconSprite } from './generated/ui-icons.ts';
import { unlock } from './scripts/achievements.ts';
import { sfx, wantAmbient } from './scripts/sound.ts';
import { applyMotionAttribute, getSettings, onSettingsChange } from './scripts/settings.ts';
import { desktop, dropReturnClick } from './scripts/desktop.ts';
import { initDisplay } from './scripts/display.ts';
import { wantMusic } from './scripts/music/player.ts';
import { store } from './scripts/storage.ts';
import { injectGameStyles, startAdventure } from './game/index.ts';
import { usePads } from './game/engine/gamepad.ts';
import { parseSeed } from './game/engine/rng.ts';
import { createCharacter } from './game/systems/creator.ts';
import { playOpening, type OpeningResult } from './game/systems/opening.ts';
import { loadOpening, saveOpening, shouldPlayOpening } from './game/systems/opening-state.ts';
import { loadOwnedCapes } from './game/systems/wardrobe.ts';
import { voiceMenus } from './game/systems/feel.ts';
import { wireKeyEditor } from './game/systems/key-editor.ts';
import { applySettingChange, renderSettings } from './game/systems/pause.ts';
import { createLocalStorageSaveStore, parseSave, startOver } from './game/systems/save.ts';
import { neverPlayed, renderCredits, renderNewGame, summarizeJourney, titleState, type TitleState } from './game/systems/title.ts';
import { setWanderer } from './title-scene/wanderer.ts';
import { DEFAULT_LOOK } from './game/data/looks.ts';
import { canShare, codeFrom, guestKey, nameWanderer, renderOnline } from './game/net/lobby.ts';
import { visit } from './game/net/guest.ts';
import type { Mode, PlayerInfo, Room, Welcome } from './game/net/room.ts';
import { mountTitleScene } from './title-scene/scene.ts';
import { focusables, moveFocus, stepControl, stepTabs, wireWidgets, type WidgetChange } from './game/systems/widgets.ts';
import type { HeroLook } from './game/data/looks.ts';

// Art URLs as CSS custom properties, e.g. var(--art-bonfire). Made absolute so
// they resolve the same from every stylesheet that uses them.
for (const [name, a] of Object.entries(art)) {
  document.documentElement.style.setProperty(`--art-${name}`, `url("${new URL(a.url, document.baseURI).href}")`);
}

// The reduced motion override from Settings (html[data-motion]); CSS falls back to the system setting.
applyMotionAttribute();
onSettingsChange(() => applyMotionAttribute());

// The resolution's frame around the whole game, and the Fullscreen switch kept true to the browser (T-083, D-061).
initDisplay(document.querySelector<HTMLElement>('[data-game-frame]')!);

// The desktop game's window hands the page the click that brings it to the front (T-130).
dropReturnClick();

// Ruins of Feilheim loops on the title screen. It waits for the first key or click, which browsers require before any sound.
wantMusic('menu');

// The pixel icons that the game's buttons and panels <use>.
document.body.insertAdjacentHTML(
  'afterbegin',
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${uiIconSprite}</svg>`,
);

const title = document.querySelector<HTMLElement>('[data-title]')!;
// The living scene behind the menu: days and seasons pass slowly over the castle (T-110).
try { mountTitleScene(title); } catch (e) { console.warn(e); }
const menu = title.querySelector<HTMLElement>('[data-title-menu]')!;
const startButton = menu.querySelector<HTMLButtonElement>('[data-start]')!;
const newGameButton = menu.querySelector<HTMLButtonElement>('[data-new-game]')!;
const saveLine = title.querySelector<HTMLElement>('[data-title-save]')!;
const shell = document.querySelector<HTMLElement>('#adventure')!;
const stage = shell.querySelector<HTMLElement>('[data-adv-stage]')!;
const spinner = shell.querySelector<HTMLElement>('[data-adv-loading]')!;
const spinnerHtml = spinner.innerHTML;

let stop: (() => void) | null = null;
let closeCreator: (() => void) | null = null;
let loading = false;
// Keep the chosen character for this visit even when private mode cannot persist a save.
let sessionLook: HeroLook | undefined;
let startedThisVisit = false;
// The opening film was shown this visit: once is enough, even when storage cannot keep yf:opening (T-082).
let openingSeenThisVisit = false;
let state: TitleState = { kind: 'none', summary: '' };
// Set while a gamepad press clicks a menu button, so the game starts with the pad's prompts.
let padPress = false;

/** Reading the menu's state must never migrate, back up or write a save. */
function readState(): TitleState {
  return titleState(createLocalStorageSaveStore().load());
}

/** Continue leads when there is a journey (or one played this visit without storage); else New game does. */
function refreshMenu(): void {
  const parsed = parseSave(createLocalStorageSaveStore().load());
  state = summarizeJourney(parsed);
  const hero = state.kind === 'saved' ? parsed.save.character : undefined;
  setWanderer(hero ? hero.look ?? DEFAULT_LOOK : sessionLook, hero?.armor);
  const journey = state.kind !== 'none' || startedThisVisit;
  startButton.textContent = journey ? 'Continue' : 'New game';
  newGameButton.hidden = !journey;
  // Each part keeps to one line: where the words need two, they break between parts.
  saveLine.replaceChildren(...state.summary.split(' · ').flatMap((part, i, parts) => {
    const span = document.createElement('span');
    // The dot stays with the part before it, so no line begins with one.
    span.textContent = i < parts.length - 1 ? `${part} ·` : part;
    return i ? [' ', span] : [span];
  }));
  saveLine.hidden = !state.summary;
}

function showStage(): void {
  closePanel(false);
  wantMusic(null);
  title.hidden = true;
  shell.hidden = false;
  spinner.innerHTML = spinnerHtml;
  spinner.hidden = false;
}

function loadFailed(err: unknown): void {
  console.error(err);
  spinner.innerHTML =
    '<p>The way is blocked — the game could not load.</p><button type="button" class="btn btn--sm" data-adv-fail>Back to the title</button>';
  spinner.querySelector('[data-adv-fail]')?.addEventListener('click', () => quit());
}

/**
 * The game itself. `look` reaches only a fresh save: the game rechecks, since another tab may have saved.
 * `isNew`: the creator's Begin, or a journey never played since, so the opening film plays first while it has not been
 * seen (T-082, D-060).
 */
async function play(viaPad: boolean, look?: HeroLook, isNew = false): Promise<void> {
  if (stop || loading) return;
  loading = true;
  showStage();
  sfx('open');
  let film: OpeningResult | null = null;
  try {
    if (shouldPlayOpening({ isNew, seen: loadOpening(store).prefs.seen, seenThisVisit: openingSeenThisVisit, forced: devOpening() })) {
      film = await watchOpening(viaPad, false);
      if (film) viaPad = film.usingPad;
    }
    const fresh = readState().kind === 'none';
    const chosen = fresh ? look ?? sessionLook : undefined;
    // The film ends on black and stays over the stage until the game below it is ready: its first frame is the cut.
    const opening = film && film.outcome !== 'failed' ? true : undefined;
    stop = await startAdventure(stage, { onExit: quit, usingPad: viaPad, seed: devSeed(), look: chosen, opening });
    sessionLook = chosen;
    startedThisVisit = true;
    spinner.hidden = true;
    unlock('awakened');
  } catch (err) {
    // The film's last seconds may have started the wind for a game that did not come.
    if (film) wantAmbient(false);
    loadFailed(err);
  } finally {
    // In finally, so a load error shows instead of the black.
    film?.remove();
    loading = false;
  }
}

/** The opening film over the stage's shell (T-082). It counts as seen unless nothing at all could be shown. */
async function watchOpening(viaPad: boolean, replay: boolean): Promise<OpeningResult | null> {
  try {
    const film = await playOpening(shell, { usingPad: viaPad, replay });
    if (film.outcome !== 'failed') {
      saveOpening(store, { seen: true });
      openingSeenThisVisit = true;
    }
    return film;
  } catch (err) {
    console.warn('Opening film: it could not be shown.', err);
    shell.querySelector('[data-opening]')?.remove();
    return null;
  }
}

/** "Watch the opening" on the title (T-082): the film over the title, then back to the menu with focus on the item. */
async function replayOpening(from: HTMLElement, viaPad: boolean): Promise<void> {
  if (stop || loading || closeCreator) return;
  loading = true;
  closePanel(false);
  wantMusic(null);
  title.hidden = true;
  shell.hidden = false;
  spinner.hidden = true;
  try {
    const film = await watchOpening(viaPad, true);
    film?.remove();
    if (film?.usingPad) document.documentElement.setAttribute('data-pad', '');
  } finally {
    shell.hidden = true;
    title.hidden = false;
    wantMusic('menu');
    loading = false;
    from.focus({ preventScroll: true });
  }
}

/**
 * "Start your adventure" (T-045). `replacing`: New game over a stored journey, which is set aside
 * as a backup only at Begin (`startOver`, D-037); Back keeps it untouched.
 */
async function create(viaPad: boolean, replacing: boolean): Promise<void> {
  if (stop || loading || closeCreator) return;
  loading = true;
  showStage();
  sfx('open');
  try {
    closeCreator = await createCharacter(stage, {
      usingPad: viaPad,
      ownedCapes: [...loadOwnedCapes()],
      onBack: () => {
        onlineAfterCreate = false;
        quit();
      },
      onBegin: (look, usingPad) => {
        closeCreator?.();
        closeCreator = null;
        // With nothing to replace, the game writes the new journey itself, after the film. The desktop game writes it here: a
        // graphics card lost during the film starts its page again (desktop/main.cjs), and the new wanderer would be gone.
        // Continue shows such a journey its film.
        // Taken once: a journey that could not be set aside must not send a later New game to the online panel.
        const online = onlineAfterCreate;
        onlineAfterCreate = false;
        if (!replacing && !desktop && !online) return void play(usingPad, look, true);
        const result = startOver(createLocalStorageSaveStore(), look);
        // Made for the online test: back to its panel with the new wanderer.
        if (online && result !== 'kept') {
          quit();
          return openOnline();
        }
        if (result === 'kept') return quit('Your journey could not be set aside safely, so nothing was changed.');
        // 'unwritable': there was nothing to replace and storage cannot write, so the look lives in memory.
        void play(usingPad, result === 'unwritable' ? look : undefined, true);
      },
    });
    spinner.hidden = true;
  } catch (err) {
    loadFailed(err);
  } finally {
    loading = false;
  }
}

/** Dev builds can replay a game from its seed with `?seed=123` (T-011, D-014); production builds always roll a new one. */
function devSeed(): number | undefined {
  if (!import.meta.env.DEV) return undefined;
  return parseSeed(new URLSearchParams(location.search).get('seed')) ?? undefined;
}

/** Dev builds can play the opening film before every start, Continue too, with `?opening=force` (T-082). */
function devOpening(): boolean {
  return import.meta.env.DEV && new URLSearchParams(location.search).get('opening') === 'force';
}

function quit(notice?: string): void {
  // Whatever brought you back, a creator opened for the online test is done with (BUG-036).
  onlineAfterCreate = false;
  closeCreator?.();
  closeCreator = null;
  stop?.();
  stop = null;
  stage.replaceChildren();
  shell.hidden = true;
  title.hidden = false;
  wantMusic('menu');
  sfx('close');
  refreshMenu();
  if (notice) saveLine.textContent = notice;
  saveLine.hidden = !saveLine.textContent;
  startButton.focus({ preventScroll: true });
}

// ── The menu's panels: Settings, Credits and the New game question ─────────────
// Built on open and removed on close, so the game's own panel (.g-panel, #g-panel-h) stays the only one.
let panel: HTMLElement | null = null;
/** The open "Start anew?" question was asked by Play together, so Start anew leads back to the online panel (SAVE-4). */
let panelForOnline = false;
let panelAbort: AbortController | null = null;
let panelFrom: HTMLElement | null = null;

function openPanel(html: string, from: HTMLElement): void {
  injectGameStyles();
  closePanel(false);
  // One still fading makes room: two of the same question must never stand in the page together.
  title.querySelectorAll('.title-panel.is-leaving').forEach((p) => p.remove());
  const abort = new AbortController();
  const { signal } = abort;
  const el = document.createElement('div');
  el.className = 'title-panel';
  el.dataset.titlePanel = '';
  el.innerHTML = `<div class="g-panel-frame frame frame--gold" role="dialog" aria-modal="true" aria-labelledby="g-panel-h">
    <div class="g-panel-body kit-scroll">${html}</div><div class="g-panel-foot" hidden></div></div>`;
  // The last action row stays visible below the scrolling body, as in the game's panels (D-033).
  const actions = el.querySelector<HTMLElement>('.g-panel-body > .g-actions:last-child');
  const foot = el.querySelector<HTMLElement>('.g-panel-foot')!;
  if (actions) {
    foot.append(actions);
    foot.hidden = false;
  }
  title.append(el);
  panel = el;
  panelAbort = abort;
  panelFrom = from;
  menu.inert = true;
  wireKeyEditor(el, signal);
  wireWidgets(el, signal, () => el.querySelector<HTMLElement>('.g-panel-frame'));
  el.addEventListener('g-change', (e) => applySettingChange((e as CustomEvent<WidgetChange>).detail), { signal });
  el.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('[data-title-back], [data-pause="back"]') || t === el) closePanel();
    else if (t.closest('[data-title-confirm]')) {
      const pad = viaPad();
      const online = panelForOnline;
      closePanel(false);
      onlineAfterCreate = online;
      void create(pad, true);
    }
  }, { signal });
  sfx('open');
  (el.querySelector<HTMLElement>('[data-autofocus]') ?? focusables(el)[0])?.focus({ preventScroll: true });
}

function closePanel(withSound = true): void {
  if (!panel) return;
  panelForOnline = false;
  panelAbort?.abort();
  panelAbort = null;
  // Closed at once for hands and readers; its picture fades in a few frames (T-175).
  const old = panel;
  delete old.dataset.titlePanel;
  old.inert = true;
  old.classList.add('is-leaving');
  window.setTimeout(() => old.remove(), withSound ? 130 : 0);
  panel = null;
  menu.inert = false;
  if (withSound) sfx('close');
  panelFrom?.focus({ preventScroll: true });
  panelFrom = null;
}

const viaPad = () => {
  const pad = padPress;
  padPress = false;
  return pad;
};

startButton.addEventListener('click', () => {
  const pad = viaPad();
  if (state.kind === 'none' && !startedThisVisit) void create(pad, false);
  else void play(pad, undefined, Boolean(desktop) && neverPlayed(createLocalStorageSaveStore().load()));
});
newGameButton.addEventListener('click', () => {
  viaPad();
  openPanel(renderNewGame(state), newGameButton);
});
menu.querySelector('[data-title-settings]')!.addEventListener('click', (e) => {
  viaPad();
  openPanel(renderSettings(getSettings(), 'sound', 'Tale of Feiliheim'), e.currentTarget as HTMLElement);
});
menu.querySelector('[data-title-opening]')!.addEventListener('click', (e) => {
  void replayOpening(e.currentTarget as HTMLElement, viaPad());
});
menu.querySelector('[data-title-credits]')!.addEventListener('click', (e) => {
  viaPad();
  openPanel(renderCredits(), e.currentTarget as HTMLElement);
});
// Playing together (T-143, T-180): in the desktop game, and in dev builds. The web edition does not offer it.
const onlineButton = menu.querySelector<HTMLButtonElement>('[data-title-online]')!;
onlineButton.hidden = !canShare();
let onlineAfterCreate = false;
onlineButton.addEventListener('click', () => {
  const pad = viaPad();
  // A journey from a newer version stays untouched, as Continue keeps it (SAVE-4).
  if (state.kind === 'newer') {
    saveLine.textContent = 'Play together needs a journey this version can read: yours was saved by a newer version.';
    saveLine.hidden = false;
    return;
  }
  // An unreadable one is replaced only after the same "Start anew?" question New game asks.
  if (state.kind === 'unreadable') {
    openPanel(renderNewGame(state), onlineButton);
    panelForOnline = true;
    return;
  }
  if (state.kind === 'none') {
    onlineAfterCreate = true;
    void create(pad, false);
    return;
  }
  openOnline();
});

function openOnline(): void {
  openPanel(renderOnline(parseSave(createLocalStorageSaveStore().load()).save.character.look?.name), onlineButton);
  const el = panel!;
  const say = (text: string) => {
    const line = el.querySelector<HTMLElement>('[data-online-says]');
    if (line) line.textContent = text;
  };
  const input = el.querySelector<HTMLInputElement>('[data-online-code]')!;
  let busy = false;
  const nameField = el.querySelector<HTMLInputElement>('[data-online-name]')!;
  const buttons = () => el.querySelectorAll<HTMLButtonElement>('[data-online-host], [data-online-hearth], [data-online-join]');
  /** `start` does what takes time, and gives what is left to do once the panel is still there to see it. */
  const go = async (start: () => Promise<{ room?: Room; play(): Promise<void> }>, doing: string) => {
    if (busy) return;
    // The name goes onto the wanderer for good, so it is asked for once.
    if (!nameWanderer(createLocalStorageSaveStore(), nameField.value)) {
      say('Give your wanderer a name first, so the others know who you are.');
      nameField.focus();
      return;
    }
    busy = true;
    buttons().forEach((b) => (b.disabled = true));
    say(doing);
    try {
      const { room, play } = await start();
      // The panel may have been closed while the others were being looked for.
      if (panel !== el) return room?.close();
      await play();
    } catch (err) {
      say(err instanceof Error ? err.message : 'That did not work. Try again.');
      buttons().forEach((b) => (b.disabled = false));
    }
    busy = false;
  };
  const save = () => parseSave(createLocalStorageSaveStore().load()).save;
  const startHost = async () => {
    const { hostRoom } = await import('./game/net/webrtc.ts');
    const room = await hostRoom(whoAmI());
    return { room, play: () => playOnline(room) };
  };
  // Whichever kind of world the code opens, it is entered.
  const startJoin = async () => {
    const { joinRoom } = await import('./game/net/webrtc.ts');
    const { room, world } = await joinRoom(codeFrom(input.value), whoAmI(), guestKey(store));
    return { room, play: () => (room.mode === 'hearth' ? playHearth({ join: { room, world } }) : playOnline(room, visit(save(), world))) };
  };
  const join = () => {
    if (codeFrom(input.value).length < 5) return say('A code has five letters and numbers.');
    void go(startJoin, 'Looking for that world…');
  };
  el.querySelector('[data-online-host]')!.addEventListener('click', () => void go(startHost, 'Opening your world…'));
  // Which of your worlds is chosen in the Hearthwild's own list, and opened as you go in.
  el.querySelector('[data-online-hearth]')!.addEventListener('click', () => void go(() => Promise.resolve({ play: () => playHearth({ share: true }) }), 'Opening the Hearthwild…'));
  el.querySelector('[data-online-join]')!.addEventListener('click', join);
  input.addEventListener('input', () => {
    input.value = codeFrom(input.value);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') join();
  });
  nameField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') (input.value ? input : el.querySelector<HTMLElement>('[data-online-host]')!).focus();
  });
}

/** This player, as the others are told of them. */
function whoAmI(): PlayerInfo {
  const c = parseSave(createLocalStorageSaveStore().load()).save.character;
  return { name: c.look?.name ?? '', look: c.look ?? DEFAULT_LOOK, armor: c.armor ?? null };
}

/** `raw`: the save a guest plays on; a host plays their own journey. */
async function playOnline(room: Room, raw?: string): Promise<void> {
  if (stop || loading) return room.close();
  loading = true;
  showStage();
  sfx('open');
  try {
    stop = await startAdventure(stage, { onExit: quit, seed: devSeed(), online: { room, ...(raw === undefined ? {} : { raw }) } });
    spinner.hidden = true;
  } catch (err) {
    room.close();
    loadFailed(err);
  } finally {
    loading = false;
  }
}

/** Opens a room of this kind. The code that reaches other players is loaded only now. */
const hostMode = async (mode: Mode, me: PlayerInfo): Promise<Room> => (await import('./game/net/webrtc.ts')).hostRoom(me, mode);

// The Hearthwild (T-176, D-145): the sandbox, loaded only when it is chosen. It reads the wanderer's look and nothing else
// of the journey, and keeps its worlds in a database of its own.
menu.querySelector('[data-title-hearth]')!.addEventListener('click', () => {
  viaPad();
  void playHearth();
});

async function playHearth(together: { share?: boolean; join?: { room: Room; world: Welcome } } = {}): Promise<void> {
  if (stop || loading) return together.join?.room.close();
  loading = true;
  showStage();
  sfx('open');
  try {
    const { openHearth } = await import('./game/hearth/index.ts');
    const parsed = parseSave(createLocalStorageSaveStore().load());
    const look = parsed.save.character.look ?? sessionLook ?? DEFAULT_LOOK;
    stop = await openHearth(stage, {
      look,
      onExit: () => quit(),
      ...(desktop ? { onQuit: () => desktop?.quit() } : {}),
      ...(canShare() ? { company: { me: whoAmI(), share: together.share === true, open: hostMode } } : {}),
      ...(together.join ? { join: together.join } : {}),
    });
    spinner.hidden = true;
  } catch (err) {
    together.join?.room.close();
    loadFailed(err);
  } finally {
    loading = false;
  }
}

// The desktop game is left from its own menu (T-130); in a browser the tab is simply closed.
if (desktop) {
  const leave = document.createElement('button');
  leave.type = 'button';
  leave.className = 'btn';
  leave.dataset.titleQuit = '';
  leave.textContent = 'Quit';
  leave.addEventListener('click', () => desktop?.quit());
  menu.append(leave);
}
voiceMenus(title);
// The keyboard walks the menu with the arrows, and Esc closes a panel.
title.addEventListener('keydown', (e) => {
  document.documentElement.removeAttribute('data-pad');
  if (e.key === 'Escape' && panel) {
    e.preventDefault();
    closePanel();
  } else if (!panel && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault();
    moveFocus(menu, e.key === 'ArrowDown' ? 1 : -1);
  }
});
title.addEventListener('pointerdown', () => document.documentElement.removeAttribute('data-pad'));

function padClick(el: HTMLElement | null | undefined): void {
  if (!el) return;
  padPress = true;
  el.click();
  padPress = false;
}

refreshMenu();

// A gamepad on the title (T-010, D-035): the d-pad walks the menu, A chooses, Menu continues, B closes
// a panel, and A leaves the load error. While the game or the creator runs it hears the pads itself,
// since only the newest listener does.
usePads(new AbortController().signal, (f) => {
  if (title.hidden) {
    if (f.pressed.has('a')) spinner.querySelector<HTMLButtonElement>('[data-adv-fail]')?.click();
    return;
  }
  if (f.used) document.documentElement.setAttribute('data-pad', '');
  const scope = panel ?? menu;
  const active = document.activeElement;
  const at = active instanceof HTMLElement && scope.contains(active) ? active : null;
  if (panel) {
    if (f.pressed.has('b')) return closePanel();
    if (f.pressed.has('lb') || f.pressed.has('rb')) stepTabs(panel, f.pressed.has('lb') ? -1 : 1);
  } else if (f.pressed.has('menu')) return padClick(startButton);
  if (f.pressed.has('a')) return padClick(at ?? (panel ? null : startButton));
  if (f.nav) {
    const dir = f.nav === 'down' || f.nav === 'right' ? 1 : -1;
    if (at && (f.nav === 'left' || f.nav === 'right')) stepControl(at, dir);
    else moveFocus(scope, dir);
  }
});
