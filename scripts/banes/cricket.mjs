// The Screaming Cricket's bane (T-165), "Everything it used to be", written frame by frame on PixelFX core: its own back
// tearing open along the seam; the soft, pale, wet instar that skitters out of it; the hollow husks it leaves crouched
// on the sand (pale, dead, see-through skins, split open down the back, heads that wring round on their necks as they
// spin); the kick, the spined hind legs flung flat out behind and sawing, smeared over a wash of ichor; the warning printed
// on the sand behind each husk, and the dashed outline of where a husk about to spin will kick next; the soft one forcing
// its way into a husk's mouth, the husk's back bulging with it; the lymph and chitin a seam spits when it splits; and the
// shell left slumped after, its wet lining drying and crumbling over a fanned stain.
import { hex, scale, rand, noise, clamp, Rng, Bits, B, Lights, sparkle } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, round, sqrt, hypot, floor, ceil, atan2 } = Math;

// Its own colours: the shed skin (HUSK, the colour of old teeth, bake-vermin.mjs), the pus and lymph that drip off it
// (PUS), the gums round its human teeth (FLESH, BONE), the kit's green (GREEN, #d8ff7a with a white-hot core) and ink.
const INK = hex('#120a0c');
const HUSK = ['#1c1009', '#3d2415', '#6b4426', '#a07240', '#d3ab66', '#f6e3a6'].map(hex);
const PUS = ['#1d1c0c', '#42431c', '#757a33', '#aab055', '#d9dc8c', '#fbfbd2'].map(hex);
const BONE = ['#1b1520', '#3a2c36', '#6b5350', '#a08569', '#cdb894', '#efe6c6'].map(hex);
const GREEN = ['#121a08', '#263a10', '#45621a', '#7fa636', '#d8ff7a', '#f8ffd0'].map(hex);
// The shed skins are not the boss's amber: pale, dead, see-through cream with a sick lymph-green in their shadows, so
// that a husk never reads as part of the cricket standing behind it.
const SKIN = ['#1a1912', '#3e4031', '#767659', '#b0ad8b', '#dcd8b6', '#f8f5e0'].map(hex);
const WHITE = hex('#fff8e0');
const HOLLOW = hex('#2c0a10');
const GUM = hex('#5a1a22');

// ── Small tools ────────────────────────────────────────────────────────────────

/** Translucent fill over a box: fn(x, y) returns [colour, alpha] or nothing. */
function veil(p, x0, y0, x1, y1, fn) {
  p.each(x0, y0, x1, y1, (x, y, sx, sy) => {
    const r = fn(x, y);
    if (r) p.blendPx(sx, sy, r[0], r[1]);
  });
}
/** Inside a polygon (even-odd). */
function inPoly(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
/** Distance from a point to a segment, and how far along it (0..1). */
function toSeg(x, y, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9;
  const u = clamp(((x - x0) * dx + (y - y0) * dy) / L2);
  return [hypot(x - x0 - dx * u, y - y0 - dy * u), u];
}
/** A limb: a tapered segment w0 to w1 px thick, an ink rim, lit along its upper edge. ramp: dark..bright. */
function limb(p, x0, y0, x1, y1, w0, w1, R, o = {}) {
  const pad = max(w0, w1) / 2 + 1.5;
  const nx = -(y1 - y0), ny = x1 - x0, nl = hypot(nx, ny) || 1;
  p.shade(min(x0, x1) - pad, min(y0, y1) - pad, max(x0, x1) + pad, max(y0, y1) + pad, (x, y) => {
    const [d, u] = toSeg(x, y, x0, y0, x1, y1);
    const r = (w0 + (w1 - w0) * u) / 2;
    if (d > r + 1) return;
    if (d > r) return o.ink === false ? undefined : INK;
    // which side of the bone: its upper side lit
    const side = ((x - x0) * nx + (y - y0) * ny) / nl;
    const up = ny * side < 0 || (abs(ny) < 1e-3 && nx * side > 0) ? 1 : -1;
    const v = d / max(0.5, r);
    let i = up > 0 ? (v > 0.45 ? R.length - 1 : R.length - 2) : v > 0.55 ? 1 : 2;
    // chevrons down a thigh, the cricket's own herringbone
    if (o.chev && r > 1.6 && floor(u * o.chev * 2 + side * 0.35) % 2 === 0) i = max(1, i - 1);
    return R[clamp(i, 0, R.length - 1)];
  });
}
/** A thin leg through points: an ink line under a coloured one. */
function stick(p, pts, c, ink = INK) {
  for (let i = 1; i < pts.length; i++) p.line(pts[i - 1][0], min(0, pts[i - 1][1] + 1), pts[i][0], min(0, pts[i][1] + 1), ink);
  for (let i = 1; i < pts.length; i++) p.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c);
}
/** Spines down a shin, on its back edge, raking. */
function spines(p, x0, y0, x1, y1, n, c, len = 2) {
  const dx = x1 - x0, dy = y1 - y0, L = hypot(dx, dy) || 1, bx = dy / L, by = -dx / L;
  for (let i = 1; i <= n; i++) {
    const u = i / (n + 1), x = x0 + dx * u, y = y0 + dy * u;
    p.line(x, y, x + bx * len - (dx / L) * len, y + by * len - (dy / L) * len, c);
  }
}

// ── The husk ───────────────────────────────────────────────────────────────────
// Its shed skin, crouched and facing right, feet on y = 0: a ringed abdomen sack behind, the saddle, the bowed head with
// the hollow socket of an eye and a row of human teeth, feelers longer than it lying limp over its back, the great hind
// thighs folded up behind. Down its back the split it was left through, its torn edges curled up over the dark inside.
// o: legs ('rest' | 'kick' | 'swing' | 'fold'), q (quiver, -1..1), head (0 bowed, 1 jerked back, 2 twisted right round
// to face behind), wet (glistening), crack (0..1: the seam glowing green), spurt (the hero frame: white-hot seam).
const ABD = { cx: -8, cy: -11, rx: 11, ry: 7 };
const THX = { cx: 3, cy: -14, rx: 7, ry: 8 };
function legsOf(o) {
  const q = o.q ?? 0;
  switch (o.legs) {
    case 'kick': return { near: [[-6, -12], [-28, -25 + q * 2], [-46, -6 + q * 3], [-51, -1]], far: [[-3, -13], [-24, -27 - q * 2], [-42, -11 - q * 3], [-47, -6 - q]] };
    case 'swing': return { near: [[-6, -13], [-22, -31], [-40, -22], [-45, -17]], far: [[-3, -14], [-18, -32], [-35, -27], [-40, -24]] };
    case 'fold': return { near: [[-6, -11], [-21, -27], [-32, -5], [-36, -1]], far: [[-3, -12], [-17, -28], [-27, -6], [-31, -2]] };
    default: return { near: [[-6, -10], [-18, -27], [-25, -2], [-29, 0]], far: [[-3, -11], [-14, -28], [-20, -2], [-24, 0]] };
  }
}
function hindLeg(p, L, R, dark) {
  const [hip, knee, foot, toe] = L;
  limb(p, hip[0], hip[1], knee[0], knee[1], 6, 3.4, R, { chev: 4 });
  limb(p, knee[0], knee[1], foot[0], foot[1], 2.4, 1.6, R);
  spines(p, knee[0], knee[1], foot[0], foot[1], 5, dark ? SKIN[2] : SKIN[4]);
  stick(p, [foot, toe], R[R.length - 2]);
  p.px(knee[0], knee[1] - 1, R[R.length - 1]);
}
function husk(p, o = {}) {
  const head = o.head ?? 0, wet = o.wet ?? 0, crack = o.crack ?? 0, L = legsOf(o);
  const FAR = SKIN.slice(0, 4), NEAR = SKIN.slice(1);
  // the far hind leg and the far small legs, in shadow
  hindLeg(p, L.far, FAR, true);
  stick(p, [[10, -8], [16, -5], [19, 0]], SKIN[2]);
  stick(p, [[2, -7], [7, -4], [8, 0]], SKIN[2]);
  // ink round the body, then the body
  const H = head === 2 ? { cx: 0, cy: -23, rx: 5, ry: 5 } : head === 1 ? { cx: 10, cy: -13, rx: 5, ry: 6 } : { cx: 11, cy: -9, rx: 5, ry: 6 };
  for (const e of [ABD, THX, H]) p.ellipse(e.cx, e.cy, e.rx + 1, e.ry + 1, INK);
  if (head === 2) limb(p, 7, -15, 2, -20, 5, 4, SKIN.slice(1, 4)); // the neck, wrung round
  // the abdomen: rings of old-teeth amber, thin and lit through at its rim, darker under
  p.shade(ABD.cx - ABD.rx, ABD.cy - ABD.ry, ABD.cx + ABD.rx, ABD.cy + ABD.ry, (x, y) => {
    const X = (x - ABD.cx) / ABD.rx, Y = (y - ABD.cy) / ABD.ry, d = hypot(X, Y);
    if (d > 1) return;
    const nz = sqrt(max(0, 1 - d * d));
    let l = -Y * 0.75 - X * 0.15 + nz * 0.35;
    if (d > 0.86 && Y > -0.2) l += 0.35; // light through the thin edge
    let i = l > 0.75 ? 5 : l > 0.35 ? 4 : l > -0.1 ? 3 : l > -0.5 ? 2 : 1;
    if (floor(x + 40) % 3 === 0 && d < 0.92) i = max(1, i - 1);
    if (wet && Y < -0.4 && floor(x + 40) % 3 === 1) i = 5;
    return SKIN[i];
  });
  // the egg-spike, broken short
  p.line(-19, -10, -24, -14, INK); p.line(-19, -11, -23, -14, SKIN[3]);
  // the saddle: a shield, ridged, with the empty craters where its boils were
  p.shade(THX.cx - THX.rx, THX.cy - THX.ry, THX.cx + THX.rx, THX.cy + THX.ry, (x, y) => {
    const X = (x - THX.cx) / THX.rx, Y = (y - THX.cy) / THX.ry, d = hypot(X, Y);
    if (d > 1) return;
    const l = -Y * 0.7 - X * 0.25 + sqrt(max(0, 1 - d * d)) * 0.4;
    let i = l > 0.7 ? 5 : l > 0.3 ? 4 : l > -0.15 ? 3 : l > -0.5 ? 2 : 1;
    if (abs(Y + 0.1) < 0.13) i = 2;
    return SKIN[i];
  });
  for (const [x, y] of [[1, -17], [6, -12]]) { p.px(x, y, HOLLOW); p.px(x + 1, y, INK); p.px(x, y - 1, SKIN[5]); }
  // the head: bowed, or jerked back, or wrung round to look behind
  const fx = head === 2 ? -1 : 1;
  p.shade(H.cx - H.rx, H.cy - H.ry, H.cx + H.rx, H.cy + H.ry, (x, y) => {
    const X = (x - H.cx) / H.rx, Y = (y - H.cy) / H.ry, d = hypot(X, Y);
    if (d > 1) return;
    const l = -Y * 0.6 + X * fx * 0.15 + sqrt(max(0, 1 - d * d)) * 0.4;
    return SKIN[l > 0.6 ? 5 : l > 0.2 ? 4 : l > -0.25 ? 3 : 2];
  });
  // the eye: the dark glassy cap of it, shed with the rest, a glint at its front, so the way it faces reads at once
  const ex = H.cx + fx * 2, ey = H.cy - 2;
  p.px(ex - fx, ey, INK); p.px(ex, ey, INK); p.px(ex - fx, ey + 1, HOLLOW); p.px(ex, ey + 1, INK);
  p.px(ex, ey, GREEN[5]); p.light(ex, ey, GREEN[5], 0.5); // a wet glint at its front edge
  // the teeth: human, too many, in a lipless gum
  const tx = H.cx + fx * 3, ty = H.cy + (head === 2 ? 2 : 4);
  for (let i = 0; i < 4; i++) {
    const x = tx + fx * (i - 1);
    p.px(x, ty - 1, GUM);
    p.px(x, ty, i % 2 ? BONE[5] : BONE[4]);
    p.px(x, ty + 1, i % 2 ? INK : BONE[3]);
  }
  p.px(tx + fx * 1, ty + 2, PUS[4]); p.px(tx + fx * 1, ty + 3, PUS[3]);
  // the split down its back: the torn edges curled up, the dark inside, wet, or lit green from within
  for (let x = -15; x <= 8; x++) {
    const top = min(ABD.cy - ABD.ry * sqrt(max(0, 1 - ((x - ABD.cx) / ABD.rx) ** 2)), THX.cy - THX.ry * sqrt(max(0, 1 - ((x - THX.cx) / THX.rx) ** 2)));
    const y = round(top) + 1;
    // the empty inside, 3 px deep down the whole back, with a wet lymph rim under it
    const gape = x > -14 && x < 7 ? 3 : 2;
    for (let k = 0; k < gape; k++) {
      let c = k === gape - 1 ? INK : HOLLOW;
      if (crack > 0) c = k === 0 && crack > 0.6 ? WHITE : k < gape - 1 ? GREEN[4] : GREEN[3];
      else if (wet && k === 0 && rand(x, k, 7) < 0.3) c = PUS[4];
      p.px(x, y + k, c);
    }
    if (!crack) p.px(x, y + gape, rand(x, 13) < 0.7 ? PUS[4] : PUS[5]);
    // ragged flaps above the split, curled outward and wet along the torn edge, inked
    const flap = rand(x, 3) < 0.55 ? (rand(x, 4) < 0.35 ? 2 : 1) : 0;
    p.px(x, y - 1, crack ? GREEN[5] : PUS[5]);
    for (let k = 1; k <= flap; k++) p.px(x, y - 1 - k, k === flap ? SKIN[5] : SKIN[4]);
    p.px(x, y - flap - 2, INK);
    if (crack > 0) p.light(x, y, GREEN[4], 0.35 + crack * 0.5);
    if (o.spurt) { p.px(x, y, WHITE); p.px(x, y - 1, GREEN[5]); p.light(x, y - 1, WHITE, 0.6); }
  }
  if (crack > 0 || o.spurt) p.glow(-3, -19, 9 + crack * 4, GREEN[4], (o.spurt ? 0.6 : 0.2 + 0.3 * crack));
  // the near small legs
  stick(p, [[7, -7], [12, -4], [15, 0]], SKIN[3]);
  stick(p, [[-1, -6], [3, -3], [3, 0]], SKIN[3]);
  // the near hind leg
  hindLeg(p, L.near, NEAR, false);
  // the feelers, longer than it, limp over its back; flicked when it twitches
  const hx = H.cx + fx * 2, hy = H.cy - H.ry + 1;
  const feel = head === 2
    ? [[[hx, hy], [hx - 5, hy - 5], [hx - 12, hy - 7], [hx - 20, hy - 6], [hx - 27, hy - 2]], [[hx + 1, hy], [hx - 3, hy - 7], [hx - 9, hy - 11], [hx - 18, hy - 11]]]
    : head === 1
      ? [[[hx, hy], [hx + 3, hy - 8], [hx - 2, hy - 15], [hx - 12, hy - 17], [hx - 24, hy - 13]], [[hx - 1, hy], [hx + 1, hy - 6], [hx - 4, hy - 11], [hx - 15, hy - 12]]]
      : [[[hx, hy], [hx + 6, hy - 6], [hx + 7, hy - 12], [hx + 2, hy - 17], [hx - 9, hy - 20], [hx - 22, hy - 18], [hx - 30, hy - 14]], [[hx - 1, hy], [hx + 3, hy - 5], [hx + 3, hy - 10], [hx - 3, hy - 14], [hx - 14, hy - 15], [hx - 23, hy - 12]]];
  feel.forEach((pts, i) => p.polyline(pts, i ? SKIN[2] : SKIN[4]));
  // just shed: it glistens, and drips; a wet stain under it
  if (wet) {
    for (const [x, y] of [[-14, -15], [-9, -17], [-3, -20], [4, -21], [12, -14]]) p.px(x, y, WHITE);
    for (const [x, l] of [[-12, 3], [-5, 2], [9, 2]]) for (let k = 0; k < l; k++) p.px(x, -4 + k, k === l - 1 ? PUS[5] : PUS[4]);
    veil(p, -24, -2, 16, 0, (x, y) => (abs(x + 4) / 20 + abs(y + 1) / 2 < 1 ? [y > -1 ? PUS[1] : PUS[3], 0.7] : null));
  }
}

// ── The kick's fan: the hind legs sawing so fast they smear ─────────────────────────────────────────────────────
// The legs are the subject; the green is the ichor and the motion they leave. A bright leading edge where the feet rake
// round, arcs of motion only in its outer 10 px, and inside it a thin wash fading toward the hip. Its far end is square
// to the box it marks: it stands KICK_H (26) px over the sand, from its seam back to the next husk's middle.
const FAN = [[-5, -19], [-9, -24], [-17, -28], [-29, -28], [-39, -27], [-46, -26], [-50, -14], [-50, 0], [-5, 0]];
const HIP = [-6, -12];
const FAN_AT = new Map();
/** The fan's shape at a pixel: [distance in from its top edge, distance from the hip, angle about it], or null outside. */
function fanAt(x, y) {
  const k = x * 1000 + y;
  if (!FAN_AT.has(k)) {
    let v = null;
    if (inPoly(FAN, x, y)) {
      let d = 99;
      for (let i = 1; i < FAN.length - 1; i++) d = min(d, toSeg(x, y, ...FAN[i - 1], ...FAN[i])[0]);
      v = [d, hypot(x - HIP[0], y - HIP[1]), atan2(y - HIP[1], x - HIP[0])];
    }
    FAN_AT.set(k, v);
  }
  return FAN_AT.get(k);
}
function fan(p, phase, hot) {
  veil(p, -51, -29, -4, 0, (x, y) => {
    const v = fanAt(x, y);
    if (!v) return;
    const [d, r, a] = v;
    if (d < 1) return [INK, 0.9];
    // the leading edge: white-hot on the hero frame, kit-green after
    if (d < 3) return hot ? [WHITE, 0.98] : [d < 2 ? GREEN[5] : GREEN[4], 0.95];
    // how far in from the edge toward the hip (0 at the edge, 1 at the hip)
    const u = clamp(d / (d + r));
    if (hot) return [u < 0.4 ? GREEN[5] : GREEN[4], 0.35 + 0.1 * (1 - u)];
    const al = 0.55 - 0.4 * u;
    if (d < 10) {
      // arcs of motion about the hip, sliding outward as it saws
      const band = (r * 0.42 - phase * 0.9 + noise(a * 2.2 + phase, 11) * 0.7) % 2;
      if (band < 0.5) return [GREEN[4], al + 0.15];
      return [band < 1.1 ? GREEN[3] : GREEN[2], al];
    }
    // inside, thin streaks of ichor flung out from the hip along the sweep, sliding round as it saws
    const ray = (a * 9 + phase * 0.37 + noise(r * 0.15, 12) * 0.4) % 1;
    return ray < 0.2 ? [GREEN[4], al + 0.05] : [GREEN[2], al];
  });
  // light along it, warmest at the leading edge
  for (let i = 1; i < FAN.length - 3; i++) p.glow((FAN[i][0] + FAN[i + 1][0]) / 2, (FAN[i][1] + FAN[i + 1][1]) / 2 + 3, 6, GREEN[4], hot ? 0.45 : 0.2);
}
/**
 * A smeared copy of the spined hind leg, caught partway (u, 0..1) from its swing to flat out, at quiver q: the thigh,
 * the shin raked with spines, the foot. Copies at several u fan out across the blur like a sawing leg on film.
 */
function smearLeg(p, u, q, c, a) {
  const S = legsOf({ legs: 'swing' }).near, K = legsOf({ legs: 'kick', q }).near;
  const [hip, knee, foot, toe] = K.map(([x, y], i) => [round(S[i][0] + (x - S[i][0]) * u), round(S[i][1] + (y - S[i][1]) * u)]);
  p.line(hip[0], hip[1] + 1, knee[0], knee[1] + 1, SKIN[1], a * 0.8);
  p.line(hip[0], hip[1], knee[0], knee[1], c, a);
  p.line(hip[0], hip[1] - 1, knee[0], knee[1] - 1, c, a * 0.8);
  p.line(knee[0], knee[1], foot[0], foot[1], c, a);
  p.line(foot[0], foot[1], toe[0], toe[1], c, a);
  const dx = foot[0] - knee[0], dy = foot[1] - knee[1], L = hypot(dx, dy) || 1;
  for (let i = 1; i <= 5; i++) {
    const u = i / 6, x = knee[0] + dx * u, y = knee[1] + dy * u;
    p.line(x, y, x + (dy / L) * 2 - (dx / L) * 2, y - (dx / L) * 2 - (dy / L) * 2, c, a);
  }
}
/** The hero frame's streaks: the legs caught mid-fling as hot white lines from the hip out to the edge. */
function streaks(p) {
  for (const [ex, ey] of [[-14, -28], [-26, -29], [-38, -27], [-47, -20], [-50, -8]]) {
    p.line(HIP[0], HIP[1], ex, ey, GREEN[5], 0.85);
    p.line(HIP[0], HIP[1] + 1, ex, ey + 1, WHITE, 0.9);
  }
}
/** Sand and spit flung back off the raking feet. */
function rake(p, phase, n) {
  for (let i = 0; i < n; i++) {
    const r = rand(i, floor(phase), 5), r2 = rand(i, floor(phase), 6);
    const x = -46 - r * 7, y = -1 - r2 * 9;
    p.px(x, y, i % 3 ? SKIN[3] : PUS[4]);
    if (i % 2) p.px(x + 1, y + 1, SKIN[1]);
  }
}

// ── The warning ────────────────────────────────────────────────────────────────
// Behind the husk, where its legs will go: a box 42 x 26 on the sand with a thick ink rim, a green rim inside it and a
// white cap at the height the kick stands; inside, the shape of the flung legs printed in green, raked lines; at the seam a
// 12 x 24 frame. Where a husk about to spin will kick next (the ground the soft one sits in now): a dashed outline of the
// same box, no fill, so that it reads as "next", never as "now".
function markBox(p, x0, x1, top, lv) {
  const rim = [GREEN[3], GREEN[4], GREEN[5]][lv], fill = [0.16, 0.24, 0.4][lv], rake = [0.42, 0.6, 0.85][lv];
  // ink rim 2 px, green rim 2 px, cap line
  p.rect(x0 - 2, top - 2, x1 - x0 + 4, 2, INK);
  p.rect(x0 - 2, top, 2, -top, INK);
  p.rect(x1, top, 2, -top, INK);
  p.rect(x0, top, x1 - x0, 1, lv ? WHITE : GREEN[4]);
  p.rect(x0, top + 1, x1 - x0, 1, rim);
  p.rect(x0, top + 1, 2, -top - 1, rim);
  p.rect(x1 - 2, top + 1, 2, -top - 1, rim);
  p.rect(x0, -1, x1 - x0, 1, rim);
  veil(p, x0 + 2, top + 2, x1 - 2, -1.5, (x, y) => {
    // raked lines slanting back along the kick
    const s = (x - y * 0.6 + 400) % 6;
    return s < 1.5 ? [GREEN[4], rake] : [GREEN[3], fill];
  });
}
function ghostBox(p, x0, x1, top) {
  // dashes 3 on 2 off, inked under so they hold against the sand; the cap white, at the height the kick will stand
  const dash = (v) => (v + 40) % 5 < 3;
  for (let x = x0; x < x1; x++) if (dash(x - x0)) {
    p.blend(x, top - 1, INK, 0.7); p.blend(x, top, WHITE, 0.95); p.blend(x, top + 1, GREEN[4], 0.6);
    p.blend(x, -1, GREEN[5], 0.85); p.blend(x, 0, INK, 0.5);
  }
  for (let y = top + 2; y <= -2; y++) if (dash(y - top)) for (const [x, o] of [[x0, -1], [x1 - 1, 1]]) { p.blend(x + o, y, INK, 0.7); p.blend(x, y, GREEN[5], 0.9); }
  // the legs that will land here, sketched in dots
  const L = legsOf({ legs: 'kick' }).near;
  for (let i = 1; i < L.length; i++) {
    const [ax, ay] = L[i - 1], [bx, by] = L[i], n = ceil(hypot(bx - ax, by - ay) / 3);
    for (let k = 0; k <= n; k++) p.blend(round(ax + ((bx - ax) * k) / n), round(ay + ((by - ay) * k) / n), GREEN[4], 0.75);
  }
}
/** The flung leg, printed where it will be. */
function legPrint(p, lv) {
  const L = legsOf({ legs: 'kick' }).near, c = [GREEN[2], GREEN[3], GREEN[4]][lv];
  for (let i = 1; i < L.length; i++) {
    p.line(L[i - 1][0], L[i - 1][1], L[i][0], L[i][1], c);
    p.line(L[i - 1][0], L[i - 1][1] + 1, L[i][0], L[i][1] + 1, c);
  }
}

// ── The instar ─────────────────────────────────────────────────────────────────
// The soft copy that comes out of it: pale, wet, see-through, the gut dark inside, running low with its legs a blur and
// its feelers streaming back. Facing right, feet on y = 0.
function instar(p, ph) {
  const bob = sin(ph * PI * 2) * 0.8;
  const body = (x, y) => {
    const X = (x + 1) / 12, Y = (y + 7 + bob) / 4.6;
    return X * X + Y * Y <= 1;
  };
  // legs: three a side, the near ones a tripod against the far
  for (let j = 0; j < 6; j++) {
    const near = j < 3, k = j % 3, w = (ph + (k % 2 ? 0.5 : 0) + (near ? 0 : 0.25)) % 1;
    const hip = [-6 + k * 6, -5 + bob], reach = sin(w * PI * 2) * 4, lift = max(0, cos(w * PI * 2)) * 2;
    const foot = [hip[0] + reach + (k === 0 ? -5 : 1), -lift];
    const knee = [(hip[0] + foot[0]) / 2 + (k === 0 ? -2 : 1), -7 + bob];
    p.line(hip[0], hip[1], knee[0], knee[1], near ? PUS[5] : PUS[3], near ? 0.9 : 0.6);
    p.line(knee[0], knee[1], foot[0], foot[1], near ? PUS[4] : PUS[2], near ? 0.9 : 0.6);
  }
  veil(p, -14, -13, 12, -1, (x, y) => {
    if (!body(x, y)) return;
    const X = (x + 1) / 12, Y = (y + 7 + bob) / 4.6, d = hypot(X, Y);
    if (d > 0.82) return [PUS[2], 0.85];
    if (abs(Y - 0.15) < 0.22 && X < 0.6) return [PUS[2], 0.7]; // the gut, dark through the skin
    return [Y < -0.3 ? WHITE : PUS[5], Y < -0.3 ? 0.8 : 0.55];
  });
  // head and its wet eye, and the soft new teeth
  p.disc(11, -7 + bob, 2.6, PUS[5], 0.75);
  p.px(12, -8 + bob, INK); p.px(13, -6 + bob, BONE[5]);
  // feelers streaming back
  for (const k of [0, 1]) p.polyline([[11, -9 + bob], [4, -14 - k], [-6, -15 - k + sin(ph * PI * 2 + k) * 1.5], [-18, -12 - k * 2], [-23, -9 - k]], k ? PUS[3] : PUS[4]);
  // slime flicking off its tail
  const d = (ph * 4) % 1;
  p.px(-13 - d * 6, -4 + d * 3, PUS[4]); p.px(-12 - d * 3, -3 + d * 2, PUS[3]);
  p.glow(0, -7, 6, PUS[5], 0.2);
}

// ── The soft one going in ──────────────────────────────────────────────────────
// Drawn over a kicking husk (facing right, its head jerked back, the mouth at about (14, -9)): the soft one has forced its
// head into the husk's mouth from the gap in front of it and is working its way in, its pale wet hind end wriggling out
// of the stretched lips, its legs scrabbling at the sand, drool and lymph running off the teeth. The husk's back bulges
// where the head is pushing through inside. Over it all, a green hook curling back the way the husk will spin.
// f0, f1: wriggling; f2: nearly in, the back bulging high and splitting wet.
function burrow(p, f) {
  const deep = f === 2, w = f === 1 ? 1 : 0;
  const mx = 14, my = -9;
  // its body, from the mouth down and out to its hind end on the sand: a fat soft tube, segmented, tapering
  const tail = deep ? [27, -3] : [33 + w, -2 - w], L = hypot(tail[0] - mx, tail[1] - my);
  const ux = (tail[0] - mx) / L, uy = (tail[1] - my) / L, nx = -uy, ny = ux;
  // legs first, behind: three a side, scrabbling
  for (let i = 0; i < 3; i++) {
    const u = 0.3 + i * 0.25;
    if (deep && u > 0.7) continue;
    const hx = mx + (tail[0] - mx) * u, hy = my + (tail[1] - my) * u;
    const kick = ((i + f) % 2 ? 1 : -1) * 3;
    p.line(hx, hy + 1, hx + 2 + kick, hy - 4, PUS[2], 0.8);
    p.line(hx + 2 + kick, hy - 4, hx + 4 + kick, 0, PUS[3], 0.85);
    p.line(hx, hy + 1, hx - 1 - kick, 0, PUS[4], 0.9);
  }
  // a fat soft grub of a thing, inked round, swelling as it squeezes in (and fatter still behind the lips)
  const sw = 1 + 0.25 * sin((w + f) * 2.1);
  p.shade(mx - 2, -18, tail[0] + 5, 0, (x, y) => {
    const dx = x - mx, dy = y - my, a = dx * ux + dy * uy, b = dx * nx + dy * ny;
    if (a < -0.5 || a > L + 2) return;
    const r = (5 - 2 * (a / L)) * (a > L * 0.4 && a < L * 0.75 ? sw : 1);
    if (abs(b) > r + 1) return;
    if (abs(b) > r || a > L + 1) return INK;
    const ring = floor(a + w * 2) % 4 === 0;
    if (b < -r * 0.45) return ring ? PUS[4] : rand(round(x), round(y), 62) < 0.25 ? WHITE : PUS[5]; // wet along its top
    if (abs(b - 0.8) < 0.8 && a > 2 && a < L - 2) return PUS[2]; // the gut, dark through the skin
    if (b > r * 0.5) return PUS[3];
    return ring ? PUS[3] : PUS[4];
  });
  // glints on the wet skin
  for (const k of [0.3, 0.62]) p.px(mx + (tail[0] - mx) * k + nx * -2, my + (tail[1] - my) * k + ny * -2, WHITE);
  // the husk's lips stretched round it, teeth splayed out of the gum, ink round
  for (const [dx, dy, c] of [[-1, -4, INK], [0, -4, GUM], [1, -4, BONE[5]], [2, -4, GUM], [-1, 3, INK], [0, 3, GUM], [1, 3, BONE[4]], [2, 3, BONE[5]], [-1, -3, GUM], [-1, 2, GUM]]) p.px(mx + dx, my + dy, c);
  p.px(mx + 3, my - 5, BONE[5]); p.px(mx + 3, my + 4, BONE[4]);
  // drool off the teeth, in strings to the sand
  for (const [x, l] of [[mx + 1, 4 + f * 2], [mx + 3, 2 + f]]) for (let k = 0; k < l; k++) p.px(x, my + 4 + k, k === l - 1 ? PUS[5] : PUS[3]);
  p.px(mx + 1, -1, PUS[4]); p.px(mx + 2, 0, PUS[3]);
  // inside: the husk's split back bulging up where the soft one's head is pushing through, wet and pale, splitting
  const bx = deep ? -4 : 4, bh = deep ? 4 : 2;
  for (let x = -6; x <= 6; x++) {
    const h = round(bh * sqrt(max(0, 1 - (x / 6) ** 2)));
    for (let k = 0; k <= h; k++) p.px(bx + x, -22 - k + (deep ? 2 : 3), k === h ? (rand(x, f, 61) < 0.4 ? WHITE : PUS[5]) : PUS[4]);
    if (h) p.px(bx + x, -23 - h + (deep ? 2 : 3), INK);
  }
  if (deep) { p.px(bx - 1, -21, HOLLOW); p.px(bx, -21, HOLLOW); p.px(bx + 1, -21, INK); p.px(bx + 4, -19, PUS[5]); p.px(bx + 4, -18, PUS[4]); }
  p.glow(mx + 8, -5, 7, PUS[5], 0.18);
  // the hook: a curl over its back, round and down behind it, the way it will spin, inked so it holds against the wall
  const hx = 0, hy = -35, rr = 7;
  const pts = [];
  for (let i = 0; i <= 28; i++) { const a = -0.15 + (i / 28) * (PI + 0.15); pts.push([round(hx + cos(a) * rr), round(hy - sin(a) * rr)]); }
  for (const [x, y] of pts) { p.px(x, y - 1, INK); p.px(x, y + 1, INK); }
  for (const [x, y] of pts) p.px(x, y, GREEN[4]);
  for (const [x, y] of pts.slice(0, 12)) p.px(x, y, GREEN[3]);
  // its head: pointing down and back
  const [ex, ey] = pts[pts.length - 1];
  for (const [dx, dy] of [[0, 1], [0, 2], [-1, 1], [-2, 0], [1, 1], [2, 0]]) { p.px(ex + dx, ey + dy + 1, INK); }
  for (const [dx, dy] of [[0, 1], [0, 2], [0, 3], [-1, 1], [1, 1], [-2, 0], [2, 0]]) { p.px(ex + dx, ey + dy + 1, INK); }
  for (const [dx, dy] of [[0, 1], [0, 2], [-1, 1], [1, 1]]) p.px(ex + dx, ey + dy, f === 2 ? WHITE : GREEN[5]);
  p.light(hx, hy - 2, GREEN[4], f === 2 ? 0.9 : 0.6);
}

// ── The shell left after ───────────────────────────────────────────────────────
function shell(p, f) {
  const dry = f >= 2, crumble = f >= 3;
  // the lymph stain fanned out behind it where it kicked: pale and wet, raked into streaks, dulling as it soaks in
  const st = [PUS[3], PUS[3], PUS[2], PUS[2]][f], sa = [0.5, 0.5, 0.42, 0.34][f];
  veil(p, -46, -6, -4, 0, (x, y) => {
    const X = (x + 18) / 22, Y = (y + 1.5) / 4.5, d = X * X + Y * Y;
    if (d > 1 + noise(x * 0.4, 21) * 0.25 || y > 0) return;
    // streaks fanned back where the legs raked it
    const streak = (x * 0.5 - y * 1.6 + 60) % 3 < 1;
    return streak ? [dry ? PUS[2] : PUS[4], sa + 0.12] : [st, sa];
  });
  // beads of it thrown back, standing on the sand, then dried flecks
  for (let i = 0; i < 9; i++) { const x = -44 + rand(i, 31) * 38, y = -2 - rand(i, 32) * 4; p.px(x, y, dry ? PUS[2] : PUS[i % 2 ? 5 : 4]); if (!dry) p.px(x, y + 1, PUS[2]); }
  // the body: slumped flat and burst along its back, a pale empty skin
  const S = { cx: -3, cy: -6, rx: 14, ry: 6 };
  p.ellipse(S.cx, S.cy, S.rx + 1, S.ry + 1, INK);
  p.shade(S.cx - S.rx, S.cy - S.ry, S.cx + S.rx, S.cy + S.ry, (x, y) => {
    const X = (x - S.cx) / S.rx, Y = (y - S.cy) / S.ry, d = hypot(X, Y);
    if (d > 1) return;
    if (crumble && rand(round(x), round(y), 9) < 0.35 + 0.1 * abs(X)) return;
    // the burst: dark and empty inside, its wet lining turned out along the split, drying dull
    if (Y < -0.1 && abs(X) < 0.7) {
      if (Y < -0.55 && !dry) return rand(round(x), 2) < 0.6 ? PUS[4] : PUS[5];
      return dry ? (rand(round(x), 1) < 0.5 ? SKIN[1] : HOLLOW) : rand(round(x), round(y)) < 0.2 ? PUS[3] : HOLLOW;
    }
    // its rim stays lit, so it never sinks into the sand
    if (d > 0.82 && Y < 0.3) return dry ? SKIN[3] : SKIN[4];
    const l = -Y * 0.6 + sqrt(max(0, 1 - d * d)) * 0.4;
    const i = l > 0.5 ? 4 : l > 0.1 ? 3 : 2;
    return dry ? SKIN[max(2, i - 1)] : SKIN[i];
  });
  // torn rim of the split, curled, wet on its inner edge while fresh
  for (let x = -12; x <= 7; x++) if (rand(x, 8) < 0.6 && !(crumble && rand(x, 10) < 0.5)) {
    const y = -12 - (rand(x, 12) < 0.3 ? 1 : 0);
    p.px(x, y, dry ? SKIN[3] : SKIN[5]); p.px(x, y - 1, INK);
    if (!dry) p.px(x, y + 1, PUS[4]);
  }
  // the head, fallen forward, teeth still in it
  p.ellipse(13, -3, 4, 3, INK); p.ellipse(13, -3, 3, 2, dry ? SKIN[3] : SKIN[4]);
  p.px(14, -4, dry ? HOLLOW : WHITE);
  for (let i = 0; i < 3; i++) p.px(14 + i, -1, i % 2 ? INK : BONE[dry ? 3 : 5]);
  // the hind leg lying flat back; it twitches, lifting once, then lies
  const tw = [-2, -6, 0, 0][f];
  stick(p, [[-10, -6], [-22, -9 + tw], [-34, -2 + tw * 0.4], [-40, -1]], dry ? SKIN[2] : SKIN[4]);
  spines(p, -22, -9 + tw, -34, -2 + tw * 0.4, 4, dry ? SKIN[2] : SKIN[3]);
  stick(p, [[-8, -7], [-19, -11], [-30, -4]], SKIN[2]);
  // wet glints on the lining, and a drip
  if (!dry) {
    for (const [x, y] of [[-7, -11], [-1, -12], [4, -11], [-10, -9]]) { p.px(x, y, WHITE); p.light(x, y, WHITE, 0.4); }
    for (let k = 0; k < 2 + f; k++) p.px(-14, -5 + k, k === 1 + f ? PUS[5] : PUS[4]);
  }
  // crumbling: flakes lifting off it
  if (crumble) for (let i = 0; i < 12; i++) { const x = -16 + rand(i, 1) * 32, y = -10 - rand(i, 2) * 10; p.px(x, y, rand(i, 3) < 0.5 ? SKIN[3] : SKIN[4]); p.px(x + 1, y, SKIN[1]); }
}

// ── The torn back ──────────────────────────────────────────────────────────────
// Up on the cricket's own back, toward its abdomen: a lengthwise rip along the seam. Two curled flaps of its amber skin
// peel apart, inked, and between them the soft one's back bulges up wet and pale, glistening more as the rip widens;
// by the last frame its head is pushing out at the front end with a wet eye and its feelers unfolding.
function backsplit(p, f) {
  const cx = -7, cy = -56; // the seam, on its back toward the abdomen (feet at y = 0)
  const open = [0.15, 0.45, 0.75, 1][f];
  const rx = 9 + 14 * open, deep = 1 + 7 * open;
  for (let x = -ceil(rx); x <= ceil(rx); x++) {
    const xr = x / rx;
    // fatter toward the front, where the head comes; ragged all along
    const e = sqrt(max(0, 1 - xr * xr)) * (0.8 + 0.2 * xr);
    if (e <= 0.05) continue;
    const X = cx + x, g = e * deep, jag = (rand(x, 54) - 0.5) * 2 * open;
    if (f === 0) {
      p.px(X, cy, abs(xr) < 0.6 ? WHITE : GREEN[4]);
      p.px(X, cy - 1, HUSK[5]); p.px(X, cy + 1, HUSK[3]); p.px(X, cy - 2, INK); p.px(X, cy + 2, INK);
      continue;
    }
    // the upper flap lifts and curls back over, the lower one peels down the flank
    const up = cy - round(g * 0.75 + jag), dn = cy + round(g * 0.45 - jag * 0.5);
    // inside the rip: the wet pale bulge of the soft one's back, ringed, dark only at the torn edges
    for (let y = up; y <= dn; y++) {
      const v = (y - up) / max(1, dn - up);
      let c = y === up || y === dn ? HOLLOW : v < 0.3 ? PUS[5] : v < 0.7 ? PUS[4] : PUS[3];
      if (y > up && y < dn && (x + 40) % 5 === 0) c = v < 0.3 ? PUS[4] : PUS[2]; // its soft segments
      if (y === up + 1 && rand(x, f, 51) < 0.35) c = WHITE; // glistening along its crown
      p.px(X, y, c);
    }
    // strings of lymph still joining the flaps across the gap as they part
    if (f < 3 && rand(x, f, 55) < 0.12) for (let y = up; y <= dn; y++) p.px(X, y, (y + x) % 2 ? PUS[5] : PUS[4]);
    // the flaps: curled skin, lit on the curl, inked round, torn into tongues here and there
    const cu = 1 + (e > 0.4 ? round(open * 2) : 0) + (rand(x, 52) < 0.3 ? 1 : 0) + (rand(x, 56) < 0.15 * open ? 2 : 0);
    for (let k = 1; k <= cu; k++) p.px(X, up - k, k === cu ? HUSK[5] : k === 1 ? HUSK[2] : HUSK[4]);
    p.px(X, up - cu - 1, INK);
    const cd = 1 + (e > 0.5 ? round(open * 1.5) : 0) + (rand(x, 57) < 0.15 * open ? 1 : 0);
    for (let k = 1; k <= cd; k++) p.px(X, dn + k, k === cd ? HUSK[4] : HUSK[1]);
    p.px(X, dn + cd + 1, INK);
  }
  // glints on the bulge, wetter as it widens
  if (f >= 2) for (let i = 0; i < 2 + f; i++) { const x = cx - rx * 0.6 + rand(i, f, 53) * rx * 1.2; p.px(x, cy - round(deep * 0.35), WHITE); p.light(x, cy - deep * 0.35, WHITE, 0.5); }
  // the soft one's head pushing out at the front end: a pale wet knob, a wet black eye, feelers unfolding
  if (f === 3) {
    const hx = cx + rx - 4, hy = cy - 5;
    p.disc(hx, hy, 3.4, PUS[5], 0.95);
    p.px(hx + 1, hy - 1, INK); p.px(hx + 2, hy - 2, WHITE); p.px(hx + 2, hy + 1, BONE[5]);
    p.polyline([[hx + 1, hy - 3], [hx + 4, hy - 9], [hx + 1, hy - 15], [hx - 6, hy - 17]], PUS[4]);
    p.polyline([[hx - 1, hy - 3], [hx - 3, hy - 8], [hx - 10, hy - 10]], PUS[3]);
  }
  // lymph running down its flank, a bead at each end
  if (f) for (const [x, l] of [[cx - 9, 1 + f * 2], [cx + 1, f * 2], [cx + 10, f + 1]]) for (let k = 0; k < l; k++) p.px(x, cy + round(deep * 0.45) + 3 + k, k === l - 1 ? PUS[5] : PUS[3]);
  p.glow(cx, cy - 2, 6 + rx * 0.5, f ? PUS[5] : GREEN[4], f ? 0.12 + open * 0.15 : 0.45);
}

// ── The animations ─────────────────────────────────────────────────────────────
export const ANIMS = [
  {
    id: 'cricket.backsplit', size: [64, 48], origin: [32, 80], fps: 10, frames: 4, loop: false, light: 0.6,
    draw(p, t) { backsplit(p, min(3, round(t * 10))); },
  },
  {
    id: 'cricket.instar', size: [48, 24], origin: [24, 23], fps: 18, frames: 4, loop: true, light: 0.5,
    draw(p, t) { instar(p, (t * 18) / 4); },
  },
  {
    // f0 just shed and wet; f1 dry and still; f2-4 the spin (f3 the head wrung round to look behind as it starts, f4
    // end-on in a smear, f2 the head jerked back as it comes round); f5 the seam cracking green, the last moment before the kick
    id: 'cricket.husk', size: [64, 40], origin: [32, 39], fps: 10, frames: 6, loop: false, light: 0.6,
    draw(p, t) {
      const f = min(5, round(t * 10));
      if (f === 4) return spin(p);
      husk(p, { wet: f === 0 ? 1 : 0, head: f === 2 ? 1 : f === 3 ? 2 : 0, crack: f === 5 ? 1 : 0, legs: 'rest' });
    },
  },
  {
    // f0 the hero frame, the legs mid-fling as white-hot streaks over a thin wash; f1 flung out; f2-4 held, sawing,
    // three smeared copies of the spined leg over the green; f5 drawn back, spent
    id: 'cricket.kick', size: [96, 40], origin: [56, 39], fps: 10, frames: 6, loop: false, light: 0.6,
    draw(p, t) {
      const f = min(5, round(t * 10));
      if (f < 5) fan(p, f, f === 0);
      if (f === 0) streaks(p);
      // three smeared copies of the leg across the blur, sliding along it frame by frame as it saws
      if (f >= 1 && f < 5) [-1.6, 0, 1.6].forEach((q, i) => smearLeg(p, 0.3 + 0.22 * i + 0.06 * (f % 2), q * (f % 2 ? 1 : -1), SKIN[3 + i], 0.8));
      husk(p, { legs: f === 0 ? 'swing' : f === 5 ? 'fold' : 'kick', q: [0, 0, 1, -1, 0.5, 0][f], head: f === 5 ? 0 : 1, spurt: f === 0, crack: f > 0 && f < 5 ? 0.5 : 0 });
      if (f > 0 && f < 5) rake(p, f, 6);
      if (f === 0) sparkle(p, -3, -20, 6, WHITE, GREEN[4], 0.8);
    },
  },
  {
    // f0 dim, f1 bright, f2 white-hot; f3 only the dashed outline of where a husk about to spin will kick next (only in
    // the moment before it spins: until then that ground is the gap the soft one sits in, and stays bare)
    id: 'cricket.mark', size: [112, 32], origin: [56, 31], fps: 10, frames: 4, loop: false, light: 0.5,
    draw(p, t) {
      const f = min(3, round(t * 10)), lv = f;
      if (f === 3) return ghostBox(p, -48, -6, -26);
      markBox(p, -48, -6, -26, lv);
      legPrint(p, lv);
      // the seam's frame, under the husk
      p.rect(-8, -26, 16, 2, INK); p.rect(-8, -24, 2, 24, INK); p.rect(6, -24, 2, 24, INK);
      p.rect(-6, -24, 12, 1, lv ? WHITE : GREEN[4]); p.rect(-6, -23, 1, 23, GREEN[lv ? 4 : 3]); p.rect(5, -23, 1, 23, GREEN[lv ? 4 : 3]);
      if (lv === 2) p.glow(-27, -14, 12, GREEN[4], 0.35);
    },
  },
  {
    // f0, f1: the soft one's hind end wriggling out of a husk's mouth; f2: nearly in, the husk's back bulging
    id: 'cricket.burrow', size: [64, 48], origin: [24, 45], fps: 12, frames: 3, loop: false, light: 0.5,
    draw(p, t) { burrow(p, min(2, round(t * 12))); },
  },
  {
    id: 'cricket.lymph', size: [64, 64], origin: [32, 56], fps: 20, frames: 6, loop: false, light: 0.6, seed: 5,
    create(o) {
      const R = new Rng(o.seed), bits = new Bits({ ground: () => 0 }), lights = new Lights();
      const drops = [];
      // lymph and ichor spat up and back out of the split seam
      for (let i = 0; i < 30; i++) {
        const a = -PI / 2 - R.range(-0.45, 1.2), sp = R.range(80, 200);
        drops.push({ x: R.range(-12, 6), y: -19 + R.range(-1, 1), vx: cos(a) * sp, vy: sin(a) * sp, s: R.chance(0.45) ? 2 : 1, c: R.chance(0.35) ? GREEN[4] : R.chance(0.5) ? PUS[5] : PUS[4], life: R.range(0.2, 0.3) });
      }
      // flakes of the old skin, tumbling
      for (let i = 0; i < 7; i++) bits.add({ kind: B.SHARD, x: R.range(-10, 6), y: -20, vx: R.range(-70, 35), vy: R.range(-150, -70), a: R.range(0, 6), va: R.range(-20, 20), s: R.range(2, 3.5), c: R.pick([SKIN[4], SKIN[5], SKIN[3]]), g: 0.7, life: 0.3 });
      lights.add(-3, -20, 24, GREEN[4], 0.9, 0.18);
      let t = 0;
      return {
        update(dt) {
          t += dt;
          for (const d of drops) {
            d.vy += 640 * dt; d.vx -= d.vx * 1.1 * dt;
            d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
            if (d.y > 0) { d.y = 0; d.vy *= -0.2; d.vx *= 0.4; }
            if (abs(d.x) > 29 || d.y < -54) d.life = 0;
          }
          bits.update(dt); lights.update(dt);
        },
        draw(p) {
          if (t < 0.06) { sparkle(p, -3, -20, 7 - t * 50, WHITE, GREEN[4], 0.9); p.disc(-3, -19, 4, WHITE, 0.6); }
          for (const d of drops) {
            if (d.life <= 0) continue;
            const sp = hypot(d.vx, d.vy), L = min(4, sp * 0.025);
            const ux = d.vx / (sp || 1), uy = d.vy / (sp || 1);
            p.line(d.x - ux * L, d.y - uy * L, d.x, d.y, scale(d.c, 0.7));
            p.px(d.x, d.y, d.c);
            if (d.s > 1) { p.px(d.x + 1, d.y, d.c); p.px(d.x, d.y + 1, scale(d.c, 0.6)); }
          }
          bits.draw(p); lights.draw(p);
        },
      };
    },
  },
  {
    // f0 slumped and burst, wet; f1 a last twitch; f2 dried dull; f3 crumbling
    id: 'cricket.shell', size: [72, 24], origin: [50, 23], fps: 2.5, frames: 4, loop: false, light: 0.3,
    draw(p, t) { shell(p, min(3, round(t * 2.5))); },
  },
];

/** A husk spinning round, end-on: the sack seen from behind, both thighs splayed, a smear either way. */
function spin(p) {
  // the smear it leaves either way as it whips round
  for (const [y, l] of [[-22, 8], [-17, 14], [-12, 12], [-7, 9]]) {
    veil(p, -10 - l, y, -9, y, () => [SKIN[4], 0.45]);
    veil(p, 9, y + 1, 10 + l, y + 1, () => [SKIN[3], 0.45]);
  }
  for (const s of [-1, 1]) {
    limb(p, s * 3, -10, s * 11, -25, 5, 3, SKIN.slice(1));
    stick(p, [[s * 11, -25], [s * 15, -2], [s * 18, 0]], SKIN[3]);
  }
  p.ellipse(0, -12, 9, 9, INK);
  // the sack end-on, its rings as bands, the split dark down its top
  p.shade(-8, -20, 8, -4, (x, y) => {
    const d = hypot(x, y + 12) / 8;
    if (d > 1) return;
    if (abs(x) < 1.2 && y < -15) return HOLLOW;
    const l = -(y + 12) / 8 * 0.7 - x / 8 * 0.2;
    return SKIN[(floor(y + 40) % 3 === 0 ? -1 : 0) + (l > 0.35 ? 5 : l > -0.1 ? 4 : l > -0.5 ? 3 : 2)];
  });
  p.polyline([[0, -20], [-6, -28], [-16, -31]], SKIN[4]);
  p.polyline([[0, -20], [7, -27], [17, -30]], SKIN[3]);
}

