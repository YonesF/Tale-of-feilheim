/**
 * Fire, light and a blade's path as drawn things (T-173): the shapes both painters of effects share. The art build
 * prints them on a Pixmap (art/blows.ts); the PixelFX bakes print them on its painter (lib/spell.mjs). Everything comes
 * out in the hard steps of a ramp that runs dark to bright, its first step being the drawn rim.
 */
export const hash = (x: number, y: number, s = 0): number => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise, 0..1. */
export function drift(x: number, y: number, s = 0): number {
  const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const p = hash(X, Y, s), q = hash(X + 1, Y, s), r = hash(X, Y + 1, s), t = hash(X + 1, Y + 1, s);
  return p + (q - p) * u + (r - p) * v + (p - q - r + t) * u * v;
}
const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);

export type Knot = readonly [x: number, y: number, radius: number];
export interface Burn {
  /** 0..1 burns it away in clumps. */ eat?: number;
  /** Runs its grain upwards. */ rise?: number;
  /** How deep the grain bites. */ grain?: number;
  /** How hot the middle gets. */ gain?: number;
  cut?: number;
  size?: number;
  seed?: number;
  /** Higher keeps the white to the very middle. */ bright?: number;
}

/** Heat, smoke, light: add shapes to it, then have it printed once. */
export class Heat {
  parts: Array<(x: number, y: number) => number> = [];
  box = [1e9, 1e9, -1e9, -1e9];
  grow(x: number, y: number, r: number): void {
    const b = this.box;
    b[0] = Math.min(b[0], x - r); b[1] = Math.min(b[1], y - r); b[2] = Math.max(b[2], x + r); b[3] = Math.max(b[3], y + r);
  }
  blob(x: number, y: number, r: number, k = 1, sy = 1): this {
    if (r > 0.4) this.grow(x, y, r), this.parts.push((X, Y) => (1 - (Math.hypot(X - x, (Y - y) / sy) / r) ** 1.5) * k);
    return this;
  }
  /** Through points [x, y, radius], tapering between them. */
  limb(pts: readonly Knot[], k = 1): this {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay, ar] = pts[i - 1], [bx, by, br] = pts[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-9;
      this.grow(ax, ay, ar); this.grow(bx, by, br);
      this.parts.push((X, Y) => {
        const u = clamp(((X - ax) * dx + (Y - ay) * dy) / L), r = ar + (br - ar) * u;
        return r < 0.3 ? 0 : (1 - (Math.hypot(X - ax - dx * u, Y - ay - dy * u) / r) ** 1.6) * k;
      });
    }
    return this;
  }
  /** A tongue of flame standing on (x, y): height, half width, lean at the tip, and where in its flicker it is. */
  lick(x: number, y: number, h: number, w: number, lean = 0, t = 0, k = 1): this {
    if (h < 2) return this;
    const N = 6, pts: Knot[] = [];
    for (let i = 0; i <= N; i++) {
      const v = i / N, s = Math.sin(v * 5.2 - t) * w * 0.42 * v;
      pts.push([x + lean * v * v + s, y - h * v, w * (i ? (1 - v) ** 0.72 * (0.9 + 0.55 * Math.sin(v * Math.PI)) : 0.9)]);
    }
    return this.limb(pts, k);
  }
  /** A front around (x, y): radius, half thickness, squash; `rough` makes it run ahead and lag. */
  ring(x: number, y: number, r: number, th: number, sy = 1, k = 1, rough = 0.3, seed = 1): this {
    this.grow(x, y, r * (1 + rough) + th);
    this.parts.push((X, Y) => {
      const dx = X - x, dy = (Y - y) / sy, d = Math.hypot(dx, dy), g = Math.atan2(dy, dx), n = drift(Math.cos(g) * 2.6 + 5, Math.sin(g) * 2.6 + 5, seed) - 0.5, f = drift(Math.cos(g) * 7 + 9, Math.sin(g) * 7 + 9, seed + 1) - 0.5;
      return (1 - (Math.abs(d - r * (1 + (n + f * 0.6) * rough)) / (th * (1 + f))) ** 1.4) * k;
    });
    return this;
  }
  at(x: number, y: number): number {
    // The hottest shape, warmed a little by the next: laid over one another they keep their own edges.
    let a = 0, b = 0;
    for (const f of this.parts) {
      const v = f(x, y);
      if (v > a) (b = a), (a = v);
      else if (v > b) b = v;
    }
    return Math.min(1, a + b * 0.28 * (1 - a));
  }
  /** Which of `n` steps the pixel is, or -1 for none. */
  step(x: number, y: number, n: number, { eat = 0, rise = 0, grain = 0.3, gain = 1.35, cut = 0.08, size = 4, seed = 1, bright = 2.1 }: Burn = {}): number {
    const h = this.at(x, y);
    if (h <= 0) return -1;
    const g = drift(x / size, (y + rise) / (size * 1.6), seed) * 0.7 + drift(x / (size * 0.45), (y + rise * 1.4) / (size * 0.7), seed + 5) * 0.3;
    const v = h * gain - grain * g - eat * (0.25 + g * 0.95);
    if (v < cut) return -1;
    // Veins: the grain seen from the side, darker streams running up through the hot middle.
    const vein = Math.abs(drift((x + Math.sin(y * 0.21 + seed) * 1.6) / (size * 0.62), (y + rise * 1.2) / (size * 2.1), seed + 9) - 0.5) < 0.09 ? 0.2 : 0;
    return clamp(Math.floor((((v - cut) / (1 - cut)) ** bright - vein) * n), 0, n - 1);
  }
}

/**
 * A blade's path from a0 to a1 (the blade is at a1): a hard bright edge outside, the ramp falling away inwards, and the
 * tail combed out into streaks. `w` is its thickness at the widest, `sy` lays it down. `dot` gets each pixel's step.
 */
export function sweep(x: number, y: number, r: number, a0: number, a1: number, w: number, n: number, k: number, sy: number, seed: number, dot: (x: number, y: number, step: number) => void, lit?: (x: number, y: number, u: number) => void): void {
  if (w < 0.4 || k <= 0.02) return;
  const span = a1 - a0, m = Math.max(10, Math.ceil(Math.abs(span) * r * 1.8));
  for (let i = 0; i <= m; i++) {
    const u = i / m, g = a0 + span * u, full = w * Math.sin(Math.PI * (0.06 + 0.86 * u) ** 0.8) ** 0.8 * (0.3 + 0.7 * u) * 2, ca = Math.cos(g), sa = Math.sin(g);
    for (let o = 0; o <= full; o += 0.5) {
      const v = o / Math.max(0.5, full), comb = drift(o * 0.62 + seed * 5, u * 2.2, seed);
      // Inner strands let go first, and the whole of it from the tail up.
      if (u < comb * (0.42 + v * 0.8) * (1.35 - 0.4 * k) || (k < 0.6 && comb > 0.35 + k)) continue;
      dot(x + ca * (r + w * 0.5 - o), y + sa * (r + w * 0.5 - o) * sy, clamp(v < 0.16 || (u > 0.8 && v < 0.4) ? n - 1 : v < 0.34 ? n - 2 : v < 0.56 ? n - 3 : v < 0.78 ? n - 5 : n - 6, 0, n - 1));
    }
    if (lit && i % 8 === 0 && u > 0.4) lit(x + ca * r, y + sa * r * sy, u);
  }
}
