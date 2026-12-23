/**
 * The walls behind the rooms that are not the crypt's (T-170): the three houses of Feilheim, each with one painted for
 * what stands before it, the Colosseum's ends, and the back of a ruin. The delves have theirs in delves.ts, built of the
 * pieces here.
 */
import { hex, mix, rng, type Color, type Pixmap } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, headOf, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { angel, bay, chain, flameAt, frieze, knight, longBone, moss, mourner, niche, pier, skull, streaks, tomb, traceried } from './ornament.ts';
import { BONE, CLOTH, EMBERGLASS, GOLD, IRON, MOONGLASS, STONE, WOOD } from './ramps.ts';

const PLATE = { w: 384, h: 160 } as const;

/** A stone with a place's own colour gone into it, as strongly in the lights as in the darks. */
export function wash(r: Ramp, hue: Color, k: number, dim = 0): Ramp {
  const l = (c: Color) => (((c >>> 24) & 255) * 0.3 + ((c >>> 16) & 255) * 0.59 + ((c >>> 8) & 255) * 0.11) / 255;
  const top = l(hue) || 1;
  return r.map((c) => {
    const f = Math.min(1.25, l(c) / top);
    const scaled = (((Math.min(255, ((hue >>> 24) & 255) * f) << 24) | (Math.min(255, ((hue >>> 16) & 255) * f) << 16) | (Math.min(255, ((hue >>> 8) & 255) * f) << 8) | 255) >>> 0) as Color;
    return mix(mix(c, scaled, k), hex('#06060b'), dim);
  });
}
const LINEN = ramp('14110f 272019 40362b 5e5140 7e6d57 9f8c70 c2b08f dccdae');
const PETAL = ramp('1d0a16 3c1428 66203e 953457 c5537a e685a0 f6bcc4 fff0ec');
const VIOLET = ramp('120d20 21173a 372760 553f8c 7a62b6 a48fd8 cfc2f0 f1ebff');
const JAR = ramp('150c0a 2c1810 4b2a18 734423 a36a30 cf9a48 f0cb78 fff0b8');
const AMBERPANE = ramp('1c1014 35201d 5a3827 855635 ae7c4a cfa56b e8cf9c');

type Rand = () => number;

// ── Things that stand in a wall ────────────────────────────────────────────────────────────────────────────────────────────

/** Someone wound in linen, laid along a shelf. */
export function shroud(c: Carving, x: number, y: number, len: number, z: number, t: number, crown = false): void {
  limb(c, LINEN, x + 5, y - 3, 3, x + len - 5, y - 2, 1.8, z, { t });
  egg(c, LINEN, x + 3.5, y - 3.4, 3, 2.8, z + 1, 1, t + 0.05);
  for (let i = 9; i < len - 3; i += 4) for (let j = -5; j <= 0; j++) c.nudge(x + i + (j > -3 ? 0 : 1), y + j, -0.9, -0.08);
  if (crown) for (let i = 0; i < 6; i++) { c.put(x + 1 + i, y - 7, GOLD, z + 4, 0.06); if (i % 2 === 0) c.put(x + 1 + i, y - 8, GOLD, z + 4, 0.2); }
}
export function wheel(c: Carving, cx: number, cy: number, R: number, z: number, teeth: number, r: Ramp = IRON): void {
  for (let y = Math.floor(cy - R - 3); y <= cy + R + 3; y++) for (let x = Math.floor(cx - R - 3); x <= cx + R + 3; x++) {
    const d = Math.hypot(x - cx, y - cy), a = Math.atan2(y - cy, x - cx);
    const tooth = Math.abs((((a / Math.PI / 2) * teeth + 40) % 1) - 0.5) < 0.24;
    const spoke = Math.abs((((a / Math.PI / 2) * 6 + 40) % 1) - 0.5) * d < 0.6;
    if (d < R + (tooth ? 2.6 : 0) && (d > R - 4 || d < 4 || spoke)) c.over(x, y, r, z + (d > R - 4 ? 1.4 : d < 4 ? 2 : 0.6), 0.02);
  }
}
/** A hanging cage and who was left in it. */
export function cage(c: Carving, cx: number, y: number, z: number, rand: Rand): void {
  chain(c, cx, y - 34, y - 4, z, 0.04);
  skull(c, cx - 3, y + 12, z, rand, 0.06);
  for (let k = 0; k < 4; k++) longBone(c, cx - 5, y + 20 + k * 2, 9, z, 0.16);
  for (let k = -2; k <= 2; k++) for (let j = 0; j < 30; j++) { const q = Math.sin(Math.min(1, j / 7) * 1.57) * (j > 24 ? 1 - (j - 24) * 0.04 : 1); c.put(cx + k * 4 * q, y - 2 + j, IRON, z + 5, k < 0 ? 0.16 : 0.02); }
  for (const j of [9, 27]) for (let x = cx - 8; x <= cx + 8; x++) c.put(x, y - 2 + j, IRON, z + 6, 0.12);
}
export function casks(c: Carving, cx: number, base: number, n: number, R: number, z: number): void {
  for (let row = 0; row < n; row++) for (let i = 0; i < n - row; i++) {
    const x = cx + (i - (n - row - 1) / 2) * (R * 2 + 1), y = base - R - row * R * 1.76;
    for (let j = -R; j <= R; j++) for (let q = -R; q <= R; q++) { const d = Math.hypot(q, j); if (d > R + 0.3) continue; const hoop = d > R - 1.6; c.put(x + q, y + j, hoop ? IRON : WOOD, z + (hoop ? 3 : 1.4) + (Math.floor(q + 100) % 4 === 0 && !hoop ? -0.9 : 0), hoop ? 0.08 : 0.04 + ((Math.floor((q + 100) / 4) * 3) % 4) * 0.015); }
    egg(c, GOLD, x, y + R * 0.45, 1.3, 1.3, z + 4, 1, 0.1);
  }
}
export function blossom(c: Carving, x: number, y: number, R: number, z: number): void {
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.4; egg(c, PETAL, x + Math.cos(a) * R * 0.6, y + Math.sin(a) * R * 0.5, R * 0.52, R * 0.42, z + (k % 2) * 0.6, 0.9, 0.18); }
  egg(c, GOLD, x, y, R * 0.24, R * 0.24, z + 4, 1, 0.24);
}
export function moonDisc(c: Carving, cx: number, cy: number, R: number, z: number, bite: number): void {
  for (let y = -R - 3; y <= R + 3; y++) for (let x = -R - 3; x <= R + 3; x++) { const d = Math.hypot(x, y); if (d <= R) { const dark = bite && Math.hypot(x - R * 0.5 * bite, y + R * 0.2) < R * 0.86; c.put(cx + x, cy + y, MOONGLASS, z + Math.sqrt(1 - (d / (R + 0.5)) ** 2) * 3, dark ? -0.4 : 0.34 + c.rough(x, y + 40, 6) * 0.4 - (d / R) * 0.08); } else if (d <= R + 2.6) c.put(cx + x, cy + y, IRON, z + 2, 0.08); }
}
/** A great bell. */
export function bell(c: Carving, r: Ramp, cx: number, y: number, h: number, z: number, t = 0): void {
  for (let j = 0; j < h; j++) { const v = j / h; const half = h * (0.2 + 0.16 * Math.sin(Math.min(1, v * 2.2) * 1.57) + 0.2 * v ** 3.4); for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const u = (x - cx) / half; c.over(x, y + j, r, z + Math.sqrt(Math.max(0, 1 - u * u)) * half * 0.7 + (j > h - 4 || Math.abs(v - 0.3) < 0.04 ? 1 : 0), t); } }
  turned(c, r, cx, y - 5, [[2, h * 0.08, 1], [3, h * 0.14, 2]], z, { t });
  for (let x = cx - h * 0.4; x < cx + h * 0.4; x++) c.over(x, y + h, r, z - 2, -0.4);
}
/** Something veiled: a shape under a cloth that reaches the ground. */
export function veiled(c: Carving, r: Ramp, cx: number, base: number, h: number, w: number, z: number, t = 0): void {
  for (let j = 0; j <= h; j++) { const v = j / h; const half = Math.max(0.6, w * (0.26 + 0.74 * v ** 0.7) * 0.5 * (v < 0.1 ? Math.sqrt(v / 0.1) : 1)); for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const u = (x - cx) / half; c.over(x, base - h + j, r, z + Math.sqrt(Math.max(0, 1 - u * u)) * 6 + Math.sin(u * 9 + v * 2) * (0.3 + v * 1.4), t); } }
}
export function ribs(c: Carving, cx: number, base: number, R: number, h: number, z: number, n = 5): void {
  for (let k = 0; k < n; k++) { const q = 1 - k * 0.13; for (const d of [-1, 1]) for (let a = 0; a < 1.62; a += 0.02) { const x = cx + d * Math.cos(a) * R * q, y = base - Math.sin(a) * h * (1 - k * 0.05); const w = 2.6 - a * 0.8; limb(c, BONE, x, y, w * (1 - k * 0.1), x, y, w * (1 - k * 0.1), z - k * 1.6, { t: -k * 0.09 + 0.02 }); } }
  for (let k = 0; k < 5; k++) egg(c, BONE, cx, base - h + 2 + k * 2, 3.4 - k * 0.4, 2, z + 2 - k * 0.6, 1, 0.04);
}

/** The far wall of a ruin on the road, its windows long since open to the weather. */
function ruin(): Pixmap {
  const s = STONE.moon;
  const c = new Carving(PLATE.w, PLATE.h, 269, true);
  ashlar(c, s, 0, 0, PLATE.w, 160, { z: 0, high: [8, 12], long: [12, 26], seed: 27, wrap: true, worn: 0.6, uneven: 1.3 });
  for (let i = 0; i < 4; i++) {
    const cx = i * 96 + 48;
    pier(c, s, i * 96, 34, 157, 2, { half: 6, plain: true, seed: i + 3 });
    if (i % 2 === 0) traceried(c, s, cx, 112, 19, 66, 0, { broken: 0.34, seed: i + 2, lights: 2 });
    else if (i === 1) { niche(c, s, cx, 140, 17, 88, 0, { deep: 7, k: 1.3 }); mourner(c, s, cx, 139, 56, -5, { t: 0.05, turn: 1 }); }
    else { niche(c, s, cx, 156, 21, 104, 0, { deep: 8, k: 1.2, sill: false }); tomb(c, s, cx, 156, 34, -4, { t: 0.04 }); }
  }
  frieze(c, s, 0, PLATE.w, 18, 0.6, 14);
  // Where the wall has gone altogether.
  for (let y = 0; y < 160; y++) for (let x = 0; x < PLATE.w; x++) { const n = Math.floor(x / 10) * 10, m = Math.floor(y / 9) * 9; if (c.rough(n + 60, m, 44, 2) + c.rough(n, m, 12, 1) * 0.3 > 0.34 && y < 100) c.hole(x, y); }
  moss(c, 0, PLATE.w, 60, 160, 0.3);
  streaks(c, 0, PLATE.w, 30, 150, 30, 8, 0.1);
  return c.lit({ base: 0.4, gain: 0.42, cast: 0.22, seed: 12 });
}
/** Every plate that repeats: the delves' own walls (delves.ts) and the ruins' back. */
export const PLATES: Readonly<Record<string, () => Pixmap>> = { ruin };

// ── The three houses ──────────────────────────────────────────────────────────────────────────────────────────────

const FLOOR = 192;
const near = (list: ReadonlyArray<readonly [number, number, number]>) => (x: number, y: number) => { let f = 0; for (const [a, b, R] of list) f = Math.max(f, 1 - Math.hypot(x - a, (y - b) * 0.9) / R); return Math.max(0, f); };
const dusk = (y: number) => -Math.max(0, 1 - (y - 30) / 70) * 0.16;

function hallWall(): Pixmap {
  const W = 464;
  const s = STONE.oath;
  const c = new Carving(W, FLOOR + 32, 281);
  ashlar(c, s, 0, 0, W, FLOOR + 32, { z: 0, high: [9, 12], long: [14, 26], seed: 81, worn: 0.14, uneven: 0.5 });
  const at = [18, 88, 136, 184, 232, 280, 328, 376, 424, 458];
  for (let i = 0; i + 1 < at.length; i++) { const w = at[i + 1] - at[i]; if (w > 40) bay(c, s, at[i] + 5, at[i + 1] - 5, i === 0 ? 92 : 78, 1, { k: 1.1, width: 6 }); }
  // Names, cut small, row on row: the wall is the memory.
  for (let y = 158; y < 190; y++) for (let x = 0; x < W; x++) c.put(x, y, WOOD, 1 + (y === 158 ? 1.6 : 0) + c.rough(x * 0.4, y * 2, 5), 0.02);
  for (let x = 6; x < W - 6; x += 16) { for (let y = 163; y < 187; y++) for (let i = 0; i < 12; i++) { const e = Math.min(i, 11 - i, y - 163, 186 - y); c.put(x + i, y, WOOD, e < 1 ? 0 : e < 2 ? 2.4 : 1.4, e < 1 ? -0.1 : 0.03); } flameAt(c, GOLD, x + 5.5, 181, 3.4, 2, -0.16); }
  turned(c, WOOD, W / 2, 156, [[2, W / 2, 3], [1, W / 2, 1.6]], 0, { flat: true, t: 0.1 });
  for (let i = 0; i < at.length; i++) pier(c, s, at[i], 60, FLOOR, 4, { half: 5.4, plain: i % 2 === 1, seed: i + 5 });
  frieze(c, s, 0, W, 34, 1, 91);
  for (const x of at) egg(c, GOLD, x, 56, 3, 3, 8, 1, 0);
  return c.lit({ base: 0.42, warm: near([[72, 116, 74], [438, 116, 74]]), add: (_x, y) => dusk(y), seed: 5 });
}
function libraryWall(): Pixmap {
  const W = 480;
  const s = STONE.crypt;
  const c = new Carving(W, FLOOR + 32, 283);
  ashlar(c, s, 0, 0, W, FLOOR + 32, { z: 0, high: [9, 12], long: [14, 26], seed: 83, worn: 0.14, uneven: 0.5 });
  const r = rng(77);
  // Lancets of violet glass over a gallery; more books behind its rail than below it.
  for (let k = 0; k < 7; k++) {
    const cx = 120 + k * 48;
    for (let y = 60; y < 104; y++) for (let x = cx - 20; x <= cx + 20; x++) c.put(x, y, WOOD, -3, -0.28);
    if (k % 2) traceried(c, s, cx, 96, 13, 62, 0.6, { glass: VIOLET, glow: (x, y) => 0.18 - Math.hypot(x - cx, y - 74) * 0.008, seed: k + 1 });
    else {
      const B = [CLOTH, wash(STONE.oath, hex('#4b6e5b'), 0.8), VIOLET, JAR];
      for (const y of [70, 84, 98]) { for (let x = cx - 18; x < cx + 17; ) { const w = 2 + Math.floor(r() * 2), h = 7 + Math.floor(r() * 5), b = B[Math.floor(r() * 4)]; for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) c.put(x + i, y - 1 - j, b, -1 - Math.abs(i - w / 2), -0.12 + (j === h - 1 ? 0.08 : 0)); x += w + (r() < 0.16 ? 2 : 0); } for (let x = cx - 20; x <= cx + 20; x++) { c.put(x, y, WOOD, 1, 0.04); c.put(x, y + 1, WOOD, 0.4, -0.08); } }
      mould(c, s, lancet(cx, 62, 20, 104, 1.1), [cx - 20, 40, cx + 20, 104], [{ from: -1, to: 2, z: 2, as: 'roll' }, { from: 2, to: 5, z: 1, as: 'flat' }], { stones: 15, cx, cy: 62, base: 104 });
    }
  }
  for (let k = 0; k <= 7; k++) pier(c, s, 96 + k * 48, 44, 106, 3, { half: 4, plain: true, seed: k });
  // The gallery's floor and its rail of turned oak.
  for (let x = 88; x < 442; x++) for (let j = 0; j < 5; j++) c.put(x, 104 + j, WOOD, 6 - j * 0.6, 0.08 - j * 0.04);
  for (let x = 90; x < 440; x += 6) turned(c, WOOD, x, 92, [[2, 1.4, 1], [4, 0.9, 0], [3, 1.6, 1], [3, 0.9, 0]], 7, { t: 0.06 });
  for (let x = 88; x < 442; x++) { c.put(x, 90, WOOD, 9, 0.2); c.put(x, 91, WOOD, 8.4, 0); }
  // An armillary sphere where there are no shelves, and the ladder.
  for (const [R, q] of [[17, 1], [17, 0.35], [13, 0.7]]) for (let a = 0; a < 6.3; a += 0.03) c.put(52 + Math.cos(a) * R * q, 84 + Math.sin(a) * R, GOLD, 4, -0.08 + Math.cos(a) * -0.1);
  egg(c, GOLD, 52, 84, 4, 4, 4, 1, 0); turned(c, WOOD, 52, 102, [[4, 2, 2], [3, 8, 3], [2, 11, 3]], 1, { t: 0.04 });
  for (const d of [0, 11]) limb(c, WOOD, 446 + d, 190, 1.4, 440 + d, 92, 1.3, 9, { t: 0.1 }); for (let y = 100; y < 190; y += 9) for (let x = 0; x < 11; x++) c.put(446 - (190 - y) * 0.061 + x, y, WOOD, 10, 0.1);
  frieze(c, s, 0, W, 33, 1, 93);
  pier(c, s, 20, 60, FLOOR, 4, { half: 6 }); pier(c, s, 470, 60, FLOOR, 4, { half: 6 });
  return c.lit({ base: 0.44, warm: near([[72, 116, 80], [456, 116, 70]]), add: (_x, y) => dusk(y) * 0.7, seed: 6 });
}
function guildWall(): Pixmap {
  const W = 416;
  const s = STONE.oath;
  const PLASTER = ramp('17130f 2d251d 4a3e31 6b5c48 8c7a60 a99879 c5b697 ddd0b3');
  const c = new Carving(W, FLOOR + 32, 287);
  for (let y = 0; y < FLOOR + 32; y++) for (let x = 0; x < W; x++) c.put(x, y, PLASTER, c.rough(x, y, 10) * 1.6, -0.2 + c.rough(x, y + 90, 26) * 0.16);
  const beam = (x0: number, y0: number, x1: number, y1: number, R = 3, z = 4) => limb(c, WOOD, x0, y0, R, x1, y1, R, z, { deep: 0.4, t: 0.02 });
  ashlar(c, s, 0, 146, W, 78, { z: 1, high: [9, 12], long: [14, 26], seed: 87, worn: 0.3 });
  for (let x = 0; x < W; x++) for (let j = 0; j < 5; j++) c.put(x, 142 + j, WOOD, 5 - j * 0.4, 0.06 - j * 0.03);
  for (const x of [20, 98, 184, 262, 338, 400]) { beam(x, 32, x, 144, 4); for (const d of [-1, 1]) beam(x + d * 3, 74, x + d * 28, 42, 2.4, 3); turned(c, WOOD, x, 70, [[2, 6, 2], [3, 5, 1]], 6, { flat: true, t: 0.08 }); }
  for (let x = 0; x < W; x++) for (let y = 34; y < 44; y++) c.put(x, y, WOOD, 6 - Math.abs(y - 38) * 0.3 + c.rough(x * 0.3, y * 2, 5) * 1.2, 0.02);
  // Two windows on the lit street, shields, the great hart's head over the hearth, and a chart of the roads.
  for (const cx of [59, 370]) { traceried(c, WOOD, cx, 128, 15, 88, 1, { glass: AMBERPANE, glow: (x, y) => 0.12 - Math.hypot(x - cx, y - 100) * 0.006, seed: cx, k: 1.1 }); }
  const hx = 300;
  ashlar(c, s, hx - 34, 44, 68, 148, { z: 5, high: [8, 11], long: [10, 18], seed: 88, worn: 0.3 });
  { const sd = lancet(hx, 158, 23, 191, 1); inside(sd, [hx - 23, 130, hx + 23, 191], (x, y) => c.put(x, y, EMBERGLASS, -4, 0.22 - Math.hypot((x - hx) / 23, (184 - y) / 38) * 0.6 + c.rough(x, y, 3) * 0.24)); for (let k = 0; k < 3; k++) limb(c, WOOD, hx - 15 + k * 5, 188 - k * 3, 2.6, hx + 14 - k * 4, 187 - k * 3, 2.6, -2, { t: -0.1 }); mould(c, s, sd, [hx - 23, 130, hx + 23, 191], [{ from: 0, to: 6, z: 7, as: 'flat', t: 0.06 }], { stones: 13, cx: hx, cy: 158, base: 191 }); turned(c, s, hx, 124, [[3, 40, 5], [3, 37, 3]], 5, { flat: true, t: 0.06 }); }
  egg(c, WOOD, hx, 96, 9, 11, 7, 0.3, 0.06); limb(c, LINEN, hx, 86, 4.6, hx, 103, 2.6, 10, { t: -0.08 }); for (const d of [-1, 1]) { limb(c, BONE, hx + d * 3, 85, 1.4, hx + d * 15, 73, 1.1, 11, { t: 0.02 }); limb(c, BONE, hx + d * 15, 73, 1.1, hx + d * 19, 58, 0.7, 11, { t: 0.02 }); limb(c, BONE, hx + d * 11, 77, 0.9, hx + d * 9, 64, 0.6, 11); limb(c, BONE, hx + d * 16, 68, 0.8, hx + d * 25, 63, 0.5, 11); c.put(hx + d * 3, 91, WOOD, 14, -0.4); }
  for (const [x, y, k] of [[207, 84, 0], [207, 116, 1], [152, 58, 2]]) { const R = 11; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j); if (d > R) continue; c.put(x + i, y + j, d > R - 2 || d < 2.6 ? IRON : (k + (i > 0 ? 1 : 0) + (j > 0 ? 1 : 0)) % 2 ? CLOTH : WOOD, 4 + Math.sqrt(1 - (d / (R + 1)) ** 2) * 4, d > R - 2 ? 0.1 : d < 2.6 ? 0.24 : 0.04); } }
  for (let y = 88; y < 132; y++) for (let x = 106; x < 134; x++) { const e = Math.min(x - 106, 133 - x, y - 88, 131 - y); const road = Math.abs(y - 110 - Math.sin((x - 106) / 5) * 8) < 1 || (Math.abs(x - 120 - Math.sin(y / 5) * 3) < 1 && y > 100); c.put(x, y, e < 2 ? WOOD : LINEN, e < 2 ? 4 : 2.6 + Math.sin((x - 106) / 5) * 0.4, e < 2 ? 0.04 : road ? -0.3 : ((x * 7 + y * 3) % 23 === 0 ? -0.16 : 0.02)); }
  return c.lit({ base: 0.44, warm: near([[72, 116, 70], [232, 116, 70], [300, 178, 84]]), warmth: hex('#c86a30'), add: (_x, y) => dusk(y), seed: 7 });
}
/** The end of the Colosseum's ring: tier on tier of blind arches, and at the foot of it the gate the beasts come by. */
function ringWall(): Pixmap {
  const W = 72, H = 288;
  const s = STONE.pit;
  const c = new Carving(W, H, 271, false);
  const r = rng(977);
  ashlar(c, s, 0, 0, W, H, { z: 0, high: [9, 13], long: [14, 26], seed: 71, worn: 0.6, uneven: 1 });
  for (const y of [40, 116, 192]) { turned(c, s, 34, y, [[3, 36, 5], [2, 35, 3], [3, 34, 1.6]], 0, { flat: true, t: 0.06 }); for (let x = 5; x < W - 4; x += 10) for (let j = 0; j < 6; j++) for (let i = -2; i <= 2 - (j > 3 ? 1 : 0); i++) c.put(x + i, y + 8 + j, s, 3 - j * 0.4, 0.02); }
  for (const y of [104, 180]) for (const x of [17, 50]) {
    niche(c, s, x, y, 11, y - 38, 0.6, { deep: 7, k: 1.05 });
    if ((x + y) % 4 === 1) skull(c, x - 3, y - 9, 0, r, 0.02); else { for (let k = 0; k < 3; k++) skull(c, x - 8 + k * 5, y - 8 - (k % 2), -1, r, 0); longBone(c, x - 8, y - 2, 13, 0, 0.1); }
  }
  // The jaw.
  const sd = lancet(35, H - 50, 25, H, 1.02);
  const top = H - 50 - headOf(25, 1.02);
  inside(sd, [10, top, 60, H - 1], (x, y) => c.put(x, y, s, -12, -0.5));
  mould(c, s, sd, [10, top, 60, H - 1], [{ from: 0, to: 2, z: 1, as: 'cove', t: -0.1 }, { from: 2, to: 9, z: 5, as: 'flat', t: 0.06 }], { stones: 17, cx: 35, cy: H - 50, base: H });
  for (let i = -3; i <= 3; i++) limb(c, IRON, 35 + i * 7, top + Math.abs(i) * 2.4, 1.3, 35 + i * 7, H, 1.3, -3, { t: 0.06 });
  for (let y = H - 56; y < H; y += 13) limb(c, IRON, 11, y, 1.2, 59, y, 1.2, -2, { t: 0.08 });
  for (let i = -4; i <= 4; i++) { const x = 35 + i * 5.2, y = top + 1 + Math.abs(i) ** 1.7 * 1.5, L = 13 - Math.abs(i); for (let j = 0; j < L; j++) { const w = 2.5 * (1 - (j / L) ** 1.8); for (let q = -w; q <= w; q++) c.put(x + q, y + j, BONE, 8 - Math.abs(q), 0.08 - (j / L) * 0.1); } }
  skull(c, 32, Math.round(top) - 15, 8, r, 0.1);
  for (const x of [7, 63]) { chain(c, x, 206, 238, 6, 0.06); skull(c, x - 3, 238, 6, r, 0.06); }
  streaks(c, 0, W, 20, H, 12, 31, 0.13);
  // It is an end: past its edge there is only the ring.
  for (let y = 0; y < H; y++) for (let x = 64 + Math.round(Math.sin(y * 1.7) * 0.4 + (Math.floor(y / 11) % 2)); x < W; x++) c.hole(x, y);
  return c.lit({ base: 0.46, gain: 0.42, cast: 0.2, grain: 0.1, seed: 9, add: (_x, y) => -Math.max(0, 1 - y / 200) * 0.16 });
}
/** The wall round the sand, 244 across and joining itself: its first 30 rows stand clear above the cornice. */
function ringFace(): Pixmap {
  const W = 244, TOP = 30, H = TOP + 66;
  const s = STONE.pit;
  const c = new Carving(W, H, 272, true);
  const r = rng(1203);
  ashlar(c, s, 0, TOP, W, H - TOP, { z: 0, high: [10, 14], long: [18, 34], seed: 73, worn: 0.7, uneven: 1.1, wrap: true });
  // What is behind the wall looks out through it: low barred mouths, and between them what the waiting did to the stone.
  for (const x of [0, 122]) {
    const y1 = H - 6, half = 15;
    const sd = lancet(x, y1 - 14, half, y1, 1.0);
    const top = y1 - 14 - headOf(half, 1.0);
    inside(sd, [x - half - 6, top - 6, x + half + 6, y1], (a, b) => c.put(a, b, s, -11, -0.44));
    mould(c, s, sd, [x - half - 6, top - 6, x + half + 6, y1], [{ from: 0, to: 2, z: 0.6, as: 'cove', t: -0.12 }, { from: 2, to: 7, z: 3.4, as: 'flat', t: 0.05 }], { stones: 9, cx: x, cy: y1 - 14, base: y1 + 1 });
    for (let i = -2; i <= 2; i++) limb(c, IRON, x + i * 5.4, top + Math.abs(i) * 3, 1.1, x + i * 5.4, y1, 1.1, -2, { t: 0.1 });
    limb(c, IRON, x - half + 1, y1 - 11, 1, x + half - 1, y1 - 11, 1, -1.4, { t: 0.1 });
    if (x) for (const a of [-3, 2]) { c.put(x + a, top + 14, EMBERGLASS, -4, 0.3); c.put(x + a + 1, top + 14, EMBERGLASS, -4, 0.1); }
    else { limb(c, BONE, x - 7, top + 17, 1.1, x - 8, top + 24, 1, 1.4); for (let k = 0; k < 4; k++) limb(c, BONE, x - 8 + k * 1.6, top + 23, 0.5, x - 9 + k * 1.9, top + 28, 0.4, 1.6, { t: 0.05 }); }
  }
  for (const [x, y, n] of [[26, 56, 4], [92, 60, 3], [146, 54, 3], [214, 58, 4]] as const) for (let k = 0; k < n; k++) for (let j = 0; j < 17 - k * 2; j++) { c.nudge(x + k * 4 + Math.round(j * 0.35), y + j, -1.2, -0.17); c.nudge(x + k * 4 + 1 + Math.round(j * 0.35), y + j, 0.4, 0.08); }
  for (const x of [38, 204]) { chain(c, x, 40, 62, 3, 0.06); egg(c, IRON, x + 1, 65, 3.4, 3.2, 3, 1.4, 0.06); egg(c, s, x + 1, 65, 1.6, 1.5, -1, 0.4, -0.3); }
  // The cornice, a skull set in every span.
  for (let x = 0; x < W; x++) for (let j = 0; j < 9; j++) c.put(x, TOP - 5 + j, s, [6, 6.6, 6.6, 4, 2, 2, 2, 4, 2][j], [0.34, 0.16, 0.06, -0.12, -0.2, -0.08, -0.08, 0.06, -0.24][j] - ((x + 9) % 27 === 0 ? 0.2 : 0));
  for (let x = 6; x < W; x += 20.33) if (Math.abs(((x + 61) % 122) - 0) > 9 && Math.abs(((x + 61) % 122) - 122) > 9) skull(c, x - 3, TOP - 1, 6, r, 0.02);
  // The pillars: a beast's spine up each, a horned mask, and the iron bowl.
  for (const [n, x] of [61, 183].entries()) {
    for (let y = TOP - 13; y < H; y++) for (let i = -9; i <= 9; i++) c.put(x + i, y, s, 6 - Math.max(0, Math.abs(i) - 6) * 1.4, Math.abs(i) === 7 ? 0.14 : Math.abs(i) > 7 ? -0.04 : -0.2);
    turned(c, s, x, H - 9, [[2, 10, 7], [3, 11, 8], [4, 12, 9]], 0, { flat: true, t: 0.08 });
    for (let y = TOP + 13, k = 0; y < H - 11; y += 6, k++) {
      egg(c, BONE, x, y, 3.4, 2.6, 7, 2.4, 0.02);
      for (const d of [-1, 1]) { limb(c, BONE, x + d * 3, y, 1.3, x + d * 7, y + 2.4, 0.6, 7, { t: 0.02 }); }
      c.nudge(x, y + 3, -1, -0.14);
      if ((k + n) % 4 === 3) c.nudge(x + 2, y, -1, -0.2);
    }
    const y = TOP + 1;
    for (const d of [-1, 1]) { limb(c, BONE, x + d * 5, y - 2, 2, x + d * 11, y - 5, 1.6, 10); limb(c, BONE, x + d * 11, y - 5, 1.6, x + d * 13, y - 13, 0.6, 10, { t: 0.06 }); }
    egg(c, BONE, x, y - 1, 6.6, 6, 9, 3, 0.08);
    egg(c, BONE, x, y + 6, 4, 4.6, 9, 2.4, 0.02);
    for (const d of [-1, 1]) { egg(c, s, x + d * 3, y + 1, 1.9, 1.7, 2, 0.4, -0.4); c.put(x + d * 3, y + 1, EMBERGLASS, 3, 0.3); }
    for (let j = 0; j < 3; j++) c.put(x, y + 4 + j, s, 3, -0.4);
    for (let i = -3; i <= 3; i += 2) for (let j = 0; j < 2; j++) c.put(x + i, y + 9 + j, BONE, 12, 0.2);
    // The bowl, on three iron claws.
    for (let j = 0; j < 8; j++) { const h = [12, 11.6, 10.6, 10, 9, 7, 5, 4][j]; for (let i = -h; i <= h; i++) c.put(x + Math.round(i), 4 + j, IRON, 13 - (Math.abs(i) / h) ** 2 * 4, j === 0 ? 0.42 : j === 1 ? 0.1 : j === 3 && Math.round(i) % 4 === 0 ? 0.26 : 0.02 - j * 0.02); }
    for (const d of [-1, 0, 1]) limb(c, IRON, x + d * 6, 10, 1.4, x + d * 8, 18, 1.2, 12, { t: 0.06 });
  }
  streaks(c, 0, W, TOP + 6, H, 22, 37, 0.15);
  const p = c.lit({ base: 0.5, gain: 0.44, cast: 0.22, grain: 0.1, seed: 11, add: (x, y) => {
    // Dark up under the cornice and down by the sand; the bowls' fire on the stone about them.
    const v = (y - TOP) / 66;
    const fire = Math.min(Math.hypot((x - 61) / 46, (y - TOP) / 40), Math.hypot((x - 183) / 46, (y - TOP) / 40));
    return (y < TOP + 4 ? 0 : -0.2 + Math.sin(Math.min(1, Math.max(0, v)) * Math.PI) * 0.06) + Math.max(0, 1 - fire) * 0.24;
  } });
  return p;
}
export const HOUSE_WALLS: Readonly<Record<string, () => Pixmap>> = { hall: hallWall, library: libraryWall, guild: guildWall, ring: ringWall, ringface: ringFace, rim: rimWall, relics: ringRelics };

/** What the sand gives back (six pieces, 22 × 14 each) and, last, the corbel under a ledge (18 × 18). */
function ringRelics(): Pixmap {
  const c = new Carving(152, 18, 1961), r = rng(1962), at = (k: number) => k * 22;
  skull(c, at(0) + 6, 5, 3, r, 0.2);
  longBone(c, at(1) + 2, 8, 17, 3, 0.24); longBone(c, at(1) + 6, 4, 11, 2, 0.12);
  for (let j = 0; j < 13; j++) for (let i = 0; i < 2; i++) c.put(at(2) + 5 + j, 12 - Math.floor(j * 0.7) + i, IRON, 3, i ? -0.04 : 0.36); limb(c, GOLD, at(2) + 3, 8, 1, at(2) + 8, 13, 1, 4, { t: 0.04 });
  egg(c, IRON, at(3) + 10, 9, 6.4, 6, 3, 1, 0.16); for (let x = 5; x < 16; x++) c.put(at(3) + x, 9, IRON, 5, x === 10 ? 0.3 : -0.3); for (let y = 9; y < 14; y++) c.put(at(3) + 10, y, IRON, 7, 0.26); limb(c, CLOTH, at(3) + 10, 3, 1.6, at(3) + 17, 6, 0.8, 5, { t: 0.1 });
  egg(c, WOOD, at(4) + 10, 10, 8.4, 5, 3, 0.6, 0.12); for (let a = 0; a < 6.28; a += 0.05) c.put(at(4) + 10 + Math.cos(a) * 8.4, 10 + Math.sin(a) * 5, IRON, 5, 0.16); egg(c, IRON, at(4) + 10, 9, 2.6, 1.8, 7, 1, 0.2);
  for (let k = 0; k < 4; k++) for (let j = 0; j < 9 - Math.abs(k - 1.4); j++) c.put(at(5) + 3 + k * 4 + Math.round(Math.sin((j / 9) * 2) * 3), 13 - j, BONE, 3, 0.2 - j * 0.01);
  for (let k = 0; k < 6; k++) for (let y = 13 + (k % 3); y < 18; y++) for (let x = 0; x < 22; x++) c.hole(at(k) + x, y);
  const X = 141; for (let y = 0; y < 17; y++) { const half = y < 4 ? 8 : 8 - ((y - 4) / 13) ** 0.8 * 6; for (let x = -8; x <= 8; x++) if (Math.abs(x) <= half) c.put(X + x, y, STONE.crypt, y < 4 ? 4 : 2 + Math.sqrt(Math.max(0, half * half - x * x)) * 0.6, y === 0 ? 0.1 : y === 3 ? -0.14 : 0.02); } skull(c, X - 4, 6, 7, r, 0.02);
  return c.lit({ base: 0.5, gain: 0.44, cast: 0.16, seed: 1963 });
}

/** The far side of the Colosseum (T-171): two storeys of arches open to the night, fallen in where the moon stands. */
function rimWall(): Pixmap {
  const W = 480, H = 190, c = new Carving(W, H, 1931, true), s = STONE.crypt, r = rng(1932), gap = 250;
  const fallen = (x: number) => { const d = Math.min(Math.abs(x - gap), W - Math.abs(x - gap)), v = Math.min(1, Math.max(0, (d - 44) / 62)); return 118 - v * v * (3 - 2 * v) * 92 + (c.rough(x, 3, 11, 2) + 0) * (v < 1 ? 22 : 9) + (Math.floor(x / 9) % 3) * (v < 1 ? 3 : 0); };
  ashlar(c, s, 0, 10, W, H - 10, { z: 0, high: [8, 11], long: [14, 26], seed: 1933, uneven: 0.9, worn: 0.5, wrap: true });
  const storey = (base: number, tall: number, half: number, step: number) => { for (let x = step / 2; x < W; x += step) { const sp = base - tall + half, sd = lancet(x, sp, half, base, 1.02), box = [x - half, base - tall - 1, x + half, base] as const; inside(sd, box, (X, y) => c.hole(X, y)); mould(c, s, sd, box, [{ from: 0, to: 1.8, z: 3, as: 'roll', t: 0.06 }, { from: 1.8, to: 6, z: 2.4, as: 'flat', t: 0 }], { stones: 13, cx: x, cy: sp, base }); skull(c, x, base - tall - 4, 6, r, 0.1); const q = x + step / 2; for (let y = base - tall - 6; y < base; y++) for (let i = -3; i <= 3; i++) c.put(q + i, y, s, 3 + Math.sqrt(12 - i * i), 0.04); turned(c, s, q % W, base - tall - 8, [[2, 6, 5], [2, 4.6, 4]], 2, { flat: true, t: 0.08 }); } for (let x = 0; x < W; x++) for (let j = 0; j < 6; j++) c.put(x, base + j, s, 5 - Math.abs(j - 1) * 0.7 - ((x + 2) % 9 < 2 && j > 3 ? 2 : 0), j === 0 ? 0.2 : j > 3 ? -0.2 : 0.04); };
  storey(82, 40, 14, 48); storey(152, 56, 18, 60);
  for (let x = 0; x < W; x++) { const t = fallen(x); for (let y = 0; y < t; y++) c.hole(x, y); if (t > 34) for (let j = 0; j < 3; j++) if (c.at(x, Math.round(t) + j) > 0) c.nudge(x, t + j, 1, 0.16 - j * 0.06); }
  // Those who built it still stand along the whole part of its crown.
  for (const [x, k] of [[24, 0], [72, 1], [120, 0], [384, 1], [432, 0], [474, 1]] as const) { const b = Math.round(fallen(x)) + 3; if (k) knight(c, s, x, b, 30, 3, { t: 0.02 }); else angel(c, s, x, b, 32, 3, { t: 0.02 }); }
  return c.lit({ base: 0.54, gain: 0.5, cast: 0.16, seed: 1934 });
}
