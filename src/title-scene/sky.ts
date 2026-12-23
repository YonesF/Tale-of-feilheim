/**
 * The living title scene's sky (T-110): the dithered gradient of the hour and the season, the glow of the sun and the
 * moon, god-rays at the golden hours, a milky band and twinkling stars, shooting stars, the moon (cratered, phased,
 * haloed) and the sun, the northern lights, drifting pixel clouds lit from the sun's or the moon's side, and the rare
 * spring lightning.
 *
 * Everything static is painted once into small offscreen canvases (created lazily on the first draw, so Node can
 * import this file): the cloud sprites, the moon, the milky band, the aurora strip. That one-off painting runs in
 * slices of at most ONE_OFF_MS a frame (all at once for a still frame), and each piece fades in when it is whole.
 * Each frame only refills the 4 px wide dither strip when the sky's colours have moved, and blits; the sun, the moon and the clouds lie in planes of their own (planes.ts), which are slid
 * by fractions of a pixel and painted again only when their light has changed; the glows' gradients are kept and remade only when their colour or strength moves.
 */
import { LEFT, SEASONS, W, type Env, type Frame, type SeasonId } from './types.ts';
import { MARGIN, type PlaneName } from './planes.ts';
import { PERIOD, clamp01, hash, smoothstep } from './clock.ts';

/** The sky spans the whole world's width, in native pixels. */
const SW = W - LEFT;
const HZ = 262;
/** The tallest view the sky is painted for, native px. */
const STRIP_H = 1024;
/** The most one-off painting (the band, the moon, the cloud atlas) may take of a moving frame, ms. */
const ONE_OFF_MS = 3;
/** Gradient stops, as parts of the way from the view's top down to the hills. */
const STOPS = [0, 0.25, 0.52, 0.77, 1];
/** Ordered-dither quantum for the sky bands (colour units). */
const Q = 3;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number): number => (BAYER[(y & 3) * 4 + (x & 3)]! + 0.5) / 16 - 0.5;

function hexes(...cols: string[]): number[] {
  const out: number[] = [];
  for (const c of cols) out.push(parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16));
  return out;
}

/** One season's look at the four key moments of the day. */
interface Look { night: number[]; dawn: number[]; day: number[]; dusk: number[] }

/** The sky, five stops from the zenith down to the hills. */
const SKY: Record<SeasonId, Look> = {
  autumn: {
    night: hexes('#06061a', '#0c0b27', '#16133b', '#231b4a', '#33264f'),
    dusk: hexes('#1a0b24', '#3e1434', '#7c2238', '#c8472e', '#f88c3a'),
    dawn: hexes('#262850', '#5a4e78', '#b0788a', '#eea67e', '#fbd89c'),
    day: hexes('#3d5b8a', '#6385ab', '#93adc4', '#bfcbd2', '#dcd6c4'),
  },
  winter: {
    night: hexes('#020918', '#061331', '#0a2043', '#122f54', '#1c3c5e'),
    dusk: hexes('#121534', '#2b2954', '#6a4468', '#c8786c', '#f2b38a'),
    dawn: hexes('#1e2c54', '#4c5a86', '#a090ac', '#ecb8a4', '#fde4c0'),
    day: hexes('#4a6890', '#7391b4', '#a2b9cf', '#c9d6e1', '#e6ebf0'),
  },
  spring: {
    night: hexes('#060a1e', '#0b1431', '#141f42', '#1e2b50', '#2c3959'),
    dusk: hexes('#190d2a', '#391a40', '#7a304a', '#d26a4c', '#f6aa62'),
    dawn: hexes('#243060', '#58608e', '#ac8ca4', '#efb294', '#fee2aa'),
    day: hexes('#3a62a0', '#6290c2', '#94b7d6', '#c2d6e2', '#e2e8e0'),
  },
  summer: {
    night: hexes('#050a1d', '#091231', '#111c44', '#1b2852', '#29335c'),
    dusk: hexes('#1c0b26', '#43163b', '#8c2a42', '#e2603a', '#ffb24e'),
    dawn: hexes('#262f6c', '#625c94', '#ba8698', '#f6b086', '#ffe4a0'),
    day: hexes('#2d60a8', '#5891ce', '#8cbde2', '#bfdaea', '#e4eeea'),
  },
};

/** Cloud tones: shadow, body, lit, rim (the rim takes the light of the sun or the moon). */
const CLOUD: Record<SeasonId, Look> = {
  autumn: {
    night: hexes('#0e0e22', '#171834', '#262846', '#4d527a'),
    dusk: hexes('#2a0f28', '#561c35', '#a63b35', '#ffa452'),
    dawn: hexes('#4a4470', '#8a7896', '#e1a898', '#ffe6ba'),
    day: hexes('#808ca0', '#a6b1bf', '#d3d9e0', '#fbfaf4'),
  },
  winter: {
    night: hexes('#0b1327', '#131f38', '#1f3152', '#55708f'),
    dusk: hexes('#2a2448', '#54466e', '#b07888', '#ffd0a8'),
    dawn: hexes('#4c5276', '#8a8aa6', '#e2b6ae', '#fff0d8'),
    day: hexes('#8995a8', '#afbac9', '#dbe2ea', '#ffffff'),
  },
  spring: {
    night: hexes('#0d1124', '#161c36', '#252d4a', '#4f5c80'),
    dusk: hexes('#2d1230', '#5a2240', '#b0484a', '#ffb066'),
    dawn: hexes('#4c4a74', '#8c7c9a', '#e6ae9c', '#ffe8c0'),
    day: hexes('#8291a8', '#a9b7c8', '#d8e0e8', '#ffffff'),
  },
  summer: {
    night: hexes('#0c1024', '#151b38', '#232c4c', '#4c5a82'),
    dusk: hexes('#301030', '#62203e', '#bb4640', '#ffb85a'),
    dawn: hexes('#4e4a78', '#907ca0', '#eeae98', '#ffe8b8'),
    day: hexes('#8898b0', '#b0c0d2', '#e0e8f0', '#ffffff'),
  },
};

const skyCols = new Float32Array(15);
const cloudCols = new Float32Array(12);

/** Blends the seasons' looks for the hour: night ↔ day by the light, then the dawn or dusk glow by the warmth. */
function mixLook(out: Float32Array, looks: Record<SeasonId, Look>, env: Env): void {
  const L = smoothstep(0, 1, env.light);
  const warm = smoothstep(0, 0.62, env.warmth);
  const dawnSide = env.day < 0.5;
  for (let i = 0; i < out.length; i++) {
    let n = 0, d = 0, g = 0;
    for (const s of SEASONS) {
      const w = env.weights[s];
      if (!w) continue;
      const lk = looks[s];
      n += w * lk.night[i]!;
      d += w * lk.day[i]!;
      g += w * (dawnSide ? lk.dawn[i]! : lk.dusk[i]!);
    }
    const c = n + (d - n) * L;
    out[i] = c + (g - c) * warm;
  }
}

/** Overcast skies go grey; the northern lights tint the night teal. */
function weatherTint(out: Float32Array, env: Env, auroraAdd: readonly number[] | null): void {
  const oc = smoothstep(0.45, 0.98, env.cloud) * 0.62;
  for (let i = 0; i < out.length; i += 3) {
    const r = out[i]!, g = out[i + 1]!, b = out[i + 2]!;
    const lum = (0.3 * r + 0.55 * g + 0.15 * b) * (0.82 + 0.1 * env.light);
    out[i] = r + (lum * 0.97 - r) * oc;
    out[i + 1] = g + (lum - g) * oc;
    out[i + 2] = b + (lum * 1.08 - b) * oc;
    if (auroraAdd) {
      const k = i / 3;
      out[i]! += env.aurora * auroraAdd[k * 3]!;
      out[i + 1]! += env.aurora * auroraAdd[k * 3 + 1]!;
      out[i + 2]! += env.aurora * auroraAdd[k * 3 + 2]!;
    }
  }
}
const AURORA_SKY = [2, 6, 10, 2, 16, 18, 4, 28, 26, 4, 24, 22, 2, 14, 16];

// ── Lazily made canvases ────────────────────────────────────────────────────────────────────────────────────────

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return [c, x];
}

/** 2-D value noise for the painters (not per frame). */
function vnoise2(x: number, y: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const k = ix * 7919 + iy * 104729;
  const a = hash(k, seed), b = hash(k + 7919, seed), c = hash(k + 104729, seed), d = hash(k + 112648, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const fbm = (x: number, y: number, seed: number): number =>
  0.55 * vnoise2(x, y, seed) + 0.3 * vnoise2(x * 2.1, y * 2.1, seed + 1) + 0.15 * vnoise2(x * 4.3, y * 4.3, seed + 2);

interface State {
  strip: HTMLCanvasElement; stripCtx: CanvasRenderingContext2D; stripImg: ImageData;
  band: Band;
  aurora: HTMLCanvasElement[];
  sun: HTMLCanvasElement;
  clouds: CloudAtlas;
  moons: Map<number, MoonPaint>;
  /** The last whole moon, shown while the next phase is painted. */
  moon: HTMLCanvasElement | null;
  /** Frames drawn so far: the first leaves the one-off painting for later ones (the moon, then the band, then clouds). */
  n: number;
  /** What the sun's and the moon's planes were last painted with. */
  sunKey: string; moonKey: string; moonShown: HTMLCanvasElement | null;
  /** The colours the strip was last painted with (and its flash), and the pattern made from it. */
  stripCols: Float32Array; stripFlash: number; stripTop: number; pattern: CanvasPattern | null;
}
let st: State | null = null;

function state(): State {
  if (st) return st;
  const [strip, stripCtx] = canvas(4, STRIP_H);
  st = {
    strip, stripCtx, stripImg: stripCtx.createImageData(4, STRIP_H),
    band: newBand(), aurora: [paintAuroraStrip(AURORA_GREEN), paintAuroraStrip(AURORA_ROSE)], sun: paintSun(), clouds: newClouds(), moons: new Map(), moon: null, n: 0, sunKey: '', moonKey: '', moonShown: null,
    stripCols: new Float32Array(15).fill(-1), stripFlash: -1, stripTop: NaN, pattern: null,
  };
  return st;
}

// ── The milky band ──────────────────────────────────────────────────────────────────────────────────────────────

const BAND_H = 262;
/** The band is painted a few rows a frame from the first frames on (it is needed only once night falls). */
interface Band { c: HTMLCanvasElement; x: CanvasRenderingContext2D; img: ImageData; row: number; readyAt: number }
function newBand(): Band {
  const [c, x] = canvas(SW, BAND_H);
  return { c, x, img: x.createImageData(SW, BAND_H), row: 0, readyAt: NaN };
}
const BAND_COLS = hexes('#2c2c5c', '#5a4c82', '#8e86b6', '#d8d4f0');
/** Paints rows (at least one) until the clock passes `until` (ms); true once the whole band is ready. */
function paintBand(b: Band, until: number): boolean {
  if (b.row >= BAND_H) return true;
  const d = b.img.data;
  const lo = BAND_COLS;
  let py = b.row;
  for (; py < BAND_H; py++) {
    if (py > b.row && performance.now() > until) break;
    for (let px = 0; px < SW; px++) {
      const yc = 268 - (px / SW) * 270 + 14 * Math.sin(px * 0.0085 + 1.3);
      const wdt = 34 + 10 * Math.sin(px * 0.013 + 0.4);
      const dn = (py - yc) / wdt;
      if (dn * dn > 9) continue;
      let dens = Math.exp(-dn * dn) * (0.45 + 0.75 * fbm(px * 0.035, py * 0.06, 71));
      // A dark rift of dust along the band.
      const rift = Math.exp(-(((dn - 0.18 - 0.25 * Math.sin(px * 0.027)) / 0.22) ** 2));
      dens *= (1 - 0.75 * rift * fbm(px * 0.05, py * 0.08, 73)) * (1 - smoothstep(196, BAND_H - 2, py));
      const i = (py * SW + px) * 4;
      const star = hash(py * SW + px, 75);
      if (star < dens * 0.05) {
        d[i] = 230; d[i + 1] = 230; d[i + 2] = 255; d[i + 3] = 150 + Math.floor(100 * hash(px, py));
        continue;
      }
      const lv = Math.round(clamp01(dens * 1.1) * 5 + bayer(px, py));
      if (lv <= 0) continue;
      const ci = Math.min(3, lv - 1) * 3;
      d[i] = lo[ci]!; d[i + 1] = lo[ci + 1]!; d[i + 2] = lo[ci + 2]!;
      d[i + 3] = Math.min(255, lv * 38);
    }
  }
  b.row = py;
  if (b.row < BAND_H) return false;
  b.x.putImageData(b.img, 0, 0);
  return true;
}

// ── Stars ───────────────────────────────────────────────────────────────────────────────────────────────────────

const N_STARS = 1500;
const starX = new Float32Array(N_STARS), starY = new Float32Array(N_STARS), starB = new Float32Array(N_STARS);
const starKind = new Uint8Array(N_STARS), starCol = new Uint8Array(N_STARS), starRate = new Float32Array(N_STARS), starPh = new Float32Array(N_STARS);
const STAR_COLS = ['#ffffff', '#cfe0ff', '#ffe8c4'];
{
  // Sorted by colour so the fill style changes three times a frame.
  const order: number[] = [];
  for (let i = 0; i < N_STARS; i++) order.push(i);
  order.sort((a, b) => Math.floor(hash(a, 9) * 3) - Math.floor(hash(b, 9) * 3));
  order.forEach((src, i) => {
    starX[i] = LEFT + hash(src, 1) * SW;
    starY[i] = -230 + 480 * hash(src, 2) ** 1.2;
    const k = hash(src, 3);
    starKind[i] = k < 0.7 ? 0 : k < 0.965 ? 1 : 2;
    starB[i] = 0.35 + 0.65 * hash(src, 4);
    starCol[i] = Math.floor(hash(src, 9) * 3);
    starRate[i] = 0.6 + 2.6 * hash(src, 5);
    starPh[i] = 6.283 * hash(src, 6);
  });
}

// ── The moon ────────────────────────────────────────────────────────────────────────────────────────────────────

const MOON_R = 57;
const MOON_D = MOON_R * 2 + 2;
const MOON_TONES = hexes('#262a40', '#4b4d66', '#76768a', '#a19ea6', '#c9c1b6', '#e8dec8', '#fff6e2');
const CRATERS: [number, number, number][] = [];
for (let i = 0; i < 34; i++) {
  const a = hash(i, 81) * 6.283, r = Math.sqrt(hash(i, 82)) * 0.85;
  CRATERS.push([Math.cos(a) * r, Math.sin(a) * r, 0.03 + 0.14 * hash(i, 83) ** 2.4]);
}

/** A moon being painted, a band of rows a frame. */
interface MoonPaint { c: HTMLCanvasElement; x: CanvasRenderingContext2D; img: ImageData; row: number }

/** The moon at a phase (0..1, 0.5 full): limb-darkened, with seas and craters, dithered to seven tones. Rows y0..y1. */
function paintMoon(mp: MoonPaint, phase: number, y0: number, y1: number): void {
  const d = mp.img.data;
  const k = Math.cos(2 * Math.PI * phase);
  const waxing = phase < 0.5;
  const ctr = MOON_D / 2;
  for (let py = y0; py < y1; py++) {
    for (let px = 0; px < MOON_D; px++) {
      const nx = (px + 0.5 - ctr) / MOON_R, ny = (py + 0.5 - ctr) / MOON_R;
      const r2 = nx * nx + ny * ny;
      if (r2 > 1) continue;
      const nz = Math.sqrt(1 - r2);
      let a = 0.9;
      a -= 0.22 * smoothstep(0.5, 0.72, fbm(nx * 1.7 + 3.1, ny * 1.7 + 1.7, 91));
      a -= 0.1 * fbm(nx * 7, ny * 7, 93);
      for (let c = 0; c < CRATERS.length; c++) {
        const cr = CRATERS[c]!;
        const dx = (nx - cr[0]) / cr[2], dy = (ny - cr[1]) / cr[2];
        const dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < 1.15) {
          if (dd < 0.8) a -= 0.13 * (1 - dd / 0.8) + 0.04;
          // A lit rim on the side away from the light inside the bowl.
          const rim = (dx * 0.7 + dy * 0.7) / (dd || 1);
          if (dd > 0.7) a += 0.1 * rim * (1 - Math.abs(dd - 0.92) / 0.25);
        }
      }
      let lum = a * (0.52 + 0.48 * Math.pow(nz, 0.45));
      // Phase: the terminator is an ellipse; the dark side keeps a faint earthshine.
      const edge = Math.sqrt(Math.max(0, 1 - ny * ny));
      const side = waxing ? nx - k * edge : -nx - k * edge;
      const lit = smoothstep(-0.07, 0.07, side);
      lum = lum * (0.1 + 0.9 * lit);
      const tone = Math.max(0, Math.min(6, Math.round(lum * 6.4 - 0.2 + bayer(px, py) * 0.9)));
      const i = (py * MOON_D + px) * 4;
      d[i] = MOON_TONES[tone * 3]!; d[i + 1] = MOON_TONES[tone * 3 + 1]!; d[i + 2] = MOON_TONES[tone * 3 + 2]!;
      // The rim is softened by one dithered pixel.
      const rimA = r2 > 0.93 ? (bayer(px, py) > 0 ? 170 : 255) : 255;
      d[i + 3] = Math.round(rimA * (0.3 + 0.7 * lit));
    }
  }
}

/** The moon at a phase, painted a few rows a frame until `until` (ms); until it is whole, the last whole moon (or none). */
function moonSprite(s: State, phase: number, until: number): HTMLCanvasElement | null {
  const key = Math.round(phase * 48);
  let m = s.moons.get(key);
  if (!m) {
    if (s.moons.size >= 4) s.moons.delete(s.moons.keys().next().value!);
    const [c, x] = canvas(MOON_D, MOON_D);
    m = { c, x, img: x.createImageData(MOON_D, MOON_D), row: 0 };
    s.moons.set(key, m);
  }
  if (m.row < MOON_D) {
    do {
      paintMoon(m, key / 48, m.row, m.row + 1);
      m.row++;
    } while (m.row < MOON_D && performance.now() <= until);
    if (m.row < MOON_D) return s.moon;
    m.x.putImageData(m.img, 0, 0);
  }
  return (s.moon = m.c);
}

// ── The sun ─────────────────────────────────────────────────────────────────────────────────────────────────────

const SUN_R = 59;
function paintSun(): HTMLCanvasElement {
  const D = SUN_R * 2 + 2;
  const [c, x] = canvas(D, D);
  const img = x.createImageData(D, D);
  for (let py = 0; py < D; py++) for (let px = 0; px < D; px++) {
    const dx = px + 0.5 - D / 2, dy = py + 0.5 - D / 2;
    const r = Math.sqrt(dx * dx + dy * dy) / SUN_R;
    if (r > 1) continue;
    const i = (py * D + px) * 4;
    // Bands of heat, dithered into each other, with darker streaks of haze across the lower half.
    const haze = Math.sin(py * 0.42 + 0.5 * Math.sin(px * 0.05)) > 0.55 && dy > 6 ? 0.1 + 0.16 * (dy / SUN_R) : 0;
    const v = 1 - Math.round((r * r * 0.34 + haze + (bayer(px, py)) * 0.06) * 14) / 14;
    img.data[i] = 255; img.data[i + 1] = Math.round(255 * v); img.data[i + 2] = Math.round(255 * v * v);
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}

// ── The aurora strip: a vertical ribbon, bright green at its lower hem, teal, then violet fading upwards ────────

const AUR_H = 96;
const AURORA_GREEN = hexes('#e4ffee', '#62f2a4', '#28d0a0', '#2a94b8', '#6a4ac0', '#8a36b0');
const AURORA_ROSE = hexes('#ffe0f4', '#ff7ac4', '#c25ad8', '#6a4ad0', '#3c32a8', '#2a2080');
function paintAuroraStrip(stops: readonly number[]): HTMLCanvasElement {
  const [c, x] = canvas(8, AUR_H);
  const img = x.createImageData(8, AUR_H);
  const at = [0, 0.07, 0.3, 0.55, 0.78, 1];
  for (let py = 0; py < AUR_H; py++) {
    const v = 1 - (py + 0.5) / AUR_H; // 0 at the hem (bottom), 1 at the top
    let k = 0;
    while (k < at.length - 2 && v > at[k + 1]!) k++;
    const f = (v - at[k]!) / (at[k + 1]! - at[k]!);
    for (let px = 0; px < 8; px++) {
      const alpha = (v < 0.04 ? 0.95 : Math.pow(1 - v, 1.5) * 0.85) + 0.05;
      const q = Math.round(clamp01(alpha) * 7 + bayer(px, py)) / 7;
      const i = (py * 8 + px) * 4;
      for (let ch = 0; ch < 3; ch++) img.data[i + ch] = stops[k * 3 + ch]! + (stops[(k + 1) * 3 + ch]! - stops[k * 3 + ch]!) * f;
      img.data[i + 3] = Math.round(clamp01(q) * 255);
    }
  }
  x.putImageData(img, 0, 0);
  return c;
}

/** The aurora's curtains: where they hang, how wide they wave, how bright. */
const CURTAINS = [
  { x0: -330, x1: 440, y: 150, h: 134, a: 0.85, sp: 1, ph: 0, v: 0 },
  { x0: -900, x1: 60, y: 118, h: 112, a: 0.6, sp: 0.8, ph: 2.1, v: 0 },
  { x0: -200, x1: 440, y: 88, h: 70, a: 0.42, sp: 1.25, ph: 4.2, v: 1 },
];

// ── Clouds ──────────────────────────────────────────────────────────────────────────────────────────────────────

interface CloudSprite { w: number; h: number; ax: number; ay: number }
interface CloudAtlas {
  sprites: CloudSprite[];
  /** Tone maps, made one sprite (both sides) a frame; then the masks; then the clouds fade in. */
  maps: Uint8Array[];
  /** The sprite side being shaded, and the tone masks made so far. */
  gen: Generator<void, Uint8Array, void> | null;
  done: HTMLCanvasElement[];
  masks: HTMLCanvasElement[] | null;
  readyAt: number;
  tinted: HTMLCanvasElement; tintedCtx: CanvasRenderingContext2D;
  work: HTMLCanvasElement; workCtx: CanvasRenderingContext2D;
  /** The tones the atlas was last tinted with (in steps of 3). */
  key: Int16Array;
}
/** Sprite kinds: 0 big cumulus, 1 medium, 2 small far puff, 3 long streak. */
const SPRITE_DEFS: [number, number, number][] = [
  [0, 168, 58], [0, 132, 48], [0, 196, 62],
  [1, 98, 34], [1, 78, 28], [1, 116, 38],
  [2, 54, 18], [2, 40, 14], [2, 66, 20],
  [3, 250, 9], [3, 190, 7], [3, 310, 11],
];

/**
 * Tone map of one cloud (0 empty, 1 shadow … 4 rim) lit from the left (side = -1) or the right (+1). A generator
 * that yields after each row (or column) of work, so it can be spread over frames; it returns the map.
 */
function* shadeCloud(kind: number, w: number, h: number, seed: number, side: number): Generator<void, Uint8Array, void> {
  const out = new Uint8Array(w * h);
  if (kind === 3) {
    for (let px = 0; px < w; px++) {
      if ((px & 15) === 15) yield;
      const u = px / w;
      const th = h * 0.5 * Math.pow(Math.sin(Math.PI * u), 0.7) * (0.55 + 0.45 * vnoise2(px * 0.06, seed, seed));
      const yc = h / 2 + 1.2 * Math.sin(px * 0.035 + seed);
      for (let py = 0; py < h; py++) {
        const dy = (py + 0.5 - yc) / Math.max(0.6, th);
        if (Math.abs(dy) > 1) continue;
        const sideLit = side * (u - 0.5);
        let l = 0.55 - dy * 0.5 + sideLit * 0.5 + bayer(px, py) * 0.25;
        if (dy < -0.55 && sideLit > -0.15) l += 0.35;
        out[py * w + px] = l < 0.3 ? 1 : l < 0.62 ? 2 : l < 0.92 ? 3 : 4;
      }
    }
    return out;
  }
  // A mound of spheres: big in the middle, small and low at the ends, crowned by a few more; each pixel shows the
  // sphere nearest the eye, so the puffs overlap like real cumulus, and is shaded by that sphere's normal.
  const base = h - 1.5;
  const puffs: number[] = []; // cx, cy, r, z0
  const n = 4 + Math.floor(w / 16);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.2 + 0.6 * hash(i, seed)) / n;
    const bell = Math.pow(Math.sin(Math.PI * u), 0.9);
    const r = h * (0.16 + 0.3 * bell) * (0.8 + 0.4 * hash(i, seed + 1));
    puffs.push(w * (0.04 + 0.92 * u), base - r * (0.5 + 0.3 * hash(i, seed + 2)), r, hash(i, seed + 3) * 3);
  }
  const crowns = 1 + Math.floor(w / 40);
  for (let i = 0; i < crowns; i++) {
    const u = 0.22 + 0.56 * ((i + hash(i, seed + 4)) / crowns);
    let r = h * (0.24 + 0.16 * hash(i, seed + 5)) * Math.pow(Math.sin(Math.PI * u), 0.5);
    const cy = base - h * (0.38 + 0.12 * hash(i, seed + 6));
    r = Math.min(r, cy - 0.5);
    puffs.push(w * u, cy, r, -1 + hash(i, seed + 7) * 2);
  }
  const L = [side * 0.55, -0.72, 0.42];
  const ln = Math.hypot(L[0]!, L[1]!, L[2]!);
  const lx = L[0]! / ln, ly = L[1]! / ln, lz = L[2]! / ln;
  const owner = new Int16Array(w * h).fill(-1);
  const lams = new Float32Array(w * h);
  for (let py = 0; py < h; py++) {
    if (py > base) continue;
    yield;
    for (let px = 0; px < w; px++) {
      let bestZ = -1e9, bj = -1;
      const wob = (vnoise2(px * 0.3, py * 0.3, seed + 9) - 0.5) * 1.6;
      for (let j = 0; j < puffs.length; j += 4) {
        const dx = px + 0.5 - puffs[j]!, dy = py + 0.5 - puffs[j + 1]!, r = puffs[j + 2]!;
        const d2 = dx * dx + dy * dy;
        // The edge wobbles a little so the outline is not a perfect circle.
        const rr = r + wob;
        if (d2 >= rr * rr) continue;
        const z = Math.sqrt(Math.max(0, r * r - d2)) + puffs[j + 3]!;
        if (z > bestZ) { bestZ = z; bj = j; }
      }
      if (bj < 0) continue;
      const r = puffs[bj + 2]!;
      const nx = Math.max(-1, Math.min(1, (px + 0.5 - puffs[bj]!) / r)), ny = Math.max(-1, Math.min(1, (py + 0.5 - puffs[bj + 1]!) / r));
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      owner[py * w + px] = bj;
      lams[py * w + px] = nx * lx + ny * ly + nz * lz;
    }
  }
  for (let py = 0; py < h; py++) {
    if ((py & 7) === 7) yield;
    for (let px = 0; px < w; px++) {
      const i = py * w + px;
      const o = owner[i]!;
      if (o < 0) continue;
      let l = 0.42 + 0.58 * lams[i]!;
      l -= 0.38 * smoothstep(base - h * 0.4, base, py);
      l += (vnoise2(px * 0.25, py * 0.25, seed + 11) - 0.5) * 0.12 + bayer(px, py) * 0.16;
      let tone: number = l < 0.26 ? 1 : l < 0.5 ? 2 : l < 0.78 ? 3 : 4;
      // The silhouette edge facing the light catches it.
      const toward = px + side >= 0 && px + side < w ? owner[i + side]! : -1;
      if ((toward < 0 || (py > 0 && owner[i - w]! < 0)) && lams[i]! > 0.15 && py < base - h * 0.3) tone = 4;
      out[i] = tone;
    }
  }
  return out;
}

const AW = 1024;
function newClouds(): CloudAtlas {
  const sprites: CloudSprite[] = [];
  let cx = 0, cy = 0, rowH = 0;
  for (const [, w, h] of SPRITE_DEFS) {
    for (let side = 0; side < 2; side++) {
      if (cx + w > AW) { cx = 0; cy += rowH + 1; rowH = 0; }
      sprites.push({ w, h, ax: cx, ay: cy });
      cx += w + 1;
      rowH = Math.max(rowH, h);
    }
  }
  const [tinted, tintedCtx] = canvas(AW, cy + rowH);
  const [work, workCtx] = canvas(AW, cy + rowH);
  return { sprites, maps: [], gen: null, done: [], masks: null, readyAt: -1, tinted, tintedCtx, work, workCtx, key: new Int16Array(12).fill(-1) };
}

/** Shades the cloud sprites, then makes the tone masks, until the clock passes `until` (ms); true once ready. */
function buildClouds(a: CloudAtlas, until: number): boolean {
  if (a.masks) return true;
  const N = SPRITE_DEFS.length * 2;
  while (a.maps.length < N) {
    if (!a.gen) {
      const n = a.maps.length, i = n >> 1;
      const [kind, w, h] = SPRITE_DEFS[i]!;
      a.gen = shadeCloud(kind, w, h, 17 + i * 13, n & 1 ? 1 : -1);
    }
    const r = a.gen.next();
    if (r.done) { a.maps.push(r.value); a.gen = null; }
    if (performance.now() > until) return false;
  }
  const { sprites, maps } = a;
  const AH = a.tinted.height;
  const masks = a.done;
  for (let tone = masks.length + 1; tone <= 4; tone++) {
    if (tone > 1 && performance.now() > until) return false;
    const [c, x] = canvas(AW, AH);
    const img = x.createImageData(AW, AH);
    sprites.forEach((sp, si) => {
      const m = maps[si]!;
      for (let py = 0; py < sp.h; py++) for (let px = 0; px < sp.w; px++) {
        if (m[py * sp.w + px] !== tone) continue;
        const i = ((sp.ay + py) * AW + sp.ax + px) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = img.data[i + 3] = 255;
      }
    });
    x.putImageData(img, 0, 0);
    masks.push(c);
  }
  a.masks = masks;
  return true;
}

/** Recolours the cloud atlas when its tones have moved (a few GPU fills, not per pixel). */
function tintClouds(a: CloudAtlas, cols: Float32Array): void {
  let same = true;
  for (let i = 0; i < 12; i++) {
    const k = Math.round(cols[i]! / 3);
    if (a.key[i] !== k) { a.key[i] = k; same = false; }
  }
  if (same) return;
  const t = a.tintedCtx, w = a.workCtx;
  t.clearRect(0, 0, a.tinted.width, a.tinted.height);
  for (let k = 0; k < 4; k++) {
    w.globalCompositeOperation = 'source-over';
    w.clearRect(0, 0, a.work.width, a.work.height);
    w.drawImage(a.masks![k]!, 0, 0);
    w.globalCompositeOperation = 'source-in';
    w.fillStyle = rgb(cols[k * 3]!, cols[k * 3 + 1]!, cols[k * 3 + 2]!);
    w.fillRect(0, 0, a.work.width, a.work.height);
    t.drawImage(a.work, 0, 0);
  }
  w.globalCompositeOperation = 'source-over';
}

/** The clouds in the sky: sprite, layer (0 far .. 2 near), height, start x, and the cover they need. */
interface CloudInst { sp: number; layer: number; y: number; x0: number; thr: number }
const CLOUDS: CloudInst[] = [];
/** A cloud speed nudged (by far less than a pixel a minute) so a whole number of laps fits the clock's period. */
const whole = (v: number): number => (Math.max(1, Math.round((v * PERIOD) / (SW + 300))) * (SW + 300)) / PERIOD;
{
  const layerOf = (sp: number) => (sp >= 6 && sp <= 8 ? 0 : sp >= 3 && sp <= 5 ? 1 : sp >= 9 ? 1 : 2);
  const picks = [6, 7, 8, 6, 7, 8, 7, 3, 4, 5, 3, 4, 9, 10, 11, 10, 0, 1, 2, 0, 1, 9, 5, 2, 3, 7, 10, 1, 6, 11, 4, 0];
  picks.forEach((sp, i) => {
    const layer = layerOf(sp);
    const yBand = layer === 0 ? [20, 90] : layer === 1 ? [50, 160] : [112, 196];
    CLOUDS.push({
      sp, layer,
      y: yBand[0]! + hash(i, 101) * (yBand[1]! - yBand[0]!),
      x0: hash(i, 102) * (SW + 300),
      thr: 0.04 + 0.86 * ((i * 0.618034) % 1),
    });
  });
}
/**
 * The three layers of cloud, far to near. Each drifts as one, at `v` native px/s, in a plane of its own (planes.ts):
 * painted at the drift `at`, then only slid, and painted again now and then as the light and the cover change.
 */
const CLOUD_LAYERS = [
  { v: whole(0.9), depth: 0.6, alpha: 0.72, at: 0, due: 0, version: -1 },
  { v: whole(1.7), depth: 1.2, alpha: 0.88, at: 0, due: 0, version: -1 },
  { v: whole(2.8), depth: 2.2, alpha: 0.97, at: 0, due: 0, version: -1 },
];
/** How far a layer may slide before it is painted again (native px), and after how many frames it is anyway. */
const CLOUD_RUN = 24, CLOUD_EVERY = 12;

// ── Helpers ─────────────────────────────────────────────────────────────────────────────────────────────────────

const c255 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
const rgb = (r: number, g: number, b: number): string => `rgb(${c255(r)},${c255(g)},${c255(b)})`;
const rgba = (r: number, g: number, b: number, a: number): string => `rgba(${c255(r)},${c255(g)},${c255(b)},${clamp01(a).toFixed(3)})`;
const mix3 = (a: readonly number[], b: readonly number[], k: number, i = 0): [number, number, number] =>
  [a[i]! + (b[i]! - a[i]!) * k, a[i + 1]! + (b[i + 1]! - a[i + 1]!) * k, a[i + 2]! + (b[i + 2]! - a[i + 2]!) * k];
const GLOW_DUSK = [255, 150, 70], GLOW_DAWN = [255, 214, 150], GLOW_DAY = [255, 246, 220];
const MOON_COLD = [170, 190, 255], MOON_WARM = [255, 150, 80];

/** Fills the dither strip from the five stops, from the view's top down: smooth between stops, dithered to Q steps. */
function paintStrip(s: State, cols: Float32Array, flash: number, top: number): void {
  const d = s.stripImg.data;
  let seg = 0;
  const tall = HZ - top;
  for (let y = 0; y < STRIP_H; y++) {
    const at = y / tall;
    while (seg < STOPS.length - 2 && at >= STOPS[seg + 1]!) seg++;
    const y0 = STOPS[seg]!, y1 = STOPS[seg + 1]!;
    const k = smoothstep(0, 1, Math.min(1, (at - y0) / (y1 - y0)));
    const i0 = seg * 3, i1 = i0 + 3;
    const r = cols[i0]! + (cols[i1]! - cols[i0]!) * k + flash * 70;
    const g = cols[i0 + 1]! + (cols[i1 + 1]! - cols[i0 + 1]!) * k + flash * 74;
    const b = cols[i0 + 2]! + (cols[i1 + 2]! - cols[i0 + 2]!) * k + flash * 96;
    for (let x = 0; x < 4; x++) {
      const t = bayer(x, y);
      const i = (y * 4 + x) * 4;
      d[i] = c255(Q * Math.round(r / Q + t));
      d[i + 1] = c255(Q * Math.round(g / Q + t));
      d[i + 2] = c255(Q * Math.round(b / Q + t));
      d[i + 3] = 255;
    }
  }
  s.stripCtx.putImageData(s.stripImg, 0, 0);
}

/** A kept gradient and what it was made for (rounded colour, strength in 1/512ths). */
interface Kept { r: number; g: number; b: number; a: number; grad: CanvasGradient | null }
const kept = (): Kept => ({ r: -1, g: -1, b: -1, a: -1, grad: null });
/** The god-rays' kept gradients, one a ray. */
const RAYS: Kept[] = Array.from({ length: 9 }, kept);
/**
 * The moon's ice halo: a pale ring, warm at its outer edge. A sprite, for the first use of a ring-shaped gradient
 * stalls the graphics card for a fifth of a second.
 */
let halo: HTMLCanvasElement | null = null;
function paintHalo(): HTMLCanvasElement {
  const R = MOON_R * 2.7, D = Math.ceil(R * 1.1) * 2;
  const [c, x] = canvas(D, D);
  const img = x.createImageData(D, D);
  for (let py = 0; py < D; py++) for (let px = 0; px < D; px++) {
    const v = (Math.hypot(px + 0.5 - D / 2, py + 0.5 - D / 2) / R - 0.78) / 0.3;
    if (v <= 0 || v >= 1) continue;
    const a = v < 0.55 ? (v / 0.55) * 0.16 : v < 0.7 ? 0.16 - ((v - 0.55) / 0.15) * 0.08 : ((1 - v) / 0.3) * 0.08;
    const warm = smoothstep(0.5, 0.7, v), i = (py * D + px) * 4;
    img.data[i] = 205 + 50 * warm; img.data[i + 1] = 222 + 4 * warm; img.data[i + 2] = 255 - 55 * warm;
    img.data[i + 3] = Math.round(a * 32 + bayer(px, py)) * 8;
  }
  x.putImageData(img, 0, 0);
  return c;
}
/** One kept gradient per radial() call site. */
const RADIAL: Kept[] = Array.from({ length: 8 }, kept);

/** True (and the key updated) when a kept gradient must be made again for this colour and strength. */
function stale(k: Kept, col: readonly number[], a: number): boolean {
  const r = c255(col[0]!), g = c255(col[1]!), b = c255(col[2]!), q = Math.round(a * 512);
  if (k.grad && k.r === r && k.g === g && k.b === b && k.a === q) return false;
  k.r = r; k.g = g; k.b = b; k.a = q;
  return true;
}

/** A soft round glow (slot: the call site's kept gradient), squashed by sy. */
function radial(ctx: CanvasRenderingContext2D, slot: number, x: number, y: number, r: number, sy: number, col: readonly number[], a: number, mid = 0.35): void {
  if (a <= 0.002) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, sy);
  const k = RADIAL[slot]!;
  if (stale(k, col, a)) {
    const aa = k.a / 512;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, rgba(k.r, k.g, k.b, aa));
    g.addColorStop(mid, rgba(k.r, k.g, k.b, aa * 0.4));
    g.addColorStop(1, rgba(k.r, k.g, k.b, 0));
    k.grad = g;
  }
  ctx.fillStyle = k.grad!;
  ctx.fillRect(-r, -r, 2 * r, 2 * r);
  ctx.restore();
}

/** Spring storms: a rare, gentle flash of the sky (two flickers). */
function lightning(env: Env, now: number, reduced: boolean): number {
  if (reduced || env.precip.kind !== 'rain' || env.precip.amount < 0.35 || env.weights.spring < 0.5) return 0;
  const SLOT = 9;
  const slot = Math.floor(now / SLOT);
  if (hash(slot, 131) > 0.3) return 0;
  const age = now - slot * SLOT - hash(slot, 132) * 6;
  if (age < 0 || age > 0.7) return 0;
  const p = Math.exp(-age * 9) + 0.6 * Math.exp(-Math.abs(age - 0.22) * 30);
  return Math.min(1, p) * env.precip.amount * 0.7;
}

// ── The frame ───────────────────────────────────────────────────────────────────────────────────────────────────

export function drawSky(f: Frame, env: Env): void {
  const s = state();
  const ctx = f.planes.open('sky', undefined, undefined, undefined, undefined, 0)!;
  const now = f.reduced ? 0 : f.now;
  // The one-off painting (the moon, the band, the clouds) may take this long a frame; a still frame finishes it.
  const until = f.still ? Infinity : performance.now() + ONE_OFF_MS;
  const snapX = Math.round, snapY = Math.round;

  // 1. The gradient, dithered, with the glows of the hour.
  mixLook(skyCols, SKY, env);
  weatherTint(skyCols, env, AURORA_SKY);
  const flash = lightning(env, f.now, f.reduced);
  // The strip (and its pattern) is painted again only when the colours have moved by a visible amount.
  let moved = flash !== s.stripFlash || !s.pattern || s.stripTop !== f.viewT;
  for (let i = 0; i < 15 && !moved; i++) moved = Math.abs(skyCols[i]! - s.stripCols[i]!) > 0.4;
  if (moved) {
    paintStrip(s, skyCols, flash, f.viewT);
    s.stripTop = f.viewT;
    s.stripCols.set(skyCols);
    s.stripFlash = flash;
    s.pattern = ctx.createPattern(s.strip, 'repeat');
  }
  const sk = ctx, viewW = f.viewR - f.viewL, viewH = f.viewB - f.viewT;
  sk.save();
  sk.translate(f.viewL, f.viewT);
  sk.fillStyle = s.pattern!;
  sk.fillRect(0, 0, viewW, viewH);
  sk.restore();
  sk.globalCompositeOperation = 'screen';

  const sunVis = smoothstep(-0.14, 0.02, env.sun.alt);
  const dawnSide = env.day < 0.5;
  const glow = mix3(GLOW_DAY, dawnSide ? GLOW_DAWN : GLOW_DUSK, clamp01(env.warmth * 1.2));
  const clear = 1 - 0.55 * smoothstep(0.5, 1, env.cloud);
  // The wide band of light along the hills under a low sun, and the sun's own glow.
  radial(sk, 0, env.sun.x, HZ - 6, 560, 0.4, glow, env.warmth * 0.7 * clear, 0.4);
  radial(sk, 1, env.sun.x, env.sun.y, 260, 1, glow, (0.16 + 0.34 * env.warmth) * sunVis * clear);
  radial(sk, 2, env.sun.x, env.sun.y, 104, 1, glow, 0.42 * sunVis * clear, 0.62);
  // God-rays fanning up from a low sun.
  const rays = env.warmth * sunVis * clear * smoothstep(-0.1, 0.05, env.sun.alt) * (1 - smoothstep(0.36, 0.6, env.sun.alt));
  if (rays > 0.02) {
    // Each ray is drawn along x from the sun, turned into place; its gradient (the glow fading out) is kept.
    for (let i = 0; i < 9; i++) {
      const ang = -Math.PI / 2 + (i - 4) * 0.24 + 0.04 * Math.sin(now * 0.07 + i * 1.3);
      const wd = 0.03 + 0.025 * hash(i, 141);
      const len = 460 + 90 * hash(i, 142);
      const a = rays * (0.09 + 0.07 * Math.sin(now * 0.4 + i * 2.1)) * (0.6 + 0.4 * hash(i, 143));
      const k = RAYS[i]!;
      if (stale(k, glow, 1)) {
        const g = sk.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, rgba(k.r, k.g, k.b, 1));
        g.addColorStop(1, rgba(k.r, k.g, k.b, 0));
        k.grad = g;
      }
      sk.save();
      sk.translate(env.sun.x, env.sun.y);
      sk.rotate(ang);
      sk.globalAlpha = clamp01(a);
      sk.fillStyle = k.grad!;
      sk.beginPath();
      sk.moveTo(0, 0);
      sk.lineTo(Math.cos(wd) * len, -Math.sin(wd) * len);
      sk.lineTo(Math.cos(wd) * len, Math.sin(wd) * len);
      sk.closePath();
      sk.fill();
      sk.restore();
    }
  }
  // The moon's glow: orange when it is low in the dusk, cold silver when high.
  const moonVis = smoothstep(-0.06, 0.08, env.moon.alt);
  const moonLow = clamp01((1 - smoothstep(0.05, 0.55, env.moon.alt)) * 0.7 + env.warmth * 0.6);
  const moonGlow = mix3(MOON_COLD, MOON_WARM, moonLow);
  const nightK = 1 - 0.75 * env.light;
  radial(sk, 3, env.moon.x, env.moon.y, 230, 1, moonGlow, 0.22 * moonVis * nightK * clear, 0.3);
  radial(sk, 4, env.moon.x, env.moon.y, 98, 1, moonGlow, 0.3 * moonVis * nightK * clear, 0.45);
  // The northern lights lift the whole northern sky.
  radial(sk, 5, 0, 150, 520, 0.34, [40, 210, 160], env.aurora * 0.22, 0.4);
  // The milky band and the stars come out as the light goes.
  const starVis = (1 - smoothstep(0.02, 0.42, env.light)) * (1 - 0.6 * smoothstep(0.45, 0.95, env.cloud));
  // Painted in slices from the third frame on (so the title's first paint comes quickly), first while it shows;
  // drawn once whole, fading in.
  const night = starVis > 0.01;
  const b = s.band;
  if (s.n > 1 && night && paintBand(b, until)) {
    if (b.readyAt !== b.readyAt) b.readyAt = f.still ? -1e9 : f.now;
    sk.globalAlpha = starVis * 0.62 * clamp01((f.now - b.readyAt) / 1.5);
    sk.drawImage(b.c, LEFT, 0);
    sk.globalAlpha = 1;
  }
  sk.globalCompositeOperation = 'source-over';

  // 2. Stars: faint and bright ones a pixel, a few with a glint.
  if (starVis > 0.01) {
    let col = -1;
    for (let i = 0; i < N_STARS; i++) {
      const x = starX[i]!, y = starY[i]!;
      if (x < f.viewL - 2 || x > f.viewR + 2 || y < f.viewT - 2) continue;
      let a = starVis * starB[i]! * (1 - smoothstep(170, 256, y));
      const mdx = x - env.moon.x, mdy = y - env.moon.y;
      const dm = Math.sqrt(mdx * mdx + mdy * mdy);
      a *= 0.25 + 0.75 * smoothstep(MOON_R * 1.1, MOON_R * 3.2, dm * (moonVis > 0 ? 1 : 99));
      if (a < 0.02) continue;
      const tw = f.reduced ? 1 : 0.62 + 0.38 * Math.sin(now * starRate[i]! + starPh[i]!);
      if (starCol[i] !== col) { col = starCol[i]!; ctx.fillStyle = STAR_COLS[col]!; }
      ctx.globalAlpha = a * tw;
      const X = snapX(x), Y = snapY(y);
      const kind = starKind[i]!;
      if (kind === 0) { ctx.globalAlpha = a * tw * 0.55; ctx.fillRect(X, Y, 1, 1); }
      else if (kind === 1) ctx.fillRect(X, Y, 1, 1);
      else {
        ctx.fillRect(X, Y, 1, 1);
        const glint = a * Math.max(0, tw - 0.55) * 1.6;
        if (glint > 0.03) {
          ctx.globalAlpha = glint;
          ctx.fillRect(X - 1, Y, 3, 1);
          ctx.fillRect(X, Y - 1, 1, 3);
          ctx.globalAlpha = glint * 0.4;
          ctx.fillRect(X - 2, Y, 5, 1);
          ctx.fillRect(X, Y - 2, 1, 5);
        }
      }
    }
    ctx.globalAlpha = 1;
    // A shooting star now and then.
    if (!f.reduced) shootingStar(ctx, f, starVis);
  }

  // 3. The northern lights: curtains of dithered ribbon, waving, added to the sky.
  if (env.aurora > 0.01) drawAurora(ctx, s, env, now, f);

  // 4. The sun.
  if (sunVis > 0.01) {
    const hot = mix3(GLOW_DAY, [255, 196, 112], clamp01(env.warmth * 1.1));
    const D = SUN_R * 2 + 2, tint = rgb(hot[0], hot[1], hot[2]), key = tint + f.planes.version;
    if (s.sunKey !== key) {
      s.sunKey = key;
      const g = f.planes.open('sun', 0, 0, D, D, Infinity)!;
      g.drawImage(s.sun, 0, 0);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = tint;
      g.fillRect(0, 0, D, D);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(s.sun, 0, 0);
    }
    f.planes.move('sun', env.sun.x - D / 2, env.sun.y - D / 2);
    f.planes.show('sun', sunVis * (1 - 0.6 * smoothstep(0.6, 1, env.cloud)));
  } else f.planes.hide('sun');

  // 5. The moon: big, cratered, its phase drifting; pale by day, gold-orange low in the dusk, silver at night.
  const spr = moonVis > 0.01 && s.n > 0 ? moonSprite(s, env.moon.phase, until) : null;
  if (spr) {
    const mx = env.moon.x + f.px * 0.6, my = env.moon.y + f.py * 0.4;
    const tint = `rgba(${moonGlow.map(c255).join()},${(0.1 + 0.42 * moonLow).toFixed(2)})`, key = tint + f.planes.version;
    if (s.moonKey !== key || s.moonShown !== spr) {
      s.moonKey = key;
      s.moonShown = spr;
      const g = f.planes.open('moon', 0, 0, MOON_D, MOON_D, Infinity)!;
      g.drawImage(spr, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = tint;
      g.fillRect(0, 0, MOON_D, MOON_D);
    }
    f.planes.move('moon', mx - MOON_D / 2, my - MOON_D / 2);
    f.planes.show('moon', moonVis * (1 - 0.62 * env.light));
    // A faint ice halo around the moon on cold winter nights.
    const ice = env.weights.winter * moonVis * (1 - env.light) * smoothstep(0.25, 0.6, env.cloud) * (1 - smoothstep(0.75, 0.95, env.cloud));
    if (ice > 0.01) {
      halo ??= paintHalo();
      ctx.globalAlpha = ice;
      ctx.drawImage(halo, Math.round(mx - halo.width / 2), Math.round(my - halo.height / 2));
    }
    ctx.globalAlpha = 1;
  } else f.planes.hide('moon');

  // 6. Clouds, lit from the sun's or the moon's side.
  if (s.n > 2) drawClouds(s, env, f, until);
  // Time left over goes to the band by day, so it is whole before night.
  if (s.n > 1 && !night && b.row < BAND_H && performance.now() < until) paintBand(b, until);
  s.n++;
}

function shootingStar(ctx: CanvasRenderingContext2D, f: Frame, vis: number): void {
  const SLOT = 7;
  const slot = Math.floor(f.now / SLOT);
  if (hash(slot, 151) > 0.32) return;
  const age = f.now - slot * SLOT - hash(slot, 152) * 5;
  const DUR = 0.9;
  if (age < 0 || age > DUR) return;
  const x0 = f.viewL + hash(slot, 153) * (f.viewR - f.viewL), y0 = f.viewT + 16 + hash(slot, 154) * 90;
  const dir = hash(slot, 155) < 0.7 ? -1 : 1;
  const vx = dir * 150, vy = 62;
  const hx = x0 + vx * age, hy = y0 + vy * age;
  const len = 0.2 * Math.min(1, age * 4);
  const a = vis * Math.sin((Math.PI * age) / DUR);
  // Its tail, a pixel at a time, fading.
  ctx.fillStyle = '#e8f0ff';
  const steps = Math.max(1, Math.round(Math.abs(vx) * len));
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    ctx.globalAlpha = a * (1 - u) * 0.9;
    ctx.fillRect(Math.round(hx - vx * len * u), Math.round(hy - vy * len * u), 1, 1);
  }
  ctx.globalAlpha = a;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(hx), Math.round(hy), 1, 1);
  ctx.globalAlpha = 1;
}

function drawAurora(ctx: CanvasRenderingContext2D, s: State, env: Env, now: number, f: Frame): void {
  ctx.globalCompositeOperation = 'lighter';
  const t = now;
  for (let ci = 0; ci < CURTAINS.length; ci++) {
    const c = CURTAINS[ci]!;
    const x0 = Math.max(c.x0, Math.floor(f.viewL / 2) * 2 - 2), x1 = Math.min(c.x1, f.viewR + 2);
    const span = c.x1 - c.x0;
    for (let x = x0; x < x1; x += 2) {
      const u = (x - c.x0) / span;
      const edge = smoothstep(0, 0.16, u) * smoothstep(1, 0.84, u);
      const p = x * 0.016 + t * 0.11 * c.sp + c.ph;
      const fold3 = Math.sin(x * 0.075 + t * 0.23 * c.sp + c.ph);
      const yb = c.y + 9 * Math.sin(p) + 5 * Math.sin(x * 0.043 - t * 0.19 * c.sp + c.ph) + 4 * fold3 * fold3 * fold3 + 0.03 * x;
      const fold = 0.5 + 0.5 * Math.sin(x * 0.055 + t * 0.29 * c.sp + 3 * Math.sin(x * 0.009 + t * 0.045 + c.ph));
      const rays = 0.7 + 0.3 * Math.sin(x * 0.61 + t * 0.85 + 2 * Math.sin(x * 0.13 + c.ph));
      const h = c.h * (0.6 + 0.4 * Math.sin(x * 0.021 + t * 0.15 + c.ph)) * (0.75 + 0.25 * rays);
      // Calmer over the logo and the menu on the left.
      const calm = f.tall ? 1 : 0.55 + 0.45 * smoothstep(-300, -120, x);
      const a = env.aurora * c.a * 1.5 * edge * calm * (0.3 + 0.7 * fold * fold) * rays;
      if (a < 0.015) continue;
      ctx.globalAlpha = Math.min(1, a);
      // Its height is left between pixels, so the curtains wave instead of stepping.
      ctx.drawImage(s.aurora[c.v]!, ((x >> 1) & 7), 0, 1, AUR_H, x, yb - h, 2, h);
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawClouds(s: State, env: Env, f: Frame, until: number): void {
  const a = s.clouds;
  // The atlas is shaded in slices (all at once for a still frame), then fades in.
  if (!buildClouds(a, until)) return;
  if (a.readyAt < 0) a.readyAt = f.still ? -1e9 : f.now;
  const fade = clamp01((f.now - a.readyAt) / 1.5);
  // A layer is painted again when it has slid far, and otherwise every few frames, a different one each time.
  const due = CLOUD_LAYERS.map((l) => f.still || l.version !== f.planes.version || s.n >= l.due || Math.abs(env.t * l.v - l.at) > CLOUD_RUN);
  if (due.includes(true)) paintClouds(s, env, f, due);
  CLOUD_LAYERS.forEach((l, i) => {
    const name = `cloud${i}` as PlaneName;
    f.planes.move(name, env.t * l.v - l.at + f.px * l.depth, f.py * l.depth * 0.5);
    f.planes.show(name, fade);
  });
}

/** The lowest a cloud reaches, native px. */
const CLOUD_Y1 = 262;

function paintClouds(s: State, env: Env, f: Frame, due: readonly boolean[]): void {
  const a = s.clouds;
  mixLook(cloudCols, CLOUD, env);
  weatherTint(cloudCols, env, null);
  // Moonlit rims under the aurora go a little green.
  cloudCols[7]! += env.aurora * 14; cloudCols[10]! += env.aurora * 30; cloudCols[11]! += env.aurora * 10;
  // A high moon silvers the clouds' edges at night.
  const moonlit = smoothstep(0, 0.3, env.moon.alt) * (1 - smoothstep(0.1, 0.5, env.light)) * (1 - env.warmth);
  for (let i = 0; i < 3; i++) {
    cloudCols[9 + i]! += moonlit * ([150, 160, 196][i]! - cloudCols[9 + i]!) * 0.7;
    cloudCols[6 + i]! += moonlit * ([62, 68, 98][i]! - cloudCols[6 + i]!) * 0.5;
  }
  tintClouds(a, cloudCols);
  // Where the light comes from: the sun while it is up, else the moon (while it is up); it slides from one to the
  // other over a few scene seconds around sunrise, sunset, moonrise and moonset.
  const toMoon = (1 - smoothstep(-0.16, 0.06, env.sun.alt)) * smoothstep(-0.08, 0.08, env.moon.alt);
  const lightX = env.sun.x + (env.moon.x - env.sun.x) * toMoon;
  const span = SW + 300;
  CLOUD_LAYERS.forEach((l, layer) => {
    if (!due[layer]) return;
    l.at = Math.round(env.t * l.v);
    l.due = s.n + CLOUD_EVERY + layer * 4 * Number(l.version !== f.planes.version);
    l.version = f.planes.version;
    const ctx = f.planes.open(`cloud${layer}` as PlaneName, -Infinity, -Infinity, Infinity, CLOUD_Y1, MARGIN + CLOUD_RUN);
    if (!ctx) return;
    for (const c of CLOUDS) {
      if (c.layer !== layer) continue;
      const vis = smoothstep(c.thr, c.thr + 0.16, env.cloud);
      if (vis < 0.01) continue;
      const base = a.sprites[c.sp * 2]!;
      const x = Math.round(LEFT - 150 + ((((c.x0 + l.at) % span) + span) % span)), y = Math.round(c.y);
      if (x > f.viewR + 40 || x + base.w < f.viewL - 40) continue;
      const wR = smoothstep(-36, 36, lightX - (x + base.w / 2));
      for (let side = 0; side < 2; side++) {
        const w = side ? wR : 1 - wR;
        if (w < 0.02) continue;
        const sp = a.sprites[c.sp * 2 + side]!;
        ctx.globalAlpha = vis * l.alpha * (w > 0.98 ? 1 : w);
        ctx.drawImage(a.tinted, sp.ax, sp.ay, sp.w, sp.h, x, y, sp.w, sp.h);
      }
    }
  });
}
