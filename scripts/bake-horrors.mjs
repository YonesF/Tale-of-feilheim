// The five horrors of the Far Road (T-138) and their sixteen rites. Every creature is sculpted here from volumes and
// cloth; every strike is an original animation written on PixelFX core. No stock modules, no sourced art.
// Run: node scripts/bake-horrors.mjs (needs the sibling pixelfx checkout, as the other bake scripts do).
import { writeFileSync } from 'node:fs';
import { Pixmap, hex, mix, bayer } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { Clay, stuff, grain } from './lib/sculpt.mjs';
import { bakeDooms } from './lib/doom-fx.mjs';
import { RUN_FRAMES, gait, joint } from '../src/game/world/gait.ts';
import { HORRORS, HORROR_KINDS, HORROR_SHEET as S, DOOM_KEYS } from '../src/game/data/horrors.ts';

const { sin, cos, PI, abs, max, min, round, floor, hypot, sqrt, atan2 } = Math;
const B = S.boss, FRAMES = B.frames, TOP = HORROR_KINDS.length * 2 * B.h;
const sheet = new Pixmap(max(B.cols * B.w, (S.doom.tell + S.doom.strike) * S.doom.w), TOP + DOOM_KEYS.length * S.doom.h);

const BONE = stuff('bone', '#1b1520', '#3a2c36', '#6b5350', '#a08569', '#cdb894', '#efe6c6');
const PALE = stuff('bone', '#131426', '#26304a', '#465a70', '#748f97', '#a9c4bd', '#dcefdc');
const TEAL = stuff('cloth', '#05090f', '#0a161f', '#10272f', '#1a3f45', '#2c6263', '#4b9089');
const WATER = stuff('slime', '#03070c', '#07121a', '#0c2129', '#14383f', '#22595b', '#3f8c84');
const SACK = stuff('cloth', '#1a1110', '#33211b', '#56382a', '#7d563b', '#a67c52', '#c9a574');
const RAG = stuff('cloth', '#0c070b', '#1b0e14', '#30161b', '#4c2124', '#6d3230', '#8f4c3f');
const WOOD = stuff('wood', '#120b0c', '#261615', '#40261e', '#5f3b29', '#805539', '#a3764e');
const IRON = stuff('iron', '#0b0c12', '#1b1d27', '#31343f', '#50545c', '#7d8082', '#b5b5aa');
const FLESH = stuff('flesh', '#1a1024', '#36203f', '#5d3a5c', '#8d6179', '#bb9198', '#e6cbc0');
const ROBE = stuff('cloth', '#0a0716', '#150e28', '#24183f', '#38265a', '#533a78', '#7a5a9c');
const BRASS = stuff('gold', '#140d1a', '#2d1f2e', '#553a3c', '#8a6346', '#c29a5a', '#f0d68e');
const MARROW = stuff('bone', '#24121c', '#4a2832', '#83595a', '#bb9488', '#e2cbb6', '#fff6e2');
const BLOOD = stuff('slime', '#12040a', '#2a0812', '#4e0d1c', '#821527', '#bc2636', '#ee5a55');
const GREYBEARD = stuff('hair', '#2a2130', '#4a3c50', '#74627a', '#a08fa4', '#cdbfcc', '#f0e8ee');
const VOID = stuff('cloth', '#040308', '#080610', '#0f0b1a', '#1a1228', '#2b1c38', '#46304a');

/** What a frame asks of the body: breath, wind-up, strike, weariness, a roar, a death. */
function pose(f) {
  const a = f < 6 ? f / 6 * 2 * PI : f >= 20 ? (f - 20) * PI : f * 1.3;
  return {
    a, breath: f < 6 || f >= 20 ? sin(a) : 0.3 * sin(a),
    wind: f >= 6 && f < 10 ? [0.3, 0.62, 0.88, 1][f - 6] : 0,
    hit: f >= 10 && f < 13 ? [1, 0.86, 0.55][f - 10] : 0,
    tired: f === 13 ? 1 : 0, roar: f === 14 ? 1 : 0, dead: f >= 15 && f < 20 ? (f - 14) / 5 : 0,
  };
}

/** Running: bent into it, arms out for whoever is ahead. `u` is the moment of the stride. */
const running = (u) => ({ a: u * 2 * PI, breath: sin(u * 4 * PI), wind: 0, hit: 0.42, tired: 0, roar: 0.15, dead: 0, run: true, u });

function hand(m, x, y, dir, spread, len, r, curl = 0, thick = 1) {
  for (let i = -2; i <= 2; i++) {
    const a = dir + i * spread, b = a + curl * (i < 0 ? -1 : 1);
    m.tube([[x, y, thick + 0.4], [x + cos(a) * len * 0.5, y + sin(a) * len * 0.5, thick], [x + cos(a) * len * 0.5 + cos(b) * len * 0.55, y + sin(a) * len * 0.5 + sin(b) * len * 0.55, 0.45]], r, { tex: 0.04 });
  }
  m.orb(x, y, thick + 1.6, thick + 1.6, r, { line: false });
}

/** A human skull: s scales it, jaw opens it (px), eyes burn at `eye` (0 for empty). */
function skull(m, x, y, s, r, { jaw = 0, eye = 1, tilt = 0, crack = true } = {}) {
  const c = cos(tilt), n = sin(tilt), at = (u, v) => [x + (u * c - v * n) * s, y + (u * n + v * c) * s];
  const o = (u, v, a, b, opt = {}) => m.orb(...at(u, v), a * s, b * s, r, { rot: tilt, ...opt });
  const pit = (u, v, a, b, rot = 0) => m.pit(...at(u, v), a * s, b * s, m.out, rot + tilt);
  o(0, 12 + jaw, 5.2, 3.4); pit(0, 8.5 + jaw / 2, 4.4, 2.5 + jaw / 2);
  for (let i = -3; i <= 3; i++) m.ink(...at(i * 1.25, 10.2 + jaw), ...at(i * 1.25, 9 + jaw), r[5]);
  o(0, -3, 10, 10.5); o(0, 5.5, 6.2, 5.2, { line: false }); o(-6.8, 3, 3, 2.5, { line: false }); o(6.8, 3, 3, 2.5, { line: false });
  pit(-4.1, 1, 3.1, 3.5, 0.25); pit(4.1, 1, 3.1, 3.5, -0.25); pit(0, 5.6, 1.1, 1.9);
  m.ink(...at(-8, -3.2), ...at(-1.6, -1.6), r[5]); m.ink(...at(8, -3.2), ...at(1.6, -1.6), r[4]);
  for (let i = -4; i <= 4; i++) m.ink(...at(i * 1.2, 8.6), ...at(i * 1.2, 10.4), i % 2 ? r[2] : r[5]);
  if (crack) { m.ink(...at(3, -12), ...at(1, -8), r[1]); m.ink(...at(1, -8), ...at(4, -5), r[1]); }
  if (eye) for (const k of [-1, 1]) m.ember(...at(4.1 * k, 1.4), eye);
}

const ART = {
  // ── The Drowned Bride: a rotted wedding gown that becomes black water, and all the hands it has taken ─────────
  bride(m, p) {
    const sway = p.breath * 1.6, lift = p.wind * -6 + p.hit * 9 + p.tired * 9, Y = -62 + lift - p.breath;
    const lean = p.hit * 9 - p.wind * 5;
    const W = (t) => sin(p.a + t);
    // Her hair and veil, drifting as if still under water.
    m.cloth(Y - 34, -10, (v) => -9 - v * 30 + W(v * 4) * 5 * v + lean * (1 - v), (v) => 9 + v * 24 + W(v * 4 + 1) * 5 * v + lean * (1 - v), TEAL, { folds: 6, phase: p.a, torn: 0.5, seed: 4, bias: -0.1 });
    for (let i = 0; i < 11; i++) {
      const s = i - 5, x = s * 1.6 + lean;
      m.tube([[x, Y - 36, 2], [x + s * 3.4 + W(i) * 4, Y - 14, 1.8], [x + s * 5.4 + W(i + 1.4) * 8, Y + 12 + abs(s) * 2, 1.2], [x + s * 6.5 + W(i + 2.2) * 11, Y + 34 - abs(s), 0.5]], TEAL, { bias: i % 2 ? -0.08 : 0.06, tex: 0.04 });
    }
    // The hands in the hem reach for anyone.
    for (let i = 0; i < 7; i++) {
      const s = i % 2 ? 1 : -1, k = 18 + i * 5.4, up = 15 + ((i * 7) % 13) + W(i * 1.7) * 5 + p.wind * 10 + p.hit * 5;
      const x = s * k, tx = x + s * (7 + W(i) * 4) + p.hit * 6;
      m.tube([[x * 0.75, -2, 2.4], [x, -up * 0.55, 1.8], [tx, -up, 1.3]], PALE, { bias: -0.12 });
      hand(m, tx, -up, -PI / 2 + s * 0.35, 0.34, 8, PALE, s * 0.4, 0.7);
    }
    // The gown.
    m.cloth(Y + 12, 2, (v) => -7 - v * v * 35 - v * 5 + sin(v * 7 + p.a) * 2 * v + lean * (1 - v) * 0.6, (v) => 7 + v * v * 35 + v * 5 + sin(v * 7 + p.a + 1) * 2 * v + lean * (1 - v) * 0.6, PALE, { folds: 7, phase: sway, torn: 0.34, seed: 7, bias: -0.14, deep: 1 });
    for (let i = 0; i < 15; i++) { const x = -42 + i * 6, h = 13 + ((i * 11) % 9) + W(i * 1.3) * 3; m.tube([[x * 0.82 + W(i) * 2, -h, 0.6], [x * 0.95, -h * 0.55, 3.4], [x * 1.16, 1, 5.4]], WATER, { bias: 0.04, tex: 0.2 }); }
    // The well she drowned in comes with her: it heaves, breaks at the rim, and lies flat again.
    for (let i = 8; i >= 0; i--) { const s = i % 2 ? 1 : -1, x = s * (8 + i * 5.4) + W(i * 0.8) * 2, h = 13 - i * 0.9 + W(i * 1.9) * 2.4 + p.wind * 4 + p.hit * 3; m.plate([[x - s * 15, 1.4], [x - s * 9, -h * 0.55], [x, -h], [x + s * 6, -h * 0.86], [x + s * 9.4, -h * 0.5], [x + s * 7, -h * 0.42], [x + s * 11, -h * 0.2], [x + s * 17, 1.4]], WATER, { round: 5, n: [-s * 0.2, -0.3], bias: 0.02, tex: 0 }); m.ink(x - s * 2, -h + 1, x + s * 6, -h * 0.86 + 1, WATER[5]); m.put(x + s * 8.4, -h * 0.5, hex('#c8f6e6')); m.put(x + s * 11, -h * 0.72, WATER[5]); if (i % 3 === 0) m.put(x + s * 12.6, -h * 0.98, m.glow, 1); }
    for (let i = 0; i < 9; i++) { const x = -52 + i * 13 + W(i) * 3, w = 5 + (i % 3) * 2; m.ink(x - w, -1, x + w, -1, WATER[4]); m.ink(x - w * 0.5, 0, x + w * 0.7, 0, i % 3 ? WATER[3] : hex('#7fd6c4')); }
    // Lace, rotted to nets; pearls still sewn along it; and what grows on anything left down there.
    for (let k = 0; k < 2; k++) for (let i = -9; i <= 9; i++) { const v = 0.52 + k * 0.24, w = (7 + v * v * 35 + v * 5) * 0.94, x = (i / 9) * w + lean * (1 - v) * 0.6, y = Y + 12 + v * (2 - Y - 12) + abs(sin(i * 1.57)) * 2.4; m.put(x, y, i % 2 ? PALE[5] : PALE[4]); if (i % 3 === 0) { m.put(x, y + 1, hex('#f4fff4')); m.put(x, y + 2, PALE[2]); } }
    for (const [x, y, q] of [[-14, -20, 2.4], [-18, -16, 1.8], [-11, -15, 1.6], [16, -24, 2], [20, -20, 1.5]]) { m.orb(x, y, q, q, BONE, { tex: 0, bias: -0.06 }); m.pit(x, y - 0.4, q * 0.4, q * 0.4); }
    // A wasted body laced into a corset of fish bone.
    const bx = lean * 0.75;
    m.tube([[bx * 0.7, Y + 15, 5.4], [bx * 0.8, Y + 7, 4.8], [bx, Y - 7, 9], [bx, Y - 15, 6]], PALE);
    m.cloth(Y + 10, Y + 24, (v) => bx * 0.7 - 6 - v * 3, (v) => bx * 0.7 + 6 + v * 3, PALE, { folds: 4, torn: 0.55, seed: 19, bias: -0.1 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.tube([[bx + s, Y - 9 + i * 4, 0.8], [bx + s * (8 - i * 0.7), Y - 7 + i * 4, 0.9], [bx + s * (6 - i * 0.6), Y - 4 + i * 4, 0.5]], BONE, { tex: 0 });
    m.pit(bx, Y - 4, 1.6, 6, hex('#0b2a2e')); m.ember(bx, Y - 3, 1.5);
    // Two long arms, too many joints.
    for (const s of [-1, 1]) {
      const ex = s * (19 + p.wind * 5), hx = bx + s * (26 - p.wind * 8) + p.hit * 13, hy = Y + 24 - p.wind * 70 - p.roar * 34 + p.hit * 16 + p.breath * 2;
      m.tube([[bx + s * 8, Y - 13, 3.2], [bx + ex, Y - 2 - p.wind * 20 - p.roar * 8, 2.2], [hx, hy, 1.6]], PALE);
      m.cloth(Y - 14, Y + 12 - p.wind * 10, (v) => bx + min(s * 7, s * (14 + v * 9)), (v) => bx + max(s * 7, s * (14 + v * 9)), PALE, { folds: 2, torn: 0.7, seed: 3 + s, bias: -0.2 });
      hand(m, hx, hy, (p.wind ? -PI / 2 : PI / 2) - s * 0.25, 0.3, 15, PALE, s * 0.35, 0.95);
    }
    // The bowed head, its wreath of drowned candles, and the lure.
    const hx = lean * 1.25 + 2, hy = Y - 29 + p.tired * 5;
    m.tube([[bx, Y - 14, 2.8], [hx, hy + 9, 2.4]], PALE);
    skull(m, hx, hy, 0.98, PALE, { jaw: 1 + p.wind * 3 + p.roar * 6 + p.hit * 3, eye: 1.3 + p.wind * 0.6, tilt: 0.12 - p.roar * 0.2 });
    for (let i = -3; i <= 3; i++) {
      const x = hx + i * 3.2, t = hy - 11 - (3 - abs(i)) * 1.6, h = 8 + ((i + 9) % 3) * 4;
      m.tube([[x, t + 4, 1.5], [x + i * 0.7, t - h, 0.9]], BONE, { tex: 0 }); m.ember(x + i * 0.7, t - h - 2, 0.9);
    }
    for (let i = 0; i < 4; i++) m.tube([[hx - 9 + i * 1.6, hy - 8, 1.4], [hx - 13 + i * 1.4 + W(i), hy + 8, 1.2], [hx - 11 + i * 1.6 + W(i + 1) * 3, hy + 26 + i * 3, 0.6]], TEAL, { tex: 0.02 });
    const lx = hx + 28 + W(0.5) * 3 - p.wind * 5, ly = hy - 6 + W(1) * 3 + p.hit * 12;
    m.tube([[hx + 2, hy - 12, 1.2], [hx + 16, hy - 33, 0.9], [hx + 27, hy - 26, 0.7], [lx, ly, 0.6]], TEAL, { tex: 0 });
    m.ember(lx, ly + 3, 3.2 + p.wind);
  },

  // ── The Gallows King: hanged from his own scaffold, and still carrying it ─────────────────────────────────────
  gallows(m, p) {
    const lift = p.wind * -5 + p.hit * 10 + p.tired * 10, Y = -80 + lift + p.breath, lean = p.hit * 11 - p.wind * 7, W = (t) => sin(p.a + t);
    const tip = lean * 0.012 + p.breath * 0.012, beamY = (x) => Y - 18 + x * tip;
    if (p.run) {
      // His cloak streams out behind him, and under it the long bare legs go.
      m.cloth(Y - 10, -24, (v) => -17 - v * 40 + W(v * 5) * 4 * v + lean * (1 - v), (v) => 15 - v * 20 + W(v * 5 + 1) * 3 * v + lean * (1 - v), RAG, { folds: 6, phase: p.a, torn: 0.55, seed: 12, deep: 0.95 });
      for (const s of [-1, 1]) {
        const [gx, gy] = gait(p.u + (s < 0 ? 0.5 : 0), 27, 19, 0.4), x = lean * 0.4 + s * 5, y = Y + 38, fx = x + gx - 2, fy = -4 + gy, [kx, ky] = joint(x, y, fx, fy, 23, 23, 1);
        m.tube([[x, y, 5], [kx, ky, 3.6], [fx, fy, 2.4], [fx + 8, fy + 3 + min(0, gx * 0.08), 1.6]], BONE, { bias: s < 0 ? -0.24 : -0.02, smooth: false });
        m.orb(kx, ky, 4, 4, BONE, { bias: s < 0 ? -0.2 : 0.02 });
      }
    } else for (const s of [-1, 1]) {
      const kx = s * 15 + p.hit * s * 5 + 3, ky = Y + 57 - lift * 0.4, fx = s * 11 + p.hit * s * 9;
      m.tube([[s * 6, Y + 36, 4.6], [kx, ky, 3.6]], BONE, { bias: -0.12 }); m.tube([[kx, ky, 3.2], [fx, -5, 2.4]], BONE, { bias: -0.08 }); m.tube([[kx + s * 1.6, ky + 3, 1.3], [fx + s * 2.6, -7, 1.1]], BONE, { bias: -0.22 });
      m.orb(kx + 1, ky, 4, 3.8, BONE, { bias: 0.02 }); m.carve(kx - 1, ky + 1, kx + 3, ky + 1.6, -1.4);
      for (let i = 0; i < 4; i++) m.tube([[fx + i * 0.6, -3.6, 1.6], [fx + 5 + i * 1.6, -2.6 + i * 0.5, 1.2], [fx + 10 + i * 1.4 - (i > 2 ? 4 : 0), -0.8, 0.6]], BONE, { tex: 0, bias: -0.1 + i * 0.03 });
      for (let i = 0; i < 3; i++) m.ink(fx - 3, -9 - i * 1.6, fx + 3, -8 - i * 1.6, i % 2 ? SACK[4] : SACK[2]);
    }
    // The dead he wears: three on ropes, and a cage.
    for (const [x, len, kind] of [[-62, 24, 0], [-42, 36, 1], [47, 26, 2], [64, 34, 0]]) {
      const sw = W(x) * 3.5 - p.hit * 8 + p.wind * 5, X = x + lean, y0 = beamY(X);
      for (let i = 0; i < len; i += 1) m.put(X + sw * i / len, y0 + i, i % 3 ? SACK[4] : SACK[2]);
      const bx = X + sw, by = y0 + len;
      if (kind === 1) {
        m.pit(bx, by + 11, 7, 10, hex('#0a0608')); skull(m, bx, by + 12, 0.5, BONE, { eye: 0.6, jaw: 1, crack: false });
        for (const k of [-7, -3.5, 0, 3.5, 7]) m.tube([[bx, by, 0.7], [bx + k, by + 6, 0.7], [bx + k, by + 18, 0.7], [bx, by + 23, 0.7]], IRON, { tex: 0, line: abs(k) === 7 });
        m.ink(bx - 7, by + 6, bx + 7, by + 6, IRON[4]); m.ink(bx - 7, by + 18, bx + 7, by + 18, IRON[3]);
      } else {
        m.tube([[bx - 1, by + 7, 2], [bx - 3, by + 27, 1.4], [bx - 4 + sw * 0.3, by + 34, 1]], BONE, { bias: -0.2 }); m.tube([[bx + 1, by + 7, 2], [bx + 3, by + 26, 1.4], [bx + 2 + sw * 0.3, by + 35, 1]], BONE, { bias: -0.2 });
        m.cloth(by + 5, by + 26, (v) => bx - 4 - v * 3, (v) => bx + 4 + v * 3, RAG, { folds: 2, torn: 0.6, seed: x + 100 });
        m.orb(bx + 2, by + 2, 3.6, 4.2, kind ? BONE : SACK, { rot: 0.5 }); m.put(bx + 1, by + 2, m.out); m.put(bx + 4, by + 3, m.out);
      }
    }
    // A cloak of hangman's hoods and old banners.
    if (!p.run) m.cloth(Y - 10, -8, (v) => -17 - v * 19 + W(v * 4) * 3 * v + lean * (1 - v), (v) => 17 + v * 15 + W(v * 4 + 1) * 3 * v + lean * (1 - v), RAG, { folds: 6, phase: p.a * 0.5, torn: 0.55, seed: 12, deep: 0.95 });
    m.tube([[lean * 0.4, Y + 40, 8], [lean * 0.7, Y + 20, 7], [lean, Y + 2, 13], [lean, Y - 9, 12]], BONE, { bias: -0.28 });
    m.pit(lean * 0.8, Y + 11, 11, 16, hex('#0e0508')); m.pit(lean * 0.8, Y + 12, 7, 11, hex('#260a0c'));
    // The spine seen through him, and what the crows left hanging on it.
    for (let i = 0; i < 9; i++) { m.orb(lean * 0.8, Y - 2 + i * 4.2, 2.7, 2, BONE, { tex: 0, bias: -0.22 + (i % 2) * 0.06 }); }
    m.ember(lean * 0.8, Y + 10, 3 + p.wind * 1.5);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) m.tube([[lean * 0.85 + s * 2.2, Y - 5 + i * 4.8, 1.1], [lean * 0.85 + s * (13.8 - i * 0.9), Y - 3 + i * 4.8, 1.45], [lean * 0.85 + s * (13 - i), Y + 1 + i * 4.8, 1.2], [lean * 0.85 + s * (6 - i * 0.5), Y + 4.4 + i * 4.8, 0.6]], BONE, { tex: 0, bias: (s > 0 ? -0.08 : 0.06) - i * 0.015 });
    m.cloth(Y + 34, Y + (p.run ? 50 : 66), (v) => -9 - v * 7 + lean * 0.4, (v) => 9 + v * 7 + lean * 0.4, SACK, { folds: 3, torn: 0.7, seed: 5, bias: -0.16 });
    // Collar bones like yokes, and a breastbone split by the trapdoor's edge.
    for (const s of [-1, 1]) m.tube([[lean + s * 1.5, Y - 7, 2], [lean + s * 9, Y - 10, 2.1], [lean + s * 16, Y - 8, 1.8]], BONE, { bias: 0.08 });
    m.tube([[lean * 0.9, Y - 6, 2.4], [lean * 0.86, Y + 6, 1.9], [lean * 0.82, Y + 16, 0.9]], BONE, { bias: 0.1, tex: 0 }); m.carve(lean * 0.9, Y - 5, lean * 0.85, Y + 10, -1.8);
    // The scaffold across his shoulders, his first arms nailed along it.
    m.tube([[-70 + lean, beamY(-70), 4.2], [70 + lean, beamY(70), 4.2]], WOOD, { tex: 0.3, smooth: false });
    for (let x = -66; x < 68; x += 9) m.ink(x + lean, beamY(x) - 1 + (x % 2), x + lean + 6, beamY(x) - 1, WOOD[1]);
    for (const s of [-1, 1]) {
      m.tube([[lean + s * 11, Y - 8, 4], [lean + s * 28, beamY(s * 28) + 7, 2.8], [lean + s * 49, beamY(s * 49), 2]], BONE, { bias: -0.05 });
      hand(m, lean + s * 51, beamY(s * 51), s > 0 ? 0.35 : PI - 0.35, 0.36, 10, BONE, s * 0.5, 0.8);
      m.orb(lean + s * 49, beamY(s * 49) - 1, 1.8, 1.8, IRON); for (let i = 0; i < 4; i++) m.ink(lean + s * (30 + i * 2), beamY(30) - 5, lean + s * (29 + i * 2), beamY(30) + 8, i % 2 ? SACK[4] : SACK[2]);
      m.ink(lean + s * 49, beamY(s * 49) + 4, lean + s * 49, beamY(s * 49) + 11, BLOOD[3]);
    }
    // The free arms and their hooks.
    for (const s of [-1, 1]) {
      const hx = lean + s * (27 - p.wind * 6) + p.hit * 18, hy = min(-32, Y + 36 - p.wind * 62 - p.roar * 20 + p.hit * 18 + W(s) * 2);
      m.tube([[lean + s * 12, Y - 3, 3.6], [lean + s * 27, Y + 13 - p.wind * 24, 2.8], [hx, hy, 2]], BONE);
      hand(m, hx, hy, PI / 2 - p.wind * PI, 0.3, 8, BONE, 0.6 * s, 0.8);
      const d = p.wind > 0.5 ? -1 : 1, L = 18;
      for (let i = 0; i < L; i += 3) m.orb(hx + W(i * 0.3) * i * 0.14, hy + 4 + d * i, 1.6, 2, IRON, { tex: 0 });
      const kx = hx + W(5) * 2, ky = hy + 4 + d * L;
      m.tube([[kx, ky, 1.8], [kx + s * 2, ky + d * 8, 1.9], [kx + s * 9, ky + d * 10, 1.6], [kx + s * 13, ky + d * 3, 0.5]], IRON, { tex: 0.1 });
    }
    // A broken neck, a noose, a sewn sack, two holes with fire in them.
    const hx = lean * 1.3 + 13 + p.breath, hy = Y - 31 + p.tired * 6 - p.roar * 5;
    m.tube([[lean, Y - 9, 4], [lean + 4, Y - 18, 3.2], [hx - 4, hy + 8, 3.2]], BONE);
    for (let i = 0; i < 4; i++) m.tube([[lean - 4 + i * 0.4, Y - 16 - i * 1.4, 1.1], [lean + 4 + i, Y - 14 - i * 1.8, 1.2], [lean + 10 + i, Y - 19 - i * 1.6, 1.1]], SACK, { tex: 0.02 });
    m.tube([[lean + 1, Y - 19, 1], [lean - 9, Y - 36, 1], [lean - 4, beamY(0) - 34, 1], [hx - 8, hy - 18, 1]], SACK, { tex: 0.02 });
    m.orb(hx, hy, 12, 14.5, SACK, { rot: 0.42, tex: 0.22 }); m.tube([[hx - 5, hy - 11, 4], [hx - 9, hy - 18, 2.2], [hx - 15, hy - 20, 0.8]], SACK, { tex: 0.2, line: false });
    for (const [x, y] of [[-3, -2], [6, 2]]) { m.pit(hx + x, hy + y, 2.8, 3.3); m.ember(hx + x, hy + y + 0.4, 1.4 + p.wind * 0.6); }
    const open = p.roar * 5 + p.wind * 2 + p.hit * 3;
    m.pit(hx - 1, hy + 8, 6.4, 1.2 + open, m.out, 0.4);
    for (let i = -3; i <= 3; i++) m.ink(hx - 1 + i * 1.9 - 0.5, hy + 5 + i * 0.75 - open * 0.7, hx - 0.5 + i * 1.9, hy + 10 + i * 0.75 + open * 0.7, BONE[4]);
    for (const x of [-9, -4, 1]) m.ink(hx + x, hy - 10 + x * 0.4, hx + x + 4, hy - 4, SACK[1]);
    for (let i = 0; i < 6; i++) { const u = (i - 2.5) / 2.5, x = hx + 5 + u * 9.5, y = hy - 12 + u * 4 + u * u * 3; m.tube([[x, y, 1.3], [x + 4 + u * 3, y - 9 - (i % 2) * 5, 0.5]], IRON, { tex: 0.02 }); }
  },

  // ── The Choir of Glass: one congregation, one robe, one mouth ─────────────────────────────────────────────────
  choir(m, p) {
    const Y = -66 - p.wind * 5 + p.hit * 6 + p.tired * 8 - p.breath * 1.4, W = (t) => sin(p.a + t);
    const cy = round(Y - 32), R = round(37 + p.wind * 2);
    // Organ pipes growing from the spine.
    for (let i = -7; i <= 7; i++) {
      if (!i) continue;
      const x = i * 7.2, top = Y - 58 + abs(i) * 8.4 - p.roar * 4 + W(i) * 0.8;
      m.tube([[x * 0.72, Y + 34, 3], [x, top + 12, 3], [x, top, 3]], BRASS, { tex: 0.08, smooth: false, bias: -0.08 });
      m.pit(x, top - 1, 2.6, 1.3); m.pit(x, top + 9, 1.4, 2.4); m.put(x, top + 10, m.glow, 1);
    }
    // The rose window that was their heaven.
    m.pit(0, cy, R + 2, R + 2, hex('#08060f'));
    const tint = ['#7a1f58', '#2c3f9c', '#c9822f', '#23776f', '#8d2f9e', '#b02a3c'].map((c) => hex(c)), turn = p.a * 0.05;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = hypot(x, y); if (d > R) continue;
      const a = atan2(y, x) + turn + 8 * PI, ring = d < 10 ? 0 : d < 20 ? 1 : d < 30 ? 2 : 3, n = [6, 8, 12, 18][ring];
      const u = a / (2 * PI) * n, e = min(u % 1, 1 - u % 1) * (2 * PI * d / n), rd = min(...[10, 20, 30, R].map((q) => abs(d - q)));
      if (e < 0.9 || rd < 0.9) { m.put(x, cy + y, hex('#120d1d')); continue; }
      const k = 0.35 + 0.5 * grain(x * 0.3 + 40, y * 0.3 + 40) + p.wind * 0.25 + p.roar * 0.25 - p.tired * 0.2;
      const c = tint[(floor(u) % n * 5 + ring * 3) % 6];
      m.put(x, cy + y, mix(mix(hex('#150d24'), c, min(1, k * 1.15)), hex('#fff0c8'), max(0, floor((k - 0.68) * 6 + bayer(x + 99, y + 99)) / 7)), k > 0.85 ? 1 : 0);
    }
    for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI + turn; m.tube([[cos(a) * (R + 1), cy + sin(a) * (R + 1), 1.6], [cos(a) * (R + 6 + (i % 2) * 5), cy + sin(a) * (R + 6 + (i % 2) * 5), 0.5]], BRASS, { tex: 0 }); }
    // Arms past counting, raised when it sings.
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const a = (-0.95 + i * 0.42) - p.wind * 0.5 - p.roar * 0.3 + p.hit * 0.45 + W(i * 1.3 + s) * 0.07, L = 24 + (i % 2) * 5;
      const ex = s * (12 + cos(a) * L), ey = Y - 2 + i * 6 + sin(a) * L, hx = ex + s * cos(a - 0.75) * 18, hy = ey + sin(a - 0.75) * 18;
      m.tube([[s * 9, Y - 3 + i * 6, 3.1], [ex, ey, 2.2], [hx, hy, 1.5]], FLESH, { bias: -0.04 });
      hand(m, hx, hy, s > 0 ? a - 0.85 : PI - a + 0.85, 0.26, 10, FLESH, 0.15, 0.75);
      m.tube([[s * 9, Y - 2 + i * 6, 4.4], [s * (12 + cos(a) * L * 0.62), Y - 1 + i * 6 + sin(a) * L * 0.6, 3.6]], ROBE, { bias: -0.02 });
    }
    // The shared robe.
    m.cloth(Y - 10, 1, (v) => -11 - v * 25 - v * v * 14 + W(v * 4) * 2 * v, (v) => 11 + v * 25 + v * v * 14 + W(v * 4 + 2) * 2 * v, ROBE, { folds: 8, phase: p.a * 0.3, torn: 0.16, seed: 22, deep: 1 });
    for (let x = -42; x <= 42; x += 3) { m.ink(x, -7 + (abs(x) % 2), x + 1, -7, BRASS[4]); m.put(x, -9, BRASS[3]); }
    // The faces in it, every one of them mid-hymn.
    const faces = [[-9, 4, 0.5], [10, 6, 0.52], [0, 16, 0.6], [-17, 20, 0.5], [17, 22, 0.5], [-8, 31, 0.56], [9, 34, 0.58], [-25, 38, 0.48], [25, 40, 0.48], [0, 48, 0.54], [-15, 50, 0.46], [17, 52, 0.46]];
    for (const [i, [x, y, s]] of faces.entries()) {
      const sing = 0.5 + 0.5 * W(i * 2.1) + p.wind * 1.1 + p.roar * 1.6 + p.hit, X = x * 1.05, V = Y + y;
      // Old, young, veiled, bearded, blind: a whole parish, and no two of them ever kept the same time.
      const n = i % 5, tilt = x * 0.012 + W(i * 1.1) * 0.05, long = [14, 12, 15, 14, 13][n], wide = [11, 10.6, 9.6, 11.4, 10.4][n];
      m.orb(X, V - 1.5 * s, (wide + 3.4) * s, (long + 2.6) * s, ROBE, { rot: tilt, bias: -0.06 });
      m.orb(X, V, wide * s, long * s, FLESH, { rot: tilt, bias: [0.04, 0.1, -0.02, 0, 0.06][n], tex: 0 }); m.orb(X, V - 7 * s, 8.6 * s, 4.4 * s, FLESH, { line: false, bias: 0.1, tex: 0 }); m.orb(X, V + 1.4 * s, 1.7 * s, 3.6 * s, FLESH, { line: false, bias: 0.16, tex: 0 });
      for (const k of [-1, 1]) {
        m.orb(X + k * 5.6 * s, V + 3 * s, 3 * s, 2.6 * s, FLESH, { line: false, bias: 0.07, tex: 0 });
        if (n === 4) { m.ink(X + k * 2.2 * s, V - 2.4 * s, X + k * 6.6 * s, V - 2.8 * s, hex('#3c1534')); m.put(X + k * 4.4 * s, V - 1.6 * s, hex('#3c1534')); } else m.pit(X + k * 4.2 * s, V - 3 * s, [2.7, 2.2, 2.9, 2.3][n] * s, [2, 2.6, 1.7, 2][n] * s, hex('#1b0b22'), k * [0.4, 0, -0.4, 0.5][n]);
        if (n !== 1) m.ink(X + k * 4.2 * s, V - 1.6 * s, X + k * 4.6 * s, V + (4 + n) * s, hex('#4a1a3c'));
        m.carve(X + k * 1.8 * s, V - 6.4 * s, X + k * 6.6 * s, V - (n === 2 ? 5 : 7) * s, -1.6);
      }
      if (n === 2) m.cloth(V - (long + 2) * s, V - 4 * s, (v) => X - 11 * s - v * 2, (v) => X + 11 * s + v * 2, ROBE, { folds: 2, torn: 0.3, seed: i, bias: 0.16 });
      m.pit(X, V + 6 * s, [3.2, 2.6, 3.6, 3, 2.4][n] * s, ([3, 3.4, 2.6, 2.6, 3][n] + sing * 2) * s, hex('#12040f')); if (sing > 0.8) m.put(X, V + 6 * s, m.glow, 1);
      if (n === 3) for (let k = -2; k <= 2; k++) m.tube([[X + k * 2.6 * s, V + 11 * s, 1.5 * s + 0.3], [X + k * 2 * s, V + (18 - abs(k) * 2) * s, 0.4]], GREYBEARD, { tex: 0, line: false });
    }
    // The precentor: no eyes, no face, only the note.
    const hy = Y - 25 - p.roar * 3 + p.tired * 5, o = 3 + p.wind * 6 + p.roar * 9 + p.hit * 6 + p.breath;
    m.tube([[0, Y - 6, 5], [0, hy + 8, 4]], FLESH);
    m.orb(0, hy, 11, 15 + o * 0.3, FLESH, { bias: 0.06 });
    const fall = (v) => sin(min(1, v * 1.6) * PI / 2);
    m.cloth(hy - 17, Y + 6, (v) => -7 - fall(v) * 8 - v * 2, (v) => -7 - fall(v) + v * 2, ROBE, { folds: 1, torn: 0.2, seed: 2 });
    m.cloth(hy - 17, Y + 6, (v) => 7 + fall(v) - v * 2, (v) => 7 + fall(v) * 8 + v * 2, ROBE, { folds: 1, torn: 0.2, seed: 3 });
    m.orb(0, hy - 13, 10, 5, ROBE);
    for (const k of [-1, 1]) { m.ink(k * 2, hy - 9, k * 6, hy - 7, FLESH[1]); m.ink(k * 3, hy - 7, k * 4, hy - 1, hex('#5a1f4a')); }
    const mo = 4.5 + o * 0.75;
    m.pit(0, hy + 5, 5.2 + o * 0.12, mo + 1.2, FLESH[0]); m.pit(0, hy + 5, 4 + o * 0.12, mo, hex('#0d0210'));
    m.pit(0, hy + 6, 1.8 + o * 0.1, mo * 0.55, hex('#6d2a86'), 0, 1); m.pit(0, hy + 6, 0.9 + o * 0.08, mo * 0.34, m.glow, 0, 1); m.pit(0, hy + 6, 0.5, mo * 0.16, hex('#ffffff'), 0, 1);
    for (let i = -2; i <= 2; i++) { m.ink(i * 1.5, hy + 5.6 - mo + abs(i), i * 1.5, hy + 7 - mo + abs(i), FLESH[5]); m.ink(i * 1.5, hy + 4.6 + mo - abs(i), i * 1.5, hy + 3.4 + mo - abs(i), FLESH[4]); }
    for (let i = -3; i <= 3; i++) { const x = i * 4.2, t = hy - 17 + abs(i) * 1.8; m.tube([[x, t + 2, 1.8], [x * 1.35, t - 11 + abs(i) * 1.5, 0.6]], BRASS, { tex: 0 }); m.put(x, t, m.glow, 1); }
  },

  // ── The Marrow Queen: the orchard's blossom grows out of her, and she feeds it ────────────────────────────────
  marrow(m, p) {
    const Y = -38 - p.wind * 7 + p.hit * 7 + p.tired * 9 - p.breath * 1.5, W = (t) => sin(p.a + t), lean = p.hit * 12 - p.wind * 9;
    const leg = (s, i, back) => {
      const reach = [30, 45, 58, 70][i], step = W(i * 1.7 + (s > 0 ? PI : 0)) * 3, rear = p.wind * (i < 2 && s > 0 ? 22 : 2);
      const fx0 = s * reach + (p.run ? 0 : step) + p.hit * (s > 0 ? 8 : 0), [gx, gy] = p.run ? gait(p.u + (i % 2) * 0.5 + (s > 0 ? 0.28 : 0), 16, 17, 0.5) : [0, 0], knee = [-60, -66, -58, -44][i] - p.wind * 8 + p.tired * 12 + gy * 0.5, foot = p.run ? -1 + gy : -1 - max(0, W(i * 1.7 + 1)) * 3 - rear;
      const r = back ? 0.8 : 1, b = back ? -0.2 : 0, fx = fx0 + gx, kx = s * reach * 0.8 + gx * 0.45;
      m.tube([[s * 9 - 6, Y + 2, 3.4 * r], [s * reach * 0.55 - 4 + gx * 0.2, knee + 14, 3 * r], [kx, knee, 2.6 * r]], MARROW, { bias: b });
      m.orb(kx, knee, 3.8 * r, 3.8 * r, MARROW, { bias: b });
      m.tube([[kx, knee, 2.4 * r], [s * reach * 1.02 + gx * 0.75, (knee + foot) * 0.5, 2 * r], [fx, foot, 0.5]], MARROW, { bias: b });
      for (let k = 1; k < 5; k++) { const t = k / 5, x = s * reach * (0.8 + 0.22 * t) + gx * (0.45 + 0.4 * t), y = knee + (foot - knee) * t * 0.7; m.tube([[x, y, 1.1], [x + s * 6, y - 5, 0.4]], MARROW, { tex: 0, bias: b - 0.1 }); }
    };
    for (let i = 3; i >= 0; i--) for (const s of [-1, 1]) if (i % 2 || s < 0) leg(s, i, i % 2 === 1);
    // The brood-belly: a cage of ribs round something that still beats.
    const ax = -29 - p.wind * 3, ay = Y - 9, beat = 1 + 0.12 * W(0.4) + p.wind * 0.25, girth = (u) => 24 * sin(PI * (0.12 + u * 0.8)) ** 0.7;
    m.orb(ax, ay, 29, 23, BLOOD, { rot: 0.16, bias: -0.2, tex: 0 }); m.pit(ax, ay + 1, 24, 19, hex('#1c050c'), 0.16);
    // The heart of the orchard, hung in its roots.
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, r = 1 + (i % 2) * 0.2; m.tube([[ax + cos(a) * 9, ay + sin(a) * 8, 2], [ax + cos(a + 0.35) * 15 * r, ay + sin(a + 0.35) * 12 * r, 1.2], [ax + cos(a + 0.15) * 21, ay + sin(a + 0.15) * 17, 0.6]], BLOOD, { bias: 0.04, tex: 0 }); }
    m.orb(ax - 1, ay, 12.5 * beat, 11.5 * beat, BLOOD, { bias: 0.12, tex: 0 }); m.orb(ax + 5, ay - 5, 6.4 * beat, 6 * beat, BLOOD, { bias: 0.2, tex: 0 }); m.orb(ax - 6, ay - 5, 6 * beat, 5.6 * beat, BLOOD, { bias: 0.22, tex: 0 });
    m.tube([[ax - 5, ay - 9 * beat, 2.6], [ax - 4, ay - 16, 2.1], [ax + 3, ay - 19, 1.6]], BLOOD, { bias: 0.14, tex: 0 }); m.tube([[ax + 5, ay - 10 * beat, 2.1], [ax + 10, ay - 14, 1.6]], BLOOD, { bias: 0.1, tex: 0 });
    m.carve(ax - 1, ay - 9, ax + 1, ay + 1, -1.6, 0); m.carve(ax + 1, ay + 1, ax - 2, ay + 9, -1.6, 0); m.carve(ax + 1, ay + 1, ax + 8, ay + 4, -1.4, 0);
    m.ember(ax - 1, ay, 2.6 + p.wind * 2);
    for (let i = 0; i < 8; i++) {
      const u = i / 7, x = ax - 25 + u * 51, g = girth(u) + 2;
      m.tube([[x + 3, ay - g - 1, 2.1], [x + 6.4 - u * 2, ay - g * 0.4, 1.8], [x + 5 - u * 3, ay + g * 0.42, 1.5], [x - 1 + u, ay + g * 0.96, 0.6]], MARROW, { tex: 0, bias: i < 2 ? 0.08 : i > 5 ? -0.1 : 0 });
    }
    m.tube([[ax - 32, ay + 4, 1.4], [ax - 22, ay - 18, 2.8], [ax + 2, ay - 27, 3.1], [ax + 27, ay - 15, 3]], MARROW, { bias: 0.04 });
    for (let i = 0; i < 9; i++) { const u = i / 8, x = ax - 25 + u * 50, y = ay - 8 - sin(PI * (0.12 + u * 0.78)) * 20; m.tube([[x, y + 1, 2.2], [x - 2, y - 6, 1.3], [x - 5 + (i % 2) * 2, y - 12 - (i % 3) * 2.4, 0.4]], MARROW, { tex: 0, bias: 0.02 }); }
    // She stings, too.
    m.tube([[ax - 28, ay + 8, 3], [ax - 39, ay + 14 + W(0) * 2, 2.2], [ax - 45, ay + 24 + W(0.6) * 2, 0.6]], MARROW, { bias: -0.06 });
    for (const i of [2, 0]) leg(1, i, false);
    // The woman who was the first tree: a bodice of grown bone over a skirt of what she has eaten.
    const bx = 10 + lean * 0.5, tx = 12 + lean;
    m.tube([[6, Y - 1, 6], [bx, Y - 12, 5], [bx + 1, Y - 21, 3.8], [tx, Y - 33, 7.4], [tx, Y - 41, 5.4]], MARROW, { shape: false });
    m.cloth(Y - 18, Y + 24, (v) => bx - 6 - v * 11 + W(v * 3) * 2 * v, (v) => bx + 6 + v * 13 + W(v * 3 + 1) * 2 * v, BLOOD, { folds: 5, torn: 0.6, seed: 31, phase: p.a * 0.5, deep: 0.95 });
    m.cloth(Y - 19, Y + 7, (v) => bx - 6 - v * 6, (v) => bx + 1 - v * 2, BLOOD, { folds: 2, torn: 0.5, seed: 17, phase: p.a * 0.5 + 1, bias: 0.12 });
    for (let i = 0; i < 6; i++) m.tube([[bx - 6 + i * 2.6, Y - 19 + abs(i - 2.5) * 0.4, 1.3], [bx - 8 + i * 3.4, Y - 13 + (i % 2) * 2, 0.4]], MARROW, { tex: 0, bias: 0.06 });
    m.pit(tx, Y - 30, 3, 6.4, hex('#3a0712'));
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.tube([[tx + s * 0.6, Y - 38 + i * 3.4, 0.9], [tx + s * (8 - i * 0.8), Y - 37 + i * 3.4, 1.2], [tx + s * (3.4 - i * 0.2), Y - 32.6 + i * 3.4, 0.5]], MARROW, { tex: 0, bias: s < 0 ? 0.1 : -0.02 });
    m.ember(tx, Y - 30, 1.6 + p.wind);
    // Shoulders that went on growing, in thorns.
    for (const s of [-1, 1]) { m.tube([[tx + s * 2, Y - 41, 2.4], [tx + s * 8, Y - 43, 3.4]], MARROW, { tex: 0, bias: 0.06 }); for (let i = 0; i < 3; i++) m.tube([[tx + s * (6 + i * 1.8), Y - 45 + i * 1.4, 1.4], [tx + s * (9 + i * 4), Y - 53 + i * 4, 0.4]], MARROW, { tex: 0 }); }
    // Arms that end in scythes: folded like a mantis at prayer until they are not.
    for (const s of [-1, 1]) {
      const k = s < 0 ? 0.9 : 1, b = s < 0 ? -0.14 : 0.04;
      const ex = tx + (s < 0 ? -20 : 21) - p.wind * 2 * s, ey = Y - 31 - p.wind * 26 - p.roar * 16 + p.hit * 4;
      const hx = ex + (s < 0 ? -7 : 8) + p.hit * (s < 0 ? 22 : 12) - p.wind * 4, hy = ey - 17 - p.wind * 9 + p.hit * 30 + W(s) * 2;
      const way = s < 0 && !p.hit ? -1 : 1;
      m.tube([[tx + s * 8, Y - 42, 3.2 * k], [ex, ey, 2.7 * k]], MARROW, { bias: b }); m.tube([[ex, ey, 2.7 * k], [hx, hy, 2.4 * k]], MARROW, { bias: b }); m.orb(ex, ey, 3.5, 3.4, MARROW, { bias: b + 0.08 });
      m.tube([[ex - 1, ey + 1, 1.6], [ex - way * 5, ey + 7, 0.4]], MARROW, { tex: 0, bias: b });
      const tip = [hx + way * (19 + p.hit * 4 - p.wind * 3), hy + 30 + p.hit * 2 - p.wind * 6];
      m.plate([[hx - way * 3, hy + 2], [hx - way * 1, hy - 4], [hx + way * 9, hy - 7 + p.hit * 6], [hx + way * 19 + p.hit * 4, hy + 1 + p.hit * 8], [hx + way * 23 + p.hit * 4, hy + 13 + p.hit * 6], tip, [hx + way * 17 + p.hit * 3, hy + 15 + p.hit * 6], [hx + way * 13 + p.hit * 3, hy + 7 + p.hit * 6], [hx + way * 6, hy + 1 + p.hit * 2]], MARROW, { round: 2.6, bias: b + 0.1, tex: 0 });
      m.carve(hx + way * 2, hy - 1, hx + way * 12, hy - 1 + p.hit * 6, -1.6); m.carve(hx + way * 12, hy - 1 + p.hit * 6, hx + way * 19 + p.hit * 3, hy + 9 + p.hit * 6, -1.6);
      for (let i = 0; i < 5; i++) m.put(tip[0] - way * (1 + (i > 2 ? 1 : 0)), tip[1] - 2 - i * 3, BLOOD[4]);
      m.orb(hx, hy, 3.4 * k, 3.2 * k, MARROW, { bias: b + 0.06 });
    }
    // Crown: pale branches in flower.
    const hx = tx + 4 + lean * 0.2, hy = Y - 56 + p.tired * 6 - p.roar * 2;
    m.tube([[tx, Y - 40, 2.8], [hx - 1, hy + 9, 2.4]], MARROW);
    for (const s of [-1, 1]) {
      const sw = W(s) * 1.2, tips = [[s * 12, -24], [s * 24, -27], [s * 33, -17], [s * 18, -35], [s * 6, -32]];
      m.tube([[hx + s * 4, hy - 8, 2.4], [hx + s * 12, hy - 15, 2], [hx + s * 22 + sw, hy - 20, 1.4], [hx + s * 33 + sw, hy - 17, 0.6]], MARROW, { bias: -0.1 });
      m.tube([[hx + s * 9, hy - 13, 1.6], [hx + s * 13, hy - 24, 1.2], [hx + s * 18 + sw, hy - 35, 0.5]], MARROW, { bias: -0.1 });
      m.tube([[hx + s * 16, hy - 17, 1.3], [hx + s * 24 + sw, hy - 28, 0.5]], MARROW, { bias: -0.1 }); m.tube([[hx + s * 4, hy - 10, 1.5], [hx + s * 6 + sw, hy - 32, 0.5]], MARROW, { bias: -0.1 });
      for (const [i, [x, y]] of tips.entries()) for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + i, d = 2 + (k % 3) * 1.8, X = hx + x + sw + cos(a) * d, V = hy + y + sin(a) * d * 0.8;
        m.pit(X, V, 1.7, 1.4, k < 2 ? hex('#8f2c46') : k < 5 ? hex('#f0b8bd') : hex('#fff3ea'));
      }
    }
    skull(m, hx, hy, 0.95, MARROW, { jaw: 1 + p.wind * 3 + p.roar * 7 + p.hit * 4, eye: 0.8 + p.wind * 0.5, tilt: 0.08 + p.hit * 0.15 });
    for (const k of [-1, 1]) { m.pit(hx + k * 2.4, hy - 5.4, 1, 1.3); m.put(hx + k * 2.4, hy - 5.2, m.glow, 1); m.ink(hx + k * 4, hy + 4, hx + k * 4.6, hy + 11, BLOOD[4]); }
    for (let i = 0; i < 9; i++) { const u = ((i * 37 + p.a * 9) % 70) - 20; m.pit(hx - 40 + ((i * 53) % 84) + W(i) * 4, hy - 24 + u, 1, 0.7, i % 3 ? hex('#f0b8bd') : hex('#c4475c')); }
  },

  // ── The Devoured God: it ate the sun, and the sun is still burning ────────────────────────────────────────────
  god(m, p) {
    const Y = -84 - p.wind * 5 + p.hit * 8 + p.tired * 9 - p.breath * 1.5, W = (t) => sin(p.a + t), lean = p.hit * 9 - p.wind * 4;
    const cy = round(Y - 14), R = 35, gold = ['#5c1526', '#a52f2c', '#e8752e', '#ffc45c', '#fff6d2'].map((c) => hex(c));
    // The eclipse it wears.
    for (let y = -60; y <= 60; y++) for (let x = -64; x <= 64; x++) {
      const d = hypot(x, y), a = atan2(y, x); if (d < R - 1 || d > 62) continue;
      const ray = 8 + 17 * abs(sin(a * 9 + sin(a * 4 + p.a) * 0.6)) ** 5 + 5 * grain(a * 6 + 20, p.a + 3) + p.wind * 7 + p.roar * 9 - p.tired * 5;
      const k = 1 - (d - R) / ray; if (k <= 0) continue;
      const v = k * 4.6 + (bayer(x + 99, y + 99) - 0.5) * 1.5; if (v < 0.25) continue;
      m.put(x, cy + y, gold[min(4, max(0, floor(v)))], 1);
    }
    m.pit(0, cy, R, R, hex('#030206')); for (let i = 0; i < 240; i++) { const a = i / 240 * 2 * PI; m.put(cos(a) * R, cy + sin(a) * R, sin(a * 5 + p.a) > -0.2 ? gold[4] : gold[3], 1); }
    // A cloak cut from the night it left behind.
    m.cloth(Y - 2, 2, (v) => -16 - sin(v * PI / 2) * 26 - v * v * 22 + W(v * 4) * 3 * v + lean * (1 - v), (v) => 16 + sin(v * PI / 2) * 26 + v * v * 22 + W(v * 4 + 1) * 3 * v + lean * (1 - v), VOID, { folds: 8, phase: p.a * 0.3, torn: 0.3, seed: 41, deep: 1, dots: [0.013, hex('#8a7fb0'), hex('#e9dcff'), hex('#c0503e')] });
    // Broken chains that were meant to hold it.
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) m.orb(lean + s * (24 + i * 3.4), Y + 2 + i * i * 0.55 + W(i * 0.4 + s) * i * 0.35, 2, 1.5, IRON, { tex: 0.05, rot: i });
    m.tube([[lean * 0.6, Y + 46, 9], [lean * 0.7, Y + 34, 10], [lean * 0.9, Y + 16, 17], [lean, Y + 2, 16]], VOID, { bias: 0.1 });
    // A loin of torn sky, and the belt of the seven small suns it ate first.
    m.cloth(Y + 44, Y + 80, (v) => lean * 0.5 - 10 - v * 8 + W(v * 4) * 2 * v, (v) => lean * 0.5 + 10 + v * 8 + W(v * 4 + 1) * 2 * v, VOID, { folds: 4, torn: 0.6, seed: 52, deep: 1, bias: 0.08, phase: p.a * 0.3 });
    for (let i = -3; i <= 3; i++) { m.orb(lean * 0.55 + i * 4.6, Y + 47 + abs(i) * -0.8, 2.9, 2.9, BONE, { tex: 0, bias: -0.1 }); m.ember(lean * 0.55 + i * 4.6, Y + 47 + abs(i) * -0.8, 0.9); }
    for (const s of [-1, 1]) {
      m.tube([[lean + s * 6, Y + 1, 7], [lean + s * 20, Y + 1, 8], [lean + s * 29, Y + 8, 6]], VOID, { bias: 0.14 });
      // Shoulders plated in the skulls of whatever prayed to it.
      for (const [k, [x, y, q]] of [[31, 9, 6.4], [24, 1, 7.4], [14, -3, 6.6]].entries()) {
        const X = lean + s * x, V = Y + y; m.orb(X, V, q, q * 0.94, BONE, { bias: s < 0 ? 0 : -0.12 }); m.orb(X + s * 1, V + q * 0.72, q * 0.62, q * 0.4, BONE, { line: false, bias: -0.08 });
        for (const e of [-1, 1]) m.pit(X + e * q * 0.36, V + q * 0.12, q * 0.25, q * 0.29); m.pit(X, V + q * 0.52, q * 0.1, q * 0.16); for (let i = -2; i <= 2; i++) m.ink(X + i * q * 0.2, V + q * 0.86, X + i * q * 0.2, V + q * 1.05, i % 2 ? BONE[1] : BONE[5]);
        if (k === 1) m.tube([[X + s * 2, V - q * 0.7, 1.9], [X + s * 6, V - q - 6, 1.2], [X + s * 5, V - q - 12, 0.4]], BONE, { bias: -0.04 });
      }
    }
    // The second mouth, from collar to hip, and the small hands that hold it open.
    const mx = lean * 0.75, my = Y + 30, gape = 7.5 + p.wind * 4 + p.roar * 6 + p.hit * 3 + p.breath;
    m.pit(mx, my, gape + 2.5, 26, hex('#3b0a18')); m.pit(mx, my, gape, 23.5, hex('#0a0105'));
    for (let y = -20; y <= 20; y++) { const w = gape * 0.55 * sqrt(1 - (y / 24) ** 2); for (let x = -round(w); x <= w; x++) { const v = 1 - abs(x) / max(1, w) + (bayer(x + 50, y + 50) - 0.5) * 0.9 + p.wind * 0.3; if (v > 0.45) m.put(mx + x, my + y, v > 1.05 ? gold[4] : v > 0.8 ? gold[3] : v > 0.6 ? gold[2] : gold[1], 1); } }
    for (let i = -6; i <= 6; i++) { const y = i * 3.5, w = (gape + 1.5) * sqrt(max(0, 1 - (y / 25) ** 2)); for (const s of [-1, 1]) m.tube([[mx + s * w, my + y, 1.3], [mx + s * (w - 4.6 - (i & 1) * 1.6), my + y + 1.5, 0.4]], BONE, { tex: 0 }); }
    for (const s of [-1, 1]) for (const [k, y] of [[0, -11], [1, 11]]) { const x = mx + s * (gape + 4); m.tube([[lean + s * 22, my + y - 3 + k * 4, 2.2], [x + s * 4, my + y, 1.6]], BONE, { bias: -0.15 }); hand(m, x + s * 2, my + y, s > 0 ? PI : 0, 0.3, 7, BONE, s * 0.2, 0.6); }
    // Its true arms.
    for (const s of [-1, 1]) {
      const ex = lean + s * (43 + p.wind * 2), ey = Y + 26 - p.wind * 34 - p.roar * 18 + p.hit * 4, hx = ex + s * (4 - p.wind * 9) + p.hit * 14, hy = min(-21, ey + 30 - p.wind * 62 - p.roar * 12 + p.hit * 12 + W(s) * 2);
      m.tube([[lean + s * 27, Y + 6, 6.5], [ex, ey, 5], [hx, hy, 3.6]], VOID, { bias: 0.16 });
      for (let i = 0; i < 3; i++) m.tube([[ex + s * 2, ey - 6 + i * 6, 1.8], [ex + s * 11, ey - 12 + i * 6, 0.5]], BONE, { tex: 0 });
      for (const t of [0.35, 0.7]) m.ember(ex + (hx - ex) * t, ey + (hy - ey) * t, 1);
      hand(m, hx, hy, (p.wind > 0.4 || p.roar ? -PI / 2 : PI / 2) - s * 0.2, 0.33, 21, BONE, s * 0.42, 1.4);
    }
    // No face. Three eyes, one above another, and a crown of horns.
    const hx = lean * 1.15, hy = Y - 17 + p.tired * 6;
    m.tube([[lean, Y, 7], [hx, hy + 9, 5]], VOID, { bias: 0.14 });
    for (const s of [-1, 1]) {
      m.tube([[hx + s * 6, hy - 9, 5], [hx + s * 21, hy - 15, 4.4], [hx + s * 34, hy - 28, 3], [hx + s * 31, hy - 44, 0.6]], BONE, { tex: 0.16 });
      m.tube([[hx + s * 5, hy - 12, 3.4], [hx + s * 12, hy - 25, 2.6], [hx + s * 16, hy - 36, 1.8], [hx + s * 9, hy - 45, 0.5]], BONE, { tex: 0.16, bias: -0.08 });
      for (let i = 0; i < 5; i++) m.ink(hx + s * (14 + i * 4), hy - 18 - i * 2.6, hx + s * (16 + i * 4), hy - 10 - i * 3.2, BONE[1]);
    }
    m.orb(hx, hy, 10.5, 14.5, VOID, { bias: 0.2 }); m.tube([[hx - 6, hy + 8, 2], [hx, hy + 15, 2], [hx + 6, hy + 8, 2]], BONE, { bias: -0.1 });
    for (const [i, y] of [-8, 0, 8].entries()) { const r = 1.7 + (i === 1 ? 0.6 : 0) + p.wind * 0.5; m.pit(hx, hy + y, r + 2.6, r + 1); m.ember(hx, hy + y, r, hex('#ffffff')); for (const k of [-1, 0, 1]) m.put(hx, hy + y + k, m.out, 1); }
    for (const s of [-1, 1]) m.ink(hx + s * 2, hy + 10, hx + s * 3, hy + 19, gold[3], 1);
    for (let i = -2; i <= 2; i++) m.tube([[hx + i * 4, hy - 13 + abs(i), 1.5], [hx + i * 5.4, hy - 25 + abs(i) * 3, 0.5]], BONE, { tex: 0 });
  },
};

const RIM = { bride: '#9fe9e0', gallows: '#e0a079', choir: '#c9a4f2', marrow: '#ffd7cf', god: '#ff9c5a' };
function horror(row, kind, f, p) {
  const m = new Clay(B.w, B.h, B.x, B.y, HORRORS[kind].color);
  m.dy = p.dead * p.dead * 22;
  ART[kind](m, p); m.rim(hex(RIM[kind]), 0.42);
  const img = m.p, glow = hex(HORRORS[kind].color);
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
    const c = img.get(x, y); if (!(c & 255)) continue;
    if (y > B.y + 4) { img.put(x, y, 0); continue; }
    if (p.dead) {
      // It comes apart from the edges in, each hole still burning at its rim.
      const n = grain(x * 0.16 + row * 30, y * 0.16) * 0.6 + grain(x * 0.5, y * 0.5 + 60) * 0.25 + (1 - y / B.h) * 0.15, k = p.dead * 0.86;
      if (n < k) img.put(x, y, 0); else if (n < k + 0.05) img.put(x, y, mix(glow, hex('#ffffff'), 0.4)); else img.put(x, y, mix(c, hex('#0a0710'), p.dead * 0.4));
    } else if (f >= 20 && !m.lit[y * B.w + x]) img.put(x, y, mix(c, hex('#0b0914'), 0.82));
  }
  return img;
}
for (const [row, kind] of HORROR_KINDS.entries()) for (let f = 0; f < FRAMES; f++) sheet.blit(horror(row, kind, f, pose(f)), (f % B.cols) * B.w, (row * 2 + floor(f / B.cols)) * B.h);
// The two that have legs, running (T-150).
const runs = new Pixmap(RUN_FRAMES * B.w, 2 * B.h);
for (const [k, kind] of ['gallows', 'marrow'].entries()) for (let f = 0; f < RUN_FRAMES; f++) runs.blit(horror(HORROR_KINDS.indexOf(kind), kind, 0, running(f / RUN_FRAMES)), f * B.w, k * B.h);
writeFileSync(new URL('../src/game/world/horrors-run.png', import.meta.url), encodePNG(runs));
bakeDooms(sheet, TOP);
writeFileSync(process.argv[2] ?? new URL('../src/game/world/horrors.png', import.meta.url), encodePNG(sheet));
