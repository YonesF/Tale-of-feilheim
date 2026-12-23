/**
 * The four dreads (sculpted anew in T-172): what waits, rarely, in the last quarter of a wood, a snowfield, a thicket and
 * a height. The Hollow Hart, the Widow of Rime, the Briar Maw and the Eyeless Sun.
 *
 * Facing right, the ground at y = 0. Columns: 0–3 waiting, 4–7 the tell, 8–9 the strike, 10 spent, 11 fallen. Given
 * `run` (0–1) the picture is a moment of the stride, or of the wingbeat, on the movement sheet instead.
 * scripts/bake-dreads.mjs lays them on their sheets.
 */
import { hex } from '../lib/pixmap.ts';
import { Figure, lerp, mat, turn, type Mat, type Pt, type Pt3 } from '../lib/figure.ts';
import { gait } from '../../src/game/world/gait.ts';
import { along, p3 } from './rig.ts';
import { buried, fore, hind, type Paw } from './road-foes.ts';

export const DREAD_W = 168,
  DREAD_H = 136,
  /** The row of a cell that lies on the ground's first row. */
  DREAD_FEET = 130;
const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const BONE = mat('bone', '#2a2030 #55464a #8d7b68 #c2b08e #e9dcba #fffbe6');
const GOLD = mat('metal', '#2c1518 #6b3a1e #b0742a #e6b048 #fbe08a #fffce0');
const FIRE = hex('#ffc25a'),
  EMBER = hex('#ff7a2e'),
  WHITE = hex('#ffffff');
const h01 = (n: number): number => {
  const v = S(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const fig = (): Figure => new Figure(DREAD_W, DREAD_H, DREAD_W / 2, DREAD_FEET - 1);

/** The moment of a picture: how far into the tell (0–1), striking, spent, fallen, and the slow wave of its breath. */
interface Moment {
  tell: number;
  strike: number;
  spent: boolean;
  fallen: boolean;
  wave: number;
  run: number;
}

interface Fan {
  bias?: number;
  /** Squeezes the width: the far wing. */
  sx?: number;
  /** How far the last feather turns from the first. */
  spread?: number;
  /** The bone along the leading edge. */
  edge?: Mat;
  /** How deep the gaps between the feathers go. */
  notch?: number;
  /** How far the first feather turns down from the bone. */
  first?: number;
}
/** A wing: a bone from the root over its elbow to the tip, and `n` feathers or panes hung from it. `a` is up from level. */
function wing(f: Figure, root: Pt, s: number, a: number, len: number, depth: number, n: number, m: Mat, { bias = 0, sx = 1, spread = 1.5, edge, notch = 0.24, first = 0.12 }: Fan = {}): { elbow: Pt; tip: Pt; ends: Pt[] } {
  const go = ([x, y]: Pt, d: number, r: number): Pt => [x + s * C(d) * r * sx, Math.min(-1.6, y - S(d) * r)];
  const elb = go(root, a + 0.55, len * 0.42),
    tip = go(root, a, len);
  const lead = (t: number): Pt => (t < 0.42 ? along(root, elb, t / 0.42) : along(elb, tip, (t - 0.42) / 0.58));
  const from: Pt[] = [],
    ends: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const t = 1 - (i * 0.86) / (n - 1),
      o = lead(t);
    from.push(o);
    ends.push(go(o, a - first - (1 - t) * spread, depth * (0.5 + 0.5 * S(Math.min(1, (1 - t) * 1.25 + 0.16) * Math.PI))));
  }
  const pts: Pt[] = [root, elb, tip],
    gaps: Pt[] = [];
  for (let i = 0; i < n; i++) {
    pts.push(ends[i]!);
    if (i + 1 < n) {
      const g = along(along(ends[i]!, ends[i + 1]!, 0.5), along(from[i]!, from[i + 1]!, 0.5), notch);
      gaps.push(g);
      pts.push(g);
    }
  }
  f.poly(pts, m, { round: 3, bias });
  gaps.forEach((g, i) => f.carve([g, along(g, along(from[i]!, from[i + 1]!, 0.5), 0.8)], -1.3));
  // Coverts: a shorter row laid over the roots of the long ones.
  f.poly([root, elb, along(elb, tip, 0.7), ...from.slice(1).map((o, i) => along(o, ends[i + 1]!, i % 2 ? 0.3 : 0.42))], m, { round: 1.6, bias: bias + 0.8 });
  if (edge) f.limb([p3(root, 1.7), p3(elb, 1.7), p3(along(elb, tip, 0.6), 1.2), p3(tip, 0.5)], edge, { bias: bias * 0.5 });
  return { elbow: elb, tip, ends };
}
/** An eye that has no business where it is. */
function eye(f: Figure, x: number, y: number, r: number, iris: string, look = 0): void {
  f.ball(x, y, r + 0.9, r * 0.86 + 0.9, mat('flat', ['#1a0a12']));
  f.ball(x, y, r, r * 0.82, BONE, { bias: 0.7 });
  f.ball(x + look, y, r * 0.55, r * 0.6, mat('flat', [iris]));
  f.spot(x + look, y - 0.6, hex('#1a0a12'));
  if (r > 2) f.spot(x + look, y + 0.4, hex('#1a0a12'));
  f.spot(x + look - r * 0.3, y - r * 0.4, WHITE);
}

// ── The Hollow Hart ──────────────────────────────────────────────────────────
const PELT = mat('leather', '#0b080e #1b141c #30232a #4c383a #70544a #a08066');
const RACK = mat('bone', '#241a20 #4a3832 #7d644c #b0926a #dcc596 #fdf3cc');
function hart({ tell, strike, spent, fallen, wave: w, run }: Moment): Figure {
  const f = fig(),
    going = run >= 0;
  let rump: Pt = [-21, -35 + S(w) * 0.6],
    chest: Pt = [11, -37 + S(w + 0.5) * 0.8],
    head: Pt = [26, -56 + S(w) * 1.2],
    tilt = 0.12 + S(w) * 0.03,
    jaw = 0.4,
    fire = 0.8;
  let paws: Paw[] = [[-25, 0], [-14, 0], [9, 0], [18, 0]];
  if (going) {
    const a = run * TAU,
      g = (at: number, x: number): Paw => {
        const [sx, sy] = gait(run + at, 19, 12, 0.36);
        return [x + sx, sy];
      };
    rump = [-20, -35 + C(a) * 2.4];
    chest = [12, -37 - S(a) * 2.6];
    head = [33, -50 - S(a) * 2.4];
    tilt = 0.34 + S(a) * 0.08;
    paws = [g(0, -20), g(0.12, -14), g(0.5, 14), g(0.62, 19)];
    jaw = 1.2;
    fire = 1.1;
  } else if (tell > 0) {
    rump = [-21, -34 + tell];
    chest = [8 - tell * 3, -38 - tell * 11];
    head = [18 - tell * 6, -58 - tell * 12];
    tilt = 0.06 - tell * 0.5;
    paws = [[-26, 0], [-15, 0], [12 + tell * 6, -tell * 20], [20 + tell * 3, -tell * 12]];
    jaw = 0.6 + tell * 2;
    fire = 1 + tell * 0.6;
  } else if (strike) {
    rump = [-22, -36];
    chest = [12, -30];
    head = [27, -26 + strike];
    tilt = 1.02;
    paws = [[-33, 0], [-24, 0], [20, 0], [31, 0]];
    jaw = 1.6;
    fire = 1.6;
  } else if (spent) {
    chest = [11, -33];
    head = [30, -30];
    tilt = 0.5;
    paws = [[-26, 0], [-14, 0], [7, 0], [20, 0]];
    jaw = 1;
    fire = 0.4;
  } else if (fallen) {
    rump = [-19, -10];
    chest = [12, -11];
    head = [36, -9];
    tilt = 0.24;
    paws = [[-38, 0], [-8, 0], [30, 0], [34, 0]];
    jaw = 0.8;
    fire = 0;
  }
  const hoof = ([x, y]: Paw): void => f.poly([[x - 2.6, y - 0.2], [x - 1.6, y - 4], [x + 1.6, y - 4], [x + 4, y - 0.2]], PELT, { round: 1.4, bias: -0.6 });
  const back = (i: number): void => {
    const p = paws[i]!,
      l = hind(f, [rump[0] + (i ? 4 : 0), rump[1] + 3], [p[0], p[1] - 1.6], [14, 13, 9], [6, 2.7, 1.5], PELT);
    f.limb([p3(along(l.knee, l.hock, 0.5), 1.3), p3(l.hock, 1.4), [p[0] - 0.4, p[1] - 4, 1.1]], RACK, { bias: -0.4 });
    hoof(p);
  };
  const front = (i: number): void => {
    const p = paws[i]!,
      l = fore(f, [chest[0] + (i === 3 ? 3 : -1), chest[1] + 6], [p[0], p[1] - 1.6], [14, 13, 7], [4.8, 2.3, 1.5], PELT);
    f.limb([p3(along(l.knee, l.wrist, 0.4), 1.3), p3(l.wrist, 1.6), [p[0], p[1] - 4, 1.1]], RACK, { bias: -0.4 });
    hoof(p);
  };
  f.shade = -1.2;
  back(1);
  front(3);
  f.shade = 0;
  // Haunch and shoulder; between them the flank is gone, and something is burning in there.
  const mid = along(rump, chest, 0.5);
  f.limb([p3(rump, 8.6), [mid[0] - 2, mid[1] - 2.4, 7.4], [chest[0] - 4, chest[1], 10], [chest[0] + 1, chest[1] - 1, 9.4]], PELT, { smooth: true });
  f.limb([[rump[0] - 7, rump[1] - 3, 2], [rump[0] - 11, rump[1] + 1 + S(w), 1.4], [rump[0] - 12, rump[1] + 7 + S(w + 1), 0.4]], PELT, { smooth: true, bias: 0.4 });
  const q = (u: number, v: number): Pt => {
    const [x, y] = along(rump, chest, u);
    return [x, y + v];
  };
  const cave: Pt[] = [q(0.2, -5.4), q(0.5, -8.4), q(0.78, -7.4), q(0.86, 0), q(0.74, 7), q(0.46, 6), q(0.22, 3)];
  f.poly(cave, mat('flat', ['#150a10']));
  if (fire > 0) {
    const [cx, cy] = q(0.54, 1);
    for (const [c, k] of [['#5e1a16', 1], ['#a8381c', 0.8], ['#e86f28', 0.58], ['#ffbe58', 0.36], ['#fff6cc', 0.17]] as const) f.ball(cx, cy, 10.4 * k * (0.7 + fire * 0.24), 6.6 * k * (0.7 + fire * 0.24), mat('flat', [c]), { keep: (x, y) => f.has(x, y) });
    f.glow(cx, cy, 13 + fire * 4, EMBER, 0.3);
  }
  for (let i = 0; i < 5; i++) {
    const u = 0.26 + i * 0.125;
    f.limb([p3(q(u + 0.03, -8), 1.1), p3(q(u - 0.03, -1), 1.2), p3(q(u + 0.03, 6.4), 0.8)], BONE, { smooth: true, bias: -0.3 });
  }
  // Coat: what is left of it hangs off the spine and the brisket.
  for (let i = 0; i < 8; i++) {
    const [x, y] = q(i / 7.4 - 0.04, 0);
    f.limb([[x + 1, y - 7.4 - (i > 5 ? 2 : 0), 1.8], [x - 2.4, y - 11 - (i % 3) - (i > 5 ? 2 : 0), 0.4]], PELT, { bias: 0.9 });
  }
  for (let i = 0; i < 6; i++) {
    const [x, y] = q(0.62 + i * 0.09, 7 + (i > 2 ? 1 : 0));
    f.limb([[x, y - 1, 1.6], [x - 1.6 + S(w + i) * 0.6, y + 5 + (i % 3) * 1.6, 0.4]], PELT, { bias: i % 2 ? 0.3 : -0.5 });
  }
  back(0);
  front(2);
  // Neck and its ruff.
  const nk = along(chest, head, 0.55);
  f.limb([[chest[0] + 1, chest[1] - 2, 8.6], [nk[0] - 1, nk[1] + 0.6, 6], [head[0] - 2, head[1] + 1, 4]], PELT, { smooth: true });
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 6; i++) {
      const [x, y] = along([chest[0] + 6 - r * 6, chest[1] + 4 - r * 3], [head[0] - 1 - r * 3, head[1] + 4 - r * 3], i / 5.4);
      f.limb([[x - 1, y - 1.4, 2.4 - i * 0.14], [x - (r ? 4 : 1.4), y + 5.6 - r * 1.4 + (i % 2) * 1.4, 0.45]], PELT, { bias: r ? 0.9 : 0.1 + (i % 2) * 0.5 });
    }
  // The rack: two dead trees, hung with what they caught.
  const o = (u: number, v: number): Pt => turn([head[0] + u, head[1] + v], tilt, head);
  const beam = (pts: readonly Pt[], tines: readonly (readonly [number, number, number])[], sh: number): void => {
    f.shade = sh;
    const P = pts.map(([x, y]) => o(x, y));
    f.limb(P.map((p, i) => p3(p, 2.3 - i * 0.42)), RACK, { smooth: true });
    for (const [t, dx, dy] of tines) {
      const i = Math.min(pts.length - 2, Math.floor(t)),
        b = along(pts[i]!, pts[i + 1]!, t - i);
      f.limb([p3(o(b[0], b[1]), 1.4), p3(o(b[0] + dx * 0.6, b[1] + dy * 0.44), 1), p3(o(b[0] + dx, b[1] + dy), 0.4)], RACK, { smooth: true, bias: 0.3 });
      if (fire > 1) f.spot(...o(b[0] + dx, b[1] + dy), EMBER);
    }
    f.shade = 0;
  };
  beam([[2, -4], [8, -11], [17, -20], [20, -32], [15, -43]], [[0.6, 9, -3], [1.4, 10, -8], [2.2, 11, -10], [3, 7, -12], [2.6, -7, -9]], -0.9);
  beam([[-2, -4], [-9, -10], [-15, -21], [-13, -34], [-5, -44]], [[0.5, 6, -10], [1.3, -10, -5], [2, -11, -9], [2.8, 7, -9], [3.2, -8, -9]], 0);
  for (const [x, y, l] of [[-14, -22, 9], [18, -24, 7], [-12, -33, 6]] as const) {
    const [X, Y] = o(x, y);
    f.limb([[X, Y, 0.8], [X - 1 + S(w) * 0.8, Y + l * 0.6, 0.9], [X + S(w + 1) * 1.4, Y + l, 0.4]], mat('cloth', '#1c0f16 #3f1c22 #6e2f2c #a4563c'), { smooth: true });
  }
  // The face is only a skull it found that fitted.
  f.limb([p3(o(-2, -1), 1.6), p3(o(-9, -3.4), 0.4)], PELT, { bias: 0.6 });
  f.poly([o(-2, 3), o(4, 4 + jaw), o(13, 3.4 + jaw * 2), o(13, 5.4 + jaw * 2), o(3, 7 + jaw), o(-2, 6)], RACK, { round: 1.6, bias: -0.8 });
  f.poly([o(-5, 1), o(-4, -4.6), o(1, -6), o(5, -4), o(9, -1.6), o(15, -0.6), o(16, 2.4), o(12, 4), o(3, 5), o(-3, 5)], BONE, { round: 3 });
  f.carve([o(4, -2.6), o(14, 0.6)], 0.8);
  for (let i = 0; i < 4; i++) f.dot(...o(6 + i * 2, 4.6), BONE, 5), f.dot(...o(5.6 + i * 2, 3.4 + jaw * 1.5), BONE, 4);
  f.ball(...o(1.6, -1.4), 2.3, 2, mat('flat', ['#150a10']));
  f.ball(...o(13.4, 1), 1.2, 0.8, mat('flat', ['#150a10']));
  f.carve([o(-3, 1.6), o(2, 2.6), o(8, 2)], -1);
  if (fire > 0) {
    f.spot(...o(1.6, -1.4), fire > 1 ? WHITE : FIRE);
    f.spot(...o(2.6, -1.4), EMBER);
    f.glow(...o(1.6, -1.4), 3.4 + fire * 2.4, EMBER, 0.34);
    if (jaw > 1.4) f.glow(...o(9, 5), 6, EMBER, 0.34);
  }
  return f;
}

// ── The Widow of Rime ────────────────────────────────────────────────────────
const PANE = mat('cloth', '#080b1e #121b3e #1f3068 #345897 #5f9ad0 #b4e8ff');
const WEED = mat('cloth', '#12162a #2c3654 #596a8c #94a9c2 #cddfe8 #ffffff');
const PALE = mat('flesh', '#28304e #596a94 #94a8c8 #d0e0ec #ffffff');
const ICE = mat('metal', '#1a3462 #3a70aa #78bce6 #bdeeff #ffffff');
function rime({ tell, strike, spent, fallen, wave: w, run }: Moment): Figure {
  const f = fig(),
    fly = run >= 0,
    beat = fly ? C(run * TAU) : 0;
  const y = -46 + (fallen ? 20 : spent ? 5 : 0) - tell * 6 + (strike ? 3 : 0) + S(w) * 1.6 - beat * 2;
  const lean = fly ? 0.5 : strike ? 0.34 : -tell * 0.16 + (spent ? 0.3 : fallen ? 0.6 : 0.05);
  const q = (u: number, v: number): Pt => turn([u, y + v], lean, [0, y + 10]);
  const up = fly ? 0.32 + beat * 0.86 : 0.46 + S(w) * 0.1 + tell * 0.62 - (strike ? 0.86 - strike * 0.1 : 0) - (spent ? 0.7 : fallen ? 1 : 0);
  const lit = fallen ? 0 : 1 + tell + (strike ? 0.6 : 0);
  // Two pairs of wings like leaded windows that froze and broke.
  const pane = (s: number, sh: number, sx: number): void => {
    f.shade = sh;
    const lo = wing(f, q(s * 3, -4), s, up - 0.95, 25, 29, 5, PANE, { sx, spread: 1.1, notch: 0.2, first: 0.5, bias: -0.8 });
    const hi = wing(f, q(s * 4, -9), s, up, 50, 43, 6, PANE, { sx, spread: 1.25, notch: 0.22, first: 0.62, edge: ICE });
    for (const k of [lo, hi]) {
      for (const e of k.ends) {
        f.carve([along(k.elbow, e, 0.1), along(k.elbow, e, 0.94)], 1.4);
        f.spot(e[0], e[1], hex('#dcf6ff'), true);
      }
    }
    // The eye-spots a moth wears so as not to be eaten.
    const [ex, ey] = along(hi.elbow, hi.ends[1]!, 0.66);
    f.ball(ex, ey, 4 * sx, 4, WEED, { bias: -1 });
    f.ball(ex, ey, 2.7 * sx, 2.8, mat('flat', ['#5fd8ff']));
    f.ball(ex, ey, 1.2, 1.3, mat('flat', ['#f4ffff']));
    if (lit > 1) f.glow(ex, ey, 7, hex('#83f4ff'), 0.2 * lit);
    for (const t of [0.35, 0.7, 0.98]) {
      const [x, z] = along(hi.elbow, hi.tip, t);
      f.limb([[x, z, 1], [x + s * 1.6, z - 5 - t * 3, 0.35]], ICE);
    }
    f.shade = 0;
  };
  pane(1, -1, 0.86);
  pane(-1, 0, 1);
  // Gown: widow's weeds, frozen stiff in the last gust that caught them.
  const hem = Math.min(-2, y + 46);
  const drift = fly ? -26 : strike ? -12 : S(w) * 2;
  const g = (u: number, v: number): Pt => [q(u, v)[0], Math.min(-2, q(u, v)[1])];
  f.cloth([g(-4.4, 7), g(-8, 20), [drift - 15, hem - 9], [drift * 1.5 - 20, hem]], [g(3.6, 7), g(7, 20), [drift + 13, hem - 9], [drift * 1.5 + 15, hem]], WEED, { folds: 6, phase: w * 0.5, torn: 0.9, seed: 4, deep: 1.3 });
  f.cloth([g(-1, 8), g(-2, 20), [drift - 3, hem - 12]], [g(3, 8), g(5, 20), [drift + 7, hem - 12]], PANE, { folds: 2, phase: w * 0.5, torn: 0.8, seed: 8, deep: 1, bias: 0.4 });
  for (let i = 0; i < 7; i++) {
    const x = drift * 1.2 - 13 + i * 4.4;
    f.limb([[x, hem - 9 - (i % 3) * 3, 1], [x - 0.4, hem - 3 - (i % 2) * 3, 0.35]], ICE, { bias: -0.6 });
  }
  const arm = (s: number): void => {
    f.shade = s > 0 ? -0.8 : 0;
    const sh = q(s * 6, -5.6);
    const ha: Pt = strike ? [sh[0] + (s > 0 ? 24 : 17), sh[1] + (s > 0 ? 6 : 15)] : fallen ? [sh[0] + s * 9, Math.min(-3, sh[1] + 20)] : spent ? [sh[0] + s * 6 + 3, sh[1] + 21] : fly ? [sh[0] - 10 + s * 3, sh[1] + 16] : [sh[0] + s * (11 + tell * 5) + 2, sh[1] + 17 - tell * 35 + S(w + s) * 1.2];
    const el: Pt = [lerp(sh[0], ha[0], 0.5) + s * 3.4, lerp(sh[1], ha[1], 0.5) + 3.4];
    f.limb([p3(sh, 2), p3(el, 1.5), p3(ha, 1.1)], PALE);
    f.cloth([along(sh, el, 0.2), [el[0] - 3, el[1] + 11]], [along(el, ha, 0.3), [el[0] + 4 + S(w) * 0.8, el[1] + 13]], WEED, { folds: 2, torn: 0.9, seed: 3 + s, phase: w * 0.4, bias: 0.2 });
    const d = Math.atan2(ha[1] - el[1], ha[0] - el[0]);
    f.ball(ha[0], ha[1], 1.6, 1.5, PALE);
    for (const k of [-0.7, -0.25, 0.2, 0.65]) f.limb([p3(ha, 0.8), [ha[0] + C(d + k) * 4, ha[1] + S(d + k) * 4, 0.7], [ha[0] + C(d + k * 0.6) * 9, ha[1] + S(d + k * 0.6) * 9, 0.35]], ICE);
    if (lit > 1) f.glow(ha[0] + C(d) * 5, ha[1] + S(d) * 5, 7, hex('#83f4ff'), 0.16 * lit);
    f.shade = 0;
  };
  arm(1);
  // Corset of ribs, and the heart that stopped.
  f.poly([q(-6.4, -7), q(6, -7), q(6.4, -2), q(3.6, 8.4), q(-3.8, 8.4), q(-6.6, -2)], WEED, { round: 3.2, bias: 0.5 });
  for (const v of [-2.6, 0.4, 3.4]) f.carve([q(-5.4, v - 0.8), q(0, v + 1), q(5, v - 0.8)], 1.5);
  const [hx, hy] = q(1, -1);
  if (!fallen) {
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0, -1], [1, 1], [-1, 0]] as const) f.spot(hx + u, hy + v, u || v ? hex('#83f4ff') : WHITE);
    f.glow(hx, hy, 6 + lit * 2, hex('#83f4ff'), 0.3);
  }
  // Fur of hoarfrost at the shoulders.
  f.limb([p3(q(-7.6, -5.4), 2.4), p3(q(-3, -8.6), 2.5), p3(q(3, -8.8), 2.4), p3(q(7, -5.8), 2)], ICE, { smooth: true, bias: -0.3 });
  for (let i = 0; i < 7; i++) {
    const [x, z] = q(-7 + i * 2.3, -6);
    f.limb([[x, z, 1], [x - 0.6, z + 4 + (i % 2) * 2, 0.35]], ICE, { bias: i % 2 ? 0 : -0.8 });
  }
  arm(-1);
  // A long throat, a white face, the veil thrown back off it.
  f.limb([p3(q(0, -8), 1.9), p3(q(1.4, -14), 1.7)], PALE, { bias: -0.6 });
  const [x, z] = q(2, -18.6).map(Math.round) as [number, number];
  f.cloth([[x - 3, z - 6], [x - 8, z + 4], [x - 11 + drift * 0.7, z + 22], [x - 14 + drift * 1.2, z + 34]], [[x + 1, z - 6], [x - 3, z + 4], [x - 4 + drift * 0.6, z + 20], [x - 5 + drift, z + 31]], WEED, { folds: 3, phase: w * 0.6, torn: 0.8, seed: 6, bias: 0.4, deep: 1 });
  f.stamp(['...hhhh...', '..hhhh44..', '.hhh34444.', 'hhh3444445', 'hh33kk4kk4', 'hh23ke3ke3', 'hh23k43k43', '.h2333k33.', '.h.22333..', 'hh..2kk2..', '.h..2233..', '.h...22...'], x - 5, z - 5, { h: [PANE, 1], 2: [PALE, 1], 3: [PALE, 2], 4: [PALE, 3], 5: [PALE, 4], k: hex('#0b0f24'), e: fallen ? hex('#2a3d78') : lit > 1 ? WHITE : hex('#83f4ff') });
  if (!fallen) f.glow(x + 1, z, 4 + lit * 2, hex('#83f4ff'), 0.24);
  // Frozen tears, and a crown that grew on her.
  f.spot(x, z + 2, hex('#bdeeff'));
  f.spot(x + 3, z + 2, hex('#bdeeff'));
  for (const [u, l, k] of [[-5, 9, -3], [-2.6, 14, -1.6], [0.4, 18, 0], [3, 13, 1.6], [5, 8, 3]] as const) f.poly([[x + u - 1.7, z - 5], [x + u * 1.1 + k - 0.8, z - 5 - l * 0.6], [x + u * 1.2 + k * 1.4, z - 6 - l], [x + u * 1.1 + k + 1, z - 5 - l * 0.6], [x + u + 1.7, z - 5]], ICE, { round: 1.2, bias: u < 0 ? 0.3 : -0.3 });
  f.limb([[x - 5.6, z - 4, 1.1], [x + 0.4, z - 5.6, 1.4], [x + 5.4, z - 4, 1.1]], ICE, { smooth: true, bias: 0.4 });
  return f;
}

// ── The Briar Maw ────────────────────────────────────────────────────────────
const CANE = mat('leather', '#12070e #2e101c #561a2a #8a2c36 #bd5548 #e89a72');
const LIP = mat('flesh', '#2a0a18 #6a1830 #ac2f46 #e25f60 #ffab92');
const ROSE = mat('cloth', '#240614 #5a0e26 #9c1f38 #d84a50 #ff9478');
function maw({ tell, strike, spent, fallen, wave: w, run }: Moment): Figure {
  const f = fig(),
    going = run >= 0,
    a = run * TAU;
  const y = -33 + (fallen ? 13 : spent ? 5 : 0) - tell * 6 + (strike ? 6 : 0) + (going ? C(a * 2) * 1.6 : S(w) * 1.2);
  const x0 = going ? 3 : strike ? 6 : -tell * 4;
  const open = strike ? 0.16 : tell > 0 ? 0.82 + tell * 0.18 : fallen ? 0.5 : 0.7 + S(w) * 0.05;
  const live = !fallen;
  const thorns = (pts: readonly Pt[], n: number, l: number, sd = 1): void => {
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.7) / n) * (pts.length - 1),
        k = Math.min(pts.length - 2, Math.floor(t)),
        [x, z] = along(pts[k]!, pts[k + 1]!, t - k),
        d = Math.atan2(pts[k + 1]![1] - pts[k]![1], pts[k + 1]![0] - pts[k]![0]) + (i % 2 ? 1.2 : -1.2) * sd;
      f.limb([[x, z, 1.2], [x + C(d) * l, z + S(d) * l, 0.35]], BONE, { bias: -0.7 });
    }
  };
  // It walks on its own thicket: canes as thick as an arm, up over the shoulder and down to a hook.
  const leg = (s: number, i: number): void => {
    const [gx, gy] = going ? gait(run + (i % 2) * 0.5 + (s > 0 ? 0.25 : 0), 7, 11, 0.5) : [0, 0];
    const reachX = 25 + i * 11 + (strike ? 4 : 0) + (fallen ? 8 : 0);
    const root: Pt = [x0 + s * (12 + i * 1.6), y + 8 - i * 6],
      knee: Pt = [x0 * 0.6 + s * (reachX - 2) + gx * 0.4, y - 4 - i * 6 - tell * 4 * (i ? 1 : 0.4) + S(w + i) * 1.2 + gy * 0.5 + (fallen ? 6 : 0)],
      foot: Pt = [s * (reachX + 4) + gx, -1 + gy];
    const pts: Pt[] = [root, [lerp(root[0], knee[0], 0.6), lerp(root[1], knee[1], 0.6) - 5], knee, [knee[0] + s * 5, lerp(knee[1], foot[1], 0.5)], foot];
    f.limb(pts.map((p, k) => p3(p, [4, 3.4, 3, 2.2, 0.6][k]!)), CANE, { smooth: true });
    thorns(pts.slice(1), 6, 5, s);
  };
  f.shade = -1.2;
  for (const s of [1, -1]) leg(s, 2);
  f.shade = -0.6;
  for (const s of [1, -1]) leg(s, 1);
  f.shade = -0.1;
  for (const s of [1, -1]) leg(s, 0);
  f.shade = 0;
  const cx = x0 + 1,
    cy = y;
  // The crown of canes standing off it.
  for (let i = 0; i < 9; i++) {
    const t = -Math.PI * (0.06 + (i / 8) * 0.88),
      r = 31 + (i % 2) * 7 + tell * 4 + S(w + i) * 1;
    const p: Pt[] = [[cx + C(t) * 17, cy + S(t) * 17], [cx + C(t + 0.12) * (r * 0.8), cy + S(t + 0.12) * (r * 0.8)], [cx + C(t - 0.06) * r, cy + S(t - 0.06) * r]];
    f.limb([p3(p[0]!, 3), p3(p[1]!, 1.9), p3(p[2]!, 0.4)], CANE, { smooth: true, bias: i % 2 ? 0.4 : -0.3 });
    thorns(p, 2, 4);
  }
  // The body: a knot of cane pulled tight round a mouth.
  f.ball(cx, cy, 22, 21, CANE, { bias: -0.6 });
  for (let i = 0; i < 9; i++) {
    const t = i * 0.7 + 0.3,
      p: Pt[] = [0, 0.45, 0.9, 1.3].map((d, k) => [cx + C(t + d) * (21 - k * 0.6), cy + S(t + d) * (20 - k * 0.6)] as Pt);
    f.limb(p.map((o, k) => p3(o, 3.2 - k * 0.5)), CANE, { smooth: true, bias: i % 2 ? 0.5 : -0.1 });
  }
  const mx = cx + 2,
    my = cy + 1,
    R = 16;
  // Gums, throat, and what looks out of it.
  f.ball(mx, my, R + 1.8, R + 1.4, LIP, { bias: -0.2 });
  for (let i = 0; i < 14; i++) f.carve([[mx + C(i * 0.449) * (R - 1), my + S(i * 0.449) * (R - 1)], [mx + C(i * 0.449) * (R + 2), my + S(i * 0.449) * (R + 2)]], -1.2);
  f.ball(mx, my, R - 1, R - 1.4, mat('flat', ['#2c0716']));
  f.ball(mx, my, R - 4, R - 4.4, mat('flat', ['#16040c']));
  if (live && !strike) {
    const r = 4 + tell * 3.4;
    f.ball(mx + 1, my, r + 1.4, r + 1, LIP, { bias: -1 });
    f.ball(mx + 1, my, r, r * 0.94, BONE, { bias: 0.4 });
    f.ball(mx + 2, my, r * 0.62, r * 0.66, mat('flat', ['#ff5a3c']));
    f.ball(mx + 2, my, r * 0.4, r * 0.46, mat('flat', ['#ffd069']));
    for (let i = -Math.round(r * 0.5); i <= r * 0.5; i++) f.spot(mx + 2, my + i, hex('#16040c'));
    f.spot(mx, my - r * 0.5, WHITE);
    f.glow(mx + 1, my, 10 + tell * 7, hex('#ff5a3c'), 0.24 + tell * 0.12);
  } else if (strike) f.glow(mx, my, 15, hex('#ff5a3c'), 0.4);
  // Two rings of teeth: as the mouth shuts they meet in the middle.
  for (const [n, r1, l, wd, bias] of [[13, R - 0.6, 0.34, 2, -0.5], [17, R + 0.4, 0.52, 1.9, 0.3]] as const)
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU + n,
        r2 = r1 * Math.max(0.1, 1 - l * (1.9 - open * 1.3) - h01(i + n) * 0.1);
      const e: Pt = [mx + C(t) * r2, my + S(t) * r2];
      f.poly([[mx + C(t - 0.13) * r1, my + S(t - 0.13) * r1], e, [mx + C(t + 0.13) * r1, my + S(t + 0.13) * r1]], BONE, { round: wd * 0.5, bias });
    }
  // Roses, open where the canes cross; eyes, open where they do not.
  for (const [u, v, r] of [[-17, -14, 5.4], [15, -19, 4.6], [-21, 6, 4]] as const) {
    const X = cx + u,
      Y = cy + v;
    for (let i = 0; i < 5; i++) f.ball(X + C(i * 1.257 + 0.4) * r * 0.55, Y + S(i * 1.257 + 0.4) * r * 0.5, r * 0.6, r * 0.54, ROSE, { bias: i % 2 ? 0.4 : -0.2 });
    f.ball(X, Y, r * 0.46, r * 0.42, ROSE, { bias: 0.8 });
    f.dot(X, Y, ROSE, 0);
  }
  for (const [u, v, r] of [[-7, -20, 2.2], [1, -23, 2.8], [8, -21, 2], [-14, -5, 1.6]] as const) {
    if (live) eye(f, cx + u, cy + v, r, '#ff8059', 0.4);
    else f.ball(cx + u, cy + v, r, r * 0.4, CANE, { bias: 0.6 });
  }
  // Spit, thick as sap.
  for (const [u, l] of [[-6, 8], [3, 12], [9, 6]] as const) f.limb([[mx + u, my + 14, 1], [mx + u + S(w + u) * 0.6, my + 14 + l * (0.6 + tell * 0.6), 0.4]], LIP, { bias: 0.6 });
  return f;
}

// ── The Eyeless Sun ──────────────────────────────────────────────────────────
const PINION = mat('cloth', '#14070f #32101f #611f2c #994134 #d17a48 #ffc67c');
const ALB = mat('cloth', '#2a1722 #5b3c42 #967266 #ccaa86 #f3e0b4 #fffbe4');
function seraph({ tell, strike, spent, fallen, wave: w, run }: Moment): Figure {
  const f = fig(),
    fly = run >= 0,
    beat = fly ? C(run * TAU) : 0;
  const y = -46 + (fallen ? 20 : spent ? 5 : 0) - tell * 5 + (strike ? 2 : 0) + S(w) * 1.6 - beat * 2;
  const lean = fly ? 0.3 : strike ? 0.14 : spent ? 0.16 : fallen ? 0.3 : 0;
  const q = (u: number, v: number): Pt => turn([u, y + v], lean, [0, y + 8]);
  const lit = fallen ? 0 : 1 + tell + (strike ? 0.7 : 0);
  const drop = spent ? 0.5 : fallen ? 0.9 : strike ? 0.55 : 0;
  const flap = fly ? beat * 0.7 : S(w) * 0.07 + tell * 0.3 - drop;
  // The sun it carries, since it has none in its face.
  const [sx, sz] = q(1, -19);
  if (!fallen) f.glow(sx, sz, 30 + tell * 4, FIRE, 0.12 + lit * 0.05);
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * TAU + 0.13,
      r = (i % 2 ? 29 : 34) + (i % 6 === 0 ? 5 : 0) + tell * 3;
    f.limb([[sx + C(t) * 22, sz + S(t) * 22, 1.3], [sx + C(t) * r, sz + S(t) * r, 0.5]], GOLD, { bias: fallen ? -1.6 : i % 2 ? -0.5 : 0.4 });
  }
  for (const [r, m] of [[23.4, 1.5], [19.6, 0.6]] as const) f.limb(Array.from({ length: 41 }, (_, i) => [sx + C((i / 40) * TAU) * r, sz + S((i / 40) * TAU) * r, m] as Pt3), GOLD, { bias: fallen ? -1.4 : 0 });
  // Six wings: two raised, two spread, and two it covers its feet with.
  const plume = (s: number, sh: number, wx: number): void => {
    f.shade = sh;
    const hi = wing(f, q(s * 5, -9), s, Math.min(1.24, 0.92 + flap), 50 - tell * 3, 33, 8, PINION, { sx: wx, edge: GOLD, spread: 1.5, bias: -0.3 });
    const md = wing(f, q(s * 6, -5), s, 0.16 + flap * 1.2, 60, 35, 9, PINION, { sx: wx, edge: GOLD, spread: 1.4, bias: 0.1 });
    if (!fallen)
      for (const [k, t, r] of [[hi, 0.4, 2.6], [hi, 0.76, 1.8], [md, 0.3, 2.9], [md, 0.62, 2.3], [md, 0.88, 1.6]] as const) {
        const b = along(k.elbow, k.tip, t),
          e = k.ends[Math.max(0, Math.round((1 - t) * 4))]!;
        eye(f, ...along(b, e, 0.36), r * (wx < 1 ? 0.9 : 1), '#ffb83c', 0.5);
      }
    f.shade = 0;
  };
  plume(1, -0.9, 0.88);
  plume(-1, 0, 1);
  const trail = fly ? -20 : strike ? -7 : S(w) * 1.6;
  const low = Math.min(-2, y + 44);
  const g = (u: number, v: number): Pt => [q(u, v)[0], Math.min(-3, q(u, v)[1])];
  if (!fly) f.cloth([g(-5, 8), g(-9, 22), [trail * 0.7 - 11, low - 6]], [g(5, 8), g(9, 22), [trail * 0.7 + 10, low - 6]], ALB, { folds: 5, phase: w * 0.5, torn: 0.9, seed: 5, deep: 1.2, bias: -0.8 });
  const skirt = (s: number, sh: number): void => {
    f.shade = sh;
    const a = g(s * 6, 7),
      tipx = trail * 0.55 - s * 5,
      pts: Pt[] = [a, [a[0] + s * 8, lerp(a[1], low, 0.32)], [a[0] + s * 8, lerp(a[1], low, 0.55)]];
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      pts.push([lerp(a[0] + s * 8, tipx, t) + trail * 0.2, lerp(low - 9, low, t)]);
      if (i < 4) pts.push([lerp(a[0] + s * 8, tipx, t + 0.125), lerp(low - 15, low - 6, t)]);
    }
    pts.push(g(-s * 1, 12));
    f.poly(pts, PINION, { round: 3 });
    for (let i = 0; i < 4; i++) f.carve([[lerp(a[0] + s * 8, tipx, i / 4 + 0.125), lerp(low - 15, low - 6, i / 4)], [lerp(a[0] + s * 5, a[0], i / 4), lerp(a[1] + 8, a[1] + 14, i / 4)]], -1.4);
    f.limb([p3(a, 1.4), [a[0] + s * 8, lerp(a[1], low, 0.32), 1.4], [a[0] + s * 8.4, lerp(a[1], low, 0.6), 0.6]], GOLD, { smooth: true });
    f.shade = 0;
  };
  skirt(1, -0.7);
  skirt(-1, 0);
  // Arms: too long, and at the ends of them the eyes it took out.
  const arm = (s: number): void => {
    f.shade = s > 0 ? -0.7 : 0;
    const sh = q(s * 8, -6);
    const ha: Pt = strike ? [sh[0] + s * 17, sh[1] + 11] : fallen ? [sh[0] + s * 13, Math.min(-4, sh[1] + 19)] : spent ? [sh[0] + s * 10, sh[1] + 19] : [sh[0] + s * (14 + tell * 2), sh[1] + 13 - tell * 26 + S(w + s) * 1.4 - (fly ? 4 : 0)];
    const el: Pt = [lerp(sh[0], ha[0], 0.55) + s * 1.6, Math.max(sh[1], ha[1]) + 4.4 - tell * 3];
    f.cloth([[sh[0] - 2, sh[1]], [el[0] - 4, el[1] + 11]], [along(el, ha, 0.35), [el[0] + 5, el[1] + 13 + S(w)]], ALB, { folds: 2, torn: 0.7, seed: 4 + s, phase: w * 0.4, trim: GOLD });
    f.limb([p3(sh, 2.8), p3(el, 2.2)], ALB);
    f.limb([p3(el, 1.7), p3(ha, 1.2)], BONE);
    f.wire([along(el, ha, 0.5), along(el, ha, 0.62)], GOLD, 4);
    if (!fallen) {
      for (const k of [-0.8, -0.4, 0, 0.4, 0.8]) f.limb([[ha[0] + k * 2, ha[1] - 1, 0.9], [ha[0] + k * 5, ha[1] - 5, 0.7], [ha[0] + k * 5.4, ha[1] - 8.4, 0.35]], BONE);
      eye(f, ha[0], ha[1] - 2, 3.4 + tell * 0.6, '#ffb83c', 0.6);
      f.glow(ha[0], ha[1] - 2, 7 + lit * 2, FIRE, 0.14 * lit);
    } else for (const k of [-0.6, 0, 0.6]) f.limb([p3(ha, 0.9), [ha[0] + s * 4, ha[1] + k * 3, 0.4]], BONE);
    f.shade = 0;
  };
  arm(1);
  // Breastbone and ribs under a gold collar.
  f.poly([q(-8, -8), q(8, -8), q(8.6, -3), q(5, 9), q(-5, 9), q(-8.6, -3)], mat('flat', ['#1a0a12']));
  for (const v of [-4.4, -1.4, 1.6, 4.4]) for (const s of [-1, 1]) f.limb([p3(q(s * 0.8, v + 1.4), 1), p3(q(s * 5, v), 1.1), p3(q(s * (7.6 - Math.max(0, v) * 0.5), v - 1.6), 0.8)], BONE, { smooth: true, bias: s > 0 ? -0.6 : 0.1 });
  f.limb([p3(q(0, -5), 1.3), p3(q(0, 8), 1.1)], BONE, { bias: 0.3 });
  if (!fallen) f.glow(...q(0, 0), 7, EMBER, 0.2 * lit);
  f.limb([p3(q(-9, -6), 2.4), p3(q(-4, -9), 2.4), p3(q(0, -7.4), 2.2), p3(q(4, -9), 2.4), p3(q(9, -6), 2)], GOLD, { smooth: true });
  f.poly([q(-2.4, -6.6), q(2.4, -6.6), q(0, -1.6)], GOLD, { round: 1.4, bias: 0.4 });
  f.limb([p3(q(-5, 8.6), 1.4), p3(q(5, 8.6), 1.4)], GOLD);
  arm(-1);
  // The skull: smooth bone where the eyes should be, split down the brow with light.
  f.limb([p3(q(0, -9), 2), p3(q(0.4, -13), 2)], BONE, { bias: -0.8 });
  const [x, z] = q(1, -20).map(Math.round) as [number, number];
  f.ball(x + 0.4, z - 1.4, 7.4, 7, BONE);
  f.poly([[x - 4.4, z + 2], [x + 5, z + 2], [x + 4, z + 8], [x + 1.6, z + 9.6], [x - 1.6, z + 9.4], [x - 3.8, z + 7]], BONE, { round: 2.6, bias: -0.3 });
  f.carve([[x - 5, z + 1], [x - 2.6, z + 2], [x - 0.4, z + 1]], -1.3);
  f.carve([[x + 2, z + 1], [x + 4, z + 2], [x + 6, z + 1]], -1.3);
  f.dot(x + 0.4, z + 3.4, BONE, 0);
  f.dot(x + 1.4, z + 3.4, BONE, 0);
  for (let i = -3; i <= 4; i++) f.dot(x + i, z + 6, BONE, i % 2 ? 0 : 5), f.dot(x + i, z + 7, BONE, i % 2 ? 1 : 4);
  if (!fallen) {
    for (let i = 0; i < 6; i++) f.spot(x + 1 + [0, 1, 0, 0, -1, 0][i]!, z - 5 + i, i > 1 && i < 5 ? WHITE : FIRE);
    f.glow(x + 1, z - 3, 5 + lit * 2, FIRE, 0.3);
  }
  // Crown.
  for (let i = -3; i <= 3; i++) {
    const l = 17 - Math.abs(i) * 3.2 + tell * 3,
      X = x + 0.6 + i * 2.5;
    f.poly([[X - 1.5, z - 7], [X + i * 0.7 - 1.1, z - 8 - l * 0.7], [X + i * 1.1, z - 9 - l], [X + i * 0.7 + 1.1, z - 8 - l * 0.7], [X + 1.5, z - 7]], GOLD, { round: 1, bias: i % 2 ? -0.5 : 0.4 });
  }
  f.limb([[x - 6.4, z - 6, 1.3], [x + 0.6, z - 7.8, 1.5], [x + 7.4, z - 6, 1.3]], GOLD, { smooth: true, bias: 0.5 });
  return f;
}

const PAINT = [hart, rime, maw, seraph] as const;
/** One picture. `row`: hart, rime, maw, seraph. */
export function paintDread(row: number, frame: number, run = -1) {
  return buried(PAINT[row]!({
    tell: run < 0 && frame >= 4 && frame <= 7 ? (frame - 3) / 4 : 0,
    strike: run < 0 && (frame === 8 || frame === 9) ? frame - 7 : 0,
    spent: run < 0 && frame === 10,
    fallen: run < 0 && frame === 11,
    wave: run >= 0 ? run * TAU : frame * (TAU / 4),
    run,
  }).finish(), DREAD_FEET - 1);
}
