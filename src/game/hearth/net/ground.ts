/**
 * The ground of a shared world and what stands on it (T-180). Every game digs and builds in its own copy at once, notes
 * what it changed, and sends that along; the host does the same to its copy and tells everybody how each touched place
 * stands now. A guest leaves alone what it has changed itself until the host has answered to it, so a block one has just
 * laid never blinks. Water flows in the host's game alone.
 *
 * What things keep and say of themselves is changed in many places, so nobody has to report it: a few things are looked
 * over every frame and compared with what was last known of them.
 *
 * Pure: worlds and lists, no room and no picture (tests/hearth-net.test.ts).
 */
import { ITEMS, itemOf } from '../data/items.ts';
import { OBJECTS, objOf } from '../data/objects.ts';
import { TILES, WALLS } from '../data/tiles.ts';
import { add, mendBag, take } from '../rules/bag.ts';
import { mendMarks, num } from '../save.ts';
import type { Placed, Slot, World } from '../world.ts';

/** [0 taken, id] · [1 set down, id, kind, c, r, flip, bag, marks] · [2 as it stands, id, flip, bag, marks] · [3 changed by a guest, id, flip or -1, marks or 0, [slot, item, by how many][]] */
export type ThingOp = readonly unknown[];
export interface Parcel { /** Cells: index, tile, wall, over and over. From a guest: index, tile or -1, wall or -1, and the tile that was there. */ c?: number[]; /** Water: index, how much. */ u?: number[]; t?: ThingOp[] }
export interface GroundEvents {
  /** A thing keeps or says something else than it did, because somebody else changed it. */
  body(t: Placed, keys: readonly string[]): void;
  /** Host: what would not fit into a chest goes back to whoever put it there. */
  back?(slot: number, id: string, n: number): void;
  /** Host: something could not stand there; the guest takes it back into their hand. */
  refuse?(slot: number, id: number, k: string): void;
  /** Host: water was poured or scooped here. */
  stir?(c: number, r: number): void;
}
/** Clockwork that only the host's game counts. */
const TICKING = new Set(['t', 'fuel']);
const flatBag = (bag: readonly Slot[] | undefined): unknown => (bag ? bag.map((b) => (b ? [b.id, b.n] : 0)) : 0);
/** What there is to know of a thing besides where it stands, in one line; '' for what has nothing to say. */
export function lineOf(t: Placed): string {
  if (!t.bag && !t.d && !t.flip) return '';
  let d: Placed['d'] | 0 = 0;
  if (t.d) {
    const machine = !!objOf(t.k).machine;
    // Growth and damp creep; the last digits would be news every second.
    for (const k in t.d) { const v = t.d[k]; if (v === undefined || (machine && TICKING.has(k))) continue; (d ||= {})[k] = typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 50) / 50 : v; }
  }
  return t.bag || d || t.flip ? JSON.stringify([t.flip ? 1 : 0, flatBag(t.bag), d]) : '';
}
type Line = [number, ([string, number] | 0)[] | 0, NonNullable<Placed['d']> | 0];
const EMPTY: Line = [0, 0, 0];

export class Ground {
  readonly w: World;
  readonly slot: number;
  private readonly on: GroundEvents;
  /** While something from outside is being done here, it is not our own doing. */
  private quiet = false;
  private readonly cells = new Set<number>();
  private readonly wet = new Set<number>();
  private things: ThingOp[] = [];
  private readonly bodies = new Set<number>();
  private readonly known = new Map<number, string>();
  private scan: Iterator<Placed> | null = null;
  /** Guest: the ground as the host was last told of it or told us, and what has been sent and not yet been answered to. */
  private readonly told: { readonly tile: Uint8Array; readonly wall: Uint8Array } | null;
  private pend: { n: number; cells: Set<number>; /** By id: whether it was taken away here. */ things: Map<number, boolean> }[] = [];
  constructor(w: World, slot: number, on: GroundEvents) {
    this.w = w;
    this.slot = slot;
    this.on = on;
    w.share = { of: 4, turn: slot };
    this.told = slot ? { tile: w.tile.slice(), wall: w.wall.slice() } : null;
    for (const t of w.things.values()) { const q = lineOf(t); if (q) this.known.set(t.id, q); }
  }
  close(): void { this.w.share = { of: 1, turn: 0 }; }
  private get host(): boolean { return this.slot === 0; }

  // ── What happens here ──────────────────────────────────────────────────────
  cell(c: number, r: number): void { if (!this.quiet) this.cells.add(r * this.w.cols + c); }
  /** Water: the host's flows, a guest's is only what they pour or scoop. */
  water(c: number, r: number): void { if (!this.quiet && this.w.inside(c, r)) this.wet.add(r * this.w.cols + c); }
  thing(t: Placed, gone: boolean): void {
    if (this.quiet) return;
    if (gone) { this.known.delete(t.id); this.bodies.delete(t.id); this.things.push([0, t.id]); return; }
    // Written out when it is sent: whoever sets it down may still have something to say about it.
    this.things.push([1, t.id]);
    this.known.set(t.id, lineOf(t));
  }
  /** Looks over `n` more things. The whole world takes a quarter of a second or so. */
  look(n: number): void {
    this.scan ??= this.w.things.values();
    for (let k = 0; k < n; k++) {
      const q = this.scan.next();
      if (q.done) { this.scan = null; return; }
      const t = q.value;
      if (!t.bag && !t.d && !t.flip) continue;
      if (lineOf(t) !== (this.known.get(t.id) ?? '')) this.bodies.add(t.id);
    }
  }
  get size(): number { return this.w.things.size; }
  /** Guest: looks at the very things the host is about to speak of, so that nothing just done to one of them is written over. */
  glance(raw: unknown): void {
    const list = (raw as Parcel | null)?.t;
    for (const q of Array.isArray(list) ? list : []) { const t = Array.isArray(q) ? this.w.things.get(q[1] as number) : undefined; if (t && lineOf(t) !== (this.known.get(t.id) ?? '')) this.bodies.add(t.id); }
  }

  // ── Out ────────────────────────────────────────────────────────────────────
  /** Everything that changed here since the last time, as number `n`; null when nothing did. */
  tell(n = 0, bodies = true): Parcel | null {
    const { w } = this;
    const out: Parcel = {};
    const sent = new Set<number>();
    if (this.cells.size) {
      const c: number[] = [];
      const q = this.told;
      for (const i of this.cells) {
        const [tile, wall] = [w.tile[i]!, w.wall[i]!];
        if (!q) { c.push(i, tile, wall); continue; }
        if (tile === q.tile[i] && wall === q.wall[i]) continue;
        c.push(i, tile === q.tile[i] ? -1 : tile, wall === q.wall[i] ? -1 : wall, q.tile[i]!);
        q.tile[i] = tile;
        q.wall[i] = wall;
        sent.add(i);
      }
      if (c.length) out.c = c;
    }
    if (this.wet.size) { out.u = []; for (const i of this.wet) out.u.push(i, w.water[i]!); }
    const touched = new Map<number, boolean>();
    const list: ThingOp[] = [];
    for (const q of this.things) {
      const id = q[1] as number;
      touched.set(id, q[0] === 0);
      if (q[0] === 0) { list.push(q); continue; }
      const t = w.things.get(id);
      // Set down and gone again within one breath: only its going is told, and nobody minds that.
      if (!t) continue;
      const line = lineOf(t);
      const [f, b, d] = line ? (JSON.parse(line) as Line) : EMPTY;
      list.push([1, id, t.k, t.c, t.r, f, b, d]);
      if (line) this.known.set(id, line); else this.known.delete(id);
      this.bodies.delete(id);
    }
    if (bodies) {
      for (const id of this.bodies) {
        const t = w.things.get(id);
        if (!t) continue;
        const line = lineOf(t);
        const [f, b, d] = line ? (JSON.parse(line) as Line) : EMPTY;
        if (this.host) list.push([2, id, f, b, d]);
        else { const was = this.known.get(id); const q = patch(was ? (JSON.parse(was) as Line) : EMPTY, [f, b, d]); if (!q) { this.known.set(id, line); continue; } list.push([3, id, ...q]); }
        this.known.set(id, line);
        touched.set(id, false);
      }
      this.bodies.clear();
    }
    if (list.length) out.t = list;
    if (!this.host && (out.c || out.t)) this.pend.push({ n, cells: sent, things: touched });
    this.cells.clear();
    this.wet.clear();
    this.things = [];
    return out.c || out.u || out.t ? out : null;
  }

  // ── In ─────────────────────────────────────────────────────────────────────
  /** Host: does what a guest did. */
  obey(from: number, raw: unknown): void {
    const p = (raw && typeof raw === 'object' ? raw : {}) as Parcel;
    const { w } = this;
    const { cols } = w;
    const list = (v: unknown): number[] => (Array.isArray(v) ? v : []);
    const c = list(p.c);
    for (let k = 0; k + 3 < c.length; k += 4) {
      const [i, tile, wall, was] = [c[k]!, c[k + 1]!, c[k + 2]!, c[k + 3]!];
      if (!Number.isInteger(i) || i < 0 || i >= w.tile.length) continue;
      const here = TILES[w.tile[i]!];
      const next = TILES[tile];
      // Somebody has set a block there meanwhile: that one stays, and the later one goes back into the hand it came from.
      if (next && here && w.tile[i] !== was && !here.wild) { if (!next.wild && next.drop) this.on.back?.(from, next.drop, 1); }
      else if (next) w.set(i % cols, Math.floor(i / cols), tile);
      if (WALLS[wall]) w.setBack(i % cols, Math.floor(i / cols), wall);
      // Told back in any case: the guest waits for it.
      this.cells.add(i);
    }
    const u = list(p.u);
    for (let k = 0; k + 1 < u.length; k += 2) { const i = u[k]!; if (!Number.isInteger(i) || i < 0 || i >= w.water.length) continue; w.water[i] = Math.floor(num(u[k + 1], 0, 0, 8)); this.wet.add(i); this.on.stir?.(i % cols, Math.floor(i / cols)); }
    for (const q of Array.isArray(p.t) ? p.t : []) {
      if (!Array.isArray(q) || !Number.isInteger(q[1])) continue;
      const id = q[1] as number;
      const t = w.things.get(id);
      if (q[0] === 0) { if (t) w.take(t); else this.things.push([0, id]); }
      else if (q[0] === 1) {
        const [, , k, cc, rr, f, b, d] = q as [number, number, string, number, number, number, unknown, unknown];
        const o = OBJECTS.has(k) ? objOf(k) : null;
        if (t || !o || id < 1 || id > 65535 || id % 4 !== from || !w.inside(cc, rr) || !w.inside(cc + o.w - 1, rr + o.h - 1) || !w.clear(cc, rr, o.w, o.h, o.layer)) { if (t) this.bodies.add(id); if (o) this.on.refuse?.(from, id, k); continue; }
        w.put(k, cc, rr, { flip: f === 1, ...(b ? { bag: readBag(b, o.slots ?? 0) } : {}), ...(d ? { d: mendMarks(d) } : {}) }, id);
      } else if (q[0] === 3 && t) {
        const [, , f, d, b] = q as [number, number, number, unknown, unknown];
        if (f === 0 || f === 1) t.flip = f === 1;
        const keys: string[] = [];
        if (d && typeof d === 'object') { const now = (t.d ??= {}); const clean = mendMarks(d); for (const k in d as object) { if (k in clean) now[k] = clean[k]!; else delete now[k]; keys.push(k); } }
        if (Array.isArray(b) && t.bag) this.fill(from, t, b as [number, string, number][]);
        this.bodies.add(id);
        this.on.body(t, keys);
        // Somebody else has taken it away meanwhile, and whoever changed it has to hear that.
      } else if (q[0] === 3) this.things.push([0, id]);
    }
  }
  /** Puts in and takes out what a guest did, wherever it lies by now. What finds no room goes back to them. */
  private fill(from: number, t: Placed, list: readonly (readonly [number, string, number])[]): void {
    const bag = t.bag!;
    for (const [i, id, n] of list) if (n < 0 && typeof id === 'string') { const b = bag[i]; let left = Math.min(1e5, -n); if (b?.id === id) { const k = Math.min(left, b.n); b.n -= k; left -= k; if (b.n <= 0) bag[i] = null; } if (left > 0) take(bag, id, left); }
    for (const [i, id, n] of list) if (n > 0 && typeof id === 'string' && ITEMS.has(id)) {
      let left = Math.min(1e5, Math.floor(n));
      if (Number.isInteger(i) && i >= 0 && i < bag.length && (!bag[i] || bag[i]!.id === id)) { const has = bag[i]?.n ?? 0; const k = Math.min(left, itemOf(id).stack - has); if (k > 0) { bag[i] = { id, n: has + k }; left -= k; } }
      if (left > 0) left = add(bag, id, left);
      if (left > 0) this.on.back?.(from, id, left);
    }
  }
  /** Guest: how things stand with the host, who has everything up to number `ack`. Call `glance` and then `tell` first. */
  hear(ack: number, raw: unknown): void {
    const p = (raw && typeof raw === 'object' ? raw : {}) as Parcel;
    const { w } = this;
    const { cols } = w;
    this.pend = this.pend.filter((q) => q.n > ack);
    const list = (v: unknown): number[] => (Array.isArray(v) ? v : []);
    this.quiet = true;
    try {
      const c = list(p.c);
      for (let k = 0; k + 2 < c.length; k += 3) {
        const [i, tile, wall] = [c[k]!, c[k + 1]!, c[k + 2]!];
        if (!TILES[tile] || !WALLS[wall] || !(i >= 0 && i < w.tile.length) || this.cells.has(i) || this.pend.some((q) => q.cells.has(i))) continue;
        w.set(i % cols, Math.floor(i / cols), tile);
        w.setBack(i % cols, Math.floor(i / cols), wall);
        if (this.told) { this.told.tile[i] = tile; this.told.wall[i] = wall; }
      }
      const u = list(p.u);
      for (let k = 0; k + 1 < u.length; k += 2) { const i = u[k]!; if (!(i >= 0 && i < w.water.length) || w.water[i] === u[k + 1] || this.wet.has(i)) continue; w.water[i] = Math.floor(num(u[k + 1], 0, 0, 8)); w.onCell?.(i % cols, Math.floor(i / cols)); }
      for (const q of Array.isArray(p.t) ? p.t : []) {
        if (!Array.isArray(q) || !Number.isInteger(q[1])) continue;
        const id = q[1] as number;
        const t = w.things.get(id);
        // Not answered to yet. But what had to make room here for something the host has since lost comes back.
        if (this.pend.some((x) => x.things.has(id)) && (t || q[0] !== 1 || this.pend.some((x) => x.things.get(id)))) continue;
        if (q[0] === 0) { if (t) { w.take(t); this.known.delete(id); } }
        else if (q[0] === 1) {
          const [, , k, cc, rr, f, b, d] = q as [number, number, string, number, number, number, unknown, unknown];
          if (!OBJECTS.has(k) || !w.inside(cc, rr)) continue;
          const o = objOf(k);
          if (t && t.k === k && t.c === cc && t.r === rr) { this.set(t, f, b, d); continue; }
          if (t) w.take(t);
          // Whatever stands in its place here has not been told of yet, and will be refused.
          for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const z = w.thing(cc + x, rr + y, o.layer); if (z) { w.take(z); this.known.delete(z.id); } }
          const made = w.put(k, cc, rr, { flip: f === 1, ...(b ? { bag: readBag(b, o.slots ?? 0) } : {}), ...(d ? { d: mendMarks(d) } : {}) }, id);
          this.known.set(id, lineOf(made));
        } else if (q[0] === 2 && t) { const [, , f, b, d] = q as [number, number, number, unknown, unknown]; if (!this.bodies.has(id)) this.set(t, f, b, d); }
      }
    } finally { this.quiet = false; }
  }
  /** Guest: something could not stand where it was set down here. */
  unput(id: number): Placed | null {
    const t = this.w.things.get(id) ?? null;
    this.quiet = true;
    try { if (t) this.w.take(t); } finally { this.quiet = false; }
    this.known.delete(id);
    this.bodies.delete(id);
    return t;
  }
  /** A thing as the host has it. Its bag and its marks stay the same objects: a window may be looking at them. */
  private set(t: Placed, f: number, b: unknown, d: unknown): void {
    t.flip = f === 1;
    if (Array.isArray(b)) { const bag = readBag(b, b.length); const to = (t.bag ??= []); to.length = bag.length; bag.forEach((x, i) => { const y = to[i]; if (!x || !y || y.id !== x.id || y.n !== x.n) to[i] = x; }); }
    const keys: string[] = [];
    if (d || t.d) { const now = (t.d ??= {}); const clean = mendMarks(d); for (const k of Object.keys(now)) if (!(k in clean)) { delete now[k]; keys.push(k); } for (const k in clean) if (now[k] !== clean[k]) { now[k] = clean[k]!; keys.push(k); } }
    this.known.set(t.id, lineOf(t));
    this.on.body(t, keys);
  }
}
const readBag = (raw: unknown, size: number): Slot[] => { const l = Array.isArray(raw) ? raw : []; return mendBag(l.map((b) => (Array.isArray(b) ? { id: b[0], n: b[1] } : null)), Math.max(size, l.length)); };
/** What a guest changed about a thing: its side, what it says, and what went in and out. Null when nothing did. */
function patch(was: Line, now: Line): [number, Record<string, unknown> | 0, [number, string, number][]] | null {
  const d: Record<string, unknown> = {};
  let any = false;
  const a = was[2] || {};
  const b = now[2] || {};
  for (const k in b) if (a[k] !== b[k]) { d[k] = b[k]; any = true; }
  for (const k in a) if (!(k in b)) { d[k] = null; any = true; }
  const bag: [number, string, number][] = [];
  const x = was[1] || [];
  const y = now[1] || [];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const p = x[i] || null;
    const q = y[i] || null;
    if (p && q && p[0] === q[0]) { if (p[1] !== q[1]) bag.push([i, p[0], q[1] - p[1]]); continue; }
    if (p) bag.push([i, p[0], -p[1]]);
    if (q) bag.push([i, q[0], q[1]]);
  }
  return any || bag.length || was[0] !== now[0] ? [was[0] === now[0] ? -1 : now[0], any ? d : 0, bag] : null;
}
