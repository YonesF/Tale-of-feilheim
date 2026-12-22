// The Thousand-Legged King's bane (T-165), "They still keep step", written frame by frame on PixelFX core. His legs, cut
// off and strung on sinew, still know the drill: they fall in over the wanderer as a regiment in ranks, hang twitching out
// of step, then march down out of the air a rank at a time, every claw stamping into the sand in unison, and fall out limp
// when their turn is done, the two inner legs splaying as they go, dead claws skidding through the gap between the
// files at ankle height and crossing there, wet; then twitching in time until they sink. Here: one severed leg, hanging on its thread (twitching, its
// hurting claw rimmed in his orange, white-hot before the first stamp); its smear as it snaps down a tier or across a
// half-pace; the stamp (claw biting the sand, a fan of grit, ichor squirting from the torn stump) and the planted leg
// quivering; the thread snapping and the leg buckling flat; the limp remains in their spreading ichor, twitching, sinking
// and leaving a wet stain; the drag (the inner pair splaying, claws skidding into the gap, crossing, lying there); and
// the drill ground marked on the sand beneath them.
//
// Every leg is the same leg, in his own colours: plates the red-brown of his hood (PLATE), the joints and membrane of his
// limbs (LIMB), a hooked claw of his beak's bone (CLAW), and where it was torn off him the raw red of his stitched belly
// (RAW), black ichor, pale sinew. The kit's orange marks only what hurts.
import { hex, mix, rand, noise2, clamp, lerp, ease } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, round, sqrt, hypot, floor } = Math;

const INK = hex('#120a0c');
const PLATE = ['#130812', '#2a1120', '#471a26', '#6c2a2a', '#954132', '#c8744c'].map(hex);
const LIMB = ['#140912', '#351a2c', '#64323b', '#985546', '#c47f5e', '#ecb98c'].map(hex);
const CLAW = ['#1f1517', '#46322a', '#775a41', '#a6855c', '#cfb485', '#f2e4ba'].map(hex);
const RAW = ['#16060b', '#3a0d18', '#6e1826', '#a62d35', '#dc5c50', '#ffb096'].map(hex);
const ICHOR = ['#07040a', '#150b0f', '#28160f', '#46301a', '#8a6a3a'].map(hex);
const SINEW = ['#3b2a26', '#7a6650', '#b8a27a', '#d8c49a', '#fff0d0'].map(hex);
const SAND = ['#3a2a20', '#6b5340', '#a08569', '#cdb68c', '#e9d9b0'].map(hex);
const KIT = hex('#ff7a2a');
const KIT_D = hex('#b8400f');
const HOT = hex('#ffb35a');
const WHITE = hex('#fff0d0');
const SPENT = hex('#2a1a1c');
const COOL = hex('#221e2e');

const frameOf = (t, fps) => round(t * fps);

// ── The leg ─────────────────────────────────────────────────────────────────────
// Joints from the claw tip (0) up to the torn stump (last), each [x, y, r]. Segments: claw tip-mid, claw mid-base (bone),
// tarsus (membrane and plate), tibia and femur (plated). Lit from the upper left, a dark outline all round.
const KINDS = ['claw', 'claw', 'tarsus', 'tibia', 'femur'];

/** The leg hanging on its thread, its claw tip at (0, 0). tw: twitch 0..3; kx: knee forward; curl: claw hook. */
function hangPose(tw = 0, extra = {}) {
  const kx = [0, 1.6, -1.2, 0.6][tw] + (extra.kx ?? 0), curl = [0, 1, 0.4, -0.6][tw] + (extra.curl ?? 0), dy = extra.dy ?? 0;
  return [
    [2.6 + curl * 0.6, 0, 0.6],
    [2.4 + curl * 0.3, -6, 2.3],
    [-1.4, -12, 3.5],
    [-2.6, -23, 4.1],
    [4.5 + kx, -41 + dy * 0.5, 4.7],
    [-1 + kx * 0.3, -59 + dy, 5.6],
  ];
}

/** The leg planted, its claw bitten into the sand at (0, 0). sq: squash on the stamp; kn: knee kicked forward. */
function plantPose(sq = 0, kn = 0) {
  return [
    [2.2, 2, 0.7],
    [2.6, -4, 2.5],
    [-1.6, -10, 3.7],
    [-3.4, -21 + sq * 0.4, 4.3],
    [6.5 + kn, -38 + sq, 4.8],
    [0.5 + kn * 0.4, -56 + sq * 1.8, 5.6],
  ];
}

/** The leg lying limp on the sand, fallen backward, its claw at (0, 0). cu: curl of a twitch. */
function lyingPose(cu = 0) {
  return [
    [3 - cu * 1.5, -3 - cu * 3, 0.6],
    [-0.5 - cu, -5 - cu * 1.5, 2.2],
    [-6, -4.5 - cu * 0.5, 3.2],
    [-17, -5, 3.9],
    [-31, -9 - cu * 2.2, 4.4],
    [-51, -5.5, 5.2],
  ];
}

/** A dead leg sprawled on its side with its knee up, its tarsus flat on the sand and its claw hooked down into it at
 * (0, 0): how the drag leaves the inner pair. cu: a twitch (the knee jerks up, the claw curls). */
function dragPose(cu = 0) {
  return [
    [3.5 - cu * 0.8, -0.5 - cu * 1.5, 0.7],
    [1.5 - cu * 0.5, -5 - cu, 2.4],
    [-4.5, -4.6, 3.2],
    [-14, -5.2, 3.7],
    [-26, -16 - cu * 3, 4.4],
    [-43, -6.5, 5.3],
  ];
}

const rot = (J, th) => J.map(([x, y, r]) => [x * cos(th) - y * sin(th), x * sin(th) + y * cos(th), r]);
const blendPose = (A, B, w) => A.map((a, i) => [lerp(a[0], B[i][0], w), lerp(a[1], B[i][1], w), lerp(a[2], B[i][2], w)]);

/** A plated segment's girth along it (0 at its distal joint): pinched at the joint's membrane, a lip, then the plate
 * swelling to a flared rim that overlaps the next joint up. */
const prof = (u) => (u < 0.1 ? 0.62 + u * 2.2 : u < 0.2 ? 0.84 + (u - 0.1) * 1.6 : u < 0.8 ? 1 + (u - 0.2) * 0.12 : 1.07 + (u - 0.8) * 0.3);

const LV = (() => {
  const l = [-0.55, -0.62, 0.56], n = hypot(...l);
  return l.map((v) => v / n);
})();

/**
 * Draws a leg from its joints. o: rim 0..1 (its lower part, below y = rimY, edged in the kit's orange: what hurts), hot 0..1
 * (that part heating to white), spent (fallen: dull and dark), clip (nothing below this y: sunk into the sand), seed.
 */
function limb(p, J, o = {}) {
  const rim = o.rim ?? 0, rimY = o.rimY ?? -22, hot = o.hot ?? 0, spent = o.spent ?? 0, clip = o.clip ?? 99, seed = o.seed ?? 1;
  // fade: its upper half sinks toward the dark (the claw is what matters); far: a rank hanging out of reach, dull and cool
  const fade = o.fade ?? 0, far = o.far ?? 0, backRim = o.backRim ?? !spent;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y, r] of J) {
    x0 = min(x0, x - r - 2); x1 = max(x1, x + r + 2); y0 = min(y0, y - r - 2); y1 = max(y1, y + r + 2);
  }
  const segs = [];
  for (let i = 0; i < J.length - 1; i++) {
    const [ax, ay, ra] = J[i], [bx, by, rb] = J[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, L = sqrt(L2);
    segs.push({ ax, ay, ra, rb, dx, dy, L2, nx: -dy / L, ny: dx / L, kind: KINDS[i] });
  }
  p.shade(x0, y0, x1, y1, (x, y) => {
    if (y >= clip) return;
    let bs = null, bd = -1e9, bu = 0, br = 1, bdist = 0, bside = 0;
    for (let k = 0; k < segs.length; k++) {
      const g = segs[k];
      const u = clamp(((x - g.ax) * g.dx + (y - g.ay) * g.dy) / g.L2);
      const px = g.ax + g.dx * u, py = g.ay + g.dy * u, r = max(0.6, (g.ra + (g.rb - g.ra) * u) * (g.kind === 'claw' ? 1 : prof(u)));
      const d = hypot(x - px, y - py), depth = 1 - d / r;
      if (depth > bd) { bd = depth; bs = g; bu = u; br = r; bdist = d; bside = ((x - px) * g.nx + (y - py) * g.ny) / r; }
    }
    const s = bs, u = bu, r = br, d = bdist;
    if (d > r + 1) return;
    const low = o.rimIn ? o.rimIn(x, y) : y > rimY;
    if (d > r) return spent ? INK : low && rim > 0.5 ? (hot > 0.6 ? KIT : INK) : INK;
    // the outermost pixel of what hurts: his orange
    if (low && rim > 0.5 && d > r - 1.05) return hot > 0.6 ? WHITE : KIT;
    const sd = clamp(bside, -1, 1), nz = sqrt(max(0, 1 - sd * sd));
    const lum = s.nx * sd * LV[0] + s.ny * sd * LV[1] + nz * LV[2];
    // a pale sinew back-rim on the shadow side of the plates: it lifts the leg off his red-brown body behind it
    if (backRim && s.kind !== 'claw' && d > r - 1.05 && lum < -0.05) {
      const bc = far ? mix(SINEW[1], COOL, 0.45) : SINEW[1];
      return fade && y < -30 ? mix(bc, SPENT, clamp((-30 - y) / 30) * fade * 0.8) : bc;
    }
    let i = lum > 0.8 ? 5 : lum > 0.5 ? 4 : lum > 0.18 ? 3 : lum > -0.15 ? 2 : 1;
    let ramp = s.kind === 'claw' ? CLAW : s.kind === 'tarsus' ? LIMB : PLATE;
    const lit = lum > 0.3;
    if (s.kind !== 'claw') {
      // a joint's membrane at the distal end of each segment (soft, darker), then the plate's lip over it, caught by
      // the light on its lit side only
      if (u < 0.13) { ramp = LIMB; i = max(1, i - 1); }
      else if (u < 0.19 && lit) i = min(5, i + 1);
      else if (u < 0.19) i = max(1, i - 1);
      // the femur and tibia in two plates: a dark crease, then a lip
      if (s.kind !== 'tarsus' && u > 0.52 && u < 0.57) i = max(0, i - 2);
      else if (s.kind !== 'tarsus' && u >= 0.57 && u < 0.62 && lit) i = min(5, i + 1);
      // calcified: a few broad dull patches on the plates
      if (i >= 3 && noise2(x * 0.18 + seed * 7.1, y * 0.18, 11) > 0.55) i -= 1;
    } else if (u < 0.35 && s === segs[0]) i = max(1, i - 2); // the claw darkens to its point
    if (spent) i = max(0, i - 1 - (spent > 1 ? 1 : 0));
    let c = ramp[i];
    if (spent) c = mix(c, SPENT, 0.35);
    if (far) c = mix(c, COOL, 0.22);
    if (fade && y < -30) c = mix(c, SPENT, clamp((-30 - y) / 30) * fade);
    if (low && hot > 0) {
      const w = clamp((y - rimY) / -rimY) * hot;
      c = mix(c, s.kind === 'claw' ? WHITE : HOT, w * (s.kind === 'claw' ? 1 : 0.75));
    }
    return c;
  });
  return segs;
}

/** A point along segment k of a leg at u (0 at its distal joint), pushed out sideways by side (px, + toward its front). */
function along(J, k, u, side = 0) {
  const [ax, ay] = J[k], [bx, by] = J[k + 1], L = hypot(bx - ax, by - ay) || 1;
  return [lerp(ax, bx, u) + (-(by - ay) / L) * side, lerp(ay, by, u) + ((bx - ax) / L) * side];
}

/** The details that make it his: spines on the tibia, hairline cracks in the plates. */
function details(p, J, o = {}) {
  const clip = o.clip ?? 99, spent = o.spent ?? 0;
  const at = (x, y, c) => { if (y < clip) p.px(x, y, c); };
  // three backward spines down the tibia (segment 3), dark with a pale point
  for (const u of [0.3, 0.55, 0.8]) {
    const [x, y] = along(J, 3, u, -lerp(J[3][2], J[4][2], u) * prof(u) + 0.6);
    const [ax, ay] = J[3], [bx, by] = J[4], L = hypot(bx - ax, by - ay) || 1, tx = -(by - ay) / L, ty = (bx - ax) / L;
    at(x - tx * 0.5, y - ty * 0.5, INK);
    at(x - tx * 1.2 - (bx - ax) / L * 0.8, y - ty * 1.2 - (by - ay) / L * 0.8, INK);
    at(x - tx * 2.2 - (bx - ax) / L * 1.8, y - ty * 2.2 - (by - ay) / L * 1.8, spent ? CLAW[1] : CLAW[4]);
  }
  // hairline fractures across the femur's plate and the tibia's
  for (const [k, pts] of [[4, [[0.25, -0.5], [0.33, 0.0], [0.4, -0.2], [0.47, 0.45]]], [3, [[0.62, 0.3], [0.7, -0.1], [0.78, 0.25]]]]) {
    for (let i = 0; i < pts.length; i++) {
      const r = lerp(J[k][2], J[k + 1][2], pts[i][0]);
      const [x, y] = along(J, k, pts[i][0], pts[i][1] * r);
      at(x, y, PLATE[0]);
    }
  }
}

/** The torn stump at the top of a leg: raw red flesh, plate shards, a tendon nub, tendons dangling, ichor. */
function stump(p, J, o = {}) {
  const n = J.length - 1, [sx, sy, r] = J[n], [kx, ky] = J[n - 1], L = hypot(sx - kx, sy - ky) || 1;
  const ux = (sx - kx) / L, uy = (sy - ky) / L, vx = -uy, vy = ux; // up the leg, across it
  const sway = o.sway ?? 0, clip = o.clip ?? 99, spent = o.spent ?? 0, seed = o.seed ?? 1;
  const at = (x, y, c) => { if (y < clip) p.px(x, y, c); };
  // the cross-section of the torn end: a ragged cap of raw flesh
  p.shade(sx - r - 3, sy - r - 3, sx + r + 3, sy + r + 3, (x, y) => {
    if (y >= clip) return;
    const a = (x - sx) * ux + (y - sy) * uy, b = (x - sx) * vx + (y - sy) * vy;
    const rag = 1.1 + rand(round(b * 1.3), 3, seed) * 1.6;
    if (abs(b) > r + 0.6 || a < -1.2 || a > rag) return;
    const e = abs(b) / (r + 0.6);
    if (a > rag - 1 || e > 0.86) return INK;
    if (spent) return e < 0.35 ? RAW[2] : RAW[1];
    return e < 0.25 ? RAW[5] : e < 0.55 ? RAW[4] : RAW[3];
  });
  // shards of plate jutting past the tear
  for (const [b, h] of [[-r + 0.5, 3.2], [r - 1.5, 2.2]]) {
    for (let k = 0; k <= h; k++) at(sx + vx * (b + k * 0.3) + ux * (1 + k), sy + vy * (b + k * 0.3) + uy * (1 + k), k === round(h) ? PLATE[4] : PLATE[1]);
  }
  // the tendon nub in the middle, pale
  at(sx + ux * 1.5, sy + uy * 1.5, spent ? SINEW[1] : SINEW[3]);
  at(sx + ux * 2.5 + vx * 0.5, sy + uy * 2.5 + vy * 0.5, spent ? SINEW[0] : SINEW[2]);
  // tendons dangling from the tear down past the femur, swaying
  if (!o.noTendons)
    for (const [b, len, ph] of [[-r + 1, 9, 0], [r - 0.5, 6, 1.7], [0.5, 12, 3.1]]) {
      let px = sx + vx * b, py = sy + vy * b;
      for (let k = 1; k <= len; k++) {
        const w = k / len;
        const nx = px + sin(ph + sway * 1.3 + w * 2) * 0.6 * w + (o.limp ? -0.6 : 0), ny = py + (o.limp ? 0.2 : 1);
        at(nx, ny, k === len ? RAW[2] : (k + round(ph)) % 3 ? SINEW[2] : SINEW[1]);
        px = nx; py = ny;
      }
      at(px, py + 1, INK);
    }
}

/** The sinew it hangs on, from its stump up to (top). sway moves the top; a = alpha at its top end. */
function thread(p, J, top, sway = 0, fadeFrom = 0.55) {
  const [sx, sy] = J[J.length - 1];
  const x1 = sx + sway, n = max(1, round(sy - top));
  for (let k = 0; k <= n; k++) {
    const w = k / n, x = lerp(sx, x1, w) + sin(w * PI) * sway * 0.4, y = sy - k;
    const a = w < fadeFrom ? 1 : 1 - (w - fadeFrom) / (1 - fadeFrom);
    if (a >= 0.999) { p.px(x + 1, y, INK); p.px(x, y, k % 6 === 0 ? SINEW[2] : SINEW[3]); }
    else { p.blend(x + 1, y, INK, a * 0.8); p.blend(x, y, SINEW[3], a); }
  }
  // the knot where it is sewn through the flesh
  p.px(sx, sy - 1, SINEW[4]);
  p.px(sx - 1, sy, SINEW[2]);
  p.px(sx + 1, sy, SINEW[2]);
}

/** A translucent line, fading in toward its end (speed lines). */
function bline(p, x0, y0, x1, y1, c) {
  const n = max(1, round(hypot(x1 - x0, y1 - y0)));
  for (let k = 0; k <= n; k++) p.blend(lerp(x0, x1, k / n), lerp(y0, y1, k / n), c, 0.12 + 0.45 * (k / n));
}

/** A drop of ichor: a dark bead with a wet glint, stretched along its fall. */
function drop(p, x, y, s = 1, stretch = 0) {
  for (let k = 0; k <= stretch; k++) p.px(x, y - k, ICHOR[1]);
  p.px(x, y, ICHOR[0]);
  if (s > 1) { p.px(x + 1, y, ICHOR[1]); p.px(x, y + 1, ICHOR[0]); p.px(x + 1, y + 1, ICHOR[0]); }
  p.px(x, y - (s > 1 ? 0 : 0), ICHOR[0]);
  p.px(x - (s > 1 ? 0 : 0), y - stretch - 1, ICHOR[3]);
}

// ── 1. Hanging ───────────────────────────────────────────────────────────────────
// Frames 0-3: twitching out of step on its thread, a drip of ichor gathering and falling from the stump. 4-7: the same,
// its lower 22 px (the part that hurts when it hangs at head height) rimmed in orange. 8: its claw white-hot. 9-12: the
// twitches again, hanging high out of reach: dull, darker and cooler, so the ranks that can hurt stand out in front of him.
const HANG_TOP = -116;
function drawHang(p, f) {
  const far = f >= 9, tw = far ? f - 9 : f % 4, rimmed = f >= 4 && f <= 8, white = f === 8;
  const J = hangPose(white ? 0 : tw, white ? { curl: 1.2 } : {});
  const sway = [0, 1, -1, 0.5][white ? 0 : tw];
  thread(p, J, HANG_TOP, sway * 2, far ? 0.3 : 0.55);
  if (white) {
    p.glow(1, -6, 11, KIT, 0.75);
    p.glow(2, -3, 5, WHITE, 0.7);
  } else if (rimmed) p.glow(0.5, -9, 9, KIT, 0.38);
  limb(p, J, { rim: rimmed ? 1 : 0, hot: white ? 1 : rimmed ? 0.25 : 0, seed: 3, fade: far ? 0.3 : 0.28, far: far ? 1 : 0, spent: far ? 1 : 0, backRim: true });
  details(p, J, { spent: far ? 1 : 0 });
  stump(p, J, { sway, seed: 5, spent: far });
  // a drip gathering on the stump's lip, letting go, falling past the knee
  const [sx, sy, r] = J[J.length - 1];
  const ph = white ? 0 : tw;
  if (ph === 0) drop(p, sx - r + 0.5, sy + 2, 1, 0);
  if (ph === 1) drop(p, sx - r + 0.5, sy + 3, 1, 1);
  if (ph === 2) drop(p, sx - r - 0.5, sy + 12, 1, 2);
  if (ph === 3) drop(p, sx - r - 1.5, sy + 27, 1, 3);
  if (white) {
    // white-hot: a hot star on the claw's point
    p.px(2.6, 0, WHITE);
    p.px(3.6, 0, HOT);
    p.px(1.6, 0, HOT);
    p.px(2.6, 1, HOT);
  }
}

// ── 2. The snap (smears) ──────────────────────────────────────────────────────────
// Down a tier: the leg with its ghosts above, stretched by the drop; across a half-pace: its ghosts behind it.
function drawSmear(p, way, dir = 1) {
  const J = hangPose(0, { kx: way === 'down' ? -1.5 : -3 * dir, curl: 1 });
  const ghosts = way === 'down' ? [[0, -16, 0.22], [0, -9, 0.4]] : [[-10 * dir, 2, 0.3]];
  for (const [gx, gy, a] of ghosts) {
    // a ghost of the leg: its outline smeared in his plates' dark red, translucent
    const G = J.map(([x, y, r]) => [x + gx, y + gy, r + 0.6]);
    for (let i = 0; i < G.length - 1; i++) {
      const [ax, ay, ra] = G[i], [bx, by, rb] = G[i + 1];
      const steps = max(1, round(hypot(bx - ax, by - ay)));
      for (let k = 0; k <= steps; k++) {
        const w = k / steps, x = lerp(ax, bx, w), y = lerp(ay, by, w), r = lerp(ra, rb, w);
        for (let s = -r; s <= r; s += 1) p.blend(x + s, y, s < -r + 1 || s > r - 1 ? PLATE[1] : PLATE[3], a);
      }
    }
  }
  // speed lines along the move
  if (way === 'down') {
    for (const [x, y0, l] of [[-6, -70, 16], [8, -60, 12], [-2, -40, 10], [5, -24, 9]]) bline(p, x, y0, x, y0 + l, SINEW[2]);
  } else {
    for (const [y, x0, l] of [[-30, -20, 12], [-6, -16, 9]]) bline(p, x0 * dir, y, (x0 + l) * dir, y, SINEW[2]);
  }
  thread(p, J, HANG_TOP, way === 'down' ? 0 : -4 * dir);
  limb(p, J, { seed: 3, fade: 0.28 });
  details(p, J);
  stump(p, J, { sway: way === 'down' ? -1 : 2, seed: 5 });
}

// ── 3. The stamp, and planted ────────────────────────────────────────────────────
// 0: the hero frame: the claw bites the sand white-hot, the leg squashed by the blow, grit and ichor bursting. 1-2: the
// fan of grit spreads and falls, ichor arcs out of the stump, dust swells. 3-4: planted, quivering, its claw edged hot.
const GRIT = Array.from({ length: 30 }, (_, i) => {
  const side = i % 2 ? 1 : -1, a = (0.12 + rand(i, 1, 41) * 0.95) * (PI / 2);
  const sp = 150 + rand(i, 2, 41) * 190;
  return { vx: side * cos(a) * sp, vy: -sin(a) * sp * 0.9, dark: rand(i, 3, 41) < 0.3, big: rand(i, 4, 41) < 0.25, y0: -rand(i, 5, 41) * 3 };
});
const SQUIRT = Array.from({ length: 12 }, (_, i) => ({ vx: (rand(i, 6, 43) - 0.4) * 150, vy: -90 - rand(i, 7, 43) * 120, s: rand(i, 8, 43) < 0.4 ? 2 : 1, d: rand(i, 9, 43) * 0.03 }));
function ballistic(v, t, g = 520, drag = 2.2) {
  const k = (1 - Math.exp(-drag * t)) / drag;
  return [v.vx * k, (v.y0 ?? 0) + v.vy * k + 0.5 * g * t * t];
}
function drawPlant(p, f) {
  const t = [0.012, 0.05, 0.1, 0, 0][f];
  const hero = f === 0, burst = f <= 2, quiver = f >= 3;
  const J = plantPose(hero ? 3 : f === 1 ? 1.5 : 0, hero ? 2 : f === 1 ? 1 : f === 4 ? 0.8 : 0);
  if (quiver) { J[4][0] += f === 3 ? -0.6 : 0.6; J[5][0] += f === 3 ? 0.4 : -0.4; }
  thread(p, J, HANG_TOP, quiver ? (f === 3 ? -1 : 1) : 0, 0.5);
  // dust: a soft swell of sand at the bite (behind)
  if (f >= 1 && f <= 2) {
    const s = f === 1 ? 0.6 : 1;
    p.disc(-6 * s, -3 - 2 * s, 4 + 3 * s, SAND[2], (d) => (0.55 - d * 0.4) * (f === 2 ? 0.75 : 1));
    p.disc(7 * s, -2 - 2 * s, 3.5 + 3 * s, SAND[3], (d) => (0.5 - d * 0.4) * (f === 2 ? 0.75 : 1));
  }
  // the churned crater: a crescent of torn sand round the claw with a dark wet rim
  // (as wide as the stamp's wound, FOOT_W 20: the claw splays and the sand it churns hurts)
  p.shade(-12, -4, 12, 3, (x, y) => {
    const e = hypot(x / 11, (y + 0.5) / (hero ? 3.2 : 2.8));
    if (e > 1) return;
    if (e > 0.78) return y < -0.5 ? SAND[1] : INK;
    if (y > 0.5) return e < 0.45 ? ICHOR[1] : SAND[0];
    return e < 0.4 ? ICHOR[2] : rand(round(x), round(y), 9) < 0.4 ? SAND[2] : SAND[3];
  });
  // the shock of the stamp, a flat ring racing out over the sand
  if (burst) {
    const [rx, ry, c, w] = [[7, 2.2, WHITE, 1.6], [15, 3.4, KIT, 1.4], [21, 4, KIT_D, 1.1]][f];
    p.shade(-rx - 2, -ry - 2, rx + 2, ry + 2, (x, y) => {
      const e = hypot(x / rx, y / ry);
      if (abs(e - 1) * min(rx, ry * 3) > w) return;
      if (y < 0 && abs(x) < 6) return; // behind the leg: its own pixels will cover it
      return y > 0 ? c : mix(c, INK, 0.35);
    });
  }
  // light: white on the stamp, then the claw kept hot (it hurts)
  if (hero) { p.glow(2, -7, 14, WHITE, 0.7); p.glow(2, -4, 6, WHITE, 0.9); }
  else p.glow(2, -6, 9, KIT, f === 1 ? 0.7 : 0.45);
  limb(p, J, { rim: 1, rimY: -24, hot: hero ? 1 : f === 1 ? 0.75 : quiver ? 0.35 : 0.5, seed: 3, fade: 0.28 });
  details(p, J);
  stump(p, J, { sway: f, seed: 5 });
  // the claw's lip, above the crater, rimmed white on the blow
  if (hero) {
    // the hero star where it bit
    for (let k = -5; k <= 5; k++) p.dot(2 + k, -1, WHITE, 1 - abs(k) / 6);
    for (let k = -3; k <= 3; k++) p.dot(2, -1 + k, WHITE, 1 - abs(k) / 4);
  }
  if (burst) {
    // grit thrown out in a fan, streaked by its speed
    for (const g of GRIT) {
      const [x, y] = ballistic(g, t, 700, 3);
      const [x2, y2] = ballistic(g, max(0, t - 0.022), 700, 3);
      if (y > 2 || abs(x) > 25 || abs(x2) > 25) continue;
      const head = hero ? SAND[4] : g.dark ? SAND[1] : SAND[3];
      p.line(x2, y2, x, y, g.dark ? SAND[0] : SAND[2]);
      p.px(x, y, head);
      if (g.big) p.px(x + 1, y, g.dark ? SAND[0] : SAND[2]);
    }
    // ichor squirting out of the torn stump
    const [sx, sy] = J[J.length - 1];
    for (const s of SQUIRT) {
      const tt = max(0, t - s.d);
      const [x, y] = ballistic({ vx: s.vx, vy: s.vy }, tt, 600, 2);
      if (abs(sx + x) < 25 && sy - 2 + y > -115) drop(p, sx + x, sy - 2 + y, s.s, tt > 0.02 ? 1 : 0);
    }
  } else {
    // a slow drip down the femur while it stands
    const [sx, sy, r] = J[J.length - 1];
    drop(p, sx - r + 0.5, sy + (f === 3 ? 4 : 7), 1, f === 3 ? 1 : 2);
  }
}

// ── 4. Falling out ────────────────────────────────────────────────────────────────
// 0: its thread snaps and recoils, the leg sags, the stump spurts. 1-2: it buckles at the joints and topples backward.
// 3: it slaps flat on the sand, a puff of grit, a splash of ichor. 4: it curls. 5: it lies limp, already dull.
const FALL = [
  { th: -0.1, w: 0, kn: 3, sq: 4 },
  { th: -0.5, w: 0.15, kn: 6, sq: 6 },
  { th: -1.05, w: 0.45, kn: 7, sq: 4 },
  { th: -1.5, w: 0.85, kn: 2, sq: 0, cu: 0.4 },
  { th: -1.57, w: 1, cu: 1.2 },
  { th: -1.57, w: 1, cu: 0.2 },
];
function drawFallout(p, f) {
  const F = FALL[f];
  const A = rot(plantPose(F.sq ?? 0, F.kn ?? 0), F.th);
  const J = blendPose(A, lyingPose(F.cu ?? 0), F.w);
  // the snapped thread, whipping up and away, frayed
  if (f <= 2) {
    const [sx, sy] = J[J.length - 1];
    const top = sy - 24 - f * 14, len = 26 - f * 6, bx = sx + 2 + f * 5;
    for (let k = 0; k < len; k++) {
      const y = top - k, x = bx + sin(k * 0.35 + f) * (1 + f) + k * 0.12;
      const a = 1 - k / len;
      p.blend(x + 1, y, INK, a * 0.8);
      p.blend(x, y, SINEW[3], a);
    }
    // the frayed end
    for (const [dx, dy] of [[-1, 1], [1, 2], [0, 2], [2, 1]]) p.px(bx + dx, top + dy, SINEW[2]);
  }
  if (f === 3) {
    p.disc(-26, -4, 9, SAND[2], (d) => 0.45 - d * 0.35);
    p.disc(-44, -3, 7, SAND[3], (d) => 0.4 - d * 0.3);
  }
  // the pool starting under it
  if (f >= 3) {
    const w = f === 3 ? 14 : f === 4 ? 22 : 28;
    p.shade(-30 - w, -2, -24 + w, 2, (x, y) => {
      const e = hypot((x + 27) / w, (y - 0.5) / 2.2);
      if (e > 1) return;
      return e > 0.85 ? ICHOR[1] : rand(round(x), round(y), 4) < 0.1 ? ICHOR[4] : ICHOR[0];
    });
  }
  limb(p, J, { spent: f >= 4 ? 2 : 1, seed: 3 });
  details(p, J, { spent: 1 });
  stump(p, J, { seed: 5, spent: f >= 4, limp: f >= 2, sway: f });
  // ichor spurting from the stump as it goes
  const [sx, sy] = J[J.length - 1];
  if (f <= 3) {
    const t = 0.03 + f * 0.08;
    for (let i = 0; i < 6; i++) {
      const v = { vx: -30 - rand(i, 1, 77) * 60 + f * 10, vy: -50 - rand(i, 2, 77) * 60 };
      const [x, y] = ballistic(v, t, 600, 1.2);
      if (sy + y < 1) drop(p, sx + x, sy + y, i % 3 ? 1 : 2, 1);
    }
  }
  if (f === 3 || f === 4) {
    // the splash where it slapped down
    for (const [dx, dy] of [[-8, -3], [-3, -5], [4, -4], [-12, -2], [8, -2]]) p.px(sx + dx, min(0, sy + dy + (f === 4 ? 2 : 0)), f === 4 ? ICHOR[1] : ICHOR[0]);
  }
}

// ── 5. The remains ────────────────────────────────────────────────────────────────
// Lying limp on the sand in its spreading ichor. 0/1: rest and a strong twitch, a small pool; 2/3: rest and a weak twitch,
// a wider pool; 4: still, the pool at its widest; 5-6: sinking into the sand; 7: only a wet stain left.
function drawRemains(p, f) {
  const cu = f === 1 ? 1.4 : f === 3 ? 0.6 : 0.2;
  const sink = f === 5 ? 4 : f === 6 ? 8 : f === 7 ? 99 : 0;
  const pool = f <= 1 ? 20 : f <= 3 ? 27 : 32;
  // the pool: black ichor soaking into the sand, a dark ragged rim, a wet sheen on top
  p.shade(-30 - pool - 3, -3, -24 + pool + 3, 3, (x, y) => {
    const rag = 1 + noise2(x * 0.3, 0, 7) * 0.12;
    const e = hypot((x + 27) / (pool * rag), (y - 0.5) / 3.2);
    if (e > 1) return;
    if (f === 7) return e > 0.8 ? ICHOR[2] : ICHOR[1];
    // a dark ragged rim, the black of it, and a wet sheen along its far edge
    if (e > 0.86) return y < 0 ? ICHOR[3] : ICHOR[2];
    // the wet of it: a sheen of light caught along its near surface, in broken streaks
    if (y < 0 && e > 0.45 && noise2(x * 0.5, 3, 13) > 0.5) return ICHOR[4];
    if (y <= 0 && rand(round(x), round(y), 17) < 0.06) return ICHOR[3];
    return ICHOR[0];
  });
  if (f === 7) return;
  const J = lyingPose(cu).map(([x, y, r]) => [x, y + sink, r]);
  limb(p, J, { spent: f >= 5 ? 2 : 1, seed: 3, clip: 1 });
  details(p, J, { spent: 1, clip: 1 });
  stump(p, J, { seed: 5, spent: true, limp: true, clip: 1, noTendons: sink > 0 });
  // still wet: ichor glistening along the top of the plates, and a glint of raw meat in the stump
  const wet = (x, y, c) => { if (y < 1) p.px(x, y, c); };
  for (const [k, u] of [[2, 0.5], [3, 0.25], [3, 0.6], [4, 0.2], [4, 0.45], [4, 0.8]]) {
    const r = lerp(J[k][2], J[k + 1][2], u) * prof(u);
    const [x, y] = along(J, k, u, r - 1.2);
    wet(x, y, f >= 5 ? ICHOR[3] : ICHOR[4]);
    if (f < 5) wet(x + 1, y, ICHOR[3]);
  }
  {
    const [sx, sy] = J[J.length - 1];
    wet(sx + 1, sy - 1, f >= 5 ? RAW[2] : RAW[4]);
    if (f < 5) wet(sx, sy - 1, RAW[3]);
  }
  if (sink) {
    // the sand closing over it
    for (let x = -58; x <= 8; x++) if (rand(x, 3, 6) < 0.5) p.px(x, 0, rand(x, 4, 6) < 0.5 ? ICHOR[1] : SAND[1]);
  } else if (f <= 3) {
    // a bead still welling from the stump
    const [sx, sy] = J[J.length - 1];
    drop(p, sx - 1, sy + 3, 1, 0);
  }
}

// ── 6. The drag ──────────────────────────────────────────────────────────────────
// The inner pair of a rank falling out, drawn about the gap between them (pivot: the gap's middle on the sand; the
// prints are a half-pace either side). 0: the threads gone, the knees fold outward and the claws come unstuck from the
// prints. 1: the dead claws skid in from both sides, ploughing wet furrows, DRAG_MID (9) px into the gap. 2: they cross
// in the middle and fill the gap: these two wound (centipede.ts DRAG_W x DRAG_H, 24 x 7), so only what lies in the gap
// and no higher than 7 px is rimmed in his orange. 3: lying crossed in the gap, limp and wet, in a smear of ichor.
// 4: a twitch. 5: sinking. 6: the wet stain of the drag across the gap.
const DRAG = [
  { cx: -18, th: -0.5, w: 0.15, sq: 4, kn: 5 },
  { cx: -7, th: -1.2, w: 0.85, cu: 0.6 },
  { cx: 2.5, th: -1.57, w: 1, cu: 0 },
  { cx: 2.5, th: -1.57, w: 1, cu: 0.3 },
  { cx: 2.5, th: -1.57, w: 1, cu: 1.2 },
  { cx: 2.5, th: -1.57, w: 1, cu: 0.3, sink: 5 },
  { stain: true },
];
/** The gap's half width (px), as the stamps leave it (centipede.ts DRAG_W / 2), and the drag's height (DRAG_H). */
const GAP_HALF = 12;
const DRAG_TOP = -7;
function drawDrag(p, f) {
  const D = DRAG[f], hurts = f === 1 || f === 2, still = f >= 3;
  // the furrows: from each print to where its claw is now, a wet black scrape with grit ploughed up on either lip
  const reach = D.stain ? 4 : D.cx + 3;
  if (f >= 1) {
    p.shade(-26, -3, 26, 1, (x, y) => {
      // between each print (24 px out) and its claw
      if (abs(x) > 24 || (x > reach && x < -reach)) return;
      const edge = y === -3 || y === 1;
      if (D.stain) return y < -1 ? undefined : rand(round(x), y, 23) < 0.15 ? ICHOR[2] : ICHOR[1];
      if (edge) return rand(round(x), y, 21) < 0.5 ? SAND[3] : SAND[1];
      if (y === -2 && noise2(x * 0.4, 1, 5) > 0.45) return ICHOR[4];
      return y <= -1 ? ICHOR[0] : ICHOR[1];
    });
  }
  if (D.stain) return;
  // the claws are drawn last, over both legs, so where they cross both show
  const hooks = [];
  for (const side of [-1, 1]) {
    // the left leg as drawn; the right one is its mirror (a touch less curled, so they are two legs, not one)
    const cu = (D.cu ?? 0) * (side < 0 ? 1 : 0.7);
    const A = rot(plantPose(D.sq ?? 0, D.kn ?? 0), D.th);
    const J0 = blendPose(A, dragPose(cu), D.w).map(([x, y, r]) => [x + D.cx, y + (D.sink ?? 0), r]);
    const J = side < 0 ? J0 : J0.map(([x, y, r]) => [-x, y, r]);
    const rimIn = hurts ? (x, y) => abs(x) <= GAP_HALF && y >= DRAG_TOP : null;
    limb(p, J, { spent: still ? (f >= 5 ? 2 : 1) : 1, seed: side < 0 ? 3 : 4, clip: 1, rim: hurts ? 1 : 0, rimIn, backRim: !still });
    details(p, J, { spent: 1, clip: 1 });
    stump(p, J, { seed: side < 0 ? 5 : 6, spent: still, limp: f >= 1, clip: 1, sway: f, noTendons: (D.sink ?? 0) > 0 });
    // wet: ichor glistening along the top of the tarsus and claw, beading off the claw's point
    const wet = (x, y, c) => { if (y < 1) p.px(x, y, c); };
    for (const [k, u] of [[1, 0.5], [2, 0.3], [2, 0.7], [3, 0.4]]) {
      const r = lerp(J[k][2], J[k + 1][2], u) * (k === 1 ? 1 : prof(u));
      const [x, y] = along(J, k, u, -side * (r - 1.2));
      wet(round(x), round(y) - 1, f >= 5 ? ICHOR[3] : ICHOR[4]);
    }
    if (f === 0) {
      // the snapped threads whipping up off the stumps
      const [sx, sy] = J[J.length - 1];
      for (let k = 0; k < 10; k++) {
        const a = 1 - k / 10;
        p.blend(sx + side * (1 + k * 0.4) + sin(k * 0.6) * 1.2, sy - 3 - k, SINEW[3], a);
      }
    }
    if (hurts || still) {
      // the claw itself, a hook of his beak's bone raking the sand: rimmed in his orange while it skids (it hurts),
      // dull and wet once it lies still
      const [tx, ty] = [J[0][0], J[0][1]], fw = -side;
      hooks.push(() => {
      const P = [[tx - fw * 6.5, ty - 6.5], [tx + fw * 1.5, ty - 7.5], [tx + fw * 0.5, ty]];
      const pts = Array.from({ length: 13 }, (_, i) => {
        const t = i / 12, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
        return [a * P[0][0] + b * P[1][0] + c * P[2][0], a * P[0][1] + b * P[1][1] + c * P[2][1], 1.9 - t * 1.3];
      });
      p.shade(tx - 10, ty - 11, tx + 10, ty + 1, (x, y) => {
        if (y >= 1) return;
        let bd = 1e9, bt = 0;
        pts.forEach(([px, py, r], i) => { const d = hypot(x - px, y - py) - r; if (d < bd) { bd = d; bt = i / 12; } });
        if (bd > 1.6) return;
        if (bd > 0.6) return INK;
        if (bd > -0.4) return hurts ? (bt > 0.82 ? WHITE : KIT) : ICHOR[2];
        const lit = y < ty - 5 + bt * 4;
        return still ? (lit ? CLAW[3] : CLAW[2]) : lit ? CLAW[5] : bt > 0.6 ? CLAW[3] : CLAW[4];
      });
      // a wet glint on its back
      p.px(round(P[1][0] - fw * 1.5), round(P[1][1] + 0.5), still ? ICHOR[4] : WHITE);
      });
    }
    if (hurts) {
      // grit ploughed ahead of the claw, and wet flung off it
      const [tx] = J[0];
      for (let k = 0; k < 7; k++) {
        const gx = tx - side * (2 + rand(k, 1, 31 + f) * 5), gy = -1 - rand(k, 2, 31 + f) * (f === 1 ? 6 : 4);
        p.px(round(gx), round(gy), rand(k, 3, 31) < 0.5 ? SAND[4] : SAND[2]);
      }
      // two beads of ichor flicked off the claw as it skids
      for (let k = 0; k < 2; k++) {
        const bx = round(tx + side * (2 + k * 4)), by = round(-9 - k * 3 - rand(k, 4, 37 + f) * 2);
        p.px(bx, by, ICHOR[0]); p.px(bx + side, by, ICHOR[1]); p.px(bx, by - 1, ICHOR[4]);
      }
    }
  }
  for (const h of hooks) h();
  if (still && f <= 4) {
    // beads still welling where the claws crossed
    drop(p, 0, -1, 1, 0);
  }
}

// ── 7. The drill ground ───────────────────────────────────────────────────────────
// A strip of five pegs a half-pace (22 px) apart under the rank on the sand: on the sand a 20 x 24 column, as tall and
// wide as a planted leg's stamp, and at 36 to 58 px up a 12 x 22 hollow, a hanging claw's height. A rank is two files of
// two: pegs 0, 1 and 3, 4 stamp, peg 2 is the gap the wanderer marches in, and over his head there the next call's mark:
// a chevron pointing on (STEP comes: a half-pace forward), up-chevrons over an ankle-high band across the gap (a DOWN
// that drags comes: hop straight up), or a toe line (the first DOWN, which does not drag: hold). Frames: 0 faint (every
// peg marked, dim); 1 the stamps, head bands and the toe line; 2 the same with the chevron; 3 the stamps with no head
// band (no rank hangs at head height any more) and the chevron; 4 the same with the hop and its band; 5 as 1,
// white-hot; 6-8 the march still to come ahead of the rank, faint (three spots, two, one); 9 the stamps, head bands,
// the hop and its band; 10 the same, the band white-hot (the inner legs sag, the drag comes); 11 as 4, band white-hot;
// 12 the band alone, white-hot (the last rank drags, none is left to stamp).
const PEG = 22;
/** A planted claw's stamp, as wide as its wound (centipede.ts FOOT_W). */
const FOOT = 20;
function column(p, x, y0, y1, w, solid, hot, a, down = false) {
  // a stamp's column: a dark outline, a thick saturated rim, a translucent hot body brightest where the claw bites, its
  // end pointed like the claw that will fill it (up for a planted leg, down for a hanging one)
  const hw = w / 2, H = y1 - y0;
  const rimC = hot ? WHITE : KIT;
  for (let Y = floor(y0) - 1; Y <= y1; Y++)
    for (let X = floor(x - hw) - 1; X <= x + hw; X++) {
      const dx = abs(X + 0.5 - x), v = down ? y1 - Y : Y - y0; // v: from the pointed end
      const half = v < 4 ? hw - (4 - v) * (hw / 6) : hw;
      const far = down ? Y - y0 : y1 - Y;
      if (dx > half + 1 || v < -1 || far < -1) continue;
      if (dx > half || v < 0 || far < 0) { if (a > 0.6) p.px(X, Y, INK); else p.blend(X, Y, INK, a); continue; }
      const edge = dx > half - 2 || v < 1 || far < 2;
      if (edge) { if (a > 0.6) p.px(X, Y, rimC); else p.blend(X, Y, rimC, a + 0.2); continue; }
      if (!solid) continue;
      const g = clamp(1 - far / H);
      p.blend(X, Y, hot ? mix(HOT, WHITE, g) : mix(KIT_D, HOT, g * g), (0.4 + 0.45 * g) * a);
    }
}
/** The ground's frames: F the pegs that stamp (solid), M those with a claw at head height over them (the hollow band),
 * mark the call to come over the gap ('step', 'hold' or none), hot (white-hot, just before the first stamp), faint (only
 * outlined, dim: what will stamp later). The bane's look() picks them by the drill's state (centipede.ts GROUND_AT). */
const FILES = [0, 1, 3, 4];
const GROUND = [
  { F: [0, 1, 2, 3, 4], M: [0, 1, 2, 3, 4], faint: true },
  { F: FILES, M: FILES, mark: 'hold' },
  { F: FILES, M: FILES, mark: 'step' },
  { F: FILES, M: [], mark: 'step' },
  { F: FILES, M: [] },
  { F: FILES, M: FILES, mark: 'hold', hot: true },
  { F: [0, 1, 2], M: [0, 1], faint: true },
  { F: [0, 1], M: [0], faint: true },
  { F: [0], M: [], faint: true },
  { F: FILES, M: FILES, mark: 'hop' },
  { F: FILES, M: FILES, mark: 'hop', bandHot: true },
  { F: FILES, M: [], mark: 'hop', bandHot: true },
  { F: [], M: [], mark: 'hop', bandHot: true },
];
// frame 4 (was: the stamps with no mark) is now the hop with no head band: the last DOWN drags too
GROUND[4] = { F: FILES, M: [], mark: 'hop' };
/** The call to come, hung over the wanderer's head in the gap (between the stamps' tops and the head band): pale sinew
 * on a dark edge, never the kit's orange, for it does not hurt. */
function drawMark(p, x, kind) {
  const y = -30;
  const put = (X, Y, c) => { p.px(X, Y + 1, INK); p.px(X, Y, c); };
  if (kind === 'step') {
    // two chevrons pointing on, the leading one bright
    for (const [ox, c] of [[-4, SINEW[2]], [1, SINEW[4]]])
      for (let t = 0; t <= 3; t++) {
        put(x + ox + t, y - 3 + t, c);
        put(x + ox + t, y + 3 - t, c);
        put(x + ox + t + 1, y - 3 + t, c);
        put(x + ox + t + 1, y + 3 - t, c);
      }
  } else if (kind === 'hop') {
    // two chevrons pointing up, the upper one bright: a DOWN that drags comes, hop straight up
    for (const [oy, c] of [[3, SINEW[2]], [-2, SINEW[4]]])
      for (let t = 0; t <= 4; t++) {
        put(x - t, y + oy - 4 + t, c);
        put(x + t, y + oy - 4 + t, c);
        put(x - t, y + oy - 3 + t, c);
        put(x + t, y + oy - 3 + t, c);
      }
  } else {
    // a toe line: hold
    for (let X = x - 5; X <= x + 5; X++) { p.px(X, y + 2, INK); p.px(X, y, X === x - 5 || X === x + 5 ? SINEW[2] : SINEW[4]); p.px(X, y + 1, SINEW[2]); }
    // and a post at each end, standing up off it: feet together, stand fast
    for (const X of [x - 5, x + 5]) for (let Y = y - 3; Y < y; Y++) { p.px(X + (X < x ? -1 : 1), Y, INK); p.px(X, Y, Y === y - 3 ? SINEW[4] : SINEW[3]); }
  }
}
/** Where the drag will skid (centipede.ts DRAG_W x DRAG_H): across the whole gap at ankle height, as tall as it wounds.
 * A hollow band in his orange with the claws' furrows pointing in from both sides; white-hot as the inner legs sag. */
function drawBand(p, x, hot) {
  const x0 = x - GAP_HALF, x1 = x + GAP_HALF - 1, y0 = DRAG_TOP, y1 = -1;
  for (let X = x0 - 1; X <= x1 + 1; X++)
    for (let Y = y0 - 1; Y <= y1; Y++) {
      const out = X < x0 || X > x1 || Y < y0;
      if (out) { p.px(X, Y, INK); continue; }
      const edge = X === x0 || X === x1 || Y === y0;
      if (edge) { p.px(X, Y, hot ? WHITE : KIT); continue; }
      // inside: arrows of the furrows to come, pointing in from each print
      const u = X < x ? X - x0 : x1 - X, v = abs(Y - (y0 + y1) / 2);
      const arrow = (u + round(v)) % 5 === 2 && u < GAP_HALF - 2;
      if (hot) p.blend(X, Y, mix(HOT, WHITE, arrow ? 0.8 : 0.2), arrow ? 0.95 : 0.6);
      else if (arrow) p.blend(X, Y, HOT, 0.85);
      else p.blend(X, Y, KIT_D, 0.28);
    }
}
function drawGround(p, f) {
  const G = GROUND[f];
  for (let i = 0; i < 5; i++) {
    const x = i * PEG, now = G.F.includes(i) && !G.faint, hot = G.hot && now;
    if (G.faint && !G.F.includes(i)) continue;
    // the floor stamp, where it stamps now: a solid column as wide as the wound (FOOT_W 20). In the faint first frame
    // every peg is marked narrower, outlined only; the gap is left as open sand, only a dim print in it
    if (G.faint) column(p, x, -24, 0, 16, false, false, 0.55);
    else if (now) {
      column(p, x, -24, 0, FOOT, true, hot, 1);
      p.glow(x, -6, 10, hot ? WHITE : KIT, hot ? 0.6 : 0.35);
    }
    // the head band: hollow, pointing down, where a claw hangs at head height
    if (G.M.includes(i)) column(p, x, -58, -36, 12, false, false, G.faint ? 0.5 : 0.95, true);
    // the socket on the sand
    const sr = now ? FOOT / 2 - 1 : 7;
    p.shade(x - sr, -1, x + sr, 2, (X, Y, o) => {
      const e = hypot((X - x) / sr, (Y - 0.5) / 1.6);
      if (e > 1) return;
      if (!now && !G.faint) o.a = 0.5;
      return e > 0.7 ? INK : now ? (hot ? WHITE : HOT) : G.faint ? KIT_D : SAND[1];
    });
  }
  if (G.mark === 'hop') drawBand(p, 2 * PEG, G.bandHot);
  if (G.mark) drawMark(p, 2 * PEG, G.mark);
}


const pure = (fn, fps) => (p, t) => fn(p, frameOf(t, fps));

// The many-framed, cheap ones first: the first animation rendered pays for warming the renderer up.
export const ANIMS = [
  { id: 'centipede.drill.ground', size: [118, 72], origin: [13, 66], fps: 4, frames: GROUND.length, seed: 3, light: 0.6, draw: pure(drawGround, 4) },
  { id: 'centipede.drill.drag', size: [124, 72], origin: [62, 66], fps: 10, frames: DRAG.length, seed: 3, light: 0.6, draw: pure(drawDrag, 10) },
  { id: 'centipede.drill.remains', size: [92, 24], origin: [74, 19], fps: 5, frames: 8, seed: 3, light: 0.6, draw: pure(drawRemains, 5) },
  { id: 'centipede.drill.fallout', size: [104, 120], origin: [86, 112], fps: 12, frames: 6, seed: 3, light: 0.6, draw: pure(drawFallout, 12) },
  { id: 'centipede.drill.plant', size: [56, 128], origin: [28, 119], fps: 20, frames: 5, seed: 3, light: 0.6, draw: pure(drawPlant, 20) },
  { id: 'centipede.drill.smear', size: [64, 124], origin: [32, 116], fps: 10, frames: 2, seed: 3, light: 0.6, draw: pure((p, f) => drawSmear(p, f ? 'side' : 'down'), 10) },
  { id: 'centipede.drill.hang', size: [32, 124], origin: [15, 116], fps: 10, frames: 13, seed: 3, light: 0.6, draw: pure(drawHang, 10) },
];
