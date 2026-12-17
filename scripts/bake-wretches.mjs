// The wretches of the East Road and its delves (T-142): five creatures and four wardens, sculpted from volumes, and
// their five blows, written on PixelFX core. No stock modules, no sourced art.
// Run: node scripts/bake-wretches.mjs [out.png] (needs the sibling pixelfx checkout, as the other bake scripts do).
import { writeFileSync } from 'node:fs';
import { createFrame, createFx, composite, fit, sparkle } from '../../pixelfx/src/core/index.js';
import { Pixmap, hex, mix } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { Clay, ramp, grain } from './lib/sculpt.mjs';
import { RUN_FRAMES, gait, joint } from '../src/game/world/gait.ts';
import { BLOWS, BLOW_KEYS, isWarden, WRETCHES, WRETCH_KINDS, WRETCH_SHEET as S } from '../src/game/data/wretches.ts';

const { sin, cos, PI, abs, max, min, round, floor, sqrt } = Math;
const N = S.small, G = S.warden, F = S.frames;
const sheet = new Pixmap(max(N.w * F + S.blow.w * S.blow.frames, G.w * F), N.h * 5 + G.h * 4);

const BONE = ramp('#1b1520', '#3a2c36', '#6b5350', '#a08569', '#cdb894', '#efe6c6');
const GREY = ramp('#12141c', '#262b36', '#434c55', '#6a7671', '#98a592', '#cdd5b4');
const CLOTH = ramp('#0a0810', '#17121d', '#2a202c', '#43313a', '#624a4c', '#8a6b62');
const TEAL = ramp('#050b10', '#0b1a20', '#143036', '#22504f', '#3a7a70', '#6bb39b');
const IRON = ramp('#0b0c12', '#1b1d27', '#31343f', '#555961', '#8a8d8c', '#d0cfc0');
const HIDE = ramp('#1a0d12', '#371a1e', '#5e2c2b', '#8a4a3d', '#b5745a', '#dda883');
const VEIL = ramp('#07050f', '#120d22', '#21183a', '#372857', '#57407f', '#8468b0');
const PUS = ramp('#14160d', '#2a2f16', '#4b5220', '#767b30', '#a7a74c', '#dcd887');
const BRASS = ramp('#140d1a', '#2d1f2e', '#553a3c', '#8a6346', '#c29a5a', '#f0d68e');

/** Clay that grows: the same figure drawn larger keeps its one-pixel lines. */
class Big extends Clay {
  constructor(w, h, x, y, glow, k) { super(w, h, x, y, glow); this.k = k; }
  tube(p, r, o) { super.tube(p.map(([x, y, q]) => [x * this.k, y * this.k, q * this.k]), r, o); }
  orb(x, y, a, b, r, o) { const k = this.k; super.orb(x * k, y * k, a * k, b * k, r, o); }
  pit(x, y, a, b, c, t, l) { const k = this.inEmber ? 1 : this.k; super.pit(x * k, y * k, a * k, b * k, c, t, l); }
  ember(x, y, r, h) { const k = this.k; this.inEmber = true; super.ember(x * k, y * k, r * (1 + (k - 1) * 0.6), h); this.inEmber = false; }
  cloth(y0, y1, l, q, r, o) { const k = this.k; super.cloth(y0 * k, y1 * k, (v) => l(v) * k, (v) => q(v) * k, r, o); }
  line(a, b, c, d, col, lit) { const k = this.k; super.ink(a * k, b * k, c * k, d * k, col, lit); }
}

function pose(f) {
  const a = f < 4 ? (f / 4) * 2 * PI : 0;
  return { a, step: f < 4 ? sin(a) : 0, bob: f < 4 ? abs(cos(a)) : 0, wind: f >= 4 && f < 7 ? [0.45, 0.8, 1][f - 4] : 0, hit: f === 7 ? 1 : f === 8 ? 0.65 : 0, tired: f === 9 ? 1 : 0, dead: f >= 10 ? (f - 9) / 2 : 0 };
}
/** A warden running (T-150): bent forward, its legs at full stretch. `u` is the moment of the stride. */
const running = (u) => ({ a: u * 2 * PI, step: sin(u * 2 * PI), bob: abs(cos(u * 2 * PI)) * 1.6, wind: 0, hit: 0.35, tired: 0, dead: 0, run: true, u });
/** One running leg: hip, the foot's place at rest, its bones, its stride. */
function legs(m, p, hip, at, bone, reach, lift, r, w, near, phase = near ? 0 : 0.5, bend = 1) {
  const [gx, gy] = gait(p.u + phase, reach, lift, 0.4), fx = at[0] + gx, fy = at[1] + gy, [kx, ky] = joint(hip[0], hip[1], fx, fy, bone, bone, bend);
  m.tube([[...hip, w[0]], [kx, ky, w[1]], [fx, fy, w[2]], [fx + 3.4, fy + 0.6, w[2] * 0.7]], r, { bias: near ? 0.04 : -0.2, smooth: false });
}
function claws(m, x, y, dir, len, r, n = 3, spread = 0.36) {
  for (let i = 0; i < n; i++) { const a = dir + (i - (n - 1) / 2) * spread; m.tube([[x, y, 1.1], [x + cos(a) * len * 0.6, y + sin(a) * len * 0.6, 0.8], [x + cos(a + 0.25) * len, y + sin(a + 0.25) * len, 0.35]], r, { tex: 0 }); }
}
function face(m, x, y, s, r, eye, jaw = 0, tilt = 0) {
  const c = cos(tilt), n = sin(tilt), at = (u, v) => [x + (u * c - v * n) * s, y + (u * n + v * c) * s];
  m.orb(...at(2.4, 5.6 + jaw), 3.4 * s, 1.7 * s, r, { rot: tilt }); m.pit(...at(3, 3.8 + jaw / 2), 2.8 * s, (1 + jaw / 2) * s);
  m.orb(...at(0, 0), 5.6 * s, 5 * s, r, { rot: tilt }); m.orb(...at(3, 2.2), 3.2 * s, 2.4 * s, r, { rot: tilt, line: false });
  m.pit(...at(2.4, 0), 1.7 * s, 1.8 * s); m.pit(...at(5.4, 0.2), 1 * s, 1.5 * s); m.ember(...at(2.6, 0.2), eye); m.ember(...at(5.3, 0.3), eye * 0.7);
  for (let i = 0; i < 3; i++) m.line(...at(1.6 + i * 1.5, 3.6), ...at(1.6 + i * 1.5, 4.6), r[5]);
}

const ART = {
  // Starved long after it was buried: a spine, a ribcage, and hands that dug the way out.
  ghoul(m, p, big) {
    const Y = -13 + p.tired * 3 + p.hit * 2 - p.wind * 1.5 + p.bob * 0.8, L = p.hit * 7 - p.wind * 4;
    if (p.run) for (const s of [-1, 1]) legs(m, p, [-7 + L * 0.3, Y + 3], [-8, -1.4], 6.6, 8, 5.5, GREY, [2.8, 2.1, 1.4], s > 0, s > 0 ? 0 : 0.14, -1);
    else for (const s of [-1, 1]) { const k = p.step * s * 5; m.tube([[-7 + L * 0.3, Y + 3, 2.8], [-9 + k, Y + 8, 2.2], [-6 + k * 1.3, -1, 1.5], [-3 + k * 1.3, -0.6, 1]], GREY, { bias: s < 0 ? -0.2 : -0.02 }); }
    m.tube([[-9 + L * 0.2, Y + 3, 3.4], [-4 + L * 0.5, Y - 5, 4.6], [4 + L, Y - 5, 4.2], [8 + L, Y - 4, 2.6]], GREY, { tex: 0.2 });
    for (let i = 0; i < 5; i++) { const x = -7 + i * 3 + L * 0.6; m.tube([[x, Y - 6 - sin(i * 0.8) * 3, 1.1], [x - 1.6, Y - 10 - sin(i * 0.8) * 3, 0.4]], BONE, { tex: 0 }); m.line(x + 1, Y - 4, x + 2, Y + 1, GREY[1]); }
    for (const s of [-1, 1]) { const [gx, gy] = p.run ? gait(p.u + (s > 0 ? 0.5 : 0.62), 9, 7, 0.4) : [0, 0], r = p.wind * 12, hx = p.run ? 12 + gx : 13 + L * 1.5 + s * 2 - p.step * s * 5 - p.wind * 8 + p.hit * 4, hy = -3 - r - (s > 0 ? p.wind * 4 : 0) + p.hit * 1 + gy; m.tube([[5 + L, Y - 3, 2.2], [9 + L - p.wind * 5, Y + 1 - r * 0.7, 1.6], [hx, hy, 1.2]], GREY, { bias: s < 0 ? -0.16 : 0.06 }); claws(m, hx, hy, p.wind ? -0.5 : 0.7, big ? 6.5 : 6, BONE); }
    face(m, 11 + L * 1.2, Y - 9 + p.tired * 3, big ? 0.92 : 0.88, GREY, 0.9 + p.wind * 0.4, p.wind * 2 + p.hit * 2.4, 0.16 - p.wind * 0.3);
    if (big) {
      // The Cellarer: an iron collar with the keys of every door it ate behind, and apples gone to stone.
      m.tube([[5 + L, Y - 1, 1.5], [8 + L, Y - 5, 1.7], [7 + L, Y - 10, 1.4]], IRON, { tex: 0 });
      for (let i = 0; i < 3; i++) { m.line(6 + L + i, Y, 5 + L + i * 2 + p.step, Y + 6, BRASS[4]); m.line(5 + L + i * 2 + p.step, Y + 6, 7 + L + i * 2 + p.step, Y + 6, BRASS[5]); }
      for (let i = -1; i <= 2; i++) m.tube([[8 + L * 1.2 + i * 2.4, Y - 13, 1], [6 + L * 1.2 + i * 3, Y - 19 - (i & 1) * 2, 0.4]], BONE, { tex: 0 });
    }
  },
  // A drowned bellman's robe with no one in it, following its own lamp.
  lantern(m, p, big) {
    const sw = p.step * 1.4, Y = -34 + p.tired * 4 - p.wind * 2, W = (t) => sin(p.a + t);
    m.cloth(Y + 2, -1, (v) => -5 - v * 5 + W(v * 4) * 2 * v, (v) => 5 + v * 3 + W(v * 4 + 1) * 2 * v, big ? VEIL : TEAL, { folds: 4, phase: p.a, torn: 0.5, seed: 5, deep: 1 });
    for (let i = 0; i < 4; i++) m.tube([[-3 + i * 2, -11, 1], [-5 + i * 3 + W(i) * 2, -2, 0.4]], big ? VEIL : TEAL, { tex: 0 });
    for (const s of [-1, 1]) m.tube([[0, Y + 5, 3], [s * 6, Y + 4, 2.2]], big ? VEIL : TEAL);
    // The arm and the lamp.
    const ax = 12 + p.hit * 4 - p.wind * 3, ay = Y + 4 - p.wind * 11 + p.hit * 5 + p.tired * 4;
    m.tube([[5, Y + 5, 2], [9, Y + 8 - p.wind * 6, 1.6], [ax, ay, 1]], GREY);
    const lx = ax + 2 + sw, ly = ay + 9;
    m.line(ax, ay, lx, ly - 4, BRASS[4]); m.orb(lx, ly, 3.4, 4, IRON); m.ember(lx, ly, 2 + p.wind); for (const s of [-1, 0, 1]) m.line(lx + s * 2.4, ly - 3, lx + s * 2.4, ly + 3, BRASS[2 + abs(s)], 1); m.tube([[lx - 3, ly - 4, 0.8], [lx, ly - 6, 0.8], [lx + 3, ly - 4, 0.8]], BRASS, { tex: 0 });
    // The hood, and what looks out.
    m.orb(1, Y - 3, 6.4, 7.4, big ? VEIL : TEAL, { tex: 0.18 }); m.tube([[-3, Y - 8, 3], [-7, Y - 10, 1.4], [-9 + sw, Y - 6, 0.5]], big ? VEIL : TEAL);
    m.pit(3.4, Y - 2, 3.4, 5); m.ember(3, Y - 3, 0.9 + p.wind * 0.3); m.ember(5.4, Y - 3, 0.7 + p.wind * 0.3);
    if (big) { for (let i = -2; i <= 2; i++) { m.tube([[1 + i * 2.6, Y - 9, 1.2], [1 + i * 3.2, Y - 16 + abs(i) * 2, 0.4]], BRASS, { tex: 0 }); } m.tube([[-5, Y - 8, 1.2], [1, Y - 10, 1.3], [7, Y - 8, 1.2]], BRASS, { tex: 0 }); for (let i = 0; i < 8; i++) { const a = p.a / 8 + i * PI / 4; m.ember(cos(a) * 15, Y + 12 + sin(a) * 6, 0.6); } }
  },
  // The hangmen's hangman. The hood was sewn on; the cleaver was not.
  flayer(m, p, big) {
    const Y = -38 + p.tired * 5 + p.hit * 4 - p.wind * 2 + p.bob, L = p.hit * 6 - p.wind * 4;
    if (p.run) for (const s of [-1, 1]) legs(m, p, [s * 3, Y + 19], [1, -2.6], 10, 12, 8, CLOTH, [4.8, 3.8, 2.8], s > 0);
    else for (const s of [-1, 1]) { const k = p.step * s * 5; m.tube([[s * 4, Y + 20, 4.6], [s * 5 + k + 1, -10, 3.6], [s * 5 + k, -2, 3], [s * 5 + k + 4, -1.4, 2]], CLOTH, { bias: s < 0 ? -0.14 : 0.06 }); }
    // Far arm with a hook.
    m.tube([[-6 + L, Y + 4, 4], [-13 + L, Y + 13, 3], [-12 + L + p.step * 2, Y + 21, 2.2]], HIDE, { bias: -0.2 }); m.tube([[-12 + L + p.step * 2, Y + 22, 0.9], [-11 + L, Y + 28, 0.9], [-7 + L, Y + 28, 0.8], [-6 + L, Y + 24, 0.4]], IRON, { tex: 0 });
    m.orb(L * 0.7, Y + 9, 11, 12, HIDE, { tex: 0.2 }); m.orb(1 + L * 0.6, Y + 16, 10, 7, HIDE, { line: false, bias: 0.04 });
    for (let i = 0; i < 4; i++) m.line(-5 + i * 3 + L * 0.7, Y + 4 + i * 2, -2 + i * 3 + L * 0.7, Y + 3 + i * 2, HIDE[1]);
    // The apron, stiff with use.
    m.cloth(Y + 9, p.run ? -13 : -7, (v) => -6 - v * (p.run ? 6 : 2) + L * 0.6 * (1 - v), (v) => 9 + v * (p.run ? -3 : 2) + L * 0.6 * (1 - v), CLOTH, { folds: 2.5, torn: 0.24, seed: 8, dots: [0.07, hex('#7c1f22'), hex('#a5332c')] }); m.tube([[-9 + L * 0.6, Y + 10, 1.2], [1 + L * 0.6, Y + 12, 1.3], [11 + L * 0.6, Y + 9, 1.2]], BRASS, { tex: 0 });
    // The hood.
    const hx = 3 + L * 1.1, hy = Y - 5; m.orb(hx, hy, 6.6, 7.6, CLOTH, { bias: 0.1 }); m.tube([[hx - 3, hy - 5, 4], [hx - 5, hy - 12, 1.6], [hx - 9, hy - 13, 0.5]], CLOTH, { bias: 0.1 }); m.pit(hx + 3.4, hy, 3, 1.5); m.ember(hx + 2.4, hy, 0.9 + p.wind * 0.5); m.ember(hx + 5.2, hy, 0.7 + p.wind * 0.4); for (let i = 0; i < 4; i++) m.line(hx + i * 1.6, hy + 4, hx + i * 1.6 + 0.6, hy + 6, BONE[3]);
    // The near arm and the cleaver: straight up in the wind-up, down to the floor in the blow.
    const t = p.wind ? -PI / 2 - 0.5 * p.wind : p.hit ? 0.55 : p.tired ? 0.9 : 0.5 + p.step * 0.06, sx = 8 + L, sy = Y + 4, hx2 = sx + cos(t) * 12, hy2 = sy + sin(t) * 12 + (p.wind ? 0 : 3);
    const b = p.wind ? -PI / 2 + 0.2 - p.wind * 0.5 : p.hit ? 0.42 : p.tired ? 0.75 : -0.35, ux = cos(b), uy = sin(b), len = big ? 25 : 22;
    for (let i = 7; i < len; i++) { const w = big ? 8.5 : 7.5; for (let j = -2; j < w; j += 0.5) { const x = hx2 + ux * i - uy * j, y = hy2 + uy * i + ux * j, edge = j > w - 1.4; m.put(x * m.k, y * m.k, edge ? IRON[5] : j < -1 ? IRON[1] : IRON[2 + floor(grain(i * 0.5, j * 0.6) * 2.4)]); if (m.k > 1) m.put(x * m.k + 0.5, y * m.k + 0.5, edge ? IRON[5] : IRON[2 + floor(grain(i * 0.5, j * 0.6) * 2.4)]); } }
    m.tube([[hx2 - ux * 3, hy2 - uy * 3, 1.2], [hx2 + ux * 8, hy2 + uy * 8, 1.2]], BRASS, { tex: 0 }); m.tube([[sx, sy, 4.6], [(sx + hx2) / 2 + 1, (sy + hy2) / 2 + 1, 3.6], [hx2, hy2, 2.8]], HIDE, { bias: 0.06 });
    if (big) { for (let i = 0; i < 4; i++) { const x = -7 + i * 4 + L; m.tube([[x, Y - 1, 1.6], [x - 3, Y - 10 - (i % 2) * 4, 0.5]], IRON, { tex: 0 }); } m.ember(L * 0.7 + 1, Y + 6, 2); for (let i = 0; i < 6; i++) m.line(L * 0.7 + 1, Y + 6, L * 0.7 + 1 + cos(i) * 7, Y + 6 + sin(i) * 6, hex('#ff8a4a'), 1); }
  },
  // Tall, thin, polite. It was an usher once.
  stalker(m, p, big) {
    const Y = -31 + p.tired * 5 + p.hit * 3 - p.wind, L = p.hit * 8 - p.wind * 4, W = (t) => sin(p.a + t);
    if (p.run) for (const s of [-1, 1]) legs(m, p, [s * 1.2 + L * 0.4, -17], [0, -1.4], 9, 13, 8, VEIL, [2.2, 1.7, 1.2], s > 0);
    else for (const s of [-1, 1]) m.tube([[s * 1.6 + L * 0.4, -17, 1.8], [s * 3 + p.step * s * 4 - 1, -8, 1.3], [s * 3 + p.step * s * 5, -1, 0.9], [s * 3 + p.step * s * 5 + 3, -0.5, 0.6]], VEIL, { bias: s < 0 ? -0.1 : 0.06 });
    m.cloth(Y + 2, p.run ? -12 : -6, (v) => -4 - v * (p.run ? 20 : 8) + W(v * 5) * 3 * v + L * (1 - v), (v) => 4 + v * (p.run ? -6 : 1) + W(v * 5 + 2) * 2 * v + L * (1 - v), VEIL, { folds: 3, phase: p.a, torn: 0.65, seed: 3, deep: 1 });
    m.tube([[L * 0.5, -17, 2.8], [L, Y + 5, 3.8], [L * 1.1, Y, 2]], VEIL);
    // The far hand holds the mask of manners; the near one holds the needle.
    m.tube([[L - 3, Y + 4, 1.8], [L - 8, Y + 12, 1.3], [L - 5, Y + 18, 0.9]], VEIL, { bias: -0.1 }); claws(m, L - 5, Y + 18, 1.3, 5, BONE);
    const ax = L + 10 - p.wind * 15 + p.hit * 5, ay = Y + 9 - p.wind * 4; m.tube([[L + 3, Y + 4, 2], [L + 7 - p.wind * 13, Y + 9 - p.wind * 9, 1.5], [ax, ay, 1.1]], VEIL, { bias: 0.1 });
    m.tube([[ax - 3, ay + 1, 1.1], [ax + 8, ay - 0.5 + p.tired * 5, 1], [ax + (big ? 22 : 19), ay - 1 + p.tired * 9, 0.3]], IRON, { tex: 0 }); m.line(ax + 2, ay - 2, ax + 2, ay + 3, BRASS[5]);
    const hx = L * 1.3 + 1, hy = Y - 4; m.orb(hx, hy, 4.4, 6, BONE, { bias: 0.02 }); m.pit(hx + 1.6, hy - 1, 1.3, 2); m.pit(hx + 3.8, hy - 1, 0.7, 1.7); m.ember(hx + 1.7, hy - 0.6, 0.7 + p.wind * 0.5); m.line(hx + 0.4, hy + 3.4, hx + 3.6, hy + 2.6, BONE[0]); m.tube([[hx - 4, hy - 3, 2.2], [hx, hy - 6.6, 2], [hx + 4, hy - 4.6, 1.1]], VEIL, { tex: 0 }); m.tube([[hx - 4, hy - 3, 2], [hx - 8, hy + 3 + W(1), 1.2], [hx - 10 + W(2), hy + 10, 0.4]], VEIL);
    if (big) { m.tube([[hx - 4, hy - 7, 1], [hx, hy - 9, 1.1], [hx + 5, hy - 7, 0.9]], BRASS, { tex: 0 }); for (let i = 0; i < 3; i++) m.ember(hx - 2 + i * 3, hy - 11 - (i % 2) * 2, 0.8); m.cloth(Y + 1, Y + 8, (v) => L - 6 - v * 3, (v) => L + 5 + v * 3, BRASS, { folds: 5, torn: 0.3, seed: 6, bias: -0.16 }); }
  },
  // What the plague pits gave back. It wants to be held.
  bloat(m, p) {
    const s = 1 + p.wind * 0.36 - p.tired * 0.1, Y = -14 - p.wind * 3 + p.bob, shake = p.wind * sin(p.wind * 40) * 1.5;
    for (const k of [-1, 1]) m.tube([[k * 5, -8, 3], [k * 6 + p.step * k * 3, -1.6, 2.2], [k * 6 + p.step * k * 3 + 2, -1, 1.4]], PUS, { bias: -0.2 });
    m.orb(shake, Y, 11.5 * s, 11.5 * s, PUS, { tex: 0.26 }); m.orb(2 + shake, Y + 3, 8 * s, 7 * s, PUS, { line: false, bias: 0.1, tex: 0.2 });
    m.line(-2 + shake, Y - 8 * s, 1 + shake, Y + 9 * s, PUS[1]); for (let i = 0; i < 6; i++) m.line(-4 + shake + i * 0.3, Y - 6 * s + i * 3 * s, 2 + shake + i * 0.3, Y - 6.5 * s + i * 3 * s, BONE[4]);
    for (const [x, y, r] of [[-6, -4, 1.6], [6, -5, 2], [-4, 5, 2], [7, 4, 1.5], [3, -8, 1.2]]) { m.orb(x * s + shake, Y + y * s, r * s, r * s, HIDE); m.ember(x * s + shake, Y + y * s, 0.6 + p.wind * 1.1); }
    for (const k of [-1, 1]) { const hx = k * (13 + p.wind * 4) + 2, hy = Y + 5 - p.wind * 9; m.tube([[k * 9, Y - 2, 2.2], [k * 13, Y + 2 - p.wind * 4, 1.6], [hx, hy, 1.1]], PUS, { bias: k < 0 ? -0.16 : 0.04 }); claws(m, hx, hy, p.wind ? -PI / 2 : PI / 2, 3.5, BONE); }
    face(m, 6 + shake, Y - 12 * s, 0.66, BONE, 0.7 + p.wind * 0.4, p.wind * 3, p.wind * -0.4);
  },
};
const RIM = { ghoul: '#b9d59a', lantern: '#8fe6cf', flayer: '#f0a27c', stalker: '#b49be8', bloat: '#e6e39a' };
function wretch(row, kind, p) {
  const big = isWarden(kind), base = kind.split('-')[0], C = big ? G : N, m = new Big(C.w, C.h, C.x, C.y, WRETCHES[kind].color, big ? G.scale : 1);
  m.dy = p.dead * p.dead * 10 * m.k;
  ART[base](m, p, big); m.rim(hex(RIM[base]), big ? 0.5 : 0.42);
  for (let y = 0; y < C.h; y++) for (let x = 0; x < C.w; x++) {
    const c = m.p.get(x, y); if (!(c & 255)) continue;
    if (y > C.y + 1) { m.p.put(x, y, 0); continue; }
    if (p.dead) { const n = grain(x * 0.22 + row * 30, y * 0.22) * 0.7 + grain(x * 0.6, y * 0.6 + 60) * 0.3, k = p.dead * 0.62; if (n < k) m.p.put(x, y, 0); else if (n < k + 0.07) m.p.put(x, y, mix(hex(WRETCHES[kind].color), hex('#ffffff'), 0.4)); }
  }
  return m.p;
}
for (const [row, kind] of WRETCH_KINDS.entries()) for (let f = 0; f < F; f++) sheet.blit(wretch(row, kind, pose(f)), f * (isWarden(kind) ? G : N).w, isWarden(kind) ? N.h * 5 + (row - 5) * G.h : row * N.h);
// The wardens that have legs, running (T-150).
const runs = new Pixmap(RUN_FRAMES * G.w, 3 * G.h);
for (const [k, kind] of ['ghoul-warden', 'flayer-warden', 'stalker-warden'].entries()) for (let f = 0; f < RUN_FRAMES; f++) runs.blit(wretch(WRETCH_KINDS.indexOf(kind), kind, running(f / RUN_FRAMES)), f * G.w, k * G.h);
writeFileSync(new URL('../src/game/world/wretches-run.png', import.meta.url), encodePNG(runs));

// ── The blows. Six frames; the first three stand inside the box the game tests. ──
const rnd = (a, b = 0) => { let n = Math.imul(a + 17, 374761393) + Math.imul(b + 5, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const COL = {
  claw: ['#10160d', '#2f4a22', '#5d8a3c', '#9fe07a', '#dcffb4', '#ffffff'], flame: ['#04141a', '#0d3c42', '#1f7d78', '#54d6bd', '#b4ffe4', '#ffffff'],
  cleave: ['#1b0708', '#5a1714', '#a8321f', '#ff6a3a', '#ffc078', '#fffbe8'], stab: ['#0e0920', '#35236a', '#6f4cc0', '#b48cff', '#e4d0ff', '#ffffff'], burst: ['#14160a', '#4a5218', '#8f9a2c', '#d6e05a', '#f6ffa8', '#ffffff'],
};
const BLOW = {
  claw(p, t, C, k) { for (let i = 0; i < 3; i++) for (let j = 0; j <= 26; j++) { const u = j / 26, a = -1.25 + u * 2.2, r = 13 + i * 3.4, x = -9 + cos(a) * r, y = -10 + sin(a) * r * 0.72, on = u < t * 2.4 && u > t * 1.5 - 0.5; if (on) { p.circle(x, min(-1, y), 1.5 * sin(u * PI) + 0.5, C[3], k); p.dot(x, min(-1, y), C[5], k); } } },
  flame(p, t, C, k) { const h = 60 * min(1, t * 4); for (let y = 0; y < h; y++) { const v = y / 62, w = (9 - v * 5) * (0.6 + 0.4 * k) + sin(y * 0.35 - t * 24) * 1.6; for (let x = -w; x <= w; x++) { const u = abs(x) / max(1, w); p.dot(x, -y, C[u < 0.25 ? 5 : u < 0.5 ? 4 : u < 0.78 ? 3 : 1], k * (1 - v * 0.3)); } } p.ellipse(0, 0, 12 + t * 6, 2.4, C[3], k); p.ellipse(0, 0, 8, 1.4, C[5], k); for (let i = 0; i < 12; i++) p.dot((rnd(i) - 0.5) * 22, -((rnd(i, 2) + t) % 1) * 62, C[4 + (i & 1)], k); },
  cleave(p, t, C, k) { for (let j = 0; j <= 70; j++) { const u = j / 70, a = -2 + u * 2.35, on = u < t * 3 && u > t * 1.4 - 0.5; if (!on) continue; const w = 7 * sin(u * PI) + 1; for (let r = 30 - w; r <= 31; r += 0.6) { const q = (r - 30 + w) / w; p.dot(-9 + cos(a) * r, min(0, -11 + sin(a) * r), C[q > 0.85 ? 5 : q > 0.6 ? 4 : q > 0.3 ? 3 : 2], k); } } if (t > 0.3) for (let i = 0; i < 18; i++) { const v = t - 0.3, x = 12 + (rnd(i) - 0.5) * 34 * (0.5 + v), y = -60 * v * rnd(i, 2) + 70 * v * v; if (y < 0) p.rect(round(x), round(y), 1 + (i % 2), 1 + (i % 2), C[2 + (i % 3)], k); } p.glow(6, -16, 26, C[3], 0.4 * k); },
  stab(p, t, C, k) { const L = 38 * min(1, t * 4); for (let x = 0; x < L; x++) { const u = x / 38, w = 2.6 * (1 - u) * k + 0.4; for (let y = -w; y <= w; y += 0.5) p.dot(-19 + x, -11 + y, C[abs(y) < w * 0.4 ? 5 : 3], k); } for (const s of [-1, 1]) for (let x = 0; x < L * 0.8; x += 2) p.dot(-17 + x, -11 + s * (4 + x * 0.05), C[2], k * 0.8); sparkle(p, 17, -11, 5 * k, C[5], C[3], k); },
  burst(p, t, C, k) { const r = 40 * (1 - (1 - min(1, t * 1.8)) ** 3); for (let i = 0; i < 260; i++) { const a = PI + rnd(i) * PI, q = r * (0.35 + 0.65 * sqrt(rnd(i, 2))), x = cos(a) * q, y = sin(a) * q * 0.98, s = rnd(i, 3); p.circle(x, min(-1, y), (2.6 - t * 2) * s + 0.5, C[1 + floor(s * 4)], k); } for (let a = PI; a <= 2 * PI; a += 0.03) p.dot(cos(a) * r, sin(a) * r, C[t < 0.4 ? 5 : 3], k); for (let i = 0; i < 12; i++) { const a = PI + (i + 0.5) / 12 * PI; p.line(cos(a) * r * 0.5, sin(a) * r * 0.5, cos(a) * r, sin(a) * r, C[4], k * 0.8); } p.glow(0, -14, 40, C[3], 0.6 * k); },
};
for (const [row, key] of BLOW_KEYS.entries()) {
  const B = S.blow, C = fit(COL[key], 6);
  for (let f = 0; f < B.frames; f++) {
    const frame = createFrame(B.w, B.h), cell = new Pixmap(B.w, B.h), t = (f + 1) / B.frames;
    createFx({ meta: { name: key, size: [B.w, B.h], origin: [B.x, B.y], duration: 1, fps: 30, loop: false }, draw(p) { BLOW[key](p, t, C, min(1, (1.12 - t) / 0.5)); } }, { x: B.x, y: B.y, light: 0.4 }).draw(frame);
    composite(frame, cell.data);
    sheet.blit(cell, N.w * F + f * B.w, row * B.h);
  }
}
writeFileSync(process.argv[2] ?? new URL('../src/game/world/wretches.png', import.meta.url), encodePNG(sheet));
