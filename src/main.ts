/**
 * The page around the game: a title screen, the stage the game mounts into,
 * and the achievement toasts. On the portfolio this was the Adventure Mode
 * overlay (src/scripts/adventure.ts); here the title screen takes the place
 * of the website, so leaving the game returns to it.
 */
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import { art } from './generated/art.ts';
import { uiIconSprite } from './generated/ui-icons.ts';
import { unlock } from './scripts/achievements.ts';
import { sfx } from './scripts/sound.ts';
import { applyMotionAttribute, onSettingsChange } from './scripts/settings.ts';
import { startAdventure } from './game/index.ts';
import { usePads } from './game/engine/gamepad.ts';
import { parseSeed } from './game/engine/rng.ts';
import { createCharacter } from './game/systems/creator.ts';
import { createLocalStorageSaveStore, parseSave } from './game/systems/save.ts';
import type { HeroLook } from './game/data/looks.ts';

// Art URLs as CSS custom properties, e.g. var(--art-bonfire). Made absolute so
// they resolve the same from every stylesheet that uses them.
for (const [name, a] of Object.entries(art)) {
  document.documentElement.style.setProperty(`--art-${name}`, `url("${new URL(a.url, document.baseURI).href}")`);
}

// The reduced motion override from Settings (html[data-motion]); CSS falls back to the system setting.
applyMotionAttribute();
onSettingsChange(() => applyMotionAttribute());

// The pixel icons that the game's buttons and panels <use>.
document.body.insertAdjacentHTML(
  'afterbegin',
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${uiIconSprite}</svg>`,
);

const title = document.querySelector<HTMLElement>('[data-title]')!;
const startButton = title.querySelector<HTMLButtonElement>('[data-start]')!;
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

/** Reading the start route must never migrate, back up or write a save before Begin. */
function freshAdventure(): boolean {
  return parseSave(createLocalStorageSaveStore().load()).status === 'fresh';
}

/** `viaPad`: Begin was pressed on a gamepad, so the game's prompts start with its buttons. */
async function start(viaPad = false, chosenLook?: HeroLook): Promise<void> {
  if (stop || loading || closeCreator) return;
  loading = true;
  title.hidden = true;
  shell.hidden = false;
  spinner.innerHTML = spinnerHtml;
  spinner.hidden = false;
  sfx('open');
  try {
    if (!chosenLook && !startedThisVisit && freshAdventure()) {
      closeCreator = await createCharacter(stage, {
        usingPad: viaPad,
        onBack: quit,
        onBegin: (look, usingPad) => {
          closeCreator?.();
          closeCreator = null;
          void start(usingPad, look);
        },
      });
      spinner.hidden = true;
      return;
    }
    // Recheck at Begin: another tab may have created a save while this screen was open.
    const look = freshAdventure() ? chosenLook ?? sessionLook : undefined;
    stop = await startAdventure(stage, { onExit: quit, usingPad: viaPad, seed: devSeed(), look });
    sessionLook = look;
    startedThisVisit = true;
    spinner.hidden = true;
    unlock('awakened');
  } catch (err) {
    console.error(err);
    spinner.innerHTML =
      '<p>The way is blocked — the game could not load.</p><button type="button" class="btn btn--sm" data-adv-fail>Back to the title</button>';
    spinner.querySelector('[data-adv-fail]')?.addEventListener('click', () => quit());
  } finally {
    loading = false;
  }
}

/** Dev builds can replay a game from its seed with `?seed=123` (T-011, D-014); production builds always roll a new one. */
function devSeed(): number | undefined {
  if (!import.meta.env.DEV) return undefined;
  return parseSeed(new URLSearchParams(location.search).get('seed')) ?? undefined;
}

function quit(): void {
  closeCreator?.();
  closeCreator = null;
  stop?.();
  stop = null;
  stage.replaceChildren();
  shell.hidden = true;
  title.hidden = false;
  sfx('close');
  startButton.focus({ preventScroll: true });
}

startButton.addEventListener('click', () => void start());

// A gamepad: A or Menu begins, and A leaves the load error (T-010, D-035). While the game runs it
// hears the pads itself, since only the newest listener does.
usePads(new AbortController().signal, (f) => {
  if (!f.pressed.has('a') && !f.pressed.has('menu')) return;
  if (!title.hidden) void start(true);
  else spinner.querySelector<HTMLButtonElement>('[data-adv-fail]')?.click();
});
