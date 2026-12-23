/**
 * The people of the four havens (T-172): sixteen keepers at their work, the folk who pass in the street, a cat and the
 * rooks. No two keepers share a face, a hat or a coat; the four who followed the road to the Vigil have changed for it.
 *
 * One sheet, facing right, the ground under the last row. Keepers: a row each, in the order of the havens and their
 * services; the columns are the moments of the work (paintKeeper below). src/game/world/keeper-art.ts keeps the time
 * and draws what flies (sparks, a coin) itself; src/game/world/townsfolk.ts holds the measures of the sheet.
 */
import { hex, Pixmap, type Color } from '../lib/pixmap.ts';
import { elbow, Figure, mat, type Mat, type Pt } from '../lib/figure.ts';
import { CAT_CELL, KEEPER_CELL, KEEPER_POSES, ROOK_CELL, ROOK_X, SMALL_Y, WALK_CELL, WALK_FRAMES, WALKERS_Y } from '../../src/game/world/townsfolk.ts';
import { along, p3, step } from './rig.ts';

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const DARK = hex('#0b0910'),
  FIRE = hex('#ffc25a'),
  EMBER = hex('#ff7a2e');

const FAIR = mat('flesh', '#3f1f28 #85483f #c47f5c #ecb585 #ffdcae');
const ROSY = mat('flesh', '#451f28 #94503f #cf8258 #f2b07c #ffd9a8');
const TAN = mat('flesh', '#331a1f #6d3b31 #a66b48 #d0986a #efc592');
const DEEP = mat('flesh', '#1d1018 #472426 #774232 #a66847 #cf9668');
const ASHY = mat('flesh', '#2c1c2c #64465a #a07c86 #d2b0a8 #f3dccb');
const RED = mat('cloth', '#3a0f16 #7a2419 #b8471f #e47a34 #ffb765');
const WHITE = mat('cloth', '#4c4658 #858092 #b9b4bd #e2ddd6 #fffaea');
const GREY = mat('cloth', '#25242f #45444f #706e78 #a19ea0 #d3cfc6');
const INK = mat('cloth', '#0c0a14 #1c1826 #332c3e #52485c #7d7186');
const LILAC = mat('cloth', '#3a2f58 #6e5f94 #a897c6 #d9cdea #fff8ff');
const SUN = mat('cloth', '#5a2412 #a5541b #e0902c #ffc956 #fff0a4');
const BRASS = mat('metal', '#33201c #6d4722 #aa7a31 #e0b65c #fff0b8');
const GOLD = mat('metal', '#4a2514 #95601f #d79d35 #f8d66e #fffce0');
const IRON = mat('metal', '#101119 #262632 #474a58 #757a86 #b0b1b0 #ece7d8');
const WOOD = mat('leather', '#1c1216 #3d2820 #654531 #8d6845 #b8925f');
const HIDE = mat('leather', '#1a1012 #35201d #57362a #7c5038 #a3714c');
const BOOT = mat('leather', '#120d12 #231a1e #3b2c2c #5a4438 #7f6349');
const PAPER = mat('bone', '#6b5642 #a88f68 #d9c79a #f6ecc8 #fffbe6');
const FUR = mat('cloth', '#1c1518 #382a2a #5b4640 #83695a #ae947a');
const LINEN = mat('cloth', '#3c3442 #6f6570 #a89d9c #d8cfc0 #f8f2de');
const CRIMSON = mat('cloth', '#200a12 #47121c #7a2226 #ab3b32 #d9674a');
const PINE = mat('cloth', '#0c1a1a #1a3630 #305644 #54805a #8fb277');
const VIOLET = mat('cloth', '#160f24 #2b1d42 #473266 #6b4d92 #9c7cc0');
const TEAL = mat('cloth', '#08181f #113440 #1f5a64 #3b8a88 #7cc4b0');
const BRINE = mat('cloth', '#10161f #22303c #3c4f58 #627a7a #95aca0');
const HABIT = mat('cloth', '#16121a #2e2630 #4d414a #746468 #a3928c');
const NIGHT = mat('cloth', '#0c0e22 #1a2046 #2f3c78 #5068b0 #8ea9e4');
const PLUM = mat('cloth', '#1f0a1e #4a163c #83285a #bd4876 #ee8398');
const WINE = mat('cloth', '#1c0a16 #40142a #6c243c #9c4150 #cf7668');
const IVORY = mat('cloth', '#453640 #83706c #bda78e #ead9b2 #fffbe0');

/** A head that can turn: everything is placed in its own space and mirrored with it. */
interface Head {
  f: Figure;
  /** Forward and down from the middle of the face. */
  p(u: number, v: number): Pt;
  stamp(rows: readonly string[], u: number, v: number, pal: Record<string, Color | readonly [Mat, number]>): void;
  blink: boolean;
  w: number;
}
function head(f: Figure, x: number, y: number, turn: 1 | -1, blink: boolean, w: number): Head {
  return {
    f, blink, w,
    p: (u, v) => [x + (turn < 0 ? 0.99 : 0) + u * turn, y + v],
    stamp: (rows, u, v, pal) => {
      const n = Math.max(...rows.map((r) => r.length));
      f.stamp(turn > 0 ? rows : rows.map((r) => [...r.padEnd(n, '.')].reverse().join('')), turn > 0 ? x + u : x - u - n + 1, y + v, pal as never);
    },
  };
}
function face(h: Head, m: Mat, brow: Mat, { soft = false, old = false, lash = DARK }: { soft?: boolean; old?: boolean; lash?: Color } = {}): void {
  h.stamp(
    soft ? ['.3333...', '333344..', '233bb4b.', '223E43E.', '23333443', '223334..', '.22rr3..', '..2333..'] : ['.3334...', '333344..', '22bbb3b.', '223E43E.', '233334443'.slice(0, 8), '2233334.', '.22kk3..', '..2333..'],
    -3, -4,
    { 2: [m, 1], 3: [m, 2], 4: [m, 3], b: [brow, 1], E: h.blink ? [m, 1] : lash, r: [m, 1], k: [m, 0] },
  );
  h.f.dot(...h.p(4, 0), m, 4);
  if (old) {
    h.f.dot(...h.p(0, 1), m, 1);
    h.f.dot(...h.p(2, 2), m, 1);
  }
}

interface Keeper {
  skin: Mat;
  cloth: Mat;
  under: Mat;
  metal: Mat;
  /** Breadth, 1 for the slightest. */
  g: number;
  /** What the desk is made of, and the edge of its top. */
  desk: Mat;
  look(h: Head): void;
  /** Whatever hangs on the shoulders, drawn after the coat. */
  dress?(f: Figure, b: number, w: number): void;
}
const beard = (h: Head, m: Mat, l: number, wide = 1): void => {
  const f = h.f;
  f.poly([h.p(-2.4 * wide, 0.6), h.p(1, 1.6), h.p(4.6, 1.2), h.p(4.4 + wide, 3.4), h.p(3, 2.6 + l * 0.7), h.p(1.6 + S(h.w - 0.8) * 0.4, 3 + l), h.p(-0.6 * wide, 2 + l * 0.7), h.p(-2.4 * wide, 3.4)], m, { round: 2.2, bias: 0.3 });
  for (const u of [0.2, 2.2]) f.carve([h.p(u, 3), h.p(u + 0.6, 2 + l * 0.8)], -1.2);
  f.limb([p3(h.p(0.8, 1.7), 0.8), p3(h.p(3.4, 1.4), 1), p3(h.p(5.2, 2.2), 0.5)], m, { smooth: true, bias: 1 });
};
const braid = (h: Head, m: Mat, u: number, v: number, n: number): void => {
  for (let i = 0; i < n; i++) h.f.ball(...h.p(u - (i % 2) * 0.8, v + i * 1.9), 1.5, 1.3, m, { bias: i % 2 ? -0.3 : 0.5 });
  h.f.dot(...h.p(u - 0.4, v + n * 1.9 - 0.4), GOLD, 3);
};
const cap = (h: Head, m: Mat, bias = 0): void => h.f.poly([h.p(-4.4, 0.4), h.p(-5, -2.4), h.p(-3.4, -5.6), h.p(0, -6.8), h.p(3.2, -5.6), h.p(4.4, -3), h.p(1.4, -3.4), h.p(-1, -2), h.p(-1.8, 1.6), h.p(-3.6, 2)], m, { round: 2.2, bias });
const goggles = (h: Head, rim: Mat, glass: Color): void => {
  h.f.wire([h.p(-4.4, -3.6), h.p(4, -3.8)], BOOT, 2);
  for (const u of [0, 3.4]) {
    h.f.ball(...h.p(u + 0.3, -3.8), 1.8, 1.7, rim);
    h.f.spot(...h.p(u, -4), glass);
    h.f.spot(...h.p(u + 1, -4), hex('#fff6d8'));
  }
};
const fur = (f: Figure, m: Mat, g: number, b: number): void => {
  f.limb([[-5 * g, -19.6 + b, 2.1], [-1, -20.4 + b, 2.3], [4.6 * g, -19.8 + b, 1.9]], m, { smooth: true });
  for (const x of [-5.4, -3, 0, 2.8, 4.8]) f.ball(x * g, -17.8 + b + Math.abs(x) * 0.1, 1.1, 1.4, m, { bias: x % 2 ? -0.6 : 0.2 });
};
const hilda = (h: Head, circlet: Mat): void => {
  cap(h, RED);
  face(h, FAIR, RED, { soft: true });
  h.f.poly([h.p(-4.4, 1), h.p(-4.6, -3.6), h.p(-1.6, -6.4), h.p(2.6, -5.8), h.p(4, -3.8), h.p(0.8, -4), h.p(-1.6, -2), h.p(-2.4, 1.6)], RED, { round: 1.8, bias: 0.4 });
  h.f.carve([h.p(-3.6, -2.4), h.p(0, -5)], -1.2);
  h.f.wire([h.p(-4, -3.4), h.p(0, -4.4), h.p(4, -3.6)], circlet, 4);
  braid(h, RED, -4.4, 1.6, 6);
};
const brand = (h: Head, m: Mat): void => {
  face(h, ROSY, RED);
  h.f.ball(...h.p(0.2, -4), 4, 2.6, ROSY, { bias: 0.7 });
  h.f.limb([p3(h.p(-3.6, -2.6), 1.4), p3(h.p(-3.4, 1.4), 1.6)], RED);
  goggles(h, m, hex('#ff9a3c'));
  beard(h, RED, 6.4, 1.3);
};
const orri = (h: Head, felt: Mat, plume: Mat): void => {
  face(h, ROSY, WHITE, { old: true });
  h.f.limb([p3(h.p(-3, -1), 1.3), p3(h.p(-3, 2), 1)], WHITE);
  h.f.limb([p3(h.p(1, 1.8), 1), p3(h.p(3.6, 1.6), 1.2), p3(h.p(6, 3 + S(h.w) * 0.3), 0.4)], WHITE, { smooth: true, bias: 1 });
  h.f.limb([p3(h.p(1.4, 3.6), 1), p3(h.p(2, 5), 0.5)], WHITE);
  // A hat with a will of its own.
  h.f.poly([h.p(-5.4, -3.4), h.p(-6, -6.4), h.p(-3, -9), h.p(1.6, -8.4), h.p(3.6, -5.4), h.p(3.8, -3.4)], felt, { round: 2.4 });
  h.f.limb([p3(h.p(-7.6, -2), 1), p3(h.p(-2, -3.6), 1.3), p3(h.p(4, -3.4), 1.2), p3(h.p(7, -2.2), 0.7)], felt, { smooth: true, bias: 0.8 });
  h.f.wire([h.p(-4.8, -4.6), h.p(3.4, -5)], GOLD, 3);
  h.f.limb([p3(h.p(-2.4, -5.4), 0.9), p3(h.p(-6.4, -9.6), 1.4), p3(h.p(-10.4 + S(h.w) * 0.5, -10), 0.4)], plume, { smooth: true, bias: 0.6 });
};

export const KEEPERS: readonly Keeper[] = [
  // ── Hartgate ──
  { // Hilda of the White Hart: a fur mantle, a plait like a rope, ink on her fingers.
    skin: FAIR, cloth: CRIMSON, under: HIDE, metal: BRASS, g: 1.06, desk: WOOD,
    look: (h) => hilda(h, IRON),
    dress: (f, b) => {
      fur(f, FUR, 1.06, b);
      f.stamp(['3.3', '343', '.2.'], 1, Math.round(-19 + b), { 2: [BRASS, 2], 3: [BRASS, 3], 4: [BRASS, 4] });
    },
  },
  { skin: ROSY, cloth: HIDE, under: INK, metal: IRON, g: 1.24, desk: WOOD, look: (h) => brand(h, IRON) },
  { // Orri of the Pine Market.
    skin: ROSY, cloth: PINE, under: LINEN, metal: BRASS, g: 0.92, desk: WOOD, look: (h) => orri(h, PINE, LINEN),
    dress: (f, b) => f.cloth([[-3.6, -20.6 + b], [-5.6, -15.6 + b]], [[4, -20.4 + b], [4.8, -16 + b]], HIDE, { folds: 1.6, torn: 0.4, seed: 3, deep: 0.6 }),
  },
  { // Sister Una: a white wimple, violet habit, spectacles.
    skin: ASHY, cloth: VIOLET, under: LINEN, metal: BRASS, g: 0.92, desk: WOOD,
    look: (h) => {
      h.f.cloth([h.p(-3.4, -5.6), h.p(-5.6, 0), h.p(-6.4, 7)], [h.p(1, -6), h.p(-1, 0), h.p(1, 6)], LINEN, { folds: 1.4, phase: 1, bias: 0.4 });
      face(h, ASHY, GREY, { soft: true });
      h.f.poly([h.p(-4.6, 2), h.p(-5, -3.4), h.p(-2.6, -6.8), h.p(2, -7), h.p(4.6, -4), h.p(4, -3), h.p(0, -3.6), h.p(-2, -1), h.p(-1.6, 3), h.p(3, 4), h.p(1.6, 6), h.p(-3, 5)], LINEN, { round: 1.8, bias: 0.6 });
      h.f.wire([h.p(-4, -4.4), h.p(4, -4.2)], VIOLET, 3);
      for (const u of [0.4, 3.4]) h.f.dot(...h.p(u, 0.2), BRASS, 4);
      h.f.dot(...h.p(2, -0.6), BRASS, 3);
    },
  },
  // ── Lastbell Wharf ──
  { // Mara: the last captain of a drowned fleet, one eye under a patch.
    skin: DEEP, cloth: TEAL, under: LINEN, metal: BRASS, g: 1, desk: mat('leather', '#10161c #243238 #435456 #6b7a70 #9ba78e'),
    look: (h) => {
      for (const [u, v, l] of [[-3.8, -1, 8], [-2.8, 0, 6], [-4.6, -2, 6]] as const) h.f.limb([p3(h.p(u, v), 1.2), p3(h.p(u - 0.6 + S(h.w) * 0.3, v + l), 0.8)], INK, { bias: u < -4 ? 0.4 : 0.9 });
      face(h, DEEP, INK, { soft: true });
      h.f.wire([h.p(-2, -3), h.p(1, -0.6)], INK, 0);
      h.f.stamp(['kk', 'kk'], Math.floor(h.p(0, 0)[0]), Math.floor(h.p(0, -1)[1]), { k: DARK });
      h.f.dot(...h.p(-1, 3.4), GOLD, 4);
      // The tricorn, a bell for its cockade.
      h.f.poly([h.p(-7.4, -5.6), h.p(-4, -7.4), h.p(0, -9.4), h.p(4, -7.6), h.p(7.4, -4.4), h.p(4, -3), h.p(0, -3.4), h.p(-4, -3)], TEAL, { round: 2.2, bias: -0.4 });
      h.f.limb([p3(h.p(-7.4, -5.4), 0.5), p3(h.p(-3, -4), 0.8), p3(h.p(3, -4), 0.8), p3(h.p(7.4, -4.4), 0.5)], BRASS, { smooth: true });
      h.f.ball(...h.p(1.6, -6), 1.3, 1.3, GOLD);
    },
    dress: (f, b) => {
      for (const s of [-1, 1]) f.ball(s * 5, -19.6 + b, 2.4, 1.6, BRASS, { bias: s > 0 ? -0.6 : 0.3 });
      for (const y of [-16.4, -14, -11.4]) f.dot(3.6, y + b, GOLD, 4), f.dot(0.6, y + b, GOLD, 3);
    },
  },
  { // Holt: salt in his beard, scales on his apron.
    skin: TAN, cloth: BRINE, under: LINEN, metal: IRON, g: 1.18, desk: WOOD,
    look: (h) => {
      face(h, TAN, GREY, { old: true });
      h.f.limb([p3(h.p(-3.4, -1), 1.5), p3(h.p(-3.6, 3), 1.2)], GREY);
      h.f.poly([h.p(-4.6, -2.4), h.p(-3.8, -5.8), h.p(0, -7.2), h.p(3.6, -5.6), h.p(4.4, -3), h.p(0, -3.6)], TEAL, { round: 2 });
      h.f.limb([p3(h.p(-4.4, -2.6), 1.1), p3(h.p(-7.4, -0.6 + S(h.w) * 0.4), 0.9), p3(h.p(-8.4, 2.4 + S(h.w) * 0.6), 0.4)], TEAL, { smooth: true, bias: 0.4 });
      beard(h, GREY, 8.4, 1.05);
      h.f.dot(...h.p(1.6, 8.4), BRASS, 4);
    },
  },
  { // Iva: a scarf wound high, shells on every string.
    skin: FAIR, cloth: TEAL, under: CRIMSON, metal: GOLD, g: 0.94, desk: mat('leather', '#10161c #243238 #435456 #6b7a70 #9ba78e'),
    look: (h) => {
      h.f.limb([p3(h.p(-3.2, 0), 1.7), p3(h.p(-4.4, 4), 1.9), p3(h.p(-4 + S(h.w) * 0.3, 8), 0.9)], RED, { smooth: true });
      face(h, FAIR, RED, { soft: true });
      h.f.poly([h.p(-4.8, -1), h.p(-6, -5), h.p(-3.6, -9.4), h.p(1, -9.8), h.p(4.2, -6.6), h.p(4.4, -3.4), h.p(0, -3.6), h.p(-2.4, -1)], LINEN, { round: 2.6 });
      h.f.limb([p3(h.p(-5, -3), 1.2), p3(h.p(-1, -6.4), 1.3), p3(h.p(4, -5), 1)], TEAL, { smooth: true, bias: 0.6 });
      h.f.limb([p3(h.p(-3.6, -7.6), 1.1), p3(h.p(1, -8.4), 1.1), p3(h.p(3.4, -6.4), 0.8)], CRIMSON, { smooth: true, bias: 0.6 });
      h.f.dot(...h.p(1.4, -5.4), GOLD, 4);
      h.f.dot(...h.p(-1.4, 2.6), GOLD, 4);
      h.f.dot(...h.p(-1.4, 3.6), GOLD, 3);
    },
    dress: (f, b) => {
      f.cloth([[-3.4, -20.6 + b], [-6, -15 + b], [-4.6, -11 + b]], [[4, -20.4 + b], [5.2, -15.6 + b], [1, -10 + b]], CRIMSON, { folds: 2, torn: 0.7, seed: 6, deep: 0.8, trim: GOLD });
      f.wire([[-1.6, -20 + b], [1, -17 + b], [4, -19.6 + b]], PAPER, 4);
    },
  },
  { // Brother Fen: a reed hat in the crook of his back, a beard to his belt.
    skin: DEEP, cloth: HABIT, under: BRINE, metal: BRASS, g: 0.96, desk: mat('leather', '#10161c #243238 #435456 #6b7a70 #9ba78e'),
    look: (h) => {
      face(h, DEEP, WHITE, { old: true });
      h.f.ball(...h.p(0, -4), 3.8, 2.2, DEEP, { bias: 0.6 });
      h.f.limb([p3(h.p(-3.6, -3), 1.4), p3(h.p(-3.8, 1.4), 1.6)], WHITE, { bias: -0.4 });
      h.f.limb([p3(h.p(1.6, -2), 0.6), p3(h.p(4.4, -2.2), 0.6)], WHITE, { bias: 0.6 });
      beard(h, WHITE, 11, 0.94);
    },
    dress: (f, b) => {
      f.poly([[-9.6, -16 + b], [-7, -21.6 + b], [-3.6, -18.6 + b], [-4.6, -11 + b], [-7.6, -10.4 + b]], mat('leather', '#2c2218 #57452a #8a7240 #b89f5f #e0cb8c'), { round: 1.8 });
      f.carve([[-8.6, -14.4 + b], [-6.4, -19.4 + b]], -1.3);
      f.carve([[-6.8, -12 + b], [-4.8, -18 + b]], -1.3);
      f.cloth([[-3, -21 + b], [-5.4, -17 + b]], [[3.6, -21 + b], [4.6, -17.4 + b]], HABIT, { folds: 1.8, bias: 0.8, deep: 0.7 });
    },
  },
  // ── Meridian Reach ──
  { // Astrid: starlight hair under a diadem, a collar like a dial.
    skin: ASHY, cloth: VIOLET, under: NIGHT, metal: GOLD, g: 0.96, desk: mat('leather', '#120e1e #282140 #463a62 #6d5c86 #9c8cae'),
    look: (h) => {
      h.f.limb([p3(h.p(-2.8, -3), 2.4), p3(h.p(-4.6, 3), 2.5), p3(h.p(-5.4, 9), 2), p3(h.p(-6 + S(h.w) * 0.5, 15), 0.6)], LILAC, { smooth: true });
      h.f.carve([h.p(-4, 1), h.p(-5.4, 11)], -1.2);
      face(h, ASHY, LILAC, { soft: true, lash: hex('#4b2f86') });
      h.f.poly([h.p(-4.6, 0), h.p(-4.8, -3.8), h.p(-2, -6.6), h.p(2.4, -6.2), h.p(4.2, -3.6), h.p(1, -3.8), h.p(-1.6, -1.4), h.p(-2, 3), h.p(-4, 3)], LILAC, { round: 1.8, bias: 0.5 });
      h.f.wire([h.p(-4, -3.6), h.p(0, -4.6), h.p(4, -3.6)], GOLD, 4);
      for (const [u, l] of [[-1.4, 2], [0.8, 4], [3, 2]] as const) h.f.limb([p3(h.p(u, -4.6), 0.6), p3(h.p(u, -5 - l), 0.35)], GOLD, { bias: 1 });
      h.f.spot(...h.p(0.8, -5), hex('#c9a5ff'));
    },
    dress: (f, b) => {
      f.poly([[-4.4, -18 + b], [-6, -23.6 + b], [-2.4, -21 + b], [3.4, -21 + b], [5.6, -22.4 + b], [4.4, -18 + b]], NIGHT, { round: 1.6, bias: 0.5 });
      f.wire([[-6, -23.6 + b], [-3, -20 + b], [1, -18.6 + b], [4.4, -20 + b], [5.4, -22.4 + b]], GOLD, 3);
      f.dot(1, -17.4 + b, GOLD, 4);
    },
  },
  { // Keld: a visor of dark glass; what he works is too bright to look at.
    skin: DEEP, cloth: INK, under: VIOLET, metal: GOLD, g: 1.16, desk: WOOD,
    look: (h) => {
      face(h, DEEP, INK);
      h.f.limb([p3(h.p(-1, -6), 1.8), p3(h.p(-4, -8.4), 1.7), p3(h.p(-7 + S(h.w) * 0.4, -6.4), 0.6)], INK, { smooth: true, bias: 0.8 });
      h.f.wire([h.p(-2.4, -7.4), h.p(-1.6, -6)], GOLD, 4);
      h.f.poly([h.p(-4.4, -0.6), h.p(-4.2, -4.6), h.p(-1, -6.8), h.p(3, -6), h.p(4.6, -3), h.p(-1, -2.6), h.p(-2.4, 0)], INK, { round: 1.8, bias: 0.6 });
      h.f.poly([h.p(-1, -2.8), h.p(4.8, -3.2), h.p(5.6, -0.4), h.p(4.6, 1.2), h.p(-0.6, 1)], GOLD, { round: 1.4, bias: -0.4 });
      h.f.wire([h.p(0.4, -1.2), h.p(5, -1.2)], mat('flat', ['#d8a4ff']), 0);
      h.f.glow(...h.p(3, -1), 4, hex('#c2a1ff'), 0.3);
      h.f.limb([p3(h.p(0.6, 3.4), 1), p3(h.p(3, 3.2), 0.8)], INK);
    },
  },
  { // Sol: a head like noon, smoked lenses against it.
    skin: ROSY, cloth: PLUM, under: SUN, metal: GOLD, g: 1, desk: mat('leather', '#120e1e #282140 #463a62 #6d5c86 #9c8cae'),
    look: (h) => {
      for (const [u, v, r] of [[-4.6, 1, 2.4], [-5.6, -2.6, 2.8], [-3.8, -6, 2.8], [0, -7.4, 2.8], [3.2, -5.8, 2.2]] as const) h.f.ball(...h.p(u + S(h.w + v) * 0.15, v), r, r * 0.92, SUN, { bias: v < -5 ? 0.6 : 0 });
      face(h, ROSY, SUN, { soft: true });
      h.f.limb([p3(h.p(-3, 0), 1.4), p3(h.p(-2.6, -3.4), 1.6), p3(h.p(1.4, -5), 1.6), p3(h.p(4, -4), 1)], SUN, { smooth: true, bias: 0.5 });
      for (const u of [0.4, 3.6]) h.f.ball(...h.p(u + 0.3, -0.3), 1.6, 1.5, mat('flat', ['#24122c'])), h.f.spot(...h.p(u, -1), hex('#ff9ad0'));
      h.f.dot(...h.p(2, -0.6), GOLD, 4);
      h.f.dot(...h.p(-2.4, 2.4), GOLD, 4);
    },
    dress: (f, b) => {
      f.cloth([[-3.4, -20.4 + b], [-6.4, -15 + b]], [[4, -20.4 + b], [5.6, -16 + b]], SUN, { folds: 2.6, deep: 0.8, bias: -0.4, torn: 0.3, seed: 4 });
      f.wire([[-1, -19 + b], [1.4, -16 + b], [4, -19 + b]], GOLD, 4);
    },
  },
  { // Eir: midnight, with the moon pinned to it.
    skin: ASHY, cloth: NIGHT, under: INK, metal: mat('metal', '#262c48 #505c86 #8b9cc4 #cad8ec #ffffff'), g: 0.92, desk: mat('leather', '#120e1e #282140 #463a62 #6d5c86 #9c8cae'),
    look: (h) => {
      h.f.poly([h.p(-5, 4), h.p(-6, -2), h.p(-9.6, -7.4 + S(h.w) * 0.3), h.p(-3.4, -7.4), h.p(2.6, -7.2), h.p(4.6, -3.6), h.p(4, 4), h.p(0, 5.6)], NIGHT, { round: 2.6 });
      face(h, ASHY, INK, { soft: true, lash: hex('#2f3c78') });
      h.f.limb([p3(h.p(-3.4, 3.4), 1.3), p3(h.p(-3.6, -1), 1.3), p3(h.p(-1, -4.6), 1.4), p3(h.p(3, -5), 1.2), p3(h.p(4.6, -3), 0.8)], NIGHT, { smooth: true, bias: 0.9 });
      h.f.limb([p3(h.p(-1.6, -3), 0.9), p3(h.p(1, -3.8), 0.8)], INK, { bias: 0.8 });
      const moon = mat('metal', '#505c86 #8b9cc4 #cad8ec #ffffff #ffffff');
      h.f.ball(...h.p(1, -7.4), 2.6, 2.6, moon, { bias: 0.4 });
      h.f.ball(...h.p(2.2, -8.2), 2.1, 2.1, NIGHT, { bias: 0.4 });
      h.f.glow(...h.p(0, -7), 5, hex('#b8ccff'), 0.2);
    },
    dress: (f, b) => {
      f.cloth([[-3.4, -21 + b], [-6, -15.6 + b], [-6, -9 + b]], [[4, -21 + b], [5, -16 + b], [4, -13 + b]], NIGHT, { folds: 2.4, deep: 0.9, bias: 0.6, seed: 2 });
      for (const [x, y] of [[-4, -13], [-2, -17], [-4.6, -10], [1, -15]] as const) f.spot(x, y + b, hex('#dfe9ff'));
    },
  },
  // ── The Gilded Vigil ──
  { // Hilda again, in what the Order wears to the end of things.
    skin: FAIR, cloth: IVORY, under: CRIMSON, metal: GOLD, g: 1.06, desk: mat('leather', '#2a1a1c #58392f #8c6548 #c0986a #ebcf9a'),
    look: (h) => {
      hilda(h, GOLD);
      for (const [u, l] of [[-3.4, 2.6], [-1, 4], [1.6, 5], [4, 3]] as const) h.f.limb([p3(h.p(u, -4.6), 0.7), p3(h.p(u * 1.14, -5.4 - l), 0.35)], GOLD, { bias: 0.8 });
    },
    dress: (f, b) => {
      fur(f, WHITE, 1.06, b);
      f.limb([[-5.6, -20 + b, 2.2], [-3.6, -18 + b, 1.6]], GOLD);
      f.stamp(['4.4', '4r4', '.3.'], 1, Math.round(-19 + b), { 3: [GOLD, 3], 4: [GOLD, 4], r: hex('#e2503c') });
    },
  },
  { // Brand, with gilding on the shoulder the Order gave him.
    skin: ROSY, cloth: WINE, under: LINEN, metal: GOLD, g: 1.24, desk: WOOD, look: (h) => brand(h, GOLD),
    dress: (f, b) => {
      f.ball(-6.4, -20.4 + b, 3.6, 2.8, GOLD);
      f.carve([[-9, -19.4 + b], [-6.4, -18.6 + b], [-3.6, -19.6 + b]], -1.6);
    },
  },
  { // Orri, packed for a road with nothing at the end of it.
    skin: ROSY, cloth: WINE, under: LINEN, metal: GOLD, g: 0.92, desk: mat('leather', '#2a1a1c #58392f #8c6548 #c0986a #ebcf9a'), look: (h) => orri(h, WINE, SUN),
    dress: (f, b) => {
      f.poly([[-10, -17 + b], [-9.4, -20.6 + b], [-4.6, -20.6 + b], [-4, -10 + b], [-9.4, -9.6 + b]], HIDE, { round: 2.2, bias: 0.2 });
      f.limb([[-10, -21.6 + b, 1.8], [-4.4, -21.8 + b, 1.8]], LINEN);
      f.wire([[-7, -20 + b], [-7, -10 + b]], GOLD, 3);
      f.cloth([[-3.4, -20.6 + b], [-4.6, -16 + b]], [[4, -20.4 + b], [4.8, -16.4 + b]], LINEN, { folds: 1.6, torn: 0.3, seed: 3, deep: 0.6 });
    },
  },
  { // The Witness. Nobody has seen what is behind it.
    skin: ASHY, cloth: IVORY, under: WINE, metal: GOLD, g: 0.94, desk: mat('leather', '#2a1a1c #58392f #8c6548 #c0986a #ebcf9a'),
    look: (h) => {
      const [cx, cy] = h.p(0, -1.4);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU + h.w * 0.0625;
        h.f.limb([[cx + C(a) * 7.4, cy + S(a) * 7.4, 0.8], [cx + C(a) * (i % 2 ? 9.4 : 11.6), cy + S(a) * (i % 2 ? 9.4 : 11.6), 0.35]], GOLD, { bias: 0.2 });
      }
      h.f.limb(Array.from({ length: 25 }, (_, i) => [cx + C((i / 24) * TAU) * 7.6, cy + S((i / 24) * TAU) * 7.6, 0.6] as const), GOLD);
      h.f.poly([h.p(-5, 6), h.p(-5.4, -2.6), h.p(-2.6, -6.8), h.p(2.4, -6.8), h.p(4.6, -3), h.p(4, 5), h.p(0, 6.6)], IVORY, { round: 2.6 });
      h.f.ball(...h.p(1.6, -0.6), 3.6, 4.4, GOLD, { bias: 0.4 });
      h.f.carve([h.p(2.2, -4.4), h.p(2.2, 3)], 1);
      h.f.wire([h.p(-0.4, -0.8), h.p(1, -0.6)], mat('flat', ['#3a1a12']), 0);
      h.f.wire([h.p(3, -0.6), h.p(4.4, -0.8)], mat('flat', ['#3a1a12']), 0);
      h.f.wire([h.p(1.4, 2), h.p(3, 2)], mat('flat', ['#6d3a18']), 0);
    },
    dress: (f, b) => {
      f.cloth([[-3.4, -21 + b], [-6, -15 + b], [-5.6, -10 + b]], [[4, -21 + b], [5, -16 + b], [4, -13 + b]], IVORY, { folds: 2.4, deep: 0.9, bias: 0.5, trim: GOLD, seed: 2 });
      f.stamp(['4', '3', '4'], 0, Math.round(-16 + b), { 3: [GOLD, 3], 4: [GOLD, 4] });
    },
  },
];

function boots(f: Figure, xs: readonly [number, number], leg: Mat, top: number): void {
  xs.forEach((x, i) => {
    f.shade = i ? 0 : -0.9;
    f.limb([[x, top, 2], [x - 0.2, -3.4, 1.7]], leg);
    f.one(() => {
      f.limb([[x - 0.2, -5, 1.9], [x - 0.3, -1.6, 1.6]], BOOT);
      f.limb([[x - 0.2, -1.2, 1.4], [x + 2.6, -0.9, 1.1]], BOOT);
    });
  });
  f.shade = 0;
}
const sleeve = (f: Figure, sh: Pt, ha: Pt, r: number, m: Mat, skin: Mat, bare: boolean, metal: Mat, bend = 1): void => {
  const el = elbow(sh, ha, 6.6, 6.8, bend);
  if (bare) {
    f.limb([p3(sh, r + 0.5), p3(el, r)], skin);
    f.limb([p3(el, r), p3(along(el, ha, 0.9), r * 0.72)], skin, { bias: 0.4 });
    f.limb([p3(along(el, ha, 0.45), r * 0.95), p3(along(el, ha, 0.85), r * 0.9)], HIDE, { bias: 0.5 });
  } else {
    f.limb([p3(sh, r + 0.4), p3(el, r + 0.2)], m, { bias: 0.4 });
    f.limb([p3(el, r + 0.2), p3(along(el, ha, 0.86), r)], m, { bias: 0.7 });
    f.dot(...along(el, ha, 0.86), metal, 3);
  }
  f.ball(ha[0], ha[1], 1.5, 1.4, skin, { bias: 0.6 });
};
function desk(f: Figure, x: number, top: number, w: number, m: Mat, metal: Mat): void {
  f.poly([[x + 1.4, top + 2], [x + w - 1.4, top + 2], [x + w - 1.4, 0], [x + 1.4, 0]], m, { round: 1.6, bias: -1 });
  const n = Math.round(w / 8);
  for (let i = 0; i < n; i++) {
    const a = x + 3 + (i * (w - 6)) / n,
      b = x + 3 + ((i + 1) * (w - 6)) / n;
    f.poly([[a + 0.7, top + 4], [b - 0.7, top + 4], [b - 0.7, -1.8], [a + 0.7, -1.8]], m, { round: 1.4, bias: -0.2 });
    f.dot((a + b) / 2, (top + 2) / 2, metal, 3);
  }
  f.limb([[x + 0.4, top + 0.8, 1.2], [x + w - 0.4, top + 0.8, 1.2]], m, { bias: 1 });
  f.wire([[x + 1, top + 2.2], [x + w - 1.4, top + 2.2]], metal, 2);
  f.shade = 0;
}
function candle(f: Figure, x: number, y: number, i: number): void {
  f.limb([[x + 0.5, y - 0.6, 1], [x + 0.5, y - 4, 0.9]], PAPER);
  f.stamp([['.f', 'fF', '.f'], ['f.', 'Ff', '.f'], ['.f', '.F', 'ff']][i % 3]!, Math.round(x - 0.5), Math.round(y - 8), { f: FIRE, F: hex('#fff3c4') });
  f.glow(x + 0.5, y - 6, 8, EMBER, 0.24);
}

/** Wrist and hammer head for each of the smith's moments, 32 above the ground; the blow lands where keeper-art.ts throws sparks. */
const SWING = [[7, 18, 15, 12], [6, 13, 8, 4], [-3, 5, -10, -2], [6, 5, 13, -1], [9, 14, 18, 11], [8, 16, 16, 10]] as const;
/** The work, moment by moment. Column 7 stands, 8 looks up, 9 blinks, 10 looks over the other shoulder. */
export function paintKeeper(id: number, pose: number): Pixmap {
  const [W, H, OX, OY] = KEEPER_CELL;
  const f = new Figure(W, H, OX, OY),
    s = KEEPERS[id]!,
    role = id % 4,
    g = s.g,
    w = pose * 1.3,
    b = S(pose * 1.7) * 0.45;
  const idle = pose >= 7,
    dip = (role === 1 && pose === 4) || (role === 0 && pose === 5) ? 1.6 : 0;
  const lift = b + dip;
  const cloth = s.cloth;
  let near: Pt = [6, -13 + b],
    far: Pt = [7, -13 + b];
  if (role === 0) {
    near = pose < 3 ? [10 + pose * 2.6, -13.6 - (pose === 1 ? 1 : 0)] : pose === 3 ? [11, -17] : pose === 4 ? [11, -21] : pose === 5 ? [13, -14.6] : pose === 6 ? [11, -18] : [7.4, -13.4 + b];
    far = pose < 7 ? [9, -13] : [7, -14 + b];
  } else if (role === 1) {
    const k = SWING[idle ? 0 : Math.min(5, pose)]!;
    near = [k[0], k[1] - 32];
    far = [7, -13.4];
  } else if (role === 2) {
    near = pose === 0 ? [9, -13.6] : pose === 1 ? [10, -16.4] : pose === 2 ? [9.4, -15] : pose === 3 ? [11, -12.6] : pose === 4 ? [12.6, -13.6] : [7, -13 + b];
    far = [5, -12 + b];
  } else {
    near = pose === 0 || idle ? [8, -13 + b * 0.4] : [[11, -14], [12, -17], [11.4, -18], [9.6, -16], [8.6, -14], [8, -13]][pose - 1]! as unknown as Pt;
    far = [10, -12.6];
  }
  // Far arm.
  f.shade = -0.9;
  sleeve(f, [4 * g, -18.4 + lift], far, role === 1 ? 2.2 : 1.7, role === 1 ? s.under : cloth, s.skin, role === 1, s.metal);
  f.shade = 0;
  if (role === 0) {
    boots(f, [3.4, -2.6], INK, -9);
    f.cloth([[-3.8 * g, -20 + lift], [-5 * g, -11.6], [-6.4 * g, -2.6]], [[4 * g, -20 + lift], [4.8 * g, -11.6], [6 * g, -2.6]], cloth, { folds: 2.8, phase: 0.8 + S(w) * 0.12, deep: 0.85, seed: 3 + id, trim: s.metal });
    f.poly([[0.4, -19 + lift], [3.6 * g, -19 + lift], [3.4 * g, -11], [4.6, -3.4], [1.4, -3.4], [0.8, -11]], s.under, { round: 1.2, bias: 0.2 });
    f.wire([[-4.8 * g, -11.2 + lift * 0.4], [0, -10.4 + lift * 0.4], [4.8 * g, -11.2 + lift * 0.4]], BOOT, 3);
    f.stamp(['34', '23'], 1, -12, { 2: [s.metal, 2], 3: [s.metal, 3], 4: [s.metal, 4] });
  } else if (role === 1) {
    boots(f, [3.8, -3.2], s.under === LINEN ? INK : s.under, -11);
    f.poly([[-5 * g, -21 + lift], [4.8 * g, -21 + lift], [4.4 * g, -15], [3.8 * g, -9.4], [-3.8 * g, -9.4], [-4.6 * g, -15]], s.under, { round: 4 });
    f.cloth([[-1.6, -20 + lift], [-3, -12.6], [-4, -3.8]], [[4.6 * g, -20 + lift], [4.6 * g, -12.6], [5, -3.8]], cloth, { folds: 1.4, phase: 0.4, deep: 0.5, torn: 0.14, seed: 5 + id, bias: 0.6 });
    if (id === 5) for (let r = 0; r < 5; r++) for (let q = 0; q < 4; q++) f.carve([[-1.6 + q * 2 + (r % 2), -17 + r * 2.6 + lift * 0.5], [-0.8 + q * 2 + (r % 2), -16.4 + r * 2.6 + lift * 0.5]], 1.3);
    f.carve([[-1.4, -18.6 + lift], [4.4 * g, -18.6 + lift]], 1.1);
    f.wire([[-1.6, -20 + lift], [-3, -22 + lift]], BOOT, 3);
    f.wire([[-4 * g, -11.4], [0, -10.6], [4.4 * g, -11.4]], BOOT, 3);
    f.dot(1, -10.6, s.metal, 4);
    f.wire([[-2.4, -12], [-3, -5.4]], IRON, 3);
  } else if (role === 2) {
    boots(f, [3.2, -2.4], HIDE, -9);
    f.cloth([[-3 * g, -20 + lift], [-6.4 * g, -12], [-7 * g, -4]], [[1, -20 + lift], [-1, -12], [-2, -4.6]], cloth, { folds: 2, phase: 1.4 + S(w) * 0.2, deep: 0.9, seed: 4 + id, bias: -0.8, torn: 0.3 });
    f.cloth([[-3.4 * g, -20 + lift], [-3.8 * g, -12], [-4.6 * g, -6.4]], [[3.8 * g, -20 + lift], [4 * g, -12], [5 * g, -6.4]], cloth, { folds: 2.2, phase: 0.6, deep: 0.7, seed: 8 + id, trim: s.metal, bias: 0.3 });
    f.poly([[0.6, -19 + lift], [3.4 * g, -19 + lift], [2.4, -13 + lift]], s.under, { round: 0.8, bias: 0.4 });
    f.wire([[-3.6 * g, -11.6 + lift * 0.4], [0, -10.8 + lift * 0.4], [4 * g, -11.6 + lift * 0.4]], BOOT, 3);
    f.poly([[-5.4, -11], [-1.6, -10.6], [-1.8, -6.6], [-5.2, -6.8]], HIDE, { round: 1.4, bias: 0.4 });
    f.wire([[-5, -9.4], [-2, -9]], HIDE, 1);
    f.dot(-3.4, -8.6, GOLD, 4);
  } else {
    f.limb([[3, -1.2, 1.2], [5, -0.8, 0.9]], BOOT);
    f.cloth([[-3 * g, -20.6 + lift], [-4.4, -12], [-6.4, -0.6]], [[3.4 * g, -20.6 + lift], [4, -12], [5.6, -0.6]], cloth, { folds: 2.8, phase: 1 + S(w) * 0.15, deep: 0.95, seed: 4 + id, trim: s.metal });
    f.poly([[0.8, -19 + lift], [2.8, -19 + lift], [4, -2], [1.2, -2]], s.under, { round: 0.8, bias: 0.6 });
    f.wire([[-4 * g, -11.8 + lift * 0.4], [0, -11 + lift * 0.4], [3.8 * g, -11.8 + lift * 0.4]], s.metal, 2);
    f.wire([[-2.4, -11], [-2.4 + S(w) * 0.3, -6.4]], s.metal, 2);
    f.dot(-3, -6.4, s.metal, 4);
  }
  // Neck and dress.
  f.limb([[0.6, -21 + lift, 1.9], [1, -23.4 + lift, 1.8]], s.skin, { bias: -0.9 });
  s.dress?.(f, lift, w);
  const look = pose === 10 ? -1 : 1;
  const hd = head(f, Math.round(1.2 + (role === 1 ? 0.6 : 0) + (dip ? 1 : 0)), Math.round(-26.4 + lift - (pose === 8 || pose === 10 ? 0.8 : 0) + (!idle && role !== 1 ? 0.6 : 0)), look, pose === 9, w);
  s.look(hd);
  // The work itself.
  if (role === 0) {
    desk(f, 9, -11, 33, s.desk, s.metal);
    f.poly([[11, -13], [20, -12], [29, -13], [29, -11], [20, -10.4], [11, -11]], HIDE, { round: 0.6 });
    f.poly([[12, -14], [16, -14.6], [20, -13], [20, -11], [12, -12]], PAPER, { round: 0, bias: 0.4 });
    f.poly([[20, -13], [24, -14.6], [28.4, -14], [28.4, -12], [20, -11]], PAPER, { round: 0, bias: 1 });
    f.carve([[13.4, -13], [18, -12.6]], -1.4);
    f.carve([[22, -12.8], [27, -13.2]], -1.4);
    f.ball(34, -12.6, 2, 1.8, IRON);
    f.wire([[33, -14.4], [34.6, -14.4]], s.metal, 4);
    candle(f, 38, -11.4, pose);
    if (pose >= 5 && pose < 7) f.ball(16.4, -13.4, 1.6, 1.1, mat('flesh', '#5a1418 #a8281e #e2503c #ff8a5a'), { bias: 0.4 });
  } else if (role === 1) {
    // Tongs to the billet; it never leaves the anvil.
    f.wire([[6.4, -13], [16, -17]], IRON, 4);
    f.wire([[6.4, -12], [16, -16]], IRON, 2);
    f.limb([[14.6, -16.6, 0.9], [20, -16.6, 0.9]], mat('flat', [pose === 4 ? '#fff0b0' : '#ff9a3c']));
    f.glow(17.4, -16.6, 7, EMBER, 0.34);
  } else if (role === 2) {
    desk(f, 10, -9.4, 19, s.desk, s.metal);
    for (let j = 0; j < 4; j++) f.limb([[21, -10.6 - j * 1.6, 0.9], [25, -10.6 - j * 1.6, 0.9]], GOLD, { bias: j % 2 ? 0.4 : -0.2 });
    f.limb([[15, -10.4, 0.8], [17, -10.4, 0.8]], GOLD);
  } else {
    // A reading stand: the book tilted to the light.
    f.limb([[17, -9, 1.8], [17, -2, 1.5]], s.desk);
    f.poly([[11, 0], [13, -2.6], [21, -2.6], [23, 0]], s.desk, { round: 1.4 });
    f.ball(17, -6, 2.2, 1.6, s.metal);
    f.poly([[8, -10.6], [27, -13], [27.4, -10.6], [8.6, -8.2]], s.desk, { round: 1.4, bias: 0.4 });
    f.poly([[9, -13.6], [13, -14.8], [17, -13.6], [17, -11.2], [9, -11]], PAPER, { round: 0, bias: 0.4 });
    f.poly([[17, -13.6], [21.4, -16], [26, -15.4], [26, -12.8], [17, -11.2]], PAPER, { round: 0, bias: 1 });
    f.carve([[10.4, -13], [15, -12.8]], -1.5);
    f.carve([[19, -13.8], [24.4, -14.4]], -1.5);
    f.carve([[19, -12.4], [23, -12.8]], -1.5);
    f.wire([[17, -13], [17, -8 + S(w) * 0.4]], CRIMSON, 3);
    if (pose >= 1 && pose <= 5) {
      const a = Math.PI * (1 - pose / 6);
      f.poly([[17, -13], [17 - C(a) * -8.4, -13.6 - S(a) * 7], [17 - C(a) * -8.4, -11.6 - S(a) * 6], [17, -11.4]], PAPER, { round: 0, bias: pose < 3 ? 1.2 : 0.2 });
    }
    candle(f, 28, -12, pose);
  }
  if (role === 1) {
    const k = SWING[idle ? 0 : Math.min(5, pose)]!,
      hx = k[2],
      hy = k[3] - 32,
      a = Math.atan2(hy - near[1], hx - near[0]),
      q = (u: number, v: number): Pt => [hx + C(a) * u - S(a) * v, hy + S(a) * u + C(a) * v];
    f.limb([[near[0] - C(a) * 3, near[1] - S(a) * 3, 0.9], p3(q(0, 0), 0.9)], WOOD, { bias: 0.4 });
    f.poly([q(-2.2, -4.2), q(2.2, -4.2), q(2.6, -2), q(2, 0), q(2.6, 2), q(2.2, 4.2), q(-2.2, 4.2), q(-1.8, 0)], IRON, { round: 1.8, bias: 0.4 });
    f.carve([q(-2, -1.6), q(2.4, -1.6)], -1.4);
    f.carve([q(-2, 1.6), q(2.4, 1.6)], -1.4);
    if (id === 9) f.glow(hx, hy, 5, hex('#c2a1ff'), 0.24);
  }
  sleeve(f, [-4 * g, -18.6 + lift], near, role === 1 ? 2.4 : 1.8, role === 1 ? s.under : cloth, s.skin, role === 1, s.metal);
  if (id === 13) f.ball(-5.6, -19.6 + lift, 3.2, 2.6, GOLD, { bias: 0.2 });
  if (role === 0 && pose < 3) {
    f.limb([p3(near, 0.6), [near[0] + 1.6, near[1] + 1.6, 0.4]], INK);
    f.limb([[near[0] - 0.4, near[1] - 1, 0.6], [near[0] - 2.4, near[1] - 5, 1.2], [near[0] - 5, near[1] - 9, 0.4]], LINEN, { smooth: true, bias: 1 });
  } else if (role === 0 && pose < 7) {
    f.limb([[near[0] + 2, near[1] - 2.4, 1.1], [near[0] + 2.4, near[1] + 1, 1]], WOOD, { bias: 0.6 });
    f.limb([[near[0] + 1.4, near[1] + 2, 1], [near[0] + 3.6, near[1] + 2, 1]], GOLD);
  }
  return f.finish();
}

// ── In the street ────────────────────────────────────────────────────────────
const DYES = [CRIMSON, TEAL, NIGHT, WINE] as const,
  TRIMS = [BRASS, BRASS, GOLD, GOLD] as const;
/** `style`: lantern bearer, porter, pilgrim, old woman; `region` dyes their cloth; frame 8 stands. */
export function paintWalker(style: number, region: number, frame: number): Pixmap {
  const [W, H, OX, OY] = WALK_CELL;
  const f = new Figure(W, H, OX, OY),
    going = frame < 8,
    u = frame / 8,
    w = u * TAU;
  const dye = DYES[(style + region) % 4]!,
    trim = TRIMS[region]!;
  const b = going ? C(w * 2) * 0.5 : 0,
    bent = style === 3 ? 1 : style === 1 ? 0.5 : 0;
  const top = -20 + b + bent * 1.4,
    lean = bent * 1.6 + (going ? 0.5 : 0);
  const leg = (at: number, x: number, sh: number): void => {
    const [dx, dy] = going ? step(at, 3.4, 2.4) : [0, 0];
    f.shade = sh;
    const foot: Pt = [x + dx, dy - 1],
      k = elbow([x * 0.6, -9.6 + b], [foot[0] - 0.4, foot[1] - 1.4], 4.4, 4.4, -1);
    f.limb([[x * 0.6, -9.6 + b, 2], p3(k, 1.7), [foot[0] - 0.4, foot[1] - 1.4, 1.5]], INK);
    f.limb([[foot[0] - 0.4, foot[1] - 0.4, 1.3], [foot[0] + 2, foot[1] + 0.1, 0.9]], BOOT);
    f.shade = 0;
  };
  leg(u + 0.5, 1.8, -0.9);
  const swing = going ? S(w) * 2.6 : 0;
  // Far arm.
  f.shade = -0.8;
  const farHand: Pt = style === 0 ? [8, -13 + b] : style === 2 ? [8.4, -14 + b] : [5 - swing * 0.6, -10.6 + b];
  sleeve(f, [3 + lean, top + 1.8], farHand, 1.4, dye, TAN, false, trim);
  f.shade = 0;
  if (style === 0) {
    // The lantern swings a little behind the step.
    const x = 9 + S(w * 2 - 1) * (going ? 0.7 : 0);
    f.wire([[8, -14 + b], [x + 0.5, -11.6 + b]], IRON, 3);
    f.poly([[x - 2, -11 + b], [x + 3, -11 + b], [x + 2.6, -5.6 + b], [x - 1.6, -5.6 + b]], IRON, { round: 1 });
    f.poly([[x - 0.8, -10 + b], [x + 1.9, -10 + b], [x + 1.7, -6.4 + b], [x - 0.6, -6.4 + b]], mat('flat', ['#ffb34a']));
    f.spot(x + 0.4, -8 + b, hex('#fff6cc'));
    f.glow(x + 0.5, -8 + b, 9, FIRE, 0.3);
  } else if (style === 2) {
    f.limb([[8.6, -0.6, 0.7], [8.4, -14, 0.8], [8, -25, 0.8]], WOOD, { bias: 0.5 });
    f.limb([[8, -25, 0.8], [6, -27.6, 0.8], [8.6, -29.4, 0.8], [10.4, -27.4, 0.5]], WOOD, { smooth: true, bias: 0.6 });
    f.spot(8.4, -27.4, hex('#fff0b0'));
    f.glow(8.4, -27.4, 5, FIRE, 0.24);
  }
  // Coat or skirts.
  const hem = style === 3 ? -1.6 : style === 2 ? -3.6 : -6;
  f.cloth([[-2.8 + lean, top], [-4.4, -11], [-5 - (going ? 0.6 : 0) - S(w) * 0.4, hem]], [[3 + lean, top], [3.8, -11], [4.8 + S(w) * 0.4, hem]], dye, { folds: 2.4, phase: 0.8 + S(w) * 0.5, deep: 0.85, seed: 3 + style, trim, torn: style === 3 ? 0.2 : 0 });
  leg(u, -1.8, 0);
  f.cloth([[-2.6 + lean, top + 6], [-4.4, -10], [-4.6 - S(w) * 0.5, hem - 1.4]], [[1.4 + lean, top + 6], [1.2, -10], [0.6 - S(w) * 0.8, hem - 1]], dye, { folds: 1.4, phase: 1 + S(w) * 0.5, deep: 0.8, seed: 6 + style, bias: 0.3 });
  f.wire([[-4, -11 + b], [0, -10.4 + b], [3.8, -11 + b]], BOOT, 3);
  f.dot(1.4, -10.4 + b, trim, 4);
  f.limb([[0.6 + lean, top - 0.6, 1.6], [1 + lean, top - 3, 1.5]], TAN, { bias: -0.9 });
  const h = head(f, Math.round(1 + lean * 1.3), Math.round(top - 6), 1, false, w);
  if (style === 0) {
    // A young lamplighter, hood back, scarf up.
    for (const [u, v, r] of [[-3.8, 0.6, 1.8], [-4.4, -2.4, 2.1], [-2.6, -5, 2.2], [0.6, -5.8, 2.1], [3.2, -4.8, 1.7]] as const) f.ball(...h.p(u, v), r, r * 0.95, HIDE, { bias: v < -4 ? 0.5 : -0.2 });
    face(h, TAN, INK);
    f.limb([p3(h.p(-3, -0.6), 1.3), p3(h.p(-2.4, -3), 1.4), p3(h.p(1.6, -4.2), 1.3), p3(h.p(4, -3.4), 0.8)], HIDE, { smooth: true, bias: 0.8 });
    f.cloth([[-4 + lean, top - 1.4], [-5 + lean, top + 4]], [[4 + lean, top - 1], [4.4 + lean, top + 3]], dye, { folds: 1.6, bias: 0.6, deep: 0.7 });
    f.limb([p3(h.p(-3, 4), 1.5), p3(h.p(0.6, 4.6), 1.5), p3(h.p(3.4, 3.8), 1.2)], trim === GOLD ? SUN : LINEN, { smooth: true });
    f.limb([p3(h.p(-3.4, 4.4), 1.1), p3(h.p(-6 - (going ? 1 : 0), 6 + S(w) * 0.6), 0.9), p3(h.p(-8.6 - (going ? 1 : 0), 6.6 + S(w - 1) * 1), 0.4)], trim === GOLD ? SUN : LINEN, { smooth: true });
  } else if (style === 1) {
    // A porter under a crate roped to his back.
    f.one(() => {
      f.poly([[-12, -22 + b], [-5, -22.6 + b], [-4.4, -10.6 + b], [-11.4, -10 + b]], WOOD, { round: 1.8 });
    });
    for (const y of [-19, -15.6, -12.4]) f.carve([[-12, y + b], [-4.6, y - 0.4 + b]], -1.5);
    f.wire([[-8.6, -22 + b], [-8, -10.6 + b]], PAPER, 2);
    f.limb([[-11, -24 + b, 1.5], [-6, -24.4 + b, 1.6]], LINEN);
    face(h, DEEP, INK, { old: true });
    h.f.poly([h.p(-4.6, -2), h.p(-4, -5.6), h.p(0, -7), h.p(4, -5.4), h.p(4.8, -2.8), h.p(0, -3.4)], dye, { round: 2, bias: 0.3 });
    beard(h, INK, 3, 0.9);
    f.wire([[-4 + lean, top + 1], [-1, -14 + b], [-3.4, -11.4 + b]], HIDE, 3);
  } else if (style === 2) {
    // A pilgrim: the hat has been to more places than the feet.
    h.f.limb([p3(h.p(-3, 0), 1.6), p3(h.p(-3.6, 5), 1.4), p3(h.p(-4, 9), 0.5)], GREY, { smooth: true });
    face(h, FAIR, GREY, { old: true });
    beard(h, GREY, 5, 0.9);
    h.f.poly([h.p(-3.8, -3), h.p(-3.4, -7), h.p(-5.4 - S(w) * 0.3, -12), h.p(-0.4, -9.6), h.p(3, -6), h.p(4, -3)], dye, { round: 2.2, bias: 0.2 });
    h.f.limb([p3(h.p(-8, -1.8), 0.7), p3(h.p(-3, -3.2), 1.2), p3(h.p(4, -3.2), 1.2), p3(h.p(8, -1.4), 0.7)], dye, { smooth: true, bias: 0.8 });
    h.f.wire([h.p(-3.6, -4.4), h.p(3.4, -4.6)], trim, 3);
    f.cloth([[-3.6 + lean, top - 0.4], [-5 + lean, top + 5]], [[4 + lean, top - 0.4], [4.6 + lean, top + 4]], HABIT, { folds: 1.6, bias: 0.6, deep: 0.7, torn: 0.4, seed: 2 });
  } else {
    // An old woman with a basket of loaves and an opinion.
    h.f.limb([p3(h.p(-4, 1), 2.2), p3(h.p(-3.4, -3.6), 2.4), p3(h.p(0, -5.4), 2.2), p3(h.p(3, -4.6), 1.5)], LINEN, { smooth: true });
    face(h, ROSY, GREY, { old: true });
    h.f.limb([p3(h.p(-3.6, 3), 1.6), p3(h.p(-3.4, -2), 1.5), p3(h.p(0, -5), 1.5), p3(h.p(3.6, -4), 0.9)], LINEN, { smooth: true, bias: 0.6 });
    h.f.limb([p3(h.p(-2.6, 4), 1.4), p3(h.p(2, 4.2), 1.1)], LINEN);
    f.cloth([[-4 + lean, top - 0.4], [-6 + lean, top + 6], [-4.6, top + 9]], [[3.4 + lean, top], [4.4 + lean, top + 4], [0.6, top + 9]], HABIT, { folds: 2, bias: 0.6, deep: 0.8, torn: 0.6, seed: 7 });
  }
  const nearHand: Pt = style === 1 ? [3, -14 + b] : style === 3 ? [6.4, -11.4 + b] : [-1.6 + swing * 1.3, -9.6 + b - Math.abs(swing) * 0.2];
  if (style === 3) {
    f.poly([[3.4, -10.4 + b], [11, -10.8 + b], [10, -6.4 + b], [4.4, -6.2 + b]], WOOD, { round: 1.4, bias: 0.2 });
    f.carve([[4, -8.6 + b], [10.6, -8.8 + b]], -1.3);
    for (const x of [5, 7.4, 9.6]) f.ball(x, -11 + b, 1.5, 1.2, mat('leather', '#4a2414 #85481f #bd7a35 #e6b063 #ffdc9a'), { bias: 0.4 });
    f.limb([[4.6, -10.4 + b, 0.6], [6.8, -14 + b, 0.7], [9.8, -10.8 + b, 0.6]], WOOD, { smooth: true, bias: 0.8 });
  }
  sleeve(f, [-2.8 + lean, top + 2], nearHand, 1.5, style === 3 ? HABIT : dye, TAN, false, trim);
  return f.finish();
}

/** The cat of the havens: 0–5 at a run, 6 and 7 sitting, the tail one way and the other. */
export function paintCat(frame: number): Pixmap {
  const f = new Figure(...CAT_CELL);
  const COAT = mat('cloth', '#0c0a12 #1b1722 #302a36 #4d4450 #7a6e70');
  if (frame >= 6) {
    f.limb([[-3, -1.2, 1.2], [-7, -0.8, 1], [-9, frame === 6 ? -2.4 : -1, 0.7]], COAT, { smooth: true });
    f.limb([[-1.6, -2.4, 2.4], [0.4, -5, 2.1], [1.4, -7, 1.6]], COAT, { smooth: true });
    f.limb([[2, -5, 1], [2.4, -0.8, 0.9]], COAT, { bias: 0.4 });
    cathead(f, 2.6, -9, COAT, frame === 7);
    return f.finish();
  }
  const u = (frame / 6) * TAU,
    k = S(u);
  f.limb([[-5, -5 - k * 0.6, 1], [-8.4, -7 + S(u + 1), 0.8], [-10.8, -6 + S(u + 2) * 1.4, 0.5]], COAT, { smooth: true });
  for (const [x, a, s] of [[-3.6, 0.5, -0.8], [3.6, 0, -0.8], [-4.4, 0, 0], [3, 0.5, 0]] as const) {
    const v = S(u + a * 1.2 + (x > 0 ? Math.PI : 0));
    f.shade = s;
    f.limb([[x, -4.4, 1.3], [x + v * 2.4, -2.4, 0.9], [x + v * 4.4, -0.8 - Math.max(0, C(u + (x > 0 ? Math.PI : 0))) * 1.2, 0.6]], COAT);
  }
  f.shade = 0;
  f.limb([[-4.6, -5 - k * 0.4, 1.9], [0, -5.6 + k * 0.6, 1.7], [4, -5.4 + k * 0.4, 1.9]], COAT, { smooth: true });
  cathead(f, 7, -7 + k * 0.3, COAT, false);
  return f.finish();
}
function cathead(f: Figure, x: number, y: number, m: Mat, blink: boolean): void {
  f.poly([[x - 2.4, y - 0.6], [x - 1.8, y - 3.8], [x - 0.2, y - 1.6]], m, { round: 0.6 });
  f.poly([[x + 0.2, y - 1.6], [x + 1.6, y - 3.8], [x + 2.4, y - 0.6]], m, { round: 0.6, bias: 0.4 });
  f.ball(x, y, 2.6, 2.1, m, { bias: 0.4 });
  if (!blink) f.spot(x + 1, y - 0.4, hex('#ffdf93'));
  f.dot(x + 2.2, y + 0.4, m, 4);
}
/** A rook over the roofs, six pictures of the wingbeat. */
export function paintRook(frame: number): Pixmap {
  const f = new Figure(...ROOK_CELL);
  const PL = mat('cloth', '#0b0a14 #1a1728 #322d44 #575070'),
    a = S((frame / 6) * TAU);
  f.shade = -0.8;
  f.poly([[1, -0.6], [3, -4 * a - 1], [6, -6.6 * a - 0.4], [4, -2 * a + 1], [0, 1]], PL, { round: 1 });
  f.shade = 0;
  f.limb([[-6, 0.6, 0.5], [-3, 0.2, 1.1], [2, -0.2, 1.5], [4.4, -0.6, 1.2]], PL, { smooth: true });
  f.limb([[5, -0.6, 0.6], [7.4, 0, 0.35]], IRON);
  f.poly([[2, -0.6], [0, -4.6 * a - 0.8], [-5, -7 * a], [-3.6, -3 * a + 1], [-1.6, 1]], PL, { round: 1, bias: 0.5 });
  // Small and against the sky: the silhouette needs no line round it.
  return f.finish({ line: false });
}

/** The sheet: the keepers, the walkers (a haven to every two rows, two styles in each), the cat and the rooks. */
export function townSheet(): Pixmap {
  const [kw, kh] = KEEPER_CELL,
    [ww, wh] = WALK_CELL;
  const img = new Pixmap(kw * KEEPER_POSES, SMALL_Y + CAT_CELL[1]);
  for (let id = 0; id < KEEPERS.length; id++) for (let p = 0; p < KEEPER_POSES; p++) img.blit(paintKeeper(id, p), p * kw, id * kh);
  for (let r = 0; r < 4; r++)
    for (let s = 0; s < 4; s++)
      for (let i = 0; i < WALK_FRAMES; i++) img.blit(paintWalker(s, r, i), ((s % 2) * WALK_FRAMES + i) * ww, WALKERS_Y + (r * 2 + (s >> 1)) * wh);
  for (let i = 0; i < 8; i++) img.blit(paintCat(i), i * CAT_CELL[0], SMALL_Y);
  for (let i = 0; i < 6; i++) img.blit(paintRook(i), ROOK_X + i * ROOK_CELL[0], SMALL_Y);
  return img;
}
