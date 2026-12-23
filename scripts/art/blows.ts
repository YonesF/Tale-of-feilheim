/**
 * Every blow, spell and flame the art build paints itself (T-173): the wanderer's sword, the class skills and abilities
 * (T-048, T-077), the crypt's rolling shock, the East Road's fires and bones and Aurelheim's light. All with one brush
 * (lib/heat.ts), so a sword's path combs out into streaks, fire is one mass cut into hard steps, and what fades is torn
 * away in clumps. Sizes, frame counts, anchors and painted reach are the ones the game already used: the tests hold the
 * gyre, the pillar, the knell and the Rising Arc to the exact boxes they hit.
 */
import { drift, hash, Heat, sweep, type Burn, type Knot } from '../lib/heat.ts';
import { hex, Pixmap, type Color } from '../lib/pixmap.ts';
import { A } from './aurelheim-palette.ts';
import { P } from './palette.ts';

type Ramp = readonly Color[];
const { sin, cos, PI, abs, max, min, round, floor } = Math;

// Dark rim first, then the body, then the light in it.
const BLADE: Ramp = [hex('#2a160f'), P.gold1, P.gold2, P.gold3, P.gold4, P.par4, hex('#fffdf4')];
const TEAL: Ramp = [hex('#0c2226'), hex('#2f6466'), hex('#4f9e94'), hex('#8fd6c8'), hex('#b8ece0'), hex('#f2fffa')];
const FIRE: Ramp = [hex('#2a0d0a'), P.fire0, P.fire1, P.fire2, P.fire3, P.fire4, P.fire5, P.fire6];
const WARD: Ramp = [hex('#121c2e'), hex('#22344f'), hex('#36598a'), hex('#5b8fc9'), hex('#9cc4ec'), hex('#f2f8ff')];
const GRAVE: Ramp = [hex('#06180f'), hex('#0f3d2a'), hex('#1f6b4a'), hex('#3fb479'), hex('#7ff0b0'), hex('#e2ffee')];
const SUN: Ramp = [hex('#3a1f0c'), A.gold1, A.gold3, A.gold5, A.gold6, A.sun4, hex('#fffef6')];
const CRIMSON: Ramp = [hex('#2a0610'), A.crim1, A.crim2, A.crim3, A.gold5, A.sun4, hex('#fffef6')];

/** Prints heat on a sheet whose origin is at (ox, oy). */
export function print(img: Pixmap, h: Heat, ox: number, oy: number, ramp: Ramp, burn: Burn = {}, keep: (x: number, y: number) => boolean = () => true): void {
  const [x0, y0, x1, y1] = h.box;
  for (let y = max(0, floor(y0 + oy) - 1); y <= min(img.h - 1, y1 + oy + 1); y++)
    for (let x = max(0, floor(x0 + ox) - 1); x <= min(img.w - 1, x1 + ox + 1); x++) {
      // Its white is the last two steps of a fire's ramp: kept to the very middle, or a flame reads as paper.
      const i = h.step(x - ox, y - oy, ramp.length, ramp === FIRE ? { bright: 2.4, ...burn, gain: (burn.gain ?? 1.35) * 0.84 } : burn);
      if (i >= 0 && keep(x, y)) img.put(x, y, ramp[i]);
    }
}
export function slash(img: Pixmap, x: number, y: number, r: number, a0: number, a1: number, w: number, ramp: Ramp, k = 1, sy = 1, seed = 1, keep: (x: number, y: number) => boolean = () => true): void {
  sweep(x, y, r, a0, a1, w, ramp.length, k, sy, seed, (X, Y, i) => {
    const px = round(X), py = round(Y);
    if (px >= 0 && py >= 0 && px < img.w && py < img.h && keep(px, py)) img.put(px, py, ramp[i]);
  });
}
/** A convex shape through these corners. */
export function poly(img: Pixmap, pts: ReadonlyArray<readonly [number, number]>, c: Color): void {
  const ys = pts.map((p) => p[1]);
  for (let y = max(0, floor(min(...ys))); y <= min(img.h - 1, max(...ys)); y++) {
    let a = Infinity, b = -Infinity;
    pts.forEach(([x0, y0], i) => {
      const [x1, y1] = pts[(i + 1) % pts.length];
      if (min(y0, y1) > y + 0.5 || max(y0, y1) < y - 0.5) return;
      for (const q of [y - 0.4, y, y + 0.4]) {
        const t = y1 === y0 ? 0 : (q - y0) / (y1 - y0);
        if (t < 0 || t > 1) continue;
        const x = x0 + (x1 - x0) * t;
        a = min(a, x); b = max(b, x);
      }
    });
    for (let x = max(0, round(a)); x <= min(img.w - 1, round(b)); x++) img.put(x, y, c);
  }
}
/** Splinters of light flung out of a ragged heart, no two as long. */
export function flare(img: Pixmap, x: number, y: number, L: number, ramp: Ramp, seed = 1): void {
  const n = ramp.length, N = 7;
  for (const inner of [0, 1])
    for (let i = 0; i < N; i++) {
      const g = ((i + hash(i, seed, 1) * 0.7) / N) * PI * 2, l = L * (0.4 + 0.6 * hash(i, seed, 2)) * (inner ? 0.6 : 1), w = max(0.6, L * 0.09), ca = cos(g), sa = sin(g);
      poly(img, [[x + ca * l, y + sa * l], [x - sa * w, y + ca * w], [x + sa * w, y - ca * w]], ramp[inner ? n - 1 : i % 2 ? n - 3 : n - 4]);
    }
}
/**
 * Holds a frame to the box it hits: nothing outside [x0, x1) × [y0, y1), and something on each of its edges, so a test
 * (and an eye) can read the reach off the picture.
 */
function hold(img: Pixmap, x0: number, y0: number, x1: number, y1: number, edges = 'lrtb'): Pixmap {
  const on: Array<[number, number]> = [];
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      if (!img.get(x, y)) continue;
      if (x < x0 || x >= x1 || y < y0 || y >= y1) img.put(x, y, 0);
      else on.push([x, y]);
    }
  if (!on.length) return img;
  const reach = (goal: number, axis: 0 | 1, sign: 1 | -1): void => {
    const [x, y] = on.reduce((a, b) => (b[axis] * sign > a[axis] * sign ? b : a)), c = img.get(x, y);
    for (let q = axis ? y : x; q !== goal; q += sign) axis ? img.put(x, q, c) : img.put(q, y, c);
    axis ? img.put(x, goal, c) : img.put(goal, y, c);
  };
  if (edges.includes('l')) reach(x0, 0, -1);
  if (edges.includes('r')) reach(x1 - 1, 0, 1);
  if (edges.includes('t')) reach(y0, 1, -1);
  if (edges.includes('b')) reach(y1 - 1, 1, 1);
  return img;
}
const frames = (n: number, w: number, h: number, paint: (img: Pixmap, f: number) => void): Pixmap[] =>
  Array.from({ length: n }, (_, f) => {
    const img = new Pixmap(w, h);
    paint(img, f);
    return img;
  });

// ── The sword ──────────────────────────────────────────────────────────────
/** 34 × 30, swung from the shoulder at (2, 15): the cut arriving, all of it, and what hangs in the air after. Its points stay inside the frame. */
export const slashFrames = (): Pixmap[] =>
  frames(3, 34, 30, (img, f) => {
    if (f === 0) return slash(img, 6, 15, 21.4, -1.5, 0.3, 6, BLADE, 1, 0.58, 3);
    if (f === 1) {
      slash(img, 5, 15, 22, -1.62, 1.46, 9, BLADE, 1, 0.58, 3);
      slash(img, 4, 15, 14, -1.2, 1.16, 2.4, BLADE, 1, 0.62, 8);
      return;
    }
    slash(img, 5, 15, 23, -0.1, 1.56, 4.6, BLADE, 0.66, 0.58, 3);
    for (const [x, y] of [[29, 9], [31, 14], [30, 20], [24, 25]] as const) img.put(x, y, P.gold3);
  });

/** The Rising Arc's crescent, 44 × 56 from the shoulder at (8, 40), its outer edge 34 px out. Frames 0–2 cover the box it hits. */
export const arcFrames = (): Pixmap[] =>
  frames(4, 44, 56, (img, f) => {
    const [from, to, w, k] = ([[0.46, -0.5, 7, 1], [0.46, -1.76, 10, 1], [-0.1, -1.84, 7.4, 0.72], [-0.8, -1.86, 4, 0.5]] as const)[f];
    slash(img, 8, 40, 34 - w * 0.5, from, to, w, BLADE, k, 1, 2);
    if (f === 1 || f === 2) slash(img, 8, 40, 20, from - 0.3, to + 0.2, 2.6, BLADE, k, 1, 9);
    // Sparks thrown off the edge, up and out.
    if (f) for (let i = 0; i < 4 + f * 2; i++) { const g = -0.3 - i * 0.24, r = 27 + ((i * 7) % 8); img.put(round(8 + cos(g) * r), round(40 + sin(g) * r), i % 2 ? P.gold4 : P.par4); }
    if (f === 1) hold(img, 0, 6, 43, 54);
    else hold(img, 0, 6, 43, 54, '');
  });

/** A glint on the blade as it winds up. */
export const glintFrames = (): Pixmap[] =>
  frames(2, 7, 7, (img, f) => {
    flare(img, 3, 3, f ? 4 : 2.6, [P.gold1, P.gold2, P.gold3, P.gold4, P.par4], f + 2);
    img.put(3, 3, hex('#fffdf4'));
  });

// ── The class skills ───────────────────────────────────────────────────────
/** A 16-px link of the phantom's cut, seamless side by side: everything in it turns a whole number of times. */
export const galeFrames = (): Pixmap[] =>
  frames(3, 16, 14, (img, f) => {
    const T = (PI * 2) / 16;
    for (let x = 0; x < 16; x++) {
      const mid = 7 + sin(x * T) * (1 + f * 0.7), thick = (f === 2 ? 0.7 : 1.7) + 0.7 * sin(x * T * 2 + 1);
      for (let y = 0; y < 14; y++) {
        const d = abs(y - mid), v = d / max(0.4, thick);
        if (v < 1 && !(f === 2 && hash(x >> 1, y, 3) < 0.35)) img.put(x, y, TEAL[v < 0.34 ? 5 : v < 0.7 ? 4 : 3]);
        // Two strands torn off it, one above, one below.
        const up = mid - 3.2 - f * 0.8 - sin(x * T * 2 + f) * 1.3, dn = mid + 3.2 + f * 0.8 + sin(x * T + 2 + f) * 1.4;
        if ((abs(y - up) < 0.6 || abs(y - dn) < 0.6) && sin(x * T + (y < mid ? 0 : 2.4) + f) > -0.5 + f * 0.4) img.put(x, y, TEAL[f ? 2 : 3]);
      }
    }
  });

/** The ember bolt, 16 × 8, going right: a coal with a face of white heat, and its hair of fire. */
export const boltFrames = (): Pixmap[] =>
  frames(2, 16, 8, (img, f) => {
    const h = new Heat();
    for (const s of [-1, 0, 1]) h.limb([[11, 3.6 + s * 1.5, 2.3], [6, 3.6 + s * 1.9 + sin(f * 3 + s) * 0.8, 1.5], [s ? 2 : 0, 3.6 + s * 2.2 - sin(f * 3 + s) * 0.9, 0.3]]);
    h.blob(11.4, 3.5, 4.1);
    print(img, h, 0, 0, FIRE, { grain: 0.24, gain: 1.35, seed: 3 + f, size: 3, rise: f * 5 });
    for (const [x, y] of [[11, 3], [12, 3], [12, 4]] as const) img.put(x, y, P.fire6);
  });

/** Its burst, 24 × 24: a splintered flash, a rose of flame, the rose torn open, smoke. */
export const burstFrames = (): Pixmap[] =>
  frames(4, 24, 24, (img, f) => {
    const c = 11.5, h = new Heat();
    if (f === 0) {
      h.blob(c, c, 7);
      print(img, h, 0, 0, FIRE, { grain: 0.2, gain: 1.4 });
      flare(img, c, c, 11, FIRE, 4);
      return;
    }
    const r = [0, 6.5, 8.4, 9.6][f], w = [0, 4, 3, 2][f];
    for (let i = 0; i < 7; i++) {
      const g = i * 0.9 + f * 0.24, X = c + cos(g) * r, Y = c + sin(g) * r;
      h.limb([[c + cos(g) * (f - 1) * 3, c + sin(g) * (f - 1) * 3, f === 1 ? 5 : 1.6], [X, Y, w], [X + cos(g + 0.7) * 2.6, Y + sin(g + 0.7) * 2.6, 0.4]]);
    }
    print(img, h, 0, 0, f === 3 ? [FIRE[0], P.st1, P.st2, P.fire1] : f === 2 ? FIRE.slice(0, 7) : FIRE, { grain: 0.42, gain: 1.25, eat: [0, 0, 0.22, 0.42][f], seed: 5, size: 3 });
  });

/** The flame that gathers in the hand first, 6 × 8. */
export const kindleFrames = (): Pixmap[] =>
  frames(2, 6, 8, (img, f) => {
    const h = new Heat().lick(2.5, 7.4, 8.4, 2.7, f ? 0.9 : -0.9, f * 2.4).blob(2.5, 5.2, 2.6);
    print(img, h, 0, 0, FIRE.slice(1), { grain: 0.16, gain: 1.4, size: 3 });
    img.put(2, 5, P.fire6);
    img.put(3, 5, P.fire6);
  });

/** The Shield Bash's ward, 10 × 28, going right: a boss of force ribbed like a shield, and the last frame breaks on what it hit. */
export const wardFrames = (): Pixmap[] =>
  frames(3, 10, 28, (img, f) => {
    for (let y = 0; y < 28; y++) {
      const v = (y - 13.5) / 14, bow = 2.4 + 6 * (1 - v * v) ** 0.8, th = 4.4 * (1 - v * v) ** 0.5 + 0.6;
      for (let x = 0; x < 10; x++) {
        const d = bow - x;
        if (d < -0.5 || d > th) continue;
        const u = max(0, d) / th, rib = (y + (f % 2)) % 5 === 0;
        if (f < 2 && u > 0.7 && hash(x, y >> 1, f) < 0.4) continue;
        img.put(x, y, u < 0.2 ? WARD[5] : rib ? WARD[4] : u < 0.5 ? WARD[f === 2 ? 4 : 3] : WARD[f === 2 ? 3 : 2]);
      }
    }
    if (f === 2) flare(img, 7, 13, 9, WARD, 6);
    else for (const y of [4, 13, 23]) img.put(round(2.4 + 6 * (1 - ((y - 13.5) / 14) ** 2) ** 0.8) - 2, y, P.steel6);
  });

/** Round a stunned head, 19 × 7: three struck sparks on one tilted ring, changing places. */
export const stunFrames = (): Pixmap[] =>
  frames(2, 19, 7, (img, f) => {
    for (let i = 0; i < 40; i++) { const g = (i / 40) * PI * 2, back = sin(g) < 0; if ((i + f * 3) % 7 < 4) img.put(round(9 + cos(g) * 8), round(3 + sin(g) * 2.2), back ? P.gold1 : P.gold2); }
    for (let i = 0; i < 3; i++) {
      const g = (i / 3) * PI * 2 + (f ? 1.05 : 0), x = round(9 + cos(g) * 7.4), y = round(3 + sin(g) * 2), near = sin(g) > -0.3;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) img.put(x + dx, y + dy, near ? P.gold4 : P.gold2);
      if (near) { img.put(x - 2, y, P.gold2); img.put(x + 2, y, P.gold2); }
      img.put(x, y, near ? P.par4 : P.gold3);
    }
  });

// ── The abilities ──────────────────────────────────────────────────────────
const GYRE = { w: 60, h: 30, cx: 29.5, cy: 14.6, r: 27 } as const;
/** One half of the gyre's ring: the near one before the body, the far one behind it and darker. Frame 2 fills the box it hits. */
function gyre(f: number, back: boolean): Pixmap {
  const img = new Pixmap(GYRE.w, GYRE.h), keep = (_x: number, y: number): boolean => (back ? y < 15 : y >= 15), ramp = back ? BLADE.slice(0, 5) : BLADE, sy = 0.42;
  if (f === 0) {
    slash(img, GYRE.cx, GYRE.cy, GYRE.r, PI * 0.45, PI * 0.98, 2.6, BLADE, 0.9, sy, 4);
    flare(img, 5, 18, 5, BLADE.slice(1), 3);
    return img;
  }
  const w = back ? [0, 2.4, 3.4, 1.6][f] : [0, 5, 7, 2.6][f], k = f === 3 ? 0.55 : 1;
  const cut = (a0: number, a1: number, r: number, W: number, seed: number): void => slash(img, GYRE.cx, GYRE.cy, r, a0, a1, W, ramp, k, sy, seed, keep);
  if (back) cut(PI * 0.98, PI * 2.02, GYRE.r - w * 0.4, w, 5);
  else {
    cut(PI * 1.04, f === 1 ? 0.3 : -0.04, GYRE.r - w * 0.36, w, 5);
    if (f < 3) cut(PI * 0.94, 0.3, GYRE.r * 0.68, w * 0.34, 8);
  }
  if (f === 2) return hold(img, 2, 3, 58, 27, back ? 'lrt' : 'lrb');
  return hold(img, 2, 3, 58, 27, '');
}
export const gyreFrames = (): Pixmap[] => [0, 1, 2, 3].map((f) => gyre(f, false));
export const gyreBackFrames = (): Pixmap[] => [1, 2, 3].map((f) => gyre(f, true));

/** The shade, 22 × 26: the tear it steps out of, then the cold that keeps burning round its feet and up its sides. */
export const shadeFrames = (): Pixmap[] =>
  frames(3, 22, 26, (img, f) => {
    if (f === 0) {
      for (let y = 0; y < 26; y++) {
        const u = (y + 0.5) / 13 - 1, half = 5.4 * (1 - u * u) ** 0.9, a = half * (0.6 + 0.8 * drift(y * 0.34, 3, 2)), b = half * (0.6 + 0.8 * drift(y * 0.34, 9, 3));
        for (let x = 0; x < 22; x++) { const d = x + 0.5 - 11, lip = d < 0 ? a + d : b - d; if (lip > -0.8) img.put(x, y, lip < 0 ? TEAL[2] : lip < 1.1 ? TEAL[5] : lip < 2 ? TEAL[3] : TEAL[0]); }
      }
      return;
    }
    const h = new Heat();
    for (const [x, tall, lean] of [[2, 15, 1.4], [5, 8, -1], [16, 9, 1], [19, 17, -1.6], [9, 4, 1], [13, 5, -1]] as const) h.lick(x, 26, tall + (f === 1 ? 0 : 2 * sin(x)), 2, lean, f * 2.2 + x);
    print(img, h, 0, 0, TEAL, { grain: 0.3, gain: 1.3, size: 3, rise: f * 6, seed: 4 });
    for (let x = 1; x < 21; x++) if (hash(x, f, 7) > 0.2) img.put(x, 25, TEAL[hash(x, f, 2) > 0.7 ? 4 : 2]);
  });

/** The pillar, 20 × 56 on its spot: coals under the stone, the column, the column with its tongues out, the last of it. */
export const pillarFrames = (): Pixmap[] =>
  frames(4, 20, 56, (img, f) => {
    const h = new Heat(), cx = 9.5;
    if (f === 0) {
      for (let i = -3; i <= 3; i++) h.lick(cx + i * 2.4, 56, 7 - abs(i) * 1.3, 1.8, i * 0.8, i * 2);
      print(img, h, 0, 0, FIRE, { grain: 0.2, gain: 1.4, size: 3 });
      return;
    }
    const tall = [0, 55, 57, 36][f], w = [0, 6, 7.4, 5.6][f], pts: Knot[] = [];
    for (let i = 0; i <= 8; i++) { const v = i / 8; pts.push([cx + sin(v * 7 + f * 2.1) * 1.5 * v, 56 - tall * v, w * (1 - v) ** 0.42 + 0.4]); }
    h.limb(pts);
    for (const [x, y, l, s] of [[4, 40, 16, -1], [14, 46, 18, 1], [5, 24, 14, -0.7], [14, 28, 16, 0.8]] as const) if (f < 3 || y > 34) h.lick(x, y, l * (f === 1 ? 0.7 : 1), 2.6, s * 2.6, f * 2 + y);
    for (const s of [-1, 1]) h.lick(cx + s * 5, 56, f === 3 ? 5 : 11, 2.8, s * 3, f * 2 + s);
    print(img, h, 0, 0, FIRE, { grain: 0.36, gain: 1.3, eat: f === 3 ? 0.36 : 0, rise: f * 17, seed: 6 });
    if (f === 3) for (const [x, y] of [[7, 17], [12, 14], [9, 10], [5, 15], [13, 19]] as const) { img.put(x, y, P.fire1); img.put(x, y + 1, P.fire0); }
    hold(img, 1, 0, 19, 56, f === 3 ? '' : 'lrtb');
  });

/** The bell, 40 × 36 over the body and the same from both sides: let down, held, and struck. */
export const bellFrames = (): Pixmap[] =>
  frames(3, 40, 36, (img, f) => {
    const half = (y: number): number => { const v = y / 35; return v < 0.07 ? 3 : min(19.4, 4 + 9.6 * sin(min(1, (v - 0.07) * 4.2) * PI * 0.5) ** 0.7 + (v - 0.07) * 2.6 + max(0, v - 0.66) ** 1.7 * 21); };
    for (let y = f ? 0 : 17; y < 36; y++) {
      const w = half(y), rim = y === 5 || y === 6 || y === 24 || y >= 34;
      for (let x = 0; x < 20; x++) {
        const d = 19.5 - x; // from the middle line
        if (d > w) continue;
        const edge = w - d < (f === 2 ? 2.6 : 1.5);
        let c: Color = 0;
        if (edge) c = f === 2 || w - d < 0.9 ? WARD[5] : WARD[4];
        else if (rim) c = WARD[f === 2 ? 5 : y % 2 ? 4 : 3];
        // Words round its waist, and the light going down its side.
        else if (f && y > 10 && y < 20 && (x + 1) % 5 < 1) c = WARD[f === 2 ? 4 : 3];
        else if (f && (y === 11 || y === 18) && (x + 1) % 5 < 3) c = WARD[3];
        else if (f && hash(x >> 1, y >> 1, 5) < 0.07) c = WARD[2];
        if (!c) continue;
        img.put(x, y, c);
        img.put(39 - x, y, c);
      }
    }
    if (!f) for (const x of [18, 19, 20, 21]) img.put(x, 2, WARD[x === 18 || x === 21 ? 3 : 5]);
    if (f === 2) for (const [x, y] of [[2, 12], [6, 4], [0, 22]] as const) for (const s of [x, 39 - x]) { img.put(s, y, WARD[5]); img.put(s, y - 1, WARD[4]); img.put(s, y + 1, WARD[4]); }
  });

/** The knell, 72 × 16 along the floor: a ridge of light, then two waves of it breaking outwards. */
export const knellFrames = (): Pixmap[] =>
  frames(2, 72, 16, (img, f) => {
    const h = new Heat();
    for (const s of [-1, 1]) {
      if (f === 0) for (let i = 0; i < 6; i++) h.lick(35.5 + s * (3 + i * 6), 16, 10 - i * 1.3, 3.4, s * 3, i * 1.7);
      else for (let i = 0; i < 4; i++) h.lick(35.5 + s * (30 - i * 6), 16, 17 - i * 3.6, 4 - i * 0.5, s * (5 - i), i * 1.3);
    }
    print(img, h, 0, 0, WARD, { grain: 0.3, gain: 1.35, seed: 3, size: 3 });
    for (let x = f ? 0 : 3; x < (f ? 72 : 69); x++) { const d = abs(x - 35.5); if (f ? d > 14 && hash(x, 1, 4) > 0.3 : hash(x, 0, 4) > d / 60) img.put(x, 15, WARD[f || d > 24 ? 4 : 5]); }
    if (f) hold(img, 0, 0, 72, 16);
  });

// ── Grown and lit ──────────────────────────────────────────────────────────
/** The level-up at his feet, 24 × 40: it catches, a crown of it goes up, and the sparks go out. */
export const kindleupFrames = (): Pixmap[] =>
  frames(3, 24, 40, (img, f) => {
    const h = new Heat(), ramp = [P.gold0, P.gold1, P.fire2, P.fire3, P.gold4, P.fire5, P.fire6];
    if (f < 2) for (let i = -4; i <= 4; i++) h.lick(11.5 + i * 2.5, 40, f ? 25 - abs(i) * 3.4 + (i % 2) * 5 : 5.6 - abs(i) * 0.4, f ? 1.5 : 1.8, i * (f ? 0.5 : 0.8), i * 2 + f);
    print(img, h, 0, 0, ramp, { grain: 0.34, gain: 1.35, eat: f ? 0.2 : 0, size: 3, rise: f * 7, seed: 5 }, (x, y) => (f ? y < 34 || hash(x, y >> 1, 6) > 0.5 : y > 33));
    if (!f) for (let x = 0; x < 24; x++) img.put(x, 39, abs(x - 11.5) < 6 ? P.fire6 : abs(x - 11.5) < 9 ? P.gold4 : P.gold2);
    if (f === 1) { for (const [x, y] of [[4, 13], [8, 8], [11, 5], [12, 5], [15, 8], [19, 13]] as const) { img.put(x, y, P.fire6); img.put(x, y + 1, P.gold4); img.put(x, y + 2, P.fire2); } }
    if (f === 2) for (const [x, y] of [[5, 9], [8, 3], [12, 6], [16, 2], [18, 10], [10, 11], [14, 8]] as const) { img.put(x, y, P.gold4); if (y % 2) img.put(x, y + 1, P.fire2); }
  });

/** Burning, over a foe's head, 7 × 9. */
export const burnFrames = (): Pixmap[] =>
  frames(2, 7, 9, (img, f) => {
    const h = new Heat().lick(3, 8.6, 9, 2.8, f ? 1 : -1, f * 2.6).lick(f ? 1.4 : 4.8, 8.6, 5, 1.6, f ? -1 : 1, 1);
    print(img, h, 0, 0, FIRE, { grain: 0.18, gain: 1.4, size: 3 });
  });

/** The Guardian's shock along the floor, 16 × 12, going right: broken paving riding a wave of fire. */
export const shockFrames = (): Pixmap[] =>
  frames(3, 16, 12, (img, f) => {
    const h = new Heat(), tall = [9, 12.5, 8][f];
    for (let i = 0; i < 4; i++) h.lick(2.4 + i * 3.6, 12, tall * (0.55 + 0.45 * sin(((i + 1) / 4.4) * PI)), 2.6, 3 - i * 0.6, f * 2 + i * 1.4);
    print(img, h, 0, 0, FIRE, { grain: 0.26, gain: 1.35, size: 3, rise: f * 5, seed: 2 });
    for (const [x, y] of ([[[11, 7], [5, 9]], [[12, 4], [6, 6], [2, 9]], [[13, 7], [8, 5]]] as const)[f]) { img.put(x, y, P.st0); img.put(x + 1, y, P.st3); img.put(x, y - 1, P.st4); img.put(x + 1, y - 1, P.st2); }
  });

// ── The East Road ──────────────────────────────────────────────────────────
/** Every effect of the road's foes, by its name on the road sheet. Anchors as drawn by world/road-art.ts. */
export function roadFx(): Record<string, { img: Pixmap; ox: number; oy: number }> {
  const out: Record<string, { img: Pixmap; ox: number; oy: number }> = {};
  /** (ox, oy): the pixel that lands on the spot it is drawn at; what stands on the ground has its foot row just above it. */
  const add = (name: string, ox: number, oy: number, imgs: Pixmap[]): void => imgs.forEach((img, i) => (out[`fx.${name}.${i}`] = { img, ox, oy }));
  // The mark a grave-light makes first, 22 × 10: a barrow-ring of green fire, one stone after another.
  add('sigil', 11, 10, frames(4, 22, 10, (img, f) => {
    for (let x = 2; x < 20; x++) img.put(x, 9, GRAVE[hash(x, f, 1) > 0.45 ? 3 : 2]);
    const h = new Heat();
    for (let i = 0; i < 5; i++) if (i <= f + 1) h.lick(3 + i * 4, 9, 2.6 + 2 * hash(i, f, 2) + f * 0.9, 1.5, i - 2, f * 2 + i);
    print(img, h, 0, 0, GRAVE, { grain: 0.2, gain: 1.4, size: 3 });
  }));
  // Then the light itself, 26 × 46: one of the moor's dead, going up with its arms over its head.
  add('grave', 13, 46, frames(5, 26, 46, (img, f) => {
    const H = [16, 32, 41, 41, 39][f], h = new Heat(), s = (y: number): number => sin(y * 0.16 - f * 1.9) * 1.6, cx = 12.5;
    h.limb([[cx, 46, 8], [cx + s(12), 46 - H * 0.3, 5.4], [cx + s(24), 46 - H * 0.62, 5], [cx + s(30), 46 - H * 0.76, 4.4]]);
    if (f) {
      h.blob(cx + s(34), 46 - H * 0.84, 5, 1, 1.2);
      for (const q of [-1, 1]) h.limb([[cx + s(26) + q * 3, 46 - H * 0.64, 2.8], [cx + q * 7.6, 46 - H * 0.74, 1.9], [cx + q * 7.4 + s(36), 46 - H * 0.96, 1.4], [cx + q * 5.4, 46 - H * 1.06, 0.4]]);
    }
    for (const q of [-1, 1]) h.lick(cx + q * 6, 46, 14, 2.8, q * 3, f * 2 + q);
    print(img, h, 0, 0, GRAVE, { grain: 0.36, gain: 1.3, rise: f * 9, seed: 8, eat: f === 4 ? 0.16 : 0 });
    if (f) { const x = round(cx + s(34)), y = round(46 - H * 0.84); for (const q of [-1, 1]) { img.put(x + q * 2, y - 1, GRAVE[0]); img.put(x + q * 2, y, GRAVE[0]); } img.put(x, y + 3, GRAVE[0]); img.put(x, y + 4, GRAVE[0]); img.put(x - 1, y + 3, GRAVE[0]); }
  }));
  // The wyrm's fire, 72 × 34 from its jaws at (2, 17): a gullet, then tongues.
  add('breath', 2, 17, frames(4, 72, 34, (img, f) => {
    const h = new Heat();
    for (let i = -3; i <= 3; i++) {
      const pts: Knot[] = [], reach = 66 - abs(i) * 5 + 4 * sin(f * 2.4 + i * 2);
      for (let q = 0; q <= 7; q++) { const v = q / 7; pts.push([2 + reach * v, 17 + i * 3.4 * v ** 0.8 + sin(v * 7 - f * 1.57 + i * 1.8) * 2.4 * v, (2.6 + 5.4 * v ** 0.7) * (1 - v ** 5) + 0.3]); }
      h.limb(pts, 1 - abs(i) * 0.04);
    }
    print(img, h, 0, 0, FIRE, { grain: 0.5, gain: 1.32, size: 5, seed: 3 + f });
    for (let i = 0; i < 12; i++) { const x = 20 + ((i * 17 + f * 13) % 50), y = 17 + round((hash(i, f, 3) - 0.5) * 30); img.put(x, y, i % 2 ? P.fire5 : P.fire3); }
  }));
  // Ash riding over the wyrm's back, 36 × 20: heaped and slumping, then split and lit from under.
  for (const warn of [false, true]) add(warn ? 'heave' : 'mound', 18, 20, frames(4, 36, 20, (img, f) => {
    const ash = [hex('#16100f'), hex('#2b2624'), hex('#3d3634'), hex('#544b48'), hex('#776a63')], tall = warn ? 8.6 + (f % 2) * 1.6 : 4.6 + sin(f * 1.57) * 0.8;
    for (let x = 0; x < 36; x++) {
      const u = (x - 17.5) / (warn ? 16.5 : 14.5), top = tall * (1 - u * u) + (drift(x * 0.45 + f * (warn ? 0.9 : 0.35), 4, 3) - 0.5) * (warn ? 4.4 : 2.4) * (1 - abs(u));
      for (let y = 0; y < top; y++) img.put(x, 19 - y, ash[y > top - 1.2 ? (u < 0.25 ? 4 : 3) : u > 0.45 || y < 1 ? 1 : hash(x >> 1, y, 2) > 0.62 ? 3 : 2]);
    }
    if (warn) for (const [x0, lean] of [[10, 1], [18, -1], [25, 1]] as const) for (let y = 0; y < 8; y++) { const x = x0 + round(lean * y * 0.5 + sin(y * 1.9 + x0) * 1.2); if (img.get(x, 19 - y)) { img.put(x, 19 - y, y < 3 ? P.fire5 : P.fire3); if (img.get(x + 1, 19 - y)) img.put(x + 1, 19 - y, P.fire1); } }
    for (let i = 0; i < (warn ? 9 : 3); i++) { const x = 5 + floor(hash(i, f, 5) * 26), y = floor(hash(i, f, 6) * (warn ? 9 : 14)); if (!img.get(x, y)) img.put(x, y, i % 3 === 0 && warn ? P.fire5 : warn ? P.fire2 : ash[3]); }
  }));
  // A spat coal, 24 × 24, flying at each of sixteen angles: a black stone lit from inside, hair of fire behind it.
  for (let d = 0; d < 16; d++) add(`coal${d}`, 12, 12, frames(2, 24, 24, (img, f) => {
    const g = (d / 16) * PI * 2, ca = cos(g), sa = sin(g), c = 11.5, h = new Heat();
    for (const s of [-1, 0, 1]) h.limb([[c - sa * s * 1.6, c + ca * s * 1.6, 3], [c - ca * 5 - sa * (s * 2.2 + sin(f * 3 + s)), c - sa * 5 + ca * (s * 2.2 + sin(f * 3 + s)), 2], [c - ca * (s ? 8 : 11), c - sa * (s ? 8 : 11), 0.3]]);
    h.blob(c, c, 4.8);
    print(img, h, 0, 0, FIRE, { grain: 0.26, gain: 1.3, size: 3, seed: 2 + f });
    const core = [[-2, -1], [-1, -2], [0, -2], [1, -1], [1, 0], [0, 1], [-1, 1], [-2, 0], [-1, 0], [0, 0], [0, -1], [-1, -1]] as const;
    for (const [x, y] of core) img.put(12 + x, 12 + y, FIRE[0]);
    for (const [x, y] of f ? [[-1, -1], [0, 0], [0, -1]] : [[-1, 0], [0, -1], [-1, -1]]) img.put(12 + x, 12 + y, P.fire5);
  }));
  // A bone of something enormous coming down on its end, 13 × 30, and the shadow it falls into.
  add('bone', 6, 30, frames(1, 13, 30, (img) => {
    const [dark, low, mid, lit] = [hex('#1b1713'), hex('#7d705a'), hex('#c4b89c'), hex('#f2ead4')];
    for (const pass of [0, 1]) {
      const o = pass ? 0 : 1, C = (x: number): Color => (pass ? (x < 5 ? lit : x < 8 ? mid : low) : dark);
      for (let y = 6 - o; y < 21 + o; y++) { const w = 2.2 + 0.9 * ((y - 13) / 8) ** 2 + o; for (let x = 0; x < 13; x++) if (abs(x - 6) <= w) img.put(x, y, C(x)); }
      for (const [X, Y, r] of [[3.4, 3.6, 2.6], [8.8, 4.2, 2.8]] as const) for (let y = 0; y < 10; y++) for (let x = 0; x < 13; x++) if (Math.hypot(x - X, y - Y) <= r + o) img.put(x, y, pass ? (y - Y + (x - X) < -1 ? lit : y - Y + x - X < 2 ? mid : low) : dark);
      // Snapped off to a point.
      for (let y = 20; y < 30; y++) for (let x = 0; x < 13; x++) if (abs(x - 6 - (y - 20) * 0.12) <= max(0, 3 - (y - 20) * 0.36 + (y % 3) * 0.4) + o - (y > 28 ? 1 : 0)) img.put(x, y, C(x));
    }
    for (const [x, y] of [[6, 9], [7, 10], [6, 11], [7, 14], [6, 15], [5, 22], [6, 23]] as const) img.put(x, y, low);
  }));
  add('bonemark', 9, 6, frames(3, 18, 6, (img, f) => {
    for (let x = 2; x < 16; x++) { img.put(x, 5, GRAVE[f === 1 ? 3 : 2]); if (abs(x - 8.5) < 5 - f) img.put(x, 4, hex('#1b1713')); }
    for (const [x, y] of [[2, 3 - f], [15, 3 - ((f + 1) % 3)], [6, 2 + ((f + 2) % 3) - 1], [11, 2]] as const) { img.put(x, y, GRAVE[4]); img.put(x, y + 1, GRAVE[3]); }
  }));
  return out;
}

// ── Aurelheim ──────────────────────────────────────────────────────────────
/** The court's light: the sovereign's cut, the pillar of judgment, the crown's orbs and the seal on the floor. */
export function courtFx(): Record<string, Pixmap[]> {
  const cut = (ramp: Ramp): Pixmap[] =>
    frames(3, 38, 36, (img, f) => {
      const [a0, a1, w, k] = ([[-1.75, 0.8, 6.4, 1], [-1.8, 1.62, 7.6, 1], [-0.5, 1.7, 4, 0.62]] as const)[f];
      slash(img, 9, 18, 17 - w * 0.36 + f, a0, a1, w, ramp, k, 0.98, 3 + f);
      if (f < 2) slash(img, 9, 18, 9, a0 + 0.3, a1 - 0.2, 2, ramp, k, 0.98, 7);
      if (f) for (let i = 0; i < 5; i++) { const g = -1 + i * 0.52, r = 19 + ((i * 5) % 4) + f; img.put(round(9 + cos(g) * r), round(18 + sin(g) * r), ramp[4 + (i % 2)]); }
    });
  // 24 × 32 and seamless from top to bottom: braided light, its strands turning once in a tile.
  const beam = (ramp: Ramp): Pixmap[] =>
    frames(3, 24, 32, (img, f) => {
      const T = (PI * 2) / 32, half = [8, 10, 7][f];
      for (let y = 0; y < 32; y++) {
        const l = half + sin(y * T * 2 + f * 2.1) * 1.1 + sin(y * T * 5 + f) * 0.7, r = half + sin(y * T * 3 + f * 1.7 + 1) * 1.1 + sin(y * T * 4 + f + 2) * 0.7;
        for (let x = 0; x < 24; x++) {
          const d = x + 0.5 - 12, u = d < 0 ? -d / l : d / r;
          if (u > 1) continue;
          const braid = max(...[0, 1, 2].map((i) => 1 - abs(d - sin(y * T + f * 2.1 + i * 2.094) * half * 0.62) / 2.1)), v = (1 - u) * 1.25 + max(0, braid) * 0.55;
          img.put(x, y, u > 0.9 ? ramp[1] : ramp[min(ramp.length - 1, floor(v * 3.5) + 1)]);
        }
      }
      for (let i = 0; i < 5; i++) { const y = (i * 7 + f * 11) % 32, x = i % 2 ? 12 + half : 11 - half; if (x > 0 && x < 23) img.put(x, y, ramp[4]); }
    });
  const orb = (ramp: Ramp): Pixmap[] =>
    frames(3, 12, 12, (img, f) => {
      const h = new Heat().blob(5.5, 5.5, 5.2);
      for (let i = 0; i < 5; i++) { const g = (i / 5) * PI * 2 + f * 0.42; h.limb([[5.5 + cos(g) * 3, 5.5 + sin(g) * 3, 1.5], [5.5 + cos(g + 0.5) * 6, 5.5 + sin(g + 0.5) * 6, 0.3]]); }
      print(img, h, 0, 0, ramp, { grain: 0.12, gain: 1.3, size: 3, seed: f + 1, bright: 1.9 });
      // A small hard crown in the middle of it.
      for (const [x, y] of [[4, 7], [5, 7], [6, 7], [7, 7], [4, 5], [7, 5]] as const) img.put(x, y, ramp[2]);
      for (const [x, y] of [[4, 6], [5, 6], [6, 6], [7, 6], [5, 4], [6, 4]] as const) img.put(x, y, ramp[6]);
    });
  // 28 × 10, lying on the floor: two rings, the rays between them, and a line of light where it will open.
  const seal = frames(3, 28, 10, (img, f) => {
    const ramp = f === 2 ? CRIMSON : SUN, hot = [2, 3, 4][f];
    for (let i = 0; i < 120; i++) { const g = (i / 120) * PI * 2, near = sin(g) > 0; img.put(round(13.5 + cos(g) * 13), round(5.5 + sin(g) * 3.6), ramp[near ? hot + 1 : hot - 1]); if (i % 5 < 3) img.put(round(13.5 + cos(g) * 8.6), round(5.5 + sin(g) * 2.2), ramp[near ? hot : hot - 1]); }
    for (let i = 0; i < 12; i++) { const g = (i / 12) * PI * 2 + 0.26; img.put(round(13.5 + cos(g) * 10.8), round(5.5 + sin(g) * 2.9), ramp[hot + 1]); }
    for (let x = 7; x < 21; x++) img.put(x, 6, ramp[abs(x - 13.5) < 3 + f ? 6 : hot]);
    for (let y = 2 - f > 0 ? 2 - f : 0; y < 6; y++) { img.put(13, y, ramp[5]); img.put(14, y, ramp[y > 3 ? 6 : hot]); }
  });
  return { 'fx.gslash': cut(SUN), 'fx.cslash': cut(CRIMSON), 'fx.beam': beam(SUN), 'fx.cbeam': beam(CRIMSON), 'fx.orb': orb(SUN), 'fx.corb': orb(CRIMSON), 'fx.rune': seal };
}
