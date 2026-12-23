/**
 * What grows large (T-170): crowns of leaves laid dab by dab over clumps, gnarled trunks, and the graveyard hill that
 * lies between the town and the cathedral, with its red trees, broken arcade, angels and stones.
 */
import { hex, mix, Pixmap, rng, valueNoise, fbm, type Color } from '../../lib/pixmap.ts';
import { Carving, limb, mould, lancet, ramp, type Ramp } from './carve.ts';
import { angel, mourner, tomb, pier, moss } from './ornament.ts';
import { GOLD, IRON, STONE } from './ramps.ts';

type Rand = () => number;
/** Turning leaves, by the land they grow in. */
export const LEAVES: Readonly<Record<string, Ramp>> = {
  red: ramp('190910 31101a 541a22 7d2a2b a63f33 c85d3e e28a53 f4bd7c'),
  ash: ramp('0f0f12 1d1c20 2f2d31 454246 5f5b5c 7d7773 9d958b c0b8a8'),
  frost: ramp('152036 26385a 40587f 637fa6 8da7c6 b8cde0 dbe8f1 ffffff'),
  moss: ramp('0a1210 13211b 1f342a 2f4b39 446549 62815b 8a9f72 b9c194'),
  briar: ramp('120914 220f24 3a1a3e 582a55 7a4170 9d5f88 bf879f e0b6bd'),
  petal: ramp('2a1020 4c1e38 763250 a24e6a c97486 e6a0a4 f7cac4 fff0e6'),
  weed: ramp('06110f 0c211e 153a34 235647 377260 57947b 86b89a bfdcbd'),
  char: ramp('060506 0e0b0d 191417 271f22 3a2e30 524143 6d5757 8d7472'),
};

/**
 * A crown (T-171): clumps, and in each clump sprays of leaves that overlap like tiles, every spray lit on its own upper
 * left and throwing its shade on the one below. The edge is made of sprays too, so it is ragged and lets the sky in.
 */
export function foliage(c: Carving, r: Ramp, clumps: ReadonlyArray<readonly [number, number, number, number]>, z: number, rand: Rand, o: { thick?: number; t?: number; leaf?: number } = {}): void {
  const { thick = 1, t = 0, leaf = 1 } = o;
  // From the back clumps to the front, each with its own shadow under it.
  for (const [x, y, R, dz] of clumps) {
    const wob = rand() * 9;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const a = Math.atan2(j, i), d = Math.hypot(i, j * 1.15) / R; if (d < 0.66 + Math.sin(a * 3 + wob) * 0.07 + Math.sin(a * 7 + wob * 2) * 0.05) c.put(x + i, y + j, r, z + dz, t - 0.27 + Math.max(0, -j / R) * 0.06); }
    const big = Math.max(1.6, Math.min(4.4, R * 0.26)), n = Math.round(((R * R) / (big * big)) * 1.9 * thick);
    const sprays = Array.from({ length: n }, () => { const a = rand() * 6.283, q = Math.sqrt(rand()) * (0.98 + rand() * 0.12); return [Math.cos(a) * q * R, Math.sin(a) * q * R * 0.86, q] as const; }).sort((a, b) => b[1] - a[1] + (b[2] - a[2]) * 6);
    for (const [i, j, q] of sprays) {
      const up = Math.sqrt(Math.max(0, 1 - (q / 1.12) ** 2));
      const light = t + ((-i * 0.55 - j * 0.86) / R) * 0.25 - 0.05 + (rand() - 0.5) * 0.1;
      const zz = z + dz + 1 + up * R * 0.34, b = big * (0.7 + rand() * 0.6), hang = i > 0 ? 1 : -1;
      // The spray's own shade, then its leaves from the outside in.
      for (let v = -1; v <= b; v++) for (let u = -b; u <= b; u++) if (Math.hypot(u, v * 1.3) < b * 0.9) c.put(x + i + u + 0.6, y + j + v + 1.4, r, zz - 0.4, light - 0.22);
      const m = Math.round(b * b * 0.9 * leaf) + 2;
      for (let k = 0; k < m; k++) {
        const a = rand() * 6.283, w = Math.sqrt(rand()) * b, u = Math.cos(a) * w, v = Math.sin(a) * w * 0.74, on = (-u * 0.6 - v) / b;
        const X = x + i + u, Y = y + j + v, L = light + on * 0.17 + (rand() < 0.08 ? 0.12 : 0), d = rand() < 0.7 ? hang : -hang;
        c.put(X, Y, r, zz + 0.6 + on * 0.8, L + 0.06);
        c.put(X + d, Y + (rand() < 0.6 ? 1 : 0), r, zz + 0.4 + on * 0.8, L);
        if (leaf >= 1 && b > 2.4 && k % 3 === 0) c.put(X + d * 2, Y + 1, r, zz + 0.2 + on * 0.8, L - 0.07);
      }
    }
  }
}

/** A trunk with roots, forking up into a crown: returns where its limbs end. */
export function trunk(c: Carving, r: Ramp, x: number, base: number, fork: number, R: number, lean: number, tips: ReadonlyArray<readonly [number, number]>, rand: Rand, z = 0): void {
  for (let q = -3; q <= 3; q++) limb(c, r, x + q * R * 0.24, base - R * 2.2 + Math.abs(q) * R * 0.3, R * 0.5, x + q * R * 1.05, base + 2, R * 0.2, z + 2 - Math.abs(q) * 0.6);
  let px = x, py = base - 2, pr = R;
  const n = 14;
  for (let i = 1; i <= n; i++) { const v = i / n; const nx = x + lean * v * v + Math.sin(v * 5 + x) * R * 0.35, ny = base - 2 - (base - 2 - fork) * v, nr = R * (1 - v * 0.34); limb(c, r, px, py, pr, nx, ny, nr, z + 2); px = nx; py = ny; pr = nr; }
  for (const [tx, ty] of tips) {
    let ax = px, ay = py, ar = pr * 0.56;
    const k = 9;
    const bow = (rand() - 0.5) * 14;
    for (let i = 1; i <= k; i++) { const v = i / k; const nx = px + (tx - px) * v + Math.sin(v * Math.PI) * bow, ny = py + (ty - py) * (v ** 0.8), nr = pr * 0.56 * (1 - v * 0.86) + 0.4; limb(c, r, ax, ay, ar, nx, ny, nr, z + 1); if (i > 3 && rand() < 0.4) limb(c, r, nx, ny, nr * 0.6, nx + (rand() - 0.5) * 18, ny - rand() * 12, 0.5, z); ax = nx; ay = ny; ar = nr; }
  }
  // Bark: long furrows that follow the trunk, a hollow or two.
  for (let y = Math.floor(fork - 6); y < base + 2; y++) for (let i = Math.floor(-R * 2.4); i <= R * 2.4; i++) { const X = Math.round(x + lean * ((base - y) / (base - fork)) ** 2 + i); if (Math.sin((i + Math.sin(y / 9) * 2.4 + c.rough(X, y, 16) * 5) * 1.5) > 0.5) c.nudge(X, y, -1.1, -0.07); }
}

/** What stands between the eye and the churchyard: near enough to be only shape, 640 px that join end to end. */
export function foreground(): Pixmap {
  const W = 640, H = 36;
  const c = new Carving(W, H + 40, 431, true);
  const r = ramp('050409 08070d 0b0a12 100e18 171420 221d2b 30293a 453b4c');
  const rand = rng(617);
  const at = (x: number) => 27 - (c.rough(x, 3, 60, 2) + 0.1) * 13;
  for (let x = 0; x < W; x++) for (let y = Math.floor(at(x)); y < H + 6; y++) c.put(x, y, r, 0, -0.2);
  for (let k = 0; k < 1500; k++) { const x = rand() * W, y = at(x), h = 3 + (c.rough(x, 40, 34, 2) + 0.5) ** 3 * 30 * rand(); const lean = (rand() - 0.4) * 0.7; for (let j = 0; j < h; j += 0.6) c.put(x + lean * j + (lean * j * j) / 26, y + 2 - j, r, 1, (j / h) * 0.24 - 0.12); }
  for (let x = 40; x < 170; x += 9) { const y = at(x), l = c.rough(x, 8, 50, 2) * 5; limb(c, r, x, y + 4, 1.2, x + l, y - 20, 1.1, 3, { t: 0.02 }); limb(c, r, x + l, y - 20, 2, x + l, y - 24, 0.3, 3.4, { t: 0.1 }); }
  for (let x = 38; x < 168; x++) for (const h of [5, 15]) { const l = c.rough(x, 8, 50, 2) * 5; c.put(x + (l * h) / 20, at(x) - h, r, 3, 0.12); c.put(x + (l * h) / 20, at(x) - h + 1, r, 3, -0.1); }
  const stone = (x: number, w: number, h: number, lean: number) => { const b = at(x) + 5; for (let j = 0; j < h; j++) { const half = j > h - w ? Math.sqrt(Math.max(0, 1 - ((j - h + w) / w) ** 2)) * w : w; for (let i = -half; i <= half; i++) c.put(x + i + lean * j, b - j, r, 3, -0.04 + (i < -half + 1.6 || j > h - 2 ? 0.2 : 0)); } };
  stone(250, 9, 26, 0.1); stone(282, 7, 20, -0.14); stone(520, 10, 27, -0.06);
  for (const [x, lean] of [[330, 0.12], [470, -0.1]] as const) { const b = at(x) + 5; limb(c, r, x, b, 2.4, x + lean * 30, b - 30, 2.2, 3, { t: 0.06 }); limb(c, r, x + lean * 22 - 8, b - 21, 2, x + lean * 22 + 8, b - 22, 2, 3.4, { t: 0.08 }); }
  for (const x of [400, 596]) for (let q = -4; q <= 4; q++) { let X = x, Y = at(x) + 3, a = -Math.PI / 2 + q * 0.26; for (let i = 0; i < 24 - Math.abs(q) * 2; i++) { X += Math.cos(a); Y += Math.sin(a); a += q * 0.03; const L = 4.6 * (1 - i / 26); for (let d = -L; d <= L; d += 0.7) if (i % 3 !== 2) c.put(X + Math.cos(a + 1.3) * d, Y + Math.sin(a + 1.3) * Math.abs(d) * 0.6 + Math.abs(d) * 0.4, r, 2, 0.02); } }
  return c.lit({ base: 0.34, gain: 0.3, cast: 0, grain: 0.06, seed: 3 }).crop(0, 0, W, H);
}

/** The hill behind the town: 960 px that join end to end, clear above. */
export function graveyard(W: number, H: number, groundAt: (x: number) => number): Pixmap {
  const c = new Carving(W, H + 40, 401, true);
  const s = STONE.moon;
  const EARTH = ramp('08090f 10111a 1a1b27 272837 383a4b 4d5064 696d83 8d92a5');
  const BARK = ramp('07070c 0f0e16 1a1822 282431 3a3442 4f4756 6a606e 8b808a');
  const rand = rng(4021);
  const ground = (x: number) => groundAt(((Math.round(x) % W) + W) % W);
  // A nearer slope of broken stones and long grass.
  for (let x = 0; x < W; x++) { const g = ground(x); for (let y = g; y < H + 6; y++) c.put(x, y, EARTH, c.rough(x, y, 14, 3) * 5 - (y - g) * 0.04, -0.1 + (y - g < 2 ? 0.12 : 0) - Math.min(0.14, (y - g) * 0.004)); }
  for (let k = 0; k < 900; k++) { const x = rand() * W, g = ground(x), h = 1 + (c.rough(x, 9, 22, 2) + 0.5) ** 2 * 9; for (let j = 0; j < h; j++) c.put(x + j * 0.24, g + 1 - j, EARTH, 2, 0.06 + (j / h) * 0.12); }
  // The arcade: five bays of a cloister nobody roofs any more.
  const A = 400;
  const foot = Math.max(...[0, 40, 80, 120].map((d) => ground(A + d))) + 2;
  for (let i = 0; i < 5; i++) {
    const x = A - 20 + i * 30, top = [70, 62, 66, 48, 30][i];
    if (i < 4) { const sd = lancet(x + 15, foot - 40, 11, foot, 1.25); if (i !== 2) mould(c, s, sd, [x, foot - 80, x + 30, foot], [{ from: 0, to: 2, z: 0, as: 'roll' }, { from: 2, to: 6 + (i === 3 ? 0 : 5), z: -1, as: 'flat', t: -0.04 }], { stones: 13, cx: x + 15, cy: foot - 40, base: foot - 30 }); }
    pier(c, s, x, foot - top + 8, foot, 2, { half: 4, plain: i % 2 === 1, seed: i });
  }
  // Stones and those who stand over them.
  const stone = (x: number, h: number, lean: number, kind: number) => {
    const b = ground(x) + 2;
    if (kind === 0) for (let j = 0; j < h; j++) { const half = j > h - 5 ? Math.sqrt(Math.max(0, 1 - ((j - h + 5) / 5) ** 2)) * 5 : 5; for (let i = -half; i <= half; i++) c.put(x + i + lean * j, b - j, s, 3 + (Math.abs(i) > half - 1 ? -0.4 : 0) - (j > 4 && j < h - 5 && j % 3 === 0 && Math.abs(i) < 3 ? 0.8 : 0), 0.02); }
    else { limb(c, s, x, b, 1.6, x + lean * h, b - h, 1.4, 3, { t: 0.04 }); limb(c, s, x + lean * h * 0.7 - 5, b - h * 0.68, 1.3, x + lean * h * 0.7 + 5, b - h * 0.7, 1.3, 3.4, { t: 0.06 }); if (kind === 2) for (let a = 0; a < 6.3; a += 0.2) c.put(x + lean * h * 0.7 + Math.cos(a) * 3.6, b - h * 0.69 + Math.sin(a) * 3.6, s, 3.6, 0.04); }
  };
  for (const [x, h, l, k] of [[252, 17, 0.06, 1], [272, 13, -0.08, 0], [300, 20, 0, 2], [330, 12, 0.1, 0], [352, 16, -0.1, 1], [540, 13, 0.06, 0], [556, 18, 0, 2], [640, 14, -0.06, 0], [662, 19, 0.08, 1], [692, 12, 0, 0], [738, 15, 0.1, 0], [858, 18, -0.05, 2], [880, 12, 0.08, 0], [112, 16, 0, 1], [132, 13, -0.1, 0], [158, 19, 0.05, 2], [20, 14, 0.08, 0], [40, 17, -0.04, 1]] as const) stone(x, h, l, k);
  angel(c, s, 600, ground(600) + 3, 58, 0, { t: 0.02, brokenWing: 1 });
  for (let j = 0; j < 9; j++) for (let i = -13 - (j > 5 ? 2 : 0); i <= 13 + (j > 5 ? 2 : 0); i++) c.put(600 + i, ground(600) + 3 + j - 2, s, 3, j === 0 ? 0.14 : 0);
  mourner(c, s, 222, ground(222) + 2, 42, 0, { turn: 1, t: 0.02 });
  tomb(c, s, 720, ground(720) + 5, 40, 0, {});
  // An iron fence that has let go of its hill.
  for (let x = 236; x < 380; x += 6) { const g = ground(x), l = c.rough(x, 4, 30, 2) * 7; limb(c, IRON, x, g + 1, 0.7, x + l * 0.4, g - 15, 0.7, 4, { t: 0.02 }); c.put(x + l * 0.4, g - 17, IRON, 5, 0.16); }
  for (const h of [4, 12]) for (let x = 234; x < 382; x++) c.put(x + c.rough(x, 4, 30, 2) * 2.8 * (h / 15), ground(x) - h, IRON, 4, h === 12 ? 0.08 : -0.04);
  moss(c, 0, W, H - 90, H, 0.05);
  // The red trees.
  const tree = (x: number, crown: ReadonlyArray<readonly [number, number, number, number]>, R: number, lean: number, fork: number) => {
    trunk(c, BARK, x, ground(x) + 5, fork, R, lean, crown.filter((_q, i) => i % 3 === 0).map(([a, b]) => [a, b + 4] as const), rand, 2);
    foliage(c, LEAVES.red, crown, 10, rand, { thick: 1.15, t: -0.05 });
  };
  const crown = (cx: number, y0: number, w: number, h: number, n: number): Array<[number, number, number, number]> => Array.from({ length: n }, (_v, i) => { const a = (i / n) * 6.283 * 2.618, q = Math.sqrt((i + 0.5) / n); return [cx + Math.cos(a) * q * w, y0 + Math.sin(a) * q * h, 13 + (1 - q) * 9 + rand() * 4, (1 - q) * 5 - Math.sin(a) * 2] as [number, number, number, number]; }).sort((p, q) => p[3] - q[3]);
  tree(186, crown(204, 72, 74, 30, 19), 8, 14, 146);
  tree(806, crown(790, 60, 84, 28, 21), 9, -16, 138);
  tree(486, crown(480, 128, 34, 16, 9), 4.6, -4, 172);
  tree(64, crown(60, 116, 42, 18, 11), 5, 6, 170);
  tree(930, crown(934, 124, 34, 15, 9), 4.4, 2, 174);
  // Leaves that have come down.
  for (let k = 0; k < 260; k++) { const x = [186, 806, 486, 64, 930][k % 5] + (rand() + rand() - 1) * 90; c.put(x, ground(x) + rand() * 7, LEAVES.red, 5, 0.04 + rand() * 0.2); }
  // Lamps somebody still lights.
  for (const x of [318, 706]) { const g = ground(x); limb(c, IRON, x, g + 2, 1, x, g - 22, 1, 5); for (let j = 0; j < 7; j++) for (let i = -2; i <= 2; i++) c.put(x + i, g - 29 + j, j === 0 || j === 6 || Math.abs(i) === 2 ? IRON : GOLD, 6, j === 0 || j === 6 || Math.abs(i) === 2 ? 0 : 0.34); c.put(x, g - 30, IRON, 6, 0.1); }
  const lit = c.lit({ base: 0.44, gain: 0.42, cast: 0.2, grain: 0.1, seed: 3 });
  // The night between here and there: everything a step toward the haze, more of it low down where the fog lies.
  const out = new Pixmap(W, H);
  const n = valueNoise(77);
  const haze = hex('#1f2438');
  const fog = hex('#39415c');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = lit.get(x, y) as Color;
    if ((p & 255) === 0) continue;
    const low = Math.max(0, (y - 178) / 70) + (fbm(n, x / 60, y / 12, 2) - 0.5) * 0.5;
    out.set(x, y, mix(mix(p, haze, 0.24), fog, Math.max(0, Math.min(0.5, Math.round(low * 6) / 12))));
  }
  return out;
}
