/**
 * Sorenna, Keeper of the Stopped Sky (T-111, sculpted anew in T-172): a queen of porcelain and gilt who stopped the
 * dial at the hour she could not bear to pass. The dial stands behind her head, its hour hand is in her hand, and the
 * night she kept is the inside of her gown.
 *
 * One row, SORENNA_FRAMES columns: standing ×4, drifting ×4, cut raised, cut, arms lifted, arms lifted (bright),
 * gathering, falling, down.
 */
import { hex, Pixmap } from '../lib/pixmap.ts';
import { Figure, mat, turn, type Pt } from '../lib/figure.ts';
import { along, p3, rig, type Build, type Stance } from './rig.ts';

export const SORENNA_W = 128;
export const SORENNA_H = 112;
export const SORENNA_FEET = 104;
export const SORENNA_FRAMES = 15;

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const GILT = mat('metal', '#221322 #4f2c2e #8b5732 #c98f45 #f3cd74 #fff7cc');
const GOWN = mat('cloth', '#0c0a26 #181540 #2a2566 #463d90 #7264bd #a99ce0');
const SKYIN = mat('cloth', '#070619 #0d0b2a #17133f #241d58');
const SILK = mat('cloth', '#1e0f38 #3c1f62 #643891 #9661bd #c99ae0');
const HAIR = mat('cloth', '#0a0820 #161238 #2a2359 #463f88 #7c78c4');
const CHINA = mat('flesh', '#5a4568 #97809c #cdb9c4 #f0e4e2 #fffaf2');
const EDGE = mat('metal', '#33506e #6f9cb8 #b5dcea #eefaff #ffffff');
const WHITE = hex('#ffffff'),
  CYAN = hex('#6fe3ff'),
  ROSE = hex('#ff8fc7'),
  GOLDEN = hex('#ffe08a'),
  DARK = hex('#120d2a');
const QUEEN: Build = { hw: 4.7, spine: 13, arm: [8.6, 9], leg: [6, 6], neck: 6.4 };

const h01 = (n: number): number => {
  const v = S(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
function star(f: Figure, x: number, y: number, r: number, c = GOLDEN): void {
  for (let i = 1; i <= r; i++) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) f.spot(x + dx, y + dy, i > r * 0.55 ? c : WHITE);
  f.spot(x, y, WHITE);
}

interface Queen extends Stance {
  /** The hour hand: its angle from the near hand, or nothing. */
  hand?: number;
  /** The gown's spread, and the light in her hands: 0 none, 1 gold, 2 blazing, 3 rose. */
  wide?: number;
  light: number;
  /** Eyes open: only at the end. */
  open?: boolean;
  dial?: number;
}

function sorenna(p: Queen): Pixmap {
  const f = new Figure(SORENNA_W, SORENNA_H, SORENNA_W / 2, SORENNA_FEET - 1),
    j = rig(QUEEN, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1,
    wd = p.wide ?? 0,
    [hx, hy] = p.hip;
  const x = Math.round(j.head[0]),
    y = Math.round(j.head[1]);
  // The dial: two hoops, twelve marks, and it does not move.
  const [dx, dy] = [x - 1 - fl * 2, y - 1];
  const R = 17;
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12 + (p.dial ?? 0),
      long = i % 3 === 0;
    f.limb([[dx + C(a) * R, dy + S(a) * R, long ? 1.5 : 0.9], [dx + C(a) * (R + (long ? 7 : 4)), dy + S(a) * (R + (long ? 7 : 4)), 0.35]], GILT, { bias: 0.3 });
  }
  const hoop = (r: number, th: number, bias: number): void =>
    f.one(() => {
      for (let i = 0; i < 90; i++) f.ball(dx + C((i / 90) * TAU) * r, dy + S((i / 90) * TAU) * r, th, th, GILT, { bias });
    });
  hoop(R, 1.7, 0);
  for (let i = 0; i < 90; i++) f.spot(dx + C((i / 90) * TAU) * (R - 3.4), dy + S((i / 90) * TAU) * (R - 3.4), i % 15 < 8 ? hex('#2f86c8') : hex('#1a3f78'));
  hoop(R - 6, 0.8, -0.8);
  for (let i = 0; i < 24; i++) f.dot(dx + C((i / 24) * TAU) * R, dy + S((i / 24) * TAU) * R, GILT, i % 2 ? 5 : 1);
  // Hair: a river of night down her back, stars caught in it.
  for (let i = 0; i < 6; i++) {
    const o = i * 1.4,
      s = S(w + i * 0.8) * 1.6;
    f.limb([[x - 2 - i * 0.5, y - 2 + i, 3.4], [x - 6 - o - fl * 6, y + 9, 3.2], [x - 8 - o - fl * 14 + s, Math.min(-4, y + 22 + i * 1.4), 2.4], [x - 11 - o - fl * 22 + s * 1.6, Math.min(-2, y + 34 + i * 2.4), 0.5]], HAIR, { smooth: true, bias: i % 2 ? 0.6 : -0.4 });
  }
  for (let i = 0; i < 9; i++) f.spot(x - 7 - h01(i + 5) * 7 - fl * 12 * h01(i + 5), y + 6 + h01(i + 30) * 24, i % 3 ? hex('#8f9be0') : WHITE, true);
  // Far arm.
  const sleeve = (sh: Pt, el: Pt, ha: Pt, far: boolean): void => {
    f.shade = far ? -1 : 0;
    // A split sleeve that falls to the knee, the sky for a lining.
    f.cloth([along(sh, el, 0.6), [along(sh, el, 0.8)[0] - 2 - fl * 6, along(sh, el, 0.8)[1] + 12]], [along(el, ha, 0.45), [along(el, ha, 0.3)[0] - fl * 7 + S(w + 1) * 0.8, along(el, ha, 0.3)[1] + 16]], far ? SKYIN : SILK, { folds: 1.4, phase: w * 0.5, torn: 0.25, seed: far ? 2 : 6, trim: GILT, deep: 0.9 });
    f.limb([p3(sh, 2.5), p3(el, 2)], SILK, { bias: 0.2 });
    f.limb([p3(el, 1.9), p3(along(el, ha, 0.85), 1.4)], CHINA);
    f.wire([along(el, ha, 0.62), [along(el, ha, 0.62)[0], along(el, ha, 0.62)[1] + 2]], GILT, 4);
    f.ball(ha[0], ha[1], 1.5, 1.4, CHINA, { bias: 0.5 });
    f.shade = 0;
  };
  sleeve(j.shF, j.elF, j.haF, true);
  // The underskirt is the sky itself; at its hem it is still evening.
  const L: Pt[] = [b(-0.7, 0.05), [hx - 8 - wd - fl * 5, hy + 11], [hx - 15 - wd * 2 - fl * 14, -0.6]],
    Q: Pt[] = [b(0.8, 0.05), [hx + 7 + wd - fl * 3, hy + 11], [hx + 13 + wd * 2 - fl * 8, -0.6]];
  f.cloth(L, Q, SKYIN, { folds: 3.4, phase: w * 0.4, seed: 5 });
  // The light lies along the folds: high on each ridge, gone in each valley, so the hem breaks up as cloth does.
  const evening = ['#f7c27e', '#ee9a7a', '#d9747f', '#b75a92', '#8f489a', '#693f98', '#4b378a', '#352c74'].map(hex);
  for (let i = -34; i < 34; i++) {
    const ridge = S(i * 0.92 + w * 0.4) * 1.5 + S(i * 0.37 + 1) * 0.8;
    for (let r = 0; r < 8; r++) {
      const k = Math.round(r + 1.4 - ridge);
      if (k < 0 || k > 7 || !f.has(hx + i, -1 - r) || (k > 5 && (i + r) % 2)) continue;
      f.spot(hx + i, -1 - r, ridge < -1.1 && r < 2 ? hex('#2a1f5c') : evening[k]!, true);
    }
  }
  for (let i = 0; i < 22; i++) f.spot(hx - 11 - fl * 6 + h01(i + 70) * 22, hy + 5 + h01(i + 100) * 14, i % 4 ? hex('#8f9be0') : WHITE, true);
  // Overskirt in two panels, trimmed in gilt, drawn back like a curtain.
  f.cloth([b(-0.8, 0.12), [hx - 9 - wd - fl * 5, hy + 10], [hx - 17 - wd * 2 - fl * 16, -3]], [b(-0.1, 0.08), [hx - 2 - wd * 0.4 - fl * 4, hy + 10], [hx - 8 - wd * 1.4 - fl * 12, -3]], GOWN, { folds: 2.2, phase: w * 0.4 + 1, seed: 8, trim: GILT, trimRows: 2, deep: 0.95, torn: 0.12, bias: 0.3 });
  f.cloth([b(0.3, 0.08), [hx + 3 + wd * 0.4 - fl * 3, hy + 10], [hx + 8 + wd * 1.4 - fl * 8, -3]], [b(0.9, 0.12), [hx + 8 + wd - fl * 3, hy + 10], [hx + 14 + wd * 2 - fl * 8, -3]], GOWN, { folds: 1.6, phase: w * 0.4 + 3, seed: 3, trim: GILT, trimRows: 2, deep: 0.9, torn: 0.12, bias: -0.5 });
  // Bodice: silk laced over a gilt cage, one slow star at the breast.
  f.poly([b(-0.84, 0.94), b(0.86, 0.96), b(0.96, 0.72), b(0.62, 0.14), b(0.1, -0.06), b(-0.62, 0.14), b(-0.94, 0.7)], SILK, { round: 2.6, bias: -0.2 });
  for (const q of [-0.5, 0.02, 0.5]) f.wire([b(q, 0.82), b(q * 0.7 + 0.04, 0.2)], GILT, q === 0.02 ? 4 : 2);
  f.wire([b(-0.72, 0.18), b(0.08, 0.02), b(0.74, 0.18)], GILT, 4);
  f.wire([b(-0.74, 0.1), b(0.08, -0.06), b(0.76, 0.1)], GILT, 2);
  const [sx, sy] = b(0.12, 0.62);
  star(f, Math.round(sx), Math.round(sy), 1, CYAN);
  f.glow(sx, sy, 5, CYAN, 0.3);
  // Neck, collar of rays.
  f.limb([p3(b(0.06, 0.96), 1.7), [x - 0.4, y + 4, 1.6]], CHINA, { bias: -0.8 });
  for (const [a, l] of [[-0.9, 5.4], [-0.45, 4], [0.06, 3.2], [0.55, 4], [0.98, 5.2]] as const) f.limb([p3(b(a * 0.8, 0.96), 0.9), [b(a, 0.96)[0] + a * l * 0.5, b(a, 0.96)[1] - l * 0.7, 0.35]], GILT, { bias: 0.5 });
  // The face: porcelain, mended with gold where it cracked.
  f.stamp(['...2333...', '..123444..', '.1h344444.', '.hh344443.', '.hh3eee3e.', '.hh344434.', '.hh234443.', '..h23mm3..', '...2333...', '....12....'], x - 5, y - 5, {
    1: [CHINA, 0], 2: [CHINA, 1], 3: [CHINA, 2], 4: [CHINA, 3], h: [HAIR, 1], e: p.open ? CYAN : DARK, m: hex('#b0567e'),
  });
  if (!p.open) {
    f.dot(x - 1, y - 0.4, CHINA, 1);
    f.dot(x + 3, y - 0.4, CHINA, 1);
  }
  f.wire([[x + 1, y + 0.4], [x + 1, y + 2]], GILT, 4);
  f.dot(x + 2, y + 3, GILT, 4);
  f.dot(x, y - 3, GILT, 4);
  // Hair over the brow, parted, and one lock forward.
  f.limb([[x + 1, y - 6, 1.6], [x - 3, y - 5.4, 2.6], [x - 5, y - 1, 2.4], [x - 5.6, y + 5, 1.6], [x - 6 - fl * 3, y + 12, 0.6]], HAIR, { smooth: true, bias: 0.4 });
  f.limb([[x + 1, y - 6, 1.4], [x + 4, y - 5, 1.3], [x + 5.4, y - 1.4, 0.8], [x + 5.6 - fl * 2, y + 5, 0.4]], HAIR, { smooth: true });
  // The crown: the dial's own spokes, bent upright.
  for (const [a, h] of [[-4.6, 5], [-2.6, 8], [-0.2, 11.4], [2.2, 8.6], [4.2, 5.4]] as const) {
    f.limb([[x + a, y - 6, 1.2], [x + a * 1.25, y - 6 - h, 0.4]], GILT, { bias: 0.6 });
    f.dot(x + a * 1.25, y - 6.6 - h, GILT, 5);
  }
  f.limb([[x - 5, y - 5.4, 0.9], [x, y - 6.8, 1.1], [x + 4.8, y - 5.2, 0.9]], GILT, { smooth: true, bias: 0.6 });
  f.spot(x, y - 7, CYAN);
  // The hour hand: a shaft of gilt with the crescent moon for a blade.
  const hour = (): void => {
    if (p.hand === undefined) return;
    const q = (a: number, c: number): Pt => turn([j.haN[0] + a, j.haN[1] + c], p.hand!, j.haN);
    f.limb([p3(q(-13, 0), 0.5), p3(q(0, 0), 0.9), p3(q(17, 0), 0.8)], GILT, { bias: 0.4 });
    f.ball(...q(-13.6, 0), 1.3, 1.3, GILT);
    f.ball(...q(15.4, 0), 2.4, 2.4, GILT);
    f.spot(...q(15.4, 0), CYAN);
    // Blade: outer arc and inner arc of a crescent opening back along the shaft.
    const pts: Pt[] = [];
    for (let i = 0; i <= 18; i++) pts.push(q(16 + C(-1.95 + (i / 18) * 3.9) * 11.6, S(-1.95 + (i / 18) * 3.9) * 12.6));
    for (let i = 18; i >= 0; i--) pts.push(q(13.2 + C(-1.75 + (i / 18) * 3.5) * 10, S(-1.75 + (i / 18) * 3.5) * 10.4));
    f.poly(pts, EDGE, { round: 1.6, bias: 0.3 });
    f.wire(Array.from({ length: 13 }, (_, i) => q(16 + C(-1.6 + (i / 12) * 3.2) * 11, S(-1.6 + (i / 12) * 3.2) * 12)), EDGE, 4);
    f.glow(...q(24, 0), 12, CYAN, 0.22);
  };
  hour();
  sleeve(j.shN, j.elN, j.haN, false);
  if (p.light) {
    for (const h of [j.haF, j.haN]) {
      const c = p.light === 3 ? ROSE : GOLDEN;
      if (p.hand === undefined) star(f, Math.round(h[0]), Math.round(h[1] - 4), p.light === 2 ? 6 : 3, c);
      f.glow(h[0], h[1] - 2, p.light === 2 ? 12 : 8, c, 0.35);
    }
    if (p.light === 2) f.glow(dx, dy, R + 8, GOLDEN, 0.28);
  }
  return f.finish();
}

export function paintSorenna(): Pixmap {
  const base: Queen = { hip: [-1, -27], lean: 0.02, nod: [0.4, 0], near: [0, 0, 0], far: [0, 0, 0], handN: [13, -28], handF: [11, -34], hand: -1.18, light: 0 };
  const frames: Pixmap[] = [
    ...Array.from({ length: 4 }, (_, i) => {
      const s = S((i / 4) * TAU);
      return sorenna({ ...base, hip: [-1, -27 + s * 0.4], nod: [0.4, s * 0.5], handN: [13, -28 + s * 0.6], wave: (i / 4) * TAU, flow: 0.12 });
    }),
    ...Array.from({ length: 4 }, (_, i) => sorenna({ ...base, hip: [1, -27], lean: 0.16, nod: [1.4, 0.4], handN: [14, -26], hand: -0.95, wave: (i / 4) * TAU, flow: 0.75 })),
    sorenna({ ...base, hip: [-3, -27], lean: -0.2, nod: [0.6, 0.2], handN: [-11, -47], handF: [9, -40], bendN: -1, hand: -2.3, wave: 1, flow: -0.1 }),
    sorenna({ ...base, hip: [4, -25.4], lean: 0.42, nod: [2.4, 1], handN: [17, -27], handF: [-3, -27], hand: 0.3, wave: 3, flow: 1.3 }),
    sorenna({ ...base, hip: [-1, -27.6], lean: -0.04, nod: [0.2, -0.8], handN: [-15, -50], handF: [17, -51], bendN: -1, bendF: 1, hand: undefined, light: 1, wave: 2, wide: 1, flow: 0 }),
    sorenna({ ...base, hip: [-1, -28], lean: -0.04, nod: [0.2, -1.2], handN: [-16, -53], handF: [18, -54], bendN: -1, bendF: 1, hand: undefined, light: 2, wave: 3.4, wide: 2.4, flow: 0 }),
    sorenna({ ...base, hip: [-1, -26], lean: 0.12, nod: [1, 1.6], handN: [2, -36], handF: [8, -37], hand: undefined, light: 3, wave: 4, wide: -1, flow: 0 }),
    sorenna({ ...base, hip: [-1, -27], lean: 0.2, nod: [1.4, 1.4], handN: [7, -22], handF: [9, -25], hand: Math.PI / 2, light: 0, wave: 5, wide: 1.4, flow: -0.5 }),
    sorenna({ ...base, hip: [-4, -14.6], lean: 0.56, nod: [2.6, 2.6], handN: [11, -8], handF: [14, -10], hand: 0.12, light: 0, open: true, wave: 0.6, wide: 3, flow: 0.1, dial: 0.16 }),
  ];
  if (frames.length !== SORENNA_FRAMES) throw new Error(`Sorenna: ${frames.length} frames`);
  const sheet = new Pixmap(SORENNA_W * SORENNA_FRAMES, SORENNA_H);
  frames.forEach((img, i) => sheet.blit(img, i * SORENNA_W, 0));
  return sheet;
}
