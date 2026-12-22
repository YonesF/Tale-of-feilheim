// The Headsman's bane (T-165): "He takes your measure". The hangmen's hangman drives two iron hook-posts into the sand,
// strings a hangman's rope between them over your head and slings on it a strip flayed from the last one he measured,
// tattooed down its skin like a tailor's tape. It inches along the rope like a measuring worm, sagging its own wet slack
// into a noose at every step, then snapping it flat.
// Written frame by frame on PixelFX core; nothing is taken from its stock effects.
//
// Local space: the rope runs along y = 0 (its lower edge), the sand is 44 px under it (over the Colosseum's low ledges,
// whose tops are 32 px up, and under its high ones, 64 px up). The strip faces right (its head
// leads) and is mirrored in the game when it crawls left. combat/banes/flayer-warden.ts keeps LEN, STEP and the strip's
// nine poses alike with this file (POSES there: where each pose hurts).
import { B, Bits, Lights, P, Painter, Particles, Rng, clamp, hex, mix, rand } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, ceil, round, sqrt, hypot, exp, pow } = Math;
/** The sand under the rope, the strip's length lying flat, and a step of its head (px). */
const SAND = 44;
/** How much longer the noose's neck is than it was drawn for a rope 32 px up: it still hangs to 5 px off the sand. */
const NECK = SAND - 32;
const LEN = 40;
const STEP = 28;
/** Where the noose hangs behind the head: the knot over it. */
const NOOSE_X = -6;

// ── Colours: his kit's red with a white-hot core on a dark rim, and the meat, fat, skin, brass, iron and hemp of the trade.
const INK = hex('#1b0708');
const KIT = ['#1b0708', '#5a1714', '#a8321f', '#ff6a4a', '#ffc078', '#fffbe8'].map(hex);
const MEAT = ['#2a0a0c', '#5a1714', '#7c1d17', '#a8321f', '#cf4a34', '#ff8a6c'].map(hex);
/** Meat stretched thin, with the light coming through it. */
const TAUT = ['#b8463a', '#e07a64', '#ffb49a'].map(hex);
const FAT = ['#7a4a28', '#b87a44', '#f0b470', '#fff0c8'].map(hex);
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
/** A drawn animation, cut to its own canvas. */
const drawn = (A, fn) => ({ ...A, draw: (p, t, o) => within(p, A, () => fn(p, round(t * A.fps), o.seed)) });

/**
 * A length of flayed hide along a centreline from its tail to its head, w(u) thick (u: 0 at the tail, 1 at the head).
 * Across it, from the side that faced up when it lay flat: a pale lip of skin tattooed with a tailor's ticks, wet meat,
 * a dark stitched seam, darker meat and a lumpy rim of fat, all in a dark rim that holds it against the red sand.
 * `strain` (0..1, or a function of u) stretches the meat pale so the light comes through and the veins show; `flash` is
 * the hero frame's cream; `holes` eats it away as it crumbles; `dry` turns it to rust.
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
  // The segments flat in one array, and the reach of the widest point: what lies further is never painted.
  const S = Float64Array.from(segs.flat()), n = segs.length * 6;
  let wide = 0;
  for (let i = 0; i <= 8; i++) wide = max(wide, w(i / 8));
  const pad = ceil(wide / 2) + 2, reach = pad * pad;
  p.shade(x0 - pad, y0 - pad, x1 + pad, y1 + pad, (x, y, out) => {
    let best = Infinity, along = 0, side = 0;
    for (let i = 0; i < n; i += 6) {
      const px = x - S[i], py = y - S[i + 1], dx = S[i + 2], dy = S[i + 3], l = S[i + 4];
      let t = px * dx + py * dy;
      t = t < 0 ? 0 : t > l ? l : t;
      const ex = px - dx * t, ey = py - dy * t, d2 = ex * ex + ey * ey;
      if (d2 < best) { best = d2; along = S[i + 5] + t; side = dx * py - dy * px; }
    }
    if (best > reach) return;
    const u = L ? along / L : 0, half = w(u) / 2, d = sqrt(best);
    const lump = side > 0 && rand(floor(along / 3), seed, 5) < 0.34 ? 1 : 0;
    if (d > half + 1 + lump) return;
    if (holes && rand(floor(x / 2), floor(y / 2), seed + 3) < holes) return;
    out.a = alpha;
    if (d > half + lump) { out.c = INK; return; }
    if (d > half) { out.c = dry ? RUST[1] : FAT[1]; return; }
    const v = 0.5 + side / (2 * half), q = strainOf(u), s = floor(along);
    let c;
    if (v < 0.27) c = s % 4 === 1 ? SKIN[0] : v < 0.12 ? SKIN[3] : SKIN[2];
    else if (v < 0.45) c = s % 12 === 1 ? SKIN[0] : rand(floor(along / 3), seed, 9) < 0.22 ? MEAT[5] : MEAT[4];
    else if (v < 0.62) c = MEAT[3];
    else if (v < 0.8) c = MEAT[2];
    else {
      // the fat underside festers: mottled, bruised, a yellow pock here and there
      const m = rand(floor(along / 2), floor(v * 6), seed + 13);
      c = m < 0.22 ? FAT[1] : m < 0.3 ? MEAT[2] : m > 0.94 ? FAT[3] : FAT[2];
    }
    if (q > 0.05 && v >= 0.27 && v < 0.8) {
      // Stretched thin: pale and lit from within, a vein showing through.
      c = v < 0.45 ? TAUT[2] : q > 0.5 ? TAUT[1] : TAUT[0];
      if (abs(v - (0.58 + 0.14 * sin(along * 0.8 + seed))) < 0.1) c = MEAT[2];
      out.k = 0.32 * q;
      out.l = GLOW;
    }
    // The seam: dark thread, its stitches pulled apart where the hide is stretched.
    if (o.seam !== false && v >= 0.45 && v < 0.62 && s % (q > 0.3 ? 5 : 3) === 0) c = INK;
    // A wet sheen running along the meat: o.sheen is where along it (px from the tail) it is this frame.
    if (o.sheen !== undefined && v >= 0.27 && v < 0.45 && abs(along - o.sheen) < 1.6) c = abs(along - o.sheen) < 0.6 ? FAT[3] : MEAT[5];
    if (dry) c = mix(c, v < 0.5 ? RUST[3] : RUST[2], dry);
    if (flash) c = mix(c, HOT, flash);
    out.c = c;
  });
}

/** A centreline hanging from (x0, y) to (x1, y), its middle `depth` lower; the sides grow steeper as `pw` falls. */
const sag = (x0, x1, y, depth, pw = 1, n = 18) =>
  Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x0 + (x1 - x0) * u, y + depth * pow(sin(PI * u), pw)]; });

/** An end of the strip folded over the rope: a knuckle of skin. */
function grip(p, x, flash = 0) {
  p.ellipse(x, -0.5, 3.1, 2.7, INK);
  p.ellipse(x, -0.5, 2.1, 1.7, mix(SKIN[2], HOT, flash));
  p.px(x - 1, -2, mix(SKIN[3], HOT, flash));
  p.px(x, -2, mix(SKIN[3], HOT, flash));
}
/** The brass needle still in its head, and its black thread back into the seam. */
function needle(p, x, y, flash = 0) {
  p.line(x - 4, y + 1, x - 1, y + 1, INK);
  p.line(x, y + 1, x + 3, y - 2, BRASS[2]);
  p.px(x + 3, y - 2, BRASS[3]);
  p.px(x + 1, y, mix(BRASS[3], HOT, flash));
  p.glow(x + 3, y - 2, 3, BRASS[3], 0.5);
}
/** Drops of blood gathering under its fat rim; `fall` lets the middle one go. */
function drops(p, x0, x1, bottom, seed, fall = 0) {
  for (let i = 0; i < 3; i++) {
    const x = round(x0 + (x1 - x0) * (0.15 + 0.7 * rand(i, seed, 2))), y = round(bottom(x)), n = 1 + (floor(rand(i, seed, 3) * 3) % 2);
    const dy = i === 1 ? fall : 0;
    for (let j = 0; j < n; j++) p.px(x, y + j + dy, j === n - 1 ? MEAT[4] : MEAT[2]);
    if (dy) p.px(x, y, MEAT[2]);
  }
}
/** Nerves and thread trailing from its tail end, never still. */
function threads(p, x, y, f, seed) {
  for (let i = 0; i < 3; i++) {
    // each nerve curls and lengthens on its own beat: it twitches every frame
    const n = 2 + ((floor(rand(i, seed, 11) * 3) + f + i) % 3), sway = round(sin(f * 2.1 + i * 1.7) * 1.4);
    for (let j = 0; j < n; j++) p.px(x - i * 2 + (j > 0 ? round((sway * j) / 2) : 0), y + j, j === n - 1 ? MEAT[4] : i === 1 ? INK : MEAT[2]);
  }
}

/** Ragged flaps and nerve ends hanging from its underside between x0 and x1, each twitching on its own beat. */
function fringe(p, x0, x1, y, f, seed) {
  for (let i = 0; i < 5; i++) {
    const x = round(x0 + (x1 - x0) * ((i + 0.3 + 0.4 * rand(i, seed, 21)) / 5));
    const n = 1 + floor(rand(i, f, seed + 22) * 3), sway = rand(i, f, seed + 23) < 0.5 ? -1 : 1;
    for (let j = 0; j < n; j++) p.px(x + (j === 2 ? sway : 0), round(y) + j, j === n - 1 ? (i % 2 ? MEAT[4] : MEAT[5]) : i % 2 ? INK : MEAT[1]);
  }
}

// ── The strip ──
// Nine poses, picked by the phase of its step: 0 flat; 1 its tail slides up and the slack sags; 2 half way down;
// 3 the noose drops, stretched long; 4 the noose hangs; 5 the head has lunged half a step and the noose snaps up (the
// hero frame); 6 it whips flat a whole step on; 7, 8 it lies flat and drips.
const MID = 4.3, THICK = 7;
function flat(p, f, seed, o = {}) {
  const wave = o.wave ?? (() => 0);
  const pts = sag(-LEN + 3, -3, MID, 0.9).map(([x, y], i, a) => [x, y + wave(i / (a.length - 1))]);
  hide(p, pts, () => THICK, { seed, flash: o.flash, sheen: 3 + ((f * 11 + 5) % (LEN - 8)) });
  grip(p, -LEN + 2);
  grip(p, -2);
  needle(p, -1, 1);
  eye(p, -7, 3, 0);
  threads(p, -LEN + 2, 6, f, seed);
  threads(p, -5, 7, f + 3, seed + 1);
  fringe(p, -LEN + 8, -10, 8.6, f, seed);
  drops(p, -LEN + 6, -8, (x) => 8.4 + 0.9 * sin(PI * clamp((x + LEN - 3) / (LEN - 6))), seed + (o.drip ?? 0), o.fall ?? 0);
}
/** The noose: both ends close together on the rope, the strands bound in a coil, the loop `ry` deep about (NOOSE_X, cy). */
function noose(p, seed, cy, rx, ry, flash = 0) {
  const X = NOOSE_X, pts = [[X - 6, 1.5], [X - 4.6, 6], [X - 2.7, 10], [X - 2, 13], [X - 1.6, 13 + NECK * 0.5], [X - 2, cy - ry + 0.5]];
  for (let a = 245; a >= -65; a -= 18) { const t = (a * PI) / 180; pts.push([X + cos(t) * rx, cy + sin(t) * ry]); }
  pts.push([X + 2, cy - ry + 0.5], [X + 1.6, 13 + NECK * 0.5], [X + 2, 13], [X + 2.7, 10], [X + 4.6, 6], [X + 6, 1.5]);
  hide(p, pts, () => 3.8, { seed, strain: (u) => 0.9 * sin(PI * u) ** 0.5, flash, seam: false });
  for (const [i, y] of [9.5, 12, 14.5].entries()) coil(p, X - 4.4, X + 4.4, y + NECK, i);
  grip(p, X - 6);
  grip(p, X + 6);
  needle(p, X + 7, 1);
  p.glow(X, cy, 9, GLOW, 0.45);
}
/** A turn of the noose's coil, wrapped round both strands: lit on top, dark under. */
function coil(p, x0, x1, y, i) {
  for (let x = round(x0); x <= round(x1); x++) {
    const u = (x - x0) / (x1 - x0);
    p.px(x, floor(y) - 1, INK);
    p.px(x, floor(y), u < 0.35 ? FAT[2] : i === 1 ? MEAT[4] : MEAT[3]);
    p.px(x, floor(y) + 1, u > 0.8 ? INK : MEAT[2]);
  }
}
/**
 * The eye sewn shut in the strip's head end, the last thing he measured with: a puckered slit with its stitches while
 * the strip crawls, `open` 1 a wet pink pucker, 2 a black stoma gaping wide with a glint in it as the noose hangs.
 */
function eye(p, x, y, open = 0) {
  if (!open) {
    p.line(x - 1, y, x + 1, y, INK);
    p.px(x - 1, y - 1, FAT[3]);
    p.px(x + 1, y + 1, FAT[3]);
    return;
  }
  for (const [dx, dy] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) p.px(x + dx, y + dy, INK);
  p.px(x, y, open > 1 ? INK : MEAT[4]);
  p.px(open > 1 ? x : x + 1, y - (open > 1 ? 1 : 0), MEAT[5]);
  if (open > 1) { p.px(x - 2, y, MEAT[3]); p.px(x + 2, y, MEAT[3]); p.px(x, y + 2, MEAT[2]); }
}
/** A ropey string of ichor hanging from (x, y), `n` long, swaying, a bead gathering at its end. */
function ichor(p, x, y, n, f, seed) {
  const sway = (j) => round(sin(f * 1.7 + j * 0.9 + seed) * 0.6 * (j / n));
  for (let j = 0; j < n; j++) {
    p.px(x + sway(j) - 1, y + j, INK);
    p.px(x + sway(j), y + j, j % 2 ? MEAT[3] : MEAT[4]);
  }
  p.px(x + sway(n), y + n, MEAT[5]);
  p.px(x + sway(n) - 1, y + n, MEAT[2]);
  p.px(x + sway(n), y + n + 1, INK);
}
function stripFrame(p, f, seed) {
  switch (f) {
    case 1: {
      const pts = sag(-LEN + 10.5, -2.5, 3.6, 5.4, 0.9);
      hide(p, pts, (u) => 6.2 - 1.2 * sin(PI * u), { seed, strain: (u) => 0.35 * sin(PI * u) });
      grip(p, -LEN + 10);
      grip(p, -2);
      needle(p, -1, 1);
      threads(p, -LEN + 10, 6, f, seed);
      break;
    }
    case 2: {
      // Half way down: a shallow sling of slack, no deeper than the flat strip's own sag would let a head under it.
      const pts = sag(-19.5, -2.5, 3, 8, 0.55);
      hide(p, pts, (u) => 5 - 1.2 * sin(PI * u), { seed, strain: (u) => 0.75 * sin(PI * u) });
      grip(p, -20);
      grip(p, -2);
      needle(p, -1, 1);
      eye(p, -5, 4, 1);
      p.glow(-11, 9, 8, GLOW, 0.35);
      ichor(p, -11, 12, 2, f, seed);
      break;
    }
    case 3:
      noose(p, seed, 21.6 + NECK, 3.9, 5.2);
      eye(p, NOOSE_X + 4, 5, 2);
      ichor(p, NOOSE_X, 27 + NECK, 3, f, seed);
      break;
    case 4:
      noose(p, seed, 20.6 + NECK, 4.7, 4.7);
      eye(p, NOOSE_X + 4, 5, 2);
      ichor(p, NOOSE_X + 1, 26 + NECK, 4, f, seed);
      break;
    case 5: {
      // The head has lunged half a step on and yanked the noose up: one cream frame.
      const tail = -STEP / 2 - 12;
      const pts = [[tail + 1.5, 3], [tail + 3, 7.5], [tail + 6, 10.2]];
      for (let i = 1; i <= 10; i++) { const u = i / 10; pts.push([tail + 6 + (-2.5 - tail - 6) * u, 10.2 - 6.8 * pow(u, 0.7)]); }
      hide(p, pts, () => 4.8, { seed, flash: 0.6, strain: 0.4, seam: false });
      grip(p, tail, 0.55);
      grip(p, -2, 0.55);
      needle(p, -1, 1, 0.6);
      p.glow(tail + 8, 8, 13, KIT[4], 0.5);
      break;
    }
    case 6:
      // It whips flat, a wave running back along it.
      flat(p, f, seed, { wave: (u) => 2.4 * sin(PI * u) * sin(PI * (u * 2.2 + 0.25)) * (1 - 0.3 * u), flash: 0.14 });
      break;
    case 7:
      flat(p, f, seed, { fall: 3 });
      break;
    case 8:
      flat(p, f, seed, { wave: (u) => 1.1 * exp(-((u - 0.2) ** 2) / 0.006), drip: 1 });
      break;
    default:
      flat(p, f, seed);
  }
}

// ── Before it moves: hanging flat at its start, twitching; in the last moment it draws its head back. ──
function twitchFrame(p, f, seed) {
  if (f === 3) {
    const pts = sag(-LEN + 3, -7, MID, 1.3).map(([x, y], i, a) => { const u = i / (a.length - 1); return [x, y - 2.4 * pow(u, 6)]; });
    hide(p, pts, () => THICK + 0.4, { seed, flash: 0.14 });
    grip(p, -LEN + 2);
    grip(p, -6);
    needle(p, -5, -1, 0.4);
    threads(p, -LEN + 2, 6, f, seed);
    drops(p, -LEN + 6, -12, () => 9, seed);
    return;
  }
  const at = [0.24, 0.52, 0.8][f];
  flat(p, f, seed, { wave: (u) => 1.2 * exp(-((u - at) ** 2) / 0.008), drip: f, fall: f === 1 ? 2 : 0 });
}

// ── The wet snap as the noose flies up: its ghost in cream, a fan of blood, drops falling to the sand. ──
function snapEffect(o) {
  const R = new Rng(o.seed), sand = SAND - 1;
  const ps = new Particles({ rng: R, ground: () => sand }), bits = new Bits({ ground: () => sand }), lights = new Lights();
  lights.add(0, 6, 16, KIT[4], 0.9, 0.22);
  lights.add(0, 5, 8, HOT, 0.8, 0.07);
  for (let i = 0; i < 20; i++) {
    const a = -PI / 2 + R.range(-1.4, 1.4), sp = R.range(40, 120);
    ps.spawn(P.MOTE, R.range(-3, 3), R.range(6, 14), cos(a) * sp, sin(a) * sp * 0.5 - 6, R.range(0.14, 0.3), R.pick([MEAT[3], MEAT[4], MEAT[2], MEAT[2], MEAT[5]]), R.range(0.5, 0.9));
  }
  // the snapped string of ichor and what was in the loop, raining down to the sand
  for (let i = 0; i < 14; i++)
    bits.add({ kind: B.DRIP, x: R.range(-5, 5), y: R.range(10, SAND - 8), vx: R.range(-22, 22), vy: R.range(-20, 30), g: 1, life: R.range(0.3, 0.5), c: R.pick([MEAT[2], MEAT[3], MEAT[4], INK]) });
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); bits.update(dt); lights.update(dt); },
    draw(p) {
      within(p, SNAP, () => {
        if (t < 0.04) {
          // The smear of the noose in cream as it whips up, all of it already as high as the strip it joins: strands
          // drawn short, the loop squashed flat under the rope. Nothing bright hangs lower than what still hurts.
          for (let y = 2; y < 9; y++) { p.px(-3, y, y > 6 ? FAT[3] : HOT); p.px(2, y, y > 6 ? FAT[3] : HOT); p.dot(-4, y, FAT[2], 0.7); p.dot(3, y, FAT[2], 0.7); }
          p.ellipse(-0.5, 9, 6.5, 2, FAT[3], 0.85);
          p.ellipse(-0.5, 9, 4.5, 1, HOT);
          // the ichor string, stretched to a thread under it and about to part
          for (let y = 12; y < SAND - 10; y++) if (y % 3) p.px(y % 2 ? 0 : -1, y, y < 18 ? MEAT[4] : MEAT[3]);
        } else if (t < 0.14) {
          const k = (t - 0.04) / 0.1, bot = 9 * (1 - k) + 2;
          for (let y = 1; y < bot; y++) p.dot(y % 3 ? -1 : 0, y, y > bot - 3 ? HOT : FAT[3], 1 - k * 0.7);
          p.ring(0, max(3, 9 * (1 - k)), 4.4 * (1 - k) + 1, 1, FAT[2], 1 - k);
          // the string has parted: its upper end curls back up, its lower length drops and coils as it falls
          const up = round(12 - 5 * k);
          p.px(0, up, MEAT[4]); p.px(1, up - 1, MEAT[3]); p.px(1, up - 2, INK);
          const low = round(18 + 16 * k * k);
          for (let j = 0; j < 5; j++) p.px(round(sin(j * 1.3 + k * 6) * 1.5), low + j, j === 4 ? MEAT[5] : j % 2 ? MEAT[2] : MEAT[3]);
        }
        bits.draw(p);
        ps.draw(p);
        lights.draw(p);
      });
    },
  };
}

// ── A post bites: sparks off the iron, the sand thrown up, dust. ──
function biteEffect(o) {
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [HOT, KIT[4], KIT[3], KIT[2]] }), lights = new Lights();
  lights.add(0, -3, 16, KIT[4], 0.9, 0.16);
  for (let i = 0; i < 9; i++) { const a = -PI / 2 + R.range(-1.1, 1.1), sp = R.range(60, 150); ps.spawn(P.SPARK, R.range(-1, 1), -2, cos(a) * sp, sin(a) * sp, R.range(0.12, 0.26)); }
  for (let i = 0; i < 10; i++) { const a = -PI / 2 + R.range(-1.2, 1.2), sp = R.range(40, 110); ps.spawn(P.GRIT, R.range(-3, 3), -1, cos(a) * sp, sin(a) * sp, R.range(0.25, 0.4), R.pick([GRIT[1], GRIT[2], GRIT[3]])); }
  for (let i = 0; i < 5; i++) ps.spawn(P.DUST, R.range(-6, 6), R.range(-3, 0), R.range(-22, 22), R.range(-16, -4), R.range(0.22, 0.34), GRIT[2], R.range(2.2, 3.6));
  let t = 0;
  return {
    update(dt) { t += dt; ps.update(dt); lights.update(dt); },
    draw(p) {
      within(p, BITE, () => {
        ps.draw(p, 'back');
        if (t < 0.05) { p.px(0, -2, HOT); p.px(-1, -1, HOT); p.px(1, -1, HOT); p.px(0, -3, KIT[4]); }
        ps.draw(p, 'front');
        lights.draw(p);
      });
    },
  };
}

// ── The knots: four to a strip, tied into the rope where its noose will drop, each with a dotted noose under it. ──
// 0 tied and dark; 1-4 lit in the order they will be reached; 5 all four, flaring; 6-9 going dark one by one as the
// noose lets go of them, their drops on the sand under them; 10-12 the drops soaking in and dithering away.
function knot(p, x, state, seed, flare) {
  const lit = state === 1, spent = state === 2;
  const body = lit ? KIT[3] : spent ? MEAT[0] : HEMP[2], top = lit ? KIT[4] : spent ? MEAT[1] : HEMP[3];
  p.rect(x - 3, -4, 6, 8, INK);
  for (let y = -3; y <= 2; y++) {
    p.px(x - 2, y, (y & 1) ? body : top);
    p.px(x - 1, y, (y & 1) ? top : body);
    p.px(x, y, (y & 1) ? body : top);
    p.px(x + 1, y, (y & 1) ? INK : body);
  }
  if (lit) {
    p.px(x - 1, -1, HOT);
    p.px(x, -1, HOT);
    p.px(x - 1, 0, HOT);
    if (flare) { p.px(x, 0, HOT); p.px(x - 2, -1, HOT); p.px(x + 1, -1, KIT[4]); }
    p.glow(x, 0, flare ? 11 : 8, KIT[3], flare ? 0.8 : 0.6);
    p.glow(x, 0, 3, HOT, 0.5);
    p.glow(x, 20, 10, KIT[3], flare ? 0.3 : 0.18);
  } else if (spent) p.px(x - 1, rand(x, seed) < 0.5 ? -1 : 1, KIT[2]);
}
/**
 * A dotted noose, where the slack will hang: two strands closing into a neck, then the loop down to 3 px off the sand,
 * as wide as the widest the noose swings. Unlit, every other dot in the kit's red over a dark one, so it holds on brick
 * and on sand alike; lit, brighter.
 */
function outline(p, x, state, flare) {
  const pts = [];
  const along = (ax, ay, bx, by) => { const n = max(1, Math.ceil(hypot(bx - ax, by - ay))); for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n]); };
  const R = 8, CY = 33;
  along(x - 6.5, 5, x - 4, 11);
  along(x - 4, 11, x - 4, 26);
  for (let a = 240; a >= -60; a -= 360 / (2 * PI * R)) { const t = (a * PI) / 180; pts.push([x + cos(t) * R, CY + sin(t) * R]); }
  along(x + 4, 26, x + 4, 11);
  along(x + 4, 11, x + 6.5, 5);
  pts.forEach(([px, py], i) => {
    if (i % 2) return;
    const qx = round(px), qy = round(py);
    p.px(qx, qy + 1, INK);
    if (state === 0) p.px(qx, qy, KIT[3]);
    else p.px(qx, qy, flare ? (i % 4 === 0 ? HOT : KIT[4]) : i % 6 === 0 ? KIT[4] : KIT[3]);
  });
}
/**
 * What a noose leaves on the sand under its knot: a pool where its ichor string dripped, a spatter of smears round it,
 * and a wet drag mark on toward the next knot where the strip's slack slid along. `fresh` 1 is just fallen and gleaming;
 * as it falls the wet light goes, then the red, and it soaks in to a dark stain that stays (MEAT[1] at the least).
 */
function spots(p, x, fresh, seed, drag) {
  const wet = fresh > 0.75, red = fresh > 0.4;
  const body = wet ? MEAT[3] : red ? MEAT[2] : MEAT[1], dark = red ? INK : MEAT[0];
  // the pool, a flat lens under the noose, darker at its rim
  for (let dx = -4; dx <= 4; dx++) {
    const edge = abs(dx) > 2;
    p.px(x + dx, SAND, edge ? dark : body);
    if (abs(dx) < 4) p.px(x + dx, SAND + 1, edge ? MEAT[1] : dark);
  }
  if (wet) { p.px(x - 1, SAND, MEAT[5]); p.px(x, SAND, MEAT[4]); }
  // smears thrown round it, 2 or 3 px long, a dark under-pixel to hold them on the sand
  for (let i = 0; i < 12; i++) {
    const dx = round((rand(i, x, seed) - 0.5) * 26), y = SAND - (rand(i, x, seed + 1) < 0.35 ? 1 : 0), len = 2 + (rand(i, x, seed + 2) < 0.4 ? 1 : 0);
    if (abs(dx) < 5) continue;
    for (let k = 0; k < len; k++) p.px(x + dx + k, y, k === 0 && wet && i % 3 === 0 ? MEAT[5] : body);
    p.px(x + dx, y + 1, dark);
  }
  // the drag on toward the next knot: a broken wet line, thinning out
  if (drag) for (let dx = 5; dx < drag - 4; dx++) if (rand(dx, x, seed + 4) < 0.72 - (0.4 * dx) / drag) p.px(x + dx, SAND, dx % 7 === 3 && wet ? MEAT[4] : body);
}
function knotsFrame(p, f, seed) {
  for (let j = 0; j < 4; j++) {
    const x = STEP * j;
    const state = f < 1 ? 0 : f <= 5 ? (j < f ? 1 : 0) : f <= 9 ? (j < f - 5 ? 2 : 1) : 2;
    // From frame 10 the rope has slithered off with its knots: only the spots are left, soaking in.
    if (f < 10) knot(p, x, state, seed, f === 5);
    if (state < 2) outline(p, x, state, f === 5);
    else spots(p, x, f <= 9 ? (j === f - 6 ? 1 : 0.9) : f === 10 ? 0.7 : f === 11 ? 0.45 : 0.2, seed, j < 3 && (f >= 10 || j < f - 6) ? STEP : 0);
  }
}

// ── The rope: tarred hemp, twisted, stained. Tiles line up whenever they lie a multiple of 16 px apart. ──
function ropeFrame(p, f) {
  for (let x = 0; x < 64; x++) {
    const dy = f ? round(sin((x * PI) / 8) * 0.8) : 0, tw = x % 4, stain = rand(floor(x / 3) % 5, 7) < 0.2;
    p.px(x, -2 + dy, INK);
    p.px(x, -1 + dy, stain ? MEAT[2] : tw < 2 ? HEMP[4] : HEMP[3]);
    p.px(x, dy, stain ? MEAT[1] : tw === 1 || tw === 2 ? HEMP[2] : HEMP[1]);
    p.px(x, 1 + dy, INK);
  }
}

// ── A hook-post: an iron stake with a hook its rope is tied to, SAND px up. It comes down, bites, stands, rusts over,
// and with the strip's weight gone the slack rope drags it over inward, after the rope, to lie in the sand. ──
/** How tall a post stands to the top of its hook, and how far it leans on frame 4: combat/banes/flayer-warden.ts keeps both. */
const POST_H = SAND + 4;
const LEAN4 = 0.8;
function post(p, f, seed) {
  const lean = f === 3 ? 0.07 : f === 4 ? LEAN4 : f === 5 ? PI / 2 - 0.04 : 0, lift = f === 0 ? 7 : f === 1 ? -1 : 0, a = 1;
  // leaning toward +x, the rope's side: up along (sin, -cos), across along (cos, sin)
  const at = (h) => [sin(lean) * h, -h * cos(lean) - lift + (f === 5 ? -1 : 0)];
  const rust = f >= 3, nx = cos(lean), ny = sin(lean);
  // the stake: lit on its outer side, shadowed on its inner, in a dark rim
  for (let h = f === 5 ? 0 : -2; h <= POST_H; h += 0.5) {
    const [x, y] = at(h), d = (k) => [x + nx * k, y + ny * k];
    p.dot(...d(-2), INK, a);
    p.dot(...d(2), INK, a);
    p.dot(...d(-1), rust ? (rand(floor(h), seed) < 0.5 ? RUST[3] : RUST[2]) : IRON[5], a);
    p.dot(...d(0), rust ? (rand(floor(h), seed, 1) < 0.6 ? RUST[2] : RUST[1]) : IRON[3], a);
    p.dot(...d(1), rust ? RUST[0] : IRON[1], a);
  }
  // the hook at its top, curling over toward the rope
  const [hx, hy] = at(POST_H);
  const hook = [[0, 0], [0, -2], [1, -3], [3, -3], [4, -2], [5, 0], [5, 2], [4, 3]].map(([x, y]) => [hx + x * cos(lean) - y * sin(lean), hy + x * sin(lean) + y * cos(lean)]);
  for (let i = 1; i < hook.length; i++) p.line(hook[i - 1][0], hook[i - 1][1] - 1, hook[i][0], hook[i][1] - 1, INK, a);
  for (let i = 1; i < hook.length; i++) p.line(hook[i - 1][0], hook[i - 1][1], hook[i][0], hook[i][1], rust ? RUST[2] : IRON[4], a);
  p.dot(hook[7][0], hook[7][1], rust ? RUST[3] : IRON[5], a);
  // the sand where it went in, and the clot of old blood rusted on round its foot
  if (f > 0) {
    for (let x = -4; x <= 4; x++) p.px(x, 0, abs(x) < 2 ? GRIT[1] : GRIT[2]);
    p.px(-3, -1, GRIT[3]);
    p.px(2, -1, GRIT[2]);
    p.px(3, -1, GRIT[1]);
  }
  if (f === 0) {
    // coming down: a smear above it
    for (let y = -POST_H - 16; y < -POST_H - 10; y++) { p.dot(-1, y, IRON[5], 0.6); p.dot(0, y, IRON[4], 0.5); }
  } else if (f === 1) {
    p.px(0, -1, HOT);
    p.glow(0, -1, 7, KIT[4], 0.8);
  } else if (f === 2) {
    p.px(hx + 2, hy - 3, HOT);
    p.glow(hx + 2, hy - 3, 3, IRON[5], 0.5);
  } else if (f === 3) {
    for (let i = 0; i < 4; i++) p.px(round(-3 + rand(i, seed, 4) * 6), round(-6 - rand(i, seed, 5) * 30), RUST[2 + (i % 2)]);
  } else if (f === 4) {
    // torn out of the sand at its foot
    for (let i = 0; i < 4; i++) p.px(-4 + i, -1 - (i % 2), GRIT[2 + (i % 2)]);
  } else if (f === 5) {
    for (let i = 0; i < 6; i++) p.px(round(POST_H * rand(i, seed, 6)), -4 - (i % 2), i % 2 ? RUST[3] : GRIT[2]);
  }
}

// ── What is left of the strip: the noose slips off the rope, slaps onto the sand, curls like a shed rind, twitches
// twice and crumbles to rust. ──
function rindFrame(p, f, seed) {
  const s = { seed, seam: false };
  switch (f) {
    case 0: {
      // letting go: the strands buckle over a loop already on the sand
      const pts = [[-7, -21], [-8, -16], [-4, -12.5]];
      for (let a = 250; a >= -70; a -= 20) { const t = (a * PI) / 180; pts.push([cos(t) * 5.2, -7.5 + sin(t) * 4.6]); }
      pts.push([4, -13], [8, -17.5], [6, -23]);
      hide(p, pts, () => 3.8, { ...s, strain: 0.3 });
      break;
    }
    case 1:
      hide(p, [[-15, -2.6], [-8, -2.8], [-4, -5.5], [0, -7], [4, -5.5], [8, -2.8], [16, -2.6]], () => 4.6, s);
      for (let i = 0; i < 11; i++) p.px(round((rand(i, seed) - 0.5) * 50), rand(i, seed, 1) < 0.5 ? 0 : -1 - (i % 3), i % 3 ? MEAT[2] : MEAT[4]);
      break;
    case 2:
      hide(p, [[-19, -5.5], [-15, -3], [-6, -2.6], [8, -2.6], [15, -3.4], [19, -7]], () => 4.8, s);
      break;
    case 3: case 5:
      hide(p, curl(f === 3 ? 0 : 0.15), () => 4.6, { ...s, dry: f === 3 ? 0.1 : 0.25 });
      break;
    case 4:
      hide(p, curl(0.9), () => 4.6, { ...s, dry: 0.2 });
      break;
    case 6:
      hide(p, curl(0.1), () => 4.6, { ...s, dry: 0.65, holes: 0.38 });
      for (let i = 0; i < 5; i++) p.px(round(-10 + rand(i, seed, 7) * 22), round(-rand(i, seed, 8) * 4), RUST[2 + (i % 2)]);
      break;
    default:
      for (let i = 0; i < 18; i++) p.px(round(-18 + rand(i, seed, 9) * 36), -round(rand(i, seed, 10) * 1.6), [RUST[1], RUST[2], RUST[3], FAT[1]][i % 4]);
  }
}
/** The rind curled up on the sand; `open` lifts its free end in a twitch. */
function curl(open) {
  const pts = [[-18, -2.6], [-8, -2.6], [1, -2.8]];
  for (let a = 90; a >= -200 + open * 110; a -= 18) { const t = (a * PI) / 180; pts.push([5 + cos(t) * 5.4, -8 + sin(t) * 5.4]); }
  return pts;
}

const SNAP = { id: 'flayer-warden.snap', size: [64, 56], origin: [32, 8], fps: 20, frames: 6, seed: 5, light: 0.9, create: snapEffect };
const BITE = { id: 'flayer-warden.bite', size: [48, 30], origin: [24, 27], fps: 20, frames: 6, seed: 8, light: 0.9, create: biteEffect };

export const ANIMS = [
  drawn({ id: 'flayer-warden.strip', size: [58, 54], origin: [50, 5], fps: 18, frames: 9, loop: true, seed: 3, light: 0.7 }, (p, f, seed) => stripFrame(p, f % 9, seed)),
  drawn({ id: 'flayer-warden.twitch', size: [58, 20], origin: [50, 6], fps: 10, frames: 4, loop: true, seed: 3, light: 0.7 }, (p, f, seed) => twitchFrame(p, f % 4, seed)),
  SNAP,
  BITE,
  drawn({ id: 'flayer-warden.knots', size: [124, 60], origin: [20, 12], fps: 10, frames: 13, seed: 9, light: 1 }, knotsFrame),
  drawn({ id: 'flayer-warden.rope', size: [64, 6], origin: [0, 3], fps: 12, frames: 2, loop: true }, (p, f) => ropeFrame(p, f % 2)),
  drawn({ id: 'flayer-warden.post', size: [64, 72], origin: [8, 68], fps: 10, frames: 6, seed: 2, light: 0.8 }, post),
  drawn({ id: 'flayer-warden.rind', size: [56, 30], origin: [28, 26], fps: 8, frames: 8, seed: 4, light: 0.6 }, rindFrame),
];
