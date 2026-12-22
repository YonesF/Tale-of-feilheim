// The Hollow Hart's bane (T-165): In velvet. Drawn from scratch on PixelFX core, frame by frame: the stamp at its hooves
// that cracks the sand; the hairline crack running out from it and opening into a wound wherever a rack will come up
// (the sand heaving, a see-through ghost of the rack to come standing over it, blood welling as it is due); the blast as
// a rack breaks through (the first and farthest with its own, bigger blast: a white column and a geyser of sand); the
// rack itself, a stag's pair of antlers in raw, bleeding velvet, like the Hart's own: each a curved beam, the near one
// sweeping toward the Hart and the far one, in shadow, away, a brow tine low and tines off the top, growing from blunt
// buds with hot bone points to forked ivory as the velvet splits and hangs off the beams in dripping tatters; its
// collapse (splaying apart at once, crazing, blackening from the tips, breaking into ash and chips, the velvet slumping
// wet) and the stain it leaves, in two pictures.
//
// Every antler here is drawn with the Hart to its left (-x): look() mirrors it when the Hart is to the right.
// The rack's frames are chosen by the height of its hurt box (RACK_H, the same numbers as src/game/combat/banes/hart.ts
// GROWN): every frame stands at least as tall as the box it is shown for, so what wounds is what is drawn.
import { Particles, Bits, Lights, P, B, Rng, hex, rand, clamp, smooth, ease, sparkle, TAU, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, round, hypot, PI } = Math;

// ── Colours: the Hart's own bone and ember, raw velvet, its ashes, the ring's sand ──
const INK = hex('#1a0a0e');
const BONE = ['#3a2228', '#7a5653', '#b8a184', '#ecdfb8', '#fffbdd'].map(hex); // deep shade .. lit ivory
const VEL = ['#1a0a0e', '#3d1016', '#5a1a1e', '#a5332c', '#d4584a', '#f08a72'].map(hex); // velvet, dark .. wet sheen
const BLOOD = ['#2a0a0e', '#5a1a1e', '#8f2027', '#c63a30', '#ff7a5c'].map(hex);
const KIT = hex('#fe954b');
const HOT = hex('#ffb943');
const CORE = hex('#fff2ac');
const ASH = ['#141014', '#2c2428', '#4a3f42', '#6e6260', '#9a8e86', '#c4b8aa'].map(hex);
const CHAR = ['#0c080a', '#201618', '#3a2c2c', '#5e4c48'].map(hex);
const SAND = ['#2a1a14', '#4e3626', '#76563a', '#9c7a52', '#c09c6c'].map(hex);
const PINK = [hex('#b9806e'), hex('#e8b8a0')];

/** The rack's box heights, frame by frame as it grows (px); hart.ts GROWN is the same list. */
export const RACK_H = [2, 4, 6, 8, 11, 14, 17, 20, 23, 26, 28];
/** How tall the grown rack is drawn (px): its box and two more. */
const FULL = RACK_H[10] + 2;

// ── The antler, full grown, its root at (0, 0) and the Hart to the left ──
/** The main beam: up from the root, bowing out, then arching over toward the Hart, its tip hooking up. */
const BEAM = [[4, 0], [4.8, -7], [4, -13], [1.8, -18], [-1.6, -21.8], [-5.4, -24.6], [-8.8, -27], [-10.6, -30]];
/**
 * Its tines: where on the beam (share of its length), their line from there, how thick, when they sprout and are grown
 * (u), and whether they stand in front of the velvet hanging off the beam.
 */
const TINES = [
  { at: 0.1, pts: [[0, 0], [-3.6, -1.2], [-6.2, -3.8], [-7.2, -7.2]], r: 1.4, born: 0.14, full: 0.5, front: true }, // brow, low and forward
  { at: 0.38, pts: [[0, 0], [1.4, -4.5], [2, -9], [1.6, -12.4]], r: 1.25, born: 0.3, full: 0.78 },
  { at: 0.6, pts: [[0, 0], [1, -4.2], [1.3, -8], [0.8, -10.6]], r: 1.15, born: 0.45, full: 0.92 },
];
/** At full height the beam's tip forks: a short crown point. */
const CROWN = { at: 0.9, pts: [[0, 0], [0.9, -2.6], [2.2, -4.4]], r: 0.95 };
/** The pair: the near antler's root and how wide it spreads; the far one, behind it, sweeping the other way, smaller. */
const NEAR = { dx: -1, wide: 0.72 };
const BACK = { dx: 3, s: 0.9 };

// ── Small tools ──
/** A painter that keeps everything inside the animation's canvas (a safety net: canvases are sized to what is drawn). */
function clip(p, A) {
  const x0 = p.cellX(-A.origin[0], 0), y0 = p.cellY(0, -A.origin[1]), x1 = x0 + A.size[0], y1 = y0 + A.size[1];
  const q = Object.create(p);
  const inside = (sx, sy) => sx >= x0 && sx < x1 && sy >= y0 && sy < y1;
  q.put = (sx, sy, c, a) => { if (inside(sx, sy)) p.put(sx, sy, c, a); };
  q.add = (sx, sy, c, k) => { if (inside(sx, sy)) p.add(sx, sy, c, k); };
  q.blendPx = (sx, sy, c, a) => { if (inside(sx, sy)) p.blendPx(sx, sy, c, a); };
  return q;
}
/** A painter that only notes which cells would be painted (into the set `cells`, as "sx,sy"). */
function recorder(p, cells) {
  const q = Object.create(p);
  q.put = (sx, sy) => { cells.add(`${sx},${sy}`); };
  q.add = () => {};
  q.blendPx = (sx, sy) => { cells.add(`${sx},${sy}`); };
  return q;
}
/** Light in a soft ellipse. */
function lit(p, x, y, rx, ry, c, k) {
  if (k <= 0) return;
  p.shade(x - rx, y - ry, x + rx, y + ry, (px, py, out) => {
    const d = hypot((px - x) / rx, (py - y) / ry);
    if (d >= 1) return;
    out.l = c;
    out.k = (1 - d) * (1 - d) * k;
  });
}
/** The point a share v of the way along a line of points. */
function along(pts, v) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const d = clamp(v) * acc[acc.length - 1];
  for (let i = 1; i < pts.length; i++) {
    if (d <= acc[i] || i === pts.length - 1) {
      const q = (d - acc[i - 1]) / (acc[i] - acc[i - 1] || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q];
    }
  }
  return pts[pts.length - 1];
}

/**
 * A tapered tube along a centre-line (base to tip). Every pixel knows how far along it is (v, 0 at the base) and how it
 * faces the light (lt, 1 on the lit side, -1 in shadow); mat(v, lt, x, y) gives its colour, rim(v, x, y) its outline.
 */
function tube(p, pts, r0, r1, mat, rim) {
  const n = pts.length, acc = [0];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) {
    if (i) acc.push(acc[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    x0 = min(x0, pts[i][0]); x1 = max(x1, pts[i][0]); y0 = min(y0, pts[i][1]); y1 = max(y1, pts[i][1]);
  }
  const len = acc[n - 1] || 1, R = max(r0, r1) + 1.5;
  p.shade(x0 - R, y0 - R, x1 + R, y1 + R, (px, py) => {
    let bd = 1e9, bv = 0, cx = 0, cy = 0;
    for (let i = 1; i < n; i++) {
      const ax = pts[i - 1][0], ay = pts[i - 1][1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, L2 = dx * dx + dy * dy || 1e-9;
      const q = clamp(((px - ax) * dx + (py - ay) * dy) / L2), qx = ax + dx * q, qy = ay + dy * q, d = hypot(px - qx, py - qy);
      if (d < bd) (bd = d), (bv = (acc[i - 1] + (acc[i] - acc[i - 1]) * q) / len), (cx = qx), (cy = qy);
    }
    // Nothing below the sand.
    if (py > -0.5) return 0;
    const r = r0 + (r1 - r0) * Math.pow(bv, 0.85);
    if (bd > r + 1) return 0;
    if (bd > r) return rim(bv, px, py);
    const lt = clamp((cx - px) / max(0.8, r) * 0.85 + (cy - py) / max(0.8, r) * 0.3, -1, 1);
    return mat(bv, lt, px, py);
  });
}

/**
 * The antler at growth u (0 a bud, 1 grown), drawn H px tall: its parts as centre-lines with their thickness, and the
 * tips. A young one is the beam's lower part only, nearly upright; tines sprout as it
 * climbs. o: { dx (its root), wide (how far it spreads), s (smaller), mirror (sweeping the other way), tilt (radians,
 * about its root; less than 0 tips it toward the Hart), forked (0..1) }.
 */
function skeleton(H, u, o = {}) {
  const sx = 0.45 + 0.55 * smooth(0, 1, u);
  const vmax = 0.4 + 0.6 * smooth(0, 0.66, u);
  const beam = [];
  for (let i = 0; i <= 12; i++) beam.push(along(BEAM, (vmax * i) / 12));
  const parts = [{ pts: beam, r0: 2.4 - 0.2 * u, r1: 0.75 + 0.8 * (1 - u), beam: true }];
  for (const T of TINES) {
    const g = smooth(T.born, T.full, u);
    if (g < 0.12 || T.at > vmax) continue;
    const [bx, by] = along(BEAM, T.at);
    parts.push({ pts: T.pts.map(([x, y]) => [bx + x * g, by + y * g]), r0: T.r * (0.75 + 0.25 * g), r1: 0.5, tine: true, front: T.front });
  }
  if ((o.forked ?? 0) > 0) {
    const [bx, by] = along(BEAM, CROWN.at), g = o.forked;
    parts.push({ pts: CROWN.pts.map(([x, y]) => [bx + x * g, by + y * g]), r0: CROWN.r, r1: 0.45, tine: true });
  }
  // Fit it to H: its highest point at -H; a young one narrower about its root, which stays put.
  let top = 0;
  for (const q of parts) for (const [, y] of q.pts) top = min(top, y);
  const ky = H / max(1, -top), s = o.s ?? 1, dx = o.dx ?? 0, tl = o.tilt ?? 0, c = cos(tl), sn = sin(tl), x0 = BEAM[0][0];
  const fit = ([x, y]) => {
    const X = (x - x0) * sx * (o.wide ?? 1) * (o.mirror ? -1 : 1) * s, Y = y * ky * s;
    return [dx + X * c - Y * sn, X * sn + Y * c];
  };
  for (const q of parts) q.pts = q.pts.map(fit);
  const tips = parts.map((q) => q.pts[q.pts.length - 1]);
  return { parts, tips, H: H * s, mirror: !!o.mirror };
}

/**
 * Paints an antler. look: { vb (the velvet reaches this share of its height; bone above), dark (the far one, in
 * shadow), char, crack (its death), tips (young: a hot ivory point on every tip) }.
 */
function antler(p, sk, look = {}) {
  const { vb = 1, dark = 0, crack = 0, char = -1 } = look;
  const H = sk.H;
  const mat = (q) => (v, lt, x, y) => {
    const up = -y / H;
    if (char >= 0 && up > 1 - char) return lt > 0.4 && rand(round(x), round(y), 9) < 0.25 ? CHAR[3] : lt > -0.2 ? CHAR[2] : CHAR[1];
    // The crazing: dark hairlines running over the bone as it dies.
    if (crack > 0 && rand(round(x * 0.5 + y * 0.9), round(y * 0.35), 5) < crack * 0.35 && rand(round(x), round(y), 2) < 0.7) return CHAR[1];
    const edge = vb + 0.05 * (rand(round(x), 77) - 0.5);
    const bone = up > edge || (q.tine && v > 0.72 && vb < 0.9);
    if (!bone) {
      if (crack > 0 || dark) return lt > 0.3 ? VEL[3] : lt > -0.3 ? VEL[2] : VEL[1];
      // Raw velvet: deep red, wet sheen on the lit side, a few pale hairs.
      return lt > 0.62 ? (rand(round(x), round(y), 3) < 0.55 ? VEL[5] : VEL[4]) : lt > 0.15 ? VEL[4] : lt > -0.4 ? VEL[3] : VEL[2];
    }
    // Fresh bone just above the split is raw pink, streaked with blood running down.
    if (!q.tine && up < edge + 0.12 && rand(round(x), 41) < 0.4) return lt > 0.2 ? BLOOD[3] : BLOOD[2];
    if (!q.tine && up < edge + 0.07) return PINK[lt > 0.3 ? 1 : 0];
    let b = lt > 0.5 ? 4 : lt > -0.05 ? 3 : lt > -0.55 ? 2 : 1;
    if (dark) b -= 1;
    if (crack > 0) b -= 1;
    return BONE[max(0, b)];
  };
  const rim = (v, x, y) => (-y / H < vb && rand(round(x), round(y), 4) < 0.2 ? VEL[2] : INK);
  for (const q of sk.parts) if (!q.front) tube(p, q.pts, q.r0, q.r1, mat(q), rim);
  // What hangs off the beam goes between it and the brow tine.
  look.between?.();
  for (const q of sk.parts) if (q.front) tube(p, q.pts, q.r0, q.r1, mat(q), rim);
  if (look.tips) {
    // A young antler's points are already bone, hot from the fire in it: a bright pixel in a dark rim.
    for (const [x, y] of sk.tips) {
      const X = round(x), Y = round(y);
      p.px(X, Y - 1, INK); p.px(X - 1, Y, INK); p.px(X + 1, Y, INK);
      p.px(X, Y, look.tips > 1 ? CORE : BONE[4]);
    }
  }
}

/**
 * The velvet torn off the beam and hanging from its underside in a ragged sheet, strip by strip, g (0..1) how far it has
 * slid down, hold the frame of its held loop (-1 while it grows): the tatters sway and drip.
 */
function sheet(p, sk, g, hold, dark = 0) {
  const bm = sk.parts[0], pts = bm.pts, n = pts.length;
  // The arching part of the beam, from the top of its bow to its tip: x falls along it.
  const from = round(n * 0.32);
  for (let i = from + 1; i < n; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    for (let x = Math.ceil(min(ax, bx)); x <= Math.floor(max(ax, bx)); x++) {
      if (sk.mirror ? x < Math.ceil(pts[from][0]) + 1 : x > Math.floor(pts[from][0]) - 1) continue;
      const q = (x - ax) / (bx - ax || 1), y = ay + (by - ay) * q, v = (i - 1 + q) / (n - 1);
      const r = bm.r0 + (bm.r1 - bm.r0) * Math.pow(v, 0.85);
      const strip = Math.floor((x + 40) / 3), k = 0.3 + 0.7 * rand(strip, 5 + dark, 81);
      const sway = hold >= 0 && strip % 2 ? ((hold + strip) % 4 < 2 ? 0 : 1) : 0;
      const y0 = round(y + r + 0.6), len = round(g * k * max(0, -y0 - 5)) + sway;
      for (let j = 0; j <= len; j++) {
        const yy = y0 + j;
        if (yy > -3) break;
        const edge = (x + 40) % 3 === 0, end = j === len;
        // A gap between the tatters, below their first rows.
        if (edge && j > 1 + (strip % 3)) break;
        let c = end ? INK : edge ? VEL[dark ? 1 : 2] : j < 2 ? VEL[dark ? 3 : 4] : strip % 2 ? VEL[3 - dark] : VEL[2 - dark];
        // Torn through here and there, and veined.
        if (!end && j > 2 && rand(x, yy, 82) < 0.07) c = VEL[1];
        if (!end && !edge && j > 1 && rand(x, yy, 83) < 0.06) c = VEL[5];
        p.px(x, yy, c);
      }
      // A bead of blood gathers on the longest tatters and drops.
      if (hold >= 0 && k > 0.75 && (x + 40) % 3 === 1) {
        const dy = y0 + len + 1 + ((hold + strip) % 4) * 3;
        if (dy < -1) { p.px(x, dy, BLOOD[3]); p.px(x, dy + 1, BLOOD[4]); }
      }
    }
  }
}

/** The sand torn open round the rack's root, about x0: a heaved, blood-soaked lip w px each side, higher by heave (0..1). */
function lip(p, x0, w, wet, seed = 0, heave = 0) {
  for (let x = -w; x <= w; x++) {
    const e = abs(x) / w, hgt = round((1.4 + 1.8 * rand(x, seed, 11) + 1.6 * heave) * (1 - e * e * 0.7));
    for (let j = 0; j <= hgt; j++) {
      const y = -1 - j;
      p.px(x0 + x, y, j === hgt ? INK : rand(x, j, seed) < wet ? BLOOD[2] : j === hgt - 1 ? SAND[3] : SAND[2]);
    }
    p.px(x0 + x, 0, rand(x, 3, seed) < wet * 0.8 ? BLOOD[1] : SAND[1]);
  }
}

/**
 * The hairline crack along the sand: velvet red over a dark rim, from x0 to x1, flat at both ends so the cracks of
 * neighbouring marks meet. k: how hot it runs (0 dead, 1 lit orange).
 */
function crack(p, x0, x1, seed, k = 0) {
  for (let x = x0; x <= x1; x++) {
    const inner = x > x0 + 5 && x < x1 - 5;
    const y = inner && rand(round(x / 3), seed, 31) < 0.45 ? -1 : 0;
    p.px(x, y, k > 0.5 && rand(x, seed, 32) < 0.5 ? KIT : VEL[2]);
    p.px(x, y + 1, INK);
    // Now and then a hair splits off it.
    if (inner && rand(x, seed, 33) < 0.1) {
      const s = rand(x, seed, 34) < 0.5 ? -1 : 1;
      p.px(x + s, y + 1, VEL[2]);
      p.px(x + 2 * s, y + 2, INK);
    }
  }
}

// ── 1. The stamp at the Hart's hooves: the sand cracks white under them and the crack runs out both ways ──
const STAMP = { id: 'hart.stamp', size: [72, 26], origin: [36, 20], fps: 16, frames: 4, light: 0.8, seed: 3 };
function createStamp(o) {
  const R = new Rng(o.seed), floor0 = () => 0;
  const ps = new Particles({ rng: R, ground: floor0, sparks: [CORE, HOT, KIT] });
  const lights = new Lights();
  lights.add(0, -3, 22, KIT, 0.9, 0.25);
  lights.add(0, -1, 9, CORE, 1, 0.1);
  for (const hx of [-6, 6]) {
    for (let i = 0; i < 9; i++) ps.spawn(P.GRIT, hx + R.range(-3, 3), -1, R.range(-70, 70), -R.range(60, 150), R.range(0.3, 0.6), R.pick([SAND[2], SAND[3], SAND[4], ASH[3]]), R.range(1, 1.5));
    for (let i = 0; i < 3; i++) ps.spawn(P.DUST, hx + R.range(-4, 4), -2, R.range(-30, 30), -R.range(8, 22), R.range(0.3, 0.5), R.pick([SAND[3], ASH[4]]), R.range(2.5, 3.8));
  }
  for (let i = 0; i < 4; i++) ps.spawn(P.SPARK, R.range(-4, 4), -1, R.range(-60, 60), -R.range(40, 110), R.range(0.15, 0.3), 0, 1);
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    drawBack(p0) { ps.draw(clip(p0, STAMP), 'back'); },
    draw(p0) {
      const p = clip(p0, STAMP);
      const run = round(34 * ease.outCubic(clamp((t + 0.05) / 0.17)));
      crack(p, -run, -2, 5, t < 0.1 ? 1 : 0);
      crack(p, 2, run, 6, t < 0.1 ? 1 : 0);
      // Where the hooves came down: two dented crescents, white-hot at the moment.
      for (const hx of [-6, 6]) {
        for (let x = -3; x <= 3; x++) {
          p.px(hx + x, abs(x) === 3 ? 0 : 1, INK);
          if (abs(x) < 3) p.px(hx + x, 0, t < 0.04 ? WHITE : t < 0.1 ? HOT : VEL[2]);
        }
        p.px(hx - 4, -1, SAND[3]); p.px(hx + 4, -1, SAND[3]); p.px(hx - 4, -2, INK); p.px(hx + 4, -2, INK);
      }
      if (t < 0.04) {
        for (let x = -16; x <= 16; x++) p.px(x, 0, abs(x) < 9 ? CORE : HOT);
        sparkle(p, 0, -2, 8, WHITE, HOT, 1);
      }
      ps.draw(p, 'front');
      lights.draw(p);
    },
  };
}

// ── 2. The mark: where a rack will come up ──
// Frame 0: the crack has just reached it, a dark split. 1 to 3: the warning escalating, the wound opening, the sand
// heaving, the ghost of the rack to come standing over it, cracks spidering. 4 and 5: lit by the pulse that runs along
// the band. 6 and 7: its last moments, the velvet buds heaving out, blood welling up at both ends (shown in turn).
const MARK = { id: 'hart.mark', size: [42, 44], origin: [21, 38], fps: 12, frames: 8, light: 0.6 };
/** The grown pair, as the rack's last frames show it: the near antler and the far one. */
const grown = (H = FULL, o = {}) => [skeleton(H, 1, { forked: 1, ...NEAR, ...o }), skeleton(H * BACK.s, 1, { forked: 1, dx: BACK.dx, wide: NEAR.wide, mirror: true, ...o })];
/** The ghost of the grown rack, as cells relative to the pivot (screen px), worked out once. */
let GHOST = null;
function ghostCells(p) {
  const cells = new Set();
  const q = recorder(p, cells);
  for (const sk of grown()) antler(q, sk, {});
  const ox = p.cellX(0, 0), oy = p.cellY(0, 0);
  return [...cells].map((k) => k.split(',').map(Number)).map(([x, y]) => [x - ox, y - oy]);
}
function drawMark(p0, t) {
  const p = clip(p0, MARK);
  const f = round(t * MARK.fps), stage = f < 4 ? f : 3, pulse = f === 4 || f === 5, last = f >= 6, hot = pulse || last;
  const jig = f === 7 ? 1 : 0;
  // A low warm pool: the wound glows, but less than what comes out of it will.
  lit(p, 4, -1, 14, 5, KIT, [0.06, 0.16, 0.22, 0.28][stage] + (pulse ? 0.3 : last ? 0.18 : 0));
  // The ghost of the rack to come: velvet red, see-through, trembling as it is due.
  if (stage >= 1 || hot) {
    if (!GHOST) GHOST = ghostCells(p);
    const a = pulse ? (f === 4 ? 0.55 : 0.48) : last ? 0.45 : [0, 0.3, 0.36, 0.42][stage];
    const sh = last ? f % 2 : 0;
    const ox = p.cellX(0, 0), oy = p.cellY(0, 0), have = new Set(GHOST.map(([x, y]) => `${x},${y}`));
    for (const [x, y] of GHOST) {
      if (y > -5) continue; // its root is the wound's
      const edge = !have.has(`${x - 1},${y}`) || !have.has(`${x + 1},${y}`) || !have.has(`${x},${y - 1}`) || !have.has(`${x},${y + 1}`);
      p.blendPx(ox + x + sh, oy + y, edge ? VEL[3] : VEL[2], edge ? a : a * 0.3);
    }
    // Bone points at its full height, so how tall it will stand reads at a glance.
    const [sk, bk] = grown();
    for (const [x, y] of [sk.tips[sk.tips.length - 2], sk.tips[0], bk.tips[bk.tips.length - 2]]) {
      const X = round(x) + sh, Y = round(y);
      // A bone point: ivory, fading down into the ghost, in a dark rim.
      p.px(X, Y - 1, INK); p.px(X - 1, Y, INK); p.px(X + 1, Y, INK); p.px(X - 1, Y + 1, INK); p.px(X + 1, Y + 1, INK);
      p.px(X, Y, hot ? BONE[4] : BONE[3]);
      p.px(X, Y + 1, BONE[2]);
    }
  }
  // The crack that ran here from its hooves (toward -x) and on past (to +x, where the next mark's begins).
  crack(p, -21, 14, 7, pulse ? 1 : 0);
  // The heaved sand over where the beams will break through, cracked, splitting as it is due.
  const hb = last ? 4 + jig : [0, 1, 2, 3][stage] + (pulse ? 1 : 0);
  for (let x = -4; x <= 12; x++) {
    const e = abs(x - 4) / 8.5, top = -round(hb * (1 - e * e));
    for (let y = top; y <= -1; y++) {
      const seam = (x === 3 || x === 7 || x === 8) && y > top;
      p.px(x, y, y === top ? INK : seam ? (hot ? KIT : VEL[2]) : y === top + 1 ? SAND[3] : SAND[2]);
    }
  }
  // The wound: a slit in the sand, dark-rimmed, its flesh glowing through.
  const L = [3, 6, 8, 9][stage] + (hot ? 1 : 0);
  for (let x = 4 - L; x <= 4 + L; x++) {
    const e = abs(x - 4) / L;
    p.px(x, -1, INK);
    p.px(x, 0, stage === 0 && !hot ? VEL[2] : e < 0.45 && (hot || stage >= 2) ? CORE : e < 0.75 ? HOT : KIT);
    p.px(x, 1, stage === 0 && !hot ? INK : e < 0.6 ? KIT : VEL[3]);
    p.px(x, 2, INK);
  }
  // Hairline cracks spidering off the wound across the sand.
  if (stage >= 2 || hot) {
    for (const s of [-1, 1]) {
      let x = 4 + s * L, y = 0;
      for (let i = 0; i < (hot ? 5 : 3); i++) {
        const nx = x + s * (1 + round(rand(i, s, 21) * 1.4)), ny = y + (rand(i, s, 22) < 0.5 ? 1 : 0);
        p.px(nx, ny, VEL[2]);
        p.px(nx, ny + 1, INK);
        (x = nx), (y = ny);
      }
    }
  }
  if (last) {
    // The buds heave out of the split, and blood wells up at both ends of the wound: wet, swelling, running.
    for (const bx of [3, 7]) {
      const yy = -hb - 1 + (bx === 7 ? jig : -jig);
      p.px(bx, yy, VEL[4]); p.px(bx + 1, yy, VEL[3]);
      p.px(bx, yy - 1, BONE[4]); p.px(bx, yy - 2, INK); p.px(bx - 1, yy - 1, INK); p.px(bx + 1, yy - 1, INK);
      p.px(bx - 1, yy, INK); p.px(bx + 2, yy, INK);
    }
    for (const s of [-1, 1]) {
      const bx = 4 + s * (L + 1) + (s < 0 ? -1 : 0), sw = f === 7 ? 1 : 0;
      for (let y = -3 - sw; y <= -1; y++) {
        p.px(bx - 1, y, INK); p.px(bx + 2, y, INK);
        p.px(bx, y, y === -3 - sw ? BLOOD[4] : BLOOD[3]);
        p.px(bx + 1, y, y === -3 - sw ? BLOOD[3] : BLOOD[2]);
      }
      p.px(bx, -4 - sw, INK); p.px(bx + 1, -4 - sw, INK);
      p.px(bx, -3 - sw, WHITE);
      // and runs off into the sand
      p.px(bx + (s > 0 ? 2 : -1), 0, BLOOD[2]);
    }
  }
  if (pulse) sparkle(p, 4, 0, f === 4 ? 5 : 3, CORE, KIT, 0.7);
}

// ── 3. The burst: the sand blown open as a rack breaks through (5 frames, 30 fps) ──
const BURST = { id: 'hart.burst', size: [48, 36], origin: [24, 28], fps: 30, frames: 5, light: 0.7, seed: 5 };
function createBurst(o) {
  const R = new Rng(o.seed), floor0 = () => 0;
  const ps = new Particles({ rng: R, ground: floor0, sparks: [CORE, HOT, KIT, BLOOD[3]] });
  const bits = new Bits({ ground: floor0 }), lights = new Lights();
  lights.add(4, -4, 15, KIT, 0.9, 0.17);
  lights.add(4, -2, 8, CORE, 0.9, 0.07);
  for (let i = 0; i < 16; i++) {
    const a = -PI / 2 + R.range(-1.15, 1.15), sp = R.range(70, 190);
    ps.spawn(P.GRIT, 4 + R.range(-9, 9), -1, cos(a) * sp * 0.55, sin(a) * sp, R.range(0.4, 0.8), R.pick([SAND[2], SAND[3], SAND[4], ASH[3]]), R.range(1, 1.6));
  }
  for (let i = 0; i < 5; i++) ps.spawn(P.DUST, 4 + R.range(-10, 10), -2, R.range(-40, 40), -R.range(10, 40), R.range(0.35, 0.6), R.pick([SAND[3], ASH[4]]), R.range(2.5, 4));
  for (let i = 0; i < 6; i++) {
    const a = -PI / 2 + R.range(-0.9, 0.9), sp = R.range(80, 170);
    bits.add({ kind: B.DRIP, x: 4 + R.range(-6, 6), y: -2, vx: cos(a) * sp * 0.5, vy: sin(a) * sp, g: 0.8, life: 0.6, c: '#c63a30' });
  }
  for (let i = 0; i < 4; i++) {
    const a = -PI / 2 + R.range(-0.8, 0.8), sp = R.range(90, 160);
    bits.add({ kind: B.SHARD, x: 4 + R.range(-5, 5), y: -2, vx: cos(a) * sp * 0.5, vy: sin(a) * sp, a: R.range(0, TAU), va: R.range(-20, 20), g: 0.7, s: R.range(1.5, 2.5), life: 0.7, c: '#ecdfb8' });
  }
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
    drawBack(p0) { ps.draw(clip(p0, BURST), 'back'); },
    draw(p0) {
      const p = clip(p0, BURST);
      if (t < 0.02) {
        for (let x = -11; x <= 19; x++) { p.px(x, -1, abs(x - 4) < 9 ? CORE : HOT); p.px(x, 0, abs(x - 4) < 6 ? WHITE : KIT); p.px(x, 1, INK); }
        sparkle(p, 4, -3, 8, WHITE, HOT, 1);
      } else if (t < 0.05) {
        for (let x = -7; x <= 15; x++) { p.px(x, 0, abs(x - 4) < 5 ? CORE : KIT); p.px(x, 1, INK); }
        sparkle(p, 4, -3, 4, CORE, KIT, 0.8);
      }
      bits.draw(p);
      ps.draw(p, 'front');
      lights.draw(p);
    },
  };
}

// ── 4. The first and farthest rack's burst: the hero frame (7 frames, 24 fps) ──
// The ground splits white, a jet of sand and blood shoots up as tall as the rack will stand, a ring of grit and bone
// chips runs out along the sand, and the light flares.
const HERO = { id: 'hart.burst-hero', size: [64, 48], origin: [30, 40], fps: 24, frames: 7, light: 1, seed: 11 };
function createHero(o) {
  const R = new Rng(o.seed), floor0 = () => 0;
  const ps = new Particles({ rng: R, ground: floor0, sparks: [WHITE, CORE, HOT, KIT] });
  const bits = new Bits({ ground: floor0 }), lights = new Lights();
  lights.add(4, -10, 28, KIT, 1, 0.3);
  lights.add(4, -4, 12, CORE, 1, 0.12);
  // The jet.
  for (let i = 0; i < 26; i++) ps.spawn(P.GRIT, 4 + R.range(-3, 3), -1, R.range(-22, 22), -R.range(150, 245), R.range(0.5, 0.9), R.pick([SAND[2], SAND[3], SAND[4], SAND[4], BLOOD[2]]), R.range(1, 1.8));
  // The ring along the sand.
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1;
    ps.spawn(P.GRIT, 4 + s * R.range(2, 6), -1, s * R.range(70, 150), -R.range(25, 75), R.range(0.4, 0.7), R.pick([SAND[2], SAND[3], ASH[3]]), R.range(1, 1.4));
  }
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1;
    ps.spawn(P.DUST, 4 + s * R.range(3, 10), -2, s * R.range(30, 70), -R.range(6, 20), R.range(0.4, 0.7), R.pick([SAND[3], ASH[4], ASH[5]]), R.range(3, 4.5));
  }
  for (let i = 0; i < 6; i++) ps.spawn(P.SPARK, 4 + R.range(-3, 3), -2, R.range(-50, 50), -R.range(120, 200), R.range(0.2, 0.35), 0, 1);
  // Chips of bone and gobbets of blood.
  for (let i = 0; i < 7; i++) {
    const a = -PI / 2 + R.range(-0.7, 0.7), sp = R.range(130, 220);
    bits.add({ kind: B.SHARD, x: 4 + R.range(-4, 4), y: -3, vx: cos(a) * sp * 0.45, vy: sin(a) * sp, a: R.range(0, TAU), va: R.range(-25, 25), g: 0.75, bounce: 0.3, s: R.range(1.8, 2.8), life: 0.9, c: '#ecdfb8' });
  }
  for (let i = 0; i < 8; i++) {
    const a = -PI / 2 + R.range(-1, 1), sp = R.range(90, 200);
    bits.add({ kind: B.DRIP, x: 4 + R.range(-5, 5), y: -2, vx: cos(a) * sp * 0.5, vy: sin(a) * sp, g: 0.8, life: 0.8, c: '#c63a30' });
  }
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
    drawBack(p0) { ps.draw(clip(p0, HERO), 'back'); },
    draw(p0) {
      const p = clip(p0, HERO);
      const f = round(t * HERO.fps);
      if (f <= 1) {
        // The flash: the sand split white end to end, a white column as tall as the rack to come.
        const w = f === 0 ? 22 : 16, hh = f === 0 ? 30 : 22;
        for (let x = 4 - w; x <= 4 + w; x++) {
          p.px(x, -1, abs(x - 4) < w * 0.6 ? CORE : HOT);
          p.px(x, 0, abs(x - 4) < w * 0.4 ? WHITE : KIT);
          p.px(x, 1, INK);
        }
        for (let y = -2; y > -hh; y--) {
          const k = -y / hh, half = round((f === 0 ? 3 : 2) * (1 - k * 0.6));
          for (let x = -half; x <= half; x++) p.px(4 + x, y, abs(x) === half ? HOT : WHITE);
        }
        sparkle(p, 4, -4, f === 0 ? 13 : 8, WHITE, HOT, 1);
      } else if (f === 2) {
        for (let x = -8; x <= 16; x++) { p.px(x, 0, abs(x - 4) < 6 ? CORE : KIT); p.px(x, 1, INK); }
      }
      if (f >= 2 && f <= 4) {
        // The geyser of sand and blood, as tall as the rack to come, spreading and falling back.
        const top = [30, 27, 20][f - 2], spread = [3, 5, 8][f - 2], dense = [0.75, 0.55, 0.35][f - 2];
        for (let y = -1; y >= -top; y--) {
          const k = -y / top, half = spread * (0.4 + 0.6 * k);
          for (let x = -round(half); x <= round(half); x++) {
            if (rand(x + 40, y + 60, 90 + f) > dense * (1 - k * 0.5)) continue;
            const r = rand(x + 40, y + 60, 91 + f);
            p.px(4 + x, y, r < 0.12 ? BLOOD[3] : r < 0.2 ? INK : r < 0.5 ? SAND[4] : r < 0.8 ? SAND[3] : SAND[2]);
          }
        }
      }
      bits.draw(p);
      ps.draw(p, 'front');
      lights.draw(p);
    },
  };
}

// ── 5. The rack: eleven frames growing (one for each of RACK_H), then four held, dripping and smoking ──
const RACK = { id: 'hart.rack', size: [44, 46], origin: [20, 41], fps: 12, frames: 15, light: 0.6 };
function drawRack(p0, t) {
  const p = clip(p0, RACK);
  const f = round(t * RACK.fps), grow = min(f, 10), hold = f > 10 ? f - 11 : -1;
  const HB = RACK_H[grow], H = HB + 2, u = HB / RACK_H[10];
  const vb = u < 0.3 ? 1.01 : 1 - 0.62 * smooth(0.3, 1, u);
  const forked = f >= 10 ? 1 : 0;
  // While it is young the wound it came out of is still open and glowing beneath it, closing as it climbs.
  const wound = [1, 0.85, 0.65, 0.45, 0.25][grow] ?? 0;
  lit(p, 3, -4, 16, 8, KIT, 0.24 + 0.4 * wound + (hold >= 0 ? 0.08 * sin(hold * PI / 2) : 0));
  const sk = skeleton(H, u, { forked, dx: NEAR.dx, wide: NEAR.wide });
  const bk = skeleton(H * BACK.s, u, { forked, dx: BACK.dx, wide: NEAR.wide, mirror: true });
  // The velvet splits off the beam and hangs from its underside in tatters, longer as it climbs, dripping once grown.
  const curtain = () => { if (u > 0.3) sheet(p, sk, smooth(0.3, 1, u), hold); };
  antler(p, bk, { vb, dark: 1, between: () => { if (u > 0.3) sheet(p, bk, smooth(0.3, 1, u) * 0.8, hold, 1); } });
  antler(p, sk, { vb, tips: u < 0.45 ? (u < 0.2 ? 2 : 1) : 0, between: curtain });
  lip(p, 2, 12, 0.45 + 0.2 * u, 1, 1 - u);
  if (wound > 0) {
    const L = round(4 + 9 * wound);
    for (let x = 3 - L; x <= 3 + L; x++) {
      const e = abs(x - 3) / L;
      p.px(x, 0, e > 0.9 ? INK : e < 0.4 * wound + 0.1 ? CORE : e < 0.7 ? HOT : KIT);
      p.px(x, 1, e < 0.6 ? KIT : VEL[3]);
      p.px(x, 2, INK);
    }
  }
  if (hold >= 0) {
    // Embers lift off the points.
    for (const [i, tp] of sk.tips.entries()) {
      if (i === 1) continue;
      for (let e = 0; e < 2; e++) {
        const ph = ((hold + e * 2 + i) % 4) / 4, x = tp[0] + sin(ph * TAU + i + e) * 1.5, y = tp[1] - 2 - ph * 7;
        if (y < -RACK.origin[1] + 1) continue;
        p.px(x, y, ph < 0.5 ? HOT : KIT);
        p.glow(x, y, 3, KIT, 0.4 * (1 - ph));
      }
    }
  }
  // A glint where the bone first catches the light.
  if (f === 10) { const tp = sk.tips[3] ?? sk.tips[0]; sparkle(p, tp[0], tp[1] + 1, 3, CORE, HOT, 0.9); }
}

// ── 6. The crumble: tipping over at once, crazing, blackening from the tips, collapsing to ash and chips ──
const CRUMBLE = { id: 'hart.crumble', size: [52, 46], origin: [26, 41], fps: 10, frames: 10, light: 0.5, seed: 9 };
function createCrumble(o) {
  const R = new Rng(o.seed), floor0 = () => 0;
  const ps = new Particles({ rng: R, ground: floor0 });
  const bits = new Bits({ ground: floor0 });
  let t = 0, broke = 0;
  // It breaks at once: tipped and a third shorter by its second frame, then it sinks to stumps.
  const height = (tt) => (tt < 0.1 ? FULL * (0.86 - 1.6 * tt) : 5 + (FULL * 0.7 - 5) * (1 - ease.outCubic(clamp((tt - 0.1) / 0.45))));
  const tilt = (tt) => -(0.26 + 0.2 * smooth(0, 0.12, tt) + 0.12 * smooth(0.12, 0.6, tt));
  const chip = (x, y, i) => bits.add({ kind: B.CHUNK, x, y, vx: R.range(-35, 35), vy: R.range(-50, -10), a: R.range(0, TAU), va: R.range(-14, 14), g: 0.8, bounce: 0.3, drag: 0.4, s: R.range(1, 1.8), life: 1.4, ramp: i ? ['#0c080a', '#3a2c2c', '#5e4c48', '#7a6a62', '#9a8e86'] : ['#1a0a0e', '#7a5653', '#b8a184', '#d8c8a0', '#ecdfb8'] });
  // The points snap off as it tips: chips already in the air in its first frame.
  for (const sk of grown()) for (const tp of sk.tips.slice(1)) chip(tp[0], tp[1] + 4, 0);
  return {
    update(dt) {
      t += dt;
      const H = height(t);
      // Each time it loses a piece, the piece breaks off: chips of bone and char tumble, ash puffs off.
      while (broke < 9 && H < FULL * 0.86 - (broke + 1) * 2.4) {
        broke++;
        const x = R.range(-7, 6), y = -H * R.range(0.6, 0.95);
        chip(x, y, broke % 2);
        ps.spawn(P.DUST, x + R.range(-2, 2), y, R.range(-12, 12), R.range(-18, -4), R.range(0.5, 0.8), R.pick([ASH[2], ASH[3]]), R.range(2, 3.2));
        if (R.chance(0.6)) ps.spawn(P.EMBER, x, y, R.range(-10, 10), R.range(-30, -12), R.range(0.4, 0.8), KIT, 1);
      }
      if (t > 0.5 && t < 0.95 && R.chance(0.08)) ps.spawn(P.SMOKE, R.range(-6, 12), -2, R.range(-4, 4), -R.range(8, 14), R.range(0.5, 0.8), 0, R.range(1.4, 2.2));
      ps.update(dt);
      bits.update(dt);
    },
    drawBack(p0) { ps.draw(clip(p0, CRUMBLE), 'back'); },
    draw(p0) {
      const p = clip(p0, CRUMBLE);
      const H = height(t), tl = tilt(t), char = clamp(0.5 + t * 1.1, 0, 0.95), crk = clamp(0.7 + t, 0, 1);
      // The velvet sloughs off and slumps into a wet heap at its foot.
      const slump = smooth(0.05, 0.75, t);
      pool(p, 4, slump, 0, 0);
      lip(p, 4, 12, 0.7, 1);
      // The pair splays apart as it breaks, each antler falling outward.
      antler(p, skeleton(H * BACK.s, 1, { dx: BACK.dx, wide: NEAR.wide, mirror: true, tilt: -tl * 0.8 }), { vb: 0.45, dark: 1, crack: crk, char });
      antler(p, skeleton(H, 1, { ...NEAR, tilt: tl }), { vb: 0.4 + 0.25 * slump, crack: crk, char });
      heap(p, 4, slump, 0);
      // The ember light dies.
      lit(p, 4, -2, 14, 5, KIT, 0.3 * (1 - smooth(0, 0.6, t)));
      bits.draw(p);
      ps.draw(p, 'front');
    },
  };
}

/** Blood soaked into the sand about x0, s (0..1) spread, d (0..1) dried, a dark rim round it; v which picture. */
function pool(p, x0, s, d, v) {
  const W = round(4 + 12 * s);
  for (let x = -W; x <= W; x++) {
    const e = abs(x) / W, dep = round((v ? 2.4 : 3) * s * (1 - e * e) + rand(x, 71 + v) * 1.2);
    for (let y = 0; y <= dep; y++) {
      let c = y === dep || abs(x) === W ? INK : d < 0.5 ? (y === 0 ? BLOOD[2] : BLOOD[1]) : y === 0 ? BLOOD[1] : BLOOD[0];
      // Still wet here and there: a red glint, a fleck of ivory.
      if (y === 0 && abs(x) < W - 1 && rand(x, 72 + v) < 0.1 * (1 - d * 0.6)) c = rand(x, 73) < 0.5 ? VEL[3] : BONE[3];
      p.px(x0 + x, y, c);
    }
  }
}

/** The slumped velvet about x0: a wet heap s (0..1) grown, drying d (0 glistening .. 1 crusted). */
function heap(p, x0, s, d, v = 0) {
  if (s <= 0.05) return;
  const w = 4 + (v ? 7 : 9) * s, hgt = 1 + (v ? 4 : 5) * s;
  for (let x = -w; x <= w; x++) {
    const e = abs(x) / w, top = -round(hgt * (1 - e * e) * (0.75 + 0.25 * rand(round(x), 61 + v)));
    for (let y = top; y <= -1; y++) {
      const edge = y === top;
      const c = edge ? INK : y === top + 1 ? (d < 0.5 && rand(round(x), 62) < 0.4 ? VEL[5] : d < 0.7 ? VEL[4] : VEL[3]) : d < 0.5 ? VEL[3] : VEL[2];
      p.px(x0 + x, y, c);
    }
  }
}

// ── 7. The stain: what is left, drying out of the sand; two pictures (frames 0 to 3 and 4 to 7), so neighbours differ ──
const STAIN = { id: 'hart.stain', size: [46, 18], origin: [22, 13], fps: 3, frames: 8, light: 0.4 };
function drawStain(p0, t) {
  const p = clip(p0, STAIN);
  const F = round(t * STAIN.fps), v = F >= 4 ? 1 : 0, f = F % 4, d = (f / 3) * 0.75;
  pool(p, v ? 6 : 4, 1, d, v);
  heap(p, v ? 8 : 3, 0.75 - d * 0.2, d * 0.8, v);
  // Broken stumps of the two beams (and the brow tine's), splintered ivory at the break.
  const stumps = v ? [[2, 6, -1], [8, 3, 1]] : [[3, 5, 0], [7, 4, 1], [-1, 2, -1]];
  for (const [sx, h0, lean] of stumps) {
    const h = h0 - (f > 2 ? 1 : 0);
    for (let y = -1; y >= -h; y--) {
      const w = y === -h ? 1 : 2, x0 = sx + (y < -2 ? lean : 0);
      for (let x = -w; x <= w; x++) p.px(x0 + x, y, abs(x) === w || y === -h ? INK : x < 0 ? (y > -3 ? BONE[1] : CHAR[3]) : CHAR[2]);
    }
    p.px(sx + lean, -h, f < 2 ? BONE[3] : BONE[2]);
  }
  if (v) {
    // A broken tine lies where it fell.
    for (let x = -14; x <= -6; x++) {
      const y = x < -11 ? -2 : -1;
      p.px(x, y - 1, INK); p.px(x, y, x < -12 ? BONE[3] : x < -9 ? BONE[2] : CHAR[2]);
    }
    p.px(-15, -3, INK); p.px(-15, -2, BONE[4]);
  }
  // Bone chips and ash scattered.
  const chips = v ? [[-17, BONE[2]], [14, BONE[3]], [17, ASH[4]], [-3, CHAR[3]], [11, BONE[3]]] : [[-13, BONE[2]], [-11, CHAR[3]], [12, BONE[3]], [16, ASH[4]], [-6, BONE[3]], [19, CHAR[2]]];
  for (const [x, c] of chips) {
    p.px(x, -1, c);
    p.px(x + 1, -1, INK);
  }
  // Steam off the wet, thinning as it dries.
  for (let i = 0; i < 3; i++) {
    const ph = ((t * 0.9 + i / 3 + v * 0.4) % 1), x = -3 + i * 6 + sin(ph * 5 + i) * 1.5, y = -4 - ph * 7;
    p.disc(x, y, 1.5 + ph * 1.5, ASH[5], 0.4 * (1 - ph) * (1 - d * 0.6));
  }
}

export const ANIMS = [
  { ...STAMP, create: createStamp },
  { ...MARK, draw: (p, t) => drawMark(p, t) },
  { ...BURST, create: createBurst },
  { ...HERO, create: createHero },
  { ...RACK, draw: (p, t) => drawRack(p, t) },
  { ...CRUMBLE, create: createCrumble },
  { ...STAIN, draw: (p, t) => drawStain(p, t) },
];
