/** The ways down from the road (T-170): each delve is entered through something that could belong to no other. */
import { hex, type Color } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { chain, knight, longBone, moss, roots, skull, streaks } from './ornament.ts';
import { foliage, LEAVES } from './grove.ts';
import { piece, type Prop } from './props.ts';
import { GOLD, IRON, STONE, WOOD } from './ramps.ts';
import { wash } from './walls.ts';

const BRICK = ramp('10080a 220f0f 3b1a16 57291f 75402d 935a40 b17c5a cea37c');
const TURF = ramp('0c1213 17201c 25332a 384a38 4f6547 6d8258 93a26f bcc48f');
const REDTURF = ramp('150b0d 26110f 421b17 612821 81392b a4523a c57650 e2a071');
const VIOLET = ramp('120d20 21173a 372760 553f8c 7a62b6 a48fd8 cfc2f0 f1ebff');
const glow = (hue: string): Ramp => { const h = hex(hue); const at = (k: number): Color => { const f = (s: number) => { const v = (h >>> s) & 255; return Math.round(k < 0.7 ? (v * k) / 0.7 : v + (255 - v) * ((k - 0.7) / 0.3) * 0.7); }; return ((f(24) << 24) | (f(16) << 16) | (f(8) << 8) | 255) >>> 0; }; return [0.04, 0.12, 0.24, 0.4, 0.58, 0.74, 0.88, 1].map(at); };

/** The dark inside with its stair, and the delve's own light at the foot of it. */
function throat(c: Carving, s: Ramp, hue: string, cx: number, base: number, half: number, spring: number, k = 1.15): (x: number, y: number) => number {
  const g = glow(hue);
  const sd = lancet(cx, spring, half, base, k);
  const top = spring - half * 1.5;
  inside(sd, [cx - half, top, cx + half, base], (x, y) => c.put(x, y, g, -14, -0.5 + Math.max(0, 0.62 - Math.hypot((x - cx) / (half * 1.05), (y - base + (base - spring) * 0.42) / ((base - spring) * 0.8 + 4)) * 0.56)));
  for (let n = 0; n < 7; n++) {
    const y = base - n * 4, w = half - 1 - n * 1.5;
    for (let x = Math.ceil(cx - w); x <= cx + w; x++) { if (sd(x, y) >= 0) continue; c.put(x, y, s, -3 - n * 1.4, 0.1 - n * 0.045 - Math.abs(x - cx) / half * 0.08); c.put(x, y + 1, s, -4 - n * 1.4, -0.2 - n * 0.03); c.put(x, y + 2, g, -8, -0.3 + n * 0.05); }
  }
  return sd;
}
/** Blades along a line. */
function blades(c: Carving, r: Ramp, at: (x: number) => number, x0: number, x1: number, n: number, tall: number, z: number, rand: () => number): void {
  for (let k = 0; k < n; k++) { const x = x0 + rand() * (x1 - x0), h = 2 + rand() ** 2 * tall, lean = (rand() - 0.5) * 0.9; for (let j = 0; j < h; j++) c.put(x + lean * j, at(x) + 1 - j, r, z, (j / h) * 0.34 - 0.06); }
}
const rubble = (c: Carving, r: Ramp, b: number, spots: ReadonlyArray<readonly [number, number]>) => { for (const [x, R] of spots) egg(c, r, x, b - R * 0.4, R, R * 0.72, 10, 0.8, 0.04); };

type Draw = (c: Carving, cx: number, b: number, r: () => number) => void;
const MOUTHS: Readonly<Record<string, Draw>> = {
  // A drowned farmhouse's cellar: its hatch in the bank, doors thrown wide, turf over all.
  cellar: (c, cx, b, r) => {
    const s = wash(STONE.cinder, hex('#8a6a4c'), 0.34);
    const top = (x: number) => b - 74 + ((x - cx) / 50) ** 2 * 34 + c.rough(x, 4, 14, 2) * 5;
    for (let x = cx - 56; x <= cx + 56; x++) for (let y = Math.floor(top(x)); y <= b; y++) c.put(x, y, STONE.pit, 2 + c.rough(x, y, 9, 2) * 5, -0.12);
    ashlar(c, s, cx - 34, b - 58, 68, 59, { z: 5, high: [6, 10], long: [9, 18], seed: 21, uneven: 1.4, worn: 0.7 });
    const sd = throat(c, s, '#c98a4a', cx, b, 19, b - 26, 1.02);
    mould(c, s, sd, [cx - 19, b - 50, cx + 19, b], [{ from: 0, to: 6, z: 8, as: 'flat', t: 0.04 }], { stones: 13, cx, cy: b - 26, base: b });
    for (const d of [-1, 1]) for (let j = 0; j < 42; j++) for (let i = 0; i < 15; i++) { const x = cx + d * (21 + i), y = b - 41 + j + Math.round(i * 0.5); if (y > b) continue; const board = i % 5 === 0; c.put(x, y, WOOD, 14 - i * 0.16 - (board ? 1.4 : 0), 0.08 - (board ? 0.2 : 0) + (d < 0 ? 0.05 : -0.05)); if (j === 7 || j === 31) c.put(x, y, IRON, 15.4, 0.16); }
    limb(c, WOOD, cx - 40, b - 57, 3.4, cx + 40, b - 56, 3.4, 9, { t: 0.06 });
    blades(c, REDTURF, top, cx - 56, cx + 56, 420, 8, 9, r);
    for (let x = cx - 55; x <= cx + 55; x++) for (let j = 0; j < 3 + c.rough(x, 9, 5) * 6; j++) c.put(x, top(x) + j, REDTURF, 7 - j * 0.5, 0.02 - j * 0.04);
    chain(c, cx + 34, b - 54, b - 46, 12, 0.1);
    for (let j = 0; j < 8; j++) for (let i = -3; i <= 3; i++) c.put(cx + 34 + i, b - 46 + j, Math.abs(i) === 3 || j === 0 || j === 7 ? IRON : glow('#ffb458'), 14, Math.abs(i) === 3 || j === 0 || j === 7 ? 0.1 : 0.42);
    for (const [x, R] of [[cx - 49, 8], [cx - 38, 7]]) { egg(c, WOOD, x, b - R, R, R, 13, 0.6, 0.06); for (const q of [0.55, 0.9]) for (let a = 0; a < 6.3; a += 0.1) c.put(x + Math.cos(a) * R * q, b - R + Math.sin(a) * R * q, q > 0.8 ? IRON : WOOD, 17, q > 0.8 ? 0.12 : -0.2); }
    roots(c, WOOD, cx - 20, b - 70, 30, 9, 5, 1.6);
  },
  // The barrow of the nine: a green hill, and three stones that were standing before there were kings.
  barrow: (c, cx, b, r) => {
    const s = wash(STONE.oath, hex('#6f8f7c'), 0.4);
    const top = (x: number) => b - Math.sqrt(Math.max(0, 1 - ((x - cx) / 62) ** 2)) * 74 + c.rough(x, 4, 18, 2) * 5;
    for (let x = cx - 61; x <= cx + 61; x++) for (let y = Math.floor(top(x)); y <= b; y++) c.put(x, y, TURF, (1 - ((x - cx) / 62) ** 2) * 9 + c.rough(x, y, 10, 2) * 5, -0.18 + Math.max(0, 1 - (y - top(x)) / 22) * 0.16);
    // Turf in tussocks, and the outline of the hill in long grass.
    for (let k = 0; k < 34; k++) { const x = cx + (r() - 0.5) * 112, y = top(x) + 5 + r() * 48; for (let q = -5; q <= 5; q++) { const h = 6 - Math.abs(q) * 0.7; for (let j = 0; j < h; j++) c.put(x + q + q * j * 0.12, y - j, TURF, 11 + j * 0.2, j / h * 0.3 - 0.1); } }
    blades(c, TURF, (x) => top(x) + 1, cx - 60, cx + 60, 330, 8, 10, r);
    const sd = throat(c, s, '#7fc09a', cx, b, 17, b - 40, 0.62);
    void sd;
    const stone = (x: number, y0: number, y1: number, half: number, lean: number) => { for (let y = y0; y <= y1; y++) { const v = (y - y0) / (y1 - y0); const w = half * (0.86 + 0.2 * Math.sin(v * 2.6 + x)) - (v < 0.07 ? (0.07 - v) * 40 : 0); for (let i = Math.ceil(-w); i <= w; i++) c.put(x + i + lean * (y1 - y), y, s, 12 + Math.sqrt(Math.max(0, 1 - (i / (w + 0.6)) ** 2)) * 6 + c.rough(x + i, y, 8, 3) * 4, c.rough(x + i, y, 20) * 0.12); } };
    stone(cx - 24, b - 58, b, 9, 0.02); stone(cx + 24, b - 56, b, 8.4, -0.03);
    for (let x = cx - 40; x <= cx + 40; x++) { const u = (x - cx) / 41, t0 = b - 73 + u * 3 + c.rough(x, 2, 12, 2) * 4, t1 = b - 56 + u * 2; for (let y = Math.floor(t0); y <= t1; y++) c.put(x, y, s, 16 + Math.sqrt(Math.max(0, 1 - u * u)) * 2 - Math.abs(y - (t0 + t1) / 2) * 0.3 + c.rough(x, y, 8, 3) * 4, 0.04 + c.rough(x, y, 20) * 0.1); }
    // The spiral cut in the capstone, and cup marks.
    for (let a = 0; a < 13; a += 0.12) for (const [X, q] of [[cx - 9, 1], [cx + 9, -1]]) { c.put(X + Math.cos(a * q) * a * 0.5, b - 64 + Math.sin(a * q) * a * 0.42, s, 13, -0.24); }
    for (const [x, h, w] of [[cx - 52, 22, 5], [cx + 49, 27, 5], [cx + 60, 15, 3]]) stone(x, b - h, b, w, x < cx ? 0.12 : -0.08);
    moss(c, cx - 42, cx + 42, b - 74, b, 0.34); skull(c, cx - 15, b - 7, 18, r, 0); longBone(c, cx + 6, b - 3, 11, 18, 0.1);
  },
  // The Foundry's chimney still draws. Nobody has fed it in three hundred years.
  foundry: (c, cx, b, r) => {
    for (let y = b - 109; y < b - 40; y++) { const v = (y - b + 109) / 69, w = 9 + v * 4; for (let i = Math.ceil(-w); i <= w; i++) { const k = Math.floor((y + 300) / 5), j = (y + 300) % 5 === 4 || (i + 40 + (k % 2) * 4) % 8 === 0; c.put(cx + 28 + i, y, BRICK, 3 + Math.sqrt(1 - (i / (w + 0.6)) ** 2) * 7 - (j ? 1.2 : 0), 0.02 - (j ? 0.12 : 0) - (y < b - 103 ? 0.14 : 0)); } }
    turned(c, BRICK, cx + 28, b - 107, [[3, 12, 3], [3, 11, 2]], 9, { t: 0.06 }); for (const y of [b - 90, b - 66]) turned(c, IRON, cx + 28, y, [[3, 12, 2]], 10, { t: 0.06 });
    ashlar(c, BRICK, cx - 46, b - 60, 92, 61, { z: 4, high: [5, 5], long: [8, 11], seed: 33, uneven: 0.4, worn: 0.4 });
    for (const d of [-1, 1]) for (let y = b - 64; y <= b; y++) { const w = 8 + (y > b - 26 ? 2 : 0); for (let i = -w; i <= w; i++) c.put(cx + d * 44 + i, y, STONE.cinder, 10 + (y > b - 26 ? 2 : 0) - ((y + 200) % 10 === 0 || (i + 60) % 9 === 0 ? 1.4 : 0) + c.rough(cx + i, y, 6), 0.02); }
    turned(c, STONE.cinder, cx, b - 66, [[3, 56, 7], [3, 53, 5]], 6, { flat: true, t: 0.12 });
    const sd = throat(c, BRICK, '#ff8a3c', cx, b, 22, b - 24, 1.0);
    mould(c, STONE.cinder, sd, [cx - 22, b - 50, cx + 22, b], [{ from: 0, to: 2, z: 8, as: 'cove', t: 0.2 }, { from: 2, to: 8, z: 11, as: 'flat', t: 0.06 }], { stones: 15, cx, cy: b - 24, base: b });
    // The door, hauled up on its chains.
    for (let y = b - 62; y < b - 36; y++) for (let x = cx - 18; x <= cx + 18; x++) if (sd(x, y) < 0) c.put(x, y, IRON, 4 + ((x - cx + 60) % 9 === 0 ? 1.6 : 0), (x - cx + 60) % 9 === 4 && (y - b + 60) % 6 === 2 ? 0.34 : 0.02);
    for (const d of [-1, 1]) chain(c, cx + d * 12, b - 82, b - 44, 14, 0.08);
    limb(c, IRON, cx - 40, b - 84, 2.4, cx + 18, b - 84, 2.4, 13, { t: 0.08 });
    for (let a = 0; a < 6.283; a += 0.02) for (let q = 8; q < 14; q++) { if (q > 11.5 && Math.floor(a / 0.392) % 2) continue; c.put(cx - 38 + Math.cos(a) * q, b - 84 + Math.sin(a) * q, IRON, 15 - Math.abs(q - 10) * 0.3, 0.06); }
    for (let k = 0; k < 4; k++) limb(c, IRON, cx - 38, b - 84, 1.4, cx - 38 + Math.cos(k * 1.57 + 0.4) * 9, b - 84 + Math.sin(k * 1.57 + 0.4) * 9, 1.4, 14, { t: 0.04 });
    rubble(c, STONE.cinder, b, [[cx - 57, 6], [cx - 50, 4], [cx + 57, 5]]); streaks(c, cx - 46, cx + 46, b - 60, b, 14, 7, 0.14);
    void r;
  },
  // The Undercrown's own porch: a queen's door, and her guards still at it.
  undercrown: (c, cx, b) => {
    const s = wash(STONE.oath, hex('#8474b8'), 0.36);
    ashlar(c, s, cx - 40, b - 62, 80, 63, { z: 2, high: [8, 12], long: [12, 22], seed: 43, worn: 0.4 });
    for (let y = b - 100; y < b - 58; y++) { const w = ((y - b + 100) / 42) * 40; for (let x = Math.ceil(cx - w); x <= cx + w; x++) c.put(x, y, s, 2 + (Math.abs(x - cx) > w - 4 ? 4 : 0) + c.rough(x, y, 7), Math.abs(x - cx) > w - 4 ? 0.12 : -0.04); for (const d of [-1, 1]) if ((b - y) % 8 === 0) egg(c, s, cx + d * (w + 1), y, 2.4, 2, 7, 1, 0.12); }
    const sd = throat(c, s, '#a48cf0', cx, b, 17, b - 40, 1.35);
    mould(c, s, sd, [cx - 17, b - 70, cx + 17, b], [{ from: 0, to: 2, z: 4, as: 'cove' }, { from: 2, to: 5, z: 7, as: 'roll', t: 0.05 }, { from: 5, to: 7, z: 4, as: 'cove', t: -0.08 }, { from: 7, to: 10.6, z: 9, as: 'roll', t: 0.07 }], { stones: 19, cx, cy: b - 40, base: b });
    for (let a = 0; a < 6.283; a += 0.03) for (let q = 0; q < 6; q++) c.put(cx + Math.cos(a) * q, b - 76 + Math.sin(a) * q, q > 4 ? s : VIOLET, q > 4 ? 9 : 3, q > 4 ? 0.1 : 0.2 - q * 0.03);
    // Her crown for a finial.
    turned(c, s, cx, b - 103, [[2, 4, 4], [3, 2, 3]], 7, { t: 0.08 }); turned(c, GOLD, cx, b - 105, [[3, 8, 4]], 8, { t: 0.08 }); for (const i of [-8, -4, 0, 4, 8]) { limb(c, GOLD, cx + i * 0.9, b - 105, 1, cx + i, b - 110 - (i === 0 ? 2 : 0), 0.7, 10, { t: 0.14 }); }
    for (const d of [-1, 1]) { const x = cx + d * 46; for (let y = b - 70; y <= b; y++) for (let i = -9; i <= 9; i++) c.put(x + i, y, s, 6 - ((y + 300) % 12 === 0 ? 1.2 : 0) + c.rough(x + i, y, 6), 0.02); turned(c, s, x, b - 74, [[2, 12, 5], [2, 10, 4]], 5, { flat: true, t: 0.1 }); for (let j = 0; j < 26; j++) { const w = 7 * (1 - j / 26); for (let i = Math.ceil(-w); i <= w; i++) c.put(x + i, b - 75 - j, s, 9 - Math.abs(i), i > 0 ? -0.06 : 0.06); if (j % 6 === 2) for (const q of [-1, 1]) egg(c, s, x + q * (w + 1), b - 75 - j, 1.6, 1.4, 9, 1, 0.12); } knight(c, s, x, b - 6, 50, 10, { t: 0.05, headless: d > 0 }); turned(c, s, x, b - 6, [[2, 11, 6], [5, 10, 5]], 6, { flat: true, t: 0.08 }); }
    streaks(c, cx - 50, cx + 50, b - 98, b, 16, 9, 0.1);
  },
  // An oubliette needs no door. Someone made it one, from outside.
  oubliette: (c, cx, b, r) => {
    const s = wash(STONE.pit, hex('#a4794f'), 0.24);
    const top = (x: number) => b - 96 + Math.max(0, (x - cx + 6) * 0.5) + c.rough(x, 3, 7, 2) * 11;
    for (let x = cx - 44; x <= cx + 44; x++) for (let y = Math.floor(top(x)); y <= b; y++) { const w = 40 + Math.max(0, y - b + 22) * 0.22, u = (x - cx) / (w + 0.5); if (Math.abs(u) >= 1) continue; const row = Math.floor((y + 400) / 9), j = (y + 400) % 9 === 8, around = Math.asin(u) * 40 + (row % 2) * 7 + 200, v = Math.floor(around) % 14 === 0; c.put(x, y, s, Math.sqrt(1 - u * u) * 22 - 14 - (j || v ? 1.4 : 0) + c.rough(x, y, 6, 2) * 2, (((Math.floor(around / 14) * 5 + row * 7) % 7) - 3) * 0.02 - (j || v ? 0.1 : 0)); }
    turned(c, s, cx, b - 60, [[3, 43, 5], [2, 41, 4]], 6, { t: 0.08 });
    for (const x of [cx - 24, cx + 20]) for (let j = 0; j < 13; j++) for (let i = -1; i <= 1; i++) c.put(x + i, b - 82 + j, STONE.pit, -8, -0.5);
    const sd = throat(c, s, '#d8955c', cx, b, 15, b - 22, 1.0);
    mould(c, s, sd, [cx - 15, b - 42, cx + 15, b], [{ from: 0, to: 7, z: 10, as: 'flat', t: 0.06 }], { stones: 13, cx, cy: b - 22, base: b });
    for (let i = -2; i <= 2; i++) { limb(c, IRON, cx + i * 6, b - 40, 1.1, cx + i * 6, b - 17, 1, 9, { t: 0.1 }); limb(c, IRON, cx + i * 6, b - 17, 1, cx + i * 6, b - 13, 0.3, 9, { t: 0.2 }); } for (const y of [b - 32, b - 23]) limb(c, IRON, cx - 14, y, 1, cx + 14, y, 1, 10, { t: 0.1 });
    // The cage on its beam.
    limb(c, WOOD, cx + 26, b - 76, 2.4, cx + 62, b - 82, 2, 14, { t: 0.06 }); chain(c, cx + 56, b - 80, b - 62, 14, 0.06);
    for (let a = -1.5; a <= 1.5; a += 0.5) limb(c, IRON, cx + 56, b - 62, 0.8, cx + 56 + Math.sin(a) * 7, b - 54, 0.8, 14, { t: 0.08 }); for (let a = -1.5; a <= 1.5; a += 0.5) limb(c, IRON, cx + 56 + Math.sin(a) * 7, b - 54, 0.8, cx + 56 + Math.sin(a) * 6, b - 34, 0.8, 14, { t: 0.08 }); for (const y of [b - 54, b - 44, b - 34]) limb(c, IRON, cx + 49, y, 0.9, cx + 63, y, 0.9, 15, { t: 0.14 });
    skull(c, cx + 53, b - 42, 13, r, 0); longBone(c, cx + 51, b - 37, 9, 13, 0.1);
    rubble(c, s, b, [[cx - 54, 7], [cx - 46, 5], [cx + 49, 6], [cx + 58, 4]]); moss(c, cx - 44, cx + 44, b - 40, b, 0.2);
  },
  // Something grew here over a grave, and went down after it.
  rootvault: (c, cx, b, r) => {
    const BARK = ramp('0c070b 1b1016 302029 4a3440 67505a 877079 a99698 cbbdb8');
    const s = wash(STONE.cinder, hex('#a14668'), 0.36);
    const sd = throat(c, s, '#f07a98', cx, b, 18, b - 30, 1.2);
    mould(c, s, sd, [cx - 18, b - 56, cx + 18, b], [{ from: 0, to: 6, z: 2, as: 'flat', t: 0.05 }, { from: 6, to: 9, z: 4, as: 'roll', t: 0.04 }], { stones: 15, cx, cy: b - 30, base: b });
    const grow = (x: number, y: number, a: number, R: number, n: number, turn: number, z: number) => { for (let k = 0; k < n; k++) { const nx = x + Math.cos(a) * 3, ny = Math.min(b + 1, y + Math.sin(a) * 3); limb(c, BARK, x, y, R, nx, ny, R * 0.968, z, { t: -0.04 }); x = nx; y = ny; a += turn + (r() - 0.5) * 0.34; R = Math.max(0.6, R * 0.966); } };
    // The trunk straddles the arch; its roots come down either side of it.
    for (const [X, a, R, n, turn] of [[-5, 2.36, 8, 25, -0.02], [5, 0.78, 8, 25, 0.02], [-8, 2.74, 5, 22, -0.06], [8, 0.4, 5, 22, 0.06], [-6, 2.55, 3, 26, -0.045], [6, 0.6, 3, 26, 0.045]] as const) grow(cx + X, b - 64, a, R, n, turn, 8 + R * 0.5);
    grow(cx, b - 56, -1.62, 12, 8, 0.01, 12);
    grow(cx - 3, b - 76, -2.3, 6, 11, 0.05, 13); grow(cx + 4, b - 76, -0.8, 5.6, 12, -0.05, 13); grow(cx, b - 76, -1.5, 4.6, 6, 0.05, 12);
    // Furrows down the bark, and hollows in it.
    for (let y = b - 104; y <= b; y++) for (let x = cx - 60; x <= cx + 60; x++) if (c.has(x, y) && Math.hypot(x - cx, (y - b + 20) * 0.7) > 24) { const f = Math.sin((x + (y - b + 60) * (x < cx ? 0.8 : -0.8) + c.rough(x, y, 13, 2) * 9) * 1.25); if (f > 0.42) c.nudge(x, y, -1.2, -0.09); }
    for (const [x, y] of [[-3, -70], [6, -61]]) for (let j = -4; j <= 4; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i / 2.2, j / 4) < 1) c.put(cx + x + i, b + y + j, BARK, 5, -0.4);
    // It is in flower. It should not be.
    foliage(c, LEAVES.petal, [[cx - 38, b - 92, 14, 0], [cx + 40, b - 93, 14, 0], [cx - 20, b - 101, 15, 1], [cx + 19, b - 102, 15, 1], [cx, b - 107, 13, 2], [cx - 50, b - 82, 9, 2], [cx + 53, b - 83, 9, 2]], 14, r, { t: -0.03 });
    for (let k = 0; k < 40; k++) c.put(cx + (r() - 0.5) * 110, b - r() * 3, LEAVES.petal, 16, r() * 0.24);
    skull(c, cx - 27, b - 34, 17, r, 0); skull(c, cx + 22, b - 40, 17, r, 0);
  },
};
export const mouths = (): Prop[] => Object.entries(MOUTHS).map(([id, draw], i) => ({ name: `mouth.${id}`, ay: 2, img: piece(152, 118, 940 + i, draw, { base: 0.46, gain: 0.44, cast: 0.22 }) }));

