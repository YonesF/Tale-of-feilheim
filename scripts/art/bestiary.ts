/**
 * The crypt's own creatures (T-172): the Restless Skeleton, the Cursed Crow and the Forgotten Guardian, sculpted on
 * `rig.ts`. Sprites stand on their bottom centre; each weapon still ends where its attack box does (tests measure it).
 */
import { hex, type Pixmap } from '../lib/pixmap.ts';
import { Figure, mat, turn, type Pt } from '../lib/figure.ts';
import { RUN_FRAMES } from '../../src/game/world/gait.ts';
import { between, along, p3, rig, step, sword, type Build, type Bones, type Stance } from './rig.ts';

const S = Math.sin,
  C = Math.cos,
  TAU = Math.PI * 2;
const DARK = hex('#0a0810');

// ── Restless Skeleton ────────────────────────────────────────────────────────
const BONE = mat('bone', '#2c2229 #5b4a48 #8f7c6a #bfae90 #e2d6b8 #f8f0da');
const OLD = mat('bone', '#251d25 #463a3e #6e5f58 #94846f #b9a98a');
const RUST = mat('metal', '#17101a #33201f #573428 #7d4c34 #a3714c #cda677', undefined, '#8a4a28');
const IRON = mat('metal', '#16161f #30323f #525665 #7d828e #b2b4b4 #e8e4d8', undefined, '#7a4a34');
const RAGS = mat('cloth', '#1f0c13 #45151c #702628 #96403a');
const WOOD = mat('leather', '#1a1114 #36231d #57392a #7b563c');
const RED = hex('#ff4b37');
const REDDER = hex('#a11f2b');

const SKELETON: Build = { hw: 4, spine: 8, arm: [5.2, 5.4], leg: [5.6, 5.8], neck: 3.6 };
interface Skel extends Stance {
  blade: number;
  jaw?: number;
  /** The skull has left the neck. */
  loose?: Pt;
}

function skull(f: Figure, x: number, y: number, jaw: number, lit = true): void {
  x = Math.round(x);
  y = Math.round(y);
  f.stamp(['...3443..', '..344554.', '.23445555', '.2344kk4k', '.234kRk3R', '..2334k43', '...2k3k3.'], x - 4, y - 4, {
    2: [BONE, 2], 3: [BONE, 3], 4: [BONE, 4], 5: [BONE, 5], k: DARK, R: lit ? RED : DARK,
  });
  f.stamp(['..1k2k2k', '..12332.'], x - 3, y + 3 + jaw, { 1: [BONE, 1], 2: [BONE, 2], 3: [BONE, 3], k: DARK });
  // A split pot helm, rusted through at the brow.
  f.stamp(['...233...', '..134432.', '.1234k431', 'ab1122bab'], x - 4, y - 6, { 1: [IRON, 1], 2: [IRON, 2], 3: [IRON, 3], 4: [IRON, 4], a: [RUST, 1], b: [RUST, 2], k: DARK });
  if (lit) f.glow(x + 2, y + 0.5, 2.4, REDDER, 0.22);
}

function skeleton(p: Skel): Pixmap {
  const f = new Figure(48, 36, 24, 35);
  const j = rig(SKELETON, p),
    b = j.b,
    w = p.wave ?? 0;
  const bone = (a: Pt, c: Pt, r: number, m = BONE): void => f.one(() => {
    f.limb([p3(a, r + 0.35), p3(along(a, c, 0.3), r), p3(along(a, c, 0.75), r), p3(c, r + 0.3)], m);
  });
  const leg = (h: Pt, k: Pt, a: Pt, t: number, m: typeof BONE): void => {
    bone(h, k, 0.85, m);
    bone(k, a, 0.75, m);
    f.limb([p3(a, 0.9), p3(turn([a[0] + 2.8, a[1] + 1], t, a), 0.7)], m);
    f.ball(k[0], k[1], 1.25, 1.2, m, { bias: 0.4 });
  };
  // The far side: a shield arm with half a shield left on it.
  f.shade = -0.8;
  bone(j.shF, j.elF, 0.75, OLD);
  bone(j.elF, j.haF, 0.7, OLD);
  leg(j.hiF, j.knF, j.anF, p.far[2], OLD);
  f.shade = 0;
  leg(j.hiN, j.knN, j.anN, p.near[2], BONE);
  // Rags round the hips and a strip down the thigh.
  f.cloth([b(-0.7, 0.16), [b(-0.8, -0.4)[0] - (p.flow ?? 0) * 2, b(-0.8, -0.44)[1]]], [b(0.78, 0.16), b(0.7, -0.3)], RAGS, { folds: 1.6, phase: w, torn: 0.9, seed: 3 });
  f.limb([p3(b(-0.62, 0.12), 1), p3(b(0.62, 0.1), 0.95)], BONE, { bias: -0.4 });
  // Spine and the caved chest: ribs over the dark.
  f.limb([p3(b(-0.35, 0.1), 0.8), p3(b(-0.5, 0.5), 0.8), p3(b(-0.2, 1.02), 0.8)], OLD, { smooth: true });
  f.poly([b(-0.72, 0.98), b(0.92, 1), b(1.02, 0.6), b(0.66, 0.3), b(-0.5, 0.3)], mat('flat', ['#1a111b']), { round: 0 });
  for (const [y, l, r, t] of [[0.92, -0.7, 0.86, 4], [0.68, -0.6, 0.96, 4], [0.44, -0.5, 0.86, 3]] as const) f.wire([b(l, y), b(0.3, y + 0.02), b(r, y - 0.04)], BONE, t);
  f.wire([b(0.62, 0.9), b(0.56, 0.44)], BONE, 3);
  // A rotten scarf: the same crimson as the wanderer's.
  f.limb([p3(b(-0.7, 1), 1), p3(b(0.1, 0.96), 1.15), p3(b(0.74, 1.02), 0.95)], RAGS, { bias: 0.4 });
  f.limb([p3(b(-0.7, 0.98), 1), p3([b(-1.3, 0.7)[0] - (p.flow ?? 0) * 3, b(-1.3, 0.7)[1]], 0.85), p3([b(-1.5, 0.3)[0] - (p.flow ?? 0) * 5, b(-1.5, 0.36)[1] + S(w) * 1.2], 0.6)], RAGS, { smooth: true });
  // Half a round shield on the far arm.
  f.ball(j.haF[0], j.haF[1], 3.6, 4, WOOD, { keep: (x, y) => x + y * 0.5 < j.haF[0] + j.haF[1] * 0.5 + 1.6 });
  f.dot(j.haF[0] - 0.5, j.haF[1], RUST, 5);
  f.carve([[j.haF[0] - 1.6, j.haF[1] - 4], [j.haF[0] - 1.8, j.haF[1] + 4]], -1);
  if (p.loose) skull(f, p.loose[0], p.loose[1], 0.6);
  else skull(f, j.head[0], j.head[1], p.jaw ?? 0);
  // The near arm, under one rusted lame, and the notched sword.
  sword(f, j.haN, p.blade, 12.4, 1.15, IRON, RUST, { notch: 1, guard: 1.8, grip: 1.6 });
  bone(j.shN, j.elN, 0.85);
  bone(j.elN, j.haN, 0.8);
  f.ball(j.haN[0], j.haN[1], 1.15, 1.1, BONE, { bias: 0.4 });
  f.ball(j.shN[0] - 0.6, j.shN[1] - 0.3, 2, 1.7, RUST, { bias: -0.6 });
  f.carve([[j.shN[0] - 2, j.shN[1] + 0.8], [j.shN[0] + 1.6, j.shN[1] + 1]], -1.2);
  return f.finish();
}

function bonePile(k: number): Pixmap {
  const f = new Figure(48, 36, 24, 35);
  // k: 0 the heap settled, 1 stirring as it rises or falls.
  const up = k * 3;
  f.cloth([[-9, -2.6 - up], [-11, -0.3]], [[1, -3.6 - up], [2, -0.3]], RAGS, { folds: 2.4, torn: 0.5, seed: 4 });
  for (const [x0, y0, x1, y1, m] of [[-10, -1, -2, -2.4, OLD], [-4, -0.8, 6, -1.8, OLD], [-7, -3 - up, 1, -1.2, BONE], [2, -0.9, 11, -1.6, BONE]] as const) f.one(() => {
    f.limb([[x0, y0, 1.05], [(x0 + x1) / 2, (y0 + y1) / 2, 0.7], [x1, y1, 1.05]], m);
  });
  for (let i = 0; i < 3; i++) f.limb([[-3.4 + i * 2, -1.2, 0.5], [-3 + i * 2, -4.4 - up, 0.55], [-0.8 + i * 2, -5 - up, 0.5]], BONE, { smooth: true });
  sword(f, [4, -1.4 - up * 0.4], -0.06, 13, 1.1, IRON, RUST, { notch: 1, guard: 1.8, grip: 1.6 });
  f.ball(-7.4, -2, 2.6, 1.9, RUST);
  skull(f, 4, -5.6 - up, 0, k > 0);
  return f.finish();
}

export function skeletonFrames(): Record<string, Pixmap[]> {
  const base: Skel = { hip: [-1, -11], lean: 0.24, nod: [0.6, 0], near: [-3.6, 0, 0], far: [3, 0, 0], handN: [3, -11], handF: [6, -13], blade: 0.72 };
  const idle = Array.from({ length: 4 }, (_, i) => {
    const s = S((i / 4) * TAU);
    return skeleton({ ...base, hip: [-1, -11 + s * 0.3], nod: [0.6, s * 0.6], handN: [3.2, -11 + s * 0.5], handF: [6, -13 + s * 0.6], jaw: i === 1 ? 1 : 0, wave: (i / 4) * TAU });
  });
  const walk = Array.from({ length: 8 }, (_, i) => {
    const u = i / 8,
      s = S(u * TAU);
    return skeleton({ ...base, hip: [-0.6 + C(u * TAU * 2) * 0.3, -10.8 + C(u * TAU * 2) * 0.7], lean: 0.3 + s * 0.05, nod: [1 + s * 0.5, C(u * TAU * 2) * 0.6], near: step(u, 4.6, 3), far: step(u + 0.5, 4.6, 3), handN: [2.6 - s * 1.6, -10.8], handF: [6 + s, -13], blade: 0.78 - s * 0.12, wave: u * TAU, flow: 0.35 });
  });
  const UP: Skel = { ...base, hip: [-2.2, -10.4], lean: -0.12, nod: [0.6, 0.2], near: [-5.4, 0, 0], far: [3.2, 0, -0.1], handN: [-3.4, -25], bendN: -1, blade: -2.1, handF: [6, -15.4], jaw: 2, flow: 0.2 };
const windup = [skeleton(UP)];
  const CUT: Skel = { ...base, hip: [1, -9.2], lean: 0.6, nod: [1.4, 0.8], near: [-6.4, 0, 0.35], far: [5.6, 0, 0], handN: [4.6, -13.8], blade: 0.1, handF: [-0.4, -9.4], jaw: 2, flow: 1 };
const LOW: Skel = { ...base, hip: [-1.6, -10.6], lean: -0.34, nod: [-1.8, 0.2], near: [-4.4, 0, 0], far: [3.8, -1.2, -0.4], handN: [-6.4, -17], bendN: -1, blade: -2.6, handF: [6.4, -19], jaw: 2, flow: 0.5 };
const strike = [
    skeleton(CUT),
    skeleton({ ...base, hip: [0.6, -9.4], lean: 0.62, nod: [1.2, 1.4], near: [-6, 0, 0.35], far: [5.4, 0, 0], handN: [5.6, -7.6], blade: 0.6, handF: [0, -9], jaw: 1, flow: 0.5 }),
  ];
  const REEL: Skel = { ...base, hip: [-1.6, -10.4], lean: -0.3, near: [-4.4, 0, 0], far: [3.8, 0, 0], handN: [-6, -13], bendN: -1, blade: 2.2, handF: [6, -17], loose: [-3, -26.4] };
const hurt = [skeleton(LOW)];
  const death = [
    skeleton(REEL),
    skeleton({ ...base, hip: [-1.6, -5.4], lean: 0.2, near: [-7, 0, 0.8], far: [4, 0, 0], handN: [2, -4], blade: 0.3, handF: [6, -5], loose: [1.6, -16.6] }),
    bonePile(0),
  ];
  // Between the keys: the lift, the gathering before the blow, the blade on its way, and getting up again.
  const lift = [skeleton(between<Skel>(base, UP, 0.55, { handN: [-1, -18.6], blade: -1.2 }))],
    coil = [skeleton(between<Skel>(base, UP, 1.14, { jaw: 2, wave: 1.4 }))],
    swing = [skeleton(between<Skel>(UP, CUT, 0.5, { handN: [5.6, -23], bendN: 1, blade: -0.86 }))],
    rise = [skeleton(between<Skel>(LOW, base, 0.55))],
    flinch = [skeleton(between<Skel>(REEL, base, 0.5))];
  return { idle, walk, windup, strike, hurt, death, lift, coil, swing, rise, flinch };
}

// ── Cursed Crow ──────────────────────────────────────────────────────────────
const FEATHER = mat('cloth', '#0b0a13 #171626 #282640 #434063 #6d6a92', '#07060c');
const SHEEN = mat('cloth', '#100b1c #241a3c #3d2c60 #5f4a8a #8f7fc0', '#07060c');
const BEAK = mat('bone', '#2a2024 #665648 #a8926c #e0cc9c');

/** Rows a flying frame keeps under the crow's feet line for the down-stroke; `Crow.draw` lowers it by as many. */
export const CROW_PAD = 5;

function crowHead(f: Figure, x: number, y: number, open = 0, eye = RED): void {
  f.ball(x, y, 2.5, 2.2, FEATHER);
  f.poly([[x + 1.6, y - 0.9], [x + 5.8, y + 0.9 - open], [x + 1.8, y + 0.7]], BEAK, { round: 1, bias: 0.6 });
  if (open) f.poly([[x + 1.4, y + 0.6], [x + 4.6, y + 1.8 + open], [x + 1.2, y + 1.6]], BEAK, { round: 1, bias: -0.6 });
  f.spot(x + 0.8, y - 0.6, eye);
  f.wire([[x - 1.6, y - 2], [x - 3.4, y - 2.8]], FEATHER, 2);
  if (eye === RED) f.glow(x + 0.8, y - 0.6, 2, REDDER, 0.22);
}

function wing(f: Figure, [x, y]: Pt, up: number, far: boolean): void {
  // `up` 1 raised, −1 beaten down; five primaries fan from the wrist.
  const m = far ? FEATHER : SHEEN;
  const wrist: Pt = [x - 1 + (far ? 2 : 0), y - up * 5.4];
  for (let i = 4; i >= 0; i--) {
    const a = -up * 1.25 + Math.PI - (i - 1) * 0.3 * (up >= 0 ? 1 : -1) * (Math.abs(up) + 0.35);
    const l = 8.4 - i * 0.9;
    const tip: Pt = [wrist[0] + C(a) * l, wrist[1] + S(a) * l * (up >= 0 ? 1 : 1)];
    f.poly([along(wrist, [x + 1, y], i / 5), [tip[0], tip[1] - 0.6], [tip[0] + 0.4, tip[1] + 0.9], along(wrist, [x + 2, y + 1], (i + 1.6) / 5)], i % 2 ? m : FEATHER, { round: 1, bias: far ? -0.8 : 0.4 - i * 0.12 });
  }
  f.limb([[x + 2, y, 1.4], [wrist[0], wrist[1], 1]], m, { bias: far ? -0.6 : 0.8 });
}

/** At rest, looking one way and the other. */
export function perchedCrow(eye = RED): Pixmap[] {
  const perch = (look: number, dip: number): Pixmap => {
    const f = new Figure(24, 18, 12, 17);
    f.poly([[-3.4, -4.6], [-7.6, -0.6], [-5.6, -0.2], [-1.4, -3]], FEATHER, { round: 1.2 });
    f.wire([[-0.6, -2.6], [-0.8, -0.6]], BEAK, 1);
    f.wire([[1.4, -2.6], [1.2, -0.6]], BEAK, 2);
    f.wire([[0.6, -0.4], [2.6, -0.4]], BEAK, 2);
    f.limb([[-2.4, -5, 2.3], [0.4, -6 + dip, 2.9], [2, -8.4 + dip, 2]], FEATHER, { smooth: true });
    f.poly([[1.6, -8 + dip], [-2.6, -7.8], [-6.2, -2.8], [-1, -3.4]], SHEEN, { round: 1.6, bias: 0.4 });
    f.carve([[0, -7], [-4.6, -3.4]], -1.2);
    f.carve([[0.6, -5.6], [-3, -3.2]], -1);
    if (look > 0) crowHead(f, 3, -11 + dip, 0, eye);
    else {
      f.ball(1.6, -11, 2.5, 2.2, FEATHER);
      f.poly([[0, -11.8], [-4, -10.2], [0.2, -10.2]], BEAK, { round: 1 });
      f.spot(0.6, -11.6, eye);
    }
    return f.finish();
  };
  return [perch(1, 0), perch(-1, 0)];
}

export function crowFrames(): Record<string, Pixmap[]> {
  const fly = (up: number, bob: number, o: { tilt?: number; open?: number } = {}): Pixmap => {
    const f = new Figure(32, 28, 16, 27 - CROW_PAD);
    const t = o.tilt ?? 0,
      q = (x: number, y: number): Pt => turn([x, y + bob], t, [0, -6]);
    wing(f, q(0.6, -6.6), up, true);
    f.poly([q(-4, -6.4), q(-9.4, -7), q(-10, -5.4), q(-9, -4.2), q(-3.6, -4.4)], FEATHER, { round: 1.4 });
    f.carve([q(-9, -5.6), q(-5, -5.4)], -1);
    f.limb([p3(q(-4, -5.6), 1.6), p3(q(-0.6, -5.2), 2.7), p3(q(3.4, -6.4), 2)], FEATHER, { smooth: true });
    f.wire([q(-0.6, -2.8), q(-2.4, -1.6)], BEAK, 1);
    crowHead(f, ...q(5.4, -7.2), o.open ?? 0);
    wing(f, q(-0.4, -6.4), up, false);
    return f.finish();
  };
  const dive = (): Pixmap => {
    const f = new Figure(32, 28, 16, 27 - CROW_PAD);
    for (let i = 0; i < 4; i++) f.poly([[2, -7.4 + i * 0.7], [-10 + i * 1.6, -11 + i * 1.6], [-8.4 + i, -8.6 + i * 1.4], [1, -4.6]], i % 2 ? SHEEN : FEATHER, { round: 1, bias: 0.8 - i * 0.4 });
    f.limb([[-5, -6.8, 1.4], [0.4, -5.4, 2.5], [4, -4.6, 1.9]], FEATHER, { smooth: true });
    f.wire([[1.4, -3], [4.6, -0.6]], BEAK, 2);
    f.wire([[0, -3], [2.6, -0.4]], BEAK, 1);
    crowHead(f, 6.6, -4, 1);
    return f.finish();
  };
  return { fly: [fly(1, 0.6), fly(0.45, 0), fly(-0.75, -1), fly(-0.1, -0.4)], dive: [dive()], hurt: [fly(-0.5, 0, { tilt: -0.7, open: 1.4 })], perch: perchedCrow() };
}

// ── The Forgotten Guardian ───────────────────────────────────────────────────
const PLATE = mat('metal', '#0b0c14 #151722 #232635 #373b4d #535a6c #7d838d #b9b5a9', undefined, '#3f2f33');
const UNDER = mat('metal', '#0c0c13 #191a25 #2a2c3a #434656');
const TRIM = mat('metal', '#2a1a16 #57371f #8f6430 #c79a4c #f2d68e');
const CAPE = mat('cloth', '#12060d #290b14 #47141b #682225 #8e3a31');
const HORNS = mat('bone', '#241c22 #51433c #86745c #b9a47c #e6d4a6');
const STONE = mat('metal', '#10111a #232632 #3d4150 #5f6573 #8f939a #cdcabf', undefined, '#4a4a40');
const HOT = hex('#fff3c4');
const FIRE = hex('#ffb04a');
const COAL = hex('#d8571f');

const GUARD: Build = { hw: 9.4, spine: 15.5, arm: [8.6, 8.8], leg: [9.4, 9.8], neck: 5.4 };
interface Guard extends Stance {
  blade: number | null;
  /** The ember in its chest: 0 out, 1 banked, 2 blazing. */
  core: number;
  /** Both hands on the hilt. */
  both?: boolean;
}

function greave(f: Figure, h: Pt, k: Pt, a: Pt, t: number): void {
  f.limb([p3(h, 4.2), p3(k, 3.3)], PLATE);
  f.carve([along(h, k, 0.5), along([h[0] + 3, h[1]], [k[0] + 3, k[1]], 0.5)], -1);
  f.one(() => {
    f.limb([p3(along(k, a, 0.12), 3.2), p3(along(k, a, 0.5), 3.3), p3(a, 2.4)], PLATE);
    f.limb([p3(turn([a[0] - 1.4, a[1] + 1.2], t, a), 2), p3(turn([a[0] + 5, a[1] + 1.7], t, a), 1.5)], PLATE);
  });
  f.carve([turn([a[0] - 2.4, a[1] - 0.6], t, a), turn([a[0] + 2.8, a[1] - 0.2], t, a)], -1.6);
  f.wire([[a[0] - 2, a[1] - 4.4], [a[0] + 2.2, a[1] - 4.2]], TRIM, 2);
  f.ball(k[0] + 0.6, k[1], 3.1, 3, PLATE, { bias: 0.5 });
  f.poly([[k[0] + 1.6, k[1] - 1.6], [k[0] + 5.4, k[1] - 0.6], [k[0] + 1.8, k[1] + 1.4]], PLATE, { round: 1.4, bias: 0.6 });
  f.dot(k[0] + 0.8, k[1], TRIM, 3);
}

function guardHead(f: Figure, x: number, y: number, core: number): void {
  x = Math.round(x);
  y = Math.round(y);
  const horn = (s: number, sh: number): void => {
    f.shade = sh;
    f.limb([[x + 3.4 * s, y - 3.4, 2], [x + 7.4 * s, y - 5, 1.8], [x + 10.4 * s, y - 9, 1.4], [x + 10 * s, y - 14.6, 0.6]], HORNS, { smooth: true });
    for (const t of [0, 1, 2]) f.carve([[x + (6 + t * 1.8) * s, y - 7 - t * 2.2], [x + (6.6 + t * 2) * s, y - 2.6 - t * 2.6]], -1);
    f.shade = 0;
  };
  horn(1, -0.9);
  const e = core > 1 ? HOT : core > 0 ? FIRE : hex('#5a2016'),
    E = core > 1 ? FIRE : core > 0 ? COAL : hex('#36151a');
  f.stamp([
    '....34553....', '..2344565443.', '.123445655432', '.123444544432', '1123344443332', '1gGGHHIIHHGGg', '12kkkkkkkkkk1', '12kEeekkEeek2', '123kkkk4kkk32', '1123344k43321', '.12334k4k432.', '.12234k4k43..', '..1223k4k32..', '...1223332...',
  ], x - 6, y - 7, {
    1: [PLATE, 1], 2: [PLATE, 2], 3: [PLATE, 3], 4: [PLATE, 4], 5: [PLATE, 5], 6: [PLATE, 6], g: [TRIM, 1], G: [TRIM, 2], H: [TRIM, 3], I: [TRIM, 4], k: DARK, e, E,
  });
  horn(-1, 0);
  if (core > 0) f.glow(x + 1, y + 0.5, 4.4, COAL, core > 1 ? 0.34 : 0.2);
}

function guardian(p: Guard): Pixmap {
  const f = new Figure(96, 72, 48, 71);
  const j: Bones = rig(GUARD, p),
    b = j.b,
    w = p.wave ?? 0,
    fl = p.flow ?? 0.1;
  // The cape: heavy, holed, dragging at the ground.
  const hem = Math.min(-0.6, j.hip[1] + 17 - fl * 6);
  f.cloth(
    [b(-0.86, 1.02), [b(-1.5, 0.4)[0] - fl * 6, b(-1.5, 0.4)[1]], [j.hip[0] - 13 - fl * 15, hem + S(w) * 1.2]],
    [b(0.5, 1), [b(0.2, 0.2)[0] - fl * 4, b(0.2, 0.2)[1]], [j.hip[0] + 3 - fl * 13, Math.min(-0.6, hem + 1)]],
    CAPE, { folds: 4, phase: w * 0.6, deep: 0.9, torn: 0.8, seed: 5 },
  );
  const arm = (sh: Pt, el: Pt, ha: Pt): void => {
    f.limb([p3(sh, 3.9), p3(el, 3)], UNDER);
    f.limb([p3(along(sh, el, 0.35), 3.7), p3(along(sh, el, 0.75), 3.3)], PLATE);
    f.ball(el[0], el[1], 3, 2.9, PLATE, { bias: 0.4 });
    f.limb([p3(along(el, ha, 0.22), 3.2), p3(along(el, ha, 0.85), 2.6)], PLATE);
    f.carve([along(el, ha, 0.5), along([el[0] + 2, el[1] + 3], [ha[0] + 2, ha[1] + 3], 0.5)], -1);
    f.ball(ha[0], ha[1], 2.9, 2.7, PLATE, { bias: 0.3 });
    f.carve([[ha[0] - 0.6, ha[1] - 2], [ha[0] + 0.6, ha[1] + 2]], -1.4);
  };
  const pauldron = ([x, y]: Pt, far: boolean): void => {
    f.shade = far ? -0.8 : 0;
    f.one(() => {
      f.ball(x - 0.6, y + 3.6, 5.6, 3.4, PLATE, { bias: -0.5 });
      f.ball(x - 0.3, y + 1, 5.8, 3.8, PLATE);
      f.ball(x, y - 1.4, 5.2, 3.6, PLATE, { bias: 0.5 });
    });
    f.carve([[x - 5.6, y + 2.6], [x, y + 4], [x + 5, y + 3]], -1.8);
    f.carve([[x - 5.4, y - 0.4], [x, y + 0.8], [x + 5.2, y]], -1.8);
    f.wire([[x - 5, y + 5.4], [x, y + 6.6], [x + 4.4, y + 5.6]], TRIM, far ? 2 : 3);
    for (const [a, h] of [[-3, 6.4], [1, 5]] as const) f.limb([[x + a, y - 3.4, 1.5], [x + a * 1.3, y - 3.4 - h * 0.6, 0.9], [x + a * 1.3 + 0.4, y - 3.4 - h, 0.4]], PLATE, { bias: 0.4 });
    f.shade = 0;
  };
  f.shade = -1;
  if (!p.both) arm(j.shF, j.elF, j.haF);
  greave(f, j.hiF, j.knF, j.anF, p.far[2]);
  f.shade = 0;
  greave(f, j.hiN, j.knN, j.anN, p.near[2]);
  // Mail skirt and three tassets.
  f.cloth([b(-0.8, 0.2), b(-0.96, -0.36)], [b(0.84, 0.2), b(0.96, -0.32)], UNDER, { folds: 5, torn: 0.3, seed: 8 });
  for (const [x0, x1, t] of [[0.36, 0.98, -0.5], [-0.98, -0.3, -0.2], [-0.36, 0.46, 0.3]] as const) {
    f.poly([b(x0, 0.2), b(x1, 0.2), b(x1 + 0.03, -0.24), b((x0 + x1) / 2, -0.42), b(x0 - 0.03, -0.24)], PLATE, { round: 2.4, bias: t });
    f.wire([b(x0, -0.2), b((x0 + x1) / 2, -0.36), b(x1, -0.2)], TRIM, 2);
  }
  // Cuirass: a keeled breast over banded ribs, split where the ember burns.
  f.poly([b(-0.78, 0.5), b(0.8, 0.5), b(0.7, 0.14), b(-0.68, 0.14)], PLATE, { round: 3, bias: -0.7 });
  f.carve([b(-0.7, 0.36), b(0.74, 0.36)], -1.4);
  f.carve([b(-0.7, 0.25), b(0.72, 0.25)], -1.4);
  f.poly([b(-0.96, 0.98), b(0.94, 1), b(1.04, 0.72), b(0.78, 0.46), b(0.16, 0.36), b(-0.78, 0.46), b(-1.02, 0.7)], PLATE, { round: 4, n: [0.12, -0.16] });
  f.carve([b(0.16, 0.98), b(0.18, 0.4)], 1);
  f.carve([b(-0.7, 0.62), b(-0.2, 0.52), b(0.16, 0.44)], -1);
  f.wire([b(-0.72, 0.13), b(0.74, 0.12)], TRIM, 3);
  f.wire([b(-0.72, 0.17), b(0.74, 0.16)], TRIM, 1);
  const [cx, cy] = b(0.2, 0.7);
  f.ball(cx, cy, 2.9, 2.9, TRIM);
  const e = p.core > 1 ? HOT : p.core > 0 ? FIRE : hex('#4a1c18'),
    E = p.core > 1 ? FIRE : p.core > 0 ? COAL : hex('#2c1216');
  for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) f.spot(cx + x, cy + y, x || y ? E : e);
  if (p.core > 0) {
    f.glow(cx, cy, p.core > 1 ? 6 : 4.6, COAL, p.core > 1 ? 0.3 : 0.2);
    for (const [q, r] of [[[0.44, 0.54], [0.56, 0.44]], [[-0.1, 0.86], [-0.24, 0.94]], [[-0.14, 0.56], [-0.3, 0.5]]] as const) f.spot(...b(q[0], q[1]), E, true), p.core > 1 && f.spot(...b(r[0], r[1]), E, true);
  }
  // Gorget and head.
  pauldron([j.shF[0] + 1.6, j.shF[1] + 0.4], true);
  f.limb([p3(b(-0.44, 1.02), 2.4), p3(b(0.16, 0.98), 2.9), p3(b(0.68, 1.03), 2.2)], PLATE, { bias: -0.4 });
  guardHead(f, j.head[0], j.head[1], p.core);
  // The greatsword, then the arm that holds it.
  if (p.blade !== null) sword(f, j.haN, p.blade, 28, 2.4, STONE, TRIM, { guard: 5, grip: 5, notch: 1, runes: p.core > 1 ? [HOT, FIRE] : p.core > 0 ? [FIRE, COAL] : [hex('#4a1c18')] });
  if (p.both) f.shade = -0.6, arm(j.shF, j.elF, along(j.haN, [j.haN[0] - C(p.blade ?? 0) * 4, j.haN[1] - S(p.blade ?? 0) * 4], 1)), f.shade = 0;
  arm(j.shN, j.elN, j.haN);
  pauldron(j.shN, false);
  return f.finish();
}

function guardRubble(): Pixmap {
  const f = new Figure(96, 72, 48, 71);
  // The sword it was given still stands; the armour lies empty round it.
  f.cloth([[-24, -3], [-27, -0.4]], [[8, -5], [12, -0.4]], CAPE, { folds: 5, torn: 0.5, seed: 9 });
  sword(f, [11, -30], Math.PI / 2, 30, 2.4, STONE, TRIM, { guard: 5, grip: 5, notch: 1, runes: [hex('#4a1c18')] });
  f.shade = -0.6;
  f.limb([[-20, -2.6, 2.6], [-12, -3.4, 3.2]], PLATE);
  f.shade = 0;
  f.poly([[-14, -2], [-12, -10], [-3, -12.4], [3, -8], [3.6, -1]], PLATE, { round: 4 });
  f.carve([[-11, -7], [-2, -8.6], [3, -5]], -1.6);
  f.ball(-3.4, -6, 2.6, 2.4, TRIM);
  f.spot(-3.4, -6, hex('#5a2016'));
  f.one(() => {
    f.ball(18, -3.4, 5.8, 3.8, PLATE);
    f.ball(18.4, -5, 4.8, 3, PLATE, { bias: 0.6 });
  });
  f.carve([[12, -3], [18, -1.8], [24, -3]], -1.6);
  f.limb([[-26, -1.8, 1.7], [-22, -2, 2]], PLATE);
  guardHead(f, 2, -7.4, 0);
  for (const [x, y, r] of [[24, -1.4, 1.5], [-29, -1, 1], [27, -0.9, 0.9], [8, -1.6, 1.8]] as const) f.ball(x, y, r, r * 0.8, UNDER);
  return f.finish();
}

export function guardianFrames(): Record<string, Pixmap[]> {
  // At rest it leans on the planted sword.
  const rest = { hip: [-2, -18.8] as Pt, lean: 0.05, near: [-7, 0, 0] as const, far: [5.6, 0, 0] as const, handN: [13, -28] as Pt, handF: [13, -24] as Pt, blade: Math.PI / 2 - 0.02, core: 1 };
  const idle = Array.from({ length: 4 }, (_, i) => {
    const s = S((i / 4) * TAU);
    return guardian({ ...rest, hip: [-2, -18.8 + s * 0.4], nod: [0, s * 0.7], wave: (i / 4) * TAU, both: true });
  });
  const run = Array.from({ length: RUN_FRAMES }, (_, i) => {
    const u = i / RUN_FRAMES,
      k = C(u * TAU * 2 - 0.8),
      s = S(u * TAU);
    return guardian({ hip: [0, -18 + k * 1.2], lean: 0.26 + s * 0.03, nod: [1.4, k * 0.6], near: step(u, 9.4, 6.4), far: step(u + 0.5, 9.4, 6.4), handN: [-9.5 - s * 2, -19 + k * 0.8], handF: [13 + s * 3, -24], blade: Math.PI - 0.62 + s * 0.06, core: 2, wave: u * TAU * 2, flow: 0.55 });
  });
  const walk = [run[0], run[4]];
  const RAISE: Guard = { hip: [-3, -18.4], lean: -0.2, nod: [1, 0.4], near: [-10, 0, 0], far: [7.4, 0, -0.05], handN: [-2.5, -50], handF: [0, -48], bendN: -1, bendF: -1, blade: -2.3, core: 2, both: true, wave: 1, flow: 0.12 };
const raise = [guardian(RAISE)];
  const SLAM: Guard = { hip: [3, -15.6], lean: 0.62, nod: [2.4, 1.6], near: [-10.6, 0, 0.3], far: [11, 0, 0], handN: [16.4, -20.6], handF: [15, -22], blade: 0.76, core: 2, both: true, wave: 2.4, flow: 0.7 };
const slam = [guardian(SLAM)];
  const CROUCH: Guard = { hip: [-5, -13.6], lean: 0.44, nod: [1.8, 0.8], near: [-13, 0, 0.1], far: [8.6, 0, 0], handN: [-8.4, -20.4], handF: [12, -20], blade: -0.02, core: 2, wave: 3, flow: 0.1 };
const crouch = [guardian(CROUCH)];
  const CHARGE: Guard = { hip: [2.4, -15], lean: 0.6, nod: [2, 0.6], near: [-15, 0, 0.7], far: [11.6, 0, 0], handN: [8.6, -24], handF: [-6, -20], blade: 0.02, core: 2, wave: 4, flow: 1.15 };
const charge = [guardian(CHARGE)];
  const STAGGER: Guard = { hip: [-4, -9.6], lean: 0.34, nod: [2.4, 2.8], near: [-13, 0, 1.2], far: [7.4, 0, 0], handN: [14, -14], handF: [9, -4], blade: Math.PI / 2 + 0.5, core: 0, wave: 1, flow: 0 };
const stagger = [guardian(STAGGER)];
  const KNEEL: Guard = { hip: [-4, -10], lean: 0.24, nod: [1.8, 3.2], near: [-13, 0, 1.2], far: [7.4, 0, 0], handN: [12.4, -27], handF: [12, -25], blade: Math.PI / 2, core: 0, both: true, wave: 0, flow: 0 };
const kneel = guardian(KNEEL);
  // The drawings between the keys (T-173).
  const lift = [guardian(between<Guard>({ ...rest, both: true }, RAISE, 0.55, { handN: [9, -40], handF: [10, -38], bendN: 1, bendF: 1, blade: -0.9, core: 2 }))],
    coil = [guardian(between<Guard>({ ...rest, both: true }, RAISE, 1.1, { core: 2, wave: 2 }))],
    swing = [guardian(between<Guard>(RAISE, SLAM, 0.5, { handN: [15.6, -44], handF: [14, -42], bendN: 1, bendF: 1, blade: -0.72, core: 2 }))],
    heave = [guardian(between<Guard>(SLAM, { ...rest, both: true }, 0.5, { core: 1, wave: 3 }))],
    sink = [guardian(between<Guard>({ ...rest, both: false }, CROUCH, 0.55, { core: 2 }))],
    brace = [guardian(between<Guard>({ ...rest, both: false }, CROUCH, 1.12, { core: 2, wave: 4 }))],
    thrust = [guardian(between<Guard>(CROUCH, CHARGE, 0.5, { core: 2 }))],
    reel = [guardian(between<Guard>(CHARGE, STAGGER, 0.55, { core: 1, blade: 1.1 }))],
    rise = [guardian(between<Guard>(KNEEL, { ...rest, both: true }, 0.5, { core: 1 }))];
  return { idle, walk, run, raise, slam, crouch, charge, stagger, death: [kneel, guardRubble()], lift, coil, swing, heave, sink, brace, thrust, reel, rise };
}
