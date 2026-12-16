// A little sculptor for big creatures: volumes are shaded per pixel from their own normals onto a short ramp, with an
// ordered dither between steps and a dark line where one part passes over another. Pure and deterministic.
import { Pixmap, hex, mix, bayer } from './pixmap.ts';

const norm = ([x, y, z]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const KEY = norm([-0.5, -0.78, 0.48]);   // the moon
const LOW = norm([0.35, 0.9, 0.2]);      // the creature's own light, from below
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const sm = (t) => t * t * (3 - 2 * t);
export function grain(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), u = sm(x - X), v = sm(y - Y);
  const a = h2(X, Y), b = h2(X + 1, Y), c = h2(X, Y + 1), d = h2(X + 1, Y + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const ramp = (...c) => c.map((x) => hex(x));

export class Clay {
  constructor(w, h, ox, oy, glow) {
    this.p = new Pixmap(w, h); this.lit = new Uint8Array(w * h);
    this.ox = ox; this.oy = oy; this.out = hex('#07060c'); this.glow = hex(glow);
    this.dx = 0; this.dy = 0; this.under = 0.5;
  }
  put(x, y, c, lit = 0) {
    x = Math.round(x + this.ox + this.dx); y = Math.round(y + this.oy + this.dy);
    if (x < 0 || y < 0 || x >= this.p.w || y >= this.p.h) return;
    this.p.put(x, y, c); this.lit[y * this.p.w + x] = lit;
  }
  /** One surface pixel with normal (nx, ny). */
  skin(x, y, nx, ny, r, bias = 0, tex = 0.12) {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const key = nx * KEY[0] + ny * KEY[1] + nz * KEY[2];
    const v = 0.34 + 0.56 * key + bias + (grain(x * 0.42 + 50, y * 0.42 + 90) - 0.5) * tex * 2;
    const bx = Math.round(x + 200), by = Math.round(y + 200);
    const i = Math.max(0, Math.min(r.length - 1, Math.floor(v * r.length + (bayer(bx, by) - 0.5) * 0.85)));
    let c = r[i];
    const low = nx * LOW[0] + ny * LOW[1] + nz * LOW[2];
    if (low > 0.55 && this.under) c = mix(c, this.glow, Math.min(1, Math.floor((low - 0.5) * this.under * 4 + bayer(bx, by) * 0.7) / 4 * 0.75));
    this.put(x, y, c);
  }
  /** A tube through [x, y, r] points, smooth between them; the outline is laid first so joints stay whole. */
  tube(pts, r, { bias = 0, tex = 0.12, line = true, smooth = true } = {}) {
    const P = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 1.5));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        P.push([0, 1, 2].map((j) => smooth ? 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) : b[j] + (c[j] - b[j]) * t));
      }
    }
    P.push(pts[pts.length - 1]);
    // The nearest point of the spine gives each pixel its normal.
    const best = new Map();
    for (let i = 0; i < P.length; i++) {
      const [x, y, rr0] = P[i], rr = Math.max(0.5, rr0), R = rr + 1.1;
      for (let Y = Math.floor(y - R); Y <= Math.ceil(y + R); Y++) for (let X = Math.floor(x - R); X <= Math.ceil(x + R); X++) {
        const d = Math.hypot(X - x, Y - y); if (d > R) continue;
        const k = (Y + 500) * 4096 + X + 500, e = best.get(k), u = d / rr;
        if (!e || u < e[0]) best.set(k, [u, X, Y, (X - x) / rr, (Y - y) / rr, d <= rr + 0.15]);
      }
    }
    if (line) for (const e of best.values()) if (!e[5]) this.put(e[1], e[2], this.out);
    for (const e of best.values()) if (e[5]) this.skin(e[1], e[2], Math.max(-1, Math.min(1, e[3] * 0.92)), Math.max(-1, Math.min(1, e[4] * 0.92)), r, bias, tex);
  }
  orb(cx, cy, rx, ry, r, { rot = 0, bias = 0, tex = 0.12, line = true, keep } = {}) {
    const R = Math.max(rx, ry) + 2, c = Math.cos(rot), s = Math.sin(rot);
    for (const pass of line ? [0, 1] : [1]) for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = -dx * s + dy * c;
      if (keep && !keep(x, y)) continue;
      if (!pass) { if ((u / (rx + 1)) ** 2 + (v / (ry + 1)) ** 2 <= 1) this.put(x, y, this.out); continue; }
      const a = u / rx, b = v / ry; if (a * a + b * b > 1) continue;
      this.skin(x, y, (a * c - b * s) * 0.95, (a * s + b * c) * 0.95, r, bias, tex);
    }
  }
  /** Hanging cloth between left(v) and right(v), v from 0 at y0 to 1 at y1, with folds and a torn hem. */
  cloth(y0, y1, left, right, r, { folds = 4, phase = 0, deep = 0.7, torn = 0.2, bias = 0, seed = 1, dots } = {}) {
    const cols = new Map();
    for (let y = Math.round(y0); y <= y1; y++) {
      const v = (y - y0) / (y1 - y0), l = left(v), q = right(v);
      for (let x = Math.round(l); x <= q; x++) {
        const u = (x - l) / Math.max(1, q - l);
        const hem = 1 - torn * (0.25 + 0.75 * grain(u * folds * 2.7 + seed * 13, seed)) * (0.6 + 0.4 * Math.sin(u * 40 + seed));
        if (v > hem) continue;
        cols.set(`${x},${y}`, [x, y, u, v]);
      }
    }
    for (const [x, y] of cols.values()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cols.has(`${x + a},${y + b}`)) this.put(x + a, y + b, this.out);
    for (const [x, y, u, v] of cols.values()) {
      const f = Math.sin(u * folds * Math.PI * 2 + phase + v * 1.7 + Math.sin(v * 5 + u * 3) * 0.5);
      const nx = Math.max(-0.95, Math.min(0.95, (u - 0.5) * 1.15 + f * deep * 0.55));
      this.skin(x, y, nx, -0.12 + v * 0.1, r, bias - (f < -0.55 ? 0.14 : 0) - v * 0.06, 0.1);
      if (dots && h2(x * 7 + seed, y * 13) < dots[0]) this.put(x, y, dots[1 + Math.floor(h2(x, y) * (dots.length - 1))], 1);
    }
  }
  ink(x0, y0, x1, y1, c, lit = 0) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c, lit);
  }
  pit(cx, cy, rx, ry, c = this.out, rot = 0, lit = 0) {
    const R = Math.max(rx, ry) + 1, k = Math.cos(rot), s = Math.sin(rot);
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const u = (x - cx) * k + (y - cy) * s, v = -(x - cx) * s + (y - cy) * k;
      if ((u / rx) ** 2 + (v / ry) ** 2 <= 1) this.put(x, y, c, lit);
    }
  }
  /** A burning eye: a hot core in a coloured ring, and a soft stain of light on what is round it. */
  ember(x, y, r, hot = hex('#fffbe8')) {
    const cx = Math.round(x + this.ox + this.dx), cy = Math.round(y + this.oy + this.dy), R = Math.ceil(r * 3 + 3);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const X = cx + i, Y = cy + j, c = this.p.get(X, Y), d = Math.hypot(i, j) / R;
      if ((c & 255) && d < 1 && !this.lit[Y * this.p.w + X]) this.p.put(X, Y, mix(c, this.glow, Math.floor((1 - d) * 3 + bayer(X, Y)) / 5));
    }
    this.pit(x, y, r + 0.4, r + 0.4, this.glow, 0, 1); if (r >= 1) this.pit(x, y, Math.max(0.5, r - 0.8), Math.max(0.5, r - 0.8), hot, 0, 1);
  }
  /** A moonlit edge just inside the outline, along the whole figure. */
  rim(c, k = 0.5) {
    const p = this.p, src = new Pixmap(p.w, p.h); src.data.set(p.data);
    for (let y = 1; y < p.h - 1; y++) for (let x = 1; x < p.w - 1; x++) {
      if (!(src.get(x, y) & 255) || this.lit[y * p.w + x]) continue;
      const o = (a, b) => !(src.get(x + a, y + b) & 255);
      const edge = o(-1, 0) || o(0, -1) || o(1, 0) || o(0, 1);
      if (!edge && (o(-2, 0) || o(0, -2) || o(-1, -1))) p.put(x, y, mix(src.get(x, y), c, k));
    }
  }
}
