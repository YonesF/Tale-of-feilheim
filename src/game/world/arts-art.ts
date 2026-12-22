/**
 * What the bosses throw (T-151), painted in code. Things that fly are small pictures of four frames, painted once each
 * into a canvas with a dark edge; beams, fronts, pools and what drags at you are drawn as they are. Every art shows
 * itself before it can hurt: where it will lie, where it comes from, or the line it will take.
 */
import { line, place, type Arsenal, type Shot } from '../combat/arts.ts';
import { AILS, SILK, type Ail } from '../data/arts.ts';
import { drawBane, lightBane } from './banes-art.ts';

type Ink = CanvasRenderingContext2D;
const OUT = '#0b0910';
const { PI, sin, cos, abs, max, min, round, floor, hypot, atan2 } = Math;

/** Paints about a middle of (0, 0). */
class Pen {
  readonly g: Ink;
  readonly o: number;
  constructor(g: Ink, o: number) {
    this.g = g;
    this.o = o;
  }
  r(c: string, x: number, y: number, w = 1, h = 1): void {
    this.g.fillStyle = c;
    this.g.fillRect(round(x) + this.o, round(y) + this.o, round(w), round(h));
  }
  e(c: string, x: number, y: number, rx: number, ry = rx): void {
    this.g.fillStyle = c;
    for (let j = -floor(ry); j <= ry; j++) {
      const q = floor(rx * Math.sqrt(max(0, 1 - (j / (ry + 0.35)) ** 2)) + 0.35);
      this.g.fillRect(round(x) - q + this.o, round(y) + j + this.o, q * 2 + 1, 1);
    }
  }
  l(c: string, x0: number, y0: number, x1: number, y1: number, t = 1): void {
    const n = max(1, Math.ceil(hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) this.r(c, x0 + ((x1 - x0) * i) / n - (t - 1) / 2, y0 + ((y1 - y0) * i) / n - (t - 1) / 2, t, t);
  }
  ring(c: string, r: number, from = 0, to = 2 * PI): void {
    const n = Math.ceil(r * 7);
    for (let i = 0; i <= n; i++) {
      const t = from + ((to - from) * i) / n;
      this.r(c, cos(t) * r, sin(t) * r);
    }
  }
}

/** `turn`: 0 as painted, faced the way it goes; 1 pointed along its way; 2 tumbling; 3 never turned. */
interface Look { turn: 0 | 1 | 2 | 3; rate?: number; paint(p: Pen, f: number): void }

const flame = (a: string, b: string, c: string, h = 6): Look => ({ turn: 3, paint(p, f) {
  const s = [0, 1, 0, -1][f]!;
  p.e(a, 0, 1, 4, 4);
  for (let i = 0; i < h; i++) p.r(a, round(s * (i / 3)) - max(0, 3 - i / 2), -i - 1, max(1, 7 - i), 1);
  p.e(b, 0, 2, 3, 3);
  p.r(b, s - 1, -h + 3, 2, 3);
  p.e(c, 0, 2, 1, 2);
} });
const orb = (a: string, b: string, c: string, r: number): Look => ({ turn: 3, paint(p, f) {
  p.e(a, 0, 0, r);
  p.e(b, -0.5, -0.5, r - 1);
  p.e(c, -r / 3, -r / 3, r / 3);
  p.r(a, f - 1, r - 1, 1, 1 + (f % 2));
} });
const blob = (a: string, b: string, c: string, r: number): Look => ({ turn: 1, paint(p, f) {
  const w = f % 2;
  p.e(a, 0, 0, r + w, r - w * 0.5);
  p.e(a, -r - 1, 0, 2, 1.4);
  p.r(a, -r - 4 - w, 0, 2, 1);
  p.e(b, 0, -0.5, r - 1.2, r - 1.8);
  p.r(c, r - 3, -2, 2, 1);
} });
const blade = (edge: string, body: string, hilt: string, grip: string, n: number): Look => ({ turn: 1, paint(p) {
  p.l(body, -n / 2 + 3, 0, n / 2 - 1, 0, 3);
  p.l(edge, -n / 2 + 3, -1, n / 2, -1);
  p.r(edge, n / 2, 0);
  p.r(hilt, -n / 2 + 2, -3, 2, 6);
  p.r(grip, -n / 2 - 2, -1, 4, 2);
} });

const LOOKS: Record<string, Look> = {
  // The Cellar Ghoul
  apple: { turn: 2, rate: 7, paint(p) { p.e('#4d4a52', 0, 0, 5); p.e('#7d7880', -1, -1, 4, 3.6); p.e('#a8a3a6', -2, -2, 1.6); p.l('#33303a', 1, -4, 3, 3); p.r('#6b4a2c', 0, -7, 1, 3); p.r('#8aa05a', 1, -7, 3, 1); } },
  keys: { turn: 2, rate: 11, paint(p) { p.ring('#c29a5a', 4); p.ring('#8a6346', 3); for (const t of [0.3, 1.5, 2.7]) { const x = cos(t) * 4, y = sin(t) * 4; p.l('#f0d68e', x, y, x * 2.1, y * 2.1, 2); p.r('#c29a5a', x * 2.1 + 1, y * 2.1 - 2, 2, 2); } } },
  slop: blob('#4a5a24', '#7f9440', '#d6e59a', 5),
  // The Hollow Hart
  deer: { turn: 0, paint(p, f) {
    const g = ['#ffb943', '#d98646', '#8a3f1c'];
    const k = [6, 2, -4, -1][f]!;
    for (const [x, q] of [[-9, k], [-6, -k], [6, k], [9, -k]] as const) p.l(g[2]!, x, 2, x + q, 11, 2);
    p.e(g[1]!, 0, 0, 12, 4.5); p.e(g[0]!, -1, -1, 9, 2);
    p.l(g[1]!, 9, -1, 14, -7, 4); p.e(g[1]!, 15, -8, 3.4, 2.4); p.r('#fff2ac', 15, -9, 2, 1);
    for (const s of [0, 2]) { p.l(g[0]!, 13 + s, -10, 10 + s, -16); p.l(g[0]!, 11 + s, -13, 15 + s, -17); }
    for (let i = 0; i < 4; i++) p.r(g[0]!, -13 - i * 3, -3 + ((i + f) % 3) * 2, 2, 1);
  } },
  antler: { turn: 2, rate: 9, paint(p) { const b = '#ecdfb8', d = '#a08569'; p.l(d, -8, 5, 7, -4, 3); p.l(b, -8, 4, 7, -5); for (const [x, y, u, v] of [[-4, 3, -7, -5], [0, 0, -1, -9], [4, -2, 9, -10], [2, 0, 7, 6]] as const) { p.l(d, x, y, u, v, 2); p.l(b, x, y, u, v); } p.e('#ff9a3c', -8, 5, 1.6); } },
  cinder: flame('#98321a', '#f0802c', '#ffe9a0', 4),
  // The Knife Behind You
  knife: blade('#efe9ff', '#8a78b8', '#c9a24a', '#3a2a58', 14),
  thrownknife: blade('#ffffff', '#6a6f92', '#57407f', '#21183a', 13),
  needle: { turn: 1, paint(p) { p.l('#8a8d8c', -12, 0, 11, 0, 2); p.l('#f4f2e6', -10, -1, 13, 0); p.r('#c9a24a', -12, -2, 2, 4); for (let i = 0; i < 3; i++) p.r('#b48cff', -16 - i * 3, i % 2, 2, 1); } },
  shade: { turn: 0, paint(p, f) {
    const a = '#21183a', b = '#57407f', k = [5, 2, -5, -2][f]!;
    p.l(a, -2, 4, -2 + k, 12, 3); p.l(a, 1, 4, 1 - k, 12, 3);
    for (let i = 0; i < 12; i++) p.r(i % 2 ? a : b, -5 - i * 0.7 - (f % 2), -8 + i, 8 + i * 0.4, 1);
    p.e(b, 2, -11, 3.4, 4); p.r('#e4d0ff', 3, -12, 2, 1); p.l('#e4d0ff', 5, -3, 14, -4);
  } },
  // The Ninth King's Lantern
  moth: { turn: 3, paint(p, f) { const s = [5, 3, 1, 3][f]!; for (const k of [-1, 1]) { p.e('#1f7d78', k * (s / 2 + 1), -1, s / 2 + 1, 3); p.e('#7be8d0', k * (s / 2 + 1), -1, s / 2, 2); } p.r('#eafff4', -1, -3, 2, 6); } },
  lampfire: flame('#0d5c58', '#54d6bd', '#eafff4', 8),
  // The Moor King
  greatsword: { turn: 2, rate: 13, paint(p) { p.l('#3e5246', -15, 0, 14, 0, 5); p.l('#7e9a88', -14, 0, 13, 0, 3); p.l('#d0e4d6', -14, -2, 15, -1); p.r('#c4943f', -10, -5, 3, 11); p.r('#5fe09a', 2, -1, 4, 1); p.e('#f0cf7a', -16, 0, 1.6); } },
  gravelight: flame('#1f6b4a', '#5fe09a', '#eafff0', 7),
  drowned: { turn: 0, paint(p, f) {
    const k = [3, 1, -3, -1][f]!;
    p.l('#1f2b27', -1, 3, -1 + k, 10, 3); p.l('#2f4039', 2, 3, 2 - k, 10, 3);
    p.r('#2f4039', -4, -5, 9, 9); p.r('#465a51', -3, -4, 3, 6); p.e('#9fb0a0', 2, -8, 3, 3); p.r('#c8ffe0', 3, -9, 1, 1); p.r('#3e5246', -2, -12, 8, 2);
    p.l('#7e9a88', 5, -2, 13, -1 + (f % 2), 2); for (let i = 0; i < 4; i++) p.r('#5c8f7d', -5 + i * 3, 6 + ((i + f) % 3), 1, 3);
  } },
  // The Headsman
  cleaver: { turn: 2, rate: 14, paint(p) { p.r('#555961', -3, -8, 12, 11); p.r('#8a8d8c', -2, -7, 10, 5); p.r('#f1efe0', -3, 2, 12, 2); p.r('#7c1f22', 3, -1, 4, 4); p.e(OUT, 6, -5, 1); p.l('#8a6346', -3, -3, -12, -1, 3); } },
  head: { turn: 2, rate: 8, paint(p, f) { p.e('#8a4a3d', 0, 0, 6, 6.5); p.e('#c08664', -1, -1, 4.6, 5); p.r(OUT, -3, -2, 2, 2); p.r(OUT, 1, -2, 2, 2); p.r('#7c1f22', -3, 2, 6, 2 + (f % 2)); p.r('#f1efe0', -2, 2, 1, 1); p.r('#f1efe0', 1, 2, 1, 1); p.e('#2a1a18', 0, -5, 5, 2); } },
  // The Widow of Rime
  flake: { turn: 2, rate: 4, paint(p) { for (let i = 0; i < 6; i++) { const t = (i / 6) * 2 * PI; p.l('#83f4ff', 0, 0, cos(t) * 6, sin(t) * 6); p.r('#eeffff', cos(t) * 4 - sin(t) * 2, sin(t) * 4 + cos(t) * 2); p.r('#eeffff', cos(t) * 4 + sin(t) * 2, sin(t) * 4 - cos(t) * 2); } p.e('#ffffff', 0, 0, 1); } },
  lance: { turn: 1, paint(p) { for (let i = 0; i < 34; i++) { const h = min(3, (34 - i) / 4, 1 + i / 5); p.r('#455a96', -17 + i, -h, 1, h * 2 + 1); p.r('#83f4ff', -17 + i, -h, 1, h); } p.l('#eeffff', -10, -1, 16, 0); } },
  snowball: { turn: 2, rate: 6, paint(p) { p.e('#699bd2', 0, 0, 7); p.e('#c6ecff', -1, -1, 6); p.e('#ffffff', -2, -3, 3, 2); p.r('#699bd2', 2, 2, 2, 1); p.r('#455a96', -3, 3, 2, 1); } },
  // The Forgotten Guardian
  firewheel: { turn: 2, rate: 12, paint(p) { p.e('#7a2a12', 0, 0, 10); p.ring('#f6b462', 9); p.ring('#fde3a0', 8); p.e('#2a1a18', 0, 0, 6); for (let i = 0; i < 6; i++) { const t = (i / 6) * 2 * PI; p.l('#e88b42', 0, 0, cos(t) * 8, sin(t) * 8, 2); p.r('#fff6d2', cos(t) * 11, sin(t) * 11); } p.e('#fde3a0', 0, 0, 2); } },
  shieldshard: { turn: 2, rate: 8, paint(p) { p.l('#50515f', -5, 3, 5, -3, 5); p.l('#8a8d9c', -4, 1, 4, -4, 2); p.r('#f6b462', -1, -1, 3, 2); p.r('#fde3a0', 4, -5, 2, 2); } },
  // The Bone Colossus
  beastskull: { turn: 2, rate: 7, paint(p) { p.e('#8c806a', 0, 0, 7, 6); p.e('#eee5cf', -1, -1, 6, 5); p.e(OUT, -3, -1, 1.6); p.e(OUT, 2, -1, 1.6); p.r('#43c487', -3, -1); p.r('#43c487', 2, -1); p.r('#c4b89c', -2, 4, 6, 3); p.l('#6b5d4c', -6, -4, -9, -8, 2); p.l('#6b5d4c', 5, -4, 8, -8, 2); } },
  femur: { turn: 2, rate: 12, paint(p) { p.l('#c4b89c', -7, 0, 7, 0, 3); p.l('#eee5cf', -7, -1, 7, -1); for (const s of [-1, 1]) { p.e('#eee5cf', s * 9, -2, 2.4); p.e('#c4b89c', s * 9, 2, 2.4); } } },
  // The Briar Maw
  seed: { turn: 2, rate: 10, paint(p) { p.e('#512038', 0, 0, 4, 5); p.e('#de3556', -1, -1, 2, 3); for (const t of [0, 1.6, 3.1, 4.7]) p.l('#ff8059', cos(t) * 4, sin(t) * 4, cos(t) * 7, sin(t) * 7); } },
  spore: { turn: 3, paint(p, f) { p.e('#5a2448', 0, 0, 8 + (f % 2)); p.e('#932649', -1, -1, 6); for (let i = 0; i < 9; i++) p.r(i % 2 ? '#ff8059' : '#a6e04a', cos(i * 2.3 + f) * (3 + (i % 3) * 2), sin(i * 2.3 + f) * (3 + (i % 3) * 2), 2, 2); } },
  // The Cinder Wyrm
  ashsnake: { turn: 1, paint(p, f) { for (let i = 0; i < 18; i++) { const y = sin(i * 0.6 + f * 1.57) * 3; p.r(i % 3 ? '#4a4340' : '#e88b42', -10 + i, y - 2, 1, 5); p.r('#6e6560', -10 + i, y - 2); } p.e('#2b2624', 9, sin(10.8 + f * 1.57) * 3, 4, 3); p.r('#fde3a0', 10, sin(10.8 + f * 1.57) * 3 - 1, 2, 1); } },
  magma: { turn: 2, rate: 6, paint(p) { p.e('#2b2624', 0, 0, 6); p.l('#ff7a2a', -4, -2, 3, 3, 2); p.l('#fde3a0', -3, 1, 2, -4); p.r('#ff7a2a', 3, -2, 2, 2); } },
  // Maera
  note: { turn: 3, paint(p, f) { const y = f % 2; p.e('#ffca70', -2, 4 - y, 3, 2.2); p.r('#ffca70', 1, -7 - y, 1, 11); p.l('#f2e3b0', 2, -7 - y, 5, -3 - y, 2); p.r('#fffbe0', -3, 3 - y, 2, 1); } },
  bubble: { turn: 3, paint(p, f) { p.ring('#88dfb3', 7); p.ring('#2c6e68', 6, 0.4, 2.6); p.r('#eafff4', -4, -4, 3, 2); p.r('#eafff4', 3, 3 - (f % 2)); p.e('#cfe9d4', 0, 1, 1.6, 2); } },
  ripple: orb('#256a66', '#88dfb3', '#f2fff0', 4),
  // The Eyeless Sun
  feather: { turn: 1, paint(p) { for (let i = 0; i < 13; i++) { const h = min(3, i / 2, (14 - i) / 1.5); p.r(i % 3 ? '#9f3f47' : '#d78235', -7 + i, -h, 1, h * 2 + 1); } p.l('#ffcf53', -9, 0, 6, 0); p.e('#fffbc1', 2, 0, 1.8); p.r(OUT, 2, -1, 1, 3); } },
  halo: { turn: 3, paint(p, f) { for (let i = 0; i < 44; i++) { const t = (i / 44) * 2 * PI + f * 0.2; p.r(i % 4 ? '#ffcf53' : '#fffbc1', cos(t) * 13, sin(t) * 4, 2, 1); p.r('#d78235', cos(t) * 11, sin(t) * 3); } } },
  // The Drowned Bride
  bouquet: { turn: 2, rate: 6, paint(p) { p.l('#2c6263', 0, 1, 0, 8, 3); for (const [x, y] of [[-4, -2], [0, -5], [4, -2], [-1, 0], [3, 1]] as const) { p.e('#a9c4bd', x, y, 2.6); p.e('#f1fff8', x, y - 1, 1.4); p.r('#58f0d8', x, y); } } },
  lungbubble: { turn: 3, paint(p, f) { p.e('#0c2129', 0, 0, 7); p.ring('#58f0d8', 7); p.e('#748f97', 0, 0, 4, 4.6); p.r(OUT, -2, -1, 1, 2); p.r(OUT, 2, -1, 1, 2); p.e(OUT, 0, 3, 1, 1 + (f % 2)); p.r('#dcefdc', -4, -5, 3, 1); } },
  // The Gallows King
  noose: { turn: 3, paint(p) { for (let i = 0; i < 4; i++) p.r(i % 2 ? '#a67c52' : '#7d563b', -2, -12 + i * 2, 5, 2); p.ring('#7d563b', 7); p.ring('#c9a574', 6); p.r('#c9a574', -7, -1, 2, 3); } },
  carrioncrow: { turn: 0, paint(p, f) { const s = [-6, -2, 4, 0][f]!; p.e('#1c1726', 0, 0, 5, 2.6); p.l('#2e2a40', -1, 0, -5, s, 3); p.l('#2e2a40', 1, 0, -2, s - 1, 3); p.e('#1c1726', 5, -2, 2.4, 2); p.r('#c9a24a', 8, -2, 3, 1); p.r('#ff8a4a', 5, -3); p.l('#14101c', -5, 0, -9, 1, 2); } },
  nail: { turn: 1, paint(p) { p.l('#7d8082', -7, 0, 7, 0, 2); p.r('#b5b5aa', -8, -3, 2, 6); p.r('#f1efe0', 7, 0); p.r('#bc2636', 3, 0, 3, 1); } },
  // Sorenna
  moon: { turn: 3, paint(p, f) { p.e('#4a5aa8', 0, 0, 7); p.e('#b9d4ff', -1, -1, 5.6); p.e('#ffffff', -2, -2, 3); p.e('#8fa6e0', 2, 2, 1.6); p.r('#e8f1ff', 8, -6 + f * 2); p.r('#b9d4ff', -9, 5 - f * 2); } },
  starspark: { turn: 2, rate: 5, paint(p) { p.l('#b9d4ff', -5, 0, 5, 0); p.l('#b9d4ff', 0, -5, 0, 5); p.e('#ffffff', 0, 0, 1.6); } },
  // The Choir of Glass
  glass: { turn: 2, rate: 6, paint(p, f) { const c = ['#8d2f9e', '#2c6fd0', '#c9822f', '#23a08a'][f]!; for (let i = 0; i < 11; i++) p.r(c, -5 + i * 0.7, -5 + i, max(1, 9 - i), 1); p.l('#fff0ff', -4, -4, 1, 4); p.l('#d58bff', 4, -5, 2, 4); } },
  // The Marrow Queen
  ribspear: { turn: 1, paint(p) { for (let i = 0; i < 20; i++) { const y = -sin((i / 20) * PI) * 4 + 2; p.r('#bb9488', -11 + i, y, 1, 3); p.r('#fff6e2', -11 + i, y); } p.r('#ee5a55', 7, 1, 3, 1); } },
  petal: { turn: 2, rate: 3, paint(p) { p.e('#c4475c', 0, 0, 4, 2.6); p.e('#f0b8bd', -1, -1, 3, 1.6); p.r('#fff3ea', -2, -1, 2, 1); } },
  brood: { turn: 0, paint(p, f) { const k = f % 2 ? 2 : -1; for (const x of [-4, 0, 4]) { p.l('#bb9488', x, 1, x - 3 + k, 6); p.l('#e2cbb6', x, 1, x + 3 - k, 6); } p.e('#821527', -2, 0, 5, 3.6); p.l('#fff6e2', -5, -3, 0, -4); p.l('#fff6e2', -4, 0, 0, -1); p.e('#e2cbb6', 5, -1, 3, 2.6); p.r('#ff4d6a', 6, -2, 1, 2); } },
  // The Devoured God
  madeye: { turn: 3, paint(p, f) { p.e('#e6dcc8', 0, 0, 7); p.e('#ffb0d8', 0, 0, 5); p.e('#ff6ad0', 0, 0, 3.6); p.e(OUT, [-1, 0, 1, 0][f]!, 0, 1, 3); p.r('#ffffff', -3, -4, 2, 2); for (const t of [2.4, 2.9, 3.5]) p.l('#bc2636', cos(t) * 6, sin(t) * 6, cos(t) * 11, sin(t) * 10 + f); } },
  debris: { turn: 2, rate: 4, paint(p) { p.e('#2b1c38', 0, 0, 5, 4); p.l('#c29a5a', -4, -3, 4, 1, 2); p.r('#ffc45c', 2, 2, 2, 2); p.r('#efe6c6', -5, 0, 3, 2); } },
  // The Screaming Cricket
  mucus: blob('#6b7a2c', '#c9d472', '#fbfbd2', 5),
  nymph: { turn: 0, paint(p, f) { p.l('#a07240', -3, 0, -8, -5 + (f % 2) * 3, 2); p.l('#d3ab66', -8, -5 + (f % 2) * 3, -10, 4); p.l('#a07240', 2, 2, 5, 5); p.e('#a07240', 0, 0, 5, 3); p.e('#d3ab66', 4, -1, 3); p.r('#d8ff7a', 5, -2, 2, 2); p.l('#d3ab66', 6, -3, 9, -7); } },
  screamring: { turn: 1, paint(p, f) { p.ring('#d8ff7a', 5 + (f % 2), -1.2, 1.2); p.ring('#8aa33a', 3, -1.2, 1.2); p.ring('#f8ffd0', 7, -0.7, 0.7); } },
  // The Widow of Hooks
  venomdrop: blob('#3f5a14', '#a6e04a', '#f2ffc0', 4),
  spiderling: { turn: 0, paint(p, f) { const k = f % 2 ? 2 : 0; for (const x of [-4, -1, 2, 5]) { p.l('#402838', x, -1, x - 3 + k, -4); p.l('#653f4e', x - 3 + k, -4, x - 5 + k * 1.5, 5); } p.e('#261825', -3, -1, 5, 3.6); p.e('#402838', 4, 0, 3, 2.4); p.r('#ff4a5c', 5, -1); p.r('#ff4a5c', 7, 0); } },
  // The Maggot Bishop
  bilegob: blob('#5b6a1c', '#aab055', '#fbfbd2', 6),
  censer: { turn: 3, paint(p, f) { p.e('#7d4b1c', 0, 1, 10, 9); p.e('#b98030', -1, 0, 9, 7); p.e('#e9bd5a', -4, -3, 3); for (let i = -2; i <= 2; i++) p.e(OUT, i * 4, 2, 1.2, 2); p.r('#c8f06a', -8, 2 + (f % 2), 2, 1); p.r('#c8f06a', 4, 2, 2, 1); p.r('#fff0b4', -3, -12, 6, 3); for (let i = 0; i < 5; i++) p.e('#a6c84a', sin(i * 2 + f) * 6, -13 - i * 4, 2.4 - i * 0.3); } },
  locust: { turn: 1, paint(p, f) { p.e('#757a33', 0, 0, 5, 2); p.r('#d9dc8c', 3, -1, 2, 2); p.l('#fbfbd2', 0, -1, -4, f % 2 ? -5 : 3); p.r('#42431c', -5, 0, 3, 1); } },
  fatgrub: { turn: 0, paint(p, f) { for (let i = 0; i < 5; i++) { const y = -abs(sin(f * 0.8 + i * 0.7)) * 3 + 2; p.e('#95696a', -8 + i * 4, y + 1, 4, 5); p.e('#ecd0b6', -9 + i * 4, y, 3, 3.4); } p.e('#4a0e1a', 11, 1, 2.6, 3); p.r('#fff5de', 10, -1); p.r('#fff5de', 12, 2); } },
  // The Lord of Flies
  littlefly: { turn: 3, paint(p, f) { p.e('#262231', 0, 0, 2.4, 2); p.r('#ff7a2a', 2, -1); p.l('#b0c8bf', 0, -1, f % 2 ? -4 : -3, f % 2 ? -4 : 1); p.l('#b0c8bf', 0, -1, f % 2 ? 3 : 2, f % 2 ? -4 : 1); } },
  offal: { turn: 2, rate: 8, paint(p) { p.e('#6e1826', 0, 0, 6, 5); p.e('#a62d35', -1, -1, 4, 3); p.l('#ffb096', -5, 2, 4, -3); p.l('#efe6c6', 2, 3, 8, 5, 2); } },
  eggsac: { turn: 2, rate: 4, paint(p) { p.e('#cba293', 0, 0, 5, 6.5); for (const [x, y] of [[-2, -3], [2, -2], [-1, 1], [2, 3], [-3, 3]] as const) { p.e('#fff5de', x, y, 1.6); p.r('#42431c', x, y); } } },
  spittle: blob('#5a3a1c', '#c9822f', '#ffe9a0', 4),
  // The Thousand-Legged King
  legspear: { turn: 1, paint(p) { p.l('#64323b', -11, 3, -2, -2, 3); p.l('#985546', -2, -2, 6, -1, 3); p.l('#ecb98c', 6, 0, 13, 1); p.l('#c47f5e', -10, 2, 5, -3); p.r('#64323b', -5, 2, 1, 3); p.r('#64323b', 0, 0, 1, 3); } },
  segment: { turn: 2, rate: 11, paint(p) { p.e('#471a26', 0, 0, 11); p.e('#954132', -1, -1, 9); p.ring('#2a1120', 7); for (let i = 0; i < 8; i++) { const t = (i / 8) * 2 * PI; p.l('#c47f5e', cos(t) * 9, sin(t) * 9, cos(t + 0.35) * 14, sin(t + 0.35) * 14, 2); } p.e('#f3cd90', 0, 0, 3); p.e('#3b0914', 0, 0, 1.6); } },
  miasma: { turn: 3, paint(p, f) { for (let i = 0; i < 9; i++) { const t = i * 0.7 + f * 0.4; p.e(i % 2 ? '#4c5a22' : '#6f8a2c', cos(t) * 9, sin(t * 1.3) * 6, 6 - (i % 3)); } for (let i = 0; i < 6; i++) p.r('#c8f06a', cos(i * 2 + f) * 10, sin(i * 3 + f) * 8, 2, 2); } },
  ink: blob('#0e0a14', '#33244a', '#ff7a2a', 5),
  // King Aldric
  courtsword: blade('#fffbe8', '#e3c891', '#ffd76a', '#8a1f2c', 19),
  crownray: { turn: 1, paint(p) { for (let i = 0; i < 9; i++) p.r('#ffd76a', -4 + i, -(4 - abs(i - 4)) * 0.8, 1, (4 - abs(i - 4)) * 1.6 + 1); p.r('#fffbe8', -1, -1, 4, 2); p.r('#d43248', -6, 0, 2, 1); } },
  lawblade: { turn: 1, paint(p) { p.l('#d4af58', -17, 0, 15, 0, 4); p.l('#fffbe8', -16, -1, 19, 0, 2); p.r('#8a1f2c', -14, -5, 3, 10); p.r('#ffd76a', -15, -5, 1, 10); } },
  kingshade: { turn: 0, paint(p, f) {
    const g = '#d4af58', l = '#fff5d4', c = '#8a1f2c', k = [5, 2, -5, -2][f]!;
    p.l(g, -1, 4, -1 + k, 11, 3); p.l(g, 2, 4, 2 - k, 11, 3);
    for (let i = 0; i < 14; i++) p.r(i % 3 ? l : g, -5 - i * 0.8, -8 + i, 8 + i * 0.5, 1);
    p.e(l, 2, -10, 3, 3.6); p.r(c, 3, -11, 2, 1); p.r(g, -1, -16, 7, 3); for (const x of [-1, 2, 5]) p.r(g, x, -18, 1, 2); p.l(l, 5, -2, 16, -3, 2);
  } },
};

interface Pic { c: HTMLCanvasElement; o: number }
const cache = new Map<string, Pic>();
function picture(art: string, f: number): Pic | null {
  const key = `${art}:${f}`;
  const had = cache.get(key);
  if (had) return had;
  const look = LOOKS[art];
  if (!look) return null;
  const o = 24;
  const c = document.createElement('canvas');
  c.width = c.height = o * 2;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  look.paint(new Pen(g, o), f);
  const img = g.getImageData(0, 0, o * 2, o * 2);
  const d = img.data;
  const W = o * 2;
  const full = Array.from({ length: W * W }, (_, i) => d[i * 4 + 3]! > 0);
  for (let i = 0; i < W * W; i++) if (!full[i] && ((i % W && full[i - 1]) || (i % W < W - 1 && full[i + 1]) || full[i - W] || full[i + W])) d.set([11, 9, 16, 235], i * 4);
  g.putImageData(img, 0, 0);
  const pic = { c, o };
  cache.set(key, pic);
  return pic;
}

function stamp(g: Ink, s: Shot, x: number, y: number, a: number, alpha = 1): void {
  const look = LOOKS[s.art];
  const pic = picture(s.art, floor(max(0, a) * 10) % 4);
  if (!look || !pic) return;
  const [x1, y1] = place(s, a + 0.03);
  const [x0, y0] = place(s, a);
  const going = hypot(x1 - x0, y1 - y0) > 0.05;
  g.save();
  g.globalAlpha = alpha;
  g.translate(round(x), round(y));
  if (look.turn === 1) g.rotate(s.m === 'hang' && !going ? atan2(s.vy, s.vx) : s.m === 'chase' ? atan2(s.vy, s.vx) : atan2(y1 - y0, x1 - x0));
  else if (look.turn === 2) g.rotate(round((a * (look.rate ?? 6) * (x1 < x0 ? -1 : 1)) / (PI / 8)) * (PI / 8));
  else if (look.turn === 0 && x1 < x0) g.scale(-1, 1);
  g.drawImage(pic.c, -pic.o, -pic.o);
  g.restore();
}

const rect = (g: Ink, c: string, x: number, y: number, w: number, h: number): void => {
  g.fillStyle = c;
  g.fillRect(round(x), round(y), round(w), round(h));
};
/** A line of square dots, `t` thick. */
function rod(g: Ink, c: string, x0: number, y0: number, x1: number, y1: number, t: number, skip = 1, off = 0): void {
  const n = max(1, Math.ceil(hypot(x1 - x0, y1 - y0) / max(1, t * 0.6)));
  g.fillStyle = c;
  for (let i = 0; i <= n; i++) {
    if (skip > 1 && (i + off) % skip) continue;
    g.fillRect(round(x0 + ((x1 - x0) * i) / n - t / 2), round(y0 + ((y1 - y0) * i) / n - t / 2), max(1, round(t)), max(1, round(t)));
  }
}

/** What lies or rises where it is: x the middle, y the floor, k how far it has come up (0 to 1). */
type Rise = (g: Ink, x: number, y: number, w: number, h: number, k: number, t: number) => void;
const spikes = (dark: string, mid: string, lit: string, n: number): Rise => (g, x, y, w, h, k) => {
  for (let i = 0; i < n; i++) {
    const X = x - w / 2 + ((i + 0.5) * w) / n;
    const H = h * k * (0.72 + 0.28 * abs(cos(i * 2.4)));
    const q = (w / n) * 0.62;
    for (let j = 0; j < H; j += 2) {
      const r = max(1, q * (1 - j / H) + 0.6);
      rect(g, dark, X - r - 1, y - j - 2, r * 2 + 2, 2);
      rect(g, mid, X - r, y - j - 2, r * 2, 2);
      rect(g, lit, X - r, y - j - 2, max(1, r * 0.5), 2);
    }
  }
};
const puddle = (dark: string, mid: string, lit: string, pop: string): Rise => (g, x, y, w, _h, k, t) => {
  const q = (w / 2) * min(1, k * 1.4);
  for (let j = 0; j < 5; j++) rect(g, j < 1 ? lit : j < 3 ? mid : dark, x - q + j, y - 4 + j, q * 2 - j * 2, 1);
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.9 + i * 0.29) % 1;
    rect(g, u > 0.8 ? lit : pop, x + sin(i * 4.1) * q * 0.75, y - 5 - u * 6, u > 0.8 ? 3 : 2, 2);
  }
};
const fires = (dark: string, mid: string, lit: string): Rise => (g, x, y, w, h, k, t) => {
  for (let i = 0; i < w; i += 3) {
    const u = 1 - abs((i / w) * 2 - 1) * 0.45;
    const H = h * k * u * (0.68 + 0.32 * sin(t * 17 + i * 1.7));
    const X = x - w / 2 + i;
    rect(g, dark, X, y - H, 3, H);
    rect(g, mid, X, y - H * 0.72, 3, H * 0.72);
    rect(g, lit, X + 1, y - H * 0.4, 2, H * 0.4);
  }
};
const hands = (dark: string, skin: string, lit: string): Rise => (g, x, y, w, h, k, t) => {
  const H = h * k;
  const s = sin(t * 11 + x) * 2;
  const e = H * 0.6;
  for (let j = 0; j < e; j += 2) {
    const X = x + s * (j / h);
    rect(g, dark, X - 4, y - j - 2, 8, 2);
    rect(g, skin, X - 3, y - j - 2, 6, 2);
    rect(g, lit, X - 3, y - j - 2, 2, 2);
  }
  for (let i = -2; i <= 2; i++) {
    const X = x + s + (i * w) / 5.5;
    rod(g, dark, x + s, y - e, X, y - H + abs(i) * 2, 3);
    rod(g, i % 2 ? skin : lit, x + s, y - e, X, y - H + abs(i) * 2, 2);
  }
};

const RISES: Record<string, Rise> = {
  gravehand: hands('#12141c', '#6a7671', '#cdd5b4'), drownedhand: hands('#07121a', '#465a70', '#dcefdc'), bogarm: hands('#111917', '#465a51', '#9fb0a0'),
  sloppool: puddle('#2f3a16', '#6b7d34', '#c3d27a', '#d6e59a'), bog: puddle('#14100c', '#3a2a1a', '#7a5f38', '#5fe09a'), magmapool: puddle('#5c1526', '#e8752e', '#fff0b0', '#ffc45c'),
  mucuspool: puddle('#42431c', '#aab055', '#fbfbd2', '#d9dc8c'), acid: puddle('#2f3f0c', '#8bbf2c', '#eaffa0', '#c8f06a'),
  hoof: fires('#98321a', '#f0802c', '#ffe9a0'), fissure: fires('#7a2a12', '#f6b462', '#fff6d2'),
  candle: (g, x, y, _w, h, k, t) => {
    const H = h * 0.5 * k;
    rect(g, OUT, x - 4, y - H - 1, 8, H + 1); rect(g, '#e8dfc0', x - 3, y - H, 6, H); rect(g, '#b3a67e', x + 1, y - H, 2, H); rect(g, '#e8dfc0', x - 5, y - 3, 10, 3);
    fires('#0d5c58', '#54d6bd', '#eafff4')(g, x, y - H, 14, h * 0.55, k, t);
  },
  rib: (g, x, y, w, h, k) => { for (let j = 0; j < h * k; j += 2) { const b = sin((j / h) * 2.4) * 9 * (x % 2 ? 1 : -1); rect(g, OUT, x + b - w / 3 - 1, y - j - 2, (w * 2) / 3 + 2, 2); rect(g, '#c4b89c', x + b - w / 3, y - j - 2, (w * 2) / 3, 2); rect(g, '#eee5cf', x + b - w / 3, y - j - 2, 2, 2); } },
  ribcage: (g, x, y, w, h, k) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let u = 0; u <= 1; u += 0.06) { const X = x + s * (w / 2) * cos(u * 1.5) * (1 - i * 0.2), Y = y - h * k * sin(u * 1.5) * (0.6 + i * 0.13); rect(g, OUT, X - 2, Y - 2, 4, 4); rect(g, i % 2 ? '#c4b89c' : '#eee5cf', X - 1, Y - 1, 2, 2); } fires('#1f6b4a', '#43c487', '#b8f7d2')(g, x, y, w * 0.5, h * 0.7, k, 0); },
  sprout: spikes('#241225', '#932649', '#ff8059', 3), bloodroot: spikes('#12040a', '#821527', '#ee5a55', 2), headbite: (g, x, y, _w, _h, _k, t) => {
    const f = floor(t * 6) % 2;
    rect(g, OUT, x - 8, y - 14, 16, 14); rect(g, '#c08664', x - 7, y - 13, 14, 12); rect(g, '#8a4a3d', x + 3, y - 13, 4, 12); rect(g, '#2a1a18', x - 7, y - 14, 14, 3);
    rect(g, OUT, x - 5, y - 10, 3, 3); rect(g, OUT, x + 1, y - 10, 3, 3); rect(g, '#ff6a4a', x - 4, y - 9, 1, 1); rect(g, '#ff6a4a', x + 2, y - 9, 1, 1);
    rect(g, '#7c1f22', x - 5, y - 5 - f, 9, 3 + f * 2); for (let i = 0; i < 4; i++) rect(g, '#f1efe0', x - 4 + i * 2, y - 5 - f, 1, 2);
  },
  ice: (g, x, y, w, _h, k, t) => { const q = (w / 2) * k; rect(g, '#699bd2', x - q, y - 2, q * 2, 2); rect(g, '#eeffff', x - q, y - 3, q * 2, 1); for (let i = 0; i < w / 26; i++) { const u = x - q + ((i * 26 + t * 4) % (q * 2)); rect(g, '#ffffff', u, y - 3, 7, 1); } },
  mound: (g, x, y, w, h, k, t) => { for (let i = 0; i < w; i += 2) { const H = h * k * Math.sqrt(max(0, 1 - ((i / w) * 2 - 1) ** 2)); rect(g, '#2b2624', x - w / 2 + i, y - H, 2, H); rect(g, '#6e6560', x - w / 2 + i, y - H, 2, 3); if (i % 8 === 0) rect(g, '#ff7a2a', x - w / 2 + i, y - H * 0.5 - ((t * 20) % 5), 2, 2); } },
  lilies: (g, x, y, w, h, k, t) => { puddle('#05090f', '#1a3f45', '#4b9089', '#58f0d8')(g, x, y, w, h, k, t); for (let i = -1; i <= 1; i++) { rect(g, '#f1fff8', x + i * 9 - 3, y - h * k, 6, 2); rect(g, '#a9c4bd', x + i * 9 - 2, y - h * k + 2, 4, 3); rect(g, '#2c6263', x + i * 9, y - h * k + 5, 1, h * k - 5); } },
  trapdoor: (g, x, y, w, _h, k, t) => { rect(g, OUT, x - w / 2, y - 2, w, 5); for (const s of [-1, 1]) for (let i = 0; i < w / 2; i += 2) rect(g, i % 8 ? '#5f3b29' : '#805539', s < 0 ? x - w / 2 + i : x + w / 2 - i - 2, y - 2 - (w / 2 - i) * 0 + i * 0.55 * k, 2, 3); fires('#5c1526', '#ff8a4a', '#ffe9a0')(g, x, y, w - 8, 11, k, t); },
  wellheart: (g, x, y, w, h, k, t) => { const Y = y - h / 2 - 2; for (let r = 20; r > 0; r -= 2) { g.strokeStyle = r > 12 ? '#4a5aa8' : r > 7 ? '#1c2350' : '#05060f'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, Y, (r * w * k) / 30, r * k, sin(t * 2 + r * 0.2) * 0.3, 0, 2 * PI); g.stroke(); } rect(g, '#ffffff', x - 1, Y - 1, 2, 2); },
  holeheart: (g, x, y, w, h, k, t) => { const Y = y - h * 0.55; g.fillStyle = '#030206'; g.beginPath(); g.arc(x, Y, w * 0.8 * k, 0, 2 * PI); g.fill(); for (let i = 0; i < 46; i++) { const a = (i / 46) * 2 * PI + t * 2; const q = w * 0.8 * k + 2 + sin(i * 5 + t * 9) * 2; rect(g, i % 3 ? '#ffc45c' : '#fff6d2', x + cos(a) * q * 1.25, Y + sin(a) * q * 0.9, 2, 2); } },
  jaws: (g, x, y, w, h, k) => { for (const s of [-1, 1]) { for (let i = 0; i < w / 2; i += 2) { const H = h * k * (0.55 + 0.45 * sin((i / (w / 2)) * 1.6)); const X = s < 0 ? x - w / 2 + i : x + w / 2 - i - 2; rect(g, '#0f0b1a', X, y - H, 2, H); rect(g, '#2b1c38', X, y - H, 2, 4); } for (let i = 0; i < 4; i++) { const X = x + s * (w / 2 - 4 - i * 6); for (let j = 0; j < 8; j++) rect(g, '#efe6c6', X - (4 - j / 2) / 2, y - h * k * (0.62 + i * 0.1) + j - 9, 4 - j / 2, 1); } } rect(g, '#bc2636', x - w * 0.2, y - 5, w * 0.4, 5); },
  bite: (g, x, y, w, h, k) => { for (const s of [-1, 1]) for (let j = 0; j < h * 0.8; j += 2) { const X = x + s * (w * 0.36 * (1 - k * 0.6) + sin((j / h) * 3) * 6); rect(g, OUT, X - 4, y - h + j, 8, 2); rect(g, j > h * 0.5 ? '#a6e04a' : '#e9e3d4', X - 3 + (j / h) * 2, y - h + j, 5 - (j / h) * 4, 2); } rect(g, '#6e1826', x - w / 3, y - h, (w * 2) / 3, 6); },
  maggots: (g, x, y, w, _h, _k, t) => { for (let i = 0; i < 8; i++) { const X = x + (i - 3.5) * (w / 8) + sin(t * 6 + i * 2) * 2, Y = y - 3 - abs(sin(t * 8 + i)) * 5; rect(g, OUT, X - 3, Y - 1, 7, 5); rect(g, i % 2 ? '#ecd0b6' : '#cba293', X - 2, Y, 5, 3); rect(g, '#42431c', X + 2, Y + 1, 1, 1); } },
  kneel: (g, x, y, w, h, k) => { rect(g, '#d4af58', x - w / 2, y - h * k, w, h * k); rect(g, '#fffbe8', x - w / 2, y - h * k, w, 3); for (let i = 0; i < w; i += 22) { rect(g, '#8a1f2c', x - w / 2 + i, y - h * k, 2, h * k); rect(g, '#fff5d4', x - w / 2 + i + 10, y - h * k - 5, 2, 6); } },
  decree: (g, x, y, w, h, k, t) => { for (let i = 0; i < w; i += 4) { const H = h * k * (0.8 + 0.2 * sin(i * 0.7 + t * 30)); g.globalAlpha = 0.5; rect(g, '#d4af58', x - w / 2 + i, y - H, 4, H); g.globalAlpha = 0.9; if (i % 12 === 0) rect(g, '#fffbe8', x - w / 2 + i, y - H, 2, H); } g.globalAlpha = 1; rect(g, '#d43248', x - w / 2, y - 3, w, 3); },
};

/** How beams look: edge, body, heart. */
const BEAMS: Record<string, readonly [string, string, string]> = {
  frostbreath: ['#455a96', '#83f4ff', '#ffffff'], moltenblade: ['#98321a', '#f6b462', '#fff6d2'], briar: ['#241225', '#932649', '#ff8059'], eyebeam: ['#9f3f47', '#ffcf53', '#fffbc1'],
  flare: ['#a52f2c', '#ffc45c', '#ffffff'], sunspoke: ['#a8741c', '#ffd76a', '#fffbe8'], starline: ['#4a5aa8', '#b9d4ff', '#ffffff'],
};
const GLASS = ['#b02a3c', '#2c6fd0', '#c9a22f'] as const;
const HOOKS: Record<string, readonly [string, string]> = { meathook: ['#8a8d8c', '#31343f'], tongue: ['#ff8fa0', '#932649'], silkline: ['#f1ecdf', '#b8b2a6'] };

function hook(g: Ink, s: Shot, x: number, y: number, t: number): void {
  const [x0, y0, x1, y1] = line(s);
  const [a, b] = HOOKS[s.art] ?? HOOKS.meathook!;
  const X = x1 - x, Y = y1 - y, d = cos(s.p) < 0 ? -1 : 1;
  if (s.art === 'tongue') {
    rod(g, b, x0 - x, y0 - y, X, Y, 8); rod(g, a, x0 - x, y0 - y, X, Y, 5); rod(g, '#ffd0d4', x0 - x, y0 - y - 1, X, Y - 1, 2, 4, floor(t * 20));
    rect(g, b, X - 6, Y - 7, 12, 14); rect(g, a, X - 4, Y - 5, 8, 10); rect(g, '#fff1bb', X + d * 4, Y - 5, 2, 3); rect(g, '#fff1bb', X + d * 4, Y + 2, 2, 3);
  } else if (s.art === 'silkline') {
    rod(g, b, x0 - x, y0 - y, X, Y, 2); rod(g, a, x0 - x, y0 - y - 1, X, Y - 1, 1); rod(g, b, x0 - x, y0 - y + 3 * sin(t * 30), X, Y, 1, 2);
    for (const q of [-5, -2, 2, 5]) rod(g, a, X - d * 4, Y, X + d * 4, Y + q, 1);
  } else {
    rod(g, b, x0 - x, y0 - y, X, Y, 4); rod(g, a, x0 - x, y0 - y, X, Y, 3, 2);
    for (let u = -0.4; u < 2.8; u += 0.2) { rect(g, b, X + d * (sin(u) * 8) - 2, Y + 5 - cos(u) * 8 - 2, 5, 5); rect(g, a, X + d * (sin(u) * 8) - 1, Y + 5 - cos(u) * 8 - 1, 3, 3); }
  }
}

/** A front that crosses the ground. */
function front(g: Ink, s: Shot, x: number, y: number, t: number): void {
  const d = s.vx < 0 ? -1 : 1;
  if (s.art === 'soundwall') {
    for (const [lo, hi] of [[0, s.b], [s.c, s.sh]] as const) {
      if (hi - lo < 2) continue;
      for (let j = lo; j < hi; j += 3) {
        const q = sin(j * 0.28 + t * 14) * 4;
        rect(g, '#533a78', x + q - 7, y - j - 3, 14, 3);
        rect(g, '#d58bff', x + q - 4 * d, y - j - 3, 4, 3);
        if (j % 9 < 3) rect(g, '#ffffff', x + q + d * 4, y - j - 3, 2, 3);
      }
    }
    // The way through, outlined so it can be read in time.
    const low = min(s.c, s.sh), from = max(0, s.b);
    g.globalAlpha = 0.5 + 0.3 * sin(t * 12);
    rect(g, '#fffbe8', x - 9, y - from - 1, 18, 1); rect(g, '#fffbe8', x - 9, y - low, 18, 1);
    g.globalAlpha = 1;
    return;
  }
  const C = s.art === 'tide' ? ['#07121a', '#1a6a70', '#58f0d8', '#f1fff8'] : s.art === 'chirp' ? ['#42521a', '#8aa33a', '#d8ff7a', '#ffffff'] : ['#2b2624', '#6b5d4c', '#c4b89c', '#eee5cf'];
  for (let i = 0; i < s.sw + 10; i += 2) {
    const u = i / (s.sw + 10);
    const H = (s.sh + 4) * sin(u * PI * 0.62 + 0.35) * (0.86 + 0.14 * sin(t * 20 + i));
    const X = x - d * (s.sw / 2 + 8) + d * i;
    rect(g, C[0]!, X, y - H, 2, H); rect(g, C[1]!, X, y - H, 2, H * 0.8); rect(g, C[2]!, X, y - H, 2, 4);
    if (i % 6 === 0) rect(g, C[3]!, X, y - H - 1 - ((t * 30 + i) % 4), 2, 2);
  }
}

/** What drags at you: lines running in (or out). */
function draught(g: Ink, s: Shot, x: number, y: number, t: number, w: number): void {
  const out = s.vx < 0;
  const c = s.art === 'undertow' ? '#58f0d8' : s.art === 'well' ? '#b9d4ff' : s.art === 'blackhole' ? '#ffc45c' : s.art === 'gale' ? '#a79a98' : '#d8ff7a';
  for (let i = 0; i < 26; i++) {
    const u = (t * (0.7 + (i % 4) * 0.13) + i * 0.137) % 1;
    const far = (out ? u : 1 - u) * w;
    const side = i % 2 ? 1 : -1;
    g.globalAlpha = 0.5 * sin(u * PI);
    rect(g, c, x + side * far, s.fl - (y * 0) - 4 - (i * 7) % 46 - 0, 12, 1);
  }
  g.globalAlpha = 1;
}

/** Where a thing on the ground will be: its width exactly, filling as the moment comes. */
function brand(g: Ink, color: string, x: number, y: number, w: number, k: number): void {
  rect(g, OUT, x - w / 2 - 1, y - 2, w + 2, 3);
  g.globalAlpha = 0.4 + 0.6 * k;
  rect(g, color, x - w / 2, y - 1, w, 1);
  const q = (w / 2) * k;
  rect(g, '#fffbe8', x - q, y - 1, q * 2, 1);
  rect(g, color, x - w / 2, y - 5, 1, 4);
  rect(g, color, x + w / 2 - 1, y - 5, 1, 4);
  g.globalAlpha = 1;
}

let silk: HTMLImageElement | undefined;
export function setSilkArt(sheet: HTMLImageElement): void {
  silk = sheet;
}

function drawSilk(g: Ink, s: Shot, camX: number, camY: number): void {
  if (!silk) return;
  const { cell, high, rows, spread, unfold, hold, shimmer, snap, tear } = SILK;
  const age = s.age - s.b;
  if (age >= 0) {
    const f = age < spread ? floor(age / spread * unfold)
      : age < spread + hold ? unfold + floor((age - spread) * 12) % shimmer
      : unfold + shimmer + min(snap - 1, floor((age - spread - hold) / tear * snap));
    g.drawImage(silk, f * cell, s.p * high, cell, high, round(s.vx - camX) - cell / 2, round(s.fl - camY) - high + 3, cell, high);
    return;
  }
  // Keep the first length attached to the jaws. The loose end peels away as the knot drops.
  const u = s.age / s.b;
  const [x, y] = place(s);
  const ax = s.x, ay = s.y;
  const loose = max(0, (u - SILK.detach) / (1 - SILK.detach));
  let px = ax, py = ay;
  for (let i = 0; i <= 12; i++) {
    const k = loose + (1 - loose) * i / 12;
    const nx = ax + (x - ax) * k;
    const ny = ay + (y - ay) * k + sin(k * PI) * (8 + sin(k * 12 - u * 17) * 2) * sin(u * PI);
    if (i) rod(g, i % 4 ? '#9ba6ba' : '#e7f8ff', px - camX, py - camY, nx - camX, ny - camY, 1);
    px = nx;
    py = ny;
  }
  g.drawImage(silk, floor(u * 16) * cell, rows * high, cell, high, round(x - camX) - cell / 2, round(y - camY) - high + 11, cell, high);
}

export function drawArts(g: Ink, arms: Arsenal, camX: number, camY: number, t: number, w: number): void {
  const color = arms.kit.color;
  for (const s of arms.shots) {
    // A boss's bane (T-165) draws itself, warning and all.
    if (s.m === 'bane') {
      drawBane(g, s, color, camX, camY, t, false);
      continue;
    }
    const a = s.age;
    const fl = s.fl - camY;
    if (a < 0) {
      if (a < -1.3) continue;
      const k = max(0, min(1, 1 + a / min(1.3, s.wait)));
      switch (s.m) {
        case 'pool': {
          if (s.art === 'smoke') continue;
          brand(g, color, s.x - camX, s.y - camY, s.sw, k);
          if (s.sh > 90) {
            g.globalAlpha = 0.06 + 0.16 * k;
            rect(g, color, s.x - s.sw / 2 - camX, s.y - camY - s.sh, s.sw, s.sh);
            g.globalAlpha = 1;
          }
          break;
        }
        case 'lob': brand(g, color, s.vx - camX, fl, max(8, s.w2), k * 0.4); break;
        case 'sweep': case 'link': case 'hook': {
          const [x0, y0, x1, y1] = line({ ...s, age: 0 }, s.m === 'hook' ? s.life / 2 : 0);
          g.globalAlpha = 0.25 + 0.55 * k;
          rod(g, color, x0 - camX, y0 - camY, x1 - camX, y1 - camY, 1, s.m === 'link' ? 2 : 4, floor(t * 14));
          if (s.m === 'link') for (const [x, y] of [[x0, y0], [x1, y1]] as const) { rect(g, '#ffffff', x - camX - 1, y - camY - 3, 2, 6); rect(g, '#ffffff', x - camX - 3, y - camY - 1, 6, 2); }
          g.globalAlpha = 1;
          break;
        }
        case 'wall': {
          const X = min(w - 14, max(6, s.x - camX));
          const d = s.vx < 0 ? -1 : 1;
          g.globalAlpha = 0.35 + 0.65 * k;
          for (let i = 0; i < 4; i++) rect(g, color, X + d * (i + floor(k * 6)), fl - 9 + i, 2, 8 - i * 2);
          if (s.art === 'soundwall') for (let j = 0; j < s.sh; j += 4) if (j < s.b || j > s.c) rect(g, color, X, fl - j - 3, 3, 2);
          g.globalAlpha = 1;
          break;
        }
        case 'gaze': {
          const X = s.x - camX, Y = s.y - camY - 46, q = 7 * k;
          for (let i = -13; i <= 13; i++) { const h = q * Math.sqrt(1 - (i / 14) ** 2); rect(g, OUT, X + i, Y - h - 1, 1, h * 2 + 2); rect(g, '#fffbc1', X + i, Y - h, 1, h * 2); }
          rect(g, '#d78235', X - 4, Y - q * 0.8, 8, q * 1.6); rect(g, OUT, X - 1, Y - q * 0.8, 2, q * 1.6);
          break;
        }
        case 'pend': g.globalAlpha = k; rod(g, '#7d563b', s.x - camX, s.y - camY, place(s, 0)[0] - camX, place(s, 0)[1] - camY, 1); stamp(g, s, place(s, 0)[0] - camX, place(s, 0)[1] - camY, 0, 0.35 + 0.45 * k); g.globalAlpha = 1; break;
        case 'field': break;
        default: {
          // It gathers where it will set out from; what comes in from the edge is announced there.
          const [x, y] = place(s, 0);
          const X = x - camX;
          if (X < 4 || X > w - 4) {
            const d = X < 4 ? 1 : -1;
            g.globalAlpha = 0.4 + 0.6 * k;
            for (let i = 0; i < 5; i++) rect(g, color, (d > 0 ? 5 : w - 6) + d * (4 - i) + d * floor((t * 9) % 4), y - camY - i, 2, i * 2 + 1);
            g.globalAlpha = 1;
          } else if (a > -0.45) stamp(g, s, X, y - camY, 0, 0.25 + 0.6 * min(1, 1 + a / 0.45));
        }
      }
      continue;
    }
    switch (s.m) {
      case 'pool': {
        const rise = RISES[s.art];
        if (s.art === 'smoke') continue;
        // Up in a moment, gone as fast; what is drawn never outlives what hurts by more than a blink.
        const k = min(1, a / 0.07) * min(1, (s.life - a) / 0.09 + 0.25);
        if (rise) rise(g, round(s.x - camX), round(s.y - camY), s.sw, s.sh, k, t);
        else brand(g, color, s.x - camX, s.y - camY, s.sw, 1);
        g.globalAlpha = 1;
        break;
      }
      case 'lob': {
        if (s.land === 'webnet') {
          if (a < s.b) brand(g, '#c2dce7', s.vx - camX, fl, s.w2, 0.4 + 0.6 * a / s.b);
          drawSilk(g, s, camX, camY);
          break;
        }
        if (a >= s.b) {
          const rise = RISES[s.land];
          if (rise) rise(g, round(s.vx - camX), round(fl), s.w2, s.h2, min(1, (a - s.b) / 0.09) * min(1, (s.life - a) / 0.2), t);
          break;
        }
        brand(g, color, s.vx - camX, fl, max(8, s.w2), 0.4 + (0.6 * a) / s.b);
        const [x, y] = place(s);
        stamp(g, s, x - camX, y - camY, a);
        break;
      }
      case 'sweep': case 'link': {
        const [x0, y0, x1, y1] = line(s);
        const c = s.art === 'stainedbeam' ? ['#120d1d', GLASS[s.b % 3]!, '#fff0ff'] : BEAMS[s.art] ?? ['#222222', color, '#ffffff'];
        const f = min(1, a / 0.1) * min(1, (s.life - a) / 0.12);
        // A beam ends at the floor.
        const u = y1 > s.fl ? (s.fl - y0) / (y1 - y0) : 1;
        const X = x0 + (x1 - x0) * u - camX, Y = y0 + (y1 - y0) * u - camY;
        rod(g, c[0]!, x0 - camX, y0 - camY, X, Y, s.sw * f + 2);
        rod(g, c[1]!, x0 - camX, y0 - camY, X, Y, s.sw * f);
        rod(g, c[2]!, x0 - camX, y0 - camY, X, Y, max(1, s.sw * f * 0.36), s.art === 'briar' ? 3 : 1);
        if (s.art === 'briar') for (let i = 1; i < 9; i++) { const q = i / 9; rect(g, '#fff1bb', x0 + (x1 - x0) * q - camX - 1, y0 + (y1 - y0) * q - camY - 7, 2, 4); }
        if (u < 1) for (let i = 0; i < 4; i++) rect(g, c[2]!, X + sin(t * 40 + i * 2) * 8, fl - 3 - ((t * 60 + i * 5) % 12), 2, 2);
        break;
      }
      case 'hook': hook(g, s, camX, camY, t); break;
      case 'wall': front(g, s, place(s)[0] - camX, fl, t); break;
      case 'field': draught(g, { ...s, fl: fl }, s.x - camX, 0, t, w * 0.55); break;
      case 'gaze': g.globalAlpha = 0.5; rect(g, '#fffbc1', 0, 0, w, 600); g.globalAlpha = 1; break;
      case 'pend': {
        const [x, y] = place(s);
        rod(g, s.art === 'censer' ? '#b98030' : '#7d563b', s.x - camX, s.y - camY, x - camX, y - camY, 2, s.art === 'censer' ? 2 : 1);
        stamp(g, s, x - camX, y - camY, a);
        break;
      }
      default: {
        const [x, y] = place(s);
        // What goes into the ground is gone.
        if (x - camX < -40 || x - camX > w + 40 || y > s.fl + 2) break;
        stamp(g, s, x - camX, y - camY, a, min(1, (s.life - a) / 0.15));
      }
    }
  }
}

/** Lights for a dark place: where the bright ones are. */
export function lightArts(arms: Arsenal, out: [number, number, number, number][]): void {
  let n = 0;
  for (const s of arms.shots) {
    if (s.m === 'bane') {
      if (n < 14) lightBane(s, out);
      n++;
      continue;
    }
    if (s.age < 0 || s.m === 'field' || s.m === 'gaze' || s.art === 'smoke' || ++n > 14) continue;
    const [x, y] = s.m === 'lob' && s.age >= s.b ? [s.vx, s.fl - 6] : place(s);
    out.push([x, y, 30, 0.6]);
  }
}

/** What has hold of the wanderer: drawn on them, with a small sign over the head that empties as it wears off. */
export function drawAils(g: Ink, list: readonly [Ail, number][], x: number, y: number, t: number, w: number, h: number): void {
  const X = round(x), Y = round(y);
  for (const [i, [a, left]] of list.entries()) {
    const c = AILS[a].color;
    const bx = X - list.length * 6 + i * 12 + 1, by = Y - 16;
    rect(g, OUT, bx - 1, by - 1, 12, 11);
    rect(g, '#241f30', bx, by, 10, 9);
    sign(g, a, bx + 5, by + 4, c);
    rect(g, c, bx, by + 8, 10 * left, 1);
    switch (a) {
      case 'web': case 'root':
        for (let k = 0; k < 6; k++) rod(g, c, X - 8, Y + 4 + k * 4, X + 8, Y + 2 + ((k * 7) % 5) * 4, 1);
        break;
      case 'stone': case 'chill': case 'slip':
        g.globalAlpha = 0.45; rect(g, c, X - 5, Y, 10, 22); g.globalAlpha = 1; for (let k = 0; k < 4; k++) rect(g, '#ffffff', X - 5 + k * 3, Y + 4 + ((k * 5) % 14), 1, 2);
        break;
      case 'poison': case 'burn': case 'mire':
        for (let k = 0; k < 5; k++) { const u = (t * 1.3 + k * 0.2) % 1; rect(g, c, X - 6 + ((k * 5) % 12), Y + 20 - u * 24, 2, 2); }
        break;
      case 'mad':
        for (let k = 0; k < 8; k++) rect(g, c, X + cos(t * 6 + k * 0.8) * 10, Y - 2 + sin(t * 6 + k * 0.8) * 4, 2, 2);
        break;
      case 'hush': rect(g, OUT, X - 5, Y + 6, 10, 3); rect(g, c, X - 4, Y + 7, 8, 1); break;
      case 'dark': {
        // Only what is near can be seen. What lies on the ground still shows a little.
        const r = 62 + 90 * max(0, 1 - left * 3);
        g.globalAlpha = min(0.9, left * 4);
        g.fillStyle = '#06050a';
        for (let j = 0; j < h; j += 4) {
          const q = abs(j - Y - 10) < r ? Math.sqrt(r * r - (j - Y - 10) ** 2) : 0;
          g.fillRect(0, j, max(0, round(X - q)), 4);
          g.fillRect(round(X + q), j, max(0, w - round(X + q)), 4);
        }
        g.globalAlpha = 1;
      }
    }
  }
}
function sign(g: Ink, a: Ail, x: number, y: number, c: string): void {
  if (a === 'web') { rod(g, c, x - 3, y - 3, x + 3, y + 3, 1); rod(g, c, x + 3, y - 3, x - 3, y + 3, 1); rect(g, c, x - 2, y, 5, 1); rect(g, c, x, y - 2, 1, 5); }
  else if (a === 'poison' || a === 'mire') { rect(g, c, x, y - 4, 1, 2); rect(g, c, x - 1, y - 2, 3, 2); rect(g, c, x - 2, y, 5, 3); rect(g, '#ffffff', x - 1, y, 1, 1); }
  else if (a === 'burn') { rect(g, c, x, y - 4, 2, 3); rect(g, c, x - 2, y - 1, 5, 4); rect(g, '#ffe9a0', x - 1, y + 1, 2, 2); }
  else if (a === 'chill' || a === 'slip') { rect(g, c, x - 3, y, 7, 1); rect(g, c, x, y - 3, 1, 7); rect(g, c, x - 2, y - 2, 1, 1); rect(g, c, x + 2, y + 2, 1, 1); rect(g, c, x + 2, y - 2, 1, 1); rect(g, c, x - 2, y + 2, 1, 1); }
  else if (a === 'hush') { rect(g, c, x - 3, y, 7, 2); rod(g, '#ffffff', x - 3, y + 3, x + 3, y - 3, 1); }
  else if (a === 'dark') { rect(g, c, x - 3, y - 1, 7, 3); rect(g, '#ffffff', x, y, 1, 1); rod(g, '#ffffff', x - 3, y + 3, x + 3, y - 3, 1); }
  else if (a === 'mad') { for (let i = 0; i < 12; i++) rect(g, c, x + cos(i * 0.9) * i * 0.3, y + sin(i * 0.9) * i * 0.3, 1, 1); }
  else { rect(g, c, x - 2, y - 3, 5, 6); rect(g, OUT, x - 1, y - 1, 1, 1); rect(g, OUT, x + 1, y - 1, 1, 1); }
}
