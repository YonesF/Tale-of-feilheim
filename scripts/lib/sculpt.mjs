// A sculptor for big creatures (T-138, relit in T-173): volumes keep a surface direction per pixel, and nothing has a
// colour until the whole figure stands. Then every part takes the same moon the way its own material does: bone chalky
// and grooved, iron in hard bands with rust in its hollows, chitin dark with one wet gleam, cloth in folds. What lies
// on top throws a shadow on what is under it, and the lines between parts are drawn in the colour of the part.
// Pure and deterministic: no random grain, no dither.
import { Pixmap, hex, mix } from './pixmap.ts';

const norm = ([x, y, z]) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const KEY = norm([-0.46, -0.78, 0.5]);   // the moon
const LOW = norm([0.35, 0.9, 0.2]);      // the creature's own light, from below
const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const sm = (t) => t * t * (3 - 2 * t);
export function grain(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), u = sm(x - X), v = sm(y - Y);
  const a = h2(X, Y), b = h2(X + 1, Y), c = h2(X, Y + 1), d = h2(X + 1, Y + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const ramp = (...c) => c.map((x) => hex(x));
/** A ramp that knows what it is: bone, iron, gold, chitin, hide, flesh, hair, cloth, wood, slime. */
export const stuff = (kind, ...c) => Object.assign(ramp(...c), { kind });
const RUST = ramp('#1c0f10', '#3a1c17', '#63301d', '#8e4a26', '#b56a35', '#d39a5c');

/** How bright a surface is, 0 to 1, when it faces the moon by `d` (−1 to 1). */
const TAKES = {
  bone: (d) => 0.42 + 0.5 * d,
  iron: (d) => (d > 0.93 ? 1 : d > 0.7 ? 0.7 : d > 0.36 ? 0.52 : d > -0.05 ? 0.3 : d > -0.5 ? 0.14 : 0.3),
  gold: (d) => (d > 0.9 ? 1 : d > 0.62 ? 0.74 : d > 0.3 ? 0.56 : d > -0.15 ? 0.34 : d > -0.55 ? 0.16 : 0.36),
  chitin: (d) => (d > 0.955 ? 0.98 : d > 0.86 ? 0.66 : 0.27 + 0.34 * Math.max(-0.4, d) + (d < -0.5 ? 0.16 : 0)),
  slime: (d) => (d > 0.94 ? 1 : 0.32 + 0.44 * d + (d < -0.45 ? 0.2 : 0)),
  hide: (d) => 0.36 + 0.46 * d,
  flesh: (d) => 0.4 + 0.5 * d,
  hair: (d) => 0.34 + 0.44 * d,
  cloth: (d) => 0.36 + 0.52 * d,
  wood: (d) => 0.38 + 0.44 * d,
};
/** The marks a material carries, in ramp steps. `s` runs along the part, `w` across it from −1 to 1, `q` is its girth. */
const MARKS = {
  bone: (x, y, s, w, q) => (q < 2.2 ? 0 : (grain(s * 0.11 + 9, Math.round(w * 2.2) * 5.3 + 4) > 0.7 ? -0.95 : 0) - (h2(Math.floor(x / 3), Math.floor(y / 2)) < 0.035 ? 1 : 0)),
  wood: (x, y, s, w) => { const g = grain(s * 0.075, w * 3.4 + 20); return g > 0.64 ? 0.8 : g < 0.36 ? -1 : 0; },
  hair: (x, y) => { const g = grain((x + y * 0.42) * 0.62 + 30, (y - x * 0.42) * 0.17 + 7); return g > 0.62 ? 1 : g < 0.4 ? -0.9 : 0; },
  hide: (x, y, s, w, q) => (q < 3 ? 0 : grain(x * 0.19 + 3, y * 0.24 + 60) > 0.7 ? -0.8 : 0),
  flesh: (x, y, s, w, q) => (q < 5 ? 0 : grain(x * 0.15 + 13, y * 0.19 + 40) > 0.7 ? -0.75 : 0),
  slime: (x, y, s, w, q) => (q < 5 ? 0 : grain(x * 0.13 + 23, y * 0.13 + 70) > 0.68 ? -0.7 : 0),
};
/** How a limb swells between its joints: bones thin in the shaft, muscle fat near the top. `t` 0 to 1 along one bone. */
const GIRTH = {
  bone: (t) => 0.74 + 0.36 * Math.abs(2 * t - 1) ** 2.6,
  hide: (t) => 0.9 + 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.25)),
  chitin: (t) => 1.12 - 0.34 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)) * t,
};

export class Clay {
  constructor(w, h, ox, oy, glow) {
    const n = w * h;
    this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.out = hex('#07060c'); this.glow = hex(glow);
    this.mat = new Array(n).fill(null); this.part = new Int32Array(n); this.tone = new Float32Array(n);
    this.nx = new Float32Array(n); this.ny = new Float32Array(n); this.edge = new Uint8Array(n); this.ink_ = new Uint32Array(n);
    this.lit = new Uint8Array(n); this.stains = []; this.id = 1;
    this.dx = 0; this.dy = 0; this.under = 0.5;
  }
  at(x, y) {
    x = Math.round(x + this.ox + this.dx); y = Math.round(y + this.oy + this.dy);
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x;
  }
  put(x, y, c, lit = 0) {
    const i = this.at(x, y); if (i < 0) return;
    this.mat[i] = null; this.ink_[i] = c; this.edge[i] = 0; this.part[i] = this.id; this.lit[i] = lit; this.done = null;
  }
  /** The line round a part, coloured when the figure is finished. */
  hem(x, y, nx, ny, r) {
    const i = this.at(x, y); if (i < 0) return;
    this.mat[i] = r; this.ink_[i] = 0; this.edge[i] = 1; this.part[i] = this.id; this.nx[i] = nx; this.ny[i] = ny; this.lit[i] = 0; this.done = null;
  }
  /** One surface pixel with normal (nx, ny); s, w and q place it on its part for the marks. */
  skin(x, y, nx, ny, r, bias = 0, tex = 0.12, s = x, w = 0, q = 9) {
    const i = this.at(x, y); if (i < 0) return;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), kind = r.kind ?? 'flesh', n = r.length;
    const v = (TAKES[kind] ?? TAKES.flesh)(nx * KEY[0] + ny * KEY[1] + nz * KEY[2]) + bias;
    this.tone[i] = v * n - 0.5 + (tex > 0.02 && MARKS[kind] ? MARKS[kind](s + 200, w * q + 200, s, w, q) : 0);
    this.mat[i] = r; this.ink_[i] = 0; this.edge[i] = 0; this.part[i] = this.id; this.nx[i] = nx; this.ny[i] = ny; this.lit[i] = 0; this.done = null;
  }
  /** A tube through [x, y, r] points, smooth between them; the outline is laid first so joints stay whole. */
  tube(pts, r, { bias = 0, tex = 0.12, line = true, smooth = true, shape = true } = {}) {
    this.id++;
    const P = [], swell = shape && smooth ? GIRTH[r.kind] : null;
    let along = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
      const L = Math.hypot(c[0] - b[0], c[1] - b[1]), n = Math.max(1, Math.ceil(L / 1)), fat = (b[2] + c[2]) / 2;
      const k0 = swell && fat >= 1.5 && L > fat * 3.4;
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const p = [0, 1, 2].map((j) => smooth ? 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) : b[j] + (c[j] - b[j]) * t);
        if (k0) p[2] *= swell(t);
        P.push([...p, along + L * t]);
      }
      along += L;
    }
    P.push([...pts[pts.length - 1], along]);
    const best = new Map();
    for (let i = 0; i < P.length; i++) {
      const [x, y, rr0, s] = P[i], rr = Math.max(0.5, rr0), R = rr + 1.1;
      const [ax, ay] = P[Math.max(0, i - 1)], [bx, by] = P[Math.min(P.length - 1, i + 1)], dl = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / dl, uy = (by - ay) / dl;
      for (let Y = Math.floor(y - R); Y <= Math.ceil(y + R); Y++) for (let X = Math.floor(x - R); X <= Math.ceil(x + R); X++) {
        const d = Math.hypot(X - x, Y - y); if (d > R) continue;
        const k = (Y + 500) * 4096 + X + 500, e = best.get(k), u = d / rr;
        if (!e || u < e[0]) best.set(k, [u, X, Y, (X - x) / rr, (Y - y) / rr, d <= rr + 0.15, s + (X - x) * ux + (Y - y) * uy, ((Y - y) * ux - (X - x) * uy) / rr, rr]);
      }
    }
    if (line) for (const e of best.values()) if (!e[5]) this.hem(e[1], e[2], e[3], e[4], r);
    for (const e of best.values()) if (e[5]) this.skin(e[1], e[2], Math.max(-1, Math.min(1, e[3] * 0.92)), Math.max(-1, Math.min(1, e[4] * 0.92)), r, bias, tex, e[6], e[7], e[8]);
  }
  orb(cx, cy, rx, ry, r, { rot = 0, bias = 0, tex = 0.12, line = true, keep } = {}) {
    this.id++;
    const R = Math.max(rx, ry) + 2, c = Math.cos(rot), s = Math.sin(rot);
    for (const pass of line ? [0, 1] : [1]) for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = -dx * s + dy * c;
      if (keep && !keep(x, y)) continue;
      if (!pass) { if ((u / (rx + 1)) ** 2 + (v / (ry + 1)) ** 2 <= 1) this.hem(x, y, dx / rx, dy / ry, r); continue; }
      const a = u / rx, b = v / ry; if (a * a + b * b > 1) continue;
      this.skin(x, y, (a * c - b * s) * 0.95, (a * s + b * c) * 0.95, r, bias, tex, u, b, Math.min(rx, ry));
    }
  }
  /** A shaped plate or membrane: any polygon, curving away within `round` px of its edge; `n` tips its middle. */
  plate(pts, r, { round = 4, n = [0, 0], bias = 0, tex = 0.12, line = true } = {}) {
    this.id++;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), rim = [], in_ = [];
    for (let y = Math.floor(Math.min(...ys)) - 1; y <= Math.max(...ys) + 1; y++) for (let x = Math.floor(Math.min(...xs)) - 1; x <= Math.max(...xs) + 1; x++) {
      let inside = false, near = 1e9, ex = 0, ey = 0;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
        const L = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L));
        const qx = ax + (bx - ax) * t - x, qy = ay + (by - ay) * t - y, q = Math.hypot(qx, qy);
        if (q < near) { near = q; ex = qx / (q || 1); ey = qy / (q || 1); }
      }
      if (inside || near < 0.35) { const k = round > 0 ? Math.max(0, 1 - near / round) * 0.92 : 0; in_.push([x, y, ex * k + n[0] * (1 - k), ey * k + n[1] * (1 - k), near]); } else if (near <= 1.1) rim.push([x, y, -ex, -ey]);
    }
    if (line) for (const [x, y, a, b] of rim) this.hem(x, y, a, b, r);
    for (const [x, y, a, b, q] of in_) this.skin(x, y, a, b, r, bias, tex, x, 0, Math.min(9, q + 3));
  }
  /** Hanging cloth between left(v) and right(v), v from 0 at y0 to 1 at y1, with folds and a torn hem. */
  cloth(y0, y1, left, right, r, { folds = 4, phase = 0, deep = 0.7, torn = 0.2, bias = 0, seed = 1, dots } = {}) {
    this.id++;
    const cols = new Map();
    for (let y = Math.round(y0); y <= y1; y++) {
      const v = (y - y0) / (y1 - y0), l = left(v), q = right(v);
      for (let x = Math.round(l); x <= q; x++) {
        const u = (x - l) / Math.max(1, q - l);
        const hem = 1 - torn * (0.25 + 0.75 * grain(u * folds * 2.7 + seed * 13, seed)) * (0.6 + 0.4 * Math.sin(u * 40 + seed));
        if (v > hem) continue;
        cols.set(`${x},${y}`, [x, y, u, v, hem]);
      }
    }
    for (const [x, y, u] of cols.values()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cols.has(`${x + a},${y + b}`)) this.hem(x + a, y + b, a || (u - 0.5), b, r);
    for (const [x, y, u, v, hem] of cols.values()) {
      // Folds gather at the top and open out below; each has a lit crest, a face and a deep valley.
      const f = Math.sin(u * folds * Math.PI * 2 + phase + v * 1.7 + Math.sin(v * 5 + u * 3) * 0.5), k = deep * (0.42 + 0.3 * v);
      const nx = Math.max(-0.95, Math.min(0.95, (u - 0.5) * 1.1 + f * k));
      this.skin(x, y, nx, -0.14 + v * 0.12, r, bias - (f < -0.62 ? 0.17 * deep : 0) - v * 0.05 + (hem - v < 0.035 ? 0.09 : 0), 0);
      if (dots && h2(x * 7 + seed, y * 13) < dots[0]) this.put(x, y, dots[1 + Math.floor(h2(x, y) * (dots.length - 1))], 1);
    }
  }
  ink(x0, y0, x1, y1, c, lit = 0) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.put(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c, lit);
  }
  /** Cuts (−) or raises (+) a line into the surface that is there, in ramp steps, with a caught light on its lower lip. */
  carve(x0, y0, x1, y1, by = -1.3, lip = 0.9) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), seen = new Set();
    for (let i = 0; i <= n; i++) {
      const j = this.at(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
      if (j < 0 || seen.has(j) || !this.mat[j] || this.edge[j]) continue;
      seen.add(j); this.tone[j] += by;
    }
    if (lip) for (const j of seen) { const k = j + this.w; if (k < this.w * this.h && !seen.has(k) && this.mat[k] && !this.edge[k]) this.tone[k] += lip; }
    this.done = null;
  }
  pit(cx, cy, rx, ry, c = this.out, rot = 0, lit = 0) {
    const R = Math.max(rx, ry) + 1, k = Math.cos(rot), s = Math.sin(rot);
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const u = (x - cx) * k + (y - cy) * s, v = -(x - cx) * s + (y - cy) * k;
      if ((u / rx) ** 2 + (v / ry) ** 2 <= 1) this.put(x, y, c, lit);
    }
  }
  /** A burning eye: a hot core in a coloured ring, and a soft stain of light on what is already round it. */
  ember(x, y, r, hot = hex('#fffbe8')) {
    this.stains.push([Math.round(x + this.ox + this.dx), Math.round(y + this.oy + this.dy), Math.ceil(r * 3 + 3), this.id]);
    this.pit(x, y, r + 0.4, r + 0.4, this.glow, 0, 1); if (r >= 1) this.pit(x, y, Math.max(0.5, r - 0.8), Math.max(0.5, r - 0.8), hot, 0, 1);
  }
  /** Remembers a moonlit edge for just inside the outline, along the whole figure. */
  rim(c, k = 0.5) { this.moon = [c, k]; this.done = null; }

  get p() { return this.done ??= this.finish(); }

  finish() {
    const { w, h, mat, part, tone, edge, ink_: ink, lit } = this, out = new Pixmap(w, h), full = (i) => !!mat[i] || !!ink[i];
    const t = new Int8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, r = mat[i]; if (!r || edge[i]) continue;
      const over = (dx, dy) => { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) return false; const j = Y * w + X; return !!mat[j] && part[j] > part[i]; };
      let v = tone[i];
      // What lies on top shades this; the light also dies in the corner under it.
      if (over(0, -1)) v -= 1.5; else if (over(0, -2)) v -= 0.8; else if (over(-1, 0)) v -= 0.8; else if (over(1, 0)) v -= 0.5;
      // The lower lip of a hole catches the moon.
      if (y && ink[i - w] === this.out && !lit[i - w]) v += 0.9;
      t[i] = Math.max(0, Math.min(r.length - 1, Math.round(v)));
    }
    // Lone pixels say nothing: each takes the step of its neighbours.
    for (let pass = 0; pass < 2; pass++) {
      const was = t.slice();
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const i = y * w + x; if (!mat[i] || edge[i]) continue;
        const near = [];
        for (const j of [i - 1, i + 1, i - w, i + w]) if (mat[j] === mat[i] && !edge[j] && part[j] === part[i]) near.push(was[j]);
        if (near.length < 3 || near.includes(was[i])) continue;
        near.sort((a, b) => a - b); t[i] = near[near.length >> 1];
      }
    }
    const left = new Map(), top = new Map();
    for (let i = 0; i < w * h; i++) if (mat[i]?.kind === 'iron' && !edge[i]) { left.set(part[i], Math.min(left.get(part[i]) ?? w, i % w)); if (!top.has(part[i])) top.set(part[i], Math.floor(i / w)); }
    const outer = (x, y) => (x > 0 && !full(y * w + x - 1)) || (x < w - 1 && !full(y * w + x + 1)) || (y > 0 && !full((y - 1) * w + x)) || (y < h - 1 && !full((y + 1) * w + x));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, r = mat[i];
      if (!r) { if (ink[i]) out.put(x, y, ink[i]); continue; }
      if (edge[i]) {
        const d = this.nx[i] * KEY[0] + this.ny[i] * KEY[1];
        out.put(x, y, outer(x, y) ? mix(r[0], this.out, 0.6) : d > 0.35 ? mix(r[0], r[1], 0.45) : mix(r[0], this.out, 0.3)); continue;
      }
      let c = r[t[i]];
      if (r.kind === 'iron' && t[i] && t[i] < 5 && grain((x - left.get(part[i])) * 0.27 + 80, (y - top.get(part[i])) * 0.29 + 11) > 0.66) c = mix(c, RUST[t[i]], 0.8);
      const nz = Math.sqrt(Math.max(0, 1 - this.nx[i] ** 2 - this.ny[i] ** 2)), low = this.nx[i] * LOW[0] + this.ny[i] * LOW[1] + nz * LOW[2];
      if (this.under && low > 0.62) c = mix(c, this.glow, (low > 0.82 ? 0.46 : 0.24) * this.under);
      out.put(x, y, c);
    }
    for (const [cx, cy, R, id] of this.stains) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const X = cx + i, Y = cy + j, d = Math.hypot(i, j) / R; if (X < 0 || Y < 0 || X >= w || Y >= h || d >= 1) continue;
      const k = Y * w + X; if (!full(k) || lit[k] || part[k] > id) continue;
      out.put(X, Y, mix(out.get(X, Y), this.glow, (Math.ceil((1 - d) * 3) / 3) * 0.5));
    }
    if (this.moon) {
      const [c, k] = this.moon, src = new Pixmap(w, h); src.data.set(out.data);
      const open = (x, y) => !(src.get(x, y) & 255);
      for (let y = 2; y < h - 1; y++) for (let x = 2; x < w - 1; x++) {
        const i = y * w + x; if (open(x, y) || lit[i] || !mat[i] || edge[i]) continue;
        if (open(x - 1, y) || open(x, y - 1) || open(x + 1, y) || open(x, y + 1)) continue;
        if (open(x, y - 2) || open(x - 2, y) || open(x - 1, y - 1)) out.put(x, y, mix(src.get(x, y), c, k));
      }
    }
    return out;
  }
}
