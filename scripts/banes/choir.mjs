// Turn to hymn seventeen (T-165): the Choir of Glass's bane, drawn frame by frame on PixelFX core. The ring becomes its
// hymn sheet: mullions of leaded stained glass punch up through the sand into choir stalls, wet tendons string each
// stall into a stave (rose for decani, cobalt for cantoris), and on each note either stained-glass teeth tear up out of
// the sand (low) or a row of the congregation's faces bursts screaming through the upper tendon (high). A hymn board of
// black glass shows both lines; a finger-bone baton taps the beat. When the hymn ends the tendons snap and dangle, the
// mullions craze and slump, the faces hang slack and fall, and the sand keeps a wet violet stain and chipped teeth.
//
// Every animation is a set of stills that src/game/combat/banes/choir.ts picks by frame number, so the heights here
// (the low band 0-14 px over the sand, the high band 36-58 px) must match its LOW, HIGH0 and HIGH1.
import { hex, mix, rand } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, floor, round, min, max, sqrt, hypot, PI } = Math;

// ── Colours ───────────────────────────────────────────────────────────────────────────────────────────────────
// Outline: the Choir's own black-violet.
const INK = hex('#0d0210');
// The kit's violet, dark to the cream of its rose window's light.
const VI = ['#1e0830', '#4a1a6e', '#8d4fc0', '#d58bff', '#efc8ff', '#fff0c8'].map(hex);
// The two voices: decani rose, cantoris cobalt (its rose window's panes).
const ROSE = ['#2e0822', '#7a1f58', '#b8337a', '#e8609f', '#ffb7d8'].map(hex);
const COBALT = ['#0c1238', '#2c3f9c', '#4a6ad8', '#86a6ff', '#d4e0ff'].map(hex);
// Stained-glass panes, dark to lit: rose, cobalt, amber, teal (the rose window behind it).
const PANES = [
  ['#4a0f33', '#9c2a6c', '#e8689f'],
  ['#16245e', '#3456bc', '#7c9ef0'],
  ['#4d2c0c', '#b06c1e', '#f4b656'],
  ['#0b3a36', '#1f7a70', '#5ccab6'],
].map((r) => r.map(hex));
// The glass of the mullions and its lead.
const GLASS = ['#120c22', '#2e2650', '#5c5488', '#9690c4', '#d2ccf2'].map(hex);
const LEAD = hex('#2a2034');
// Its flesh and its brass (scripts/bake-horrors.mjs, the Choir's FLESH and BRASS).
const FLESH = ['#1a1024', '#36203f', '#5d3a5c', '#8d6179', '#bb9198', '#e6cbc0'].map(hex);
const BRASS = ['#140d1a', '#2d1f2e', '#553a3c', '#8a6346', '#c29a5a', '#f0d68e'].map(hex);
// Bone, for the baton.
const BONE = ['#2a1c22', '#6b5560', '#b8a49c', '#e8dccb'].map(hex);
const CREAM = VI[5];
const WHITE = hex('#ffffff');
// The hymn board's black glass.
const SLAB = hex('#140a1e'), SLAB2 = hex('#1a1028');

// ── A pen that never paints outside its canvas ────────────────────────────────────────────────────────────────
function pen(p, size, origin) {
  const x0 = -origin[0], y0 = -origin[1], x1 = x0 + size[0], y1 = y0 + size[1];
  const ok = (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
  const P = {
    px(x, y, c) { x = floor(x); y = floor(y); if (ok(x, y)) p.px(x, y, c); },
    dot(x, y, c, a = 1) { x = floor(x); y = floor(y); if (ok(x, y) && a > 0) a >= 1 ? p.px(x, y, c) : p.dot(x, y, c, a); },
    bl(x, y, c, a) { x = floor(x); y = floor(y); if (ok(x, y)) p.blend(x, y, c, a); },
    li(x, y, c, k) { x = floor(x); y = floor(y); if (ok(x, y)) p.light(x, y, c, k); },
    get(x, y) { x = floor(x); y = floor(y); return ok(x, y) ? p.get(x, y) : 0; },
    /** An elliptical glow, clipped. */
    glow(cx, cy, rx, ry, c, k) {
      for (let y = floor(cy - ry); y <= cy + ry; y++)
        for (let x = floor(cx - rx); x <= cx + rx; x++) {
          const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, d2 = u * u + v * v;
          if (d2 < 1) { const d = sqrt(d2); P.li(x, y, c, (1 - d) * (1 - d) * k); }
        }
    },
    rect(x, y, w, h, c, a = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P.dot(x + i, y + j, c, a); },
    line(xa, ya, xb, yb, c, a = 1) {
      const n = max(1, round(max(abs(xb - xa), abs(yb - ya))));
      for (let i = 0; i <= n; i++) P.dot(round(xa + ((xb - xa) * i) / n), round(ya + ((yb - ya) * i) / n), c, a);
    },
    /** A filled ellipse; c may be (dx, dy, d) => colour. */
    oval(cx, cy, rx, ry, c, a = 1) {
      for (let y = floor(cy - ry); y <= cy + ry; y++)
        for (let x = floor(cx - rx); x <= cx + rx; x++) {
          const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
          if (d <= 1) P.dot(x, y, typeof c === 'function' ? c(dx, dy, d) : c, a);
        }
    },
    /** A filled polygon; c may be (x, y) => colour. */
    poly(pts, c, a = 1) {
      let ya = Infinity, yb = -Infinity;
      for (const q of pts) { ya = min(ya, q[1]); yb = max(yb, q[1]); }
      const n = pts.length, xs = [];
      for (let y = floor(ya); y <= yb; y++) {
        const py = y + 0.5;
        xs.length = 0;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const yi = pts[i][1], yj = pts[j][1];
          if (yi > py !== yj > py) xs.push(pts[i][0] + ((pts[j][0] - pts[i][0]) * (py - yi)) / (yj - yi));
        }
        xs.sort((u, v) => u - v);
        for (let k = 0; k + 1 < xs.length; k += 2)
          for (let x = Math.ceil(xs[k] - 0.5); x + 0.5 < xs[k + 1]; x++) P.dot(x, y, typeof c === 'function' ? c(x, y) : c, a);
      }
    },
  };
  return P;
}

// ── Pieces ────────────────────────────────────────────────────────────────────────────────────────────────────

/** The heights of the stave's tendons (the top row of each 2 px core): the sand line, the low band's top, the high
 *  band's foot and top. Low band rows -14..-1, high band rows -58..-37 (choir.ts LOW, HIGH0, HIGH1). */
const TENDONS = [-2, -15, -37, -59];
/** The mullions' full height (px). */
const MULL = 68;

/**
 * A mullion of leaded stained glass standing on the boundary bx, 6 px wide (bx - 3 to bx + 2); the stall on each side
 * paints the half inside its canvas, and the halves meet. Panes change every 12 px between lead cames; the left edge
 * catches the light. o: sink (px into the sand), lean (px at the top), craze (0..1 white fractures).
 */
function mullion(P, bx, h, o = {}) {
  const sink = o.sink ?? 0, lean = o.lean ?? 0, craze = o.craze ?? 0;
  const H = h - sink;
  if (H < 2) return;
  for (let y = -1; y >= -H; y--) {
    const fromTop = y + H;
    const hw = min(3, 0.7 + fromTop * 0.6);
    const u = -y / MULL;
    const sx = bx + round(lean * u);
    const row = -y + sink;
    const came = row % 12 === 5;
    const pane = PANES[floor((row + 7) / 12) % 4];
    for (let dx = -3; dx <= 2; dx++) {
      const cx = dx + 0.5;
      if (abs(cx) > hw) continue;
      let c;
      if (abs(cx) > hw - 1) c = INK;
      else if (fromTop < 2) c = BRASS[4];
      else if (came) c = dx === -2 ? BRASS[3] : LEAD;
      else if (dx === -2) c = rand(row, 7) < 0.7 ? GLASS[4] : pane[2];
      else if (dx === -1) c = pane[2];
      else if (dx === 0) c = pane[1];
      else c = pane[0];
      if (!came && abs(cx) <= hw - 1 && fromTop >= 2) {
        const r = rand(row * 3 + dx, 11);
        if (r < 0.06) c = INK;
        else if (r < 0.06 + craze * 0.45) c = craze > 0.5 && r < 0.06 + craze * 0.2 ? INK : GLASS[4];
      }
      P.px(sx + dx, y, c);
    }
  }
  // A brass finial on the lancet's point.
  P.px(bx + round(lean * (H / MULL)) - 1, -H - 1, BRASS[5]);
  P.px(bx + round(lean * (H / MULL)), -H - 1, BRASS[4]);
}

/**
 * A tendon: a wet 2 px strand along pts (a polyline), outlined in INK. R: its ramp (dark to light). Knots every so
 * often; wet highlights on its upper row.
 */
function strand(P, pts, R, o = {}) {
  const k = o.k ?? 1;
  const seed = o.seed ?? 0;
  const samples = [];
  for (let i = 1; i < pts.length; i++) {
    const [xa, ya] = pts[i - 1], [xb, yb] = pts[i];
    const n = max(1, ceil2(hypot(xb - xa, yb - ya) * 1.5));
    for (let j = 0; j <= n; j++) {
      const X = round(xa + ((xb - xa) * j) / n), Y = round(ya + ((yb - ya) * j) / n), last = samples[samples.length - 1];
      if (!last || last[0] !== X || last[1] !== Y) samples.push([X, Y]);
    }
  }
  for (const [x, y] of samples) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 2; dy++) P.dot(round(x) + dx, round(y) + dy, INK, k);
  let s = 0;
  for (const [x, y] of samples) {
    const X = round(x), Y = round(y);
    s++;
    const knot = (X + seed * 7 + 200) % 15 === 7;
    P.dot(X, Y, rand(X, seed + 3) < 0.2 ? R[4] : R[3], k);
    P.dot(X, Y + 1, (X + seed) % 4 === 0 ? R[1] : R[2], k);
    if (knot) {
      P.dot(X, Y - 1, R[3], k);
      P.dot(X, Y + 2, R[1], k);
    }
  }
  return s;
}
const ceil2 = (v) => Math.ceil(v);

/** Points of a tendon hung between xa and xb at y, sagging `sag` px in the middle, trembling `amp` px (phase ph). */
function hung(xa, xb, y, sag, amp = 0, ph = 0) {
  const pts = [];
  for (let x = xa; x <= xb; x += 2) {
    const u = (x - xa) / (xb - xa) * 2 - 1;
    pts.push([x, y + sag * (1 - u * u) + amp * sin(x * 0.33 + ph) * (1 - u * u)]);
  }
  return pts;
}

/** The violet membrane stretched in a band between two tendons: translucent, a little denser at its edges, and run
 *  through with branching capillaries (VI[1], about half opaque) that leave the tendons and fork as they go. */
function membrane(P, y0, y1, a, seed) {
  for (let y = y0; y <= y1; y++) {
    const e = min(y - y0, y1 - y) <= 1 ? 1.2 : 1;
    for (let x = -45; x <= 44; x++) P.bl(x, y, VI[3], a * e);
  }
  // Veins: from either tendon they wander into the band and fork, thinning to nothing.
  const vein = (x, y, dir, len, k, d) => {
    for (let j = 0; j < len; j++) {
      if (y < y0 || y > y1 || x < -45 || x > 44) return;
      P.bl(x, y, VI[1], 0.5 * (1 - (j / len) * 0.5));
      const r = rand(k * 37 + j, seed + 2);
      if (r < 0.45) y += dir;
      else x += r < 0.72 ? -1 : 1;
      if (d < 2 && j > 2 && rand(k * 53 + j, seed + 5) < 0.12) vein(x, y, dir, floor(len * 0.55), k * 7 + j + 1, d + 1);
    }
  };
  for (let i = 0; i < 7; i++) {
    const top = rand(i, seed + 1) < 0.5;
    vein(-42 + i * 13 + floor(rand(i, seed) * 6), top ? y0 : y1, top ? 1 : -1, round((y1 - y0) * 1.4) + 4, i + 1, 0);
  }
}

/**
 * A stave tendon of sinew: a 2 px cord of flesh (lit row FLESH[4]/[3], shaded row tinted toward the voice), outlined in
 * INK, tied every 12 px with a bead of the voice's stained glass, sagging a little between the beads. In the tremble
 * frames (wet > 0) a wet FLESH[5] glint slides along it. R: the voice's ramp. Returns the cord's points.
 */
function sinew(P, xa, xb, y, R, o = {}) {
  const seed = o.seed ?? 0, sag = o.sag ?? 1.5, amp = o.amp ?? 0, ph = o.ph ?? 0, wet = o.wet ?? -1, k = o.k ?? 1;
  const off = (seed * 5) % 12;
  const knot = (x) => (((x - xa - off) % 12) + 12) % 12 === 0;
  const pts = [];
  for (let x = xa; x <= xb; x++) {
    const u = ((((x - xa - off) % 12) + 12) % 12) / 12;
    const yy = y + sag * sin(u * PI) + amp * sin(x * 0.33 + ph) * (1 - ((2 * (x - xa)) / (xb - xa) - 1) ** 2);
    pts.push([x, round(yy)]);
  }
  for (const [x, yy] of pts) for (let dy = -1; dy <= 2; dy++) P.dot(x, yy + dy, INK, k);
  const under = mix(FLESH[2], R[1], 0.45);
  for (const [x, yy] of pts) {
    const glint = wet >= 0 && (((x + wet * 7 + seed * 3) % 24) + 24) % 24 < 4;
    P.dot(x, yy, glint ? FLESH[5] : rand(x, seed + 3) < 0.25 ? FLESH[3] : FLESH[4], k);
    P.dot(x, yy + 1, (x + seed) % 5 === 0 ? FLESH[1] : under, k);
  }
  // The beads: little lozenges of the voice's glass the sinew is threaded through.
  for (const [x, yy] of pts) {
    if (!knot(x)) continue;
    const inB = (dx, dy) => abs(dx) + abs(dy - 0.5) * 0.9 <= 2.1;
    for (let dy = -3; dy <= 4; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        if (inB(dx, dy)) P.dot(x + dx, yy + dy, dx < 0 && dy <= 0 ? R[4] : dx <= 0 ? R[3] : R[2], k);
        else if (inB(dx - 1, dy) || inB(dx + 1, dy) || inB(dx, dy - 1) || inB(dx, dy + 1)) P.dot(x + dx, yy + dy, INK, k);
      }
  }
  return pts;
}

/** A stained-glass fang: lead outline, a pane split down its ridge (lit left, dark right), curving as it rises, a
 *  white-hot point. mode: 'hot', 'crack', 'dim' or none. Base on y = base. */
function shard(P, x, base, h, w, lean, pane, mode) {
  if (h < 1) return;
  const at = (u) => x + lean * u * u;
  const half = (u) => (w / 2) * Math.pow(1 - u, 1.1) + 0.25;
  const inside = (px, py) => {
    const u = (base - (py + 0.5)) / h;
    if (u < 0 || u > 1) return false;
    return abs(px + 0.5 - at(u)) <= half(u);
  };
  const xa = floor(x - w / 2 - abs(lean) - 2), xb = Math.ceil(x + w / 2 + abs(lean) + 2);
  for (let py = floor(base - h) - 1; py < base; py++)
    for (let px = xa; px <= xb; px++) {
      if (!inside(px, py)) {
        if (inside(px - 1, py) || inside(px + 1, py) || inside(px, py + 1) || inside(px, py - 1)) P.px(px, py, INK);
        continue;
      }
      const u = (base - (py + 0.5)) / h, c = at(u), hw = half(u);
      const v = (px + 0.5 - (c - hw)) / max(1, 2 * hw);
      const ridge = abs(px + 0.5 - (c - hw * 0.25)) < 0.55;
      let col = ridge ? pane[1] : v < 0.38 ? pane[2] : pane[0];
      if (u < 0.18 && !ridge) col = mix(col, INK, 0.35);
      if (u > 0.74) col = mode === 'dim' ? pane[2] : v < 0.5 ? WHITE : CREAM;
      if (mode === 'hot') col = u > 0.4 || v < 0.38 ? WHITE : mix(col, CREAM, 0.65);
      if (mode === 'dim') col = mix(col, INK, 0.5);
      if (mode === 'crack' && abs(px + 0.5 - c - sin(py * 1.9 + x) * hw * 0.7) < 0.55 && u > 0.2) col = WHITE;
      P.px(px, py, col);
    }
}

/** A face of the congregation at (cx, cy): weeping eye pits, its jaw wrenched open by `open` (0 shut .. 1 torn past its
 *  hinge, the chin dragged down round a screaming hole), glass teeth on its gums. shade: 0 alive, up to 1 spent. */
function face(P, cx, cy, rx, ry, open, shade = 0, hot = 0) {
  const F = (i) => mix(FLESH[max(0, min(5, i))], FLESH[1], shade * 0.6);
  // The mouth's hole: from under the nose to past where the chin was.
  const mt = cy + ry * 0.05, mh = 2 + open * (ry * 0.9 + 6), mw = rx * 0.38 + open * rx * 0.22;
  const mcy = mt + mh / 2, mry = mh / 2;
  const skin = (x, y) => {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
    if (dx * dx + dy * dy <= 1) return true;
    // The dragged jaw: a rim of skin round the mouth's lower half.
    const jx = (x + 0.5 - cx) / (mw + 2), jy = (y + 0.5 - mcy) / (mry + 2);
    return open > 0.08 && y + 0.5 > cy && jx * jx + jy * jy <= 1;
  };
  const y0 = floor(cy - ry) - 1, y1 = Math.ceil(max(cy + ry, mcy + mry + 2)) + 1;
  for (let y = y0; y <= y1; y++)
    for (let x = floor(cx - rx) - 1; x <= cx + rx + 1; x++) {
      if (!skin(x, y)) {
        if (skin(x - 1, y) || skin(x + 1, y) || skin(x, y - 1) || skin(x, y + 1)) P.px(x, y, INK);
        continue;
      }
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      const lit = -dx * 0.65 - dy * 0.75;
      P.px(x, y, F(lit > 0.7 ? 5 : lit > 0.2 ? 4 : lit > -0.4 ? 3 : 2));
    }
  // Eye pits, hollow and weeping ichor.
  for (const s of [-1, 1]) {
    const ex = round(cx + s * rx * 0.45 - 0.5), ey = round(cy - ry * 0.38);
    P.px(ex, ey, INK);
    P.px(ex - s, ey, INK);
    P.px(ex, ey + 1, INK);
    P.px(ex - s, ey + 1, F(1));
    P.px(ex, ey - 1, F(2));
    for (let j = 2; j < 2 + round(ry * 0.45); j++) P.dot(ex, ey + j, shade ? F(1) : VI[2], 0.9);
  }
  if (open < 0.08) {
    P.line(cx - mw, mt + 1, cx + mw, mt + 1, INK);
    return;
  }
  // The hole: black at its rim, a hot core of the note deep in the throat (cream while it screams, white at its peak).
  const core = hot >= 1 ? WHITE : hot >= 0.5 ? CREAM : VI[4], ring = hot >= 1 ? VI[4] : hot >= 0.5 ? VI[3] : VI[2];
  P.oval(cx, mcy, mw, mry, (dx, dy, d) => (hot && d < 0.04 + 0.03 * hot ? core : hot && d < 0.16 ? ring : d < 0.6 ? VI[0] : INK));
  // Glass teeth on the upper gum and the torn lower jaw.
  for (let x = floor(cx - mw) + 1; x < cx + mw - 0.5; x += 1.5) {
    const tc = rand(round(x * 2), round(cy)) < 0.6 ? CREAM : PANES[floor(rand(round(x * 2), 3) * 4)][2];
    P.px(x, floor(mt) + 1, tc);
    if (open > 0.5) P.px(x, floor(mt + mh) - 1, tc);
  }
  if (hot) P.glow(cx, mcy + mry * 0.3, mw + 3, mry + 2, hot > 0.5 ? CREAM : VI[3], 0.25 * hot);
}

/** A drool string from (x, y) down `len` px, swaying `sway` px, with a bead at its end. */
function drool(P, x, y, len, sway, a = 1) {
  let px = x;
  for (let j = 0; j < len; j++) {
    const u = j / max(1, len);
    px = x + round(sway * u * u);
    P.dot(px, y + j, j % 3 === 0 ? VI[4] : VI[2], a);
  }
  P.dot(px, y + len, INK, a);
  P.dot(px, y + len - 1, VI[3], a);
  P.dot(px + 1, y + len, VI[2], a);
}

// ── The stave ─────────────────────────────────────────────────────────────────────────────────────────────────
// 96 x 72, pivot on the stall's sand in its middle. Frames 0-2: mullions punch up, tendons string themselves taut,
// the membrane fills both bands; 3-4: a wet tremble look() alternates; 5 (choir.staveA only): a mute stall, mullions
// with their mouths sewn shut.
function stave(R, seed) {
  return (p, t) => {
    const f = round(t * 10);
    const P = pen(p, [96, 72], [48, 71]);
    if (f === 5) {
      for (const bx of [-48, 48]) {
        mullion(P, bx, MULL);
        for (let x = bx - 3; x <= bx + 2; x++) { P.px(x, -31, FLESH[3]); P.px(x, -29, FLESH[2]); P.px(x, -30, INK); }
        for (const sx of [bx - 2, bx, bx + 2]) { P.px(sx, -32, INK); P.px(sx, -28, INK); }
      }
      return;
    }
    if (f >= 2) {
      membrane(P, -12, -4, f === 2 ? 0.31 : f === 3 ? 0.34 : 0.33, seed);
      membrane(P, -56, -39, f === 2 ? 0.31 : f === 3 ? 0.33 : 0.34, seed + 9);
    }
    TENDONS.forEach((y, i) => {
      if (f === 0) {
        // Strands shoot out from each mullion and droop, not yet met.
        for (const s of [-1, 1]) {
          const pts = [];
          for (let j = 0; j <= 18; j += 2) pts.push([s * (45 - j), y + (j * j) / 40]);
          strand(P, pts, SPENT, { seed: seed + i });
        }
      } else {
        const sag = f === 1 ? (i === 0 ? 1 : 3) : i === 0 ? 0.6 : 1.6;
        const amp = f >= 3 ? (i === 0 ? 0.4 : 0.8) * (f === 3 ? 1 : -1) : f === 1 ? 2 : 0;
        sinew(P, -45, 44, y, R, { seed: seed + i, sag, amp, ph: i * 1.7, wet: f >= 3 ? f - 3 : -1 });
      }
    });
    // Ichor beading on the tendons and dripping into the bands (frames 3-4).
    if (f >= 3)
      for (let k = 0; k < 2; k++) {
        const x = -30 + floor(rand(k, seed + 20) * 24) + k * 34, ty = k ? -37 : -15;
        const fall = f === 3 ? 0 : 3 + k * 2;
        P.px(x, ty + 2, VI[3]);
        if (f === 3) { P.px(x, ty + 3, VI[3]); P.px(x, ty + 4, VI[4]); P.px(x, ty + 5, INK); }
        else { P.px(x, ty + 2 + fall, VI[4]); P.px(x, ty + 3 + fall, VI[3]); P.px(x, ty + 4 + fall, INK); }
      }
    // A faint light along the bands, in the tendons' own colour.
    if (f >= 2) {
      P.glow(0, -8, 46, 8, R[2], 0.08);
      P.glow(0, -47, 46, 12, R[2], 0.08);
    }
    const h = [0.5, 0.92, 1, 1, 1][f] * MULL;
    for (const bx of [-48, 48]) mullion(P, bx, round(h));
    if (f === 0) {
      // Glass splinters and a wet spatter where the mullions punched up.
      for (const bx of [-47, 46])
        for (let i = 0; i < 7; i++) {
          const a = -PI / 2 + (rand(i, bx + 50) - 0.5) * 2.4, d = 3 + rand(i, bx + 51) * 9;
          P.px(bx + cos(a) * d, -1 + sin(a) * d * 0.8, i % 3 ? PANES[i % 4][2] : CREAM);
        }
      for (const bx of [-48, 48]) P.glow(bx, -4, 10, 6, VI[4], 0.4);
    }
  };
}

// ── The cues ──────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * A charging band, rows y0..y1, e: 0..2. Never bright: a dark violet body (VI[1]/VI[2], 0.55 to 0.7 opaque) in a 2 px
 * black outline, so the strike that follows it is always the hottest thing in the stall. The charge is told by line
 * work instead: hairline fractures racing out from the middle, VI[3] and then VI[4], and on the last frame a 1 px VI[4]
 * pulse just inside the outline.
 */
function band(P, y0, y1, e) {
  const a = [0.55, 0.62, 0.7][e];
  for (let y = y0 - 2; y <= y1 + 2; y++)
    for (let x = -48; x <= 47; x++) {
      if (y < y0 || y > y1 || x < -46 || x > 45) {
        P.dot(x, y, INK, 0.9);
        continue;
      }
      if (e === 2 && (y === y0 || y === y1 || x === -46 || x === 45)) {
        P.px(x, y, VI[4]);
        continue;
      }
      const d = (y - y0) / max(1, y1 - y0);
      const wet = (y + round(sin(x * 0.31 + y * 0.9 + e) * 1.3) + 40) % 4 === 0;
      P.bl(x, y, d < 0.45 ? (wet ? VI[1] : VI[2]) : wet ? VI[2] : VI[1], a);
    }
  // Hairline fractures racing out from the middle and forking.
  const reach = [16, 30, 45][e];
  const col = e === 2 ? VI[4] : VI[3];
  const crack = (x, y, way, len, k, depth) => {
    for (let j = 0; j < len; j++) {
      if (abs(x) > reach || x < -45 || x > 44) return;
      P.px(x, y, col);
      x += way;
      const r = rand(k * 41 + j, 61);
      if (r < 0.3 && y > y0 + 1) y--;
      else if (r > 0.7 && y < y1 - 1) y++;
      if (depth < 1 && rand(k * 29 + j, 62) < 0.08) crack(x, y, way, floor(len * 0.4), k * 5 + j, depth + 1);
    }
  };
  const mid = round((y0 + y1) / 2);
  for (const way of [-1, 1]) {
    crack(0, mid, way, 60, way + 3, 0);
    crack(way * 4, mid + (way > 0 ? -3 : 3), way, 60, way + 9, 0);
  }
}

/** 96 x 26 on the sand: the low band charging; hairline fractures race across the sand and glass tips nose up. */
function cueLow(p, t) {
  const e = min(2, round(t * 8));
  const P = pen(p, [96, 26], [48, 21]);
  band(P, -14, -1, e);
  // Fractures in the sand under it, racing out from the middle.
  const reach = [22, 38, 48][e];
  for (let x = -47; x <= 47; x++) {
    if (abs(x) > reach) continue;
    P.px(x, 0, INK);
    const r = rand(x, 21);
    if (r < 0.28) {
      const len = 1 + floor(rand(x, 22) * 4);
      let cx = x;
      for (let j = 1; j <= len; j++) {
        cx += rand(x * 5 + j, 23) < 0.5 ? -1 : 1;
        P.px(cx, j, j === 1 && e ? VI[3] : INK);
      }
    }
  }
  // Glass tips nosing up through the band's top, in their own panes (never white: the white is for the strike).
  if (e) {
    const tips = [-40, -29, -17, -6, 7, 18, 30, 41];
    tips.forEach((x, i) => {
      const h = e === 1 ? 2 + (i % 2) : 3 + (i % 3);
      const pane = PANES[i % 4];
      for (let j = 0; j < h; j++) {
        const y = -16 - j;
        P.px(x - 1, y, INK);
        P.px(x + 1, y, INK);
        P.px(x, y, j === h - 1 ? pane[2] : pane[1]);
      }
      P.px(x, -17 - h, INK);
    });
  }
}

/** 96 x 30, pivot 32 px over the sand: the high band charging; closed lips bulge through it, their slit opening from
 *  1 to 3 px as the note nears, a glint of glass teeth in it on the last frame. */
function cueHigh(p, t) {
  const e = min(2, round(t * 8));
  const P = pen(p, [96, 30], [48, 29]);
  band(P, -26, -5, e);
  const xs = [-36, -18, 0, 18, 36];
  xs.forEach((x, i) => {
    const cy = -15 + (i % 2 ? 1 : 0);
    const rx = 5 + e * 0.6, ry = 3 + e * 0.5;
    // The flesh around them pushing at the membrane.
    P.oval(x, cy, rx + 2.5, ry + 2.5, VI[1], 0.85);
    P.oval(x, cy, rx + 1, ry + 1, INK);
    P.oval(x, cy, rx, ry, (dx, dy) => (dy < -0.4 ? (dx < -0.2 ? FLESH[4] : FLESH[3]) : dy < 0.2 ? FLESH[3] : FLESH[2]));
    // The slit: 1, 2, then 3 px open, dark inside.
    const gap = e + 1, ya = cy - floor((gap - 1) / 2);
    for (let g = 0; g < gap; g++) P.line(x - rx + 1 + g * 0.3, ya + g, x + rx - 1 - g * 0.3, ya + g, g === 0 || g === gap - 1 ? INK : VI[0]);
    if (e === 2) {
      // Parting: a glint of glass teeth, a bead of drool.
      P.px(x - 2, ya + 1, GLASS[3]);
      P.px(x + 1, ya + 1, GLASS[3]);
      P.px(x, cy + ry + 1, VI[3]);
      P.px(x, cy + ry + 2, VI[2]);
    }
  });
}

// ── The strikes ───────────────────────────────────────────────────────────────────────────────────────────────
/** The low note's teeth: front and back rows, fixed for every stall. */
const TEETH = (() => {
  const out = [];
  for (let i = 0; i < 13; i++)
    out.push({ x: -43 + i * 7.2 + (rand(i, 31) - 0.5) * 2.5, h: 10 + rand(i, 32) * 4, w: 6 + rand(i, 33) * 3.5, lean: (rand(i, 34) - 0.5) * 6, pane: PANES[floor(rand(i, 35) * 4)], back: false });
  for (let i = 0; i < 12; i++)
    out.push({ x: -40 + i * 7.2 + (rand(i, 36) - 0.5) * 3, h: 8 + rand(i, 37) * 4, w: 6 + rand(i, 38) * 3, lean: (rand(i, 39) - 0.5) * 5, pane: PANES[floor(rand(i, 40) * 4)], back: true });
  return out;
})();
/** Ichor droplets and glass grit flung up by the teeth (px/s, px/s², s). */
const SPRAY = Array.from({ length: 26 }, (_, i) => ({ x: -44 + rand(i, 41) * 88, vx: (rand(i, 42) - 0.5) * 80, vy: -95 - rand(i, 43) * 68, glass: i % 3 === 0, d: rand(i, 44) * 0.03 }));
const G = 620;

/** 96 x 32 on the sand: stained-glass teeth tear up through the sand across the stall; 6 frames at 18 fps (hero 1). */
function low(p, t) {
  const f = round(t * 18);
  const P = pen(p, [96, 32], [48, 27]);
  // The solid fangs stay within the 14 px they wound (tips at most 16 px up); only the spray goes higher.
  const H = [0.82, 1.1, 1, 0.97, 0.5, 0.28][f];
  // The sand torn open under them: a dark wet gash.
  for (let x = -46; x <= 45; x++) {
    P.px(x, 0, INK);
    if (rand(x, 45) < 0.5) P.px(x, 1, INK);
    if (f < 4 && rand(x, 46) < 0.25) P.px(x, 1, VI[1]);
  }
  // Back row, dimmer, then the front row.
  for (const back of [true, false])
    for (const s of TEETH) {
      if (s.back !== back) continue;
      if (f < 4) {
        const mode = f === 1 ? 'hot' : back ? 'dim' : f === 3 ? 'crack' : undefined;
        shard(P, s.x, -1, s.h * H, s.w, s.lean * H, s.pane, mode);
      } else {
        // Cracked off: the stumps sink back, the broken tops tumble away, dark and spent.
        shard(P, s.x, -1, s.h * H, s.w * 0.9, s.lean * 0.3, s.pane, 'dim');
        if (!back) {
          const tx = s.x + s.lean + (s.x > 0 ? 1 : -1) * (f === 4 ? 2 : 5), ty = -s.h * 0.55 + (f === 4 ? 2 : 9);
          shard(P, tx, min(0, ty), s.h * 0.35, s.w * 0.5, (s.x > 0 ? 1 : -1) * 3, s.pane, 'dim');
        }
      }
    }
  // The gum the teeth stand in: wet violet flesh, ridged, outlined.
  if (f < 5)
    for (let x = -46; x <= 45; x++) {
      const top = -3 - round(1.2 + sin(x * 0.75) * 1.2) + (f >= 4 ? 1 : 0);
      P.px(x, top - 1, INK);
      for (let y = top; y <= -1; y++) P.px(x, y, y === top ? (f === 1 ? VI[4] : VI[3]) : y === top + 1 ? VI[2] : VI[1]);
    }
  // Spray: ichor and grit, flung up, falling.
  const tt = t - 1 / 18;
  if (tt > 0)
    for (const s of SPRAY) {
      const u = tt - s.d;
      if (u <= 0) continue;
      const x = s.x + s.vx * u, y = -4 + s.vy * u + 0.5 * G * u * u;
      if (y > 0) continue;
      const px = x - s.vx * 0.016, py = y - (s.vy + G * u) * 0.016;
      if (s.glass) {
        P.dot(x, y, PANES[floor(rand(s.x, 47) * 4)][2], 0.85);
        P.dot(x + (f % 2 ? 1 : 0), y - 1, CREAM, 0.6);
      } else {
        P.line(px, py, x, y, VI[2], 0.55);
        P.dot(x, y, VI[3], 0.8);
        P.dot(x, y + 1, INK, 0.6);
      }
    }
  // Light: a flash on the hero frame, then a glow that sinks with the teeth.
  P.glow(0, -8, 47, [10, 16, 12, 10, 6, 4][f], f === 1 ? CREAM : VI[3], [0.3, 0.6, 0.35, 0.25, 0.1, 0.05][f]);
}

/** 96 x 40, pivot 28 px over the sand: the upper tendon splits like a lip and five faces push through, jaws wrenched
 *  wide, screaming; drool swings below. 6 frames at 18 fps: 0 bursting, 1 the hero scream, 2-3 held, 4 shut, 5 gone. */
const FACES = [-36, -18, 0, 18, 36].map((x, i) => ({ x: x + round((rand(i, 51) - 0.5) * 3), dy: round((rand(i, 52) - 0.5) * 3), ph: rand(i, 53) * 6 }));
function high(p, t) {
  const f = round(t * 18);
  const P = pen(p, [96, 40], [48, 39]);
  // The slit: band rows -30..-9; it opens to the band and closes again.
  const open = [0.75, 1, 1, 1, 0.55, 0.25][f];
  const cy = -19.5, half = 11 * open;
  const top = round(cy - half), bot = round(cy + half);
  const live = f >= 1 && f <= 3;
  // The wet cavity behind the faces, lit from within by the note while it sounds.
  for (let y = top; y <= bot; y++)
    for (let x = -46; x <= 45; x++) {
      const d = abs(y - cy) / max(1, half);
      P.px(x, y, d > 0.85 ? VI[1] : (x + y) % 7 === 0 ? VI[1] : VI[0]);
    }
  if (f <= 3) for (const F of FACES) P.glow(F.x, cy - 2, 11, half + 1, VI[3], live ? 0.75 : 0.4);
  // The faces.
  const gape = [0.55, 1, 0.95, 0.85, 0.15, 0][f];
  const shade = f >= 4 ? (f === 4 ? 0.45 : 0.8) : 0;
  for (const F of FACES) {
    const tremble = f === 2 || f === 3 ? (f === 2 ? 1 : -1) * (F.ph > 3 ? 1 : 0) : 0;
    const rx = f >= 4 ? 6 : 7, ry = [7, 8.5, 8.5, 8.5, 7.5, 6][f];
    face(P, F.x + tremble, cy - 3 + F.dy + (f >= 4 ? 1 : 0), rx, ry, gape, shade, f === 1 ? 1 : f < 4 ? 0.6 : 0);
  }
  // The split lips of the tendon: ragged flaps above and below, overlapping the faces' edges. While the note sounds
  // their torn inner edge burns: a 2 px rim, cream at the tear and VI[4] behind it.
  for (const [edge, s] of [[top, -1], [bot, 1]])
    for (let x = -47; x <= 46; x++) {
      const rag = max(0, round(sin(x * 0.37 + s) * 1.1 + rand(x, 54 + s) * 1.3));
      const y0 = edge + s * (1 + rag);
      const y1 = edge - s * (rand(x >> 1, 57 + s) < 0.3 ? 2 : 1);
      for (let y = min(y0, y1); y <= max(y0, y1); y++) {
        let c = y === y0 ? INK : (x + y) % 5 === 0 ? VI[1] : VI[2];
        if (y === y1) c = live ? CREAM : rand(x, 56) < 0.3 ? VI[4] : VI[3];
        else if (y === y1 + s && live) c = VI[4];
        P.px(x, y, c);
      }
      P.px(x, y0 + s, INK);
    }
  // Drool strings swinging below each mouth.
  if (f >= 1)
    for (const F of FACES) {
      const len = [0, 7, 10, 12, 14, 15][f] + round(rand(F.x, 55) * 4);
      const y = bot + 2;
      const L = min(len, -2 - y);
      if (L < 2) continue;
      drool(P, F.x, y, L, sin(F.ph + f * 1.3) * 3, f === 5 ? 0.7 : 1);
      if (f >= 3) drool(P, F.x + 2, y, round(L * 0.6), sin(F.ph + f * 1.1 + 1) * 2, 0.9);
    }
  if (f === 1) P.glow(0, cy, 47, 16, CREAM, 0.35);
  else if (live) P.glow(0, cy, 47, 14, VI[4], 0.2);
}

// ── The board and its baton ───────────────────────────────────────────────────────────────────────────────────
/** choir.ts HYMNAL: by rage, two hymns, each lines A and B. */
const HYMNAL = [
  [['L--HL-', '-HL--H'], ['L-L--H', '-H-HL-']],
  [['L-HHL-', 'HHL-HH'], ['L-L-HH', 'HH-HL-']],
  [['L-QHL-', 'HHL-HQ'], ['QHL-L-', 'L-HQHH']],
];
/** The board's staves: a line's high and low rows; its columns (choir.ts places the baton on them). */
const STAVES = [[-36, -28], [-18, -10]];
const COL = (b) => -38 + b * 16;

/** A tiny face on the board: a high note. */
function noteFace(P, x, y, R) {
  P.oval(x + 0.5, y + 0.5, 3.6, 4.2, INK);
  P.oval(x + 0.5, y + 0.5, 2.7, 3.3, (dx, dy) => (dx + dy < -0.5 ? FLESH[5] : dx + dy < 0.4 ? FLESH[4] : FLESH[3]));
  P.px(x - 1, y - 1, INK);
  P.px(x + 1, y - 1, INK);
  P.px(x, y + 1, INK);
  P.px(x, y + 2, INK);
  P.px(x, y + 3, VI[1]);
  P.li(x, y, R[3], 0.25);
}
/** A glass fang on the board: a low note, the shape of choir.low, 5 px wide and 6 tall in the voice's glass, outlined in
 *  INK, standing on the line at y. */
function noteTooth(P, x, y, R) {
  const rows = [[-2, 2], [-2, 2], [-2, 1], [-1, 1], [-1, 0], [0, 0]];
  const inT = (i, j) => j >= 0 && j < 6 && i >= rows[j][0] && i <= rows[j][1];
  for (let j = -1; j <= 6; j++)
    for (let i = -3; i <= 3; i++) {
      const py = y - 1 - j;
      if (inT(i, j)) P.px(x + i, py, j === 5 ? CREAM : i < 0 ? R[4] : i === 0 ? R[3] : R[2]);
      else if (j >= 0 && (inT(i - 1, j) || inT(i + 1, j) || inT(i, j - 1))) P.px(x + i, py, INK);
    }
  P.li(x, y - 4, R[3], 0.35);
}

/** 128 x 48: the hymn board, one frame for each hymn (rage * 2 + which). Black glass in brass; voice A in rose over
 *  voice B in cobalt; high notes are faces on a line's upper row, low notes glass teeth on its lower row, quavers two
 *  faces beamed, rests sewn mouths. */
function board(p, t) {
  const f = min(5, round(t * 6));
  const P = pen(p, [128, 48], [64, 47]);
  const [A, B] = HYMNAL[floor(f / 2)][f % 2];
  // The slab and its rim.
  for (let y = -45; y <= -3; y++)
    for (let x = -61; x <= 60; x++) {
      const edge = x === -61 || x === 60 || y === -45 || y === -3;
      const rim = x <= -59 || x >= 58 || y <= -43 || y >= -5;
      if (edge) P.px(x, y, INK);
      else if (rim) P.px(x, y, x <= -59 || y <= -43 ? (x + y) % 5 === 0 ? BRASS[5] : BRASS[4] : BRASS[2]);
      else {
        const sheen = abs(((x + y * 0.6 + 200) % 46) - 20) < 2;
        P.px(x, y, sheen ? GLASS[1] : (x * 3 + y * 7) % 13 === 0 ? SLAB2 : SLAB);
      }
    }
  for (const [x, y] of [[-60, -44], [58, -44], [-60, -5], [58, -5]]) { P.px(x, y, BRASS[5]); P.px(x + 1, y + 1, BRASS[3]); }
  // Column ticks on the upper rim, where the baton taps.
  for (let b = 0; b < 6; b++) P.px(COL(b), -44, INK);
  [A, B].forEach((line, v) => {
    const R = v ? COBALT : ROSE;
    const [hi, lo] = STAVES[v];
    // Clef: a lozenge of the voice's glass.
    const cx = -51, cy = (hi + lo) / 2;
    for (let j = -4; j <= 4; j++) {
      const w = 3 - abs(j) * 0.75;
      for (let i = -Math.ceil(w); i <= Math.ceil(w); i++) P.px(cx + i, cy + j, abs(i) >= w ? INK : i < 0 ? R[4] : R[2]);
    }
    P.li(cx, cy, R[3], 0.5);
    for (const y of [hi, lo])
      for (let x = -46; x <= 55; x++) {
        P.px(x, y, (x + y) % 6 === 0 ? R[3] : R[2]);
        P.px(x, y + 1, R[0]);
      }
    [...line].forEach((ch, b) => {
      const x = COL(b);
      if (ch === 'H') noteFace(P, x, hi, R);
      else if (ch === 'L') noteTooth(P, x, lo, R);
      else if (ch === 'Q') {
        noteFace(P, x - 3, hi, R);
        noteFace(P, x + 3, hi, R);
        P.line(x - 3, hi - 5, x + 3, hi - 5, BRASS[4]);
      } else {
        // A rest: a mouth sewn shut between the rows, 3 px of lips and the stitches through them.
        const y = round((hi + lo) / 2);
        P.line(x - 3, y - 1, x + 3, y - 1, FLESH[3]);
        P.line(x - 3, y, x + 3, y, INK);
        P.line(x - 3, y + 1, x + 3, y + 1, FLESH[2]);
        for (const sx of [x - 2, x, x + 2]) { P.px(sx, y - 1, BONE[3]); P.px(sx, y + 1, BONE[2]); }
      }
    });
  });
  P.glow(0, -24, 62, 22, VI[3], 0.12);
}

/** 16 x 28: a finger-bone baton, a glass nail at its tip; the pivot is the nail's point. 0 raised, 1 tapping. */
function baton(p, t) {
  const f = round(t * 6) % 2;
  const P = pen(p, [16, 28], [8, 27]);
  const tip = f ? 0 : -4;
  // Three phalanges, nail end to stump, each a little thicker, knuckles between.
  const segs = [[tip - 7, tip - 2, 1.2], [tip - 14, tip - 8, 1.8], [tip - 22, tip - 15, 2.4]];
  segs.forEach(([y0, y1, w]) => {
    for (let y = y0; y <= y1; y++) {
      const ww = round(w + (y === y0 || y === y1 ? 0.6 : 0));
      for (let x = -ww - 1; x <= ww + 1; x++) {
        const edge = abs(x) === ww + 1;
        P.px(x, y, edge ? INK : x < -ww + 1 ? BONE[3] : x <= 0 ? BONE[2] : BONE[1]);
      }
    }
    P.px(-1, y0 - 1, BONE[0]); P.px(0, y0 - 1, BONE[1]); P.px(1, y0 - 1, BONE[0]);
  });
  // The torn stump at its top, still wet.
  for (let x = -3; x <= 3; x++) P.px(x, tip - 23, abs(x) === 3 ? INK : x < 0 ? FLESH[3] : VI[2]);
  P.px(-1, tip - 24, VI[3]); P.px(0, tip - 24, FLESH[2]); P.px(1, tip - 24, INK);
  // The glass nail.
  for (let y = tip - 1; y <= tip; y++) for (let x = -1; x <= 1; x++) P.px(x, y, x < 0 ? (f ? WHITE : VI[4]) : x === 0 ? VI[4] : VI[3]);
  P.px(-2, tip, INK); P.px(2, tip, INK); P.px(-2, tip - 1, INK); P.px(2, tip - 1, INK);
  if (f) {
    P.px(-3, 0, CREAM);
    P.px(3, 0, CREAM);
    P.glow(0, -1, 7, 4, CREAM, 0.6);
  }
}

/** 16 x 40: the lamp on the board's current column, through both staves: two 1 px cream rails at the column's sides with
 *  a violet glow between them, so "now" reads at a glance without covering the notes. Pivot on the board's lower rim. */
function lamp(p) {
  const P = pen(p, [16, 40], [8, 39]);
  P.glow(0, -20, 7, 22, VI[3], 0.55);
  for (const x of [-7, 7])
    for (let y = -38; y <= -1; y++) P.dot(x, y, y === -38 || y === -1 ? VI[4] : CREAM, y % 2 ? 0.95 : 0.75);
  for (const x of [-6, 6]) { P.px(x, -38, CREAM); P.px(x, -1, CREAM); }
}

// ── The aftermath ─────────────────────────────────────────────────────────────────────────────────────────────
/** Spent tendon colours: grey flesh, drained of the voice. */
const SPENT = [FLESH[1], FLESH[2], FLESH[3], FLESH[4], VI[4]];

/** A tendon half hanging from (ax, ay) toward the middle (way = +1 rightward), at angle th below the horizontal, curling
 *  at its free end; where it meets the sand it lies along it. */
function dangle(P, ax, ay, way, L, th, curl, seed) {
  const pts = [];
  let x = ax, y = ay, a = th;
  for (let s = 0; s <= L; s += 2) {
    pts.push([x, y]);
    const u = s / L;
    a = th + curl * u * u;
    x += way * cos(a) * 2;
    y += sin(a) * 2;
    if (y > -2) {
      y = -2;
      a = 0;
      x += way * 0.5;
    }
  }
  strand(P, pts, SPENT, { seed });
  return pts[pts.length - 1];
}

/**
 * A mullion broken in three and slumped to the left: an upright stump with a jagged top, then two crazed shards, each
 * pivoting on the left corner of its break and leaning a1 and a2 (rad), the top one slid down `slide` px; white
 * hairline fractures run through the glass. Returns where the left edge of old row r now lies: [x, y].
 */
function slumped(P, bx, a1, a2, slide, sink) {
  const S1 = 20, S2 = 44;
  const shards = [];
  // Shard 0: the stump, upright, sunk a little. Shard 1 pivots on (bx - 3, its foot); shard 2 on shard 1's top left.
  shards.push({ r0: 0, r1: S1, wx: bx - 3, wy: -1 + sink, a: 0 });
  const s1 = { r0: S1, r1: S2, wx: bx - 3, wy: -1 - S1 + sink + 1, a: a1 };
  shards.push(s1);
  const top1 = [s1.wx - (S2 - S1) * sin(a1), s1.wy - (S2 - S1) * cos(a1)];
  shards.push({ r0: S2, r1: MULL, wx: top1[0] - slide * sin(a2), wy: top1[1] - slide * cos(a2) + 1 + slide * 1.6, a: a2 });
  const at = (sh, dx, r) => [sh.wx + (dx + 3) * cos(sh.a) - (r - sh.r0) * sin(sh.a), sh.wy - (r - sh.r0) * cos(sh.a) - (dx + 3) * sin(sh.a)];
  const tex = (sh, i, dx, r) => {
    const fromTop = MULL - 1 - r;
    const hw = min(3, 0.7 + fromTop * 0.6), cx = dx + 0.5;
    if (abs(cx) > hw) return null;
    // A jagged break at each shard's ends.
    const jag = floor(rand(dx + 9, i * 13 + 3) * 3);
    if (i < 2 && r >= sh.r1 - jag) return null;
    if (i > 0 && r < sh.r0 + floor(rand(dx + 9, i * 13 + 5) * 2)) return null;
    if (abs(cx) > hw - 1 || (i < 2 && r === sh.r1 - jag - 1) || (i > 0 && r === sh.r0 + floor(rand(dx + 9, i * 13 + 5) * 2))) return INK;
    if (fromTop < 2) return BRASS[4];
    if (r % 12 === 5) return dx === -2 ? BRASS[3] : LEAD;
    // Crazing: white hairlines across the panes, and dark chips.
    if ((r * 2 + dx * 3 + i * 5) % 11 === 0 || (r + dx * 2 + 40) % 9 === 0) return WHITE;
    if (rand(r * 3 + dx, 11) < 0.1) return INK;
    const pane = PANES[floor((r + 7) / 12) % 4];
    return dx === -2 ? GLASS[3] : dx === -1 ? pane[2] : dx === 0 ? pane[1] : pane[0];
  };
  shards.forEach((sh, i) => {
    const c = cos(sh.a), sn = sin(sh.a), len = sh.r1 - sh.r0;
    const xs = [sh.wx - 2, sh.wx + 8, sh.wx - len * sn - 2, sh.wx - len * sn + 8], ys = [sh.wy - 8, sh.wy + 2, sh.wy - len * c - 8, sh.wy - len * c + 2];
    for (let Y = floor(min(...ys)); Y <= max(...ys); Y++)
      for (let X = floor(min(...xs)); X <= max(...xs); X++) {
        const u = X + 0.5 - sh.wx, v = Y + 0.5 - sh.wy;
        const d = u * c - v * sn, r = -u * sn - v * c;
        if (d < 0 || d >= 6 || r < 0 || r >= len) continue;
        const col = tex(sh, i, floor(d) - 3, sh.r0 + floor(r));
        if (col && Y < 0) P.px(X, Y, col);
      }
  });
  return (r) => {
    const sh = r < S1 ? shards[0] : r < S2 ? shards[1] : shards[2];
    return at(sh, -3, r);
  };
}

/** 96 x 72 on the sand: the tendons snap mid-stall and whip down to dangle and drip; then (4-5) the mullions break and
 *  slump to the left, crazed, and the tendons hang limp from one side, the others lying in the sand. 6 frames at 8 fps. */
function snap(p, t) {
  const f = round(t * 8);
  const P = pen(p, [96, 72], [48, 71]);
  if (f >= 4) {
    const a1 = f === 4 ? 0.36 : 0.52, a2 = f === 4 ? 0.48 : 0.62, slide = f === 4 ? 0 : 3, sink = f === 4 ? 1 : 2;
    // The sand line's tendon, and the left mullion's tendons, lying in the sand.
    strand(P, hung(-45, 44, -2, 0.4), SPENT, { seed: 3 });
    for (let i = 0; i < 2; i++) strand(P, hung(-45, -20 + i * 9, -3 - i, 0.6), SPENT, { seed: 11 + i });
    for (const bx of [-48, 48]) slumped(P, bx, a1, a2, slide, sink);
    const pos = slumped(P, 48, a1, a2, slide, sink);
    // The right mullion's tendons hang limp down its inner side, dripping.
    TENDONS.slice(1).forEach((y, i) => {
      const [ax, ay] = pos(-y - 1);
      const end = dangle(P, round(ax), round(ay), -1, 16 + i * 12 + (f - 4) * 5, 1.56 - i * 0.03, -0.25, i * 2);
      const dy = ((f - 4) * 5 + i * 4) % 10;
      if (end[1] + 3 + dy < 0) {
        P.px(end[0], end[1] + 3 + dy, VI[3]);
        P.px(end[0], end[1] + 4 + dy, INK);
      }
    });
    // A collar of crushed glass where they broke.
    for (const bx of [-48, 48])
      for (let k = 0; k < 9; k++) P.px(bx - 6 + rand(k, bx + 90) * 10, -1 - floor(rand(k, bx + 91) * 2), k % 3 === 0 ? WHITE : k % 2 ? GLASS[3] : PANES[k % 4][1]);
    return;
  }
  const th = [0.12, 0.8, 1.45, 1.2, 1.32, 1.38][f];
  const curl = [0.5, 1.1, 0.4, -0.3, 0.2, 0.1][f];
  const len = [0.7, 0.9, 1, 1, 1, 1][f];
  // The sand line's tendon, broken and lying.
  for (const way of [1, -1]) strand(P, hung(way > 0 ? -45 : 4, way > 0 ? -4 : 44, -2, 0.4), SPENT, { seed: 3 });
  TENDONS.slice(1).forEach((y, i) => {
    for (const way of [1, -1]) {
      const ax = way > 0 ? -45 : 44;
      const L = (30 + i * 6 + rand(i, way + 60) * 8) * len;
      const end = dangle(P, ax, min(-3, y + [0, 0, 0, 2, 10, 24][f]), way, L, th - i * 0.12 + (rand(i, way + 61) - 0.5) * 0.3, curl * (1 + i * 0.3), i * 2 + (way > 0 ? 1 : 0));
      // Drips of ichor from the torn ends.
      if (f >= 1) {
        const n = f >= 3 ? 2 : 1;
        for (let k = 0; k < n; k++) {
          const dy = ((f - 1) * 7 + k * 9) % 18;
          if (end[1] + 3 + dy < 0) {
            P.px(end[0], end[1] + 3 + dy, VI[3]);
            P.px(end[0], end[1] + 4 + dy, INK);
          }
        }
      }
    }
    // The snap itself: a burst of ichor at the middle, shreds of membrane.
    if (f === 0) {
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * PI * 2 + i, d = 3 + rand(k, i + 70) * 6;
        P.px(cos(a) * d, y + sin(a) * d * 0.7, k % 2 ? VI[3] : VI[4]);
      }
      P.px(0, y, WHITE);
      P.px(-1, y, CREAM);
      P.px(1, y, CREAM);
      P.glow(0, y, 8, 5, VI[4], 0.6);
    }
  });
  if (f <= 1)
    for (let k = 0; k < 10; k++) {
      const x = -40 + rand(k, 80) * 80, y = -50 + rand(k, 81) * 40 + f * 6;
      P.bl(x, y, VI[3], 0.5);
      P.bl(x + 1, y, VI[3], 0.4);
      P.bl(x, y + 1, VI[2], 0.4);
    }
  const craze = [0.15, 0.3, 0.45, 0.55, 0.7, 0.85][f];
  const sink = [0, 0, 0, 2, 10, 24][f];
  const lean = [0, 0, 0, 1, 2, 4][f];
  for (const bx of [-48, 48]) mullion(P, bx, MULL, { craze, sink, lean });
  // A collar of crushed glass where they sink.
  if (f >= 4)
    for (const bx of [-48, 48])
      for (let k = 0; k < 8; k++) P.px(bx - 4 + rand(k, bx + 90) * 8, -1 - floor(rand(k, bx + 91) * 2), k % 2 ? GLASS[3] : PANES[k % 4][1]);
}

/** 96 x 64 on the sand: the spent faces hang slack from the torn upper tendon, drool lengthening, then drop and lie in
 *  a wet heap. 4 frames at 4 fps. */
function slack(p, t) {
  const f = round(t * 4);
  const P = pen(p, [96, 64], [48, 63]);
  const ys = [-44, -38, -22, -5][f];
  if (f < 2) {
    // The torn strip they hang from, sagging.
    strand(P, hung(-45, 44, -58, f ? 9 : 5), SPENT, { seed: 5 });
  }
  FACES.forEach((F, i) => {
    const sag = f < 2 ? (f ? 9 : 5) * (1 - ((F.x / 45) ** 2)) : 0;
    const x = F.x + (f === 2 ? round((F.x > 0 ? 1 : -1) * 2 + (rand(i, 95) - 0.5) * 3) : 0);
    if (f === 3) {
      // A heap of slack masks in a dark wet stain.
      P.oval(x, -1, 10, 3, INK);
      P.oval(x, -1, 8.5, 2, VI[0]);
      P.oval(x, -4, 7, 3.6, INK);
      P.oval(x, -4, 6, 2.8, (dx, dy) => (dy < -0.3 ? FLESH[3] : FLESH[2]));
      P.px(x - 2, -5, FLESH[0]);
      P.px(x + 2, -5, FLESH[0]);
      P.line(x - 1, -3, x + 1, -3, INK);
      P.px(x + 3, -2, VI[3]);
      return;
    }
    const cy = ys + sag + F.dy;
    if (f < 2) P.line(x, -57 + sag * 0.9, x, cy - 9, FLESH[2]);
    face(P, x, cy, 6, f === 2 ? 10 : 8.5, f === 2 ? 0.7 : 0.55, 0.75, 0);
    const len = [12, 22, 10][f] + floor(rand(i, 96) * 5);
    const y0 = round(cy + 13);
    if (y0 + len < -1) drool(P, x, y0, len, 1, 0.9);
    else if (f > 0) for (let y = y0; y < -1; y++) P.dot(x, y, VI[2], 0.8);
  });
  if (f >= 1)
    for (let x = -44; x <= 44; x += 1)
      if (rand(x, 97) < 0.35) P.px(x, 0, VI[1]);
}

/** 96 x 16 on the sand: glass grit, chipped teeth and a wet violet stain soaking in. 4 frames at 3 fps. */
function stain(p, t) {
  const f = round(t * 3);
  const P = pen(p, [96, 16], [48, 11]);
  // The stain: a wet violet pool 3 to 4 px deep lying on the sand, an INK lip under it and a 1 px wet sheen along its top,
  // soaking in (thinner and darker) frame by frame.
  const deep = [4, 4, 3, 3][f];
  for (let x = -46; x <= 45; x++) {
    const wob = 0.6 + 0.4 * sin(x * 0.23 + 1) * sin(x * 0.11);
    const hgt = round(deep * (0.55 + 0.45 * wob) * min(1, (46 - abs(x)) / 6));
    if (hgt < 1) continue;
    P.px(x, 1, INK);
    for (let j = 0; j < hgt; j++) {
      const y = -j;
      if (j === hgt - 1) P.dot(x, y, (x + f * 3) % 7 < 4 ? VI[4] : VI[3], f < 2 ? 0.85 : 0.6);
      else P.dot(x, y, j === 0 ? VI[1] : f < 2 ? VI[2] : mix(VI[2], VI[1], 0.5), 0.7);
    }
  }
  // Chipped teeth, sinking.
  const down = [0, 1, 3, 4][f];
  TEETH.forEach((s, i) => {
    if (s.back || i % 2) return;
    const h = s.h * 0.6 - down;
    if (h < 1.5) return;
    shard(P, s.x, 0, h, s.w * 0.7, s.lean * 0.2, s.pane, 'dim');
    // Its broken top: a jagged notch.
    P.px(s.x + s.lean * 0.2, -round(h), INK);
  });
  // Grit glinting.
  for (let k = 0; k < 18; k++) {
    if (f === 3 && k % 3) continue;
    const x = -44 + rand(k, 99) * 88, y = -1 + floor(rand(k, 100) * 3);
    P.px(x, y, k % 4 === 0 && f < 3 ? CREAM : PANES[k % 4][f < 2 ? 2 : 1]);
  }
  if (f < 2) P.glow(0, 0, 46, 5, VI[3], 0.15 - f * 0.06);
}

/** 128 x 64: the hymn board cracks and sifts down as glitter. 4 frames at 6 fps. */
const FRAGS = (() => {
  const out = [];
  const xs = [-61, -36, -12, 13, 37, 60], ys = [-45, -24, -3];
  const j = (i, k) => (rand(i, k) - 0.5) * 8;
  for (let a = 0; a < 5; a++)
    for (let b = 0; b < 2; b++) {
      const x0 = xs[a] + (a ? j(a, 1 + b) : 0), x1 = xs[a + 1] + (a < 4 ? j(a + 1, 1 + b) : 0);
      const x0b = xs[a] + (a ? j(a, 2 + b) : 0), x1b = xs[a + 1] + (a < 4 ? j(a + 1, 2 + b) : 0);
      const yt = ys[b] + (b ? j(a, 5) * 0.5 : 0), yb = ys[b + 1] - (b ? 0 : -j(a, 5) * 0.5);
      out.push({ pts: [[x0, yt], [x1, yt], [x1b, yb], [x0b, yb]], cx: (x0 + x1) / 2, cy: (yt + yb) / 2, k: a * 2 + b });
    }
  return out;
})();
function shatter(p, t) {
  const f = round(t * 6);
  const P = pen(p, [128, 64], [64, 47]);
  for (const fr of FRAGS) {
    const sp = [0, 1, 2.2, 3.6][f];
    const dx = fr.cx * 0.05 * sp + (rand(fr.k, 110) - 0.5) * 2 * sp;
    const dy = sp * sp * (2.5 + rand(fr.k, 111) * 2.5);
    const sc = [1, 0.96, 0.78, 0.5][f];
    if (f === 3 && fr.k % 3) continue;
    const pts = fr.pts.map(([x, y]) => [fr.cx + (x - fr.cx) * sc + dx, fr.cy + (y - fr.cy) * sc + dy]);
    P.poly(pts, INK);
    const inner = pts.map(([x, y]) => [x + (fr.cx + dx - x) * 0.12, y + (fr.cy + dy - y) * 0.12]);
    P.poly(inner, (x, y) => ((x + y) % 9 === 0 ? GLASS[2] : y < fr.cy + dy - 6 ? GLASS[1] : SLAB));
    // Brass where the rim was.
    if (fr.pts.some(([, y]) => y <= -44)) P.line(inner[0][0], inner[0][1], inner[1][0], inner[1][1], BRASS[4]);
    if (fr.pts.some(([, y]) => y >= -4)) P.line(inner[3][0], inner[3][1], inner[2][0], inner[2][1], BRASS[2]);
  }
  // Cracks of light on the first frame.
  if (f === 0)
    for (const fr of FRAGS) for (let i = 0; i < 4; i++) { const [x0, y0] = fr.pts[i], [x1, y1] = fr.pts[(i + 1) % 4]; P.line(x0, y0, x1, y1, VI[4]); }
  // Glitter sifting down.
  for (let k = 0; k < 46; k++) {
    if (f === 0 && k % 3) continue;
    const x = -58 + rand(k, 112) * 116, y = -40 + rand(k, 113) * 30 + f * (10 + rand(k, 114) * 9);
    if (y > 15) continue;
    const c = k % 5 === 0 ? CREAM : k % 2 ? VI[4] : PANES[k % 4][2];
    P.px(x, y, c);
    if (k % 7 === 0) { P.px(x - 1, y, VI[2]); P.px(x + 1, y, VI[2]); }
    P.li(x, y, c, 0.4);
  }
  if (f === 0) P.glow(0, -24, 62, 22, VI[4], 0.3);
}

export const ANIMS = [
  { id: 'choir.staveA', size: [96, 72], origin: [48, 71], fps: 10, frames: 6, light: 0.6, draw: stave(ROSE, 1) },
  { id: 'choir.staveB', size: [96, 72], origin: [48, 71], fps: 10, frames: 5, light: 0.6, draw: stave(COBALT, 2) },
  { id: 'choir.cueLow', size: [96, 26], origin: [48, 21], fps: 8, frames: 3, light: 0.6, draw: cueLow },
  { id: 'choir.cueHigh', size: [96, 30], origin: [48, 29], fps: 8, frames: 3, light: 0.6, draw: cueHigh },
  { id: 'choir.low', size: [96, 32], origin: [48, 27], fps: 18, frames: 6, light: 0.85, draw: low },
  { id: 'choir.high', size: [96, 40], origin: [48, 39], fps: 18, frames: 6, light: 0.85, draw: high },
  { id: 'choir.board', size: [128, 48], origin: [64, 47], fps: 6, frames: 6, light: 0.6, draw: board },
  { id: 'choir.baton', size: [16, 28], origin: [8, 27], fps: 6, frames: 2, loop: true, light: 0.6, draw: baton },
  { id: 'choir.lamp', size: [16, 40], origin: [8, 39], fps: 1, frames: 1, light: 0.7, draw: lamp },
  { id: 'choir.snap', size: [96, 72], origin: [48, 71], fps: 8, frames: 6, light: 0.5, draw: snap },
  { id: 'choir.slack', size: [96, 64], origin: [48, 63], fps: 4, frames: 4, light: 0.5, draw: slack },
  { id: 'choir.stain', size: [96, 16], origin: [48, 11], fps: 3, frames: 4, light: 0.5, draw: stain },
  { id: 'choir.shatter', size: [128, 64], origin: [64, 47], fps: 6, frames: 4, light: 0.6, draw: shatter },
];
