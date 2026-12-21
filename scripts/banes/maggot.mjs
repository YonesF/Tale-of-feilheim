// The Maggot Bishop's bane (T-165): He breaks the bread. Drawn from scratch on PixelFX core, frame by frame: a loaf of
// packed maggots heaving up through a blessing burned into the sand, the tears that split it, the halves, quarters and
// crumbs that crawl away on wet trails, the heap that comes home and bursts in a fountain of grubs, and what is left.
// Grubs are the bishop's own (GRUB), the blessing and the bile are the Pit's lime, the sign has his mitre's gold.
import { clamp, hex, mix, rand, smooth, ease, TAU, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, floor, round, sqrt, PI, hypot } = Math;

// ── Colours ──
const G = ['#2a1820', '#5b3a42', '#95696a', '#cba293', '#ecd0b6', '#fff5de'].map(hex); // grub flesh, dark to pale
const GB = ['#1a0e14', '#3e252d', '#6c4a4e', '#95696a', '#b9958a', '#d9bda7'].map(hex); // the same further back
const PUS = ['#1d1c0c', '#42431c', '#757a33', '#aab055', '#d9dc8c', '#fbfbd2'].map(hex);
const LIME = ['#0b0910', '#1d1c0c', '#4f6a1c', '#8fbf3a', '#c8f06a', '#ecffb0', '#fbfbd2'].map(hex);
const GOLD = ['#1c0f0c', '#432613', '#7d4b1c', '#b98030', '#e9bd5a', '#fff0b4'].map(hex);
const MOUTH = hex('#2e0a14');
const GORE = hex('#4a0e1a');
const SCORCH = hex('#0b0910');

// ── Small tools ──
/** A deterministic number in [0, 1) from integers. */
const rn = (...n) => rand(...n.map((v) => floor(v)));
/** Glow kept inside a canvas: r is cut to what fits between (x, y) and the canvas edges (local box b = [x0, y0, x1, y1]). */
function glow(p, b, x, y, r, c, k) {
  const room = min(x - b[0], b[2] - x, y - b[1], b[3] - y) / 0.95;
  const R = min(r, room);
  if (R >= 1.5 && k > 0) p.glow(x, y, R, c, k);
}

/**
 * One grub: a tapered, segmented sausage from tail to head along `ang`, bent by `bend` px, R its half-thickness, lit
 * from the top left. `back` uses the deeper ramp, for those behind. `a` its alpha (dithered).
 */
function grub(p, x, y, len, ang, bend, R, back = false, a = 1) {
  const P = back ? GB : G;
  const ca = cos(ang), sa = sin(ang);
  const tx = x - ca * len * 0.5, ty = y - sa * len * 0.5;
  const hx = x + ca * len * 0.5, hy = y + sa * len * 0.5;
  const mx = x - sa * bend, my = y + ca * bend;
  const pad = R + 1.2;
  const segs = [[tx, ty, mx, my, 0], [mx, my, hx, hy, 0.5]];
  const nseg = max(2, round(len / 1.6));
  p.shade(min(tx, hx, mx) - pad, min(ty, hy, my) - pad, max(tx, hx, mx) + pad, max(ty, hy, my) + pad, (px, py, out) => {
    let bd = 1e9, bu = 0, sx = 0, sy = 0;
    for (const [ax, ay, bx, by, u0] of segs) {
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
      const q = clamp(((px - ax) * dx + (py - ay) * dy) / L2);
      const cx = ax + dx * q, cy = ay + dy * q, d = hypot(px - cx, py - cy);
      if (d < bd) (bd = d), (bu = u0 + q * 0.5), (sx = cx), (sy = cy);
    }
    const r = R * (0.48 + 0.52 * sin(PI * (0.05 + bu * 0.9)));
    if (bd > r) return;
    const up = (sy - py) + (sx - px) * 0.35;
    let c;
    if (bd > r - 0.8) c = up > 0.4 ? P[1] : P[0];
    else if (bu > 0.9) c = MOUTH;
    else if (bu > 0.76) c = P[2];
    else {
      const band = floor(bu * nseg) % 2;
      c = up > 0.1 ? (band ? P[4] : P[5]) : band ? P[2] : P[3];
    }
    out.c = c;
    out.a = a;
  });
}

/**
 * A mound of packed grubs, w wide and h high, standing on y = 0 about x = 0 and crawling right (+x). ph (0..1) is its
 * crawl: a bulge runs back along it while its front reaches and its back draws in. n grubs, seeded. Returns its top(x).
 */
function mound(p, w, h, ph, seed, n, o = {}) {
  const squash = o.squash ?? 1;
  const reach = sin(TAU * ph) * (o.reach ?? 1);
  const wave = (x) => sin(TAU * ph - (x / w) * 4.2);
  const top = (x) => {
    const u = (2 * (x - reach * 0.6)) / (w + reach * 0.8);
    if (abs(u) >= 1) return 0;
    const front = u > 0 ? 1 - 0.18 * u * u : 1;
    return h * squash * Math.pow(1 - u * u, 0.5) * front * (1 + 0.07 * wave(x));
  };
  // The flesh between the grubs, dark, with a rim.
  p.shade(-w / 2 - 3, -h * 1.25, w / 2 + 3, 0.5, (x, y, out) => {
    const t = top(x);
    if (t <= 0.4 || -y > t + 0.5 || y > 0.5) return;
    out.c = -y > t - 1 ? G[0] : -y > t - 2.4 ? GB[2] : G[1];
  });
  // The grubs, those at the back first.
  const list = [];
  for (let i = 0; i < n; i++) {
    const r1 = rn(seed, i, 1), r2 = rn(seed, i, 2), r3 = rn(seed, i, 3), r4 = rn(seed, i, 4);
    const gx = (r1 - 0.5) * (w - 4);
    const t = top(gx);
    if (t < 2) continue;
    const gy = -1.2 - r2 * max(0, t - 2.6);
    const dir = r3 < 0.5 ? 0 : PI;
    const ang = dir + (r4 - 0.5) * 1.1 + sin(TAU * ph + i * 1.7) * 0.22;
    const len = (o.len ?? 6) * (0.75 + rn(seed, i, 5) * 0.5);
    const bend = sin(TAU * ph * (1 + (i % 2)) + i * 2.3) * 1.1;
    const shove = wave(gx) * 0.7;
    list.push({ x: gx + shove, y: gy - max(0, wave(gx)) * 0.5, len, ang, bend, back: gy < -t * 0.55 && gx > -w * 0.1 });
  }
  list.sort((a, b) => a.y - b.y);
  for (const g of list) grub(p, g.x, g.y, g.len, g.ang, g.bend, o.R ?? 1.55, g.back);
  // Wet: a sheen on the top left, a pale glint or two.
  for (let i = 0; i < (o.glints ?? 3); i++) {
    const gx = -w * 0.3 + rn(seed, i, 9) * w * 0.45, t = top(gx);
    if (t < 3) continue;
    const gy = -t + 1.5 + rn(seed, i, 8) * 2;
    if ((floor(ph * 4) + i) % 3) p.px(gx, gy, PUS[5]);
  }
  return top;
}

/** The slime it lies in, and the wet trail it leaves behind it (to the left), `trail` px long. */
function slime(p, w, trail, ph, seed, k = 1) {
  // The trail: a wet streak that dries out behind, glinting.
  for (let x = -w / 2 - trail; x < -w / 2 + 2; x++) {
    const u = clamp((x + w / 2 + trail) / trail);
    p.blend(x, 0, PUS[1], 0.55 * u * k);
    if (u > 0.25) p.blend(x, -1, PUS[2], 0.22 * u * u * k);
    if (rn(seed, x, 7) < 0.18 && (floor(ph * 4 + x * 0.37) & 1)) p.dot(x, 0, PUS[4], u * k);
  }
  // The pool under it, a lime rim at its front.
  for (let x = -w / 2 - 1; x <= w / 2 + 2; x++) {
    const u = (x + w / 2 + 1) / (w + 3);
    p.blend(x, 0, PUS[0], 0.8 * k);
    p.blend(x, 1, PUS[1], 0.5 * k * sin(PI * u));
    if (u > 0.55) p.dot(x, 1, (x + floor(ph * 8)) % 3 ? LIME[3] : LIME[5], k * (u - 0.4));
  }
}

// ── The loaf heaving up ──
function rise(p, t) {
  const f = round(t * 10), k = f / 7, B = [-20, -31, 20, 3];
  const sw = (f % 2) * 0.6;
  // Sand bulges and cracks open, the grubs come up through it.
  const H = f <= 1 ? 2 + f * 2 : f <= 5 ? 5 + (f - 1) * 3.2 : 18 + sw;
  const W = f <= 1 ? 10 + f * 4 : f <= 5 ? 14 + (f - 1) * 2.5 : 25 + sw;
  glow(p, B, 0, -H * 0.5, 16 + k * 6, LIME[4], 0.12 + 0.18 * k);
  // Kicked-up sand and grit around the foot.
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1, d = W / 2 + 1 + rn(i, 3) * 6, up = (0.5 + rn(i, 4)) * 4 * bump(k, i);
    p.dot(s * d, -up, rn(i, 5) < 0.5 ? hex('#70503c') : hex('#97745a'), 1 - k * 0.6);
  }
  if (f <= 1) {
    // The skin of the sand splits: dark cracks and the first heads.
    p.ellipse(0, 0, W / 2, 2.2, SCORCH);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 3 + (rn(i, f) - 0.5) * 2;
      grub(p, x, -1 - rn(i, 2) * (f + 1), 4 + f, -PI / 2 + (rn(i, 6) - 0.5) * 1.4, sin(i + f) * 0.8, 1.3, f === 0);
    }
    return;
  }
  slime(p, W, 0, k, 11, 1);
  mound(p, W, H, k * 0.75, 3, 7 + f * 2, { len: 5.6, reach: 0.4 });
  if (f >= 4) {
    // The scored cross on its crown: where it will tear, lit from inside.
    const cy = -H + 2.5, hw = min(6, W * 0.22);
    const a = f >= 6 ? 1 : 0.6;
    for (let x = -hw; x <= hw; x++) {
      p.dot(x, cy, abs(x) < 2 ? LIME[6] : LIME[4], a);
      p.dot(x, cy + 1, LIME[1], a);
    }
    for (let y = -3; y <= 3; y++) {
      p.dot(0, cy + y, abs(y) < 1 ? LIME[6] : LIME[5], a);
      p.dot(1, cy + y, LIME[1], a);
    }
    // The split runs down its face, where the halves will part.
    for (let y = cy + 3; y < -2; y++) p.dot((y % 3 ? 0 : 1) * 0.6, y, y % 2 ? LIME[4] : LIME[2], a * 0.9);
    glow(p, B, 0, cy, 9, LIME[5], 0.25 * a + sw * 0.2);
  }
  // Drool off its sides.
  if (f >= 5) for (const s of [-1, 1]) for (let y = 0; y < 3 + sw * 3; y++) p.dot(s * (W * 0.42) + s, -H * 0.35 + y, y > 1 ? PUS[4] : PUS[3]);
}
/** 0 at k = 0, a bump in the middle of the rise, then gone. */
const bump = (k, i) => clamp(sin(PI * clamp(k * 1.3 - (i % 3) * 0.08)));

// ── The blessing burned into the sand: smouldering (0, 1), then flaring (2, 3) ──
function sign(p, t) {
  const f = round(t * 8), hot = f >= 2, B = [-24, -8, 24, 4];
  const flick = f % 2;
  const RX = 18, RY = 3.4;
  // Scorch under every stroke.
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU, x = cos(a) * RX, y = sin(a) * RY;
    p.blend(x, y + 0.5, SCORCH, 0.75);
    p.blend(x * 1.05, y * 1.25 + 0.5, SCORCH, 0.35);
  }
  for (let x = -14; x <= 14; x++) p.blend(x, 0.5, SCORCH, 0.8);
  for (let y = -3; y <= 3; y++) p.blend(0, y + 0.5, SCORCH, 0.8);
  // The ring, the cross, lime with gold at the joins, a hot core when it flares.
  const ring = (x, y, i) => {
    const ember = rn(i, flick) < (hot ? 0.5 : 0.25);
    p.px(x, y, hot ? (ember ? LIME[6] : LIME[5]) : ember ? LIME[5] : i % 5 === 0 ? GOLD[4] : LIME[4]);
  };
  for (let i = 0; i < 80; i++) {
    const a = (i / 80) * TAU;
    ring(cos(a) * RX, sin(a) * RY, i);
  }
  for (let x = -14; x <= 14; x++) p.px(x, 0, hot && abs(x) < 9 ? (abs(x) < 4 ? WHITE : LIME[6]) : abs(x) > 11 ? GOLD[4] : rn(x, flick) < 0.2 ? LIME[5] : LIME[4]);
  for (let y = -3; y <= 3; y++) p.px(0, y, hot && abs(y) < 2 ? WHITE : y === -3 || y === 3 ? GOLD[4] : LIME[5]);
  for (const s of [-1, 1]) p.px(s * 14, s > 0 ? -1 : 1, GOLD[5]), p.px(s * 15, 0, GOLD[4]);
  // Light, and spores lifting off it.
  for (const x of [-12, 0, 12]) glow(p, B, x, -1, 7, LIME[4], hot ? 0.4 : 0.16 + flick * 0.06);
  if (hot) glow(p, B, 0, -1, 11, LIME[6], 0.35);
  for (let i = 0; i < (hot ? 7 : 4); i++) {
    const x = (rn(i, 41) - 0.5) * 34, h = 1 + ((rn(i, 42) * 5 + f * 1.3) % (hot ? 6 : 4));
    p.dot(x, -h, i % 3 ? LIME[4] : LIME[5], 1 - h / 7);
  }
}

// ── The tear marks: a fracture across the sand, cracked open at the tear (0, 1 flicker; 2 hot) ──
function tick(p, t) {
  const f = round(t * 8), hot = f >= 2, flick = f % 2, B = [-18, -11, 18, 3];
  for (let x = -16; x <= 16; x++) {
    const u = 1 - abs(x) / 17;
    p.blend(x, 0.5, SCORCH, 0.8 * u);
    if (abs(x) < 2) continue;
    const lit = (x + flick * 3) % 4 === 0;
    p.dot(x, 0, lit ? LIME[5] : LIME[3], clamp(u * 1.4));
  }
  // The split, a jag of light standing out of the sand.
  const jag = [[0, 0], [1, -2], [-1, -4], [1, -6], [0, -8]];
  for (let i = 0; i < jag.length - 1; i++) {
    const [x0, y0] = jag[i], [x1, y1] = jag[i + 1];
    p.line(x0 + 1, y0, x1 + 1, y1, LIME[0]);
    p.line(x0, y0, x1, y1, hot ? (i < 2 ? WHITE : LIME[6]) : i < 2 ? LIME[5] : LIME[4]);
  }
  for (const s of [-1, 1]) p.px(s * 2, -1, hot ? LIME[6] : LIME[4]), p.px(s * 3, 0, LIME[5]);
  glow(p, B, 0, -3, 8, LIME[4], hot ? 0.5 : 0.22 + flick * 0.08);
  for (let i = 0; i < 3; i++) {
    const h = 3 + ((i * 2.7 + f * 1.6) % 6);
    p.dot((i - 1) * 3 + flick, -h - 2, LIME[i ? 4 : 5], 1 - h / 9);
  }
}

// ── The farthest reach: a little crozier of lime planted in the sand, hooked inward, its groove leading in ──
function bracket(p, t) {
  const f = round(t * 8), hot = f >= 2, flick = f % 2, B = [-44, -18, 4, 4];
  for (let x = -40; x <= 0; x++) {
    const u = 1 - abs(x) / 41;
    p.blend(x, 0.5, SCORCH, 0.75 * u);
    const lit = (x - flick * 3) % 5 === 0;
    p.dot(x, 0, lit ? LIME[5] : LIME[3], clamp(u * 1.6 - 0.15));
  }
  // The staff, dark-edged, a hot core.
  for (let y = 0; y >= -12; y--) {
    p.px(1, y, LIME[0]);
    p.px(-1, y, LIME[0]);
    p.px(0, y, hot ? (y > -9 ? WHITE : LIME[6]) : y % 3 === flick ? LIME[5] : LIME[4]);
  }
  // The hook at its top, curling in toward the bread.
  const hook = [[0, -13], [-1, -15], [-3, -16], [-5, -15], [-6, -13], [-5, -11], [-3, -11]];
  for (let i = 0; i < hook.length - 1; i++) {
    const [x0, y0] = hook[i], [x1, y1] = hook[i + 1];
    p.line(x0, y0 - 1, x1, y1 - 1, LIME[0]);
    p.line(x0 + 1, y0, x1 + 1, y1, LIME[0]);
  }
  for (let i = 0; i < hook.length - 1; i++) {
    const [x0, y0] = hook[i], [x1, y1] = hook[i + 1];
    p.line(x0, y0, x1, y1, hot ? LIME[6] : i % 2 ? GOLD[4] : LIME[4]);
  }
  p.px(-3, -11, GOLD[5]);
  // Its foot, split into the sand.
  p.px(-1, 0, LIME[5]), p.px(-2, 1, LIME[3]), p.px(1, 1, LIME[3]);
  glow(p, B, 0, -7, 9, LIME[4], hot ? 0.55 : 0.25 + flick * 0.08);
  for (let i = 0; i < 3; i++) {
    const h = 4 + ((i * 3.1 + f * 1.7) % 7);
    p.dot(-2 - i * 2 + flick, -h - 3, LIME[i ? 4 : 5], 1 - h / 12);
  }
}

// ── A tear: wet strings across the opening rip, grubs spilled, lime spat ──
function tear(p, t) {
  const B = [-24, -26, 24, 2];
  const k = t / 0.3, gap = 2 * 52 * t;
  // The rip's flash, a white frame as it goes.
  if (t < 0.06) {
    const L = 15 * (1 - t / 0.06 * 0.4);
    for (let y = 0; y > -L; y--) {
      const w = (1 - abs(y + L / 2) / (L / 2)) * 2.2;
      for (let x = -w; x <= w; x++) p.px(x, y, abs(x) < w * 0.4 ? WHITE : LIME[5]);
    }
    glow(p, B, 0, -7, 18, LIME[5], 0.7);
  }
  // Strings of slime sagging across the opening, thinning and snapping.
  for (const [i, [hy, snap]] of [[-4, 0.13], [-8, 0.19], [-12, 0.24], [-6, 0.28]].entries()) {
    if (t > snap) continue;
    const half = max(1, gap / 2 - 2), sag = 2 + gap * 0.18 + i;
    const thin = 1 - t / snap;
    for (let x = -half; x <= half; x += 0.5) {
      const u = x / half, y = hy + sag * (1 - u * u);
      p.dot(x, min(-0.5, y), thin > 0.5 ? PUS[4] : PUS[3], 0.4 + 0.6 * thin);
      if (thin > 0.6 && abs(u) < 0.5) p.dot(x, min(-0.5, y) - 1, PUS[5], 0.7 * thin);
    }
  }
  // Broken ends, recoiling.
  for (const [i, snap] of [0.13, 0.19, 0.24, 0.28].entries()) {
    if (t <= snap) continue;
    const q = clamp((t - snap) / 0.08), hy = [-4, -8, -12, -6][i];
    for (const s of [-1, 1]) {
      const x0 = s * max(2, gap / 2 - 2), L = 4 * (1 - q) + 1;
      p.line(x0, hy, x0 - s * 0.5, hy + L, PUS[3], 1 - q * 0.6);
    }
  }
  // Spilled grubs: they drop out of the rip and squirm on the sand.
  for (let i = 0; i < 6; i++) {
    const t0 = 0.02 + i * 0.03, a = t - t0;
    if (a < 0) continue;
    const x = (rn(i, 2) - 0.5) * (6 + gap * 0.6), vy = -20 - rn(i, 3) * 30;
    const y = min(-1, -8 + vy * a + 260 * a * a);
    grub(p, x + (rn(i, 4) - 0.5) * 30 * a, y, 4.5, rn(i, 5) * PI + sin(t * 40 + i) * 0.5, sin(t * 50 + i) * 0.9, 1.3, false, 1 - clamp((a - 0.18) / 0.1));
  }
  // Lime spat out of it.
  for (let i = 0; i < 12; i++) {
    const ang = -PI * (0.1 + 0.8 * rn(i, 11)), sp = 50 + rn(i, 12) * 90;
    const x = cos(ang) * sp * t, y = -6 + sin(ang) * sp * t + 300 * t * t;
    if (y > 0) {
      p.dot(x, 0, LIME[3], 1 - k);
      continue;
    }
    p.px(x, y, i % 3 ? LIME[4] : LIME[6]);
    if (i % 2) p.dot(x - cos(ang), y - sin(ang), LIME[2], 0.6);
  }
  // A splat on the sand where it parted.
  for (let x = -6 - gap / 2; x <= 6 + gap / 2; x++) p.blend(x, 0, PUS[1], 0.6 * (1 - k * 0.5));
  glow(p, B, 0, -4, 12, LIME[4], 0.3 * (1 - k));
}

// ── The crawling pieces: halves, quarters, crumbs. Each faces right; a loop of its crawl ──
function piece(p, t, D, w, h, n, seed, trail, R, len) {
  const ph = (t / D) % 1;
  slime(p, w, trail, ph, seed, 1);
  mound(p, w, h, ph, seed, n, { R, len, reach: w > 18 ? 1.1 : 0.7, glints: w > 18 ? 3 : 2 });
  // The wet of it lit lime from below.
  p.glow(0, -1, min(w * 0.55, 10), LIME[3], 0.14);
}

// ── The heap re-formed (0 to 2), the burst (3 white, 4 to 7 a fountain of grubs), its fall (8, 9) ──
function whole(p, t) {
  const f = round(t * 20), B = [-32, -62, 32, 2];
  if (f <= 2) {
    // Two quarters crawl into one another and heap up, swelling.
    const H = 10 + f * 5, W = 22 + f;
    slime(p, W, 0, f / 3, 21, 1);
    mound(p, W, H, f / 3, 23, 10 + f * 3, { len: 5.8, reach: 0.3 });
    glow(p, B, 0, -H * 0.6, 12 + f * 4, LIME[4], 0.18 + f * 0.12);
    // It strains: light leaks out of the split in its crown.
    for (let y = -H + 1; y < -H + 3 + f * 2; y++) p.px(0, y, f === 2 ? LIME[6] : LIME[4]);
    return;
  }
  const b = (f - 3) / 20; // seconds into the burst
  if (f === 3) {
    // The hero frame: the heap splits and a white column of it goes up.
    for (let y = 0; y > -50; y--) {
      const u = -y / 50, w = 17 * (1 - u * 0.25) + sin(y * 0.7) * 1.2;
      for (let x = -w; x <= w; x++) {
        const v = abs(x) / w;
        p.px(x, y, v < 0.45 ? WHITE : v < 0.75 ? LIME[6] : v < 0.9 ? LIME[5] : LIME[4]);
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = -PI / 2 + (i - 4.5) * 0.24;
      p.line(cos(a) * 8, -46 + sin(a) * 4, cos(a) * 18, -46 + sin(a) * 14, LIME[6]);
    }
    glow(p, B, 0, -26, 30, LIME[5], 0.85);
    glow(p, B, 0, -8, 24, WHITE, 0.6);
    return;
  }
  // The fountain: a thick column of grubs and bile thrown straight up, spilling over at the top and raining out.
  const up = f <= 7 ? 1 : f === 8 ? 0.55 : 0.12;
  const H = 48 * up;
  const sway = sin(f * 1.9) * 1.4;
  if (H > 4) {
    // The column, translucent bile round a core of packed grubs.
    p.shade(-19, -H - 4, 19, 0.5, (x, y, out) => {
      const v = -y / H;
      const w = (16.5 - v * 3 + sin(y * 0.55 + f * 2.1) * 1.6) * (f === 8 ? 0.8 : 1);
      const dx = abs(x - sway * v);
      if (dx > w || v > 1.04) return;
      const e = dx / w;
      out.c = e > 0.86 ? PUS[1] : e > 0.62 ? (rn(x, y, f) < 0.3 ? LIME[4] : LIME[3]) : e > 0.3 ? PUS[3] : PUS[4];
    });
    // Grubs packed in it, tumbling up.
    for (let i = 0; i < 20; i++) {
      const v = ((rn(i, 31) + b * 4.5) % 1), y = -v * H;
      if (-y > H - 2) continue;
      const w = 14 - v * 3, x = (rn(i, 32) - 0.5) * 2 * w * 0.8 + sway * v;
      grub(p, x, y, 5.5 + rn(i, 33) * 2, rn(i, 34) * TAU + b * 20, sin(b * 30 + i) * 1.1, 1.6, rn(i, 35) < 0.3);
    }
    // The crown: it spills over and flings them out.
    for (let i = 0; i < 9; i++) {
      const a = -PI / 2 + (i - 4) * 0.38, L = 6 + (f - 4) * 2.2 + rn(i, 36) * 4;
      const x0 = sway, y0 = -H;
      p.line(x0 + cos(a) * 4, y0 + sin(a) * 3, x0 + cos(a) * L, y0 + sin(a) * L * 0.5 + (f - 4) * 1.5, i % 2 ? LIME[5] : PUS[4]);
    }
  }
  // Grubs and gobbets raining out to either side.
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1, t0 = (i >> 1) * 0.012, a = b - t0;
    if (a < 0) continue;
    const vx = s * (25 + rn(i, 41) * 55), vy = -60 - rn(i, 42) * 80;
    const x = vx * a, y = -H * 0.85 + vy * a + 480 * a * a;
    if (y > -1) {
      grub(p, x, -1, 4.5, rn(i, 43) * PI, sin(b * 40 + i), 1.3, false, 1);
      continue;
    }
    if (i % 3) grub(p, x, y, 5, atan2v(vy + 960 * a, vx), sin(b * 40 + i) * 1.2, 1.4);
    else p.circle(x, y, 1.4, LIME[4]), p.px(x - 0.5, y - 0.5, LIME[6]);
  }
  // The heap it came from, torn open at the foot.
  for (let x = -16; x <= 16; x++) p.blend(x, 0, PUS[1], 0.7);
  glow(p, B, 0, -H * 0.5 - 4, 26, LIME[4], 0.4 * up + 0.1);
}
const atan2v = (y, x) => Math.atan2(y, x);

// ── A crumb burrowing in, the sand closing over it ──
function burrow(p, t) {
  const f = round(t * 10), B = [-10, -10, 10, 2];
  const sink = [0, 3, 5, 7, 8][f];
  // The dimple and the damp ring round it.
  p.ellipse(0, 0.5, 5 + f * 0.6, 1.6, PUS[0]);
  for (let x = -6 - f; x <= 6 + f; x++) p.blend(x, 0, PUS[1], 0.5);
  if (f < 3) {
    // The crumb, going in head first.
    const H = 7 - sink;
    if (H > 1) mound(p, 11 - f * 2, H, f * 0.25, 51, 4, { R: 1.4, len: 4.6, glints: 1 });
    // Sand flicked up.
    for (let i = 0; i < 8; i++) {
      const s = i % 2 ? 1 : -1, a = t + 0.02 * i, x = s * (3 + 22 * a * (0.5 + rn(i, 5))), y = -(18 * a - 60 * a * a) * 2 * (0.6 + rn(i, 6));
      if (y < 0) p.px(x, y, i % 3 ? hex('#97745a') : hex('#70503c'));
    }
  }
  // Tails still twitching out of the sand.
  const tails = f < 3 ? 0 : f === 3 ? 2 : 1;
  for (let i = 0; i < tails; i++) {
    const x = (i - 0.5) * 3;
    grub(p, x, -1.5, 3.6, -PI / 2 + (i ? 0.6 : -0.5), (f % 2 ? 0.8 : -0.8), 1.2);
  }
  // The rim of the hole, lit lime from below.
  for (let x = -4; x <= 4; x++) p.px(x, -0.5 + (abs(x) > 2 ? 0 : 1) * 0 , abs(x) === 4 ? PUS[2] : PUS[0]);
  p.px(-3, -1, PUS[3]);
  if (f < 4) glow(p, B, 0, -1, 6, LIME[3], 0.2);
}

// ── What the burst leaves: a ring of crushed grubs in a pale slick, soaking into the sand ──
function slick(p, t) {
  const f = round(t * 4), k = f / 7, B = [-32, -7, 32, 3];
  const RX = 28 - k * 6, RY = 2.6 - k * 0.6;
  // The slick, pale and wet, going dark as it soaks in.
  p.shade(-RX - 1, -RY - 1, RX + 1, RY + 1, (x, y, out) => {
    const d = hypot(x / RX, y / RY);
    if (d > 1) return;
    const n = rn(x, y, 3);
    out.c = d > 0.85 ? PUS[1] : k < 0.4 ? (n < 0.12 ? PUS[5] : d < 0.5 ? PUS[4] : PUS[3]) : k < 0.75 ? (d < 0.5 ? PUS[3] : PUS[2]) : PUS[1];
    out.a = clamp(1.15 - k * 0.55 - d * 0.2);
  });
  // The ring of crushed grubs, flattened round its edge; the freshest still twitch.
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + rn(i, 2) * 0.4, x = cos(a) * (RX + 1) * 0.92, y = sin(a) * RY * 0.9;
    const still = f > 3 || i % 3;
    grub(p, x, y - 0.5, 4.5 + rn(i, 3) * 2, a + PI / 2 + (still ? 0 : sin(f * 2.4 + i) * 0.5), still ? 0.3 : sin(f * 3 + i), 1.2, true, 1 - k * 0.7);
    if (!still) p.px(x + 1, y - 1, PUS[5]);
  }
  // Glints on the fresh slick.
  if (k < 0.6) for (let i = 0; i < 5; i++) p.px(-RX * 0.6 + rn(i, 9) * RX * 1.2, -0.5 + rn(i, 8), PUS[5]);
  glow(p, B, 0, -1, 14, LIME[3], 0.18 * (1 - k));
}

export const ANIMS = [
  { id: 'maggot.rise', size: [40, 34], origin: [20, 31], fps: 10, frames: 8, light: 0.6, draw: rise },
  { id: 'maggot.sign', size: [48, 12], origin: [24, 8], fps: 8, frames: 4, light: 0.6, draw: sign },
  { id: 'maggot.tick', size: [36, 14], origin: [18, 11], fps: 8, frames: 3, light: 0.6, draw: tick },
  { id: 'maggot.bracket', size: [48, 22], origin: [44, 18], fps: 8, frames: 3, light: 0.6, draw: bracket },
  { id: 'maggot.tear', size: [48, 28], origin: [24, 26], fps: 20, frames: 6, light: 0.6, draw: tear },
  { id: 'maggot.half', size: [40, 22], origin: [26, 20], fps: 12, frames: 4, loop: true, light: 0.5, draw: (p, t) => piece(p, t, 4 / 12, 24, 17, 14, 61, 13, 1.6, 6.2) },
  { id: 'maggot.quarter', size: [30, 16], origin: [19, 14], fps: 14, frames: 4, loop: true, light: 0.5, draw: (p, t) => piece(p, t, 4 / 14, 18, 13, 9, 71, 9, 1.5, 5.4) },
  { id: 'maggot.crumb', size: [22, 12], origin: [14, 10], fps: 16, frames: 4, loop: true, light: 0.5, draw: (p, t) => piece(p, t, 4 / 16, 13, 10, 5, 81, 7, 1.4, 4.8) },
  { id: 'maggot.whole', size: [64, 64], origin: [32, 62], fps: 20, frames: 10, light: 0.6, draw: whole },
  { id: 'maggot.burrow', size: [20, 12], origin: [10, 10], fps: 10, frames: 5, light: 0.5, draw: burrow },
  { id: 'maggot.slick', size: [64, 10], origin: [32, 7], fps: 4, frames: 8, light: 0.5, draw: slick },
];

void mix;
void smooth;
void ease;
void sqrt;
