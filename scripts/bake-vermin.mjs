// The vermin of the Colosseum (T-146): a cricket, a spider, a maggot, a fly and a centipede, sculpted here from volumes,
// and their seventeen strikes, written on PixelFX core (lib/rot-fx.mjs). No stock modules, no sourced art.
// Run: node scripts/bake-vermin.mjs (needs the sibling pixelfx checkout, as the other bake scripts do).
import { writeFileSync } from 'node:fs';
import { Pixmap, hex, mix, bayer } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { Clay, stuff, grain } from './lib/sculpt.mjs';
import { bakeRots } from './lib/rot-fx.mjs';
import { RUN_FRAMES, gait, joint, widowStep } from '../src/game/world/gait.ts';
import { GAITS } from '../src/game/data/gaits.ts';
import { VERMIN, VERMIN_KINDS, VERMIN_SHEET as S } from '../src/game/data/vermin.ts';

const { sin, cos, PI, abs, max, min, floor, hypot, round, sqrt } = Math;
const C = S.cell, P = S.part;
const KINDS = VERMIN_KINDS.filter((k) => VERMIN[k].row >= 0);
const TOP = KINDS.length * 2 * C.h;
const sheet = new Pixmap(max(C.cols * C.w, P.angles * P.size), TOP + P.rows.length * P.size);

const HUSK = stuff('chitin', '#1c1009', '#3d2415', '#6b4426', '#a07240', '#d3ab66', '#f6e3a6');
const PUS = stuff('slime', '#1d1c0c', '#42431c', '#757a33', '#aab055', '#d9dc8c', '#fbfbd2');
const HAIRY = stuff('hair', '#07050a', '#140d16', '#261825', '#402838', '#653f4e', '#976a70');
const BELLY = stuff('slime', '#16060b', '#3a0d18', '#6e1826', '#a62d35', '#dc5c50', '#ffb096');
const GRUB = stuff('slime', '#2a1820', '#5b3a42', '#95696a', '#cba293', '#ecd0b6', '#fff5de');
const FLESH = stuff('flesh', '#23101a', '#4a2230', '#7c4048', '#b06a66', '#d89d8a', '#f6d6b8');
const SHELL = stuff('chitin', '#070609', '#14111a', '#262231', '#433a4e', '#6d6070', '#a79a98');
const BONE = stuff('bone', '#1b1520', '#3a2c36', '#6b5350', '#a08569', '#cdb894', '#efe6c6');
const WING = stuff('slime', '#161a1c', '#2c373a', '#4c6064', '#7a9595', '#b0c8bf', '#e6f4e4');
const GOLD = stuff('gold', '#1c0f0c', '#432613', '#7d4b1c', '#b98030', '#e9bd5a', '#fff0b4');
const CLOTH = stuff('cloth', '#12060c', '#2a0d18', '#4b1626', '#722438', '#9c3c4a', '#c9685f');

function pose(f) {
  const a = f < 4 ? (f / 4) * 2 * PI : f * 1.3;
  return {
    f, a, breath: f < 4 ? sin(a) : 0.3 * sin(a),
    wind: f >= 4 && f < 7 ? [0.4, 0.75, 1][f - 4] : 0,
    hit: f === 7 || f === 8 ? [1, 0.6][f - 7] : 0,
    go: f >= 9 && f < 12 ? f - 8 : 0,
    roar: f === 12 ? 1 : 0, dead: f >= 13 ? (f - 12) / 3 : 0,
  };
}

/** Running at you: low, mouth open. `u` is the moment of the stride. */
const running = (u) => ({ f: 0, a: u * 2 * PI, breath: sin(u * 4 * PI) * 1.4, wind: 0.2, hit: 0.2, go: 0, roar: 0, dead: 0, run: true, u });
/** A foot's step while it runs; nothing while it does not. */
const tread = (p, at, reach, lift) => (p.run ? gait(p.u + at, reach, lift, 0.5) : [0, 0]);

/** A jointed leg: hip, knee, ankle, claw, with hooks down its back edge. */
function leg(m, pts, r, { w = [5, 3.4, 2, 0.7], hooks = 5, size = 4, bias = 0 } = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], bow = i ? 0.5 : 1.4;
    const nx = -(y1 - y0), ny = x1 - x0, L = hypot(nx, ny) || 1;
    m.tube([[x0, y0, w[i]], [(x0 + x1) / 2 + (nx / L) * bow * 2, (y0 + y1) / 2 + (ny / L) * bow * 2, (w[i] + w[i + 1]) / 2 + (i ? 0 : 1.2)], [x1, y1, w[i + 1]]], r, { bias, tex: 0.08 });
    if (i) for (let k = 1; k <= hooks; k++) { const t = k / (hooks + 1), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, s = nx > 0 ? 1 : -1; m.ink(x, y, x + (s * nx / L) * size - 1, y + (s * ny / L) * size - 1.5, r[4]); }
  }
  for (const [x, y] of pts.slice(1, -1)) m.orb(x, y, 2.6, 2.6, r, { line: false, bias: 0.08 });
}
function hairs(m, cx, cy, rx, ry, n, c, len = 5, seed = 1, from = -PI, to = 0) {
  for (let i = 0; i < n; i++) { const t = from + ((i + grain(i * 3.1, seed) * 0.9) / n) * (to - from), q = len * (0.5 + grain(i * 1.7, seed + 9)); m.ink(cx + cos(t) * rx * 0.96, cy + sin(t) * ry * 0.96, cx + cos(t - 0.12) * (rx + q), cy + sin(t - 0.12) * (ry + q), c); }
}
/** Human teeth where none should be. */
function grin(m, x, y, w, open, r = BONE, tilt = 0) {
  m.pit(x, y + open / 2, w / 2 + 1.5, open / 2 + 2.6);
  m.pit(x, y + open / 2, w / 2 - 0.5, open / 2 + 1, hex('#3a0a12'));
  for (let i = 0; i < w; i++) { const u = i - w / 2, c = r[i % 3 === 0 ? 1 : 5 - (i % 3)]; const e = sqrt(max(0, 1 - (u / (w / 2)) ** 2)); for (let k = 0; k < 2.6 * e + 0.4; k++) { m.put(x + u, y + k - 1 + u * tilt, c); m.put(x + u, y + open - k + 1 + u * tilt, c); } }
}
/** A face pressed out from inside: brow, nose, cheeks, and one of four ways of screaming. */
function visage(m, x, y, q, tilt, n, open) {
  const c = cos(tilt), s = sin(tilt), at = (u, v) => [x + (u * c - v * s) * q, y + (u * s + v * c) * q], o = (u, v, a, b, opt) => m.orb(...at(u, v), a * q, b * q, FLESH, { rot: tilt, tex: 0, ...opt });
  o(0, 0.06, 0.92, 1.16, { bias: -0.04 }); o(0, -0.5, 0.74, 0.42, { line: false, bias: 0.06 });
  for (const k of [-1, 1]) { o(0.44 * k, 0.24, 0.3, 0.26, { line: false, bias: 0.05 }); m.pit(...at(0.36 * k, -0.12), 0.25 * q, 0.2 * q, m.out, tilt + k * [0.5, -0.4, 0.2][n % 3]); }
  o(0, 0.1, 0.13, 0.3, { line: false, bias: 0.14 });
  m.carve(...at(-0.62, -0.3), ...at(-0.12, -0.38 + (n % 2) * 0.12), -1.6); m.carve(...at(0.62, -0.3), ...at(0.12, -0.38 + (n % 2) * 0.12), -1.6);
  const gape = 0.18 + open * 0.16; m.pit(...at([0, 0.06, -0.06][n % 3], 0.66), (n === 1 ? 0.34 : 0.24) * q, gape * q, hex('#1a0509'), tilt); m.ink(...at(-0.14, 0.56 - gape * 0.4), ...at(0.14, 0.56 - gape * 0.4), BONE[4]);
  if (n !== 1) m.ink(...at(-0.36, 0.06), ...at(-0.4, 0.5), BELLY[2]); m.ink(...at(0.36, 0.06), ...at(0.4, 0.62), BELLY[2]);
}
function drip(m, x, y, n, c, wide = 1) { for (let i = 0; i < n; i++) m.put(x + sin(i * 0.5) * 0.6, y + i, i > n - 3 ? c[5] : c[3], i > n - 3 ? 1 : 0); if (wide > 1) m.orb(x, y + n, wide, wide + 0.8, c, { line: false }); }
/** Boils, each with its white head. */
function boils(m, list, r = PUS) { for (const [x, y, q] of list) { m.orb(x, y, q, q * 0.9, r); m.put(x - q * 0.2, y - q * 0.3, hex('#fffbe0'), 1); m.put(x - q * 0.2 + 1, y - q * 0.3, r[5], 1); } }

const VERM = hex(VERMIN.cricket.color);
const ART = {
  // ── The Screaming Cricket: a cave cricket the colour of old teeth, with a death's head on its saddle ────────
  cricket(m, p) {
    const jump = p.go, air = jump === 2, crouch = p.wind * 12 + (jump === 1 ? 14 : 0) + p.dead * 22, up = air ? -10 : 0;
    const Y = -48 + crouch + up + p.breath * 1.4, sway = p.breath * 2, t = p.a;
    const foot = () => (air ? -8 : 0);
    // Feelers, longer than the rest of it, ringed pale and dark.
    for (const [k, l] of [[1, 0.86], [0, 1]]) {
      m.tube([[58, Y - 16, 1.5], [80, Y - 50 - k * 12 + sway, 1.1], [68 - k * 20, Y - 88 + sin(t + k) * 5, 0.9], [12 - k * 34, Y - 100 * l + sin(t + k) * 8, 0.45]], HUSK, { tex: 0, bias: k ? -0.2 : 0.08 });
    }
    // The hind legs: a thigh like a ham, barred in chevrons, and a shin set with bone.
    const hind = (dx, bias) => {
      const [gx, gy] = tread(p, dx ? 0.5 : 0, 20, 16);
      const knee = air ? [-74 + dx, Y + 4] : [-52 + dx - p.wind * 6 + gx * 0.5, Y - 58 + crouch * 0.7 - p.roar * 8 + gy * 0.4], ank = air ? [-104 + dx, Y + 34] : [-80 + dx + gx - (p.run ? 0 : 4), -7 + gy];
      const hip = [-12 + dx, Y + 6], L = hypot(knee[0] - hip[0], knee[1] - hip[1]), ux = (knee[0] - hip[0]) / L, uy = (knee[1] - hip[1]) / L;
      const q = (u, v) => [hip[0] + ux * L * u - uy * v, hip[1] + uy * L * u + ux * v];
      // The shin first: the knee closes over it.
      m.tube([[...knee, 3.8], [(knee[0] + ank[0]) / 2 - 3, (knee[1] + ank[1]) / 2, 2.7], [...ank, 2.1]], HUSK, { bias: bias - 0.06 });
      for (let i = 1; i < 9; i++) { const u = i / 9, x = knee[0] + (ank[0] - knee[0]) * u, y = knee[1] + (ank[1] - knee[1]) * u; m.tube([[x - 1, y, 1.3], [x - 7 - (i % 2) * 2, y - 3.6, 0.4]], BONE, { tex: 0, bias: bias - 0.05 }); if (i % 2) m.tube([[x + 1, y, 1], [x + 5, y - 3, 0.4]], BONE, { tex: 0, bias: bias - 0.2 }); }
      for (const k of [-1, 0, 1]) m.tube([[ank[0], ank[1], 1.7], [ank[0] - 8, foot() - 3 + gy + k, 1.3], [ank[0] - 16 - k * 2, foot() - 1 + gy + k * 1.5 - 1, 0.5]], HUSK, { tex: 0, bias: bias + (k < 0 ? 0.08 : -0.08) });
      m.plate([q(-0.08, -6), q(0.1, -11.5), q(0.3, -13), q(0.55, -10.4), q(0.8, -6.4), q(1, -4.4), q(1.05, 0), q(1, 4.4), q(0.8, 5.6), q(0.5, 8.4), q(0.25, 10), q(0.04, 9), q(-0.1, 3)], HUSK, { round: 9, bias: bias + 0.06 });
      for (let i = 0; i < 8; i++) { const u = 0.1 + i * 0.105, w = 10.5 - i * 1.05; m.carve(...q(u + 0.08, -w), ...q(u, 0), -1.3, 0); m.carve(...q(u, 0), ...q(u + 0.08, w * 0.8), -1.3, 0); m.carve(...q(u + 0.13, -w), ...q(u + 0.05, 0), 0.8, 0); }
      m.carve(...q(0.02, 0.6), ...q(0.96, 0.4), 0.9, 0);
      m.orb(...knee, 5.2, 5, HUSK, { bias: bias + 0.12 }); m.carve(knee[0] - 3, knee[1] + 1, knee[0] + 3, knee[1] + 2, -1.4);
    };
    hind(13, -0.24);
    const limb = (x, o, at, near) => {
      const [gx, gy] = tread(p, at, 13, 12), k = [x + o + 6 + gx * 0.4, Y + (near ? 5 : -4) - p.hit * 6 + gy * 0.5], f = [x + o + 8 + gx, foot() + gy - 1], b = near ? 0.04 : -0.22;
      m.tube([[x, Y + 8, 4], [...k, 2.9]], HUSK, { bias: b }); m.tube([[...k, 2.9], [(k[0] + f[0]) / 2 + 2, (k[1] + f[1]) / 2, 2], [...f, 0.9]], HUSK, { bias: b });
      m.orb(...k, 3.2, 3.1, HUSK, { bias: b + 0.12 });
      for (let i = 1; i < 5; i++) { const u = i / 5; m.tube([[k[0] + (f[0] - k[0]) * u, k[1] + (f[1] - k[1]) * u, 0.9], [k[0] + (f[0] - k[0]) * u - 4, k[1] + (f[1] - k[1]) * u - 3, 0.35]], BONE, { tex: 0, bias: b - 0.1 }); }
      m.tube([[f[0], f[1], 1.1], [f[0] + 5, f[1] - 0.6, 0.6]], HUSK, { tex: 0, bias: b });
    };
    limb(22, 10, 0.25, false); limb(38, 18, 0.75, false);
    // The egg-spike, and the abdomen: eight plates sliding one under the next, split along the belly.
    m.tube([[-58, Y + 14, 2.6], [-90, Y + 4 - p.wind * 8, 1.7], [-108, Y - 8 - p.wind * 12, 0.5]], SHELL, { tex: 0 }); m.tube([[-56, Y + 10, 1.6], [-70, Y - 2, 1.2], [-78, Y - 14 + sin(t) * 2, 0.4]], HUSK, { tex: 0 });
    for (let i = 7; i >= 0; i--) {
      const x = 4 - i * 9, y = Y + 2 + i * 1.7 + (i === 3 ? -1 : 0), ry = 19.5 - i * 1.9 + p.breath * (i < 5 ? 0.7 : 0);
      m.orb(x + 1, y + ry * 0.3, 7.6, ry * 0.82, GRUB, { bias: -0.18, tex: 0 });
      m.orb(x, y - ry * 0.12, 8.6, ry * 0.92, HUSK, { bias: 0.05 - i * 0.012, keep: (X, V) => V < y + ry * 0.46 + (X - x) * 0.3 });
      m.carve(x - 5, y - ry * 0.7, x - 7, y + ry * 0.2, -1.4, 0); m.put(x - 2, y - ry * 0.46, HUSK[5]);
      if (i % 2 === 0) m.tube([[x + 1, y - ry * 0.98, 1.7], [x - 4, y - ry * 0.98 - 5, 0.4]], BONE, { tex: 0, bias: -0.1 });
    }
    // Where it split, something else has started breathing.
    m.pit(-26, Y + 13, 16, 6, hex('#2c0a10')); m.pit(-26, Y + 14, 13, 3.6, hex('#54121c'));
    for (let i = -3; i <= 3; i++) m.tube([[-26 + i * 4.6, Y + 6.6, 1.2], [-25.6 + i * 4.8, Y + 13, 1.1], [-26.4 + i * 4.6, Y + 19.4, 0.6]], BONE, { tex: 0 });
    drip(m, -18, Y + 19, 9 + p.breath * 2, PUS, 1.4); drip(m, -33, Y + 18, 6, PUS);
    // Wings, sawn together when it screams: old glass, leaded with veins.
    const saw = p.flight === undefined ? p.wind * 26 + p.roar * 34 + (p.hit ? 22 : 0) + (air ? 30 : 0) : 23 + 31 * sin(p.a);
    for (const [k, b] of [[12, -0.2], [0, 0.02]]) {
      const tip = [-68, Y - 12 - saw * 1.25 - k], mid = [-28, Y - 24 - saw * 0.95 - k * 0.6];
      m.plate([[12, Y - 10], [2, Y - 18 - saw * 0.3], [mid[0] - 2, mid[1] - 5], [tip[0] + 10, tip[1] - 5], tip, [tip[0] + 7, tip[1] + 5], [tip[0] + 15, tip[1] + 6], [mid[0] - 10, mid[1] + 12], [mid[0] + 6, mid[1] + 15], [0, Y - 8]], WING, { round: 5, bias: b, tex: 0 });
      for (let i = 0; i < 6; i++) { const u = 0.12 + i * 0.15; m.carve(10 + (tip[0] - 10) * u, Y - 13 + (tip[1] - Y + 13) * u - 6 * sin(u * PI), 10 + (tip[0] - 10) * u - 8, Y - 13 + (tip[1] - Y + 13) * u + 9 * sin(u * PI), -1.8, 0); }
      m.carve(8, Y - 13, mid[0], mid[1], -2, 1); m.carve(mid[0], mid[1], tip[0] + 6, tip[1], -2, 1); m.pit(mid[0] + 12, mid[1] + 9, 2, 1.6); m.pit(tip[0] + 18, tip[1] + 1, 1.6, 1.3);
    }
    hind(0, 0);
    // The saddle: one great plate, and the pattern on it looks back.
    m.orb(22, Y - 4, 19, 19, HUSK, { rot: 0.2, bias: 0.06 }); m.tube([[4, Y - 6, 1.7], [9, Y - 20, 2], [23, Y - 25, 2], [36, Y - 19, 1.6]], HUSK, { tex: 0, bias: 0.16, line: false }); m.tube([[6, Y + 6, 1.4], [18, Y + 14, 1.8], [33, Y + 11, 1.4]], HUSK, { tex: 0, bias: -0.08, line: false });
    m.orb(20, Y - 12, 8.8, 7.6, GRUB, { tex: 0, bias: -0.02, line: false }); m.orb(20.6, Y - 4, 5.2, 4.8, GRUB, { tex: 0, bias: -0.06, line: false });
    m.pit(16.4, Y - 11.4, 2.7, 3, HUSK[0], 0.2); m.pit(24.4, Y - 11.4, 2.7, 3, HUSK[0], -0.2); m.pit(20.4, Y - 6.6, 1, 1.6, HUSK[0]); for (let i = -2; i <= 2; i++) m.ink(20.6 + i * 1.9, Y - 3, 20.6 + i * 1.9, Y, HUSK[1]);
    boils(m, [[9, Y + 3, 2.8], [33, Y + 5, 2.4]]);
    limb(12, 2, 0, true); limb(30, 14, 0.5, true);
    // The bowed head: a long face, an eye like a lamp, and a mouthful of somebody's teeth.
    const hx = 47 + p.hit * 10 - p.wind * 6, hy = Y - 3 + p.breath - p.roar * 6, gape = 2 + p.wind * 6 + p.roar * 10 + p.hit * 7;
    m.tube([[34, Y - 2, 8], [hx - 4, hy, 9]], HUSK, { bias: -0.2 });
    m.tube([[hx + 1, hy + 15 + gape * 0.5, 5], [hx + 9, hy + 17 + gape * 0.8, 5.2], [hx + 15, hy + 13 + gape * 0.8, 2.4]], HUSK, { bias: -0.08 });
    m.plate([[hx - 13, hy - 9], [hx - 7, hy - 19], [hx + 4, hy - 21], [hx + 13, hy - 14], [hx + 17, hy - 2], [hx + 18, hy + 8], [hx + 14, hy + 13], [hx + 2, hy + 13], [hx - 8, hy + 10], [hx - 13, hy + 1]], HUSK, { round: 9, bias: 0.1 });
    m.carve(hx - 7, hy + 4, hx + 3, hy + 2, -1.5); m.carve(hx + 3, hy + 2, hx + 8, hy + 7, -1.5); m.carve(hx - 2, hy - 19, hx + 2, hy - 9, -1.4, 0); m.carve(hx + 11, hy - 3, hx + 15, hy + 5, 1, 0);
    m.pit(hx + 9, hy + 13 + gape * 0.4, 8, 2.4 + gape * 0.5, hex('#3a0a12'));
    for (let i = 0; i < 6; i++) { m.tube([[hx + 3 + i * 2.6, hy + 11, 1.2], [hx + 3 + i * 2.6, hy + 14.4 - (i % 2) * 0.8, 1]], BONE, { tex: 0, bias: 0.12 }); if (gape > 3) m.tube([[hx + 3.6 + i * 2.4, hy + 15 + gape * 0.86, 1], [hx + 3.6 + i * 2.4, hy + 12.4 + gape * 0.8, 0.8]], BONE, { tex: 0 }); }
    m.orb(hx + 4, hy - 7, 7.6, 8.6, SHELL, { rot: 0.2 });
    for (let j = -6; j <= 6; j += 2) for (let i = -5; i <= 5; i += 2) { const X = i + ((j / 2) & 1); if ((X / 6.4) ** 2 + (j / 7.4) ** 2 > 0.86) continue; m.put(hx + 4 + X, hy - 7 + j, X + j < -3 ? hex('#f8ffd0') : X + j < 3 ? VERM : hex('#6a7434'), 1); }
    m.ember(hx + 5, hy - 7, 1.3 + p.wind * 1.1); m.pit(hx - 7, hy - 8, 2, 2.4); m.ember(hx - 7, hy - 8, 1);
    for (const s of [0, 1]) m.tube([[hx + 1 + s * 11, hy + 17 + gape * 0.6, 1.9], [hx + 6 + s * 11, hy + 25 + gape * 0.8, 1.4], [hx + 2 + s * 9 + sin(t) * 2, hy + 31 + gape * 0.6, 0.6]], HUSK, { tex: 0 });
    drip(m, hx + 8, hy + 20 + gape, 8 + p.wind * 6, PUS, 1.3);
  },

  // ── The Widow of Hooks: a spider that wears the faces it has eaten on its back ────────────────────────────────
  spider(m, p) {
    const tuck = p.go === 2 ? 1 : 0, Y = -50 + p.wind * 8 - p.hit * 4 + p.breath * 1.6 + p.dead * 30, lean = p.hit * 12 - p.wind * 8;
    const K = 24 + p.wind * 14 + p.roar * 16, curl = p.dead;
    const legs = (near) => {
      for (let i = 0; i < 4; i++) {
        const s = i < 2 ? -1 : 1, k = i === 0 || i === 3 ? 1 : 0;
        const [gx, gy] = p.run ? widowStep(p.u, i, near, GAITS.spider.cycle) : [0, 0];
        const hx = lean * 0.6 + 8 + s * (6 + k * 5);
        const anchor = (near ? [-78, -38, 39, 80] : [-65, -24, 26, 66])[i];
        const reach = Math.abs(anchor - hx);
        // Weight shifts above fixed claws. Front legs test the air before a strike.
        const probe = i === 3 && p.f < 4 && !p.run ? Math.max(0, sin(p.a + (near ? 0 : PI))) : 0;
        let foot = [anchor + gx + probe * 4, (near ? 0 : -5) + gy - probe * 7];
        const hip = [hx, Y - 2];
        const flex = -gy / 22;
        // The lower two links fold as the toes lift. Solve the upper joint against
        // their projected span, then solve the ankle between that knee and the claw.
        const span = Math.min(hypot(foot[0] - hx, foot[1] - hip[1]) + 34, 96 + k * 4 - flex * 14);
        let knee = joint(...hip, ...foot, 46 + (near ? 0 : 4), span, s);
        // The middle pairs reach into depth, shortening both projected links.
        const scale = k ? 1 : Math.min(1, (span + 3 + flex * 4) / 101);
        let mid = joint(...knee, ...foot, 54 * scale, 47 * scale, s);
        if (i === 3 && !p.run && (p.wind || p.roar || p.hit)) {
          const lift = p.wind * 46 + p.roar * 56;
          knee = [hx + s * 36, Y - K - 12 - lift * 0.3];
          foot = [hx + s * (64 + p.hit * 18), -lift];
        }
        if (tuck) { knee = [hx + s * (30 + k * 12), Y - 34 - k * 8]; foot = [hx + s * (24 + k * 22), Y + 22 + k * 8]; }
        if (curl) { knee = [hx + s * (30 - curl * 8), Y - 26 * (1 - curl) - 12]; foot = [hx + s * (reach * (1 - curl * 0.8)), -6 - curl * 22]; }
        if (tuck || curl || (i === 3 && !p.run && (p.wind || p.roar || p.hit))) mid = [(knee[0] * 0.45 + foot[0] * 0.55) + s * 6, (knee[1] * 0.42 + foot[1] * 0.58)];
        leg(m, [[hx, Y - 2], knee, mid, foot], HAIRY, { w: [5.4, 4, 2.7, 0.7], hooks: 6, size: 4.5, bias: near ? 0.08 : -0.16 });
        // Every joint is ringed: the colour of what she has drunk.
        for (const [a, b, u] of [[knee, mid, 0.2], [knee, mid, 0.62], [mid, foot, 0.16], [mid, foot, 0.5]]) { const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, d = hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (a === knee ? 3.4 : 2.1) * (1 - u * 0.3); m.tube([[x, y, w], [x + (b[0] - a[0]) / d * 2.4, y + (b[1] - a[1]) / d * 2.4, w]], BELLY, { tex: 0, line: false, bias: near ? -0.12 : -0.34 }); }
        // Every foot is a hook.
        m.tube([[foot[0], foot[1] - 1, 1.6], [foot[0] + s * 5, foot[1] - 4, 1.2], [foot[0] + s * 6, foot[1] + 0, 0.4]], BONE, { tex: 0, bias: near ? 0 : -0.25 });
      }
    };
    legs(false);
    // The abdomen: swollen past sense, split, and full of her young.
    const bx = -34 + lean * 0.3 - (p.run ? cos(p.a) * 1.8 : 0), by = Y - 26 - p.wind * 8 + (p.run ? sin(p.a * 2 - 1) * 1.6 : p.breath * 1.5);
    m.orb(bx, by, 38 + p.breath, 33 + p.breath, HAIRY, { tex: 0.28, bias: 0.07 });
    // Bands of older hair over it, and the red glass that says whose web this is.
    for (let i = 0; i < 4; i++) m.tube([[bx - 34 + i * 7, by + 9 - i * 6, 0.8], [bx - 14 + i * 7, by - 21 - i * 2.4, 1.7], [bx + 16 + i * 4, by - 24 + i * 6, 0.8]], HAIRY, { bias: 0.24, line: false }); hairs(m, bx, by, 38, 33, 70, HAIRY[3], 6, 3, -PI * 1.15, PI * 0.15); hairs(m, bx, by, 33, 28, 46, HAIRY[4], 4, 5, -PI, 0);
    m.pit(bx - 4, by + 8, 17, 12, hex('#240610')); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 3 + (i % 3) * 3.4; m.orb(bx - 4 + cos(a) * q * 1.3, by + 8 + sin(a) * q * 0.8, 3.4, 3.1, BELLY, { bias: 0.12 }); m.put(bx - 5 + cos(a) * q * 1.3, by + 7 + sin(a) * q * 0.8, hex('#12040a')); m.put(bx - 3 + cos(a) * q * 1.3, by + 7 + sin(a) * q * 0.8, hex('#12040a')); }
    // The faces: pressed out from inside, mouths open.
    for (const [n, [x, y, q, tilt]] of [[-19, -14, 9, -0.3], [5, -20, 10.5, 0.08], [25, -4, 8, 0.45]].entries()) visage(m, bx + x, by + y, q, tilt, n, 0.4 + p.roar * 1.6 + p.wind * 0.8 + p.breath * 0.2);
    drip(m, bx - 12, by + 19, 12 + p.breath * 3, BELLY, 1.6); drip(m, bx + 5, by + 18, 8, BELLY);
    m.tube([[bx - 30, by + 18, 4], [bx - 38, by + 26, 2], [bx - 41, by + 32, 0.6]], HAIRY);
    // The front of her.
    const hx = 22 + lean, hy = Y - 8;
    m.orb(hx - 4, hy, 23, 18, HAIRY, { tex: 0.2, bias: 0.1 }); m.tube([[hx - 22, hy - 6, 1], [hx - 8, hy - 16, 2], [hx + 8, hy - 14, 1]], HAIRY, { bias: 0.28, line: false }); hairs(m, hx - 4, hy, 23, 18, 40, HAIRY[4], 5, 8, -PI, 0);
    for (const [x, y, q] of [[12, -4, 2.6], [4, -6, 2.9], [17, 0, 1.6], [-3, -9, 1.6], [9, -11, 1.5], [16, -9, 1.3], [1, 0, 1.3], [10, 3, 1.2]]) { m.pit(hx + x, hy + y, q + 1.2, q + 1.2); m.ember(hx + x, hy + y, q * 0.62 + p.wind * 0.4); }
    const gape = 4 + p.wind * 8 + p.roar * 10 - p.hit * 2;
    m.pit(hx + 12, hy + 12, 6 + gape * 0.3, 4 + gape * 0.4, hex('#3a0812'));
    for (const s of [-1, 1]) { m.orb(hx + 11 + s * (4 + gape * 0.4), hy + 9, 5.4, 7, BELLY, { rot: s * 0.2, bias: -0.1 }); m.tube([[hx + 11 + s * (5 + gape * 0.5), hy + 14, 3], [hx + 11 + s * (7 + gape * 0.7), hy + 22, 2.2], [hx + 11 + s * (2 + gape * 0.3), hy + 31 + p.hit * 5, 0.5]], BONE, { tex: 0.05 }); drip(m, hx + 11 + s * (2 + gape * 0.3), hy + 31, 5 + p.wind * 5, PUS); }
    for (const s of [-1, 1]) m.tube([[hx + 8 + s * 8, hy + 6, 2.6], [hx + 20 + s * 8, hy + 14, 2.2], [hx + 24 + s * 6, hy + 24 + sin(p.a + s) * 3, 0.8]], HAIRY, { bias: 0.06 });
    legs(true);
  },

  // ── The Maggot Bishop: a heap of grub in a dead bishop's mitre, with the bishop's arms still on it ────────────
  maggot(m, p) {
    const heave = p.go ? [0.2, 1, 0.5][p.go - 1] : 0, sag = p.dead * 46, sq = p.wind * 8 - p.hit * 3, b = p.breath;
    const lean = p.hit * 22 - p.wind * 12 + heave * 14;
    // The tail of it, folded on the sand, with lesser grubs at work in it.
    m.tube([[-14, -16, 18], [-48 + heave * 14, -18 - heave * 10, 17 + b], [-80 + heave * 26, -11, 10], [-100 + heave * 30, -7, 4]], GRUB, { bias: -0.1, tex: 0.12 });
    for (let i = 0; i < 6; i++) { const x = -32 - i * 11 + heave * (10 + i * 3), q = 17 - i * 2; for (let y = -q; y <= q; y++) m.put(x - sqrt(max(0, 1 - (y / q) ** 2)) * 3, -17 + i * 1.5 + y, GRUB[y < 0 ? 3 : 1]); }
    // Rolls, one on another, each a little off the last.
    const rolls = [[0, -22, 41, 25], [3, -44, 36, 21], [6, -63, 31, 19], [10, -81, 25, 17], [14, -97, 20, 14]];
    const at = (i) => { const [x, y, rx, ry] = rolls[i], k = i / 4; return [x + lean * k * k + sin(p.a + i * 0.9) * 1.6, y + sag * k * 0.8 + sq * k - abs(sin(p.a + i)) * 1.2, rx + sin(p.a + i * 1.4) * 1.8 + p.wind * (2 - k * 2) * 2, ry + p.wind * 1.5]; };
    for (let i = 0; i < 5; i++) {
      const [x, y, rx, ry] = at(i); m.orb(x, y, rx, ry, GRUB, { tex: 0.14, bias: 0.02 + i * 0.01 });
      // Skin folded over skin: each roll creased where it sits on the next.
      for (const [u, v, w] of [[-0.72, 0.1, 0.26], [-0.3, 0.42, 0.34], [0.34, 0.3, 0.3], [0.66, -0.06, 0.2]]) { m.carve(x + u * rx, y + v * ry, x + (u + w * 0.5) * rx, y + (v + 0.12) * ry, -1.2, 0.8); m.carve(x + (u + w * 0.5) * rx, y + (v + 0.12) * ry, x + (u + w) * rx, y + (v + 0.04) * ry, -1.2, 0.8); }
      for (let k = -8; k <= 8; k++) { const u = k / 8; m.put(x + u * rx * 0.92, y + ry * 0.78 * sqrt(1 - u * u * 0.8), GRUB[1]); m.put(x + u * rx * 0.92, y + ry * 0.78 * sqrt(1 - u * u * 0.8) - 1, GRUB[2]); }
      // Stubs of feet, in pairs, that never stop.
      for (const s of [-0.5, -0.1, 0.35, 0.7]) { const X = x + s * rx, yy = y + ry * 0.8; m.tube([[X, yy, 2.6], [X + sin(p.a * 1 + s * 9 + i) * 2, yy + 5, 1.2]], GRUB, { bias: -0.05, tex: 0 }); }
    }
    boils(m, [[-22, -30, 4.5], [24, -26, 3.6], [-14, -52, 3.4], [26, -56, 4.6], [30, -16, 3], [-4, -70 + sag * 0.5, 3], [-32, -18, 3.4]]);
    // Mouth of another worm, eating its way out of the belly.
    m.pit(12, -40, 9, 7, hex('#2e0a14')); for (let i = 0; i < 10; i++) { const a = i * 0.63; m.tube([[12 + cos(a) * 9, -40 + sin(a) * 7, 1.3], [12 + cos(a) * 4.5, -40 + sin(a) * 3.5, 0.4]], BONE, { tex: 0, line: false }); }
    const worm = sin(p.a) * 3; m.tube([[12, -40, 3.4], [22 + worm, -48, 3.6], [31 + worm, -45 + worm, 3.2], [36 + worm, -41 + worm, 2]], GRUB, { bias: 0.1, tex: 0.05 }); m.put(37 + worm, -41 + worm, hex('#1a0508')); m.put(36 + worm, -43 + worm, hex('#1a0508')); drip(m, 11, -33, 12, PUS, 1.8);
    // The stole, and the bishop's own arms.
    const [nx, ny] = at(3), [hx0, hy0] = at(4);
    for (const s of [-1, 1]) m.cloth(ny - 6, ny + 44, (v) => nx + s * 14 - 4 + sin(v * 4 + p.a) * 1.5, (v) => nx + s * 14 + 4 + sin(v * 4 + p.a) * 1.5, CLOTH, { folds: 2, torn: 0.4, seed: 5 + s });
    // Gold thread on the stole: an orphrey down each edge and three crosses that have slipped.
    for (const s of [-1, 1]) for (let i = 0; i < 30; i++) { const v = i / 44, X = nx + s * 14 + sin(v * 4 + p.a) * 1.5, V = ny - 6 + i * 1.1; if (i % 3) { m.put(X - 3.4, V, GOLD[i % 2 ? 4 : 3]); m.put(X + 3.4, V, GOLD[i % 2 ? 3 : 2]); } if (i % 10 === 5) { m.ink(X - 1.4, V, X + 1.4, V, GOLD[4]); m.ink(X, V - 2, X, V + 3, GOLD[5]); } }
    for (const s of [-1, 1]) {
      const up = p.wind * 40 + p.roar * 46, ex = nx + s * (27 + p.wind * 3), ey = ny + 18 - up * 0.4 + sag * 0.2, wx = nx + s * (24 + p.roar * 10) + p.hit * 20 + (s > 0 ? 12 : -4), wy = ny + 34 - up * 1.25 - p.hit * 10;
      m.tube([[nx + s * 19, ny + 4, 4.4], [ex, ey, 3.2], [wx, wy, 2.4]], FLESH, { bias: -0.06 });
      for (let i = -2; i <= 2; i++) m.tube([[wx, wy, 1.4], [wx + cos(-PI / 2 * (up ? 1 : -1) + i * 0.35) * 9, wy + sin(-PI / 2 * (up ? 1 : -1) + i * 0.35) * 9, 0.5]], FLESH, { tex: 0 });
      if (s > 0) { const top = wy - 44, bot = min(-1, wy + 40); m.tube([[wx, bot, 1.3], [wx + 1, top, 1.3]], BONE, { tex: 0.05, smooth: false }); m.tube([[wx + 1, top, 1.8], [wx + 4, top - 11, 1.8], [wx + 13, top - 12, 1.7], [wx + 15, top - 3, 1.4], [wx + 8, top, 0.8]], GOLD, { tex: 0.05 }); m.ember(wx + 9, top - 5, 1.8 + p.wind); }
    }
    // The head: all mouth, ring inside ring of teeth, under the mitre.
    const hx = hx0 + 6 + p.hit * 8, hy = hy0 - 14 + p.roar * -4 + p.dead * 4, gape = 6 + p.wind * 5 + p.roar * 8 + p.hit * 6;
    m.orb(hx, hy, 18, 16, GRUB, { bias: 0.05 }); const ring = max(9, gape + 3);
    m.orb(hx + 5, hy + 2, ring + 2.4, ring * 0.94 + 2.4, FLESH, { tex: 0, bias: 0.02 }); m.pit(hx + 5, hy + 2, ring, ring * 0.94, hex('#5a121e')); m.pit(hx + 5.6, hy + 2.6, ring * 0.7, ring * 0.66, hex('#2a0710')); m.pit(hx + 6, hy + 3, ring * 0.34, ring * 0.32);
    for (const [q, n, l, b] of [[ring * 0.66, 9, 0.3, -0.2], [ring + 0.6, 12, 0.42, 0.1]]) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI + (b > 0 ? 0.13 : 0.4); m.tube([[hx + 5 + cos(a) * q, hy + 2 + sin(a) * q * 0.94, 1.7], [hx + 5 + cos(a) * q * (1 - l), hy + 2 + sin(a) * q * 0.94 * (1 - l), 0.4]], BONE, { tex: 0, bias: b }); }
    for (const [x, y] of [[-8, -8], [-11, -2], [-5, -12]]) { m.pit(hx + x, hy + y, 2, 2); m.ember(hx + x, hy + y, 0.8); }
    drip(m, hx + 4, hy + gape + 2, 12 + p.wind * 8, PUS, 2);
    const my = hy - 12; m.cloth(my - 34, my + 4, (v) => hx - 2 - 15 * sin(min(1, v * 1.15) * PI * 0.5) - (v < 0.1 ? 0 : 1), (v) => hx - 2 + 15 * sin(min(1, v * 1.15) * PI * 0.5), CLOTH, { folds: 2, torn: 0.06, seed: 2, deep: 0.4 });
    m.ink(hx - 2, my - 34, hx - 2, my + 1, GOLD[4]); m.ink(hx - 9, my - 16, hx + 5, my - 16, GOLD[4]); for (let i = -16; i <= 13; i++) { m.put(hx - 2 + i + 1, my + 1, GOLD[i % 4 ? 3 : 5]); m.put(hx - 2 + i + 1, my + 2, GOLD[2]); } m.ember(hx - 2, my - 16, 1.4);
    for (let i = 0; i < 4; i++) { const x = -60 + i * 37, w = sin(p.a + i * 2) * 2; m.tube([[x, -3, 2], [x + 6, -5 - abs(w), 2.3], [x + 12, -2, 1.2]], GRUB, { tex: 0, bias: 0.08 }); }
  },

  // ── The Lord of Flies: carrion wings, a beggar's ribs, and ten thousand eyes ──────────────────────────────────
  fly(m, p) {
    const beat = p.f % 2 ? 1 : -1, Y = -62 + p.breath * 2 + p.wind * -6 + p.hit * 12 + p.dead * 42, lean = p.hit * 14 - p.wind * 8 + p.go * 3;
    // Wings: a blur of cell and vein.
    const wing = (s, bias) => {
      const lift = p.dead ? 8 : (p.flight ? -10 + 34 * sin(p.a - s * .58) : beat * 24) + p.roar * 18;
      const fold = p.flight ? 18 * max(0, cos(p.a - s * .58)) : 0;
      const tip = [-66 - s * 10 + fold, Y - 50 - lift - s * 12];
      // A pane of old membrane, ragged behind, leaded with veins and burnt through in places.
      const root = [-2, Y - 14], lead = (u) => [root[0] + (tip[0] - root[0]) * u, root[1] + (tip[1] - root[1]) * u - 9 * sin(u * PI)], trail = (u) => [root[0] + (tip[0] + 26 - root[0]) * u, root[1] + (tip[1] + 41 - root[1]) * u + 5 * sin(u * PI)];
      const back = []; for (let k = 9; k >= 1; k--) { const u = k / 9, [x, y] = trail(u); back.push([x, y]); if (k > 1) { const [a, b] = trail(u - 0.055), [c, d] = lead(u - 0.055); back.push([a + (c - a) * 0.13, b + (d - b) * 0.13]); } }
      m.plate([root, lead(0.2), lead(0.45), lead(0.7), lead(0.9), tip, [tip[0] + 3, tip[1] + 11], [tip[0] + 13, tip[1] + 27], ...back], WING, { round: 5, bias: bias - 0.04, tex: 0 });
      const mid = (u, v) => { const [a, b] = lead(u), [c, d] = trail(u); return [a + (c - a) * v, b + (d - b) * v]; };
      for (const v of [0.26, 0.5, 0.75]) for (let k = 0; k < 8; k++) m.carve(...mid(0.1 + k * 0.105, v * (0.5 + k * 0.07)), ...mid(0.205 + k * 0.105, v * (0.57 + k * 0.07)), -2.2, 0.9);
      for (let k = 0; k < 6; k++) { const u = 0.3 + k * 0.115; m.carve(...mid(u, 0.03), ...mid(u - 0.03, 0.26 + (k % 2) * 0.2), -2, 0); m.carve(...mid(u + 0.05, 0.5), ...mid(u + 0.02, 0.9), -2, 0); }
      m.tube([[...root, 2.4], [...lead(0.3), 1.7], [...lead(0.7), 1.2], [...tip, 0.5]], SHELL, { bias: bias + 0.12, tex: 0 });
      for (const [u, v, q] of [[0.52, 0.4, 2.4], [0.74, 0.66, 1.9], [0.86, 0.3, 1.5], [0.36, 0.72, 1.6]]) m.pit(...mid(u, v), q, q * 1.3, hex('#0b1012'), 0.6);
    };
    wing(1, -0.2);
    // Legs trail under it, and one still holds something.
    const legs = (near) => { for (let i = 0; i < 3; i++) { const x = -4 + i * 12, sw = sin(p.a + i * 1.5 + near) * 4; leg(m, [[x, Y + 8], [x + (i - 1) * 16 + 4 + lean * 0.4, Y + 20 + sw - p.wind * 12], [x + (i - 1) * 24 + p.hit * 12, Y + 42 + sw - p.wind * 18 + p.hit * 6]], SHELL, { w: [3.4, 2.4, 0.8], hooks: 5, size: 3.6, bias: near ? 0.04 : -0.2 }); } };
    legs(0);
    // The belly has burst, and there were people in it.
    m.tube([[-6, Y + 2, 18], [-30, Y + 12, 23 + p.breath * 1.5], [-52, Y + 24, 15], [-66, Y + 33, 4]], SHELL, { tex: 0.22, bias: 0.03 });
    for (let i = 0; i < 6; i++) { const x = -14 - i * 9, y = Y + 5 + i * 4.4, q = 22 - i * 2.2; for (let k = -q; k <= q; k++) m.put(x - sqrt(max(0, 1 - (k / q) ** 2)) * 5, y + k, k < -q * 0.2 ? hex('#5d8a6a') : SHELL[1]); }
    m.pit(-30, Y + 20, 16, 10, hex('#3a0b14')); for (let i = -3; i <= 3; i++) m.tube([[-30 + i * 4.8, Y + 10, 1.2], [-31 + i * 5.4, Y + 21, 1.3], [-29 + i * 4.4, Y + 30, 0.7]], BONE, { tex: 0.05 });
    for (const [x, y] of [[-38, 24], [-24, 26]]) { m.orb(-0 + x, Y + y, 4.4, 5, BONE, { bias: -0.05 }); m.pit(x - 1.6, Y + y - 0.6, 1, 1.3); m.pit(x + 1.6, Y + y - 0.6, 1, 1.3); m.pit(x, Y + y + 2.6, 1, 0.8); }
    m.tube([[-22, Y + 28, 2], [-16, Y + 40, 1.8], [-21, Y + 52 + p.breath * 3, 1.5], [-14, Y + 60, 0.8]], BELLY, { bias: 0.04 }); drip(m, -36, Y + 31, 12, BELLY, 1.6); drip(m, -27, Y + 33, 8, PUS);
    // The thorax, bristling.
    m.orb(8, Y, 20, 18, SHELL, { tex: 0.2, bias: 0.06 }); hairs(m, 8, Y, 20, 18, 44, SHELL[4], 8, 4, -PI * 1.1, PI * 0.1); for (let i = -1; i <= 1; i++) m.ink(-6 + i * 2, Y - 8 + i * 6, 22 + i * 2, Y - 10 + i * 6, hex('#4f7d60')); boils(m, [[2, Y + 6, 3], [14, Y + 8, 2.4]]);
    wing(0, 0.1); legs(1);
    // The eyes: cells, and in every cell the same small light.
    const hx = 33 + lean, hy = Y + 1 + p.hit * 3;
    m.orb(hx, hy + 2, 14, 15, SHELL, { bias: 0.03 });
    for (const [x, y, rx, ry, b] of [[8, -7, 9, 11, -0.1], [-4, -8, 12, 14, 0.08]]) {
      m.orb(hx + x, hy + y, rx, ry, BELLY, { bias: b });
      for (let j = -ry + 2; j < ry - 1; j += 3) for (let i = -rx + 2; i < rx - 1; i += 3) { const X = i + ((j / 3) & 1 ? 1.5 : 0); if ((X / rx) ** 2 + (j / ry) ** 2 > 0.8) continue; m.put(hx + x + X, hy + y + j, hex('#2a0610')); m.put(hx + x + X + 1, hy + y + j, (i + j) % 2 ? m.glow : BELLY[5], 1); }
    }
    m.ember(hx - 6, hy - 12, 1.6 + p.wind * 1.4); m.ember(hx + 9, hy - 10, 1.2 + p.wind);
    // Feelers, and the sponge it drinks with.
    for (const s of [0, 1]) m.tube([[hx + 8 + s * 4, hy - 4, 1.8], [hx + 17 + s * 4, hy - 12 + s * 3, 1.4], [hx + 22 + s * 3, hy - 22 + sin(p.a + s) * 3, 0.5]], SHELL, { tex: 0 });
    const r = 12 + p.wind * 8 + p.roar * 12 + p.hit * 8; m.tube([[hx + 6, hy + 11, 4.4], [hx + 13, hy + 13 + r * 0.5, 3], [hx + 8 + p.hit * 6, hy + 14 + r, 3.6]], FLESH, { bias: -0.04 });
    m.orb(hx + 8 + p.hit * 6, hy + 17 + r, 8, 4.4, BELLY); for (let i = -3; i <= 3; i++) m.ink(hx + 8 + p.hit * 6 + i * 2, hy + 15 + r, hx + 8 + p.hit * 6 + i * 2.3, hy + 20 + r, BELLY[1]); drip(m, hx + 7 + p.hit * 6, hy + 21 + r, 10, PUS, 1.8); drip(m, hx + 12 + p.hit * 6, hy + 20 + r, 6, PUS);
    for (let i = 0; i < 14; i++) { const a = i * 2.4 + p.a * 2, q = 40 + (i % 5) * 12; m.put(cos(a) * q, Y + sin(a * 1.3) * q * 0.7, SHELL[5]); m.put(cos(a) * q + 1, Y + sin(a * 1.3) * q * 0.7, SHELL[1]); }
  },
};

const RIM = { cricket: '#e4ecb0', spider: '#d78a96', maggot: '#fdf3d2', fly: '#a9d8c0' };

function creature(row, kind, p) {
  const m = new Clay(C.w, C.h, C.x, C.y, VERMIN[kind].color);
  ART[kind](m, p);
  m.rim(hex(RIM[kind]), 0.4);
  const img = m.p;
  for (let y = 0; y < C.h; y++) for (let x = 0; x < C.w; x++) {
    const c = img.get(x, y);
    if (!(c & 255)) continue;
    if (y > C.y + 4 && kind !== 'fly') { img.put(x, y, 0); continue; }
    if (p.dead > 0.4) {
      // It runs: what was firm goes to slime from the top down.
      const n = grain(x * 0.18 + row * 30, y * 0.1) * 0.7 + (y / C.h) * 0.45, k = (p.dead - 0.4) * 1.1;
      if (n < k) img.put(x, y, 0); else if (n < k + 0.06) img.put(x, y, hex('#c9d472')); else img.put(x, y, mix(c, hex('#1c210e'), p.dead * 0.4));
    }
  }
  return img;
}
for (const [row, kind] of KINDS.entries()) for (let f = 0; f < C.frames; f++) sheet.blit(creature(row, kind, pose(f)), (f % C.cols) * C.w, (row * 2 + floor(f / C.cols)) * C.h);
// The two that run on their legs (T-150).
const runs = new Pixmap(RUN_FRAMES * C.w, (3 + S.stride.length) * C.h);
for (let f = 0; f < RUN_FRAMES; f++) {
  const a = f / RUN_FRAMES * PI * 2;
  const flap = { ...pose(10), a, breath: cos(a), flight: true };
  runs.blit(creature(0, 'cricket', flap), f * C.w, 2 * C.h);
  runs.blit(creature(3, 'fly', flap), f * C.w, 3 * C.h);
}
for (let f = 0; f < RUN_FRAMES; f++) {
  runs.blit(creature(0, 'cricket', running(f / RUN_FRAMES)), f * C.w, 0);
  S.stride.forEach((row, i) => {
    const u = (i + f / RUN_FRAMES) / S.stride.length;
    runs.blit(creature(1, 'spider', running(u)), f * C.w, row * C.h);
  });
}

// ── The Thousand-Legged King, a part at a time, turned in the light rather than turned as a picture ─────────────
// He stands like a man and trails like a worm. Along a part x runs toward the head; +y is the belly, -y the back, so a
// part turned straight up shows its belly to whoever he faces. His belly is a mouth, stitched shut until he feeds.
const PLATE = stuff('chitin', '#130812', '#2a1120', '#471a26', '#6c2a2a', '#954132', '#c8744c');
const HULL = stuff('chitin', '#1f0e1c', '#482331', '#7d453e', '#ad6c4b', '#d1985e', '#f3cd90');
const LIMB = stuff('chitin', '#140912', '#351a2c', '#64323b', '#985546', '#c47f5e', '#ecb98c');
const BEAK = stuff('bone', '#1f1517', '#46322a', '#775a41', '#a6855c', '#cfb485', '#f2e4ba');
function part(name, angle) {
  const m = new Clay(P.size, P.size, P.size / 2, P.size / 2, VERMIN.centipede.color), c = cos(angle), s = sin(angle);
  m.under = 0.22;
  const K = name.startsWith('back') ? 0.86 : name.startsWith('thin') || name === 'tail' ? 0.62 : /^(torso|maw)/.test(name) ? 1.3 : 1;
  const R = (x, y) => [(x * c - y * s) * K, (x * s + y * c) * K], Q = (q) => max(0.45, q * K);
  const tube = (pts, r, o) => m.tube(pts.map(([x, y, q]) => [...R(x, y), Q(q)]), r, o), orb = (x, y, rx, ry, r, o = {}) => m.orb(...R(x, y), rx * K, ry * K, r, { ...o, rot: angle + (o.rot ?? 0) });
  const ink = (x0, y0, x1, y1, k, l) => m.ink(...R(x0, y0), ...R(x1, y1), k, l), pit = (x, y, rx, ry, k) => m.pit(...R(x, y), rx * K, ry * K, k, angle), ember = (x, y, r) => m.ember(...R(x, y), r);
  const phase = (Number(name.at(-1)) || 0) / 4 * 2 * PI;
  /** A plate of the back, torn into points along its trailing edge. */
  const plate = (long, lift, n, w = 1) => {
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0.5 : i / (n - 1), y = -8 - u * 15 * w;
      tube([[8, y, 7], [-7, y - 2 - lift * u * 0.4, 6.4], [-14 - long * (0.55 + 0.45 * sin(u * 2.6 + 0.5)), y - 3 - lift * (0.35 + u * 0.65), 0.5]], PLATE, { bias: -0.06 + u * 0.06, tex: 0.22 });
    }
    orb(2, -14 * w, 13, 12 * w, PLATE, { bias: 0.02, tex: 0.26, line: false });
    ink(12, -5, 13, -20 * w, PLATE[5]); ink(-4, -9, -15, -11 - lift * 0.3, PLATE[1]); ink(-3, -16, -14, -19 - lift * 0.5, PLATE[1]); ink(6, -22 * w, -8, -24 * w - lift * 0.2, PLATE[4]);
  };
  if (name.startsWith('neck') || name.startsWith('torso') || name.startsWith('maw')) {
    const neck = name.startsWith('neck'), maw = name.startsWith('maw'), W = neck ? 0.8 : 1;
    const sw = sin(phase) * 3;
    // The far arms, past the belly: they never stop feeling for something.
    tube([[0, 17 * W, 3.4], [5 + sw, 29 * W, 2.8], [-7 + sw, 37 * W + abs(sw), 1.9], [-15 + sw * 1.6, 33 * W, 0.5]], LIMB, { bias: -0.2, tex: 0.05 });
    // The belly: one broad rib of it, soft, lit from the front.
    orb(0, 5, 14, 21 * W, HULL, { bias: 0.15, tex: 0.12 });
    for (let y = -12; y <= 25 * W; y += 0.8) { const e = sqrt(max(0, 1 - ((y - 5) / (21 * W)) ** 2)); ink(-13 * e, y, -11 * e, y, HULL[0]); ink(-10 * e, y, -9 * e, y, HULL[2]); ink(11 * e, y, 12 * e, y, HULL[5]); }
    if (maw) {
      // Unstitched: lips, two rows of teeth, and a fire a long way down.
      pit(0, 8, 14, 11.5, HULL[1]); pit(0, 8, 14, 9.5, hex('#4d0b17')); pit(0, 8, 13, 5.5, hex('#1a0309'));
      for (let i = -2; i <= 2; i++) for (const k of [-1, 1]) { const x = i * 5.4 + (k > 0 ? 2.4 : 0); tube([[x, 8 + k * 10, 2], [x - 0.5, 8 + k * 5, 1.4], [x - 1.5, 8 + k * 0.6, 0.4]], BONE, { tex: 0.03, bias: 0.08 }); }
      ember(-6, 8, 1.6 + (phase ? 0.8 : 0)); ember(5, 9, 1.1 + (phase ? 0 : 0.8)); for (let i = 0; i < 6; i++) ink(-2 - i, 16 + (i % 3), -4 - i, 16 + (i % 3), PUS[4], 1);
    } else if (!neck) {
      ink(-13, 8, 13, 8, HULL[0]); ink(-13, 9, 13, 9, HULL[1]); for (let i = -2; i <= 2; i++) { ink(i * 5, 4, i * 5 + 2, 13, BONE[5]); ink(i * 5 + 1, 5, i * 5 + 3, 13, HULL[0]); }
    } else { ink(-9, 6, 9, 6, HULL[2]); }
    if (neck) { for (let i = 0; i < 3; i++) { const y = -10 - i * 7; tube([[9, y, 9], [-5, y - 6 - i * 2, 11.5 - i], [-18 - i, y - 12 - i * 4, 8], [-30 - i, y - 17 - i * 6, 0.5]], PLATE, { bias: -0.06 + i * 0.05, tex: 0.16 }); } for (let i = 0; i < 4; i++) ink(-12 - i * 4, -20 - i * 2, -9 - i * 4, -25 - i * 3, PLATE[1]); ink(9, -8, 5, -28, PLATE[5]); } else plate(8, 6, 3);
    // The near arms, out from under the plate.
    tube([[2, -10 * W, 3.4], [1 - sw * 0.5, -2 * W, 3], [-8 - sw, 1 * W + abs(sw) * 0.5, 2.1], [-17 - sw, -5 * W, 0.5]], LIMB, { bias: 0.1, tex: 0.06 }); ink(2, -9, 2 - sw * 0.5, -3, LIMB[5]);
  } else if (name.startsWith('back') || name.startsWith('thin')) {
    // Two legs a side, rowing out of step; the far pair first.
    for (const [far, x0] of [[1, 6], [1, -6], [0, 7], [0, -5]]) {
      const ph = phase + x0 * 0.35 + far * 2.1, sw = sin(ph) * 7, up = max(0, cos(ph)) * 6, g = name.startsWith('thin') ? 4 : 0;
      tube([[x0, 5, 3.6], [x0 + 6 + sw * 0.4, 15 - up, 3], [x0 + sw, 20 - up + g, 2], [x0 - 4 + sw * 1.3, 29 - up + g * 2, 0.5]], LIMB, { bias: far ? -0.26 : 0.08, tex: 0.05 });
      if (!far) ink(x0 + 2, 6, x0 + 6 + sw * 0.4, 13 - up, LIMB[5]);
    }
    orb(0, 3, 13, 12, HULL, { bias: -0.14 }); plate(8, 4, 3); orb(-2, -22, 2.4, 2, PLATE, { bias: 0.15, line: false });
  } else if (name === 'tail') {
    for (const x of [8, 0]) tube([[x, 6, 2.8], [x + 5, 17, 2.2], [x - 2, 30, 0.5]], LIMB, { tex: 0.04 });
    // Two long feelers behind: he has a front at both ends.
    for (const k of [-1, 1]) tube([[-10, -4 + k * 3, 4], [-30, -12 + k * 8, 3], [-50, -30 + k * 9, 2], [-62, -56 + k * 14, 0.5]], PLATE, { bias: k < 0 ? 0.1 : -0.12, tex: 0.06 });
    orb(0, 1, 15, 11, HULL, { bias: -0.12 }); plate(10, 2, 3, 0.8);
  } else {
    const bite = name === 'bite' ? 1 : 0, o = bite ? 10 : 2;
    // The far feeler and the far fang.
    tube([[10, -10, 2.4], [28, -24, 2], [44, -18 - bite * 8, 1.5], [54, 2 - bite * 14, 0.5]], LIMB, { bias: -0.22, tex: 0.04 });
    tube([[6, 13, 4.4], [18, 22 + o, 3.6], [29, 17 + o, 0.5]], LIMB, { bias: -0.2 });
    // The hood's last and greatest plates, lying over the brow.
    for (const [y, l, b] of [[-2, 22, -0.1], [-11, 30, -0.04], [-19, 32, 0.04]]) tube([[8, y + 4, 8], [-10, y, 10], [-18 - l * 0.45, y - 3, 6.5], [-18 - l, y - 5 + (y + 2) * 0.35, 0.5]], PLATE, { bias: b, tex: 0.24 });
    orb(-4, 4, 17, 15, HULL, { bias: -0.1 });
    // The throat, then the jaw.
    pit(16, 11 + o * 0.4, 12, 5 + o * 0.5, hex('#3b0914')); tube([[0, 13 + o * 0.3, 6], [14, 16 + o, 4.6], [27, 12 + o, 2], [30, 9 + o, 0.5]], BEAK, { bias: -0.14, tex: 0.14 });
    for (let i = 0; i < 6; i++) tube([[10 + i * 3.4, 14 + o, 1.2], [10.6 + i * 3.4, 9 + o - (i % 2) * 2, 0.4]], BONE, { tex: 0, line: false });
    // The beaked mask, horn over bone.
    orb(4, -5, 17, 14, PLATE, { bias: 0.03, tex: 0.2 });
    tube([[3, -3, 11], [15, -2, 9.5], [25, 0, 7], [29, 2, 4.6]], BEAK, { bias: 0.02, tex: 0.18 });
    ink(8, -10, 24, -8, BEAK[5]); pit(27, -2, 2, 2.6); pit(23, -3, 1.2, 2); ink(6, 3, 17, 1, BEAK[1]); ink(17, 1, 22, 4, BEAK[1]); ink(16, -10, 18, -5, BEAK[1]); ink(18, -5, 16, -2, BEAK[1]);
    for (let i = 0; i < 6; i++) tube([[9 + i * 3.7, 6, 1.5], [9 + i * 3.7, 11 + (i % 2) * 3, 0.4]], BONE, { tex: 0, line: false, bias: 0.1 });
    // Eyes: a big one sunk under the brow, and three small ones that learned to see later.
    pit(10, -6, 5, 3.8); ember(11, -6, 2 + bite * 0.7); for (const [x, y] of [[1, -2], [-3, 2], [2, 4]]) { pit(x, y, 1.9, 1.9); ember(x, y, 0.7); }
    tube([[0, -13, 5], [10, -13, 4.4], [19, -9, 1]], PLATE, { bias: 0.1, tex: 0.16 });
    // The crown, sunk in until the shell closed over its rim.
    tube([[-10, -18, 3], [0, -20, 3.2], [10, -17, 2.4]], GOLD, { bias: -0.05, tex: 0.1 }); for (const [x, y, h] of [[-9, -19, 11], [-2, -21, 15], [5, -20, 12], [11, -17, 8]]) tube([[x, y, 2.2], [x - 1, y - h * 0.5, 1.5], [x - 2, y - h, 0.5]], GOLD, { bias: 0.04, tex: 0.05 }); ember(-1, -20, 1);
    // The near feeler sweeps out and down; the near fang closes last.
    tube([[12, -13, 2.8], [30, -32, 2.3], [48, -30 - bite * 8, 1.7], [58, -10 - bite * 14, 0.5]], LIMB, { bias: 0.12, tex: 0.04 });
    tube([[-6, 11, 5.4], [8, 24 + o * 0.8, 4.6], [22, 25 + o, 3], [30, 18 + o, 0.5]], LIMB, { bias: 0.1, tex: 0.1 }); ink(-3, 13, 8, 22 + o * 0.8, LIMB[5]);
    for (let i = 0; i < 4 + bite * 6; i++) ink(27 - (i >> 2), 15 + o + i, 27 - (i >> 2), 16 + o + i, PUS[4], 1);
  }
  m.rim(hex('#ffc48a'), 0.34);
  return m.p;
}
for (const [row, name] of P.rows.entries()) for (let a = 0; a < P.angles; a++) sheet.blit(part(name, ((P.from + a * P.step) / 180) * PI), a * P.size, TOP + row * P.size);
void bayer; void round;

const out = process.argv[2] ?? new URL('../src/game/world/', import.meta.url);
writeFileSync(typeof out === 'string' ? `${out}/vermin.png` : new URL('vermin.png', out), encodePNG(sheet));
writeFileSync(typeof out === 'string' ? `${out}/vermin-run.png` : new URL('vermin-run.png', out), encodePNG(runs));
writeFileSync(typeof out === 'string' ? `${out}/rot-fx.png` : new URL('rot-fx.png', out), encodePNG(bakeRots()));
