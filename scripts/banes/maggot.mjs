// The Maggot Bishop's bane (T-165): He breaks the bread. Drawn from scratch on PixelFX core, frame by frame: a loaf braided
// of fat maggots heaving up through a blessing burned into the sand, the tears that split it, the halves, quarters and
// crumbs that crawl away on wet trails, the heap that comes home and bursts in a geyser of bile and grubs, and what is
// left. The grubs are the bishop's own flesh (GRUB), the blessing and the bile are the Pit's lime, the sign has his
// mitre's gold and the far marks are his crozier.
import { clamp, hex, rand, noise2, ease, Rng, Particles, Lights, P, TAU, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, floor, round, sqrt, pow, PI, hypot } = Math;

// ── Colours ──
const G = ['#2a1820', '#5b3a42', '#95696a', '#cba293', '#ecd0b6', '#fff5de'].map(hex); // grub flesh, dark to pale
const GB = ['#1a0e14', '#3e252d', '#6c4a4e', '#95696a', '#b9958a', '#d9bda7'].map(hex); // the same in shade
const PUS = ['#1d1c0c', '#42431c', '#757a33', '#aab055', '#d9dc8c', '#fbfbd2'].map(hex);
const LIME = ['#0b0910', '#1d1c0c', '#4f6a1c', '#8fbf3a', '#c8f06a', '#ecffb0', '#fbfbd2'].map(hex);
const GOLD = ['#1c0f0c', '#432613', '#7d4b1c', '#b98030', '#e9bd5a', '#fff0b4'].map(hex);
const MOUTH = hex('#2e0a14');
const GORE = hex('#6a1626');
const SCORCH = hex('#0b0910');
const SAND = ['#4b332a', '#70503c', '#97745a'].map(hex);
// The bishop's own body: cream grub rolls under a hard dark line. Lit, and one step down for the lowest course.
const FLESH = ['#0b0910', '#5b3a42', '#95696a', '#cba293', '#ecd0b6', '#fff5de'].map(hex);
const FLESH_LOW = ['#0b0910', '#2a1820', '#5b3a42', '#95696a', '#cba293', '#ecd0b6'].map(hex);
const INK = hex('#0b0910');

// ── Small tools ──
/** A number in [0, 1) from whole numbers, the same every time. */
const rn = (...n) => rand(...n.map((v) => floor(v)));
/** The local box of a canvas: [left, top, right, bottom], the last two not included. */
const boxOf = ([w, h], [ox, oy]) => [-ox, -oy, w - ox, h - oy];
/** Glow kept inside a canvas: its radius is cut to what fits between (x, y) and the edges of box b. */
function glow(p, b, x, y, r, c, k) {
  const R = min(r, x - b[0] - 1, b[2] - x - 1, y - b[1] - 1, b[3] - y - 1);
  if (R >= 1.5 && k > 0) p.glow(x, y, R, c, k);
}
/** Draws with nothing landing outside box b: for what flies (sparks, grubs, mist), which goes where it will. */
function within(p, b, fn) {
  const { put, add, blendPx } = p;
  const x0 = round(p.tx) + b[0], y0 = round(p.ty) + b[1], x1 = round(p.tx) + b[2], y1 = round(p.ty) + b[3];
  const ok = (sx, sy) => sx >= x0 && sx < x1 && sy >= y0 && sy < y1;
  p.put = (sx, sy, c, a) => ok(sx, sy) && put.call(p, sx, sy, c, a);
  p.add = (sx, sy, c, k) => ok(sx, sy) && add.call(p, sx, sy, c, k);
  p.blendPx = (sx, sy, c, a) => ok(sx, sy) && blendPx.call(p, sx, sy, c, a);
  try {
    fn();
  } finally {
    delete p.put;
    delete p.add;
    delete p.blendPx;
  }
}

/**
 * One grub: a tapered, ringed sausage from tail to head along `ang`, its middle pushed `bend` px aside, R its
 * half-thickness, lit from the top left, a dark mouth at its head. `C` its ramp (G, or GB for those in shade), `a` its
 * alpha (dithered).
 */
function grub(p, x, y, len, ang, bend, R, C = G, a = 1) {
  const ca = cos(ang), sa = sin(ang);
  const tx = x - ca * len * 0.5, ty = y - sa * len * 0.5;
  const hx = x + ca * len * 0.5, hy = y + sa * len * 0.5;
  const mx = x - sa * bend, my = y + ca * bend;
  const pad = R + 1.2;
  const segs = [[tx, ty, mx, my, 0], [mx, my, hx, hy, 0.5]];
  const rings = max(2, round(len / 1.9));
  p.shade(min(tx, hx, mx) - pad, min(ty, hy, my) - pad, max(tx, hx, mx) + pad, max(ty, hy, my) + pad, (px, py, out) => {
    let bd = 1e9, bu = 0, sx = 0, sy = 0;
    for (const [ax, ay, bx, by, u0] of segs) {
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
      const q = clamp(((px - ax) * dx + (py - ay) * dy) / L2);
      const cx = ax + dx * q, cy = ay + dy * q, d = hypot(px - cx, py - cy);
      if (d < bd) (bd = d), (bu = u0 + q * 0.5), (sx = cx), (sy = cy);
    }
    const r = R * (0.55 + 0.45 * sin(PI * (0.08 + bu * 0.84)));
    if (bd > r) return;
    // How far this pixel faces the light: 1 at the lit edge, -1 at the far one.
    const up = ((sy - py) + (sx - px) * 0.45) / r;
    let c;
    if (bd > r - 0.85) c = up > 0.35 ? C[1] : C[0];
    else if (bu > 0.93) c = MOUTH;
    else if (bu > 0.8) c = up > 0 ? C[3] : C[2];
    else {
      const ring = floor(bu * rings + 0.5) % 2;
      c = up > 0.45 ? (ring ? C[5] : C[4]) : up > -0.2 ? (ring ? C[4] : C[3]) : ring ? C[3] : C[2];
    }
    out.c = c;
    out.a = a;
  });
}

/**
 * One grub of the pile: a fat, curved maggot pinched at both ends, cream and lit from above (a pale band along its
 * back), creased into segments along its belly, a dark line under it so it parts from what lies beneath, a dark dot
 * for a head.
 */
function maggot(p, x, y, len, ang, bend, R, C = FLESH) {
  const ca = cos(ang), sa = sin(ang);
  const tx = x - ca * len * 0.5, ty = y - sa * len * 0.5;
  const hx = x + ca * len * 0.5, hy = y + sa * len * 0.5;
  const mx = x - sa * bend, my = y + ca * bend;
  const pad = R + 1.2;
  const segs = [[tx, ty, mx, my, 0], [mx, my, hx, hy, 0.5]];
  const rings = max(2, len / 2.4);
  p.shade(min(tx, hx, mx) - pad, min(ty, hy, my) - pad, max(tx, hx, mx) + pad, max(ty, hy, my) + pad, (px, py, out) => {
    let bd = 1e9, bu = 0, sx = 0, sy = 0;
    for (const [ax, ay, bx, by, u0] of segs) {
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
      const q = clamp(((px - ax) * dx + (py - ay) * dy) / L2);
      const cx = ax + dx * q, cy = ay + dy * q, d = hypot(px - cx, py - cy);
      if (d < bd) (bd = d), (bu = u0 + q * 0.5), (sx = cx), (sy = cy);
    }
    const r = R * (0.35 + 0.65 * pow(sin(PI * (0.02 + bu * 0.96)), 0.6));
    if (bd > r) return;
    // 1 facing up into the light (from the top left), -1 facing the sand.
    const up = (sy - py + (sx - px) * 0.3) / max(0.7, r);
    const crease = (bu * rings) % 1 < 0.3;
    out.c = up > 0.5 ? C[5] : up > -0.2 ? C[4] : up > -0.62 ? (crease ? C[2] : C[3]) : C[1];
  });
  p.px(hx - ca * 1.4, hy - sa * 1.4, MOUTH);
}

/** Records what fn paints in box b, then rings it in a hard dark line above the sand (y < 0): the bishop's own outline. */
function inked(p, b, fn, c = INK) {
  const w = b[2] - b[0], h = b[3] - b[1];
  const was = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) was[y * w + x] = p.get(b[0] + x, b[1] + y);
  fn();
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = p.get(b[0] + x, b[1] + y);
    data[y * w + x] = v !== was[y * w + x] && b[1] + y < 0 ? 1 : 0;
  }
  p.outline({ w, h, data }, b[0], b[1], c, (mx, my) => (b[1] + my < 0 ? 1 : 0));
}

/**
 * A loaf: a heap of fat cream maggots, w wide and h high, standing on y = 0 about x = 0, its head to the right; laid
 * staggered like a heap, not in courses, every grub curled, the higher lying over the lower. ph (0..1): one heave.
 * o.wave: it crawls by peristalsis (the rear squashes 2 px while the front swells 1 px forward, then the reverse).
 * o.cut: its back is a torn face. o.R: a grub's half-thickness; o.len: their length. Returns the height of its crown.
 */
function loaf(p, w, h, ph, seed, o = {}) {
  const R = o.R ?? 2.3, len = o.len ?? 9;
  const s1 = o.wave ? sin(TAU * ph) : 0;
  const H = h + (o.wave ? 0 : 0.6 * sin(TAU * ph));
  const rearDrop = 2 * max(0, s1), frontDrop = 1.5 * max(0, -s1), swell = max(0, s1), ext = s1;
  const ease1 = (v) => sin((PI / 2) * min(1, v * 1.5));
  /** Its height at u (-1 its back .. 1 its front). */
  const top = (u) => H * pow(max(0, 1 - u * u), 0.42) - rearDrop * ease1(max(0, -u)) - frontDrop * ease1(max(0, u)) + swell * max(0, u);
  /** Its x at u, and back. */
  const X = (u) => u * (w / 2) + ext * max(0, u);
  const U = (x) => (x >= 0 ? x / (w / 2 + ext) : x / (w / 2));
  /** How far out (u) it reaches at a height. */
  const reachAt = (yy) => {
    let lo = 0, hi = 1;
    for (let n = 0; n < 12; n++) {
      const m = (lo + hi) / 2;
      top(m) > yy && top(-m) > yy ? (lo = m) : (hi = m);
    }
    return lo;
  };
  // The dark between the grubs.
  p.shade(-w / 2 - 1, -H - 3, w / 2 + 2, 0.5, (x, y, out) => {
    const u = U(x);
    if (abs(u) > 0.9 || -y > top(u) - 2.5 || y > 0) return;
    out.c = FLESH_LOW[1];
  });
  // The grubs, lowest first: staggered, each curled the other way from its neighbour, tilted with the slope.
  const rows = max(2, round(H / (R * 2.1)));
  let i = 0;
  for (let j = 0; j < rows; j++) {
    const v = (j + 0.5) / rows;
    const yy = v * H * 0.94;
    const ur = reachAt(yy);
    const span = 2 * ur * (w / 2);
    const m = max(1, round(span / len));
    const stag = m > 1 ? ((j % 2) - 0.5) * 0.35 : 0;
    for (let n = 0; n < m; n++, i++) {
      const u = clamp(-ur + ((n + 0.5 + stag) / m) * 2 * ur, -0.85, 0.85);
      const x = X(u) + 0.6 * sin(TAU * ph + i * 2.1 + seed);
      const yc = -top(u) * v * 0.94 - (j === rows - 1 ? 0.3 : 0);
      const slope = (top(u - 0.1) - top(u + 0.1)) / (w * 0.1);
      const way = (i + seed + j) % 2 ? PI : 0;
      const ang = way + Math.atan(slope) * (way ? -1 : 1) * 0.7 + (rn(seed, i, 4) - 0.5) * 0.3;
      const bend = (way ? -1 : 1) * (1 + 0.4 * sin(TAU * ph + i * 1.7));
      const L = min(len * 1.25, max(R * 3, span / m + 1.5));
      maggot(p, x, yc, L, ang, bend, R * (1 + 0.07 * sin(TAU * ph + i * 1.9)), j === 0 ? FLESH_LOW : FLESH);
    }
  }
  if (o.cut) {
    // The torn back: raw, pus welling in it.
    for (let yy = 1; yy < top(-0.7) - 1; yy++) {
      let u = -1;
      while (u < 0 && top(u) < yy + 0.5) u += 0.02;
      const xl = X(u);
      p.px(xl, -yy, rn(seed, yy, 5) < 0.25 ? PUS[4] : GORE);
      if (yy % 3 === 1) p.px(xl + 1, -yy, MOUTH);
    }
  }
  return top(0);
}

/** Slime drooping off a torn back. */
function strings(p, w, H, ph) {
  for (let n = 0; n < 2; n++) {
    const yy = H * (0.25 + 0.3 * n), x0 = -w / 2 + 1;
    const L = 2.5 + n + 1.4 * sin(TAU * ph + n * 2.4), drop = 2 + n * 1.5 + sin(TAU * ph + n);
    p.line(x0, -yy, x0 - L, -yy + drop, PUS[3]);
    p.px(x0 - L, -yy + drop, PUS[5]);
  }
}

/** The wet it lies in: a lime rim under its base, standing it off the sand, and the smear trailing behind (to the left). */
function slime(p, w, trail, ph, seed, k = 1) {
  for (let x = -w / 2 - trail; x < -w / 2; x++) {
    const u = clamp((x + w / 2 + trail) / trail);
    p.blend(x, 0, G[2], 0.55 * u * k);
    if (rn(seed, x, 7) < 0.25 && (floor(ph * 4 + x * 0.37) & 1)) p.dot(x, 0, PUS[5], u * k);
  }
  for (let x = -w / 2; x <= w / 2 + 1; x++) {
    const u = (x + w / 2) / (w + 1);
    p.dot(x, 0, u > 0.2 ? LIME[4] : LIME[3], k);
    if (u > 0.08 && u < 0.92) p.dot(x, 1, (x + floor(ph * 8)) % 4 ? LIME[2] : LIME[4], k * 0.9);
  }
}

// ── The loaf heaving up through the sand: a lump from its first frame, then up, then breathing, then burning ──
const RISE = { size: [44, 34], origin: [22, 30] };
function rise(p, t) {
  const B = boxOf(RISE.size, RISE.origin);
  within(p, B, () => riseIn(p, t, B));
}
function riseIn(p, t, B) {
  const f = round(t * 10), k = min(1, f / 4);
  const hot = f === 6, sw = f >= 5 ? f - 5 : 0;
  const H = [7, 10.5, 14, 17, 19, 19.5, 19.5][f], W = [15, 18, 21, 24, 26, 26, 26][f];
  glow(p, B, 0, -H * 0.5 - 2, 16 + k * 6, LIME[4], 0.1 + 0.16 * k + (hot ? 0.15 : 0));
  // Sand thrown up round its foot as it breaks through.
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1, q = clamp((f + 1) / 4.5 - (i % 3) * 0.1), d = W / 2 + 1 + rn(i, 3) * 5 * q;
    const up = (0.4 + rn(i, 4)) * 9 * sin(PI * q);
    if (q > 0 && q < 1) p.px(s * d, -up, SAND[1 + (i % 2)]);
  }
  if (f === 0) {
    // The sand splits round it.
    p.ellipse(0, 0.5, W / 2 + 2, 1.8, SCORCH);
    for (let x = -W / 2 - 3; x <= W / 2 + 3; x++) if (rn(x, 9) < 0.5) p.px(x, -1 + (abs(x) > W / 2 ? 1 : 0), SAND[1]);
  }
  slime(p, W, 0, f / 4, 11, 1);
  let top = H;
  inked(p, B, () => {
    top = loaf(p, W, H, sw * 0.25, 3, { len: 9, R: 2.4 });
    // Heads still tasting the air as it comes up.
    if (f <= 2) for (let i = 0; i < 3; i++) maggot(p, (i - 1) * W * 0.3, -top + 0.5 - (i === 1 ? 1 : 0), 5, -PI / 2 + (i - 1) * 0.6, (i - 1) * 0.8 + 0.5, 1.5);
  });
  // Sand still sliding off its shoulders.
  if (f <= 3) for (let i = 0; i < 5; i++) p.px((i - 2) * (W / 5.5), -top * (0.55 + 0.3 * cos(i - 2)) + f * 2, SAND[2]);
  if (f >= 2) {
    // The cross scored into its face, lit from inside: where it will be torn. Flat on the loaf, not a spire on it.
    const a = f >= 4 ? 1 : 0.75, cy = round(-top * 0.62), hw = f >= 4 ? 5 : 4, vt = round(-top + 2.5);
    for (let x = -hw; x <= hw; x++) {
      p.dot(x, cy + 1, INK, a);
      p.dot(x, cy, abs(x) < 2 ? (hot ? WHITE : LIME[6]) : abs(x) === hw ? GOLD[4] : LIME[4], a);
    }
    for (let y = vt; y <= -2; y++) {
      p.dot(1, y, INK, a);
      p.dot(0, y, y === vt ? GOLD[4] : abs(y - cy) < 2 ? (hot ? WHITE : LIME[6]) : hot ? LIME[6] : LIME[5], a);
    }
    glow(p, B, 0, cy, 8, LIME[5], 0.3 * a + sw * 0.15);
    glow(p, B, 0, -H * 0.5, 10, LIME[4], hot ? 0.45 : 0.2);
  }
  // Drool down its sides.
  if (f >= 4) for (const s of [-1, 1]) for (let y = 0; y < 3 + sw * 2; y++) p.px(s * (W * 0.5 + 1), -H * 0.35 + y + (s > 0 ? 2 : 0), y > 1 ? PUS[5] : PUS[3]);
}

// ── The blessing burned into the sand: smouldering (0, 1), then flaring (2, 3) ──
const SIGN = { size: [52, 16], origin: [26, 10] };
function sign(p, t) {
  const f = round(t * 8), hot = f >= 2, B = boxOf(SIGN.size, SIGN.origin);
  const flick = f % 2;
  const RX = 19, RY = 3.6;
  // Scorch under every stroke.
  for (let y = -RY - 2; y <= RY + 2; y++) for (let x = -RX - 3; x <= RX + 3; x++) {
    const d = hypot(x / (RX + 2), y / (RY + 1.4));
    if (d <= 1) p.blend(x, y, SCORCH, d > 0.8 ? 0.6 : 0.35 + 0.2 * noise2(x * 0.3, y * 0.6, 3));
  }
  // The ring: lime, gold at its four stations, white where it flares.
  const n = 110;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = cos(a) * RX, y = sin(a) * RY;
    p.px(x * 0.97, y * 0.92 + 1, SCORCH);
    const lit = (i + flick * 3) % 9 < (hot ? 6 : 3);
    p.px(x, y, hot ? (lit ? LIME[6] : LIME[4]) : lit ? LIME[5] : LIME[3]);
  }
  // The cross laid in it, flat on the sand; its long arm is where the bread parts.
  for (let x = -15; x <= 15; x++) {
    p.px(x, 1, SCORCH);
    p.px(x, 0, hot ? (abs(x) < 6 ? WHITE : abs(x) < 11 ? LIME[6] : LIME[4]) : abs(x) > 12 ? GOLD[4] : (x + flick + 40) % 4 ? LIME[4] : LIME[5]);
  }
  for (let y = -3; y <= 3; y++) p.px(0, y, hot ? WHITE : abs(y) === 3 ? GOLD[4] : LIME[5]), p.px(-1, y, hot ? LIME[5] : LIME[3]);
  for (const [x, y] of [[-RX, 0], [RX, 0], [0, -RY], [0, RY]]) p.px(x, y, GOLD[5]), p.px(x + (x < 0 ? 1 : x > 0 ? -1 : 0), y, GOLD[4]);
  // Its light, and spores lifting off it.
  for (const x of [-13, 0, 13]) glow(p, B, x, -1, 6, LIME[4], hot ? 0.45 : 0.16 + flick * 0.07);
  if (hot) glow(p, B, 0, -2, 8, LIME[6], 0.4);
  for (let i = 0; i < (hot ? 8 : 4); i++) {
    const x = (rn(i, 41) - 0.5) * 36, h = 2 + ((rn(i, 42) * 6 + f * 1.6) % (hot ? 7 : 5));
    p.dot(x, -h, i % 3 ? LIME[4] : LIME[6], 1 - h / 9);
  }
}

// ── A tear mark: a gash torn in the sand where the bread will tear, a small cross of his blessing standing over it ──
const TICK = { size: [22, 18], origin: [11, 14] };
function tick(p, t) {
  const f = round(t * 8), hot = f >= 2, flick = f % 2, B = boxOf(TICK.size, TICK.origin);
  // The gash: 8 px long, 3 deep, black, a lime lip round it; a white thread down its middle when it is about to go.
  for (let x = -5; x <= 5; x++) {
    const edge = abs(x) >= 4;
    p.px(x, -1, edge ? LIME[3] : LIME[4]);
    p.px(x, 2, edge ? LIME[2] : LIME[3]);
  }
  for (let x = -4; x <= 4; x++) for (let y = -1 + (abs(x) === 4 ? 1 : 0); y <= 1; y++) if (y >= 0 || abs(x) < 4) p.px(x, y, INK);
  for (let x = -4; x <= 4; x++) p.px(x, -1, abs(x) === 4 ? LIME[3] : (x + flick * 2 + 20) % 3 ? LIME[4] : LIME[5]);
  if (hot) for (let x = -3; x <= 3; x++) p.px(x, 0, WHITE);
  else p.px(-1 + flick * 2, 0, LIME[3]);
  // The cross over it: dark-edged, lime, gold at its ends, white when it is about to go.
  const bar = -9;
  for (let y = -12; y <= -3; y++) p.px(-1, y, INK), p.px(1, y, INK);
  for (let x = -3; x <= 3; x++) p.px(x, bar - 1, INK), p.px(x, bar + 1, INK);
  p.px(0, -13, INK), p.px(-4, bar, INK), p.px(4, bar, INK);
  for (let y = -12; y <= -3; y++) p.px(0, y, y === -12 ? GOLD[5] : hot ? (y > -8 ? WHITE : LIME[6]) : (y + flick + 20) % 3 ? LIME[4] : LIME[6]);
  for (let x = -3; x <= 3; x++) if (x) p.px(x, bar, abs(x) === 3 ? GOLD[4] : hot ? LIME[6] : LIME[5]);
  glow(p, B, 0, -6, 8, LIME[4], hot ? 0.55 : 0.26 + flick * 0.08);
  // A mote or two off it.
  for (let i = 0; i < 2; i++) {
    const h = 3 + ((i * 3.7 + f * 1.9) % 5);
    p.dot((i ? 3 : -3) + flick, -h - 8, LIME[i ? 4 : 6], 1 - h / 9);
  }
}

// ── The farthest reach: his crozier in lime light, planted in the sand, hooked inward, its groove leading in ──
const BRACKET = { size: [50, 26], origin: [45, 22] };
function bracket(p, t) {
  const f = round(t * 8), hot = f >= 2, flick = f % 2, B = boxOf(BRACKET.size, BRACKET.origin);
  // The groove: how far the last crumb crawls, dashes running in toward the bread.
  for (let x = -40; x <= 0; x++) {
    const u = 1 - abs(x) / 41;
    p.blend(x, 1, SCORCH, 0.8 * u);
    const lit = (x - flick * 2 + 80) % 5 < 2;
    p.dot(x, 0, hot ? (lit ? LIME[6] : LIME[4]) : lit ? LIME[5] : LIME[3], clamp(u * 1.7 - 0.1));
  }
  // The staff: a dark edge, lime, a hot core.
  for (let y = 0; y >= -14; y--) {
    p.px(2, y, LIME[0]);
    p.px(-1, y, LIME[0]);
    p.px(1, y, hot ? LIME[5] : LIME[3]);
    p.px(0, y, hot ? (y > -11 ? WHITE : LIME[6]) : (y + flick * 2 + 30) % 4 < 2 ? LIME[6] : LIME[4]);
  }
  // The crook, curling in toward the bread, gold where his was gold.
  const hook = [[0, -15], [-1, -17], [-3, -18], [-6, -18], [-8, -16], [-8, -14], [-6, -12], [-4, -13]];
  for (let i = 0; i < hook.length - 1; i++) {
    const [x0, y0] = hook[i], [x1, y1] = hook[i + 1];
    p.line(x0, y0 - 1, x1, y1 - 1, LIME[0]);
    p.line(x0 + 1, y0 + 1, x1 + 1, y1 + 1, LIME[0]);
  }
  for (let i = 0; i < hook.length - 1; i++) {
    const [x0, y0] = hook[i], [x1, y1] = hook[i + 1];
    p.line(x0, y0, x1, y1, hot ? (i < 4 ? LIME[6] : WHITE) : i % 2 ? GOLD[4] : GOLD[5]);
  }
  p.px(-4, -13, hot ? WHITE : GOLD[5]);
  p.px(0, -15, GOLD[5]), p.px(1, -15, GOLD[3]);
  // Its foot, split into the sand.
  p.ellipse(0.5, 0.5, 2.6, 1.3, SCORCH);
  p.px(0, 0, LIME[6]), p.px(-2, 0, LIME[4]), p.px(3, 0, LIME[4]);
  glow(p, B, 0, -7, 7, LIME[4], hot ? 0.6 : 0.28 + flick * 0.08);
  glow(p, B, -4, -15, 6, GOLD[4], hot ? 0.45 : 0.2);
  for (let i = 0; i < 3; i++) {
    const h = 4 + ((i * 3.1 + f * 1.9) % 7);
    p.dot(-3 - i * 3 + flick, -h - 5, LIME[i ? 4 : 6], 1 - h / 11);
  }
}

// ── A tear: a white rip, wet strings sagging across the opening and snapping, grubs spilled, lime spat ──
const TEAR = { size: [56, 34], origin: [28, 30] };
function tear(p, t) {
  const B = boxOf(TEAR.size, TEAR.origin);
  within(p, B, () => {
    const k = t / 0.3, gap = 2 * 56 * t;
    // The rip: one white frame, a blade of light with rays off it, then its lime ghost.
    if (t < 0.11) {
      const q = t / 0.11, L = 20 - 7 * q, wide = 3.4 * (1 - q) + 0.8;
      for (let y = 1; y > -L; y--) {
        const w = sin(PI * clamp((1 - y) / (L + 1))) * wide;
        for (let x = -w; x <= w; x++) p.px(x, y, q < 0.4 ? (abs(x) < w * 0.55 ? WHITE : LIME[6]) : abs(x) < w * 0.4 ? LIME[6] : LIME[4]);
      }
      if (q < 0.4) for (let i = 0; i < 6; i++) {
        const a = -PI / 2 + (i - 2.5) * 0.52, r0 = 5, r1 = 12 + (i % 2) * 4;
        p.line(cos(a) * r0, -9 + sin(a) * r0, cos(a) * r1, -9 + sin(a) * r1, (u) => (u < 0.5 ? WHITE : LIME[5]));
      }
      glow(p, B, 0, -9, 20, LIME[5], 0.75 * (1 - q));
      glow(p, B, 0, -6, 9, WHITE, 0.6 * (1 - q));
    }
    // Strings of slime sagging across the opening, thinning and snapping.
    const strings = [[-5, 0.14], [-10, 0.2], [-14, 0.25], [-7, 0.29]];
    for (const [i, [hy, snap]] of strings.entries()) {
      const half = max(1, gap / 2 - 1), sag = 1.5 + gap * 0.16 + i;
      if (t <= snap) {
        const thin = 1 - t / snap;
        for (let x = -half; x <= half; x += 0.5) {
          const u = x / half, y = min(-0.5, hy + sag * (1 - u * u));
          p.px(x, y, thin > 0.45 ? PUS[4] : PUS[3]);
          if (thin > 0.55 && abs(u) < 0.6) p.px(x, y - 1, PUS[5]);
          if (thin > 0.3) p.dot(x, y + 1, PUS[2], 0.7);
        }
        // A bead of it, sliding to the middle and hanging.
        const by = min(-1, hy + sag + 1 + (1 - thin) * 2);
        p.px(0, by, PUS[5]), p.px(0, by + 1, LIME[4]);
      } else {
        // The broken ends recoil; its bead falls.
        const q = clamp((t - snap) / 0.07);
        for (const s of [-1, 1]) {
          const x0 = s * half, L = 5 * (1 - q) + 1;
          p.line(x0, hy, x0 - s * L * 0.4, hy + L, PUS[3], 1 - q * 0.5);
          p.px(x0 - s * L * 0.4, hy + L, PUS[5]);
        }
        const fall = (t - snap) * 90 + (t - snap) ** 2 * 400;
        if (hy + sag + fall < -1) p.px(0, hy + sag + fall, PUS[5]), p.px(0, hy + sag + fall - 1, LIME[4]);
      }
    }
    // Grubs spilled out of the rip: they drop and squirm on the sand.
    for (let i = 0; i < 5; i++) {
      const t0 = 0.03 + i * 0.035, a = t - t0;
      if (a < 0) continue;
      const x = (rn(i, 2) - 0.5) * 8 + (rn(i, 4) - 0.5) * 60 * a, vy = -30 - rn(i, 3) * 40;
      const y = min(-1.6, -9 + vy * a + 475 * a * a), down = y >= -1.6;
      grub(p, x, y, 5.5, down ? (i % 2 ? 0 : PI) + sin(t * 50 + i) * 0.5 : rn(i, 5) * TAU + a * 14, sin(t * 60 + i * 2) * 1.1, 1.5, i % 2 ? GB : G, 1 - clamp((t - 0.24) / 0.08));
    }
    // Lime spat out of it, in streaks that fall.
    for (let i = 0; i < 12; i++) {
      const ang = -PI * (0.12 + 0.76 * rn(i, 11)), sp = 55 + rn(i, 12) * 95, drag = 1 - 0.9 * t;
      const x = cos(ang) * sp * t * drag, y = -8 + sin(ang) * sp * t * drag + 320 * t * t;
      if (y > 0) {
        p.dot(x, 0, LIME[3], 1 - k);
        continue;
      }
      const vx = cos(ang) * sp, vy = sin(ang) * sp + 640 * t, v = hypot(vx, vy) || 1;
      p.line(x - (vx / v) * 2.5, y - (vy / v) * 2.5, x, y, (u) => (u > 0.6 ? (i % 3 ? LIME[5] : LIME[6]) : LIME[3]), 1 - k * 0.5);
      if (i % 3 === 0) p.light(x, y, LIME[4], 0.5 * (1 - k));
    }
    // The wet it leaves where it parted.
    for (let x = -5 - gap / 2; x <= 5 + gap / 2; x++) p.blend(x, 0, PUS[1], 0.65 * (1 - k * 0.6));
    glow(p, B, 0, -5, 12, LIME[4], 0.3 * (1 - k));
  });
}

// ── The crawling pieces: halves, quarters, crumbs. Each faces right, torn at its back; one squeeze of its crawl ──
const HALF = { size: [44, 30], origin: [28, 25] };
const QUARTER = { size: [34, 24], origin: [21, 19] };
const CRUMB = { size: [26, 18], origin: [16, 14] };
function piece(p, t, D, A, w, h, seed, trail, R, len) {
  const ph = (t / D) % 1, B = boxOf(A.size, A.origin);
  within(p, B, () => {
    slime(p, w, trail, ph, seed, 1);
    let top = h;
    inked(p, B, () => {
      top = loaf(p, w, h, ph, seed, { R, len, cut: true, wave: true });
      // One grub writhing over its crown, head rearing to taste the air, a beat behind the squeeze.
      const q = TAU * (ph - 0.25);
      const L = 5 + w * 0.18;
      maggot(p, -w * 0.05 + 0.8 * sin(q), -top + 0.2 - 0.6 * max(0, sin(q)), L, -0.35 - 0.45 * sin(q), -1.6 - 0.8 * cos(q), R * 0.78);
    });
    strings(p, w, top, ph);
    // Bile dripped off its torn back onto the trail.
    const d = floor(ph * 4);
    p.px(-w / 2 - 2 - d * 1.5, -(3 - d) * (d < 3 ? 1 : 0), LIME[d < 2 ? 5 : 4]);
    glow(p, B, 2, 0, 5, LIME[3], 0.25);
  });
}

// ── The two quarters that came home, heaping up on the blessing and swelling ──
const HEAP = { size: [44, 34], origin: [22, 30] };
function heap(p, t) {
  const f = round(t * 20), B = boxOf(HEAP.size, HEAP.origin);
  const H = 11 + f * 5, W = 23 + f;
  slime(p, W, 0, f / 3, 21, 1);
  let top = H;
  inked(p, B, () => (top = loaf(p, W, H, f / 3, 23, { len: 9, R: 2.4 })));
  // It strains: light leaks out of the split down its face.
  for (let y = -top + 1; y < -top + 3 + f * 4; y++) p.px((floor(y / 2) % 2) * (y % 2 ? 0 : 1), min(-1, y), f === 2 ? (y % 3 ? WHITE : LIME[6]) : y % 2 ? LIME[5] : LIME[4]);
  if (f === 2) for (const s of [-1, 1]) p.line(s * 2, -top, s * 6, -top - 4, LIME[6]), p.px(s * 7, -top - 5, WHITE);
  glow(p, B, 0, -H * 0.6, 10 + f * 3, LIME[4], 0.2 + f * 0.14);
  glow(p, B, 0, -top, 5 + f, WHITE, f * 0.2);
}

// ── The burst: a white column, a geyser of bile and grubs, its fall ──
const BURST = { size: [84, 78], origin: [42, 72], fps: 20, frames: 10 };
/** How long the geyser stands (s) before it falls: as long as it wounds (BURST in the bane). Frame 5, the first shown
 *  once it is harmless, is already breaking and dull: no white core, no bright lime. */
const STAND = 0.25;
function burst(o) {
  const R = new Rng(o.seed), B = boxOf(BURST.size, BURST.origin);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: ['#fbfbd2', '#ecffb0', '#c8f06a', '#8fbf3a', '#4f6a1c'], haze: '#4f6a1c' });
  const lights = new Lights();
  lights.add(0, -26, 34, LIME[5], 0.9, STAND);
  lights.add(0, -6, 18, WHITE, 0.8, 0.2);
  lights.add(0, -30, 30, LIME[3], 0.3, STAND + 0.05);
  // Bile thrown off it in drops.
  for (let i = 0; i < 16; i++) {
    const s = i % 2 ? 1 : -1, sp = R.range(80, 190), a = -PI / 2 + s * R.range(0.15, 0.7);
    ps.spawn(P.SPARK, s * R.range(4, 11), -R.range(20, 46), cos(a) * sp, sin(a) * sp, R.range(0.22, 0.45), WHITE, 1, R.range(0.02, 0.18));
  }
  // Spores lifting off the wet as it falls: lime motes drifting up and out.
  for (let i = 0; i < 10; i++) ps.spawn(P.MOTE, R.range(-14, 14), -R.range(6, 36), R.range(-16, 16), -R.range(10, 26), R.range(0.25, 0.4), i % 3 ? '#c8f06a' : '#ecffb0', 0.6, R.range(0.2, 0.3));
  // The grubs it throws: up and out of its head, tumbling, down onto the sand, where they dig in.
  const grubs = [];
  for (let i = 0; i < 15; i++) {
    const s = i % 2 ? 1 : -1;
    grubs.push({ x: s * R.range(2, 10), y: -R.range(24, 40), vx: s * R.range(28, 105), vy: -R.range(20, 90), a: R.range(0, TAU), va: R.range(-16, 16), len: R.range(5.5, 8), wait: R.range(0, 0.08), down: 0, dim: R.chance(0.35) });
  }
  // Gobs of bile: thick tongues spilling off its crown.
  const gobs = [];
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1;
    gobs.push({ t0: 0.02 + (i >> 1) * 0.02 + R.range(0, 0.02), x: s * R.range(3, 9), vx: s * R.range(22, 78), vy: -R.range(40, 100), fat: R.range(1.3, 2.3), land: -1 });
  }
  let t = 0;
  const gobAt = (g, a) => [g.x + g.vx * a, -46 + g.vy * a + 480 * a * a];
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
      lights.update(dt);
      for (const g of grubs) {
        if ((g.wait -= dt) > 0) continue;
        if (g.down) {
          g.down += dt;
          continue;
        }
        g.vy += 900 * dt;
        g.vx -= g.vx * 1.4 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.a += g.va * dt;
        if (g.y >= -1.6 && g.vy > 0) (g.y = -1.6), (g.down = dt);
      }
      for (const g of gobs) if (g.land < 0 && t > g.t0 && gobAt(g, t - g.t0)[1] >= -1) g.land = t - g.t0;
    },
    draw(p) {
      within(p, B, () => {
        const hero = t < 0.025;
        const fall = t < STAND - 1e-6 ? 0 : clamp(0.4 + (t - STAND) / 0.15), gone = fall >= 1;
        // The ring it throws across the sand.
        const rr = 9 + 29 * ease.outCubic(clamp(t / 0.32)), ra = 1 - clamp((t - 0.12) / 0.26);
        if (ra > 0) {
          p.shade(-rr - 2, -5, rr + 2, 5, (x, y, out) => {
            const d = hypot(x / rr, y / max(1.5, rr * 0.13));
            if (abs(d - 1) > 1.6 / rr) return;
            out.c = hero ? WHITE : t >= STAND ? (d > 1 ? PUS[1] : PUS[2]) : d > 1 ? LIME[3] : y < 0 ? LIME[4] : LIME[6];
            out.a = ra * (y < 0 ? 0.7 : 1);
          });
        }
        ps.draw(p, 'back');
        // The reek it leaves standing where it fell: a torn, translucent spore haze that rises and thins.
        const reek = clamp((t - 0.18) / 0.12) * (1 - clamp((t - 0.36) / 0.2));
        if (reek > 0) {
          const lift = (t - 0.18) * 30;
          for (let y = -60; y < -2; y++) for (let x = -26; x <= 26; x++) {
            const cy = -26 - lift, d = hypot(x / 22, (y - cy) / 26);
            const n = noise2(x * 0.16, (y + lift * 1.6) * 0.16, 13) + 0.5 * noise2(x * 0.4, y * 0.4 - t * 6, 17);
            const v = n + 0.9 - d * 1.5;
            if (v < 0.2) continue;
            p.blend(x, y, v > 0.7 ? PUS[4] : v > 0.45 ? PUS[3] : PUS[2], reek * clamp((v - 0.2) * 1.6) * 0.45);
          }
        }
        // The column. Bile streaming up round a pale core, its edge torn, its head swelling; then it breaks into
        // strands and falls.
        const H = 50 + 2 * sin(t * 40);
        const drift = t < STAND ? -t * 250 : -STAND * 250 + (t - STAND) ** 2 * 900;
        if (!gone) {
          p.shade(-24, -H - 4, 24, 1, (x, y, out) => {
            const v = -y / H;
            if (v < 0 || v > 1.04) return;
            let w = 14 + 1.4 * sin(v * 6 - t * 34);
            if (v < 0.14) w += 5 * (1 - v / 0.14) ** 2;
            if (v > 0.62) w += 3.4 * sin(clamp((v - 0.62) / 0.36) * PI);
            if (v > 0.9) w *= sqrt(max(0, 1 - ((v - 0.9) / 0.14) ** 2));
            w += 1.5 * noise2(y * 0.3 + drift * 0.3, x > 0 ? 3 : 7, 5);
            w *= 1 - 0.45 * fall;
            const dx = abs(x - sin(v * 3 + t * 20) * 1.2 * v);
            if (dx > w) return;
            const e = dx / w;
            const streak = 0.5 + 0.5 * noise2(x * 0.75 + 11, (y + drift) * 0.13, 9);
            // Falling, it comes apart from the top: only its thickest strands hold, and they thin.
            if (fall > 0 && streak < fall * 1.25 - 0.15 + (1 - v) * 0.2 * (1 - fall)) return;
            if (hero) return void (out.c = e < 0.62 ? WHITE : e < 0.86 ? LIME[6] : LIME[4]);
            // Spent: the strands left hanging are dull and see-through.
            if (fall > 0) return void ((out.c = e > 0.6 ? PUS[1] : streak > 0.75 ? LIME[3] : PUS[2]), (out.a = 0.75 - 0.35 * fall));
            out.c = e > 0.9 ? LIME[2]
              : e > 0.7 ? (streak > 0.58 ? LIME[4] : LIME[3])
              : e > 0.4 ? (streak > 0.64 ? LIME[5] : streak < 0.3 ? LIME[3] : LIME[4])
              : streak > 0.55 ? LIME[6] : streak < 0.25 ? LIME[4] : LIME[5];
          });
        }
        if (hero) {
          // The hero frame: rays off its head, a hard flash at its foot.
          for (let i = 0; i < 11; i++) {
            const a = -PI / 2 + (i - 5) * 0.27, r0 = 15, r1 = 22 + (i % 2) * 6 + (i === 5 ? 4 : 0);
            p.line(cos(a) * r0, -44 + sin(a) * r0 * 0.7, cos(a) * r1, -44 + sin(a) * r1 * 0.7, (u) => (u < 0.6 ? WHITE : LIME[5]));
          }
          p.ellipse(0, 0, 25, 3, WHITE);
        } else if (!gone) {
          // Grubs packed in it, swept up.
          for (let i = 0; i < 11; i++) {
            const v = (rn(i, 31) + t * (2.2 - fall * 4)) % 1;
            if (v < 0.04 || v > 0.9 || rn(i, 37) < fall) continue;
            const x = (rn(i, 32) - 0.5) * 19 + sin(v * 3 + t * 20) * 1.2 * v;
            grub(p, x, -v * H, 6.5 + rn(i, 33) * 2, -PI / 2 + (rn(i, 34) - 0.5) * 1.6 + t * (rn(i, 36) - 0.5) * 18, sin(t * 34 + i * 2) * 1.4, 1.8, rn(i, 35) < 0.4 ? GB : G);
          }
        }
        // Gobs spilling off its crown and raining out.
        for (const g of gobs) {
          const a = t - g.t0;
          if (a < 0 || hero) continue;
          const [x, y] = gobAt(g, a);
          if (g.land >= 0) {
            // A splat where it came down.
            const q = clamp((a - g.land) / 0.2), lx = gobAt(g, g.land)[0];
            for (let d = -2; d <= 2; d++) p.dot(lx + d * (1 + q), -0.5, abs(d) > 1 ? LIME[3] : LIME[5], 1 - q);
            continue;
          }
          // A drop with a short tail: stretched along its way, never a stick.
          const [bx0, by0] = gobAt(g, max(0, a - 0.03));
          const dl = hypot(x - bx0, y - by0) || 1, tl = min(dl, 4 + g.fat);
          const bx = x - ((x - bx0) / dl) * tl, by = y - ((y - by0) / dl) * tl;
          p.beam(bx, by, x, y, g.fat * 0.9, (u) => (u < 0.5 ? LIME[2] : LIME[3]));
          p.circle(x, y, g.fat * 0.8, LIME[4]);
          p.px(x - 0.5, y - 0.5, LIME[6]);
          p.glow(x, y, 4, LIME[4], 0.3);
        }
        // The grubs it threw.
        for (const g of grubs) {
          if (g.wait > 0 || hero) continue;
          if (g.down) {
            const q = clamp(g.down / 0.22);
            if (q < 1) grub(p, g.x, -1.6 + q * 2.4, g.len * (1 - q * 0.5), (g.vx > 0 ? 0 : PI) + sin(g.down * 50) * 0.5, sin(g.down * 60) * 1.2, 1.6, g.dim ? GB : G);
            p.blend(g.x, 0, PUS[1], 0.7);
            p.blend(g.x + 1, 0, PUS[1], 0.5);
          } else grub(p, g.x, g.y, g.len, g.a, sin(g.a * 3) * 1.4, 1.7, g.dim ? GB : G);
        }
        // What is left at its foot: the wet, going dull.
        const wet = clamp(t / 0.1) * (1 - clamp((t - 0.42) / 0.12));
        for (let x = -17; x <= 17; x++) p.blend(x, 0, PUS[1], 0.7 * wet), p.blend(x, 1, PUS[0], 0.4 * wet * (1 - abs(x) / 18));
        ps.draw(p, 'front');
        lights.draw(p);
        if (!gone && !fall) p.glow(0, -H * 0.5, 22, LIME[4], 0.3);
      });
    },
  };
}

// ── A crumb burrowing in, the sand closing over it ──
const BURROW = { size: [24, 16], origin: [12, 12] };
function burrow(p, t) {
  const f = round(t * 10), B = boxOf(BURROW.size, BURROW.origin);
  within(p, B, () => {
    // The dimple and the damp round it.
    for (let x = -7 - f * 0.5; x <= 7 + f * 0.5; x++) p.blend(x, 0, PUS[1], 0.55), p.blend(x, 1, PUS[0], 0.35 * (1 - abs(x) / 9));
    p.ellipse(0, 0.5, 4.6 - f * 0.4, 1.5, PUS[0]);
    if (f < 3) {
      // The crumb, going in head first: what is left of it above the sand, its tails up.
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, L = 7 - f * 2;
        maggot(p, s * (2.6 - f * 0.5), -L * 0.28 - 0.3, L, PI / 2 + s * (0.85 + f * 0.1), s * (f % 2 ? 1 : -0.6), 2 - f * 0.2, i ? FLESH_LOW : FLESH);
      }
      // Sand flicked up.
      for (let i = 0; i < 8; i++) {
        const s = i % 2 ? 1 : -1, a = t + 0.03 + 0.015 * i, x = s * (3 + 26 * a * (0.5 + rn(i, 5))), y = -(60 * a - 300 * a * a) * (0.5 + rn(i, 6));
        if (y < 0) p.px(x, y, SAND[1 + (i % 2)]);
      }
    } else if (f === 3) {
      // One tail still out of the sand, twitching.
      maggot(p, 1, -1.2, 4, PI / 2 + 0.9, 0.8, 1.3);
    }
    // The rim of the hole, lit lime from below while it is fresh.
    for (const s of [-1, 1]) p.px(s * (4.6 - f * 0.4), 0, f < 3 ? LIME[3] : PUS[2]);
    p.px(-2, -0.5, PUS[3]);
    if (f < 4) glow(p, B, 0, -1, 5, LIME[3], 0.3 - f * 0.06);
  });
}

// ── What the burst leaves: a ring of crushed grubs in a pale slick, soaking into the sand ──
const SLICK = { size: [72, 14], origin: [36, 9] };
function slick(p, t) {
  const f = round(t * 3), k = f / 5, B = boxOf(SLICK.size, SLICK.origin);
  within(p, B, () => {
    const RX = 30 - k * 7, RY = 2.8 - k * 0.8;
    // The slick: pale and wet, going dark from its edge as it soaks in.
    for (let y = floor(-RY - 1); y <= RY + 1; y++) for (let x = floor(-RX - 1); x <= RX + 1; x++) {
      const d = hypot(x / RX, y / RY);
      if (d > 1) continue;
      const wet = 1 - k - d * 0.35 + 0.18 * noise2(x * 0.35, y * 0.9, 4);
      // Fresh only in its first two frames; then spent: dark olive and old flesh, a dull flesh rim, nothing bright.
      const c = f < 2
        ? (d > 0.86 ? G[2] : wet > 0.6 ? PUS[2] : wet > 0.3 ? G[1] : PUS[1])
        : d > 0.84 ? G[2] : noise2(x * 0.3, y * 0.8, 9) > 0.1 ? G[1] : PUS[1];
      p.blend(x, y, c, clamp(1.1 - k * 0.6 - d * 0.15));
    }
    // The ring of crushed grubs round it; the freshest still twitch.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + rn(i, 2) * 0.5, x = cos(a) * (RX + 1) * 0.9, y = sin(a) * RY * 0.8;
      const still = f > 2 || i % 3 > 0;
      if (rn(i, 7) < k * 0.9) continue;
      maggot(p, x, y - 0.8, 5.5 + rn(i, 3) * 2.5, (i % 2 ? 0 : PI) + 0.3 * sin(a) + (still ? 0 : sin(f * 2.4 + i) * 0.6), still ? 0.4 : sin(f * 3 + i) * 1.2, 1.35, k > 0.5 ? FLESH_LOW : FLESH);
    }
    // Glints on it while it is fresh, and the last of its light.
    if (f < 2) for (let i = 0; i < 4; i++) p.px(-RX * 0.6 + rn(i, 9) * RX * 1.2 + f, -1 + rn(i, 8) * 2, i % 2 ? WHITE : PUS[5]);
    if (f < 2) glow(p, B, 0, -1, 8, LIME[3], 0.25);
  });
}

// ── The wet smear a piece leaves on the sand: wet flesh with glints, drying to dark olive ──
const TRAILS = { size: [40, 4], origin: [20, 1] };
function trailMark(p, t) {
  const f = round(t * 2.5);
  for (let x = -19; x <= 19; x++) {
    // Thicker and fresher toward its front (right), tapering at both ends.
    const u = (x + 19) / 38, end = min(1, (19 - abs(x)) / 5);
    const a = end * (0.55 + 0.45 * u);
    if (f === 0) {
      p.blend(x, 0, G[2], a);
      if (u > 0.2) p.blend(x, 1, G[1], 0.75 * a);
      if (rn(x, 3) < 0.2) p.dot(x, -1, PUS[5], a);
      else if (rn(x, 4) < 0.25) p.dot(x, -1, G[3], a * 0.8);
    } else if (f === 1) {
      p.blend(x, 0, rn(x, 5) < 0.5 ? G[1] : PUS[1], 0.75 * a);
      if (rn(x, 3) < 0.07) p.dot(x, 0, PUS[4], a);
    } else {
      p.blend(x, 0, PUS[1], 0.55 * a);
      if (rn(x, 6) < 0.3) p.blend(x, 1, PUS[0], 0.4 * a);
    }
  }
}

export const ANIMS = [
  { id: 'maggot.rise', ...RISE, fps: 10, frames: 7, light: 0.6, draw: rise },
  { id: 'maggot.sign', ...SIGN, fps: 8, frames: 4, light: 0.6, draw: sign },
  { id: 'maggot.tick', ...TICK, fps: 8, frames: 3, light: 0.6, draw: tick },
  { id: 'maggot.bracket', ...BRACKET, fps: 8, frames: 3, light: 0.6, draw: bracket },
  { id: 'maggot.tear', ...TEAR, fps: 20, frames: 6, light: 0.6, draw: tear },
  { id: 'maggot.half', ...HALF, fps: 10, frames: 4, loop: true, light: 0.5, draw: (p, t) => piece(p, t, 0.4, HALF, 24, 17, 61, 13, 2.5, 9) },
  { id: 'maggot.quarter', ...QUARTER, fps: 12, frames: 4, loop: true, light: 0.5, draw: (p, t) => piece(p, t, 4 / 12, QUARTER, 18, 13, 72, 10, 2.3, 8) },
  { id: 'maggot.crumb', ...CRUMB, fps: 14, frames: 4, loop: true, light: 0.5, draw: (p, t) => piece(p, t, 4 / 14, CRUMB, 13, 10, 83, 8, 2.1, 7) },
  { id: 'maggot.heap', ...HEAP, fps: 20, frames: 3, light: 0.6, draw: heap },
  { id: 'maggot.burst', ...BURST, light: 0.7, seed: 22, create: burst },
  { id: 'maggot.burrow', ...BURROW, fps: 10, frames: 5, light: 0.5, draw: burrow },
  { id: 'maggot.slick', ...SLICK, fps: 3, frames: 6, light: 0.5, draw: slick },
  { id: 'maggot.trail', ...TRAILS, fps: 2.5, frames: 3, light: 0.4, draw: trailMark },
];
