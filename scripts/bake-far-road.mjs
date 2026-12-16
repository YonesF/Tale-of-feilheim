// What stands on the Far Road (T-138): twenty props and five grounds, sculpted in code. Pure; no sourced art.
// Run: node scripts/bake-far-road.mjs
import { writeFileSync } from 'node:fs';
import { Pixmap, hex, mix, bayer } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { Clay, ramp, grain } from './lib/sculpt.mjs';
import { FAR_PROPS, FAR_CELL as C, FAR_CAP as K, FAR_LANDS } from '../src/game/world/far-art.ts';

const { sin, cos, PI, abs, max, min, floor, hypot, atan2, round, sqrt } = Math;
const sheet = new Pixmap(C.cols * C.w, K.y + K.h * FAR_LANDS.length);

const SLATE = ramp('#0a1118', '#15232c', '#243a43', '#3c5960', '#608180', '#93b0a6');
const COPPER = ramp('#08161a', '#12302f', '#1f5148', '#378069', '#66ad8a', '#a9d9b4');
const WET = ramp('#0b0d12', '#1b1c22', '#312d2f', '#4c433e', '#6d6054', '#8f8069');
const REED = ramp('#0a1514', '#142a25', '#25453a', '#3f6650', '#6b8d6a', '#a3b889');
const WOOD = ramp('#0f090b', '#211316', '#3a2220', '#57352b', '#784d39', '#9b6d4c');
const IRON = ramp('#0a0a10', '#191a22', '#2e2f39', '#4b4c54', '#75736f', '#a8a293');
const BONE = ramp('#1b141a', '#3a2b30', '#69524c', '#9c8264', '#c9b18c', '#ece0bd');
const ROPE = ramp('#1a1110', '#33211b', '#5b3e2c', '#86633f', '#ad8a58', '#cfb07a');
const RAG = ramp('#12080c', '#260f15', '#421a1d', '#642826', '#863d31', '#a65b42');
const MARBLE = ramp('#14101f', '#2a2440', '#494264', '#74698c', '#a69bb4', '#dcd2dc');
const BRASS = ramp('#170f1c', '#33222f', '#5f413d', '#976f48', '#cda55d', '#f5dc92');
const WAX = ramp('#2a1a2a', '#57394a', '#94697a', '#c9a0a0', '#eccfbe', '#fff5e2');
const PALE = ramp('#1f1620', '#443444', '#766069', '#a99692', '#d6c9bc', '#f8f0e4');
const VOID = ramp('#050408', '#0c0912', '#171120', '#271c33', '#3e2d4b', '#5f4a6a');
const petal = ['#7d2740', '#c4637c', '#eeb0b8', '#fce0dc', '#ffffff'].map((c) => hex(c));
const glassy = ['#7a1f58', '#33479f', '#cf8a33', '#2a7f74', '#8d2f9e', '#b4303f'].map((c) => hex(c));

function skull(m, x, y, s, r = BONE, eye = 0) {
  m.orb(x, y, 5 * s, 5 * s, r); m.orb(x, y + 4 * s, 3.3 * s, 2.8 * s, r, { line: false });
  for (const k of [-1, 1]) { m.pit(x + k * 2 * s, y + 0.6 * s, 1.5 * s, 1.7 * s); if (eye) m.ember(x + k * 2 * s, y + 0.6 * s, eye); }
  for (let i = -1; i <= 1; i++) m.put(x + i * 1.6 * s, y + 6 * s, m.out);
}
function slab(m, x, y, w, h, r, lean = 0, tex = 0.35) {
  m.cloth(y - h, y, (v) => x - w / 2 + lean * (1 - v), (v) => x + w / 2 + lean * (1 - v), r, { folds: 0.4, deep: 0.5, torn: 0, seed: round(x + h) });
  for (let i = 0; i < h / 7; i++) { const yy = y - 3 - i * 7, off = lean * (1 - (y - yy) / -h - 1); m.ink(x - w / 2 + 1 - off, yy, x + w / 2 - 1 - off, yy, r[1]); for (let k = 0; k < w / 9; k++) m.ink(x - w / 2 + 4 + k * 9 + (i % 2) * 4 - off, yy, x - w / 2 + 4 + k * 9 + (i % 2) * 4 - off, yy + 5, r[1]); }
}
function bloom(m, x, y, R, n, seed) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + seed, d = R * sqrt((i + 0.5) / n), X = x + cos(a) * d, Y = y + sin(a) * d * 0.62, light = 0.5 - (Y - y) / R * 0.5 - (X - x) / R * 0.2 + (grain(X * 0.3 + 9, Y * 0.3 + 9) - 0.5) * 0.5;
    m.pit(X, Y, 2.2, 1.7, petal[max(0, min(4, floor(light * 4.4)))]);
  }
}

const ART = {
  steeple(m) {
    // A drowned chapel's tower, leaning out of the shore, its bell-light still lit.
    const L = (y) => -y * 0.13;
    m.cloth(-62, 2, (v) => -18 + L(-62 * (1 - v)), (v) => 18 + L(-62 * (1 - v)), SLATE, { folds: 0.4, deep: 0.5, torn: 0, seed: 2 });
    for (let i = 0; i < 9; i++) { const y = -4 - i * 7; m.ink(-17 + L(y), y, 17 + L(y), y, SLATE[1]); for (let k = 0; k < 4; k++) m.ink(-13 + k * 9 + (i % 2) * 4 + L(y), y, -13 + k * 9 + (i % 2) * 4 + L(y), y + 6, SLATE[1]); }
    m.pit(L(-42), -42, 8, 13, SLATE[0]); m.pit(L(-43), -43, 6.5, 11, hex('#0a2b30')); m.orb(L(-40), -41, 4.6, 5.5, COPPER); m.ember(L(-40), -34, 1.8);
    m.ink(L(-42), -54, L(-42), -46, COPPER[4]);
    m.cloth(-112, -60, (v) => L(-112) - 1 - v * 22 + (L(-60) - L(-112)) * v, (v) => L(-112) + 1 + v * 22 + (L(-60) - L(-112)) * v, COPPER, { folds: 2.2, deep: 0.5, torn: 0.04, seed: 6 });
    for (let i = 1; i < 8; i++) { const y = -112 + i * 6.5, w = i * 2.6; m.ink(L(y) - w, y, L(y) + w, y + 1, COPPER[1]); }
    m.tube([[L(-112), -110, 1.3], [L(-120), -120, 0.8]], IRON); m.ink(L(-117) - 3, -117, L(-117) + 3, -117, IRON[4]);
    for (let i = 0; i < 12; i++) { const x = -22 + i * 4; m.tube([[x, 2, 1.8], [x + sin(i) * 3, -6 - (i * 7) % 12, 0.6]], REED, { tex: 0 }); }
    for (let i = 0; i < 5; i++) m.tube([[-15 + i * 8, -60, 1], [-14 + i * 8, -50 + (i * 5) % 12, 0.6]], REED, { tex: 0 });
  },
  bell(m) {
    m.tube([[-13, -2, 14], [2, -14, 12], [13, -25, 8], [17, -31, 5]], COPPER, { tex: 0.3 });
    m.orb(-20, 0, 8, 16, COPPER, { rot: 0.75 }); m.pit(-21, 1, 5, 12.5, hex('#061013'), 0.75); m.orb(-22, 0, 3.4, 3.4, IRON);
    m.tube([[17, -32, 2], [22, -38, 2.2], [18, -42, 1.6], [13, -36, 1.4]], IRON);
    for (const [a, b] of [[-6, -22], [3, -29]]) m.tube([[a, b, 0.9], [a + 10, b + 12, 0.9], [a + 13, b + 24, 0.9]], COPPER, { bias: 0.25, line: false });
    m.ink(0, -12, 4, -5, COPPER[0]); m.ink(4, -5, 2, 0, COPPER[0]); m.ember(-19, 1, 1.1);
    for (let i = 0; i < 12; i++) m.tube([[-32 + i * 5, 2, 2], [-32 + i * 5 + sin(i * 2) * 2, -3 - (i * 5) % 8, 0.6]], REED, { tex: 0 });
  },
  wreck(m) {
    for (let i = 0; i < 8; i++) { const x = -38 + i * 10, h = 20 + sin(i / 7 * PI) * 13; m.tube([[x + 5, 2, 2.6], [x - 1, -h * 0.55, 2.2], [x + 5, -h, 1]], WOOD, { bias: -0.1, tex: 0.3 }); }
    m.tube([[-48, -23, 2.2], [-34, -9, 4], [0, -2, 5], [34, -6, 4], [47, -20, 2.4]], WOOD, { tex: 0.35 }); for (let i = 0; i < 3; i++) m.tube([[-40 + i * 3, -17 + i * 5, 1.7], [0, -9 + i * 4, 2.2], [38 - i * 3, -14 + i * 5, 1.7]], WOOD, { bias: -0.06 + i * 0.04, tex: 0.35 });
    m.tube([[6, -6, 2.4], [2, -44, 1.8], [8, -78, 1.1]], WOOD, { tex: 0.3 }); m.tube([[-14, -62, 1.2], [26, -54, 1.2]], WOOD);
    m.cloth(-60, -18, (v) => -12 + v * 6, (v) => 22 - v * 9, RAG, { folds: 3, torn: 0.8, seed: 8, bias: -0.06 });
    m.tube([[46, -21, 1.2], [50, -31, 0.9]], IRON); m.orb(50, -26, 2.8, 3.4, IRON); m.ember(50, -26, 1.9);
  },
  reeds(m) {
    for (let i = 0; i < 22; i++) { const x = -32 + i * 3, h = 18 + (i * 17) % 26, b = sin(i * 1.9) * 7; m.tube([[x, 2, 1.1], [x + b * 0.3, -h * 0.6, 0.9], [x + b, -h, 0.5]], REED, { tex: 0.05, bias: i % 2 ? 0 : -0.14 }); if (i % 3 === 0) m.tube([[x + b * 0.8, -h + 3, 1.8], [x + b * 1.05, -h - 5, 1.6]], WOOD, { tex: 0.05 }); }
    skull(m, 7, -5, 0.9, BONE, 0.7);
  },
  gallows(m) {
    for (let i = 0; i < 5; i++) m.tube([[-32, -3 - i * 0, 2.6], [32, -4, 2.6]], WOOD, { tex: 0.3 });
    m.tube([[-26, 2, 3], [-24, -62, 2.8], [-25, -112, 2.6]], WOOD, { tex: 0.35, smooth: false }); m.tube([[-31, -107, 2.6], [36, -103, 2.2]], WOOD, { tex: 0.35, smooth: false }); m.tube([[-24, -82, 1.9], [-4, -104, 1.9]], WOOD, { tex: 0.3 });
    for (const [x, l, s] of [[10, 24, 0], [30, 36, 1]]) {
      for (let i = 0; i < l; i++) m.ink(x - 0.5, -103 + i, x + 0.5, -103 + i, ROPE[i % 3 ? 4 : 2]);
      const y = -103 + l; for (const k of [-1, 1]) m.tube([[x + k * 1.6, y + 24, 2], [x + k * 2.6, y + 38, 1.5], [x + k * 2 + 1, y + 46, 1]], BONE, { bias: -0.2 });
      m.cloth(y + 5, y + 34, (v) => x - 5 - v * 3, (v) => x + 5 + v * 3, s ? RAG : WET, { folds: 3, torn: 0.65, seed: x }); for (const k of [-1, 1]) m.tube([[x + k * 5, y + 8, 1.6], [x + k * 6, y + 24, 1]], BONE, { bias: -0.15 });
      m.orb(x + 2, y + 2, 4, 4.6, s ? ROPE : BONE, { rot: 0.5 }); m.put(x + 1, y + 1, m.out); m.put(x + 4, y + 3, m.out); m.ink(x - 3, y + 6, x + 4, y + 7, ROPE[3]);
    }
    m.tube([[-25, -113, 1.4], [-30, -119, 2.6], [-35, -117, 1]], VOID, { bias: 0.15 }); m.put(-34, -119, m.glow, 1);
  },
  wheel(m) {
    m.tube([[0, 2, 2.8], [1, -40, 2.4], [0, -72, 2.2]], WOOD, { tex: 0.35 });
    const n = 22; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; m.tube([[cos(a) * 29, -76 + sin(a) * 10, 2], [cos(b) * 29, -76 + sin(b) * 10, 2]], WOOD, { tex: 0.2, bias: sin(a) < 0 ? -0.15 : 0.05 }); }
    for (let i = 0; i < 4; i++) { const a = i * PI / 4; m.tube([[cos(a) * 28, -76 + sin(a) * 9, 1.4], [-cos(a) * 28, -76 - sin(a) * 9, 1.4]], WOOD); }
    m.tube([[-22, -79, 1.9], [-8, -84, 3.6], [8, -82, 3.4], [20, -76, 1.6]], BONE, { bias: -0.08 }); for (let i = 0; i < 5; i++) m.tube([[-9 + i * 4, -87, 0.9], [-10 + i * 4, -80, 0.9]], BONE); skull(m, -18, -84, 0.85);
    for (const [x, l] of [[-24, 20], [22, 24], [9, 14]]) m.tube([[x, -72, 1.4], [x + 1, -72 + l, 1]], BONE, { bias: -0.15 });
    m.cloth(-80, -54, () => -6, () => 12, RAG, { folds: 3, torn: 0.85, seed: 14 });
  },
  cage(m) {
    m.tube([[-18, 2, 2.6], [-17, -60, 2.3], [-16, -100, 2]], WOOD, { tex: 0.3 }); m.tube([[-18, -97, 1.9], [14, -99, 1.7]], WOOD); for (let i = 0; i < 14; i += 3) m.orb(12, -97 + i, 1.3, 1.8, IRON, { tex: 0 });
    m.pit(12, -62, 11, 17, hex('#0b0609')); m.ember(12, -55, 2.6); skull(m, 11, -64, 1.05, BONE, 0.9); m.tube([[11, -56, 2.4], [9, -48, 2]], BONE); m.tube([[13, -54, 1], [23, -50, 1], [26, -44, 0.8]], BONE);
    for (const k of [-11, -6, 0, 6, 11]) m.tube([[12, -83, 0.9], [12 + k, -74, 0.9], [12 + k, -52, 0.9], [12 + k * 0.5, -43, 0.9]], IRON, { tex: 0, line: abs(k) === 11 }); for (const y of [-73, -52]) m.tube([[1, y, 1], [23, y, 1]], IRON, { line: false });
  },
  stakes(m) {
    for (const [x, h, l] of [[-28, 34, -6], [-12, 48, 4], [5, 40, -3], [20, 56, 6], [34, 30, 5]]) { m.tube([[x, 2, 2.2], [x + l * 0.5, -h * 0.5, 1.9], [x + l, -h, 0.6]], WOOD, { tex: 0.3 }); skull(m, x + l * 0.9, -h + 5, 0.82, BONE, x === 20 ? 0.8 : 0); }
    m.cloth(-34, -10, () => -12, () => 2, RAG, { folds: 2, torn: 0.8, seed: 5 });
  },
  window(m) {
    // One great window, the wall long gone from round it.
    const w = 30, spring = -62, arch = (x) => spring - sqrt(max(0, 1 - (abs(x) / (w + 1)) ** 2)) * 44 - (w - abs(x)) * 0.12;
    for (let x = -w; x <= w; x++) for (let y = floor(arch(x)); y < -10; y++) {
      const cell = floor((x + 60) / 10), row = floor((y + 200) / 13), lead = (x + 60) % 10 === 0 || (y + 200) % 13 === 0 || abs(abs(x) - w / 2 + 5 - ((y * 0.3) % 10)) < 0.4, broken = grain(x * 0.11 + 7, y * 0.11 + 30) > 0.72;
      if (broken) continue;
      const d = hypot(x, y + 66), rose = d < 17, a = floor((atan2(y + 66, x) + PI) / (PI / 4)), k = 0.5 + 0.5 * grain(x * 0.2 + 3, y * 0.2 + 60);
      const edge = rose && (abs(d - 17) < 1 || abs(d - 8) < 0.8 || abs(((atan2(y + 66, x) + PI) / (PI / 4)) % 1 - 0.03) * d < 0.9);
      if (edge || (!rose && lead)) { m.put(x, y, hex('#140e20')); continue; }
      const c = glassy[rose ? (a + (d < 8 ? 3 : 0)) % 6 : (cell * 2 + row * 3) % 6], v = k + bayer(x + 99, y + 200) * 0.22 - abs(x) / 120;
      m.put(x, y, v > 0.94 ? mix(c, hex('#fff2cf'), 0.6) : v > 0.7 ? mix(c, hex('#ffd7b0'), 0.22) : mix(c, hex('#150d24'), 0.28), 1);
    }
    const R = []; for (let i = 0; i <= 20; i++) { const x = -w - 2 + i * (w + 2) / 10; R.push([x, abs(x) >= w ? spring : arch(x) - 2, 2.6]); } m.tube(R, MARBLE, { tex: 0.25 });
    for (const s of [-1, 1]) { m.tube([[s * 33, 2, 4.4], [s * 33, -30, 3.4], [s * 32, -66, 3]], MARBLE, { tex: 0.3, smooth: false }); m.tube([[s * 33, -66, 4], [s * 34, -76, 2.4], [s * 34, -92 + s * 8, 0.6]], MARBLE); } m.tube([[-34, -9, 3.4], [34, -9, 3.4]], MARBLE, { smooth: false }); slab(m, 0, 2, 60, 9, MARBLE);
  },
  pipes(m) {
    for (const [i, h] of [34, 50, 66, 84, 98, 80, 58, 42, 28].entries()) { const x = -32 + i * 8, l = (i - 4) * 1.4; m.tube([[x, 0, 3], [x + l, -h, 3]], BRASS, { tex: 0.16, smooth: false, bias: i % 2 ? -0.06 : 0.04 }); m.pit(x + l, -h, 2.7, 1.3); m.pit(x + l * 0.35, -16, 1.6, 3); m.put(x + l * 0.35, -15, m.glow, 1); }
    slab(m, 0, 2, 76, 11, MARBLE); m.tube([[-38, -11, 2], [38, -11, 2]], BRASS); for (let i = 0; i < 14; i++) m.put(-26 + i * 4, -6, i % 2 ? WAX[5] : WAX[1]);
  },
  mourner(m) {
    slab(m, 0, 2, 34, 12, MARBLE); m.cloth(-66, -10, (v) => -6 - sin(v * PI / 2) * 9 - v * 3, (v) => 6 + sin(v * PI / 2) * 10 + v * 5, MARBLE, { folds: 5, torn: 0.04, seed: 9, deep: 1 });
    m.orb(2, -64, 8.5, 10, MARBLE); m.pit(4, -61, 5, 6.6, hex('#120c1c')); for (const s of [-1, 1]) m.tube([[s * 9, -48, 3.2], [s * 6 + 6, -38, 2.4], [9, -50, 1.6]], MARBLE, { bias: 0.06 }); m.ink(3, -60, 3, -46, m.glow, 1); m.ink(7, -60, 7, -50, m.glow, 1); m.ember(3, -62, 0.7); m.ember(7, -62, 0.7);
    for (const s of [-1, 1]) m.tube([[s * 7, -52, 2.6], [s * 24, -78, 2.6], [s * 33, -60, 1.6], [s * 28, -34, 0.6]], MARBLE, { bias: -0.1 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.tube([[s * (14 + i * 5), -66 - i * 1.2, 1.4], [s * (14 + i * 4.4), -40 - i * 4, 0.6]], MARBLE, { bias: -0.14 });
  },
  candles(m) {
    for (let i = 0; i < 17; i++) { const x = -27 + i * 3.4, h = 7 + (i * 13) % 19 + (1 - abs(i - 8) / 8) * 9; m.tube([[x, 2, 2.4], [x, -h, 1.8]], WAX, { tex: 0.1, smooth: false, bias: i % 2 ? -0.12 : 0 }); m.tube([[x + 1.4, -h + 1, 0.8], [x + 1.6, -h + 7, 0.9]], WAX, { line: false }); m.put(x, -h - 2, WOOD[1]); m.ember(x, -h - 4, 0.9); m.put(x, -h - 6, m.glow, 1); }
    m.orb(0, 2, 33, 5, WAX, { bias: -0.2, keep: (x, y) => y < 3 });
  },
  blossom(m) {
    m.tube([[0, 2, 7], [-3, -20, 5.5], [5, -44, 4.6], [1, -66, 3.4]], PALE, { tex: 0.35 }); for (const [x, b] of [[-17, 4], [-9, 2], [12, 4], [21, 3]]) m.tube([[x * 0.3, -6, 3], [x * 0.7, -1, 2.4], [x, 3, 1]], PALE, { tex: 0.2 });
    const B = [[[4, -44], [22, -58], [34, -74]], [[-2, -38], [-18, -56], [-33, -66]], [[1, -62], [-9, -80], [-16, -96]], [[2, -60], [14, -82], [18, -100]], [[22, -58], [38, -60], [46, -54]], [[-18, -56], [-36, -50], [-44, -42]]]; for (const b of B) m.tube([[...b[0], 2.8], [...b[1], 1.9], [...b[2], 0.8]], PALE, { tex: 0.2 });
    for (const [i, [x, y, R]] of [[-16, -98, 17], [18, -102, 17], [2, -90, 18], [-33, -72, 16], [35, -78, 16], [-43, -48, 10], [44, -58, 11], [-14, -78, 13], [16, -76, 13]].entries()) bloom(m, x, y, R, round(R * R * 0.42), i);
    m.pit(1, -33, 2.6, 5); m.ink(1, -30, 2, -8, hex('#8e1f36')); m.ink(2, -28, 4, -14, hex('#c23048')); m.ember(1, -34, 1.1); for (let i = 0; i < 12; i++) m.pit(-44 + (i * 37) % 90, -38 + (i * 23) % 38, 1, 0.7, petal[1 + i % 3]);
  },
  roots(m) {
    for (let i = 0; i < 7; i++) { const x = -36 + i * 12, h = 17 + (i * 11) % 20; m.tube([[x - 9, 3, 2], [x - 3, -h, 3], [x + 6, -h * 0.9, 2.5], [x + 12, 3, 1.6]], PALE, { tex: 0.3, bias: i % 2 ? -0.1 : 0 }); } skull(m, -10, -9, 1.2, BONE); skull(m, 17, -6, 0.95, BONE, 0.6); bloom(m, 28, -24, 7, 22, 2); bloom(m, -30, -28, 6, 18, 4);
  },
  skulls(m) {
    for (const [x, y, s] of [[-18, -5, 1.1], [-6, -5, 1.15], [7, -5, 1.1], [19, -5, 1], [-12, -16, 1.1], [1, -17, 1.15], [13, -16, 1], [-5, -28, 1.05], [7, -28, 1], [1, -39, 1.15]]) skull(m, x, y, s, BONE, (x * 7 + y) % 3 === 0 ? 0.9 : 0);
    m.tube([[1, -46, 1.5], [0, -57, 1.2], [7, -66, 0.8]], PALE); m.tube([[0, -55, 1], [-8, -64, 0.6]], PALE); bloom(m, 8, -68, 7, 22, 1); bloom(m, -9, -66, 6, 18, 5); for (const x of [-25, 26]) { m.tube([[x, 2, 2], [x, -8, 1.8]], WAX, { smooth: false }); m.ember(x, -12, 1.2); }
  },
  sapling(m) {
    m.tube([[0, 2, 2.6], [3, -16, 2], [-2, -34, 1.4], [3, -50, 0.8]], PALE, { tex: 0.2 }); m.tube([[1, -22, 1.4], [14, -34, 0.8]], PALE); m.tube([[0, -30, 1.2], [-13, -42, 0.7]], PALE); bloom(m, 4, -54, 12, 62, 1); bloom(m, 15, -37, 8, 28, 3); bloom(m, -14, -45, 9, 34, 6); for (let i = 0; i < 9; i++) m.pit(-20 + i * 5, -1 - i % 2, 1.2, 0.7, petal[1 + i % 3]);
  },
  obelisk(m) {
    m.cloth(-112, 2, (v) => -7 - v * 11, (v) => 8 + v * 11, VOID, { folds: 0.5, deep: 0.9, torn: 0.02, seed: 3, bias: 0.14 }); m.cloth(-122, -108, (v) => 0 - v * 8, (v) => 1 + v * 8, VOID, { folds: 0.5, torn: 0, bias: 0.22 });
    const pts = [[2, -110], [-3, -92], [5, -74], [-2, -56], [6, -38], [1, -20], [5, 0]]; for (let i = 0; i < 6; i++) { m.ink(pts[i][0] - 1, pts[i][1], pts[i + 1][0] - 1, pts[i + 1][1], hex('#b3401f'), 1); m.ink(...pts[i], ...pts[i + 1], m.glow, 1); m.ink(pts[i + 1][0], pts[i + 1][1], pts[i + 1][0] + (i % 2 ? -8 : 7), pts[i + 1][1] + 5, hex('#b3401f'), 1); }
    for (const p of pts.slice(1, 6)) m.ember(p[0], p[1], 1.1); for (let i = 0; i < 6; i++) { const y = -96 + i * 15; m.ink(-8 - i * 1, y, -5 - i, y + 4, VOID[5]); m.ink(-5 - i, y + 4, -9 - i, y + 7, VOID[5]); }
    for (const [x, r] of [[-24, 6], [25, 7], [33, 4]]) m.orb(x, 0, r * 1.3, r, VOID, { bias: 0.16, keep: (a, b) => b < 3 });
  },
  shards(m) {
    // Pieces of the land that never came down.
    for (const [x, y, w, h] of [[-26, -40, 17, 18], [12, -70, 22, 24], [34, -28, 11, 13], [-10, -102, 11, 12]]) { for (let i = -w; i <= w; i++) { const d = h * (1 - abs(i) / w) ** 0.8 * (0.75 + 0.5 * grain(i * 0.4 + x + 50, 3)); for (let j = 0; j < d; j++) m.skin(x + i, y + j, i / w * 0.7 - 0.1, j / h * 0.9 - 0.2, VOID, 0.2, 0.3); m.put(x + i, y + floor(d), m.out); } m.ink(x - w, y, x + w, y, VOID[5]); for (let i = -w + 2; i < w - 1; i += 4) m.tube([[x + i, y, 1], [x + i + 1, y - 3 - abs(i * 3 + x) % 4, 0.5]], BONE, { tex: 0 }); m.ember(x, y + h * 0.55, 1); m.ink(x, y + h * 0.5, x + 3, y + h * 0.85, m.glow, 1); }
    for (let i = 0; i < 12; i++) m.put(-34 + (i * 29) % 76, -10 - (i * 41) % 90, i % 3 ? VOID[4] : m.glow, i % 3 ? 0 : 1);
  },
  hand(m) {
    // Something larger than the God tried to climb out here.
    m.tube([[-4, 4, 15], [-2, -20, 13], [0, -38, 15]], VOID, { bias: 0.16, tex: 0.3 }); for (const [x, a, l] of [[-13, -0.42, 46], [-5, -0.15, 58], [5, 0.06, 60], [14, 0.28, 50]]) m.tube([[x, -44, 5], [x + sin(a) * l * 0.5, -44 - cos(a) * l * 0.5, 4.4], [x + sin(a + 0.22) * l * 0.85, -44 - cos(a) * l * 0.88, 3.6], [x + sin(a + 0.42) * l * 0.9, -44 - cos(a) * l + 7, 1]], VOID, { bias: 0.2, tex: 0.3 });
    m.tube([[13, -26, 5.4], [29, -40, 4.6], [37, -56, 3.4], [33, -68, 1]], VOID, { bias: 0.2, tex: 0.3 }); for (let i = 0; i < 4; i++) m.ink(-12 + i * 7, -26 + i, -9 + i * 7, 0, i % 2 ? hex('#b3401f') : m.glow, 1); m.pit(1, -38, 6.5, 7.5); m.ember(1, -38, 3); m.pit(1, -38, 0.8, 3.6, m.out, 0, 1); for (const x of [-26, 24]) m.orb(x, 1, 8, 5, VOID, { bias: 0.16, keep: (a, b) => b < 3 });
  },
  chains(m) {
    for (const [x, l] of [[-28, -8], [24, 9]]) { m.tube([[x, 3, 5], [x + l * 0.3, -44, 4], [x + l, -94, 3]], VOID, { bias: 0.18, tex: 0.3 }); m.tube([[x + l - 5, -94, 2], [x + l, -106, 2.4], [x + l + 5, -94, 2]], IRON); } for (let i = 0; i <= 26; i++) { const u = i / 26, x = -36 + u * 69, y = -92 + sin(u * PI) * 44; m.orb(x, y, i % 2 ? 2.8 : 1.7, i % 2 ? 1.7 : 2.8, IRON, { tex: 0.1 }); if (i === 13) { m.tube([[x, y + 3, 1.4], [x, y + 12, 1.4]], IRON); skull(m, x, y + 18, 1.3, BONE, 1.3); } }
  },
};

const LIGHT = { d: ['#58f0d8', '#8fd8d4'], g: ['#ff8a4a', '#d98a70'], n: ['#d58bff', '#c6aef0'], a: ['#ff4d6a', '#ffd9d2'], e: ['#ffb84d', '#e88a5a'] };
for (const [i, name] of FAR_PROPS.entries()) {
  const land = FAR_LANDS[floor(i / 4)], [glow, rim] = LIGHT[land], m = new Clay(C.w, C.h, C.x, C.y, glow);
  m.under = 0.28; ART[name](m); m.rim(hex(rim), 0.3); sheet.blit(m.p, (i % C.cols) * C.w, floor(i / C.cols) * C.h);
}

// The grounds. Each is a strip of four turns that joins itself, so any column meets any other.
const GROUND = {
  d: { r: ['#070d12', '#0f1d24', '#1b333a', '#2f5557', '#57887f'], up: 2, edge: '#9fe4d2' },
  g: { r: ['#14080a', '#2a1013', '#4a1a1a', '#742a22', '#a64a30'], up: 5, edge: '#d87a48' },
  n: { r: ['#120d1d', '#272040', '#463b66', '#73659a', '#b3a3cc'], up: 1, edge: '#e8d8f4' },
  a: { r: ['#2a1220', '#6a2a42', '#c06a80', '#f0bcc0', '#fff2ec'], up: 4, edge: '#ffffff' },
  e: { r: ['#050307', '#120b16', '#241626', '#3d2533', '#63404a'], up: 2, edge: '#ff9a44' },
};
const R = (a, b) => grain(a * 7.3 + 11, b * 3.1 + 7);
for (const [row, land] of [...FAR_LANDS].entries()) for (let x = 0; x < K.w * K.turns; x++) {
  const { r, up, edge } = GROUND[land], C5 = r.map((c) => hex(c)), Y0 = K.y + row * K.h, u = x % 16, inner = u === 0 || u === 15 ? 0.5 : 1;
  const blade = land === 'n' ? 0 : round(up * R(x, row) * inner * (land === 'a' ? 0.9 : 1.25)), depth = 7 + round(2 * R(x + 40, row + 5));
  for (let y = K.over - blade; y < K.over + depth; y++) {
    const k = (y - K.over + blade) / (depth + blade), i = max(0, min(4, floor(3.9 - k * 4 + (bayer(x, y) - 0.5) * 1.3 + (R(x, y + 60) - 0.5) * 1.4)));
    if (y === K.over + depth - 1 && bayer(x, y) < 0.5) continue; sheet.put(x, Y0 + y, C5[i]);
  }
  const top = K.over - blade;
  if (land === 'd') { if (sin(x * 0.4 + floor(x / 16)) > 0.35) sheet.put(x, Y0 + K.over, hex(edge)); else if (x % 5 === 0) sheet.put(x, Y0 + K.over + 1, C5[3]); }
  else if (land === 'n') { const t = glassy[floor(x / 4) % 6]; sheet.put(x, Y0 + K.over - 1, C5[4]); if (x % 8 !== 0) { sheet.put(x, Y0 + K.over + 2, mix(t, C5[1], 0.35)); sheet.put(x, Y0 + K.over + 3, mix(t, C5[0], 0.55)); } else for (let y = 0; y < 5; y++) sheet.put(x, Y0 + K.over + y, C5[0]); }
  else if (land === 'e') { const vein = abs(sin(x * 0.31 + 1.2)) < 0.22; if (vein) { sheet.put(x, Y0 + K.over, hex(edge)); sheet.put(x, Y0 + K.over + 1, hex('#b3401f')); sheet.put(x, Y0 + K.over + 2, hex('#6a2418')); } else sheet.put(x, Y0 + top, C5[4]); }
  else if (land === 'a') { if (R(x, 90) > 0.45) sheet.put(x, Y0 + top, hex(edge)); if (R(x, 120) > 0.72) sheet.put(x, Y0 + K.over + 2, C5[1]); }
  else if (R(x, 90) > 0.6) sheet.put(x, Y0 + top, hex(edge));
}
writeFileSync(process.argv[2] ?? new URL('../src/game/world/far-road.png', import.meta.url), encodePNG(sheet));
