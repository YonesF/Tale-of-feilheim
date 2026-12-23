/**
 * Aurelheim as it is now carved (T-171): marble with veins and joints, beaten gold, blue cloth, oiled timber and plaster
 * gone warm. The same relief as every other realm, but its sun stands on the right and its shadows are never black, so
 * each piece is carved the usual way round and then turned over. Colours come from the realm's own palette by eye.
 */
import { hex, mix, Pixmap, rng } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, headOf, inside, lancet, limb, mould, ramp, turned, type LitOptions, type Ramp } from './carve.ts';
import { foliage } from './grove.ts';
import { slates } from './houses.ts';
import { CLOTH } from '../aurelheim-paint.ts';
import { banner, knight, seal, streaks } from './ornament.ts';
import { inked, type Prop } from './props.ts';
import { MARBLE } from './ramps.ts';

type Rand = () => number;
const GILT = ramp('4a2a12 74451a a06a24 c89236 e6b850 f6d67c fdeeb4 fffbe4');
const AZURE: Ramp = CLOTH;
const TILE = ramp('3e1820 652628 8c382e b04c38 cc6a48 e28e68 f2b68e');
const OAK = ramp('2a1712 482a1c 6a4028 8c5a38 ae7a50 ce9e70 e8c89c');
const PLASTER = ramp('7a6a5a a08e76 c6b494 e0d0ae f0e4c8 f9f2de fffbf0');
const IVY = ramp('14301f 1f4a2a 326a30 4c8c3c 70ac4a 9ccb62 c8e48a');
const ROSE = ramp('6a2848 96426a c0608a de86a4 f2acbc fcd2d6 fff0ee');
const PANE = ramp('163050 224a74 34699a 5490be 84b8da b8dcee e8f6fc');
const DAY = ramp('8a5a1c b8842c dcae48 f2d070 fbe8a4 fff6d2 ffffff');
const EDGE = hex('#4e4048');

const turn = (p: Pixmap): Pixmap => { const m = new Pixmap(p.w, p.h); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) m.set(p.w - 1 - x, y, p.get(x, y)); return m; };
const carve = (w: number, h: number, seed: number, draw: (c: Carving, cx: number, b: number, r: Rand) => void, o: LitOptions & { ink?: boolean } = {}): Pixmap => {
  const c = new Carving(w, h, seed);
  draw(c, Math.floor(w / 2), h - 1, rng(seed * 101 + 9));
  const p = turn(c.lit({ base: 0.6, gain: 0.4, cast: 0.14, grain: 0.05, seed: seed + 3, ...o }));
  return o.ink === false ? p : inked(p, EDGE, 255);
};
/** Marble's veins, thin and wandering, over what is already carved. */
function veins(c: Carving, x0: number, x1: number, y0: number, y1: number, n: number, r: Rand): void {
  for (let k = 0; k < n; k++) { let x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0); const a = 0.6 + r() * 0.8; for (let i = 0; i < 10 + r() * 22; i++) { if (c.at(Math.round(x), Math.round(y)) > 0) c.nudge(x, y, -0.2, -0.1); x += Math.cos(a) + (r() - 0.5); y += Math.sin(a); } }
}
/** A climbing plant with a few flowers open. */
function climber(c: Carving, pts: ReadonlyArray<readonly [number, number]>, z: number, r: Rand, thick = 4): void {
  foliage(c, IVY, pts.map(([x, y], i) => [x, y, thick * (0.7 + r() * 0.6), i % 3] as const), z, r, { t: 0.04 });
  for (const [x, y] of pts) if (r() < 0.6) { const X = x + (r() - 0.5) * thick * 1.6, Y = y + (r() - 0.5) * thick; egg(c, ROSE, X, Y, 1.6, 1.4, z + 5, 1, 0.12); c.put(X, Y, GILT, z + 8, 0.3); }
}
/** Rounds a stretch of wall into a drum. */
export const drum = (c: Carving, cx: number, half: number, y0: number, y1: number, k = 0.8): void => { for (let y = y0; y <= y1; y++) for (let x = Math.ceil(cx - half); x <= cx + half; x++) c.nudge(x, y, Math.sqrt(Math.max(0, 1 - ((x - cx) / (half + 0.4)) ** 2)) * half * k, 0); };
/** A steep roof in gilded scales, its finial, and a pennant in the wind. */
export function cone(c: Carving, cx: number, half: number, base: number, h: number, z: number, flag = 0, r: Ramp = GILT): void {
  const at = (y: number) => { const v = (y - base + h) / h; return half * (v ** 1.16) + (v > 0.86 ? (v - 0.86) * half * 0.9 : 0); };
  slates(c, r, (x, y) => (y < base - h || y > base ? 1 : Math.abs(x - cx) - at(y)), [cx - half - 4, base - h, cx + half + 4, base], z, { row: 4, wide: 5, t: 0.02, round: (x, y) => Math.sqrt(Math.max(0, 1 - ((x - cx) / (at(y) + 0.6)) ** 2)) * half * 0.8 });
  turned(c, GILT, cx, base + 1, [[2, half * 1.12 + 1, half * 0.5]], z, { t: 0.1 });
  limb(c, GILT, cx, base - h + 2, 0.9, cx, base - h - 9, 0.5, z + 4, { t: 0.14 });
  egg(c, GILT, cx, base - h - 3, 2, 2, z + 5, 1, 0.18);
  if (flag) for (let i = 1; i < 12; i++) for (let j = 0; j < 6 - i * 0.4; j++) c.put(cx + flag * i, base - h - 9 + j + Math.sin(i * 0.8) * 1.1, AZURE, z + 3 + Math.sin(i * 0.8) * 1.4, 0.06);
}
/** A round-headed window: its reveal, its glass, its gilded sill. */
export function light(c: Carving, s: Ramp, cx: number, base: number, half: number, h: number, z: number, glass: Ramp = PANE, much = 0.02): void {
  const sp = base - h + half, sd = lancet(cx, sp, half, base, 1.02), box = [cx - half, base - h - 1, cx + half, base] as const;
  inside(sd, box, (x, y) => { const bar = (half > 2.4 && Math.round(x - cx) === 0) || (y - Math.round(sp)) % 5 === 0; c.put(x, y, bar ? GILT : glass, z - 2, bar ? -0.06 : much + ((x - cx) / half) * 0.12 + (y < sp ? -0.14 : 0) + (Math.round(x + y) % 9 === 0 ? 0.16 : 0)); });
  mould(c, s, sd, box, [{ from: 0, to: 1.6, z: z + 1.4, as: 'roll', t: 0.04 }, { from: 1.6, to: 3.2, z: z + 0.9, as: 'flat' }], { stones: 9, cx, cy: sp, base });
  turned(c, GILT, cx, base, [[1, half + 3, 3]], z, { flat: true, t: 0.1 }); turned(c, s, cx, base + 1, [[2, half + 4, 3]], z, { flat: true, t: 0.06 });
}
/** A leaf of the capital, curling out at its tip. */
const acanthus = (c: Carving, x: number, y: number, h: number, lean: number, z: number, t = 0): void => { for (let j = 0; j < h; j++) { const v = j / h, w = Math.sin(0.5 + v * 2.2) * 2.4; for (let i = -w; i <= w; i++) c.over(x + lean * v * v * 3 + i, y - j, MARBLE, z + v * 2.4 - Math.abs(i) * 0.5, t + (Math.abs(i) < 0.6 ? 0.12 : -0.02)); } egg(c, GILT, x + lean * 3.4, y - h, 1.7, 1.4, z + 4, 1, 0.14); };

function pillar(): Pixmap {
  return carve(38, 112, 2301, (c, cx, b, r) => {
    turned(c, MARBLE, cx, b - 9, [[1, 9, 5], [3, 11, 6], [1, 10, 4], [2, 12, 7], [3, 14, 7]], 0, { t: 0.02 });
    turned(c, MARBLE, cx, b - 1, [[2, 16, 5]], 0, { flat: true, t: 0.04 });
    for (let y = b - 90; y < b - 9; y++) { const v = (b - 9 - y) / 81, h = 8 - v * 1.2 + Math.sin(v * 3.1) * 0.5; for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const u = (x - cx) / h; c.put(x, y, MARBLE, Math.sqrt(Math.max(0, 1 - u * u)) * 6 + Math.cos(Math.asin(Math.max(-1, Math.min(1, u))) * 9) * 1.1, 0.02); } }
    for (const y of [b - 34, b - 88]) turned(c, GILT, cx, y, [[1, 8, 6.6], [2, 9, 7.6], [1, 8, 6.4]], 0, { t: 0.08 });
    veins(c, cx - 8, cx + 8, b - 86, b - 12, 5, r);
    for (const [dx, l] of [[-6, -1], [0, 0], [6, 1]] as const) acanthus(c, cx + dx, b - 88, 9, l, 6);
    for (const [dx, l] of [[-9, -1], [-3, -0.3], [3, 0.3], [9, 1]] as const) acanthus(c, cx + dx, b - 91, 11, l, 4, -0.04);
    turned(c, MARBLE, cx, b - 105, [[1, 13, 8], [3, 15, 8], [2, 17, 9]], 0, { flat: true, t: 0.08 }); turned(c, GILT, cx, b - 102, [[1, 14.6, 9.4]], 0, { flat: true, t: 0.04 });
    climber(c, Array.from({ length: 11 }, (_v, i) => [cx + Math.sin(i * 0.9) * 8, b - 6 - i * 4.4] as const), 9, r, 3);
  });
}
function ruinArch(): Pixmap {
  return carve(84, 84, 2302, (c, cx, b, r) => {
    const sd = lancet(cx, b - 38, 20, b, 1.02);
    ashlar(c, MARBLE, 6, 4, 72, 80, { z: 0, high: [7, 10], long: [9, 17], seed: 23, worn: 0.5, uneven: 1.1 });
    inside(sd, [cx - 20, b - 60, cx + 20, b], (x, y) => c.hole(x, y)); for (let x = cx - 19; x < cx + 20; x++) c.hole(x, b);
    mould(c, MARBLE, sd, [cx - 20, b - 60, cx + 20, b], [{ from: 0, to: 2, z: 3, as: 'roll', t: 0.04 }, { from: 2, to: 4, z: 1.6, as: 'cove', t: -0.1 }, { from: 4, to: 8, z: 3.4, as: 'flat', t: 0.05 }, { from: 8, to: 9.4, z: 4.4, as: 'roll' }], { stones: 17, cx, cy: b - 38, base: b });
    // What time has taken: the crown on one side, the corners everywhere.
    for (let x = 0; x < c.w; x++) { const gone = 7 + Math.max(0, (x - 46) * 0.42) + c.rough(x, 9, 7, 2) * 11; for (let y = 0; y < gone; y++) c.hole(x, y); }
    for (const [d, top] of [[-1, b - 64], [1, b - 50]] as const) for (let y = top; y < b; y++) for (let i = 0; i < 5; i++) if (c.rough(d * 30 + i, y, 5, 2) * 7 + i < 2.4) c.hole(d < 0 ? 6 + i : 77 - i, y);
    egg(c, GILT, cx, b - 63, 3.4, 4, 5, 1, 0.1);
    for (const [x, w] of [[74, 6], [80, 3], [62, 4]] as const) ashlar(c, MARBLE, x - w, b - w, w * 2, w + 1, { z: 6, high: [w, w], long: [w * 2, w * 2], seed: x });
    veins(c, 6, 78, 10, b, 9, r);
    climber(c, [[14, 20], [12, 30], [16, 38], [13, 48], [15, 58], [22, 16], [31, 14], [66, 34], [70, 44], [68, 56]], 8, r, 5);
    for (const x of [27, 31, 60]) for (let j = 0; j < 9 + r() * 9; j++) c.put(x + Math.sin(j * 0.6), 20 + j, IVY, 7, 0.02 + (j % 3 === 0 ? 0.16 : 0));
  });
}
function balustrade(): Pixmap {
  return carve(52, 24, 2303, (c, cx, b) => {
    for (let k = -3; k <= 3; k++) turned(c, MARBLE, cx + k * 6, b - 15, [[1, 2, 1.6], [2, 1.2, 1], [3, 2.6, 2.4], [2, 2.1, 2], [2, 1.2, 1], [2, 2.2, 1.6]], 2, { t: 0.02 });
    for (const y of [b - 18, b - 3]) for (let x = cx - 23; x <= cx + 23; x++) for (let j = 0; j < 4; j++) c.put(x, y + j, MARBLE, 6 - Math.abs(j - 1) * 0.8, j === 0 ? 0.18 : j === 3 ? -0.16 : 0.02);
    for (const d of [-1, 1]) { turned(c, MARBLE, cx + d * 22, b - 19, [[3, 4, 3], [13, 3, 2.6], [4, 4, 3]], 4, { flat: true, t: 0.04 }); egg(c, GILT, cx + d * 22, b - 21, 2.6, 2.4, 7, 1, 0.08); }
    for (let x = cx - 20; x <= cx + 20; x++) c.put(x, b - 15, GILT, 6, 0);
  });
}
function fountain(): Pixmap[] {
  const stone = carve(76, 66, 2304, (c, cx, b, r) => {
    // The basin: a scalloped lip, lions' heads in gold, panels between.
    for (let y = b - 16; y <= b - 3; y++) for (let x = cx - 33; x <= cx + 33; x++) { const u = (x - cx) / 33, v = (y - b + 16) / 13; c.put(x, y, MARBLE, Math.sqrt(1 - u * u * 0.97) * 10 - v * 1.4 - (Math.abs(((x - cx + 330) % 13) - 6) < 0.6 ? 1.6 : 0), 0.02 - v * 0.06); }
    turned(c, MARBLE, cx, b - 19, [[1, 34, 11], [2, 36, 12.6], [1, 35, 11]], 0, { t: 0.08 }); turned(c, MARBLE, cx, b - 3, [[2, 35, 11], [2, 37, 12]], 0, { t: 0.04 });
    for (const k of [-2, -1, 0, 1, 2]) { egg(c, GILT, cx + k * 13, b - 10, 3, 3.2, 11, 0.9, 0.04); c.put(cx + k * 13 - 1, b - 11, GILT, 13, -0.4); c.put(cx + k * 13 + 1, b - 11, GILT, 13, -0.4); }
    turned(c, MARBLE, cx, b - 34, [[2, 3, 3], [3, 4.6, 4.4], [2, 3.4, 3], [4, 4, 4], [4, 6, 6]], 4, { t: 0.02 });
    turned(c, MARBLE, cx, b - 40, [[1, 19, 9], [2, 20, 10], [1, 15, 8], [1, 9, 6], [1, 5, 4]], 2, { t: 0.06 });
    turned(c, MARBLE, cx, b - 49, [[2, 2, 2], [2, 3.4, 3], [2, 2.4, 2], [3, 3, 3]], 5, { t: 0.02 }); turned(c, GILT, cx, b - 53, [[1, 10, 7], [2, 10.6, 8], [1, 5, 5]], 4, { t: 0.06 });
    egg(c, GILT, cx, b - 55, 2, 2.4, 9, 1, 0.12); veins(c, cx - 30, cx + 30, b - 16, b - 3, 8, r);
  });
  const W = (['#4a90c4', '#7cbce0', '#b4e0f4', '#f2fcff'] as const).map((s) => hex(s));
  return [0, 1, 2].map((f) => {
    const p = new Pixmap(stone.w, stone.h); p.blit(stone, 0, 0); const cx = 37, b = 65;
    for (let x = cx - 33; x <= cx + 33; x++) { p.set(x, b - 20, W[(x + f * 3) % 7 < 2 ? 3 : 1]); p.set(x, b - 19, W[(x * 3 + f * 5) % 11 < 3 ? 2 : 0]); }
    for (let x = cx - 18; x <= cx + 18; x++) p.set(x, b - 41, W[(x + f * 2) % 5 < 2 ? 3 : 2]);
    // Sheets that fall from the dish, a jet that breaks at its top.
    for (const d of [-1, 1]) for (const [dx, y0, y1] of [[20, b - 39, b - 20], [16, b - 38, b - 20], [10, b - 52, b - 42], [8, b - 51, b - 42]] as const) for (let y = y0; y < y1; y++) p.set(cx + d * (dx + Math.round(((y - y0) / 14) ** 2 * 1.4)), y, W[(y + f * 2 + dx) % 4 === 0 ? 3 : (y + dx) % 2 ? 2 : 1]);
    for (let y = b - 64 + (f === 1 ? 1 : 0); y < b - 56; y++) { p.set(cx, y, W[3]); p.set(cx + 1, y, W[2]); }
    for (const d of [-1, 1]) for (let k = 1; k < 9; k++) if ((k + f) % 4) p.set(cx + d * k, b - 63 + Math.round((k * k) / 7) + (f === 1 ? 1 : 0), W[(k + f) % 2 ? 3 : 2]);
    for (const [dx, k] of [[-20, 0], [20, 1], [-16, 2], [16, 0]] as const) if ((k + f) % 3) for (const e of [-1, 0, 1]) p.set(cx + dx + e * 2, b - 21 - (e === 0 ? 1 : 0), W[3]);
    return p;
  });
}
const plinth = (c: Carving, cx: number, b: number, half: number, h: number): void => {
  turned(c, MARBLE, cx, b - h, [[2, half - 2, 5], [2, half, 6], [1, half - 2, 4]], 0, { flat: true, t: 0.08 });
  ashlar(c, MARBLE, cx - half + 3, b - h + 5, half * 2 - 5, h - 10, { z: 3, high: [h - 10, h - 10], long: [half * 2, half * 2], seed: 5, uneven: 0.3 });
  turned(c, MARBLE, cx, b - 5, [[2, half - 1, 5], [2, half, 6], [2, half + 2, 7]], 0, { flat: true, t: 0.04 });
  for (let y = b - h + 8; y < b - 8; y++) for (let x = cx - half * 0.6; x <= cx + half * 0.6; x++) { const e = Math.min(x - cx + half * 0.6, cx + half * 0.6 - x, y - b + h - 8, b - 9 - y); c.put(x, y, GILT, 4.6 - (e < 1 ? 0 : 1), e < 1 ? 0.12 : (y - b + h) % 3 === 0 && e > 2 ? -0.26 : -0.02); }
};
function king(): Pixmap {
  return carve(56, 96, 2305, (c, cx, b, r) => {
    plinth(c, cx, b, 22, 27); const f = b - 27, Y = (v: number) => f - v;
    // A mantle that spreads as it falls, the robe under it in long folds, and both hands: one on a sword, one raised.
    for (let y = Y(46); y <= f; y++) { const v = (y - Y(46)) / 46, h = 9 + v * 7.6; for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const u = (x - cx) / h; c.over(x, y, MARBLE, 2 + Math.sqrt(1 - u * u * 0.98) * 5 + Math.sin(u * 13 + v * 1.6) * (0.5 + v * 0.9), -0.05); } }
    for (let y = Y(44); y <= f - 1; y++) { const v = (y - Y(44)) / 44, h = 5.6 + v * 4.4; for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const u = (x - cx) / h; c.over(x, y, MARBLE, 9 + Math.sqrt(1 - u * u * 0.98) * 4 + Math.sin(u * 9 - v * 2) * (0.4 + v * 1.2), 0.05); } }
    turned(c, GILT, cx, Y(29), [[1, 6.6, 6], [2, 7, 6.6], [1, 6.6, 6]], 9, { t: 0.06 });
    for (let j = 0; j < 22; j++) for (let i = -1; i <= 1; i++) c.put(cx + i, Y(26) + j, GILT, 17 - Math.abs(i), i ? -0.06 : 0.08);
    for (const d of [-1, 1]) { egg(c, MARBLE, cx + d * 8, Y(43), 5, 3.6, 13, 0.9, 0.08); for (let a = 0.4; a < 2.8; a += 0.2) c.put(cx + d * 8 + Math.cos(a) * 5, Y(43) + Math.sin(a) * 3.6, GILT, 17, 0.1); }
    limb(c, MARBLE, cx - 10, Y(41), 2.6, cx - 15, Y(34), 2.2, 13); limb(c, MARBLE, cx - 15, Y(34), 2.2, cx - 17, Y(43), 1.8, 14, { t: 0.05 }); egg(c, MARBLE, cx - 17, Y(45), 2.2, 2.2, 16, 1, 0.1);
    limb(c, GILT, cx - 17, f, 1.1, cx - 17, Y(58), 1, 13, { t: 0.06 }); seal(c, GILT, cx - 17, Y(61), 4.6, 12, { rays: 8, t: 0.1 });
    limb(c, MARBLE, cx + 10, Y(41), 2.6, cx + 11, Y(32), 2.2, 13); limb(c, MARBLE, cx + 11, Y(32), 2.2, cx + 4, Y(27), 1.8, 17, { t: 0.04 }); egg(c, MARBLE, cx + 3, Y(26), 2.1, 1.8, 19, 1, 0.1);
    egg(c, MARBLE, cx, Y(52), 4.6, 5.6, 13, 1, 0.08); for (const d of [-1, 1]) { c.put(cx + d * 2, Y(53), MARBLE, 17, -0.4); limb(c, MARBLE, cx + d * 0.8, Y(54.4), 0.6, cx + d * 3.4, Y(54), 0.5, 19, { t: 0.06 }); limb(c, MARBLE, cx + d * 4.4, Y(54), 1.4, cx + d * 5.4, Y(46), 1.2, 13, { t: -0.04 }); } limb(c, MARBLE, cx, Y(53), 0.7, cx, Y(51), 1, 19, { t: 0.1 });
    for (let j = 0; j < 10; j++) { const h = 3.8 - (j / 10) ** 2 * 2.6; for (let x = -h; x <= h; x++) c.put(cx + x, Y(49.6) + j, MARBLE, 17 - Math.abs(x) * 0.4 + Math.sin(x * 2.4 + j * 0.4), 0.02); }
    turned(c, GILT, cx, Y(58.6), [[1, 5.2, 5], [2, 5.4, 5.4]], 12, { t: 0.06 }); for (let k = -2; k <= 2; k++) limb(c, GILT, cx + k * 2.4, Y(58), 1.2, cx + k * 2.8, Y(k % 2 ? 62 : 65), 0.5, 18 - Math.abs(k), { t: 0.12 });
    veins(c, cx - 16, cx + 16, Y(44), f, 6, r); streaks(c, cx - 20, cx + 20, b - 24, b - 2, 5, 9, 0.05);
  });
}
function forgotten(): Pixmap {
  return carve(48, 74, 2306, (c, cx, b, r) => {
    plinth(c, cx, b, 18, 20); knight(c, MARBLE, cx, b - 20, 50, 2, { headless: true, t: 0.04 });
    // His head lies at the foot of his own statue, its face struck off.
    egg(c, MARBLE, cx + 15, b - 5, 5, 5.4, 12, 1, 0.06); for (let k = 0; k < 9; k++) c.nudge(cx + 13 + r() * 4, b - 8 + r() * 6, -2, -0.24);
    for (let k = 0; k < 26; k++) c.nudge(cx - 14 + r() * 28, b - 60 + r() * 40, -1.4, -0.12); veins(c, cx - 14, cx + 14, b - 62, b - 20, 9, r);
    foliage(c, IVY, [[cx - 14, b - 4, 4, 2], [cx - 19, b - 2, 3, 1], [cx - 9, b - 22, 3.4, 3], [cx - 11, b - 31, 2.6, 2]], 10, r); const RED = ramp('4a0e18 7a1626 ac2436 d4404c ee7a78 ffc0b4'); for (const [x, y] of [[-16, -8], [-12, -6], [-20, -5]]) { limb(c, IVY, cx + x, b, 0.5, cx + x, b + y, 0.5, 12); egg(c, RED, cx + x, b + y, 2, 1.8, 15, 1, 0.1); }
  });
}
function banners(): Pixmap[] {
  return [0, 1, 2].map((f) => carve(26, 52, 2310, (c, cx, b) => {
    for (let y = 5; y < b - 1; y++) {
      const v = (y - 5) / (b - 6), sway = Math.sin(y * 0.16 + f * 2.09) * v * 2, fold = (x: number) => Math.sin((x - cx) * 0.62 + f * 2.09 + y * 0.05) * (0.6 + v * 1.5);
      for (let i = -9; i <= 9; i++) { if (y > b - 10 && Math.abs(i) < (y - b + 10) * 0.95) continue; const x = cx + i + sway, hem = Math.abs(i) > 7.6 || (y > b - 13 && Math.abs(Math.abs(i) - (y - b + 10) * 0.95) < 2); c.put(x, y, hem ? GILT : AZURE, 3 + fold(x), hem ? 0.04 : 0.02 + fold(x) * 0.07); }
    }
    const s = Math.sin(18 * 0.16 + f * 2.09) * 0.7; seal(c, GILT, cx + s, 19, 6, 4, { rays: 8, t: 0.12 }); for (const y of [31, 34]) for (let i = -5; i <= 5; i++) if (Math.abs(i) < 5 - (y - 31)) c.put(cx + i + s, y, GILT, 5, 0.06);
    limb(c, GILT, 1, 3, 1.4, 24, 3, 1.4, 6, { t: 0.08 }); for (const x of [2, 23]) egg(c, GILT, x, 3, 2.2, 2.2, 7, 1, 0.16);
  }));
}
function decree(): Pixmap {
  return carve(30, 42, 2311, (c, cx, b, r) => {
    turned(c, MARBLE, cx, b - 5, [[2, 11, 4], [2, 13, 5], [2, 14, 5]], 0, { flat: true, t: 0.04 }); const sd = lancet(cx, 14, 9, b - 5, 1.02);
    inside(sd, [cx - 9, 4, cx + 9, b - 5], (x, y) => c.put(x, y, MARBLE, 3 + c.rough(x, y, 6) * 0.5, 0.06)); mould(c, GILT, sd, [cx - 9, 4, cx + 9, b - 5], [{ from: 0, to: 2, z: 5, as: 'roll', t: 0.06 }], { base: b - 5 });
    for (let k = 0; k < 6; k++) for (let x = cx - 6; x < cx + 6 - (k % 3) * 2; x++) if ((x * 7 + k * 5) % 5) c.nudge(x, 16 + k * 3, -0.8, -0.34);
    seal(c, GILT, cx, 10, 4, 4, { rays: 6, t: 0.1 }); egg(c, ramp('4a0e18 7a1626 ac2436 d4404c ee7a78 ffc0b4'), cx + 5, b - 8, 3, 3, 6, 1, 0.06); veins(c, cx - 8, cx + 8, 8, b - 6, 3, r);
  });
}
/** A timbered house: a plinth of dressed stone, two floors in oak and plaster, the upper one leaning out, and a tiled roof. */
function house(k: 0 | 1): Pixmap {
  const W = k ? 128 : 112, H = k ? 134 : 116;
  return carve(W, H, 2320 + k, (c, cx, b, r) => {
    const half = k ? 46 : 39, mid = b - 42, eave = b - (k ? 82 : 74), out = 4;
    const wall = (x0: number, x1: number, y0: number, y1: number, z: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) c.put(x, y, PLASTER, z + c.rough(x, y, 9, 3) * 1.4, 0.06 - Math.max(0, 5 - (y - y0)) * 0.05 + (c.rough(x + 50, y, 5) > 0.36 ? -0.1 : 0)); };
    const beam = (x0: number, y0: number, x1: number, y1: number, w: number, z: number) => limb(c, OAK, x0, y0, w, x1, y1, w, z, { deep: 0.5, t: 0.02 });
    wall(cx - half, cx + half, mid, b - 9, 0); wall(cx - half - out, cx + half + out, eave - 4, mid - 1, 3);
    ashlar(c, MARBLE, cx - half - 2, b - 11, half * 2 + 5, 12, { z: 3, high: [5, 7], long: [9, 15], seed: 31 + k, worn: 0.4 });
    for (const x of [-half + 1, -half / 3, half / 3, half - 1]) beam(cx + x, mid, cx + x, b - 11, 1.6, 2);
    for (const x of [-half - out + 2, -half * 0.42, half * 0.42, half + out - 2]) beam(cx + x, eave - 4, cx + x, mid - 3, 1.7, 5);
    for (const d of [-1, 1]) { beam(cx + d * (half + out - 3), eave + 3, cx + d * (half * 0.7), mid - 5, 1.3, 4); beam(cx + d * half * 0.42, mid - 6, cx + d * half * 0.16, eave + 2, 1.2, 4); }
    // The jetty: joists' ends under a carved beam.
    for (let x = cx - half - out; x <= cx + half + out; x += 7) for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) c.put(x + i, mid + 1 + j, OAK, 4, j === 0 ? 0.1 : -0.06); beam(cx - half - out, mid - 1, cx + half + out, mid - 1, 2.2, 7);
    for (let x = cx - half; x < cx + half; x += 9) { egg(c, OAK, x + 3, mid - 1, 1.5, 1.2, 9, 1, 0.12); }
    // A round-headed door of oak and iron, its step, its lamp; windows with their shutters back and flowers below.
    { const sd = lancet(cx, b - 22, 8, b - 2, 1.02), box = [cx - 8, b - 31, cx + 8, b - 2] as const; inside(sd, box, (x, y) => { const i = Math.floor(x - cx + 40) % 4; c.put(x, y, OAK, 1 - (i === 0 ? 1 : 0) + c.rough(x * 3, y * 0.5, 4) * 0.7, 0.06 - (i === 0 ? 0.2 : 0)); }); for (const y of [b - 20, b - 8]) for (let x = cx - 7; x < cx + 6; x++) c.put(x, y, EDGEIRON, 3, 0.1); mould(c, MARBLE, sd, box, [{ from: 0, to: 1.6, z: 3, as: 'roll', t: 0.04 }, { from: 1.6, to: 5, z: 3.4, as: 'flat', t: 0.02 }], { stones: 13, cx, cy: b - 22, base: b - 2 }); turned(c, MARBLE, cx, b - 2, [[3, 14, 6]], 2, { flat: true, t: 0.08 }); c.put(cx + 4, b - 13, GILT, 5, 0.3); }
    const sash = (x: number, y: number, w: number, h: number, z: number, warm: boolean) => { for (let j = 0; j < h; j++) for (let i = -w; i <= w; i++) { const bar = Math.abs(i) === w || i === 0 || j === 0 || j === h - 1 || j === Math.floor(h / 2); c.put(x + i, y + j, bar ? OAK : warm ? DAY : PANE, bar ? z + 2 : z - 1, bar ? 0.12 : warm ? 0.06 : -0.02 + (i + j) * 0.02 + (Math.abs(i - j) < 2 ? 0.18 : 0)); } for (const d of [-1, 1]) for (let j = -1; j <= h; j++) for (let i = 0; i < 5; i++) c.put(x + d * (w + 2 + i), y + j, AZURE, z + 2 - (j % 3 === 0 ? 0.8 : 0), 0.02 - (i === 0 || i === 4 ? 0.12 : 0)); for (let i = -w - 2; i <= w + 2; i++) for (let j = 0; j < 3; j++) c.put(x + i, y + h + 1 + j, OAK, z + 4, j ? -0.02 : 0.16); foliage(c, IVY, [[x - w, y + h + 1, 2.4, 1], [x, y + h, 2.6, 2], [x + w, y + h + 1, 2.4, 1]], z + 5, r); for (let q = 0; q < 6; q++) { const X = x + (r() - 0.5) * w * 2.6; egg(c, q % 2 ? ROSE : GILT, X, y + h - 1 + r() * 2, 1.3, 1.2, z + 12, 1, 0.14); } };
    for (const d of [-1, 1]) { sash(cx + d * half * 0.7, eave + 8, 5, 12, 5, false); sash(cx + d * half * 0.64, mid + 9, 4, 11, 2, k === 1 && d < 0); }
    if (k) { for (let y = eave + 6; y < mid - 4; y++) for (let i = -5; i <= 5; i++) if (y < mid - 9 || Math.abs(i) > (y - mid + 9) * 1.1) c.put(cx + i, y, Math.abs(i) === 5 ? GILT : AZURE, 8 + Math.sin(i * 0.9) * 0.8, 0.02); seal(c, GILT, cx, eave + 15, 4, 10, { rays: 8, t: 0.1 }); } else sash(cx, eave + 8, 4, 12, 5, true);
    // The roof: courses of tile, some replaced, hips turned up at the eaves; a chimney that still smokes on cold days.
    const rh = k ? 46 : 38, top = eave - rh, over = half + out + 8;
    ashlar(c, MARBLE, cx + half * 0.5, top - 6, 11, rh, { z: 2, high: [4, 6], long: [5, 9], seed: 71, worn: 0.4 }); turned(c, MARBLE, cx + half * 0.5 + 5, top - 9, [[2, 7, 4], [2, 6, 3]], 2, { flat: true, t: 0.08 });
    const at = (y: number) => { const v = (y - top) / rh; return over * (0.34 + v * 0.62 + v ** 5 * 0.06); };
    slates(c, TILE, (x, y) => (y < top || y > eave ? 1 : Math.abs(x - cx) - at(y)), [cx - over - 2, top, cx + over + 2, eave], 9, { row: 5, wide: 6, t: 0.02 });
    for (let x = cx - Math.round(at(top)); x <= cx + at(top); x++) { const q = (x - cx + 60) % 6; for (let j = 0; j < 4; j++) c.put(x, top - 2 + j, TILE, 14 - Math.abs(j - 1.5) - (q === 0 ? 1.4 : 0), 0.12 - (q === 0 ? 0.14 : 0)); }
    for (let x = cx - over; x <= cx + over; x++) { c.put(x, eave + 1, OAK, 9, 0.1); c.put(x, eave + 2, OAK, 8, -0.16); }
    if (k) { const g = eave - 7, dx = cx - 2; for (let y = g - 22; y <= g; y++) { const h = 13; for (let x = dx - h; x <= dx + h; x++) if (y > g - 12) c.put(x, y, PLASTER, 14, 0.04); } sash(dx, g - 11, 4, 9, 14, true); slates(c, TILE, (x, y) => (y > g - 9 || y < g - 26 ? 1 : Math.abs(x - dx) - (y - g + 27) * 0.98), [dx - 20, g - 26, dx + 20, g - 9], 18, { row: 4, wide: 5, t: 0.04 }); for (const d of [-1, 1]) limb(c, OAK, dx, g - 27, 1.4, dx + d * 18, g - 9, 1.4, 21, { t: 0.08 }); }
    climber(c, Array.from({ length: 9 }, (_v, i) => [cx + half + 1 - (i % 3) * 3, b - 6 - i * 6] as const), 9, r, 4);
    streaks(c, cx - half, cx + half, eave, b, 8, 40 + k, 0.05);
  }, { cast: 0.18 });
}
const EDGEIRON = ramp('16141c 2a2832 44424e 666472 8c8a98 b8b6c2');
function stall(): Pixmap {
  return carve(64, 54, 2330, (c, cx, b, r) => {
    for (const d of [-1, 1]) limb(c, OAK, cx + d * 26, b, 1.8, cx + d * 26, 12, 1.6, 1, { t: 0.02 });
    for (let y = b - 17; y <= b; y++) for (let x = cx - 27; x <= cx + 27; x++) { const p = (x - cx + 60) % 9; c.put(x, y, OAK, 3 - (p === 0 ? 1.4 : 0) + c.rough(x * 0.6, y * 3, 6) * 0.8, 0.02 - (p === 0 ? 0.18 : 0)); }
    for (let x = cx - 29; x <= cx + 29; x++) for (let j = 0; j < 4; j++) c.put(x, b - 20 + j, OAK, 8 - j * 0.6, j === 0 ? 0.2 : 0);
    const FRUIT = [ramp('5a1c1a 8c3024 bc5236 dc7c50 f2aa7a ffdcb4'), GILT, IVY]; for (let q = 0; q < 3; q++) { const X = cx - 18 + q * 16; for (let j = 0; j < 5; j++) for (let i = -6; i <= 6; i++) c.put(X + i, b - 24 + j, OAK, 7 + ((i + j) % 2) * 0.8, 0.04); for (let k = 0; k < 9; k++) egg(c, FRUIT[q], X - 5 + (k % 5) * 2.6, b - 25 - Math.floor(k / 5) * 2.4, 1.9, 1.8, 9, 1, 0.06); }
    for (let y = 2; y < 17; y++) { const v = (y - 2) / 15, h = 22 + v * 9; for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const s = Math.floor(((x - cx) / h) * 5.5 + 20), u = (((x - cx) / h) * 5.5 + 20) % 1; if (y > 13 && (u - 0.5) ** 2 * 14 > (17 - y) * 0.9) continue; c.put(x, y, s % 2 ? AZURE : MARBLE, 8 + Math.sin(u * 3.14) * 1.6 + v * 2, 0.06 - v * 0.05); } }
    for (let x = cx - 30; x <= cx + 30; x++) if (x % 1 === 0) c.put(x, 13, GILT, 13, 0.08); limb(c, GILT, cx - 23, 2, 1.2, cx + 23, 2, 1.2, 12, { t: 0.1 });
    limb(c, GILT, cx + 12, 17, 0.5, cx + 12, 23, 0.5, 4); limb(c, GILT, cx + 7, 23, 0.6, cx + 17, 23, 0.6, 5, { t: 0.1 }); for (const d of [-5, 5]) { limb(c, GILT, cx + 12 + d, 23, 0.4, cx + 12 + d, 27, 0.4, 5); egg(c, GILT, cx + 12 + d, 28, 2.6, 1.2, 6, 1, 0.08); } void r;
  });
}
function throne(): Pixmap {
  return carve(92, 112, 2331, (c, cx, b, r) => {
    for (const [y, h] of [[b - 4, 43], [b - 8, 37], [b - 12, 31]] as const) turned(c, MARBLE, cx, y, [[5, h, 5]], (43 - h) * 0.6, { flat: true, t: 0.06 });
    // The sun itself behind the seat, ray after ray.
    for (let k = 0; k < 26; k++) { const a = Math.PI + (k / 25) * Math.PI, l = k % 2 ? 40 : 33; limb(c, GILT, cx + Math.cos(a) * 20, b - 66 + Math.sin(a) * 20, 2.1, cx + Math.cos(a) * l, b - 66 + Math.sin(a) * l, 0.5, 3, { t: k % 2 ? 0.08 : -0.02 }); }
    for (let a = 0; a < 6.283; a += 0.03) for (let q = 0; q < 5; q++) c.over(cx + Math.cos(a) * (18 + q), b - 66 + Math.sin(a) * (18 + q), GILT, 7 - Math.abs(q - 2), 0.04);
    const sd = lancet(cx, b - 70, 16, b - 12, 1.02), box = [cx - 16, b - 87, cx + 16, b - 12] as const; inside(sd, box, (x, y) => { const p = Math.abs(((x - cx + 64) % 8) - 4) + Math.abs(((y + 64) % 8) - 4); c.put(x, y, AZURE, 8 + Math.min(3, p) * 0.7 - Math.abs(x - cx) * 0.06, 0 + (p < 1 ? -0.2 : 0)); if (p < 1) c.put(x, y, GILT, 9, 0.12); });
    mould(c, MARBLE, sd, box, [{ from: 0, to: 2, z: 11, as: 'roll', t: 0.06 }, { from: 2, to: 5, z: 10, as: 'flat', t: 0.02 }, { from: 5, to: 7, z: 12, as: 'roll', t: 0.06 }], { cx, cy: b - 70, base: b - 12 });
    seal(c, GILT, cx, b - 74, 8, 12, { rays: 12, t: 0.12 });
    for (const d of [-1, 1]) { turned(c, MARBLE, cx + d * 24, b - 78, [[2, 5, 4], [40, 3.6, 3.6], [2, 5, 4], [22, 5, 5]], 9, { t: 0.02 }); for (let y = b - 76; y < b - 38; y++) for (const i of [-2, 0, 2]) c.nudge(cx + d * 24 + i, y, -0.8, -0.06); egg(c, GILT, cx + d * 24, b - 82, 4, 4.6, 13, 1, 0.08); limb(c, MARBLE, cx + d * 22, b - 36, 3.4, cx + d * 26, b - 34, 3.8, 18, { t: 0.06 }); egg(c, GILT, cx + d * 26, b - 35, 4, 3.6, 22, 1, 0.06); }
    for (let y = b - 34; y < b - 12; y++) for (let x = cx - 18; x <= cx + 18; x++) c.put(x, y, y < b - 27 ? AZURE : MARBLE, y < b - 27 ? 17 + Math.sqrt(1 - ((x - cx) / 19) ** 2) * 3 : 14, y < b - 27 ? 0.1 - (y - b + 34) * 0.03 : 0.02); for (let x = cx - 18; x <= cx + 18; x++) c.put(x, b - 27, GILT, 20, 0.08);
    for (let y = b - 13; y <= b; y++) for (let x = cx - 9; x <= cx + 9; x++) c.put(x, y, Math.abs(x - cx) > 7 ? GILT : AZURE, 30 + (y % 4 === 0 ? 0.8 : 0), Math.abs(x - cx) > 7 ? 0.04 : y % 4 === 0 ? 0.12 : 0); veins(c, cx - 40, cx + 40, b - 12, b, 6, r);
  });
}
/** A bridge of round arches, `n` tiles long: the tiles' own height, so what one stands on has not moved. */
function bridge(n: number): Pixmap {
  const W = n * 16;
  return carve(W, 16, 2340 + n, (c) => {
    ashlar(c, MARBLE, 0, 0, W, 16, { z: 0, high: [4, 6], long: [7, 12], seed: 4 });
    const m = Math.round(n / 1.6), w = W / m;
    for (let k = 0; k < m; k++) { const X = (k + 0.5) * w; for (let y = 6; y < 16; y++) for (let x = Math.ceil(X - w / 2); x < X + w / 2; x++) { const d = Math.hypot((x - X) / (w * 0.36), (y - 16) / 8.4); if (d < 1) c.hole(x, y); else if (d < 1.3) { const a = Math.atan2(16 - y, x - X); c.put(x, y, MARBLE, 2 - (Math.floor(a * 4.4) % 2 === 0 ? 0 : 0.6), 0.06); } } }
    for (let x = 0; x < W; x++) { for (let j = 0; j < 4; j++) c.put(x, j, MARBLE, 4 - j * 0.3 - ((x + 3) % 13 === 0 ? 1 : 0), j === 0 ? 0.2 : 0.06); c.put(x, 4, GILT, 4, 0.02); c.put(x, 5, MARBLE, 1, -0.2); }
  }, { ink: false, cast: 0.1 });
}
const post = (): Pixmap => carve(12, 40, 2350, (c, cx, b) => { turned(c, MARBLE, cx, 0, [[2, 5, 3], [2, 4, 2.4], [2, 3, 2]], 0, { t: 0.06 }); for (let y = 6; y < b - 5; y++) for (let x = cx - 2; x <= cx + 2; x++) c.put(x, y, MARBLE, 2.4 - Math.abs(x - cx) * 0.7, (y - 6) % 28 === 0 ? -0.1 : 0.02); turned(c, MARBLE, cx, b - 5, [[2, 3, 2], [2, 4, 2.6], [2, 5, 3]], 0, { t: 0.02 }); }, { ink: false });

export function palace(): Pixmap {
  const p = carve(480, 224, 2360, (c, cx, _b, r) => {
    const b = 218, s = MARBLE;
    const wall = (x0: number, x1: number, y0: number, z: number, seed: number, y1 = b) => ashlar(c, s, x0, y0, x1 - x0, y1 - y0, { z, high: [6, 9], long: [9, 18], seed, uneven: 0.5, worn: 0.14, joint: 0.8, t: 0.02 });
    const cornice = (x: number, half: number, y: number, z: number) => { turned(c, s, x, y, [[1, half + 1, 3], [2, half + 3, 4.4], [1, half + 1.6, 3]], z, { flat: true, t: 0.08 }); turned(c, GILT, x, y + 4, [[1, half + 1, 3]], z, { flat: true, t: 0.04 }); };
    const battle = (x0: number, x1: number, y: number, z: number) => { for (let x = x0; x <= x1; x++) if ((x - x0) % 7 < 4) for (let j = 0; j < 6; j++) c.put(x, y - j, s, z + 2, j === 5 ? 0.22 : (x - x0) % 7 === 0 ? 0.12 : 0.02); };
    const tower = (x: number, half: number, top: number, h: number, z: number, seed: number, flag: number, cloth = false) => {
      wall(x - half, x + half + 1, top, z, seed); drum(c, x, half, top, b); cornice(x, half, top - 4, z + half * 0.5); battle(x - half - 2, x + half + 2, top - 5, z + half * 0.5); cornice(x, half, Math.round((top + b) * 0.52), z + half * 0.5);
      cone(c, x, half + 1, top - 10, h, z + 2, flag); for (const y of [top + 24, top + 62]) if (y < b - 40) light(c, s, x, y, 3, 15, z + half * 0.8, PANE);
      if (cloth) banner(c, x - 5, top + 34, 11, 34, z + half * 0.9 + 3, { r: AZURE, mark: GILT, seed: seed + 1, torn: 0, device: 'flame', t: 0.06 });
    };
    // From the back forward: the far towers, the drum and its dome, the wings, the great front, the terrace.
    for (const d of [-1, 1]) { tower(cx + d * 66, 11, 62, 40, 0, 71 + d, d); tower(cx + d * 34, 8, 46, 34, -2, 81 + d, d); }
    { const y = 78; wall(cx - 40, cx + 41, 60, 2, 90, 130); drum(c, cx, 40, 60, 130, 0.5); for (let k = -4; k <= 4; k++) { const X = cx + Math.sin(k * 0.34) * 38; light(c, s, X, y + 4, 2.4, 13, 20 - Math.abs(k) * 2.4, DAY, 0.1); } cornice(cx, 40, 58, 20);
      for (let j = 0; j < 40; j++) { const v = j / 40, h = 41 * Math.sqrt(1 - (1 - v) ** 2.1); for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const u = (x - cx) / (h + 0.5), a = Math.asin(Math.max(-1, Math.min(1, u))), rib = Math.abs(((a * 5.2 + 40) % 1) - 0.5) > 0.4; c.put(x, 18 + j, GILT, 4 + Math.sqrt(Math.max(0, 1 - u * u)) * 20 * Math.sqrt(v) + (rib ? 1.6 : 0), (rib ? 0.1 : 0) - (j % 8 === 0 ? 0.08 : 0)); } }
      turned(c, s, cx, 8, [[2, 8, 5], [7, 5, 4], [2, 8, 5]], 20, { t: 0.06 }); for (const d of [-2, 0, 2]) for (let j = 11; j < 16; j++) c.put(cx + d, j, DAY, 24, 0.14); egg(c, GILT, cx, 5, 5, 3.6, 22, 1, 0.08); limb(c, GILT, cx, 3, 0.9, cx, 0, 0.5, 24, { t: 0.2 }); }
    for (const d of [-1, 1]) {
      const x0 = d < 0 ? cx - 126 : cx + 40, x1 = d < 0 ? cx - 40 : cx + 126; wall(x0, x1, 128, 6, 100 + d); cornice((x0 + x1) / 2, 43, 124, 8);
      slates(c, GILT, (x, y) => (y < 104 || y > 123 || x < x0 + (123 - y) * 0.4 || x > x1 - (123 - y) * 0.4 ? 1 : -1), [x0, 104, x1, 123], 7, { row: 5, wide: 6, t: 0 });
      for (let k = 0; k < 4; k++) { const X = x0 + 13 + k * 20; light(c, s, X, 166, 5, 27, 8, k === (d < 0 ? 3 : 0) ? DAY : PANE, k === (d < 0 ? 3 : 0) ? 0.06 : 0.02); for (let y = 128; y < 180; y++) for (let i = -2; i <= 2; i++) c.put(X + 10 + i, y, s, 13 - Math.abs(i), 0.04 - ((y - 128) % 13 === 12 ? 0.12 : 0)); egg(c, GILT, X + 10, 126, 2.4, 3, 14, 1, 0.1); }
      tower(cx + d * 134, 13, 98, 48, 12, 120 + d, d, true);
    }
    // The front: a gable, a rose of blue glass, a door that stands open on gold.
    { const h = 42; wall(cx - h, cx + h + 1, 96, 16, 130); for (let y = 66; y < 97; y++) { const w = (y - 66) * (h / 30); for (let x = Math.ceil(cx - w); x <= cx + w; x++) c.put(x, y, s, 16 + c.rough(x, y, 8) * 0.4, 0.04 - ((y - 66) % 8 === 7 ? 0.1 : 0)); } for (const d of [-1, 1]) limb(c, GILT, cx, 65, 2, cx + d * (h + 3), 97, 2, 20, { t: 0.06 }); egg(c, GILT, cx, 60, 3, 4.4, 22, 1, 0.14); cornice(cx, h, 96, 17);
      const R = 15, Y = 119; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = Math.hypot(x, y); if (q > R) continue; const a = (Math.atan2(y, x) / 6.283) * 12 + 12, lead = Math.abs((a % 1) - 0.5) > 0.42 || Math.abs(q - 6) < 0.8 || Math.abs(q - 11) < 0.7; c.put(cx + x, Y + y, lead ? s : Math.floor(a) % 2 ? PANE : DAY, lead ? 18 : 13, lead ? 0.04 : 0.04); } for (let a = 0; a < 6.283; a += 0.02) for (let q = 0; q < 4; q++) c.over(cx + Math.cos(a) * (R + q), Y + Math.sin(a) * (R + q), q === 3 ? GILT : s, 21 - Math.abs(q - 1), 0.06);
      const sd = lancet(cx, 166, 15, b - 12, 1.02), box = [cx - 15, 150, cx + 15, b - 12] as const; inside(sd, box, (x, y) => c.put(x, y, DAY, 10, 0.2 - Math.abs(x - cx) * 0.016 - Math.max(0, y - 176) * 0.002)); mould(c, s, sd, box, [{ from: 0, to: 2, z: 17, as: 'roll' }, { from: 2, to: 4, z: 18, as: 'cove', t: -0.08 }, { from: 4, to: 7, z: 20, as: 'roll', t: 0.06 }, { from: 7, to: 9, z: 20, as: 'flat' }], { stones: 19, cx, cy: 166, base: b - 12 });
      for (const d of [-1, 1]) { turned(c, s, cx + d * 33, 182, [[3, 8, 6], [8, 6, 4], [3, 9, 6]], 18, { flat: true, t: 0.04 }); knight(c, s, cx + d * 33, 181, 38, 20, { t: 0.06 }); banner(c, cx + d * 33 - 5, 104, 11, 32, 19, { r: AZURE, mark: GILT, torn: 0, seed: 140 + d, device: 'flame', t: 0.06 }); } }
    // The terrace, its arcade in shade, and the stair with a blue runner.
    wall(94, 387, 190, 24, 150); cornice(cx, 146, 187, 25); for (let x = 96; x < 386; x += 6) if (Math.abs(x - cx) > 22) turned(c, s, x, 178, [[1, 1.6, 1.4], [2, 1, 1], [4, 2, 2], [2, 1.4, 1]], 27, { t: 0.06 }); for (let x = 94; x < 387; x++) if (Math.abs(x - cx) > 20) for (let j = 0; j < 3; j++) c.put(x, 175 + j, s, 30, j === 0 ? 0.2 : 0);
    for (let x = 108; x < 380; x += 19) if (Math.abs(x - cx) > 26) { const sd = lancet(x, 205, 6, b, 1.02); inside(sd, [x - 6, 198, x + 6, b], (X, y) => c.put(X, y, s, 20, -0.34 + (y - 198) * 0.006)); mould(c, s, sd, [x - 6, 198, x + 6, b], [{ from: 0, to: 2, z: 26, as: 'roll', t: 0.05 }], { stones: 11, cx: x, cy: 205, base: b }); }
    for (let y = 176; y < b; y++) { const h = 14 + (y - 176) * 0.3; for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const run = Math.abs(x - cx) < 7, step = (y - 176) % 5; c.put(x, y, run ? AZURE : s, 27 + (y - 176) * 0.3 + (step === 0 ? 1 : 0), (step === 0 ? 0.16 : step === 4 ? -0.16 : 0) + (run && Math.abs(Math.abs(x - cx) - 6) < 1 ? 0.2 : 0)); } }
    foliage(c, IVY, Array.from({ length: 26 }, (_v, i) => [96 + i * 11.4 + (r() - 0.5) * 5, b - 1 - r() * 5, 4 + r() * 3, i % 3] as const).filter(([x]) => Math.abs(x - cx) > 30), 34, r, { t: 0.04 }); for (let k = 0; k < 40; k++) { const x = 96 + r() * 288; if (Math.abs(x - cx) > 32) egg(c, ROSE, x, b - 3 - r() * 8, 1.4, 1.3, 42, 1, 0.12); }
    veins(c, 94, 386, 100, b, 40, r); void headOf;
    for (let x = 90; x < 392; x++) for (let y = b; y < 224; y++) c.put(x, y, s, 24, -0.1);
  }, { cast: 0.16, base: 0.58 });
  // By daylight and at that distance nothing is black: the deepest shade keeps some of the sky.
  const sky = hex('#6a7f9c');
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const q = p.get(x, y), l = ((q >>> 24) & 255) * 0.3 + ((q >>> 16) & 255) * 0.59 + ((q >>> 8) & 255) * 0.11;
    if (q & 255 && l < 64) p.set(x, y, (mix(q, sky, (64 - l) / 110) & 0xffffff00) | (q & 255));
  }
  return p;
}

export function sunProps(): Prop[] {
  const one = (name: string, img: Pixmap): Prop => ({ name: `au.${name}`, img });
  return [one('pillar.0', pillar()), one('ruin-arch.0', ruinArch()), one('balustrade.0', balustrade()), ...fountain().map((p, i) => one(`fountain.${i}`, p)), one('statue-king.0', king()), one('statue-broken.0', forgotten()), ...banners().map((p, i) => one(`banner.${i}`, p)), one('decree.0', decree()),
    one('house-0.0', house(0)), one('house-1.0', house(1)), one('stall.0', stall()), one('throne.0', throne()), one('bridge.9', bridge(9)), one('bridge.5', bridge(5)), one('post.0', post())];
}
