/**
 * Stjernheim's distance, carved (T-170): the observatories on their drifting rocks, the crystal under the realm and
 * the Archive's shelves. Each is a band of the sky's sheet, `W` across and joining itself.
 */
import { rng, type Pixmap } from '../../lib/pixmap.ts';
import { Carving, egg, limb, ramp, type Ramp } from './carve.ts';
import { skull } from './ornament.ts';

const W = 640;
const H = 300;
const LAMP = ramp('7a3a2a a85a30 d08038 eaa848 ffc868 ffe098 fff0c4 fffbe6');
const CYAN = ramp('10305a 1c5480 2c80aa 48acd0 74d2ea a4ecf8 d4fbff ffffff');
const ROSE = ramp('3a1a4a 5a2560 85387c b2558c d97aa4 f0a4c0 ffcfe0 fff0f6');

interface Look { rock: Ramp; wall: Ramp; roof: Ramp; brass: Ramp; seed: number }
const FAR: Look = {
  rock: ramp('2a2052 332860 3d3070 483a80 554690 6554a0 7a68b4 947fca'), wall: ramp('302660 3a2e70 463a82 544694 6454a6 7866b6 907cc8 b09cde'),
  roof: ramp('2c2462 362e74 423a88 50489c 6058ae 746cc0 8c86d2 aaa6e6'), brass: ramp('5a3a5c 744a62 906068 ae7a70 cc987a e2b88c f2d6a6 fff0cc'), seed: 5,
};
const NEAR: Look = {
  rock: ramp('0f0b26 15102f 1c163c 251d4c 30265e 3e3274 52438e 6e5cae'), wall: ramp('130f2e 1b153c 251d4c 31275e 3f3374 51438c 6959a8 8a78c6'),
  roof: ramp('120f34 1a1644 242056 302b6a 3e397e 504b94 6863ae 8a86cc'), brass: ramp('2a1a30 44283a 683e40 925a48 bc7e50 dca45e f0c884 ffecba'), seed: 9,
};

const wrap = (x: number): number => ((Math.round(x) % W) + W) % W;

/** A round tower: its stone in courses, its windows lit, a gallery under its roof. */
function tower(c: Carving, L: Look, x: number, base: number, half: number, h: number, r: () => number, z: number, lamps = 0.5): void {
  for (let j = 0; j <= h; j++) for (let i = -half; i <= half; i++) {
    const u = i / (half + 0.4);
    const course = j % 7 === 0 ? -0.1 : (Math.round(Math.asin(Math.max(-1, Math.min(1, u))) * half * 1.2 + (Math.floor(j / 7) % 2) * 4) % 8 === 0 ? -0.07 : 0);
    c.put(wrap(x + i), base - j, L.wall, z + Math.sqrt(1 - u * u) * half * 0.75, course + c.rough(x + i, base - j, 5) * 0.1);
  }
  for (const [y, out] of [[h, 2], [h - 1, 2], [h - 2, 1], [Math.round(h * 0.45), 1], [3, 1], [2, 1], [1, 2]] as const) for (let i = -half - out; i <= half + out; i++) c.put(wrap(x + i), base - y, L.wall, z + Math.sqrt(Math.max(0, 1 - (i / (half + out + 0.4)) ** 2)) * half * 0.75 + 2, y === h ? 0.2 : 0.02);
  for (let i = -half; i <= half; i += 3) for (let j = 3; j < 6; j++) c.put(wrap(x + i), base - h + j, L.wall, z + 1, -0.2);
  const cols = half > 9 ? [-0.55, 0, 0.55] : half > 5 ? [-0.4, 0.4] : [0];
  for (let y = 10; y < h - 9; y += 12) for (const q of cols) {
    const lit = r() < lamps;
    const X = x + Math.round(q * half);
    for (let j = 0; j < 5; j++) { c.put(wrap(X), base - y - j, lit ? LAMP : L.wall, z + 1, lit ? 0.1 + j * 0.05 : -0.4); if (half > 9 && j < 4) c.put(wrap(X + 1), base - y - j, lit ? LAMP : L.wall, z + 1, lit ? 0.05 : -0.4); }
    c.put(wrap(X), base - y - 5, L.wall, z + half * 0.75 + 1.4, 0.14);
  }
}

/** Its dome: ribbed in brass, slit for the glass, the great tube leaning out. */
function dome(c: Carving, L: Look, x: number, y0: number, rad: number, z: number, glass: number): void {
  const hh = rad * 0.96;
  for (let j = 0; j <= hh; j++) {
    const w = rad * Math.sqrt(1 - (j / (hh + 0.4)) ** 2);
    for (let i = -Math.floor(w); i <= w; i++) {
      const u = i / (w + 0.3);
      const lon = Math.asin(Math.max(-1, Math.min(1, u))) / (Math.PI / 2);
      const rib = Math.abs(((lon * 3.5 + 0.5) % 1 + 1) % 1 - 0.5) * w > w * 0.44;
      c.put(wrap(x + i), y0 - j, rib ? L.brass : L.roof, z + Math.sqrt(Math.max(0, 1 - (i / rad) ** 2 - (j / hh) ** 2)) * rad * 0.8 + (rib ? 0.7 : 0), rib ? -0.12 : j % 6 === 0 ? -0.08 : 0.02);
    }
  }
  for (let i = -rad - 1; i <= rad + 1; i++) for (let j = 0; j < 2; j++) c.put(wrap(x + i), y0 + 1 - j, L.brass, z + rad * 0.8 * Math.sqrt(Math.max(0, 1 - (i / (rad + 1.4)) ** 2)) + 1, j ? 0.1 : -0.1);
  if (glass) {
    // The slit, and what looks out of it.
    for (let j = 1; j < hh * 0.92; j++) { const w = Math.max(1, rad * 0.13 * Math.sqrt(1 - (j / hh) ** 2) * 2); for (let i = 0; i < w; i++) c.put(wrap(x + glass * (rad * 0.2 + j * 0.12) + i), y0 - j, L.rock, z + rad * 0.3, -0.4); }
    const X = x + glass * rad * 0.24, Y = y0 - rad * 0.46;
    limb(c, L.brass, X, Y, rad * 0.13, X + glass * rad * 0.9, Y - rad * 0.86, rad * 0.17, z + rad);
    for (const v of [0.3, 0.66, 1]) limb(c, L.brass, X + glass * rad * (0.9 * v - 0.03), Y - rad * 0.86 * v + 1, rad * 0.2, X + glass * rad * 0.9 * v, Y - rad * 0.86 * v, rad * 0.2, z + rad + 0.6, { t: 0.1 });
    egg(c, CYAN, X + glass * rad * 0.95, Y - rad * 0.92, 1.4, 1.4, z + rad + 3, 1, 0.3);
  } else { for (let j = 0; j < rad * 0.7; j++) c.put(wrap(x), y0 - hh - j, L.brass, z + 3, 0.1); egg(c, L.brass, x, y0 - hh - rad * 0.36, 1.8, 1.8, z + 4, 1.4, 0.1); }
}

function cone(c: Carving, L: Look, x: number, y0: number, half: number, h: number, z: number): void {
  for (let j = 0; j <= h; j++) { const w = (half + 1.4) * (1 - j / h) ** 1.12; for (let i = -Math.floor(w); i <= w; i++) c.put(wrap(x + i), y0 - j, L.roof, z + Math.sqrt(Math.max(0, 1 - (i / (w + 0.3)) ** 2)) * half * 0.7, j % 4 === 0 ? -0.14 : (i + (Math.floor(j / 4) % 2) * 2 + 60) % 4 === 0 ? -0.08 : 0.02); }
  for (let j = 0; j < 5; j++) c.put(wrap(x), y0 - h - j, L.brass, z + 2, 0.12);
}

/** Rock broken from under a world, still hanging: grass of frost on top, roots of stone below. */
function isle(c: Carving, L: Look, x: number, y: number, half: number, seed: number): void {
  for (let i = -half; i <= half; i++) {
    const u = 1 - Math.abs(i / half) ** 1.6;
    const d = half * 0.92 * u * (0.62 + Math.max(0, c.rough(x + i, seed, 9, 2) + 0.35) * 1.1) + 2;
    for (let j = -1; j < d && y + j < H; j++) {
      const v = j / d;
      const facet = c.rough((x + i) * 0.8 + j * 0.5, y + j * 0.45 + seed, 12, 2) * 9 + c.rough(x + i, y + j, 4) * 1.4;
      c.put(wrap(x + i), y + j, L.rock, (1 - Math.abs(i / half) ** 2) * 9 - v * 7 + facet, j < 1 ? 0.34 : j < 3 ? 0.08 : -v * 0.24);
    }
  }
  for (let k = 0; k < half / 6; k++) { const i = (c.rough(k * 7, seed, 3) * 1.4) * half; for (let j = 0; j < 7; j++) c.put(wrap(x + i), y + 1 + j, L.rock, 8, 0.24 - j * 0.05); }
}

function bridge(c: Carving, L: Look, x0: number, x1: number, y: number, lost: number, z: number): void {
  const span = 20;
  for (let x = x0, k = 0; x < x1; x += span, k++) {
    if (k === lost) { for (let i = 0; i < 5; i++) for (let j = 0; j < 7 - i; j++) { c.put(wrap(x + i), y + j, L.wall, z + 2, j ? 0 : 0.2); c.put(wrap(x + span - 1 - i), y + j, L.wall, z + 2, j ? 0 : 0.2); } continue; }
    for (let i = 0; i < span; i++) {
      const a = Math.abs(i - span / 2 + 0.5) / (span / 2 - 2.5);
      const arch = a < 1 ? 7 + (1 - Math.sqrt(1 - a * a)) * 11 : 999;
      const deep = a < 1 ? arch : 34 - Math.abs(k - lost) * 3;
      for (let j = 0; j < Math.min(deep, 34); j++) c.put(wrap(x + i), y + j, L.wall, z + (j < 2 ? 3 : j < 3 ? 0 : 2 + (a >= 1 ? 1.4 - Math.abs(Math.abs(i - span / 2 + 0.5) - 9) * 0.6 : 0)), j === 0 ? 0.24 : j === 2 ? -0.18 : j % 6 === 5 ? -0.1 : -j * 0.006);
      if (i % 5 < 2) for (let j = 1; j < 4; j++) c.put(wrap(x + i), y - j, L.wall, z + 2, j === 3 ? 0.2 : 0);
    }
  }
}

/** Two bands of observatories: small and hazy, then great and dark. */
export function starCity(near: boolean): Pixmap {
  const L = near ? NEAR : FAR;
  const c = new Carving(W, H, 600 + L.seed, true);
  const r = rng(77 + L.seed);
  const settle = near ? [[130, 238, 66, 1], [420, 246, 78, -1]] : [[70, 214, 38, 1], [214, 196, 30, -1], [352, 222, 44, 1], [498, 204, 34, -1], [592, 232, 24, 1]];
  if (near) bridge(c, L, 192, 346, 206, 3, 0);
  settle.forEach(([x, y, w, d], n) => {
    isle(c, L, x, y, w, 40 + n * 17);
    const k = near ? 1 : 0.58;
    const at = (q: number) => x + Math.round(q * w * d);
    // Low houses first, the great tower last.
    tower(c, L, at(-0.72), y, Math.round(8 * k), Math.round(30 * k), r, 2, 0.6); cone(c, L, at(-0.72), y - Math.round(30 * k), Math.round(8 * k), Math.round(20 * k), 2);
    tower(c, L, at(0.74), y, Math.round(9 * k), Math.round(24 * k), r, 2, 0.6); dome(c, L, at(0.74), y - Math.round(24 * k) - 1, Math.round(9 * k), 2, 0);
    tower(c, L, at(-0.36), y, Math.round(7 * k), Math.round(58 * k), r, 3, 0.5); cone(c, L, at(-0.36), y - Math.round(58 * k), Math.round(7 * k), Math.round(27 * k), 3);
    const [half, h] = [Math.round((near ? 21 : 19) * k), Math.round((near ? 62 : 52) * k * (n % 2 ? 1.16 : 0.92))];
    tower(c, L, at(0.16), y, half, h, r, 6, 0.55);
    dome(c, L, at(0.16), y - h - 1, half, 6, (n % 2 ? -1 : 1) * d);
    // A walled terrace along the front, with an arcade in it.
    for (let i = -Math.round(w * 0.86); i <= w * 0.86; i++) for (let j = 0; j < Math.round(9 * k); j++) { const a = ((i % 7) + 7) % 7; c.put(wrap(x + i), y - j, L.wall, 9 + half * 0.8, a > 1 && a < 6 && j < Math.round(6 * k) ? -0.34 : j === Math.round(9 * k) - 1 ? 0.24 : 0); }
    if (near) for (const q of [-0.9, 0.9]) { limb(c, L.brass, x + q * w, y, 0.8, x + q * w, y - 20, 0.7, 12); for (let i = 1; i < 13; i++) for (let j = 0; j < 6 - i * 0.34; j++) c.put(wrap(x + q * w + i), y - 19 + j + Math.round(Math.sin(i * 0.6) * 1.2), ROSE, 6, -0.16); }
  });
  return c.lit({ base: near ? 0.42 : 0.5, gain: near ? 0.44 : 0.3, cast: near ? 0.2 : 0.1, grain: 0.05, seed: L.seed, add: (_x, y) => -Math.max(0, y - 236) * 0.003 });
}

function shard(c: Carving, m: Ramp, x: number, y: number, h: number, lean: number, dir: number, z: number): void {
  const half = Math.max(2, h * 0.15);
  for (let j = 0; j < h; j++) {
    const v = j / h;
    const w = half * (v < 0.72 ? 1 - v * 0.2 : ((1 - v) / 0.28) * 0.86);
    const cx = x + lean * v;
    for (let i = Math.ceil(-w); i <= w; i++) {
      const u = i / (w + 0.01);
      // Three faces: one to the light, one lit from inside, one in its own shade; and the glow at the root.
      const t = (u < -0.3 ? 0.2 : u < 0.34 ? 0.02 : -0.2) + (Math.abs(u + 0.3) * w < 0.6 ? 0.24 : 0) + (v > 0.72 && u < 0.34 ? 0.14 : 0) + (v < 0.2 ? 0.1 : 0) + (Math.abs(u) > 0.94 ? -0.1 : 0);
      c.put(wrap(cx + i), y - dir * j, m, z + (1 - Math.abs(u)) * 3, t);
    }
  }
}

/** The crystal that grows under the realm, floor and roof. */
export function starCrystals(): Pixmap {
  const c = new Carving(W, H, 611, true);
  const r = rng(613);
  const DEEP = ramp('071228 0b1e3c 112e54 19426e 245c8a 3780aa 5caacb 9ad8ec');
  const ROSY = ramp('1c0c30 2e1444 4a2160 703480 9c4e98 c676ac e6a4c4 ffdcea');
  for (const [z, n, k] of [[0, 34, 1.15], [4, 26, 0.8]] as const) for (let i = 0; i < n; i++) {
    const x = (i + r() * 0.7) * (W / n);
    const m = r() < 0.24 ? ROSY : DEEP;
    for (const q of [-1, 1, 0]) shard(c, m, x + q * 7, H - 1, (26 + r() * 66) * k * (q ? 0.62 : 1), q * 15 + r() * 6, 1, z + (q ? 0 : 2));
    if (i % 2) for (const q of [-1, 0]) shard(c, r() < 0.2 ? ROSY : DEEP, x + q * 8, 0, (18 + r() * 42) * k, (q + 0.5) * 14, -1, z);
  }
  // Dim toward the root: it is light seen through a great deal of dark.
  return c.lit({ base: 0.28, gain: 0.3, cast: 0.16, grain: 0.03, seed: 5, add: (_x, y) => Math.min(y, H - 1 - y) / H * 0.3 - 0.03 });
}

/** The Archive, floor to floor: every thing that was ever seen, and the ladders to reach it. */
export function starShelves(): Pixmap {
  const c = new Carving(W, H, 621, true);
  const r = rng(623);
  const OAK = ramp('0d0712 170d1c 241528 351f34 4a2d40 633f4e 805661 a47a7c');
  const BRASS = ramp('2a1524 45242c 6c3f34 98613c c08a48 e0b464 f4d892 fff4c8');
  const SPINES = ['140c26 1f1438 2d1f4c 3f2d64 543f7e 6e589a 8e78b8 b8a4d8', '0c1426 121f3a 1b2e52 28416c 385886 4e74a0 6e96bc 9cc0da', '1c0c18 2e1424 451f34 602d46 7e3f5a 9c5672 bc7690 dca0b4', '1a120c 2c1e14 44301e 60462c 80603e a07c54 c0a074 e0c8a0', '0c1a1a 122a2a 1c3f3e 285856 387472 4e9290 72b2ae a4d4d0'].map(ramp);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.put(x, y, OAK, 0, -0.34);
  for (let b = 0; b < 8; b++) {
    const x0 = b * 80 + 10;
    const x1 = b * 80 + 79;
    for (let f = 0; f < 3; f++) {
      const top = f * 100;
      // Each storey: three shelves under a carved head, a desk of drawers at its foot.
      for (let s = 0; s < 3; s++) {
        const y = top + 34 + s * 22;
        const room = s === 0 ? 17 : 18;
        for (let x = x0 + 3; x < x1 - 4;) {
          const q = r();
          if (q < 0.07) { x += 5 + r() * 6; continue; }
          if (q < 0.1 && x < x1 - 14) { skull(c, x + 1, y - 7, 4, r, 0.05); x += 9; continue; }
          if (q < 0.14 && x < x1 - 14) { egg(c, BRASS, x + 5, y - 7, 4, 4, 3, 3, 0); for (let j = 0; j < 3; j++) c.put(x + 5, y - 1 - j, BRASS, 4, 0); for (let i = -5; i <= 5; i++) c.put(Math.round(x + 5 + i), Math.round(y - 7 + i * 0.4), BRASS, 7, 0.14); x += 13; continue; }
          const w = 2 + Math.floor(r() * 3.6);
          const h = Math.min(room, 10 + Math.floor(r() * 8));
          const m = SPINES[Math.floor(r() * SPINES.length)];
          const t = (r() - 0.5) * 0.16;
          const lean = r() < 0.08 ? 1 : 0;
          for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.put(Math.floor(x + i + lean * (j / 5)), y - 1 - j, m, 2.4 - Math.abs(i - (w - 1) / 2) * 0.8, t + (j === h - 1 ? 0.14 : 0) - (i === w - 1 ? 0.12 : 0));
          if (r() < 0.6) for (const j of [3, h - 4]) for (let i = 0; i < w; i++) c.put(Math.floor(x + i), y - 1 - j, BRASS, 2.8, -0.06);
          x += w + (r() < 0.1 ? 2 : 0) + lean * 3;
        }
        for (let x = x0; x <= x1; x++) for (let j = 0; j < 4; j++) c.put(x, y + j, OAK, j < 2 ? 6 : 4, j === 0 ? 0.24 : j === 3 ? -0.2 : 0);
      }
      for (let y = top + 82; y < top + 97; y++) for (let x = x0; x <= x1; x++) { const q = (x - x0) % 14; const e = Math.min(q, 13 - q, y - top - 83, top + 95 - y); c.put(x, y, OAK, e < 1 ? 1 : 4, e < 1 ? -0.16 : 0.02); if ((q === 6 || q === 7) && y === top + 89) c.put(x, y, BRASS, 6, 0.1); }
      for (let x = x0; x <= x1; x++) {
        const u = Math.abs(x - (x0 + x1) / 2) / 35;
        const arch = top + 2 + (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 14;
        for (let y = top; y < arch + 4; y++) c.put(x, y, OAK, y > arch ? 6 : 5, y > arch + 2 ? -0.16 : y > arch ? 0.14 : (x + y) % 9 === 0 ? -0.08 : 0);
      }
      egg(c, BRASS, (x0 + x1) / 2, top + 4, 3, 3, 6, 1.4, 0.06);
      for (let j = 0; j < 3; j++) for (let x = b * 80; x < b * 80 + 80; x++) c.put(x, top + 97 + j, OAK, 8, j === 0 ? 0.26 : -0.06 - j * 0.06);
    }
    // The pier between two bays, a lamp on each storey.
    for (let y = 0; y < H; y++) for (let i = 0; i < 10; i++) { const flute = i === 2 || i === 5 || i === 7; const v = y % 100; c.put(b * 80 + i, y, OAK, v > 94 || v < 5 ? 10 : 7 - Math.abs(i - 4.5) * 0.4 - (flute ? 1 : 0), v === 0 ? 0.24 : v > 94 ? 0.06 : flute ? -0.12 : 0.03); }
    for (let f = 0; f < 3; f++) { const y = f * 100 + 36; for (let j = 0; j < 9; j++) for (let i = -3; i <= 3; i++) { const e = Math.abs(i) === 3 || j === 0 || j === 8; c.put(b * 80 + 5 + i, y + j, e ? BRASS : LAMP, 11 - Math.abs(i) * 0.5, e ? 0 : 0.2 - Math.abs(j - 5) * 0.04); } limb(c, BRASS, b * 80 + 5, y - 6, 0.6, b * 80 + 5, y, 0.6, 11); }
    if (b % 3 === 1) for (let y = 4; y < 98; y++) { const x = b * 80 + 40 + y * 0.12; for (const q of [0, 9]) c.put(Math.round(x + q), y, BRASS, 11, q ? -0.06 : 0.04); if (y % 7 === 0) for (let q = 1; q < 9; q++) c.put(Math.round(x + q), y, OAK, 10, 0.24); }
  }
  // The lamps' light on what is near them; the rest keeps to itself.
  return c.lit({ base: 0.33, gain: 0.36, cast: 0.24, grain: 0.05, seed: 7, add: (x, y) => { let k = 0; const dx = ((x - 5 + 40) % 80) - 40; const dy = ((y - 40 + 50) % 100) - 50; k = Math.max(0, 1 - Math.hypot(dx, dy) / 42); return -0.1 + Math.floor(k * 6) / 6 * 0.24; } });
}
