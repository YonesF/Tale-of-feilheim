// The Drowned Bride's bane (T-165): the first dance. Written frame by frame on PixelFX core: her double, a bride of black
// water with pale arms and a skull behind the veil; the groom the water gave her, bloated in a rotted suit stitched with
// lilies; the trail of their footprints; the hot rim where they pass through each other; what flies off them on the turn;
// and the drips that count them in. src/game/combat/banes/bride.ts places them.
import { rand, clamp, smooth, hex, mix, scale, TAU, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, round, sqrt, hypot, exp } = Math;
const H = hex;

// ── Colour: black water and teal light, pearl for what is hottest; the groom pale and grey under a navy suit ─────────
const INK = H('#05090f');
const WATER = ['#03070c', '#07121a', '#0c2129', '#14383f', '#22595b', '#3f8c84'].map(H);
const TEAL = H('#58f0d8');
const SEA = H('#2c6263');
const DEEP = H('#1a3f45');
const PEARL = H('#dcefdc');
const FOAM = H('#f1fff8');
const PALE = ['#131426', '#26304a', '#465a70', '#748f97', '#a9c4bd', '#dcefdc'].map(H);
const SKIN = ['#141a28', '#24324a', '#3d5664', '#61817f', '#8fac9f', '#c4dbc8'].map(H);
const BLOAT = ['#1c2036', '#33405a', '#566e78', '#7f9b96', '#aac2b2', '#d9e8d2'].map(H);
// Lifted at the top so his navy reads against the dark stone of the ring.
const SUIT = ['#05060c', '#0e1324', '#1a2140', '#283356', '#3a4a72', '#56679a'].map(H);
const LAPEL = H('#46557a');
const BILE = ['#20260e', '#4a5519', '#7f8c2a', '#b8c45a', '#e2ea9a'].map(H);
const WAX = ['#3a3428', '#8a7f62', '#d6ccaa', '#f4efdc'].map(H);

// ── A small sculptor: parts in body space, turned to face `yaw`, depth-tested, with an ink line round each ──────────
const LIGHT = (() => { const v = [-0.52, -0.68, 0.52], l = hypot(...v); return v.map((c) => c / l); })();

class Fig {
  constructor(x0, y0, w, h) {
    Object.assign(this, { x0, y0, w, h });
    this.c = new Uint32Array(w * h);
    this.z = new Float32Array(w * h).fill(-1e9);
    this.f = new Uint8Array(w * h);
  }
  at(x, y) { x = floor(x) - this.x0; y = floor(y) - this.y0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x; }
  put(x, y, c, z = 0, f = 1) { const i = this.at(x, y); if (i < 0 || z < this.z[i]) return; this.c[i] = c; this.z[i] = z; this.f[i] = f; }
  get(x, y) { const i = this.at(x, y); return i < 0 ? 0 : this.c[i]; }
  flag(x, y) { const i = this.at(x, y); return i < 0 ? 0 : this.f[i]; }
  tone(ramp, nx, ny, nz, bias = 0) {
    const v = 0.34 + 0.62 * (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) + bias;
    return ramp[clamp(floor(v * ramp.length), 0, ramp.length - 1)];
  }
  /** A rounded lump: an ellipse shaded as a dome. */
  ell(cx, cy, rx, ry, ramp, z, o = {}) {
    const { line = true, bias = 0, tex = 0, keep, rot = 0 } = o, R = max(rx, ry) + 2, c = cos(rot), s = sin(rot);
    for (let y = floor(cy - R); y <= cy + R; y++)
      for (let x = floor(cx - R); x <= cx + R; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry, d = u * u + v * v;
        if (keep && !keep(x, y)) continue;
        if (d <= 1) {
          const nz = sqrt(1 - d), nx = u * c - v * s, ny = u * s + v * c;
          this.put(x, y, this.tone(ramp, nx * 0.95, ny * 0.95, nz, bias + (tex ? (rand(x + 99, y + 99, 7) - 0.5) * tex : 0)), z + nz * min(rx, ry) * 0.5);
        } else if (line && (u * rx / (rx + 1)) ** 2 + (v * ry / (ry + 1)) ** 2 <= 1) this.put(x, y, INK, z - 0.6, 2);
      }
  }
  /** A limb through [x, y, r] points, its ink laid first so the joints stay whole. */
  tube(pts, ramp, z, o = {}) {
    const { line = true, bias = 0 } = o, best = new Map();
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0, r0] = pts[i], [x1, y1, r1] = pts[i + 1], n = max(1, Math.ceil(hypot(x1 - x0, y1 - y0) * 2));
      for (let j = 0; j <= n; j++) {
        const t = j / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = max(0.45, r0 + (r1 - r0) * t), E = r + 1.2;
        for (let Y = floor(y - E); Y <= y + E; Y++)
          for (let X = floor(x - E); X <= x + E; X++) {
            const dx = X + 0.5 - x, dy = Y + 0.5 - y, d = hypot(dx, dy), u = d / r, k = Y * 4096 + X, e = best.get(k);
            if (d <= E && (!e || u < e[0])) best.set(k, [u, X, Y, dx / r, dy / r, d <= r + 0.2]);
          }
      }
    }
    if (line) for (const e of best.values()) if (!e[5]) this.put(e[1], e[2], INK, z - 0.6, 2);
    for (const e of best.values()) if (e[5]) { const nx = clamp(e[3] * 0.9, -0.95, 0.95), ny = clamp(e[4] * 0.9, -0.95, 0.95); this.put(e[1], e[2], this.tone(ramp, nx, ny, sqrt(max(0, 1 - nx * nx - ny * ny)), bias), z); }
  }
  /** A body by rows: span(y) gives [left, right] or nothing; shaded as a column round across. */
  rows(y0, y1, span, ramp, z, o = {}) {
    const { line = true, bias = 0, colour } = o, cells = [];
    for (let y = floor(y0); y <= y1; y++) {
      const sp = span(y + 0.5);
      if (!sp) continue;
      const [l, r] = sp, mid = (l + r) / 2, hw = max(0.5, (r - l) / 2);
      for (let x = Math.round(l); x < Math.round(r); x++) {
        const nx = clamp((x + 0.5 - mid) / hw, -0.97, 0.97);
        cells.push([x, y, nx]);
      }
    }
    const has = new Set(cells.map(([x, y]) => y * 4096 + x));
    if (line) for (const [x, y] of cells) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has.has((y + b) * 4096 + x + a)) this.put(x + a, y + b, INK, z - 0.6, 2);
    for (const [x, y, nx] of cells) this.put(x, y, colour ? colour(x, y, nx) : this.tone(ramp, nx, -0.15, sqrt(1 - nx * nx), bias), z + sqrt(1 - nx * nx) * 2);
  }
  line(x0, y0, x1, y1, c, z, f = 1) {
    const n = max(1, Math.ceil(max(abs(x1 - x0), abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.put(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c, z, f);
  }
  /** Sea light just inside the line on the side away from the moon (and along the back), so a dark body reads on dark stone. */
  rimAway(c, k = 0.5) {
    const old = this.c.slice(), W = this.w, H2 = this.h;
    const empty = (x, y) => x < 0 || y < 0 || x >= W || y >= H2 || !old[y * W + x];
    for (let y = 0; y < H2; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (!old[i] || this.f[i] !== 1) continue;
        const ink = (a, b) => !empty(x + a, y + b) && (old[(y + b) * W + x + a] | 0) === INK; // the buffer is unsigned, colours are not
        const out = (a, b) => ink(a, b) && (empty(x + 2 * a, y + 2 * b) || (ink(2 * a, 2 * b) && empty(x + 3 * a, y + 3 * b)));
        if (out(1, 0) || out(1, 1) || out(0, 1) && out(1, 0)) this.c[i] = mix(old[i], c, k);
      }
  }
  /** Moonlight just inside the line on the lit side, kept off what glows of itself. */
  rim(c, k = 0.5) {
    const old = this.c.slice(), W = this.w, H2 = this.h;
    const empty = (x, y) => x < 0 || y < 0 || x >= W || y >= H2 || !old[y * W + x];
    for (let y = 0; y < H2; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (!old[i] || this.f[i] !== 1) continue;
        const ink = (a, b) => !empty(x + a, y + b) && (old[(y + b) * W + x + a] | 0) === INK; // the buffer is unsigned, colours are not
        if ((ink(-1, 0) && empty(x - 2, y)) || (ink(0, -1) && empty(x, y - 2)) || (ink(-1, -1) && empty(x - 2, y - 2))) this.c[i] = mix(old[i], c, k);
      }
  }
  draw(p, a = 1, maxY = 99) {
    for (let j = 0; j < this.h && this.y0 + j <= maxY; j++)
      for (let i = 0; i < this.w; i++) {
        const c = this.c[j * this.w + i];
        if (c) a >= 1 ? p.px(this.x0 + i, this.y0 + j, c) : p.dot(this.x0 + i, this.y0 + j, c, a);
      }
  }
}

/** Keeps whatever an animation paints inside its own canvas. */
function keepIn(p, [w, h], [ox, oy]) {
  if (p.kept) return p;
  const x0 = Math.round(p.tx) - ox, y0 = Math.round(p.ty) - oy, x1 = x0 + w, y1 = y0 + h, inside = (sx, sy) => sx >= x0 && sy >= y0 && sx < x1 && sy < y1;
  const put = p.put, add = p.add, bl = p.blendPx;
  p.put = function (sx, sy, c, a) { if (inside(sx, sy)) put.call(this, sx, sy, c, a); };
  p.add = function (sx, sy, c, k) { if (inside(sx, sy)) add.call(this, sx, sy, c, k); };
  p.blendPx = function (sx, sy, c, a) { if (inside(sx, sy)) bl.call(this, sx, sy, c, a); };
  p.kept = true;
  return p;
}
/** An animation drawn frame by frame: fn(p, f) for its frame f. */
const frames = (id, size, origin, fps, n, fn, o = {}) => ({
  id, size, origin, fps, frames: n, light: o.light ?? 0.55, seed: o.seed ?? 1, loop: o.loop ?? false,
  draw(p, t) { fn(keepIn(p, size, origin), min(n - 1, Math.round(t * fps))); },
});

// A body point (r: to its right, f: forward, y: up is negative) turned to face yaw: [screen x, depth].
const turnTo = (yaw) => {
  const Fx = sin(yaw), Fz = cos(yaw), Rx = -cos(yaw), Rz = sin(yaw);
  return (r, f) => [r * Rx + f * Fx, r * Rz + f * Fz];
};

// ── Black water on the sand: a puddle with a lit far rim, glints, and rings going out ─────────────────────────────
function puddle(p, cx, rx, ry, k, phase, opt = {}) {
  const { rings = 1, glint = 1 } = opt;
  p.ellipse(cx, 0.5, rx + 1, ry + 0.8, INK, k);
  p.ellipse(cx, 0.5, rx, ry, (d, an) => (sin(an) < -0.2 && d > 0.6 ? (d > 0.85 ? TEAL : SEA) : d < 0.45 ? WATER[1] : WATER[2]), k);
  for (let i = 0; i < 4 * glint; i++) { const u = rand(i, 41) * 2 - 1; p.dot(cx + u * rx * 0.7, 0.5 + (rand(i, 42) - 0.6) * ry, i % 2 ? PEARL : TEAL, k * 0.9); }
  for (let i = 0; i < rings; i++) {
    const q = (phase + i / rings) % 1, R = rx * (0.7 + q * 0.8);
    for (let a = PI; a < TAU; a += 0.09) p.dot(cx + cos(a) * R, 0.5 + sin(a) * ry * (0.7 + q * 0.6), q < 0.5 ? TEAL : SEA, k * (1 - q));
  }
  p.glow(cx, -1, rx + 6, TEAL, 0.22 * k);
}

// ── Her double: a bride of black water ───────────────────────────────────────────────────────────────────────────
// o: yaw (0 faces us, PI/2 faces right), lean (her bow, rad), sway (how far the hem lags, px), veil (how far it streams,
// px), sink (px into the sand), phase (0..1, for the water inside her), flash (the skull lit white), arms ('hold'|'dip')
function double(p, o) {
  const { yaw, lean = 0, sway = 0, veil = 0, sink = 0, phase = 0, flash = 0, arch = 0 } = o;
  const T = turnTo(yaw), fig = new Fig(-20, -57, 54, 60);
  const front = cos(yaw), side = sin(yaw);
  // Above the waist she bows forward (lean) or arches back (arch < 0 tips her the other way).
  const bend = lean - arch;
  // Dipped, her spine curls back over his arm along an arc (radius DIP_R / arch) so far that her head hangs below her
  // shoulders: each point keeps its place across the body, turned with the spine.
  const R = o.dip ? 10 / max(0.5, arch) : 0;
  const up = (r, f, y) => {
    if (y < -24 && o.dip) { const h = -24 - y, ph = h / R; const fs = -R * (1 - cos(ph)); y = -24 - R * sin(ph) - f * sin(ph); f = fs + f * cos(ph); }
    else if (y < -24) { const h = -24 - y; f += h * sin(bend); y = -24 - h * cos(bend); }
    const [x, z] = T(r, f);
    return [x, y + sink, z];
  };
  // The skirt: round, lagging at the hem, breaking up into water at the bottom.
  fig.rows(-25 + sink, 0, (y) => {
    const v = clamp((y - sink + 25) / 25, 0, 1), rad = 3.5 + 7.4 * v ** 1.35, c = sway * v * v + sin(v * 9 + phase * TAU) * 0.6 * v;
    if (y > 0) return null;
    return [c - rad, c + rad];
  }, WATER, 0, { colour: (x, y, nx) => {
    const v = clamp((y - sink + 25) / 25, 0, 1);
    const caustic = sin(x * 0.9 + y * 0.42 + phase * TAU) * sin(y * 0.55 - x * 0.35 - phase * TAU * 2);
    if (caustic > 0.82 && v > 0.15) return abs(nx) < 0.75 ? SEA : WATER[4];
    if (nx < -0.62) return v < 0.6 ? WATER[4] : WATER[3];
    if (nx > 0.7) return WATER[0];
    return nx < -0.15 ? WATER[3] : nx < 0.35 ? WATER[2] : WATER[1];
  } });
  // Pale hands feel out from under her hem, as they do from under the Bride's own.
  if (!sink) for (let i = 0; i < 3; i++) {
    const an = i * 2.1 + 0.7, [x0, z0] = T(cos(an) * 8.5, sin(an) * 8.5);
    if (z0 < -3 || abs(x0) < 3.5) continue;
    const g = sin(phase * TAU + i * 2.4), d = x0 > 0 ? 1 : -1, bx0 = x0 * 1.12 + sway, reach = 3.6 + 1.4 * g;
    const hx = bx0 + d * reach, hy = -3.6 - g * 1.2;
    fig.tube([[bx0, -2.4, 1], [bx0 + d * reach * 0.6, -1.4, 0.9], [hx, hy, 0.8]], PALE, 4 + z0 * 0.1);
    for (let j = -1; j <= 1; j++) fig.line(hx, hy, hx + d * (1.2 + j * 0.9), hy - 2.4 + abs(j) * 0.6, j ? PALE[4] : PALE[5], 4.2 + z0 * 0.1);
  }
  // The bodice, a corset of fish bone round a lit hollow. Its rows follow her bow or her arch.
  const cb = max(0.35, cos(bend));
  const bod = (hb) => 3.3 + 1.4 * sin(clamp(1 - hb / 13, 0, 1) * PI * 0.9 + 0.2);
  const [bx] = up(0, 0, -30);
  if (o.dip) {
    // The bodice along the curled spine, as one bent column of black water.
    const P = [0, 2.5, 5, 7.5, 10, 12, 13.5].map((hb) => { const [x, y] = up(0, 0, -24 - hb); return [x, y, bod(hb) * 0.92]; });
    fig.tube(P, WATER.slice(1), 1);
  } else fig.rows(-24 - 13.5 * cb + sink, -24 + sink, (y) => {
    const hb = (-24 - (y - sink)) / cb, a = bod(hb), b = a * 0.8, hw = sqrt((a * cos(yaw)) ** 2 + (b * side) ** 2);
    const [cx] = up(0, 0, -24 - hb);
    return hb > 13.5 || hb < 0 ? null : [cx - hw, cx + hw];
  }, WATER, 1, { colour: (x, y, nx) => (nx < -0.55 ? WATER[4] : nx > 0.6 ? WATER[1] : WATER[2]) });
  if (front > -0.15) {
    // Ribs of fish bone over the hollow, the hollow lit.
    for (let i = 0; i < 4; i++) {
      const y = -34.5 + i * 2.6;
      for (const s of [-1, 1]) {
        const [xa, ya, za] = up(s * 0.5, 3.6, y), [xb, yb] = up(s * (3.2 - i * 0.3), 2.4, y + 1.4);
        if (za > -1) fig.line(xa, ya, xb, yb, i % 2 ? PALE[3] : PALE[4], 5);
      }
    }
    const [hx, hy] = up(0, 3.6, -31);
    fig.line(hx, hy - 3, hx, hy + 3, FOAM, 5.5, 3);
    fig.put(hx - side, hy, TEAL, 5.6, 3);
  }
  // The pale arms with a joint too many: one raised to a hand that is not there, one on a shoulder that is not there.
  const arm = (s) => {
    const raise = o.dip ? 0 : 1, pts = s > 0
      ? [[5, 0, -36], [8.5, 2.5, -33.5], [11, 4, -38 - 2 * raise], [9.5, 5.5, -43 * raise - 30 * (1 - raise)], [8.5, 6.5, -45 * raise - 28 * (1 - raise)]]
      : [[-5, 0, -36], [-8, 2, -30.5], [-7, 4.5, -27.5], [-3.5, 6.5, -30], [-1.5, 7.5, -32.5]];
    const P = pts.map(([r, f, y]) => up(r, f, y));
    const z = P.reduce((m, q) => m + q[2], 0) / P.length;
    fig.tube(P.map(([x, y], i) => [x, y, i < 2 ? 1.25 : i < 4 ? 1 : 0.7]), PALE, z + 0.5);
    const [hx, hy] = P[P.length - 1];
    for (let i = -1; i <= 1; i++) fig.line(hx, hy, hx + i * 0.9 + side * 1.2, hy - 2.4 + abs(i) * 0.4, PALE[4], z + 0.6);
  };
  // The head: a skull under the wet veil, with a wreath of candles that burn under water.
  const [nx0, ny0, nz0] = up(0, 0.2, -37), [hx, hy, hz] = up(0, 0.7, -45.5);
  fig.tube([[nx0, ny0, 1.1], [hx, hy + 3, 1.2]], PALE, nz0);
  const order = [[-1, arm], [1, arm]].map(([s, fn]) => [up(s * 5, 2, -36)[2], () => fn(s)]);
  order.sort((a, b) => a[0] - b[0]);
  if (order[0][0] < 0) order[0][1]();
  fig.ell(hx, hy, 3.3 * (0.8 + 0.2 * abs(front)) + 0.4 * abs(side), 4.2, PALE, hz + 2, { bias: 0.02 });
  if (front > -0.2) {
    const fx = hx + side * 1.9, k = clamp(front * 1.4, 0.35, 1), eye = flash ? FOAM : INK;
    for (const s of [-1, 1]) { const ex = fx + s * 1.5 * k; fig.put(ex, hy - 0.8, eye, hz + 6, 3); fig.put(ex, hy - 0.1, eye, hz + 6, 3); if (!flash) fig.put(ex, hy - 0.8, TEAL, hz + 6.1, 3); }
    fig.put(fx, hy + 1.2, INK, hz + 6);
    for (let i = -1; i <= 1; i++) fig.put(fx + i * k, hy + 2.6, i ? PALE[5] : INK, hz + 6);
    fig.put(fx, hy + 3.4, INK, hz + 6);
  }
  for (let i = 0; i < 5; i++) {
    const an = (i / 5) * TAU + 0.3, [cx, cy, cz] = up(cos(an) * 2.8, 0.7 + sin(an) * 2.4, -49.2), h = 2 + (i % 2);
    if (cz < hz - 1.5) continue;
    fig.line(cx, cy, cx, cy - h, WAX[i % 2 ? 1 : 2], cz + 3);
    fig.put(cx, cy - h - 1, TEAL, cz + 3.2, 3);
  }
  if (order[1][0] >= 0 || order[0][0] >= 0) for (const [z, fn] of order) if (z >= 0) fn();
  fig.rim(TEAL, 0.55);
  fig.draw(p, 1, sink ? 0 : 9);

  // The veil: long and wet, translucent, its lace edge bright. Behind her it shows round her; turned away, over her.
  // Gauze in folds: thin where it hangs slack, a pale line on each crest, the dark of her showing in each trough, and
  // a hem of lace with a row of eyelets over it.
  const back = cos(yaw) < 0, len = 34;
  for (let i = 0; i <= len; i++) {
    const v = i / len, y = floor(hy - 4 + i), hw = 2.6 + 6.4 * v ** 0.8, lag = veil * v * v + sin(v * 6 + phase * TAU) * v * 1.2;
    // Dipped, it falls from her head straight to the sand behind her instead of lying along her back.
    const [cx] = arch > 0.5 ? [hx + 1 + v * 2] : up(0, -2.4 - v * 3, -49 + i), c0 = cx + lag;
    if (y > 0) continue;
    for (let x = floor(c0 - hw); x <= c0 + hw; x++) {
      const u = (x + 0.5 - c0) / hw;
      if (abs(u) > 1 || (!back && fig.get(x, y))) continue;
      const edge = abs(u) > 1 - 1.3 / hw, fold = sin(u * 6.4 + v * 2.6 + sin(v * 5 + phase * TAU) * 0.9);
      if (i === len) { if ((x & 3) !== 3) p.blend(x, y, (x & 1) ? FOAM : PEARL, 0.85); }
      else if (i === len - 1) p.blend(x, y, PEARL, 0.7);
      else if (i === len - 3 && (x & 1)) p.blend(x, y, PEARL, 0.55);
      else if (edge) p.blend(x, y, u < 0 ? FOAM : PEARL, 0.66 - v * 0.12);
      else if (fold > 0.8) p.blend(x, y, PEARL, 0.46 - v * 0.1);
      else if (fold < -0.72) p.blend(x, y, DEEP, 0.36);
      else p.blend(x, y, PALE[4], 0.19);
    }
  }
  if (front > 0.2) for (let y = hy - 4; y <= hy + 3.5; y++) for (let x = hx - 3; x <= hx + 3; x++) if (fig.get(x, y)) p.blend(x, y, PEARL, 0.22);
  // The candles' light, the hollow's, and the wet of her.
  for (let i = 0; i < 5; i++) { const an = (i / 5) * TAU + 0.3, [cx, cy, cz] = up(cos(an) * 2.8, 0.7 + sin(an) * 2.4, -49.2); if (cz >= hz - 1.5) p.glow(cx, cy - 3.5, 4, TEAL, 0.5); }
  if (front > -0.15) { const [cx, cy] = up(0, 3.6, -31); p.glow(cx, cy, 9, TEAL, 0.55); }
  if (flash) { p.glow(hx, hy, 14, FOAM, 0.9 * flash); p.glow(hx, hy, 6, WHITE, 0.8 * flash); }
  p.glow(bx, -12 + sink, 16, SEA, 0.25);
}

// ── The groom: drowned, bloated, in a rotted suit with lilies stitched to it ────────────────────────────────────────
// o: yaw, lean (bow), sway (coat-tails lag, px), fling (0..1, arms thrown out), phase (twitch, drips), sink (px), slump
function groom(p, o) {
  const { yaw, lean = 0, sway = 0, fling = 0, phase = 0, sink = 0, slump = 0, burst = 0 } = o;
  const T = turnTo(yaw), fig = new Fig(-20, -57, 40, 60), front = cos(yaw), side = sin(yaw);
  const up = (r, f, y) => {
    if (y < -18) { const h = -18 - y; f += h * sin(lean); y = -18 - h * cos(lean); }
    const [x, z] = T(r, f);
    return [x, y + sink + slump * (y < -18 ? 4 : 0), z];
  };
  const tw = (i) => sin(phase * TAU * 3 + i * 2.1) * 0.6 + (rand(floor(phase * 8), i, 5) - 0.5) * 0.8;
  // Legs in rotten trousers, bare feet swollen and pale, stepping the box.
  for (const s of [-1, 1]) {
    const step = sin(phase * TAU + (s > 0 ? 0 : PI)) * 2;
    const P = [up(s * 2.6, 0, -18), up(s * 3.2, 1 + step * 0.5, -9), up(s * 3.3, step, -2)];
    fig.tube(P.map(([x, y], i) => [x, y, [2.3, 1.9, 1.5][i]]), SUIT, (P[0][2] + P[2][2]) / 2);
    const [fx, fy, fz] = up(s * 3.4, 1.6 + step, -1.2);
    fig.ell(fx, fy, 2.4, 1.4, BLOAT, fz + 0.5);
  }
  // The coat-tails behind him, lagging.
  for (const s of [-1, 1]) {
    const [ax, ay, az] = up(s * 3, -4, -21), lag = sway;
    fig.tube([[ax, ay, 2.2], [ax + lag * 0.5 + s * 0.6, ay + 5, 2], [ax + lag + s, ay + 10 + abs(lag) * 0.2, 1.2]], SUIT, az - 1);
  }
  // The coat over his back and sides, open at the front where the belly has burst it.
  const cl = max(0.35, cos(lean)), drop = sink + slump * 4;
  fig.rows(-18 - 19 * cl + drop, -18 + drop, (y) => {
    const hb = (-18 - (y - drop)) / cl, v = 1 - hb / 19, a = 7.6 + sin(v * PI) * 1.4, b = 6.4 + sin(v * PI) * 1.6;
    if (hb < 0 || hb > 19) return null;
    const [cx] = up(0, 0, -18 - hb);
    const hw = sqrt((a * front) ** 2 + (b * side) ** 2);
    return [cx - hw, cx + hw];
  }, SUIT, 0, { colour: (x, y, nx) => (nx < -0.6 ? SUIT[4] : nx > 0.6 ? SUIT[1] : nx < -0.1 ? SUIT[3] : SUIT[2]) });
  // The belly: drowned skin stretched tight, marbled, blistered.
  const [bx, by, bz] = up(0, 3.4 - burst * 1, -25);
  fig.ell(bx, by, 6.2 + 0.8 * abs(side), 6.8, BLOAT, bz + 4, { tex: 0.25 });
  if (front > -0.4 || abs(side) > 0.5) {
    for (let i = 0; i < 5; i++) {
      const x = bx + (rand(i, 3) - 0.5) * 9, y = by + (rand(i, 4) - 0.5) * 9;
      if (fig.flag(x, y) !== 1 || fig.get(x, y) === INK || hypot(x - bx, y - by) > 5.5) continue;
      fig.line(x, y, x + (rand(i, 5) - 0.5) * 4, y + rand(i, 6) * 3, BLOAT[1], bz + 9);
    }
    fig.put(bx + side * 2, by + 1, SKIN[0], bz + 9);
    // A wet seam split down the belly, black inside, bile at its lips.
    for (let j = -3; j <= 3; j++) {
      const x = bx + side * 1.5 + (j & 1 ? 0.5 : -0.3), y = by + j;
      if (fig.flag(x, y) !== 1) continue;
      fig.put(x, y, abs(j) < 3 ? INK : SKIN[0], bz + 9.6);
      if (abs(j) < 2) fig.put(x + 1, y, BILE[2], bz + 9.6);
    }
    for (const [u, v] of [[-2.6, -2.2], [2.4, 1.8], [-0.6, 3.4]]) { const x = bx + u + side * 1.5, y = by + v; if (fig.get(x, y) && fig.get(x, y) !== INK) { fig.put(x, y, BLOAT[5], bz + 9.5); fig.put(x + 1, y, BLOAT[2], bz + 9.5); } }
  }
  // Lapels with lilies stitched through them, and through him.
  // Three blooms, 3 x 3 on a patch of lapel, stitched on with black thread; a bile-yellow throat.
  for (const [r, y] of [[-4.4, -32.5], [4.6, -30], [-5.6, -24.5]]) {
    const [lx, ly, lz] = up(r, 5.4, y);
    if (lz < bz - 2) continue;
    for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (abs(u) + abs(v) < 4) fig.put(lx + u, ly + v, LAPEL, lz + 7.9);
    for (const [u, v, c] of [[-1, -1, PEARL], [1, -1, PEARL], [0, -1, FOAM], [-1, 0, FOAM], [0, 0, BILE[3]], [1, 0, PEARL], [0, 1, PALE[4]], [-1, 1, PALE[3]], [1, 1, PALE[3]]]) fig.put(lx + u, ly + v, c, lz + 8);
    fig.put(lx - 2, ly + 2, INK, lz + 8.1); fig.put(lx + 2, ly - 2, INK, lz + 8.1); fig.put(lx + 2, ly + 1, INK, lz + 8.1);
  }
  // The arms: limp, thrown out by the turn, twitching.
  const arm = (s) => {
    const fl = fling * (s > 0 ? 1 : 0.85);
    const P = [up(s * 7.2, 0.5, -35), up(s * (10.5 + fl * 3), 1.5, -29.5 - fl * 4 + tw(s) * 0.5), up(s * (12.5 + fl * 6), 2.4, -23 - fl * 8 + tw(s + 3))];
    const z = P[1][2];
    fig.tube(P.map(([x, y], i) => [x, y, [2.4, 2, 1.7][i]]), SUIT, z);
    const [hx, hy, hz] = up(s * (13.2 + fl * 7), 3, -20.2 - fl * 9 + tw(s + 5));
    fig.ell(hx, hy, 2, 2.2, BLOAT, hz + 0.6);
    for (let i = 0; i < 3; i++) fig.line(hx + (i - 1) * 0.9, hy + 1.6, hx + (i - 1) * 1.1 + tw(i + s) * 0.4, hy + 3.4 + (i % 2), BLOAT[3], hz + 0.7);
  };
  for (const s of [-1, 1]) if (up(s * 7, 0, -35)[2] < 0) arm(s);
  // The broken neck, and the head lolling on it: swollen, milk-eyed, the mouth hanging open and running.
  const roll = 0.95 + tw(9) * 0.1 + slump * 0.4, [n0x, n0y, n0z] = up(0, 0.5, -36.5), [hx, hy, hz] = up(-4.6, 1.6, -38.5 - (1 - slump) * 1.2);
  fig.tube([[n0x, n0y, 2.2], [(n0x + hx) / 2, n0y - 2.5, 2], [hx + 1, hy, 1.8]], BLOAT, n0z + 1);
  fig.ell(hx, hy, 4.4, 4, BLOAT, hz + 3, { rot: roll, tex: 0.2 });
  for (let i = 0; i < 4; i++) { const a = roll - PI / 2 + (i - 1.5) * 0.45; fig.line(hx + cos(a) * 3.6, hy + sin(a) * 3.4, hx + cos(a) * 1.4 + 1, hy + sin(a) * 1.8 + 1.5, SUIT[1], hz + 6); }
  if (front > -0.3) {
    const fx = hx + side * 2.2, c = cos(roll), s2 = sin(roll), at = (u, v) => [fx + u * c - v * s2, hy + u * s2 + v * c];
    const [e1x, e1y] = at(-1.5, -0.6), [e2x, e2y] = at(1.7, -0.6), [mx, my] = at(0.2, 2);
    fig.put(e1x, e1y, FOAM, hz + 7, 3); fig.put(e1x + 1, e1y, PEARL, hz + 7, 3); fig.put(e1x, e1y + 1, PALE[3], hz + 7, 3);
    fig.put(e2x, e2y, PALE[4], hz + 7, 3);
    fig.put(mx, my, INK, hz + 7); fig.put(mx + 1, my, INK, hz + 7); fig.put(mx, my + 1, INK, hz + 7); fig.put(mx + 1, my + 1, SKIN[1], hz + 7);
    for (let i = 0; i < 4; i++) fig.put(mx + 1 + i * 0.2, my + 2 + i, i < 2 ? BILE[3] : BILE[2], hz + 7.2, 3);
  }
  for (const s of [-1, 1]) if (up(s * 7, 0, -35)[2] >= 0) arm(s);
  fig.rim(PEARL, 0.4);
  fig.rimAway(TEAL, 0.5);
  fig.draw(p, 1, sink ? 0 : 9);
  // On the swing, bile leaks from his mouth and the seam of his belly in strings.
  if (fling > 0.6 && front > -0.3) {
    const n = round((fling - 0.6) * 12) + 2;
    for (let i = 0; i < n; i++) p.px(bx + side * 1.5 + 1, by + 4 + i, i < n - 1 ? BILE[2] : BILE[3]);
  }
  // Bile and water running off him.
  for (let i = 0; i < 4; i++) {
    const q = (phase * 2 + rand(i, 61)) % 1, [x0, y0] = up((rand(i, 62) - 0.5) * 14, 3, -30 + rand(i, 63) * 10);
    p.dot(x0, min(-1, y0 + q * 14), i % 2 ? BILE[3] : TEAL, 1 - q);
  }
  p.glow(hx, hy + 2, 7, BILE[3], 0.15);
}

// ── The two, frame by frame ───────────────────────────────────────────────────────────────────────────────────────
// Frames 0-2: risen out of the sand and bowing; 3-10: one whole turn of the waltz, a frame each eighth; 11-13: the dip,
// the pour, the puddle. In the turn, her double faces us on the first pass and the groom on the second.
const TURN_FRAMES = 8;
const SPIN = { double: 1.5 * PI, groom: 0.5 * PI };

function rise(p, f, who) {
  const sink = [30, 16, 0][f], k = [0.55, 0.85, 1][f];
  if (who === 'double') double(p, { yaw: 1.5 * PI, lean: f === 2 ? 0.42 : 0.15, sink, phase: f * 0.3 });
  else groom(p, { yaw: 0.5 * PI, lean: f === 2 ? 0.38 : 0.1, sink, phase: f * 0.3, fling: 0.15 });
  // The sand opens into black water round them as they come up through it.
  puddle(p, 0, 10 + f * 1.5, 2.6, k, f * 0.33, { rings: 2 });
  if (f < 2) for (let i = 0; i < 10; i++) { const a = PI + (i / 9) * PI, r = 7 + rand(i, f, 3) * 5, h = 3 + rand(i, f, 4) * (f ? 7 : 4); p.line(cos(a) * r * 0.9, -0.5, cos(a) * r * 1.1, -h, i % 3 ? SEA : PEARL, 0.9); }
}

function turning(p, f, who) {
  const th = (f / TURN_FRAMES) * TAU, yaw = th + SPIN[who], vel = sin(th);
  if (who === 'double') double(p, { yaw, sway: vel * 3.2, veil: vel * 5, phase: f / TURN_FRAMES, flash: 0 });
  else groom(p, { yaw, sway: -vel * 3, fling: 0.35 + 0.65 * abs(vel), phase: f / TURN_FRAMES });
  puddle(p, 0, 9, 2, 0.75, f / TURN_FRAMES, { rings: 1, glint: 0.5 });
}

function pour(p, f, who) {
  const k = [1, 0.75, 0.45][f];
  if (who === 'double') {
    if (f === 0) double(p, { yaw: 1.5 * PI, arch: 0.95, sway: 2, veil: 6, phase: 0.2, dip: true });
    if (f === 1) double(p, { yaw: 1.5 * PI, arch: 1.25, sway: 4, veil: 9, sink: 16, phase: 0.45, dip: true });
    // Gone into the sand: a black pool, her fingers feeling up out of it, and air coming up.
    puddle(p, 2, 13 + f * 2, 2.8, k, 0.2 + f * 0.3, { rings: 2 });
    if (f === 2) {
      for (const [x, h] of [[-6, 4], [-3, 6], [1, 3], [8, 5]]) { p.line(x, 0, x + (x > 0 ? 1 : -1) * 0.5, -h, PALE[4], 1); p.px(x + (x > 0 ? 1 : -1) * 0.5, -h, PALE[5]); p.px(x, 0, PALE[2]); }
      for (let i = 0; i < 6; i++) { const y = -4 - rand(i, 7) * 14, x = (rand(i, 8) - 0.5) * 18; p.ring(x, y, 1.6, 0.7, TEAL, 0.8); p.px(x - 0.5, y - 0.8, FOAM); }
    }
  } else {
    if (f === 0) groom(p, { yaw: 0.5 * PI, lean: 0.62, sway: -3, fling: 0.55, phase: 0.1 });
    if (f === 1) groom(p, { yaw: 0.5 * PI, lean: 0.9, sway: -2, fling: 0.2, sink: 14, slump: 1, burst: 1, phase: 0.6 });
    if (f >= 1) {
      // He bursts as he goes down: black water and bile out of him.
      for (let i = 0; i < 14; i++) { const a = -PI * (0.1 + 0.8 * rand(i, 11)), d = (f === 1 ? 8 : 14) * (0.5 + rand(i, 12)), x = cos(a) * d, y = -10 + sin(a) * d * 0.8 + (f === 2 ? 9 : 0); if (y < 0) p.dot(x, y, i % 3 ? BILE[i % 2 ? 2 : 3] : TEAL, f === 2 ? 0.6 : 1); }
    }
    if (f === 2) {
      // A lily left floating on the black.
      p.px(-2, -1, FOAM); p.px(-3, -2, PEARL); p.px(-1, -2, PEARL); p.px(-2, -2, BILE[3]); p.px(-4, -1, PALE[4]); p.px(0, -1, PALE[4]);
    }
  }
}

function couple(who) {
  return (p, f) => {
    if (f < 3) return rise(p, f, who);
    if (f < 3 + TURN_FRAMES) return turning(p, f - 3, who);
    pour(p, f - 3 - TURN_FRAMES, who);
  };
}

// ── The trail: wet footprints of a box step, a lane of black water along the sand ───────────────────────────────────
// Frames 0-1 printing on, 2-3 lit and shimmering (the warning, and ahead of them in the dance), 4-6 spent (the drowned
// feeling up through the wet: fingertips, a hand reaching open, the hand clawing shut and sinking), 7 the stain sinking away.
// A print: a 5 x 3 oval of black water, its far rim teal, its core pearl. Two prints a beat, far foot and near foot.
const STEPS = [[1, -1, 0], [5, 1, 1], [12, 1, 0], [16, -1, 1], [22, -1, 0], [26, 1, 1]];
const HANDSKIN = ['#131426', '#26304a', '#465a70', '#748f97', '#a9c4bd'].map(H);
/** A drowned hand up out of a print at (x, y): stage 0 fingertips, 1 reaching open, 2 clawing shut and going down; s mirrors it. */
function hand(p, x, y, stage, s, seed) {
  const m = new Map(), put = (u, v, c) => m.set(`${round(x + s * u)},${round(y + v)}`, c);
  const skin = (u, v) => { const r = rand(round(u) + seed * 5, round(v), 13); return r < 0.3 ? HANDSKIN[2] : r > 0.85 ? HANDSKIN[4] : HANDSKIN[3]; };
  // Fingers as [base u, path of [du, dv] steps from the knuckle]: long, a joint too many, splayed or hooked.
  const F = [
    // fingertips breaking the water, crooked
    [[-2, [[0, -1], [-1, -1]]], [0, [[0, -1], [0, -1], [1, -1]]], [2, [[0, -1], [0, -1]]]],
    // reaching open
    [[-3, [[0, -1], [-1, -1], [0, -1]]], [-1, [[0, -1], [0, -1], [0, -1], [0, -1]]], [1, [[0, -1], [0, -1], [1, -1], [0, -1]]], [3, [[1, -1], [0, -1], [1, -1]]]],
    // clawing shut: up, then hooked over and down
    [[-3, [[-1, -1], [0, -1], [1, -1], [1, 0], [0, 1]]], [-1, [[0, -1], [0, -1], [0, -1], [1, -1], [1, 1]]], [1, [[0, -1], [0, -1], [1, -1], [1, 0], [0, 1]]], [3, [[1, -1], [0, -1], [1, 0], [0, 1]]]],
  ][stage];
  const top = [0, -4, -3][stage];
  if (stage) {
    // The wrist out of the water and the palm, its knuckles pale.
    for (let v = 0; v >= top + 1; v--) for (let u = -1; u <= 1; u++) put(u, v, u === 1 ? HANDSKIN[2] : skin(u, v));
    for (let u = -3; u <= 3; u++) put(u, top, u & 1 ? HANDSKIN[4] : skin(u, top));
    for (let u = -2; u <= 2; u++) put(u, top + 1, skin(u, top + 1));
    // The thumb, out to the side.
    put(-3, top + 2, skin(-3, 1)); put(-4, top + 1, stage === 2 ? HANDSKIN[2] : skin(-4, 2)); if (stage === 1) put(-5, top, HANDSKIN[0]);
  }
  for (const [u0, path] of F) {
    let u = u0, v = stage ? top : 1;
    path.forEach(([du, dv], j) => { u += du; v += dv; put(u, v, j === path.length - 1 ? HANDSKIN[0] : j === 1 && u0 & 2 ? HANDSKIN[2] : j === 0 ? HANDSKIN[4] : skin(u, v)); });
  }
  // An ink line round it, but not in the gaps between the fingers, which stay open: pale on the sand, with a dark edge.
  for (const k of [...m.keys()]) {
    const [X, Y] = k.split(',').map(Number);
    for (const [a, b] of [[1, 0], [-1, 0], [0, -1]]) { const P = X + a, Q = Y + b, q = `${P},${Q}`; if (!m.has(q) && Q < y + 1 && !(m.has(`${P - 1},${Q}`) && m.has(`${P + 1},${Q}`))) m.set(q, 0); }
  }
  for (const [k, c] of m) { const [X, Y] = k.split(',').map(Number); if (Y > y) continue; c ? p.px(X, Y, c) : p.blend(X, Y, INK, 0.7); }
}
function laneTile(p, f) {
  const armed = f === 2 || f === 3, spent = f >= 4 && f < 7, gone = f === 7;
  // The wet the feet drag between the prints: a broken dark smear, ink under it so it reads on teal sand.
  for (let x = 0; x < 32; x++) {
    if (gone) { if ((x >> 1) & 1) p.blend(x, 0, WATER[2], 0.35); continue; }
    if (f === 0 && x > 25) continue;
    p.blend(x, 0, INK, spent ? 0.3 : 0.5);
    if (armed && (x + f) % 3 === 0) p.blend(x, 0, TEAL, 0.5);
  }
  if (f === 1) p.glowLine(1, -1, 31, -1, 5, TEAL, 0.16);
  if (armed) p.glowLine(1, -1, 31, -1, f === 2 ? 7 : 6, TEAL, f === 2 ? 0.3 : 0.2);
  STEPS.forEach(([x, y], i) => {
    if (f === 0 && i > 4) return;
    const fresh = f === 0 && i >= 3;
    if (gone) { for (let k = 0; k < 5; k++) p.blend(x + k, y, k & 1 ? WATER[1] : WATER[2], 0.45); return; }
    // The oval: ink round it, black water in it, the far rim lit, a pearl core while it is live.
    const c = spent ? WATER[1] : INK;
    for (let k = 0; k < 5; k++) p.px(x + k, y, k === 0 || k === 4 ? INK : c === INK ? WATER[1] : c);
    for (let k = 1; k < 4; k++) { p.px(x + k, y + 1, INK); p.px(x + k, y - 1, spent ? WATER[3] : f === 0 && !fresh ? SEA : TEAL); }
    p.blend(x, y - 1, INK, 0.6); p.blend(x + 4, y - 1, INK, 0.6);
    if (!spent) p.px(x + 2, y, armed ? (f === 2 ? FOAM : PEARL) : fresh ? FOAM : f === 1 ? PEARL : TEAL);
    if (armed) { p.px(x + 1, y, WATER[4]); p.glow(x + 2, y, 4, TEAL, f === 2 ? 0.42 : 0.28); }
    if (fresh) {
      // It prints with a small crown of water.
      for (const [dx, h] of [[0, 2], [2, 3], [4, 2]]) p.line(x + dx, y - 1, x + dx + (dx - 2) * 0.4, y - 1 - h, dx === 2 ? PEARL : TEAL);
      p.glow(x + 2, y - 1, 5, PEARL, 0.4);
    }
    // While it is lit, a bead of light stands on every other print, trading places between the two frames.
    if (armed && i % 2 === f % 2) { p.px(x + 2, y - 2, FOAM); p.blend(x + 2, y - 3, TEAL, 0.6); }
  });
  if (spent) {
    // The drowned feel up through the wet, each in its own black ring of water, and air comes up beside them.
    // Played 4, 5, 6, 5 and round again: up to the fingertips, reaching open, clawing shut and going down.
    const stage = f - 4;
    [[1, 1, [0, 1, 2]], [4, -1, [2, 0, 1]]].forEach(([i, s, shows]) => {
      const [x, y] = STEPS[i], st = shows[stage], cx = x + 2, R = 3.2 + st * 0.9;
      p.ellipse(cx, y + 0.3, R + 1, 1.5, INK);
      p.ellipse(cx, y + 0.3, R, 0.9, (d, an) => (sin(an) < -0.2 && d > 0.6 ? SEA : WATER[1]));
      // The ring it pushes out over the wet.
      const Q = R + 2 + ((stage + i) % 3) * 1.2;
      for (let a = PI; a < TAU; a += 0.12) p.dot(cx + cos(a) * Q, y + 0.3 + sin(a) * 1.4, TEAL, 0.5 - ((stage + i) % 3) * 0.12);
      hand(p, cx, y, st, s, i);
    });
    for (let i = 0; i < 4; i++) {
      const q = (stage / 3 + rand(i, 31)) % 1, x = 4 + rand(i, 32) * 24, y = -2 - q * 8;
      if (q < 0.75) { p.px(x, y, TEAL); p.px(x + 1, y - 1, q < 0.4 ? FOAM : SEA); } else p.px(x, y, SEA);
    }
  }
}

// ── Where they pass through each other: one column of black water, a white-hot seam; on the first, her skull ────────
// f0 the two closing, f1 the hero frame, f2 the seam held dark with a hot rim, f3 the rim parting, f4 it breaks and falls.
function passFlash(p, f) {
  const lens = (y, w) => { const v = clamp(-y / 50, 0, 1); return w * (0.5 + 0.5 * sin(min(1, v * 1.12) * PI * 0.92 + 0.14)); };
  const TOP = -51;
  if (f === 0) {
    // Closing: wet tendrils reach from each of them to the seam where they will meet, thick at the root, thin and lit at
    // the tip, curling; the sand there lights.
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const y0 = -10 - i * 13 - rand(i, s + 3, 71) * 3, x0 = s * (15 - i * 1.5), x1 = s * 1.5, y1 = y0 - 3 + i * 2, bow = (i % 2 ? 5 : -4) * s;
        const n = 18;
        for (let j = 0; j <= n; j++) {
          const u = j / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u + Math.sin(u * PI) * bow * 0.6, r = 1.4 * (1 - u) + 0.3;
          const c = u > 0.8 ? FOAM : u > 0.45 ? TEAL : SEA;
          if (r > 0.9) p.blend(x, y + 1, INK, 0.45);
          p.blend(x, y, c, 0.6);
          if (r > 1.1) p.blend(x, y - 1, u > 0.3 ? SEA : DEEP, 0.6);
        }
      }
    p.ellipse(0, 0.5, 7, 1.5, INK);
    p.ellipse(0, 0.5, 6, 1, (d) => (d > 0.6 ? TEAL : PEARL));
    p.glowLine(0, -44, 0, -4, 7, TEAL, 0.22);
    p.glow(0, -1, 10, PEARL, 0.4);
    return;
  }
  if (f === 1) {
    // The hero frame: the seam goes white from the sand to her crown, the skull shows through the veil, a flare.
    for (let y = TOP; y <= 0; y++) {
      const hw = lens(y, 4.6);
      for (let x = -floor(hw) - 1; x <= hw + 1; x++) { const d = abs(x + 0.5) / (hw + 1); p.px(x, y, d < 0.45 ? WHITE : d < 0.7 ? FOAM : d < 0.9 ? TEAL : SEA); }
    }
    for (let i = 0; i < 7; i++) { const y = -6 - i * 6.2, L = 6 + rand(i, 73) * 9, s = i % 2 ? 1 : -1; p.line(s * 4, y, s * (4 + L), y - 1, (u) => (u < 0.4 ? FOAM : u < 0.75 ? TEAL : SEA)); p.line(-s * 4, y + 3, -s * (3 + L * 0.5), y + 3, (u) => (u < 0.5 ? TEAL : SEA)); }
    p.ellipse(0, -45.5, 4.6, 5.4, INK);
    p.ellipse(0, -45.5, 3.6, 4.4, FOAM);
    for (const s of [-1, 1]) { p.px(s * 1.5 - 0.5, -47, INK); p.px(s * 1.5 - 0.5, -46, INK); p.px(s * 2.5 - 0.5, -46, INK); p.px(s * 1.5 - 0.5, -47, TEAL); }
    p.px(-0.5, -44, INK); for (let i = -2; i <= 1; i++) p.px(i, -42, (i & 1) ? INK : PEARL);
    for (let i = 0; i < 8; i++) { const a = (i * PI) / 4, L = i % 2 ? 5 : 12, r = 5.5; p.line(cos(a) * r, -45.5 + sin(a) * r, cos(a) * (r + L), -45.5 + sin(a) * (r + L), (u) => (u < 0.5 ? FOAM : TEAL)); }
    p.glow(0, -45, 18, FOAM, 0.9);
    p.glowLine(0, -40, 0, -2, 10, FOAM, 0.55);
    p.glow(0, -26, 24, TEAL, 0.5);
    p.ellipse(0, 0.5, 9, 1.6, (d) => (d > 0.7 ? TEAL : FOAM));
    return;
  }
  const split = [0, 0, 0, 3, 7][f], w = [0, 0, 5.6, 6.2, 7][f];
  // The column itself, dark where the two are one, and its rim: whole, then parting, then breaking into falls of water.
  if (f === 2) for (let y = TOP + 1; y <= 0; y++) { const hw = lens(y, w) - 1; for (let x = -hw; x <= hw; x++) p.blend(x, y, INK, 0.42); }
  for (let y = TOP; y <= 0; y++) {
    const run = floor((y + 60) / 6), gap = f === 4 ? (y + 60) % 6 > 2 + (run % 2) : f === 3 && (y + 60) % 9 === 8;
    for (const s of [-1, 1]) {
      if (gap && (run + (s > 0 ? 1 : 0)) % 3 !== 0) continue;
      const x = s * (lens(y, w) + split + (f >= 3 ? sin(y * 0.45 + s) * (f - 2) * 0.7 : 0)), yy = y + (f === 4 ? 4 + (run % 3) * 2 : 0);
      if (yy > 0) continue;
      p.px(x, yy, f === 2 ? FOAM : f === 3 ? TEAL : SEA);
      if (f < 4) p.px(x - s, yy, f === 2 ? TEAL : SEA);
      else if ((y + 60) % 6 === 0) p.px(x, yy + 1, TEAL);
    }
  }
  if (f === 2) { for (const s of [-1, 1]) { p.px(s * 1.5 - 0.5, -47, TEAL); p.px(s * 1.5 - 0.5, -46, SEA); } p.glow(0, -45, 10, TEAL, 0.5); }
  p.glowLine(0, -48, 0, -4, 12, TEAL, [0, 0, 0.42, 0.26, 0.12][f]);
  // Water thrown off the meeting in streaks, and a ring going out over the sand.
  for (let i = 0; i < 14; i++) {
    const a = -PI * (0.08 + 0.84 * rand(i, 21)), sp = 26 + rand(i, 22) * 30, q = (f - 1.4) / 3.2;
    const x = cos(a) * sp * q * 0.8, y = -12 - rand(i, 23) * 30 + sin(a) * sp * q * 0.5 + 46 * q * q;
    const vx = cos(a) * sp * 0.8, vy = sin(a) * sp * 0.5 + 92 * q, l = hypot(vx, vy) || 1;
    if (y >= 0 || abs(x) < 4) continue;
    p.line(x - (vx / l) * 2.6, y - (vy / l) * 2.6, x, y, f === 4 ? DEEP : SEA);
    p.px(x, y, i % 3 ? (f === 4 ? SEA : TEAL) : FOAM);
  }
  const R = 7 + (f - 2) * 6.5;
  for (let a = 0; a < TAU; a += 0.04) { const far = sin(a) < 0; p.px(cos(a) * R, 0.5 + sin(a) * 1.8, f === 4 ? (far ? SEA : DEEP) : far ? (f === 2 ? FOAM : TEAL) : SEA); }
  if (f < 4) p.glow(0, -1, R + 4, TEAL, 0.3);
}

// ── Shaken off at the end of a swing: water and the groom's bile, strung off the body, falling to splat ──────────────
// Eight frames over 0.3 s: drops pulled off the body on strings of slime, falling short (no further than about ten px
// past the body), landing as dark puddles; and the foot planted in black.
const FLUNG = 8;
const FLUNG_T = 0.3;
function flingFx(p, f) {
  const t = ((f + 0.5) / FLUNG) * FLUNG_T, G = 900;
  const at = (i, t0) => {
    // Each drop lets go at its own moment.
    const tt = max(0, t0 - rand(i, 56) * 0.07);
    const v = 12 + rand(i, 52) * 26, vy = -46 + rand(i, 55) * 34, x0 = 4 + rand(i, 53) * 3, y0 = -12 - rand(i, 54) * 12;
    return [x0 + v * tt, y0 + vy * tt + (G * tt * tt) / 2, v, vy + G * tt, x0, y0];
  };
  for (let i = 0; i < 10; i++) {
    if (t < rand(i, 56) * 0.07) continue;
    const [x, y, vx, vy, x0, y0] = at(i, t), bile = i % 3 === 1, l = hypot(vx, vy) || 1;
    if (y >= 0) {
      // Landed: a dark splat with an ink edge and one wet glint, a tick of a crown the moment it lands.
      const fresh = at(i, t - FLUNG_T / FLUNG)[1] < 0;
      p.blend(x - 1, 1, INK, 0.7); p.blend(x + 2, 1, INK, 0.7);
      p.px(x - 1, 0, INK); p.px(x, 0, bile ? BILE[1] : WATER[1]); p.px(x + 1, 0, bile ? BILE[0] : WATER[2]); p.px(x + 2, 0, INK);
      p.px(x, -1 + (fresh ? 0 : 1), bile ? BILE[3] : TEAL);
      if (fresh) { p.px(x - 1, -2, bile ? BILE[4] : FOAM); p.px(x + 2, -1, bile ? BILE[2] : SEA); }
      continue;
    }
    // Early on a string of slime still ties it to the body, thinning.
    if (f < 3 && i % 2 === 0) p.line(x0 - 1, y0, x, y, (u) => (u > 0.5 ? (bile ? BILE[2] : SEA) : bile ? BILE[1] : DEEP), 0.9 - f * 0.25);
    const L = min(3, 1 + l * 0.012);
    p.line(x - (vx / l) * L, y - (vy / l) * L, x, y, bile ? BILE[1] : SEA);
    p.px(x, y, bile ? BILE[3] : i % 3 === 0 ? FOAM : TEAL);
    p.px(x, y + 1, bile ? BILE[2] : WATER[3]);
  }
  // The foot comes down in a black puddle: a low crown of water, then rings going out.
  const q = f / (FLUNG - 1), rx = 4 + 3 * sqrt(q);
  p.ellipse(3, 0.5, rx + 1, 1.7, INK);
  p.ellipse(3, 0.5, rx, 1.1, (d, an) => (sin(an) < -0.25 && d > 0.55 ? (f < 3 ? FOAM : f < 6 ? TEAL : SEA) : WATER[2]));
  if (f < 3) for (let i = 0; i < 5; i++) { const x = 3 + (i - 2) * 1.6 * (1 + q * 2), h = (2 + (i % 2) * 2) * sin(((f + 1) / 3.5) * PI); if (h > 0.6) p.line(x, -0.5, x + (i - 2) * 0.4, -h, (u) => (u > 0.6 ? TEAL : SEA)); }
  else { const R = rx + (f - 2) * 1.2; for (let a = PI; a < TAU; a += 0.08) p.px(3 + cos(a) * R, 0.5 + sin(a) * 1.8, f < 6 ? SEA : DEEP); }
  p.glow(3, -2, 7, TEAL, 0.25 * (1 - q));
}

// ── The count-in: a drop of black water out of the dark, and its splash ────────────────────────────────────────────
// Frames 0-2 falling (a 2 x 4 drop: ink round it, black water, a pearl core, a thin wet trail), 3-5 the splash: a crown
// of water 7 to 9 px across on an ink base, then the ring it leaves.
function drip(p, f) {
  if (f < 3) {
    const y = [-50, -34, -12][f], L = [4, 8, 12][f];
    p.line(0.5, y - 3 - L, 0.5, y - 4, (u) => (u > 0.55 ? SEA : DEEP), 0.8);
    // A teardrop: its point up, ink round it.
    const drop = [[0, -4, TEAL], [0, -3, SEA], [1, -3, WATER[3]], [0, -2, PEARL], [1, -2, TEAL], [0, -1, FOAM], [1, -1, SEA], [0, 0, WATER[3]], [1, 0, WATER[2]]];
    for (const [x, d] of [[0, -5], [-1, -4], [1, -4], [-1, -3], [2, -3], [-1, -2], [2, -2], [-1, -1], [2, -1], [-1, 0], [2, 0], [0, 1], [1, 1]]) p.blend(x, y + d, INK, 0.85);
    for (const [x, d, c] of drop) p.px(x, y + d, c);
    p.glow(0.5, y - 1, 7, TEAL, 0.5);
    return;
  }
  const q = f - 3;
  // The ink base it lands in, the crown it throws up, the ring it leaves.
  p.ellipse(0.5, 0.5, 4.6 + q, 1.6, INK);
  p.ellipse(0.5, 0.5, 3.4 + q, 0.9, (d, an) => (sin(an) < -0.2 && d > 0.5 ? TEAL : WATER[2]));
  if (q < 2) {
    const n = 5, W = q ? 4.5 : 3.5;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1) * 2 - 1, x = 0.5 + u * W, h = (q ? 3 : 5) * (1 - abs(u) * 0.35) + (i % 2);
      p.line(0.5 + u * 1.6, -0.5, x, -h, (v) => (v > 0.6 ? (i % 2 ? TEAL : FOAM) : SEA));
      if (!q) p.px(x + u, -h - 1, i % 2 ? TEAL : FOAM);
      else p.px(x + u * 2, -h + 1, PEARL);
    }
    p.px(0, -1, FOAM); p.px(1, -1, PEARL);
  }
  const R = 4.5 + q * 3;
  if (q) for (let a = PI; a < TAU; a += 0.08) p.px(0.5 + cos(a) * R, 0.5 + sin(a) * 1.4, q < 2 ? TEAL : SEA);
  p.glow(0.5, -2, 9 + q * 2, q ? TEAL : FOAM, 0.55 - q * 0.15);
}

export const ANIMS = [
  frames('bride.double', [54, 60], [20, 57], 12, 3 + TURN_FRAMES + 3, couple('double'), { light: 0.6 }),
  frames('bride.groom', [40, 60], [20, 57], 12, 3 + TURN_FRAMES + 3, couple('groom'), { light: 0.6 }),
  frames('bride.lane', [32, 18], [0, 13], 10, 8, laneTile, { light: 0.5 }),
  frames('bride.pass', [48, 72], [24, 66], 24, 5, passFlash, { light: 0.6 }),
  frames('bride.fling', [32, 30], [8, 26], FLUNG / FLUNG_T, FLUNG, flingFx, { light: 0.5 }),
  frames('bride.drip', [16, 64], [8, 60], 15, 6, drip, { light: 0.5 }),
];
