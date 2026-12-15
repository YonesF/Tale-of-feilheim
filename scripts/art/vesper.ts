/** Vesperfen, two depth planes. Coordinates of the near plane follow the collision grid exactly. */
import { bayer, Pixmap, hex, mix, rng, valueNoise, fbm, withAlpha } from '../lib/pixmap.ts';
import { vesper } from '../../src/game/world/vesper.ts';

const night = hex('100e22'),
  indigo = hex('1b1a35'),
  stone = hex('29304b'),
  rim = hex('465578'),
  moss = hex('286063'),
  mist = hex('76bdaf'),
  sea = hex('19384c'),
  copper = hex('9b5351'),
  gold = hex('e49659'),
  fire = hex('ffdf96'),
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
  function willow(x: number, y: number, s: number) {
    for (let i = 0; i < 100; i++) {
      const k = x + Math.round(s * 9 * Math.sin(i * 0.055)),
        w = 3 + Math.floor(9 * Math.exp(-i * 0.1));
      p.rect(k - w, y - i, w * 2, 1, night);
      p.hline(k + w - 2, k + w - 1, y - i, stone);
      if (i > 37 && i % 10 === 0) {
        const d = roll(2) ? 1 : -1;
        for (let j = 0; j < 46; j++) {
          const u = k + j * d,
            v = y - i - Math.round(14 * Math.sin(j * 0.05));
          p.rect(u, v, 1, 4 - Math.floor(j / 13), night);
          if (j < 8) continue;
          p.disc(u, v - roll(7), roll(6), roll(2) ? indigo : sea);
          if (roll(3)) continue;
          const len = 10 + roll(40);
          for (let l = 0; l < len; l++) {
            p.set(u, v + l, indigo);
            if (roll(4) === 0) p.rect(u + roll(3) - 1, v + l, 2, 2, roll(6) ? moss : mist);
          }
        }
      }
    }
  }
  for (const [x, y, d] of [
    [14, 188, 1],
    [297, 190, -1],
    [547, 189, 1],
    [1084, 192, -1],
    [1321, 181, 1],
    [1905, 190, 1],
  ])
    willow(x, y, d);

  // Cut-stone lancets. Broken masonry leaves a view of the estuary between sanctuaries.
  for (const [x, w, y] of [
    [-18, 130, 54],
    [576, 151, 25],
    [727, 151, 25],
    [878, 151, 25],
    [1136, 114, 43],
    [1456, 104, 12],
    [1768, 105, 12],
  ]) {
    for (const d of [-1, 1]) {
      const foot = x + (d < 0 ? w : 0);
      for (let i = 0; i < w / 2; i++) {
        const v = Math.round(y + 78 * Math.sqrt(1 - i / (w * 0.66)));
        const u = foot + i * d;
        p.rect(u, 0, 1, v, night);
        for (const [k, col] of [
          [0, rim],
          [2, stone],
          [5, indigo],
          [11, stone],
          [14, rim],
          [15, night],
        ] as const)
          p.set(u, v - k, col);
        if (i % 9 === 0) p.vline(u, v - 13, v - 4, stone);
        if (roll(5) === 0) {
          const len = roll(26);
          p.vline(u, v, v + len, indigo);
          p.rect(u - 1, v + len, 2, 3, moss);
        }
      }
      const u = foot - 10;
      p.rect(u, 0, 20, 192, night);
      for (let j = 0; j < 20; j++) p.vline(u + j, 0, 191, [indigo, stone, rim, stone, night][j % 5]);
      for (let j = 0; j < 192; j += 16) {
        p.hline(u, u + 19, j, night);
        p.rect(u + roll(16), j + 1, 3, roll(12), indigo);
      }
      for (let j = 0; j < 36; j++) {
        const k = roll(19),
          v = roll(170);
        p.rect(u + k, v, 1, roll(12), night);
      }
      for (const k of [y + 67, y + 74, 165, 178]) {
        p.rect(u - 4, k, 28, 7, night);
        p.rect(u - 3, k + 1, 26, 2, rim);
        p.rect(u - 1, k + 3, 22, 2, stone);
      }
    }
  }
  // Wrecked ferries among the reeds, still bearing their vigil lights.
  // Moor the ferries just behind the quay. The water cuts across the bottom plank.
  const waterline = 12 * 16 - 2;
  for (const x of [183, 474, 993, 1385]) {
    for (let i = -32; i <= 32; i++) {
      const lift = Math.floor((i / 12) ** 2);
      const y = waterline - 7 - lift;
      const keel = waterline - Math.max(0, Math.abs(i) - 22);
      p.vline(x + i, y, keel, night);
      p.set(x + i, y, moss);
      if (y + 4 < keel) p.set(x + i, y + 4, stone);
      p.set(x + i, waterline + 1, Math.abs(i) < 24 ? indigo : sea);
    }
    p.line(x - 21, waterline - 5, x - 11, waterline - 40, night);
    p.line(x - 20, waterline - 5, x - 10, waterline - 40, night);
    p.hline(x - 19, x - 2, waterline - 36, indigo);
    p.vline(x - 4, waterline - 36, waterline - 28, indigo);
    halo(p, x - 4, waterline - 25, 15, gold, 133);
    p.rect(x - 5, waterline - 28, 3, 5, gold);
    p.vline(x - 4, waterline - 27, waterline - 25, fire);
    p.line(x + 8, waterline - 20, x + 26, waterline - 1, stone);
    for (const d of [-1, 1]) {
      p.rect(x + d * 24 - 7, waterline, 14, 1, moss);
      p.rect(x + d * 25 - 2, waterline - 1, 5, 1, mist);
      p.rect(x + d * 32 - 3, waterline - 2, 6, 1, moss);
    }
    p.hline(x - 10, x + 4, waterline, sea);
    p.hline(x - 6, x - 3, waterline + 1, copper);
  }
  // A broken rose window above the choir and two surviving lights in the tribunal.
  for (const [x, y, r] of [
    [651, 30, 23],
    [802, 30, 23],
    [953, 30, 23],
    [1555, 63, 29],
    [1773, 63, 29],
  ]) {
    halo(p, x, y, r + 33, hex('72b2df'), 76);
    p.disc(x, y, r + 3, night);
    p.disc(x, y, r + 2, rim);
    p.disc(x, y, r + 1, indigo);
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const d = Math.hypot(i, j) / r;
        if (d > 1) continue;
        const a = Math.atan2(j, i),
          f = Math.cos(a * 8);
        const lead = Math.abs(d - (0.56 + 0.17 * f)) < 0.04 || Math.abs(d - 0.9) < 0.04 || f < -0.93;
        const glass = mix(d < 0.55 ? hex('915475') : hex('295777'), mist, 0.13 + roll(3) * 0.08 + 0.21 * f);
        p.set(x + i, y + j, lead ? indigo : glass);
      }
    p.disc(x, y, 6, night);
    p.disc(x, y, 5, copper);
    p.disc(x, y, 4, gold);
    p.disc(x, y, 2, fire);
  }
  // Suspended votives and garlands mark the ferry, ruined choir and tribunal.
  for (const [x, w, h] of [
    [48, 234, 40],
    [338, 197, 50],
    [620, 340, 26],
    [1079, 216, 54],
    [1463, 202, 17],
    [1665, 203, 17],
  ]) {
    for (const anchor of [x, x + w]) {
      p.vline(anchor, 0, h, night);
      for (let k = h; k > 0; k -= 5) p.rect(anchor - 1, k, 3, 2, stone);
      p.disc(anchor, h, 2, copper);
      p.set(anchor, h, fire);
    }
    for (let j = 0; j <= w; j++) {
      const y = h + Math.round(34 * Math.sin((j * Math.PI) / w));
      p.rect(x + j, y, 1, 2, night);
      if (j % 3 === 0) p.set(x + j, y, copper);
      if (j % 47 !== 21) continue;
      const v = y + 9 + roll(21);
      p.vline(x + j, y, v, night);
      halo(p, x + j, v, 18, gold, 96);
      p.disc(x + j, v, 4, night);
      p.rect(x + j - 1, v - 2, 3, 6, gold);
      p.vline(x + j, v - 1, v + 2, fire);
      p.rect(x + j - 2, v + 4, 5, 1, copper);
      p.vline(x + j, v + 5, v + 8, night);
    }
  }
  for (let c = 0; c < area.cols; c++)
    for (let r = 0; r < area.rows; r++) {
      const x = c * 16,
        y = r * 16,
        ch = area.tiles[r][c];
      if (ch === '=') {
        p.rect(x, y, 16, 6, night);
        p.rect(x, y + 1, 15, 3, copper);
        p.hline(x, x + 14, y, gold);
        p.hline(x + 2, x + 7, y, fire);
        p.hline(x + roll(6), x + 10, y + 2, hex('572f41'));
        p.rect(x + 1, y, 2, 7, stone);
        if (area.tiles[r][c - 1] !== '=' || area.tiles[r][c + 1] !== '=') {
          p.rect(x + 5, y - 7, 4, 16, night);
          p.rect(x + 6, y - 6, 2, 12, copper);
          p.hline(x + 5, x + 8, y - 7, gold);
          p.hline(x + 5, x + 8, y - 3, fire);
          p.hline(x, x + 14, y, gold);
        }
        p.set(x + 1, y, ghost);
        if (c % 3 === 0) {
          for (let j = 0; j < 6; j++) p.rect(x + 1, y + 5 + j * 3, 2 + (j % 2), 2, rim);
          p.rect(x + 1, y + 23, 2, 2, mist);
        }
        continue;
      }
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
