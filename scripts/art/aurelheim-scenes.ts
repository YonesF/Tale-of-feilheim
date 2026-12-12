/**
 * Realm II — Aurelheim's parallax backdrops (T-050, D-041), lit from the upper right like every Aurelheim sprite:
 *   - aurelheim-sky.png     the sky, the sun in view and banks of sunlit cumulus
 *   - aurelheim-far.png     a hazy back range, six snow peaks, forested foothills, the river and the Sun Cathedral on its
 *                           limestone cliff, with two waterfalls
 *   - aurelheim-mid.png     farmland hills, wheat terraces, two windmills, the aqueduct, the gazebo, cottages and woodland
 *   - aurelheim-palace.png  the Royal Palace that rises over the Crown's Approach (Areas IV & V)
 * Everything keeps the place it had before T-050. The three wide layers repeat as the camera scrolls, so they are
 * painted through `Wrap`: a shape that crosses x = 960 carries on at x = 0, and no seam can cut it.
 */
import { Pixmap, bayer, mix, rng, withAlpha, type Color } from '../lib/pixmap.ts';
import { A } from './aurelheim-palette.ts';
import { CLOTH } from './aurelheim-paint.ts';

export const AU_W = 960;
export const AU_H = 270;

/** The sun's centre in the sky layer: in view from the first screen (the sky scrolls at 0.03 of the camera). */
export const AU_SUN = { x: 340, y: 62 } as const;

/** A canvas that wraps horizontally, so every wide layer tiles without a seam. */
class Wrap extends Pixmap {
  private wx(x: number): number {
    return ((Math.round(x) % this.w) + this.w) % this.w;
  }
  override get(x: number, y: number): Color {
    return super.get(this.wx(x), y);
  }
  override set(x: number, y: number, c: Color): void {
    super.set(this.wx(x), y, c);
  }
  override put(x: number, y: number, c: Color): void {
    super.put(this.wx(x), Math.round(y), c);
  }
}

/** The shortest signed distance from `a` to `x` around the 960 px loop. */
function wdx(x: number, a: number): number {
  return ((((x - a) % AU_W) + AU_W * 1.5) % AU_W) - AU_W / 2;
}

/** Smooth periodic low-frequency curve: whole-number frequencies, so it repeats exactly every 960 px. */
function smoothWave(x: number, harmonics: ReadonlyArray<readonly [number, number, number]>): number {
  const a = (x / AU_W) * Math.PI * 2;
  let sum = 0;
  for (const [freq, amp, phase] of harmonics) sum += Math.sin(a * freq + phase) * amp;
  return sum;
}

/** Smooth 1-D noise in -1..1 that repeats every 960 px: eased steps between random values `step` px apart. */
function loopNoise(seed: number, step: number): (x: number) => number {
  const n = Math.round(AU_W / step);
  const r = rng(seed);
  const v = Array.from({ length: n }, () => r() * 2 - 1);
  return (x: number) => {
    const f = (((x / step) % n) + n) % n;
    const i = Math.floor(f);
    const t = f - i;
    return v[i] + (v[(i + 1) % n] - v[i]) * t * t * (3 - 2 * t);
  };
}

/** A small stable hash in 0..1 for an integer pair (window lights, flowers, tufts). */
function hash(a: number, b: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * A banded ramp: each colour holds as a flat band and checkers into the next only over the last `soft` part of its
 * span, so large areas read as clean steps rather than an all-over dither.
 */
function band(colors: readonly Color[], t: number, x: number, y: number, soft = 0.2): Color {
  const f = Math.max(0, Math.min(0.9999, t)) * (colors.length - 1);
  const i = Math.floor(f);
  const e = (f - i - (1 - soft)) / soft;
  return e > 0 && bayer(x, y) < e ? colors[i + 1] : colors[i];
}

/** Atmospheric haze: a colour pulled toward the pale horizon sky by `k`. */
const haze = (c: Color, k: number): Color => (k > 0 ? mix(c, A.sky4, k) : c);

/** Valley air over the bases of the far hills and peaks, in flat steps with a two-row checkered edge. */
function valleyHaze(x: number, y: number): number {
  const level = Math.max(0, Math.min(3, Math.floor((y - 188 + bayer(x, y) * 3) / 11)));
  return [0, 0.2, 0.36, 0.52][level];
}

/** Edges a painted shape in a soft outline: each empty pixel beside it takes a darker, slightly hazed neighbour. */
function rim(img: Pixmap, darken: number, toward: Color): void {
  const copy = new Pixmap(img.w, img.h);
  copy.data.set(img.data);
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      if (copy.get(x, y) & 255) continue;
      let best: Color = 0;
      let bestL = 1e9;
      for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]] as const) {
        const c = copy.get(x + dx, y + dy);
        if (!(c & 255)) continue;
        const l = ((c >>> 24) & 255) * 0.3 + ((c >>> 16) & 255) * 0.59 + ((c >>> 8) & 255) * 0.11;
        if (l < bestL) {
          bestL = l;
          best = c;
        }
      }
      if (best) img.put(x, y, withAlpha(mix(mix(best, A.ink, darken), toward, 0.25), 255));
    }
}

/** Copies `src` into `dst` at (dx, dy), overwriting where `src` is painted. */
function stamp(dst: Pixmap, src: Pixmap, dx: number, dy: number): void {
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const c = src.get(x, y);
      if (c & 255) dst.put(dx + x, dy + y, c);
    }
}

// ── 1. The sky ─────────────────────────────────────────────────────────────

const SKY: Color[] = [A.sky0, A.sky1, A.sky2, A.sky3, A.sky4, A.sky5];

/** A cumulus bank: a row of puffs over a flat base, lit from the upper right, its underside in cool shade. */
function cloudBank(img: Pixmap, cx: number, by: number, w: number, h: number, seed: number): void {
  const r = rng(seed);
  const n = Math.max(4, Math.round(w / 10));
  const puffs: Array<[number, number, number]> = [];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const bell = Math.sin(Math.PI * u);
    const rad = h * (0.62 + 0.38 * bell) * (0.85 + r() * 0.15);
    puffs.push([cx - w / 2 + u * w + (r() - 0.5) * 5, by - rad * 0.5, rad]);
  }
  for (let y = Math.floor(by - h * 1.6); y <= by; y++)
    for (let x = Math.floor(cx - w / 2 - h); x <= Math.ceil(cx + w / 2 + h); x++) {
      let light = -9;
      for (const [px, py, pr] of puffs) {
        const dx = (x + 0.5 - px) / pr;
        const dy = (y + 0.5 - py) / pr;
        if (dx * dx + dy * dy > 1) continue;
        light = Math.max(light, dx * 0.5 - dy * 0.85);
      }
      if (light === -9) continue;
      const s = light + (bayer(x, y) - 0.5) * 0.14;
      const under = by - y;
      const c = under < 1 ? A.cloud1 : under < 3 ? A.cloud2 : s > 0.62 ? A.cloud4 : s > 0.02 ? A.cloud3 : s > -0.42 ? A.cloud2 : A.cloud1;
      img.put(x, y, c);
    }
}

/** A thin high wisp: a long flat lens of translucent white. */
function cirrus(img: Pixmap, cx: number, cy: number, w: number): void {
  for (let x = Math.round(cx - w / 2); x <= cx + w / 2; x++) {
    const u = (x - cx) / (w / 2);
    const k = 1 - u * u;
    img.set(x, cy, withAlpha(A.cloud4, Math.round(70 + k * 90)));
    if (k > 0.45) img.set(x + 3, cy - 1, withAlpha(A.cloud4, Math.round(k * 80)));
  }
}

export function paintAurelheimSky(): Pixmap {
  const img = new Wrap(AU_W, AU_H);
  const { x: sx, y: sy } = AU_SUN;

  for (let y = 0; y < AU_H; y++)
    for (let x = 0; x < AU_W; x++) {
      const t = Math.pow(Math.min(1, Math.max(0, (y - 18) / 214)), 1.2);
      const base = band(SKY, t, x, y);
      // The sun's halo, in four rings that each checker into the next over a narrow edge.
      const d = Math.hypot(wdx(x, sx), (y - sy) * 1.1);
      const k = Math.max(0, 1 - d / 165) ** 1.5;
      const ring = Math.max(0, Math.min(4, Math.floor(k * 4 + (bayer(x, y) - 0.5) * 0.45)));
      img.put(x, y, ring ? mix(base, A.sun3, ring * 0.15) : base);
    }

  // The sun: a white-gold core, a warm rim and a ring of short rays.
  for (let y = sy - 13; y <= sy + 13; y++)
    for (let x = sx - 13; x <= sx + 13; x++) {
      const d = Math.hypot(x + 0.5 - sx - 0.5, y + 0.5 - sy - 0.5);
      if (d <= 10.5) img.put(x, y, d < 6.5 ? A.sun4 : d < 9 ? A.sun3 : A.sun2);
      else if (d <= 11.5) img.put(x, y, mix(A.sun2, A.sky3, 0.45));
    }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    const len = i % 2 ? 3 : 5;
    for (let k = 0; k < len; k++) img.set(sx + Math.cos(a) * (14 + k), sy + Math.sin(a) * (14 + k), withAlpha(A.sun4, 150 - k * 22));
  }

  // High wisps, then the cumulus banks (the far peaks hide everything below row ~110).
  for (const [cx, cy, w] of [[120, 30, 70], [470, 26, 90], [700, 40, 60], [880, 24, 80]] as const) cirrus(img, cx, cy, w);
  for (const [cx, by, w, h, seed] of [
    [70, 78, 92, 15, 11],
    [230, 56, 58, 10, 12],
    [440, 92, 126, 17, 13],
    [560, 58, 46, 9, 14],
    [640, 84, 70, 12, 15],
    [790, 96, 104, 16, 16],
    [915, 60, 56, 10, 17],
  ] as const)
    cloudBank(img, cx, by, w, h, seed);
  return img;
}

// ── 2. The far layer ───────────────────────────────────────────────────────

/** The six snow peaks, unmoved since before T-050: summit x, summit y, half-width at the valley floor / 1.5. */
const PEAKS: ReadonlyArray<readonly [number, number, number]> = [
  [75, 108, 120],
  [215, 86, 138],
  [350, 104, 128],
  [485, 118, 118],
  [855, 96, 130],
  [940, 114, 110],
];

/** The paler, bluer range behind them, half lost in haze. */
const BACK: ReadonlyArray<readonly [number, number, number]> = [
  [10, 128, 70],
  [150, 116, 86],
  [290, 134, 64],
  [410, 124, 80],
  [560, 106, 104],
  [690, 120, 86],
  [790, 132, 64],
  [895, 122, 80],
];

function paintPeak(img: Pixmap, px: number, py: number, hw: number, i: number, fade = 0): void {
  const reach = hw * 1.5;
  const h = 224 - py;
  const sL = h / (reach * (1.04 + (i % 2) * 0.06));
  const sR = h / (reach * (0.98 - (i % 3) * 0.04));
  const crag = loopNoise(300 + i * 7, 24);
  const fine = loopNoise(340 + i * 7, 8);
  const snowN = loopNoise(380 + i * 7, 12);
  const wob = loopNoise(420 + i * 7, 20);
  // A lower shoulder on one flank gives each peak its own profile.
  const sdx = (i % 2 ? -1 : 1) * reach * 0.42;
  const topAt = (dx: number) => {
    const edge = Math.min(1, Math.abs(dx) / 14);
    const shoulder = Math.max(0, 9 - Math.abs(dx - sdx) * 0.55);
    return py + Math.abs(dx) * (dx < 0 ? sL : sR) + (crag(px + dx) * 3.2 + fine(px + dx) * 1.1) * edge - shoulder;
  };
  for (let dx = Math.floor(-reach - 8); dx <= Math.ceil(reach + 8); dx++) {
    const top = Math.round(topAt(dx));
    if (top >= 232) continue;
    const x = px + dx;
    for (let y = Math.max(0, top); y < 232; y++) {
      const down = y - py + 5;
      // Facets: rays fanning down from the summit, each one flat plane of light or shade.
      const theta = dx / down + wob(y * 3 + px) * 0.07;
      const f = theta * 3.1;
      const facet = Math.floor(f);
      const rightFace = theta > 0;
      const nearRidge = Math.abs(f - Math.round(f));
      // Snow: a smooth cap that runs further down the sunlit side and along each ridge.
      const tongue = Math.max(0, 1 - nearRidge / 0.16) * 7;
      const snowBottom = py + h * 0.3 * (1 - Math.min(1, Math.abs(dx) / reach) * 0.55) + snowN(x) * 4.5 + (rightFace ? 4 : 0) + tongue;
      const even = (facet & 1) === 0;
      let c: Color;
      if (y < snowBottom) {
        if (rightFace) c = even ? A.mtn5 : A.mtn4;
        else c = even ? mix(A.mtn3, A.mtn4, 0.5) : A.mtn3;
      } else if (rightFace) {
        c = nearRidge < 0.06 && !even ? A.mtn4 : even ? A.mtn3 : A.mtn2;
      } else {
        c = nearRidge < 0.05 && even ? A.mtn2 : even ? A.mtn1 : A.mtn0;
      }
      // The snow's lower edge: one row of thin snow on the rock.
      if (y >= snowBottom && y < snowBottom + 1.2) c = rightFace ? A.mtn4 : A.mtn2;
      img.put(x, y, haze(c, Math.min(0.8, fade + valleyHaze(x, y) * (1 - fade))));
    }
  }
}

/** The plateau that lifts the cathedral's cliff above the foothills, centred on x = 676. */
const plateau = (x: number) => Math.exp(-((wdx(x, 676) / 118) ** 4)) * 34;
const footTop = (x: number) => Math.round(182 - plateau(x) + smoothWave(x, [[2, 10, 0.3], [5, 5, 1.4], [9, 2.2, 2.7]]));
/** The cliff's lower edge: a lens that is deepest under the cathedral and thins out along its flanks. */
const rockBottom = (x: number) => footTop(x) + 3 + Math.min(32, Math.max(0, (plateau(x) - 15) * 1.8));
/** The cliff's limestone strata: upright blocks 3..8 px wide, each with its own ledge spacing and tint. */
const STRATA = (() => {
  const start = new Int32Array(AU_W);
  const idx = new Int32Array(AU_W);
  let s = 0;
  let k = 0;
  while (s < AU_W) {
    const w = 3 + Math.floor(hash(k, 5) * 6);
    for (let x = s; x < Math.min(AU_W, s + w); x++) {
      start[x] = s;
      idx[x] = k;
    }
    s += w;
    k++;
  }
  const width = (x: number) => { let e = x; while (e + 1 < AU_W && idx[e + 1] === idx[x]) e++; return e - start[x] + 1; };
  return { start, idx, width };
})();
const ROCK_TINT: Color[] = [A.ivory3, mix(A.ivory3, A.wheat3, 0.18), mix(A.ivory3, A.mtn3, 0.22)];

const FOREST: Color[] = [mix(A.leaf1, A.sky2, 0.3), mix(A.leaf2, A.sky3, 0.28), mix(A.leaf3, A.sky3, 0.26), mix(A.leaf4, A.sky4, 0.24)];

function paintFoothills(img: Pixmap): void {
  const crownN = loopNoise(611, 6);
  for (let x = 0; x < AU_W; x++) {
    const top = footTop(x);
    const cliff = plateau(x) > 15.5;
    const rb = rockBottom(x);
    // Tree crowns: little rounded bumps along the crest (none along the cliff's grassy lip).
    const u = (x % 5) - 2;
    const bump = cliff ? 0 : Math.round(Math.sqrt(Math.max(0, 5.5 - u * u)) * (0.55 + 0.45 * (crownN(x) * 0.5 + 0.5)));
    for (let y = top - bump; y < AU_H; y++) {
      const d = y - top;
      let c: Color;
      if (cliff && d < 3) {
        c = d < 1 ? FOREST[3] : FOREST[2];
      } else if (cliff && y < rb) {
        // Limestone in upright blocks of uneven width: shade on the left of each, sun on the right, and ledges that
        // step at each block's own spacing, with ferns along a few of them.
        const k = STRATA.idx[x];
        const w = STRATA.width(x);
        const ux = (x - STRATA.start[x]) / Math.max(1, w - 1);
        const gap = 12 + Math.floor(hash(k, 8) * 7);
        const ledge = (y + Math.floor(hash(k, 3) * gap)) % gap;
        const tint = ROCK_TINT[Math.floor(hash(k, 4) * 3)];
        let r = ux >= 1 && w > 3 ? A.ivory1 : ux < 0.3 ? mix(tint, A.ivory1, 0.45) : ux > 0.7 ? mix(tint, A.ivory5, 0.5) : tint;
        if (ledge === 0 && ux > 0.15) r = mix(A.ivory1, A.ivory2, 0.5);
        else if (ledge === 1) r = ux > 0.4 ? A.ivory4 : tint;
        // The cliff darkens toward its foot, where the forest shades it.
        if (y > rb - 7 && ledge > 1) r = mix(r, A.ivory1, 0.35);
        if (ledge >= gap - 2 && ux > 0.1 && ux < 0.9 && hash(k, Math.floor((y + Math.floor(hash(k, 3) * gap)) / gap)) < 0.3) r = ledge === gap - 1 ? FOREST[2] : FOREST[3];
        if (d < 5) r = d < 4 ? mix(A.ivory1, A.ivory2, 0.5) : A.ivory2; // shade under the grassy lip
        c = haze(r, 0.16);
      } else {
        // Forest: rows of crowns, each lit on its right, with a dark line beneath.
        const dd = cliff ? y - rb + 2 : d + bump;
        const row = Math.floor(Math.max(0, dd) / 5);
        const ux = (((x + row * 3) % 5) + 5) % 5;
        const inRow = Math.max(0, dd) % 5;
        c = inRow === 4 && ux > 0 && ux < 4 ? FOREST[0] : ux >= 3 ? (dd < 2 ? FOREST[3] : FOREST[2]) : FOREST[1];
        if (cliff && y < rb + 2 && y >= rb) c = ux >= 2 ? FOREST[2] : FOREST[1];
      }
      img.put(x, y, haze(c, valleyHaze(x, y) * 0.55));
    }
  }
}

/** The winding river in the western valley, its banks of sand and grass, and glints on the water. */
function paintRiver(img: Pixmap): void {
  for (let y = 190; y < 236; y++) {
    const t = (y - 190) / 46;
    const cx = 310 + Math.sin(t * 3.8) * 32 + t * 24;
    const hw = 18 + t * 44;
    for (let x = Math.round(cx - hw) - 1; x <= Math.round(cx + hw) + 1; x++) {
      const e = Math.abs(x - cx) - hw;
      let c: Color;
      if (e > 0) c = x > cx ? mix(A.wheat3, A.ivory3, 0.4) : FOREST[2];
      else if (e > -1.5) c = A.water2;
      else c = (x * 3 + y * 7) % 23 < 3 && y % 3 === 0 ? A.water5 : y < 204 ? A.water3 : band([A.water3, A.water2], (y - 204) / 30, x, y);
      img.put(x, y, haze(c, valleyHaze(x, y) * 0.5));
    }
  }
}

/** A waterfall from the cliff's lip to its foot, ending in a cloud of spray. */
function paintFall(img: Pixmap, wx: number, ww: number): void {
  const cx = wx + ww / 2;
  const y0 = footTop(Math.round(cx)) + 1;
  const y1 = rockBottom(Math.round(cx)) + 1;
  for (let y = y0; y <= y1; y++)
    for (let x = wx; x < wx + ww; x++) {
      const e = x - wx;
      let c: Color = e === 0 ? A.water2 : e === ww - 1 ? A.water3 : (e + Math.floor((y - y0) / 4)) % 3 === 0 ? A.water5 : A.water4;
      if (y - y0 < 2) c = y === y0 ? A.water3 : A.water5;
      img.put(x, y, c);
    }
  for (const [ox, oy, r] of [[-ww * 0.4, -1, ww * 0.42], [ww * 0.42, -1, ww * 0.4], [0, -2, ww * 0.5]] as const)
    for (let y = Math.floor(y1 + oy - r); y <= y1 + oy + r; y++)
      for (let x = Math.floor(cx + ox - r); x <= cx + ox + r; x++) {
        const dx = (x + 0.5 - cx - ox) / r;
        const dy = (y + 0.5 - y1 - oy) / r;
        if (dx * dx + dy * dy > 1) continue;
        img.put(x, y, dx * 0.5 - dy * 0.8 > 0.1 ? A.cloud4 : A.water4);
      }
}

/**
 * The Sun Cathedral on the cliff (where a far copy of the palace stood before T-050): a gabled front with a rose window
 * under a great gilded dome, between two square bell towers with sky-blue banners.
 */
function paintCathedral(img: Pixmap, cx: number, baseY: number): void {
  const W = 72;
  const H = 66;
  const p = new Pixmap(W, H);
  const o = W / 2; // local x of the centre line
  const b = H - 1; // local base row
  const wall = (x0: number, x1: number, y0: number, y1: number) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const u = (x - x0) / Math.max(1, x1 - x0);
        p.put(x, y, u < 0.12 ? A.ivory1 : u < 0.34 ? A.ivory2 : u < 0.8 ? A.ivory3 : u < 0.95 ? A.ivory4 : A.ivory5);
      }
  };
  const goldDome = (x: number, y: number, rx: number, ry: number, ribs: boolean) => {
    for (let yy = Math.floor(y - ry); yy <= y; yy++)
      for (let xx = Math.floor(x - rx); xx <= Math.ceil(x + rx); xx++) {
        const nx = (xx + 0.5 - x) / rx;
        const ny = (yy + 0.5 - y) / ry;
        if (nx * nx + ny * ny > 1) continue;
        const l = nx * 0.6 - ny * 0.4;
        const rib = ribs && Math.abs(nx * 3 - Math.round(nx * 3)) < 0.16 && Math.abs(nx) < 0.9;
        const c = l > 0.62 ? A.gold6 : l > 0.32 ? A.gold5 : l > 0.02 ? A.gold4 : l > -0.3 ? A.gold3 : A.gold2;
        p.put(xx, yy, rib ? (c === A.gold6 ? A.gold5 : c === A.gold2 ? A.gold1 : A.gold2) : c);
      }
    p.hline(Math.round(x - rx), Math.round(x + rx), Math.round(y), A.gold1);
  };
  const lancet = (x: number, y: number, w: number, h: number) => {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        if (yy === y && (xx === x || xx === x + w - 1)) continue;
        p.put(xx, yy, yy < y + 2 ? CLOTH[1] : xx === x + w - 1 ? CLOTH[3] : CLOTH[2]);
      }
    p.hline(x, x + w - 1, y + h, A.ivory5);
  };

  // Bell towers, each with an open belfry, a gilded cap and a sky-blue banner.
  for (const tx of [o - 31, o + 23]) {
    wall(tx, tx + 8, b - 40, b);
    p.hline(tx - 1, tx + 9, b - 40, A.gold3);
    p.hline(tx - 1, tx + 9, b - 41, A.ivory5);
    p.hline(tx, tx + 8, b - 22, A.gold2);
    for (let yy = b - 37; yy <= b - 31; yy++)
      for (let xx = tx + 2; xx <= tx + 6; xx++) if (!(yy === b - 37 && (xx === tx + 2 || xx === tx + 6))) p.put(xx, yy, mix(A.ivory0, CLOTH[0], 0.4));
    p.put(tx + 4, b - 33, A.gold4);
    p.put(tx + 4, b - 32, A.gold2);
    goldDome(tx + 4.5, b - 42, 5.5, 7, false);
    p.vline(tx + 4, b - 53, b - 49, A.gold4);
    p.put(tx + 4, b - 54, A.gold6);
    // Banner
    for (let yy = b - 20; yy <= b - 9; yy++)
      for (let xx = tx + 2; xx <= tx + 6; xx++) {
        if (yy >= b - 10 && xx === tx + 4) continue;
        p.put(xx, yy, xx === tx + 2 ? CLOTH[1] : xx === tx + 6 ? CLOTH[4] : CLOTH[3]);
      }
    p.hline(tx + 1, tx + 7, b - 21, A.gold4);
    p.put(tx + 4, b - 16, A.gold5);
  }

  // The nave and its drum, then the dome over them.
  wall(o - 22, o + 22, b - 22, b);
  p.hline(o - 23, o + 23, b - 22, A.gold3);
  p.hline(o - 23, o + 23, b - 23, A.ivory5);
  for (const lx of [o - 19, o - 14, o + 11, o + 16]) lancet(lx, b - 17, 3, 8);
  wall(o - 12, o + 12, b - 33, b - 23);
  p.hline(o - 13, o + 13, b - 33, A.gold3);
  for (let lx = o - 10; lx <= o + 8; lx += 4) lancet(lx, b - 31, 2, 5);
  goldDome(o + 0.5, b - 34, 14, 15, true);
  // Lantern and sun finial
  wall(o - 2, o + 2, b - 53, b - 49);
  p.put(o, b - 51, A.gold5);
  p.hline(o - 3, o + 3, b - 54, A.gold3);
  p.vline(o, b - 60, b - 55, A.gold4);
  p.disc(o, b - 59, 1.6, A.gold5);
  p.put(o + 1, b - 60, A.gold6);

  // The gabled front: a triangle edged in gold, a rose window, a gilded door and steps.
  for (let dy = 0; dy < 12; dy++) {
    const hw = Math.round(2 + dy * 0.95);
    const y = b - 32 + dy;
    for (let x = o - hw; x <= o + hw; x++) p.put(x, y, x - o > hw * 0.35 ? A.ivory4 : x - o < -hw * 0.55 ? A.ivory2 : A.ivory3);
    p.put(o - hw, y, A.gold2);
    p.put(o + hw, y, A.gold4);
  }
  for (let y = b - 30; y <= b - 20; y++)
    for (let x = o - 6; x <= o + 6; x++) {
      const d = Math.hypot(x - o, y - (b - 25));
      if (d <= 5.2) p.put(x, y, d > 4.2 ? A.gold3 : d < 1.3 ? A.gold5 : (Math.round(Math.atan2(y - b + 25, x - o) * 2.55) & 1) ? CLOTH[2] : CLOTH[4]);
    }
  for (let y = b - 10; y <= b - 1; y++)
    for (let x = o - 4; x <= o + 4; x++) {
      if (y === b - 10 && Math.abs(x - o) > 2) continue;
      const edge = Math.abs(x - o) === 4 || (y === b - 10 && Math.abs(x - o) <= 2);
      p.put(x, y, edge ? A.gold3 : x === o ? A.wood0 : x > o ? A.wood2 : A.wood1);
    }
  p.hline(o - 7, o + 7, b, A.ivory4);
  p.hline(o - 6, o + 6, b - 1 + 0, A.ivory4);

  rim(p, 0.25, A.sky3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = p.get(x, y);
      if (c & 255) p.put(x, y, haze(c, 0.12));
    }
  stamp(img, p, Math.round(cx - o), baseY - b);
}

export function paintAurelheimFar(): Pixmap {
  const img = new Wrap(AU_W, AU_H);
  // The hazy back range, then the six peaks, each lowest first, so the tallest stand in front.
  BACK.forEach(([px, py, hw], i) => paintPeak(img, px, py, hw, i + 6, 0.5));
  [...PEAKS.map((p, i) => [...p, i] as const)].sort((a, b) => b[1] - a[1]).forEach(([px, py, hw, i]) => paintPeak(img, px, py, hw, i));
  paintFoothills(img);
  paintRiver(img);
  paintFall(img, 580, 7);
  paintFall(img, 760, 11);
  paintCathedral(img, 676, footTop(676) + 2);
  return img;
}

// ── 3. The mid layer ───────────────────────────────────────────────────────

const backY = (x: number) => Math.round(196 + smoothWave(x, [[2, 9, 0.7], [4, 4, 2.2]]));
const hillY = (x: number) => Math.round(212 + smoothWave(x, [[3, 8, 1.1], [6, 3.2, 0.2]]));

/** The far hill line: a patchwork of fields and hedgerows, with small clumps of trees along its crest. */
function paintFarmland(img: Pixmap): void {
  const FIELDS: Color[] = [A.leaf4, mix(A.leaf4, A.wheat2, 0.38), A.leaf3, mix(A.leaf5, A.sky4, 0.12), mix(A.leaf3, A.leaf4, 0.5)];
  const rows = [0, 4, 10, 18, 28, 60];
  for (let x = 0; x < AU_W; x++) {
    const top = backY(x);
    for (let y = top; y < AU_H; y++) {
      const d = y - top;
      const row = rows.findIndex((r, i) => d >= r && d < rows[i + 1]);
      if (d < 1) {
        img.put(x, y, mix(A.leaf5, A.sky4, 0.2));
        continue;
      }
      if (row >= 0 && d === rows[row] && row > 0) {
        img.put(x, y, A.leaf2); // hedgerow
        continue;
      }
      // Each row is cut into fields at slanting hedges; every field has its own crop colour.
      const span = 30 + row * 12;
      const shifted = x + d * 0.6 + row * 17;
      const field = Math.floor(((shifted % AU_W) + AU_W) % AU_W / span);
      const fx = (((shifted % AU_W) + AU_W) % AU_W) - field * span;
      const c = fx < 1 ? A.leaf2 : FIELDS[Math.floor(hash(field, row) * FIELDS.length)];
      img.put(x, y, haze(c, 0.14));
    }
  }
  // Tree clumps on the crest and along the hedgerows
  for (let i = 0; i < 38; i++) {
    const x = Math.round(hash(i, 91) * AU_W);
    const along = hash(i, 92) < 0.55 ? 0 : rows[1 + Math.floor(hash(i, 93) * 3)];
    const y = backY(x) + along;
    const r = 2 + Math.round(hash(i, 94) * 2);
    for (let k = 0; k < 2 + (r > 3 ? 1 : 0); k++) {
      const ox = x + (k - 1) * (r + 1);
      for (let yy = y - r * 2; yy <= y; yy++)
        for (let xx = ox - r; xx <= ox + r; xx++) {
          const nx = (xx + 0.5 - ox) / r;
          const ny = (yy + 0.5 - (y - r)) / r;
          if (nx * nx + ny * ny > 1) continue;
          const l = nx * 0.55 - ny * 0.6;
          img.put(xx, yy, haze(l > 0.35 ? A.leaf4 : l > -0.2 ? A.leaf3 : A.leaf2, 0.14));
        }
    }
  }
}

/** The stone aqueduct across the valley (x 344..504): a deck with a cornice on eight round arches. */
function paintAqueduct(img: Pixmap): void {
  const x0 = 344;
  const x1 = 503;
  const top = 180;
  // Deck: cornice, frieze, the water channel's glint and a shadow under the string course.
  for (let x = x0 - 1; x <= x1 + 1; x++) {
    img.put(x, top - 1, A.ivory5);
    img.put(x, top, A.ivory4);
    img.put(x, top + 1, (x - x0) % 4 === 0 ? A.ivory2 : A.ivory3);
    img.put(x, top + 2, A.ivory3);
    img.put(x, top + 3, A.ivory1);
  }
  for (let x = x0 + 3; x <= x1 - 3; x += 9) img.put(x, top - 2, A.water4);
  // Arches: piers lit on their right, spandrels over round arches with a shaded soffit and a keystone.
  for (let px = x0; px < x1; px += 20) {
    for (let y = top + 4; y <= top + 46; y++) {
      for (let x = px; x < px + 5; x++) img.put(x, y, x === px ? A.ivory1 : x === px + 4 ? A.ivory4 : A.ivory3);
      if ((y - top) % 7 === 0) img.put(px + 2, y, A.ivory2);
    }
    img.hline(px - 1, px + 5, top + 46, A.ivory2); // footing
    img.hline(px - 1, px + 5, top + 12, A.ivory4); // impost
    if (px + 20 > x1) continue;
    for (let ax = 5; ax < 20; ax++) {
      const u = (ax - 12) / 7.5;
      const archH = Math.round((1 - Math.sqrt(Math.max(0, 1 - u * u))) * 7) + 4;
      for (let y = top + 4; y < top + 4 + archH; y++) img.put(px + ax, y, y === top + 4 ? A.ivory4 : A.ivory3);
      img.put(px + ax, top + 4 + archH, A.ivory1); // soffit shade
    }
    img.put(px + 12, top + 4, A.ivory5);
    img.put(px + 12, top + 5, A.ivory4);
  }
}

function paintMeadow(img: Pixmap): void {
  const GRASS: Color[] = [A.leaf5, A.leaf4, A.leaf3, A.leaf2];
  for (let x = 0; x < AU_W; x++) {
    const top = hillY(x);
    const wheatDepth = Math.max(Math.exp(-((wdx(x, 148) / 86) ** 2)), Math.exp(-((wdx(x, 825) / 76) ** 2))) * 22;
    for (let y = top; y < AU_H; y++) {
      const d = y - top;
      let c: Color;
      if (wheatDepth > 4 && d < wheatDepth) {
        // Wheat in rows that follow the slope: lit ears on top, deeper gold below, a hedge at the field's foot.
        const inRow = d % 3;
        const ear = inRow === 0 && (x + Math.floor(d / 3) * 2) % 3 === 0;
        if (d >= wheatDepth - 1) c = A.leaf2;
        else if (d < 1) c = A.wheat3;
        else c = ear ? A.wheat3 : inRow === 2 ? A.wheat1 : d > wheatDepth * 0.65 ? A.wheat1 : A.wheat2;
      } else {
        c = d < 1 ? A.leaf6 : band(GRASS, d / 34, x, y, 0.15);
        // Wildflowers dotted through the upper meadow
        if (d > 2 && d < 16 && hash(x, y) < 0.012) c = [A.ivory5, A.blossom3, A.gold5][Math.floor(hash(y, x) * 3)];
      }
      img.put(x, y, c);
    }
  }
}

/** A windmill: a tapering stone tower, a terracotta cap and four latticed sails. */
function paintWindmill(img: Pixmap, cx: number, baseY: number): void {
  for (let y = 0; y < 32; y++) {
    const hw = 4 + Math.floor((y / 32) * 4);
    for (let x = cx - hw; x <= cx + hw; x++) {
      const u = (x - (cx - hw)) / (2 * hw);
      let c = u < 0.12 ? A.ivory1 : u < 0.38 ? A.ivory2 : u < 0.82 ? A.ivory3 : A.ivory4;
      if (y % 6 === 5 && u > 0.12 && u < 0.82) c = A.ivory2;
      img.put(x, baseY - 32 + y, c);
    }
  }
  for (let y = baseY - 8; y < baseY; y++) for (let x = cx - 2; x <= cx + 1; x++) img.put(x, y, x === cx + 1 ? A.wood2 : A.wood1);
  img.hline(cx - 2, cx + 1, baseY - 9, A.wood0);
  img.put(cx + 1, baseY - 20, A.gold5);
  img.put(cx + 2, baseY - 20, A.wood1);
  for (let y = 0; y < 9; y++) {
    const hw = Math.round((y / 8) * 6);
    for (let x = cx - hw; x <= cx + hw; x++) img.put(x, baseY - 41 + y, x > cx + hw * 0.2 ? A.roof3 : x < cx - hw * 0.5 ? A.roof1 : A.roof2);
  }
  img.hline(cx - 6, cx + 6, baseY - 33, A.roof0);
  // Sails: a frame of timber around canvas panels, one per arm, on the diagonals.
  const hx = cx + 0.5;
  const hy = baseY - 31.5;
  for (let y = Math.floor(hy - 17); y <= hy + 17; y++)
    for (let x = Math.floor(hx - 17); x <= hx + 17; x++) {
      for (const [ax, ay] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
        const along = ((x + 0.5 - hx) * ax + (y + 0.5 - hy) * ay) / Math.SQRT2;
        const across = ((x + 0.5 - hx) * ay - (y + 0.5 - hy) * ax) / Math.SQRT2;
        if (along < 0 || along > 16.5) continue;
        if (Math.abs(across) < 0.75) img.put(x, y, A.wood1);
        else if (across >= 0.75 && across <= 4.2 && along >= 3) {
          const frame = across > 3.4 || along < 3.8 || along > 15.7;
          const lath = Math.abs(along - Math.round(along / 3) * 3) < 0.5;
          img.put(x, y, frame || lath ? A.wood2 : ay < 0 ? A.ivory5 : A.ivory4);
        }
      }
    }
  img.put(cx, baseY - 32, A.wood0);
  img.put(cx + 1, baseY - 32, A.gold4);
}

/** The royal garden gazebo: a gilded dome on four columns over a stone step. */
function paintGazebo(img: Pixmap, cx: number, gy: number): void {
  img.hline(cx - 11, cx + 11, gy - 1, A.ivory4);
  img.hline(cx - 11, cx + 11, gy, A.ivory2);
  for (const px of [cx - 9, cx - 4, cx + 3, cx + 8]) {
    for (let y = gy - 13; y < gy - 1; y++) {
      img.put(px, y, A.ivory3);
      img.put(px + 1, y, A.ivory5);
    }
  }
  for (let y = gy - 13; y < gy - 9; y++) for (let x = cx - 8; x <= cx + 8; x++) if (!(x >= cx - 9 && x <= cx + 9 && y > gy - 12)) img.put(x, y, mix(A.ivory1, A.leaf2, 0.4));
  img.hline(cx - 11, cx + 11, gy - 14, A.ivory4);
  img.hline(cx - 11, cx + 11, gy - 15, A.gold3);
  for (let dy = 0; dy < 9; dy++) {
    const k = Math.sqrt(Math.max(0, 1 - ((9 - dy) / 9) ** 2));
    const hw = Math.round(10 * k);
    for (let x = cx - hw; x <= cx + hw; x++) {
      const l = (x - cx) / 10 * 0.6 + (1 - dy / 9) * 0.4;
      img.put(x, gy - 24 + dy, l > 0.55 ? A.gold5 : l > 0.2 ? A.gold4 : l > -0.15 ? A.gold3 : A.gold2);
    }
  }
  img.vline(cx, gy - 28, gy - 24, A.gold4);
  img.put(cx, gy - 29, A.gold6);
}

/** A cottage: timber-framed ivory walls, a terracotta roof lit on its right half, shuttered windows, a chimney. */
function paintCottage(img: Pixmap, hx: number, hw: number, hh: number, gy: number, i: number): void {
  for (let y = gy - hh; y < gy; y++)
    for (let x = hx; x < hx + hw; x++) {
      const u = (x - hx) / (hw - 1);
      img.put(x, y, u < 0.1 ? A.ivory1 : u < 0.25 ? A.ivory2 : u > 0.88 ? A.ivory4 : A.ivory3);
    }
  const mid = gy - Math.floor(hh / 2);
  img.hline(hx, hx + hw - 1, mid, A.wood1);
  img.hline(hx, hx + hw - 1, gy - hh, A.wood1);
  img.vline(hx, gy - hh, gy - 1, A.wood1);
  img.vline(hx + hw - 1, gy - hh, gy - 1, A.wood2);
  img.line(hx + 1, mid - 1, hx + 4, gy - hh + 1, A.wood2);
  const win = (x: number, y: number) => {
    img.rect(x, y, 3, 3, A.gold5);
    img.put(x, y, A.gold4);
    img.put(x + 1, y + 1, A.wood1);
    img.put(x - 1, y + 1, CLOTH[2]);
    img.put(x + 3, y + 1, CLOTH[2]);
  };
  win(hx + hw - 7, gy - hh + 3);
  if (hw > 18) win(hx + 5, gy - hh + 3);
  // Door on the lower storey
  const dx = hx + 4 + (i % 2) * (hw - 10);
  img.rect(dx, gy - 5, 3, 5, A.wood1);
  img.vline(dx + 2, gy - 5, gy - 1, A.wood2);
  // Roof
  const rh = Math.round(hw * 0.46);
  const c = hx + Math.floor(hw / 2);
  for (let dy = 0; dy < rh; dy++) {
    const rw = Math.round(((dy + 1) / rh) * (hw / 2 + 2));
    const y = gy - hh - rh + dy;
    for (let x = c - rw; x <= c + rw; x++) {
      let col = x > c ? A.roof3 : A.roof2;
      if (dy % 3 === 2 && (x + dy) % 4 !== 0) col = x > c ? A.roof2 : A.roof1;
      if (x === c - rw) col = A.roof1;
      img.put(x, y, col);
    }
  }
  img.hline(c - Math.round(hw / 2 + 2), c + Math.round(hw / 2 + 2), gy - hh, A.roof0);
  img.put(c, gy - hh - rh, A.roof3);
  if (i % 2 === 0) {
    const chx = c + Math.round(hw * 0.22);
    img.rect(chx, gy - hh - rh, 3, 4, A.ivory2);
    img.put(chx + 2, gy - hh - rh, A.ivory4);
    img.hline(chx - 1, chx + 3, gy - hh - rh - 1, A.ivory1);
  }
}

/** A woodland tree: a lit canopy of round clusters (oak or cherry) or a tiered pine, with a shadow on the grass. */
function paintBgTree(img: Pixmap, cx: number, baseY: number, r: number, kind: 'oak' | 'cherry' | 'pine'): void {
  for (let x = cx - r; x <= cx + r; x++)
    for (const y of [baseY - 1, baseY]) {
      if (Math.abs(x - cx) > r * (y === baseY ? 0.8 : 1)) continue;
      img.put(x, y, mix(img.get(x, y) || A.leaf3, A.leaf1, 0.45));
    }
  if (kind === 'pine') {
    img.rect(cx - 1, baseY - Math.round(r * 0.6), 3, Math.round(r * 0.6), A.wood1);
    img.vline(cx + 1, baseY - Math.round(r * 0.6), baseY - 1, A.wood2);
    for (let tier = 0; tier < 3; tier++) {
      const ty = baseY - Math.round(r * (0.5 + tier * 0.55));
      const th = Math.round(r * 0.9);
      const tw = Math.round(r * (0.75 - tier * 0.16));
      for (let dy = 0; dy <= th; dy++) {
        const hw = Math.round((dy / th) * tw);
        for (let x = cx - hw; x <= cx + hw; x++) {
          const u = hw ? (x - cx) / hw : 0;
          img.put(x, ty - th + dy, dy === th ? A.leaf0 : u > 0.45 ? A.leaf3 : u >= 0 ? A.leaf2 : u < -0.7 ? A.leaf0 : A.leaf1);
        }
      }
    }
    img.put(cx, baseY - Math.round(r * 1.6) - Math.round(r * 0.9) + 0, A.leaf3);
    return;
  }
  img.rect(cx - 1, baseY - r, 3, r, A.wood1);
  img.vline(cx + 1, baseY - r, baseY - 1, A.wood2);
  img.put(cx - 2, baseY - 1, A.wood1);
  img.put(cx + 2, baseY - 1, A.wood1);
  const tones = kind === 'cherry' ? [A.blossom0, A.blossom1, A.blossom2, A.blossom3, A.blossom4] : [A.leaf1, A.leaf2, A.leaf3, A.leaf4, A.leaf5];
  const puffs = [
    [-r * 0.62, -r * 0.98, r * 0.62],
    [r * 0.62, -r * 0.95, r * 0.58],
    [0, -r * 0.82, r * 0.66],
    [-r * 0.3, -r * 1.38, r * 0.6],
    [r * 0.28, -r * 1.42, r * 0.62],
  ];
  // Paint into a scratch canvas first, so the canopy can be shaded as one mass and edged in its darkest tone.
  const S = Math.ceil(r * 2.4) + 4;
  const p = new Pixmap(S * 2, S * 2);
  for (const [ox, oy, pr] of puffs)
    for (let y = Math.floor(oy - pr); y <= Math.ceil(oy + pr); y++)
      for (let x = Math.floor(ox - pr); x <= Math.ceil(ox + pr); x++) {
        const nx = (x + 0.5 - ox) / pr;
        const ny = (y + 0.5 - oy) / pr;
        if (nx * nx + ny * ny > 1) continue;
        const l = nx * 0.5 - ny * 0.7 + (oy < -r * 1.2 ? 0.25 : 0) + (ox > 0 ? 0.12 : 0) + (bayer(x, y) - 0.5) * 0.12;
        p.put(S + x, S + y, l > 0.78 ? tones[4] : l > 0.42 ? tones[3] : l > 0.02 ? tones[2] : tones[1]);
      }
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const c = p.get(x, y);
      if (!(c & 255)) continue;
      const below = !(p.get(x, y + 1) & 255) || !(p.get(x - 1, y) & 255);
      img.put(cx - S + x, baseY - S + y, below && c !== tones[4] ? tones[0] : c);
    }
}

export function paintAurelheimMid(): Pixmap {
  const img = new Wrap(AU_W, AU_H);
  paintFarmland(img);
  paintAqueduct(img);
  paintMeadow(img);
  paintWindmill(img, 184, hillY(184) + 3);
  paintWindmill(img, 842, hillY(842) + 3);
  paintGazebo(img, 540, hillY(540) + 1);
  ([[592, 18, 16], [612, 22, 22], [636, 16, 15], [654, 24, 20], [680, 18, 17]] as const).forEach(([hx, hw, hh], i) =>
    paintCottage(img, hx, hw, hh, hillY(hx + Math.floor(hw / 2)) + 3, i),
  );
  const trees: Array<[number, number, 'oak' | 'cherry' | 'pine']> = [
    [26, 12, 'pine'], [42, 11, 'oak'], [68, 9, 'cherry'],
    [252, 12, 'pine'], [270, 12, 'oak'], [298, 10, 'cherry'], [326, 13, 'oak'],
    [486, 10, 'cherry'], [512, 12, 'oak'], [568, 11, 'cherry'],
    [714, 13, 'pine'], [732, 12, 'oak'], [754, 10, 'cherry'],
    [914, 13, 'pine'], [934, 12, 'oak'],
  ];
  for (const [tx, tr, kind] of trees) paintBgTree(img, tx, hillY(tx) + 4, tr, kind);
  return img;
}

// ── 4. The Royal Palace (Areas IV & V) ─────────────────────────────────────

/** Gold by light: -1 (deep shade) .. 1 (full sun). */
const goldAt = (l: number): Color => (l > 0.72 ? A.gold6 : l > 0.4 ? A.gold5 : l > 0.08 ? A.gold4 : l > -0.28 ? A.gold3 : l > -0.62 ? A.gold2 : A.gold1);
/** Ivory by position across a lit-from-the-right face (0 = left edge, 1 = right edge). */
const ivoryAt = (u: number): Color => (u < 0.07 ? A.ivory1 : u < 0.3 ? A.ivory2 : u < 0.78 ? A.ivory3 : u < 0.93 ? A.ivory4 : A.ivory5);
const darker = (c: Color): Color => {
  const ramp = [A.ivory0, A.ivory1, A.ivory2, A.ivory3, A.ivory4, A.ivory5];
  const i = ramp.indexOf(c);
  return i > 0 ? ramp[i - 1] : c;
};

export function paintAurelheimPalace(): Pixmap {
  const img = new Pixmap(480, 224);
  const scale = 1.46;
  const cx = 240;
  const baseY = 218;
  const S = (v: number) => Math.max(1, Math.round(v * scale));
  const Ss = (v: number) => Math.round(v * scale);

  /** A stone face: shaded across, with faint coursed joints every six rows. */
  const face = (x: number, y: number, w: number, h: number, light = 0) => {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        const u = Math.min(1, (xx - x) / Math.max(1, w - 1) + light);
        let c = ivoryAt(u);
        const row = Math.floor((yy - y) / 6);
        const joint = (yy - y) % 6 === 5 || ((xx - x + (row & 1) * 6) % 12 === 0 && (yy - y) % 6 !== 0);
        if (joint && u > 0.07 && u < 0.93) c = darker(c);
        img.put(xx, yy, c);
      }
  };

  /** A gilded moulding: shade below, gold, a sunlit lip on the right. */
  const moulding = (x0: number, x1: number, y: number) => {
    for (let x = x0; x <= x1; x++) {
      img.put(x, y - 1, A.ivory5);
      img.put(x, y, (x - x0) / Math.max(1, x1 - x0) > 0.7 ? A.gold5 : A.gold3);
      img.put(x, y + 1, A.gold1);
    }
  };

  const spire = (x: number, y: number, hw: number, h: number) => {
    for (let dy = 0; dy <= h; dy++) {
      const t = dy / Math.max(1, h);
      const w = Math.max(0, Math.round(t * hw));
      for (let xx = x - w; xx <= x + w; xx++) {
        const u = w === 0 ? 0.3 : (xx - x) / w;
        let l = u * 0.9 + 0.1;
        // Scalloped slate courses every four rows, staggered
        if (dy > 3 && dy % 4 === 0 && ((xx + (dy >> 2)) & 1) === 0) l -= 0.4;
        img.put(xx, y - h + dy, goldAt(l));
      }
    }
    img.hline(x - hw - 1, x + hw + 1, y, A.gold2);
    img.hline(x, x + hw + 1, y, A.gold4);
    img.hline(x - hw, x + hw, y + 1, A.gold1);
    img.vline(x, y - h - S(5), y - h, A.gold4);
    img.disc(x, y - h - S(3), 1.2, A.gold5);
    img.put(x, y - h - S(6), A.gold6);
    // Sky-blue pennant
    const py = y - h - S(5);
    img.hline(x + 1, x + S(5), py, CLOTH[3]);
    img.hline(x + 1, x + S(4), py + 1, CLOTH[2]);
    img.put(x + S(5), py + 1, CLOTH[4]);
  };

  const dome = (x: number, y: number, rx: number, ry: number) => {
    for (let dy = 0; dy <= ry; dy++)
      for (let xx = Math.floor(x - rx); xx <= Math.ceil(x + rx); xx++) {
        const nx = (xx + 0.5 - x) / rx;
        const ny = (y - ry + dy + 0.5 - y) / ry;
        if (nx * nx + ny * ny > 1) continue;
        const l = nx * 0.62 - ny * 0.42 - 0.15;
        const rib = Math.abs(nx * 4 - Math.round(nx * 4)) < 0.13 * Math.sqrt(1 - Math.min(0.95, ny * ny)) + 0.06;
        img.put(xx, y - ry + dy, goldAt(rib ? l - 0.45 : l));
      }
    img.hline(x - rx - 1, x + rx + 1, y, A.gold2);
    img.hline(x - rx, x + rx, y + 1, A.gold1);
    // Lantern
    const lw = S(3);
    face(x - lw, y - ry - S(5), lw * 2 + 1, S(5));
    img.put(x, y - ry - S(3), A.gold5);
    img.hline(x - lw - 1, x + lw + 1, y - ry - S(5), A.gold3);
    img.vline(x, y - ry - S(9), y - ry - S(5), A.gold4);
    img.disc(x, y - ry - S(8), 1.6, A.gold5);
    img.put(x + 1, y - ry - S(8) - 1, A.gold6);
  };

  /** An arched window: an ivory reveal, glass shaded deep at the head, a gold sill. Lit ones glow sun-gold. */
  const archedWindow = (wx: number, wy: number, w: number, h: number, lit = false) => {
    const r = w / 2;
    const mid = wx + r;
    for (let y = wy; y < wy + h; y++)
      for (let x = wx; x < wx + w; x++) {
        if (y < wy + r && Math.hypot((x + 0.5 - mid) / r, (y + 0.5 - (wy + r)) / r) > 1) continue;
        const k = (y - wy) / h;
        const c = lit ? (k < 0.45 ? A.gold5 : A.sun3) : k < 0.3 ? CLOTH[1] : x >= mid ? CLOTH[3] : CLOTH[2];
        img.put(x, y, c);
      }
    if (!lit && w >= 3) img.put(Math.floor(mid) + (w > 4 ? 1 : 0), wy + Math.ceil(r), CLOTH[5]);
    img.hline(wx - 1, wx + w, wy + h, A.gold3);
    img.put(wx + w, wy + h, A.gold5);
  };

  const banner = (bx: number, by: number, bw: number, bh: number) => {
    for (let y = by; y < by + bh; y++)
      for (let x = bx; x < bx + bw; x++) {
        if (y >= by + bh - 2 && x === bx + Math.floor(bw / 2)) continue; // swallowtail
        img.put(x, y, x === bx ? A.gold2 : x === bx + bw - 1 ? A.gold4 : x === bx + 1 ? CLOTH[1] : x >= bx + bw - 2 ? CLOTH[3] : CLOTH[2]);
      }
    img.hline(bx - 1, bx + bw, by, A.gold4);
    img.put(bx + bw, by, A.gold5);
    const sx = bx + Math.floor(bw / 2);
    const sy = by + Math.floor(bh * 0.36);
    img.put(sx, sy, A.gold6);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) img.put(sx + dx, sy + dy, A.gold4);
  };

  const tower = (x: number, topY: number, w: number, h: number, withBanner = false) => {
    face(x, topY, w, h);
    for (const bandY of [topY + S(4), topY + Math.floor(h * 0.45)]) moulding(x - 1, x + w, bandY);
    moulding(x - 1, x + w, topY);
    // Parapet merlons, each lit on its right
    for (let mx = x - 1; mx <= x + w - 1; mx += S(3))
      for (let yy = topY - S(2); yy < topY; yy++)
        for (let xx = mx; xx < mx + S(2); xx++) img.put(xx, yy, xx === mx ? A.ivory2 : A.ivory4);
    const ww = Math.max(2, S(3));
    const wh = Math.max(4, S(7));
    const wx = x + Math.floor((w - ww) / 2);
    for (let wy = topY + S(8); wy < topY + h - S(10); wy += S(13)) archedWindow(wx, wy, ww, wh, false);
    if (withBanner && w >= S(12)) {
      const bw = Math.max(4, S(6));
      banner(x + Math.floor((w - bw) / 2), topY + S(12), bw, Math.max(10, S(16)));
    }
  };

  // The terrace: coursed stone, a balustrade along the top, an arcade of deep arches, ivy along the foot.
  const wallW = Ss(196);
  const wallH = Ss(26);
  const wx0 = cx - Math.floor(wallW / 2);
  face(wx0, baseY - wallH, wallW, wallH);
  for (let x = wx0; x < wx0 + wallW; x++) {
    img.put(x, baseY - wallH, A.ivory5);
    img.put(x, baseY - wallH + 1, A.ivory4);
    const bal = (x - wx0) % 4;
    for (let y = baseY - wallH + 2; y < baseY - wallH + S(4); y++) img.put(x, y, bal === 0 ? mix(A.ivory1, CLOTH[0], 0.2) : bal === 3 ? A.ivory5 : A.ivory3);
    img.put(x, baseY - wallH + S(4), A.gold3);
    img.put(x, baseY - wallH + S(4) + 1, A.gold1);
  }
  for (let ax = wx0 + S(6); ax < wx0 + wallW - S(10); ax += S(13)) {
    const aw = S(6);
    const ah = S(14);
    const ay = baseY - S(15);
    for (let y = ay; y < ay + ah; y++)
      for (let x = ax; x < ax + aw; x++) {
        const r = aw / 2;
        if (y < ay + r && Math.hypot((x + 0.5 - ax - r) / r, (y + 0.5 - ay - r) / r) > 1) continue;
        const k = (y - ay) / ah;
        img.put(x, y, mix(mix(A.ivory0, CLOTH[0], 0.35), A.ivory1, k * 0.5));
      }
    img.put(ax + Math.floor(aw / 2), ay - 1, A.ivory5);
    img.vline(ax - 1, ay, baseY - 1, A.ivory1);
    img.vline(ax + aw, ay + 2, baseY - 1, A.ivory4);
  }
  for (let x = wx0; x < wx0 + wallW; x++) {
    const hgt = Math.round(2 + hash(x >> 1, 7) * 4);
    if (hash(Math.floor(x / 6), 9) < 0.45) continue;
    for (let y = baseY - hgt; y < baseY; y++) img.put(x, y, hash(x, y) < 0.08 ? A.blossom3 : (x + y) % 3 === 0 ? A.leaf4 : y === baseY - hgt ? A.leaf5 : A.leaf3);
  }

  // The wings, under sloping gilded gallery roofs
  const wingW = Ss(152);
  const wingH = Ss(36);
  const wingTop = baseY - wallH - wingH;
  face(cx - Math.floor(wingW / 2), wingTop, wingW, wingH);
  img.rect(cx - Math.floor(wingW / 2), wingTop, Ss(20), wingH, A.ivory2);
  img.vline(cx - Math.floor(wingW / 2), wingTop, wingTop + wingH - 1, A.ivory1);
  for (let y = 0; y < S(6); y++)
    for (let x = cx - Math.floor(wingW / 2) + y; x <= cx + Math.floor(wingW / 2) - y; x++)
      img.put(x, wingTop - y, y === 0 ? A.gold1 : y % 2 ? ((x & 3) === 0 ? A.gold3 : A.gold4) : x > cx ? A.gold5 : A.gold4);
  for (const ox of [-52, -42, 36, 46]) archedWindow(cx + Ss(ox), wingTop + S(10), S(4), S(11), false);

  // Four tiered towers around the keep, and two slender spirelets behind it
  tower(cx - Ss(82), wingTop - Ss(18), Ss(13), wingH + Ss(18), false);
  spire(cx - Ss(76), wingTop - Ss(18), Ss(8), Ss(22));
  tower(cx + Ss(69), wingTop - Ss(18), Ss(13), wingH + Ss(18), false);
  spire(cx + Ss(75), wingTop - Ss(18), Ss(8), Ss(22));
  tower(cx - Ss(54), wingTop - Ss(38), Ss(19), wingH + Ss(38), true);
  spire(cx - Ss(45), wingTop - Ss(38), Ss(11), Ss(28));
  tower(cx + Ss(35), wingTop - Ss(38), Ss(19), wingH + Ss(38), true);
  spire(cx + Ss(44), wingTop - Ss(38), Ss(11), Ss(28));
  tower(cx - Ss(24), wingTop - Ss(48), Ss(10), Ss(30), false);
  spire(cx - Ss(19), wingTop - Ss(48), Ss(6), Ss(20));
  tower(cx + Ss(14), wingTop - Ss(48), Ss(10), Ss(30), false);
  spire(cx + Ss(19), wingTop - Ss(48), Ss(6), Ss(20));

  // The keep: pilasters, a gilded pediment over the great sunlit window, and the great dome
  const naveW = Ss(48);
  const naveTop = wingTop - Ss(28);
  face(cx - Math.floor(naveW / 2), naveTop, naveW, wingH + Ss(28));
  for (const [px, lit] of [[-14, false], [14, true], [-20, false], [20, true]] as const) {
    img.vline(cx + Ss(px), naveTop + S(2), baseY - wallH, lit ? A.ivory5 : A.ivory2);
    img.vline(cx + Ss(px) + 1, naveTop + S(2), baseY - wallH, lit ? A.ivory4 : A.ivory1);
  }
  moulding(cx - Math.floor(naveW / 2) - 1, cx + Math.floor(naveW / 2), naveTop);
  dome(cx, naveTop, Ss(20), Ss(18));
  for (let dy = 0; dy < Ss(14); dy++) {
    const hw = Math.round(((dy + 1) / Math.max(1, Ss(14))) * Ss(22));
    const y = naveTop - Ss(2) + dy;
    for (let x = cx - hw; x <= cx + hw; x++) img.put(x, y, dy < S(2) ? goldAt((x - cx) / Math.max(1, hw)) : x > cx + hw * 0.4 ? A.ivory5 : x < cx - hw * 0.5 ? A.ivory3 : A.ivory4);
    img.put(cx - hw, y, A.gold2);
    img.put(cx + hw, y, A.gold5);
  }
  // Sun relief in the pediment
  const ry = naveTop + Ss(6);
  img.disc(cx, ry, 2.2, A.gold4);
  img.put(cx + 1, ry - 1, A.gold6);
  for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [-3, -3], [3, -3]] as const) img.put(cx + dx, ry + dy, A.gold3);
  const winW = Ss(18);
  const winH = Ss(30);
  const winTop = naveTop + Ss(14);
  archedWindow(cx - Math.floor(winW / 2), winTop, winW, winH, true);
  img.vline(cx, winTop + S(2), winTop + winH - 1, A.gold2);
  img.vline(cx - S(4), winTop + S(8), winTop + winH - 1, A.gold3);
  img.vline(cx + S(4), winTop + S(8), winTop + winH - 1, A.gold3);
  img.hline(cx - Math.floor(winW / 2) + 1, cx + Math.floor(winW / 2) - 1, winTop + S(10), A.gold2);
  img.disc(cx, winTop + S(7), S(2.5), A.gold4);
  img.disc(cx, winTop + S(7), S(1.2), A.sun4);

  // The grand stair, its sky-blue carpet edged in gold, between marble banisters
  const stairW = Ss(30);
  for (let sy = 0; sy < wallH; sy++) {
    const sw = Math.round(stairW * (0.68 + (sy / Math.max(1, wallH)) * 0.55));
    const sx0 = cx - Math.floor(sw / 2);
    const sx1 = cx + Math.floor(sw / 2);
    const y = baseY - wallH + sy;
    const tread = sy % S(3) === 0;
    for (let x = sx0; x <= sx1; x++) img.put(x, y, tread ? (x > cx ? A.ivory5 : A.ivory4) : x > cx ? A.ivory3 : A.ivory2);
    const cw = Math.max(2, Math.round(sw * 0.28));
    for (let x = cx - Math.floor(cw / 2); x <= cx + Math.floor(cw / 2); x++) img.put(x, y, tread ? CLOTH[3] : x > cx ? CLOTH[2] : CLOTH[1]);
    img.put(cx - Math.floor(cw / 2), y, A.gold3);
    img.put(cx + Math.floor(cw / 2), y, A.gold5);
    img.put(sx0, y, A.ivory1);
    img.put(sx0 + 1, y, A.ivory5);
    img.put(sx1, y, A.ivory2);
    img.put(sx1 - 1, y, A.ivory5);
  }
  img.put(cx - Math.floor((stairW * 0.68) / 2), baseY - wallH - 1, A.gold5);
  img.put(cx + Math.floor((stairW * 0.68) / 2), baseY - wallH - 1, A.gold5);

  rim(img, 0.3, A.sky2);
  return img;
}
