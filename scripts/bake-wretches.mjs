// The wretches of the East Road and its delves (T-142): five creatures and four wardens, sculpted in art/wretches.ts
// (T-173), and their five blows, written on PixelFX core. No stock modules, no sourced art.
// Run: node scripts/bake-wretches.mjs [out.png] (needs the sibling pixelfx checkout, as the other bake scripts do).
import { writeFileSync } from 'node:fs';
import { createFrame, createFx, composite, fit } from '../../pixelfx/src/core/index.js';
import { Pixmap, hex, mix } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { grain } from './lib/sculpt.mjs';
import { Heat, flare, slash } from './lib/spell.mjs';
import { paintWretch } from './art/wretches.ts';
import { RUN_FRAMES } from '../src/game/world/gait.ts';
import { BLOWS, BLOW_KEYS, isWarden, WRETCHES, WRETCH_KINDS, WRETCH_SHEET as S } from '../src/game/data/wretches.ts';

const { sin, cos, PI, abs, max, min, round } = Math;
const N = S.small, G = S.warden, F = S.frames;
const sheet = new Pixmap(max(N.w * F + S.blow.w * S.blow.frames, G.w * F), N.h * 5 + G.h * 4);

/** What is left of it burns away from the top down, along edges the colour of its eyes. */
function dying(img, color, row, k) {
  const hot = mix(hex(color), hex('#ffffff'), 0.45), was = new Pixmap(img.w, img.h); was.data.set(img.data);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (!(was.get(x, y) & 255)) continue;
    const n = grain(x * 0.19 + row * 30, y * 0.19) * 0.62 + grain(x * 0.5, y * 0.5 + 60) * 0.16 + (y / img.h) * 0.3;
    if (n < k) img.put(x, y, 0); else if (n < k + 0.035) img.put(x, y, hot); else if (n < k + 0.09) img.put(x, y, mix(was.get(x, y), hex(color), 0.5));
  }
  return img;
}
for (const [row, kind] of WRETCH_KINDS.entries()) for (let f = 0; f < F; f++) {
  const big = isWarden(kind), img = paintWretch(kind, f), k = f - S.pose.dying[0];
  if (k > 0) dying(img, WRETCHES[kind].color, row, k === 1 ? 0.34 : 0.52);
  sheet.blit(img, f * (big ? G : N).w, big ? N.h * 5 + (row - 5) * G.h : row * N.h);
}
// The wardens that have legs, running (T-150).
const runs = new Pixmap(RUN_FRAMES * G.w, 3 * G.h);
for (const [k, kind] of ['ghoul-warden', 'flayer-warden', 'stalker-warden'].entries()) for (let f = 0; f < RUN_FRAMES; f++) runs.blit(paintWretch(kind, 0, f / RUN_FRAMES), f * G.w, k * G.h);
writeFileSync(new URL('../src/game/world/wretches-run.png', import.meta.url), encodePNG(runs));

// ── The blows. Six frames; the first three stand inside the box the game tests. ──
const rnd = (a, b = 0) => { let n = Math.imul(a + 17, 374761393) + Math.imul(b + 5, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const COL = {
  claw: ['#10160d', '#2f4a22', '#5d8a3c', '#9fe07a', '#dcffb4', '#ffffff'], flame: ['#04141a', '#0d3c42', '#1f7d78', '#54d6bd', '#b4ffe4', '#ffffff'],
  cleave: ['#1b0708', '#5a1714', '#a8321f', '#ff6a3a', '#ffc078', '#fffbe8'], stab: ['#0e0920', '#35236a', '#6f4cc0', '#b48cff', '#e4d0ff', '#ffffff'], burst: ['#14160a', '#4a5218', '#8f9a2c', '#d6e05a', '#f6ffa8', '#ffffff'],
};
const BONE = fit(['#a08c70', '#e8dcc0'], 2);
const out = (v) => 1 - (1 - max(0, min(1, v))) ** 3;
const BLOW = {
  // Four nails, one after the other, each opening its own line in the air.
  claw(p, t, C, k) {
    for (let i = 0; i < 4; i++) { const v = t * 2.3 - i * 0.12; if (v > 0.1) slash(p, -11 + i * 1.5, -10 - i, 12 + i * 3.4, -1.35 + 2.3 * out(v * 0.5 - 0.35), -1.35 + 2.3 * out(v), 2.6 * k + 0.4, C, k, 0.76, i + 2); }
    for (let i = 0; i < 6; i++) { const a = -0.9 + rnd(i) * 2, r = 20 + t * 16 * rnd(i, 4); p.line(-8 + cos(a) * r, min(-1, -10 + sin(a) * r * 0.7), -8 + cos(a) * (r + 3), min(-1, -10 + sin(a) * (r + 3) * 0.7), C[3 + (i & 1)], k); }
  },
  // What the lantern lets out: one of the drowned, going up through the floor with its mouth open.
  flame(p, t, C, k) {
    const h = new Heat(), H = 50 * out(t * 3.4), gone = max(0, (t - 0.55) / 0.45), sway = (y) => sin(y * 0.13 - t * 11) * 2.2;
    h.limb([[0, 1, 9], [sway(14), -H * 0.3, 6.4], [sway(30), -H * 0.62, 6], [sway(44), -H * 0.86, 8]]);
    h.blob(sway(48), -H, 9.4, 1, 1.15);
    for (const q of [-1, 1]) { h.limb([[sway(30), -H * 0.66, 4], [q * 9, -H * 0.72 - 3, 2.6], [q * 11 + sway(40), -H * 0.95 - 4, 2], [q * 8, -H * 1.1 - 4, 0.4]]); h.lick(q * 7, 1, 20 * (1 - gone), 3.6, q * 5, t * 16 + q); }
    h.lick(sway(48), -H - 4, 13, 5, 3, t * 18);
    h.draw(p, [C[0], C[1], C[2], C[3], C[3], C[4], C[5]], { grain: 0.4, rise: t * 70, eat: gone * 0.7, gain: 1.25, seed: 4 });
    const x = sway(48), y = -H; for (const q of [-1, 1]) p.poly([[x + q * 3.4 - 2, y - 3 + q * 0.6], [x + q * 3.4 + 2, y - 3 - q * 0.6], [x + q * 3, y + 1]], C[0]); p.ellipse(x, y + 5 + t * 1.5, 2, 2.6 + t * 1.6, C[0]);
    p.glow(0, -24, 24, C[3], 0.3 * k);
  },
  cleave(p, t, C, k) {
    const a1 = -2.05 + 2.4 * out(t * 2.2), a0 = -2.15 + 2.4 * out(max(0, t * 1.3 - 0.25));
    if (a1 - a0 > 0.12) { slash(p, -9, -11, 29, a0, a1, 6.6 * k + 0.6, C, k, 1, 3); slash(p, -9, -11, 20, a0 + 0.24, a1 - 0.1, 2 * k, C, k, 1, 7); }
    if (t < 0.32) return;
    const v = t - 0.3, h = new Heat();
    for (let i = -2; i <= 2; i++) h.lick(15 + i * 4.4, 0, (17 - abs(i) * 4) * (1 - v), 3, i * 4, t * 14 + i);
    h.draw(p, C, { grain: 0.34, eat: v * 0.9, gain: 1.3 });
    for (let i = 0; i < 14; i++) { const x = 14 + (rnd(i) - 0.5) * 40 * (0.4 + v), y = -64 * v * rnd(i, 2) + 72 * v * v; if (y < 0) p.rect(round(x), round(y), 1 + (i % 2), 1 + (i % 2), C[1 + (i % 3)], 1); }
  },
  // A spear of cold light, its edges still closing behind it.
  stab(p, t, C, k) {
    const L = 40 * out(t * 2.6), w = 4.2 * k + 0.6;
    p.poly([[-19, -11], [-19 + L * 0.68, -11 - w], [-19 + L, -11], [-19 + L * 0.68, -11 + w]], C[2]);
    p.poly([[-17, -11], [-19 + L * 0.7, -11 - w * 0.62], [-19 + L, -11]], C[4]);
    p.line(-17, -11, -19 + L, -11, C[5]);
    for (const q of [-1, 1]) for (let i = 0; i < 2; i++) { const y = -11 + q * (5.5 + i * 3.4), x = -16 + i * 7 + t * 6; p.line(x, y, x + (15 - i * 5) * k, y + q, C[3 - i]); }
    if (t > 0.3) flare(p, -19 + L, -11, 9 * k, 1, C, 6);
  },
  // It was full of this. A dome of bile and gas, and the bits of whoever it had been.
  burst(p, t, C, k) {
    const r = 38 * out(t * 1.5), h = new Heat(), gone = max(0, (t - 0.45) / 0.55);
    for (let i = 0; i < 11; i++) { const a = PI + (i + 0.5) / 11 * PI, q = r * (0.8 + 0.2 * rnd(i, 3)), x = cos(a) * q, y = sin(a) * q; h.limb([[x * 0.3, y * 0.3, 9 * k + 1], [x * 0.72, y * 0.72, 8.5 * k + 1], [x, y, 4.6 * k + 0.6]]); h.blob(x, y, 5 + 2.4 * rnd(i, 8)); }
    h.draw(p, [C[0], C[1], C[1], C[2], C[3], C[4]], { grain: 0.62, eat: gone * 0.72, gain: 1.2, size: 5, bright: 1.9, seed: 21 });
    for (let i = 0; i < 9; i++) { const a = PI + (rnd(i) * 0.9 + 0.05) * PI, q = r * (0.7 + 0.45 * rnd(i, 5)), x = cos(a) * q, y = min(-2, sin(a) * q + t * t * 12), b = rnd(i, 6) * 6 + t * 7; p.line(x - cos(b) * 2.4, y - sin(b) * 2.4, x + cos(b) * 2.4, y + sin(b) * 2.4, i % 3 ? BONE[1] : C[5]); p.px(x + cos(b) * 3, y + sin(b) * 3, BONE[0]); }
    for (let i = 0; i < 14; i++) { const a = PI + rnd(i, 9) * PI, q = r * (0.9 + 0.3 * t); p.dot(cos(a) * q, min(-1, sin(a) * q), C[4], k * 1.4); }
    p.glow(0, -14, 34, C[3], 0.3 * k);
  },
};
for (const [row, key] of BLOW_KEYS.entries()) {
  const B = S.blow, C = fit(COL[key], 6);
  for (let f = 0; f < B.frames; f++) {
    const frame = createFrame(B.w, B.h), cell = new Pixmap(B.w, B.h), t = (f + 1) / B.frames;
    createFx({ meta: { name: key, size: [B.w, B.h], origin: [B.x, B.y], duration: 1, fps: 30, loop: false }, draw(p) { BLOW[key](p, t, C, min(1, (1.12 - t) / 0.5)); } }, { x: B.x, y: B.y, light: 0.4 }).draw(frame);
    composite(frame, cell.data);
    sheet.blit(cell, N.w * F + f * B.w, row * B.h);
  }
}
writeFileSync(process.argv[2] ?? new URL('../src/game/world/wretches.png', import.meta.url), encodePNG(sheet));
