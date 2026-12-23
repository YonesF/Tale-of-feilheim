/**
 * Inside the four towns' lodges, smithies, markets and archives (T-171): sixteen rooms, each 416 × 240 and carved whole.
 * A town is known by how it builds: Hartgate in logs, Last Bell in the upturned hull of a ship, Meridian under a vault
 * of stars, the Vigil in a chapel to the sun. A trade is known by what it cannot do without. Door, keeper, anvil and the
 * lodge's lamps stand where src/game/world/havens.ts and the keepers' own drawing (keeper-art.ts) have always had them.
 */
import { hex, Pixmap, rng } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { baulk, drape, segment } from './delves.ts';
import { chain, frieze, pier, skull } from './ornament.ts';
import { BONE, CLOTH, EMBERGLASS, GOLD, IRON, MOONGLASS, WOOD } from './ramps.ts';
import { BRASS, CREAM, emblem, hoop, LOOKS, WHITE, type Haven, type Look } from './towns.ts';
import { casks, wash } from './walls.ts';

const W = 416;
const H = 240;
const FLOOR = 192;
type Service = 'guild' | 'smith' | 'market' | 'archive';
/** Something burning: where its root is, and what it is (0 a candle, 1 a lamp behind glass, 2 the forge). */
export type Flame = readonly [x: number, y: number, kind: 0 | 1 | 2];
export interface Shop { img: Pixmap; flames: Flame[] }
interface Bench { c: Carving; L: Look; id: Haven; n: number; r: () => number; flames: Flame[] }

const LEAF = ramp('1c0a0c 3c1416 64211c 8f3322 bb4d2a dd7238 f49d50 ffd08a');
const PINE = ramp('0b100e 141f1a 203128 304839 476550 678467 90a884 c0cda6');
const SKY: Readonly<Record<Haven, Ramp>> = {
  hartgate: ramp('24101c 45202a 733032 a94a36 d8703c f09c4e fcc874 fff0b8'),
  lastbell: ramp('071820 0e2c36 184a52 27706f 429a90 72c2ae acdfc8 e8fbec'),
  meridian: ramp('0c0a22 18143e 2a2260 463586 6a50aa 987bcc cbaee6 f6e8ff'),
  vigil: ramp('2e1410 582818 8a4620 bd7028 e09c3c f4c45e ffe494 fffbd8'),
};
/** What the wood of each town has turned to. */
const OAK: Readonly<Record<Haven, Ramp>> = {
  hartgate: ramp('100a0a 21130f 382017 523121 70462d 90603d b28357 d4ad7e'),
  lastbell: ramp('0a0d10 141b1f 21292d 333c3e 4a5250 676b62 8a897a b3ae98'),
  meridian: ramp('0f0a16 1d1428 30213c 473150 634766 836580 a88c9e cfb8c0'),
  vigil: ramp('150a0a 2b1412 48221b 683626 8c5035 af7048 cf9868 ecc696'),
};
/** What burns in each town's forge. */
const FIRE: Readonly<Record<Haven, Ramp>> = {
  hartgate: EMBERGLASS,
  lastbell: ramp('031a18 07322c 0e554a 1a8470 32b896 6ce2bc b0f8dc f0fff6'),
  meridian: ramp('160a30 2b1558 4a2888 7244b8 9e6ee0 c69cf6 e6ccff fcf4ff'),
  vigil: ramp('301204 5c2606 924208 c86a10 ee9a24 ffc650 ffe896 fffce0'),
};

function candle({ c, flames }: Bench, x: number, y: number, h: number, z = 12): void {
  limb(c, CREAM, x, y - 1, 1.3, x, y - h, 1.2, z, { t: 0.06 });
  c.put(x + 1, y - h + 2, CREAM, z + 2, 0.2);
  flames.push([x, y - h - 1, 0]);
}
/** A lamp behind glass: iron cap, four panes, its light in them. */
function lamp({ c, flames }: Bench, x: number, y: number, z = 12): void {
  turned(c, BRASS, x, y - 9, [[1, 1.4, 1], [2, 3, 1.6], [1, 4.4, 2]], z, { t: 0.02 });
  for (let j = 0; j < 8; j++) for (let i = -3; i <= 3; i++) { const bar = Math.abs(i) === 3 || (i === 0 && j % 7 === 0); c.put(x + i, y - 5 + j, bar ? BRASS : EMBERGLASS, z + (bar ? 2 : 0), bar ? -0.06 : 0.46 - Math.hypot(i, j - 4) * 0.05); }
  turned(c, BRASS, x, y + 3, [[1, 4.4, 2], [1, 2.4, 1.4]], z, { t: 0.02 });
  flames.push([x, y + 1, 1]);
}
/** A counter or a chest of planks under a thick worn top. */
function counter(b: Bench, x0: number, x1: number, y: number, z = 9): void {
  const { c, id, n } = b;
  const w = OAK[id];
  for (let j = y; j < FLOOR; j++) for (let x = x0; x <= x1; x++) { const p = (x - x0) % 21, edge = p < 3 || p > 18 || j - y < 7 || j > FLOOR - 4; const inner = !edge && (p === 3 || j - y === 7); c.put(x, j, w, z + (edge ? 1.6 : 0) - (inner ? 0.8 : 0) + c.rough(x * 0.4, j * 2, 7) * 0.7, (edge ? 0 : -0.1) - (inner ? 0.08 : 0)); }
  if (n !== 1) for (let x = x0 + 10; x < x1 - 6; x += 21) egg(c, n === 0 ? IRON : BRASS, x + 0.5, y + 13, 2, 2, z + 1, 1, 0.08);
  for (let x = x0 - 3; x <= x1 + 3; x++) for (let j = 0; j < 4; j++) c.put(x, y + j - 1, w, z + 5 - j * 0.8, 0.2 - j * 0.09 + c.rough(x * 0.4, j * 3, 6) * 0.12);
}
function bookcase(b: Bench, x0: number, x1: number, top: number, bottom = FLOOR): void {
  const { c, id, r, L } = b;
  const w = OAK[id];
  for (let y = top; y < bottom; y++) for (let x = x0; x <= x1; x++) c.put(x, y, w, 1, -0.34);
  const spines = [CLOTH, L.roof, wash(WOOD, hex('#8a5a34'), 0.4), L.cloth, PINE, wash(BONE, hex('#a08050'), 0.3)];
  const shelves = Math.round((bottom - 4 - top) / 21);
  for (let k = 1; k <= shelves; k++) {
    const base = Math.round(top + (k * (bottom - 4 - top)) / shelves);
    for (let x = x0 + 4; x < x1 - 4;) {
      const q = r();
      if (q < 0.07) { x += 4; continue; }
      if (q < 0.11 && x < x1 - 14) { skull(c, x, base - 8, 6, r, 0.04); x += 9; continue; }
      if (q < 0.17 && x < x1 - 16) { for (let k = 0; k < 3; k++) for (let i = 0; i < 12 - k; i++) for (let j = 0; j < 3; j++) c.put(x + i, base - 3 - k * 3 + j, spines[(k * 2 + x) % 6], 6 - j * 0.4, j === 0 ? 0.12 : -0.04); x += 14; continue; }
      const wide = 2 + Math.floor(r() * 4), tall = 10 + Math.floor(r() * 7), book = spines[Math.floor(r() * 6)], lean = r() < 0.08 ? 1 : 0, dim = (r() - 0.5) * 0.14, gilt = r() < 0.6;
      for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) { const band = gilt && (j === 2 || j === tall - 4); c.put(x + i + Math.round((lean * (tall - j)) / 6), base - tall + j, band ? GOLD : book, 6 + Math.sin(((i + 0.5) / wide) * Math.PI) * 1.6, band ? 0.02 : dim + (i === 0 ? 0.08 : i === wide - 1 ? -0.1 : 0)); }
      x += wide + lean;
    }
    for (let x = x0; x <= x1; x++) for (let j = 0; j < 4; j++) c.put(x, base + j, w, 8 - j, 0.14 - j * 0.07);
  }
  for (const x of [x0, x1 - 3]) for (let y = top; y < bottom; y++) for (let i = 0; i < 4; i++) c.put(x + i, y, w, 9 - (i === 3 ? 1 : 0), (i === 0 ? 0.12 : i === 3 ? -0.12 : 0.02));
  turned(c, w, (x0 + x1) / 2, top - 5, [[2, (x1 - x0) / 2 + 4, 6], [3, (x1 - x0) / 2 + 2, 5], [2, (x1 - x0) / 2 + 1, 4]], 4, { flat: true, t: 0.08 });
}
/** An open book on a slope, written full. */
function ledger({ c }: Bench, x: number, y: number, z = 16): void {
  for (const d of [-1, 1]) for (let i = 0; i < 15; i++) { const top = y - 6 - Math.sin(i / 4.6) * 2.4; for (let j = Math.floor(top); j < y; j++) c.put(x + d * i, j, CREAM, z - i * 0.1, 0.12 - (j === y - 1 ? 0.3 : 0) - (i > 2 && i < 13 && (j - Math.floor(top)) % 2 === 1 && (i + j) % 5 !== 0 ? 0.3 : 0) - (i === 0 ? 0.3 : 0)); }
  for (let j = 0; j < 6; j++) c.put(x + 5, y - 2 + j, CLOTH, z + 1, 0.14);
}

// ── How each town builds ──────────────────────────────────────────────────────────────────────────────────────────

/** The dusk outside: sky, and what stands against it. */
function view(b: Bench, sd: (x: number, y: number) => number, box: readonly [number, number, number, number]): void {
  const { c, id, r } = b;
  const sky = SKY[id];
  const [x0, y0, x1, y1] = box, cx = (x0 + x1) / 2, h = y1 - y0;
  inside(sd, box, (x, y) => { const v = (y - y0) / h; c.put(x, y, sky, -6, (id === 'vigil' ? 0.3 - Math.hypot((x - cx) / 40, (y - y0 - h * 0.34) / 50) * 0.34 : -0.34 + v * 0.72) + c.rough(x * 0.5, y * 1.8, 12, 2) * 0.26); });
  const put = (x: number, y: number, t: number, z = -5) => { if (sd(x, y) < 0) c.put(x, y, sky, z, t); };
  if (id === 'hartgate') for (let k = 0; k < 12; k++) { const x = x0 + (k / 11) * (x1 - x0) + (r() - 0.5) * 4, tall = 14 + r() * h * 0.36; for (let j = 0; j < tall; j++) { const w = ((j % 6) / 6 + j / tall) * 3.4; for (let i = -w; i <= w; i++) put(x + i, y1 - tall + j, -0.44 + (i < -w + 1 ? 0.1 : 0)); } }
  else if (id === 'lastbell') { for (let y = y1 - 16; y < y1; y++) for (let x = x0; x <= x1; x++) put(x, y, -0.3 + ((x * 3 + y * 7) % 11 < 3 && (y - y1 + 16) % 3 === 0 ? 0.4 : 0)); const m = cx - 9; for (let j = 0; j < 30; j++) put(m, y1 - 42 + j, -0.4); for (let j = 0; j < 24; j++) for (let i = 1; i < j * 0.6; i++) put(m + i, y1 - 40 + j, -0.3); for (let i = -13; i <= 13; i++) for (let j = 0; j < 4 - Math.abs(i) * 0.2; j++) put(m + i, y1 - 15 + j, -0.5); }
  else if (id === 'meridian') { for (let k = 0; k < 44; k++) put(Math.round(x0 + r() * (x1 - x0)), Math.round(y0 + r() * h * 0.8), 0.2 + r() * 0.3); const X = cx + 7, Y = y0 + h * 0.34; for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) if (Math.hypot(i, j) < 9) put(X + i, Y + j, 0.34 - Math.hypot(i + 4, j + 4) * 0.045); for (let a = 0; a < 6.3; a += 0.03) if (!(Math.sin(a) < 0 && Math.abs(Math.cos(a)) < 0.62)) put(X + Math.cos(a) * 18, Y + Math.sin(a) * 4 - Math.cos(a) * 5, 0.4); for (let x = x0; x <= x1; x++) { const p = (((x - cx) / 23 + 9.2) % 1) * 2 - 1, q = (((x - cx) / 14 + 9.7) % 1) * 2 - 1; for (let y = Math.round(y1 - Math.max(20 - Math.abs(p) * 15, 14 - Math.abs(q) * 9)); y < y1; y++) put(x, y, -0.46 + (p < 0 && y < y1 - 6 ? 0.08 : 0)); } }
  else { const X = cx, Y = y0 + h * 0.36; for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) if (Math.hypot(i, j) < 12) put(X + i, Y + j, 0.5); for (let k = 0; k < 7; k++) { const x = x0 + (k / 6) * (x1 - x0), t = 14 + ((k * 7) % 4) * 6; for (let j = 0; j < t; j++) for (let i = -3; i <= 3; i++) if (j > 5 || Math.abs(i) < j * 0.6) put(x + i, y1 - t + j, -0.3); } }
}
/** A window with its reveal, its bars and its sill. */
function window(b: Bench, cx: number, base: number, half: number, tall: number): void {
  const { c, L, id, n } = b;
  const s = n === 0 ? OAK[id] : L.stone;
  const spring = base - tall + half;
  const sd = n === 0 ? segment(cx, spring + half * 0.4, half, half * 0.62, base) : n === 1 ? segment(cx, spring, half, half, base) : lancet(cx, spring, half, base, n === 2 ? 1 : 1.35);
  const box = [cx - half, spring - half * 1.3, cx + half, base] as const;
  view(b, sd, box);
  const bars = n === 1 ? IRON : s;
  inside(sd, box, (x, y) => { const i = Math.round(x - cx), wide = half > 20 ? 14 : 10; const on = n === 2 ? Math.abs(i) < 1 || Math.abs(Math.hypot(x - cx, y - spring) - half * 0.62) < 0.8 : n === 3 ? (i - y + 900) % 12 === 0 || (i + y + 900) % 12 === 0 : ((i % wide) + wide) % wide === 0 || (base - y) % 16 === 0; if (on) c.put(x, y, bars, n === 3 ? -4 : -2, n === 3 ? -0.2 : 0.02); });
  mould(c, s, sd, box, [{ from: 0, to: 3, z: 1, as: 'cove', t: -0.04 }, { from: 3, to: 6, z: 4, as: 'roll', t: 0.06 }, { from: 6, to: 9, z: 3, as: 'flat', t: 0.02 }], { stones: 15, cx, cy: spring, base });
  if (n === 1) for (let a = 0; a < 3.2; a += 0.4) egg(c, BRASS, cx + Math.cos(a) * (half + 4.6), spring - Math.sin(a) * (half + 4.6), 1.4, 1.4, 6, 1, 0.12);
  turned(c, n === 0 ? OAK[id] : L.stone, cx, base, [[3, half + 12, 7], [3, half + 9, 5]], 0, { flat: true, t: 0.1 });
}
const POSTS = [23, 83, 157, 266, 391];
function shell(b: Bench): void {
  const { c, L, id, n, r } = b;
  const w = OAK[id], s = L.stone;
  if (n === 0) {
    // Logs, one on another, the chinks packed with moss; fieldstone under them; antlers of the roof above.
    for (let y = 0; y < FLOOR; y++) for (let x = 0; x < W; x++) { const v = (y + 3) % 13, row = Math.floor((y + 3) / 13); c.put(x, y, w, Math.sin((v / 13) * Math.PI) * 4 + c.rough(x * 0.22 + row * 70, y * 1.6, 7) * 1.3, -0.05 + c.rough(x * 0.2 + row * 40, y * 1.3, 9) * 0.22 - (v === 0 ? 0.24 : 0) + ((row * 5) % 3) * 0.02); }
    for (let k = 0; k < 40; k++) { const x = r() * W, y = Math.floor(r() * 10) * 13 + 10; if (y < 148) egg(c, PINE, x, y, 5 + r() * 9, 1.4, 1, 1, -0.06); }
    ashlar(c, s, 0, 150, W, 42, { high: [8, 13], long: [10, 21], z: 4, uneven: 1.8, seed: 41, worn: 0.6 });
    baulk(c, 0, 149, W, 149, 3, 8, 0.08, w);
    baulk(c, 0, 45, W, 45, 6, 10, 0.04, w); baulk(c, 0, 12, W, 12, 6, 8, -0.04, w);
    for (const x of POSTS) { baulk(c, x, 14, x, FLOOR, 5.6, 9, 0.03, w); for (const d of [-1, 1]) { baulk(c, x + d * 4, 84, x + d * 32, 50, 3.6, 8, 0.03, w); baulk(c, x + d * 4, 42, x + d * 24, 16, 3, 7, 0, w); } turned(c, s, x, 186, [[6, 8, 4]], 6, { flat: true, t: 0.04 }); }
    // Rowan and maple hung up to dry along the tie beam.
    for (let k = 0; k < 74; k++) { const g = Math.floor(k / 6), x = 14 + ((g * 34) % 390) + (r() - 0.5) * 18, y = 52 + r() * 15 * (1 - Math.abs(((k % 6) - 2.5) / 5)); egg(c, LEAF, x, y, 1.6 + r() * 2.2, 1.2 + r() * 1.6, 13, 1, (r() - 0.5) * 0.24); }
  } else if (n === 1) {
    // The hull of a ship that will not sail again, turned over: strakes, ribs, and the keel for a ridge.
    for (let y = 0; y < FLOOR; y++) for (let x = 0; x < W; x++) { const u = (x - 208) / 208, Y = y + u * u * 26, v = ((Y % 11) + 11) % 11, row = Math.floor(Y / 11), nail = (x + row * 17) % 52 === 0 && v > 4 && v < 7; c.put(x, y, w, (v / 11) * 2.6 + c.rough(x * 0.22 + row * 50, Y * 1.7, 7) * 1.1 - ((x + row * 31) % 74 === 0 ? 1.4 : 0) + (nail ? 1 : 0), -0.06 + c.rough(x * 0.2 + row * 60, Y, 10) * 0.2 - (v < 1 ? 0.2 : 0) + (nail ? 0.2 : 0)); }
    ashlar(c, s, 0, 158, W, 34, { high: [9, 12], long: [16, 28], z: 4, uneven: 1.2, seed: 43, worn: 0.4 });
    baulk(c, 0, 156, W, 156, 3, 8, 0.08, w);
    baulk(c, 0, 8, W, 8, 9, 14, 0.04, w);
    for (const x of POSTS) { let py = FLOOR, px = x; const lean = (208 - x) / 208; for (let k = 1; k <= 48; k++) { const v = k / 48, nx = x + lean * v ** 3.2 * 52, ny = FLOOR - v * 184; limb(c, w, px, py, 5.6 - v * 1.4, nx, ny, 5.6 - v * 1.4, 9, { t: 0.04 }); px = nx; py = ny; } for (const y of [58, 104, 150]) for (let i = -7; i <= 7; i++) for (let j = 0; j < 4; j++) c.over(x + i + lean * ((FLOOR - y) / 184) ** 3.2 * 52, y + j, BRASS, 15 + (j === 0 ? 1 : 0), -0.14 + (j === 0 ? 0.12 : 0)); }
    // Net and cork slung from the ribs.
    for (const [a, e] of [[24, 84], [158, 266], [268, 392]]) for (let x = a; x < e; x++) { const u = (x - a) / (e - a), top = 44 + Math.sin(u * Math.PI) * 13; for (let j = 0; j < 12 + Math.sin(u * 9) * 3; j++) if ((x + j) % 7 === 0 || (x - j + 200) % 7 === 0) c.over(x, top + j, CREAM, 14, -0.24); for (let j = 0; j < 2; j++) c.over(x, top + j - 1, CREAM, 16, -0.06 - ((x + j) % 4 === 0 ? 0.16 : 0)); if (x % 17 === 0) egg(c, LEAF, x, top + 14, 2.4, 2, 15, 1, 0.04); }
  } else if (n === 2) {
    // Night, built: round arches of dressed stone, and over them a vault with the sky set in it.
    ashlar(c, s, 0, 0, W, FLOOR, { high: [12, 16], long: [22, 40], uneven: 0.6, seed: 47, worn: 0.16 });
    for (let y = 0; y < 62; y++) for (let x = 0; x < W; x++) { const X = ((x + 26) % 104) - 52, d = Math.hypot(X, (y - 62) * 1.05), rib = d > 55 || Math.abs(X) < 1.6; if (rib) { c.put(x, y, s, 4 + (d > 55 ? Math.min(3, d - 55) : 1), 0.04); continue; } c.put(x, y, L.roof, -5 + (d / 55) * 5, -0.14 + c.rough(x, y, 22) * 0.16); }
    for (let k = 0; k < 64; k++) { const x = Math.floor(r() * W), y = 4 + Math.floor(r() * 50); const X = ((x + 26) % 104) - 52; if (Math.hypot(X, y - 62) > 51 || Math.abs(X) < 4) continue; c.put(x, y, GOLD, 4, 0.34); if (k % 5 === 0) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) c.put(x + i, y + j, GOLD, 3, Math.abs(i + j) === 2 ? -0.06 : 0.16); }
    for (const x of POSTS) { pier(c, s, x, 56, FLOOR, 5, { half: 6, plain: true, seed: x }); turned(c, BRASS, x, 118, [[1, 8, 3], [2, 8.6, 4], [1, 8, 3]], 7, { t: 0.02 }); }
    for (let x = 0; x < W; x++) for (let y = 156; y < FLOOR; y++) { const p = (x + 4) % 30, e = Math.min(p, 29 - p, y - 156, FLOOR - 1 - y); if (c.at(x, y) < 5) c.put(x, y, L.roof, e < 2 ? 3 : e < 3 ? 0 : 1.4, (e < 2 ? 0.02 : -0.12) + c.rough(x, y, 14) * 0.12); }
    turned(c, BRASS, W / 2, 153, [[1, W / 2, 6], [2, W / 2, 7]], 0, { flat: true, t: -0.06 });
  } else {
    // A chapel to the sun: piers, pointed vaults, and every stone the colour of a late afternoon.
    ashlar(c, s, 0, 0, W, FLOOR, { high: [10, 14], long: [18, 32], uneven: 0.8, seed: 53, worn: 0.3, t: 0.02 });
    for (let k = 0; k < POSTS.length - 1; k++) { const x0 = POSTS[k], x1 = POSTS[k + 1], cx = (x0 + x1) / 2, half = (x1 - x0) / 2; const sd = lancet(cx, 68, half - 3, 400, 1.1); for (let y = 0; y < 69; y++) for (let x = x0; x <= x1; x++) { const d = sd(x, y); if (d < 0) continue; c.put(x, y, s, d < 3 ? 5 + Math.sin(d) : d < 6 ? 3 : 1 - (Math.floor(d) % 8 === 0 ? 1 : 0), d < 3 ? 0.08 : -0.12 - Math.min(0.14, d * 0.004)); } }
    for (const x of POSTS) { pier(c, s, x, 58, FLOOR, 5, { half: 7, seed: x }); egg(c, BRASS, x, 124, 5, 5, 14, 0.6, 0.02); for (let a = 0; a < 6.28; a += 0.785) limb(c, BRASS, x + Math.cos(a) * 5, 124 + Math.sin(a) * 5, 1.1, x + Math.cos(a) * 9, 124 + Math.sin(a) * 9, 0.4, 13, { t: 0.1 }); }
    frieze(c, s, 0, W, 153, 3, 19);
    for (let x = 0; x < W; x += 1) for (let y = 160; y < FLOOR; y++) { const p = (x + 9) % 26, j = y - 160; if (c.at(x, y) > 6) continue; const arch = Math.hypot((p - 12.5) / 9, Math.min(0, j - 11) / 9); c.put(x, y, w, arch < 1 && j > 2 && j < 28 && p > 3 && p < 22 ? 1 : 3.4, arch < 1 && j > 2 && j < 28 && p > 3 && p < 22 ? -0.14 : 0.02); }
  }
}
/** The way out: an arch with the evening in it, and a lamp on either side. */
function doorOut(b: Bench): void {
  const { c, L, id, n } = b;
  const s = n === 0 ? OAK[id] : L.stone, X = 120;
  const sd = n === 0 ? segment(X, 164, 13, 9, FLOOR) : lancet(X, 166, 13, FLOOR, n === 3 ? 1.3 : 1);
  const box = [X - 13, 146, X + 13, FLOOR] as const;
  inside(sd, box, (x, y) => c.put(x, y, SKY[id], -7, -0.3 + ((y - 146) / 46) * 0.5 - Math.abs(x - X) * 0.012));
  // The lane outside, and the leaf of the door folded back.
  for (let y = 178; y < FLOOR; y++) for (let x = X - 13; x <= X + 13; x++) if (sd(x, y) < 0 && Math.abs(x - X) < 3 + (y - 178) * 0.8) c.put(x, y, SKY[id], -6, 0.24 - ((y - 178) % 4 === 0 ? 0.12 : 0));
  for (let y = 150; y < FLOOR; y++) for (let x = X + 7; x <= X + 13; x++) if (sd(x, y) < 0) c.put(x, y, OAK[id], 2 - (X + 13 - x) * 0.3, -0.08 - ((x - X) % 3 === 0 ? 0.12 : 0));
  mould(c, s, sd, box, [{ from: 0, to: 2, z: 5, as: 'cove', t: -0.04 }, { from: 2, to: 5, z: 8, as: 'roll', t: 0.08 }, { from: 5, to: 9, z: 7, as: 'flat', t: 0.02 }], { stones: 11, cx: X, cy: 166, base: FLOOR });
  turned(c, L.stone, X, FLOOR - 3, [[3, 25, 8]], 4, { flat: true, t: 0.12 });
  for (const d of [-1, 1]) { limb(c, IRON, X + d * 20, 150, 1.4, X + d * 26, 150, 1.4, 12, { t: 0.06 }); lamp(b, X + d * 26, 161, 12); }
}
/** The floor's lip, and a carpet of the town's laid over it. */
function floor(b: Bench): void {
  const { c, L, id, n } = b;
  const s = L.stone, w = OAK[id];
  if (n < 2) { for (let y = FLOOR; y < H; y++) for (let x = 0; x < W; x++) c.put(x, y, w, 3 - (y - FLOOR) * 0.04 + c.rough(x * 0.2, y * 2, 7), -0.12); baulk(c, 0, 195, W, 195, 3.4, 9, 0.16, w); for (let x = 6; x < W; x += 26) { for (let j = 0; j < 40; j++) for (let i = 0; i < 22; i++) c.put(x + i, 201 + j, w, 5 + (i < 2 || i > 19 ? -1 : 0) + c.rough((x + i) * 2, j * 0.3, 7), -0.1 + ((x * 7) % 5) * 0.02 - j * 0.003); egg(c, IRON, x + 11, 206, 1.8, 1.8, 9, 1, 0.06); } }
  else { ashlar(c, s, 0, FLOOR, W, H - FLOOR, { high: [14, 17], long: [30, 46], z: 3, uneven: 0.8, seed: 61 + n, t: -0.1 }); turned(c, s, W / 2, FLOOR, [[4, W / 2, 7], [3, W / 2, 5], [2, W / 2, 3]], 0, { flat: true, t: 0.16 }); }
  const cx = 210, half = 78;
  for (let y = FLOOR - 1; y < 227; y++) for (let x = cx - half; x <= cx + half; x++) {
    const j = y - FLOOR + 1, u = Math.abs(x - cx), fold = Math.sin(x * 0.11 + 1) * 1.2 * Math.min(1, j / 14), hem = j > 31;
    if (hem) { if ((x + 200) % 3) c.put(x, y, GOLD, 11 + fold, -0.12 - (j - 31) * 0.05); continue; }
    const band = u > half - 6 && u < half - 3 || j === 28 || j === 27 || j === 5;
    const K = Math.abs(((x - cx + 1000) % 26) - 13) + Math.abs(j - 16) * 1.3, lattice = Math.abs(K - 10) < 0.9 || K < 2.4;
    const ring = Math.hypot((x - cx) / 1.7, j - 16);
    const medal = u < 26 && ring < 13;
    c.put(x, y, band || (medal ? Math.abs(ring - 11) < 0.8 || Math.abs(ring - 5) < 0.7 || (ring < 11 && Math.abs(Math.sin(Math.atan2(j - 16, (x - cx) / 1.7) * 6)) < 0.18) : lattice && u < half - 9 && j > 7 && j < 26) ? GOLD : j < 4 ? L.cloth : L.cloth, 12 + fold + (j < 3 ? 2 - j : 0), (band ? 0 : medal ? 0.02 : lattice ? -0.1 : -0.08) + (j < 3 ? 0.18 : 0) - j * 0.003);
  }
}

// ── What each trade cannot do without ─────────────────────────────────────────────────────────────────────────────

function guild(b: Bench): void {
  const { c, L, id, n, r } = b;
  // The town's oath over the keeper's head: cloth, and on it the thing itself.
  if (n !== 1) { drape(c, L.cloth, 172, 248, 60, 134, 7, { t: -0.1, seed: n + 2, folds: 5, hem: 8 }); for (const x of [173, 247]) for (let j = 0; j < 74; j++) c.over(x, 61 + j, GOLD, 13, -0.04); baulk(c, 166, 58, 254, 58, 3, 12, 0.08, OAK[id]); for (const x of [164, 256]) egg(c, BRASS, x, 58, 3.4, 3.4, 13, 1, 0.1); } else { baulk(c, 168, 57, 252, 57, 4, 12, 0.08, OAK[id]); limb(c, IRON, 210, 56, 2.4, 210, 66, 2.4, 12, { t: 0.06 }); }
  emblem(c, id, L, 210, n === 1 ? 98 : n === 0 ? 104 : 98, n === 1 ? 1.45 : n === 2 ? 1.18 : 1.05, 14);
  // The board of tasks: paper on paper, wax and nails.
  const w = OAK[id];
  for (let y = 88; y < 146; y++) for (let x = 288; x <= 376; x++) { const e = Math.min(x - 288, 376 - x, y - 88, 145 - y); c.put(x, y, w, e < 4 ? 11 : 6 - ((x - 288) % 11 === 0 ? 1 : 0) + c.rough(x * 2, y * 0.4, 6) * 0.6, e < 1 ? 0.16 : e < 4 ? 0.06 : -0.18); }
  for (const [x, y] of [[290, 90], [374, 90], [290, 143], [374, 143]]) egg(c, BRASS, x, y, 2, 2, 14, 1, 0.12);
  for (let k = 0; k < 9; k++) { const x = 295 + (k % 4) * 19 + Math.floor(r() * 5), y = 94 + Math.floor(k / 4) * 16 + Math.floor(r() * 5), pw = 13 + Math.floor(r() * 4), ph = 14 + Math.floor(r() * 6), tilt = (r() - 0.5) * 0.2; for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) { if (i + j < 2 || (pw - i + ph - j < 4)) continue; const Y = y + j + Math.round(i * tilt); if (Y > 141 || x + i > 371) continue; const line = j > 2 && j < ph - 4 && j % 3 === 0 && i > 1 && i < pw - 2 - ((j * 5 + k) % 4); c.put(x + i, Y, CREAM, 8 + k * 0.16, (k % 3 === 0 ? -0.12 : 0) - (line ? 0.34 : 0) + (j === 0 ? 0.08 : 0)); } egg(c, IRON, x + pw / 2, y + 1.4, 1.2, 1.2, 12, 1, 0.1); if (k % 2) egg(c, CLOTH, x + pw - 4, y + ph - 4, 2.2, 2.2, 10, 1, 0.08); }
  counter(b, 276, 378, 172); ledger(b, 304, 171); for (const [x, h] of [[338, 10], [344, 15], [350, 8]]) candle(b, x, 171, h, 15);
  for (let k = 0; k < 3; k++) { limb(c, CREAM, 360 + k * 5, 170, 1.6, 356 + k * 5, 158 - k, 1.4, 14, { t: 0.02 - k * 0.04 }); }
  // The rail the finished tasks are hung from, a lamp for each.
  baulk(c, 286, 56, 378, 56, 2.4, 11, 0.06, w);
  const total = n === 3 ? 9 : 3;
  for (let i = 0; i < total; i++) { const x = 332 + (i - (total - 1) / 2) * 9; chain(c, x, 58, 68, 12, 0.02); turned(c, BRASS, x, 69, [[1, 1, 1], [2, 2.6, 2]], 12, { t: 0 }); for (let j = 0; j < 7; j++) for (let k = -2; k <= 2; k++) c.put(x + k, 72 + j, Math.abs(k) === 2 || j === 6 ? BRASS : IRON, 13, Math.abs(k) === 2 || j === 6 ? 0 : -0.14); }
  // To the left, what the town's own have brought home.
  if (n === 0) { for (const [x, y, q] of [[42, 78, 0.44], [64, 92, 0.36]]) { egg(c, OAK[id], x, y, 12, 14, 9, 0.3, 0.06); emblem(c, id, L, x, y, q, 14); } for (let k = 0; k < 4; k++) limb(c, WOOD, 36 + k * 11, 172, 1.4, 40 + k * 8, 112, 1.2, 12, { t: 0.06 }); for (let k = 0; k < 4; k++) { const x = 40 + k * 8, y = 112; for (let j = 0; j < 11; j++) { const h = j < 7 ? j * 0.5 : (11 - j) * 0.9; for (let i = -h; i <= h; i++) c.put(x + i, y - 9 + j, IRON, 15, i < 0 ? 0.3 : 0.04); } } }
  if (n === 1) for (const [x, y, k] of [[38, 92, 0.52], [54, 112, 0.66], [70, 88, 0.44]]) { chain(c, x, 44, y - 18 * k, 12, 0.02); emblem(c, id, L, x, y, k, 13); }
  if (n === 2) { egg(c, L.roof, 53, 122, 19, 19, 9, 0.9, 0.04); for (let k = 0; k < 26; k++) { const a = r() * 6.28, d = Math.sqrt(r()) * 16; c.put(53 + Math.cos(a) * d, 122 + Math.sin(a) * d, GOLD, 30, 0.3); } hoop(c, 53, 122, 24, 9, 0.4, 24, BRASS, 2); hoop(c, 53, 122, 25, 25, 0, 22, BRASS, 1); limb(c, BRASS, 53, 146, 2.4, 53, 164, 3, 12, { t: 0.04 }); }
  if (n === 3) { for (const [x, y, h] of [[34, 164, 26], [40, 164, 36], [46, 164, 46], [53, 164, 54], [60, 164, 46], [66, 164, 36], [72, 164, 26]]) { limb(c, BRASS, x, y, 1.3, x, y - h, 1.2, 12, { t: 0.02 }); turned(c, BRASS, x, y - h - 2, [[2, 3, 2]], 13, { t: 0.12 }); candle(b, x, y - h - 2, 6, 14); } }
  counter(b, 30, 76, 166);
}

function smith(b: Bench): void {
  const { c, L, id, n, flames } = b;
  const s = L.stone, X = 330, fire = FIRE[id];
  const mouth = (sd: (x: number, y: number) => number, box: readonly [number, number, number, number], base: number) => { inside(sd, box, (x, y) => { const v = Math.hypot((x - X) / 40, (base - y) / 58); c.put(x, y, fire, -10 + c.rough(x, y, 9) * 4, 0.54 - v * 0.7 + Math.sin(x * 0.3 + c.rough(x, y, 26, 2) * 12) * 0.08 + c.rough(x * 1.4, y * 0.7, 20, 2) * 0.34); }); for (let k = 0; k < 20; k++) egg(c, k % 3 ? s : fire, X - 30 + ((k * 23) % 61), base - 2 - ((k * 7) % 3) * 3, 4, 3, -2, 1, k % 3 ? -0.24 : 0.2); flames.push([X, base - 8, 2]); };
  if (n === 0) {
    // A chimney of field stones up through the roof, a hart's horns for its mantel.
    for (let y = 0; y < FLOOR; y++) for (let x = 280; x <= 380; x++) { const half = y < 92 ? 26 + (y / 92) ** 2 * 18 : 48; if (Math.abs(x - X) <= half) c.put(x, y, s, 9, 0); }
    ashlar(c, s, 280, 0, 101, FLOOR, { high: [8, 14], long: [10, 20], z: 10, uneven: 2.2, seed: 71, worn: 0.6, when: (x, y) => Math.abs(x - X) <= (y < 92 ? 26 + (y / 92) ** 2 * 18 : 48) });
    const sd = segment(X, 142, 32, 26, 184); mouth(sd, [298, 114, 362, 184], 184);
    mould(c, s, sd, [298, 116, 362, 184], [{ from: 0, to: 3, z: 9, as: 'cove', t: 0.04 }, { from: 3, to: 10, z: 13, as: 'flat', t: 0.08 }], { stones: 13, cx: X, cy: 142, base: 184 });
    baulk(c, 274, 104, 386, 104, 5, 16, 0.1, OAK[id]); emblem(c, id, L, X, 80, 0.8, 18); for (const [x, h] of [[286, 9], [292, 13], [368, 12], [374, 7]]) candle(b, x, 99, h, 18);
  } else if (n === 1) {
    // The tide kiln: a ship's boiler stood on end, copper gone green, its fire the wrong colour.
    const cop = wash(BRASS, hex('#4a8a78'), 0.5);
    for (let y = 46; y < 186; y++) { const half = y < 66 ? 42 * Math.sqrt(1 - ((66 - y) / 20.5) ** 2) : 42; for (let x = Math.ceil(X - half); x <= X + half; x++) { const u = (x - X) / 43, seam = (y - 66) % 30 === 0, rivet = (y - 63) % 30 < 2 && (x - X + 100) % 8 < 2; c.put(x, y, cop, 6 + Math.sqrt(Math.max(0, 1 - u * u)) * 14 - (seam ? 1.2 : 0) + (rivet ? 1 : 0), -0.06 + c.rough(x, y, 22) * 0.3 - (seam ? 0.1 : 0) + (rivet ? 0.12 : 0)); } }
    const sd = (x: number, y: number) => Math.hypot(x - X, y - 146) - 27; mouth(sd, [303, 119, 357, 173], 170);
    for (let k = -2; k <= 2; k++) for (let y = 118; y < 174; y++) if (sd(X + k * 10, y) < 0) { c.put(X + k * 10, y, IRON, 14, 0.1); c.put(X + k * 10 + 1, y, IRON, 13, -0.14); }
    mould(c, BRASS, sd, [303, 119, 357, 173], [{ from: 0, to: 6, z: 19, as: 'roll', t: 0.04 }, { from: 6, to: 8, z: 19, as: 'flat', t: -0.08 }]); for (let a = 0; a < 6.28; a += 0.524) egg(c, IRON, X + Math.cos(a) * 30.4, 146 + Math.sin(a) * 30.4, 1.6, 1.6, 23, 1, 0.16);
    for (const d of [-1, 1]) { limb(c, cop, X + d * 26, 0, 6, X + d * 26, 52, 6, 8, { t: 0.02 }); limb(c, cop, X + d * 52, 96, 4.4, X + d * 52, 190, 4.4, 10, { t: 0 }); limb(c, cop, X + d * 52, 96, 4.4, X + d * 38, 84, 4.4, 10, { t: 0.02 }); for (const y of [20, 40]) turned(c, BRASS, X + d * 26, y, [[3, 8.4, 3]], 10, { t: 0.02 }); }
    for (let j = -11; j <= 11; j++) for (let i = -11; i <= 11; i++) { const d = Math.hypot(i, j); if (d < 11.4) c.put(X + i, 88 + j, d > 8.6 ? BRASS : CREAM, d > 8.6 ? 24 : 21, d > 8.6 ? 0.08 : (d > 6.4 && Math.abs(Math.sin(Math.atan2(j, i) * 6)) < 0.3 ? -0.4 : 0) + (Math.abs(i * 0.5 + j) < 0.8 && i < 1 ? -0.5 : 0)); }
    turned(c, IRON, X, 184, [[3, 50, 8], [5, 47, 6]], 6, { flat: true, t: 0.06 });
  } else if (n === 2) {
    // A crucible for falling things: a ball of night-iron held in three rings.
    ashlar(c, s, 282, 154, 97, 38, { high: [12, 13], long: [18, 28], z: 9, uneven: 0.6, seed: 73 }); turned(c, s, X, 150, [[3, 54, 8], [3, 51, 6]], 6, { flat: true, t: 0.1 });
    egg(c, IRON, X, 108, 40, 40, 6, 0.44, 0.02);
    const sd = (x: number, y: number) => Math.max(Math.hypot(x - X, y - 110) - 30, 98 - y - Math.abs(x - X) * 0.1); mouth(sd, [298, 96, 362, 142], 138);
    for (let a = 0; a <= 3.15; a += 0.02) egg(c, BRASS, X + Math.cos(a) * 31, 110 + Math.sin(a) * 31, 2, 2, 22, 1, 0.04); for (let x = X - 31; x <= X + 31; x++) for (let j = 0; j < 4; j++) c.put(x, 95 + j, BRASS, 25 - j, 0.16 - j * 0.1);
    hoop(c, X, 108, 49, 15, 0.42, 26, BRASS, 3); hoop(c, X, 108, 49, 15, -0.42, 26, BRASS, 3); hoop(c, X, 108, 47, 47, 0, 20, BRASS, 2);
    for (const q of [0.5, 2.2, 3.9, 5.4]) { egg(c, WHITE, X + Math.cos(q) * 47, 108 + Math.sin(q) * 47, 3.4, 3.4, 24, 1, 0.06); }
    limb(c, IRON, X, 0, 3, X, 62, 3, 12, { t: 0.04 }); turned(c, BRASS, X, 54, [[3, 5, 4], [4, 9, 6], [2, 7, 4]], 12, { t: 0.06 });
  } else {
    // The sun's own hearth: his face over it in gilt, and his rays for a hood.
    ashlar(c, s, 282, 92, 97, 100, { high: [9, 13], long: [14, 26], z: 9, uneven: 0.8, seed: 79, t: 0.03 });
    const sd = lancet(X, 146, 30, 186, 1); mouth(sd, [300, 114, 360, 186], 186);
    mould(c, s, sd, [300, 116, 360, 186], [{ from: 0, to: 3, z: 8, as: 'cove' }, { from: 3, to: 7, z: 13, as: 'roll', t: 0.08 }, { from: 7, to: 10, z: 12, as: 'flat', t: 0.04 }], { stones: 15, cx: X, cy: 146, base: 186 });
    for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832, L0 = k % 2 ? 40 : 52; for (let u = 20; u < L0; u += 0.5) { const wv = k % 2 ? Math.sin(u * 0.3) * 1.6 : 0, q = (1 - (u - 20) / (L0 - 20)) * 4; for (let v = -q; v <= q; v += 0.6) { const x = X + Math.cos(a) * u - Math.sin(a) * (v + wv), y = 70 + Math.sin(a) * u + Math.cos(a) * (v + wv); if (y < 116) c.over(x, y, BRASS, 15 - Math.abs(v) * 0.5, 0.06 + (v < 0 ? 0.08 : -0.06)); } } }
    egg(c, BRASS, X, 70, 22, 22, 16, 0.5, 0.06); for (const d of [-1, 1]) { egg(c, BRASS, X + d * 7.5, 66, 4.6, 2.8, 27, 0.7, 0.1); c.put(X + d * 7.5, 66, IRON, 30, -0.2); limb(c, BRASS, X + d * 3, 60, 1.2, X + d * 12, 60, 1, 27, { t: 0.14 }); egg(c, BRASS, X + d * 9, 76, 4, 3.4, 25, 0.8, 0.08); } limb(c, BRASS, X, 63, 1.4, X, 74, 2.2, 28, { t: 0.12 }); for (let i = -6; i <= 6; i++) c.put(X + i, 81 + Math.round((1 - (i / 6) ** 2) * 2), BRASS, 24, -0.4);
  }
  // Tools within reach, stock beneath them.
  const w = OAK[id];
  baulk(c, 28, 96, 80, 96, 2.6, 11, 0.08, w);
  [0, 1, 2, 3].forEach((k) => { const x = 34 + k * 13; limb(c, WOOD, x, 100, 1.4, x, 136, 1.2, 12, { t: 0.08 }); if (k === 0) { for (let j = 0; j < 9; j++) for (let i = -6; i <= 6; i++) c.put(x + i, 130 + j, IRON, 16 - (Math.abs(i) > 4 ? 1 : 0), j === 0 ? 0.26 : 0.02); } else if (k === 1) { for (const d of [-1, 1]) { limb(c, IRON, x, 116, 1.2, x + d * 4, 142, 1, 16, { t: 0.12 }); limb(c, IRON, x, 116, 1.2, x - d * 2.4, 104, 1, 16, { t: 0.08 }); } } else if (k === 2) { for (let j = 0; j < 14; j++) { const h = 5.4 * Math.sin(((j + 2) / 17) * 3.1); for (let i = -1; i <= h; i++) c.put(x + i, 126 + j, IRON, 16, i > h - 1.6 ? 0.32 : 0.02); } } else { for (let j = 0; j < 7; j++) for (let i = -4; i <= 4; i++) c.put(x + i, 131 + j, IRON, 16, j === 0 ? 0.24 : 0); limb(c, IRON, x + 4, 134, 1.4, x + 8, 134, 0.6, 16, { t: 0.1 }); } });
  counter(b, 28, 78, 160); for (let k = 0; k < 9; k++) { const row = k < 4 ? 0 : k < 7 ? 1 : 2, i = k < 4 ? k : k < 7 ? k - 4 : k - 7; for (let j = 0; j < 4; j++) for (let q = 0; q < 10 - (j ? 0 : 2); q++) c.put(34 + i * 11 + row * 5 + q + (j ? 0 : 1), 154 - row * 4 + j, n === 3 ? GOLD : n === 1 ? BRASS : IRON, 14 - j * 0.6, j === 0 ? 0.3 : 0.06 - (q > 7 ? 0.1 : 0)); }
  // The anvil, where the keeper's hammer comes down, and what lies on it.
  for (let i = 0; i < 15; i++) { const h = i < 5 ? 15 - i * 2 : i < 10 ? 6 : i - 3; for (let x = 241 - h; x <= 241 + h; x++) c.put(x, 177 + i, IRON, 18 - (Math.abs(x - 241) / h) * 2, i === 0 ? 0.42 : i === 1 ? 0.16 : 0.02 - i * 0.008); }
  for (let x = 229; x <= 245; x++) for (let j = 0; j < 2; j++) c.put(x, 175 + j, fire, 20, 0.5 - j * 0.12);
  for (const x of [174, 246]) { chain(c, x, 48, 92, 11, 0.02); lamp(b, x, 102, 13); }
}

function market(b: Bench): void {
  const { c, L, id, n } = b;
  const w = OAK[id];
  const jar = (x: number, y: number, k: number, rp: Ramp) => { const h = 13 + (k % 3) * 2; for (let j = 0; j < h; j++) { const v = j / h, half = v < 0.2 ? 2.4 : 2.2 + Math.sin(((v - 0.2) / 0.8) * 2.6) * 3; for (let i = -half; i <= half; i++) c.put(x + i, y - h + j, j < 2 ? CREAM : rp, 12 + Math.sqrt(Math.max(0, half * half - i * i)) * 0.8, (j < 2 ? 0 : 0.02) + (Math.round(i) === -1 ? 0.16 : 0)); } };
  const crystal = (x: number, y: number, k: number, rp: Ramp) => { for (const [dx, q] of [[-4, 0.62], [4, 0.55], [0, 1]]) { const h = (13 + (k % 3) * 2) * q; for (let j = 0; j < h; j++) { const half = Math.min(3, j * 0.9 + 0.3); for (let i = -half; i <= half; i++) c.over(x + dx + i, y - h + j, rp, 12 + q * 2, i < 0 ? 0.3 : -0.02); } } };
  const ware = (x: number, y: number, k: number) => {
    if (n === 0) { if (k % 4 === 0) jar(x, y, k, LEAF); else if (k % 4 === 1) { for (let j = 0; j < 7; j++) for (let i = -6; i <= 6; i++) c.put(x + i, y - 7 + j, w, 12 - (((i + j * 2) % 4) + 4) % 4 * 0.5, 0.1 - (((i + j * 2) % 4) + 4) % 4 * 0.06); for (let q = 0; q < 7; q++) egg(c, q % 2 ? PINE : LEAF, x - 5 + (q % 4) * 3.4, y - 9 - (q > 3 ? 3 : 0), 2.6, 2.4, 13, 1, 0.06); } else if (k % 4 === 2) { for (const [i, j] of [[-4, 3], [3, 3], [0, 8]]) { egg(c, w, x + i, y - j, 3.6, 3.4, 12, 0.6, 0.02); egg(c, CREAM, x + i, y - j, 2, 1.9, 14, 0.4, -0.04); } } else { egg(c, CREAM, x, y - 5, 6, 5, 11, 0.9, -0.1); limb(c, WOOD, x - 1, y - 10, 1.2, x + 1, y - 13, 1, 13, { t: 0 }); } }
    else if (n === 1) { if (k % 4 === 0) casks(c, x, y, 1, 6, 12); else if (k % 4 === 1) { egg(c, L.glass, x, y - 7, 6, 6.6, 11, 0.8, 0.02); for (const d of [-1, 0, 1]) limb(c, CREAM, x + d * 4, y - 13, 0.7, x + d * 3, y - 1, 0.7, 18, { t: -0.08 }); } else if (k % 4 === 2) { for (let j = 0; j < 5; j++) limb(c, CREAM, x - 6 + (j % 2), y - 1 - j * 2.3, 1.2, x + 6 - (j % 2), y - 1 - j * 2.3, 1.2, 12, { t: -0.1 + (j % 2) * 0.06 }); } else jar(x, y, k, L.glass); }
    else if (n === 2) { if (k % 3 === 0) crystal(x, y, k, k % 2 ? L.glass : MOONGLASS); else if (k % 3 === 1) { egg(c, L.roof, x, y - 8, 6, 6, 12, 0.9, 0.08); hoop(c, x, y - 8, 8, 2.6, 0.4, 16, BRASS); turned(c, BRASS, x, y - 2, [[2, 4, 2]], 12, { t: 0.06 }); } else jar(x, y, k, L.glass); }
    else if (k % 4 === 0) { candle({ ...b, flames: [] }, x - 3, y, 13); candle({ ...b, flames: [] }, x + 1, y, 9); candle({ ...b, flames: [] }, x + 5, y, 11); } else if (k % 4 === 1) { for (let j = 0; j < 4; j++) for (let i = -6 + j; i <= 6 - j; i++) for (let q = 0; q < 3; q++) c.put(x + i, y - 3 - j * 3 + q, GOLD, 13 - q * 0.5, q === 0 ? 0.24 : 0); } else if (k % 4 === 2) { egg(c, BRASS, x, y - 8, 6, 5, 12, 0.6, 0.06); turned(c, BRASS, x, y - 4, [[2, 1.4, 1], [2, 4, 2]], 12, { t: 0.06 }); } else jar(x, y, k, L.glass);
  };
  for (const [x0, x1] of [[28, 78], [278, 384]]) {
    for (let y = 80; y < 166; y++) for (let x = x0; x <= x1; x++) c.put(x, y, w, 3 - ((x - x0) % 12 === 0 ? 1 : 0), -0.3);
    for (let row = 0; row < 3; row++) { const y = 106 + row * 27; let k = row * 5 + (x0 > 99 ? 2 : 0); for (let x = x0 + 12; x < x1 - 7; x += 16) ware(x, y, k++); for (let x = x0 - 2; x <= x1 + 2; x++) for (let j = 0; j < 4; j++) c.put(x, y + j, w, 15 - j, 0.16 - j * 0.08); }
    for (const x of [x0 - 2, x1 - 1]) for (let y = 74; y < FLOOR; y++) for (let i = 0; i < 4; i++) c.put(x + i, y, w, 16 - (i === 3 ? 1 : 0), i === 0 ? 0.14 : i === 3 ? -0.12 : 0.02);
    turned(c, w, (x0 + x1) / 2, 72, [[2, (x1 - x0) / 2 + 6, 6], [3, (x1 - x0) / 2 + 4, 4]], 12, { flat: true, t: 0.1 });
    counter(b, x0, x1, 166, 12);
  }
  // Canvas over the keeper, in the town's stripes, patched.
  for (let x = 148; x <= 272; x++) { const u = (x - 148) / 124, stripe = Math.floor((x - 148) / 13.8) % 2, i = ((x - 148) % 13.8) / 13.8, len = 24 + Math.sin(i * Math.PI) * 7; for (let j = 0; j < len; j++) { const sag = Math.sin(u * Math.PI) * 3; c.put(x, 60 + j + sag, stripe ? L.canvas : CREAM, 18 + Math.sin(i * Math.PI) * 2 + (j / len) * 3, (stripe ? 0 : -0.12) - (j > len - 3 ? 0.12 : 0) + (j < 2 ? 0.08 : 0) - j * 0.002); } egg(c, GOLD, x, 60 + len + Math.sin(u * Math.PI) * 3, 0.8, 0.8, 20, 1, -0.02); }
  baulk(c, 144, 58, 276, 58, 2.6, 22, 0.08, w); for (const x of [146, 274]) limb(c, IRON, x, 44, 1.2, x, 58, 1.2, 16, { t: 0.02 });
  for (const x of [168, 252]) { chain(c, x, 88, 112, 16, 0.02); lamp(b, x, 122, 17); }
  // The scales, and small things nobody has come for yet.
  counter(b, 236, 296, 176, 18); limb(c, BRASS, 262, 174, 2.4, 262, 140, 1.4, 24, { t: 0.04 }); turned(c, BRASS, 262, 172, [[2, 5, 3], [2, 7, 4]], 22, { t: 0.06 }); limb(c, BRASS, 246, 141, 1.2, 278, 139, 1.2, 26, { t: 0.14 }); egg(c, BRASS, 262, 138, 2.6, 2.6, 26, 1, 0.12);
  for (const [x, y] of [[246, 142], [278, 140]]) { for (const d of [-1, 1]) limb(c, BRASS, x, y, 0.6, x + d * 7, y + 17, 0.6, 25, { t: 0.02 }); for (let i = -8; i <= 8; i++) for (let j = 0; j < 4 - Math.abs(i) * 0.4; j++) c.put(x + i, y + 17 + j, BRASS, 26, 0.12 - j * 0.1); } for (let k = 0; k < 3; k++) egg(c, GOLD, 243 + k * 3, 157, 1.6, 1.4, 27, 1, 0.16);
  for (let k = 0; k < 5; k++) egg(c, k % 2 ? L.canvas : GOLD, 274 + k * 4.6, 172 - (k % 2), 2.8, 2.8, 24, 1, 0.04);
  candle(b, 293, 174, 9, 24);
}

function archive(b: Bench): void {
  const { c, L, id, n, r } = b;
  bookcase(b, 28, 77, n === 1 ? 82 : 62); bookcase(b, 274, 326, n === 1 ? 78 : 60); bookcase(b, 331, 384, n === 1 ? 88 : 72);
  // Over the keeper, what the town's scholars have never agreed about.
  const X = 210, Y = 100, R = 42;
  if (n === 1) {
    for (const d of [-1, 1]) chain(c, X + d * 26, 46, 74, 14, 0.02);
    for (let y = 72; y < 134; y++) { const v = (y - 103) / 31, half = 31 * Math.sqrt(Math.max(0, 1 - v * v * 0.72)); for (let x = Math.ceil(X - half); x <= X + half; x++) { const u = (x - X) / half, step = Math.abs(((Math.abs(v) * 5) % 1) - 0.5); c.put(x, y, L.glass, 14 + Math.sqrt(Math.max(0, 1 - u * u)) * 9 - step * 2.4, 0.16 - Math.hypot(u * 0.8, v) * 0.3 + (step < 0.12 ? 0.12 : 0)); } }
    for (const y of [70, 101, 133]) { const half = y === 101 ? 33 : 24; turned(c, BRASS, X, y, [[4, half, 6]], 16, { t: 0.04 }); } for (const u of [-0.7, 0, 0.7]) for (let y = 72; y < 134; y++) { const v = (y - 103) / 31; c.over(X + u * 31 * Math.sqrt(Math.max(0, 1 - v * v * 0.72)), y, BRASS, 26, 0.02); }
    turned(c, BRASS, X, 62, [[4, 5, 3], [4, 14, 5]], 14, { t: 0.06 }); b.flames.push([X, 104, 1]);
  } else {
    const face = (x: number, y: number) => Math.hypot(x - X, y - Y) - R;
    inside(face, [X - R, Y - R, X + R, Y + R], (x, y, d) => {
      const q = Math.hypot(x - X, y - Y), a = Math.atan2(y - Y, x - X);
      if (n === 0) { const leaf = Math.abs(Math.sin(a * 6)) * 0.6 + 0.4, vein = Math.abs((((a / 6.2832) * 12 + 12) % 1) - 0.5) * q * 0.5 < 0.7 || Math.abs(q - 14) < 0.8 || Math.abs(q - 29 * leaf - 4) < 0.9; c.put(x, y, vein ? IRON : q < 14 ? SKY.hartgate : LEAF, vein ? 4 : 1, vein ? 0 : 0.26 - q * 0.006 + (((Math.floor((a / 6.2832) * 24 + 24) * 7 + Math.floor(q / 9) * 5) % 5) - 2) * 0.06); }
      else if (n === 2) { c.put(x, y, L.roof, 1 + d * -0.05, -0.2 + c.rough(x, y, 20, 2) * 0.3); if (Math.abs(q - 34) < 0.7 || Math.abs(q - 24) < 0.7) c.put(x, y, GOLD, 5, 0.06); if (q > 35 && Math.abs((((a / 6.2832) * 24 + 24) % 1) - 0.5) * q * 0.26 > q * 0.13 - 0.7) c.put(x, y, GOLD, 5, 0.02); }
      else { const ray = Math.abs((((a / 6.2832) * 16 + 16) % 1) - 0.5) * q * 0.39 < 0.8, ringed = Math.abs(q - 16) < 0.9 || Math.abs(q - 31) < 0.8; c.put(x, y, ray && q > 16 || ringed ? IRON : q < 16 ? SKY.vigil : L.glass, ray && q > 16 || ringed ? 4 : 1, ray && q > 16 || ringed ? 0 : q < 16 ? 0.44 : 0.3 - (q - 16) * 0.012 - ((Math.floor((a / 6.2832) * 16 + 16) % 2) ? 0.14 : 0)); }
    });
    if (n === 2) { for (let k = 0; k < 40; k++) { const a = r() * 6.28, q = Math.sqrt(r()) * 32; c.put(X + Math.cos(a) * q, Y + Math.sin(a) * q, WHITE, 6, 0.2); } egg(c, WHITE, X - 3, Y, 13, 13, 6, 0.5, 0); egg(c, L.roof, X + 4, Y - 4, 11, 11, 14, 0.1, -0.24); hoop(c, X, Y, 50, 12, 0.34, 18, BRASS, 2); for (const [a, q] of [[0.7, 29], [2.4, 24], [4.1, 34]]) egg(c, [LEAF, MOONGLASS, GOLD][Math.floor(a)% 3], X + Math.cos(a) * q, Y + Math.sin(a) * q, 3, 3, 10, 1, 0.1); }
    mould(c, n === 0 ? OAK[id] : n === 2 ? BRASS : L.stone, face, [X - R, Y - R, X + R, Y + R], [{ from: 0, to: 3, z: 6, as: 'cove' }, { from: 3, to: 7, z: 11, as: 'roll', t: 0.06 }, { from: 7, to: 10, z: 9, as: 'flat', t: 0.02 }], n === 3 ? { stones: 25, cx: X, cy: Y + 60 } : {});
    if (n === 0) for (let a = 0; a < 6.28; a += 0.785) egg(c, BRASS, X + Math.cos(a) * (R + 5), Y + Math.sin(a) * (R + 5), 2.4, 2.4, 15, 1, 0.12);
  }
  counter(b, 238, 332, 172, 13); ledger(b, 270, 171, 20); for (const [x, h] of [[300, 12], [306, 8], [311, 15]]) candle(b, x, 171, h, 19);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 15 - k; i++) for (let j = 0; j < 3; j++) c.put(316 + (k % 2) + i, 168 - k * 3 + j, [CLOTH, L.roof, PINE, L.cloth][k], 20 - j * 0.4, j === 0 ? 0.14 : -0.04);
  // A ladder on its rail, left where somebody stopped.
  for (const x of [58, 70]) limb(c, OAK[id], x + 6, 76, 1.5, x, 190, 1.5, 20, { t: 0.1 }); for (let y = 86; y < 188; y += 12) { const q = (190 - y) / 114 * 6; limb(c, OAK[id], 58 + q, y, 1.2, 70 + q, y, 1.2, 20, { t: 0.14 }); }
}

const TRADES: Readonly<Record<Service, (b: Bench) => void>> = { guild, smith, market, archive };
export function shop(home: Haven, service: Service): Shop {
  const n = TOWNS.indexOf(home), k = Object.keys(TRADES).indexOf(service);
  const c = new Carving(W, H, 900 + n * 10 + k);
  const b: Bench = { c, L: LOOKS[home], id: home, n, r: rng(9000 + n * 100 + k), flames: [] };
  shell(b);
  if (service !== 'archive') window(b, 210, 150, 28, 86);
  window(b, 120, 131, 15, 46);
  floor(b);
  doorOut(b);
  TRADES[service](b);
  for (const x of POSTS.slice(1)) if (!(service === 'smith' && x === 391) && !(service === 'archive' && x > 260) && !(service === 'market' && x > 260)) { limb(c, IRON, x, 128, 1.4, x, 122, 1.4, 18, { t: 0.04 }); lamp(b, x, 138, 18); }
  for (const [x, h] of [[90, 8], [95, 12], [150, 9], [155, 6]]) candle(b, x, FLOOR - 1, h, 14);
  // Every flame lays its light on the wall by it; the corners and the rafters keep the dark.
  const near = (x: number, y: number) => { let f = 0; for (const [a, d, kind] of b.flames) { const R = kind === 2 ? 104 : kind === 1 ? 52 : 30; f = Math.max(f, (1 - Math.hypot(x - a, y - d) / R) * (kind === 2 ? 1 : kind === 1 ? 0.75 : 0.6)); } return Math.max(0, f); };
  const day = (x: number, y: number) => Math.max(0, 1 - Math.hypot((x - 210) / 62, (y - 160) / 60));
  const img = c.lit({ base: 0.46, gain: 0.46, cast: 0.26, grain: 0.1, seed: 31 + n, add: (x, y) => near(x, y) * 0.22 + day(x, y) * 0.1 - 0.07 - Math.max(0, 1 - y / 60) * 0.18 - Math.max(0, 1 - Math.min(x, W - x) / 30) ** 1.5 * 0.62 - Math.max(0, (y - 200) / 40) * 0.14, warm: (x, y) => near(x, y) * 0.8, warmth: hex(service === 'smith' ? ['#e0702c', '#3aa88a', '#8a62d0', '#eaa038'][n] : '#d88436') });
  return { img, flames: b.flames };
}
const TOWNS = ['hartgate', 'lastbell', 'meridian', 'vigil'] as const;
export const SHOPS: readonly string[] = TOWNS.flatMap((h) => Object.keys(TRADES).map((s) => `${h}.${s}`));
export const paintShop = (id: string): Shop => { const [h, s] = id.split('.'); return shop(h as Haven, s as Service); };
/** The sixteen on one sheet, a town to a row, each picture a pixel from the next. */
export function shopSheet(paint: (id: string) => Shop): { img: Pixmap; at: Record<string, [number, number]>; flames: Record<string, Flame[]> } {
  const img = new Pixmap(4 * (W + 1), 4 * (H + 1)), at: Record<string, [number, number]> = {}, flames: Record<string, Flame[]> = {};
  SHOPS.forEach((id, i) => { const s = paint(id); at[id] = [(i % 4) * (W + 1), Math.floor(i / 4) * (H + 1)]; img.blit(s.img, ...at[id]); flames[id] = s.flames; });
  return { img, at, flames };
}
