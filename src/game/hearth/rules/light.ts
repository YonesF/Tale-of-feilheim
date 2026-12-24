/**
 * How far the land remembers (T-176): round the Hearth and every lit waylight, with an edge that wanders. Asked for every
 * cell that is drawn, so the circles are kept as squares of numbers and the edge as a small table.
 */
import { HEARTH, WAY } from '../data/balance.ts';
import { objOf } from '../data/objects.ts';
import { vnoise } from '../gen/noise.ts';
import type { Realm } from '../state.ts';
import type { World } from '../world.ts';

export interface Lit { readonly c: number; readonly r: number; readonly reach: number; readonly id: number; readonly hearth: boolean }
export class Memory {
  lit: Lit[] = [];
  /** Grows from 0 to 1 as a new light spreads. */
  private readonly grown = new Map<number, number>();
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
      const base = hearth ? HEARTH[s.hearth.level - 1]!.reach + bonus : WAY.reach + (s.hearth.level >= WAY.moreAt ? WAY.more : 0) + wayBonus;
      list.push({ id: t.id, hearth, c: t.c + o.w / 2, r: t.r + o.h / 2, reach: base * (hearth && t.d?.dim ? 0.7 : 1) });
      if (!this.grown.has(t.id)) this.grown.set(t.id, 0);
    }
    for (const id of [...this.grown.keys()]) if (!list.some((l) => l.id === id)) this.grown.delete(id);
    this.lit = list;
  }
  /** Lets new light spread; true while any still does. */
  grow(dt: number, at = 0.45): boolean {
    let moving = false;
    for (const [id, g] of this.grown) if (g < 1) { this.grown.set(id, Math.min(1, g + dt * at)); moving = true; }
    return moving;
  }
  settle(): void { for (const id of this.grown.keys()) this.grown.set(id, 1); }
  reachOf(l: Lit): number { const g = this.grown.get(l.id) ?? 1; return l.reach * (1 - (1 - g) ** 3); }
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
