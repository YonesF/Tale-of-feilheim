/**
 * Stjernheim's great works (T-171): the armillary sphere that fills the dome behind Sorenna, the archive's gatehouse on
 * the isles' side, and the tower that parts it from the dome.
 */
import { hex, mix, Pixmap, rng } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, inside, lancet, limb, mould, ramp, turned, type Ramp } from './carve.ts';
import { mourner, seal, streaks } from './ornament.ts';
import { inked, type Prop } from './props.ts';
import { BRASS } from './towns.ts';

const DUSK = hex('#1b1740');
const DOME = ramp('14122a 232048 38346a 55508e 7873b0 9f9ccf c8c5e8 f0eefc');
const ARCHIVE = ramp('0e0710 1b0e1c 2b172b 40233c 58304c 76445e 98667a c2989d');
const LAMP = ramp('2a1410 5a2c14 96501c d28430 f4b654 fee090 fff6d0');
const NIGHT = ramp('0c0a26 16123e 241d5c 3a3084 5a4eae 8a7ed4 c4bcf0 ffffff');

/** A ring seen at a slant: `a` and `b` its half-axes, `w` its breadth; the near side stands before the far. */
function ring(c: Carving, r: Ramp, cx: number, cy: number, a: number, b: number, tilt: number, w: number, z: number, o: { marks?: number; long?: number } = {}): void {
  const n = Math.ceil(a * 9);
  for (let k = 0; k < n; k++) {
    const q = (k / n) * Math.PI * 2, front = b < a * 0.9 ? Math.sin(q) : 0.4, W = w * (0.8 + front * 0.3);
    const mark = o.marks ? ((k / n) * o.marks) % 1 : 1, deep = o.marks && mark < 0.22 ? (Math.floor((k / n) * o.marks) % (o.long ?? 5) === 0 ? 1 : 0.5) : 0;
    for (let i = -W / 2; i <= W / 2; i += 0.5) {
      const dx = Math.cos(q) * (a + (b < a * 0.9 ? 0 : i)), dy = Math.sin(q) * (b + (b < a * 0.9 ? 0 : i)) + (b < a * 0.9 ? i : 0), u = (i / W) * 2;
      c.over(cx + dx * Math.cos(tilt) - dy * Math.sin(tilt), cy + dy * Math.cos(tilt) + dx * Math.sin(tilt), r, z + front * 9 + (1 - u * u) * 1.2, (front > 0 ? 0.1 : -0.12) - (deep && u > 1 - deep * 1.1 && u < 0.8 ? 0.2 : 0) + (u < -0.55 ? 0.16 : u > 0.8 ? -0.1 : 0) + Math.sin(q * 3 + 0.8) * 0.07);
    }
  }
}
export function orrery(W: number, H: number): Pixmap {
  const c = new Carving(W, H, 2401), cx = W / 2, cy = 142;
  // The dome's ribs, two and two, collared in brass, with a star hung between.
  for (let x = 0; x < W; x += 160) for (const [dx, w] of [[25, 3.6], [41, 2.2]] as const) {
    for (let y = 0; y < H; y++) { const X = x + dx - Math.sin((y / H) * Math.PI * 0.5) * 18; for (let i = -w; i <= w; i++) c.put(X + i, y, DOME, Math.sqrt(Math.max(0, 1 - (i / (w + 0.3)) ** 2)) * w - 14, -0.2); }
    for (let y = 14; y < H; y += 48) { const X = x + dx - Math.sin((y / H) * Math.PI * 0.5) * 18; turned(c, BRASS, Math.round(X), y, [[1, w + 1.4, 3], [3, w + 2.4, 4], [1, w + 1.4, 3]], -13, { t: -0.1 }); }
  }
  // The stand: a column on lions' feet, and the cradle that takes the weight.
  turned(c, BRASS, cx, cy + 128, [[3, 9, 6], [5, 6, 5], [9, 4, 4], [4, 9, 7], [9, 14, 9]], 2, { t: -0.06 });
  for (const d of [-1, 1]) { let [px, py] = [cx + d * 6, cy + 134]; for (let k = 1; k <= 26; k++) { const v = k / 26, x = cx + d * Math.sin(v * 1.62) * 132, y = cy + 134 - (1 - Math.cos(v * 1.5)) * 138; limb(c, BRASS, px, py, 3.4 - v * 1.2, x, y, 3.3 - v * 1.2, 0, { t: -0.08 }); [px, py] = [x, y]; } egg(c, BRASS, px, py - 2, 5, 5, 6, 1, 0.02); }
  ring(c, BRASS, cx, cy, 124, 124, 0, 7, 0, { marks: 120, long: 5 });
  ring(c, BRASS, cx, cy, 131, 26, 0, 7, 0, { marks: 96, long: 8 });
  ring(c, BRASS, cx, cy, 116, 42, 0.41, 9, 0, { marks: 48, long: 4 });
  ring(c, BRASS, cx, cy, 110, 30, -0.5, 4, 0);
  ring(c, BRASS, cx, cy, 84, 84, 0, 4, -4, { marks: 72, long: 6 });
  ring(c, BRASS, cx, cy, 78, 22, 0.2, 4, -2); ring(c, BRASS, cx, cy, 52, 18, -0.3, 3, -2);
  // The axis, and the sun it all goes round.
  limb(c, BRASS, cx - 48, cy - 122, 1.4, cx + 48, cy + 122, 1.4, 1, { t: -0.04 }); for (const d of [-1, 1]) egg(c, BRASS, cx + d * 50, cy + d * 126, 4, 4, 5, 1, 0.06);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.283, l = k % 2 ? 21 : 28; limb(c, BRASS, cx + Math.cos(a) * 14, cy + Math.sin(a) * 14, 1.6, cx + Math.cos(a) * l, cy + Math.sin(a) * l, 0.5, 8, { t: 0.04 }); }
  egg(c, LAMP, cx, cy, 15, 15, 9, 0.7, 0.06); seal(c, BRASS, cx, cy, 9, 18, { rays: 8, t: 0.02 });
  // Seven worlds, each on its own ring.
  const WORLD = [ramp('1c1030 38205a 5c3a8a 8660b8 b48edc dcc2f4 fbf0ff'), ramp('0e2036 1c3c5e 34648e 5a92b8 8cc0d8 c0e4ee f0fcff'), ramp('30141c 5c2634 8e4250 bc6a70 e09a94 f4ccc0 fff4ea')];
  for (const [a, b, t, q, R, k] of [[131, 26, 0, 0.5, 8, 0], [116, 42, 0.41, 2.5, 10, 1], [110, 30, -0.5, 1.2, 6, 2], [78, 22, 0.2, 2.2, 6, 1], [52, 18, -0.3, 0.7, 4, 2], [116, 42, 0.41, 5.6, 6, 0], [110, 30, -0.5, 4, 5, 1]] as const) {
    const dx = Math.cos(q) * a, dy = Math.sin(q) * b, x = cx + dx * Math.cos(t) - dy * Math.sin(t), y = cy + dy * Math.cos(t) + dx * Math.sin(t);
    egg(c, WORLD[k], x, y, R, R, Math.sin(q) > 0 ? 18 : -2, 0.9, Math.sin(q) > 0 ? 0.02 : -0.12); if (R > 7) ring(c, BRASS, x, y, R + 5, 3, -0.3, 1.4, Math.sin(q) > 0 ? 16 : 0);
  }
  const p = c.lit({ base: 0.48, gain: 0.44, cast: 0.14, grain: 0, seed: 7 });
  // It stands far back in the dome's dusk: never louder than who fights before it.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = p.get(x, y); if (q & 255) p.put(x, y, mix(q, DUSK, 0.3)); }
  return p;
}

/** A tall window with a lamp behind it. */
function pane(c: Carving, s: Ramp, x: number, base: number, half: number, h: number, z: number, glass: Ramp, much: number): void {
  const sp = base - h + half * 1.4, sd = lancet(x, sp, half, base, 1.3), box = [x - half, base - h - 2, x + half, base] as const;
  inside(sd, box, (X, y) => { const lead = (Math.round(X - x) + Math.round(y)) % 6 === 0 || (Math.round(X - x) - Math.round(y) + 600) % 6 === 0; c.put(X, y, lead ? BRASS : glass, z - 3, lead ? -0.18 : much - (Math.abs(X - x) / half) * 0.12 - ((base - y) / h) * 0.08); });
  mould(c, s, sd, box, [{ from: 0, to: 2, z: z + 1.6, as: 'roll', t: 0.06 }, { from: 2, to: 4.4, z: z + 1, as: 'flat', t: 0.02 }], { stones: 11, cx: x, cy: sp, base });
  turned(c, BRASS, x, base, [[2, half + 5, 4]], z, { flat: true, t: 0.04 });
}
/** The archive's gatehouse: 72 × 304, its doorway the three rows at its foot that stand open. */
function west(): Pixmap {
  const W = 72, H = 304, c = new Carving(W, H, 2410), s = ARCHIVE, cx = 36;
  ashlar(c, s, 12, 6, 48, H - 6, { z: 0, high: [7, 10], long: [12, 22], seed: 12, worn: 0.2, uneven: 0.5 });
  for (const x of [14, 58]) { for (let y = 10; y < H; y++) for (let i = -5; i <= 5; i++) c.put(x + i, y, s, 5 + Math.sqrt(26 - i * i) + (Math.abs(i) === 2 ? -1 : 0), y % 24 === 9 ? -0.1 : 0.04); for (const y of [44, 142, 238]) turned(c, BRASS, x, y, [[1, 6, 4], [3, 8, 6], [1, 6, 4]], 5, { t: 0.02 }); turned(c, s, x, H - 10, [[3, 8, 5], [3, 9, 6], [4, 11, 7]], 4, { flat: true, t: 0.04 }); }
  turned(c, s, cx, 0, [[3, 33, 6], [2, 30, 4], [3, 34, 7], [2, 29, 4]], 8, { flat: true, t: 0.08 }); turned(c, BRASS, cx, 10, [[2, 28, 6]], 8, { flat: true, t: 0.02 });
  for (const x of [cx - 24, cx + 24]) { egg(c, BRASS, x, 2, 4, 4, 16, 1, 0.06); }
  pane(c, s, cx, 86, 10, 58, 3, LAMP, 0.02); pane(c, s, cx, 224, 10, 48, 3, LAMP, 0.04);
  // The clock that counts nights, not hours.
  for (let y = -17; y <= 17; y++) for (let x = -17; x <= 17; x++) { const q = Math.hypot(x, y); if (q < 14) c.put(cx + x, 126 + y, NIGHT, 6, 0 + (((x * 31 + y * 17) % 41 + 41) % 41 === 0 ? 0.5 : 0)); else if (q < 17.4) c.put(cx + x, 126 + y, BRASS, 10 - Math.abs(q - 15.6), 0.04); }
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; egg(c, BRASS, cx + Math.cos(a) * 11.4, 126 + Math.sin(a) * 11.4, k % 3 ? 0.9 : 1.6, k % 3 ? 0.9 : 1.6, 9, 1, 0.2); } limb(c, BRASS, cx, 126, 1, cx + 5, 118, 0.6, 10, { t: 0.2 }); limb(c, BRASS, cx, 126, 1, cx - 7, 129, 0.6, 10, { t: 0.2 });
  mourner(c, DOME, cx, 178, 30, 6, { t: 0 }); turned(c, s, cx, 176, [[2, 12, 5], [3, 9, 4], [2, 5, 3]], 3, { t: 0.04 });
  for (let y = 256; y < H; y++) for (let x = 12; x < 60; x++) c.hole(x, y);
  for (let x = 10; x < 62; x++) for (let j = 0; j < 8; j++) c.put(x, 247 + j, s, 9 - Math.abs(j - 3) * 0.6 - (Math.floor((x - 10) / 6.5) % 2 ? 0.8 : 0), j === 0 ? 0.16 : j > 5 ? -0.16 : 0.02); seal(c, BRASS, cx, 250, 5, 11, { rays: 8, t: 0.06 });
  streaks(c, 12, 60, 14, 250, 6, 5, 0.08);
  return inked(c.lit({ base: 0.44, gain: 0.42, cast: 0.22, seed: 3 }));
}
/** The dividing tower: 192 wide, a repeat of 304, for the blank side of a wall twelve tiles thick. */
function east(): Pixmap {
  const W = 192, H = 304, c = new Carving(W, H, 2411, true), s = DOME, r = rng(77);
  ashlar(c, s, 0, 0, W, H, { z: 0, high: [14, 20], long: [26, 48], seed: 13, uneven: 0.4, worn: 0.1, wrap: true });
  for (const x of [8, 62, 130, 184]) { for (let y = 0; y < H; y++) for (let i = -7; i <= 7; i++) c.put(x + i, y, s, 5 + Math.sqrt(50 - i * i) - (Math.abs(i) % 3 === 0 ? 1.4 : 0), 0.02); for (const y of [20, 152, 288]) { turned(c, BRASS, x, y, [[1, 9, 5], [3, 11, 7], [1, 9, 5]], 6, { t: 0 }); } }
  // Between them, blind windows on the sky as it was: constellations let into the stone.
  for (const [x, base, k] of [[96, 268, 1], [96, 134, 0], [35, 236, 0], [157, 236, 0], [35, 104, 1], [157, 104, 1]] as const) {
    const half = x === 96 ? 22 : 14, h = x === 96 ? 104 : 74, sp = base - h + half * 1.4, sd = lancet(x, sp, half, base, 1.3), box = [x - half, base - h - 4, x + half, base] as const;
    inside(sd, box, (X, y) => c.put(X, y, NIGHT, -5, -0.06 + ((base - y) / h) * 0.1));
    const n = x === 96 ? 8 : 5, pts = Array.from({ length: n }, (_v, i) => [x + (r() - 0.5) * half * 1.3, base - 12 - (i / n) * (h - half * 1.6)] as const);
    pts.forEach(([X, y], i) => { if (i) { const [px, py] = pts[i - 1]; for (let q = 0; q < 1; q += 0.02) c.put(px + (X - px) * q, py + (y - py) * q, BRASS, -4, -0.08); } }); for (const [X, y] of pts) { egg(c, NIGHT, X, y, 1.8, 1.8, -3, 1, 0.5); for (const [i, j] of [[3, 0], [-3, 0], [0, 3], [0, -3]]) c.put(X + i, y + j, NIGHT, -3, 0.3); }
    mould(c, s, sd, box, [{ from: 0, to: 2, z: 2, as: 'cove', t: -0.1 }, { from: 2, to: 5, z: 5, as: 'roll', t: 0.06 }, { from: 5, to: 7, z: 4, as: 'flat' }], { stones: 15, cx: x, cy: sp, base }); turned(c, s, x, base, [[3, half + 8, 5], [2, half + 5, 3]], 1, { flat: true, t: 0.06 });
    if (k) mourner(c, s, x, base - 1, x === 96 ? 54 : 38, 1, { t: 0.02 });
  }
  const p = c.lit({ base: 0.4, gain: 0.42, cast: 0.24, seed: 4 });
  // The dark gathers toward its middle, as it does in every thick wall.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.put(x, y, mix(p.get(x, y), DUSK, Math.min(0.5, Math.floor(Math.min(x, W - 1 - x) / 12) * 0.09)));
  return p;
}
export const starWorks = (): Prop[] => [{ name: 'star.west', img: west() }, { name: 'star.east', img: east() }];
