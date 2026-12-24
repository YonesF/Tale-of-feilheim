/**
 * How far the land remembers (T-176): round the Hearth and every lit waylight, with an edge that wanders. Asked for every
 * cell that is drawn, so the circles are kept as squares of numbers and the edge as a small table.
 */
import { WAY } from '../data/balance.ts';
import { objOf } from '../data/objects.ts';
import { vnoise } from '../gen/noise.ts';
import type { Realm } from '../state.ts';
import type { World } from '../world.ts';
import { reachNow } from './fire.ts';

export interface Lit { readonly c: number; readonly r: number; readonly reach: number; readonly id: number; readonly hearth: boolean }
export class Memory {
  lit: Lit[] = [];
  /** How far each light has spread so far; it follows what it should be. */
  private readonly now = new Map<number, number>();
  readonly edge = new Float32Array(512);
  whole = false;
  constructor(seed: number) { for (let i = 0; i < 512; i++) this.edge[i] = (vnoise(seed, 900, i, 0, 9, 1) - 0.5) * 7 + (vnoise(seed, 901, i, 0, 2.6, 1) - 0.5) * 2.4; }
  /** Reads the lights again: after building, breaking, a Tide, a new level. */
  read(w: World, s: Realm, bonus: number, wayBonus: number): void {
    this.whole = s.whole;
    const list: Lit[] = [];
    for (const t of w.things.values()) {
      if (t.k !== 'hearth' && t.k !== 'waylight') continue;
      const o = objOf(t.k);
      const hearth = t.k === 'hearth';
      if (!hearth && t.d?.out) continue;
      const base = hearth ? reachNow(s) + bonus : WAY.reach + (s.hearth.level >= WAY.moreAt ? WAY.more : 0) + wayBonus;
      list.push({ id: t.id, hearth, c: t.c + o.w / 2, r: t.r + o.h / 2, reach: base * (hearth && t.d?.dim ? 0.7 : 1) });
      if (!this.now.has(t.id)) this.now.set(t.id, 0);
    }
    for (const id of [...this.now.keys()]) if (!list.some((l) => l.id === id)) this.now.delete(id);
    this.lit = list;
  }
  /** Lets the light run out to where it should be, quick at first and then slower; true while any still does. */
  grow(dt: number): boolean {
    let moving = false;
    for (const l of this.lit) {
      const at = this.now.get(l.id) ?? 0;
      const gap = l.reach - at;
      if (Math.abs(gap) < 0.02) { if (gap) this.now.set(l.id, l.reach); continue; }
      const by = Math.max(1.2, Math.abs(gap) * 1.5) * dt;
      this.now.set(l.id, Math.abs(gap) <= by ? l.reach : at + Math.sign(gap) * by);
      moving = true;
    }
    return moving;
  }
  settle(): void { for (const l of this.lit) this.now.set(l.id, l.reach); }
  reachOf(l: Lit): number { return this.now.get(l.id) ?? l.reach; }
  /** Cells inside the light by this many; below nought outside. */
  depth(c: number, r: number): number {
    if (this.whole) return 99;
    let best = -999;
    for (const l of this.lit) {
      const dx = c + 0.5 - l.c;
      const dy = (r + 0.5 - l.r) * 1.12;
      const reach = this.reachOf(l);
      if (Math.abs(dx) > reach + 6 || Math.abs(dy) > reach + 6) continue;
      const a = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 255.99);
      const d = reach + this.edge[(a + l.id * 37) & 511]! * Math.min(1, reach / 20) - Math.hypot(dx, dy);
      if (d > best) best = d;
    }
    return best;
  }
  has(c: number, r: number): boolean { return this.depth(c, r) >= 0; }
}
