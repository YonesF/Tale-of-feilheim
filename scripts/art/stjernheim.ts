/**
 * Stjernheim's stone and sky: four stones cut to a 16-mask tile set, the fittings, and the parallax layers.
 * Palette: indigo #0b0a24, violet #3b2a6b, cyan #6fe3ff, rose #ff8fc7, brass #e8b45a, ivory #fff4d0.
 */
import { bayer, fbm, hex, mix, Pixmap, rng, valueNoise, withAlpha, type Color } from '../lib/pixmap.ts';

const T = 16;
const INK = hex('0b0a24');
const BRASS = ['3d2435', '74422f', 'b0743a', 'e8b45a', 'ffe9a8'].map((c) => hex(c));
const CYAN = hex('6fe3ff');
const PALE = hex('e6fdff');
const ROSE = hex('ff8fc7');
const IVORY = hex('fff4d0');

/** Each stone: body dark to light, the colour of its lit edge and of what grows on it. */
const STONES = {
  isle: { body: ['15132f', '1f1c42', '2b2757', '3a3470'], edge: '8f86d8', top: 'c9c2ff', trim: 'e8b45a' },
  archive: { body: ['1a1027', '271838', '37224c', '4a2f60'], edge: 'a2753f', top: 'e8b45a', trim: 'ff8fc7' },
  glass: { body: ['081a33', '0e2848', '153a60', '1f5179'], edge: '3fa7d0', top: '9aefff', trim: 'ff8fc7' },
  dome: { body: ['1c1830', '2b2544', '3d355c', '544a78'], edge: 'd6bca0', top: 'fff4d0', trim: 'e8b45a' },
} as const;
export const STYLES = Object.keys(STONES) as Array<keyof typeof STONES>;
export const VARIANTS = 4;

/** One tile. Mask bits say which neighbours are stone: 1 up, 2 right, 4 down, 8 left. */
function stone(style: keyof typeof STONES, mask: number, v: number): Pixmap {
  const s = STONES[style];
  const b = s.body.map((c) => hex(c));
  const p = new Pixmap(T, T);
  const up = mask & 1;
  const right = mask & 2;
  const down = mask & 4;
  const left = mask & 8;
  const rand = rng(mask * 31 + v * 977 + STYLES.indexOf(style) * 7919);
  p.rect(0, 0, T, T, b[1]!);
  if (style === 'archive') {
    // Coursed brick, the odd one gilded.
    for (let y = 0; y < T; y += 8) {
      const off = ((y / 8 + v) % 2) * 8;
      p.hline(0, T - 1, y + 7, b[0]!);
      p.vline((off + 7) % 16, y, y + 7, b[0]!);
      p.hline(0, T - 1, y, b[2]!);
      if (rand() < 0.35) p.rect((off + 10) % 16, y + 2, 4, 1, b[3]!);
    }
    if (v === 3 && mask === 15) {
      p.rect(5, 3, 6, 10, b[0]!);
      p.rect(6, 4, 4, 8, BRASS[1]!);
      p.rect(7, 5, 2, 5, BRASS[3]!);
    }
  } else if (style === 'glass') {
    // Facets meeting at a point.
    const cx = 4 + rand() * 8;
    const cy = 4 + rand() * 8;
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const a = Math.atan2(y - cy, x - cx);
        const k = Math.floor(((a + Math.PI) / (2 * Math.PI)) * 5 + v * 1.3) % 5;
        p.put(x, y, b[[1, 2, 0, 1, 2][k]!]!);
      }
    if (v === 2) p.line(3, 12, 8, 4, withAlpha(CYAN, 90));
    if (v === 3 && mask === 15) {
      p.line(8, 13, 8, 5, hex(s.edge));
      p.line(9, 12, 9, 7, PALE);
      p.line(5, 13, 5, 10, ROSE);
    }
  } else {
    // Big dressed blocks with worn faces.
    const n = valueNoise(style === 'dome' ? 5 : 9);
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const h = fbm(n, (x + v * 19) / 6, (y + mask * 13) / 5, 3);
        p.put(x, y, b[h > 0.62 ? 2 : h < 0.36 ? 0 : 1]!);
      }
    if (v % 2 === 0) {
      p.hline(0, T - 1, 15, b[0]!);
      p.vline(v ? 4 : 11, 0, 15, b[0]!);
      p.hline(1, 9, 0, b[2]!);
    } else {
      p.hline(0, T - 1, 7, b[0]!);
      p.vline(7, 8, 15, b[0]!);
      p.hline(2, 13, 8, b[2]!);
    }
    if (v === 3 && mask === 15) {
      // A constellation cut into the stone, still faintly lit.
      const pts = [[3, 11], [6, 5], [10, 8], [13, 3]] as const;
      pts.slice(1).forEach((q, i) => p.line(pts[i]![0], pts[i]![1], q[0], q[1], b[3]!));
      for (const [x, y] of pts) p.set(x, y, hex(s.edge));
    }
  }
  // Deep stone falls back into the dark, so the ways through stand out.
  if (mask === 15) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) p.put(x, y, mix(p.get(x, y), b[0]!, 0.35));
  const edge = hex(s.edge);
  const top = hex(s.top);
  if (!left) {
    p.vline(0, 0, 15, INK);
    p.vline(1, 0, 15, edge);
    p.vline(2, 2, 15, b[3]!);
  }
  if (!right) {
    p.vline(15, 0, 15, INK);
    p.vline(14, 0, 15, b[0]!);
  }
  if (!down) {
    p.hline(0, 15, 15, INK);
    p.hline(0, 15, 14, b[0]!);
    if (style === 'isle' || style === 'glass') for (let x = 1; x < 15; x += 3) if (rand() < 0.5) p.vline(x, 12, 14, style === 'glass' ? edge : b[2]!);
  }
  if (!up) {
    // The walking edge: one bright line, a band of trim, then shade.
    p.hline(0, 15, 0, top);
    p.hline(0, 15, 1, edge);
    p.hline(0, 15, 2, b[3]!);
    p.hline(0, 15, 3, b[2]!);
    p.hline(0, 15, 4, b[0]!);
    if (style === 'isle') for (let x = 0; x < T; x++) if (rand() < 0.4) p.vline(x, 1, 2 + Math.floor(rand() * 4), rand() < 0.2 ? CYAN : hex('6f66b8'));
    if (style === 'archive' || style === 'dome') for (let x = v; x < T; x += 5) p.rect(x, 2, 2, 1, hex(s.trim));
    if (style === 'glass') for (let x = 1; x < T; x += 4) if (rand() < 0.6) p.vline(x, 1, 3 + Math.floor(rand() * 3), rand() < 0.3 ? ROSE : PALE);
    if (!left) p.set(0, 0, INK);
    if (!right) p.set(15, 0, INK);
  }
  return p;
}

/**
 * Tile sheet. Rows 0–3: the stones, 16 masks across × VARIANTS (64 columns). Row 4, fittings: plank left, middle,
 * right, alone; crumbling slab whole, cracked, broken; thorns; timed thorns sheathed, rising, bared; gate, gate foot.
 */
export const FITTING = { plank: 0, slab: 4, thorn: 7, timed: 8, gate: 11, foot: 12 };
export function paintStarTiles(): Pixmap {
  const p = new Pixmap(T * 16 * VARIANTS, T * 5);
  STYLES.forEach((s, row) => {
    for (let m = 0; m < 16; m++) for (let v = 0; v < VARIANTS; v++) p.blit(stone(s, m, v), (m + v * 16) * T, row * T);
  });
  const y = 4 * T;
  for (let i = 0; i < 4; i++) {
    const x = (FITTING.plank + i) * T;
    p.rect(x, y, T, 5, BRASS[1]!);
    p.hline(x, x + 15, y, BRASS[4]!);
    p.hline(x, x + 15, y + 1, BRASS[3]!);
    p.hline(x, x + 15, y + 4, INK);
    for (let k = 2; k < T; k += 4) p.set(x + k, y + 2, CYAN);
    p.line(x + 4, y + 5, x + 8, y + 8, BRASS[1]!);
    p.line(x + 12, y + 5, x + 8, y + 8, BRASS[1]!);
    if (i === 0 || i === 3) {
      p.vline(x, y, y + 5, INK);
      p.disc(x + 3, y + 3, 2, BRASS[3]!);
    }
    if (i === 2 || i === 3) {
      p.vline(x + 15, y, y + 5, INK);
      p.disc(x + 12, y + 3, 2, BRASS[3]!);
    }
  }
  for (let i = 0; i < 3; i++) {
    const x = (FITTING.slab + i) * T;
    p.rect(x, y, T, 7, hex('3a3470'));
    p.hline(x, x + 15, y, hex('c9c2ff'));
    p.hline(x, x + 15, y + 1, hex('8f86d8'));
    p.hline(x, x + 15, y + 6, INK);
    for (let k = 1; k < 15; k += 3) p.vline(x + k, y + 7, y + 7 + ((k * 7) % 4), hex('2b2757'));
    if (i) {
      p.line(x + 3, y, x + 6, y + 6, INK);
      p.line(x + 11, y, x + 9, y + 6, INK);
      p.line(x + 4, y + 1, x + 7, y + 5, CYAN);
    }
    if (i === 2) {
      p.line(x + 6, y + 3, x + 14, y + 2, INK);
      for (let k = 0; k < 5; k++) p.set(x + 2 + k * 3, y + 8 + (k % 3), CYAN);
    }
  }
  const thorn = (cx: number, h: number, lit: boolean) => {
    for (let j = 0; j < h; j++) {
      const w = Math.round(((h - j) / h) * 2);
      p.hline(cx - w, cx + w, y + 15 - j, lit ? hex('3fa7d0') : hex('1f5179'));
      p.set(cx - w, y + 15 - j, lit ? PALE : hex('3fa7d0'));
    }
    p.set(cx, y + 15 - h, lit ? hex('ffffff') : CYAN);
  };
  for (const [cx, h] of [[2, 8], [6, 12], [10, 9], [13, 12]] as const) thorn(FITTING.thorn * T + cx, h, true);
  for (let i = 0; i < 3; i++) {
    const x = (FITTING.timed + i) * T;
    p.rect(x + 1, y + 14, 14, 2, BRASS[1]!);
    p.hline(x + 1, x + 14, y + 14, BRASS[3]!);
    for (const cx of [4, 8, 12]) thorn(x + cx, [1, 5, 12][i]!, i > 0);
  }
  for (const [i, n] of [[FITTING.gate, T], [FITTING.foot, 12]] as const) {
    const x = i * T;
    for (const c of [3, 8, 13]) {
      p.vline(x + c - 1, y, y + n - 1, BRASS[3]!);
      p.vline(x + c, y, y + n - 1, BRASS[2]!);
      p.vline(x + c + 1, y, y + n - 1, INK);
    }
    p.rect(x, y + 6, T, 3, BRASS[1]!);
    p.hline(x, x + 15, y + 6, BRASS[4]!);
    p.disc(x + 8, y + 7, 3, BRASS[3]!);
    p.disc(x + 8, y + 7, 1, CYAN);
    if (n < T) for (const c of [3, 8, 13]) for (let k = 0; k < 4; k++) p.hline(x + c - 2 + Math.ceil(k / 2), x + c + 1 - Math.floor(k / 2), y + 12 + k, k ? BRASS[2]! : BRASS[4]!);
  }
  return p;
}

function halo(p: Pixmap, x: number, y: number, r: number, c: Color, k: number): void {
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const a = 1 - Math.hypot(i, j) / r;
      if (a <= 0) continue;
      const q = Math.floor(a * a * 7 + bayer(x + i, y + j)) / 7;
      if (q > 0) p.set(x + i, y + j, withAlpha(c, Math.round(q * k)));
    }
}

/** A domed tower with a slit for its telescope. */
function observatory(p: Pixmap, x: number, base: number, w: number, h: number, c: Color, lit: Color, window: Color): void {
  p.rect(x - w, base - h, w * 2, h, c);
  p.rect(x - w - 2, base - h - 2, w * 2 + 4, 3, c);
  for (let j = 0; j <= w; j++) {
    const half = Math.round(Math.sqrt(w * w - j * j));
    p.hline(x - half, x + half - 1, base - h - 2 - j, c);
    p.set(x - half, base - h - 2 - j, lit);
    p.set(x - half + 1, base - h - 2 - j, lit);
  }
  p.vline(x - w, base - h, base, lit);
  p.line(x + 1, base - h - 3, x + Math.round(w * 0.6), base - h - w, window);
  p.line(x + 3, base - h - Math.round(w * 0.5), x + w + 6, base - h - w - 8, lit);
  p.vline(x, base - h - w - 8, base - h - w - 2, c);
  for (let yy = base - h + 5; yy < base - 4; yy += 9) for (let i = -1; i <= 1; i++) if ((yy * 7 + i * 5 + x) % 3) p.rect(x + i * Math.round(w * 0.5), yy, 1, 3, window);
}

export const LAYER = { w: 640, h: 300 };
/**
 * Backdrop sheet, LAYER.h tall bands: 0 the still sky, 1 far observatories, 2 near observatories and arches,
 * 3 sea of cloud, 4 cavern wall, 5 near crystals, 6 archive shelves, 7 dome ribs. Bands 1–7 repeat across LAYER.w.
 */
export function paintStarSky(): Pixmap {
  const { w: W, h: H } = LAYER;
  const p = new Pixmap(W, H * 8);
  const rand = rng(1207);
  const n = valueNoise(77);
  /** Noise that repeats across the band: the column walks a circle through the field. */
  const loop = (x: number, y: number, s: number, seed: number) => {
    const a = (x / W) * Math.PI * 2;
    const r = W / s / 6.28;
    return fbm(n, seed + Math.cos(a) * r + 40, y / (s * 0.5) + Math.sin(a) * r + 40, 4);
  };
  // 0: the sky she stopped, a late gold still caught under the indigo.
  const stops = ['070718', '0d0b2a', '1b1547', '34246b', '5b3a8a', '95538f', 'd9807f', 'ffc48a'].map((c) => hex(c));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const g = Math.pow(y / H, 1.25) * (stops.length - 1.01);
      const i = Math.floor(g);
      let c = mix(stops[i]!, stops[i + 1]!, Math.floor((g - i) * 5 + bayer(x, y)) / 5);
      const neb = fbm(n, x / 110 + y / 160, y / 60, 5);
      if (neb > 0.52 && y < 210) c = mix(c, mix(hex('7a3f9c'), hex('2f7fb0'), fbm(n, x / 150, 9, 2)), Math.min(0.42, Math.floor((neb - 0.5) * 18 + bayer(x, y) * 0.8) / 12));
      p.put(x, y, c);
    }
  for (let i = 0; i < 620; i++) {
    const x = Math.floor(rand() * W);
    const y = Math.floor(rand() ** 1.5 * 230);
    const k = rand();
    p.set(x, y, withAlpha(k > 0.9 ? ROSE : k > 0.75 ? CYAN : IVORY, 70 + Math.floor(rand() * 185)));
    if (k > 0.975) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) p.set(x + dx, y + dy, withAlpha(IVORY, 120));
  }
  // The ringed world, and the moon that cracked when everything stopped.
  const [px, py, pr] = [452, 92, 40];
  halo(p, px, py, 92, hex('b79bff'), 120);
  const rings = (front: boolean) => {
    for (let i = 0; i < 1400; i++) {
      const a = (i / 1400) * Math.PI * 2;
      if (Math.sin(a) > 0 !== front) continue;
      for (const [r, c, al] of [[62, 'ffe9a8', 220], [64, 'e8b45a', 235], [66, 'e8b45a', 170], [70, 'ff8fc7', 150], [72, 'ff8fc7', 200], [75, 'b79bff', 110]] as const) {
        const ex = Math.cos(a) * r;
        const ey = Math.sin(a) * r * 0.2;
        p.set(px + ex * 0.95 - ey * 0.3, py + ey + ex * 0.28, hex(c, al));
      }
    }
  };
  rings(false);
  const world = ['1b1547', '3b2a6b', '7a4a9c', 'c777a8', 'ffc0b0', 'fff4d0'].map((c) => hex(c));
  for (let j = -pr; j <= pr; j++)
    for (let i = -pr; i <= pr; i++) {
      const d = Math.hypot(i, j) / pr;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d * d);
      const l = (-i * 0.55 - j * 0.45) / pr + nz * 0.55;
      const bandy = fbm(n, (i + j * 0.3) / 40 + 9, (j - i * 0.28) / 5 + 20, 3);
      p.set(px + i, py + j, world[Math.max(0, Math.min(5, Math.floor(l * 3.8 + bandy * 2.2 + bayer(i + 64, j + 64) * 0.7)))]!);
    }
  rings(true);
  const [mx, my] = [148, 66];
  halo(p, mx, my, 46, IVORY, 110);
  for (let j = -15; j <= 15; j++)
    for (let i = -15; i <= 15; i++) {
      if (Math.hypot(i, j) > 15) continue;
      if (Math.abs(i - Math.round(Math.sin(j * 0.7) * 2) - Math.round(j * 0.25)) < 1 + (j + 15) / 18) continue;
      const push = i > j * 0.25 ? 3 : 0;
      p.set(mx + i + push, my + j + (push ? 1 : 0), fbm(n, i / 6 + 8, j / 6 + 8, 3) > 0.55 ? hex('d6bca0') : IVORY);
    }
  for (let i = 0; i < 12; i++) p.rect(mx - 4 + Math.floor(rand() * 34), my - 20 + Math.floor(rand() * 44), 1 + Math.floor(rand() * 2), 1 + Math.floor(rand() * 2), withAlpha(IVORY, 200));

  // 1 and 2: observatories on drifting rock.
  const isle = (q: Pixmap, x: number, y: number, w: number, c: Color, lit: Color) => {
    for (let i = -w; i <= w; i++) {
      const d = Math.round((1 - (i / w) ** 2) * w * 0.8 * (0.6 + 0.6 * fbm(n, (x + i) / 7, 3, 3)));
      q.vline(x + i, y, y + d, c);
      q.set(x + i, y, lit);
    }
  };
  const fc = hex('4a3a80');
  const fl = hex('8a6cb8');
  const far = new Pixmap(W, H);
  for (const [x, y, w, h] of [[70, 214, 34, 30], [214, 196, 26, 38], [352, 222, 40, 24], [498, 204, 30, 42], [592, 230, 22, 18]] as const) {
    isle(far, x, y, w, fc, fl);
    observatory(far, x - Math.round(w * 0.2), y, Math.round(w * 0.36), h, fc, fl, hex('ffd27a'));
    observatory(far, x + Math.round(w * 0.55), y, Math.round(w * 0.18), Math.round(h * 0.5), fc, fl, hex('ffd27a'));
  }
  p.blit(far, 0, H);
  const near = new Pixmap(W, H);
  const nc = hex('241c50');
  const nl = hex('54459a');
  for (const [x, y, w, h] of [[130, 238, 62, 70], [420, 246, 74, 56]] as const) {
    isle(near, x, y, w, nc, nl);
    observatory(near, x, y, Math.round(w * 0.34), h, nc, nl, hex('ffb45a'));
    observatory(near, x - Math.round(w * 0.62), y, 9, Math.round(h * 0.46), nc, nl, hex('ffb45a'));
    observatory(near, x + Math.round(w * 0.6), y, 11, Math.round(h * 0.6), nc, nl, hex('ffb45a'));
  }
  // A broken viaduct between them.
  for (let i = 0; i < 7; i++) {
    const x = 196 + i * 22;
    if (i === 3) continue;
    near.rect(x, 206, 22, 5, nc);
    near.hline(x, x + 21, 206, nl);
    near.rect(x, 211, 4, 30 - Math.abs(i - 3) * 3, nc);
    for (let k = 0; k < 7; k++) near.rect(x + 4 + k, 211 + k, 1, 1, nc);
  }
  p.blit(near, 0, H * 2);

  // 3: the sea of cloud.
  for (let layer = 0; layer < 3; layer++) {
    const col = [['6a4596', 'a66aa8'], ['8f5aa0', 'f2a6a6'], ['4a3784', 'c98ab8']][layer]!.map((c) => hex(c));
    for (let x = 0; x < W; x++) {
      const h = loop(x, layer * 90, [70, 46, 34][layer]!, layer * 13);
      const y0 = Math.round(236 + layer * 18 - (h - 0.5) * 62);
      for (let y = y0; y < H; y++) {
        const d = y - y0;
        p.set(x, H * 3 + y, withAlpha(d < 2 ? mix(col[1]!, IVORY, 0.45) : mix(col[1]!, col[0]!, Math.min(1, Math.floor(d / 7 + bayer(x, y)) / 4)), layer === 2 ? 235 : 215));
      }
    }
  }

  // 4: cavern wall; 5: crystals nearer.
  const cw = ['050d1e', '081730', '0c2342', '123353', '1b4a6c'].map((c) => hex(c));
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const h = loop(x, y, 54, 5) * 0.7 + loop(x, y, 18, 31) * 0.3;
      p.put(x, H * 4 + y, cw[Math.max(0, Math.min(4, Math.floor((h - 0.3) * 8 + bayer(x, y) * 0.7)))]!);
    }
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rand() * W);
    const y = Math.floor(rand() * H);
    const c = rand() < 0.25 ? ROSE : CYAN;
    p.set(x, H * 4 + y, withAlpha(c, 190));
    if (rand() < 0.3) halo(p, x, H * 4 + Math.min(H - 12, Math.max(12, y)), 11, c, 70);
  }
  const shard = (x: number, y: number, h: number, lean: number, dir: number, rose: boolean) => {
    const r = (rose ? ['3a1a4a', '7a3470', 'd9629f', 'ffc0e0'] : ['0e2848', '1f5179', '3fa7d0', 'c0f6ff']).map((c) => hex(c, 235));
    for (let j = 0; j < h; j++) {
      const half = Math.max(0.6, h * 0.17 * (j < h * 0.75 ? 1 - (j / h) * 0.25 : ((h - j) / (h * 0.25)) * 0.8));
      const cx = x + (lean * j) / h;
      for (let i = Math.round(cx - half); i <= cx + half; i++) {
        const u = (i - cx) / half;
        p.set(((i % W) + W) % W, H * 5 + y - dir * j, r[u < -0.55 ? 2 : u < -0.1 ? 1 : u < 0.1 ? 2 : 0]!);
      }
      if (j > 3) p.set(((Math.round(cx - half) % W) + W) % W, H * 5 + y - dir * j, r[3]!);
    }
  };
  for (let i = 0; i < 26; i++) {
    const x = Math.floor((i + rand() * 0.7) * (W / 26));
    for (let k = 0; k < 3; k++) shard(x + k * 7 - 7, H - 1, 22 + rand() * 62 * (k === 1 ? 1 : 0.6), (k - 1) * 14 + rand() * 6, 1, rand() < 0.28);
    if (i % 2) for (let k = 0; k < 2; k++) shard(x + k * 8, 0, 16 + rand() * 40, (k - 0.5) * 14, -1, rand() < 0.2);
  }

  // 6: the archive's shelves, floor to floor.
  const spine = ['3d2450', '2a2f5c', '54304a', '5a3a2c', '243a5a', '6b3f5a'].map((c) => hex(c));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.put(x, H * 6 + y, mix(hex('130b1f'), hex('20122f'), bayer(x, y) < 0.5 ? 0.3 : 0.6));
  for (let bay = 0; bay < 8; bay++) {
    const x0 = bay * 80;
    for (let y = 8; y < H - 22; y += 24) {
      for (let x = x0 + 12; x < x0 + 74; ) {
        const w = 2 + Math.floor(rand() * 3);
        const h = 12 + Math.floor(rand() * 7);
        if (rand() < 0.13) {
          x += w + 3;
          continue;
        }
        const c = spine[Math.floor(rand() * 6)]!;
        p.rect(x, H * 6 + y + 20 - h, w, h, c);
        p.vline(x, H * 6 + y + 20 - h, H * 6 + y + 19, mix(c, hex('a07ac0'), 0.35));
        if (rand() < 0.4) p.hline(x, x + w - 1, H * 6 + y + 24 - h, BRASS[2]!);
        x += w + 1;
      }
      p.rect(x0 + 10, H * 6 + y + 20, 66, 3, hex('3a2438'));
      p.hline(x0 + 10, x0 + 75, H * 6 + y + 20, hex('6b4436'));
    }
    p.rect(x0, H * 6, 10, H, hex('2a1a34'));
    p.vline(x0 + 1, H * 6, H * 7 - 1, hex('5a3c50'));
    p.vline(x0 + 8, H * 6, H * 7 - 1, INK);
    for (let y = 30; y < H; y += 96) {
      halo(p, x0 + 5, H * 6 + y, 26, hex('ffb45a'), 120);
      p.rect(x0 + 3, H * 6 + y - 3, 4, 6, BRASS[4]!);
    }
  }

  // 7: the dome's ribs and its great stopped dial. Open between the ribs, so the sky shows.
  const dome = new Pixmap(W, H);
  const [cx, cy] = [W / 2, 150];
  for (const [r, c, w] of [[128, 1, 3], [124, 3, 1], [104, 1, 1], [78, 2, 2]] as const)
    for (let i = 0; i < 2600; i++) {
      const a = (i / 2600) * Math.PI * 2;
      for (let k = 0; k < w; k++) dome.set(cx + Math.cos(a) * (r + k), cy + Math.sin(a) * (r + k), BRASS[c]!);
    }
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r0 = i % 5 ? 119 : 109;
    dome.line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * 124, cy + Math.sin(a) * 124, BRASS[i % 5 ? 2 : 4]!);
  }
  for (const a of [0.5, 2.1, 3.9, 5.2]) {
    dome.disc(cx + Math.cos(a) * 104, cy + Math.sin(a) * 104, 6, hex('3b2a6b'));
    dome.disc(cx + Math.cos(a) * 104 - 1, cy + Math.sin(a) * 104 - 1, 4, hex('9a68cf'));
  }
  for (let x = 0; x < W; x += 160)
    for (let y = 0; y < H; y++) {
      const bend = Math.round(Math.sin((y / H) * Math.PI * 0.5) * -18);
      dome.rect(x + 22 + bend, y, 7, 1, hex('2b2544'));
      dome.set(x + 22 + bend, y, hex('d6bca0'));
      dome.set(x + 28 + bend, y, INK);
      if (y % 24 < 3) dome.rect(x + 20 + bend, y, 11, 1, BRASS[2]!);
    }
  p.blit(dome, 0, H * 7);
  return p;
}

/**
 * Props, on a 64 × 80 grid with the feet at (32, 78): 0 chart, 1 zenith door shut, 2 door open, 3 lens dark,
 * 4 lens lit, 5 gate asleep, 6 gate awake, 7 trial altar, 8 altar spent, 9 pillar, 10 hanging lamp, 11 telescope.
 * Below them the shard, six frames of 16 × 16.
 */
export const PROP = { w: 64, h: 80, feet: 78 };
export function paintStarProps(): Pixmap {
  const p = new Pixmap(PROP.w * 12, PROP.h + T);
  const F = PROP.feet;
  const at = (i: number, paint: (q: Pixmap) => void) => {
    const q = new Pixmap(PROP.w, PROP.h);
    paint(q);
    p.blit(q, i * PROP.w, 0);
  };
  const D = ['1c1830', '2b2544', '3d355c', '544a78', 'd6bca0'].map((c) => hex(c));
  const block = (q: Pixmap, x: number, y: number, w: number, h: number) => {
    q.rect(x, y, w, h, D[1]!);
    q.hline(x, x + w - 1, y, D[4]!);
    q.hline(x, x + w - 1, y + 1, D[3]!);
    q.vline(x, y, y + h - 1, D[3]!);
    q.vline(x + w - 1, y, y + h - 1, D[0]!);
    q.hline(x, x + w - 1, y + h - 1, INK);
  };
  const ring = (q: Pixmap, x: number, y: number, r: number, c: Color, sy = 1) => {
    for (let i = 0; i < r * 14; i++) {
      const a = (i / (r * 14)) * Math.PI * 2;
      q.set(Math.floor(x + Math.cos(a) * r), Math.floor(y + Math.sin(a) * r * sy), c);
    }
  };
  const ray = (q: Pixmap, x: number, y: number, a: number, r0: number, r1: number, c: Color) =>
    q.line(x + Math.cos(a) * r0, y + Math.sin(a) * r0, x + Math.cos(a) * r1, y + Math.sin(a) * r1, c);
  at(0, (q) => {
    block(q, 22, F - 12, 20, 12);
    block(q, 26, F - 22, 12, 10);
    q.disc(32, F - 44, 22, INK);
    q.disc(32, F - 44, 21, BRASS[2]!);
    q.disc(32, F - 44, 19, hex('120f34'));
    ring(q, 32, F - 44, 20, BRASS[4]!);
    for (const r of [7, 13]) ring(q, 32, F - 44, r, hex('3b2a6b'));
    for (let i = 0; i < 12; i++) ray(q, 32, F - 44, i * 0.5236, 17, 19, BRASS[3]!);
  });
  for (const open of [false, true])
    at(open ? 2 : 1, (q) => {
      q.disc(32, F - 40, 30, INK);
      q.rect(2, F - 40, 60, 40, INK);
      q.disc(32, F - 40, 29, D[1]!);
      q.rect(3, F - 40, 58, 40, D[1]!);
      q.vline(3, F - 40, F - 1, D[4]!);
      ring(q, 32, F - 40, 28.5, D[3]!);
      q.disc(32, F - 38, 22, INK);
      q.rect(10, F - 38, 44, 38, INK);
      for (let y = F - 59; y < F; y++)
        for (let x = 11; x < 53; x++) {
          if (y < F - 38 && Math.hypot(x - 32, y - F + 38) >= 21) continue;
          if (open) q.put(x, y, mix(IVORY, hex('6a4ad0'), Math.min(1, Math.hypot((x - 32) / 21, (y - F + 26) / 34) + bayer(x, y) * 0.2)));
          else q.put(x, y, x === 31 || x === 32 ? INK : (x + y) % 11 === 0 ? BRASS[1]! : mix(BRASS[1]!, hex('2b2544'), 0.45));
        }
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.72;
        const x = Math.round(32 + Math.cos(a) * 25);
        const y = Math.round(F - 40 + Math.sin(a) * 25);
        q.disc(x, y, 4, INK);
        q.disc(x, y, 3, BRASS[2]!);
        q.disc(x, y, 2, open ? PALE : hex('120f34'));
      }
      if (!open) ring(q, 32, F - 28, 9, BRASS[3]!);
      for (const x of [3, 54]) block(q, x, F - 8, 8, 8);
    });
  for (const lit of [false, true])
    at(lit ? 4 : 3, (q) => {
      block(q, 18, F - 8, 28, 8);
      block(q, 24, F - 16, 16, 8);
      q.rect(30, F - 26, 4, 10, BRASS[2]!);
      q.vline(30, F - 26, F - 17, BRASS[4]!);
      q.disc(32, F - 44, 20, INK);
      q.disc(32, F - 44, 19, BRASS[2]!);
      ring(q, 32, F - 44, 18.4, BRASS[4]!);
      const r = (lit ? ['3fa7d0', '6fe3ff', 'b8f4ff', 'ffffff', 'ffffff'] : ['0b0a24', '17143a', '231f4c', '3b3a78', '6a68b0']).map((c) => hex(c));
      for (let j = -16; j <= 16; j++)
        for (let i = -16; i <= 16; i++) {
          const d = Math.hypot(i, j) / 16;
          if (d > 1) continue;
          const l = (-i - j) / 32 + (1 - d) * 0.6 + bayer(i + 32, j + 32) * 0.2;
          q.set(32 + i, F - 44 + j, r[Math.max(0, Math.min(4, Math.floor(l * 5)))]!);
        }
      if (!lit) for (let i = 0; i < 6; i++) ray(q, 32, F - 44, i * 1.047 + 0.3, 0, 16, BRASS[1]!);
      for (const s of [-1, 1]) q.line(32 + s * 19, F - 44, 32 + s * 12, F - 17, BRASS[2]!);
    });
  for (const on of [false, true])
    at(on ? 6 : 5, (q) => {
      for (const s of [-1, 1]) {
        block(q, 32 + s * 15 - 4, F - 8, 8, 8);
        for (let i = 0; i <= 34; i++) {
          const a = (i / 34) * Math.PI * 0.5;
          q.rect(Math.round(32 + s * 15 * Math.cos(a)) - 2, Math.round(F - 8 - 34 * Math.sin(a)) - 2, 5, 4, D[i % 9 === 0 ? 4 : 2]!);
        }
      }
      q.outline(INK);
      q.disc(32, F - 43, 4, BRASS[3]!);
      q.disc(32, F - 43, 2, on ? PALE : hex('231f4c'));
      for (let y = F - 37; y < F - 1; y++)
        for (let x = 20; x < 45; x++) {
          const d = Math.hypot((x - 32) / 11, (y - F + 18) / 18);
          if (d > 1) continue;
          if (on) q.set(x, y, withAlpha(mix(PALE, hex('7a4fd0'), Math.min(1, d + bayer(x, y) * 0.25)), 225));
          else if (bayer(x, y) < 0.2) q.set(x, y, hex('3b2a6b', 110));
        }
    });
  for (const spent of [false, true])
    at(spent ? 8 : 7, (q) => {
      block(q, 16, F - 6, 32, 6);
      block(q, 21, F - 18, 22, 12);
      block(q, 18, F - 22, 28, 4);
      for (let j = -10; j <= 10; j++)
        for (let i = -10; i <= 10; i++)
          // A four-pointed star: the same sign the wardens wear.
          if (Math.sqrt(Math.abs(i)) + Math.sqrt(Math.abs(j)) < 3.2) q.set(32 + i, F - 37 + j, spent ? D[2]! : Math.abs(i * j) < 2 ? IVORY : hex('ffd27a'));
      ring(q, 32, F - 37, 12, spent ? D[2]! : ROSE);
      q.disc(32, F - 37, 2, spent ? D[3]! : hex('ffffff'));
      for (const x of [20, 43]) q.vline(x, F - 28, F - 23, spent ? D[2]! : ROSE);
    });
  at(9, (q) => {
    q.rect(25, 0, 14, F, D[1]!);
    for (const [x, c] of [[25, 4], [26, 3], [30, 0], [34, 2], [38, 0]] as const) q.vline(x, 0, F - 1, D[c]!);
    block(q, 21, F - 7, 22, 7);
    block(q, 22, 0, 20, 5);
    q.rect(24, 30, 16, 3, BRASS[2]!);
  });
  at(10, (q) => {
    for (let y = 0; y < 34; y += 4) q.rect(31, y, 2, 3, BRASS[1]!);
    ring(q, 32, 46, 11, BRASS[3]!);
    ring(q, 32, 46, 11, BRASS[2]!, 0.35);
    q.disc(32, 46, 6, hex('ffb45a'));
    q.disc(32, 46, 4, BRASS[4]!);
    q.disc(31, 45, 2, hex('ffffff'));
  });
  at(11, (q) => {
    q.line(32, F - 22, 20, F - 1, BRASS[1]!);
    q.line(32, F - 22, 44, F - 1, BRASS[1]!);
    q.line(33, F - 22, 33, F - 1, BRASS[2]!);
    for (let i = 0; i < 40; i++) {
      const w = i < 8 ? 3 : i < 26 ? 4 : 6;
      const x = 16 + i * 0.85;
      const y = F - 14 - i * 0.78;
      q.line(x - w * 0.5, y - w * 0.5, x + w * 0.5, y + w * 0.5, BRASS[i % 13 === 0 ? 4 : 2]!);
      q.set(x - w * 0.5, y - w * 0.5, BRASS[4]!);
    }
    q.outline(INK);
    q.disc(51, F - 46, 2, CYAN);
  });
  for (let f = 0; f < 6; f++) {
    const x = f * T + 8;
    const y = PROP.h + 8;
    const w = Math.abs(Math.cos((f / 6) * Math.PI)) * 4 + 0.8;
    for (let j = -6; j <= 6; j++) {
      const half = Math.round(w * (1 - Math.abs(j) / 7));
      for (let i = -half; i <= half; i++) p.set(x + i, y + j, i < 0 ? (j < 0 ? PALE : CYAN) : j < 0 ? CYAN : hex('3fa7d0'));
    }
    p.set(x, y - 2, hex('ffffff'));
  }
  return p;
}
