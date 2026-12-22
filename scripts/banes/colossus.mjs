// The Bone Colossus's bane (T-165), "The spine goes swimming", written pixel by pixel on PixelFX core: the arches its
// soul-fire marks over the Bonefields (a cord that smoulders, then burns, faint ghost beads flowing along it, sinkholes
// slumping open at both ends), the raw spine of its dead herd that swims through them (a horned skull with a snapping,
// bile-strung jaw, and vertebrae strung on a cord of green fire, lit green from below, rib stubs paddling, sinew
// swinging), the flash and the column of sand and bone it breaches in, the ichor it drips, the bumps it makes running
// under the sand, and the wet stained craters and dull spent vertebrae it leaves.
//
// Bones and the skull are baked at seven angles (the path's slope), two frames each: src/game/combat/banes/colossus.ts
// picks the frame. Lit from the top left in screen space, whatever the angle.
import { Particles, Bits, P, B, Rng, hex, mix, rand, clamp } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, ceil, round, hypot } = Math;

// Bone, dark to bright; the soul-fire; horn; raw sinew from the buried herd; the dark of the Bonefields.
const DK = hex('#1b1713');
const BN = ['#4f4638', '#8c806a', '#c4b89c', '#eee5cf'].map(hex);
const SO = ['#1f6b4a', '#43c487', '#b8f7d2'].map(hex);
const HORN = ['#3a332b', '#6b5d4c'].map(hex);
const SIN = ['#3a1f1a', '#6e3b2c'].map(hex);
const PIT = hex('#0c0a08');
const SOUL_DEEP = hex('#123d2b');
const WHITE_G = hex('#effff5');
/** Bone lit green from below by the fire running through it: the second ring in, then the very edge. */
const UNDER = [mix(BN[1], SO[0], 0.55), mix(BN[0], SO[1], 0.75)];
/** Bile and ichor: the soul-fire gone thick and sour. */
const BILE = [hex('#2f8a52'), hex('#9fe0a0')];

/** Angles the bones and skull are baked at (+ dives), as colossus.ts ANGLES. */
const ANGLES = [-60, -40, -20, 0, 20, 40, 60].map((d) => (d * PI) / 180);
const SPAN = 56;

// ── Painting a rotated shape ──────────────────────────────────────────────────────
// shape(u, v) gives a material for a point in the shape's own frame (u forward, v down, so -v is its back) or 0.
// Materials: 1 bone (shaded by where it meets the air), 2 bright bone, 3 far bone (darker), 4 horn, 5..7 soul-fire dark
// to bright, 8 a dark hole, 9..10 sinew. Each shape gets its own dark outline.
const MAT_SOLID = 8;

function stamp(p, cx, cy, ang, R, shape, mode = 'bone', alpha = 1) {
  const c = cos(ang), s = sin(ang);
  const x0 = floor(cx - R), y0 = floor(cy - R), W = ceil(cx + R) - x0 + 1, H = ceil(cy + R) - y0 + 1;
  const m = new Uint8Array((W + 4) * (H + 4));
  const at = (i, j) => m[(j + 2) * (W + 4) + i + 2];
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const dx = x0 + i + 0.5 - cx, dy = y0 + j + 0.5 - cy;
      const u = dx * c + dy * s, v = -dx * s + dy * c;
      const k = shape(u, v);
      if (k) m[(j + 2) * (W + 4) + i + 2] = k;
    }
  const ghost = mode === 'ghost' || mode === 'hot';
  for (let j = -1; j <= H; j++)
    for (let i = -1; i <= W; i++) {
      const k = at(i, j);
      const x = x0 + i, y = y0 + j;
      if (!k) {
        // the dark rim all round, so it stands off bone-coloured walls and the boss's own bones (not on a ghost)
        if (!ghost && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))) p.px(x, y, DK);
        continue;
      }
      const lit = !at(i - 1, j - 1) || !at(i, j - 1), dark = !at(i + 1, j + 1) || !at(i + 1, j);
      if (ghost) {
        // Spectral: only the rim of the shape, thin and translucent; the body is not there yet.
        const hot = mode === 'hot', edge = !at(i - 1, j) || !at(i + 1, j) || !at(i, j - 1) || !at(i, j + 1);
        if (edge) p.blend(x, y, lit ? (hot ? SO[2] : SO[1]) : dark ? SO[0] : SO[1], alpha);
        continue;
      }
      if (mode === 'spent') {
        p.px(x, y, k >= 5 && k <= 8 ? DK : k >= 9 ? SIN[0] : lit && k !== 3 ? BN[1] : BN[0]);
        continue;
      }
      // a second ring in from the dark edge, for the soul-fire lighting the underside
      const under = !dark && (!at(i + 2, j + 2) || !at(i + 2, j + 1) || !at(i + 1, j + 2));
      p.px(x, y, colour(k, lit, dark, under));
    }
}

function colour(k, lit, dark, under = false) {
  switch (k) {
    case 1: return lit ? BN[2] : dark ? UNDER[1] : under ? UNDER[0] : BN[1];
    case 2: return dark && !lit ? UNDER[1] : BN[3];
    case 3: return lit ? BN[1] : dark ? UNDER[1] : BN[0];
    case 4: return lit ? HORN[1] : dark ? UNDER[0] : HORN[0];
    case 5: return SO[0];
    case 6: return SO[1];
    case 7: return SO[2];
    case 8: return PIT;
    case 9: return SIN[0];
    case 10: return SIN[1];
    case 11: return BILE[0];
    case 12: return BILE[1];
  }
  return DK;
}

/** Distance from (u, v) to the segment a-b, and how far along it (0..1). */
function seg(u, v, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
  const t = clamp(((u - ax) * dx + (v - ay) * dy) / L);
  return [hypot(u - ax - dx * t, v - ay - dy * t), t];
}

// ── A vertebra ────────────────────────────────────────────────────────────────────
// A heavy centrum with wet raw end plates, the neural arch over it with the soul-fire cord burning right through its
// canal, a spine raked back, two rib stubs under it that paddle like a centipede's legs (ph 0 or 1), and a raw strand of
// sinew dangling off the belly that swings with them. ghost: the warning's bead on the cord, only arch and centrum.
function vertebra(ph, ghost = false) {
  const sw = ph ? -2.5 : 3; // the near stub's sweep; the far one goes the other way
  return (u, v) => {
    // the cord through the canal, a band of soul-fire with a bright core, out to the next bone either side
    if (!ghost && abs(v + 3) < 1.5 && abs(u) <= 6.8) return abs(v + 3) < 0.5 ? 7 : 6;
    // neural arch
    if ((u / 3.8) ** 2 + ((v + 3.2) / 3.1) ** 2 <= 1) return 1;
    // centrum
    const cu = abs(u) / 5.6, cv = abs(v - 1.7) / 3.3;
    if (cu ** 4 + cv ** 4 <= 1) {
      if (!ghost && abs(u) > 4.7) return v < 0.6 ? 2 : (floor(v * 2) & 1 ? 10 : 9); // raw, wet end plates
      return 1;
    }
    if (ghost) return 0;
    // the spine, raked back, sharp
    const [ds, ts] = seg(u, v, 0.3, -5, -4.2, -11.5);
    if (ds <= 1.55 - 1.05 * ts) return ts > 0.8 ? 2 : 1;
    // near rib stub: down from the centrum, sweeping, hooked at the end
    const [dn, tn] = seg(u, v, 1.2, 4, 1.2 + sw, 9);
    if (dn <= 1.05 - 0.35 * tn) return tn > 0.85 ? 2 : 1;
    const [dh] = seg(u, v, 1.2 + sw, 9, 1.2 + sw - 2.2 * Math.sign(sw), 10.2);
    if (dh <= 0.6) return 1;
    // far rib stub, darker, out of step
    const [df, tf] = seg(u, v, -1.8, 4, -1.8 - sw * 0.8, 8.4);
    if (df <= 0.95 - 0.3 * tf) return 3;
    // a 2 px strand of raw sinew dangling off the belly, swinging against the stroke, a wet bead at its end
    const tipU = -1.6 + (ph ? 2.6 : -2.2), tipV = 10.5;
    const [dw, tw] = seg(u, v, -1, 4.5, tipU, tipV);
    if (dw <= 1.05 - 0.2 * tw) return tw > 0.75 ? 10 : 9;
    if ((u - tipU) ** 2 + (v - tipV - 0.6) ** 2 <= 1.3) return 10;
    return 0;
  };
}

// ── The skull ─────────────────────────────────────────────────────────────────────
// The horned beast's skull: long snout, a socket with a soul-fire ember, horns swept back and up; the jaw hinges open
// (ph 1) on a maw full of green light and a string of bile, and shuts (ph 0).
function skull(ph) {
  const ja = ph ? 0.46 : 0.12, jc = cos(ja), js = sin(ja);
  const Hu = -2.5, Hv = 1.6;
  return (u, v) => {
    // socket and ember
    if (((u - 1) / 2.1) ** 2 + ((v + 1.4) / 1.7) ** 2 <= 1) return u > 0.6 && u < 2.2 && v > -2.1 && v < -0.7 ? 7 : 8;
    // nostril
    if (abs(u - 10.4) < 0.8 && abs(v + 2.2) < 0.6) return 8;
    // horns: back, then up and forward to a point
    const h1 = seg(u, v, -2.5, -4.2, -9.5, -8.5), h2 = seg(u, v, -9.5, -8.5, -8.6, -14.2), h3 = seg(u, v, -8.6, -14.2, -5.6, -16.6);
    if (h1[0] <= 1.9 - 0.4 * h1[1] || h2[0] <= 1.5 - 0.4 * h2[1]) return 4;
    if (h3[0] <= 1.1 - 0.6 * h3[1]) return h3[1] > 0.7 ? 2 : 4;
    // cranium and snout
    if (((u + 1) / 6.2) ** 2 + ((v + 0.4) / 5) ** 2 <= 1) return 1;
    const top = -3.6 + (u - 2) * 0.14;
    if (u >= 1.5 && u <= 12.6 && v >= top && v <= 0.6) return u > 11.6 ? 2 : 1;
    // upper teeth
    if (u >= 4 && u <= 11.4 && v > 0.6 && v <= 2 && floor(u) % 2 === 0) return 2;
    // the jaw, hinged behind
    const ju = (u - Hu) * jc + (v - Hv) * js, jv = -(u - Hu) * js + (v - Hv) * jc;
    if (ju >= -0.5 && ju <= 13 && jv >= 0 && jv <= 2.6 - ju * 0.09) return ju > 12 ? 2 : 1;
    if (ju >= 6 && ju <= 12.2 && jv > -1.4 && jv < 0 && floor(ju) % 2 === 1) return 2;
    // the maw between: green light, and a 2 px rope of bile stretched across it when it gapes
    if (ph && ju > 2 && ju < 11 && jv < 0 && v > 0.6 && u < 11) return abs(u - 7.4) < 1.05 ? (abs(u - 7.0) < 0.5 ? 12 : 11) : (u < 5 ? 8 : 5);
    // the atlas behind it and the cord on into the train, sinew hanging off the back of the skull
    if (((u + 8) / 2.2) ** 2 + ((v - 0.4) / 2.6) ** 2 <= 1) return 1;
    const [dw, tw] = seg(u, v, -5.2, 3.8, -6.8, 8.2);
    if (dw <= 1.05 - 0.3 * tw) return 9;
    // shut, the bile hangs off the jaw in a 2 px drool, a drop gathering at its end
    if (!ph) {
      const [db, tb] = seg(u, v, 7.5, 3.6, 6.6, 8.8);
      if (db <= 1.05 - 0.15 * tb) return tb > 0.7 ? 12 : 11;
      if ((u - 6.5) ** 2 + (v - 9.4) ** 2 <= 1.4) return 12;
    }
    if (abs(v + 0.6) <= 1.35 && u >= -12.5 && u < -5) return abs(v + 0.6) < 0.5 ? 6 : 5;
    return 0;
  };
}

/** A shape's point (u, v) at angle ang about (cx, cy), in local pixels. */
const turn = (cx, cy, ang, u, v) => [cx + u * cos(ang) - v * sin(ang), cy + u * sin(ang) + v * cos(ang)];

// ── An arch: its warning, burning, and its live marking ──────────────────────────────
function archAnim(id, top, size, origin) {
  // The path over the sand, sampled fine, with its length so far.
  const pts = [];
  for (let i = 0; i <= 560; i++) {
    const x = -SPAN / 2 + (SPAN * i) / 560, u = i / 560;
    pts.push([x, -top * 4 * u * (1 - u)]);
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const LEN = cum[cum.length - 1];
  const along = (d) => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const a = pts[max(0, i - 4)], b = pts[min(pts.length - 1, i + 4)];
    return [pts[i][0], pts[i][1], Math.atan2(b[1] - a[1], b[0] - a[0])];
  };
  // How far each pixel is from the path (px), for the burning band.
  const [W, H] = size, [ox, oy] = origin;
  const dist = new Float32Array(W * H).fill(99);
  for (const [px, py] of pts)
    for (let y = floor(py - 4); y <= ceil(py + 4); y++)
      for (let x = floor(px - 4); x <= ceil(px + 4); x++) {
        const i = (y + oy) * W + x + ox;
        if (x + ox < 0 || y + oy < 0 || x + ox >= W || y + oy >= H) continue;
        dist[i] = min(dist[i], hypot(x + 0.5 - px, y + 0.5 - py));
      }
  return {
    id, size, origin, fps: 8, frames: 8, loop: false, light: 0.6,
    draw(p, t) {
      const f = round(t * 8);
      const live = f >= 6, hot = f >= 3 && f < 6, ph = f % 3;
      // both sinkholes, behind
      for (const side of [-1, 1]) sinkhole(p, side * SPAN / 2, live ? 2 : hot ? 1 : 0, f);
      // the band: a dark rim, soul-fire, a bright core; while live only a dim dashed rim remains, still marking it
      for (let y = -oy; y < H - oy; y++)
        for (let x = -ox; x < W - ox; x++) {
          const d = dist[(y + oy) * W + x + ox];
          if (d > 3.2 || y > -2) continue;
          if (live) {
            if (d <= 1.4) p.px(x, y, (floor((x - y) / 3) + f) % 2 ? SO[1] : SO[0]);
            else if (d <= 2.6) p.px(x, y, DK);
            continue;
          }
          // cold: a dim cord; hot: its core flares pale
          if (d <= (hot ? 0.75 : 0.6)) p.px(x, y, hot ? SO[2] : SO[1]);
          else if (d <= 1.7) p.px(x, y, hot ? SO[1] : SO[0]);
          else if (d <= 2.4) p.px(x, y, hot ? SO[0] : mix(SO[0], DK, 0.4));
          else p.px(x, y, DK);
        }
      if (live) return;
      // ghost beads flowing along it the way the spine will swim, two bones apart: outlines only, faint
      for (let d = ph * 8; d < LEN; d += 24) {
        const [x, y, a] = along(d);
        if (y > -5) continue;
        stamp(p, x, y, a, 8, vertebra(0, true), hot ? 'hot' : 'ghost', hot ? 0.6 : 0.35);
      }
      // light along the cord, only once it burns
      if (hot)
        for (let d = 6; d < LEN; d += 10) {
          const [x, y] = along(d);
          if (y < -4) p.glow(x, y, 4, SO[1], 0.25);
        }
    },
  };
}

/** A sinkhole at x: 0 slumping open with grit pouring in, 1 the same lit hot from below, 2 gaping (live). */
function sinkhole(p, cx, state, f) {
  const rx = state === 2 ? 8.5 : 7, ry = state === 2 ? 3 : 2.5;
  if (state === 2) stain(p, cx, 0.8);
  for (let y = -3; y <= 4; y++)
    for (let x = floor(cx - rx - 2); x <= ceil(cx + rx + 2); x++) {
      const e = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - 0.6) / ry) ** 2;
      const n = rand(x * 7 + y * 13, 5) * 0.25;
      if (e <= 0.45) p.px(x, y, PIT);
      else if (e <= 0.85) p.px(x, y, state ? SOUL_DEEP : DK);
      else if (e <= 1.15 + n) p.px(x, y, y < 0.5 ? BN[0] : DK);
      else if (e <= 1.6 + n && y <= 0) p.px(x, y, mix(BN[0], DK, 0.4)); // the slumped lip
    }
  // the soul-fire glowing up out of it
  p.glow(cx, 0.5, state === 1 ? 9 : 7, SO[1], state === 0 ? 0.35 : 0.6);
  p.px(cx, 0, state ? SO[2] : SO[1]);
  p.px(cx - 1, 1, SO[1]);
  p.px(cx + 1, 1, SO[0]);
  // grit pouring in over the lip
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1, k = ((f + i * 0.5) % 3) / 3;
    const x = cx + side * (rx - 1 - k * 4), y = -2 + k * 3;
    p.px(round(x), round(y), i < 2 ? BN[1] : BN[0]);
  }
  if (state === 1) for (let i = 0; i < 3; i++) p.px(cx - 2 + i * 2, -2 - ((f + i) % 3), i === 1 ? SO[2] : SO[1]);
}

// ── Craters: both holes after the tail has gone down ─────────────────────────────────
/** The wet stain the spine leaves round a hole: dark at its heart going to soul-fire green, a glossy rim of ichor. */
function stain(p, cx, k = 1) {
  const RX = 12, RY = 3.6;
  for (let y = -2; y <= 5; y++)
    for (let x = floor(cx - RX - 2); x <= ceil(cx + RX + 2); x++) {
      const n = (rand(x * 5 + 3, y, 3) - 0.5) * 0.35;
      const e = ((x + 0.5 - cx) / RX) ** 2 + ((y + 0.5 - 1.2) / RY) ** 2 + n;
      if (e > 1.12) continue;
      if (e > 0.9) {
        // the ichor rim: a glossy line along its top edge, dark wet lip along its bottom
        p.px(x, y, y <= 1 ? (rand(x, 41) < 0.22 ? SO[2] : SO[1]) : DK);
        continue;
      }
      p.blend(x, y, mix(DK, SO[0], clamp(e * 1.15)), 0.72 * k + 0.15 * (1 - e));
    }
}

/** A bone splinter standing out of the sand at x, h tall, leaning: lit on its left, outlined dark all round. */
function splinter(p, x, h, lean) {
  for (let j = -1; j <= h; j++) {
    const sx = round(x + lean * min(j, h - 1)), w = j < h - 2 ? 2 : 1;
    for (let i = -1; i <= w; i++) p.px(sx + i, -j, DK);
  }
  for (let j = 0; j < h; j++) {
    const sx = round(x + lean * j), w = j < h - 2 ? 2 : 1;
    p.px(sx, -j, j === h - 1 ? BN[3] : BN[2]);
    if (w > 1) p.px(sx + 1, -j, j < 2 ? UNDER[1] : BN[1]);
  }
}

/** Frames 0 fresh, 1 settled, held; 2..4 the same eaten away in steps, as the sand takes it back. */
function craters(p0, t) {
  const f = round(t * 2.5); // 0..4
  const gone = [0, 0, 0.3, 0.55, 0.8][f];
  const keep = (x, y) => 0.55 * rand(floor(x / 2) + 50, floor(y / 2) + 50, 77) + 0.45 * rand(floor(x), floor(y), 78) >= gone;
  const p = gone ? {
    px: (x, y, c) => keep(x, y) && p0.px(x, y, c),
    blend: (x, y, c, a) => keep(x, y) && p0.blend(x, y, c, a),
    glow: (x, y, r, c, k) => p0.glow(x, y, r, c, k * (1 - gone)),
  } : p0;
  for (const side of [-1, 1]) {
    const cx = side * SPAN / 2;
    stain(p, cx);
    // the pit, slumping shut
    const rx = f ? 5 : 7, ry = f ? 1.8 : 2.6;
    for (let y = -1; y <= 4; y++)
      for (let x = floor(cx - rx - 1); x <= ceil(cx + rx + 1); x++) {
        const e = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - 1) / ry) ** 2;
        if (e <= 0.5) p.px(x, y, f ? DK : PIT);
        else if (e <= 1) p.px(x, y, f ? mix(DK, SO[0], 0.5) : SOUL_DEEP);
        else if (e <= 1.5 && y <= 0) p.px(x, y, BN[0]);
      }
    // bone splinters standing in the rim, toppling as it settles
    for (let i = 0; i < 5; i++) {
      const x = cx + (i - 2) * 4.2 + (rand(i, side) - 0.5) * 2;
      const lean = (i - 2) * 0.22 * (1 + f * 0.5);
      const h = round((5 + rand(i, side, 9) * 4) * (1 - min(f, 2) * 0.18));
      splinter(p, x, h, lean);
    }
    // the green seeping out of it, motes rising
    p.glow(cx, 0, 10, SO[1], 0.5);
    for (let i = 0; i < 4; i++) {
      const y = -5 - ((i * 4 + f * 5) % 12), x = cx + ((i * 7) % 15) - 7;
      p.px(x, y, i % 2 ? SO[1] : SO[2]);
      p.px(x + 1, y, SO[1]);
      p.px(x, y + 1, SO[1]);
      p.px(x + 1, y + 1, SO[0]);
      p.glow(x + 1, y + 1, 4, SO[1], 0.45);
    }
  }
}

// ── Bumps running under the sand ─────────────────────────────────────────────────
function ripple(p, t) {
  const f = round(t * 4) % 2;
  for (let i = 0; i < 3; i++) {
    const cx = -14 + i * 13 + f * 4, h = i === 1 ? 5 : 4, w = i === 1 ? 6 : 5;
    for (let x = -w - 1; x <= w + 1; x++) {
      const top = round(-h * max(0, 1 - (x / (w + 0.5)) ** 2));
      p.px(cx + x, top - 1, DK);
      for (let y = top; y <= 0; y++) p.px(cx + x, y, y === top ? (x < 0 ? BN[1] : BN[0]) : y === top + 1 ? BN[0] : DK);
    }
    // a crack across its top, green light seeping
    for (let j = 0; j < 3; j++) p.px(cx - 1 + j, -h + 1 + (j % 2), j === 1 ? SO[2] : SO[1]);
    p.glow(cx, -h + 1, 5, SO[1], 0.4);
  }
}

// ── A spent vertebra in the aftermath: dull, cold, half sunk, now and then a twitch ─────────
function loose(p0, t) {
  const f = round(t * 6) % 2;
  const p = { px: (x, y, c) => y <= 1 && p0.px(x, y, c) }; // sunk in the sand to here
  stamp(p, 0, f ? -4 : -3, PI / 2 - (f ? 0.42 : 0.12), 12, vertebra(f), 'spent');
}

// ── Ichor dripping off the train: a drop drawing out, falling, splashed on the sand ───────────
function drip(p, t) {
  const f = round(t * 8) % 3;
  if (f === 0) {
    for (let y = -5; y <= -2; y++) p.px(0, y, y < -3 ? BILE[0] : SO[1]);
    p.px(-1, -1, DK); p.px(2, -1, DK); p.px(-1, 0, DK); p.px(2, 0, DK); p.px(0, 1, DK); p.px(1, 1, DK);
    p.px(0, -1, BILE[1]); p.px(1, -1, SO[1]); p.px(0, 0, SO[1]); p.px(1, 0, BILE[0]);
    p.glow(0.5, -0.5, 3, SO[1], 0.4);
  } else if (f === 1) {
    p.px(0, -4, DK); p.px(-1, -3, DK); p.px(1, -3, DK); p.px(-1, -2, DK); p.px(2, -2, DK); p.px(-1, -1, DK); p.px(2, -1, DK); p.px(0, 0, DK); p.px(1, 0, DK);
    p.px(0, -3, SO[1]); p.px(0, -2, BILE[1]); p.px(1, -2, SO[1]); p.px(0, -1, SO[1]); p.px(1, -1, BILE[0]);
    p.glow(0.5, -1.5, 3, SO[1], 0.4);
  } else {
    for (let x = -3; x <= 2; x++) p.px(x, 1, x === -3 || x === 2 ? DK : x === 0 ? SO[2] : BILE[0]);
    for (let x = -2; x <= 1; x++) p.px(x, 2, DK);
    p.px(-3, -1, SO[1]); p.px(2, -2, BILE[1]); p.px(-2, 0, DK); p.px(2, -1, DK);
    p.glow(0, 1, 3, SO[1], 0.35);
  }
}

// ── Sand and bone chips thrown up as the skull breaches ───────────────────────────
/** The column thrown up at the breach, h tall: sand dark at the edges, bone chips in it, green fire up its core. */
function column(p, h, k) {
  for (let y = 0; y > -h; y--) {
    const u = -y / h, w = 3 + 4 * u + (k ? 2 * u * u : 0), wob = round(sin(y * 0.7) * (0.6 + u));
    for (let x = floor(-w) - 1; x <= ceil(w) + 1; x++) {
      const e = abs(x - wob) / w, n = rand(x, y, 31);
      if (e > 1.15 || (u > 0.7 && n < (u - 0.7) * 2.5)) continue;
      const c = e > 0.95 ? DK : e < 0.25 && u < 0.8 ? (n < 0.5 ? SO[1] : SO[2]) : n < 0.1 ? BN[3] : n < 0.35 ? BN[2] : n < 0.8 ? BN[1] : BN[0];
      p.px(x, y, c);
    }
  }
  // chips at its crown, each with a dark edge
  for (let i = 0; i < 6; i++) {
    const x = round((rand(i, 5) - 0.5) * 16), y = -h + round(rand(i, 6) * 8) - 2;
    p.px(x, y, BN[3]); p.px(x + 1, y, BN[2]); p.px(x, y + 1, DK); p.px(x + 1, y + 1, DK);
  }
}

function breach(o) {
  const R = new Rng(o.seed);
  const floor0 = () => 0;
  const ps = new Particles({ rng: R, ground: floor0 });
  const bits = new Bits({ ground: floor0 });
  const DUST = mix(BN[1], BN[0], 0.5);
  // a fan of grit thrown up and forward
  for (let i = 0; i < 46; i++) {
    const a = -PI / 2 + R.range(-0.45, 0.8), sp = R.range(110, 250);
    ps.spawn(P.GRIT, R.range(-4, 4), -1, cos(a) * sp, sin(a) * sp, R.range(0.32, 0.5), R.pick([BN[0], BN[1], BN[1], DK, BN[2], DK]), R.chance(0.5) ? 2 : 1);
  }
  // dust rolling out along the sand and up the column
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1;
    ps.spawn(P.DUST, s * R.range(2, 8), -R.range(1, 4), s * R.range(25, 60), -R.range(4, 14), R.range(0.3, 0.42), DUST, R.range(4, 6.5));
  }
  for (let i = 0; i < 5; i++) ps.spawn(P.DUST, R.range(-3, 5), -R.range(4, 14), R.range(-10, 30), -R.range(40, 80), R.range(0.3, 0.4), DUST, R.range(4, 6));
  // soul-fire wisps torn out with it
  for (let i = 0; i < 5; i++) ps.spawn(P.VAPOUR, R.range(-3, 3), -R.range(3, 8), R.range(-15, 30), -R.range(40, 70), R.range(0.25, 0.38), SO[1], R.range(2.5, 4));
  // chips of bone
  for (let i = 0; i < 8; i++)
    bits.add({ kind: B.CHUNK, x: R.range(-3, 3), y: -2, vx: R.range(-45, 95), vy: -R.range(140, 230), a: R.range(0, 6), va: R.range(-14, 14), s: R.range(1.4, 2.4), g: 1, drag: 0.5, bounce: 0.3, life: 0.6, ramp: ['#1b1713', '#4f4638', '#8c806a', '#c4b89c', '#eee5cf'] });
  let t = 0;
  return {
    update(dt) {
      t += dt;
      ps.update(dt);
      bits.update(dt);
    },
    draw(p) {
      // the hero frames: a white-green flash 40 px across, and a column of sand and bone chips torn up out of the hole
      if (t < 0.12) {
        const k = t < 0.03 ? 0 : 1;
        column(p, k ? 40 : 34, k);
        p.ellipse(0, -5, k ? 16 : 21, k ? 6 : 9, DK);
        p.ellipse(0, -5, k ? 15 : 20, k ? 5 : 8, k ? SO[0] : SO[1]);
        p.ellipse(0, -5, k ? 10 : 15, k ? 3 : 5.5, k ? SO[1] : SO[2]);
        p.ellipse(0, -5, k ? 5 : 9, k ? 1.5 : 3, WHITE_G);
        if (!k)
          for (let i = 0; i < 9; i++) {
            const a = -PI + (i + 0.5) * (PI / 9);
            p.line(cos(a) * 18, -5 + sin(a) * 8, cos(a) * 26, -5 + sin(a) * 15, i % 2 ? SO[1] : SO[2]);
          }
        p.glow(0, -9, k ? 14 : 18, SO[2], k ? 0.5 : 0.85);
      }
      ps.draw(p, 'back');
      bits.draw(p);
      ps.draw(p, 'front');
    },
  };
}

export const ANIMS = [
  {
    id: 'colossus.bone', size: [28, 28], origin: [14, 14], fps: 10, frames: 14, loop: false, light: 0.6,
    draw(p, t) {
      const f = round(t * 10), a = ANGLES[f >> 1];
      stamp(p, 0, 0, a, 13, vertebra(f & 1));
      const [gx, gy] = turn(0, 0, a, 0, -3);
      p.glow(gx, gy, 5, SO[1], 0.5);
    },
  },
  {
    id: 'colossus.skull', size: [40, 40], origin: [20, 20], fps: 10, frames: 14, loop: false, light: 0.6,
    draw(p, t) {
      const f = round(t * 10), a = ANGLES[f >> 1];
      stamp(p, 0, 0, a, 19, skull(f & 1));
      const [ex, ey] = turn(0, 0, a, 1.3, -1.4);
      p.glow(ex, ey, 6, SO[1], 0.7);
      if (f & 1) {
        const [mx, my] = turn(0, 0, a, 7, 2.5);
        p.glow(mx, my, 6, SO[1], 0.5);
      }
    },
  },
  archAnim('colossus.arch-hi', 40, [88, 68], [44, 57]),
  archAnim('colossus.arch-lo', 18, [88, 46], [44, 35]),
  { id: 'colossus.craters', size: [94, 32], origin: [47, 22], fps: 2.5, frames: 5, loop: false, light: 0.5, draw: craters },
  { id: 'colossus.breach', size: [80, 60], origin: [34, 50], fps: 16, frames: 6, loop: false, light: 0.6, seed: 9, create: breach },
  { id: 'colossus.ripple', size: [52, 14], origin: [24, 9], fps: 4, frames: 2, loop: true, light: 0.5, draw: ripple },
  { id: 'colossus.loose', size: [28, 22], origin: [14, 17], fps: 6, frames: 2, loop: true, light: 0.5, draw: loose },
  { id: 'colossus.drip', size: [6, 8], origin: [3, 5], fps: 8, frames: 3, loop: false, light: 0.5, draw: drip },
];

