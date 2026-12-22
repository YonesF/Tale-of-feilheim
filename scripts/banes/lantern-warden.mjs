// What his light falls on (T-165): the Ninth King's Lantern's bane, drawn frame by frame on PixelFX core. The lamp's
// light comes through its cage as bars of corpse-light on the sand; where a bar falls the sand renders like fat, blisters,
// sweats tallow and lets up greasy pale flames, and now and then a blackened hand or face pushes up out of it and chars.
//   ghost    the warning, in 3 leans (0, 12, 24 degrees; the bane mirrors them): a faint shaft leaning up toward the
//            lamp, two rails fading upward and a lit band of sand where it will burn. Per lean 0-1 cold, 2-3 the
//            sand sweating tallow beads (they well up over the two frames)
//   burn     a live stripe, in the same 3 leans: the shaft, a feathered glow, greasy tongues lapping and tearing off,
//            fat blistering and popping (the hurt, solid inside the 18 px middle, glow only outside it). Per lean 0-1
//            the white-hot ignition, 2-7 the loop
//   flare    the lamp: 0-2 its light swelling, 3 the white hero frame, 4-5 dying; its cage's bars dark across the flame
//   remains  0-6 a hand, 7-13 a face: bulging the fat, breaking through, wet, twitching, charring, charred, crumbled
//   streak   the aftermath: flames out, the grease congeals white, crazes and smokes away
// Numbers that place things match src/game/combat/banes/lantern-warden.ts: a stripe hurts STRIPE_H (24) px up and 18 to
// 22 px wide about its pivot; lean index L = frame / 4 (ghost) or frame / 8 (burn), leaning toward -x unmirrored.
import { clamp, hex, mix, rand } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, round, sqrt, exp } = Math;

// The lamp's own ramp, its kit teal, and what it renders out of the sand.
const INK = hex('#04141a'), DEEP = hex('#0d3c42'), TEALD = hex('#1f7d78'), TEAL = hex('#7be8d0'), PALE = hex('#c6f6e6');
const WHITE = hex('#ffffff'), TALLOW = hex('#f4e9b0');
// Rendered fat: a dark oily underside, a waxy pale body, sweating tallow on top (never the sand's tan).
const FAT = ['#1a1407', '#3b3115', '#66602e', '#cfcba0', '#f4e9b0', '#fffbe6'].map(hex);
const FLESH = ['#17120f', '#4d4436', '#867c66', '#b4aa8e', '#ddd4b6'].map(hex);
const CHAR = ['#050404', '#120d0b', '#261c17', '#3d2f27'].map(hex);
const WAX = ['#1c1913', '#4a463b', '#7d7867', '#aea995', '#d8d3bd', '#efebd8'].map(hex);
const SOOT = hex('#0a0c0e'), SMOKE = hex('#55615f'), SMOKE2 = hex('#7d8985');

const fr = (t, fps) => round(t * fps);
const TAU = PI * 2;
/** The three leans of a shaft (tan of 0, 12 and 24 degrees); its top goes toward -x. */
const TANS = [0, Math.tan(PI / 15), Math.tan((2 * PI) / 15)];
/** How high a shaft climbs toward the lamp (px). */
const SH = 64;

// ── The shaft: the lamp's light falling through the cage, leaning toward it, narrowing toward it ──

/** k: strength at the floor; u: phase of the motes falling down it; c: its colour. */
function shaft(p, tl, k, u, c = TEAL) {
  for (let y = -SH; y < 0; y++) {
    const up = (-y - 0.5) / SH;
    const cx = (y + 0.5) * tl - 0.5;
    const hw = 9.5 - 3 * up;
    const fade = (1 - up) ** 1.25 * clamp((-y) / 3);
    for (let x = floor(cx - hw - 1); x <= cx + hw + 1; x++) {
      const d = abs(x + 0.5 - cx);
      if (d > hw + 0.6) continue;
      const rim = d > hw - 1.4 ? 1.45 : 1;
      // Motes of light falling through it, along its lean.
      const lane = floor(x - cx + 20);
      const mote = rand(lane, 51) > 0.62 && ((-y / 4 - u * 8 + rand(lane, 52) * 8) % 8 + 8) % 8 < 0.9;
      const a = k * fade * rim + (mote ? 0.22 * (1 - up) : 0);
      if (a > 0.015) p.blend(x, y, mote || rim > 1 ? PALE : c, min(0.75, a));
    }
  }
}

// ── The warning ──

/** A bead of tallow welling out of the sand: r 1 (2 x 2) to 1.5 (3 x 3); run: how far it has run down (px). */
function bead(p, bx, by, r, run) {
  for (let y = floor(by - 2 * r); y <= by; y++)
    for (let x = floor(bx - r); x < bx + r; x++) {
      const dx = x + 0.5 - bx, dy = y + 0.5 - (by + 0.5 - r);
      if ((dx * dx) / (r * r) + (dy * dy) / (r * r) > 1.15) continue;
      const lit = -dx * 0.7 - dy * 0.7;
      p.px(x, y, lit > 0.6 ? WHITE : lit > -0.2 ? TALLOW : dy > 0.3 ? FAT[2] : FAT[3]);
    }
  for (let j = 1; j <= run; j++) p.px(floor(bx), by + j, j === run ? FAT[3] : TALLOW);
}

function ghost(p, t) {
  const f = fr(t, 10);
  const L = floor(f / 4), j = f % 4;
  const hot = j >= 2;
  const u = (j % 2) / 2;
  shaft(p, TANS[L], 0.2, u, TEAL);
  // A cold haze inside, strong low and gone by 30 px, its top broken.
  for (let x = -9; x < 9; x++) {
    const top = 22 + 8 * rand(x, 61) + 3 * sin(x * 0.9 + u * TAU);
    for (let y = -round(top); y < -1; y++) {
      const q = (-y) / top;
      p.blend(x, y, TEAL, (hot ? 0.2 : 0.13) * (1 - q) ** 1.5);
    }
  }
  // The rails: dark rim, teal, a white core line, strong at the floor and dithering out by 40 px with no top.
  for (let y = -42; y < 0; y++) {
    const k = clamp(1.06 - (-y) / 40) ** 1.7;
    for (const s of [-1, 1]) {
      const at = (x) => (s < 0 ? x : -1 - x);
      p.dot(at(-11), y, INK, k * 0.95);
      p.dot(at(-10), y, hot ? PALE : TEAL, k);
      p.dot(at(-9), y, WHITE, k * 0.85);
      p.dot(at(-8), y, TEALD, k * 0.4);
    }
  }
  // A bead of light running down each rail.
  for (const s of [-1, 1]) {
    const yb = -30 + ((u * 30 + (s > 0 ? 15 : 0)) % 30);
    const x = s < 0 ? -9 : 8;
    p.px(x, floor(yb), hot ? TALLOW : WHITE);
    p.px(x, floor(yb) - 1, PALE);
    p.light(x, floor(yb), TEAL, 0.6);
  }
  // The lit band of sand where it will burn: teal over a dark rim, light spilling a little further.
  for (let x = -13; x < 13; x++) {
    const end = abs(x + 0.5) > 11.5 ? 0.5 : 1;
    p.dot(x, 0, hot ? WHITE : PALE, end);
    p.dot(x, 1, TEAL, end);
    p.dot(x, 2, (x & 1) === 0 ? TEAL : TEALD, end * 0.9);
    p.dot(x, 3, INK, 0.8 * end);
    p.dot(x, 4, TEALD, 0.3 * end);
    p.blend(x, -1, TEAL, 0.35 * end);
    p.light(x, 0, TEAL, hot ? 0.35 : 0.2);
  }
  if (!hot) return;
  // The sand sweats: a greasy sheen along the band, and two or three beads of tallow welling up and running down.
  for (let x = -11; x < 11; x++) p.blend(x, -1, TALLOW, 0.35 + 0.3 * ((x + j) % 3 === 0 ? 1 : 0));
  const n = 2 + (rand(L, 71) > 0.4 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const bx = -7 + i * (14 / max(1, n - 1)) + (rand(i, 72) - 0.5) * 3;
    const big = rand(i, 73) > 0.5;
    if (j === 2) bead(p, bx, -1, 1, 0);
    else bead(p, bx, -1, big ? 1.5 : 1.15, big ? 2 : 1);
    p.light(round(bx), -3, TALLOW, 0.3);
  }
}

// ── The live stripe ──

/** The tongues of a stripe at loop frame j (0-5): each { x, h, b, tip, neck, piece: [y0, y1] or null }. */
function tongueSet(j, ign) {
  const H = [23, 13, 19, 11];
  const X = [-5.2, -1.4, 2.4, 5.6];
  const out = [];
  for (let i = 0; i < 4; i++) {
    const s = (j + [0, 2, 4, 1][i]) % 6;
    const hk = [0.5, 0.78, 1, 1.04, 0.58, 0.46][s];
    const h = H[i] * hk * (ign ? 1.12 : 1);
    const tip = sin(TAU * (s / 6) + i * 1.7) * 2.4;
    const neck = s === 3 ? 0.62 : 0;
    // Torn off: the top of the tongue rising on its own, shrinking.
    const piece = s === 4 ? [H[i] * 0.7 + 1, H[i] * 0.7 + 5] : s === 5 ? [H[i] * 0.8 + 5, H[i] * 0.8 + 7.5] : null;
    out.push({ x: X[i] + (rand(i, 81) - 0.5) * 0.6, h, b: 3.4 + 0.8 * rand(i, 82), tip, neck, piece, ph: s + i * 2.1 });
  }
  return out;
}

/** Whether height yy (px over the floor) at column centre X lies in tongue T: its colour key (0 core .. 1 tip) or -1. */
function inTongue(T, X, yy) {
  const pieceIn = (y0, y1) => {
    const m = (y0 + y1) / 2, r = (y1 - y0) / 2;
    // A torn-off lick: a small teardrop, pointed on top.
    const q = (yy - m) / max(0.8, r);
    const dx = (X - (T.x + T.tip * 1.2)) / (q > 0 ? 1.3 * (1 - q) + 0.2 : 1.3);
    return dx * dx + q * q <= 1 ? 0.6 + 0.25 * q : -1;
  };
  if (yy < T.h) {
    const r = yy / T.h;
    let hw = T.b * (1 - r) ** 0.75 * (1 + 0.3 * sin(PI * min(1, r * 1.7)));
    if (T.neck) hw *= 1 - 0.75 * exp(-(((r - T.neck) / 0.09) ** 2));
    const cx = T.x + T.tip * r * r + sin(r * 5 + T.ph) * 0.9 * r;
    const d = abs(X - cx);
    if (d < hw) return r * 0.72 + (d / max(0.5, hw)) * 0.42;
  }
  if (T.piece) return pieceIn(T.piece[0], T.piece[1]);
  return -1;
}

function burn(p, t) {
  const f = fr(t, 16);
  const L = floor(f / 8), j = f % 8;
  const ign = j === 0 ? 1 : j === 1 ? 0.55 : 0;
  const lj = j < 2 ? 0 : j - 2;
  const u = lj / 6;
  shaft(p, TANS[L], ign ? 0.42 : 0.26, u, ign ? PALE : TEAL);
  // The glow it burns in: feathered up from the floor, its top ragged, only glow in the outer 3 px each side.
  for (let x = -12; x < 12; x++) {
    const X = x + 0.5;
    const top = 21 + 6 * rand(x, lj, 91) + 2 * sin(X * 0.8 + TAU * u);
    const side = abs(X) > 9 ? 0.5 : 1;
    const k0 = (ign ? 0.62 : 0.46) * side;
    for (let y = -round(top) - 3; y < 0; y++) {
      const q = (-y - 0.5) / top;
      if (q >= 1) {
        if (rand(x, y, lj, 92) < 0.25 - q * 0.2) p.dot(x, y, TEAL, 0.45);
        continue;
      }
      const a = k0 * (1 - q ** 2.2);
      p.blend(x, y, ign ? mix(TEAL, PALE, 0.5 * ign) : q < 0.3 ? TEAL : mix(TEAL, TEALD, (q - 0.3) * 0.8), a);
    }
  }
  // The tongues: greasy corpse-fire lapping up out of the fat and tearing off, inked round, a wet glint on each.
  const T = tongueSet(lj, ign);
  const W = 25, Y0 = 36;
  const key = new Float32Array(W * Y0).fill(-1);
  for (let x = -12; x <= 12; x++)
    for (let y = -Y0; y < 0; y++) {
      if (abs(x + 0.5) > 9.2) continue;
      // A low bed of flame along the whole fat, the tongues rising out of it.
      const yy = -y - 0.5;
      const bed = 6.5 + 1.6 * sin((x + 0.5) * 0.9 + TAU * u) + 1.2 * rand(x, lj, 89);
      let best = yy < bed ? 0.2 + 0.55 * (yy / bed) + 0.25 * (abs(x + 0.5) / 9.2) : -1;
      for (const tg of T) {
        const k = inTongue(tg, x + 0.5, -y - 0.5);
        if (k >= 0 && (best < 0 || k < best)) best = k;
      }
      key[(y + Y0) * W + x + 12] = best;
    }
  const at = (x, y) => (x < -12 || x > 12 || y < -Y0 || y >= 0 ? -1 : key[(y + Y0) * W + x + 12]);
  for (let x = -12; x <= 12; x++)
    for (let y = -Y0; y < 0; y++) {
      const k = at(x, y);
      const edge = k < 0 && (at(x - 1, y) >= 0 || at(x + 1, y) >= 0 || at(x, y - 1) >= 0 || at(x, y + 1) >= 0);
      if (ign === 1) {
        // The ignition: white-hot outlines and core streaks only, the glow showing through.
        if (k >= 0 && (at(x - 1, y) < 0 || at(x + 1, y) < 0 || at(x, y - 1) < 0)) p.px(x, y, WHITE);
        else if (k >= 0 && k < 0.3) p.dot(x, y, WHITE, 0.7);
        continue;
      }
      if (edge) p.px(x, y, ign ? TEALD : DEEP);
      if (k < 0) continue;
      const c = k < 0.22 ? WHITE : k < 0.48 ? PALE : k < 0.8 ? TEAL : TEALD;
      p.px(x, y, ign && c !== WHITE ? (c === TEALD ? TEAL : PALE) : c);
      if (k < 0.4) p.light(x, y, TEAL, 0.15);
    }
  // One wet glint on each tongue's lit side.
  if (ign !== 1)
    for (const tg of T) {
      if (tg.h < 7) continue;
      const yy = tg.h * 0.45, cx = tg.x + tg.tip * 0.2;
      const hw = tg.b * (1 - 0.45) ** 0.55;
      const gx = floor(cx - hw + 1), gy = -round(yy) - 1;
      if (at(gx, gy) >= 0) p.px(gx, gy, WHITE);
    }
  // The fat: a lumpy band at the foot, greasy and dark beneath, sweating pale on top, one or two glints of wet.
  for (let x = -12; x < 12; x++) {
    const X = x + 0.5;
    const lump = 0.9 * sin(X * 0.65 + 1.3) + 0.7 * sin(X * 1.7 + 0.4) + (abs(X) > 10 ? 1.2 : 0);
    const top = -4 + round(lump * 0.8);
    if (ign === 1) {
      // The sand flashes white where the light lands.
      p.px(x, -1, WHITE);
      p.px(x, 0, WHITE);
      p.px(x, 1, abs(X) > 11 ? INK : PALE);
      continue;
    }
    p.px(x, top - 1, abs(X) > 11 ? INK : FAT[0]);
    for (let y = top; y <= 2; y++) {
      const d = y - top;
      const peak = lump > 0.6;
      let c = d === 0 ? (peak ? FAT[4] : FAT[3]) : d === 1 ? (peak ? FAT[3] : FAT[2]) : d === 2 ? FAT[2] : FAT[1];
      if (y >= 1) c = y === 2 ? FAT[0] : FAT[1];
      p.px(x, y, ign && y < 0 ? (d === 0 ? WHITE : FAT[4]) : c);
    }
    p.light(x, top, TEAL, 0.2);
  }
  if (ign === 1) {
    for (let y = -40; y < 0; y += 2) p.light(0, y, WHITE, 0.35);
    return;
  }
  for (const [gx, gy] of [[-8 + (lj % 2), -4], [4 - (lj % 3), -4]]) p.px(gx, gy, WHITE);
  // Sweat: runnels of molten tallow creeping down the dark underside.
  for (let i = 0; i < 3; i++) {
    const x = -9 + i * 8 + floor(rand(i, 88) * 3);
    const len = ((lj + i * 2) % 6) >> 1;
    for (let k = 0; k <= len; k++) p.px(x, -1 + k, k === len ? FAT[3] : TALLOW);
  }
  // Blisters, staggered: each swells over three frames, bursts into a ring and throws a droplet or two 4 to 6 px.
  for (let i = 0; i < 3; i++) {
    if (ign) continue;
    const bx = -6.5 + i * 6.5 + (rand(i, 93) - 0.5) * 1.5;
    const s = (lj + i * 2) % 6;
    const by = -4;
    if (s < 3) {
      const r = 1.1 + s * 0.95;
      for (let y = floor(by - r * 1.1 - 1); y <= by; y++)
        for (let x = floor(bx - r - 1); x <= bx + r + 1; x++) {
          const dx = x + 0.5 - bx, dy = (y + 0.5 - by) / 1.1, d = sqrt(dx * dx + dy * dy);
          if (d > r + 0.6) continue;
          const lit = -dx * 0.6 - dy * 0.8;
          p.px(x, y, d > r - 0.35 ? (dy > -0.3 ? FAT[1] : FAT[2]) : lit > r * 0.62 ? WHITE : lit > -0.1 ? TALLOW : FAT[3]);
        }
      if (s === 2) p.px(round(bx), by - round(r) + 1, FAT[2]);
      p.light(round(bx) - 1, by - 1, TALLOW, 0.25);
    } else if (s === 3) {
      // The pop: a dark pit in a torn ring, the droplets just leaving it.
      for (const [dx, dy] of [[-2, 0], [-2, -1], [-1, -2], [0, -2], [1, -2], [2, -1], [2, 0]]) p.px(round(bx) + dx, by + dy, dx === -1 ? FAT[5] : FAT[4]);
      p.px(round(bx) - 1, by, FAT[0]);
      p.px(round(bx), by, FAT[0]);
      p.px(round(bx) + 1, by, FAT[0]);
      p.px(round(bx) - 1, by - 4, TALLOW);
      p.px(round(bx) + 2, by - 4, TALLOW);
    } else {
      // Droplets thrown out and falling back; the pit closing.
      const e = s === 4 ? 0.55 : 1;
      p.px(round(bx), by, FAT[0]);
      if (s === 4) {
        p.px(round(bx) - 1, by - 1, FAT[3]);
        p.px(round(bx) + 1, by - 1, FAT[3]);
      }
      for (const [sx, reach] of [[-1, 4 + rand(i, 94) * 2], [1, 4 + rand(i, 95) * 2]]) {
        if (sx > 0 && rand(i, 96) < 0.4) continue;
        const dx = sx * reach * e, dy = -6 * e + 6.5 * e * e * (s === 5 ? 1.4 : 1);
        const px = round(bx + dx), py = round(by - 2 + dy);
        p.px(px, py, s === 4 ? TALLOW : FAT[3]);
        if (s === 4) p.px(px, py + 1, FAT[2]);
      }
    }
  }
  // Soot and sparks climbing the shaft toward the lamp.
  const tl = TANS[L];
  for (let i = 0; i < 6; i++) {
    const ph = (u + rand(i, 97)) % 1;
    const y = -24 - ph * 30;
    const x = -7 + rand(i, 98) * 13 + sin(ph * TAU + i) * 1.5 + y * tl;
    if (i % 3 === 0) {
      p.px(round(x), round(y), ph < 0.5 ? WHITE : PALE);
      p.light(round(x), round(y), TEAL, 0.5 * (1 - ph));
    } else p.dot(round(x), round(y), SOOT, 0.9 - ph * 0.6);
  }
  for (let x = -11; x < 11; x++) p.light(x, 0, TEAL, 0.22 * (1 - abs(x + 0.5) / 12));
}

// ── The lamp ──

/** The cage's bars across the flame, dark, so the bars in the lamp match the bars on the floor. */
function bars(p, r, k = 1) {
  for (const bx of [-4, -1, 2, 5]) {
    const x = bx - 1;
    const h = sqrt(max(0, r * r - (x + 0.5) ** 2));
    for (let y = floor(-h); y < h; y++) p.dot(x, y, INK, k);
  }
  for (let x = -5; x < 5; x++) {
    p.dot(x, floor(-r) - 1, INK, k);
    p.dot(x, floor(r), INK, k);
  }
}

function flare(p, t) {
  const f = fr(t, 12);
  if (f <= 2) {
    // The warning: the lamp's light swelling between the cage's bars.
    const L = (f + 1) / 3;
    const R = 6 + 6 * L;
    p.disc(0, 0, R, (d) => (d < 0.45 ? PALE : TEAL), (d, a) => {
      const spoke = abs(sin(a * 3.5 + 0.3)) < 0.28;
      return (spoke ? 0.05 : 0.34) * L * (1 - d * 0.7);
    });
    for (let i = 0; i < 4; i++) {
      const a = PI * (0.18 + i * 0.213);
      const r0 = 4, r1 = 5 + 9 * L;
      p.line(cos(a) * r0, sin(a) * r0, cos(a) * r1, sin(a) * r1, (q) => (q < 0.4 ? PALE : TEAL), (q) => (1 - q) * 0.9 * L + 0.1);
    }
    p.disc(0, 0, 3.5 + L, PALE, 0.9);
    p.disc(0, 0, 2, WHITE, 1);
    if (f >= 1) bars(p, 3.5 + L, 0.9);
    p.glow(0, 0, 8 + 6 * L, TEAL, 0.3 + 0.3 * L);
    return;
  }
  // The hero frame and after: white through the bars, then a ring that runs out and thins.
  const e = (f - 3) / 2;
  if (f === 3) {
    p.disc(0, 0, 8, (d) => (d < 0.75 ? WHITE : PALE), 1);
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4, L = i % 2 ? 10 : 16;
      p.line(cos(a) * 7, sin(a) * 7, cos(a) * L, sin(a) * L, (q) => (q < 0.5 ? WHITE : PALE), 1);
    }
    bars(p, 7, 1);
    p.glow(0, 0, 17, TEAL, 0.9);
    p.glow(0, 0, 8, WHITE, 0.8);
    return;
  }
  const r = 8 + 8 * e;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * PI * 2;
    p.dot(cos(a) * r, sin(a) * r, e < 0.6 ? PALE : TEAL, 1 - e * 0.7);
  }
  p.disc(0, 0, 5 - 2 * e, PALE, 0.85 - 0.4 * e);
  bars(p, 5 - 2 * e, 0.9);
  p.glow(0, 0, 14 - 4 * e, TEAL, 0.5 * (1 - e * 0.6));
}

// ── What surfaces ──

/** A thick stroke through points, inked round, lit from the upper left; below `cut` (y) it is under the fat. */
function limb(p, pts, w, C, cut = 0) {
  const r = w / 2;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x); y1 = max(y1, y);
  }
  p.shade(x0 - r - 1.5, y0 - r - 1.5, x1 + r + 1.5, min(cut, y1 + r + 1.5), (x, y) => {
    if (y > cut) return;
    let best = Infinity, ox = 0, oy = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
      const u = clamp(((x - ax) * dx + (y - ay) * dy) / L2);
      const px = x - (ax + dx * u), py = y - (ay + dy * u), d = px * px + py * py;
      if (d < best) { best = d; ox = px; oy = py; }
    }
    const d = sqrt(best);
    if (d > r + 1) return;
    if (d > r) return C[0];
    const lit = (-ox * 0.6 - oy * 0.8) / max(0.5, r);
    return lit > 0.35 ? C[3] : lit < -0.35 ? C[1] : C[2];
  });
}

/** The fat it comes through: a collar of tallow round its root, a darker greasy foot. */
function collar(p, hw, wet) {
  for (let x = -hw; x < hw; x++) {
    const X = abs(x + 0.5) / hw;
    const top = X < 0.55 ? -2 : X < 0.85 ? -1 : 0;
    for (let y = top; y <= 1; y++) p.px(x, y, y === top ? (wet && (x & 3) === 1 ? WHITE : FAT[4]) : y === 1 ? FAT[0] : FAT[2]);
  }
}

/** A hand: palm and wrist, a thumb and four fingers clawing, `curl` hooking them; `cut`: what is still under the fat. */
function hand(p, C, sink, curl, cut) {
  const K = 1.2;
  const P = (x, y) => [x * K, (y + sink) * K];
  limb(p, [P(0, 2), P(0.3, -5), P(0.6, -10)], 5.8, C, cut);
  limb(p, [P(-2.4, -6), P(-5.2, -9.5), P(-6 + curl * 1.5, -12 + curl)], 2.2, C, cut);
  const F = [[-2.2, -0.8, 5.2, 3.8], [-0.6, -0.28, 6.2, 4.2], [1.2, 0.2, 5.8, 4], [2.8, 0.7, 4.6, 3.4]];
  const tips = [];
  F.forEach(([bx, a, l1, l2], i) => {
    const b = [bx, -11.5];
    const k = [bx + sin(a) * l1, -11.5 - cos(a) * l1];
    const a2 = a + 0.75 + curl * (i === 1 ? 1.3 : 1);
    const tp = [k[0] + sin(a2) * l2, k[1] - cos(a2) * l2];
    const kk = P(...k), tt = P(...tp);
    limb(p, [P(...b), kk, tt], 2.1, C, cut);
    tips.push([kk, tt]);
  });
  return tips;
}

/** A face pressed up through the fat: a skull under a skin of it, sockets, a gaping mouth; `gape` opens it. */
function face(p, C, sink, gape, cut, eyes) {
  const cy = -9 + sink, rx = 5.6, ry = 7.2;
  p.shade(-rx - 1.5, cy - ry - 1.5, rx + 1.5, min(cut, cy + ry + 1.5), (x, y) => {
    if (y > cut) return;
    const X = x / rx, Y = (y - cy) / ry;
    // A little narrower at the jaw, a hollow at each temple.
    const w = Y > 0.2 ? 1 - (Y - 0.2) * 0.45 : 1;
    const d = sqrt((X / w) ** 2 + Y * Y);
    if (d > 1 + 1 / rx) return;
    if (d > 1) return C[0];
    const lit = -X * 0.6 - Y * 0.8;
    return lit > 0.35 ? C[3] : lit < -0.3 ? C[1] : C[2];
  });
  const at = (x, y, c) => { if (y + sink <= cut + sink && y <= cut) p.px(x, y, c); };
  // Brow, sockets, the nose's hole, cheeks sunk under the sockets.
  for (const ex of [-3, 1]) {
    at(ex, cy - 2, C[3]);
    at(ex + 1, cy - 2, C[3]);
    at(ex, cy - 1, INK);
    at(ex + 1, cy - 1, INK);
    at(ex, cy, INK);
    at(ex + 1, cy, C[0]);
    at(ex, cy + 2, C[1]);
    if (eyes) {
      at(ex, cy, TEAL);
      p.light(ex, cy, TEAL, 0.6);
    }
  }
  at(0, cy + 2, C[0]);
  at(-1, cy + 2, C[1]);
  // The mouth: a dark hole, the upper teeth showing, wider when it twitches.
  const mh = 1 + gape;
  for (let x = -2; x < 2; x++)
    for (let y = 0; y < mh + (abs(x + 0.5) < 1 ? 1 : 0); y++) at(x, cy + 4 + y, INK);
  for (const x of [-2, 0]) at(x, cy + 4, C === FLESH ? WAX[5] : CHAR[3]);
  at(1, cy + 4, C === FLESH ? WAX[4] : CHAR[2]);
}

function remains(p, t) {
  const f = fr(t, 8);
  const isFace = f >= 7;
  const s = f % 7;
  const burnt = s >= 4;
  const C = s === 4 ? [CHAR[0], CHAR[2], mix(FLESH[2], CHAR[3], 0.5), FLESH[2]] : burnt ? CHAR : FLESH;
  if (s === 0) {
    // The fat bulges: something pressing up under it, its knuckles or its face showing through.
    for (let x = -7; x < 7; x++) {
      const h = round(5.5 * sqrt(max(0, 1 - ((x + 0.5) / 7.2) ** 2)));
      for (let y = -h; y <= 1; y++) p.px(x, y, y === 1 ? FAT[0] : y === -h ? FAT[4] : y === -h + 1 ? FAT[3] : FAT[2]);
    }
    if (isFace) {
      for (const [x, y] of [[-3, -3], [-2, -3], [1, -3], [2, -3], [-1, -1], [0, -1]]) p.px(x, y, FAT[1]);
    } else for (const x of [-4, -2, 0, 2]) p.px(x, -5 + (x & 2 ? 1 : 0), FAT[1]);
    p.px(-3, -5, WHITE);
    p.px(4, -3, TALLOW);
    return;
  }
  const sink = s === 1 ? (isFace ? 7 : 9) : s === 2 ? 1 : 0;
  const cut = s === 1 ? -1 : 2;
  const wet = s === 2 || s === 3;
  if (!isFace) {
    if (s === 6) {
      // Crumbled: a black stump, a finger fallen off, ash.
      limb(p, [[0, 1], [0.2, -5]], 5, CHAR);
      limb(p, [[3, -0.5], [8, -1]], 2, CHAR);
      limb(p, [[-1, -5], [-3, -9]], 2, CHAR);
      for (const [x, y] of [[-4, 0], [-6, 1], [6, 1], [2, -1], [-8, 1]]) p.px(x, y, CHAR[3]);
      p.px(0, -3, TEAL);
      p.dot(-1, -11, SMOKE2, 0.6);
      p.dot(0, -13, SMOKE, 0.5);
    } else {
      const curl = s === 3 ? 0.75 : s >= 4 ? 0.45 : 0;
      const tips = hand(p, C, sink, curl, cut);
      if (wet) {
        // Wet: a glint on each knuckle, tallow hanging off it.
        for (const [k] of tips) if (k[1] < -1) p.px(round(k[0]) - 1, round(k[1]), WHITE);
        p.px(1, -7, WHITE);
        p.px(-1, -4, FAT[4]);
        p.px(-1, -3, FAT[3]);
        p.px(round(tips[2][1][0]), round(tips[2][1][1]) + 1, TALLOW);
      }
      if (s === 4) {
        // Charring: the glints dull, embers in the cracks.
        for (const [k] of tips) if (k[1] < -1) p.px(round(k[0]), round(k[1]), FLESH[2]);
        p.px(0, -8, TEAL);
        p.light(0, -8, TEAL, 0.4);
      }
      if (s === 5) {
        p.px(-1, -9, TEAL);
        p.px(2, -14, TEAL);
        p.light(-1, -9, TEAL, 0.5);
      }
      if (burnt) for (let j = 0; j < 6; j++) p.blend(round(sin(j * 1.1) * 1.2), -21 - j, j < 3 ? SMOKE2 : SMOKE, 0.55 - j * 0.07);
    }
  } else if (s === 6) {
    // Crumbled: the skull caved in, one socket left, ash.
    limb(p, [[-5, -1], [-3, -4], [2, -4], [5, -1]], 3, CHAR);
    p.px(-2, -4, INK);
    p.px(-2, -3, TEAL);
    for (const [x, y] of [[-7, 1], [6, 1], [3, -6], [-1, -6]]) p.px(x, y, CHAR[3]);
    p.dot(0, -9, SMOKE2, 0.6);
    p.dot(1, -11, SMOKE, 0.5);
  } else {
    face(p, C, sink, s === 3 ? 2 : s >= 4 ? 1 : 0, cut, burnt);
    if (wet) {
      p.px(-3, -15 + sink, WHITE);
      p.px(-4, -12 + sink, WHITE);
      p.px(3, -6 + sink, FAT[4]);
      p.px(3, -5 + sink, FAT[3]);
      p.px(-3, -7 + sink, TALLOW);
    }
    if (burnt) for (let j = 0; j < 6; j++) p.blend(round(sin(j * 1.3)), -18 - j, j < 3 ? SMOKE2 : SMOKE, 0.5 - j * 0.07);
  }
  collar(p, 8, wet);
}

// ── What is left ──

function streak(p, t) {
  const f = fr(t, 4);
  const e = f / 7;
  const gone = clamp((e - 0.55) / 0.45);
  const keep = (x, y) => rand(x + 40, y + 40, 77) > gone * 1.15 - (1 - abs(x + 0.5) / 13) * 0.25;
  // The stain: grease soaked dark into the sand under the slab, and a scorched smear trailing the way the stripe swayed.
  for (let x = -13; x < 30; x++)
    for (let y = -1; y <= 2; y++) {
      const tail = x >= 8;
      const X = tail ? 0 : (x + 0.5) / 13, Y = (y - 0.2) / 2.4;
      if (X * X + Y * Y > 1) continue;
      const thin = tail ? (x - 8) / 22 : 0;
      if (tail && (y < 0 || y > 1 + (thin < 0.5 ? 1 : 0))) continue;
      if (rand(x, y, 3) < gone * 1.1 + thin * 0.75) continue;
      p.dot(x, y, y === 2 || (tail && y === 1 && thin > 0.5) ? INK : tail && rand(x, 5) > 0.75 ? FAT[1] : FAT[0], 0.9 - thin * 0.3);
    }
  // The slab: hot and glossy as the flame dies, then congealing white, crazing, and breaking up.
  const W = 10.5;
  const H = 5 - 1.4 * e;
  const C = f === 0 ? [FAT[0], FAT[2], FAT[3], FAT[4]] : f === 1 ? [FAT[0], FAT[1], mix(FAT[3], WAX[4], 0.5), WAX[5]] : [WAX[0], WAX[2], WAX[3], WAX[4]];
  for (let x = -11; x < 11; x++) {
    const X = (x + 0.5) / W;
    if (abs(X) > 1) continue;
    const top = -round(H * (1 - X * X) ** 0.7 + sin(x * 1.7) * 0.6);
    for (let y = top; y <= 0; y++) {
      if (!keep(x, y)) continue;
      const d = y - top;
      let c = d === 0 ? C[3] : d === 1 ? C[2] : C[1];
      if (y === 0) c = C[0];
      p.px(x, y, c);
    }
  }
  if (f <= 1) p.px(-4, -3, WHITE);
  // Hairline cracks, spreading as it sets.
  if (f >= 2) {
    const n = min(4, f - 1);
    for (let i = 0; i < n; i++) {
      let x = -8 + i * 5 + floor(rand(i, 11) * 3), y = -1;
      for (let k = 0; k < 4; k++) {
        if (keep(x, y)) p.px(x, y, WAX[1]);
        x += rand(i, k, 12) < 0.5 ? -1 : 1;
        y -= rand(i, k, 13) < 0.6 ? 1 : 0;
        if (y < -4) break;
      }
    }
  }
  // The flame dying in the first frame: only a low sheen of its light left on the grease.
  if (f === 0) {
    for (let x = -10; x < 10; x++) {
      for (let y = -7; y < -3; y++) p.blend(x, y, TEAL, 0.22 * (y + 8) / 4);
      p.light(x, -2, TEAL, 0.18);
    }
  }
  // Smoke threads off the grease: thin wavering wisps that lengthen, drift and thin out.
  for (let i = 0; i < 3; i++) {
    const x0 = -6 + i * 6 + rand(i, 2) * 2;
    const len = min(16, 5 + f * 2.6) * (1 - gone * 0.4);
    const a0 = 0.55 * (1 - e * 0.75);
    for (let j = 0; j < len; j++) {
      const y = -4 - j;
      const x = x0 + sin(j * 0.38 + i * 2 + f * 0.9) * (0.6 + j * 0.14) + j * 0.08 * (i - 1);
      const a = a0 * (1 - j / 17);
      p.blend(round(x), y, j < 4 ? SMOKE2 : SMOKE, a);
      if (j > 5) p.blend(round(x) + 1, y, SMOKE, a * 0.45);
    }
  }
}

export const ANIMS = [
  { id: 'lantern-warden.ghost', size: [58, 71], origin: [44, 66], fps: 10, frames: 12, seed: 3, draw: ghost },
  { id: 'lantern-warden.burn', size: [58, 71], origin: [44, 66], fps: 16, frames: 24, seed: 5, draw: burn },
  { id: 'lantern-warden.flare', size: [36, 36], origin: [18, 18], fps: 12, frames: 6, seed: 7, draw: flare },
  { id: 'lantern-warden.remains', size: [28, 34], origin: [14, 31], fps: 8, frames: 14, seed: 9, draw: remains },
  { id: 'lantern-warden.streak', size: [44, 24], origin: [14, 21], fps: 4, frames: 8, seed: 11, draw: streak },
];
