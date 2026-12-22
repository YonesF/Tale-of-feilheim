// The Marrow Queen's bane (T-165): Her heart is in it. Drawn from scratch on PixelFX core, frame by frame: the trellis of
// marrow vessels she tears up through the sand round the wanderer (a bay of it, open with bone buds on its stems, or
// roofed by a crown vein hung with barbs and beads), throbbing on her heartbeat, then sated, cracking and folding into
// the sand; the clot that rams through it, along and up; her brood-heart squeezing in its ribs; the burst where a clot
// breaks into the trellis, the bud that blossoms where one dead-ends, the mole-run of a clot surging under the sand, and
// the scabby stain the trellis leaves.
//
// Everything runs toward +x from its near stem: look() mirrors it when the trellis runs toward -x.
import { Rng, hex, clamp, smooth, TAU } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, round, floor, hypot, PI } = Math;

// ── Her colours: marrow and bone, blood, blossom; the kit's red ──
const INK = hex('#24121c');
const KIT = hex('#ff4d6a');
const MAR = ['#24121c', '#4a2832', '#83595a', '#bb9488', '#e2cbb6', '#fff6e2'].map(hex);
const BLOOD = ['#12040a', '#2a0812', '#4e0d1c', '#821527', '#bc2636', '#ee5a55'].map(hex);
const PINK = ['#8f2c46', '#c4475c', '#ff8a9a', '#f0b8bd', '#ffd8d4', '#fff3ea'].map(hex);
const HOTPINK = hex('#ffb3b8');
const SAND = ['#2a2028', '#4a3c44', '#6e5c62', '#958287'].map(hex);

/** A vessel's look in one state: sheath (shade, lit), rim, lumen, its hot core (0: none), bone collars (shade .. lit). */
const LOOK = {
  dark: { sheath: [hex('#3a1d28'), MAR[1]], rim: hex('#c23752'), lumen: BLOOD[2], core: 0, bone: [MAR[1], MAR[2], MAR[3]], wet: PINK[3], rot: hex('#2c1420') },
  swell: { sheath: [MAR[1], hex('#62323f')], rim: KIT, lumen: BLOOD[3], core: BLOOD[4], bone: [MAR[2], MAR[3], MAR[4]], wet: PINK[4], rot: hex('#3a1a26') },
  lit: { sheath: [hex('#5e2a3a'), hex('#7a3446')], rim: PINK[2], lumen: BLOOD[4], core: KIT, bone: [MAR[2], MAR[4], MAR[5]], wet: PINK[5], rot: hex('#4a2030') },
  bone: { sheath: [MAR[2], MAR[3]], rim: MAR[5], lumen: MAR[3], core: 0, bone: [MAR[2], MAR[3], MAR[4]] },
  sated: { sheath: [hex('#3e2430'), hex('#563442')], rim: hex('#9a5a64'), lumen: hex('#3e1a26'), core: 0, bone: [hex('#4a3438'), hex('#7a6260'), hex('#a88a7e')], rot: hex('#2c1820') },
  // Slack and spent, lying on the sand: lighter, so it reads on pale sand as well as dark.
  slack: { sheath: [hex('#5a3440'), MAR[2]], rim: PINK[1], lumen: BLOOD[2], core: 0, bone: [MAR[2], MAR[3], MAR[4]], wet: PINK[3], rot: hex('#3e2028') },
};

// ── Small tools ──
/** A painter that keeps everything inside the animation's canvas. */
function fence(p, A) {
  const x0 = round(p.toX(-A.origin[0], 0)), y0 = round(p.toY(0, -A.origin[1]));
  const x1 = x0 + A.size[0], y1 = y0 + A.size[1];
  const ok = (sx, sy) => sx >= x0 && sx < x1 && sy >= y0 && sy < y1;
  const q = Object.create(p);
  q.put = (sx, sy, c, a) => { if (ok(sx, sy)) p.put(sx, sy, c, a); };
  q.add = (sx, sy, c, k) => { if (ok(sx, sy)) p.add(sx, sy, c, k); };
  q.blendPx = (sx, sy, c, a) => { if (ok(sx, sy)) p.blendPx(sx, sy, c, a); };
  return q;
}

/**
 * A pixel shader over a local box, fast: fn(x, y) at each pixel's centre returns a colour (0 for none). The bake never
 * mirrors or turns a frame (look() mirrors the sprite), so local cells map straight onto the canvas.
 */
function raster(p, x0, y0, x1, y1, fn) {
  const ox = p.cellX(0, 0), oy = p.cellY(0, 0);
  for (let y = floor(y0); y <= y1; y++)
    for (let x = floor(x0); x <= x1; x++) {
      const c = fn(x + 0.5, y + 0.5);
      if (c) p.put(ox + x, oy + y, c, 1);
    }
}

/** A polyline measured: its segments and lengths. */
function path(pts) {
  const segs = [];
  let L = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = hypot(bx - ax, by - ay);
    segs.push({ ax, ay, bx, by, l, s0: L });
    L += l;
  }
  return { segs, L };
}
/** The nearest point of a path to (x, y): distance, arc length there, and the unit normal toward (x, y). */
const NEAR = { d: 0, s: 0, nx: 0, ny: -1 };
function near(pa, x, y) {
  let bd = 1e18, bg = null, bu = 0;
  for (const g of pa.segs) {
    const dx = g.bx - g.ax, dy = g.by - g.ay;
    let u = g.l ? ((x - g.ax) * dx + (y - g.ay) * dy) / (g.l * g.l) : 0;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const ex = x - g.ax - dx * u, ey = y - g.ay - dy * u, d2 = ex * ex + ey * ey;
    if (d2 < bd) (bd = d2), (bg = g), (bu = u);
  }
  const g = bg, dx = g.bx - g.ax, dy = g.by - g.ay, ex = x - g.ax - dx * bu, ey = y - g.ay - dy * bu, d = Math.sqrt(bd);
  NEAR.d = d;
  NEAR.s = g.s0 + bu * g.l;
  NEAR.nx = d ? ex / d : -dy / (g.l || 1);
  NEAR.ny = d ? ey / d : dx / (g.l || 1);
  return NEAR;
}
/** How lit a surface is whose normal is (nx, ny): light comes from the top left. */
const litOf = (nx, ny) => -0.45 * nx - 0.89 * ny;

/**
 * A vessel along pts, r thick (r may be a function of arc length), in look L: a dark outline, the kit-red rim on its lit
 * side, a sheath, the lumen down its middle (hot core when lit), and bone collars every `collar` px.
 */
function vessel(p, pts, r, L, o = {}) {
  const pa = path(pts);
  const R = typeof r === 'function' ? r : () => r;
  const pad = R(0) + 4;
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const ph = o.phase ?? 0, wob = o.wob ?? 2.2;
  // Bone collars at uneven places along it (fixed per vessel), each cinching the flesh either side.
  const cols = [];
  if (o.collar) {
    const CR = new Rng(o.seed ?? round(o.collar * 7 + ph * 13 + pa.L));
    for (let s = R0(CR, o.collar); s < pa.L - 4; s += CR.range(o.collar * 0.7, o.collar * 1.3)) cols.push({ s, tilt: CR.sign() });
  }
  // Wet glints along the lit side, unevenly spaced.
  const GR = new Rng(round(ph * 31 + pa.L * 3 + 5));
  const glints = [];
  for (let s = GR.range(2, 7); s < pa.L - 2; s += GR.range(8, 12)) glints.push([s, s + GR.int(2, 4)]);
  raster(p, min(...xs) - pad, min(...ys) - pad, max(...xs) + pad, max(...ys) + pad, (x, y) => {
    if (o.clipY !== undefined && y > o.clipY) return 0;
    const n = near(pa, x, y);
    // Lumpy, never a pipe: slow swellings, mostly pinching in, so the silhouette never grows past its hurt box.
    const lw = sin(n.s * 0.21 + ph * 1.7) + 0.5 * sin(n.s * 0.57 + ph);
    let rr = R(n.s) + wob * (0.5 * lw - 0.35);
    // The nearest collar: across the vessel it tilts a pixel, so the rings sit crooked.
    let cd = 99;
    for (const c of cols) {
      const e = abs(n.s - c.s + c.tilt * (n.nx - n.ny) * n.d * 0.1);
      if (e < cd) cd = e;
    }
    const col = cd < 1.3;
    if (!col && cd < 4) rr -= 1.5 * (1 - (cd - 1.3) / 2.7);
    const RR = col ? rr - 0.4 : rr;
    if (n.d > RR) return 0;
    if (n.d > RR - 1.25) return INK;
    const lit = litOf(n.nx, n.ny);
    if (col) return lit > 0.35 ? L.bone[2] : lit > -0.4 ? L.bone[1] : L.bone[0];
    if (L.wet && lit > 0.5 && n.d > RR - 3.3 && n.d < RR - 2.1 && glints.some(([a, b]) => n.s >= a && n.s < b)) return L.wet;
    if (lit > 0.42 && n.d > RR - 2.4) return L.rim;
    if (n.d < rr * 0.42) return L.core && n.d < rr * 0.2 ? L.core : L.lumen;
    // Capillaries crawling over the sheath, and festering blotches in it.
    const v = (n.s + n.d * (n.nx + n.ny > 0 ? 1.4 : -1.4) + ph * 5) / 6.5;
    if (o.veins !== false && abs(v - round(v)) < 0.07 && n.d < RR - 1.8) return L.lumen;
    if (L.rot && o.veins !== false && sin(n.s * 0.9 + ph * 2) + sin(n.s * 0.31 + n.d * (n.nx + n.ny) * 0.9) > 1.35) return L.rot;
    return lit > -0.1 ? L.sheath[1] : L.sheath[0];
  });
  return pa;
}
/** Where the first collar sits: a little way in. */
const R0 = (R, sp) => R.range(sp * 0.3, sp * 0.8);

/** An ovoid lump, shaded from the top left with an outline: ramp dark .. bright. */
function lump(p, cx, cy, rx, ry, ramp, o = {}) {
  raster(p, cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, d = hypot(dx, dy);
    const e = 1 + (o.wob ? o.wob(Math.atan2(dy, dx)) : 0);
    if (d > e) return 0;
    if (d > e - 1.2 / min(rx, ry)) return INK;
    const lit = litOf(dx / (d || 1), dy / (d || 1)) * d;
    const n = ramp.length;
    if (o.spec && dx < -0.15 && dx > -0.55 && dy < -0.2 && dy > -0.6) return ramp[n - 1];
    return ramp[clamp(floor((lit * 0.5 + 0.55) * (n - 1)), 1, n - 2)];
  });
}

/** A bead of marrow hanging or falling: dark rim, pink body, a white glint. */
function bead(p, x, y, len) {
  x = round(x);
  y = round(y);
  for (let i = 0; i < len; i++) {
    p.px(x - 1, y + i, INK);
    p.px(x, y + i, i === len - 1 ? PINK[2] : PINK[1]);
    p.px(x + 1, y + i, i === len - 1 ? PINK[1] : INK);
  }
  p.px(x, y + len, INK);
  p.px(x - 1, y + len - 1, INK);
  if (len > 1) p.px(x, y + len - 2, PINK[4]);
}

/** A hooked bone barb hanging from (x, y). */
function barb(p, x, y, n, L) {
  for (let i = 0; i < n; i++) {
    const bx = x + (i >= n - 2 ? i - n + 3 : 0);
    p.px(bx - 1, y + i, INK);
    p.px(bx, y + i, i ? L.bone[1] : L.bone[2]);
    p.px(bx + 1, y + i, INK);
  }
  p.px(x + 2, y + n, INK);
}

// ── The trellis: one bay, its near stem at x 0 and its far stem at BAY, on the sand at y 0 ──
const BAY = 64;
const BAYA = { size: [82, 60], origin: [9, 55] };
/**
 * Frame by frame: stem height, how deep the runner still lies, the crown's state, the look of the runner and stems (L)
 * and of the crown (Lc). 8 and 9 light only the low part or only the crown, so a lit roof means a clot is up there.
 */
const STAGE = [
  { h: 22, sink: 5, crown: 0, L: 'dark', Lc: 'dark' },
  { h: 44, sink: 2, crown: 1, L: 'dark', Lc: 'dark' },
  { h: 44, sink: 0, crown: 2, L: 'dark', Lc: 'dark' },
  { h: 44, sink: 0, crown: 2, L: 'dark', Lc: 'dark' },
  { h: 44, sink: 0, crown: 2, L: 'swell', Lc: 'swell' },
  { h: 44, sink: 0, crown: 2, L: 'lit', Lc: 'lit' },
  { h: 44, sink: 0, crown: 2, L: 'sated', Lc: 'sated' },
  { h: 0, sink: 0, crown: 0, L: 'slack', Lc: 'slack' },
  { h: 44, sink: 0, crown: 2, L: 'lit', Lc: 'dark' },
  { h: 44, sink: 0, crown: 2, L: 'dark', Lc: 'lit' },
];
const swellOf = (k) => (k === 'swell' || k === 'lit' ? 0.6 : 0);

/** Hair-thin root strands clawing out of a stem's foot into the sand; `tw` twitches them. */
function roots(p, sx, tw) {
  const R = new Rng(40 + sx);
  for (const side of [-1, 1, sx ? -1 : 1]) {
    const len = R.range(8, 12), x0 = sx + side * R.range(5, 7), y0 = -R.range(4, 7), c = R.range(0.5, 1.2);
    let px = x0, py = y0;
    for (let i = 1; i <= len; i++) {
      const u = i / len;
      const x = x0 + side * i * (1 - 0.3 * u), y = y0 + u * u * (y0 * -1 + 3) * c + sin(i * 0.9 + tw) * 0.6 * u;
      p.line(round(px), round(py), round(x), round(y), i < len * 0.6 ? MAR[1] : INK);
      if (i < len * 0.5) p.px(round(x), round(y) - 1, MAR[2]);
      (px = x), (py = y);
    }
    p.px(round(px), round(py) + 1, INK);
  }
}

/** Frayed fibres and uneven drips hanging from a crown vein's underside; longer as it weeps. */
function fibres(p, crownY, f, wet) {
  const R = new Rng(17);
  for (let x = 7; x < BAY - 6; x += R.int(3, 6)) {
    const y = round(crownY(x) + 5 + R.range(0, 1.2));
    const n = R.int(2, 5), lean = R.pick([-1, 0, 0, 1]);
    for (let i = 0; i < n; i++) p.px(x + (i >= n - 1 ? lean : 0), y + i, i ? (i === n - 1 ? MAR[3] : MAR[2]) : INK);
  }
  // Drips at uneven places, each its own length, gathering as the frame count grows.
  for (const [x, l] of [[13, 2], [27, 4], [35, 1], [49, 3]]) {
    const len = clamp(l + wet + R.int(-1, 1), 1, 7);
    bead(p, x, round(crownY(x) + 5), len);
  }
}

function bayFrame(p0, f, roofed) {
  const p = fence(p0, BAYA);
  const S = STAGE[f], L = LOOK[S.L], Lc = LOOK[S.Lc];
  const R = new Rng(11 + f);
  const swell = swellOf(S.L), swellC = swellOf(S.Lc);
  // A wet stain under it all, dark rimmed, so it stands on any sand.
  raster(p, -8, 0, BAY + 8, 3, (x, y) => {
    const u = abs((x - BAY / 2) / (BAY / 2 + 8)), v = y / 3;
    if (u + v * 0.5 > 1) return 0;
    return u + v * 0.5 > 0.85 || y > 1.5 ? INK : f === 7 ? hex('#5a3440') : hex('#4a2030');
  });
  if (f === 7) return folded(p, L, roofed);
  const tw = [0, 1, 2, 0, 1.6, 3, 4, 0, 2.4, 0.8][f];

  // The runner: a vein lying on the sand, bone-collared.
  const ry = -6 + S.sink;
  vessel(p, [[-5, ry], [BAY * 0.3, ry - 0.6], [BAY * 0.7, ry + 0.3], [BAY + 5, ry]], 6.4 + swell, L, { collar: 14, phase: 3, clipY: 0.5, seed: 3 });
  if (S.sink) {
    // Sand still crusted along its back, clods thrown up.
    for (let x = -6; x < BAY + 6; x += 2) {
      const h = 1 + ((x * 7) % 3 === 0 ? 1 : 0);
      for (let k = 0; k < h; k++) p.px(x + R.int(0, 1), ry - 6 - k + (S.sink > 3 ? 2 : 0), k === h - 1 ? SAND[3] : SAND[1]);
    }
    for (let i = 0; i < 6; i++) {
      const x = R.range(-4, BAY + 4), y = -R.range(8, 26);
      p.px(x, y, SAND[2]);
      p.px(x + 1, y, SAND[1]);
      p.px(x, y + 1, INK);
    }
  }

  // The stems: thick at the foot, tapering under the bud, a knuckle of bone at each foot.
  for (const sx of [0, BAY]) {
    const top = -S.h;
    const lean = S.L === 'sated' ? (sx ? -2 : 2) : 0;
    const crook = sx ? -1 : 1;
    vessel(p, [[sx, 0], [sx + crook * 0.8 + lean * 0.3, top * 0.45], [sx - crook * 0.4 + lean * 0.7, top * 0.8], [sx + lean, top + (roofed && S.crown === 2 ? -2 : 2)]], (s) => 9 + swell - (s / 44) * 3, L, { collar: 14, phase: sx ? 5 : 1, seed: sx ? 8 : 4 });
    lump(p, sx, -5, 7.5 + swell, 6.5, [INK, L.bone[0], L.bone[1], L.bone[2], L.bone[2]], { spec: true, wob: (a) => 0.09 * sin(a * 4 + sx) });
    if (!S.sink) roots(p, sx, tw);
    if (S.h < 44) {
      // Torn up ragged: sand crumbs round the rising tip.
      for (let k = -3; k <= 3; k++) p.px(sx + k, top - 1 - (abs(k) < 2 ? 1 : 0), k % 2 ? SAND[3] : SAND[2]);
    } else if (!roofed || S.crown < 2) bud(p, sx + lean, top - 4, L, f);
  }

  if (roofed && S.crown === 1) {
    // Unfurling: a curl from each stem top, drooping toward the middle.
    for (const s of [1, -1]) {
      const sx = s > 0 ? 0 : BAY;
      vessel(p, [[sx, -46], [sx + s * 10, -48], [sx + s * 19, -45], [sx + s * 22, -40]], (u) => 7 - u * 0.15, Lc, { phase: s > 0 ? 2 : 6 });
      bead(p, sx + s * 22, -37, 3);
    }
  }
  if (roofed && S.crown === 2) {
    // The crown: sagging at mid-bay under its own weight, swollen at the elbows.
    const sag = 3.5 + (S.L === 'sated' ? 3 : 0);
    const crownY = (x) => -46 + sag * sin((x / BAY) * PI) ** 1.4;
    const pts = [0, 9, 20, 32, 44, 55, BAY].map((x) => [x, crownY(x)]);
    const len = path(pts).L;
    vessel(p, pts, (s) => 6.4 + swellC + 2 * max(0, 1 - s / 9) + 2 * max(0, 1 - (len - s) / 9), Lc, { phase: 2, collar: 15, seed: 21 });
    // Down-hooked barbs, frayed fibres and drips under it: it reads as a roof, and a festering one.
    for (const [x, n] of [[15, 4], [41, 3]]) barb(p, x, round(crownY(x) + 6), n, Lc);
    fibres(p, crownY, f, [0, 0, 0, 0, 1, 2, 3, 0, 2, 2][f]);
  }
  const glow = (k) => (k === 'lit' ? 0.25 : k === 'swell' ? 0.12 : 0);
  if (glow(S.L)) {
    p.glowLine(-2, -6, BAY + 2, -6, 5, KIT, glow(S.L));
    if (S.L === 'lit') for (const sx of [0, BAY]) p.glowLine(sx, -4, sx, -40, 5, KIT, 0.2);
  }
  if (roofed && S.crown === 2 && glow(S.Lc)) p.glowLine(2, -44, BAY - 2, -44, 5, KIT, glow(S.Lc) * 0.85);
  if (S.L === 'sated') fractures(p, roofed);
}

/** A closed bone bud on an open stem's top, like the blossom on her crown about to break. */
function bud(p, x, y, L, f) {
  lump(p, x, y, 5.6, 5, [INK, L.bone[0], L.bone[1], L.bone[2], f === 5 ? MAR[5] : L.bone[2]], { spec: true, wob: (a) => 0.1 * sin(a * 5) });
  // Its sepals split, the blossom showing between.
  p.line(x - 2, y - 4, x - 1, y + 2, INK);
  p.line(x + 2, y - 4, x + 1, y + 2, INK);
  const tip = f === 5 ? PINK[4] : f === 6 ? PINK[0] : PINK[2];
  for (const [dx, dy] of [[-1, -4], [0, -5], [1, -4], [0, -3], [-1, -2], [1, -2]]) p.px(x + dx, y + dy, dy === -5 ? (f === 6 ? INK : PINK[3]) : tip);
  if (f === 5) p.glow(x, y - 3, 6, PINK[2], 0.3);
}

/** Hairline fractures over the sated trellis, marrow weeping out of them. */
function fractures(p, roofed) {
  const R = new Rng(77);
  const crack = (x, y, dx, dy, n) => {
    for (let i = 0; i < n; i++) {
      p.px(x, y, MAR[5]);
      p.px(x + (dy ? 1 : 0), y + (dx ? 1 : 0), INK);
      x += dx + (R.chance(0.4) ? R.sign() * (dy ? 1 : 0) : 0);
      y += dy + (R.chance(0.4) ? R.sign() * (dx ? 1 : 0) : 0);
    }
    bead(p, x, y + 1, 2 + R.int(0, 2));
  };
  for (const x of [6, 22, 40, 56]) crack(x, -9, 1, 0, 5);
  for (const sx of [0, BAY]) {
    crack(sx - 2, -38, 0, 1, 7);
    crack(sx + 1, -22, 0, 1, 6);
  }
  if (roofed) for (const x of [9, 30, 48]) crack(x, round(-50 + 6.5 * sin((x / BAY) * PI) ** 1.4), 1, 0, 5);
}

/** The trellis folded into the sand: stems bowed over and lying down, the crown slumped across them. */
function folded(p, L, roofed) {
  vessel(p, [[-5, -3], [BAY * 0.5, -2.5], [BAY + 5, -3]], 4.2, L, { collar: 9, phase: 3, clipY: 0.5, wob: 1 });
  for (const [sx, s] of [[0, 1], [BAY, -1]]) {
    vessel(p, [[sx, 0], [sx + s, -8], [sx + s * 6, -13], [sx + s * 14, -12], [sx + s * 21, -6]], (u) => 5.6 - u * 0.09, L, { collar: 8, phase: 1, wob: 1.2 });
    lump(p, sx, -4, 6, 5, [INK, L.bone[0], L.bone[1], L.bone[2], L.bone[2]]);
    bead(p, sx + s * 21, -2, 2);
  }
  if (roofed) vessel(p, [[10, -9], [BAY * 0.35, -14], [BAY * 0.6, -10], [BAY - 10, -15]], 4.8, L, { wob: 1.2 });
  bead(p, 30, -6, 3);
}

// ── A clot: a fist of hot marrow bulging the vessel, running toward +x (or up) ──
const CLOTA = { size: [24, 24], origin: [12, 12] };
function clotFrame(p0, t, up) {
  const p = fence(p0, CLOTA);
  const ph = t * TAU * (14 / (up ? 4 : 6));
  const sq = sin(ph);
  const rx = 9 - sq * 0.9, ry = 7.6 + sq * 0.9;
  // In the clot's own frame: u forward, v across. Upward clots run toward -y.
  const toLocal = (u, v) => (up ? [v, -u] : [u, v]);
  const X0 = -12, X1 = 12;
  raster(p, X0, X1 * -1, X1, X1, (x, y) => {
    const [u, v] = up ? [-y, x] : [x, y];
    // A teardrop: fat and hot in front, tapering behind.
    const k = u > 1 ? (u - 1) / rx : (u - 1) / (rx * 1.15);
    const w = u > 1 ? ry : ry * (1 - 0.35 * clamp(-k));
    const d = hypot(k, v / w);
    if (d > 1) return 0;
    if (d > 1 - 1.3 / ry || d > 1 - 1.3 / rx) return INK;
    const lit = (up ? litOf(v / w, -k) : litOf(k, v / w));
    if (d > 0.72) return lit > 0.2 ? PINK[3] : lit > -0.45 ? KIT : BLOOD[3];
    if (d > 0.48) return u > 2 ? HOTPINK : PINK[2];
    return u > -1 ? MAR[5] : PINK[4];
  });
  // Bone chips churning inside.
  for (let i = 0; i < 3; i++) {
    const a = ph * 0.5 + (i * TAU) / 3;
    const [cx, cy] = toLocal(1 + cos(a) * 4.2, sin(a) * 3.2);
    p.px(cx, cy, MAR[3]);
    p.px(cx + 1, cy, INK);
    p.px(cx, cy + 1, MAR[2]);
  }
  // A wake of thin hot marrow behind it.
  for (let i = 0; i < 3; i++) {
    const [wx, wy] = toLocal(-10 - i, (i % 2) - 0.5);
    p.dot(wx, wy, PINK[2], 0.8 - i * 0.25);
  }
  if (up) for (const [dx, dy] of [[-3, 10], [3, 9 + round(sq + 1)]]) bead(p, dx, dy, 2);
  p.glow(...toLocal(2, 0), 10, KIT, 0.42);
  p.glow(...toLocal(3, 0), 4, PINK[5], 0.35);
}

// ── Her brood-heart in its ribs ──
const HEARTA = { size: [48, 48], origin: [24, 24] };
const HEART = [
  { s: 1, spurt: 0, k: 0.25 }, // slack
  { s: 1.16, spurt: 0, k: 0.45 }, // lub: engorged
  { s: 0.8, spurt: 1, k: 0.95 }, // lub: wrung, marrow forced out
  { s: 1.05, spurt: 0.35, k: 0.4 }, // release
  { s: 1.12, spurt: 0, k: 0.75 }, // dub: engorged, hotter than a lub
  { s: 0.78, spurt: 1, k: 1.15 }, // dub: wrung hardest, the brightest flash
];
function heartFrame(p0, f) {
  const p = fence(p0, HEARTA);
  const H = HEART[f], s = H.s;
  p.glow(0, 1, 15 * s + 4, KIT, H.k * 0.45);
  // Torn vessels out of its top.
  const ves = [[[2, -8 * s], [5, -14], [9, -17]], [[-4, -8 * s], [-7, -13], [-11, -14]], [[6, -4 * s], [12, -6], [15, -3]]];
  for (const v of ves) vessel(p, v, 2.8, f === 2 || f === 5 ? LOOK.lit : LOOK.swell, { veins: false, wob: 0.3 });
  lump(p, 0, 1, 12 * s, 12.5 * s, [INK, BLOOD[1], BLOOD[2], BLOOD[3], BLOOD[4], BLOOD[5], PINK[4]], { spec: true, wob: (a) => 0.07 * sin(a * 3 + 0.6) });
  // A groove down its face, and the hot heart of it.
  p.line(-2 * s, -6 * s, 2 * s, 9 * s, BLOOD[1]);
  if (H.spurt === 1) {
    p.disc(0, 1, f === 5 ? 5 : 4, MAR[5], 0.9);
    p.glow(0, 1, f === 5 ? 15 : 9, PINK[4], f === 5 ? 0.85 : 0.7);
  }
  if (f === 4) p.glowRing(0, 1, 13, 3, PINK[3], 0.45);
  // Ribs caging it, flexing in as it is wrung.
  for (let i = 0; i < 4; i++) {
    const side = i < 2 ? -1 : 1, x = (-12 + i * 8) * (0.8 + 0.2 * s), bow = side * (2 + abs(x) * 0.25) * s;
    vessel(p, [[x * 0.7, -14], [x + bow * 0.8, -6], [x + bow, 3], [x * 0.85, 13]], 1.7, LOOK.bone, { veins: false, wob: 0 });
  }
  // Marrow forced out of the torn ends.
  if (H.spurt) {
    for (const [v, dx, dy] of [[ves[0], 1, -1.2], [ves[1], -1, -1], [ves[2], 1, -0.3]]) {
      const [ex, ey] = v[2];
      const n = round(6 * H.spurt);
      for (let i = 1; i <= n; i++) {
        const x = ex + dx * i * 1.1, y = ey + dy * i + i * i * 0.12;
        p.px(x, y, i < n / 2 ? MAR[5] : PINK[2]);
        p.px(x, y + 1, INK);
      }
    }
  }
}

// ── Small shapes for the bursts: every bit at least two pixels, outlined, so nothing falls to speckle ──
/** A curved blade from (x, y) along angle a, len long, bending by `bend` toward its tip: an outlined two-tone petal. */
function blade(p, x, y, a, len, bend, w, lo, hi) {
  const pts = [];
  for (let i = 0; i <= 4; i++) {
    const u = i / 4, aa = a + bend * u;
    pts.push([x + cos(aa) * len * u, y + sin(aa) * len * u]);
  }
  const pa = path(pts);
  raster(p, x - len - 3, y - len - 3, x + len + 3, y + len + 3, (px, py) => {
    const n = near(pa, px, py);
    const r = w * (1 - 0.45 * (n.s / pa.L)) + 0.2;
    if (n.d > r + 0.9) return 0;
    if (n.d > r) return INK;
    return litOf(n.nx, n.ny) > 0.1 ? hi : lo;
  });
}
/** A clump: a w x h block of colour c over a darker row, inked underneath. */
function clump(p, x, y, w, h, c, under) {
  x = round(x);
  y = round(y);
  for (let i = 0; i < w; i++) {
    // Cupped: the top row a pixel short at the trailing end.
    for (let j = 0; j < h; j++) if (j || i < w - 1 || w < 3) p.px(x + i, y + j, j === h - 1 ? under : c);
    p.px(x + i, y + h, INK);
  }
}
/** A clod of sand, sz px across: lit top left, inked bottom right. */
function clod(p, x, y, sz, c) {
  x = round(x - sz / 2);
  y = round(y - sz / 2);
  for (let i = 0; i <= sz; i++)
    for (let j = 0; j <= sz; j++) {
      if ((i === 0 || i === sz) && (j === 0 || j === sz)) continue;
      const edge = i === sz || j === sz;
      p.px(x + i, y + j, edge ? INK : i + j <= 1 ? MAR[4] : i + j < sz ? SAND[3] : c);
    }
}
/** A gobbet of marrow, r px round: pink, a wet highlight, inked underneath. */
function gobbet(p, x, y, r) {
  raster(p, x - r - 1, y - r - 1, x + r + 1, y + r + 1, (px, py) => {
    const dx = px - x, dy = py - y, d = hypot(dx, dy);
    if (d > r + 0.5) return 0;
    if (d > r - 0.6 && dx + dy > -0.5) return INK;
    if (dx < -0.2 && dy < -0.2 && d < r * 0.75 && d > r * 0.2) return dx + dy < -r * 0.9 ? MAR[5] : PINK[4];
    return dy > r * 0.3 ? PINK[1] : PINK[2];
  });
}
/** A thrown thing under gravity: where it is at time t. */
const thrown = (x, y, vx, vy, g, t, drag = 0) => {
  if (!drag) return [x + vx * t, y + vy * t + 0.5 * g * t * t];
  const e = (1 - Math.exp(-drag * t)) / drag;
  return [x + vx * e, y + vy * e + (g / drag) * (t - e)];
};

// ── The burst where a clot rams into the trellis: a crown of sand clods, marrow gobbets, a wet ring ──
const ERUPTA = { size: [32, 32], origin: [16, 30] };
const CLODS = (() => {
  const R = new Rng(13);
  return Array.from({ length: 8 }, (_, i) => {
    const a = -PI / 2 + (i < 4 ? -1 : 1) * (0.22 + (i % 4) * 0.15) + R.range(-0.05, 0.05);
    const sp = R.range(110, 150);
    return { vx: cos(a) * sp, vy: sin(a) * sp, s: R.range(1.6, 3), c: R.pick([SAND[2], SAND[3]]), x: (i < 4 ? -1 : 1) * (1 + (i % 4)) };
  });
})();
const GOBS = [
  { vx: -38, vy: -150, r: 2.3 },
  { vx: 14, vy: -175, r: 2.7 },
  { vx: 52, vy: -125, r: 2 },
];
function eruptFrame(p0, t) {
  const p = fence(p0, ERUPTA);
  // The wet ring on the sand: hot pink as it splashes, going to dried marrow.
  const rr = 5 + 9 * smooth(0, 0.22, t);
  const ringC = t < 0.1 ? PINK[2] : t < 0.2 ? PINK[1] : MAR[1];
  const ry = rr * 0.28 + 1;
  raster(p, -rr - 2, -ry - 2, rr + 2, ry + 1, (x, y) => {
    const d = hypot(x / rr, y / ry);
    if (d > 1 + 1 / rr) return 0;
    if (d > 1) return INK;
    if (d > 1 - 2 / rr) return ringC;
    return d < 0.45 && t < 0.15 ? PINK[1] : 0;
  });
  if (t < 0.03) p.glow(0, -6, 12, PINK[3], 0.6);
  // The sand crown, thrown out in a fan and falling back.
  for (const c of CLODS) {
    const [x, y] = thrown(c.x, -3, c.vx, c.vy, 620, t + 0.02);
    if (y > 1) continue;
    clod(p, x, y, round(c.s + 1), c);
  }
  // Gobbets of marrow, each with a wet highlight.
  for (const g of GOBS) {
    const [x, y] = thrown(0, -5, g.vx, g.vy, 900, t);
    const r = g.r * (1 - 0.3 * smooth(0.16, 0.28, t));
    if (y > 0) continue;
    gobbet(p, x, y, r + 0.4);
  }
}

// ── A bud at a dead end bursting as the clot slams into it: bone petals split open, blossom and marrow fly ──
const BLOOMA = { size: [40, 48], origin: [20, 30] };
const BPETALS = [-2.45, -1.95, -1.57, -1.19, -0.69].map((a, i) => ({ a, len: [6, 7, 7.5, 7, 6][i], bend: (a + PI / 2) * 0.6 }));
const BCLUMPS = (() => {
  const R = new Rng(21);
  return Array.from({ length: 6 }, (_, i) => {
    const a = -PI / 2 + (i - 2.5) * 0.45 + R.range(-0.15, 0.15);
    const sp = R.range(70, 115);
    return { vx: cos(a) * sp, vy: sin(a) * sp, w: R.pick([3, 3, 2]), d: R.range(0, 0.04) };
  });
})();
function bloomFrame(p0, t) {
  const p = fence(p0, BLOOMA);
  const open = smooth(0, 0.15, t), wilt = smooth(0.2, 0.45, t);
  if (t < 0.04) p.glow(0, -5, 11, PINK[3], 0.45);
  // The marrow spurt: a thick arc thrown up and off to one side, its tail breaking into beads.
  const pts = [];
  const t0 = max(0, t - 0.03), t1 = t;
  for (let i = 0; i <= 6; i++) {
    const tt = t0 + ((t1 - t0) * i) / 6 - 0.11 * (1 - i / 6) * smooth(0, 0.1, t);
    if (tt < 0) continue;
    pts.push(thrown(0, -4, 42, -150, 520, tt));
  }
  if (pts.length > 1 && t < 0.4) {
    const pa = path(pts);
    raster(p, -6, -26, 30, 14, (x, y) => {
      const n = near(pa, x, y);
      if (n.d > 1.9) return 0;
      if (n.d > 1.05) return n.ny > 0 ? INK : PINK[2];
      return n.s > pa.L * 0.7 ? MAR[5] : PINK[3];
    });
  }
  if (t > 0.2) for (let i = 0; i < 2; i++) bead(p, ...thrown(3 + i * 5, -9 + i * 3, 20, -20, 420, t - 0.2), 2);
  // The bud's bone splitting into curved petals, opening, then wilting back.
  for (const b of BPETALS) {
    const a = -PI / 2 + (b.a + PI / 2) * (0.25 + 0.75 * open) + (b.a + PI / 2 > 0 ? 1 : b.a + PI / 2 < 0 ? -1 : 0) * wilt * 0.5;
    blade(p, (b.a + PI / 2) * 1.5, -3, a, b.len * (0.55 + 0.45 * open), b.bend * (1 + wilt), 1.6, MAR[3], wilt > 0.7 ? MAR[4] : MAR[5]);
  }
  // A wet pink heart where the bud was.
  if (t < 0.36) lump(p, 0, -4, 2.6, 2.2, [INK, PINK[0], PINK[1], PINK[2], PINK[4]], { spec: true });
  // Blossom torn off in clumps, drifting down with drag.
  for (const c of BCLUMPS) {
    if (t < c.d) continue;
    const [x, y] = thrown(0, -6, c.vx, c.vy, 260, t - c.d, 5);
    if (y > 16) continue;
    const turn = round((t - c.d) * 20 + c.w) % 2;
    clump(p, x, y, turn ? 2 : c.w, turn ? 3 : 2, PINK[2], PINK[1]);
  }
}

// ── The sand heaving over a clot surging under it, toward +x ──
const BURROWA = { size: [40, 14], origin: [20, 13] };
function burrowFrame(p0, t) {
  const p = fence(p0, BURROWA);
  const ph = t * 16;
  // The shadow of the mole-run, then its broken crust of clods, the marrow glowing through the cracks.
  raster(p, -19, -11, 19, 1, (x, y) => {
    const u = (x + 19) / 38;
    const hgt = 9 * sin(PI * clamp(u)) ** 0.6 * (0.7 + 0.3 * u) + sin(x * 0.9 + ph * 2) * 0.8;
    const top = -hgt;
    if (y < top || y > 0.5) return 0;
    if (y < top + 1.1) return INK;
    const k = (((x - ph * 1.8 + 1.4 * sin(y * 1.3 + x)) % 9) + 9) % 9;
    if (y > top + 2 && k > 3.5 && k < 5.5) return k > 4 && k < 5 ? PINK[4] : PINK[2];
    return y < top + 2.3 ? SAND[3] : y < top + 4.5 ? SAND[2] : SAND[1];
  });
  for (let i = 0; i < 4; i++) {
    const a = (ph * 0.5 + i * 0.9) % 3.6;
    lump(p, 10 + a * 2 + i, -6 - a * 2.4 + a * a * 0.9, 1.6, 1.3, [INK, SAND[1], SAND[2], SAND[3]], {});
  }
  p.glow(8, -4, 9, KIT, 0.4);
}

// ── The stain it leaves: wet marrow on the sand, bone chips, severed stumps that curl and dry ──
const ROTA = { size: [82, 24], origin: [9, 20] };
const STUMPS = [
  { x: 0, h: 9, curl: 2 },
  { x: 30, h: 6, curl: -2 },
  { x: BAY, h: 8, curl: -2 },
];
function rotFrame(p0, f) {
  const p = fence(p0, ROTA);
  const dry = clamp((f - 2) / 3);
  const R = new Rng(5);
  // The stain: a wet sheen of marrow pooled along where the runner lay, dark rimmed, glistening pink until it dries.
  raster(p, -9, -4, BAY + 9, 3, (x, y) => {
    const u = (x - BAY / 2) / (BAY / 2 + 8), wob = 0.1 * sin(x * 0.45) + 0.07 * sin(x * 1.3 + 1);
    const d = abs(u) ** 1.6 + abs(y + 0.5) / (3.8 - dry * 0.5);
    if (d > 1 + wob) return 0;
    if (d > 0.86 + wob) return INK;
    const n = sin(x * 0.61) + sin(x * 0.23 + y * 1.4);
    if (y < -1.5 && n > 0.5 - dry) return dry > 0.6 ? MAR[2] : PINK[1];
    if (n > 1.3 - dry * 0.3) return dry > 0.6 ? MAR[3] : PINK[2];
    if (n < -1) return MAR[1];
    return dry > 0.6 ? hex('#6e4a4e') : MAR[2];
  });
  // Splashes thrown out past it.
  for (const [x, y, w] of [[-8, 0, 3], [11, 3, 2], [45, 3, 3], [BAY + 6, 0, 2]]) {
    for (let i = 0; i < w; i++) p.px(x + i, y, dry > 0.6 ? MAR[2] : PINK[1]);
    for (let i = 0; i < w; i++) p.px(x + i, y + 1, INK);
  }
  // Torn scraps of the runner lying in it.
  const slack = { ...LOOK.slack, rim: dry > 0.5 ? MAR[3] : PINK[1] };
  vessel(p, [[8, -2], [14, -3.5], [20, -2]], 2.6, slack, { clipY: 0.5, wob: 0.5, veins: false });
  vessel(p, [[38, -2], [44, -3], [52, -2]], 2.4, slack, { clipY: 0.5, wob: 0.5, veins: false, phase: 4 });
  // Bone chips: shards of the collars and buds, pale on the stain.
  for (let i = 0; i < 5; i++) {
    const x = round(4 + i * 12 + R.range(0, 6)), y = -round(R.range(0, 2)), w = R.int(2, 3);
    for (let k = 0; k < w; k++) p.px(x + k, y, k ? MAR[3] : MAR[4]);
    p.px(x + 1, y - 1, MAR[4]);
    for (let k = -1; k <= w; k++) p.px(x + k, y + 1, INK);
  }
  // The severed stumps, curling over as they die, then drying where they stand.
  const cu = [0, 0.5, 1, 1, 1, 1][f];
  for (const s of STUMPS) {
    const h = s.h - dry, c = s.curl * cu;
    const tip = [s.x + c, -h + abs(c) * 0.5];
    vessel(p, [[s.x, 1], [s.x + c * 0.2, -h * 0.55], tip], (u) => 3.6 - u * 0.12, slack, { wob: 0.3 });
    // The torn end, ragged and oozing.
    const tx = round(tip[0]), ty = round(tip[1]);
    for (let k = -1; k <= 1; k++) p.px(tx + k, ty - 2 + (k ? 1 : 0), dry > 0.6 ? MAR[3] : k ? PINK[2] : PINK[4]);
    if (f < 4) bead(p, tx + (c >= 0 ? 2 : -2), ty, 1 + min(f, 2));
  }
}

// The light ones first: the bake times each animation as it comes, the first paying for the warm-up.
export const ANIMS = [
  { id: 'marrow.clot', ...CLOTA, fps: 14, frames: 6, loop: true, light: 0.7, draw: (p, t) => clotFrame(p, t, false) },
  { id: 'marrow.clotup', ...CLOTA, fps: 14, frames: 4, loop: true, light: 0.7, draw: (p, t) => clotFrame(p, t, true) },
  { id: 'marrow.burrow', ...BURROWA, fps: 16, frames: 4, loop: true, light: 0.6, draw: (p, t) => burrowFrame(p, t) },
  { id: 'marrow.rot', ...ROTA, fps: 8, frames: 6, light: 0.4, draw: (p, t) => rotFrame(p, round(t * 8)) },
  { id: 'marrow.heart', ...HEARTA, fps: 12, frames: 6, light: 0.7, draw: (p, t) => heartFrame(p, round(t * 12)) },
  { id: 'marrow.bay', ...BAYA, fps: 8, frames: 8, light: 0.55, draw: (p, t) => bayFrame(p, round(t * 8), false) },
  { id: 'marrow.baycrown', ...BAYA, fps: 8, frames: 10, light: 0.55, draw: (p, t) => bayFrame(p, round(t * 8), true) },
  { id: 'marrow.erupt', ...ERUPTA, fps: 18, frames: 6, light: 0.7, draw: (p, t) => eruptFrame(p, t) },
  { id: 'marrow.bloom', ...BLOOMA, fps: 14, frames: 7, light: 0.7, draw: (p, t) => bloomFrame(p, t) },
];
