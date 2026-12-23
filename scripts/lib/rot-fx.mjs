// The seventeen strikes of the Colosseum (T-146), written frame by frame on PixelFX core: eight frames of warning, ten of
// strike and ruin. What is drawn stands inside the box the game tests (ROTS), give or take loose drops and sparks.
import { createFrame, createFx, composite, fit } from '../../../pixelfx/src/core/index.js';
import { Pixmap } from './pixmap.ts';
import { Heat, cracks, flare, slash } from './spell.mjs';
import { ROTS, ROT_KEYS, VERMIN_SHEET } from '../../src/game/data/vermin.ts';

const { sin, cos, PI, abs, max, min, floor, round, sqrt } = Math;
const D = VERMIN_SHEET.rot;
const rnd = (a, b = 0) => { let n = Math.imul(a + 17, 374761393) + Math.imul(b + 5, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const cl = (x, a = 0, b = 1) => min(b, max(a, x));
const out3 = (x) => 1 - (1 - cl(x)) ** 3;

const RAMPS = {
  fire: ['#1a060a', '#5a1514', '#b5371d', '#f57d2c', '#ffcb62', '#fff8dc'],
  gore: ['#180308', '#4c0a16', '#931a2a', '#d83a44', '#ff8d86', '#ffe9dc'],
  bile: ['#10140a', '#33411a', '#67812a', '#a5c53e', '#e0f07c', '#fcffe0'],
  sound: ['#12160e', '#2f3c2a', '#5f7d4c', '#a4cf6a', '#e2ff9c', '#ffffff'],
  silk: ['#141019', '#3b3247', '#7a6b86', '#b8aabb', '#e8deda', '#ffffff'],
  swarm: ['#08070b', '#1c1a22', '#3d3941', '#7a6a4a', '#d9a03c', '#fff0b0'],
  chitin: ['#100405', '#3a0f0c', '#7a2413', '#c2521f', '#ff9a42', '#fff0c0'],
};
const OF = {
  spear: 'fire', skull: 'fire', wisp: 'silk', geyser: 'gore', chirr: 'sound', stomp: 'bile', kick: 'sound', silk: 'silk', web: 'silk', fangs: 'gore',
  bile: 'bile', grub: 'bile', swarm: 'swarm', dive: 'swarm', venom: 'bile', legs: 'chitin', breach: 'chitin',
};
const BONE = fit(['#1d1418', '#503a3c', '#8d6f62', '#c4a88a', '#ead9b8', '#fffbea'], 6);
const GRUB = fit(['#2a1820', '#6d4a4c', '#b58d80', '#e2c3aa', '#fbeacb', '#ffffff'], 6);

function limb(p, pts, C, k = 1) {
  const walk = (grow, f) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0, r0] = pts[i], [x1, y1, r1] = pts[i + 1], n = max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
      for (let j = 0; j <= n; j++) { const t = j / n; f(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r0 + (r1 - r0) * t + grow); }
    }
  };
  walk(0.9, (x, y, r) => p.circle(x, y, r, C[0], k));
  walk(0, (x, y, r) => { p.circle(x, y, r, C[2], k); if (r > 0.9) p.circle(x - r * 0.4, y - r * 0.3, r * 0.5, C[4], k); });
}
function debris(p, w, t, n, C, up = 70, seed = 3) {
  for (let i = 0; i < n; i++) {
    const v = 0.5 + rnd(i, seed + 1), x = (rnd(i, seed) - 0.5) * w * (1 + t * 0.9 * v), y = -(up * v * t - 120 * t * t) - 2;
    if (y > 0 || t > 0.95) continue;
    const s = rnd(i, seed + 2) < 0.35 && t < 0.5 ? 2 : 1;
    p.rect(round(x), round(y), s, s, C[2 + floor(rnd(i, seed + 3) * 3.4)], cl(1.5 - t * 1.4));
  }
}

// One grammar for every warning: a floor bar exactly as wide as the strike, brackets at its ends, and a light that closes
// on the middle as the time runs out. What flies is marked at its height instead, so you know to keep your head down.
function warn(p, key, u, C) {
  const { w, h, lift, speed } = ROTS[key], r = w / 2, beat = u > 0.72 ? 1 : 0, y0 = -lift;
  for (let x = -r; x < r; x++) { p.dot(x, y0, C[abs(x) > r * (1 - u) ? 4 : 2]); p.dot(x, y0 - 1, C[3], 0.35 + u * 0.5); if (beat) p.dot(x, y0 + 1, C[5]); }
  for (const s of [-1, 1]) { const x = s > 0 ? r - 1 : -r; p.line(x, y0, x, y0 - 7, C[4]); p.line(x, y0 - 7, x - s * 3, y0 - 7, C[4]); p.dot(x - s * r * u * 0.92, y0 - 2, C[5]); p.dot(x - s * r * u * 0.92, y0 - 3, C[4]); }
  if (lift) for (let x = -r; x < r; x += 3) p.dot(x, y0 - h, C[4], 0.4 + u * 0.5);
  if (h > 24) for (let y = 10; y < h; y += 5) for (const s of [-1, 1]) if ((floor(y / 5) + floor(u * 10)) % 3) p.dot(s > 0 ? r - 1 : -r, -y, C[3], 0.35 + u * 0.4);
  if (speed) for (let i = 0; i < 3; i++) { const q = (u * 2 + i / 3) % 1, x = -r * 0.5 + q * r; p.line(x - 3, y0 - 4, x, y0 - 7, C[5], 0.4 + u * 0.5); p.line(x, y0 - 7, x - 3, y0 - 10, C[5], 0.4 + u * 0.5); }
  p.glow(0, y0 - 2, r + 6, C[3], 0.16 + u * 0.4);
  for (let i = 0; i < 6 + u * 8; i++) { const q = (rnd(i, key.length) + u * 1.4) % 1; p.dot((rnd(i, 4) - 0.5) * w * 0.9, y0 - q * (10 + u * 26), C[3 + (i % 3)], 1 - q); }
  const a = 0.25 + u * 0.55;
  if (key === 'spear') for (let i = -1; i <= 1; i++) p.line(i * 5, -h - 14 - abs(i) * 6 + u * 8, i * 5, -h + 2 - abs(i) * 6 + u * 8, BONE[4], a);
  if (key === 'silk') { p.line(0, -h, 0, -h * (1 - u), C[4], a); p.circle(0, -h * (1 - u), 1.4, C[5], a); }
  if (key === 'breach') for (let i = 0; i < 9; i++) p.tri(-22 + i * 5.5, 0, -18 + i * 5.5, 0, -20 + i * 5.5 + sin(u * 30 + i), -3 - u * 9 * rnd(i, floor(u * 20)), C[2], a);
  if (key === 'legs') for (const x of [-6, 1, 7]) p.tri(x - 2, 0, x + 2, 0, x + 1, -3 - u * 6, C[3], a);
  if (key === 'stomp') cracks(p, 0, 0, 37, u, C, { seed: 5, arms: 8, sy: 0.14, hot: 0.4 + u * 0.4 });
  if (key === 'fangs') for (const s of [-1, 1]) p.tri(s * 18, -h, s * 11, -h, s * 13, -h + 12 + u * 5, BONE[4], a);
}

const STRIKE = {
  spear(p, t, C, k) {
    const f = out3(t * 7), shake = t > 0.12 ? sin(t * 60) * (1 - cl(t * 2.4)) : 0;
    for (const [i, x] of [-5, 5, 0].entries()) {
      const mid = i === 2, y = min(0, -92 * (1 - f) - (mid ? 0 : 4)), L = mid ? 66 : 56 - i * 5, lean = (x * 0.5) / 60, X = (Y) => x + (Y - y) * -lean + shake * ((y - Y) / L);
      for (let Y = y - L; Y < y - 12; Y++) { p.dot(X(Y) - 1, Y, BONE[3], k); p.dot(X(Y), Y, BONE[2], k); p.dot(X(Y) + 1, Y, BONE[0], k); if ((Y | 0) % 9 === 0) p.dot(X(Y), Y, BONE[1], k); }
      p.poly([[X(y) - 4, y - 13], [X(y) + 0.5, y - 20], [X(y) + 5, y - 13], [X(y) + 0.5, y + 1]], C[0], k); p.poly([[X(y) - 3, y - 13], [X(y) + 0.5, y - 18], [X(y) + 0.5, y]], BONE[5], k); p.poly([[X(y) + 0.5, y - 18], [X(y) + 4, y - 13], [X(y) + 0.5, y]], BONE[2], k);
      for (let j = 0; j < 3; j++) p.line(X(y) - 1.6, y - 20 - j * 2, X(y) + 1.6, y - 20.6 - j * 2, C[j & 1 ? 2 : 1], k);
      if (mid) for (let j = 0; j < 11; j++) { const w = sin(j * 0.6 - t * 14) * 1.6; p.line(X(y - 30) + 1 + j, y - 30 + w, X(y - 30) + 1 + j, y - 22 + w - (j > 8 ? 3 : 0), C[(j + 1) % 4 === 0 ? 1 : 2], k); }
      p.circle(X(y - L), y - L, 1.8, C[3], k);
    }
    if (t > 0.12) { cracks(p, 0, 0, 16, cl(t * 4), C, { seed: 3, arms: 6, sy: 0.2, hot: k }); debris(p, 18, t - 0.1, 16, C, 80); }
    p.glow(0, -8, 18, C[3], 0.3 * k);
  },
  skull(p, t, C, k) {
    // A burning skull that rolls, jaw going: loops while it travels.
    const b = sin(t * 40) * 1.2;
    const fire = new Heat(); for (let i = -2; i <= 2; i++) { const pts = []; for (let j = 0; j <= 6; j++) { const v = j / 6; pts.push([2 - v * (31 - abs(i) * 4), -9 + i * 3 * (1 - v * 0.4) - v * v * 7 + sin(v * 6 - t * 38 + i * 1.7) * 2.4 * v, 5 * (1 - v) ** 0.8 + 0.3]); } fire.limb(pts); }
    fire.blob(2, -10, 10.4).draw(p, C, { grain: 0.4, eat: (1 - k) * 0.6, gain: 1.2, seed: 3 });
    p.circle(2, -9 + b * 0.3, 8, C[0], k); p.circle(2, -9 + b * 0.3, 7, BONE[3], k); p.circle(0, -11 + b * 0.3, 4.6, BONE[4], k);
    p.circle(5, -9, 2.1, C[0], k); p.circle(-0.5, -9, 1.9, C[0], k); p.dot(5, -9, C[5], k); p.dot(-0.5, -9, C[5], k);
    for (let i = 0; i < 5; i++) p.line(1 + i * 1.8, -4, 1 + i * 1.8, -2 + b * 0.7, i % 2 ? BONE[5] : BONE[1], k);
    p.glow(0, -8, 22, C[3], 0.7 * k);
  },
  wisp(p, t, C, k) {
    // Somebody's last breath, still screaming, its shroud streaming out behind.
    const y = -34, veil = new Heat();
    for (let i = -2; i <= 2; i++) { const pts = []; for (let j = 0; j <= 6; j++) { const v = j / 6; pts.push([3 - v * (34 - abs(i) * 5), y + i * 2.6 + sin(v * 5 - t * 30 + i) * 3 * v, 4.6 * (1 - v) ** 0.7 + 0.3]); } veil.limb(pts); }
    veil.blob(3, y, 9, 1, 1.05).draw(p, C, { grain: 0.52, eat: (1 - k) * 0.6, gain: 1.25, seed: 14, bright: 1.6 });
    p.poly([[4, y - 4.4], [7.6, y - 3.4], [7, y - 0.4], [4.6, y - 1]], C[0], k); p.poly([[-2, y - 3.4], [1, y - 4.4], [1, y - 1], [-1.4, y - 0.4]], C[0], k); p.dot(5.6, y - 2.4, C[5], k); p.dot(-0.4, y - 2.4, C[5], k);
    p.ellipse(3.4, y + 4, 2.3, 3.2 + sin(t * 30), C[0], k); p.line(1.6, y + 1.6, 5, y + 1.6, C[4], k);
    p.glow(0, y, 22, C[4], 0.3 * k);
  },
  geyser(p, t, C, k) {
    // The drain under the sand, giving back what it was fed.
    const H = 72 * out3(t * 6), up = new Heat();
    for (const [i, x] of [0, -6, 6].entries()) { const L = H * (i ? 0.72 : 1), pts = []; for (let j = 0; j <= 7; j++) { const v = j / 7; pts.push([x * (1 + v * 1.1) + sin(v * 7 - t * 24 + i * 2) * 2.4 * v, -L * v, ((i ? 5 : 8) * (1 - v * 0.62) + 2.4 * v * v) * (0.35 + 0.65 * k)]); } up.limb(pts); up.blob(pts[7][0], pts[7][1], (i ? 4 : 6.4) * k + 0.4); }
    for (let i = -3; i <= 3; i++) if (i) up.limb([[i * 1.6, -H * 0.9, 3 * k], [i * 7, -H * (1.02 - abs(i) * 0.05), 2.4 * k], [i * (9 + t * 6), -H * (0.86 - t * 0.35), 1.4 * k + 0.3]]);
    up.draw(p, C, { grain: 0.42, rise: -t * 210, eat: (1 - k) * 0.5, gain: 1.15, seed: 6, bright: 1.9 });
    for (let i = 0; i < 16; i++) { const a = -PI * (0.12 + 0.76 * rnd(i, 1)), q = t * (36 + rnd(i, 2) * 26); p.circle(cos(a) * q, min(0, -H * 0.9 + sin(a) * q + t * t * 90), 1.7 * (1 - t), C[2 + (i % 3)], k); }
    p.ellipse(0, 0, 15 + t * 6, 3, C[1], k); p.ellipse(0, 0, 11, 2, C[3], k);
  },
  chirr(p, t, C, k) {
    // Sound you can see: three bows of it, standing on the sand and throwing it up.
    for (let i = 2; i >= 0; i--) slash(p, 7 - i * 8, 0, 14.5 - i * 2 + sin(t * 44 + i) * 0.8, i % 2 ? 0.02 : -2.1, i % 2 ? -2.1 : 0.02, 4.4 - i * 0.9, i ? C.slice(0, 6 - (i > 1 ? 1 : 0)) : C, k, 1, i * 4 + (floor(t * 30) % 3));
    const dust = new Heat(); for (let i = 0; i < 6; i++) dust.lick(12 - i * 5, 1, (6 + 3 * sin(t * 40 + i * 2)) * k, 2.2, -5, t * 30 + i); dust.draw(p, C, { grain: 0.5, gain: 1 });
    for (let i = 0; i < 12; i++) { const q = (rnd(i, 5) + t * 4) % 1; p.dot(12 - q * 34, -1 - rnd(i, 6) * 14 * q, C[4 + (i & 1)], k * (1 - q)); }
    p.ellipse(0, 0, 13, 1.6, C[2], k); p.glow(4, -8, 18, C[4], 0.55 * k);
  },
  stomp(p, t, C, k) {
    const r = out3(t * 3.4);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = s * (6 + i * 5) * (0.5 + r * 0.5), h = (30 - i * 3) * (1 - (t - 0.1) * 0.9) * (0.7 + rnd(i, s + 4) * 0.5); if (h > 2) { p.tri(x - 4, 0, x + 4, 0, x + s * 5, -h, C[0], k); p.tri(x - 2.6, 0, x + 2.6, 0, x + s * 4, -h + 2, C[2 + (i % 2)], k); p.line(x, -2, x + s * 3.5, -h + 4, C[4], k); } }
    debris(p, 70, t, 40, C, 95); cracks(p, 0, 0, 40, r, C, { seed: 5, arms: 8, sy: 0.14, hot: k }); const dust = new Heat(); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) dust.blob(s * (9 + i * 8) * r, -3 - i * 0.6 - t * 6, (6.4 - i * 0.6) * k + 0.4, 1, 0.8); dust.draw(p, C.slice(0, 4), { grain: 0.6, gain: 1.1, eat: t * 0.6, seed: 4, bright: 1.6 }); p.glow(0, -8, 40, C[3], 0.6 * k * (1 - t));
  },
  kick(p, t, C, k) {
    const q = out3(t * 6);
    // Two shins like scythes, saw-toothed down the back, one behind the other.
    for (const [i, [r, w]] of [[41, 6.4], [30, 4]].entries()) { const a1 = -1.5 + 1.72 * cl(q * 1.1 - i * 0.08), a0 = -1.5 + 1.5 * cl((t - 0.12) * 1.5); if (a1 - a0 > 0.1) slash(p, -18, -3, r, a0, a1, w * k + 0.4, C, k, 0.94, 3 + i * 4); }
    for (let i = 0; i < 6; i++) { const a = -1.3 + i * 0.27, X = -18 + cos(a) * 43, Y = -3 + sin(a) * 40.4; p.poly([[X - 2, Y - 1], [X + 1.6, Y + 2], [X + cos(a - 0.5) * 9, Y + sin(a - 0.5) * 9]], C[1], k * cl(q * 6 - i)); p.line(X, Y, X + cos(a - 0.5) * 7.5, Y + sin(a - 0.5) * 7.5, BONE[4], k * cl(q * 6 - i)); }
    debris(p, 50, t, 22, C, 70); p.glow(8, -20, 30, C[4], 0.45 * k);
  },
  silk(p, t, C, k) {
    const f = out3(t * 9), y = -104 * (1 - f);
    for (let x = -1; x <= 1; x++) p.line(x, -D.y + 1, x, y - 8, C[x ? 2 : 5], k);
    for (let yy = -D.y + 6; yy < y - 10; yy += 11) { p.line(-4, yy - 3, 0, yy, C[3], k); p.line(4, yy - 5, 0, yy - 2, C[3], k); }
    p.tri(-5, y - 22, 5, y - 22, 0, min(0, y), C[0], k); p.tri(-3.5, y - 21, 3.5, y - 21, 0, min(0, y) - 1, BONE[4], k); p.line(-1, y - 19, 0, y - 4, BONE[5], k); p.ellipse(0, y - 22, 5, 2, '#a62d35', k);
    if (t > 0.1) { debris(p, 16, t - 0.1, 12, C, 70); p.ellipse(0, 0, 7 + t * 8, 1.8, C[4], k * 0.8); } p.glow(0, -14, 18, C[4], 0.45 * k);
  },
  web(p, t, C, k) {
    const r = out3(t * 4);
    for (let i = 0; i < 11; i++) { const a = -PI * i / 10, x = cos(a) * 25 * r, y = sin(a) * 17 * r; p.line(0, 0, x, y, C[4], k); }
    for (let j = 1; j <= 4; j++) for (let i = 0; i < 10; i++) { const q = (j / 4) * r, a = -PI * i / 10, b = -PI * (i + 1) / 10, m = (a + b) / 2; p.line(cos(a) * 25 * q, sin(a) * 17 * q, cos(m) * 22 * q, sin(m) * 14.5 * q, C[3 + (j & 1)], k); p.line(cos(m) * 22 * q, sin(m) * 14.5 * q, cos(b) * 25 * q, sin(b) * 17 * q, C[3 + (j & 1)], k); }
    for (let i = 0; i < 9; i++) p.dot((rnd(i, 1) - 0.5) * 44 * r, -rnd(i, 2) * 14 * r, C[5], k); p.ellipse(0, 0, 25 * r, 2, C[2], k); p.glow(0, -6, 26, C[4], 0.4 * k);
  },
  fangs(p, t, C, k) {
    const shut = out3(t * 7), y = -40 + shut * 8;
    for (const s of [-1, 1]) { const x = s * (21 - shut * 13); limb(p, [[x + s * 4, y - 6, 4.6], [x + s * 5, y + 10, 4], [x, y + 24, 2.4], [x - s * 6, min(-1, y + 33), 0.5]], BONE, k); p.ellipse(x + s * 4, y - 8, 6, 5, C[1], k); p.ellipse(x + s * 3, y - 9, 4, 3, C[2], k); }
    if (t > 0.12) { for (let i = 0; i < 26; i++) { const a = rnd(i, 1) * 2 * PI, q = (t - 0.1) * (24 + rnd(i, 2) * 30); p.circle(cos(a) * q, min(0, -14 + sin(a) * q * 0.8 + t * t * 40), 2 * (1 - t), C[3 + (i % 2)], k); } p.line(-20, -14, 20, -10, C[5], k * (1 - t * 2)); }
    p.glow(0, -18, 30, C[3], 0.5 * k);
  },
  bile(p, t, C, k) {
    const H = 86 * out3(t * 5.5), gush = new Heat(), W = 0.35 + 0.65 * k;
    { const pts = []; for (let j = 0; j <= 9; j++) { const v = j / 9; pts.push([sin(v * 8 - t * 22) * 2.6 * v, -H * v, (10.5 + 5 * v + 1.6 * sin(v * 15 - t * 30)) * W]); } gush.limb(pts); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) gush.limb([[s * 6, -H * (0.95 - i * 0.24), 5 * W], [s * (13 + i), -H * (0.93 - i * 0.24), 3.6 * W], [s * (15 + i + t * 4), -H * (0.8 - i * 0.22) + t * 16, 1.2 * W]]);
    for (let i = -3; i <= 3; i++) gush.lick(i * 5, 1, (15 - abs(i) * 2) * W, 4, i * 4, t * 26 + i);
    gush.draw(p, C, { grain: 0.6, rise: -t * 150, eat: (1 - k) * 0.5, gain: 1.2, size: 5, seed: 8, bright: 1.8 });
    for (let i = 0; i < 9; i++) { const y = (rnd(i, 4) * 86 + t * 70) % 86, x = (rnd(i, 5) - 0.5) * 18; if (y < H) { p.ellipse(x, -y, 3.4, 1.8, GRUB[1], k); p.ellipse(x - 0.5, -y - 0.4, 2.4, 1.1, GRUB[4], k); p.dot(x + 2.4, -y, C[0], k); } }
    for (let i = 0; i < 20; i++) { const a = -PI * rnd(i, 1), q = t * (30 + rnd(i, 2) * 30); p.circle(cos(a) * q, min(0, -H + sin(a) * q * 0.7 + t * t * 120), 2.4 * (1 - t), C[3 + (i % 2)], k); }
    p.glow(0, -30, 34, C[3], 0.22 * k);
  },
  grub(p, t, C, k) {
    // A fat one, rolling end over end and leaving itself behind.
    const a0 = t * 22;
    for (let i = 0; i < 9; i++) { const q = i / 8; p.ellipse(-6 - q * 24, 0, 5 * (1 - q), 1.6, C[2 + (i & 1)], k * (1 - q)); }
    p.circle(0, -9, 9.6, GRUB[0], k); p.circle(0, -9, 8.6, GRUB[2], k); p.circle(-2, -11, 5.6, GRUB[3], k); p.circle(-3, -12.5, 2.6, GRUB[4], k);
    for (let i = 0; i < 6; i++) { const a = a0 + i * PI / 3; p.line(cos(a) * 3, -9 + sin(a) * 3, cos(a + 0.3) * 8.6, -9 + sin(a + 0.3) * 8.6, GRUB[1], k); }
    const m = [cos(a0) * 6, -9 + sin(a0) * 6]; p.circle(m[0], m[1], 3, '#3a0a12', k); for (let i = 0; i < 6; i++) p.dot(m[0] + cos(i * 1.05 + a0) * 2.4, m[1] + sin(i * 1.05 + a0) * 2.4, BONE[5], k);
    for (let i = 0; i < 8; i++) { const q = (rnd(i, 3) + t * 3) % 1; p.circle(-6 - q * 20, -2 - sin(q * PI) * 10 * rnd(i, 4), 1.4 * (1 - q), C[4], k); } p.glow(0, -8, 16, C[3], 0.35 * k);
  },
  swarm(p, t, C, k) {
    // They fly in the shape of the face they are eating.
    const y = -35, mass = new Heat(); for (let i = 0; i < 7; i++) { const g = i * 0.9 + t * 14; mass.blob(cos(g) * 9 - 2, y + sin(g * 1.3) * 3.4, 7 + 1.6 * sin(g * 2)); } mass.limb([[-6, y, 6], [-24, y + sin(t * 20) * 3, 0.6]]);
    mass.draw(p, [C[0], C[0], C[1], C[1], C[2]], { grain: 0.75, eat: (1 - k) * 0.6, gain: 1.25, size: 3, rise: t * 90, seed: floor(t * 20) % 3 + 2 });
    for (let i = 0; i < 74; i++) { const a = rnd(i, 1) * 2 * PI + t * (18 + rnd(i, 2) * 20), q = sqrt(rnd(i, 3)), x = cos(a) * 17 * q + sin(i + t * 30), yy = y + sin(a * 1.3 + i) * 8 * q; p.rect(round(x), round(yy), 2, 1, C[i % 5 === 0 ? 4 : 1], k); p.dot(round(x) + (floor(t * 60 + i) & 1), round(yy) - 1, C[3], k * 0.8); }
    p.circle(3, y, 5, C[0], k * 0.9); p.circle(1, y - 1, 1.2, C[5], k); p.circle(6, y - 1, 1.2, C[5], k); p.line(1, y + 3, 6, y + 3, C[4], k);
    for (let i = 0; i < 16; i++) { const q = (rnd(i, 7) + t * 2.4) % 1; p.dot(-14 - q * 26, y + (rnd(i, 8) - 0.5) * 16, C[2 + (i % 2)], k * (1 - q)); } p.glow(2, y, 22, C[4], 0.35 * k);
  },
  dive(p, t, C, k) {
    const f = out3(t * 7), r = 30 * out3(t * 3);
    if (f < 1) for (let i = 0; i < 5; i++) p.line(-10 + i * 5, -D.y + 4, -6 + i * 3, -46 * (1 - f), C[4], 0.5);
    for (let i = 0; i < 60; i++) { const a = -PI * rnd(i, 1), q = r * (0.4 + rnd(i, 2) * 0.7); p.rect(round(cos(a) * q), round(sin(a) * q * 1.35 * (1 - t * 0.5)), 2, 1, C[i % 4 ? 1 + (i % 2) : 4], k); }
    cracks(p, 0, 0, 34, cl(t * 4), C, { seed: 7, arms: 7, sy: 0.15, hot: k }); const cloud = new Heat(); for (let i = 0; i < 9; i++) { const a = -PI * (i + 0.5) / 9; cloud.limb([[cos(a) * 6, sin(a) * 4, 7 * k + 0.4], [cos(a) * r * 0.86, sin(a) * r * 1.1, (6.4 - abs(i - 4) * 0.4) * k + 0.4]]); }
    cloud.draw(p, [C[0], C[0], C[1], C[1], C[2], C[3]], { grain: 0.8, eat: t * 0.62, gain: 1.15, seed: 3, rise: t * 40 }); if (t < 0.24) flare(p, 0, -5, 26 * (1 - t * 2.4), 1, C, 9);
    for (let i = 0; i < 9; i++) { const a = -PI * (i + 0.5) / 9, L = 16 + 20 * out3(t * 5); p.tri(cos(a - 0.1) * 8, sin(a - 0.1) * 7, cos(a + 0.1) * 8, sin(a + 0.1) * 7, cos(a) * L, sin(a) * L * 1.1, C[3 + (i % 2)], k * cl(1.3 - t * 1.6)); }
    debris(p, 56, t, 24, C, 80); p.glow(0, -12, 34, C[4], 0.3 * k * (1 - t * 0.6));
  },
  venom(p, t, C, k) {
    // Three jets, crossing, and each of them has a head: it learnt that from what it eats.
    const H = 78 * out3(t * 6), W = 0.3 + 0.7 * k, jets = new Heat(), heads = [];
    for (const [i, s] of [-1, 1, 0].entries()) { const pts = [], L = H * (s ? 0.82 : 1); for (let j = 0; j <= 10; j++) { const v = j / 10; pts.push([s * (4 + 7 * sin(v * 5.6 + t * 9 + s + 1)) * (0.4 + 0.6 * v), -L * v, (s ? 3.6 : 5) * W * (1 - v * 0.45)]); } jets.limb(pts); heads.push([...pts[10], i]); const [x, y] = pts[10]; jets.blob(x, y, 4.6 * W); for (const e of [-1, 1]) jets.limb([[x, y - 1, 2.8 * W], [x + e * 3.4, y - 7, 1.4 * W], [x + e * 1.6, y - 11, 0.3]]); }
    for (let i = -3; i <= 3; i++) jets.lick(i * 4, 1, (13 - abs(i) * 2) * W, 3.4, i * 5, t * 28 + i);
    jets.draw(p, C, { grain: 0.4, rise: -t * 190, eat: (1 - k) * 0.5, gain: 1.25, seed: 5, bright: 1.9 });
    for (const [x, y] of heads) for (const e of [-1, 1]) p.dot(x + e * 1.6, y - 0.6, C[0], k * 1.4);
    for (let i = 0; i < 14; i++) { const q = (rnd(i, 4) + t * 1.8) % 1; p.ring((rnd(i, 5) - 0.5) * 28, -q * 76, 1.4 + rnd(i, 6) * 1.6, 1, C[4], k * (1 - q)); }
    debris(p, 26, t, 18, C, 110); p.glow(0, -26, 28, C[4], 0.26 * k);
  },
  legs(p, t, C, k) {
    const up = out3(t * 7) * (1 - cl((t - 0.6) * 2.4));
    for (const [i, [x, h, b]] of [[-6, 46, -5], [6, 50, 5], [0, 59, 2]].entries()) { const H = h * up; if (H < 4) continue; limb(p, [[x, 1, 3.6], [x + b, -H * 0.45, 3], [x + b * 0.4, -H * 0.8, 1.8], [x - b * 0.7, -H, 0.4]], C, k); for (let j = 1; j < 5; j++) p.line(x + b * (j / 5), -H * j * 0.17, x + b * (j / 5) + (b < 0 ? -4 : 4), -H * j * 0.17 - 3, BONE[4], k); p.dot(x - b * 0.7, -H, C[5], k); void i; }
    p.ellipse(0, 0, 11, 2.6, C[0], k); debris(p, 22, t, 20, C, 85); p.glow(0, -16, 24, C[3], 0.45 * k);
  },
  breach(p, t, C, k) {
    const r = out3(t * 4);
    for (let i = 0; i < 13; i++) { const u = (i - 6) / 6, h = (92 - abs(u) * 46) * r * (1 - cl((t - 0.45) * 1.3)) * (0.75 + rnd(i, 2) * 0.35), x = u * 21; if (h < 3) continue; p.tri(x - 5, 0, x + 5, 0, x + u * 12, -h, C[0], k); p.tri(x - 3.4, 0, x + 3.4, 0, x + u * 11, -h + 3, i % 3 ? C[1] : C[2], k); p.line(x - 1, -2, x + u * 10, -h + 6, C[3 + (i % 2)], k); }
    debris(p, 46, t, 60, C, 130); debris(p, 40, t * 0.9, 24, BONE, 110, 11);
    cracks(p, 0, 0, 44, cl(t * 5), C, { seed: 8, arms: 9, sy: 0.12, hot: k }); const under = new Heat(); for (let i = -5; i <= 5; i++) under.lick(i * 4, 1, (26 - abs(i) * 3 + 4 * sin(t * 30 + i * 2)) * k * r, 3.6, i * 3, t * 24 + i); under.draw(p, C, { grain: 0.4, gain: 1.2, eat: (1 - k) * 0.5 });
    if (t < 0.22) flare(p, 0, -10, 40 * (1 - t * 2.4), 1, C, 5); p.glow(0, -26, 40, C[3], 0.35 * k);
  },
};

export function bakeRots() {
  const sheet = new Pixmap((D.tell + D.strike) * D.w, ROT_KEYS.length * D.h);
  for (const [row, key] of ROT_KEYS.entries()) {
    const C = fit(RAMPS[OF[key]], 6);
    for (let f = 0; f < D.tell + D.strike; f++) {
      const frame = createFrame(D.w, D.h), cell = new Pixmap(D.w, D.h);
      createFx({ meta: { name: key, size: [D.w, D.h], origin: [D.x, D.y], duration: 1, fps: 30, loop: false }, draw(p) {
        if (f < D.tell) return warn(p, key, (f + 1) / D.tell, C);
        const n = f - D.tell, t = (n + 1) / D.strike;
        // What travels keeps its whole shape for its seven live frames and dies over the last three.
        const k = ROTS[key].speed ? cl((D.strike - n) / 4) : cl((1.07 - t) / 0.45);
        STRIKE[key](p, t, C, k);
      } }, { x: D.x, y: D.y, light: 0.42 }).draw(frame);
      composite(frame, cell.data);
      sheet.blit(cell, f * D.w, row * D.h);
    }
  }
  return sheet;
}
