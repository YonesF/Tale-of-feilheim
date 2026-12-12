/**
 * Gathering and crafting (T-055, D-048): the items the wanderer carries, the bag that holds them, the hotbar that
 * puts nine of them one press away, and the recipes made by hand. Tools and building pieces are made, never found;
 * rare weapons stay the dungeons' rewards. Pure and Node-safe: no DOM, no canvas.
 *
 * T-065 (D-050): the items are the catalogue's (`data/catalogue.ts`), every one of them; only the live ones can be
 * gathered or made, and a recipe is offered here only when what it makes is live and needs no station.
 */
import { CATALOGUE, CATALOGUE_RECIPES, ITEM_ALIASES, type CatalogueItem } from '../data/catalogue.ts';

/** An item's id in the catalogue. */
export type ItemId = string;

export type ItemDef = CatalogueItem;

export const ITEMS: Readonly<Record<ItemId, ItemDef>> = Object.freeze(Object.fromEntries(CATALOGUE.map((it) => [it.id, it])));

/** Where a recipe is made: by hand anywhere, or beside a station (T-063). */
export type CraftAt = 'hand' | 'workbench' | 'furnace' | 'anvil';

export interface Recipe {
  readonly id: string;
  readonly makes: ItemId;
  readonly count: number;
  readonly needs: Readonly<Record<ItemId, number>>;
  readonly at: CraftAt;
}

/** Every recipe the wanderer can use: the catalogue's recipes whose item is live and whose inputs are all live. */
export const ALL_RECIPES: readonly Recipe[] = Object.freeze(
  CATALOGUE_RECIPES.filter((r) => ITEMS[r.makes]?.status === 'live' && Object.keys(r.needs).every((id) => ITEMS[id]?.status === 'live')).map(
    ({ id, makes, count, needs, at }) => ({ id, makes, count, needs, at }),
  ),
);

/** Made by hand, anywhere. */
export const RECIPES: readonly Recipe[] = Object.freeze(ALL_RECIPES.filter((r) => r.at === 'hand'));

/** The recipes that can be made with these stations near (by hand always). */
export function recipesAt(near: ReadonlySet<CraftAt>): Recipe[] {
  return ALL_RECIPES.filter((r) => r.at === 'hand' || near.has(r.at));
}

export const HOTBAR_SLOTS = 9;

/** The bag as a save keeps it (T-056): structurally `SaveBag` in `systems/save.ts`, kept free of that import. */
export interface BagState {
  counts: Array<[string, number]>;
  hotbar: Array<string | null>;
  selected: number;
}

/**
 * The bag: counts per item, and a hotbar of nine slots naming items. A new item takes the first empty slot, as
 * the bag's first nine slots do in the games this follows; a slot empties when its last item is used up.
 */
export class Bag {
  private readonly counts = new Map<ItemId, number>();
  readonly hotbar: Array<ItemId | null> = Array<ItemId | null>(HOTBAR_SLOTS).fill(null);
  selected = 0;
  /** Called after anything in the bag changes (an item added or used, a slot chosen), so the game can save (T-056). */
  onChange: (() => void) | null = null;

  /** What a save keeps of the bag. */
  toState(): BagState {
    return { counts: this.entries(), hotbar: [...this.hotbar], selected: this.selected };
  }

  /**
   * Restores a saved bag. Items the game no longer knows are dropped, counts are cut to each item's stack, and a
   * slot keeps its item only if it is carried and named in no earlier slot.
   */
  restore(s: BagState): void {
    this.counts.clear();
    this.hotbar.fill(null);
    // An id renamed since the save was written comes back as its new item (T-065).
    const real = (id: string) => ITEM_ALIASES[id] ?? id;
    for (const [old, n] of s.counts) {
      const id = real(old);
      if (!(id in ITEMS) || this.counts.has(id)) continue;
      const fit = Math.min(Math.floor(n), ITEMS[id].stack);
      if (fit >= 1) this.counts.set(id, fit);
    }
    s.hotbar.slice(0, HOTBAR_SLOTS).forEach((old, i) => {
      const id = old === null ? null : real(old);
      if (id !== null && this.counts.has(id) && !this.hotbar.includes(id)) this.hotbar[i] = id;
    });
    this.selected = 0;
    this.select(Number.isFinite(s.selected) ? s.selected : 0);
  }

  count(id: ItemId): number {
    return this.counts.get(id) ?? 0;
  }

  /** Everything carried, in the order first gathered. */
  entries(): Array<[ItemId, number]> {
    return [...this.counts.entries()];
  }

  /** Room left for `id`: a slot's stack. */
  room(id: ItemId): number {
    return ITEMS[id].stack - this.count(id);
  }

  /** Adds up to `n` of `id`; returns how many fit. */
  add(id: ItemId, n = 1): number {
    const fit = Math.max(0, Math.min(n, this.room(id)));
    if (fit === 0) return 0;
    this.counts.set(id, this.count(id) + fit);
    if (!this.hotbar.includes(id)) {
      const free = this.hotbar.indexOf(null);
      if (free >= 0) this.hotbar[free] = id;
    }
    this.onChange?.();
    return fit;
  }

  /** Takes `n` of `id` if there are that many; a slot whose item runs out empties. */
  take(id: ItemId, n = 1): boolean {
    const have = this.count(id);
    if (n <= 0 || have < n) return false;
    if (have === n) {
      this.counts.delete(id);
      const slot = this.hotbar.indexOf(id);
      if (slot >= 0) this.hotbar[slot] = null;
    } else this.counts.set(id, have - n);
    this.onChange?.();
    return true;
  }

  /** The item in the selected slot, if any. */
  get held(): ItemId | null {
    return this.hotbar[this.selected] ?? null;
  }

  select(slot: number): void {
    const next = ((Math.trunc(slot) % HOTBAR_SLOTS) + HOTBAR_SLOTS) % HOTBAR_SLOTS;
    if (next === this.selected) return;
    this.selected = next;
    this.onChange?.();
  }

  /**
   * Puts a carried item in a hotbar slot (the selected one by default), so anything in the bag can be held even when
   * the nine slots are full (T-063 review). An item already in another slot swaps places with what is here.
   */
  hold(id: ItemId, slot = this.selected): boolean {
    if (!this.counts.has(id) || slot < 0 || slot >= HOTBAR_SLOTS) return false;
    const was = this.hotbar.indexOf(id);
    if (was === slot) return true;
    if (was >= 0) this.hotbar[was] = this.hotbar[slot];
    this.hotbar[slot] = id;
    this.onChange?.();
    return true;
  }

  /** Takes an item off the hotbar (T-067): it stays in the bag, and its slot empties. */
  unhold(id: ItemId): boolean {
    const slot = this.hotbar.indexOf(id);
    if (slot < 0) return false;
    this.hotbar[slot] = null;
    this.onChange?.();
    return true;
  }

  /** Moves the selection by `step` slots, wrapping round. */
  cycle(step: number): void {
    this.select(this.selected + step);
  }

  canCraft(r: Recipe): boolean {
    if (this.room(r.makes) < r.count) return false;
    return Object.entries(r.needs).every(([id, n]) => this.count(id as ItemId) >= (n ?? 0));
  }

  /** Spends the recipe's materials and adds what it makes; false (and nothing spent) if it can't. */
  craft(r: Recipe): boolean {
    if (!this.canCraft(r)) return false;
    for (const [id, n] of Object.entries(r.needs)) this.take(id as ItemId, n ?? 0);
    this.add(r.makes, r.count);
    return true;
  }
}
