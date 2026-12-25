/**
 * The ground a Hearthwild world is made of, and what stands on it (T-176). Terrain is typed arrays, one byte a cell;
 * objects are records with an index by cell, so that anything can be asked about any place at once. No picture, no
 * sound, no DOM: the generator, the rules and the tests use it as it is.
 */
import { Cell, type TileMap } from '../engine/physics.ts';
import { objOf, type Obj } from './data/objects.ts';
import { CELLS, LADDER, SOILS, T_AIR, T_EDGE } from './data/tiles.ts';

export const TILE = 16;
/** A stack in a bag, or nothing. */
export type Slot = { id: string; n: number } | null;
export interface Placed {
  readonly id: number;
  readonly k: string;
  c: number;
  r: number;
  flip: boolean;
  /** What it keeps. */
  bag?: Slot[];
  /** Everything else about it: open, lit, locked, prices, growth, owner. */
  d?: Record<string, string | number | boolean>;
}
export interface Site { readonly kind: string; readonly name: string; readonly c: number; readonly r: number; readonly w: number; readonly h: number; found?: boolean; readonly lock?: string; open?: boolean }
export interface Landing { readonly stratum: string; readonly c: number; readonly r: number; rung: boolean }

export class World {
  readonly size = TILE;
  readonly tile: Uint8Array;
  readonly wall: Uint8Array;
  /** Water, 0 dry to 8 full. */
  readonly water: Uint8Array;
  /** 1 once seen, for the map. */
  readonly seen: Uint8Array;
  /** Row of the first ground in each column as the land was made, and which land it is. */
  readonly top: Int16Array;
  readonly land: Uint8Array;
  readonly things = new Map<number, Placed>();
  private readonly at: readonly [Uint16Array, Uint16Array];
  private nextId = 1;
  /** While friends build here too, each game numbers what it sets down out of a share of its own: every `of`-th, from `turn` (T-180). */
  share = { of: 1, turn: 0 };
  sites: Site[] = [];
  landings: Landing[] = [];
  spawn = { c: 0, r: 0 };
  readonly cols: number;
  readonly rows: number;
  /** Called with a cell whenever its tile, wall or water changes. */
  onCell: ((c: number, r: number) => void) | null = null;
  onThing: ((t: Placed, gone: boolean) => void) | null = null;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    const n = cols * rows;
    this.tile = new Uint8Array(n);
    this.wall = new Uint8Array(n);
    this.water = new Uint8Array(n);
    this.seen = new Uint8Array(n);
    this.top = new Int16Array(cols);
    this.land = new Uint8Array(cols);
    this.at = [new Uint16Array(n), new Uint16Array(n)];
    this.shut = new Uint8Array(n);
    const map = (bar: number): TileMap => ({
      cols, rows, size: TILE,
      cell: (c, r) => {
        if (r < 0) return Cell.Air;
        const i = r * cols + c;
        return this.shut[i]! >= bar ? Cell.Solid : (CELLS[this.tile[i]!] as Cell);
      },
    });
    this.forPlayer = map(2);
    this.forFoe = map(1);
  }

  inside(c: number, r: number): boolean { return c >= 0 && r >= 0 && c < this.cols && r < this.rows; }
  get(c: number, r: number): number { return c < 0 || c >= this.cols || r >= this.rows ? T_EDGE : r < 0 ? T_AIR : this.tile[r * this.cols + c]!; }
  back(c: number, r: number): number { return this.inside(c, r) ? this.wall[r * this.cols + c]! : 0; }
  wet(c: number, r: number): number { return this.inside(c, r) ? this.water[r * this.cols + c]! : 0; }
  set(c: number, r: number, n: number): void {
    if (!this.inside(c, r)) return;
    const i = r * this.cols + c;
    if (this.tile[i] === n) return;
    this.tile[i] = n;
    if (CELLS[n] === Cell.Solid) this.water[i] = 0;
    this.onCell?.(c, r);
  }
  setBack(c: number, r: number, n: number): void {
    if (!this.inside(c, r)) return;
    const i = r * this.cols + c;
    if (this.wall[i] === n) return;
    this.wall[i] = n;
    this.onCell?.(c, r);
  }
  /** Whether there is nothing between here and the sky, however the land has been dug or built on since. */
  sky(c: number, r: number): boolean { for (let y = r - 1, end = Math.max(0, r - 60); y > end; y--) if (this.solid(c, y)) return false; return this.inside(c, r) && r < 122; }
  solid(c: number, r: number): boolean { return CELLS[this.get(c, r)] === Cell.Solid; }
  ladder(c: number, r: number): boolean { return LADDER[this.get(c, r)] === 1; }
  soil(c: number, r: number): boolean { return SOILS.has(this.get(c, r)); }

  /** The world as the player meets it (doors open for them unless locked), and as everything else does. */
  readonly forPlayer: TileMap;
  readonly forFoe: TileMap;
  /** 1 a door only the player may use, 2 one nobody may. */
  private readonly shut: Uint8Array;

  // ── What stands in it ──────────────────────────────────────────────────────
  def(t: Placed): Obj { return objOf(t.k); }
  thing(c: number, r: number, layer: 0 | 1): Placed | null {
    if (!this.inside(c, r)) return null;
    const id = this.at[layer][r * this.cols + c]!;
    return id ? this.things.get(id) ?? null : null;
  }
  /** Whatever is there, what stands in front first. */
  any(c: number, r: number): Placed | null { return this.thing(c, r, 1) ?? this.thing(c, r, 0); }
  put(k: string, c: number, r: number, more: Partial<Omit<Placed, 'id' | 'k' | 'c' | 'r'>> = {}, id?: number): Placed {
    const n = id ?? this.free();
    const t: Placed = { id: n, k, c, r, flip: false, ...more };
    // Whatever has room inside has it from the start, whoever set it there: a window that opens on nothing breaks.
    const { slots } = objOf(k);
    if (slots && !t.bag) t.bag = Array.from({ length: slots }, () => null);
    this.things.set(n, t);
    this.mark(t, n);
    this.onThing?.(t, false);
    return t;
  }
  take(t: Placed): void {
    if (this.things.get(t.id) !== t) return;
    this.mark(t, 0);
    this.things.delete(t.id);
    this.onThing?.(t, true);
  }
  /** Turns one thing into another in its place, as a sapling into a tree. */
  become(t: Placed, k: string, c = t.c, r = t.r): Placed { this.take(t); return this.put(k, c, r, { flip: t.flip }); }
  private free(): number {
    const { of, turn } = this.share;
    while (this.things.has(this.nextId) || this.nextId % of !== turn) this.nextId = this.nextId >= 65535 ? 1 : this.nextId + 1;
    const n = this.nextId;
    this.nextId = n >= 65535 ? 1 : n + 1;
    return n;
  }
  private mark(t: Placed, n: number): void {
    const d = objOf(t.k);
    const grid = this.at[d.layer];
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (this.inside(t.c + x, t.r + y)) grid[(t.r + y) * this.cols + t.c + x] = n;
    if (d.tags.includes('door')) this.bar(t, n === 0);
  }
  /** Doors keep out what may not pass; a locked one keeps out everybody. */
  bar(t: Placed, gone = false): void {
    const d = objOf(t.k);
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (this.inside(t.c + x, t.r + y)) this.shut[(t.r + y) * this.cols + t.c + x] = gone || t.d?.forced || t.d?.up ? 0 : t.d?.lock || t.d?.sealed || d.tags.includes('hatch') ? 2 : 1;
  }
  /** Nothing of the same layer in the way. */
  clear(c: number, r: number, w: number, h: number, layer: 0 | 1, except?: Placed): boolean {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!this.inside(c + x, r + y)) return false;
      const t = this.thing(c + x, r + y, layer);
      if (t && t !== except) return false;
    }
    return true;
  }
  *near(c: number, r: number, reach: number): Generator<Placed> {
    for (const t of this.things.values()) {
      const d = objOf(t.k);
      if (Math.abs(t.c + d.w / 2 - c) <= reach && Math.abs(t.r + d.h / 2 - r) <= reach) yield t;
    }
  }
}
