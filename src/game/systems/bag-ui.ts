/**
 * The hand's screen parts (T-055, D-048): the hotbar on the HUD (DOM, drawn with the dig sheet's icons, touched only
 * when a slot changes), the bag and crafting panel's HTML, and the hand's marks over the world (dropped items, the
 * cursor and a breaking tile's cracks) drawn on the game's canvas.
 */
import { DIG_ART } from '../../generated/dig.ts';
import { ITEM_ICONS } from '../../generated/item-icons.ts';
import { ICON_INDEX } from '../data/catalogue.ts';
import { ALL_RECIPES, HOTBAR_SLOTS, ITEMS, type Bag, type CraftAt, type ItemId } from './craft.ts';
import type { Drop, Hand } from './hand.ts';

type FrameKey = keyof typeof DIG_ART.frames;
const frame = (key: string) => DIG_ART.frames[key as FrameKey] as readonly [number, number, number, number] | undefined;

/** An item's cell in the icon sheet (T-065): its place in the catalogue, 32 to a row. */
export function iconFrame(id: ItemId): readonly [number, number, number, number] | undefined {
  const i = ICON_INDEX.get(id);
  if (i === undefined) return undefined;
  const s = ITEM_ICONS.cell;
  return [(i % ITEM_ICONS.cols) * s, Math.floor(i / ITEM_ICONS.cols) * s, s, s];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** An item's icon as a styled element, scaled from the item sheet. */
function iconStyle(id: ItemId, scale: number): string {
  const f = iconFrame(id);
  if (!f) return '';
  return `width:${f[2] * scale}px;height:${f[3] * scale}px;background-image:url("${ITEM_ICONS.url}");background-position:${-f[0] * scale}px ${-f[1] * scale}px;background-size:${ITEM_ICONS.w * scale}px auto`;
}

export class Hotbar {
  readonly el: HTMLElement;
  private readonly slots: HTMLElement[] = [];
  private last = '';

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'g-hotbar';
    this.el.setAttribute('role', 'toolbar');
    this.el.setAttribute('aria-label', 'Hotbar');
    this.el.hidden = true;
    for (let i = 0; i < HOTBAR_SLOTS; i++) {
      const s = document.createElement('button');
      s.type = 'button';
      s.className = 'g-slot';
      s.dataset.slot = String(i);
      s.tabIndex = -1;
      this.slots.push(s);
      this.el.append(s);
    }
    root.append(this.el);
  }

  /** Shows the bag's hotbar; the DOM changes only when something in it did. */
  update(bag: Bag, visible: boolean): void {
    const key = `${visible}|${bag.selected}|${bag.hotbar.map((id) => (id ? `${id}:${bag.count(id)}` : '')).join(',')}`;
    if (key === this.last) return;
    this.last = key;
    this.el.hidden = !visible;
    bag.hotbar.forEach((id, i) => {
      const s = this.slots[i];
      s.setAttribute('aria-pressed', String(i === bag.selected));
      const label = id ? `${ITEMS[id].name}${ITEMS[id].stack > 1 ? `, ${bag.count(id)}` : ''}` : 'Empty';
      s.setAttribute('aria-label', `Slot ${i + 1}: ${label}`);
      s.innerHTML = `<span class="g-slot-key" aria-hidden="true">${i + 1}</span>${
        id ? `<i class="g-slot-icon" aria-hidden="true" style='${iconStyle(id, 2)}'></i>${ITEMS[id].stack > 1 ? `<b>${bag.count(id)}</b>` : ''}` : ''
      }`;
    });
  }
}

/** The crafting list's groups (T-063): by hand, then at each station, with what to say when none is near. */
const GROUPS: ReadonlyArray<{ at: CraftAt; title: string; away: string }> = [
  { at: 'hand', title: 'Make by hand', away: '' },
  { at: 'workbench', title: 'At a workbench', away: 'No workbench near. Make one by hand, set it down and stand by it.' },
  { at: 'furnace', title: 'At a furnace', away: 'No furnace near. A workbench makes one from stone.' },
  { at: 'anvil', title: 'At an anvil', away: 'No anvil near. A workbench makes one from copper bars.' },
];

/**
 * The bag and crafting panel: what is carried, and what can be made from it, by hand and at the stations within
 * reach (`near`). A station's recipes show even when none is near, greyed, so the way ahead can be read.
 */
export function renderBag(bag: Bag, note = '', near: ReadonlySet<CraftAt> = new Set()): string {
  const carried = bag.entries();
  const items = carried.length
    ? carried
        .map(
          ([id, n]) =>
            `<li class="g-bag-item"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(id, 2)}'></i><span><strong>${esc(ITEMS[id].name)}</strong>${
              ITEMS[id].stack > 1 ? ` × ${n}` : ''
            }<br><span class="g-faint">${esc(ITEMS[id].note)}</span></span>${
              bag.hotbar[bag.selected] === id
                ? `<span class="g-faint g-hold">In hand</span>`
                : `<button type="button" class="btn g-hold" data-hold="${esc(id)}">To slot ${bag.selected + 1}</button>`
            }</li>`,
        )
        .join('')
    : '<li class="g-faint">Nothing yet. Dry roots drop sticks; loose stones lie on cave floors.</li>';
  const recipe = (r: (typeof ALL_RECIPES)[number], here: boolean) => {
    const can = here && bag.canCraft(r);
    const needs = Object.entries(r.needs)
      .map(([id, n]) => `${n} ${esc(ITEMS[id as ItemId].name.toLowerCase())}${(n ?? 0) > 1 ? 's' : ''} (${bag.count(id as ItemId)})`)
      .join(', ');
    return `<li><button type="button" class="btn g-craft" data-craft="${esc(r.id)}"${can ? '' : ' aria-disabled="true"'}><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(
      r.makes,
      2,
    )}'></i><span><strong>${esc(ITEMS[r.makes].name)}${r.count > 1 ? ` × ${r.count}` : ''}</strong><br><span class="g-faint">${needs}</span></span></button></li>`;
  };
  const groups = GROUPS.map((g) => {
    const list = ALL_RECIPES.filter((r) => r.at === g.at);
    if (!list.length) return '';
    const here = g.at === 'hand' || near.has(g.at);
    return `<h3 class="g-bag-sub" id="g-craft-${g.at}">${g.title}</h3>${here ? '' : `<p class="g-faint">${g.away}</p>`}
    <ul class="g-craft-list" aria-labelledby="g-craft-${g.at}">${list.map((r) => recipe(r, here)).join('')}</ul>`;
  }).join('');
  return `<div class="g-bag" data-bag data-nav="menu">
    <p class="kicker">Gather, craft, dig</p>
    <h2 class="g-panel-title" id="g-bag-h">Your bag</h2>
    <ul class="g-bag-list" aria-labelledby="g-bag-h">${items}</ul>
    ${groups}
    <p class="g-faint g-bag-note" data-bag-note role="status">${esc(note)}</p>
  </div>`;
}

/** Dropped items, the cursor and the cracks of a breaking tile, over the world. */
export function drawHand(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement | undefined,
  items: HTMLImageElement | undefined,
  hand: Hand,
  drops: readonly Drop[],
  camX: number,
  camY: number,
  t: number,
  T: number,
): void {
  if (!sheet) return;
  // Only what is on screen: the Undercroft lays out a couple of hundred pieces of forage (T-059).
  const vw = ctx.canvas.width;
  const vh = ctx.canvas.height;
  if (items)
    for (const d of drops) {
      const sx = d.x - camX;
      const sy = d.y - camY;
      if (sx < -T || sx > vw + T || sy < -T || sy > vh + T * 2) continue;
      const f = iconFrame(d.item);
      if (!f) continue;
      const bob = d.vy === 0 ? Math.round(Math.sin(t * 3 + d.x * 0.1)) : 0;
      ctx.drawImage(items, f[0], f[1], f[2], f[3], Math.round(d.x - f[2] / 2 - camX), Math.round(d.y - f[3] + 1 + bob - camY), f[2], f[3]);
    }
  const m = hand.mining;
  if (m) {
    const f = frame(`crack-${Math.min(3, Math.floor((m.t / m.time) * 4))}`);
    if (f) ctx.drawImage(sheet, f[0], f[1], f[2], f[3], m.c * T - camX, m.r * T - camY, T, T);
  }
  const c = hand.cursor;
  if (c) {
    const x = c.c * T - camX;
    const y = c.r * T - camY;
    ctx.strokeStyle = c.ok ? 'rgba(243, 236, 220, 0.85)' : 'rgba(135, 56, 56, 0.6)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
  }
}
