// The seventeen strikes of the Colosseum (T-146), written frame by frame on PixelFX core: eight frames of warning, ten of
// strike and ruin. What is drawn stands inside the box the game tests (ROTS), give or take loose drops and sparks.
import { createFrame, createFx, composite, fit } from '../../../pixelfx/src/core/index.js';
import { Pixmap } from './pixmap.ts';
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
  if (key === 'stomp') p.ring(0, -2, 40 * (1.2 - u * 0.7), 1, C[4], a * 0.7);
  if (key === 'fangs') for (const s of [-1, 1]) p.tri(s * 18, -h, s * 11, -h, s * 13, -h + 12 + u * 5, BONE[4], a);
}

const STRIKE = {
  spear(p, t, C, k) {
    const f = out3(t * 7);
    for (const [i, x] of [-5, 0, 5].entries()) { const y = -92 * (1 - f) - (i === 1 ? 0 : 5), L = 62 - i * 6; p.line(x, y - L, x, y - 8, BONE[1], k); p.line(x + 1, y - L, x + 1, y - 8, BONE[4], k); p.tri(x - 2, y - 10, x + 4, y - 10, x + 1, min(0, y), BONE[5], k); p.circle(x + 1, y - L, 2, BONE[3], k); p.dot(x + 1, y - L - 1, BONE[5], k); if (f < 1) p.line(x, y - L - 24, x, y - L, C[4], 0.5 * k); }
    if (t > 0.12) { debris(p, 18, t - 0.1, 16, C, 80); p.ellipse(0, 0, 10 + t * 10, 2.4, C[3], k * 0.8); }
    p.glow(0, -10, 22, C[3], 0.5 * k);
  },
  skull(p, t, C, k) {
    // A burning skull that rolls, jaw going: loops while it travels.
    const b = sin(t * 40) * 1.2;
    for (let i = 0; i < 26; i++) { const q = (rnd(i, 1) + t * 3) % 1, x = 2 - q * 30, y = -8 - sin(q * 5 + i) * 4 - q * 9 * rnd(i, 3); p.circle(x, y, (1 - q) * 4.4, C[q < 0.3 ? 4 : q < 0.6 ? 3 : 2], k * (1 - q * 0.6)); }
    p.circle(2, -9 + b * 0.3, 8, C[0], k); p.circle(2, -9 + b * 0.3, 7, BONE[3], k); p.circle(0, -11 + b * 0.3, 4.6, BONE[4], k);
    p.circle(5, -9, 2.1, C[0], k); p.circle(-0.5, -9, 1.9, C[0], k); p.dot(5, -9, C[5], k); p.dot(-0.5, -9, C[5], k);
    for (let i = 0; i < 5; i++) p.line(1 + i * 1.8, -4, 1 + i * 1.8, -2 + b * 0.7, i % 2 ? BONE[5] : BONE[1], k);
    p.glow(0, -8, 22, C[3], 0.7 * k);
  },
  wisp(p, t, C, k) {
    const y = -34;
    for (let i = 0; i < 22; i++) { const q = (rnd(i, 1) + t * 2.6) % 1; p.circle(-q * 34, y + sin(q * 7 + i * 2) * 6, (1 - q) * 3.4, C[q < 0.4 ? 4 : 2], k * (1 - q) * 0.9); }
    p.circle(2, y, 7.4, C[0], k); p.circle(2, y, 6.2, C[4], k); p.ellipse(5, y + 4, 2, 3 + sin(t * 30), C[0], k);
    p.ellipse(5, y - 2, 1.6, 2.4, C[0], k); p.ellipse(0, y - 2, 1.5, 2.2, C[0], k); p.dot(5, y - 2, C[5], k); p.dot(0, y - 2, C[5], k);
    p.glow(0, y, 24, C[4], 0.6 * k);
  },
  geyser(p, t, C, k) {
    const H = 72 * out3(t * 6);
    for (let y = 0; y < H; y++) { const v = y / 72, W = (6 + 8 * sin(v * 3 + 0.6) + sin(y * 0.5 - t * 40) * 1.6) * k; for (let x = -W; x <= W; x++) { const u = abs(x) / max(1, W); p.dot(x, -y, u > 0.8 ? C[1] : u > 0.45 ? C[2] : (y + floor(t * 40)) % 7 < 3 ? C[3] : C[2], k); } p.dot(-W * 0.4, -y, C[4], k * 0.8); }
    for (let i = 0; i < 24; i++) { const a = -PI * (0.12 + 0.76 * rnd(i, 1)), q = t * (36 + rnd(i, 2) * 26); p.circle(cos(a) * q, min(0, -H * 0.9 + sin(a) * q + t * t * 90), 1.8 * (1 - t), C[3 + (i % 2)], k); }
    p.ellipse(0, 0, 15 + t * 6, 3, C[1], k); p.ellipse(0, 0, 11, 2, C[3], k);
  },
  chirr(p, t, C, k) {
    // Sound you can see: three bows of it, standing on the sand.
    for (let i = 0; i < 3; i++) { const x0 = 8 - i * 8, r = 15 - i * 2.4 + sin(t * 44 + i) * 1.2; for (let a = -1.45; a <= 0.1; a += 0.05) { const x = x0 + cos(a) * r * 0.5, y = sin(a) * r; p.dot(x, y, C[i ? 4 - (i > 1 ? 1 : 0) : 5], k); p.dot(x - 1, y, C[3 - (i > 1 ? 1 : 0)], k); p.dot(x - 2, y, C[2], k * 0.7); } }
    for (let i = 0; i < 12; i++) { const q = (rnd(i, 5) + t * 4) % 1; p.dot(12 - q * 34, -1 - rnd(i, 6) * 14 * q, C[4 + (i & 1)], k * (1 - q)); }
    p.ellipse(0, 0, 13, 1.6, C[2], k); p.glow(4, -8, 18, C[4], 0.55 * k);
  },
  stomp(p, t, C, k) {
    const r = out3(t * 3.4);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = s * (6 + i * 5) * (0.5 + r * 0.5), h = (30 - i * 3) * (1 - (t - 0.1) * 0.9) * (0.7 + rnd(i, s + 4) * 0.5); if (h > 2) { p.tri(x - 4, 0, x + 4, 0, x + s * 5, -h, C[0], k); p.tri(x - 2.6, 0, x + 2.6, 0, x + s * 4, -h + 2, C[2 + (i % 2)], k); p.line(x, -2, x + s * 3.5, -h + 4, C[4], k); } }
    debris(p, 70, t, 40, C, 95); for (let i = 0; i < 10; i++) { const a = -PI * (i + 0.5) / 10, q = 10 + r * 28; p.line(cos(a) * q * 0.6, sin(a) * q * 0.4, cos(a) * q, sin(a) * q * 0.7, C[5], k * (1 - t)); }
    p.ellipse(0, 0, 36 * r, 4, C[1], k); p.ellipse(0, 0, 30 * r, 2.6, C[3], k * 0.8); p.glow(0, -8, 40, C[3], 0.6 * k * (1 - t));
  },
  kick(p, t, C, k) {
    const q = out3(t * 6);
    for (let j = 0; j < 5; j++) for (let a = -1.35; a < 0.25; a += 0.02) { const r = 40 - j * 3.4, u = (a + 1.35) / 1.6; if (u > q) break; p.dot(-18 + cos(a) * r * 1.15, -4 + sin(a) * r * 0.92, C[j === 1 ? 5 : j < 3 ? 4 : 2], k * (0.4 + u * 0.6)); }
    for (let i = 0; i < 4; i++) { const a = -1.2 + i * 0.42; p.tri(-18 + cos(a) * 36, -4 + sin(a) * 33, -18 + cos(a + 0.12) * 36, -4 + sin(a + 0.12) * 33, -18 + cos(a + 0.05) * 48, -4 + sin(a + 0.05) * 42, BONE[4], k * cl(q * 4 - i)); }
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
    const H = 86 * out3(t * 5.5);
    for (let y = 0; y < H; y++) { const v = y / 86, W = (9 + 7 * v + sin(y * 0.22 - t * 26) * 2.2 + sin(y * 0.61 + t * 17)) * k; for (let x = -W; x <= W; x++) { const u = x / max(1, W), n = rnd(floor(x / 2) + 40, floor((y + t * 160) / 3)); p.dot(x, -y, abs(u) > 0.86 ? C[0] : abs(u) > 0.62 ? C[1] : n > 0.86 ? C[5] : n > 0.5 ? C[3] : C[2], k); } }
    for (let i = 0; i < 9; i++) { const y = (rnd(i, 4) * 86 + t * 70) % 86, x = (rnd(i, 5) - 0.5) * 18; if (y < H) { p.ellipse(x, -y, 3.4, 1.8, GRUB[1], k); p.ellipse(x - 0.5, -y - 0.4, 2.4, 1.1, GRUB[4], k); p.dot(x + 2.4, -y, C[0], k); } }
    for (let i = 0; i < 20; i++) { const a = -PI * rnd(i, 1), q = t * (30 + rnd(i, 2) * 30); p.circle(cos(a) * q, min(0, -H + sin(a) * q * 0.7 + t * t * 120), 2.4 * (1 - t), C[3 + (i % 2)], k); }
    p.ellipse(0, 0, 17 + t * 7, 3.4, C[1], k); p.ellipse(0, 0, 13 + t * 5, 2.2, C[3], k); p.glow(0, -30, 34, C[3], 0.4 * k);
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
    const y = -35;
    for (let i = 0; i < 74; i++) { const a = rnd(i, 1) * 2 * PI + t * (18 + rnd(i, 2) * 20), q = sqrt(rnd(i, 3)), x = cos(a) * 17 * q + sin(i + t * 30), yy = y + sin(a * 1.3 + i) * 8 * q; p.rect(round(x), round(yy), 2, 1, C[i % 5 === 0 ? 4 : 1], k); p.dot(round(x) + (floor(t * 60 + i) & 1), round(yy) - 1, C[3], k * 0.8); }
    p.circle(3, y, 5, C[0], k * 0.9); p.circle(1, y - 1, 1.2, C[5], k); p.circle(6, y - 1, 1.2, C[5], k); p.line(1, y + 3, 6, y + 3, C[4], k);
    for (let i = 0; i < 16; i++) { const q = (rnd(i, 7) + t * 2.4) % 1; p.dot(-14 - q * 26, y + (rnd(i, 8) - 0.5) * 16, C[2 + (i % 2)], k * (1 - q)); } p.glow(2, y, 22, C[4], 0.35 * k);
  },
  dive(p, t, C, k) {
    const f = out3(t * 7), r = 30 * out3(t * 3);
    if (f < 1) for (let i = 0; i < 5; i++) p.line(-10 + i * 5, -D.y + 4, -6 + i * 3, -46 * (1 - f), C[4], 0.5);
    for (let i = 0; i < 60; i++) { const a = -PI * rnd(i, 1), q = r * (0.4 + rnd(i, 2) * 0.7); p.rect(round(cos(a) * q), round(sin(a) * q * 1.35 * (1 - t * 0.5)), 2, 1, C[i % 4 ? 1 + (i % 2) : 4], k); }
    for (let i = 0; i < 9; i++) { const a = -PI * (i + 0.5) / 9, L = 16 + 20 * out3(t * 5); p.tri(cos(a - 0.1) * 8, sin(a - 0.1) * 7, cos(a + 0.1) * 8, sin(a + 0.1) * 7, cos(a) * L, sin(a) * L * 1.1, C[3 + (i % 2)], k * cl(1.3 - t * 1.6)); }
    p.ellipse(0, 0, r, 3.4, C[1], k); p.ellipse(0, 0, r * 0.8, 2, C[4], k); debris(p, 56, t, 24, C, 80); p.glow(0, -12, 36, C[4], 0.55 * k * (1 - t * 0.6));
  },
  venom(p, t, C, k) {
    const H = 78 * out3(t * 6);
    for (const [s, w] of [[-1, 3.4], [1, 3.4], [0, 5]]) for (let y = 0; y < H; y++) { const x = s * (4 + 7 * sin(y * 0.075 + t * 9 + (s + 1))), W = w * k * (1 - y / 110); p.rect(round(x - W), -y, round(W * 2), 1, C[s ? 2 : 3], k); p.dot(x - W * 0.4, -y, C[s ? 4 : 5], k); p.dot(x - W, -y, C[0], k); p.dot(x + W, -y, C[0], k); }
    for (let i = 0; i < 14; i++) { const q = (rnd(i, 4) + t * 1.8) % 1; p.ring((rnd(i, 5) - 0.5) * 28, -q * 76, 1.4 + rnd(i, 6) * 1.6, 1, C[4], k * (1 - q)); }
    p.ellipse(0, 0, 15 + t * 8, 3, C[1], k); p.ellipse(0, 0, 11 + t * 6, 2, C[4], k); debris(p, 26, t, 18, C, 110); p.glow(0, -26, 30, C[4], 0.5 * k);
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
    for (let i = 0; i < 10; i++) { const a = -PI * (i + 0.5) / 10, q = 12 + r * 30; p.line(cos(a) * q * 0.5, sin(a) * q * 0.4, cos(a) * q, sin(a) * q, C[5], k * cl(1 - t * 2.4)); }
    p.ellipse(0, 0, 25 + t * 4, 4.6, C[0], k); p.ellipse(0, 0, 20, 3, C[2], k); p.glow(0, -30, 44, C[3], 0.65 * k);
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
