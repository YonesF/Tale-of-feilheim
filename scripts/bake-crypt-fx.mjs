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
import {
  B,
  Bits,
  Lights,
  P,
  PF,
  Particles,
  Rng,
  TAU,
  band,
  clearFrame,
  composite,
  createFrame,
  createFx,
  fit,
  flare,
  sparkle,
} from '../../pixelfx/src/core/index.js';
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

const out3 = (t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 3;
const out4 = (t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 4;
const tail = (u, from = 0.5) => Math.max(0, Math.min(1, (1 - u) / (1 - from)));

/** Tapering comet-headed crescent arc: white-hot core on the leading rim, deep ember/violet trail behind. */
function bladeArc(p, x, y, r, a0, a1, w, c, k = 1, sy = 1) {
  const n = Math.max(10, Math.ceil(Math.abs(a1 - a0) * r * 1.7));
  const top = c.length - 1;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const a = a0 + (a1 - a0) * u;
    const thick = w * Math.sin(Math.PI * u ** 0.72) ** 0.75 * (0.22 + 0.78 * u);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let o = -thick; o <= thick; o += 0.5) {
      const d = (o + thick) / (2 * thick + 0.01);
      const col =
        d > 0.82 && u > 0.35
          ? c[top]
          : d > 0.62
            ? c[top - 1]
            : d > 0.36
              ? c[Math.max(1, top - 3)]
              : c[Math.max(1, top - 5)];
      // Solid core pixels on active frames; thin out in width rather than heavy checkerboard.
      const alpha = k > 0.55 ? (d > 0.18 ? 1 : d * 4) : k * 1.6 * (0.3 + 0.7 * u);
      p.dot(x + ca * (r + o), y + sa * (r + o) * sy, col, Math.min(1, alpha));
    }
    if (i % 6 === 0 && u > 0.25) p.glow(x + ca * r, y + sa * r * sy, w * 2.1 + 4, c[top - 2], 0.28 * k * u);
  }
  const hx = x + Math.cos(a1) * r;
  const hy = y + Math.sin(a1) * r * sy;
  sparkle(p, hx, hy, Math.max(1.5, w * 0.7 * k), c[top], c[top - 2], 0.65 * k);
}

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

/**
 * Organic flame column that erupts fast, narrows and cools into solid stepped fire bands (never a flat
 * checkerboard mesh!), tapering into flickering forked tongues at its crown.
 */
function flameColumn(p, maxH, maxW, u, seed, outerCol) {
  const rise = out4(Math.min(1, u * 5.0));
  const burn = u < 0.42 ? 1 : Math.max(0, 1 - (u - 0.42) / 0.46); // column narrows to 0 by u = 0.88
  if (burn <= 0.02) return 0;
  const h = maxH * rise * (0.45 + 0.55 * burn ** 0.5);
  const heat = Math.max(0, 1 - u * 1.15); // cools color bands as flame dies
  for (let y = 0; y < h; y++) {
    const v = y / Math.max(1, h);
    // Natural flame taper: wide near base, narrows sharply into a licking tip over the top 30%.
    const tipTaper = v > 0.68 ? Math.max(0, 1 - ((v - 0.68) / 0.32) ** 1.45) : 1;
    const bodyProfile = (0.72 + 0.38 * Math.sin(v * Math.PI * 0.95 + 0.25)) * tipTaper;
    const ripple = Math.sin(y * 0.34 - u * 24 + seed) * 1.6 + Math.cos(y * 0.19 - u * 16 + seed * 2) * 1.1;
    const sway = Math.sin(v * 6.5 - u * 14 + seed) * (1.5 + v * 3.2);
    const hw = Math.max(0, (maxW * bodyProfile + ripple * tipTaper) * burn ** 0.72);
    if (hw < 0.6) continue;
    // Hard-stepped pixel fire bands: outer shadow/crimson -> ember -> gold -> white-hot inner core.
    p.line(sway - hw, -y, sway + hw, -y, v > 0.72 ? outerCol : EMBER[1], 1);
    if (hw > 1.2) p.line(sway - hw * 0.78, -y, sway + hw * 0.78, -y, heat > 0.25 ? EMBER[3] : EMBER[2], 1);
    if (hw > 2.2 && heat > 0.18) p.line(sway - hw * 0.52, -y, sway + hw * 0.52, -y, heat > 0.4 ? EMBER[5] : EMBER[4], 1);
    if (hw > 3.2 && heat > 0.38 && v < 0.78) {
      p.line(sway - hw * 0.24, -y, sway + hw * 0.24, -y, u < 0.14 ? EMBER[7] : EMBER[6], 1);
    }
  }
  // Forked licking flame wisps peeling off the upper flanks
  if (burn > 0.25) {
    for (const side of [-1, 1]) {
      const ly = h * (0.58 + 0.14 * Math.sin(u * 12 + side + seed));
      const lx = side * (maxW * 0.55 * burn + 2.5);
      p.tri(lx - side * 2, -ly + 6, lx + side * 2, -ly + 3, lx + side * 4.5, -ly - 8 * burn, heat > 0.35 ? EMBER[4] : EMBER[2], 1);
    }
  }
  p.glowLine(0, -6, 0, -h * 0.85, maxW * 1.5, EMBER[3], 0.42 * burn);
  return h;
}

const looped = (draw) => ({ draw });

const FX = {
  // ── 1. Ashen Acolyte: Censer Gather (loop) ───────────────────────────────
  cinderGather: looped((p, u) => {
    for (let i = 0; i < 12; i++) {
      const k = (u + i / 12) % 1;
      const a = i * 2.399 + k * 1.85;
      const r = 18 * (1 - k) ** 1.35 + 2.5;
      const r0 = r + 5.5 * (1 - k);
      const col = i % 3 === 0 ? MYSTIC[5] : k > 0.65 ? EMBER[6] : EMBER[4];
      p.line(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r, Math.sin(a) * r, col, Math.min(1, k * 3.2));
      if (i % 2 === 0) p.glow(Math.cos(a) * r, Math.sin(a) * r, 3.5, i % 3 === 0 ? MYSTIC[4] : EMBER[3], 0.35 * k);
    }
    band(p, 0, 0, 5.5 + 1.4 * Math.sin(u * TAU), 1, 1.6, 0.85, EMBER, undefined, true);
    sparkle(p, 0, 0, 3.5 + 1.8 * Math.sin(u * TAU * 2), EMBER[7], EMBER[4], 0.72);
    p.glow(0, 0, 15, EMBER[3], 0.48);
  }),

  // ── 2. Ashen Acolyte: Cinder Orb projectile (loop) ───────────────────────
  cinderOrb: looped((p, u) => {
    for (let i = 0; i < 3; i++) {
      const a0 = u * TAU + (i * TAU) / 3;
      bladeArc(p, 0, 0, 8.2, a0, a0 + 2.1, 1.8, i === 2 ? MYSTIC : EMBER, 0.92);
    }
    for (let i = 0; i < 6; i++) {
      const k = (u + i / 6) % 1;
      const y = Math.sin(i * 2.5 + u * TAU) * 4.8;
      const x = -2 - k * 12;
      p.line(x, y, x - 4 * (1 - k), y * 0.7, i % 2 ? EMBER[4] : MYSTIC[5], 1 - k);
    }
    p.disc(0, 0, 6.2, EMBER[2], 0.62);
    p.circle(0, 0, 4.4, EMBER[4]);
    p.circle(0.5, -0.5, 2.7, EMBER[6]);
    p.px(1, -1, EMBER[7]);
    sparkle(p, 1, -1, 3 + (Math.floor(u * 4) % 2), EMBER[7], EMBER[5], 0.62);
    p.glow(0, 0, 14, EMBER[3], 0.55);
  }),

  // ── 3. Ash Rune floor telegraph (loop) ───────────────────────────────────
  ashRune: looped((p, u) => {
    const pulse = 0.75 + 0.25 * Math.sin(u * TAU);
    band(p, 0, 0, 19, 0.24, 2.2, 0.94 * pulse, EMBER, undefined, pulse > 0.9);
    band(p, 0, 0, 12.5, 0.24, 1.4, 0.78, BLOOD);
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + u * TAU * 0.5;
      const rx = Math.cos(a) * 16;
      const ry = Math.sin(a) * 16 * 0.24;
      p.px(rx, ry, EMBER[6]);
      p.px(rx, ry - 1, EMBER[4]);
    }
    for (let i = 0; i < 8; i++) {
      const k = (u + i / 8) % 1;
      const x = ((i * 11) % 30) - 15;
      const y = -k * 18;
      p.line(x, y, x, y - 3.5 * (1 - k), i % 3 === 0 ? MYSTIC[5] : EMBER[5], (1 - k) * 0.9);
    }
    p.glow(0, -2, 20, EMBER[3], 0.44 * pulse);
  }),

  // ── 4. Ashen Acolyte: Ember Pillar eruption (one-shot) ───────────────────
  emberPillar: {
    create() {
      const R = new Rng(104);
      const ps = new Particles({
        rng: R,
        ground: () => 0,
        sparks: ['#ffffff', '#fde3a0', '#e88b42', '#9c4520'],
      });
      const lights = new Lights();
      lights.add(0, -24, 38, EMBER[3], 0.9, 0.34);
      for (let i = 0; i < 24; i++) {
        ps.spawn(P.SPARK, R.range(-10, 10), R.range(-22, -2), R.range(-85, 85), R.range(-230, -65), R.range(0.16, 0.44));
      }
      for (let i = 0; i < 16; i++) {
        ps.spawn(P.FIRE, R.range(-8, 8), R.range(-54, -8), R.range(-18, 18), R.range(-95, -35), R.range(0.14, 0.28), 0, R.range(1.8, 3.2), R.range(0.06, 0.22), PF.SMOKES);
      }
      for (let i = 0; i < 14; i++) {
        ps.spawn(P.SMOKE, R.range(-10, 10), R.range(-60, -14), R.range(-16, 16), R.range(-44, -14), R.range(0.24, 0.48), 0, R.range(2.6, 4.8), R.range(0.08, 0.22));
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (12 / 24));
          const k = tail(u, 0.35);
          ps.draw(p, 'back');
          band(p, 0, 0, 9 + 11 * out3(u), 0.24, 3 * k + 0.5, k, EMBER, undefined, u < 0.22);
          flameColumn(p, 74, 10.5, u, 1.3, MYSTIC[3]);
          if (u < 0.2) flare(p, 0, -10, 22 * (1 - u * 4.2), 1, EMBER);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // ── 5. Crypt Wraith: Phantom Mist burst (one-shot) ───────────────────────
  wraithMist: {
    create() {
      const R = new Rng(205);
      const ps = new Particles({
        rng: R,
        ground: () => 0,
        sparks: ['#ffffff', '#e7dfce', '#b39cd0', '#665080'],
        haze: '#665080',
      });
      const lights = new Lights();
      lights.add(0, -18, 34, MYSTIC[4], 0.8, 0.34);
      for (let i = 0; i < 20; i++) {
        const a = R.range(0, TAU);
        const s = R.range(22, 92);
        ps.spawn(P.VAPOUR, Math.cos(a) * 5, -16 + Math.sin(a) * 9, Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.45 - 26, R.range(0.18, 0.44), i % 3 ? MYSTIC[3] : MYSTIC[4], R.range(3.2, 6.8));
      }
      for (let i = 0; i < 22; i++) {
        const a = R.range(0, TAU);
        const s = R.range(48, 155);
        ps.spawn(i % 2 ? P.MOTE : P.SPARK, R.range(-6, 6), R.range(-26, -6), Math.cos(a) * s, Math.sin(a) * s - 22, R.range(0.14, 0.38), i % 3 ? MYSTIC[5] : MYSTIC[6], 1.4);
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (10 / 22));
          const k = tail(u, 0.3);
          ps.draw(p, 'back');
          // Soft translucent soul cloud + curling spectral ribbons
          p.disc(0, -16 - u * 8, 13 * (0.4 + 0.6 * out3(u)), MYSTIC[2], 0.42 * k);
          band(p, 0, -2, 6 + 19 * out3(u), 0.25, 2.6 * k + 0.5, k * 0.92, MYSTIC, undefined, u < 0.24);
          for (let i = -2; i <= 2; i++) {
            const x = i * 5.2;
            const h = (28 - Math.abs(i) * 4) * out3(Math.min(1, u * 2.2));
            for (let y = 0; y < h; y++) {
              const v = y / Math.max(1, h);
              p.dot(x + Math.sin(v * 5 + i + u * 9) * 2.4, -y - 2, v < 0.35 ? MYSTIC[6] : MYSTIC[4], k * (1 - v * 0.65));
            }
          }
          if (u < 0.26) flare(p, 0, -16, 20 * (1 - u * 3.4), 0.95, MYSTIC);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // ── 6. Crypt Wraith: Phantom Omen destination mark (loop) ────────────────
  wraithOmen: looped((p, u) => {
    p.disc(0, -14, 11 + 2 * Math.sin(u * TAU), MYSTIC[1], 0.34);
    band(p, 0, 0, 15, 0.26, 2.2, 0.92, MYSTIC, undefined, true);
    band(p, 0, 0, 8 + 4 * Math.sin(u * TAU), 0.26, 1.4, 0.78, MYSTIC);
    for (let i = 0; i < 7; i++) {
      const k = (u + i / 7) % 1;
      const a = i * 1.15 + u * TAU;
      const x = Math.cos(a) * 12 * (1 - k * 0.55);
      const y = -k * 32;
      p.line(x, y, x * 0.82, y - 5.5 * (1 - k * 0.4), i % 2 ? MYSTIC[6] : MYSTIC[4], Math.sin(k * Math.PI));
      if (i % 2 === 0) p.glow(x, y, 4.5, MYSTIC[4], 0.38 * Math.sin(k * Math.PI));
    }
    sparkle(p, 0, -16 + Math.sin(u * TAU) * 3, 4, MYSTIC[7], MYSTIC[5], 0.75);
    p.glow(0, -12, 18, MYSTIC[3], 0.45);
  }),

  // ── 7. Crypt Wraith: Soul Scythe slash (one-shot, faces right) ───────────
  soulScythe: {
    create() {
      const R = new Rng(307);
      const ps = new Particles({ rng: R, sparks: ['#ffffff', '#e7dfce', '#b39cd0', '#4c3b63'] });
      const lights = new Lights();
      lights.add(24, -12, 34, MYSTIC[4], 0.85, 0.26);
      for (let i = 0; i < 20; i++) {
        const a = R.range(-1.3, 1.0);
        const s = R.range(70, 200);
        ps.spawn(P.MOTE, 8 + Math.cos(a) * 24, -12 + Math.sin(a) * 16, Math.cos(a) * s, Math.sin(a) * s, R.range(0.12, 0.32), i % 2 ? MYSTIC[6] : MYSTIC[4], 1.3);
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (9 / 26));
          const k = tail(u, 0.28);
          const a1 = -1.9 + 3.15 * out4(Math.min(1, u * 2.6));
          const a0 = -2.05 + 2.7 * out3(Math.max(0, u * 1.55 - 0.3));
          bladeArc(p, 4, -12, 34, a0, a1, 5.4 * k + 0.6, MYSTIC, k, 0.68);
          bladeArc(p, 4, -12, 27, a0 + 0.14, a1 - 0.04, 2.3 * k + 0.3, STEEL, k * 0.82, 0.68);
          if (u < 0.22) flare(p, 26, -12, 18 * (1 - u * 4), 0.9, MYSTIC);
          ps.draw(p);
          lights.draw(p);
        },
      };
    },
  },

  // ── 8. Oathbound Sentinel: Cinder Cleave (one-shot, faces right) ─────────
  cinderCleave: {
    create() {
      const R = new Rng(408);
      const ps = new Particles({
        rng: R,
        ground: () => 0,
        sparks: ['#ffffff', '#fde3a0', '#e88b42', '#873838'],
      });
      const lights = new Lights();
      lights.add(34, -8, 42, EMBER[3], 0.95, 0.32);
      // Delay floor sparks and dust until the blade actually strikes stone (~0.08 s)!
      for (let i = 0; i < 24; i++) {
        ps.spawn(P.SPARK, R.range(24, 46), -3, R.range(-120, 190), R.range(-210, -45), R.range(0.14, 0.34), undefined, 1, 0.07);
      }
      for (let i = 0; i < 10; i++) {
        ps.spawn(P.DUST, R.range(24, 46), -2, R.range(-48, 72), R.range(-26, -6), R.range(0.2, 0.38), '#50515f', R.range(2.6, 4.6), 0.07);
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          if (t >= 0.07) lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (10 / 24));
          const k = tail(u, 0.3);
          // Overhead smash from high back (-2.25) straight down into stone (+0.28)
          const a1 = -2.25 + 2.53 * out4(Math.min(1, u * 3.4));
          const a0 = -2.3 + 2.58 * out3(Math.max(0, Math.min(1, (u - 0.1) / 0.42)));
          ps.draw(p, 'back');
          if (a1 - a0 > 0.08) {
            bladeArc(p, 4, -14, 40, a0, a1, 7.2 * k + 0.8, EMBER, k, 0.84);
            bladeArc(p, 4, -14, 33, a0 + 0.08, a1, 3.2 * k + 0.4, STEEL, k * 0.88, 0.84);
          }
          // Ground shock & white-hot impact flare strictly on contact (u >= 0.18)
          if (u >= 0.18) {
            const g = (u - 0.18) / 0.82;
            const gk = tail(g, 0.25);
            band(p, 40, 0, 5 + 19 * out3(g), 0.22, 3.2 * gk + 0.5, gk, EMBER, undefined, g < 0.22);
            if (g < 0.26) flare(p, 40, -5, 22 * (1 - g * 3.4), 1, EMBER);
          }
          ps.draw(p, 'front');
          if (u >= 0.16) lights.draw(p);
        },
      };
    },
  },

  // ── 9. Oathbound Sentinel: Molten Fissure spike (one-shot) ───────────────
  emberSpike: {
    create() {
      const R = new Rng(509);
      const ps = new Particles({
        rng: R,
        ground: () => 0,
        sparks: ['#ffffff', '#fde3a0', '#e88b42', '#9c4520'],
      });
      const bits = new Bits({ ground: () => 0 });
      for (let i = 0; i < 16; i++) {
        ps.spawn(P.SPARK, R.range(-6, 6), R.range(-20, -2), R.range(-85, 85), R.range(-180, -45), R.range(0.14, 0.34));
      }
      for (let i = 0; i < 7; i++) {
        bits.add({
          kind: B.SHARD,
          x: R.range(-5, 5),
          y: R.range(-26, -6),
          vx: R.range(-65, 65),
          vy: R.range(-155, -55),
          a: R.range(0, TAU),
          va: R.range(-10, 10),
          s: R.range(2, 3.2),
          ramp: i % 2 ? STONE_RAMP : EMBER.slice(0, 5),
          g: 640,
          drag: 0.4,
          bounce: 0.35,
          life: R.range(0.24, 0.38),
        });
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          if (t > 0.16) bits.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (10 / 24));
          const k = tail(u, 0.45);
          const grow = out4(Math.min(1, u * 5.2));
          band(p, 0, 0, 5 + 12 * out3(u), 0.25, 2.5 * k + 0.4, k, EMBER, undefined, u < 0.25);
          if (u < 0.58) {
            const shrink = u > 0.4 ? Math.max(0, 1 - (u - 0.4) / 0.18) : 1;
            magmaSpire(p, -6, 0, 19 * grow * shrink, 7, -4, shrink, u < 0.14);
            magmaSpire(p, 6, 0, 22 * grow * shrink, 7, 4, shrink, u < 0.14);
            magmaSpire(p, 0, 0, 38 * grow * shrink, 11, 0, shrink, u < 0.18);
          }
          if (t > 0.16) bits.draw(p);
          ps.draw(p);
          if (u < 0.2) flare(p, 0, -10, 16 * (1 - u * 4.2), 0.9, EMBER);
        },
      };
    },
  },

  // ── 10. Guardian: Overhead Slam impact burst (one-shot) ──────────────────
  guardSlam: {
    create() {
      const R = new Rng(610);
      const ps = new Particles({
        rng: R,
        ground: () => 0,
        sparks: ['#ffffff', '#fff6dc', '#f6b462', '#cf6a2c'],
      });
      const bits = new Bits({ ground: () => 0 });
      const lights = new Lights();
      lights.add(0, -6, 58, EMBER[3], 1.0, 0.38);
      for (let i = 0; i < 36; i++) {
        ps.spawn(P.SPARK, R.range(-10, 10), -2, R.range(-230, 230), R.range(-220, -45), R.range(0.16, 0.44));
      }
      for (let i = 0; i < 16; i++) {
        ps.spawn(P.DUST, R.range(-24, 24), -2, R.range(-88, 88), R.range(-32, -8), R.range(0.24, 0.48), '#50515f', R.range(3, 5.5));
      }
      for (let i = 0; i < 10; i++) {
        ps.spawn(P.SMOKE, R.range(-22, 22), -4, R.range(-30, 30), R.range(-38, -14), R.range(0.28, 0.54), 0, R.range(2.8, 5.2), 0.06);
      }
      for (let i = 0; i < 10; i++) {
        bits.add({
          kind: B.CHUNK,
          x: R.range(-14, 14),
          y: -4,
          vx: R.range(-120, 120),
          vy: R.range(-200, -85),
          a: R.range(0, TAU),
          va: R.range(-9, 9),
          s: R.range(2.4, 3.8),
          ramp: STONE_RAMP,
          g: 760,
          drag: 0.3,
          bounce: 0.4,
          life: R.range(0.32, 0.48),
        });
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          bits.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (12 / 24));
          const k = tail(u, 0.3);
          ps.draw(p, 'back');
          band(p, 0, -1, 10 + 46 * out4(u), 0.18, 4.8 * k + 0.8, k, EMBER, undefined, u < 0.22);
          band(p, 0, -1, 6 + 28 * out3(u), 0.18, 2.4 * k + 0.4, k * 0.82, GOLD);
          // Upward fiery shock fan from impact
          if (u < 0.35) {
            const f = 1 - u / 0.35;
            for (let i = -3; i <= 3; i++) {
              const len = (24 - Math.abs(i) * 4) * out4(Math.min(1, u * 4.5));
              p.line(i * 4, -1, i * 10, -len, i === 0 ? EMBER[7] : EMBER[5], f);
            }
          }
          for (const s of [-1, 1]) {
            const len = 38 * out3(Math.min(1, u * 3));
            p.line(s * 4, 0, s * len, -1, EMBER[5], k);
            p.line(s * 6, 1, s * (len * 0.75), 2, EMBER[2], k * 0.8);
          }
          if (u < 0.24) flare(p, 0, -6, 30 * (1 - u * 3.6), 1, EMBER);
          bits.draw(p);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // ── 11. Guardian: Low Sweep crescent (one-shot, faces right) ─────────────
  guardSweep: {
    create() {
      const R = new Rng(611);
      const ps = new Particles({ rng: R, ground: () => 0, sparks: ['#ffffff', '#fde3a0', '#e88b42', '#9c4520'] });
      const lights = new Lights();
      lights.add(36, -14, 42, EMBER[3], 0.92, 0.26);
      for (let i = 0; i < 24; i++) {
        ps.spawn(P.SPARK, R.range(6, 58), R.range(-24, -4), R.range(60, 220), R.range(-80, 15), R.range(0.18, 0.4));
      }
      for (let i = 0; i < 6; i++) {
        ps.spawn(P.EMBER, R.range(16, 56), R.range(-20, -4), R.range(20, 90), R.range(-40, -10), R.range(0.28, 0.44), EMBER[4], 1.2);
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (9 / 26));
          const k = tail(u, 0.26);
          // Broad low horizontal greatsword cleave
          const a1 = -1.05 + 2.15 * out4(Math.min(1, u * 3.2));
          const a0 = -1.1 + 2.2 * out3(Math.max(0, Math.min(1, (u - 0.08) / 0.48)));
          if (a1 - a0 > 0.08) {
            bladeArc(p, 2, -14, 56, a0, a1, 8.2 * k + 0.9, EMBER, k, 0.42);
            bladeArc(p, 2, -14, 46, a0 + 0.08, a1, 3.8 * k + 0.4, STEEL, k * 0.92, 0.42);
            bladeArc(p, 2, -14, 62, a0 + 0.14, a1, 2.0 * k, BLOOD, k * 0.78, 0.42);
          }
          if (u < 0.22) flare(p, 56, -14, 22 * (1 - u * 4), 0.95, EMBER);
          ps.draw(p);
          lights.draw(p);
        },
      };
    },
  },

  // ── 12. Guardian: Wall-Breaker Charge cone (loop, faces right) ───────────
  guardCharge: looped((p, u) => {
    for (let i = 0; i < 5; i++) {
      const w = (i - 2) * 5.2;
      for (let s = 0; s < 3; s++) {
        const k = (u + s / 3 + i * 0.17) % 1;
        const x = 38 - k * 48;
        const y = -16 + w * (0.3 + k * 0.9);
        p.line(x, y, x - 13, y + w * 0.12, i === 2 ? EMBER[6] : i % 2 ? EMBER[4] : BLOOD[3], 1 - k);
      }
    }
    p.tri(46, -16, 14, -27, 22, -16, EMBER[4], 0.65);
    p.tri(46, -16, 14, -5, 22, -16, BLOOD[3], 0.65);
    p.beam(8, -16, 46, -16, 1.8, EMBER[6], 0.92);
    sparkle(p, 46, -16, 4.5 + (Math.floor(u * 6) % 2), EMBER[7], EMBER[4], 0.85);
    p.glow(38, -16, 18, EMBER[3], 0.58);
  }),

  // ── 13. Guardian: Phase II Roar awakening (one-shot) ─────────────────────
  // Distinct horizontal sonic/ember pressure wave bursting symmetrically off the Guardian's core!
  guardRoar: {
    create() {
      const R = new Rng(613);
      const ps = new Particles({
        rng: R,
        ground: () => 0,
        sparks: ['#ffffff', '#fde3a0', '#e88b42', '#c45a47'],
      });
      const lights = new Lights();
      lights.add(0, -28, 70, EMBER[4], 1.0, 0.45);
      for (let i = 0; i < 40; i++) {
        const side = i % 2 ? 1 : -1;
        ps.spawn(
          i % 3 ? P.SPARK : P.EMBER,
          side * R.range(4, 16),
          R.range(-44, -8),
          side * R.range(120, 310),
          R.range(-110, 40),
          R.range(0.18, 0.48),
        );
      }
      for (let i = 0; i < 16; i++) {
        const side = i % 2 ? 1 : -1;
        ps.spawn(P.DUST, side * R.range(8, 22), -2, side * R.range(80, 190), R.range(-26, -6), R.range(0.24, 0.48), '#50515f', R.range(3, 5.5));
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (12 / 22));
          const k = tail(u, 0.25);
          const dist = 48 * out4(u);
          ps.draw(p, 'back');
          // Ground pressure rings rushing outward along the floor
          band(p, 0, -1, 10 + dist * 1.15, 0.2, 4.2 * k + 0.8, k, EMBER, undefined, u < 0.28);
          band(p, 0, -1, 7 + dist * 0.72, 0.2, 2.4 * k + 0.5, k * 0.85, GOLD);
          // Paired curved sonic shock arcs bursting left & right (well inside bounds)
          for (const side of [-1, 1]) {
            const cx = side * (6 + dist * 0.4);
            const r1 = 14 + dist * 0.46;
            const a0 = side > 0 ? -1.05 : Math.PI - 1.05;
            const a1 = side > 0 ? 1.05 : Math.PI + 1.05;
            bladeArc(p, cx, -28, r1, a0, a1, 5.2 * k + 0.5, EMBER, k, 0.9);
            bladeArc(p, cx - side * 7, -28, r1 * 0.72, a0 + 0.15, a1 - 0.15, 2.6 * k + 0.35, BLOOD, k * 0.85, 0.9);
          }
          // Solid narrowing ember crown flames above helm (no checkerboard dither)
          if (u < 0.55) {
            const ck = 1 - u / 0.55;
            for (let i = -2; i <= 2; i++) {
              const x = i * 7 * (1 + u * 0.75);
              const hw = Math.max(0.8, 3.2 * ck);
              const h = (24 - Math.abs(i) * 4.5) * out3(Math.min(1, u * 3.5)) * ck;
              p.tri(x - hw, -40, x + hw, -40, x + i * 2.2, -40 - h, i === 0 ? EMBER[6] : EMBER[4], 1);
              if (hw > 1.4) p.line(x, -40, x + i * 1.5, -40 - h * 0.75, EMBER[7], 1);
            }
          }
          if (u < 0.26) flare(p, 0, -28, 42 * (1 - u * 3.4), 1, EMBER);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // ── 14. Guardian NEW Attack #1: Ember Leap crater mark (loop) ────────────
  craterMark: looped((p, u) => {
    const pulse = 0.72 + 0.28 * Math.sin(u * TAU);
    band(p, 0, 0, 40, 0.22, 2.6, 0.94 * pulse, BLOOD, undefined, pulse > 0.88);
    band(p, 0, 0, 28 * (1 - ((u * 2) % 1) * 0.6), 0.22, 1.8, 0.86, EMBER);
    for (const s of [-1, 1]) {
      p.line(s * 28, 0, s * 41, 0, EMBER[6], 0.95);
      p.line(s * 14, -4, s * 14, 4, BLOOD[3], 0.7);
    }
    for (let i = 0; i < 10; i++) {
      const k = (u + i / 10) % 1;
      const x = ((i * 19) % 72) - 36;
      p.line(x, -k * 20, x, -k * 20 - 4, i % 2 ? EMBER[5] : BLOOD[3], 1 - k);
    }
    p.glow(0, -2, 36, BLOOD[3], 0.44 * pulse);
  }),

  // ── 15. Guardian NEW Attack #1: Ember Crater explosion (one-shot) ────────
  emberCrater: {
    create() {
      const R = new Rng(615);
      const ps = new Particles({
        rng: R,
        ground: () => 0,
        sparks: ['#ffffff', '#fff6dc', '#f6b462', '#cf6a2c'],
      });
      const bits = new Bits({ ground: () => 0 });
      const lights = new Lights();
      lights.add(0, -16, 76, EMBER[4], 1.0, 0.5);
      for (let i = 0; i < 52; i++) {
        ps.spawn(P.SPARK, R.range(-18, 18), -4, R.range(-290, 290), R.range(-320, -65), R.range(0.18, 0.52));
      }
      for (let i = 0; i < 28; i++) {
        ps.spawn(P.FIRE, R.range(-28, 28), -2, R.range(-48, 48), R.range(-150, -35), R.range(0.16, 0.36), 0, R.range(2.4, 4.6), R.range(0, 0.08), PF.SMOKES);
      }
      for (let i = 0; i < 16; i++) {
        ps.spawn(P.SMOKE, R.range(-30, 30), R.range(-14, -2), R.range(-95, 95), R.range(-52, -14), R.range(0.28, 0.56), 0, R.range(3.6, 6.4), 0.04);
      }
      for (let i = 0; i < 14; i++) {
        bits.add({
          kind: i % 2 ? B.CHUNK : B.SHARD,
          x: R.range(-24, 24),
          y: -5,
          vx: R.range(-165, 165),
          vy: R.range(-260, -95),
          a: R.range(0, TAU),
          va: R.range(-11, 11),
          s: R.range(2.6, 4.4),
          ramp: i % 3 === 0 ? EMBER.slice(0, 5) : STONE_RAMP,
          g: 780,
          drag: 0.25,
          bounce: 0.38,
          life: R.range(0.35, 0.54),
        });
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          bits.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (14 / 24));
          const k = tail(u, 0.34);
          ps.draw(p, 'back');
          band(p, 0, 0, 14 + 58 * out4(u), 0.18, 6 * k + 1, k, EMBER, undefined, u < 0.26);
          band(p, 0, 0, 8 + 40 * out3(u), 0.18, 3.2 * k + 0.6, k * 0.85, BLOOD);
          // Central vertical fire geyser in the first half of the impact
          if (u < 0.55) flameColumn(p, 58, 16, u / 0.55, 4.1, BLOOD[2]);
          // Jagged magma spires ringing the crater rim
          for (let i = -3; i <= 3; i++) {
            const grow = out4(Math.min(1, u * 5)) * (u > 0.44 ? Math.max(0, 1 - (u - 0.44) / 0.34) : 1);
            const h = (48 - Math.abs(i) * 8) * grow;
            magmaSpire(p, i * 12, 0, h, 9.5, i * 4.8, k, u < 0.18);
          }
          if (u < 0.22) flare(p, 0, -16, 56 * (1 - u * 3.8), 1, EMBER);
          bits.draw(p);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // ── 16. Guardian NEW Attack #2: Ashfall Pyre Pillar (one-shot) ───────────
  pyrePillar: {
    create() {
      const R = new Rng(616);
      const ps = new Particles({
        rng: R,
        ground: () => 0,
        sparks: ['#ffffff', '#fff6dc', '#f6b462', '#cf6a2c'],
      });
      const lights = new Lights();
      lights.add(0, -40, 58, EMBER[3], 1.0, 0.46);
      for (let i = 0; i < 36; i++) {
        ps.spawn(P.SPARK, R.range(-14, 14), R.range(-48, -2), R.range(-100, 100), R.range(-270, -75), R.range(0.18, 0.52));
      }
      for (let i = 0; i < 24; i++) {
        ps.spawn(P.FIRE, R.range(-12, 12), R.range(-80, -8), R.range(-22, 22), R.range(-105, -35), R.range(0.16, 0.32), 0, R.range(2.2, 4.2), R.range(0.05, 0.28), PF.SMOKES);
      }
      for (let i = 0; i < 20; i++) {
        ps.spawn(P.SMOKE, R.range(-16, 16), R.range(-92, -16), R.range(-22, 22), R.range(-52, -16), R.range(0.26, 0.56), 0, R.range(3.2, 5.8), R.range(0.08, 0.26));
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (14 / 24));
          const k = tail(u, 0.38);
          ps.draw(p, 'back');
          band(p, 0, 0, 12 + 18 * out3(u), 0.24, 4.2 * k + 0.7, k, EMBER, undefined, u < 0.25);
          band(p, 0, 0, 8 + 11 * out3(u), 0.24, 2.2 * k, k * 0.85, BLOOD);
          // Capped at 100 px inside 136 px canvas -> generous headroom for tapering tip & rising smoke!
          const h = flameColumn(p, 98, 14.5, u, 2.7, BLOOD[2]);
          if (h > 10 && u < 0.72) {
            const rk = tail(u / 0.72, 0.3);
            for (let s = 0; s < 2; s++) {
              for (let y = 4; y < h * 0.85; y += 2) {
                const a = (y / 26) * TAU - u * 13 + s * Math.PI;
                if (Math.sin(a) > 0) p.dot(Math.cos(a) * 16 * rk, -y, EMBER[6], rk);
              }
            }
          }
          if (u < 0.2) flare(p, 0, -14, 32 * (1 - u * 4.2), 1, EMBER);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // ── 17. Guardian NEW Attack #3: Crucible Pull telegraph (loop) ───────────
  cruciblePull: looped((p, u) => {
    // Exact perimeter floor blast zone (radius ~68 px) + swirling inward ground vortex arms
    band(p, 0, 14, 68, 0.2, 2.5, 0.9, BLOOD, undefined, true);
    band(p, 0, 14, 68 * (1 - u), 0.2, 2.2, 0.82 * (1 - u * 0.25), EMBER);
    for (let arm = 0; arm < 4; arm++) {
      for (let i = 0; i < 18; i++) {
        const s = i / 18;
        const a = (arm * TAU) / 4 + s * 2.4 - u * TAU;
        const r = 10 + 56 * s;
        p.dot(Math.cos(a) * r, 14 + Math.sin(a) * r * 0.2, s < 0.35 ? EMBER[5] : BLOOD[3], 0.85 * (1 - s * 0.6));
      }
    }
    // Rising ember vortex threads lifting from the floor ring into the chest crucible at (0, -22)
    for (let i = 0; i < 20; i++) {
      const k = (u + i / 20) % 1;
      const a = i * 2.399 + k * 2.4;
      const r = 64 * (1 - k) ** 1.25 + 4;
      const r0 = r + 11 * (1 - k);
      const y = 14 * (1 - k) - 22 * k;
      const y0 = 14 * (1 - Math.max(0, k - 0.14)) - 22 * Math.max(0, k - 0.14);
      const col = i % 4 === 0 ? BLOOD[3] : k > 0.65 ? EMBER[6] : EMBER[4];
      p.line(Math.cos(a) * r0, y0 + Math.sin(a) * r0 * 0.26, Math.cos(a) * r, y + Math.sin(a) * r * 0.26, col, Math.min(1, k * 3.5));
      if (i % 2 === 0) p.glow(Math.cos(a) * r, y + Math.sin(a) * r * 0.26, 4.5, EMBER[3], 0.35 * k);
    }
    p.disc(0, -22, 11 + 2 * Math.sin(u * TAU * 2), EMBER[2], 0.45);
    band(p, 0, -22, 10 + 3 * Math.sin(u * TAU * 2), 0.85, 2.5, 0.95, EMBER, undefined, true);
    sparkle(p, 0, -22, 7 + 3 * Math.sin(u * TAU * 2), EMBER[7], EMBER[4], 0.9);
    p.glow(0, -22, 34, EMBER[3], 0.6);
  }),

  // ── 18. Guardian NEW Attack #3: Cinder Nova detonation (one-shot) ────────
  // True volcanic crucible explosion: sculpted flame petals, billowing fireballs, dark ash core & heavy smoke!
  cinderNova: {
    create() {
      const R = new Rng(618);
      const ps = new Particles({
        rng: R,
        ground: () => 26,
        sparks: ['#ffffff', '#fff6dc', '#f6b462', '#c45a47'],
      });
      const lights = new Lights();
      lights.add(0, -14, 88, EMBER[4], 1.0, 0.5);
      for (let i = 0; i < 64; i++) {
        const a = R.range(0, TAU);
        const s = R.range(120, 360);
        ps.spawn(i % 3 ? P.SPARK : P.EMBER, Math.cos(a) * 10, -14 + Math.sin(a) * 8, Math.cos(a) * s, Math.sin(a) * s * 0.7, R.range(0.16, 0.52));
      }
      for (let i = 0; i < 32; i++) {
        const a = R.range(0, TAU);
        const s = R.range(65, 195);
        ps.spawn(P.FIRE, Math.cos(a) * 8, -14 + Math.sin(a) * 6, Math.cos(a) * s, Math.sin(a) * s * 0.68 - 22, R.range(0.16, 0.34), 0, R.range(2.8, 5.4), R.range(0, 0.06), PF.SMOKES);
      }
      for (let i = 0; i < 24; i++) {
        const a = R.range(0, TAU);
        const s = R.range(35, 125);
        ps.spawn(P.SMOKE, Math.cos(a) * 18, -14 + Math.sin(a) * 12, Math.cos(a) * s, Math.sin(a) * s * 0.6 - 24, R.range(0.28, 0.56), 0, R.range(4, 7.2), 0.05);
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const u = Math.min(1, t / (14 / 24));
          const k = tail(u, 0.3);
          const r = 58 * out4(Math.min(1, u * 1.8));
          const sy = 0.68;
          ps.draw(p, 'back');
          // Jagged volcanic flame corona breaking OUTSIDE the blast ring (solid stepped fire, no checkerboard!)
          if (u < 0.68) {
            const pk = Math.max(0, 1 - u / 0.68);
            for (let i = 0; i < 12; i++) {
              const a = (i * TAU) / 12 + 0.15 + Math.sin(i * 4.7) * 0.08;
              const reach = r * (1.06 + 0.22 * (i % 2)) * (0.4 + 0.6 * pk ** 0.4);
              const baseR = r * (0.42 + 0.36 * u);
              const spread = 0.18 * pk;
              const colOuter = i % 2 ? EMBER[2] : BLOOD[2];
              const colMid = i % 2 ? EMBER[4] : EMBER[3];
              p.poly(
                [
                  [Math.cos(a) * reach, -14 + Math.sin(a) * reach * sy],
                  [Math.cos(a + spread) * (baseR + (reach - baseR) * 0.35), -14 + Math.sin(a + spread) * (baseR + (reach - baseR) * 0.35) * sy],
                  [Math.cos(a) * baseR, -14 + Math.sin(a) * baseR * sy],
                  [Math.cos(a - spread) * (baseR + (reach - baseR) * 0.35), -14 + Math.sin(a - spread) * (baseR + (reach - baseR) * 0.35) * sy],
                ],
                colOuter,
                1,
              );
              const innerReach = baseR + (reach - baseR) * 0.72;
              p.poly(
                [
                  [Math.cos(a) * innerReach, -14 + Math.sin(a) * innerReach * sy],
                  [Math.cos(a + spread * 0.55) * (baseR + (reach - baseR) * 0.3), -14 + Math.sin(a + spread * 0.55) * (baseR + (reach - baseR) * 0.3) * sy],
                  [Math.cos(a - spread * 0.55) * (baseR + (reach - baseR) * 0.3), -14 + Math.sin(a - spread * 0.55) * (baseR + (reach - baseR) * 0.3) * sy],
                ],
                colMid,
                1,
              );
              if (u < 0.36) p.line(Math.cos(a) * (baseR + 4), -14 + Math.sin(a) * (baseR + 4) * sy, Math.cos(a) * reach, -14 + Math.sin(a) * reach * sy, EMBER[6], 1);
            }
          }
          // Expanding molten blast rim + floor ring
          band(p, 0, -14, r, sy, 6.5 * k + 1, k, EMBER, undefined, u < 0.3);
          band(p, 0, -14, r * 0.76, sy, 2.8 * k + 0.5, k * 0.85, BLOOD);
          band(p, 0, 16, r * 1.04, 0.2, 4 * k + 0.6, k * 0.9, GOLD);
          if (u > 0.16 && u < 0.75) p.disc(0, -14, r * 0.44, ASH[1], 0.48 * k);
          if (u < 0.24) {
            p.circle(0, -14, 18 * (1 - u * 3.5), EMBER[7], 1);
            flare(p, 0, -14, 62 * (1 - u * 3.4), 1, EMBER);
          }
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // ── 19. Guardian Phase II: Ember Shard projectile (loop) ─────────────────
  emberShard: looped((p, u) => {
    const a = u * TAU;
    const pts = [0, 1, 2, 3].map((i) => {
      const b = a + (i * TAU) / 4;
      const r = i % 2 ? 4.2 : 10;
      return [Math.cos(b) * r, Math.sin(b) * r];
    });
    p.poly(pts, EMBER[4]);
    p.poly([pts[0], pts[1], [0, 0]], EMBER[7]);
    p.poly([pts[2], pts[3], [0, 0]], BLOOD[3]);
    band(p, 0, 0, 8, 1, 1.4, 0.78, EMBER);
    sparkle(p, 0, 0, 3.8, EMBER[7], EMBER[4], 0.75);
    p.glow(0, 0, 13, EMBER[3], 0.68);
  }),
};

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
