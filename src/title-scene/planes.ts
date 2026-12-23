/**
 * The title scene's planes (T-168): one canvas for each thing that moves by itself, stacked in depth order and slid by
 * the compositor. A native pixel is several device pixels, so anything that moves in whole native pixels creeps in
 * visible jumps. A plane is slid instead, by fractions of a device pixel, all layers in the same frame, and mostly
 * without painting it again.
 *
 * To rest between two device pixels and stay crisp, a plane is painted at the screen's own resolution (`fine`). Where
 * a native pixel is more than FINE_MAX device pixels (4K), that would cost much memory for steps too small to see:
 * there the land is painted small, enlarged by the page and slid by whole device pixels.
 */
const NAMES = [
  'sky', 'sun', 'moon', 'cloud0', 'cloud1', 'cloud2', 'base', 'range', 'mist0', 'woods', 'mist1', 'guardian', 'mist2',
  'vale', 'mist3', 'cliff', 'edge', 'air', 'bough',
] as const;
export type PlaneName = (typeof NAMES)[number];
const FINE_MAX = 4;
/** Never slid, so painted small. */
const FIXED: ReadonlySet<PlaneName> = new Set(['sky', 'base', 'bough']);
/** Fine on every screen: the slowest things, and the small ones that fly. */
const FINE: ReadonlySet<PlaneName> = new Set(['sun', 'moon', 'cloud0', 'cloud1', 'cloud2', 'air']);
/** Always on the move. The rest come to lie on whole device pixels, where they are sharpest, when the pointer rests. */
const ADRIFT: ReadonlySet<PlaneName> = new Set(['sun', 'moon', 'cloud0', 'cloud1', 'cloud2', 'mist0', 'mist1', 'mist2', 'mist3']);

/** How far past the view a plane is painted, native px: more than the pointer ever leans the nearest layer. */
export const MARGIN = 12;

interface Plane {
  name: PlaneName;
  c: HTMLCanvasElement;
  g: CanvasRenderingContext2D;
  /** Its painted box in the world, native px, and the scale it is painted at. */
  x: number; y: number; w: number; h: number; k: number;
  dx: number; dy: number;
  css: string; alpha: number; on: boolean;
}

/** The view, as scene.ts lays it out: native size, device pixels to a native one, page pixels to a native one. */
export interface View { vw: number; vh: number; n: number; css: number; gx: number; oy: number }

let versions = 0;

export class Planes {
  private readonly all = new Map<PlaneName, Plane>();
  private view: View = { vw: 1, vh: 1, n: 1, css: 1, gx: 0, oy: 0 };
  /** New whenever everything must be painted again: a new size or place in the view, or a new stack. */
  version = ++versions;
  /** How freely the leaning planes lie between device pixels: 1 while the pointer moves them, 0 once they rest. */
  loose = 0;

  constructor(host: Element) {
    try {
      for (const name of NAMES) {
        const c = document.createElement('canvas');
        c.className = 'ts-canvas';
        c.setAttribute('aria-hidden', 'true');
        c.hidden = true;
        c.width = c.height = 1;
        const g = c.getContext('2d', { alpha: name !== 'sky' });
        if (!g) throw new Error('no 2D context');
        this.all.set(name, { name, c, g, x: 0, y: 0, w: 0, h: 0, k: 1, dx: 0, dy: 0, css: '', alpha: 1, on: false });
        host.append(c);
      }
    } catch (e) {
      this.remove();
      throw e;
    }
  }

  remove(): void {
    for (const p of this.all.values()) p.c.remove();
  }

  /** Gives back the planes' memory while the title is away; the next layout() starts afresh. */
  release(): void {
    for (const p of this.all.values()) { p.w = 0; p.c.width = p.c.height = 1; }
    this.view = { ...this.view, vw: 0 };
  }

  layout(v: View): void {
    const o = this.view;
    if (o.vw === v.vw && o.vh === v.vh && o.n === v.n && o.css === v.css && o.gx === v.gx && o.oy === v.oy) return;
    this.view = v;
    this.version = ++versions;
    for (const p of this.all.values()) p.w = 0;
  }

  /**
   * Clears a plane for painting the world's box x0..x1, y0..y1 (as much of it as can come into view, `margin` past the
   * edges) and returns its context, in world units. Null when none of it can.
   */
  open(name: PlaneName, x0 = -Infinity, y0 = -Infinity, x1 = Infinity, y1 = Infinity, margin = MARGIN): CanvasRenderingContext2D | null {
    const p = this.all.get(name)!, { vw, vh, n, css, gx, oy } = this.view;
    const x = Math.max(Math.floor(x0), -gx - margin), y = Math.max(Math.floor(y0), -oy - margin);
    const w = Math.min(Math.ceil(x1), vw - gx + margin) - x, h = Math.min(Math.ceil(y1), vh - oy + margin) - y;
    if (w <= 0 || h <= 0) { this.hide(name); return null; }
    const k = FINE.has(name) || (n <= FINE_MAX && !FIXED.has(name)) ? n : 1, g = p.g;
    if (p.w !== w || p.h !== h || p.k !== k) {
      // Setting a canvas's size also clears it.
      if (p.c.width !== w * k || p.c.height !== h * k) { p.c.width = w * k; p.c.height = h * k; }
      p.c.style.width = `${w * css}px`;
      p.c.style.height = `${h * css}px`;
      p.c.classList.toggle('ts-fine', k > 1);
      p.w = w; p.h = h; p.k = k;
    }
    p.x = x; p.y = y;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, w, h);
    g.translate(-x, -y);
    this.place(p);
    this.show(name, 1);
    return g;
  }

  /** Slides a plane from where it was painted, native px (fractions welcome). */
  move(name: PlaneName, dx: number, dy: number): void {
    const p = this.all.get(name)!;
    p.dx = dx; p.dy = dy;
    this.place(p);
  }

  show(name: PlaneName, alpha: number): void {
    const p = this.all.get(name)!, on = alpha > 0.003;
    if (p.on !== on) { p.on = on; p.c.hidden = !on; }
    const a = Math.round(alpha * 500) / 500;
    if (on && p.alpha !== a) { p.alpha = a; p.c.style.opacity = String(a); }
  }
  hide(name: PlaneName): void { this.show(name, 0); }

  private place(p: Plane): void {
    const { n, css, gx, oy } = this.view;
    const free = p.k === 1 ? 0 : ADRIFT.has(p.name) ? 1 : this.loose;
    const at = (v: number) => { const whole = Math.round(v * n) / n; return (whole + (v - whole) * free) * css; };
    const t = `translate3d(${at(p.x + p.dx + gx).toFixed(3)}px, ${at(p.y + p.dy + oy).toFixed(3)}px, 0)`;
    if (t !== p.css) { p.css = t; p.c.style.transform = t; }
  }
}
