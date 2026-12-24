import type { ArmorView } from './armory.ts';
import { heroPanels, mark, type BagHero } from './bag-hero.ts';
import { hotbarIndex, keyNames } from '../engine/keybinds.ts';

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

/** An item's cell in the sheet of icons a tile wide, for what lies or stands in the world (T-065, T-175). */
export function iconFrame(id: ItemId): readonly [number, number, number, number] | undefined {
  const i = ICON_INDEX.get(id);
  if (i === undefined) return undefined;
  const s = ITEM_ICONS.world.cell;
  return [(i % ITEM_ICONS.cols) * s, Math.floor(i / ITEM_ICONS.cols) * s, s, s];
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** An item's icon as a styled element: 24 cells wide from the sheet for slots, or 48 from the large one. */
export function iconStyle(id: ItemId, large = false): string {
  const i = ICON_INDEX.get(id);
  if (i === undefined) return '';
  const { url, w, cell } = large ? ITEM_ICONS.large : ITEM_ICONS, s = cell * 2;
  return `width:${s}px;height:${s}px;background-image:url("${url}");background-position:${-(i % ITEM_ICONS.cols) * s}px ${-Math.floor(i / ITEM_ICONS.cols) * s}px;background-size:${w * 2}px auto`;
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
    const key = `${keyNames('hotbar').join(',')}|${visible}|${bag.selected}|${bag.hotbar.map((id) => (id ? `${id}:${bag.count(id)}` : '')).join(',')}`;
    if (key === this.last) return;
    this.last = key;
    this.el.hidden = !visible;
    bag.hotbar.forEach((id, i) => {
      const s = this.slots[i];
      s.setAttribute('aria-pressed', String(i === bag.selected));
      const label = id ? `${ITEMS[id].name}${ITEMS[id].stack > 1 ? `, ${bag.count(id)}` : ''}` : 'Empty';
      s.setAttribute('aria-label', `Slot ${i + 1}: ${label}`);
      s.innerHTML = `<span class="g-slot-key" aria-hidden="true">${keyNames('hotbar')[i]}</span>${
        id ? `<i class="g-slot-icon" aria-hidden="true" style='${iconStyle(id)}'></i>${ITEMS[id].stack > 1 ? `<b>${bag.count(id)}</b>` : ''}` : ''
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
  skillPage?: boolean;
  armorView?: ArmorView;
  sets?: import('../data/looks.ts').ClassId;
  confirm?: ItemId;
  discarded?: { id: ItemId; slot: number };
}

export const newBagView = (): BagView => ({ tab: 'hand', recipe: null, picked: null });

/** The bin removes a single item after confirmation. Undo never replaces another item. */
export function discardItem(bag: Bag, view: BagView): string {
  const id = view.picked;
  if (id) {
    if (view.confirm !== id) {
      view.confirm = id;
      return 'Discard one ' + ITEMS[id].name + '? Press the bin again to confirm.';
    }
    delete view.confirm;
    const slot = bag.hotbar.indexOf(id);
    view.picked = null;
    if (!bag.take(id)) return 'Item no longer available.';
    view.discarded = { id, slot };
    return 'Discarded one ' + ITEMS[id].name + '. Undo before closing the bag.';
  }
  if (!view.discarded) return 'Select an item to discard.';
  const removed = view.discarded;
  if (!bag.add(removed.id)) return 'No room to restore that item.';
  if (removed.slot === -1) bag.unhold(removed.id);
  else if (!bag.hotbar[removed.slot]) bag.hold(removed.id, removed.slot);
  delete view.discarded;
  return 'Restored ' + ITEMS[removed.id].name + '.';
}

/** The inventory's columns, and the fewest rows it shows, so the grid reads as a bag with room in it. */
const INV_COLS = 10;
const INV_ROWS = 4;

export const plural = (name: string, n: number) => (n > 1 && !/s$/.test(name) ? `${name}s` : name);

/**
 * A live character preview and statistics share the screen with the bag and crafting stations.
 * Stations remain browsable outside their crafting radius.
 */
export function renderBag(bag: Bag, note = '', near: ReadonlySet<CraftAt> = new Set(), view: BagView = newBagView(), hero?: BagHero): string {
  const carried = bag.entries();
  // The hotbar is the bag's first row, as in the games this follows: the grid holds the rest.
  const rest = carried.filter(([id]) => !bag.hotbar.includes(id));
  const slots = Math.max(INV_COLS * INV_ROWS, Math.ceil(rest.length / INV_COLS) * INV_COLS);
  const info = (id: ItemId) => `${esc(ITEMS[id].name)}|${esc(ITEMS[id].note)}`;
  const hot = bag.hotbar
    .map((id, i) => {
      const cls = `g-islot${i === bag.selected ? ' is-hand' : ''}${id && view.picked === id ? ' is-picked' : view.picked ? ' is-target' : ''}`;
      const label = `Hotbar slot ${i + 1}: ${id ? ITEMS[id].name : 'empty'}${i === bag.selected ? ', in hand' : ''}`;
      return `<button type="button" class="${cls}" data-hslot="${i}" aria-label="${esc(label)}"${id ? ` data-id="${esc(id)}" data-info="${info(id)}"` : ''}><span class="g-islot-key" aria-hidden="true">${keyNames('hotbar')[i]}</span>${
        id ? `<i class="g-slot-icon" aria-hidden="true" style='${iconStyle(id)}'></i>${ITEMS[id].stack > 1 ? `<b>${bag.count(id)}</b>` : ''}` : ''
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
    return `<button type="button" class="${cls}" data-item="${esc(id)}" data-id="${esc(id)}" data-info="${info(id)}" aria-label="${esc(label)}" aria-pressed="${view.picked === id}"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(id)}'></i>${ITEMS[id].stack > 1 ? `<b>${n}</b>` : ''}</button>`;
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
    }" aria-label="${g.title}${open ? '' : ', none near'}"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(g.icon)}'></i><span>${g.title}</span>${
      ready ? '<em class="g-itab-dot" aria-hidden="true"></em>' : ''
    }</button>`;
  }).join('');
  const recipes = list
    .map((r) => {
      const can = here && bag.canCraft(r);
      const cls = `g-islot g-irecipe${can ? ' is-can' : ' is-cannot'}${chosen?.id === r.id ? ' is-picked' : ''}`;
      return `<button type="button" class="${cls}" data-recipe="${esc(r.id)}" data-look="${esc(r.makes)}" data-info="${info(r.makes)}" aria-label="${esc(
        `${ITEMS[r.makes].name}${r.count > 1 ? ` × ${r.count}` : ''}${can ? ', can make' : ''}`,
      )}" aria-pressed="${chosen?.id === r.id}"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(r.makes)}'></i>${r.count > 1 ? `<b>${r.count}</b>` : ''}</button>`;
    })
    .join('');
  let detail = '<p class="g-irec-none">Nothing to make here yet.</p>';
  if (chosen) {
    const can = here && bag.canCraft(chosen);
    const needs = Object.entries(chosen.needs)
      .map(([id, n]) => {
        const have = bag.count(id as ItemId);
        const ok = have >= (n ?? 0);
        return `<li class="${ok ? 'is-ok' : 'is-short'}"><i class="g-slot-icon" aria-hidden="true" style='${iconStyle(id as ItemId)}'></i><span>${esc(
          plural(ITEMS[id as ItemId].name, n ?? 0),
        )}</span><b>${have}/${n}</b></li>`;
      })
      .join('');
    detail = `<div class="g-irec-head"><span class="g-islot g-islot--big" aria-hidden="true"><i class="g-slot-icon" style='${iconStyle(chosen.makes, true)}'></i></span><div><h3>${esc(
      ITEMS[chosen.makes].name,
    )}${chosen.count > 1 ? ` × ${chosen.count}` : ''}</h3><p>${esc(ITEMS[chosen.makes].note)}</p></div></div>
      <ul class="g-irec-needs" aria-label="Needs">${needs}</ul>
      ${here ? '' : `<p class="g-irec-away">${tab.away}</p>`}
      <button type="button" class="btn btn--primary g-icraft" data-craft="${esc(chosen.id)}"${can ? ' data-autofocus' : ' aria-disabled="true"'}>Craft</button>`;
  }
  const restoring = !view.picked && view.discarded;
  const bin = restoring ? 'Undo discard' : view.confirm ? 'Confirm discard' : 'Discard one';
  const inspecting = view.picked ?? bag.held;
  const hint = view.picked ? 'Choose a hotbar slot, or use the bin to discard one.'
    : inspecting ? esc(ITEMS[inspecting].note) : 'Select an item and a slot, or point at an item and press its hotbar key.';
  const heldIcon = bag.held ? `<i class="g-slot-icon" aria-hidden="true" style='${iconStyle(bag.held)}'></i>` : '';
  return `<div class="g-inv" data-bag data-nav="menu">
    <h2 class="sr-only" id="g-panel-h">Bag and crafting</h2>
    <nav class="g-pack-jumps" aria-label="Inventory sections">
      <button type="button" data-jump="g-pack-bag">Bag</button>
      <button type="button" data-jump="g-pack-hero">Gear</button>
      <button type="button" data-jump="g-pack-stats">Stats</button>
      <button type="button" data-jump="g-inv-craft">Craft</button>
    </nav>
    ${hero ? heroPanels(hero, !!view.skillPage, heldIcon, view.armorView, view.sets) : ''}
    <section class="g-inv-side g-pack-bag" aria-labelledby="g-inv-h">
      <h3 class="g-inv-title" id="g-inv-h">Inventory <span>${carried.length} kinds${hero ? ' · ' + hero.souls + ' souls' : ''}</span></h3>
      <div class="g-pack-store">
        <div class="g-inv-hot" role="group" aria-label="Hotbar">${hot}
          <button type="button" class="g-islot g-bin${view.confirm ? ' is-armed' : ''}" data-bin aria-label="${bin}" title="${bin}" data-info="${bin}|${restoring ? 'Restore the last item you discarded.' : 'Discarding requires confirmation.'}"${!view.picked && !restoring ? ' disabled' : ''}>${mark(restoring ? 'undo' : 'bin')}</button>
        </div>
        <div class="g-inv-grid" role="group" aria-label="Carried" style="--cols:${INV_COLS}">${grid}</div>
      </div>
      <div class="g-inv-info" data-info-box aria-live="polite"><span class="g-inv-look" data-info-icon aria-hidden="true">${inspecting ? `<i class="g-slot-icon" style='${iconStyle(inspecting, true)}'></i>` : ''}</span><strong data-info-name>${inspecting ? esc(ITEMS[inspecting].name) : 'Your bag'}</strong><span data-info-note>${hint}</span><p class="g-inv-note" data-bag-note role="status">${esc(note)}</p></div>
    </section>
    <section class="g-inv-side g-inv-craft" aria-labelledby="g-craft-h">
      <h3 class="g-inv-title" id="g-craft-h">Crafting <span>${here ? '' : 'none near'}</span></h3>
      <div class="g-itabs" role="tablist" aria-label="Where to make">${tabs}</div>
      <div class="g-irecs" role="group" aria-label="${tab.title} recipes">${recipes}</div>
      <div class="g-irec">${detail}</div>
    </section>
  </div>`;
}

/**
 * The bag screen's pointer and keys (T-067): the line under the grid names what the pointer is on, and a number key
 * puts the item under the pointer into that hotbar slot.
 */
export function wireBag(root: HTMLElement, hold: (id: ItemId, slot: number) => void): void {
  // The large pictures are on their way before the pointer asks for one.
  new Image().src = ITEM_ICONS.large.url;
  root.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach(button => {
    button.addEventListener('click', () => {
      const section = root.querySelector<HTMLElement>('.' + button.dataset.jump);
      section?.scrollIntoView({ block: 'start' });
      section?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    });
  });
  const name = root.querySelector<HTMLElement>('[data-info-name]');
  const note = root.querySelector<HTMLElement>('[data-info-note]');
  const look = root.querySelector<HTMLElement>('[data-info-icon]');
  const rest = [name?.textContent ?? '', note?.textContent ?? ''];
  const restIcon = look?.firstElementChild ?? null;
  let over: ItemId | null = null;
  let shown: HTMLElement | null = null;
  const show = (el: HTMLElement | null) => {
    const at = el?.closest<HTMLElement>('[data-info]') ?? null;
    if (at !== shown) {
      // The thing itself, larger, over its name (T-174).
      const icon = (at ? at.querySelector('.g-slot-icon, .g-sign, .g-armor-icon') : restIcon)?.cloneNode() as HTMLElement | undefined;
      const id = at?.dataset.id ?? at?.dataset.look;
      if (icon && id && ICON_INDEX.has(id)) icon.style.cssText = iconStyle(id, true);
      look?.replaceChildren(...(icon ? [icon] : []));
      shown = at;
    }
    const info = at?.dataset.info;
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
    const k = hotbarIndex(e.code);
    if (k < 0 || !over || e.repeat) return;
    e.preventDefault();
    hold(over, k);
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
