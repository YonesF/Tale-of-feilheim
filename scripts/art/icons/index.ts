/**
 * Every item icon template (T-065; sculpted since T-175), merged from the groups, and the sheets the catalogue is painted
 * into: 32 columns in catalogue order, so an item's cell is its index in `CATALOGUE` and no frame table is needed. The
 * sheet for slots and lists has 24 × 24 cells, the large one 48 × 48 for looking at an item closely, and the one for
 * what lies or stands in the world 16 × 16, a tile.
 */
import { Pixmap } from '../../lib/pixmap.ts';
import { RAMPS, paintIcon, type RampId, type Size, type Template } from './core.ts';
import { UNITS } from './sculpt.ts';
import { TEMPLATES as GEAR } from './gear.ts';
import { TEMPLATES as WEAR } from './wear.ts';
import { TEMPLATES as BUILD } from './build.ts';
import { TEMPLATES as HOME } from './home.ts';
import { TEMPLATES as RARE } from './rare.ts';
import { TEMPLATES as MISC } from './misc.ts';
import type { CatalogueItem } from '../../../src/game/data/catalogue.ts';

export const SHEET_COLS = 32;

/** All templates by id; a template id defined twice fails the build. */
export const TEMPLATES: Readonly<Record<string, Template>> = (() => {
  const all: Record<string, Template> = {};
  for (const [group, set] of Object.entries({ GEAR, WEAR, BUILD, HOME, RARE, MISC })) {
    for (const [id, t] of Object.entries(set)) {
      if (all[id]) throw new Error(`icon template "${id}" is defined twice (again in ${group})`);
      all[id] = t;
    }
  }
  return all;
})();

const isRamp = (id: string | undefined): id is RampId => id !== undefined && id in RAMPS;

/** One item's icon; throws naming the item if its template or a ramp does not exist. */
export function itemIconOf(it: CatalogueItem, S: Size = 1): Pixmap {
  const t = TEMPLATES[it.icon.t];
  if (!t) throw new Error(`${it.id}: no icon template "${it.icon.t}"`);
  for (const r of [it.icon.p, it.icon.s, it.icon.a]) if (r !== undefined && !isRamp(r)) throw new Error(`${it.id}: no ramp "${r}"`);
  return paintIcon(t, { id: it.id, tier: it.tier ?? 0, g: it.icon.g, p: it.icon.p as RampId, s: it.icon.s as RampId | undefined, a: it.icon.a as RampId | undefined }, S);
}

/** The sheet: every item's icon at its catalogue index. */
export function itemSheet(items: readonly CatalogueItem[], S: Size = 1): Pixmap {
  const cell = Math.round(UNITS * S), img = new Pixmap(SHEET_COLS * cell, Math.ceil(items.length / SHEET_COLS) * cell);
  items.forEach((it, i) => img.blit(itemIconOf(it, S), (i % SHEET_COLS) * cell, Math.floor(i / SHEET_COLS) * cell));
  return img;
}
