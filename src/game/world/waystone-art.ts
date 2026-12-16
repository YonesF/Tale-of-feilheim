/**
 * A waystone (T-144), painted in code: a tall leaning stone on a stepped plinth, cut with runes that differ from land to
 * land. Asleep, the runes are only cuts. Awake, they burn in the land's colour, a ring turns over the plinth and sparks
 * climb. No DOM at import.
 */
import { WAYSTONES, type Land } from '../data/waystones.ts';

type Ctx = CanvasRenderingContext2D;
const W = 48;
const H = 64;
const STONE = ['#0c0b12', '#1b1a25', '#2c2b39', '#424152', '#5f5d6c', '#8b8790'] as const;
const stones = new Map<Land, HTMLCanvasElement>();
const hash = (a: number, b: number) => {
  let n = Math.imul(a + 31, 374761393) + Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
/** The stone's half width and lean at a height above the plinth (px). */
const half = (j: number) => 7.5 - j * 0.055 - Math.max(0, j - 40) * 0.75;
const lean = (j: number) => Math.round(j * 0.05);

/** The rune cut at (u, v), five wide and five high, mirrored so it reads as a sign. Three to a stone. */
function cut(land: Land, rune: number, u: number, v: number): boolean {
  const m = Math.min(u, 4 - u);
  if (m === 2) return v === 0 || v === 4 || hash(land.charCodeAt(0) + rune * 5, 90 + v) > 0.35;
  return hash(land.charCodeAt(0) * 3 + rune * 17 + m, v) > 0.52;
}

function paint(land: Land): HTMLCanvasElement {
  const hit = stones.get(land);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const px = (x: number, y: number, col: string, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const seed = land.charCodeAt(0);
  const cx = W / 2;
  // The plinth: two worn steps.
  for (const [w, y] of [[38, 60], [28, 56]] as const) {
    px(cx - w / 2 - 1, y - 1, STONE[0], w + 2, 5);
    for (let x = 0; x < w; x++) {
      const n = hash(x + seed, y);
      px(cx - w / 2 + x, y, n > 0.2 ? STONE[4] : STONE[5]);
      for (let j = 1; j < 4; j++) px(cx - w / 2 + x, y + j, (x + (y === 60 ? 4 : 0)) % 9 === 0 ? STONE[1] : hash(x, y * 9 + j + seed) > 0.7 ? STONE[3] : STONE[2]);
    }
  }
  // The stone, lit from the upper left and darkening to the right.
  for (let j = 0; j < 50; j++) {
    const q = Math.round(half(j));
    if (q < 1) break;
    const mid = cx + lean(j);
    const y = 55 - j;
    px(mid - q - 1, y, STONE[0], q * 2 + 3);
    for (let i = -q; i <= q; i++) {
      const k = (i + q) / (2 * q);
      const n = hash(i * 3 + seed, j) * 0.8 + ((i + j) & 1) * 0.35;
      const v = 4.5 - k * 2.9 + (n - 0.55);
      px(mid + i, y, STONE[Math.max(1, Math.min(5, Math.round(v)))]!);
    }
  }
  px(cx + lean(49) - 1, 4, STONE[0], 3);
  // A crack, some moss, and the runes, cut dark with a lit lower lip.
  for (let j = 0, x = 4; j < 15; j++, x += hash(j, seed) > 0.5 ? -1 : 0) px(cx + x + lean(j), 54 - j, STONE[0]);
  for (let i = 0; i < 16; i++) px(cx - 8 + hash(i, seed + 2) * 16, 49 + hash(i, seed + 3) * 8, hash(i, 4) > 0.5 ? '#3c4a36' : '#2a3629', 1, 2);
  runes(land, (x, y) => {
    px(x, y + 1, STONE[5]);
    px(x, y, STONE[0]);
  });
  stones.set(land, c);
  return c;
}

/** Calls `at` for each cut pixel of the three runes, in the stone's own canvas. */
function runes(land: Land, at: (x: number, y: number, rune: number) => void): void {
  for (let r = 0; r < 3; r++)
    for (let v = 0; v < 5; v++) for (let u = 0; u < 5; u++) if (cut(land, r, u, v)) at(W / 2 - 2 + u + lean(18 + r * 10), 20 + (2 - r) * 10 - 4 + v, r);
}

/** Draws a waystone with its feet at (x, y). `t` is 0 under reduced motion. */
export function drawWaystone(g: Ctx, land: Land, awake: boolean, x: number, y: number, t: number): void {
  const left = Math.round(x - W / 2);
  const top = Math.round(y - H);
  const hue = WAYSTONES[land].hue;
  // The half of the ring that passes behind the stone.
  const ring = (front: boolean) => {
    g.fillStyle = hue;
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      if (Math.sin(a) > 0 !== front) continue;
      const lit = (i + Math.floor(t * 9)) % 11 < 7;
      g.globalAlpha = lit ? (front ? 0.95 : 0.5) : 0.15;
      g.fillRect(Math.round(x + Math.cos(a) * 17), Math.round(y - 15 + Math.sin(a) * 4), 1, 1);
    }
    g.globalAlpha = 1;
  };
  if (awake) ring(false);
  g.drawImage(paint(land), left, top);
  if (!awake) return;
  runes(land, (rx, ry, r) => {
    g.globalAlpha = 0.72 + Math.sin(t * 2.2 - r * 0.9) * 0.28;
    g.fillStyle = hue;
    g.fillRect(left + rx, top + ry, 1, 1);
  });
  ring(true);
  for (let i = 0; i < 9; i++) {
    const k = (hash(i, 5) + t * (0.16 + hash(i, 6) * 0.12)) % 1;
    g.globalAlpha = (1 - k) * 0.9;
    g.fillStyle = i % 3 ? hue : '#fffbe8';
    g.fillRect(Math.round(x + (hash(i, 7) - 0.5) * 30 + Math.sin(k * 6 + i) * 2), Math.round(y - 4 - k * 52), 1, 1);
  }
  g.globalAlpha = 1;
}
