/**
 * The joiner's bench (T-176): what stands in the Hearthwild is carved here in game pixels, at whatever scale is asked
 * for. At 1 it is the thing in the world; smaller or larger it is the same thing carved again for a bag's slot, never a
 * picture shrunk or blown up. Shapes are laid as relief and lit like the rest of the scenery (`scenery/carve.ts`).
 */
import { type Color, Pixmap, rng, withAlpha } from '../../lib/pixmap.ts';
import { Carving, egg, limb, type LitOptions, type Ramp } from '../scenery/carve.ts';
import { blaze, inked } from '../scenery/props.ts';

export type Skin = 'wood' | 'upright' | 'stone' | 'metal' | 'cloth' | 'gem' | 'plain';
export interface Face { t?: number; bev?: number; round?: number; skin?: Skin; lift?: number }
export type P2 = readonly [number, number];

export class Bench {
  readonly c: Carving;
  S: number;
  ox: number;
  oy: number;
  readonly rand: () => number;
  private readonly late: Array<(p: Pixmap) => void> = [];

  /** A block `w` × `h` units with `m` units clear all round, `S` pixels to a unit. */
  constructor(w: number, h: number, S = 1, m = 12, seed = 1, top = m) {
    this.S = S;
    this.ox = Math.round(m * S) + 1;
    this.oy = Math.round(top * S) + 1;
    this.c = new Carving(Math.ceil(w * S) + this.ox * 2, Math.ceil(h * S) + this.oy + Math.round(m * S) + 1, seed);
    this.rand = rng(seed * 131 + 7);
  }
  /** Draws something `k` times as large with its origin at (x, y); what it puts on last lands there too. */
  within(x: number, y: number, k: number, draw: (b: Bench) => void): void {
    const was = [this.S, this.ox, this.oy] as const;
    const now = [this.S * k, this.ox + x * this.S, this.oy + y * this.S] as const;
    const from = this.late.length;
    [this.S, this.ox, this.oy] = now;
    draw(this);
    [this.S, this.ox, this.oy] = was;
    for (let i = from; i < this.late.length; i++) {
      const g = this.late[i]!;
      this.late[i] = (p) => { [this.S, this.ox, this.oy] = now; g(p); [this.S, this.ox, this.oy] = was; };
    }
  }
  X(x: number): number { return this.ox + x * this.S; }
  Y(y: number): number { return this.oy + y * this.S; }

  /** Visits every pixel of a box, in units. */
  each(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number, px: number, py: number) => void): void {
    const { S, ox, oy, c } = this;
    let a = Math.round(ox + x0 * S);
    let b = Math.round(ox + x1 * S);
    let d = Math.round(oy + y0 * S);
    let e = Math.round(oy + y1 * S);
    if (b <= a) b = a + 1;
    if (e <= d) e = d + 1;
    a = Math.max(0, a); d = Math.max(0, d); b = Math.min(c.w, b); e = Math.min(c.h, e);
    for (let py = d; py < e; py++) for (let px = a; px < b; px++) f((px - ox + 0.5) / S, (py - oy + 0.5) / S, px, py);
  }
  rough(px: number, py: number, size: number, n = 2): number { return this.c.rough(px, py, Math.max(1.5, size * this.S), n); }
  private grain(skin: Skin, px: number, py: number): [number, number] {
    switch (skin) {
      case 'wood': { const g = this.c.rough(px * 0.28, py * 2.1, 4 * this.S, 2); return [g * 1.1, g > 0.17 ? -0.09 : g < -0.2 ? 0.05 : 0]; }
      case 'upright': { const g = this.c.rough(px * 2.1, py * 0.28, 4 * this.S, 2); return [g * 1.1, g > 0.17 ? -0.09 : g < -0.2 ? 0.05 : 0]; }
      case 'stone': return [this.rough(px, py, 4) * 1.6, this.rough(px + 60, py, 7) * 0.12];
      case 'metal': return [this.rough(px, py, 9) * 0.5, this.rough(px, py + 40, 11) * 0.06];
      case 'cloth': return [this.rough(px, py, 5) * 0.8, 0];
      case 'gem': { const g = this.rough(px * 0.8 + py * 0.5, py * 0.8 - px * 0.4, 4, 1); return [Math.round(g * 5) * 0.8, Math.round(g * 4) * 0.07]; }
      default: return [0, 0];
    }
  }

  box(x: number, y: number, w: number, h: number, r: Ramp, z = 1, o: Face = {}): void {
    const { t = 0, bev = 1, round = 0, skin = 'plain', lift = 1.2 } = o;
    this.each(x, y, x + w, y + h, (u, v, px, py) => {
      const dx = Math.min(u - x, x + w - u);
      const dy = Math.min(v - y, y + h - v);
      if (round > 0 && dx < round && dy < round && Math.hypot(round - dx, round - dy) > round) return;
      const e = Math.min(dx, dy);
      const [gz, gt] = this.grain(skin, px, py);
      this.c.put(px, py, r, (z + (bev > 0 ? Math.min(1, e / bev) * lift : 0)) * this.S + gz, t + gt);
    });
  }
  poly(pts: readonly P2[], r: Ramp, z = 1, o: Face = {}): void {
    const { t = 0, bev = 1, skin = 'plain', lift = 1.2 } = o;
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    this.each(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y, px, py) => {
      let inside = false;
      let near = 1e9;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i]!;
        const [bx, by] = pts[j]!;
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
        const l = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
        const q = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l));
        near = Math.min(near, Math.hypot(ax + (bx - ax) * q - x, ay + (by - ay) * q - y));
      }
      if (!inside) return;
      const [gz, gt] = this.grain(skin, px, py);
      this.c.put(px, py, r, (z + (bev > 0 ? Math.min(1, near / bev) * lift : 0)) * this.S + gz, t + gt);
    });
  }
  bar(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, r: Ramp, z = 2, t = 0, put = false): void {
    const { S } = this;
    limb(this.c, r, this.X(x0) - 0.5, this.Y(y0) - 0.5, Math.max(0.56, r0 * S), this.X(x1) - 0.5, this.Y(y1) - 0.5, Math.max(0.56, r1 * S), z * S, { t, put });
  }
  /** A bar through points. */
  way(pts: readonly P2[], R0: number, R1: number, r: Ramp, z = 2, t = 0): void {
    const n = pts.length - 1;
    for (let i = 0; i < n; i++) this.bar(pts[i]![0], pts[i]![1], R0 + ((R1 - R0) * i) / n, pts[i + 1]![0], pts[i + 1]![1], R0 + ((R1 - R0) * (i + 1)) / n, r, z, t);
  }
  ball(cx: number, cy: number, rx: number, ry: number, r: Ramp, z = 2, t = 0, deep = 1): void {
    const { S } = this;
    egg(this.c, r, this.X(cx) - 0.5, this.Y(cy) - 0.5, Math.max(0.6, rx * S), Math.max(0.6, ry * S), z * S, deep, t);
  }
  /** Turned on a lathe: [height, half width, proud] from the top down. Returns where it ends. */
  turn(cx: number, y: number, rows: ReadonlyArray<readonly [number, number, number?]>, r: Ramp, z = 2, t = 0): number {
    for (const [h, half, proud = 0] of rows) {
      this.each(cx - half, y, cx + half, y + h, (x, v, px, py) => {
        const u = (x - cx) / (half + 0.3);
        const bulge = Math.sin(Math.PI * Math.min(1, Math.max(0, (v - y) / h))) * Math.min(1.5, h * 0.4);
        this.c.put(px, py, r, (z + proud + Math.sqrt(Math.max(0, 1 - u * u)) * Math.min(half, 6) * 0.8 + bulge) * this.S, t);
      });
      y += h;
    }
    return y;
  }
  ring(cx: number, cy: number, R: number, w: number, r: Ramp, z = 2, t = 0, a0 = 0, a1 = 6.2832, sq = 1): void {
    const n = Math.ceil(R * Math.abs(a1 - a0) * 0.9) + 3;
    for (let i = 0; i < n; i++) { const p = a0 + ((a1 - a0) * i) / n; const q = a0 + ((a1 - a0) * (i + 1)) / n; this.bar(cx + Math.cos(p) * R, cy + Math.sin(p) * R * sq, w / 2, cx + Math.cos(q) * R, cy + Math.sin(q) * R * sq, w / 2, r, z, t); }
  }
  /** A cut one pixel wide. */
  cut(x0: number, y0: number, x1: number, y1: number, by = 0.16, dz = 1): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * this.S));
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const px = Math.floor(this.X(x0 + ((x1 - x0) * i) / n));
      const py = Math.floor(this.Y(y0 + ((y1 - y0) * i) / n));
      if (py * 4096 + px === last || !this.c.has(px, py)) continue;
      last = py * 4096 + px;
      this.c.nudge(px, py, -dz, -by);
    }
  }
  /** One unit of a material standing proud: a nail, a stud, a jewel's light. */
  dot(x: number, y: number, r: Ramp, z = 4, t = 0.1): void {
    const n = Math.max(1, Math.round(this.S));
    const px = Math.floor(this.X(x));
    const py = Math.floor(this.Y(y));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.c.put(px + i, py + j, r, z * this.S, t + (i + j === 0 ? 0.06 : 0));
  }
  /** Cloth hanging in folds between x and x + w. */
  cloth(x: number, y: number, w: number, h: number, r: Ramp, z = 1.5, o: { folds?: number; t?: number; hem?: Ramp; rag?: number; sag?: number; seed?: number } = {}): void {
    const { folds = w / 4, t = 0, hem, rag = 0, sag = 0, seed = 0 } = o;
    this.each(x, y, x + w, y + h + 2, (u, v, px, py) => {
      const a = (u - x) / w;
      const end = h + Math.sin(a * folds * 6.283 + seed) * 0.5 - (rag ? (Math.abs(((u * 1.7 + seed) % 5) - 2.5) / 2.5) * rag : 0);
      const start = Math.sin(a * Math.PI) * sag;
      const q = v - y;
      if (q > end || q < start) return;
      const f = Math.sin(a * folds * 6.283 + seed + (q / h) * 0.6) * (0.35 + (q / h) * 0.75);
      const trim = hem && q > end - 2;
      this.c.put(px, py, trim ? hem! : r, (z + f * 1.3 + 1) * this.S, t + f * 0.07 - (q / h) * 0.05);
    });
  }
  hole(x: number, y: number, w: number, h: number, round = 0): void {
    this.each(x, y, x + w, y + h, (u, v, px, py) => { const dx = Math.min(u - x, x + w - u); const dy = Math.min(v - y, y + h - v); if (round && dx < round && dy < round && Math.hypot(round - dx, round - dy) > round) return; this.c.hole(px, py); });
  }
  /** A stone in a mount. */
  gem(x: number, y: number, R: number, r: Ramp, mount?: Ramp, z = 4): void {
    if (mount) this.ball(x, y, R + 0.9, R + 0.9, mount, z - 1.2, 0, 0.5);
    this.ball(x, y, R, R, r, z, 0.04);
    this.spark(x - R * 0.35, y - R * 0.45, r[r.length - 1]!);
  }

  // ── Laid on after the light ────────────────────────────────────────────────
  after(f: (p: Pixmap) => void): void { this.late.push(f); }
  /** One bright pixel. */
  spark(x: number, y: number, colour: Color): void { this.late.push((p) => p.set(Math.floor(this.X(x)), Math.floor(this.Y(y)), colour)); }
  fire(x: number, base: number, w: number, h: number, f: number, n = 4, seed = 1, sparks = false): void { this.late.push((p) => blaze(p, this.X(x) - 0.5, Math.round(this.Y(base)) - 1, Math.max(2, w * this.S), Math.max(2.6, h * this.S), f, n, seed, sparks)); }
  /** Flat colour, see-through if asked: glass, water, light on a surface. */
  tint(x0: number, y0: number, x1: number, y1: number, f: (x: number, y: number) => Color | null, only = false): void {
    this.late.push((p) => this.each(x0, y0, x1, y1, (x, y, px, py) => { const q = f(x, y); if (q !== null && (!only || this.c.has(px, py))) p.set(px, py, q); }));
  }
  glass(x: number, y: number, w: number, h: number, colour: Color, a = 70, round = 0): void {
    this.tint(x, y, x + w, y + h, (u, v) => {
      const dx = Math.min(u - x, x + w - u); const dy = Math.min(v - y, y + h - v);
      if (round && dx < round && dy < round && Math.hypot(round - dx, round - dy) > round) return null;
      const s = u - x + (v - y) * 0.7;
      const shine = (s > w * 0.3 && s < w * 0.3 + 1.6) || (s > w * 0.62 && s < w * 0.62 + 0.8);
      return shine ? withAlpha(0xf4ffffff, Math.min(255, a + 80)) : withAlpha(colour, a);
    });
  }

  finish(o: LitOptions & { ink?: boolean } = {}): { img: Pixmap; ox: number; oy: number } {
    const p = this.c.lit({ base: 0.5, gain: 0.44, cast: 0.2, grain: 0.08, seed: 9, ...o });
    const out = o.ink === false ? p : inked(p);
    for (const f of this.late) f(out);
    return { img: out, ox: this.ox, oy: this.oy };
  }
}
