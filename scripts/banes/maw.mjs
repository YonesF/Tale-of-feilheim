// The Briar Maw's bane (T-165): "Leftovers, rolled in thorns", drawn from scratch on PixelFX core.
// A ball of what it could not digest (matted hair, bones, a skull, somebody's boot, an eye that still blinks) bound in
// its own briars. It is retched up in the Maw's throat, spat onto the sand, and rolls, growing, until it bursts.
// Wine to cream like the Maw itself; dark ink rims and cream cores keep it off the Bone Ring's red sand.
import { Particles, Bits, Lights, P, B, Rng, rand, noise2, clamp, smooth, TAU, hex, mix } from '../../../pixelfx/src/core/index.js';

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
  const R = S / 2, cy = -R, mid = S >= 24, big = S >= 40;
  const at = (rho, phi) => [cos(phi + th) * rho * R, cy + sin(phi + th) * rho * R];
  const lump = (phi) => R * (1 + (mid ? 0.05 : 0.03) * sin(3 * phi + 0.7) + (mid ? 0.035 : 0.02) * sin(5 * phi + 2.1));

  // Thorns round its rim: hooked, dark-rimmed, lit along their leading edge, cream at the tip.
  const nT = S < 20 ? 6 : S < 28 ? 8 : S < 36 ? 10 : S < 44 ? 12 : 14;
  for (let i = 0; i < nT; i++) {
    const phi = (i / nT) * TAU + (rand(i, S, 1) - 0.5) * 0.5, ps = phi + th;
    const L = (S < 20 ? 2.2 : S < 36 ? 3.2 : 4.2) + rand(i, S, 2) * (S < 20 ? 1.2 : 2.6), w = (S < 20 ? 0.2 : 0.14) + 0.06 * rand(i, S, 3);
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
  p.glow(0, cy, R + 4 * g, W[7], 0.14 * glow);
  p.glow(-0.4 * R, cy - 0.5 * R, 3 + 2 * g, W[10], 0.25 * glow);
}

/** A ball's roll, one turn of it: the frames turn it evenly; look() picks them by how far it has rolled. */
function rolling(S, frames) {
  const w = S + 20, h = S + 12;
  return {
    id: `maw.ball${S}`, size: [w, h], origin: [w / 2, h - 3], fps: 12, frames, loop: true, light: 0.55,
    draw(p, t) {
      const f = round(t * 12) % frames;
      ball(p, S, (f / frames) * TAU, { blink: f === frames - 1 && S >= 24 });
      // A thread of drool flung off its back as it turns.
      const k = f / frames, R = S / 2;
      const dx = -R * (0.75 + 0.15 * k) - 1, dy = -R * 0.55 + k * R * 0.9;
      if (S >= 24) {
        p.px(dx, dy, W[9]);
        p.px(dx, dy + 1, W[8]);
        if (k < 0.6) p.px(dx + 1, dy - 1, W[7]);
      }
    },
  };
}

export const ANIMS = [
  rolling(16, 4),
  rolling(24, 6),
  rolling(32, 6),
  rolling(40, 8),
  rolling(48, 8),

  // The lump that climbs the Maw's throat over its warning, shoving its throat-eye aside: frames as it swells.
  {
    id: 'maw.throat', size: [28, 30], origin: [14, 13], fps: 8, frames: 4, light: 0.6,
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
        const lam = (LX * x) / r + (LY * y) / r + LZ * sqrt(max(0, 1 - (d / r) ** 2));
        return W[clamp(round(1.6 + lam * 2.4 + noise2(x * 0.5 + 3, y * 0.5 + 1, 4) * 0.8), 1, 6)];
      });
      for (let k = 0; k < 2 + f; k++) {
        const a = rand(k, 3) * TAU, q = rand(k, 4) * r * 0.7;
        p.px(cos(a) * q, sin(a) * q, k % 2 ? HAIR[0] : BONE[4]);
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

  // The teeth snap and it is spat out in a spray of bile: a cream flash, then wine and coral flung down and away.
  {
    id: 'maw.spit', size: [48, 40], origin: [10, 14], fps: 20, frames: 4, seed: 3, light: 0.6,
    create(o) {
      const R = new Rng(o.seed), ps = new Particles({ rng: R, ground: () => 24, sparks: [W[10], W[9], W[8], W[6]] }), lights = new Lights();
      lights.add(4, 2, 22, W[9], 0.8, 0.16);
      for (let i = 0; i < 16; i++) {
        const a = R.range(-0.35, 1.05), sp = R.range(70, 190);
        ps.spawn(P.MOTE, R.range(0, 4), R.range(-2, 3), cos(a) * sp, sin(a) * sp, R.range(0.12, 0.26), R.pick([W[6], W[7], W[8], W[5]]), R.range(0.5, 0.9));
      }
      for (let i = 0; i < 6; i++) {
        const a = R.range(-0.2, 0.9), sp = R.range(110, 230);
        ps.spawn(P.SPARK, 2, 0, cos(a) * sp, sin(a) * sp, R.range(0.08, 0.16));
      }
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); lights.update(dt); },
        draw(p) {
          if (t < 0.03) {
            p.circle(3, 0, 6, W[8]);
            p.circle(3, 0, 4, W[10]);
            p.circle(3, 0, 2, WHITE);
          } else if (t < 0.08) p.ring(3, 0, 8, 1.2, W[9]);
          ps.draw(p);
          lights.draw(p);
        },
      };
    },
  },

  // How tall it will be when it gets here: pale while it can still be hopped, red with a cream core once it cannot.
  {
    id: 'maw.tick', size: [11, 54], origin: [5, 51], fps: 6, frames: 7, light: 0.5,
    draw(p, t) {
      const f = round(t * 6), H = 12 + f * 6, red = H > 34;
      // A notch in the sand.
      p.line(-2, 0, 2, 0, red ? W[1] : PALE[0]);
      p.px(0, 0, red ? W[7] : PALE[2]);
      // The stem: dotted while it can be hopped, solid once not.
      for (let y = -2; y > -H + 1; y--) {
        if (red) {
          p.px(0, y, W[6]);
          p.px(1, y, INK);
        } else if (y % 2 === 0) p.px(0, y, PALE[1]);
      }
      // The cap, at the height of the ball's top.
      if (red) {
        p.line(-3, -H, 3, -H, INK);
        p.line(-3, -H + 1, 3, -H + 1, INK);
        p.line(-3, -H - 1, 3, -H - 1, INK);
        p.line(-2, -H, 2, -H, W[7]);
        p.px(0, -H, W[10]);
        p.px(-2, -H + 1, W[6]);
        p.px(2, -H + 1, W[6]);
        p.glow(0, -H, 6, W[7], 0.4);
      } else {
        p.line(-2, -H, 2, -H, PALE[2]);
        p.px(0, -H, PALE[3]);
        p.px(-2, -H + 1, PALE[1]);
        p.px(2, -H + 1, PALE[1]);
        p.glow(0, -H, 5, PALE[2], 0.25);
      }
    },
  },

  // The wet it smears behind it on the sand, glistening as it goes.
  {
    id: 'maw.sheen', size: [70, 6], origin: [66, 3], fps: 8, frames: 2, loop: true, light: 0.45,
    draw(p, t) {
      const f = round(t * 8) % 2;
      for (let x = -62; x <= 0; x++) {
        const u = -x / 62, k = 1 - u;
        p.dot(x, 1, W[3], k * 1.2);
        p.dot(x, 0, (x + f * 3) % 7 === 0 ? W[9] : W[5], k * 1.1);
        if (u < 0.4 && (x + f * 2) % 5 === 0) p.dot(x, -1, W[8], k);
      }
      for (let i = 0; i < 4; i++) {
        const x = -4 - ((i * 15 + f * 7) % 50);
        p.px(x, 0, W[10]);
        p.light(x, 0, W[9], 0.4);
      }
    },
  },

  // Where it rolled: wet, then drying, then a few dark specks.
  {
    id: 'maw.stain', size: [42, 4], origin: [21, 1], fps: 1.3, frames: 3, light: 0.3,
    draw(p, t) {
      const f = round(t * 1.3);
      for (let x = -20; x <= 20; x++) {
        const e = abs(x) / 20, n = rand(x + 40, 7);
        if (f === 0) {
          p.dot(x, 0, n < 0.12 ? W[8] : W[3], 1.2 - e);
          if (e < 0.6) p.dot(x, 1, W[2], 0.8 - e);
        } else if (f === 1) p.dot(x, 0, n < 0.5 ? W[2] : W[3], 0.95 - e);
        else if (n < 0.4) p.dot(x, 0, W[2], 0.8 - e);
      }
    },
  },

  // It bursts: the briars split, and out come bile, hair, teeth and bone.
  {
    id: 'maw.burst', size: [100, 72], origin: [50, 64], fps: 15, frames: 6, seed: 9, light: 0.6,
    create(o) {
      const R = new Rng(o.seed), floor = () => 0;
      const ps = new Particles({ rng: R, ground: floor, sparks: [W[10], W[9], W[8], W[6]], haze: W[7] });
      const bits = new Bits({ ground: floor }), lights = new Lights();
      const C = -18;
      lights.add(0, C, 46, W[8], 0.9, 0.35);
      lights.add(0, C, 22, W[10], 0.8, 0.1);
      for (let i = 0; i < 14; i++) {
        const a = R.range(-PI * 0.95, -PI * 0.05), sp = R.range(80, 220);
        bits.add({ kind: B.CHUNK, x: cos(a) * 12, y: C + sin(a) * 12, vx: cos(a) * sp, vy: sin(a) * sp - 40, g: 0.9, drag: 0.5, bounce: 0.3, life: 2, a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(1.2, 2.6), ramp: ['#0d040b', '#38162d', '#73223f', '#c63857', '#fa5374'] });
      }
      for (let i = 0; i < 9; i++) {
        const a = R.range(-PI * 0.9, -PI * 0.1), sp = R.range(90, 200);
        bits.add({ kind: B.CHUNK, x: cos(a) * 8, y: C + sin(a) * 8, vx: cos(a) * sp, vy: sin(a) * sp - 60, g: 0.9, drag: 0.4, bounce: 0.35, life: 2, a: R.range(0, TAU), va: R.range(-18, 18), s: R.range(0.9, 1.8), ramp: ['#2b1a1d', '#5c3f3d', '#8b6a5b', '#e8d7ae', '#fffbdd'] });
      }
      for (let i = 0; i < 10; i++) {
        const a = R.range(-PI, 0), sp = R.range(120, 260);
        bits.add({ kind: B.SHARD, x: cos(a) * 14, y: C + sin(a) * 14, vx: cos(a) * sp, vy: sin(a) * sp, g: 0.7, drag: 0.8, life: 1.2, a: a, va: R.range(-10, 10), s: R.range(2, 4), c: R.pick(['#fff1bb', '#ffc39c', '#fa5374']) });
      }
      for (let i = 0; i < 26; i++) {
        const a = R.range(-PI * 1.05, 0.05), sp = R.range(60, 210);
        ps.spawn(P.MOTE, cos(a) * 10, C + sin(a) * 10, cos(a) * sp, sin(a) * sp, R.range(0.18, 0.4), R.pick([W[5], W[6], W[7], W[8], W[9]]), R.range(0.6, 1.1));
      }
      for (let i = 0; i < 7; i++) ps.spawn(P.VAPOUR, R.range(-14, 14), C + R.range(-6, 10), R.range(-40, 40), R.range(-40, -10), R.range(0.5, 0.9), R.pick([W[9], W[8], W[10]]), R.range(4, 7));
      for (let i = 0; i < 6; i++) ps.spawn(P.DUST, R.range(-20, 20), -1, R.range(-70, 70), -R.range(4, 18), R.range(0.4, 0.7), hex('#8a5a44'), R.range(2.5, 4));
      let t = 0;
      return {
        update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
        draw(p) {
          // The hero frame: its shell splits along cream seams.
          if (t < 0.035) {
            p.circle(0, C, 19, INK);
            p.circle(0, C, 17, W[6]);
            for (let k = 0; k < 7; k++) {
              const a = k * 0.9 + 0.3;
              p.line(cos(a) * 3, C + sin(a) * 3, cos(a) * 18, C + sin(a) * 18, W[10]);
            }
            p.circle(0, C, 6, W[10]);
            p.circle(0, C, 3, WHITE);
          } else if (t < 0.1) {
            const k = (t - 0.035) / 0.065;
            p.ring(0, C, 18 + k * 14, 2.4 * (1 - k) + 0.6, W[9]);
            p.ring(0, C, 12 + k * 10, 1, W[10], 1 - k);
          }
          ps.draw(p, 'back');
          bits.draw(p);
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  },

  // What it was made of, steaming in a slick of bile: a skull whose jaw still works, a boot, bones, hair that twitches.
  {
    id: 'maw.remains', size: [56, 26], origin: [28, 19], fps: 5, frames: 3, loop: true, light: 0.45,
    draw(p, t) {
      const f = round(t * 5) % 3;
      // The slick: translucent wine, lit along its near lip.
      p.ellipse(0, 1, 24, 3.2, (d) => (d > 0.85 ? W[2] : d > 0.55 ? W[3] : W[4]), 0.9);
      for (let x = -20; x <= 20; x += 1) if (rand(x + 30, 2) < 0.18) p.px(x, 0, W[8]);
      p.px(-9, 1, W[10]);
      p.px(12, 0, W[10]);
      // Hair, matted, and one lock that twitches.
      for (let k = 0; k < 9; k++) {
        const x0 = -18 + k * 2.2, x1 = x0 + 4 + rand(k, 3) * 4;
        p.line(x0, -1, x1, -2 - rand(k, 4) * 2, k % 3 ? HAIR[1] : HAIR[3]);
      }
      p.line(-21, -1, -24 + (f === 1 ? 2 : 0), -4 - f, HAIR[2]);
      // A femur and a rib.
      p.beam(-12, -2, -2, -4, 3.4, INK);
      p.beam(-12, -2, -2, -4, 1.8, BONE[4]);
      p.circle(-12, -2, 1.6, BONE[4]);
      p.circle(-2, -4, 1.6, BONE[4]);
      p.px(-7, -4, BONE[5]);
      for (let x = 14; x <= 19; x++) p.px(x, -3 - round(sin((x - 14) * 0.6) * 2), x % 2 ? BONE[3] : BONE[4]);
      // The boot, on its side.
      stamp(p, BOOT, { o: INK, L: LEATHER[2], l: LEATHER[4], d: LEATHER[1] }, 7, -3, -PI / 2 + 0.2);
      // The skull, lolling, its jaw going.
      stamp(p, SKULL, { o: INK, b: BONE[4], i: BONE[5], s: W[1], t: BONE[3] }, -4, -5 + (f === 2 ? -1 : 0), 0.35);
      p.line(-7, -1 + (f === 1 ? 1 : 0), -2, 0 + (f === 1 ? 1 : 0), BONE[3]);
      // Steam, rising off it.
      for (let k = 0; k < 4; k++) {
        const q = ((k * 0.27 + f / 3) % 1), x = -14 + k * 9 + sin(q * 5 + k) * 2;
        p.disc(x, -6 - q * 12, 2 + q * 2.5, W[9], 0.32 * (1 - q));
      }
      p.glow(0, -2, 20, W[7], 0.16);
    },
  },
];
