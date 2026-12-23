/**
 * What stands behind the delves (T-171). They were one arcade nine times over with other things in its bays; now each is
 * built the way its own people built, and each has one thing in it worth stopping for: a tun with a face, a king who
 * never got up, a furnace that looks back. Every plate joins itself on all four sides, for a delve is as large as it is.
 */
import { hex, rng, type Pixmap } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Courses, type LitOptions, type Ramp } from './carve.ts';
import { angel, boneWall, chain, flameAt, knight, longBone, moss, mourner, roots, skull, streaks } from './ornament.ts';
import { BONE, CLOTH, EMBERGLASS, GOLD, IRON, MOONGLASS, STONE, WOOD } from './ramps.ts';
import { bell, blossom, cage, casks, moonDisc, shroud, veiled, wash, wheel } from './walls.ts';

export const DELVE_PLATE = { w: 512, h: 320 } as const;
const { w: W, h: H } = DELVE_PLATE;
type Sd = (x: number, y: number) => number;
/** A light in a painting: where, how far, whose colour (src/game/world/firelight.ts), how strongly. */
export type Shine = readonly [x: number, y: number, r: number, tone: string, k: number];

const LINEN = ramp('14110f 272019 40362b 5e5140 7e6d57 9f8c70 c2b08f dccdae');
const VIOLET = ramp('120d20 21173a 372760 553f8c 7a62b6 a48fd8 cfc2f0 f1ebff');
const FLESH = ramp('16070b 2b0c13 48141d 6d1f29 97333a c05552 e08a7c f6c6b2');
const JAR = ramp('150c0a 2c1810 4b2a18 734423 a36a30 cf9a48 f0cb78 fff0b8');
const AMBER = ramp('1c1014 35201d 5a3827 855635 ae7c4a cfa56b e8cf9c');
const BRASS = ramp('130d0a 2a1b12 4a301b 6e4a26 987036 c39a50 e6c983 fff0c4');
const PALE = ramp('10111a 1e202e 323648 4c5167 6c7289 9197aa b9bdc9 e0e1e4');
const PETAL = ramp('1d0a16 3c1428 66203e 953457 c5537a e685a0 f6bcc4 fff0ec');

/** Signed distance to an opening with a low round head. */
export const segment = (cx: number, spring: number, half: number, rise: number, base: number): Sd => (x, y) => {
  const side = y > spring ? Math.abs(x - cx) - half : (Math.hypot((x - cx) / half, (y - spring) / rise) - 1) * Math.min(half, rise);
  return Math.max(side, y - base);
};
/** Light laid into the stone round the places that shine, and dusk everywhere else. */
export const pools = (list: readonly Shine[], dusk = 0.1, k = 0.26) => (x: number, y: number): number => {
  let f = 0;
  for (const [a, b, r, , s] of list) {
    const dx = Math.min(Math.abs(x - a), W - Math.abs(x - a));
    const dy = Math.min(Math.abs(y - b), H - Math.abs(y - b));
    f = Math.max(f, (1 - Math.hypot(dx, dy) / (r * 1.5)) * s);
  }
  return Math.max(0, f) * k - dusk;
};
const lit = (c: Carving, seed: number, shines: readonly Shine[], o: LitOptions & { dusk?: number; k?: number } = {}): Pixmap =>
  c.lit({ base: 0.46, gain: 0.46, cast: 0.26, grain: 0.1, seed, add: pools(shines, o.dusk, o.k), ...o });
/** The wall set back inside an opening: lower, darker, darkest under its head. */
export function recess(c: Carving, s: Ramp, sd: Sd, box: readonly [number, number, number, number], deep: number, o: Courses & { dim?: number } = {}): void {
  const { dim = 0.12 } = o;
  ashlar(c, s, Math.floor(box[0]), Math.floor(box[1]), Math.ceil(box[2] - box[0]) + 1, Math.ceil(box[3] - box[1]) + 1, { z: -deep, t: -dim, worn: 0.4, ...o, when: (x, y) => sd(x, y) < 0 });
  inside(sd, box, (x, y, d) => c.nudge(x, y, Math.max(0, deep * (1 + d / 3)), d > -7 ? -0.05 : -Math.max(0, 1 - (y - box[1]) / 40) * 0.12));
}
/** Timber: a baulk with its grain, its checks and its pegs. */
export function baulk(c: Carving, x0: number, y0: number, x1: number, y1: number, half: number, z: number, t = 0, r: Ramp = WOOD): void {
  const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L;
  for (let y = Math.floor(Math.min(y0, y1) - half - 1); y <= Math.max(y0, y1) + half + 1; y++) for (let x = Math.floor(Math.min(x0, x1) - half - 1); x <= Math.max(x0, x1) + half + 1; x++) {
    const a = (x - x0) * ux + (y - y0) * uy, b = -(x - x0) * uy + (y - y0) * ux;
    if (a < 0 || a > L || Math.abs(b) > half) continue;
    const grain = Math.sin(b * 2.1 + c.rough(a * 0.24 + x0 * 3, b * 3 + y0, 9) * 9);
    const check = Math.abs(b - c.rough(a * 0.3 + 40, x0 + y0, 14) * half * 1.6) < 0.5 && c.rough(a + x0, 7 + y0, 18) > 0.02;
    c.over(x, y, r, z + (half - Math.abs(b) < 1 ? 0 : 1.2) + grain * 0.28 - (check ? 1.2 : 0), t + grain * 0.025 - (check ? 0.14 : 0));
  }
}
export function lantern(c: Carving, x: number, y0: number, y: number, z: number): void {
  chain(c, x, y0, y - 8, z, 0.04);
  turned(c, IRON, x, y - 8, [[1, 1.4, 1], [2, 3.4, 1.6], [1, 4.6, 2]], z + 1, { t: 0.06 });
  for (let j = 0; j < 8; j++) for (let i = -4; i <= 4; i++) { const bar = Math.abs(i) === 4 || i === 0; c.put(x + i, y - 4 + j, bar ? IRON : EMBERGLASS, z + (bar ? 4 : 2.4), bar ? 0 : 0.5 - Math.hypot(i, j - 4) * 0.045); }
  turned(c, IRON, x, y + 4, [[1, 4.6, 2], [1, 3, 1.4]], z + 1, { t: 0.04 });
}
/** Cloth that hangs from a rod: long folds that gather and let go. */
export function drape(c: Carving, r: Ramp, x0: number, x1: number, y0: number, y1: number, z: number, o: { t?: number; seed?: number; folds?: number; tie?: number; hem?: number } = {}): void {
  const { t = 0, seed = x0, folds = (x1 - x0) / 9, tie, hem = 0 } = o;
  for (let y = y0; y <= y1 + hem; y++) {
    const v = (y - y0) / (y1 - y0);
    // Drawn in where it is tied, swinging out again below.
    const pinch = tie === undefined ? 0 : Math.exp(-(((v - tie) / 0.13) ** 2)) * 0.62 + (v > tie ? 0.16 : 0);
    const mid = (x0 + x1) / 2, half = ((x1 - x0) / 2) * (1 - pinch);
    for (let x = Math.ceil(mid - half); x <= mid + half; x++) {
      const u = (x - mid) / half;
      if (y > y1 + (c.rough(u * 60 + seed * 7, 3, 5) + 0.2) * hem) continue;
      const w = Math.sin(u * folds * Math.PI + Math.sin(v * 4 + seed) * 0.5 + c.rough(u * 40 + seed, y, 60, 1) * 2.4);
      c.over(x, y, r, z + w * (1.1 + v * 1.4) + (1 - u * u) * 1.5, t + w * 0.05 - v * 0.03);
    }
  }
}

// ── The Drowned Cellar: brick vaults on oak, and the great tun ────────────────────────────────────────────────────
const CELLAR: readonly Shine[] = [[86, 92, 74, 'fire', 0.9], [426, 92, 74, 'fire', 0.9], [256, 252, 66, 'fire', 0.8], [30, 262, 50, 'fire', 0.55]];
function cellar(): Pixmap {
  const s = wash(STONE.cinder, hex('#9a6a48'), 0.42);
  const c = new Carving(W, H, 211, true);
  const r = rng(2110);
  ashlar(c, s, 0, 0, W, H, { high: [6, 8], long: [10, 17], seed: 211, wrap: true, worn: 0.5, uneven: 0.6, joint: 1.1 });
  const vault = (cx: number, base: number, half: number, rise: number, tall: number) => {
    const sd = segment(cx, base - tall, half, rise, base), box = [cx - half, base - tall - rise, cx + half, base] as const;
    recess(c, s, sd, box, 9, { high: [6, 8], long: [10, 17], seed: cx, uneven: 0.5, joint: 1 });
    mould(c, s, sd, box, [{ from: 0, to: 7, z: 1.4, as: 'flat', t: 0.03 }, { from: 7, to: 9, z: 2.6, as: 'roll', t: 0.04 }], { stones: Math.round(half * 0.72), cx, cy: base - tall, base });
    return sd;
  };
  // Upstairs: the tun between the two stores.
  vault(256, 150, 82, 58, 72);
  const X = 256, Y = 88, R = 58;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
    const d = Math.hypot(i, j);
    if (d > R + 0.3) continue;
    const plank = Math.floor((i + 200) / 9), gap = (i + 200) % 9 === 0;
    const hoop = d > R - 4;
    c.put(X + i, Y + j, hoop ? IRON : WOOD, -4 + (hoop ? 8 + Math.sin(((d - R + 4) / 4) * 3.1) * 1.6 : 5 - (d / R) ** 2 * 2 - (gap ? 1.2 : 0) + c.rough(X + i * 3, Y + j * 0.4, 9) * 0.8), hoop ? 0.08 : ((plank * 7) % 5) * 0.022 - (gap ? 0.12 : 0) + 0.03);
  }
  for (let a = 0; a < 6.28; a += 0.262) egg(c, IRON, X + Math.cos(a) * (R - 2), Y + Math.sin(a) * (R - 2), 1.5, 1.5, 6, 1, 0.16);
  for (const y of [-34, 30]) for (let i = -48; i <= 48; i++) if (Math.hypot(i, y) < R - 5) for (let j = 0; j < 5; j++) c.put(X + i, Y + y + j, WOOD, 4.6 - (j === 4 ? 1.4 : 0) + c.rough(X + i, j * 9, 8), 0.12 - j * 0.03);
  // Its face: a vine-crowned drunkard the coopers carved, and the tap in his mouth.
  egg(c, WOOD, X, Y - 4, 19, 23, 4, 0.5, 0.1);
  for (const d of [-1, 1]) { egg(c, WOOD, X + d * 8, Y - 9, 4.4, 3, 11, 0.6, -0.3); egg(c, GOLD, X + d * 8, Y - 8.6, 1.4, 1.2, 13, 1, 0.24); limb(c, WOOD, X + d * 4, Y - 14, 1.8, X + d * 13, Y - 15.5, 1.4, 12, { t: 0.18 }); egg(c, WOOD, X + d * 9.5, Y + 2, 5.4, 4.6, 11, 0.9, 0.16); for (let k = 0; k < 4; k++) limb(c, WOOD, X + d * (4 + k * 3), Y + 12 - k, 2.2, X + d * (5 + k * 3.4), Y + 25 - k * 3, 1, 10, { t: 0.04 + (k % 2) * 0.07 }); }
  egg(c, WOOD, X, Y - 1, 3.4, 6, 13, 1, 0.2);
  egg(c, WOOD, X, Y + 9.5, 6.6, 3.6, 13, 0.3, -0.36);
  limb(c, BRASS, X, Y + 9, 2.2, X, Y + 21, 1.8, 15, { t: 0.1 }); limb(c, BRASS, X - 5, Y + 12, 1.2, X + 5, Y + 12, 1.2, 18, { t: 0.2 });
  for (let k = 0; k < 15; k++) { const a = Math.PI * (1.08 + (k / 14) * 0.84); egg(c, k % 3 ? JAR : CLOTH, X + Math.cos(a) * 20, Y - 6 + Math.sin(a) * 20, 3.2, 3, 10, 1, k % 3 ? 0 : 0.06); }
  for (const d of [-1, 1]) { baulk(c, X + d * 30, 150, X + d * 46, 120, 5, 6, 0.02); baulk(c, X + d * 62, 150, X + d * 22, 146, 4, 7, 0.06); }
  casks(c, X + 66, 150, 1, 13, 4); casks(c, X - 67, 150, 1, 11, 4);
  for (const [cx, k] of [[86, 0], [426, 1]] as const) {
    vault(cx, 150, 62, 42, 74);
    for (const y of [150 - 28, 150 - 54]) {
      for (let x = cx - 52; x < cx + 46; x += 9 + Math.floor(r() * 4)) {
        if (Math.abs(x + 3 - cx) < 8 && y < 110) continue;
        const h = 10 + Math.floor(r() * 9), bright = r() < 0.45, squat = r() < 0.3 ? 1 : 0;
        for (let j = 0; j < h; j++) for (let i = 0; i < 8; i++) { const half = (j < 3 ? 2 : 3.7) + squat * 0.4; if (Math.abs(i - 3.5) > half) continue; c.put(x + i, y - h + j, j < 2 ? LINEN : k ? JAR : BRASS, -6 + Math.sqrt(16 - (i - 3.5) ** 2) * 1.2, j < 2 ? 0.06 : (bright ? 0.14 : -0.16) + (j / h) * 0.12 + (i === 2 ? 0.14 : 0)); }
      }
      baulk(c, cx - 58, y + 2, cx + 58, y + 2, 2.4, -1, 0.05);
    }
    for (const d of [-1, 1]) baulk(c, cx + d * 40, 150, cx + d * 40, 92, 2.2, -2, 0);
    if (k) casks(c, cx, 150, 1, 12, -2); else for (let i = 0; i < 4; i++) egg(c, LINEN, cx - 26 + i * 15, 143 - (i % 2) * 2, 10, 8, -3, 0.8, -0.1);
    lantern(c, cx, 38, 92, -1);
  }
  // Oak between the vaults: posts with their braces, a beam along the top of everything.
  for (const q of [0, 160]) { baulk(c, 0, q + 8, W, q + 8, 6, 5, 0.03); for (let x = 12; x < W; x += 34) egg(c, IRON, x, q + 8, 2, 2, 9, 1, 0.1); }
  for (const x of [8, 164, 348, 504]) { baulk(c, x, 14, x, 152, 7, 5, 0.02); for (const d of [-1, 1]) baulk(c, x + d * 5, 44, x + d * 26, 16, 3.4, 6, 0); turned(c, s, x, 146, [[3, 11, 4], [4, 12, 5]], 0, { flat: true, t: 0.04 }); }
  // Downstairs: the bins, the stair, what hangs to dry.
  const sd = vault(256, 310, 66, 46, 84);
  for (let k = 0; k < 9; k++) for (let y = 310 - 11 * (k + 1); y < 310; y++) for (let x = 218 + k * 10; x < 330; x++) if (sd(x, y) < -1) c.put(x, y, s, -8 + k * 0.9 + (y < 310 - 11 * (k + 1) + 2 ? 1.4 : 0) + c.rough(x, y, 6) * 0.6, y < 310 - 11 * (k + 1) + 2 ? 0.18 : -0.05);
  lantern(c, 224, 214, 252, -2);
  for (const cx of [114, 398]) {
    vault(cx, 310, 62, 44, 80);
    // Bottles lying in their racks, corks out.
    const rack = segment(cx, 230, 60, 42, 309);
    inside(rack, [cx - 60, 186, cx + 60, 309], (x, y) => { for (const d of [-1, 1]) { const q = ((((x - cx) * d + (308 - y)) % 30) + 30) % 30; if (q < 3) c.put(x, y, WOOD, -4 + (d > 0 ? 1.2 : 0) + (q === 1 ? 0.8 : 0), (q === 0 ? 0.12 : q === 2 ? -0.14 : 0.02)); } });
    for (let y = 196; y < 308; y += 10) for (let x = cx - 56 + ((y / 10) % 2) * 5; x < cx + 58; x += 10) if (rack(x, y) < -4 && r() < 0.62) { egg(c, r() < 0.5 ? wash(JAR, hex('#4a6a4c'), 0.7) : JAR, x, y, 3.6, 3.6, -5, 0.8, -0.12); egg(c, LINEN, x, y, 1.5, 1.5, 0, 1, 0.1); }

  }
  for (let i = 0; i < 6; i++) { const x = 14 + ((i * 88 + 8) % W), L = 16 + ((i * 7) % 4) * 7; if (x > 176 && x < 330) continue; for (let j = 0; j < L; j++) c.over(x, 172 + j, LINEN, 9, -0.1); for (let j = 0; j < 24; j++) for (let q = -6; q <= 6; q++) if (Math.abs(q) < 1.6 + Math.sin((j / 24) * 3) * 4.4) c.over(x + q, 172 + L + j, i % 2 ? CLOTH : JAR, 9 + Math.sqrt(36 - q * q) * 0.6 + (((q + j) % 5 + 5) % 5 === 0 || ((q - j) % 5 + 5) % 5 === 0 ? 1.2 : 0), -0.06); }
  turned(c, s, W / 2, 310, [[3, W / 2, 6], [5, W / 2, 4], [2, W / 2, 2]], 0, { flat: true, t: 0.03 });
  for (let k = 0; k < 7; k++) roots(c, WOOD, [34, 178, 336, 486, 196, 330, 8][k], [-6, -4, -6, -4, 158, 158, 160][k], 46 + r() * 50, 9, 300 + k, 3);
  streaks(c, 0, W, 20, 300, 34, 4, 0.1);
  return lit(c, 212, CELLAR, { dusk: 0.07, warm: pools(CELLAR, 0, 0.7), warmth: hex('#c9742c') });
}


// ── The Barrow of Nine: standing stones, a ship, and the king on his seat ───────────────────────────────────────────
const BARROW: readonly Shine[] = [[256, 78, 84, 'drowned', 0.75], [104, 260, 60, 'drowned', 0.6], [400, 262, 60, 'drowned', 0.6], [30, 70, 44, 'drowned', 0.4], [482, 70, 44, 'drowned', 0.4]];
/** A stone stood on end by many hands: no two edges straight, weathered, cut with the old lines. */
export function menhir(c: Carving, s: Ramp, cx: number, base: number, h: number, half: number, z: number, seed: number, t = 0): void {
  for (let y = base - h; y <= base; y++) {
    const v = (y - base + h) / h;
    const wide = half * (0.78 + 0.22 * v) * (v < 0.07 ? Math.sqrt(v / 0.07) * 0.5 + 0.5 : 1);
    const l = cx - wide + c.rough(seed * 31, y, 22) * half * 0.55, e = cx + wide + c.rough(seed * 57, y, 22) * half * 0.55;
    for (let x = Math.ceil(l); x <= e; x++) { const u = ((x - l) / (e - l)) * 2 - 1; c.over(x, y, s, z + Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3.4)) * 5 + c.rough(x + seed * 9, y, 9) * 2.6, t + c.rough(x + seed * 40, y, 26) * 0.16); }
  }
}
/** The old line, wound in on itself. */
export function spiral(c: Carving, cx: number, cy: number, R: number, turn = 1, k = 0.12): void {
  for (let a = 0; a < (R / 3.4) * 6.28; a += 0.5 / Math.max(2, a * 0.54)) { const q = a * 0.54; if (q > R) break; const x = cx + Math.cos(a * turn) * q, y = cy + Math.sin(a * turn) * q; c.nudge(x, y, -1.5, -k); c.nudge(x + 1, y + 1, 0.1, k * 0.22); }
}
function barrow(): Pixmap {
  const s = wash(STONE.oath, hex('#6f8f7c'), 0.44);
  const c = new Carving(W, H, 223, true);
  const r = rng(2230);
  ashlar(c, s, 0, 0, W, H, { high: [4, 7], long: [16, 40], seed: 223, wrap: true, worn: 0.5, uneven: 1.3, joint: 1.8, t: -0.06 });
  const lintel = (x0: number, x1: number, y: number, h: number, seed: number) => { for (let x = x0; x <= x1; x++) { const top = y + c.rough(x, seed * 13, 30) * 7 + (Math.min(x - x0, x1 - x) < 4 ? 2 : 0), low = y + h + c.rough(x + 200, seed * 13, 34) * 6; for (let j = Math.round(top); j <= low; j++) { const u = ((j - top) / (low - top)) * 2 - 1; c.over(x, j, s, 5 + Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)) * 5 + c.rough(x, j + seed * 40, 10) * 2.4, 0.03 + c.rough(x, j + 300, 24) * 0.14); } } };
  const hollow = (cx: number, base: number, half: number, h: number, dim: number) => { for (let y = base - h; y < base; y++) for (let x = Math.round(cx - half); x <= cx + half; x++) { const e = Math.min(x - cx + half, cx + half - x); c.nudge(x, y, -8 * Math.min(1, e / 4), -dim * Math.min(1, e / 6)); } };
  // The great chamber: the king, whom nobody told.
  hollow(256, 150, 66, 118, 0.16);
  menhir(c, s, 184, 152, 126, 15, 3, 3); menhir(c, s, 328, 152, 124, 16, 3, 5);
  lintel(160, 352, 12, 24, 4);
  for (const [x, y, R, d] of [[184, 66, 11, 1], [184, 100, 8, -1], [328, 64, 11, -1], [328, 98, 8, 1], [222, 24, 6, 1], [256, 24, 8, -1], [290, 24, 6, 1]]) spiral(c, x, y, R, d);
  const K = 256;
  for (let y = 58; y < 150; y++) { const half = 25 + (y > 128 ? 5 : 0) - (y < 64 ? (64 - y) * 1.6 : 0); for (let x = K - half; x <= K + half; x++) c.over(x, y, s, -2 + c.rough(x, y, 8) * 1.6 + (Math.abs(x - K) > half - 4 ? 2 : 0), 0.02); }
  for (const d of [-1, 1]) { limb(c, s, K + d * 25, 112, 4, K + d * 28, 148, 5, 4, { t: 0.02 }); egg(c, s, K + d * 25, 109, 5, 4, 6, 1, 0.06); }
  // His cloak, his ribs, his hands on the sword across his knees.
  for (let y = 88; y < 150; y++) { const v = (y - 88) / 62, half = 13 + v * 12; for (let x = Math.ceil(K - half); x <= K + half; x++) { const u = (x - K) / half; c.over(x, y, wash(CLOTH, hex('#2c5a50'), 0.7), 3 + Math.sqrt(Math.max(0, 1 - u * u)) * 6 + Math.sin(u * 9 + v * 2) * (0.6 + v), -0.06); } }
  for (let k = 0; k < 6; k++) for (const d of [-1, 1]) limb(c, BONE, K, 95 + k * 4, 1.1, K + d * (9 - Math.abs(k - 2) * 0.8), 97 + k * 4, 0.9, 10, { t: -0.04 - k * 0.02 });
  for (let y = 90; y < 120; y += 3) egg(c, BONE, K, y, 1.8, 1.4, 11, 1, 0);
  for (const d of [-1, 1]) { limb(c, BONE, K + d * 11, 92, 2.2, K + d * 18, 107, 1.6, 9, { t: 0.02 }); limb(c, BONE, K + d * 18, 107, 1.7, K + d * 13, 121, 1.4, 11, { t: 0.04 }); limb(c, BONE, K + d * 8, 122, 2.6, K + d * 11, 146, 1.7, 11, { t: 0.02 }); limb(c, BONE, K + d * 11, 147, 1.8, K + d * 16, 149, 1.2, 12, { t: 0.06 }); egg(c, GOLD, K + d * 12, 91, 3.8, 3, 12, 1, 0); }
  for (let x = K - 40; x <= K + 38; x++) for (let j = -1; j <= 1; j++) c.put(x, 122 + j + Math.round((x - K) * -0.05), x < K - 26 ? BRASS : IRON, 17 - Math.abs(j), j < 0 ? 0.36 : j === 0 ? 0.16 : -0.08);
  for (let j = -6; j <= 6; j++) c.put(K - 26, 123 + j, BRASS, 18, 0.16);
  egg(c, BONE, K, 80, 7.4, 7.8, 10, 0.9, 0.06); egg(c, BONE, K, 87, 4.6, 3.6, 10, 0.8, 0.02);
  for (const d of [-1, 1]) { egg(c, BONE, K + d * 3, 80.5, 2.1, 2.3, 17, 0.2, -0.6); c.put(K + d * 3, 81, wash(MOONGLASS, hex('#7affc8'), 0.8), 18, 0.5); }
  c.put(K, 84, BONE, 17, -0.5); for (let x = -3; x <= 3; x++) c.put(K + x, 88, BONE, 16, x % 2 ? -0.4 : 0.12);
  for (let x = -8; x <= 8; x++) { const u = Math.abs(x) / 8; for (let j = 0; j < 3; j++) c.put(K + x, 73 + j + Math.round((1 - u * u) * 1.4), GOLD, 18 - u * 3, 0.2 - j * 0.1); if (x % 4 === 0) for (let j = 1; j <= 5; j++) c.put(K + x, 74 - j, GOLD, 18, 0.12 + j * 0.05); }
  // Candles of green tallow at his feet, burning yet.
  const wisp = wash(MOONGLASS, hex('#6ff0b8'), 0.75);
  for (const [x, h] of [[-52, 9], [-46, 14], [-40, 7], [42, 12], [48, 8], [54, 15], [-34, 4]]) { limb(c, BONE, K + x, 149, 1.8, K + x, 149 - h, 1.6, 8, { t: 0.06 }); for (let j = 1; j <= 5; j++) c.put(K + x + (j === 4 ? 1 : 0), 148 - h - j, wisp, 12, 0.5 - j * 0.06); }
  // Shelves of the nine's households on either side, behind shorter stones.
  for (const cx of [100, 412]) {
    hollow(cx, 150, 54, 108, 0.12);
    menhir(c, s, cx - 62, 152, 112, 11, 3, cx + 1); menhir(c, s, cx + 62, 152, 108, 11, 3, cx + 7);
    lintel(cx - 80, cx + 78, 24, 19, cx % 9);
    for (let n = 0; n < 3; n++) { const y = 148 - n * 32; for (let x = cx - 52; x <= cx + 52; x++) for (let j = 0; j < 5; j++) c.over(x, y + j, s, 2.4 - j * 0.7 + c.rough(x, y + j, 9) * 1.6, 0.08 - j * 0.03); if (n === 1 && cx > 256) { for (let k = 0; k < 9; k++) skull(c, cx - 46 + k * 10 + (r() < 0.5 ? 1 : 0), y - 8, 0, r, 0.02); } else { shroud(c, cx - 48, y, 44, 0, 0, n === 2); if (n) shroud(c, cx + 4, y, 42, 0, -0.06); else { egg(c, JAR, cx + 16, y - 8, 7, 8, -2, 1, -0.12); egg(c, JAR, cx + 34, y - 6, 6, 6, -2, 1, -0.02); longBone(c, cx + 22, y - 3, 14, 2); } } }
    for (const [d, y] of [[-1, 70], [1, 64], [-1, 112], [1, 110]] as const) spiral(c, cx + d * 62, y, 7, d);
  }
  // Below: the ship they put him ashore from, shields along her side.
  const hull = (x: number) => 234 + ((x - 256) / 214) ** 4 * -54 + ((x - 256) / 214) ** 2 * -8;
  hollow(256, 310, 232, 142, 0.1);
  for (let x = 40; x <= 472; x++) { const top = hull(x), u = (x - 256) / 216, deep = 58 * Math.sqrt(Math.max(0, 1 - u * u)); for (let j = 0; j < deep; j++) { const row = Math.floor(j / 8), f = j % 8, y = Math.round(top) + j; if (c.rough(x, y, 20) > 0.26 && j > 16) { c.put(x, y, WOOD, -5, -0.4); continue; } c.put(x, y, WOOD, 2 + Math.sin((j / deep) * 2.2) * 5 - f * 0.28 + c.rough(x * 0.3, y * 2, 7) * 0.9, 0.06 - (f === 7 ? 0.16 : 0) + ((row * 5) % 3) * 0.02 + ((x + row * 23) % 26 === 0 ? 0.16 : 0)); } for (let j = -4; j < 1; j++) c.put(x, top + j, WOOD, 9 + (j + 4) * 0.2, 0.2 - (j + 4) * 0.05); }
  for (const d of [-1, 1]) { let px = 256 + d * 212, py = hull(256 + d * 212); for (let k = 0; k < 40; k++) { const a = -1.2 - k * 0.085, nx = px + Math.cos(a) * d * -1.7 * (k < 14 ? -1 : 1), ny = py + Math.sin(a) * (k < 26 ? 1.7 : 0.9); limb(c, WOOD, px, py, 5 - k * 0.09, nx, ny, 5 - k * 0.09, 4, { t: 0.06 }); px = nx; py = ny; } egg(c, GOLD, px + d * 1, py, 1.6, 1.6, 12, 1, 0.2); }
  for (let k = -4; k <= 4; k++) { const x = 256 + k * 40, y = hull(x) + 8, R = 12; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j); if (d > R) continue; const a = Math.atan2(j, i); const q = Math.floor(((a + Math.PI) / 6.284) * 8) % 2; c.put(x + i, y + j, d > R - 1.6 ? IRON : d < 3 ? BRASS : q ? (k % 2 ? wash(CLOTH, hex('#2c6a58'), 0.6) : CLOTH) : WOOD, 13 - (d / R) ** 2 * 3 + (d < 3 ? 3 - d : 0), d > R - 1.6 ? 0.1 : d < 3 ? 0.14 : -0.04); } }
  baulk(c, 256, 234, 256, 172, 4, 1, 0.02); baulk(c, 196, 184, 316, 180, 2.6, 4, 0.04); for (const d of [-1, 1]) for (let k = 0; k < 62; k++) c.over(256 + d * k * 2.4, 176 + k, LINEN, 1, -0.1);
  for (let x = 200; x < 312; x++) { const L = 22 + c.rough(x, 5, 12) * 34 + Math.sin(x * 0.12) * 4; for (let j = 0; j < L; j++) c.over(x, 185 + j, LINEN, 1 + Math.sin(x * 0.34) * 1.3, -0.16 - j * 0.002); }
  for (const [x, h, w] of [[20, 128, 15], [492, 122, 14]]) { menhir(c, s, x, 312, h, w, 6, x); spiral(c, x, 236, 9, x > 99 ? -1 : 1); }
  for (const [x, y] of [[104, 300], [400, 302], [120, 304], [386, 304]]) { limb(c, BONE, x, y + 6, 1.8, x, y - 4, 1.6, 10, { t: 0.06 }); for (let j = 1; j <= 5; j++) c.put(x + (j === 4 ? 1 : 0), y - 5 - j, wisp, 14, 0.5 - j * 0.06); }
  for (let x = 0; x < W; x++) for (let j = 0; j < 10; j++) c.put(x, 310 + j, s, 5 - j * 0.5 + c.rough(x, j * 3, 12) * 3, 0.06 - j * 0.02);
  moss(c, 0, W, 90, 160, 0.26); moss(c, 0, W, 240, 318, 0.3); moss(c, 0, W, 0, 40, 0.2);
  for (let k = 0; k < 8; k++) roots(c, WOOD, 20 + k * 66, -6 + (k % 2) * 160, 40 + r() * 60, 11, 340 + k, 2.2);
  return lit(c, 224, BARROW, { dusk: 0.05, k: 0.24 });
}

// ── The Ember Foundry: iron, and the furnace that looks back ──────────────────────────────────────────────────────
const FOUNDRY: readonly Shine[] = [[256, 226, 128, 'ember', 1], [226, 128, 44, 'ember', 0.8], [286, 128, 44, 'ember', 0.8], [70, 236, 72, 'ember', 0.85], [438, 300, 70, 'ember', 0.7], [100, 304, 70, 'ember', 0.7]];
function foundry(): Pixmap {
  const s = wash(STONE.cinder, hex('#b4603a'), 0.32);
  const c = new Carving(W, H, 227, true);
  ashlar(c, s, 0, 0, W, H, { high: [9, 13], long: [18, 34], seed: 227, wrap: true, worn: 0.5, uneven: 1.1 });
  const girder = (x: number, y0: number, y1: number, half: number, z: number) => {
    for (let y = y0; y < y1; y++) for (let i = -half; i <= half; i++) { const e = half - Math.abs(i), rail = e < 4; const m = (((y - y0) % 28) + 28) % 28, dg = Math.min(Math.abs(m - ((i + half) / (half * 2)) * 28), Math.abs(28 - m - ((i + half) / (half * 2)) * 28)); if (!rail && dg > 2.4 && m > 2) continue; c.over(x + i, y, IRON, z + (rail ? 3 - (e === 3 ? 0.8 : 0) : 1.2), rail ? 0.03 : -0.05); }
    for (let y = y0 + 1; y < y1; y += 14) for (const d of [-1, 1]) egg(c, IRON, x + d * (half - 1.6), y, 1.5, 1.5, z + 4, 1, 0.14);
  };
  const pipe = (pts: ReadonlyArray<readonly [number, number]>, R: number, z: number, r: Ramp = IRON) => pts.slice(1).forEach(([x, y], i) => { const [a, b] = pts[i]; limb(c, r, a, b, R, x, y, R, z, { t: 0.02 }); const L = Math.hypot(x - a, y - b); for (let q = 8; q < L; q += 26) { const X = a + ((x - a) * q) / L, Y = b + ((y - b) * q) / L; for (let j = -R - 1.6; j <= R + 1.6; j++) for (let w = 0; w < 3; w++) c.over(x === a ? X + j : X + w, x === a ? Y + w : Y + j, r, z + Math.sqrt(Math.max(0, (R + 2) ** 2 - j * j)) + 0.4, 0.08); } });
  // The furnace: a beast's head in riveted plate, its throat the hearth.
  const cx = 256;
  const head: Sd = (x, y) => Math.max(y < 150 ? Math.hypot((x - cx) / 92, (y - 150) / 96) * 92 - 92 : Math.abs(x - cx) - 92 + (y - 150) * -0.06, y - 302);
  inside(head, [150, 40, 362, 302], (x, y, d) => {
    const seam = Math.abs((x - cx) % 46) < 1 || (y - 56) % 41 === 0;
    c.put(x, y, IRON, 3 + Math.min(7, Math.sqrt(-d) * 1.6) - (seam ? 1.4 : 0) + c.rough(x, y, 9) * 1.1, -0.06 + c.rough(x + 300, y, 40) * 0.24 - (seam ? 0.12 : 0));
  });
  for (let y = 56; y < 300; y += 10) for (let k = -2; k <= 2; k++) { const x = cx + k * 46 + 4; if (head(x, y) < -4) egg(c, IRON, x, y, 1.6, 1.6, 9, 1, 0.12); }
  // Brow, horns that are its flues, eyes that are its vents.
  for (const d of [-1, 1]) {
    pipe([[cx + d * 64, 74], [cx + d * 84, 40], [cx + d * 84, -4]], 9, 8); pipe([[cx + d * 84, 316], [cx + d * 84, 330]], 9, 8);
    limb(c, IRON, cx + d * 10, 122, 8, cx + d * 66, 92, 5, 10, { t: 0.1 });
    const eye: Sd = (x, y) => Math.hypot((x - cx - d * 32) / 17, (y - 128 + (x - cx - d * 32) * d * 0.34) / 8) - 1;
    inside(eye, [cx + d * 32 - 18, 112, cx + d * 32 + 18, 144], (x, y, q) => c.put(x, y, (x - cx + 100) % 5 === 0 ? IRON : EMBERGLASS, 2, (x - cx + 100) % 5 === 0 ? -0.2 : 0.5 + q * -0.1));
    for (let a = 0; a < 6.3; a += 0.05) egg(c, IRON, cx + d * 32 + Math.cos(a) * 19, 128 - Math.cos(a) * 19 * d * 0.34 + Math.sin(a) * 10, 1.8, 1.8, 12, 1, 0.08);
    pipe([[cx + d * 92, 240], [cx + d * 128, 240], [cx + d * 128, -4]], 6, 5); pipe([[cx + d * 128, 240], [cx + d * 128, 330]], 6, 5);
  }
  for (const d of [-1, 1]) limb(c, IRON, cx + d * 6, 134, 4, cx + d * 12, 158, 6, 11, { t: 0.05 });
  const maw = segment(cx, 226, 60, 50, 300);
  // The fire in it: tongues that climb and part, red where they thin out, black iron behind them.
  inside(maw, [cx - 62, 172, cx + 62, 300], (x, y) => {
    const up = (296 - y) / 118, u = (x - cx) / 62, sway = c.rough(x * 0.6, y * 0.5, 22, 2) * 9;
    const tongue = Math.abs(Math.sin((x + sway + 400) * 0.115)) * 0.34 + Math.abs(Math.sin((x - sway + 90) * 0.047)) * 0.3, reach = 0.36 + tongue - u * u * 0.2;
    const heat = (reach - up) / reach, lick = c.rough(x * 2.2, y * 0.6, 15, 2) * 0.3;
    c.put(x, y, EMBERGLASS, -10 + Math.max(0, heat) * 3, heat > 0 ? -0.2 + Math.sqrt(heat) * 0.76 + lick * 1.3 : -0.34 + Math.max(-0.1, heat * 0.5) + (1 - up) * 0.12);
  });
  // A bed of coals heaped across the throat, each one black above and burning in its cracks.
  for (let row = 0; row < 4; row++) for (let x = cx - 62 + row * 3; x < cx + 62 - row * 3; x += 7) {
    const k = c.rough(x, row * 9, 5, 2), X = x + k * 5, y = 299 - row * 5 - (1 - ((x - cx) / 62) ** 2) * row * 2.4 + k * 3;
    egg(c, k > 0.16 ? EMBERGLASS : s, X, y, 4.4 + k * 2, 3.6, 2 - row, 1, k > 0.16 ? 0.24 : -0.26);
    for (let i = -2; i <= 2; i++) if (((i + row + x) & 1) === 0) c.over(X + i, y + 2.6 - Math.abs(i) * 0.5, EMBERGLASS, 6 - row, 0.4);
  }
  mould(c, IRON, maw, [cx - 60, 176, cx + 60, 300], [{ from: 0, to: 4, z: 8, as: 'roll', t: 0.12 }, { from: 4, to: 11, z: 9, as: 'flat', t: 0.02 }, { from: 11, to: 14, z: 11, as: 'roll', t: 0.08 }], { stones: 15, cx, cy: 226, base: 300 });
  for (let k = -4; k <= 4; k++) { const x = cx + k * 13, y0 = 226 - 50 * Math.sqrt(1 - (k / 4.7) ** 2), L = 26 - Math.abs(k) * 2 + (k % 2) * 5; for (let j = 0; j < L; j++) { const w = 5 * (1 - j / L); for (let i = -w; i <= w; i++) c.over(x + i, y0 + j, IRON, 7 + (w - Math.abs(i)) * 0.6, 0.02 - j * 0.006); } }
  // To the left the pour, to the right the great wheels, girders between.
  for (const x of [0, 156, 356]) if (x === 0) girder(0, 0, H, 13, 6);
  girder(118, 0, 40, 9, 2);
  for (const y of [2, 158]) for (const [a, b] of [[14, 118], [394, 498]]) { for (let x = a; x < b; x++) for (let j = 0; j < 12; j++) c.over(x, y + j, IRON, (j < 3 || j > 8 ? 7 : 4) + c.rough(x, y, 8) * 0.5, j < 3 ? 0.08 : j > 8 ? 0.01 : -0.08); for (let x = a + 6; x < b; x += 12) egg(c, IRON, x, y + 1.4, 1.5, 1.5, 9, 1, 0.12); }
  const T = 62;
  for (const d of [-18, 18]) chain(c, T + d, 170, 204, 6, 0.06);
  for (let j = 0; j < 34; j++) { const half = 24 - (j / 34) ** 2 * 10; for (let x = Math.ceil(T - half); x <= T + half; x++) { const u = (x - T) / half; c.put(x, 202 + j, IRON, 4 + Math.sqrt(Math.max(0, 1 - u * u)) * 11, (j < 4 ? 0.12 : 0) + (j > 5 && j < 8 ? -0.12 : 0)); } }
  for (let x = T - 20; x <= T + 22; x++) for (let j = 0; j < 3; j++) c.put(x, 199 + j, EMBERGLASS, 9, 0.5 - j * 0.06);
  for (let y = 203; y < 304; y++) { const wob = Math.round(Math.sin(y / 11) * 0.8), w = 2 + (y > 290 ? (y - 290) * 0.3 : 0); for (let i = -w; i <= w; i++) c.put(T + 25 + i + wob, y, EMBERGLASS, 9 - Math.abs(i), 0.54 - Math.abs(i) * 0.13); }
  wheel(c, 436, 226, 40, 0, 26); wheel(c, 482, 184, 18, 2, 12); wheel(c, 400, 280, 15, 3, 10); baulk(c, 436, 268, 436, 304, 5, -2, 0, IRON);
  for (const [x, y, R] of [[64, 84, 30], [440, 84, 30]]) {
    // Bellows and hammers in the upper bays.
    if (x < 256) { for (let k = 0; k < 7; k++) for (let i = -34; i <= 34; i++) { const h = 3.4; for (let j = 0; j < h; j++) c.put(x + i * (1 - Math.abs(k - 3) * 0.05), y - 28 + k * 8 + j, wash(WOOD, hex('#6a2a1c'), 0.5), 3 + Math.sin((j / h) * 3) * 3, -0.04 + (k % 2) * 0.05); } baulk(c, x - 40, y - 32, x + 40, y - 32, 3, 7, 0.08); baulk(c, x - 40, y + 30, x + 40, y + 30, 3, 7, 0.02); pipe([[x + 30, y], [x + 64, y]], 5, 6, BRASS); }
    else { for (const k of [-24, 0, 24]) { baulk(c, x + k, 14, x + k, y - 6 + k * 0.4, 3, 2, 0); for (let j = 0; j < 22; j++) for (let i = -9; i <= 9; i++) c.put(x + k + i, y - 8 + k * 0.4 + j, IRON, 7 - (Math.abs(i) > 7 ? 1.4 : 0), j < 3 ? 0.14 : j > 18 ? 0.1 : 0); } turned(c, IRON, x, y + 34, [[5, 42, 4], [5, 38, 2]], 0, { flat: true, t: 0.06 }); }
    void R;
  }
  // The channel the metal runs in, along the foot of the wall.
  for (let x = 0; x < W; x++) for (let y = 300; y < H; y++) { const run = y > 303 && y < 311; c.put(x, y, run ? EMBERGLASS : y < 303 || y > 312 ? IRON : s, run ? -3 : y < 303 ? 7 : 5, run ? 0.44 + c.rough(x, y * 3, 14) * 0.5 - Math.abs(y - 307) * 0.05 : y < 303 ? 0.12 : -0.04); }
  streaks(c, 0, W, 10, 300, 40, 6, 0.12);
  return lit(c, 228, FOUNDRY, { dusk: 0.07, k: 0.24, warm: pools(FOUNDRY, 0, 0.95), warmth: hex('#e0662a') });
}

// ── The Undercrown: a whole street, and the cathedral at the end of it ────────────────────────────────────────────
const UNDERCROWN: readonly Shine[] = [[256, 112, 100, 'soul', 1], [66, 214, 44, 'fire', 0.7], [446, 206, 44, 'fire', 0.7], [130, 92, 36, 'fire', 0.5], [256, 262, 50, 'soul', 0.6]];
function undercrown(): Pixmap {
  const s = wash(STONE.oath, hex('#8474b8'), 0.38);
  const far = wash(STONE.oath, hex('#5a4c94'), 0.6, 0.3);
  const c = new Carving(W, H, 229, true);
  const r = rng(2290);
  // The dark over the roofs is the cellar floor of the town above: vault on vault, very far up.
  ashlar(c, far, 0, 0, W, H, { high: [10, 14], long: [18, 34], seed: 229, wrap: true, t: -0.1, z: -14, worn: 0.4 });
  for (let k = 0; k < 9; k++) { const x = k * 58, w = 20 + ((k * 13) % 3) * 7, h = 84 + ((k * 29) % 5) * 22; for (let y = 312 - h - w; y < 312; y++) for (let i = -w; i <= w; i++) { if (y < 312 - h && Math.abs(i) > (y - 312 + h + w)) continue; c.put(x + i, y, far, -11, -0.02 + (y < 312 - h && Math.abs(i) > y - 312 + h + w - 2 ? 0.1 : 0)); } for (let q = 0; q < 6; q++) if ((k * 7 + q * 5) % 3 === 0) for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) c.put(x - 9 + (q % 2) * 13 + i, 312 - h + 10 + q * 13 + j, AMBER, -10, -0.02); }
  /** A town house: stone below, timber above, each floor leaning out a little further than the one under it. */
  const house = (cx: number, base: number, w: number, floors: number, seed: number, z: number, roofR: Ramp) => {
    let y = base, half = w / 2;
    const rr = rng(seed);
    for (let f = 0; f < floors; f++) {
      const h = f ? 34 : 40;
      for (let j = 0; j < h; j++) for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const i = x - cx + half; if (f === 0) { const row = Math.floor(j / 7), jt = j % 7 === 0 || (Math.floor(i) + (row % 2) * 7) % 14 === 0; c.put(x, y - j, s, z - (jt ? 1 : 0) + c.rough(x, y - j, 6), 0.02 - (jt ? 0.1 : 0) + ((row * 5 + Math.floor((i + (row % 2) * 7) / 14) * 3) % 5) * 0.015); } else { const bay = (half * 2) / 3, u = i % bay, beam = u < 3 || i > half * 2 - 3 || j < 3 || j > h - 4 || (f % 2 ? Math.abs(u / bay - (j / h)) < 0.09 && Math.floor(i / bay) !== 1 : false); c.put(x, y - j, beam ? WOOD : LINEN, z + (beam ? 1.8 : 0) + c.rough(x, y - j, 5) * 0.8, beam ? 0.04 : -0.3 + c.rough(x, y - j, 18) * 0.2); } }
      const n = f ? 1 : 2;
      for (let q = 0; q < n; q++) { const wx = cx + (n === 1 ? 0 : (q ? 0.5 : -0.5) * half), on = rr() < 0.5; if (f === 0 && q === seed % 2) { const sd = lancet(wx, y - 22, 7, y, 1.3); inside(sd, [wx - 7, y - 40, wx + 7, y], (x, yy) => c.put(x, yy, WOOD, z - 2 - ((x - Math.round(wx) + 20) % 4 === 0 ? 1 : 0), -0.02)); mould(c, s, sd, [wx - 7, y - 32, wx + 7, y], [{ from: 0, to: 3, z: z + 1.4, as: 'roll', t: 0.05 }], { base: y }); continue; } for (let j = 0; j < 15; j++) for (let i = -6; i <= 6; i++) { const bar = i === 0 || j === 7 || Math.abs(i) === 6 || j === 0 || j === 14; c.put(wx + i, y - 10 - j, bar ? WOOD : on ? AMBER : far, z + (bar ? 2 : -1), bar ? 0.06 : on ? 0.36 - Math.abs(i) * 0.02 : -0.2); } for (let i = -8; i <= 8; i++) { c.over(wx + i, y - 9, WOOD, z + 4, 0.12); c.over(wx + i, y - 8, WOOD, z + 3, -0.02); } }
      y -= h; half += 3;
      for (let x = Math.ceil(cx - half); x <= cx + half; x++) for (let j = 0; j < 4; j++) c.put(x, y + j, WOOD, z + 4 - j * 0.6, 0.12 - j * 0.06);
    }
    // The roof: slates on a steep gable, a chimney that has not smoked for a long time.
    const rise = half * 1.25;
    for (let yy = y - rise; yy < y; yy++) { const reach = ((yy - y + rise) / rise) * (half + 4); for (let x = Math.ceil(cx - reach); x <= cx + reach; x++) { const row = Math.floor((yy + 400) / 5), i = (Math.floor(x) + 600 + (row % 2) * 3) % 6, e = reach - Math.abs(x - cx); c.over(x, yy, roofR, z + 3 + ((yy + 400) % 5) * 0.4 - (i === 0 ? 1 : 0) + (e < 2.4 ? 1.6 : 0), ((row * 7 + Math.floor((x + 600 + (row % 2) * 3) / 6) * 5) % 7) * 0.02 - 0.05 + (e < 1.4 ? 0.12 : 0)); } }
    for (let j = 0; j < 22; j++) for (let i = 0; i < 9; i++) c.over(cx + half * 0.4 + i, y - rise * 0.9 + j, s, z + 1 + (j < 3 ? 2 : 0) - (j % 6 === 5 ? 1 : 0), j < 3 ? 0.08 : 0);
  };
  const slate = wash(STONE.oath, hex('#5d4a8c'), 0.6), rust = wash(STONE.cinder, hex('#7a3f58'), 0.5);
  house(20, 312, 66, 2, 5, -4, slate); house(494, 312, 60, 3, 9, -5, rust);
  // The front of the cathedral. Its great window is a crown.
  const cx = 256;
  for (let y = 26; y < 312; y++) { const half = y < 74 ? (y - 26) * 1.62 : 78; for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const row = Math.floor(y / 11), jt = y % 11 === 0 || (x + (row % 2) * 11 + 600) % 22 === 0; const e = half - Math.abs(x - cx); c.put(x, y, s, 1 - (jt ? 1.1 : 0) + c.rough(x, y, 7) * 1.1 + (y < 74 && e < 4 ? 2.4 : 0), (jt ? -0.1 : 0) + ((row * 7 + Math.floor((x + (row % 2) * 11 + 600) / 22) * 3) % 5) * 0.016 + (y < 74 && e < 1.6 ? 0.1 : 0)); } }
  for (const d of [-1, 1]) for (let k = 0; k < 7; k++) egg(c, s, cx + d * (78 - k * 11), 72 - k * 7, 2.4, 2.4, 6, 1, 0.08);
  turned(c, s, cx, 8, [[2, 2, 2], [4, 4, 3], [3, 2, 2], [10, 1.4, 2]], 2, { t: 0.08 });
  const RX = 45, ry = 116;
  for (let y = -RX - 8; y <= RX + 8; y++) for (let x = -RX - 8; x <= RX + 8; x++) {
    const d = Math.hypot(x, y); if (d > RX + 8) continue;
    if (d > RX) { c.put(cx + x, ry + y, s, 5 + Math.sin(((d - RX) / 8) * Math.PI * 2) * 1.8, 0.04 + (Math.abs(((Math.atan2(y, x) / 6.283) * 28 + 28) % 1 - 0.5) > 0.44 ? -0.1 : 0)); continue; }
    const a = Math.atan2(y, x), petal = Math.abs((((a / 6.2832) * 12 + 12.5) % 1) - 0.5) * d * 0.52, ring = Math.min(Math.abs(d - 13), Math.abs(d - 29));
    // The crown in the glass: five points over a band.
    const crown = Math.abs(x) < 21 && y > -4 && y < 11 ? 1 : Math.abs(x) < 21 && y <= -4 && y > -19 + Math.abs(((x + 84) % 10.5) - 5.2) * 2.9 ? 1 : 0;
    if (!crown && (petal < 1.1 && d > 13 || ring < 1.1)) { c.put(cx + x, ry + y, s, 3, 0.05); continue; }
    const pane = Math.floor(d / 7) * 31 + Math.floor((a / 6.2832) * 24 + 24) * 17;
    c.put(cx + x, ry + y, crown ? AMBER : VIOLET, -2, crown ? 0.42 - (y + 19) * 0.007 - (y === 1 || y === 10 ? 0.2 : 0) - (y > 1 && y < 10 && Math.abs(((x + 84) % 14) - 7) < 2 && Math.abs(y - 5.5) < 2 ? 0.34 : 0) : 0.26 - (d / RX) * 0.2 + ((pane % 7) - 3) * 0.045);
  }
  // Its doors, orders deep, and the kings who stand over them.
  const door = lancet(cx, 250, 30, 312, 1.2);
  inside(door, [cx - 30, 206, cx + 30, 312], (x, y, d) => { const i = Math.abs(x - cx); c.put(x, y, WOOD, -6 - (i % 7 === 0 ? 1.4 : 0) + c.rough(x * 3, y * 0.5, 6) * 0.9, 0.04 - (i < 1 ? 0.26 : 0) - Math.max(0, 5 + d) * 0.02); });
  for (const y of [252, 276, 298]) for (const d of [-1, 1]) limb(c, IRON, cx + d * 28, y, 1.6, cx + d * 7, y, 1, -3, { t: 0.12 });
  mould(c, s, door, [cx - 30, 206, cx + 30, 312], [{ from: 0, to: 4, z: 0, as: 'cove' }, { from: 4, to: 7, z: 3, as: 'roll', t: 0.05 }, { from: 7, to: 11, z: 2, as: 'cove', t: -0.06 }, { from: 11, to: 14, z: 5, as: 'roll', t: 0.05 }, { from: 14, to: 18, z: 5, as: 'flat', t: 0 }], { stones: 19, cx, cy: 250, base: 312 });
  turned(c, s, cx, 178, [[2, 76, 4], [3, 74, 2.6], [2, 72, 1.4]], 1, { flat: true, t: 0.06 });
  for (let k = -3; k <= 3; k++) { if (Math.abs(k) < 2) continue; const x = cx + k * 21 + (k < 0 ? -2 : 2); const sd = lancet(x, 200, 8, 240, 1.3); inside(sd, [x - 8, 184, x + 8, 240], (a, b) => c.put(a, b, s, -4, -0.18)); mould(c, s, sd, [x - 8, 184, x + 8, 240], [{ from: 0, to: 2.4, z: 3, as: 'roll', t: 0.05 }], { base: 240 }); if (k % 2) knight(c, s, x, 238, 40, -3, { t: 0.06, headless: k === 3 }); else mourner(c, s, x, 238, 38, -3, { t: 0.05 }); turned(c, s, x, 240, [[2, 11, 4], [3, 8, 2.4]], 1, { flat: true, t: 0.06 }); }
  for (const d of [-1, 1]) { for (let y = 46; y < 312; y++) { const half = 10 + (y > 170 ? 2 : 0) + (y > 262 ? 2 : 0); for (let x = Math.ceil(cx + d * 88 - half); x <= cx + d * 88 + half; x++) { const j = (y + 3) % 13 === 0; c.put(x, y, s, 6 - (j ? 1 : 0) + c.rough(x, y, 8) + (Math.abs(x - cx - d * 88) > half - 2 ? -1 : 0), (j ? -0.1 : 0.02)); } } for (let y = 6; y < 46; y++) { const half = ((y - 6) / 40) * 12; for (let x = Math.ceil(cx + d * 88 - half); x <= cx + d * 88 + half; x++) c.put(x, y, s, 6 + (half - Math.abs(x - cx - d * 88)) * 0.5, 0.02 + (y % 5 === 0 ? 0.1 : 0)); } for (const y of [168, 260]) turned(c, s, cx + d * 88, y, [[2, 15, 4], [2, 13, 3]], 5, { flat: true, t: 0.08 }); turned(c, s, cx + d * 88, 45, [[3, 14, 4], [2, 12, 2.6]], 5, { flat: true, t: 0.08 }); }
  // The bridge that goes from house to house over the lane; what is left of the lamps.
  house(124, 312, 50, 2, 12, 0, rust); house(396, 312, 52, 2, 3, 0, slate); house(70, 312, 54, 3, 8, 3, slate); house(448, 312, 48, 2, 14, 3, rust);
  for (let x = 0; x < W; x++) for (let y = 306; y < H; y++) { const row = Math.floor((y - 306) / 5), jt = (y - 306) % 5 === 4 || (x + row * 6) % 13 === 0; c.put(x, y, s, 8 - (y - 306) * 0.4 - (jt ? 1.2 : 0) + (y < 308 ? 1.6 : 0), 0.08 - (y - 306) * 0.02 - (jt ? 0.1 : 0) + ((row * 5 + Math.floor((x + row * 6) / 13) * 3) % 5) * 0.02); }
  for (const x of [168, 344]) { limb(c, IRON, x, 306, 2, x, 252, 1.6, 9, { t: 0.06 }); lantern(c, x, 246, 254, 9); }
  void r;
  return lit(c, 230, UNDERCROWN, { dusk: 0.04, k: 0.22 });
}

// ── The Oubliette: the inside of a shaft, a stair that was cut away, and the light at the top ───────────────────────
const OUBLIETTE: readonly Shine[] = [[256, 40, 96, 'moon', 0.9], [256, 170, 70, 'moon', 0.5], [100, 262, 46, 'fire', 0.6], [420, 128, 40, 'fire', 0.5]];
function oubliette(): Pixmap {
  const s = wash(STONE.pit, hex('#a4794f'), 0.26);
  const c = new Carving(W, H, 233, true);
  const r = rng(2330);
  // Rings of great blocks: the courses bow, for this is the inside of a well.
  const sag = (x: number) => 15 * Math.sin((x / W) * Math.PI * 2 + Math.PI / 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = (y + sag(x) + H) % H, row = Math.floor(v / 20), j = v % 20, wide = 32, off = (row * 13) % wide, i = (x + off) % wide, n = Math.floor((x + off) / wide) % 16;
    const own = ((n * 73 + row * 151 + ((n * row) % 13) * 17) % 17) / 17 - 0.5, jt = i < 1.4 || j < 1.4, e = Math.min(i, wide - i, j, 20 - j);
    c.put(x, y, s, own * 2.4 + Math.min(1.6, e * 0.5) + c.rough(x, y, 8) * 1.6 - (jt ? 2 : 0), own * 0.1 - (jt ? 0.12 : 0));
  }
  // The hatch, far up, with weather coming through it.
  const cx = 256;
  for (let y = -34; y <= 34; y++) for (let x = -78; x <= 78; x++) { const d = Math.hypot(x / 78, y / 34); if (d > 1) continue; const Y = 40 + y; if (d > 0.84) { c.put(cx + x, Y, s, 6 + Math.sin(((d - 0.84) / 0.16) * 3.1) * 3, 0.06 + (Math.abs((((Math.atan2(y, x) / 6.283) * 26 + 26) % 1) - 0.5) > 0.45 ? -0.14 : 0)); continue; } const bar = Math.abs(((x + 200) % 20) - 10) < 1.6 || Math.abs(y) < 1.8; c.put(cx + x, Y, bar ? IRON : MOONGLASS, bar ? 3 : -8, bar ? 0.06 : 0.24 - d * 0.3 + c.rough(x * 0.7, y * 2, 16, 2) * 0.5); }
  // Its stair, winding down the wall; twice there is a gap where there was a stair.
  const stair = (x0: number, y0: number, n: number, d: number) => { for (let k = 0; k < n; k++) { if ((k * 7 + x0) % 23 === 5) continue; const x = x0 + d * k * 11, y = y0 + k * 7; for (let j = 0; j < 9; j++) for (let i = 0; i < 13; i++) c.put(x + i, y + j + Math.round(((i - 6) / 13) * 0), s, 11 - j * 0.5 - (i > 11 ? 1.4 : 0) + c.rough(x + i, y + j, 5), j < 2 ? 0.24 : 0.02 - j * 0.018); for (let j = 9; j < 26; j++) for (let i = 1; i < 12; i++) { const w = 1 - (j - 9) / 17; if (Math.abs(i - 6) < 6 * w) c.over(x + i, y + j, s, 9 * w, -0.1); else c.nudge(x + i + 2, y + j, -0.6, -0.12); } } };
  stair(470, 96, 18, -1); stair(270, 214, 13, 1);
  /** A door nobody on the inside could open. */
  const cell = (x: number, base: number, half: number, tall: number, who: number) => {
    const sd = segment(x, base - tall, half, half * 0.7, base), box = [x - half, base - tall - half, x + half, base] as const;
    inside(sd, box, (a, b, d) => c.put(a, b, s, -12 * Math.min(1, -d / 3), -0.36 + (b - base + tall) * 0.001));
    if (who === 0) { skull(c, x - 14, base - 16, -4, r, 0.02); for (let j = 0; j < 5; j++) longBone(c, x - 18, base - 8 + (j % 3) * 2, 15, -4, 0.08); limb(c, BONE, x - 2, base - 6, 1.2, x + 12, base - 3, 1.2, -4, { t: -0.04 }); limb(c, BONE, x - 9, base - 8, 1.4, x - 2, base - 22, 1, -4, { t: 0 }); }
    if (who === 1) { for (const d of [-1, 1]) egg(c, EMBERGLASS, x + d * 3.4, base - 40, 1.6, 1.2, -2, 1, 0.34); veiled(c, wash(LINEN, hex('#20242e'), 0.6), x, base, 50, 30, -11, -0.22); for (const d of [-1, 1]) egg(c, EMBERGLASS, x + d * 3.4, base - 41, 1.6, 1.2, -1, 1, 0.4); }
    mould(c, s, sd, box, [{ from: 0, to: 6, z: 3, as: 'flat', t: 0.06 }, { from: 6, to: 9, z: 5, as: 'roll', t: 0.05 }], { stones: 13, cx: x, cy: base - tall, base });
    for (let a = x - half + 4; a < x + half; a += 8) for (let b = Math.floor(base - tall - half); b < base; b++) if (sd(a, b) < 0) { if (who === 2 && a > x - 4 && a < x + 10 && b > base - 34) continue; c.put(a - 1, b, IRON, 4, 0.26); c.put(a, b, IRON, 5, 0.08); c.put(a + 1, b, IRON, 4, -0.16); }
    for (const b of [base - tall + 4, base - 14]) for (let a = Math.ceil(x - half); a <= x + half; a++) { c.put(a, b, IRON, 6, 0.2); c.put(a, b + 1, IRON, 6, 0.04); c.put(a, b + 2, IRON, 5, -0.18); }
    for (let j = 0; j < 11; j++) for (let i = 0; i < 9; i++) c.put(x + half * 0.4 + i, base - 34 + j, IRON, 8, j < 1 || i < 1 ? 0.2 : i === 4 && j > 3 && j < 8 ? -0.5 : 0);
    turned(c, s, x, base, [[3, half + 12, 6], [3, half + 9, 4]], 1, { flat: true, t: 0.08 });
  };
  cell(70, 148, 28, 58, 0); cell(442, 312, 28, 60, 1); cell(200, 312, 26, 56, 2);
  // Cages on long chains, one of them with its floor gone.
  for (const [x, y] of [[180, 118], [340, 152], [140, 232]] as const) { cage(c, x, y, 9, r); chain(c, x, y - 118, y - 30, 9, 0.04); }
  // Days, counted; and a prayer that gives up half way.
  for (let q = 0; q < 26; q++) { const X = 380 + (q % 7) * 17, Y = 168 + Math.floor(q / 7) * 15; for (let n = 0; n < 4; n++) for (let j = 0; j < 9; j++) c.nudge(X + n * 3, Y + j, -1.4, 0.14); if (q < 23) for (let j = 0; j < 13; j++) c.nudge(X - 2 + j, Y + 9 - j * 0.7, -1.4, 0.16); }
  for (const [x, y] of [[62, 222], [118, 214]]) { egg(c, IRON, x, y, 4, 4, 5, 1, 0.1); chain(c, x, y + 3, y + 28, 6, 0.06); for (let a = 0; a < 6.3; a += 0.16) limb(c, IRON, x + Math.cos(a) * 5, y + 33 + Math.sin(a) * 5, 1, x + Math.cos(a) * 5, y + 33 + Math.sin(a) * 5, 1, 7, { t: 0.1 }); }
  for (const [x, y] of [[100, 262], [420, 128]]) { limb(c, IRON, x, y + 14, 2, x, y + 2, 1.6, 8, { t: 0.08 }); turned(c, IRON, x, y, [[2, 6, 3], [2, 4, 2]], 8, { t: 0.1 }); flameAt(c, EMBERGLASS, x, y - 1, 6, 10, 0.34); }
  boneWall(c, 40, 296, 96, 18, 6, 12, undefined, 0.12);
  for (let x = 0; x < W; x++) for (let j = 0; j < 7; j++) c.over(x, 313 + j, s, 7 - j + c.rough(x, j * 4, 10) * 2, 0.08 - j * 0.03);
  streaks(c, 0, W, 60, 300, 60, 8, 0.14);
  return lit(c, 234, OUBLIETTE, { dusk: 0.07, k: 0.26 });
}

// ── The Rootvault: the tree came down through the roof and kept the building ────────────────────────────────────────
const ROOTVAULT: readonly Shine[] = [[256, 196, 112, 'blood', 1], [70, 118, 60, 'blood', 0.45], [442, 118, 60, 'blood', 0.45], [150, 268, 40, 'blood', 0.35], [368, 268, 40, 'blood', 0.35]];
function rootvault(): Pixmap {
  const s = wash(STONE.cinder, hex('#a14668'), 0.4);
  const bark = wash(WOOD, hex('#6a4a4e'), 0.35);
  const c = new Carving(W, H, 239, true);
  const r = rng(2390);
  ashlar(c, s, 0, 0, W, H, { high: [9, 13], long: [16, 30], seed: 239, wrap: true, worn: 0.6, uneven: 1.4, t: -0.05 });
  for (const x of [70, 442]) for (const q of [0, 160]) {
    // Ogee windows, the last of the chapel that was here.
    const sd: Sd = (a, b) => { const v = (q + 146 - b) / 118; const half = v < 0.62 ? 34 : 34 * Math.sqrt(Math.max(0, 1 - ((v - 0.62) / 0.4) ** 1.5)) * (1 - Math.max(0, v - 0.62) * 0.4); return Math.max(Math.abs(a - x) - half, b - q - 146); };
    inside(sd, [x - 36, q + 24, x + 36, q + 146], (a, b) => { const lead = ((a - x + b + 400) % 12 === 0) || ((a - x - b + 800) % 12 === 0); c.put(a, b, lead ? IRON : PETAL, -8, lead ? -0.1 : (q ? -0.3 : -0.06) + (((Math.floor((a - x + b + 400) / 12) * 7 + Math.floor((a - x - b + 800) / 12) * 5) % 5) - 2) * 0.05); });
    mould(c, s, sd, [x - 36, q + 20, x + 36, q + 146], [{ from: 0, to: 3, z: 1, as: 'cove', t: -0.04 }, { from: 3, to: 7, z: 3, as: 'roll', t: 0.05 }, { from: 7, to: 11, z: 2, as: 'flat', t: 0.02 }], { stones: 15, cx: x, cy: q + 76, base: q + 146 });
    if (q) mourner(c, s, x, q + 146, 84, -4, { turn: x < 256 ? 1 : -1, t: 0.04 });
    turned(c, s, x, q + 146, [[3, 50, 5], [4, 47, 3], [3, 44, 1.6]], 0, { flat: true, t: 0.05 });
  }
  /** A root as thick as a man, with its ridges, tapering along a bent way. */
  const trunk = (pts: ReadonlyArray<readonly [number, number, number]>, z: number, twist = 0) => {
    const at = (u: number) => { const k = Math.min(pts.length - 2, Math.floor(u)), f = u - k, p = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))]; return [0, 1, 2].map((i) => { const [a, b, d, e] = [p(k - 1)[i], p(k)[i], p(k + 1)[i], p(k + 2)[i]]; return 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f ** 3); }) as [number, number, number]; };
    const n = pts.length - 1;
    for (let u = 0; u < n; u += 0.007) { const [x, y, w] = at(u), [x2, y2] = at(Math.min(n - 1e-6, u + 0.02)); const l = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / l, ny = (x2 - x) / l; for (let b = -w; b <= w; b += 0.5) { const q = b / w, ridge = Math.sin(q * 5.4 + u * 1.7 + twist) + 0.5 * Math.sin(q * 11 - u * 3); c.over(x + nx * b, y + ny * b, bark, z + Math.sqrt(Math.max(0, 1 - q * q)) * Math.min(9, w) * 0.8 + ridge * Math.min(1.5, w * 0.16), ridge * 0.045); } }
  };
  trunk([[196, 0, 20], [186, 50, 19], [160, 118, 15], [148, 200, 14], [156, 262, 19], [142, 306, 22]], 6);
  trunk([[318, 0, 22], [330, 56, 19], [356, 122, 16], [366, 206, 14], [356, 266, 18], [370, 306, 22]], 6, 2);
  trunk([[256, 0, 16], [252, 40, 14], [262, 88, 10], [256, 122, 8]], 8, 1);
  for (const d of [-1, 1]) {
    trunk([[256 + d * 74, 40, 11], [256 + d * 44, 66, 9], [256 + d * 26, 110, 7], [256 + d * 50, 156, 6], [256 + d * 44, 214, 6], [256 + d * 14, 250, 5]], 10, d);
    trunk([[256 + d * 110, 268, 12], [256 + d * 80, 278, 9], [256 + d * 44, 262, 7], [256 + d * 8, 274, 6]], 9, d * 2);
    trunk([[256 + d * 92, 120, 8], [256 + d * 124, 96, 6], [256 + d * 160, 104, 4], [256 + d * 198, 84, 2]], 9, d);
    trunk([[256 + d * 104, 226, 7], [256 + d * 136, 214, 5], [256 + d * 176, 232, 3], [256 + d * 204, 224, 1.4]], 9, d);
  }
  // The heart it feeds.
  const X = 256, Y = 182;
  for (let y = -58; y <= 58; y++) for (let x = -46; x <= 46; x++) { const half = 44 * Math.sqrt(Math.max(0, 1 - (y / 58) ** 2)) * (y < 0 ? 1 : 1 - (y / 58) * 0.18); if (Math.abs(x) > half) continue; const u = x / (half || 1), d = Math.hypot(x / 44, y / 58); const vein = Math.abs(Math.sin(x * 0.16 + c.rough(X + x, Y + y, 22) * 9)) < 0.13 || Math.abs(Math.sin(y * 0.11 + c.rough(X + x + 90, Y + y, 26) * 8)) < 0.1; c.over(X + x, Y + y, FLESH, 2 + Math.sqrt(Math.max(0, 1 - u * u)) * 9 + (vein ? 1.6 : 0), 0.24 - d * 0.36 + (vein ? 0.16 : 0)); }
  // It shines from inside: brightest off its middle, where the seed is.
  for (let y = -34; y <= 20; y++) for (let x = -28; x <= 18; x++) { const d = Math.hypot((x + 6) / 21, (y + 11) / 27); if (d < 1) { const k = (1 - d) ** 1.3; if (k > 0.42) c.put(X + x, Y + y, PETAL, c.at(X + x, Y + y), 0.02 + k * 0.5); else c.nudge(X + x, Y + y, 0, k * 0.5); } }
  for (const d of [-1, 1]) for (let k = 0; k < 3; k++) roots(c, bark, X + d * (12 + k * 13), Y + 40 - k * 7, 50 + k * 10, 14, 910 + k + (d > 0 ? 9 : 0), 3 - k * 0.5);
  for (let k = 0; k < 10; k++) roots(c, bark, 14 + k * 53, -8 + (k % 3) * 4, 60 + r() * 70, 5, 500 + k, 2.4 + r() * 1.6);
  // It flowers where it is well fed: along the limbs, in clusters.
  for (const [x, y, n] of [[186, 58, 5], [330, 62, 5], [98, 104, 7], [414, 104, 7], [72, 88, 4], [444, 86, 4], [152, 196, 4], [364, 200, 4], [92, 232, 5], [424, 230, 5], [212, 70, 3], [300, 70, 3], [214, 258, 4], [300, 260, 4]] as const) for (let k = 0; k < n; k++) blossom(c, x + (r() - 0.5) * 34, y + (r() - 0.5) * 20, 3 + r() * 4, 18 + k * 0.4);
  // Leaf mould and thin roots, where wall meets floor.
  for (let x = 0; x < W; x++) for (let j = 0; j < 16; j++) c.put(x, 304 + j, j < 3 ? bark : s, 22 - j * 0.7 + c.rough(x, j * 4, 11) * 3, (j < 3 ? 0.02 : -0.08) + c.rough(x + 70, j * 5, 8) * 0.24);
  for (let k = 0; k < 60; k++) { const x = r() * W, y = 306 + r() * 5; egg(c, PETAL, x, y, 1.8, 1, 12, 1, 0.1 + r() * 0.2); }
  return lit(c, 240, ROOTVAULT, { dusk: 0.06, k: 0.24 });
}

// ── The Moonwell: gates for a light that comes and goes ───────────────────────────────────────────────────────────
const MOONWELL: readonly Shine[] = [[256, 128, 118, 'moon', 1], [60, 90, 56, 'moon', 0.7], [452, 90, 56, 'moon', 0.7], [256, 288, 90, 'moon', 0.7]];
function moonwell(): Pixmap {
  const s = wash(STONE.moon, hex('#4c8ea8'), 0.42);
  const c = new Carving(W, H, 241, true);
  const r = rng(2410);
  // Glazed tiles laid like scales, some fallen.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const row = Math.floor(y / 8), i = (x + (row % 2) * 8) % 16, j = y % 8, edge = Math.hypot(i - 7.5, j) > 8.2 ? 1 : 0, n = Math.floor((x + (row % 2) * 8) / 16) % 32, own = ((n * 73 + row * 151 + ((n * row) % 13) * 17) % 17) / 17; const gone = own > 0.93; c.put(x, y, s, gone ? -3 : (j / 8) * 2 - edge * 1.4 + c.rough(x, y, 9), (own - 0.5) * 0.12 - edge * 0.1 - (gone ? 0.18 : 0.02) + (i === 5 && j > 2 && j < 6 && !gone ? 0.12 : 0)); }
  const cx = 256, cy = 128, R = 92;
  // The gate, a full round. Behind it, night that is not this night: stars, thin cloud, and the moon it was built for.
  for (let y = -R - 18; y <= R + 18; y++) for (let x = -R - 18; x <= R + 18; x++) {
    const d = Math.hypot(x, y); if (d > R + 18) continue;
    const a = Math.atan2(y, x), X = cx + x, Y = cy + y;
    if (d > R) {
      const u = (d - R) / 18;
      // Its phases, cut round the ring from new to full and back.
      const k = Math.round((a / 6.2832) * 16), b = (k / 16) * 6.2832, px = Math.cos(b) * (R + 9), py = Math.sin(b) * (R + 9), q = Math.hypot(x - px, y - py), phase = Math.abs(((k + 20) % 16) - 8) / 8;
      if (q < 6) { const shade = Math.hypot(x - px + 12 * phase - 0.01, y - py) < 6 && phase < 0.97; c.put(X, Y, MOONGLASS, 3 - q * 0.1, shade ? -0.34 : 0.3 - q * 0.02); continue; }
      c.put(X, Y, s, 4 + (u < 0.16 || u > 0.86 ? 2.6 : 0) + c.rough(X, Y, 7) * 0.8, 0.04 + (u < 0.16 || u > 0.86 ? 0.07 : -0.03));
      continue;
    }
    const cloud = Math.max(0, c.rough(X * 0.5, Y * 1.6, 30, 3) + 0.06);
    c.put(X, Y, MOONGLASS, -10, -0.42 + cloud * 0.7 + (d / R) * 0.04 + Math.max(0, 1 - Math.hypot(x + 4, y + 20) / 74) * 0.24);
  }
  for (let k = 0; k < 90; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * (R - 5), x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d); c.put(x, y, MOONGLASS, -10, 0.1 + r() * 0.4); if (k % 17 === 0) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.put(x + i, y + j, MOONGLASS, -10, 0.02); }
  moonDiscAt(c, cx - 4, cy - 22, 33);
  // Hills under that sky, and water below them carrying a road of light down out of the gate.
  for (let x = -R; x <= R; x++) { const top = 34 + c.rough(x + 300, 4, 34) * 26; for (let y = Math.round(top); y <= R; y++) if (Math.hypot(x, y) < R) { const water = y > 52; const road = water && Math.abs(x + 4) < 8 + (y - 52) * 0.5 + Math.sin(y * 1.7) * 5; c.put(cx + x, cy + y, MOONGLASS, -9, water ? (road ? 0.12 + ((y * 5 + Math.abs(x)) % 4) * 0.07 : -0.26 + (y % 3 === 0 ? 0.06 : 0)) : -0.44); } }
  for (let y = cy + 78; y < 306; y++) { const v = (y - cy - 78) / (306 - cy - 78), half = 30 + v * 34; for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const step = (y - cy) % 17 < 3; const run = c.rough(x * 2.4, y * 0.35, 9, 2); if (step) { c.put(x, y, s, 7, 0.16); continue; } c.put(x, y, MOONGLASS, 3 + run * 2, 0.02 + run * 0.9 - Math.abs((x - cx) / half) * 0.12); } }
  // Those who wait on either side of it.
  for (const d of [-1, 1]) {
    angel(c, s, cx + d * 128, 286, 134, 2, { t: 0.06 });
    turned(c, s, cx + d * 128, 286, [[4, 36, 6], [5, 32, 4], [13, 28, 3]], -1, { flat: true, t: 0.05 });
    // Slender shafts with stars for capitals.
    for (const x of [cx + d * 166, cx + d * 226]) { for (let y = 40; y < 304; y++) for (let i = -5; i <= 5; i++) c.over(x + i, y, s, 5 + Math.sqrt(30 - i * i) + ((y - 40) % 44 < 2 ? -1 : 0) + Math.sin(i * 2) * 0.5, 0.01); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; limb(c, s, x, 34, 3, x + Math.cos(a) * 13, 34 + Math.sin(a) * 13, 0.8, 11, { t: 0.08 }); } egg(c, MOONGLASS, x, 34, 3.4, 3.4, 15, 1, 0.3); turned(c, s, x, 296, [[2, 8, 2], [3, 10, 3], [5, 12, 4]], 5, { flat: true, t: 0.05 }); turned(c, s, x, 48, [[3, 9, 3], [2, 7, 2]], 5, { flat: true, t: 0.05 }); }
    const X = cx + d * 196;
    const sd = lancet(X, 74, 20, 208, 1.5);
    inside(sd, [X - 20, 34, X + 20, 208], (x, y) => { const lead = (x - X + y + 400) % 11 === 0 || (x - X - y + 990) % 11 === 0; c.put(x, y, lead ? IRON : MOONGLASS, -6, lead ? -0.06 : 0.12 - ((y - 40) / 168) * 0.26 + (((Math.floor((x - X + y + 400) / 11) * 7 + Math.floor((x - X - y + 990) / 11) * 5) % 5) - 2) * 0.05); });
    mould(c, s, sd, [X - 20, 38, X + 20, 208], [{ from: 0, to: 2, z: 1, as: 'cove', t: -0.04 }, { from: 2, to: 6, z: 3, as: 'roll', t: 0.05 }], { base: 208 });
    turned(c, s, X, 208, [[3, 32, 5], [3, 28, 3]], 0, { flat: true, t: 0.06 });
    // A shell to catch what runs down.
    for (let a = 0; a <= 3.1416; a += 0.02) for (let q = 0; q < 24; q++) c.over(X + Math.cos(a) * q, 246 + Math.sin(a) * q * 0.7, s, 6 + Math.sin(a * 17) * 1.2 + (q > 21 ? 2 : 0) - q * 0.06, 0.02 + (q > 21 ? 0.1 : 0)); for (let x = -23; x <= 23; x++) c.put(X + x, 245, MOONGLASS, 9, 0.34); for (let y = 214; y < 245; y++) for (let i = -1; i <= 1; i++) c.put(X + i, y, MOONGLASS, 3, 0.2 + ((y * 3 + i) % 5) * 0.05);
  }
  for (let x = 0; x < W; x++) for (let j = 0; j < 16; j++) { const w = j > 4; c.put(x, 304 + j, w ? MOONGLASS : s, w ? 1 : 8 - j * 0.3, w ? -0.06 + ((x + j * 7) % 23 < 9 && j % 3 === 0 ? 0.2 : 0) + c.rough(x, j * 5, 12) * 0.3 + Math.max(0, 1 - Math.abs(x - cx) / 70) * 0.2 : 0.1 - j * 0.03); }
  return lit(c, 242, MOONWELL, { dusk: 0.05, k: 0.22 });
}
/** The moon as it hangs in the gate, seas and all. */
function moonDiscAt(c: Carving, cx: number, cy: number, R: number): void {
  moonDisc(c, cx, cy, R, -8, 0);
  for (let y = -R - 3; y <= R + 3; y++) for (let x = -R - 3; x <= R + 3; x++) { const d = Math.hypot(x, y); if (d > R && d <= R + 3) c.put(cx + x, cy + y, MOONGLASS, -10, 0.02 - (d - R) * 0.05); }
  for (const [x, y, q] of [[-10, -8, 8], [9, -13, 6], [6, 9, 10], [-14, 12, 5], [18, 2, 4]]) for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) if (Math.hypot(i, j * 1.2) < q * (0.8 + c.rough(cx + x + i, cy + y + j, 5) * 0.7) && Math.hypot(x + i, y + j) < R - 1) c.nudge(cx + x + i, cy + y + j, 0, -0.13);
}

// ── The Hush: everything has a cloth over it ──────────────────────────────────────────────────────────────────────
const HUSH: readonly Shine[] = [[256, 120, 110, 'frost', 0.8], [64, 250, 52, 'frost', 0.5], [448, 250, 52, 'frost', 0.5]];
function hush(): Pixmap {
  const s = wash(STONE.oath, hex('#5c6482'), 0.3, 0.12);
  const c = new Carving(W, H, 251, true);
  // Tall narrow panels, no joints: it was all plastered smooth, so that nothing would echo.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = x % 32, e = Math.min(i, 32 - i); c.put(x, y, s, e < 2 ? 1.6 : e < 3 ? -1 : c.rough(x, y, 40) * 2, (e < 2 ? 0.05 : -0.08) + c.rough(x, y, 50, 2) * 0.14); }
  // Hangings from the roof to the floor, drawn aside from the one who sits in the middle.
  drape(c, PALE, 0, 66, 0, 300, 3, { t: -0.14, seed: 3, hem: 10 }); drape(c, PALE, 446, 512, 0, 300, 3, { t: -0.16, seed: 9, hem: 10 });
  drape(c, PALE, 116, 200, 0, 300, 6, { t: -0.02, seed: 5, tie: 0.62, hem: 12 }); drape(c, PALE, 312, 396, 0, 300, 6, { t: -0.04, seed: 8, tie: 0.62, hem: 12 });
  for (const x of [158, 354]) { turned(c, GOLD, x, 184, [[2, 17, 3], [3, 18, 4], [2, 17, 3]], 14, { t: -0.1 }); for (let k = 0; k < 14; k++) limb(c, GOLD, x + 8, 190 + k, 2.4 - k * 0.08, x + 8, 191 + k, 2.4 - k * 0.08, 15, { t: -0.12 }); }
  // A pelmet over it all, scalloped.
  for (let x = 0; x < W; x++) { const L = 18 + Math.abs(Math.sin((x / 32) * Math.PI)) * 12; for (let y = 0; y < L; y++) c.put(x, y, PALE, 16 + Math.sin(x * 0.39) * 0.8 + (y > L - 3 ? 1.4 : 0), -0.12 + (y > L - 3 ? 0.12 : 0) - (y < 4 ? 0.1 : 0)); if (x % 32 === 0) { egg(c, GOLD, x + 16, 33, 2.4, 3, 18, 1, -0.06); } }
  // Whoever it is: a throne's back, a head bowed under a sheet, two hands on the arms of the chair.
  const X = 256;
  for (let y = 40; y < 270; y++) { const half = y < 78 ? 44 * Math.sqrt(Math.max(0, (y - 40) / 38)) * 0.98 : 44; for (let x = Math.ceil(X - half); x <= X + half; x++) { const e = half - Math.abs(x - X); c.over(x, y, s, 2.2 + (e < 4 ? 3 : e < 6 ? -0.6 : 0) + c.rough(x, y, 20) + (e > 8 && (x - X + 200) % 12 === 0 ? -1 : 0), 0.1); } }
  for (const d of [-1, 1]) { limb(c, s, X + d * 46, 184, 6, X + d * 50, 268, 7, 7, { t: 0.06 }); egg(c, s, X + d * 46, 182, 8, 6, 10, 1, 0.1); turned(c, s, X + d * 44, 60, [[4, 2, 2], [6, 4, 4], [3, 6, 5]], 5, { t: 0.1 }); }
  // One sheet over all of it. It falls from the crown of the head, and every fold runs down from there.
  const veil = (y: number): number => {
    if (y < 96) return 12.5 * Math.sqrt(Math.max(0, 1 - ((y - 96) / 14) ** 2));
    // Down past the jaw it stands off the neck and slides out over the shoulders.
    if (y < 146) { const q = (y - 96) / 50; return 12.5 + (q * q * (3 - 2 * q)) * 21.9; }
    if (y < 192) return 34.4 + ((y - 146) / 46) * 7;
    return 41.4 + ((y - 192) / 104) ** 0.8 * 20;
  };
  for (let y = 82; y <= 298; y++) {
    const half = veil(y), v = Math.max(0, (y - 104) / 194);
    if (half < 0.8) continue;
    for (let x = Math.ceil(X - half); x <= X + half; x++) {
      const u = (x - X) / half, wave = u * 8.2 + Math.sin(v * 2.6 + u * 3) * 0.7 + c.rough(u * 50 + 60, y * 0.5, 40) * 3;
      const crease = 1 - Math.abs(Math.sin(wave)) ** 0.6, deep = Math.min(1, v * 2.4) * (0.7 + v);
      // His knees under it, and the hollow of his lap between them.
      const knee = y > 176 ? Math.exp(-(((Math.abs(x - X) - 19) / 10) ** 2)) * Math.sin(Math.min(1, (y - 176) / 30) * 1.57) ** 2 * Math.max(0, 1 - Math.max(0, y - 200) / 70) : 0, lap = Math.exp(-(((x - X) / 26) ** 2) - ((y - 172) / 12) ** 2);
      c.over(x, y, PALE, 9 + Math.sqrt(Math.max(0, 1 - u * u)) * 9 - crease * 2.6 * deep + knee * 7 - lap * 3 + 5 * Math.max(0, Math.min(1, (128 - y) / 26)), 0.16 - crease * 0.2 * deep - lap * 0.1 + knee * 0.06 - v * 0.05 - Math.abs(u) * 0.04);
    }
  }
  // It has settled on the face: a brow, two hollows, the ridge between them.
  for (let j = -12; j <= 12; j++) for (let i = -9; i <= 9; i++) { const eye = Math.exp(-(((Math.abs(i) - 4.6) / 2.6) ** 2) - ((j + 1) / 2.6) ** 2), mouth = Math.exp(-((i / 4) ** 2) - ((j - 8.4) / 1.1) ** 2), nose = Math.exp(-((i / 1.5) ** 2) - ((j - 1.5) / 4) ** 2); c.nudge(X + i, 98 + j, nose * 0.8 - eye * 1.5 - mouth * 0.3, nose * 0.02 - eye * 0.2 - mouth * 0.05); }
  for (const d of [-1, 1]) for (let k = 0; k < 4; k++) { limb(c, BONE, X + d * (40 + k * 3), 180 - k * 0.6, 1.4, X + d * (42 + k * 3.4), 194 - k * 1.4, 0.9, 20, { t: 0 }); }
  for (const y of [270, 278, 288]) turned(c, s, X, y, [[3, 62 + (y - 270) * 1.4, 6], [6, 60 + (y - 270) * 1.4, 4]], -1 - (y - 270) * 0.02, { flat: true, t: 0.04 });
  // To the sides: a bell with its mouth bound, and small ones, all covered, all facing him.
  bell(c, IRON, 92, 92, 62, -3, 0.06); for (let j = 0; j < 14; j++) for (let x = 62; x <= 122; x++) if (Math.abs(x - 92) < 31 - Math.abs(j - 7) * 0.3) c.over(x, 140 + j, PALE, 26 + Math.sin(x * 0.9 + Math.sin(j * 0.4)) * 0.8 - Math.abs(j - 6) * 0.16, -0.1 - (j === 6 || j === 7 ? 0.14 : 0)); chain(c, 92, 0, 88, 4, -0.04);
  bell(c, IRON, 420, 92, 62, -3, 0.04); for (let j = 0; j < 14; j++) for (let x = 390; x <= 450; x++) if (Math.abs(x - 420) < 31 - Math.abs(j - 7) * 0.3) c.over(x, 140 + j, PALE, 26 + Math.sin(x * 0.9 + Math.sin(j * 0.4)) * 0.8 - Math.abs(j - 6) * 0.16, -0.12 - (j === 6 || j === 7 ? 0.14 : 0)); chain(c, 420, 0, 88, 4, -0.04);
  for (const [x, h, w] of [[28, 66, 34], [66, 84, 40], [102, 56, 30], [410, 58, 30], [446, 82, 40], [486, 64, 34]]) { veiled(c, PALE, x, 304, h, w, 12, -0.12 - (h < 60 ? 0.05 : 0)); }
  for (let x = 0; x < W; x++) for (let j = 0; j < 18; j++) c.put(x, 302 + j, s, 14 - j * 0.6 + c.rough(x, j * 3, 24), (j < 2 ? 0.1 : -0.08) + c.rough(x, j * 6, 20) * 0.1);
  return lit(c, 252, HUSH, { dusk: 0.08, k: 0.26, grain: 0.06 });
}

// ── The Red Cradle: a church grown, not built ─────────────────────────────────────────────────────────────────────
const CRADLE: readonly Shine[] = [[256, 128, 96, 'blood', 1], [64, 246, 62, 'blood', 0.8], [448, 246, 62, 'blood', 0.8], [256, 276, 70, 'blood', 0.5]];
function cradle(): Pixmap {
  const s = wash(STONE.vow, hex('#a83a44'), 0.4);
  const c = new Carving(W, H, 257, true);
  const r = rng(2570);
  // Not stone: long muscle, wrapped round itself.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const f = Math.sin(y * 0.34 + c.rough(x, y, 60, 2) * 22) + 0.5 * Math.sin(y * 0.8 + c.rough(x + 99, y, 34, 2) * 14); c.put(x, y, s, f * 1.5 + c.rough(x, y, 14) * 2, f * 0.05 - 0.05 + c.rough(x, y, 70, 1) * 0.12); }
  const bone = wash(BONE, hex('#b08478'), 0.2);
  /** A spine that stands for a pillar. */
  const spine = (x: number, y0: number, y1: number, half: number, z: number) => { for (let y = y0; y < y1; y += 11) { egg(c, bone, x, y + 5, half, 5.4, z, 1, 0.02); for (const d of [-1, 1]) { limb(c, bone, x + d * half * 0.7, y + 4, 2.6, x + d * (half + 6), y + 8, 1.2, z + 1, { t: 0 }); } limb(c, bone, x, y + 2, 2.2, x, y + 9, 1.4, z + 5, { t: 0.08 }); for (let i = -half; i <= half; i++) c.over(x + i, y + 10.5, FLESH, z + 2, -0.14); } };
  // Ribs that spring from one to the other and make the vault.
  for (const [a, b] of [[128, 384], [-128, 128]]) for (let k = 0; k < 4; k++) { const mid = (a + b) / 2, R = (b - a) / 2 - 8 - k * 11, h = 118 - k * 9; for (let t = 0; t <= 3.1416; t += 0.012) { const x = mid - Math.cos(t) * R, y = 142 - Math.sin(t) * h, w = 5 - k * 0.7 - Math.abs(t - 1.57) * 0.9; limb(c, bone, x, y, Math.max(1.6, w), x, y, Math.max(1.6, w), 8 - k * 2.4, { t: 0.02 - k * 0.08 }); } }
  for (const x of [128, 384]) spine(x, 118, 306, 12, 8);
  for (const x of [0, 256]) for (let k = 0; k < 6; k++) egg(c, bone, x, 26 + k * 4, 7 - k * 0.7, 3.4, 14 - k, 1, 0.06);
  // What sleeps under the first vault. The lid is not quite shut.
  const X = 256, Y = 128;
  for (let y = -56; y <= 56; y++) for (let x = -84; x <= 84; x++) {
    const u = x / 84, almond = 50 * (1 - u * u) ** 0.8, open = 23 * (1 - (x / 58) ** 2);
    if (Math.abs(y) > almond) continue;
    if (Math.abs(x) < 58 && Math.abs(y - 3) < open) {
      const d = Math.hypot(x, y - 3), slit = Math.abs(x) < 5.4 * (1 - ((y - 3) / 27) ** 2);
      const ray = Math.sin(Math.atan2(y - 3, x) * 26 + c.rough(x + 200, y + 200, 9) * 5);
      c.put(X + x, Y + y, d < 25 ? EMBERGLASS : bone, 6 + Math.sqrt(Math.max(0, 1 - (d / 60) ** 2)) * 8, slit ? -0.6 : d < 25 ? 0.3 - (d / 25) * 0.34 + ray * 0.08 + (d < 9 ? 0.18 : 0) : -0.02 - (d - 25) * 0.007 + (Math.abs(Math.sin(x * 0.3 + c.rough(x + 90, y, 12) * 8)) < 0.12 ? -0.14 : 0));
      continue;
    }
    const lid = Math.sin(Math.abs(y) * 0.36 + u * u * 5) * 1.4;
    c.put(X + x, Y + y, FLESH, 8 + (1 - Math.abs(Math.abs(y) - (open + almond) / 2) / 26) * 7 + lid, -0.08 + lid * 0.05);
  }
  egg(c, PETAL, X - 9, Y - 6, 4, 5, 22, 0.4, 0.5);
  for (let k = -7; k <= 7; k++) for (const d of [-1, 1]) { const x = X + k * 7.6, y = Y + 3 + d * 23 * (1 - ((k * 7.6) / 58) ** 2), L = 9 + ((k * 5 + 35) % 4) * 2; for (let j = 0; j < L; j++) { const w = 2 * (1 - j / L); for (let i = -w; i <= w; i++) c.over(X + (x - X) * (1 - j * 0.004) + i, y - d * j * 0.7, bone, 20, 0.1 - j * 0.01); } }
  // Cords that hold it up, and the font below, brim full.
  for (const d of [-1, 1]) for (let k = 0; k < 4; k++) { let px = X + d * (54 + k * 9), py = Y - 22 + k * 15; for (let j = 0; j < 34; j++) { const nx = px + d * 1.5, ny = py + Math.sin(j * 0.16 + k) * 0.8 - 0.4 + k * 0.32; limb(c, FLESH, px, py, 3 - j * 0.04, nx, ny, 3 - j * 0.04, 9, { t: 0.02 + (j % 6 === 0 ? 0.1 : 0) }); px = nx; py = ny; } }
  const bowl = (cx: number, y: number, half: number) => { for (let j = 0; j < half * 0.8; j++) { const w = half * Math.sqrt(1 - (j / (half * 0.8)) ** 2); for (let x = Math.ceil(cx - w); x <= cx + w; x++) c.over(x, y + j, bone, 10 + Math.sqrt(Math.max(0, w * w - (x - cx) ** 2)) * 0.3 + ((Math.floor(x) + 100) % 9 === 0 ? -1.2 : 0), 0.02); } for (let x = -half; x <= half; x++) for (let j = 0; j < 3; j++) c.put(cx + x, y - 2 + j, j ? EMBERGLASS : bone, 14, j ? 0.12 : 0.2); for (let k = 0; k < 5; k++) { const x = cx - half + 6 + k * half * 0.46; for (let j = 0; j < 8 + (k * 7) % 11; j++) c.put(x, y + j, FLESH, 18, 0.14 - j * 0.01); } };
  bowl(X, 246, 40); spine(X, 272, 306, 9, 6);
  for (const d of [-1, 1]) for (let k = 0; k < 3; k++) { const x = X + d * (54 + k * 13), h = 22 - k * 5; limb(c, BONE, x, 304, 2.4, x, 304 - h, 2.2, 12, { t: 0.06 }); flameAt(c, EMBERGLASS, x, 303 - h, 4, 14, 0.34); }
  // Under the other: what it laid, in a nest of the last ones it caught.
  boneWall(c, 0, 276, 118, 30, 8, 17, undefined, 0.06); boneWall(c, 396, 276, 116, 30, 8, 19, undefined, 0.06);
  for (const [x, y, q] of [[30, 250, 1.3], [66, 238, 1.7], [98, 256, 1.1], [420, 256, 1.1], [452, 236, 1.7], [488, 252, 1.3]]) { egg(c, FLESH, x, y, 14 * q, 19 * q, 10, 0.7, 0.04); for (let j = -14; j <= 14; j++) for (let i = -10; i <= 10; i++) { const d = Math.hypot(i / 10, j / 14); if (d < 1) c.nudge(x + i * q, y + j * q, 0, (1 - d) * 0.14); } limb(c, PETAL, x - 3 * q, y + 4 * q, 3 * q, x + 2 * q, y - 3 * q, 2.4 * q, 24, { t: 0.12 }); egg(c, PETAL, x + 3 * q, y - 7 * q, 3.2 * q, 3 * q, 24, 1, 0.12); for (let n = 0; n < 5; n++) { let a = x + (r() - 0.5) * 18 * q, b = y - 15 * q; for (let j = 0; j < 26 * q; j++) { a += (r() - 0.5) * 1.6; b += 1; if (Math.hypot((a - x) / (14 * q), (b - y) / (19 * q)) < 0.94) c.nudge(a, b, 1, 0.12); } } }
  for (let k = 0; k < 7; k++) { const x = 12 + k * 18 + (k > 3 ? 366 : 0), y = 150 + (k % 3) * 14; chain(c, x, 60 + (k % 2) * 20, y, 6, -0.02); skull(c, x - 3, y, 8, r, 0); }
  for (let x = 0; x < W; x++) for (let j = 0; j < 14; j++) c.put(x, 306 + j, s, 14 - j * 0.6 + c.rough(x, j * 4, 14) * 4, 0.05 - j * 0.016 + c.rough(x, j * 5, 9) * 0.2);
  return lit(c, 258, CRADLE, { dusk: 0.06, k: 0.24 });
}

// ── Under the Wildlands: living rock, and what it grew round ──────────────────────────────────────────────────────
const CAVERN: readonly Shine[] = [[330, 150, 90, 'moon', 0.8], [92, 118, 62, 'fire', 0.85], [150, 268, 56, 'soul', 0.8], [452, 258, 60, 'soul', 0.7]];
function cavern(): Pixmap {
  const s = wash(STONE.pit, hex('#7a6656'), 0.3);
  const c = new Carving(W, H, 263, true);
  const r = rng(4411);
  const pts = Array.from({ length: 150 }, () => ({ x: r() * W, y: r() * H, a: (r() - 0.5) * 0.24, b: (r() - 0.7) * 0.4, z: r() * 3.4, t: (r() - 0.5) * 0.14 }));
  const wx = (d: number) => d - Math.round(d / W) * W, wy = (d: number) => d - Math.round(d / H) * H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x + c.rough(x, y, 17, 2) * 15, Y = y + c.rough(x + 80, y, 17, 2) * 15 + c.rough(x, y, 90, 2) * 44;
    let d1 = 1e9, d2 = 1e9, p = pts[0];
    for (const q of pts) { const d = Math.hypot(wx(X - q.x) * 0.5, wy(Y - q.y) * 1.4); if (d < d1) { d2 = d1; d1 = d; p = q; } else if (d < d2) d2 = d; }
    const e = d2 - d1;
    c.put(x, y, s, p.z + wx(X - p.x) * p.a * 0.4 + wy(Y - p.y) * p.b + c.rough(x, y, 7) * 1.4 - (e < 1.2 ? 1.8 : 0), -0.04 + p.t - (e < 1.2 ? 0.1 : 0) + c.rough(x, y + 200, 60, 2) * 0.2);
  }
  const hollow = (x: number, y: number, a: number, b: number, k = 0.34) => { for (let j = -b - 6; j <= b + 6; j++) for (let i = -a - 6; i <= a + 6; i++) { const d = Math.hypot(i / a, j / b) + c.rough(x + i, y + j, 16) * 0.5; if (d < 1) c.nudge(x + i, y + j, -Math.min(1, (1 - d) * 3) * 11, -0.06 - (1 - d) * k); } };
  hollow(92, 130, 70, 44); hollow(166, 266, 78, 36); hollow(458, 262, 60, 38); hollow(470, 60, 48, 28);
  // Stone that has dripped for longer than there have been kings.
  for (const [x, y, L, w] of [[30, 84, 40, 6], [52, 90, 26, 4], [140, 92, 46, 7], [156, 96, 28, 4], [104, 88, 20, 3], [112, 234, 34, 5], [204, 232, 40, 6], [186, 230, 22, 4], [430, 228, 38, 6], [482, 226, 30, 5], [446, 36, 30, 5], [492, 38, 36, 5]]) for (let j = 0; j < L; j++) { const q = w * (1 - j / L) ** 0.8 * (1 + c.rough(x * 9, y + j, 7) * 0.4); for (let i = -q; i <= q; i++) c.over(x + i, y + j, s, 5 + Math.sqrt(Math.max(0, q * q - i * i)), 0.08 - j * 0.001); }
  for (const [x, y, L, w] of [[34, 172, 30, 7], [148, 172, 24, 6], [122, 300, 28, 7], [210, 300, 34, 8], [424, 298, 26, 6], [494, 298, 32, 7]]) for (let j = 0; j < L; j++) { const q = w * (j / L) ** 0.7 + 0.8; for (let i = -q; i <= q; i++) c.over(x + i, y - L + j, s, 5 + Math.sqrt(Math.max(0, q * q - i * i)), 0.1); }
  // The Sleeper: whoever they were, somebody cut the face as large as a house, and the hill closed over the rest.
  const X = 330, Y = 150;
  for (let y = -100; y <= 104; y++) for (let x = -74; x <= 74; x++) {
    const v = (y + 100) / 204, half = 72 * Math.sqrt(Math.max(0, 1 - ((v - 0.42) / (v < 0.42 ? 0.44 : 0.6)) ** 2)) * (v > 0.42 ? 1 - (v - 0.42) * 0.36 : 1);
    if (Math.abs(x) > half) continue;
    const u = x / half, e = half - Math.abs(x) + c.rough(X + x, Y + y, 18) * 16;
    if (e < 3) continue;
    let z = 8 + Math.sqrt(Math.max(0, 1 - u * u)) * 18 + c.rough(X + x, Y + y, 10) * 1.3, t = 0.08 + c.rough(X + x + 200, Y + y, 34, 2) * 0.16;
    const ax = Math.abs(x);
    // Brow, lids, nose, lips: each a swelling of the one stone.
    z += Math.exp(-(((y + 30 + ax * 0.12) / 7) ** 2)) * (ax > 5 && ax < 52 ? 5 : 1.4);
    const lid = Math.hypot((ax - 28) / 19, (y + 8) / 10);
    if (lid < 1) { z += Math.sqrt(1 - lid * lid) * 7 - 3; if (Math.abs(y + 3 - (1 - ((ax - 28) / 19) ** 2) * 4) < 1.1) { z -= 3; t -= 0.24; } } else if (lid < 1.5) z -= (1.5 - lid) * 7;
    z += Math.exp(-((x / (5 + Math.max(0, y + 26) * 0.12)) ** 2)) * (y > -28 && y < 34 ? 5 + (y + 28) * 0.12 : 0);
    if (y > 24 && y < 38) z += Math.exp(-(((ax - 9) / 5) ** 2) - ((y - 31) / 5) ** 2) * 4;
    z += Math.exp(-((x / 24) ** 2) - ((y - 54) / 5) ** 2) * 5 + Math.exp(-((x / 20) ** 2) - ((y - 65) / 5) ** 2) * 6;
    if (Math.abs(y - 59 - ax * ax * 0.004) < 1 && ax < 24) { z -= 4; t -= 0.26; }
    if (Math.abs(y + 66 + ax * 0.06) < 7) { z += 4 + (ax % 13 < 2 ? -2.4 : 0); t += 0.03; }
    const crack = Math.abs(x + 16 - c.rough(9, Y + y, 26) * 34 - y * 0.2);
    if (crack < 0.9 && y < 50) { z -= 4; t -= 0.24; }
    c.over(X + x, Y + y, s, z, t);
  }
  for (let k = 0; k < 7; k++) { const a = X - 54 + k * 18; for (let j = 0; j < 8; j++) for (let i = -4; i <= 4; i++) if (Math.abs(i) + Math.abs(j - 4) < 5) c.nudge(a + i, Y - 70 + j, 1.6, 0.08); }
  // Water that has found its eye.
  for (let y = Y; y < 312; y++) { const w = 1 + Math.max(0, y - Y - 50) * 0.012, x = X + 30 + Math.sin(y * 0.05) * 2 + (y > Y + 40 ? (y - Y - 40) * 0.03 : 0); for (let i = -w; i <= w; i++) c.put(x + i, y, MOONGLASS, c.at(x + i, y) + 1, 0.1 + ((y * 5 + Math.round(i)) % 7) * 0.05); }
  for (let j = 0; j < 9; j++) for (let x = X - 36; x < X + 88; x++) { const u = (x - X - 26) / 62; if (Math.abs(u) < Math.sqrt(1 - (j / 9) ** 2)) c.put(x, 304 + j, MOONGLASS, 2, (j === 0 ? 0.28 : -0.08) + ((x * 3 + j * 11) % 17 < 5 ? 0.16 : 0)); }
  // A miner's frame, his lamp still burning, his cart on what is left of its rails.
  for (const d of [-44, 44]) baulk(c, 92 + d, 176, 92 + d * 0.94, 88, 5, 12, 0.04); baulk(c, 36, 86, 148, 84, 5, 15, 0.08); for (const d of [-1, 1]) baulk(c, 92 + d * 40, 112, 92 + d * 20, 90, 3, 13, 0.02);
  lantern(c, 92, 88, 116, 15);
  for (let j = 0; j < 22; j++) { const half = 21 - j * 0.24; for (let x = Math.ceil(92 - half); x <= 92 + half; x++) c.over(x, 146 + j, j < 3 || (x + 200) % 14 === 0 ? IRON : WOOD, 13 + (j < 3 ? 2 : 0) + (j % 7 === 0 ? -0.8 : 0), j < 3 ? 0.12 : 0.02); }
  for (let k = 0; k < 9; k++) egg(c, k % 4 === 1 ? VIOLET : s, 78 + k * 3.6, 145 - (k % 3) * 2.4, 5, 4, 12, 1, k % 4 === 1 ? 0.2 : 0.04); for (const x of [80, 104]) { egg(c, IRON, x, 171, 5.4, 5.4, 16, 0.5, 0.06); egg(c, IRON, x, 171, 1.8, 1.8, 19, 1, 0.16); }
  for (let x = 22; x < 164; x++) { c.over(x, 177, IRON, 17, 0.16); c.over(x, 178, IRON, 16, -0.1); if (x % 13 < 5) for (let j = 0; j < 3; j++) c.over(x, 179 + j, WOOD, 13, 0.02); }
  // Crystal, where nobody has been: it keeps a little light of its own.
  const shards = (x: number, y: number, ramp0: Ramp, n: number, big: number) => { for (let k = 0; k < n; k++) { const a = -2.6 + (k / (n - 1)) * 2.06, L = big * (0.5 + ((k * 7) % 5) * 0.14), w = big * 0.13, x0 = x + (k - n / 2) * big * 0.13; const X1 = x0 + Math.cos(a) * L, Y1 = y + Math.sin(a) * L; for (let u = 0; u <= 1; u += 0.6 / L) { const q = w * (u > 0.76 ? (1 - u) / 0.24 : 1); for (let b = -q; b <= q; b += 0.5) c.over(x0 + (X1 - x0) * u - Math.sin(a) * b, y + (Y1 - y) * u + Math.cos(a) * b, ramp0, 13 - Math.abs(b) + (k % 2), (b < -q * 0.2 ? 0.28 : b < q * 0.3 ? 0.12 : -0.14) + u * 0.06); } } };
  shards(168, 298, VIOLET, 9, 38); shards(140, 302, VIOLET, 5, 20); shards(456, 296, VIOLET, 9, 34); shards(484, 300, VIOLET, 5, 18); shards(470, 84, MOONGLASS, 7, 20);
  for (let k = 0; k < 13; k++) roots(c, WOOD, [18, 170, 196, 232, 264, 398, 420, 500, 12, 240, 300, 380, 520][k], [-6, -4, 0, -8, -4, -4, 2, -6, 180, 170, -4, 210, 170][k], 40 + r() * 80, 20, 700 + k, 2.4);
  moss(c, 256, 410, 60, 260, 0.34); moss(c, 0, W, 292, 320, 0.3);
  skull(c, 198, 300, 14, r, 0.02); longBone(c, 208, 305, 14, 13, 0.08);
  return lit(c, 264, CAVERN, { base: 0.44, dusk: 0.07, k: 0.28 });
}

/** Every delve's own wall, and what shines in it. */
export const DELVE_WALLS: Readonly<Record<string, () => Pixmap>> = { cellar, barrow, foundry, undercrown, oubliette, rootvault, moonwell, hush, cradle, cave: cavern };
export const DELVE_SHINES: Readonly<Record<string, readonly Shine[]>> = { cellar: CELLAR, barrow: BARROW, foundry: FOUNDRY, undercrown: UNDERCROWN, oubliette: OUBLIETTE, rootvault: ROOTVAULT, moonwell: MOONWELL, hush: HUSH, cradle: CRADLE, cave: CAVERN };
