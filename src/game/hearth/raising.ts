/**
 * A house that goes up by itself (T-177): the ground is made level, then floor, walls, roof and all that stands in it
 * come one after the other, from the bottom up. What is not up yet when the world is written down goes up at once.
 */
import { CELLS, T_AIR, tileOf, WALL_KIND } from './data/tiles.ts';
import { objOf } from './data/objects.ts';
import { inTheWay } from './rules/build.ts';
import { kitOf, planOf } from './data/kits.ts';
import { tally, type Blueprint } from './state.ts';
import type { HearthGame } from './game.ts';

interface Piece { readonly c: number; readonly r: number; readonly tile?: number; readonly wall?: number; readonly thing?: string; readonly flip?: boolean }
/** Seconds between two pieces. */
const BEAT = 0.034;
/** So far aside it looks for a better place. */
const ASIDE = 16;
const FAR = 56;
/** So much may the ground under it rise and fall: rather little, and more only where there is nothing better near. */
const UNEVEN = 7;
const EVEN = 4;
export class Raising {
  private readonly left: Piece[] = [];
  private id = '';
  private at = { x: 0, y: 0 };
  private t = 0;
  private readonly g: HearthGame;
  constructor(g: HearthGame) { this.g = g; }
  get busy(): boolean { return this.left.length > 0; }
  plan(id: string): Blueprint { return planOf(id, this.g.hands.flip, (k) => objOf(k).w); }
  /** Where its upper left corner comes when the pointer is on a cell: on the ground, and never out of reach. */
  corner(plan: Blueprint, c: number, r: number): { c: number; r: number } {
    const key = `${plan.name}:${plan.w}:${this.g.hands.flip}:${c}:${r}`;
    const at = this.g.t;
    if (this.kept && this.kept.key === key && Math.abs(at - this.kept.t) < 0.2) return this.kept;
    let best: { c: number; r: number } | null = null;
    // Where the pointer is, or the nearest place beside it that will do: one click is enough.
    for (const most of [EVEN, UNEVEN]) for (let k = 0; k <= ASIDE * 2 && !best; k++) { const q = this.under(plan, c + (k & 1 ? (k + 1) >> 1 : -(k >> 1)), r); if (!this.no(plan, q.c, q.r, most)) best = q; }
    best ??= this.under(plan, c, r);
    this.kept = { key, t: at, ...best };
    return best;
  }
  /** The nearest place in the light that will do, when one click from here finds none: so many cells to walk. */
  spot(id: string, c: number, r: number): { x: number; y: number } | null {
    const plan = this.plan(id);
    for (let k = 0; k <= FAR * 2; k++) {
      const q = this.under(plan, c + (k & 1 ? (k + 1) >> 1 : -(k >> 1)), r);
      if (!this.no(plan, q.c, q.r)) return k <= ASIDE * 2 ? null : { x: (q.c + plan.w / 2) * 16, y: (q.r + plan.h - 1) * 16 };
    }
    return null;
  }
  private kept: { key: string; t: number; c: number; r: number } | null = null;
  private under(plan: Blueprint, c: number, r: number): { c: number; r: number } {
    const { w } = this.g;
    const c0 = c - (plan.w >> 1);
    const rows: number[] = [];
    for (let x = 0; x < plan.w; x++) rows.push(this.ground(c0 + x, r));
    rows.sort((a, b) => a - b);
    return { c: Math.max(4, Math.min(w.cols - plan.w - 4, c0)), r: rows[rows.length >> 1]! - plan.h + 1 };
  }
  /** The row one would stand on in this column, near a row. */
  private ground(c: number, r: number): number {
    const { w } = this.g;
    let y = Math.max(6, Math.min(w.rows - 8, r));
    for (let k = 0; k < 14 && w.solid(c, y - 1); k++) y--;
    for (let k = 0; k < 14 && !w.solid(c, y); k++) y++;
    return y;
  }
  /** Why it cannot go there, or null. */
  no(plan: Blueprint, c: number, r: number, most = UNEVEN): string | null {
    const { w } = this.g;
    if (this.busy) return 'One thing at a time.';
    if (!this.g.mem.lit.length) return 'Light the fire first.';
    const floor = r + plan.h - 1;
    if (r < 6 || floor > w.rows - 12) return 'There is no room for it here.';
    for (let x = -1; x <= plan.w; x++) {
      if (Math.abs(this.ground(c + x, floor) - floor) > most) return 'The ground is too steep here.';
      for (let y = r; y <= floor; y++) {
        const n = w.get(c + x, y);
        if (n !== T_AIR && !tileOf(n).wild) return 'Something is built here already.';
        if (WALL_KIND[w.back(c + x, y)]! >= 2) return 'Something is built here already.';
        const t = w.any(c + x, y);
        if (t && (objOf(t.k).cat !== 'wild' || objOf(t.k).tags.includes('cache'))) return inTheWay(objOf(t.k).name);
      }
      if (w.wet(c + x, floor - 1) || w.wet(c + x, floor)) return 'It would stand in water.';
    }
    // All of it: a counter just outside the light would be no counter.
    if (![0, plan.w >> 1, plan.w - 1].every((x) => this.g.mem.has(c + x, floor - 1))) return 'Put it nearer to the fire.';
    return null;
  }
  start(id: string, c: number, r: number): void {
    const { g } = this;
    const { w } = g;
    const plan = this.plan(id);
    const floor = r + plan.h - 1;
    this.id = id;
    this.at = { x: (c + plan.w / 2) * 16, y: floor * 16 };
    // The ground is made level first, and what grew there is not lost.
    for (let x = -1; x <= plan.w; x++) {
      for (let y = r; y < floor; y++) {
        const t = w.any(c + x, y);
        if (t) g.hands.gather(t, 1);
        if (w.get(c + x, y) !== T_AIR && (y < floor - 1 || (x >= 1 && x < plan.w - 1))) { w.set(c + x, y, T_AIR); g.chips((c + x) * 16 + 8, y * 16 + 8, 'soil', 2); }
        w.setBack(c + x, y, 0);
      }
      const earth = w.land[Math.max(0, Math.min(w.cols - 1, c + x))]!;
      for (let y = floor; y <= floor + UNEVEN; y++) if (CELLS[w.get(c + x, y)] !== 1) w.set(c + x, y, earth);
    }
    const { left } = this;
    const row = (y: number, f: (x: number) => void) => { for (let x = 0; x < plan.w; x++) f(x); void y; };
    for (let y = plan.h - 1; y >= 0; y--) row(y, (x) => {
      const tile = plan.tiles[y * plan.w + x]!;
      const wall = plan.walls[y * plan.w + x]!;
      if (tile) left.push({ c: c + x, r: r + y, tile });
      if (wall) left.push({ c: c + x, r: r + y, wall });
    });
    for (const q of plan.things) left.push({ c: c + q.x, r: r + q.y, thing: q.k, flip: q.flip });
    // Whoever stands where it goes up finds themselves inside it.
    const b = g.me.body;
    if (b.x + b.w > c * 16 && b.x < (c + plan.w) * 16) g.me.place(this.at.x - b.w / 2, floor * 16 - b.h - 0.5);
    g.feel.shake(0.2);
    g.sfx('crumble');
    this.t = 0.12;
  }
  step(dt: number): void {
    if (!this.left.length) return;
    this.t -= dt;
    for (let k = 0; this.t <= 0 && this.left.length && k < 6; k++) { this.t += BEAT; this.lay(this.left.shift()!, true); }
    if (!this.left.length) this.over(true);
  }
  /** Everything that is still to come, at once: before the world is written down. */
  finish(): void {
    if (!this.left.length) return;
    for (const q of this.left.splice(0)) this.lay(q, false);
    this.over(false);
  }
  private lay(q: Piece, show: boolean): void {
    const { g } = this;
    const x = q.c * 16 + 8;
    const y = q.r * 16 + 8;
    if (q.tile !== undefined) {
      g.w.set(q.c, q.r, q.tile);
      // Nobody is built into a wall.
      const b = g.me.body;
      if (CELLS[q.tile] === 1 && b.x + b.w > q.c * 16 && b.x < q.c * 16 + 16 && b.y + b.h > q.r * 16 && b.y < q.r * 16 + 16) g.me.place(this.at.x - b.w / 2, this.at.y - b.h - 0.5);
    } else if (q.wall !== undefined) g.w.setBack(q.c, q.r, q.wall);
    else if (q.thing) { const o = objOf(q.thing); if (g.w.clear(q.c, q.r, o.w, o.h, o.layer) && !(q.thing === 'counter' && g.town.counter())) { const t = g.w.put(q.thing, q.c, q.r, { flip: q.flip ?? false }); g.placed(t); } }
    tally(g.s, 'built');
    if (!show) return;
    g.dust(x, y + 8, q.wall !== undefined ? 1 : 2);
    g.chips(x, y, 'wood', q.thing ? 6 : 1);
    if (q.thing || this.left.length % 3 === 0) g.sfx(q.thing ? 'chest' : q.wall !== undefined ? 'step' : 'land');
  }
  private over(show: boolean): void {
    const { g } = this;
    g.changed();
    if (!show) return;
    const k = kitOf(this.id);
    g.burst(this.at.x, this.at.y - 40, 40, ['#ffe9a8', '#ffb45e', '#ffffff'], 90, 40);
    g.sfx('levelup');
    g.feel.shake(0.15);
    g.note(this.id, k.says);
    g.first(`kit:${this.id}`);
  }
}
