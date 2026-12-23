/**
 * Hand-placed sprites. Every character is one pixel; '.' is transparent.
 * Frames are composed from parts so walk cycles stay consistent.
 */
import { Pixmap, bayer, rng, valueNoise, fbm, type Color } from '../lib/pixmap.ts';
import { P } from './palette.ts';


// ── Bonfire ───────────────────────────────────────────────────────────────

export const FIRE_W = 32;
export const FIRE_H = 36;

/** Procedural flame frames over a ring of stones and charred logs. */
export function bonfireFrames(count = 8): Pixmap[] {
  const noise = valueNoise(5);
  const frames: Pixmap[] = [];
  for (let f = 0; f < count; f++) {
    const img = new Pixmap(FIRE_W, FIRE_H);
    const t = (f / count) * Math.PI * 2;
    // Flames
    for (let y = 0; y < FIRE_H - 6; y++)
      for (let x = 0; x < FIRE_W; x++) {
        const h = y / (FIRE_H - 7); // 0 at the tip, 1 at the base
        const cx = FIRE_W / 2 + Math.sin(y / 4 + t) * (1 - h) * 2.2;
        const width = 10 * Math.pow(Math.max(0, h), 0.55);
        const dx = Math.abs(x - cx) / Math.max(0.01, width);
        const n = fbm(noise, x / 4 + Math.cos(t) * 1.5, y / 4 + f * 0.9 + Math.sin(t) * 2, 3);
        const v = (1 - dx) * 1.1 + (n - 0.5) * 0.9 - (1 - h) * 0.55;
        if (v <= 0.18) continue;
        const c =
          v > 0.95 ? P.fire6 : v > 0.78 ? P.fire5 : v > 0.6 ? P.fire4 : v > 0.42 ? P.fire3 : v > 0.3 ? P.fire2 : P.fire1;
        img.put(x, y, c);
      }
    // Sparks
    const r = rng(100 + f);
    for (let i = 0; i < 3; i++) {
      const sx = Math.round(8 + r() * 16);
      const sy = Math.round(2 + r() * 14);
      if (!(img.get(sx, sy) & 255)) img.put(sx, sy, r() > 0.5 ? P.fire4 : P.fire3);
    }
    // Logs
    const base = FIRE_H - 7;
    img.line(7, base + 3, 24, base - 1, P.wood1);
    img.line(7, base + 4, 24, base, P.wood2);
    img.line(8, base - 1, 25, base + 3, P.wood1);
    img.line(8, base, 25, base + 4, P.wood3);
    img.rect(12, base + 1, 8, 2, P.fire1);
    img.set(15, base + 1, P.fire3);
    img.set(17, base + 2, P.fire2);
    // Stone ring
    for (const [sx, w] of [[3, 5], [8, 5], [14, 5], [19, 5], [24, 5]] as const) {
      img.rect(sx, base + 4, w, 3, P.st4);
      img.hline(sx, sx + w - 1, base + 4, P.st6);
      img.set(sx + w - 1, base + 6, P.st2);
    }
    frames.push(img);
  }
  return frames;
}

// ── Treasure chest ────────────────────────────────────────────────────────

const CHEST_PAL: Record<string, Color> = {
  o: P.abyss,
  w: P.wood2,
  W: P.wood3,
  H: P.wood4,
  d: P.wood1,
  g: P.gold2,
  G: P.gold3,
  A: P.gold4,
  i: P.st0,
  y: P.fire5,
  e: P.fire3,
};

const CHEST_CLOSED = [
  '................',
  '................',
  '................',
  '..oooooooooooo..',
  '.oWHHHHHHHHHHWo.',
  '.oGWWWWGGWWWWGo.',
  '.oGwwwwGAwwwwGo.',
  '.ooooooGGooooooo',
  '.oGWWWWoGoWWWGo.',
  '.oGwwwwwowwwwGo.',
  '.oGwwwwwwwwwwGo.',
  '.oGddddddddddGo.',
  '.oooooooooooooo.',
];
const CHEST_AJAR = [
  '................',
  '................',
  '..oooooooooooo..',
  '.oWHHHHHHHHHHWo.',
  '.oGwwwwGGwwwwGo.',
  '.ooooooGGoooooo.',
  '.oyyyyeyyeyyyyo.',
  '.ooooooGGooooooo',
  '.oGWWWWoGoWWWGo.',
  '.oGwwwwwowwwwGo.',
  '.oGwwwwwwwwwwGo.',
  '.oGddddddddddGo.',
  '.oooooooooooooo.',
];
const CHEST_OPEN = [
  '..oooooooooooo..',
  '.oWHHHHHHHHHHWo.',
  '.oGwwwwGGwwwwGo.',
  '.ooooooooooooo..',
  '.oyAyyyyyyyAyyo.',
  '.oyyeyAyyeyyyyo.',
  '.oeyyyyyyyyyeyo.',
  '.ooooooGGooooooo',
  '.oGWWWWoGoWWWGo.',
  '.oGwwwwwowwwwGo.',
  '.oGwwwwwwwwwwGo.',
  '.oGddddddddddGo.',
  '.oooooooooooooo.',
];

export function chestFrames(): Pixmap[] {
  return [CHEST_CLOSED, CHEST_AJAR, CHEST_OPEN].map((rows) => {
    const img = new Pixmap(16, 13);
    img.ascii(rows, CHEST_PAL);
    return img;
  });
}

// ── Small props ───────────────────────────────────────────────────────────

export function torchFrames(): Pixmap[] {
  const frames: Pixmap[] = [];
  const noise = valueNoise(17);
  for (let f = 0; f < 4; f++) {
    const img = new Pixmap(10, 20);
    // Iron bracket
    img.rect(4, 11, 2, 9, P.st3);
    img.rect(2, 11, 6, 2, P.st4);
    img.set(5, 19, P.st2);
    img.rect(3, 9, 4, 2, P.wood2);
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < 10; x++) {
        const h = (y + 1) / 10;
        const w = 3.2 * Math.pow(h, 0.6);
        const cx = 4.5 + Math.sin(y * 0.8 + f * 1.7) * (1 - h) * 1.2;
        const n = fbm(noise, x / 2.5, y / 2.5 + f * 1.3, 2);
        const v = 1 - Math.abs(x - cx) / Math.max(0.01, w) + (n - 0.5) * 0.7 - (1 - h) * 0.3;
        if (v < 0.15) continue;
        img.put(x, y, v > 0.8 ? P.fire5 : v > 0.55 ? P.fire4 : v > 0.35 ? P.fire3 : P.fire2);
      }
    frames.push(img);
  }
  return frames;
}

/** Interaction prompts: a little keycap bubble with ▲ and E variants. */
export function promptFrames(): Pixmap[] {
  const pal: Record<string, Color> = { o: P.abyss, b: P.st3, B: P.st5, g: P.gold3, G: P.gold4 };
  const up = [
    '.ooooooo.',
    'oBBBBBBBo',
    'oBBBgBBBo',
    'oBBgGgBBo',
    'oBgGGGgBo',
    'oBBBBBBBo',
    'obbbbbbbo',
    '.ooooooo.',
    '....o....',
  ];
  const e = [
    '.ooooooo.',
    'oBBBBBBBo',
    'oBBGGGBBo',
    'oBBGgBBBo',
    'oBBGGBBBo',
    'oBBGgBBBo',
    'oBBGGGBBo',
    'obbbbbbbo',
    '.ooooooo.',
  ];
  return [up, e].map((rows) => {
    const img = new Pixmap(9, 9);
    img.ascii(rows, pal);
    return img;
  });
}

/**
 * The gamepad's prompt (T-010): a round button with Y, in the keycaps' palette. It is saved as its own
 * image rather than in the atlas, so no atlas frame moves.
 */
export function padPromptFrame(): Pixmap {
  const pal: Record<string, Color> = { o: P.abyss, b: P.st3, B: P.st5, G: P.gold4 };
  const img = new Pixmap(9, 9);
  img.ascii(
    [
      '..ooooo..',
      '.oBBBBBo.',
      'oBBGBGBBo',
      'oBBGBGBBo',
      'oBBBGBBBo',
      'oBBBGBBBo',
      'oBBBGBBBo',
      '.obbbbbo.',
      '..ooooo..',
    ],
    pal,
  );
  return img;
}

/** Dithered soft-light blob used for lantern/torch glows (additive in-game). */
export function glow(radius: number, color: Color): Pixmap {
  const s = radius * 2;
  const img = new Pixmap(s, s);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - radius + 0.5, y - radius + 0.5) / radius;
      if (d >= 1) continue;
      const k = (1 - d) ** 1.6;
      // As much light as before, but in even bands instead of scattered dots (T-170).
      const a = Math.min(1, k * 1.1) * (40 + k * 70);
      const band = Math.floor(a / 5 + bayer(x, y)) * 5;
      if (band > 0) img.put(x, y, (color & 0xffffff00) | band);
    }
  return img;
}

// ── Bats circling the spires (hero) ───────────────────────────────────────

export function batFrames(): Pixmap[] {
  const pal: Record<string, Color> = { o: P.abyss, s: P.st2 };
  const frames = [
    ['o.......o', 'oo.....oo', '.osoooso.', '..ooooo..', '....o....'],
    ['.........', '....o....', '..ooooo..', '.oosoaoo.'.replace('a', 's'), 'o.......o'],
    ['.........', 'o.......o', '.ooosooo.', '..ooooo..', '....o....'],
  ];
  return frames.map((rows) => {
    const img = new Pixmap(9, 5);
    img.ascii(rows, pal);
    return img;
  });
}
