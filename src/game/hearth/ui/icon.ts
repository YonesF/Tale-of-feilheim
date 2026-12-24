/** An item's picture in the windows and on the bar, two screen pixels to a cell as the rest of the interface (T-176). */
import { HEARTH_ART, HEARTH_ICON, HEARTH_ICON_COLS } from '../../../generated/hearth.ts';
import { ITEM_ICONS } from '../../../generated/item-icons.ts';
import { esc } from '../../systems/widgets.ts';
import { itemOf } from '../data/items.ts';
import type { Slot } from '../world.ts';
import { rarityOf } from '../rules/origins.ts';

export function icon(id: string, large = false): string {
  const n = HEARTH_ICON[id];
  if (n === undefined) return '<i class="g-slot-icon hw-i"></i>';
  const own = n < 0;
  const i = own ? -1 - n : n;
  const cols = own ? HEARTH_ICON_COLS : ITEM_ICONS.cols;
  const sheet = own ? (large ? HEARTH_ART.iconsLarge : HEARTH_ART.icons) : large ? ITEM_ICONS.large : ITEM_ICONS;
  // A cell of the small sheet is shown at two pixels, one of the large sheet at two as well.
  const s = (sheet.w / cols) * 2;
  return `<i class="g-slot-icon hw-i" aria-hidden="true" style='width:${s}px;height:${s}px;background:url("${sheet.url}") ${-(i % cols) * s}px ${-Math.floor(i / cols) * s}px / ${sheet.w * 2}px auto'></i>`;
}
/** The same at one pixel a cell, for lists and lines of text. */
export function mini(id: string): string {
  const n = HEARTH_ICON[id];
  if (n === undefined) return '<i class="hw-mini"></i>';
  const own = n < 0;
  const i = own ? -1 - n : n;
  const cols = own ? HEARTH_ICON_COLS : ITEM_ICONS.cols;
  const sheet = own ? HEARTH_ART.icons : ITEM_ICONS;
  return `<i class="hw-mini" aria-hidden="true" style='background:url("${sheet.url}") ${-(i % cols) * 24}px ${-Math.floor(i / cols) * 24}px / ${sheet.w}px auto'></i>`;
}
export const nameOf = (id: string): string => itemOf(id).name;
/** The mark in the corner of its socket: how often one meets it. Plain things have none. */
export const rare = (id: string): string => { const n = rarityOf(id); return n ? ` hw-r${n}` : ''; };
/** One socket. `at` names it for whoever listens: "bag:3". */
export function socket(at: string, b: Slot, o: { cls?: string; key?: string; label?: string; ghost?: string; price?: number } = {}): string {
  const it = b ? itemOf(b.id) : null;
  return `<button type="button" class="g-islot hw-slot${b ? rare(b.id) : ' is-empty'}${o.cls ? ` ${o.cls}` : ''}" data-at="${at}" data-k="${at}"${it ? ` data-tip="${esc(it.id)}"` : ''} aria-label="${esc(it ? `${it.name}${b!.n > 1 ? `, ${b!.n}` : ''}` : o.label ?? 'Empty')}">${b ? icon(b.id) : o.ghost ? `<span class="hw-ghost">${o.ghost}</span>` : ''}${b && b.n > 1 ? `<b>${b.n}</b>` : ''}${o.key ? `<span class="g-islot-key" aria-hidden="true">${o.key}</span>` : ''}</button>`;
}
