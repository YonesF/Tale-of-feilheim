/**
 * Capes bought with souls (T-046, D-038). The Cloakwright's stall in Feilheim sells the five capes of `CAPES`; one
 * press buys an affordable cape and wears it, and an owned cape is worn or swapped for free.
 *
 * Owned capes belong to the player, not the journey: they live in their own key (`yf:capes`), so a New game keeps
 * them (the creator offers them) while the souls that paid for them start again from nothing. "No cape" is always
 * owned. Junk in the key is dropped id by id, and a key that cannot be written keeps the capes for this visit only.
 */
import { store } from '../../scripts/storage.ts';
import { CAPES, type CapeOption, type HeroLook } from '../data/looks.ts';
import type { Armor } from '../data/armor.ts';
import { drawLook, recolouredSheet } from './look.ts';
import { esc } from './widgets.ts';

export const CAPES_KEY = 'capes';

/** The two calls of `store` that capes use, so tests can pass a map. */
export interface CapeStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

/** The capes owned: always "No cape", plus every known id in the key. */
export function loadOwnedCapes(s: CapeStore = store): Set<string> {
  const owned = new Set<string>(['none']);
  let raw: unknown = null;
  try {
    raw = JSON.parse(s.get(CAPES_KEY) ?? '[]');
  } catch {
    raw = null;
  }
  if (Array.isArray(raw)) for (const id of raw) if (typeof id === 'string' && CAPES.some((c) => c.id === id)) owned.add(id);
  return owned;
}

/** Writes the owned capes in `CAPES` order, without "No cape". */
export function saveOwnedCapes(owned: ReadonlySet<string>, s: CapeStore = store): void {
  s.set(CAPES_KEY, JSON.stringify(CAPES.filter((c) => c.id !== 'none' && owned.has(c.id)).map((c) => c.id)));
}

export type CapeState = 'worn' | 'owned' | 'buy' | 'poor';

export interface CapeRow {
  cape: CapeOption;
  state: CapeState;
}

/** Every cape with what pressing it would do now. */
export function capeRows(owned: ReadonlySet<string>, souls: number, worn: string): CapeRow[] {
  return CAPES.map((cape) => ({
    cape,
    state: cape.id === worn ? 'worn' : owned.has(cape.id) ? 'owned' : souls >= cape.price ? 'buy' : 'poor',
  }));
}

export type CapePress =
  | { kind: 'wear'; cape: CapeOption }
  | { kind: 'buy'; cape: CapeOption; souls: number }
  | { kind: 'poor'; cape: CapeOption; short: number }
  | { kind: 'unknown' };

/** What pressing a cape does: wear one you own, buy one you can afford (then wear it), or nothing. */
export function pressCape(id: string, owned: ReadonlySet<string>, souls: number): CapePress {
  const cape = CAPES.find((c) => c.id === id);
  if (!cape) return { kind: 'unknown' };
  if (owned.has(cape.id)) return { kind: 'wear', cape };
  if (souls < cape.price) return { kind: 'poor', cape, short: cape.price - souls };
  return { kind: 'buy', cape, souls: souls - cape.price };
}

const souls = (n: number) => `${n} ${n === 1 ? 'soul' : 'souls'}`;

/** The words on a cape's button after its name. */
export function capeAction(row: CapeRow): string {
  switch (row.state) {
    case 'worn':
      return 'Wearing';
    case 'owned':
      return row.cape.id === 'none' ? 'Take off' : 'Wear';
    case 'buy':
      return `Buy and wear · ${souls(row.cape.price)}`;
    case 'poor':
      return `${souls(row.cape.price)}`;
  }
}

/**
 * The stall's panel: a preview, the purse and one button per cape. A cape you cannot afford stays focusable (so the
 * price can be read by every input) but is marked aria-disabled and does nothing.
 */
export function renderWardrobe(rows: readonly CapeRow[], purse: number, focus?: string, note = ''): string {
  const focusId = focus ?? rows.find((r) => r.state === 'worn')?.cape.id;
  return `<div class="g-wardrobe" data-wardrobe data-nav="menu">
    <p class="kicker">Feilheim market</p>
    <h2 class="g-panel-title" id="g-wardrobe-h">The Cloakwright</h2>
    <div class="g-wardrobe-top">
      <canvas width="48" height="48" class="g-wardrobe-preview" data-wardrobe-preview role="img" aria-label="Your wanderer"></canvas>
      <div>
        <p class="g-wardrobe-line">"Every road is colder without a cape. Pay in souls; wear it as long as you live."</p>
        <p class="g-wardrobe-purse" data-wardrobe-purse>You carry <strong>${souls(purse)}</strong>.</p>
      </div>
    </div>
    <ul class="g-wardrobe-list" aria-labelledby="g-wardrobe-h">${rows
      .map((r) => `<li><button type="button" class="btn g-wardrobe-cape" data-cape="${esc(r.cape.id)}" data-state="${r.state}"${
        r.state === 'poor' ? ' aria-disabled="true"' : ''}${r.state === 'worn' ? ' aria-current="true"' : ''}${
        r.cape.id === focusId ? ' data-autofocus' : ''}><canvas width="44" height="40" data-cape-pic="${esc(r.cape.id)}" aria-hidden="true"></canvas><span class="g-wardrobe-name">${esc(r.cape.name)}</span><span class="g-wardrobe-act">${
        esc(capeAction(r))}</span></button></li>`)
      .join('')}</ul>
    <p class="g-faint g-wardrobe-note" data-wardrobe-note role="status">${esc(note)}</p>
  </div>`;
}

/** Draws the wanderer wearing `look` (a cape being looked at, or the one worn) into the panel's preview. */
export function drawWardrobePreview(canvas: HTMLCanvasElement, sheet: HTMLImageElement, look: HeroLook, armor?: Armor): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  drawLook(g, recolouredSheet(sheet, look), look, 'hero.idle.0', Math.round(canvas.width / 2) + 1, Math.round((canvas.height + 33) / 2), armor);
}

/** Hangs every cape of the stall on the wanderer who is looking at them: mid-stride and out of armour, so the cloth shows. */
export function paintCapes(root: HTMLElement, sheet: HTMLImageElement, look: HeroLook): void {
  const layers = recolouredSheet(sheet, look);
  for (const canvas of root.querySelectorAll<HTMLCanvasElement>('[data-cape-pic]')) {
    const g = canvas.getContext('2d');
    if (g) drawLook(g, layers, { ...look, cape: canvas.dataset.capePic as HeroLook['cape'] }, 'hero.walk.2', 24, 38);
  }
}
