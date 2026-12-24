/**
 * Water that keeps its amount (T-176): every wet cell first falls, then levels with its neighbours. Only cells that were
 * disturbed are looked at, so a quiet lake costs nothing.
 */
import { Cell } from '../../engine/physics.ts';
import { CELLS } from '../data/tiles.ts';
import type { World } from '../world.ts';

export class Water {
  private awake = new Set<number>();
  private readonly w: World;
  readonly changed: (c: number, r: number) => void;
  constructor(w: World, changed: (c: number, r: number) => void) { this.w = w; this.changed = changed; }
  /** Something changed here: this cell and the ones about it may flow. */
  stir(c: number, r: number): void { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (this.w.inside(c + x, r + y)) this.awake.add((r + y) * this.w.cols + c + x); }
  get busy(): number { return this.awake.size; }
  step(most = 1500): void {
    if (!this.awake.size) return;
    const { w } = this;
    const { water, tile, cols } = w;
    const next = new Set<number>();
    // From below upward, so that a column falls together.
    const list = [...this.awake].sort((a, b) => b - a);
    const open = (i: number) => i >= 0 && i < tile.length && CELLS[tile[i]!] !== Cell.Solid;
    const wake = (i: number) => { const c = i % cols; const r = (i - c) / cols; next.add(i); if (c > 0) next.add(i - 1); if (c < cols - 1) next.add(i + 1); if (r > 0) next.add(i - cols); next.add(i + cols); this.changed(c, r); };
    let n = 0;
    for (const i of list) {
      if (n++ > most) { next.add(i); continue; }
      let have = water[i]!;
      if (!have) continue;
      if (!open(i)) { water[i] = 0; wake(i); continue; }
      const below = i + cols;
      if (open(below) && water[below]! < 8) {
        const k = Math.min(have, 8 - water[below]!);
        water[below] = water[below]! + k;
        have -= k;
        water[i] = have;
        wake(i); wake(below);
        if (!have) continue;
        if (water[below]! < 8) continue;
      }
      const c = i % cols;
      const left = c > 0 && open(i - 1) ? water[i - 1]! : 99;
      const right = c < cols - 1 && open(i + 1) ? water[i + 1]! : 99;
      const side = left <= right ? -1 : 1;
      const low = Math.min(left, right);
      if (low === 99 || have - low < 2) {
        // A film one deep on a dry floor dries up instead of creeping for ever.
        if (have === 1 && low === 0 && !(open(below) && water[below]! > 0)) { water[i] = 0; wake(i); }
        continue;
      }
      const k = Math.max(1, (have - low) >> 1);
      water[i + side] = low + k;
      water[i] = have - k;
      wake(i); wake(i + side);
    }
    this.awake = next;
  }
}
