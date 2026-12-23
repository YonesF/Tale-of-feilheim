/**
 * The four havens on the road (T-170): lodge, smithy, market and archive, cut four times over in each town's own
 * stone, roof and glass, and crowned with what that town swears by: the white hart, the bell, the orrery, the glass.
 * Every front keeps the doors, the flues and the lamp shelf where src/game/world/haven-art.ts has always had them.
 */
import { hex } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { buttress, doorway, lit, slates } from './houses.ts';
import { banner, chain, frieze, moss, streaks } from './ornament.ts';
import { piece, type Prop } from './props.ts';
import { BONE, CLOTH, EMBERGLASS, GOLD, IRON, STONE, WOOD } from './ramps.ts';

export type Haven = 'hartgate' | 'lastbell' | 'meridian' | 'vigil';
export interface Look { stone: Ramp; roof: Ramp; glass: Ramp; cloth: Ramp; canvas: Ramp; seed: number; moss: number }
export const BRASS = ramp('1e110c 3c2315 653c1e 91602c bb8a40 deb562 f6dc96 fff8d4');
export const CREAM = ramp('2b1e1c 4c3830 755a48 a08064 c8a882 e4cca4 f6e8c8 fffaea');
export const WHITE = ramp('2a2028 4e4048 7c6c70 a89a98 cec2ba e8e0d6 f8f4ec ffffff');
export const LOOKS: Readonly<Record<Haven, Look>> = {
  hartgate: { stone: ramp('0d0a12 1a131c 2a1f2a 3e2e38 564248 71595a 917774 b8a092'), roof: ramp('12080e 26101a 411a25 622833 863b3d a9564a c97e63 eab48e'), glass: EMBERGLASS, cloth: CLOTH, canvas: CLOTH, seed: 0, moss: 0.05 },
  lastbell: { stone: ramp('080d14 0f1922 182833 243a46 35505c 4b6b74 6b8f92 9cbcb6'), roof: ramp('06110f 0b1f1d 12332f 1c4a43 2a655a 418376 66a694 a0d2bc'), glass: ramp('08201e 0f3a36 1a5f56 2c8a7a 4cb8a0 86dcc2 c4f4e0 f4fff8'), cloth: ramp('071413 0e2926 17423c 246055 398272 5aa892 8accb4 c4ecda'), canvas: ramp('071413 0e2926 17423c 246055 398272 5aa892 8accb4 c4ecda'), seed: 40, moss: 0.3 },
  meridian: { stone: ramp('0b0a18 151329 221f3e 322e58 474274 625c94 8781b4 b9b4da'), roof: ramp('0a0a20 121438 1e2156 2e3377 444c9a 6470bc 919cd8 c8d0f2'), glass: ramp('150e2a 291a50 45307e 6a4eae 9674d4 bf9ff0 e2ccff fbf4ff'), cloth: ramp('0f0c26 1c1846 302a6c 4a4296 6a62ba 928cd8 bebaf0 e8e6ff'), canvas: ramp('0f0c26 1c1846 302a6c 4a4296 6a62ba 928cd8 bebaf0 e8e6ff'), seed: 80, moss: -0.06 },
  vigil: { stone: ramp('110b10 20151a 332329 4b353a 684b4a 896760 b08c7c dabba2'), roof: ramp('170a0d 301218 4e1d20 722e28 984a34 bc7044 dc9e62 f8d498'), glass: ramp('2a1408 4e280c 7c4614 aa6c20 d49838 f0c060 ffe4a0 fffbe0'), cloth: ramp('1a080a 360e12 5c181a 862824 ac4030 cc6444 e6946a fccca0'), canvas: ramp('1a080a 360e12 5c181a 862824 ac4030 cc6444 e6946a fccca0'), seed: 120, moss: -0.1 },
};

/** A steep hipped roof, its eaves kicked out, brass along the edges and a finial. */
function spire(c: Carving, L: Look, cx: number, top: number, half: number, base: number, z: number, curve = 1.25): void {
  const h = base - top;
  const w = (y: number) => 1 + Math.max(0, (y - top) / h) ** curve * half;
  slates(c, L.roof, (x, y) => Math.max(Math.abs(x - cx) - w(y), y - base, top - y), [cx - half - 2, top, cx + half + 2, base], z, { row: h > 34 ? 5 : 4, wide: h > 34 ? 6 : 5, round: (x, y) => Math.sqrt(Math.max(0, 1 - ((x - cx) / (w(y) + 1)) ** 2)) * half * 0.3 - half * 0.2 });
  for (let y = top; y <= base; y++) for (const d of [-1, 1]) c.put(cx + d * w(y), y, BRASS, z + 3, (y - top) % 7 === 0 ? 0.24 : d < 0 ? 0.06 : -0.16);
  turned(c, BRASS, cx, base, [[1, half + 3, 5], [2, half + 2, 4]], z, { flat: true, t: 0.02 });
  turned(c, BRASS, cx, top - 8, [[5, 0.6, 1], [2, 1.8, 2], [2, 1.2, 1.4]], z, { t: 0.1 });
}
/** A pair of leaves of canvas or slate cannot say it: a dome ribbed in brass. */
function dome(c: Carving, L: Look, cx: number, base: number, rad: number, z: number, cut = 0): void {
  for (let y = base - rad; y <= base; y++) {
    const j = base - y;
    const w = Math.sqrt(Math.max(0, rad * rad - j * j));
    for (let x = Math.ceil(cx - w); x <= cx + w; x++) {
      const u = (x - cx) / (w + 0.4);
      const lon = Math.asin(u) / (Math.PI / 2);
      const rib = Math.abs(((((lon * 3.5 + 0.5) % 1) + 1) % 1) - 0.5) * w > w * 0.455;
      const pan = j % 7 === 0;
      c.put(x, y, rib ? BRASS : L.roof, z + Math.sqrt(Math.max(0, 1 - ((x - cx) / rad) ** 2 - (j / rad) ** 2)) * rad * 0.42 + (rib ? 1 : pan ? -0.6 : 0), rib ? -0.02 : (pan ? -0.12 : 0.02) + cut);
    }
  }
  turned(c, BRASS, cx, base, [[2, rad + 2, 5], [2, rad + 1, 4]], z, { flat: true, t: 0.04 });
}
/** A ring of brass seen at a slant. */
export function hoop(c: Carving, cx: number, cy: number, a: number, b: number, turn: number, z: number, r: Ramp = BRASS, thick = 1): void {
  for (let k = 0; k < 420; k++) {
    const q = (k / 420) * Math.PI * 2;
    const dx = Math.cos(q) * a, dy = Math.sin(q) * b;
    const x = cx + dx * Math.cos(turn) - dy * Math.sin(turn), y = cy + dy * Math.cos(turn) + dx * Math.sin(turn);
    const front = Math.sin(q) > 0;
    for (let i = 0; i < thick; i++) c.over(Math.round(x), Math.round(y) + i, r, z + (front ? 4 : -1), front ? 0.2 : -0.04);
  }
}
function wing(c: Carving, x: number, y: number, d: number, k: number, z: number): void {
  // Nine flight feathers lapping one another, the topmost longest and furthest back; short ones over their roots.
  const fan = (n: number, long: number, less: number, thick: number, up: number, zz: number) => {
    for (let i = 0; i < n; i++) {
      const a = -1.02 + i * 0.085; const L = (long - i * less) * k;
      const x0 = x + d * (4 + i * 0.3) * k, y0 = y + (up + i * 2.3) * k;
      const mx = x0 + d * Math.cos(a + 0.34) * L * 0.5, my = y0 + Math.sin(a + 0.34) * L * 0.5;
      const x1 = x0 + d * Math.cos(a) * L, y1 = y0 + Math.sin(a) * L;
      limb(c, BRASS, x0, y0, thick * k, mx, my, thick * 1.1 * k, zz + i * 0.9, { t: 0.02 });
      limb(c, BRASS, mx, my, thick * 1.1 * k, x1, y1, thick * 0.45 * k, zz + i * 0.9, { t: 0.08 });
    }
  };
  fan(9, 45, 3, 3.1, -9, z); fan(6, 24, 2.2, 2.6, -6, z + 9);
}
/** What the town swears by, `k` of its full size. */
export function emblem(c: Carving, id: Haven, L: Look, x: number, y: number, k: number, z: number): void {
  if (id === 'hartgate') {
    for (const d of [-1, 1]) {
      let [px, py] = [x + d * 5 * k, y - 8 * k];
      for (let i = 1; i <= 9; i++) { const v = i / 9; const X = x + d * (5 + Math.sin(v * 1.5) * 25) * k, Y = y - (8 + v * 7 + v * v * 21) * k; limb(c, WHITE, px, py, (2.4 - v * 1.4) * k, X, Y, (2.3 - v * 1.4) * k, z + 4, { t: 0.02 }); [px, py] = [X, Y]; if (i % 2 === 0) limb(c, WHITE, X, Y, 1.3 * k, X - d * 2 * k, Y - (12 - i * 0.4) * k, 0.5, z + 4, { t: 0.06 }); }
      limb(c, WHITE, x + d * 5 * k, y - 4 * k, 2.6 * k, x + d * 14 * k, y - 7 * k, 1 * k, z + 4, { t: -0.04 });
    }
    for (let j = 0; j < 27 * k; j++) { const v = j / (27 * k); const w = (v < 0.35 ? 7.4 - v * 3 : 6.4 - (v - 0.35) * 5.4) * k; for (let i = -Math.floor(w); i <= w; i++) c.put(x + i, y - 8 * k + j, WHITE, z + 9 - (i / w) ** 2 * 3 - v * 2, 0.08 - (v > 0.9 ? 0.2 : 0)); }
    for (const d of [-1, 1]) { egg(c, STONE.pit, x + d * 4.2 * k, y + 1 * k, 1.8 * k, 2.4 * k, z + 6, 0.3, -0.4); c.put(x + d * 4.2 * k, y + 1 * k, EMBERGLASS, z + 9, 0.3); for (let j = 0; j < 4 * k; j++) c.put(x + d * 1.4 * k, y + 13 * k + j, STONE.pit, z + 6, -0.4); }
    egg(c, GOLD, x, y - 4 * k, 2 * k, 2.4 * k, z + 10, 1, 0.2);
  } else if (id === 'lastbell') {
    for (let j = 0; j < 36 * k; j++) { const v = j / (36 * k); const w = (v < 0.2 ? 5 + v * 32 : 11.4 + ((v - 0.2) / 0.8) ** 3.4 * 9) * k; for (let i = -Math.floor(w); i <= w; i++) { const u = i / (w + 0.4); const band = [0.24, 0.3, 0.76, 0.82].some((q) => Math.abs(v - q) < 0.02); c.put(x + i, y - 18 * k + j, BRASS, z + Math.sqrt(1 - u * u) * 8 * k + (band ? 1 : 0), (band ? 0.1 : -0.1) - (v > 0.95 ? 0.14 : 0) + (Math.abs(u + 0.42) < 0.1 ? 0.16 : 0)); } }
    // The crack it was cut free with.
    for (let j = 0, q = 5; j < 17 * k; j++) { q += (j * 7) % 3 - 1; c.put(x + q * k, y + 17 * k - j, STONE.pit, z + 4, -0.4); }
    limb(c, BRASS, x, y + 17 * k, 1.4 * k, x, y + 21 * k, 3 * k, z + 2, { t: 0.02 });
    limb(c, WOOD, x - 14 * k, y - 22 * k, 2.4 * k, x + 14 * k, y - 22 * k, 2.4 * k, z + 4, { t: 0.1 }); limb(c, IRON, x, y - 24 * k, 1.6 * k, x, y - 17 * k, 1.6 * k, z + 6, { t: 0.1 });
  } else if (id === 'meridian') {
    egg(c, L.glass, x, y, 9 * k, 9 * k, z + 2, 1, 0.2);
    for (const [a, b, q] of [[27, 27, 0], [25, 8, 0.5], [25, 8, -0.62], [25, 5, 1.57]] as const) hoop(c, x, y, a * k, b * k, q, z + 4, BRASS, k > 0.8 ? 2 : 1);
    for (const q of [0.6, 2.4, 4.4]) egg(c, WHITE, x + Math.cos(q) * 22 * k, y + Math.sin(q) * 14 * k, 2.2 * k, 2.2 * k, z + 12, 1.4, 0.06);
    limb(c, BRASS, x - 17 * k, y + 21 * k, 0.8, x + 17 * k, y - 21 * k, 0.8, z + 5, { t: 0.16 });
  } else {
    for (const d of [-1, 1]) wing(c, x, y - 2 * k, d, k, z);
    for (let j = -17 * k; j <= 17 * k; j++) { const v = Math.abs(j) / (17 * k); const w = (1.4 + v ** 1.3 * 9) * k; for (let i = -Math.floor(w); i <= w; i++) { const sand = j > 0 ? j > 9 * k - Math.abs(i) * 0.3 || Math.abs(i) < 1 : j > -9 * k; c.put(x + i, y + j, sand ? L.glass : WHITE, z + 9 + Math.sqrt(Math.max(0, 1 - (i / (w + 0.4)) ** 2)) * 3, sand ? 0.16 : -0.28); } }
    for (const d of [-1, 1]) { turned(c, BRASS, x, Math.round(y + d * 19 * k) - 1, [[2, 12 * k, 4], [2, 10 * k, 3]], z + 9, { flat: true, t: 0.08 }); limb(c, BRASS, x + d * 10 * k, y - 18 * k, 1.1 * k, x + d * 10 * k, y + 18 * k, 1.1 * k, z + 14, { t: 0.08 }); }
  }
}
const flag = (c: Carving, L: Look, x: number, y: number, h: number, z: number, seed: number) => banner(c, x - 5, y, 11, h, z, { r: L.cloth, torn: 0.1, seed: 5 + seed, device: 'flame' });
const finish = (c: Carving, L: Look, seed: number) => { streaks(c, 2, c.w - 2, 20, c.h - 8, Math.round(c.w / 7), seed, 0.08); if (L.moss > 0) moss(c, 0, c.w, c.h - 50, c.h, L.moss); };
/** A narrow tower with a lit slit, a spire and the town's colours. */
function turret(c: Carving, L: Look, cx: number, b: number, half: number, h: number, sp: number, z: number, seed: number): void {
  ashlar(c, L.stone, cx - half, b - h, half * 2 + 1, h + 1, { z, high: [6, 9], long: [8, 14], seed: seed + L.seed, worn: 0.3 });
  for (let y = b - h; y <= b; y++) for (let x = cx - half; x <= cx + half; x++) c.nudge(x, y, Math.sqrt(1 - ((x - cx) / (half + 0.6)) ** 2) * 4 - 3, 0);
  turned(c, L.stone, cx, b - h, [[2, half + 2.4, 3], [2, half + 1.4, 2]], z, { flat: true, t: 0.06 });
  spire(c, L, cx, b - h - sp, half + 4, b - h, z);
  lit(c, L.stone, cx, b - h + 24, 2.6, b - h + 13, z + 1, L.glass, 0.34);
}

/** The lodge, 144 wide: its lamp shelf runs 54 to 66 above the ground, and stays bare for the lamps. */
const lodge = (id: Haven, L: Look): Prop => ({ name: `town.${id}.guild`, img: piece(144, 178, 501 + L.seed, (c, cx, b) => {
  const s = L.stone;
  for (const d of [-1, 1]) turret(c, L, cx + d * 53, b, 11, id === 'lastbell' ? 92 : 74, id === 'meridian' ? 42 : 33, -2, 3 + d);
  if (id === 'lastbell') {
    // An open belfry, the sky behind the bell.
    for (const d of [-1, 1]) { ashlar(c, s, cx + d * 33 - 6, b - 138, 13, 66, { z: 0, high: [6, 9], long: [7, 12], seed: 31 + d }); turned(c, s, cx + d * 33, b - 138, [[2, 9, 3], [2, 8, 2]], 0, { flat: true, t: 0.06 }); }
    for (let x = cx - 28; x <= cx + 28; x++) { const v = Math.abs(x - cx) / 28; for (let j = 0; j < 4 + v ** 3 * 14; j++) c.put(x, b - 136 + j, s, 1, j < 2 ? 0.06 : -0.1); }
    spire(c, L, cx, b - 169, 44, b - 138, 2, 0.9);
    emblem(c, id, L, cx, b - 104, 1, 0);
  } else if (id === 'meridian') {
    dome(c, L, cx, b - 78, 43, 0);
    emblem(c, id, L, cx, b - 108, 1, 14);
  } else if (id === 'vigil') {
    for (const d of [-1, 1]) spire(c, L, cx + d * 29, b - 128, 19, b - 78, 0);
    spire(c, L, cx, b - 166, 28, b - 78, 3, 1.1);
    emblem(c, id, L, cx, b - 103, 1, 8);
  } else {
    spire(c, L, cx, b - 140, 52, b - 78, 1, 1.15);
    emblem(c, id, L, cx, b - 101, 1, 8);
  }
  ashlar(c, s, cx - 45, b - 77, 91, 78, { z: 0, high: [7, 11], long: [11, 21], seed: 17 + L.seed, worn: 0.4 });
  turned(c, s, cx, b - 78, [[2, 48, 4], [3, 46, 3]], 0, { flat: true, t: 0.06 });
  // The lamp shelf: a long dark niche under its own moulding.
  for (let y = b - 68; y <= b - 53; y++) for (let x = cx - 37; x <= cx + 37; x++) { const e = Math.min(x - cx + 37, cx + 37 - x, y - b + 68, b - 53 - y); c.put(x, y, s, e < 1 ? 2.4 : -3, e < 1 ? 0.06 : -0.26); }
  turned(c, WOOD, cx, b - 53, [[2, 40, 4], [2, 38, 3]], 0, { flat: true, t: 0.12 });
  frieze(c, s, cx - 45, cx + 46, b - 49, 0.4, 12 + L.seed);
  for (const d of [-1, 1]) { lit(c, s, cx + d * 33, b - 11, 4, b - 26, 0, L.glass, 0.32); buttress(c, s, cx + d * 45, b - 62, b, 3.4, 1); flag(c, L, cx + d * 53, b - 42, 27, 3, d); }
  doorway(c, s, cx, b, 12, b - 25, 1);
  finish(c, L, 5 + L.seed);
}, { ink: false }) });

/** The smithy, 132 wide: three flues in steps at its right hand, the hearth open under them. */
const smithy = (id: Haven, L: Look): Prop => ({ name: `town.${id}.smith`, img: piece(132, 142, 531 + L.seed, (c, cx, b) => {
  const s = L.stone;
  const n = L.seed / 40;
  for (let i = 0; i < 3; i++) {
    const x = cx + 19 + i * 15, y = b - 119 + ((i + n) % 3) * 16;
    ashlar(c, s, x - 6, y, 13, b - 54 - y, { z: -1 + i * 0.4, high: [4, 6], long: [5, 8], seed: 41 + i });
    for (let j = 0; j < 14; j++) for (let q = -6; q <= 6; q++) c.nudge(x + q, y + j, 0, -0.26 + j * 0.018);
    turned(c, s, x, y - 2, [[2, 8.4, 3], [2, 7.4, 2]], 0, { flat: true, t: -0.02 }); turned(c, IRON, x, y + 11, [[2, 7.4, 2]], 0, { flat: true, t: 0.12 });
    for (let q = -4; q <= 4; q++) c.put(x + q, y - 2, EMBERGLASS, 3, 0.1 - Math.abs(q) * 0.05);
  }
  if (id === 'meridian') dome(c, L, cx - 16, b - 56, 42, 1);
  else if (id === 'lastbell') {
    // The hull of a ferry, keel up, for a roof.
    for (let x = cx - 62; x <= cx + 30; x++) { const u = (x - cx + 16) / 46; const top = b - 84 - (u ** 4) * -0 - Math.abs(u) ** 3.4 * 22; for (let y = Math.round(top); y < b - 55; y++) { const j = y - Math.round(top); c.put(x, y, j < 2 ? BRASS : WOOD, 2 + (j < 2 ? 2 : (j % 6) * 0.24), j < 2 ? 0.1 : (j % 6 === 0 ? -0.24 : 0.12) + c.rough(x * 0.5, y * 3, 4) * 0.12); } }
    for (const x of [-46, -16, 14]) limb(c, WOOD, cx + x, b - 56, 1.6, cx - 16 + (x + 16) * 0.9, b - 80, 1.4, 5, { t: 0.06 });
  } else spire(c, L, cx - 18, b - 106, 45, b - 56, 1, 1.2);
  ashlar(c, s, cx - 56, b - 55, 113, 56, { z: 0, high: [7, 10], long: [11, 20], seed: 23 + L.seed, worn: 0.5, uneven: 1.1 });
  turned(c, WOOD, cx, b - 57, [[2, 60, 5], [3, 58, 4]], 0, { flat: true, t: 0.1 });
  // The anvil in its chains, over the forge's left side.
  const ax = cx - 18, ay = b - 82;
  for (const d of [-1, 1]) chain(c, ax + d * 15, ay - 16, ay, 9, 0.1);
  for (let j = 0; j < 20; j++) { const w = j < 6 ? 20 - j * 1.6 : j < 13 ? 7 - Math.sin(((j - 6) / 7) * Math.PI) * 2 : 7 + (j - 13) * 1.4; for (let i = -Math.floor(w); i <= w + (j < 4 ? 4 - j : 0); i++) c.put(ax + i, ay + j, IRON, 12 - Math.abs(i) * 0.12, j === 0 ? 0.42 : j < 3 ? 0.12 : -0.02); }
  if (id === 'vigil') for (const d of [-1, 1]) wing(c, ax + d * 4, ay + 1, d, 0.72, 5);
  // The hearth.
  const hx = cx + 29;
  const sd = lancet(hx, b - 28, 13, b, 1.08);
  inside(sd, [hx - 13, b - 44, hx + 13, b], (x, y) => { const bar = (Math.round(x - hx) + 60) % 6 === 0; c.put(x, y, bar && y < b - 12 ? IRON : EMBERGLASS, bar ? -1 : -5, bar && y < b - 12 ? -0.1 : 0.3 - Math.hypot((x - hx) * 0.8, (y - b + 8) * 0.8) * 0.024); });
  mould(c, s, sd, [hx - 13, b - 44, hx + 13, b], [{ from: 0, to: 2, z: -1, as: 'cove', t: 0.08 }, { from: 2, to: 6.6, z: 1.6, as: 'flat', t: 0.04 }, { from: 6.6, to: 8, z: 2, as: 'roll' }], { stones: 15, cx: hx, cy: b - 28, base: b });
  doorway(c, s, cx - 0, b, 9, b - 21, 1);
  // Cordwood and an ingot rack.
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) { const x = cx - 50 + i * 6 + r * 3, y = b - 3 - r * 5; egg(c, WOOD, x, y, 2.9, 2.7, 5, 1, 0.16); c.put(x, y, WOOD, 6, -0.1); }
  flag(c, L, cx + 50, b - 47, 22, 3, 2);
  lit(c, s, cx - 34, b - 30, 4, b - 42, 0, L.glass, 0.34);
  finish(c, L, 14 + L.seed);
}, { ink: false, warm: (x, y) => Math.max(0, 1 - Math.hypot(x - 95, (y - 126) * 1.1) / 46) * 0.8, warmth: hex('#c8602a') }) });

/** The market, 116 wide: a great striped cloth hung from a mast, and the counters under its hem. */
const market = (id: Haven, L: Look): Prop => ({ name: `town.${id}.market`, img: piece(116, 138, 561 + L.seed, (c, cx, b, r) => {
  const s = L.stone;
  ashlar(c, s, cx - 40, b - 52, 81, 53, { z: -3, high: [7, 10], long: [11, 20], seed: 61 + L.seed });
  for (let y = b - 52; y < b - 36; y++) for (let x = cx - 40; x <= cx + 40; x++) c.nudge(x, y, 0, -0.3 + (y - b + 52) * 0.016);
  for (const d of [-1, 1]) for (const x of [44, 18]) limb(c, WOOD, cx + d * x, b, 2.2, cx + d * x, b - 50, 1.8, 2, { t: 0.12 });
  // Counters, and what is for sale.
  for (const d of [-1, 1]) {
    const x0 = d < 0 ? cx - 44 : cx + 15;
    for (let y = b - 15; y <= b; y++) for (let x = x0; x < x0 + 30; x++) { const q = (x - x0) % 7; c.put(x, y, WOOD, y < b - 12 ? 7 : 5 - (q === 0 ? 1.6 : 0), y === b - 15 ? 0.4 : q === 0 ? -0.1 : 0.1 + (((x - x0) / 7) | 0) * 0.03); }
    for (let i = 0; i < 6; i++) { const m = [L.glass, GOLD, L.cloth, BONE][Math.floor(r() * 4)]; egg(c, m, x0 + 3 + i * 5, b - 17 - (i % 2), 2.3, 2.2, 8, 1.4, 0.08); }
    for (let i = 0; i < 4; i++) { const x = x0 + 5 + i * 6; for (let j = 0; j < 4 + (i % 2) * 3; j++) c.put(x, b - 43 + j, IRON, 1, 0); egg(c, i % 2 ? L.glass : CREAM, x, b - 36 + (i % 2) * 3, 2, 2.8, 2, 1.2, 0.06); }
  }
  // The cloth: gathered at the mast, its folds deepening as it falls.
  const top = b - 98, hem = b - 47;
  const half = (v: number) => 9 + 43 * v ** 1.55;
  for (let y = top; y <= hem + 7; y++) {
    const v = Math.min(1, (y - top) / (hem - top));
    const w = half(v);
    for (let x = Math.ceil(cx - w); x <= cx + w; x++) {
      const u = (x - cx) / w;
      const k = (Math.asin(Math.max(-1, Math.min(1, u))) / Math.PI + 0.5) * 11;
      const f = k - Math.floor(k);
      if (y > hem - 1 && y - hem > Math.sqrt(Math.max(0, 1 - (f * 2 - 1) ** 2)) * 6.6) continue;
      const drop = y >= hem;
      const m = Math.floor(k) % 2 ? L.canvas : CREAM;
      c.put(x, y, m, 6 + Math.sin(f * Math.PI) * 3.4 + (drop ? 1.6 : 0) - Math.abs(u) * 2, (m === CREAM ? -0.12 : 0) + (y === hem ? -0.2 : drop ? -0.04 : -v * 0.06) - (y < top + 5 ? 0.14 : 0) + c.rough(x, y, 7) * 0.05);
    }
  }
  turned(c, BRASS, cx, top - 3, [[2, 10, 3], [2, 9, 2]], 7, { t: 0.08 });
  if (id === 'lastbell') {
    for (let j = 0; j < 9; j++) for (let i = -21 + j * 1.2; i <= 21 - j * 1.2; i++) c.put(cx + i, top - 9 + j, WOOD, 6 - Math.abs(i) * 0.1, j < 2 ? 0.26 : j % 3 === 0 ? -0.1 : 0.06);
    limb(c, WOOD, cx, top - 8, 1.5, cx, top - 38, 1.1, 6, { t: 0.06 });
    for (let j = 0; j < 25; j++) for (let i = 2; i < 3 + j * 0.92 + Math.sin(j * 0.2) * 2; i++) c.put(cx + i, top - 36 + j, CREAM, 4 + Math.sin(i * 0.3) * 1.4, j % 8 === 7 ? -0.2 : -0.02);
    for (let j = 6; j < 25; j++) for (let i = 2; i < 2 + j * 0.44; i++) c.put(cx - i, top - 34 + j, L.canvas, 4, 0.08);
  } else if (id === 'meridian') {
    egg(c, L.roof, cx, top - 15, 11, 11, 4, 1, 0.12); hoop(c, cx, top - 15, 20, 6, -0.45, 10, BRASS, 2);
    for (let y = -10; y <= 10; y += 4) for (let i = -10; i <= 10; i++) if (Math.hypot(i, y) < 10) c.nudge(cx + i, top - 15 + y, 0, 0.1);
  } else for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) { const d = Math.hypot(x, y); const e = Math.hypot(x - 5.4, y + 3.6); if (d < 14 && e > 11.4) c.put(cx + x, top - 16 + y, BRASS, 6 + Math.min(14 - d, e - 11.4) * 0.8, 0.08); else if (e < 2.6) c.put(cx + x, top - 16 + y, L.glass, 6, 0.4 - e * 0.1); }
  doorway(c, s, cx, b, 9, b - 21, 0);
}, { ink: false }) });

/** The archive, 116 wide: a rose of the town's own glass between two turrets. */
const archive = (id: Haven, L: Look): Prop => ({ name: `town.${id}.archive`, img: piece(116, 186, 591 + L.seed, (c, cx, b) => {
  const s = L.stone;
  for (const d of [-1, 1]) turret(c, L, cx + d * 40, b, 9, 62, 40, -1, 70 + d);
  if (id === 'lastbell') {
    spire(c, L, cx, b - 136, 44, b - 80, 0, 0.9);
    ashlar(c, s, cx - 15, b - 140, 31, 34, { z: 3, high: [6, 9], long: [8, 14], seed: 81 });
    for (const x of [-9, 0, 9]) lit(c, s, cx + x, b - 117, 2.6, b - 128, 4, L.glass, 0.4);
    turned(c, s, cx, b - 113, [[2, 21, 9], [2, 19, 8], [2, 17, 7]], 0, { flat: true, t: 0.08 });
    spire(c, L, cx, b - 172, 27, b - 140, 5, 1.2);
  } else if (id === 'meridian') {
    for (const d of [-1, 1]) { ashlar(c, s, cx + d * 24 - 8, b - 92, 17, 30, { z: -1, seed: 83, high: [6, 9], long: [7, 12] }); spire(c, L, cx + d * 24, b - 146, 13, b - 90, 0); lit(c, s, cx + d * 24, b - 78, 2.2, b - 86, 0, L.glass, 0.34); }
    spire(c, L, cx, b - 126, 30, b - 80, 2, 1.15); hoop(c, cx, b - 128, 26, 8, 0.3, 8, WHITE, 1);
  } else spire(c, L, cx, b - 143, 49, b - 80, 1, 1.12);
  ashlar(c, s, cx - 38, b - 80, 77, 81, { z: 0, high: [7, 11], long: [11, 20], seed: 27 + L.seed, worn: 0.4 });
  // The rose.
  const wy = b - 78, R = 18;
  for (let y = wy - R - 7; y <= wy + R + 7; y++) for (let x = cx - R - 7; x <= cx + R + 7; x++) {
    const d = Math.hypot(x - cx, y - wy), a = Math.atan2(y - wy, x - cx);
    if (d > R + 6) continue;
    if (d > R) { c.put(x, y, d > R + 4 ? BRASS : s, 6 + Math.sin(((d - R) / 6) * Math.PI) * 2.6, 0.04); continue; }
    const g = Math.abs((((a / Math.PI / 2) * 8 + 16.5) % 1) - 0.5) * 2;
    const petal = Math.abs(Math.hypot(d - R * 0.54, g * d * 0.36) - R * 0.36);
    const lead = petal < 0.8 || Math.abs(d - 4.4) < 0.7 || (d > 4.4 && g > 1 - 1.4 / d);
    c.put(x, y, lead ? s : (Math.floor((a / Math.PI / 2) * 8 + 16.5) % 2 && petal > 1.6 && d > R * 0.7) ? L.cloth : L.glass, lead ? 6 : 2, lead ? 0.02 : 0.26 - d * 0.012);
  }
  frieze(c, s, cx - 37, cx + 38, b - 50, 0.6, 22 + L.seed);
  for (const d of [-1, 1]) {
    lit(c, s, cx + d * 25, b - 9, 3.4, b - 28, 0, L.glass, 0.32);
    // Books, in stacks taller than the people who bring them.
    for (let k = 0; k < 5; k++) for (let i = 0; i < 11 - (k % 3); i++) for (let j = 0; j < 3; j++) c.put(cx + d * 33 - 5 + i + ((k * 5) % 3), b - 1 - k * 3 - j, [L.cloth, GOLD, L.roof, BONE, WOOD][k], 6, j === 2 ? 0.14 : j === 0 ? -0.1 : 0);
    buttress(c, s, cx + d * 38, b - 58, b, 2.6, 1);
  }
  doorway(c, s, cx, b, 12, b - 25, 1);
  finish(c, L, 8 + L.seed);
}, { ink: false }) });

/** The arch over the road at each end: the way itself is left open for whatever light the town puts in it. */
const roadArch = (id: Haven, L: Look): Prop => ({ name: `town.${id}.arch`, img: piece(68, 92, 621 + L.seed, (c, cx, b) => {
  const s = L.stone;
  const sd = lancet(cx, b - 46, 15, b, 1.05);
  ashlar(c, s, cx - 25, b - 58, 51, 59, { z: 0, high: [6, 9], long: [8, 14], seed: 91 + L.seed, worn: 0.5, when: (x, y) => sd(x, y) > 0 });
  for (let y = b - 74; y < b - 57; y++) { const h = (y - b + 74) * 1.45; for (let x = Math.ceil(cx - h); x <= cx + h; x++) if (sd(x, y) > 0) c.put(x, y, s, 2 + (h - Math.abs(x - cx) < 2 ? 1.6 : 0), h - Math.abs(x - cx) < 2 ? 0.1 : -0.04); }
  mould(c, s, sd, [cx - 15, b - 64, cx + 15, b], [{ from: 0, to: 2, z: 1, as: 'cove', t: -0.1 }, { from: 2, to: 6, z: 3, as: 'flat', t: 0.06 }, { from: 6, to: 7.4, z: 3.4, as: 'roll' }], { stones: 13, cx, cy: b - 46, base: b });
  for (const d of [-1, 1]) buttress(c, s, cx + d * 26, b - 54, b, 3.6, 2);
  egg(c, L.glass, cx, b - 69, 3, 3.6, 6, 1, 0.3); turned(c, BRASS, cx, b - 83, [[6, 0.7, 1], [2, 2.4, 2], [2, 1.6, 1]], 3, { t: 0.1 });
  finish(c, L, 9 + L.seed);
}, { ink: false }) });

export function town(id: string): Prop[] {
  const h = id as Haven;
  const L = LOOKS[h];
  return [lodge(h, L), smithy(h, L), market(h, L), archive(h, L), roadArch(h, L)];
}
export const TOWNS = Object.keys(LOOKS);
export const allTowns = (): Prop[] => TOWNS.flatMap(town);
