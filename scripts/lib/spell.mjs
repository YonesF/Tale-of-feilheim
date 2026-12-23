/**
 * The brush every spell and blow is painted with (T-173), on top of PixelFX's core painter.
 *
 * Three habits made the old effects look alike: things faded through a regular grid of dots, every shock was a thin white
 * ellipse, and every hit was the same eight-pointed star. Importing this module changes the first for every bake that
 * does: what fades is torn away in clumps, like burning paper. `band`, `flare` and `slash` stand in for the other two,
 * and `Heat` paints fire, smoke and light as one mass, cut into hard steps, so it reads as drawn and never as blurred.
 */
import { Painter, TAU, hex, mix, clamp } from '../../../pixelfx/src/core/index.js';
import { drift, hash, Heat as Fire, sweep } from './heat.ts';

export { drift };

const raw = (x, y) => drift(x / 3.1, y / 2.7, 7) * 0.72 + hash(x, y, 3) * 0.28;
// Made even (as many pixels go at 0.2 as at 0.8), so a fade still lasts as long as it did.
const RANK = (() => {
  const all = [];
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) all.push(raw(x, y));
  all.sort((a, b) => a - b);
  return Float32Array.from({ length: 257 }, (_, i) => all[Math.min(all.length - 1, Math.floor((i / 256) * all.length))]);
})();
/** How soon a pixel is torn away: 0 last, 1 first; its neighbours go with it. */
export function torn(x, y) {
  const v = raw(x, y);
  let a = 0, b = 256;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (RANK[m] <= v) a = m;
    else b = m;
  }
  return (a + 0.5) / 256;
}

Painter.prototype.put = function put(sx, sy, c, a = 1) {
  if (!c) return;
  a *= this.fade;
  if (a < 1 && a <= torn(sx, sy)) return;
  const x = sx - this.ox, y = sy - this.oy;
  if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
  this.C[y * this.w + x] = c;
};
const disc = Painter.prototype.disc;
/** A puff: lobed, turning as it drifts, lit from above on the left, and thinning from the rim in. */
Painter.prototype.disc = function puff(cx, cy, r, c, a) {
  if (r < 2 || r > 24 || typeof c === 'function' || typeof a === 'function') return disc.call(this, cx, cy, r, c, a);
  if (a <= 0.02) return;
  const turn = (cx + cy * 0.6) * 0.09, R = r * (0.72 + 0.4 * Math.min(1, a * 1.6)), dim = mix(c, hex('#0c0a14'), 0.34), lit = mix(c, hex('#fff2d8'), 0.13), A = Math.min(1, 0.22 + a * 0.95);
  this.each(cx - R * 1.2, cy - R * 1.2, cx + R * 1.2, cy + R * 1.2, (x, y, sx, sy) => {
    const dx = x - cx, dy = y - cy, g = Math.atan2(dy, dx) + turn, d = Math.hypot(dx, dy) / (R * (0.86 + 0.12 * Math.sin(g * 3) + 0.08 * Math.sin(g * 5 + 1.7)));
    if (d > 1) return;
    const up = (-dx * 0.5 - dy * 0.86) / R;
    this.blendPx(sx, sy, up > 0.34 ? lit : up < -0.3 || d > 0.86 ? dim : c, d > 0.86 ? A * 0.6 : A);
  });
};

/**
 * A shock running outwards: the same call as PixelFX's `band`, but a torn front instead of a drawn ellipse. On the floor
 * (`sy` under 0.5) it is a low wave with licks thrown up from it, heavier at the near side; standing up it breaks into
 * leaning crescents.
 */
export function band(p, cx, cy, r, sy, th, k, ramp, keep = () => true, hot = false) {
  if (r <= 0.6 || k <= 0.02) return;
  const R = ramp.map(hex), n = R.length, floor = sy < 0.5, at = (i) => R[clamp(i, 0, n - 1)];
  const m = Math.ceil(r * TAU * 1.5), knots = floor ? Math.max(7, r * 0.42) : Math.max(5, r * 0.3);
  for (let j = 0; j < m; j++) {
    const g = (j / m) * TAU;
    if (!keep(g)) continue;
    const ca = Math.cos(g), sa = Math.sin(g), f = (g / TAU) * knots;
    // One seam where the noise meets itself, hidden by folding it.
    const fold = Math.min(f, knots - f), w = drift(fold * 1.7 + 3, g > Math.PI ? 5.5 : 1.5, 11), gap = drift(fold * 0.8 + 9, g > Math.PI ? 2.5 : 7.5, 4);
    if (gap > 0.24 + k * (floor ? 0.5 : 0.42)) continue;
    const near = floor ? 0.55 + 0.45 * sa : 1, W = th * (0.1 + 1.5 * w * w + 0.2 * w) * near, x = cx + ca * r, y = cy + sa * r * sy;
    for (let o = 0; o <= W; o += 0.5) {
      const u = o / Math.max(0.5, W);
      p.dot(x - ca * o, y - sa * o * sy, u < 0.3 ? (hot && w > 0.45 ? at(n - 1) : at(n - 2 - (w < 0.35))) : u < 0.65 ? at(n - 3) : at(n - 5), Math.min(1, k * 1.5));
    }
  }
  if (!floor || th < 1.6) return;
  // Tongues thrown up off it, leaning the way it runs; none where the wave is torn open.
  for (let i = 0, N = Math.round(knots * 1.3); i < N; i++) {
    const g = ((i + hash(i, 3, 5) * 0.9) / N) * TAU, l = th * (0.5 + 1.5 * hash(i, 7, 2)) * k * (0.7 + 0.3 * Math.sin(g));
    if (!keep(g) || l < 1.6 || hash(i, 1, 9) < 0.34) continue;
    const ca = Math.cos(g), x = cx + ca * r, y = cy + Math.sin(g) * r * sy, b = 0.9 + th * 0.2;
    p.tri(x - b - 0.6, y + 0.6, x + b + 0.6, y + 0.6, x + ca * l * 0.8, y - l - 0.6, at(n - 4));
    p.tri(x - b * 0.6, y + 0.4, x + b * 0.6, y + 0.4, x + ca * l * 0.5, y - l * 0.62, at(hot ? n - 1 : n - 2));
  }
}

/** A hit: splinters of light, no two as long, flung out from a ragged heart. */
export function flare(p, x, y, L, k, ramp, seed = 0) {
  if (L < 1.5) return;
  const R = ramp.map(hex), n = R.length, N = L > 14 ? 9 : 7, s = seed || Math.round(x * 3 + y * 7);
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < N; i++) {
      const g = ((i + hash(i, s, 1) * 0.7) / N) * TAU, flat = 0.62 + 0.38 * Math.abs(Math.cos(g)), l = L * flat * (0.36 + 0.64 * hash(i, s, 2)) * (pass ? 0.6 : 1), w = Math.max(0.8, L * 0.085) * (pass ? 0.6 : 1.15);
      const ca = Math.cos(g), sa = Math.sin(g), b = L * 0.1;
      p.poly([[x + ca * l, y + sa * l], [x + ca * b - sa * w, y + sa * b + ca * w], [x - ca * w, y - sa * w], [x + ca * b + sa * w, y + sa * b - ca * w]], pass ? R[n - 1] : i % 2 ? R[n - 3] : R[Math.max(0, n - 4)]);
    }
  p.circle(x, y, L * 0.13 + 0.6, R[n - 1]);
  p.glow(x, y, L * 0.8, R[n - 3], 0.3 * k);
}

/**
 * A blade's path from a0 to a1 (the blade is at a1): a hard bright edge outside, the ramp falling away inwards, and the
 * tail combed out into streaks. `w` is its thickness at the widest, `sy` lays it down.
 */
export function slash(p, x, y, r, a0, a1, w, c, k = 1, sy = 1, seed = 1) {
  if (w < 0.4 || k <= 0.02) return;
  const R = c.map(hex), n = R.length;
  sweep(x, y, r, a0, a1, w, n, k, sy, seed, (X, Y, i) => p.dot(X, Y, R[i]), (X, Y, u) => p.glow(X, Y, w * 1.6 + 3, R[Math.max(0, n - 4)], 0.2 * k * u));
}

/** Heat (lib/heat.ts), drawn with PixelFX's painter. */
export class Heat extends Fire {
  draw(p, ramp, { k = 1, ...burn } = {}) {
    const R = ramp.map(hex), n = R.length, [x0, y0, x1, y1] = this.box;
    if (x1 < x0) return;
    p.each(x0 - 1, y0 - 1, x1 + 1, y1 + 1, (x, y, sx, sy) => {
      const i = this.step(x, y, n, burn);
      if (i >= 0) p.put(sx, sy, R[i], k);
    });
  }
}

/** Cracks in a floor: jagged, forking, lit from below. `k` how far they have run, `hot` how bright. */
export function cracks(p, x, y, r, k, ramp, { seed = 1, arms = 7, sy = 0.24, hot = 1 } = {}) {
  const R = ramp.map(hex), n = R.length;
  for (let i = 0; i < arms; i++) {
    let g = ((i + hash(i, seed, 1) * 0.6) / arms) * TAU, X = x, Y = y;
    const L = r * (0.6 + 0.4 * hash(i, seed, 2)) * k, N = 5;
    for (let j = 0; j < N; j++) {
      const a = g + (hash(i, j, seed) - 0.5) * 1.3, l = L / N, nx = X + Math.cos(a) * l, ny = Y + Math.sin(a) * l * sy, u = j / N;
      p.line(X, Y + 1, nx, ny + 1, R[0]);
      p.line(X, Y, nx, ny, R[clamp(Math.round((n - 1) * hot * (1 - u * 0.62)), 1, n - 1)]);
      if (j === 2 && hash(i, 9, seed) > 0.4) p.line(nx, ny, nx + Math.cos(a + 0.9) * l, ny + Math.sin(a + 0.9) * l * sy, R[clamp(Math.round((n - 1) * hot * 0.5), 1, n - 1)]);
      X = nx; Y = ny;
    }
  }
}

/** A slab of flagstone thrown up on its edge: foot, size, how far it has tipped. */
export function slab(p, x, y, w, h, tip, ramp, edge) {
  const c = Math.cos(tip), s = Math.sin(tip), q = (a, b) => [x + a * c - b * s, y + a * s + b * c], R = ramp.map(hex), n = R.length;
  p.poly([q(-w / 2, 0), q(-w / 2 + 1, -h), q(w / 2 - 2, -h - 1.5), q(w / 2, 0)], R[0]);
  p.poly([q(-w / 2 + 1, 0), q(-w / 2 + 1.6, -h + 1), q(w / 2 - 2.6, -h - 0.4), q(w / 2 - 1, 0)], R[Math.min(n - 1, 2)]);
  p.line(...q(-w / 2 + 1.6, -h + 0.6), ...q(w / 2 - 2.6, -h - 0.8), R[n - 1]);
  p.line(...q(-w * 0.1, -h * 0.9), ...q(w * 0.12, -h * 0.35), R[1]);
  if (edge) p.line(...q(-w / 2 + 1, -0.6), ...q(w / 2 - 1, -0.6), hex(edge));
}
