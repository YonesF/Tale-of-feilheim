/** Vesperfen's sky and far shore, and under them the near plane: the carved nave (scenery/fen.ts, T-171) over the solid tiles of the collision grid. */
import { bayer, Pixmap, hex, mix, rng, valueNoise, fbm, withAlpha } from '../lib/pixmap.ts';
import { vesper } from '../../src/game/world/vesper.ts';
import { fenNave } from './scenery/fen.ts';

const night = hex('100e22'),
  indigo = hex('1b1a35'),
  stone = hex('29304b'),
  rim = hex('465578'),
  moss = hex('286063'),
  mist = hex('76bdaf'),
  sea = hex('19384c'),
  gold = hex('e49659'),
  ghost = hex('a9ffde');

function halo(p: Pixmap, x: number, y: number, r: number, color: number, strength: number) {
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const a = Math.max(0, 1 - Math.hypot(i, j) / r);
      if (a > 0) p.set(x + i, y + j, withAlpha(color, Math.round(a * a * strength)));
    }
}

function sky() {
  const p = new Pixmap(1100, 240),
    rand = rng(81),
    n = valueNoise(85);
  const stops = [hex('100f29'), hex('292952'), hex('61557d'), hex('6494a5'), hex('96cfb8')];
  for (let y = 0; y < 156; y++)
    for (let x = 0; x < p.w; x++) {
      const h = y / 40,
        k = Math.floor(h);
      let c = mix(stops[k], stops[k + 1], Math.floor((h - k) * 6 + bayer(x, y)) / 6);
      const vapor = fbm(n, x / 93, y / 16, 4);
      if (vapor > 0.54) c = mix(c, hex('222044'), Math.min(0.53, Math.floor((vapor - 0.5) * 14) / 8));
      if (rand() < 0.0025) c = mix(c, ghost, 0.58);
      p.put(x, y, c);
    }
  const mx = 268,
    my = 83;
  halo(p, mx, my, 100, ghost, 169);
  halo(p, mx, my, 45, ghost, 144);
  p.disc(mx, my, 28, hex('e7f8d5'));
  for (let j = -28; j <= 28; j++)
    for (let i = -28; i <= 28; i++) {
      const d = Math.hypot(i, j);
      if (d < 27 && fbm(n, i / 9, j / 8) > 0.56) p.set(mx + i, my + j, hex('abe3cc', 135));
    }
  for (let i = 0; i < 80; i++) {
    const x = Math.floor(rand() * p.w),
      y = 80 + Math.floor(rand() * 47);
    p.rect(x, y, Math.floor(rand() * 72), 1, hex('dde5e1', 66));
  }
  // Islands, broken viaducts and clustered spires, fading into the tidal haze.
  for (let layer = 0; layer < 2; layer++) {
    const base = layer ? hex('222644') : hex('494868');
    for (let x = 0; x < p.w; x++) {
      const h = fbm(n, x / 77, layer + 42);
      const y = Math.floor(149 - (layer ? 42 : 67) * h);
      p.vline(x, y, 155, base);
      if (rand() < 0.35) {
        const tall = Math.floor(rand() * 12);
        p.vline(x, y - tall, y, base);
        for (let i = 0; i < tall; i++) p.rect(x - Math.floor(i / 5), y - tall + i, 1 + 2 * Math.floor(i / 5), 1, base);
      }
    }
    for (const [center, high] of layer
      ? [
          [78, 80],
          [398, 62],
          [616, 76],
          [884, 52],
          [1038, 80],
        ]
      : [
          [163, 98],
          [321, 92],
          [510, 84],
          [738, 82],
          [967, 83],
        ]) {
      for (const offset of [-51, -33, 34, 49, -15, 17, 0]) {
        const x = center + offset,
          y = high + Math.floor(Math.abs(offset) * 0.87 + rand() * 9),
          w = offset === 0 ? 10 : 4 + Math.floor(rand() * 4);
        p.rect(x - w, y, w * 2, 155 - y, base);
        p.rect(x - w + 1, y + 1, 2, 149 - y, mix(base, rim, 0.5));
        for (let i = 0; i < w * 3; i++) {
          const b = Math.round(w * (i / (3 * w)) ** 1.8);
          p.rect(x - b, y - w * 3 + i, b * 2 + 1, 1, base);
        }
        p.vline(x, y - 3 * w - 7, y, base);
        p.hline(x - 2, x + 2, y - 3 * w - 4, base);
        for (let i = 0; i < 3; i++) p.rect(x - w - 2, y + i * 11, 2 * w + 4, 2, base);
        for (let i = -1; i <= 1; i++) {
          p.vline(x + i * 3, y + 4, y + 9, rand() < 0.24 ? gold : rim);
          p.vline(x + i * 3, y + 14, y + 18, rand() < 0.15 ? gold : stone);
        }
        for (const s of [-1, 1]) {
          p.line(x + s * w, y + 16, x + s * (w + 9), y + 29, base);
          p.line(x + s * w, y + 17, x + s * (w + 9), y + 30, base);
          p.rect(x + s * (w + 9), y + 25, 2, 18, base);
        }
      }
    }
    if (layer)
      for (let i = 0; i < 11; i++) {
        const x = 473 + i * 30;
        p.rect(x, 125, 5, 31, base);
        p.rect(x, 122, 30, 4, base);
        for (let j = 0; j < 10; j++) p.rect(x + j, 125, 25 - 2 * j, 1, base);
      }
    for (let y = 90; y < 156; y++) p.rect(0, y, p.w, 1, withAlpha(mist, Math.floor((y - 90) ** 2 * 0.037)));
  }
  for (let y = 156; y < 240; y++)
    for (let x = 0; x < p.w; x++) {
      const dx = Math.round(14 * (n(x / 18, y * 13) - 0.5));
      const c = p.get(Math.min(p.w - 1, Math.max(0, x + dx)), 155 - Math.floor((y - 156) * 1.25));
      const ripple = n(x / 11, y * 23);
      p.put(x, y, mix(c, sea, Math.min(0.94, 0.42 + (y - 156) / 62 + (ripple > 0.75 ? -0.33 : 0))));
    }
  return p;
}

export function paintVesper() {
  const area = vesper(),
    p = new Pixmap(area.cols * 16, 240),
    rand = rng(225);
  const roll = (n: number) => Math.floor(rand() * n);
  p.blit(fenNave().near, 0, 0);
  for (let c = 0; c < area.cols; c++)
    for (let r = 0; r < area.rows; r++) {
      const x = c * 16,
        y = r * 16,
        ch = area.tiles[r][c];
      if (ch !== '#') continue;
      p.rect(x, y, 16, 16, night);
      const open = area.tiles[r - 1]?.[c] !== '#';
      for (let j = 0; j < 2; j++) {
        const u = x,
          v = y + 8 * j;
        p.rect(u, v, 15, 7, indigo);
        p.rect(u + 1, v, 14, 1, stone);
        if (j === 1 && c % 4 === 1) {
          p.rect(u + 4, v, 8, 8, night);
          p.disc(u + 8, v + 4, 3, stone);
          p.disc(u + 8, v + 4, 2, night);
          p.set(u + 8, v + 3, moss);
        }
        for (let i = 0; i < 7; i++) p.rect(u + roll(13), v + roll(6), roll(4) + 1, 1, roll(2) ? night : stone);
      }
      if (!open) continue;
      p.rect(x, y, 16, 6, night);
      p.rect(x, y, 15, 4, rim);
      p.hline(x, x + 14, y, mist);
      p.hline(x + roll(8), x + 11, y + 2, stone);
      for (let i = 0; i < 6; i++) {
        const u = x + roll(16);
        p.vline(u, y + 4, y + 5 + roll(10), roll(2) ? sea : moss);
      }
      if (c > 90 || roll(5) < 3) continue;
      for (let i = 0; i < 9; i++) {
        const u = x + roll(16),
          v = y - 2 - roll(13);
        p.line(u, y - 1, u - 4, v, roll(2) ? moss : sea);
        if (i % 4 === 0) {
          p.rect(u - 5, v - 1, 3, 2, hex('49ac99'));
          p.set(u - 4, v - 2, ghost);
        }
      }
    }
  const sheet = new Pixmap(p.w, 480);
  sheet.blit(sky(), 0, 0);
  sheet.blit(p, 0, 240);
  return sheet;
}
