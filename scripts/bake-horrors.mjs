// The five horrors of the Far Road (T-138) and their sixteen rites. Every creature is sculpted here from volumes and
// cloth; every strike is an original animation written on PixelFX core. No stock modules, no sourced art.
// Run: node scripts/bake-horrors.mjs (needs the sibling pixelfx checkout, as the other bake scripts do).
import { writeFileSync } from 'node:fs';
import { Pixmap, hex, mix, bayer } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { Clay, ramp, grain } from './lib/sculpt.mjs';
import { bakeDooms } from './lib/doom-fx.mjs';
import { RUN_FRAMES, gait, joint } from '../src/game/world/gait.ts';
import { HORRORS, HORROR_KINDS, HORROR_SHEET as S, DOOM_KEYS } from '../src/game/data/horrors.ts';

const { sin, cos, PI, abs, max, min, round, floor, hypot, sqrt, atan2 } = Math;
const B = S.boss, FRAMES = B.frames, TOP = HORROR_KINDS.length * 2 * B.h;
const sheet = new Pixmap(max(B.cols * B.w, (S.doom.tell + S.doom.strike) * S.doom.w), TOP + DOOM_KEYS.length * S.doom.h);

const BONE = ramp('#1b1520', '#3a2c36', '#6b5350', '#a08569', '#cdb894', '#efe6c6');
const PALE = ramp('#131426', '#26304a', '#465a70', '#748f97', '#a9c4bd', '#dcefdc');
const TEAL = ramp('#05090f', '#0a161f', '#10272f', '#1a3f45', '#2c6263', '#4b9089');
const WATER = ramp('#03070c', '#07121a', '#0c2129', '#14383f', '#22595b', '#3f8c84');
const SACK = ramp('#1a1110', '#33211b', '#56382a', '#7d563b', '#a67c52', '#c9a574');
const RAG = ramp('#0c070b', '#1b0e14', '#30161b', '#4c2124', '#6d3230', '#8f4c3f');
const WOOD = ramp('#120b0c', '#261615', '#40261e', '#5f3b29', '#805539', '#a3764e');
const IRON = ramp('#0b0c12', '#1b1d27', '#31343f', '#50545c', '#7d8082', '#b5b5aa');
const FLESH = ramp('#1a1024', '#36203f', '#5d3a5c', '#8d6179', '#bb9198', '#e6cbc0');
const ROBE = ramp('#0a0716', '#150e28', '#24183f', '#38265a', '#533a78', '#7a5a9c');
const BRASS = ramp('#140d1a', '#2d1f2e', '#553a3c', '#8a6346', '#c29a5a', '#f0d68e');
const MARROW = ramp('#24121c', '#4a2832', '#83595a', '#bb9488', '#e2cbb6', '#fff6e2');
const BLOOD = ramp('#12040a', '#2a0812', '#4e0d1c', '#821527', '#bc2636', '#ee5a55');
const VOID = ramp('#040308', '#080610', '#0f0b1a', '#1a1228', '#2b1c38', '#46304a');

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
    m.cloth(-11, 4, (v) => -47 - v * 12 + W(v * 3) * 3, (v) => 47 + v * 12 + W(v * 3 + 2) * 3, WATER, { folds: 11, phase: p.a, torn: 0.12, seed: 9, deep: 1 });
    for (let i = 0; i < 26; i++) { const x = -50 + i * 4 + W(i) * 2; m.ink(x, -1 - (i % 3), x + 3 + (i % 4), -1 - (i % 3), i % 4 ? WATER[4] : m.glow, 1); }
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
    } else for (const s of [-1, 1]) m.tube([[s * 6, Y + 38, 5], [s * 13 + p.hit * s * 5, Y + 58 - lift * 0.4, 3.2], [s * 11 + p.hit * s * 9, -4, 2.4], [s * 18 + p.hit * s * 9, -1, 1.8]], BONE, { bias: -0.15 });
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
    m.pit(lean * 0.8, Y + 11, 8, 13, hex('#160609')); m.ember(lean * 0.8, Y + 10, 3 + p.wind * 1.5);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) m.tube([[lean * 0.85 + s * 1.5, Y - 3 + i * 4.6, 1.3], [lean * 0.85 + s * (12.5 - i * 0.6), Y - 1 + i * 4.6, 1.5], [lean * 0.85 + s * (5.5 - i * 0.2), Y + 6 + i * 4.4, 0.7]], BONE, { tex: 0.04 });
    m.cloth(Y + 34, Y + (p.run ? 50 : 66), (v) => -9 - v * 7 + lean * 0.4, (v) => 9 + v * 7 + lean * 0.4, SACK, { folds: 3, torn: 0.7, seed: 5, bias: -0.16 });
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
      m.orb(X, V, 11 * s, 14 * s, FLESH, { rot: x * 0.012, bias: 0.02 });
      for (const k of [-1, 1]) { m.pit(X + k * 4.2 * s, V - 3 * s, 2.6 * s, 2 * s, hex('#1b0b22'), k * 0.4); m.ink(X + k * 4.2 * s, V - 1.6 * s, X + k * 4.6 * s, V + 6 * s, hex('#3c1534')); }
      m.pit(X, V + 6 * s, 3.2 * s, (3 + sing * 2) * s, hex('#12040f')); if (sing > 0.8) m.put(X, V + 6 * s, m.glow, 1);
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
    const ax = -27 - p.wind * 3, ay = Y - 8, beat = 1 + 0.12 * W(0.4) + p.wind * 0.25;
    m.orb(ax, ay, 27, 22, BLOOD, { rot: 0.2, bias: -0.06, tex: 0.3 });
    m.pit(ax, ay, 19, 15, hex('#1c050c'), 0.2); m.orb(ax + 1, ay + 1, 9.5 * beat, 8.5 * beat, BLOOD, { bias: 0.26, tex: 0.3 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; m.tube([[ax + cos(a) * 8, ay + sin(a) * 7, 1.6], [ax + cos(a + 0.3) * 15, ay + sin(a + 0.3) * 12, 1], [ax + cos(a + 0.2) * 21, ay + sin(a + 0.2) * 17, 0.6]], BLOOD, { bias: 0.1, tex: 0 }); }
    m.ember(ax + 1, ay, 3.4 + p.wind * 2);
    for (let i = -4; i <= 4; i++) { const x = ax + i * 5.6, h = 23 * sqrt(max(0.08, 1 - (i * 5.6 / 28) ** 2)); m.tube([[x + 2, ay - h, 2], [x + 5, ay - h * 0.35, 1.6], [x + 4, ay + h * 0.45, 1.4], [x, ay + h, 0.7]], MARROW, { tex: 0.06 }); }
    m.tube([[ax - 27, ay - 2, 1.6], [ax - 14, ay - 21, 2.6], [ax + 6, ay - 24, 2.8], [ax + 25, ay - 12, 2.8]], MARROW);
    for (let i = 0; i < 7; i++) { const x = ax - 20 + i * 6; m.tube([[x, ay - 17 - sin(i / 6 * PI) * 7, 1.8], [x - 3, ay - 27 - sin(i / 6 * PI) * 8, 0.5]], MARROW, { tex: 0 }); }
    for (const i of [2, 0]) leg(1, i, false);
    // The woman who was the first tree.
    const bx = 10 + lean * 0.5, tx = 12 + lean;
    m.tube([[6, Y - 1, 6], [bx, Y - 12, 6], [bx + 1, Y - 22, 4.6], [tx, Y - 34, 8], [tx, Y - 41, 6]], MARROW);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) m.tube([[tx - 1, Y - 37 + i * 4, 0.8], [tx + s * (8.4 - i * 0.7), Y - 35 + i * 4, 1.1], [tx + s * 3.5, Y - 30 + i * 4, 0.5]], MARROW, { tex: 0, bias: 0.06 });
    m.pit(tx, Y - 29, 2.2, 5.4, hex('#3a0712')); m.ember(tx, Y - 30, 1.6 + p.wind);
    m.cloth(Y - 18, Y + 18, (v) => bx - 8 - v * 8 + W(v * 3) * 2 * v, (v) => bx + 8 + v * 9 + W(v * 3 + 1) * 2 * v, BLOOD, { folds: 4, torn: 0.6, seed: 31, phase: p.a * 0.5 });
    // Arms that end in scythes.
    for (const s of [-1, 1]) {
      const k = s < 0 ? 0.85 : 1, ex = tx + (s < 0 ? -15 : 19) - p.wind * 2, ey = Y - 35 - p.wind * 20 - p.roar * 10 + p.hit * 5;
      const hx = ex + (s < 0 ? 5 : 11) + p.hit * 12 - p.wind * 4, hy = ey - 15 - p.wind * 14 + p.hit * 28 + W(s) * 2;
      m.tube([[tx + s * 7, Y - 39, 3 * k], [ex, ey, 2.6 * k], [hx, hy, 2.2 * k]], MARROW);
      m.tube([[hx, hy, 2.8 * k], [hx + 13 + p.hit * 4, hy - 5 + p.hit * 8, 2.6 * k], [hx + 21 + p.hit * 4, hy + 10 + p.hit * 9, 1.8 * k], [hx + 19 - p.wind * 3, hy + 29, 0.5]], MARROW, { bias: 0.06 });
      for (let i = 0; i < 4; i++) m.put(hx + 16 + i, hy + 2 + i * 5, BLOOD[4]);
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
    skull(m, hx, hy, 0.95, MARROW, { jaw: 1 + p.wind * 3 + p.roar * 7 + p.hit * 4, eye: 1.3 + p.wind * 0.6, tilt: 0.08 + p.hit * 0.15 });
    for (const k of [-1, 1]) { m.pit(hx + k * 2.4, hy - 5.4, 1, 1.3); m.ember(hx + k * 2.4, hy - 5.2, 0.6); m.ink(hx + k * 4, hy + 4, hx + k * 4.6, hy + 11, BLOOD[4]); }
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
    m.tube([[lean * 0.4, Y + 62, 13], [lean * 0.6, Y + 40, 11], [lean * 0.9, Y + 16, 17], [lean, Y + 2, 16]], VOID, { bias: 0.1 });
    for (const s of [-1, 1]) m.tube([[lean + s * 6, Y + 1, 7], [lean + s * 20, Y + 1, 8], [lean + s * 29, Y + 8, 6]], VOID, { bias: 0.14 });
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
