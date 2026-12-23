/**
 * The title land's painter (T-167): everything around the Guardian. A far range, wooded ridges, what grew and was
 * built on his shoulders, the town at the foot of his sword, the cliff where the wanderer stands and the dark firs
 * at the edge. Each is painted once as a material map (land-sheet.ts) and coloured by land-light.ts. Pure: no DOM.
 *
 * World layers count x from the statue's axis. The cliff counts from its tip and the edge from the screen's right
 * side, since the scene places those two by the layout (see `frameFor` in scene.ts).
 */
import { M, blob, finish, line, makeSheet, matAt, poly, put, rect, type Sheet } from './land-sheet.ts';
import { clamp, fbm, fbmP, h01, noise1, smoothstep, vnoise } from './land-util.ts';

/** The world's west and east ends, native px from the statue's axis. */
export const X0 = -900, X1 = 440;
/** One tile of mist, native px. */
export const WID = 1024;
/** The ember in the Guardian's breast, world px. */
export const EMBER = { x: -10, y: 170 };
/** The sword's foot, in the middle of the town. */
const SQUARE = { x: -20, y: 322 };

/** A lit window: its middle, size, own random byte, and the layer it hangs on. */
export interface Lamp { x: number; y: number; w: number; h: number; v: number; on: 'perch' | 'vale' }
export interface Mist { y0: number; h: number; dens: Uint8Array; depth: number; speed: number; alpha: number; after: string }
export interface LandArt {
  sheets: Sheet[];
  mists: Mist[];
  windows: Lamp[];
  chimneys: { x: number; y: number }[];
  /** The river's water, as runs of pixels to glitter on (world px). */
  water: { x: number; y: number; w: number }[];
  /** The cliff's top, by px from its west end, in the cliff's own coordinates. */
  cliffTop: Int16Array;
}
/** The cliff's own span: its tip lies at x = 0, the turf about y = 0. */
export const CLIFF = { x0: -760, x1: 26, y0: -92, y1: 330 };

type N2 = [number, number];
const up = (): N2 => [0, -0.9];

// ── Trees ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** A small fir: tiers that step in and out, needles catching light on one side of each. */
function pine(s: Sheet, x: number, y: number, h: number, z: number, seed: number, mat: number = M.PINE): void {
  const tiers = Math.max(3, Math.round(h / 4.2)), vr = ((h01(x, y, seed) * 4) | 0) << 6;
  const wide = h * (0.23 + 0.08 * h01(x, seed, 2));
  if (h > 7) rect(s, x, y - 2, 1, 3, M.WOOD, z, () => [0, 0], () => -0.3);
  for (let r = 0; r < h - 1; r++) {
    const t = r / (h - 1), k = (t * tiers) % 1;
    const half = Math.max(0.4, wide * (t * 0.82 + 0.1) * (0.55 + 0.5 * k)) + (h01(x + r, y, seed) - 0.5) * 0.9;
    for (let u = -Math.ceil(half); u <= half; u++) {
      const e = u / (half + 0.5);
      put(s, x + u, y - h + r, mat, z, e * 0.85, -0.25 - (1 - k) * 0.45 + 0.35 * Math.abs(e), (k - 0.55) * -0.45 + (h01(x + u, y - h + r, seed + 1) - 0.5) * 0.4, vr);
    }
  }
}

/** A great spruce close by: a ragged dark heart, and boughs that sink, sweep up at the tip and hang with needles. */
function fir(s: Sheet, x: number, y: number, h: number, z: number, seed: number): void {
  const spread = (r: number) => 2 + (r / h) ** 0.8 * h * 0.27;
  for (let r = 0; r < h; r++) {
    const half = spread(r) * (0.2 + 0.3 * vnoise(r * 0.16, seed, 7)) + 0.4;
    for (let u = -Math.ceil(half); u <= half; u++)
      if (h01(x + u, r, seed) < 0.9 - 0.3 * Math.abs(u / half)) put(s, x + u, y - h + r, r % 9 && Math.abs(u) < 1 + r / h ? M.WOOD : M.PINE, z, (u / half) * 0.4, 0.3, -0.42 + (h01(x + u, r, seed + 1) - 0.5) * 0.12, 0);
  }
  for (let r = 4, n = 0; r < h - 6; r += 3.4 + (r / h) * 4.6, n++) {
    for (let k = 0; k < 3; k++) {
      // Two boughs to the sides, and now and then one towards us, foreshortened.
      const side = k === 2 ? (h01(n, 1, seed) - 0.5) * 0.7 : k ? 1 : -1, q = h01(n, k + 2, seed);
      if (q < 0.13) continue;
      const L = spread(r) * (0.52 + 0.62 * q) * (k === 2 ? 0.7 : 1), sag = 0.34 + 0.3 * h01(n, k + 5, seed);
      const y0 = y - h + r + (h01(n, k + 8, seed) - 0.5) * 5, vr = ((h01(n, k + 9, seed) * 4) | 0) << 6;
      for (let u = 0; u < L; u += 0.8) {
        const t = u / L, bx = x + side * u, by = y0 + L * sag * (Math.sin(t * 2.25) * 0.95 - t * 0.12);
        const hang = (1.4 + (1 - t) * 5 * Math.min(1, L / 24)) * (0.35 + 0.95 * h01(Math.round(bx * 0.7), n, seed + k));
        put(s, bx, by, M.PINE, z + 2 + k * 0.4, side * 0.4, -0.75, 0.2 + (h01(bx, by, seed + 5) - 0.5) * 0.3, vr);
        if (h01(bx, n, seed + 6) < 0.32) put(s, bx, by - 1, M.PINE, z + 2, side * 0.3, -0.85, 0.24, vr);
        for (let v = 1; v < hang; v++) put(s, bx + side * v * 0.3, by + v, M.PINE, z + 1.5, side * (0.2 + 0.5 * t), 0.1 + v * 0.05, -0.04 - v * 0.075 + (h01(bx, by + v, seed + 4) - 0.5) * 0.22, vr);
      }
    }
  }
}

/** A broadleaf crown over its bare branches: leaves that turn and fall with the seasons. */
function broadleaf(s: Sheet, x: number, y: number, r: number, z: number, seed: number): void {
  const h = r * 1.5;
  for (let i = 0; i < 7; i++) {
    const a = -1.57 + (i - 3) * 0.33, l = r * (1.1 + 0.6 * h01(i, seed, 1));
    line(s, x, y - h * 0.45, x + Math.cos(a) * l, y - h * 0.45 + Math.sin(a) * l, M.BRANCH, z, 0.3, -0.2, -0.1);
  }
  rect(s, x - Math.max(0.5, r * 0.1), y - h * 0.6, Math.max(1, r * 0.2), h * 0.62, M.WOOD, z, (px) => [(px - x) / r, 0], () => -0.15);
  const n = 6 + Math.round(r * 0.8);
  for (let i = 0; i < n; i++) {
    const a = h01(i, seed, 2) * 6.28, d = Math.sqrt(h01(i, seed, 3)) * r * 0.75;
    const bx = x + Math.cos(a) * d, by = y - h - Math.sin(a) * d * 0.62, br = r * (0.3 + 0.2 * h01(i, seed, 4));
    const vr = (((h01(i >> 1, seed, 5) * 4) | 0) << 6) | ((h01(i, seed, 6) * 64) | 0);
    blob(s, bx, by, br * 1.15, br * 0.9, M.LEAF, z + 1 + (by - y + h + r) * 0.05, vr, 0.75, seed + i,
      (px, py) => (h01(px, py, seed) - 0.5) * 0.55 - clamp((py - (y - h)) / r) * 0.22);
  }
}

// ── The far range and the ridges ────────────────────────────────────────────────────────────────────────────────

/** A mountain face: spurs running down from the ridge, so light and shade fall in slabs. */
function face(x: number, y: number, top: number, seed: number, k: number): N2 {
  const run = (y - top) * 0.55;
  const f = (px: number, py: number) => {
    const w = (vnoise(px * 0.02 * k, py * 0.02 * k, seed) - 0.5) * 34;
    const a = Math.abs(vnoise((px + w + run * 0.7) * 0.045 * k, py * 0.016 * k, seed + 1) - 0.5) * 2;
    const b = Math.abs(vnoise((px + w - run * 0.5) * 0.11 * k, py * 0.05 * k, seed + 2) - 0.5) * 2;
    return (1 - a) * 15 + (1 - b) * 5 + fbm(px * 0.2, py * 0.2, seed + 3, 2) * 1.6;
  };
  const o = f(x, y);
  return [clamp((o - f(x + 1, y)) * 1.25, -0.95, 0.95), clamp((o - f(x, y + 1)) * 1.1 - 0.12, -0.95, 0.95)];
}

function paintRange(): Sheet {
  const s = makeSheet('range', X0, 84, X1 - X0, 226, 0.05, { snowBase: 0.62, rim: 0.7, flat: 0.34 });
  const peak = (x: number, c: number, w: number, h: number) => h * Math.max(0, 1 - Math.abs((x - c) / w) ** 0.86);
  const top = (x: number) => 262 - Math.max(
    peak(x, -250, 190, 128), peak(x, -128, 120, 88), peak(x, 214, 150, 122), peak(x, 372, 170, 92),
    peak(x, -430, 180, 98), peak(x, -640, 210, 134), peak(x, -830, 170, 104), 26)
    - (noise1(x * 0.05, 11) - 0.5) * 20 - (noise1(x * 0.17, 12) - 0.5) * 8 - (h01(x, 1, 13) - 0.5) * 2.2;
  for (let x = X0; x < X1; x++) {
    const t = Math.round(top(x));
    for (let y = t; y < 310; y++) {
      const [nx, ny] = face(x, y, t, 41, 1);
      put(s, x, y, M.FAR, 10, nx, ny, (vnoise(x * 0.3, y * 0.3, 44) - 0.5) * 0.22, ((vnoise(x * 0.03, y * 0.03, 45) * 4) | 0) << 6);
    }
  }
  finish(s, (_, y) => 0.42 + 0.5 * smoothstep(150, 285, y), (x, y) => clamp((y - 214) / -160, -0.4, 0.55) + (vnoise(x * 0.05, y * 0.05, 46) - 0.5) * 0.3, 47);
  return s;
}

function paintWoods(): Sheet {
  const s = makeSheet('woods', X0, 196, X1 - X0, 176, 0.13, { rim: 0.8, flat: 0.2 });
  // Four wooded ridges, each nearer, lower and with bigger trees.
  for (let k = 0; k < 4; k++) {
    const top = (x: number) => 246 + k * 21 - (noise1(x * 0.011 + k * 9, 60 + k) - 0.5) * (54 - k * 9) - (noise1(x * 0.05, 65 + k) - 0.5) * 9
      + 16 * Math.exp(-((x / 150) ** 2));
    for (let x = X0; x < X1; x++) {
      const t = Math.round(top(x));
      for (let y = t; y < 372; y++) put(s, x, y, M.PINE, 10 + k * 20, (vnoise(x * 0.07, y * 0.07, 66) - 0.5) * 1.2, -0.35, -0.2 + (h01(x, y, 67) - 0.5) * 0.3, ((h01(x >> 2, y >> 2, 68) * 4) | 0) << 6);
    }
    for (let i = 0; i < (X1 - X0) * (0.62 - k * 0.07); i++) {
      const x = X0 + h01(i, k, 70) * (X1 - X0), d = h01(i, k, 71) ** 1.6 * 26;
      pine(s, Math.round(x), Math.round(top(x) + d + 2), 5 + k * 2.6 + h01(i, k, 72) * (5 + k * 2), 11 + k * 20 + d * 0.6, 73 + k);
    }
  }
  finish(s, (_, y) => clamp(0.68 - (y - 230) * 0.0036 + 0.12 * smoothstep(300, 350, y), 0.3, 0.75), () => 0, 74);
  return s;
}

// ── What has settled on the Guardian ────────────────────────────────────────────────────────────────────────────

function paintPerch(lamps: Lamp[]): Sheet {
  const s = makeSheet('perch', -150, 66, 300, 120, 0.3, { flat: 0.04 });
  // A little wood on the shoulder over the town.
  const ground = (x: number) => 133 + ((x + 90) / 46) ** 2 * 15;
  for (let i = 0; i < 17; i++) {
    const x = Math.round(-126 + i * 4.3 + h01(i, 1, 80) * 3);
    if (Math.abs(x + 92) < 6) continue;
    pine(s, x, Math.round(ground(x)) + 1, 8 + h01(i, 2, 80) * 13, 60 + (h01(i, 3, 80) * 20 | 0), 81);
  }
  // A watch-house on the other, with its lamp and a ladder down the plates.
  const x = 106, y = 131;
  rect(s, x - 6, y - 21, 13, 23, M.STONE, 90, (px) => [(px - x) / 8, 0], (px, py) => (((py + 40) % 4 === 0) || ((px + ((py >> 2) & 1) * 3) % 6 === 0) ? -0.28 : 0) + (h01(px, py, 82) - 0.5) * 0.25, 64);
  rect(s, x - 8, y - 24, 17, 3, M.STONE, 91, up, () => -0.02, 0);
  for (let i = -8; i <= 8; i += 4) rect(s, x + i, y - 27, 2, 3, M.STONE, 91, up, () => 0.05);
  poly(s, [x - 6, y - 26, x + 7, y - 26, x + 0.5, y - 42], M.ROOF, 92, (px) => [(px - x) / 7, -0.4], (_px, py) => (py % 3 === 0 ? -0.25 : 0.05));
  line(s, x, y - 47, x, y - 42, M.BRONZE, 92, 0, 0, 0.3);
  const lamp = (lx: number, ly: number, w: number, h: number) => { rect(s, lx, ly, w, h, M.WINDOW, 93, () => [0, 0], () => 0.4, 0); lamps.push({ x: lx + w / 2, y: ly + h / 2, w, h, v: 7, on: 'perch' }); };
  lamp(x - 1, y - 18, 3, 5);
  lamp(x - 4, y - 8, 2, 3);
  for (let i = 0; i < 40; i++) { const ly = y + i, lx = x + 9 + i * 0.52; put(s, lx, ly, M.WOOD, 90, -0.4, 0, 0.1); put(s, lx + 4, ly, M.WOOD, 90, 0.4, 0, -0.2); if (i % 3 === 0) line(s, lx, ly, lx + 4, ly, M.WOOD, 89, 0, -0.5, 0.1); }
  pine(s, x - 17, y + 3, 11, 80, 83);
  pine(s, x - 23, y + 7, 8, 81, 83);
  finish(s, () => 0.1, () => 0, 84);
  return s;
}

// ── The town ────────────────────────────────────────────────────────────────────────────────────────────────────

interface Town { s: Sheet; lamps: Lamp[]; chimneys: { x: number; y: number }[] }

function house(t: Town, x: number, y: number, w: number, h: number, z: number, seed: number): void {
  const { s, lamps } = t, r = (k: number) => h01(x, y + k, seed);
  const gable = r(1) < 0.45, rh = Math.round((gable ? w * 0.62 : w * 0.42) + r(2) * 3), wood = r(3) < 0.6;
  const vr = ((r(4) * 4) | 0) << 6;
  rect(s, x, y - h, w, h + 2, wood ? M.PLASTER : M.STONE, z, (px) => [((px - x) / w - 0.5) * 0.7, 0.05], (px, py) => {
    // Timber framing, or courses of stone; darker under the eaves.
    const u = px - x, v = py - (y - h);
    const eave = v < 2 ? -0.32 : 0;
    if (!wood) return eave + ((v % 3 === 2 || (u + ((v / 3) | 0) * 2) % 5 === 0) ? -0.2 : 0) + (h01(px, py, seed) - 0.5) * 0.18;
    return eave + (h01(px, py, seed) - 0.5) * 0.14;
  }, vr);
  if (wood) {
    const beam = (a: number, b: number, c: number, d: number) => line(s, a, b, c, d, M.WOOD, z, 0, 0, -0.12);
    beam(x, y - h, x, y); beam(x + w - 1, y - h, x + w - 1, y); beam(x, y - (h >> 1), x + w - 1, y - (h >> 1));
    if (w > 9) { beam(x + (w >> 1), y - h, x + (w >> 1), y); beam(x + 1, y - 1, x + (w >> 1) - 1, y - (h >> 1)); }
  }
  // The roof: a gable to the front, or its long side with rows of shingles.
  const top = y - h;
  if (gable) {
    const mid = x + (w - 1) / 2;
    poly(s, [x, top + 0.5, x + w, top + 0.5, mid + 0.5, top - rh], wood ? M.PLASTER : M.STONE, z, () => [0, 0], (px, py) => (h01(px, py, seed) - 0.5) * 0.15 - 0.05, vr);
    for (let i = 0; i <= rh + 2; i++) {
      const f = i / rh, a = mid - f * (w / 2) , b = mid + f * (w / 2);
      for (let k = -1; k < 2; k++) { put(s, a + k - 1, top - rh + i, M.ROOF, z + 1, -0.75, -0.55, k * -0.1 + (i % 2) * 0.1, vr); put(s, b - k + 1, top - rh + i, M.ROOF, z + 1, 0.75, -0.55, k * -0.1 - (i % 2) * 0.1, vr); }
    }
  } else {
    for (let i = 0; i < rh; i++) {
      const inset = Math.max(0, 2.5 - i * 0.6);
      for (let u = -2 + inset; u < w + 2 - inset; u++) {
        const px = Math.round(x + u), py = top - rh + i + 1;
        put(s, px, py, M.ROOF, z + 1, (u / w - 0.5) * 0.4, -0.72, (i % 3 === 2 ? -0.26 : 0.08) + ((px + ((i / 3) | 0) * 2) % 4 === 0 ? -0.14 : 0) + (h01(px, py, seed) - 0.5) * 0.22, vr);
      }
    }
  }
  if (r(5) < 0.62) {
    const cx = x + 2 + ((r(6) * (w - 5)) | 0), cy = top - rh - 1;
    rect(s, cx, cy - 2, 3, Math.round(rh * 0.7) + 2, M.STONE, z + 2, (px) => [(px - cx - 1) * 0.6, 0], (_, py) => (py % 2 ? -0.1 : 0.05), 128);
    if (r(7) < 0.6) t.chimneys.push({ x: cx + 1, y: cy - 3 });
  }
  const lamp = (lx: number, ly: number, lw: number, lh: number, k: number) => {
    const v = (h01(lx, ly, seed + k) * 256) | 0;
    rect(s, lx - 1, ly - 1, lw + 2, lh + 2, M.WOOD, z + 1, () => [0, 0], () => -0.25);
    rect(s, lx, ly, lw, lh, M.WINDOW, z + 2, () => [0, 0], (_, py) => 0.55 - (py - ly) * 0.14, v & 0xff);
    lamps.push({ x: lx + lw / 2, y: ly + lh / 2, w: lw, h: lh, v, on: 'vale' });
  };
  const floors = h > 12 ? 2 : 1;
  for (let f = 0; f < floors; f++)
    for (let u = 2 + (r(8) * 2 | 0); u < w - 3; u += 5) if (h01(x + u, f, seed) < 0.72) lamp(x + u, top + 3 + f * 7, 2, 3, u);
  if (gable && w > 11) lamp(x + (w >> 1) - 1, top - (rh * 0.36 | 0), 2, 3, 77);
  rect(s, x + (w >> 1) - 1, y - 4, 3, 5, M.WOOD, z + 1, () => [0, 0], () => -0.3);
}

/** A round tower with a tall roof: the chapel's spire, the wall's corners. */
function tower(t: Town, x: number, y: number, w: number, h: number, roof: number, z: number, seed: number): void {
  const { s } = t, half = w / 2;
  rect(s, x - half, y - h, w, h + 3, M.STONE, z, (px) => [((px + 0.5 - x) / half) * 0.9, 0], (px, py) =>
    ((py % 4 === 0 || (px + ((py >> 2) & 1) * 3) % 6 === 0) ? -0.2 : 0) + (h01(px, py, seed) - 0.5) * 0.2, 64);
  rect(s, x - half - 1, y - h - 1, w + 2, 2, M.STONE, z + 1, up, () => 0.08, 0);
  for (let i = 0; i <= roof; i++) {
    const hw = (half + 1.5) * (1 - i / roof) ** 0.9;
    for (let px = Math.round(x - hw); px <= Math.round(x + hw) - 1 || px === Math.round(x - hw); px++) put(s, px, y - h - 1 - i, M.ROOF, z + 1, clamp((px + 0.5 - x) / (hw + 0.6), -0.95, 0.95), -0.35, (i % 3 === 0 ? -0.24 : 0.04) + (h01(px, i, seed) - 0.5) * 0.16, 64);
  }
  line(s, x, y - h - roof - 4, x, y - h - roof, M.BRONZE, z + 1, 0, 0, 0.35);
  for (let ly = y - h + 4, k = 0; ly < y - 5; ly += 9, k++) {
    rect(s, x - 1, ly, 2, 4, M.WINDOW, z + 2, () => [0, 0], () => 0.45, (h01(x, ly, seed) * 200) | 0);
    t.lamps.push({ x, y: ly + 2, w: 2, h: 4, v: (h01(x, ly, seed) * 200) | 0, on: 'vale' });
  }
}

const valeTop = (x: number): number => 308 - 17 * Math.exp(-(((x - SQUARE.x) / 105) ** 2)) + (noise1(x * 0.02, 90) - 0.5) * 16 + 7 * smoothstep(120, 330, Math.abs(x));

function paintVale(lamps: Lamp[], chimneys: { x: number; y: number }[], water: LandArt['water']): Sheet {
  const s = makeSheet('vale', X0, 222, X1 - X0, 178, 0.45, { flat: 0.06, rim: 0.55 });
  const t: Town = { s, lamps, chimneys };
  for (let x = X0; x < X1; x++) {
    const top = Math.round(valeTop(x));
    for (let y = top; y < 400; y++) {
      const g = vnoise(x * 0.05, y * 0.12, 91);
      put(s, x, y, g > 0.62 ? M.DIRT : M.GRASS, 8, (vnoise(x * 0.08, y * 0.08, 92) - 0.5) * 1.1, -0.62, (h01(x, y, 93) - 0.5) * 0.28 - (y - top) * 0.004, ((vnoise(x * 0.06, y * 0.12, 94) * 4) | 0) << 6);
    }
  }
  // The river: out of the ridges, round the town, away to the west.
  for (let y = 314; y < 400; y++) {
    const d = y - 314, cx = -152 - d * 0.9 + 26 * Math.sin(d * 0.06), half = 3 + d * 0.3;
    for (let x = Math.round(cx - half - 2); x <= cx + half + 2; x++) {
      const bank = Math.abs(x - cx) > half;
      put(s, x, y, bank ? M.DIRT : M.WATER, 9, 0, bank ? -0.3 : -0.6, bank ? -0.28 : (vnoise(x * 0.12, y * 0.9, 95) - 0.5) * 0.7, 0);
    }
    if (y % 2 === 0) water.push({ x: Math.round(cx - half), y, w: Math.round(half * 2) });
  }
  // The road winds down from the square.
  for (let y = 324; y < 400; y++) {
    const cx = SQUARE.x + 14 + 38 * Math.sin((y - 324) * 0.045), half = 2.5 + (y - 324) * 0.07;
    for (let x = Math.round(cx - half); x < cx + half; x++) put(s, x, y, M.DIRT, 9, 0, -0.75, 0.16 + (h01(x, y, 96) - 0.5) * 0.34, 64);
  }
  // Houses climb in rows, back to front, round the square where the blade goes in.
  const rows: [number, number, number, number][] = [[299, -112, 92, 9], [307, -128, 112, 10], [316, -122, 116, 11], [327, -114, 122, 13], [340, -92, 118, 14]];
  tower(t, -62, 302, 9, 34, 25, 20, 200);
  tower(t, 54, 304, 8, 24, 15, 20, 201);
  rows.forEach(([y, a, b, w0], row) => {
    for (let x = a, i = 0; x < b; i++) {
      const w = Math.round(w0 + h01(i, row, 97) * 6), h = Math.round(7 + row * 1.3 + h01(i, row, 98) * 7);
      const gap = Math.abs(x + w / 2 - SQUARE.x) < (row > 1 ? 21 : 17) || h01(i, row, 99) < 0.1;
      const hy = y + Math.round((h01(i, row, 100) - 0.5) * 4 + ((x - SQUARE.x) / 105) ** 2 * 7);
      if (!gap) house(t, Math.round(x), hy, w, h, 24 + row * 14 + (i & 3), 210 + row);
      x += w + (h01(i, row, 101) < 0.3 ? 4 : -1);
    }
  });
  // The gates at each end, and a wall between the trees.
  tower(t, -136, 330, 11, 25, 14, 92, 202);
  tower(t, 134, 332, 11, 25, 14, 92, 203);
  // Rubble heaped where the sword was driven in.
  for (let i = 0; i < 34; i++) {
    const a = h01(i, 1, 102) * Math.PI, d = 11 + h01(i, 2, 102) * 17;
    blob(s, SQUARE.x + Math.cos(a) * d, SQUARE.y + 1 + Math.sin(a) * 4, 2 + h01(i, 3, 102) * 4, 1.6 + h01(i, 4, 102) * 3.2, M.STONE, 60 + i * 0.3, (i & 3) << 6, 0.5, 103 + i, (px, py) => (h01(px, py, 104) - 0.5) * 0.25);
  }
  // Woods either side, firs and broadleaves together, thinning towards the houses.
  for (let i = 0; i < 620; i++) {
    const x = X0 + h01(i, 1, 105) * (X1 - X0), y = valeTop(x) + 1 + h01(i, 2, 105) ** 1.3 * 62;
    const near = Math.abs(x - 2) < 142 + h01(i, 3, 105) * 22;
    const river = -152 - (y - 314) * 0.9 + 26 * Math.sin((y - 314) * 0.06);
    if ((near && y < 356) || (y > 312 && Math.abs(x - river) < 9 + (y - 314) * 0.32)) continue;
    const z = 20 + (y - 290) * 1.35, big = 0.75 + (y - 290) * 0.011;
    if (h01(i, 4, 105) < 0.56) pine(s, Math.round(x), Math.round(y), (12 + h01(i, 5, 105) * 15) * big, z, 106 + (i % 7));
    else broadleaf(s, Math.round(x), Math.round(y), (4.4 + h01(i, 5, 105) * 4) * big, z, 120 + i);
  }
  finish(s, (x, y) => clamp(0.34 - (y - 290) * 0.0046 + 0.16 * smoothstep(140, 420, Math.abs(x)), 0.04, 0.5), () => 0, 107);
  return s;
}

// ── The wanderer's cliff ────────────────────────────────────────────────────────────────────────────────────────

const cliffTopAt = (x: number): number => Math.round((noise1(x * 0.035, 130) - 0.5) * 7 + (noise1(x * 0.14, 131) - 0.5) * 2.4 + 2.5 * smoothstep(-30, 0, x));

/** The rock's facets: the nearest of a jittered grid of seeds, longer than wide, each leaning its own way. */
function facet(x: number, y: number, cw: number, ch: number, seed: number): { n: N2; d: number; id: number } {
  const wx = x + (vnoise(x * 0.09, y * 0.09, seed) - 0.5) * 7, wy = y + (vnoise(x * 0.09, y * 0.09, seed + 1) - 0.5) * 7;
  const gx = Math.floor(wx / cw), gy = Math.floor(wy / ch);
  let a = 1e9, b = 1e9, id = 0, n: N2 = [0, 0];
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = gx + i, cy = gy + j;
    const dx = (wx - (cx + h01(cx, cy, seed + 2)) * cw) / cw, dy = (wy - (cy + h01(cx, cy, seed + 3)) * ch) / ch;
    const d = Math.abs(dx) * 0.8 + Math.abs(dy) * 0.8 + Math.hypot(dx, dy) * 0.4;
    if (d < a) { b = a; a = d; id = (h01(cx, cy, seed + 4) * 256) | 0; n = [(h01(cx, cy, seed + 5) - 0.5) * 1.7, (h01(cx, cy, seed + 6) - 0.62) * 1.5]; }
    else if (d < b) b = d;
  }
  return { n, d: b - a, id };
}

function paintCliff(cliffTop: Int16Array): Sheet {
  const { x0, x1, y0, y1 } = CLIFF;
  const s = makeSheet('cliff', x0, y0, x1 - x0, y1 - y0, 0.85, { hazeTo: 'dark', rim: 0.6 });
  // The brow juts out and the face falls away under it.
  const reach = (y: number) => (y < 9 ? 12 + y * 0.9 : 20 - (y - 9) * 0.62 - 9 * smoothstep(20, 60, y)) + (noise1(y * 0.16, 132) - 0.5) * 11 + (h01(y >> 1, 3, 133) - 0.5) * 3;
  for (let x = x0; x < x1; x++) {
    const top = cliffTopAt(Math.min(0, x));
    cliffTop[x - x0] = top;
    for (let y = top; y < y1; y++) {
      if (x > reach(y - top)) continue;
      const v = y - top, big = facet(x, y, 19, 24, 134), fine = facet(x, y, 7, 8, 144);
      let tex = (h01(x, y, 154) - 0.5) * 0.12 - (big.d < 0.05 ? 0.42 : big.d < 0.1 ? -0.12 : 0) - (fine.d < 0.06 ? 0.16 : 0) - clamp(v / 260) * 0.25;
      // Beds in the rock.
      if (Math.abs(((v + 5 * vnoise(x * 0.03, 1, 155)) % 27) - 13) < 0.8) tex -= 0.2;
      const nx = clamp(big.n[0] * 0.72 + fine.n[0] * 0.34, -0.95, 0.95), ny = clamp(big.n[1] * 0.72 + fine.n[1] * 0.34, -0.95, 0.95);
      const soil = v < 7 + 4 * vnoise(x * 0.12, 4, 156);
      const moss = !soil && vnoise(x * 0.06, y * 0.09, 157) > 0.66 && ny < 0.1;
      put(s, x, y, soil ? M.DIRT : moss ? M.MOSS : M.CLIFF, 20, soil ? 0 : nx, soil ? -0.1 : ny, soil ? (h01(x, y, 158) - 0.6) * 0.5 : tex, (big.id & 3) << 6);
    }
    // Turf, with blades standing up and hanging over.
    if (x < 14) {
      const deep = 2 + ((h01(x, 1, 159) * 4) | 0);
      for (let v = 0; v < deep; v++) put(s, x, top + v, M.GRASS, 24, (h01(x, v, 160) - 0.5) * 0.7, -0.75, 0.05 - v * 0.09 + (h01(x, v, 161) - 0.5) * 0.24, ((vnoise(x * 0.09, 2, 162) * 4) | 0) << 6);
      const tuft = smoothstep(0.55, 0.8, vnoise(x * 0.13, 3, 163));
      const tall = 1.4 + h01(x, 2, 159) * (0.8 + 7 * tuft);
      const lean = (h01(x, 3, 159) - 0.35) * 0.7;
      for (let v = 1; v < tall; v++) put(s, x + v * lean, top - v, M.GRASS, 25, lean, -0.3, 0.02 + v * 0.03, ((h01(x, 5, 159) * 4) | 0) << 6);
    }
  }
  // Roots feeling their way down out of the turf.
  for (let i = 0; i < 46; i++) {
    let x = x0 + 20 + h01(i, 1, 164) * (x1 - x0 - 30), y = cliffTopAt(x) + 4;
    const l = 8 + h01(i, 2, 164) * 34;
    for (let k = 0; k < l; k++) { x += (vnoise(k * 0.3, i, 165) - 0.5) * 1.7; y += 0.9; if (matAt(s, x, y)) { put(s, x, y, M.WOOD, 26, -0.4, -0.2, -0.05); if (k < l * 0.4) put(s, x + 1, y, M.WOOD, 26, 0.5, 0, -0.35); } }
  }
  // Boulders bedded in the turf.
  const stone = (x: number, r: number, seed: number) => blob(s, x, cliffTopAt(x) - r * 0.35, r * 1.35, r, M.CLIFF, 30, 64, 0.35, seed, (px, py) => { const f = facet(px, py, 6, 5, seed); return (f.d < 0.09 ? -0.3 : 0) + (h01(px, py, seed) - 0.5) * 0.2 + f.n[0] * 0.14; });
  stone(-121, 5, 170); stone(-114, 3, 171); stone(3, 4, 172); stone(-352, 9, 173); stone(-338, 5, 174); stone(-560, 8, 175);
  // The Order's dead: swords set in the turf, and one that has kept its ribbon.
  const sword = (x: number, h: number, lean: number) => {
    const y = cliffTopAt(x) + 1;
    for (let v = 0; v < h; v++) { put(s, x + v * lean, y - v, M.STEEL, 31, -0.6, -0.1, 0.1 - (v % 7 === 0 ? 0.3 : 0)); put(s, x + 1 + v * lean, y - v, M.STEEL, 31, 0.6, 0, -0.18); }
    const gx = x + h * lean, gy = y - h;
    for (let u = -4; u <= 5; u++) put(s, gx + u, gy - u * lean * 0.4, M.BRONZE, 32, u * 0.1, -0.5, u === -4 || u === 5 ? 0.3 : 0);
    for (let v = 1; v < 5; v++) put(s, gx + v * lean + 0.5, gy - v, M.LEATHER, 32, 0, 0, 0);
    put(s, gx + 5 * lean, gy - 5, M.BRONZE, 32, -0.3, -0.6, 0.3); put(s, gx + 5 * lean + 1, gy - 5, M.BRONZE, 32, 0.4, -0.3, 0);
  };
  sword(-22, 19, 0.12); sword(-11, 15, -0.09); sword(1, 17, 0.2);
  // A windswept thorn at the far side.
  broadleaf(s, -366, cliffTopAt(-366) + 2, 21, 27, 180);
  broadleaf(s, -540, cliffTopAt(-540) + 2, 25, 27, 181);
  pine(s, -402, cliffTopAt(-402) + 1, 52, 26, 182); pine(s, -424, cliffTopAt(-424) + 1, 38, 25, 183);
  pine(s, -600, cliffTopAt(-600) + 1, 64, 26, 184); pine(s, -628, cliffTopAt(-628) + 1, 46, 25, 185); pine(s, -690, cliffTopAt(-690) + 1, 58, 25, 186);
  finish(s, (_, y) => clamp(0.05 + 0.62 * smoothstep(26, 210, y), 0, 0.68), () => 0, 187);
  // On the face snow holds only on the best ledges; the turf above takes it all.
  for (let y = 0, i = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, i++) if (y + y0 > cliffTop[x]! + 9) s.sk[i] = Math.min(255, s.sk[i]! + 88);
  return s;
}

/** Dark firs that close the picture on the right, and bracken along the foot. Counted from the right edge. */
function paintEdge(): Sheet {
  const s = makeSheet('edge', -150, 60, 190, 340, 1, { hazeTo: 'dark', rim: 0.7 });
  fir(s, 16, 396, 236, 10, 192);
  fir(s, -10, 398, 284, 20, 190);
  fir(s, -50, 402, 176, 30, 191);
  for (let x = -150; x < 40; x++) {
    const t = 366 - 26 * smoothstep(-130, -10, x) - noise1(x * 0.12, 193) * 9;
    for (let y = Math.round(t); y < 400; y++) put(s, x, y, M.PINE, 60, (h01(x, y, 194) - 0.5), -0.4, -0.3 + (h01(x, y, 195) - 0.5) * 0.4, 0);
    const b = h01(x, 1, 196) ** 2 * 16;
    for (let v = 0; v < b; v++) put(s, x + v * (h01(x, 2, 196) - 0.5), t - v, M.GRASS, 61, 0.2, -0.2, -0.15, 0);
  }
  finish(s, (_, y) => clamp(0.3 + 0.3 * smoothstep(250, 380, y)), () => 0.05, 197);
  return s;
}

// ── Mist ────────────────────────────────────────────────────────────────────────────────────────────────────────

function mist(y0: number, h: number, depth: number, speed: number, alpha: number, after: string, seed: number, low: number): Mist {
  const dens = new Uint8Array(WID * h);
  for (let y = 0; y < h; y++) {
    const v = y / h, env = smoothstep(0, 0.45, v) * (1 - smoothstep(0.72, 1, v) * (1 - low));
    for (let x = 0; x < WID; x++) {
      const n = fbmP(x / 128, y * 0.034, WID / 128, seed, 4);
      dens[y * WID + x] = Math.round(clamp((n - 0.3) * 2 * env) * 255);
    }
  }
  return { y0, h, dens, depth, speed, alpha, after };
}

/** The ember's light on a painted layer: falling off with distance, on what faces it. */
function emberLight(s: Sheet, ox: number, oy: number, reach: number, k: number, front: number): void {
  for (let y = 0, i = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, i++) {
    if (!s.mat[i] || s.mat[i] === M.WINDOW) continue;
    const dx = EMBER.x - (s.x0 + x + ox), dy = EMBER.y - (s.y0 + y + oy), D = Math.hypot(dx, dy, front);
    const nx = (s.nrm[i]! >> 7) / 63.5 - 1, ny = (s.nrm[i]! & 127) / 63.5 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const f = clamp((nx * dx + ny * dy + nz * front * 0.35) / D + 0.12);
    s.emb[i] = Math.round(clamp((f * k) / (1 + (D / reach) ** 2) + s.tex[i]! * 0.0012) * 255);
  }
}

/** Paints every layer but the Guardian himself, whose map is baked (guardian.ts); the scene slots him in after the woods. */
export function paintLand(): LandArt {
  const windows: Lamp[] = [], chimneys: LandArt['chimneys'] = [], water: LandArt['water'] = [];
  const cliffTop = new Int16Array(CLIFF.x1 - CLIFF.x0);
  const perch = paintPerch(windows), vale = paintVale(windows, chimneys, water), cliff = paintCliff(cliffTop);
  emberLight(perch, 0, 0, 70, 1.1, 40);
  emberLight(vale, 0, 0, 110, 1.25, 70);
  // The cliff as it lies on a wide screen, across the valley from the light.
  emberLight(cliff, -95, 316, 130, 1.1, 60);
  return {
    sheets: [paintRange(), paintWoods(), perch, vale, cliff, paintEdge()],
    mists: [
      mist(196, 92, 0.09, 2.2, 0.75, 'range', 301, 1), mist(236, 92, 0.2, 3.6, 0.85, 'woods', 302, 1),
      mist(262, 70, 0.36, 5, 0.72, 'perch', 303, 0.6), mist(318, 60, 0.6, 7.5, 0.4, 'vale', 304, 1),
    ],
    windows, chimneys, water, cliffTop,
  };
}
