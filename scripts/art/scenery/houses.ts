/** The town of Feilheim and what else the realms have built (T-170): each front carved whole, larger than the old ones. */
import { hex } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { angel, banner, chain, flameAt, frieze, knight, moss, mourner, niche, pier, skull, streaks, traceried } from './ornament.ts';
import { piece, type Prop } from './props.ts';
import { BONE, EMBERGLASS, GOLD, IRON, STONE, WOOD } from './ramps.ts';

const SLATE = ramp('0a0b12 131520 1e2130 2c3044 3d435a 545b73 737a8e 979cab');
const PLUM = ramp('0d0a15 191427 28203c 3b3056 514474 6d5f92 9085b1 b4acca');
const RUST = ramp('10090c 20100f 361a17 512720 6f3a2b 8f543b ae7752 c89c74');
const PLASTER = ramp('17130f 2d251d 4a3e31 6b5c48 8c7a60 a99879 c5b697 ddd0b3');
/** Bone that has stood out in the weather until it is nearly stone. */
const OLD = ramp('100c0f 211a1c 372c2b 51433d 70604f 8f7d64 b09d7e d3c29e');
const VIOLETGLASS = ramp('120d20 21173a 372760 553f8c 7a62b6 a48fd8 cfc2f0 f1ebff');

type Within = (x: number, y: number) => number;
/** Slates on a slope: each row lapping the one below, no two quite alike. \`sd\` < 0 is roof. */
export function slates(c: Carving, r: Ramp, sd: Within, box: readonly [number, number, number, number], z: number, o: { row?: number; wide?: number; round?: (x: number, y: number) => number; t?: number } = {}): void {
  const { row = 5, wide = 6, round, t = 0 } = o;
  for (let y = Math.floor(box[1]); y <= box[3]; y++)
    for (let x = Math.floor(box[0]); x <= box[2]; x++) {
      if (sd(x, y) >= 0) continue;
      const k = Math.floor((y - box[1]) / row);
      const j = (y - box[1]) % row;
      const X = x + (k % 2) * Math.floor(wide / 2) + 600;
      const i = X % wide;
      const n = Math.floor(X / wide);
      const own = ((n * 73 + k * 151 + ((n * k) % 13) * 17) % 17) / 17 - 0.5;
      const gap = i === 0 || (j === row - 1 && (i === 1 || i === wide - 1));
      if (own > 0.44 && (n + k) % 3 === 0) { c.put(x, y, r, z - 1.4 + (round?.(x, y) ?? 0), t - 0.22); continue; }
      c.put(x, y, r, z + (j / row) * 1.9 + own * 0.5 + (round?.(x, y) ?? 0) - (gap ? 1.4 : 0), t + own * 0.12 - (gap ? 0.1 : 0) + (j === row - 1 ? 0.05 : 0));
    }
}
/** A pointed doorway with its orders, its oak and its iron. */
export function doorway(c: Carving, s: Ramp, cx: number, base: number, half: number, spring: number, z: number): void {
  const sd = lancet(cx, spring, half, base, 1.3);
  const box = [cx - half, spring - half * 1.6, cx + half, base] as const;
  inside(sd, box, (x, y, d) => {
    const i = Math.floor(x - cx + 50);
    c.put(x, y, WOOD, z - 4 - (i % 5 === 0 ? 1.2 : 0) + c.rough(x * 3, y * 0.6, 5) * 0.8, 0.12 + (((Math.floor(i / 5) * 37) % 5) - 2) * 0.02 - Math.max(0, d + 3) * 0.06 - (Math.round(x - cx) === 0 ? 0.2 : 0));
  });
  for (const y of [spring + 2, base - 8]) for (let x = cx - half + 1; x < cx + half; x++) { c.put(x, y, IRON, z - 2, 0.16); c.put(x, y + 1, IRON, z - 2.6, -0.06); }
  for (const d of [-1, 1]) c.put(cx + d * 3, Math.round((spring + base) / 2) + 2, GOLD, z, 0.2);
  mould(c, s, sd, box, [{ from: 0, to: 2, z: z - 1, as: 'cove', t: -0.1 }, { from: 2, to: 4, z: z + 1, as: 'roll' }, { from: 4, to: 5, z: z - 0.4, as: 'flat', t: -0.1 }, { from: 5, to: 7.4, z: z + 2, as: 'roll', t: 0.03 }], { stones: 13, cx, cy: spring, base });
  for (const d of [-1, 1]) turned(c, s, cx + d * (half + 4), spring - 3, [[2, 4, 2], [2, 3, 1.4]], z + 2, { t: 0.06 });
  turned(c, s, cx, base - 1, [[2, half + 9, 3]], z, { flat: true, t: 0.08 });
}
/** A narrow lit window. */
export function lit(c: Carving, s: Ramp, cx: number, base: number, half: number, spring: number, z: number, glass: Ramp = EMBERGLASS, much = 0.3): void {
  const sd = lancet(cx, spring, half, base, 1.4);
  const box = [cx - half, spring - half * 1.8, cx + half, base] as const;
  inside(sd, box, (x, y) => { const bar = (half > 3 && Math.round(x - cx) === 0) || (y - Math.round(spring)) % 6 === 0; c.put(x, y, bar ? IRON : glass, z - 2, bar ? -0.1 : much - (Math.abs(x - cx) / half) * 0.14 - ((base - y) / (base - box[1])) * 0.2); });
  mould(c, s, sd, box, [{ from: 0, to: 1.6, z: z + 1.2, as: 'roll', t: 0.04 }, { from: 1.6, to: 3.6, z: z + 0.8, as: 'flat' }], { stones: 9, cx, cy: spring, base });
  turned(c, s, cx, base, [[2, half + 4, 3]], z, { flat: true, t: 0.08 });
}
/** A pinnacled buttress. */
export function buttress(c: Carving, s: Ramp, cx: number, y0: number, base: number, half: number, z: number): void {
  for (let y = y0; y <= base; y++) { const step = y > (y0 + base) / 2 ? 1.6 : 0; const h = half + step; for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const j = (y - y0) % 11 === 10; c.over(x, y, s, z + 2.6 + step * 0.5 + c.rough(x, y, 6) * 0.8 - (j ? 1.2 : 0), (j ? -0.1 : 0) + 0.02); } }
  turned(c, s, cx, Math.round((y0 + base) / 2) - 1, [[1, half + 2.4, 5], [2, half + 1.6, 4]], z, { flat: true, t: 0.06 });
  turned(c, s, cx, y0 - 3, [[2, half + 2, 5], [2, half + 1, 4]], z, { flat: true, t: 0.06 });
  // Its pinnacle, crocketed.
  const top = y0 - 3 - half * 6;
  for (let y = Math.floor(top); y < y0 - 3; y++) { const v = (y - top) / (y0 - 3 - top); const h = 0.6 + v * (half + 0.4); for (let x = Math.ceil(cx - h); x <= cx + h; x++) c.put(x, y, s, z + 5 - Math.abs(x - cx) * 0.7, x > cx ? -0.06 : 0.04); if ((y - Math.floor(top)) % 5 === 4) for (const d of [-1, 1]) egg(c, s, cx + d * (h + 0.6), y, 1.2, 1.2, z + 4, 1, 0.05); }
  turned(c, s, cx, Math.floor(top) - 4, [[2, 1.2, 2], [2, 2, 3]], z + 2);
}
/** The Colosseum's way in: a broken ring of arches grown round the skull of something that lost there. */
function colosseumGate(): Prop {
  const s = STONE.cinder;
  return { name: 'col.gate.0', img: piece(196, 166, 911, (c, cx, b, r) => {
    // Three tiers of arcade, taller toward the middle, broken off at the top.
    const heights = [70, 98, 122, 128, 104, 126, 118, 90, 58];
    for (let i = 0; i < 9; i++) {
      const x0 = 8 + i * 20, top = b - heights[i];
      ashlar(c, s, x0, Math.floor(top), 20, heights[i] + 1, { z: 0, high: [6, 9], long: [9, 16], seed: 60 + i, worn: 0.6, uneven: 1 });
      for (let x = x0; x < x0 + 20; x++) { const gone = Math.max(0, c.rough(x, 5, 6, 2) * 14 + 4); for (let y = Math.floor(top) - 1; y < top + gone; y++) c.hole(x, y); }
      for (let t = b - 34; t > top + 22; t -= 34) {
        const sd = lancet(x0 + 10, t - 14, 6, t, 1.02);
        inside(sd, [x0 + 3, t - 24, x0 + 17, t], (x, y) => c.put(x, y, s, -6, -0.34));
        mould(c, s, sd, [x0 + 3, t - 24, x0 + 17, t], [{ from: 0, to: 2.6, z: 1.4, as: 'roll', t: 0.05 }], { stones: 11, cx: x0 + 10, cy: t - 14, base: t });
        turned(c, s, x0 + 10, t, [[2, 10, 3], [2, 10, 1.6]], 0, { flat: true, t: 0.08 });
      }
      for (let y = Math.floor(top) + 12; y < b; y++) for (let q = -1; q <= 1; q++) if (c.has(x0 + q, y)) c.put(x0 + q, y, s, 3 - Math.abs(q) * 1.2, 0.02);
    }
    // The way in lies under its teeth.
    const sk = b - 74;
    for (let y = b - 48; y <= b; y++) for (let x = cx - 27; x <= cx + 27; x++) { const depth = (b - y) / 48; c.put(x, y, EMBERGLASS, -10, -0.4 + Math.max(0, 0.34 - Math.hypot((x - cx) / 25, (y - b + 8) / 26) * 0.4) - depth * 0.08); }
    for (let k = 0; k < 6; k++) for (let x = cx - 24 + k; x <= cx + 24 - k; x++) { c.put(x, b - k * 4, s, -4 - k, 0.04 - k * 0.05); c.put(x, b - k * 4 - 1, s, -4 - k, 0.12 - k * 0.05); c.put(x, b - k * 4 + 1, s, -6 - k, -0.24); }
    // The skull: a dragon's or a giant's, nobody agrees. Dome, brow and cheekbones, then the hollows.
    const lump = (x: number, y: number, a: number, h: number, z: number, t = 0) => egg(c, OLD, cx + x, sk + y, a, h, z, 0.7, t);
    lump(0, -17, 33, 25, 3, -0.04); for (const d of [-1, 1]) lump(d * 14, -20, 19, 19, 5);
    for (let y = sk + 2; y < sk + 30; y++) { const v = (y - sk - 2) / 28, w = 25 - v * 6 + Math.sin(v * 9) * 0.8; for (let i = Math.ceil(-w); i <= w; i++) c.put(cx + i, y, OLD, 7 + Math.sqrt(1 - (i / (w + 0.6)) ** 2) * 6 + c.rough(cx + i, y, 7, 2) * 2, -0.02 - v * 0.04); }
    for (const d of [-1, 1]) {
      // Cheekbone and brow, thick as beams.
      limb(c, OLD, cx + d * 33, sk + 1, 4.6, cx + d * 17, sk + 14, 4, 13, { t: 0.02 }); limb(c, OLD, cx + d * 33, sk + 1, 4.6, cx + d * 30, sk - 16, 4, 10); limb(c, OLD, cx + d * 30, sk + 6, 4, cx + d * 25, sk + 26, 2.6, 9, { t: -0.04 });
      for (let j = -11; j <= 10; j++) for (let i = -12; i <= 12; i++) { const q = Math.hypot(i / 10.4, (j + i * d * 0.42) / 8); if (q < 1) c.put(cx + d * 17 + i, sk - 1 + j, q < 0.36 ? EMBERGLASS : OLD, -6 + q * 5, q < 0.36 ? 0.4 - q * 0.6 : -0.46 + q * 0.1); }
      limb(c, OLD, cx + d * 33, sk - 11, 3.4, cx + d * 6, sk - 3, 4.4, 15, { t: 0.06 });
      // Horns, ringed, one of them snapped.
      let x = cx + d * 28, y = sk - 26, a = d > 0 ? -0.35 : Math.PI + 0.35, R = 7;
      const n = d > 0 ? 30 : 19;
      for (let k = 0; k < n; k++) { const nx = x + Math.cos(a) * 2.6, ny = y + Math.sin(a) * 2.6; limb(c, OLD, x, y, R, nx, ny, R * 0.965, 8, { t: k % 3 === 0 ? -0.2 : -0.06 }); x = nx; y = ny; a -= d * 0.062; R *= 0.955; }
    }
    // The nose: a split spade, and the ridge above it.
    for (let j = 0; j < 14; j++) for (let i = -6; i <= 6; i++) { const w = 1 + j * 0.42 - (j > 10 ? (j - 10) * 1.2 : 0); if (Math.abs(i) <= w && Math.abs(i) > (j > 5 ? 0.6 : -1)) c.put(cx + i, sk + 5 + j, OLD, -3, -0.44); }
    limb(c, OLD, cx, sk - 22, 2.6, cx, sk + 3, 2, 14, { t: 0.05 });
    // Sutures, blows it did not feel, and three centuries of rain.
    for (let k = 0; k < 7; k++) { let x = cx + (k - 3) * 9 + r() * 4, y = sk - 40 + Math.abs(k - 3) * 3; const n = 10 + r() * 16; for (let q = 0; q < n; q++) { c.nudge(x, y, -1.8, -0.2); c.nudge(x + 1, y, 0.6, 0.06); x += (r() - 0.5) * 2.6; y += 1; } }
    for (const [i, j, R] of [[-19, -32, 3.4], [11, -36, 2.6]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.hypot(x, y) < R) c.put(cx + i + x, sk + j + y, OLD, -3, -0.42);
    for (let y = sk - 44; y < sk + 32; y++) for (let x = cx - 36; x <= cx + 36; x++) { const f = c.rough(x, y * 0.3, 5, 2); if (f > 0.16) c.nudge(x, y, -0.5, -0.07); else if (c.rough(x, y, 4) > 0.26) c.nudge(x, y, 0, 0.05); }
    // Teeth, long in front, each in its own socket.
    for (let i = -4; i <= 4; i++) { const L = [19, 13, 15, 12, 10][Math.abs(i)] + (i === 1 ? -7 : 0), x = cx + i * 4.9; for (let y = -7; y < 0; y++) for (let q = -1; q <= 1; q++) c.nudge(x + q, sk + 30 + y, 1.4 - Math.abs(q), 0.05); for (let j = 0; j < L; j++) { const w = 2.3 * (1 - (j / L) ** 2.2); for (let q = -w; q <= w; q++) c.put(x + q, sk + 29 + j, OLD, 12 - Math.abs(q), 0.14 - (j / L) * 0.12); } }
    moss(c, cx - 36, cx + 36, sk - 46, sk - 18, 0.14);
    // Bowls for the fires either side, on bundled spears.
    for (const d of [-1, 1]) { const x = cx + d * 45; for (let q = -2; q <= 2; q++) limb(c, IRON, x + q * 2.6, b, 1, x - q * 1.6, b - 40, 0.9, 16 - Math.abs(q), { t: 0.04 }); turned(c, IRON, x, b - 47, [[2, 9, 4], [2, 8, 3], [2, 6, 3], [2, 3, 2]], 16, { t: 0.1 }); turned(c, IRON, x, b - 22, [[2, 5, 2]], 17, { t: 0.1 }); }
    for (const d of [-1, 1]) { chain(c, cx + d * 34, b - 40, b - 22, 14, 0.06); skull(c, cx + d * 34 - 3, b - 22, 15, r, 0); }
    banner(c, 24, b - 78, 13, 46, 6, { torn: 0.9, device: 'sword', seed: 5 }); banner(c, 158, b - 72, 13, 44, 6, { torn: 1, device: 'sword', seed: 8 });
    weather(c, 71);
  }, { base: 0.44 }) };
}
/** A sign on an iron arm. */
function sign(c: Carving, cx: number, y: number, z: number, mark: 'flame' | 'book' | 'sword' | 'hammer'): void {
  for (let x = cx - 11; x <= cx + 11; x++) c.put(x, y - 5, IRON, z + 3, 0.1);
  for (const d of [-8, 8]) chain(c, cx + d, y - 4, y, z + 2, 0.1);
  for (let j = 0; j < 15; j++) for (let i = -11; i <= 11; i++) { const e = Math.min(11 - Math.abs(i), j, 14 - j); c.put(cx + i, y + j, e < 1 ? GOLD : WOOD, z + 3 + (e < 1 ? 1 : 0), e < 1 ? -0.06 : 0.02); }
  const p = (i: number, j: number, r: Ramp = GOLD, t = 0.16) => c.put(cx + i, y + 7 + j, r, z + 5, t);
  if (mark === 'flame') flameAt(c, GOLD, cx, y + 12, 5, z + 5, 0.1);
  else if (mark === 'book') for (let i = -6; i <= 6; i++) for (let j = -3; j <= 3; j++) p(i, j - (Math.abs(i) > 1 && Math.abs(i) < 5 ? 1 : 0), i === 0 ? WOOD : BONE, i === 0 ? -0.2 : (j + 9) % 2 && Math.abs(i) < 6 ? 0.1 : 0.34);
  else if (mark === 'sword') for (let k = -5; k <= 5; k++) { p(k, -k, IRON, 0.4); p(k + 1, -k, IRON, 0.1); p(k, k, IRON, 0.36); p(k - 1, k, IRON, 0.06); if (k === -3) for (const q of [-1, 1]) { p(k + q, -k + q); p(-k - q, -k + q); } }
  else { for (let k = -1; k <= 5; k++) p(0, k, WOOD, 0.4); for (let i = -5; i <= 5; i++) for (let j = -4; j <= -1; j++) p(i, j, IRON, j === -4 ? 0.44 : 0.14); }
}
const weather = (c: Carving, seed: number) => { streaks(c, 2, c.w - 2, 20, c.h - 10, Math.round(c.w / 7), seed, 0.08); moss(c, 0, c.w, c.h - 26, c.h, 0.26); };

/** The Hall of Memories: a chapter house under a great wheel of glass. */
const hall = (): Prop => ({ name: 'facade.hall', img: piece(152, 184, 301, (c, cx, b) => {
  const s = STONE.oath;
  const peak = 26, eave = 92;
  const gable: Within = (x, y) => Math.max(Math.abs(x - cx) - Math.min(50, (y - peak) * 0.76), y - b);
  // The nave's roof behind.
  slates(c, PLUM, (x, y) => Math.max(Math.abs(x - cx) - 60 + Math.max(0, 74 - y) * 0.2, 52 - y, y - 104), [cx - 62, 52, cx + 62, 104], -5, { t: -0.06 });
  ashlar(c, s, cx - 58, 100, 116, b - 99, { z: -3, high: [7, 10], long: [11, 20], seed: 4, uneven: 0.8 });
  for (const d of [-1, 1]) lit(c, s, cx + d * 55, 146, 3, 128, -3);
  ashlar(c, s, 0, peak, c.w, b - peak + 1, { z: 0, high: [7, 11], long: [11, 22], seed: 7, uneven: 0.9, worn: 0.4, when: (x, y) => gable(x, y) < 0 });
  // The coping, with crockets climbing it, and the figure at its head.
  for (let y = peak - 3; y < eave; y++) for (const d of [-1, 1]) { const e = (y - peak) * 0.76; for (let i = -1; i < 4; i++) c.put(cx + d * (e + i), y, s, 3.4 - Math.abs(i - 1) * 0.6, 0.06); if ((y - peak) % 9 === 5) egg(c, s, cx + d * (e + 4.6), y - 1, 2.2, 2, 4, 1, 0.04); }
  turned(c, s, cx, peak - 12, [[3, 2, 2], [2, 4, 3], [4, 2.4, 2], [3, 5, 3]], 1, { t: 0.05 });
  // The wheel.
  const wy = 78, R = 19;
  for (let y = wy - R - 7; y <= wy + R + 7; y++) for (let x = cx - R - 7; x <= cx + R + 7; x++) {
    const d = Math.hypot(x - cx, y - wy), a = Math.atan2(y - wy, x - cx);
    if (d > R + 6) continue;
    if (d > R) { c.put(x, y, s, 1 + Math.sin(((d - R) / 6) * Math.PI) * 2.8, 0.03); continue; }
    const g = Math.abs((((a / Math.PI / 2) * 12 + 24.5) % 1) - 0.5) * 2;
    const spoke = g > 1 - 1.5 / Math.max(3, d) * 1.6;
    const lobe = d > R - 5.6 && Math.hypot(g * d * 0.27, d - R + 5.6) > 4.4;
    if (spoke || lobe || Math.abs(d - 6) < 0.9) c.put(x, y, s, 1.4, 0.02);
    else c.put(x, y, d < 6 ? EMBERGLASS : Math.floor(((a / Math.PI / 2) * 12 + 24.5)) % 2 ? VIOLETGLASS : EMBERGLASS, -2, 0.24 - d * 0.012);
  }
  frieze(c, s, cx - 49, cx + 50, 106, 0.6, 12);
  for (const d of [-1, 1]) lit(c, s, cx + d * 35, 158, 5, 136, 0);
  for (const d of [-1, 1]) buttress(c, s, cx + d * 52, 88, b, 4.4, 1);
  doorway(c, s, cx, b, 13, b - 30, 1);
  sign(c, cx, 118, 1, 'flame');
  weather(c, 5);
}, { ink: false }) });

/** The Ancient Library: a tower that kept its roof when the rest of the school fell. */
const library = (): Prop => ({ name: 'facade.library', img: piece(130, 206, 302, (c, cx, b) => {
  const st = STONE.oath;
  const drum = (x: number, half: number) => Math.sqrt(Math.max(0, 1 - (x / (half + 0.5)) ** 2)) * 5 - 5;
  // The stair turret, and its own little spire.
  const tx = cx + 44;
  slates(c, SLATE, (x, y) => Math.max(Math.abs(x - tx) - (y - 62) * 0.36, y - 102), [tx - 16, 62, tx + 16, 102], -2, { row: 4, wide: 4, round: (x) => drum(x - tx, 14) });
  ashlar(c, st, tx - 12, 102, 25, b - 101, { z: -2, high: [7, 10], long: [8, 14], seed: 14, when: (x) => Math.abs(x - tx) <= 12 });
  for (let y = 102; y <= b; y++) for (let x = tx - 12; x <= tx + 12; x++) c.nudge(x, y, drum(x - tx, 12), 0);
  turned(c, st, tx, 100, [[2, 15, 3], [2, 13.4, 2]], -3, { flat: true, t: 0.05 });
  for (const y of [126, 158]) lit(c, st, tx, y, 2.4, y - 10, -1, VIOLETGLASS);
  turned(c, GOLD, tx, 54, [[5, 0.7, 1], [3, 2, 2]], 0);
  // The tower.
  const half = 35;
  ashlar(c, st, cx - half, 66, half * 2 + 1, b - 65, { z: 0, high: [7, 11], long: [11, 20], seed: 9, worn: 0.42 });
  slates(c, SLATE, (x, y) => Math.max(Math.abs(x - cx) - 1 - ((y - 12) / 56) ** 1.25 * 41, y - 68), [cx - 44, 12, cx + 44, 68], 1, { row: 5, wide: 6, round: (x, y) => { const h = 1 + ((y - 12) / 56) ** 1.25 * 41; return Math.sqrt(Math.max(0, 1 - ((x - cx) / (h + 1)) ** 2)) * 7 - 5; } });
  turned(c, GOLD, cx, 1, [[7, 0.7, 1], [2, 2.6, 2], [3, 1.4, 1.4]], 1, { t: 0.06 });
  // A lit dormer in the spire.
  for (let y = 34; y < 58; y++) { const h = Math.min(8, (y - 34) * 0.9); for (let x = cx - h; x <= cx + h; x++) c.put(x, y, st, 5 + (h - Math.abs(x - cx) < 2 ? 1.4 : 0), h - Math.abs(x - cx) < 2 ? 0.06 : -0.02); }
  lit(c, st, cx, 56, 2.6, 49, 5, VIOLETGLASS);
  // The corbelled gallery under the eaves.
  turned(c, st, cx, 68, [[2, half + 6, 4], [3, half + 4, 3]], 0, { flat: true, t: 0.06 });
  for (let x = cx - half - 1; x <= cx + half - 2; x += 7) { inside(lancet(x + 3.5, 78, 2.4, 83, 1.1), [x + 1, 75, x + 6, 83], (X, Y) => c.put(X, Y, st, -1, -0.24)); limb(c, st, x, 74, 1.4, x, 83, 0.9, 1.4, { t: 0.04 }); }
  traceried(c, st, cx, 134, 15, 106, 0, { glass: VIOLETGLASS, glow: (x, y) => 0.24 - Math.hypot(x - cx, (y - 118) * 0.7) * 0.012, seed: 3 });
  for (const d of [-1, 1]) lit(c, st, cx + d * 26, 128, 2.6, 110, 0, VIOLETGLASS, 0.24);
  frieze(c, st, cx - half, cx + half + 1, 139, 0.6, 22);
  for (const d of [-1, 1]) buttress(c, st, cx + d * 34, 94, b, 3.8, 1);
  doorway(c, st, cx, b, 12, b - 26, 1);
  for (const d of [-1, 1]) lit(c, st, cx + d * 24, b - 12, 2.4, b - 28, 0, VIOLETGLASS, 0.18);
  sign(c, cx, 151, 1, 'book');
  weather(c, 8);
}, { ink: false }) });

/** The Guild Hall: two timbered floors leaning out over a stone one. */
const guild = (): Prop => ({ name: 'facade.guild', img: piece(160, 172, 303, (c, cx, b) => {
  const s = STONE.oath;
  const beam = (x0: number, y0: number, x1: number, y1: number, R = 1.9) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) for (let i = -Math.floor(R); i <= Math.floor(R); i++) { const flat = Math.abs(y1 - y0) < Math.abs(x1 - x0); const x = Math.round(x0 + ((x1 - x0) * k) / n) + (flat ? 0 : i), y = Math.round(y0 + ((y1 - y0) * k) / n) + (flat ? i : 0); c.put(x, y, WOOD, 3 - Math.abs(i) * 0.4 + c.rough(flat ? x * 0.4 : x * 2, flat ? y * 2 : y * 0.4, 5) * 1.1, 0.02); } };
  // Chimney.
  ashlar(c, s, cx + 34, 8, 15, 50, { z: -1, high: [5, 7], long: [6, 9], seed: 31 });
  turned(c, s, cx + 41, 5, [[2, 9, 3], [2, 8, 2]], -2, { flat: true, t: 0.05 });
  // The great roof: a long slope, swept out at the eaves, with two gabled dormers.
  const roof: Within = (x, y) => Math.max(Math.abs(x - cx) - 44 - ((y - 18) / 46) ** 1.5 * 34, 18 - y, y - 66);
  slates(c, RUST, roof, [cx - 80, 18, cx + 80, 66], 0, { row: 5, wide: 7 });
  for (let x = cx - 44; x <= cx + 44; x++) { c.put(x, 17, RUST, 3, 0.1); c.put(x, 18, RUST, 3, -0.06); if ((x + 80) % 7 === 0) egg(c, RUST, x, 16.5, 1.4, 1.2, 3, 1, 0.08); }
  const wall = (y0: number, y1: number, half: number, seed: number) => {
    for (let y = y0; y <= y1; y++) for (let x = cx - half; x <= cx + half; x++) c.put(x, y, PLASTER, 0.4 + c.rough(x + seed * 50, y, 9) * 1.4, -0.2 - (y - y0 < 5 ? 0.12 - (y - y0) * 0.02 : 0) + c.rough(x, y + seed * 40, 14) * 0.14);
  };
  wall(67, 101, 66, 1);
  // Upper frame: posts, rails, braces that cross.
  for (const y of [68, 100]) beam(cx - 67, y, cx + 67, y, 2.4);
  for (const x of [-66, -42, -18, 18, 42, 66]) beam(cx + x, 68, cx + x, 100);
  for (const [a, d] of [[-66, -42], [42, 66]]) { beam(cx + a, 98, cx + d, 70, 1.4); beam(cx + a, 70, cx + d, 98, 1.4); }
  for (const x of [-30, 30]) lit(c, WOOD, cx + x, 94, 6, 82, 0.6, EMBERGLASS, 0.34);
  // Brackets under the jetty.
  for (let x = -64; x <= 64; x += 16) limb(c, WOOD, cx + x, 103, 1.8, cx + x * 0.965, 110, 1, 3, { t: 0.04 });
  // The stone floor.
  ashlar(c, s, cx - 62, 104, 125, b - 103, { z: 0, high: [7, 11], long: [12, 22], seed: 17, worn: 0.4 });
  for (let x = cx - 62; x <= cx + 62; x++) for (let j = 0; j < 6; j++) c.nudge(x, 104 + j, 0, -0.16 + j * 0.025);
  for (const d of [-1, 1]) { lit(c, s, cx + d * 42, 148, 7, 128, 0, EMBERGLASS, 0.32); for (let y = 104; y <= b; y++) for (let i = 0; i < 6; i++) { const q = Math.floor((y - 104) / 7) % 2; if (i < 4 + q * 2) c.put(cx + d * (62 - i), y, s, 2 - ((y - 104) % 7 === 6 ? 1.4 : 0), 0.05); } }
  // The gable over the door, and the guild's colours either side.
  for (let y = 30; y < 68; y++) { const h = (y - 30) * 0.62; for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const e = h - Math.abs(x - cx); if (e < 3) c.put(x, y, WOOD, 6, 0.06); else c.put(x, y, PLASTER, 3 + c.rough(x, y, 9), -0.16); } }
  // An oriel over the door, the widest light in the street.
  for (const d of [-13, 0, 13]) lit(c, WOOD, cx + d, 95, 5, 80, 0.6, EMBERGLASS, 0.36);
  beam(cx - 20, 97, cx + 20, 97, 1.4);
  beam(cx, 38, cx, 66, 1.4); beam(cx - 20, 64, cx + 20, 64, 1.8); beam(cx - 8, 62, cx, 48, 1); beam(cx + 8, 62, cx, 48, 1);
  for (const d of [-1, 1]) banner(c, cx + d * 25 - 5, 110, 11, 34, 2, { torn: 0, mark: null, seed: 5 + d });
  doorway(c, s, cx, b, 14, b - 28, 1);
  sign(c, cx, 105, 3, 'sword');
  weather(c, 12);
}, { ink: false }) });

/** The forge: an open mouth of fire under a squat stone tower. */
const forge = (): Prop => ({ name: 'facade.forge', img: piece(124, 146, 304, (c, cx, b) => {
  const n = STONE.oath;
  // The stack, banded with iron, black at its lip.
  for (let y = 4; y < 60; y++) { const h = 9 + Math.max(0, y - 34) * 0.5; for (let x = Math.ceil(cx + 24 - h); x <= cx + 24 + h; x++) c.put(x, y, n, 0, 0); }
  ashlar(c, n, cx, 6, 50, 56, { z: 0, high: [5, 8], long: [7, 12], seed: 41, when: (x, y) => Math.abs(x - cx - 24) <= 9 + Math.max(0, y - 34) * 0.5 });
  for (let y = 3; y < 16; y++) for (let x = cx + 12; x < cx + 37; x++) c.nudge(x, y, 0, -0.3 + (y - 3) * 0.02);
  for (const y of [18, 32]) turned(c, IRON, cx + 24, y, [[2, 11, 2]], 1, { flat: true, t: 0.1 });
  turned(c, n, cx + 24, 2, [[2, 11.6, 3], [2, 10, 2]], 0, { flat: true, t: -0.04 });
  ashlar(c, n, cx - 50, 52, 101, b - 51, { z: 0, high: [8, 12], long: [12, 24], seed: 23, worn: 0.5, uneven: 1.2 });
  // Battlements.
  for (let x = cx - 53; x < cx + 50; x += 15) { for (let y = 42; y < 53; y++) for (let i = 0; i < 10; i++) if (x + i <= cx + 53) c.put(x + i, y, n, 2.4 + (Math.min(i, 9 - i, y - 42) < 1 ? 0 : 0.8) + c.rough(x + i, y, 4) * 0.8, 0.02); }
  turned(c, n, cx, 52, [[2, 55, 4], [3, 53, 3]], 0, { flat: true, t: 0.05 });
  for (let x = cx - 48; x < cx + 48; x += 8) egg(c, n, x + 3, 58, 2, 2.4, 2, 1, 0);
  // The mouth.
  const sd = lancet(cx, b - 32, 24, b, 1.06);
  inside(sd, [cx - 24, b - 60, cx + 24, b], (x, y) => c.put(x, y, EMBERGLASS, -5, 0.2 - Math.hypot((x - cx) * 0.9, (y - b + 14) * 1.1) * 0.026));
  // Inside, against the fire: the hearth's hood, tongs and hammers on a rail, the anvil.
  inside(sd, [cx - 24, b - 60, cx + 24, b], (x, y) => { const Y = b - y, X = x - cx; const hood = Y > 34 && Math.abs(X) < 9 + (Y - 34) * 0.8; const bench = Y < 9 && Math.abs(X) > 13; const coal = Y < 7 + Math.sin(X * 0.9) * 1.6 && Math.abs(X) < 13; if (hood || bench) c.put(x, y, IRON, -2 + (hood ? 1 : 0), -0.16); else if (coal) c.put(x, y, EMBERGLASS, -2, (X * 7 + Y * 5) % 4 === 0 ? 0.3 : -0.24); });
  for (const [x, l] of [[-18, 11], [-14, 8], [15, 10], [19, 7]]) for (let y = 0; y < l; y++) { c.put(cx + x, b - 30 + y, IRON, 0, -0.24); if (y < 3) { c.put(cx + x - 1, b - 30 + y, IRON, 0, -0.24); c.put(cx + x + 1, b - 30 + y, IRON, 0, -0.24); } }
  mould(c, n, sd, [cx - 24, b - 60, cx + 24, b], [{ from: 0, to: 2.4, z: -1, as: 'cove', t: 0.06 }, { from: 2.4, to: 9, z: 1.4, as: 'flat', t: 0.04 }, { from: 9, to: 11, z: 2, as: 'roll' }], { stones: 19, cx, cy: b - 32, base: b });
  for (const d of [-1, 1]) lit(c, n, cx + d * 40, 96, 4, 80, 0, EMBERGLASS, 0.34);
  sign(c, cx, 64, 1, 'hammer');
  weather(c, 14);
}, { ink: false, warm: (x, y) => Math.max(0, 1 - Math.hypot(x - 62, (y - 126) * 1.1) / 54) * 0.8, warmth: hex('#c8602a') }) });

/** A gatehouse: the way under it is open, the portcullis drawn up, the sworn standing watch either side. */
const gate = (): Prop[] => [0, 1].map((k) => ({ name: `prop.gate.${k}`, img: piece(160, 176, 305 + k, (c, cx, b) => {
  const s = STONE.oath;
  const half = 26;
  const sd = lancet(cx, b - 58, half, b + 2, 1.24);
  ashlar(c, s, cx - 46, 46, 93, b - 45, { z: 0, high: [8, 12], long: [12, 24], seed: 51 + k, worn: 0.5, when: (x, y) => sd(x, y) > 0 });
  // Two round towers.
  for (const d of [-1, 1]) {
    const tx = cx + d * 56, R = 17;
    ashlar(c, s, tx - R, 34, R * 2 + 1, b - 33, { z: 2, high: [8, 11], long: [9, 15], seed: 60 + d + k * 7, worn: 0.5 });
    for (let y = 34; y <= b; y++) for (let x = tx - R; x <= tx + R; x++) c.nudge(x, y, Math.sqrt(Math.max(0, 1 - ((x - tx) / (R + 0.6)) ** 2)) * 9 - 6, 0);
    slates(c, SLATE, (x, y) => Math.max(Math.abs(x - tx) - 0.6 - ((y - 3) / 27) ** 1.2 * 20, y - 30), [tx - 21, 3, tx + 21, 30], 3, { row: 5, wide: 5, round: (x, y) => Math.sqrt(Math.max(0, 1 - ((x - tx) / (1.6 + ((y - 3) / 27) ** 1.2 * 20)) ** 2)) * 7 - 4 });
    turned(c, s, tx, 30, [[2, 20, 3], [2, 18.6, 2]], 3, { t: 0.05 });
    turned(c, s, tx, b - 5, [[2, 18.6, 1], [4, 20, 2]], 3);
    lit(c, s, tx, 66, 2, 54, 8, EMBERGLASS, 0.36);
    niche(c, s, tx, b - 24, 8, b - 62, 7, { deep: 5, k: 1.2 });
    if (d < 0) knight(c, s, tx, b - 25, 38, 3, { t: 0.08, headless: k === 1 }); else mourner(c, s, tx, b - 25, 36, 3, { t: 0.08, turn: -1 });
    banner(c, tx - 6, 74, 13, 28, 10, { torn: k && d > 0 ? 0.6 : 0.1, seed: 3 + d + k, device: 'eye' });
  }
  // Battlements over the arch, and the flame of the kingdom cut under them.
  for (let x = cx - 38; x < cx + 34; x += 14) for (let y = 34; y < 47; y++) for (let i = 0; i < 9; i++) c.put(x + i, y, s, 2 + (Math.min(i, 8 - i, y - 34) < 1 ? 0 : 0.9) + c.rough(x + i, y, 4) * 0.7, 0.03);
  turned(c, s, cx, 46, [[2, 40, 4], [2, 39, 3]], 0, { flat: true, t: 0.06 });
  for (let x = cx - 36; x < cx + 36; x += 8) egg(c, s, x + 4, 52, 2, 2.6, 2, 1);
  mould(c, s, sd, [cx - half, b - 100, cx + half, b], [{ from: 0, to: 2.4, z: -1.4, as: 'cove', t: -0.1 }, { from: 2.4, to: 5, z: 1.6, as: 'roll' }, { from: 5, to: 6.2, z: 0, as: 'flat', t: -0.1 }, { from: 6.2, to: 12, z: 1.8, as: 'flat', t: 0.03 }], { stones: 21, cx, cy: b - 58, base: b });
  // The portcullis, drawn up into the arch.
  for (let y = b - 98; y < b - 60; y++) for (let x = cx - half; x <= cx + half; x++) { if (sd(x, y) >= 0) continue; const v = (x - cx + 60) % 6 === 0, h = (y - b + 200) % 8 === 0; if (v && (y < b - 62)) { c.put(x, y, IRON, -2, 0.1); c.put(x + 1, y, IRON, -2.6, -0.14); } else if (h && y < b - 66) c.put(x, y, IRON, -2.2, 0.02); }
  for (let x = cx - 24; x <= cx + 24; x += 6) for (let j = 0; j < 4; j++) c.put(x, b - 62 + j, IRON, -2, 0.2);
  skull(c, cx - 3, b - 112, 6, () => 0.2);
  // The second gate has lost the head of a tower.
  if (k) for (let x = cx + 34; x < c.w; x++) for (let y = 0; y < 48; y++) if (y < 40 - (x - cx - 34) * 0.2 + Math.round((c.rough(x, 3, 6, 1) * 16) / 3) * 3 && x > cx + 38) c.hole(x, y);
  weather(c, 20 + k);
}, { ink: false }) }));

/** The mausoleum over the way down. */
const mausoleum = (): Prop => ({ name: 'prop.mausoleum.0', img: piece(116, 128, 310, (c, cx, b) => {
  const s = STONE.moon;
  const sd = lancet(cx, b - 34, 15, b - 5, 1.2);
  ashlar(c, s, cx - 40, 56, 81, b - 60, { z: 0, high: [7, 10], long: [11, 20], seed: 71, worn: 0.5 });
  inside(sd, [cx - 15, b - 60, cx + 15, b - 5], (x, y, d) => c.put(x, y, s, -8, -0.4 - Math.min(0.2, -d * 0.03)));
  // Steps going down inside, with a colder light on them.
  for (let k = 0; k < 5; k++) for (let x = cx - 12 + k * 2; x <= cx + 12 - k * 2; x++) c.put(x, b - 6 - k * 4, s, -4 - k, -0.06 - k * 0.07);
  mould(c, s, sd, [cx - 15, b - 60, cx + 15, b - 5], [{ from: 0, to: 2, z: -1, as: 'cove', t: -0.08 }, { from: 2, to: 4.4, z: 1.6, as: 'roll' }, { from: 4.4, to: 8, z: 1.6, as: 'flat' }], { stones: 15, cx, cy: b - 34, base: b - 5 });
  for (const d of [-1, 1]) { pier(c, s, cx + d * 35, 58, b - 4, 1.6, { half: 5, plain: true, seed: 5 + d }); }
  // The pediment and who sits over it.
  for (let y = 24; y < 58; y++) { const h = (y - 24) * 1.42 + 2; for (let x = Math.ceil(cx - h); x <= cx + h; x++) { const e = h - Math.abs(x - cx); c.put(x, y, s, e < 4 || y > 54 ? 4 : 1 + c.rough(x, y, 6) * 0.8, e < 4 || y > 54 ? 0.06 : -0.05); } }
  skull(c, cx - 3, 40, 3, () => 0.1, -0.04); for (const d of [-1, 1]) for (let k = 0; k < 12; k++) for (let j = 0; j < 3 - Math.floor(k / 5); j++) c.over(cx + d * (5 + k), 43 + j - Math.round(Math.sin(k / 5) * 3), s, 3.4 - j * 0.5, 0.1 - j * 0.06);
  turned(c, s, cx, 56, [[2, 50, 5], [3, 48, 4]], 0, { flat: true, t: 0.06 });
  angel(c, s, cx, 26, 26, 2, { t: 0.08 });
  for (const d of [-1, 1]) turned(c, s, cx + d * 45, 44, [[2, 1.4, 2], [3, 3, 3], [3, 4, 3], [2, 2.4, 2], [2, 4.6, 3]], 2, { t: 0.04 });
  turned(c, s, cx, b - 5, [[2, 46, 3], [2, 49, 2], [2, 53, 4]], 0, { flat: true, t: 0.05 });
  streaks(c, 8, c.w - 8, 58, b - 6, 16, 4, 0.1);
  moss(c, 0, c.w, 40, b + 1, 0.34);
}) });

export function houses(): Prop[] {
  return [hall(), library(), guild(), forge(), ...gate(), mausoleum(), colosseumGate()];
}
