// The Briar Maw's bane (T-165): "Leftovers, rolled in thorns", drawn from scratch on PixelFX core.
// A ball of what it could not digest (matted hair, bones, a skull, somebody's boot, an eye that still blinks) bound in
// its own briars. It is retched up in the Maw's throat, spat onto the sand, and rolls, growing, until it bursts.
// Wine to cream like the Maw itself; dark ink rims and cream cores keep it off the Bone Ring's red sand.
import { Particles, Bits, Lights, P, B, Rng, rand, noise2, clamp, band, flare, sparkle, ease, TAU, hex } from '../../../pixelfx/src/core/index.js';

const { sin, cos, atan2, hypot, sqrt, max, min, round, floor, abs, PI } = Math;

// Wine to cream: ink, deep, …, the kit's own #fa5374, coral, peach, cream.
const W = ['#0d040b', '#241225', '#38162d', '#512038', '#73223f', '#932649', '#c63857', '#fa5374', '#ff8059', '#ffc39c', '#fff1bb'].map(hex);
const INK = W[0];
const BONE = ['#2b1a1d', '#5c3f3d', '#8b6a5b', '#bda183', '#e8d7ae', '#fffbdd'].map(hex);
const HAIR = ['#100709', '#22121a', '#3b2125', '#5b3a33'].map(hex);
const LEATHER = ['#180c0a', '#382014', '#5c381f', '#87562f', '#b98048'].map(hex);
const WHITE = hex('#ffffff');
const PALE = ['#6b3346', '#c97c87', '#f3b2b2', '#ffe1cf'].map(hex);

/** The light falls from the upper left, as on every PixelFX effect. */
const LX = -0.5, LY = -0.62, LZ = 0.6;

/** A little bitmap turned by `ang` about (cx, cy), every pixel looked up from where it came from: no gaps. */
function stamp(p, rows, pal, cx, cy, ang, a = 1) {
  const h = rows.length, w = rows[0].length, R = hypot(w, h) / 2 + 1, c = cos(ang), s = sin(ang);
  for (let y = floor(cy - R); y <= cy + R; y++)
    for (let x = floor(cx - R); x <= cx + R; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const u = floor(dx * c + dy * s + w / 2), v = floor(-dx * s + dy * c + h / 2);
      if (u < 0 || v < 0 || u >= w || v >= h) continue;
      const k = rows[v][u];
      if (k !== '.' && pal[k] !== undefined) p.dot(x, y, pal[k], a);
    }
}

const SKULL = [
  '.ooooo.',
  'obbbbbo',
  'obiibbo',
  'ossbsso',
  'osbbbso',
  '.otttto',
  '..oooo.',
];
const BOOT = [
  '.ooo....',
  'oLlLo...',
  'oLlLo...',
  'oLlLo...',
  'oLlLLooo',
  'oLlLLLLo',
  'oddddddo',
  '.oooooo.',
];

/**
 * The ball, S px across, turned th rad (clockwise, as it rolls right), its feet at (0, 0). `blink` shuts its eye.
 * Its matter is fixed to it and turns with it; its light and its wet shine stay where the sky puts them.
 */
function ball(p, S, th, { blink = false, glow = 1 } = {}) {
  const R = S / 2, cy = -R, mid = S >= 22, big = S >= 36;
  const at = (rho, phi) => [cos(phi + th) * rho * R, cy + sin(phi + th) * rho * R];
  const lump = (phi) => R * (1 + (mid ? 0.05 : 0.03) * sin(3 * phi + 0.7) + (mid ? 0.035 : 0.02) * sin(5 * phi + 2.1));

  // The small ones roll out in front of the Maw's own wine legs: a coral rim all round, peach where the sky lights it,
  // keeps them apart from what is behind them.
  if (S < 28)
    p.shade(-R - 3, cy - R - 3, R + 3, 0, (x, y) => {
      const dy = y - cy, r = hypot(x, dy), psi = atan2(dy, x), Rl = lump(psi - th);
      if (r <= Rl || r > Rl + 1 || y > -0.5) return;
      return psi < -0.9 && psi > -2.9 ? W[9] : W[8];
    });

  // Thorns round its rim: hooked, dark-rimmed, lit along their leading edge, cream at the tip.
  const nT = S < 20 ? 6 : S < 28 ? 8 : S < 36 ? 10 : S < 44 ? 12 : 14;
  for (let i = 0; i < nT; i++) {
    const phi = (i / nT) * TAU + (rand(i, S, 1) - 0.5) * 0.5, ps = phi + th;
    // Up to 36 px it can still be hopped: shorter thorns, so that it looks no taller than it is.
    const L = (S < 20 ? 2.2 : S <= 36 ? 3 : 4.2) + rand(i, S, 2) * (S < 20 ? 1.2 : S <= 36 ? 1.6 : 2.6), w = (S < 20 ? 0.2 : 0.14) + 0.06 * rand(i, S, 3);
    const base = lump(phi) - 1.2, tipR = lump(phi) + L, hook = 0.1 + 0.08 * rand(i, S, 4);
    const b1 = [cos(ps - w) * base, cy + sin(ps - w) * base], b2 = [cos(ps + w) * base, cy + sin(ps + w) * base];
    const tip = [cos(ps - hook) * tipR, cy + sin(ps - hook) * tipR];
    if (tip[1] > -0.5 || b1[1] > 0 || b2[1] > 0) continue;
    const ox = cos(ps - hook), oy = sin(ps - hook);
    p.poly([[b1[0] - cos(ps - w - 0.3), b1[1] - sin(ps - w - 0.3)], [tip[0] + ox, tip[1] + oy], [b2[0] + cos(ps + w + 0.3), b2[1] + sin(ps + w + 0.3)]], INK);
    p.poly([b1, tip, b2], W[5]);
    const lit = -ox * LX - oy * LY > -0.1;
    p.line(b1[0] * 0.5 + b2[0] * 0.5, b1[1] * 0.5 + b2[1] * 0.5, tip[0], tip[1], lit ? W[7] : W[4]);
    p.px(tip[0], tip[1], lit ? W[10] : W[8]);
  }

  // The bulk of it: a matted mass, lit from above, darker where it turns away; an ink rim and a coral rim light.
  p.shade(-R - 1, cy - R - 1, R + 1, 0, (x, y, o) => {
    const dx = x, dy = y - cy, r = hypot(dx, dy), psi = atan2(dy, dx), phi = psi - th, Rl = lump(phi);
    if (r > Rl || y > 0) return;
    if (r > Rl - 1) return INK;
    const q = min(1, r / R), nz = sqrt(max(0, 1 - q * q)), lam = (LX * dx) / R + (LY * dy) / R + LZ * nz;
    const u = cos(phi) * q, v = sin(phi) * q;
    const clump = noise2(u * (S / 10) + 7.3, v * (S / 10) + 3.1, 5) * 0.9 + noise2(u * (S / 5) + 1.7, v * (S / 5) + 9.2, 8) * 0.35;
    let i = round(2.1 + lam * 2.3 + clump);
    // The rim catches the sky on the upper left and the Maw's pink below and behind.
    if (r > Rl - 2 && psi < -1.25 && psi > -2.75) i = 7;
    else if (r > Rl - 2 && psi > 0.4 && psi < 1.9) i = max(i, 4);
    return W[clamp(i, 1, 6)];
  });

  // Hair wound round it, dark strands and a lighter one here and there.
  const nH = round(S * 0.55);
  for (let j = 0; j < nH; j++) {
    const rho = 0.22 + 0.68 * rand(j, S, 11), a0 = rand(j, S, 12) * TAU, span = (0.35 + 0.6 * rand(j, S, 13)) * (S < 20 ? 0.7 : 1), off = (rand(j, S, 14) - 0.5) * 0.25;
    const light = rand(j, S, 15) < 0.22, steps = max(3, round(span * rho * R * 1.3));
    for (let k = 0; k <= steps; k++) {
      const ph = a0 + (span * k) / steps, rr = rho + off * (k / steps);
      const [x, y] = at(rr, ph);
      const lam = (LX * x) / R + (LY * (y - cy)) / R;
      p.px(x, y, light ? (lam > 0 ? HAIR[3] : HAIR[2]) : lam > 0.2 ? HAIR[1] : HAIR[0]);
    }
  }

  // Tufts of it stick out past the rim, greasy, lit where the sky catches them.
  if (mid)
    for (let j = 0; j < (big ? 7 : 4); j++) {
      const phi = rand(j, S, 31) * TAU, ps = phi + th, L = 2.5 + rand(j, S, 32) * 3, curl = (rand(j, S, 33) - 0.5) * 1.4;
      for (let k = 0; k <= L; k++) {
        const rr = lump(phi) - 1 + k, an = ps + (curl * k) / (R + k);
        const x = cos(an) * rr, y = cy + sin(an) * rr;
        if (y < -0.5) p.px(x, y, -cos(an) * LX - sin(an) * LY > 0.1 ? HAIR[3] : HAIR[2]);
      }
    }

  // Festering boils where its gut juices sweat through the matting: ink-rimmed, swollen pink, a cream head lit by the sky.
  const nP = S < 22 ? 0 : S < 42 ? 1 : 2;
  for (let j = 0; j < nP; j++) {
    const [x, y] = at(0.35 + 0.4 * rand(j, S, 51), 1.2 + j * 2.6 + rand(j, S, 52)), pr = (S < 42 ? 2 : 2.6) + 0.5 * rand(j, S, 53);
    // Inflamed flesh round it, then the boil: ink rim, a dark-to-pink swell, a cream head about to burst.
    p.circle(x, y, pr + 2, W[4]);
    p.circle(x, y, pr + 0.9, INK);
    p.circle(x, y, pr, W[5]);
    p.circle(x - 0.4, y - 0.4, pr * 0.65, W[7]);
    p.px(x - pr * 0.35, y - pr * 0.45, W[10]);
    p.px(x - pr * 0.35 + 1, y - pr * 0.45, W[9]);
  }

  // Bones bound up in it; a femur sticks out past its rim once it is big.
  const bones = S < 20 ? [[0.25, 2.4, 0.7, 3.4, 1]] : S < 36 ? [[0.2, 1.9, 0.85, 2.5, 1.6], [0.35, 4.5, 0.75, 5.3, 1.2]] : [[0.15, 1.8, 1.08, 2.25, 2], [0.4, 4.4, 0.85, 5.2, 1.5], [0.3, 0.2, 0.72, 0.75, 1.3]];
  for (const [r0, p0, r1, p1, wd] of bones) {
    const [x0, y0] = at(r0, p0), [x1, y1] = at(r1, p1);
    p.beam(x0, y0, x1, y1, wd + 2, INK);
    for (const [x, y] of [[x0, y0], [x1, y1]]) if (wd > 1.1) p.circle(x, y, wd * 0.95 + 1, INK);
    p.beam(x0, y0, x1, y1, wd, (u, v) => (v > 0.55 ? BONE[3] : BONE[4]));
    for (const [x, y] of [[x0, y0], [x1, y1]]) if (wd > 1.1) p.circle(x, y, wd * 0.95, BONE[4]);
    const hx = (x0 + x1) / 2, hy = (y0 + y1) / 2;
    p.px(hx - 0.5, hy - 0.8, BONE[5]);
  }

  // Its briars: thick stems wound round and round, with spurs.
  const stems = S < 20 ? 1 : S < 36 ? 2 : 3;
  for (let j = 0; j < stems; j++) {
    const cx0 = (rand(j, S, 21) - 0.5) * 0.7, cy0 = (rand(j, S, 22) - 0.5) * 0.7, rr = 0.55 + 0.35 * rand(j, S, 23), a0 = rand(j, S, 24) * TAU, span = 2 + rand(j, S, 25) * 1.6;
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const ph = a0 + (span * k) / 40, u = cx0 + cos(ph) * rr, v = cy0 + sin(ph) * rr, q = hypot(u, v);
      if (q > 0.9) continue;
      pts.push(at(q, atan2(v, u)));
    }
    for (const [x, y] of pts) p.px(x + 0.6, y + 0.8, W[1]);
    for (const [x, y] of pts) p.px(x, y, W[mid ? 6 : 5]);
    if (mid) for (const [x, y] of pts) if ((LX * x) / R + (LY * (y - cy)) / R > 0.05) p.px(x - 0.5, y - 0.8, W[7]);
    for (let k = 3; k < pts.length - 2; k += 6) {
      const [x, y] = pts[k], [x2, y2] = pts[k + 1], nx = -(y2 - y), ny = x2 - x, l = hypot(nx, ny) || 1;
      p.px(x + (nx / l) * 1.4, y + (ny / l) * 1.4, W[8]);
      if (mid) p.px(x + (nx / l) * 2.4, y + (ny / l) * 2.4, W[10]);
    }
  }

  // Teeth, a jaw's worth, still in a row.
  if (mid) {
    const n = big ? 5 : 3;
    for (let k = 0; k < n; k++) {
      const [x, y] = at(0.62, 3.6 + k * (big ? 0.16 : 0.22));
      p.px(x, y, INK);
      p.px(x + 0.5, y - 1, k % 2 ? BONE[4] : BONE[5]);
    }
  }

  // A skull, and a boot sticking out of it, on the big ones.
  if (big) {
    const [sx, sy] = at(0.52, 2.55);
    stamp(p, SKULL, { o: INK, b: BONE[4], i: BONE[5], s: W[1], t: BONE[3] }, sx, sy, th + 2.55 + PI / 2);
    const [bx, by] = at(0.98, 0.95);
    stamp(p, BOOT, { o: INK, L: LEATHER[2], l: LEATHER[4], d: LEATHER[1] }, bx, by, th + 0.95 - PI / 2);
  }

  // The eye: wet, lidded, looking about as it turns. It blinks.
  const [ex, ey] = at(mid ? 0.4 : 0.3, -0.75);
  if (mid) {
    const ew = big ? 3 : 2;
    if (blink) {
      p.line(ex - ew, ey, ex + ew, ey, INK);
      p.line(ex - ew + 1, ey - 1, ex + ew - 1, ey - 1, W[6]);
    } else {
      p.ellipse(ex, ey, ew + 1.2, 2.4, INK);
      p.ellipse(ex, ey, ew + 0.4, 1.6, BONE[5]);
      p.circle(ex + 0.3, ey, 1.3, W[8]);
      p.px(ex + 0.3, ey, INK);
      p.px(ex - 0.7, ey - 1, WHITE);
      p.line(ex - ew, ey - 1.8, ex + ew, ey - 1.8, W[2]);
    }
    p.glow(ex, ey, 6, W[8], 0.28 * glow);
  } else {
    p.px(ex, ey, blink ? W[6] : BONE[5]);
    p.px(ex + 1, ey, blink ? W[6] : W[8]);
    p.glow(ex, ey, 4, W[8], 0.3 * glow);
  }

  // Wet shine where the sky catches it: it does not turn.
  const g = R / 12;
  p.px(-0.42 * R, cy - 0.52 * R, WHITE);
  p.px(-0.42 * R + 1, cy - 0.52 * R, W[10]);
  if (mid) {
    p.px(-0.42 * R, cy - 0.52 * R + 1, W[10]);
    p.px(-0.6 * R, cy - 0.2 * R, W[9]);
    p.px(-0.15 * R, cy - 0.74 * R, W[9]);
  }
  if (big) p.line(-0.62 * R, cy - 0.32 * R, -0.5 * R, cy - 0.47 * R, W[10]);
  if (S < 28) {
    // A wet specular on the upper left, so the small ones catch the eye against the Maw.
    p.px(-0.42 * R - 1, cy - 0.52 * R, W[10]);
    p.px(-0.42 * R, cy - 0.52 * R - 1, W[10]);
  }
  p.glow(0, cy, R + 4 * g, W[7], 0.14 * glow);
  p.glow(-0.4 * R, cy - 0.5 * R, 3 + 2 * g, W[10], 0.25 * glow);
}

/** A ball's roll, one turn of it: the frames turn it evenly; look() picks them by how far it has rolled. */
function rolling(S, frames) {
  // An even canvas, so that its origin lands on a whole pixel for the odd sizes too.
  const w = S + 26 + (S % 2), h = S + 22;
  return {
    id: `maw.ball${S}`, size: [w, h], origin: [w / 2, h - 9], fps: 12, frames, loop: true, light: 0.55,
    draw(p, t) {
      const f = round(t * 12) % frames;
      ball(p, S, (f / frames) * TAU, { blink: f === frames - 1 && S >= 22 });
      // A thread of drool flung off its back as it turns.
      const k = f / frames, R = S / 2;
      const dx = -R * (0.75 + 0.15 * k) - 1, dy = -R * 0.55 + k * R * 0.9;
      // Grit and bone chips leap off the sand ahead of it and stick: that is how it grows.
      for (let i = 0; i < (S >= 29 ? 4 : S >= 22 ? 3 : 2); i++) {
        const q = (k * 2 + i / 3 + rand(i, S, 41)) % 1, e = q * q;
        const gx = R + 5 - i * 1.5 + (R * 0.72 - R - 5 + i * 1.5) * q, gy = -1 - (R * 0.62 + i * 1.5) * e - sin(q * PI) * 2.5;
        if (q < 0.85) p.px(gx, gy, [BONE[3], PALE[1], BONE[2], BONE[4]][i]);
        if (q < 0.3) p.px(gx + 1, gy, BONE[1]);
      }
      if (S >= 22) {
        p.px(dx, dy, W[9]);
        p.px(dx, dy + 1, W[8]);
        if (k < 0.6) p.px(dx + 1, dy - 1, W[7]);
      }
    },
  };
}

/** A loose bone, len long and wd thick, turned ang about its middle: ink rim, knuckles, a lit ridge. */
function bone(p, x, y, ang, len, wd, a = 1) {
  const dx = (cos(ang) * len) / 2, dy = (sin(ang) * len) / 2, k = wd * 0.75;
  p.beam(x - dx, y - dy, x + dx, y + dy, wd + 2, INK, a);
  p.circle(x - dx, y - dy, k + 1, INK, a);
  p.circle(x + dx, y + dy, k + 1, INK, a);
  p.beam(x - dx, y - dy, x + dx, y + dy, wd, (u, v) => (v > 0.5 ? BONE[3] : BONE[4]), a);
  p.circle(x - dx, y - dy, k, BONE[4], a);
  p.circle(x + dx, y + dy, k, BONE[3], a);
  if (a > 0.6) p.px(x - dx * 0.3 - 0.5, y - dy * 0.3 - 0.8, BONE[5]);
}

/**
 * A length of briar thrown loose: from (x, y) heading th, n steps long, curling by curl rad a step. Wine stem, the kit's
 * pink where the sky lights it, hooked thorns with cream tips.
 */
function briar(p, x, y, th, n, curl, a = 1) {
  let px = x, py = y, an = th;
  for (let k = 0; k < n; k++) {
    const nx = px + cos(an) * 1.5, ny = py + sin(an) * 1.5;
    if (k % 4 === 1 && k < n - 1) {
      const s = k % 8 === 1 ? 1 : -1, tx = px - sin(an) * 3 * s + cos(an), ty = py + cos(an) * 3 * s + sin(an);
      p.line(px, py, tx, ty, W[8], a);
      p.dot(tx, ty, W[10], a);
    }
    p.line(px, py + 1, nx, ny + 1, k < n - 2 ? W[4] : W[6], a);
    p.line(px, py, nx, ny, k % 5 === 2 ? W[9] : W[7], a);
    px = nx;
    py = ny;
    an += curl * (1 - (0.5 * k) / n);
  }
  p.dot(px, py, W[9], a);
}

/** Steam off something wet: a soft puff, densest at its heart, lit from above. */
function puff(p, x, y, r, c, a) {
  if (a <= 0.01) return;
  p.disc(x, y, r, c, (d) => a * (1 - d * d));
  p.disc(x - r * 0.22, y - r * 0.3, r * 0.5, W[10], (d) => a * 0.45 * (1 - d));
}

/** Keeps what a particle system draws inside its canvas: whatever strays past the box is let go. */
function keep(ps, x0, y0, x1, y1) {
  for (let i = ps.list.length - 1; i >= 0; i--) {
    const q = ps.list[i];
    if (q.x < x0 || q.x > x1 || q.y < y0 || q.y > y1) ps.list.splice(i, 1);
  }
}

/**
 * The thicket it bursts into, B px of reach (maw.ts BIG, SMALL): the dome that wounds, for its first three frames (maw.ts
 * BLAST, 0.2 s at 14 fps). Gore fills it to its rim, ink-edged so it parts from the sand, and its briars spring out of the
 * heart of it like the spokes of a burr, hooked thorns all along them, cream at the tips just past the rim. It is hottest
 * as it opens, then darkens; on the fourth frame it has slumped (spent), the spokes fallen in and the dome a ghost.
 */
function thicket(p, B, f) {
  const Rr = B + 1.5, nS = B > 36 ? 13 : 9;
  const spokes = [];
  for (let i = 0; i < nS; i++) spokes.push(-PI + 0.16 + ((PI - 0.32) * (i + 0.5 * rand(i, B, 61))) / (nS - 0.5));
  if (f >= 3) {
    // Spent: the gore has sunk into the sand; the spokes have slumped outward, broken, and the rim is a ghost.
    for (let i = 0; i <= 64; i++) if (i % 4 < 2) p.dot(cos(-PI + (PI * i) / 64) * Rr, min(-1, sin(-PI + (PI * i) / 64) * Rr), W[5], 0.35);
    for (const [i, a] of spokes.entries()) {
      const L = Rr * (0.45 + 0.2 * rand(i, B, 62)), sl = a < -PI / 2 ? -0.5 : 0.5;
      p.line(0, -1, cos(a + sl) * L, min(-1, sin(a + sl) * L * 0.5), W[4], 0.7);
      p.px(cos(a + sl) * L, min(-1, sin(a + sl) * L * 0.5), W[6]);
    }
    return;
  }
  // The gore: a lumpy dome, never inside the reach, hot at its heart as it opens and darkening; a skin of it near the rim.
  const lump = (a) => 1 + 0.04 * (1 + sin(9 * a + f * 1.7)) + 0.03 * (1 + sin(4 * a + 0.6));
  const ramp3 = [
    [10, 9, 7, 6],
    [8, 6, 5, 4],
    [6, 5, 4, 3],
  ][f];
  p.shade(-Rr * 1.12 - 1, -Rr * 1.12 - 1, Rr * 1.12 + 1, 0, (x, y) => {
    const dx = x + 0.5, dy = y + 0.5, a = atan2(dy, dx), d = hypot(dx, dy) / (Rr * lump(a));
    if (d > 1) return;
    if (d > 1 - 1.4 / Rr) return INK;
    if (d > 0.9 && d < 0.95) return W[f < 2 ? 8 : 6];
    const n = noise2(dx * 0.15 + f * 3.1, dy * 0.15 + 2.3, 7);
    // Torn here and there, so it reads as a spray and not a lid; never more than a fifth of it.
    if (d > 0.3 && d < 0.88 && n < -0.62 + 0.08 * f) return;
    const i = d < 0.3 ? 0 : d < 0.55 ? 1 : d < 0.8 ? 2 : 3;
    return W[clamp(ramp3[i] + (n > 0.4 ? 1 : n < -0.35 ? -1 : 0), 2, 10)];
  });
  // The briars, springing out of its heart: dark-backed stems, hooked thorns along them, cream tips past the rim.
  for (const [i, a] of spokes.entries()) {
    const L = Rr + 2 + 3 * rand(i, B, 63) - f, ca = cos(a), sa = sin(a), bend = (rand(i, B, 64) - 0.5) * 0.16;
    const pts = [];
    for (let r = 3; r <= L; r += 1) {
      const an = a + bend * (r / L);
      pts.push([cos(an) * r, -2 + sin(an) * r]);
    }
    for (const [x, y] of pts) if (y < -0.5) p.px(x + 0.6, y + 0.7, W[1]);
    for (const [j, [x, y]] of pts.entries()) if (y < -0.5) {
      p.px(x, y, j > pts.length - 3 ? W[10] : f < 2 ? W[8] : W[7]);
      // Thick at the root.
      if (j < pts.length * 0.45) p.px(x - 0.7 * sa, y + 0.7 * ca, f < 2 ? W[7] : W[6]);
    }
    for (let j = 4; j < pts.length - 2; j += 4) {
      const [x, y] = pts[j], s = j % 8 ? 1 : -1, tx = x - sa * 2.4 * s + ca * 1.2, ty = y + ca * 2.4 * s + sa * 1.2;
      if (ty > -0.5) continue;
      p.line(x, y, tx, ty, f < 2 ? W[9] : W[8]);
      p.px(tx, ty, W[10]);
    }
  }
  if (f === 0) {
    p.circle(0, -B * 0.25, B * 0.22, W[10]);
    p.circle(0, -B * 0.25, B * 0.12, WHITE);
    flare(p, 0, -B * 0.35, B * 0.6, 0.55, [W[7], W[9], W[10]]);
  }
  p.glow(0, -B * 0.45, B * 0.85, W[7], f === 0 ? 0.4 : 0.22);
}

/**
 * It bursts: B px of reach (maw.ts BIG, SMALL), on a w x h canvas with its pivot where it burst. First the thicket
 * (above); and under it and after it, what it held flies out: bile in gobs and strings, clots, snapped thorns, bones,
 * lengths of briar uncurling and twitching, steam off the wet of it. All of it sized to B.
 */
function bursting(id, RB, frames, size, origin) {
  const k = RB / 46, ox = origin[0], oy = origin[1], bw = size[0] - ox, bh = size[1] - oy;
  return {
    id, size, origin, fps: 14, frames, seed: 9, light: 0.6,
    create(o) {
      const R = new Rng(o.seed), ground = () => 0;
      const ps = new Particles({ rng: R, ground, sparks: [W[10], W[9], W[7], W[5]], haze: W[7] });
      const clots = new Bits({ ground }), bones = new Bits({ ground }), lights = new Lights();
      const C = -19 * k;
      lights.add(0, C, 40 * k, W[8], 0.95, 0.55);
      lights.add(0, C, 16 * k, W[10], 0.5, 0.1);
      lights.add(0, -2, 22 * k, W[7], 0.5, 0.6);
      // Clots of it and snapped thorns.
      for (let i = 0; i < round(9 * k + 2); i++) {
        const a = R.range(-PI * 0.95, -PI * 0.05), sp = R.range(70, 170) * k;
        clots.add({ kind: B.CHUNK, x: cos(a) * 10 * k, y: C + sin(a) * 10 * k, vx: cos(a) * sp, vy: sin(a) * sp - 50 * k, g: 0.9, drag: 0.9, bounce: 0.25, life: R.range(0.5, 0.75), a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(1.2, 2.4), ramp: ['#0d040b', '#38162d', '#73223f', '#c63857', '#fa5374'] });
      }
      for (let i = 0; i < round(9 * k + 2); i++) {
        const a = R.range(-PI, 0), sp = R.range(110, 200) * k;
        clots.add({ kind: B.SHARD, x: cos(a) * 14 * k, y: C + sin(a) * 14 * k, vx: cos(a) * sp, vy: sin(a) * sp - 30 * k, g: 0.7, drag: 1.4, life: R.range(0.4, 0.7), a, va: R.range(-10, 10), s: R.range(2, 4), c: R.pick(['#fff1bb', '#ffc39c', '#fa5374']) });
      }
      // What it held: bones, thrown up and tumbling.
      for (let i = 0; i < round(6 * k); i++) {
        const a = -PI / 2 + R.range(-1.1, 1.1), sp = R.range(90, 190) * k;
        bones.add({ kind: B.CHUNK, x: cos(a) * 8 * k, y: C + sin(a) * 8 * k, vx: cos(a) * sp, vy: sin(a) * sp - 60 * k, g: 0.85, drag: 0.7, bounce: 0.3, life: 0.9, a: R.range(0, TAU), va: R.range(-16, 16), s: R.range(5, 10) * (0.5 + 0.5 * k), w: R.range(1.2, 2) });
      }
      // The briars: lengths of them flung off, uncurling and twitching.
      const whips = [];
      for (let i = 0; i < 6; i++) {
        const a = -PI / 2 + (i - 2.5) * 0.52 + R.range(-0.15, 0.15), sp = R.range(80, 150) * k;
        whips.push({ x: cos(a) * 17 * k, y: C + sin(a) * 17 * k, vx: cos(a) * sp, vy: sin(a) * sp - 30 * k, th: a + (i % 2 ? 1.3 : -1.3), curl: (i % 2 ? -1 : 1) * R.range(0.24, 0.34), n: round(R.int(9, 14) * (0.4 + 0.6 * k)), ph: R.range(0, TAU), va: R.range(-5, 5) });
      }
      // Bile: gobs that arc and splat, a spray of it, a mist.
      const gobs = [], splats = [];
      for (let i = 0; i < round(14 * k); i++) {
        const a = R.range(-PI * 0.97, -PI * 0.03), sp = R.range(70, 200) * k;
        gobs.push({ x: cos(a) * 9 * k, y: C + sin(a) * 9 * k, vx: cos(a) * sp, vy: sin(a) * sp - 40 * k, r: R.range(0.9, 2.3) });
      }
      for (let i = 0; i < round(22 * k); i++) {
        const a = R.range(-PI * 1.05, 0.05), sp = R.range(60, 160) * k;
        ps.spawn(P.MOTE, cos(a) * 12 * k, C + sin(a) * 12 * k, cos(a) * sp, sin(a) * sp, R.range(0.16, 0.34), R.pick([W[5], W[6], W[7], W[8], W[9]]), R.range(0.6, 1.1));
      }
      for (let i = 0; i < round(18 * k); i++) {
        const a = R.range(-PI * 1.1, 0.1), sp = R.range(90, 150) * k;
        ps.spawn(P.SPARK, cos(a) * 8 * k, C + sin(a) * 8 * k, cos(a) * sp, sin(a) * sp - 30 * k, R.range(0.2, 0.5));
      }
      const steam = [];
      for (let i = 0; i < round(11 * k); i++) {
        const life = R.range(0.45, 0.75);
        steam.push({ x: R.range(-13, 13) * k, y: C + R.range(-8, 10) * k, vx: R.range(-70, 70) * k, vy: R.range(-90, -20) * k, r: R.range(3.5, 6.5) * (0.5 + 0.5 * k), life, max: life, c: R.pick([W[8], W[7], PALE[1]]) });
      }
      for (let i = 0; i < 8; i++) {
        const s = R.sign();
        ps.spawn(P.DUST, s * R.range(2, 14) * k, -R.range(1, 3), s * R.range(60, 150) * k, -R.range(4, 16), R.range(0.35, 0.6), R.pick([W[4], W[5], PALE[0]]), R.range(2.5, 4.5) * k);
      }
      // Fall at a pace that keeps their arcs in proportion to B.
      const G = (n) => n * k;
      let t = 0;
      return {
        update(dt) {
          t += dt;
          for (const g of gobs) {
            if (g.done) continue;
            g.vy += G(780) * dt;
            g.vx -= g.vx * 1.6 * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
            if (g.y >= 0) {
              g.done = true;
              splats.push({ x: g.x, w: 1.5 + g.r * 1.6, t });
            }
          }
          for (const w of whips) {
            w.vy += G(520) * dt;
            w.vx -= w.vx * 2.4 * dt;
            w.vy -= w.vy * 2.4 * dt;
            w.x += w.vx * dt;
            w.y = min(-1, w.y + w.vy * dt);
            w.th += w.va * dt;
          }
          for (const q of steam) {
            q.life -= dt;
            q.vx -= q.vx * 3.5 * dt;
            q.vy -= (q.vy + 14 * k) * 3 * dt;
            q.x += q.vx * dt;
            q.y += q.vy * dt;
          }
          ps.update(dt);
          keep(ps, -ox + 10, -oy + 12, bw - 10, bh - 6);
          clots.update(dt);
          bones.update(dt);
          lights.update(dt);
        },
        draw(p) {
          const f = round(t * 14);
          // The ring it throws along the sand, the far half behind everything.
          const kr = t / 0.36;
          const floorRing = (near) => {
            if (kr < 1) band(p, 0, 1, (RB + 4) * ease.outCubic(kr), 0.17, max(1, 3.2 * (1 - kr)), 1.15 - kr, [W[3], W[5], W[7], W[10]], (g) => sin(g) >= 0 === near);
          };
          floorRing(false);
          ps.draw(p, 'back');
          thicket(p, RB, f);
          for (const q of steam) {
            if (q.life <= 0 || t < 0.05) continue;
            const kq = q.life / q.max;
            puff(p, q.x, q.y, q.r * (0.7 + (1 - kq) * 1.1), q.c, 0.5 * Math.pow(kq, 1.2));
          }
          // Where the gobs landed: wet dashes with a glint.
          for (const s of splats) {
            const w = s.w * min(1, (t - s.t) / 0.06 + 0.4);
            if (abs(s.x) > ox - 6) continue;
            p.line(s.x - w, 0, s.x + w, 0, W[5]);
            p.line(s.x - w * 0.5, 1, s.x + w * 0.5, 1, W[3]);
            p.px(s.x, 0, W[9]);
          }
          for (const w of whips) {
            if (abs(w.x) > ox - 24 * k || w.y < -oy + 26 * k) continue;
            // It uncurls as it flies and twitches as it dies.
            const loose = min(1, t / 0.35);
            briar(p, w.x, w.y, w.th + sin(t * 34 + w.ph) * 0.35 * (0.4 + loose), w.n, w.curl * (1.25 - 0.8 * loose), t > 0.48 ? 1 - (t - 0.48) / 0.18 : 1);
          }
          for (const b of clots.list) if (abs(b.x) > ox - 6 || b.y < -oy + 8) b.life = 0;
          clots.draw(p);
          for (const b of bones.list) {
            if (abs(b.x) > ox - 12 || b.y < -oy + 16) continue;
            bone(p, b.x, min(b.y, -1.5), b.rest ? round(b.a / PI) * PI : b.a, b.s, b.w, min(1, b.life / 0.3));
          }
          for (const g of gobs) {
            if (g.done || abs(g.x) > ox - 6 || g.y < -oy + 8) continue;
            const sp = hypot(g.vx, g.vy) || 1, L = 2 + g.r * 2.2;
            p.line(g.x - (g.vx / sp) * L, g.y - (g.vy / sp) * L, g.x, g.y, W[5]);
            p.circle(g.x, g.y, g.r, W[7]);
            if (g.r > 1.4) p.px(g.x + 0.6, g.y + 0.7, W[5]);
            p.px(g.x - 0.5, g.y - 0.6, W[10]);
            p.glow(g.x, g.y, 4 + g.r, W[8], 0.3);
          }
          ps.draw(p, 'front');
          floorRing(true);
          lights.draw(p);
        },
      };
    },
  };
}

/**
 * Its reach where the lane ends, on the sand from the first moment of the warning (maw.ts draws it beating as the ball
 * comes due): frame 0 the small thicket's (maw.ts SMALL, 28 px), frame 1 the big one's (BIG, 46 px). The dome it will
 * fill, ink-rimmed pink with burr thorns pointing out and a cream crown, a faint veil inside, its foot on the sand.
 */
const REACH = {
  id: 'maw.reach', size: [114, 60], origin: [57, 55], fps: 1, frames: 2, light: 0.4,
  draw(p, t) {
    const B = [28, 46][round(t)];
    // A faint veil of the dome, with the gore's tone, so its whole shape reads, not just its rim.
    for (let y = -B; y < 0; y++)
      for (let x = -B; x < B; x++) {
        const d = hypot(x + 0.5, y + 0.5);
        if (d < B - 2) p.blend(x, y, W[6], 0.1 + 0.08 * (d / B));
      }
    // Its rim: ink, two of the Maw's pink, ink; the crown (where a hop would have to clear) lit cream.
    p.shade(-B - 2, -B - 2, B + 2, 0, (x, y) => {
      const d = hypot(x + 0.5, y + 0.5), a = atan2(y + 0.5, x + 0.5);
      if (d > B + 1.2 || d < B - 2.2) return;
      if (d > B + 0.2 || d < B - 1.6) return INK;
      return a < -1.3 && a > -1.84 ? W[10] : a < -1.0 && a > -2.14 ? W[9] : W[7];
    });
    // Burr thorns pointing out of it, the briars it will spring.
    const n = B > 36 ? 11 : 7;
    for (let i = 0; i < n; i++) {
      const a = -PI + (PI * (i + 0.5)) / n, ca = cos(a), sa = sin(a), L = B + (B > 36 ? 5 : 4);
      p.line(ca * (B + 1), sa * (B + 1), ca * L, sa * L, W[6]);
      p.px(ca * (L + 0.6), sa * (L + 0.6), W[10]);
    }
    // Its foot on the sand, solid, with an ink edge under it.
    for (let x = -B - 1; x <= B + 1; x++) {
      p.px(x, 1, INK);
      p.px(x, 0, abs(x) > B - 3 ? W[9] : W[6]);
    }
    p.glow(0, -B + 1, 9, W[8], 0.45);
    p.glow(0, -B * 0.45, B * 0.6, W[7], 0.1);
  },
};


export const ANIMS = [
  // Sizes as maw.ts SIZES: 36 is the last that can be hopped.
  rolling(16, 4),
  rolling(22, 4),
  rolling(29, 5),
  rolling(36, 5),
  rolling(42, 5),
  rolling(48, 5),

  // The lump that climbs the Maw's throat over its warning, shoving its throat-eye aside: frames as it swells.
  {
    id: 'maw.throat', size: [36, 40], origin: [18, 17], fps: 8, frames: 4, light: 0.6,
    draw(p, t) {
      const f = round(t * 8), r = [3.5, 5, 6.5, 8][f];
      // Throat flesh stretched taut round it, glistening.
      p.ring(0, 0, r + 3, 2.2, (v, a) => (v > 0.6 && sin(a) < -0.2 ? W[7] : v > 0.3 ? W[5] : W[3]));
      p.ring(0, 0, r + 3.8, 0.9, INK);
      // Veins pulled tight across the flesh.
      for (let k = 0; k < 5; k++) {
        const a = -2.6 + k * 0.9 + f * 0.13;
        p.line(cos(a) * (r + 1), sin(a) * (r + 1), cos(a + 0.2) * (r + 3.4), sin(a + 0.2) * (r + 3.4), W[4]);
      }
      p.shade(-r, -r, r, r, (x, y) => {
        const d = hypot(x, y);
        if (d > r) return;
        if (d > r - 1) return INK;
        // A cream-coral rim light on the upper left, so the lump stands off the Maw's dark throat.
        const an = atan2(y, x);
        if (d > r - 2 && an < -1.0 && an > -2.9) return an < -1.6 && an > -2.4 ? W[9] : W[8];
        const lam = (LX * x) / r + (LY * y) / r + LZ * sqrt(max(0, 1 - (d / r) ** 2));
        return W[clamp(round(2.2 + lam * 2.6 + noise2(x * 0.5 + 3, y * 0.5 + 1, 4) * 0.8), 1, 7)];
      });
      p.px(-r * 0.45, -r * 0.62, W[10]);
      p.px(-r * 0.45 + 1, -r * 0.62, W[10]);
      // What it is made of shows through the slime: hair, a tooth, a thorn.
      for (let k = 0; k < 2 + f; k++) {
        const a = rand(k, 3) * TAU, q = rand(k, 4) * r * 0.7;
        p.px(cos(a) * q, sin(a) * q, k % 2 ? HAIR[0] : BONE[4]);
      }
      if (f > 1) {
        p.line(r * 0.2, -r * 0.1, r * 0.55, r * 0.35, BONE[4]);
        p.px(-r * 0.3, r * 0.4, W[8]);
      }
      p.px(-r * 0.4, -r * 0.5, WHITE);
      if (f > 1) p.px(-r * 0.4 + 1, -r * 0.5, W[10]);
      // Bile drools from under it, longer as it comes.
      for (const [x0, n] of [[-1.5, 3 + f * 2], [2, 2 + f]]) {
        p.line(x0, r + 2, x0, r + 2 + n, W[8]);
        p.px(x0, r + 2 + n, W[10]);
      }
      p.glow(0, 0, r + 6, W[7], 0.14 + 0.09 * f);
      p.glow(0, 0, r + 2, W[10], 0.05 * f);
    },
  },

  // The teeth snap and it is spat out: a cream flash, strings of bile that stretch and part, gobs flung down and away.
  {
    id: 'maw.spit', size: [72, 60], origin: [18, 22], fps: 20, frames: 4, seed: 3, light: 0.6,
    create(o) {
      const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [W[10], W[9], W[7], W[5]], haze: W[7] }), lights = new Lights();
      lights.add(4, 1, 17, W[9], 0.85, 0.2);
      lights.add(4, 1, 9, W[10], 0.8, 0.08);
      const gobs = [];
      for (let i = 0; i < 9; i++) {
        const a = R.range(-0.55, 0.95), sp = R.range(70, 190);
        gobs.push({ x: R.range(0, 4), y: R.range(-2, 3), vx: cos(a) * sp, vy: sin(a) * sp, r: R.range(0.7, 1.9), string: i < 4 });
      }
      for (let i = 0; i < 14; i++) {
        const a = R.range(-0.5, 1.0), sp = R.range(60, 150);
        ps.spawn(P.MOTE, R.range(0, 4), R.range(-2, 3), cos(a) * sp, sin(a) * sp, R.range(0.1, 0.22), R.pick([W[6], W[7], W[8], W[5]]), R.range(0.5, 0.9));
      }
      for (let i = 0; i < 7; i++) {
        const a = R.range(-0.7, 0.8), sp = R.range(90, 170);
        ps.spawn(P.SPARK, 2, 0, cos(a) * sp, sin(a) * sp, R.range(0.08, 0.17));
      }
      const mist = [];
      for (let i = 0; i < 5; i++) mist.push({ a: R.range(-0.5, 0.7), d: R.range(10, 26), r: R.range(2.5, 4.5) });
      let t = 0;
      return {
        update(dt) {
          t += dt;
          for (const g of gobs) {
            g.vy += 520 * dt;
            g.vx -= g.vx * 2.2 * dt;
            g.x += g.vx * dt;
            g.y += g.vy * dt;
          }
          ps.update(dt);
          keep(ps, -10, -14, 44, 30);
          lights.update(dt);
        },
        draw(p) {
          for (const m of mist) {
            const e = 1 - Math.exp(-t * 14);
            puff(p, 3 + cos(m.a) * m.d * e, sin(m.a) * m.d * e - t * 12, m.r * (0.6 + e), W[8], 0.42 * (1 - t / 0.2));
          }
          // Strings of bile from the lip to the gobs, thinning until they part.
          for (const g of gobs) {
            if (!g.string || t > 0.13) continue;
            const part = t / 0.13;
            p.line(1, 0, g.x, g.y, (u) => (u > 0.8 ? W[9] : W[7]), (u) => (abs(u - 0.5) < part * 0.5 ? 0 : 1));
          }
          for (const g of gobs) {
            if (g.x > 46 || g.y > 30) continue;
            const sp = hypot(g.vx, g.vy) || 1;
            p.line(g.x - (g.vx / sp) * (2 + g.r * 2), g.y - (g.vy / sp) * (2 + g.r * 2), g.x, g.y, W[5]);
            p.circle(g.x, g.y, g.r, W[7]);
            p.px(g.x - 0.5, g.y - 0.6, W[10]);
            p.glow(g.x, g.y, 4, W[8], 0.3);
          }
          if (t < 0.03) {
            p.circle(3, 0, 7, W[7]);
            p.circle(3, 0, 5.4, W[9]);
            p.circle(3, 0, 3.8, W[10]);
            p.circle(3, 0, 2, WHITE);
            sparkle(p, 3, 0, 10, W[10], W[8], 0.5);
          } else if (t < 0.08) {
            p.ring(3, 0, 9.5, 1.3, W[9]);
            p.circle(3, 0, 2.5, W[10]);
          } else if (t < 0.13) p.ring(3, 0, 12, 1, W[8], 0.5);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // How big it will be when it gets here, its own outline on the sand: frame f is 12 + 6 f px across. While it can still
  // be hopped (to 36 px, maw.ts HOP): a wet pale membrane that sags and drips, its crown cream where the hop must clear.
  // Once it cannot: the Maw's pink in a thick ink-rimmed ring bristling with long thorns, no cream at all.
  {
    id: 'maw.hoop', size: [66, 66], origin: [33, 60], fps: 6, frames: 7, light: 0.5,
    draw(p, t) {
      const f = round(t * 6), H = 12 + f * 6, red = H > 36, r = H / 2, cy = -r;
      if (!red) {
        // Its lane, dotted along the sand.
        for (let x = -20; x < 20; x++) if ((x & 3) < 2) p.px(x, 0, abs(x) < r ? PALE[2] : PALE[1]);
        // The membrane: it wobbles like a skin of spit, three lobes, sagging a little lower down.
        const rw = (a) => r - 0.5 + 0.6 * sin(3 * a + 0.9 + f) + (sin(a) > 0 ? 0.3 * sin(a) : 0);
        p.shade(-r - 3, -H - 3, r + 3, 0, (x, y) => {
          const dy = y - cy, d = hypot(x, dy), a = atan2(dy, x), e = d - rw(a), top = sin(a) < -0.6;
          if (y > -0.8) return;
          // Under the crown a dark wet line, so the cream reads on light sand as well as dark.
          if (top && e > 0.7 && e <= 1.7) return W[5];
          // The lower sides are torn here and there, where the skin has thinned.
          const torn = sin(a) > 0.45 && noise2(a * 3.1 + f, 1.7, 3) < 0.2;
          // Inside the skin a wet dark line, so it has thickness, like a blister's wall.
          if (!top && !torn && e < -0.7 && e >= -1.7) return W[4];
          if (abs(e) > 0.7 || torn) return;
          if (top) return sin(a) < -0.94 ? W[10] : PALE[3];
          return sin(a) < 0.2 ? PALE[2] : PALE[1];
        });
        // Capillaries feeding in from the rim.
        for (const a of [-0.35, PI + 0.35, 0.15 + f * 0.4]) {
          const r0 = rw(a) - 0.5;
          if (r < 9) break;
          p.line(cos(a) * r0, cy + sin(a) * r0, cos(a + 0.18) * (r0 - 3), cy + sin(a + 0.18) * (r0 - 3), W[4]);
        }
        // Drips of the Maw's spit hang off its lower half.
        for (const [a, n] of [[0.4, 2 + (f % 2)], [PI - 0.55, 3], [PI * 0.5 + 0.9, 2]]) {
          const x = cos(a) * rw(a), y = cy + sin(a) * rw(a);
          const m = min(n, floor(-y - 2));
          if (m < 1) continue;
          p.line(x, y + 1, x, y + m, W[7]);
          p.px(x, y + m + 1, W[9]);
        }
        p.px(0, -H, WHITE);
        p.glow(0, -H + 1, 6, W[8], 0.35);
        return;
      }
      // Its lane, solid.
      for (let x = -20; x < 20; x++) {
        p.px(x, 1, INK);
        p.px(x, 0, abs(x) < r ? W[7] : W[6]);
      }
      // Long thorns on it: this one cannot be hopped.
      for (let k = 0; k < 7; k++) {
        const a = -PI / 2 + (k - 3) * 0.6, ca = cos(a), sa = sin(a);
        const b1 = [cos(a - 0.12) * r, cy + sin(a - 0.12) * r], b2 = [cos(a + 0.12) * r, cy + sin(a + 0.12) * r], tip = [ca * (r + 6), cy + sa * (r + 6)];
        if (tip[1] > -1) continue;
        p.poly([[b1[0] - ca, b1[1] - sa], [tip[0] + ca * 1.4, tip[1] + sa * 1.4], [b2[0] - ca, b2[1] - sa]], INK);
        p.poly([b1, tip, b2], W[5]);
        p.line((b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2, tip[0], tip[1], W[7]);
        p.px(tip[0], tip[1], W[8]);
      }
      // A faint veil of where it will be.
      for (let y = -H; y < 0; y++)
        for (let x = -r; x < r; x++) if (hypot(x + 0.5, y + 0.5 - cy) < r - 2.8) p.blend(x, y, W[6], 0.12);
      // The ring: ink, two pixels of the Maw's pink (coral where the sky lights it), ink.
      p.shade(-r - 2, -H - 2, r + 2, 0, (x, y) => {
        const d = hypot(x, y - cy), a = atan2(y - cy, x);
        if (d > r + 1.2) return;
        if (d > r + 0.2 || (d < r - 1.8 && d > r - 2.8)) return INK;
        if (d >= r - 1.8) return a < -1.5 && a > -2.5 ? W[8] : W[7];
      });
      p.glow(0, -H + 1, 9, W[7], 0.5);
      p.glow(0, cy, r + 3, W[7], 0.12);
    },
  },

  // Where it rolled: a slick of bile and spit, glistening with beads; then dulling as it dries; then dark crusted flecks.
  // A stage a second (maw.ts DRY).
  {
    id: 'maw.stain', size: [42, 6], origin: [21, 3], fps: 1, frames: 3, light: 0.35,
    draw(p, t) {
      const f = round(t);
      for (let x = -20; x <= 20; x++) {
        const e = abs(x) / 20, n = rand(x + 40, 7), w = noise2(x * 0.18, 2.5, 5);
        // The slick's edge wanders: thicker where it pooled.
        const th = w > 0.55 ? 2 : w > 0.3 ? 1 : 0;
        if (f === 0) {
          // Fresh: three pixels deep, an ink underside, the wet body, a bright wet top; thicker where it pooled.
          p.dot(x, 1, INK, 1.2 - e * 0.6);
          p.dot(x, 0, n < 0.2 ? W[6] : W[5], 1.3 - e);
          p.dot(x, -1, n < 0.3 ? W[8] : W[7], 1.1 - e);
          if (th > 1) p.dot(x, 2, W[2], 0.9 - e);
          if (th > 0 && e < 0.8) p.dot(x, -2, W[6], 0.9 - e);
          // Beads of wet catch the light.
          if (n > 0.84 && e < 0.85) { p.px(x, -2, W[10]); p.px(x, -1, W[9]); p.light(x, -1, W[9], 0.35); }
        } else if (f === 1) {
          p.dot(x, 1, INK, 0.6 - e * 0.5);
          p.dot(x, 0, n < 0.5 ? W[3] : W[4], 0.95 - e);
          if (th > 1) p.dot(x, -1, W[2], 0.8 - e);
          if (n > 0.92 && e < 0.7) p.px(x, 0, W[7]);
        } else if (n < 0.45) p.dot(x, 0, n < 0.12 ? W[3] : W[2], 0.85 - e);
      }
    },
  },

  bursting('maw.burst', 46, 8, [128, 118], [64, 92]),
  bursting('maw.pop', 28, 5, [84, 76], [42, 58]),
  REACH,

  // What it was made of, steaming in a slick of bile: a skull whose jaw still works, a pair of boots, ribs, a femur,
  // matted hair, an eye that still looks about, and a length of briar that will not lie still.
  {
    id: 'maw.remains', size: [88, 56], origin: [44, 40], fps: 5, frames: 3, loop: true, light: 0.45,
    draw(p, t) {
      const f = round(t * 5) % 3;
      // The slick: an ink lip under it so it parts from the sand, then the wet of it in the Maw's reds, brighter at its
      // heart, and wet glints that wander.
      p.ellipse(0, 2.2, 39.5, 5.2, INK);
      p.ellipse(0, 1.6, 38, 4.5, (d, a) => (d > 0.84 ? (sin(a) > 0 ? W[3] : W[4]) : d > 0.45 ? W[5] : W[6]));
      for (let x = -34; x <= 34; x++) {
        if (rand(x + 40, 2) < 0.18) p.px(x, 1, W[7]);
        if (rand(x + 40, 5 + f) < 0.07) p.px(x, 3, W[8]);
      }
      p.line(-27, 4, -8, 5, W[4]);
      p.line(9, 5, 26, 4, W[4]);
      for (const [x, y] of [[-30, 2], [-17, 1], [5, 3], [23, 1], [32, 2]]) {
        p.px(x + (f === 1 ? 1 : 0), y, W[10]);
        p.light(x + (f === 1 ? 1 : 0), y, W[9], 0.4);
      }
      // Hair, matted flat in the wet, and one lock that twitches.
      for (let k = 0; k < 11; k++) {
        const x0 = -29 + k * 2.1, x1 = x0 + 4 + rand(k, 3) * 5;
        p.line(x0, 0, x1, -1 - rand(k, 4) * 2.4, k % 3 ? HAIR[1] : HAIR[3]);
      }
      p.line(-29, -1, -33 + (f === 1 ? 2 : 0), -5 - f, HAIR[3]);
      p.px(-33 + (f === 1 ? 2 : 0), -6 - f, HAIR[2]);
      // Ribs, standing out of it like a little cage.
      for (let k = 0; k < 4; k++) {
        const x = 14 + k * 3.4, hgt = 7 - abs(k - 1.5) * 1.2;
        for (let u = 0; u <= 1; u += 0.1) {
          const xx = x + sin(u * 2.6) * 2.4, yy = -u * hgt;
          p.px(xx + 1, yy, INK);
          p.px(xx, yy, u > 0.7 ? BONE[5] : k % 2 ? BONE[3] : BONE[4]);
        }
      }
      p.line(13, 0, 26, 0, BONE[2]);
      // A femur across the front.
      bone(p, -15, -1.5, -0.12, 13, 1.8);
      // The boots: one standing, slumped; one on its side.
      stamp(p, BOOT, { o: INK, L: LEATHER[2], l: LEATHER[4], d: LEATHER[1] }, 7, -6, 0.12);
      stamp(p, BOOT, { o: INK, L: LEATHER[2], l: LEATHER[3], d: LEATHER[1] }, -24, -5, -PI / 2 - 0.15);
      p.px(5, -10, W[6]);
      p.px(6, -10, W[4]);
      // The skull, lolling, its jaw still going.
      const jaw = f === 1 ? 1 : 0;
      p.line(-8, -3 + jaw, -3, -2 + jaw, INK);
      p.line(-8, -4 + jaw, -3, -3 + jaw, BONE[3]);
      p.px(-6, -3 + jaw, BONE[5]);
      p.px(-4, -2 + jaw, BONE[5]);
      stamp(p, SKULL, { o: INK, b: BONE[4], i: BONE[5], s: W[1], t: BONE[3] }, -5, -8 + (f === 2 ? -1 : 0), 0.3);
      p.light(-6, -9, W[8], f === 2 ? 0.5 : 0.2);
      // An eye, loose in the wet, still looking about.
      p.circle(0.5, -1.5, 2.6, INK);
      p.circle(0.5, -1.5, 1.7, BONE[5]);
      p.px(-0.5 + f, -2, W[8]);
      p.px(-0.5 + f, -1, INK);
      p.px(-1, -3, WHITE);
      p.line(1, 0, 4, 1, W[6]);
      // A length of briar that will not lie still.
      briar(p, 26, -1, -1.9 + (f - 1) * 0.3, 7, 0.34 - f * 0.12);
      briar(p, -11, -1, -1.2 - (f === 2 ? 0.25 : 0), 4, -0.3);
      // Steam, coming off it in threads.
      for (let k = 0; k < 5; k++) {
        const q = (k * 0.37 + f / 3) % 1, x = -22 + k * 11 + sin(q * 5 + k * 2) * 2.5, y = -7 - q * 17;
        puff(p, x, y, 2 + q * 3, k % 2 ? W[8] : PALE[1], 0.42 * (1 - q) * (1 - q));
        puff(p, x + 1.5, y + 4, 1.5 + q * 1.6, W[7], 0.3 * (1 - q));
      }
      p.glow(-12, -2, 15, W[7], 0.16);
      p.glow(12, -2, 15, W[7], 0.16);
      p.glow(-5, -5, 9, W[10], 0.12);
    },
  },
];
