/**
 * The title land (T-110): light and season. `lightAt()` turns the world's state into a light rig (ambient, key light
 * from the sun or the moon, haze, window glow); `buildPalette()` turns a rig into small colour ramps for one sheet;
 * `recolor()` writes the sheet's pixels with them, a band of rows at a time. Pure: no DOM, so it is tested in Node.
 */
import type { Env, SeasonId } from './types.ts';
import { BAYER4, clamp, lerp, smoothstep } from './land-util.ts';
import { EL, ER, ET, ETZ, M, MAT_COUNT, decNx, decNy, type Sheet } from './land-sheet.ts';

export type RGB = [number, number, number];

export interface Light {
  amb: RGB;
  key: RGB;
  /** Unit vector toward the key light: x right, y down, z toward the viewer (negative: behind the land). */
  kx: number;
  ky: number;
  kz: number;
  /** Horizon haze, and the deep shadow foreground silhouettes sink into. */
  haze: RGB;
  dark: RGB;
  /** Rim light colour and strength. */
  rim: RGB;
  rimK: number;
  /** Lit windows 0..1, the gate's fire 0..1. */
  glow: number;
  gate: number;
  /** Snow lying, 0..1. */
  snow: number;
  /** Leaves on deciduous trees, blossom, flowers in the grass (0..1). */
  leaves: number;
  blossom: number;
  flowers: number;
  weights: Readonly<Record<SeasonId, number>>;
}

const mix3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add3 = (a: RGB, b: RGB, k = 1): RGB => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mul3 = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

/** Season-weighted value. */
function sw(w: Readonly<Record<SeasonId, number>>, a: number, wi: number, sp: number, su: number): number {
  return w.autumn * a + w.winter * wi + w.spring * sp + w.summer * su;
}
function sw3(w: Readonly<Record<SeasonId, number>>, a: RGB, wi: RGB, sp: RGB, su: RGB): RGB {
  return [sw(w, a[0], wi[0], sp[0], su[0]), sw(w, a[1], wi[1], sp[1], su[1]), sw(w, a[2], wi[2], sp[2], su[2])];
}

/**
 * How much of the key light is the sun's (0..1, the rest the moon's): all of it while the sun is clearly the
 * stronger, none while the moon is, and a smooth handover while neither is more than about ten times the other.
 */
export function sunWeight(sunK: number, moonK: number): number {
  const sum = sunK + moonK;
  return sum <= 1e-6 ? 1 : smoothstep(0.08, 0.92, sunK / sum);
}

/**
 * The unit direction toward a light at native x with altitude alt: low lights come from behind the land (rimming
 * the silhouettes), high ones light the faces. Even a high sun lights one side of things more than the other, so
 * forms read; the side turns over smoothly as the light passes TURN_X (within ±10 native px).
 */
export function keyDir(x: number, altitude: number): [number, number, number] {
  const alt = clamp(altitude, 0, 1);
  const side = clamp((x - TURN_X) / 160, -1, 1);
  const turn = smoothstep(-KEY_TURN, KEY_TURN, side) * 2 - 1;
  const kx = turn * Math.max(0.45, Math.abs(side)) * (1 - alt * 0.35);
  const ky = -(0.25 + alt * 0.75);
  const kz = lerp(-0.5, 0.5, alt);
  const n = Math.hypot(kx, ky, kz) || 1;
  return [kx / n, ky / n, kz / n];
}
/** The native x at which the key light's side turns over: a little left of the Guardian's axis. */
const TURN_X = -22;
/** Half the window (in side units, 160 px each) over which the key light's side turns over. */
const KEY_TURN = 0.065;

/** The light rig for a moment of the world. */
export function lightAt(env: Env): Light {
  const L = clamp(env.light), Wm = clamp(env.warmth), w = env.weights;
  const fullness = 1 - Math.abs(env.moon.phase - 0.5) * 2;
  const moonUp = smoothstep(-0.08, 0.2, env.moon.alt) * (0.45 + 0.55 * fullness) * (1 - L);
  const sunUp = smoothstep(-0.12, 0.12, env.sun.alt);
  const overcast = 0.35 * clamp(env.cloud);

  // Ambient: deep blue-violet nights, cool overcast days, plum twilights.
  let amb: RGB = mix3([0.085, 0.095, 0.19], [0.33, 0.36, 0.46], L);
  amb = mix3(amb, [0.22, 0.12, 0.22], Wm * 0.8);
  amb = add3(amb, sw3(w, [0.02, 0, -0.02], [-0.02, 0.01, 0.05], [0, 0.02, 0], [0.03, 0.02, -0.02]));
  amb = add3(amb, [-0.01, 0.06, 0.035], clamp(env.aurora) * (1 - L));
  // Snow throws light back up.
  amb = mul3(amb, 1 + 0.1 * clamp(env.snow));

  // Key light: the sun (white-gold, red-gold when low) or the moon (cold blue).
  const sunCol = mix3([1.0, 0.9, 0.76], [1.25, 0.58, 0.26], Wm);
  const sunK = sunUp * (0.92 + 0.3 * Wm) * (1 - overcast);
  const moonCol: RGB = [0.4, 0.52, 0.86];
  const moonK = moonUp * 0.55;
  // The stronger light leads; where the two are near equal (dusk, dawn) the key hands over between them, its
  // colour, direction and rim crossfading while its strength dips a little, so nothing flips from one frame to the next.
  const ws = sunWeight(sunK, moonK);
  const key = add3(mul3(sunCol, sunK * ws), moonCol, moonK * (1 - ws));
  // The source is in the sky, behind the land: low lights rim the silhouettes, high ones light the faces.
  const sd = keyDir(env.sun.x, env.sun.alt), md = keyDir(env.moon.x, env.moon.alt);
  let kx = lerp(md[0], sd[0], ws), ky = lerp(md[1], sd[1], ws), kz = lerp(md[2], sd[2], ws);
  const n = Math.hypot(kx, ky, kz) || 1;
  kx /= n; ky /= n; kz /= n;
  const alt = lerp(clamp(env.moon.alt, 0, 1), clamp(env.sun.alt, 0, 1), ws);

  let haze: RGB = mix3([0.12, 0.13, 0.27], [0.6, 0.64, 0.73], L);
  haze = mix3(haze, [0.78, 0.4, 0.34], Wm * 0.85);
  haze = add3(haze, sw3(w, [0.03, 0, -0.03], [-0.02, 0.01, 0.06], [0, 0.02, 0.01], [0.02, 0.02, -0.02]), 0.6 + L * 0.4);
  haze = add3(haze, [-0.02, 0.1, 0.06], clamp(env.aurora) * (1 - L));
  const dark: RGB = mix3(mul3(amb, 0.18), [0.035, 0.03, 0.07], 0.5);

  const rimK = clamp(lerp(moonK, sunK, ws) * (1.25 - alt * 0.8));
  const rim: RGB = mix3([0.62, 0.74, 1.0], mix3([1.0, 0.95, 0.85], [1.0, 0.66, 0.36], Wm), ws);

  const glow = clamp(1 - smoothstep(0.2, 0.7, L) + Wm * 0.2);
  return {
    amb, key, kx, ky, kz, haze, dark, rim, rimK, glow, gate: clamp(0.35 + glow * 0.65),
    snow: clamp(env.snow), weights: w,
    leaves: sw(w, 0.82, 0, 0.8, 1),
    blossom: w.spring * 0.6,
    flowers: sw(w, 0, 0, 0.32, 0.26) * (1 - clamp(env.snow)),
  };
}

/** Albedos per material: four variants, each per season (autumn, winter, spring, summer). */
type Alb = readonly [RGB, RGB, RGB, RGB];
const same = (c: RGB): Alb => [c, c, c, c];
const vary = (c: RGB, k: number, warm = 0): readonly [Alb, Alb, Alb, Alb] => {
  const v = (d: number, t: number): Alb => same([c[0] * (1 + d) + t, c[1] * (1 + d), c[2] * (1 + d) - t]);
  return [v(0, 0), v(k, warm), v(-k, -warm), v(k * 0.5, -warm)];
};
const seasonal = (a: RGB, wi: RGB, sp: RGB, su: RGB): Alb => [a, wi, sp, su];

const ALB: readonly (readonly [Alb, Alb, Alb, Alb])[] = (() => {
  const t: (readonly [Alb, Alb, Alb, Alb])[] = [];
  const set = (m: number, v: readonly [Alb, Alb, Alb, Alb]) => { t[m] = v; };
  for (let m = 0; m < MAT_COUNT; m++) set(m, vary([0.5, 0.5, 0.5], 0));
  set(M.ROCK, vary([0.5, 0.5, 0.6], 0.06, 0.01));
  set(M.FAR, vary([0.46, 0.47, 0.6], 0.05));
  set(M.CLIFF, vary([0.42, 0.38, 0.42], 0.08, 0.015));
  set(M.STONE, vary([0.55, 0.53, 0.58], 0.07, 0.01));
  set(M.ROOF, vary([0.24, 0.26, 0.38], 0.1));
  set(M.WINDOW, vary([0.08, 0.08, 0.12], 0));
  set(M.GATE, vary([0.1, 0.07, 0.06], 0));
  set(M.WOOD, vary([0.34, 0.24, 0.18], 0.1));
  set(M.BRANCH, vary([0.3, 0.24, 0.24], 0.08));
  set(M.DIRT, vary([0.36, 0.27, 0.21], 0.08));
  set(M.STEEL, vary([0.5, 0.53, 0.62], 0.04));
  set(M.CAPE, vary([0.52, 0.1, 0.13], 0.08));
  set(M.EMBER, vary([1, 0.6, 0.3], 0));
  set(M.PLASTER, vary([0.62, 0.52, 0.42], 0.1, 0.02));
  set(M.IRON, vary([0.36, 0.37, 0.48], 0.07, 0.012));
  set(M.HORN, vary([0.78, 0.7, 0.58], 0.06, 0.01));
  set(M.BRONZE, vary([0.66, 0.47, 0.27], 0.08, 0.015));
  set(M.BANNER, vary([0.72, 0.09, 0.12], 0.05));
  set(M.GOLD, vary([0.9, 0.68, 0.28], 0.05));
  set(M.SNOW, vary([0.9, 0.93, 1.0], 0.02));
  set(M.ICE, vary([0.6, 0.78, 0.9], 0.05));
  set(M.WATER, vary([0.3, 0.42, 0.55], 0.05));
  set(M.PLUME, vary([0.9, 0.88, 0.84], 0.03));
  set(M.LEATHER, vary([0.36, 0.22, 0.16], 0.06));
  set(M.MOSS, [
    seasonal([0.42, 0.38, 0.2], [0.34, 0.33, 0.28], [0.34, 0.5, 0.22], [0.24, 0.4, 0.18]),
    seasonal([0.48, 0.34, 0.18], [0.32, 0.3, 0.28], [0.38, 0.54, 0.24], [0.27, 0.43, 0.2]),
    seasonal([0.38, 0.36, 0.22], [0.3, 0.3, 0.28], [0.3, 0.46, 0.2], [0.22, 0.37, 0.16]),
    seasonal([0.45, 0.4, 0.2], [0.33, 0.32, 0.27], [0.36, 0.52, 0.22], [0.25, 0.41, 0.18]),
  ]);
  set(M.GRASS, [
    seasonal([0.62, 0.44, 0.2], [0.42, 0.38, 0.3], [0.44, 0.66, 0.26], [0.26, 0.5, 0.2]),
    seasonal([0.68, 0.36, 0.16], [0.4, 0.35, 0.3], [0.52, 0.7, 0.28], [0.3, 0.54, 0.2]),
    seasonal([0.56, 0.48, 0.24], [0.44, 0.4, 0.32], [0.38, 0.6, 0.24], [0.22, 0.46, 0.18]),
    seasonal([0.6, 0.4, 0.18], [0.41, 0.37, 0.3], [0.48, 0.68, 0.3], [0.28, 0.52, 0.22]),
  ]);
  set(M.PINE, [
    seasonal([0.17, 0.3, 0.24], [0.14, 0.25, 0.26], [0.2, 0.36, 0.22], [0.16, 0.34, 0.2]),
    seasonal([0.2, 0.32, 0.22], [0.15, 0.26, 0.25], [0.24, 0.4, 0.22], [0.18, 0.37, 0.2]),
    seasonal([0.15, 0.27, 0.25], [0.12, 0.22, 0.25], [0.18, 0.33, 0.23], [0.14, 0.31, 0.21]),
    seasonal([0.19, 0.29, 0.21], [0.14, 0.24, 0.24], [0.22, 0.38, 0.2], [0.17, 0.35, 0.19]),
  ]);
  set(M.LEAF, [
    seasonal([0.86, 0.24, 0.1], [0.4, 0.3, 0.2], [0.5, 0.76, 0.3], [0.2, 0.46, 0.17]),
    seasonal([0.95, 0.5, 0.12], [0.4, 0.3, 0.2], [0.6, 0.8, 0.32], [0.24, 0.52, 0.19]),
    seasonal([0.95, 0.72, 0.2], [0.4, 0.3, 0.2], [0.44, 0.7, 0.28], [0.17, 0.42, 0.16]),
    seasonal([0.62, 0.2, 0.12], [0.4, 0.3, 0.2], [0.56, 0.74, 0.26], [0.22, 0.48, 0.2]),
  ]);
  set(M.BLOSSOM, [same([1.0, 0.76, 0.84]), same([1.0, 0.92, 0.94]), same([0.98, 0.66, 0.78]), same([1.0, 0.84, 0.9])]);
  set(M.FLOWER, [same([1.0, 0.92, 0.5]), same([0.95, 0.95, 1.0]), same([0.85, 0.3, 0.5]), same([0.62, 0.5, 0.95])]);
  return t;
})();

/** Albedo of material m, variant v (0..3), for the season weights. */
export function albedo(m: number, v: number, w: Readonly<Record<SeasonId, number>>): RGB {
  const a = ALB[m][v];
  return sw3(w, a[0], a[1], a[2], a[3]);
}

/** Lit levels per ramp, and haze bands. */
export const LEVELS = 9;
export const BANDS = 7;
const DMIN = -0.45, DMAX = 1.05;
const RIMS = 3;

export interface Palette {
  /** [((m * 4 + v) * BANDS + band) * LEVELS + level] → packed ABGR. */
  ramp: Uint32Array;
  /** [((m * 4 + v) * BANDS + band) * RIMS + strength - 1]. */
  rim: Uint32Array;
  /** Diffuse light by encoded normal. */
  dl: Float32Array;
  /** Rim strength by edge flags (0..RIMS). */
  rimBy: Uint8Array;
  snowT: number;
  leafT: number;
  blossomT: number;
  flowerT: number;
  /** Texture strength (far layers flatter). */
  texK: number;
}

const pack = (c: RGB, a = 1): number => {
  const r = Math.round(clamp(c[0]) * 255), g = Math.round(clamp(c[1]) * 255), b = Math.round(clamp(c[2]) * 255);
  return ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;
};


/** The colour ramps of one sheet under one light. */
/** The materials a sheet can show (its own, what lies under leaves, and snow, blossom and flowers). */
const usedBy = new WeakMap<Sheet, Uint8Array>();
function used(s: Sheet): Uint8Array {
  let u = usedBy.get(s);
  if (u) return u;
  u = new Uint8Array(MAT_COUNT);
  for (let i = 0; i < s.mat.length; i++) { u[s.mat[i]] = 1; u[s.under[i]] = 1; }
  u[M.SNOW] = 1;
  if (u[M.LEAF]) u[M.BLOSSOM] = 1;
  if (u[M.GRASS]) u[M.FLOWER] = 1;
  usedBy.set(s, u);
  return u;
}

const HOT_WIN: readonly RGB[] = [
  [0.62, 0.2, 0.1], [0.85, 0.36, 0.14], [0.85, 0.36, 0.14], [1.0, 0.62, 0.24], [1.0, 0.62, 0.24], [1.0, 0.74, 0.36], [1.0, 0.86, 0.5], [1.0, 0.86, 0.5], [1.0, 0.95, 0.72],
];
const HOT_GATE: readonly RGB[] = [[0.8, 0.32, 0.12], [0.8, 0.32, 0.12], [0.8, 0.32, 0.12], [1.0, 0.64, 0.26], [1.0, 0.64, 0.26], [1.0, 0.64, 0.26], [1.0, 0.9, 0.6], [1.0, 0.9, 0.6], [1.0, 0.9, 0.6]];
/** The ember, from dead coal to its white heart: its own light, the same at every hour. */
const HOT_EMBER: readonly RGB[] = [
  [0.16, 0.05, 0.06], [0.32, 0.07, 0.06], [0.55, 0.12, 0.06], [0.8, 0.22, 0.07], [0.96, 0.4, 0.1], [1.0, 0.58, 0.16], [1.0, 0.76, 0.32], [1.0, 0.9, 0.58], [1.0, 0.98, 0.86],
];
const t1 = (c: number): number => (c / (1 + c * 0.22)) * 1.18;
const pk = (r: number, g: number, b: number): number =>
  ((255 << 24) | (Math.round(clamp(b) * 255) << 16) | (Math.round(clamp(g) * 255) << 8) | Math.round(clamp(r) * 255)) >>> 0;

/** The colour ramps of one sheet under one light. */
export function buildPalette(s: Sheet, L: Light, out?: Palette): Palette {
  const p: Palette = out ?? {
    ramp: new Uint32Array(MAT_COUNT * 4 * BANDS * LEVELS), rim: new Uint32Array(MAT_COUNT * 4 * BANDS * RIMS),
    dl: new Float32Array(16384), rimBy: new Uint8Array(16), snowT: 0, leafT: 0, blossomT: 0, flowerT: 0, texK: 1,
  };
  const [hr, hg, hb] = s.hazeTo === 'air' ? L.haze : L.dark;
  const u = used(s);
  // Light per level, for plain surfaces and for snow (which also takes the sky's light).
  const lit = new Float32Array(LEVELS * 3 * 2);
  for (let k = 0; k < LEVELS; k++) {
    const d = DMIN + (k / (LEVELS - 1)) * (DMAX - DMIN);
    for (let j = 0; j < 2; j++) {
      const sky = j ? 1.9 : 1;
      for (let c = 0; c < 3; c++) lit[(j * LEVELS + k) * 3 + c] = d < 0 ? L.amb[c] * sky * (1 + d * 0.9) : L.amb[c] * sky + L.key[c] * d;
    }
  }
  const rimSt = L.rimK * s.rim;
  for (let m = 0; m < MAT_COUNT; m++) {
    if (!u[m]) continue;
    const j = m === M.SNOW ? 1 : 0;
    for (let v = 0; v < 4; v++) {
      const A = albedo(m, v, L.weights);
      const on = m === M.WINDOW ? clamp(L.glow * 4.2 - v * 0.9) : m === M.GATE ? L.gate : 0;
      const hot = m === M.WINDOW ? HOT_WIN : HOT_GATE;
      // Lit top, for the rim.
      const tr = A[0] * lit[(j * LEVELS + LEVELS - 1) * 3], tg = A[1] * lit[(j * LEVELS + LEVELS - 1) * 3 + 1], tb = A[2] * lit[(j * LEVELS + LEVELS - 1) * 3 + 2];
      for (let b = 0; b < BANDS; b++) {
        const hk = b / (BANDS - 1);
        const base = (m * 4 + v) * BANDS + b;
        for (let k = 0; k < LEVELS; k++) {
          const li = (j * LEVELS + k) * 3;
          let r = A[0] * lit[li], g = A[1] * lit[li + 1], bl = A[2] * lit[li + 2];
          if (on > 0) { const h = hot[k]; r += (h[0] - r) * on; g += (h[1] - g) * on; bl += (h[2] - bl) * on; }
          r = t1(r); g = t1(g); bl = t1(bl);
          if (m === M.EMBER) [r, g, bl] = HOT_EMBER[k]!;
          p.ramp[base * LEVELS + k] = pk(r + (hr - r) * hk, g + (hg - g) * hk, bl + (hb - bl) * hk);
        }
        for (let q = 1; q <= RIMS; q++) {
          const st = (q / RIMS) * rimSt, w = clamp(st * 0.95);
          let r = tr + (L.rim[0] * 0.75 + A[0] * 0.35 - tr) * w + L.rim[0] * st * 0.25;
          let g = tg + (L.rim[1] * 0.75 + A[1] * 0.35 - tg) * w + L.rim[1] * st * 0.25;
          let bl = tb + (L.rim[2] * 0.75 + A[2] * 0.35 - tb) * w + L.rim[2] * st * 0.25;
          r = t1(r); g = t1(g); bl = t1(bl);
          const hz = hk * 0.85;
          p.rim[base * RIMS + q - 1] = pk(r + (hr - r) * hz, g + (hg - g) * hz, bl + (hb - bl) * hz);
        }
      }
    }
  }
  for (let n = 0; n < 16384; n++) {
    const nx = decNx(n), ny = decNy(n);
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const dot = nx * L.kx + ny * L.ky + nz * L.kz;
    p.dl[n] = lerp(clamp((dot + 0.25) / 1.25, 0, 1), 0.4, s.flat);
  }
  // Rim by side: a light behind the land rims both sides a little; off to one side, that side strongly.
  const back = clamp(-L.kz * 2.2);
  const sL = clamp(Math.max(0, -L.kx) * 1.4 + back * 0.2), sR = clamp(Math.max(0, L.kx) * 1.4 + back * 0.2);
  const sT = clamp(-L.ky * 0.9);
  for (let e = 0; e < 16; e++) {
    let st = 0;
    if (e & EL) st = Math.max(st, sL);
    if (e & ER) st = Math.max(st, sR);
    if (e & ET) st = Math.max(st, sT * 0.8);
    p.rimBy[e] = L.rimK * s.rim < 0.06 || st < 0.3 ? 0 : Math.min(RIMS, Math.ceil(st * RIMS));
  }
  const snow = Math.max(L.snow, s.snowBase);
  p.snowT = snow <= 0.01 ? -1 : snow * 250;
  p.leafT = L.leaves * 256;
  p.blossomT = L.blossom * 256;
  p.flowerT = L.flowers * 256;
  p.texK = (1 - s.flat * 0.7) / 100;
  return p;
}

const NOSNOW = new Uint8Array(MAT_COUNT);
for (const m of [M.EMBER, M.WINDOW, M.GATE, M.WATER, M.CAPE, M.LEATHER, M.BANNER]) NOSNOW[m] = 1;
const NORIM = new Uint8Array(MAT_COUNT);
for (const m of [M.EMBER, M.WINDOW, M.GATE]) NORIM[m] = 1;
/** How much of a level the ordered dither spreads over: small, so most pixels are flat colour. */
const DITH = 0.23;

/** Write rows y0..y1 of a sheet's pixels (packed ABGR, 0 = clear) under a palette. */
export function recolor(s: Sheet, p: Palette, out: Uint32Array, y0 = 0, y1 = s.h): void {
  const { w, mat, nrm, tex, sk, vr, under, hz, edge, rnd } = s;
  const { ramp, rim, dl, rimBy, snowT, leafT, blossomT, flowerT, texK } = p;
  for (let y = y0; y < y1; y++) {
    const by = (y & 3) * 4, by2 = ((y + 2) & 3) * 4;
    for (let x = 0, i = y * w; x < w; x++, i++) {
      let m = mat[i];
      if (!m) { out[i] = 0; continue; }
      let v = vr[i] >> 6;
      const r = rnd[i];
      if (m === M.LEAF) {
        // Leaves fall in clumps: the blob's own key and the pixel's.
        if ((((vr[i] & 63) << 2) + r) >> 1 >= leafT) {
          m = under[i];
          if (!m) { out[i] = 0; continue; }
        } else if (r < blossomT && (vr[i] & 7) < 3) { m = M.BLOSSOM; v = r & 3; }
      }
      const e = edge[i];
      if (snowT > 0 && sk[i] < snowT && !NOSNOW[m]) { m = M.SNOW; v = 0; }
      else if (m === M.GRASS && (e & ETZ) && r < flowerT) { m = M.FLOWER; v = (vr[i] + (r >> 2)) & 3; }
      const b = BAYER4[by + (x & 3)];
      const band = Math.min(BANDS - 1, ((hz[i] * (BANDS - 1)) / 255 + 0.5 + (BAYER4[by2 + ((x + 1) & 3)] - 0.5) * 0.22) | 0);
      const base = (m * 4 + v) * BANDS + band;
      const rs = NORIM[m] ? 0 : rimBy[e & 15];
      if (rs) { out[i] = rim[base * RIMS + rs - 1]; continue; }
      // The ember lights itself: its level is its own heat.
      const d = m === M.EMBER ? tex[i] / 100 : dl[nrm[i]] + tex[i] * texK;
      let k = (((d - DMIN) / (DMAX - DMIN)) * (LEVELS - 1) + 0.5 + (b - 0.5) * DITH) | 0;
      if (k < 0) k = 0; else if (k >= LEVELS) k = LEVELS - 1;
      out[i] = ramp[base * LEVELS + k];
    }
  }
}

/** Mist: a density map (0..255) to colour with alpha, dithered into a few steps so it stays pixel art. */
export function recolorMist(dens: Uint8Array, w: number, h: number, c: RGB, alpha: number, out: Uint32Array, y0 = 0, y1 = h): void {
  const steps = 12;
  const tones: number[] = [];
  for (let k = 0; k <= steps; k++) tones.push(pack(mix3(c, add3(c, [0.08, 0.08, 0.1]), k / steps), clamp((k / steps) * alpha)));
  for (let y = y0; y < y1; y++)
    for (let x = 0, i = y * w; x < w; x++, i++) {
      const d = dens[i];
      if (!d) { out[i] = 0; continue; }
      const k = Math.min(steps, ((d / 255) * steps + BAYER4[(y & 3) * 4 + (x & 3)] - 0.5 + 0.5) | 0);
      out[i] = k ? tones[k] : 0;
    }
}
