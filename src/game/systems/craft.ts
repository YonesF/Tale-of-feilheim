/**
 * Gathering and crafting (T-055, D-048): the items the wanderer carries, the bag that holds them, the hotbar that
 * puts nine of them one press away, and the recipes made by hand. Tools and building pieces are made, never found;
 * rare weapons stay the dungeons' rewards. Pure and Node-safe: no DOM, no canvas.
 */

export type ItemId = 'stick' | 'stone' | 'soil' | 'plank' | 'pick';

export interface ItemDef {
  readonly id: ItemId;
  readonly name: string;
  /** What the item does in the hand: a tool digs, a block is placed, a material only crafts. */
  readonly use: 'tool' | 'block' | 'material';
  /** The tile a block places (see `systems/dig.ts`). */
  readonly places?: string;
  /** How many fit in one slot; tools never stack. */
  readonly stack: number;
  /** One line for the bag. */
  readonly note: string;
}

export const ITEMS: Readonly<Record<ItemId, ItemDef>> = Object.freeze({
  stick: { id: 'stick', name: 'Stick', use: 'material', stack: 99, note: 'Dry wood from old roots. Shafts and planks.' },
  stone: { id: 'stone', name: 'Stone', use: 'block', places: 'r', stack: 99, note: 'Loose stone and quarried rock. Builds solid walls.' },
  soil: { id: 'soil', name: 'Soil', use: 'block', places: 'd', stack: 99, note: 'Packed earth. Fills a gap or builds a step.' },
  plank: { id: 'plank', name: 'Plank', use: 'block', places: 'p', stack: 99, note: 'A thin platform: stand on it, or drop through it.' },
  pick: { id: 'pick', name: 'Stone pick', use: 'tool', stack: 1, note: 'Breaks soil and rock. Ward stone does not yield.' },
});

export interface Recipe {
  readonly id: string;
  readonly makes: ItemId;
  readonly count: number;
  readonly needs: Readonly<Partial<Record<ItemId, number>>>;
}

/** Made by hand, anywhere (v1; benches come later). */
export const RECIPES: readonly Recipe[] = Object.freeze([
  { id: 'pick', makes: 'pick', count: 1, needs: { stick: 3, stone: 3 } },
  { id: 'plank', makes: 'plank', count: 2, needs: { stick: 1 } },
]);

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
    for (const [id, n] of s.counts) {
      if (!(id in ITEMS) || this.counts.has(id as ItemId)) continue;
      const fit = Math.min(Math.floor(n), ITEMS[id as ItemId].stack);
      if (fit >= 1) this.counts.set(id as ItemId, fit);
    }
    s.hotbar.slice(0, HOTBAR_SLOTS).forEach((id, i) => {
      if (id !== null && this.counts.has(id as ItemId) && !this.hotbar.includes(id as ItemId)) this.hotbar[i] = id as ItemId;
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
