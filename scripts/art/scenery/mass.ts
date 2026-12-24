/**
 * What the realms stand on (T-170). One block of ground or masonry for every place in the game, painted 8 × 8 tiles at
 * a time so no pattern comes back within a screen's third, with what grows or lies on its top, its broken underside,
 * its worn edges, the shelves of its one-way ledges, and a few things set into it that turn up seldom.
 *
 * A block's cell is 176 × 196 px, and the game cuts it by tile (src/game/world/scenery.ts):
 *   body 128 × 128 at (0, 0) · top 128 × 28 at (0, 128), its first 12 rows over the tile · left and right ends of the
 *   top at (0, 156), (16, 156) · ledge: left, four middles, right, single from (32, 156) · underside 128 × 12 at
 *   (0, 184) · edges at (128, 0) left, (136, 0) right, 8 × 128 · what the edges lose at (144, 0), (152, 0) · insets
 *   16 × 16 down (160, 0).
 */
import { hex, Pixmap, rng, withAlpha, type Color } from '../../lib/pixmap.ts';
import { ashlar, Carving, egg, lancet, limb, type LitOptions, type Ramp, ramp } from './carve.ts';
import { knuckle, longBone, skull } from './ornament.ts';
import { veinCell } from './veins.ts';
import { BONE, EMBERGLASS, GOLD, IRON, MARBLE, MOSS, STONE, WOOD } from './ramps.ts';

export const CELL = { w: 176, h: 196, body: 128, over: 12, cap: 28 } as const;
const B = CELL.body;
const OVER = CELL.over;

export type Top = (c: Carving, x0: number, x1: number, y: number, rand: () => number, open: { l: boolean; r: boolean }) => void;
/** `other`: the second painting, which keeps all that touches its rim and strews the rest anew. */
export type Body = ((c: Carving, rand: () => number, other?: () => number) => void) & { wild?: boolean };
export interface Mass {
  id: string;
  body: Body;
  top: Top;
  ramp: Ramp;
  lit?: LitOptions;
  /** How ragged its edges are: 0 for dressed stone. */
  rag?: number;
  under?: 'corbel' | 'drip' | 'roots' | 'fang';
  ledge?: 'stone' | 'plank' | 'bough' | 'glass';
  insets?: 'grave' | 'earth' | 'star' | 'none';
  /** The ramp of its ledges and undersides, where not its own. */
  trim?: Ramp;
}

// ── Soils ─────────────────────────────────────────────────────────────────────────────────────────────────────────

export const SOIL = {
  kingdom: ramp('0b090d 141016 201920 2e2429 40312f 55403a 6e5548 8a6c58'),
  reach: ramp('0c090e 160f17 231822 34232b 4a3034 624039 7d5546 9b6f58'),
  ash: ramp('0a0a0c 131316 1d1d21 29292e 393a40 4d4e55 66676e 86878d'),
  frost: ramp('090c14 101724 1a2435 273449 384860 4e627c 6d849d 97acc0'),
  moor: ramp('080b0b 0f1514 182120 23302d 32423c 465a4d 5f7463 7f927e'),
  bonefield: ramp('0d0b0a 191512 29221d 3b3229 524739 6b5e4b 887a62 a99a7e'),
  cinder: ramp('09070a 130d10 1f1417 2d1c1e 3e2828 543836 6c4c48 8a6660'),
  thorn: ramp('0a0710 140e1e 20172e 2e2241 403157 554470 6f5d8a 9080a8'),
  crown: ramp('0b0b11 14141d 1f1f2b 2d2d3c 3e3e50 535366 6d6d81 8d8d9f'),
  shore: ramp('060c10 0c181e 142730 1d3a43 2a5058 3d6a6f 57888a 7daaa8'),
  gallow: ramp('0e0609 1b0c10 2b1418 401d20 592b29 743d36 915546 b0755e'),
  glass: ramp('0b0815 161026 231a3b 332753 47396c 5f5088 7c6da5 a394c4'),
  orchard: ramp('0e0710 1c0e1c 2e172b 44233d 5e3450 7a4a64 98677b b98d98'),
  dug: ramp('100a08 20140e 342116 4c3120 68452c 875f3d a97d53 cba274'),
  slate: ramp('0a0b10 15171f 232631 343947 484f5f 616a7b 808a99 a5aebb'),
  dark: ramp('050305 0b070a 130c10 1d1217 291a1f 382529 4a3436 634a48'),
} as const;

const wild = (f: Body): Body => Object.assign(f, { wild: true });

/** Packed earth: beds of it, stones and old roots lying in them. */
export function earth(r: Ramp, o: { stones?: number; stone?: Ramp; roots?: number; beds?: number; bones?: number; lumps?: number } = {}) {
  const { stones = 20, stone = r, roots = 3, beds = 4, bones = 0, lumps = 1 } = o;
  return wild((c, rand, other) => {
    const lift = Array.from({ length: beds }, () => (rand() - 0.5) * 0.09);
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const wave = y + c.rough(x, 7, 40, 2) * 22 + c.rough(x, 60, 9, 2) * 3;
        const b = (((wave / B) * beds) % beds + beds) % beds;
        const k = Math.floor(b);
        const f = b - k;
        const step = f < 0.09 ? 1.4 : 0;
        c.put(x, y, r, c.rough(x, y, 14, 3) * 5 * lumps + step + (1 - f) * 0.9, -0.06 + lift[k] + c.rough(x + 40, y, 34, 2) * 0.16 - (f > 0.94 ? 0.08 : 0));
      }
    const inner = (x: number, y: number, m: number) => x > m && y > m && x < B - m && y < B - m;
    for (let k = 0; k < stones; k++) {
      let x = rand() * B;
      let y = rand() * B;
      let R = 1.4 + rand() ** 2.2 * 6;
      if (other && inner(x, y, 18)) { x = 18 + other() * (B - 36); y = 18 + other() * (B - 36); R = 1.4 + other() ** 2.2 * 6; }
      const flat = 0.6 + rand() * 0.25;
      const t = (rand() - 0.5) * 0.12 + 0.02;
      const turn = (rand() - 0.5) * 0.5;
      for (let j = -Math.ceil(R); j <= R; j++) for (let i = -Math.ceil(R * 1.4); i <= R * 1.4; i++) {
        const q = Math.hypot((i + j * turn) / 1.3, j / flat) / R + c.rough(x + i, y + j, 4) * 0.35;
        if (q < 1) c.put(x + i, y + j, stone, 1.2 + (1 - q * q) * Math.min(3.4, R * 0.8), t);
        else if (q < 1.25) c.nudge(x + i, y + j, -0.8, -0.05);
      }
    }
    const creep = (rnd: () => number, x: number, y: number): Array<[number, number]> => {
      const way: Array<[number, number]> = [[x, y]];
      let a = Math.PI / 2 + (rnd() - 0.5) * 1.6;
      const n = 12 + rnd() * 16;
      for (let i = 0; i < n; i++) { a += (rnd() - 0.5) * 0.8; x += Math.cos(a) * 2; y += Math.sin(a) * 2; way.push([x, y]); }
      return way;
    };
    for (let k = 0; k < roots; k++) {
      let way = creep(rand, rand() * B, rand() * B);
      if (other && way.every(([x, y]) => inner(x, y, 8))) for (let q = 0; q < 9; q++) { way = creep(other, 12 + other() * (B - 24), 12 + other() * (B - 60)); if (way.every(([x, y]) => inner(x, y, 8))) break; way = []; }
      const n = way.length - 1;
      for (let i = 0; i < n; i++) {
        const w = 1.3 * (1 - i / n) + 0.35;
        const [x, y] = way[i];
        const [nx, ny] = way[i + 1];
        for (let q = 0; q < 1; q += 0.34) for (let u = -w; u <= w; u += 0.7) c.put(x + (nx - x) * q + u, y + (ny - y) * q, WOOD, 3 - Math.abs(u), -0.03);
      }
    }
    for (let k = 0; k < bones; k++) {
      let x = rand() * B;
      let y = rand() * B;
      if (other && inner(x, y, 18)) { x = 18 + other() * (B - 36); y = 18 + other() * (B - 36); }
      if (k % 3 === 0) skull(c, x, y, 2, rand, 0.14);
      else if (k % 3 === 1) longBone(c, Math.floor(x), Math.floor(y), 8 + Math.floor(rand() * 7), 2, 0.2);
      else knuckle(c, x, y, 2, rand, 0.2);
    }
  });
}

/** Living rock: planes meeting at hard edges, cracked where they part. */
export function crag(r: Ramp, o: { size?: number; glow?: Ramp; heat?: number; tilt?: number } = {}) {
  const { size = 24, glow, heat = 0, tilt = 1 } = o;
  return wild((c, rand, other) => {
    const n = Math.round((B * B) / (size * size));
    const pts = Array.from({ length: n }, () => ({ x: rand() * B, y: rand() * B, a: (rand() - 0.5) * 0.34 * tilt, b: (rand() - 0.65) * 0.34 * tilt, z: rand() * 2.4, t: (rand() - 0.5) * 0.16 }));
    if (other) for (const p of pts) { const m = size * 1.7; if (p.x > m && p.y > m && p.x < B - m && p.y < B - m) { p.x = m + other() * (B - m * 2); p.y = m + other() * (B - m * 2); p.a = (other() - 0.5) * 0.34 * tilt; p.b = (other() - 0.65) * 0.34 * tilt; p.t = (other() - 0.5) * 0.16; } }
    const wrap = (d: number) => d - Math.round(d / B) * B;
    for (let y = 0; y < B; y++)
      for (let x = 0; x < B; x++) {
        const X = x + c.rough(x, y, 12, 2) * 9;
        const Y = y + c.rough(x + 50, y, 12, 2) * 9;
        let d1 = 1e9;
        let d2 = 1e9;
        let best = pts[0];
        for (const p of pts) { const d = Math.hypot(wrap(X - p.x), wrap(Y - p.y) * 1.25); if (d < d1) { d2 = d1; d1 = d; best = p; } else if (d < d2) d2 = d; }
        const edge = d2 - d1;
        const hot = glow && edge < 1.7 && c.rough(x + 20, y + 90, 26, 2) > 0.16 - heat;
        c.put(x, y, hot ? glow : r, hot ? -1.5 : best.z + wrap(X - best.x) * best.a + wrap(Y - best.y) * best.b + c.rough(x, y, 5) * 1.1 - (edge < 1.3 ? 1.5 : 0), hot ? 0.02 + (1.7 - edge) * 0.12 : best.t - (edge < 1.3 ? 0.1 : 0));
      }
  });
}

export const masonry = (r: Ramp, seed: number, o: { high?: readonly [number, number]; long?: readonly [number, number]; worn?: number; uneven?: number; moss?: number } = {}) => (c: Carving): void => {
  ashlar(c, r, 0, 0, B, B, { wrap: true, seed, high: o.high ?? [12, 17], long: o.long ?? [18, 34], worn: o.worn ?? 0.4, uneven: o.uneven ?? 1, joint: 1.7 });
  if (o.moss) for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const k = c.rough(x + 500, y, 15, 3) + c.rough(x, y + 300, 4, 1) * 0.3; if (k > 0.5 - o.moss) c.put(x, y, MOSS, c.at(x, y) + 0.6, -0.12 + (k - 0.5 + o.moss) * 0.6); }
};

// ── What lies on top ──────────────────────────────────────────────────────────────────────────────────────────────

/** Grass that hangs over the lip in a fringe, and stands up from it in tufts. */
export const grass = (r: Ramp, o: { tall?: number; thick?: number; bloom?: Ramp; blooms?: number; fringe?: number; lean?: number } = {}): Top => (c, x0, x1, y, rand, open) => {
  const { tall = 7, thick = 1.1, bloom, blooms = 0, fringe = 5, lean = 0.4 } = o;
  for (let x = x0; x < x1; x++) {
    const edge = Math.min(open.l ? x - x0 : 9, open.r ? x1 - 1 - x : 9);
    const d = 2 + (c.rough(x, 3, 7, 2) + 0.5) * fringe + (rand() < 0.22 ? 2 : 0) + (edge < 2 ? 2 : 0);
    const lip = c.rough(x, 40, 11, 2) > 0.02 ? 1 : 0;
    for (let j = -lip; j < d; j++) c.put(x, y + j, r, 3.4 - j * 0.12 + (rand() - 0.5) * 0.7, 0.14 - (j / d) * 0.36 + (rand() - 0.5) * 0.1);
  }
  const n = Math.round((x1 - x0) * thick);
  for (let k = 0; k < n; k++) {
    const x = x0 + rand() * (x1 - x0);
    const patch = c.rough(x, 80, 17, 2) + 0.5;
    const h = 1.5 + patch * patch * tall * (0.6 + rand() * 0.8);
    if (rand() > 0.35 + patch) continue;
    const a = (rand() - 0.5 + 0.15) * lean;
    const t = (rand() - 0.5) * 0.3 + 0.08;
    for (let j = 0; j < h; j += 0.7) c.put(x + a * j + (a * j * j) / 14, y - j, r, 4 + rand(), t + (j / h) * 0.2 - 0.06);
    if (bloom && rand() < blooms && h > 3) { const X = x + a * h + (a * h * h) / 14; c.put(X, y - h, bloom, 6, 0.3); c.put(X + 1, y - h, bloom, 6, 0.12); c.put(X, y - h - 1, bloom, 6, 0.4); }
  }
};

/** Snow in a smooth drift with a blue belly, ice at the lip. */
export const snow = (r: Ramp): Top => (c, x0, x1, y, rand, open) => {
  for (let x = x0; x < x1; x++) {
    const edge = Math.min(open.l ? x - x0 : 99, open.r ? x1 - 1 - x : 99);
    const up = 3 + c.rough(x, 5, 30, 2) * 5 - Math.max(0, 4 - edge) * 0.9;
    const d = 4.5 + c.rough(x, 50, 12, 2) * 5;
    for (let j = -Math.round(up); j < d; j++) { const v = (j + up) / (up + d); c.put(x, y + j, r, 4.4 - v * v * 3, 0.34 - v * 0.42); }
    if (rand() < 0.1) { const L = 2 + rand() * 5; for (let j = 0; j < L; j++) c.put(x, y + d + j, r, 3, 0.2 - (j / L) * 0.3); }
  }
};

/** Rime: a skin of frost over what lies there, and icicles from it. */
export const rime = (r: Ramp, much = 1): Top => (c, x0, x1, y, rand) => {
  for (let x = x0; x < x1; x++) {
    const d = 1 + Math.max(0, c.rough(x, 40, 10, 2) + 0.24) * 3.4 * much;
    for (let j = -1; j < d; j++) c.put(x, y + j, r, 5 - j * 0.4, 0.32 - j * 0.1);
    if (rand() < 0.16 * much) { const L = 3 + rand() * 7; for (let j = 0; j < L; j++) { c.put(x, y + d + j, r, 4.4, 0.24 - (j / L) * 0.4); if (j < L * 0.4) c.put(x + 1, y + d + j, r, 4, -0.06); } }
  }
};

/** Flagstones laid along the top, worn by feet, under a carved course. */
export const flags = (r: Ramp, o: { inlay?: Ramp; pattern?: 'diamond' | 'line' | 'key' | 'none'; worn?: number; dust?: Ramp; ember?: boolean; moss?: number; t?: number } = {}): Top => (c, x0, x1, y, rand, open) => {
  const { inlay, pattern = 'none', worn = 0.4, dust, ember = false, moss = 0, t = 0.1 } = o;
  for (let x = x0; x < x1; ) {
    const w = Math.min(x1 - x, 11 + Math.floor(rand() * 13));
    const len = x1 - x - w < 7 ? x1 - x : w;
    const sag = rand() < worn ? 1 : 0;
    const tone = (rand() - 0.5) * 0.08;
    const bite = rand() < worn ? 1 + Math.floor(rand() * 3) : 0;
    for (let i = 0; i < len; i++) {
      const joint = i === len - 1 && x + len < x1;
      const e = Math.min(i, len - 1 - i);
      const lost = (open.l && x === x0 && i < 1) || (open.r && x + len >= x1 && i > len - 2);
      for (let j = 0; j < 6; j++) {
        if (j < sag) continue;
        if (j === 0 && (e < bite || lost)) continue;
        const hot = ember && joint;
        c.put(x + i, y + j, hot ? EMBERGLASS : r, joint ? 1 : 4 - (j > 3 ? (j - 3) * 0.9 : 0), hot ? 0.16 - j * 0.09 : t + tone + (j - sag === 0 ? 0.22 : j - sag === 1 ? 0.06 : -0.02) - (joint ? 0.3 : 0));
      }
    }
    x += len;
  }
  // The course under the lip.
  for (let x = x0; x < x1; x++) for (let j = 6; j < 15; j++) {
    const u = x - x0;
    let z = j === 6 ? -0.8 : j === 14 ? -0.6 : 1.4 + c.rough(x, y + j, 5) * 0.5;
    let tt = j === 6 ? -0.24 : j === 14 ? -0.16 : -0.02;
    let m = r;
    const q = (((u + 4) % 16) + 16) % 16;
    if (pattern === 'diamond' && j > 6 && j < 14) { const d = Math.abs(q - 8) + Math.abs(j - 10) * 1.3; if (d < 3.6) { z = 2.4 - d * 0.3; if (inlay) { m = inlay; tt = 0; } } else if (d < 5) { z = 0.2; tt = -0.14; } }
    else if (pattern === 'line' && (j === 9 || j === 10)) { m = inlay ?? r; z = 0.8; tt = j === 9 ? 0.02 : -0.2; }
    else if (pattern === 'key' && j > 7 && j < 13) { const k = q % 8; const on = j === 8 || (k === 0 && j < 13) || (j === 12 && k < 5) || (k === 4 && j > 9); if (on) { z = 0.3; tt = -0.15; } }
    c.put(x, y + j, m, z, tt);
  }
  if (dust) for (let x = x0; x < x1; x++) { const k = c.rough(x, 20, 13, 2); if (k > 0.04) for (let j = -1; j < 1 + k * 7; j++) c.put(x, y + j, dust, 4.6, 0.1 - j * 0.05); }
  if (moss) for (let x = x0; x < x1; x++) { const k = c.rough(x, 60, 12, 3) + moss - 0.12; if (k > 0) for (let j = -Math.round(k * 5); j < 2 + k * 18 + rand() * 2; j++) c.put(x, y + j, MOSS, 5 - j * 0.1, 0.16 - j * 0.03 + (rand() - 0.5) * 0.14); }
};

/** Rock broken off short, its dust in the hollows. */
export const broken = (r: Ramp, o: { bones?: number; glow?: Ramp; spikes?: number; dust?: Ramp } = {}): Top => (c, x0, x1, y, rand, open) => {
  const { bones = 0, glow, spikes = 0, dust } = o;
  for (let x = x0; x < x1; ) {
    const w = 5 + Math.floor(rand() * 12);
    const lift = rand() < 0.5 ? 1 : 0;
    const slope = (rand() - 0.5) * 0.12;
    for (let i = 0; i < w && x + i < x1; i++) {
      const edge = (open.l && x + i - x0 < 2) || (open.r && x1 - 1 - x - i < 2);
      const d = 6 + c.rough(x + i, 20, 6, 2) * 7;
      for (let j = edge ? 1 : -lift; j < d; j++) c.put(x + i, y + j, r, 3.6 - j * 0.26 + i * slope + c.rough(x + i, y + j, 4) * 1.4, 0.17 - j * 0.035);
      if (i === w - 1) for (let j = -1; j < 8; j++) { if (glow && rand() < 0.75) c.put(x + i, y + j, glow, 0, 0.24 - j * 0.07); else c.nudge(x + i, y + j, -1.5, -0.14); }
    }
    x += w;
  }
  for (let k = 0; k < ((x1 - x0) / 32) * bones; k++) { const x = x0 + 3 + rand() * (x1 - x0 - 14); if (rand() < 0.4) skull(c, x, y - 5, 4, rand, 0.02); else longBone(c, Math.round(x), y - 2, 7 + Math.floor(rand() * 6), 5, 0.06); }
  for (let k = 0; k < ((x1 - x0) / 32) * spikes; k++) { const x = x0 + 4 + rand() * (x1 - x0 - 8); const h = 3 + rand() * 7; limb(c, r, x, y + 1, 2 + h * 0.12, x + (rand() - 0.5) * 3, y - h, 0.4, 4, { t: 0.1 }); }
  if (dust) for (let x = x0; x < x1; x++) { const k = c.rough(x, 90, 15, 2); if (k > 0) for (let j = -Math.round(k * 7); j < 2; j++) c.put(x, y + j, dust, 5, 0.12 - (j + k * 7) * 0.03); }
};

/** Briars arching out of the ground and back into it. */
export const briar = (r: Ramp, ground: Top, much = 1): Top => (c, x0, x1, y, rand, open) => {
  ground(c, x0, x1, y, rand, open);
  for (let k = 0; k < ((x1 - x0) / 20) * much; k++) {
    const a = x0 + rand() * (x1 - x0);
    const w = 9 + rand() * 16;
    const h = 4 + rand() * 7;
    for (let i = 0; i <= w; i += 0.5) {
      const v = i / w;
      const X = a + i;
      const Y = y + 1 - Math.sin(Math.PI * v) * h;
      if (X < x0 || X >= x1) continue;
      c.put(X, Y, r, 6, 0.16);
      c.put(X, Y + 1, r, 5, -0.14);
      if (Math.round(i * 2) % 9 === 0) { c.put(X + (rand() < 0.5 ? 1 : -1), Y - 1, r, 6, 0.3); }
    }
  }
};

export const over = (...tops: Top[]): Top => (c, x0, x1, y, rand, open) => { for (const t of tops) t(c, x0, x1, y, rand, open); };

/** Small things scattered on the lip: leaves, petals, shards, cinders. */
export const litter = (r: Ramp, n: number, o: { size?: number; t?: number; rise?: number } = {}): Top => (c, x0, x1, y, rand) => {
  const { size = 1, t = 0.2, rise = 1 } = o;
  for (let k = 0; k < ((x1 - x0) / 32) * n; k++) {
    const x = x0 + rand() * (x1 - x0 - 2);
    const yy = y - rand() * rise + (rand() < 0.3 ? rand() * 5 : 0);
    const q = t + (rand() - 0.5) * 0.3;
    c.put(x, yy, r, 6, q);
    if (rand() < size) c.put(x + 1, yy, r, 5.6, q - 0.14);
    if (rand() < size - 0.6) c.put(x, yy - 1, r, 6.4, q + 0.1);
  }
};

export const crystals = (r: Ramp, n: number): Top => (c, x0, x1, y, rand) => {
  for (let k = 0; k < ((x1 - x0) / 32) * n; k++) {
    const x = x0 + 4 + rand() * (x1 - x0 - 8);
    for (let q = 0; q < 3; q++) {
      const h = 3 + rand() * 6;
      const a = (q - 1) * 0.42 + (rand() - 0.5) * 0.3;
      for (let j = 0; j < h; j++) { const X = x + a * j; const w = j > h - 2 ? 0 : 1; c.put(X, y - j, r, 7, 0.3); if (w) { c.put(X + 1, y - j, r, 6, -0.02); c.put(X - 1, y - j, r, 6, 0.06); } }
    }
  }
};

const RED = ramp('1a0a0e 2b1014 431a1c 622427 873838 a6443c c86a4c e09a62');
const HEATH = ramp('140c14 241521 3a2130 58303c 7c4143 9c5a48 bd7f55 d8a86c');
const DRY = ramp('0f0e10 1c1a1c 2c292a 403b39 595249 756b5a 94886f b6aa8c');
const REEDS = ramp('0a100f 131e1b 1f302a 2f473b 45614c 60805f 84a077 b0c394');
const SNOW = ramp('1c2a44 31466a 4c6690 6f8bb1 98b1cd bfd1e2 dfe9f1 ffffff');
const BRIAR = ramp('120914 220f24 381838 55264c 773a5e 9a5670 bd7d86 dcae9f');
const WEED = ramp('06100f 0d1f1c 16342d 235044 36705d 55937a 82b89a b9dcc0');
const PETAL = ramp('4a1c30 7a3048 a84c62 cf7484 eba0a4 f8c8c2 fde6da fffaf0');
const VIOLET = ramp('1a1236 2e2158 493783 6b52ad 9477d2 bfa0ee dfc8fb fbf2ff');
const ASHES = ramp('17171b 25252a 37373d 4c4c53 66666d 85858b a6a6aa c9c9ca');

const S = STONE;
const ICE = ramp('173a5a 24587e 3a7ca4 5aa3c6 86c8de b4e2ee dcf5f8 ffffff');
const LAWN = ramp('16301c 214a25 32682e 4a8737 6ba544 95c25a c2dc7c eaf4ae');
const ASTER = ramp('2c4a8a 4a72b8 7ba3dc b0cdf2 dcebfb ffffff fff6c8 ffe08a');
const near = (hexes: string) => ramp(hexes);
/** Near masonry of each region, a step nearer the lamp than the wall behind. */
const NEAR = {
  crypt: S.cryptNear,
  cinder: near('0c090d 171117 251a22 372630 4c3640 654a52 81626a 9f7f80 c2a49c'),
  moon: near('0a0d15 121823 1d2635 2b394c 3d5066 556b81 72899c 98adba c8d5da'),
  pit: near('09090b 131113 201b1e 2f292b 433b3c 595050 736867 928684 b5aaa4'),
  oath: near('090b12 111620 1d2432 2c3546 3f4a5e 556276 717e90 939ea9 bec4c9'),
  vow: near('09080c 141014 211a20 32292f 473b40 5f5054 7c6b6b 9d8c86 c4b5a4'),
  ruin: near('0a0a10 14131c 201e2a 302d3b 444050 5b5667 767080 958f9b b9b3b8'),
  hall: near('0c0a10 17131a 251e26 372d34 4d4145 665759 827170 a2918a c6b7a8'),
};

const FAR = {
  wharf: ramp('07060f 0f0d1c 1a172f 272343 37325a 4b4774 666593 9193b8'),
  isle: ramp('0a0918 13102c 1f1b45 2e295f 413b7c 5a539c 7d76bd b3aee4'),
  archive: ramp('0e0710 1b0e1c 2b172b 40233c 58304c 76445e 98667a c2989d'),
  glass: ramp('060d1a 0b182c 122743 1b3a5c 285277 3c7094 6098b4 98c8d8'),
  dome: ramp('14122a 232048 38346a 55508e 7873b0 9f9ccf c8c5e8 f0eefc'),
  loam: ramp('2a1a16 3d261c 533424 6b4630 85593c a0714d bd9067 d9b48b'),
  chalk: ramp('5a5148 7a6f62 9c907e bcb09b d5cab6 e8e0cf f5f0e4 fffdf6'),
};
const delveNear = (h: string): Ramp => {
  // The delve's own hue in the crypt's stone.
  const q = hex(h);
  const m = (c: Color, k: number) => { const f = (s: number) => Math.round(((c >>> s) & 255) * (1 - k) + ((((q >>> s) & 255) * ((((c >>> 24) & 255) * 0.3 + ((c >>> 16) & 255) * 0.6 + ((c >>> 8) & 255) * 0.1) / 150)) * k)); return ((Math.min(255, f(24)) << 24) | (Math.min(255, f(16)) << 16) | (Math.min(255, f(8)) << 8) | 255) >>> 0; };
  return S.cryptNear.map((c) => m(c, 0.42));
};

export const MASSES: readonly Mass[] = [
  // The Hollow Crypt, region by region.
  { id: 'crypt', ramp: NEAR.crypt, body: masonry(NEAR.crypt, 5), top: flags(NEAR.crypt, { pattern: 'key' }), under: 'corbel', insets: 'grave' },
  { id: 'moon', ramp: NEAR.moon, body: masonry(NEAR.moon, 6, { worn: 0.7, moss: 0.13 }), top: over(flags(NEAR.moon, { worn: 0.8, moss: 0.2 }), grass(MOSS, { tall: 5, thick: 0.35, fringe: 1 })), under: 'roots', insets: 'grave' },
  { id: 'cinder', ramp: NEAR.cinder, body: masonry(NEAR.cinder, 7), top: flags(NEAR.cinder, { pattern: 'diamond', ember: true, dust: ASHES }), under: 'corbel', insets: 'grave' },
  { id: 'pit', ramp: NEAR.pit, body: masonry(NEAR.pit, 8, { high: [14, 20], long: [16, 40], worn: 0.9, uneven: 1.8 }), top: broken(NEAR.pit, { bones: 1.3 }), under: 'fang', rag: 1.2, insets: 'grave' },
  { id: 'oath', ramp: NEAR.oath, body: masonry(NEAR.oath, 9, { worn: 0.2, uneven: 0.7 }), top: flags(NEAR.oath, { pattern: 'diamond', inlay: GOLD, worn: 0.15 }), under: 'corbel', insets: 'grave' },
  { id: 'vow', ramp: NEAR.vow, body: masonry(NEAR.vow, 10, { worn: 0.3 }), top: flags(NEAR.vow, { pattern: 'line', inlay: GOLD, worn: 0.4 }), under: 'corbel', insets: 'grave' },
  // The kingdom and the Wildlands.
  { id: 'kingdom', ramp: SOIL.kingdom, body: earth(SOIL.kingdom, { stone: NEAR.ruin }), top: over(grass(RED, { tall: 8, bloom: HEATH, blooms: 0.12 })), under: 'roots', rag: 1.4, ledge: 'plank' },
  { id: 'r', ramp: SOIL.reach, body: earth(SOIL.reach, { stones: 16 }), top: grass(HEATH, { tall: 9, thick: 1.2, bloom: RED, blooms: 0.2 }), under: 'roots', rag: 1.5, ledge: 'plank' },
  { id: 'f', ramp: SOIL.ash, body: earth(SOIL.ash, { roots: 9, stones: 10 }), top: over(grass(DRY, { tall: 6, thick: 0.7, fringe: 4 }), litter(ASHES, 7, { rise: 2 })), under: 'roots', rag: 1.6, ledge: 'bough' },
  { id: 's', ramp: SOIL.frost, body: crag(SOIL.frost, { size: 30, tilt: 0.9 }), top: snow(SNOW), under: 'drip', rag: 1.4, ledge: 'plank' },
  { id: 'm', ramp: SOIL.moor, body: earth(SOIL.moor, { stones: 12, stone: SOIL.crown, beds: 6, roots: 5 }), top: grass(REEDS, { tall: 11, thick: 1, fringe: 6, bloom: DRY, blooms: 0.5, lean: 0.7 }), under: 'roots', rag: 1.7, ledge: 'plank' },
  { id: 'b', ramp: SOIL.bonefield, body: earth(SOIL.bonefield, { stones: 9, roots: 0, bones: 16, beds: 5 }), top: over(grass(DRY, { tall: 4, thick: 0.4, fringe: 3 }), broken(SOIL.bonefield, { bones: 1.6, dust: SOIL.bonefield })), under: 'fang', rag: 1.5, ledge: 'plank' },
  { id: 'c', ramp: SOIL.cinder, body: crag(SOIL.cinder, { size: 21, glow: EMBERGLASS, heat: 0.08 }), top: over(broken(SOIL.cinder, { glow: EMBERGLASS, spikes: 0.5 }), litter(ASHES, 6, { rise: 1 })), under: 'fang', rag: 1.3, ledge: 'stone' },
  { id: 't', ramp: SOIL.thorn, body: earth(SOIL.thorn, { roots: 12, stones: 9 }), top: briar(BRIAR, grass(SOIL.thorn, { tall: 6, bloom: PETAL, blooms: 0.05 }), 1.2), under: 'roots', rag: 1.7, ledge: 'bough' },
  { id: 'h', ramp: SOIL.crown, body: masonry(SOIL.crown, 13, { worn: 0.9, uneven: 1.7, high: [10, 18], long: [14, 36] }), top: over(flags(SOIL.crown, { pattern: 'key', worn: 0.9 }), grass(DRY, { tall: 6, thick: 0.22, fringe: 0 })), under: 'corbel', rag: 0.8, ledge: 'stone', insets: 'grave' },
  { id: 'd', ramp: SOIL.shore, body: earth(SOIL.shore, { beds: 7, stones: 14, roots: 2, bones: 3 }), top: over(grass(WEED, { tall: 5, thick: 0.8, fringe: 9, lean: 1.2 }), litter(MOSS, 3)), under: 'drip', rag: 1.5, ledge: 'plank' },
  { id: 'g', ramp: SOIL.gallow, body: earth(SOIL.gallow, { stones: 8, bones: 9, roots: 4 }), top: over(broken(SOIL.gallow, { bones: 0.9 }), grass(RED, { tall: 5, thick: 0.4, fringe: 3 })), under: 'roots', rag: 1.6, ledge: 'plank' },
  { id: 'n', ramp: SOIL.glass, body: masonry(SOIL.glass, 14, { worn: 0.3, uneven: 0.6, long: [22, 40] }), top: over(flags(SOIL.glass, { pattern: 'diamond', inlay: VIOLET, worn: 0.2 }), crystals(VIOLET, 0.7)), under: 'corbel', ledge: 'glass' },
  { id: 'a', ramp: SOIL.orchard, body: earth(SOIL.orchard, { roots: 14, stones: 7 }), top: over(grass(BRIAR, { tall: 5, bloom: PETAL, blooms: 0.4 }), litter(PETAL, 11, { rise: 1.5, size: 0.8 })), under: 'roots', rag: 1.5, ledge: 'bough' },
  { id: 'e', ramp: SOIL.dark, body: crag(SOIL.dark, { size: 19, glow: EMBERGLASS, heat: -0.02, tilt: 1.4 }), top: broken(SOIL.dark, { spikes: 1.4, glow: EMBERGLASS }), under: 'fang', rag: 1.4, ledge: 'stone' },
  // Walls raised on the road, in the town, and the rooms of the hall.
  { id: 'ruin', ramp: NEAR.ruin, body: masonry(NEAR.ruin, 15, { worn: 0.7, moss: 0.06 }), top: flags(NEAR.ruin, { worn: 0.8, moss: 0.08 }), under: 'corbel', ledge: 'stone', insets: 'grave' },
  { id: 'hall', ramp: NEAR.hall, body: masonry(NEAR.hall, 16, { worn: 0.15, uneven: 0.6 }), top: flags(NEAR.hall, { pattern: 'diamond', inlay: GOLD, worn: 0.1, t: 0.02 }), under: 'corbel', ledge: 'plank' },
  { id: 'library', ramp: NEAR.vow, body: masonry(NEAR.vow, 17, { worn: 0.15, uneven: 0.6 }), top: flags(NEAR.vow, { pattern: 'key', worn: 0.1, t: 0.02 }), under: 'corbel', ledge: 'plank' },
  { id: 'guild', ramp: NEAR.ruin, body: masonry(NEAR.ruin, 18, { worn: 0.3 }), top: flags(WOOD, { worn: 0.3, t: 0.12 }), under: 'corbel', ledge: 'plank' },
  // The vigils.
  { id: 'charnel', ramp: NEAR.cinder, body: masonry(NEAR.cinder, 21, { worn: 0.6 }), top: flags(NEAR.cinder, { ember: true, dust: ASHES, worn: 0.6 }), under: 'corbel', insets: 'grave' },
  { id: 'soundings', ramp: SOIL.shore, body: masonry(SOIL.shore, 22, { worn: 0.7, moss: 0.09 }), top: over(flags(SOIL.shore, { worn: 0.7, moss: 0.16 }), grass(WEED, { tall: 3, thick: 0.2, fringe: 1 })), under: 'drip' },
  { id: 'orbits', ramp: SOIL.glass, body: masonry(SOIL.glass, 23, { worn: 0.3, uneven: 0.6 }), top: flags(SOIL.glass, { pattern: 'diamond', inlay: VIOLET, worn: 0.3 }), under: 'corbel' },
  { id: 'eclipse', ramp: NEAR.vow, body: masonry(NEAR.vow, 24, { worn: 0.3 }), top: flags(NEAR.vow, { pattern: 'key', inlay: GOLD, worn: 0.3 }), under: 'corbel' },
  // The delves, each cut from its own ground.
  { id: 'cellar', ramp: delveNear('#b0763f'), body: earth(delveNear('#b0763f'), { roots: 14, stones: 26, stone: NEAR.pit }), top: over(broken(delveNear('#b0763f')), litter(DRY, 5)), under: 'roots', rag: 1.5, ledge: 'bough' },
  { id: 'barrow', ramp: delveNear('#7fa08a'), body: masonry(delveNear('#7fa08a'), 32, { high: [14, 22], long: [24, 48], worn: 0.7, uneven: 1.8, moss: 0.1 }), top: flags(delveNear('#7fa08a'), { pattern: 'key', worn: 0.7, moss: 0.12 }), under: 'corbel', insets: 'grave' },
  { id: 'foundry', ramp: delveNear('#e0703a'), body: masonry(delveNear('#e0703a'), 33, { high: [8, 12], long: [14, 22], worn: 0.5 }), top: flags(IRON, { ember: true, worn: 0.1, t: 0.08 }), under: 'corbel', trim: IRON },
  { id: 'undercrown', ramp: delveNear('#9a86d6'), body: masonry(delveNear('#9a86d6'), 34, { worn: 0.8, uneven: 1.5 }), top: flags(delveNear('#9a86d6'), { pattern: 'key', worn: 0.7 }), under: 'corbel', insets: 'grave' },
  { id: 'oubliette', ramp: delveNear('#c98a5a'), body: masonry(delveNear('#c98a5a'), 35, { high: [14, 20], worn: 0.9, uneven: 1.7 }), top: broken(delveNear('#c98a5a'), { bones: 1.8 }), under: 'fang', insets: 'grave' },
  { id: 'rootvault', ramp: SOIL.orchard, body: earth(SOIL.orchard, { roots: 22, stones: 9, bones: 6 }), top: over(grass(BRIAR, { tall: 4, thick: 0.5, fringe: 4 }), litter(PETAL, 5)), under: 'roots', rag: 1.7, ledge: 'bough' },
  { id: 'moonwell', ramp: SOIL.frost, body: crag(SOIL.frost, { size: 25 }), top: over(broken(SOIL.frost), crystals(ramp('10324a 1c5570 2f7f98 52a9ba 86cfd6 b6e8e8 defaf5 ffffff'), 0.9)), under: 'drip', rag: 1.2, ledge: 'glass' },
  { id: 'hush', ramp: SOIL.ash, body: masonry(SOIL.ash, 38, { high: [16, 24], long: [30, 60], worn: 0.1, uneven: 0.3 }), top: flags(SOIL.ash, { worn: 0, pattern: 'line' }), under: 'corbel' },
  { id: 'cradle', ramp: SOIL.gallow, body: earth(SOIL.gallow, { bones: 34, stones: 4, roots: 6 }), top: broken(BONE, { bones: 2.4, spikes: 1.6 }), under: 'fang', rag: 1.5, ledge: 'bough' },
  // The gate towns' streets.
  { id: 'hartgate', ramp: SOIL.reach, body: earth(SOIL.reach, { stones: 30, stone: NEAR.hall }), top: over(flags(NEAR.hall, { worn: 0.6 }), grass(RED, { tall: 5, thick: 0.25, fringe: 0 })), under: 'roots', rag: 1, ledge: 'plank' },
  { id: 'lastbell', ramp: SOIL.shore, body: earth(SOIL.shore, { stones: 26, stone: NEAR.moon }), top: flags(NEAR.moon, { worn: 0.7, moss: 0.08 }), under: 'drip', rag: 1, ledge: 'plank' },
  { id: 'meridian', ramp: SOIL.crown, body: masonry(SOIL.crown, 43, { worn: 0.3 }), top: flags(SOIL.crown, { pattern: 'diamond', inlay: VIOLET, worn: 0.3 }), under: 'corbel', ledge: 'plank' },
  { id: 'vigil', ramp: NEAR.vow, body: masonry(NEAR.vow, 44, { worn: 0.3 }), top: flags(NEAR.vow, { pattern: 'key', worn: 0.3 }), under: 'corbel', ledge: 'plank' },
  // Vesperfen's drowned wharf, Stjernheim's four kinds of stone, and the good earth of Aurelheim.
  { id: 'vesper', ramp: FAR.wharf, body: masonry(FAR.wharf, 45, { high: [9, 14], long: [16, 34], worn: 0.8, uneven: 1.5, moss: 0.07 }), top: over(flags(FAR.wharf, { worn: 0.9, moss: 0.1, pattern: 'key' }), grass(WEED, { tall: 3, thick: 0.4, fringe: 11, lean: 0.5 })), under: 'drip', rag: 0.7, insets: 'grave' },
  { id: 'isle', ramp: FAR.isle, body: masonry(FAR.isle, 46, { high: [11, 17], long: [18, 42], worn: 0.4, uneven: 1.3 }), top: over(flags(FAR.isle, { worn: 0.4, pattern: 'line', t: 0.14 }), rime(ICE, 0.8)), under: 'fang', rag: 0.9, insets: 'star' },
  { id: 'archive', ramp: FAR.archive, body: masonry(FAR.archive, 47, { high: [7, 9], long: [14, 20], worn: 0.15, uneven: 0.4 }), top: flags(FAR.archive, { pattern: 'diamond', inlay: GOLD, worn: 0.1, t: 0.16 }), under: 'corbel', insets: 'star' },
  { id: 'glass', ramp: FAR.glass, body: crag(FAR.glass, { size: 20, tilt: 1.3, glow: ICE, heat: -0.03 }), top: over(broken(FAR.glass), crystals(ICE, 1.1)), under: 'fang', rag: 1.3, insets: 'star' },
  { id: 'dome', ramp: FAR.dome, body: masonry(FAR.dome, 49, { high: [14, 20], long: [26, 50], worn: 0.1, uneven: 0.4 }), top: flags(FAR.dome, { pattern: 'line', inlay: GOLD, worn: 0.05, t: 0.14 }), under: 'corbel', insets: 'star' },
  { id: 'aurelheim', ramp: FAR.loam, body: earth(FAR.loam, { stones: 15, stone: FAR.chalk, roots: 3, beds: 4 }), top: grass(LAWN, { tall: 6, thick: 1.5, fringe: 6, bloom: ASTER, blooms: 0.16 }), under: 'roots', rag: 1.2, ledge: 'plank' },
  // The Undercroft's own rock.
  // Ground that can be dug, wherever it lies: warm soil and cold stone, never to be taken for the ground that cannot.
  { id: 'sunpave', ramp: FAR.chalk, body: masonry(FAR.chalk, 52, { high: [7, 11], long: [10, 22], worn: 0.4, uneven: 0.8 }), top: over(flags(FAR.chalk, { worn: 0.4, t: 0.12 }), grass(LAWN, { tall: 4, thick: 0.16, fringe: 1, bloom: ASTER, blooms: 0.3 })), under: 'corbel', ledge: 'stone', insets: 'none' },
  { id: 'marble', ramp: MARBLE, body: masonry(MARBLE, 53, { high: [12, 16], long: [22, 40], worn: 0.08, uneven: 0.4 }), top: flags(MARBLE, { pattern: 'diamond', inlay: GOLD, worn: 0.05, t: 0.1 }), under: 'corbel', ledge: 'stone', insets: 'none' },
  { id: 'soil', ramp: SOIL.dug, body: earth(SOIL.dug, { stones: 26, stone: NEAR.pit, roots: 4, beds: 5, lumps: 1.2 }), top: over(broken(SOIL.dug), grass(MOSS, { tall: 3, thick: 0.2, fringe: 1.4 })), under: 'roots', rag: 1.7, ledge: 'plank' },
  { id: 'stone', ramp: SOIL.slate, body: crag(SOIL.slate, { size: 18, tilt: 1.1 }), top: broken(SOIL.slate), under: 'fang', rag: 1.4, ledge: 'plank' },
  { id: 'ward', ramp: NEAR.oath, body: masonry(NEAR.oath, 51, { high: [16, 16], long: [32, 32], worn: 0.05, uneven: 0.4 }), top: flags(NEAR.oath, { pattern: 'line', inlay: EMBERGLASS, worn: 0 }), under: 'corbel', insets: 'none' },
  { id: 'cave', ramp: SOIL.kingdom, body: crag(SOIL.kingdom, { size: 22 }), top: over(broken(SOIL.kingdom), grass(MOSS, { tall: 4, thick: 0.3, fringe: 3 })), under: 'fang', rag: 1.4, ledge: 'plank' },
];

// ── A cell ────────────────────────────────────────────────────────────────────────────────────────────────────────

function insetsOf(m: Mass, c: Carving, i: number, rand: () => number): void {
  // Each is drawn over whatever the body has there: 16 × 16, nothing at its rim.
  const r = m.ramp;
  if (m.insets === 'grave') {
    // A hollow with a round head, a ring of small stones about it and a worn sill: cut into the block, not laid on it.
    const hollow = (deep: number) => { const sd = lancet(8, 7.4, 4.4, 13, 1.02); for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) { const d = sd(x, y); if (d < 0) c.put(x, y, r, -3.4 * deep - Math.min(1.4, -d) * deep, -0.16 * deep - (y < 7 ? 0.12 : 0) * deep); else if (d < 1.7 && y < 13) c.put(x, y, r, 1.2 - (Math.floor(Math.atan2(7.4 - y, x - 8) * 3.2 + 40) % 2 ? 0.5 : 0), 0.03); } for (let x = 2; x < 14; x++) { c.put(x, 13, r, 2.2, 0.1); c.put(x, 14, r, 1.2, -0.08); } };
    if (i === 0) { hollow(1); skull(c, 5, 8, -0.6, rand, 0.14); }
    else if (i === 1) { for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.283; c.put(8 + Math.cos(a) * 3.6, 8.6 + Math.sin(a) * 3.8, IRON, 3, 0.1 - Math.sin(a) * 0.12); } egg(c, IRON, 8, 4.4, 1.9, 1.7, 3, 1, 0.1); }
    else if (i === 2) { hollow(1.1); for (let x = 5; x < 12; x += 3) for (let y = 3; y < 13; y++) c.put(x, y, IRON, 2, 0.08); for (let x = 4; x < 13; x++) c.put(x, 9, IRON, 2.6, 0.02); }
    else { for (let y = 3; y < 13; y++) { const v = (y - 3) / 10, w = Math.sin(Math.PI * v ** 1.5) * 3.2; for (let x = Math.ceil(8 - w); x <= 8 + w; x++) c.put(x, y, r, 2.4 - Math.abs(x - 8) * 0.5, 0.06); } for (const d of [-1, 1]) for (let k = 0; k < 5; k++) c.put(8 + d * (4 + k * 0.4), 12 - k, r, 1.6, 0.04); }
    return;
  }
  if (m.insets === 'star') {
    // A piece of a chart cut into the block, its stars let in with metal.
    const pts = [[[2, 11], [6, 5], [10, 8], [13, 3]], [[3, 3], [7, 7], [5, 12], [12, 10]], [[3, 8], [8, 4], [13, 8], [8, 12], [3, 8]], [[2, 5], [7, 3], [9, 9], [13, 12]]][i];
    for (let k = 1; k < pts.length; k++) { const [a, b] = pts[k - 1], [x, y] = pts[k]; const n = Math.max(Math.abs(x - a), Math.abs(y - b)); for (let q = 0; q <= n; q++) c.put(Math.round(a + ((x - a) * q) / n), Math.round(b + ((y - b) * q) / n), r, -0.8, -0.16); }
    pts.forEach(([x, y], k) => { const g = (k + i) % 3 ? ICE : GOLD; c.put(x, y, g, 3, 0.5); if (k % 2) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.put(x + a, y + b, g, 2, 0.02); });
    return;
  }
  if (i === 0) skull(c, 4, 4, 2, rand, 0.12);
  else if (i === 1) { longBone(c, 2, 5, 11, 2, 0.12); longBone(c, 4, 9, 9, 2, 0.2); }
  else if (i === 2) { for (let k = 0; k < 70; k++) { const a = k * 0.21; const R = 5.4 - k * 0.07; c.put(8 + Math.cos(a) * R, 8 + Math.sin(a) * R, BONE, 2, -0.12 + Math.sin(a + 4) * 0.12); } }
  else { limb(c, IRON, 3, 12, 1, 11, 4, 0.7, 2, { t: 0.04 }); limb(c, WOOD, 3, 12, 1.1, 1.6, 13.4, 1, 2.4); limb(c, IRON, 2.6, 9, 0.8, 6, 12.4, 0.8, 3, { t: 0.06 }); }
}

function ledgePiece(m: Mass, c: Carving, x0: number, x1: number, l: boolean, r: boolean, rand: () => number): void {
  const y = OVER;
  const kind = m.ledge ?? 'stone';
  const t = m.trim ?? m.ramp;
  if (kind === 'plank' || kind === 'bough') {
    for (let x = x0; x < x1; x++) {
      const board = Math.floor((x + 5) / 11);
      const sag = kind === 'bough' ? Math.round(c.rough(x, 5, 9, 2) * 2.4) : (board * 7) % 5 === 0 ? 1 : 0;
      const seam = kind === 'plank' && (x + 5) % 11 === 0;
      for (let j = sag; j < 5 + (kind === 'bough' ? Math.round(c.rough(x, 70, 6, 2) * 3) : 0); j++) c.put(x, y + j, WOOD, seam ? 1 : 4 - j * (kind === 'bough' ? 0.7 : 0.3) + c.rough(x * 0.4, y + j * 2.4, 3) * 0.8, (j === sag ? 0.3 : 0.06) - (seam ? 0.3 : 0) + ((board * 13) % 7) * 0.012);
      if (kind === 'plank' && !seam && (x + 5) % 11 === 3) c.put(x, y + 2, IRON, 5, 0.2);
      if (kind === 'plank') { c.put(x, y + 5, WOOD, 1.6, -0.18); c.put(x, y + 6, WOOD, 1, -0.3); }
    }
    for (const [is, x, d] of [[l, x0 + 2, 1], [r, x1 - 3, -1]] as const) if (is) { limb(c, WOOD, x, y + 13, 1.2, x + d * 7, y + 6, 1.2, 1, { t: -0.04 }); for (let j = 5; j < 15; j++) { c.put(x - d, y + j, WOOD, 1.6, 0.04); c.put(x - d * 2, y + j, WOOD, 1, -0.16); } }
    if (rand() < 0.6) { const x = x0 + 3 + rand() * (x1 - x0 - 6); for (let j = 0; j < 3 + rand() * 5; j++) c.put(x, y + 6 + j, MOSS, 2, 0.04 - j * 0.04); }
    return;
  }
  const g = kind === 'glass' ? VIOLET : t;
  for (let x = x0; x < x1; x++) {
    const e = Math.min(l ? x - x0 : 99, r ? x1 - 1 - x : 99);
    for (let j = 0; j < 7; j++) {
      if (e < 1 && (j === 0 || j > 3)) continue;
      if (j > 4 && e < 3) continue;
      const seam = (x + 3) % 16 === 0 && j < 4;
      c.put(x, y + j, g, j < 3 ? 4 - (seam ? 2 : 0) : j === 3 ? 2 : 3 - (j - 4) * 0.7, (j === 0 ? 0.28 : j === 1 ? 0.12 : j === 3 ? -0.22 : 0) - (seam ? 0.16 : 0) - (j > 4 ? 0.1 : 0));
    }
  }
  // A carved bracket holds each end.
  for (const [is, x, d] of [[l, x0 + 1, 1], [r, x1 - 2, -1]] as const) if (is) for (let j = 0; j < 9; j++) { const w = 6 - Math.round(Math.sin((j / 9) * 1.57) * 5); for (let i = 0; i < w; i++) c.put(x + d * (i + 1), y + 7 + j, t, 3 - i * 0.2 + (j % 3 === 0 ? 0.6 : 0), 0.02 - j * 0.02); }
}

/** Paints a block's whole cell. */
export function paintMass(m: Mass, seed: number): Pixmap {
  const out = new Pixmap(CELL.w, CELL.h);
  const rand = rng(seed * 977 + 41);
  const lit: LitOptions = { base: 0.42, gain: 0.42, cast: 0.22, grain: 0.1, seed: seed + 3, ...m.lit };
  // The body.
  const body = new Carving(B, B, seed * 3 + 1, true);
  m.body(body, rand);
  out.blit(body.lit(lit), 0, 0);
  // The top, joined to itself across 128 px.
  const top = new Carving(B, 48, seed * 3 + 1, true);
  m.top(top, 0, B, OVER, rng(seed + 90), { l: false, r: false });
  out.blit(top.lit(lit).crop(0, 0, B, CELL.cap), 0, B);
  // Its two ends.
  for (const [k, l] of [[0, true], [1, false]] as const) {
    const c = new Carving(40, 48, seed * 3 + 1);
    m.top(c, 4, 36, OVER, rng(seed + 90 + k * 7), { l, r: !l });
    out.blit(c.lit(lit).crop(l ? 4 : 20, 0, 16, CELL.cap), k * 16, B + CELL.cap);
  }
  // Ledges.
  for (let k = 0; k < 7; k++) {
    const c = new Carving(16, 28, seed * 5 + k);
    ledgePiece(m, c, 0, 16, k === 0 || k === 6, k === 5 || k === 6, rng(seed * 11 + k));
    out.blit(c.lit({ ...lit, base: 0.44 }), 32 + k * 16, B + CELL.cap);
  }
  // The underside.
  const under = new Carving(B, 24, seed * 3 + 2, true);
  paintUnder(m, under, rng(seed * 13 + 5));
  out.blit(under.lit({ ...lit, base: 0.34 }).crop(0, 0, B, 12), 0, B + CELL.cap * 2);
  // The worn edges: what they lose, then the line and the light along what is left.
  const rag = m.rag ?? 0.35;
  for (const side of [0, 1]) for (let y = 0; y < B; y++) {
    const lose = Math.max(0, Math.min(3, Math.round((body.rough(side * 50, y, 7, 2) + 0.2) * 2.6 * rag)));
    const X = (i: number) => (side ? 7 - i : i);
    for (let i = 0; i < lose; i++) out.put(144 + side * 8 + X(i), y, 0xffffffff);
    out.put(128 + side * 8 + X(lose), y, m.ramp[0]);
    if (side === 0) { out.put(128 + X(lose + 1), y, withAlpha(m.ramp[m.ramp.length - 3], 150)); out.put(128 + X(lose + 2), y, withAlpha(m.ramp[m.ramp.length - 3], 60)); }
    else { out.put(136 + X(lose + 1), y, withAlpha(m.ramp[0], 160)); out.put(136 + X(lose + 2), y, withAlpha(m.ramp[0], 100)); out.put(136 + X(lose + 3), y, withAlpha(m.ramp[0], 46)); }
  }
  // Things set into it.
  if (m.insets !== 'none') for (let i = 0; i < 4; i++) { const c = new Carving(16, 16, seed + i); insetsOf(m, c, i, rng(seed * 17 + i)); out.blit(c.lit({ ...lit, base: 0.4 }), 160, i * 16); }
  return out;
}

function paintUnder(m: Mass, c: Carving, rand: () => number): void {
  const r = m.trim ?? m.ramp;
  const kind = m.under ?? 'drip';
  if (kind === 'corbel') {
    // A row of little arches on brackets, as masons finish the foot of a vault.
    for (let x = 0; x < B; x++) {
      const u = ((x % 16) + 16) % 16;
      c.put(x, 0, r, 3, 0.12);
      c.put(x, 1, r, 2.4, 0);
      for (let j = 2; j < 10; j++) {
        const open = Math.hypot((u - 7.5) / 5, (j - 9.5) / 5.6) < 1;
        const bracket = u < 2 || u > 13;
        if (open) continue;
        if (j > 6 && !bracket) continue;
        if (j > 8 && (u === 1 || u === 14)) continue;
        c.put(x, j, r, 2 - j * 0.12 + (bracket ? 1 : 0), -0.04 - j * 0.022);
      }
    }
    return;
  }
  for (let x = 0; x < B; x++) {
    const d = 1 + (c.rough(x, 3, 9, 2) + 0.5) * 3.4;
    for (let j = 0; j < d; j++) c.put(x, j, r, 2 - j * 0.5, -0.08 - j * 0.05);
  }
  const n = kind === 'fang' ? 13 : kind === 'roots' ? 17 : 9;
  for (let k = 0; k < n; k++) {
    const x = rand() * B;
    const L = 3 + rand() * 8;
    if (kind === 'fang') for (let j = 0; j < L; j++) { const w = 2.4 * (1 - j / L); for (let i = -Math.round(w); i <= w; i++) c.put(x + i, j, r, 3 - Math.abs(i) * 0.7, 0.02 - j * 0.03); }
    else if (kind === 'roots') { let X = x; for (let j = 0; j < L; j++) { if (rand() < 0.4) X += rand() < 0.5 ? -1 : 1; c.put(X, j, WOOD, 2, 0.05 - j * 0.03); } }
    else { for (let j = 0; j < L * 0.7; j++) c.put(x, j, r, 2, 0.1 - j * 0.03); }
  }
}

export const MASS_COLS = 7;
/** The second and third paintings, side by side under the grid of cells: body then top, 128 × 156, for every natural ground. */
export const ALT = { w: B, h: B + CELL.cap, cols: 8 } as const;
const WILD = MASSES.filter((m) => m.body.wild);
const altAt = (i: number): [number, number] => [(i % ALT.cols) * ALT.w, Math.ceil((MASSES.length + 1) / MASS_COLS) * CELL.h + Math.floor(i / ALT.cols) * ALT.h];
export const altOf = (): Record<string, number[]> => Object.fromEntries(WILD.map((m, i) => [m.id, [...altAt(i * 2), ...altAt(i * 2 + 1)]]));
function paintAlt(m: Mass, seed: number, q: number): Pixmap {
  const out = new Pixmap(ALT.w, ALT.h);
  const lit: LitOptions = { base: 0.42, gain: 0.42, cast: 0.22, grain: 0.1, seed: seed + 3, ...m.lit };
  const body = new Carving(B, B, seed * 3 + 1, true, seed * 3 + 700 + q * 300);
  m.body(body, rng(seed * 977 + 41), rng(seed * 977 + 4100 + q * 77));
  out.blit(body.lit(lit), 0, 0);
  const top = new Carving(B, 48, seed * 3 + 1, true, seed * 3 + 700 + q * 300);
  m.top(top, 0, B, OVER, rng(seed + 4090 + q * 77), { l: false, r: false });
  out.blit(top.lit(lit).crop(0, 0, B, CELL.cap), 0, B);
  return out;
}

/** The sheet with every `of`-th block painted, starting at `part`: laid over each other the parts make it whole. */
export function massPart(part = 0, of = 1): Pixmap {
  const mine = (i: number) => i % of === part;
  const rows = Math.ceil((MASSES.length + 1) / MASS_COLS);
  const out = new Pixmap(CELL.w * MASS_COLS, CELL.h * rows + Math.ceil((WILD.length * 2) / ALT.cols) * ALT.h);
  WILD.forEach((m, i) => { for (const q of [0, 1]) if (mine(i * 2 + q)) out.blit(paintAlt(m, MASSES.indexOf(m) + 1, q), ...altAt(i * 2 + q)); });
  // The last cell holds what lies in the ground.
  if (part === 0) out.blit(veinCell(CELL.w, CELL.h, SOIL.dug), (MASSES.length % MASS_COLS) * CELL.w, Math.floor(MASSES.length / MASS_COLS) * CELL.h);
  MASSES.forEach((m, i) => mine(i) && out.blit(paintMass(m, i + 1), (i % MASS_COLS) * CELL.w, Math.floor(i / MASS_COLS) * CELL.h));
  return out;
}
