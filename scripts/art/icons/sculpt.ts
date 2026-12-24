/**
 * The icon sculptor (T-175): an item is laid down as solid shapes in a square of 24 units, each in a material, and
 * nothing has a colour until `finish()`. Every surface then takes the light of the rest of the game, from the upper
 * left, in the way its material does: metal in hard bands with a second dim light from below, wood along its grain,
 * stone in chips, crystal in facets. A shade is always a step of the material's own ramp.
 *
 * One drawing makes two pictures: 24 × 24 for a slot, and 48 × 48, with the finer work the larger one has room for,
 * for the pane that shows an item closely. Both are drawn at one art pixel to a kit cell.
 *
 * Units: x to the right, y down, (0, 0) the upper left corner. The outermost pixel all round stays clear for the
 * outline, so shapes stay within 1 to 23. Pure and deterministic.
 */
import { Pixmap, type Color } from '../../lib/pixmap.ts';
import { GLINT, STEPS, type RampId } from './core.ts';

export type Kind =
  | 'metal' | 'wood' | 'stone' | 'bone' | 'ember' | 'crystal' | 'obsidian' | 'earth' | 'cloth' | 'leather' | 'paper'
  | 'gem' | 'glass' | 'liquid' | 'wax' | 'plant' | 'soul' | 'fire' | 'ice';
export interface M { readonly r: RampId; readonly kind: Kind; }
export type Pt = readonly [number, number];
export type Pt3 = readonly [number, number, number];
export interface Look {
  /** Lifts (+) or sinks (−) the part, in ramp steps. */
  b?: number;
  /** The direction of the grain, in radians. */
  grain?: number;
}

export const UNITS = 24;
const L = [-0.46, -0.7, 0.546] as const;

const hash = (x: number, y: number): number => {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** Smooth value noise, 0 to 1. */
export const noise = (x: number, y: number): number => {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
};
/** The nearest of scattered points: how far off the border to the next one is, and that point's own two numbers. */
const cells = (x: number, y: number, size: number): [number, number, number] => {
  const X = x / size, Y = y / size, I = Math.floor(X), J = Math.floor(Y);
  let d1 = 9, d2 = 9, a = 0, b = 0;
  for (let j = J - 1; j <= J + 1; j++) for (let i = I - 1; i <= I + 1; i++) {
    const d = Math.hypot(i + 0.15 + 0.7 * hash(i, j) - X, j + 0.15 + 0.7 * hash(i + 71, j + 13) - Y);
    if (d < d1) { d2 = d1; d1 = d; a = hash(i + 5, j + 31); b = hash(i + 47, j + 3); } else if (d < d2) d2 = d;
  }
  return [(d2 - d1) * size, a, b];
};
const line = (d: number, stops: readonly Pt[]): number => {
  if (d <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (d <= stops[i][0]) {
    const [x0, y0] = stops[i - 1], [x1, y1] = stops[i];
    return y0 + ((y1 - y0) * (d - x0)) / (x1 - x0);
  }
  return stops[stops.length - 1][1];
};
const METAL: Pt[] = [[-0.9, 0.44], [-0.55, 0.2], [-0.2, 0.14], [0.15, 0.33], [0.5, 0.48], [0.7, 0.62], [0.84, 0.9], [0.94, 1]];

export class Icon {
  readonly S: number;
  readonly N: number;
  private readonly m: (M | null)[];
  private readonly n: Float32Array;
  private readonly u: Float32Array;
  private readonly v: Float32Array;
  private readonly bias: Float32Array;
  private readonly id: Int32Array;
  /** A fixed step (0 to 6), or −1; 7 is the glint. */
  private readonly ink: Int8Array;
  private next = 1;
  private held = 0;

  constructor(S: number) {
    this.S = S;
    const N = (this.N = Math.round(UNITS * S)), A = N * N;
    this.m = new Array<M | null>(A).fill(null);
    this.n = new Float32Array(A * 3);
    this.u = new Float32Array(A);
    this.v = new Float32Array(A);
    this.bias = new Float32Array(A);
    this.id = new Int32Array(A);
    this.ink = new Int8Array(A).fill(-1);
  }
  /** Whether this is the large picture, with room for finer work. */
  get big(): boolean { return this.S > 1; }

  /** Everything drawn inside is one part: no shadow where its pieces meet. */
  one(draw: () => void): void {
    const was = this.held;
    this.held = this.next++;
    draw();
    this.held = was;
  }
  private part(): number { return this.held || this.next++; }

  private lay(px: number, py: number, m: M, id: number, nx: number, ny: number, u: number, v: number, b: number): void {
    if (px < 1 || py < 1 || px >= this.N - 1 || py >= this.N - 1) return;
    const i = py * this.N + px, l = Math.hypot(nx, ny), k = l > 0.98 ? 0.98 / l : 1;
    nx *= k; ny *= k;
    this.m[i] = m; this.id[i] = id; this.ink[i] = -1; this.bias[i] = b;
    this.n[i * 3] = nx; this.n[i * 3 + 1] = ny; this.n[i * 3 + 2] = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    this.u[i] = u; this.v[i] = v;
  }
  private each(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number, px: number, py: number) => void): void {
    const S = this.S;
    for (let py = Math.max(0, Math.floor(y0 * S)); py < Math.min(this.N, Math.ceil(y1 * S)); py++)
      for (let px = Math.max(0, Math.floor(x0 * S)); px < Math.min(this.N, Math.ceil(x1 * S)); px++) f((px + 0.5) / S, (py + 0.5) / S, px, py);
  }

  /** Any closed shape. `round`: how far in from its edge the surface curves away; `n`: where its middle faces. */
  poly(pts: readonly Pt[], m: M, { round = 0, n = [0, 0], b = 0, grain = 0, keep }: Look & { round?: number; n?: Pt; keep?: (x: number, y: number) => boolean } = {}): void {
    const id = this.part(), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), c = Math.cos(grain), s = Math.sin(grain);
    this.each(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y, px, py) => {
      if (keep && !keep(x, y)) return;
      let inside = false, near = 1e9, ex = 0, ey = 0;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
        const len = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len));
        const qx = ax + (bx - ax) * t - x, qy = ay + (by - ay) * t - y, q = Math.hypot(qx, qy);
        if (q < near) [near, ex, ey] = [q, qx / (q || 1), qy / (q || 1)];
      }
      if (!inside) return;
      const k = round > 0 ? Math.max(0, 1 - near / round) ** 0.8 * 0.94 : 0;
      this.lay(px, py, m, id, ex * k + n[0] * (1 - k), ey * k + n[1] * (1 - k), x * c + y * s, -x * s + y * c, b);
    });
  }
  /** A closed shape through its points in curves. */
  blob(pts: readonly Pt[], m: M, o: Parameters<Icon['poly']>[2] = {}): void {
    const out: Pt[] = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n], d = pts[(i + 2) % n];
      for (let k = 0; k < 6; k++) {
        const t = k / 6, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
        out.push([f(0), f(1)]);
      }
    }
    this.poly(out, m, o);
  }
  rect(x: number, y: number, w: number, h: number, m: M, o: Parameters<Icon['poly']>[2] = {}): void {
    this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], m, o);
  }
  /** A limb through [x, y, radius] points: a haft, a rope, a horn. */
  tube(pts: readonly Pt3[], m: M, { b = 0, smooth = false }: Look & { smooth?: boolean } = {}): void {
    const id = this.part(), P: number[][] = [], step = 0.3;
    let along = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[Math.max(0, i - 1)], p = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
      const len = Math.hypot(c[0] - p[0], c[1] - p[1]), n = Math.max(1, Math.ceil(len / step));
      for (let k = 0; k < n + (i === pts.length - 2 ? 1 : 0); k++) {
        const t = k / n;
        const q = p.map((_, j) => (smooth ? 0.5 * (2 * p[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * p[j] + 4 * c[j] - d[j]) * t * t + (3 * p[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) : p[j] + (c[j] - p[j]) * t));
        P.push([...q, along + len * t, (c[0] - p[0]) / (len || 1), (c[1] - p[1]) / (len || 1)]);
      }
      along += len;
    }
    const best = new Map<number, number[]>();
    for (const [x0, y0, r, w, dx, dy] of P)
      this.each(x0 - r - 1, y0 - r - 1, x0 + r + 1, y0 + r + 1, (x, y, px, py) => {
        const R = Math.max(0.42, r), ex = x - x0, ey = y - y0, q = Math.hypot(ex, ey) / R;
        if (q > 1) return;
        const i = py * this.N + px, was = best.get(i);
        if (!was || q < was[0]) best.set(i, [q, px, py, ex / R, ey / R, w, -ex * dy + ey * dx]);
      });
    for (const [, px, py, nx, ny, u, v] of best.values()) this.lay(px, py, m, id, nx * 0.95, ny * 0.95, u, v, b);
  }
  ball(cx: number, cy: number, rx: number, ry: number, m: M, { rot = 0, b = 0, keep, flat = 1 }: Look & { rot?: number; flat?: number; keep?: (x: number, y: number) => boolean } = {}): void {
    const id = this.part(), R = Math.max(rx, ry), c = Math.cos(rot), s = Math.sin(rot);
    this.each(cx - R, cy - R, cx + R, cy + R, (x, y, px, py) => {
      if (keep && !keep(x, y)) return;
      const ex = x - cx, ey = y - cy, p = (ex * c + ey * s) / rx, q = (-ex * s + ey * c) / ry;
      if (p * p + q * q <= 1) this.lay(px, py, m, id, (p * c - q * s) * 0.96 * flat, (p * s + q * c) * 0.96 * flat, x, y, b);
    });
  }
  /** Something turned on a lathe about x = cx, through [y, radius] points from its top down: a vase, a post, a bottle. */
  lathe(cx: number, prof: readonly Pt[], m: M, { b = 0, smooth = true, keep }: Look & { smooth?: boolean; keep?: (x: number, y: number) => boolean } = {}): void {
    const id = this.part(), y0 = prof[0][0], y1 = prof[prof.length - 1][0], R = Math.max(...prof.map((p) => p[1]));
    const at = (y: number): number => {
      let i = 0;
      while (i < prof.length - 2 && y > prof[i + 1][0]) i++;
      const [ya, ra] = prof[i], [yb, rb] = prof[i + 1], t = Math.max(0, Math.min(1, (y - ya) / (yb - ya || 1)));
      return ra + (rb - ra) * (smooth ? t * t * (3 - 2 * t) : t);
    };
    this.each(cx - R, y0, cx + R, y1, (x, y, px, py) => {
      if (keep && !keep(x, y)) return;
      const r = at(y), q = (x - cx) / Math.max(0.3, r);
      if (Math.abs(q) > 1) return;
      const k = at(y + 0.4) - at(y - 0.4), ny = (-k / 0.8 / Math.hypot(1, k / 0.8)) * 0.9, w = Math.sqrt(1 - ny * ny);
      this.lay(px, py, m, id, q * 0.95 * w, ny, y, x - cx, b);
    });
  }
  /** A hoop of thickness `w`, whole or from angle a0 to a1 (0 to the right, turning down). */
  ring(cx: number, cy: number, rx: number, ry: number, w: number, m: M, { a0 = 0, a1 = Math.PI * 2, b = 0 }: Look & { a0?: number; a1?: number } = {}): void {
    const n = Math.ceil(Math.max(rx, ry) * Math.abs(a1 - a0) * 1.4) + 2, pts: Pt3[] = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, w / 2]); }
    this.tube(pts, m, { b });
  }
  /**
   * A blade from `a` to `b`: `w(t)` gives how far it reaches to its left and right at t (0 at the hilt, 1 at the point).
   * Two faces meet at a ridge; `fuller` hollows a channel along the middle, that wide to each side, up to `to`.
   */
  blade(a: Pt, b: Pt, w: (t: number) => Pt, m: M, { b: bias = 0, fuller = 0, to = 0.72, edge = 0.7, tilt = 0.55 }: Look & { fuller?: number; to?: number; edge?: number; tilt?: number } = {}): void {
    const id = this.part(), len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len;
    this.each(Math.min(a[0], b[0]) - 7, Math.min(a[1], b[1]) - 7, Math.max(a[0], b[0]) + 7, Math.max(a[1], b[1]) + 7, (x, y, px, py) => {
      const s = (x - a[0]) * dx + (y - a[1]) * dy, t = -(x - a[0]) * dy + (y - a[1]) * dx, T = s / len;
      if (T < 0 || T > 1) return;
      const [l, r] = w(T);
      if (t < -l || t > r) return;
      const side = t < 0 ? -1 : 1, off = side < 0 ? l + t : r - t;
      let k = side * (off < edge ? 0.86 : tilt);
      if (fuller && Math.abs(t) < fuller && T < to) k = -side * 0.7;
      this.lay(px, py, m, id, -dy * k + dx * 0.05, dx * k + dy * 0.05, s, t, bias);
    });
  }
  /** A stone set in a mount: its dark heart, the hard light on top and the light it lets through below. */
  gem(x: number, y: number, r: number, m: M): void {
    this.ball(x, y, r, r, { r: m.r, kind: 'gem' });
    if (r >= 1.4 || this.big) this.glint(x - r * 0.38, y - r * 0.42);
  }

  /** Fixed steps over what is there: `step` 0 to 6 in material `m`. A dot is one unit wide, or one pixel if `fine`. */
  dot(x: number, y: number, m: M, step: number, fine = false): void {
    const S = fine ? 1 : Math.max(1, this.S), X = Math.floor(Math.floor(x * this.S) / S) * S, Y = Math.floor(Math.floor(y * this.S) / S) * S;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      this.lay(X + i, Y + j, m, this.held || this.idAt(X + i, Y + j) || this.part(), 0, 0, 0, 0, 0);
      if (X + i > 0 && Y + j > 0 && X + i < this.N - 1 && Y + j < this.N - 1) this.ink[(Y + j) * this.N + X + i] = step;
    }
  }
  private idAt(px: number, py: number): number { return px < 0 || py < 0 || px >= this.N || py >= this.N ? 0 : this.id[py * this.N + px]; }
  /** The hard white point of light: one pixel. */
  glint(x: number, y: number): void {
    const px = Math.floor(x * this.S), py = Math.floor(y * this.S), i = py * this.N + px;
    if (this.m[i]) this.ink[i] = 7;
  }
  /** Darkens (−) or lightens (+) a line of what is already there, one pixel wide, never past its edge. */
  carve(pts: readonly Pt[], by = -1.4, lip = by < 0 ? 0.8 : 0): void {
    const S = this.S, done = new Set<number>();
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * S));
      for (let k = 0; k <= n; k++) {
        const px = Math.floor((a[0] + ((b[0] - a[0]) * k) / n) * S), py = Math.floor((a[1] + ((b[1] - a[1]) * k) / n) * S);
        if (px >= 0 && py >= 0 && px < this.N && py < this.N) done.add(py * this.N + px);
      }
    }
    for (const i of done) if (this.m[i]) this.bias[i] += by;
    // The far lip of a cut catches the light.
    if (lip && this.big) for (const i of done) { const j = i + this.N + 1; if (!done.has(j) && this.m[j] && this.id[j] === this.id[i]) this.bias[j] += lip; }
  }
  /** Letters no one reads: short strokes along a line, lit from within. */
  runes(a: Pt, b: Pt, count: number, m: M, step = 5): void {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count, x = a[0] + dx * t, y = a[1] + dy * t, k = Math.floor(hash(i, count) * 3);
      this.dot(x, y, m, step, this.big);
      if (this.big) { this.dot(x + dx / l * 0.5, y + dy / l * 0.5, m, step - 1, true); this.dot(x + nx * (k - 1) * 0.6, y + ny * (k - 1) * 0.6, m, step, true); }
    }
  }
  /** Fire in flat steps, eaten away at its tips; it shines by itself. */
  flame(x: number, y: number, w: number, h: number, r: RampId = 'fire', seed = 1): void {
    const id = this.part(), m: M = { r, kind: 'fire' };
    this.each(x - w, y - h, x + w, y + w, (X, Y, px, py) => {
      const up = (y - Y) / h;
      if (up >= 1) return;
      const wob = Math.sin(up * 5 + seed) * w * 0.22 * Math.max(0, up);
      const d = Math.abs(X - x - wob) / (w * 0.5), body = up < 0 ? Math.hypot(d, (Y - y) / (w * 0.5)) : d / Math.max(0.02, Math.sqrt(1 - up) * (1 - 0.35 * up));
      const heat = 1.12 - body * (0.72 + 0.3 * noise(X * 0.9 + seed * 7, Y * 0.6)) - Math.max(0, up) * 0.34;
      if (body > 1 || heat < 0.16) return;
      this.lay(px, py, m, id, 0, 0, 0, 0, 0);
      const i = py * this.N + px;
      if (this.m[i] === m) this.ink[i] = heat > 0.92 ? 6 : heat > 0.72 ? 5 : heat > 0.5 ? 4 : heat > 0.32 ? 3 : 2;
    });
  }

  /** How a surface takes the light: 0 is its darkest, 1 its brightest. */
  private tone(m: M, i: number, x: number, y: number): number {
    const nx = this.n[i * 3], ny = this.n[i * 3 + 1], nz = this.n[i * 3 + 2], u = this.u[i], v = this.v[i];
    const d = nx * L[0] + ny * L[1] + nz * L[2];
    switch (m.kind) {
      case 'metal': return line(d, METAL) + (noise(u * 0.35, v * 1.7) - 0.5) * 0.12;
      case 'wood': {
        const g = noise(u * 0.17 + 3, v * 1.15 + 9), f = this.big ? noise(u * 0.3, v * 2.6 + 4) : 0.5;
        return 0.3 + 0.46 * d + (g > 0.64 ? -0.2 : g < 0.32 ? 0.1 : 0) + (f > 0.72 ? -0.12 : 0);
      }
      case 'stone': {
        const g = noise(x * 0.42 + 5, y * 0.42), f = noise(x * 1.1, y * 1.1 + 7);
        return 0.3 + 0.48 * d + (g - 0.5) * 0.3 + (f > 0.78 ? -0.17 : f < 0.16 ? 0.12 : 0);
      }
      case 'bone': return 0.44 + 0.5 * d + (noise(u * 0.4, v * 1.1) - 0.5) * 0.16 + (noise(x * 1.3 + 2, y * 1.3) > 0.85 ? -0.2 : 0);
      case 'ember': {
        const [e] = cells(x + 2, y + 1, 4.6);
        return e < 0.5 ? 0.98 : e < 0.95 ? 0.66 : 0.1 + 0.36 * Math.max(-0.2, d) + (d > 0.86 ? 0.2 : 0);
      }
      case 'crystal': {
        const [e, a, c] = cells(x + y * 0.35, y - x * 0.2 + 3, 4.2), D = d + (a - 0.5) * 0.62 + (c - 0.5) * 0.2;
        return D > 0.86 ? 0.98 : 0.3 + 0.52 * D + (e < 0.4 ? 0.2 : 0);
      }
      case 'obsidian': {
        const [e, a] = cells(x * 0.8 + y * 0.5, y * 0.8 - x * 0.4, 5), D = d + (a - 0.5) * 0.7;
        return D > 0.84 ? 1 : D > 0.7 ? 0.66 : 0.14 + 0.36 * Math.max(-0.2, D) + (e < 0.35 ? 0.2 : 0);
      }
      case 'earth': return 0.3 + 0.44 * d + (noise(x * 0.8, y * 0.8 + 3) - 0.5) * 0.4;
      case 'cloth': return 0.32 + 0.52 * d + (this.big && (Math.floor(u * 2) + Math.floor(v * 2)) % 2 ? -0.04 : 0);
      case 'leather': return (d > 0.93 ? 0.82 : 0.26 + 0.46 * d) + (noise(x * 0.9, y * 0.9) - 0.5) * 0.14;
      case 'paper': return 0.56 + 0.32 * d + (noise(x * 0.35, y * 0.35 + 2) > 0.68 ? -0.13 : 0);
      case 'gem': return d > 0.9 ? 1 : d > 0.62 ? 0.62 : d > 0.2 ? 0.34 : d > -0.2 ? 0.22 : 0.74;
      case 'glass': return nz < 0.42 ? (d > 0.35 ? 0.98 : 0.6) : nz < 0.66 ? (d > 0.4 ? 0.7 : 0.26) : 0.16;
      case 'liquid': return d > 0.86 ? 0.9 : d > 0.45 ? 0.62 : d > 0 ? 0.42 : 0.66;
      case 'wax': return 0.52 + 0.44 * d;
      case 'plant': return 0.34 + 0.48 * d + (noise(x * 0.9 + 4, y * 0.9) - 0.5) * 0.22;
      case 'soul': return 0.24 + 0.4 * nz + 0.34 * d;
      case 'ice': return d > 0.86 ? 1 : 0.46 + 0.42 * d;
      case 'fire': return 0.7;
    }
  }

  finish(): Pixmap {
    const { N, S } = this, at = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x);
    const step = new Int8Array(N * N).fill(-1);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, m = this.m[i];
      if (!m) continue;
      if (this.ink[i] >= 0) { step[i] = this.ink[i]; continue; }
      let v = this.tone(m, i, (x + 0.5) / S, (y + 0.5) / S);
      // What lies above and to the left on a later part throws its shadow here.
      let shadow = 0;
      for (const [dx, dy, k] of [[0, -1, 0.2], [-1, 0, 0.1], [-1, -1, 0.16]] as const) {
        const j = at(x + dx, y + dy);
        if (j >= 0 && this.m[j] && this.id[j] > this.id[i]) shadow = Math.max(shadow, k);
      }
      if (S > 1 && !shadow) { const j = at(x - 1, y - 2); if (j >= 0 && this.m[j] && this.id[j] > this.id[i]) shadow = 0.1; }
      v -= shadow;

      step[i] = Math.max(this.bias[i] <= -2.5 ? 0 : 1, Math.min(6, Math.round(1 + v * 5 + this.bias[i])));
    }
    // No stray pixels: one that differs from all its neighbours of the same part joins the nearest of them.
    const was = step.slice();
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      if (was[i] < 0 || this.ink[i] >= 0 || Math.abs(this.bias[i]) >= 1) continue;
      let best = 99, same = false, count = 0;
      for (const j of [i - 1, i + 1, i - N, i + N]) {
        if (was[j] < 0 || this.id[j] !== this.id[i]) continue;
        count++;
        if (was[j] === was[i]) same = true;
        if (Math.abs(was[j] - was[i]) < Math.abs(best - was[i])) best = was[j];
      }
      if (!same && count >= 3) step[i] = best;
    }
    const p = new Pixmap(N, N);
    for (let i = 0; i < N * N; i++) if (step[i] >= 0) p.put(i % N, (i / N) | 0, step[i] === 7 ? GLINT : STEPS[this.m[i]!.r][step[i]]);
    // The outline: the darkest shade of what it runs round.
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (step[y * N + x] >= 0) continue;
      let c: Color | null = null, dark = 1e9;
      for (const j of [at(x + 1, y), at(x - 1, y), at(x, y + 1), at(x, y - 1)]) {
        if (j < 0 || !this.m[j]) continue;
        const q = STEPS[this.m[j]!.r][0], l = 0.2126 * ((q >>> 24) & 255) + 0.7152 * ((q >>> 16) & 255) + 0.0722 * ((q >>> 8) & 255);
        if (l < dark) [dark, c] = [l, q];
      }
      if (c !== null) p.put(x, y, c);
    }
    return p;
  }
}
