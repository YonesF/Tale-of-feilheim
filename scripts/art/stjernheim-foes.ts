/**
 * The wardens of Stjernheim (T-111, sculpted anew in T-172): what the observatory made to keep its stopped sky. Brass,
 * night-blue cloth and cold glass; every one of them carries a light that is not its own.
 *
 * One row per foe, FRAMES columns: standing ×4, moving ×4, first warning and blow, second warning and blow, rest.
 * Sorenna has a sheet to herself (sorenna.ts).
 */
import { hex, Pixmap } from '../lib/pixmap.ts';
import { Figure, mat, turn, type Mat, type Pt } from '../lib/figure.ts';
import { between, along, p3, rig, step, type Build, type Stance } from './rig.ts';

export const CELL = 80;
export const FEET = 72;
export const FRAMES = 22;
export const ROWS = ['sentry', 'acolyte', 'lensbearer', 'cometling', 'umbral', 'prismknight', 'wanderstar'] as const;

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const canvas = (): Figure => new Figure(CELL, CELL, CELL / 2, FEET - 1);
const DARK = hex('#07061a');
const WHITE = hex('#ffffff'),
  PALE = hex('#c9f4ff'),
  CYAN = hex('#6fe3ff'),
  DEEP = hex('#2f86c8'),
  ROSE = hex('#ff8fc7'),
  GOLDEN = hex('#ffe08a');

export const BRASS = mat('metal', '#1d1220 #452630 #7b4a30 #b5793b #e9b85c #fff0b4');
export const NIGHT = mat('cloth', '#0b0a20 #171538 #282656 #413f7c #6a68a8');
export const IRON = mat('metal', '#0e0d1e #1d1c38 #34345a #56587f #8b90ac #d6d8e2');

const h01 = (n: number): number => {
  const v = S(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Stars sewn into cloth: they keep their place on it. */
function sewn(f: Figure, [x0, y0]: Pt, [x1, y1]: Pt, n: number, seed: number): void {
  for (let i = 0; i < n; i++) f.spot(x0 + (x1 - x0) * h01(seed + i), y0 + (y1 - y0) * h01(seed + i + 40), i % 3 ? hex('#8f9be0') : hex('#f2e6c0'), true);
}
/** A star of light: long arms, a white heart. */
function star(f: Figure, x: number, y: number, r: number, c = CYAN, core = WHITE): void {
  for (let i = 1; i <= r; i++) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) f.spot(x + dx, y + dy, i > r * 0.6 ? c : PALE);
  f.spot(x, y, core);
}

// ── Astrolabe Sentry ─────────────────────────────────────────────────────────
const CLOCK: Build = { hw: 5, spine: 11, arm: [6.6, 7], leg: [7.2, 7.2], neck: 6.6 };
interface Clock extends Stance {
  /** Where the great ring is (its middle), how it turns, and whether it is in hand at all. */
  ring?: readonly [number, number, number];
  spin: number;
  light?: number;
}
function sentry(p: Clock): Pixmap {
  const f = canvas(),
    j = rig(CLOCK, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1;
  const limb = (a: Pt, k: Pt, e: Pt, r: number): void => {
    f.limb([p3(a, r), p3(k, r * 0.8)], IRON);
    f.limb([p3(along(a, k, 0.3), r + 0.4), p3(along(a, k, 0.7), r + 0.1)], BRASS);
    f.limb([p3(k, r * 0.8), p3(e, r * 0.7)], IRON);
    f.limb([p3(along(k, e, 0.3), r + 0.3), p3(along(k, e, 0.8), r)], BRASS, { bias: -0.3 });
    f.ball(k[0], k[1], r * 0.95, r * 0.95, BRASS, { bias: 0.6 });
  };
  const foot = (a: Pt, t: number): void => f.poly([turn([a[0] - 2.4, a[1] + 2.4], t, a), turn([a[0] - 1.6, a[1] - 0.6], t, a), turn([a[0] + 1.6, a[1] - 0.4], t, a), turn([a[0] + 5, a[1] + 1.4], t, a), turn([a[0] + 5, a[1] + 2.4], t, a)], BRASS, { round: 1.6 });
  // A tattered half cape in the observatory's blue.
  f.cloth([b(-0.9, 1), b(-1.4, 0.3), [p.hip[0] - 8 - fl * 9, p.hip[1] + 5 - fl * 3]], [b(0.2, 1), b(-0.1, 0.3), [p.hip[0] - 1 - fl * 7, p.hip[1] + 6 - fl * 3]], NIGHT, { folds: 2.4, phase: w * 0.5, torn: 0.6, seed: 4, trim: BRASS });
  f.shade = -1;
  limb(j.hiF, j.knF, j.anF, 1.7);
  foot(j.anF, p.far[2]);
  limb(j.shF, j.elF, j.haF, 1.6);
  f.ball(j.haF[0], j.haF[1], 1.7, 1.6, IRON, { bias: 0.8 });
  f.shade = 0;
  limb(j.hiN, j.knN, j.anN, 1.8);
  foot(j.anN, p.near[2]);
  // Waist: a bare pivot. Tabard with the sky on it.
  f.limb([p3(b(0, -0.08), 2.4), p3(b(0, 0.36), 1.9)], IRON, { bias: 0.3 });
  const t0 = b(-0.5, 0.26),
    t1 = b(0.66, 0.26);
  f.cloth([t0, [t0[0] - fl * 3, t0[1] + 11]], [t1, [t1[0] - fl * 3, t1[1] + 11]], NIGHT, { folds: 1.6, phase: w * 0.4, torn: 0.3, seed: 6, trim: BRASS, bias: 0.4 });
  sewn(f, [t0[0], t0[1] + 2], [t1[0], t1[1] + 9], 7, 3);
  f.wire([b(-0.76, 0.22), b(0.8, 0.22)], BRASS, 4);
  // Chest: a barrel of brass with a clock face let into it.
  f.poly([b(-0.9, 1.02), b(0.9, 1.02), b(1.08, 0.7), b(0.62, 0.34), b(-0.6, 0.34), b(-1.06, 0.7)], BRASS, { round: 3.2, n: [0.05, -0.05], bias: -0.4 });
  f.carve([b(-0.9, 0.52), b(0.9, 0.52)], -1.6);
  const [cx, cy] = b(0.18, 0.76).map(Math.round) as [number, number];
  f.ball(cx + 0.5, cy + 0.5, 2.6, 2.6, NIGHT, { bias: -0.6 });
  f.spot(cx, cy, GOLDEN);
  f.wire([[cx, cy], [cx + C(p.spin) * 2, cy + S(p.spin) * 2]], BRASS, 4);
  for (const [x, y] of [[-0.94, 1], [0.98, 1]] as const) {
    const q = b(x, y);
    f.ball(q[0], q[1] + 0.6, 2.9, 2.7, BRASS, { bias: x < 0 ? 0.3 : -0.7 });
  }
  // The head: an armillary sphere turning round a cold star. There is nobody in it.
  const hx = Math.round(j.head[0]),
    hy = Math.round(j.head[1]) - 1;
  f.limb([p3(b(0.1, 1), 1.4), [hx, hy + 6, 1.2]], IRON);
  const hoop = (rx: number, ry: number, rot: number, tone: number, half: 0 | 1 | 2): void => {
    const pts: Pt[] = [];
    for (let i = 0; i <= 28; i++) {
      const a = (half === 2 ? 0 : half * Math.PI) + (i / 28) * (half === 2 ? TAU : Math.PI);
      const [x, y] = [C(a) * rx, S(a) * ry];
      pts.push([hx + 0.5 + x * C(rot) - y * S(rot), hy + 0.5 + x * S(rot) + y * C(rot)]);
    }
    f.wire(pts, BRASS, tone);
  };
  const L = p.light ?? 1;
  f.ball(hx + 0.5, hy + 0.5, 5.4, 5.4, mat('flat', ['#100d2c']));
  hoop(5, 1.6 + 2.6 * Math.abs(S(p.spin)), 0.5, 2, 1);
  hoop(1.4 + 3 * Math.abs(C(p.spin)), 5, -0.2, 2, 1);
  star(f, hx, hy, L > 1 ? 3 : 2);
  f.glow(hx + 0.5, hy + 0.5, L > 1 ? 9 : 7, CYAN, 0.32);
  hoop(6, 6, 0, 4, 2);
  hoop(6.3, 6.3, 0, 3, 2);
  hoop(5, 1.6 + 2.6 * Math.abs(S(p.spin)), 0.5, 4, 0);
  hoop(1.4 + 3 * Math.abs(C(p.spin)), 5, -0.2, 3, 0);
  f.poly([[hx - 1.4, hy - 6], [hx + 0.5, hy - 11], [hx + 2.4, hy - 6]], BRASS, { round: 1.2 });
  f.ball(hx + 0.5, hy + 7, 2.8, 1.3, BRASS);
  const ring = (): void => {
    if (!p.ring) return;
    const [x, y, a] = p.ring;
    for (let i = 0; i < 8; i++) {
      const u = a + (i * TAU) / 8;
      f.limb([[x + C(u) * 6, y + S(u) * 6, 0.9], [x + C(u) * 9.2, y + S(u) * 9.2, 0.35]], BRASS, { bias: 0.4 });
    }
    f.one(() => {
      for (let i = 0; i < 40; i++) {
        const u = (i / 40) * TAU;
        f.ball(x + C(u) * 6.2, y + S(u) * 6.2, 1.3, 1.3, BRASS);
      }
    });
    f.wire([[x - 4 * C(a), y - 4 * S(a)], [x + 4 * C(a), y + 4 * S(a)]], BRASS, 3);
    f.wire([[x + 4 * S(a), y - 4 * C(a)], [x - 4 * S(a), y + 4 * C(a)]], BRASS, 3);
    f.spot(x, y, CYAN);
    f.glow(x, y, 7, CYAN, 0.25);
  };
  ring();
  limb(j.shN, j.elN, j.haN, 1.8);
  f.ball(j.haN[0], j.haN[1], 1.9, 1.8, IRON, { bias: 1.2 });
  return f.finish();
}
/**
 * A warden's poses put in the sheet's order (T-173): the thirteen keys where they always were, then the other four steps
 * of the walk (13–16), into each blow and through it (17–20), and up again from the rest (21).
 */
function row<P extends object>(p: readonly P[], lift: Partial<P>, swing: Partial<P>, lift2: Partial<P>, swing2: Partial<P>): P[] {
  const [idle, walk, keys] = [p.slice(0, 4), p.slice(4, 12), p.slice(12)];
  return [
    ...idle, ...walk.filter((_, i) => i % 2 === 0), ...keys, ...walk.filter((_, i) => i % 2 === 1),
    between(idle[0]!, keys[0]!, 0.55, lift), between(keys[0]!, keys[1]!, 0.5, swing), between(idle[0]!, keys[2]!, 0.55, lift2), between(keys[2]!, keys[3]!, 0.5, swing2), between(keys[4]!, idle[0]!, 0.5),
  ];
}
function sentries(): Pixmap[] {
  const base: Clock = { hip: [-1, -14.4], lean: 0.06, near: [-4, 0, 0], far: [3.6, 0, 0], handN: [9, -16], handF: [5, -15], ring: [11, -14, 0.2], spin: 0 };
  const P: readonly Clock[] = [
    ...Array.from({ length: 4 }, (_, i): Clock => {
      const s = S((i / 4) * TAU);
      return { ...base, hip: [-1, -14.4 + s * 0.3], handN: [9, -16 + s * 0.6], ring: [11, -14 + s * 0.6, 0.2 + i * 0.2], spin: 0.3 + i * 0.4, wave: (i / 4) * TAU };
    }),
    ...Array.from({ length: 8 }, (_, i): Clock => {
      const u = i / 8,
        k = C(u * TAU * 2);
      return { ...base, hip: [0, -14 + k * 0.8], lean: 0.16, near: step(u, 5.6, 4), far: step(u + 0.5, 5.6, 4), handN: [10, -16 + k * 0.6], ring: [12, -14 + k * 0.6, i * 0.2], spin: i * 0.35, wave: u * TAU, flow: 0.5 };
    }),
    // The throw: the ring wound back past the head, then only the open hand.
    { ...base, hip: [-2.6, -13.4], lean: -0.26, nod: [1, 0.6], near: [-6.6, 0, 0], far: [5, 0, -0.1], handN: [-8, -26], handF: [9, -22], bendN: -1, ring: [-10, -28, 0.6], spin: 1, light: 2, wave: 1 },
    { ...base, hip: [1.6, -12.8], lean: 0.4, nod: [1.4, 0.8], near: [-7.6, 0, 0.35], far: [6.4, 0, 0], handN: [15, -20], handF: [-3, -16], ring: undefined, spin: 2, light: 2, wave: 3, flow: 1 },
    // The leap and the slam.
    { ...base, hip: [-1, -15.4], lean: -0.1, nod: [0.4, -0.4], near: [-4, -3.4, 0.5], far: [3.4, -1.6, 0.4], handN: [4, -36], handF: [8, -33], bendN: -1, ring: [6, -40, 1], spin: 1.6, light: 2, wave: 2, flow: -0.2 },
    { ...base, hip: [0, -9.6], lean: 0.6, nod: [2, 1.4], near: [-7, 0, 0.2], far: [6, 0, 0], handN: [11, -9], handF: [12, -12], ring: [13, -7.4, 1.4], spin: 2.4, light: 2, wave: 4, flow: 0.6 },
    { ...base, hip: [-1.4, -11.4], lean: 0.44, nod: [2.2, 3.4], near: [-6, 0, 0], far: [4, 0, 0], handN: [9, -8.6], handF: [5, -7], ring: [11, -7.2, 0], spin: 0.2, light: 1, wave: 0.6 },
  ];
  return row(P, { ring: [2, -26, 0.4] }, { handN: [9, -31], bendN: 1, ring: [11, -34, 0.9] }, {}, { ring: [12, -27, 1.2] }).map(sentry);
}

// ── Star Acolyte ─────────────────────────────────────────────────────────────
const CHOIR = mat('cloth', '#110a2a #22124a #3b2170 #5e3a9c #8f68c8 #cdaef0');
const LINING = mat('cloth', '#080618 #100c2a #1a1544 #2a2464');
const CANTOR: Build = { hw: 4, spine: 10, arm: [6.4, 7], leg: [5, 5], neck: 4.6 };
interface Cantor extends Stance {
  light: number;
  rose?: boolean;
  wide?: number;
}
function acolyte(p: Cantor): Pixmap {
  const f = canvas(),
    j = rig(CANTOR, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    wd = p.wide ?? 0,
    [hx, hy] = p.hip;
  const glowC = p.rose ? ROSE : CYAN;
  // Three stars that follow the singer round.
  for (let i = 0; i < 3; i++) {
    const a = w * 0.5 + (i * TAU) / 3;
    const [x, y] = [j.head[0] + C(a) * 10, j.head[1] - 3 + S(a) * 3.4];
    f.spot(x, y, i ? GOLDEN : WHITE);
    f.dot(x - 1, y, BRASS, 3);
    f.dot(x + 1, y, BRASS, 3);
    f.dot(x, y - 1, BRASS, 4);
    f.dot(x, y + 1, BRASS, 2);
  }
  // The veil that hangs from the hood's tip.
  f.cloth([[j.head[0] - 4, j.head[1] - 9], [j.head[0] - 8 - fl * 6, j.head[1] + 3], [hx - 9 - fl * 13, hy + 2 + S(w) * 1.4]], [[j.head[0] - 1, j.head[1] - 6], [j.head[0] - 2 - fl * 4, j.head[1] + 5], [hx - 3 - fl * 9, hy + 4 + S(w) * 1.4]], CHOIR, { folds: 1.4, phase: w, torn: 0.2, seed: 2, bias: -0.8 });
  // Far sleeve.
  const sleeve = (sh: Pt, el: Pt, ha: Pt, far: boolean): void => {
    f.shade = far ? -1 : 0;
    f.limb([p3(sh, 2.3), p3(el, 2.2)], CHOIR);
    f.limb([p3(el, 2.2), p3(along(el, ha, 0.86), 2.7)], CHOIR);
    const e = along(el, ha, 0.86);
    f.cloth([along(el, ha, 0.1), [along(el, ha, 0.2)[0] - fl * 4, along(el, ha, 0.2)[1] + 7]], [[e[0], e[1] + 1], [e[0] - fl * 4 + S(w) * 0.6, e[1] + 10]], CHOIR, { folds: 0.9, phase: w, torn: 0.5, seed: far ? 3 : 5, trim: BRASS });
    f.shade = 0;
    f.ball(ha[0], ha[1], 1.3, 1.2, IRON, { bias: 2 });
    if (p.light > 1) star(f, Math.round(ha[0]), Math.round(ha[1]) - 1, 3, glowC);
    else f.spot(ha[0], ha[1] - 1, glowC);
    f.glow(ha[0], ha[1], p.light > 1 ? 8 : 5, glowC, 0.3);
  };
  sleeve(j.shF, j.elF, j.haF, true);
  // Robe: a bell of violet over a lining where the sky shows through. It ends in nothing.
  f.cloth([b(-0.8, 0.3), [hx - 5 - wd - fl * 3, hy + 6], [hx - 7 - wd * 1.6 - fl * 8, -0.4]], [b(0.9, 0.3), [hx + 5 + wd - fl * 2, hy + 6], [hx + 6.4 + wd * 1.6 - fl * 5, -0.4]], LINING, { folds: 3, phase: w * 0.5, torn: 0.7, seed: 4 });
  sewn(f, [hx - 7 - fl * 5, hy + 4], [hx + 7 - fl * 3, -1.4], 12, 9);
  f.cloth([b(-0.9, 1), [b(-1, 0.1)[0], b(-1, 0.1)[1]], [hx - 7 - wd * 1.4 - fl * 7, hy + 9.4]], [b(0.1, 1), b(0, 0.1), [hx - 1.4 - wd * 0.6 - fl * 5, hy + 9.4]], CHOIR, { folds: 1.6, phase: w * 0.5, torn: 0.4, seed: 7, trim: BRASS, deep: 0.9 });
  f.cloth([b(0.3, 1), b(0.36, 0.1), [hx + 2.6 + wd * 0.6 - fl * 4, hy + 9.4]], [b(1, 1), b(1.1, 0.1), [hx + 6.4 + wd * 1.4 - fl * 4, hy + 9.4]], CHOIR, { folds: 1, phase: w * 0.5 + 1, torn: 0.4, seed: 1, trim: BRASS, deep: 0.8, bias: -0.4 });
  f.poly([b(-0.1, 1), b(0.46, 1), b(0.4, 0.06), b(0, 0.06)], LINING, { round: 1 });
  f.wire([b(-0.96, 0.12), b(0.1, 0), b(1.04, 0.12)], BRASS, 4);
  f.stamp(['.3.', '354', '.2.'], Math.round(b(0.16, 0.06)[0]) - 1, Math.round(b(0.16, 0.06)[1]) - 1, { 2: [BRASS, 2], 3: [BRASS, 3], 4: [BRASS, 4], 5: PALE });
  // Hood: a horn of cloth bent by its own height, and no face, only a star.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  f.cloth([b(-0.5, 1.2), b(-1.24, 0.9), b(-1.1, 0.62)], [b(0.9, 1.16), b(1.3, 0.9), b(0.9, 0.62)], CHOIR, { folds: 1.4, phase: 1, bias: 0.6, trim: BRASS });
  f.limb([[x - 1, y - 4, 4.2], [x - 3, y - 8.6, 2.8], [x - 5.6, y - 12, 1.4], [x - 8.6 - fl * 2, y - 12.6, 0.5]], CHOIR, { smooth: true });
  f.wire([[x - 5.4, y - 6.4], [x - 2, y - 5.6], [x + 2, y - 6]], BRASS, 4);
  f.ball(x + 0.4, y - 0.4, 5.2, 5.4, CHOIR, { bias: 0.2 });
  f.ball(x + 1.7, y + 0.2, 3.7, 4.3, mat('flat', ['#080618']));
  star(f, x + 2, y, p.light > 1 ? 3 : 2, glowC);
  f.glow(x + 2.5, y + 0.5, p.light > 1 ? 7 : 5, glowC, 0.3);
  sleeve(j.shN, j.elN, j.haN, false);
  return f.finish();
}
function acolytes(): Pixmap[] {
  const base: Cantor = { hip: [-1, -15.4], lean: 0.06, near: [0, 0, 0], far: [0, 0, 0], handN: [7, -16], handF: [9, -19], light: 1 };
  const P: readonly Cantor[] = [
    ...Array.from({ length: 4 }, (_, i): Cantor => {
      const s = S((i / 4) * TAU);
      return { ...base, hip: [-1, -15.4 + s * 0.8], handN: [7, -16 + s * 1.2], handF: [9, -19 + s * 0.6], wave: (i / 4) * TAU };
    }),
    ...Array.from({ length: 8 }, (_, i): Cantor => {
      const s = S((i / 8) * TAU);
      return { ...base, hip: [0, -15.2 + s * 0.8], lean: 0.24, nod: [1, 0], handN: [6, -15 + s], handF: [9, -18 + s], wave: (i / 8) * TAU, flow: 0.7 };
    }),
    { ...base, hip: [-1, -16], lean: -0.1, nod: [-0.4, -0.8], handN: [-9, -34], handF: [11, -36], bendN: -1, bendF: -1, light: 2, wave: 1, flow: -0.1 },
    { ...base, hip: [-1, -15], lean: 0.06, handN: [-13, -23], handF: [14, -24], bendN: -1, light: 2, wave: 2.4, wide: 2.4, flow: 0 },
    { ...base, hip: [-1, -14.4], lean: 0.1, nod: [0.6, 1.6], handN: [1.6, -21], handF: [6, -21], light: 2, rose: true, wave: 3, wide: -1, flow: 0 },
    { ...base, hip: [-1, -16], lean: -0.04, handN: [-12, -29], handF: [13, -30], bendN: -1, bendF: -1, light: 2, rose: true, wave: 4, wide: 3, flow: 0 },
    { ...base, hip: [-1.6, -13], lean: 0.34, nod: [1.8, 2.6], handN: [4, -9], handF: [7, -10], light: 0.5, wave: 0.6 },
  ];
  return row(P, {}, {}, {}, {}).map(acolyte);
}

// ── Lensbearer ───────────────────────────────────────────────────────────────
const COAT = mat('cloth', '#0f0f28 #1e2046 #333767 #535a92 #8a93bf');
const FELT = mat('cloth', '#150f2a #2a1f4a #453670 #6b5a9c');
const SKIN = mat('flesh', '#2f1f38 #5d4256 #977270 #cba58c #f0d7b4');
const BEARD = mat('cloth', '#5a5674 #9390a6 #c9c6ce #f4f1ea');
const BOOT = mat('leather', '#100b1c #241a30 #403046 #67506a');
const SCROLL = mat('bone', '#5c4a54 #98806c #d0b88c #f6ecca');
const GLASS = mat('metal', '#12305e #1f5c96 #3a99c8 #74dcf4 #c4f6ff #ffffff');
const SCHOLAR: Build = { hw: 4.2, spine: 9.4, arm: [5.4, 5.8], leg: [5.6, 5.8], neck: 4.2 };
interface Scholar extends Stance {
  /** The lens: its middle, radii (narrow when it is turned on edge), and the foot of its pole. */
  lens: readonly [number, number, number, number];
  pole: Pt;
  lit: number;
}
function lensbearer(p: Scholar): Pixmap {
  const f = canvas(),
    j = rig(SCHOLAR, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1;
  // A rack of charts and a brass spyglass on the back.
  for (const [x0, y0, x1, y1, m] of [[-1.5, 0.1, -1.9, 1.7, SCROLL], [-1.1, 0, -1.3, 1.9, BRASS], [-1.9, 0.2, -2.6, 1.4, SCROLL]] as const) {
    f.limb([p3(b(x0, y0), 1.2), p3(b(x1, y1), 1.2)], m);
    f.dot(...b(x1, y1), m, m.c.length - 1);
  }
  f.poly([b(-0.9, 0), b(-2.1, 0.06), b(-2.2, 0.74), b(-0.9, 0.8)], BOOT, { round: 1.6 });
  f.wire([b(-2.1, 0.5), b(-0.9, 0.54)], BRASS, 3);
  const leg = (k: Pt, a: Pt, h: Pt, t: number): void => {
    f.limb([p3(h, 2), p3(k, 1.7), p3(a, 1.4)], FELT);
    f.one(() => {
      f.limb([p3(along(k, a, 0.4), 1.8), p3(a, 1.5)], BOOT);
      f.limb([p3(turn([a[0], a[1] + 0.9], t, a), 1.3), p3(turn([a[0] + 3.2, a[1] + 1.2], t, a), 1)], BOOT);
    });
  };
  f.shade = -0.9;
  leg(j.knF, j.anF, j.hiF, p.far[2]);
  f.limb([p3(j.shF, 2), p3(j.elF, 1.9), p3(j.haF, 1.5)], COAT);
  f.ball(j.haF[0], j.haF[1], 1.3, 1.2, SKIN, { bias: 0.9 });
  f.shade = 0;
  leg(j.knN, j.anN, j.hiN, p.near[2]);
  // The long coat, starred at the hem, and a waistcoat with a chain.
  const [hx, hy] = p.hip;
  f.cloth([b(-0.9, 0.9), b(-1, 0.1), [hx - 7 - fl * 7, Math.min(-2, hy + 8.4)]], [b(0.2, 0.94), b(0.1, 0.1), [hx - 0.4 - fl * 5, Math.min(-2, hy + 8.4)]], COAT, { folds: 2, phase: w * 0.4, torn: 0.2, seed: 5, trim: BRASS });
  f.cloth([b(0.36, 0.94), b(0.4, 0.1), [hx + 2.4 - fl * 4, Math.min(-3, hy + 7.4)]], [b(1, 0.92), b(1.1, 0.1), [hx + 6 - fl * 3, Math.min(-3, hy + 7.4)]], COAT, { folds: 1, phase: 2 + w * 0.4, torn: 0.2, seed: 3, trim: BRASS, bias: -0.5 });
  f.poly([b(0, 0.98), b(0.56, 0.98), b(0.6, -0.1), b(-0.04, -0.1)], FELT, { round: 1 });
  f.dot(...b(0.3, 0.6), BRASS, 5);
  f.dot(...b(0.32, 0.34), BRASS, 5);
  f.wire([b(-0.4, 0.34), b(-0.1, 0.2), b(0.3, 0.32)], BRASS, 3);
  sewn(f, [hx - 7 - fl * 5, hy + 1], [hx - 1 - fl * 4, hy + 6], 5, 21);
  // The lens on its pole.
  const [lx, ly, rx, ry] = p.lens;
  f.limb([p3(p.pole, 0.75), [lx, ly + ry, 0.8]], BRASS, { bias: -0.6 });
  f.ball(lx, ly, rx + 1.7, ry + 1.7, BRASS);
  f.ball(lx, ly, rx, ry, GLASS, { bias: p.lit > 1 ? 1 : 0 });
  // A crescent of light inside, a slow star in the middle of it.
  f.carve([[lx - rx * 0.6, ly + ry * 0.5], [lx, ly + ry * 0.76], [lx + rx * 0.6, ly + ry * 0.4]], 1.2);
  f.carve([[lx - rx * 0.5, ly - ry * 0.7], [lx + rx * 0.1, ly - ry * 0.4]], 2);
  if (p.lit > 1) star(f, Math.round(lx), Math.round(ly), rx < 4 ? 5 : 4);
  f.glow(lx, ly, Math.max(rx, ry) + (p.lit > 1 ? 7 : 4), CYAN, p.lit > 1 ? 0.45 : 0.22);
  for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0]] as const) f.dot(lx + dx * (rx + 1.6), ly + dy * (ry + 1.6), BRASS, 5);
  // The head: hat, tangled beard, two lenses strapped where the eyes were.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  f.poly([[x - 2, y + 2], [x + 4.6, y + 1.6], [x + 5, y + 6], [x + 2.6, y + 11 + S(w) * 0.4], [x - 0.6, y + 7]], BEARD, { round: 2 });
  f.carve([[x + 1.4, y + 4], [x + 2.2, y + 9]], -1.2);
  f.stamp(['....2332..', '...234432.', '..12344432', '..1ggHHHg2', '1223344433332', '.11222222211.', '...bsssts..', '..bbBeEBeE.', '..bbsstsst.', '...bbbBBB..'], x - 6, y - 8, {
    1: [FELT, 0], 2: [FELT, 1], 3: [FELT, 2], 4: [FELT, 3], g: [BRASS, 2], H: [BRASS, 4], b: [BEARD, 1], B: [BRASS, 2], s: [SKIN, 2], t: [SKIN, 3], e: DEEP, E: p.lit > 1 ? WHITE : CYAN,
  });
  f.limb([p3(j.shN, 2.4), p3(j.elN, 2.2), p3(along(j.elN, j.haN, 0.8), 2)], COAT, { bias: 0.5 });
  f.wire([along(j.elN, j.haN, 0.8), [along(j.elN, j.haN, 0.8)[0] + 0.4, along(j.elN, j.haN, 0.8)[1] + 2]], BRASS, 4);
  f.ball(j.haN[0], j.haN[1], 1.5, 1.4, SKIN, { bias: 0.5 });
  return f.finish();
}
function lensbearers(): Pixmap[] {
  const base: Scholar = { hip: [-1.6, -11], lean: 0.24, nod: [1, 0.6], near: [-4, 0, 0], far: [1.6, 0, 0], handN: [9, -13], handF: [8, -16], lens: [11.4, -22, 5.2, 6.4], pole: [10, -0.8], lit: 1 };
  const P: readonly Scholar[] = [
    ...Array.from({ length: 4 }, (_, i): Scholar => {
      const s = S((i / 4) * TAU);
      return { ...base, hip: [-1.6, -11 + s * 0.4], nod: [1, 0.6 + s * 0.4], handN: [9, -13 + s * 0.3], wave: (i / 4) * TAU };
    }),
    ...Array.from({ length: 8 }, (_, i): Scholar => {
      const u = i / 8,
        k = C(u * TAU * 2);
      return { ...base, hip: [-1, -10.8 + k * 0.7], lean: 0.32, near: step(u, 4.4, 3), far: step(u + 0.5, 4.4, 3), handN: [9, -14 + k * 0.6], lens: [11.8, -23 + k * 0.7, 5.2, 6.4], pole: [9.6, -3 + k * 0.7], wave: u * TAU, flow: 0.7 };
    }),
    // The ray: the glass turned edge on and held level, both eyes behind it.
    { ...base, hip: [-3, -10], lean: 0.2, nod: [1.8, 1], near: [-7, 0, 0], far: [2.6, 0, 0], handN: [8, -15], handF: [9, -13], lens: [12, -17, 2.2, 6.6], pole: [11.4, -0.8], lit: 2, wave: 1 },
    { ...base, hip: [-4, -10], lean: 0.04, nod: [0.6, 0.6], near: [-8, 0, 0], far: [1.6, 0, 0], handN: [7, -15], handF: [8, -13], lens: [11, -17, 2.4, 6.8], pole: [10.4, -0.8], lit: 2, wave: 3, flow: 1 },
    // The flare: raised like a sun, then struck on the ground.
    { ...base, hip: [-1.6, -11.6], lean: -0.08, nod: [0.4, -0.6], near: [-4.6, 0, 0], far: [2.4, 0, 0], handN: [5, -27], handF: [6.6, -25], bendN: -1, lens: [7.6, -38, 5.4, 6.4], pole: [5, -21], lit: 2, wave: 2 },
    { ...base, hip: [-1.6, -9.4], lean: 0.4, nod: [1.4, 1.4], near: [-6, 0, 0.2], far: [3.4, 0, 0], handN: [9, -10], handF: [10, -13], lens: [12, -13, 6, 7], pole: [11, -0.8], lit: 2, wave: 4, flow: 0.5 },
    { ...base, hip: [-2.4, -9.6], lean: 0.44, nod: [1.8, 2], near: [-6, 0, 0], far: [1.4, 0, 0], handN: [6.4, -8], handF: [4, -9], lens: [13, -8.4, 5.2, 6.2], pole: [6, -9], lit: 0.5, wave: 0.5 },
  ];
  return row(P, {}, {}, {}, {}).map(lensbearer);
}

// ── Cometling ────────────────────────────────────────────────────────────────
const ROCK = mat('bone', '#0d0714 #1d1020 #331b2c #532c38 #7d4845');
/** A fist of burning stone with an old hunger in it: hollow eyes, a split jaw, its fire dragged out behind. */
function cometling(o: { tx: number; ty: number; len: number; w: number; mouth: number; hot?: number; y?: number; tilt?: number }): Pixmap {
  const f = canvas(),
    x = 0,
    y = (o.y ?? 0) - 8.6,
    n = o.hot ?? 1;
  // Tongues of the tail, from the cool outside in.
  const TONGUES: readonly (readonly [string, number, number])[] = n > 0 ? [['#5b1f4e', 6.4, 1], ['#a8324e', 5.4, 0.9], ['#ef6a3f', 4.3, 0.76], ['#ffb24e', 3, 0.56], ['#fff0b0', 1.7, 0.34]] : [['#3a1836', 4, 0.5], ['#6d2742', 2.6, 0.36]];
  for (const [c, r, l] of TONGUES) {
    const m = mat('flat', [c]);
    for (let i = -1; i <= 1; i++) {
      const L = o.len * l * (1 - Math.abs(i) * 0.3) * (1 + 0.12 * S(o.w * 2 + i * 2));
      const nx = -o.ty * i * 3.4,
        ny = o.tx * i * 3.4;
      f.limb([[x + nx, y + ny, r], [x + nx * 1.3 + o.tx * L * 0.5 + S(o.w + i) * 1.2, y + ny * 1.3 + o.ty * L * 0.5, r * 0.62], [x + nx * 0.8 + o.tx * L + S(o.w + i + 1) * 2, y + ny * 0.8 + o.ty * L, 0.4]], m, { smooth: true });
    }
  }
  const t = o.tilt ?? 0,
    q = (a: number, b: number): [number, number] => turn([x + a, y + b], t, [x, y]);
  f.poly([q(-5.6, -3), q(-2, -6.4), q(3, -6), q(6.2, -2.4), q(6.4, 2), q(3.4, 5.8), q(-2, 6.4), q(-6, 3)], ROCK, { round: 4, bias: 0.4 });
  for (const [a, b, c, d] of [[-4.6, -2, -1, -4.6], [-4, 3, -1.4, 1.6], [-1.4, 1.6, -2, -1.6], [2, -5, 1, -3.6]] as const) {
    f.carve([q(a, b), q(c, d)], -2);
    f.spot(...q((a + c) / 2, (b + d) / 2), n > 0 ? hex('#ff9a4a') : hex('#8a3440'), true);
  }
  // Eyes and jaw: holes with the fire showing through.
  const E = n > 1 ? WHITE : n > 0 ? hex('#fff0b0') : hex('#c4584a'),
    G = n > 1 ? hex('#ffd2ea') : n > 0 ? hex('#ff9a3c') : hex('#6a2436');
  for (const [a, b] of [[-0.4, -1.8], [3.8, -1.8]] as const) {
    // Slanted, wide awake, the brow a ledge of black.
    for (const [c, d, e] of [[-0.6, -0.4, G], [0.4, 0, E], [1.4, 0.4, E], [0.4, 1, G], [-0.6, -1.4, 0], [0.4, -1, 0], [1.4, -0.6, 0]] as const) f.spot(...q(a + c, b + d), e || hex('#0d0714'));
  }
  for (let i = 0; i < 6; i++) f.spot(...q(-0.6 + i * 1.05, 2.2 + (i % 2) * 0.8), i % 2 ? E : G);
  if (o.mouth) for (let i = 0; i < 5; i++) f.spot(...q(0.2 + i, 3.8 + (i === 0 || i === 4 ? -0.6 : 0.2)), i % 3 ? E : G);
  f.glow(x - 3, y - 4, 7, n > 1 ? ROSE : hex('#ff8a3c'), n > 0 ? 0.4 : 0.12);
  // Sparks shed along the way.
  if (n > 0) for (let i = 0; i < 4; i++) f.spot(x + o.tx * o.len * (0.6 + 0.18 * i) + S(o.w * 3 + i * 2) * 5, y + o.ty * o.len * (0.6 + 0.18 * i) + C(o.w * 2 + i) * 3, i % 2 ? hex('#ffb24e') : hex('#ef6a3f'));
  return f.finish();
}
function cometlings(): Pixmap[] {
  const at = (i: number, tx: number, ty: number, len: number, o: Partial<Parameters<typeof cometling>[0]> = {}): Pixmap => cometling({ tx, ty, len, w: (i / 4) * TAU, mouth: 0, ...o });
  return [
    ...Array.from({ length: 4 }, (_, i) => at(i, -0.42, -0.9, 20)),
    ...Array.from({ length: 4 }, (_, i) => at(i, -0.86, -0.5, 24, { tilt: 0.12 })),
    at(1, -0.2, -0.98, 30, { hot: 2, mouth: 1, tilt: -0.2 }),
    at(2, -0.72, -0.7, 34, { hot: 2, mouth: 1, tilt: 0.4 }),
    at(3, -0.42, -0.9, 24, { hot: 2, mouth: 1 }),
    at(0, -0.72, -0.7, 30, { mouth: 1, tilt: 0.3 }),
    at(1, -0.3, -0.95, 9, { hot: 0, y: 2, tilt: 0.5 }),
    ...[0.5, 1.5, 2.5, 3.5].map((i) => at(i, -0.86, -0.5, 24, { tilt: 0.12 })),
    at(1, -0.34, -0.94, 26, { hot: 2, mouth: 0.4, tilt: -0.1 }),
    at(2, -0.5, -0.86, 34, { hot: 2, mouth: 1, tilt: 0.1 }),
    at(3, -0.42, -0.9, 20, { mouth: 0.4 }),
    at(0, -0.6, -0.8, 28, { hot: 2, mouth: 1, tilt: 0.1 }),
    at(1, -0.36, -0.93, 14, { y: 1, tilt: 0.3 }),
  ];
}

// ── Gravity Leech ────────────────────────────────────────────────────────────
const VOID = mat('leather', '#06051a #0f0c2e #1e1748 #35276c #57449a #8f7cc8');
const SPINE = mat('metal', '#123060 #235f9e #3fa2d2 #8be6fa #f0ffff');
/** A bell of dark that everything leans towards: slabs of shell, a crown of glass thorns, one patient eye. */
function umbral(o: { up: number; eye: number; sp: number; w: number; swell?: number; hot?: boolean; low?: number }): Pixmap {
  const f = canvas(),
    k = 1 + (o.swell ?? 0),
    ly = o.low ?? 0;
  const top = -15 * k + ly;
  // Feelers under the skirt, creeping.
  for (let i = 0; i < 9; i++) {
    const x = -13 + i * 3.3;
    f.limb([[x * 0.9, -4, 1.5], [x + S(o.w + i * 1.3) * 1.2, -2, 1.1], [x + S(o.w + i * 1.3 + 0.8) * 2.4, -0.7, 0.6]], VOID, { bias: i % 2 ? 0.4 : -0.6 });
  }
  // Thorns behind.
  const thorn = (a: number, l: number, r: number, bias: number): void => {
    const x = S(a) * 12 * k,
      y = -5 + ly - C(a) * 9.4 * k;
    f.limb([[x, y + 1, r], [x + S(a) * l * 0.55, y - C(a) * l * 0.55, r * 0.7], [x + S(a) * l, y - C(a) * l, 0.35]], SPINE, { bias });
    f.carve([[x, y], [x + S(a) * l * 0.8, y - C(a) * l * 0.8]], 0.9);
  };
  for (const a of [-0.98, -0.34, 0.28, 0.9]) thorn(a, (6.4 + o.sp * 6) * (1 - Math.abs(a) * 0.2), 1.5, -0.8);
  // Shell: three overlapping slabs.
  f.poly([[-15 * k, -4], [-13 * k, -9 + ly], [-7 * k, top], [1, top - 1], [8 * k, top + 0.6], [13.4 * k, -9 + ly], [15 * k, -4], [9, -2.4], [-9, -2.4]], VOID, { round: 6 });
  f.carve([[-8 * k, top + 1], [-5 * k, top + 6], [-6, -3]], -1.6);
  f.carve([[5 * k, top + 0.6], [8 * k, top + 6], [7.6, -3]], -1.6);
  f.carve([[-7.4 * k, top + 1.4], [-4.4 * k, top + 6.4], [-5.2, -3]], 1);
  f.limb([[-15.4 * k, -4, 1.3], [-6, -3, 1.5], [6, -3, 1.5], [15.4 * k, -4, 1.3]], VOID, { smooth: true, bias: 0.8 });
  for (let i = 0; i < 6; i++) f.spot(-12 + i * 4.8, -3.4 + (i === 0 || i === 5 ? -0.6 : 0.4), o.hot ? ROSE : i % 2 ? CYAN : DEEP);
  // What it has swallowed still shines in there.
  for (let i = 0; i < 9; i++) f.spot(-11 + h01(i + 3) * 13, top + 3 + h01(i + 50) * 7, i % 3 ? hex('#5d6cc8') : PALE, true);
  for (const a of [-1.32, -0.66, -0.02, 0.6, 1.24]) thorn(a, (7 + o.sp * 7) * (1 - Math.abs(a) * 0.16), 1.8, 0.2);
  // The eye: a well, ringed.
  const ex = 6,
    ey = -8 + ly,
    r = 2.4 + o.eye * 1.5;
  f.ball(ex, ey, r + 1.7, r * 0.86 + 1.5, VOID, { bias: 1.2 });
  f.ball(ex, ey, r + 0.6, r * 0.86 + 0.4, mat('flat', [o.hot ? '#ff8fc7' : '#6fe3ff']));
  f.ball(ex + 0.3, ey, r - 0.4, r * 0.86 - 0.5, mat('flat', ['#06051a']));
  f.spot(ex - 0.8, ey - 1, WHITE);
  if (o.eye > 1) f.spot(ex + 1, ey + 0.6, ROSE);
  f.glow(ex, ey, 8, o.hot ? ROSE : CYAN, 0.28);
  void o.up;
  return f.finish();
}
function umbrals(): Pixmap[] {
  const at = (i: number, o: Partial<Parameters<typeof umbral>[0]> = {}): Pixmap => umbral({ up: 0, eye: 0.2, sp: 0, w: (i / 4) * TAU, ...o });
  return [
    ...Array.from({ length: 4 }, (_, i) => at(i, { swell: S((i / 4) * TAU) * 0.03, eye: i === 3 ? -0.6 : 0.2, low: S((i / 4) * TAU) * 0.4 })),
    ...Array.from({ length: 4 }, (_, i) => at(i, { swell: S((i / 4) * TAU) * 0.03, low: S((i / 4) * TAU) * 0.4 })),
    at(1, { sp: 1, eye: 0.6, swell: -0.08, low: 1 }),
    at(2, { sp: -0.4, eye: 0.6, swell: 0.02 }),
    at(1, { eye: 1.4, swell: 0.08, hot: true }),
    at(3, { eye: 1.8, swell: 0.16, hot: true, sp: 0.3 }),
    at(0, { eye: -0.7, swell: -0.14, low: 2.4, sp: -0.5 }),
    ...[0.5, 1.5, 2.5, 3.5].map((i) => at(i, { swell: S((i / 4) * TAU) * 0.03, low: S((i / 4) * TAU) * 0.4 })),
    at(1, { sp: 0.5, eye: 0.4, swell: -0.12, low: 1.6 }),
    at(2, { sp: 0.6, eye: 0.6, swell: 0.06, low: -0.6 }),
    at(1, { eye: 0.8, swell: -0.06, low: 1.2 }),
    at(3, { eye: 1.6, swell: 0.1, hot: true, sp: 0.6, low: -0.4 }),
    at(0, { eye: -0.2, swell: -0.06, low: 1.2, sp: -0.2 }),
  ];
}

// ── Prism Knight ─────────────────────────────────────────────────────────────
const ICE = mat('metal', '#10204e #1f4684 #3578b4 #5eb4dc #a5e8f8 #ffffff');
const PINK = mat('metal', '#3d1650 #7a2f7e #bf57a0 #f394c8 #ffdcf0');
const HALL: Build = { hw: 6.6, spine: 12, arm: [6.6, 7], leg: [7.6, 7.8], neck: 5.4 };
interface Prism extends Stance {
  lance: readonly [Pt, number];
  shield?: readonly [number, number, number];
  lit: number;
}
/** A facet: a hard-edged pane that catches the light all at once. */
const pane = (f: Figure, pts: readonly Pt[], m: Mat, bias: number): void => f.poly(pts, m, { round: 0.9, bias });
function prismknight(p: Prism): Pixmap {
  const f = canvas(),
    j = rig(HALL, p),
    b = j.b,
    fl = p.flow ?? 0.1,
    w = p.wave ?? 0;
  const shard = (a: Pt, c: Pt, r: number, m: Mat, bias: number): void => {
    const u = Math.atan2(c[1] - a[1], c[0] - a[0]),
      d = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const q = (x: number, y: number): Pt => turn([a[0] + x, a[1] + y], u, a);
    f.one(() => {
      pane(f, [q(-1, 0), q(d * 0.3, -r), q(d + 0.6, -r * 0.5), q(d + 1, 0)], m, bias + 1.1);
      pane(f, [q(-1, 0), q(d * 0.3, r), q(d + 0.6, r * 0.5), q(d + 1, 0)], m, bias - 0.9);
    });
  };
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    shard(h, k, 2.9, ICE, 0);
    shard(along(k, a, -0.1), a, 2.6, ICE, -0.2);
    pane(f, [[k[0] - 1.8, k[1]], [k[0] + 1, k[1] - 3.2], [k[0] + 3.2, k[1] - 0.2], [k[0] + 0.8, k[1] + 2.6]], ICE, 1);
    pane(f, [turn([a[0] - 2.6, a[1] + 2.3], t, a), turn([a[0] - 1.4, a[1] - 1], t, a), turn([a[0] + 2, a[1] - 0.6], t, a), turn([a[0] + 5.6, a[1] + 2.3], t, a)], ICE, 0.4);
  };
  // A mantle of splinters where a cape would be.
  for (let i = 0; i < 5; i++) {
    const a = 2.1 + i * 0.27 + S(w + i) * 0.04 + fl * 0.35,
      o = b(-0.7, 0.86 - i * 0.05),
      l = 7 + ((i * 5) % 4) * 1.7;
    shard(o, [o[0] + C(a) * l, o[1] + S(a) * l], 1.7, i % 2 ? PINK : ICE, -1);
  }
  f.shade = -1;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  shard(j.shF, j.elF, 2.4, ICE, 0);
  shard(j.elF, j.haF, 2.2, ICE, 0);
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  // Faulds of rose quartz.
  for (const [x0, x1, t] of [[0.3, 1, -0.9], [-1, -0.3, 0.2], [-0.4, 0.44, 0.9]] as const) pane(f, [b(x0, 0.22), b(x1, 0.22), b(x1 + 0.1, -0.3), b((x0 + x1) / 2, -0.62), b(x0 - 0.1, -0.3)], PINK, t);
  // Torso: five panes round a heart of light.
  const [mx, my] = b(0.12, 0.62);
  pane(f, [b(-1, 0.96), b(-0.1, 1.04), [mx, my], b(-1.06, 0.62)], ICE, 1.4);
  pane(f, [b(-0.1, 1.04), b(0.94, 0.96), b(1.04, 0.62), [mx, my]], ICE, 0.2);
  pane(f, [b(-1.06, 0.62), [mx, my], b(-0.1, 0.18), b(-0.8, 0.18)], ICE, -0.2);
  pane(f, [[mx, my], b(1.04, 0.62), b(0.76, 0.18), b(-0.1, 0.18)], ICE, -1.4);
  star(f, Math.round(mx), Math.round(my), p.lit > 1 ? 3 : 2, ROSE);
  f.glow(mx, my, p.lit > 1 ? 9 : 6, ROSE, 0.4);
  // Helm: a cut gem, its visor a single crack of light, and a crown of spars.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  for (const [a, l, m] of [[-2.35, 8, PINK], [-1.95, 10.4, ICE], [-1.57, 12, ICE], [-1.2, 9.6, PINK], [-0.84, 7, ICE]] as const) shard([x + C(a) * 3, y + S(a) * 3], [x + C(a) * l, y + S(a) * l], 1.5, m, 0.2);
  pane(f, [[x - 4.6, y - 1], [x - 1.6, y - 5.4], [x + 1.4, y - 1.6], [x - 1, y + 4.6], [x - 3.6, y + 2.6]], ICE, 0.9);
  pane(f, [[x - 1.6, y - 5.4], [x + 3.4, y - 4.6], [x + 5.4, y - 0.8], [x + 1.4, y - 1.6]], ICE, 0.2);
  pane(f, [[x + 1.4, y - 1.6], [x + 5.4, y - 0.8], [x + 4, y + 3.4], [x - 1, y + 4.6]], ICE, -1.2);
  f.stamp(['kkkkkk.', '.kkkkkk', '..k.k..'], x - 1, y - 1, { k: hex('#0a0b2a') });
  for (const i of [1, 2, 4]) f.spot(x + i, y, p.lit > 1 ? WHITE : ROSE);
  f.glow(x + 3, y, 3.4, ROSE, 0.3);
  // Weapon and shield.
  const [la, u] = p.lance;
  const q = (a: number, c: number): Pt => turn([la[0] + a, la[1] + c], u, la);
  f.one(() => {
    pane(f, [q(-9, 0), q(-4, -1.1), q(3, -2.4), q(24, 0)], PINK, 1);
    pane(f, [q(-9, 0), q(-4, 1.1), q(3, 2.4), q(24, 0)], ICE, -0.4);
  });
  f.wire([q(6, 0), q(22, 0)], ICE, 5);
  pane(f, [q(2, -3.6), q(4.4, 0), q(2, 3.6), q(1, 0)], BRASS, 0.8);
  const arm = (): void => {
    shard(j.shN, j.elN, 2.7, ICE, 0.3);
    shard(j.elN, j.haN, 2.4, ICE, 0.4);
    pane(f, [[j.haN[0] - 2, j.haN[1]], [j.haN[0], j.haN[1] - 2.2], [j.haN[0] + 2.2, j.haN[1]], [j.haN[0], j.haN[1] + 2]], ICE, 0.8);
  };
  if (p.shield) {
    const [sx, sy, t] = p.shield;
    const o = (a: number, c: number): Pt => turn([sx + a, sy + c], t, [sx, sy]);
    const [T, R, B, L2, M] = [o(0, -10.6), o(6, -4), o(0, 11.6), o(-6, -4), o(0, -2)];
    pane(f, [o(0, -12), o(7.4, -4.6), o(6.6, 4), o(0, 13.4), o(-6.6, 4), o(-7.4, -4.6)], BRASS, 0);
    f.one(() => {
      pane(f, [T, M, L2], ICE, 1.6);
      pane(f, [T, R, M], PINK, 1);
      pane(f, [L2, M, o(-5.4, 3.4)], ICE, 0.4);
      pane(f, [M, R, o(5.4, 3.4)], PINK, -0.2);
      pane(f, [o(-5.4, 3.4), M, B], ICE, -0.8);
      pane(f, [M, o(5.4, 3.4), B], PINK, -1.2);
    });
    star(f, Math.round(M[0]), Math.round(M[1]), 2, GOLDEN);
    f.glow(M[0], M[1], 7, ROSE, p.lit > 1 ? 0.4 : 0.2);
  }
  arm();
  // Shoulder: a cluster grown out of the plate.
  for (const [a, l] of [[-2.5, 7], [-1.9, 8.4], [-1.2, 6.4]] as const) shard([j.shN[0], j.shN[1] + 0.4], [j.shN[0] + C(a) * l, j.shN[1] + S(a) * l], 2.2, a === -1.9 ? PINK : ICE, 0.3);
  pane(f, [[j.shN[0] - 4, j.shN[1] + 1.4], [j.shN[0] - 1, j.shN[1] - 2.6], [j.shN[0] + 3.6, j.shN[1]], [j.shN[0] + 0.4, j.shN[1] + 3.6]], ICE, 1);
  return f.finish();
}
function prismknights(): Pixmap[] {
  const base: Prism = { hip: [-1, -14.6], lean: 0.04, near: [-5, 0, 0], far: [4.4, 0, 0], handN: [-10, -19], handF: [9, -17], bendN: -1, lance: [[-10.4, -19], -1.66], shield: [10.4, -15, 0.03], lit: 1 };
  const P: readonly Prism[] = [
    ...Array.from({ length: 4 }, (_, i): Prism => {
      const s = S((i / 4) * TAU);
      return { ...base, hip: [-1, -14.6 + s * 0.3], nod: [0, s * 0.5], lance: [[-10.4, -19 + s * 0.4], -1.66], shield: [10.4, -15 + s * 0.4, 0.03], wave: (i / 4) * TAU };
    }),
    ...Array.from({ length: 8 }, (_, i): Prism => {
      const u = i / 8,
        k = C(u * TAU * 2);
      return { ...base, hip: [-0.4, -14.2 + k * 0.7], lean: 0.12, near: step(u, 5.4, 3), far: step(u + 0.5, 5.4, 3), lance: [[-10.4, -19 + k * 0.6], -1.72], shield: [10.8, -15 + k * 0.7, 0.05], wave: u * TAU, flow: 0.5 };
    }),
    // The lance couched low, then the charge behind it.
    { ...base, hip: [-4, -12.4], lean: 0.24, nod: [1.4, 1], near: [-9, 0, 0.1], far: [5, 0, 0], handN: [-8, -13], lance: [[-8, -13], -0.02], shield: [10, -14, 0.08], lit: 2, wave: 1 },
    { ...base, hip: [1, -12.6], lean: 0.52, nod: [2, 1], near: [-9.6, 0, 0.6], far: [8, -1, 0], handN: [6, -13], handF: [-1, -15], lance: [[6, -13], 0.02], shield: [-3, -13, 0.5], lit: 2, wave: 3, flow: 1 },
    // The shatter: shield thrust up until it breaks, and flies.
    { ...base, hip: [-1, -15], lean: -0.1, nod: [0.4, -0.6], near: [-6, 0, 0], far: [4.6, 0, 0], handN: [-10, -18], handF: [11, -26], lance: [[-10, -18], -1.74], shield: [13, -28, -0.16], lit: 2, wave: 2 },
    { ...base, hip: [0, -13.4], lean: 0.28, nod: [1.2, 0.4], near: [-8, 0, 0.2], far: [6.4, 0, 0], handN: [-10, -17], handF: [14, -19], lance: [[-10, -17], -1.8], shield: undefined, lit: 2, wave: 4, flow: 0.6 },
    { ...base, hip: [-1.6, -9.8], lean: 0.32, nod: [1.8, 2.6], near: [-8, 0, 0.8], far: [6, 0, 0], handN: [5, -8], handF: [8, -10], lance: [[4, -5], 0.12], shield: [13, -9.6, 0.4], lit: 0.5, wave: 0 },
  ];
  return row(P, {}, {}, {}, { shield: [15, -30, 0.1] }).map(prismknight);
}

// ── The Wandering Star ───────────────────────────────────────────────────────
const GILT = mat('metal', '#5c2a2c #a85a30 #e69a3e #ffd06a #fff2b8 #ffffff');
/** The one that got away: five facets of light on two thin legs, and an eye for the way out. */
function wanderstar(o: { a: number; l: readonly [number, number]; y: number; tw: number; dim?: number }): Pixmap {
  const f = canvas(),
    y = -11.4 + o.y;
  for (const [i, s] of [[0, -0.8], [1, 0]] as const) {
    f.shade = s;
    f.limb([[-1.4 + i * 2.6, y + 5, 0.8], [-1.6 + i * 2.6 + o.l[i]! * 0.6, y + 7.4, 0.7], [-1.4 + i * 2.6 + o.l[i]!, -1, 0.75]], GILT, { bias: -0.6 });
  }
  f.shade = 0;
  const pt = (i: number, r: number): Pt => [C(o.a - Math.PI / 2 + (i * TAU) / 10) * r, y + S(o.a - Math.PI / 2 + (i * TAU) / 10) * r];
  f.one(() => {
    for (let i = 0; i < 5; i++) {
      const tip = pt(i * 2, i ? 8.6 : 10.4),
        l = pt(i * 2 - 1, 3.8),
        r = pt(i * 2 + 1, 3.8);
      const mid = (l[0] + r[0] + tip[0]) / 3;
      f.poly([l, tip, [0, y]], GILT, { round: 0.8, bias: mid < 0 ? 1.4 : 0.2 });
      f.poly([[0, y], tip, r], GILT, { round: 0.8, bias: mid < 0 ? 0 : -1 });
    }
  });
  // Eyes like the dark between stars.
  for (const ex of [0.6, 3.4]) {
    f.spot(ex, y - 0.6, DARK);
    f.spot(ex, y + 0.4, DARK);
    f.spot(ex, y - 1.4, hex('#b86a34'));
  }
  // Light it cannot hold on to.
  for (let i = 0; i < 3; i++) f.spot(-9 - i * 2.4 + S(o.tw + i) * 1.4, y + 2 + C(o.tw * 1.7 + i * 2) * 4, i ? GOLDEN : WHITE);
  star(f, -5, Math.round(y - 7), o.tw % 2 < 1 ? 2 : 1, GOLDEN);
  f.glow(0, y, 9, hex('#fff2b8'), o.dim ? 0.05 : 0.2);
  return f.finish();
}
function wanderstars(): Pixmap[] {
  const run = (i: number): Pixmap => wanderstar({ a: 0.18 + S((i / 4) * TAU) * 0.12, l: [C((i / 4) * TAU) * 4.4, -C((i / 4) * TAU) * 4.4], y: -Math.abs(S((i / 4) * TAU)) * 1.6, tw: i * 1.3 });
  const still = (i: number): Pixmap => wanderstar({ a: S((i / 4) * TAU) * 0.06, l: [0, 0.4], y: S((i / 4) * TAU) * 0.5, tw: i });
  const fallen = wanderstar({ a: 0.3, l: [-1, 1.6], y: 2, tw: 0, dim: 1 });
  return [0, 1, 2, 3].map(still).concat([0, 1, 2, 3].map(run), [run(1), run(3), run(1), run(3), fallen], [0.5, 1.5, 2.5, 3.5].map(run), [run(1), run(3), run(1), run(3), fallen]);
}

export function paintStarFoes(): Pixmap {
  const sheet = new Pixmap(CELL * FRAMES, CELL * ROWS.length);
  [sentries(), acolytes(), lensbearers(), cometlings(), umbrals(), prismknights(), wanderstars()].forEach((frames, row) => {
    if (frames.length !== FRAMES) throw new Error(`${ROWS[row]}: ${frames.length} frames`);
    frames.forEach((img, i) => sheet.blit(img, i * CELL, row * CELL));
  });
  return sheet;
}
