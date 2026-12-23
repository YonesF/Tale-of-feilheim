// The sixteen rites of the five horrors (T-138), written frame by frame on PixelFX core: ten frames of warning, then
// fourteen of strike and ruin. What is drawn stands inside the box the game tests (DOOMS), give or take loose sparks.
import { createFrame, createFx, composite, fit, sparkle, crystal } from '../../../pixelfx/src/core/index.js';
import { Pixmap } from './pixmap.ts';
import { Heat, cracks, flare } from './spell.mjs';
import { DOOMS, DOOM_KEYS, HORROR_SHEET } from '../../src/game/data/horrors.ts';

const { sin, cos, PI, abs, max, min, floor, round, sqrt } = Math;
const D = HORROR_SHEET.doom;
const rnd = (a, b = 0) => { let n = Math.imul(a + 17, 374761393) + Math.imul(b + 5, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const cl = (x, a = 0, b = 1) => min(b, max(a, x));
const out3 = (x) => 1 - (1 - cl(x)) ** 3;

const RAMPS = {
  sea: ['#04131c', '#0c3440', '#17656b', '#2fa79c', '#7cf0d8', '#f0fff4'],
  rope: ['#180b0c', '#482018', '#8a3b22', '#d96a2c', '#ffb163', '#fff0c8'],
  glass: ['#150a26', '#41206e', '#8438b5', '#c96cf0', '#f2b6ff', '#fffaf0'],
  blood: ['#1b040c', '#560c1e', '#a31c33', '#e83d52', '#ff9aa2', '#fff2ea'],
  sun: ['#14040c', '#5e1420', '#bb3b26', '#ff9036', '#ffd978', '#fffdf0'],
};
const OF = { hands: 'sea', tide: 'sea', bell: 'sea', noose: 'rope', hook: 'rope', blade: 'rope', pipe: 'glass', scream: 'glass', pane: 'glass', fang: 'blood', thread: 'blood', bloom: 'blood', eclipse: 'sun', grasp: 'sun', rift: 'sun', corona: 'sun' };
const STEEL = fit(['#10121a', '#2c313e', '#596172', '#939cab', '#d4d9dc', '#ffffff'], 6);
const BONE = fit(['#1d1418', '#503a3c', '#8d6f62', '#c4a88a', '#ead9b8', '#fffbea'], 6);
const FLESH = fit(['#0b1420', '#22374a', '#3e6270', '#6b9490', '#9fc4ae', '#d8eed2'], 6);

// A tapered limb with a lit upper edge and a dark lower one.
function limb(p, pts, C, k = 1) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, r0] = pts[i], [x1, y1, r1] = pts[i + 1], n = max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let j = 0; j <= n; j++) { const t = j / n; p.circle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t + 0.9, C[0], k); }
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0, r0] = pts[i], [x1, y1, r1] = pts[i + 1], n = max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let j = 0; j <= n; j++) { const t = j / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = r0 + (r1 - r0) * t; p.circle(x, y, r, C[2], k); if (r > 0.9) { p.circle(x - r * 0.42, y - r * 0.3, r * 0.5, C[3], k); p.dot(x - r * 0.66, y - r * 0.4, C[5], k); } else p.dot(x, y, C[4], k); }
  }
}
function claw(p, x, y, dir, len, spread, C, k, curl = 0.3, r = 1.2) {
  for (let i = -2; i <= 2; i++) { const a = dir + i * spread, b = a + curl * Math.sign(i || 1), L = len * (1 - abs(i) * 0.1); limb(p, [[x, y, r + 0.4], [x + cos(a) * L * 0.5, y + sin(a) * L * 0.5, r], [x + cos(a) * L * 0.5 + cos(b) * L * 0.5, y + sin(a) * L * 0.5 + sin(b) * L * 0.5, 0.4]], C, k); }
}
function debris(p, w, t, n, C, up = 70, seed = 3) {
  for (let i = 0; i < n; i++) {
    const a = rnd(i, seed), v = 0.5 + rnd(i, seed + 1), x = (a - 0.5) * w * (1 + t * 0.9 * v), y = -(up * v * t - 120 * t * t) - 2;
    if (y > 0 || t > 0.95) continue;
    const s = rnd(i, seed + 2) < 0.35 && t < 0.5 ? 2 : 1; p.rect(round(x), round(y), s, s, C[2 + floor(rnd(i, seed + 3) * 3.4)], cl(1.5 - t * 1.4));
  }
}
function motes(p, w, h, t, n, C, seed = 9) {
  for (let i = 0; i < n; i++) { const life = (rnd(i, seed) + t * (0.7 + rnd(i, seed + 1))) % 1; p.dot((rnd(i, seed + 2) - 0.5) * w + sin(life * 6 + i) * 3, -life * h, C[3 + floor(rnd(i, seed + 3) * 3)], (1 - life) * cl(1.6 - t * 1.3)); }
}

// The warning. One grammar for every rite, so it can be read at a glance: a floor bar exactly as wide as the strike,
// brackets at its ends, and a light that closes in on the middle as time runs out. Over it, a ghost of what is coming.
function warn(p, key, u, C) {
  const { w, h } = DOOMS[key], r = w / 2, beat = u > 0.72 ? 1 : 0;
  for (let x = -r; x < r; x++) { p.dot(x, 0, C[abs(x) > r * (1 - u) ? 4 : 2]); p.dot(x, -1, C[3], 0.35 + u * 0.5); if (beat) p.dot(x, 1, C[5]); }
  for (const s of [-1, 1]) { const x = s > 0 ? r - 1 : -r; p.line(x, 0, x, -7, C[4]); p.line(x, -7, x - s * 3, -7, C[4]); p.dot(x - s * r * u * 0.92, -2, C[5]); p.dot(x - s * r * u * 0.92, -3, C[4]); }
  if (h > 24) for (let y = 10; y < h; y += 5) for (const s of [-1, 1]) if ((floor(y / 5) + floor(u * 10)) % 3) p.dot(s > 0 ? r - 1 : -r, -y, C[3], 0.35 + u * 0.4);
  p.glow(0, -2, r + 6, C[3], 0.16 + u * 0.4);
  motes(p, w * 0.9, 10 + u * 26, u, 7 + floor(u * 8), C, key.length);
  const a = 0.25 + u * 0.55;
  switch (key) {
    case 'hands': for (let i = -1; i <= 1; i++) claw(p, i * 10, 1 - u * 5, -PI / 2, 5 + u * 3, 0.4, FLESH, a, 0.2, 0.5); break;
    case 'tide': case 'scream': case 'rift': for (let i = 0; i < 3; i++) { const q = (u * 2 + i / 3) % 1, x = -r * 0.5 + q * r; p.line(x - 3, -5, x, -8, C[5], a); p.line(x, -8, x - 3, -11, C[5], a); } break;
    case 'bell': { const y = -h - 4 + u * 6; for (let i = -9; i <= 9; i++) p.line(i, y - sqrt(max(0, 81 - i * i)), i, y + 2, C[abs(i) > 7 ? 3 : 1], a); p.line(-12, y + 3, 12, y + 3, C[4], a); break; }
    case 'noose': { const y = -h + u * 18; p.line(0, -D.y + 10, 0, y - 8, C[3], a); p.ellipse(0, y, 5, 7, C[4], a); p.ellipse(0, y, 3, 5, C[0], a); break; }
    case 'hook': p.line(-r, -5, r * (u * 2 - 1), -5, C[3], a); p.circle(r * (u * 2 - 1), -5, 2, C[5], a); break;
    case 'blade': { const y = -h - 18 + sin(u * 22) * 1.2; p.poly([[-16, y], [16, y], [16, y + 8], [-16, y + 17]], STEEL[2], a); p.line(-16, y + 17, 16, y + 8, STEEL[5], a); p.line(0, -D.y + 8, 0, y, C[3], a); break; }
    case 'pipe': for (let i = -1; i <= 1; i++) { p.ellipse(i * 7, -2, 3, 1.6, C[4], a); p.ellipse(i * 7, -2, 2, 1, C[0], a); for (let y = 6; y < 12 + u * 38; y += 4) p.dot(i * 7 + sin(y + u * 9), -y, C[4], a * 0.8); } break;
    case 'pane': for (let i = 0; i < 5; i++) { const x = (i - 2) * 6, y = -h - 10 - (i % 2) * 7 + sin(u * 8 + i) * 2; p.poly([[x - 2, y - 4], [x + 3, y - 2], [x, y + 7]], [C[3], STEEL[4], C[4]][i % 3], a); } break;
    case 'fang': for (let i = -3; i <= 3; i++) { const g = 2 + u * 5; p.tri(i * 6.4 - 2, 0, i * 6.4 + 2, 0, i * 6.4, -g, BONE[4], a); } break;
    case 'thread': p.line(0, 0, 0, -h * cl(u * 1.4), C[3], a); for (let y = 0; y < h * u; y += 9) p.dot(0, -y, C[5]); break;
    case 'bloom': { p.circle(0, -6 - u * 4, 3 + u * 3, C[1], a); p.circle(0, -6 - u * 4, 1 + u * 3, C[3], a); p.line(0, 0, 0, -4, C[2], a); break; }
    case 'eclipse': p.ring(0, -27, 24 * (1.15 - u * 0.75), 1, C[4], a); p.circle(0, -27, 2 + u * 8, C[0], 1); p.ring(0, -27, 2 + u * 8, 1, C[5], 1); p.glow(0, -27, 24, C[3], u * 0.5); break;
    case 'grasp': { const y = -h - 18 + sin(u * 20); claw(p, 0, y, PI / 2, 22, 0.36, BONE, a, 0.3, 1.2); break; }
    case 'corona': { p.ellipse(0, -h - 4, 8 + u * 2, 4, C[4], a); p.ellipse(0, -h - 4, 5 + u * 2, 2, C[0], a); p.line(0, -h, 0, 0, C[4], a * 0.8); break; }
  }
}

// The strikes. t runs 0..1 over the fourteen frames; the first five are the live ones, the rest is what is left.
const STRIKE = {
  hands(p, t, C, k) {
    // Three of the drowned, reaching up through black water for an ankle.
    const up = out3(t * 5) * (1 - cl((t - 0.6) * 2.5)), shut = cl((t - 0.16) * 4);
    new Heat().blob(0, 0, 19, 1, 0.24).draw(p, [C[0], C[0], C[1], C[1], C[2]], { grain: 0.3, eat: (1 - k) * 0.6, gain: 1.3 });
    for (const [i, [x, h, l]] of [[-11, 20, -3], [11, 23, 3], [0, 29, -1]].entries()) {
      const H = h * up, w = sin(t * 9 + i * 2) * 1.6, X = x + l + w, Y = -H; if (H < 3) continue;
      limb(p, [[x, 1, 3.4], [x + l * 0.5 + w * 0.6, -H * 0.5, 2.3], [X, Y + 3, 2]], FLESH, k);
      const fingers = [-0.85, -0.3, 0.24, 0.78].map((a, j) => { const g = -PI / 2 + a * (1 - shut * 0.45), L = 5.4 - abs(j - 1.5) * 0.7, b = g - a * shut * 1.9; return [[X + cos(g) * 2, Y + sin(g) * 2, 1.3], [X + cos(g) * (2 + L), Y + sin(g) * (2 + L), 1.1], [X + cos(g) * (2 + L) + cos(b) * L * 0.9, Y + sin(g) * (2 + L) + sin(b) * L * 0.9, 0.5]]; });
      for (const q of fingers) limb(p, q, FLESH, k);
      limb(p, [[X + 2, Y + 1, 1.2], [X + 5.6 - shut * 2, Y - 0.6, 1], [X + 6 - shut * 4, Y - 4, 0.4]], FLESH, k);
      p.circle(X, Y, 3.1, FLESH[1], k); p.circle(X - 0.5, Y - 0.5, 2.5, FLESH[3], k); p.line(X - 1.6, Y - 1.4, X + 0.4, Y - 1.8, FLESH[4], k); p.line(X - 1.4, Y + 1, X + 1.6, Y + 0.6, FLESH[1], k);
      for (const q of fingers) p.px(q[2][0], q[2][1], FLESH[0]);
      // Weed and a shackle: somebody meant them to stay down.
      p.line(X - 2.4, Y + 5, X + 2.4, Y + 4.4, STEEL[3], k); p.line(X - 2.4, Y + 6, X + 2.4, Y + 5.4, STEEL[1], k); for (let j = 0; j < 7 * up; j++) p.dot(X + 2 + sin(j * 0.8 + t * 8), Y + 7 + j, C[2], k);
    }
    debris(p, 34, t, 18, C, 90); p.glow(0, -10, 22, C[3], 0.26 * k);
  },
  tide(p, t, C, k) {
    // A rolling head of black water with a face of foam: loops while it travels.
    for (let x = -15; x < 15; x++) {
      const u = (x + 15) / 30, h = 16 * sin(PI * u ** 1.7) ** 0.8 * k + 1;
      for (let y = 0; y < h; y++) { const v = y / h; p.dot(x, -y, C[v > 0.86 ? 5 : v > 0.66 ? 3 + (floor(x + y + t * 40) % 3 === 0 ? 1 : 0) : sin(x * 0.7 + y * 0.9 - t * 30) > 0.55 ? 3 : v > 0.3 ? 2 : 1]); }
    }
    p.circle(8, -11, 3.4 * k, C[0]); p.circle(9, -11, 1.6 * k, C[5]); p.circle(3, -8, 1.6 * k, C[0]);
    for (let i = 0; i < 12; i++) { const q = (rnd(i) + t * 3) % 1; p.dot(10 - q * 28, -15 + q * 4 - sin(q * PI) * 5 * rnd(i, 2), C[4 + (i & 1)], (1 - q) * k); }
    p.glow(4, -9, 20, C[3], 0.5 * k);
  },
  bell(p, t, C, k) {
    const land = cl(t * 7), y = -58 * (1 - land * land) - abs(sin(min(1, max(0, t - 0.15) * 6) * PI)) * 3 * (t < 0.4 ? 1 : 0), sink = cl((t - 0.55) * 2.2) * 30;
    for (let j = 0; j < 50; j++) { const v = j / 50, w = v < 0.14 ? 4 + v * 40 : 9 + (v - 0.14) * 7 + max(0, v - 0.74) ** 1.5 * 46, Y = y + sink - 50 + j; if (Y > 1) continue; for (let x = -w; x <= w; x++) { const n = x / w, rust = rnd(floor(x / 2) + 60, j >> 1) < 0.2; p.dot(x, Y, abs(n) > 0.93 ? C[0] : n < -0.45 && n > -0.72 ? C[4] : rust ? C[1] : n < 0 ? C[3] : n < 0.5 ? C[2] : C[1], k); } if (j === 12 || j === 37 || j === 45) for (let x = -w; x <= w; x++) p.dot(x, Y, C[x < 0 ? 5 : 3], k); }
    p.line(3, y + sink - 30, 7, y + sink - 18, C[0], k); p.line(7, y + sink - 18, 4, y + sink - 5, C[0], k);
    if (t > 0.12) { const R = (t - 0.12) * 52; p.ellipse(0, 0, min(46, R + 12), 3, C[4], k * 0.5); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.arc(0, -26, min(45, R + i * 6), 1, s > 0 ? -0.6 : PI - 0.6, s > 0 ? 0.6 : PI + 0.6, C[4 - (i >> 1)], k * (0.9 - i * 0.2)); debris(p, 40, t - 0.1, 22, C, 80); }
    p.glow(0, -22, 32, C[3], 0.55 * k);
  },
  noose(p, t, C, k) {
    const jerk = t < 0.12 ? t / 0.12 : 1, y = -78 + jerk * 56 - out3((t - 0.18) * 3) * 48;
    for (let Y = -D.y + 2; Y < y - 7; Y++) { const s = sin(Y * 0.5 + t * 26) * 1.6 * cl(1 - t * 2); for (let i = -1; i <= 1; i++) p.dot(s + i, Y, C[(Y + i * 2 + 900) % 5 < 2 ? 4 : i > 0 ? 1 : 3], k); }
    for (let i = 0; i < 7; i++) p.line(-3, y - 14 + i * 2, 3, y - 15 + i * 2, C[i % 2 ? 4 : 2], k);
    // The loop itself: laid rope, drawn long by a weight that is not there yet.
    for (let j = 0; j < 72; j++) { const g = j / 72 * 2 * PI, X = sin(g) * (7.4 - cos(g) * 1.6), Y = y + 2 - cos(g) * 9.4, lay = j % 6; p.circle(X, Y, 1.9, C[0], k); p.circle(X, Y, 1.35, C[lay < 2 ? 4 : lay < 4 ? 3 : 2], k); if (lay === 0) p.dot(X - 0.6, Y - 0.6, C[5], k); }
    for (let i = 0; i < 5; i++) { const q = cl(1 - abs(t - 0.12 - i * 0.03) * 9); p.line((i - 2) * 3.4, -2, (i - 2) * 3.4, -2 - 80 * q, C[5 - (i & 1)], q * 0.9); }
    debris(p, 18, t, 14, C, 60); p.glow(0, y, 18, C[4], 0.6 * k); p.glowLine(0, 0, 0, -84, 10, C[3], 0.4 * cl(1 - t * 2.5));
  },
  hook(p, t, C, k) {
    const x = 29 - out3(t * 4) * 58 + max(0, t - 0.4) * 20, y = -7;
    for (let X = x; X < 29; X += 5) { p.ellipse(X + 2, y + sin(X * 0.4 + t * 18) * 1.4, 2.6, 1.7, STEEL[1], k); p.ellipse(X + 2, y + sin(X * 0.4 + t * 18) * 1.4, 1.6, 0.8, STEEL[3], k); }
    limb(p, [[x + 8, y, 1.8], [x + 2, y + 3, 2], [x - 1, y + 5, 1.5], [x + 1, y - 6, 1.4], [x + 6, y - 8, 0.5]], STEEL, k);
    for (let i = 0; i < 26; i++) { const X = x + i * 2.2; if (X < 29) { p.dot(X, -1 - (i % 3), C[5 - min(3, i >> 3)], k * (1 - i / 30)); if (i % 3 === 0) p.line(X, -2, X + 4, -5 - rnd(i) * 9, C[4], k * (1 - i / 26)); } }
    for (let i = -28; i < 29; i++) p.dot(i, 0, C[i > x ? 3 : 1], k); p.glow(x + 3, -6, 20, C[3], 0.6 * k); debris(p, 56, t, 14, C, 50);
  },
  blade(p, t, C, k) {
    const f = cl(t * 8), y = -66 - (1 - f * f) * 46 + 38 + (t > 0.5 ? (t - 0.5) * 16 : 0), jolt = t > 0.12 && t < 0.3 ? sin(t * 90) : 0;
    for (const s of [-1, 1]) { for (let Y = -66; Y < 1; Y++) for (let i = 0; i < 3; i++) p.dot(s * 18 + i - 1, Y, fit(['#1b100e', '#3d241a', '#6b4027', '#96633c'], 4)[(Y * 7 + i * 3 + 999) % 11 < 2 ? 0 : 3 - i], k * cl(1.5 - t)); }
    for (let x = -16; x <= 16; x++) { const edge = y + 25 - (x + 16) * 0.42; for (let Y = y; Y < edge; Y++) { const u = (Y - y) / (edge - y); if (Y + jolt > 0) continue; p.dot(x, Y + jolt, u > 0.9 ? STEEL[5] : u > 0.72 ? STEEL[3] : x < -10 ? STEEL[4] : rnd((x + 50) >> 1, floor(Y - y) >> 2) < 0.12 ? C[1] : STEEL[x < 4 ? 2 : 1], k); } }
    p.rect(-17, y - 5 + jolt, 35, 6, STEEL[0], k); p.line(-16, y - 4 + jolt, 16, y - 4 + jolt, STEEL[3], k); for (const x of [-12, 0, 12]) p.circle(x, y - 2 + jolt, 1.4, STEEL[4], k);
    if (t > 0.09) { for (let i = -20; i <= 20; i++) p.dot(i, -rnd(i + 30) * 3, C[4 + (i & 1)], k); debris(p, 40, t - 0.08, 28, C, 95); for (let i = 0; i < 6; i++) { const X = (rnd(i, 8) - 0.5) * 28; p.line(X, 0, X * 1.25, -18 * cl(1 - (t - 0.1) * 3) * rnd(i, 4), C[5], k); } }
    p.glow(0, -10, 30, C[3], 0.6 * k);
  },
  pipe(p, t, C, k) {
    for (const [x, h, w] of [[-8, 70, 3.2], [8, 78, 3.2], [0, 92, 4]]) {
      const H = h * out3(t * 6) * (1 - cl((t - 0.7) * 3)); if (H < 2) continue;
      for (let y = 0; y < H; y++) for (let i = -w; i <= w; i++) { const n = i / w, band = floor(y) % 23 < 2; p.dot(x + i, -y, abs(n) > 0.8 ? C[0] : band ? C[4] : n < -0.3 ? C[4] : n < 0.2 ? C[3] : n < 0.55 ? C[2] : C[1], k); }
      p.ellipse(x, -H, w, 1.6, C[0], k); p.poly([[x - 2, -H * 0.72], [x + 2, -H * 0.72], [x, -H * 0.72 - 5]], C[0], k); p.dot(x, -H * 0.72 - 1, C[5], k);
      for (let i = 0; i < 9; i++) { const q = (i / 9 + t * 3) % 1; p.dot(x + sin(q * 9 + i) * (2 + q * 5), max(-D.y + 2, -H - q * 34), C[5 - floor(q * 3)], (1 - q) * k); }
    }
    for (let i = 0; i < 6; i++) { const q = (t * 2 + i / 6) % 1, a = -PI * (0.16 + 0.68 * ((i * 0.37) % 1)), r = 6 + q * 26; p.arc(0, -80, r, 2.6 * (1 - q), a - 0.34, a + 0.34, C[q < 0.5 ? 4 : 3], k); } debris(p, 24, t, 16, C, 60); p.glowLine(0, 0, 0, -90, 18, C[3], 0.55 * k);
  },
  scream(p, t, C, k) {
    // A voice you can see: nested crescents with teeth, loops while it travels.
    for (let i = 0; i < 4; i++) { const R = 15 - i * 3.4, x = 1 - i * 5 + sin(t * 30 + i) * 0.8; for (let a = -1.5; a <= 1.5; a += 0.03) { const X = x + cos(a) * R * 0.75, Y = -8 + sin(a) * 8.4 * (1 - i * 0.1) * k; p.dot(X, Y, C[5 - i], k); p.dot(X - 1, Y, C[max(1, 3 - i)], k); } }
    for (let i = -3; i <= 3; i++) { const X = 11 - abs(i) * 1.3, Y = -8 + i * 2.3 * k; p.line(X, Y, X + 4 - abs(i) * 0.6, Y, C[5], k); }
    for (let i = 0; i < 14; i++) { const q = (rnd(i, 5) + t * 3.5) % 1; p.line(6 - q * 24, -15 + rnd(i, 6) * 14, 2 - q * 24, -15 + rnd(i, 6) * 14, C[3 + (i % 3)], (1 - q) * k); }
    p.glow(6, -8, 20, C[3], 0.6 * k);
  },
  pane(p, t, C, k) {
    const tint = [C[3], '#4f8fe0', '#f0b44a', '#3fb79c', C[4]].map((c) => fit([c, c], 2)[0]);
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 3.3, d = 0.007 * ((i * 4) % 9), f = cl((t - d) * 9), y = -60 + f * f * 55, L = 11 + (i % 3) * 4; if (t - d < 0) continue;
      if (f < 1 || t < 0.5) { const Y = min(0, y); p.poly([[x - 3, Y - L], [x + 2, Y - L - 4], [x + 3, Y - L * 0.5], [x, Y]], tint[i % 5], k); p.line(x - 2, Y - L, x, Y, C[5], k); p.line(x + 3, Y - L * 0.5, x, Y, C[0], k); for (let j = 1; j < 5; j++) p.dot(x, Y - L - 4 - j * 5, tint[i % 5], k * (1 - j / 5) * (1 - cl((t - 0.2) * 5))); }
    }
    if (t > 0.1) for (let i = 0; i < 34; i++) { const v = t - 0.1, a = -PI * (0.12 + 0.76 * rnd(i, 1)), s = 34 + 56 * rnd(i, 2), X = (rnd(i, 4) - 0.5) * 24 + cos(a) * s * v, Y = sin(a) * s * v + 95 * v * v; if (Y > 0 || abs(X) > 40) continue; p.tri(X, Y - 2, X + 2, Y, X - 1, Y + 1, tint[i % 5], k); if (i % 4 === floor(t * 12) % 4) sparkle(p, X, Y, 2, C[5], C[4], 0.2); }
    p.glow(0, -16, 28, C[3], 0.55 * k);
  },
  fang(p, t, C, k) {
    // A buried jaw snaps shut round whoever is standing in it.
    const shut = out3(t * 6), a = (1 - shut) * 1.15 + cl((t - 0.5) * 2) * 0.5, sink = cl((t - 0.6) * 2.4) * 34;
    for (const s of [-1, 1]) {
      const at = (u, v) => { const X = 21 - u * 21, Y = -v, c = cos(a * 0.8), q = sin(a * 0.8); return [s * (21 - (X * 0 + (21 - X) * c - v * q * 0.4)), Y * c - (21 - X) * q * 0.5 + sink]; };
      const arc = []; for (let i = 0; i <= 8; i++) { const u = i / 8; arc.push([...at(u * 0.96, 34 * sin(u * PI * 0.55 + 0.08)), 3.4 - u * 1.4]); } limb(p, arc.filter((q) => q[1] < 2), BONE, k);
      for (let i = 1; i <= 7; i++) { const u = i / 8, [x, y] = at(u * 0.96, 34 * sin(u * PI * 0.55 + 0.08)); if (y > 0) continue; const L = 7 + (i % 2) * 5; p.tri(x - 2, y, x + 2, y + 2, x - s * (3 + L * 0.35), min(0, y + L), BONE[5], k); p.line(x, y + 1, x - s * (3 + L * 0.35), min(0, y + L), BONE[3], k); }
    }
    p.ellipse(0, 0, 22, 3, C[0], k); p.ellipse(0, -1, 16, 2, C[2], k); debris(p, 44, t, 26, C, 90); if (t < 0.35) sparkle(p, 0, -22, 9 * (1 - t * 2), C[5], C[4]); p.glow(0, -16, 28, C[3], 0.55 * k);
  },
  thread(p, t, C, k) {
    const w = 5.5 * k * (t < 0.1 ? t * 10 : 1);
    for (let y = 0; y < 104; y++) { for (let s = 0; s < 3; s++) { const x = sin(y * 0.16 + t * 16 + s * 2.1) * w; p.dot(x, -y, C[cos(y * 0.16 + t * 16 + s * 2.1) > 0 ? 4 : 2], k); p.dot(x + 1, -y, C[cos(y * 0.16 + t * 16 + s * 2.1) > 0 ? 5 : 1], k); } p.dot(0, -y, C[3], k); if (y % 13 === floor(t * 26) % 13) { p.line(-w, -y, w, -y - 2, C[5], k); } }
    for (let i = 0; i < 18; i++) { const q = (rnd(i, 7) + t * 2) % 1; p.rect((rnd(i, 8) - 0.5) * 12, -104 + q * 104, 1, 3, C[3 + (i & 1)], k); } p.ellipse(0, 0, 8 + t * 8, 2, C[3], k); debris(p, 14, t, 10, C, 50); p.glowLine(0, 0, 0, -102, 13, C[3], 0.6 * k);
  },
  bloom(p, t, C, k) {
    const o = out3(t * 5), cy = -15; limb(p, [[0, 0, 1.6], [2, -6, 1.4], [0, cy + 4, 1.8]], fit(['#1b0c10', '#45202a', '#7a3a40', '#a4605a', '#c89080', '#f0d0b0'], 6), k);
    for (const [n, R, c, rot] of [[9, 17, 2, 0], [8, 13, 3, 0.4], [6, 9, 4, 0.1]]) for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + rot + t * 0.35, L = R * o; for (let d = 2; d < L; d += 0.6) { const u = d / L, w = sin(u * PI) * 3.2; for (let j = -w; j <= w; j += 0.7) p.dot(cos(a) * d - sin(a) * j, cy + (sin(a) * d + cos(a) * j) * 0.92, j < -w + 1.1 ? C[min(5, c + 1)] : C[c], k); } p.dot(cos(a) * L, cy + sin(a) * L * 0.92, C[5], k); }
    p.circle(0, cy, 4.4 * o, C[0], k); for (let i = 0; i < 8; i++) { const a = i * PI / 4; p.tri(cos(a) * 5 * o, cy + sin(a) * 5 * o, cos(a + 0.3) * 4 * o, cy + sin(a + 0.3) * 4 * o, cos(a) * 1.4, cy + sin(a) * 1.4, BONE[5], k); }
    for (let i = 0; i < 18; i++) { const a = rnd(i, 3) * 2 * PI, d = 8 + t * 26 * (0.4 + rnd(i, 4)); p.rect(cos(a) * d, min(0, cy + sin(a) * d * 0.8 + t * t * 14), 2, 1, C[3 + (i % 3)], k); } p.glow(0, cy, 26, C[3], 0.6 * k);
  },
  eclipse(p, t, C, k) {
    const cy = -27, R = 23 * out3(t * 5) * (t > 0.5 ? cl(1 - (t - 0.5) * 2.1) : 1);
    for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI + t * 1.2, L = R + 2 + (i % 3) * 2.4 + sin(t * 24 + i * 2) * 1.5; if (R > 2) p.tri(cos(a - 0.09) * R, cy + sin(a - 0.09) * R, cos(a + 0.09) * R, cy + sin(a + 0.09) * R, cos(a + 0.12) * min(28, L + 2), cy + sin(a + 0.12) * min(27, L + 2), C[3 + (i & 1)], k); }
    if (R > 4) new Heat().ring(0, cy, R, 6, 1, 1, 0.16, 7).draw(p, C, { grain: 0.4, gain: 1.3, rise: t * 50 }); p.circle(0, cy, R - 2, C[0]);
    for (let s = 0; s < 3; s++) for (let j = 0; j < 40; j++) { const u = j / 40, a = s * 2.1 + u * 4 - t * 9, d = R * (1 - u) * 0.9; p.dot(cos(a) * d, cy + sin(a) * d, C[u < 0.3 ? 3 : u < 0.7 ? 2 : 1]); } p.ellipse(0, cy, R * 0.16, R * 0.42, C[5]); p.ellipse(0, cy, R * 0.06, R * 0.34, C[0]);
    for (let i = 0; i < 30; i++) { const q = (rnd(i, 2) + t * 1.6) % 1, a = rnd(i, 3) * 2 * PI + q * 1.5, d = t < 0.5 ? 46 * (1 - q) + R * 0.7 : R + q * 40; p.dot(cos(a) * d, min(0, cy + sin(a) * d), C[3 + (i % 3)], k * (t < 0.5 ? q : 1 - q)); } p.glow(0, cy, 42, C[3], 0.75 * k);
  },
  grasp(p, t, C, k) {
    // The hand comes down out of the dark and closes.
    const f = cl(t * 8), y = -74 - (1 - f * f) * 50 + 34 + cl((t - 0.55) * 2) * -40, shut = cl((t - 0.12) * 5);
    for (let Y = -D.y + 2; Y < y; Y++) { const w = 7 + (y - Y) * 0.05, fr = rnd(Y + 300) * 3; for (let x = -w - fr; x <= w; x++) p.dot(x, Y, x < -w + 2 ? C[2] : rnd(x + 70, Y + 200) < 0.02 ? C[5] : C[0], k * cl((Y + D.y) / 30)); }
    p.ellipse(0, y, 11, 8, BONE[0], k); p.ellipse(0, y - 1, 9.6, 6.6, BONE[2], k); p.ellipse(-3, y - 3, 5, 3, BONE[3], k);
    for (let i = -2; i <= 2; i++) { const x = i * 8.6 * (1 - shut * 0.25), L = 34 - abs(i) * 4; limb(p, [[i * 4, y + 3, 2.6], [x, y + L * 0.45, 2.3], [x * (1 - shut * 0.35), y + L * 0.8, 1.8], [x * (0.9 - shut * 0.6), min(0, y + L + 4), 0.5]].map(([a, b, c]) => [a, min(0, b), c]), BONE, k); p.circle(x, min(-2, y + L * 0.45), 2.7, BONE[4], k); }
    if (t > 0.1) { debris(p, 42, t - 0.1, 30, C, 105); for (let i = -21; i <= 21; i++) p.dot(i, -rnd(i + 40) * 4, C[3 + (i & 1)], k); for (const a of [-1, -0.4, 0.4, 1]) p.line(0, 0, a * 24, 1, C[5], k); } p.glow(0, -10, 34, C[3], 0.65 * k); p.glow(0, y, 20, C[4], 0.3 * k);
  },
  rift(p, t, C, k) {
    // The ground opens along a running crack, and light gets out: loops while it travels.
    cracks(p, -2, 0, 22, 1, C, { seed: 6, arms: 6, sy: 0.12, hot: k });
    const fire = new Heat(); for (let i = 0; i < 9; i++) { const u = i / 8, x = -19 + u * 38; fire.lick(x, 1, (5 + 15 * u ** 1.3 + 3 * sin(t * 33 + i * 2.1)) * (i === 8 ? 0.6 : 1) * k, 2.6 + 1.6 * u, -7 * (1 - u * 0.4), t * 26 + i * 1.7); }
    fire.draw(p, C, { grain: 0.4, rise: t * 90, gain: 1.25, seed: 3 });
    for (let i = 0; i < 4; i++) { const x = 14 - i * 9; crystal(p, x, 0, (13 - i * 2) * k, 5, 3, ['#14040c', '#2a0c14', '#451720', '#6a2a2a', '#a04a36'], { a: k }); }
    for (let i = 0; i < 14; i++) { const q = (rnd(i, 5) + t * 3) % 1; p.dot(14 - q * 40, -4 - q * 18 * rnd(i, 6), C[3 + (i % 3)], (1 - q) * k); } p.glow(8, -7, 24, C[3], 0.7 * k);
  },
  corona(p, t, C, k) {
    // The sun's own hair, let down once: strands of fire plaited round a line of night.
    const w = 10.5 * (t < 0.06 ? 0.45 : 1) * (0.25 + 0.75 * k), hair = new Heat();
    for (let s = 0; s < 3; s++) { const pts = []; for (let i = 0; i <= 14; i++) { const y = i * 8, a = y * 0.075 - t * 15 + s * 2.1; pts.push([sin(a) * w * 0.5, -y, w * (0.5 + 0.12 * cos(a))]); } hair.limb(pts, 0.94); }
    hair.draw(p, C, { grain: 0.5, rise: -t * 170, gain: 1.3, eat: (1 - k) * 0.55, size: 4, seed: 12 });
    for (let y = 2; y < 110; y++) { const x = sin(y * 0.11 - t * 20) * 1.2; if (k > 0.35) { p.dot(x, -y, C[0], k * 1.3); if (y % 7 < 4) p.dot(x + 1, -y, C[1], k); } }
    for (let i = 0; i < 22; i++) { const q = (rnd(i, 1) + t * 2.4) % 1; p.rect(sin(i * 2.4) * (8 + q * 5), -q * 110, 1, 3, C[4 + (i & 1)], k * (1 - q * 0.5)); }
    cracks(p, 0, 0, 24, cl(t * 6), C, { seed: 9, arms: 8, hot: k }); const splash = new Heat(); for (let i = -3; i <= 3; i++) splash.lick(i * 4, 1, (19 - abs(i) * 3 + 3 * sin(t * 30 + i * 2)) * k, 3, i * 5, t * 24 + i); splash.draw(p, C, { grain: 0.35, gain: 1.25, rise: t * 60 }); if (t < 0.2) flare(p, 0, -4, 20 * (1 - t * 3), 1, C, 3); debris(p, 20, t, 14, C, 70); p.glowLine(0, 0, 0, -110, 24, C[3], 0.7 * k);
  },
};

export function bakeDooms(sheet, top) {
  for (const [row, key] of DOOM_KEYS.entries()) {
    const C = fit(RAMPS[OF[key]], 6);
    for (let f = 0; f < D.tell + D.strike; f++) {
      const frame = createFrame(D.w, D.h), cell = new Pixmap(D.w, D.h);
      createFx({ meta: { name: key, size: [D.w, D.h], origin: [D.x, D.y], duration: 1, fps: 30, loop: false }, draw(p) {
        if (f < D.tell) return warn(p, key, (f + 1) / D.tell, C);
        const t = (f - D.tell + 1) / D.strike, roll = DOOMS[key].speed > 0;
        // What rolls keeps its whole shape for its ten live frames and dies over the last four.
        const k = roll ? cl((D.strike - (f - D.tell)) / 5) : cl((1.07 - t) / 0.45);
        STRIKE[key](p, t, C, k);
      } }, { x: D.x, y: D.y, light: 0.42 }).draw(frame);
      composite(frame, cell.data);
      sheet.blit(cell, f * D.w, top + row * D.h);
    }
  }
}
