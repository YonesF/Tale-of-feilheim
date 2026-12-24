/**
 * Boxes seen from a corner (T-175): blocks, chests and furniture all stand on the same floor, two across for one down.
 * x runs down to the right, y down to the left, z up. The top takes the most light, then the left side, then the right.
 */
import { of } from './core.ts';
import type { Icon, M, Pt } from './sculpt.ts';

/** The dark inside things. */
export const VOID: M = of('basalt', 'stone');
const N = { t: [-0.1, -0.52] as Pt, l: [-0.46, 0.3] as Pt, r: [0.66, 0.26] as Pt };
type Side = keyof typeof N;

export class Iso {
  private readonly k: Icon;
  private readonly cx: number;
  private readonly cy: number;
  /** `cx, cy`: where the back corner of the floor lies. */
  constructor(k: Icon, cx: number, cy: number) { this.k = k; this.cx = cx; this.cy = cy; }
  p(x: number, y: number, z: number): Pt { return [this.cx + x - y, this.cy + (x + y) / 2 - z]; }

  /** A box with its back lower corner at (x, y, z), `w` along x, `d` along y, `h` high. */
  box(x: number, y: number, z: number, w: number, d: number, h: number, m: M, o: { b?: number; top?: M; faces?: string } = {}): void {
    const b = o.b ?? 0, on = o.faces ?? 'tlr';
    this.k.one(() => {
      if (on.includes('l')) this.side('l', y + d, [[x, z], [x + w, z], [x + w, z + h], [x, z + h]], m, b);
      if (on.includes('r')) this.side('r', x + w, [[y, z], [y + d, z], [y + d, z + h], [y, z + h]], m, b);
      if (on.includes('t')) this.side('t', z + h, [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], o.top ?? m, b);
    });
  }
  /** A flat shape on a plane: 't' takes (x, y) at a height, 'l' (x, z) at a y, 'r' (y, z) at an x. */
  side(side: Side, at: number, pts: readonly Pt[], m: M, b = 0): void {
    this.k.poly(pts.map((q) => this.on(side, at, q)), m, { n: N[side], b, grain: side === 'l' ? 0.46 : side === 'r' ? -0.46 : 0.46 });
  }
  on(side: Side, at: number, [a, b]: Pt): Pt { return side === 't' ? this.p(a, b, at) : side === 'l' ? this.p(a, at, b) : this.p(at, a, b); }
  carve(side: Side, at: number, pts: readonly Pt[], by = -1.2): void { this.k.carve(pts.map((q) => this.on(side, at, q)), by, 0); }
}
