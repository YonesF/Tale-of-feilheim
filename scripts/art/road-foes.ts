/**
 * The East Road's bestiary (T-099, sculpted anew in T-172): six foes and three rare bosses of the moor. Things that were
 * buried, burnt or left out in the rain, and got up again.
 *
 * `roadFrames()` gives every frame by name ("wight.idle.0") with the pixel its feet stand on; build-art packs them into
 * one sheet. Facing right, the ground at y = 0. Weapons and claws end where src/game/data/road.ts says they reach.
 */
import { hex, Pixmap } from '../lib/pixmap.ts';
import { elbow, Figure, mat, turn, type Mat, type Pt, type Pt3 } from '../lib/figure.ts';
import { between, along, p3, rig, step, sword, type Build, type Stance } from './rig.ts';
import { roadFx } from './blows.ts';
import { packSheet, type Cell } from '../lib/pack.ts';

export interface RoadFrame {
  img: Pixmap;
  ox: number;
  oy: number;
}
const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const BONE = mat('bone', '#2a2030 #55464a #8d7b68 #c2b08e #e9dcba #fffbe6');
const OLDBONE = mat('bone', '#231d2a #463d44 #756857 #a8977a #d3c4a0 #f4ecd0');
const IRON = mat('metal', '#100e18 #26222f #45404e #6c6672 #9c959b #dcd6d2', undefined, '#7a4128');
const RUST = mat('metal', '#190d12 #351c1e #5c3325 #87492e #b27447 #e2b27c', undefined, '#9a4f28');
const BRONZE = mat('metal', '#13211f #2a4a42 #4d7c68 #82ab8c #bcd8b4 #f2fbe0', undefined, '#3c7a68');
const GOLD = mat('metal', '#2c1a18 #63401f #a5752c #dcae4a #f8dc82 #fffbdc');
const SOUL = hex('#5fe0a0'),
  SOULHOT = hex('#c8ffe0'),
  EMBER = hex('#ff7a2e'),
  FIRE = hex('#ffc25a'),
  WHITE = hex('#ffffff');
const h01 = (n: number): number => {
  const v = S(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const cyc = <T>(n: number, fn: (u: number, i: number) => T): T[] => Array.from({ length: n }, (_, i) => fn(i / n, i));

// ── Barrow Wight ─────────────────────────────────────────────────────────────
const SHROUD = mat('cloth', '#0d111c #1b2434 #2f3f50 #4b6070 #758f94 #a9c2b8');
const LICHEN = mat('cloth', '#142420 #274238 #456850 #6f9470 #a3bd8c');
const MANE = mat('cloth', '#3c4a54 #74868a #aebdb8 #e2ebe0');
const THANE: Build = { hw: 4.4, spine: 10.6, arm: [6.2, 6.6], leg: [5, 5], neck: 5 };
interface Thane extends Stance {
  blade: number;
  hot?: number;
}
function wight(p: Thane): Figure {
  const f = new Figure(72, 56, 34, 53),
    j = rig(THANE, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip,
    hot = p.hot ?? 1;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  const eye = hot > 1 ? WHITE : hot > 0 ? SOULHOT : hex('#2c4a40');
  // The grave cloak, coming apart into the mist it walks on.
  f.cloth([b(-0.9, 1.02), b(-1.5 - fl * 0.8, 0.3), [hx - 9 - fl * 13, hy + 9], [hx - 6 - fl * 20, -1 + S(w) * 0.8]], [b(0.5, 1.02), b(0.2 - fl * 0.4, 0.3), [hx + 1 - fl * 9, hy + 9], [hx + 0.6 - fl * 15, -2.4 + S(w + 1) * 0.8]], SHROUD, { folds: 3, phase: w * 0.5, torn: 0.95, seed: 3, deep: 1, bias: -0.6 });
  // Skirt of rags over nothing at all.
  f.cloth([b(-0.7, 0.24), [hx - 4 - fl * 4, hy + 6], [hx - 2 - fl * 11, -2 + S(w + 2) * 0.7]], [b(0.76, 0.24), [hx + 4.4 - fl * 3, hy + 6], [hx + 3.4 - fl * 8, -3 + S(w + 3) * 0.7]], SHROUD, { folds: 2.4, phase: w * 0.5 + 1, torn: 0.95, seed: 7, deep: 0.9, bias: 0.2 });
  f.shade = -1;
  f.limb([p3(j.shF, 1.5), p3(j.elF, 1.1), p3(j.haF, 0.9)], OLDBONE, { bias: -0.2 });
  f.ball(j.haF[0], j.haF[1], 1.3, 1.2, OLDBONE);
  f.shade = 0;
  // The rib cage, open, with its light still on.
  f.poly([b(-0.8, 0.96), b(0.7, 0.98), b(0.94, 0.6), b(0.5, 0.22), b(-0.5, 0.22), b(-0.9, 0.6)], mat('flat', ['#0b1016']));
  for (const q of [0.84, 0.66, 0.48, 0.32]) f.limb([p3(b(-0.72, q + 0.04), 0.5), p3(b(0.1, q - 0.05), 0.55), p3(b(0.86 - (0.84 - q) * 0.5, q + 0.05), 0.45)], OLDBONE, { smooth: true, bias: 0.3 });
  f.limb([p3(b(-0.1, 0.94), 0.6), p3(b(0, 0.16), 0.6)], OLDBONE);
  if (hot > 0) {
    const [cx, cy] = b(0.2, 0.6);
    f.spot(cx, cy, eye);
    f.spot(cx, cy + 1, SOUL);
    f.glow(cx, cy, 6, SOUL, 0.34);
  }
  f.limb([p3(b(-0.56, 0.18), 0.9), p3(b(0.62, 0.16), 0.9)], BRONZE);
  f.ball(...b(0.24, 0.14), 1.5, 1.4, GOLD, { bias: 0.4 });
  // Moss mantle and a brooch.
  f.limb([p3(b(-0.94, 0.92), 1.9), p3(b(-0.2, 1.06), 1.7), p3(b(0.74, 0.98), 1.5)], LICHEN, { smooth: true });
  f.dot(...b(0.36, 0.94), GOLD, 4);
  // Hair that kept growing, and a boar-crested helm.
  f.limb([[x - 2, y - 1, 2], [x - 5 - fl * 3, y + 5, 2], [x - 7 - fl * 8 + S(w) * 0.8, y + 12, 0.6]], MANE, { smooth: true, bias: -0.6 });
  f.stamp(['...3445..', '..234554.', '.12344454', '.1gGGHHGg', '.13kk4kk4', '.13ek5ek4', '..234k43.', '..1h3k3h.', '...hkkkh.', '...hhhHh.', '....hHh..'], x - 4, y - 5, {
    1: [BRONZE, 0], 2: [BRONZE, 1], 3: [OLDBONE, 2], 4: [OLDBONE, 3], 5: [OLDBONE, 4], g: [GOLD, 1], G: [GOLD, 3], H: [GOLD, 4], k: hex('#0b1016'), e: eye, h: [MANE, 1],
  });
  f.stamp(['..3445..', '.234455.', '1234444.'], x - 3, y - 5, { 1: [BRONZE, 1], 2: [BRONZE, 2], 3: [BRONZE, 2], 4: [BRONZE, 3], 5: [BRONZE, 4] });
  f.limb([[x - 3.6, y - 4.6, 0.9], [x - 1, y - 7.6, 1.2], [x + 2.4, y - 7.2, 1.2], [x + 5, y - 5.6, 0.7]], BRONZE, { smooth: true, bias: 0.5 });
  f.dot(x + 4, y - 7, GOLD, 4);
  if (hot > 0) f.glow(x + 2, y, hot > 1 ? 7 : 4, SOUL, 0.32);
  // The leaf blade it was buried with.
  const q = (u: number, v: number): Pt => turn([j.haN[0] + u, j.haN[1] + v], p.blade, j.haN);
  f.poly([q(1.6, -1), q(6, -1.3), q(10, -2), q(14.8, 0), q(10, 2), q(6, 1.3), q(1.6, 1)], BRONZE, { round: 1.4, bias: 0.6 });
  f.carve([q(2, 0), q(13, 0)], -1.2);
  f.limb([p3(q(1.2, -2.2), 0.7), p3(q(1.2, 2.2), 0.7)], GOLD);
  f.wire([q(-0.6, 0), q(-2.4, 0)], LICHEN, 1);
  f.ball(...q(-3.2, 0), 1, 1, GOLD);
  f.limb([p3(j.shN, 1.7), p3(j.elN, 1.3)], OLDBONE);
  f.limb([p3(j.elN, 1.2), p3(j.haN, 1)], OLDBONE, { bias: 0.4 });
  f.limb([p3(along(j.elN, j.haN, 0.3), 1.6), p3(along(j.elN, j.haN, 0.7), 1.5)], BRONZE, { bias: 0.4 });
  f.ball(j.haN[0], j.haN[1], 1.4, 1.3, OLDBONE, { bias: 0.4 });
  f.cloth([b(-1, 1.04), [j.shN[0] - 3 - fl, j.shN[1] + 5]], [[j.shN[0] + 2.4, j.shN[1] - 1], [j.shN[0] + 2 - fl, j.shN[1] + 5.4]], SHROUD, { folds: 1, torn: 0.8, seed: 5, phase: w * 0.4, bias: 0.5 });
  // Ground mist.
  for (let i = 0; i < 7; i++) f.spot(hx - 9 + i * 2.8 + S(w + i) * 1.4 - fl * 5, -1 - h01(i + 4) * 2.6, i % 3 ? hex('#5a7a7c') : hex('#a9d8c0'));
  return f;
}

// ── Beasts on four legs ──────────────────────────────────────────────────────
export type Paw = readonly [number, number];
/** A hind leg: thigh forward, hock back, paw flat. */
export function hind(f: Figure, hip: Pt, paw: Paw, [l1, l2, l3]: Pt3, [r0, r1, r2]: Pt3, m: Mat, bias = 0): { knee: Pt; hock: Pt } {
  const hock: Pt = [paw[0] - l3 * 0.42, paw[1] - l3 * 0.9],
    k = elbow(hip, hock, l1, l2, -1);
  f.limb([p3(hip, r0), p3(k, r1), p3(hock, r2), [paw[0], paw[1] - r2 * 0.7, r2]], m, { bias });
  return { knee: k, hock };
}
/** A fore leg: elbow back, wrist forward. */
export function fore(f: Figure, sh: Pt, paw: Paw, [l1, l2, l3]: Pt3, [r0, r1, r2]: Pt3, m: Mat, bias = 0): { knee: Pt; wrist: Pt } {
  const wrist: Pt = [paw[0] - l3 * 0.1, paw[1] - l3],
    k = elbow(sh, wrist, l1, l2, 1);
  f.limb([p3(sh, r0), p3(k, r1), p3(wrist, r2), [paw[0], paw[1] - r2 * 0.7, r2]], m, { bias });
  return { knee: k, wrist };
}

// ── Moor Hound ───────────────────────────────────────────────────────────────
const HIDE = mat('leather', '#0a0912 #1a1723 #2f2a38 #4c4452 #766a72 #a59689');
interface Dog {
  /** Hips and shoulders, the head's middle and tilt, the four paws (near hind, far hind, near fore, far fore). */
  rump: Pt;
  chest: Pt;
  head: readonly [number, number, number];
  paws: readonly [Paw, Paw, Paw, Paw];
  jaw?: number;
  tail?: number;
  wave?: number;
  hot?: number;
}
function hound(p: Dog): Figure {
  const f = new Figure(64, 44, 30, 41),
    w = p.wave ?? 0,
    hot = p.hot ?? 1;
  const [rx, ry] = p.rump,
    [cx, cy] = p.chest,
    [hx, hy, a] = p.head;
  const claws = ([x, y]: Paw): void => {
    f.limb([[x - 0.6, y - 1.1, 1.3], [x + 1.8, y - 0.7, 0.9]], HIDE, { bias: 0.4 });
    f.dot(x + 3, y - 0.6, BONE, 4);
    f.dot(x + 1, y - 0.2, BONE, 3);
  };
  // Tail: a whip of vertebrae.
  const t = p.tail ?? 0;
  f.limb([[rx - 2, ry - 1, 1.6], [rx - 6, ry - 3 - t * 2, 1.1], [rx - 10, ry - 2 - t * 5 + S(w) * 0.8, 0.8], [rx - 14, ry - 4 - t * 7 + S(w + 1) * 1.4, 0.35]], HIDE, { smooth: true });
  for (let i = 0; i < 4; i++) f.dot(rx - 4 - i * 2.6, ry - 3.4 - t * (2 + i * 1.6), OLDBONE, 3 + (i % 2));
  f.shade = -1.1;
  hind(f, [rx + 1, ry + 0.6], p.paws[1], [6.4, 5.4, 4.6], [2.6, 1.6, 1], HIDE);
  claws(p.paws[1]);
  fore(f, [cx + 0.6, cy + 1], p.paws[3], [6, 4.8, 2.6], [2.2, 1.5, 1.1], HIDE);
  claws(p.paws[3]);
  f.shade = 0;
  // Starved barrel: deep chest, no belly, ribs through the skin.
  f.limb([[rx, ry, 3.6], [(rx + cx) / 2 - 1.4, (ry + cy) / 2 - 1.2, 2.7], [cx - 3, cy + 0.4, 4.6], [cx + 0.6, cy + 0.2, 4.2]], HIDE, { smooth: true });
  for (let i = 0; i < 4; i++) {
    const x = cx - 7.4 + i * 2.2,
      y = cy - 1.4 + (3 - i) * 0.2;
    f.limb([[x, y - 0.4, 0.45], [x + 0.9, y + 2, 0.5], [x + 0.4, y + 4.4, 0.4]], OLDBONE, { bias: -0.2 });
  }
  // The spine stands out of the back like a fence.
  for (let i = 0; i <= 7; i++) {
    const u = i / 7,
      x = rx + (cx - rx) * u - 1,
      y = ry + (cy - ry) * u - 3.4 - (u > 0.6 ? 1.4 : u < 0.2 ? 0.4 : 0);
    f.limb([[x + 0.6, y + 1.2, 0.9], [x - 0.8, y - 1 - (i % 2) * 0.8 - (u > 0.6 ? 1 : 0), 0.35]], OLDBONE, { bias: 0.2 });
  }
  const hl = hind(f, [rx, ry + 0.8], p.paws[0], [6.6, 5.4, 4.6], [3.2, 1.8, 1.1], HIDE, 0.2);
  f.carve([[rx - 1, ry + 2.4], hl.knee], -1);
  claws(p.paws[0]);
  fore(f, [cx - 0.4, cy + 1.4], p.paws[2], [6.2, 4.8, 2.6], [2.8, 1.7, 1.2], HIDE, 0.3);
  claws(p.paws[2]);
  // Neck, a ruff of black thorns, then the skull it wears for a face.
  f.limb([[cx, cy - 1, 3.6], [(cx + hx) / 2, (cy + hy) / 2 - 0.8, 3], [hx - 1.4, hy, 2.7]], HIDE, { smooth: true });
  for (let i = 0; i < 5; i++) {
    const u = i / 4,
      x = cx - 2 + (hx - cx) * u,
      y = cy - 4 + (hy - cy) * u;
    f.limb([[x + 0.8, y + 1.8, 1.1], [x - 3, y - 2.4 - (i % 2), 0.35]], HIDE, { bias: 0.8 });
  }
  const o = (u: number, v: number): Pt => turn([hx + u, hy + v], a, [hx, hy]);
  for (const s of [0, 1]) f.limb([p3(o(-1.2 + s * 1.6, -1.8), 1.1), p3(o(-3.4 + s * 1.4, -6.4), 0.35)], HIDE, { bias: s ? 0.2 : -0.6 });
  const jw = p.jaw ?? 0.2;
  f.poly([o(-0.6, 1.4), o(1.6, 1.8 + jw), o(7.4, 1.4 + jw * 4), o(7.2, 2.6 + jw * 4), o(1, 3.6 + jw * 2)], OLDBONE, { round: 1, bias: -0.6 });
  if (jw > 0.4) f.poly([o(1.6, 1.4), o(6.6, 1), o(6.4, 1.4 + jw * 3.4), o(2, 2 + jw)], mat('flat', ['#5e1626']));
  f.poly([o(-2.6, 0.6), o(-1.4, -2.6), o(1.8, -2.8), o(4, -1.2), o(8.6, -0.6), o(8.8, 1.2), o(4, 1.8), o(-1, 2)], BONE, { round: 1.8, bias: -0.2 });
  for (let i = 0; i < 4; i++) f.dot(...o(4 + i * 1.4, 2 + (i % 2) * 0.4), BONE, 5);
  if (jw > 0.4) for (let i = 0; i < 3; i++) f.dot(...o(3.4 + i * 1.6, 0.8 + jw * 3.2), BONE, 5);
  f.dot(...o(8.4, -0.2), HIDE, 0);
  f.spot(...o(1.6, -0.8), hot > 0 ? (hot > 1 ? WHITE : SOULHOT) : hex('#1a1723'));
  f.spot(...o(2.6, -0.6), hot > 0 ? SOUL : hex('#1a1723'));
  f.dot(...o(1, -1.8), HIDE, 0);
  f.dot(...o(3.4, -1.4), HIDE, 0);
  if (hot > 0) f.glow(...o(2, -0.8), hot > 1 ? 6 : 3.6, SOUL, 0.34);
  return f;
}

// ── Bone Beetle ──────────────────────────────────────────────────────────────
const CHITIN = mat('leather', '#0e0a12 #211820 #3c2c30 #5e4642 #8a6a58');
interface Bug {
  legs: number;
  up?: number;
  flip?: boolean;
  open?: number;
  hot?: number;
  sag?: number;
  /** How far the head is drawn in under the shell (0–1). */
  tuck?: number;
}
function skullOn(f: Figure, x: number, y: number, r: number, bias: number, lit: boolean): void {
  f.ball(x, y, r, r * 0.92, BONE, { bias });
  for (const s of [-0.36, 0.5]) {
    f.dot(x + s * r, y + 0.1 * r, BONE, 0);
    if (r > 3) f.dot(x + s * r + 1, y + 0.1 * r, BONE, 0);
    if (lit) f.spot(x + s * r, y + 0.1 * r, SOUL);
  }
  f.dot(x + 0.1 * r, y + 0.52 * r, BONE, 1);
}
function beetle(p: Bug): Figure {
  const f = new Figure(52, 36, 25, 33);
  const sg = p.sag ?? 0,
    lit = (p.hot ?? 1) > 0;
  if (p.flip) {
    // On its back, everything soft in the air.
    f.poly([[-11, -5], [-8, -1.4], [0, -0.4], [8, -1.4], [11, -5], [6, -7.4], [-6, -7.4]], BONE, { round: 3, bias: -0.6 });
    for (const x of [-7, -1, 5]) f.carve([[x, -6], [x + 1.4, -1]], -1.8);
    f.limb([[-8, -7.4, 2.2], [0, -8.2, 2.8], [7, -7.6, 2.2]], CHITIN, { smooth: true });
    for (let i = -3; i <= 3; i++) f.carve([[i * 2.4, -9.6], [i * 2.4 + 0.5, -6]], -1);
    for (let i = 0; i < 6; i++) {
      const x = -7 + i * 2.8,
        k = S(p.legs * Math.PI + i * 1.9) * 2.4;
      f.limb([[x, -9, 1], [x + k * 0.6, -12.4, 0.9], [x + k + (i % 2 ? 2 : -2), -15 - Math.abs(k) * 0.5, 0.4]], CHITIN, { bias: i % 2 ? 0.6 : 0 });
    }
    f.ball(10.4, -6.6, 2.8, 2.4, CHITIN);
    f.spot(11.4, -6, EMBER);
    f.limb([[12, -5.4, 0.9], [15, -4.6, 0.7], [16, -6.4, 0.4]], OLDBONE);
    f.limb([[12, -7.6, 0.9], [14.6, -9, 0.7], [16.4, -8, 0.4]], OLDBONE);
    return f;
  }
  const up = p.up ?? 0;
  // Six legs in two threes, elbows out past the rim of the shell: it scuttles, and you can count them.
  const legs = (near: boolean): void => {
    f.shade = near ? 0 : -1;
    for (let i = 0; i < 3; i++) {
      const x = -8.4 + i * 7,
        way = i ? 1 : -1,
        [sx, sy] = step(p.legs + ((i % 2 === 1) !== near ? 0.5 : 0), 2.8, 2.6);
      const kx = x + way * 4.2 + sx * 0.5 + (near ? 0 : 1.4),
        fx = x + way * 5 + sx + (near ? 0 : 2);
      f.limb([[x, -4 + sg, 1.3], [kx, -5.4 + sg * 0.6 + sy * 0.5, 1.15]], CHITIN, { bias: near ? 0.8 : 0 });
      f.limb([[kx, -5.4 + sg * 0.6 + sy * 0.5, 0.95], [fx, -0.4 + sy, 0.4]], CHITIN, { bias: near ? 1.2 : 0.2 });
      if (near) f.dot(kx, -6 + sg * 0.6 + sy * 0.5, OLDBONE, 4);
    }
    f.shade = 0;
  };
  legs(false);
  f.limb([[-9, -4 + sg, 2], [8, -4.4 + sg, 2.4]], CHITIN, { bias: -0.4 });
  // The head: mandibles of jawbone, ember eyes.
  const tk = (p.tuck ?? 0) * 6;
  f.dx -= tk;
  f.ball(11, -5.6 + sg - up * 0.4, 3.2, 2.9, CHITIN, { bias: 0.2 });
  f.limb([[12.6, -4 + sg, 1.1], [16, -3.4 + sg - (p.open ?? 0), 1], [17.4, -5.6 + sg, 0.4]], OLDBONE, { smooth: true, bias: 0.4 });
  f.limb([[12.6, -3 + sg, 1.1], [15.4, -1.6 + sg + (p.open ?? 0), 0.9], [17.6, -2.4 + sg, 0.4]], OLDBONE, { smooth: true });
  f.limb([[11.4, -8 + sg, 0.6], [14, -11.4 + sg, 0.5], [17, -11.8 + sg, 0.35]], CHITIN, { smooth: true, bias: 1 });
  if (lit) {
    f.spot(12, -6.4 + sg, EMBER);
    f.spot(13, -6 + sg, FIRE);
    f.glow(12.4, -6.2 + sg, 3.6, EMBER, 0.34);
  }
  f.dx += tk;
  // The shell: a barrow of skulls, grown together under one ridge of spines.
  const y0 = -5 + sg;
  f.poly([[-13, y0], [-12.6, y0 - 4.6], [-8.6, y0 - 9.8], [-2, y0 - 12.4 - up], [4.6, y0 - 11], [9.4, y0 - 6], [10.4, y0]], BONE, { round: 5, bias: -0.3 });
  f.one(() => {
    skullOn(f, -7, y0 - 5.6, 3.8, 0.2, false);
    skullOn(f, 4.6, y0 - 5.8, 3.6, -0.3, false);
  });
  skullOn(f, -1.6, y0 - 7.4, 4.5, 0.5, lit);
  f.limb([[-13.4, y0 + 0.2, 0.9], [-1, y0 + 0.9, 1.1], [10.8, y0 + 0.2, 0.9]], OLDBONE, { smooth: true, bias: 0.6 });
  for (const [x, h] of [[-9.6, 3], [-5.4, 4], [-0.6, 4.6], [4, 3.6], [7.6, 2.6]] as const) {
    const y = y0 - 12 + Math.abs(x + 1) * 0.42 - (x > -4 && x < 3 ? up : 0);
    f.limb([[x, y + 1.6, 1.1], [x - 1.2, y - h * 0.8, 0.35]], BONE, { bias: 0.6 });
  }
  f.limb([[-11, y0 - 5.6, 1], [-12.4, y0 - 3, 1.1], [-12, y0 - 1, 0.7]], LICHEN);
  legs(true);
  return f;
}
function beetleBall(turnBy: number, tight: boolean): Figure {
  const f = new Figure(52, 36, 25, 33);
  const r = 9.4,
    y = -9.4;
  for (let i = 0; i < 9; i++) {
    const a = turnBy + (i * TAU) / 9;
    f.limb([[C(a) * (r - 1), y + S(a) * (r - 1), 1.3], [C(a) * (r + 2.4), y + S(a) * (r + 2.4), 0.35]], BONE, { bias: 0.2 });
  }
  f.ball(0, y, r, r, BONE, { bias: -0.3 });
  for (const [k, d, q] of [[0, 4.6, 3.7], [2.1, 4.8, 3.5], [4.2, 4.6, 3.8]] as const) {
    const a = turnBy + k;
    skullOn(f, C(a) * d, y + S(a) * d, q, C(a) < 0 ? 0.4 : -0.4, false);
  }
  const a = turnBy + 1.05;
  f.limb([[C(a) * 1, y + S(a) * 1, 1.4], [C(a) * 7.6, y + S(a) * 7.6, 1.5]], CHITIN, { bias: 0.2 });
  f.spot(C(a) * 6.4, y + S(a) * 6.4, tight ? FIRE : EMBER);
  f.glow(C(a) * 6.4, y + S(a) * 6.4, 3.6, EMBER, 0.34);
  return f;
}
function beetleWreck(k: number): Figure {
  const f = new Figure(52, 36, 25, 33);
  f.limb([[-6, -1.4, 1.8], [5, -1.6, 1.6]], CHITIN);
  f.poly([[-14, -0.4], [-13.4, -4], [-8, -6 + k], [-4, -2]], BONE, { round: 2.4 });
  f.poly([[4, -1.6], [8, -6.4 + k], [13.6, -4], [14.4, -0.4]], BONE, { round: 2.4, bias: -0.4 });
  skullOn(f, 0.4, -3.4, 3.4, 0.2, k < 1);
  for (const [x, l] of [[-10, 3], [9.6, 3.4], [15.6, 1.6]] as const) f.limb([[x, -5 + k, 0.9], [x + 1, -5 + k - l, 0.35]], BONE);
  f.limb([[14, -1, 0.7], [18, -0.8, 0.4]], OLDBONE);
  return f;
}

// ── Thornling ────────────────────────────────────────────────────────────────
const BRIAR = mat('leather', '#0f0b14 #221a24 #3b3034 #5d5044 #87795a');
const PETAL = mat('cloth', '#1e0818 #43102c #7a1c40 #b43a56 #e4707a #ffb8a4');
const LEAF = mat('cloth', '#10201c #21402c #3d6536 #6c8f44 #a8bc62');
const SOIL = mat('leather', '#120d12 #291d1c #45312a #6a4c3a');
interface Weed {
  /** How far out of the ground (0–1), the stalk's lean, how open the flower is. */
  up: number;
  lean: number;
  open: number;
  wave: number;
  lash?: number;
  wilt?: number;
}
function thorn(p: Weed): Figure {
  const f = new Figure(84, 56, 30, 53);
  const u = p.up,
    w = p.wave,
    wl = p.wilt ?? 0;
  const H = 21 * u,
    hx = p.lean * 12 + S(w) * 0.6 + wl * 11,
    hy = -H - 2 + wl * 13 * u;
  f.shade = -0.6;
  f.limb([[-9, 0, 1.4], [-4, -2.6, 2], [0, -1, 2]], BRIAR, { smooth: true });
  f.shade = 0;
  const vine = (s: number, k: number): void => {
    const bx = hx * 0.4 + s * 1,
      by = -H * 0.5;
    f.limb([[bx, by, 1.5], [bx + s * 6 * u, by - 5 * u + S(w + k) * 0.8, 1.2], [bx + s * 9 * u, by + 1 + S(w + k + 1) * 1, 1], [bx + s * 8 * u, by + 7 * u, 0.4]], BRIAR, { smooth: true, bias: s < 0 ? -0.6 : 0.3 });
    for (const [a, d] of [[4, -4], [8, -2], [9, 3]] as const) f.limb([[bx + s * a * u, by + d * u, 0.7], [bx + s * (a + 1.6) * u, by + (d - 2) * u, 0.35]], BONE, { bias: -0.4 });
  };
  if (u > 0.3) {
    vine(-1, 0);
    if (p.lash === undefined) vine(1, 2);
  }
  // Stalk: two briars wound round each other.
  if (u > 0.12) {
    for (const s of [1, -1]) f.limb([[s * 2, 0, 2.6], [s * -1.4 + hx * 0.2, -H * 0.34, 2.2], [s * 1.4 + hx * 0.6, -H * 0.68, 1.8], [hx, hy + 3, 1.7]], BRIAR, { smooth: true, bias: s > 0 ? -0.6 : 0.5 });
    for (let i = 0; i < 4; i++) {
      const t = 0.2 + i * 0.2,
        s = i % 2 ? 1 : -1;
      f.limb([[hx * t * 0.8 + s * 1.6, -H * t, 0.9], [hx * t * 0.8 + s * 4.6, -H * t - 1.8, 0.35]], BONE, { bias: -0.2 });
    }
    for (const s of [-1, 1]) f.poly([[hx * 0.5, -H * 0.58], [hx * 0.5 + s * 4, -H * 0.58 - 3], [hx * 0.5 + s * 8, -H * 0.58 - 0.6 + S(w) * 0.6], [hx * 0.5 + s * 4, -H * 0.58 + 1]], LEAF, { round: 1.2, bias: s < 0 ? 0.3 : -0.5 });
  }
  // The flower: hooded petals round a throat full of teeth.
  const o = p.open,
    R = (3.6 + o * 2.6) * Math.max(0.55, u);
  if (u > 0.1) {
    for (const [a, l, z] of [[-2.7, 1.5, -1], [-1.9, 1.75, -0.6], [-1.2, 1.7, -0.7], [-0.4, 1.5, -1]] as const) f.poly([[hx, hy], [hx + C(a - 0.36) * R * l * 0.8, hy + S(a - 0.36) * R * l * 0.8], [hx + C(a) * R * (l + o * 0.3), hy + S(a) * R * (l + o * 0.3)], [hx + C(a + 0.36) * R * l * 0.8, hy + S(a + 0.36) * R * l * 0.8]], PETAL, { round: 1.6, bias: z + 0.6 });
    f.ball(hx + 0.6, hy, R, R * 0.92, PETAL, { bias: -0.2 });
    f.ball(hx + 1.4, hy + 0.2, R * 0.66, R * 0.62, mat('flat', ['#23060f']));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.2;
      f.dot(hx + 1.4 + C(a) * R * 0.6, hy + 0.2 + S(a) * R * 0.56, BONE, 4 + (i % 2));
    }
    if (wl < 0.5) {
      f.spot(hx + 1.4, hy + 0.2, o > 0.8 ? WHITE : hex('#ff9ab0'));
      f.spot(hx + 2.4, hy + 0.2, hex('#ff5c86'));
      f.glow(hx + 1.6, hy, o > 0.8 ? 7 : 4, hex('#ff5c86'), 0.34);
    }
    for (const [a, l] of [[0.5, 1.3], [1.3, 1.36], [2.1, 1.3], [2.9, 1.24]] as const) f.poly([[hx + C(a) * R * 0.5, hy + S(a) * R * 0.5], [hx + C(a - 0.5) * R * 0.95, hy + S(a - 0.5) * R * 0.95], [hx + C(a) * R * l, hy + S(a) * R * l], [hx + C(a + 0.5) * R * 0.95, hy + S(a + 0.5) * R * 0.95]], PETAL, { round: 1.2, bias: a < 1.6 ? 0.2 : 0.8 });
  }
  // The lash: one long arm of thorns.
  if (p.lash !== undefined) {
    const k = p.lash;
    const pts: Pt3[] = k > 0.5 ? [[2, -H * 0.5, 1.9], [13, -21, 1.7], [26, -17, 1.4], [35.4, -8, 0.5]] : [[2, -H * 0.5, 1.8], [14, -13, 1.6], [25, -5, 1.4], [31, -2, 0.5]];
    f.limb(pts, BRIAR, { smooth: true, bias: 0.5 });
    for (let i = 0; i < 7; i++) {
      const t = (i + 0.6) / 7,
        n = Math.min(2, Math.floor(t * 3)),
        q = along(pts[n]!.slice(0, 2) as unknown as Pt, pts[n + 1]!.slice(0, 2) as unknown as Pt, t * 3 - n);
      f.limb([[q[0], q[1] - 0.6, 0.9], [q[0] + (i % 2 ? 1.6 : -0.6), q[1] + (i % 2 ? 3.4 : -4), 0.35]], BONE, { bias: 0.2 });
    }
    f.spot(pts[3]![0], pts[3]![1], hex('#ff9ab0'));
  }
  // The turned earth it stands in.
  f.limb([[-9 - u * 2, -0.6, 1.2], [-3, -1.6 - u * 0.6, 2.1], [4, -1.4 - u * 0.4, 2], [10 + u * 2, -0.6, 1.1]], SOIL, { smooth: true });
  for (let i = 0; i < 5; i++) f.ball(-8 + i * 4.2, -1.4 - h01(i) * 1.4, 1.1 + h01(i + 7) * 0.5, 0.9, SOIL, { bias: 0.6 });
  if (u <= 0.1) for (const x of [-3, 3.4]) f.limb([[x, -1.6, 1], [x + 0.6, -5.4, 0.35]], BRIAR, { bias: 0.8 }), f.dot(x + 0.6, -5.4, PETAL, 4);
  return f;
}

// ── Cinder Imp ───────────────────────────────────────────────────────────────
const CHAR = mat('leather', '#0b080c #1f1518 #392524 #5f3c30 #926040');
const MEMBRANE = mat('cloth', '#1c0a10 #471318 #84261e #c94f24 #f28f3c #ffd68a');
interface Imp {
  /** The wingbeat: 1 high, −1 low. */
  wing: number;
  lean: number;
  hands: readonly [Pt, Pt];
  coal?: number;
  wave?: number;
  dead?: boolean;
  y?: number;
}
function imp(p: Imp): Figure {
  const f = new Figure(60, 52, 29, 47);
  const w = p.wave ?? 0,
    y0 = p.y ?? 0;
  const b = (x: number, y: number): Pt => turn([x, y0 + y], p.lean, [0, y0 - 7]);
  const wing = (s: number, sh: number): void => {
    f.shade = sh;
    const o = b(-1.4 + s * 1.6, -10.4),
      k = p.wing;
    const elb: Pt = [o[0] - 5 + s * 1.4, o[1] - 5.4 * k - 2],
      tip: Pt = [o[0] - 13 + s * 3, o[1] - 10.6 * k - 1],
      m: Pt = [o[0] - 13.6 + s * 2.4, o[1] - 1.6 * k + 3.4],
      l: Pt = [o[0] - 7.4 + s * 1.4, o[1] + 1.4 * k + 4.4];
    f.poly([o, elb, tip, along(tip, m, 0.55).map((v, i) => v + (i ? 0 : 1.8)) as unknown as Pt, m, along(m, l, 0.5).map((v, i) => v - (i ? 1.6 : 0)) as unknown as Pt, l, b(-0.6, -6)], MEMBRANE, { round: 2.4, bias: -0.1 });
    for (const q of [tip, m, l]) f.limb([p3(elb, 0.7), p3(q, 0.4)], CHAR, { bias: 0.6 });
    f.limb([p3(o, 1.1), p3(elb, 0.8)], CHAR, { bias: 0.6 });
    f.dot(elb[0], elb[1] - 1, BONE, 4);
    f.shade = 0;
  };
  wing(1, -1.2);
  // Tail with a live coal at the end of it.
  const t0 = b(-2, -4);
  f.limb([p3(t0, 1.1), [t0[0] - 4, t0[1] + 3, 0.8], [t0[0] - 8, t0[1] + 2 + S(w) * 1, 0.6], [t0[0] - 10, t0[1] - 1.4 + S(w + 1) * 1.4, 0.5]], CHAR, { smooth: true });
  if (!p.dead) f.spot(t0[0] - 10, t0[1] - 2 + S(w + 1) * 1.4, FIRE), f.spot(t0[0] - 11, t0[1] - 1 + S(w + 1) * 1.4, EMBER);
  const leg = (x: number, d: number, sh: number): void => {
    f.shade = sh;
    const h = b(x, -4),
      k: Pt = [h[0] + 2.4 + d, h[1] + 2],
      a: Pt = [h[0] - 0.6 + d * 1.4, h[1] + 5];
    f.limb([p3(h, 1.6), p3(k, 1.2), p3(a, 0.8)], CHAR);
    for (const q of [-0.4, 1.6]) f.limb([p3(a, 0.6), [a[0] + q + 0.8, a[1] + 1.6, 0.35]], BONE, { bias: -0.4 });
    f.shade = 0;
  };
  leg(1, S(w) * 0.6 + 0.6, -1);
  const arm = (sh: Pt, ha: Pt, s: number): void => {
    f.shade = s;
    const e = elbow(sh, ha, 4.6, 4.8, 1);
    f.limb([p3(sh, 1.4), p3(e, 1), p3(ha, 0.9)], CHAR);
    for (const q of [-0.7, 0, 0.7]) f.limb([p3(ha, 0.6), [ha[0] + C(q - 0.4) * 2.6, ha[1] + S(q - 0.4) * 2.6, 0.35]], BONE, { bias: -0.2 });
    f.shade = 0;
  };
  arm(b(1.6, -10), p.hands[1], -1);
  // A pot belly of slag with the fire showing at every seam.
  f.limb([p3(b(-0.6, -4.6), 2.7), p3(b(0, -7), 3.3), p3(b(0.4, -10.4), 2.6)], CHAR, { smooth: true });
  const seam = (pts: Pt[]): void => {
    for (let i = 0; i + 1 < pts.length; i++) for (let t = 0; t <= 1; t += 0.2) f.spot(...along(b(...pts[i]!), b(...pts[i + 1]!), t), p.dead ? hex('#5f2418') : (i + Math.round(t * 5)) % 3 ? EMBER : FIRE, true);
  };
  seam([[-1.6, -9.4], [0.2, -7.6], [-0.6, -5.6], [1, -4]]);
  seam([[2.4, -8.6], [0.4, -7.4]]);
  if (!p.dead) f.glow(...b(0.4, -7), 6, EMBER, 0.3);
  leg(-1, -S(w) * 0.6 - 0.4, 0);
  // Head: too much jaw, a goat's horns, cinders for eyes.
  const [hx, hy] = b(2, -14.4).map(Math.round) as [number, number];
  f.limb([[hx + 1.6, hy - 2.6, 1.2], [hx + 3, hy - 6, 0.9], [hx + 1.4, hy - 9, 0.35]], OLDBONE, { smooth: true, bias: -0.8 });
  f.limb([[hx - 2.4, hy, 1.2], [hx - 7, hy - 1.6, 0.35]], CHAR, { bias: 0.2 });
  f.ball(hx, hy, 3.9, 3.6, CHAR, { bias: 0.2 });
  f.poly([[hx - 1.6, hy + 1], [hx + 4.6, hy + 0.6], [hx + 5.4, hy + 2.4], [hx + 2.4, hy + 4], [hx - 1, hy + 3.4]], CHAR, { round: 1.4, bias: 0.4 });
  if (!p.dead) {
    for (let i = 0; i < 6; i++) f.spot(hx - 0.6 + i, hy + 1.8 + (i % 2), i % 2 ? FIRE : EMBER);
    for (const [e, c] of [[0, FIRE], [1, WHITE], [3, FIRE], [4, WHITE]] as const) f.spot(hx + e, hy - 0.6, c);
    f.dot(hx - 0.4, hy - 1.6, CHAR, 0);
    f.dot(hx + 3, hy - 1.6, CHAR, 0);
    f.glow(hx + 2, hy, 5, EMBER, 0.24);
  }
  f.limb([[hx - 1.6, hy - 2.8, 1.4], [hx - 3.6, hy - 6.4, 1.1], [hx - 1.8, hy - 9.6, 0.4]], OLDBONE, { smooth: true, bias: 0.3 });
  wing(0, 0);
  arm(b(-1.4, -10), p.hands[0], 0);
  if (p.coal) {
    const [cx, cy] = [(p.hands[0][0] + p.hands[1][0]) / 2 + 0.6, Math.min(p.hands[0][1], p.hands[1][1]) - 2.8];
    f.ball(cx, cy, 3.4, 3.2, MEMBRANE, { bias: 1.4 });
    f.ball(cx, cy, 1.7, 1.6, mat('flat', ['#fff2c0']));
    f.glow(cx, cy, 9 + p.coal * 2, FIRE, 0.4);
    for (let i = 0; i < 4; i++) f.spot(cx - 3 + i * 2, cy - 5 - ((i * 3 + p.coal * 2) % 4), i % 2 ? FIRE : EMBER);
  }
  return f;
}
function impHeap(): Figure {
  const f = new Figure(60, 52, 29, 47);
  f.limb([[-7, -1.2, 1.3], [-1, -2.6, 2.6], [5, -1.4, 1.6]], CHAR, { smooth: true });
  f.poly([[-3, -3], [-9, -5], [-12, -0.6], [-5, -0.4]], MEMBRANE, { round: 1.4, bias: -1 });
  f.limb([[4, -2.6, 1], [6.4, -5, 0.8], [5, -7, 0.35]], OLDBONE, { smooth: true });
  for (const [x, y] of [[-2, -3], [0, -2], [3, -2], [-5, -1]] as const) f.spot(x, y, x % 2 ? EMBER : hex('#8a3418'));
  return f;
}

// ── Rust Knight ──────────────────────────────────────────────────────────────
const RAG = mat('cloth', '#150e14 #2c1a22 #4c2a2e #754440 #a26c58');
const MOSS = LICHEN;
const HULK: Build = { hw: 7, spine: 12, arm: [7, 7.4], leg: [7, 7.2], neck: 4 };
interface Hulk extends Stance {
  /** The maul's angle in the near hand; the portcullis: its middle and tilt. */
  maul: number;
  gate: readonly [number, number, number];
  hot?: number;
}
function rustknight(p: Hulk): Figure {
  const f = new Figure(92, 68, 40, 65),
    j = rig(HULK, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    [hx, hy] = p.hip,
    hot = p.hot ?? 1;
  f.cloth([b(-0.8, 0.96), b(-1.3, 0.3), [hx - 9 - fl * 6, Math.min(-2, hy + 7)]], [b(0.1, 0.96), b(-0.2, 0.3), [hx - 2 - fl * 5, Math.min(-3, hy + 8)]], RAG, { folds: 2, phase: w * 0.4, torn: 0.95, seed: 8, bias: -0.8 });
  const plate = (a: Pt, c: Pt, r0: number, r1: number, m: Mat, bias = 0): void => {
    f.limb([p3(a, r0 * 0.78), p3(c, r1 * 0.78)], IRON, { bias: -0.6 });
    f.limb([p3(along(a, c, 0.14), r0), p3(along(a, c, 0.86), r1)], m, { bias });
  };
  const leg = (h: Pt, k: Pt, a: Pt, t: number): void => {
    plate(h, k, 3.4, 3, RUST, -0.6);
    plate(k, a, 3, 2.7, IRON);
    f.ball(k[0] + 0.6, k[1], 2.7, 2.6, RUST, { bias: 0.4 });
    f.poly([turn([a[0] - 3.2, a[1] + 2.2], t, a), turn([a[0] - 2.4, a[1] - 1.4], t, a), turn([a[0] + 2.4, a[1] - 1], t, a), turn([a[0] + 6, a[1] + 1.2], t, a), turn([a[0] + 6, a[1] + 2.2], t, a)], RUST, { round: 1.8, bias: -0.2 });
  };
  f.shade = -1.2;
  leg(j.hiF, j.knF, j.anF, p.far[2]);
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near[2]);
  f.cloth([b(-0.9, 0.24), [hx - 6 - fl * 2, hy + 6]], [b(0.9, 0.24), [hx + 6.4 - fl * 2, hy + 6]], IRON, { folds: 5, torn: 0.5, seed: 4, bias: -0.6 });
  f.cloth([b(-0.3, 0.24), [hx - 1.4 - fl * 2, hy + 8]], [b(0.5, 0.24), [hx + 3 - fl * 2, hy + 8]], RAG, { folds: 1, torn: 0.8, seed: 2, phase: w * 0.4, bias: 0.8 });
  // A boiler of a breastplate, riveted, burst, and patched with something else's door.
  f.poly([b(-1, 0.96), b(0.9, 0.98), b(1.2, 0.6), b(1, 0.12), b(-0.96, 0.12), b(-1.16, 0.56)], RUST, { round: 5 });
  f.poly([b(-0.3, 0.86), b(0.66, 0.84), b(0.72, 0.44), b(-0.24, 0.42)], IRON, { round: 1.6, bias: 0.2 });
  for (const [u, v] of [[-0.18, 0.78], [0.56, 0.76], [0.6, 0.5], [-0.14, 0.5]] as const) f.dot(...b(u, v), IRON, 5);
  for (const [u, v] of [[-0.86, 0.5], [-0.8, 0.3], [-0.5, 0.2], [0.2, 0.2], [0.8, 0.26]] as const) f.dot(...b(u, v), RUST, 5);
  f.carve([b(0.3, 0.8), b(0.12, 0.64), b(0.34, 0.5)], -2.4);
  if (hot > 0) for (const t of [0.2, 0.5, 0.8]) f.spot(...along(b(0.26, 0.76), b(0.26, 0.52), t), t === 0.5 ? FIRE : EMBER, true);
  f.limb([p3(b(-0.9, 0.12), 1), p3(b(0.98, 0.1), 1)], IRON, { bias: 0.4 });
  // Birch and moss have started on the back of him.
  for (const [u, v, l] of [[-1, 0.96, 9], [-0.7, 1.06, 6], [-1.2, 0.7, 5]] as const) {
    const o = b(u, v);
    f.limb([p3(o, 0.8), [o[0] - l * 0.5, o[1] - l * 0.6, 0.6], [o[0] - l * 0.6, o[1] - l, 0.35]], BRIAR, { smooth: true, bias: 0.8 });
    f.ball(o[0] - l * 0.6, o[1] - l, 1.3, 1, MOSS, { bias: 0.6 });
  }
  f.limb([p3(b(-1.06, 0.9), 2.2), p3(b(-0.5, 1.06), 1.9), p3(b(0.1, 1.02), 1.2)], MOSS, { smooth: true });
  // The helm: a bell, split up the front.
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  f.poly([b(-0.6, 1.1), b(0.8, 1.12), b(1, 0.84), b(-0.8, 0.82)], IRON, { round: 1.8 });
  f.stamp(['...3455...', '..234565..', '.12345654.', '.123445543', '.123444443', '1gGHHHHHGg', '1kkkkkkkkk', '.122k44k33', '.1223k3k43', '.112k3k32.', '1g1GGGGGg2'], x - 5, y - 6, {
    1: [RUST, 0], 2: [RUST, 1], 3: [RUST, 2], 4: [RUST, 3], 5: [RUST, 4], 6: [RUST, 5], g: [IRON, 1], G: [IRON, 3], H: [IRON, 4], k: hex('#0d090c'),
  });
  f.limb([[x, y - 6, 1.1], [x - 0.4, y - 8.4, 0.9]], IRON, { bias: 0.6 });
  if (hot > 0) {
    for (const e of [1, 3]) f.spot(x + e, y, hot > 1 ? WHITE : FIRE);
    f.glow(x + 2, y, hot > 1 ? 7 : 4, EMBER, 0.34);
  }
  // The shield: a portcullis torn out of its own gatehouse.
  const [gx, gy, t] = p.gate;
  const o = (u: number, v: number): Pt => turn([gx + u, gy + v], t, [gx, gy]);
  f.shade = -0.7;
  plate(j.shF, j.elF, 2.8, 2.5, IRON);
  plate(j.elF, o(-1.6, 0), 2.6, 2.2, RUST);
  f.ball(j.shF[0] + 0.6, j.shF[1] + 0.4, 4, 3.6, RUST);
  f.shade = 0;
  f.poly([o(-5, -10), o(5, -10), o(5, 8), o(-5, 8)], mat('flat', ['#150e14']));
  for (const u of [-4.8, 0, 4.8]) {
    f.limb([p3(o(u, -12.4), 1.1), p3(o(u, 9.4), 1.2), p3(o(u, 13), 0.35)], IRON, { bias: u < 0 ? 0.6 : 0 });
  }
  for (const v of [-9.6, -2.6, 4.6]) {
    f.limb([p3(o(-6.6, v), 1.2), p3(o(6.6, v), 1.2)], RUST, { bias: 0.3 });
    for (const u of [-4.8, 0, 4.8]) f.dot(...o(u, v - 0.4), IRON, 5);
  }
  f.limb([p3(o(3, -7), 0.8), p3(o(4.4, -2), 0.9), p3(o(2.4, 1), 0.6)], MOSS, { smooth: true });
  // The maul: a smith's anvil on a gate bar.
  const m = (u: number, v: number): Pt => turn([j.haN[0] + u, j.haN[1] + v], p.maul, j.haN);
  f.limb([p3(m(-7, 0), 1), p3(m(19, 0), 1.1)], HAFTWOOD, { bias: 0.2 });
  f.wire([m(-3, -1), m(-3, 1)], IRON, 4);
  f.poly([m(15, -6.4), m(22.6, -7.2), m(24, -4.6), m(22.6, -2), m(22.6, 2.4), m(24, 5), m(22.6, 7.2), m(15, 6.4), m(16.6, 3), m(16.6, -3)], IRON, { round: 2.4, bias: 0.4 });
  f.wire([m(17, -5), m(17, 5)], RUST, 3);
  f.wire([m(20, -6), m(20, 6)], RUST, 2);
  for (const v of [-4, 4]) f.dot(...m(18.4, v), RUST, 5);
  plate(j.shN, j.elN, 3.1, 2.8, IRON, 0.2);
  plate(j.elN, j.haN, 3, 2.6, RUST, 0.2);
  f.ball(j.haN[0], j.haN[1], 2.4, 2.3, IRON, { bias: 0.6 });
  // Pauldron, with the rivets it has left.
  const [sx, sy] = j.shN;
  f.ball(sx - 0.4, sy + 3, 4.6, 3, IRON, { bias: -0.2 });
  f.ball(sx - 0.2, sy, 5, 4.2, RUST, { bias: 0.4 });
  f.carve([[sx - 4.6, sy + 1.6], [sx, sy + 3], [sx + 4.6, sy + 1.4]], -1.8);
  for (const u of [-3, 0, 3]) f.dot(sx + u, sy + 0.6 - Math.abs(u) * 0.1, RUST, 5);
  return f;
}
const HAFTWOOD = mat('leather', '#1c1014 #3a2420 #5f3f2e #8c6242');
function rustHeap(): Figure {
  const f = new Figure(92, 68, 40, 65);
  f.limb([[-24, -2, 1.1], [18, -2.4, 1.1]], HAFTWOOD);
  f.poly([[-31, -0.4], [-32, -9], [-29, -10], [-25, -8], [-24, -0.4]], IRON, { round: 2.4 });
  f.poly([[-14, -1], [-12, -9], [-3, -12.6], [6, -10], [9, -1]], RUST, { round: 5 });
  f.carve([[-10, -8], [-1, -7], [7, -6]], -1.8);
  f.ball(-6, -11, 3.4, 2, MOSS, { bias: 0.4 });
  f.limb([[-9, -9.6, 0.8], [-13, -15, 0.6], [-13.6, -19, 0.35]], BRIAR, { smooth: true, bias: 0.8 });
  f.ball(-13.6, -19, 1.4, 1.1, MOSS, { bias: 0.6 });
  f.poly([[10, -0.6], [10.4, -7], [14, -9.6], [18, -8.6], [20, -5], [20.4, -0.6]], RUST, { round: 3, bias: 0.3 });
  f.wire([[14, -5], [19.6, -4.4]], mat('flat', ['#0d090c']), 0);
  for (const x of [23, 28, 33]) f.limb([[x, -0.6, 1], [x + 2, -4.4, 0.6]], IRON);
  f.limb([[20, -1.4, 1.1], [36, -1.6, 1.1]], RUST);
  return f;
}

// ── The Moor King ────────────────────────────────────────────────────────────
const PEAT = mat('cloth', '#080e10 #12201f #22372f #3b5744 #5f7f5c #96ae80');
const LINER = mat('cloth', '#12080f #2a0f1c #4e1a28 #7d3036');
const HAIRWHITE = mat('cloth', '#38443f #6c7f74 #a5b8a6 #dfe9d6');
const DEADKING: Build = { hw: 7.4, spine: 20, arm: [12, 12.6], leg: [14, 14], neck: 8 };
interface DeadKing extends Stance {
  blade: number;
  hot: number;
  wide?: number;
  /** Raised open hand: its light. */
  call?: number;
}
function moorking(p: DeadKing): Figure {
  const f = new Figure(168, 118, 78, 113),
    j = rig(DEADKING, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    wd = p.wide ?? 0,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  const eye = p.hot > 1 ? WHITE : SOULHOT;
  // The cloak: a hillside. Turf at the shoulders, red silk far inside, roots for a hem.
  const L: Pt[] = [b(-1, 1.04), b(-2 - fl * 0.8 - wd * 0.1, 0.4), [hx - 17 - wd - fl * 20, hy + 12], [hx - 22 - wd * 2 - fl * 34, -1]],
    Q: Pt[] = [b(0.6, 1.04), b(0.3 - fl * 0.5, 0.4), [hx + 1 - fl * 12, hy + 12], [hx + 4 - fl * 24, -1]];
  f.cloth(L, Q, LINER, { folds: 5, phase: w * 0.4, torn: 0.5, seed: 4, deep: 1.1, bias: -0.6 });
  f.cloth(L, Q.map(([a, c], i) => [a - 3 - i * 2.6, c]), PEAT, { folds: 5, phase: w * 0.4, torn: 0.85, seed: 7, deep: 1.2, bias: -0.1 });
  for (let i = 0; i < 9; i++) {
    const a = hx - 20 - wd * 2 - fl * 32 + i * (2.8 + fl * 0.6);
    f.limb([[a, -5, 1], [a - 2 + S(w + i) * 1.2, -1.8, 0.7], [a - 4 + S(w + i + 1) * 1.6, 0, 0.35]], BRIAR, { smooth: true, bias: i % 2 ? 0.6 : 0 });
  }
  const arm = (sh: Pt, el: Pt, ha: Pt, far: boolean): void => {
    f.shade = far ? -1 : 0;
    f.cloth([along(sh, el, 0.3), [along(sh, el, 0.7)[0] - 3 - fl * 6, along(sh, el, 0.7)[1] + 14]], [along(el, ha, 0.3), [along(el, ha, 0.16)[0] - fl * 6 + S(w) * 0.8, along(el, ha, 0.16)[1] + 16]], PEAT, { folds: 2, phase: w * 0.5, torn: 0.9, seed: far ? 2 : 9, bias: -0.3, deep: 1 });
    f.limb([p3(sh, 2.8), p3(el, 2.1)], OLDBONE);
    f.limb([p3(el, 1.9), p3(ha, 1.4)], OLDBONE);
    f.limb([[along(el, ha, 0.1)[0] + 0.8, along(el, ha, 0.1)[1] + 1.4, 0.9], [ha[0] + 0.4, ha[1] + 1, 0.8]], OLDBONE, { bias: -1 });
    f.limb([p3(along(el, ha, 0.5), 2.4), p3(along(el, ha, 0.86), 2.1)], GOLD, { bias: 0.2 });
    f.carve([along(el, ha, 0.66), [along(el, ha, 0.66)[0] + 1.4, along(el, ha, 0.66)[1] + 2.4]], -1.8);
    f.shade = 0;
  };
  const claw = (h: Pt, d: number): void => {
    f.ball(h[0], h[1], 2, 1.9, OLDBONE, { bias: 0.4 });
    for (const q of [-0.7, -0.25, 0.2, 0.7]) f.limb([p3(h, 0.9), [h[0] + C(d + q) * 4, h[1] + S(d + q) * 4, 0.7], [h[0] + C(d + q * 0.6) * 7, h[1] + S(d + q * 0.6) * 7, 0.35]], OLDBONE);
  };
  arm(j.shF, j.elF, j.haF, true);
  f.shade = -0.6;
  claw(j.haF, p.call ? -1.4 : 0.9);
  f.shade = 0;
  // Robes in tatters over a cage of ribs.
  f.cloth([b(-0.8, 0.16), [hx - 7 - fl * 6, hy + 14], [hx - 9 - fl * 18, -2 + S(w) * 0.6]], [b(0.86, 0.16), [hx + 8 - fl * 4, hy + 14], [hx + 10 - fl * 12, -2.6 + S(w + 1) * 0.6]], PEAT, { folds: 4.4, phase: w * 0.4 + 1, torn: 0.9, seed: 5, deep: 1.2, bias: 0.2 });
  f.cloth([b(-0.16, 0.18), [hx + 0.4 - fl * 5, hy + 12], [hx - 0.6 - fl * 13, -8]], [b(0.5, 0.18), [hx + 5 - fl * 4, hy + 12], [hx + 5 - fl * 11, -9]], LINER, { folds: 1.4, phase: w * 0.4, torn: 0.7, seed: 2, trim: GOLD, trimRows: 2, bias: 0.9 });
  f.poly([b(-0.86, 0.98), b(0.8, 1), b(1.06, 0.64), b(0.66, 0.2), b(-0.6, 0.2), b(-1, 0.64)], mat('flat', ['#070b0c']));
  for (const q of [0.9, 0.77, 0.64, 0.51, 0.39, 0.28]) f.limb([p3(b(-0.84 + (0.9 - q) * 0.4, q + 0.03), 0.8), p3(b(0.1, q - 0.05), 0.9), p3(b(1 - (0.9 - q) * 0.7, q + 0.03), 0.7)], OLDBONE, { smooth: true, bias: 0.2 });
  f.limb([p3(b(0.06, 0.96), 1), p3(b(0.14, 0.2), 1)], OLDBONE, { bias: 0.4 });
  const [cx, cy] = b(0.34, 0.6);
  for (const [u, v] of [[0, 0], [1, 0], [0, 1], [0, -1], [-1, 0]] as const) f.spot(cx + u, cy + v, u || v ? SOUL : eye);
  f.glow(cx, cy, p.hot > 1 ? 12 : 8, SOUL, 0.36);
  f.limb([p3(b(-0.72, 0.16), 1.5), p3(b(0.8, 0.14), 1.5)], GOLD);
  f.ball(...b(0.24, 0.12), 2.5, 2.4, GOLD, { bias: 0.6 });
  f.spot(...b(0.24, 0.12), SOULHOT);
  // The turf mantle: moss, small bones, a torc of gold as thick as a wrist.
  f.limb([p3(b(-1.24, 0.86), 3.6), p3(b(-0.6, 1.08), 3.6), p3(b(0.5, 1.06), 3.2), p3(b(1.1, 0.92), 2.6)], MOSS, { smooth: true });
  for (let i = 0; i < 9; i++) f.dot(...b(-1.3 + i * 0.28, 0.98 + h01(i) * 0.12), MOSS, i % 2 ? 4 : 0);
  for (const [u, l] of [[-1.3, 7], [-0.9, 9.4], [-0.5, 7]] as const) f.limb([p3(b(u, 1.04), 1.1), [b(u, 1.04)[0] - l * 0.4, b(u, 1.04)[1] - l, 0.35]], BRIAR, { bias: 0.8 });
  f.limb([p3(b(-0.44, 1.14), 1.4), p3(b(0.2, 1.02), 1.7), p3(b(0.8, 1.12), 1.4)], GOLD, { smooth: true, bias: 0.4 });
  // Hair to the waist.
  f.limb([[x - 4, y - 2, 3], [x - 7 - fl * 4, y + 9, 3.6], [x - 9 - fl * 13 + S(w) * 1, y + 24, 2.6], [x - 12 - fl * 24 + S(w + 1) * 1.8, y + 38, 0.6]], HAIRWHITE, { smooth: true, bias: -0.5 });
  f.limb([[x + 2, y + 5, 1.8], [x + 2.6 - fl * 3, y + 12, 1.6], [x + 1 - fl * 7 + S(w) * 0.8, y + 21, 0.5]], HAIRWHITE, { smooth: true });
  // The skull.
  f.stamp([
    '...233444...', '..23344554..', '.1234455555.', '.1234455554.', '.1233444444.', '.12kkk4kkk43', '.12kekkkek43', '..2kkk4kkk3.', '..1234k443..', '...23k44k3..', '..k3k5k5k5..', '..k2.k3k4k..', '...12333....',
  ], x - 5, y - 6, { 1: [OLDBONE, 1], 2: [OLDBONE, 2], 3: [OLDBONE, 3], 4: [OLDBONE, 4], 5: [OLDBONE, 5], k: hex('#0a0d0e'), e: eye });
  f.glow(x + 2, y, p.hot > 1 ? 9 : 5.4, SOUL, 0.32);
  // His crown: gold, and the antlers that came up through it.
  const antler = (s: number, sh: number): void => {
    f.shade = sh;
    const o: Pt = [x + 0.6 + s * 3.6, y - 6.4];
    const a: Pt = [o[0] + s * 5, o[1] - 5],
      c: Pt = [o[0] + s * 7.4, o[1] - 12],
      d: Pt = [o[0] + s * 4.4, o[1] - 18.6];
    f.limb([p3(o, 1.7), p3(a, 1.5), p3(c, 1.2), p3(d, 0.45)], OLDBONE, { smooth: true });
    f.limb([p3(a, 1.2), [a[0] + s * 5, a[1] - 3, 0.4]], OLDBONE);
    f.limb([p3(c, 1), [c[0] + s * 5, c[1] - 4.4, 0.4]], OLDBONE);
    f.limb([p3(along(a, c, 0.5), 1), [a[0] - s * 1.6, a[1] - 7.4, 0.4]], OLDBONE);
    f.limb([[a[0], a[1] + 1, 0.7], [a[0] + 0.4 + S(w) * 0.4, a[1] + 5, 0.4]], MOSS);
    f.shade = 0;
  };
  antler(1, -0.8);
  antler(-1, 0);
  for (const [a, h] of [[-5, 4.4], [-2.4, 6.4], [0.8, 8.4], [4, 6.4], [6.4, 4.4]] as const) f.limb([[x + a, y - 6.4, 1.3], [x + a * 1.06, y - 6.4 - h, 0.4]], GOLD, { bias: 0.4 });
  f.limb([[x - 5.4, y - 5.8, 1.4], [x + 0.6, y - 6.8, 1.8], [x + 6.6, y - 5.6, 1.4]], GOLD, { smooth: true, bias: 0.4 });
  for (const a of [-3, 1, 5]) f.spot(x + a, y - 6.4, a === 1 ? SOULHOT : hex('#a3324a'));
  // The barrow sword.
  sword(f, j.haN, p.blade, 38, 2.7, BRONZE, GOLD, { guard: 6, grip: 7, notch: 1, runes: [hex('#58e0a0'), hex('#2a9a78')] });
  const q = (u: number, v: number): Pt => turn([j.haN[0] + u, j.haN[1] + v], p.blade, j.haN);
  for (let i = 0; i < 5; i++) f.spot(...q(6 + i * 5, 0), p.hot > 1 ? SOULHOT : hex('#2f8a68'));
  if (p.hot > 1) f.glow(...q(20, 0), 13, SOUL, 0.26);
  f.limb([p3(q(9, -2.4), 0.9), p3(q(12, 0), 0.9), p3(q(15, 2.4), 0.7)], MOSS);
  arm(j.shN, j.elN, j.haN, false);
  claw(j.haN, p.blade + 0.4);
  f.ball(j.shN[0] - 1, j.shN[1] - 0.6, 4.6, 3.6, MOSS, { bias: 0.4 });
  if (p.call) {
    const [ax, ay] = [j.haF[0] + 1, j.haF[1] - 8];
    f.limb([[ax, ay + 4, 2.6], [ax - 0.6, ay - 1, 2.2], [ax + (p.call > 1 ? 1 : -1), ay - 7, 0.5]], mat('flat', ['#2f9a6c']), { smooth: true });
    f.limb([[ax, ay + 4, 1.5], [ax, ay, 1.2], [ax + (p.call > 1 ? 0.6 : -0.6), ay - 3, 0.4]], mat('flat', ['#d6ffe8']), { smooth: true });
    f.glow(ax, ay, 12, SOUL, 0.4);
  }
  return f;
}
function kingHeap(k: number): Figure {
  const f = new Figure(168, 118, 78, 113);
  f.cloth([[-20 - k * 6, -9 + k * 3], [-26 - k * 6, -0.6]], [[12 + k * 4, -13 + k * 6], [20 + k * 6, -0.6]], PEAT, { folds: 6, torn: 0.6, seed: 3 });
  f.poly([[-22, -1], [-18, -10 + k * 3], [-6, -16 + k * 6], [8, -14 + k * 6], [17, -6], [21, -1]], PEAT, { round: 7 });
  f.limb([[-14, -11 + k * 4, 2.4], [-2, -15.4 + k * 6, 2.6], [8, -13 + k * 6, 1.8]], MOSS, { smooth: true });
  for (let i = 0; i < 3; i++) f.limb([[-6 + i * 4, -11 + k * 4, 0.9], [-3 + i * 4, -8 + k * 3, 1], [-5 + i * 4, -3, 0.7]], OLDBONE, { smooth: true });
  sword(f, [30, -38], Math.PI / 2, 38, 2.7, BRONZE, GOLD, { guard: 6, grip: 7, notch: 1, runes: [hex('#58e0a0'), hex('#2a9a78')] });
  const x = 12,
    y = -7;
  f.ball(x, y, 5, 4.6, OLDBONE);
  for (const e of [1, 4]) f.dot(x + e - 1, y + 0.6, OLDBONE, 0), f.dot(x + e, y + 0.6, OLDBONE, 0);
  if (k < 1) f.spot(x + 1, y + 0.6, SOUL), f.spot(x + 4, y + 0.6, SOUL);
  for (const [a, h] of [[-4, 4], [-1, 7], [3, 6]] as const) f.limb([[x + a, y - 3.4, 1.2], [x + a - 1, y - 4 - h, 0.4]], GOLD);
  f.limb([[x - 5, y - 3, 1.2], [x + 4.6, y - 3.8, 1.2]], GOLD, { bias: 0.4 });
  f.limb([[x - 4, y - 4, 1.4], [x - 10, y - 9, 1.2], [x - 12, y - 15, 0.4]], OLDBONE, { smooth: true });
  f.limb([[x - 10, y - 9, 1], [x - 15, y - 10, 0.4]], OLDBONE);
  return f;
}

// ── The Bone Colossus ────────────────────────────────────────────────────────
interface Titan {
  bob?: number;
  /** The fore part lifted (negative) or dropped, the head lowered, the jaw opened, the fire's strength. */
  fl?: number;
  hd?: number;
  jaw?: number;
  fire?: number;
  feet: readonly [Paw, Paw, Paw, Paw];
  wave?: number;
  down?: number;
}
function colossus(p: Titan): Figure {
  const f = new Figure(188, 124, 90, 117);
  const bob = p.bob ?? 0,
    fl = p.fl ?? 0,
    hd = p.hd ?? 0,
    jaw = p.jaw ?? 1,
    fire = p.fire ?? 1,
    w = p.wave ?? 0,
    dn = p.down ?? 0;
  const hip: Pt = [-33, -44 + bob + dn],
    sh: Pt = [20, -50 + bob + fl + dn];
  const sp = (u: number): Pt => [hip[0] + (sh[0] - hip[0]) * u, hip[1] + (sh[1] - hip[1]) * u - S(u * Math.PI) * 9 - 3];
  // The tail.
  for (let i = 0; i < 9; i++) {
    const u = i / 8,
      x = hip[0] - 5 - i * 3.7,
      y = hip[1] - 1 + u * u * 20 - S(u * 3 + w) * 1.4;
    f.ball(x, y, 2.5 - u * 1.7, 2.2 - u * 1.4, OLDBONE);
    if (i < 6) f.limb([[x, y - 1, 1], [x - 1.6, y - 4.4 + u * 2, 0.35]], OLDBONE, { bias: 0.3 });
  }
  const paw = (x: number, y: number): void => {
    f.ball(x + 0.6, y - 2.2, 4, 2.3, OLDBONE, { bias: 0.2 });
    for (const q of [-1.6, 1.4, 4.2]) f.limb([[x + q, y - 1.8, 1.4], [x + q + 2.6, y - 0.4, 0.45]], BONE, { bias: 0.3 });
  };
  const bone = (a: Pt, c: Pt, r: number): void => {
    f.limb([p3(a, r * 1.35), p3(along(a, c, 0.22), r * 0.8), p3(along(a, c, 0.78), r * 0.75), p3(c, r * 1.3)], OLDBONE);
    f.carve([along(a, c, 0.24), along(a, c, 0.76)], 0.7);
  };
  const back = (i: number): void => {
    const [x, y] = p.feet[i]!;
    const h: Pt = [hip[0] + (i ? 5 : 0), hip[1] + 4],
      hock: Pt = [x - 4.6, y - 13],
      k = elbow(h, hock, 18, 17, -1);
    bone(h, k, 3.1);
    bone(k, hock, 2.5);
    bone(hock, [x - 0.6, y - 3], 2.1);
    f.ball(k[0] + 0.6, k[1], 3.7, 3.4, BONE);
    paw(x, y);
  };
  const front = (i: number): void => {
    const [x, y] = p.feet[i]!;
    const h: Pt = [sh[0] + (i === 3 ? 4 : -1), sh[1] + 7],
      wr: Pt = [x - 1, y - 10],
      k = elbow(h, wr, 19, 17, 1);
    bone(h, k, 3.3);
    bone(k, wr, 2.7);
    bone(wr, [x, y - 3], 2.3);
    f.ball(k[0], k[1], 3.8, 3.6, BONE);
    paw(x, y);
  };
  f.shade = -1.3;
  back(1);
  front(3);
  // Far ribs.
  const rib = (u: number, far: boolean): void => {
    const o = sp(u),
      l = 20 + S(u * Math.PI) * 6 - (u < 0.35 ? 5 : 0),
      s = far ? 3 : 0;
    f.limb([p3([o[0] + s, o[1] + 1], 1.5), [o[0] - 5 + s, o[1] + l * 0.45, 1.6], [o[0] - 2 + s, o[1] + l * 0.86, 1.3], [o[0] + 4 + s, o[1] + l, 0.5]], far ? OLDBONE : BONE, { smooth: true, bias: far ? 0 : -0.1 });
  };
  for (const u of [0.24, 0.38, 0.52, 0.66, 0.8, 0.92]) rib(u, true);
  f.shade = 0;
  // Soul-fire, alive in the cage.
  if (fire > 0) {
    const [cx, cy] = [(hip[0] + sh[0]) / 2 + 2, (hip[1] + sh[1]) / 2 + 6];
    for (const [c, k] of [['#14493a', 1], ['#1f8a5e', 0.8], ['#46cf8e', 0.58], ['#a6f7cc', 0.36], ['#f4fff6', 0.18]] as const) {
      const m = mat('flat', [c]);
      f.ball(cx, cy, 19 * k * (0.8 + fire * 0.2), 10.4 * k * (0.8 + fire * 0.2), m);
      for (let i = -2; i <= 2; i++) f.limb([[cx + i * 7 * k, cy - 3 * k, 5 * k], [cx + i * 7.4 * k + S(w + i) * 2, cy - (9 + (i % 2 ? 5 : 1)) * k * fire, 0.5]], m);
    }
    f.glow(cx, cy, 25 + fire * 3, SOUL, 0.34);
  }
  for (const u of [0.2, 0.34, 0.48, 0.62, 0.76, 0.9]) rib(u, false);
  // Spine: a ridge of blades, and the headstones of the field it got up out of.
  f.limb([p3(sp(0), 3.4), p3(sp(0.3), 3), p3(sp(0.6), 3.2), p3(sp(1), 4)], OLDBONE, { smooth: true });
  for (let i = 0; i <= 13; i++) {
    const u = i / 13,
      o = sp(u),
      h = 6 + S(u * Math.PI * 0.9 + 0.5) * 6;
    f.limb([[o[0], o[1] - 1, 1.8], [o[0] - 1.6, o[1] - h * 0.6, 1.3], [o[0] - 3.4, o[1] - h, 0.4]], BONE, { bias: i % 2 ? 0.2 : -0.4 });
  }
  const STONE = mat('bone', '#14161e #2a2e38 #474e56 #6d7674 #9aa294');
  const grave = (u: number, h: number, a: number, cross: boolean): void => {
    const o = sp(u);
    const q = (x: number, y: number): Pt => turn([o[0] + x, o[1] - 2 + y], a, o);
    if (cross) {
      f.limb([p3(q(0, 0), 1.6), p3(q(0, -h), 1.5)], STONE);
      f.limb([p3(q(-4, -h * 0.68), 1.4), p3(q(4, -h * 0.68), 1.4)], STONE, { bias: 0.4 });
    } else {
      f.poly([q(-4, 0), q(-4, -h + 3), q(-2, -h), q(2, -h), q(4, -h + 3), q(4, 0)], STONE, { round: 1.8 });
      f.wire([q(-2, -h + 4), q(2, -h + 4)], STONE, 1);
      f.wire([q(-2, -h + 6), q(1, -h + 6)], STONE, 1);
    }
    f.ball(...q(0, -1), 4.4, 1.8, MOSS, { bias: 0.3 });
  };
  grave(0.3, 15, -0.34, false);
  grave(0.52, 17, 0.1, true);
  grave(0.74, 12, 0.3, false);
  for (const [u, l] of [[0.12, 12], [0.44, 9], [0.86, 14]] as const) f.limb([p3(sp(u), 1.4), [sp(u)[0] - 1 + S(w) * 0.8, sp(u)[1] + l * 0.6, 1], [sp(u)[0] + S(w + 1) * 1.4, sp(u)[1] + l, 0.4]], MOSS, { smooth: true });
  // Pelvis and shoulder blade.
  f.poly([[hip[0] - 7, hip[1] - 3], [hip[0] - 1, hip[1] - 8], [hip[0] + 8, hip[1] - 4], [hip[0] + 5, hip[1] + 6], [hip[0] - 4, hip[1] + 6]], BONE, { round: 3.4 });
  f.ball(hip[0] + 1, hip[1] + 1, 2, 2, mat('flat', ['#1b151c']));
  back(0);
  f.poly([[sh[0] - 9, sh[1] - 6], [sh[0] - 1, sh[1] - 10], [sh[0] + 5, sh[1] - 3], [sh[0] + 3, sh[1] + 9], [sh[0] - 3, sh[1] + 9]], BONE, { round: 3 });
  f.carve([[sh[0] - 5, sh[1] - 5], [sh[0], sh[1] + 7]], 0.9);
  front(2);
  // Neck.
  const hx = sh[0] + 25,
    hy = sh[1] - 3 + hd;
  for (let i = 0; i <= 5; i++) {
    const [x, y] = along([sh[0] + 3, sh[1] - 4], [hx - 7, hy - 1], i / 5);
    f.limb([[x, y - 2, 1.8], [x - 2.4, y - 8 + i * 0.4, 0.4]], BONE, { bias: 0.1 });
    f.ball(x, y - S((i / 5) * Math.PI) * 2, 3.8, 3.4, OLDBONE);
  }
  // The skull: a bull's brow, a wolf's jaw, horns like two dead trees.
  const horn = (s: number, sd: number): void => {
    f.shade = sd;
    f.limb([[hx - 3 + s * 2, hy - 6, 3.2], [hx - 9 + s * 5, hy - 13, 3], [hx - 6 + s * 9, hy - 23, 2.4], [hx + 4 + s * 9, hy - 29, 1.5], [hx + 12 + s * 7, hy - 29, 0.5]], CHITIN, { smooth: true });
    for (let i = 0; i < 6; i++) f.carve([[hx - 11 + s * 5 + i * 1.4, hy - 11 - i * 2.8], [hx - 4 + s * 6 + i * 1.4, hy - 10 - i * 3.2]], -1.4);
    f.limb([[hx - 7 + s * 6, hy - 17, 1.8], [hx - 15 + s * 6, hy - 24, 0.5]], CHITIN, { bias: 0.2 });
    f.shade = 0;
  };
  horn(0.9, -1);
  f.poly([[hx - 4, hy + 3], [hx + 4, hy + 5 + jaw], [hx + 19, hy + 5 + jaw * 2.2], [hx + 20, hy + 8 + jaw * 2.2], [hx + 5, hy + 9.4 + jaw * 1.4], [hx - 5, hy + 7]], BONE, { round: 2.4, bias: -0.8 });
  if (jaw > 1) f.poly([[hx + 2, hy + 4], [hx + 18, hy + 3], [hx + 17, hy + 5 + jaw * 2], [hx + 4, hy + 5 + jaw]], mat('flat', [fire > 0 ? '#134434' : '#171218']));
  for (let i = 0; i < 6; i++) f.limb([[hx + 5 + i * 2.6, hy + 5.4 + jaw * (1.1 + i * 0.2), 0.9], [hx + 5.4 + i * 2.6, hy + 2.4 + jaw * (1.1 + i * 0.2), 0.35]], BONE, { bias: 0.8 });
  f.poly([[hx - 9, hy + 1], [hx - 8, hy - 6], [hx - 1, hy - 9], [hx + 7, hy - 7], [hx + 12, hy - 3.4], [hx + 21, hy - 1.6], [hx + 23, hy + 2], [hx + 20, hy + 4.4], [hx + 6, hy + 4.6], [hx - 5, hy + 5]], BONE, { round: 4.4 });
  for (let i = 0; i < 7; i++) f.limb([[hx + 6 + i * 2.4, hy + 4, 1], [hx + 6.4 + i * 2.4, hy + 7 + (i === 5 ? 3 : i % 2), 0.35]], BONE, { bias: 0.6 });
  f.ball(hx + 4, hy - 2.4, 3.4, 2.9, mat('flat', ['#120d14']));
  f.ball(hx + 19, hy + 0.4, 1.6, 1.2, mat('flat', ['#120d14']));
  f.carve([[hx - 6, hy - 4], [hx + 1, hy - 7], [hx + 8, hy - 5]], 1);
  f.carve([[hx + 10, hy - 1], [hx + 17, hy + 1]], -1);
  if (fire > 0) {
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]] as const) f.spot(hx + 4.4 + u, hy - 2.2 + v, u || v ? SOUL : WHITE);
    f.glow(hx + 4, hy - 2, 7 + fire * 2, SOUL, 0.34);
  }
  horn(-0.2, 0);
  // Broken chains: somebody once thought they could keep it.
  for (const [o, n] of [[[sh[0] + 5, sh[1] + 2], 7], [[hip[0] - 2, hip[1] + 6], 5]] as const) for (let i = 0; i < n; i++) f.dot(o[0]! + S(w * 0.5 + i * 0.3) * 1, o[1]! + i * 2, IRON, i % 2 ? 4 : 2), f.dot(o[0]! + 1 + S(w * 0.5 + i * 0.3) * 1, o[1]! + i * 2, IRON, i % 2 ? 3 : 1);
  return f;
}
function titanHeap(): Figure {
  const f = new Figure(188, 124, 90, 117);
  for (let i = 0; i < 5; i++) f.limb([[-32 + i * 11, -2, 1.6], [-36 + i * 11, -13 - S(i) * 3, 1.7], [-29 + i * 11, -21 - S(i) * 3, 0.5]], i % 2 ? BONE : OLDBONE, { smooth: true });
  f.limb([[-46, -2.4, 2.4], [-20, -4, 2.8], [6, -3, 2.6]], OLDBONE);
  for (const [x, a, l] of [[-40, 0.2, 14], [-12, -0.3, 17], [18, 0.16, 14]] as const) f.limb([[x, -5, 2.6], [x + C(a) * l, -5 + S(a) * l * 0.5, 2.6]], BONE);
  const hx = 34,
    hy = -9;
  f.limb([[hx - 4, hy - 5, 3], [hx - 13, hy - 9, 2.8], [hx - 16, hy - 20, 2], [hx - 10, hy - 28, 0.5]], CHITIN, { smooth: true });
  f.poly([[hx - 9, hy + 2], [hx - 8, hy - 6], [hx, hy - 9], [hx + 8, hy - 6], [hx + 21, hy], [hx + 22, hy + 5], [hx, hy + 8]], BONE, { round: 4.4 });
  f.ball(hx + 4, hy - 1.4, 3.2, 2.7, mat('flat', ['#120d14']));
  for (let i = 0; i < 6; i++) f.limb([[hx + 6 + i * 2.6, hy + 5, 1], [hx + 6 + i * 2.6, hy + 8.4, 0.4]], BONE);
  f.poly([[-20, -4], [-21, -14], [-18, -17], [-13, -16], [-12, -4]], mat('bone', '#14161e #2a2e38 #474e56 #6d7674 #9aa294'), { round: 1.8 });
  f.ball(-6, -5, 6, 2.6, MOSS, { bias: 0.3 });
  return f;
}

// ── The Cinder Wyrm ──────────────────────────────────────────────────────────
const SCALE = mat('leather', '#0a070b #181015 #2b1c20 #47302f #6d4a3c #a67a54');
const MOLTEN = mat('metal', '#3c0d10 #8c2412 #dc5a1e #ffa63c #ffe48a #ffffff');
const ASHEN = mat('leather', '#16131a #2c2729 #4a4341 #70665f #9d9184');
interface Worm {
  path: readonly [Pt, Pt, Pt, Pt];
  /** Where the head looks: 0 forward, positive down. */
  look: number;
  jaw: number;
  fire: number;
  wave?: number;
}
function wyrm(p: Worm): Figure {
  const f = new Figure(140, 128, 66, 121);
  const w = p.wave ?? 0,
    P = p.path,
    N = 26;
  const at = (t: number): [number, number] => {
    const u = 1 - t,
      k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map((d) => P.reduce((s, q, i) => s + q[d]! * k[i]!, 0)) as [number, number];
  };
  const pts = Array.from({ length: N + 1 }, (_, i) => at(i / N));
  const rad = (t: number): number => 11.4 - 5 * t;
  const nor = (i: number): Pt => {
    const a = pts[Math.max(0, i - 1)]!,
      c = pts[Math.min(N, i + 1)]!,
      l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l];
  };
  // Dorsal blades first, then the body over their roots, rings of plate, and the furnace of the belly.
  for (let i = 1; i < N; i += 2) {
    const [x, y] = pts[i]!,
      [nx, ny] = nor(i),
      r = rad(i / N),
      l = 6.6 - (i / N) * 2.6;
    f.limb([[x - nx * (r - 1), y - ny * (r - 1), 2.1], [x - nx * (r + l) , y - ny * (r + l) + 2.4, 0.4]], SCALE, { bias: 0.7 });
  }
  f.limb(pts.map(([x, y], i) => [x, y, rad(i / N)] as Pt3), SCALE);
  for (let i = 1; i < N; i++) {
    const [x, y] = pts[i]!,
      [nx, ny] = nor(i),
      r = rad(i / N);
    if (i % 2) f.carve([[x - nx * r, y - ny * r], [x - nx * r * 0.4, y - ny * r * 0.4 + 1.4], [x + nx * r * 0.3, y + ny * r * 0.3]], -1.8);
    else for (const q of [0.78, 0.4, 0.02]) f.carve([[x - nx * r * q, y - ny * r * q - 0.4], [x - nx * r * (q - 0.16), y - ny * r * (q - 0.16) + 0.6]], q > 0.5 ? 1.3 : 0.9);
    const bx = x + nx * r * 0.68,
      by = y + ny * r * 0.68;
    f.ball(bx, by, r * 0.36, 1.25, p.fire > 0 ? MOLTEN : SCALE, { bias: p.fire > 0 ? (i % 2 ? 0.4 : -1) + p.fire * 0.3 : 0.6 });
    if (p.fire > 0 && i % 4 === 1) f.spot(x - nx * r * 0.2, y - ny * r * 0.2, EMBER, true), f.spot(x - nx * r * 0.36 + 1, y - ny * r * 0.36, hex('#c9441e'), true);
  }
  if (p.fire > 0) for (const i of [4, 10, 16, 22]) f.glow(pts[i]![0] + nor(i)[0] * rad(i / N) * 0.8, pts[i]![1] + nor(i)[1] * rad(i / N) * 0.8, 7, EMBER, 0.24 + p.fire * 0.04);
  // Head.
  const [hx, hy] = pts[N]!;
  const o = (u: number, v: number): Pt => turn([hx + u, hy + v], p.look, [hx, hy]);
  const jw = p.jaw;
  for (const [s, sd] of [[1, -0.9], [0, 0]] as const) {
    f.shade = sd;
    f.limb([p3(o(-2 + s * 2, -4), 2.6), p3(o(-10 + s * 2, -8 - s), 2.1), p3(o(-17 + s * 3, -7 - s * 2), 1.3), p3(o(-22 + s * 3, -11 - s * 2), 0.4)], OLDBONE, { smooth: true, bias: -0.4 });
    f.limb([p3(o(-4 + s, 1), 1.8), p3(o(-11 + s, 1.6), 1.2), p3(o(-16 + s, 4), 0.4)], OLDBONE, { smooth: true, bias: -0.6 });
  }
  f.shade = 0;
  f.poly([o(-5, 3), o(2, 4 + jw), o(15, 3 + jw * 3), o(17, 5.4 + jw * 3), o(8, 8 + jw * 2.4), o(-3, 8 + jw)], SCALE, { round: 2.4, bias: -0.4 });
  if (jw > 0.8) {
    f.poly([o(-1, 3), o(14, 1.6), o(14, 3.4 + jw * 2.8), o(2, 4.6 + jw)], mat('flat', [p.fire > 1 ? '#ffb347' : '#5e1512']));
    if (p.fire > 1) f.ball(...o(5, 3.4 + jw * 0.8), 3.4, 1.6 + jw * 0.4, mat('flat', ['#fff4c4']));
  }
  for (let i = 0; i < 5; i++) f.limb([p3(o(4 + i * 2.6, 4 + jw * (1 + i * 0.44)), 0.9), p3(o(4.4 + i * 2.6, 1.2 + jw * (1 + i * 0.44)), 0.35)], BONE, { bias: 0.4 });
  f.poly([o(-8, 3), o(-7, -4), o(-1, -7), o(5, -6), o(9, -2.6), o(17, -2.4), o(20, 0.6), o(18, 3.4), o(4, 4.4), o(-5, 5.4)], SCALE, { round: 4, bias: 0.2 });
  f.poly([o(-3, -5), o(4, -7.6), o(8, -3.4), o(2, -3)], SCALE, { round: 1.4, bias: 1.2 });
  f.carve([o(-5, 0), o(3, 1.6), o(16, 1.4)], -1.5);
  for (const u of [11, 14]) f.limb([p3(o(u, -2.4), 1), p3(o(u - 1.4, -5.4), 0.35)], SCALE, { bias: 0.9 });
  for (let i = 0; i < 6; i++) f.limb([p3(o(4.6 + i * 2.5, 3), 1), p3(o(5 + i * 2.5, 6 + (i === 4 ? 2.4 : i % 2)), 0.35)], BONE, { bias: 0.6 });
  if (p.fire > 0) {
    f.spot(...o(4, -2), WHITE);
    f.spot(...o(5, -1.8), FIRE);
    f.spot(...o(3, -2), FIRE);
    f.spot(...o(4, -1), EMBER);
    f.spot(...o(17.6, -0.4), EMBER);
    f.glow(...o(4, -2), 5, FIRE, 0.34);
    if (p.fire > 1) f.glow(...o(9, 4 + jw), 13, FIRE, 0.42);
  }
  // Ash heaped where it broke through.
  f.limb([[P[0][0] - 17, -1, 1.6], [P[0][0] - 9, -3.4, 3.6], [P[0][0] + 2, -2.6, 3.2], [P[0][0] + 11, -3, 3], [P[0][0] + 19, -1, 1.4]], ASHEN, { smooth: true });
  for (let i = 0; i < 8; i++) f.ball(P[0][0] - 15 + i * 4.4, -2.6 - h01(i) * 2.6, 1.3 + h01(i + 9), 1.1, ASHEN, { bias: 0.6 });
  if (p.fire > 0) for (let i = 0; i < 6; i++) f.spot(P[0][0] - 13 + i * 5 + S(w + i) * 1.4, -2 - h01(i + 3) * 5, i % 2 ? FIRE : EMBER);
  return f;
}

/** Nothing of a thing that comes up out of the ground may show below it. */
export function buried(img: Pixmap, oy: number): Pixmap {
  img.data.fill(0, (oy + 1) * img.w * 4);
  return img;
}

/** Every frame by name. */
export function roadFrames(): Record<string, RoadFrame> {
  const out: Record<string, RoadFrame> = {};
  const put = (key: string, figs: readonly Figure[]): void => figs.forEach((f, i) => (out[`${key}.${i}`] = { img: f.finish(), ox: f.ox, oy: f.oy }));

  const wt: Thane = { hip: [-1, -14.6], lean: 0.08, nod: [0.6, 0.4], near: [0, 0, 0], far: [0, 0, 0], handN: [7, -13], handF: [8, -18], blade: 1.02 };
  const sway = (o: Partial<Thane> = {}) => (u: number): Figure => wight({ ...wt, hip: [-1, -14.6 + S(u * TAU) * 0.7], handN: [7, -13 + S(u * TAU) * 0.8], wave: u * TAU, ...o });
  put('wight.idle', cyc(4, sway()));
  const wtUp: Thane = { ...wt, hip: [-2.4, -15.4], lean: -0.2, nod: [1, 0], handN: [-6, -29], bendN: -1, handF: [10, -21], blade: -2.3, hot: 2, wave: 1 };
  put('wight.windup', [wight(wtUp)]);
  const wtCut: Thane = { ...wt, hip: [2, -13.6], lean: 0.44, nod: [1.6, 0.4], handN: [9, -18], handF: [-4, -17], blade: 0.06, hot: 2, wave: 3, flow: 1 };
  put('wight.attack', [wight(wtCut)]);
  const wtLow: Thane = { ...wt, hip: [0.4, -13.6], lean: 0.32, nod: [1.4, 1.2], handN: [9, -9], handF: [6, -12], blade: 0.86, wave: 4, flow: 0.4 };
  put('wight.recover', [wight(wtLow)]);
  const wtReel: Thane = { ...wt, hip: [-2.6, -14.6], lean: -0.32, nod: [-1, 0.6], handN: [6, -18], handF: [6, -23], blade: 0.3, wave: 2, flow: -0.4 };
  put('wight.hurt', [wight(wtReel)]);
  // Between the keys (T-173): the lift, the gathering, the blade on its way, getting up again, shaking it off.
  put('wight.lift', [wight(between<Thane>(wt, wtUp, 0.55, { handN: [3, -28], bendN: 1, blade: -1, wave: 5 }))]);
  put('wight.coil', [wight(between<Thane>(wt, wtUp, 1.14, { hot: 2, wave: 2 }))]);
  put('wight.swing', [wight(between<Thane>(wtUp, wtCut, 0.5, { handN: [8, -30], bendN: 1, blade: -0.9 }))]);
  put('wight.rise', [wight(between<Thane>(wtLow, wt, 0.55, { wave: 5 }))]);
  put('wight.flinch', [wight(between<Thane>(wtReel, wt, 0.5))]);
  put('wight.death', [
    wight({ ...wt, hip: [-1.6, -12], lean: -0.12, nod: [0.4, 1.4], handN: [6, -9], handF: [5, -11], blade: 1.2, hot: 0, wave: 1 }),
    wight({ ...wt, hip: [-1.6, -7.4], lean: 0.3, nod: [1.6, 2.4], handN: [8, -5], handF: [7, -5], blade: 0.8, hot: 0, wave: 2, flow: 0.2 }),
    wight({ ...wt, hip: [-3, -4.4], lean: 0.9, nod: [2, 3], handN: [10, -3], handF: [9, -2.4], blade: 0.1, hot: 0, wave: 3, flow: 0.4 }),
  ]);

  const hd: Dog = { rump: [-9, -13], chest: [5, -14], head: [13, -17, 0.06], paws: [[-10, 0], [-6, 0], [4, 0], [8, 0]] };
  put('hound.idle', cyc(4, (u) => hound({ ...hd, rump: [-9, -13 + S(u * TAU) * 0.3], chest: [5, -14 + S(u * TAU) * 0.5], head: [13, -16.4 + S(u * TAU) * 0.8, 0.1], wave: u * TAU })));
  put('hound.move', cyc(8, (u) => {
    // A gallop: hind pair shoves, fore pair reaches; the back flexes between them.
    const k = S(u * TAU);
    const g = (at: number, x: number, r: number): Paw => {
      const [sx, sy] = step(u + at, r, 5);
      return [x + sx, sy];
    };
    return hound({ ...hd, rump: [-9 + k * 0.8, -13 - k * 1], chest: [5 - k * 0.4, -14 + k * 1.2], head: [14, -16.4 + k * 1.2, 0.02 + k * 0.06], paws: [g(0, -8, 6.6), g(0.12, -5, 6.6), g(0.5, 5, 7), g(0.62, 7, 7)], jaw: 0.5, tail: 0.6, wave: u * TAU });
  }));
  const hdLow: Dog = { ...hd, rump: [-9, -13.6], chest: [3, -9], head: [11, -10.4, 0.04], paws: [[-9, 0], [-5, 0], [7, 0], [10, 0]], jaw: 0.8, tail: 1.2, hot: 2, wave: 1 };
  put('hound.windup', [hound(hdLow)]);
  const hdLeap: Dog = { ...hd, rump: [-9, -11], chest: [5, -14], head: [14, -16, -0.16], paws: [[-17, -4], [-15, -2], [13, -8], [16, -10]], jaw: 1.6, tail: 0.4, hot: 2, wave: 2 };
  put('hound.attack', [hound(hdLeap)]);
  const hdLand: Dog = { ...hd, rump: [-9, -12], chest: [5, -11], head: [13, -11, 0.24], paws: [[-9, 0], [-5, 0], [7, 0], [10, 0]], jaw: 0.6, wave: 3 };
  put('hound.recover', [hound(hdLand)]);
  const hdReel: Dog = { ...hd, rump: [-9, -11], chest: [4, -14], head: [10, -20, -0.6], paws: [[-8, 0], [-4, 0], [6, 0], [9, -2]], jaw: 1.2, tail: -0.8, wave: 1 };
  put('hound.hurt', [hound(hdReel)]);
  put('hound.lift', [hound(between<Dog>(hd, hdLow, 0.55))]);
  put('hound.coil', [hound(between<Dog>(hd, hdLow, 1.16, { paws: hdLow.paws, wave: 2, jaw: 1.2 }))]);
  put('hound.swing', [hound(between<Dog>(hdLow, hdLeap, 0.45, { paws: [[-14, 0], [-11, 0], [9, -6], [12, -8]] }))]);
  put('hound.rise', [hound(between<Dog>(hdLand, hd, 0.55))]);
  put('hound.flinch', [hound(between<Dog>(hdReel, hd, 0.5))]);
  put('hound.death', [
    hound({ ...hd, rump: [-9, -8], chest: [5, -8], head: [13, -8, 0.3], paws: [[-13, 0], [-3, 0], [9, 0], [13, 0]], jaw: 0.6, tail: -0.6, hot: 0 }),
    hound({ ...hd, rump: [-9, -4.4], chest: [5, -4.8], head: [13, -4, 0.24], paws: [[-15, 0], [-2, 0], [11, 0], [13, 0]], jaw: 0.6, tail: -0.7, hot: 0 }),
  ]);

  put('beetle.idle', cyc(4, (u) => beetle({ legs: 0.1, sag: S(u * TAU) * 0.3, open: Math.max(0, S(u * TAU)) * 0.6 })));
  put('beetle.move', cyc(8, (u) => beetle({ legs: u, sag: C(u * TAU * 2) * 0.6, open: 0.2 + Math.max(0, S(u * TAU)) * 0.5 })));
  // Down on its belly, head under, the spines standing up; then it is a ball.
  put('beetle.lift', [beetle({ legs: 0.1, sag: 1.6, up: 1.2, open: 0, tuck: 0.6 }), beetle({ legs: 0.1, sag: 2.6, up: 2.4, open: 0, tuck: 1 })]);
  put('beetle.windup', [beetleBall(0.6, true)]);
  put('beetle.attack', cyc(4, (u) => beetleBall(0.6 + u * TAU, true)));
  put('beetle.dazed', cyc(4, (u) => beetle({ legs: u * 2, flip: true })));
  put('beetle.hurt', [beetle({ legs: 0.3, up: 1.4, open: 1.4 })]);
  put('beetle.death', [beetle({ legs: 0.3, up: 2, open: 1, hot: 0, sag: 1.4 }), beetleWreck(0), beetleWreck(1)]);

  put('thorn.hidden', [thorn({ up: 0, lean: 0, open: 0, wave: 0 })]);
  put('thorn.idle', cyc(4, (u) => thorn({ up: 1, lean: 0.12 + S(u * TAU) * 0.03, open: 0.5, wave: u * TAU })));
  put('thorn.windup', [0.28, 0.62, 1].map((up, i) => thorn({ up, lean: 0.06 - i * 0.2, open: 0.1 + i * 0.3, wave: i })));
  put('thorn.attack', [thorn({ up: 1, lean: 0.34, open: 1, wave: 2, lash: 1 }), thorn({ up: 1, lean: 0.3, open: 0.7, wave: 3, lash: 0 })]);
  put('thorn.burrow', [thorn({ up: 0.6, lean: 0.1, open: 0.2, wave: 1 }), thorn({ up: 0.24, lean: 0.04, open: 0, wave: 2 })]);
  put('thorn.hurt', [thorn({ up: 0.94, lean: -0.4, open: 0.8, wave: 1 })]);
  put('thorn.death', [thorn({ up: 0.9, lean: 0.3, open: 0.4, wave: 1, wilt: 0.4 }), thorn({ up: 0.66, lean: 0.4, open: 0.2, wave: 2, wilt: 0.8 }), thorn({ up: 0.46, lean: 0.4, open: 0, wave: 3, wilt: 1 })]);

  const flap = (u: number): number => C(u * TAU);
  put('imp.move', cyc(8, (u) => imp({ wing: flap(u), lean: 0.14, hands: [[4, -6 - flap(u) * 0.5], [6, -7 - flap(u) * 0.5]], wave: u * TAU, y: -1 - flap(u + 0.2) * 0.8 })));
  put('imp.windup', cyc(4, (u, i) => imp({ wing: 0.5 + flap(u) * 0.5, lean: -0.16, hands: [[-1, -21], [4, -21.6]], coal: 1 + (i % 2), wave: u * TAU })));
  put('imp.attack', cyc(8, (u) => imp({ wing: flap(u), lean: 0.4, hands: [[9.6, -10], [10, -13]], wave: u * TAU })));
  put('imp.death', [imp({ wing: -0.6, lean: -0.5, hands: [[5, -14], [7, -13]], wave: 1, dead: true }), imp({ wing: 1, lean: -1.1, hands: [[2, -15], [5, -14]], wave: 2, dead: true }), impHeap()]);

  const rk: Hulk = { hip: [-2, -14.4], lean: 0.08, nod: [0.8, 0.8], near: [-5.4, 0, 0], far: [3.4, 0, 0], handN: [-5, -17], bendN: 1, handF: [8, -17], maul: -1.86, gate: [10.6, -15.4, 0.03] };
  put('rustknight.idle', cyc(4, (u) => rustknight({ ...rk, hip: [-2, -14.4 + S(u * TAU) * 0.35], nod: [0.8, 0.8 + S(u * TAU) * 0.5], handN: [-5, -17 + S(u * TAU) * 0.4], gate: [10.6, -15.4 + S(u * TAU) * 0.2, 0.03], wave: u * TAU })));
  put('rustknight.move', cyc(8, (u) => {
    const k = C(u * TAU * 2);
    return rustknight({ ...rk, hip: [-1.6, -14 + k * 0.7], lean: 0.12 + S(u * TAU) * 0.03, near: step(u, 5.4, 3), far: step(u + 0.5, 5.4, 3), handN: [-5, -17 + k * 0.6], maul: -1.9 + S(u * TAU) * 0.05, gate: [10.8, -15.8 + k * 0.7, 0.04 + S(u * TAU) * 0.03], wave: u * TAU, flow: 0.4 });
  }));
  const rkUp: Hulk = { ...rk, hip: [-3.6, -14.6], lean: -0.24, nod: [1.4, 0.4], near: [-8, 0, 0], far: [5, 0, 0], handN: [-4, -36], bendN: -1, handF: [6, -12], maul: -2.36, gate: [8.6, -10, 0.24], hot: 2, wave: 1 };
  put('rustknight.windup', [rustknight(rkUp)]);
  const rkCut: Hulk = { ...rk, hip: [2, -11.6], lean: 0.56, nod: [1.8, 1.4], near: [-9, 0, 0.3], far: [8, 0, 0], handN: [13.4, -13], handF: [-3, -13], maul: 0.42, gate: [-8, -13.4, -0.24], hot: 2, wave: 3, flow: 1 };
  put('rustknight.attack', [rustknight(rkCut)]);
  const rkLow: Hulk = { ...rk, hip: [0.6, -10.4], lean: 0.52, nod: [2, 2.4], near: [-8.4, 0, 0.2], far: [7, 0, 0], handN: [12.6, -11.4], handF: [-3, -11], maul: 0.34, gate: [-8.4, -13, -0.3], hot: 1, wave: 4, flow: 0.2 };
  put('rustknight.recover', [rustknight(rkLow)]);
  const rkReel: Hulk = { ...rk, hip: [-3.6, -14], lean: -0.26, nod: [-1, 0.8], near: [-6, 0, 0], far: [5, -1, -0.2], handN: [-8, -16], handF: [8, -20], maul: -2.3, gate: [10.6, -17, 0.24], wave: 1, flow: -0.3 };
  put('rustknight.hurt', [rustknight(rkReel)]);
  put('rustknight.lift', [rustknight(between<Hulk>(rk, rkUp, 0.5, { handN: [-7, -28] }))]);
  put('rustknight.coil', [rustknight(between<Hulk>(rk, rkUp, 1.1, { hot: 2, wave: 2 }))]);
  put('rustknight.swing', [rustknight(between<Hulk>(rkUp, rkCut, 0.5, { handN: [9, -33], bendN: 1, maul: -0.86, gate: [3, -12, 0.1] }))]);
  put('rustknight.rise', [rustknight(between<Hulk>(rkLow, rk, 0.55, { handN: [4, -17], maul: -0.7, gate: [4, -14, -0.1] }))]);
  put('rustknight.flinch', [rustknight(between<Hulk>(rkReel, rk, 0.5))]);
  put('rustknight.death', [
    rustknight({ ...rk, hip: [-2.6, -12.4], lean: -0.1, nod: [0.4, 1.6], handN: [-6, -13], maul: -2.2, gate: [11, -14, 0.24], hot: 0, wave: 1 }),
    rustknight({ ...rk, hip: [-3, -8], lean: 0.28, nod: [1.8, 2.6], near: [-9, 0, 1.2], far: [4.6, 0, 0], handN: [-7, -6], maul: -2.94, gate: [12, -11.4, 0.5], hot: 0, wave: 2 }),
    rustHeap(),
  ]);

  const mk: DeadKing = { hip: [-1, -37], lean: 0.04, nod: [1.4, 1], near: [0, 0, 0], far: [0, 0, 0], handN: [14, -41], handF: [16, -47], blade: Math.PI / 2 - 0.04, hot: 1 };
  put('moorking.idle', cyc(4, (u) => moorking({ ...mk, hip: [-1, -37 + S(u * TAU) * 0.7], nod: [1.4, 1 + S(u * TAU) * 0.6], handN: [14, -41 + S(u * TAU) * 0.3], wave: u * TAU })));
  put('moorking.move', cyc(4, (u) => moorking({ ...mk, hip: [2, -36 + S(u * TAU) * 0.8], lean: 0.3, nod: [2.4, 1.4], handN: [-6, -31 + S(u * TAU)], handF: [20, -45], blade: Math.PI - 0.5, wave: u * TAU, flow: 0.8 })));
  const mkUp: DeadKing = { ...mk, hip: [-5, -36], lean: -0.22, nod: [2.4, 0.8], handN: [-13, -66], bendN: -1, handF: [17, -52], blade: -2.62, hot: 2, wave: 1, wide: 2, flow: 0 };
  put('moorking.windup', [moorking(mkUp)]);
  const mkCut: DeadKing = { ...mk, hip: [4, -33], lean: 0.46, nod: [3, 1.4], handN: [17, -31], handF: [-9, -38], blade: 0.2, hot: 2, wave: 3, flow: 0.9 };
  put('moorking.attack', [moorking(mkCut)]);
  const mkLow: DeadKing = { ...mk, hip: [-5, -30], lean: 0.36, nod: [3, 1.4], handN: [-17, -32], handF: [16, -38], blade: -0.1 + Math.PI, hot: 2, wave: 2, wide: 3, flow: 0.1 };
  put('moorking.dashwind', [moorking(mkLow)]);
  const mkDash: DeadKing = { ...mk, hip: [4, -33], lean: 0.62, nod: [3.4, 0.6], handN: [17, -42], handF: [-10, -40], blade: 0.04, hot: 2, wave: 4, flow: 1.3 };
  put('moorking.dash', [moorking(mkDash)]);
  put('moorking.raise', cyc(2, (_, i) => moorking({ ...mk, hip: [-1, -38], lean: -0.08, nod: [0.6, -0.8], handF: [18, -74], handN: [13, -41], call: 1 + i, hot: 2, wave: 1 + i, wide: 2, flow: 0 })));
  const mkRoar: DeadKing = { ...mk, hip: [-2, -38], lean: -0.22, nod: [0.4, -2], handN: [-19, -50], bendN: -1, handF: [20, -60], blade: 2.5, hot: 2, wave: 3, wide: 5, flow: 0 };
  put('moorking.roar', [moorking(mkRoar)]);
  const mkBow: DeadKing = { ...mk, hip: [0, -31], lean: 0.42, nod: [3, 2.4], handN: [18, -24], handF: [11, -28], blade: 0.6, hot: 1, wave: 1, flow: 0.2 };
  put('moorking.recover', [moorking(mkBow)]);
  put('moorking.lift', [moorking(between<DeadKing>(mk, mkUp, 0.55, { handN: [9, -62], bendN: 1, blade: -1 }))]);
  put('moorking.coil', [moorking(between<DeadKing>(mk, mkUp, 1.1, { hot: 2, wave: 2 }))]);
  put('moorking.swing', [moorking(between<DeadKing>(mkUp, mkCut, 0.5, { handN: [17, -62], bendN: 1, blade: -0.8 }))]);
  put('moorking.dashlift', [moorking(between<DeadKing>(mk, mkLow, 0.5, { handN: [-4, -30], blade: Math.PI - 0.8 }))]);
  put('moorking.dashcoil', [moorking(between<DeadKing>(mk, mkLow, 1.12, { hot: 2, wave: 3 }))]);
  put('moorking.dashswing', [moorking(between<DeadKing>(mkLow, mkDash, 0.5, { handN: [4, -34], blade: 1.12 }))]);
  put('moorking.gather', [moorking(between<DeadKing>(mk, mkRoar, 0.5, { nod: [2, 2.4], hip: [-1, -35], wide: 1, handN: [-9, -34], bendN: -1 }))]);
  put('moorking.rise', [moorking(between<DeadKing>(mkBow, mk, 0.55, { handN: [16, -33], blade: 1.1 }))]);
  put('moorking.death', [moorking({ ...mk, hip: [-3, -26], lean: 0.3, nod: [2.6, 3], handN: [15, -39], handF: [15, -33], blade: Math.PI / 2, hot: 1, wave: 1, wide: 3 }), kingHeap(0), kingHeap(1)]);

  const cf: Titan = { feet: [[-39, 0], [-27, 0], [15, 0], [27, 0]] };
  put('colossus.idle', cyc(4, (u) => colossus({ ...cf, bob: S(u * TAU) * 0.8, hd: 1 + S(u * TAU + 0.6), wave: u * TAU })));
  put('colossus.run', cyc(8, (u) => {
    const g = (at: number, x: number): Paw => {
      const [sx, sy] = step(u + at, 17, 13);
      return [x + sx, sy];
    };
    return colossus({ bob: C(u * TAU) * 3, fl: S(u * TAU) * 3, hd: 6 - S(u * TAU) * 3, jaw: 2, feet: [g(0, -33), g(0.12, -26), g(0.5, 18), g(0.62, 26)], wave: u * TAU, fire: 1.2 });
  }));
  const cfUp: Titan = { bob: 0, fl: -16, hd: -5, jaw: 3, feet: [[-36, 0], [-24, 0], [22, -22], [32, -17]], wave: 1, fire: 1.4 };
  put('colossus.windup', [colossus(cfUp)]);
  const cfDown: Titan = { bob: 2, fl: 5, hd: 6, jaw: 4, feet: [[-39, 0], [-29, 0], [20, 0], [36, 0]], wave: 2, fire: 1.5 };
  put('colossus.attack', [colossus(cfDown)]);
  const cfLow: Titan = { bob: 2, fl: 5, hd: 9, jaw: 0.4, feet: [[-39, 0], [-29, 0], [20, 0], [34, 0]], wave: 3, fire: 0.8 };
  put('colossus.recover', [colossus(cfLow)]);
  const cfPaw: Titan = { bob: 3, fl: 4, hd: 14, jaw: 0.4, feet: [[-36, 0], [-31, 0], [12, 0], [24, 0]], wave: 1, fire: 1.6 };
  put('colossus.chargewind', [colossus(cfPaw)]);
  const cfStand: Titan = { ...cf, bob: 0, fl: 0, hd: 1, jaw: 0.4, fire: 1, wave: 0 };
  put('colossus.lift', [colossus(between<Titan>(cfStand, cfUp, 0.5, { feet: [[-37, 0], [-26, 0], [18, -9], [29, -4]] }))]);
  put('colossus.coil', [colossus(between<Titan>(cfStand, cfUp, 1.1, { feet: [[-36, 0], [-24, 0], [23, -25], [34, -20]] }))]);
  put('colossus.swing', [colossus(between<Titan>(cfUp, cfDown, 0.55, { jaw: 4 }))]);
  put('colossus.rise', [colossus(between<Titan>(cfLow, cfStand, 0.55, { feet: [[-39, 0], [-28, 0], [17, -3], [31, 0]] }))]);
  // It rakes the road before it comes: one forefoot, back and through.
  put('colossus.paw', cyc(4, (u) => colossus({ ...cfPaw, bob: 3 + S(u * TAU) * 0.5, feet: [[-36, 0], [-31, 0], [12 - S(u * TAU) * 7, -Math.max(0, C(u * TAU)) * 6], [24, 0]], wave: u * TAU })));
  put('colossus.roar', cyc(2, (_, i) => colossus({ bob: 0, fl: -6, hd: -10 - i, jaw: 5 + i, feet: cf.feet, wave: i * 2, fire: 1.5 })));
  put('colossus.death', [
    colossus({ down: 9, bob: 0, fl: 4, hd: 8, jaw: 3, feet: [[-44, 0], [-24, 0], [10, 0], [38, 0]], wave: 1, fire: 0.6 }),
    colossus({ down: 23, bob: 0, fl: 3, hd: 9, jaw: 2, feet: [[-54, 0], [-20, 0], [6, 0], [48, 0]], wave: 2, fire: 0 }),
    titanHeap(),
  ]);

  const W: Record<string, Worm> = {
    'idle.0': { path: [[-6, 0], [-22, -24], [20, -44], [9, -60]], look: 0.16, jaw: 0.4, fire: 1 },
    'idle.1': { path: [[-6, 0], [-20, -24], [21, -46], [11, -61]], look: 0.12, jaw: 0.7, fire: 1, wave: 1.6 },
    'idle.2': { path: [[-6, 0], [-22, -25], [18, -45], [10, -62]], look: 0.18, jaw: 0.5, fire: 1, wave: 3.1 },
    'idle.3': { path: [[-6, 0], [-24, -24], [18, -43], [7, -60]], look: 0.2, jaw: 0.4, fire: 1, wave: 4.7 },
    'windup.0': { path: [[-6, 0], [-16, -30], [16, -56], [-8, -66]], look: -0.2, jaw: 1.4, fire: 2, wave: 1 },
    'attack.0': { path: [[-6, 0], [-24, -34], [-2, -66], [16, -34]], look: 0.16, jaw: 2.8, fire: 2, wave: 2 },
    'spit.0': { path: [[-6, 0], [-20, -30], [14, -58], [-2, -70]], look: -0.5, jaw: 2.4, fire: 2, wave: 3 },
    'breach.0': { path: [[-2, 0], [-8, -30], [8, -58], [1, -82]], look: -1.2, jaw: 3, fire: 2, wave: 1 },
    'dive.0': { path: [[-10, 0], [-16, -46], [24, -62], [27, -26]], look: 1.36, jaw: 0.4, fire: 1, wave: 2 },
    'lift.0': { path: [[-6, 0], [-19, -27], [18, -50], [0, -64]], look: 0, jaw: 0.8, fire: 1.4, wave: 0.6 },
    'coil.0': { path: [[-6, 0], [-14, -31], [14, -58], [-13, -66]], look: -0.32, jaw: 1.8, fire: 2, wave: 1.6 },
    'swing.0': { path: [[-6, 0], [-21, -33], [8, -66], [14, -52]], look: 0, jaw: 2.4, fire: 2, wave: 1.6 },
    'death.0': { path: [[-6, 0], [-18, -22], [16, -40], [17, -32]], look: 0.5, jaw: 2, fire: 1, wave: 1 },
    'death.1': { path: [[-6, 0], [-14, -18], [14, -24], [26, -10]], look: 0.4, jaw: 1.2, fire: 0, wave: 2 },
    'death.2': { path: [[-6, -2], [-8, -10], [12, -13], [26, -6]], look: 0.1, jaw: 0.6, fire: 0, wave: 3 },
  };
  for (const [k, v] of Object.entries(W)) {
    const f = wyrm(v);
    out[`wyrm.${k}`] = { img: buried(f.finish(), f.oy), ox: f.ox, oy: f.oy };
  }
  return out;
}

/** All of it on one sheet, their fires and falling bones too (blows.ts), each frame cut down to its own pixels: [x, y, w, h, feet x, feet y]. */
export function roadSheet(): { img: Pixmap; frames: Record<string, Cell> } {
  return packSheet({ ...roadFrames(), ...roadFx() });
}
