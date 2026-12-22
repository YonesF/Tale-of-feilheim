// The Cellarer's bane (T-165): Its lodger. Drawn from scratch on PixelFX core, frame by frame: the bile it drools along
// the sand before it comes, the tapeworm it heaves up (pale, segmented, glistening, a crown of hooks on a blind head),
// every frame of its crawl (eight of a reach, long and flat, eight of a pull, reared into a wet loop), the slime it
// leaves, and how it dies: rigid, shuddering apart into proglottids that curl, twitch, dry to husks and crumble.
// The worm is the Cellarer's own starved grey-cream; the bile is its kit's green (#9fe07a) on a dark rim.
//
// REACH, LIFT, PULL, LOOP, TAIL and HEAD are the worm's shape in each frame; src/game/combat/banes/ghoul-warden.ts
// hurts by the same numbers, so what wounds is what is drawn.
import { Particles, Lights, P, Rng, clamp, hex, rand, ease, TAU, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, floor, round, sign, PI, hypot } = Math;

// ── Its shape, frame by frame (px; the tail at x = 0, the head toward +x, the floor at y = 0) ──
/** A reach: how far the head has got from the tail, and how high it carries its head over the sand. */
const REACH = [20, 28, 35, 41, 45, 48, 51, 52];
const LIFT = [1, 3, 3, 3, 2, 1, 0, 0];
/** A pull: the span from tail to head as the tail comes up, and how high the loop stands. */
const PULL = [52, 49, 44, 38, 30, 24, 19, 16];
const LOOP = [9, 14, 18, 20, 20, 18, 14, 9];
/** The loop stands between TAIL px from its tail and HEAD px from its head; how square its shoulders are. */
const TAIL = 4;
const HEAD = 8;
const SQUARE = 2.8;
/** Proglottids in the whole worm. */
const SEGS = 11;

// ── Colours ──
const INK = hex('#12140c');
const FLESH = ['#2b2616', '#6e6845', '#a9a377', '#d2cca2', '#e9e5c9', '#fffbea'].map(hex); // deep shade to wet highlight
const JOINT = ['#6f2533', '#b9505c', '#f29a92'].map(hex); // what shows between two segments pulled apart
const BILE = ['#12140c', '#33401c', '#6f8a3c', '#9fe07a', '#d3f5a6', '#fffbea'].map(hex);
const HUSK = ['#1b1a17', '#49463d', '#777366', '#a5a192'].map(hex);
const HOOK = hex('#b78a30');
const PIT = hex('#3b2a1e');

// ── Small tools ──
/** The canvas of an animation as a local box, for what must not spill. */
const boxOf = (a) => [-a.origin[0], -a.origin[1], a.size[0] - a.origin[0], a.size[1] - a.origin[1]];
/** Light in a soft ellipse, kept inside the box b. */
function lit(p, b, x, y, rx, ry, c, k) {
  if (k <= 0) return;
  p.shade(max(b[0], x - rx), max(b[1], y - ry), min(b[2], x + rx), min(b[3], y + ry), (px, py, out) => {
    if (px <= b[0] || px >= b[2] || py <= b[1] || py >= b[3]) return;
    const d = hypot((px - x) / rx, (py - y) / ry);
    if (d >= 1) return;
    out.l = c;
    out.k = (1 - d) * (1 - d) * k;
  });
}
/** A drop of bile: a pale head and a green tail above it. */
function drop(p, x, y, a = 1) {
  p.dot(x, y, BILE[4], a);
  p.dot(x, y - 1, BILE[3], a * 0.8);
}

/**
 * The lodger's body along a centre-line (points tail to head): a tube with a dark rim, lit from above, cut into
 * proglottids. One material however it lies: pale cream segments, a dark belly, a wet highlight running in dashes along
 * its back. Between two segments a seam: shut and thin (1 px of dark red) bunched, opening to 2 px of wet pink as it is
 * pulled long. o: R (half its thickness), stretch (0 bunched to 1 at full reach), shine (where the highlight's dashes
 * sit, px: move it 2 to 3 a frame and the wet runs along it), ramp, joint, a.
 */
function body(p, pts, o = {}) {
  const R0 = o.R ?? 3, F = o.ramp ?? FLESH, J = o.joint ?? JOINT, A = o.a ?? 1, n = pts.length, acc = [0];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) {
    if (i) acc.push(acc[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    x0 = min(x0, pts[i][0]); x1 = max(x1, pts[i][0]); y0 = min(y0, pts[i][1]); y1 = max(y1, pts[i][1]);
  }
  // Its segments keep their size: bunched, they slide into one another and fewer show; pulled long, all of them.
  const len = acc[n - 1] || 1, N = o.segs ?? max(4, min(SEGS, round(len / 5))), segLen = len / N, st = clamp(o.stretch ?? (len - 22) / 30), seam = 1 + st;
  const shine = o.shine ?? 0;
  p.shade(x0 - R0 - 2, y0 - R0 - 2, x1 + R0 + 2, y1 + R0 + 2, (px, py, out) => {
    let bd = 1e9, bu = 0, sx = 0, sy = 0;
    for (let i = 1; i < n; i++) {
      const ax = pts[i - 1][0], ay = pts[i - 1][1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, L2 = dx * dx + dy * dy || 1e-9;
      const q = clamp(((px - ax) * dx + (py - ay) * dy) / L2), cx = ax + dx * q, cy = ay + dy * q, d = hypot(px - cx, py - cy);
      if (d < bd) (bd = d), (bu = (acc[i - 1] + (acc[i] - acc[i - 1]) * q) / len), (sx = cx), (sy = cy);
    }
    const s = bu * N, si = min(N - 1, floor(s)), fu = s - si;
    // A thin tail, a neck drawn in behind the head, and beads when it is pulled long.
    let r = R0 * (bu < 0.14 ? 0.5 + 0.5 * (bu / 0.14) : bu > 0.84 ? 1 - 0.18 * sin(PI * clamp((bu - 0.84) / 0.16)) : 1);
    r += st * 0.3 * (sin(PI * fu) - 0.6);
    if (bd > r + 1) return;
    out.a = A;
    if (bd > r) return INK;
    // 1 on its back, -1 on its belly (the light comes from straight above, a little from behind).
    const lt = (sy - py + (sx - px) * 0.25) / r;
    if (lt < -0.6) return F[0];
    // The seam: its front edge dark; opened, wet pink behind it, palest on top.
    const e = fu * segLen;
    if (si > 0 && e < seam) return e < 1 || lt < -0.3 ? J[0] : lt > 0.4 ? J[2] : J[1];
    if (lt > 0.55) return ((((bu * len + shine) % 9) + 9) % 9) < 5 ? F[5] : F[4];
    return lt > 0.1 ? F[4] : lt > -0.3 ? F[3] : F[2];
  });
}

/**
 * Its head, facing +x at (x, y): a blind knob with two sucker pits and a crown of hooks. open: 0 shut to 1 splayed, as
 * it gropes; bite: the hooks are down in the sand. ramp: its flesh.
 */
function head(p, x, y, o = {}) {
  const r = 3.2, F = o.ramp ?? FLESH, open = o.open ?? 1, hk = o.hook ?? HOOK, tip = o.tip ?? BILE[5];
  const hooks = o.bite ? [[0.75, 3.4], [1.2, 3.8], [1.7, 3]] : [[-0.8, 3.6], [-0.12, 4.3], [0.55, 3.8]].map(([a, l]) => [a * (0.4 + 0.6 * open), l - (1 - open)]);
  for (const [a, l] of hooks) {
    const ca = cos(a), sa = sin(a), e = r + l - 1.4;
    p.line(x + ca * 1.5, y + sa * 1.5, x + ca * e, y + sa * e, hk);
    p.px(x + ca * (e + 0.9), y + sa * (e + 0.9), tip);
  }
  p.shade(x - r - 1.5, y - r - 1.5, x + r + 1.5, y + r + 1.5, (px, py) => {
    const dx = px - x, dy = py - y, d = hypot(dx, dy);
    if (d > r + 1) return 0;
    if (d > r) return INK;
    const lt = (-dy - dx * 0.4) / r;
    return lt > 0.5 ? F[5] : lt > 0 ? F[4] : lt > -0.5 ? F[3] : F[2];
  });
  if (o.pits !== false) {
    p.px(x - 0.4, y - 0.4, PIT);
    p.px(x + 1.6, y + 0.8, PIT);
  }
}

// ── The worm: sixteen frames, a reach then a pull ──
const WORM = { id: 'ghoul-warden.worm', size: [68, 30], origin: [7, 27], fps: 24, frames: 16, light: 0.5 };
const WB = boxOf(WORM);

function reachFrame(p, j) {
  const S = REACH[j], R = 3.5 - (0.75 * (S - 20)) / 32, lift = LIFT[j], hx = S - 3.6, hy = -(lift + 3.2);
  const bunch = 1 - clamp((S - 20) / 22);
  const pts = [[1, -R * 0.6]];
  for (let x = 3; x <= S - 9; x += 1.5) pts.push([x, -R - bunch * 0.35 * sin(x * 0.95 + j * 1.5) * clamp((x - 3) / 4)]);
  pts.push([S - 6.4, -R - lift * 0.5], [hx, hy]);
  // The wet it lies in, and its own sick light.
  for (let x = -2; x < S - 4; x++) if (rand(x + 40, j >> 1, 7) < 0.5) p.blend(x, 0.5, BILE[2], 0.5);
  lit(p, WB, S * 0.5, -3, S * 0.5 + 5, 8, BILE[3], 0.2);
  lit(p, WB, hx, hy, 8, 7, BILE[3], 0.22);
  if (lift >= 2) {
    // A string of drool from the groping head down to the sand.
    p.line(hx - 1, hy + 3.6, hx - 1, -1, BILE[3], 0.7);
    p.px(hx - 1, -0.5, BILE[4]);
  }
  body(p, pts, { R, stretch: (S - 20) / 32, shine: -j * 2.5 });
  head(p, hx, hy, { open: [0.3, 1, 1, 0.9, 0.7, 0.4, 0, 0][j], bite: j >= 6 });
  if (j >= 6) {
    // The hooks go into the sand: a white snap, and bile kicked on ahead.
    const k = j - 6;
    if (!k) {
      p.px(S + 0.5, -0.5, WHITE);
      p.px(S + 1.5, -1.5, WHITE);
      lit(p, WB, S, -1, 6, 5, BILE[5], 0.5);
    }
    for (let i = 0; i < 5; i++) {
      const a = -0.35 - i * 0.28, d = 3 + k * 2.6 + rand(i, 3) * 2;
      drop(p, S + cos(a) * d, min(-0.5, sin(a) * d * (k ? 0.55 : 1) - 0.5));
    }
  }
}

/** The centre-line of the pull's loop, tail to head. */
function loopLine(S, H, R) {
  const a = TAIL, b = S - HEAD, rise = H - 2 * R, mid = (a + b) / 2, half = (b - a) / 2, pts = [[0.8, -1.7], [2.4, -R + 0.2]];
  for (let i = 0; i <= 30; i++) {
    const th = PI * (1 - i / 30), c = cos(th), s = sin(th);
    pts.push([mid + half * sign(c) * abs(c) ** (2 / SQUARE), -(R + rise * s ** (2 / SQUARE))]);
  }
  pts.push([b + 2.2, -R], [S - 3.6, -3.2]);
  return pts;
}

function pullFrame(p, j) {
  const S = PULL[j], H = LOOP[j], R = 3, a = TAIL, b = S - HEAD, hx = S - 3.6, hy = -3.2, under = -(H - 2 * R) + 0.5;
  // The slime its tail drags through, the light under its belly.
  for (let x = -5; x < S - 4; x++) if (rand(x + 40, j >> 1, 9) < 0.55) p.blend(x, 0.5, BILE[2], 0.5);
  for (let x = -5; x < 1; x++) if (rand(x, j, 2) < 0.7) p.blend(x, -0.5, BILE[x > -3 ? 3 : 2], 0.6);
  lit(p, WB, (a + b) / 2, -H * 0.4, (b - a) / 2 + 6, H * 0.55 + 4, BILE[3], 0.2);
  lit(p, WB, hx, hy, 8, 7, BILE[3], 0.2);
  if (b - a >= 10 && H >= 14) {
    // Strings of mucus from its belly to the sand: they stretch as it rears, then snap and fall.
    const at = [0.3, 0.64], whole = j <= 3;
    for (let i = 0; i < 2; i++) {
      const x = round(a + (b - a) * at[i]) + 0.5;
      if (whole || (i && j === 4)) {
        p.line(x, under, x, -1, BILE[3], (u) => 0.85 - 0.35 * sin(PI * u));
        p.px(x, -0.5, BILE[4]);
        p.px(x, under + 0.5, BILE[4]);
      } else {
        p.line(x, under, x, under + 2, BILE[3], 0.8);
        drop(p, x, min(-0.5, under + 4 + (j - 4) * 4 + i * 2));
      }
    }
    // And what drips off it.
    for (let i = 0; i < 3; i++) {
      const x = round(a + (b - a) * (0.16 + i * 0.3 + rand(i, 5) * 0.1)) + 0.5, fall = ((j * 5 + i * 7) % 11) / 11;
      drop(p, x, min(-0.5, under + 1 + fall * (H - 8)), 0.9);
    }
  }
  body(p, loopLine(S, H, R), { R, stretch: [1, 0.9, 0.8, 0.7, 0.55, 0.4, 0.2, 0][j], shine: -(j + 8) * 2.5 });
  head(p, hx, hy, { bite: true });
  if (!j) for (let i = 0; i < 4; i++) drop(p, S + 3 + i * 1.3 + rand(i, 8), -0.5 - (i % 2));
}

// ── The warning: a band of bile along the whole crawl, as high as what hurts of the worm lying flat ──
const MARK = { id: 'ghoul-warden.mark', size: [32, 12], origin: [0, 10], fps: 8, frames: 8, loop: true, light: 0.5 };
const MB = boxOf(MARK);
/** Where the bile beads up in it, and when in the turn each one swells (it tiles: 32 px on, the same). */
const BEADS = [[2, 0], [6, 2], [9, 1], [13, 3], [16, 2], [20, 0], [23, 3], [26, 1], [29, 2]];
/**
 * Frames 0 to 3: the band 8, 16, 24 and 32 px long, a bright lip of bile at its end (it runs out along the sand with
 * these, and the last tile of a strip is one of them). Frames 4 to 7: whole, beads of bile swelling up out of it and
 * popping, and a swallow running down its thread. Translucent dark green, rimmed dark above and below, a pale thread
 * down its middle: wet ground, not a line.
 */
function markFrame(p, f) {
  const full = f >= 4, W = full ? 32 : [8, 16, 24, 32][f], ph = full ? f - 4 : 0;
  for (let x = 0; x < W; x++) {
    const X = x + 0.5, wob = sin((x / 32) * TAU * 2 + 1) + 0.6 * sin((x / 32) * TAU * 3 + 2);
    // The thread wanders a row up and down; a swallow (a brighter run) goes along it.
    const ty = wob > 0.9 ? -3.5 : -2.5, sw = full && ((((x - ph * 8) % 32) + 32) % 32) < 4;
    const top = wob < -1 ? -5.5 : -6.5;
    p.blend(X, top, INK, 0.85);
    for (let y = top + 1; y < 0; y++) p.blend(X, y, y < -3.5 ? BILE[2] : BILE[1], y < -3.5 ? 0.5 : 0.58);
    p.blend(X, 0.5, INK, 0.9);
    if (wob > 0.3) p.blend(X, 1.5, INK, 0.45);
    p.px(X, ty, sw ? WHITE : BILE[5]);
    p.blend(X, ty + 1, BILE[3], sw ? 0.9 : 0.6);
    if (sw) p.blend(X, ty - 1, BILE[4], 0.7);
    p.shade(x, -9, x + 1, 2, (px, py, o) => {
      if (px <= MB[0] || px >= MB[2]) return;
      o.l = BILE[3];
      o.k = max(0, 1 - abs(py + 3) / 6) ** 2 * (sw ? 0.3 : 0.14);
    });
  }
  if (full) {
    // Beads of bile well up through it, swell over its rim, and pop.
    for (const [bx, off] of BEADS) {
      const q = (ph + off) % 4, X = bx + 0.5;
      if (q === 0) {
        p.px(X, -4.5, BILE[3]);
      } else if (q === 1) {
        p.px(X, -5.5, BILE[3]); p.px(X, -4.5, BILE[4]); p.px(X - 1, -4.5, BILE[3]);
      } else if (q === 2) {
        // Swollen over the rim, dark-ringed, a glint on it.
        for (const [dx, dy] of [[-1, -6.5], [0, -7.5], [1, -6.5], [-2, -5.5], [2, -5.5]]) p.px(X + dx, dy, INK);
        p.px(X - 1, -5.5, BILE[3]); p.px(X, -6.5, BILE[4]); p.px(X + 1, -5.5, BILE[2]); p.px(X, -5.5, BILE[3]); p.px(X - 1, -6.5, WHITE);
      } else {
        // Popped: a dark pock where it was, flecks thrown up.
        p.px(X, -6.5, INK);
        p.dot(X - 1.5, -8.5, BILE[4], 0.9); p.dot(X + 1.5, -8.5, BILE[5], 0.9);
      }
    }
  } else {
    // Its running end: a lip of bile, bright, beading up.
    const E = W - 2;
    for (const [dx, dy] of [[-3, -7.5], [-2, -8.5], [-1, -8.5], [0, -7.5], [1, -6.5], [1, -5.5], [1, -4.5], [1, -3.5], [1, -2.5], [1, -1.5], [1, -0.5]]) p.px(E + dx + 0.5, dy, INK);
    for (let y = -6.5; y < 0; y++) p.px(E + 0.5, y, y < -4 ? BILE[4] : BILE[3]);
    p.px(E - 0.5, -7.5, BILE[5]); p.px(E - 1.5, -7.5, BILE[4]); p.px(E + 0.5, -7.5, BILE[3]); p.px(E - 0.5, -6.5, WHITE); p.px(E - 0.5, -2.5, WHITE);
  }
}

// ── Where its head will bite down, and the ghost of the loop it rears into behind it ──
const TICK = { id: 'ghoul-warden.tick', size: [36, 29], origin: [30, 25], fps: 12, frames: 4, light: 0.5 };
const TB = boxOf(TICK);
/** The ghost loop, as dashes of a centre-line: where it will stand tallest, 20 px over the sand. */
const GHOST = [];
for (let i = 0; i <= 60; i++) {
  if (i % 6 >= 4) continue;
  const th = PI * (1 - i / 60), c = cos(th), s = sin(th);
  GHOST.push([-17 + 10 * sign(c) * abs(c) ** (2 / SQUARE), -(3 + 16 * s ** (2 / SQUARE))]);
}
/**
 * Frame 0 the beat: everything flashes pale, the hooks of the bite splayed. 1 and 2: it falls to dull green and the hooks
 * draw in. 3: at rest, the hooks shut over a puckered pit in the sand.
 */
function tickFrame(p, f) {
  const C = [BILE[5], BILE[3], BILE[2], BILE[2]][f];
  // The loop to come: a 2 px dashed arc, rimmed dark so it holds against brick.
  p.shade(-30, -24, -4, 0, (px, py) => {
    let d = 9;
    for (const [x, y] of GHOST) d = min(d, hypot(px - x, py - y));
    return d < 1.05 ? C : d < 2.1 ? INK : 0;
  });
  if (f < 2) lit(p, TB, -17, -10, 14, 13, BILE[3], f ? 0.2 : 0.4);
  // The bite: a puckered pit in the sand, dark inside, its lip bile green, wrinkles drawn in to it.
  const X = -3, pit = [0.5, 0.75, 0.9, 1][f];
  for (const [dx, dy] of [[-6, -0.5], [-5, 1.5], [5, -0.5], [4, 1.5], [0, 2.5]]) p.line(X + dx * 0.55, 0.5 + dy * 0.4, X + dx, 0.5 + dy, INK, 0.8);
  p.ellipse(X, 0.5, 3.8, 2.1, (d) => (d < 0.55 * pit ? INK : d < 0.8 ? BILE[f ? 3 : 4] : INK));
  p.px(X - 1.5, -0.5, f ? BILE[4] : WHITE);
  // Its hooks round the lip: splayed up and out on the beat, then curling in over the pit.
  for (let i = 0; i < 5; i++) {
    const s = (i - 2) / 2, open = [1, 0.6, 0.25, 0][f];
    const bx = X + s * 3.2, by = -0.6 - (1 - abs(s)) * 0.8;
    const tx = bx + s * (1.5 + 1.5 * open) - s * 2.2 * (1 - open), ty = by - 1.5 - 2.5 * open;
    p.line(bx, by, tx, ty, f ? HOOK : WHITE);
    p.px(tx + (1 - open) * -s, ty - 0.5, f ? BILE[5] : WHITE);
  }
  lit(p, TB, X, -1, 6 + (3 - f), 5 + (3 - f), f ? BILE[3] : BILE[5], [0.6, 0.4, 0.28, 0.18][f]);
  if (!f) {
    // The flash: a short white spike up from the bite, and a ring of light on the sand.
    p.line(X, -3, X, -9, WHITE, (u) => 1 - u * 0.6);
    p.line(X - 6, -0.5, X + 5, -0.5, BILE[4], 0.8);
  }
}

// ── The bracket where it dies: bile welling up into a lip on the sand, its arm drooping back over the strip ──
const END = { id: 'ghoul-warden.end', size: [14, 19], origin: [9, 15], fps: 8, frames: 4, loop: true, light: 0.5 };
const EB = boxOf(END);
function endFrame(p, f) {
  // The shape, cell by cell: a foot spread on the sand, a column 2 wide, an arm at the top sagging back, a bead under it.
  const cells = new Map(), put = (x, y, c) => cells.set(x + ',' + y, [x, y, c]);
  const sag = [0, 1, 1, 0][f];
  for (let x = -4; x <= 3; x++) put(x, -1, abs(x) > 2 ? BILE[2] : BILE[3]);
  for (let x = -2; x <= 2; x++) put(x, -2, BILE[3]);
  for (let y = -12; y <= -3; y++) { put(0, y, BILE[4]); put(1, y, BILE[2]); }
  for (let x = -4; x <= 1; x++) put(x, -13 + (x < -2 ? sag : 0), x < -1 ? BILE[3] : BILE[4]);
  for (let x = -3; x <= 1; x++) put(x, -12 + (x < -2 ? sag : 0), x === 1 ? BILE[2] : BILE[3]);
  // A drop gathers under the arm's end, swells, and lets go.
  const dy = [-11, -10, -9, -5][f];
  put(-4, dy + sag, BILE[f >= 2 ? 4 : 3]);
  if (f === 2) put(-4, dy + 1, BILE[3]);
  for (const [x, y] of cells.values()) for (const [ox, oy] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) if (!cells.has(x + ox + ',' + (y + oy))) p.px(x + ox + 0.5, y + oy + 0.5, INK);
  for (const [x, y, c] of cells.values()) p.px(x + 0.5, y + 0.5, c);
  // A bright bead runs up the column, swallowed into the lip at the top.
  const by = [-3, -6, -9, -12][f];
  p.px(0.5, by + 0.5, WHITE);
  p.px(0.5, by + 1.5, BILE[5]);
  p.px(-1.5, -1.5, BILE[5]); p.px(2.5, -0.5, BILE[4]);
  lit(p, EB, -1, -6, 7, 9, BILE[3], 0.28 + 0.08 * (f % 2));
}

// ── The heave: bile stringing from its jaw to the sand as the warning runs (frame = how far it has run) ──
const HEAVE = { id: 'ghoul-warden.heave', size: [22, 36], origin: [11, 32], fps: 8, frames: 6, light: 0.5 };
const HB = boxOf(HEAVE);
/** Where it comes out of the Cellarer, from where it lands (px): its jaw. */
const JAW = [-3, -27];
function heaveFrame(p, f) {
  const LEN = [[3, 8, 14, 21, 27, 27], [0, 4, 9, 15, 22, 27], [0, 0, 3, 8, 15, 23]];
  // The puddle it makes, and what it lights.
  const w = [0, 0, 2, 4, 6, 8][f];
  if (w) {
    for (let x = -w; x <= w; x++) {
      p.px(x + 0.5, 0.5, INK);
      p.px(x + 0.5, -0.5, abs(x) === w ? BILE[2] : x === -1 || x === 2 ? BILE[5] : BILE[3]);
      if (abs(x) < w - 2 && f >= 4) p.px(x + 0.5, -1.5, x % 3 ? BILE[3] : BILE[4]);
    }
    lit(p, HB, 0.5, -1.5, w + 3, 5, BILE[3], 0.2 + 0.06 * f);
  }
  if (f >= 4) {
    // It seethes: bubbles, and one that has burst.
    const up = f - 4;
    p.px(-2.5, -2.5 - up, BILE[5]); p.px(-3.5, -1.5 - up, BILE[4]); p.px(-1.5, -1.5 - up, BILE[4]);
    p.px(3.5, -2.5, up ? BILE[5] : BILE[4]);
    if (up) { p.dot(1.5, -5.5, BILE[4], 0.9); p.dot(5.5, -4.5, BILE[3], 0.9); p.px(4.5, -3.5, BILE[4]); p.px(2.5, -3.5, BILE[4]); }
  }
  for (let i = 0; i < 3; i++) {
    const L = LEN[i][f];
    if (!L) continue;
    const x0 = JAW[0] + (i - 1) * 2, sway = sin(f * 1.9 + i * 2.1) * 0.8;
    for (let d = 0; d <= L; d++) {
      const u = d / 27, x = x0 + u * (2.5 - (i - 1) * 1.5) + sway * sin(PI * min(1, d / L)) + 0.5, y = JAW[1] + d + 0.5;
      p.px(x, y, d < 2 ? BILE[4] : (d + f) % 6 === 5 ? BILE[4] : BILE[3]);
      if (d === L && L < 27) {
        // The bead it hangs by.
        p.px(x, y + 1, BILE[4]); p.px(x - 1, y + 1, BILE[3]); p.px(x + 1, y + 1, BILE[2]); p.px(x, y + 2, BILE[3]); p.px(x - 1, y, BILE[5]);
      }
    }
  }
  lit(p, HB, JAW[0] + 0.5, JAW[1] + 3, 6, 6, BILE[3], 0.25 + 0.05 * f);
}

// ── The retch: the worm pours out of its jaw in a rope of bile, hits the sand white, and bile flies ──
const RETCH = { id: 'ghoul-warden.retch', size: [66, 46], origin: [28, 42], fps: 16, frames: 10, light: 0.6 };
const RB = boxOf(RETCH);
/** It falls over frames 0 to 2 and lands on frame LANDF (the strike: src/game/combat/banes/ghoul-warden.ts starts it 3/16 s early). */
const LANDF = 3;
/** Where it hits (px from where its tail lands): the middle of the worm as it lies. */
const HIT = 7;
/** The droplets thrown up as it hits: [x, vx, vy] (px, px/s), falling at GRAV px/s². */
const GRAV = 640;
const FLUNG = Array.from({ length: 9 }, (_, i) => {
  const s = i % 2 ? 1 : -1, r = rand(i, 61), q = rand(i, 62);
  return [HIT + s * (2 + r * 5), s * (10 + (i >> 1) * 10 + q * 6), -(58 + ((i * 3) % 5) * 15 + rand(i, 63) * 8)];
});
/** The rope of worm from the jaw: its top and bottom ends (y), drawn as its body, wrapped in bile, its hooks first. */
function rope(p, top, bot, f, head) {
  const pts = [];
  for (let y = top; y <= bot + 0.01; y += 1.5) {
    const u = (y - JAW[1]) / 27;
    pts.push([JAW[0] + (HIT - JAW[0]) * 0.55 * u + 1.4 * sin(y * 0.45 + f * 2.1) * sin(PI * clamp(u * 1.1)), y]);
  }
  if (pts.length < 2) return;
  // The bile it is wrapped in: a green sheath, wider than it, running and dripping off it.
  for (const [x, y] of pts) {
    p.blend(x - 4.5, y, BILE[3], 0.75); p.blend(x + 4.5, y, BILE[3], 0.75);
    if (rand(floor(y), f, 64) < 0.3) p.px(x + (rand(floor(y), 65) < 0.5 ? -5 : 5) + 0.5, y + 1, BILE[4]);
  }
  body(p, pts, { R: 3.3, stretch: 0.5, shine: f * 3, segs: max(2, round(pts.length / 3.5)) });
  if (head) {
    // Its crown comes first, the hooks spread, a white glint.
    const [hx, hy] = pts[pts.length - 1];
    for (const dx of [-3, -1, 1, 3]) p.line(hx + dx * 0.6, hy + 2.5, hx + dx * 1.2, hy + 5, HOOK);
    p.px(hx - 3.6, hy + 5.5, BILE[5]); p.px(hx + 3.6, hy + 5.5, BILE[5]); p.px(hx, hy + 3.5, WHITE);
    p.px(hx - 1, hy + 1, PIT); p.px(hx + 1, hy + 1.5, PIT);
  }
}
function retchFrame(p, f) {
  const k = f - LANDF, tau = (k + 0.5) / 16;
  // The puddle, spreading out as it hits and soaking away.
  const w = f < LANDF ? 3 + f * 2 : 16;
  const wet = f < LANDF ? 0.8 : 1 - clamp((k - 2) / 5);
  if (wet > 0) for (let x = -w; x <= w; x++) {
    const X = HIT + x + 0.5, edge = abs(x) > w - 2;
    p.blend(X, 0.5, INK, 0.7 * wet);
    p.blend(X, -0.5, edge ? BILE[2] : rand(x, 66) < 0.2 ? BILE[4] : BILE[3], 0.9 * wet);
  }
  if (f < LANDF) {
    // The rope comes down: its hooked end first.
    rope(p, JAW[1], JAW[1] + [9, 17, 24][f], f, true);
    lit(p, RB, JAW[0] + 3, JAW[1] + [5, 9, 13][f], 9, 9 + f * 4, BILE[3], 0.3);
    // Strings and drops falling with it.
    for (let i = 0; i < 4; i++) drop(p, JAW[0] + (i - 1.5) * 3 + 0.5, JAW[1] + 4 + ((i * 7 + f * 6) % 20));
    return;
  }
  // What is left of the rope slumps down from its jaw onto the worm, now lying on the sand.
  if (k < 2) rope(p, JAW[1] + [10, 19][k], -3, f, false);
  if (k <= 1) {
    // The hit: two frames of white, a wide crown of bile standing up round it.
    const hot = k === 0, rx = hot ? 15 : 18;
    p.ellipse(HIT, -1.5, rx, hot ? 4.5 : 3.2, (d) => (d < 0.5 ? WHITE : d < 0.78 ? BILE[5] : d < 0.92 ? BILE[4] : BILE[3]), (d) => (hot ? 1 : d < 0.6 ? 0.8 : 1));
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = HIT + sd * (5 + i * 3.6 + k * 3), h = (hot ? 11 : 8) - i * 2.4;
      p.line(x, -2, x + sd * (1 + i * 0.8), -2 - h, hot ? WHITE : BILE[4]);
      p.px(x + sd * (1 + i * 0.8), -3 - h, BILE[5]);
    }
    if (hot) p.line(HIT, -4, HIT, -22, WHITE, (u) => 1 - u * 0.8);
    lit(p, RB, HIT, -4, 26, 14, hot ? WHITE : BILE[4], hot ? 0.75 : 0.45);
  } else lit(p, RB, HIT, -2, 18, 9, BILE[3], 0.3 - (k - 2) * 0.05);
  // The droplets: up, over and down; each splats where it lands and soaks in.
  for (const [x0, vx, vy] of FLUNG) {
    const land = (-2 * vy) / GRAV, t = min(tau, land), x = x0 + vx * t, y = -1 + vy * t + 0.5 * GRAV * t * t;
    if (tau < land) {
      const px0 = x - vx / 40, py0 = y - (vy + GRAV * t) / 40;
      // A fat drop, dark-rimmed below, a tail of bile behind it.
      p.line(px0, py0, x, y, BILE[3]);
      p.px(x, y + 1, INK); p.px(x + sign(vx), y + 1, INK);
      p.px(x + sign(vx), y, BILE[3]);
      p.px(x, y, k < 2 ? WHITE : BILE[5]);
      p.px(x, y - 1, BILE[4]);
    } else {
      const since = tau - land, fade = 1 - clamp((since - 0.12) / 0.2);
      if (fade <= 0) continue;
      // A splat: a star of bile on the sand, a dark stain under it.
      for (let dx = -2; dx <= 2; dx++) p.dot(x + dx, 0.5, INK, fade * 0.9);
      p.dot(x - 2, -0.5, BILE[2], fade); p.dot(x - 1, -0.5, BILE[3], fade); p.dot(x + 1, -0.5, BILE[3], fade); p.dot(x + 2, -0.5, BILE[2], fade);
      p.dot(x, -0.5, since < 0.07 ? WHITE : BILE[4], fade);
      if (since < 0.07) { p.px(x - 2, -2.5, BILE[4]); p.px(x + 2, -2.5, BILE[4]); p.px(x, -1.5, BILE[5]); }
    }
  }
}

// ── The slime it leaves: spent, so never the bile green of the warning. Dark and wet, glinting; dull; crusted ──
const SMEAR = { id: 'ghoul-warden.smear', size: [40, 6], origin: [0, 4], fps: 4, frames: 4, light: 0.4 };
/** Frames 0 and 1: wet, its glints going out (src/game/combat/banes/ghoul-warden.ts shows them over its first 0.5 s). 2: dull. 3: crusted. */
function smearFrame(p, f) {
  for (let x = 0; x < 40; x++) {
    const n = rand(x, 31), m = rand(x >> 1, 32), edge = min(1, x / 4, (39 - x) / 4), keep = [1, 0.92, 0.75, 0.5][f] * (0.55 + 0.45 * edge), X = x + 0.5;
    if (m > keep) continue;
    if (f < 3) {
      p.blend(X, 0.5, INK, f < 2 ? 0.55 : 0.45);
      p.blend(X, -0.5, BILE[1], f < 2 ? 0.9 : 0.7);
      if (f < 2 && n > 0.7 && edge === 1) p.blend(X, -1.5, BILE[1], 0.55);
      // Wet glints, going out.
      if (f === 0 && x % 7 === 3) p.px(X, -0.5, FLESH[4]);
      if (f === 1 && x % 14 === 3) p.px(X, -0.5, FLESH[3]);
    } else {
      p.blend(X, 0.5, INK, 0.3);
      if (n < 0.55) p.blend(X, -0.5, HUSK[1], 0.85);
      if (n > 0.88) p.px(X, -0.5, HUSK[3]);
    }
  }
}

// ── How it dies: rigid, shuddering, apart; its pieces curl and twitch, dry to husks, crumble. Its head lies at the pivot. ──
const SHED = { id: 'ghoul-warden.shed', size: [74, 24], origin: [58, 20], fps: 8, frames: 12, light: 0.5 };
const SB = boxOf(SHED);
/** A proglottid on its own, curled like a cut grub: a ring with a bite out of it, turned to `ang`. */
function curl(p, x, y, r, ang, F, a = 1) {
  p.shade(x - r - 1.5, y - r - 1.5, x + r + 1.5, y + r + 1.5, (px, py, out) => {
    const dx = px - x, dy = py - y, d = hypot(dx, dy);
    if (d > r + 1) return;
    let g = Math.atan2(dy, dx) - ang;
    g -= floor(g / TAU) * TAU;
    const gap = g < 0.95 && d > 0.6;
    out.a = a;
    if (d > r || (gap && g > 0.55) || (d < 0.75 && r > 2)) { out.c = gap && g <= 0.55 ? 0 : INK; if (gap && d > r) out.c = 0; return; }
    if (gap) return;
    const lt = (-dy - dx * 0.4) / r;
    out.c = g > TAU - 0.9 || g < 1.5 ? F[2] : lt > 0.35 ? F[5] ?? F[3] : lt > -0.3 ? F[4] ?? F[3] : F[2];
  });
}
/** The pieces that curl up big, and twitch longest. */
const BIG = [1, 4, 7, 9];
function shedFrame(p, f) {
  // The film of bile it dies in dries under it.
  const film = max(0, 1 - f / 8);
  for (let x = -53; x < 2; x++) {
    const n = rand(x + 90, 3);
    if (n < film * 0.85) p.blend(x + 0.5, 0.5, INK, 0.55);
    if (n < film * 0.7) p.blend(x + 0.5, -0.5, f < 4 ? BILE[1] : HUSK[1], 0.8);
    // A crust line where it lay, pale and broken, left to the end.
    if (f >= 6 && rand(x + 90, 4) < (f >= 10 ? 0.3 : 0.42)) p.dot(x + 0.5, -0.5, HUSK[3], 0.85);
  }
  // A wet stain under each piece that dries grey.
  if (f >= 2) for (let i = 0; i < SEGS; i++) {
    const bx = -49.5 + i * 4.15 + (rand(i, 11) - 0.5) * 3, big = BIG.includes(i), w = big ? 3.5 : 2.2;
    for (let x = -w; x <= w; x++) p.blend(round(bx + x) + 0.5, 0.5, f < 7 ? BILE[1] : HUSK[1], (f < 10 ? 0.9 : 0.6) * (1 - abs(x) / (w + 1)));
  }
  const line = (zig) => {
    const pts = [[-51, -1.6]];
    for (let x = -49; x <= -9; x += 2) pts.push([x, -2.75 + zig * (floor((x + 49) / 4) % 2 ? 1 : -1)]);
    pts.push([-6.4, -2.8], [-3.6, -3.2]);
    return pts;
  };
  if (f === 0) {
    // Rigid: every joint white, a cold light along it.
    lit(p, SB, -27, -3, 32, 9, BILE[5], 0.5);
    body(p, line(0), { R: 2.75, stretch: 1, joint: [BILE[4], WHITE, WHITE], ramp: [FLESH[0], FLESH[2], FLESH[3], FLESH[4], FLESH[5], WHITE] });
    head(p, -3.6, -3.2, { bite: true, ramp: [FLESH[0], FLESH[2], FLESH[3], FLESH[4], FLESH[5], WHITE] });
    return;
  }
  if (f === 1) {
    // It shudders, and tears at every joint.
    lit(p, SB, -27, -3, 30, 8, BILE[3], 0.3);
    body(p, line(1), { R: 2.75, stretch: 1, joint: [INK, JOINT[0], JOINT[1]] });
    head(p, -3.6, -3.8, { open: 1 });
    for (let i = 1; i < SEGS; i++) if (i % 2) drop(p, -51 + i * 4.1 + 0.5, -6.5 - rand(i, 4) * 2);
    return;
  }
  const dry = clamp((f - 6) / 3), F = dry >= 1 ? HUSK : dry > 0 ? [FLESH[0], HUSK[1], HUSK[2], HUSK[3], FLESH[3], FLESH[4]] : FLESH;
  for (let i = 0; i < SEGS; i++) {
    const bx = -49.5 + i * 4.15, r1 = rand(i, 11), r2 = rand(i, 12), late = i === 3 || i === 8;
    if (f === 2) {
      // Apart: each piece jumps, bile between them.
      const x = bx + (r1 - 0.5) * 3, y = -3 - r2 * 5;
      p.shade(x - 3.5, y - 3.5, x + 3.5, y + 3.5, (px, py) => {
        const dx = (px - x) / 2.3, dy = (py - y) / 2.6, d = hypot(dx, dy);
        return d > 1.45 ? 0 : d > 1 ? INK : dy < -0.35 ? FLESH[5] : dy < 0.3 ? FLESH[4] : FLESH[2];
      });
      if (i) drop(p, bx - 2 + 0.5, -1.5 - r1 * 3);
    } else if (f < 10) {
      // Curled on the sand, twitching while there is any life in them; the husks lie still.
      const big = BIG.includes(i), live = f < 6 || ((late || big) && f < 8), tw = live ? rand(i, f, 5) : rand(i, late ? 7 : 5, 5);
      const x = bx + (r1 - 0.5) * 3 + (live && tw > 0.55 ? (tw > 0.8 ? 1 : -1) : 0), hop = live && f === 3 ? r2 * 2 : live && tw > 0.86 ? 1 : 0;
      // The big ones rear up, curled on end, and clench on every other frame while they live.
      const r = (big ? 3.7 : 2.6) * (big && live && (f + i) % 2 ? 0.74 : 1) - dry * 0.6;
      curl(p, round(x) + 0.5, -r - 0.2 - hop, r, 2.2 + r2 * 2.4 + (live ? (tw - 0.5) * 2.6 + (big && (f + i) % 2 ? 1.2 : 0) : 0), F);
    } else {
      // Crumbled: grit, and a breath of dust.
      const keep = f === 10 ? 1 : 0.5;
      for (let k = 0; k < 4; k++) if (rand(i, k, 21) < keep * 0.8) p.px(round(bx + (rand(i, k, 22) - 0.5) * 6) + 0.5, -0.5 - (rand(i, k, 23) < 0.25 && f === 10 ? 1 : 0), HUSK[1 + (k % 3)]);
      if (rand(i, 24) < 0.55) p.disc(bx + (rand(i, 25) - 0.5) * 4 + (f - 10) * (rand(i, 26) - 0.3) * 3, -1.5 - (f - 10) * (1 + rand(i, 27) * 1.5), 1.4 + rand(i, 28) * 1.6 + (f - 10) * 0.8, HUSK[1 + (i % 2)], f === 10 ? 0.24 : 0.11);
    }
  }
  // Its head does not know yet: it drags itself on by its hooks, slower, and stops.
  const hx = -3.6 + [0, 0, 0, 1.5, 3, 4, 4.6, 5, 5, 5][min(9, f)], HF = dry >= 1 ? HUSK : F;
  if (f < 10) head(p, hx, f >= 7 ? -2.9 : -3.2 - (f === 4 ? 0.8 : 0), { open: [0, 0, 1, 0.1, 1, 0.3, 0.8, 0.2, 0, 0][f], bite: f >= 8, ramp: HF.length < 6 ? [HF[0], HF[0], HF[1], HF[2], HF[3], HF[3]] : HF, hook: dry >= 1 ? HUSK[2] : HOOK, tip: dry >= 1 ? HUSK[3] : BILE[5], pits: dry < 1 });
  else for (let k = 0; k < 5; k++) if (f === 10 || k % 2) p.px(round(hx + (rand(k, 41) - 0.5) * 7) + 0.5, -0.5 - (k === 2 && f === 10 ? 1 : 0), HUSK[1 + (k % 3)]);
  if (f >= 2 && f < 6) lit(p, SB, -27, -3, 30, 7, BILE[3], 0.22 - (f - 2) * 0.05);
}

const frame = (fps) => (fn) => (p, t) => fn(p, round(t * fps));

export const ANIMS = [
  { ...WORM, draw: frame(WORM.fps)((p, f) => (f < 8 ? reachFrame(p, f) : pullFrame(p, f - 8))) },
  { ...MARK, draw: frame(MARK.fps)(markFrame) },
  { ...TICK, draw: frame(TICK.fps)(tickFrame) },
  { ...END, draw: frame(END.fps)(endFrame) },
  { ...HEAVE, draw: frame(HEAVE.fps)(heaveFrame) },
  { ...RETCH, draw: frame(RETCH.fps)(retchFrame) },
  { ...SMEAR, draw: frame(SMEAR.fps)(smearFrame) },
  { ...SHED, draw: frame(SHED.fps)(shedFrame) },
];
