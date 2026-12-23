/**
 * The delves' own drawing (T-142): the far dark behind each one's rooms, the mouths on the road, the crack in a tomb's
 * wall and the old masonry behind a ruin. Painted once into canvases, in code; no DOM at import.
 */
import { delve, type DelveId } from '../data/delves.ts';
import { drawFixture, picture } from './fixtures.ts';

type Ctx = CanvasRenderingContext2D;
const W = 480;
const H = 320;
let plate: HTMLCanvasElement | undefined;
let plateOf: DelveId | undefined;

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}
const roller = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** `#rrggbb` mixed toward another, in eighths, so the plate keeps a short palette. */
export function blend(a: string, b: string, t: number): string {
  const n = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16);
  return '#' + [1, 3, 5].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

/** A plate that joins itself on all four sides, so a delve of any size has a far wall. */
function paint(id: DelveId): HTMLCanvasElement {
  const d = delve(id);
  const [c, g] = canvas(W, H);
  const roll = roller(700 + id.length * 37 + id.charCodeAt(0));
  const shade = (t: number) => blend(d.deep, d.hue, t);
  const box = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    // Wrapped, so nothing is cut at a seam.
    for (const ox of [0, -W, W]) for (const oy of [0, -H, H]) g.fillRect(Math.round(x) + ox, Math.round(y) + oy, Math.round(w), Math.round(h));
  };
  const disc = (x: number, y: number, r: number, col: string) => {
    for (let j = -r; j <= r; j++) { const q = Math.floor(Math.sqrt(r * r - j * j)); box(x - q, y + j, q * 2 + 1, 1, col); }
  };
  box(0, 0, W, H, d.deep);
  // Courses of rough stone, barely there.
  for (let y = 0; y < H; y += 20) for (let x = (y / 20) % 2 ? -18 : 0; x < W; x += 40) {
    const v = 0.03 + roll() * 0.05;
    box(x + 1, y + 1, 38, 18, shade(v));
    box(x + 1, y + 1, 38, 1, shade(v + 0.04));
  }
  // Two storeys of arches, with the delve's own light standing in them.
  for (const y0 of [0, 160]) for (let i = 0; i < 4; i++) {
    const x = i * 120 + (y0 ? 60 : 0);
    const r = 34;
    for (let j = 0; j < 118; j++) {
      const q = j < r ? Math.sqrt(r * r - (r - j) ** 2) : r;
      box(x - q, y0 + 26 + j, q * 2, 1, shade(0.04 + 0.14 * (j / 118)));
      box(x - q - 2, y0 + 26 + j, 2, 1, shade(0.2));
      box(x + q, y0 + 26 + j, 2, 1, shade(0.1));
    }
    const lit = roll();
    const base = y0 + 143;
    switch (d.scene) {
      case 'barrow': // laid-out kings, one over another
        for (const k of [0, 1, 2]) { box(x - 22, base - 14 - k * 30, 44, 4, shade(0.24)); box(x - 16, base - 20 - k * 30, 32, 6, shade(0.12)); disc(x - 13, base - 21 - k * 30, 3, shade(0.34)); if (lit > 0.5 && k === 1) box(x - 16, base - 27 - k * 30, 7, 2, shade(0.8)); }
        break;
      case 'foundry': // crucibles and falling slag
        box(x - 2, y0 + 30, 4, 70, shade(0.6)); box(x - 1, y0 + 30, 2, 80, shade(0.95)); disc(x, base - 20, 15, shade(0.1)); box(x - 15, base - 30, 30, 4, shade(0.75)); box(x - 17, base - 34, 34, 3, shade(0.2));
        break;
      case 'roots':
        for (let k = 0; k < 7; k++) { let rx = x - 26 + k * 9; for (let j = 0; j < 100 - k * 6; j++) { rx += Math.sin(j * 0.09 + k * 2 + i) * 0.7; box(rx, y0 + 28 + j, 3 - j / 45, 1, shade(0.16 + (k % 3) * 0.06)); } if (k % 3 === 1) disc(rx, y0 + 130 - k * 6, 2, shade(0.8)); }
        break;
      case 'glass':
        for (let k = -2; k <= 2; k++) for (let j = 0; j < 80 - Math.abs(k) * 12; j += 9) box(x + k * 11 - 4, y0 + 46 + Math.abs(k) * 9 + j, 8, 8, shade(0.12 + roll() * 0.34));
        break;
      case 'stars':
        for (let k = 0; k < 26; k++) box(x - 30 + roll() * 60, y0 + 40 + roll() * 96, 1, 1, shade(0.5 + roll() * 0.5)); if (i % 2) { disc(x, y0 + 84, 15, shade(0.85)); disc(x + 5, y0 + 80, 13, shade(0.16)); }
        break;
      case 'teeth':
        for (let k = -3; k <= 3; k++) { const n = 26 - Math.abs(k) * 4; for (let j = 0; j < n; j++) { const q = 4 * (1 - j / n); box(x + k * 9 - q, y0 + 40 + Math.abs(k) * 5 + j, q * 2, 1, shade(0.42)); box(x + k * 9 - q, base - 4 - j, q * 2, 1, shade(0.3)); } } disc(x, y0 + 92, 4, shade(0.9));
        break;
    }
  }
  // Piers between the arches, nearer and darker.
  for (let x = 60; x < W; x += 120) for (const y0 of [0, 160]) { const px = x + (y0 ? 60 : 0); box(px - 9, y0, 18, 160, shade(0.015)); box(px - 9, y0, 2, 160, shade(0.16)); box(px - 13, y0 + 22, 26, 5, shade(0.1)); box(px - 13, y0 + 146, 26, 8, shade(0.07)); }
  return c;
}

export function drawDelve(g: Ctx, id: DelveId, w: number, h: number, camX: number, camY: number, t: number): void {
  if (!plate || plateOf !== id) {
    plate = paint(id);
    plateOf = id;
  }
  const ox = ((Math.floor(camX * 0.35) % W) + W) % W;
  const oy = ((Math.floor(camY * 0.35) % H) + H) % H;
  for (let y = -oy; y < h; y += H) for (let x = -ox; x < w; x += W) g.drawImage(plate, x, y);
  // Motes rising through it.
  g.fillStyle = delve(id).hue;
  g.globalAlpha = 0.45;
  for (let i = 0; i < 26; i++) {
    const x = (((i * 131 + Math.sin(t * 0.7 + i) * 8 - camX * 0.6) % w) + w) % w;
    const y = (((i * 73 - t * (5 + (i % 5) * 2) - camY * 0.6) % h) + h) % h;
    g.fillRect(Math.round(x), Math.round(y), 1, i % 5 ? 1 : 2);
  }
  g.globalAlpha = 1;
}

/** Stains a painted band of a delve's stone with its hue. */
export function stain(g: Ctx, id: DelveId, x: number, y: number, w: number, h: number): void {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = 0.17;
  g.fillStyle = delve(id).hue;
  g.fillRect(x, y, w, h);
  g.restore();
}

const mouths = new Map<string, HTMLCanvasElement>();
/** The mouth of a delve: a porch of old stone over a stair, lit from below in the delve's own colour. 96 × 88, feet at (48, 86). */
function mouth(id: DelveId): HTMLCanvasElement {
  const hit = mouths.get(id);
  if (hit) return hit;
  const d = delve(id);
  const [c, g] = canvas(96, 88);
  const roll = roller(90 + id.charCodeAt(1) * 7);
  const stone = ['#0d0c13', '#1d1c27', '#30303e', '#494856', '#6d6a72', '#9b958f'];
  const box = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  // The dark inside, and the light at the bottom of the stair.
  for (let j = 0; j < 50; j++) { const q = j < 18 ? Math.sqrt(18 * 18 - (18 - j) ** 2) : 18; box(48 - q, 36 + j, q * 2, 1, blend('#050409', d.hue, Math.max(0, (j - 14) / 36) ** 2 * 0.55)); }
  for (let k = 0; k < 6; k++) { box(48 - 17 + k * 1.5, 84 - k * 6, 34 - k * 3, 2, blend(stone[3], d.hue, 0.1 + k * 0.09)); box(48 - 17 + k * 1.5, 86 - k * 6, 34 - k * 3, 2, stone[0]); }
  // Voussoirs.
  for (let i = 0; i <= 12; i++) { const a = Math.PI + (i / 12) * Math.PI; for (let r = 18; r < 27; r++) { const x = 48 + Math.cos(a) * r; const y = 54 + Math.sin(a) * r; box(x - 2, y - 2, 4, 4, i % 2 ? stone[2] : stone[3]); } const x = 48 + Math.cos(a) * 26; const y = 54 + Math.sin(a) * 26; box(x - 1, y - 1, 2, 2, stone[5]); }
  // Piers, a lintel that has slipped, and a gable with the delve's sign.
  for (const s of [-1, 1]) { const x = 48 + s * 31; box(x - 8, 34, 16, 52, stone[0]); for (let y = 35; y < 86; y += 8) { const v = roll(); box(x - 7, y, 14, 7, v > 0.6 ? stone[3] : stone[2]); box(x - 7, y, 14, 1, stone[4]); box(x - 7, y, 1, 7, stone[4]); if (v > 0.8) box(x - 2 + v * 4, y + 2, 1, 5, stone[0]); } box(x - 10, 30, 20, 5, stone[0]); box(x - 9, 30, 18, 4, stone[3]); box(x - 9, 30, 18, 1, stone[5]); box(x - 10, 81, 20, 5, stone[2]); box(x - 10, 81, 20, 1, stone[4]); }
  for (let j = 0; j < 20; j++) { const q = 40 - j * 1.7; box(48 - q, 28 - j, q * 2, 1, j < 2 ? stone[0] : j % 6 === 0 ? stone[1] : stone[2]); box(48 - q, 28 - j, 2, 1, stone[5]); box(48 + q - 2, 28 - j, 2, 1, stone[1]); }
  box(6, 27, 84, 3, stone[4]); box(6, 30, 84, 1, stone[0]);
  for (let j = -5; j <= 5; j++) { const q = 5 - Math.abs(j); box(48 - q, 18 + j, q * 2 + 1, 1, j < 0 ? d.hue : blend(d.hue, '#000000', 0.35)); } box(47, 17, 3, 3, '#fff6dc');
  // Moss, ivy and rubble.
  for (let i = 0; i < 46; i++) { const x = 8 + roll() * 80; const y = 28 + roll() * 6; box(x, y, 1, 2 + roll() * 9 * roll(), roll() > 0.5 ? '#2c3a2c' : '#45543a'); }
  for (let i = 0; i < 12; i++) { const x = roll() * 92; const s = 2 + roll() * 4; if (x > 26 && x < 68) continue; box(x, 86 - s, s + 1, s, stone[2]); box(x, 86 - s, s + 1, 1, stone[4]); }
  mouths.set(id, c);
  return c;
}

/** Draws `delve.mouth` or `delve.crack` with its feet at (x, y). `id` is the delve behind it. */
export function drawDelveDoor(g: Ctx, sprite: string, id: DelveId, x: number, y: number, t: number, carved?: HTMLImageElement): void {
  const hue = delve(id).hue;
  if (sprite === 'delve.mouth') {
    if (carved && picture(`mouth.${id}`)) { drawFixture(g, carved, `mouth.${id}`, x, y + 1); return; }
    g.drawImage(mouth(id), Math.round(x - 48), Math.round(y - 86));
    return;
  }
  // A crack with something on the other side.
  for (let j = 0; j < 30; j++) {
    const q = Math.max(0, 4.5 * Math.sin((j / 30) * Math.PI) + Math.sin(j * 1.7) * 1.1);
    const cx = Math.round(x + Math.sin(j * 0.5) * 2);
    g.fillStyle = '#050409';
    g.fillRect(cx - Math.round(q) - 1, Math.round(y) - j - 1, Math.round(q) * 2 + 2, 1);
    g.fillStyle = hue;
    g.globalAlpha = 0.55 + Math.sin(t * 2 + j * 0.3) * 0.2;
    g.fillRect(cx - Math.floor(q * 0.5), Math.round(y) - j - 1, Math.max(1, Math.floor(q)), 1);
    g.globalAlpha = 1;
  }
}
