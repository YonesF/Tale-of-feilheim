/**
 * What the bosses of the Colosseum throw (T-151's arts, redrawn in T-173): sixty-seven things that fly, roll, hang and
 * run, each four frames of 48 × 48 about its middle, facing right. They are carved with the same figure as the
 * creatures that throw them (lib/figure.ts), so iron is that boss's iron, and what burns or drips is the brush every
 * effect shares (blows.ts). `src/game/world/arts-art.ts` says how each one turns; sizes follow the boxes they hit with.
 */
import { hash, Heat, type Burn } from '../lib/heat.ts';
import { hex, Pixmap, type Color } from '../lib/pixmap.ts';
import { Figure, mat, type Mat, type Pt, type Pt3 } from '../lib/figure.ts';
import { print } from './blows.ts';

const { sin, cos, PI, abs, max, min, round, floor, hypot } = Math;
const TAU = PI * 2;
export const ramp = (s: string): Color[] => s.trim().split(/\s+/).map((c) => hex(c));
export const DARK = hex('#0b0910'), WHITE = hex('#ffffff');

// ── Stuff ──────────────────────────────────────────────────────────────────
export const M = {
  bone: mat('bone', '#2a2030 #55464a #8d7b68 #c2b08e #e9dcba #fffbe6'),
  old: mat('bone', '#1f1a24 #40373c #6f6252 #a09074 #cdbf9a #f0e8c8', undefined, '#5c4a34'),
  iron: mat('metal', '#100e18 #26222f #45404e #6c6672 #9c959b #dcd6d2', undefined, '#7a4128'),
  steel: mat('metal', '#14131f #33334a #5d6078 #9093a6 #c8cad2 #ffffff'),
  violet: mat('metal', '#140f26 #342a58 #5f5390 #9488c4 #cfc6f0 #ffffff'),
  verdi: mat('metal', '#0f1c1e #234240 #44705f #7aa384 #b4d3a6 #eefadc', undefined, '#8a6a34'),
  gold: mat('metal', '#2a1410 #6b3d1a #a87426 #dcae45 #f8dc84 #fffbe0'),
  brass: mat('metal', '#241318 #54301f #92602c #cc9640 #f2cd74 #fff6d0'),
  wood: mat('leather', '#1a0f10 #3a2219 #603c26 #8c5e38 #b98a56'),
  hide: mat('leather', '#170f16 #33202a #543440 #7c5054 #a87a6c'),
  red: mat('cloth', '#1d0812 #4a1020 #7e1c2a #b03138 #dc5f50'),
  rope: mat('leather', '#23150f #4f3322 #7d563b #aa8155 #d6b482'),
  stone: mat('bone', '#17151f #34323d #56545f #7e7b82 #a9a5a4 #d6d2c8'),
  ash: mat('bone', '#0e0b0d #1e1918 #332c2a #4c4340 #6e625c #9c8d80'),
  dead: mat('flesh', '#1c1a26 #3b3f48 #60706a #8d9d88 #bfc9a6 #ecf0d0'),
  skin: mat('flesh', '#2a1218 #5c2c2a #8f5140 #c0835e #e4b58a'),
  raw: mat('flesh', '#24060f #5a0f1e #972432 #cf4a48 #f28c76 #ffd6bc'),
  grub: mat('flesh', '#3c1c28 #7c4c50 #b88478 #e4c0a2 #fae6ca #fffdf0'),
  ice: mat('gem', '#1b2350 #3b5fa6 #6cb4e4 #b4ecff #f4ffff'),
  frost: mat('bone', '#26305c #4c6ca8 #86b2dc #c2e4f8 #eefaff #ffffff'),
  silk: mat('cloth', '#2a2430 #5c5664 #928c92 #c8c2be #f2ecdf'),
  weed: mat('cloth', '#08140f #16302a #28503f #447a58 #74a86c'),
  shade: mat('cloth', '#0c0818 #1e1536 #382a60 #5f4a94 #9a80d0 #e0ccff'),
  gilt: mat('cloth', '#4a2412 #935c1c #d0962e #f4cb60 #fff0b0 #fffdf0'),
  ember: mat('flesh', '#330c14 #7a2016 #c04a1a #f0862c #ffc258 #fff4b8'),
  tar: mat('chitin', '#050409 #120d1c #241a38 #45306a #7a58a8 #cfb0ff'),
  shell: mat('chitin', '#1c0a14 #421824 #743028 #b0583a #e89a5c #ffe2a4'),
  hop: mat('chitin', '#1f120f #4a2c1a #80552c #b98a48 #e6c47c #fff2c0'),
  dusk: mat('chitin', '#0a0710 #1e1424 #38222e #5f3a44 #966064 #d8a89c'),
  olive: mat('chitin', '#12140a #2e3216 #555c26 #858c3e #bcc068 #f2f0b0'),
  ruby: mat('gem', '#3c0614 #90142a #d83048 #ff8a7c #ffe4d0'),
  jade: mat('gem', '#06281c #126048 #34b07a #8ff0b4 #eafff0'),
  amethyst: mat('gem', '#1c0c40 #4c2a94 #8a5ce0 #ccaaff #f8f0ff'),
};
const fluid = (s: string): Mat => mat('gem', s);
export const FIRE = ramp('#2a0d0a #6d2412 #b8421a #e8752e #ffa53a #ffd76a #fff6d0');
export const TEAL = ramp('#04201f #0b4746 #17807a #38c4ae #8ff0d8 #f0fffa');
export const GRAVE = ramp('#06180f #0f3d2a #1f6b4a #3fb479 #7ff0b0 #e2ffee');
export const GOLD = ramp('#3a1f0c #7a4c18 #bd8a30 #ecc25c #ffe89a #fffef0');
export const COLD = ramp('#141b40 #2f4a8c #5a94d4 #9ad8f6 #dcf8ff #ffffff');

export const fig = (draw: (g: Figure) => void, o: { line?: boolean; rim?: number; sweep?: boolean } = {}, w = 48, h = 48, ox = 24, oy = 24): Pixmap => {
  const g = new Figure(w, h, ox, oy);
  draw(g);
  return g.finish(o);
};
/** Heat laid under (or over) a picture whose origin is (ox, oy). */
export function lit(img: Pixmap, h: Heat, r: readonly Color[], burn: Burn = {}, over = false, ox = 24, oy = 24): Pixmap {
  const out = new Pixmap(img.w, img.h);
  if (over) out.blit(img, 0, 0);
  print(out, h, ox, oy, r, burn);
  if (!over) out.blit(img, 0, 0);
  return out;
}
export const at = (a: number, r: number, x = 0, y = 0): [number, number] => [x + cos(a) * r, y + sin(a) * r];
const p3 = (p: Pt, r: number): Pt3 => [p[0], p[1], r];
/** Streaks torn off behind something fast, running back as it flies. */
function streaks(img: Pixmap, cs: readonly Color[], f: number, x: number, rows: readonly number[], long = 6): Pixmap {
  rows.forEach((y, i) => {
    const s = (f * 3 + i * 5) % 7, l = long - ((i * 2 + f) % 3);
    for (let q = 0; q < l; q++) { const X = 24 + round(x) - s - q, Y = 24 + y; if (X >= 0 && !img.get(X, Y)) img.put(X, Y, cs[q < l * 0.4 ? 0 : 1]!); }
  });
  return img;
}
/** A rope through these points, its lay showing. */
export function rope(g: Figure, pts: readonly Pt3[], m: Mat = M.rope): void {
  g.limb(pts, m, { smooth: true });
  let run = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!, [bx, by, r] = pts[i]!, l = hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l, tx = (bx - ax) / l, ty = (by - ay) / l;
    for (let q = 0; q < l; q++, run++) if (run % 3 === 0) g.carve([[ax + tx * q + nx * r, ay + ty * q + ny * r], [ax + tx * (q + 1.4) - nx * r, ay + ty * (q + 1.4) - ny * r]], -1.2, 0);
  }
}
/** A skull seen from the side, looking right: the middle of its crown at (x, y). */
export function skull(g: Figure, x: number, y: number, r: number, m: Mat, eye: Color, open = 0): void {
  g.one(() => { g.ball(x, y, r, r * 0.92, m); g.ball(x + r * 0.45, y + r * 0.5, r * 0.62, r * 0.5, m); });
  g.limb([[x - r * 0.1, y + r * 0.86 + open * 0.4, r * 0.24], [x + r * 0.8, y + r * 1.12 + open, r * 0.3]], m, { bias: -0.6 });
  for (const [dx, dy] of [[0.42, 0.06], [0.42, 0.3], [0.7, 0.06], [0.7, 0.3], [0.16, 0.18]] as const) g.spot(x + r * dx, y + r * dy, DARK, true);
  g.spot(x + r * 0.55, y + r * 0.2, eye);
  g.spot(x + r * 0.98, y + r * 0.42, DARK, true);
}

type Look = (f: number) => Pixmap;
/** A gob of something wet, flying right: a swollen head, a neck, and what it leaves behind. */
const gob = (m: Mat, r: number, more: (g: Figure, f: number) => void = () => {}): Look => (f) =>
  fig((g) => {
    const s = sin(f * 1.57), w = f % 2 ? 0.5 : 0;
    g.ball(-r * 2.6 - w, s * 1.6, 1.1, 0.9, m);
    if (r > 4) g.ball(-r * 2 + w, -s * 2.4, 0.9, 0.8, m);
    g.limb([[r * 0.1, 0, r - w * 0.6], [-r * 0.9, s * 0.8, r * 0.62], [-r * 1.9, -s * 1.2, 0.6]], m, { smooth: true });
    g.ball(r * 0.32, r * 0.24, r * 0.5, r * 0.42, m, { bias: -0.9 });
    more(g, f);
    g.spot(r * 0.1, -r * 0.55, WHITE, true);
    g.spot(r * 0.1 + 1, -r * 0.55, WHITE, true);
  });
/** A blade along x, its point at `tip`: two bevels and the ridge between them. */
function blade(g: Figure, from: number, tip: number, half: number, m: Mat, curve = 0): void {
  const pts: Pt[] = [[from, -half], [(from + tip * 2) / 3, -half - curve], [tip, 0], [(from + tip * 2) / 3, half * 0.8], [from, half]];
  g.poly(pts, m, { round: 0, n: [-0.1, -0.7] });
  g.poly([[from, 0], [tip - 1, 0], [(from + tip * 2) / 3, half * 0.8], [from, half]], m, { round: 0, n: [0.2, 0.75] });
}
const spirit = (r: readonly Color[], tall: number, wide: number, f: number, seed: number): Heat => {
  void r;
  const t = f * 1.57;
  return new Heat().lick(0, 5, tall, wide, sin(t) * 2.4, t).lick(-wide * 0.6, 4, tall * 0.55, wide * 0.5, -2, t + 2 + seed).lick(wide * 0.6, 4, tall * 0.6, wide * 0.5, 2, t + 4).blob(0, 1.4, wide * 1.05);
};

// ── The things ─────────────────────────────────────────────────────────────
export const ARMS: Record<string, Look> = {
  // The Cellar Ghoul: an apple turned to stone where someone bit it.
  apple: () => fig((g) => {
    g.one(() => { g.ball(-2, 0.4, 4.4, 5.2, M.stone); g.ball(2, 0.4, 4.4, 5.2, M.stone); });
    for (const [x, y, r] of [[5.6, -2, 2], [6, 1.2, 1.9]] as const) g.ball(x, y, r, r, M.old, { bias: -1.4, keep: (X, Y) => hypot(X + 1, Y) < 6.6 });
    g.carve([[-5, -2], [-3, 0], [-4, 3], [-2, 5]]); g.carve([[-3, 0], [0, 1], [1, 4]]);
    g.wire([[0, -4], [-0.4, -7], [1, -9]], M.wood, 2); g.limb([[1, -7.4, 0.8], [4, -8.6, 1.4], [6, -7.8, 0.4]], M.weed);
    g.spot(4.6, -0.6, DARK, true);
  }),
  keys: () => fig((g) => {
    for (const [a, long] of [[0.35, 9], [1.55, 10], [2.7, 8.4]] as const) {
      const [x, y] = at(a, 4), [u, v] = at(a, 4 + long), n: Pt = [-sin(a), cos(a)];
      g.limb([[x, y, 0.9], [u, v, 0.9]], M.brass);
      for (const [q, l] of [[0.98, 3.4], [0.76, 2.4]] as const) { const X = x + (u - x) * q, Y = y + (v - y) * q; g.limb([[X, Y, 0.8], [X + n[0] * l, Y + n[1] * l, 0.8]], M.brass); }
    }
    g.one(() => { for (let i = 0; i < 16; i++) g.limb([p3(at((i / 16) * TAU, 5), 1.1), p3(at(((i + 1) / 16) * TAU, 5), 1.1)], M.iron); });
  }),
  slop: gob(fluid('#1c2610 #4a5a24 #7f9440 #b8c86a #f2f6c0'), 5, (g) => { g.limb([[-2, 1, 0.7], [2, 3, 0.7]], M.bone); g.ball(-1, -1.6, 1.4, 1.1, M.wood); }),
  // The Hollow Hart: the herd that died with it, still running, still on fire.
  deer: (f) => {
    const leg = (x: number, p: number, far: number): Pt3[] => { const s = sin(p) * 6, l = max(0, cos(p)) * 3.4; return [[x, 1, 2 - far], [x + s * 0.5 - 0.6, 6 - l * 0.4, 1.3 - far * 0.3], [x + s, 11 - l, 0.9]]; };
    const t = f * 1.57, bob = -abs(sin(t)) * 1.6;
    const img = fig((g) => {
      g.dy = bob; g.shade = -1.2;
      g.limb(leg(-7, t + 0.7, 0.4), M.ember); g.limb(leg(7, t + 2.6, 0.4), M.ember);
      g.shade = 0;
      g.one(() => { g.limb([[-9, -1, 4], [-1, 0, 4.4], [7, -2, 4.2], [11, -7, 2.8], [13, -11, 2.2]], M.ember, { smooth: true }); g.limb([[13, -11.4, 2.3], [16, -9.6, 1.7], [18.6, -8.4, 1]], M.ember); });
      g.limb(leg(-9, t, 0), M.ember); g.limb(leg(8, t + 1.9, 0), M.ember);
      for (let i = 0; i < 4; i++) g.carve([[-3 + i * 2.4, -3.4], [-4 + i * 2.4, 2.6]], -1.4, 0);
      for (const q of [0, 1]) { const x = 11.6 + q * 1.6; g.wire([[x, -13], [x - 3, -16], [x - 2, -20]], M.bone, 4 - q); g.wire([[x - 3, -16], [x - 6, -18]], M.bone, 3); g.wire([[x - 1, -14.6], [x + 2, -18], [x + 1.4, -20]], M.bone, 5 - q); }
      g.spot(15, -11, WHITE);
    });
    const h = new Heat();
    for (let i = 0; i < 4; i++) h.limb([[-10 + i * 5, -3 + bob - i * 0.8, 2.6], [-15 + i * 5, -7 + bob - i, 1.8], [-21 + i * 5, -8 + bob + sin(t + i) * 2 - i, 0.3]]);
    return lit(img, h, FIRE, { grain: 0.3, size: 3, seed: 3 + f });
  },
  antler: (f) => {
    const img = fig((g) => {
      g.limb([[-8, 6, 2], [-2, 1, 1.6], [3, -4, 1.3], [8, -10, 0.6]], M.old, { smooth: true });
      for (const [a, b, c] of [[[-4, 3], [-8, 0], [-8, -6]], [[-1, 0], [-3, -5], [-1, -11]], [[2, -3], [7, -2], [10, 2]], [[0, 1], [4, 4], [4, 8]]] as const) g.limb([[a[0], a[1], 1.3], [b[0], b[1], 1], [c[0], c[1], 0.4]], M.old, { smooth: true });
      g.carve([[-7, 5], [-2, 1], [3, -4]], -1, 0);
      g.ball(-8.4, 6.4, 2.4, 2.4, M.ember);
    });
    return lit(img, new Heat().blob(-8.6, 6.6, 4.4).limb([[-9, 7, 2.4], [-13, 8 + (f % 2), 1.2]]), FIRE, { grain: 0.3, size: 3, seed: f });
  },
  cinder: (f) => lit(fig((g) => { g.ball(0, 2, 2.6, 2.4, M.ash); g.carve([[-2, 1], [0, 3], [2, 1]], 3, 0); g.spot(0, 2, FIRE[6]!); g.spot(-1, 1, FIRE[5]!); }), spirit(FIRE, 14, 4.2, f, 1), FIRE, { grain: 0.24, size: 3, bright: 1.8, gain: 1.02 }),
  // The Knife Behind You
  knife: () => fig((g) => {
    g.limb([[-9, 0, 1.4], [-4, 0, 1.2]], M.hide); for (const x of [-8, -6]) g.carve([[x, -2], [x + 1, 2]], -1.4, 0);
    g.ball(-10, 0, 1.4, 1.4, M.gold); blade(g, -3, 11, 2.4, M.violet, 0.8);
    g.limb([[-3.4, -4.4, 0.6], [-3, 0, 1.2], [-3.4, 4.4, 0.6]], M.gold); g.spot(-3, 0, hex('#e060ff'));
    g.carve([[-1, 0], [6, 0]], -1.4, 0);
  }),
  thrownknife: (f) => streaks(fig((g) => {
    g.wire([[-6, 0], [-9, 1 - (f % 2) * 2], [-12, -1 + (f % 2) * 2]], M.red, 3); g.limb([[-6, 0, 1.2], [-2, 0, 1]], M.iron); g.ball(-6.4, 0, 1.8, 1.8, M.iron); g.spot(-6.4, 0, DARK);
    g.poly([[-2, -1], [2, -3], [9, 0], [2, 3], [-2, 1]], M.steel, { round: 0, n: [-0.1, -0.7] }); g.poly([[-2, 0], [9, 0], [2, 3], [-2, 1]], M.steel, { round: 0, n: [0.2, 0.75] });
  }), ramp('#cfc6f0 #5f5390'), f, -12, [-2, 2], 5),
  needle: (f) => fig((g) => {
    const s = sin(f * 1.57) * 2.4;
    g.wire([[-11, 0], [-14, s], [-17, -s], [-20, s * 0.8], [-22, 0]], M.shade, 4);
    g.limb([[-11, 0, 1.2], [4, 0, 1], [13, 0, 0.5]], M.steel); g.ball(-11, 0, 2.2, 1.8, M.gold); g.spot(-11, 0, DARK);
    for (const x of [-6, -5, -2]) g.carve([[x, -2], [x, 2]], -1.4, 0);
  }),
  shade: (f) => {
    const t = f * 1.57, s = sin(t) * 5;
    const img = fig((g) => {
      g.dy = -abs(cos(t)) * 1.4;
      g.shade = -1; g.limb([[-1, 4, 2], [-1 - s * 0.6, 8, 1.5], [-3 - s, 12 - max(0, -s) * 0.4, 1.1]], M.shade); g.shade = 0;
      g.cloth([[1, -8], [-5, -3], [-13, 2 + sin(t) * 2]], [[4, -6], [3, 1], [1, 7]], M.shade, { folds: 3, phase: t, torn: 0.8, seed: 4 });
      g.limb([[1, 4, 2.2], [2 + s * 0.6, 8, 1.6], [1 + s, 12 - max(0, s) * 0.4, 1.2]], M.shade);
      g.limb([[2, -4, 1.8], [7, -1, 1.4], [11, -3, 1.1]], M.shade, { bias: 0.6 });
      g.ball(4, -10, 3.4, 3.8, M.shade); g.limb([[2, -12, 2.4], [-3, -14, 1.2], [-7, -12 + sin(t), 0.4]], M.shade);
      g.ball(5.6, -9.6, 1.9, 2.6, M.bone); g.spot(6, -10, hex('#b070ff')); g.spot(6, -8, DARK, true);
      g.dx = 11; g.dy -= 3; blade(g, 0, 10, 1.5, M.violet, 0.5); g.limb([[0, -2, 0.7], [0, 2, 0.7]], M.gold);
    });
    return streaks(img, ramp('#5f4a94 #1e1536'), f, -12, [-6, -1, 4, 9], 7);
  },
  // The Ninth King's Lantern
  moth: (f) => fig((g) => {
    const o = [6.6, 4.6, 1.8, 4.2][f]!, d = [-3, -1, 2, 1][f]!;
    for (const s of [-1, 1]) {
      g.poly([[s * 0.6, -2], [s * o, -4.6 + d], [s * (o + 0.8), -1 + d], [s * 1, 1]], M.jade, { round: 1.4 }); g.poly([[s * 0.6, 0], [s * o * 0.8, 1 + d * 0.6], [s * o * 0.6, 4 + d * 0.4], [s * 0.8, 3]], M.jade, { round: 1.2, bias: -0.6 });
      if (o > 3) { g.spot(s * o * 0.64, -2 + d * 0.8, DARK, true); g.spot(s * o * 0.64 + 1, -2 + d * 0.8, WHITE, true); }
    }
    g.limb([[0, -2, 1], [0, 3, 0.7]], M.silk); g.wire([[0, -3], [-2, -6]], M.silk, 3); g.wire([[0, -3], [2, -6]], M.silk, 3);
  }),
  lampfire: (f) => {
    const img = fig((g) => { for (const x of [-4, 0, 4]) g.wire([[x * 0.6, -5], [x, -1], [x * 0.7, 5]], M.iron, x ? 2 : 4); g.limb([[-3, -5.6, 1.1], [3, -5.6, 1.1]], M.iron); g.limb([[-3.4, 5.6, 1.2], [3.4, 5.6, 1.2]], M.iron); g.ball(0, -7.4, 1.4, 1.4, M.iron); g.spot(0, -7.6, DARK); }, { line: false });
    return lit(img, spirit(TEAL, 17, 4.6, f, 2).blob(0, 1, 5.6), TEAL, { grain: 0.24, size: 3, rise: f * 5, gain: 0.94 });
  },
  // The Moor King: the sword that goes on without him.
  greatsword: (f) => {
    const img = fig((g) => {
      g.limb([[-19, 0, 1.4], [-11, 0, 1.3]], M.hide); for (const x of [-17, -15, -13]) g.carve([[x, -2], [x + 1, 2]], -1.4, 0);
      g.ball(-20.4, 0, 2.2, 2.2, M.gold); g.spot(-20.4, 0, GRAVE[4]!);
      g.poly([[-10, -3], [9, -3.4], [18, 0], [9, 3], [4, 3], [2.6, 1.6], [1, 3], [-10, 3]], M.verdi, { round: 0, n: [-0.1, -0.7] }); g.poly([[-10, 0.6], [17, 0.4], [9, 3], [4, 3], [2.6, 1.6], [1, 3], [-10, 3]], M.verdi, { round: 0, n: [0.2, 0.75] });
      for (const [x, a] of [[-7, 0], [-2, 1], [3, 0], [8, 1]] as const) { g.spot(x, -1, GRAVE[4]!, true); g.spot(x + 1, a ? 0 : -2, GRAVE[3]!, true); g.spot(x + 1, -1, GRAVE[5]!, true); }
      for (const s of [-1, 1]) g.limb([[-10, 0, 1.8], [-9.6, s * 4, 1.3], [-7, s * 6.4, 1], [-5, s * 6, 0.5]], M.gold, { smooth: true });
    });
    return lit(img, new Heat().limb([[-6, 0, 5], [12, 0, 5], [20, 0, 1]], 0.62), GRAVE.slice(0, 4), { grain: 0.4, eat: 0.24, seed: f, size: 3 });
  },
  gravelight: (f) => { const img = lit(new Pixmap(48, 48), spirit(GRAVE, 17, 4.6, f, 3).blob(0, 1, 5), GRAVE, { grain: 0.24, size: 3, gain: 1.16 }); for (const [x, y] of [[-2, 0], [-2, 1], [1, 0], [1, 1], [-1, 4], [0, 4]] as const) img.put(24 + x, 24 + y, GRAVE[0]!); return img; },
  drowned: (f) => {
    const t = f * 1.57, s = sin(t) * 3.4;
    return fig((g) => {
      g.dy = -abs(cos(t)) * 0.8;
      g.shade = -1; g.limb([[-1, 3, 2], [-2 - s * 0.5, 7, 1.6], [-2 - s, 11, 1.4]], M.weed); g.limb([[2, -4, 1.5], [7, -4, 1.2], [11, -2 + sin(t), 1]], M.dead); g.shade = 0;
      g.limb([[1, 3, 2.2], [1 + s * 0.5, 7, 1.7], [1 + s, 11, 1.5]], M.weed);
      g.limb([[0, -4, 3.8], [0, 1, 3.4], [0, 4, 3]], M.verdi); g.carve([[-3, -2], [3, -1]]); g.carve([[-3, 1], [3, 2]]);
      g.cloth([[-4, -6], [-6, 0], [-7, 7]], [[-1, -5], [-2, 2], [-2, 8]], M.weed, { folds: 2, phase: t, torn: 0.8, seed: 3 });
      g.limb([[0, -5, 1.7], [5, -2.4, 1.4], [10, -4.4, 1.1]], M.dead); for (const q of [-1, 0, 1]) g.wire([[10, -4], [13, -4 + q * 1.6]], M.dead, 4);
      g.ball(2, -9, 3, 3.2, M.dead); g.one(() => { g.ball(1.4, -10.4, 3.8, 2.8, M.verdi, { keep: (_x, y) => y < 0.8 }); g.limb([[-2.6, -9.8, 0.8], [6, -9.8, 0.7]], M.verdi); });
      g.spot(4, -8.6, GRAVE[5]!); g.spot(4, -6.6, DARK, true); g.wire([[-1, -8], [-2, -4], [-1, -1]], M.weed, 3); g.wire([[1, -11], [2, -7]], M.weed, 3);
    });
  },
  // The Headsman
  cleaver: () => fig((g) => {
    g.limb([[-14, 0, 1.6], [-3, 0, 1.4]], M.wood); g.ball(-14.4, 0, 2, 2, M.iron); g.spot(-11, 0, M.brass.c[4]!, true); g.spot(-7, 0, M.brass.c[4]!, true);
    g.poly([[-3, -8.4], [10, -9], [11.4, -4], [11, 5], [6, 6.6], [-3, 6]], M.iron, { round: 0, n: [-0.2, -0.6] }); g.poly([[-3, 2.6], [11.2, 1.6], [11, 5], [6, 6.6], [-3, 6]], M.steel, { round: 0, n: [0, 0.2], bias: 0.6 });
    g.ball(7, -5.4, 1.7, 1.7, M.iron, { bias: -9 }); g.carve([[-2, -6], [4, -6.6]], -1); g.carve([[1, 5.6], [2, 3]], -2, 0); g.carve([[7, 6], [7, 4]], -2, 0);
    for (const [x, y] of [[2, 1], [3, 1], [4, 2], [3, 2], [3, 3], [8, 0], [9, 1], [8, 1], [9, 2], [9, 3], [5, 3]] as const) g.spot(x, y, hex(y > 2 ? '#7c1220' : '#b0202c'), true);
  }),
  head: (f) => fig((g) => {
    const o = [0, 1.4, 2.8, 1.4][f]!;
    g.limb([[-2, 5 + o, 2.2], [3, 5.6 + o, 2]], M.skin, { bias: -0.4 }); g.poly([[-3, 2], [6, 2], [5, 5 + o], [-2, 5 + o]], M.raw, { round: 1, bias: -1.4 });
    g.one(() => { g.ball(0, -1.4, 5.8, 5.6, M.skin); g.ball(3.4, 0.4, 3.4, 2.6, M.skin); }); g.limb([[4.8, -1, 1], [6.8, 0.6, 1.2]], M.skin, { bias: 0.6 });
    g.cloth([[-4, -6.6], [-7, -2], [-8, 4]], [[4, -7], [1, -4], [-3, 1]], M.hide, { folds: 3, torn: 0.9, phase: f });
    for (const x of [1, 4]) { g.spot(x, -2, DARK); g.spot(x + 1, -2, DARK); g.spot(x + 1, -1, DARK); g.spot(x, -1, hex('#ff5a3a')); }
    for (let i = 0; i < 4; i++) { g.spot(-1 + i * 2, 2.4, M.bone.c[5]!); g.spot(-1 + i * 2, 4 + o, M.bone.c[4]!); }
  }),
  // The Widow of Rime
  flake: (f) => fig((g) => {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, [x, y] = at(a, 6.6); g.limb([[0, 0, 1.2], [x, y, 0.5]], M.frost); for (const s of [-1, 1]) { const [u, v] = at(a, 3.4), [p, q] = at(a + s * 0.62, 5.6); g.wire([[u, v], [p, q]], M.frost, 4); } }
    g.ball(0, 0, 1.8, 1.8, M.ice); g.spot(-1, -1, WHITE); if (f % 2) g.spot(...at(f, 5), WHITE);
  }),
  lance: (f) => streaks(fig((g) => {
    g.poly([[-17, -1], [-9, -3.6], [6, -2.6], [18.5, 0], [6, 0.4], [-14, 0.6]], M.ice, { round: 0, n: [-0.3, -0.8] }); g.poly([[-17, 1], [-14, 0.2], [6, 0.2], [18.5, 0], [6, 2.6], [-8, 3.4]], M.ice, { round: 0, n: [0.3, 0.1] });
    g.carve([[-14, 0], [16, 0]], 2, 0); g.carve([[-9, -3], [-5, 0], [-8, 3]], -1, 0); g.carve([[2, -3], [5, 0], [3, 2]], -1, 0);
    for (const [x, y, u, v] of [[-13, -2, -17, -5], [-8, 2.6, -13, 5.4]] as const) g.limb([[x, y, 1.4], [u, v, 0.4]], M.ice);
    g.spot(-4 + f * 4, -2, WHITE, true); g.spot(-3 + f * 4, -2, WHITE, true);
  }), COLD.slice(3), f, -18, [-3, 3], 4),
  snowball: () => fig((g) => {
    for (const [a, l] of [[-0.6, 9.4], [1.1, 9], [2.5, 9.6], [3.9, 8.8]] as const) g.limb([p3(at(a, 5), 1.7), p3(at(a, l), 0.4)], M.ice);
    g.ball(0, 0, 7, 6.8, M.frost); g.ball(-2.4, 2.4, 2.4, 1.8, M.frost, { bias: -0.5 }); g.ball(2.6, -2, 2, 1.5, M.frost, { bias: 0.4 });
    g.wire([[1, 3], [5, 6], [6, 9]], M.wood, 2); g.wire([[5, 6], [8, 6]], M.wood, 2); for (const [x, y] of [[-2, -2], [2, 1]] as const) { g.spot(x, y, COLD[1]!); g.spot(x + 1, y, COLD[1]!); }
  }),
  // The Forgotten Guardian
  firewheel: (f) => {
    const img = fig((g) => {
      for (let i = 0; i < 6; i++) g.limb([[0, 0, 1.6], p3(at((i / 6) * TAU, 8), 1.2)], M.iron);
      g.one(() => { for (let i = 0; i < 24; i++) g.limb([p3(at((i / 24) * TAU, 8.4), 1.6), p3(at(((i + 1) / 24) * TAU, 8.4), 1.6)], M.iron); });
      for (let i = 0; i < 6; i++) { g.limb([p3(at(((i + 0.5) / 6) * TAU, 9), 1.5), p3(at(((i + 0.62) / 6) * TAU, 13), 0.4)], M.steel); g.spot(...at((i / 6) * TAU, 8.4), FIRE[5]!); }
      g.gem(0, 0, 2, M.ruby, M.brass);
    });
    const h = new Heat();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + f * 0.18; h.limb([p3(at(a, 8), 3.4), p3(at(a - 0.5, 12), 2.2), p3(at(a - 0.95, 15.6), 0.4)]); }
    h.blob(0, 0, 7, 0.8);
    return lit(img, h, FIRE, { grain: 0.34, seed: f, size: 3 });
  },
  shieldshard: (f) => lit(fig((g) => {
    g.poly([[-6, 2], [-3, -5], [4, -5.6], [7, -2], [3, 0], [4, 4], [-1, 6]], M.iron, { round: 1.4 }); g.limb([[-3.4, -5, 1.2], [4, -5.6, 1.2], [7, -2.4, 1]], M.brass);
    g.carve([[-4, 1], [1, -2], [4, 3]]); for (const [x, y] of [[-1, -4], [3, -5]] as const) g.spot(x, y, M.brass.c[5]!, true); g.gem(-1, 0.4, 1.3, M.ruby);
  }), new Heat().limb([[-5, 3, 2.4], [0, 6, 2.6], [4, 3, 2.2]]), FIRE, { grain: 0.3, seed: f, size: 3 }),
  // The Bone Colossus
  beastskull: () => fig((g) => {
    for (const s of [-1, 1]) g.limb([[s * 5, -4, 2], [s * 9.6, -6, 1.5], [s * 11, -10.6, 1], [s * 8.6, -13, 0.4]], M.wood, { smooth: true });
    g.one(() => { g.ball(0, -1.4, 7, 5.6, M.bone); g.ball(0, 4, 4, 4.4, M.bone); });
    for (const s of [-1, 1]) { g.ball(s * 3.4, -0.8, 2, 1.8, M.bone, { bias: -9 }); g.spot(s * 3.4, -0.6, GRAVE[4]!); g.spot(s * 1.2, 4.4, DARK); g.limb([[s * 2.4, 7, 1], [s * 2.8, 9.6, 0.4]], M.bone); }
    g.carve([[0, -6], [1, -3], [-1, 0]], -1.4); g.carve([[-3, 7], [3, 7]], -2, 0);
  }),
  femur: () => fig((g) => {
    g.one(() => { g.limb([[-8, 0.6, 2.2], [0, 0, 1.7], [8, -0.6, 2.2]], M.old, { smooth: true }); for (const [x, y, r] of [[-9.4, -1.6, 2.5], [-9, 2.8, 2.3], [9.4, -2.8, 2.4], [9.6, 1.6, 2.6]] as const) g.ball(x, y, r, r, M.old); });
    g.carve([[-4, -1], [1, -1]], 1, 0); g.carve([[2, 1], [4, -1], [5, 1]]); for (const x of [-5, -3, -1]) g.carve([[x, 2], [x + 1, 0]], -1, 0);
  }),
  // The Briar Maw
  seed: (f) => fig((g) => {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; g.limb([p3(at(a, 3), 1.2), p3(at(a + 0.24, 7.4), 0.4)], M.hide); }
    g.ball(0, 0, 4, 4.8, mat('chitin', '#1c0a18 #481830 #86284a #c84060 #ff9080 #ffe0c0')); g.carve([[-1, -4], [-2, 0], [-1, 4]]); g.carve([[2, -4], [3, 0], [2, 4]]);
    for (const y of [-2, -1, 0, 1]) g.spot(0.5, y, hex(f % 2 ? '#ffe27a' : '#ffb04a')); g.spot(0.5, 0, DARK);
  }),
  spore: (f) => {
    const puff = f % 2 ? 0.5 : 0;
    const img = fig((g) => {
      const m = mat('flesh', '#2a0f28 #5a2448 #8f3a5e #c4617a #eca08e #ffe0b0');
      g.ball(0, 0, 7.6 + puff, 7 + puff, m); for (const [x, y, r] of [[-3, -2, 2], [2.6, -3, 1.6], [3, 2, 2.2], [-2.4, 3, 1.7], [0, -0.4, 1.3]] as const) { g.ball(x, y, r, r * 0.9, m, { bias: 0.6 }); g.spot(x, y, DARK); g.spot(x + 1, y, hex('#a6e04a')); }
      for (const q of [-3, 0, 3]) g.wire([[q, 6], [q + sin(f * 1.57 + q) * 1.6, 10], [q - sin(f * 1.57 + q) * 1.6, 13]], m, 3);
    });
    for (let i = 0; i < 8; i++) { const [x, y] = at(i * 0.8 + f * 0.3, 10 + ((i * 3 + f) % 4)); img.put(24 + round(x), 24 + round(y), hex(i % 2 ? '#d6ff7a' : '#8bbf2c')); }
    return img;
  },
  // The Cinder Wyrm
  ashsnake: (f) => {
    const w = (x: number): number => sin(x * 0.42 - f * 1.57) * 3.2 * min(1, (10 - x) / 10 + 0.3), P: Pt3[] = [];
    for (let i = 0; i <= 9; i++) { const x = -16 + i * 2.7; P.push([x, w(x), 0.5 + i * 0.26]); }
    return fig((g) => {
      const y = w(9);
      g.limb(P, M.ash, { smooth: true, bias: 0.8 });
      // The fire it is the ash of, showing all along the belly and between the scales.
      for (let x = -15; x < 9; x++) { const r = 0.5 + ((x + 16) / 2.7) * 0.26; g.spot(x, w(x) + r * 0.7, FIRE[(x + f * 2) & 3 ? 4 : 6]!, true); if ((x + 20) % 4 === 0) { g.spot(x, w(x), FIRE[3]!, true); g.spot(x, w(x) - r - 0.6, M.ash.c[5]!); } }
      g.limb([[9, y + 1.6, 1.8], [14, y + 3.4, 0.9]], M.ash, { bias: -0.6 }); g.limb([[11, y + 1.4, 1], [14, y + 1.4, 0.4]], M.ember);
      g.limb([[8, y, 3], [12, y - 1, 2.2], [15.4, y - 0.4, 1.1]], M.ash); g.limb([[8, y - 2, 1], [4, y - 5, 0.4]], M.bone); g.spot(11, y - 1.6, FIRE[6]!); g.spot(14, y + 1, WHITE);
    });
  },
  magma: (f) => fig((g) => {
    g.poly([[-6, -1], [-3, -5.6], [3, -5.4], [6.4, -1], [4, 5], [-2, 6], [-5.6, 3]], M.ash, { round: 3 });
    for (const [i, l] of ([[[-5, -1], [-2, 0], [0, -3], [3, -5]], [[-2, 0], [-1, 3], [-2, 5]], [[0, -3], [2, 0], [5, 1]], [[2, 0], [3, 4]]] as Pt[][]).entries()) for (let q = 1; q < l.length; q++) { const [a, b] = [l[q - 1]!, l[q]!]; for (let u = 0; u <= 1; u += 0.2) g.spot(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, FIRE[3 + ((i + q + f) % 3)]!, true); }
    g.spot(0, -3, FIRE[6]!); g.spot(2, 0, FIRE[6]!); g.spot(-2, 0, FIRE[6]!);
  }),
  // Maera
  note: (f) => {
    const y = f % 2 ? -0.6 : 0.4, s = sin(f * 1.57);
    return fig((g) => {
      g.limb([[1.6, 3 + y, 0.9], [1.6, -7 + y, 0.9]], M.gold); g.limb([[1.6, -7 + y, 1.1], [5, -5 + y, 1], [6.6, -1 + y, 0.4]], M.gold, { smooth: true }); g.ball(-1, 4 + y, 3.4, 2.6, M.gold, { rot: -0.4 }); g.spot(-1, 4 + y, DARK); g.spot(0, 4 + y, DARK);
      g.wire([[-3, 5 + y], [-7, 5 + s * 2], [-10, 3 - s * 2]], M.silk, 4); g.spot(4, -9 + y, WHITE);
    });
  },
  bubble: (f) => {
    const img = new Pixmap(48, 48), c = ramp('#0e3a3c #2c6e68 #88dfb3 #eafff4'), w = f % 2 ? 0.4 : 0;
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = hypot(x / (7.6 + w), y / (7.6 - w)); if (d > 1.02) continue; const lit0 = -x - y; if (d > 0.88) img.put(24 + x, 24 + y, c[lit0 > 6 ? 3 : lit0 > -5 ? 2 : 1]!); else if (d > 0.72 && lit0 < -5) img.put(24 + x, 24 + y, c[0]!); }
    const shell = fig((g) => { g.limb([[2.4, 2.4, 1], [0, 1, 2], [-1.6, -2, 1.4], [0.6, -3.4, 0.8]], M.silk, { smooth: true }); g.carve([[-1, 2], [1, -1]]); });
    img.blit(shell, 0, 0); for (const [x, y] of [[-5, -4], [-4, -5], [-3, -5], [-5, -3]] as const) img.put(24 + x, 24 + y, WHITE); return img;
  },
  ripple: (f) => fig((g) => { const m = fluid('#0e3436 #1f6a66 #58b8a0 #b0f0d0 #f2fff0'); g.limb([[0, 1.4, 3.6], [0.4 * (f % 2), -2, 2], [0, -6, 0.5]], m, { smooth: true }); g.spot(-1, 0, WHITE); g.spot(-1, 1, WHITE); for (const s of [-1, 1]) g.spot(s * (5 + (f % 2)), 2 - f % 2, m.c[3]!); }),
  // The Eyeless Sun
  feather: (f) => lit(fig((g) => {
    const m = mat('cloth', '#3a0d18 #7a1c22 #b84a28 #ec8a34 #ffcf5c #fff8c0');
    g.poly([[-6, 0], [-2, -4], [6, -3], [10, 0]], m, { round: 1.6 }); g.poly([[-6, 0], [-1, 3.6], [6, 2.6], [10, 0]], m, { round: 1.6, bias: -0.7 }); for (const x of [-2, 1, 4]) { g.carve([[x, 0], [x - 2, -4]], -1.2, 0); g.carve([[x, 0], [x - 2, 4]], -1.2, 0); }
    g.wire([[-11, 0], [9, 0]], M.gold, 5); g.ball(3, 0, 2, 1.6, M.bone); g.spot(3, 0, DARK); g.spot(4, 0, DARK);
  }), new Heat().limb([[0, 0, 3.6], [-8, sin(f * 1.57) * 1.4, 2.4], [-14, -sin(f * 1.57) * 2, 0.4]]), FIRE, { grain: 0.32, size: 3, seed: f }),
  halo: (f) => fig((g) => {
    const seg = (i: number): Pt3 => [cos((i / 40) * TAU) * 13, sin((i / 40) * TAU) * 4, 1.3];
    const spike = (i: number): void => { const a = (i / 12) * TAU + f * 0.13, x = cos(a), y = sin(a); g.limb([[x * 13, y * 4, 1], [x * 17, y * 6 - 1.4, 0.4]], M.gold); };
    for (let i = 0; i < 12; i++) if (sin((i / 12) * TAU + f * 0.13) < 0) spike(i);
    g.shade = -1; g.one(() => { for (let i = 20; i < 40; i++) g.limb([seg(i), seg(i + 1)], M.gold); }); g.shade = 0;
    for (let i = 0; i < 12; i++) if (sin((i / 12) * TAU + f * 0.13) >= 0) spike(i);
    g.one(() => { for (let i = 0; i < 20; i++) g.limb([seg(i), seg(i + 1)], M.gold); });
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * PI + f * 0.13; g.spot(cos(a) * 13, sin(a) * 4, hex('#c8322c')); }
  }),
  // The Drowned Bride
  bouquet: () => fig((g) => {
    for (const x of [-3, -1, 1, 3]) g.wire([[x * 1.2, 0], [x * 0.3, 5], [x * 0.9, 11]], M.weed, 3); g.limb([[-2, 5, 1.2], [2, 5, 1.2]], M.silk); g.wire([[2, 5], [5, 8], [4, 12]], M.silk, 3);
    for (const [x, y, r] of [[-5, -2, 0], [5, -3, 1], [0, -6, 0], [-1, 0, 1], [4, 1, 0]] as const) { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + r; g.limb([[x, y, 1.4], p3(at(a, 3.4, x, y), 0.7)], M.silk, { bias: 0.3 }); } g.spot(x, y, hex('#58f0d8')); g.spot(x + 1, y, hex('#1f7d78')); }
  }),
  lungbubble: (f) => {
    const img = fig((g) => { g.ball(0, 0, 4.4, 5, M.dead); for (const s of [-1, 1]) { g.spot(s * 2, -1, DARK); g.spot(s * 2, 0, DARK); } g.ball(0, 2.8, 1, 1 + (f % 2) * 0.6, M.dead, { bias: -9 }); g.wire([[-3, -4], [-6, -3], [-5, 0]], M.weed, 3); }, { line: false });
    const c = ramp('#0a2a34 #1d6a72 #58f0d8 #f0fffc');
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const d = hypot(x, y) / 7.8, L = -x - y; if (d <= 1.02 && d > 0.87) img.put(24 + x, 24 + y, c[L > 6 ? 3 : L > -6 ? 2 : 1]!); else if (d <= 0.87 && !img.get(24 + x, 24 + y)) img.put(24 + x, 24 + y, hex('#0c2129')); }
    for (const [x, y] of [[-4, -5], [-3, -5], [-5, -4]] as const) img.put(24 + x, 24 + y, WHITE); return img;
  },
  // The Gallows King
  noose: (f) => fig((g) => {
    const s = sin(f * 1.57) * 0.8, ring: Pt3[] = []; for (let i = 0; i <= 14; i++) ring.push([s + cos((i / 14) * TAU - PI / 2) * 6.6, 3 + sin((i / 14) * TAU - PI / 2) * 7.4, 1.5]);
    rope(g, ring); rope(g, [[0, -23, 1.3], [0, -12, 1.4]]); g.limb([[0, -13, 2.4], [0, -5, 2.6]], M.rope); for (let i = 0; i < 5; i++) g.carve([[-3, -12 + i * 2], [3, -13 + i * 2]], -1.6, 0); g.wire([[2, -6], [4, -3], [3, 0]], M.rope, 3);
  }),
  carrioncrow: (f) => {
    const u = [-9, -2, 7, 1][f]!, crow = mat('chitin', '#0d0a1a #251f3e #453a6a #6f62a0 #a79ad4 #e8dcff');
    return fig((g) => {
      g.shade = -1; g.poly([[-2, -1], [2, -1], [0, u * 0.8], [-6, u * 0.9 + 1]], crow, { round: 1.4 }); g.shade = 0; g.limb([[-4, 0, 1.6], [-10, 1.4, 1.2], [-13, 1, 0.5]], crow);
      g.limb([[-4, 0, 2.2], [2, 0, 2.8], [6, -2, 2]], crow, { smooth: true }); g.poly([[-3, -1], [3, -1], [1, u], [-3, u + 1.4], [-8, u * 0.8 + 2]], crow, { round: 1.6, bias: 0.5 }); for (const x of [-4, -1]) g.carve([[x + 3, -1], [x - 1, u]], -1.2, 0);
      g.ball(7, -3, 2.2, 2, crow); g.limb([[8.6, -2.6, 1], [12.4, -1.6, 0.5]], M.brass); g.spot(7.4, -3.6, hex('#ff7a3a'));
    });
  },
  nail: () => fig((g) => { g.limb([[-7, 0, 1.6], [2, 0, 1.3], [10, 0.4, 0.4]], M.iron); g.limb([[-8, -3.4, 1.2], [-8, 3.4, 1.2]], M.iron); g.carve([[-6, 0], [4, 0]], 1, 0); for (const [x, y] of [[5, 0], [6, 0], [7, 0], [8, 0], [6, 1], [4, 1]] as const) g.spot(x, y, hex(y ? '#7c1220' : '#c8283a'), true); }),
  // Sorenna
  moon: (f) => {
    const m = mat('bone', '#1c2150 #3b4a94 #6d86cc #a8c4f0 #dcecff #ffffff');
    return fig((g) => {
      g.ball(0, 0, 7.4, 7.4, m); for (const [x, y, r] of [[2.4, -2, 1.7], [-2.4, 1.6, 2], [3, 3, 1.2], [-1.6, -4, 1.1]] as const) { g.ball(x, y, r, r * 0.86, m, { bias: -1.6 }); g.carve([[x - r, y + r * 0.8], [x + r, y + r * 0.8]], 1, 0); }
      const [x, y] = at(f * 1.57 + 0.4, 10.6); g.spot(x, y, WHITE); g.spot(x - 1, y, m.c[3]!); g.spot(x + 1, y, m.c[3]!); g.spot(x, y - 1, m.c[3]!); g.spot(x, y + 1, m.c[3]!);
    });
  },
  starspark: (f) => { const img = new Pixmap(48, 48), c = ramp('#1c2150 #3b4a94 #7a94dc #b9d4ff #e6f2ff #ffffff'); for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const k = 1 - (Math.sqrt(abs(x)) + Math.sqrt(abs(y))) / (f % 2 ? 2.6 : 2.8), q = 1 - (abs(x) + abs(y)) / 3.6, v = max(k * 2, q); if (v > 0) img.put(24 + x, 24 + y, c[min(5, floor(v * 6) + 1)]!); } return img; },
  // The Choir of Glass: each frame a pane of another colour, in its broken lead.
  glass: (f) => fig((g) => {
    const m = mat('gem', ['#2a0c34 #6a2080 #b04ad0 #e8a0ff #fff0ff', '#0c1c44 #1f4fa8 #3c8ae8 #a0d4ff #f0faff', '#3c1c08 #8f5416 #dc9630 #ffd884 #fffbe8', '#06302a #127060 #2cb890 #96f4cc #f0fff8'][f]!);
    g.poly([[-6, -6], [3, -7], [6, -2], [0, 8]], m, { round: 0, n: [-0.4, -0.75] }); g.poly([[-1, -2], [6, -2], [0, 8]], m, { round: 0, n: [0.4, 0.6] });
    g.wire([[-6, -6], [3, -7], [6, -2]], M.iron, 3); g.wire([[-1, -2], [6, -2]], M.iron, 2); g.wire([[-4, -5], [-1, -1], [0, 4]], m, 4); g.spot(-3, -4, WHITE);
  }),
  // The Marrow Queen
  ribspear: () => fig((g) => { g.limb([[-13, 4, 1.8], [-6, -1.6, 1.7], [2, -2.6, 1.5], [9, 0, 1], [14, 3, 0.4]], M.bone, { smooth: true }); g.carve([[-10, 2], [-4, -2], [4, -2]], 1, 0); g.ball(-13, 4.4, 2.2, 2, M.bone); g.spot(-13, 4, hex('#c83448')); for (const [x, y] of [[9, 0], [10, 0], [11, 1], [12, 2], [10, 1], [8, 0]] as const) g.spot(x, y, hex(y ? '#7c1220' : '#d8384a'), true); }),
  petal: () => fig((g) => { g.poly([[-6, 1], [-2, -3.4], [4, -3], [6.4, 0], [3, 3], [-3, 3.4]], M.raw, { round: 2 }); g.carve([[-5, 1], [0, 0], [5, 0]], 1, 0); g.carve([[-1, 0], [2, -2]], 1, 0); g.carve([[-1, 0], [1, 2]], -1, 0); g.wire([[4, -3], [6, 0], [3, 3]], M.bone, 5); }),
  brood: (f) => fig((g) => {
    const s = f % 2 ? 1.6 : -1;
    for (const [x, o] of [[-3, 1], [0, -1], [3, 1]] as const) { g.wire([[x, 0], [x - 4 + s * o, -3], [x - 5 + s * o * 1.6, 6]], M.old, 2); g.wire([[x + 1, 1], [x + 4 - s * o, -2], [x + 5 - s * o * 1.6, 6]], M.bone, 4); }
    g.ball(-4, -0.6, 4.4, 3.8, M.raw); g.carve([[-7, -1], [-1, -3]], -1.4, 0); g.carve([[-7, 1], [-1, 1]], -1.4, 0); skull(g, 4, -1.4, 3.6, M.bone, hex('#ff4d6a'), s > 0 ? 1 : 0);
  }),
  // The Devoured God
  madeye: (f) => fig((g) => {
    for (const [a, l] of [[2.3, 14], [2.85, 16], [3.4, 15], [3.95, 13]] as const) { const w = sin(f * 1.57 + a * 3) * 2; g.limb([p3(at(a, 5), 1.4), p3(at(a, l * 0.7, 0, w), 1), p3(at(a, l, 0, -w), 0.4)], M.raw, { smooth: true }); }
    g.ball(0, 0, 7, 7, mat('flesh', '#4a2438 #8a5a68 #c8a8a0 #ece0cc #fffaf0')); for (const l of [[[-6, -2], [-3, -3], [-1, -5]], [[-6, 2], [-3, 3], [-2, 5]], [[-3, -3], [-2, -1]]] as Pt[][]) for (let i = 1; i < l.length; i++) for (let u = 0; u <= 1; u += 0.34) g.spot(l[i - 1]![0] + (l[i]![0] - l[i - 1]![0]) * u, l[i - 1]![1] + (l[i]![1] - l[i - 1]![1]) * u, hex('#c83048'), true);
    const x = [1.4, 2.2, 1.4, 0.8][f]!, y = [0, 0.8, 0, -0.8][f]!; g.ball(x, y, 3.8, 3.8, M.amethyst, { bias: 0.4 }); g.ball(x, y, 2.2, 2.8, mat('gem', '#50104a #c02a90 #ff6ad0 #ffc4ec #ffffff')); for (let q = -2; q <= 2; q++) g.spot(x, y + q, DARK); g.spot(x - 2, y - 3, WHITE); g.spot(x - 1, y - 3, WHITE);
  }),
  debris: () => fig((g) => { g.poly([[-6, -3], [0, -6], [6, -3], [5, 3], [-1, 5.6], [-6, 2]], mat('bone', '#120c1c #2b1c38 #4a3458 #75587e #a88cac #dcc8dc'), { round: 2 }); g.limb([[-5, -2.6, 1.2], [0, -4.6, 1.2], [5.4, -2.6, 1.1]], M.gold); g.carve([[-3, 0], [0, 2], [3, 0], [4, 2]]); g.spot(0, 2, hex('#ffc45c'), true); g.spot(1, 1, hex('#ff8a4a'), true); g.limb([[4, 3, 0.9], [8, 6, 0.4]], M.bone); }),
  // The Screaming Cricket
  mucus: gob(fluid('#3c4416 #7a8630 #b8c45c #e8ee9c #fffff0'), 5, (g) => { g.ball(-2, 1.4, 1.2, 1.2, fluid('#7a8630 #b8c45c #e8ee9c #fffff0')); g.ball(2, 2, 0.9, 0.9, fluid('#7a8630 #b8c45c #e8ee9c #fffff0')); }),
  nymph: (f) => fig((g) => {
    const k = [0, 2.4, 4, 1.6][f]!;
    g.shade = -1; g.limb([[-1, 0, 1.4], [-6, -5 + k, 1.2], [-9, 3, 0.6]], M.hop); g.shade = 0;
    g.limb([[-8, 0, 1.4], [-2, 0, 2.8], [4, -1, 2.4]], M.hop, { smooth: true, bias: 0.8 }); for (const x of [-6, -4, -2]) g.carve([[x, -3], [x + 1, 3]]); g.limb([[-1, 0.6, 1.8], [-7, -6 + k, 1.4], [-11, 4, 0.7], [-14, 4.4, 0.4]], M.hop, { bias: 1 });
    g.wire([[1, 2], [3, 6]], M.hop, 3); g.wire([[4, 1], [7, 5]], M.hop, 3); g.ball(6, -1.6, 3, 2.8, M.hop, { bias: 0.9 }); g.spot(7, -2.6, hex('#d8ff7a')); g.spot(8, -2.6, hex('#fcffe0')); g.limb([[7, 1, 1], [9, 2 + (f % 2), 0.5]], M.bone); g.wire([[7, -4], [10, -9], [14, -10]], M.hop, 4); g.wire([[6, -4], [6, -10], [9, -13]], M.hop, 3);
  }),
  screamring: (f) => {
    const img = new Pixmap(48, 48), c = ramp('#2c3a0e #5c7420 #9cc040 #d8ff7a #f8ffd8');
    for (const [r, wide, a] of [[4, 1.8, 1], [9 + (f % 2), 2.8, 0.98], [13.6 - (f % 2), 1.8, 0.7]] as const)
      for (let y = -14; y <= 14; y++) for (let x = -8; x <= 14; x++) { const g = Math.atan2(y, x + 4), d = hypot(x + 4, y), v = 1 - abs(g) / a, w = wide * Math.sqrt(max(0, v)), u = (r - d) / w; if (v > 0 && u >= 0 && u < 1 && !(v < 0.4 && hash(round(g * 9), f, wide * 10) < 0.35)) img.put(24 + x, 24 + y, c[u < 0.34 ? 4 : u < 0.68 ? 3 : v > 0.5 ? 2 : 1]!); }
    return img;
  },
  // The Widow of Hooks
  venomdrop: gob(fluid('#142404 #3f6a14 #7cb82c #c4f46a #f8ffd8'), 4),
  spiderling: (f) => fig((g) => {
    const s = sin(f * 1.57) * 1.8;
    const legs = (sh: number, o: number): void => { g.shade = sh; for (let i = 0; i < 4; i++) { if (sh ? i % 2 : 0) continue; const x = -0.6 + i * 1.3, r = (i - 1.5) * 4 + (i % 2 ? s : -s) * o; g.wire([[x, 0], [x + r * 0.7, -5.4 + abs(i - 1.5) * 1.4], [x + r * 1.1 + (i < 2 ? -3 : 3), 5]], M.dusk, sh ? 1 : 4); } g.shade = 0; };
    legs(-1, -1); g.ball(-6, -2.6, 5.4, 4.6, M.dusk); g.ball(1.6, -1, 3, 2.6, M.dusk); for (const [x, y] of [[-8, -5], [-7, -4], [-6, -4], [-5, -5], [-7, -3], [-6, -2], [-7, -1], [-6, -1]] as const) g.spot(x, y, hex('#e8465a'), true);
    legs(0, 1); for (const [x, y] of [[4, -2], [3, -1], [5, 0]] as const) g.spot(x, y, hex('#ff5a5a')); g.limb([[4.4, 1.4, 0.8], [5.6, 3.6, 0.4]], M.bone);
  }),
  // The Maggot Bishop
  bilegob: gob(fluid('#2a3408 #6a7a1e #aab84a #e4ec96 #fffff0'), 6, (g, f) => { for (const [x, y, a] of [[-2, 1, 0.4], [2, 3, -0.6], [-5, -1, 1]] as const) { const [u, v] = at(a + (f % 2) * 0.4, 2.6, x, y); g.limb([[x, y, 1.1], [u, v, 0.9]], M.grub); } }),
  censer: (f) => {
    const img = fig((g) => {
      for (const x of [-7, 0, 7]) for (let i = 0; i < 6; i++) g.spot(x * (1 - i / 6), -9 - i * 2, M.brass.c[i % 2 ? 4 : 2]!);
      g.one(() => { g.ball(0, 2, 11, 9.6, M.brass); }); g.limb([[-10.6, 1, 1.4], [0, 3.4, 1.6], [10.6, 1, 1.4]], M.brass, { smooth: true, bias: 0.6 }); g.poly([[-7, -5], [-4, -11], [4, -11], [7, -5]], M.brass, { round: 2 }); g.ball(0, -12, 2, 2, M.brass); g.limb([[-3, 11, 1.4], [3, 11, 1.4]], M.brass); g.limb([[0, 12, 1.2], [0, 15, 0.5]], M.brass);
      for (const x of [-7, -2.4, 2.4, 7]) { g.ball(x, 6.4, 1.4, 1.9, M.brass, { bias: -9 }); g.spot(x, 7, hex(f % 2 ? '#d8f07a' : '#a6c84a')); } for (const x of [-5, -1.6, 1.6, 5]) { for (const y of [-2, -1]) g.spot(x, y, DARK); g.spot(x, -1, hex('#a6c84a')); } for (const x of [-3, 0, 3]) g.carve([[x, -10], [x * 1.6, -6]]);
    });
    const h = new Heat(); for (const s of [-1, 1]) h.limb([[s * 6, -6, 3], [s * 9, -12, 3.4], [s * 6 + sin(f * 1.57) * 3, -18, 2.6], [s * 8 + sin(f * 1.57 + 1) * 3, -23, 0.6]]);
    return lit(img, h, ramp('#1e2608 #3f4e14 #6a7e24 #9cb040'), { grain: 0.4, eat: 0.2, rise: f * 5, seed: 5 });
  },
  locust: (f) => fig((g) => { const u = f % 2 ? -5 : 3; g.poly([[1, -1], [-2, u], [-8, u * 0.7], [-3, 0]], M.silk, { round: 0 }); g.carve([[0, -1], [-6, u * 0.8]], -1.4, 0); g.limb([[-6, 0.6, 1], [0, 0, 1.9], [4, -0.4, 1.8]], M.olive, { smooth: true }); for (const x of [-4, -2, 0]) g.carve([[x, -2], [x, 2]]); g.wire([[0, 1], [-4, -2], [-6, 4]], M.olive, 3); g.spot(5, -1, hex('#ff8a4a')); g.wire([[5, -2], [9, -5]], M.olive, 4); g.spot(6, 1, M.bone.c[5]!); }),
  fatgrub: (f) => {
    const P = (i: number): Pt => [-9 + i * 4.2, 1 - max(0, sin(f * 1.57 - i * 0.9)) * 3.4];
    return fig((g) => {
      for (let i = 0; i < 5; i++) { const [x, y] = P(i); g.ball(x, y, 4.2 - abs(i - 2) * 0.35, 5.4 - abs(i - 2.4) * 0.6, M.grub); g.spot(x, y + 1.4, M.grub.c[0]!, true); g.limb([[x + 1, y + 4.6, 0.9], [x + 1, y + 6.4, 0.5]], M.grub, { bias: -1 }); g.carve([[x - 1, y - 4], [x + 1, y - 3]], 1, 0); }
      const [x, y] = P(5); g.ball(x - 1.4, y, 2.9, 3, M.shell); g.ball(x - 0.2, y + 0.8, 1.7, 1.7, M.raw, { bias: -2 }); for (const a of [-1.2, 0, 1.2]) g.limb([p3(at(a, 1.6, x, y + 0.6), 0.8), p3(at(a, 3.4, x, y + 0.6), 0.4)], M.bone); g.spot(x - 2, y - 2, DARK);
    });
  },
  // The Lord of Flies
  littlefly: (f) => fig((g) => { for (const s of [-1, 1]) { const u = f % 2 ? -4 : 1.6; g.poly([[s * 0.4, -1], [s * 3, u - 1.4], [s * 5.4, u], [s * 2.4, 0.6]], M.silk, { round: 0 }); } g.ball(0, 0.6, 2.2, 2.4, M.tar); g.ball(0.6, -1.4, 1.6, 1.4, M.dusk); g.spot(0, -2, hex('#ff5a2a')); g.spot(1, -2, hex('#ff8a4a')); }),
  offal: () => fig((g) => {
    g.limb([[-6, 3, 1.6], [-8, -2, 1.7], [-3, -5, 1.8], [2, -4, 1.7], [0, 0, 1.6]], M.raw, { smooth: true, bias: 0.4 }); g.ball(1, 1, 5, 4.4, M.raw); g.limb([[3, 2, 1.8], [7, -1, 1.7], [5, -5, 1.4]], M.raw, { smooth: true, bias: 0.6 }); g.limb([[1, 4, 1.2], [8, 7, 1]], M.bone); g.ball(8.6, 7, 1.7, 1.5, M.bone); g.carve([[-2, 0], [1, 3]], -1.4, 0); g.carve([[0, -1], [3, 0]], 1, 0); g.spot(0, 0, hex('#ffe0d0'));
  }),
  eggsac: (f) => fig((g) => { g.ball(0, 0, 5.8, 7.2, M.grub, { bias: -1.2 }); for (const [x, y, r] of [[-2.6, -3.4, 1.8], [2, -3.8, 1.6], [0, -0.2, 2.1], [-3, 1.8, 1.7], [3.2, 0.8, 1.7], [0.6, 4, 1.9], [-1.6, 5.4, 1.1]] as const) { g.ball(x, y, r, r, M.grub, { bias: 0.8 }); g.spot(x + (f % 2 ? 0 : 0.6), y + 0.4, DARK); } g.wire([[0, -7], [-1, -10], [1, -13]], M.silk, 3); }),
  spittle: gob(fluid('#2c1408 #6a3a12 #b87424 #f0b850 #fff2c0'), 4),
  // The Thousand-Legged King
  legspear: () => fig((g) => { g.limb([[-13, 4, 2], [-6, -2, 1.9]], M.shell); g.limb([[-6, -2, 2], [4, -1, 1.5]], M.shell, { bias: 0.4 }); g.limb([[4, -1, 1.6], [15, 2, 0.4]], M.shell, { bias: 0.8 }); g.ball(-6, -2, 2.2, 2.2, M.shell); g.ball(4, -1, 1.8, 1.8, M.shell); for (const [x, y, u, v] of [[-10, 4, -9, 7], [-1, 0, 0, 3], [1, 0, 3, 3]] as const) g.limb([[x, y, 0.8], [u, v, 0.4]], M.shell); g.ball(-13, 4.4, 1.6, 1.6, M.raw); }),
  segment: () => fig((g) => {
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.limb([p3(at(a, 9), 1.5), p3(at(a + 0.2, 13), 1.1), p3(at(a + 0.52, 15.4), 0.4)], M.shell, { bias: -0.6 }); }
    for (let i = 11; i >= 0; i--) { const a = (i / 12) * TAU; g.ball(...at(a, 7.4), 3.3, 3.3, M.shell); } g.ball(0, 0, 5.4, 5.4, M.shell, { bias: -1 }); g.ball(0, 0, 3.4, 3.4, M.raw, { bias: -1 }); for (let i = 0; i < 6; i++) g.limb([p3(at((i / 6) * TAU, 4), 0.9), p3(at((i / 6) * TAU + 0.3, 1.4), 0.4)], M.bone); g.spot(0, 0, DARK);
  }),
  miasma: (f) => {
    const h = new Heat(); h.blob(0, 0, 9); for (let i = 0; i < 9; i++) { const a = i * 0.7 + f * 0.24; h.blob(cos(a) * 9.6, sin(a) * 6, 7.6 - (i % 3) * 1.2); }
    const img = lit(new Pixmap(48, 48), h, ramp('#151c08 #2c3a10 #4c5e1c #728a2c #9cb444'), { grain: 0.4, gain: 1.2, seed: 7 + f, size: 5 });
    for (const [x, y, s] of [[-6, -2, 1], [5, 1, 0]] as const) for (const [u, v] of [[0, 0], [0, 1], [3, 0], [3, 1], [1, 4], [2, 4], [1, 5], [2, 5], ...(s ? [[1, 6], [2, 6]] : [])] as const) img.put(24 + x + u!, 24 + y + v! + (f % 2), hex('#10160a'));
    for (let i = 0; i < 5; i++) img.put(24 + round(cos(i * 2 + f) * 12), 24 + round(sin(i * 3 + f) * 8), hex('#d8f07a')); return img;
  },
  ink: gob(M.tar, 5, (g) => { for (const [x, y] of [[-1, 0], [2, 1], [0, 3]] as const) g.spot(x, y, hex('#ff7a2a')); }),
  // King Aldric
  courtsword: () => fig((g) => { g.limb([[-13, 0, 1.2], [-8, 0, 1.1]], M.red); g.ball(-13.6, 0, 1.7, 1.7, M.gold); blade(g, -7, 13, 2, mat('metal', '#4a3018 #8a6634 #ccb070 #f0e0b0 #fffbe8 #ffffff'), 0.4); g.carve([[-5, 0], [7, 0]], -1.4, 0); g.limb([[-7, -4.4, 0.8], [-6.6, 0, 1.4], [-7, 4.4, 0.8]], M.gold); g.gem(-7, 0, 1, M.ruby); }),
  crownray: (f) => lit(fig((g) => { g.limb([[-3, -3.6, 1.1], [-3, 3.6, 1.1]], M.gold); for (const [y, l] of [[-3.4, 3], [0, 6], [3.4, 3]] as const) g.limb([[-3, y, 1.1], [l, y * 0.8, 0.4]], M.gold); g.spot(-3, 0, hex('#d43248')); g.spot(6, 0, WHITE); }), new Heat().limb([[1, 0, 4.4], [-6, 0, 3], [-12, sin(f * 1.57) * 1.6, 0.4]]), GOLD, { grain: 0.24, size: 3, seed: f }),
  lawblade: (f) => lit(fig((g) => {
    const m = mat('metal', '#4a3018 #8a6634 #ccb070 #f0e0b0 #fffbe8 #ffffff'); g.limb([[-21, 0, 1.5], [-15, 0, 1.4]], M.red); g.ball(-21.4, 0, 2, 2, M.gold); g.poly([[-14, -2.8], [12, -3], [21, 0], [-14, 0]], m, { round: 0, n: [-0.1, -0.7] }); g.poly([[-14, 0], [21, 0], [12, 3], [-14, 2.8]], m, { round: 0, n: [0.2, 0.75] }); g.carve([[-12, 0], [12, 0]], -1.4, 0);
    for (const x of [-9, -4, 1, 6]) { g.spot(x, -1, M.red.c[3]!, true); g.spot(x + 1, 0, M.red.c[3]!, true); g.spot(x + 2, -1, M.red.c[3]!, true); }
    g.limb([[-15, -6.4, 0.8], [-14, -2, 1.6], [-14, 2, 1.6], [-15, 6.4, 0.8]], M.gold); g.gem(-14, 0, 1.3, M.ruby);
  }), new Heat().limb([[16, 0, 4], [0, 0, 5], [-12, 0, 3]], 0.6), GOLD.slice(0, 4), { grain: 0.4, eat: 0.26, seed: f, size: 3 }),
  kingshade: (f) => {
    const t = f * 1.57, s = sin(t) * 5;
    const img = fig((g) => {
      g.dy = -abs(cos(t)) * 1.2;
      g.shade = -1; g.limb([[0, 3, 2], [-s * 0.6, 7, 1.6], [-1 - s, 11, 1.2]], M.gilt); g.shade = 0;
      g.cloth([[0, -8], [-7, -3], [-14, 4 + sin(t) * 2]], [[4, -6], [3, 1], [1, 7]], M.gilt, { folds: 3, phase: t, torn: 0.5, seed: 2, trim: M.red }); g.limb([[2, 3, 2.2], [3 + s * 0.6, 7, 1.7], [2 + s, 11, 1.3]], M.gilt);
      g.limb([[3, -4, 2], [8, -1, 1.5], [11, -2, 1.2]], M.gilt, { bias: 0.4 }); g.ball(4, -9.4, 3, 3.4, M.gilt); g.limb([[4, -6.6, 1.8], [5, -4, 0.6]], M.silk); g.spot(6, -10, hex('#d43248')); g.limb([[1, -12.4, 1.2], [7, -12.4, 1.1]], M.gold); for (const x of [1, 4, 7]) g.limb([[x, -13, 0.9], [x, -16.4 + (x === 4 ? -1 : 0), 0.4]], M.gold);
      g.dx = 12; g.dy -= 2; blade(g, 0, 11, 1.7, M.gold, 0.2); g.limb([[0, -3, 0.8], [0, 3, 0.8]], M.red);
    });
    return streaks(img, ramp('#f4cb60 #935c1c'), f, -12, [-6, -1, 4, 8], 7);
  },
};

export const armFrames = (): Record<string, { img: Pixmap; ox: number; oy: number }> =>
  Object.fromEntries(Object.entries(ARMS).flatMap(([name, look]) => [0, 1, 2, 3].map((f) => [`${name}.${f}`, { img: look(f), ox: 24, oy: 24 }])));
