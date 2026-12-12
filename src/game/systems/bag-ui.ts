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

/** The crafting tabs (T-063, T-067): by hand, then at each station, the item that stands for it, and what to say when none is near. */
const GROUPS: ReadonlyArray<{ at: CraftAt; title: string; icon: ItemId; away: string }> = [
  { at: 'hand', title: 'By hand', icon: 'stick', away: '' },
  { at: 'workbench', title: 'Workbench', icon: 'timber-station', away: 'No workbench near. Make one by hand, set it down and stand by it.' },
  { at: 'furnace', title: 'Furnace', icon: 'stone-station', away: 'No furnace near. A workbench makes one from stone.' },
  { at: 'anvil', title: 'Anvil', icon: 'copper-station', away: 'No anvil near. A workbench makes one from copper bars.' },
];

/** What the bag screen remembers between redraws (T-067): the crafting tab, the recipe looked at, the item picked up. */
export interface BagView {
  tab: CraftAt;
  recipe: string | null;
  picked: ItemId | null;
}

export const newBagView = (): BagView => ({ tab: 'hand', recipe: null, picked: null });

/** The inventory's columns, and the fewest rows it shows, so the grid reads as a bag with room in it. */
const INV_COLS = 10;
const INV_ROWS = 4;

const plural = (name: string, n: number) => (n > 1 && !/s$/.test(name) ? `${name}s` : name);

/**
 * The bag screen (T-067, D-053): one window, nothing to scroll. On the left, the hotbar and a grid of everything
 * carried, with a line about the item under the pointer; on the right, crafting by tabs (by hand and at each station),
 * recipes as an icon grid, and the chosen recipe's needs with a Craft button. A station's tab shows its recipes even
 * when none is near, so the way ahead can be read.
 */
export function renderBag(bag: Bag, note = '', near: ReadonlySet<CraftAt> = new Set(), view: BagView = newBagView()): string {
  const carried = bag.entries();
  // The hotbar is the bag's first row, as in the games this follows: the grid holds the rest.
  const rest = carried.filter(([id]) => !bag.hotbar.includes(id));
  const slots = Math.max(INV_COLS * INV_ROWS, Math.ceil(rest.length / INV_COLS) * INV_COLS);
  const info = (id: ItemId) => `${esc(ITEMS[id].name)}|${esc(ITEMS[id].note)}`;
  const hot = bag.hotbar
    .map((id, i) => {
      const cls = `g-islot${i === bag.selected ? ' is-hand' : ''}${id && view.picked === id ? ' is-picked' : view.picked ? ' is-target' : ''}`;
      const label = `Hotbar slot ${i + 1}: ${id ? ITEMS[id].name : 'empty'}${i === bag.selected ? ', in hand' : ''}`;
      return `<button type="button" class="${cls}" data-hslot="${i}" aria-label="${esc(label)}"${id ? ` data-id="${esc(id)}" data-info="${info(id)}"` : ''}><span class="g-islot-key" aria-hidden="true">${i + 1}</span>${
        id ? `<i class="g-slot-icon" aria-hidden="true" style='${iconStyle(id, 2)}'></i>${ITEMS[id].stack > 1 ? `<b>${bag.count(id)}</b>` : ''}` : ''
      }</button>`;
    })
    .join('');
  const grid = Array.from({ length: slots }, (_, i) => {
    const e = rest[i];
    if (!e) {
      // An empty slot takes an item picked up from the hotbar back into the bag.
      const back = view.picked !== null && bag.hotbar.includes(view.picked);
      return back
        ? `<button type="button" class="g-islot is-empty is-target" data-unhold aria-label="Take the ${esc(ITEMS[view.picked!].name.toLowerCase())} off the hotbar"></button>`
        : '<span class="g-islot is-empty" aria-hidden="true"></span>';
    }
    const [id, n] = e;
    const cls = `g-islot${view.picked === id ? ' is-picked' : ''}`;
    const label = `${ITEMS[id].name}${ITEMS[id].stack > 1 ? `, ${n}` : ''}`;
    return `<button type="button" class="${cls}" data-item="${esc(id)}" data-id="${esc(id)}" data-info="${info(id)}" aria-label="${esc(label)}" aria-pressed="${view.picked === id}"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(
      id,
      2,
    )}'></i>${ITEMS[id].stack > 1 ? `<b>${n}</b>` : ''}</button>`;
  }).join('');

  const tab = GROUPS.find((g) => g.at === view.tab) ?? GROUPS[0];
  const here = tab.at === 'hand' || near.has(tab.at);
  const list = ALL_RECIPES.filter((r) => r.at === tab.at);
  const chosen = list.find((r) => r.id === view.recipe) ?? list.find((r) => here && bag.canCraft(r)) ?? list[0];
  const tabs = GROUPS.map((g) => {
    const open = g.at === 'hand' || near.has(g.at);
    const ready = open && ALL_RECIPES.some((r) => r.at === g.at && bag.canCraft(r));
    return `<button type="button" role="tab" class="g-itab${g.at === tab.at ? ' is-on' : ''}${open ? '' : ' is-far'}" data-tab="${g.at}" aria-selected="${
      g.at === tab.at
    }" aria-label="${g.title}${open ? '' : ', none near'}"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(g.icon, 2)}'></i><span>${g.title}</span>${
      ready ? '<em class="g-itab-dot" aria-hidden="true"></em>' : ''
    }</button>`;
  }).join('');
  const recipes = list
    .map((r) => {
      const can = here && bag.canCraft(r);
      const cls = `g-islot g-irecipe${can ? ' is-can' : ' is-cannot'}${chosen?.id === r.id ? ' is-picked' : ''}`;
      return `<button type="button" class="${cls}" data-recipe="${esc(r.id)}" data-info="${info(r.makes)}" aria-label="${esc(
        `${ITEMS[r.makes].name}${r.count > 1 ? ` × ${r.count}` : ''}${can ? ', can make' : ''}`,
      )}" aria-pressed="${chosen?.id === r.id}"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(r.makes, 2)}'></i>${r.count > 1 ? `<b>${r.count}</b>` : ''}</button>`;
    })
    .join('');
  let detail = '<p class="g-irec-none">Nothing to make here yet.</p>';
  if (chosen) {
    const can = here && bag.canCraft(chosen);
    const needs = Object.entries(chosen.needs)
      .map(([id, n]) => {
        const have = bag.count(id as ItemId);
        const ok = have >= (n ?? 0);
        return `<li class="${ok ? 'is-ok' : 'is-short'}"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(id as ItemId, 2)}'></i><span>${esc(
          plural(ITEMS[id as ItemId].name, n ?? 0),
        )}</span><b>${have}/${n}</b></li>`;
      })
      .join('');
    detail = `<div class="g-irec-head"><span class="g-islot g-islot--big" aria-hidden="true"><i class="g-slot-icon" style='${iconStyle(chosen.makes, 3)}'></i></span><div><h3>${esc(
      ITEMS[chosen.makes].name,
    )}${chosen.count > 1 ? ` × ${chosen.count}` : ''}</h3><p>${esc(ITEMS[chosen.makes].note)}</p></div></div>
      <ul class="g-irec-needs" aria-label="Needs">${needs}</ul>
      ${here ? '' : `<p class="g-irec-away">${tab.away}</p>`}
      <button type="button" class="btn btn--primary g-icraft" data-craft="${esc(chosen.id)}"${can ? ' data-autofocus' : ' aria-disabled="true"'}>Craft</button>`;
  }
  const hint = view.picked
    ? `Now choose a hotbar slot for the ${esc(ITEMS[view.picked].name.toLowerCase())}.`
    : 'Click an item, then a hotbar slot to hold it there. Or point at it and press 1–9.';
  return `<div class="g-inv" data-bag data-nav="menu">
    <h2 class="sr-only" id="g-panel-h">Bag and crafting</h2>
    <section class="g-inv-side" aria-labelledby="g-inv-h">
      <h3 class="g-inv-title" id="g-inv-h">Inventory <span>${carried.length} kinds</span></h3>
      <div class="g-inv-hot" role="group" aria-label="Hotbar">${hot}</div>
      <div class="g-inv-grid" role="group" aria-label="Carried" style="--cols:${INV_COLS}">${grid}</div>
      <div class="g-inv-info" data-info-box aria-live="polite"><strong data-info-name>${view.picked ? esc(ITEMS[view.picked].name) : 'Your bag'}</strong><span data-info-note>${hint}</span></div>
    </section>
    <section class="g-inv-side g-inv-craft" aria-labelledby="g-craft-h">
      <h3 class="g-inv-title" id="g-craft-h">Crafting <span>${here ? '' : 'none near'}</span></h3>
      <div class="g-itabs" role="tablist" aria-label="Where to make">${tabs}</div>
      <div class="g-irecs" role="group" aria-label="${tab.title} recipes">${recipes}</div>
      <div class="g-irec">${detail}</div>
    </section>
    <p class="g-inv-note" data-bag-note role="status">${esc(note)}</p>
  </div>`;
}

/**
 * The bag screen's pointer and keys (T-067): the line under the grid names what the pointer is on, and a number key
 * puts the item under the pointer into that hotbar slot.
 */
export function wireBag(root: HTMLElement, hold: (id: ItemId, slot: number) => void): void {
  const name = root.querySelector<HTMLElement>('[data-info-name]');
  const note = root.querySelector<HTMLElement>('[data-info-note]');
  const rest = [name?.textContent ?? '', note?.textContent ?? ''];
  let over: ItemId | null = null;
  const show = (el: HTMLElement | null) => {
    const info = el?.closest<HTMLElement>('[data-info]')?.dataset.info;
    over = el?.closest<HTMLElement>('[data-id]')?.dataset.id ?? null;
    const [n, t] = info ? info.split('|') : rest;
    if (name) name.textContent = n;
    if (note) note.textContent = t;
  };
  root.addEventListener('pointerover', (e) => show(e.target as HTMLElement));
  root.addEventListener('mousemove', (e) => show(e.target as HTMLElement));
  root.addEventListener('focusin', (e) => show(e.target as HTMLElement));
  root.addEventListener('pointerleave', () => show(null));
  root.addEventListener('keydown', (e) => {
    const k = /^Digit([1-9])$/.exec(e.code);
    if (!k || !over || e.repeat) return;
    e.preventDefault();
    hold(over, Number(k[1]) - 1);
  });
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
  _t: number,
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
      // An item rests where it fell (T-068): no bobbing, so it reads as lying on the ground.
      ctx.drawImage(items, f[0], f[1], f[2], f[3], Math.round(d.x - f[2] / 2 - camX), Math.round(d.y - f[3] + 1 - camY), f[2], f[3]);
    }
  const m = hand.mining;
  if (m) {
    const f = frame(`crack-${Math.min(3, Math.floor((m.t / m.time) * 4))}`);
    if (f) ctx.drawImage(sheet, f[0], f[1], f[2], f[3], m.c * T - camX, m.r * T - camY, T, T);
  }
  const c = hand.cursor;
  if (c) {
    // Pixel corners on a dark rim (D-056), as the games this follows mark the tile in hand: whole pixels, so the box
    // sits on the tile's edges and never blurs between them.
    const x = Math.round(c.c * T - camX);
    const y = Math.round(c.r * T - camY);
    if (c.ok) {
      ctx.fillStyle = 'rgba(243, 236, 220, 0.1)';
      ctx.fillRect(x, y, T, T);
    }
    // Opaque, so the corners' overlapping arms do not darken where they meet.
    ctx.fillStyle = '#0b0c13';
    corners(ctx, x - 1, y - 1, T + 2, 6, 3);
    ctx.fillStyle = c.ok ? '#f3ecdc' : '#c0524a';
    corners(ctx, x, y, T, 4, 1);
  }
}

/** The four corners of a square at (x, y) of side `s`: arms `len` long and `w` thick. */
function corners(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, len: number, w: number): void {
  const e = s - len;
  const f = s - w;
  ctx.fillRect(x, y, len, w);
  ctx.fillRect(x, y, w, len);
  ctx.fillRect(x + e, y, len, w);
  ctx.fillRect(x + f, y, w, len);
  ctx.fillRect(x, y + f, len, w);
  ctx.fillRect(x, y + e, w, len);
  ctx.fillRect(x + e, y + f, len, w);
  ctx.fillRect(x + f, y + e, w, len);
}
