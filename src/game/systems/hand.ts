/**
 * The hand (T-055, D-048): what the wanderer does with the item in the selected hotbar slot. A cursor snaps to the
 * tile under the mouse within reach, or past reach to the first ground on the way toward it (D-056), or steps from
 * the wanderer along the right stick, or (keys only) faces ahead; holding Use
 * with the pick breaks the tile under it, and with a block places one, within reach. Broken tiles and the dig
 * site's forage drop items that roll to the floor and are pulled in when the wanderer comes close. The blade keeps
 * its own key: the hotbar holds tools, blocks and materials. No DOM: the host edits tiles and plays sounds.
 */
import { ALL_RECIPES, Bag, ITEMS, type ItemId } from './craft.ts';
import { DIGGABLE, REACH, STATIONS, canPlace, digInfo, digTime, inReach, isLoose, type Body } from './dig.ts';

/** The item a station or forage at (c, r) gives back when the ground under it goes, or null if none stands there. */
const DIGGABLE_AT = (tiles: readonly string[], c: number, r: number): ItemId | null => {
  const ch = tiles[r]?.[c] ?? '';
  return ch in STATIONS || isLoose(ch) ? DIGGABLE[ch].drops : null;
};
import type { AreaDef, AreaId } from '../world/types.ts';

/** How fast placing repeats while Use is held (s), as a held click keeps building in the games this follows. */
export const PLACE_REPEAT = 0.15;
/** How close an item must come before it is pulled in, and how close before it is in the bag (px). */
// Reach is a little more than the hand's, so what the pick breaks at full reach still comes to the bag (T-055 playtest).
export const PULL = { reach: 88, take: 10, speed: 200 } as const;
/** An item from a broken tile waits this long before it can be pulled in, so it is seen to fall (s). */
export const DROP_SETTLE = 0.35;

export interface Drop {
  item: ItemId;
  x: number;
  y: number;
  vy: number;
  age: number;
  /** Set on forage: its key, counted as gathered once it is picked up (T-056). */
  forage?: string;
}

/** A forage item's key: its area and place, so a repainted or reordered area keeps it (T-056). */
export const forageKey = (area: AreaId, x: number, y: number): string => `${area}:${x},${y}`;

/** What the hand reads of the world each step. */
export interface HandWorld {
  readonly area: AreaDef;
  readonly tileSize: number;
  readonly player: Body;
  readonly facing: 1 | -1;
  /** Everything a new block must not trap: the wanderer and the foes. */
  readonly bodies: readonly Body[];
  /** Whether tile (c, r) holds a body up (solid or one-way). */
  floorAt(c: number, r: number): boolean;
  /** Writes a tile and its cell, and marks the chunks it changes for painting again. */
  editTile(c: number, r: number, ch: string): void;
}

/** What the player is doing with the hand this step. */
export interface HandInput {
  /** The pointer over the world in px, when the mouse aims. */
  pointer: { x: number; y: number } | null;
  /** The right stick (−1…1), when a gamepad aims. */
  stick: { x: number; y: number } | null;
  /** Use held: the mouse button, F, or the left trigger. */
  use: boolean;
  /** Keys only: Up or Down held turn the facing aim above or below. */
  up: boolean;
  down: boolean;
}

export interface HandEvents {
  broke?(c: number, r: number, ch: string, item: ItemId): void;
  placed?(c: number, r: number, ch: string): void;
  chip?(c: number, r: number): void;
  took?(item: ItemId): void;
}

export class Hand {
  readonly bag = new Bag();
  /**
   * The tile the cursor is on, and whether Use would do something there; null when there is nothing to mark (open
   * air, out of reach, an area that is not editable), so no box trails the mouse about the screen (D-056).
   */
  cursor: { c: number; r: number; ok: boolean } | null = null;
  /** The tile being broken and how long it has been struck (s). */
  mining: { c: number; r: number; t: number; time: number; pick: ItemId } | null = null;
  private placeWait = 0;
  private chipT = 0;
  private readonly drops = new Map<AreaId, Drop[]>();
  /** Forage picked up (saved). */
  private readonly gathered = new Set<string>();
  /** Forage laid out this session, picked up or not (so entering again does not lay it twice). */
  private readonly laid = new Set<string>();
  events: HandEvents = {};

  /** Whether the wanderer has no pick and cannot make the first one from what is carried (T-068). */
  needsFirstPick(): boolean {
    const pick = ALL_RECIPES.find((r) => r.makes === 'stone-pick');
    return !this.hasPick() && !(pick && this.bag.canCraft(pick));
  }

  /** Whether the bag holds a pick. */
  private hasPick(): boolean {
    return this.bag.entries().some(([id]) => ITEMS[id]?.family === 'pick');
  }

  /** The forage picked up, for the save. */
  gatheredKeys(): string[] {
    return [...this.gathered];
  }

  /** The items lying in every area, for the save: [item, x, y] (forage still lying is laid again from the area). */
  dropsState(): Record<string, Array<[string, number, number]>> {
    const out: Record<string, Array<[string, number, number]>> = {};
    for (const [area, list] of this.drops) {
      const kept = list.filter((d) => !d.forage).map((d): [string, number, number] => [d.item, Math.round(d.x), Math.round(d.y)]);
      if (kept.length) out[area] = kept;
    }
    return out;
  }

  /** Restores the forage picked up and the items left lying from a save; unknown items are dropped. */
  restore(gathered: readonly string[], drops: Readonly<Record<string, ReadonlyArray<readonly [string, number, number]>>>): void {
    this.gathered.clear();
    this.laid.clear();
    this.drops.clear();
    for (const k of gathered) this.gathered.add(k);
    for (const [area, list] of Object.entries(drops)) {
      const out: Drop[] = [];
      for (const [item, x, y] of list) if (item in ITEMS) out.push({ item: item as ItemId, x, y, vy: 0, age: DROP_SETTLE });
      if (out.length) this.drops.set(area as AreaId, out);
    }
  }

  /**
   * Lifts each item lying inside ground to the first open tile above it, or lets it go if none (T-059): an item
   * saved where the ground has since changed (the Old Well grew into the Undercroft) is never lost in the rock.
   */
  unbury(area: AreaId, open: (c: number, r: number) => boolean, tile: number): void {
    const list = this.drops.get(area);
    if (!list) return;
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      const c = Math.floor(d.x / tile);
      let r = Math.floor((d.y - 1) / tile);
      if (open(c, r)) continue;
      while (r >= 0 && !open(c, r)) r--;
      if (r < 0) list.splice(i, 1);
      else d.y = (r + 1) * tile;
    }
  }

  /** The items lying in `area`. */
  dropsIn(area: AreaId): readonly Drop[] {
    return this.drops.get(area) ?? [];
  }

  /** On entering an area: its forage lies ready, except what was gathered before. */
  enter(area: AreaDef): void {
    const list = this.drops.get(area.id) ?? [];
    area.forage?.forEach((f) => {
      const key = forageKey(area.id, f.x, f.y);
      if (this.gathered.has(key) || this.laid.has(key)) return;
      this.laid.add(key);
      if (f.item in ITEMS) list.push({ item: f.item as ItemId, x: f.x, y: f.y, vy: 0, age: DROP_SETTLE, forage: key });
    });
    this.drops.set(area.id, list);
    this.mining = null;
    this.cursor = null;
  }

  /** Drops an item at (x, y) in `area`. */
  drop(area: AreaId, item: ItemId, x: number, y: number): void {
    const list = this.drops.get(area) ?? [];
    list.push({ item, x, y, vy: -60, age: 0 });
    this.drops.set(area, list);
  }

  /** The tile the cursor names this step, before reach is checked. */
  aim(w: HandWorld, inp: HandInput): { c: number; r: number; past?: true } {
    const T = w.tileSize;
    const p = w.player;
    const cx = p.x + p.w / 2;
    const pc = Math.floor(cx / T);
    const feet = Math.floor((p.y + p.h - 1) / T);
    if (inp.pointer) return this.aimPointer(w, inp.pointer);
    if (inp.stick && (inp.stick.x !== 0 || inp.stick.y !== 0)) {
      const pr = Math.floor((p.y + p.h / 2) / T);
      return { c: pc + Math.round(inp.stick.x * REACH.cols), r: pr + Math.round(inp.stick.y * REACH.rows) };
    }
    // Keys: the tile beneath the feet when Down is held, above the head with Up, else the one ahead at the
    // wanderer's middle, or at the feet if that one is open.
    if (inp.down) return { c: pc, r: feet + 1 };
    if (inp.up) return { c: pc, r: Math.floor(p.y / T) - 1 };
    const ahead = pc + w.facing;
    // Forage at the feet, ahead or underfoot, is what the hand reaches for first (T-068).
    if (isLoose(w.area.tiles[feet]?.[ahead])) return { c: ahead, r: feet };
    if (isLoose(w.area.tiles[feet]?.[pc])) return { c: pc, r: feet };
    const mid = Math.floor((p.y + p.h / 2) / T);
    const held = this.bag.held;
    const wantsTile = held !== null && ITEMS[held].use === 'tool';
    if (wantsTile && !digInfo(w.area.tiles, ahead, mid) && digInfo(w.area.tiles, ahead, feet)) return { c: ahead, r: feet };
    return { c: ahead, r: held !== null && ITEMS[held].places ? feet : mid };
  }

  /**
   * The mouse's tile (D-056): the tile under it when that is in reach, as in the games this follows; past reach, a
   * step at a time from the wanderer's middle toward it, the first ground on the way (the pick's face to dig, or the
   * open tile beside it for a block), else the last tile still in reach, marked `past`: only shown if Use would act
   * there, so no box slides along the edge of the reach over the sky. The cursor never leaves the reach.
   */
  private aimPointer(w: HandWorld, pointer: { x: number; y: number }): { c: number; r: number; past?: true } {
    const T = w.tileSize;
    const p = w.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const tc = Math.floor(pointer.x / T);
    const tr = Math.floor(pointer.y / T);
    if (inReach(tc, tr, cx, cy, T)) return { c: tc, r: tr };
    const pc = Math.floor(cx / T);
    const pr = Math.floor(cy / T);
    const dc = tc - pc;
    const dr = tr - pr;
    const steps = Math.max(Math.abs(dc), Math.abs(dr));
    const held = this.bag.held;
    const places = held !== null && Boolean(ITEMS[held].places);
    let last = { c: pc, r: pr };
    for (let i = 1; i <= steps; i++) {
      const c = pc + Math.round((dc * i) / steps);
      const r = pr + Math.round((dr * i) / steps);
      if (!inReach(c, r, cx, cy, T)) break;
      const ch = w.area.tiles[r]?.[c] ?? '';
      if (ch === '') break;
      if (ch !== '.' && (w.floorAt(c, r) || digInfo(w.area.tiles, c, r) !== null)) {
        if (!places || i === 1) return { c, r };
        // A diagonal step meets the ground only at a corner, where a block has nothing to lean on: take the open
        // tile beside the ground instead, which shares an edge with it.
        if (last.c !== c && last.r !== r)
          for (const n of [{ c: last.c, r }, { c, r: last.r }])
            if (w.area.tiles[n.r]?.[n.c] === '.' && inReach(n.c, n.r, cx, cy, T)) return n;
        return last;
      }
      last = { c, r };
    }
    return { ...last, past: true };
  }

  update(dt: number, w: HandWorld, inp: HandInput): void {
    const T = w.tileSize;
    const p = w.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    this.placeWait = Math.max(0, this.placeWait - dt);
    const { c, r, past } = this.aim(w, inp);
    const held = this.bag.held;
    const def = held ? ITEMS[held] : null;
    const reach = inReach(c, r, cx, cy, T);
    const editable = Boolean(w.area.editable);
    let ok = false;
    // Only a pick digs (an axe fells, T-063), and only ground no harder than its power; forage set into the ground
    // breaks under any hand, a pick, a block or none (T-068).
    const digs = def?.use === 'tool' && def.family === 'pick';
    const power = digs ? (def.power ?? 0) : 0;
    const breaks = digs || isLoose(w.area.tiles[r]?.[c]);
    if (breaks) ok = editable && reach && digInfo(w.area.tiles, c, r, power) !== null;
    // Anything that names a tile is built with: blocks, bricks and the stations (T-063).
    else if (def?.places) ok = editable && reach && canPlace(w.area.tiles, c, r, T, w.bodies, def.places);
    // A box only where it means something (D-056): a refusal is shown on ground the pick meets in reach (ward stone,
    // rock too hard) and on open air a block cannot lean on, never over the sky, past reach, or in a warded area.
    const ch = w.area.tiles[r]?.[c] ?? '';
    const shown =
      ok ||
      (!past &&
        editable &&
        reach &&
        (breaks ? ch !== '.' && ch !== '' && (digInfo(w.area.tiles, c, r) !== null || w.floorAt(c, r)) : Boolean(def?.places) && ch === '.'));
    this.cursor = shown ? { c, r, ok } : null;

    if (!inp.use || !ok) {
      if (!inp.use || !this.mining || this.mining.c !== c || this.mining.r !== r) this.mining = null;
    } else if (breaks) {
      const info = digInfo(w.area.tiles, c, r, power)!;
      const by = def?.id ?? 'hand';
      // A new tile, or another pick in hand, starts the strike again at that pick's pace.
      if (!this.mining || this.mining.c !== c || this.mining.r !== r || this.mining.pick !== by) {
        this.mining = { c, r, t: 0, time: digTime(info, power), pick: by };
        this.chipT = 0;
      }
      this.mining.t += dt;
      this.chipT -= dt;
      if (this.chipT <= 0) {
        this.chipT = 0.12;
        this.events.chip?.(c, r);
      }
      if (this.mining.t >= this.mining.time) {
        const ch = w.area.tiles[r][c];
        w.editTile(c, r, '.');
        this.drop(w.area.id, info.drops, c * T + T / 2, r * T + T / 2);
        this.events.broke?.(c, r, ch, info.drops);
        // A station on the ground just broken has nothing to stand on: it comes away too, into the bag's reach.
        const above = r > 0 ? DIGGABLE_AT(w.area.tiles, c, r - 1) : null;
        if (above) {
          w.editTile(c, r - 1, '.');
          this.drop(w.area.id, above, c * T + T / 2, (r - 1) * T + T / 2);
        }
        this.mining = null;
      }
    } else if (def?.places && this.placeWait <= 0 && this.bag.take(def.id)) {
      w.editTile(c, r, def.places);
      this.placeWait = PLACE_REPEAT;
      this.events.placed?.(c, r, def.places);
    }

    this.updateDrops(dt, w);
  }

  private updateDrops(dt: number, w: HandWorld): void {
    const list = this.drops.get(w.area.id);
    if (!list?.length) return;
    const T = w.tileSize;
    const p = w.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i];
      d.age += dt;
      const dx = px - d.x;
      const dy = py - (d.y - 4);
      const dist = Math.hypot(dx, dy);
      if (d.age >= DROP_SETTLE && dist < PULL.reach && this.bag.room(d.item) > 0) {
        if (dist < PULL.take) {
          this.bag.add(d.item);
          // Before there is a pick, forage taken is not counted, so it lies there again on the next visit: stones
          // or sticks spent on blocks before the pick can never leave the wanderer short of one (R-E2, T-056).
          if (d.forage) {
            if (this.hasPick()) this.gathered.add(d.forage);
            else this.laid.delete(d.forage);
          }
          list.splice(i, 1);
          this.events.took?.(d.item);
          continue;
        }
        d.x += (dx / dist) * PULL.speed * dt;
        d.y += (dy / dist) * PULL.speed * dt;
        d.vy = 0;
        continue;
      }
      // Fall to the floor under it.
      d.vy = Math.min(300, d.vy + 600 * dt);
      const ny = d.y + d.vy * dt;
      const c = Math.floor(d.x / T);
      const below = Math.floor(ny / T);
      if (d.vy > 0 && w.floorAt(c, below) && Math.floor((d.y - 0.01) / T) < below) {
        d.y = below * T;
        d.vy = 0;
      } else if (!w.floorAt(c, Math.floor((ny - 1) / T))) d.y = ny;
      else d.vy = 0;
    }
  }
}
