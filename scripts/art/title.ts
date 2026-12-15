import { Pixmap, hex, mix, rng, valueNoise, fbm, bayer } from '../lib/pixmap.ts';

// The last watch. Paint back to front at native resolution, once at build time.
export function paintTitle() {
  const p = new Pixmap(480, 270),
    rand = rng(4357),
    noise = valueNoise(817);
  const roll = (n: number) => Math.floor(rand() * n);
  const [black, ink, rock, slate, red, rose, fire, light] = [
    '070711',
    '100e20',
    '23182c',
    '483048',
    '891c31',
    'de4341',
    'ff994c',
    'ffe8a1',
  ].map((c) => hex(c));
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const sky = hex('38203d'),
    haze = hex('ee6747');
  for (let y = 0; y < 270; y++)
    for (let x = 0; x < 480; x++) {
      const d = Math.hypot(x - 367, y - 80);
      const cloud = fbm(noise, x / 91, y / 16, 5);
      const glow = clamp(1 - d / 169) * 0.85 + Math.exp(-(((y - 156) / 45) ** 2)) * 0.34;
      const shade = clamp((cloud - 0.42) * 3.5);
      const a = mix(ink, sky, clamp(0.16 + y / 140 + cloud - 0.5));
      let c = mix(a, haze, clamp(glow * (1.18 - shade * 0.73)));
      if (d < 78) c = mix(c, rose, (1 - d / 78) * 0.7);
      if (d < 46) {
        const dust = fbm(noise, x / 18, y / 21);
        c = mix(hex('ff6447'), hex('ffe6a0'), clamp((114 - y) / 82 + Math.floor(dust * 6) * 0.045));
        if (d > 44.8) c = light;
      }
      if (shade > 0.55 && y > 42) c = mix(c, mix(sky, red, glow * 0.7), Math.floor((shade - 0.55) * 10) / 6);
      if (rand() < 0.005 && d > 48 && y < 110) c = mix(c, light, 0.25 + rand() * 0.6);
      p.set(x, y, c);
    }
  // Layers of crags, with fog filling the cuts between them.
  for (let j = 0; j < 3; j++)
    for (let x = 0; x < 480; x++) {
      const h = Math.round(
        132 +
          j * 24 +
          29 * Math.sin(x * 0.033 + j * 2) +
          54 * (fbm(noise, x / 44, j + 6) - 0.5) -
          Math.abs(x - 343) * 0.14,
      );
      for (let y = h; y < 250; y++) {
        const k = clamp((y - h) / 64);
        p.set(x, y, mix([hex('743349'), hex('52273e'), rock][j], haze, 0.57 * k + noise(x / 4, y / 17) * 0.08));
      }
    }
  // Viaduct with pointed arches.
  for (let x = 244; x < 376; x++) {
    const u = Math.abs(((x - 245) % 28) - 14),
      y = 139 + Math.floor((376 - x) / 9);
    p.vline(x, y, y + 5 + Math.floor((u * u) / 12), rock);
    if (u > 11) p.vline(x, y, 215, rock);
    if (x % 7 < 3) p.vline(x, y - 2, y, rock);
    if (x % 28 === 8) {
      p.vline(x, y - 6, y, ink);
      p.set(x, y - 7, fire);
      p.set(x, y - 6, light);
      p.set(x, y + 3, fire);
    }
  }
  function spire(x: number, base: number, w: number, top: number, roof: number, c: number) {
    const e = top + roof;
    p.rect(x - w, e, w * 2 + 1, base - e, c);
    for (let i = -w; i <= w; i++) {
      const edge = i === -w || i === w;
      const tone = mix(c, slate, edge ? 0.64 : roll(6) / 19);
      p.vline(x + i, e, base, tone);
      if (i % 3 === 0) p.vline(x + i, e + 4, base, c);
    }
    for (let i = 0; i <= roof; i++) {
      const r = Math.floor((w + 2) * (i / roof) ** 1.7);
      p.hline(x - r, x + r, top + i, c);
      if (r > 1) p.set(x - r, top + i, slate);
    }
    p.vline(x, top - 6, top, c);
    p.hline(x - 1, x + 1, top - 4, c);
    for (let j = e; j < base; j += 14) {
      p.hline(x - w - 1, x + w + 1, j, ink);
      for (let i = x - w + 2; i < x + w; i += 3) {
        const lit = roll(4) === 0;
        p.vline(i, j + 3, j + 6, lit ? fire : black);
        if (lit) p.set(i, j + 4, light);
      }
    }
  }
  for (const [x, w, y, h] of [
    [325, 3, 91, 19],
    [338, 5, 68, 27],
    [350, 4, 78, 23],
    [363, 7, 38, 36],
    [395, 5, 62, 26],
    [411, 4, 84, 21],
    [427, 3, 96, 19],
  ])
    spire(x, 156, w, y, h, rock);
  spire(378, 151, 12, 25, 48, ink);
  spire(372, 139, 4, 53, 26, ink);
  spire(386, 145, 4, 46, 34, ink);
  for (const [x, w, y] of [
    [330, 5, 108],
    [344, 7, 82],
    [357, 5, 95],
    [372, 9, 84],
    [390, 7, 87],
    [404, 5, 101],
    [417, 7, 92],
  ])
    spire(x, 160, w, y, w * 3 + 3, ink);
  // The high keep's pennant and the illuminated gate.
  for (let i = 0; i < 21; i++)
    p.vline(
      378 - i,
      20 + Math.round(2 * Math.sin(i / 4)),
      20 + Math.round(2 * Math.sin(i / 4)) + Math.floor((21 - i) / 4),
      red,
    );
  p.disc(369, 115, 5, black);
  p.disc(369, 115, 3, red);
  for (let i = -2; i <= 2; i++) {
    p.set(369 + i, 115, fire);
    p.set(369, 115 + i, fire);
  }
  for (let i = -6; i <= 6; i++) {
    p.vline(369 + i, 122 + Math.abs(i), 147, black);
    if (Math.abs(i) < 4) {
      p.vline(369 + i, 129 + Math.abs(i), 146, fire);
      p.vline(369 + i, 136 + Math.abs(i), 146, light);
    }
  }
  for (let x = 318; x < 480; x++) {
    const y = Math.round(143 + Math.abs(x - 368) * 0.33 + 13 * (noise(x / 8, 6) - 0.5));
    for (let v = y; v < 270; v++) {
      const r = fbm(noise, (x + v * 0.26) / 10, v / 38, 3);
      const fog = clamp((v - 155) / 53) * (0.28 + noise(x / 48, v / 6) * 0.57);
      p.set(x, v, mix(mix(ink, slate, Math.floor(r * 5) / 7), hex('a23d44'), fog));
    }
  }
  // A flock crossing the last light.
  for (const [x, y] of [
    [300, 80],
    [311, 75],
    [317, 85],
    [292, 91],
    [337, 58],
    [346, 55],
    [432, 75],
  ]) {
    p.line(x - 3, y - 1, x, y + 1, ink);
    p.line(x, y + 1, x + 2, y - 2, ink);
  }
  function pine(x: number, y: number, h: number, c: number) {
    p.vline(x, y - h, y, c);
    for (let j = 4; j < h; j += 2) {
      const r = 1 + roll(1 + j * 0.17);
      for (const d of [-1, 1])
        for (let i = 0; i < r; i++) {
          const v = y - h + j + Math.floor(i * 0.57);
          p.vline(x + d * i, v, v + roll(5), c);
        }
    }
  }
  for (let i = 0; i < 93; i++) {
    const x = roll(480);
    if (x < 277 || x > 419)
      pine(x, 228, roll(49) + 20 + (x > 419 ? x - 419 : Math.floor((277 - x) * 0.38)), x % 2 ? ink : rock);
  }
  // Foreground walk, split slabs catching the red light.
  for (let x = 0; x < 480; x++) {
    const y = Math.floor(209 + Math.max(0, x - 331) * 0.87 + Math.min(0, 445 - x) * 1.6 + noise(x / 9, 3) * 4);
    for (let v = y; v < 270; v++) {
      const n = fbm(noise, (x + v * 0.45) / 19, v / 8);
      const edge = v - y;
      const k = clamp(1 - edge / 40);
      let c = mix(black, slate, k * Math.floor(n * 5) * 0.21);
      if (edge < 2 && roll(5)) c = mix(slate, haze, rand() * 0.8);
      if (edge > 2 && n < 0.38) c = black;
      p.set(x, v, c);
    }
    if (roll(3) === 0 && (x < 278 || x > 322)) p.line(x, y, x + roll(5), y - roll(10), ink);
  }
  for (let i = 0; i < 22; i++) {
    const x = roll(2) ? roll(92) : 448 + roll(32);
    pine(x, 255, 117 + roll(115), black);
  }
  // Backlit traveller, ragged mantle, plated boots and a crested sallet.
  const copperThread = hex('b34938');
  const steel = hex('73657b'),
    silver = hex('b7a1a0');
  for (const d of [-1, 1]) {
    for (let i = 0; i < 23; i++) {
      const x = 301 + d * (3 + Math.floor(i / 5));
      p.hline(x - 3, x + 3, 188 + i, black);
      p.set(x + 3, 188 + i, i % 6 === 0 ? fire : steel);
      if (i % 6 === 0) p.hline(x - 2, x + 2, 188 + i, slate);
    }
    p.rect(298 + d * 7, 208, 11, 4, black);
  }
  p.rect(292, 168, 19, 24, ink);
  for (let j = 0; j < 12; j++) {
    const r = Math.min(6, 2 + j);
    p.hline(301 - r, 301 + r, 155 + j, black);
    p.hline(302 - r, 301 + r, 155 + j, j < 6 ? slate : rock);
    p.hline(301 + r - 2, 301 + r, 155 + j, j < 5 ? silver : steel);
    p.set(301 + r, 155 + j, light);
  }
  p.line(298, 154, 304, 155, silver);
  p.line(303, 155, 305, 166, steel);
  p.hline(301, 308, 161, black);
  p.hline(305, 307, 162, fire);
  p.line(308, 159, 309, 164, fire);
  for (let i = 0; i < 16; i++) {
    const x = 309 + Math.floor(i / 3);
    p.hline(x - 3, x + 3, 171 + i, black);
    p.hline(x, x + 2, 171 + i, i % 4 === 0 ? steel : rock);
    p.set(x + 3, 171 + i, i % 4 === 0 ? light : fire);
  }
  p.line(307, 191, 321, 184, fire);
  p.line(315, 188, 327, 211, silver);
  p.line(314, 189, 327, 211, slate);
  p.line(316, 188, 327, 211, light);
  for (let i = 39; i >= 0; i--) {
    const a = i / 40;
    const end = 204 - Math.floor(a * 6);
    for (let j = 0; j < end - 167; j++) {
      const x = 306 - i - Math.floor(Math.sin(j * 0.15) * 2) - Math.floor(j * 0.29);
      const y = 167 + j + Math.round(Math.sin(i / 6) * 2);
      if (i > 10 + j * 0.86 || j > 31 + noise(i / 3, 8) * 6) continue;
      const u = Math.cos(i * 0.52 + j * 0.04);
      const cloth = u > 0.65 ? red : u > 0.12 ? hex('58132a') : hex('300e24');
      p.rect(x, y, 2, 2, cloth);
      if (i === 3 && j < 30) p.set(x, y, copperThread);
    }
  }
  for (let i = 0; i < 48; i++) {
    const y = 166 - Math.round(Math.sin(i * 0.18) * 3 + i * 0.14);
    p.vline(306 - i, y, y + Math.floor((48 - i) / 9), red);
    p.set(306 - i, y, rose);
  }
  // Darken the menu side and vignette the outer edge.
  for (let x = 0; x < 480; x++)
    for (let y = 0; y < 270; y++) {
      const k = clamp((288 - x) / 105) * 0.84 + clamp((y - 220) / 50) * 0.93 + clamp((30 - y) / 30) * 0.36;
      p.set(x, y, mix(p.get(x, y), black, clamp(k + bayer(x, y) * 0.016)));
    }
  return p;
}
