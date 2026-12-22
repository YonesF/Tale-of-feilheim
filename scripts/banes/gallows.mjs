// The Gallows King's bane (T-165): the long drop. Written frame by frame on PixelFX core: the condemned he hangs, in a
// soiled linen shift and a sewn sack hood like his own head (two embers for eyes), their feet gone black where the
// blood has pooled; the trapdoor that opens on the sand under each, dripping; the tally scratched beside it; the heels
// smashing into the sand; the body bursting into crows when the rope parts; and what is left. src/game/combat/banes/
// gallows.ts places them.
import { Particles, Lights, P, Rng, sparkle, clamp, mix, hex, rand, ease, TAU } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, round, hypot } = Math;
const H = hex;

// ── Colour: his rust and ember on ink; linen and dead flesh for the hanged, hemp for the rope and the hood ────────
const INK = H('#120b0c');
const SHIFT = ['#1d1418', '#4a4442', '#827a6e', '#b3ab95', '#dad3bb', '#f6f2e2'].map(H);
const SKIN = ['#141221', '#2a2839', '#474558', '#686676', '#8c8890', '#b3aca8'].map(H);
const LIVOR = ['#14080f', '#2f1027', '#52203f', '#7a3a57', '#9c5a6c'].map(H);
const HEMP = ['#1a1110', '#33211b', '#56382a', '#7d563b', '#a67c52', '#c9a574'].map(H);
const SACKC = ['#170e0c', '#2b1b15', '#462b1f', '#68432c', '#8c623d', '#ab8152'].map(H);
const BILE = ['#1c0a08', '#3d140e', '#6a2414', '#9a3c1c', '#c4612c'].map(H);
const WOOD = ['#120b0c', '#261615', '#40261e', '#5f3b29', '#805539', '#a3764e'].map(H);
const CROW = ['#060509', '#141220', '#2a2840', '#46456a', '#7a7ca4'].map(H);
const SAND = ['#3b2f26', '#5e4c3b', '#8c7457', '#b39a78', '#d8c4a0'].map(H);
const ORANGE = H('#ff8a4a');
const AMBER = H('#ffb163');
const HOT = H('#fff0c8');
const RUST = H('#c4501e');
const DEEP = H('#3a0e0a');
const ASH = ['#2e2a2a', '#4a4442', '#6b6460'].map(H);
// The linen one step darker than the bone-beige crowd: the body on SHIFT[2], its highlight SHIFT[3] at most.
const LINEN = SHIFT.slice(0, 4);

/** Keeps whatever an animation paints inside its own canvas. */
function clip(p, [w, h], [ox, oy]) {
  if (p.clipped) return p;
  const x0 = round(p.tx) - ox, y0 = round(p.ty) - oy;
  const inside = (sx, sy) => sx >= x0 && sy >= y0 && sx < x0 + w && sy < y0 + h;
  const put = p.put, add = p.add, bl = p.blendPx;
  p.put = function (sx, sy, c, a) { if (inside(sx, sy)) put.call(this, sx, sy, c, a); };
  p.add = function (sx, sy, c, k) { if (inside(sx, sy)) add.call(this, sx, sy, c, k); };
  p.blendPx = function (sx, sy, c, a) { if (inside(sx, sy)) bl.call(this, sx, sy, c, a); };
  p.clipped = true;
  return p;
}

/** An animation drawn frame by frame: fn(p, f) for its frame f. */
const frames = (id, size, origin, fps, n, fn, o = {}) => ({
  id, size, origin, fps, frames: n, light: o.light ?? 0.55, seed: o.seed ?? 1, loop: Boolean(o.loop),
  draw(p, t) { fn(clip(p, size, origin), min(n - 1, round(t * fps))); },
});

// ── A small sculptor: inked tubes and lumps on a grid, lit from the upper left, painted back to front ─────────────
const shadeOf = (R, nx, ny, bias = 0) => R[clamp(floor((0.52 + 0.44 * (-0.55 * nx - 0.8 * ny) + bias) * R.length), 0, R.length - 1)];

class Fig {
  constructor(x0, y0, w, h) {
    Object.assign(this, { x0, y0, w, h });
    this.c = new Uint32Array(w * h);
  }
  at(x, y) { x = floor(x) - this.x0; y = floor(y) - this.y0; return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x; }
  set(x, y, c) { const i = this.at(x, y); if (i >= 0 && c) this.c[i] = c; }
  get(x, y) { const i = this.at(x, y); return i < 0 ? 0 : this.c[i]; }
  /** A limb through [x, y, r] points: ink laid round it first, then the flesh, shaded as a round. */
  tube(pts, R, o = {}) {
    const { line = true, bias = 0, tone } = o;
    // Each segment over its own box; a cell keeps the segment it lies deepest in.
    const best = new Map();
    for (let k = 0; k < max(1, pts.length - 1); k++) {
      const [x0, y0, r0] = pts[k], [x1, y1, r1] = pts[min(k + 1, pts.length - 1)], E = max(r0, r1) + 1.5;
      const vx = x1 - x0, vy = y1 - y0, L2 = vx * vx + vy * vy;
      for (let Y = floor(min(y0, y1) - E); Y <= max(y0, y1) + E; Y++)
        for (let X = floor(min(x0, x1) - E); X <= max(x0, x1) + E; X++) {
          const px = X + 0.5, py = Y + 0.5, u = L2 ? clamp(((px - x0) * vx + (py - y0) * vy) / L2) : 0;
          const cx = x0 + vx * u, cy = y0 + vy * u, r = r0 + (r1 - r0) * u, d = hypot(px - cx, py - cy), key = Y * 4096 + X, e = best.get(key);
          if (!e || d / r < e[0]) best.set(key, [d / r, X, Y, (px - cx) / r, (py - cy) / r, d, r]);
        }
    }
    const ink = [], fill = [];
    for (const [q, X, Y, nx, ny, d, r] of best.values()) {
      if (q <= 1) fill.push([X, Y, nx, ny]);
      else if (line && d <= r + 1) ink.push([X, Y]);
    }
    for (const [x, y] of ink) this.set(x, y, INK);
    for (const [x, y, nx, ny] of fill) this.set(x, y, tone ? tone(x, y, nx, ny) : shadeOf(R, nx, ny, bias));
  }
  /** A lump: an ellipse turned by rot, shaded as a dome, inked round. */
  ell(cx, cy, rx, ry, R, o = {}) {
    const { line = true, bias = 0, rot = 0, tone } = o, E = max(rx, ry) + 2, c = cos(rot), s = sin(rot);
    const ink = [], fill = [];
    for (let y = floor(cy - E); y <= cy + E; y++)
      for (let x = floor(cx - E); x <= cx + E; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry, d = u * u + v * v;
        if (d <= 1) fill.push([x, y, u * c - v * s, u * s + v * c]);
        else if (line && (u * rx / (rx + 1)) ** 2 + (v * ry / (ry + 1)) ** 2 <= 1) ink.push([x, y]);
      }
    for (const [x, y] of ink) this.set(x, y, INK);
    for (const [x, y, nx, ny] of fill) this.set(x, y, tone ? tone(x, y, nx, ny) : shadeOf(R, nx * 0.95, ny * 0.95, bias));
  }
  /** Light from below on every edge that faces down (the pit's glow), and from the upper left (the moon). */
  rims(under, k, moon, km) {
    const old = this.c.slice(), W = this.w;
    const edge = (x, y) => x < 0 || y < 0 || x >= W || y >= this.h || !old[y * W + x] || old[y * W + x] === INK;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < W; x++) {
        const c = old[y * W + x];
        if (!c || c === INK) continue;
        if (under && edge(x, y + 1)) this.c[y * W + x] = mix(c, under, k);
        else if (moon && (edge(x - 1, y) || edge(x, y - 1))) this.c[y * W + x] = mix(c, moon, km);
      }
  }
  draw(p, a = 1, flash = 0) {
    for (let j = 0; j < this.h; j++)
      for (let i = 0; i < this.w; i++) {
        let c = this.c[j * this.w + i];
        if (!c) continue;
        if (flash) c = mix(c, HOT, c === INK ? flash * 0.35 : flash);
        if (a >= 1) p.px(this.x0 + i, this.y0 + j, c);
        else p.dot(this.x0 + i, this.y0 + j, c, a);
      }
  }
}

// ── The condemned ─────────────────────────────────────────────────────────────────────────────────────────────────
// Local: (0, 0) the tips of the toes, y up negative. A pose: legs [[knee x, y, ankle x, y, toe x, y] far, near],
// stretch (the neck, px), tilt (the head lolls, px), swell (the hood's last breath), flap (hood and hem stream up),
// rope ('taut' | 'slack' | 'shiver' | 'hot'), flash (white), eyes (0..1).
const DANGLE = [[-2.4, -6.5, -2.1, -2.4, -1.7, 0], [2.3, -6.5, 2.1, -2.4, 2.5, 0]];

function rope(p, x, y, kind, len = 96, sway = 0) {
  const solid = 16;
  for (let d = 0; d < len; d++) {
    const yy = y - d, u = d / len;
    let xx = x + sway * d;
    if (kind === 'slack') xx += sin(d * 0.21) * min(6, d * 0.32) * (1 - u * 0.4);
    if (kind === 'shiver') xx += (floor(d / 3) % 2 ? 1 : 0) * (d < 40 ? 1 : 0);
    const a = d < solid ? 1 : clamp(1 - (d - solid) / (len - solid)) ** 1.2;
    if (a <= 0.02) break;
    const twist = (floor(yy) + floor(xx)) % 3 === 0;
    const hot = kind === 'hot' && d < 22;
    p.dot(xx - 1, yy, INK, a);
    p.dot(xx + 2, yy, INK, a);
    p.dot(xx, yy, hot ? HOT : twist ? HEMP[2] : HEMP[4], a);
    p.dot(xx + 1, yy, hot ? AMBER : twist ? HEMP[1] : HEMP[3], a);
    if (hot && d % 3 === 0) p.glow(xx + 0.5, yy, 4, ORANGE, 0.25);
  }
}

function condemned(p, o = {}) {
  const { legs = DANGLE, stretch = 0, tilt = 0, swell = 0, flap = 0, flash = 0, eyes = 0.5, ropeKind = 'taut', ropeLen = 96, sway = 0, hem = 0, cracks = 0, noRope = false, bile = 0, fingers = 0, drip = -1 } = o;
  const f = new Fig(-16, -44, 32, 48);
  const hip = -11.5;
  const leg = (s, L) => {
    const [kx, ky, ax, ay, tx, ty] = L, hx = s * 2.1;
    f.tube([[hx, hip, 2], [kx, ky, 1.6], [ax, ay, 1.2]], SKIN, { tone: (x, y, nx, ny) => shadeOf(y > ay - 2.5 ? LIVOR : SKIN, nx, ny, 0.05) });
    f.tube([[ax, ay, 1.2], [tx, ty - 0.4, 0.9]], LIVOR, { bias: 0.1 });
  };
  const arm = (s) => {
    f.tube([[s * 4.6, -21.5, 1.6], [s * 5.6, -17, 1.4], [s * 3.4, -13.8, 1.1]], LINEN, { bias: s < 0 ? 0.08 : -0.12 });
    // Bound hands, the fingers working at the rope: grey-blue, one twitching a pixel out.
    const hx0 = round(s * 3.4 - 0.5);
    f.set(hx0, -12, INK); f.set(hx0, -12.9, SKIN[3]);
    f.set(hx0 + (fingers ? s : 0), -11, SKIN[4]); f.set(hx0 + (fingers ? s : 0), -10, INK);
  };
  // The far side, then the shift, then the near side.
  leg(-1, legs[0]);
  arm(1);
  const hemY = -8 - hem;
  f.tube([[0, hemY, 4.4], [0, -15, 4.1], [0, -19.5, 4.6], [0, -22, 4.2]], LINEN, { tone: (x, y, nx, ny) => {
    // Soiled: a brown tide mark at the hem, a dark wet run down the front from the mouth; after the snap a black-red
    // stain of bile spreads from the throat down the front.
    const c = shadeOf(LINEN, nx, ny);
    if (y > hemY - 2.2) return mix(c, BILE[2], 0.6);
    const run = abs(x + 0.5 - tilt * 0.3);
    if (bile && run < 1.2 + bile * 2.4 - (y + 22) * 0.08 && y < -22 + bile * 11 + rand(x, 2, 7) * 2) return mix(c, run < 1.4 ? BILE[1] : BILE[2], 0.8);
    if (run < 0.9 && y < -14 && rand(x, y, 3) > 0.35) return mix(c, BILE[1], 0.7);
    return c;
  } });
  // The hem frays: ragged teeth, lifted when it falls.
  for (let x = -4; x <= 3; x++) if (rand(x, 11) > 0.45) { f.set(x, hemY + 4.4 + (flap ? -1 : 0), INK); f.set(x, hemY + 3.4 + (flap ? -1 : 0), mix(SHIFT[1], BILE[2], 0.6)); }
  if (flap) for (const s of [-1, 1]) f.tube([[s * 4, hemY + 2, 1.4], [s * (6.5 + flap * 1.5), hemY - 3 - flap * 2, 0.6]], LINEN, { bias: -0.1 });
  leg(1, legs[1]);
  arm(-1);
  // His rope binds their arms.
  for (let x = -6; x <= 6; x++) { f.set(x, -16, (x & 1) ? HEMP[3] : HEMP[4]); f.set(x, -15, INK); }
  // The neck: drawn out a few pixels too long, bruised where the rope bit.
  const hx = tilt, hy = -27.5 - stretch;
  // After the snap it is drawn out, livid, a crease of ink where the rope cut, a knuckle of bone under the skin.
  const long = stretch > 4;
  f.tube([[0, -21.5, 1.9], [hx * 0.55, hy + 3.5, long ? 1.3 : 1.5]], long ? LIVOR.slice(1) : SKIN, { tone: long ? undefined : (x, y, nx, ny) => shadeOf(y < -23.5 - stretch * 0.4 ? LIVOR : SKIN, nx, ny, 0.12) });
  if (long) {
    const cy = round(hy + 4.6);
    for (let x = -2; x <= 2; x++) if (f.get(hx * 0.55 + x, cy)) f.set(hx * 0.55 + x, cy, INK);
    f.set(round(hx * 0.35), round(-24.5 - stretch * 0.3), SHIFT[4]);
    f.set(round(hx * 0.35) + 1, round(-24.5 - stretch * 0.3), BILE[3]);
  }
  // The hood: a sewn sack, gathered at the throat by the noose.
  const rx = 4.4 + swell * 0.9, ry = 4.8 + swell * 0.8;
    f.ell(hx, hy, rx, ry, SACKC, { rot: tilt * 0.12, bias: 0.06 });
  f.tube([[hx - 3.6, hy + 3.6, 1.3], [hx + 3.4, hy + 4.2, 1.3]], SACKC, { bias: -0.15 });
  // The seam and its stitches.
  for (let y = -3; y <= 3; y++) f.set(hx - 0.5 + y * 0.12 * tilt, hy + y, HEMP[1]);
  for (const y of [-2, 0, 2]) { f.set(hx - 1.5, hy + y, HEMP[1]); f.set(hx + 0.5, hy + y, HEMP[1]); }
  // A wet mouth soaking through.
  for (const [dx, dy] of [[-1, 2], [0, 2], [1, 2], [0, 3], [-1, 3]]) f.set(hx + dx + 0.6, hy + dy, BILE[1]);
  // Two holes, and in them his fire.
  // His embers: a 2x1 core, amber with a white-hot inner pixel, inked under (dimmer once it hangs still).
  const eyeA = eyes > 0.3 ? AMBER : ORANGE, eyeH = eyes > 0.3 ? HOT : AMBER;
  for (const [ex, s] of [[-2.7, 1], [1.1, -1]]) {
    f.set(hx + ex, hy - 0.6, s > 0 ? eyeA : eyeH); f.set(hx + ex + 1, hy - 0.6, s > 0 ? eyeH : eyeA);
    f.set(hx + ex, hy + 0.4, INK); f.set(hx + ex + 1, hy + 0.4, INK);
  }
  // The hangman's knot, at the side of the head.
  const kx = hx + 4.6, ky = hy + 1.5;
  f.tube([[kx, ky + 2.5, 1.7], [kx + 0.3, ky - 3, 1.7]], HEMP, { tone: (x, y, nx, ny) => ((floor(y) & 1) ? shadeOf(HEMP, nx, ny, 0.1) : shadeOf(HEMP, nx, ny, -0.18)) });
  if (cracks) {
    // It splits: his fire in their ribs, breaking out through the linen.
    for (const [x0, y0, x1, y1] of [[-3, -20, 1, -14], [1, -14, 3, -18], [-1, -17, -3, -11], [2, -21, 0, -16]])
      for (let u = 0; u <= 1; u += 0.15) f.set(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, u > 0.3 && u < 0.7 ? RUST : DEEP);
  }
  f.rims(mix(ORANGE, RUST, 0.3), 0.62, SHIFT[3], 0.3);
  if (!noRope) rope(p, round(kx - 0.5), round(ky - 5), ropeKind, ropeLen, sway);
  f.draw(p, 1, flash);
  // Light: the embers in the hood, a warm pool under the body from the pit below.
  for (const ex of [-1.7, 2.1]) p.glow(hx + ex, hy - 0.2, 4, ORANGE, 0.3 + eyes * 0.25);
  // What runs off them: bile beading at the toes and the hood's hem, a drop falling (drip: its fall, 0..1).
  if (drip >= 0) {
    const ty = round(1 + drip * 3);
    p.px(0, 1, BILE[3]); if (drip > 0.3) { p.px(0, ty, BILE[3]); p.px(0, ty + 1, BILE[2]); p.px(-1, ty, INK); p.px(1, ty, INK); }
    const hy0 = round(hy + 5.5), hdx = round(hx - 3);
    p.px(hdx, hy0, BILE[2]); p.px(hdx, hy0 + 1 + round(drip * 2), BILE[3]);
  }
  if (flash) {
    sparkle(p, hx * 0.5, -23 - stretch, 4 + flash * 3, HOT, AMBER, 0.6 * flash);
    p.glow(0, -16, 18, ORANGE, 0.35 * flash);
  }
  if (cracks) p.glow(0, -17, 7, RUST, 0.3);
}

// Poses, frame by frame: 0-1 hanging and twitching, 2 the last breath, 3-4 the fall, 5 the snap (hero), 6 after it,
// 7-8 the jig going up, 9 bouncing down, 10 yanked up, 11 hanging still.
const POSES = [
  { legs: DANGLE, tilt: 0.6, eyes: 0.4, drip: 0.1 },
  { legs: [DANGLE[0], [3.2, -7.5, 4.6, -3.8, 6.2, -2.2]], tilt: 1, eyes: 0.5, sway: -0.012, fingers: 1, drip: 0.7 },
  { legs: [[-1.6, -6.5, -1.2, -2.4, -0.8, 0], [1.6, -6.5, 1.2, -2.4, 1.6, 0]], tilt: 0.2, swell: 1, eyes: 1, fingers: 1, drip: 0.4 },
  { legs: [[-1.6, -6.2, -1.3, -2.2, -1, 0], [1.6, -6.2, 1.3, -2.2, 1.7, 0]], flap: 1, hem: 1, eyes: 0.8, ropeKind: 'slack' },
  { legs: [[-1.9, -6.2, -1.6, -2.2, -1.4, 0], [1.8, -6.2, 1.5, -2.2, 2, 0]], flap: 1.6, hem: 1.4, eyes: 0.8, ropeKind: 'slack', tilt: -0.4 },
  { legs: [[-3.6, -6, -2.2, -2.6, -1.6, 0], [3.6, -6, 2.4, -2.6, 2.8, 0]], stretch: 6, tilt: 2.4, flash: 0.4, eyes: 1, ropeKind: 'hot' },
  { legs: [[-3.4, -6.2, -2.2, -2.6, -1.6, 0], [3.4, -6.2, 2.4, -2.6, 2.8, 0]], stretch: 8, tilt: 2.6, eyes: 0.7, ropeKind: 'shiver', bile: 0.3 },
  { legs: [[-5, -9.5, -7.4, -6, -9.2, -5.2], [2.2, -6.5, 2.2, -2.4, 2.8, 0]], stretch: 8, tilt: 2.2, eyes: 0.6, bile: 0.5, fingers: 1 },
  { legs: [[-2.2, -6.5, -2.2, -2.4, -1.8, 0], [5, -9.5, 7.4, -6, 9.2, -5.2]], stretch: 8, tilt: 2.8, eyes: 0.6, bile: 0.55 },
  { legs: [[-1.4, -6.5, -1.1, -2.4, -0.7, 0], [1.4, -6.5, 1.1, -2.4, 1.5, 0]], stretch: 8, tilt: 3, flap: 0.6, eyes: 0.5, bile: 0.65, drip: 0.5 },
  { legs: [[-3.8, -8.2, -2.6, -4.2, -3.2, -2.2], [3.8, -8.2, 2.6, -4.2, 3.6, -2.2]], stretch: 8, tilt: 2.4, eyes: 0.5, ropeKind: 'shiver', bile: 0.8, fingers: 1 },
  { legs: [DANGLE[0], [2.5, -6.6, 2.8, -2.6, 3.8, -0.6]], stretch: 8, tilt: 3.4, eyes: 0.25, bile: 1, drip: 0.9 },
];
const hanged = (p, f) => condemned(p, POSES[f]);

// ── The trapdoor on the sand under each, and the drip that finds it ─────────────────────────────────────────────
// 0-2 the doors open, 3-6 open and dripping (the warning), 7 white-hot (it drops now), 8-9 open (it still hurts),
// 10-13 as 3-6 for the next to drop: its posts stand taller and burn brighter. Its edges sit at ±7 px, just outside
// the body's hurt (±5), so the trapdoors of neighbouring columns stand apart with a dark seam between.
const HANG = 78;
function trap(p, f) {
  const next = f >= 10;
  if (next) f -= 7;
  const open = f === 0 ? 0 : f === 1 ? 0.5 : 1, hot = f === 7, live = f >= 8, beat = f >= 3 && f <= 6 ? (f - 3) / 4 : 0;
  const pulse = live ? (f === 8 ? 1 : 0.75) : 0.75 + 0.25 * sin(beat * TAU);
  const W = 8, PW = 2 + open * 4;
  // The light of the pit, standing up the column the body will fall through.
  p.glow(0, -2, 20, ORANGE, (hot ? 0.6 : live ? 0.34 : 0.22 + open * 0.14) * pulse);
  for (let y = 0; y > -34; y -= 4) p.glow(0, y, 8, ORANGE, (hot ? 0.18 : live ? 0.08 : 0.08) * (1 + y / 40) * open);
  // The frame: ink, the doors hinged down, a lip of rust-hot wood round the pit.
  for (let y = -3; y <= 3; y++)
    for (let x = -W; x < W; x++) {
      const ax = abs(x + 0.5), e = ax > W - 1 || y === -3 || y === 3;
      if (e) { p.px(x, y, INK); continue; }
      if (ax < PW - 1.5 && y > -2 && y < 2) {
        // Down into the dark: his fire far below.
        const d = ax / PW;
        p.px(x, y, y === 1 ? (d < 0.45 ? RUST : DEEP) : y === 0 ? (d < 0.3 ? DEEP : INK) : INK);
      } else if (ax < PW + 0.5) p.px(x, y, hot ? (y < 0 ? HOT : AMBER) : y < -1 ? AMBER : y > 1 ? RUST : ORANGE);
      else p.px(x, y, y === -2 ? WOOD[4] : y === 2 ? WOOD[1] : (x & 3) === 0 ? WOOD[1] : WOOD[3]);
    }
  if (!open) {
    // Shut: a crack of fire between the leaves.
    for (let y = -2; y <= 2; y++) { p.px(-1, y, ORANGE); p.px(0, y, y < 1 ? HOT : AMBER); }
    p.glow(0, 0, 9, ORANGE, 0.5);
  }
  // The cross over it, white-hot, on an ink line: where it lands.
  if (open >= 1) {
    const cx = live ? ORANGE : hot ? HOT : mix(AMBER, HOT, pulse - 0.5), w = 5;
    const yA = (i) => round(-2 + ((i + w) / (2 * w)) * 4), yB = (i) => round(2 - ((i + w) / (2 * w)) * 4);
    for (let i = -w; i <= w; i++) { p.px(i, yA(i) - 1, INK); p.px(i, yB(i) - 1, INK); }
    for (let i = -w; i <= w; i++) { p.px(i, yA(i), cx); p.px(i, yB(i), cx); }
    p.px(0, 0, HOT);
    p.glow(0, 0, 8, hot ? HOT : AMBER, hot ? 0.6 : 0.28 * pulse);
  }
  // Posts of light at its edges, as tall as the danger: short while it waits, full height as it drops.
  const post = hot ? 34 : live ? 16 : next ? 16 : f >= 3 ? 9 : 0;
  for (const s of [-1, 1]) {
    const x = s * (W - 1.5);
    for (let y = -4; y > -4 - post; y--) {
      const u = (-4 - y) / max(1, post);
      p.px(x + s, y, INK);
      p.dot(x, y, u < 0.15 && (hot || next) ? HOT : u < (next ? 0.7 : 0.5) ? AMBER : ORANGE, clamp(1.3 - u));
    }
    if (next) p.glow(x, -10, 5, AMBER, 0.3 * pulse);
  }
  if (hot) p.glow(0, -12, 16, ORANGE, 0.45);
  if (f < 3 || f > 6) return;
  // The warning's own: what drips from the toes far above, and sparks rising up the column.
  for (let j = 0; j < 3; j++) {
    const u = (beat + j / 3) % 1, y = round(-HANG + 2 + (HANG - 6) * u * u), x = j === 1 ? 0 : -1, len = 2 + floor(u * 4);
    for (let k = -1; k <= len; k++) { p.px(x - 1, y - k, INK); p.px(x + 2, y - k, INK); }
    p.px(x, y - len - 1, INK); p.px(x + 1, y - len - 1, INK);
    for (let k = 0; k < len; k++) { p.px(x, y - k, k < 2 ? BILE[3] : BILE[2]); p.px(x + 1, y - k, BILE[1]); }
    p.px(x, y + 1, INK); p.px(x + 1, y + 1, INK);
    p.px(x, y, AMBER);
  }
  // The thread of it still hanging from the toes.
  for (let y = -HANG + 1; y < -HANG + 5 + floor(beat * 4); y++) { p.px(0, y, y & 1 ? BILE[3] : BILE[2]); p.px(1, y, INK); p.px(-1, y, INK); }
  for (let j = 0; j < 4; j++) {
    const u = (beat + j / 4) % 1, y = -4 - u * 30, x = (j % 2 ? -1 : 1) * (3 + 1.5 * sin(u * 5 + j));
    p.dot(x, y, u < 0.5 ? AMBER : ORANGE, 1 - u);
    p.glow(x, y, 2, ORANGE, 0.3 * (1 - u));
  }
  // A splash of it on the lip.
  if (beat < 0.3) for (const s of [-1, 1]) { p.px(s * 2, -4, BILE[3]); p.px(s * 3, -5, BILE[2]); }
}

// ── The tally scratched in the sand: which drops first ───────────────────────────────────────────────────────────
function tally(p, f) {
  const n = f + 1;
  // Each scratch 2 px wide, amber burning to white-hot, on a backing of ink.
  const gouge = (x0, y0, x1, y1) => {
    for (let u = 0; u <= 1; u += 0.1) { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 2; dx++) p.px(x + dx, y + dy, INK); }
    for (let u = 0; u <= 1; u += 0.1) { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u; p.px(x, y, u < 0.45 ? HOT : AMBER); p.px(x + 1, y, AMBER); }
  };
  const k = min(4, n);
  for (let i = 0; i < k; i++) {
    const x = round((i - (k - 1) / 2) * 4.4);
    gouge(x, 1.5, x - 0.6, 7.5);
  }
  if (n === 5) gouge(-8, 6.5, 7, 2);
  p.glow(0, 4, 8, ORANGE, 0.2);
}

// ── Heels into the sand: a flash, a ring of dust, grit and ichor thrown up, a black feather or two ───────────────
function slam(o) {
  const R = new Rng(o.seed), floorY = () => 0;
  const ps = new Particles({ rng: R, ground: floorY, sparks: ['#fff0c8', '#ffb163', '#ff8a4a', '#9a3c1c'] }), lights = new Lights();
  lights.add(0, -3, 26, ORANGE, 0.7, 0.3);
  lights.add(0, -2, 10, HOT, 0.8, 0.08);
  for (let i = 0; i < 26; i++) {
    const u = R.range(-1, 1), a = -PI / 2 + u * 1.05, sp = R.range(60, 175) * (1 - 0.35 * abs(u));
    ps.spawn(P.GRIT, u * 4, -1, cos(a) * sp, sin(a) * sp, R.range(0.25, 0.5), R.pick([SAND[1], SAND[2], SAND[3], SAND[2]]), R.chance(0.4) ? 2 : 1);
  }
  for (let i = 0; i < 9; i++) {
    const u = R.range(-1, 1), a = -PI / 2 + u * 0.8, sp = R.range(70, 150);
    ps.spawn(P.GRIT, u * 2, -2, cos(a) * sp, sin(a) * sp, R.range(0.3, 0.5), R.pick([BILE[1], BILE[2], BILE[3]]), 2);
  }
  for (let i = 0; i < 7; i++) ps.spawn(P.SPARK, R.range(-2, 2), -2, R.range(-120, 120), -R.range(40, 140), R.range(0.08, 0.2));
  for (let i = 0; i < 10; i++) { const s = R.sign(); ps.spawn(P.DUST, s * R.range(1, 6), -R.range(1, 4), s * R.range(25, 70), -R.range(4, 22), R.range(0.3, 0.5), SAND[2], R.range(2.4, 4.2)); }
  const feathers = [0, 1, 2].map(() => ({ x: R.range(-4, 4), y: -R.range(3, 8), vx: R.range(-40, 40), vy: -R.range(30, 70), a: R.range(0, TAU), va: R.range(-8, 8) }));
  // A heel bone splits: two splinters spin out low along the sand.
  const bones = [-1, 1].map((s) => ({ x: s * 2, y: -2, vx: s * R.range(55, 85), vy: -R.range(45, 75), a: R.range(0, TAU), va: s * R.range(14, 22) }));
  // A wet arc of bile flung out to each side, beading where it lands.
  const arc = [];
  for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, u = R.range(0.2, 1); arc.push({ s, u, sp: R.range(26, 30), d: R.range(0, 0.04) }); }
  let t = 0;
  return {
    update(dt) {
      t += dt; ps.update(dt); lights.update(dt);
      for (const b of bones) { if (b.y >= -0.5 && b.vy > 0) { b.vx *= 0.5; b.vy = 0; b.va *= 0.3; } b.vy += 300 * dt; b.x += b.vx * dt; b.y = min(-0.5, b.y + b.vy * dt); b.a += b.va * dt; }
      for (const q of feathers) { q.vy += 260 * dt; q.vx *= 1 - 3 * dt; q.vy *= 1 - 4 * dt; q.x += q.vx * dt + sin(t * 9 + q.a) * 6 * dt; q.y = min(-0.5, q.y + q.vy * dt); q.a += q.va * dt; }
    },
    draw(p) {
      clip(p, [64, 34], [32, 26]);
      // The ring the heels knock out along the sand.
      const r = 4 + 22 * ease.outQuart(clamp(t / 0.3)), k = 1 - clamp(t / 0.36);
      if (k > 0) for (let a = 0; a < TAU; a += 0.06) { const y = sin(a) * r * 0.16; p.dot(cos(a) * r, y + 1, sin(a) < 0 ? SAND[4] : SAND[3], k * (sin(a) < 0 ? 0.8 : 1)); }
      ps.draw(p, 'back');
      ps.draw(p, 'front');
      for (const q of feathers) {
        const ca = cos(q.a), sa = sin(q.a), fa = 1 - clamp((t - 0.3) / 0.2);
        for (let d = -2; d <= 2; d++) p.dot(q.x + ca * d, q.y + sa * d * 0.6, d === 2 ? CROW[3] : CROW[1], fa);
      }
      // The bile: an arc out and down to each side, a wet bead left on the sand where each drop came down.
      for (const q of arc) {
        const v = clamp((t - q.d) / 0.28);
        if (v <= 0) continue;
        const x = q.s * (3 + q.sp * q.u * v), y = -2 - 9 * q.u * sin(PI * v) + 2 * v;
        if (v < 1) { p.dot(x, y, INK, 0.8); p.dot(x, y - 1, q.u > 0.6 ? BILE[4] : BILE[3], 1); }
        else { const a = 1 - clamp((t - 0.36) / 0.14); p.dot(x, 0, BILE[2], a); p.dot(x + q.s, 0, BILE[1], a * 0.8); }
      }
      for (const b of bones) {
        const ca = cos(b.a), sa = sin(b.a), a = 1 - clamp((t - 0.38) / 0.12);
        for (let d = -1.5; d <= 1.5; d += 0.5) p.dot(b.x + ca * d, b.y + sa * d + 1, INK, a);
        for (let d = -1.5; d <= 1.5; d += 0.5) p.dot(b.x + ca * d, b.y + sa * d, d > 0.8 ? LIVOR[3] : SHIFT[4], a);
      }
      if (t < 0.06) { p.disc(0, -2, 6 - t * 40, HOT, 0.9); p.glow(0, -2, 14, HOT, 0.6); }
      lights.draw(p);
    },
  };
}

// A crow climbing away, seen from below, the four beats of its wings (wingspan 7): k its black, h the light from the
// pit on the leading edge of each wing, e its ember eyes.
const CROW_FLAP = [
  ['h.....h', 'kh...hk', '.kkekk.', '..kkk..', '...k...'],
  ['.h...h.', 'hkh.hkh', 'k.kek.k', '..kkk..', '...k...'],
  ['..hkh..', '.hkekh.', 'hk.k.kh', 'k..k..k', '.......'],
  ['.h...h.', 'hkh.hkh', 'k.kek.k', '..kkk..', '...k...'],
];
const CROW_HI = mix(CROW[4], AMBER, 0.35);
function crow(p, x, y, pose, d, a) {
  CROW_FLAP[pose].forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.') continue;
      p.dot(x + (i - 3) * d, y + j - 2, ch === 'h' ? CROW_HI : ch === 'e' ? ORANGE : CROW[0], a);
    }
  });
}

// ── The rope parts: the shift tears open on dull embers, black feathers burst out of it, it is crows; rags and ichor
// fall, ash hangs, the empty noose is drawn back up. Nothing white-hot here: white is the snap's, and this does not hurt.
const CUT_H = 23;
function crows(o) {
  const R = new Rng(o.seed), ground = () => CUT_H;
  const ps = new Particles({ rng: R, ground }), lights = new Lights();
  lights.add(0, -16, 14, RUST, 0.35, 0.3);
  const flock = [];
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, a = -PI / 2 + side * R.range(0.25, 1.1);
    flock.push({ x: R.range(-3, 3), y: -R.range(10, 22), vx: cos(a) * R.range(45, 85), vy: sin(a) * R.range(40, 75), ph: R.range(0, 1), fr: R.range(7, 10), delay: R.range(0, 0.12) });
  }
  // A few clots of ember carried up under three of the crows, thinning out by the sixth frame.
  const clots = [0, 3, 6].map((k) => ({ k, bits: [0, 1, 2, 3].map(() => [R.range(-2, 2), R.range(2, 5), R.pick([RUST, DEEP, RUST])]) }));
  const rags = [];
  for (let i = 0; i < 4; i++) rags.push({ x: R.range(-4, 4), y: -R.range(6, 20), vx: R.range(-50, 50), vy: -R.range(20, 80), a: R.range(0, TAU), va: R.range(-10, 10), s: R.range(2, 3), c: R.pick([SHIFT[2], SHIFT[3], LIVOR[3]]), rest: false });
  for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; ps.spawn(P.GRIT, s * R.range(1, 3), -R.range(10, 16), s * R.range(20, 50), -R.range(10, 40), R.range(0.5, 0.7), R.pick([BILE[2], BILE[3], LIVOR[2]]), 2); }
  for (let i = 0; i < 6; i++) ps.spawn(P.SMOKE, R.range(-3, 3), -R.range(10, 22), R.range(-25, 25), -R.range(10, 35), R.range(0.6, 0.9), R.pick(ASH), R.range(3.5, 5.5));
  const feathers = [];
  for (let i = 0; i < 7; i++) feathers.push({ x: R.range(-4, 4), y: -R.range(12, 22), vx: R.range(-60, 60), vy: -R.range(20, 70), a: R.range(0, TAU), ph: R.range(0, TAU), delay: R.range(0, 0.15) });
  let t = 0;
  const W = 80, Hh = 112, OX = 40, OY = 82;
  const fade = (x, y) => clamp(min(x + OX, W - OX - x - 1, y + OY) / 8);
  return {
    update(dt) {
      t += dt; ps.update(dt); lights.update(dt);
      for (const c of flock) {
        if ((c.delay -= dt) > 0) continue;
        c.vy -= 25 * dt; c.vx *= 1 - 0.8 * dt; c.vy *= 1 - 0.6 * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      }
      for (const r of rags) {
        if (r.rest) continue;
        r.vy += 520 * dt; r.vx *= 1 - 2.5 * dt; r.vy *= 1 - 1.5 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.va * dt;
        if (r.y >= CUT_H - 0.5) { r.y = CUT_H - 0.5; r.rest = true; }
      }
      for (const q of feathers) {
        if ((q.delay -= dt) > 0) continue;
        q.vy += 160 * dt; q.vx *= 1 - 3 * dt; q.vy *= 1 - 5 * dt;
        q.x += q.vx * dt + sin(t * 7 + q.ph) * 9 * dt; q.y = min(CUT_H - 0.5, q.y + q.vy * dt); q.a = sin(t * 6 + q.ph) * 0.9;
      }
    },
    draw(p) {
      clip(p, [W, Hh], [OX, OY]);
      // The noose, empty now, frayed, drawn back up into the dark.
      const ny = -33 - 120 * ease.inQuad(clamp(t / 0.8)), na = 1 - clamp((t - 0.45) / 0.35);
      if (na > 0) {
        rope(p, 3, ny - 4, 'taut', 60, 0);
        for (let a = 0; a < TAU; a += 0.25) { const x = 3.5 + cos(a) * 3.2, y = ny + 1 + sin(a) * 3.8; p.dot(x, y, INK, na); p.dot(x + 0.5, y + 0.5, sin(a) < 0 ? HEMP[4] : HEMP[2], na); }
        for (let i = 0; i < 4; i++) p.dot(3 + i * 0.6 - 1, ny + 5 + i, HEMP[3], na);
      }
      // First, for a moment, the body: its linen split on dull embers, black feathers already pushing out of the tears.
      if (t < 0.12) {
        condemned(p, { ...POSES[11], cracks: 1, noRope: true });
        for (const [x, y, d] of [[-3, -17, -1], [2, -19, 1], [0, -13, -1], [3, -14, 1]]) {
          const k = clamp(t / 0.1);
          for (let i = 0; i < 3; i++) p.dot(x + d * i * (0.6 + k), y - i * 0.5 - k * 2, i === 2 ? CROW[3] : CROW[0], 1);
        }
      }
      if (t < 0.16) p.disc(0, -16, 3 + t * 35, ASH[0], 0.6 - t * 3);
      ps.draw(p, 'back');
      for (const r of rags) {
        const ca = cos(r.a), sa = sin(r.a), a = 1 - clamp((t - 0.6) / 0.25);
        for (let d = -r.s; d <= r.s; d += 0.5) { p.dot(r.x + ca * d, r.y + sa * d, r.c, a); p.dot(r.x + ca * d, r.y + sa * d + 1, INK, a); }
      }
      ps.draw(p, 'front');
      for (const q of feathers) {
        if (q.delay > 0) continue;
        const a = 1 - clamp((t - 0.7) / 0.25), ca = cos(q.a + PI / 2), sa = sin(q.a + PI / 2);
        for (let d = -2; d <= 2; d++) p.dot(q.x + ca * d, q.y + sa * d, d === -2 ? CROW[3] : CROW[0], a);
      }
      // The crows: big, black, the pit's light on their wings, fading as they climb away.
      for (const c of flock) {
        if (c.delay > 0) continue;
        const a = fade(c.x, c.y) * (1 - clamp((t - 0.7) / 0.28));
        if (a <= 0) continue;
        crow(p, round(c.x), round(c.y), floor((t * c.fr + c.ph) * 4) % 4, c.vx < 0 ? -1 : 1, a);
      }
      // Ember clots carried up under three of them, dying by the sixth frame.
      for (const { k, bits } of clots) {
        const c = flock[k], a = 1 - clamp((t - 0.25) / 0.3);
        if (c.delay > 0 || a <= 0) continue;
        for (const [dx, dy, col] of bits) p.dot(c.x + dx, c.y + dy + t * 10, col, a);
      }
      lights.draw(p);
    },
  };
}

// ── What is left on the sand: a wet stain, the gouges of the heels, the hood with its embers going out ───────────
// 0-7 over about 2.5 s: wet and shining, then drying; a crow comes down to pick at the hood, and goes.
const PECK = [
  ['.....kk.', '....kkeb', '.hkkkkk.', 'kkkkkk..', '..k.k...'],
  ['........', '.hkkkk..', 'kkkkkkkk', '..k.k.eb', '..k.k...'],
];
function stain(p, f) {
  const a = f < 4 ? 1 : f === 4 ? 0.85 : f === 5 ? 0.65 : f === 6 ? 0.45 : 0.3, wet = f < 4 ? 1 - f * 0.22 : 0;
  const rx = 19 + min(f, 3), ry = 3;
  for (let y = -2; y <= 4; y++)
    for (let x = -rx - 1; x <= rx + 1; x++) {
      const dx = (x + 0.5) / rx, dy = (y - 1 + 0.5) / ry, d = dx * dx + dy * dy, n = rand(x, y, 5) * 0.3;
      if (d > 1.25 + n) continue;
      p.dot(x, y, d > 0.95 + n ? INK : d > 0.6 ? BILE[1] : d > 0.25 ? BILE[2] : DEEP, a);
    }
  // Wet: a sheen of fresh bile on top, and glints of the pit's light in it that go out as it dries.
  if (wet) {
    for (let x = -rx + 4; x <= rx - 5; x++) if (rand(x, 9) > 0.35) p.dot(x, 0, x % 3 ? BILE[3] : BILE[4], wet * a);
    for (const [x, y, k] of [[-9, 0, 1], [4, 1, 0.8], [12, 0, 0.6]]) { p.dot(x, y, HOT, wet * k); p.dot(x + 1, y, AMBER, wet * k * 0.7); }
  }
  // The gouges the heels dug.
  for (const s of [-1, 1]) for (let y = -1; y <= 2; y++) { p.dot(s * 2.5, y, INK, a); p.dot(s * 2.5 + s, y, y < 1 ? SAND[3] : SAND[1], a); }
  // The hood, empty, its seam and two holes; the fire in them going out, slowly.
  const hx = 7, hy = -1;
  for (let y = -3; y <= 1; y++)
    for (let x = -4; x <= 3; x++) {
      const d = ((x + 0.5) / 4) ** 2 + ((y + 1) / 2.4) ** 2;
      if (d > 1.2) continue;
      p.dot(hx + x, hy + y, d > 0.8 ? INK : y < -1 ? HEMP[4] : y < 0 ? HEMP[3] : HEMP[2], a);
    }
  if (f < 7) {
    const ember = f < 2 ? HOT : f < 4 ? AMBER : f < 6 ? ORANGE : RUST;
    p.px(hx - 2, hy - 1, ember); p.px(hx - 1, hy - 1, f < 4 ? AMBER : ember); p.px(hx + 1, hy - 1, ember);
    p.glow(hx, hy - 1, 4, ORANGE, 0.35 * (1 - f / 7));
  }
  // Black feathers fallen on it.
  for (const [x, y, l] of [[-14, -1, 3], [-4, 2, 2], [15, 1, 3]]) for (let i = 0; i < l; i++) p.dot(x + i, y - (i === l - 1 ? 1 : 0), i === l - 1 ? CROW[3] : CROW[0], a);
  // A crow on the stain, picking at what is left, until it flies (frames 1-5).
  if (f >= 1 && f <= 5) {
    const pose = PECK[f % 2], x0 = -4, y0 = -7;
    pose.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch === '.') continue; p.px(x0 + i, y0 + j, ch === 'h' ? CROW_HI : ch === 'e' ? ORANGE : ch === 'b' ? CROW[3] : CROW[0]); } });
  }
}

export const ANIMS = [
  frames('gallows.hanged', [32, 128], [16, 124], 12, POSES.length, hanged, { light: 0.6 }),
  frames('gallows.trap', [40, 92], [20, 86], 10, 14, trap, { light: 0.6 }),
  frames('gallows.tally', [20, 10], [10, 0], 1, 5, tally, { light: 0.5 }),
  { id: 'gallows.slam', size: [64, 34], origin: [32, 26], fps: 20, frames: 10, light: 0.6, seed: 5, create: slam },
  { id: 'gallows.crows', size: [80, 112], origin: [40, 82], fps: 10, frames: 10, light: 0.6, seed: 9, create: crows },
  frames('gallows.stain', [52, 16], [26, 9], 3.2, 8, stain, { light: 0.5 }),
];
