/**
 * The figure sculptor (T-172): characters built from a skeleton and dressed in materials, at one art pixel per game
 * pixel. A part is laid down as volumes that keep a surface direction per pixel; nothing has a colour until
 * `finish()`, which lights every part with the same moon, picks a step of the material's own hue-shifted ramp,
 * shades what a part on top covers, sweeps away stray pixels and draws a coloured line round the silhouette.
 *
 * Space: x to the right (the way the figure faces), y down, the ground at y = 0, so everything above it is negative.
 * Pure and deterministic; erasable TypeScript only, so Node and the `.mjs` bake scripts load it as it is.
 */
import { Pixmap, hex, mix, type Color } from './pixmap.ts';

export type Kind = 'cloth' | 'metal' | 'flesh' | 'bone' | 'leather' | 'chitin' | 'gem' | 'flat';
export type Pt = readonly [number, number];
export type Pt3 = readonly [number, number, number];

export interface Mat {
  readonly c: readonly Color[];
  readonly kind: Kind;
  /** The colour of the silhouette line round it, and the lighter one on the side the moon is on. */
  readonly line: Color;
  readonly lit: Color;
  /** What time has done to it, in its hollows: rust on iron, verdigris on bronze, grime on bone. */
  readonly wear?: Color;
}

/** A material from its ramp, darkest first ("#112233 #445566 …" or a list), and how it takes the light. */
export function mat(kind: Kind, ramp: string | readonly string[], line?: string, wear?: string): Mat {
  const c = (typeof ramp === 'string' ? ramp.trim().split(/\s+/) : ramp).map((h) => hex(h));
  const dark = line ? hex(line) : mix(c[0]!, hex('#07060c'), 0.66);
  return { c, kind, line: dark, lit: line || c.length < 3 ? dark : mix(dark, c[1]!, 0.42), ...(wear ? { wear: hex(wear) } : {}) };
}
/** The same material, older. */
export const worn = (m: Mat, wear = '#7a4326'): Mat => ({ ...m, wear: hex(wear) });

const unit = (x: number, y: number, z: number): [number, number, number] => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const LIGHT = unit(-0.4, -0.8, 0.52);

const hash = (x: number, y: number): number => {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

/** Soft patches two to four pixels across, 0 to 1. */
const blot = (x: number, y: number): number => {
  const X = x * 0.31,
    Y = y * 0.34,
    i = Math.floor(X),
    j = Math.floor(Y),
    u = X - i,
    v = Y - j,
    a = u * u * (3 - 2 * u),
    b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
};

/** The middle joint of a limb of two bones from a to b; `bend` +1 folds it to the right of the line a→b, −1 to the left. */
export function elbow(a: Pt, b: Pt, l1: number, l2: number, bend: number): [number, number] {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const d = Math.max(0.001, Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.999));
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - k * k)) * bend;
  const ux = dx / Math.max(0.001, Math.hypot(dx, dy)),
    uy = dy / Math.max(0.001, Math.hypot(dx, dy));
  return [a[0] + ux * k - uy * h, a[1] + uy * k + ux * h];
}

/** `p` turned by `a` radians round `o` (positive turns down on the right-hand side). */
export function turn(p: Pt, a: number, o: Pt = [0, 0]): [number, number] {
  const c = Math.cos(a),
    s = Math.sin(a),
    x = p[0] - o[0],
    y = p[1] - o[1];
  return [o[0] + x * c - y * s, o[1] + x * s + y * c];
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function spline(P: readonly (readonly number[])[], smooth: boolean, step: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[i],
      c = P[i + 1],
      d = P[Math.min(P.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(b.map((_, j) => (smooth ? 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) : b[j] + (c[j] - b[j]) * t)));
    }
  }
  out.push([...P[P.length - 1]]);
  return out;
}

export interface Look {
  /** Lifts (+) or sinks (−) the whole part, in ramp steps. */
  bias?: number;
  smooth?: boolean;
}
export interface PolyLook extends Look {
  /** How far in from the edge the surface curves away, in pixels; 0 is a flat board. */
  round?: number;
  /** Which way the middle of the part faces. */
  n?: Pt;
}
export interface ClothLook extends Look {
  folds?: number;
  phase?: number;
  deep?: number;
  /** How ragged the hem is, 0 to 1. */
  torn?: number;
  seed?: number;
  /** Rows of trim at the hem, in this material. */
  trim?: Mat;
  trimRows?: number;
}

const FLAT = 9;

let scale = 1;
/** Whatever is sculpted inside comes out this much larger and finer: a card's portrait of a foe that is small in the world. */
export function larger<T>(by: number, sculpt: () => T): T {
  scale = by;
  try {
    return sculpt();
  } finally {
    scale = 1;
  }
}

export class Figure {
  readonly w: number;
  readonly h: number;
  readonly ox: number;
  readonly oy: number;
  private readonly mats: (Mat | null)[];
  private readonly part: Int32Array;
  private readonly tone: Float32Array;
  /** Fixed colours (eyes, engravings, runes); they win over the material. */
  private readonly ink: Uint32Array;
  private readonly glows: [number, number, number, Color, number][] = [];
  private next = 1;
  private held = 0;
  /** Moves everything drawn from here on. */
  dx = 0;
  dy = 0;
  /** Bias added to every part from here on: −1 for limbs on the far side. */
  shade = 0;
  /**
   * Pixels to a unit: over 1 the same drawing comes out larger and finer, as an icon needs it (T-175). The sums that
   * place a point keep their order, so at 1 not a pixel moves.
   */
  readonly zoom: number;

  constructor(w: number, h: number, ox: number, oy: number, zoom?: number) {
    if (zoom === undefined && scale !== 1) [w, h, ox, oy] = [Math.ceil(w * scale), Math.ceil(h * scale), Math.round(ox * scale), Math.round(oy * scale)];
    this.zoom = zoom ?? scale;
    this.w = w;
    this.h = h;
    this.ox = ox;
    this.oy = oy;
    this.mats = new Array(w * h).fill(null);
    this.part = new Int32Array(w * h);
    this.tone = new Float32Array(w * h);
    this.ink = new Uint32Array(w * h);
  }

  /** Everything drawn inside belongs to one part: no shadow where its pieces meet. */
  one(draw: () => void): void {
    const was = this.held;
    this.held = this.next++;
    draw();
    this.held = was;
  }

  private at(px: number, py: number): number {
    return px < 0 || py < 0 || px >= this.w || py >= this.h ? -1 : py * this.w + px;
  }

  private lay(px: number, py: number, m: Mat, id: number, nx: number, ny: number, bias: number): void {
    const i = this.at(px, py);
    if (i < 0) return;
    this.mats[i] = m;
    this.part[i] = id;
    this.ink[i] = 0;
    if (nx === FLAT) {
      this.tone[i] = ny + bias + this.shade;
      return;
    }
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const d = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
    const n = m.c.length;
    let v: number;
    if (m.kind === 'metal') v = d > 0.9 ? 0.98 : d > 0.6 ? 0.62 + (d - 0.6) * 0.5 : d < -0.3 ? 0.16 - d * 0.22 : 0.2 + (d + 0.3) * 0.46;
    else if (m.kind === 'cloth') v = 0.36 + 0.5 * d;
    else if (m.kind === 'bone') v = 0.46 + 0.5 * d;
    else if (m.kind === 'leather') v = d > 0.93 ? 0.92 : 0.36 + 0.42 * d;
    else if (m.kind === 'chitin') v = d > 0.95 ? 0.98 : d > 0.84 ? 0.68 : 0.24 + 0.34 * Math.max(-0.4, d) + (d < -0.5 ? 0.2 : 0);
    else if (m.kind === 'gem') v = d > 0.8 ? 0.98 : d > 0.45 ? 0.4 : d > -0.1 ? 0.18 : 0.62;
    else if (m.kind === 'flat') v = 0.5;
    else v = 0.42 + 0.5 * d;
    this.tone[i] = v * n - 0.5 + bias + this.shade;
  }

  private id(): number {
    return this.held || this.next++;
  }

  /** A limb through [x, y, radius] points. */
  limb(pts: readonly Pt3[], m: Mat, { bias = 0, smooth = false }: Look = {}): void {
    const id = this.id();
    const P = spline(pts, smooth, 0.4);
    const best = new Map<number, [number, number, number, number, number]>();
    for (const [x0, y0, r0] of P) {
      const x = x0 * this.zoom + this.ox + this.dx * this.zoom,
        y = y0 * this.zoom + this.oy + this.dy * this.zoom,
        r = r0 * this.zoom;
      for (let py = Math.floor(y - r - 1); py <= y + r + 1; py++)
        for (let px = Math.floor(x - r - 1); px <= x + r + 1; px++) {
          const ex = px + 0.5 - x,
            ey = py + 0.5 - y,
            u = Math.hypot(ex, ey) / Math.max(0.35, r);
          if (u > 1) continue;
          const k = (py + 64) * 4096 + px + 64,
            e = best.get(k);
          if (!e || u < e[0]) best.set(k, [u, px, py, ex / Math.max(0.35, r), ey / Math.max(0.35, r)]);
        }
    }
    for (const [, px, py, nx, ny] of best.values()) this.lay(px, py, m, id, nx * 0.94, ny * 0.94, bias);
  }

  /** An ellipsoid. `keep` cuts it. */
  ball(cx: number, cy: number, rx: number, ry: number, m: Mat, { rot = 0, bias = 0, keep }: { rot?: number; bias?: number; keep?: (x: number, y: number) => boolean } = {}): void {
    const id = this.id(),
      z = this.zoom;
    rx *= z;
    ry *= z;
    const R = Math.max(rx, ry) + 1,
      c = Math.cos(rot),
      s = Math.sin(rot);
    const X = cx * z + this.ox + this.dx * z,
      Y = cy * z + this.oy + this.dy * z;
    for (let py = Math.floor(Y - R); py <= Y + R; py++)
      for (let px = Math.floor(X - R); px <= X + R; px++) {
        const ex = px + 0.5 - X,
          ey = py + 0.5 - Y;
        if (keep && !keep(cx + ex / z, cy + ey / z)) continue;
        const a = (ex * c + ey * s) / rx,
          b = (-ex * s + ey * c) / ry;
        if (a * a + b * b > 1) continue;
        this.lay(px, py, m, id, (a * c - b * s) * 0.95, (a * s + b * c) * 0.95, bias);
      }
  }

  /** A shaped plate: any polygon, curving away towards its edges. */
  poly(pts: readonly Pt[], m: Mat, { round = 2, n = [0, 0], bias = 0 }: PolyLook = {}): void {
    const id = this.id();
    round *= this.zoom;
    const P = pts.map(([x, y]) => [x * this.zoom + this.ox + this.dx * this.zoom, y * this.zoom + this.oy + this.dy * this.zoom]);
    const xs = P.map((p) => p[0]),
      ys = P.map((p) => p[1]);
    for (let py = Math.floor(Math.min(...ys)); py <= Math.max(...ys); py++)
      for (let px = Math.floor(Math.min(...xs)); px <= Math.max(...xs); px++) {
        const x = px + 0.5,
          y = py + 0.5;
        let inside = false,
          near = 1e9,
          ex = 0,
          ey = 0;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
          const [ax, ay] = P[i],
            [bx, by] = P[j];
          if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
          const L = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L));
          const qx = ax + (bx - ax) * t - x,
            qy = ay + (by - ay) * t - y,
            q = Math.hypot(qx, qy);
          if (q < near) [near, ex, ey] = [q, qx / (q || 1), qy / (q || 1)];
        }
        if (!inside) continue;
        const k = round > 0 ? Math.max(0, 1 - near / round) * 0.92 : 0;
        this.lay(px, py, m, id, ex * k + n[0] * (1 - k), ey * k + n[1] * (1 - k), bias);
      }
  }

  /** Cloth hanging between two edges, each a line of points from the top to the hem. */
  cloth(left: readonly Pt[], right: readonly Pt[], m: Mat, { folds = 2, phase = 0, deep = 0.7, torn = 0, seed = 1, bias = 0, trim, trimRows = 1 }: ClothLook = {}): void {
    const id = this.id();
    const A = spline(left, left.length > 2, 0.3),
      B = spline(right, right.length > 2, 0.3);
    const N = Math.max(A.length, B.length) * 2;
    const seen = new Map<number, [number, number, number, number]>();
    const on = (P: number[][], t: number): number[] => {
      const f = t * (P.length - 1),
        i = Math.min(P.length - 2, Math.floor(f)),
        k = f - i;
      return P.length < 2 ? P[0] : [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k];
    };
    for (let j = 0; j <= N; j++) {
      const v = j / N,
        a = on(A, v),
        b = on(B, v);
      const M = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 3 * this.zoom));
      for (let i = 0; i <= M; i++) {
        const u = i / M;
        const px = Math.floor(lerp(a[0], b[0], u) * this.zoom + this.ox + this.dx * this.zoom),
          py = Math.floor(lerp(a[1], b[1], u) * this.zoom + this.oy + this.dy * this.zoom);
        const k = (py + 64) * 4096 + px + 64;
        if (!seen.has(k) || v > seen.get(k)![3]) seen.set(k, [px, py, u, v]);
      }
    }
    const rows = Math.max(1, A.length * 0.3);
    for (const [px, py, u, v] of seen.values()) {
      const rag = torn ? torn * (0.15 + 0.85 * hash(Math.floor(u * (folds * 2 + 3) + seed * 7), seed)) * (0.7 + 0.3 * hash(Math.floor(u * 40), seed + 3)) : 0;
      if (v > 1 - rag * 0.55) continue;
      const f = Math.sin(u * folds * Math.PI * 2 + phase + v * 1.5);
      const nx = Math.max(-0.95, Math.min(0.95, (u - 0.5) * 1.35 + f * deep * (0.35 + 0.4 * v)));
      const edge = trim && v > 1 - rag * 0.55 - trimRows / rows;
      this.lay(px, py, edge ? trim : m, id, nx, -0.18 + v * 0.16, bias - (f < -0.6 ? 0.7 * deep : 0));
    }
  }

  /** One pixel of a material's fixed step. */
  dot(x: number, y: number, m: Mat, tone: number): void {
    const id = this.id();
    this.cell(x, y, (px, py) => this.lay(px, py, m, id, FLAT, tone + 0.01, 0));
  }

  /** The pixels one unit covers. */
  private cell(x: number, y: number, f: (px: number, py: number) => void): void {
    const z = this.zoom,
      X = Math.floor(x * z + this.ox + this.dx * z),
      Y = Math.floor(y * z + this.oy + this.dy * z),
      n = Math.ceil(z);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) f(X + i, Y + j);
  }

  /** A one-pixel line in a fixed step: straps, chains, hafts. */
  wire(pts: readonly Pt[], m: Mat, tone: number): void {
    this.one(() => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [a, b] = [pts[i], pts[i + 1]];
        const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
        for (let k = 0; k <= n; k++) this.dot(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), m, tone);
      }
    });
  }

  /** Cuts (−) or raises (+) a line into what is already there, never past its edge: seams, engraving, plate edges. */
  carve(pts: readonly Pt[], by = -1, lip = by <= -1 ? 0.7 : 0): void {
    const done = new Set<number>();
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) * this.zoom));
      for (let k = 0; k <= n; k++) {
        const j = this.at(Math.floor(lerp(a[0], b[0], k / n) * this.zoom + this.ox + this.dx * this.zoom), Math.floor(lerp(a[1], b[1], k / n) * this.zoom + this.oy + this.dy * this.zoom));
        if (j >= 0 && this.mats[j] && !done.has(j)) {
          this.tone[j] += by;
          done.add(j);
        }
      }
    }
    // The lower lip of a cut in something hard catches the moon.
    if (lip)
      for (const j of done) {
        const k = j + this.w,
          m = this.mats[k];
        if (m && !done.has(k) && this.part[k] === this.part[j] && (m.kind === 'metal' || m.kind === 'bone' || m.kind === 'chitin')) this.tone[k] += lip;
      }
  }

  /** A cut stone in its setting: dark on the side of the light, bright where the light comes out, and one hard spark. */
  gem(x: number, y: number, r: number, m: Mat, setting?: Mat): void {
    if (setting) this.ball(x, y, r + 0.9, r + 0.9, setting, { bias: 0.2 });
    this.ball(x, y, r, r, m);
    this.spot(x - r * 0.35, y - r * 0.4, mix(m.c[m.c.length - 1]!, hex('#ffffff'), 0.6));
  }

  /** A fixed colour, whatever the light: eyes, runes, embers. `over` paints only where the figure already is. */
  spot(x: number, y: number, c: Color, over = false): void {
    this.cell(x, y, (px, py) => {
      const i = this.at(px, py);
      if (i < 0 || (over && !this.mats[i])) return;
      if (!this.mats[i]) {
        this.mats[i] = LIT;
        this.part[i] = this.id();
      }
      this.ink[i] = c;
    });
  }

  /** Soft light on what is round (x, y), in stepped rings. */
  glow(x: number, y: number, r: number, c: Color, k = 0.5): void {
    this.glows.push([x * this.zoom + this.ox + this.dx * this.zoom, y * this.zoom + this.oy + this.dy * this.zoom, r * this.zoom, c, k]);
  }

  /** Hand-set pixels: each character is a colour, or a material and a step of its ramp. '.' leaves what is there. */
  stamp(rows: readonly string[], x: number, y: number, pal: Readonly<Record<string, Color | readonly [Mat, number]>>, quarter = 0): void {
    this.one(() => {
      const H = rows.length,
        W = Math.max(...rows.map((r) => r.length));
      for (let j = 0; j < H; j++)
        for (let i = 0; i < rows[j].length; i++) {
          const ch = rows[j][i];
          if (ch === '.' || ch === ' ') continue;
          const v = pal[ch];
          if (v === undefined) throw new Error(`No ink for '${ch}'`);
          const [X, Y] = quarter === 0 ? [i, j] : quarter === 1 ? [H - 1 - j, i] : quarter === 2 ? [W - 1 - i, H - 1 - j] : [j, W - 1 - i];
          if (typeof v === 'number') this.spot(x + X, y + Y, v);
          else this.dot(x + X, y + Y, v[0], v[1]);
        }
    });
  }

  has(x: number, y: number): boolean {
    const i = this.at(Math.floor(x * this.zoom + this.ox + this.dx * this.zoom), Math.floor(y * this.zoom + this.oy + this.dy * this.zoom));
    return i >= 0 && !!this.mats[i];
  }

  /** Lights it all and returns the picture. `line` false leaves the silhouette without its line. */
  finish({ line = true, rim = 0.8, sweep = true }: { line?: boolean; rim?: number; sweep?: boolean } = {}): Pixmap {
    const { w, h, mats, part, tone, ink } = this;
    const t = new Int8Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x,
          m = mats[i];
        if (!m) continue;
        let v = tone[i];
        const over = (dx: number, dy: number): boolean => {
          const j = this.at(x + dx, y + dy);
          return j >= 0 && !!mats[j] && part[j] > part[i];
        };
        const open = (dx: number, dy: number): boolean => {
          const j = this.at(x + dx, y + dy);
          return j < 0 || !mats[j];
        };
        // What lies on top throws its shadow down on this, and closes the light off at its sides.
        if (over(0, -1)) v -= 1.7;
        else if (over(-1, 0) || over(1, 0)) v -= 1.1;
        else if (over(0, 1)) v -= 0.6;
        if (open(0, -1) || (open(-1, 0) && open(-1, -1))) v += rim;
        t[i] = Math.max(0, Math.min(m.c.length - 1, Math.round(v)));
      }
    if (sweep)
      for (let pass = 0; pass < 2; pass++) {
        const was = t.slice();
        for (let y = 1; y < h - 1; y++)
          for (let x = 1; x < w - 1; x++) {
            const i = y * w + x;
            if (!mats[i] || ink[i]) continue;
            const near = [i - 1, i + 1, i - w, i + w].filter((j) => mats[j] === mats[i] && part[j] === part[i] && !ink[j]).map((j) => was[j]);
            if (near.length < 3 || near.includes(was[i])) continue;
            near.sort((a, b) => a - b);
            t[i] = near[near.length >> 1];
          }
      }
    // Wear is laid out from each part's own corner, so it rides along when the part moves.
    const left = new Map<number, number>(),
      top = new Map<number, number>();
    for (let i = 0; i < w * h; i++)
      if (mats[i]?.wear !== undefined) {
        const id = part[i]!;
        left.set(id, Math.min(left.get(id) ?? w, i % w));
        if (!top.has(id)) top.set(id, Math.floor(i / w));
      }
    const out = new Pixmap(w, h);
    for (let i = 0; i < w * h; i++) {
      const m = mats[i];
      if (!m) continue;
      let c = ink[i] || m.c[t[i]]!;
      if (m.wear !== undefined && !ink[i] && t[i]! > 0 && t[i]! < m.c.length - 1 && blot((i % w) - left.get(part[i]!)! + part[i]! * 5, Math.floor(i / w) - top.get(part[i]!)!) > 0.63) c = mix(c, m.wear, 0.62);
      out.put(i % w, Math.floor(i / w), c);
    }
    for (const [gx, gy, r, c, k] of this.glows)
      for (let y = Math.max(0, Math.floor(gy - r)); y <= Math.min(h - 1, gy + r); y++)
        for (let x = Math.max(0, Math.floor(gx - r)); x <= Math.min(w - 1, gx + r); x++) {
          const i = y * w + x,
            d = Math.hypot(x + 0.5 - gx, y + 0.5 - gy) / r;
          if (!mats[i] || ink[i] || d >= 1) continue;
          out.put(x, y, mix(out.get(x, y), c, (Math.ceil((1 - d) * 3) / 3) * k));
        }
    if (line) {
      const solid = out.data.slice();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i0 = y * w + x;
          if (solid[i0 * 4 + 3]) continue;
          let c: Color | undefined;
          for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
            const j = this.at(x + dx, y + dy);
            if (j < 0 || !solid[j * 4 + 3]) continue;
            c = mats[j] === LIT ? undefined : dy === 1 || (dx === 1 && !solid[(this.at(x, y - 1) < 0 ? i0 : this.at(x, y - 1)) * 4 + 3]) ? mats[j]!.lit : mats[j]!.line;
            if (c !== undefined) break;
          }
          if (c !== undefined) out.put(x, y, c);
        }
    }
    return out;
  }
}

const LIT: Mat = { c: [hex('#ffffff')], kind: 'flat', line: hex('#0b0910'), lit: hex('#0b0910') };
