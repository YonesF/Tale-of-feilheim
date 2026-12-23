/**
 * The wretches of the East Road's delves and the four that rule them (T-173). Nine creatures, each with one thing about
 * it that nothing else in the game has: a coffin lid for a shell, a lamp for ribs, a cape of faces, a mask with nobody
 * behind it, a doctor who kept the plague; a cask for a back, a king's empty robe, a furnace in a cage, a bow.
 *
 * Facing right, the ground at y = 0. `paintWretch(kind, frame)` follows WRETCH_SHEET's poses in
 * src/game/data/wretches.ts; given `run` (0–1) it is a moment of a warden's stride. scripts/bake-wretches.mjs lays them out.
 */
import { hex, mix, type Pixmap } from '../lib/pixmap.ts';
import { elbow, Figure, lerp, mat, turn, type Mat, type Pt, type Pt3 } from '../lib/figure.ts';
import { WRETCH_SHEET as SHEET } from '../../src/game/data/wretches.ts';
import { along, p3, step } from './rig.ts';

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const DARK = hex('#0a070d'),
  WHITE = hex('#ffffff');
const BONE = mat('bone', '#2a2030 #55464a #8d7b68 #c2b08e #e9dcba #fffbe6');
const OLD = mat('bone', '#1f1a24 #40373c #6f6252 #a09074 #cdbf9a #f0e8c8', undefined, '#5c4a34');
const IRON = mat('metal', '#100e18 #26222f #45404e #6c6672 #9c959b #dcd6d2', undefined, '#7a4128');
const BRASS = mat('metal', '#241318 #54301f #92602c #cc9640 #f2cd74 #fff6d0');
const VERDI = mat('metal', '#0f1c1e #234240 #44705f #7aa384 #b4d3a6 #eefadc', undefined, '#8a6a34');

/** One moment of a creature. Everything a painter needs to know; what is not happening is 0 (a stride: −1). */
interface Act {
  /** The slow wave of breath and cloth. */
  w: number;
  step: number;
  run: number;
  tell: number;
  /** 1: the blow lands. 2: its weight carries through. */
  hit: number;
  /** Spent, 1 to 2. */
  rest: number;
  /** Dying: 1 struck, 2 down, 3 all but gone. */
  fall: number;
}
const still: Act = { w: 0, step: -1, run: -1, tell: 0, hit: 0, rest: 0, fall: 0 };
function moment(frame: number, run: number): Act {
  if (run >= 0) return { ...still, run, w: run * TAU };
  const P = SHEET.pose,
    at = (span: readonly number[]): number => (frame >= span[0]! && frame < span[0]! + span[1]! ? frame - span[0]! : -1);
  const i = at(P.idle),
    m = at(P.move),
    t = at(P.tell),
    h = at(P.strike),
    r = at(P.rest),
    d = at(P.dying);
  if (i >= 0) return { ...still, w: (i / P.idle[1]!) * TAU };
  if (m >= 0) return { ...still, step: m / P.move[1]!, w: (m / P.move[1]!) * TAU };
  if (t >= 0) return { ...still, tell: [0.4, 0.8, 1][t]!, w: t * 1.7 };
  if (h >= 0) return { ...still, hit: h + 1, w: 1 + h };
  if (r >= 0) return { ...still, rest: r + 1, w: r * 2.6 };
  return { ...still, fall: d + 1, w: d };
}
const small = (): Figure => new Figure(SHEET.small.w, SHEET.small.h, SHEET.small.x, SHEET.small.y - 1);
const large = (): Figure => new Figure(SHEET.warden.w, SHEET.warden.h, SHEET.warden.x, SHEET.warden.y - 1);
const q3 = (p: Pt, r: number): Pt3 => p3(p, r);
/** Three claws from a hand, spread round `dir`. */
function claws(f: Figure, [x, y]: Pt, dir: number, len: number, m: Mat, n = 3, spread = 0.38, r = 0.75): void {
  for (let i = 0; i < n; i++) {
    const a = dir + (i - (n - 1) / 2) * spread;
    f.limb([[x, y, r], [x + C(a) * len * 0.6, y + S(a) * len * 0.6, r * 0.85], [x + C(a + 0.3) * len, Math.min(-0.5, y + S(a + 0.3) * len), 0.35]], m, { smooth: true, bias: 0.5 });
  }
}
/** Links from a to b, sagging. */
function chain(f: Figure, a: Pt, b: Pt, sag: number, m: Mat): void {
  const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) + sag));
  f.one(() => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      f.dot(lerp(a[0], b[0], t), lerp(a[1], b[1], t) + S(t * Math.PI) * sag, m, i % 3 === 0 ? 1 : i % 3 === 1 ? 4 : 3);
    }
  });
}
/** A flame in three skins, leaning by `sway`. */
function flame(f: Figure, x: number, y: number, r: number, h: number, sway: number, skins: readonly number[]): void {
  skins.forEach((c, i) => {
    const k = 1 - i / skins.length;
    for (let j = 0; j <= h * k; j++) {
      const u = j / Math.max(1, h * k),
        half = r * k * (u < 0.35 ? 0.65 + u : 1.25 * (1 - u) ** 0.8);
      for (let q = -half; q <= half; q += 0.5) f.spot(x + q + S(u * 3 + sway) * u * 1.8, y - j, c);
    }
  });
}

// ── Gravewretch: it dug itself out and could not get the lid off ─────────────
const GHAST = mat('flesh', '#141b20 #2b3a3b #4b6257 #7d946f #b5c58e #ecefc4');
const PLANK = mat('leather', '#150d12 #2d1c1d #4d3128 #755036 #a0774e #cda671');
const GRAVE = hex('#9fe07a'),
  GRAVEHOT = hex('#f0ffd0');
function gravewretch(a: Act): Figure {
  const f = small();
  const br = S(a.w) * 0.6;
  let H: Pt = [-9, -8.6],
    N: Pt = [3, -10.6 + br],
    D: Pt = [12, -13.6 + br],
    lid = -0.1,
    jaw = 0,
    hot = 0;
  let haN: Pt = [15, 0],
    haF: Pt = [19, 0],
    foN: Pt = [-10, 0],
    foF: Pt = [-5, 0];
  if (a.step >= 0) {
    const g = (o: number, x: number, r: number): Pt => {
      const [sx, sy] = step(a.step + o, r, 5);
      return [x + sx, sy];
    };
    const bob = S(a.w * 2);
    [haN, haF, foN, foF] = [g(0, 15, 7), g(0.5, 17, 7), g(0.55, -8, 6), g(0.05, -6, 6)];
    H = [-9, -9 - bob * 0.8];
    N = [3, -11 + bob];
    D = [13 + S(a.w * 2 + 0.6), -14 + bob * 1.2];
    lid = -0.1 + S(a.w) * 0.06;
  } else if (a.tell) {
    const t = a.tell;
    H = [-9 - t, -8.6];
    N = [1 - t * 4, -12 - t * 7];
    D = [6 - t * 5, -15 - t * 8.6];
    haN = [13 - t * 5, -6 - t * 22];
    haF = [16 - t * 4, -6 - t * 20];
    foN = [-11, 0];
    foF = [-4, 0];
    lid = -0.1 - t * 0.6;
    jaw = 1 + t * 2;
    hot = t;
  } else if (a.hit) {
    const k = a.hit === 1 ? 1 : 0.6;
    H = [-6 + k * 2, -10];
    N = [7 + k * 4, -8.6];
    D = [15 + k * 4, -8];
    haN = [22 + k * 8, -0.6];
    haF = [26 + k * 9, -0.6];
    foN = [-15, 0];
    foF = [-9, 0];
    lid = 0.14 * k;
    jaw = 2;
    hot = 1;
  } else if (a.rest) {
    N = [3, -8 + br];
    D = [13, -7 + a.rest * 0.6];
    H = [-9, -8];
    lid = 0.05;
    jaw = 1;
    haN = [13, 0];
    haF = [18, 0];
  } else if (a.fall) {
    H = a.fall === 1 ? [-8, -7] : [-8, -3.6];
    N = a.fall === 1 ? [1, -11] : [3, -4];
    D = a.fall === 1 ? [4, -17] : [11, -3];
    haN = a.fall === 1 ? [9, -20] : [15, -0.6];
    haF = a.fall === 1 ? [14, -15] : [19, -0.6];
    foN = a.fall === 1 ? [-12, 0] : [-19, -0.6];
    foF = a.fall === 1 ? [-3, 0] : [-15, -0.6];
    lid = a.fall === 1 ? -0.5 : 0.04;
    jaw = 2;
  }
  const leg = (hip: Pt, foot: Pt): void => {
    const k = elbow(hip, [foot[0], foot[1] - 1.4], 7.6, 8.4, -1);
    f.limb([q3(hip, 2.4), q3(k, 1.5)], GHAST);
    f.limb([q3(k, 1.5), [foot[0], foot[1] - 1.6, 0.95]], GHAST);
    f.ball(k[0], k[1], 1.5, 1.5, GHAST, { bias: 0.8 });
    f.limb([[foot[0] - 0.6, foot[1] - 0.9, 0.9], [foot[0] + 3.6, foot[1] - 0.6, 0.6]], GHAST);
  };
  const arm = (sh: Pt, hand: Pt): void => {
    const e = elbow(sh, [hand[0] - 1, hand[1] - 1.6], 10.6, 11.4, -1);
    f.limb([q3(sh, 1.9), q3(along(sh, e, 0.45), 1.5), q3(e, 1.1)], GHAST);
    f.limb([q3(e, 1.1), q3(along(e, hand, 0.4), 1.35), [hand[0] - 1, hand[1] - 1.8, 0.9]], GHAST);
    f.ball(e[0], e[1], 1.4, 1.3, GHAST, { bias: 1 });
    claws(f, [hand[0] - 1, hand[1] - 1.6], a.tell ? -0.9 : a.hit ? 0.1 : 0.5, 5, BONE, 3, 0.42);
  };
  f.shade = -1.2;
  leg([H[0] + 2, H[1]], foF);
  arm([N[0] + 2, N[1]], haF);
  f.shade = 0;
  // The trunk: a spine, a belly gone to nothing, ribs like a boat's.
  const mid = along(H, N, 0.46);
  f.limb([q3(H, 3.2), [mid[0], mid[1] - 1, 2.2], [N[0] - 1, N[1], 3.9], [N[0] + 3, N[1] - 1, 2.8]], GHAST, { smooth: true });
  for (let i = 0; i < 4; i++) {
    const c = along([mid[0] + 1, mid[1]], [N[0] + 2, N[1]], i / 3.4);
    f.carve([[c[0], c[1] - 1.6], [c[0] + 0.8, c[1] + 0.6], [c[0], c[1] + 2.8]], -1.4, 0);
  }
  // The lid it still wears, nailed on, with the cross that was meant to keep it in.
  const lc: Pt = [along(H, N, 0.42)[0] - 1, Math.min(along(H, N, 0.42)[1], (H[1] + N[1]) / 2) - 5];
  const slope = Math.atan2(N[1] - H[1], N[0] - H[0]) * 0.7 + lid;
  const L = (x: number, y: number): Pt => turn([lc[0] + x, lc[1] + y], slope, lc);
  if (a.fall < 3) {
    f.poly([L(-12.4, -0.6), L(-9.4, -4.4), L(7.6, -3.6), L(9.4, -2.2), L(8, -0.8), L(10.6, 0.2), L(8.4, 1.6), L(-9.6, 2.6), L(-12.4, 1.4)], PLANK, { round: 1.4 });
    f.carve([L(-11, -1.4), L(8.6, -1.2)], -1.6, 1);
    f.carve([L(-3, 0.8), L(2.6, 0.7)], -1.2, 0);
    for (const x of [-7.4, 5]) f.limb([q3(L(x, -4), 0.8), q3(L(x - 0.2, 2.2), 0.8)], IRON, { bias: 0.2 });
    f.wire([L(-1.4, -3.6), L(-1.4, 1.4)], BRASS, 3);
    f.wire([L(-3.6, -2), L(0.8, -2)], BRASS, 4);
    for (const x of [-10.4, 7.2]) f.dot(...L(x, -2.6), IRON, 5);
    chain(f, L(5, 2), [N[0] + 1, N[1] + 3.6], 1, IRON);
    chain(f, L(-7.4, 2.6), [H[0] + 3, H[1] + 2.4], 0.6, IRON);
  }
  leg(H, foN);
  if (!a.tell) arm(N, haN);
  // The neck, and a face that has been under the ground.
  f.limb([[N[0] + 2, N[1] - 1, 2.2], [D[0] - 2, D[1] + 0.6, 1.7]], GHAST, { bias: -0.3 });
  const x = Math.round(D[0]) - 4,
    y = Math.round(D[1]) - 5,
    j = Math.round(jaw);
  const eye = hot > 0.5 || a.hit ? GRAVEHOT : a.fall > 1 ? hex('#33502e') : GRAVE;
  const pal = { 1: [GHAST, 1], 2: [GHAST, 2], 3: [GHAST, 3], 4: [GHAST, 4], 5: [GHAST, 5], k: DARK, e: eye, t: [BONE, 4], u: [BONE, 3] } as const;
  f.stamp(['..222....', '.kkkkkk..', '..k2t2t..', '..12333..', '...111...'], x + 1, y + 4 + j, pal);
  f.stamp(['..2344...', '.234455..', '.2344554.', '12334kk4k', '1233kee3e', '.1234kk3k', '..1t4t4t.'], x, y, pal);
  if (a.fall < 2) f.glow(x + 6, y + 4, hot ? 6 : 4, GRAVE, 0.32);
  // A few hairs, kept.
  for (let i = 0; i < 3; i++) f.limb([[x + 1 + i, y + 0.6 + (i === 0 ? 1 : 0), 0.45], [x - 2 + i - br, y + 3 + i, 0.4], [x - 4 + i * 1.4 - br * 2, y + 7 - i, 0.35]], mat('cloth', '#2b2f2a #6c7462 #aeb596'), { smooth: true });
  if (a.tell) arm(N, haN);
  return f;
}

// ── Corpse Lantern: hung by its own bell, and lit from inside ────────────────
const SHAWL = mat('cloth', '#081318 #10262b #1c4246 #316860 #559483 #93c9ac');
const TEALS = [hex('#12555a'), hex('#2fa79c'), hex('#7be8d0'), hex('#e8fff4')] as const;
function corpseLantern(a: Act): Figure {
  const f = small();
  const sw = S(a.w) * 1.2;
  let lean = sw * 0.3,
    head: Pt = [3 + sw * 0.4, -33.4],
    haN: Pt = [13, -15 + S(a.w + 1)],
    haF: Pt = [-9, -13],
    heat = 0.9 + 0.1 * S(a.w * 2),
    drop = 0;
  if (a.tell) {
    head = [2 - a.tell, -34 - a.tell * 1.6];
    haN = [11 + a.tell, -24 - a.tell * 15];
    haF = [-10 - a.tell * 2, -20 - a.tell * 14];
    heat = 1 + a.tell * 0.7;
    lean = -a.tell * 1.4;
  } else if (a.hit) {
    head = [5, -32];
    haN = [18 - a.hit * 2, -21 + a.hit * 2];
    haF = [11, -13 + a.hit * 2];
    heat = a.hit === 1 ? 1.9 : 1.3;
    lean = 2;
  } else if (a.rest) {
    head = [5, -29.6 + a.rest * 0.5];
    haN = [7, -9];
    haF = [-3, -8];
    heat = 0.4;
    lean = 1;
  } else if (a.fall) {
    drop = [0, 2, 10, 14][a.fall]!;
    head = [6 + a.fall, -32];
    haN = [9, -30 + a.fall * 4];
    haF = [-9, -28 + a.fall * 5];
    heat = [0, 0.8, 0.3, 0][a.fall]!;
    lean = -2;
  }
  f.dy = drop;
  const rb = (x: number, y: number): Pt => [x + lean * (1 - (y + 30) / 20), y];
  // The chain it hangs from goes up to nothing.
  if (!a.fall) for (let i = 0; i < 14; i++) if (i < 9 || i % 2 === 0) f.spot(head[0] - 1 + S(i * 0.2 + a.w) * i * 0.08, head[1] - 9 - i, i % 3 === 0 ? hex('#2a3b3c') : i > 8 ? hex('#35514f') : hex('#76a08c'));
  // Shawl, behind.
  f.cloth([rb(-5, -28.6), [-9 - sw, -18], [-10 - sw * 2, -5]], [rb(4, -28.6), [2 - sw, -16], [0 - sw * 1.6, -3]], SHAWL, { folds: 3, phase: a.w * 0.5, torn: 0.8, seed: 5, deep: 0.95, bias: -1.5 });
  // What hangs under the lamp: a spine, let down like a wick, and two legs that forgot walking.
  for (let i = 0; i < 7; i++) {
    const y = -14 + i * 1.9,
      x = lean * 0.2 + S(a.w - i * 0.45) * i * 0.32;
    f.ball(x, y, 1.5 - i * 0.12, 1, OLD, { bias: i % 2 ? 0 : 0.6 });
    f.dot(x - 1.8 + i * 0.12, y, OLD, 3);
  }
  for (const s of [-1, 1]) f.limb([[s * 2.4 + lean * 0.4, -13.4, 1.2], [s * 3 + 1 - sw * 0.4, -8.4, 0.8], [s * 2.4 - sw, -2.6, 0.7], [s * 2.4 + 1.6 - sw, -1.6, 0.5]], OLD, { bias: s < 0 ? -1.2 : 0 });
  // The far arm.
  const arm = (sh: Pt, h: Pt, dir: number): void => {
    const e = elbow(sh, h, 8.4, 8.8, 1);
    f.limb([q3(sh, 1.2), q3(e, 0.95)], OLD);
    f.limb([q3(e, 1), q3(h, 0.8)], OLD, { bias: 0.4 });
    claws(f, h, dir, 4.6, OLD, 4, 0.34, 0.6);
  };
  f.shade = -1;
  arm(rb(3, -27), haF, a.tell ? -1.8 : a.hit ? 0.3 : 1.6);
  f.shade = 0;
  // The lamp: a rib cage banded in iron, and the soul that burns in it.
  f.poly([rb(-5, -28.6), rb(6, -28.6), rb(8.4, -21), rb(6, -13.6), rb(-4.6, -13.6), rb(-7, -21)], mat('flat', ['#061014']));
  if (heat > 0) {
    flame(f, 0.8 + lean * 0.5, -14.4, 4.4 * Math.min(1.4, heat), 11.4 * Math.min(1.15, heat), a.w * 2, TEALS.slice(0, heat > 0.5 ? 4 : 2));
    f.glow(0.8, -20, 9 + heat * 4, TEALS[1], 0.22);
  }
  for (const x of [-5.4, -1.9, 1.9, 5.4]) f.limb([q3(rb(x * 0.6 + 0.6, -28.6), 0.65), q3(rb(x * 1.36 + 0.6, -21), 0.6), q3(rb(x * 0.9 + 0.6, -13.8), 0.6)], BONE, { smooth: true, bias: x < 0 ? 0.4 : -0.4 });
  for (const [y, r] of [[-28.8, 5.6], [-13.4, 5.8]] as const) f.limb([q3(rb(-r + 0.6, y), 0.9), q3(rb(0.6, y + 0.9), 1), q3(rb(r + 0.6, y), 0.9)], VERDI, { smooth: true, bias: 0.4 });
  f.dot(...rb(8, -20), BRASS, 5);
  f.dot(...rb(8, -19), BRASS, 3);
  // Collar bones and the front of the shawl.
  f.limb([q3(rb(-5.4, -28.4), 1.4), q3(rb(0, -29.8), 1.2), q3(rb(5.6, -28.2), 1.2)], SHAWL, { smooth: true, bias: 0.8 });
  // The bell it was hanged in, and what shows under its lip.
  const [x, y] = [Math.round(head[0]), Math.round(head[1])];
  f.limb([q3(rb(1, -28.6), 1.1), [x - 1, y + 2, 1]], OLD);
  const open = a.tell > 0.5 || a.hit ? 1 : 0;
  f.stamp(['.2333.', 'kek3ek'.replace('3', '4'), '.344k4', '..tktk'], x - 3, y - 1, { 2: [OLD, 2], 3: [OLD, 3], 4: [OLD, 4], t: [OLD, 5], k: DARK, e: heat > 1 ? WHITE : TEALS[2] });
  f.stamp(['kkkk', '3t3t', '.23.'], x - 2, y + 3 + open, { 2: [OLD, 2], 3: [OLD, 3], t: [OLD, 5], k: DARK });
  f.poly([[x - 1.6, y - 9], [x + 1.6, y - 9], [x + 3.6, y - 7.8], [x + 4.2, y - 3.6], [x + 5.6, y - 1.4], [x + 5.8, y - 0.4], [x - 5.8, y - 0.4], [x - 5.6, y - 1.4], [x - 4.2, y - 3.6], [x - 3.6, y - 7.8]], VERDI, { round: 3 });
  f.carve([[x - 4, y - 2.6], [x, y - 2], [x + 4, y - 2.6]], -1.5);
  f.carve([[x - 3.4, y - 6.6], [x, y - 6], [x + 3.4, y - 6.6]], -1.3);
  f.carve([[x + 1.4, y - 5], [x + 0.6, y - 3], [x + 2, y - 1]], -1.8, 0);
  f.limb([[x - 1.4, y - 9.6, 0.6], [x, y - 11, 0.6], [x + 1.4, y - 9.6, 0.6]], BRASS, { smooth: true, bias: 0.6 });
  f.glow(x + 1, y + 1, 5, TEALS[2], 0.4);
  arm(rb(-3, -27), haN, a.tell ? -1.3 : a.hit ? 0.2 : 1.2);
  return f;
}

// ── The Flayer: it wears what it takes, and it began with itself ─────────────
const RAW = mat('flesh', '#210b12 #48141b #7a2828 #a94a3a #d58260 #f6bf94');
const SKINS = mat('leather', '#1d1013 #3f2623 #6f4a38 #a07753 #c9a477 #ead2a2');
const APRON = mat('leather', '#120a10 #281620 #44252a #653a38 #8a5a4c #b48470');
const FURY = hex('#ff6a4a'),
  FURYHOT = hex('#ffe0a0');
/** A face with nobody in it, hung by the brow. */
function faceHide(f: Figure, x: number, y: number, sway: number): void {
  f.poly([[x - 2.6, y], [x + 2.6, y - 0.4], [x + 2.8 + sway * 0.4, y + 3.6], [x + 1.2 + sway, y + 7], [x - 1.2 + sway, y + 7.2], [x - 2.8 + sway * 0.4, y + 3.6]], SKINS, { round: 1.3, bias: 0.4 });
  for (const s of [-1, 1]) f.spot(x + s * 1.2 + sway * 0.3 - 0.4, y + 2.4, DARK);
  f.spot(x - 0.3 + sway * 0.7, y + 4.8, DARK);
  f.spot(x - 0.3 + sway * 0.7, y + 5.6, DARK);
}
/** The cleaver: hand, angle, and how big. */
function cleaver(f: Figure, h: Pt, an: number, k: number, wet: boolean): void {
  const q = (u: number, v: number): Pt => turn([h[0] + u * k, h[1] + v * k], an, h);
  f.limb([q3(q(-4.4, 0), 1), q3(q(6, 0), 1)], PLANK, { bias: 0.2 });
  f.poly([q(5, -2.4), q(20, -3.4), q(22, -1), q(21.4, 6.6), q(18.6, 7.6), q(17.8, 6.4), q(16, 7.8), q(5.6, 7), q(4.6, 2)], IRON, { round: 1.8, bias: 0.3 });
  f.carve([q(6, 4.6), q(20.6, 4.4)], 1.4, 0);
  f.carve([q(7, -0.6), q(17, -1.2)], -1.3);
  f.ball(...q(18.4, 0.2), 1.1, 1.1, mat('flat', ['#120c14']));
  if (wet) for (const [u, v] of [[8, 6.4], [11, 6], [12, 6.6], [15, 6.4], [20, 5.4]] as const) f.spot(...q(u, v), hex('#a51f22'), true);
  f.limb([q3(q(4.4, -2.6), 0.9), q3(q(4.4, 2.8), 0.9)], BRASS);
}
function flayer(a: Act): Figure {
  const f = small();
  const br = S(a.w);
  let hip: Pt = [-1, -16],
    ch: Pt = [0, -29.6 + br * 0.4],
    hd: Pt = [8, -38.4 + br * 0.5],
    hand: Pt = [14, -17 + br * 0.4],
    an = 0.62,
    hook: Pt = [-10, -14],
    hot = 0;
  let fN: Pt3 = [-4, 0, 0],
    fF: Pt3 = [5, 0, 0];
  if (a.step >= 0) {
    const l = step(a.step, 5.4, 3),
      r = step(a.step + 0.5, 5.4, 3);
    fN = [-1 + l[0], l[1], l[2]];
    fF = [2 + r[0], r[1], r[2]];
    const b = Math.abs(S(a.w));
    hip = [-1 + S(a.w) * 0.6, -16 - b];
    ch = [0 + S(a.w + 0.4), -29.4 - b * 1.2];
    hd = [8 + S(a.w + 0.8), -38 - b * 1.2];
    hand = [14 - S(a.w) * 1.6, -17 - b];
    an = 0.62 + S(a.w) * 0.1;
    hook = [-10 + S(a.w) * 2, -14];
  } else if (a.tell) {
    const t = a.tell;
    ch = [-2 - t * 2, -30 - t];
    hd = [5 - t * 2, -39 - t];
    hand = [8 - t * 11, -30 - t * 17];
    an = -1 - t * 1.25;
    hook = [6 + t * 4, -26];
    fN = [-7, 0, 0];
    fF = [7, -t * 1.4, -t * 0.2];
    hot = t;
  } else if (a.hit) {
    const k = a.hit === 1 ? 1 : 0.7;
    hip = [2, -14.6];
    ch = [7 * k + 1, -25.6];
    hd = [16 * k + 1, -31.6 + a.hit];
    hand = [20 + k * 4, -10 + a.hit];
    an = a.hit === 1 ? 0.12 : 0.3;
    hook = [-10, -22];
    fN = [-10, 0, 0.3];
    fF = [10, 0, 0];
    hot = 1;
  } else if (a.rest) {
    ch = [4, -25 + a.rest * 0.6];
    hd = [13, -30.6 + a.rest];
    hand = [17, -7];
    an = 0.36;
    hook = [-4, -11];
  } else if (a.fall) {
    if (a.fall === 1) {
      ch = [-3, -27];
      hd = [1, -37];
      hand = [10, -30];
      an = -0.9;
      hook = [-14, -28];
      hip = [-2, -13];
    } else {
      hip = [-8, -6];
      ch = [3, -8];
      hd = [14, -6];
      hand = [20, -3];
      an = 0.12;
      hook = [-12, -3];
      fN = [-17, 0, 0.4];
      fF = [-12, 0, 0.4];
    }
  }
  const leg = (h: Pt, [x, y, t]: Pt3): void => {
    const an_: Pt = [x, y - 3.4],
      k = elbow(h, an_, 7.4, 7, -1);
    f.limb([q3(h, 4.4), q3(k, 3.4), q3(an_, 2.4)], RAW, { smooth: true });
    f.carve([along(h, k, 0.4), along(k, an_, 0.6)], -1, 0);
    f.poly([turn([x - 2.6, y - 4], t, [x, y]), turn([x + 1.8, y - 4], t, [x, y]), turn([x + 6, y - 2], t, [x, y]), turn([x + 6.4, y - 0.4], t, [x, y]), turn([x - 2.8, y - 0.4], t, [x, y])], APRON, { round: 1.8, bias: 0.4 });
  };
  // The cape of faces.
  const sway = br * 0.7 + (a.hit ? -3 : 0) + (a.step >= 0 ? -1 : 0);
  if (a.fall < 2) {
    f.cloth([[ch[0] - 5, ch[1] - 7], [ch[0] - 12, ch[1] + 5], [hip[0] - 13 + sway, -4]], [[ch[0] + 4, ch[1] - 8], [ch[0] + 2, ch[1] + 8], [hip[0] - 1 + sway, -5]], SKINS, { folds: 3, phase: a.w * 0.3, torn: 0.6, seed: 6, deep: 0.8, bias: -1.4 });
    f.shade = -0.6;
    faceHide(f, ch[0] - 10.4, ch[1] + 5, sway);
    faceHide(f, hip[0] - 8.6 + sway * 0.6, hip[1] + 1.6, sway);
    f.shade = 0;
  }
  // The far arm and its hook.
  f.shade = -1.2;
  const shF: Pt = [ch[0] + 5, ch[1] - 3],
    eF = elbow(shF, hook, 9, 9, 1);
  f.limb([q3(shF, 3.6), q3(along(shF, eF, 0.5), 3.4), q3(eF, 2.4)], RAW);
  f.limb([q3(eF, 2.4), q3(hook, 1.7)], RAW);
  f.limb([[hook[0], hook[1] + 1, 0.8], [hook[0] + 0.6, hook[1] + 6, 0.8], [hook[0] + 4, hook[1] + 7.6, 0.8], [hook[0] + 5.6, hook[1] + 4.4, 0.4]], IRON, { smooth: true, bias: 1 });
  leg([hip[0] + 3, hip[1]], fF);
  f.shade = 0;
  leg([hip[0] - 2.4, hip[1]], fN);
  // The bulk: a back like a bull's over a belly sewn shut.
  f.limb([q3(hip, 7.4), [(hip[0] + ch[0]) / 2 + 1.6, (hip[1] + ch[1]) / 2, 9.4], [ch[0], ch[1], 9], [ch[0] + 2, ch[1] - 5, 6]], RAW, { smooth: true });
  // Muscle, laid bare: the strands run from the shoulder down.
  for (const [x0, y0, x1, y1] of [[-3, -8, 2, 2], [0, -9, 5, 1], [-6, -3, -3, 5], [3.4, -7, 7.6, 0]] as const) f.carve([[ch[0] + x0, ch[1] + y0], [ch[0] + (x0 + x1) / 2 + 0.8, ch[1] + (y0 + y1) / 2], [ch[0] + x1, ch[1] + y1]], -1.2, 0);
  for (const [x0, y0, x1, y1] of [[-4.4, -7, 0.6, 2], [2, -8, 6.4, 0]] as const) f.carve([[ch[0] + x0, ch[1] + y0], [ch[0] + x1, ch[1] + y1]], 0.8, 0);
  // An apron that will stand up by itself, a belt of tools.
  const wd = a.fall > 1 ? 4 : 0;
  f.cloth([[hip[0] - 3.4, hip[1] - 5], [hip[0] - 3, hip[1] + 4], [hip[0] - 2 - (a.hit ? 3 : 0), -3 - wd]], [[hip[0] + 8.4, hip[1] - 6], [hip[0] + 9, hip[1] + 3], [hip[0] + 8 - (a.hit ? 3 : 0), -3.6 - wd]], APRON, { folds: 1.6, torn: 0.3, seed: 9, deep: 0.6, phase: a.w * 0.2 });
  for (const [x, y] of [[1, 2], [3, 4], [2, 5], [5, 1], [6, 6], [4, 8]] as const) f.spot(hip[0] + x, hip[1] + y, hex(y > 4 ? '#6e1719' : '#96211f'), true);
  f.limb([[hip[0] - 6.6, hip[1] - 3.6, 1.1], [hip[0] + 2, hip[1] - 4.4, 1.2], [hip[0] + 8.6, hip[1] - 6.4, 1.1]], PLANK, { smooth: true, bias: 0.6 });
  f.gem(hip[0] + 2, hip[1] - 4.4, 1, mat('metal', '#241318 #92602c #f2cd74'), IRON);
  f.limb([[hip[0] - 4, hip[1] - 2.6, 0.6], [hip[0] - 4.4, hip[1] + 3, 0.6]], IRON, { bias: 1 });
  // The head: a sack of somebody's cheek, sewn over one eye.
  const x = Math.round(hd[0]),
    y = Math.round(hd[1]);
  const face = (): void => {
    f.limb([[ch[0] + 4, ch[1] - 6, 4], [x - 2, y + 2, 3.4]], RAW, { bias: -0.6 });
    f.ball(x, y, 4.8, 5.2, SKINS, { rot: 0.2 });
    f.limb([[x - 2.4, y - 3.6, 2], [x - 5, y - 5.4, 1.3], [x - 7, y - 4 + br * 0.4, 0.5]], SKINS, { smooth: true, bias: 0.4 });
    f.carve([[x - 3.4, y - 3], [x - 1, y + 1], [x - 2.4, y + 4]], -1.3, 0);
    for (const i of [0, 1, 2]) f.wire([[x - 3.4 + i * 0.6, y - 1.6 + i * 2], [x - 1 + i * 0.4, y - 2 + i * 2]], BONE, 3);
    f.stamp(['kkkk', 'keek', '.kk.'], x + 0, y - 2, { k: DARK, e: hot ? FURYHOT : a.fall > 1 ? hex('#5e2018') : FURY });
    f.stamp(a.tell || a.hit || a.fall ? ['kkkkk', 'tktkt', 'kkkkk'] : ['tktkt'], x - 0.6, y + 2, { k: DARK, t: [BONE, 4] });
    if (a.fall < 2) f.glow(x + 2, y - 1, hot ? 8 : 5, FURY, 0.4);
  };
  if (!a.tell) face();
  // The arm it works with, twice the other, wrapped in chain.
  const shN: Pt = [ch[0] - 2, ch[1] - 4],
    e = elbow(shN, hand, 11, 11, 1);
  cleaver(f, hand, an, 1, true);
  f.limb([q3(shN, 5.6), q3(along(shN, e, 0.5), 5), q3(e, 3.6)], RAW, { smooth: true, bias: 0.3 });
  f.limb([q3(e, 3.6), q3(along(e, hand, 0.35), 4.2), q3(hand, 2.6)], RAW, { smooth: true, bias: 0.4 });
  f.carve([[shN[0] - 1.6, shN[1] - 3], along(shN, e, 0.6), e], -1.2, 0);
  f.carve([[shN[0] + 1.4, shN[1] - 3.4], [along(shN, e, 0.6)[0] + 1.6, along(shN, e, 0.6)[1]]], 0.9, 0);
  for (const t of [0.42, 0.62, 0.82]) {
    const c = along(e, hand, t),
      d = turn([0, 3.6], Math.atan2(hand[1] - e[1], hand[0] - e[0]));
    chain(f, [c[0] - d[0], c[1] - d[1]], [c[0] + d[0], c[1] + d[1]], 0.4, IRON);
  }
  f.ball(hand[0], hand[1], 2.7, 2.5, RAW, { bias: 0.5 });
  if (a.tell) face();
  return f;
}

// ── Veilstalker: manners, a mask, and a mantis ───────────────────────────────
const VEIL = mat('cloth', '#0c0818 #1c1332 #342455 #543c84 #8162b8 #b59be4');
const LIMB = mat('chitin', '#0b0814 #1b152c #332a4c #54487a #8878b4 #d2c6f2');
const PORCELAIN = mat('bone', '#3a3050 #7d7290 #b9afc0 #e6dfe2 #ffffff');
const VIOLET = hex('#b48cff');
function mask(f: Figure, x: number, y: number, bright: boolean, dead: boolean): void {
  f.stamp(['.333.', '34443', '34k4k', '34E4E', '3v443', '3v4k.', '.344.', '..3..'], x - 2, y - 4, { 3: [PORCELAIN, 2], 4: [PORCELAIN, 4], k: hex('#2a1c40'), E: dead ? hex('#4a3a6a') : bright ? WHITE : VIOLET, v: hex('#8f6ad0') });
  f.dot(x - 2, y - 2, BRASS, 4);
}
function veilstalker(a: Act): Figure {
  const f = small();
  const br = S(a.w);
  let hip: Pt = [-3, -16],
    ch: Pt = [0, -25 + br * 0.4],
    hd: Pt = [5, -33 + br * 0.6],
    hand: Pt = [9, -19],
    an = -0.5,
    haF: Pt = [6, -13 + br],
    fl = 0.3,
    bright = false;
  let fN: Pt3 = [-5, 0, 0],
    fF: Pt3 = [2, 0, 0];
  if (a.step >= 0) {
    const l = step(a.step, 6.6, 4.6),
      r = step(a.step + 0.5, 6.6, 4.6);
    fN = [-3 + l[0], l[1], l[2]];
    fF = [-1 + r[0], r[1], r[2]];
    hip = [-3, -16 - S(a.w * 2) * 0.7];
    ch = [1, -24.6 - S(a.w * 2 + 0.4) * 0.7];
    hd = [7 + S(a.w * 2 + 1) * 0.5, -32 - S(a.w * 2 + 0.6) * 0.6];
    hand = [10 + S(a.w), -18];
    an = -0.4;
    fl = 0.9;
  } else if (a.tell) {
    const t = a.tell;
    hip = [-5 - t, -15];
    ch = [-4 - t * 2, -23.6];
    hd = [0 - t, -31.6];
    hand = [-6 - t * 5, -23 - t];
    an = 0.02;
    haF = [9 + t * 3, -21 - t * 2];
    fN = [-11, 0, 0];
    fF = [4, 0, 0];
    bright = t > 0.5;
    fl = 0.1;
  } else if (a.hit) {
    const k = a.hit === 1 ? 1 : 0.75;
    hip = [3 * k, -12.6];
    ch = [10 * k, -18.4];
    hd = [16 * k, -24];
    hand = [21 * k, -12];
    an = 0.06;
    haF = [-4, -26];
    fN = [-12, 0, 0.5];
    fF = [14, 0, 0];
    bright = true;
    fl = 2;
  } else if (a.rest) {
    hip = [-3, -14];
    ch = [4, -20];
    hd = [11, -23.6 + a.rest];
    hand = [13, -8];
    an = 0.7;
    haF = [2, -9];
    fl = 0.3;
  } else if (a.fall) {
    if (a.fall === 1) {
      hip = [-4, -13];
      ch = [-6, -22];
      hd = [-4, -31];
      hand = [6, -27];
      an = -1.2;
      haF = [5, -23];
    } else {
      hip = [-6, -4];
      ch = [3, -5];
      hd = [12, -3.6];
      hand = [14, -1.4];
      an = 0.02;
      haF = [8, -1];
      fN = [-15, 0, 0.6];
      fF = [-12, 0, 0.6];
      fl = 0.6;
    }
  }
  // Three-jointed legs that bend the wrong way last.
  const leg = (h: Pt, [x, y, t]: Pt3): void => {
    const hock: Pt = [x - 2.6, y - 5.4],
      k = elbow(h, hock, 7.6, 7, -1);
    f.limb([q3(h, 1.7), q3(k, 1)], LIMB);
    f.limb([q3(k, 1.1), q3(hock, 0.8)], LIMB);
    f.limb([q3(hock, 0.9), [x, y - 0.8, 0.6], [x + 2.6, y - 0.6 + t, 0.4]], LIMB, { bias: 0.4 });
    f.limb([q3(k, 0.7), [k[0] + 2, k[1] - 1.6, 0.35]], LIMB, { bias: 0.8 });
  };
  const wv = S(a.w + 1) * 0.9;
  // The veil: from the crown to the ground, and the wind is always behind it.
  f.cloth([[hd[0] - 2, hd[1] - 5], [ch[0] - 6 - fl * 3, ch[1] + 4 + wv], [hip[0] - 7 - fl * 6, Math.min(-1, hip[1] + 13 - fl * 2 + wv)]], [[hd[0] + 2, hd[1] - 5], [ch[0] + 0.6 - fl, ch[1] + 3], [hip[0] + 0.6 - fl * 5, Math.min(-1, hip[1] + 11 - fl)]], VEIL, { folds: 3, phase: a.w * 0.6, torn: 0.7, seed: 4, deep: 1, bias: -0.3 });
  f.shade = -1;
  leg([hip[0] + 1.4, hip[1]], fF);
  // The far hand, always offering.
  const shF: Pt = [ch[0] + 2, ch[1] - 1],
    eF = elbow(shF, haF, 8, 9, 1);
  f.limb([q3(shF, 1.2), q3(eF, 0.8)], LIMB);
  f.limb([q3(eF, 0.9), q3(haF, 0.6)], LIMB);
  claws(f, haF, a.tell ? -0.3 : 0.6, 4.4, LIMB, 4, 0.3, 0.5);
  f.shade = 0;
  leg(hip, fN);
  // Wasp's waist under a coat with tails.
  f.limb([q3(hip, 2.2), q3(along(hip, ch, 0.4), 1.3), q3(ch, 3.2), [ch[0] + 0.6, ch[1] - 2.4, 2]], LIMB, { smooth: true });
  for (const t of [0.35, 0.55, 0.75]) f.carve([[along(hip, ch, t)[0] - 2.6, along(hip, ch, t)[1]], [along(hip, ch, t)[0] + 2.6, along(hip, ch, t)[1] - 0.6]], -1.2);
  f.cloth([[ch[0] - 3, ch[1] - 2], [hip[0] - 3.4, hip[1] - 1], [hip[0] - 6 - fl * 3, hip[1] + 9 + wv]], [[ch[0] - 0.6, ch[1] - 1], [hip[0] + 0.2, hip[1] - 1], [hip[0] - 2.6 - fl * 2, hip[1] + 7]], VEIL, { folds: 1.6, phase: a.w * 0.5, torn: 0.5, seed: 11, bias: 0.6 });
  f.dot(ch[0] + 2.2, ch[1] + 0.6, BRASS, 4);
  f.dot(ch[0] + 1.6, ch[1] + 3, BRASS, 3);
  // The neck is far too long.
  f.limb([[ch[0] + 0.8, ch[1] - 2.6, 1.2], [ch[0] + 0.4, hd[1] + 5.4, 0.9], [hd[0] - 1, hd[1] + 2, 1]], LIMB, { smooth: true, bias: -0.4 });
  const x = Math.round(hd[0]),
    y = Math.round(hd[1]);
  f.poly([[x - 4.4, y + 3], [x - 4, y - 3.4], [x - 1, y - 6.4], [x + 3, y - 5], [x + 1, y - 2], [x - 0.6, y + 5]], VEIL, { round: 1.8, bias: 0.6 });
  mask(f, x + 1, y, bright, a.fall > 1);
  if (a.fall < 2) f.glow(x + 2, y, bright ? 7 : 4, VIOLET, 0.3);
  // The needle.
  const q = (u: number, v: number): Pt => turn([hand[0] + u, hand[1] + v], an, hand);
  f.limb([q3(q(-3.6, 0), 0.6), q3(q(2, 0), 0.8), q3(q(9, 0), 0.6), q3(q(19, 0), 0.3)], PORCELAIN, { bias: 0.6 });
  f.wire([q(1.6, -2), q(1.6, 2)], BRASS, 4);
  if (bright) f.spot(...q(18, 0), WHITE);
  const shN: Pt = [ch[0] - 1, ch[1] - 1],
    e = elbow(shN, hand, 8.4, 9.2, 1);
  f.limb([q3(shN, 1.8), q3(e, 0.9)], LIMB, { bias: 0.5 });
  f.limb([q3(e, 1.1), q3(hand, 0.8)], LIMB, { bias: 0.6 });
  f.limb([q3(e, 0.8), [e[0] - 2.4, e[1] - 1.4, 0.35]], LIMB, { bias: 1 });
  claws(f, hand, an + 0.5, 2.6, LIMB, 3, 0.5, 0.5);
  return f;
}

// ── Plague Bloat: the doctor who would not give it back ──────────────────────
const COAT = mat('leather', '#0e0d10 #201e20 #383430 #585046 #807460 #ac9f80');
const SAC = mat('flesh', '#1d2010 #434a18 #7c8428 #b8bb48 #e8e684 #fffbd0');
const PLAGUE = hex('#d6e05a');
const RUBY = mat('gem', '#3a0a10 #8a1c20 #e0523a #ffc89a');
function bloat(a: Act): Figure {
  const f = small();
  const br = S(a.w);
  let s = 1 + br * 0.03,
    y0 = -13.6,
    sh = 0,
    hd: Pt = [4, -26.6 + br * 0.5];
  let fN: Pt3 = [-4, 0, 0],
    fF: Pt3 = [4, 0, 0],
    haN: Pt = [11, -10 + br],
    haF: Pt = [13, -14 + br];
  if (a.step >= 0) {
    const l = step(a.step, 4.4, 3),
      r = step(a.step + 0.5, 4.4, 3);
    fN = [-3 + l[0], l[1], l[2]];
    fF = [3 + r[0], r[1], r[2]];
    y0 = -13.6 - Math.abs(S(a.w)) * 1.4;
    sh = S(a.w) * 1.3;
    hd = [4 + S(a.w + 0.6) * 1.6, -26.4 - Math.abs(S(a.w - 0.4)) * 1.4];
    haN = [11 - S(a.w) * 2, -10];
    haF = [13 + S(a.w) * 2, -13];
  } else if (a.tell) {
    s = 1.04 + a.tell * 0.26;
    y0 = -14.6 - a.tell * 1.6;
    sh = [0, 1, -1][Math.round(a.tell * 2)]!;
    hd = [3 - a.tell * 1.4, -28.6 - a.tell * 4.6];
    haN = [13 + a.tell * 3, -20 - a.tell * 8];
    haF = [-9 - a.tell * 3, -22 - a.tell * 6];
  } else if (a.fall) {
    y0 = -12 + a.fall * 2.4;
    s = 1 - a.fall * 0.14;
    hd = [6 + a.fall * 2, -25 + a.fall * 6];
    haN = [13, -8 + a.fall * 2];
    haF = [16, -6 + a.fall * 1.6];
  } else if (a.rest) {
    hd = [6, -24.6 + a.rest * 0.6];
  }
  const boot = (hx: number, [x, y, t]: Pt3, far: boolean): void => {
    f.shade = far ? -1.1 : 0;
    f.limb([[hx, -9, 1.9], [x, y - 3, 1.3]], COAT);
    f.poly([turn([x - 1.6, y - 3.4], t, [x, y]), turn([x + 1.2, y - 3.4], t, [x, y]), turn([x + 4, y - 1.4], t, [x, y]), turn([x + 4, y - 0.4], t, [x, y]), turn([x - 1.8, y - 0.4], t, [x, y])], COAT, { round: 1.2, bias: 0.6 });
    f.shade = 0;
  };
  if (a.hit) {
    // It was the blow: a coat with nothing in it, and a mask in the air.
    const k = a.hit;
    boot(3, [6, 0, 0], true);
    boot(-3, [-5, 0, 0], false);
    f.cloth([[-7 - k * 2, -17 - k], [-13 - k * 2, -9], [-10 - k * 3, -1]], [[-3, -13], [-6, -6], [-4, -1]], COAT, { folds: 2, torn: 0.6, seed: 3, deep: 0.9 });
    f.cloth([[4, -13], [6, -7], [5, -1]], [[8 + k * 2, -18 - k], [14 + k * 2, -10], [12 + k * 3, -1]], COAT, { folds: 2, torn: 0.6, seed: 7, deep: 0.9 });
    for (const [x, r] of [[-5, -0.6], [-2, -0.2], [2, 0.2], [5, 0.6]] as const) f.limb([[x * 0.6, -5, 1], [x * 1.3, -11, 0.9], [x * 1.5 + r * 6, -17 + Math.abs(x) - k, 0.4]], BONE, { smooth: true });
    f.ball(0, -4, 5, 2.6, SAC, { bias: -1 });
    f.dy = -k * 4;
    f.dx = -2;
    beak(f, 3, -30, k === 1);
    f.dx = f.dy = 0;
    return f;
  }
  boot(3, fF, true);
  const arm = (sh_: Pt, h: Pt, far: boolean): void => {
    f.shade = far ? -1.1 : 0;
    const e = elbow(sh_, h, 6.6, 7, 1);
    f.limb([q3(sh_, 2.2), q3(e, 1.7), q3(along(e, h, 0.7), 1.8)], COAT, { bias: 0.3 });
    f.limb([q3(along(e, h, 0.62), 1.9), q3(along(e, h, 0.74), 1.9)], BRASS, { bias: -0.6 });
    claws(f, h, a.tell ? -1.4 : 0.9, 3.4, BONE, 4, 0.36, 0.6);
    f.shade = 0;
  };
  arm([6 + sh, y0 - 8], haF, true);
  boot(-3, fN, false);
  // Coat skirts, then the belly it can no longer button them over.
  f.cloth([[-7 + sh, y0 - 7], [-11.6 * s + sh, y0 + 3], [-9.6 + sh * 0.4, -2.4]], [[0 + sh, y0 - 7], [-2 + sh, y0 + 3], [-2 + sh * 0.4, -3]], COAT, { folds: 2, torn: 0.4, seed: 3, deep: 0.8 });
  const cx = 1.6 + sh,
    R = 9.4 * s;
  f.ball(cx, y0, R, R * 0.98, SAC);
  // Lit from inside, with somebody curled up in the light.
  f.glow(cx + 1, y0 + 1, R * (0.95 + a.tell * 0.4), hex('#fff6a0'), 0.3 + a.tell * 0.4);
  f.one(() => {
    const m = mat('flat', ['#5d6420', '#4a5018']);
    f.ball(cx + 3, y0 - 2, 2.6, 2.4, m);
    f.limb([[cx + 2, y0, 1.6], [cx - 1, y0 + 3, 2], [cx + 2, y0 + 5.4, 1.4], [cx + 4.4, y0 + 3, 0.8]], m, { smooth: true });
  });
  f.spot(cx + 3.6, y0 - 2, hex('#20240c'));
  // Veins, and the seam he sewed himself.
  for (const [x0, yy, x1, y1] of [[-6, -4, -2, -7], [-7, 2, -4, 6], [6, 5, 3, 8]] as const) f.carve([[cx + x0 * s, y0 + yy * s], [cx + x1 * s, y0 + y1 * s]], -1.3, 0);
  f.carve([[cx - 3.4 * s, y0 - 8.4 * s], [cx - 4 * s, y0], [cx - 2 * s, y0 + 8.6 * s]], a.tell > 0.6 ? 2 : -1.6, 0);
  for (let i = -3; i <= 3; i++) f.wire([[cx - 5.4 * s, y0 + i * 2.4 * s], [cx - 2.6 * s, y0 + i * 2.4 * s - 0.6]], COAT, a.tell > 0.6 ? 5 : 1);
  for (const [x, y, r] of [[6.4, -5.6, 1.6], [-1, 7, 1.7], [7.6, 2.6, 1.3]] as const) f.gem(cx + x * s, y0 + y * s, r * s, RUBY);
  // The lapels, burst.
  f.poly([[-6.4 + sh, y0 - 9], [0 + sh, y0 - 10.6], [-1.6 + sh, y0 - 6], [-6 * s + sh, y0 + 2], [-8.4 * s + sh, y0 + 1]], COAT, { round: 1.6, bias: 0.7 });
  f.dot(-5 * s + sh, y0 - 1, BRASS, 4);
  f.limb([[-5 + sh, y0 - 9.4, 2.4], [1 + sh, y0 - 11, 2.2], [6.6 + sh, y0 - 9, 1.9]], COAT, { smooth: true, bias: 0.5 });
  beak(f, hd[0] + sh * 0.6, hd[1], a.tell > 0.5);
  arm([-4 + sh, y0 - 7.6], haN, false);
  return f;
}
/** The mask he worked in, its lens cracked, under a hat gone soft. */
function beak(f: Figure, hx: number, hy: number, hot: boolean): void {
  const x = Math.round(hx),
    y = Math.round(hy);
  f.ball(x, y, 4, 4.2, COAT, { bias: 0.4 });
  f.limb([[x + 2, y + 0.4, 2.6], [x + 6.4, y + 1.6, 1.8], [x + 10.6, y + 4.6, 0.6]], BONE, { smooth: true, bias: -0.2 });
  f.carve([[x + 3, y + 2], [x + 9, y + 4]], -1.3, 0);
  f.dot(x + 5, y + 0.6, BRASS, 4);
  f.dot(x + 7, y + 2, BRASS, 4);
  f.ball(x + 1.4, y - 0.6, 2.1, 2.1, BRASS);
  f.stamp(['eE', 'ee'], x + 1, y - 1, { e: hot ? hex('#fffbd0') : PLAGUE, E: WHITE });
  f.glow(x + 2, y, hot ? 8 : 4.6, PLAGUE, 0.36);
  f.limb([[x - 6.4, y - 3, 0.9], [x, y - 3.8, 1.1], [x + 6.6, y - 3.4, 0.8]], COAT, { smooth: true, bias: 0.8 });
  f.poly([[x - 3.8, y - 4], [x - 4, y - 8], [x - 0.6, y - 9.4], [x + 2.4, y - 7.6], [x + 3.4, y - 4]], COAT, { round: 1.8, bias: 0.2 });
  f.wire([[x - 3.8, y - 4.8], [x + 3.2, y - 4.8]], RAW, 2);
}

// ── The Cellarer: he kept the abbey's cellar until the cellar kept him ───────
const TONSURE = mat('flesh', '#171b26 #30384a #566470 #8a988c #c0c6a4 #f0efcc');
const HABIT = mat('cloth', '#140d12 #2a1a1f #46302d #674a3c #8f6c50 #bb9670');
const STAVE = mat('leather', '#160d10 #321d1a #573524 #825232 #ad7a48 #dcab6c');
const MOSS = mat('cloth', '#14201a #2b4230 #4d6b43 #7f9a58 #b8c47c');
function cellarer(a: Act): Figure {
  const f = large();
  const br = S(a.w);
  let H: Pt = [-16, -14],
    N: Pt = [6, -20 + br * 0.6],
    D: Pt = [24, -25 + br],
    jaw = 1,
    hot = 0;
  let haN: Pt = [22, 0],
    haF: Pt = [30, 0],
    foN: Pt = [-19, 0],
    foF: Pt = [-10, 0],
    roll = 0;
  if (a.run >= 0) {
    // A gallop on all fours: gathered, then flung out.
    const g = (o: number, x: number, r: number): Pt => {
      const [sx, sy] = step(a.run + o, r, 9);
      return [x + sx, sy];
    };
    const p = S(a.w),
      c = C(a.w);
    [haN, haF, foN, foF] = [g(0, 20, 15), g(0.12, 25, 15), g(0.5, -13, 14), g(0.62, -8, 14)];
    H = [-15 + c * 2, -16 + p * 3];
    N = [8 + c * 3, -20 - p * 3];
    D = [27 + c * 4, -22 - p * 3.6];
    roll = -p * 0.12;
    jaw = 2 + p;
    hot = 0.6;
  } else if (a.step >= 0) {
    const g = (o: number, x: number, r: number): Pt => {
      const [sx, sy] = step(a.step + o, r, 6);
      return [x + sx, sy];
    };
    [haN, haF, foN, foF] = [g(0, 22, 9), g(0.5, 27, 9), g(0.55, -16, 8), g(0.05, -12, 8)];
    const b = S(a.w * 2);
    H = [-16, -14 - b];
    N = [6, -20 + b];
    D = [24 + b, -25 + b * 1.4];
    roll = S(a.w) * 0.04;
  } else if (a.tell) {
    const t = a.tell;
    H = [-15, -13.6];
    N = [2 - t * 5, -23 - t * 10];
    D = [14 - t * 6, -28 - t * 13];
    haN = [18 - t * 6, -10 - t * 34];
    haF = [26 - t * 6, -12 - t * 30];
    foN = [-21, 0];
    foF = [-8, 0];
    roll = -0.16 - t * 0.28;
    jaw = 2 + t * 3;
    hot = t;
  } else if (a.hit) {
    const k = a.hit === 1 ? 1 : 0.7;
    H = [-12 + k * 2, -16];
    N = [11 + k * 4, -15.6];
    D = [28 + k * 4, -16.4];
    haN = [38 * k + 4, -0.6];
    haF = [44 * k + 4, -0.6];
    foN = [-28, 0];
    foF = [-19, 0];
    roll = 0.1;
    jaw = 4;
    hot = 1;
  } else if (a.rest) {
    N = [6, -16 + br * 0.5];
    D = [24, -13 + a.rest * 0.8];
    H = [-16, -12.6];
    haN = [22, 0];
    haF = [30, 0];
    jaw = 2;
    roll = 0.06;
  } else if (a.fall) {
    H = a.fall === 1 ? [-15, -11] : [-16, -5.6];
    N = a.fall === 1 ? [2, -19] : [6, -6];
    D = a.fall === 1 ? [8, -33] : [22, -4.6];
    haN = a.fall === 1 ? [16, -36] : [27, -0.6];
    haF = a.fall === 1 ? [25, -28] : [34, -0.6];
    foN = [-26, 0];
    foF = [-20, 0];
    roll = a.fall === 1 ? -0.4 : 0.02;
    jaw = 4;
  }
  const leg = (hip: Pt, foot: Pt): void => {
    const k = elbow(hip, [foot[0], foot[1] - 2], 12, 13, -1);
    f.limb([q3(hip, 4.2), q3(along(hip, k, 0.5), 3.4), q3(k, 2.3)], TONSURE, { smooth: true });
    f.limb([q3(k, 2.3), q3(along(k, foot, 0.35), 2.5), [foot[0], foot[1] - 2.2, 1.3]], TONSURE, { smooth: true });
    f.ball(k[0], k[1], 2.2, 2.1, TONSURE, { bias: 0.8 });
    f.limb([[foot[0] - 1, foot[1] - 1.4, 1.3], [foot[0] + 5, foot[1] - 1, 0.9]], TONSURE);
    claws(f, [foot[0] + 4.4, foot[1] - 1], 0.1, 3, OLD, 2, 0.3, 0.6);
  };
  const arm = (sh: Pt, hand: Pt): void => {
    const w: Pt = [hand[0] - 2, hand[1] - 2.4],
      e = elbow(sh, w, 16, 17, -1);
    f.limb([q3(sh, 3.8), q3(along(sh, e, 0.4), 3.2), q3(e, 1.9)], TONSURE, { smooth: true });
    f.limb([q3(e, 2), q3(along(e, w, 0.35), 2.7), q3(w, 1.5)], TONSURE, { smooth: true });
    f.carve([along(sh, e, 0.2), along(sh, e, 0.8)], -1, 0);
    f.ball(e[0], e[1], 2.1, 2, TONSURE, { bias: 0.9 });
    // A shackle, its chain long gone.
    f.limb([q3(along(e, w, 0.72), 2.3), q3(along(e, w, 0.84), 2.3)], IRON, { bias: 0.4 });
    f.ball(w[0], w[1], 2, 1.9, TONSURE, { bias: 0.4 });
    claws(f, [w[0] + 1, w[1] + 0.6], a.tell ? -1 : a.hit ? 0.1 : 0.45, 8.6, BONE, 4, 0.36, 1);
  };
  f.shade = -1.2;
  leg([H[0] + 3, H[1]], foF);
  arm([N[0] + 3, N[1]], haF);
  f.shade = 0;
  const mid = along(H, N, 0.45);
  // Rags of a habit, then the starved barrel of him.
  f.cloth([[H[0] - 4, H[1] - 4], [H[0] - 7 - (a.run >= 0 ? 5 : 0), H[1] + 5], [H[0] - 8 - (a.run >= 0 ? 9 : 0) + br, Math.min(-1, H[1] + 13)]], [[mid[0] + 4, mid[1] - 3], [mid[0] + 2, mid[1] + 5], [mid[0] - 1 - (a.run >= 0 ? 6 : 0), Math.min(-2, mid[1] + 12)]], HABIT, { folds: 3, torn: 0.8, seed: 4, deep: 0.9, phase: a.w * 0.4 });
  f.limb([q3(H, 5.6), [mid[0], mid[1] - 1.6, 4.4], [N[0] - 2, N[1], 7], [N[0] + 4, N[1] - 1.6, 5]], TONSURE, { smooth: true });
  for (let i = 0; i < 5; i++) {
    const c = along([mid[0] + 1, mid[1]], [N[0] + 4, N[1]], i / 4.4);
    f.carve([[c[0], c[1] - 3], [c[0] + 1.6, c[1] + 1], [c[0] - 0.4, c[1] + 5]], -1.5, 0);
    f.carve([[c[0] + 1, c[1] - 3], [c[0] + 2.6, c[1] + 1], [c[0] + 0.6, c[1] + 5]], 0.8, 0);
  }
  // The cask: he was told to guard it, and it has grown into him.
  const base = along(H, N, 0.36),
    an = Math.atan2(N[1] - H[1], N[0] - H[0]) * 0.75 + roll,
    c0: Pt = [base[0], base[1] - 14.4],
    K = (x: number, y: number): Pt => turn([c0[0] + x, c0[1] + y], an, c0);
  if (a.fall < 3) {
    const side = (s: number): Pt[] => [K(-15, s * 7), K(-9, s * 9.4), K(0, s * 10.2), K(9, s * 9.4), K(15, s * 7)];
    f.poly([...side(-1), K(16, 0), ...side(1).reverse(), K(-16, 0)], STAVE, { round: 7 });
    for (const y of [-6.4, -2.6, 1.6, 5.8]) f.carve([K(-14, y * 0.78), K(-7, y * 0.96), K(0, y), K(7, y * 0.96), K(14, y * 0.78)], -1.5, 0.8);
    for (const [x, y] of [[-6, -4], [4, 3], [8, -4.6], [-10, 3.6]] as const) f.carve([K(x, y), K(x + 4, y + 0.2)], -1, 0);
    for (const x of [-11.4, -4, 4.6, 11.6]) {
      const h = 9.9 - (x / 15) ** 2 * 3;
      f.limb([q3(K(x, -h), 1), q3(K(x + 1.2, 0), 1.1), q3(K(x, h), 1)], IRON, { smooth: true, bias: 0.2 });
      f.dot(...K(x + 1, -2), IRON, 5);
    }
    // Moss, candle ends, and a tap that will not stop.
    f.limb([q3(K(-13, -7.6), 1.6), q3(K(-6, -10), 2.2), q3(K(1, -10.6), 1.4)], MOSS, { smooth: true });
    for (const [x, h] of [[-9, 4], [-6, 6], [-3, 3]] as const) {
      f.limb([q3(K(x, -11), 1), q3(K(x, -11 - h), 0.8)], BONE, { bias: 0.3 });
      if (a.fall < 1) {
        f.spot(...K(x, -12.4 - h), hex('#fff2b0'));
        f.spot(...K(x + br * 0.4, -13.4 - h), hex('#ffb04a'));
      }
    }
    if (!a.fall) f.glow(...K(-6, -15), 7, hex('#ffb04a'), 0.24);
    f.limb([q3(K(-16, 3), 1.2), q3(K(-19, 3), 1.1), q3(K(-19.6, 5.6), 0.9)], BRASS, { smooth: true });
    f.limb([q3(K(-17.6, 1.4), 0.7), q3(K(-17.6, -0.8), 0.7)], BRASS);
    const tap = K(-19.6, 7);
    for (let i = 0; i < 4; i++) f.spot(tap[0] + (i > 2 ? 0.6 : 0), tap[1] + i * 2 + ((a.w * 1.2) % 2), hex(i % 2 ? '#7a1626' : '#b8283a'));
    chain(f, K(-8, 9), [H[0] + 1, H[1] + 5], 2, IRON);
    chain(f, K(9, 9), [N[0] + 1, N[1] + 6], 2, IRON);
  }
  leg(H, foN);
  if (!a.tell) arm([N[0] - 1, N[1] - 1], haN);
  // Collar, keys, and the neck stretched out of it.
  f.limb([[N[0] + 3, N[1] - 2, 4.2], [D[0] - 4, D[1] + 1, 2.8]], TONSURE, { bias: -0.4 });
  const co = along([N[0] + 3, N[1] - 2], D, 0.32),
    ca = Math.atan2(D[1] - N[1], D[0] - N[0]);
  f.limb([q3(turn([co[0], co[1] - 5], ca, co), 1.5), q3(turn([co[0] + 1.6, co[1]], ca, co), 1.7), q3(turn([co[0], co[1] + 5], ca, co), 1.5)], IRON, { smooth: true, bias: 0.4 });
  const ring: Pt = [turn([co[0], co[1] + 7], ca, co)[0] + br * 0.5, turn([co[0], co[1] + 7], ca, co)[1] + 1];
  if (a.fall < 2) {
    f.limb([[ring[0] - 2.4, ring[1] + 1, 0.5], [ring[0], ring[1] + 3.4, 0.5], [ring[0] + 2.4, ring[1] + 1, 0.5], [ring[0], ring[1] - 1, 0.5]], BRASS, { smooth: true, bias: 0.6 });
    for (const [i, k] of [-0.5, -0.1, 0.35].entries()) {
      const e: Pt = [ring[0] + S(k + br * 0.16) * (6 + i), ring[1] + 3 + C(k) * (5.4 + (i % 2) * 1.6)];
      f.wire([[ring[0], ring[1] + 3], e], BRASS, 3 + (i % 2));
      f.wire([[e[0], e[1]], [e[0] + 1.6, e[1]]], BRASS, 4);
      f.dot(e[0] + 1, e[1] - 1, BRASS, 5);
    }
  }
  // Tonsured skull; a mouth that has eaten the bottles too.
  const x = Math.round(D[0]) - 7,
    y = Math.round(D[1]) - 8,
    j = Math.round(jaw);
  const pal = { 0: [TONSURE, 0], 1: [TONSURE, 1], 2: [TONSURE, 2], 3: [TONSURE, 3], 4: [TONSURE, 4], 5: [TONSURE, 5], k: DARK, e: hot > 0.5 ? GRAVEHOT : a.fall > 1 ? hex('#33502e') : GRAVE, t: hex('#8fd0a0'), T: hex('#e6ffe0'), h: [HABIT, 2], H: [HABIT, 3], r: hex('#4a1420') } as const;
  const gum = Array.from({ length: j }, () => '...krrrrrrrk....');
  f.stamp([...gum, '...tkTktkTkt....', '..1T2t3T3t3T....', '..12233333332...', '...1122222211...', '....11111.......'], x + 1, y + 11, pal);
  f.stamp(['.....23444......', '...2344555443...', '..234455555544..', '.hH344555555443.', 'hHh34kkk445kk43.', 'HhH3kkekk4kek43.', 'hHh3kkeek4kee43.', '.hH33kkk34kkk33.', '.1h2333344k4333.', '..h1223344444432', '...123T3t3T3t3t.', '....1tktkTktkT..'], x, y, pal);
  f.carve([[x + 8, y + 1], [x + 9, y + 3], [x + 7, y + 4]], -1.4, 0);
  if (a.fall < 2) f.glow(x + 9, y + 6, hot ? 11 : 7, GRAVE, 0.34);
  if (a.tell) arm([N[0] - 1, N[1] - 1], haN);
  return f;
}

// ── The Ninth King's Lamp: the robe still walks its rounds ───────────────────
const ROYAL = mat('cloth', '#0d0820 #1f1340 #3a2266 #5c3a90 #8a62bc #c09ce6');
const ERMINE = mat('cloth', '#2f2a3c #625c6e #9c96a0 #d2ccc8 #fbf6ea');
function ninthLamp(a: Act): Figure {
  const f = large();
  const br = S(a.w),
    w = a.w;
  let hd: Pt = [4, -56 + br * 0.8],
    lean = br * 0.5,
    haN: Pt = [19, -36 + br],
    staff = 0.04,
    haF: Pt = [-14, -26],
    heat = 1,
    drop = 0,
    open = 0.5;
  if (a.tell) {
    const t = a.tell;
    hd = [2 - t * 2, -57 - t * 2.6];
    haN = [18 + t * 2, -40 - t * 16];
    haF = [-16 - t * 4, -36 - t * 18];
    lean = -t * 2.4;
    heat = 1 + t;
    open = 0.5 + t * 0.7;
    staff = -0.1 * t;
  } else if (a.hit) {
    hd = [9, -53];
    haN = [28 - a.hit * 2, -30 + a.hit * 2];
    haF = [22, -20];
    lean = 4;
    heat = a.hit === 1 ? 2.2 : 1.5;
    open = 1.1;
    staff = 0.5;
  } else if (a.rest) {
    hd = [8, -47 + a.rest];
    haN = [16, -22];
    haF = [-6, -14];
    lean = 2.6;
    heat = 0.4;
    open = 0.25;
    staff = 0.24;
  } else if (a.fall) {
    drop = [0, 3, 18, 26][a.fall]!;
    hd = [9 + a.fall, -52];
    haN = [15, -50 + a.fall * 8];
    haF = [-18, -46 + a.fall * 8];
    lean = -3;
    heat = [0, 1, 0.4, 0][a.fall]!;
    open = 0.8;
    staff = -0.5;
  }
  f.dy = drop;
  const o = (x: number, y: number): Pt => [x + lean * Math.max(0, (-y - 10) / 40), y];
  const light = (i: number): [Pt, number] => {
    // Nine lights go round him: one for each king, and his own.
    const t = (i / 9) * TAU + w / 9 + (a.tell ? a.tell * 0.5 : 0);
    return [[C(t) * (23 + a.tell * 5) + 1, -33 + S(t) * 8 - (i % 3) * 3], S(t)];
  };
  const drawLight = (i: number): void => {
    const [[x, y]] = light(i);
    f.spot(x, y - 2, TEALS[2]);
    f.spot(x, y - 1, WHITE);
    f.spot(x, y - 3 - (i % 2), TEALS[1]);
    f.dot(x, y, BONE, 4);
    f.dot(x, y + 1, BONE, 3);
    f.dot(x - 1, y + 1, BRASS, 3);
    f.dot(x + 1, y + 1, BRASS, 3);
  };
  if (a.fall < 2) for (let i = 0; i < 9; i++) if (light(i)[1] < 0) drawLight(i);
  // The back of the robe, and what trails.
  f.cloth([o(-10, -46), [-17 - br, -22], [-20 - br * 2 - open * 3, -2.4]], [o(11, -46), [15 + br * 0.4, -20], [15 + br + open * 3, -2.4]], ROYAL, { folds: 6, phase: w * 0.4, torn: 0.5, seed: 12, deep: 1, bias: -1.5 });
  // The far arm.
  const arm = (sh: Pt, h: Pt, dir: number): void => {
    const e = elbow(sh, h, 14, 14.6, 1);
    f.limb([q3(sh, 1.8), q3(e, 1.4)], OLD);
    f.limb([q3(e, 1.5), q3(h, 1.1)], OLD, { bias: 0.4 });
    const m = along(sh, e, 0.9);
    f.cloth([[sh[0] - 4, sh[1] - 2], [m[0] - 4.4, m[1] + 5], [m[0] - 5, m[1] + 12]], [[sh[0] + 3, sh[1] - 1], [m[0] + 3, m[1] - 1], [m[0] + 1.4, m[1] + 6]], ROYAL, { folds: 2, torn: 0.6, seed: 5, phase: w * 0.5, trim: ERMINE, trimRows: 1 });
    f.limb([q3(along(e, h, 0.6), 1.7), q3(along(e, h, 0.8), 1.7)], BRASS, { bias: 0.4 });
    claws(f, h, dir, 7, OLD, 4, 0.32, 0.8);
  };
  f.shade = -1.1;
  arm(o(8, -44), haF, a.tell ? -1.8 : a.hit ? 0.4 : 1.5);
  f.shade = 0;
  // Where the king was there is a lantern now: gothic, roofed, four lights burning behind old glass.
  const lx = 2 + lean * 0.5;
  const top = -44,
    bot = -13;
  f.poly([[lx - 6.4, top + 6], [lx + 6.4, top + 6], [lx + 7.4, bot], [lx - 7.4, bot]], mat('flat', ['#07161b']));
  if (heat > 0) {
    flame(f, lx, bot - 2, 4.6 * Math.min(1.4, heat), 18 * Math.min(1.3, heat), w * 2, TEALS.slice(0, heat > 0.6 ? 4 : 2));
    f.glow(lx, bot - 12, 15 + heat * 7, TEALS[1], 0.42);
  }
  for (const x of [-6.8, -2.3, 2.3, 6.8]) f.limb([[lx + x * 0.94, top + 5, 0.75], [lx + x * 1.08, bot, 0.75]], BRASS, { bias: x < 0 ? 0.6 : -0.2 });
  for (const x of [-4.5, 0, 4.5]) {
    f.limb([[lx + x - 2, top + 10, 0.5], [lx + x, top + 6.6, 0.6], [lx + x + 2, top + 10, 0.5]], BRASS, { smooth: true, bias: 0.4 });
    f.spot(lx + x, top + 16, mix(TEALS[2], WHITE, 0.4));
  }
  f.wire([[lx - 7, -27], [lx + 7, -27]], BRASS, 3);
  f.poly([[lx - 9, bot - 0.6], [lx + 9, bot - 0.6], [lx + 6, bot + 3.4], [lx - 6, bot + 3.4]], BRASS, { round: 1.8 });
  f.carve([[lx - 7, bot + 1.4], [lx + 7, bot + 1.4]], -1.4);
  f.limb([[lx, bot + 3, 2], [lx, bot + 6, 1], [lx, bot + 8.6, 0.5]], BRASS);
  for (const s of [-1, 1]) f.ball(lx + s * 7.6, bot + 2.4, 1, 1, BRASS, { bias: 0.6 });
  // The robe hangs open round it like a chapel door.
  f.cloth([o(-11, -47), [-15 - open * 2 - br * 0.4, -26], [-18 - open * 5 - br * 1.5, -1.6]], [o(-3, -47), [-5.4 - open * 4, -26], [-6 - open * 9 - br, -3]], ROYAL, { folds: 2.6, phase: w * 0.4, torn: 0.45, seed: 3, deep: 1, trim: ERMINE, trimRows: 2 });
  f.cloth([o(6, -47), [8.4 + open * 3, -26], [9 + open * 7 - br, -4]], [o(12, -47), [15 + open * 3, -24], [17 + open * 7 - br * 1.4, -2]], ROYAL, { folds: 2.2, phase: w * 0.4 + 2, torn: 0.45, seed: 8, deep: 1, trim: ERMINE, trimRows: 2, bias: -0.3 });
  for (let i = 0; i < 6; i++) {
    f.dot(-5.6 - open * (3 + i * 0.9) + lean * (0.6 - i * 0.1), -42 + i * 6, BRASS, i % 2 ? 3 : 5);
  }
  // Ermine, gone the colour of ash, with the black tails still in it.
  f.poly([o(-13, -44), o(-10, -50), o(-2, -52.6), o(6, -52), o(12, -49), o(14, -43.6), o(9, -40.6), o(4, -43), o(-2, -42), o(-8, -40)], ERMINE, { round: 3 });
  for (const [x, y] of [[-9, -45], [-5, -47.6], [-1, -45], [4, -47], [9, -44.6], [-11, -42]] as const) f.wire([o(x, y), o(x + 0.4, y + 1.6)], ROYAL, 0);
  f.gem(...o(1, -45.6), 1.7, mat('gem', '#0c3a44 #1f8a8a #8cf0dc #ffffff'), BRASS);
  // A king's head, or the shape a crown keeps.
  const [x, y] = [Math.round(hd[0]), Math.round(hd[1])];
  f.limb([q3(o(2, -49), 2), [x - 1, y + 5, 1.8]], OLD, { bias: -0.8 });
  const e = heat > 1 ? WHITE : heat > 0 ? TEALS[2] : hex('#1b4a4c');
  const jw = a.tell > 0.5 || a.hit || a.fall === 1 ? 2 : 0;
  f.stamp([...Array.from({ length: jw }, () => '..kkkkk'), '.2t3t3t', '.123443', '..1233.', '...12..'], x - 3, y + 4, { 1: [OLD, 1], 2: [OLD, 2], 3: [OLD, 3], 4: [OLD, 4], t: [BONE, 5], k: DARK });
  f.stamp(['..344554.', '.23445554', '.23445555', '12kkk44kk', '12kek4kek', '123kk4kk4', '.1233k433', '..2t4t4t4'], x - 4, y - 5, { 1: [OLD, 1], 2: [OLD, 2], 3: [OLD, 3], 4: [OLD, 4], 5: [OLD, 5], t: [BONE, 5], k: DARK, e });
  if (heat > 0) f.glow(x + 1, y, heat > 1 ? 9 : 5.4, TEALS[2], 0.36);
  // The beard burnt to a wick; the crown with nine points and one light.
  f.limb([[x + 1, y + 8 + jw, 1.4], [x + 2 + br * 0.4, y + 13 + jw, 1.2], [x + 1 + br, y + 18 + jw, 0.4]], ERMINE, { smooth: true });
  f.limb([[x - 5.6, y - 5, 1.3], [x, y - 3.8, 1.4], [x + 5.8, y - 5, 1.2]], BRASS, { smooth: true, bias: 0.4 });
  for (let i = -2; i <= 2; i++) {
    f.limb([[x + i * 2.7, y - 5.4, 1.1], [x + i * 3.1, y - 12 + Math.abs(i) * 1.6, 0.4]], BRASS, { bias: i < 0 ? 0.6 : 0 });
    f.dot(x + i * 2.7, y - 4.8, mat('gem', '#6e1420 #e0523a'), 1);
  }
  if (heat > 0) {
    f.spot(x, y - 14, TEALS[2]);
    f.spot(x, y - 13, WHITE);
    f.glow(x, y - 12, 7, TEALS[2], 0.4);
  }
  // The snuffer he carries before him.
  const q = (u: number, v: number): Pt => turn([haN[0] + u, haN[1] + v], staff, haN);
  f.limb([q3(q(0, 24), 0.8), q3(q(0, -17), 0.9)], BRASS, { bias: 0.2 });
  f.poly([q(-1.2, -23), q(1.2, -23), q(3.6, -16), q(-3.6, -16)], BRASS, { round: 1.8, bias: 0.4 });
  f.carve([q(-3, -17), q(3, -17)], -1.3);
  f.ball(...q(0, -24), 1.2, 1.2, BRASS, { bias: 0.8 });
  f.ball(...q(0, -8), 1.6, 1.3, BRASS, { bias: 0.4 });
  if (heat > 0) for (let i = 0; i < 4; i++) f.spot(...q(S(w * 2 + i) * 0.8, -14 + i), TEALS[i < 2 ? 3 : 2]);
  if (heat > 0) f.glow(...q(0, -14), 7, TEALS[2], 0.4);
  arm(o(-7, -45), haN, a.hit ? 0.5 : 0.1);
  if (a.fall < 2) for (let i = 0; i < 9; i++) if (light(i)[1] >= 0) drawLight(i);
  return f;
}

// ── The Foreman: the shift never ended ───────────────────────────────────────
const SOOT = mat('leather', '#0c0a11 #1e1a24 #38303a #5a4a4e #876b62 #bd9a80');
const PIG = mat('metal', '#0c0b13 #1f1d29 #3a3744 #5d5963 #8d888c #d2ccc4', undefined, '#7a3d26');
const HEARTH = [hex('#5e1a16'), hex('#b23a1c'), hex('#ff7a2e'), hex('#ffd27a')] as const;
function foreman(a: Act): Figure {
  const f = large();
  const br = S(a.w);
  let hip: Pt = [-1, -25],
    ch: Pt = [1, -45 + br * 0.6],
    hd: Pt = [13, -59 + br * 0.8],
    hand: Pt = [23, -27 + br * 0.6],
    an = 0.66,
    haF: Pt = [-17, -21],
    hot = 0.8 + br * 0.2;
  let fN: Pt3 = [-8, 0, 0],
    fF: Pt3 = [7, 0, 0];
  if (a.run >= 0 || a.step >= 0) {
    const u = a.run >= 0 ? a.run : a.step,
      R = a.run >= 0 ? 17 : 9,
      L = a.run >= 0 ? 10 : 5;
    const l = step(u, R, L),
      r = step(u + 0.5, R, L);
    const fast = a.run >= 0 ? 1 : 0;
    fN = [-2 + l[0], l[1], l[2]];
    fF = [2 + r[0], r[1], r[2]];
    const b = Math.abs(S(a.w));
    hip = [-2 + S(a.w), -25 - b * (1.6 + fast * 2)];
    ch = [2 + fast * 7 + S(a.w + 0.4) * 1.4, -44 + fast * 3 - b * (1.8 + fast * 2)];
    hd = [14 + fast * 9 + S(a.w + 0.8) * 1.4, -57.6 + fast * 6 - b * (1.8 + fast * 2)];
    hand = [23 + fast * 4 - S(a.w) * (2 + fast * 4), -28 - b * 2];
    an = 0.6 + S(a.w) * 0.12;
    haF = [-15 + S(a.w) * (4 + fast * 6), -24 - fast * 5];
    hot = 1 + fast * 0.3;
  } else if (a.tell) {
    const t = a.tell;
    hip = [-3, -24];
    ch = [-4 - t * 3, -45 - t * 1.6];
    hd = [6 - t * 3, -61 - t * 1.6];
    hand = [12 - t * 16, -48 - t * 24];
    an = -1.1 - t * 1.15;
    haF = [16 + t * 4, -44];
    fN = [-13, 0, 0];
    fF = [12, -t * 2.4, -t * 0.2];
    hot = 1 + t;
  } else if (a.hit) {
    const k = a.hit === 1 ? 1 : 0.75;
    hip = [2, -21];
    ch = [12 * k, -36];
    hd = [26 * k, -44];
    hand = [33 * k, -13 + a.hit];
    an = a.hit === 1 ? 0.08 : 0.2;
    haF = [-16, -34];
    fN = [-18, 0, 0.3];
    fF = [16, 0, 0];
    hot = 2;
  } else if (a.rest) {
    hip = [-1, -23];
    ch = [6, -38 + a.rest * 0.8];
    hd = [21, -47 + a.rest * 1.4];
    hand = [27, -10];
    an = 0.3;
    haF = [-6, -14];
    hot = 0.4;
  } else if (a.fall) {
    if (a.fall === 1) {
      hip = [-4, -19];
      ch = [-7, -40];
      hd = [-2, -58];
      hand = [18, -46];
      an = -0.8;
      haF = [-24, -44];
      hot = 1.6;
    } else {
      hip = [-13, -9];
      ch = [6, -13];
      hd = [25, -10];
      hand = [33, -5];
      an = 0.06;
      haF = [-19, -4];
      fN = [-28, 0, 0.4];
      fF = [-20, 0, 0.4];
      hot = a.fall === 2 ? 0.5 : 0;
    }
  }
  const leg = (h: Pt, [x, y, t]: Pt3): void => {
    const an_: Pt = [x, y - 5.4],
      k = elbow(h, an_, 11.4, 10.6, -1),
      r = (u: number, v: number): Pt => turn([x + u, y + v], t, [x, y]);
    f.limb([q3(h, 6.8), q3(k, 5.2), q3(an_, 3.6)], SOOT, { smooth: true });
    f.carve([along(h, k, 0.3), along(k, an_, 0.5)], -1, 0);
    // Iron boots, bolted.
    f.limb([q3(along(k, an_, 0.36), 4.4), q3(an_, 4)], PIG, { bias: 0.2 });
    f.poly([r(-4.4, -6), r(3, -6), r(9.4, -3.6), r(10, -0.4), r(-4.8, -0.4)], PIG, { round: 2.6, bias: 0.4 });
    f.carve([r(-4, -2.4), r(9.4, -2.4)], -1.4);
    f.dot(...r(4, -3.8), PIG, 5);
    f.ball(k[0] + 1.6, k[1] - 0.4, 3.2, 3.4, PIG, { bias: 0.4 });
  };
  // Far arm: iron from the elbow, ending in a grab hook on a chain.
  f.shade = -1.2;
  const shF: Pt = [ch[0] + 8, ch[1] - 5],
    eF = elbow(shF, haF, 14, 14, 1);
  f.limb([q3(shF, 5.6), q3(along(shF, eF, 0.5), 5), q3(eF, 3.6)], SOOT, { smooth: true });
  f.limb([q3(eF, 3.8), q3(haF, 3)], PIG);
  f.limb([[haF[0], haF[1] + 1, 1.2], [haF[0] + 0.8, haF[1] + 9, 1.2], [haF[0] + 6, haF[1] + 11.4, 1.2], [haF[0] + 8.4, haF[1] + 6.4, 0.5]], PIG, { smooth: true, bias: 1.4 });
  leg([hip[0] + 5, hip[1]], fF);
  f.shade = 0;
  leg([hip[0] - 4, hip[1]], fN);
  // The hill of his back, scarred in lines, and the spikes they drove in to steer him.
  f.limb([q3(hip, 9.4), [(hip[0] + ch[0]) / 2 + 1, (hip[1] + ch[1]) / 2 + 2, 11], [ch[0] - 1, ch[1], 15.4], [ch[0] + 4, ch[1] - 6, 10.4]], SOOT, { smooth: true });
  // The flue comes out between his shoulders. It draws well.
  const fx = ch[0] - 9,
    fy = ch[1] - 11;
  f.limb([[fx, fy + 3, 2.9], [fx - 2.4, fy - 7, 2.7], [fx - 1.4, fy - 13, 2.6]], PIG, { smooth: true, bias: 0.2 });
  f.limb([[fx - 5, fy - 13.6, 1.3], [fx + 2.2, fy - 14, 1.3]], PIG, { bias: 1 });
  for (const v of [-1, -6]) f.limb([[fx - 4.4 + v * 0.1, fy + v, 0.8], [fx + 2 + v * 0.1, fy + v - 0.8, 0.8]], PIG, { bias: 1 });
  if (hot > 0) {
    f.spot(fx - 1.6, fy - 14.4, HEARTH[2]);
    f.spot(fx - 0.6, fy - 14.4, HEARTH[1]);
    for (let i = 0; i < 6; i++) {
      const u = (i + (a.w / TAU) * 2) % 6;
      f.ball(fx - 2 - u * (a.run >= 0 ? 3.4 : 0.9) + S(a.w + i) * 0.8, fy - 16.4 - u * 2.2, 1.7 - u * 0.2, 1.4 - u * 0.17, mat('flat', [u < 2 ? '#4a4048' : u < 4 ? '#352e38' : '#262230']));
    }
  }
  for (const [x0, y0, x1, y1] of [[-10, -9, -4, 2], [-6, -12, 0, 0], [-1, -13, 5, 0], [-12, -3, -7, 8]] as const) {
    f.carve([[ch[0] + x0, ch[1] + y0], [ch[0] + (x0 + x1) / 2 + 1, ch[1] + (y0 + y1) / 2], [ch[0] + x1, ch[1] + y1]], -1.2, 0);
  }
  for (const [x, y, l] of [[-3, -14, 9], [2, -15.6, 7]] as const) {
    f.limb([[ch[0] + x, ch[1] + y, 1.5], [ch[0] + x - l * 0.55, ch[1] + y - l * 0.8, 0.5]], PIG, { bias: 0.4 });
    f.limb([[ch[0] + x - 1.8, ch[1] + y + 0.8, 0.9], [ch[0] + x + 1.8, ch[1] + y - 0.8, 0.9]], PIG, { bias: 1 });
  }
  // They put a hearth in him, so he would never stop for the cold.
  const gx = (hip[0] + ch[0]) / 2 + 8,
    gy = (hip[1] + ch[1]) / 2 - 4;
  f.poly([[gx - 6.4, gy - 6], [gx + 5.4, gy - 6.6], [gx + 7.2, gy], [gx + 5, gy + 6.4], [gx - 6, gy + 6.4], [gx - 8, gy]], PIG, { round: 1.8, bias: 0.4 });
  f.poly([[gx - 4.4, gy - 4], [gx + 3.8, gy - 4.4], [gx + 5, gy], [gx + 3.4, gy + 4.4], [gx - 4.2, gy + 4.4], [gx - 5.6, gy]], mat('flat', ['#14060a']));
  if (hot > 0) {
    HEARTH.forEach((c, i) => f.ball(gx - 0.4, gy + 1.6, 4.4 * (1 - i * 0.24) * Math.min(1.1, 0.7 + hot * 0.3), 3.6 * (1 - i * 0.24) * Math.min(1.2, 0.6 + hot * 0.4), mat('flat', [c === HEARTH[3] ? '#ffd27a' : c === HEARTH[2] ? '#ff7a2e' : c === HEARTH[1] ? '#b23a1c' : '#5e1a16'])));
    f.glow(gx, gy, 9 + hot * 6, HEARTH[2], 0.36);
  }
  for (const x of [-3, 0, 3]) f.wire([[gx + x - 0.4, gy - 4.4], [gx + x - 0.4, gy + 4.4]], PIG, 1);
  for (const [x, y] of [[-6.4, -4.4], [5.4, -5], [5.4, 4.8], [-6, 5]] as const) f.dot(gx + x, gy + y, PIG, 5);
  // Leather to the shins, stiff with slag; a belt of picks.
  const wd = a.fall > 1 ? 7 : 0;
  f.cloth([[hip[0] - 6, hip[1] - 2], [hip[0] - 6, hip[1] + 8], [hip[0] - 5 - (a.hit ? 5 : a.run >= 0 ? 4 : 0), -6 - wd]], [[hip[0] + 11, hip[1] - 3], [hip[0] + 12, hip[1] + 7], [hip[0] + 11 - (a.hit ? 5 : a.run >= 0 ? 5 : 0), -7 - wd]], APRON, { folds: 1.8, torn: 0.35, seed: 9, deep: 0.7, phase: a.w * 0.2 });
  for (const [x, y] of [[2, 5], [7, 9], [4, 12], [9, 4]] as const) f.spot(hip[0] + x, hip[1] + y, hex('#d8602a'), true);
  f.limb([[hip[0] - 10, hip[1] - 1, 1.6], [hip[0] + 2, hip[1] - 1.4, 1.8], [hip[0] + 11.6, hip[1] - 4, 1.6]], PLANK, { smooth: true, bias: 0.4 });
  f.ball(hip[0] + 4, hip[1] - 1.8, 2.8, 2.6, BRASS);
  f.carve([[hip[0] + 2.6, hip[1] - 1.8], [hip[0] + 5.4, hip[1] - 1.8]], -1.6);
  // The head they caged. Three candles; one still burns whatever the wind.
  const x = Math.round(hd[0]),
    y = Math.round(hd[1]);
  const caged = (): void => {
    f.limb([[ch[0] + 7, ch[1] - 8, 6], [x - 3, y + 3, 4.6]], SOOT, { bias: -0.7 });
    f.ball(x, y + 0.6, 6, 6.6, SOOT, { bias: -0.3 });
    f.stamp(['kkkkk', 'keeek', '.kkk.'], x + 0.4, y - 2, { k: DARK, e: hot > 1.3 ? hex('#ffe9b0') : hot > 0 ? hex('#ff9a3e') : hex('#4a1c14') });
    f.stamp(a.tell || a.hit || a.fall === 1 ? ['ktktk', 'kkkkk', 'tktkt'] : ['ktktk'], x + 0.4, y + 3, { k: DARK, t: [BONE, 4] });
    if (hot > 0) f.glow(x + 2.6, y - 1, hot > 1.3 ? 8 : 4, HEARTH[2], 0.26);
    for (const u of [-6.6, -2.2, 2.4, 6.6]) f.limb([[x + u * 0.5, y - 7, 0.7], [x + u * 1.08, y - 1, 0.75], [x + u * 0.94, y + 6.4, 0.7]], PIG, { smooth: true, bias: u < 0 ? 0.8 : 0.1 });
    for (const [v, r] of [[-7, 3.8], [-1.4, 7.2], [6.4, 6.4]] as const) f.limb([[x - r, y + v, 0.8], [x, y + v + 1, 0.9], [x + r, y + v, 0.8]], PIG, { smooth: true, bias: 0.6 });
    for (const [u, h, on] of [[-3.4, 3, 0], [0, 5, 1], [3.2, 2, 0]] as const) {
      f.limb([[x + u, y - 8, 1.2], [x + u, y - 8 - h, 1]], BONE, { bias: 0.4 });
      f.dot(x + u - 1, y - 6.4, BONE, 4);
      if (on && a.fall < 2) {
        const s = a.run >= 0 ? -2 : br * 0.5;
        f.spot(x + u, y - 9.6 - h, WHITE);
        f.spot(x + u + s * 0.4, y - 10.8 - h, HEARTH[3]);
        f.spot(x + u + s, y - 12 - h, HEARTH[2]);
        f.glow(x + u, y - 9 - h, 6, HEARTH[2], 0.26);
      }
    }
  };
  if (!a.tell) caged();
  // The great arm, and the thing it swings: half a cleaver, half a pick.
  const shN: Pt = [ch[0] - 3, ch[1] - 6],
    e = elbow(shN, hand, 17, 17, 1),
    q = (u: number, v: number): Pt => turn([hand[0] + u, hand[1] + v], an, hand);
  f.limb([q3(q(-9, 0), 1.5), q3(q(10, 0), 1.5)], PLANK, { bias: 0.4 });
  for (const u of [-6, -3, 6]) f.limb([q3(q(u, -1.6), 0.6), q3(q(u + 0.6, 1.6), 0.6)], BRASS, { bias: 0.4 });
  f.poly([q(9, -3.6), q(30, -5.4), q(33.4, -2), q(32.4, 9.6), q(28, 11.4), q(26.4, 9.4), q(23, 11.8), q(10, 10.4), q(8, 3)], PIG, { round: 2.6, bias: 0.4 });
  f.carve([q(10.4, 7), q(31.4, 6.6)], 1.5, 0);
  f.carve([q(11.4, -0.8), q(26, -2)], -1.5);
  f.carve([q(12, 2), q(18, 1.8), q(20, 3.6), q(25, 3)], -1.2);
  f.poly([q(12, -4), q(16, -4.4), q(12.6, -10), q(7, -13)], PIG, { round: 1.2, bias: 0.8 });
  f.ball(...q(28.6, 0.4), 1.7, 1.7, mat('flat', ['#0f0a10']));
  if (hot > 1.2) for (const [u, v] of [[12, 9.6], [16, 10], [20, 10.6], [24, 9.4], [31, 8.6]] as const) f.spot(...q(u, v), HEARTH[v > 10 ? 3 : 2], true);
  f.limb([q3(shN, 8.4), q3(along(shN, e, 0.5), 7.4), q3(e, 5)], SOOT, { smooth: true, bias: 0.3 });
  f.limb([q3(e, 5), q3(along(e, hand, 0.35), 6), q3(hand, 3.6)], SOOT, { smooth: true, bias: 0.4 });
  f.carve([[shN[0] - 1, shN[1] - 5], along(shN, e, 0.6), e], -1.2, 0);
  // His number, branded; the shoulder plate it was meant to be hidden by.
  f.poly([[shN[0] - 10, shN[1] + 1], [shN[0] - 7, shN[1] - 8], [shN[0] + 1, shN[1] - 11], [shN[0] + 7, shN[1] - 6], [shN[0] + 7, shN[1] + 0.4], [shN[0] - 1, shN[1] - 2.4]], PIG, { round: 3, bias: 0.4 });
  f.carve([[shN[0] - 8, shN[1] - 1.4], [shN[0] - 5, shN[1] - 6.4], [shN[0] + 1, shN[1] - 8.4], [shN[0] + 5.4, shN[1] - 4.4]], -1.5);
  for (const [u, v] of [[-7.6, -3], [-2, -9], [5, -7]] as const) f.dot(shN[0] + u, shN[1] + v, PIG, 5);
  for (const t of [0.4, 0.62, 0.84]) {
    const c = along(e, hand, t),
      d = turn([0, 5.4 - t], Math.atan2(hand[1] - e[1], hand[0] - e[0]));
    chain(f, [c[0] - d[0], c[1] - d[1]], [c[0] + d[0], c[1] + d[1]], 0.6, PIG);
  }
  f.ball(hand[0], hand[1], 4, 3.6, SOOT, { bias: 0.6 });
  for (const v of [-1.6, 0.2, 2]) f.carve([q(1.4, v), q(3.4, v)], -1.1, 0);
  if (a.tell) caged();
  return f;
}

// ── The Usher of the Undercrown: this way, please ────────────────────────────
const LIVERY = mat('cloth', '#0c0819 #1e1236 #38215c #5a3788 #8660b8 #bd98e8');
const LACE = mat('cloth', '#3a3148 #6f6680 #aaa0b0 #dcd4dc #ffffff');
function usher(a: Act): Figure {
  const f = large();
  const br = S(a.w);
  let hip: Pt = [-4, -24],
    ch: Pt = [-1, -39 + br * 0.5],
    hd: Pt = [4, -52 + br * 0.7],
    hand: Pt = [13, -29],
    an = 0.9,
    haF: Pt = [13, -36 + br],
    haB: Pt = [-10, -27],
    fl = 0.3,
    bright = false,
    bow = 0;
  let fN: Pt3 = [-7, 0, 0],
    fF: Pt3 = [3, 0, 0];
  if (a.run >= 0 || a.step >= 0) {
    const u = a.run >= 0 ? a.run : a.step,
      fast = a.run >= 0 ? 1 : 0;
    const l = step(u, fast ? 17 : 9, fast ? 10 : 5.4),
      r = step(u + 0.5, fast ? 17 : 9, fast ? 10 : 5.4);
    fN = [-3 + l[0], l[1], l[2]];
    fF = [-1 + r[0], r[1], r[2]];
    const b = S(a.w * 2);
    hip = [-4, -23.6 - b * (1 + fast)];
    ch = [2 + fast * 7, -37.6 + fast * 4 - b * (1 + fast)];
    hd = [8 + fast * 12, -49.6 + fast * 7 - b * (0.8 + fast)];
    hand = [15 + fast * 3 + S(a.w) * 2, -28];
    an = fast ? 0.06 : 0.7;
    haF = [16 + fast * 6, -34 + b];
    haB = [-10 - fast * 8, -28 - fast * 6];
    fl = 0.9 + fast * 1.4;
  } else if (a.tell) {
    const t = a.tell;
    hip = [-7 - t, -23];
    ch = [-7 - t * 2, -37];
    hd = [-3 - t * 2, -50];
    hand = [-11 - t * 7, -36 - t * 2];
    an = 0.02;
    haF = [14 + t * 5, -36 - t * 2];
    haB = [-13, -48 - t * 4];
    fN = [-17, 0, 0];
    fF = [7, 0, 0];
    bright = t > 0.5;
    fl = 0.1;
  } else if (a.hit) {
    const k = a.hit === 1 ? 1 : 0.75;
    hip = [5 * k, -18];
    ch = [16 * k, -27];
    hd = [26 * k, -36];
    hand = [33 * k, -18.4];
    an = 0.05;
    haF = [-3, -40];
    haB = [-9, -34];
    fN = [-19, 0, 0.5];
    fF = [21, 0, 0];
    fl = 2.4;
    bright = true;
  } else if (a.rest) {
    // He overreached, and covers it with a bow.
    bow = 1;
    hip = [-6, -23];
    ch = [4, -32 + br * 0.4];
    hd = [16, -31 + a.rest];
    hand = [15, -13];
    an = 1.2;
    haF = [2, -23];
    haB = [-15, -35];
    fN = [-10, 0, 0];
    fF = [6, 0, 0];
  } else if (a.fall) {
    if (a.fall === 1) {
      hip = [-6, -19];
      ch = [-9, -34];
      hd = [-7, -48];
      hand = [10, -41];
      an = -1.2;
      haF = [9, -35];
      haB = [-20, -41];
    } else {
      hip = [-10, -6];
      ch = [4, -8];
      hd = [19, -5.6];
      hand = [21, -2];
      an = 0.02;
      haF = [13, -1.4];
      haB = [-3, -2];
      fN = [-25, 0, 0.6];
      fF = [-20, 0, 0.6];
      fl = 0.6;
    }
  }
  const leg = (h: Pt, [x, y, t]: Pt3): void => {
    const hock: Pt = [x - 3, y - 7],
      k = elbow(h, hock, 11.4, 10.6, -1);
    f.limb([q3(h, 2.6), q3(k, 1.6)], LIMB);
    f.limb([q3(k, 1.7), q3(along(k, hock, 0.4), 1.8), q3(hock, 1.2)], LACE, { bias: -0.7 });
    f.limb([q3(along(k, hock, 0.1), 1.8), q3(along(k, hock, 0.2), 1.8)], BRASS);
    // Buckled court shoes, on something that has hooves.
    f.poly([turn([x - 3.4, y - 6.4], t, [x, y]), turn([x - 1.2, y - 6], t, [x, y]), turn([x + 2, y - 2.6], t, [x, y]), turn([x + 5.4, y - 1.6], t, [x, y]), turn([x + 5.4, y - 0.4], t, [x, y]), turn([x - 0.4, y - 1], t, [x, y]), turn([x - 2.6, y - 0.4], t, [x, y])], LIMB, { round: 1.2, bias: 0.4 });
    f.dot(...turn([x + 0.8, y - 3.4], t, [x, y]), BRASS, 5);
  };
  const wv = S(a.w + 1) * 1.3;
  // Tails of the coat, long as a train.
  f.cloth([[ch[0] - 5, ch[1] - 3], [hip[0] - 7 - fl * 3, hip[1] + 2], [hip[0] - 11 - fl * 9, Math.min(-1, hip[1] + 21 - fl * 4 + wv)]], [[ch[0] + 2, ch[1]], [hip[0] + 1 - fl, hip[1] + 3], [hip[0] - 1 - fl * 6, Math.min(-1, hip[1] + 19 - fl * 3 - wv * 0.4)]], LIVERY, { folds: 3.4, phase: a.w * 0.5, torn: 0.55, seed: 14, deep: 1, trim: BRASS, trimRows: 1, bias: -0.6 });
  f.shade = -1.1;
  leg([hip[0] + 2, hip[1]], fF);
  const limb = (sh: Pt, h: Pt, l: number, r: number, bend: number): Pt => {
    const e = elbow(sh, h, l, l * 1.06, bend);
    f.limb([q3(sh, r), q3(e, r * 0.6)], LIVERY);
    f.limb([q3(e, r * 0.66), q3(h, r * 0.42)], LIMB, { bias: 0.4 });
    // A cuff of lace where the coat gives out.
    f.cloth([[e[0] - 2, e[1] - 1], [e[0] - 2.4, e[1] + 3.6]], [[e[0] + 2, e[1] - 1], [e[0] + 2.2, e[1] + 3]], LACE, { folds: 1.4, torn: 0.5, seed: 3 });
    return e;
  };
  // The hand behind his back, that holds the door shut; and the one that shows you in, a candle on its palm.
  limb([ch[0] - 3, ch[1] - 2], haB, 10.6, 2, -1);
  claws(f, haB, a.tell ? -2 : 1.9, 5.6, LIMB, 4, 0.3, 0.65);
  limb([ch[0] + 3, ch[1] - 2], haF, 11, 2, 1);
  claws(f, haF, a.hit ? 2.6 : -0.1, 5.6, LIMB, 4, 0.3, 0.65);
  f.shade = 0;
  if (a.fall < 2 && !a.hit) {
    f.limb([[haF[0] + 2, haF[1] - 1, 1.2], [haF[0] + 2, haF[1] - 5, 1]], BONE, { bias: 0.4 });
    f.spot(haF[0] + 2, haF[1] - 7, WHITE);
    f.spot(haF[0] + 2 + br * 0.4, haF[1] - 8.4, VIOLET);
    f.glow(haF[0] + 2, haF[1] - 6, 8, VIOLET, 0.4);
  }
  leg(hip, fN);
  // Laced until there was no room for a heart.
  f.limb([q3(hip, 3.2), q3(along(hip, ch, 0.36), 2.1), q3(ch, 5), [ch[0] + 1, ch[1] - 3.4, 3.2]], LIVERY, { smooth: true });
  const front = (t: number, x: number): Pt => [along(hip, ch, t)[0] + x, along(hip, ch, t)[1]];
  f.poly([front(1.08, 0.6), front(1, 4.2), front(0.4, 2), front(0, 3), front(0, 0.6), front(0.4, 0.2)], LACE, { round: 1.4, bias: -0.4 });
  for (const t of [0.12, 0.3, 0.48, 0.66, 0.84]) f.dot(...front(t, 1.6 + t * 1.4), BRASS, 5);
  f.carve([front(0.96, -4), front(0.5, -1), front(0.1, -2)], -1.3, 0);
  f.cloth([[hip[0] - 4, hip[1] - 2], [hip[0] - 6 - fl, hip[1] + 7]], [[hip[0] + 4, hip[1] - 1], [hip[0] + 2 - fl, hip[1] + 6]], LIVERY, { folds: 2, torn: 0.5, seed: 9, phase: a.w * 0.4, trim: BRASS, trimRows: 1, bias: 0.4 });
  // Neck, ruff, and the mask with its painted courtesy.
  f.limb([[ch[0] + 1, ch[1] - 4, 1.8], [ch[0] + 1 + bow * 4, (ch[1] + hd[1]) / 2 - 1, 1.4], [hd[0] - 1, hd[1] + 5, 1.6]], LIMB, { smooth: true, bias: -0.4 });
  const nk = along([ch[0] + 1, ch[1] - 4], hd, 0.32);
  f.limb([[nk[0] - 5, nk[1] + 0.4, 1.7], [nk[0] + 0.6, nk[1] + 1.6, 2], [nk[0] + 6, nk[1] - 0.2, 1.6]], LACE, { smooth: true });
  for (let i = -2; i <= 2; i++) f.carve([[nk[0] + i * 2.4, nk[1] - 1.4], [nk[0] + i * 2.6, nk[1] + 2.6]], -1.3, 0);
  const x = Math.round(hd[0]),
    y = Math.round(hd[1]);
  // The veil down his back.
  f.cloth([[x - 5, y - 5], [x - 9 - fl * 2, y + 6 + wv], [x - 12 - fl * 6, y + 20 - fl * 3 + wv]], [[x, y - 7], [x - 2 - fl, y + 6], [x - 4 - fl * 4, y + 17 - fl * 2]], VEIL, { folds: 2.4, phase: a.w * 0.6, torn: 0.6, seed: 6, deep: 1 });
  f.stamp(['...3444...', '..344555..', '.34455555.', '.344444445', '.33kk44kk4', '.34kEk4kE4', '.334kk4kk4', '.3v444k444', '.33v4k5k4.', '..3v444k4.', '..334444..', '...3344...', '....33....'], x - 5, y - 7, { 3: [PORCELAIN, 2], 4: [PORCELAIN, 3], 5: [PORCELAIN, 4], k: hex('#2a1c40'), E: a.fall > 1 ? hex('#4a3a6a') : bright ? WHITE : VIOLET, v: hex('#8f6ad0') });
  // A crack, mended in gold.
  f.wire([[x + 1, y - 7], [x + 0, y - 5], [x + 2, y - 3.6]], BRASS, 5);
  if (a.fall < 2) f.glow(x + 1, y - 1, bright ? 11 : 6, VIOLET, 0.32);
  f.poly([[x - 6, y + 1], [x - 6, y - 5], [x - 3, y - 9.4], [x + 3, y - 9], [x + 1, y - 6.4], [x - 3, y - 4], [x - 4, y + 2]], VEIL, { round: 2, bias: 0.6 });
  // The Undercrown: worn upside down, points to the skull, three lights in its rim.
  f.limb([[x - 5.6, y - 9.4, 1.3], [x - 0.4, y - 11, 1.4], [x + 4.8, y - 9.6, 1.2]], BRASS, { smooth: true, bias: 0.5 });
  for (const u of [-4, -1.4, 1.4, 4]) f.limb([[x + u - 0.4, y - 9.6, 0.8], [x + u * 0.86 - 0.4, y - 6, 0.35]], BRASS, { bias: 0.2 });
  if (a.fall < 2)
    for (const [i, u] of [-4.2, -0.4, 3.6].entries()) {
      const up = i === 1 ? 14.4 : 12.6;
      f.dot(x + u, y - up + 1.4, BONE, 4);
      f.spot(x + u, y - up, WHITE);
      f.spot(x + u + br * 0.3, y - up - 1.2, VIOLET);
    }
  if (a.fall < 2) f.glow(x, y - 13, 8, VIOLET, 0.4);
  // The key to the last door, long as a sword.
  const q = (u: number, v: number): Pt => turn([hand[0] + u, hand[1] + v], an, hand);
  f.limb([q3(q(-6, 0), 0.9), q3(q(3, 0), 1.1), q3(q(18, 0), 0.8), q3(q(31, 0), 0.35)], PORCELAIN, { bias: 0.6 });
  f.carve([q(3, 0.4), q(20, 0.4)], -1.2, 0);
  f.limb([q3(q(-6.4, -2.4), 0.6), q3(q(-9, 0), 0.6), q3(q(-6.4, 2.4), 0.6), q3(q(-4.6, 0), 0.6)], BRASS, { smooth: true, bias: 0.6 });
  f.limb([q3(q(2.4, -3), 0.8), q3(q(2.4, 3), 0.8)], BRASS, { bias: 0.4 });
  for (const u of [24, 27]) f.wire([q(u, 0.6), q(u, 3)], BRASS, 4);
  if (bright) {
    f.spot(...q(31, 0), WHITE);
    f.glow(...q(24, 0), 10, VIOLET, 0.4);
  }
  limb([ch[0] - 1, ch[1] - 2], hand, 11.6, 2.6, 1);
  claws(f, hand, an + 0.4, 3.6, LIMB, 4, 0.4, 0.7);
  return f;
}

const PAINT = { ghoul: gravewretch, lantern: corpseLantern, flayer, stalker: veilstalker, bloat, 'ghoul-warden': cellarer, 'lantern-warden': ninthLamp, 'flayer-warden': foreman, 'stalker-warden': usher } as const;
export function paintWretch(kind: keyof typeof PAINT, frame: number, run = -1): Pixmap {
  const img = PAINT[kind](moment(frame, run)).finish(),
    feet = kind.endsWith('-warden') ? SHEET.warden.y : SHEET.small.y;
  for (let y = feet; y < img.h; y++) for (let x = 0; x < img.w; x++) img.put(x, y, 0);
  return img;
}
