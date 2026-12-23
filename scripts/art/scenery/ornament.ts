/** The carver's repertory (T-170): piers, vaults, windows, the dead, the sworn, their banners and their lights. */
import { hex, rng } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, headOf, inside, lancet, limb, mould, turned, type Ramp } from './carve.ts';
import { BONE, CLOTH, GOLD, IRON, MOSS, WOOD } from './ramps.ts';

type Rand = () => number;

/** A drawing in shades 0-9 of its ramp; '.' is nothing. */
export function stamp(c: Carving, r: Ramp, x: number, y: number, rows: readonly string[], z: number, base = 0.46, flip = false, dim = 0): void {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[flip ? row.length - 1 - i : i];
      if (ch !== '.') c.put(x + i, y + j, r, z, Number(ch) / 9 - base - dim);
    }
  });
}

const SKULLS = [
  ['.46664.', '4677764', '5777775', '5117115', '5117114', '.561654', '.363635', '..3.3..'],
  ['.3565..', '456774.', '5777775', '6771177', '3117116', '4566654', '.45353.', '..424..'],
  ['.45653.', '4667764', '5677774', '4112115', '3112114', '.36165.', '.2...2.', '..565..'],
];
export function skull(c: Carving, x: number, y: number, z: number, rand: Rand, dim = 0): void {
  stamp(c, BONE, Math.round(x), Math.round(y), SKULLS[Math.floor(rand() * SKULLS.length)], z, 0.46, rand() < 0.5, dim + rand() * 0.12);
}
/** A thigh bone's knuckle, end on. */
export function knuckle(c: Carving, x: number, y: number, z: number, rand: Rand, dim = 0): void {
  stamp(c, BONE, Math.round(x), Math.round(y), rand() < 0.5 ? ['.56.', '5674', '4553', '.32.'] : ['.65.', '5564', '4543', '.23.'], z, 0.46, false, dim + rand() * 0.16);
}
/** A long bone lying along. */
export function longBone(c: Carving, x: number, y: number, len: number, z: number, dim = 0): void {
  stamp(c, BONE, x, y, ['65', '56', '43'], z, 0.46, false, dim);
  stamp(c, BONE, x + len - 2, y, ['56', '65', '34'], z, 0.46, false, dim);
  for (let i = 2; i < len - 2; i++) c.put(x + i, y + 1, BONE, z, 0.12 - dim);
}

/**
 * A wall of the dead, as the old ossuaries built them: courses of knuckles, a band of skulls every few, and skulls set
 * into a figure where one is asked for.
 */
export function boneWall(c: Carving, x0: number, y0: number, w: number, h: number, z: number, seed: number, figure?: 'cross' | 'ring' | 'flame', dim = 0): void {
  const rand = rng(seed);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) c.put(x, y, BONE, z - 2.5, -0.42);
  const mx = x0 + w / 2;
  const my = y0 + h * 0.46;
  const inFigure = (x: number, y: number) => {
    const dx = x - mx;
    const dy = y - my;
    if (figure === 'cross') return (Math.abs(dx) < 5 && Math.abs(dy) < 26) || (Math.abs(dy + 8) < 5 && Math.abs(dx) < 17);
    if (figure === 'ring') return Math.abs(Math.hypot(dx, dy) - 16) < 5;
    if (figure === 'flame') return inFlame(dx, (dy + 24) / 48, 26) === 1;
    return false;
  };
  let row = 0;
  for (let y = y0; y < y0 + h - 2; row++) {
    const skulls = row % 6 === 2;
    const step = skulls ? 8 : 4;
    for (let x = x0 + (row % 2 ? -2 : 0); x < x0 + w - 1; x += step) {
      if (x < x0 - 1 || x + step > x0 + w + 2) continue;
      if (skulls) skull(c, x, y, z, rand, dim);
      else knuckle(c, x, y + (rand() < 0.2 ? 1 : 0), z - rand() * 0.6, rand, dim + 0.12 + (rand() < 0.08 ? 0.2 : 0));
    }
    y += skulls ? 8 : 4;
  }
  if (figure)
    for (let y = y0 + 1; y < y0 + h - 8; y += 7) for (let x = x0 + 1; x < x0 + w - 6; x += 7) if (inFigure(x + 3.5, y + 4)) skull(c, x, y, z + 1.2, rand, dim - 0.1);
}

/** A clustered pier: a drum with a slender shaft on either side, ringed, on a moulded base, under a leafed capital. */
export function pier(c: Carving, r: Ramp, cx: number, y0: number, y1: number, z: number, o: { half?: number; plain?: boolean; seed?: number } = {}): void {
  const { half = 7, plain = false, seed = cx } = o;
  const rand = rng(seed * 31 + 7);
  const capH = 13;
  const baseH = 12;
  const shaft = (sx: number, R: number, zz: number) => {
    for (let y = y0 + capH - 2; y < y1 - baseH + 2; y++)
      for (let x = Math.ceil(sx - R); x <= Math.floor(sx + R); x++) {
        const u = (x - sx) / (R + 0.3);
        const drum = (y - y0 + Math.round(sx) * 3) % 31;
        const joint = R > 4 && drum === 0;
        c.over(x, y, r, zz + Math.sqrt(Math.max(0, 1 - u * u)) * R * 0.85 + c.rough(x, y, 5) * 0.7 - (joint ? 1.1 : 0), (joint ? -0.1 : 0) + c.rough(x + 90, y, 16) * 0.12);
      }
  };
  shaft(cx - half + 1, 2.4, z);
  shaft(cx + half - 1, 2.4, z);
  shaft(cx, half - 2.4, z + 1);
  // A band of rings half way, where the shafts are tied to the drum.
  if (!plain && y1 - y0 > 96) turned(c, r, cx, Math.round((y0 + y1) / 2) - 3, [[2, half + 2, 1], [2, half + 1, 0], [2, half + 2, 1]], z + 2, { flat: true });
  // The capital: an abacus, two ranks of leaves, a necking.
  const ab = half + 5;
  turned(c, r, cx, y0, [[3, ab, 2.6], [1, ab - 1, 1]], z + 2, { flat: true, t: 0.05 });
  for (let j = 0; j < 8; j++)
    for (let x = Math.ceil(cx - ab + 1 + j * 0.45); x <= cx + ab - 1 - j * 0.45; x++) {
      const leaf = Math.abs((((x - cx + 100 + (j > 4 ? 2 : 0)) % 5) - 2) / 2.5);
      const curl = j % 4 === 0 ? 0.9 : 0;
      c.over(x, y0 + 4 + j, r, z + 4.2 - j * 0.22 - leaf * 1.7 + curl, 0.02 - (leaf > 0.7 ? 0.12 : 0));
    }
  turned(c, r, cx, y0 + 12, [[2, half + 1, 1.5]], z + 2, { flat: true });
  // The base: rolls stepping out onto a square plinth.
  turned(c, r, cx, y1 - baseH, [[2, half + 1, 1], [1, half, 0], [3, half + 2, 1.4]], z + 1.6);
  turned(c, r, cx, y1 - baseH + 6, [[1, half + 3, 1.4], [5, half + 4, 1.8]], z + 2.4, { flat: true, t: 0.02 });
  // Age: a bite out of the plinth or the abacus.
  for (let k = 0; k < 3; k++) {
    const bx = cx + (rand() < 0.5 ? -1 : 1) * (half + 2 + rand() * 3);
    const by = rand() < 0.5 ? y0 + rand() * 4 : y1 - rand() * 6;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i, j) < 1.4 + rand()) c.nudge(bx + i, by + j, -1.6, -0.06);
  }
}

/** The blind arch from pier to pier that carries the vault, with the web of the vault above it. */
export function bay(c: Carving, r: Ramp, x0: number, x1: number, spring: number, z: number, o: { k?: number; width?: number } = {}): (x: number, y: number) => number {
  const { k = 1.05, width = 9 } = o;
  const cx = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  const sd = lancet(cx, spring, half, 9999, k);
  const top = spring - headOf(half, k);
  // The web: thin stones laid in rays, darker toward the crown.
  for (let y = Math.max(0, Math.floor(top - 40)); y <= spring; y++)
    for (let x = Math.ceil(x0); x < x1; x++) {
      const d = sd(x, y);
      if (d < width - 1) continue;
      const g = d / 7;
      const joint = g - Math.floor(g) < 0.15;
      c.put(x, y, r, z - 2 + c.rough(x, y, 6) * 0.8 - (joint ? 0.8 : 0), -0.1 - Math.min(0.12, d * 0.003));
    }
  mould(c, r, sd, [x0 - 1, top, x1 + 1, spring], [
    { from: 0, to: 2, z: z + 1.2, as: 'cove', t: -0.04 },
    { from: 2, to: 5, z: z + 2, as: 'roll' },
    { from: 5, to: width, z: z + 1.6, as: 'flat' },
  ], { stones: 26, cx, cy: spring, base: spring });
  return sd;
}

/** A niche with a moulded pointed head. Returns its distance field. */
export function niche(c: Carving, r: Ramp, cx: number, base: number, half: number, spring: number, z: number, o: { deep?: number; k?: number; sill?: boolean; gable?: boolean; t?: number } = {}): (x: number, y: number) => number {
  const { deep = 6, k = 1.4, sill = true, gable = false, t = -0.16 } = o;
  const sd = lancet(cx, spring, half, base, k);
  const top = spring - headOf(half, k);
  if (gable) {
    // A steep gable over it, crocketed, with a finial.
    const peak = top - half * 0.95 - 6;
    for (let y = Math.floor(peak); y < spring; y++) {
      const reach = ((y - peak) / (spring - peak)) * (half + 8);
      for (let x = Math.ceil(cx - reach); x <= cx + reach; x++) {
        const e = reach - Math.abs(x - cx);
        c.over(x, y, r, z + (e < 2.5 ? 3 : 1.6) + c.rough(x, y, 5) * 0.4, e < 1 ? 0.06 : e < 3.5 && e >= 2.5 ? -0.12 : 0);
      }
      if ((y - Math.floor(peak)) % 6 === 4) for (const s of [-1, 1]) egg(c, r, cx + s * (reach + 0.6), y, 1.6, 1.6, z + 3, 1, 0.04);
    }
    turned(c, r, cx, Math.floor(peak) - 6, [[2, 1.4, 2], [2, 2.6, 2.6], [3, 1.2, 2]], z + 2);
  }
  inside(sd, [cx - half, top, cx + half, base], (x, y, d) => {
    const back = Math.min(1, -d / 3.5);
    const round = Math.abs(x - cx) / half;
    c.put(x, y, r, z - deep * back + round * round * 2.5 + c.rough(x, y, 7) * 0.6, t * back - 0.05);
  });
  mould(c, r, sd, [cx - half, top, cx + half, base], [
    { from: 0, to: 2.2, z: z + 1.6, as: 'roll' },
    { from: 2.2, to: 3.4, z: z - 0.2, as: 'flat', t: -0.1 },
    { from: 3.4, to: 6, z: z + 1.4, as: 'flat' },
  ], { stones: 13, cx, cy: spring, base: base - 1 });
  if (sill) turned(c, r, cx, base, [[2, half + 7, 3], [2, half + 5, 1.5]], z + 0.6, { flat: true, t: 0.04 });
  return sd;
}

/** A tall window: two lights and a wheel in its head, glass or open air. */
export function traceried(c: Carving, r: Ramp, cx: number, base: number, half: number, spring: number, z: number, o: { k?: number; glass?: Ramp; glow?: (x: number, y: number) => number; seed?: number; broken?: number; lights?: 2 | 3 } = {}): void {
  const { k = 1.35, glass, glow, seed = cx, broken = 0, lights = 2 } = o;
  const rand = rng(seed * 17 + 3);
  const sd = lancet(cx, spring, half, base, k);
  const top = spring - headOf(half, k);
  const n = lights;
  const lw = (half * 2) / n;
  const subs = Array.from({ length: n }, (_, i) => lancet(cx - half + lw * (i + 0.5), spring + 4, lw / 2 - 1, base, 1.25));
  const ry = spring - headOf(half, k) * 0.42;
  const R = half * 0.42;
  const panes = new Map<number, number>();
  inside(sd, [cx - half, top, cx + half, base], (x, y) => {
    const wheel = Math.hypot(x - cx, y - ry) - R;
    const a = Math.atan2(y - ry, x - cx);
    const petals = R > 5 ? Math.abs((((a / Math.PI) * 3 + 9) % 1) - 0.5) : 1;
    const open = Math.min(...subs.map((f) => f(x, y))) < 0 || (wheel < 0 && !(R > 5 && petals < 0.13 && Math.hypot(x - cx, y - ry) > 2.2));
    const gone = broken > 0 && c.rough(x * 0.5 + seed * 30, y, 26, 1) > 0.42 - broken;
    if (!open && !gone) {
      c.put(x, y, r, z + 0.4 + Math.min(1.5, Math.min(...subs.map((f) => Math.abs(f(x, y))), Math.abs(wheel))) * 0.7, 0);
      return;
    }
    if (!glass) { c.hole(x, y); return; }
    // Leaded panes, each its own shade; a few are out.
    const u = Math.floor((x - cx + y) / 8) * 1000 + Math.floor((x - cx - y) / 8);
    if (!panes.has(u)) panes.set(u, rand());
    const q = panes.get(u)!;
    if (q < 0.05) { c.hole(x, y); return; }
    const lead = Math.floor(((((x - cx + y) % 8) + 8) % 8)) === 0 || Math.floor(((((x - cx - y) % 8) + 8) % 8)) === 0;
    c.put(x, y, glass, z - 3, (q - 0.5) * 0.3 + (glow?.(x, y) ?? 0) - (lead ? 0.26 : 0));
  });
  mould(c, r, sd, [cx - half, top, cx + half, base], [
    { from: 0, to: 2, z: z + 1.4, as: 'roll' },
    { from: 2, to: 3.6, z: z - 0.4, as: 'flat', t: -0.1 },
    { from: 3.6, to: 7, z: z + 1.5, as: 'flat' },
  ], { stones: 17, cx, cy: spring, base: base - 1 });
  turned(c, r, cx, base, [[2, half + 8, 3], [2, half + 6, 1.4]], z + 0.6, { flat: true, t: 0.05 });
}

/** One of the sworn in stone: helmed, cloaked, both hands on a grounded sword. `h` is his height. */
export function knight(c: Carving, r: Ramp, cx: number, base: number, h: number, z: number, o: { headless?: boolean; seed?: number; t?: number } = {}): void {
  const s = h / 64;
  const { headless = false, t = 0.03 } = o;
  const X = (v: number) => cx + v * s;
  const Y = (v: number) => base - v * s;
  const big = s > 1.4;
  /** A plate: an egg of steel with a rolled lower rim. */
  const plate = (px: number, py: number, rx: number, ry: number, zz: number, tt = 0) => {
    egg(c, r, X(px), Y(py), rx * s, ry * s, zz, 0.9, t + tt);
    for (let a = 0.35; a < 2.8; a += 0.5 / (rx * s)) c.over(X(px) + Math.cos(a) * rx * s * 0.96, Y(py) + Math.sin(a) * ry * s * 0.96, r, zz + 1.6, t + tt + 0.07);
  };
  // The cloak: folds that spread as they fall.
  for (let y = Math.round(Y(49)); y <= base; y++) {
    const v = (y - Y(49)) / (base - Y(49));
    const half = (8.5 + v * 4.5) * s;
    for (let x = Math.ceil(cx - half); x <= cx + half; x++) {
      const u = (x - cx) / half;
      c.over(x, y, r, z + 1 * s + Math.sqrt(Math.max(0, 1 - u * u * 0.9)) * 2.4 * s + Math.sin(u * 11 + v * 1.7) * (0.6 + v), t - 0.09);
    }
  }
  // Greaves, knees, sabatons.
  for (const d of [-1, 1]) {
    limb(c, r, X(d * 3.4), Y(26), 2.9 * s, X(d * 3.9), Y(15), 2.4 * s, z + 5 * s, { t });
    limb(c, r, X(d * 3.9), Y(14), 2.3 * s, X(d * 4), Y(3), 1.8 * s, z + 5 * s, { t: t - 0.02 });
    plate(d * 3.9, 14.5, 2.4, 2.1, z + 6.4 * s, 0.05);
    limb(c, r, X(d * 4), Y(1.5), 1.6 * s, X(d * 5.8), Y(1), 1.5 * s, z + 6 * s, { t: t + 0.02 });
  }
  // The skirt of lames, and the tabard's tail between the legs.
  for (let y = Math.round(Y(30.5)); y <= Y(22); y++) { const v = (y - Y(30.5)) / (Y(22) - Y(30.5)); const half = (6 + v * 1.6) * s; const lame = (v * 3) % 1; for (let x = Math.ceil(cx - half); x <= cx + half; x++) { const u = (x - cx) / half; c.over(x, y, r, z + 6 * s + Math.sqrt(Math.max(0, 1 - u * u)) * 2.6 * s + lame * 0.9, t + (lame < 0.24 ? -0.1 : 0)); } }
  for (let y = Math.round(Y(24)); y <= Y(8); y++) for (let x = Math.ceil(X(-2.4)); x <= X(2.4); x++) c.over(x, y, r, z + 8.4 * s + Math.sin((x - cx) * 2.1) * 0.5, t - 0.05);
  // Breastplate: a keel down its middle, a line under the ribs; the belt.
  for (let y = Math.round(Y(48)); y <= Y(31); y++) {
    const v = (y - Y(48)) / (Y(31) - Y(48));
    const half = (7.2 - v * v * 2.2 - (v < 0.12 ? (0.12 - v) * 14 : 0)) * s;
    for (let x = Math.ceil(cx - half); x <= cx + half; x++) {
      const u = (x - cx) / half;
      const chest = Math.sin(Math.PI * Math.min(1, v * 1.25)) * 1.6;
      c.over(x, y, r, z + 5 * s + (Math.sqrt(Math.max(0, 1 - u * u * 0.96)) * 3.6 + chest) * s * 0.8 - Math.abs(u) * 0.6, t + (Math.abs(v - 0.7) < 0.04 ? -0.12 : 0) + (Math.abs(u) < 0.09 ? 0.05 : 0));
    }
  }
  turned(c, r, cx, Math.round(Y(32.4)), [[Math.max(1, Math.round(1.6 * s)), 5.4 * s, 1]], z + 7 * s, { t: t + 0.06 });
  // Arms: down to the elbow, then in to the pommel; gauntlets one over the other.
  for (const d of [-1, 1]) {
    limb(c, r, X(d * 9), Y(45), 2.2 * s, X(d * 10), Y(37.5), 1.9 * s, z + 5.4 * s, { t: t - 0.02 });
    limb(c, r, X(d * 10), Y(37), 2 * s, X(d * 2.6), Y(33.4), 1.5 * s, z + 8.4 * s, { t: t + 0.02 });
    plate(d * 10, 37.4, 2.2, 1.9, z + 8 * s, 0.06);
    // Pauldrons in three lames.
    plate(d * 8.6, 47.6, 4.2, 3.2, z + 7 * s, 0.06);
    plate(d * 9.4, 44.9, 3.4, 1.9, z + 6.6 * s, 0.01);
    if (big) plate(d * 9.8, 42.9, 2.9, 1.5, z + 6.2 * s, -0.02);
  }
  // The sword, point down.
  const w = Math.max(1, Math.round(1.1 * s));
  for (let y = Math.round(Y(28)); y <= base - 1; y++) for (let x = -w; x <= w; x++) c.over(X(0) + x, y, r, z + 11 * s - Math.abs(x) * 0.8, t + (x < 0 ? 0.16 : x === 0 ? 0.02 : -0.08));
  turned(c, r, cx, Math.round(Y(29.4)), [[Math.max(1, Math.round(1.5 * s)), 5.2 * s, 2]], z + 10 * s, { flat: true, t: t + 0.1 });
  plate(-0.8, 33.4, 1.9, 1.5, z + 11 * s, 0.06);
  plate(0.8, 31.6, 1.9, 1.4, z + 11.4 * s, 0.03);
  egg(c, r, X(0), Y(36), 1.3 * s, 1.3 * s, z + 11 * s, 1, t + 0.12);
  if (headless) { turned(c, r, cx, Math.round(Y(50)), [[Math.max(2, Math.round(2.4 * s)), 2.6 * s, 0]], z + 5 * s, { t: t - 0.04 }); return; }
  // Gorget and helm: a slit to see by, breaths beneath it, a low crest.
  plate(0, 49.4, 4, 2, z + 7 * s, 0);
  egg(c, r, X(0), Y(56), 4 * s, 5.6 * s, z + 7 * s, 0.9, t + 0.05);
  for (let y = Math.round(Y(56)); y <= Y(50.8); y++) { const half = (3.9 - ((y - Y(56)) / (Y(50.8) - Y(56))) * 1.5) * s; for (let x = Math.ceil(cx - half); x <= cx + half; x++) c.over(x, y, r, z + 10 * s - Math.abs((x - cx) / half) * 2.4, t + 0.01); }
  for (let x = Math.round(X(-2.8)); x <= X(2.8); x++) for (let j = 0; j < Math.max(1, Math.round(0.8 * s)); j++) if (Math.abs(x - cx) > 0.4 * s) c.put(x, Math.round(Y(56.2)) + j, r, z + 7 * s, -0.42);
  for (const d of [-1, 1]) for (let k = 0; k < 3; k++) c.nudge(X(d * 1.4), Y(54.2 - k * 1.2), -1, -0.2);
  limb(c, r, X(0), Y(62.4), 0.7 * s, X(0), Y(56.6), 0.8 * s, z + 11 * s, { t: t + 0.1 });
}

/** A mourner: hooded, head bowed, hands together in deep sleeves. */
export function mourner(c: Carving, r: Ramp, cx: number, base: number, h: number, z: number, o: { t?: number; turn?: number } = {}): void {
  const s = h / 52;
  const { t = 0.02, turn = 0 } = o;
  const Y = (v: number) => base - v * s;
  for (let y = Math.round(Y(40)); y <= base; y++) {
    const v = (y - Y(40)) / (base - Y(40));
    const half = (5.2 + Math.sqrt(v) * 4 + v * v * 2.4) * s;
    const lean = turn * (1 - v) * 1.5 * s;
    for (let x = Math.ceil(cx + lean - half); x <= cx + lean + half; x++) {
      const u = (x - cx - lean) / half;
      const fold = Math.sin(u * 7.5 + turn * v * 2 + v * 0.8) * (0.5 + v * 1.1);
      c.over(x, y, r, z + 2 + Math.sqrt(Math.max(0, 1 - u * u)) * 5 * s + fold, t);
    }
  }
  const hx = cx + turn * 2 * s;
  egg(c, r, hx, Y(42), 5 * s, 6.2 * s, z + 4 * s, 1, t + 0.03);
  // The hood's hollow.
  for (let y = Math.round(Y(44)); y <= Y(37.5); y++) for (let x = Math.round(hx - 2.4 * s); x <= hx + 2.4 * s; x++) if (((x - hx - turn) / (2.5 * s)) ** 2 + ((y - Y(40.6)) / (3.6 * s)) ** 2 < 1) c.put(x, y, r, z + 3.4 * s, -0.36);
  // Sleeves meeting.
  for (const d of [-1, 1]) limb(c, r, cx + d * 5.6 * s, Y(32), 2.6 * s, cx + d * 1.2 * s, Y(25), 2.8 * s, z + 6.4 * s, { t: t + 0.02 });
  egg(c, r, cx, Y(26.5), 2 * s, 2.6 * s, z + 8.6 * s, 1, t + 0.12);
}

/** A winged figure with lowered head: for the places that were holy. */
export function angel(c: Carving, r: Ramp, cx: number, base: number, h: number, z: number, o: { t?: number; brokenWing?: -1 | 1 } = {}): void {
  const s = h / 60;
  const { t = 0.02, brokenWing } = o;
  for (const d of [-1, 1] as const) {
    const cut = brokenWing === d ? 0.45 : 1;
    // Three ranks of feathers folding down from the shoulder.
    for (let k = 0; k < 9; k++) {
      const a = k / 8;
      if (a > cut) continue;
      const x0 = cx + d * (3 + a * 9) * s;
      const y0 = base - (44 + Math.sin(a * 2.2) * 12) * s;
      const len = (34 - a * 12) * s;
      limb(c, r, x0, y0, 1.9 * s, x0 + d * (2 + a * 3) * s, y0 + len, 0.9 * s, z + 1 + a * 1.4, { t: t - 0.03 });
    }
    limb(c, r, cx + d * 3 * s, base - 43 * s, 2 * s, cx + d * 11 * cut * s, base - (43 + 13 * cut) * s, 1.7 * s, z + 3, { t: t + 0.04 });
  }
  mourner(c, r, cx, base, h * 0.86, z + 2, { t });
}

/** A tomb chest with a figure lying on it, hands together. */
export function tomb(c: Carving, r: Ramp, cx: number, base: number, w: number, z: number, o: { seed?: number; t?: number; bare?: boolean } = {}): void {
  const half = w / 2;
  const { t = 0.02, bare = false } = o;
  const top = base - 19;
  turned(c, r, cx, base - 3, [[3, half + 3, 3]], z, { flat: true, t });
  for (let y = top + 3; y < base - 3; y++) for (let x = Math.ceil(cx - half); x <= cx + half; x++) c.put(x, y, r, z + 2 + c.rough(x, y, 5) * 0.5, t - 0.03);
  // Little arches along its side, a mourner's shape in each.
  const n = Math.max(3, Math.round(w / 9));
  for (let i = 0; i < n; i++) {
    const ax = cx - half + (w * (i + 0.5)) / n;
    inside(lancet(ax, top + 8, 2.6, base - 4, 1.3), [ax - 3, top + 3, ax + 3, base - 4], (x, y) => c.put(x, y, r, z - 0.6, -0.16));
    limb(c, r, ax, top + 10, 0.9, ax, base - 5, 1.4, z + 0.4, { t: t - 0.02 });
  }
  turned(c, r, cx, top, [[1, half + 3, 4], [2, half + 2, 3]], z, { flat: true, t: t + 0.06 });
  if (bare) return;
  const b = top - 1;
  limb(c, r, cx - half + 11, b - 2.4, 2.9, cx + half - 8, b - 1.6, 2, z + 3, { t });
  limb(c, r, cx - half + 13, b - 3.4, 2.6, cx - half + 21, b - 3, 2.4, z + 3.4, { t: t + 0.03 });
  egg(c, r, cx - half + 7, b - 3, 2.8, 2.6, z + 4, 1, t + 0.05);
  for (let x = Math.round(cx - half + 2); x < cx - half + 10; x++) c.over(x, b, r, z + 3, t);
  limb(c, r, cx - half + 17, b - 5, 1.1, cx - half + 20, b - 7, 0.7, z + 5, { t: t + 0.1 });
  limb(c, r, cx + half - 8, b - 1, 1, cx + half - 6, b - 5, 1, z + 4, { t });
}

/** The Order's seal: a flame in a ring of rays. */
export function seal(c: Carving, r: Ramp, cx: number, cy: number, R: number, z: number, o: { flame?: Ramp; t?: number; rays?: number } = {}): void {
  const { flame = r, t = 0, rays = 16 } = o;
  for (let y = Math.floor(cy - R - 1); y <= cy + R + 1; y++)
    for (let x = Math.floor(cx - R - 1); x <= cx + R + 1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d > R) continue;
      const u = d / R;
      const a = Math.atan2(y - cy, x - cx);
      let zz = z;
      let tt = t;
      if (u > 0.9) zz += 2.4 * Math.sin(((u - 0.9) / 0.1) * Math.PI) + 0.8;
      else if (u > 0.82) { zz -= 0.8; tt -= 0.1; }
      else if (u > 0.56) {
        const g = Math.abs((((a / Math.PI / 2) * rays + rays * 2 + 0.5) % 1) - 0.5) * 2;
        const ray = g < (0.82 - u) * 3.1;
        zz += ray ? 1.8 - g * 1.4 : -0.8;
        tt += ray ? 0.05 : -0.1;
      } else if (u > 0.48) zz += 1.6;
      else { zz -= 1.2; tt -= 0.08; }
      c.put(x, y, r, zz + c.rough(x, y, 6) * 0.5, tt);
    }
  flameAt(c, flame, cx, cy + R * 0.36, R * 0.4, z + 0.6, t + 0.08);
}

/** How wide a flame is, 0 at its tip to 1 at its foot: broad low down, drawn up to a point. */
const tongue = (v: number): number => (v <= 0 || v >= 1 ? 0 : v < 0.68 ? Math.pow(v / 0.68, 1.35) : Math.sqrt(1 - ((v - 0.68) / 0.34) ** 2));
/** Whether a place is in the Order's flame, 2 in its hollow heart. `dx` from its middle, `v` 0 at its tip, 1 at its foot. */
export function inFlame(dx: number, v: number, h: number): 0 | 1 | 2 {
  const mid = Math.sin(v * 5.2 + 0.4) * h * 0.12 * (1 - v);
  if (v > 0.5 && Math.abs(dx - mid * 0.4) < tongue((v - 0.5) / 0.44) * h * 0.24) return 2;
  if (Math.abs(dx - mid) < tongue(v) * h * 0.52) return 1;
  for (const d of [-1, 1]) { const u = (v - 0.34) / 0.62; if (Math.abs(dx - d * h * (0.62 - u * 0.2)) < tongue(u) * h * 0.2) return 1; }
  return 0;
}
/** A tongue of flame, `h` high over twice that. */
export function flameAt(c: Carving, r: Ramp, cx: number, base: number, h: number, z: number, t = 0): void {
  for (let y = Math.floor(base - h * 2); y <= base; y++) {
    const v = (y - (base - h * 2)) / (h * 2);
    for (let x = Math.floor(cx - h); x <= cx + h; x++) {
      const q = inFlame(x - cx, v, h);
      if (q) c.put(x, y, r, z + (q === 2 ? 0.2 : 1.8), t + (q === 2 ? -0.2 : 0));
    }
  }
}

/** A hanging of cloth: folds, a hem in tatters, the Order's flame on it. */
export function banner(c: Carving, x0: number, y0: number, w: number, h: number, z: number, o: { r?: Ramp; mark?: Ramp | null; seed?: number; torn?: number; t?: number; device?: 'flame' | 'sword' | 'eye' } = {}): void {
  const { r = CLOTH, mark = GOLD, seed = x0, torn = 0.5, t = 0, device = 'flame' } = o;
  const rand = rng(seed * 13 + 5);
  const hem = Array.from({ length: w }, (_, i) => h - Math.abs(((i + 0.5) / w) * 2 - 1) * -4 - Math.floor(rand() * 9 * torn) - (rand() < 0.12 * torn ? 12 : 0) - Math.max(0, 5 - Math.abs(i - w / 2)) * 0);
  // The rod.
  for (let x = x0 - 3; x < x0 + w + 3; x++) { c.put(x, y0 - 2, IRON, z + 3, 0.12); c.put(x, y0 - 1, IRON, z + 2.4, -0.1); }
  for (const x of [x0 - 4, x0 + w + 3]) egg(c, IRON, x, y0 - 1.5, 1.5, 1.5, z + 3, 1, 0.1);
  const rips = Array.from({ length: Math.round(3 * torn) }, () => [x0 + 3 + rand() * (w - 6), y0 + h * (0.35 + rand() * 0.45), 1 + rand() * 1.6, 3 + rand() * 7] as const);
  const cx = x0 + w / 2 - 0.5;
  for (let i = 0; i < w; i++)
    for (let j = 0; j < hem[i]; j++) {
      const x = x0 + i;
      const y = y0 + j;
      if (rips.some(([a, b, p, q]) => ((x - a) / p) ** 2 + ((y - b) / q) ** 2 < 1)) continue;
      const v = j / h;
      const fold = Math.sin((i / w) * Math.PI * 4 + Math.sin(v * 3 + seed) * 0.7) * (0.5 + v * 1.2);
      const border = i < 2 || i >= w - 2;
      c.put(x, y, border && mark ? mark : r, z + 1.6 + fold, t + (border ? -0.16 : 0) - v * 0.04);
      if (!mark || border) continue;
      const dx = x - cx;
      const dy = y - (y0 + h * 0.42);
      let on = false;
      if (device === 'flame') on = inFlame(dx, (dy + w * 0.62) / (w * 1.24), w * 0.62) === 1;
      else if (device === 'sword') on = (Math.abs(dx) < 1.1 && Math.abs(dy) < h * 0.27) || (Math.abs(dy + h * 0.13) < 1 && Math.abs(dx) < w * 0.24) || Math.hypot(dx, dy + h * 0.27) < 1.7;
      else { const a = Math.hypot(dx, dy * 1.6); on = Math.abs(a - w * 0.32) < 1 || a < 2.1 || (Math.abs(dx) < 0.8 && dy > w * 0.2 && dy < h * 0.3); }
      if (on) c.put(x, y, mark, z + 2 + fold, t - 0.12);
    }
}

/** A chain hanging down from a hook. */
export function chain(c: Carving, x: number, y0: number, y1: number, z: number, t = 0): void {
  for (let y = y0; y < y1; y++) {
    const k = (y - y0) % 6;
    if (k < 4) { c.put(x - 1, y, IRON, z + 1.4, t + 0.08); c.put(x + 1, y, IRON, z + 1, t - 0.1); if (k === 0 || k === 3) c.put(x, y, IRON, z + 1.6, t + 0.04); } else c.put(x, y, IRON, z + 1.8, t + 0.12);
  }
}

/** Candles burnt to different heights in their own wax. Their flames are the game's (see `CANDLES`). */
export function candles(c: Carving, x: number, base: number, n: number, z: number, rand: Rand): Array<[number, number]> {
  const wicks: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const h = 3 + Math.floor(rand() * 8);
    const cx = x + i * 4 + Math.floor(rand() * 2);
    for (let y = base - h; y < base; y++) { c.put(cx, y, BONE, z + 3, 0.36 - (y - base + h) * 0.02); c.put(cx + 1, y, BONE, z + 2, 0.08); }
    for (let k = -1; k <= 2; k++) c.put(cx + k, base - 1, BONE, z + 3, 0.16);
    wicks.push([cx + 0.5, base - h - 1]);
  }
  return wicks;
}

/** A frieze: a band of the Order's marks between two fillets. */
export function frieze(c: Carving, r: Ramp, x0: number, x1: number, y: number, z: number, seed: number, t = 0): void {
  const rand = rng(seed);
  for (let x = x0; x < x1; x++) {
    c.put(x, y, r, z + 2.4, t + 0.05);
    c.put(x, y + 1, r, z + 1.6, t - 0.03);
    for (let j = 2; j < 9; j++) c.put(x, y + j, r, z + 0.3 + c.rough(x, y + j, 5) * 0.4, t - 0.02);
    c.put(x, y + 9, r, z + 1.8, t + 0.03);
    c.put(x, y + 10, r, z + 0.8, t - 0.12);
  }
  for (let x = x0 + 3; x < x1 - 5; x += 7) {
    const k = Math.floor(rand() * 5);
    const cut = (i: number, j: number) => { c.nudge(x + i, y + 3 + j, -1.4, -0.12); c.nudge(x + i + 1, y + 4 + j, 0.2, 0.05); };
    for (let j = 0; j < 5; j++) cut(1, j);
    if (k === 0) { cut(2, 0); cut(3, 1); cut(2, 2); }
    else if (k === 1) { cut(0, 1); cut(2, 3); cut(3, 4); }
    else if (k === 2) { cut(2, 1); cut(3, 0); cut(2, 4); cut(3, 4); }
    else if (k === 3) { for (let j = 0; j < 5; j++) cut(3, j); cut(2, 2); }
    else { cut(0, 0); cut(2, 0); cut(3, 2); }
  }
}

/** Water has run down here for a long time. */
export function streaks(c: Carving, x0: number, x1: number, y0: number, y1: number, n: number, seed: number, deep = 0.09): void {
  const rand = rng(seed);
  for (let k = 0; k < n; k++) {
    let x = x0 + rand() * (x1 - x0);
    const w = 1 + rand() * 3.5;
    const top = y0 + rand() * (y1 - y0) * 0.35;
    const end = top + (y1 - top) * (0.35 + rand() * 0.65);
    for (let y = top; y < end; y++) {
      if (rand() < 0.06) x += rand() < 0.5 ? -1 : 1;
      const f = 1 - (y - top) / (end - top);
      for (let i = 0; i < w; i++) c.nudge(x + i, y, 0, -deep * f);
    }
  }
}

/** Moss in the joints and on what lies flat, thickest at the foot of the wall. */
export function moss(c: Carving, x0: number, x1: number, y0: number, y1: number, much: number, r: Ramp = MOSS): void {
  const m = c.mat(r);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = y * c.w + x;
      if (c.m[i] < 0 || c.m[i] === m || c.ramps[c.m[i]] === WOOD || c.z[i] < -2.5) continue;
      const lie = c.at(x, y) - c.at(x, y - 2);
      const n = c.rough(x + 500, y, 11, 3) + c.rough(x, y + 300, 3, 1) * 0.35 + ((y - y0) / (y1 - y0)) * 0.3 + Math.max(-0.1, Math.min(0.2, lie * 0.09));
      if (n > 0.62 - much) c.put(x, y, r, c.at(x, y) + 0.7, c.t[i] * 0.5 + (n - 0.6 + much) * 0.5 - 0.06);
    }
}

/** Roots that have come through, feeling their way down. */
export function roots(c: Carving, r: Ramp, x: number, y: number, len: number, z: number, seed: number, thick = 2.2): void {
  const rand = rng(seed);
  const grow = (x0: number, y0: number, a: number, l: number, w: number) => {
    let px = x0;
    let py = y0;
    for (let k = 0; k < l; k += 2) {
      a += (rand() - 0.5) * 0.7 + (Math.PI / 2 - a) * 0.07;
      const nx = px + Math.cos(a) * 2;
      const ny = py + Math.sin(a) * 2;
      const q = w * (1 - (k / l) * 0.8);
      limb(c, r, px, py, q, nx, ny, q, z, { t: 0 });
      if (w > 1 && rand() < 0.09) grow(nx, ny, a + (rand() < 0.5 ? -0.9 : 0.9), (l - k) * 0.6, q * 0.62);
      px = nx;
      py = ny;
    }
  };
  grow(x, y, Math.PI / 2 + (rand() - 0.5) * 0.8, len, thick);
}

/** A cobweb across an inner corner; `d` 1 leans right, -1 left. */
export function web(c: Carving, x: number, y: number, R: number, d: 1 | -1, z: number): void {
  void z;
  const thread = (px: number, py: number, t: number) => { if (c.m[Math.round(py) * c.w + Math.round(px)] >= 0) c.put(px, py, IRON, c.at(px, py), t); };
  for (let k = 0; k <= 3; k++) { const a = 0.06 + (k / 3) * (Math.PI / 2 - 0.12); for (let q = 2; q < R * (1 - (k % 2) * 0.12); q += 1) thread(x + d * Math.cos(a) * q, y + Math.sin(a) * q, 0.12 - q * 0.006); }
  for (const f of [0.42, 0.7, 0.94]) for (let k = 0; k < 3; k++) for (let v = 0; v <= 1; v += 0.12) { const a = 0.06 + ((k + v) / 3) * (Math.PI / 2 - 0.12); const q = R * f * (1 - 0.16 * Math.sin(Math.PI * v)); thread(x + d * Math.cos(a) * q, y + Math.sin(a) * q, 0.02); }
}

/** Seats of the choir: dark wood, a carved canopy over each. */
export function stalls(c: Carving, x0: number, x1: number, base: number, h: number, z: number, seed: number): void {
  const rand = rng(seed);
  const r = WOOD;
  const n = Math.max(1, Math.round((x1 - x0) / 17));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const a = Math.round(x0 + i * w);
    const b = Math.round(x0 + (i + 1) * w);
    const cx = (a + b) / 2;
    for (let y = base - h; y < base; y++) for (let x = a; x < b; x++) c.put(x, y, r, z + ((x - a) % 4 === 0 ? 0.4 : 1.2), -0.06 + c.rough(x * 3, y * 0.6, 6) * 0.2);
    inside(lancet(cx - 0.5, base - h + 12, w / 2 - 3, base - 16, 1.2), [a + 2, base - h + 2, b - 2, base - 16], (x, y, d) => c.put(x, y, r, z - 0.8, -0.2 + (Math.abs(d + 1.5) < 0.6 ? 0.18 : 0)));
    // The seat, the arms, the poppy heads.
    turned(c, r, cx - 0.5, base - 14, [[2, w / 2 - 1, 3.4], [1, w / 2 - 2, 1]], z + 1, { flat: true, t: 0.1 });
    for (let y = base - 22; y < base; y++) for (let k = 0; k < 2; k++) c.put(a + k, y, r, z + 4 - k, 0.08 - k * 0.1);
    egg(c, r, a + 0.5, base - 24, 2, 2.4, z + 4, 1, 0.12);
    if (rand() < 0.3) for (let y = base - 13; y < base; y++) c.put(cx + (rand() - 0.5) * 3, y, r, z + 0.4, -0.2);
  }
  turned(c, r, (x0 + x1) / 2, base - h - 2, [[2, (x1 - x0) / 2 + 1, 4], [1, (x1 - x0) / 2, 2]], z, { flat: true, t: 0.1 });
}

/** A grating of bars let into the wall. */
export function grille(c: Carving, x0: number, y0: number, w: number, h: number, z: number, o: { hole?: boolean; bent?: number; seed?: number } = {}): void {
  const { hole = true, bent = 0, seed = 1 } = o;
  const rand = rng(seed);
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (hole) c.hole(x, y); else c.put(x, y, IRON, z - 5, -0.4);
  for (let x = x0 + 3; x < x0 + w - 1; x += 6) {
    const q = rand() < bent ? 3 : 0;
    for (let y = y0; y < y0 + h; y++) { const s = Math.round(Math.sin(((y - y0) / h) * Math.PI) * q); c.put(x + s, y, IRON, z + 1, 0.06); c.put(x + s + 1, y, IRON, z, -0.16); }
  }
  for (const y of [y0 + Math.round(h * 0.28), y0 + Math.round(h * 0.74)]) for (let x = x0; x < x0 + w; x++) { c.put(x, y, IRON, z + 1.6, 0.1); c.put(x, y + 1, IRON, z + 0.8, -0.14); }
}

/** Living rock in tilted beds, split along its joints: how high the face stands at a pixel, and how light it lies. */
export function bedrock(c: Carving, w: number, h: number, n: number, seed: number): (x: number, y: number) => [number, number] {
  const r = rng(seed);
  const pts = Array.from({ length: n }, () => ({ x: r() * w, y: r() * h, a: (r() - 0.5) * 0.2, b: (r() - 0.7) * 0.36, z: r() * 3, t: (r() - 0.5) * 0.12 }));
  return (x, y) => {
    const X = x + c.rough(x, y, 15, 2) * 13, Y = y + c.rough(x + 80, y, 15, 2) * 13 + c.rough(x, y, 90, 2) * 40;
    let d1 = 1e9, d2 = 1e9, p = pts[0];
    for (const q of pts) { const d = Math.hypot((X - q.x) * 0.52, (Y - q.y) * 1.5); if (d < d1) { d2 = d1; d1 = d; p = q; } else if (d < d2) d2 = d; }
    const e = d2 - d1;
    return [p.z + (X - p.x) * p.a * 0.4 + (Y - p.y) * p.b + c.rough(x, y, 6) * 1.6 - (e < 1.1 ? 1.6 : 0), -0.05 + p.t - (e < 1.1 ? 0.1 : 0) + c.rough(x, y + 200, 60, 2) * 0.16];
  };
}
export { ashlar };
export const BLACK = hex('#08090d');
