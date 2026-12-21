// The Headsman's bane (T-165): "He takes your measure". The hangmen's hangman drives two iron hook-posts into the sand,
// strings a hangman's rope between them over your head and slings on it a strip flayed from the last one he measured. It
// inches back to him like a measuring worm, sagging its own wet slack into a noose at every step, then snapping it flat.
// Written frame by frame on PixelFX core; nothing is taken from its stock effects.
//
// Local space: the rope runs along y = 0 (its lower edge), the sand is 32 px under it. The strip faces right (its head
// leads) and is mirrored in the game when it crawls left.
import { B, Bits, Lights, P, Painter, Particles, Rng, clamp, hex, mix, rand } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, round, sqrt, hypot } = Math;
const SAND = 32;

// ── Colours: his kit's red with a white-hot core on a dark rim, and the meat, fat, skin, brass, iron and hemp of the trade.
const INK = hex('#1b0708');
const KIT = ['#1b0708', '#5a1714', '#a8321f', '#ff6a4a', '#ffc078', '#fffbe8'].map(hex);
const MEAT = ['#2a0a0c', '#5a1714', '#8a2419', '#a8321f', '#d4553a', '#ff9070'].map(hex);
/** Meat stretched thin, with the light coming through it. */
const TAUT = ['#b8463a', '#e07a64', '#ffb49a'].map(hex);
const FAT = ['#7a4a28', '#c88a4a', '#ffc078', '#fff0c8'].map(hex);
const SKIN = ['#5e2c2b', '#8a4a3d', '#b5745a', '#dda883'].map(hex);
const BRASS = ['#553a3c', '#8a6346', '#c29a5a', '#f0d68e'].map(hex);
const IRON = ['#0b0c12', '#1b1d27', '#31343f', '#555961', '#8a8d8c', '#d0cfc0'].map(hex);
const HEMP = ['#120a07', '#2e1c12', '#4e321e', '#76522e', '#a07a4a'].map(hex);
const RUST = ['#2a0e06', '#5e2410', '#94401a', '#c86a32'].map(hex);
const GRIT = ['#3a2016', '#6a3a26', '#94603f', '#c4946c'].map(hex);
const HOT = hex('#fffbe8');
const GLOW = hex('#ff5a3a');

/** Paints with fn, keeping every pixel and every glow inside the canvas of `A`: whatever would spill over is cut there. */
function within(p, A, fn) {
  const x0 = p.tx - A.origin[0], y0 = p.ty - A.origin[1], x1 = x0 + A.size[0], y1 = y0 + A.size[1];
  const ok = (sx, sy) => sx >= x0 && sy >= y0 && sx < x1 && sy < y1;
  const { put, add, blendPx } = Painter.prototype;
  p.put = function (sx, sy, c, a) { if (ok(sx, sy)) put.call(this, sx, sy, c, a); };
  p.add = function (sx, sy, c, k) { if (ok(sx, sy)) add.call(this, sx, sy, c, k); };
  p.blendPx = function (sx, sy, c, a) { if (ok(sx, sy)) blendPx.call(this, sx, sy, c, a); };
  try {
    fn();
  } finally {
    delete p.put;
    delete p.add;
    delete p.blendPx;
  }
}

/**
 * A length of flayed hide along a centreline from its tail to its head, w(u) thick (u: 0 at the tail, 1 at the head).
 * Across it, from the side that faced up when it lay flat: a pale lip of his own skin, wet meat, a black stitched seam,
 * darker meat and a lumpy rim of fat, all in a dark rim that holds it against the red sand. `strain` (0..1, or a function
 * of u) stretches the meat pale so the light comes through and the veins show; `flash` is the hero frame's cream;
 * `holes` eats it away as it crumbles; `dry` turns it to rust.
 */
function hide(p, pts, w, o = {}) {
  const segs = [];
  let L = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x); y1 = max(y1, y);
    if (!i) continue;
    const [ax, ay] = pts[i - 1], l = hypot(x - ax, y - ay);
    if (l < 1e-6) continue;
    segs.push([ax, ay, (x - ax) / l, (y - ay) / l, l, L]);
    L += l;
  }
  const strainOf = typeof o.strain === 'function' ? o.strain : () => o.strain ?? 0;
  const seed = o.seed ?? 1, flash = o.flash ?? 0, holes = o.holes ?? 0, dry = o.dry ?? 0, alpha = o.a ?? 1;
  p.shade(x0 - 5, y0 - 5, x1 + 5, y1 + 5, (x, y, out) => {
    let best = Infinity, along = 0, side = 0;
    for (const [ax, ay, dx, dy, l, s0] of segs) {
      const px = x - ax, py = y - ay, t = clamp(px * dx + py * dy, 0, l), ex = px - dx * t, ey = py - dy * t, d2 = ex * ex + ey * ey;
      if (d2 < best) { best = d2; along = s0 + t; side = dx * py - dy * px; }
    }
    const u = L ? along / L : 0, half = w(u) / 2, d = sqrt(best);
    const lump = side > 0 && rand(floor(along / 2), seed, 5) < 0.3 ? 1 : 0;
    if (d > half + 1 + lump) return;
    if (holes && rand(floor(x), floor(y), seed + 3) < holes) return;
    out.a = alpha;
    if (d > half + lump) { out.c = INK; return; }
    if (d > half) { out.c = dry ? RUST[1] : FAT[1]; return; }
    const v = 0.5 + side / (2 * half), q = strainOf(u), s = floor(along);
    let c;
    if (v < 0.24) c = SKIN[3];
    else if (v < 0.41) c = rand(floor(along / 2), seed, 9) < 0.28 ? MEAT[5] : MEAT[4];
    else if (v < 0.59) c = MEAT[3];
    else if (v < 0.77) c = MEAT[2];
    else c = FAT[2];
    if (q > 0.05 && v >= 0.24 && v < 0.77) {
      // Stretched thin: pale and lit from within, a vein showing through.
      c = v < 0.41 ? TAUT[2] : q > 0.5 ? TAUT[1] : TAUT[0];
      if (abs(v - (0.56 + 0.16 * sin(along * 0.8 + seed))) < 0.1) c = MEAT[2];
      out.k = 0.32 * q;
      out.l = GLOW;
    }
    // The seam: black thread, its stitches pulled apart where the hide is stretched.
    if (o.seam !== false && v >= 0.41 && v < 0.59 && s % (q > 0.3 ? 4 : 3) === 0) c = INK;
    if (dry) c = mix(c, v < 0.5 ? RUST[3] : RUST[2], dry);
    if (flash) c = mix(c, HOT, flash);
    out.c = c;
  });
}

/** A centreline hanging from (x0, y) to (x1, y), its middle `depth` lower; the sides grow steeper as `pow` falls. */
const sag = (x0, x1, y, depth, pow = 1, n = 28) =>
  Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x0 + (x1 - x0) * u, y + depth * Math.pow(sin(PI * u), pow)]; });

/** An end of the strip folded over the rope: a knuckle of skin. */
function grip(p, x, flash = 0) {
  p.ellipse(x, -0.5, 2.7, 2.4, INK);
  p.ellipse(x, -0.5, 1.8, 1.5, mix(SKIN[2], HOT, flash));
  p.px(x - 1, -2, mix(SKIN[3], HOT, flash));
}
/** The brass needle still in its head, and its black thread back into the seam. */
function needle(p, x, y, flash = 0) {
  p.line(x - 3, y + 1, x - 1, y + 1, INK);
  p.line(x, y + 1, x + 3, y - 2, BRASS[2]);
  p.px(x + 3, y - 2, BRASS[3]);
  p.px(x + 1, y, mix(BRASS[3], HOT, flash));
  p.glow(x + 3, y - 2, 3, BRASS[3], 0.5);
}
/** Drops of blood gathering under its fat rim; `fall` lets the middle one go. */
function drops(p, x0, x1, bottom, seed, fall = 0) {
  for (let i = 0; i < 3; i++) {
    const x = round(x0 + (x1 - x0) * (0.2 + 0.6 * rand(i, seed, 2))), y = round(bottom(x)), n = 1 + (floor(rand(i, seed, 3) * 3) % 2);
    const dy = i === 1 ? fall : 0;
    for (let j = 0; j < n; j++) p.px(x, y + j + dy, j === n - 1 ? MEAT[3] : MEAT[2]);
    if (dy) p.px(x, y, MEAT[2]);
  }
}

// ── The strip ──
// Eight frames, picked by the phase of its step (GAIT in combat/banes/flayer-warden.ts, which keeps the same numbers):
// 0 flat; 1-3 its tail slides up and the slack sags into a noose; 4 the head lunges and the noose snaps up (the hero
// frame); 5 it whips flat; 6-7 it lies flat and drips. Where the tail is behind the head (px): 34, 27, 19, 10, 22, 34, 34, 34.
function flat(p, f, seed) {
  const ripple = f === 7 ? (u) => 1.1 * Math.exp(-((u - 0.18) ** 2) / 0.006) : () => 0;
  const pts = sag(-31, -3, 3.5, 0.8).map(([x, y], i, a) => [x, y + ripple(i / (a.length - 1))]);
  hide(p, pts, () => 5.6, { seed });
  grip(p, -32);
  grip(p, -2);
  needle(p, -1, 1);
  drops(p, -30, -6, (x) => 7 + 0.8 * sin(PI * clamp((x + 31) / 28)), seed, f === 6 ? 3 : 0);
}
function stripFrame(p, f, seed) {
  switch (f) {
    case 1: {
      const pts = sag(-24.5, -2.5, 3, 6.8, 0.85);
      hide(p, pts, (u) => 5.4 - 1.2 * sin(PI * u), { seed, strain: (u) => 0.35 * sin(PI * u) });
      grip(p, -25);
      grip(p, -2);
      needle(p, -1, 1);
      drops(p, -17, -9, () => 12, seed);
      break;
    }
    case 2: {
      const pts = sag(-16.5, -2.5, 3, 15, 0.55);
      hide(p, pts, (u) => 4.8 - 1.2 * sin(PI * u), { seed, strain: (u) => 0.75 * sin(PI * u) });
      grip(p, -17);
      grip(p, -2);
      needle(p, -1, 1);
      p.glow(-9.5, 14, 7, GLOW, 0.35);
      drops(p, -11, -8, () => 20, seed);
      break;
    }
    case 3: {
      // The noose: both ends close together on the rope, the strands bound in a coil, the loop down to 4 px off the sand.
      const pts = [[-10, 1.5], [-9, 5], [-7.5, 9], [-6.5, 13], [-6.5, 16.5]];
      for (let a = 250; a >= -70; a -= 12) { const t = (a * PI) / 180; pts.push([-5 + cos(t) * 4.3, 22.5 + sin(t) * 4.3]); }
      pts.push([-3.5, 16.5], [-3.5, 13], [-2.5, 9], [-1, 5], [0, 1.5]);
      hide(p, pts, () => 3.6, { seed, strain: (u) => 0.9 * sin(PI * u) ** 0.5 });
      for (const [i, y] of [10, 12.5, 15].entries()) coil(p, -9.3, -0.7, y, i);
      grip(p, -10);
      grip(p, -1);
      needle(p, 0, 1);
      p.glow(-5, 22, 8, GLOW, 0.45);
      p.px(-5, 29, MEAT[2]);
      p.px(-5, 30, MEAT[3]);
      break;
    }
    case 4: {
      // The head has lunged 12 px on and yanked the noose up: one cream frame.
      const pts = [[-20, 3], [-18.5, 8], [-16.5, 12.5]];
      for (let i = 1; i <= 12; i++) { const u = i / 12; pts.push([-16.5 + 14.5 * u, 12.5 - 9.5 * Math.pow(u, 0.7)]); }
      hide(p, pts, () => 4.4, { seed, flash: 0.55, strain: 0.4 });
      p.ellipse(-16.5, 14, 2.2, 1.6, INK);
      p.px(-17, 14, HOT);
      grip(p, -22, 0.55);
      grip(p, -2, 0.55);
      needle(p, -1, 1, 0.6);
      p.glow(-12, 8, 12, KIT[4], 0.5);
      break;
    }
    case 5: {
      // It whips flat, a wave running back along it.
      const pts = sag(-31, -3, 3.5, 1).map(([x, y], i, a) => { const u = i / (a.length - 1); return [x, y + 2.6 * sin(PI * u) * sin(PI * (u * 2.2 + 0.25)) * (1 - 0.3 * u)]; });
      hide(p, pts, () => 5.4, { seed, flash: 0.12 });
      grip(p, -32);
      grip(p, -2);
      needle(p, -1, 1);
      break;
    }
    default:
      flat(p, f, seed);
  }
}
/** A turn of the noose's coil, wrapped round both strands: lit on top, dark under. */
function coil(p, x0, x1, y, i) {
  for (let x = floor(x0); x <= floor(x1); x++) {
    const u = (x - x0) / (x1 - x0);
    p.px(x, floor(y) - 1, INK);
    p.px(x, floor(y), u < 0.35 ? FAT[2] : i === 1 ? MEAT[4] : MEAT[3]);
    p.px(x, floor(y) + 1, u > 0.8 ? INK : MEAT[2]);
  }
}

// ── Before it moves: hanging flat at its start, twitching; in the last moment it draws its head back. ──
function twitchFrame(p, f, seed) {
  if (f === 3) {
    const pts = sag(-31, -6, 3.5, 1.2).map(([x, y], i, a) => { const u = i / (a.length - 1); return [x, y - 2.2 * Math.pow(u, 6)]; });
    hide(p, pts, () => 5.8, { seed, flash: 0.12 });
    grip(p, -32);
    grip(p, -5);
    needle(p, -4, -1, 0.4);
    drops(p, -28, -10, () => 7, seed);
    return;
  }
  const at = [0.22, 0.5, 0.78][f];
  const pts = sag(-31, -3, 3.5, 0.8).map(([x, y], i, a) => { const u = i / (a.length - 1); return [x, y + 1.1 * Math.exp(-((u - at) ** 2) / 0.008)]; });
  hide(p, pts, () => 5.6, { seed });
  grip(p, -32);
  grip(p, -2);
  needle(p, -1, 1);
  drops(p, -30, -6, () => 7, seed + f, f === 1 ? 2 : 0);
}

// ── The wet snap as the noose flattens: a cream hero frame, a fan of blood, drops falling to the sand. ──
function snapEffect(o) {
  const R = new Rng(o.seed), sand = SAND - 1;
  const ps = new Particles({ rng: R, ground: () => sand }), bits = new Bits({ ground: () => sand }), lights = new Lights();
  lights.add(0, 14, 18, KIT[4], 0.9, 0.2);
  lights.add(0, 12, 9, HOT, 0.8, 0.06);
  for (let i = 0; i < 16; i++) {
    const a = -PI / 2 + R.range(-1.35, 1.35), sp = R.range(45, 110);
    ps.spawn(P.MOTE, R.range(-3, 3), R.range(8, 22), cos(a) * sp, sin(a) * sp * 0.55 - 8, R.range(0.14, 0.26), R.pick([MEAT[3], MEAT[4], MEAT[2], FAT[2]]), R.range(0.5, 0.85));
  }
  for (let i = 0; i < 10; i++)
    bits.add({ kind: B.DRIP, x: R.range(-6, 6), y: R.range(4, 22), vx: R.range(-20, 20), vy: R.range(-36, 12), g: 1, life: 1, c: R.pick([MEAT[2], MEAT[1], MEAT[3]]) });
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
    draw(p) {
      within(p, SNAP, () => {
        if (t < 0.03) {
          // The ghost of the noose in cream as it snaps.
          for (let y = 1; y < 17; y++) { p.px(-2, y, HOT); p.px(1, y, HOT); }
          p.ring(0, 22, 5.6, 2, FAT[3]);
          p.ring(0, 22, 5.6, 1, HOT);
        } else if (t < 0.13) {
          const k = (t - 0.03) / 0.1, bot = 26 * (1 - k);
          for (let y = 1; y < bot; y++) p.dot(0, y, y > bot - 3 ? HOT : FAT[3], 1 - k * 0.7);
          p.ring(0, max(4, 22 * (1 - k)), 4 * (1 - k) + 1, 1, FAT[2], 1 - k);
        }
        bits.draw(p);
        ps.draw(p);
        lights.draw(p);
      });
    },
  };
}

// ── The knots: four to a strip, tied into the rope where its noose will drop, each with a dotted noose under it. ──
// 0 tied and dark; 1-4 lit in the order they will be reached; 5-8 spent as the head passes, its drops on the sand under
// them; 9-11 the drops soaking in and dithering away.
function knot(p, x, state, seed) {
  const lit = state === 1, spent = state === 2;
  const body = lit ? KIT[3] : spent ? MEAT[0] : HEMP[2], top = lit ? KIT[4] : spent ? MEAT[1] : HEMP[3];
  p.rect(x - 2, -3, 4, 7, INK);
  for (let y = -2; y <= 2; y++) {
    p.px(x - 1, y, y % 2 ? body : top);
    p.px(x, y, y % 2 ? INK : body);
  }
  if (lit) {
    p.px(x - 1, 0, HOT);
    p.px(x, -1, HOT);
    p.glow(x, 0, 8, KIT[3], 0.6);
    p.glow(x, 0, 3, HOT, 0.5);
  } else if (spent) p.px(x - 1, rand(x, seed) < 0.5 ? -1 : 1, KIT[2]);
}
/** A dotted noose, where the slack will hang: two strands closing into a coil, then the loop down to 4 px off the sand. */
function outline(p, x, k, hot) {
  const pts = [];
  const along = (ax, ay, bx, by) => { const n = ceilDist(ax, ay, bx, by); for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]); };
  along(x - 5.5, 3, x - 3.5, 10);
  along(x - 3.5, 10, x - 3.5, 16.5);
  for (let a = 238; a >= -58; a -= 360 / (2 * PI * 6.4)) { const t = (a * PI) / 180; pts.push([x + cos(t) * 6.4, 22.4 + sin(t) * 6.4]); }
  along(x + 3.5, 16.5, x + 3.5, 10);
  along(x + 3.5, 10, x + 5.5, 3);
  pts.forEach(([px, py], i) => { if (i % 2 === 0) p.dot(px, py, hot && i % 6 === 0 ? HOT : KIT[3], k); });
}
const ceilDist = (ax, ay, bx, by) => Math.max(1, Math.ceil(hypot(bx - ax, by - ay)));
function spots(p, x, fresh, seed) {
  for (let i = 0; i < 6; i++) {
    const dx = round((rand(i, x, seed) - 0.5) * 18), y = SAND + (rand(i, x, seed + 1) < 0.3 ? 1 : 0), keep = rand(i, x, seed + 2);
    if (keep > fresh) continue;
    p.px(x + dx, y, fresh > 0.75 ? (i % 3 ? MEAT[2] : MEAT[3]) : fresh > 0.4 ? MEAT[1] : MEAT[0]);
    if (i === 0 && fresh > 0.75) p.px(x + dx + 1, y, MEAT[4]);
  }
}
function knotsFrame(p, f, seed) {
  for (let j = 0; j < 4; j++) {
    const x = 24 * j, state = f < 1 ? 0 : f <= 4 ? (j < f ? 1 : 0) : f <= 8 ? (j < f - 4 ? 2 : 1) : 2;
    knot(p, x, state, seed);
    if (state === 1) outline(p, x, f === 4 ? 1 : 0.85, f >= 4);
    else if (state === 0) outline(p, x, 0.3, false);
    if (state === 2) spots(p, x, f <= 8 ? (j === f - 5 ? 1 : 0.9) : f === 9 ? 0.7 : f === 10 ? 0.45 : 0.2, seed);
  }
}

// ── The rope: tarred hemp, twisted, stained. Tiles line up whenever they lie a multiple of 4 px apart. ──
function ropeFrame(p, f) {
  for (let x = 0; x < 128; x++) {
    const dy = f ? round(sin(x * 0.45) * 0.7) : 0, tw = x % 4, stain = rand(floor(x / 3), 7) < 0.14;
    p.px(x, -2 + dy, INK);
    p.px(x, -1 + dy, stain ? MEAT[2] : tw < 2 ? HEMP[4] : HEMP[3]);
    p.px(x, dy, stain ? MEAT[1] : tw === 1 || tw === 2 ? HEMP[2] : HEMP[1]);
    p.px(x, 1 + dy, INK);
  }
}

// ── A hook-post: an iron stake with a hook its rope is tied to, 32 px up. It bites, stands, rusts over and topples. ──
function post(p, f, seed) {
  const lean = f === 3 ? 0.04 : f === 4 ? 0.42 : 0, sink = f === 0 ? -2 : 0, dx = f === 1 ? 1 : 0, a = f === 4 ? 0.7 : 1;
  const at = (h) => [dx + sin(lean) * -h, -h * cos(lean) - sink];
  const rust = f >= 3;
  // the stake: lit on its left, shadowed on its right, in a dark rim
  for (let h = -2; h <= 36; h += 0.5) {
    const [x, y] = at(h);
    p.dot(x - 2, y, INK, a);
    p.dot(x + 2, y, INK, a);
    p.dot(x - 1, y, rust && rand(floor(h), seed) < 0.5 ? RUST[3] : IRON[4], a);
    p.dot(x, y, rust && rand(floor(h), seed, 1) < 0.6 ? RUST[2] : IRON[3], a);
    p.dot(x + 1, y, rust ? RUST[1] : IRON[1], a);
  }
  // the hook at its top, curling over toward the rope
  const [hx, hy] = at(36);
  const hook = [[0, 0], [0, -2], [1, -3], [3, -3], [4, -2], [5, 0], [5, 2], [4, 3]];
  for (let i = 1; i < hook.length; i++) {
    const [ax, ay] = hook[i - 1], [bx, by] = hook[i];
    p.line(hx + ax, hy + ay - 1, hx + bx, hy + by - 1, INK, a);
  }
  for (let i = 1; i < hook.length; i++) {
    const [ax, ay] = hook[i - 1], [bx, by] = hook[i];
    p.line(hx + ax, hy + ay, hx + bx, hy + by, rust ? RUST[2] : IRON[4], a);
  }
  p.dot(hx + 4, hy + 3, rust ? RUST[3] : IRON[5], a);
  // the sand where it went in
  for (let x = -4; x <= 4; x++) p.dot(x, 0, abs(x) < 2 ? GRIT[1] : GRIT[2], f === 4 ? 0.5 : 1);
  p.dot(-3, -1, GRIT[3]);
  p.dot(2, -1, GRIT[2]);
  if (f === 0) {
    // driven in: a spark where it bit, the sand thrown up, a smear above where it came down from
    p.px(0, -1, HOT);
    p.glow(0, -1, 7, KIT[4], 0.8);
    for (let i = 0; i < 10; i++) { const s = rand(i, seed) - 0.5; p.px(round(s * 12), -1 - round(rand(i, seed, 2) * 7), GRIT[2 + (i % 2)]); }
    for (let y = -40; y < -38; y++) { p.dot(-1, y, IRON[5], 0.6); p.dot(1, y, IRON[4], 0.4); }
  } else if (f === 1) {
    for (let i = 0; i < 10; i++) { const s = rand(i, seed) - 0.5; p.px(round(s * 16), -round(rand(i, seed, 2) * 4), GRIT[1 + (i % 3)]); }
    p.disc(0, -2, 4, GRIT[2], 0.3);
  } else if (f === 2) {
    p.px(hx + 2, hy - 3, HOT);
    p.glow(hx + 2, hy - 3, 3, IRON[5], 0.5);
  } else if (f === 3) {
    for (let i = 0; i < 3; i++) p.px(round(-3 + rand(i, seed, 4) * 6), round(-6 - rand(i, seed, 5) * 20), RUST[2 + (i % 2)]);
  }
}

// ── What is left of the strip: it drops, splats, curls like a shed rind, twitches twice and crumbles to rust. ──
function rindFrame(p, f, seed) {
  const s = { seed };
  switch (f) {
    case 0:
      hide(p, sag(-15, 15, -10, 4, 1.2).map(([x, y]) => [x, y]), () => 5, s);
      break;
    case 1:
      hide(p, sag(-17, 17, -3, 0.5), () => 4.4, s);
      for (let i = 0; i < 9; i++) p.px(round((rand(i, seed) - 0.5) * 44), rand(i, seed, 1) < 0.5 ? 0 : -1, i % 3 ? MEAT[2] : MEAT[3]);
      break;
    case 2:
      hide(p, [[-15, -6], [-11, -3], [-4, -2.5], [6, -2.5], [12, -3.5], [15, -7]], () => 4.4, s);
      break;
    case 3: case 5:
      hide(p, curl(f === 3 ? 0 : 0.15), () => 4.2, { ...s, dry: 0.15 });
      break;
    case 4:
      hide(p, curl(0.9), () => 4.2, { ...s, dry: 0.2 });
      break;
    case 6:
      hide(p, curl(0.1), () => 4.2, { ...s, dry: 0.6, holes: 0.35 });
      for (let i = 0; i < 4; i++) p.px(round(-8 + rand(i, seed, 7) * 16), round(-rand(i, seed, 8) * 3), RUST[2 + (i % 2)]);
      break;
    default:
      for (let i = 0; i < 16; i++) p.px(round(-16 + rand(i, seed, 9) * 32), -round(rand(i, seed, 10) * 1.6), [RUST[1], RUST[2], RUST[3], FAT[1]][i % 4]);
  }
  p.dot(0, 0, 0);
}
/** The rind curled up on the sand; `open` lifts its free end in a twitch. */
function curl(open) {
  const pts = [[-15, -2.5], [-6, -2.5], [1, -2.6]];
  for (let a = 90; a >= -200 + open * 110; a -= 18) { const t = (a * PI) / 180; pts.push([4 + cos(t) * 5, -7 + sin(t) * 5]); }
  return pts;
}

const SNAP = { id: 'flayer-warden.snap', size: [48, 40], origin: [24, 2], fps: 24, frames: 6, seed: 5, light: 0.9, create: snapEffect };
const frameOf = (t, fps) => round(t * fps);

export const ANIMS = [
  { id: 'flayer-warden.strip', size: [48, 36], origin: [44, 2], fps: 18, frames: 8, loop: true, seed: 3, light: 0.7, draw: (p, t, o) => stripFrame(p, frameOf(t, 18) % 8, o.seed) },
  { id: 'flayer-warden.twitch', size: [48, 14], origin: [44, 4], fps: 10, frames: 4, loop: true, seed: 3, light: 0.7, draw: (p, t, o) => twitchFrame(p, frameOf(t, 10) % 4, o.seed) },
  SNAP,
  { id: 'flayer-warden.knots', size: [88, 36], origin: [8, 2], fps: 10, frames: 12, seed: 9, light: 1, draw: (p, t, o) => knotsFrame(p, frameOf(t, 10), o.seed) },
  { id: 'flayer-warden.rope', size: [128, 6], origin: [0, 3], fps: 12, frames: 2, loop: true, draw: (p, t) => ropeFrame(p, frameOf(t, 12) % 2) },
  { id: 'flayer-warden.post', size: [20, 46], origin: [8, 42], fps: 10, frames: 5, seed: 2, light: 0.8, draw: (p, t, o) => post(p, frameOf(t, 10), o.seed) },
  { id: 'flayer-warden.rind', size: [44, 18], origin: [22, 15], fps: 8, frames: 8, seed: 4, light: 0.6, draw: (p, t, o) => rindFrame(p, frameOf(t, 8), o.seed) },
];
