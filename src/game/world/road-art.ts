/**
 * The East Road's bestiary (T-099, D-077), painted in code (no atlas frames): six foes and three rare bosses.
 *
 * Each creature is drawn facing right with its feet at (0, 0) by a painter function, once per pose and frame, into a
 * small offscreen canvas that gets a 1 px ink outline; `drawRoadSprite` then blits it, mirrored by facing, with a
 * white silhouette over it for the hit flash. Nothing here runs until the first draw, so Node tests never touch it.
 * The effects that are not sprites (embers, grave-lights, falling bones, ash, the bosses' bars) are drawn directly.
 */

import { RUN_FRAMES, gait } from './gait.ts';

type Ink = CanvasRenderingContext2D;
const OUT = '#0b0910';
const FLASH = '#f6f1e6';

/** Paints in a canvas whose origin is the creature's feet: x right, y up is negative. */
class Pen {
  readonly g: Ink;
  readonly ox: number;
  readonly oy: number;

  constructor(g: Ink, ox: number, oy: number) {
    this.g = g;
    this.ox = ox;
    this.oy = oy;
  }

  r(c: string, x: number, y: number, w = 1, h = 1): void {
    const X = Math.round(x),
      Y = Math.round(y),
      W = Math.round(w),
      H = Math.round(h);
    if (W <= 0 || H <= 0) return;
    this.g.fillStyle = c;
    this.g.fillRect(this.ox + X, this.oy + Y, W, H);
  }

  /** A filled ellipse. */
  e(c: string, cx: number, cy: number, rx: number, ry: number): void {
    const R = Math.max(0, Math.round(ry));
    for (let dy = -R; dy <= R; dy++) {
      const k = 1 - (dy * dy) / ((R + 0.5) * (R + 0.5));
      const hw = Math.round(rx * Math.sqrt(Math.max(0, k)));
      this.r(c, Math.round(cx) - hw, Math.round(cy) + dy, 2 * hw + 1, 1);
    }
  }

  /** A line `t` px thick. */
  l(c: string, x0: number, y0: number, x1: number, y1: number, t = 1): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const o = Math.floor(t / 2);
    for (let i = 0; i <= n; i++) this.r(c, Math.round(x0 + ((x1 - x0) * i) / n) - o, Math.round(y0 + ((y1 - y0) * i) / n) - o, t, t);
  }

  /** A filled triangle. */
  tri(c: string, ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void {
    const y0 = Math.round(Math.min(ay, by, cy)),
      y1 = Math.round(Math.max(ay, by, cy));
    const edges: Array<[number, number, number, number]> = [
      [ax, ay, bx, by],
      [bx, by, cx, cy],
      [cx, cy, ax, ay],
    ];
    for (let y = y0; y <= y1; y++) {
      let lo = Infinity,
        hi = -Infinity;
      for (const [x0, ya, x1, yb] of edges) {
        if ((y < Math.min(ya, yb) - 0.5) || (y > Math.max(ya, yb) + 0.5)) continue;
        const x = ya === yb ? x0 : x0 + ((x1 - x0) * (y - ya)) / (yb - ya);
        const xs = ya === yb ? [x0, x1] : [x];
        for (const v of xs) {
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
      }
      if (lo <= hi) this.r(c, Math.round(lo), y, Math.round(hi) - Math.round(lo) + 1, 1);
    }
  }
}

interface Spec {
  w: number;
  h: number;
  ox: number;
  oy: number;
  paint(p: Pen, pose: string, f: number): void;
}

// ── Barrow Wight ─────────────────────────────────────────────────────────────
// A tattered grave-shroud with a hollow hood, two cold green eyes and a patinated barrow blade; no legs, only wisps.
function wight(p: Pen, pose: string, f: number): void {
  const D = '#1b2030',
    M = '#2b3245',
    L = '#424c63',
    H = '#5f6b85',
    BONE = '#c9c2ad',
    EYE = '#b8f7d2',
    GLOW = '#5fe09a',
    BD = '#3f5548',
    BM = '#7f9a86',
    BL = '#d4e6d8',
    HILT = '#6b4a2e';
  if (pose === 'death' && f >= 1) {
    const rx = f === 1 ? 9 : 7;
    p.l(BM, -8, -1, 10, -1, 1);
    p.r(BL, -8, -2, 14, 1);
    p.r(HILT, 6, -2, 1, 2);
    p.e(M, 0, -2, rx, f === 1 ? 3 : 2);
    p.e(L, -2, -3, rx - 4, 1);
    p.r(D, -rx + 1, -1, rx * 2 - 1, 1);
    if (f === 1) p.r('#07060b', 1, -4, 3, 1);
    else for (let i = 0; i < 4; i++) p.r(i % 2 ? GLOW : EYE, -5 + i * 3, -6 - (i % 3) * 3, 1, 1);
    return;
  }
  const lean = pose === 'attack' ? 3 : pose === 'hurt' || pose === 'death' ? -2 : pose === 'windup' ? -1 : 0;
  const sway = pose === 'idle' || pose === 'move' ? [0, 1, 0, -1][f % 4] : 0;
  // Wisps where its legs should be.
  for (let i = 0; i < 4; i++) {
    const bx = -5 + i * 3 - (pose === 'attack' ? 2 : 0);
    const len = 4 + ((i + f) % 3) + (pose === 'attack' ? 1 : 0);
    for (let k = 0; k < len; k++) {
      const x = bx + Math.round(Math.sin(f * 1.6 + i * 1.3 + k * 0.7) * 1) - (pose === 'attack' ? k >> 1 : 0);
      p.r(k > len - 3 ? D : M, x, -6 + k, 2, 1);
    }
  }
  // The shroud, narrow at the shoulders and spreading to a ragged hem.
  for (let yy = -25; yy <= -5; yy++) {
    const t = (yy + 25) / 20;
    const hw = Math.round(3 + t * 5.5);
    const s = Math.round((lean + sway * 0.5) * (1 - t));
    p.r(M, s - hw, yy, 2 * hw + 1, 1);
    p.r(L, s - hw + 1, yy, 2, 1);
    p.r(D, s + hw - 1, yy, 2, 1);
    if (yy > -18 && yy % 3 !== 0) p.r(D, s - 1, yy, 1, 1);
    if (yy > -14) p.r(D, s + 3, yy, 1, 1);
  }
  for (let i = 0; i < 5; i++) p.r(D, -7 + i * 3 + ((i + f) % 2), -5, 2, 1 + ((i + f) % 2));
  const hx = lean + sway;
  // Hood, its peak trailing behind, and the dark inside it.
  p.e(M, hx + 1, -27, 5, 5);
  p.l(M, hx - 2, -30, hx - 5, -33, 2);
  p.e(L, hx, -29, 3, 2);
  p.r(H, hx - 2, -31, 3, 1);
  p.e('#07060b', hx + 2, -26, 3, 3);
  const hot = pose === 'windup' || pose === 'attack';
  if (pose !== 'death') {
    p.r(hot ? '#ffffff' : EYE, hx + 2, -27, 1, 1);
    p.r(hot ? '#ffffff' : EYE, hx + 4, -27, 1, 1);
    if (hot) {
      p.r(GLOW, hx + 1, -27, 1, 1);
      p.r(GLOW, hx + 5, -27, 1, 1);
    }
  } else p.r(BD, hx + 2, -27, 3, 1);
  // Arm and blade.
  let hand: [number, number];
  let tip: [number, number];
  switch (pose) {
    case 'windup':
      hand = [hx - 1, -30];
      tip = [hx - 10, -38];
      break;
    case 'attack':
      hand = [hx + 9, -17];
      tip = [hx + 22, -17];
      break;
    case 'recover':
      hand = [hx + 6, -13];
      tip = [hx + 14, -2];
      break;
    case 'hurt':
    case 'death':
      hand = [hx + 5, -16];
      tip = [hx + 8, -5];
      break;
    default:
      hand = [hx + 7, -15];
      tip = [hx + 13, -5];
  }
  p.l(M, hx + 3, -21, hand[0], hand[1], 2);
  const dx = tip[0] - hand[0],
    dy = tip[1] - hand[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len,
    uy = dy / len;
  const bx = hand[0] + ux * 2,
    by = hand[1] + uy * 2;
  p.l(BD, bx, by, tip[0], tip[1], 2);
  p.l(BM, bx, by, tip[0] - ux, tip[1] - uy, 1);
  p.l(BL, bx - uy, by + ux * 0 - (Math.abs(uy) > 0.7 ? 0 : 1), tip[0] - uy, tip[1] - (Math.abs(uy) > 0.7 ? 0 : 1), 1);
  p.l(HILT, hand[0] - uy * 2, hand[1] + ux * 2, hand[0] + uy * 2, hand[1] - ux * 2, 1);
  p.r(BONE, hand[0], hand[1], 2, 2);
  if (pose === 'windup') p.r('#ffffff', tip[0], tip[1], 1, 1);
}

// ── Moor Hound ────────────────────────────────────────────────────────────────
// A starved grave-dog: ribs through the hide, a ridge of bristles, a skull-like muzzle and ghost-fire eyes.
function hound(p: Pen, pose: string, f: number): void {
  const D = '#15131b',
    M = '#2a2633',
    L = '#433e4f',
    H = '#655d72',
    BONE = '#b9ae97',
    EYE = '#b8f7d2',
    GLOW = '#5fe09a',
    MAW = '#8c2b2b';
  if (pose === 'death') {
    const fy = f >= 1 ? 1 : 0;
    for (const [a, b] of [
      [2, 6],
      [5, 9],
      [-6, -2],
      [-8, -4],
    ])
      p.l(M, a, -3 + fy, b, -1, 1);
    p.e(M, -1, -4 + fy, 10, 3 - fy);
    p.e(L, -2, -6 + fy, 7, 1);
    for (let i = -3; i <= 1; i += 2) p.r(BONE, i, -5 + fy, 1, 2);
    p.e(M, 11, -4 + fy, 4, 2);
    p.r(L, 13, -5 + fy, 4, 2);
    p.r(f === 0 ? EYE : D, 12, -5 + fy, 1, 1);
    p.l(M, -10, -4 + fy, -15, -1, 2);
    return;
  }
  let by = -9,
    rx = 9,
    hx = 11,
    hy = -13,
    open = false,
    tailUp = 0;
  let feet: Array<[number, number]> = [
    [7, 0],
    [4, 0],
    [-6, 0],
    [-9, 0],
  ];
  if (pose === 'idle') {
    by = -9 - (f % 2);
    hy = -13 - (f % 2);
  } else if (pose === 'move') {
    by = -9 - [0, 1, 0, 1][f % 4];
    hy = by - 4;
    feet = (
      [
        [
          [12, -1],
          [9, 0],
          [-12, -1],
          [-10, 0],
        ],
        [
          [6, -2],
          [3, 0],
          [-4, -1],
          [-7, -2],
        ],
        [
          [9, 0],
          [11, -2],
          [-11, 0],
          [-13, -2],
        ],
        [
          [3, -1],
          [5, -2],
          [-3, -2],
          [-6, 0],
        ],
      ] as Array<Array<[number, number]>>
    )[f % 4];
  } else if (pose === 'windup') {
    by = -6;
    hx = 12;
    hy = -9;
    open = true;
    tailUp = 4;
    feet = [
      [9, 0],
      [7, 0],
      [-5, 0],
      [-3, 0],
    ];
  } else if (pose === 'attack') {
    by = -11;
    rx = 11;
    hx = 14;
    hy = -14;
    open = true;
    tailUp = -2;
    feet = [
      [18, -10],
      [16, -8],
      [-16, -6],
      [-14, -4],
    ];
  } else if (pose === 'hurt') {
    hx = 9;
    hy = -16;
    open = true;
  } else if (pose === 'recover') {
    by = -8;
    hy = -11;
  }
  const sh: [number, number] = [5, by + 2],
    hp: [number, number] = [-7, by + 2];
  // Far legs in shadow, then the body, then the near legs.
  p.l(D, sh[0] - 1, sh[1], feet[1][0], feet[1][1], 2);
  p.l(D, hp[0] - 1, hp[1], feet[3][0], feet[3][1], 2);
  p.l(M, -10, by - 1, -15, by - 4 - tailUp + (pose === 'move' ? f % 2 : 0), 2);
  p.r(H, -16, by - 5 - tailUp + (pose === 'move' ? f % 2 : 0), 2, 1);
  p.e(M, -1, by, rx, 4);
  p.e(M, 4, by, 4, 5);
  p.e(M, -7, by - (pose === 'windup' ? 1 : 0), 3, 4);
  p.r(L, -8, by - 4, 12, 1);
  p.r(L, 2, by - 4, 4, 2);
  p.r(D, -8, by + 3, 14, 1);
  for (let i = -3; i <= 1; i += 2) p.r(BONE, i, by - 1, 1, 3);
  for (let i = 0; i < 5; i++) p.r(H, -9 + i * 3, by - 5 - (i % 2), 1, 1 + (i % 2));
  p.l(M, 5, by - 2, hx - 2, hy + 1, 3);
  p.e(M, hx, hy, 4, 3);
  p.r(L, hx + 2, hy - 1, 4, 2);
  p.r(H, hx - 1, hy - 2, 3, 1);
  if (open) {
    p.r(MAW, hx + 2, hy + 1, 4, 1);
    p.r(L, hx + 2, hy + 2, 4, 1);
    p.r(BONE, hx + 3, hy + 1, 1, 1);
    p.r(BONE, hx + 5, hy + 1, 1, 1);
  } else p.r(M, hx + 2, hy + 1, 4, 1);
  p.r(D, hx + 6, hy - 1, 1, 1);
  p.r(EYE, hx + 1, hy - 1, 1, 1);
  if (pose === 'windup' || pose === 'attack') p.r(GLOW, hx, hy - 1, 1, 1);
  p.l(M, hx - 2, hy - 3, hx - 4, hy - 6, 1);
  p.l(L, hx - 1, hy - 3, hx - 1, hy - 6, 1);
  p.l(M, sh[0], sh[1], feet[0][0], feet[0][1], 2);
  p.l(M, hp[0], hp[1], feet[2][0], feet[2][1], 2);
  for (const [fx, fy] of feet) p.r(fy >= -1 ? D : M, fx - 1, fy, 3, 1);
}

// ── Bone Beetle ───────────────────────────────────────────────────────────────
// A crawler that wears the skull-plate of something long dead as its shell; it curls into a ball of bone and rolls.
function beetle(p: Pen, pose: string, f: number): void {
  const S0 = '#f0e8d4',
    S1 = '#d5c9ad',
    S2 = '#ab9d7f',
    S3 = '#776b58',
    UND = '#2c2320',
    LEG = '#3e322c',
    EYE = '#e8573f',
    MAND = '#cfc3a6';
  const ball = (cy: number, a: number | null): void => {
    p.e(S2, 0, cy, 8, 7);
    p.e(S1, -1, cy - 1, 7, 6);
    p.e(S0, -3, cy - 3, 3, 2);
    if (a === null) {
      p.l(S3, -4, cy - 6, -6, cy + 5, 1);
      p.l(S3, 2, cy - 7, 3, cy + 6, 1);
      p.r(UND, 5, cy + 1, 3, 3);
      p.r(EYE, 6, cy + 2, 1, 1);
    } else {
      for (let k = 0; k < 3; k++) {
        const ang = a + (k * Math.PI * 2) / 3;
        p.l(S3, Math.round(Math.cos(ang) * 2), cy + Math.round(Math.sin(ang) * 2), Math.round(Math.cos(ang) * 7), cy + Math.round(Math.sin(ang) * 6), 1);
        p.r(S0, Math.round(Math.cos(ang + 1) * 8), cy + Math.round(Math.sin(ang + 1) * 7), 1, 1);
      }
      p.r(UND, -1, cy - 1, 2, 2);
    }
  };
  if (pose === 'windup') {
    ball(-8, null);
    p.r(LEG, -3, -1, 1, 1);
    p.r(LEG, 1, -1, 1, 1);
    return;
  }
  if (pose === 'attack') {
    ball(-8, (f % 4) * (Math.PI / 6) * 2);
    return;
  }
  if (pose === 'dazed' || pose === 'death') {
    const broken = pose === 'death' && f >= 1;
    const sep = pose === 'death' ? f * 3 : 0;
    // On its back: the dome below, the soft belly and kicking legs above.
    for (let yy = -6; yy <= -1; yy++) {
      const hw = Math.round(10 * Math.sqrt(Math.max(0, 1 - ((yy + 7) / 7) ** 2)));
      if (broken) {
        p.r(S1, -hw - sep, yy, hw, 1);
        p.r(S1, 1 + sep, yy, hw, 1);
        p.r(S2, sep + hw - 2, yy, 2, 1);
      } else {
        p.r(S1, -hw, yy, 2 * hw + 1, 1);
        p.r(S2, hw - 3, yy, 3, 1);
      }
    }
    if (!broken) {
      p.r(UND, -9, -8, 18, 2);
      for (let i = -7; i <= 6; i += 4) p.r('#4a3d35', i, -8, 2, 1);
      for (let i = 0; i < 3; i++) {
        const x = -6 + i * 5;
        const k = pose === 'dazed' ? ((f + i) % 2 ? 1 : -1) : 0;
        p.l(LEG, x, -10, x + k, -13, 1);
      }
      p.e(UND, 10, -5, 3, 2);
      p.r(pose === 'dazed' ? '#8a3a30' : S3, 11, -6, 1, 1);
      p.l(MAND, 12, -4, 14, -6, 1);
      if (pose === 'death') {
        p.l(S3, -2, -6, 1, -1, 1);
        p.l(S3, 4, -5, 6, -2, 1);
      }
    } else {
      p.r(UND, -5, -3, 9, 2);
      p.r(S0, -sep - 6, -5, 3, 1);
      if (f === 2) {
        p.r(S2, -14, -1, 2, 1);
        p.r(S1, 13, -1, 2, 1);
      }
    }
    return;
  }
  // Walking (and idle, and hurt): the dome of bone over six short legs.
  const shift = pose === 'hurt' ? -1 : 0;
  for (let i = 0; i < 3; i++) {
    const x = -6 + i * 5 + shift;
    const o = pose === 'move' ? ((i + f) % 2 ? 1 : -1) : 0;
    p.l(UND, x + 1, -2, x + 1 - o, 0, 1);
  }
  for (let yy = -12; yy <= -3; yy++) {
    const hw = Math.round(10 * Math.sqrt(Math.max(0, 1 - ((yy + 3) / 9.6) ** 2)));
    p.r(S1, shift - 1 - hw, yy, 2 * hw + 1, 1);
    p.r(S2, shift - 1 + hw - 2, yy, 3, 1);
  }
  p.e(S0, shift - 5, -9, 3, 1);
  p.r(S0, shift - 7, -7, 2, 1);
  p.l(S3, shift - 5, -11, shift - 6, -4, 1);
  p.l(S3, shift + 2, -12, shift + 3, -4, 1);
  for (const [x, y] of [
    [-6, -13],
    [-1, -14],
    [4, -13],
  ])
    p.r(S0, shift + x, y, 1, 2);
  p.r(S3, shift - 11, -3, 21, 1);
  p.r(UND, shift - 10, -2, 19, 1);
  p.e(UND, shift + 10, -4, 3, 2);
  p.r(EYE, shift + 11, -5, 1, 1);
  p.r(EYE, shift + 12, -5, 1, 1);
  p.l(MAND, shift + 12, -3, shift + 15, -2, 1);
  p.r(MAND, shift + 14, -1, 1, 1);
  p.l(LEG, shift + 11, -6, shift + 15, -9 + (pose === 'idle' ? f % 2 : 0), 1);
  for (let i = 0; i < 3; i++) {
    const x = -6 + i * 5 + shift;
    const o = pose === 'move' ? ((i + f) % 2 ? -1 : 1) : 0;
    p.l(LEG, x, -2, x + o, 0, 1);
  }
}

// ── Thornling ─────────────────────────────────────────────────────────────────
// A briar that sleeps under the soil; it rises as a thorned stalk crowned by a dark pod with one eye, and lashes.
function thorn(p: Pen, pose: string, f: number): void {
  const SOIL0 = '#2e211d',
    SOIL1 = '#4a3429',
    SOIL2 = '#6b4c3a',
    ST0 = '#1e1224',
    ST1 = '#3a2342',
    ST2 = '#5c3866',
    SP = '#d7b4dc',
    B0 = '#6a1f46',
    B1 = '#b23f74',
    B2 = '#f07fb0',
    EYE = '#ffe7a8';
  const mound = (wide: number): void => {
    p.e(SOIL1, 0, -1, wide, 2);
    p.r(SOIL2, -wide + 3, -3, wide - 1, 1);
    p.r(SOIL0, -wide, 0, 2 * wide + 1, 1);
  };
  let h = 22,
    wilt = 0,
    open = false,
    whip: [number, number] | null = null,
    sw = f * 1.4;
  switch (pose) {
    case 'hidden':
      mound(6);
      p.r(SP, -2, -3, 1, 1);
      p.r(SP, 2, -4, 1, 2);
      p.r(ST1, 1, -3, 1, 1);
      return;
    case 'windup':
      h = [6, 13, 20][Math.min(2, f)];
      break;
    case 'attack':
      open = true;
      whip = f === 0 ? [30, -12] : [18, -7];
      break;
    case 'burrow':
      h = f === 0 ? 14 : 6;
      break;
    case 'hurt':
      h = 21;
      wilt = -2;
      break;
    case 'death':
      h = [18, 10, 4][Math.min(2, f)];
      wilt = 4 + f * 2;
      break;
    default:
      h = 22;
  }
  mound(pose === 'windup' && f === 0 ? 7 : 6);
  // Stalk, 3 px thick, swaying, thorned on alternating sides.
  let xt = 0;
  for (let k = 0; k <= h; k++) {
    const x = Math.round(Math.sin(k * 0.22 + sw) * 1.5 * (k / Math.max(1, h)) + (wilt * k) / Math.max(1, h));
    p.r(ST1, x - 1, -k, 3, 1);
    p.r(ST2, x - 1, -k, 1, 1);
    p.r(ST0, x + 1, -k, 1, 1);
    if (k > 2 && k % 4 === 0) p.r(SP, x + (k % 8 ? 2 : -2), -k, 1, 1);
    xt = x;
  }
  const hy = -h - 3;
  const petals = pose === 'death' ? 1 : pose === 'windup' ? Math.min(1, f / 2) : 1;
  if (petals > 0 && h > 8) {
    const droop = pose === 'death' ? 5 : 0;
    p.l(B0, xt, hy, xt - 7, hy - 4 + droop, 2);
    p.l(B0, xt, hy, xt + 7, hy - 4 + droop, 2);
    p.l(ST1, xt, hy + 1, xt - 6, hy + 4 + droop, 2);
    p.l(ST1, xt, hy + 1, xt + 6, hy + 4 + droop, 2);
    p.r(B1, xt - 7, hy - 5 + droop, 1, 1);
    p.r(B1, xt + 7, hy - 5 + droop, 1, 1);
  }
  p.e(ST1, xt, hy, h > 8 ? 5 : 3, h > 8 ? 4 : 3);
  p.e(ST2, xt - 1, hy - 1, 2, 1);
  if (h > 8 && pose !== 'death') {
    p.e(open ? B2 : B1, xt + 1, hy, 3, open ? 2 : 1);
    p.r(EYE, xt + 2, hy, 1, 1);
    if (open) p.r('#ffffff', xt + 3, hy - 1, 1, 1);
  } else if (pose === 'death') p.r(B0, xt, hy, 3, 1);
  // Hanging vines.
  if (h > 12) {
    p.l(ST2, xt - 4, hy + 2, xt - 7, hy + 9, 1);
    p.r(SP, xt - 7, hy + 6, 1, 1);
    if (!whip) {
      p.l(ST2, xt + 4, hy + 2, xt + 6, hy + 9, 1);
      p.r(SP, xt + 7, hy + 5, 1, 1);
    }
  }
  if (whip) {
    const sx = xt + 3,
      sy = hy + 1,
      n = Math.max(4, whip[0] - sx);
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = sx + (whip[0] - sx) * u;
      const y = sy + (whip[1] - sy) * u - Math.sin(Math.PI * u) * 4;
      p.r(i < n - 3 ? ST2 : B1, x, y, 1, i < n * 0.6 ? 2 : 1);
      if (i % 3 === 1) p.r(SP, x, y - 1, 1, 1);
    }
    p.r(B2, whip[0], whip[1], 2, 1);
  }
  if (pose === 'windup')
    for (let i = 0; i < 4; i++) p.r(i % 2 ? SOIL2 : SOIL1, -6 + i * 4, -4 - ((i + f) % 3) * 2, 1, 1);
}

// ── Cinder Imp ─────────────────────────────────────────────────────────────────
// A small charcoal devil with ember cracks, horns and torn bat wings; it lifts a coal over its head and lobs it.
function imp(p: Pen, pose: string, f: number): void {
  const C0 = '#140d0e',
    C1 = '#2b1b1b',
    C2 = '#43292a',
    C3 = '#5c3a35',
    E0 = '#e0612f',
    E1 = '#f6b462',
    E2 = '#fde3a0',
    W0 = '#2a1414',
    W1 = '#5a2622';
  const dead = pose === 'death';
  if (dead && f >= 2) {
    p.e(C1, 0, -2, 6, 2);
    p.r(C3, -3, -3, 3, 1);
    p.r(E0, 1, -2, 1, 1);
    p.r(E1, -2, -1, 1, 1);
    return;
  }
  const by = dead ? 6 * f : 0;
  const wingPose = pose === 'move' || pose === 'idle' ? f % 4 : pose === 'windup' ? 2 + (f % 2) * 2 - 2 : 2;
  const tips: Array<[number, number]> = [
    [-11, -29],
    [-15, -21],
    [-12, -10],
    [-15, -21],
  ];
  const [tx, ty] = pose === 'hurt' || dead ? [-8, -6 + by] : tips[wingPose];
  const tyy = pose === 'hurt' || dead ? ty : ty + by;
  // Far wing, darker and offset; then the near wing.
  p.tri(W0, 0, -15 + by, tx + 4, tyy - 1, -3, -10 + by);
  p.tri(W1, -2, -15 + by, tx, tyy, -6, -10 + by);
  p.l(C1, -2, -15 + by, tx, tyy, 1);
  p.r(E0, tx, tyy, 1, 1);
  p.l(C0, (tx - 2) / 2 - 1, (tyy - 15 + by) / 2 + 1, -6, -10 + by, 1);
  // Body.
  p.l(C1, -1, -6 + by, -2, -3 + by, 1);
  p.l(C1, 1, -6 + by, 2, -3 + by, 1);
  p.r(C2, -3, -3 + by, 2, 1);
  p.r(C2, 2, -3 + by, 2, 1);
  p.l(C1, -3, -8 + by, -6, -4 + by, 1);
  p.l(C1, -6, -4 + by, -4, -1 + by, 1);
  p.r(E0, -5, -1 + by, 2, 1);
  p.e(C1, 0, -11 + by, 4, 5);
  p.e(C2, -1, -13 + by, 2, 2);
  const crack = dead ? C3 : E0;
  p.r(crack, 0, -12 + by, 1, 3);
  p.r(dead ? C3 : E1, 1, -10 + by, 1, 1);
  p.r(crack, -2, -9 + by, 2, 1);
  p.r(crack, 2, -13 + by, 1, 1);
  // Head, horns, eyes and grin.
  p.e(C1, 1, -18 + by, 4, 3);
  p.r(C2, -1, -20 + by, 3, 1);
  p.l(C3, -2, -20 + by, -4, -24 + by, 1);
  p.l(C3, 3, -20 + by, 5, -24 + by, 1);
  p.r(E0, -4, -24 + by, 1, 1);
  p.r(E0, 5, -24 + by, 1, 1);
  const eye = dead || pose === 'hurt' ? E0 : E2;
  p.r(eye, 2, -19 + by, 1, 1);
  p.r(eye, 4, -19 + by, 1, 1);
  p.r(dead ? C3 : E1, 2, -17 + by, 3, 1);
  if (pose === 'windup') {
    const s = 3 + (f % 2);
    p.l(C2, -1, -15, -1, -21, 1);
    p.l(C2, 3, -15, 3, -21, 1);
    p.e(E0, 1, -25, s, s);
    p.e(E1, 1, -25, s - 1, s - 1);
    p.r(E2, 0, -26, 2, 2);
  } else if (pose === 'attack') {
    p.l(C2, 3, -15, 8, -18, 1);
    p.r(E1, 8, -19, 1, 1);
  } else {
    p.l(C2, 3, -15, 5, -11 + by, 1);
  }
}

// ── Rust Knight ────────────────────────────────────────────────────────────────
// A guard of the fallen crown, still at its post: a great helm, a crimson tabard gone to rags, a kite shield with the
// crown's mark and a rusted maul it brings down two-handed.
function rustknight(p: Pen, pose: string, f: number): void {
  const I0 = '#1f1b22',
    I1 = '#38333b',
    I2 = '#545058',
    I3 = '#7a747c',
    R0 = '#5a2f1e',
    R1 = '#8a4b2e',
    R2 = '#b8693a',
    R3 = '#d99256',
    T0 = '#4a161b',
    T1 = '#74262a',
    EYE = '#f6d98a',
    SH0 = '#3a2c26',
    SH1 = '#55413a';
  const shield = (cx: number, top: number, low: boolean): void => {
    const bot = top + 22;
    for (let yy = top; yy <= bot; yy++) {
      const hw = yy < top + 14 ? 4 : Math.max(1, 4 - Math.ceil((yy - top - 13) / 2));
      p.r(SH1, cx - hw, yy, 2 * hw + 1, 1);
      p.r(R1, cx - hw, yy, 1, 1);
      p.r(R0, cx + hw, yy, 1, 1);
    }
    p.r(R1, cx - 3, top, 7, 1);
    p.r(SH0, cx + 1, top + 2, 2, 16);
    p.r(R2, cx - 1, top + 7, 3, 3);
    p.r(R3, cx - 1, top + 7, 1, 1);
    for (let i = -2; i <= 2; i += 2) p.r(R2, cx + i, top + 3 - (i === 0 ? 1 : 0), 1, 2);
    p.r(R2, cx - 2, top + 4, 5, 1);
    if (low) p.r(R0, cx - 2, bot - 3, 2, 2);
  };
  if (pose === 'death' && f >= 1) {
    p.l(R0, -16, -2, 2, -3, 1);
    p.r(I1, -20, -5, 6, 5);
    p.r(I2, -19, -5, 4, 1);
    p.e(I1, 0, -4, 10, 4);
    p.e(I2, -2, -6, 6, 2);
    p.r(T1, -4, -4, 7, 3);
    p.r(T0, 0, -2, 4, 2);
    p.r(I2, 9, -7, 7, 7);
    p.r(I3, 9, -7, 2, 6);
    p.r(I0, 11, -4, 5, 1);
    if (f === 1) p.r(EYE, 13, -4, 1, 1);
    for (let i = 0; i < 9; i++) p.r(i % 2 ? SH1 : R1, -12 + i, -1, 1, 1);
    return;
  }
  const kneel = pose === 'death' ? 6 : 0;
  const drop = (pose === 'idle' ? f % 2 : 0) + (pose === 'recover' ? 2 : 0) + kneel;
  const back = pose === 'hurt' ? -1 : 0;
  const lg: Array<[number, number]> = [
    [-2, 2],
    [0, 0],
    [2, -2],
    [0, 0],
  ];
  const [l1, l2] = pose === 'move' ? lg[f % 4] : pose === 'attack' || pose === 'recover' ? [-2, 3] : [0, 0];
  // The maul, behind the body when carried or raised.
  const raised = pose === 'windup';
  const forward = pose === 'attack' || pose === 'recover';
  const mallet = (hx: number, hy: number, ex: number, ey: number): void => {
    p.l(R0, hx, hy, ex, ey, 2);
    p.r(I1, ex - 4, ey - 3, 9, 7);
    p.r(I2, ex - 3, ey - 3, 7, 2);
    p.r(I3, ex - 3, ey - 3, 2, 1);
    p.r(R1, ex - 4, ey + 1, 9, 1);
    p.r(R2, ex + 1, ey + 2, 2, 1);
    p.r(I0, ex - 4, ey + 3, 9, 1);
  };
  if (raised) mallet(-1 + back, -36, -12, -44);
  else if (!forward) mallet(-6 + back, -20 + drop, -12, -35 + drop);
  if (forward) shield(-8 + back, -27 + drop, true);
  // Legs.
  if (kneel) {
    p.r(I1, -5, -6, 4, 6);
    p.r(I2, 1, -5, 6, 3);
    p.r(I1, 5, -3, 3, 3);
  } else {
    p.r(I1, -5 + l1, -11, 3, 10);
    p.r(I2, 1 + l2, -11, 3, 10);
    p.r(I3, 1 + l2, -11, 1, 9);
    p.r(R1, 1 + l2, -7, 3, 1);
    p.r(I0, -6 + l1, -1, 5, 1);
    p.r(I1, l2, -1, 5, 1);
  }
  // Torso, tabard and pauldron.
  const ty = drop;
  p.r(I2, -6 + back, -25 + ty, 12, 14);
  p.r(I3, -5 + back, -24 + ty, 3, 7);
  p.r(I1, 4 + back, -24 + ty, 2, 13);
  p.r(R1, 2 + back, -22 + ty, 2, 2);
  p.r(R2, -3 + back, -15 + ty, 2, 1);
  p.r(R0, -6 + back, -12 + ty, 12, 1);
  p.r(T1, -3 + back, -21 + ty, 6, 11);
  p.r(T0, 1 + back, -21 + ty, 2, 11);
  p.r(T1, -3 + back, -10 + ty, 2, 2 + (f % 2));
  p.r(T1, 0 + back, -10 + ty, 1, 1);
  p.r(T0, 2 + back, -10 + ty, 1, 2);
  p.e(I3, -6 + back, -24 + ty, 3, 2);
  p.r(I2, -8 + back, -23 + ty, 3, 1);
  // Great helm.
  const hy = (pose === 'death' ? 3 : 0) + ty + (pose === 'windup' ? -1 : 0);
  const hx = back + (forward ? 2 : 0);
  p.r(I2, -4 + hx, -33 + hy, 9, 8);
  p.r(I2, -3 + hx, -34 + hy, 7, 1);
  p.r(I3, -3 + hx, -33 + hy, 2, 6);
  p.r(I1, 3 + hx, -32 + hy, 2, 7);
  p.r(I0, -1 + hx, -30 + hy, 6, 1);
  p.r(EYE, 1 + hx, -30 + hy, 1, 1);
  p.r(EYE, 3 + hx, -30 + hy, 1, 1);
  if (pose === 'windup') p.r('#ffffff', 2 + hx, -30 + hy, 1, 1);
  p.r(R1, 3 + hx, -33 + hy, 2, 1);
  p.r(R1, -1 + hx, -27 + hy, 1, 2);
  p.r(T1, -5 + hx, -37 + hy, 2, 4);
  p.r(T0, -6 + hx, -35 + hy, 1, 3);
  p.r(T1, -3 + hx, -36 + hy, 1, 2);
  if (raised) {
    p.l(I2, back - 4, -23, -1 + back, -35, 2);
    p.l(I3, back + 4, -22, 1 + back, -35, 2);
    shield(6 + back, -20, true);
  } else if (forward) {
    const ex = pose === 'attack' ? 22 : 21,
      ey = pose === 'attack' ? -4 : -3;
    p.l(I3, back + 3, -21 + ty, back + 9, -17 + ty, 2);
    mallet(back + 8, -17 + ty, ex, ey);
  } else if (pose !== 'death') {
    shield(8 + back, -27 + drop, false);
  } else {
    shield(7, -20, true);
  }
}

// ── The Moor King ──────────────────────────────────────────────────────────────
// A giant crowned wight: a skull under a crown of bronze spikes lit with grave-fire, a fur mantle, a moss-dark cloak
// trailing wisps, and a greatsword taller than a man.
function moorking(p: Pen, pose: string, f: number): void {
  const D = '#111917',
    M = '#1f2b27',
    L = '#2f4039',
    H = '#465a51',
    FUR = '#5d6460',
    FUR2 = '#8b928c',
    SK = '#dde8d4',
    SK2 = '#9fb0a0',
    EYE = '#c8ffe0',
    GLOW = '#5fe09a',
    CR0 = '#7a5524',
    CR1 = '#c4943f',
    CR2 = '#f0cf7a',
    B0 = '#3e5246',
    B1 = '#7e9a88',
    B2 = '#d0e4d6',
    HILT = '#5a3c22';
  if (pose === 'death' && f >= 1) {
    const s = f === 1 ? 1 : 0.8;
    p.l(B0, 20, -30, 26, 0, 3);
    p.l(B2, 19, -30, 25, -1, 1);
    p.r(HILT, 15, -32, 11, 2);
    p.e(M, 0, -6, 24 * s, 7 * s);
    p.e(L, -4, -9, 16 * s, 3);
    p.e(FUR, 0, -11 * s, 12 * s, 3);
    p.r(D, -22 * s, -1, 44 * s, 1);
    p.e(SK, -8, -5, 4, 3);
    p.r(D, -8, -6, 1, 1);
    p.r(D, -6, -6, 1, 1);
    p.r(CR1, -18, -4, 10, 2);
    for (let i = 0; i < 4; i++) p.r(CR1, -18 + i * 3, -6, 1, 2);
    if (f === 2) for (let i = 0; i < 6; i++) p.r(i % 2 ? GLOW : EYE, -16 + i * 6, -16 - (i % 3) * 6, 1, 2);
    return;
  }
  const lean =
    pose === 'attack' ? 6 : pose === 'move' ? 7 : pose === 'dash' ? 8 : pose === 'dashwind' ? -5 : pose === 'hurt' ? -4 : pose === 'windup' ? -3 : pose === 'roar' ? -2 : 0;
  const sink = pose === 'death' ? 12 : pose === 'dashwind' ? 3 : 0;
  const sway = pose === 'idle' || pose === 'move' ? [0, 1, 0, -1][f % 4] : 0;
  // Wisps.
  for (let i = 0; i < 7; i++) {
    const bx = -16 + i * 5 - (pose === 'dash' || pose === 'move' ? 6 : 0);
    const len = 7 + ((i + f) % 3) * 2;
    for (let k = 0; k < len; k++) {
      const x = bx + Math.round(Math.sin(f * 1.6 + i * 1.1 + k * 0.5) * 1.5) - (pose === 'dash' || pose === 'move' ? k : 0);
      p.r(k > len - 4 ? D : M, x, -10 + k, 3, 1);
    }
  }
  // The cloak.
  for (let yy = -60 + sink; yy <= -9; yy++) {
    const t = (yy + 60 - sink) / (51 - sink);
    const hw = Math.round(9 + t * 15);
    const s = Math.round((lean + sway * 0.5) * (1 - t));
    p.r(M, s - hw, yy, 2 * hw + 1, 1);
    p.r(L, s - hw + 1, yy, 3, 1);
    p.r(D, s + hw - 2, yy, 3, 1);
    if (yy > -48 && (yy + f) % 4 !== 0) p.r(D, s - 4, yy, 1, 1);
    if (yy > -40) p.r(D, s + 6, yy, 1, 1);
    if (yy > -30 && yy % 5 !== 0) p.r(L, s - 12, yy, 1, 1);
  }
  for (let i = 0; i < 9; i++) p.r(D, -22 + i * 5 + ((i + f) % 2), -9, 3, 1 + ((i + f) % 3));
  const hx = lean + sway;
  const hy = sink + (pose === 'roar' ? -2 : 0);
  // Mantle.
  p.e(FUR, hx + 1, -59 + hy, 13, 4);
  for (let i = -12; i <= 12; i += 3) p.r(FUR2, hx + i, -63 + hy + (Math.abs(i) % 2), 2, 2);
  p.r(D, hx - 11, -56 + hy, 24, 1);
  // Skull: long-jawed, with deep sockets and a mist beard.
  p.e(SK, hx + 3, -69 + hy, 7, 7);
  p.r(SK, hx - 1, -64 + hy, 9, 3);
  p.r(SK2, hx + 7, -72 + hy, 3, 9);
  p.r(SK2, hx - 1, -62 + hy, 9, 1);
  p.r('#ffffff', hx - 2, -73 + hy, 3, 2);
  p.r(D, hx, -70 + hy, 3, 3);
  p.r(D, hx + 5, -70 + hy, 3, 3);
  const hot = pose === 'windup' || pose === 'dashwind' || pose === 'raise' || pose === 'roar';
  if (pose !== 'death') {
    p.r(hot ? '#ffffff' : EYE, hx + 1, -69 + hy, 1, 1);
    p.r(hot ? '#ffffff' : EYE, hx + 6, -69 + hy, 1, 1);
    p.r(GLOW, hx, -69 + hy, 1, 1);
    p.r(GLOW, hx + 7, -69 + hy, 1, 1);
  }
  p.r(D, hx + 3, -66 + hy, 2, 2);
  if (pose === 'roar') {
    p.r(D, hx, -63 + hy, 8, 4);
    p.r(SK2, hx, -59 + hy, 8, 1);
  } else for (let i = 0; i < 4; i++) p.r(D, hx + i * 2, -62 + hy, 1, 1);
  for (let i = 0; i < 5; i++) p.r(i % 2 ? H : L, hx - 1 + i * 2, -60 + hy + (i % 2), 1, 3);
  // Crown: a broad band with five spikes, its gems and tips lit by grave-fire.
  p.r(CR0, hx - 4, -76 + hy, 15, 3);
  p.r(CR1, hx - 4, -77 + hy, 15, 1);
  for (let i = 0; i < 5; i++) {
    const x = hx - 4 + i * 3.5;
    const ht = i % 2 ? 4 : 6;
    p.r(CR1, x, -77 + hy - ht, 2, ht);
    p.r(CR2, x, -77 + hy - ht, 1, ht - 1);
    if (pose !== 'death' && i % 2 === 0) p.r((f + i) % 2 ? GLOW : EYE, x, -79 + hy - ht - ((f + i) % 2), 2, 2);
  }
  p.r(GLOW, hx + 2, -75 + hy, 2, 1);
  p.r('#e8573f', hx - 2, -75 + hy, 1, 1);
  p.r('#e8573f', hx + 8, -75 + hy, 1, 1);
  // Arms and greatsword.
  let hand: [number, number];
  let tip: [number, number];
  switch (pose) {
    case 'windup':
      hand = [hx - 4, -70];
      tip = [hx - 34, -56];
      break;
    case 'attack':
      hand = [hx + 16, -38];
      tip = [hx + 54, -30];
      break;
    case 'dashwind':
      hand = [hx + 8, -36 + sink];
      tip = [hx + 38, -36 + sink];
      break;
    case 'dash':
      hand = [hx + 12, -38];
      tip = [hx + 50, -38];
      break;
    case 'recover':
      hand = [hx + 12, -32];
      tip = [hx + 40, -2];
      break;
    case 'raise':
    case 'roar':
      hand = [hx + 10, -36];
      tip = [hx + 16, -4];
      break;
    case 'hurt':
      hand = [hx + 8, -38];
      tip = [hx + 14, -6];
      break;
    case 'death':
      hand = [hx + 10, -30 + sink];
      tip = [hx + 20, -1];
      break;
    default:
      hand = [hx + 11, -40];
      tip = [hx + 14, -4];
  }
  p.l(M, hx + 6, -54 + hy, hand[0], hand[1], 4);
  p.l(L, hx + 6, -55 + hy, hand[0], hand[1] - 1, 1);
  const dx = tip[0] - hand[0],
    dy = tip[1] - hand[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len,
    uy = dy / len;
  const bx = hand[0] + ux * 3,
    by = hand[1] + uy * 3;
  p.l(B0, bx, by, tip[0], tip[1], 4);
  p.l(B1, bx, by, tip[0] - ux * 2, tip[1] - uy * 2, 2);
  p.l(B2, bx - uy, by + ux, tip[0] - ux * 2 - uy, tip[1] - uy * 2 + ux, 1);
  p.l(HILT, hand[0] - uy * 5, hand[1] + ux * 5, hand[0] + uy * 5, hand[1] - ux * 5, 2);
  p.l(CR1, hand[0] - uy * 5, hand[1] + ux * 5, hand[0] - uy * 4, hand[1] + ux * 4, 2);
  p.l(HILT, hand[0], hand[1], hand[0] - ux * 7, hand[1] - uy * 7, 2);
  p.r(CR2, hand[0] - ux * 8, hand[1] - uy * 8, 2, 2);
  p.r(SK, hand[0] - 1, hand[1] - 1, 3, 3);
  if (pose === 'windup' || pose === 'dashwind') p.r('#ffffff', tip[0], tip[1], 2, 2);
  // The off hand: raised with grave-fire when calling the dead.
  if (pose === 'raise' || pose === 'roar') {
    const ax = hx - 10,
      ay = pose === 'raise' ? -80 : -66;
    p.l(M, hx - 6, -54 + hy, ax, ay, 3);
    p.r(SK, ax - 1, ay - 2, 3, 3);
    if (pose === 'raise') {
      p.e(GLOW, ax, ay - 5, 3, 4 + (f % 2));
      p.e(EYE, ax, ay - 4, 1, 2);
    }
  }
}

// ── The Bone Colossus ──────────────────────────────────────────────────────────
// The skeleton of a horned beast the size of a house, bound together by green soul-fire burning in its ribcage.
function colossus(p: Pen, pose: string, f: number): void {
  const B0 = '#4f4638',
    B1 = '#8c806a',
    B2 = '#c4b89c',
    B3 = '#eee5cf',
    DK = '#1b1713',
    S0 = '#1f6b4a',
    S1 = '#43c487',
    S2 = '#b8f7d2',
    HORN = '#3a332b',
    HORN2 = '#6b5d4c';
  let bob = 0,
    fl = 0,
    hd = 0,
    jaw = 1,
    fire = 1;
  let feet: Array<[number, number]> = [
    [-38, 0],
    [-26, 0],
    [14, 0],
    [26, 0],
  ];
  let sinkLegs = 0;
  switch (pose) {
    case 'idle':
      bob = f % 2;
      break;
    case 'move': {
      bob = [0, 1, 0, 1][f % 4];
      const a = [4, 0, -4, 0][f % 4];
      feet = [
        [-38 + a, a === 0 ? -2 : 0],
        [-26 - a, a === 0 ? 0 : -1],
        [14 - a, a === 0 ? 0 : -1],
        [26 + a, a === 0 ? -2 : 0],
      ];
      break;
    }
    case 'run': {
      // A heavy gallop (T-150): the hind pair shoves, the fore pair lands, the whole house of it heaves.
      const u = f / RUN_FRAMES;
      bob = Math.round(Math.cos(u * Math.PI * 2) * 3);
      fl = Math.round(Math.sin(u * Math.PI * 2) * 3);
      hd = 5 - fl;
      jaw = 2;
      feet = ([[-33, 0], [-27, 0.12], [18, 0.5], [25, 0.62]] as const).map(([x, at]) => {
        const [gx, gy] = gait(u + at, 17, 13, 0.4);
        return [Math.round(x + gx), Math.round(gy)];
      });
      break;
    }
    case 'windup':
      fl = -12;
      hd = -4;
      jaw = 3;
      feet = [
        [-36, 0],
        [-24, 0],
        [20, -16],
        [30, -12],
      ];
      break;
    case 'attack':
      fl = 4;
      hd = 4;
      jaw = 4;
      feet = [
        [-38, 0],
        [-28, 0],
        [18, 0],
        [34, 0],
      ];
      break;
    case 'recover':
      fl = 3;
      hd = 6;
      jaw = 0;
      feet = [
        [-38, 0],
        [-28, 0],
        [18, 0],
        [32, 0],
      ];
      break;
    case 'chargewind':
      fl = 3;
      hd = 12;
      jaw = 0;
      bob = 2;
      feet = [
        [-34, 0],
        [-30, 0],
        [12, 0],
        [24, 0],
      ];
      break;
    case 'charge': {
      hd = 10;
      fl = 2;
      const a = f % 2 ? 6 : -6;
      feet = [
        [-38 + a, -1],
        [-28 - a, 0],
        [16 - a, 0],
        [28 + a, -1],
      ];
      break;
    }
    case 'roar':
      fl = -5;
      hd = -9;
      jaw = 6;
      fire = 1.3;
      break;
    case 'hurt':
      hd = -3;
      bob = -1;
      break;
    case 'death':
      bob = [8, 20, 24][Math.min(2, f)];
      hd = [6, 14, 16][Math.min(2, f)];
      jaw = f === 0 ? 3 : 0;
      fire = f === 0 ? 1 : f === 1 ? 0.5 : 0;
      sinkLegs = bob;
      feet = [
        [-42, 0],
        [-24, 0],
        [12, 0],
        [32, 0],
      ];
      break;
  }
  const hip: [number, number] = [-30, -40 + bob];
  const sho: [number, number] = [18, -44 + bob + fl];
  const spineY = (x: number): number => {
    const t = (x - hip[0]) / (sho[0] - hip[0]);
    return hip[1] + (sho[1] - hip[1]) * t - Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * 6;
  };
  const leg = (jx: number, jy: number, fx: number, fy: number, front: boolean, far: boolean): void => {
    const c = far ? B0 : B1,
      hi = far ? B1 : B2;
    if (sinkLegs > 12) {
      // Folded flat under the fallen body.
      p.l(c, jx, jy, fx + (front ? 6 : -6), -2, 3);
      p.r(hi, fx + (front ? 4 : -8), -2, 5, 1);
      return;
    }
    const kx = (jx + fx) / 2 + (front ? 4 : -5);
    const ky = (jy + fy) / 2 - (sinkLegs ? 2 : 0);
    p.l(c, jx, jy, kx, ky, 4);
    p.l(hi, jx - 1, jy, kx - 1, ky, 1);
    p.l(c, kx, ky, fx, fy - 2, 3);
    p.e(hi, kx, ky, 2, 2);
    p.r(c, fx - 3, fy - 2, 6, 2);
    p.r(far ? B1 : B3, fx + 2, fy - 1, 2, 1);
    p.r(far ? B1 : B3, fx - 3, fy - 1, 1, 1);
  };
  // Far legs.
  leg(hip[0] + 2, hip[1] + 3, feet[1][0], feet[1][1], false, true);
  leg(sho[0] - 1, sho[1] + 5, feet[3][0], feet[3][1], true, true);
  // Soul-fire in the ribcage.
  if (fire > 0) {
    const fy = (hip[1] + sho[1]) / 2 + 12;
    const fk = f % 2;
    p.e(S0, -6, fy, 16 * fire, (8 + fk) * fire);
    p.e(S1, -6, fy - 1, 10 * fire, (5 + fk) * fire);
    p.e(S2, -6, fy - 1, 4 * fire, 2 * fire);
    if (fire >= 1) for (let i = 0; i < 4; i++) p.r(i % 2 ? S1 : S2, -16 + i * 7, fy - 9 - ((i + f) % 3) * 2, 1, 2);
  }
  // Tail.
  for (let i = 0; i < 9; i++) {
    const tx = hip[0] - 6 - i * 3;
    const ty = hip[1] + 1 + i * 2 + Math.round(Math.sin(i * 0.6 + f * 0.8) * 1);
    const s = Math.max(1, 4 - (i >> 1));
    p.r(B1, tx - (s >> 1), ty - (s >> 1), s, s);
    p.r(B2, tx - (s >> 1), ty - (s >> 1), 1, 1);
  }
  // Pelvis and scapula.
  p.e(B1, hip[0], hip[1] + 2, 7, 5);
  p.e(B2, hip[0] - 1, hip[1] + 1, 4, 2);
  p.r(DK, hip[0] + 1, hip[1] + 3, 2, 2);
  // Spine, vertebrae and ribs.
  for (let x = hip[0]; x <= sho[0]; x += 4) {
    const y = spineY(x);
    p.r(B1, x - 2, y - 2, 4, 4);
    p.r(B2, x - 2, y - 2, 3, 1);
    p.r(B2, x, y - 6, 1, 4);
    p.r(B3, x, y - 6, 1, 1);
  }
  for (let x = hip[0] + 10; x <= sho[0] - 4; x += 5) {
    const y = spineY(x);
    const depth = 10 + Math.round(Math.sin(((x - hip[0]) / (sho[0] - hip[0])) * Math.PI) * 8);
    p.l(B2, x, y + 2, x + 3, y + depth - 4, 1);
    p.l(B2, x + 3, y + depth - 4, x + 1, y + depth, 1);
    p.r(B1, x + 1, y + 3, 1, depth - 6);
  }
  p.e(B1, sho[0] - 2, sho[1] + 2, 4, 7);
  p.e(B2, sho[0] - 3, sho[1] - 1, 2, 3);
  // Neck and skull.
  const head: [number, number] = [sho[0] + 22, sho[1] - 6 + hd];
  for (let i = 0; i <= 5; i++) {
    const x = sho[0] + 2 + (i * (head[0] - sho[0] - 6)) / 5;
    const y = sho[1] - 2 + ((head[1] - sho[1] + 4) * i) / 5;
    p.r(B1, x - 2, y - 2, 4, 4);
    p.r(B2, x - 2, y - 2, 2, 1);
  }
  const [hx, hy] = head;
  // Horns sweep back and up, then forward.
  p.l(HORN, hx - 3, hy - 4, hx - 12, hy - 12, 3);
  p.l(HORN, hx - 12, hy - 12, hx - 9, hy - 19, 2);
  p.l(HORN2, hx - 4, hy - 5, hx - 11, hy - 12, 1);
  p.r(B3, hx - 9, hy - 20, 1, 1);
  p.e(B2, hx, hy, 7, 6);
  p.r(B2, hx + 4, hy - 2, 12, 5);
  p.r(B3, hx - 3, hy - 5, 8, 1);
  p.r(B3, hx + 5, hy - 2, 10, 1);
  p.r(B1, hx + 4, hy + 2, 12, 1);
  p.r(DK, hx + 14, hy - 1, 1, 1);
  p.e(DK, hx + 1, hy - 1, 2, 2);
  const lit = pose !== 'death' || f === 0;
  if (lit) {
    p.r(pose === 'windup' || pose === 'chargewind' || pose === 'roar' ? S2 : S1, hx + 1, hy - 1, 1, 1);
    p.r(S2, hx + 2, hy - 2, 1, 1);
  }
  // Jaw and teeth.
  const jy = hy + 3 + jaw;
  p.r(B1, hx + 2, jy, 13, 2);
  p.r(B2, hx + 2, jy, 13, 1);
  for (let i = 0; i < 5; i++) {
    p.r(B3, hx + 5 + i * 2, hy + 3, 1, 1);
    p.r(B3, hx + 5 + i * 2, jy - 1, 1, 1);
  }
  if (jaw > 2) p.r(DK, hx + 4, hy + 4, 10, jaw - 1);
  // Near legs.
  leg(hip[0] - 1, hip[1] + 4, feet[0][0], feet[0][1], false, false);
  leg(sho[0] + 1, sho[1] + 6, feet[2][0], feet[2][1], true, false);
}

// ── The Cinder Wyrm ────────────────────────────────────────────────────────────
// A serpent of charred scales with a molten belly; it rears out of the ash, breathes fire, and dives back under.
const WYRM_PATHS: Record<string, Array<[number, number]>> = {
  idle0: [
    [-6, 0],
    [-16, -22],
    [16, -38],
    [8, -56],
  ],
  idle1: [
    [-6, 0],
    [-14, -22],
    [18, -40],
    [10, -57],
  ],
  idle2: [
    [-6, 0],
    [-18, -22],
    [14, -37],
    [6, -55],
  ],
  windup: [
    [-6, 0],
    [-16, -26],
    [12, -50],
    [-4, -64],
  ],
  attack: [
    [-6, 0],
    [-14, -24],
    [8, -48],
    [24, -46],
  ],
  spit: [
    [-6, 0],
    [-18, -28],
    [10, -56],
    [2, -68],
  ],
  breach: [
    [-2, 0],
    [-6, -30],
    [6, -62],
    [2, -86],
  ],
  dive: [
    [-10, 0],
    [-12, -40],
    [22, -50],
    [26, -16],
  ],
  hurt: [
    [-6, 0],
    [-18, -20],
    [10, -36],
    [-2, -52],
  ],
  death0: [
    [-6, 0],
    [-14, -20],
    [16, -32],
    [18, -28],
  ],
  death1: [
    [-6, 0],
    [-10, -12],
    [18, -14],
    [28, -6],
  ],
  death2: [
    [-6, 0],
    [-6, -6],
    [12, -8],
    [20, -4],
  ],
};
function wyrm(p: Pen, pose: string, f: number): void {
  const S0 = '#140e0e',
    S1 = '#2c1e1c',
    S2 = '#4a302a',
    S3 = '#6b443a',
    E0 = '#9c3c1e',
    E1 = '#e0742e',
    E2 = '#f6b462',
    EY = '#fde3a0',
    ASH0 = '#2b2624',
    ASH1 = '#4a4340',
    ASH2 = '#6e6560';
  const key = pose === 'idle' || pose === 'move' ? `idle${f % 3}` : pose === 'death' ? `death${Math.min(2, f)}` : pose;
  const P = WYRM_PATHS[key] ?? WYRM_PATHS.idle0;
  const at = (t: number): [number, number] => {
    const u = 1 - t;
    return [
      u * u * u * P[0][0] + 3 * u * u * t * P[1][0] + 3 * u * t * t * P[2][0] + t * t * t * P[3][0],
      u * u * u * P[0][1] + 3 * u * u * t * P[1][1] + 3 * u * t * t * P[2][1] + t * t * t * P[3][1],
    ];
  };
  const N = 30;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= N; i++) pts.push(at(i / N));
  const dead = pose === 'death';
  // Body, base first so the neck overlaps it.
  for (let i = 0; i <= N; i++) {
    const [x, y] = pts[i];
    const t = i / N;
    const r = 9 - 4.5 * t;
    const [nx, ny] = pts[Math.min(N, i + 1)];
    const [px2, py2] = pts[Math.max(0, i - 1)];
    let tx = nx - px2,
      ty = ny - py2;
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    // Normal toward the front (+x side when the body rises): the molten belly.
    const bx = -ty,
      byy = tx;
    const sgn = bx >= 0 ? 1 : -1;
    p.e(S1, x, y, r, r);
    p.e(S2, x - sgn * bx * r * 0.35, y - sgn * byy * r * 0.35, r * 0.55, r * 0.55);
    p.e(dead ? S3 : E0, x + sgn * bx * r * 0.6, y + sgn * byy * r * 0.6, r * 0.35, r * 0.35);
    if (!dead && i % 3 === 0) p.r(E1, x + sgn * bx * r * 0.65, y + sgn * byy * r * 0.65, 1, 1);
    if (i % 3 === 1) {
      const sx = x - sgn * bx * (r + 1),
        sy = y - sgn * byy * (r + 1);
      p.r(S3, sx, sy, 2, 2);
      p.r(S0, sx - sgn * bx * 2, sy - sgn * byy * 2, 1, 1);
    }
  }
  // Head.
  const [hx, hy] = pts[N];
  const [qx, qy] = pts[N - 3];
  let dx = hx - qx,
    dy = hy - qy;
  const dl = Math.hypot(dx, dy) || 1;
  dx /= dl;
  dy /= dl;
  if (pose === 'breach') {
    dx = 0.2;
    dy = -1;
  }
  const nx = -dy,
    ny = dx;
  const up = ny < 0 ? 1 : -1; // which side of the head is its crown
  const open = pose === 'attack' || pose === 'windup' || pose === 'spit' || pose === 'breach' || pose === 'hurt';
  p.e(S1, hx, hy, 8, 6);
  p.l(S1, hx, hy, hx + dx * 13, hy + dy * 13, 7);
  p.e(S2, hx - nx * up * -3, hy - ny * up * -3, 3, 2);
  p.l(S2, hx + nx * up * 2, hy + ny * up * 2, hx + dx * 9 + nx * up * 2, hy + dy * 9 + ny * up * 2, 1);
  if (open) {
    const ja = 0.55;
    const jx = dx * Math.cos(ja) - dy * Math.sin(ja) * -up,
      jy = dy * Math.cos(ja) + dx * Math.sin(ja) * -up;
    p.l(E1, hx - nx * up * 1, hy - ny * up * 1, hx + dx * 9 - nx * up * 2, hy + dy * 9 - ny * up * 2, 2);
    p.l(S1, hx - nx * up * 2, hy - ny * up * 2, hx + jx * 10, hy + jy * 10, 3);
    p.r(E2, hx + dx * 4, hy + dy * 4, 2, 2);
    if (pose === 'windup' || pose === 'spit') p.e(E2, hx + dx * 7, hy + dy * 7, 2, 2);
  } else {
    p.l(E0, hx - nx * up * 2 + dx * 2, hy - ny * up * 2 + dy * 2, hx + dx * 9 - nx * up * 2, hy + dy * 9 - ny * up * 2, 1);
  }
  // Horns and the brow ridge.
  p.l(S3, hx + nx * up * 3, hy + ny * up * 3, hx - dx * 8 + nx * up * 7, hy - dy * 8 + ny * up * 7, 2);
  p.l(S3, hx + nx * up * 1 - dx * 2, hy + ny * up * 1 - dy * 2, hx - dx * 9 + nx * up * 2, hy - dy * 9 + ny * up * 2, 1);
  p.r(E1, hx - dx * 8 + nx * up * 7, hy - dy * 8 + ny * up * 7, 1, 1);
  if (!dead) {
    p.r(EY, hx + dx * 3 + nx * up * 2, hy + dy * 3 + ny * up * 2, 2, 1);
    p.r('#ffffff', hx + dx * 4 + nx * up * 2, hy + dy * 4 + ny * up * 2, 1, 1);
  }
  // Ash heaped where it rises.
  p.e(ASH0, -4, -1, 16, 3);
  p.e(ASH1, -7, -2, 10, 2);
  p.r(ASH2, -12, -4, 4, 1);
  p.r(ASH2, 2, -3, 3, 1);
  if (!dead) {
    p.r(E1, -10 + (f % 3) * 7, -2, 1, 1);
    p.r(E2, 5 - (f % 2) * 9, -3, 1, 1);
  }
}

const SPECS: Record<string, Spec> = {
  wight: { w: 48, h: 44, ox: 16, oy: 42, paint: wight },
  hound: { w: 40, h: 28, ox: 19, oy: 26, paint: hound },
  beetle: { w: 36, h: 22, ox: 17, oy: 20, paint: beetle },
  thorn: { w: 54, h: 40, ox: 18, oy: 38, paint: thorn },
  imp: { w: 36, h: 34, ox: 18, oy: 32, paint: imp },
  rustknight: { w: 56, h: 54, ox: 25, oy: 52, paint: rustknight },
  moorking: { w: 112, h: 94, ox: 46, oy: 92, paint: moorking },
  colossus: { w: 136, h: 92, ox: 68, oy: 90, paint: colossus },
  wyrm: { w: 104, h: 102, ox: 50, oy: 100, paint: wyrm },
};

interface Sprite {
  c: HTMLCanvasElement;
  white: HTMLCanvasElement | null;
  ox: number;
  oy: number;
}
const cache = new Map<string, Sprite>();

/** Rings every painted pixel with a 1 px ink outline (4-neighbour). */
function outline(c: HTMLCanvasElement): void {
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data,
    W = c.width,
    H = c.height;
  const solid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) solid[i] = d[i * 4 + 3] > 0 ? 1 : 0;
  const o = [0x0b, 0x09, 0x10];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (solid[i]) continue;
      if ((x > 0 && solid[i - 1]) || (x < W - 1 && solid[i + 1]) || (y > 0 && solid[i - W]) || (y < H - 1 && solid[i + W])) {
        d[i * 4] = o[0];
        d[i * 4 + 1] = o[1];
        d[i * 4 + 2] = o[2];
        d[i * 4 + 3] = 255;
      }
    }
  g.putImageData(img, 0, 0);
}

function spriteOf(kind: string, pose: string, f: number): Sprite | null {
  const key = `${kind}:${pose}:${f}`;
  let s = cache.get(key);
  if (s) return s;
  const spec = SPECS[kind];
  if (!spec) return null;
  const c = document.createElement('canvas');
  c.width = spec.w;
  c.height = spec.h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  spec.paint(new Pen(g, spec.ox, spec.oy), pose, f);
  outline(c);
  s = { c, white: null, ox: spec.ox, oy: spec.oy };
  cache.set(key, s);
  return s;
}

function whiteOf(s: Sprite): HTMLCanvasElement {
  if (s.white) return s.white;
  const c = document.createElement('canvas');
  c.width = s.c.width;
  c.height = s.c.height;
  const g = c.getContext('2d')!;
  g.drawImage(s.c, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = FLASH;
  g.fillRect(0, 0, c.width, c.height);
  s.white = c;
  return c;
}

/**
 * Draws a creature's frame with its feet at screen (x, y): the painted row 0 lands on the pixel row above `y`.
 * `flip` mirrors it to face left; `flash` (s left of a hit flash) lays the white silhouette over it.
 */
export function drawRoadSprite(g: Ink, kind: string, pose: string, f: number, x: number, y: number, flip: boolean, alpha = 1, flash = 0): void {
  const s = spriteOf(kind, pose, f);
  if (!s || alpha <= 0) return;
  const X = Math.round(x),
    Y = Math.round(y) - 1 - s.oy;
  const blit = (img: HTMLCanvasElement, a: number): void => {
    g.globalAlpha = a;
    if (flip) {
      g.save();
      g.translate(X + 1, 0);
      g.scale(-1, 1);
      g.drawImage(img, -s.ox, Y);
      g.restore();
    } else g.drawImage(img, X - s.ox, Y);
  };
  blit(s.c, alpha);
  if (flash > 0) blit(whiteOf(s), Math.min(1, flash * 9) * alpha);
  g.globalAlpha = 1;
}

/** Paints every frame named in `frames` up front, so a fight never stalls on its first pose. */
export function warmRoadSprites(kind: string, frames: Readonly<Record<string, number>>): void {
  for (const [pose, n] of Object.entries(frames)) for (let f = 0; f < n; f++) spriteOf(kind, pose, f);
}

// ── Effects drawn directly ─────────────────────────────────────────────────────

function dot(g: Ink, c: string, x: number, y: number, w = 1, h = 1): void {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** A thrown coal: hot core, ember rim and a short trail behind it. */
export function drawEmber(g: Ink, x: number, y: number, vx: number, vy: number, t: number): void {
  const l = Math.hypot(vx, vy) || 1;
  for (let i = 1; i <= 4; i++) dot(g, i < 3 ? '#e0612f' : '#9c3c1e', x - (vx / l) * i * 2, y - (vy / l) * i * 2, 2, 2);
  dot(g, OUT, x - 3, y - 2, 6, 4);
  dot(g, OUT, x - 2, y - 3, 4, 6);
  dot(g, '#e0612f', x - 2, y - 2, 4, 4);
  dot(g, '#f6b462', x - 2, y - 1, 3, 2);
  dot(g, (t * 12) % 2 < 1 ? '#fde3a0' : '#ffffff', x - 1, y - 1, 1, 1);
}

/** A grave-light: a green sigil flickering on the ground (warn), then a column of ghost-fire (rise). */
export function drawGraveLight(g: Ink, x: number, groundY: number, rising: boolean, k: number, t: number, w: number, h: number): void {
  if (!rising) {
    const a = 0.5 + 0.5 * Math.sin(t * 30);
    g.globalAlpha = 0.5 + a * 0.5;
    dot(g, '#1f6b4a', x - w / 2, groundY - 1, w, 1);
    for (let i = 0; i < 5; i++) dot(g, i % 2 ? '#5fe09a' : '#b8f7d2', x - w / 2 + 1 + i * ((w - 2) / 4), groundY - 2 - ((i + Math.floor(t * 10)) % 3), 1, 1);
    dot(g, '#5fe09a', x - 1, groundY - 3 - Math.floor(k * 4), 2, 2);
    g.globalAlpha = 1;
    return;
  }
  const top = groundY - h * Math.min(1, k * 3);
  for (let yy = Math.floor(top); yy < groundY; yy++) {
    const u = (groundY - yy) / h;
    const ww = Math.max(2, Math.round(w * (1 - u * 0.5) + Math.sin(yy * 0.7 + t * 20) * 1.5));
    dot(g, u > 0.85 ? '#1f6b4a' : '#5fe09a', x - ww / 2, yy, ww, 1);
    if (ww > 6) dot(g, '#b8f7d2', x - ww / 4, yy, ww / 2, 1);
  }
}

/** A falling bone (rain) or the ground mark where one will land (warn). */
export function drawBoneFall(g: Ink, x: number, groundY: number, y: number | null, t: number, w: number): void {
  if (y === null) {
    g.globalAlpha = 0.55 + 0.45 * Math.sin(t * 26);
    dot(g, '#1b1713', x - w / 2, groundY - 2, w, 2);
    dot(g, '#43c487', x - w / 2 + 1, groundY - 1, w - 2, 1);
    g.globalAlpha = 1;
    return;
  }
  dot(g, OUT, x - 3, y - 15, 7, 16);
  dot(g, '#c4b89c', x - 2, y - 14, 5, 14);
  dot(g, '#eee5cf', x - 2, y - 14, 2, 12);
  dot(g, OUT, x - 4, y - 17, 9, 4);
  dot(g, '#c4b89c', x - 3, y - 16, 7, 2);
}

/** Ash heaving where the wyrm swims beneath; `warn` makes it crack and spit embers before a breach. */
export function drawAshMound(g: Ink, x: number, groundY: number, t: number, warn: boolean): void {
  const hump = warn ? 5 + Math.round(Math.abs(Math.sin(t * 18)) * 2) : 3 + Math.round(Math.abs(Math.sin(t * 4)));
  for (let i = -13; i <= 13; i++) {
    const h = Math.max(0, Math.round(hump * (1 - (i * i) / 180)));
    if (h <= 0) continue;
    dot(g, '#2b2624', x + i, groundY - h, 1, h);
    if (h > 1) dot(g, '#4a4340', x + i, groundY - h, 1, 1);
  }
  const n = warn ? 6 : 2;
  for (let i = 0; i < n; i++) {
    const ph = (t * (warn ? 3 : 1.5) + i * 0.37) % 1;
    dot(g, i % 2 ? '#e0742e' : '#f6b462', x - 8 + ((i * 7) % 17), groundY - 2 - ph * (warn ? 14 : 5), 1, 1);
  }
  if (warn) {
    dot(g, '#e0742e', x - 6, groundY - 1, 5, 1);
    dot(g, '#f6b462', x + 2, groundY - 1, 4, 1);
  }
}

/** The wyrm's fire: a widening cone of flame from its jaws. */
export function drawBreath(g: Ink, x: number, y: number, dir: number, reach: number, t: number): void {
  for (let i = 0; i < reach; i += 2) {
    const u = i / reach;
    const hh = 3 + u * 14;
    const jitter = Math.sin(i * 0.9 + t * 40) * 2;
    const c = u < 0.25 ? '#fde3a0' : u < 0.6 ? '#f6b462' : '#e0612f';
    dot(g, c, x + dir * i, y - hh / 2 + jitter, 2, hh);
    if ((i + Math.floor(t * 30)) % 6 === 0) dot(g, '#9c3c1e', x + dir * i, y - hh / 2 - 2 + jitter, 1, 1);
  }
}

// A 3 × 5 pixel font for the bosses' names (only the letters they use, and a space).
const GLYPHS: Record<string, string> = {
  A: '010101111101101',
  B: '110101110101110',
  C: '011100100100011',
  D: '110101101101110',
  E: '111100110100111',
  F: '111100110100100',
  G: '011100101101011',
  H: '101101111101101',
  I: '111010010010111',
  K: '101101110101101',
  L: '100100100100111',
  M: '101111111101101',
  N: '111101101101101',
  O: '010101101101010',
  P: '110101110100100',
  Q: '010101101110011',
  R: '110101110101101',
  S: '011100010001110',
  T: '111010010010010',
  U: '101101101101111',
  V: '101101101101010',
  W: '101101111111101',
  Y: '101101010010010',
  ' ': '000000000000000',
};

/** Width in pixels of `text` in the 3 × 5 font. */
export function textWidth(text: string): number {
  return Math.max(0, text.length * 4 - 1);
}

export function drawTinyText(g: Ink, text: string, x: number, y: number, color: string): void {
  let cx = Math.round(x);
  for (const ch of text) {
    const gl = GLYPHS[ch] ?? GLYPHS[' '];
    for (let i = 0; i < 15; i++) {
      if (gl[i] !== '1') continue;
      dot(g, OUT, cx + (i % 3), y + Math.floor(i / 3) + 1, 1, 1);
    }
    for (let i = 0; i < 15; i++) if (gl[i] === '1') dot(g, color, cx + (i % 3), y + Math.floor(i / 3), 1, 1);
    cx += 4;
  }
}

/** A boss's own bar over its head: its name, and a bar that burns ember-red, then crimson in its second phase. */
export function drawBossBar(g: Ink, cx: number, top: number, frac: number, name: string, phase2: boolean): void {
  const w = 60;
  const x = Math.round(cx - w / 2),
    y = Math.round(top);
  const tw = textWidth(name);
  drawTinyText(g, name, Math.round(cx - tw / 2), y - 7, phase2 ? '#f6b462' : '#e8dcc0');
  dot(g, OUT, x - 1, y - 1, w + 2, 5);
  dot(g, '#2a1a1a', x, y, w, 3);
  const fw = Math.max(0, Math.round(w * Math.max(0, Math.min(1, frac))));
  dot(g, phase2 ? '#8c1f22' : '#9c3c1e', x, y, fw, 3);
  dot(g, phase2 ? '#d8454a' : '#e0742e', x, y, fw, 1);
  dot(g, '#e8dcc0', x + Math.round(w / 2), y - 1, 1, 1);
}
