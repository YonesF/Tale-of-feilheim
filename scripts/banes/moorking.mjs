// The Moor King's bane (T-165), "The moor breathes for him", written frame by frame on PixelFX core: the marks where the
// peat will heave, the heave itself (a lung of black peat with a bog body's face pressing up through it, tearing and
// gasping), the marsh gas it lets out, and the wet remains that sink back into the sand.
import { Particles, Lights, P, Rng, hex, mix, rand, noise, noise2, clamp, smooth, cycle, bolt, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, ceil, round, pow, sqrt, hypot } = Math;

// Peat, dark to light; the bog body's tanned leather; grave-fire, the King's own green; teeth; dry reed.
const PEAT = ['#0b0f0e', '#1a140f', '#2d2117', '#4e3b26', '#77603f'].map(hex);
const SKIN = ['#2a190e', '#51331d', '#80603c', '#a98552', '#d2b07a'].map(hex);
const FIRE = ['#0e2e22', '#1d6a47', '#5fe09a', '#a8f5c8', '#e8ffef'].map(hex);
const TOOTH = ['#857852', '#d8cba2'].map(hex);
const REED = ['#4a4326', '#8c7f4c', '#c2b479'].map(hex);
const MUD = hex('#130e0a');
/** Peat lit green from the cracks inside it. */
const SICK = [mix(PEAT[1], FIRE[0], 0.6), mix(PEAT[2], FIRE[1], 0.5), mix(PEAT[3], FIRE[2], 0.45)];

/** The mound's height in each heave frame (px): src/game/combat/banes/moorking.ts hurts with the same table. */
const HEIGHT = [5, 13, 21, 27, 31, 32, 32, 29, 23, 15, 8, 2];
const FOOT = 22;

// ── The mark ────────────────────────────────────────────────────────────────────
// A stain of black peat welling up through the sand, bubbling, fingertips breaking its skin; round it a grave-green ring
// exactly as wide as the mound that will come, a white core on its near side; over it the mound's outline in dots that
// climb. A fainter second mark at its right for the moor's second breath (rage 2).
function stain(p, cx, seed, faint) {
  for (let x = -25; x <= 25; x++) {
    const e = 1 - pow(abs(x + 0.5) / 25.5, 2) + noise(x * 0.45, seed) * 0.16;
    if (e <= 0.02) continue;
    const ry = 3.2 * sqrt(min(1, e));
    for (let y = -ceil(ry); y <= ceil(ry); y++) {
      const d = abs(y + 0.5) / ry;
      if (d > 1) continue;
      const c = faint ? (d < 0.6 ? PEAT[2] : PEAT[3]) : d < 0.5 && e > 0.3 ? PEAT[0] : d < 0.85 ? PEAT[1] : PEAT[2];
      p.px(cx + x, y, c);
    }
    // its wet top edge catches the light
    if (!faint && e > 0.25 && rand(x, seed) < 0.5) p.px(cx + x, -ceil(ry * 0.8), PEAT[3]);
  }
}

function ring(p, cx, faint) {
  const rx = FOOT - 0.5, ry = 3;
  for (let j = 0; j < 180; j++) {
    const a = (j / 180) * PI * 2, x = cx + cos(a) * rx, y = sin(a) * ry, near = sin(a) > -0.2;
    p.px(x, y, faint ? (near ? FIRE[2] : FIRE[1]) : near ? FIRE[2] : FIRE[1]);
  }
  if (!faint)
    for (let j = 0; j < 120; j++) {
      const a = 0.2 + (j / 120) * (PI - 0.4);
      p.px(cx + cos(a) * (rx - 1.5), sin(a) * (ry - 1), FIRE[4]);
    }
  for (const s of [-1, 1]) {
    // the ring's ends burn brightest: there the mound's foot will stand
    p.px(cx + s * rx, 0, faint ? FIRE[3] : FIRE[4]);
    p.px(cx + s * rx, -1, FIRE[2]);
  }
  p.glowLine(cx - rx + 4, 1.5, cx + rx - 4, 1.5, 4, FIRE[2], faint ? 0.15 : 0.4);
}

function climb(p, cx, ph, faint) {
  // the mound to come, its outline in dots, a bright one climbing up each side
  const n = faint ? 16 : 24;
  for (let i = 0; i <= n; i++) {
    const a = PI * (i / n), x = -cos(a) * (FOOT - 0.5), y = -domeTop(x, HEIGHT[5], 5, 0);
    if (y > -4) continue;
    const lead = abs(((i / n) * 2 - ((ph * 2) % 1) * 2) % 1) < 0.02 || abs(((1 - i / n) * 2 - ((ph * 2) % 1) * 2) % 1) < 0.02;
    p.px(cx + x, y, lead ? (faint ? FIRE[2] : FIRE[4]) : FIRE[1]);
    if (lead) p.glow(cx + x, y, 4, FIRE[2], 0.3);
  }
}

function bubbles(p, cx, ph, seed, n) {
  cycle(ph * 0.5, 0.5, n, seed, (r) => r.range(0.25, 0.42), (age, life, r) => {
    const x = cx + round(r.range(-17, 17)), u = age / life, y = -1 - round(u * r.range(2, 4));
    if (u < 0.75) {
      p.px(x, y, FIRE[3]);
      p.px(x, y + 1, PEAT[0]);
    } else {
      // it pops into a lick of grave-fire
      p.px(x, y - 1, FIRE[4]);
      p.px(x, y, FIRE[2]);
      p.px(x - 1, y + 1, FIRE[1]);
      p.px(x + 1, y + 1, FIRE[1]);
      p.glow(x, y, 4, FIRE[2], 0.45);
    }
  });
}

function fingertips(p, cx, ph) {
  // the drowned court below: fingertips break the peat's skin, twitch, and go under again
  const tips = [[-11, 0.0], [-8, 0.35], [6, 0.6], [13, 0.15]];
  for (const [x, at] of tips) {
    const u = (ph + at) % 1, h = u < 0.25 ? 1 : u < 0.55 ? 2 : u < 0.7 ? 1 : 0;
    for (let j = 1; j <= h; j++) p.px(cx + x, -1 - j, j === h ? SKIN[4] : SKIN[2]);
    if (h) p.px(cx + x + 1, -2, PEAT[0]);
  }
}

function drawMark(p, t) {
  const f = round(t * 8) % 8, ph = (f % 4) / 4, two = f >= 4;
  stain(p, 0, 3, false);
  if (two) stain(p, 36, 5, true);
  climb(p, 0, ph, false);
  if (two) climb(p, 36, ph + 0.5, true);
  fingertips(p, 0, ph);
  ring(p, 0, false);
  if (two) ring(p, 36, true);
  bubbles(p, 0, ph, 11, 5);
  if (two) bubbles(p, 36, ph + 0.5, 13, 3);
  p.glow(0, -1, 20, FIRE[2], 0.25);
  if (two) p.glow(36, -1, 18, FIRE[2], 0.1);
}

// ── The heave ───────────────────────────────────────────────────────────────────
// A lung of black peat heaves up, lit from the sky on its left; the skin stretches until the grave-light shows through
// in hairline cracks; a bog body's face presses up through it, sockets weeping peat water, a hand at its flank pushing
// its fingers through; at the top it tears and gasps, then sucks back down into a dimple.

/** The height of the mound's top over x (px): a lung, its crown a little left, a lobe where the hand pushes. */
function domeTop(x, H, f, lobe = 1) {
  const u = x / FOOT;
  if (abs(u) >= 1 || H <= 0) return 0;
  const sag = f >= 9 ? 0.85 : 0.55;
  const v = u + 0.1 * (1 - u * u);
  let h = H * pow(max(0, 1 - v * v), sag);
  h += lobe * H * 0.07 * Math.exp(-(((u + 0.52) / 0.16) ** 2)) * (f >= 3 && f <= 8 ? 1 : 0.3);
  h += H * 0.04 * Math.exp(-((u / 0.22) ** 2));
  return max(0, h + noise(x * 0.3, 17) * min(0.9, H / 14));
}

// hairline cracks of grave-light: a fine web radiating from round the face over the stretched skin, each a short jagged
// line with a fork or two (fixed paths, in px from the face's middle, grown by frame)
const CRACKS = (() => {
  const R = new Rng(31), out = [];
  for (let i = 0; i < 9; i++) {
    const a = -PI * 0.1 + (i / 8) * PI * 1.2 + R.range(-0.15, 0.15), r0 = 7.5 + R.range(0, 1), len = R.range(4, 9);
    const x0 = cos(a) * r0 * 0.85, y0 = sin(a) * r0, x1 = cos(a) * (r0 + len) * 0.95, y1 = sin(a) * (r0 + len) * 0.9;
    const main = bolt(R, x0, y0, x1, y1, { jag: 0.3, depth: 2 });
    out.push({ pts: main, at: R.range(0, 0.5) });
    if (R.chance(0.5)) {
      const [bx, by] = main[2], b = a + R.sign() * R.range(0.5, 0.9);
      out.push({ pts: bolt(R, bx, by, bx + cos(b) * len * 0.5, by + sin(b) * len * 0.5, { jag: 0.3, depth: 1 }), at: 0.5 + R.range(0, 0.3) });
    }
  }
  return out;
})();

function heaveBody(p, f) {
  const H = HEIGHT[f];
  if (H < 3) return;
  const top = (x) => domeTop(x, H, f);
  p.shade(-FOOT - 1, -H - 4, FOOT + 1, 0, (x, y, out) => {
    const hy = -y, tp = top(x);
    if (hy > tp) return;
    // rim light that follows the silhouette: lit where the top faces the sky on the left, dark where it turns away
    const s = (top(x + 1) - top(x - 1)) / 2, n = 1 / hypot(s, 1), lit = (s * 0.62 + 0.78) * n;
    const e = tp - hy, u = x / FOOT, soft = noise2(x * 0.16, hy * 0.2, 9) * 0.12;
    let i;
    if (abs(u) > 0.94 || hy < 1) i = 0;
    else if (e < 1) i = lit + soft > 0.8 ? 4 : lit + soft > 0.35 ? 3 : 1;
    else if (e < 3.2) i = lit + soft > 0.82 ? 3 : lit + soft > 0.2 ? 2 : 1;
    else i = u + soft > 0.42 ? (u + soft > 0.76 ? 0 : 1) : hy < 4 ? 1 : 2;
    out.c = PEAT[i];
  });
  // the grave-light inside shows through the stretched skin in hairline cracks round the face
  if (f >= 3 && f <= 9) {
    const g = f <= 6 ? (f - 2) / 4 : 1 - (f - 6) / 4, fx = -1, fy = -H + 9;
    for (const c of CRACKS) {
      const k = clamp((g - c.at) / (1 - c.at) * 1.6);
      if (k <= 0) continue;
      const n = max(2, round(k * c.pts.length));
      for (let i = 1; i < n; i++) {
        const [x0, y0] = c.pts[i - 1], [x1, y1] = c.pts[i];
        if (-(fy + y1) > top(fx + x1) - 1) continue;
        p.line(fx + x0, fy + y0, fx + x1, fy + y1, i === 1 && f >= 5 && f <= 7 ? FIRE[4] : i < 3 ? FIRE[2] : FIRE[1]);
      }
      p.glow(fx + c.pts[0][0], fy + c.pts[0][1], 4, FIRE[2], 0.25 * k);
    }
  }
  // wet sheen: glints along the lit shoulder
  for (const [x, q] of [[-9, 0], [-5, 1], [-14, 2]]) {
    const y = -domeTop(x, H, f) + 1 + q % 2;
    if (H > 9 && rand(f, q) < 0.8) p.px(x, y, q === 1 ? WHITE : FIRE[3]);
  }
  // the ground torn round its foot: lips of wet peat curled back, mud spread on the sand
  for (let x = -FOOT - 2; x <= FOOT + 1; x++) {
    p.px(x, 0, abs(x) > FOOT - 1 ? PEAT[1] : MUD);
    if (rand(x, 3) < 0.4) p.px(x, 1, PEAT[1]);
  }
  for (const s of [-1, 1]) {
    p.px(s * (FOOT + 1), -1, PEAT[3]);
    p.px(s * (FOOT + 2), 0, PEAT[2]);
    if (H > 12) p.px(s * (FOOT + 1) + (s > 0 ? 0 : 1), -2, PEAT[4]);
  }
}

// two broken reeds carried up on the peat
function reeds(p, f) {
  const H = HEIGHT[f];
  if (H < 9) return;
  for (const [x, len, lean] of [[11, 9, 0.45], [14, 6, 0.8]]) {
    const y0 = -domeTop(x, H, f) + 1;
    for (let j = 0; j <= len; j++) p.px(x + j * lean, y0 - j, j === len ? REED[2] : j > len / 2 ? REED[1] : REED[0]);
  }
}

// the face, pressing up through the peat: relief while it is covered, tanned leather once it has torn through
function face(p, f) {
  const H = HEIGHT[f];
  if (f < 2 || f > 10) return;
  const fx = -1, fy = -H + 9;
  const open = f >= 6 && f <= 8;
  if (!open) {
    // the skin pulled tight over brow, cheekbones and nose; the sockets and the mouth suck it in
    const k = f <= 5 ? (f - 1) / 4 : max(0.2, 1 - (f - 8) / 2.5);
    p.ellipse(fx, fy + 1, 5.5 * k + 1, 7 * k + 1, PEAT[3]);
    p.ellipse(fx - 1, fy - 1, 3.6 * k + 0.4, 3.6 * k + 0.4, PEAT[4]);
    if (f < 3) return;
    for (const s of [-1, 1]) p.ellipse(fx + s * 2.4, fy - 0.5, 1.4, 1.7, PEAT[1]);
    p.px(fx, fy + 1.5, PEAT[4]);
    const m = f >= 9 ? 1.2 : 1 + (f - 3) * 0.45;
    p.ellipse(fx, fy + 5, 1.8, m, PEAT[0]);
    if (f === 5) {
      // it tears: the skin splits across the mouth, white grave-fire in the throat
      p.ellipse(fx, fy + 5, 1, m * 0.55, FIRE[4]);
      p.line(fx - 5, fy + 3, fx - 2, fy + 5, FIRE[4]);
      p.line(fx + 2, fy + 5, fx + 5, fy + 2, FIRE[4]);
      p.line(fx - 4, fy - 4, fx + 3, fy - 5, FIRE[3]);
      p.glow(fx, fy + 4, 10, FIRE[3], 0.5);
    }
    return;
  }
  // torn open: a ragged hole in the peat, its flaps curled back, the leathery face shoved up through it
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * PI * 2, r = 8.2 + rand(i, 4) * 1.6;
    p.line(fx + cos(a) * 6, fy + 1 + sin(a) * 7.5, fx + cos(a) * r, fy + 1 + sin(a) * (r + 1.2), i % 3 ? PEAT[3] : PEAT[4]);
  }
  p.ellipse(fx, fy + 1, 7, 8.6, PEAT[0]);
  // the head: lit from the left, sunk at the cheeks, creased
  p.ellipse(fx, fy + 0.5, 6, 7.6, SKIN[1]);
  p.ellipse(fx - 0.7, fy - 0.3, 5, 6.6, SKIN[2]);
  p.ellipse(fx - 2, fy - 2.2, 2.6, 2.8, SKIN[3]);
  p.px(fx - 3, fy - 4, SKIN[4]);
  p.line(fx - 3, fy - 5, fx + 2, fy - 5, SKIN[1]);
  p.line(fx - 4, fy - 3, fx + 3, fy - 3, SKIN[4]);
  // sockets: deep, a green glint in each, peat water running out of them
  for (const s of [-1, 1]) {
    p.ellipse(fx + s * 2.5, fy - 0.8, 1.5, 1.9, PEAT[0]);
    p.px(fx + s * 2.5 - (s > 0 ? 1 : 0), fy - 1, FIRE[2]);
    p.line(fx + s * 3.6, fy + 0.5, fx + s * 3.8, fy + 4, SKIN[0]);
    const run = f === 6 ? 3 : f === 7 ? 5 : 6;
    for (let j = 1; j <= run; j++) p.px(fx + s * 2.5 + (j > 3 ? s : 0), fy + 0.5 + j, j === run ? FIRE[3] : PEAT[0]);
  }
  // a nose sunk to two slits
  p.px(fx - 0.6, fy + 1.4, SKIN[3]);
  p.px(fx - 1, fy + 2.4, SKIN[0]);
  p.px(fx + 0.5, fy + 2.4, SKIN[0]);
  // the mouth agape, lips drawn back off the teeth
  const m = f === 6 ? 3.6 : f === 7 ? 3.3 : 2.6;
  p.ellipse(fx, fy + 5.6, 2.8, m + 0.6, SKIN[0]);
  p.ellipse(fx, fy + 5.6, 2.1, m, PEAT[0]);
  for (let i = -1; i <= 1; i++) p.px(fx + i * 1.3, fy + 5.6 - m + 0.5, i ? TOOTH[0] : TOOTH[1]);
  p.px(fx + 1, fy + 5.6 + m - 0.6, TOOTH[0]);
  if (f === 6) {
    // the gasp: white grave-fire bursts out of the throat
    p.ellipse(fx, fy + 6, 1.3, m * 0.6, WHITE);
    p.glow(fx, fy + 6, 14, FIRE[3], 0.75);
  } else p.px(fx, fy + 6.5, FIRE[2]);
  // strings of peat skin still stretched across it
  p.line(fx - 6, fy - 2, fx - 2, fy + 3, PEAT[3]);
  p.line(fx + 6, fy - 4, fx + 3, fy + 2, PEAT[4]);
  if (f === 8) p.line(fx - 6, fy + 4, fx + 6, fy + 1, PEAT[3]);
}

// a hand pressing up from inside the mound's flank; at the peak its fingertips come through
function hand(p, f) {
  if (f < 3 || f > 8) return;
  const H = HEIGHT[f], x0 = -12, y0 = -domeTop(x0, H, f) + 2;
  const through = f >= 6 && f <= 7;
  for (let i = 0; i < 4; i++) {
    const x = x0 - 2 + i * 2, y = y0 + abs(i - 1.6) * 0.9;
    p.line(x, y + 1, x - 1, y + 5, PEAT[4]);
    p.line(x + 1, y + 1, x, y + 5, PEAT[1]);
    if (through) {
      p.px(x, y, SKIN[3]);
      p.px(x, y - 1, SKIN[4]);
      if (f === 7) p.px(x, y - 2, SKIN[2]);
    }
  }
  p.ellipse(x0 + 1, y0 + 7, 3.6, 1.8, PEAT[3]);
  p.px(x0 + 4, y0 + 4, PEAT[4]);
}

function drawHeave(p, t) {
  const f = min(HEIGHT.length - 1, round(t * 24));
  const H = HEIGHT[f];
  if (f === HEIGHT.length - 1) {
    // a dimple: the peat sucked shut, a lip of wet peat round a dark hole, one last glint of the light below
    for (let x = -FOOT; x <= FOOT; x++) {
      const u = abs(x) / FOOT;
      p.px(x, 0, u < 0.4 ? PEAT[0] : PEAT[1]);
      p.px(x, 1, PEAT[1]);
      if (u > 0.35 && u < 0.8) p.px(x, -1, u < 0.55 ? PEAT[3] : PEAT[2]);
      if (u > 0.5 && u < 0.62) p.px(x, -2, PEAT[4]);
    }
    p.px(-1, 0, FIRE[2]);
    p.glow(-1, 0, 7, FIRE[2], 0.3);
    return;
  }
  heaveBody(p, f);
  hand(p, f);
  face(p, f);
  // clods of peat flung off as it heaves fast
  if (f <= 2)
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, u = (f + 1) / 3, x = s * (FOOT - 3 + u * (1 + rand(i, 2) * 2)), y = -H * 0.45 - u * 3 + u * u * 5 * rand(i, 5);
      p.px(x, min(-1, y), PEAT[i % 3 ? 2 : 4]);
    }
  p.glow(-2, -H * 0.6, min(16, 5 + H * 0.4), FIRE[2], 0.16);
}

// ── The gas ─────────────────────────────────────────────────────────────────────
// The gasp: a pop of grave-fire at the mouth, then a column of marsh gas that billows up, thins and is gone; flecks of
// peat water flung out with it.
function createGas(o) {
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [FIRE[4], FIRE[3], FIRE[2], FIRE[1]], haze: FIRE[1] });
  const lights = new Lights();
  lights.add(0, -2, 15, FIRE[3], 0.85, 0.22);
  lights.add(0, -2, 7, WHITE, 0.6, 0.08);
  // the column: puffs one over another, the first fastest and furthest
  for (let i = 0; i < 9; i++) {
    const q = i / 8;
    ps.spawn(P.VAPOUR, R.range(-1.5, 1.5), -1 - q * 3, R.range(-7, 7), -(70 - q * 40) * R.range(0.8, 1.1), R.range(0.3, 0.42), q < 0.4 ? FIRE[3] : FIRE[2], 3.6 - q * 1.4 + R.range(0, 0.6), q * 0.08);
  }
  // licks of grave-fire riding in it
  for (let i = 0; i < 6; i++) {
    const a = -PI / 2 + R.range(-0.7, 0.7), sp = R.range(30, 80);
    ps.spawn(P.MOTE, R.range(-1, 1), -2, cos(a) * sp, sin(a) * sp, R.range(0.14, 0.32), R.chance(0.5) ? FIRE[4] : FIRE[3], 0.45, R.range(0, 0.06));
  }
  // spittle of peat water: dark drops thrown up, falling back
  const drops = [];
  for (let i = 0; i < 5; i++) {
    const a = -PI / 2 + R.range(-1.1, 1.1), sp = R.range(40, 75);
    drops.push({ x: 0, y: -2, vx: cos(a) * sp, vy: sin(a) * sp });
  }
  let t = 0;
  return {
    update(dt) {
      t += dt;
      for (const d of drops) {
        d.vy += 420 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      ps.draw(p, 'back');
      if (t < 0.13) {
        // a tongue of grave-fire leaps out of the mouth: white heart, green body
        const k = 1 - t / 0.13, h = 5 + 9 * (1 - k);
        p.ellipse(0, -h * 0.5, 1.8 * k + 1.2, h * 0.55, FIRE[2]);
        p.ellipse(0, -h * 0.42, 1.1 * k + 0.6, h * 0.38, FIRE[3]);
        p.ellipse(0, -h * 0.3, 0.7, h * 0.22, WHITE);
      }
      for (const d of drops) if (d.y < 2) {
        p.px(d.x, d.y, PEAT[0]);
        p.px(d.x, d.y - 1, FIRE[3]);
      }
      ps.draw(p, 'front');
      lights.draw(p);
    },
  };
}

// ── The remains ─────────────────────────────────────────────────────────────────
// A patch of wet peat; a hand reaching out of it and a jaw go under; bubbles rise and pop into little green flames; it
// dries, cracks, and is gone.
const HAND = [
  '..a.a.a..',
  'a.b.b.b..',
  'b.b.b.b.a',
  'b.bbbbb.b',
  '.bbbbbbbb',
  '.bbbbbbb.',
  '..bbbbb..',
  '...cbb...',
  '...cbm...',
  '...cmm...',
];
const JAW = ['t.t.t.t', 'ttttttt', 'j.....j', '.jjjjj.'];

function drawRemains(p, t) {
  const f = round(t * 6), u = f / 11;
  const dry = smooth(0.25, 0.9, u);
  // the patch, shrinking as it dries
  const rx = 21 - dry * 4;
  for (let x = -23; x <= 22; x++) {
    const e = 1 - abs(x + 0.5) / rx + noise(x * 0.5, 41) * 0.1;
    if (e <= 0) continue;
    p.px(x, -1, e > 0.35 ? mix(PEAT[1], PEAT[3], dry) : mix(PEAT[2], PEAT[3], dry));
    p.px(x, 0, e > 0.25 ? mix(PEAT[0], PEAT[2], dry) : PEAT[1]);
    if (e > 0.2) p.px(x, 1, mix(MUD, PEAT[2], dry));
    // cracks as it dries
    if (dry > 0.45 && rand(x, 77) < 0.16) p.px(x, -1, PEAT[4]);
    if (dry > 0.6 && rand(x, 78) < 0.12) p.px(x, 0, PEAT[1]);
  }
  // wet glints, gone as it dries
  for (const [x, i] of [[-15, 0], [-3, 1], [10, 2]]) if (rand(i, f) < 0.85 - dry) p.px(x + (f % 2), -1, i === 1 ? FIRE[3] : WHITE);
  // the hand, reaching, going under a pixel at a time; peat runs off it
  const sink = floor(u * 12);
  for (let r = 0; r < HAND.length; r++) {
    const y = -HAND.length - 1 + r + sink;
    if (y > -2) continue;
    for (let c = 0; c < HAND[r].length; c++) {
      const ch = HAND[r][c];
      if (ch === '.') continue;
      const left = c === 0 || HAND[r][c - 1] === '.';
      const col = ch === 'a' ? SKIN[4] : ch === 'c' ? SKIN[3] : ch === 'm' ? PEAT[1] : left ? SKIN[3] : r > 4 && c > 4 ? SKIN[1] : SKIN[2];
      p.px(-16 + c, y, col);
    }
  }
  // the jaw: a row of teeth going under faster
  const jy = -4 + round(u * 9);
  for (let r = 0; r < JAW.length; r++) {
    const y = jy + r;
    if (y > -2) continue;
    for (let c = 0; c < JAW[r].length; c++) if (JAW[r][c] !== '.') p.px(6 + c, y, JAW[r][c] === 't' ? (c % 2 ? TOOTH[1] : TOOTH[0]) : SKIN[1]);
  }
  // bubbles that pop into little green flames, a thread of smoke after
  for (const [x, at] of [[-5, 0.02], [15, 0.3], [-19, 0.52], [2, 0.76]]) {
    const a = u - at;
    if (a < 0 || a > 0.24) continue;
    if (a < 0.08) {
      p.px(x, -2, FIRE[3]);
      p.px(x, -1, PEAT[0]);
    } else if (a < 0.17) {
      const h = a < 0.13 ? 3 : 2;
      for (let j = 1; j <= h; j++) p.px(x, -1 - j, j === h ? FIRE[4] : FIRE[2]);
      p.px(x - 1, -2, FIRE[1]);
      p.px(x + 1, -2, FIRE[1]);
      p.glow(x, -3, 6, FIRE[2], 0.45);
    } else {
      p.px(x, -4, PEAT[3]);
      p.px(x + 1, -6, PEAT[2]);
    }
  }
}

export const ANIMS = [
  { id: 'moorking.mark', size: [88, 44], origin: [26, 36], fps: 8, frames: 8, loop: true, draw: drawMark },
  { id: 'moorking.heave', size: [56, 44], origin: [28, 40], fps: 24, frames: 12, draw: drawHeave },
  { id: 'moorking.gas', size: [48, 48], origin: [24, 44], fps: 15, frames: 6, seed: 5, create: createGas },
  { id: 'moorking.remains', size: [48, 16], origin: [24, 12], fps: 6, frames: 12, draw: drawRemains },
];
