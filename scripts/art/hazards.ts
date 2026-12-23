/**
 * What the bosses' arts bring up out of the ground (T-151, redrawn in T-173), four frames each, standing on the row
 * above their anchor: hands, pools, fires, bones, mouths. Then the fronts that cross the floor, what is thrown on a
 * line (chain, tongue, silk, briar) and the great eye. Each is as wide and as tall as what it hurts with;
 * `src/game/world/arts-art.ts` draws them, and lets the ground give them up row by row.
 */
import { drift, hash, Heat } from '../lib/heat.ts';
import { hex, Pixmap, type Color } from '../lib/pixmap.ts';
import { mat, type Figure, type Mat, type Pt3 } from '../lib/figure.ts';
import { ARMS, at, COLD, DARK, fig, FIRE, GOLD, GRAVE, lit, M, ramp, skull, TEAL, WHITE } from './arms.ts';
import { print } from './blows.ts';

const { sin, cos, PI, abs, max, min, round, floor, hypot } = Math;
const TAU = PI * 2;
interface Piece { img: Pixmap; ox: number; oy: number }
/** Room for w × h standing on the ground, with a margin for claws, sparks and the line round it. */
const stand = (w: number, h: number, paint: (img: Pixmap, ox: number, oy: number) => Pixmap | void): Piece => {
  const ox = (w >> 1) + 8, oy = h + 14, img = new Pixmap(w + 16, h + 16);
  return { img: paint(img, ox, oy) ?? img, ox, oy };
};
const carved = (w: number, h: number, draw: (g: Figure) => void, o = {}): Piece => stand(w, h, (_i, ox, oy) => fig(draw, o, w + 16, h + 16, ox, oy));
const cut = (p: Piece): Piece => { // Nothing below the ground.
  for (let y = p.oy; y < p.img.h; y++) for (let x = 0; x < p.img.w; x++) p.img.put(x, y, 0);
  return p;
};
/** Clods thrown up where something broke through. */
function clods(g: Figure, w: number, m: Mat): void {
  for (let i = 0; i < 6; i++) { const u = i / 5 - 0.5; g.ball(u * w, -0.6 - hash(i, 3) * 1.4, 1.6 + hash(i, 1) * 1.3, 1.5 + hash(i, 2), m); }
}
const EARTH = mat('bone', '#0f0c12 #221c22 #3a3034 #574a48 #7a6a60');

/** An arm out of the ground, its hand closing on whatever is above it. */
const reach = (w: number, h: number, skin: Mat, sleeve: Mat, nails: Mat, soil: Mat, glow = 0): ((f: number) => Piece) => (f) => cut(carved(w, h, (g) => {
  const grip = [0, 0.5, 1, 0.5][f]!, py = -h * 0.56, r = min(w * 0.2, 4.4), sway = sin(f * 1.57) * 1.2;
  g.limb([[-1, 3, r * 0.95], [0.6, -h * 0.24, r * 0.8], [sway * 0.4, py + r, r * 0.66]], skin, { smooth: true }); g.carve([[-1, 0], [0, -h * 0.4]], -1, 0); g.carve([[1.4, 0], [1.6, -h * 0.36]], 1, 0);
  const finger = (i: number): void => {
    const u = (i - 1.5) / 1.5, bx = sway + u * r * 1.05, kx = sway + u * w * (0.44 - grip * 0.05), ky = py - h * (0.24 - abs(u) * 0.05), tx = sway + u * w * (0.42 - grip * 0.2), ty = py - h * (0.42 - abs(u) * 0.08 - grip * 0.1);
    g.limb([[bx, py - r * 0.4, 1.5], [kx, ky, 1.25], [tx, ty, 0.8]], skin, { bias: i % 2 ? 0.3 : -0.4 }); g.ball(kx, ky, 1.3, 1.2, skin); g.limb([[tx, ty, 0.8], [tx - u * 1.6, ty - 2.2, 0.4]], nails);
  };
  finger(0); finger(1); g.ball(sway, py, r * 1.15, r * 1.2, skin); finger(2); finger(3); g.limb([[sway - r, py + r * 0.4, 1.4], [sway - w * 0.4, py - r * 0.4, 1.2], [sway - w * 0.4 + grip * 2, py - r * 1.7, 0.6]], skin, { bias: 0.4 });
  g.cloth([[-r * 1.3, -h * 0.2], [-r * 1.7, 0]], [[r * 1.3, -h * 0.24], [r * 1.8, 0]], sleeve, { folds: 2, torn: 0.8, phase: f, seed: 5 });
  if (glow) for (let i = 0; i < 3; i++) g.spot(sway - 1 + i, py + 1 - (i % 2), glow, true);
  clods(g, w * 0.9, soil);
}));

/** Something lying in a hollow: a lit skin with gaps in it, slow rings, and bubbles that swell, dome and burst. */
const pool = (w: number, h: number, r: readonly Color[], n: number, more?: (img: Pixmap, ox: number, oy: number, f: number) => void): ((f: number) => Piece) => (f) => stand(w, h, (img, ox, oy) => {
  const top = (x: number): number => min(h - 1, 3 + drift(x * 0.24 + 5, f * 0.4, 2) * 2);
  for (let x = -w / 2; x < w / 2; x++) {
    const e = 1 - abs((x + 0.5) / (w / 2)), H = max(1, round(top(x) * min(1, e * 5)));
    for (let y = 0; y < H; y++) { const d = H - 1 - y, v = drift(x * 0.3 - f * 0.25, y * 0.9 + f * 0.2, 7); img.put(ox + x, oy - 1 - y, r[d === 0 ? (v > 0.34 ? 4 : 3) : e < 0.07 ? 0 : v > 0.66 ? 3 : v > 0.36 ? 2 : 1]!); }
    if (e < 0.2) img.put(ox + x, oy - 1, r[0]!);
  }
  for (let i = 0; i < n; i++) {
    const x = round(((i + 0.5) / n - 0.5) * w * 0.8 + sin(i * 4) * 2), s = (f + i * 3) % 4, y = oy - 1 - round(top(x)), R = [1, 2, 3, 0][s]!;
    for (let q = -R; q <= R; q++) { const Y = round(Math.sqrt(R * R - q * q)); for (let j = 0; j <= Y; j++) img.put(ox + x + q, y - j, r[j === Y || abs(q) === R ? 3 : 2]!); }
    if (R > 1) img.put(ox + x - 1, y - R + 1, r[5]!);
    if (s === 3) for (const q of [-3, 0, 3]) img.put(ox + x + q, y - 3 - (q ? 0 : 2), r[4]!);
  }
  more?.(img, ox, oy, f);
});
/** A row of tongues out of a crack. */
const blaze = (w: number, h: number, r: readonly Color[], gain = 1.2): ((f: number) => Piece) => (f) => stand(w, h, (img, ox, oy) => {
  const t = new Heat(), n = max(3, round(w / 5));
  for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * 2 - 1; t.lick(u * (w / 2 - 2), 1, h * (1 - abs(u) * 0.46) * (0.78 + 0.26 * sin(f * 1.57 + i * 2.1)), (w / n) * 0.86, u * -2 + sin(f * 1.57 + i) * 2, f * 1.57 + i * 2); }
  print(img, t, ox, oy, r, { grain: 0.32, gain, size: 4, rise: f * 6, seed: 3 });
  for (let x = -w / 2; x < w / 2; x++) if (hash(x, f, 9) > 0.3) img.put(ox + x, oy - 1, r[hash(x, f, 4) > 0.6 ? 5 : 2]!);
  for (let i = 0; i < 4; i++) img.put(ox + round((hash(i, f, 1) - 0.5) * w * 0.9), oy - round(h * (0.6 + hash(i, f, 2) * 0.5)), r[i % 2 ? 4 : 3]!);
});
/** Pieces of a hand-set thing moved to another anchor. */
const moved = (src: Pixmap, w: number, h: number, dy: number): Piece => stand(w, h, (img, ox, oy) => { img.blit(src, ox - 24, oy - 24 + dy); });
/** A picture worked out pixel by pixel: colour index in the ramp, or below 0 for none. */
const field = (w: number, h: number, r: readonly Color[], v: (x: number, y: number) => number): Piece => stand(w, h, (img, ox, oy) => { for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const i = v(x - ox + 0.5, oy - y - 0.5); if (i >= 0) img.put(x, y, r[min(r.length - 1, floor(i))]!); } });

const RISES: Record<string, (f: number) => Piece> = {
  gravehand: reach(15, 25, M.dead, M.hide, M.old, EARTH),
  drownedhand: reach(16, 30, mat('flesh', '#0a1422 #1f3246 #40607a #7494a4 #aecac8 #e6f6ea'), M.weed, M.bone, mat('bone', '#06101a #0f2430 #1e4450 #3a7474 #6cb0a0'), hex('#58f0d8')),
  bogarm: reach(26, 34, M.weed, M.verdi, M.old, mat('bone', '#0a0a08 #1c1810 #342a1a #56442a #7e6840'), GRAVE[4]!),
  sloppool: pool(26, 7, ramp('#1c2610 #3a481c #5f7030 #8fa04a #c3d27a #f2f6c0'), 3, (img, ox, oy) => { for (const [x, y] of [[-5, 4], [-4, 4], [-3, 3], [6, 3], [7, 4]] as const) img.put(ox + x, oy - y, M.bone.c[4]!); }),
  bog: pool(62, 5, ramp('#0c0a08 #1e1810 #3a2c1a #5c4828 #84703c #c8e07a'), 5, (img, ox, oy, f) => { for (const x of [-24, -9, 13, 26]) for (let y = 0; y < 7 + (x & 3); y++) img.put(ox + x + round(sin(y * 0.3 + f * 0.8 + x) * 0.8), oy - 3 - y, M.weed.c[y > 5 ? 4 : 2]!); }),
  magmapool: pool(36, 7, ramp('#2a0d0a #6d2412 #d0561c #ff9a30 #ffd76a #fff6d0'), 4),
  mucuspool: pool(32, 5, ramp('#2c3410 #5c6824 #96a23c #ccd46a #f0f4b0 #ffffff'), 3),
  acid: pool(24, 8, ramp('#142404 #2f540e #5c9420 #98d43c #d8ff80 #ffffff'), 3),
  hoof: (f) => { const p = blaze(30, 18, FIRE)(f); for (const s of [-1, 1]) for (const [x, y] of [[2, 1], [3, 1], [4, 1], [5, 2], [5, 3], [2, 2], [3, 3], [4, 4]] as const) p.img.put(p.ox + s * x, p.oy - y, FIRE[0]!); return p; },
  fissure: (f) => { const p = blaze(25, 26, FIRE, 1.26)(f); const rock = cut(carved(25, 26, (g) => { for (const [x, l, a] of [[-10, 8, -4], [-4, 5, -2], [5, 6, 2], [10, 9, 4]] as const) g.poly([[x - 3, 0], [x + a - 1, -l], [x + a + 1.6, -l + 1], [x + 3, 0]], EARTH, { round: 1.2 }); })); p.img.blit(rock.img, 0, 0); return p; },
  candle: (f) => {
    const wax = mat('flesh', '#3c2c30 #7c6658 #b8a27c #e4d4a4 #faf2d0 #ffffff'), p = cut(carved(22, 48, (g) => {
      g.limb([[-8, -1, 1.6], [8, -1, 1.6]], M.iron); g.limb([[0, 0, 5], [0, -21, 4.2]], wax); for (const [x, y, l] of [[-4, -20, 9], [-1, -21, 13], [3, -20, 7], [4, -18, 14]] as const) { g.limb([[x, y, 1.3], [x * 1.1, y + l, 1.5]], wax, { bias: 0.5 }); }
      for (const [x, y, l] of [[-6, -1, 7], [6, -1, 5]] as const) { g.limb([[x, y, 2.2], [x, y - l, 1.9]], wax); g.spot(x, y - l - 2, TEAL[4]!); g.spot(x, y - l - 3, TEAL[3]!); }
      skull(g, 0, -9, 3.4, M.old, TEAL[4]!); g.limb([[0, -24, 0.7], [0, -27, 0.5]], M.tar);
    }));
    return { ...p, img: lit(p.img, new Heat().lick(0, -23, 26, 5.4, sin(f * 1.57) * 2.6, f * 1.57).lick(-3, -23, 12, 2.4, -2, f * 1.57 + 2).lick(3, -23, 13, 2.4, 2, f * 1.57 + 4).blob(0, -27, 5), TEAL, { grain: 0.24, size: 3, rise: f * 6, gain: 1.1 }, false, p.ox, p.oy) };
  },
  rib: () => cut(carved(12, 46, (g) => { g.limb([[-3, 3, 4], [3.4, -13, 3.4], [3.4, -28, 2.5], [-3, -45, 0.5]], M.bone, { smooth: true }); g.carve([[0, 0], [5, -14], [5, -28]], -1, 0); g.carve([[-3, 0], [1, -14], [1, -28], [-2, -40]], 1, 0); for (const [x, y] of [[-1, -5], [3, -17], [4, -24]] as const) g.carve([[x - 2, y], [x + 1, y - 2], [x + 3, y]], -1.2); clods(g, 12, EARTH); })),
  ribcage: (f) => {
    const p = cut(carved(62, 24, (g) => {
      for (const far of [1, 0]) { g.shade = -far; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (30 - i * 7.4), l = 15 + i * 3; g.limb([[x, 2, 2], [x + s * 1.6 - far * 2, -l * 0.55, 1.8], [x - s * 5, -l, 1.3], [x - s * 10, -l - 0.6 + i, 0.4]], M.bone, { smooth: true }); } } g.shade = 0;
      g.one(() => { for (let i = 0; i < 9; i++) g.ball(-28 + i * 7, -0.6, 3, 2, M.old); });
    }));
    const h = new Heat(); for (let i = -4; i <= 4; i++) h.lick(i * 6, 0, 15 - abs(i) * 1.6 + 3 * sin(f * 1.57 + i * 2), 3.6, sin(f * 1.57 + i) * 2, f * 1.57 + i);
    return { ...p, img: lit(p.img, h, GRAVE, { grain: 0.32, size: 3, rise: f * 5, gain: 1.06 }, false, p.ox, p.oy) };
  },
  sprout: (f) => cut(carved(18, 24, (g) => {
    const thorn = mat('chitin', '#170a1c #38163a #6c2450 #a83a5c #ec6a68 #ffd0a0'), s = sin(f * 1.57);
    for (const [x, l, a] of [[-6, 17, -2], [6, 19, 2]] as const) { g.limb([[x * 0.5, 2, 2.4], [x + a, -l * 0.5, 1.9], [x * 0.7 + s, -l, 0.4]], thorn, { smooth: true }); for (const q of [0.35, 0.62]) g.limb([[x * 0.9, -l * q, 1], [x * 0.9 + (x < 0 ? -4 : 4), -l * q - 3, 0.3]], thorn); }
    g.limb([[0, 2, 2.6], [-1.6, -9, 2], [0.4 + s * 0.6, -17, 1.8]], thorn, { smooth: true }); for (const q of [-1, 1]) g.limb([[s * 0.6, -17, 2], [s + q * 3, -20.4, 1.6], [s + q * (1 + (f % 2)), -24, 0.4]], M.raw); g.spot(s * 0.6, -18, hex('#ffe27a')); clods(g, 16, EARTH);
  })),
  bloodroot: (f) => cut(carved(13, 40, (g) => {
    const s = sin(f * 1.57) * 0.6, root = mat('flesh', '#1c0410 #4a0a1c #86162a #c43440 #f0786a #ffd0b0');
    for (const q of [0, 1]) { const P: Pt3[] = []; for (let i = 0; i <= 8; i++) { const v = i / 8; P.push([sin(v * 7 + q * PI) * 2.6 * (1 - v * 0.8) + s * v, 2 - v * 41, 2.7 * (1 - v) ** 0.8 + 0.4]); } g.limb(P, root, { smooth: true, bias: q ? 0.4 : -0.6 }); }
    for (const [x, y, u] of [[-3, -10, -6], [3, -16, 6], [-2, -23, -5], [2, -29, 5]] as const) g.limb([[x * 0.6, y, 1.2], [u, y - 3.6, 0.3]], M.bone); clods(g, 13, EARTH);
  })),
  headbite: (f) => moved(ARMS.head!(f), 16, 14, -8),
  mound: (f) => { const p = cut(carved(32, 19, (g) => { for (const [x, r, y] of [[-10, 7, 0], [10, 7.4, 0], [-4, 10, -2], [4, 10.6, -3], [0, 9, -7]] as const) g.ball(x, y, r, r * 0.92 + (f % 2) * 0.5, M.ash); for (const l of [[[-9, 0], [-7, -5], [-10, -8]], [[0, 0], [2, -7], [-1, -12], [1, -15]], [[9, 0], [8, -5], [11, -7]]] as const) for (let i = 1; i < l.length; i++) for (let u = 0; u <= 1; u += 0.2) g.spot(l[i - 1]![0] + (l[i]![0] - l[i - 1]![0]) * u, l[i - 1]![1] + (l[i]![1] - l[i - 1]![1]) * u, FIRE[3 + ((i + f) % 3)]!, true); })); for (let i = 0; i < 6; i++) p.img.put(p.ox + round((hash(i, f) - 0.5) * 28), p.oy - 12 - round(hash(i, f, 2) * 10), FIRE[3 + (i % 3)]!); return p; },
  lilies: (f) => { const p = pool(30, 15, ramp('#040a12 #0c2430 #1a4a52 #3a8a84 #7ae0c8 #ffffff'), 2)(f); const L = cut(carved(30, 15, (g) => { for (const [x, t] of [[-10, 9], [0, 13], [10, 10]] as const) { const s = sin(f * 1.57 + x) * 0.8; g.wire([[x, -3], [x + s, -t + 3]], M.weed, 3); for (const a of [-2.5, -2, -1.57, -1.1, -0.6]) { const [u, v] = at(a, 4.4, x + s, -t + 3); g.limb([[x + s, -t + 3, 1.3], [u, v, 0.5]], M.silk, { bias: 0.4 }); } g.spot(x + s, -t + 2, hex('#58f0d8')); } })); p.img.blit(L.img, 0, 0); return p; },
  trapdoor: (f) => { const p = blaze(40, 10, ramp('#2a0610 #6e1420 #c03028 #ff7a3a #ffc06a #fff0c0'))(f), q = stand(48, 9, () => {}); q.img.blit(p.img, q.ox - p.ox, q.oy - p.oy); const d = carved(48, 9, (g) => { for (const s of [-1, 1]) { g.poly([[s * 24, 0], [s * 24, -3], [s * 13, 5], [s * 11, 2]], M.wood, { round: 0 }); g.limb([[s * 24, -1, 1.6], [s * 24, 2, 1.6]], M.iron); g.carve([[s * 21, -2], [s * 21, 3]]); g.carve([[s * 17, 0], [s * 17, 4]]); } }); q.img.blit(d.img, 0, 0); return q; },
  // A star going out: rings of its own light, falling in.
  wellheart: (f) => field(26, 44, ramp('#04050e #141a40 #2f3f88 #6078cc #a8c4f8 #ffffff'), (x, y) => { const d = hypot(x, (y - 24) * 0.82), a = Math.atan2(y - 24, x), s = (d * 0.2 + (a / TAU) * 2 + f * 0.25) % 1, k = (s + 1) % 1; if (d > 20 || (d > 14 && hash(round(a * 9), round(d)) < 0.4)) return -1; return d < 5 ? (d < 1.6 ? 5 : 0) : k < 0.22 ? 5 - d * 0.1 : k < 0.44 ? 3.4 - d * 0.06 : d > 16 ? -1 : 1; }),
  holeheart: (f) => field(60, 62, ramp('#030206 #3a1420 #8a3a24 #e08a34 #ffd070 #fffbe8'), (x, y) => {
    const Y = y - 34, a = Math.atan2(Y, x), d = hypot(x, Y), rag = drift(cos(a) * 3 + 9 + f * 0.7, sin(a) * 3 + 9, 4), band = abs(Y - x * 0.12), front = Y < x * 0.12;
    const disc = hypot(x, (Y - x * 0.12) * 4.6); // The light going round it, seen almost from the side.
    if (front && disc > 22 && disc < 35) return 5.6 - abs(disc - 27) * 0.42 + (hash(floor(a * 14 + f), 1) > 0.7 ? 0.8 : 0) - band * 0.1;
    if (d < 18.4) return 0; if (d < 20) return 5; if (d < 24 + rag * 5) return 4.4 - (d - 20) * 0.62;
    return disc > 24 && disc < 34 ? 3.6 - abs(disc - 28) * 0.3 : -1;
  }),
  jaws: (f) => cut(carved(40, 46, (g) => {
    const gum = mat('flesh', '#0c0814 #241532 #46284e #744468 #a86c84 #e0a8a8'), o = [0, 2, 3, 1.4][f]!;
    for (const s of [-1, 1]) {
      g.limb([[s * 10, 3, 9], [s * (17 + o), -14, 7.4], [s * (15 + o), -30, 5], [s * (7 + o), -42, 1.4]], gum, { smooth: true }); g.carve([[s * 16, 0], [s * (21 + o), -16], [s * (17 + o), -32]], 1, 0); g.carve([[s * 12, -2], [s * (16 + o), -16]], -1, 0);
      for (let i = 0; i < 6; i++) { const v = i / 5, x = s * (12 + o + sin(v * 2.4) * 2 - v * 5), y = -5 - v * 33; g.limb([[x, y, 2.1 - v * 0.7], [x - s * (9 - v * 3.4), y - 3, 0.4]], M.bone); }
      g.spot(s * (17 + o), -22, hex('#ff6ad0')); g.spot(s * (18 + o), -22, hex('#ffc4ec')); g.spot(s * (17 + o), -23, DARK, true);
    }
    g.limb([[-8, 1, 3], [0, -4, 3.4], [6, -9 - o, 2], [9, -14 - o, 0.6]], M.raw, { smooth: true });
  })),
  bite: (f) => carved(52, 36, (g) => {
    const o = [4, 1, -2, 1][f]!;
    g.ball(0, -36, 17, 7, M.dusk); for (const [x, y] of [[-6, -34], [-2, -32], [3, -32], [7, -34], [-9, -38], [10, -38]] as const) { g.ball(x, y, 1.6, 1.5, M.ruby); g.spot(x - 0.4, y - 0.4, WHITE); }
    for (const s of [-1, 1]) { g.limb([[s * 9, -34, 6], [s * (18 + o * 0.5), -26, 5.4], [s * (15 + o), -14, 3.2]], M.dusk, { smooth: true }); g.limb([[s * (15 + o), -15, 3], [s * (10 + o), -6, 2], [s * (3 + max(0, o)), -1, 0.5]], M.bone, { smooth: true }); for (let i = 0; i < 4; i++) g.limb([[s * (15 + i), -30 + i * 4, 0.8], [s * (21 + i * 0.6), -33 + i * 4, 0.3]], M.dusk); g.spot(s * (4 + max(0, o)), 0, hex('#a6e04a')); g.spot(s * (4 + max(0, o)), 1, hex('#d6ff7a')); }
  }),
  maggots: (f) => cut(carved(30, 12, (g) => { for (let i = 0; i < 12; i++) { const x = -13 + ((i * 7) % 27), y = -1.4 - (i % 3) * 2.4 * (1 - abs(x) / 18), a = i * 2.1 + f * 0.8, [u, v] = at(a, 2.6, x, y); g.limb([[2 * x - u, 2 * y - v + 0.6, 1.1], [x, y - 0.5, 1.7], [u, v, 1.3]], M.grub, { smooth: true, bias: (i % 3) * 0.3 - 0.4 }); g.spot(u, v, M.shell.c[1]!); } })),
};

/** Seamless from side to side: what covers a whole stretch of floor, or hangs along a line. */
const TILES: Record<string, (f: number) => Piece> = {
  ice: (f) => { const img = new Pixmap(64, 6), c = COLD; for (let x = 0; x < 64; x++) { const v = 0.5 + 0.5 * sin((x * TAU) / 64 * 3) * cos((x * TAU) / 64 * 2 + 1); img.put(x, 1, c[v > 0.6 ? 5 : 4]!); img.put(x, 2, c[(x + f * 3) % 32 < 7 ? 5 : 3]!); img.put(x, 3, c[v > 0.5 ? 3 : 2]!); img.put(x, 4, c[2]!); img.put(x, 5, c[1]!); if (hash(x, 2) > 0.9) { img.put(x, 0, c[5]!); } } for (const x of [9, 30, 47]) for (let y = 1; y < 6; y++) img.put(x + (y >> 1), y, c[y < 3 ? 1 : 0]!); return { img, ox: 0, oy: 4 }; },
  kneel: (f) => { const img = new Pixmap(44, 26); const h = new Heat(); for (let i = -1; i <= 8; i++) h.lick(i * 5.5 + 2, 26, 9.4 + ((i + 16) % 2) * 2 + sin(f * 1.57 + ((i + 8) % 8) * 0.785 * 2) * 1.4, 4.4, 0, f * 1.57 + ((i + 8) % 8) * 0.785); print(img, h, 0, 0, GOLD, { grain: 0, gain: 0.94 }); for (const x of [11, 33]) { for (let y = 11; y < 26; y++) { img.put(x, y, M.red.c[y < 15 ? 4 : 3]!); img.put(x - 1, y, M.red.c[2]!); } for (const [u, v] of [[0, 1], [-1, 3], [0, 2], [1, 3], [0, 3], [-2, 5], [2, 5], [0, 4], [-1, 5], [1, 5], [0, 5]] as const) img.put(x + u, v + 6, GOLD[v < 3 ? 5 : 4]!); } return { img, ox: 0, oy: 26 }; },
  decree: (f) => { const img = new Pixmap(40, 112), T = TAU / 40; for (let x = 0; x < 40; x++) { const a = 0.5 + 0.3 * sin(x * T * 3 + f * 1.57) + 0.2 * sin(x * T * 7 + 2 - f * 1.57), top = floor(6 + 8 * (0.5 + 0.5 * sin(x * T * 5 + f * 1.57))); for (let y = top; y < 112; y++) { const v = a + (y / 112) * 0.42 - (y - top < 5 ? 0.3 : 0); img.put(x, y, GOLD[v > 1.06 ? 5 : v > 0.86 ? 4 : v > 0.56 ? 3 : v > 0.36 ? 2 : 1]!); } } for (let i = 0; i < 6; i++) { const x = (i * 13 + 5) % 40, y = (i * 23 + 90 - f * 7) % 100 + 8; for (const [u, v] of [[0, 0], [0, 1], [0, 2], [-1, 0], [1, 0], [0, 3]] as const) img.put((x + u + 40) % 40, y + v, M.red.c[3]!); } return { img, ox: 0, oy: 112 }; },
  // Along x: the links of a chain, a tongue, a briar, and a scream standing up and down.
  chain: () => { const img = new Pixmap(10, 7); [' ooooo    ', 'ollllmo   ', 'olo oldooo', 'mlo omlmmm', 'olo oddooo', 'oddddmo   ', ' ooooo    '].forEach((r, y) => [...r].forEach((c, x) => { if (c !== ' ') img.put(x, y, c === 'o' ? DARK : M.iron.c[c === 'l' ? 5 : c === 'm' ? 4 : 2]!); })); return { img, ox: 0, oy: 3 }; },
  tongue: (f) => ({ img: fig((g) => { const y = (x: number): number => sin(((x + f * 8) / 32) * TAU) * 1; const P: Pt3[] = []; for (let x = -4; x <= 36; x += 4) P.push([x, y(x), 4.4]); g.limb(P, M.raw, { smooth: true }); for (let x = 0; x < 32; x++) { g.carve([[x, y(x)], [x, y(x)]], -1.4, 0); if (x % 5 === 0) { g.spot(x, y(x) - 2, hex('#ffd6bc')); g.spot(x, y(x) + 3, M.raw.c[1]!); } } }, {}, 32, 14, 0, 7), ox: 0, oy: 7 }),
  briar: () => ({ img: fig((g) => { const v = mat('chitin', '#170a1c #38163a #6c2450 #a83a5c #ec6a68 #ffd0a0'); for (const q of [0, 1]) { const P: Pt3[] = []; for (let x = -4; x <= 36; x += 2) P.push([x, sin((x / 32) * TAU * 2 + q * PI) * 2.6, 2]); g.limb(P, v, { smooth: true, bias: q ? 0.5 : -0.5 }); } for (const [x, s] of [[4, -1], [12, 1], [20, -1], [28, 1]] as const) { g.limb([[x, s * 3, 1.3], [x + 3, s * 8, 0.3]], M.bone); g.limb([[x + 4, -s * 3, 1.2], [x + 5, -s * 6.4, 0.3]], v); } }, {}, 32, 20, 0, 10), ox: 0, oy: 10 }),
  scream: (f) => { const img = new Pixmap(22, 24), c = ramp('#1c0c34 #4a2480 #8a4ad0 #d58bff #f4dcff #ffffff'), T = TAU / 24; for (let y = 0; y < 24; y++) { const q = sin(y * T + f * 1.57) * 3 + sin(y * T * 2 - f * 1.57) * 1.4, wide = 5 + sin(y * T * 3 + f) * 1; for (let x = 0; x < 22; x++) { const d = x + 0.5 - 11 - q, u = d / wide; if (abs(u) > 1.2) continue; img.put(x, y, c[abs(u) > 1 ? 0 : u > 0.5 ? 5 : u > 0.1 ? 3 : u > -0.5 ? 2 : 1]!); } } for (const y of [5, 17]) for (const [u, v] of [[-3, 0], [-2, 0], [-3, 1], [0, 0], [1, 0], [1, 1], [-1, 3], [-1, 4], [-1, 5], [-2, 4], [0, 4]] as const) img.put(10 + u + round(sin((y + 2) * T + f * 1.57) * 3), (y + v) % 24, c[0]!); return { img, ox: 11, oy: 0 }; },
};

/** Fronts crossing the ground to the right, and the ends of things thrown on a line. */
const FRONTS: Record<string, (f: number) => Piece> = {
  dustwave: (f) => { const p = stand(34, 20, (img, ox, oy) => { const h = new Heat(); for (let i = 0; i < 6; i++) h.limb([[-15 + i * 5, 0, 4], [-12 + i * 5.4, -5 - i * 1.7, 4.6], [-7 + i * 5, -8 - i * 1.6 + sin(f * 1.57 + i), 2.6 - (i < 5 ? 0 : 0.4)]]); print(img, h, ox, oy, ramp('#1a1614 #3c342e #6b5d4c #9c8c72 #ccbc98 #f0e6cc'), { grain: 0.4, gain: 1.05, seed: 2 + f, size: 4 }); }); const b = carved(34, 20, (g) => { for (const [x, y, a] of [[-4, -5, 0.6], [6, -9, 2.2], [11, -14, 1.2]] as const) { const [u, v] = at(a + f * 0.6, 3.4, x, y); g.limb([[2 * x - u, 2 * y - v, 1.2], [u, v, 1.2]], M.bone); } }); p.img.blit(b.img, 0, 0); return cut(p); },
  tide: (f) => { const c = ramp('#041018 #0b2c38 #17606a #30a8a0 #7af0dc #f4fffc'), p = stand(44, 22, (img, ox, oy) => { for (let x = -22; x < 22; x++) { const u = (x + 22) / 44, H = u < 0.74 ? 3 + 15 * (u / 0.74) ** 1.6 + sin(x * 0.5 + f * 1.57) : 18 * (1 - ((u - 0.74) / 0.26) ** 0.55); for (let y = 0; y < H; y++) { const curl = u > 0.66 && y > 5 && y < 12 && x > 9 + (y - 8) ** 2 * 0.2; const v = drift(x * 0.2 - f * 0.5, y * 0.34 + x * 0.14, 3); img.put(ox + x, oy - 1 - y, c[H - y < 1.6 ? 5 : H - y < 3 ? 4 : curl ? 0 : v > 0.64 ? 3 : v > 0.4 ? 2 : 1]!); } if (hash(x, f, 3) > 0.62 && u > 0.4) img.put(ox + x, oy - 1 - round(H) - round(hash(x, f, 5) * 4), c[5]!); } }); const h = carved(44, 22, (g) => { for (const [x, y] of [[-6, -8], [3, -13]] as const) { const s = sin(f * 1.57 + x); g.limb([[x, y + 6, 1.4], [x + 1, y, 1.2]], M.dead); for (const q of [-1, 0, 1]) g.wire([[x + 1, y], [x + 2 + q * 2 + s * 0.5, y - 4]], M.dead, 4); } }); p.img.blit(h.img, 0, 0); return cut(p); },
  chirp: (f) => stand(24, 20, (img, ox, oy) => {
    const c = ramp('#2c3a0e #5c7420 #9cc040 #d8ff7a #f8ffd8');
    for (const [r, wide, a] of [[7, 2, 0.9], [14 + (f % 2), 3.2, 1], [20.5 - (f % 2), 2, 0.72]] as const) for (let y = 0; y < 20; y++) for (let x = -12; x < 13; x++) { const X = x + 11, Y = y - 4, d = hypot(X, Y), g = Math.atan2(Y, X), v = 1 - abs(g - 0.1) / a, u = (r - d) / (wide * Math.sqrt(max(0, v))); if (v > 0 && u >= 0 && u < 1 && !(v < 0.36 && hash(round(g * 9), f, r | 0) < 0.35)) img.put(ox + x, oy - 1 - y, c[u < 0.34 ? 4 : u < 0.68 ? 3 : v > 0.5 ? 2 : 1]!); }
    for (let x = -11; x < 11; x++) if (hash(x, f) > 0.4) img.put(ox + x, oy - 1, c[hash(x, f, 2) > 0.5 ? 3 : 1]!);
  }),
  meathook: () => ({ img: fig((g) => { g.limb([[-8, 0, 1.8], [-3, 0, 1.8]], M.iron); g.ball(-3, 0, 2.6, 2.6, M.iron); g.limb([[-2, 0, 1.8], [5, -1, 1.9], [9, 3, 1.8], [7, 8, 1.6], [1, 8.4, 1.3], [-2, 4.6, 0.4]], M.steel, { smooth: true }); for (const [x, y] of [[0, 8], [1, 8], [-1, 6], [2, 9], [-1, 7], [4, 9], [1, 10], [1, 11]] as const) g.spot(x, y, hex(y > 8 ? '#7c1220' : '#c8283a')); }, {}, 32, 32, 16, 14), ox: 16, oy: 14 }),
  tonguetip: (f) => ({ img: fig((g) => { const o = f % 2; g.ball(0, 0, 6.4, 6, M.raw); g.limb([[2, -3, 3], [8, -6 - o, 1.8], [11, -4 - o, 0.6]], M.raw, { smooth: true }); g.limb([[2, 3, 3], [8, 6 + o, 1.8], [11, 4 + o, 0.6]], M.raw, { smooth: true }); g.ball(4, 0, 2.4, 2.4, M.raw, { bias: -2 }); for (const [x, y] of [[8, -5], [8, 5], [5, -4], [5, 4]] as const) g.limb([[x, y, 0.9], [x + 1.4, y * 0.4, 0.3]], M.bone); g.spot(-1, -3, WHITE); g.spot(-2, -3, WHITE); }, {}, 32, 28, 14, 14), ox: 14, oy: 14 }),
  silktip: (f) => ({ img: fig((g) => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2; g.wire([[0, 0], at(a, 7), at(a + 0.3, 9)], M.silk, 3 + (i % 2)); } g.one(() => { for (let i = 0; i < 6; i++) g.wire([at((i / 6) * TAU + 0.2, 5), at(((i + 1) / 6) * TAU + 0.2, 5)], M.silk, 4); }); g.ball(0, 0, 2.6, 2.4, M.silk); g.spot(f % 2, -1, WHITE); }, {}, 26, 26, 13, 13), ox: 13, oy: 13 }),
};

/** The Eyeless Sun's eye, opening: five frames about its middle. */
const eye = (f: number): Piece => {
  const o = [0.12, 0.34, 0.6, 0.84, 1][f]!, img = new Pixmap(60, 44), sclera = ramp('#7a2a1c #d07a30 #ffd878 #fffbe0');
  for (let i = 0; i < 15; i++) { const a = PI + ((i + 0.5) / 15) * PI, l = 4 + (i % 2) * 3 + o * 5; for (let q = 0; q < l; q++) { const x = 30 + cos(a) * (19 + q), y = 21 + sin(a) * (9 * o + 4 + q); img.put(round(x), round(y), GOLD[q < l * 0.5 ? 4 : 2]!); } }
  for (let x = -20; x <= 20; x++) {
    const H = 9.6 * o * Math.sqrt(max(0, 1 - (x / 20.4) ** 2)) ** 1.2;
    for (let y = -16; y <= 16; y++) {
      const d = abs(y), lid = H + 3.4 * Math.sqrt(max(0, 1 - (x / 21) ** 2)) + 0.4, X = 30 + x, Y = 21 + y, r = hypot(x, y);
      if (d <= H) img.put(X, Y, r < 8.6 ? (abs(x) < 1.4 + (r < 4 ? 0.6 : 0) ? DARK : r > 7.4 ? FIRE[1]! : r > 5.4 ? FIRE[3]! : r > 3 ? FIRE[4]! : FIRE[5]!) : sclera[H - d < 1.2 ? 1 : hash(x, y >> 1) > 0.82 ? 1 : y < -2 ? 2 : 3]!);
      else if (d <= lid) img.put(X, Y, GOLD[d > lid - 1 ? 0 : y < 0 ? (d > lid - 2.2 ? 5 : 3) : 2]!);
    }
  }
  for (const [x, y] of [[-3, -3], [-2, -3], [-3, -2]] as const) if (o > 0.5) img.put(30 + x, 21 + y, WHITE);
  return { img, ox: 30, oy: 21 };
};

export const hazardFrames = (): Record<string, Piece> =>
  Object.fromEntries([
    ...Object.entries({ ...RISES, ...TILES, ...FRONTS }).flatMap(([name, paint]) => [0, 1, 2, 3].map((f) => [`${name}.${f}`, paint(f)] as const)),
    ...[0, 1, 2, 3, 4].map((f) => [`greateye.${f}`, eye(f)] as const),
  ]);
