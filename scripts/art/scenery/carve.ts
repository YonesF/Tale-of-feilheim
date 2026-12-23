/**
 * The mason's bench (T-170): everything built of stone, wood, iron and cloth in the realms' new scenery is carved here
 * as a relief and then lit, so one light falls on all of it. A carving is a height, a material and a shade for every
 * pixel; `lit()` gives each pixel a step of its material's ramp from its slope, the shadow of what stands above and to
 * the left of it, and the gloom that gathers in corners. Steps change along small uneven clusters, never along a
 * checkerboard, so large walls stay calm (ART_DIRECTION: no dither on big areas).
 */
import { fbm, hex, mix, Pixmap, rng, type Color } from '../../lib/pixmap.ts';

/** A material: its colours from the deepest shade to the glint. */
export type Ramp = readonly Color[];
export const ramp = (s: string): Ramp => s.split(' ').map((c) => hex(c));

/** Value noise on a well-mixed lattice: the pipeline's own lines up along diagonals once it is spread over stone. */
export function grainOf(seed: number): (x: number, y: number) => number {
  const at = (x: number, y: number) => {
    let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y + 0x5bd1, 0x165667b1) ^ Math.imul(seed + 7, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = (x - i) * (x - i) * (3 - 2 * (x - i));
    const v = (y - j) * (y - j) * (3 - 2 * (y - j));
    const a = at(i, j);
    const b = at(i + 1, j);
    const c = at(i, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + at(i + 1, j + 1)) * u * v;
  };
}

export interface LitOptions {
  /** Shade of a flat face, 0 to 1 of the ramp. */
  base?: number;
  /** How strongly slopes catch the light. */
  gain?: number;
  /** How dark cast shadows are. */
  cast?: number;
  /** How far the steps wander from their lines: the hand in it. */
  grain?: number;
  /** Extra light at a pixel (for a lamp painted into the wall, moonlight, gloom under a vault). */
  add?: (x: number, y: number) => number;
  /** Firelight at a pixel, 0 to 1: warms the stone, in steps. */
  warm?: (x: number, y: number) => number;
  /** The colour firelight leaves on stone. */
  warmth?: Color;
  seed?: number;
}

export class Carving {
  readonly w: number;
  readonly h: number;
  readonly z: Float32Array;
  readonly m: Int16Array;
  readonly t: Float32Array;
  readonly ramps: Ramp[] = [];
  private readonly noise: (x: number, y: number) => number;

  /** A carving that goes round: what leaves on one side comes in on the other (for textures that repeat). */
  readonly round: boolean;

  /** A second hand (T-170): away from the rim its unevenness is another's, at the rim the same, so two carvings of one seed join. */
  private other: ((x: number, y: number) => number) | null = null;

  constructor(w: number, h: number, seed = 1, round = false, other = 0) {
    if (other) this.other = grainOf(other);
    this.round = round;
    this.w = w;
    this.h = h;
    this.z = new Float32Array(w * h);
    this.m = new Int16Array(w * h).fill(-1);
    this.t = new Float32Array(w * h);
    this.noise = grainOf(seed);
  }

  /** The number a ramp goes by on this carving. */
  mat(r: Ramp): number {
    const i = this.ramps.indexOf(r);
    return i >= 0 ? i : this.ramps.push(r) - 1;
  }

  /** Lays a pixel whatever was there. */
  put(x: number, y: number, r: Ramp, z: number, t = 0): void {
    const i = this.index(x, y);
    if (i < 0) return;
    this.m[i] = this.mat(r);
    this.z[i] = z;
    this.t[i] = t;
  }

  /** Lays a pixel where it stands proud of what is there. */
  over(x: number, y: number, r: Ramp, z: number, t = 0): void {
    const i = this.index(x, y);
    if (i < 0) return;
    if (this.m[i] >= 0 && this.z[i] > z) return;
    this.m[i] = this.mat(r);
    this.z[i] = z;
    this.t[i] = t;
  }

  /** Changes what is there: deeper or higher, darker or lighter. */
  nudge(x: number, y: number, dz: number, dt: number): void {
    const i = this.index(x, y);
    if (i < 0) return;
    this.z[i] += dz;
    this.t[i] += dt;
  }

  /** Cuts through to whatever is behind the wall. */
  hole(x: number, y: number): void {
    const i = this.index(x, y);
    if (i >= 0) this.m[i] = -1;
  }

  /** Whether anything is laid here. */
  has(x: number, y: number): boolean {
    const i = this.index(x, y);
    return i >= 0 && this.m[i] >= 0;
  }

  at(x: number, y: number): number {
    const i = this.index(x, y);
    if (i >= 0) return this.z[i];
    x = Math.max(0, Math.min(this.w - 1, Math.round(x)));
    y = Math.max(0, Math.min(this.h - 1, Math.round(y)));
    return this.z[y * this.w + x];
  }

  private index(x: number, y: number): number {
    x = Math.round(x);
    y = Math.round(y);
    if (this.round) {
      x = ((x % this.w) + this.w) % this.w;
      y = ((y % this.h) + this.h) % this.h;
    } else if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return y * this.w + x;
  }

  /** Lights the carving from the upper left. */
  lit(o: LitOptions = {}): Pixmap {
    const { base = 0.46, gain = 0.4, cast = 0.24, grain = 0.12, add, warm, warmth = hex('#b4582a'), seed = 5 } = o;
    const { w, h, z, m, t } = this;
    const p = new Pixmap(w, h);
    const n = grainOf(seed);
    // Heights averaged over 9 px, for the gloom in corners. Holes count as deep.
    const soft = blur(z, m, w, h, 4, this.round);
    const ring = this.round;
    const Z = (x: number, y: number, or: number) => {
      if (ring) { x = (x + w) % w; y = (y + h) % h; }
      else if (x < 0 || y < 0 || x >= w || y >= h) return or;
      const i = y * w + x;
      return m[i] < 0 ? or - 2 : z[i];
    };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (m[i] < 0) continue;
        const r = this.ramps[m[i]];
        const v0 = z[i];
        const clamp = (d: number) => Math.max(-2.2, Math.min(2.2, d));
        const gx = clamp((Z(x + 1, y, v0) - Z(x - 1, y, v0)) * 0.5);
        const gy = clamp((Z(x, y + 1, v0) - Z(x, y - 1, v0)) * 0.5);
        const len = Math.hypot(gx, gy, 1);
        let v = base + (gain * (gx * 0.55 + gy * 0.84)) / len;
        // The shadow of what stands to the upper left.
        let dark = 0;
        for (let k = 1; k <= 11; k++) {
          const s = Z(Math.round(x - k * 0.62), Math.round(y - k * 0.86), v0) - v0 - k * 0.62;
          if (s > dark) dark = s;
        }
        v -= cast * Math.min(1, dark * 0.55);
        v -= Math.max(0, Math.min(0.16, (soft[i] - v0) * 0.045));
        v += t[i] + (add?.(x, y) ?? 0);
        v += (this.even(n, x, y, 5, 2) - 0.5) * grain;
        let c = r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];
        if (warm) {
          const f = Math.max(0, Math.min(1, warm(x, y))) * (0.45 + v * 0.8);
          const k = Math.floor(Math.min(1, f) * 5 + (n(x / 2.3 + 40, y / 2.3) - 0.5) * 0.7 + 0.5) / 5;
          if (k > 0) c = heat(c, warmth, k);
        }
        p.put(x, y, c);
      }
    return p;
  }

  /** Slow unevenness, −0.5 to 0.5, the same at every call for a place. */
  rough(x: number, y: number, size: number, octaves = 3): number {
    const a = this.even(this.noise, x, y, size, octaves) - 0.5;
    if (!this.other) return a;
    const e = Math.min(x, this.w - 1 - x);
    const f = Math.min(y, this.h - 1 - y);
    const k = Math.max(0, Math.min(1, (e - 4) / 26)) * (this.h > 64 ? Math.max(0, Math.min(1, (f - 4) / 26)) : 1);
    return k ? a + (this.even(this.other, x, y, size, octaves) - 0.5 - a) * k : a;
  }

  /** Noise that joins itself at the edges of a round carving. */
  private even(n: (x: number, y: number) => number, x: number, y: number, size: number, octaves: number): number {
    if (!this.round) return fbm(n, x / size, y / size, octaves);
    const { w, h } = this;
    x = ((x % w) + w) % w;
    y = ((y % h) + h) % h;
    const u = x / w;
    const v = y / h;
    const at = (a: number, b: number) => fbm(n, a / size + 300, b / size + 300, octaves);
    const sum = at(x, y) * (1 - u) * (1 - v) + at(x - w, y) * u * (1 - v) + at(x, y - h) * (1 - u) * v + at(x - w, y - h) * u * v;
    // Four layers averaged are flatter than one: bring the spread back.
    return 0.5 + ((sum - 0.5) * 1) / Math.sqrt((u * u + (1 - u) ** 2) * (v * v + (1 - v) ** 2));
  }
}

/** Stone in firelight: brighter where it was bright, and the fire's colour in it. */
export function heat(c: Color, warmth: Color, k: number): Color {
  const lum = (((c >>> 24) & 255) * 0.3 + ((c >>> 16) & 255) * 0.55 + ((c >>> 8) & 255) * 0.15) / 255;
  const lit = mix(c, warmth, Math.min(0.72, k * (0.24 + lum * 1.1)));
  return lit;
}

function blur(z: Float32Array, m: Int16Array, w: number, h: number, r: number, ring: boolean): Float32Array {
  const lap = (k: number, size: number) => (ring ? (k + size) % size : Math.max(0, Math.min(size - 1, k)));
  const a = new Float32Array(w * h);
  const b = new Float32Array(w * h);
  const n = r * 2 + 1;
  for (let y = 0; y < h; y++) {
    let s = 0;
    const at = (x: number) => { const i = y * w + lap(x, w); return m[i] < 0 ? -4 : z[i]; };
    for (let k = -r; k <= r; k++) s += at(k);
    for (let x = 0; x < w; x++) { a[y * w + x] = s / n; s += at(x + r + 1) - at(x - r); }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    const at = (y: number) => a[lap(y, h) * w + x];
    for (let k = -r; k <= r; k++) s += at(k);
    for (let y = 0; y < h; y++) { b[y * w + x] = s / n; s += at(y + r + 1) - at(y - r); }
  }
  return b;
}

// ── Masonry ───────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Courses {
  /** Course heights, least and most. */
  high?: readonly [number, number];
  /** Stone lengths, least and most. */
  long?: readonly [number, number];
  z?: number;
  /** How far stones stand in or out of line. */
  uneven?: number;
  /** Share of stones chipped, and of stones cracked through. */
  worn?: number;
  t?: number;
  seed?: number;
  /** Wraps left to right and top to bottom, for textures that repeat. */
  wrap?: boolean;
  /** Only where this holds. */
  when?: (x: number, y: number) => boolean;
  /** Depth of the joints. */
  joint?: number;
}

/** A wall of squared stones in uneven courses, some proud, some chipped, some cracked. */
export function ashlar(c: Carving, r: Ramp, x0: number, y0: number, w: number, h: number, o: Courses = {}): void {
  const { high = [9, 13], long = [14, 28], z = 0, uneven = 0.9, worn = 0.3, t = 0, seed = 3, wrap = false, when, joint = 1.5 } = o;
  const rand = rng(seed * 7919 + 13);
  const span = (a: readonly [number, number]) => a[0] + Math.floor(rand() * (a[1] - a[0] + 1));
  const set = (x: number, y: number, zz: number, tt: number) => {
    const X = wrap ? x0 + ((((x - x0) % w) + w) % w) : x;
    const Y = wrap ? y0 + ((((y - y0) % h) + h) % h) : y;
    if (X < x0 || X >= x0 + w || Y < y0 || Y >= y0 + h || (when && !when(X, Y))) return;
    c.put(X, Y, r, zz, tt);
  };
  for (let y = y0; y < y0 + h; ) {
    let bh = span(high);
    if (y0 + h - (y + bh) < high[0]) bh = y0 + h - y;
    const shift = wrap ? Math.floor(rand() * long[1]) : -Math.floor(rand() * long[1]);
    for (let x = 0; x < w - (wrap ? 0 : shift); ) {
      let bw = span(long);
      if (w - (wrap ? 0 : shift) - (x + bw) < long[0]) bw = w - (wrap ? 0 : shift) - x;
      const lift = (rand() - 0.5) * 2 * uneven;
      const tone = (rand() - 0.5) * 0.11;
      const chip = rand() < worn ? 1 + Math.floor(rand() * 4) : 0;
      const corner = Math.floor(rand() * 4);
      const tilt = (rand() - 0.5) * 0.05;
      const crack = rand() < worn * 0.4 ? Math.floor(bw * (0.25 + rand() * 0.5)) : -1;
      let cx = crack;
      for (let j = 0; j < bh; j++) {
        if (crack >= 0 && rand() < 0.55) cx += rand() < 0.5 ? -1 : 1;
        for (let i = 0; i < bw; i++) {
          const X = x0 + shift + x + i;
          const Y = y + j;
          const e = Math.min(i, bw - 1 - i, j, bh - 1 - j);
          // One pixel of joint, on the right and below, so neighbours share it.
          const inJoint = i === bw - 1 || j === bh - 1;
          let zz = z + lift + tilt * (i - bw / 2) + c.rough(X, Y, 6) * 0.9;
          let tt = t + tone;
          if (inJoint) { zz = z - joint; tt = t - 0.13; }
          else if (e === 0) zz -= 0.35;
          const kx = corner & 1 ? bw - 2 - i : i;
          const ky = corner & 2 ? bh - 2 - j : j;
          if (!inJoint && chip && kx + ky < chip) { zz = z - joint * 0.8; tt -= 0.07; }
          if (!inJoint && crack >= 0 && i === cx) { zz -= 1.1; tt -= 0.1; }
          set(X, Y, zz, tt);
        }
      }
      x += bw;
    }
    y += bh;
  }
}

// ── Curves ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Signed distance to an opening with a pointed head: negative inside. `k` 1 is a round head, 2 a lancet. */
export function lancet(cx: number, spring: number, half: number, base: number, k = 1.45): (x: number, y: number) => number {
  const R = half * k;
  const off = R - half;
  return (x, y) => {
    const side = y > spring ? Math.abs(x - cx) - half : Math.max(Math.hypot(x - (cx + off), y - spring), Math.hypot(x - (cx - off), y - spring)) - R;
    return Math.max(side, y - base);
  };
}
/** How high a pointed head rises over its spring line. */
export const headOf = (half: number, k = 1.45): number => Math.sqrt((half * k) ** 2 - (half * k - half) ** 2);

export interface Ring { from: number; to: number; z: number; /** 'roll' is a round moulding, 'cove' a hollow one. */ as?: 'flat' | 'roll' | 'cove'; t?: number; r?: Ramp }

/** Mouldings that run round an opening, each a band of distance from its edge, cut into wedge stones if asked. */
export function mould(c: Carving, r: Ramp, sd: (x: number, y: number) => number, box: readonly [number, number, number, number], rings: readonly Ring[], o: { stones?: number; cx?: number; cy?: number; base?: number } = {}): void {
  const max = Math.max(...rings.map((q) => q.to));
  const { stones = 0, cx = (box[0] + box[2]) / 2, cy = box[3], base = Infinity } = o;
  for (let y = Math.floor(box[1] - max); y <= Math.min(base, box[3] + max); y++)
    for (let x = Math.floor(box[0] - max); x <= box[2] + max; x++) {
      const d = sd(x, y);
      if (d < rings[0].from || d >= max) continue;
      const q = rings.find((g) => d >= g.from && d < g.to);
      if (!q) continue;
      const u = (d - q.from) / (q.to - q.from);
      const lift = q.as === 'roll' ? Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * (q.to - q.from) * 0.55 : q.as === 'cove' ? -Math.sin(Math.PI * u) * (q.to - q.from) * 0.45 : 0;
      let z = q.z + lift + c.rough(x, y, 7) * 0.5;
      let t = q.t ?? 0;
      if (stones && q.as !== 'roll') {
        // Joints between the wedge stones: rays above the spring line, courses below it.
        const g = y < cy ? (Math.atan2(cy - y, x - cx) / Math.PI) * stones : (y - cy) / 9;
        if (Math.abs(g - Math.round(g)) < (y < cy ? (stones / Math.PI) * (0.55 / Math.max(6, Math.hypot(x - cx, y - cy))) : 0.06)) { z -= 1; t -= 0.12; }
        else t += (((Math.floor(g) * 37) % 5) - 2) * 0.012;
      }
      c.put(x, y, q.r ?? r, z, t);
    }
}

/** Fills what lies inside a distance. */
export function inside(sd: (x: number, y: number) => number, box: readonly [number, number, number, number], fn: (x: number, y: number, d: number) => void, edge = 0): void {
  for (let y = Math.floor(box[1]); y <= box[3]; y++) for (let x = Math.floor(box[0]); x <= box[2]; x++) { const d = sd(x, y); if (d < edge) fn(x, y, d); }
}

/** A round-bodied bar from one point to another, thick at each end as told. */
export function limb(c: Carving, r: Ramp, x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, z: number, o: { deep?: number; t?: number; put?: boolean } = {}): void {
  const { deep = 1, t = 0 } = o;
  const m = Math.max(r0, r1) + 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L2 = dx * dx + dy * dy || 1;
  for (let y = Math.floor(Math.min(y0, y1) - m); y <= Math.max(y0, y1) + m; y++)
    for (let x = Math.floor(Math.min(x0, x1) - m); x <= Math.max(x0, x1) + m; x++) {
      const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / L2));
      const R = r0 + (r1 - r0) * u;
      const d = Math.hypot(x - x0 - dx * u, y - y0 - dy * u);
      if (d > R) continue;
      const lift = Math.sqrt(Math.max(0, 1 - (d / (R + 0.35)) ** 2)) * R * deep;
      (o.put ? c.put : c.over).call(c, x, y, r, z + lift, t);
    }
}

/** An egg of stone. */
export function egg(c: Carving, r: Ramp, cx: number, cy: number, rx: number, ry: number, z: number, deep = 1, t = 0): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const q = ((x - cx) / (rx + 0.2)) ** 2 + ((y - cy) / (ry + 0.2)) ** 2;
      if (q <= 1) c.over(x, y, r, z + Math.sqrt(1 - q) * Math.min(rx, ry) * deep, t);
    }
}

/** Turned work: a stack of round mouldings from the top down, each `[height, half width, how proud]`. */
export function turned(c: Carving, r: Ramp, cx: number, y0: number, rows: ReadonlyArray<readonly [number, number, number?]>, z: number, o: { t?: number; flat?: boolean } = {}): number {
  let y = y0;
  for (const [h, half, proud = 0] of rows) {
    for (let j = 0; j < h; j++) {
      const bulge = h > 1 ? Math.sin((Math.PI * (j + 0.5)) / h) * Math.min(1.6, h * 0.4) : 0.4;
      for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
        const u = (x - cx) / (half + 0.4);
        const round = o.flat ? 0 : Math.sqrt(Math.max(0, 1 - u * u)) * Math.min(half, 7) * 0.8;
        c.over(x, y + j, r, z + round + bulge + proud, o.t ?? 0);
      }
    }
    y += h;
  }
  return y;
}
