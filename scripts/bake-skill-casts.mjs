// Original choreography. Only the PixelFX core painter is used, never the effect catalogue.
import { writeFileSync } from 'node:fs';
import { createFrame, createFx, clearFrame, composite, fit } from '../../pixelfx/src/core/index.js';
import { Heat, cracks, drift, flare, slash } from './lib/spell.mjs';
import { TRACK, CASTS } from '../src/game/data/casts.ts';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';

// Dawn gold, drowned jade, ember, starlight: dark rim first, then the body, then the light in it.
const ramps = [
  ['#2a0f12', '#7a3322', '#c8692a', '#ffb648', '#ffe79a', '#fffdf0'],
  ['#08161e', '#123c48', '#1c7478', '#38cfb4', '#a2ffe4', '#f4fff6'],
  ['#1e060c', '#74161a', '#cc3a1c', '#ff8a2a', '#ffdc6c', '#fffce0'],
  ['#0c1026', '#26356e', '#3f62be', '#66b4ff', '#b4f0ff', '#fbffff'],
];
const { width: w, height: h, feet, frames, fps, ids, release } = TRACK;
const duration = frames / fps;
const sheet = new Pixmap(w * frames, h * ids.length);
const preview = new Pixmap(w * 6, h * ids.length);
const samples = [2, 4, 6, 9, 11, 13];
const { sin, cos, PI, abs, max, min } = Math;
const cl = (v) => max(0, min(1, v));
const out = (v) => 1 - (1 - cl(v)) ** 3;
const rnd = (a, b = 0) => { const v = sin(a * 127.1 + b * 311.7 + 4.2) * 43758.5453; return v - Math.floor(v); };
const y0 = -14;

/** A blade-edged feather from its root, `L` long, lying along `g`. */
function feather(p, x, y, g, L, wide, c, k) {
  const ca = cos(g), sa = sin(g), q = (a, b) => [x + ca * a - sa * b, y + sa * a + ca * b];
  p.poly([q(0, 0), q(L * 0.35, -wide - 0.8), q(L + 1, wide * 0.4), q(L * 0.4, wide + 0.8)], c[0], k);
  p.poly([q(0, 0), q(L * 0.35, -wide), q(L, wide * 0.3), q(L * 0.42, wide)], c[2], k);
  p.poly([q(0, 0), q(L * 0.35, -wide), q(L, wide * 0.3), q(L * 0.4, 0)], c[3], k);
  p.line(...q(1, 0), ...q(L * 0.94, wide * 0.2), c[5], k);
}
/** Loose bits flung from (x, y): `t` 0..1 through their flight. */
function shards(p, x, y, R, t, n, c, k, fall = 14) {
  for (let i = 0; i < n; i++) {
    const g = rnd(i, 1) * 2 * PI, d = R * (0.35 + 0.65 * rnd(i, 2)) * out(t * 1.3), X = x + cos(g) * d, Y = min(0, y + sin(g) * d * 0.8 + fall * t * t), l = (1 - t) * 3 + 0.4;
    p.line(X, Y, X + cos(g) * l, min(0, Y + sin(g) * l), c[3 + (i % 3)], k);
  }
}
/** A wound in the air from end to end: night inside, light along the lips. */
function rip(p, x, y, g, L, wide, c, k, seed) {
  const ca = cos(g), sa = sin(g);
  for (let o = -L; o <= L; o += 0.5) {
    const u = o / L, body = wide * (1 - u * u) ** 0.8, a = body * (0.7 + 0.6 * drift(o * 0.24 + 40, seed, 2)), b = body * (0.7 + 0.6 * drift(o * 0.24 + 80, seed, 3));
    for (let v = -a - 1.4; v <= b + 1.4; v += 0.5) {
      const X = x + ca * o - sa * v, Y = y + sa * o + ca * v, lip = v < 0 ? -a - v : v - b;
      p.dot(X, Y, lip > 0.5 ? c[2] : lip > -0.7 ? c[5] : lip > -1.6 ? c[3] : c[0], k);
    }
  }
}

function paint(p, id, f, c) {
  const u = (f + 0.5) / frames, fade = min(1, (1 - u) * 3.4), cast = f - release, t = cast / (frames - release), wind = cl((f + 1) / release);
  const hold = min(1, (frames - f) / 5);
  if (id === 'rising-arc') {
    // The sun coming up along the edge of the sword.
    const a1 = 1.1 - 3.6 * out(u * 1.5), a0 = 1.1 - 3.6 * out(max(0, u * 0.62 - 0.1));
    if (a0 - a1 > 0.1) { slash(p, 0, y0, 23, a0, a1, 4.6 * hold + 0.6, c, hold, 0.94, 3); slash(p, 0, y0, 16, a0 - 0.1, a1 + 0.2, 1.6 * hold, c, hold, 0.94, 8); }
    const fire = new Heat();
    for (let i = 0; i < 6; i++) { const g = a0 + (a1 - a0) * (0.3 + i * 0.13), r = 25; fire.lick(cos(g) * r, y0 + sin(g) * r * 0.94, (5 + 3 * rnd(i)) * hold, 1.7, -3, f + i); }
    fire.draw(p, c, { grain: 0.3, gain: 1.3 });
  } else if (id === 'phantom-step') {
    // What was left standing where you were: three of you, each less sure of it.
    for (let i = 2; i >= 0; i--) {
      const X = -7 - i * 13 - u * 4, a = cl(fade * (1.1 - i * 0.2) * (1.15 - u * 0.4)), lean = 5 - i, body = new Heat();
      body.limb([[X - lean, 0, 4], [X - 1, -13, 4.8], [X + lean * 0.7, -23, 3.4]]).blob(X + lean, -27, 4.4, 1, 1.1);
      for (const q of [-1, 1]) body.limb([[X + lean + q * 3, -29, 1.8], [X + lean + q * 6, -33, 1.2], [X + lean + q * 5, -37, 0.4]]);
      for (let j = 0; j < 2; j++) body.limb([[X - 1 - j * 2, -20 + j * 13, 2.8], [X - 7 - j * 2, -19 + j * 14 + sin(f * 0.8 + j) * 2, 0.4]]);
      body.draw(p, i ? c.slice(0, 6 - i) : c, { grain: 0.5, eat: (1 - a) * 0.7, gain: 1.25, seed: 3 + i, bright: 1.8 });
      if (a > 0.3) { p.px(X + lean + 1, -27, c[5]); p.px(X + lean + 3, -27, c[5]); }
    }
  } else if (id === 'ember-bolt') {
    // Drawn in out of the air, wound tight round the hand, and let go.
    const go = cl((u - 0.3) * 2), h = new Heat();
    for (let i = 0; i < 3; i++) { const g = f * 0.62 + i * 2.1, pts = []; for (let q = 0; q <= 5; q++) { const v = q / 5, r = (3 + 11 * v) * (1 - go * 0.25); pts.push([9 + cos(g - v * 1.9) * r, y0 + sin(g - v * 1.9) * r * 0.86, 3.4 * (1 - v) ** 0.7 + 0.3]); } h.limb(pts); }
    h.blob(9, y0, 5.4 + sin(f * 1.7)).draw(p, c, { grain: 0.32, eat: (1 - fade) * 0.8, gain: 1.25, seed: 2 });
    for (let i = 0; i < 7; i++) { const v = (rnd(i) + u * 2) % 1, g = i * 0.9 + u * 4, r = (1 - v) * 18; p.dot(9 + cos(g) * r, y0 + sin(g) * r * 0.8, c[3 + (i % 3)], fade); }
  } else if (id === 'shield-bash') {
    // The shield's own ghost goes first, boss and rim, and the air folds up in front of it.
    const go = out(u * 2.2), X = 8 + go * 7, a = fade;
    const kite = (g, col) => p.poly([[X - 2 + g * 0.3, y0 - 13 - g], [X + 5 + g, y0 - 9 - g * 0.7], [X + 5.6 + g, y0 + 3], [X - 1 + g * 0.2, y0 + 14 + g * 1.4], [X - 3.4 - g * 0.4, y0 + 1]], col, a);
    kite(1.2, c[0]); kite(0, c[2]); p.poly([[X - 1, y0 - 11], [X + 3.4, y0 - 8], [X + 3.6, y0 + 2], [X - 0.4, y0 + 10], [X - 2, y0]], c[3], a);
    p.line(X - 1.6, y0 - 12, X + 4.6, y0 - 8.6, c[5], a); p.line(X + 4.8, y0 - 8, X + 5, y0 + 2, c[4], a); p.circle(X + 1.6, y0 - 1.4, 2.4, c[1], a); p.circle(X + 1.4, y0 - 1.8, 1.5, c[5], a);
    for (let i = 0; i < 3; i++) { const v = (u * 2.2 + i / 3) % 1, R = 11 + v * 9; slash(p, X - 4 + v * 7, y0 - 1, R, i % 2 ? 0.95 : -0.95, i % 2 ? -0.7 : 0.7, (1 - v) * 2.4 + 0.3, c, a * (1 - v * 0.6), 1.05, i + 1); }
    for (let i = 0; i < 6; i++) { const Y = y0 - 10 + i * 4; p.line(X - 9 - rnd(i, f) * 7, Y, X - 5, Y, c[1 + (i % 3)], a); }
  } else if (id === 'iron-gyre') {
    // The whole circle of the blade, the near half bright and the far half behind you.
    const g = u * 4 * PI;
    for (const d of [0, PI]) for (const far of [1, 0]) {
      const a1 = g + d, a0 = a1 - 2.15 * min(1, u * 5) * hold; if (a1 - a0 < 0.2) continue;
      const mid = sin((a0 + a1) / 2) < 0; if (mid !== !!far) continue;
      slash(p, 0, y0 + 1, 29, a0, a1, (mid ? 4 : 7.4) * hold + 0.5, mid ? c.slice(0, 5) : c, hold, 0.34, d ? 4 : 9);
    }
    for (let i = 0; i < 8; i++) { const v = (rnd(i) + u * 2.4) % 1, a = g + i * 0.8; p.dot(cos(a) * (30 + v * 8), y0 + 1 + sin(a) * (10 + v * 3) - v * 3, c[3 + (i % 3)], fade * (1 - v * 0.6)); }
  } else if (id === 'lingering-shade') {
    // A shade steps out of you, opens its arms, and is not quite gone when you look again.
    const open = out(u * 1.6), body = new Heat(), sway = sin(f * 0.5) * 1.4;
    body.limb([[0, 1, 8], [sway * 0.4, -12, 6.4], [sway, -24, 5.4]]).blob(sway, -31, 5.6, 1, 1.12);
    for (const q of [-1, 1]) {
      body.limb([[sway + q * 3, -23, 3.4], [q * (7 + 5 * open), -24 - 3 * open, 2.8], [q * (9 + 9 * open), -18 - 15 * open, 2], [q * (8 + 10 * open), -22 - 19 * open, 0.4]]);
      body.limb([[sway + q * 4, -34, 2], [sway + q * 8, -38, 1.4], [sway + q * 7, -43, 0.4]]);
      for (let i = 0; i < 3; i++) body.lick(q * (4 + i * 3), 2, -0.1 + 9 - i * 2, 2.4, q * 4, f * 0.8 + i);
    }
    body.draw(p, c, { grain: 0.55, rise: f * 2.4, eat: max((1 - fade) * 0.75, (1 - cl(u * 5)) * 0.4), gain: 1.1, seed: 6, bright: 2.5 });
    for (const q of [-1, 1]) p.poly([[sway + q * 2.6 - 1.6, -32], [sway + q * 2.6 + 1.6, -32 - q * 0.6], [sway + q * 2.4, -29.4]], c[0], fade);
    p.line(sway - 1, -27, sway + 1, -27, c[0], fade);
  } else if (id === 'kindling-pillar') {
    // Lit from under the stones: it catches at the edges first and the middle climbs over them.
    const h = new Heat();
    for (let i = -3; i <= 3; i++) h.lick(i * 5 + sin(i * 9) * 1.5, 1, (40 - abs(i) * 8 + 4 * sin(f * 1.1 + i * 2)) * out(u * 1.8 - abs(i) * -0.05) * (0.3 + 0.7 * hold), 4.6 - abs(i) * 0.5, -i * 1.6, f * 0.9 + i * 1.3);
    h.draw(p, c, { grain: 0.38, rise: f * 5, eat: (1 - hold) * 0.6, gain: 1.2, seed: 9 });
    for (let i = 0; i < 9; i++) { const v = (rnd(i) + u * 1.6) % 1; p.dot((rnd(i, 3) - 0.5) * 34 + sin(v * 7 + i) * 2, -v * 44, c[3 + (i % 3)], fade * (1.2 - v)); }
  } else if (id === 'warding-bell') {
    // A bell of light let down over you; it is struck twice, and both times it holds.
    const drop = (1 - out(u * 3)) * -10, ring = max(0, sin(u * PI * 4)) * hold, a = fade * 0.98, W = (v) => (v < 0.16 ? 5 + v * 44 : 12 + (v - 0.16) * 7 + max(0, v - 0.72) ** 1.6 * 26);
    for (let j = 0; j <= 38; j++) {
      const v = j / 38, wd = W(v) + ring * sin(v * 9 + f) * 0.8, Y = drop - 39 + j, rim = j === 8 || j === 9 || j === 27 || j === 37 || j === 38;
      for (let x = -Math.round(wd); x <= wd; x++) { const n = x / wd, edge = abs(n) > 0.93; if (edge) p.dot(x, Y, c[n < 0 ? 5 : 3], a); else if (rim) p.dot(x, Y, c[n < -0.2 ? 4 : 3], a); else if (n < -0.5 && n > -0.66) p.dot(x, Y, c[3], a * 0.8); else if ((x + j * 2 + 200) % 9 === 0 && j > 10 && j < 27) p.dot(x, Y, c[2], a * 0.8); }
    }
    for (let i = -2; i <= 2; i++) { const X = i * 5.6, Y = drop - 21; p.line(X, Y - 4, X, Y + 4, c[4], a); p.line(X, Y - 3, X + (i % 2 ? 2 : -2), Y - 1, c[4], a); p.line(X, Y + 1, X + (i % 2 ? -2 : 2), Y + 3, c[3], a); }
    p.circle(0, drop - 41, 2.4, c[4], a); p.circle(0, drop - 41, 1, c[0], a); p.circle(sin(u * PI * 4) * 6, -1, 2.2, c[5], a);
    for (const q of [-1, 1]) for (let i = 0; i < 2; i++) { const v = (u * 4 + i * 0.5) % 2; if (v < 1) p.arc(0, -18, 24 + v * 12, 2.4 * (1 - v), q > 0 ? -0.5 : PI - 0.5, q > 0 ? 0.5 : PI + 0.5, c[4 - i], a * (1 - v)); }
  } else if (id === 'rift-cross') {
    if (cast < 0) {
      for (const d of [-1, 1]) { const L = 3 + wind * 7; p.line(-L, y0 + d * L * 0.9, L, y0 - d * L * 0.9, c[3], 0.5 + wind * 0.5); p.dot(-L, y0 + d * L * 0.9, c[5]); p.dot(L, y0 - d * L * 0.9, c[5]); }
      p.circle(0, y0, wind * 1.6, c[5]);
      return;
    }
    for (const [start, sign] of [[release, -1], [CASTS[id].second, 1]]) {
      if (f < start) continue;
      const age = f - start, a = cl(1.12 - age * 0.115) * cl((frames - f) / 3.5), g = sign * 0.72;
      rip(p, 0, y0, g, 21 * out((age + 1.4) / 3), 5 * a + 0.3, c, cl(a * 1.6), sign + 3);
      if (age < 3) flare(p, 0, y0, 13 - age * 3, 1, c, 5 + sign);
      shards(p, 0, y0, 25, cl((age + 1) / 9), 11, c, a, 10);
      const h = new Heat(); for (let i = -2; i <= 2; i++) h.lick(cos(g) * i * 6, y0 + sin(g) * i * 6 - 2, (9 - abs(i) * 2) * a, 1.8, 2, f + i); h.draw(p, c, { grain: 0.4, gain: 1.1 });
    }
  } else if (id === 'gale-snare') {
    if (cast < 0) {
      for (let i = 0; i < 3; i++) slash(p, 0, -4 - i * 9, 9 + i * 5 - wind * 4, i * 2 - f * 0.9 - 1.6, i * 2 - f * 0.9, 1.4 * wind + 0.3, c, 1, 0.34, i + 2);
      return;
    }
    // A wind with a waist: coil on coil, the back half dark behind the front half, dragging leaves and grave-dust in.
    const k = hold;
    for (const front of [0, 1]) for (let i = 0; i < 8; i++) {
      const v = i / 7, Y = -2 - v * 34, r = (6 + 17 * v ** 0.8) * (0.55 + 0.45 * k) + sin(f * 0.9 + i) * 1.4, X = sin(f * 0.6 + v * 4) * 2.4 * (1 - v * 0.4), g = f * 1.25 + i * 1.7;
      for (let q = 0; q < 2; q++) { const m = g + q * PI, a = front ? PI * 0.5 : PI * 1.5, near = ((m - a) % (2 * PI) + 3 * PI) % (2 * PI) - PI, from = a - 1.45 + near * 0.12, to = a + 1.45 + near * 0.12; if (q) continue; slash(p, X, Y, r, from, to, (front ? 2.9 : 2) * k + 0.3, front ? c : c.slice(0, 4), front ? k : k * 0.8, 0.3, i * 3 + (f % 4)); }
    }
    for (let i = 0; i < 12; i++) { const v = rnd(i, 2), g = f * (0.55 + 0.2 * rnd(i, 3)) + i * 2.1, r = (9 + 18 * v) * (1.2 - t * 0.35); const X = cos(g) * r, Y = -3 - v * 33 + sin(g) * r * 0.3; p.line(X, Y, X - sin(g) * 2.4, Y + cos(g), c[2 + (i % 4)], fade); }
  } else if (id === 'ash-comet') {
    if (cast < 0) {
      const h = new Heat(); h.blob(0, -9, 3 + wind * 5); for (let i = 0; i < 5; i++) { const g = i * 1.26 + f * 0.7; h.limb([[cos(g) * 4, -9 + sin(g) * 4, 2.4], [cos(g + 0.7) * (15 - wind * 6), -9 + sin(g + 0.7) * (13 - wind * 6), 0.4]]); }
      h.draw(p, c, { grain: 0.34, gain: 1.2, eat: 0.3 * (1 - wind) }); return;
    }
    const L = min(38, 9 + cast * 7) * (0.35 + 0.65 * hold), h = new Heat();
    for (let i = -2; i <= 2; i++) { const pts = []; for (let q = 0; q <= 6; q++) { const v = q / 6; pts.push([1 - L * v * (1 - abs(i) * 0.14), -9 + i * 3.6 * (1 - v * 0.3) + sin(v * 6 - f * 1.3 + i * 1.6) * 3 * v, 4.8 * (1 - v) ** 0.8 + 0.3]); } h.limb(pts); }
    h.blob(1, -9, 10.5 * (0.5 + 0.5 * hold)).draw(p, c, { grain: 0.4, eat: (1 - hold) * 0.55, gain: 1.25, seed: 3 });
    // The stone in it: something's skull, still falling.
    const r = 6.2 * (0.6 + 0.4 * hold);
    p.circle(2.5, -9.5, r + 0.8, c[0], hold); p.circle(2.5, -9.5, r, c[1], hold); p.circle(1.6, -11, r * 0.6, c[2], hold);
    p.poly([[3, -11.5], [6.6, -12.4], [6, -8.6], [3.6, -9]], c[5], hold); p.poly([[-1.6, -11], [1, -11.5], [0.6, -8.8], [-1, -9]], c[4], hold); p.line(2, -8, 1.6, -6.4, c[0], hold); for (let i = 0; i < 4; i++) p.line(-0.5 + i * 2, -5, -0.6 + i * 2.1, -3.6, c[4], hold);
    p.line(4, -15.4, 2.4, -13, c[4], hold); p.line(2.4, -13, 3.6, -12, c[4], hold);
    shards(p, -L * 0.4, -9, 20, ((f * 0.21) % 1), 9, c, fade, 8);
  } else if (id === 'frostwake') {
    if (cast < 0) {
      // Rime runs out over the stones first, in ferns.
      for (const d of [-1, 1]) { const L = 34 * wind; p.line(0, 0, d * L, 0, c[4]); p.line(0, 1, d * L, 1, c[1]); for (let i = 1; i < 9; i++) { const X = d * i * 4; if (abs(X) > L) break; const l = 2 + (i % 3) * 1.4 * wind; p.line(X, 0, X + d * l, -l, c[3]); p.line(X + d * l * 0.5, -l * 0.5, X + d * l * 1.2, -l * 0.5, c[5]); } }
      return;
    }
    for (const back of [1, 0]) for (const d of [-1, 1]) for (let j = 0; j < 6; j++) {
      if (j % 2 !== back) continue;
      const X = d * (4 + j * 6), grow = out((f - 3 - j * 0.35) * 0.6) * (f < 12 ? 1 : cl((16.4 - f) * 0.25)), H = (back ? 26 : 18 + rnd(j, 3) * 6) * grow * (1 - j * 0.03), lean = d * (3 + j * 0.9), W = back ? 3.4 : 4.6;
      if (H < 2) continue;
      const tip = [X + lean, -H], a = 1;
      p.poly([[X - W - 1, 1], [tip[0], tip[1] - 1.4], [X + W + 1, 1]], c[0], a);
      p.poly([[X - W, 0], tip, [X + W, 0]], c[back ? 1 : 2], a);
      p.poly([[X - W, 0], tip, [X - W * 0.1, 0]], c[back ? 2 : 3], a);
      p.poly([[X - W, 0], [tip[0], tip[1] + 1], [X - W * 0.55, 0]], c[back ? 3 : 4], a);
      p.line(X - W * 0.1, 0, tip[0], tip[1] + 2, c[back ? 3 : 5], a);
      p.line(X + W * 0.3, -H * 0.24, X + lean * 0.7, -H * 0.62, c[4], a); p.px(tip[0], tip[1], c[5]);
      if (!back) p.poly([[X + d * W * 0.5, 0], [X + d * (W + 5), -H * 0.34], [X + d * (W + 1), 0]], c[3], a);
    }
    for (let i = 0; i < 14; i++) { const v = (rnd(i) + t) % 1; p.dot((rnd(i, 1) - 0.5) * 74, -v * 26, c[4 + (i & 1)], fade * (1 - v)); }
    p.glowLine(-34, -3, 34, -3, 7, c[2], 0.3 * fade);
  } else if (id === 'crownfall') {
    const first = CASTS[id].first, hit = f - first, tip = -16 + 16 * min(1, (f / first) ** 4), a = hit < 3 ? 1 : cl((frames - f) / 4.5);
    if (hit < 0) for (const d of [-1, 1]) { const x = d * (15 - f * 0.9); p.line(x, 0, x - d * 4, 0, c[4]); p.line(x, 0, x, -3, c[3]); p.line(d * 2, tip - 40, d * 2, tip - 40 - f * 0.9, c[2], 0.7); }
    if (hit >= 0) {
      const h = new Heat(), v = hit / (frames - first);
      cracks(p, 0, 0, 30, cl((hit + 1) / 3), c, { seed: 4, arms: 8, sy: 0.16, hot: 1 - v * 0.8 });
      for (let i = -4; i <= 4; i++) if (i) h.lick(i * 3.4, 1, (22 - abs(i) * 3.2 + (i % 2) * 4) * out((hit + 1) / 2) * (1 - v * 0.75), 2.8, i * 2.6, f * 1.1 + i);
      h.draw(p, c, { grain: 0.36, gain: 1.2, eat: v * 0.5, rise: f * 4 }); shards(p, 0, -3, 32, cl((hit + 1) / 8), 14, c, a, 16);
    }
    // A king's sword, point down; its guard is his crown.
    const Y = tip;
    p.poly([[-4.4, Y - 23], [4.4, Y - 23], [3.2, Y - 6], [0, Y + 1], [-3.2, Y - 6]], c[0], a); p.poly([[-3.4, Y - 23], [0, Y - 23], [0, Y], [-2.4, Y - 6]], c[4], a); p.poly([[0, Y - 23], [3.4, Y - 23], [2.4, Y - 6], [0, Y]], c[2], a); p.line(0, Y - 22, 0, Y - 7, c[5], a); p.line(-3, Y - 21, -2.3, Y - 7, c[5], a);
    p.poly([[-10, Y - 24], [10, Y - 24], [8, Y - 21], [-8, Y - 21]], c[0], a); p.line(-9, Y - 23, 9, Y - 23, c[3], a); p.line(-8, Y - 22, 8, Y - 22, c[1], a);
    for (let i = -2; i <= 2; i++) { const l = i % 2 ? 4 : 6.4; p.tri(i * 4 - 2, Y - 24, i * 4 + 2, Y - 24, i * 4.8, Y - 24 - l, c[3], a); p.line(i * 4 - 1, Y - 24, i * 4.8, Y - 24 - l, c[5], a); }
    p.rect(-1, Y - 36, 3, 8, c[1], a); p.line(-1, Y - 36, -1, Y - 29, c[3], a); p.circle(0.5, Y - 38, 2.2, c[3], a); p.px(0, Y - 39, c[5]); p.circle(0.4, Y - 23, 1.4, c[5], a);
    if (hit >= 0 && hit < 2) flare(p, 0, -2, 18 - hit * 6, 1, c, 2);
  } else if (id === 'echo-wing') {
    // One wing, torn off something that could fly, still turning.
    const g = f * 0.94, size = min(1, (f + 1) / 4) * (f > 13 ? 0.62 : 1);
    for (const d of [0, PI]) {
      for (let i = 3; i >= 0; i--) feather(p, cos(g + d + i * 0.42) * 2, -12 + sin(g + d + i * 0.42) * 2, g + d + i * 0.42, (15.5 - i * 2.3) * size, 3.2, i ? c : [c[0], c[1], c[3], c[4], c[5], c[5]], fade);
      slash(p, 0, -12, 13.4 * size, g + d - 1.1, g + d - 0.1, 2.4 * hold, c, fade, 1, d ? 2 : 5);
    }
    p.circle(0, -12, 2.5, c[0], fade); p.circle(0, -12, 1.6, c[5], fade);
    if (f === 9) flare(p, 0, -12, 13, 1, c, 3);
  } else if (id === 'pyre-heart') {
    // Two wings of fire thrown wide; then all of it goes back into the heart, and the heart goes.
    const gather = f >= 10, span = f < release ? 9 + f * 3 : f < 10 ? 42 - max(0, f - 7) ** 2 * 2.6 : 17 - (f - 10) * 1.5, h = new Heat();
    for (const d of [-1, 1]) for (let i = 0; i < 5; i++) {
      const L = span * (1 - i * 0.15), rise = (f < release ? 24 : 25) - i * 5.4, pts = [];
      for (let q = 0; q <= 6; q++) { const v = q / 6; pts.push([d * L * v, -7 - rise * v ** 1.7 - 4 * sin(5 * v + f * 0.7 + i) * v + i * 2.2 * v - (gather ? (f - 10) * 1.4 : 0), (4.2 - i * 0.35) * (1 - v) ** 0.55 + 0.3]); }
      h.limb(pts);
    }
    h.draw(p, c, { grain: 0.36, eat: max((1 - hold) * 0.5, gather ? (f - 10) * 0.07 : 0), gain: 1.15, seed: 8, rise: f * 3 });
    const b = gather ? 1.5 - (f - 10) * 0.12 : 1 + 0.14 * sin(f * 1.5), H = (q, col) => { p.circle(-2.5 * q, -13, 3.1 * q, col, fade); p.circle(2.5 * q, -13, 3.1 * q, col, fade); p.poly([[-5.2 * q, -12], [5.2 * q, -12], [0.4, -12 + 7.6 * q]], col, fade); };
    H(b * 1.22, c[0]); H(b, c[2]); H(b * 0.68, c[4]); p.line(-2 * b, -15, -3.6 * b, -13, c[5], fade); p.line(1, -14, -0.6, -11, c[0], fade); p.line(-0.6, -11, 1, -9, c[0], fade);
    if (f === 10 || f === 11) flare(p, 0, -12, 20 - (f - 10) * 6, 1, c, 7);
    if (gather) shards(p, 0, -12, 34, (f - 9) / 8, 16, c, fade, 6);
  } else if (id === 'star-aegis') {
    // Two halves of a shell of star-glass, leaded like a chapel window. They close on you, then are thrown open.
    const r = f < release ? 13 - f * 1.8 : 33 - max(0, 8 - f) * 0.9, a = fade;
    for (const d of [-1, 1]) {
      const at = (v, q) => [d * (r - 12 * (2 * v - 1) ** 2 - q * (1 - (2 * v - 1) ** 2 * 0.6)), 1 - 36 * v];
      for (let i = 0; i < 5; i++) { const v0 = i / 5, v1 = (i + 1) / 5; p.poly([at(v0, 0), at(v1, 0), at(v1, 8), at(v0, 8)], [c[1], c[2], c[3], c[2], c[1]][i], a * 0.94); p.poly([at(v0, 0), at(v1, 0), at((v0 + v1) / 2, 5)], [c[2], c[3], c[4], c[3], c[2]][i], a); }
      for (let i = 0; i <= 20; i++) { const v = i / 20, [x, y] = at(v, 0), [X, Y] = at(v, 8); p.dot(x, y, c[5], a); p.dot(x + d, y, c[3], a); p.dot(X, Y, c[0], a); }
      for (let i = 0; i <= 5; i++) p.line(...at(i / 5, 0), ...at(i / 5, 8), c[0], a);
      const [sx, sy] = at(0.5, 3); for (let i = 0; i < 4; i++) { const g = i * PI / 2, l = i % 2 ? 7 : 4.4; p.poly([[sx + cos(g) * l, sy + sin(g) * l], [sx - sin(g) * 1.5, sy + cos(g) * 1.5], [sx + sin(g) * 1.5, sy - cos(g) * 1.5]], c[5], a); }
      if (f >= release) slash(p, d * (r - 26), -17, 31, d > 0 ? -0.75 : PI + 0.75, d > 0 ? 0.6 : PI - 0.6, 2.2 * hold, c, hold, 0.86, 3);
    }
    if (f >= release) shards(p, 0, -17, 42, t, 14, c, fade, 4);
    if (f === release || f === release + 1) flare(p, 0, -17, 17 - (f - release) * 6, 1, c, 11);
  }
}

for (const [row, id] of ids.entries()) {
  const c = fit(ramps[row % 4], 6);
  const mod = {
    meta: { name: id, duration, loop: false, size: [w, h], origin: [w / 2, feet], fps },
    draw(p, t) {
      if (t > duration - 1e-6) return;
      const f = Math.floor(t * fps + 1e-6);
      paint(p, id, f, c);
      // The last of it is a few sparks going out, never nothing.
      if (f > 13) for (let i = 0; i < 4; i++) p.px((rnd(i, row) - 0.5) * 40, -6 - rnd(row, i) * 26 - (f - 13) * 2, c[4 - (i & 1)]);
    },
  };
  const fx = createFx(mod, { x: w / 2, y: feet, light: 0.4 });
  const frame = createFrame(w, h),
    tile = new Pixmap(w, h);
  for (let f = 0; f <= frames; f++) {
    if (f) fx.update(1 / fps);
    fx.draw(clearFrame(frame));
    composite(frame, tile.data);
    if (f === frames) {
      if (tile.data.some((v) => v)) throw new Error(id + ' has no clean ending');
      break;
    }
    const ink = frame.color;
    if (!ink.some((v) => v)) throw new Error(id + ' blank ' + f);
    sheet.blit(tile, w * f, row * h);
    if (samples.includes(f)) preview.blit(tile, w * samples.indexOf(f), row * h);
  }
}
writeFileSync(new URL('../src/game/world/skill-casts.png', import.meta.url), encodePNG(sheet));
if (process.argv[2]) writeFileSync(process.argv[2], encodePNG(preview));
