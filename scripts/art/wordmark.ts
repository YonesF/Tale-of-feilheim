/**
 * The title's lettering (T-167): FEILIHEIM cut in gold like an inscription, every stroke a ridge with two facets,
 * the middle I the Guardian's own sword, standing point down with his ember in the pommel, and his horns at the
 * ends. Drawn as shapes and rasterised for two sizes, so both are sharp pixel art. The accessible name is in HTML.
 */
import { bayer, hex, Pixmap, rng, type Color } from '../lib/pixmap.ts';
import { RAMPS } from './relief.ts';

type Inside = (x: number, y: number) => boolean;
interface Shape { inside: Inside; ramp: readonly Color[]; bevel: number; lift?: number }

const TOP = 32, FOOT = 74;

/** An upright: slim in the waist, flaring to sharp serifs. */
const stem = (cx: number, y0 = TOP, y1 = FOOT, w = 7.6): Inside => (x, y) => {
  if (y < y0 || y > y1) return false;
  const e = Math.min(y - y0, y1 - y), waist = 0.7 * Math.sin(((y - y0) / (y1 - y0)) * Math.PI);
  return Math.abs(x - cx) < w / 2 - waist + 3.6 * Math.exp(-e / 1.7);
};
/** A crossbar from x0 to x1 that swells into a wedge with a slanting cut; `dir` says to which side the wedge points. */
const arm = (x0: number, x1: number, y: number, dir: -1 | 0 | 1, reach = 8): Inside => (x, yy) => {
  if (x < x0 || x > x1) return false;
  const t = (x - x0) / (x1 - x0), end = x1 - x, grow = Math.exp(-end / 2.6) * reach * smooth(0.3, 1, t);
  const up = 2.5 + (dir <= 0 ? grow : 0), down = 2.5 + (dir >= 0 ? grow : 0), v = yy - y;
  return v > -up && v < down && !(dir !== 0 && end < Math.max(0, 1.4 - Math.abs(v) * 0.24));
};
const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const any = (...s: Inside[]): Inside => (x, y) => s.some((f) => f(x, y));
const poly = (...p: number[]): Inside => (x, y) => {
  let on = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
  }
  return on;
};
/** A stroke below the foot of a letter, ending in a point that turns outward. */
const tail = (cx: number, dir: number): Inside => (x, y) => {
  const t = (y - FOOT + 4) / 15;
  return t > 0 && t < 1 && Math.abs(x - cx - dir * t * t * 7) < 3.8 * (1 - t) ** 0.8;
};
/** A horn sweeping out from (x, y) and up to its tip, ringed. */
const horn = (x: number, y: number, dir: number, size: number): { inside: Inside; ring: Inside } => {
  const at = (px: number, py: number): number => {
    let best = -1;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, hx = x + dir * size * (0.95 * Math.sin(t * 1.9)), hy = y - size * (1.25 * t * t - 0.2 * Math.sin(t * 3.1));
      if (Math.hypot(px - hx, py - hy) < 4.2 * (1 - t) ** 0.75 + 0.25) best = Math.max(best, t);
    }
    return best;
  };
  return { inside: (px, py) => at(px, py) >= 0, ring: (px, py) => { const t = at(px, py); return t > 0.05 && t < 0.72 && (t * 13) % 1 < 0.28; } };
};

function letters(): { shapes: Shape[]; sword: number; end: number } {
  const gold = RAMPS.gold, shapes: Shape[] = [];
  const put = (f: Inside) => shapes.push({ inside: f, ramp: gold, bevel: 3.6 });
  let x = 33;
  const F = x + 7;
  put(any(stem(F, TOP - 3, FOOT + 1, 8.4), tail(F, -1), arm(F, F + 22, TOP - 0.2, 1, 9), arm(F, F + 15, 52, 0, 5))); x += 30;
  const E = (e: number) => any(stem(e), arm(e, e + 18, TOP + 2.4, 1), arm(e, e + 13, 53, 0, 5), arm(e, e + 19.5, FOOT - 2.4, -1, 9));
  put(E(x + 5.5)); x += 27.5;
  put(stem(x + 5.5)); x += 13.5;
  put(any(stem(x + 5.5), arm(x + 5.5, x + 24, FOOT - 2.4, -1, 10))); x += 28.5;
  const sword = x + 6.5, H = x + 19.5; x += 14;
  put(any(stem(H), stem(H + 17.5), (px, py) => px > H && px < H + 17.5 && Math.abs(py - 53) < 2.4 + 2.6 * Math.exp(-Math.abs(px - H - 8.75) / 1.6))); x += 31;
  put(E(x + 5.5)); x += 27.5;
  put(stem(x + 5.5)); x += 13.5;
  const M = x + 5;
  put(any(stem(M, TOP, FOOT, 6.6), stem(M + 27, TOP - 3, FOOT + 1, 8.4), tail(M + 27, 1),
    poly(M - 3, TOP, M + 5.5, TOP, M + 15, 60, M + 13, 69), poly(M + 30, TOP - 3, M + 22, TOP - 3, M + 11.5, 60, M + 13, 69)));
  return { shapes, sword, end: M + 32 };
}

const SMALL: Record<string, string[]> = {
  T: ['#######', '#..#..#', '...#...', '...#...', '...#...', '...#...', '...#...', '..###..'],
  A: ['...#...', '..###..', '..#.#..', '.##.##.', '.#...#.', '.#####.', '##...##', '##...##'],
  L: ['###...', '.#....', '.#....', '.#....', '.#....', '.#....', '.#...#', '######'],
  E: ['######', '.#...#', '.#....', '.####.', '.#....', '.#....', '.#...#', '######'],
  O: ['.####.', '##..##', '#....#', '#....#', '#....#', '#....#', '##..##', '.####.'],
  F: ['######', '.#...#', '.#....', '.####.', '.#....', '.#....', '.#....', '###...'],
};

/** The lettering at a scale: 1 is about 264 × 86 pixels. `fine` keeps the small words apart at small sizes. */
export function paintWordmark(scale = 1): Pixmap {
  const { shapes, sword, end } = letters();
  const W = Math.round((end + 31) * scale), H = Math.round(91 * scale), SS = 4, w = W * SS, h = H * SS;
  const p = new Pixmap(W, H), rand = rng(41);
  const left = horn(32, 47, -1, 25), right = horn(end - 1, 47, 1, 25);
  shapes.unshift(
    { inside: left.inside, ramp: RAMPS.bronze, bevel: 4 }, { inside: right.inside, ramp: RAMPS.bronze, bevel: 4 },
  );
  // The sword: the blade, its guard with drooping ends, and the bound grip.
  shapes.push(
    { inside: poly(sword - 4.6, 24, sword + 4.6, 24, sword + 3.8, 79, sword, 90, sword - 3.8, 79), ramp: RAMPS.steel, bevel: 4.4, lift: 0.04 },
    { inside: (x, y) => Math.abs(x - sword) < 2.3 && y > 10 && y < 22, ramp: RAMPS.crimson, bevel: 2.3, lift: 0.1 },
    { inside: (x, y) => { const u = Math.abs(x - sword), c = 23.4 - (u / 10) ** 2 * 1.6; return u < 11 && Math.abs(y - c) < 2 + (u > 7.6 ? 1.2 : 0); }, ramp: RAMPS.gold, bevel: 2.6 },
  );
  const solid = new Uint8Array(W * H);
  const mask = new Uint8Array(w * h), dist = new Float32Array(w * h);
  shapes.forEach((s, n) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = s.inside((x + 0.5) / SS / scale, (y + 0.5) / SS / scale) ? 1 : 0;
    distances(mask, dist, w, h);
    const at = (x: number, y: number): number => { x = Math.max(0, Math.min(w - 1, Math.round(x))); y = Math.max(0, Math.min(h - 1, Math.round(y))); return dist[y * w + x]!; };
    for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
      let cover = 0;
      for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) cover += mask[(Y * SS + j) * w + X * SS + i]!;
      if (cover < SS * SS * 0.46) continue;
      const cx = X * SS + 1.5, cy = Y * SS + 1.5, k = 2.6, d = at(cx, cy) / SS;
      let gx = at(cx + k, cy) - at(cx - k, cy), gy = at(cx, cy + k) - at(cx, cy - k);
      const g = Math.hypot(gx, gy) || 1; gx /= g; gy /= g;
      // On the ridge itself the two facets meet: a line of light.
      const ridge = g < k * 1.1 && d > 1.2 * scale;
      const y = (Y + 0.5) / scale, x = (X + 0.5) / scale;
      let v = 0.54 + (s.lift ?? 0) + 0.4 * (gx * 0.55 + gy * 0.8);
      if (ridge) v = 0.84;
      if (d < 0.8) v += gy > 0.3 || gx > 0.5 ? 0.16 : gy < -0.3 ? -0.14 : 0;
      // Down the letters the gold goes from daylight to embers; the sword's star warms what stands near it.
      if (s.ramp === RAMPS.gold) v += 0.12 - 0.26 * smooth(TOP, FOOT, y) + 0.12 * Math.exp(-Math.hypot(x - sword, y - 40) / 26);
      if (n < 2 && (n ? right : left).ring(x, y)) v -= 0.3;
      if (s.ramp === RAMPS.steel && Math.abs(x - sword) < 0.8 && y > 29 && y < 66) v = 0.25;
      if (s.ramp === RAMPS.crimson) v += Math.floor(y + x * 0.5) % 3 === 0 ? -0.22 : 0.06;
      if (rand() < 0.05) v -= 0.16;
      const c = s.ramp[Math.max(0, Math.min(7, Math.round(v * 7 + (bayer(X, Y) - 0.5) * 0.55)))]!;
      p.put(X, Y, c);
      solid[Y * W + X] = 1;
    }
  });
  const dot = (x: number, y: number, c: Color) => { if (x >= 0 && y >= 0 && x < W && y < H) { p.put(x, y, c); solid[y * W + x] = 1; } };
  // The small words on either side of the grip, with a tapering rule.
  const cx = Math.floor(sword * scale), wy = Math.round(9 * scale), gap = scale > 0.8 ? 4 : 2, G = RAMPS.gold;
  const word = (text: string, x: number) => { for (const ch of text) { const g = SMALL[ch]!; g.forEach((row, v) => [...row].forEach((k, u) => { if (k === '#') dot(x + u, wy + v, G[v < 2 ? 7 : v < 4 ? 6 : v < 6 ? 5 : 4]!); })); x += g[0]!.length + gap; } return x; };
  const wide = (t: string) => [...t].reduce((n, ch) => n + SMALL[ch]![0]!.length + gap, -gap);
  const off = Math.round(16 * Math.max(scale, 0.72)), lx = cx - off - wide('TALE'), rx = word('OF', cx + off);
  word('TALE', lx);
  const rule = (x: number, dir: number, n: number) => {
    for (let i = 0; i < n; i++) dot(x + dir * i, wy + 4, G[Math.max(1, 6 - Math.floor((i / n) * 6))]!);
    for (let i = 0; i < 3; i++) for (let v = -2 + i; v <= 2 - i; v++) dot(x + dir * (i - 1), wy + 4 + v, G[v < 0 ? 7 : 5]!);
  };
  rule(lx - 9, -1, Math.round((scale < 0.8 ? 30 : 46) * scale)); rule(rx - gap + 8, 1, Math.round((scale < 0.8 ? 44 : 62) * scale));
  // The ember in the pommel, a four-pointed star.
  const sy = Math.round(7 * scale), R = Math.max(5, Math.round(7 * scale)), Em = RAMPS.ember;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const a = Math.abs(x), b = Math.abs(y), t = Math.sqrt(a / R) + Math.sqrt(b / R);
    if (t > 1.12 && Math.hypot(x, y) > R * 0.52) continue;
    dot(cx + x, sy + y, t > 1.12 ? G[y < 0 ? 5 : 2]! : Em[Math.max(2, Math.min(7, Math.round(8.4 - t * 5)))]!);
  }
  // Behind it all: a dark edge, and a side a few pixels deep as if cut from a thick plate.
  const out = new Pixmap(W, H + 3), deep = Math.max(2, Math.round(3 * scale));
  const is = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && solid[y * W + x] === 1;
  for (let y = 0; y < H + 3; y++) for (let x = 0; x < W; x++) {
    if (is(x, y)) { out.put(x, y, p.get(x, y)); continue; }
    let side = 0;
    for (let k = 1; k <= deep; k++) if (is(x, y - k)) { side = k; break; }
    if (side) { out.put(x, y, side === 1 ? hex('6b2a26') : side === deep ? hex('1a0a16') : hex('3e1620')); continue; }
    let near = false;
    for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1; i++) if (is(x + i, y + j) || is(x + i, y + j - deep)) { near = true; break; }
    if (near) out.put(x, y, hex('0a0711'));
  }
  return out;
}

/** The distance from each set pixel to the nearest clear one (3-4 chamfer, near enough for a bevel). */
function distances(m: Uint8Array, d: Float32Array, w: number, h: number): void {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]!);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = !m[y * w + x] ? 0 : Math.min(1e6, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (m[y * w + x]) d[y * w + x] = Math.min(d[y * w + x]!, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41);
}
