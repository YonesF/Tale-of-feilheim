/**
 * The title screen's main menu (T-047, D-037): Continue · New game · Settings · Credits, in place of
 * the single Begin button. Save slots wait for M2. Reading the menu's state only parses the stored
 * text: it never migrates, backs up or writes. New game writes through `startOver()` in save.ts.
 */
import { desktop } from '../../scripts/desktop.ts';
import { DEFAULT_LOOK, heroClass } from '../data/looks.ts';
import { parseSave } from './save.ts';
import { esc } from './widgets.ts';

/** What the stored journey is: none yet, a readable one, one from a newer build, or unreadable text. */
export type JourneyKind = 'none' | 'saved' | 'newer' | 'unreadable';

export interface TitleState {
  kind: JourneyKind;
  /** One line under Continue: the class, souls, relics and the day it was last saved; or why it is special. */
  summary: string;
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function titleState(raw: string | null): TitleState {
  return summarizeJourney(parseSave(raw));
}

export function summarizeJourney(r: ReturnType<typeof parseSave>): TitleState {
  if (r.status === 'fresh') return { kind: 'none', summary: '' };
  if (r.status === 'newer-version') return { kind: 'newer', summary: 'Saved by a newer version of the game: it opens read-only.' };
  if (r.status === 'corrupted') return { kind: 'unreadable', summary: 'This save cannot be read. Continue keeps a copy and starts afresh.' };
  const { character, updatedAt } = r.save;
  const parts = [heroClass(character.look?.cls ?? DEFAULT_LOOK.cls).name, plural(character.souls, 'soul', 'souls')];
  if (character.relics.length) parts.push(plural(character.relics.length, 'relic', 'relics'));
  const when = Date.parse(updatedAt);
  if (Number.isFinite(when)) parts.push(DAY.format(when));
  return { kind: 'saved', summary: parts.join(' · ') };
}

/** Whether the stored journey still is as Begin left it: the game changes the second date with every save it makes. */
export function neverPlayed(raw: string | null): boolean {
  const { status, save } = parseSave(raw);
  return status === 'ok' && save.createdAt === save.updatedAt;
}

const head = (kicker: string, title: string) =>
  `<p class="kicker">${esc(kicker)}</p><h2 class="g-panel-title" id="g-panel-h">${esc(title)}</h2>`;

/** New game over a stored journey: nothing changes until Begin on the creator. Keeping it is the default. */
export function renderNewGame(state: TitleState): string {
  const which = state.kind === 'saved' ? ` (${esc(state.summary)})` : '';
  return `<div class="g-pause" data-title-view="new-game">${head('A new journey', 'Start anew?')}
    <p>A new wanderer replaces your current journey${which}. Nothing changes until you press Begin on the next screen.</p>
    <p class="g-faint">A copy of the old journey is kept in ${desktop ? 'your saves folder' : "this browser's storage"}. Achievements and settings stay.</p>
  </div><div class="g-actions"><button type="button" class="btn btn--sm" data-title-back data-autofocus>Keep my journey</button><button type="button" class="btn btn--sm btn--primary" data-title-confirm>Start anew</button></div>`;
}

/** The fonts by others the game ships; Oathstone is its own and needs no credit (public/licenses/README.txt, ASSET_MANAGEMENT.md). */
export const FONT_CREDITS = [
  { name: 'Jersey 10', by: 'The Soft Type Project Authors', licence: 'SIL Open Font License 1.1' },
  { name: 'Alegreya Sans', by: 'The Alegreya Sans Project Authors', licence: 'SIL Open Font License 1.1' },
  { name: 'Pixel Operator', by: 'Jayvee Enaguas (HarvettFox96)', licence: 'Creative Commons Zero (CC0) 1.0' },
] as const;

/**
 * The works by others inside the opening film (T-082, D-060), as public/licenses/README.txt and ASSET_MANAGEMENT.md
 * record them; the film's own credits are cinematics/fall-of-the-golden-crown/CREDITS.
 */
export const FILM_CREDITS = [
  { part: 'Narration', work: 'an AI-generated voice made with Gemini 3.8 Flash TTS', by: 'Google', licence: 'Gemini API terms' },
  { part: 'Score samples', work: 'VSCO 2 CE and VCSL', by: 'Versilian Studios', licence: 'Creative Commons Zero (CC0) 1.0' },
  { part: 'Title type', work: 'IM FELL English', by: 'Igino Marini', licence: 'SIL Open Font License 1.1' },
] as const;

/** The desktop game's window, told on a line there already is so the list still fits; its licence texts lie beside the game (T-130). */
const WINDOW_CREDIT = desktop ? '; the window is <strong>Electron</strong> by the Electron contributors · MIT License' : '';

export function renderCredits(): string {
  const fonts = FONT_CREDITS.map((f) => `<dd><strong>${esc(f.name)}</strong> by ${esc(f.by)} · ${esc(f.licence)}</dd>`).join('');
  const film = FILM_CREDITS.map((f) => `<dd>${esc(f.part)}: <strong>${esc(f.work)}</strong> by ${esc(f.by)} · ${esc(f.licence)}</dd>`).join('');
  return `<div class="g-pause" data-title-view="credits">${head('Tale of Feiliheim', 'Credits')}
    <dl class="title-credits">
      <dt>A game by</dt><dd>Yones Feili</dd>
      <dt>Code, pixel art and sound</dt><dd>Made in this project${WINDOW_CREDIT}</dd>
      <dt>Fonts</dt>${fonts}
      <dt>Opening film</dt><dd>Made in this project with the Lemo-Opuscar library and AI-generated pictures (OpenAI)</dd>${film}
    </dl>
    <p class="g-faint">The licence texts ship with the game in <a href="licenses/README.txt" target="_blank" rel="noopener">licenses/</a>.</p>
    <p class="g-faint">© 2026 Yones Feili. All rights reserved.</p>
  </div><div class="g-actions"><button type="button" class="btn btn--sm" data-title-back data-autofocus>Back</button></div>`;
}
