/**
 * The wardens of Stjernheim, painted at native size from shaded solids: one light from the upper left, five tones to
 * a material, an ink outline, and the lit parts laid on top of the ink so eyes and glass read in the dark.
 *
 * One row per foe, FRAMES columns: idle ×2, move ×2, first warning and blow, second warning and blow, rest.
 */
import { hex, mix, Pixmap, rng, withAlpha, type Color } from '../lib/pixmap.ts';

export const CELL = 56;
export const FEET = 52;
export const FRAMES = 9;
export const ROWS = ['sentry', 'acolyte', 'lensbearer', 'cometling', 'umbral', 'prismknight', 'wanderstar'] as const;
export const BOSS = { cell: 88, feet: 82, frames: 10 };

type Ramp = readonly Color[];
const ramp = (...c: string[]): Ramp => c.map((h) => hex(h));
const INK = hex('0b0a24');
const BRASS = ramp('3d2435', '74422f', 'b0743a', 'e8b45a', 'ffe9a8');
const NIGHT = ramp('14122f', '231f4c', '3b2a6b', '5a45a0', '8a74d6');
const VIOLET = ramp('28163f', '46256a', '6c3f9c', '9a68cf', 'cfa6f4');
const IVORY = ramp('5c4a62', '9a7f86', 'd6bca0', 'fff4d0', 'ffffff');
const GLASS = ramp('173760', '256596', '3fa7d0', '6fe3ff', 'e6fdff');
const ROSE = ramp('5a2050', '9c3b78', 'd9629f', 'ff8fc7', 'ffe0f0');
const FLAME = ramp('7c2a52', 'd5504f', 'ff9b4a', 'ffd27a', 'fff9dc');
const VOID = ramp('05040f', '0d0a22', '1a1238', '31205c', '5b3a94');
const CYAN = hex('6fe3ff');
const WHITE = hex('ffffff');

const L = [-0.52, -0.66, 0.54] as const;
const tone = (r: Ramp, nx: number, ny: number, k = 0): Color => {
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const d = nx * L[0] + ny * L[1] + nz * L[2];
  return r[Math.max(0, Math.min(r.length - 1, Math.floor((d * 0.62 + 0.42) * r.length + k)))]!;
};

/** A lit ellipsoid. */
function ball(p: Pixmap, x: number, y: number, rx: number, ry: number, r: Ramp, k = 0): void {
  for (let j = Math.floor(y - ry); j <= y + ry; j++)
    for (let i = Math.floor(x - rx); i <= x + rx; i++) {
      const nx = (i + 0.5 - x) / rx;
      const ny = (j + 0.5 - y) / ry;
      if (nx * nx + ny * ny <= 1) p.set(i, j, tone(r, nx, ny, k));
    }
}

/** A lit tapering limb. */
function limb(p: Pixmap, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, r: Ramp, k = 0): void {
  const len = Math.max(0.01, Math.hypot(x1 - x0, y1 - y0));
  const ux = (x1 - x0) / len;
  const uy = (y1 - y0) / len;
  const pad = Math.max(w0, w1) + 1;
  for (let j = Math.floor(Math.min(y0, y1) - pad); j <= Math.max(y0, y1) + pad; j++)
    for (let i = Math.floor(Math.min(x0, x1) - pad); i <= Math.max(x0, x1) + pad; i++) {
      const dx = i + 0.5 - x0;
      const dy = j + 0.5 - y0;
      const t = Math.max(0, Math.min(1, (dx * ux + dy * uy) / len));
      const ox = dx - ux * len * t;
      const oy = dy - uy * len * t;
      const w = w0 + (w1 - w0) * t;
      const d = Math.hypot(ox, oy);
      if (d <= w) p.set(i, j, tone(r, ox / w, oy / w, k));
    }
}

/** Cloth: a stack of rows between two edges, folded by a wave and lit from the left. */
function cloth(p: Pixmap, rows: ReadonlyArray<readonly [y: number, l: number, r: number]>, r: Ramp, fold = 0.8, shift = 0): void {
  for (let n = 1; n < rows.length; n++) {
    const [y0, l0, r0] = rows[n - 1]!;
    const [y1, l1, r1] = rows[n]!;
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0);
      const a = l0 + (l1 - l0) * t;
      const b = r0 + (r1 - r0) * t;
      for (let x = Math.round(a); x < Math.round(b); x++) {
        const u = ((x + 0.5 - a) / (b - a)) * 2 - 1;
        const wave = Math.sin(u * 7 + y * 0.12 + shift) * fold;
        p.set(x, y, tone(r, u * 0.92, -0.15, wave));
      }
    }
  }
}

function poly(p: Pixmap, pts: ReadonlyArray<readonly [number, number]>, c: Color): void {
  const ys = pts.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const xs: number[] = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length]!;
      if (a[1] <= y + 0.5 !== b[1] <= y + 0.5) xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    });
    xs.sort((m, n) => m - n);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]!); x < Math.round(xs[i + 1]!); x++) p.set(x, y, c);
  }
}

/** A ring seen at a tilt, lit by its angle. */
function hoop(p: Pixmap, x: number, y: number, rx: number, ry: number, r: Ramp, from = 0, to = Math.PI * 2): void {
  const n = Math.ceil((rx + ry) * 5);
  for (let i = 0; i <= n; i++) {
    const a = from + ((to - from) * i) / n;
    p.set(Math.floor(x + Math.cos(a) * rx), Math.floor(y + Math.sin(a) * ry), tone(r, Math.cos(a) * 0.8, Math.sin(a) * 0.8));
  }
}

function spark(p: Pixmap, x: number, y: number, n: number, c: Color, core = WHITE): void {
  for (let i = 1; i <= n; i++) {
    const a = withAlpha(c, 255 - Math.round((i / (n + 1)) * 150));
    p.set(x - i, y, a);
    p.set(x + i, y, a);
    p.set(x, y - i, a);
    p.set(x, y + i, a);
  }
  p.set(x, y, core);
}

/** An astrolabe with legs: it wears its dial as a head and carries the ring it throws. */
function sentry(p: Pixmap, f: number): void {
  const x = 26;
  const g = FEET;
  const step = f === 2 ? 3 : f === 3 ? -3 : 0;
  const bob = f === 1 || f === 3 ? 1 : f === 8 ? 4 : 0;
  const air = f === 6 ? 9 : 0;
  const lean = f === 4 ? -3 : f === 5 ? 3 : f === 8 ? 3 : 0;
  const base = g - air;
  limb(p, x - 3, base - 11 + bob, x - 5 - step, base - 2, 2.4, 1.9, BRASS, -1);
  limb(p, x - 5 - step, base - 2, x - 2 - step, base - 1, 1.9, 1.5, BRASS, -1);
  limb(p, x + 3, base - 11 + bob, x + 4 + step, base - 2, 2.4, 1.9, BRASS);
  limb(p, x + 4 + step, base - 2, x + 7 + step, base - 1, 1.9, 1.5, BRASS);
  // A warden's tabard over a brass drum.
  ball(p, x + lean * 0.4, base - 16 + bob, 7.5, 7, BRASS, -0.4);
  cloth(p, [[base - 20 + bob, x - 5 + lean, x + 6 + lean], [base - 12 + bob, x - 5, x + 6], [base - 5 + bob, x - 4, x + 4]], NIGHT, 0.9);
  for (let i = 0; i < 3; i++) p.set(x - 2 + i * 2, base - 10 + bob + (i % 2) * 2, BRASS[4]!);
  // The dial.
  const hx = x + lean;
  const hy = base - 29 + bob;
  ball(p, hx, hy, 7.5, 7.5, BRASS);
  ball(p, hx + 0.5, hy + 0.5, 5.3, 5.3, NIGHT, -1);
  p.outline(INK);
  const arm: readonly [number, number] = f === 4 ? [x - 10, base - 27] : f === 5 ? [x + 13, base - 18] : f === 6 ? [x + 8, base - 35] : f === 7 ? [x + 11, base - 6] : [x + 10, base - 13 + bob];
  const over = new Pixmap(p.w, p.h);
  limb(over, x + lean * 0.6, base - 20 + bob, arm[0], arm[1], 2, 1.7, BRASS);
  if (f !== 5) {
    hoop(over, arm[0], arm[1], 6, 6, BRASS);
    hoop(over, arm[0], arm[1], 5, 5, IVORY);
    for (let i = 0; i < 6; i++) over.set(Math.floor(arm[0] + Math.cos(i * 1.05) * 7), Math.floor(arm[1] + Math.sin(i * 1.05) * 7), BRASS[4]!);
  }
  over.outline(INK);
  p.blit(over, 0, 0);
  const a = [0.2, 0.5, 1.1, 1.6, 3.9, 5.8, 4.7, 1.5, 2.2][f]!;
  p.line(hx, hy, hx + Math.cos(a) * 4, hy + Math.sin(a) * 4, GLASS[3]!);
  p.line(hx, hy, hx - Math.sin(a) * 3, hy + Math.cos(a) * 3, GLASS[2]!);
  if (f === 8) p.set(hx, hy, GLASS[1]!);
  else spark(p, hx, hy, f === 4 || f === 6 ? 3 : 1, CYAN);
}

/** A robe with nobody's feet in it and a star where the face was. */
function acolyte(p: Pixmap, f: number): void {
  const x = 27;
  const g = FEET - 7 + (f === 1 || f === 3 ? -1 : 0) + (f === 8 ? 4 : 0);
  const lean = f === 2 || f === 3 ? 2 : f === 8 ? 3 : 0;
  const wide = f === 5 || f === 7 ? 3 : 0;
  // Hem in tatters.
  cloth(p, [[g - 24, x - 4 + lean, x + 5 + lean], [g - 16, x - 6 + lean, x + 7 + lean], [g - 6, x - 7 - wide, x + 8 + wide], [g, x - 6 - wide, x + 6 + wide]], VIOLET, 1.1, f * 0.6);
  for (let i = -6; i <= 5; i += 2) {
    const h = 2 + ((i * 7 + f * 3 + 60) % 5);
    p.vline(x + i, g - 1, g + h - 1, VIOLET[(i + 8) % 3]!);
  }
  for (let i = -5; i < 7; i++) if ((i + 20) % 3) p.set(x + i, g - 4, BRASS[3]!);
  cloth(p, [[g - 24, x - 1 + lean, x + 3 + lean], [g - 5, x - 1, x + 3]], NIGHT, 0.4);
  ball(p, x + lean, g - 29, 6.8, 7.2, VIOLET);
  limb(p, x - 3 + lean, g - 34, x - 8 + lean, g - 37, 2.6, 0.8, VIOLET);
  ball(p, x + 1.6 + lean, g - 28, 4.6, 5, VOID);
  const hands: ReadonlyArray<readonly [number, number]> =
    f === 4 ? [[x - 9, g - 33], [x + 12, g - 35]] : f === 5 ? [[x - 12, g - 20], [x + 14, g - 20]] : f === 6 ? [[x - 3, g - 18], [x + 6, g - 18]] : f === 7 ? [[x - 13, g - 26], [x + 14, g - 26]] : f === 8 ? [[x - 3, g - 10], [x + 8, g - 9]] : [[x - 6, g - 14], [x + 9, g - 15]];
  for (const [hx, hy] of hands) {
    limb(p, x + lean + (hx < x ? -3 : 4), g - 21, hx, hy, 2.6, 3, VIOLET, hx < x ? -1 : 0);
    p.rect(hx - 1, hy - 1, 2, 2, IVORY[3]!);
  }
  p.outline(INK);
  for (let i = 0; i < 7; i++) p.set(x - 4 + ((i * 5) % 9), g - 8 - ((i * 7) % 12), withAlpha(GLASS[4]!, 190));
  const face = f === 8 ? 1 : f === 4 || f === 6 ? 4 : 2;
  spark(p, x + 2 + lean, g - 28, face, f === 6 || f === 7 ? ROSE[3]! : BRASS[4]!);
  if (f >= 4 && f < 8) for (const [hx, hy] of hands) spark(p, hx, hy - 3, 2, f < 6 ? BRASS[4]! : ROSE[3]!);
}

/** Keeper of a ground lens as wide as they are: goggles, long coat, and the glass on a brass staff. */
function lensbearer(p: Pixmap, f: number): void {
  const x = 22;
  const g = FEET;
  const step = f === 2 ? 2 : f === 3 ? -2 : 0;
  const bob = f === 1 || f === 3 ? 1 : f === 8 ? 3 : 0;
  limb(p, x - 2, g - 8, x - 3 - step, g - 1, 2, 1.8, NIGHT, -1);
  limb(p, x + 3, g - 8, x + 3 + step, g - 1, 2, 1.8, NIGHT);
  p.rect(x - 4 - step, g - 2, 4, 2, BRASS[1]!);
  p.rect(x + 2 + step, g - 2, 4, 2, BRASS[2]!);
  cloth(p, [[g - 23 + bob, x - 4, x + 5], [g - 14 + bob, x - 5, x + 5], [g - 4, x - 7, x + 6]], NIGHT, 0.9, 1);
  p.vline(x + 1, g - 21 + bob, g - 5, BRASS[2]!);
  for (let i = 0; i < 4; i++) p.set(x + 3, g - 20 + bob + i * 4, BRASS[4]!);
  cloth(p, [[g - 24 + bob, x - 5, x + 6], [g - 20 + bob, x - 6, x + 7]], BRASS, 0.5);
  ball(p, x + 1, g - 28 + bob, 4.8, 5, IVORY, -0.6);
  cloth(p, [[g - 35 + bob, x - 2, x + 4], [g - 31 + bob, x - 5, x + 6]], NIGHT, 0.6);
  p.hline(x - 6, x + 8, g - 31 + bob, BRASS[3]!);
  p.rect(x + 1, g - 29 + bob, 5, 3, BRASS[1]!);
  p.outline(INK);
  p.rect(x + 2, g - 28 + bob, 2, 1, CYAN);
  p.set(x + 5, g - 28 + bob, WHITE);
  // The glass.
  const at: readonly [number, number] = f === 4 || f === 5 ? [x + 13, g - 14] : f === 6 ? [x + 9, g - 33] : f === 7 ? [x + 12, g - 16] : f === 8 ? [x + 12, g - 6] : [x + 12, g - 20 + bob];
  const o = new Pixmap(p.w, p.h);
  limb(o, at[0] - 1, at[1], at[0] - 3, Math.min(g - 1, at[1] + 19), 1.2, 1.2, BRASS);
  limb(o, x + 2, g - 19 + bob, at[0] - 2, Math.min(g - 6, at[1] + 7), 2, 1.7, NIGHT, 0.6);
  const rx = f === 4 || f === 5 ? 4 : 7;
  ball(o, at[0], at[1], rx, 8, BRASS);
  ball(o, at[0], at[1], rx - 1.8, 6.2, GLASS, f === 8 ? -2 : f === 4 || f === 6 ? 1 : 0);
  o.outline(INK);
  p.blit(o, 0, 0);
  p.line(at[0] - 2, at[1] - 3, at[0], at[1] - 5, WHITE);
  if (f >= 4 && f < 8) spark(p, at[0] + (f < 6 ? 2 : 0), at[1], f % 2 ? 5 : 3, f < 6 ? GLASS[4]! : BRASS[4]!);
}

/** A comet that has not finished falling. */
function cometling(p: Pixmap, f: number): void {
  const x = 28;
  const y = FEET - 8 + (f === 8 ? 1 : 0);
  const dive = f === 5 || f === 4;
  const n = f % 4;
  for (let i = 0; i < 4; i++) {
    const sway = Math.sin(n * 1.6 + i * 1.3) * 2.4;
    const h = (f === 8 ? 9 : dive ? 26 : 17) - i * 2;
    limb(p, x + (i - 1.5) * 3, y - 2, x + (i - 1.5) * 2 - 4 + sway, y - h, 3.6, 0.5, FLAME, i % 2 ? 0 : -1);
  }
  limb(p, x, y - 3, x - 2 + Math.sin(n * 1.6), y - (dive ? 17 : 11), 3, 0.5, FLAME, 1.5);
  ball(p, x, y, 7.4, 7, f === 4 ? ROSE : FLAME, f === 8 ? -1.4 : 0.1);
  p.outline(INK);
  for (const [cx, cy] of [[-4, 2], [2, 4], [-2, -4]] as const) p.rect(x + cx, y + cy, 2, 1, FLAME[1]!);
  const open = f === 8 ? 1 : 3;
  for (const e of [0, 5]) {
    p.rect(x - 1 + e, y - 2, 2, open, INK);
    if (f !== 8) p.set(x - 1 + e, y - 2, WHITE);
  }
  if (f === 4) spark(p, x + 1, y + 7, 4, FLAME[4]!);
}

/** A hole the size of a footstool, wearing what it has eaten. */
function umbral(p: Pixmap, f: number): void {
  const x = 28;
  const g = FEET;
  const puff = [0, 1, 0, 1, -2, 3, 3, 5, -4][f]!;
  const w = 12 + puff * 0.4;
  const h = 15 + puff;
  for (let i = 0; i < 5; i++) {
    const a = -2.6 + i * 0.52;
    const n = (f === 4 ? 11 : f === 5 ? 7 : f === 8 ? 3 : 6) + (i % 2) * 2;
    limb(p, x + Math.cos(a) * w * 0.7, g - 6 + Math.sin(a) * h * 0.55, x + Math.cos(a) * (w + n * 0.6), g - 6 + Math.sin(a) * (h * 0.7 + n), 2.4, 0.4, GLASS, i % 2 ? 0 : -1);
  }
  ball(p, x, g - h * 0.46, w, h * 0.55, VOID, 0.4);
  p.rect(x - w + 2, g - 2, w * 2 - 3, 2, VOID[2]!);
  for (let i = -3; i <= 3; i++) limb(p, x + i * 3.6, g - 3, x + i * 4.4, g - 1, 1.6, 1.1, VOID, 1);
  p.outline(INK);
  const y = g - h * 0.46;
  hoop(p, x, y, w + 4, 4, f === 6 || f === 7 ? ROSE : VIOLET, 0.15, Math.PI - 0.15);
  hoop(p, x, y + 1, w + 2, 3, f === 6 || f === 7 ? ROSE : GLASS, 0.3, Math.PI - 0.3);
  const gape = f === 6 || f === 7 ? 4.6 : f === 8 ? 1.4 : 3;
  ball(p, x + 3, y - 1, gape + 1, gape, f === 6 || f === 7 ? ROSE : VIOLET, 0.5);
  ball(p, x + 3, y - 1, gape, gape - 1, VOID, -1);
  if (f !== 8) p.set(x + 4, y - 2, WHITE);
}

/** Armour of stained glass behind a door of it. */
function prismknight(p: Pixmap, f: number): void {
  const x = 24;
  const g = FEET;
  const step = f === 2 ? 3 : f === 3 ? -2 : f === 5 ? 6 : 0;
  const bob = f === 1 || f === 3 ? 1 : f === 8 ? 4 : 0;
  const lean = f === 4 ? -2 : f === 5 ? 5 : f === 8 ? 4 : 0;
  limb(p, x - 3, g - 14 + bob, x - 5 - step, g - 2, 3.4, 2.6, GLASS, -1.3);
  limb(p, x + 3, g - 14 + bob, x + 4 + step, g - 2, 3.4, 2.6, GLASS, -0.4);
  p.rect(x - 8 - step, g - 3, 7, 3, GLASS[1]!);
  p.rect(x + 2 + step, g - 3, 7, 3, GLASS[2]!);
  cloth(p, [[g - 17 + bob, x - 6 + lean * 0.4, x + 6 + lean * 0.4], [g - 8 + bob, x - 8, x + 8]], ROSE, 1, f);
  ball(p, x + lean * 0.7, g - 22 + bob, 8.2, 7.6, GLASS);
  // Facets: one hard light plane and one dark.
  poly(p, [[x - 5 + lean * 0.7, g - 27 + bob], [x + 1 + lean * 0.7, g - 28 + bob], [x - 2 + lean * 0.7, g - 18 + bob]], GLASS[4]!);
  poly(p, [[x + 2 + lean * 0.7, g - 26 + bob], [x + 7 + lean * 0.7, g - 22 + bob], [x + 2 + lean * 0.7, g - 16 + bob]], ROSE[2]!);
  for (const s of [-1, 1]) poly(p, [[x + s * 5 + lean, g - 30 + bob], [x + s * 12 + lean, g - 31 + bob], [x + s * 9 + lean, g - 22 + bob]], s < 0 ? GLASS[3]! : GLASS[1]!);
  ball(p, x + 1 + lean, g - 33 + bob, 5, 5.6, GLASS, -0.5);
  for (const s of [-3, 0, 3]) limb(p, x + 1 + s * 0.7 + lean, g - 37 + bob, x + 1 + s * 1.7 + lean, g - 43 + bob + Math.abs(s), 1.6, 0.4, s ? ROSE : GLASS, 0.7);
  p.outline(INK);
  p.rect(x + 1 + lean, g - 34 + bob, 5, 2, INK);
  p.rect(x + 3 + lean, g - 34 + bob, 2, 1, f === 8 ? GLASS[2]! : hex('fff4d0'));
  const o = new Pixmap(p.w, p.h);
  // Lance, then door.
  const tip: readonly [number, number, number, number] = f === 4 ? [x - 12, g - 14, x + 8, g - 17] : f === 5 ? [x + 2, g - 13, x + 31, g - 12] : f === 8 ? [x - 4, g - 5, x + 19, g - 1] : [x - 5, g - 8 + bob, x + 13, g - 39 + bob];
  limb(o, tip[0], tip[1], tip[2], tip[3], 1.9, 0.6, IVORY);
  limb(o, tip[0] + (tip[2] - tip[0]) * 0.55, tip[1] + (tip[3] - tip[1]) * 0.55, tip[2], tip[3], 2.6, 0.4, GLASS, 0.9);
  const sx = x + (f === 5 ? -6 : f === 8 ? 16 : f === 6 ? 14 : f === 7 ? 9 : 10);
  const sy = g - (f === 6 ? 22 : f === 8 ? 9 : 16) + bob;
  if (f !== 7) {
    const h = f === 8 ? 8 : 12;
    poly(o, [[sx, sy - h], [sx + 6, sy - h + 5], [sx + 5, sy + h - 4], [sx, sy + h], [sx - 5, sy + h - 4], [sx - 6, sy - h + 5]], GLASS[2]!);
    poly(o, [[sx, sy - h], [sx, sy], [sx - 6, sy - h + 5]], GLASS[4]!);
    poly(o, [[sx, sy - h], [sx + 6, sy - h + 5], [sx, sy]], ROSE[3]!);
    poly(o, [[sx, sy], [sx + 6, sy - h + 5], [sx + 5, sy + h - 4]], VIOLET[3]!);
    poly(o, [[sx, sy], [sx - 5, sy + h - 4], [sx, sy + h]], GLASS[1]!);
    o.vline(sx, sy - h + 1, sy + h - 2, BRASS[3]!);
    o.hline(sx - 5, sx + 5, sy, BRASS[3]!);
  }
  o.outline(INK);
  p.blit(o, 0, 0);
  if (f !== 7) spark(p, sx, sy, f === 6 ? 5 : 1, hex('fff4d0'));
  if (f === 4 || f === 5) spark(p, tip[2], tip[3], 3, GLASS[4]!);
}

/** A star that got down and likes it here. */
function wanderstar(p: Pixmap, f: number): void {
  const x = 28;
  const y = FEET - 9 - (f === 1 || f === 2 ? 1 : 0);
  const spin = [0, 0.08, 0.3, -0.3, 0.2, -0.2, 0, 0, 0][f]!;
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + spin;
    const r = i % 2 ? 4 : 9;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r] as const;
  });
  const k = f === 2 ? 2 : f === 3 ? -2 : 0;
  p.vline(x - 2 + k, y + 5, FEET - 1, BRASS[2]!);
  p.vline(x + 2 - k, y + 5, FEET - 1, BRASS[3]!);
  poly(p, pts, BRASS[3]!);
  for (let i = 0; i < 10; i += 2) poly(p, [[x, y], pts[i]!, pts[(i + 1) % 10]!], i < 6 && i > 0 ? BRASS[3]! : BRASS[4]!);
  p.outline(INK);
  p.rect(x - 2, y - 1, 1, 2, INK);
  p.rect(x + 2, y - 1, 1, 2, INK);
  p.hline(x, x + 1, y + 2, FLAME[1]!);
  p.set(x - 3, y + 1, ROSE[3]!);
  p.set(x + 4, y + 1, ROSE[3]!);
  spark(p, x - 4, y - 6, 2, WHITE);
}

const PAINT = { sentry, acolyte, lensbearer, cometling, umbral, prismknight, wanderstar };

export function paintStarFoes(): Pixmap {
  const sheet = new Pixmap(CELL * FRAMES, CELL * ROWS.length);
  ROWS.forEach((kind, row) => {
    for (let f = 0; f < FRAMES; f++) {
      const cell = new Pixmap(CELL, CELL);
      PAINT[kind](cell, f);
      sheet.blit(cell, f * CELL, row * CELL);
    }
  });
  return sheet;
}

/**
 * Sorenna: tall, crowned by the dial she stopped, in a gown cut from the night she kept.
 * Frames: idle ×2, drift, cut raised, cut, arms lifted, arms lifted (bright), gathering, falling, down.
 */
export function paintSorenna(): Pixmap {
  const { cell, feet: g, frames } = BOSS;
  const sheet = new Pixmap(cell * frames, cell);
  const rand = rng(404);
  const stars = Array.from({ length: 34 }, () => [rand(), rand()] as const);
  for (let f = 0; f < frames; f++) {
    const p = new Pixmap(cell, cell);
    const x = 40;
    const down = f === 9 ? 16 : f === 7 ? 2 : 0;
    const bob = f === 1 ? 1 : 0;
    const lean = f === 2 ? 2 : f === 3 ? -3 : f === 4 ? 5 : f === 9 ? 7 : 0;
    const top = g - 52 + down + bob;
    const hx = x + lean;
    // The dial behind her head.
    const dial = new Pixmap(cell, cell);
    const dy = top + 5;
    for (const r of [15, 14]) hoop(dial, hx - 1, dy, r, r, BRASS);
    hoop(dial, hx - 1, dy, 11, 11, GLASS);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const n = i % 3 ? 17 : 20;
      limb(dial, hx - 1 + Math.cos(a) * 14, dy + Math.sin(a) * 14, hx - 1 + Math.cos(a) * n, dy + Math.sin(a) * n, i % 3 ? 0.8 : 1.3, 0.4, BRASS);
    }
    dial.outline(INK);
    p.blit(dial, 0, 0);
    // Hair, falling past the waist and lifted by nothing.
    const hair = new Pixmap(cell, cell);
    for (let i = 0; i < 6; i++) {
      const s = Math.sin(f * 1.1 + i) * 2;
      limb(hair, hx - 3, top + 5 + i, hx - 10 - i * 1.4 + s, top + 25 + i * 3.4, 3.6, 0.8, NIGHT, i % 2 ? 0.5 : -0.5);
    }
    hair.outline(INK);
    p.blit(hair, 0, 0);
    const body = new Pixmap(cell, cell);
    const sway = f === 2 ? -5 : f === 4 ? -6 : Math.sin(f * 2) * 1.5;
    cloth(body, [[top + 12, hx - 5, hx + 6], [top + 22, hx - 4, hx + 5], [top + 27, hx - 5, hx + 6], [Math.min(g - 8, top + 42), x - 10 + sway * 0.5, x + 10], [g, x - 15 + sway, x + 15 - (f === 9 ? -6 : 0)]], NIGHT, 1, f * 0.5);
    // Where the gown meets the floor it is still evening.
    for (let y = g - 9; y < g; y++)
      for (let i = 0; i < cell; i++) if (body.get(i, y) & 255) body.set(i, y, withAlpha(mix(hex('d9629f'), hex('ffd27a'), (y - g + 9) / 9), 60 + (y - g + 9) * 18));
    for (const [u, v] of stars) {
      const sy = Math.round(top + 24 + v * (g - top - 28));
      const sx = Math.round(x - 12 + u * 24);
      if (body.get(sx, sy) & 255) body.set(sx, sy, u > 0.7 ? WHITE : withAlpha(GLASS[4]!, 210));
    }
    // Bodice, belt, collar.
    cloth(body, [[top + 11, hx - 4, hx + 5], [top + 13, hx - 6, hx + 7], [top + 21, hx - 5, hx + 6]], VIOLET, 0.5, 2);
    body.hline(hx - 3, hx + 4, top + 11, BRASS[3]!);
    body.hline(hx - 5, hx + 5, top + 22, BRASS[3]!);
    body.hline(hx - 5, hx + 5, top + 23, BRASS[2]!);
    body.rect(hx, top + 14, 2, 6, BRASS[3]!);
    ball(body, hx + 1, top + 5, 5, 6, IVORY, 0.2);
    ball(body, hx - 1, top + 2, 6, 4.6, NIGHT, 0.2);
    limb(body, hx - 5, top + 3, hx - 5, top + 13, 2, 1.4, NIGHT);
    for (const [i, h] of [[-4, 4], [-1, 7], [2, 8], [5, 5]] as const) limb(body, hx + i, top - 1, hx + i * 1.3, top - 1 - h, 1.2, 0.4, BRASS, 0.6);
    body.outline(INK);
    p.blit(body, 0, 0);
    // Eyes closed: she has not looked at it in a long time. They open when she is down.
    if (f === 9) {
      p.rect(hx + 1, top + 5, 1, 2, GLASS[3]!);
      p.rect(hx + 4, top + 5, 1, 2, GLASS[3]!);
    } else {
      p.hline(hx + 1, hx + 2, top + 6, INK);
      p.hline(hx + 4, hx + 5, top + 6, INK);
    }
    p.set(hx + 4, top + 9, ROSE[2]!);
    const hands: ReadonlyArray<readonly [number, number]> =
      f === 3 ? [[hx - 13, top + 4], [hx - 7, top - 2]] : f === 4 ? [[hx + 13, top + 25], [hx + 17, top + 21]] : f === 5 || f === 6 ? [[hx - 16, top - 1], [hx + 17, top - 1]] : f === 7 ? [[hx - 8, top + 18], [hx + 10, top + 18]] : f === 8 ? [[hx + 4, top + 34], [hx + 8, top + 34]] : f === 9 ? [[hx + 13, g - 4], [hx - 10, g - 6]] : [[hx - 9, top + 27 + bob], [hx + 13, top + 24 + bob]];
    const arms = new Pixmap(cell, cell);
    hands.forEach(([ax, ay], i) => {
      const s = i ? 1 : -1;
      limb(arms, hx + s * 4, top + 14, (hx + ax) / 2 + s * 3, (top + 14 + ay) / 2 + 2, 3, 2.8, VIOLET, i ? 0 : -0.8);
      limb(arms, (hx + ax) / 2 + s * 3, (top + 14 + ay) / 2 + 2, ax, ay, 2.6, 1.5, VIOLET, i ? 0.4 : -0.6);
      ball(arms, ax, ay, 1.6, 1.6, IVORY);
      limb(arms, (hx + ax) / 2 + s * 3, (top + 14 + ay) / 2 + 4, (hx + ax) / 2 + s * 3, (top + 14 + ay) / 2 + 12, 2.2, 0.5, NIGHT, 0.6);
    });
    // The crescent: her only weapon, and the hour hand of the dial.
    const [bx, by] = hands[1]!;
    const turn = f === 3 ? -2.3 : f === 4 ? 0.5 : f === 8 ? 1.57 : f === 9 ? 0.15 : -1.25;
    if (f !== 5 && f !== 6 && f !== 7) {
      limb(arms, bx - Math.cos(turn) * 6, by - Math.sin(turn) * 6, bx + Math.cos(turn) * 16, by + Math.sin(turn) * 16, 1.1, 1, BRASS);
      for (let i = 0; i <= 26; i++) {
        const a = turn - 1.5 + (i / 26) * 3;
        const w = Math.sin((i / 26) * Math.PI) * 2.6;
        ball(arms, bx + Math.cos(turn) * 12 + Math.cos(a) * 10, by + Math.sin(turn) * 12 + Math.sin(a) * 10, w + 0.5, w + 0.5, i % 5 ? IVORY : GLASS, 0.8);
      }
    }
    arms.outline(INK);
    p.blit(arms, 0, 0);
    if (f === 5 || f === 6 || f === 7) for (const [ax, ay] of hands) spark(p, ax, ay - 4, f === 6 ? 6 : 3, f === 7 ? ROSE[3]! : BRASS[4]!);
    spark(p, hx + 1, top - 10, f === 6 ? 5 : 2, BRASS[4]!);
    sheet.blit(p, f * cell, 0);
  }
  return sheet;
}
