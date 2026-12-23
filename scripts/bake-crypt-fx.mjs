/**
 * Hollow Crypt combat effects, authored from scratch with PixelFX core (patch-gg/pixelfx, MIT; checked out
 * beside this repo at ../pixelfx). Only the core painter, lights, debris and particles are used; no catalogue
 * effect is copied. Colours come strictly from Feilheim's controlled palette (scripts/art/palette.ts).
 *
 * Bakes to src/game/world/crypt-fx.png, laid out by src/game/data/crypt-fx.ts.
 *
 *   node scripts/bake-crypt-fx.mjs [preview.png]
 */
import { writeFileSync } from 'node:fs';
import { B, Bits, Lights, P, Particles, Rng, TAU, clearFrame, composite, createFrame, createFx, fit } from '../../pixelfx/src/core/index.js';
import { Heat, band, cracks, flare, slab, slash } from './lib/spell.mjs';
import { CRYPT_FX, CRYPT_FX_ROWS } from '../src/game/data/crypt-fx.ts';
import { Pixmap, hex } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';

const ramp = (...c) => fit(c, c.length);

// Controlled Hollow Crypt / Feilheim palette ramps (dark -> white-hot).
const EMBER = ramp('#5e2a17', '#9c4520', '#cf6a2c', '#e88b42', '#f6b462', '#fde3a0', '#fff6dc', '#ffffff');
const BLOOD = ramp('#2a1214', '#622427', '#873838', '#c45a47', '#f6b462', '#fde3a0', '#ffffff');
const MYSTIC = ramp('#211a2e', '#352a47', '#4c3b63', '#665080', '#8a71a8', '#b39cd0', '#e7dfce', '#ffffff');
const STEEL = ramp('#1c1d27', '#2b2c39', '#5d5e6c', '#82818c', '#b4b3bd', '#dcdbe2', '#ffffff');
const GOLD = ramp('#3f3321', '#6b5634', '#97794a', '#c5a46d', '#e3c891', '#fde3a0', '#ffffff');
const STONE_RAMP = ramp('#14151d', '#24252f', '#3c3d4c', '#50515f', '#6a6976');
const ASH = ramp('#14151d', '#1b1c24', '#2e2f3c', '#50515f');

// What burns, and what haunts: the first step is the drawn rim, the last the white of it.
const FIRE = ramp('#3d1519', '#7a2a1c', '#b5481f', '#e0782c', '#f4ad49', '#fde08a', '#fff6dc');
const BLOODFIRE = ramp('#2a1016', '#5a1c22', '#8c2c2a', '#c4503a', '#ec9250', '#fdd890');
const SOUL = ramp('#1a1430', '#32275a', '#54438c', '#8270ba', '#b7a4de', '#e6dcf6', '#ffffff');

const out3 = (t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;
const out4 = (t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 4;
const tail = (u, from = 0.5) => Math.max(0, Math.min(1, (1 - u) / (1 - from)));

/** Faceted charred stone-and-magma spire erupting from the floor. */
function magmaSpire(p, x, base, h, w, lean, k = 1, hot = false) {
  if (h < 2) return;
  const tipX = x + lean;
  const tipY = base - h;
  const midL = x - w * 0.55 + lean * 0.25;
  const midR = x + w * 0.55 + lean * 0.25;
  const ridgeX = x + lean * 0.45 - w * 0.08;
  p.poly([[x - w * 0.5, base], [midL, base - h * 0.38], [tipX, tipY], [ridgeX, base]], hot ? EMBER[5] : STONE_RAMP[3], k);
  p.poly([[ridgeX, base], [tipX, tipY], [midR, base - h * 0.34], [x + w * 0.5, base]], hot ? EMBER[3] : STONE_RAMP[1], k);
  p.line(x - w * 0.5, base, midL, base - h * 0.38, EMBER[4], k);
  p.line(midL, base - h * 0.38, tipX, tipY, hot ? EMBER[7] : EMBER[5], k);
  p.line(ridgeX, base - 1, tipX, tipY + 1, hot ? EMBER[7] : EMBER[4], k * 0.9);
  p.line(x + w * 0.5, base, midR, base - h * 0.34, EMBER[1], k * 0.85);
  p.glow(tipX, tipY + h * 0.3, w * 1.4 + 4, EMBER[3], (hot ? 0.65 : 0.38) * k);
}

const looped = (draw) => ({ draw });
const PI = Math.PI;
const S = Math.sin;
const C = Math.cos;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** An effect that plays once: `n` frames at `fps`, what it throws about (`throwOut`), and its drawing over 0..1. */
const once = (n, fps, seed, sparks, throwOut, draw, floor = 0) => ({
  create() {
    const R = new Rng(seed);
    const ps = new Particles({ rng: R, ground: () => floor, sparks });
    const bits = new Bits({ ground: () => floor });
    const lights = new Lights();
    throwOut({ R, ps, bits, lights });
    let t = 0;
    return {
      update(dt) {
        t += dt;
        ps.update(dt);
        bits.update(dt);
        lights.update(dt);
      },
      draw(p) {
        ps.draw(p, 'back');
        draw(p, Math.min(1, t / (n / fps)), t);
        bits.draw(p);
        ps.draw(p, 'front');
        lights.draw(p);
      },
    };
  },
});
const HOTS = ['#ffffff', '#fde3a0', '#e88b42', '#9c4520'];
const sparksUp = ({ R, ps }, n, x, y, side, up, delay = 0) => {
  for (let i = 0; i < n; i++) ps.spawn(P.SPARK, x + R.range(-8, 8), y + R.range(-10, 0), R.range(-side, side), R.range(-up, -up * 0.25), R.range(0.16, 0.44), undefined, 1, delay);
};
const smoke = ({ R, ps }, n, x, y, w, up, size, delay = 0.08) => {
  for (let i = 0; i < n; i++) ps.spawn(P.SMOKE, x + R.range(-w, w), y + R.range(-8, 0), R.range(-w, w) * 1.4, R.range(-up, -up * 0.3), R.range(0.28, 0.54), 0, R.range(size * 0.6, size), R.range(delay * 0.5, delay * 1.6));
};
const dust = ({ R, ps }, n, x, w, run, delay = 0) => {
  for (let i = 0; i < n; i++) ps.spawn(P.DUST, x + R.range(-w, w), -2, R.range(-run, run), R.range(-30, -6), R.range(0.24, 0.46), '#50515f', R.range(2.8, 5), delay);
};
const rubble = ({ R, bits }, n, x, w, out, up) => {
  for (let i = 0; i < n; i++) bits.add({ kind: i % 3 ? B.CHUNK : B.SHARD, x: x + R.range(-w, w), y: -4, vx: R.range(-out, out), vy: R.range(-up, -up * 0.4), a: R.range(0, TAU), va: R.range(-10, 10), s: R.range(2.2, 3.8), ramp: i % 4 ? STONE_RAMP : EMBER.slice(0, 5), g: 760, drag: 0.3, bounce: 0.4, life: R.range(0.32, 0.5) });
};

/** The burning skull an acolyte throws; it looks where it is going. */
const SKULL = ['..#####..', '.#hhwww#.', '#hwwwwww#', '#wwkkwkk#', '#wwkewke#', '#awwwwkw#', '.#awwwww#', '..#wkwkw#', '...#####.'];
const BONES = { '#': '#2a1214', h: '#fff6dc', w: '#e3c891', a: '#97794a', k: '#2a1214', e: '#ffe08a' };

const FX = {
  // ── Ashen Acolyte ────────────────────────────────────────────────────────
  // Embers winding home into the censer, each with its tail behind it.
  cinderGather: looped((p, u) => {
    const h = new Heat();
    for (let i = 0; i < 6; i++) {
      const k = (u + i / 6) % 1;
      const at = (d, w) => {
        const q = Math.max(0, k - d), a = i * 1.05 + q * 2.8, r = 18 * (1 - q) ** 1.2 + 1.5;
        return [C(a) * r, S(a) * r, w];
      };
      h.limb([at(0.24, 0.3), at(0.12, 1.4 + k), at(0, 1.6 + k * 1.4)], 0.45 + 0.55 * k);
    }
    h.blob(0, 1, 5.4 + S(u * TAU)).lick(0, 4, 13 + 3 * S(u * TAU * 2), 3.6, 1.5, u * TAU).draw(p, FIRE, { grain: 0.18 });
    p.glow(0, 0, 13, EMBER[3], 0.3);
  }),
  cinderOrb: looped((p, u) => {
    const h = new Heat();
    for (let i = 0; i < 4; i++) {
      const w = S(u * TAU + i * 1.9), y = -5 + i * 3.4;
      h.limb([[2, y, 4.2], [-5, y - 1 + w, 3], [-11 - (i % 2) * 3, y - 2 + w * 2.4, 0.3]], 0.9);
    }
    h.lick(0, -2, 13 + S(u * TAU * 2) * 2, 3.4, -5, u * TAU).draw(p, FIRE, { grain: 0.24, rise: u * 13 });
    p.sprite(SKULL, BONES, -3, -5);
    // Its own fire licks over the brow.
    new Heat().limb([[4, -5, 1.4], [0, -6.5 - S(u * TAU), 1.8], [-6, -8, 0.4]]).draw(p, FIRE, { grain: 0.1 });
    p.glow(1, 0, 14, EMBER[3], 0.4);
  }),
  // The floor splitting where the hand will come up.
  ashRune: looped((p, u) => {
    const beat = 0.5 + 0.5 * S(u * TAU);
    cracks(p, 0, 0, 21, 1, FIRE, { seed: 5, arms: 8, hot: 0.55 + 0.45 * beat });
    const h = new Heat();
    for (let i = 0; i < 4; i++) h.lick([-13, -3, 5, 14][i], 1 + (i % 2) * 2, [6, 11, 8, 5][i] + 3 * S(u * TAU + i * 2.2), [2.2, 3, 2.6, 2][i], S(i * 3) * 3, u * TAU + i);
    h.draw(p, FIRE, { grain: 0.12 });
    for (let i = 0; i < 6; i++) {
      const k = (u + i / 6) % 1;
      if (k < 0.85) p.px(((i * 13) % 34) - 17 + S(k * 6 + i) * 1.6, -2 - k * 17, k < 0.4 ? EMBER[5] : EMBER[2]);
    }
    p.glow(0, -2, 20, EMBER[3], 0.26 + 0.1 * beat);
  }),
  // A burning hand thrust up out of the grave: it opens, closes on whoever stood there, and is ash.
  emberPillar: once(12, 24, 104, HOTS, (o) => {
    o.lights.add(0, -34, 40, EMBER[3], 0.7, 0.36);
    sparksUp(o, 22, 0, -4, 85, 230);
    smoke(o, 10, 0, -40, 9, 44, 4.6, 0.2);
  }, (p, u) => {
    const up = out4(clamp01(u * 4.6)), shut = clamp01((u - 0.2) / 0.3), gone = clamp01((u - 0.46) / 0.5), H = 52 * up, sway = S(u * 11) * 1.6, h = new Heat();
    cracks(p, 0, 0, 20, clamp01(u * 6), FIRE, { seed: 5, arms: 8, hot: 1 - u * 0.8 });
    h.limb([[0, 2, 10.5], [sway * 0.4, -H * 0.4, 6.2], [sway, -H * 0.82, 6.6], [sway, -H, 8.8]]);
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4, g = thumb ? -2.75 + shut * 0.5 : -PI / 2 + (i - 1.5) * (0.4 - shut * 0.2), l = (thumb ? 11 : 13 - Math.abs(i - 1.5) * 1.6) * up, bend = (thumb ? 1 : -(i - 1.4) * 0.42) * shut * 1.5;
      const x0 = sway + C(g) * 5.5, y0 = -H + S(g) * 5.5, x1 = x0 + C(g) * l * 0.55, y1 = y0 + S(g) * l * 0.55;
      h.limb([[x0, y0, 3.8], [x1, y1, 3.2], [x1 + C(g + bend) * l * 0.62, y1 + S(g + bend) * l * 0.62, 1]]);
    }
    for (const s of [-1, 1]) h.lick(s * 8, 2, 18 * up * (1 - gone), 4, s * 4, u * 20 + s);
    h.draw(p, FIRE, { grain: 0.34, rise: u * 60, gain: 1.55 - u * 0.75, eat: gone * 0.95, seed: 3 });
  }),

  // ── Crypt Wraith ─────────────────────────────────────────────────────────
  // The dark it leaves behind keeps its face for a moment.
  wraithMist: once(10, 22, 205, ['#ffffff', '#e7dfce', '#b39cd0', '#665080'], ({ R, ps, lights }) => {
    lights.add(0, -18, 30, MYSTIC[4], 0.5, 0.34);
    for (let i = 0; i < 18; i++) ps.spawn(P.MOTE, R.range(-8, 8), R.range(-28, -6), R.range(-90, 90), R.range(-110, 10), R.range(0.14, 0.38), i % 3 ? MYSTIC[5] : MYSTIC[6], 1.2);
  }, (p, u) => {
    const o = out3(u), h = new Heat();
    for (let i = 0; i < 7; i++) {
      const g = (i / 7) * TAU + u * 1.6, r = 4 + 15 * o;
      h.limb([[C(g) * r * 0.4, -18 + S(g) * r * 0.4, 8], [C(g + 0.5) * r, -18 + S(g + 0.5) * r * 0.85 - o * 6, 6.5 - 3 * o], [C(g + 1.1) * r * 1.35, -20 + S(g + 1.1) * r * 1.1 - o * 9, 0.6]]);
    }
    h.blob(0, -19 - 5 * o, 15).draw(p, SOUL, { grain: 0.3, rise: u * 26, gain: 1.3 - 0.3 * u, bright: 1.2, eat: clamp01((u - 0.25) / 0.75) * 0.85, seed: 9 });
    if (u < 0.62) {
      const y = -23 - 6 * o, w = 4.4 + 2 * o, open = 3 + 6 * o;
      for (const s of [-1, 1]) p.poly([[s * w - 2.8, y - 2 + s * 1.4], [s * w + 2.8, y - 2 - s * 1.4], [s * w + 1.4, y + 3], [s * w - 1.4, y + 3]], MYSTIC[0]);
      p.ellipse(0, y + 6 + open * 0.5, 2.6, open, MYSTIC[0]);
    }
  }),
  // Where it will step out: grave-fingers of mist, and something already looking.
  wraithOmen: looped((p, u) => {
    const h = new Heat().blob(0, 0, 16, 0.8, 0.2);
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1, x = s * (i < 2 ? 13 : 7), w = S(u * TAU + i * 1.7), H = i < 2 ? 25 : 15;
      h.limb([[x, 1, 4], [x + s * (2 + w), -H * 0.45, 3.4], [x - s * 2, -H * 0.85 - w, 2.4], [x - s * (7 + w), -H - w * 2, 1.6], [x - s * (8 + w), -H + 4, 0.4]]);
    }
    h.draw(p, SOUL, { grain: 0.36, rise: u * 26, seed: 4, gain: 1.15 });
    if (u < 0.88) for (const s of [-1, 1]) {
      const y = -19 + S(u * TAU);
      p.line(s * 6, y - 2, s * 2, y, MYSTIC[7]);
      p.line(s * 5, y - 1, s * 3, y, MYSTIC[6]);
      p.glow(s * 4, y, 5, MYSTIC[5], 0.35);
    }
    p.glow(0, -8, 17, MYSTIC[3], 0.26);
  }),
  soulScythe: once(9, 26, 307, ['#ffffff', '#e7dfce', '#b39cd0', '#4c3b63'], ({ R, ps, lights }) => {
    lights.add(24, -12, 30, MYSTIC[4], 0.5, 0.26);
    for (let i = 0; i < 16; i++) {
      const a = R.range(-1.3, 1);
      ps.spawn(P.MOTE, 8 + C(a) * 26, -12 + S(a) * 17, C(a + 1.3) * R.range(60, 170), S(a + 1.3) * R.range(60, 170), R.range(0.12, 0.32), i % 2 ? MYSTIC[6] : MYSTIC[4], 1.3);
    }
  }, (p, u) => {
    const k = tail(u, 0.28), a1 = -1.9 + 3.15 * out4(clamp01(u * 2.6)), a0 = -2.15 + 2.8 * out3(clamp01(u * 1.5 - 0.3));
    slash(p, 4, -12, 35, a0, a1, 6.4 * k + 0.6, SOUL, k, 0.68, 3);
    slash(p, 4, -12, 25, a0 + 0.3, a1 - 0.12, 2.2 * k, STEEL, k, 0.68, 8);
  }),

  // ── Oathbound Sentinel ───────────────────────────────────────────────────
  // From high behind, straight down; the floor answers where the axe lands.
  cinderCleave: once(10, 24, 408, HOTS, (o) => {
    o.lights.add(34, -8, 40, EMBER[3], 0.6, 0.34);
    sparksUp(o, 22, 40, -2, 170, 210, 0.07);
    dust(o, 9, 38, 10, 70, 0.07);
  }, (p, u) => {
    const k = tail(u, 0.3), a1 = -2.25 + 2.53 * out4(clamp01(u * 3.4)), a0 = -2.4 + 2.62 * out3(clamp01((u - 0.1) / 0.42));
    if (a1 - a0 > 0.1) {
      slash(p, 4, -14, 41, a0, a1, 8 * k + 0.8, FIRE, k, 0.84, 2);
      slash(p, 4, -14, 30, a0 + 0.2, a1 - 0.06, 2.8 * k, STEEL, k, 0.84, 6);
    }
    if (u < 0.18) return;
    const g = (u - 0.18) / 0.82, gk = tail(g, 0.3), h = new Heat(), lift = out3(clamp01(g * 4)) * (1 - clamp01((g - 0.5) * 2.4));
    cracks(p, 40, 0, 26, out3(clamp01(g * 3)), FIRE, { seed: 8, arms: 7, hot: gk });
    for (const s of [-1, 1]) slab(p, 40 + s * 9, 1, 8, 10 * lift, s * 0.5 * lift, STONE_RAMP, EMBER[4]);
    for (let i = -2; i <= 2; i++) h.lick(40 + i * 5, 1, (22 - Math.abs(i) * 5) * out4(clamp01(g * 5)) * (1 - g * 0.6), 3.4, i * 5, g * 14 + i);
    h.draw(p, FIRE, { grain: 0.24, rise: g * 40, eat: clamp01((g - 0.2) / 0.55), gain: 1.5 });
    if (g < 0.2) flare(p, 40, -5, 20 * (1 - g * 3), 1, EMBER);
  }),
  emberSpike: once(10, 24, 509, HOTS, (o) => {
    sparksUp(o, 14, 0, -8, 85, 180);
    o.lights.add(0, -14, 26, EMBER[3], 0.5, 0.3);
    for (let i = 0; i < 7; i++) o.bits.add({ kind: B.SHARD, x: o.R.range(-5, 5), y: o.R.range(-26, -6), vx: o.R.range(-65, 65), vy: o.R.range(-155, -55), a: o.R.range(0, TAU), va: o.R.range(-10, 10), s: o.R.range(2, 3.2), ramp: i % 2 ? STONE_RAMP : EMBER.slice(0, 5), g: 640, drag: 0.4, bounce: 0.35, life: o.R.range(0.3, 0.42) });
  }, (p, u) => {
    const grow = out4(clamp01(u * 5.2)) * (u > 0.46 ? clamp01(1 - (u - 0.46) / 0.3) : 1), h = new Heat();
    cracks(p, 0, 0, 18, clamp01(u * 6), FIRE, { seed: 12, arms: 7, hot: tail(u, 0.4) });
    for (const s of [-1, 1]) h.lick(s * 4, 1, 26 * grow, 5, s * 7, u * 18 + s);
    h.draw(p, FIRE, { grain: 0.26, rise: u * 40, eat: clamp01((u - 0.12) / 0.4), gain: 1.4 });
    magmaSpire(p, -7, 0, 21 * grow, 7, -5, 1, u < 0.14);
    magmaSpire(p, 7, 0, 24 * grow, 7, 5, 1, u < 0.14);
    magmaSpire(p, 0, 1, 40 * grow, 11, 1, 1, u < 0.18);
  }),

  // ── The Forgotten Guardian ───────────────────────────────────────────────
  // The hall's own flagstones stood on edge around the blow.
  guardSlam: once(12, 24, 610, HOTS, (o) => {
    o.lights.add(0, -6, 54, EMBER[3], 0.6, 0.38);
    sparksUp(o, 32, 0, 0, 230, 220);
    dust(o, 15, 0, 26, 90);
    rubble(o, 10, 0, 14, 120, 200);
  }, (p, u) => {
    const k = tail(u, 0.3), run = out4(clamp01(u * 1.6)), stand = out4(clamp01(u * 4)) * (1 - clamp01((u - 0.4) / 0.4)), h = new Heat();
    band(p, 0, 0, 12 + 44 * run, 0.17, 6 * k + 0.6, k, EMBER, undefined, u < 0.3);
    cracks(p, 0, 0, 54, run, FIRE, { seed: 21, arms: 9, sy: 0.16, hot: tail(u, 0.25) });
    for (const i of [-3, 3, -2, 2, -1, 1]) slab(p, i * 13 * (0.7 + 0.3 * run), 1, 13 - Math.abs(i), (21 - Math.abs(i) * 3.6) * stand, i * 0.2 * stand, STONE_RAMP, EMBER[4]);
    for (let i = -3; i <= 3; i++) h.lick(i * 6, 1, (34 - Math.abs(i) * 5) * out4(clamp01(u * 5)), 4.4, i * 5, u * 16 + i * 2);
    h.draw(p, FIRE, { grain: 0.26, rise: u * 50, eat: clamp01((u - 0.14) / 0.36), gain: 1.5 });
    if (u < 0.2) flare(p, 0, -7, 32 * (1 - u * 3), 1, EMBER);
  }),
  guardSweep: once(9, 26, 611, HOTS, (o) => {
    o.lights.add(36, -14, 40, EMBER[3], 0.55, 0.26);
    for (let i = 0; i < 22; i++) o.ps.spawn(P.SPARK, o.R.range(6, 58), o.R.range(-24, -4), o.R.range(60, 220), o.R.range(-80, 15), o.R.range(0.18, 0.4));
  }, (p, u) => {
    const k = tail(u, 0.26), a1 = -1.05 + 2.15 * out4(clamp01(u * 3.2)), a0 = -1.2 + 2.3 * out3(clamp01((u - 0.08) / 0.5));
    if (a1 - a0 < 0.1) return;
    slash(p, 2, -14, 57, a0, a1, 10.5 * k + 0.8, FIRE, k, 0.42, 4);
    slash(p, 2, -14, 41, a0 + 0.2, a1 - 0.1, 3.4 * k, STEEL, k, 0.42, 9);
  }),
  // What the shoulder pushes in front of it: a prow of fire, and rags of it torn off behind.
  guardCharge: looped((p, u) => {
    const h = new Heat();
    for (let i = 0; i < 6; i++) {
      const y = -30 + i * 5.6, w = S(u * TAU + i * 1.6), l = 30 + 8 * ((i * 7) % 3), o = Math.abs(y + 16);
      h.limb([[42 - o * 1.1, -16 + (y + 16) * 0.62, 4.6], [22 - o * 0.6, y + w * 1.4, 4.4], [42 - l - o, y * 1.05 + w * 3.4 + 2, 0.4]], 0.85);
    }
    h.limb([[47, -16, 2], [38, -16, 7]]).draw(p, FIRE, { grain: 0.36, rise: u * 26, gain: 1.4, seed: 6 });
    for (let i = 0; i < 5; i++) {
      const k = (u + i * 0.21) % 1, x = 20 - k * 38;
      p.line(x, -30 + i * 7, x - 9 * (1 - k), -30 + i * 7, i % 2 ? EMBER[5] : EMBER[3]);
    }
    p.glow(36, -16, 18, EMBER[3], 0.36);
  }),
  // The roar: two fronts tearing away to left and right, and the crown of the helm alight.
  guardRoar: once(12, 22, 613, HOTS, (o) => {
    const { R, ps } = o;
    o.lights.add(0, -28, 60, EMBER[4], 0.6, 0.45);
    for (let i = 0; i < 34; i++) ps.spawn(i % 3 ? P.SPARK : P.EMBER, (i % 2 ? 1 : -1) * R.range(4, 16), R.range(-44, -8), (i % 2 ? 1 : -1) * R.range(120, 310), R.range(-110, 40), R.range(0.18, 0.48));
    dust(o, 16, 0, 20, 190);
  }, (p, u) => {
    const k = tail(u, 0.3), run = out4(u), h = new Heat();
    band(p, 0, 0, 12 + 56 * run, 0.18, 5.5 * k + 0.6, k, EMBER, undefined, u < 0.3);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const lag = clamp01(run - i * 0.2), r = 18 + 30 * lag, x = s * (4 + 22 * lag), m = s > 0 ? 0 : PI, w = (7 - i * 1.8) * k * lag, wide = 1.15 - i * 0.16;
      if (lag < 0.1) continue;
      slash(p, x, -28, r, m - wide, m + 0.06, w, i ? BLOODFIRE : FIRE, k, 0.95, 3 + i * 5);
      slash(p, x, -28, r, m + wide, m - 0.06, w, i ? BLOODFIRE : FIRE, k, 0.95, 4 + i * 5);
    }
    for (let i = -3; i <= 3; i++) h.lick(i * 4.4, -38 + Math.abs(i) * 1.6, (30 - Math.abs(i) * 5) * out3(clamp01(u * 4)), 3.8, i * 5, u * 20 + i * 1.7);
    h.draw(p, FIRE, { grain: 0.26, rise: u * 60, eat: clamp01((u - 0.3) / 0.45), gain: 1.45 });
  }),
  // The shadow of the leap: the floor already breaking where he will come down.
  craterMark: looped((p, u) => {
    const beat = 0.5 + 0.5 * S(u * TAU), shut = (u * 2) % 1;
    cracks(p, 0, 0, 41, 1, BLOODFIRE, { seed: 31, arms: 10, sy: 0.2, hot: 0.55 + 0.45 * beat });
    band(p, 0, 0, 40 * (1 - shut * 0.72), 0.2, 3.4, 0.9 - shut * 0.3, EMBER);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.tri(s * (43 - i * 5), -3 + i, s * (43 - i * 5), 3 - i, s * (37 - i * 5), 0, i ? EMBER[4] : EMBER[6]);
    for (let i = 0; i < 9; i++) {
      const k = (u + i / 9) % 1;
      if (k < 0.8) p.line(((i * 19) % 72) - 36, -k * 20, ((i * 19) % 72) - 36, -k * 20 - 2, i % 2 ? EMBER[5] : BLOOD[3]);
    }
    p.glow(0, -2, 34, BLOOD[3], 0.24 + 0.1 * beat);
  }),
  emberCrater: once(14, 24, 615, HOTS, (o) => {
    o.lights.add(0, -16, 70, EMBER[4], 0.65, 0.5);
    sparksUp(o, 44, 0, 0, 290, 320);
    smoke(o, 14, 0, -4, 30, 62, 6.4, 0.12);
    rubble(o, 14, 0, 24, 165, 260);
  }, (p, u) => {
    const k = tail(u, 0.34), run = out4(u), grow = out4(clamp01(u * 5)) * (u > 0.44 ? clamp01(1 - (u - 0.44) / 0.34) : 1), h = new Heat();
    band(p, 0, 0, 16 + 56 * run, 0.17, 7 * k + 0.6, k, EMBER, undefined, u < 0.26);
    cracks(p, 0, 0, 66, run, FIRE, { seed: 40, arms: 11, sy: 0.17, hot: tail(u, 0.3) });
    for (const i of [-4, 4]) slab(p, i * 13, 1, 15, 19 * grow, i * 0.15 * grow, STONE_RAMP, EMBER[4]);
    for (let i = -4; i <= 4; i++) h.lick(i * 7, 2, (74 - Math.abs(i) * 13) * out4(clamp01(u * 4.4)), 9 - Math.abs(i), i * 6, u * 17 + i * 1.9);
    h.blob(0, -8, 24, 0.9, 0.7).draw(p, FIRE, { grain: 0.34, rise: u * 80, eat: clamp01((u - 0.16) / 0.46), gain: 1.6, size: 5, seed: 8 });
    for (const i of [-3, 3, -2, 2, -1, 1]) magmaSpire(p, i * 12, 1, (50 - Math.abs(i) * 9) * grow, 10, i * 5.4, 1, u < 0.16);
    if (u < 0.2) flare(p, 0, -16, 50 * (1 - u * 3), 1, EMBER);
  }),
  // One of the swords the hall was built on, driven up red-hot through the floor.
  pyrePillar: once(14, 24, 616, HOTS, (o) => {
    o.lights.add(0, -46, 54, EMBER[3], 0.6, 0.46);
    sparksUp(o, 32, 0, -10, 100, 280);
    smoke(o, 14, 0, -40, 13, 56, 5.4, 0.24);
  }, (p, u) => {
    const up = out4(clamp01(u * 4.4)), gone = clamp01((u - 0.5) / 0.46), H = 100 * up, h = new Heat(), heat = clamp01(1.15 - u * 1.5);
    cracks(p, 0, 0, 30, clamp01(u * 5), FIRE, { seed: 51, arms: 8, hot: tail(u, 0.4) });
    for (let i = -2; i <= 2; i++) h.lick(i * 5.4, 2, (92 - Math.abs(i) * 24) * up * (1 - gone * 0.5), 7.4 - Math.abs(i) * 0.8, i * 4 + S(u * 9 + i) * 3, u * 22 + i * 1.7);
    h.draw(p, FIRE, { grain: 0.4, rise: u * 90, eat: 0.12 + clamp01((u - 0.3) / 0.55) * 0.85, gain: 1.35, size: 5, seed: 13 });
    // The blade: a dark spine, a lit edge, letters burning in the fuller.
    const c = heat > 0.75 ? [EMBER[5], EMBER[7], EMBER[7], EMBER[4]] : heat > 0.4 ? [EMBER[2], EMBER[5], EMBER[6], EMBER[1]] : heat > 0.1 ? [STONE_RAMP[1], EMBER[3], EMBER[4], STONE_RAMP[0]] : [STONE_RAMP[1], STONE_RAMP[4], EMBER[3], STONE_RAMP[0]], a = 1 - gone;
    p.poly([[-7, 1], [-6, -H + 18], [0, -H - 1], [6, -H + 18], [7, 1]], c[3], a);
    p.poly([[-6, 1], [-5, -H + 18], [0, -H + 1], [0, 1]], c[1], a);
    p.poly([[0, 1], [0, -H + 1], [5, -H + 18], [6, 1]], c[0], a);
    p.line(0, 0, 0, -H + 16, c[3], a);
    for (let y = 10; y < H - 24; y += 9) for (const [x0, y0, x1, y1] of (y / 9) & 1 ? [[-2, 0, 2, -3], [2, -3, 2, 1]] : [[-2, -3, 2, 0], [-2, -3, -2, 1]]) p.line(x0, -y + y0, x1, -y + y1, c[2], a);
    if (u < 0.18) flare(p, 0, -10, 30 * (1 - u * 4), 1, EMBER);
  }),
  // Everything that burns in the hall drawn in to the breastplate.
  cruciblePull: looped((p, u) => {
    band(p, 0, 13, 68, 0.16, 3.6, 0.95, BLOOD, undefined, true);
    band(p, 0, 13, 66 * (1 - u) + 4, 0.16, 3, 0.8, EMBER);
    const h = new Heat();
    for (let i = 0; i < 12; i++) {
      const k = (u + i / 12) % 1;
      const at = (d, w) => {
        const q = Math.max(0, k - d), a = i * 2.399 + q * 2.8, r = 64 * (1 - q) ** 1.2 + 3;
        return [C(a) * r, 14 * (1 - q) - 22 * q + S(a) * r * 0.26, w];
      };
      h.limb([at(0.17, 0.3), at(0.08, 1.4 + k), at(0, 1.8 + k * 1.7)], 0.5 + 0.5 * k);
    }
    for (let i = 0; i < 5; i++) h.lick((i - 2) * 3.4, -16, 20 + 5 * S(u * TAU * 2 + i * 2), 4.2, (i - 2) * 3, u * TAU + i);
    h.blob(0, -21, 11 + 1.5 * S(u * TAU * 2)).draw(p, FIRE, { grain: 0.24, rise: u * 26, gain: 1.5 });
    p.glow(0, -22, 32, EMBER[3], 0.34);
  }),
  // And let go: a ragged wall of fire, black at the heart.
  cinderNova: once(14, 24, 618, HOTS, (o) => {
    const { R, ps } = o;
    o.lights.add(0, -14, 80, EMBER[4], 0.65, 0.5);
    for (let i = 0; i < 52; i++) {
      const a = R.range(0, TAU), s = R.range(120, 360);
      ps.spawn(i % 3 ? P.SPARK : P.EMBER, C(a) * 10, -14 + S(a) * 8, C(a) * s, S(a) * s * 0.7, R.range(0.16, 0.52));
    }
    for (let i = 0; i < 16; i++) {
      const a = R.range(0, TAU), s = R.range(35, 125);
      ps.spawn(P.SMOKE, C(a) * 18, -14 + S(a) * 12, C(a) * s, S(a) * s * 0.6 - 24, R.range(0.3, 0.56), 0, R.range(4, 7), 0.08);
    }
  }, (p, u) => {
    const run = out4(clamp01(u * 1.8)), r = 58 * run, k = tail(u, 0.3), gone = clamp01((u - 0.26) / 0.6), sy = 0.68, h = new Heat();
    band(p, 0, 16, r * 1.04, 0.2, 5 * k + 0.6, k * 0.9, EMBER);
    if (u < 0.5) new Heat().blob(0, -14, r * 0.8, 1, sy).draw(p, ['#120c14', '#1b131c', '#2a1a20', '#3a2024'], { grain: 0.5, eat: u * 1.5, gain: 1.4, size: 6 });
    h.ring(0, -14, r * 0.92, 5 + 14 * (1 - run) + 7 * k, sy, 1, 0.24, 5);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + S(i * 4.7) * 0.16, l = r * (1.12 + 0.24 * (i % 3) * 0.5), b = r * 0.78, c = a + 0.22;
      h.limb([[C(a) * b, -14 + S(a) * b * sy, 7.5 * k + 1], [C(a) * (b + l) * 0.5, -14 + S(a) * (b + l) * 0.5 * sy, 5 * k + 0.6], [C(c) * l, -14 + S(c) * l * sy, 0.4]]);
    }
    if (u < 0.2) h.blob(0, -14, 30, 1, 0.8);
    h.draw(p, FIRE, { grain: 0.34, rise: u * 40, eat: gone * 0.95, gain: 1.55 - 0.3 * u, size: 5, seed: 17 });
    if (u < 0.16) flare(p, 0, -14, 56 * (1 - u * 3), 1, EMBER);
  }, 26),
  // A splinter of the breastplate, still burning, end over end.
  emberShard: looped((p, u) => {
    const a = u * TAU, h = new Heat();
    for (let i = 0; i < 3; i++) h.limb([[0, 0, 4.4], [-6, -3 + i * 3 + S(a + i * 2), 2.6], [-12 - (i % 2) * 2, -5 + i * 4 + S(a + i * 2) * 2, 0.3]], 0.8);
    h.draw(p, FIRE, { grain: 0.26, rise: u * 13 });
    const pts = [[8.5, 1], [1.5, 3.4], [-7, 2], [-3.5, -2.6], [3, -4]].map(([x, y]) => [x * C(a) - y * S(a), x * S(a) + y * C(a)]);
    p.poly(pts, STONE_RAMP[1]);
    p.poly([pts[0], pts[1], [0, 0]], EMBER[6]);
    p.poly([pts[3], pts[4], [0, 0]], STONE_RAMP[3]);
    p.polyline([...pts, pts[0]], EMBER[4]);
    p.line(...pts[1], ...pts[0], EMBER[7]);
    p.glow(0, 0, 11, EMBER[3], 0.4);
  }),
};

const EMBERS = '#cf6a2c';
const ids = Object.keys(CRYPT_FX);
const width = Math.max(...ids.map((id) => CRYPT_FX[id].w * CRYPT_FX[id].frames));
const height = ids.reduce((n, id) => n + CRYPT_FX[id].h, 0);
const sheet = new Pixmap(width, height);

for (const id of ids) {
  const { w, h, ox, oy, frames, fps, loop } = CRYPT_FX[id];
  const src = FX[id];
  if (!src) throw new Error(`No effect written for ${id}`);
  const duration = frames / fps;
  const meta = { name: id, duration, loop, size: [w, h], origin: [ox, oy], fps };
  const mod = src.create
    ? { meta, create: src.create }
    : { meta, draw: (p, t) => src.draw(p, loop ? (t / duration) % 1 : Math.min(1, t / duration)) };
  const fx = createFx(mod, { x: ox, y: oy, light: 0.44 });
  const frame = createFrame(w, h);
  const tile = new Pixmap(w, h);
  if (!loop) fx.update(0.35 / fps);
  for (let f = 0; f < frames; f++) {
    if (f) for (let i = 0; i < 4; i++) fx.update(1 / fps / 4);
    fx.draw(clearFrame(frame));
    tile.data.fill(0);
    composite(frame, tile.data);
    // The very last of it: two motes, where a slower fade would have left a grid of dots.
    if (!loop && !tile.data.some((v) => v)) for (const [x, y] of [[-3, -6 - f], [5, -3 - f]]) tile.set(ox + x, oy + y, hex(EMBERS));
    if (!tile.data.some((v) => v)) throw new Error(`${id}: frame ${f} is empty`);
    sheet.blit(tile, f * w, CRYPT_FX_ROWS[id]);
  }
}

writeFileSync(new URL('../src/game/world/crypt-fx.png', import.meta.url), encodePNG(sheet));

if (process.argv[2]) {
  const scale = 2;
  const maxW = Math.min(1400, width);
  const back = new Pixmap(maxW * scale, height * scale);
  back.rect(0, 0, back.w, back.h, hex('#101116'));
  for (const id of ids) {
    const rowY = CRYPT_FX_ROWS[id];
    back.hline(0, back.w - 1, rowY * scale, hex('#24252f'));
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < maxW; x++) {
      const c = sheet.get(x, y);
      if (!(c & 255)) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          back.set(x * scale + dx, y * scale + dy, c);
        }
      }
    }
  }
  writeFileSync(process.argv[2], encodePNG(back));
}

console.log(`crypt-fx.png ${width}x${height}, ${ids.length} effects`);
