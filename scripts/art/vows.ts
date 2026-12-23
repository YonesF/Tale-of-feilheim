/**
 * What the four oath keepers call up (T-131, redrawn in T-173): the sexton's coals, the mourner's brine, the astronomer's
 * star, the apostate's blade and the swords of those who kept their vow. Five rows of 64 × 80 cells, the floor's middle at
 * (32, 72): eight of warning, then ten of strike, of which the first four can hurt (`CAST` in data/vigils.ts).
 * Each stands inside the box the game tests, give or take loose sparks.
 */
import { drift, hash, Heat } from '../lib/heat.ts';
import { Figure, mat } from '../lib/figure.ts';
import { hex, Pixmap, type Color } from '../lib/pixmap.ts';
import { dangerBox } from '../../src/game/world/warning.ts';
import { flare, print, slash } from './blows.ts';
import { sword } from './rig.ts';

const { sin, PI, abs, max, min, round, floor } = Math;
export const VOW_W = 64, VOW_H = 80, VOW_FRAMES = 18;
const OX = 32, OY = 72, WARN = 8;
/** Width, height and colour of each, as `combat/keepers.ts` has them. */
const BOXES = [[30, 25, '#f1783e'], [24, 14, '#40adac'], [18, 64, '#9070d6'], [46, 15, '#cd8b42'], [26, 46, '#cd8b42']] as const;
const ramp = (s: string): Color[] => s.split(' ').map((c) => hex(c));
const COALS = ramp('#241323 #5e2631 #aa4032 #f1783e #ffb050 #ffd98a #fff4c0');
const BRINE = ramp('#081c2a #124456 #21707c #3da6a4 #86eadb #effff3');
const STAR = ramp('#1a1438 #3a2a62 #644696 #9474dc #d0c4ff #ffffff');
const GOLD = ramp('#3a1a22 #7c3a2c #bc6a34 #ecae52 #ffe08a #fffbdc');
const GILT = mat('metal', '#2a1418 #61342a #a56a35 #dfa64a #fbdc86 #fffbe0');
const BLADE = mat('metal', '#1a1220 #4a3436 #8c6450 #cfa070 #f6dca0 #fffdf0');
const CORAL = mat('bone', '#3a1a2e #7a3444 #bd6458 #ee9f7c #ffdcb8');
const COAL = mat('bone', '#0b0809 #1d1416 #382426 #5c3c38 #8a6258');

/** Enough of a canvas for `dangerBox`, so that the warning here is the one the whole game uses. */
const inkOn = (img: Pixmap): CanvasRenderingContext2D => ({
  globalAlpha: 1,
  fillStyle: '#000000',
  fillRect(x: number, y: number, w: number, h: number) {
    const ink = this as { fillStyle: string; globalAlpha: number }, c = hex(ink.fillStyle), a = ink.globalAlpha;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (i < 0 || j < 0 || i >= img.w || j >= img.h) continue;
      const o = (j * img.w + i) * 4, A = img.data[o + 3]! / 255, B = a + A * (1 - a);
      for (let k = 0; k < 3; k++) img.data[o + k] = (((c >>> (24 - 8 * k)) & 255) * a + img.data[o + k]! * A * (1 - a)) / B;
      img.data[o + 3] = B * 255;
    }
  },
} as unknown as CanvasRenderingContext2D);
const figure = (draw: (f: Figure) => void): Pixmap => { const f = new Figure(VOW_W, VOW_H, OX, OY); draw(f); return f.finish(); };
/** What fades is torn away in clumps, still lit along the tear. */
const tear = (img: Pixmap, k: number, c: Color, seed: number): void => {
  if (k <= 0) return;
  const cut = 0.2 + k * 0.62;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (!(img.get(x, y) & 255)) continue;
    const v = drift(x * 0.36, y * 0.3, seed) + (hash(x, y, seed) - 0.5) * 0.12;
    if (v < cut) img.put(x, y, 0); else if (v < cut + 0.05) img.put(x, y, c);
  }
};
const floorCut = (img: Pixmap): void => { for (let y = OY; y < img.h; y++) for (let x = 0; x < img.w; x++) img.put(x, y, 0); };
const sparks = (img: Pixmap, w: number, high: number, t: number, n: number, c: readonly Color[], seed: number): void => {
  for (let i = 0; i < n; i++) {
    const v = 0.5 + hash(i, seed, 1), y = high * v * t * 2.2 - 60 * t * t * v, life = 1 - t * (0.8 + hash(i, seed, 2) * 0.5);
    if (life <= 0 || y < 0) continue;
    const x = (hash(i, seed, 3) - 0.5) * w * (0.8 + t * 0.7);
    img.put(OX + round(x), OY - 2 - round(y), c[c.length - 1 - floor((1 - life) * 3)]!);
    if (life > 0.6 && i % 2) img.put(OX + round(x), OY - 1 - round(y), c[c.length - 3]!);
  }
};

function warning(row: number, f: number): Pixmap {
  const img = new Pixmap(VOW_W, VOW_H), [w, h, c] = BOXES[row]!, u = (f + 1) / WARN;
  dangerBox(inkOn(img), OX - w / 2, OY - h, w, h, c, u);
  // And a sign of what is coming.
  if (row === 0) for (const [x, r] of [[-9, 1.6], [-2, 2.2], [6, 1.8], [11, 1.3]] as const) { const p = figure((g) => { g.ball(x, -1, r, r * 0.8, COAL); g.spot(x, -1, COALS[u > 0.5 ? 5 : 3]!); }); img.blit(p, 0, 0); }
  if (row === 1) for (let i = 0; i < 4; i++) { const y = ((u * 1.6 + i * 0.27) % 1) * 11, x = OX - 9 + i * 6; img.put(x, OY - 3 - round(y), BRINE[4]!); if (y < 7) { img.put(x + 1, OY - 3 - round(y), BRINE[3]!); img.put(x, OY - 4 - round(y), BRINE[5]!); } }
  if (row === 2) flare(img, OX, OY - 62 + round(u * u * 52), 3 + u * 2.6, STAR, f + 1);
  if (row > 2) { const s = u > 0.6 ? round((u - 0.6) * 14) : 0; for (const x of row === 4 ? [-8, 0, 8] : [-16, -5, 6, 17]) for (let y = 0; y < s; y++) { img.put(OX + x, OY - 1 - y, GOLD[y > s - 2 ? 5 : 4]!); if (y < s - 2) img.put(OX + x + 1, OY - 1 - y, GOLD[2]!); } }
  floorCut(img);
  return img;
}

const FIRE_H = [0.72, 1, 1.04, 0.96, 0.8, 0.62, 0.46, 0.32, 0.2, 0.1];
const strikes: ((f: number, t: number) => Pixmap)[] = [
  // Coals tipped out of the censer, and everything they set alight.
  (f, t) => {
    const img = new Pixmap(VOW_W, VOW_H), h = new Heat(), e = FIRE_H[f]!;
    for (let i = -2; i <= 2; i++) h.lick(i * 5.6, 1, (27 - abs(i) * 5.5) * e * (0.86 + 0.18 * sin(f * 1.9 + i * 2.3)), 4.4 * (0.5 + e * 0.5), sin(f * 1.4 + i) * 3.4, f * 1.3 + i);
    print(img, h, OX, OY, COALS, { grain: 0.34, size: 4, rise: f * 5, gain: 1.22, eat: max(0, t - 0.5) * 0.7 });
    const p = figure((g) => { for (const [x, y, r] of [[-12, -1, 1.8], [-6, -1.4, 2.4], [1, -1.2, 2.2], [7, -1.6, 2.6], [12.4, -1, 1.6]] as const) { g.ball(x, y, r, r * 0.8, COAL); g.spot(x, y - 0.6, COALS[max(1, 6 - (f >> 1))]!); g.spot(x + 1, y, COALS[max(1, 4 - (f >> 1))]!); } });
    img.blit(p, 0, 0); floorCut(img); sparks(img, 28, 40, t, 9, COALS, 3);
    return img;
  },
  // Brine throwing itself up, black coral in it.
  (f, t) => {
    const img = new Pixmap(VOW_W, VOW_H), e = [0.7, 1, 1, 0.9, 0.72, 0.54, 0.38, 0.26, 0.15, 0.07][f]!;
    img.blit(figure((g) => { for (const [x, l, a] of [[-7, 13, -2], [0, 17, 1], [7, 12, 3]] as const) { const L = l * min(1, e * 1.15); g.limb([[x, 1, 2], [x + a * 0.4, -L * 0.55, 1.4], [x + a, -L, 0.5]], CORAL, { smooth: true }); if (L > 6) g.limb([[x + a * 0.4, -L * 0.5, 1.1], [x + a * 0.4 + (a < 0 ? 3 : -3), -L * 0.86, 0.4]], CORAL); } }), 0, 0);
    for (let x = -12; x < 12; x++) {
      const crest = (6 + 7 * (0.5 + 0.5 * sin(x * 0.62 + f * 1.1)) * (0.6 + drift(x * 0.4, f * 0.6, 3) * 0.6)) * e * min(1, (12.6 - abs(x + 0.5)) / 3), H = round(crest);
      for (let y = 0; y < H; y++) { const d = H - 1 - y, v = drift(x * 0.3 + f * 0.4, y * 0.5 - f * 0.5, 6); if (d > 2 && v < 0.36) continue; img.put(OX + x, OY - 1 - y, BRINE[d === 0 ? 5 : d === 1 ? 4 : v > 0.6 ? 3 : v > 0.46 ? 2 : 1]!); }
      if (hash(x, f, 9) > 0.7 && e > 0.3) img.put(OX + x, OY - 3 - H - round(hash(x, f, 4) * 4), BRINE[hash(x, f, 5) > 0.5 ? 5 : 4]!);
    }
    floorCut(img); sparks(img, 24, 30, t, 7, BRINE, 5);
    return img;
  },
  // One star, let fall: a shaft of it ragged at both edges, and higher in the middle than at its sides.
  (f, t) => {
    const img = new Pixmap(VOW_W, VOW_H), wide = [4, 9, 9.4, 8.8, 7, 5.4, 4, 2.8, 1.8, 1][f]!;
    for (let x = -10; x < 10; x++) {
      const d = abs(x + 0.5) / wide, top = 64 * (1 - 0.3 * d * d) * (0.9 + 0.14 * hash(x, f >> 1, 3)) + (d < 0.3 ? 4 : 0);
      if (d > 1.12) continue;
      for (let y = 0; y < top; y++) {
        const v = 1 - d + (drift(x * 0.6, y * 0.13 + f * 1.4, 5) - 0.5) * 0.62 - max(0, (y - top + 16) / 16) * 0.5;
        if (v <= 0.05 || (f > 3 && drift(x * 0.5, y * 0.12 + f, 8) < 0.16 + (f - 3) * 0.09)) continue;
        img.put(OX + x, OY - 1 - y, STAR[v > 0.72 ? 5 : v > 0.5 ? 4 : v > 0.3 ? 3 : v > 0.15 ? 2 : 1]!);
      }
    }
    // Where it lands it breaks; its own sky goes up round it, star by star, joined by threads.
    const pts = [[-9, 14], [8, 25], [-7, 37], [9, 50], [-3, 61]] as const, lift = round(t * 9);
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i]!, X = OX + x, Y = OY - y - lift;
      if (f > 1 && f < 8 && i) { const [u, v] = pts[i - 1]!; for (let q = 0.12; q < 0.9; q += 0.09) if (hash(round(q * 11), f, i) > 0.3) img.put(round(OX + u + (x - u) * q), round(OY - v - lift + (v - y) * q), STAR[3]!); }
      if (f > 0 && f < 9) { img.put(X, Y, STAR[5]!); if (f < 7) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) img.put(X + dx, Y + dy, STAR[4]!); }
    }
    if (f < 4) flare(img, OX, OY - 3, [13, 11, 8, 5][f]!, STAR, f + 3);
    floorCut(img); sparks(img, 20, 34, t, 10, STAR, 7);
    return img;
  },
  // The apostate's blade, dragged through the floor: the light of it stands up behind the cut.
  (f, t) => {
    const img = new Pixmap(VOW_W, VOW_H), a = [0.52, 0.86, 1, 1, 1, 1, 1, 1, 1, 1][f]!, w = [10, 12, 11.4, 10, 8, 6, 4.4, 3, 1.8, 1][f]!;
    slash(img, OX, OY + 1, 22.6, -PI + (f > 3 ? (f - 3) * 0.16 : 0), -PI + PI * a, w, GOLD, 1, 0.66, 4);
    if (f && f < 6) slash(img, OX + 1, OY + 1, 15, -PI + f * 0.2, -PI + PI * a * 0.96, w * 0.42, GOLD, 1, 0.6, 9);
    for (let x = -23; x < 23; x++) if (x < -23 + 46 * a && hash(x, 7) > t * 1.05) { img.put(OX + x, OY - 1, GOLD[f < 4 ? 5 : f < 7 ? 3 : 2]!); if (hash(x, 3) > 0.5) img.put(OX + x, OY - 2, GOLD[f < 4 ? 4 : 2]!); }
    tear(img, max(0, t - 0.35) * 1.1, GOLD[4]!, 4);
    floorCut(img); sparks(img, 44, 30, t, 12, GOLD, 11);
    return img;
  },
  // Three swords of those who did not break theirs, thrust up through the stone.
  (f, t) => {
    const out = [0.62, 1, 1.02, 1, 1, 1, 1, 1, 1, 1][f]!, img = figure((g) => {
      for (const [x, l, lean, far] of [[-8, 34, -0.09, 1], [8, 37, 0.08, 1], [0, 47, 0, 0]] as const) { g.shade = far ? -0.7 : 0; sword(g, [x, l * (1 - out) + 7], -PI / 2 + lean, l + 7, far ? 2 : 2.7, BLADE, GILT, { guard: 1, grip: 1, runes: f < 5 ? [GOLD[5]!, GOLD[4]!] : [GOLD[2]!] }); } g.shade = 0;
      for (let i = 0; i < 7; i++) g.ball(-11 + i * 3.7, -0.4 - hash(i, 3), 1.5 + hash(i, 1), 1.3, COAL);
    });
    tear(img, max(0, t - 0.4) * 1.6, GOLD[4]!, 12);
    if (f < 3) { const h = new Heat(); for (const x of [-8, 0, 8]) h.lick(x, 1, [16, 12, 7][f]!, 3.4, (x / 8) * 3, f + x); const q = new Pixmap(VOW_W, VOW_H); print(q, h, OX, OY, GOLD, { grain: 0.3, gain: 1.1, size: 3, seed: f }); for (let y = 0; y < VOW_H; y++) for (let x = 0; x < VOW_W; x++) if ((q.get(x, y) & 255) && !((img.get(x, y) & 255) && hash(x, y) > 0.4)) img.put(x, y, q.get(x, y)); }
    floorCut(img); sparks(img, 26, 46, t, 11, GOLD, 13);
    return img;
  },
];

export function paintVows(): Pixmap {
  const sheet = new Pixmap(VOW_FRAMES * VOW_W, BOXES.length * VOW_H);
  BOXES.forEach((_, row) => { for (let f = 0; f < VOW_FRAMES; f++) sheet.blit(f < WARN ? warning(row, f) : strikes[row]!(f - WARN, (f - WARN) / (VOW_FRAMES - WARN)), f * VOW_W, row * VOW_H); });
  return sheet;
}
