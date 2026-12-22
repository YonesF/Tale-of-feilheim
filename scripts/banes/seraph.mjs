// The last one who looked (T-165): the Eyeless Sun's bane, drawn frame by frame on PixelFX core. Its halo thrown up
// as a false sun, the light it pours through the whole ring in shafts, the shade of the statue that was the last
// wanderer to look at it, the dial of eye-stalks that marks the hours of that shade, the blisters the sand raises.
// Every animation here is a set of stills that src/game/combat/banes/seraph.ts picks by frame number; numbers that
// place things (the statue's size, the shadow's lengths, the pour, the light's ceiling) must match it.
import { clamp, hex, rand, rng, flare, TAU } from '../../../pixelfx/src/core/index.js';

const { sin, cos, tan, PI, abs, max, min, floor, round, sqrt } = Math;

// The Eyeless Sun's ramp, dark to bright: bruise, plum, rust, amber, its gold, the white of its light.
const INK = hex('#24132c'), PLUM = hex('#58213d'), RUST = hex('#9f3f47'), AMBER = hex('#d78235');
const GOLD = hex('#ffca4d'), CREAM = hex('#fffbc1'), WHITE = hex('#ffffff'), PALE = hex('#ffe58a');
// The air of the ring in the false sun's light: a warm gold that stays gold over teal and over brick.
const WASH = hex('#ffad33'), WASH2 = hex('#ffc95c');
// Stone the colour of old bone and ash: the wanderer, calcified.
const STONE = ['#140c18', '#3d3044', '#6f6274', '#a89ca6', '#dcd4ca', '#fbf6ea'].map(hex);
// The shade: cold violets, the only cool thing in the ring.
const SHADE = ['#170b20', '#2b1538', '#3f2152', '#5e3a7c', '#8e6cc0', '#c3b0ec'].map(hex);
// Scorched sand, fused to brown glass.
const SCORCH = ['#120807', '#2c1610', '#4a2617', '#6e3c20', '#a8673a', '#e7b47a'].map(hex);
const SMOKE = ['#2a2030', '#4a3d4c', '#73646f'].map(hex);
const PUS = ['#7a6a1e', '#c9b23a', '#efe27a'].map(hex);

/** The statue's size (px): half its width and its height, as seraph.ts has them. */
const HW = 10, H = 40;
/** The shadow's length beyond the statue at each of the eight elevations from 45 deg toward noon (seraph.ts LEN). */
const STEPS = 8;
const LEN = Array.from({ length: STEPS }, (_, i) => H / tan(((45 + (i * 45) / STEPS) * PI) / 180));
/** The light's ceiling over the sand (seraph.ts TOP), and a tile's width (seraph.ts TILE). */
const TOP = 104, TW = 96;
/** Where the eye-stalks of the dial stand: the shadow's tip at every other elevation. */
const HOURS = [6, 4, 2, 0].map((i) => HW + LEN[i]);

const wrapd = (v, m) => ((v % m) + m) % m;

// ── The light ──────────────────────────────────────────────────────────────────────────────────────────────────
// A tile 96 wide that lays end to end with itself: the burning air of the ring from the sand to the ceiling. Frames
// 0-3: the warning, the sand glowing and its heat climbing toward a sagging membrane of light at the ceiling; 4-11: the
// burn, shafts at four leans (seraph.ts picks them; the sun on the left) in two shimmers, each with its own sores so
// that tiles side by side differ; 12: the light breaks, its shafts sagging into a brown heat haze; 13: the haze sinks;
// 14-15: the scorch, cooling.

// The light is laid down as a pale warm cream, not orange: over the ring's teal a cream brightens, an orange muddies it.
const HAZE = hex('#fff1cf'), EDGE = hex('#ffe3a0');
// The sores' raw flesh, and its wet shine.
const FLESH = hex('#a94b4a'), FLESH2 = hex('#e0866c');

/** The shafts across u (a ray's place): [middle, half width, strength]. They cover about three quarters of a tile, in
 * gaps of 5 px at most, so whatever hurts in the light is mostly drawn over by it (what the honesty check counts). */
const SHAFTS = [[3, 6, 1], [16, 3.5, 0.45], [28, 5, 0.85], [41, 3.5, 0.5], [53, 6.5, 1], [67, 4, 0.6], [80, 5.5, 0.9], [90, 1.5, 0.35]];
/** The shafts' leans (deg) in the burn's frames 4-5, 6-7, 8-9, 10-11; never quite upright, so no narrow column of the
 * ring falls wholly between two of them. */
const LEANS = [45, 60, 74, 84];
/** The shafts looked up across a tile every eighth of a pixel: their brightness, and whether a wide shaft's hot middle
 * line (core) or a shaft's gold edge (rim) is there. */
const SUB = 8;
const SHAFT_S = new Float32Array(TW * SUB), SHAFT_CORE = new Uint8Array(TW * SUB), SHAFT_RIM = new Uint8Array(TW * SUB);
for (let i = 0; i < TW * SUB; i++) {
  const u = i / SUB;
  let s = -1;
  for (const [c, w, k] of SHAFTS) {
    let d = abs(u - c);
    if (d > TW / 2) d = TW - d;
    if (d < w) {
      s = max(s, k * (1 - (d / w) * (d / w)));
      if (d < 0.75 && w > 5) SHAFT_CORE[i] = 1;
      if (d > w - 1.1 && w > 3) SHAFT_RIM[i] = 1;
    }
  }
  SHAFT_S[i] = s;
}
let core = 0, rim = 0;
/** How bright the shafts are at u (0 to 1, -1 between them); sets core and rim. */
function shaftAt(u) {
  const i = ((floor(u * SUB) % (TW * SUB)) + TW * SUB) % (TW * SUB);
  core = SHAFT_CORE[i];
  rim = SHAFT_RIM[i];
  return SHAFT_S[i];
}

/** The sores the burning sand raises, one set for each shimmer: [x, radius]. */
const SORES = [
  [[-40, 4], [-22, 6], [-7, 2.5], [12, 5], [33, 4.5]],
  [[-33, 5.5], [-15, 3], [3, 6], [24, 4], [41, 2.5]],
];

/** A sore on the sand like skin: a wet weal, a fleshy dome, split along its crown and weeping pus. */
function sore(p, bx, r, heat, ph) {
  const hh = max(1.5, r * (0.5 + 0.3 * heat));
  p.ellipse(bx, 0.5, r + 2, 1.7, PLUM, 0.85);
  p.shade(bx - r - 1.5, -hh - 1.5, bx + r + 1.5, 0.5, (x, y) => {
    if (y > 0.5) return;
    const dx = (x - bx) / r, dy = y / hh;
    const d = sqrt(dx * dx + dy * dy), rim = sqrt(((x - bx) / (r + 1)) ** 2 + (y / (hh + 1)) ** 2);
    if (rim > 1) return;
    if (d > 1) return y > -1 ? RUST : PLUM;
    if (d > 0.78) return RUST;
    if (d > 0.42) return dx < -0.15 && dy < -0.35 ? FLESH2 : FLESH;
    return PUS[1];
  });
  if (r >= 3.5) {
    // The split across its crown, pus welling in it, a white glint, a bead running down its side.
    const s = ph ? 1 : -1;
    p.line(bx - s * r * 0.45, -hh + 1.2, bx + s * r * 0.35, -hh * 0.45, PUS[2]);
    p.px(bx - s * r * 0.45, -hh + 0.2, WHITE);
    p.line(bx + s * r * 0.4, -hh * 0.45 + 1, bx + s * r * 0.55, -0.5, PUS[1]);
    p.px(bx + s * r * 0.55, 0, PUS[0]);
  } else p.px(bx - 0.5, -hh + 0.2, PUS[2]);
  p.glow(bx, -1, r + 2, GOLD, 0.18 * heat);
}

/** The sand along the bottom of a tile, burning: seething white and gold, sores rising, a dark seam beneath. */
function boilingSand(p, heat, ph) {
  for (let x = -48; x < 48; x++) {
    const n = rand(wrapd(x, TW), 7, ph);
    p.blend(x, -2, n < 0.4 * heat ? CREAM : GOLD, 0.55 * heat);
    p.blend(x, -1, n < 0.55 * heat ? WHITE : n < 0.8 ? CREAM : PALE, 0.95);
    p.blend(x, 0, n < 0.3 ? GOLD : AMBER, 0.95);
    p.blend(x, 1, n < 0.5 ? RUST : AMBER, 0.9);
    p.blend(x, 2, n < 0.3 ? PLUM : RUST, 0.8);
    p.blend(x, 3, INK, 0.75);
    p.blend(x, 4, INK, 0.35);
    p.light(x, -1, GOLD, 0.35 * heat);
  }
  for (const [bx, r] of SORES[ph]) sore(p, bx, r * (0.65 + 0.35 * heat), heat, ph);
}

/** How high the heat has climbed in each warning frame (px). */
const RISE = [40, 62, 84, TOP];

function glareTell(p, lvl) {
  const hk = RISE[lvl];
  // From the first frame the sand glows: hot cream at the sand, gold above, thinning out by 30 px.
  for (let y = -30; y <= -1; y++) {
    const v = -y / 30;
    for (let x = -48; x < 48; x++) {
      p.blend(x, y, v < 0.3 ? CREAM : v < 0.65 ? PALE : HAZE, (0.5 + 0.06 * lvl) * (1 - v) ** 1.1 + 0.04);
      p.light(x, y, GOLD, (0.32 + 0.04 * lvl) * (1 - v) ** 1.4);
    }
  }
  // Above it the heat climbs as a thin pale haze.
  for (let y = -hk; y < -30; y++) {
    const v = (-y - 30) / (hk - 30);
    for (let x = -48; x < 48; x++) {
      p.blend(x, y, HAZE, (0.05 + 0.025 * lvl) * (1 - v * v) + 0.02);
    }
  }
  // Heat rising off the sand in wavering threads two pixels wide, their crests white.
  for (let j = 0; j < 8; j++) {
    const xc = -42 + 12 * j, top = hk * (0.55 + 0.45 * rand(j, lvl, 3));
    for (let h = 1; h < top; h++) {
      const x = round(xc + 1.7 * sin(h * 0.19 + j * 1.7 + lvl * 1.3));
      const v = h / top, a = 0.8 * (1 - 0.45 * v);
      p.blend(x, -h, v > 0.88 ? WHITE : v > 0.55 ? CREAM : GOLD, a);
      p.blend(x + 1, -h, v > 0.55 ? PALE : AMBER, a * 0.6);
      p.light(x, -h, GOLD, 0.16);
    }
  }
  // The membrane of light at the ceiling: where it will burn up to, sagging, with drips hanging from it.
  const k = [0.75, 0.82, 0.9, 1][lvl];
  for (let x = -48; x < 48; x++) {
    const sag = 1.3 * sin((x / 48) * TAU + 0.6) + 0.7 * sin((x / 24) * TAU);
    const yc = -TOP + 2.5 + sag;
    p.blend(x, round(yc) - 2, INK, 0.75 * k);
    p.blend(x, round(yc) - 1, AMBER, 0.9 * k);
    p.blend(x, round(yc), lvl > 1 ? CREAM : GOLD, k);
    p.blend(x, round(yc) + 1, GOLD, 0.95 * k);
    p.blend(x, round(yc) + 2, INK, 0.7 * k);
    p.light(x, yc, GOLD, 0.25 * k);
  }
  for (const [dx, len] of [[-41, 3], [-26, 5], [-7, 2], [12, 6], [33, 4]]) {
    const L = round(len * (0.5 + 0.35 * lvl)), y0 = -TOP + 5 + round(1.3 * sin((dx / 48) * TAU + 0.6) + 0.7 * sin((dx / 24) * TAU));
    for (let i = 0; i < L; i++) p.blend(dx, y0 + i, i === L - 1 ? CREAM : AMBER, 0.85 * k);
    p.blend(dx, y0 + L, INK, 0.6 * k);
  }
  boilingSand(p, 0.45 + 0.18 * lvl, lvl & 1);
}

function glareBurn(p, lean, ph) {
  const cot = 1 / tan((LEANS[lean] * PI) / 180);
  for (let y = -111; y <= -3; y++) {
    const h = -y;
    const env = h <= 103 ? 1 : clamp((111 - h) / 8);
    // Heat shimmer only low down, where the sand boils; higher the shafts fall straight.
    const hf = h < 24 ? 1 - h / 24 : 0;
    const ripple = hf * 1.4 * sin(h * 0.5 + ph * PI);
    for (let x = -48; x < 48; x++) {
      const s = shaftAt(x + h * cot + ripple);
      if (s < 0) {
        // Between the shafts only a thin warm haze, thicker low down where the sand boils.
        p.blend(x, y, hf > 0.5 ? EDGE : HAZE, env * (0.13 + 0.32 * hf));
        if (hf) p.light(x, y, AMBER, 0.2 * hf);
        continue;
      }
      // Each shaft: a hot white middle, cream, and a gold edge: the gold of the Eyeless Sun's light.
      const edge = rim && s < 0.3;
      const c = core && env > 0.5 ? WHITE : edge ? GOLD : s > 0.5 ? CREAM : s > 0.25 ? HAZE : EDGE;
      p.blend(x, y, c, env * (core ? 0.9 : edge ? 0.5 + 0.2 * hf : 0.33 + 0.38 * s * s + 0.15 * hf));
      p.light(x, y, GOLD, env * (0.05 + 0.2 * s + 0.2 * hf));
    }
  }
  // The ceiling of the light, a seam of gold over a darker lip.
  for (let x = -48; x < 48; x++) {
    p.blend(x, -105, INK, 0.45);
    p.blend(x, -104, GOLD, 0.75);
  }
  // White-hot motes falling down the shafts.
  for (let m = 0; m < 16; m++) {
    const u = rand(m, 1) * TW, h = wrapd(rand(m, 2) * 104 - ph * 7 - m * 3, 96) + 6;
    const x = wrapd(u - h * cot + 48, TW) - 48;
    if (x < -46 || x > 45) continue;
    p.px(x, -h, m % 3 ? CREAM : WHITE);
    if (m % 4 === 0) p.px(x - cot, -h - 1, PALE);
    p.glow(x, -h, 2, GOLD, 0.5);
  }
  boilingSand(p, 1, ph);
}

function glareAfter(p, q) {
  // The break, then its sinking: the shafts snap and sag into a dim brown heat haze, wavering columns of it to 42 px.
  if (q <= 1) {
    const top = q ? 26 : 42;
    for (let y = -top; y <= -4; y++) {
      const h = -y, v = h / top;
      for (let x = -48; x < 48; x++) {
        const s = shaftAt(x + h * 0.45 + 1.8 * sin(h * 0.32 + x * 0.04 + q * 2));
        const a = (q ? 0.12 : 0.2) * (1 - v) + (s >= 0 ? (q ? 0.1 : 0.3) * (1 - v) ** 0.7 : 0);
        p.blend(x, y, s > 0.6 && !q ? AMBER : s >= 0 ? SCORCH[4] : SCORCH[3], a);
        if (!q && s > 0.5) p.light(x, y, AMBER, 0.12 * (1 - v));
      }
    }
  }
  // The scorch: a crust of sand fused to brown glass standing up off the floor, ragged along its top.
  const tops = [];
  for (let x = -48; x < 48; x++) {
    const n = rand(wrapd(x, TW), 11), n2 = rand(wrapd(x + 1, TW), 11);
    const top = -5 - round(((n + n2) / 2) * 3) - (rand(wrapd(x, TW), 17) > 0.88 ? 2 : 0);
    tops.push(top);
    for (let y = top; y <= 4; y++) {
      const c = y === top ? SCORCH[1] : y === top + 1 ? (q < 3 ? SCORCH[4] : SCORCH[3]) : y >= 3 ? SCORCH[0] : y > 0 ? SCORCH[1]
        : (x * 3 + y * 5) % 11 === 0 ? SCORCH[1] : y < -2 ? SCORCH[3] : SCORCH[2];
      p.blend(x, y, c, y === top ? 0.85 : y === 4 ? 0.6 : 0.97);
    }
  }
  // Glassy cracks crazing it, their edges catching the light.
  const R = rng(5150, 3);
  for (let i = 0; i < 9; i++) {
    let x = -46 + i * 10.5 + R.range(-2, 2), y = R.range(-3, 1);
    for (let k = 0; k < 3; k++) {
      const nx = x + R.range(1.5, 3.5), ny = clamp(y + R.range(-2.5, 2.5), tops[clamp(round(nx) + 48, 0, 95)] + 2, 1.5);
      p.line(x, y, nx, ny, SCORCH[0]);
      p.px(x, y - 1, q < 3 ? SCORCH[5] : SCORCH[4]);
      x = nx;
      y = ny;
    }
  }
  // The burst sores: craters in the crust, their lips still glowing at first, smoke curling off them.
  for (const [bx, r] of SORES[0]) {
    const t = tops[clamp(round(bx) + 48, 0, 95)];
    p.ellipse(bx, t + 1.5, r + 0.8, 1.9, SCORCH[0]);
    p.ellipse(bx, t + 1.8, r - 0.4, 0.9, q < 2 ? RUST : q < 3 ? PLUM : SCORCH[1]);
    p.px(bx - r, t + 0.5, SCORCH[5]);
    p.px(bx + r, t + 1, q < 3 ? AMBER : SCORCH[4]);
    if (q < 3) p.glow(bx, t + 1.5, r + 2, AMBER, q < 2 ? 0.35 : 0.15);
    // A thin curl of smoke off the biggest, leaning and thinning as it rises.
    if (q < 3 && r >= 5)
      for (let h = 1; h < 10 + q * 5; h++) {
        const x = bx + 1.6 * sin(h * 0.45 + bx + q) + h * 0.15;
        p.blend(x, t - h, h < 4 ? SMOKE[2] : SMOKE[1], (0.55 - 0.12 * q) * (1 - h / (10 + q * 5)));
        if (h % 3 === 0) p.blend(x + 1, t - h, SMOKE[1], 0.25 * (1 - h / (10 + q * 5)));
      }
  }
  // Glassy glints, fewer as it cools; embers in the cracks at first.
  for (let g = 0; g < 10; g++) {
    if (rand(g, 13) < (q - 1) * 0.3) continue;
    const x = -46 + floor(rand(g, 12) * 92), t = tops[clamp(x + 48, 0, 95)];
    p.px(x, t + 1, SCORCH[5]);
    p.px(x + 1, t + 2, SCORCH[4]);
    if (q < 3 && g % 2) {
      p.line(x + 2, 1, x + 5, 0, q > 1 ? RUST : AMBER);
      p.px(x + 3, 0, q > 1 ? AMBER : GOLD);
      p.glow(x + 3.5, 0.5, 3, AMBER, q > 1 ? 0.2 : 0.45);
    }
  }
}

// ── The dial ───────────────────────────────────────────────────────────────────────────────────────────────────
// Round the statue's foot a band of shade-violet on the sand, notched where the shadow's tip will stand at each
// hour, and at each notch a real eye on a fleshy stalk, looking left (seraph.ts mirrors it to look the way the statue
// faces: toward the wanderer). Frames 0-3 the warning (drawn on, sprouting with lids shut, opening, staring and lit),
// 4-5 the burn (watching; a twitch, pupils darting, stalks jerking), 6 withered.

function eyeStalk(p, x, len, f, side, j) {
  // In the burn the stalks crane toward the wanderer; in the twitch they jerk back the other way, kinked.
  const lean = f === 4 ? -1.6 : f === 5 ? 1.2 * (j % 2 ? 1 : -0.4) : f === 3 ? -0.6 : 0;
  const pts = [];
  for (let i = 0; i <= len; i++) {
    const v = i / max(1, len);
    const kink = f === 5 && i > len / 2 ? (j % 2 ? -1 : 1) : 0;
    pts.push([x + lean * v * v + 0.8 * sin(v * 3 + x) + kink, -i]);
  }
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    p.line(ax - 1, ay, bx - 1, by, INK);
    p.line(ax + 1, ay, bx + 1, by, INK);
    p.line(ax, ay, bx, by, i < pts.length / 2 ? PLUM : RUST);
  }
  // A wet knot of vein low on the stalk, glistening.
  const [kx, ky] = pts[min(2, pts.length - 1)];
  p.px(kx - 1, ky, RUST);
  p.px(kx, ky - 1, FLESH2);
  const [ex, ey] = pts[pts.length - 1];
  const X = round(ex), Y = round(ey) - 3;
  // The eyeball: a 3x3 white in a ring of raw lid.
  p.ellipse(X + 0.5, Y + 0.5, 3, 2.7, INK);
  p.ellipse(X + 0.5, Y + 0.5, 2.4, 2.1, f <= 1 ? FLESH : PLUM);
  if (f <= 1) {
    // Shut: swollen lids pressed together, a wet crease.
    p.line(X - 1, Y + 1, X + 1, Y + 1, INK);
    p.px(X - 1, Y, FLESH2);
    p.px(X, Y - 1, FLESH2);
    return;
  }
  for (let dy = f === 2 ? 0 : -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) p.px(X + dx, Y + dy, CREAM);
  p.px(X + 1, Y + 1, RUST);
  if (f === 2) {
    // Opening: the upper lid still heavy over it.
    p.line(X - 1, Y - 1, X + 1, Y - 1, FLESH);
    p.px(X - 1, Y, INK);
    return;
  }
  // The pupil: hard to the left, toward the wanderer; in the twitch it has darted up and away.
  const px = f === 5 ? X + 1 : X - 1, py = f === 5 ? Y - 1 : Y;
  p.px(px, py, INK);
  p.px(px, py + 1, f === 5 ? CREAM : INK);
  p.px(px + (f === 5 ? -1 : 1), py, f >= 3 ? AMBER : PLUM);
  p.px(X + (f === 5 ? -1 : 1), Y - 1, WHITE);
  if (f >= 3) p.glow(X + 0.5, Y + 0.5, 4, GOLD, f === 3 ? 0.45 : 0.3);
}

function dial(p, f) {
  const dead = f === 6;
  const reach = f === 0 ? 30 : 53;
  for (let x = -reach; x <= reach; x++) {
    const v = abs(x) / 53;
    p.blend(x, -1, SHADE[4], dead ? 0.35 : 0.85 - 0.25 * v);
    p.blend(x, 0, SHADE[3], dead ? 0.4 : 0.9);
    p.blend(x, 1, SHADE[2], dead ? 0.4 : 0.9);
    p.blend(x, 2, SHADE[0], dead ? 0.35 : 0.8);
  }
  if (f === 0) return;
  for (const side of [-1, 1])
    HOURS.forEach((hx, j) => {
      const x = side * round(hx);
      // The notch: an hour line cut across the band.
      p.line(x, -1, x, 2, dead ? SHADE[2] : SHADE[5]);
      if (dead) {
        // Withered: the stalk lies along the sand, the eye burst and dark.
        p.line(x, -1, x + side * (3 + j), 0, PLUM);
        p.px(x + side * (4 + j), -1, RUST);
        p.px(x + side * (5 + j), -1, PUS[0]);
        p.px(x + side * (4 + j), 0, INK);
        return;
      }
      const len = (f === 1 ? 3 : 6) + j;
      eyeStalk(p, x, len, f, side, j);
    });
}

// ── The shade ──────────────────────────────────────────────────────────────────────────────────────────────────
// The statue's shadow with the sun on the left: a crisp wedge from the top of its far side (10, -40) down to the sand
// at 10 + LEN[i], cold violet, a ground of cool sand under it, and eyes in the dark of it that open as the sun climbs
// toward noon. Frames 0-7: the eight elevations; 8: noon (only the shade at its feet); 9: the pale unburnt print of
// the sweep, one side (mirrored).

/** An eye in the shade, lit lavender and cream so it shows on the violet: 0 shut, 1 a slit, 2 open and staring. */
function shadeEye(p, x, y, open) {
  p.px(x - 1, y + 1, SHADE[4]);
  p.px(x + 2, y + 1, SHADE[4]);
  if (!open) {
    // A lid pressed shut: a pale crease with its lashes.
    p.px(x, y + 2, SHADE[5]);
    p.px(x + 1, y + 2, SHADE[5]);
    p.px(x, y + 3, SHADE[0]);
    p.px(x + 1, y + 3, SHADE[0]);
    return;
  }
  p.px(x, y, SHADE[5]);
  p.px(x + 1, y, SHADE[5]);
  p.px(x, y + 1, CREAM);
  p.px(x + 1, y + 1, open > 1 ? INK : CREAM);
  if (open > 1) {
    p.px(x, y + 2, CREAM);
    p.px(x + 1, y + 2, INK);
    p.px(x + 2, y + 2, SHADE[4]);
    p.px(x - 1, y + 2, SHADE[4]);
  }
  p.px(x, y + (open > 1 ? 3 : 2), SHADE[4]);
  p.px(x + 1, y + (open > 1 ? 3 : 2), SHADE[4]);
}

/** Where the shade's eyes lie: [along the wedge, up it], as shares of its length and of the statue's height. */
const SHADE_EYES = [[0.18, 0.3], [0.45, 0.12], [0.2, 0.6], [0.62, 0.08], [0.06, 0.12], [0.06, 0.45]];

function shade(p, f) {
  if (f === 9) {
    // The print: sand the light never reached, pale and a little warm amid the scorch, fading soft at its end.
    const WARM = hex('#efe2c6');
    for (let x = 0; x <= 55; x++) {
      const e = clamp((55 - x) / 9);
      const a = (v) => v * (0.35 + 0.65 * e);
      p.blend(x, -5, WARM, a(0.25));
      p.blend(x, -4, WARM, a(0.55));
      p.blend(x, -3, WARM, a(0.8));
      p.blend(x, -2, STONE[4], a(0.92));
      p.blend(x, -1, x % 9 === 4 ? STONE[4] : STONE[5], a(0.95));
      p.blend(x, 0, STONE[3], a(0.95));
      p.blend(x, 1, STONE[2], a(0.9));
      p.blend(x, 2, x % 7 === 3 ? STONE[1] : STONE[2], a(0.85));
      p.blend(x, 3, SCORCH[0], a(0.6));
    }
    return;
  }
  const g = f < STEPS ? LEN[f] : 0;
  const tip = HW + g;
  // The cool ground under the shade, from under the statue to the tip: where to stand.
  for (let x = -12; x <= round(tip); x++) {
    p.blend(x, -1, SHADE[5], 0.9);
    p.blend(x, 0, SHADE[4], 0.95);
    p.blend(x, 1, SHADE[2], 0.95);
    p.blend(x, 2, SHADE[0], 0.9);
    p.blend(x, 3, SHADE[0], 0.4);
  }
  if (!g) return;
  for (let y = -H - 2; y <= -2; y++)
    for (let x = HW; x <= tip + 1; x++) {
      const cx = x + 0.5, h = -(y + 0.5);
      const lim = H * (1 - (cx - HW) / g);
      const dd = lim - h;
      if (dd >= 0) {
        // Inside: deep violet, a lavender penumbra along the slope.
        const c = dd < 1.1 ? SHADE[4] : dd < 2.4 ? SHADE[3] : (cx - HW) / g > 0.55 ? SHADE[2] : SHADE[1];
        p.blend(x, y, c, dd < 1.1 ? 0.95 : 0.88);
      } else if (dd > -1.4 && cx <= tip + 0.6) p.blend(x, y, INK, 0.9);
    }
  // Eyes in the dark of it, shut at first, opening as the sun climbs and the shade shrinks toward noon.
  const open = f < 3 ? 0 : f < 5 ? 1 : 2;
  for (const [u, v] of SHADE_EYES) {
    const x = round(HW + 1 + u * g), y = -round(v * H) - 4;
    if (H * (1 - (x + 3 - HW) / g) - (-y + 1) > 1.5) shadeEye(p, x, y, open);
  }
}

// ── The statue ─────────────────────────────────────────────────────────────────────────────────────────────────
// The last wanderer who looked, calcified, facing left: head thrown back, jaw hanging open, hands clawed up at its
// face, eyes boiled white. Frames: 0-1 clawing up out of the sand, 2 risen, 3-4 crazing with hot fractures and its
// eyes welling gold, 5-6 weeping molten gold from eyes and mouth down its front into a pool, 7 cracking, 8 slumped,
// 9 rubble with one white eye rolled out.

const cap = (x, y, ax, ay, bx, by, r) => {
  const dx = bx - ax, dy = by - ay, u = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
  return (x - ax - dx * u) ** 2 + (y - ay - dy * u) ** 2 <= r * r;
};
const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const TORSO = [[-6, -26], [5, -26], [6, -15], [8, -3], [-8, -3], [-7, -15]];
function inPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** The statue's body at a pixel centre. */
function body(x, y) {
  return (
    ell(x, y, -2, -33, 4.6, 5) || ell(x, y, -4.5, -28.6, 2.7, 2.5) || cap(x, y, -1.5, -28, 0, -25, 2.3) || inPoly(x, y, TORSO) ||
    (y > -4 && y < 0 && abs(x) < 8.6) || (y >= 0 && y < 1 && abs(x) < 7.5 && floor(x) % 3 !== 0) ||
    cap(x, y, -5, -24, -9, -29, 2) || cap(x, y, -9, -29, -7.5, -36, 1.7) || ell(x, y, -6.5, -37, 2.3, 1.8) ||
    cap(x, y, 4, -24, 7.5, -30, 2) || cap(x, y, 7.5, -30, 3.5, -37, 1.7) || ell(x, y, 2.6, -38, 2.3, 1.8)
  );
}
/** Hairline fractures across the stone, the same every frame they show. */
const CRACKS = (() => {
  const R = rng(4471, 2);
  const out = [];
  for (let i = 0; i < 6; i++) {
    let x = R.range(-6, 5), y = R.range(-34, -6);
    const pts = [[x, y]];
    for (let k = 0; k < 5; k++) {
      const a = PI / 2 + R.range(-1.1, 1.1);
      x += cos(a) * R.range(1.5, 3);
      y += sin(a) * R.range(1.5, 3) * (k % 2 ? 1 : -1);
      pts.push([x, y]);
    }
    out.push(pts);
  }
  return out;
})();

function stoneAt(inside, x, y, dy) {
  if (!inside(x, y)) {
    if (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)) return STONE[0];
    return 0;
  }
  // Lit from the upper left: a bright rim, a lit band, a mid tone, a dark rim; robe folds and a few pocks.
  if (!inside(x - 1, y - 1) || !inside(x - 1, y)) return inside(x - 2, y - 2) && inside(x, y - 1) ? STONE[4] : STONE[5];
  if (!inside(x + 1, y + 1) || !inside(x + 1, y)) return STONE[1];
  if (!inside(x - 2, y - 2) || !inside(x - 3, y)) return STONE[3];
  if (!inside(x + 2, y + 1) || !inside(x + 3, y)) return STONE[1];
  const yy = y - dy, n = rand(x & 63, yy & 63, 9);
  if (n < 0.04) return STONE[1];
  return yy > -25 && (x + 40) % 4 === 1 ? STONE[2] : yy > -25 && (x + 40) % 4 === 2 ? STONE[3] : STONE[2];
}

/** The shape m (at pixel centres, raised dy) sampled once over the statue's canvas and a margin round it. */
const GX0 = -20, GY0 = -51, GW = 40, GH = 58;
function sampled(m, dy) {
  const grid = new Uint8Array(GW * GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) grid[y * GW + x] = m(x + GX0 + 0.5, y + GY0 + 0.5 - dy) ? 1 : 0;
  return (a, b) => {
    const gx = a - GX0, gy = b - GY0;
    return gx >= 0 && gy >= 0 && gx < GW && gy < GH ? grid[gy * GW + gx] === 1 : m(a + 0.5, b + 0.5 - dy);
  };
}

function paintStone(p, m, dy = 0, clipY = 99) {
  const inside = sampled(m, dy);
  for (let y = -47; y <= 3; y++)
    for (let x = -16; x < 16; x++) {
      if (y > clipY) continue;
      const c = stoneAt(inside, x, y, dy);
      if (c) p.px(x, y, c);
    }
}

function face(p, dy, eyes) {
  // Brow, the boiled eye, the hollow of the open mouth with a tooth at its lip.
  p.px(-6, -35 + dy, STONE[1]);
  p.px(-5, -35 + dy, STONE[1]);
  p.px(-6, -34 + dy, eyes > 0 ? GOLD : CREAM);
  p.px(-5, -34 + dy, eyes > 1 ? WHITE : CREAM);
  p.glow(-5.5, -33.5 + dy, eyes > 1 ? 5 : 3, eyes > 0 ? GOLD : CREAM, eyes > 0 ? 0.6 : 0.3);
  // The face plane, pale, then the mouth torn open in it, long and black, a tooth at its lip.
  p.px(-4, -35 + dy, STONE[4]);
  p.px(-4, -33 + dy, STONE[4]);
  p.px(-5, -32 + dy, STONE[5]);
  for (let y = -31; y <= -26; y++) for (let x = -7; x <= -5; x++) if (!(y === -26 && x === -5) && !(y === -31 && x === -7)) p.px(x, y + dy, INK);
  p.px(-6, -30 + dy, PLUM);
  p.px(-6, -31 + dy, STONE[5]);
  p.px(-4, -29 + dy, STONE[1]);
  // Claws raking down the brow and cheek.
  p.line(-8, -37 + dy, -8, -34 + dy, STONE[0]);
  p.line(-7, -36 + dy, -7, -33 + dy, STONE[4]);
  p.px(-7, -32 + dy, STONE[0]);
  p.line(1, -39 + dy, -1, -37 + dy, STONE[0]);
  p.px(-2, -36 + dy, STONE[4]);
}

function cracks(p, n, hot) {
  for (let i = 0; i < n; i++) {
    const pts = CRACKS[i];
    for (let k = 1; k < pts.length; k++) {
      const [ax, ay] = pts[k - 1], [bx, by] = pts[k];
      p.line(ax, ay, bx, by, (u) => (body(ax + (bx - ax) * u + 0.5, ay + (by - ay) * u + 0.5) ? (hot > 1 && (k + i) % 2 ? GOLD : hot ? AMBER : RUST) : 0));
      if (hot) p.glowLine(ax, ay, bx, by, 2, AMBER, 0.25 * hot);
    }
  }
}

/** In the warning, already: a thread of gold from the boiled eye down the cheek, off the chin and down the front of
 * the robe to a bead on the sand, where the pour will fall and burn from noon. lvl 0 dull, 1 bright. */
function tear(p, lvl) {
  const c = lvl ? GOLD : AMBER;
  p.line(-6, -33, -7, -29, c);
  p.px(-8, -26, c);
  p.line(-9, -24, -10, -12, (u) => ((u * 12 + lvl) % 4 < 1 ? CREAM : c));
  p.line(-10, -11, -10, -1, c);
  p.px(-10, -6 + lvl * 3, CREAM);
  // The bead where it lands, and a few flecks spat round it.
  p.ellipse(-10, -0.5, 2.6 + lvl, 1.2, (d) => (d < 0.5 ? CREAM : GOLD));
  p.px(-13, -2, c);
  p.px(-7, -1, AMBER);
  p.glow(-10, -1, 4 + lvl * 2, GOLD, 0.3 + 0.2 * lvl);
}

/** Just before noon: the gold brims over in fat beads at both sockets and the lip, and runs thicker down the front. */
function brim(p) {
  tear(p, 1);
  for (const [x, y, r] of [[-6, -34, 1.6], [-3, -35, 1.1], [-6.5, -27, 1.3]]) {
    p.circle(x + 0.5, y + 0.5, r + 0.7, RUST);
    p.circle(x + 0.5, y + 0.5, r, (d) => (d < 0.45 ? WHITE : d < 0.8 ? CREAM : GOLD));
  }
  p.line(-3, -34, -4, -30, GOLD);
  p.line(-9, -23, -9, -10, GOLD);
  p.ellipse(-10, -0.5, 5, 1.8, (d) => (d < 0.4 ? WHITE : d < 0.75 ? CREAM : GOLD));
  p.glow(-6, -33, 6, GOLD, 0.6);
  p.glow(-10, -1, 7, GOLD, 0.5);
}

/** Where the gold drips onto the sand it hisses up into small sores, steaming. */
function footSores(p, ph) {
  for (const [x, r] of [[-14, 1.8 + ph * 0.6], [-3, 1.4 + (1 - ph) * 0.6]]) {
    p.ellipse(x, -0.5, r + 1, r * 0.8 + 0.8, RUST);
    p.ellipse(x, -0.8, r, r * 0.75, (d) => (d < 0.5 ? PUS[2] : FLESH));
    p.px(x - 1, -1 - round(r * 0.7), WHITE);
  }
  for (let i = 0; i < 3; i++) {
    const x = -14 + i * 6 + ph * 2, h = 4 + ((i * 5 + ph * 3) % 7);
    p.disc(x, -h, 1.8 + (i % 2) * 0.6, SMOKE[2], (d) => 0.55 * (1 - d * d));
  }
}

function pour(p, ph) {
  // From the eye down the cheek to the chin, from the mouth over the lip; off the chin it falls free to the sand.
  p.line(-6, -33, -7, -29, GOLD);
  p.line(-7, -26, -8, -23, CREAM);
  // The far socket weeps too, down the face plane.
  p.px(-3, -35, CREAM);
  p.line(-3, -34, -4, -30, GOLD);
  p.px(-4, -29, CREAM);
  const fall = [[-8, -25], [-9, -18], [-10, -10], [-10, -2]];
  for (let k = 1; k < fall.length; k++) {
    const [ax, ay] = fall[k - 1], [bx, by] = fall[k];
    p.line(ax, ay, bx, by, WHITE);
    p.line(ax - 1, ay + 1, bx - 1, by, CREAM);
    p.line(ax + 1, ay + 2, bx + 1, by, GOLD);
    p.glowLine(ax, ay, bx, by, 4, GOLD, 0.5);
  }
  // Down the front of the robe in a sheet.
  for (let y = -22; y <= -2; y++) {
    const edge = -7 - (y + 22) * 0.05;
    p.px(round(edge), y, (y + ph * 3) % 5 === 0 ? WHITE : GOLD);
    p.px(round(edge) + 1, y, (y + ph * 2) % 4 === 0 ? CREAM : AMBER);
    if ((y + ph) % 6 === 0) p.px(round(edge) - 1, y, PALE);
  }
  // The pool, a skin of molten gold spreading toward the Eyeless Sun, beading and spitting.
  p.ellipse(-8, -0.5, 7.4, 2.6, (d) => (d < 0.35 ? WHITE : d < 0.65 ? CREAM : d < 0.85 ? GOLD : AMBER));
  p.line(-15, 1, -2, 1, RUST);
  p.line(-14, 2, -3, 2, INK);
  p.glow(-8, -1.5, 7, GOLD, 0.6);
  const drops = ph ? [[-13, -5], [-11, -8], [-5, -4]] : [[-12, -3], [-14, -6], [-6, -7]];
  for (const [x, y] of drops) {
    p.px(x, y, CREAM);
    p.px(x, y + 1, GOLD);
  }
}

function eyeBall(p, x, y, rolled) {
  p.ellipse(x + 0.5, y + 0.5, 2.4, 2.2, INK);
  p.ellipse(x + 0.5, y + 0.5, 1.6, 1.5, CREAM);
  p.px(x + (rolled ? 1 : 0), y, STONE[3]);
  p.px(x, y - 1, WHITE);
  // The nerve it trails, still wet.
  p.line(x + 2, y + 1, x + 5, y + 2, RUST);
  p.px(x + 6, y + 1, PLUM);
}

function rubble(p, n, top) {
  const R = rng(912, n);
  const lumps = [];
  for (let i = 0; i < n; i++) lumps.push([R.range(-9, 9), -R.range(1, top) * (1 - abs(i / n - 0.5)), R.range(1.8, 3.4)]);
  const m = (x, y) => y < 0.5 && lumps.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  paintStone(p, m);
}

function statue(p, f) {
  if (f <= 1) {
    // Clawing up out of the sand, hands first: only what has risen shows; the sand bursts round it.
    const up = f === 0 ? 15 : 31;
    paintStone(p, body, H - up, 0);
    if (f === 1) face(p, H - up, 0);
    const R = rng(77, f);
    for (let i = 0; i < 14; i++) {
      const x = R.range(-11, 11), h = R.range(0, f === 0 ? 9 : 14);
      p.px(x, -h, i % 3 ? SCORCH[3] : SCORCH[4]);
    }
    p.ellipse(0, 0, 11, 2.5, SCORCH[2]);
    p.line(-12, 1, 12, 1, SCORCH[0]);
    return;
  }
  if (f <= 6) {
    paintStone(p, body);
    face(p, 0, f >= 4 ? 2 : f >= 3 ? 1 : 0);
    if (f >= 3) cracks(p, f === 3 ? 3 : 6, f === 3 ? 1 : 2);
    if (f === 2 || f === 3) tear(p, f - 2);
    if (f === 4) brim(p);
    if (f >= 5) {
      pour(p, f - 5);
      footSores(p, f - 5);
    }
    return;
  }
  if (f === 7) {
    // It cracks through: the top half sags forward a pixel, a dark split, chips flying, the eye drops out.
    const split = (x, y) => y + 0.55 * x < -18 && y + 0.55 * x > -20.5;
    paintStone(p, (x, y) => body(x, y) && y + 0.55 * x >= -18, 0);
    paintStone(p, (x, y) => body(x - 1, y) && y + 0.55 * x < -20.5, -2);
    for (let x = -10; x < 10; x++) for (let y = -30; y < -8; y++) if (split(x + 0.5, y + 0.5) && body(x + 0.5, y + 0.5)) p.px(x, y, INK);
    cracks(p, 6, 0);
    p.px(-6, -33, INK);
    p.px(-5, -33, INK);
    eyeBall(p, -11, -24, false);
    for (const [x, y] of [[-13, -30], [9, -28], [11, -20], [-12, -14]]) p.px(x, y, STONE[3]);
    return;
  }
  if (f === 8) {
    rubble(p, 13, 20);
    eyeBall(p, -13, -9, true);
    for (const [x, y] of [[-14, -16], [12, -12], [6, -23]]) p.px(x, y, STONE[2]);
    return;
  }
  rubble(p, 11, 9);
  eyeBall(p, -14, -2, true);
}

// ── The false sun ──────────────────────────────────────────────────────────────────────────────────────────────
// The Eyeless Sun's halo: a ring of spikes. Frames: 0-1 lifting (spinning), 2 heating, 3 white-hot with a veined
// membrane bulging in it like a blind eye, 4 the ignition (hero frame), 5 settling, 6-7 burning, 8 guttering,
// 9 cinders falling.

function spikes(p, r0, long, short, rot, c0, c1, n = 28) {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU, L = i % 2 ? short : long;
    p.line(cos(a) * r0, sin(a) * r0, cos(a) * L, sin(a) * L, (u) => (u < 0.5 ? c0 : c1));
  }
}
function halo(p, rot, heat) {
  spikes(p, 8, 13 + 2 * heat, 11 + heat, rot, heat > 1 ? CREAM : GOLD, heat > 0 ? GOLD : AMBER);
  p.ring(0, 0, 9.5, 4, INK);
  p.ring(0, 0, 8.6, 2.2, (v, a) => (sin(a) < -0.3 ? CREAM : GOLD));
  p.glowRing(0, 0, 8, 4, GOLD, 0.35 + 0.2 * heat);
}
function membrane(p, bulge) {
  p.circle(0, 0, 6.6, (d, a) => (d < 0.3 ? WHITE : d < 0.7 ? CREAM : PALE));
  // Veins across it, rust and pulsing: a blind white eye of light.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4;
    p.line(cos(a) * 6, sin(a) * 6, cos(a + 0.5) * 2.5, sin(a + 0.5) * 2.5, RUST, 0.85);
  }
  p.glow(0, 0, 12 + bulge * 3, GOLD, 0.6);
}

function sun(p, f) {
  if (f <= 2) {
    halo(p, f * 0.11, f === 2 ? 1 : 0);
    if (f === 2) {
      p.ring(0, 0, 6.5, 1, CREAM);
      p.glow(0, 0, 7, GOLD, 0.5);
    }
    return;
  }
  if (f === 3) {
    halo(p, 0.3, 2);
    membrane(p, 0);
    return;
  }
  if (f === 4) {
    // The ignition: a white bloom that swallows the halo.
    p.circle(0, 0, 13, (d) => (d < 0.7 ? WHITE : CREAM));
    p.ring(0, 0, 15.5, 1.5, CREAM);
    flare(p, 0, 0, 22, 0.9, ['#9f3f47', '#d78235', '#ffca4d', '#fffbc1']);
    p.glow(0, 0, 23, CREAM, 1);
    return;
  }
  if (f <= 7) {
    const r = f === 5 ? 10.5 : 9;
    spikes(p, r - 1, r + 7 + (f === 7 ? 2 : 0), r + 4, f * 0.17, WHITE, GOLD, 24);
    p.circle(0, 0, r + 1, AMBER);
    p.circle(0, 0, r, (d) => (d < 0.55 ? WHITE : d < 0.85 ? CREAM : GOLD));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + f * 0.4;
      p.line(cos(a) * (r - 1), sin(a) * (r - 1), cos(a + 0.6) * 3, sin(a + 0.6) * 3, PALE);
    }
    flare(p, 0, 0, f === 5 ? 21 : 18 + (f & 1) * 2, 0.6, ['#9f3f47', '#d78235', '#ffca4d', '#fffbc1']);
    p.glow(0, 0, 22, GOLD, 0.9);
    return;
  }
  if (f === 8) {
    // Guttering: the ring dulls to rust and breaks, its spikes dropping off.
    for (let i = 0; i < 9; i++) {
      const a0 = (i / 9) * TAU + 0.2;
      p.arc(0, 0, 9, 2.4, a0, a0 + 0.45, i % 2 ? RUST : AMBER);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU, r = 11 + (i % 3) * 2;
      p.px(cos(a) * r, sin(a) * r + 3, i % 2 ? AMBER : RUST);
    }
    p.disc(0, -4, 6, SMOKE[1], (d) => 0.4 * (1 - d));
    p.glow(0, 0, 10, AMBER, 0.4);
    return;
  }
  for (let i = 0; i < 9; i++) {
    const x = -9 + i * 2.2 + sin(i * 2.1) * 2, y = 4 + (i % 4) * 3;
    p.px(x, y, i % 3 ? RUST : AMBER);
    if (i % 3 === 0) p.px(x, y - 1, PLUM);
  }
  p.disc(1, -5, 7, (d) => (d < 0.5 ? SMOKE[1] : SMOKE[0]), (d) => 0.32 * (1 - d));
}

// ── A blister ──────────────────────────────────────────────────────────────────────────────────────────────────
// The burning sand raises a blister like skin: it swells, goes taut and shiny, bursts in a spray of pus, and leaves
// a weeping pock under a curl of smoke.

function blister(p, f) {
  if (f <= 1) {
    const r = f ? 5 : 3.2, hh = f ? 5.5 : 3;
    // A dome on the sand (its lower half is under it).
    p.shade(-r - 1, -hh - 1, r + 1, 2.9, (x, y, o) => {
      const d = sqrt((x / r) ** 2 + ((y - 1) / hh) ** 2), e = sqrt((x / (r + 1)) ** 2 + ((y - 1) / (hh + 1)) ** 2);
      if (e > 1) return;
      o.c = d > 1 ? INK : x < -0.3 * r && y < 1 - 0.4 * hh && d > 0.5 ? CREAM : d < 0.45 ? PUS[2] : d < 0.75 ? PUS[1] : AMBER;
    });
    p.line(-r + 1, 1, r - 1, 1, RUST);
    if (f) {
      p.px(-2, -3, WHITE);
      p.px(1, -2, RUST);
      p.px(2, -3, RUST);
    }
    p.glow(0, -1, 5, GOLD, 0.3);
    return;
  }
  if (f === 2) {
    p.ellipse(0, 0, 6, 2.5, INK);
    p.ellipse(0, -0.5, 4.5, 1.8, PUS[1]);
    p.circle(0, -4, 3.2, (d) => (d < 0.5 ? WHITE : CREAM));
    for (const [x, y] of [[-5, -8], [-2, -11], [1, -12], [4, -9], [6, -6], [-7, -4], [3, -14]]) {
      p.px(x, y, PUS[2]);
      p.px(x, y + 1, PUS[0]);
    }
    p.line(-5, -1, -7, -3, AMBER);
    p.line(5, -1, 7, -3, AMBER);
    p.glow(0, -4, 7, CREAM, 0.6);
    return;
  }
  // The pock, weeping; a smoke curl rising off it.
  const k = f - 3;
  p.ellipse(0, 0, 5.5, 2.2, INK);
  p.ellipse(0, 0, 3.6, 1.3, k ? PLUM : RUST);
  p.px(-4, -1, AMBER);
  p.px(4, -1, AMBER);
  if (k === 0) for (const [x, y] of [[-4, -5], [3, -7], [5, -3]]) p.px(x, y, PUS[1]);
  for (let i = 0; i < 3; i++) {
    const h = 5 + k * 5 + i * 4, r = 2.5 + k * 0.8 + i * 0.6;
    p.disc(sin(h * 0.35 + i) * 2.2, -h, r, (d, a) => (a < -0.8 && a > -2.4 && d > 0.4 ? SMOKE[2] : SMOKE[1]), (d) => (0.5 - 0.12 * k) * (1 - d * d));
  }
}

// ── The animations ─────────────────────────────────────────────────────────────────────────────────────────────

const still = (fn, fps = 10) => (p, t) => fn(p, round(t * fps));

export const ANIMS = [
  { id: 'seraph.glare', size: [96, 116], origin: [48, 111], fps: 10, frames: 16, light: 0.6,
    draw: still((p, f) => (f <= 3 ? glareTell(p, f) : f <= 11 ? glareBurn(p, (f - 4) >> 1, (f - 4) & 1) : glareAfter(p, f - 12))) },
  { id: 'seraph.dial', size: [120, 24], origin: [60, 20], fps: 10, frames: 7, light: 0.6, draw: still(dial) },
  { id: 'seraph.shade', size: [68, 48], origin: [12, 44], fps: 10, frames: 10, draw: still(shade) },
  { id: 'seraph.statue', size: [36, 52], origin: [18, 47], fps: 10, frames: 10, light: 0.6, draw: still(statue) },
  { id: 'seraph.sun', size: [48, 48], origin: [24, 24], fps: 10, frames: 10, light: 0.7, draw: still(sun) },
  { id: 'seraph.blister', size: [20, 34], origin: [10, 30], fps: 12, frames: 6, light: 0.6, draw: still(blister, 12) },
];
