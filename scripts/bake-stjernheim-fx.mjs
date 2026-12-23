/**
 * Stjernheim's effects, written from scratch with PixelFX (patch-gg/pixelfx, MIT; the copy beside this repo).
 * Only its core is used: the painter, lights and particles. Every effect below is this game's own choreography;
 * none comes from PixelFX's catalogue. Bakes to src/game/world/stjernheim-fx.png, laid out by data/star-fx.ts.
 *
 *   node scripts/bake-stjernheim-fx.mjs [preview.png]
 */
import { writeFileSync } from 'node:fs';
import {
  Lights, P, Particles, Rng, TAU, band as hoop, clearFrame, composite, createFrame, createFx, crystal, fit, sparkle,
} from '../../pixelfx/src/core/index.js';
import { Heat, band, cracks, flare, slash } from './lib/spell.mjs';
import { STAR_FX, STAR_FX_ROWS } from '../src/game/data/star-fx.ts';
import { Pixmap, hex } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';

const ramp = (...c) => fit(c, c.length);
const STAR = ramp('#1b1547', '#3b2a6b', '#7a5ad0', '#6fe3ff', '#c8f8ff', '#ffffff');
const GOLD = ramp('#3d2435', '#8a4a2a', '#d98a35', '#ffd27a', '#fff4d0', '#ffffff');
const ROSE = ramp('#2a1038', '#6b2a6b', '#d9629f', '#ff8fc7', '#ffd6ea', '#ffffff');
const ICE = ramp('#0c1a3a', '#173760', '#256596', '#3fa7d0', '#6fe3ff', '#c0f6ff', '#ffffff');
const VOID = ramp('#05040f', '#1a1238', '#4a2a8a', '#8a5ad6', '#d0a8ff', '#ffffff');

const out = (t) => 1 - (1 - t) ** 3;
const tail = (u, from = 0.55) => Math.max(0, Math.min(1, (1 - u) / (1 - from)));
/** A swing of light: a hard edge outside, its tail combed out behind. */
const sweep = (p, x, y, r, a0, a1, w, c, k = 1, sy = 1) => slash(p, x, y, r, a0, a1, w, c, k, sy, Math.round(r));
/** A splinter of light pointing along `a`: tip at r1, tail at r0. */
function dart(p, x, y, a, r0, r1, w, lit, dim, sy = 1) {
  const c = Math.cos(a), s = Math.sin(a), m = r0 + (r1 - r0) * 0.7, q = (r, o) => [x + c * r - s * o, y + (s * r + c * o) * sy];
  p.poly([q(r0, 0), q(m, -w), q(r1, 0)], lit);
  p.poly([q(r0, 0), q(m, w), q(r1, 0)], dim);
}
// What burns here burns from rose to gold.
const COMET = ramp('#3b1540', '#7a2a5c', '#c94f5a', '#ef8a45', '#ffc862', '#fff0b8', '#ffffff');
const CORONA = ramp('#1a1040', '#43237c', '#8a3f9c', '#d9629f', '#ff9fc8', '#ffe0ee', '#ffffff');

const looped = (draw) => ({ draw });
const FX = {
  // Light falling inward to a point: every warning wears it.
  gather: looped((p, u) => {
    for (let i = 0; i < 9; i++) {
      const k = (u + i / 9) % 1;
      const a = i * 2.4 + k * 1.3;
      const r = 28 * (1 - k) ** 1.4 + 3;
      dart(p, 0, 0, a, r + 3 + 9 * (1 - k) * Math.min(1, k * 4), r, 0.8 + k * 1.1, k > 0.6 ? STAR[5] : STAR[4], k > 0.6 ? STAR[3] : STAR[2]);
    }
    // A star forming, one point at a time.
    for (let i = 0; i < 4; i++) dart(p, 0, 0, (i * TAU) / 4, 0, 4.5 + 2.5 * Math.sin(u * TAU + i * 1.6), 1.5, STAR[5], STAR[3]);
    p.glow(0, 0, 14, STAR[2], 0.3);
  }),

  // A graduated brass ring, spinning too fast to read the hours on.
  ring: looped((p, u) => {
    const a = u * TAU * 0.5;
    for (let i = 0; i < 2; i++) sweep(p, 0, 0, 12, a + i * Math.PI, a + i * Math.PI + 2.6, 2.2, GOLD, 0.9);
    p.circle(0, 0, 8.5, GOLD[1], 0.35);
    hoop(p, 0, 0, 9, 1, 2, 1, GOLD);
    for (let i = 0; i < 8; i++) {
      const b = a * 2 + (i * TAU) / 8;
      p.tri(Math.cos(b) * 13.5, Math.sin(b) * 13.5, Math.cos(b - 0.22) * 9, Math.sin(b - 0.22) * 9, Math.cos(b + 0.22) * 9, Math.sin(b + 0.22) * 9, i % 2 ? GOLD[3] : GOLD[4]);
    }
    p.line(-Math.cos(a) * 7, -Math.sin(a) * 7, Math.cos(a) * 7, Math.sin(a) * 7, STAR[4]);
    sparkle(p, 0, 0, 2, STAR[4], STAR[3]);
    p.glow(0, 0, 14, GOLD[2], 0.35);
  }),

  // The dial comes down: hour marks leap out of the floor, first near, then far.
  slam: {
    create() {
      const R = new Rng(7);
      const ps = new Particles({ rng: R, ground: () => 0, sparks: ['#ffffff', '#ffd27a', '#d98a35', '#8a4a2a'] });
      const lights = new Lights();
      lights.add(0, -3, 46, GOLD[3], 0.8, 0.35);
      for (let i = 0; i < 26; i++) ps.spawn(P.SPARK, R.range(-8, 8), -2, R.range(-210, 210), R.range(-190, -40), R.range(0.14, 0.4));
      for (let i = 0; i < 12; i++) ps.spawn(P.DUST, R.range(-30, 30), -2, R.range(-70, 70), R.range(-20, -5), R.range(0.25, 0.45), '#54459a', R.range(2, 4));
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          const u = t / 0.5;
          const k = tail(u, 0.3);
          ps.draw(p, 'back');
          band(p, 0, -1, 10 + 44 * out(u), 0.15, 4 * k + 1, k, GOLD, undefined, u < 0.25);
          for (let i = -6; i <= 6; i++) {
            if (!i) continue;
            const s = (t - Math.abs(i) * 0.022) / 0.16;
            if (s < 0 || s > 1.6) continue;
            const h = (i % 2 ? 9 : 14) * Math.sin(Math.min(1, s) * Math.PI * 0.5) * (s > 1 ? 1.6 - s : 1);
            p.beam(i * 7.6, 0, i * 8, -h, 1.4, GOLD[4], k);
            p.line(i * 7.6 + 1, 0, i * 8 + 1, -h, GOLD[2], k);
            p.glow(i * 8, -h, 4, GOLD[3], 0.4 * k);
          }
          if (u < 0.22) flare(p, 0, -4, 18 * (1 - u * 3), 1, GOLD);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // One star of a figure, struck.
  node: {
    draw(p, u) {
      const k = tail(u, 0.2), o = out(u);
      for (let i = 0; i < 6; i++) dart(p, 0, 0, (i * TAU) / 6 + 0.4 + (i % 2) * 0.3, 1 + 8 * o, 4 + (i % 2 ? 7 : 9.5) * o, 1.9 * k, GOLD[4], GOLD[2]);
      if (u < 0.6) flare(p, 0, 0, 13 * (1 - u) ** 1.2, k, STAR, 5);
      p.glow(0, 0, 12, STAR[3], 0.45 * k);
    },
  },

  // She arrives out of her own absence: a hole of dark, then a rose bursting.
  nova: {
    create() {
      const R = new Rng(21);
      const ps = new Particles({ rng: R, sparks: ['#ffffff', '#ffd6ea', '#ff8fc7', '#6b2a6b'] });
      const lights = new Lights();
      lights.add(0, 0, 50, ROSE[3], 0.9, 0.4);
      for (let i = 0; i < 34; i++) {
        const a = R.range(0, TAU);
        const s = R.range(60, 240);
        ps.spawn(i % 3 ? P.MOTE : P.FLAKE, Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(a) * s, Math.sin(a) * s, R.range(0.16, 0.44), i % 2 ? ROSE[3] : ROSE[4], 1.4);
      }
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          const u = t / 0.46;
          const k = tail(u, 0.25);
          // A rose of glass: three rounds of petals, the outer ones opening last and shattering first.
          const petals = new Heat();
          for (const [n, far, wide, late] of [[9, 36, 8.5, 0.1], [7, 25, 8, 0.05], [5, 14, 7, 0]]) {
            const o = out(Math.max(0, Math.min(1, (u - late) * 1.7)));
            for (let i = 0; i < n; i++) {
              const a = (i * TAU) / n + far * 0.3 + o * 0.5, r = far * o, c = a + 0.34;
              if (o > 0.05) petals.limb([[Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, wide * 0.4 * k + 0.5], [Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, wide * k * 0.9 + 0.5], [Math.cos(c) * r, Math.sin(c) * r, 0.5]]);
            }
          }
          petals.draw(p, CORONA, { grain: 0.2, eat: Math.max(0, u - 0.35) * 1.1, gain: 1.1, bright: 2, size: 5 });
          if (u < 0.3) flare(p, 0, 0, 26 * (1 - u * 2.4), 1, ROSE);
          ps.draw(p);
          lights.draw(p);
        },
      };
    },
  },

  muzzle: {
    draw(p, u) {
      const k = tail(u, 0.3), o = out(u);
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9 + 0.3 + (i % 3) * 0.12;
        dart(p, 0, 0, a, 3 + 11 * o, 9 + (8 + (i % 3) * 4) * o, 2.6 * k, STAR[5], STAR[3]);
      }
      if (u < 0.7) flare(p, 0, 0, 17 * (1 - u), k, STAR, 9);
      p.glow(0, 0, 22, STAR[3], 0.5 * k);
    },
  },

  // Sunlight through a lens turned sideways: petals of gold, and the six-sided ghosts glass throws.
  flare: {
    draw(p, u) {
      const k = tail(u, 0.3);
      const r = 36 * out(Math.min(1, u * 1.6));
      for (let i = 0; i < 14; i++) {
        const a = (i * TAU) / 14 + (i % 3) * 0.07;
        const n = [1, 0.62, 0.82][i % 3];
        dart(p, 0, 0, a, r * 0.24, r * n, (i % 3 ? 2.2 : 3.6) * (0.4 + 0.6 * k), i % 3 ? GOLD[4] : GOLD[5], i % 3 ? GOLD[2] : GOLD[3]);
      }
      for (const [d, s] of [[0.5, 7], [0.82, 4], [-0.6, 5]]) {
        const pts = Array.from({ length: 7 }, (_, i) => [d * r * 0.8 + Math.cos((i * TAU) / 6) * s, -d * r * 0.5 + Math.sin((i * TAU) / 6) * s]);
        p.polyline(pts, STAR[3], k * 0.8);
      }
      band(p, 0, 0, r * 0.96, 1, 2.5 * k + 0.5, k, GOLD);
      if (u < 0.7) flare(p, 0, 0, 20 * (1 - u) ** 1.2, k, GOLD, 4);
      p.glow(0, 0, 38, GOLD[2], 0.4 * k);
    },
  },

  // Flame shed by something falling. Drawn behind the little comet wherever it goes.
  comet: looped((p, u) => {
    const h = new Heat();
    for (let i = 0; i < 6; i++) h.lick((i - 2.5) * 2.9, 5, 25 - Math.abs(i - 2.5) * 4.4 + 4 * Math.sin(u * TAU + i * 2.1), 3.7, (i - 2.5) * 1.6 + 2 * Math.sin(u * TAU + i), u * TAU + i * 1.3);
    h.draw(p, COMET, { grain: 0.4, rise: u * 26, gain: 1.12 });
    for (let i = 0; i < 5; i++) {
      const k = (u + i / 5) % 1;
      if (k < 0.8) p.line(Math.sin(i * 2.7) * 10, 2 - k * 20, Math.sin(i * 2.7) * 9.4, -k * 20, i % 2 ? GOLD[4] : ROSE[3]);
    }
    p.glow(0, -2, 17, GOLD[2], 0.3);
  }),

  // Where it landed, still burning.
  crater: {
    create() {
      const R = new Rng(33);
      const ps = new Particles({ rng: R, ground: () => 0 });
      const lights = new Lights();
      lights.add(0, -5, 36, GOLD[3], 0.9, 0.7);
      for (let i = 0; i < 22; i++) ps.spawn(P.SPARK, R.range(-4, 4), -3, R.range(-150, 150), R.range(-230, -60), R.range(0.15, 0.4));
      for (let i = 0; i < 30; i++) ps.spawn(P.FIRE, R.range(-12, 12), -1, R.range(-8, 8), R.range(-50, -12), R.range(0.18, 0.36), 0, R.range(1.6, 3.4), R.range(0, 0.34));
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          const u = t / 0.7;
          const k = tail(u, 0.6);
          cracks(p, 0, 0, 25, out(Math.min(1, u * 4)), COMET, { seed: 14, arms: 9, hot: k });
          const h = new Heat();
          for (let i = -2; i <= 2; i++) h.lick(i * 5, 1, (17 - Math.abs(i) * 4 + 3 * Math.sin(u * 40 + i * 2)) * Math.min(1, u * 8) * k, 3.6, i * 2, u * 30 + i);
          h.draw(p, COMET, { grain: 0.4, rise: u * 80, eat: (1 - k) * 0.7, gain: 1.15 });
          if (u < 0.15) flare(p, 0, -4, 18 * (1 - u * 5), 1, GOLD);
          ps.draw(p);
          lights.draw(p);
        },
      };
    },
  },

  // Everything leaning toward one place: arms of a small galaxy, laid on the floor.
  well: looped((p, u) => {
    for (let arm = 0; arm < 4; arm++)
      for (let i = 0; i < 40; i++) {
        const s = i / 40;
        const a = (arm * TAU) / 4 + s * 3.4 - u * (TAU / 4);
        const r = 6 + 50 * s;
        const x = Math.cos(a) * r;
        const y = -16 + Math.sin(a) * r * 0.36;
        p.disc(x, y, 1.6 * (1 - s) + 0.5, s < 0.3 ? VOID[4] : s < 0.65 ? VOID[3] : VOID[2], 0.75 * (1 - s * 0.7));
        if (i % 9 === 0) p.glow(x, y, 5, VOID[3], 0.3);
      }
    for (let i = 0; i < 16; i++) {
      const k = (u + i / 16) % 1;
      const a = i * 2.39;
      const r = 58 * (1 - k) ** 1.3 + 4;
      const c = i % 3 ? STAR[4] : ROSE[3];
      p.line(Math.cos(a) * r, -16 + Math.sin(a) * r * 0.42, Math.cos(a) * (r + 7 * (1 - k)), -16 + Math.sin(a) * (r + 7 * (1 - k)) * 0.42, c, Math.min(1, k * 4));
    }
    p.circle(0, -16, 8, VOID[0]);
    band(p, 0, -16, 10, 0.8, 2.4, 1, VOID, undefined, true);
    p.glow(0, -16, 30, VOID[2], 0.5);
  }),

  implode: {
    create() {
      const R = new Rng(55);
      const ps = new Particles({ rng: R, ground: () => 0, sparks: ['#ffffff', '#d0a8ff', '#8a5ad6', '#4a2a8a'] });
      const lights = new Lights();
      lights.add(0, -16, 60, VOID[3], 0.9, 0.36);
      for (let i = 0; i < 36; i++) {
        const a = R.range(-Math.PI, 0);
        const s = R.range(90, 300);
        ps.spawn(P.SPARK, 0, -14, Math.cos(a) * s, Math.sin(a) * s * 0.8, R.range(0.14, 0.4), undefined, 1, 0.04);
      }
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          const u = t / 0.46;
          const k = tail(u, 0.2);
          if (u < 0.12) {
            p.circle(0, -16, 13, VOID[0]);
            for (let i = 0; i < 9; i++) dart(p, 0, -16, (i * TAU) / 9 + 0.2, 27 - (i % 3) * 4, 12, 2.4, VOID[5], VOID[3]);
          } else {
            const r = 46 * out((u - 0.12) / 0.88);
            band(p, 0, -14, r, 0.72, 6 * k + 1, k, VOID, undefined, u < 0.35);
            band(p, 0, -14, r * 0.66, 0.72, 3 * k + 0.5, k * 0.7, ROSE);
            for (let i = 0; i < 10; i++) {
              const a = (i * TAU) / 10 + (i % 3) * 0.13;
              dart(p, 0, -14, a, r * 0.4, r * (i % 2 ? 0.86 : 1.08), 3 * k, i % 3 ? VOID[4] : ROSE[4], i % 3 ? VOID[2] : ROSE[2], 0.72);
            }
          }
          if (u < 0.35) flare(p, 0, -16, 34 * (1 - u * 2.4), 1, VOID);
          ps.draw(p);
          lights.draw(p);
        },
      };
    },
  },

  // Glass up through the floor, and gone again as chips.
  spine: {
    create() {
      const R = new Rng(9);
      const ps = new Particles({ rng: R, ground: () => 0, sparks: ['#ffffff', '#c0f6ff', '#6fe3ff', '#256596'] });
      for (let i = 0; i < 14; i++) ps.spawn(P.GRIT, R.range(-6, 6), R.range(-24, -4), R.range(-70, 70), R.range(-130, -20), R.range(0.14, 0.24), i % 3 ? ICE[4] : ROSE[3], 1, 0.17);
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); },
        draw(p) {
          const grow = Math.min(1, t / 0.05);
          if (t < 0.2) {
            crystal(p, -5, 0, 15 * grow, 7, -4, ICE);
            crystal(p, 5, 0, 18 * grow, 7, 4, ICE);
            crystal(p, 0, 0, 31 * grow, 10, 0, ICE, { white: t < 0.04, glint: (t * 5) % 1 });
            p.glow(0, -12, 18, ICE[4], 0.5);
          }
          ps.draw(p);
          const k = tail(t / 0.385, 0.4);
          band(p, 0, 0, 5 + 9 * out(t / 0.385), 0.25, 1.6, k, ICE);
        },
      };
    },
  },

  // A wedge of split light pushed ahead of the knight.
  lance: looped((p, u) => {
    const c = [ROSE[3], GOLD[3], STAR[3], VOID[3]];
    for (let i = 0; i < 4; i++) {
      const w = (i - 1.5) * 5.4;
      for (let s = 0; s < 3; s++) {
        const k = (u + s / 3 + i * 0.13) % 1;
        p.line(34 - k * 40, -10 + w * (0.25 + k * 0.9), 34 - k * 40 - 13, -10 + w * (0.25 + k * 0.9 + 0.3), c[i], 1 - k);
      }
    }
    p.tri(42, -10, 12, -19, 17, -10, ICE[4], 0.75);
    p.tri(42, -10, 12, -1, 17, -10, ICE[3], 0.75);
    p.beam(6, -10, 42, -10, 1.6, ICE[6]);
    p.glow(38, -10, 13, ICE[4], 0.6 + 0.2 * Math.sin(u * TAU));
    sparkle(p, 42, -10, 3 + (u * 8 | 0) % 2, ICE[5], ICE[4]);
  }),

  shard: looped((p, u) => {
    const a = u * TAU;
    const pts = [0, 1, 2, 3].map((i) => {
      const b = a + (i * TAU) / 4;
      const r = i % 2 ? 3.2 : 7.5;
      return [Math.cos(b) * r, Math.sin(b) * r];
    });
    p.poly(pts, ICE[4]);
    p.poly([pts[0], pts[1], [0, 0]], ICE[6]);
    p.poly([pts[2], pts[3], [0, 0]], ROSE[3]);
    p.glow(0, 0, 10, ICE[3], 0.6);
  }),

  // A star let go. A long fall in one frame, then what it does to the floor.
  fallstar: {
    create() {
      const R = new Rng(88);
      const ps = new Particles({ rng: R, ground: () => 0, sparks: ['#ffffff', '#fff4d0', '#ffd27a', '#d9629f'] });
      const lights = new Lights();
      lights.add(0, -8, 48, GOLD[3], 1, 0.36);
      for (let i = 0; i < 28; i++) ps.spawn(P.SPARK, R.range(-4, 4), -4, R.range(-170, 170), R.range(-270, -50), R.range(0.14, 0.4));
      for (let i = 0; i < 8; i++) ps.spawn(P.VAPOUR, R.range(-9, 9), -5, R.range(-34, 34), R.range(-28, -8), R.range(0.25, 0.42), '#9a68cf', R.range(3, 6));
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          const u = t / 0.46;
          const k = tail(u, 0.15);
          ps.draw(p, 'back');
          const w = 7 * (1 - u) ** 2;
          if (w > 0.4) {
            for (let y = -102; y < 0; y += 1) {
              const s = (y + 102) / 102;
              p.line(-w * s, y, w * s, y, s > 0.7 ? GOLD[4] : s > 0.35 ? GOLD[3] : ROSE[2], k * s * 0.8);
            }
            p.beam(0, -90, 0, 0, w * 0.5, GOLD[5], k);
            p.glowLine(0, -70, 0, 0, 12, GOLD[3], 0.5 * k);
          }
          band(p, 0, 0, 6 + 17 * out(u), 0.22, 3 * k + 0.5, k, GOLD, undefined, u < 0.3);
          for (const s of [-1, 1]) crystal(p, s * 9, 0, 15 * k, 5, s * 5, ICE, { a: k });
          if (u < 0.3) flare(p, 0, -5, 22 * (1 - u * 2.6), 1, GOLD);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // The hour hand, swung.
  crescent: {
    draw(p, u) {
      const k = tail(u, 0.25);
      const a1 = -2.1 + 3.1 * out(Math.min(1, u * 2.4));
      const a0 = -2.3 + 2.6 * out(Math.max(0, u * 1.5 - 0.35));
      for (const [r, w, c] of [[46, 6.5, STAR], [38, 3.2, GOLD], [52, 1.2, ROSE]]) sweep(p, 2, -20, r, a0, a1, w * k + 0.4, c, k, 0.8);
      for (let i = 0; i < 9; i++) {
        const a = a0 + ((a1 - a0) * i) / 9;
        const r = 52 + 10 * u * (1 + (i % 3));
        sparkle(p, 2 + Math.cos(a) * r, -20 + Math.sin(a) * r * 0.8, k * (1 + (i % 3)), STAR[4], STAR[3], 0.4);
      }
      p.glow(26, -18, 40, STAR[2], 0.45 * k);
    },
  },

  // A little world, turning.
  planet: looped((p, u) => {
    p.shade(-9, -9, 9, 9, (x, y, o) => {
      const d = Math.hypot(x, y) / 7.6;
      if (d > 1) return;
      const z = Math.sqrt(1 - d * d);
      const lit = (-x - y) / 14 + z * 0.6;
      const b = Math.sin(y * 1.1 + Math.sin((x / 8 + u) * TAU) * 0.9) * 0.22;
      o.c = ROSE[Math.max(1, Math.min(5, Math.floor((lit + b) * 4 + 1)))];
      o.a = 1;
      return o.c;
    });
    hoop(p, 0, 0, 14, 0.32, 2.4, 1, GOLD, (g) => Math.sin(g) > -0.1 || Math.abs(Math.cos(g)) > 0.56);
    const a = u * TAU;
    sparkle(p, Math.cos(a) * 13, Math.sin(a) * 13 * 0.32, 2, GOLD[4], GOLD[3]);
    p.glow(0, 0, 15, ROSE[3], 0.45);
  }),

  // A tile of the pillar of noon; it repeats up the dome.
  noon: looped((p, u) => {
    for (let y = 0; y < 32; y++) {
      const v = (y / 32 + u) % 1;
      const w = 7 + Math.sin(v * TAU) * 1.3;
      p.line(-w, y, w, y, GOLD[2], 0.6);
      p.line(-w * 0.68, y, w * 0.68, y, GOLD[3]);
      p.line(-w * 0.38, y, w * 0.38, y, GOLD[5]);
      p.glow(0, y, 20, GOLD[2], 0.06);
    }
    for (let i = 0; i < 8; i++) {
      const y = ((i / 8 + u) % 1) * 32;
      const x = (i % 2 ? 1 : -1) * (10 + ((i * 5) % 9));
      p.line(x, y, x, Math.min(31, y + 5), i % 3 ? GOLD[3] : GOLD[4], 0.8);
    }
  }),

  eclipse: {
    create() {
      const R = new Rng(101);
      const ps = new Particles({ rng: R, ground: () => 22, sparks: ['#ffffff', '#ffd6ea', '#d0a8ff', '#4a2a8a'] });
      const lights = new Lights();
      lights.add(0, 0, 110, VOID[3], 0.9, 0.5);
      for (let i = 0; i < 80; i++) {
        const a = R.range(0, TAU);
        const s = R.range(120, 460);
        ps.spawn(i % 3 ? P.SPARK : P.MOTE, Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * s, Math.sin(a) * s * 0.8, R.range(0.16, 0.5), i % 2 ? ROSE[3] : VOID[4], 1.5);
      }
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          const u = t / 0.54;
          const k = tail(u, 0.25);
          const r = 80 * out(Math.min(1, u * 1.5)); // SORENNA.eclipse.radius
          p.disc(0, 0, r * 0.92, VOID[1], 0.55 * k);
          for (let i = 0; i < 26; i++) {
            const a = (i * TAU) / 26 + 0.1;
            const n = r * (0.8 + 0.26 * Math.sin(i * 5.1) ** 2);
            dart(p, 0, 0, a, r * (0.42 + 0.2 * Math.sin(i * 3.3) ** 2), n, 4.4 * k, i % 3 ? VOID[4] : ROSE[4], i % 3 ? VOID[2] : ROSE[2]);
          }
          band(p, 0, 0, r, 1, 7 * k + 1, k, VOID, undefined, u < 0.4);
          band(p, 0, 0, r * 0.9, 1, 3 * k + 0.5, k * 0.8, ROSE);
          p.circle(0, 0, 18 * (1 - u), VOID[0], k);
          hoop(p, 0, 0, 22 * (1 - u * 0.6), 1, 3, k, GOLD, undefined, true);
          if (u < 0.3) flare(p, 0, 0, 80 * (1 - u * 2.4), 1, ROSE);
          ps.draw(p);
          lights.draw(p);
        },
      };
    },
  },

  // The ring of light round a covered sun, laid along the floor in pieces.
  corona: looped((p, u) => {
    const h = new Heat();
    for (let i = 0; i < 7; i++) h.lick(-21 + i * 7, 2, 40 + 15 * Math.sin(u * TAU + i * 1.7), 5.4, 5 * Math.sin(u * TAU + i * 2.3), u * TAU + i * 1.1);
    h.draw(p, CORONA, { grain: 0.5, rise: u * 52, gain: 1.1, size: 5 });
    p.glow(0, -8, 24, ROSE[3], 0.3);
  }),

  divewave: looped((p, u) => {
    for (let i = 0; i < 3; i++) {
      const k = (u + i / 3) % 1;
      crystal(p, 7 - k * 18, 0, 18 * Math.sin(k * Math.PI), 8, 5, STAR, { a: 1 - k * 0.5 });
    }
    sweep(p, -2, -2, 13, -2.6, -0.1, 2.4, STAR, 0.95);
    p.glow(4, -7, 15, STAR[3], 0.6);
  }),

  impact: {
    create() {
      const R = new Rng(64);
      const ps = new Particles({ rng: R, ground: () => 0, sparks: ['#ffffff', '#c8f8ff', '#6fe3ff', '#3b2a6b'] });
      const lights = new Lights();
      lights.add(0, -8, 76, STAR[3], 1, 0.45);
      for (let i = 0; i < 50; i++) ps.spawn(P.SPARK, R.range(-10, 10), -4, R.range(-330, 330), R.range(-330, -50), R.range(0.18, 0.52));
      for (let i = 0; i < 16; i++) ps.spawn(P.DUST, R.range(-24, 24), -3, R.range(-120, 120), R.range(-34, -6), R.range(0.28, 0.5), '#54459a', R.range(3, 7));
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          const u = t / 0.584;
          const k = tail(u, 0.35);
          ps.draw(p, 'back');
          band(p, 0, 0, 14 + 58 * out(u), 0.16, 5 * k + 1, k, STAR, undefined, u < 0.3);
          for (let i = -4; i <= 4; i++) {
            const s = Math.min(1, t / 0.07) * (u > 0.45 ? Math.max(0, 1 - (u - 0.45) * 2.4) : 1);
            crystal(p, i * 7.5, 0, (42 - Math.abs(i) * 7.5) * s, 9, i * 3.4, STAR, { white: t < 0.05, a: k });
          }
          if (u < 0.25) flare(p, 0, -10, 52 * (1 - u * 2.6), 1, GOLD);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // Something kept is given: a shard taken, a lens lit, a trial won.
  bloom: {
    create() {
      const R = new Rng(12);
      const ps = new Particles({ rng: R });
      const lights = new Lights();
      lights.add(0, 0, 44, STAR[3], 0.9, 0.6);
      for (let i = 0; i < 26; i++) {
        const a = R.range(0, TAU);
        const s = R.range(20, 90);
        ps.spawn(i % 2 ? P.EMBER : P.STAR, Math.cos(a) * 8, Math.sin(a) * 8, Math.cos(a) * s, Math.sin(a) * s, R.range(0.3, 0.68), i % 3 ? STAR[4] : GOLD[4], 1.5);
      }
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          const u = t / 0.73;
          const k = tail(u, 0.3);
          for (let i = 0; i < 8; i++) {
            const a = (i * TAU) / 8 - Math.PI / 2;
            const r = (i % 2 ? 22 : 38) * out(Math.min(1, u * 1.8));
            p.tri(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a - 0.4) * 5, Math.sin(a - 0.4) * 5, Math.cos(a + 0.4) * 5, Math.sin(a + 0.4) * 5, i % 2 ? GOLD[3] : STAR[4], k * 0.85);
            p.line(0, 0, Math.cos(a) * r, Math.sin(a) * r, STAR[5], k);
          }
          for (let i = 0; i < 12; i++) dart(p, 0, 0, (i * TAU) / 12 + 0.26, 8 + 24 * out(u), 13 + (i % 2 ? 24 : 29) * out(u), 2.2 * k, GOLD[4], GOLD[2]);
          ps.draw(p);
          lights.draw(p);
        },
      };
    },
  },

  // The crown an elite wears: five points on a slow ring, the far half dimmer.
  crown: looped((p, u) => {
    hoop(p, 0, 0, 14, 0.3, 1.5, 1, GOLD);
    for (let i = 0; i < 5; i++) {
      const a = ((i + u) * TAU) / 5;
      const far = Math.sin(a) < 0;
      const x = Math.cos(a) * 14;
      const y = Math.sin(a) * 4.2;
      p.tri(x, y - (far ? 5 : 8), x - 2.4, y, x + 2.4, y, far ? GOLD[2] : GOLD[4]);
      if (!far) sparkle(p, x, y - 8, 1.4, GOLD[5], GOLD[3], 0.6);
    }
    p.glow(0, -2, 20, GOLD[2], 0.4);
  }),

  // A tile of a star well: two strands climbing round each other.
  wellwind: looped((p, u) => {
    for (let y = 0; y < 64; y++) {
      for (const s of [0, Math.PI]) {
        const a = (y / 64) * TAU + u * TAU + s;
        const x = Math.cos(a) * 11;
        const front = Math.sin(a) > 0;
        p.dot(x, y, front ? STAR[4] : STAR[2], front ? 1 : 0.6);
        if (front) p.dot(x + 1, y, STAR[3], 0.7);
        if (y % 5 === 0) p.glow(x, y, 4, STAR[3], front ? 0.3 : 0.1);
      }
      p.dot(0, y, STAR[2], 0.16);
    }
    for (let i = 0; i < 10; i++) {
      const y = 64 - ((i / 10 + u) % 1) * 64;
      const x = Math.sin(i * 4.1) * 13;
      p.line(x, y, x, Math.min(63, y + 4), i % 3 ? STAR[4] : GOLD[4], 0.9);
    }
  }),

  // Called into a trial: a figure drawn in stars, filled, and gone into the foe.
  birth: {
    draw(p, u) {
      const k = tail(u, 0.6);
      const g = out(Math.min(1, u * 1.7));
      band(p, 0, 0, 20 * g, 0.22, 2.4, k, ROSE);
      band(p, 0, 0, 13 * g, 0.22, 1.5, k, STAR);
      const pts = [[0, -34], [9, -26], [7, -14], [11, 0], [-11, 0], [-7, -14], [-9, -26], [0, -34]];
      const n = Math.ceil(g * (pts.length - 1));
      for (let i = 0; i < n; i++) {
        p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], STAR[4], k);
        sparkle(p, pts[i][0], pts[i][1], 2, STAR[5], STAR[3], 0.5);
      }
      if (u > 0.5) p.poly(pts.slice(0, -1), STAR[4], (u - 0.5) * 1.6 * k);
      for (let i = 0; i < 12; i++) {
        const v = (u * 1.4 + i / 12) % 1;
        p.dot(Math.sin(i * 5) * 16, -v * 52, i % 2 ? STAR[4] : ROSE[3], k * (1 - v));
      }
      p.glow(0, -16, 28, STAR[2], 0.6 * k);
    },
  },

  // A tile of the wall of light that closes a trial.
  barrier: looped((p, u) => {
    for (let y = 0; y < 32; y++) {
      const w = 3.4 + Math.sin((y / 32 + u) * TAU) * 0.8;
      p.line(-w, y, w, y, ROSE[2], 0.55);
      p.line(-w * 0.45, y, w * 0.45, y, ROSE[4], 0.9);
      p.glow(0, y, 10, ROSE[3], 0.08);
    }
    for (let i = 0; i < 2; i++) {
      const y = ((u + i / 2) % 1) * 32;
      const c = i ? GOLD[4] : ROSE[5];
      p.line(-7, y, 0, y - 5, c, y > 5 ? 1 : 0);
      p.line(0, y - 5, 7, y, c, y > 5 ? 1 : 0);
    }
  }),
};

const EMBERS = '#6fe3ff';
const ids = Object.keys(STAR_FX);
const width = Math.max(...ids.map((id) => STAR_FX[id].w * STAR_FX[id].frames));
const height = ids.reduce((n, id) => n + STAR_FX[id].h, 0);
const sheet = new Pixmap(width, height);
for (const id of ids) {
  const { w, h, ox, oy, frames, fps, loop } = STAR_FX[id];
  const src = FX[id];
  if (!src) throw new Error(`No effect written for ${id}`);
  const duration = frames / fps;
  const meta = { name: id, duration, loop, size: [w, h], origin: [ox, oy], fps };
  // Pure effects are painted from the share of their life that has passed.
  const mod = src.create ? { meta, create: src.create } : { meta, draw: (p, t) => src.draw(p, loop ? (t / duration) % 1 : Math.min(1, t / duration)) };
  const fx = createFx(mod, { x: ox, y: oy, light: 0.42 });
  const frame = createFrame(w, h);
  const tile = new Pixmap(w, h);
  if (!loop) fx.update(0.4 / fps);
  for (let f = 0; f < frames; f++) {
    if (f) for (let i = 0; i < 4; i++) fx.update(1 / fps / 4);
    fx.draw(clearFrame(frame));
    tile.data.fill(0);
    composite(frame, tile.data);
    // The very last of it: two motes, where a slower fade would have left a grid of dots.
    if (!loop && !tile.data.some((v) => v)) for (const [x, y] of [[-3, -6 - f], [5, -3 - f]]) tile.set(ox + x, oy + y, hex(EMBERS));
    if (!tile.data.some((v) => v)) throw new Error(`${id}: frame ${f} is empty`);
    sheet.blit(tile, f * w, STAR_FX_ROWS[id]);
  }
}
writeFileSync(new URL('../src/game/world/stjernheim-fx.png', import.meta.url), encodePNG(sheet));
if (process.argv[2]) {
  const back = new Pixmap(Math.min(1500, width), height);
  back.rect(0, 0, back.w, back.h, hex('1d1a3e'));
  back.blit(sheet, 0, 0);
  writeFileSync(process.argv[2], encodePNG(back));
}
console.log(`stjernheim-fx.png ${width}x${height}, ${ids.length} effects`);
