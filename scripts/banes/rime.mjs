// The Widow of Rime's bane (T-165): she still sends flowers. Written frame by frame on PixelFX core: a lily of the
// valley in frosted glass as wide as a coffin's end, its two glass rims bright (what hurts), its lace dome dim, a dead
// husband's tooth hung inside for a clapper on a thread of vein; the stem of frozen veins it hangs from; the landing
// mark (two brackets where the rims will stand, the empty shelter between them and the tooth she flicked into the
// sand); the frost to come, the hard frost with its blood beads, and the crust it leaves; and the bell ringing apart.
// src/game/combat/banes/rime.ts places them.
import { Particles, Bits, Lights, P, B, Rng, crystal, sparkle, hex, clamp, rand, TAU } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, floor, round, sqrt, PI } = Math;
const H = hex;

// ── Colour: her indigo-to-ice ramp, bruise for the frozen blood in her veins, old bone for the teeth ─────────────
const INK = H('#100e24');
const NIGHT = H('#171532');
const IND = H('#2b2c5c');
const DUSK = H('#455a96');
const STEEL = H('#699bd2');
const CYAN = H('#61ddff');
const ICE = H('#83f4ff');
const PALE = H('#c6f6ff');
const FROST = H('#eeffff');
const WHITE = H('#ffffff');
const BRUISE = H('#7a3e5e');
const BRUISE_D = H('#46203f');
const BRUISE_L = H('#b8708c');
const BONE = ['#2e2925', '#5e574c', '#9a917c', '#d0c6ac', '#f0e8d2'].map(H);
const ROT = H('#5b3b2c');
const SPENT = ['#1d1b33', '#3c4366', '#5f6e94', '#8c9cbc', '#b9c6da'].map(H);
const NEEDLE = ['#100e24', '#2b2c5c', '#455a96', '#61ddff', '#83f4ff', '#c6f6ff', '#eeffff'];
const NEEDLE_BACK = ['#100e24', '#1d1b3c', '#2b2c5c', '#3f5590', '#5b8fc4', '#7fb4d8', '#a6cfe6'];

/** Keeps whatever an animation paints inside its own canvas. */
function clip(p, [w, h], [ox, oy]) {
  if (p.__rimeClip) return p;
  const x0 = round(p.tx) - ox, y0 = round(p.ty) - oy;
  const ok = (sx, sy) => sx >= x0 && sy >= y0 && sx < x0 + w && sy < y0 + h;
  for (const k of ['put', 'add', 'blendPx']) {
    const f = p[k];
    p[k] = function (sx, sy, c, a) { if (ok(sx, sy)) f.call(this, sx, sy, c, a); };
  }
  p.__rimeClip = true;
  return p;
}

/** An animation drawn frame by frame: fn(p, f) for its frame f. */
const frames = (id, size, origin, fps, n, fn, o = {}) => ({
  id, size, origin, fps, frames: n, light: o.light ?? 0.55, seed: o.seed ?? 1,
  draw(p, t) { fn(clip(p, size, origin), min(n - 1, round(t * fps))); },
});

/** A small sprite of points: [[x, y, colour], ...]. */
const dots = (p, list, dx = 0, dy = 0, flip = false) => { for (const [x, y, c] of list) p.px(flip ? -1 - x - dx : x + dx, y + dy, c); };

// ── The tooth: a dead husband's molar, 7 x 10, crown up with its two cusps, two roots down ─────────────────────────
// Rows from the cusps (0) to the root tips (9); columns -3..3. The roots stand 3 px apart.
const MOLAR = [
  [-2, -1, 1, 2], [-3, -2, -1, 0, 1, 2, 3], [-3, -2, -1, 0, 1, 2, 3], [-3, -2, -1, 0, 1, 2, 3], [-3, -2, -1, 0, 1, 2, 3],
  [-2, -1, 0, 1, 2], [-3, -2, -1, 1, 2, 3], [-3, -2, 2, 3], [-3, -2, 2, 3], [-3, 3],
];
const inMolar = (dx, r) => r >= 0 && r < MOLAR.length && MOLAR[r].includes(dx);
/** The molar, its cusps on row `top` (x its middle): an ink outline, lit from the left, a rotten pit in the crown
 *  (where a clapper's thread goes in), the roots stained with bruise where they were torn out. The last `buried`
 *  rows are left in the sand. */
function molar(p, x, top, buried = 0) {
  const rows = MOLAR.length - buried;
  for (let r = 0; r < rows; r++)
    for (const dx of MOLAR[r])
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]])
        if (!inMolar(dx + ox, r + oy) && r + oy < rows) p.px(x + dx + ox, top + r + oy, INK);
  for (let r = 0; r < rows; r++)
    for (const dx of MOLAR[r]) {
      let c = dx <= -2 ? BONE[4] : dx >= 2 ? BONE[2] : BONE[3];
      if (r === 5) c = dx < 0 ? BONE[3] : BONE[1];
      if (r >= 6) c = dx < 0 ? BONE[3] : BONE[2];
      if (r >= 8) c = r === 9 ? BRUISE : dx < 0 ? BRUISE_L : BRUISE;
      p.px(x + dx, top + r, c);
    }
  // The rotten pit, 2 x 2, and the light on the near cusp.
  for (const [dx, r] of [[1, 3], [2, 3], [1, 4], [2, 4]]) p.px(x + dx, top + r, r === 3 && dx === 1 ? BONE[0] : ROT);
  p.px(x - 2, top, WHITE);
  p.px(x - 3, top + 1, WHITE);
}
/** The tooth she flicks into the sand: the molar standing in it to its roots' tips, a bruise seeping round it. */
function fang(p, x, y) {
  for (const dx of [-5, -4, 4, 5]) p.px(x + dx, y + 1, BRUISE_D);
  for (let dx = -3; dx <= 3; dx++) p.px(x + dx, y + 1, dx === 0 ? BRUISE_L : BRUISE);
  molar(p, x, y - 7, 2);
}

// ── The bell ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Local: its mouth's middle at (0, 0) on the sand; rims at x -24..-19 and 18..23, from y -26 to -1 (what hurts);
// the lace dome above, y -44 to -27; the calyx to -48.
const BELL = [60, 66];
const BELL_O = [30, 63];
const domeHW = (y) => 7 + 17 * sqrt(max(0, 1 - ((y + 26.5) / 19) ** 2));

/**
 * Frame: 0-2 hanging (the clapper swinging), 3 white-hot before the drop, 4 falling, 5 the landing, 6 the spray, 7-8
 * set (the frozen veins in its rims pulsing). Hanging and falling, the dome and the body are see-through lace glass,
 * the crowd showing through; set, the sand inside lies in the bell's cold shadow. Only the rims are solid and bright.
 */
function bell(p, f) {
  const hot = f === 3 || f === 5;
  const set = f >= 5;
  const pulse = f === 1 || f === 8;
  const swing = [-3, 0, 3, 0, 0, 3, -3, 1, -1][f];
  const lift = f === 4 ? -4 : 0;
  // The rims, outer to inner: lit glass on the left, a pale ridge, then fading into the dark of the glass.
  const LW = hot ? [ICE, WHITE, WHITE, PALE, PALE, ICE] : [STEEL, ICE, PALE, ICE, CYAN, CYAN];
  const RW = hot ? [ICE, PALE, WHITE, PALE, ICE, CYAN] : [CYAN, CYAN, ICE, CYAN, CYAN, DUSK];

  // The fall: streaks of cold air left above it.
  if (f === 4)
    for (const [x, len] of [[-21, 16], [-14, 11], [-7, 8], [6, 9], [13, 13], [20, 15]]) {
      const top = -26 - (domeHW(-30) > abs(x) ? 18 : 6);
      for (let d = 0; d < len; d++) p.dot(x, top - d - 2, d < 3 ? PALE : STEEL, 1 - d / len);
    }

  // The calyx: three frozen sepals, bruised at the joint, and a stub of stem.
  for (let y = -53; y <= -44; y++) {
    const hw = y <= -50 ? 1 : y === -49 ? 2 : y === -48 ? 3 : y === -47 ? 4 : y === -46 ? 6 : y === -45 ? 7 : 6;
    for (let x = -hw - 1; x <= hw; x++) {
      const edge = x === -hw - 1 || x === hw || y === -53;
      const sepal = y >= -46 && (x === -hw || x === hw - 1);
      p.px(x, y, edge ? INK : sepal ? BRUISE_L : y <= -50 ? DUSK : x < -1 ? STEEL : x > 1 ? IND : BRUISE);
    }
  }
  // The dome: thin lace glass that never hurts. A 1-px DUSK edge, the dark of the glass at half strength between, lace
  // ribs down it and two rows of scallops across, the left shoulder catching the light.
  const ribAt = (hw) => [-0.74, -0.37, 0.37, 0.74].map((r) => round(r * hw - 0.5));
  for (let y = -45; y <= -27; y++) {
    const hw = domeHW(y), ribs = ribAt(hw);
    for (let x = -Math.ceil(hw) - 1; x <= Math.ceil(hw); x++) {
      const d = hw - abs(x + 0.5), left = x < 0;
      if (d < -0.6) continue;
      if (d < 0.5 || y === -45) { p.px(x, y, hot ? PALE : left ? STEEL : DUSK); continue; }
      if (left && d < 2.6 && y < -35 && y > -44) { p.px(x, y, hot ? WHITE : PALE); continue; }
      const k = (x + 64) % 4;
      const scallop = (y === -39 || y === -32) ? k === 1 || k === 2 : (y === -38 || y === -31) ? k === 0 || k === 3 : false;
      if (scallop) { p.px(x, y, hot ? WHITE : left ? PALE : STEEL); continue; }
      if (ribs.includes(x) && (y & 1)) { p.px(x, y, hot ? PALE : left ? STEEL : DUSK); continue; }
      p.blend(x, y, d < 1.6 ? (left ? STEEL : DUSK) : NIGHT, d < 1.6 ? 0.7 : 0.5);
      if (((x + y) & 3) === 0) p.blend(x, y, IND, 0.4);
    }
  }
  // The body between the rims: see-through glass while it hangs and falls; once set, the cold dark it keeps.
  for (let y = -26; y <= -1; y++)
    for (let x = -18; x <= 17; x++) {
      const e = min(x + 18, 17 - x);
      if (set) {
        let c = y >= -4 ? INK : y >= -10 ? NIGHT : e < 1 ? DUSK : e < 3 ? IND : NIGHT;
        if (y < -10 && e >= 3 && (x + 2 * y + 90) % 9 === 0) c = IND;
        p.px(x, y, c);
      } else if (e < 1) p.px(x, y, y < -4 ? DUSK : IND);
      else p.blend(x, y, NIGHT, e < 3 ? 0.6 : y > -6 ? 0.55 : 0.35);
    }
  // A lace hem across the body, and frost flowers sparse on the glass, so it reads as glass and stays thin.
  for (const [x, y] of [[-12, -22], [-6, -18], [9, -23], [13, -9], [-14, -8], [4, -20]]) { p.px(x, y, set ? DUSK : PALE); p.px(x + 1, y + 1, set ? IND : STEEL); p.px(x - 1, y + 1, set ? IND : STEEL); }
  for (let x = -17; x <= 16; x++) if ((x + 64) % 4 === 1 || (x + 64) % 4 === 2) p.px(x, -14, set ? DUSK : x < 0 ? STEEL : DUSK);
  // Frozen capillaries in the glass, as under skin: from the calyx over the shoulder, then branching down the sides.
  const VEIN = pulse ? BRUISE_L : BRUISE;
  const vein = (pts, col) => { for (let i = 1; i < pts.length; i++) p.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], col); };
  vein([[-2, -44], [-7, -40], [-12, -35], [-15, -29], [-16, -24], [-15, -19]], VEIN);
  vein([[-12, -35], [-9, -30], [-9, -25]], BRUISE_D);
  vein([[1, -44], [6, -41], [11, -36], [14, -30], [15, -23], [16, -17]], VEIN);
  vein([[11, -36], [7, -31], [8, -26], [6, -21]], BRUISE_D);
  for (const [x, y] of [[-12, -35], [11, -36], [-9, -30], [14, -30]]) p.px(x, y, pulse ? FROST : BRUISE_L);
  // The thread of vein, thickening to 2 px as it nears the tooth, and the tooth on it.
  const mt = -13 + lift;
  for (let y = -44; y < mt; y++) {
    const x = round(swing * clamp((y + 44) / 30));
    p.px(x, y, y % 4 === 0 ? BRUISE_L : BRUISE);
    if (y > mt - 9) { p.px(x + 1, y, BRUISE_D); p.px(x - 1, y, INK); p.px(x + 2, y, INK); }
  }
  molar(p, swing, mt);
  p.glow(swing, -9 + lift, 9, CYAN, hot ? 0.35 : 0.16);
  // The rims: thick glass walls, a vein frozen in each (swelling as it pulses), hairline cracks, a white line on top.
  for (let y = -26; y <= -1; y++) {
    for (let i = 0; i < 6; i++) {
      p.px(-24 + i, y, y === -26 ? WHITE : y === -25 ? (hot ? WHITE : PALE) : LW[i]);
      p.px(18 + i, y, y === -26 ? WHITE : y === -25 ? (hot ? WHITE : PALE) : RW[i]);
    }
    if (y > -24 && y % 9 !== 0 && !hot) {
      const lx = -21 + (sin(y * 0.55) > 0.25 ? 1 : 0), rx = 20 + (sin(y * 0.5 + 2) > 0.25 ? 1 : 0);
      const swell = pulse && (abs(y + 17) <= 1 || abs(y + 7) <= 1);
      p.px(lx, y, pulse ? (swell ? BRUISE_L : BRUISE) : y % 7 === 2 ? BRUISE_L : BRUISE);
      p.px(rx, y, pulse ? (swell ? BRUISE_L : BRUISE) : y % 7 === 5 ? BRUISE_L : BRUISE);
      if (swell) { p.px(lx + 1, y, BRUISE); p.px(rx - 1, y, BRUISE); }
    }
    p.px(-18, y, y < -4 ? DUSK : IND);
    p.px(17, y, y < -4 ? IND : NIGHT);
  }
  for (const [x, y] of [[-23, -19], [-22, -18], [-21, -17], [19, -11], [20, -10], [-24, -8], [-23, -7], [22, -21], [21, -20]]) p.px(x, y, hot ? PALE : WHITE);
  // The mouth: six lobes, the two at the sides curling back like nails, the front ones hanging.
  for (const x0 of [-14, -2, 10]) {
    for (const [dx, dy, c] of [[-2, -1, INK], [-1, -1, STEEL], [0, -1, PALE], [1, -1, STEEL], [2, -1, INK], [-1, 0, INK], [0, 0, FROST], [1, 0, INK], [0, 1, INK], [-1, -2, DUSK], [0, -2, STEEL], [1, -2, DUSK]]) p.px(x0 + dx, dy, c);
  }
  const curl = [[-25, -2, PALE], [-26, -2, PALE], [-26, -1, FROST], [-27, -1, FROST], [-28, -2, WHITE], [-28, -3, PALE], [-27, -4, STEEL]];
  for (const flip of [false, true]) {
    for (const [x, y] of curl) for (const [ox, oy] of [[-1, 0], [0, -1], [0, 1], [1, 0]]) {
      const xx = x + ox, yy = y + oy;
      if (yy <= 0 && xx < -24 && !curl.some(([cx, cy]) => cx === xx && cy === yy)) p.px(flip ? -1 - xx : xx, yy, INK);
    }
    dots(p, curl, 0, 0, flip);
  }
  // Light: cold along the rims, white-hot before the drop and as it lands.
  for (const x of [-21, 20]) p.glowLine(x, -25, x, -2, hot ? 7 : 5, hot ? PALE : CYAN, hot ? 0.55 : 0.22);
  p.glow(-10, -38, 8, PALE, 0.12);

  if (f === 5) {
    // The rims bite: a ring of rime shock on the sand, grit and flakes thrown up.
    for (let j = 0; j < 120; j++) {
      const g = (j / 120) * TAU, x = cos(g) * 29, y = sin(g) * 2.5;
      if (abs(x) > 17) p.px(x, y, y >= 0 ? WHITE : PALE);
    }
    sparkle(p, -21, -1, 4, PALE, WHITE, 0.6);
    sparkle(p, 20, -1, 4, PALE, WHITE, 0.6);
    for (const [x, y, c] of [[-27, -5, PALE], [-29, -8, STEEL], [-26, -9, WHITE], [26, -6, PALE], [28, -9, WHITE], [25, -10, STEEL], [-28, -3, NIGHT], [27, -3, NIGHT]]) p.px(x, y, c);
    p.glow(0, -2, 34, PALE, 0.5);
  } else if (f === 6) {
    for (const s of [-1, 1]) {
      p.disc(s * 27, -3, 3, PALE, (d) => 0.4 * (1 - d));
      for (const [x, y, c] of [[29, -4, PALE], [28, -7, WHITE], [29, -1, NIGHT], [27, -11, STEEL], [26, -14, PALE]]) p.px(s > 0 ? x : -1 - x, y, c);
      for (let x = 25; x <= 29; x++) p.px(s > 0 ? x : -1 - x, x === 27 ? 1 : 0, INK);
    }
  } else if (f >= 7) {
    for (const s of [-1, 1]) {
      for (const [x, y, c] of [[25, -1, PALE], [26, -1, STEEL], [25, -2, FROST]]) p.px(s > 0 ? x : -1 - x, y, c);
      for (let x = 25; x <= 28; x++) p.px(s > 0 ? x : -1 - x, x === 27 ? 1 : 0, INK);
    }
  }
}

// ── The stem: a wet sinew of frozen veins, two leaves like flayed skin, frozen blood swelling and dripping at its
// joints ────────────────────────────────────────────────────────────────────────────────────────────────────────
const STEM = [40, 128];
const STEM_O = [20, 127];
/** Where the sinew swells into a knot of frozen blood (px up from the bell's crown). */
const JOINTS = [-15, -34, -53, -72, -91, -110];
/** Frame 0-2 swaying (the drops at its joints swelling), 3 snapped taut, 4 a twitch (a kink jerks through it). */
function stem(p, f) {
  const taut = f === 3, twitch = f === 4;
  const s = [-1, 0, 1, 0, 0][f];
  const at = (y) => {
    const u = -y / 127;
    const lie = taut ? 2 * u : 7 * sin(u * PI * 0.85) * (1 - 0.35 * u) + s * 7 * u * u + 1.5 * u;
    return lie + (twitch ? 3 * sin(u * 24) * clamp(1 - abs(u - 0.3) * 4) : 0);
  };
  const fade = (y) => clamp((y + 127) / 34);
  // Leaves first, behind the stalk: flayed skin, a bruised midrib.
  for (const [yb, dir, len] of [[-44, 1, 26], [-78, -1, 24]]) {
    const xb = at(yb), tipx = xb + dir * (taut ? 6 : twitch ? 15 : 12 + s * dir * 2), tipy = yb - len;
    const pts = [];
    for (let i = 0; i <= len; i++) {
      const u = i / len, cx = xb + (tipx - xb) * u * u, cy = yb + (tipy - yb) * u, hw = 4.2 * sin(PI * min(1, u * 1.15)) * (1 - u * 0.3);
      pts.push([cx, cy, hw]);
    }
    for (const [cx, cy, hw] of pts)
      for (let x = floor(cx - hw - 1); x <= Math.ceil(cx + hw + 1); x++) {
        const e = hw - abs(x + 0.5 - cx);
        const a = fade(cy);
        if (e < -1) continue;
        p.dot(x, cy, e < 0 ? INK : abs(x + 0.5 - cx) < 0.7 ? BRUISE : (dir > 0 ? x + 0.5 < cx : x + 0.5 > cx) ? (e < 1 ? PALE : DUSK) : (e < 1 ? STEEL : IND), a);
      }
    for (let i = 4; i < len - 4; i += 5) {
      const [cx, cy] = pts[i];
      p.dot(cx - dir, cy - 1, BRUISE_L, fade(cy));
      p.dot(cx - 2 * dir, cy - 2, BRUISE_D, fade(cy));
    }
  }
  // The stalk: a sinew 5 px thick, wet (a pale sheen down its lit side), bruise in its core, a strand of brighter
  // blood twisting through it; at each joint it swells to 7.
  for (let y = 0; y >= -127; y--) {
    const x = round(at(y)), a = fade(y);
    const knot = JOINTS.some((j) => abs(y - j) <= 1);
    const hw = y > -4 ? 1 : knot ? 3 : 2;
    p.dot(x - hw - 1, y, INK, a);
    p.dot(x + hw + 1, y, INK, a);
    const ph = sin(((y + 300) / 6) * PI);
    const strand = round(ph * (hw - 0.5));
    for (let i = -hw; i <= hw; i++) {
      let c = i === -hw ? PALE : i === -hw + 1 ? STEEL : i === hw ? IND : i === hw - 1 ? BRUISE_D : BRUISE;
      if (i === strand && i > -hw) c = BRUISE_L;
      if (knot) c = i === -hw ? (JOINTS.includes(y + 1) ? FROST : BRUISE_L) : i === hw ? BRUISE_D : i === -hw + 1 ? BRUISE_L : BRUISE;
      p.dot(x + i, y, c, a);
    }
  }
  // Drops of blood hanging off the joints, swelling as it sways, shaken loose as it twitches.
  JOINTS.forEach((j, k) => {
    const x = round(at(j)) + 3, a = fade(j);
    const len = twitch ? 0 : taut ? 1 : 1 + ((f + k) % 3);
    for (let d = 1; d <= len; d++) {
      p.dot(x - 1, j + d, INK, a);
      p.dot(x + 1, j + d, INK, a);
      p.dot(x, j + d, d === len ? BRUISE_L : BRUISE_D, a);
    }
    p.dot(x, j + len + 1, INK, a);
    if (twitch) for (const [dx, dy, c] of [[3, 2, BRUISE], [5, 5, BRUISE_L], [-6, 3, PALE], [4, -3, PALE]]) p.dot(x + dx, j + dy, c, a);
  });
  if (taut) for (const y of [-10, -30, -50]) p.dot(round(at(y)) - 4, y, PALE, 0.8);
}

// ── The landing mark: where the rims will stand, how tall, and the empty shelter between ───────────────────────────
const MARK = [60, 40];
const MARK_O = [30, 37];
/** Frame 0 the tooth going in, 1-3 pulsing, 4 white-hot. */
function landmark(p, f) {
  const hot = f === 4, hit = f === 0, lv = f === 0 ? 2 : f - 1;
  // The shelter: a deep pool of shadow between the brackets, the tooth in it.
  for (let y = -21; y <= 0; y++)
    for (let x = -16; x <= 15; x++) {
      if (y <= -20 && (x === -16 || x === 15)) continue;
      p.px(x, y, y === -21 ? IND : y >= -2 ? INK : y < -16 ? NIGHT : (x + y) % 7 === 0 && y < -8 ? IND : NIGHT);
    }
  for (const [x0, x1, y] of [[-1, -13, 0], [0, 12, 0], [-1, -8, -2], [1, 9, -3], [0, -4, -4]]) p.line(x0, y === 0 ? 0 : -1, x1, y, hit ? PALE : DUSK);
  fang(p, 0, -1);
  if (hit) sparkle(p, 0, -8, 4, PALE, WHITE, 0.6);
  p.glow(0, -4, 8, CYAN, 0.12);
  // The brackets: 6 wide, 26 tall, a dark outline, a white line across their tops.
  const core = hot ? [PALE, WHITE, WHITE, WHITE, PALE, ICE] : [[DUSK, CYAN, ICE, ICE, CYAN, DUSK], [DUSK, CYAN, PALE, ICE, CYAN, DUSK], [STEEL, ICE, PALE, PALE, ICE, STEEL]][lv];
  for (const bx of [-24, 18]) {
    for (let y = -28; y <= 0; y++)
      for (let x = bx - 2; x <= bx + 7; x++) {
        const inside = x >= bx && x <= bx + 5 && y >= -26;
        if (!inside) { if (y < 0 || x < bx || x > bx + 5) p.px(x, y, INK); continue; }
        if (y === -26 || y === -25) p.px(x, y, WHITE);
        else p.px(x, y, (y + 1) % 5 === 0 && !hot ? (x === bx || x === bx + 5 ? INK : DUSK) : core[x - bx]);
      }
    // The frozen vein that will run up the rim, already showing through: it pulses with the mark.
    if (!hot)
      for (let y = -23; y <= -2; y++) {
        if ((y + 1) % 5 === 0) continue;
        const vx = bx + 2 + (sin(y * 0.55 + bx) > 0.2 ? 1 : 0);
        p.px(vx, y, lv === 2 && abs(y + 13) <= 2 ? BRUISE_L : BRUISE);
      }
    p.glowLine(bx + 2.5, -25, bx + 2.5, -1, hot ? 8 : 5, hot ? WHITE : CYAN, hot ? 0.6 : 0.2 + 0.08 * lv);
    // A chevron over it: it comes down here.
    const cy = -36 + (hot ? 2 : lv);
    for (let i = 0; i < 4; i++) {
      for (const x of [bx - 1 + i, bx + 6 - i]) {
        p.px(x, cy + i + 1, INK);
        p.px(x, cy + i, hot ? WHITE : lv === 2 ? PALE : ICE);
      }
    }
  }
}

// ── The frost to come: frost creeping over bruised skin on the open sand, teeth on top ──────────────────────────────
// Its pattern repeats every 16 px, so tiles set 16 px apart meet without a seam.
/** The tiles' width: as TILE in rime.ts. */
const TW = 96;
const BAND = [TW, 26];
const BAND_O = [0, 23];
/** A capillary in the skin, one turn of 16 px (it meets itself), and its branches. */
const CAPILLARY = [[[0, -7], [4, -5], [8, -9], [12, -6], [16, -7]], [[4, -5], [6, -2]], [[8, -9], [10, -12], [12, -13]], [[12, -6], [14, -4]]];
/**
 * Frame 0-1: the skin bruised dark under it, frost feathers creeping up it every 16 px (half strength, it waits);
 * 2-3: the last moment, the frost taken hold (white feathers every 8 px over ice), the capillaries swelling bright,
 * the teeth 2 px taller and twitching.
 */
function bandTile(p, f) {
  const bright = f >= 2;
  // The skin: bruised flesh below, blotched, a cold film of frost over its upper half; once the frost has it, ice.
  for (let x = 0; x < TW; x++)
    for (let y = -14; y <= -1; y++) {
      const u = x & 15;
      const blotch = ((u - 5) ** 2) / 9 + ((y + 5) ** 2) / 5 < 1 || ((u - 13) ** 2) / 5 + ((y + 3) ** 2) / 3 < 1;
      const grain = (x * 3 + y * 5) % 7 === 0;
      const film = y < -8 - ((u * 5) % 3);
      p.px(x, y, bright ? (blotch ? CYAN : grain ? PALE : ICE) : film ? (grain ? STEEL : DUSK) : blotch ? BRUISE : grain ? NIGHT : BRUISE_D);
    }
  // The capillaries under it.
  for (let x0 = 0; x0 < TW; x0 += 16)
    CAPILLARY.forEach((pts, j) => {
      for (let i = 1; i < pts.length; i++)
        p.line(x0 + pts[i - 1][0], pts[i - 1][1], x0 + pts[i][0], pts[i][1], bright ? (j ? BRUISE : BRUISE_L) : j ? BRUISE : BRUISE_L);
    });
  // The frost feathers: a spine 2 px thick leaning up to the right, barbs off it, a dark leading edge.
  for (let x0 = -16; x0 < TW + 16; x0 += bright ? 8 : 16) {
    const off = bright ? (f - 2) * 2 : 0;
    for (let j = 0; j <= 11; j++) {
      const x = x0 + j + off, y = -2 - j;
      p.px(x - 1, y, bright ? CYAN : INK);
      p.px(x, y, bright ? (j > 8 ? WHITE : PALE) : j > 7 ? PALE : ICE);
      p.px(x + 1, y, bright ? ICE : CYAN);
      if (j % 3 === 1) { p.px(x + 2, y + 1, bright ? PALE : ICE); p.px(x + 3, y + 1, bright ? ICE : STEEL); }
    }
  }
  // Hairline cracks through it.
  for (let x0 = 0; x0 < TW; x0 += 16) {
    p.line(x0 + 14, -14, x0 + 12, -10, INK);
    p.line(x0 + 2, -1, x0 + 3, -4, INK);
  }
  // Its edges: a light line on top, a dark one under, the ink outline round it.
  for (let x = 0; x < TW; x++) {
    p.px(x, -14, bright ? WHITE : (x & 3) === 0 ? STEEL : PALE);
    p.px(x, -1, bright ? STEEL : DUSK);
    p.px(x, -15, INK);
    p.px(x, -16, INK);
    p.px(x, 0, INK);
    p.dot(x, 1, INK, 0.5);
    // Teeth every 8 px, 2 px taller in the last moment.
    const k = x % 8;
    if (k >= 2 && k <= 4) {
      const big = bright ? (floor(x / 8) + f) % 2 === 0 : true;
      const th = (big ? 4 : 2) + (bright ? 2 : 0);
      const w = k === 3 ? th : th - 2;
      for (let j = 1; j <= w; j++) p.px(x, -16 - j, k === 3 ? (j === w ? WHITE : PALE) : bright ? PALE : ICE);
      p.px(x, -16 - w - 1, INK);
    }
    if (k === 1 || k === 5) p.px(x, -17, INK);
  }
  if (bright) p.glowLine(4, -8, TW - 5, -8, 7, CYAN, 0.28);
}

// ── The hard frost: a solid crust of ice on the open sand, dense hoarfrost needles off it (none over 15 px), white
// cores, dark rims, blood beads swelling and bursting between them ──────────────────────────────────────────────
const FROSTT = [TW, 26];
const FROST_O = [0, 23];
/** The needles of a tile: [x, h, w, lean], back row and front row. Bases at -4 (on the crust), tips at most 15 up. */
const NEEDLES = (() => {
  const front = [], back = [];
  for (let i = 0; i < 38; i++) front.push([1 + i * 2.55 + (rand(i, 3) - 0.5) * 1.2, 6.5 + rand(i, 5) * 4.5, 3.4 + rand(i, 7) * 1.6, (rand(i, 9) - 0.5) * 3]);
  for (let i = 0; i < 32; i++) back.push([2 + i * 3.05 + (rand(i, 13) - 0.5) * 1.5, 5 + rand(i, 15) * 5, 3.6 + rand(i, 17) * 1.4, (rand(i, 19) - 0.5) * 3]);
  return { front, back };
})();
const BEADS = [5, 17, 28, 40, 51, 60, 71, 83, 92];
/** Frame 0 the eruption, 1 full, 2-4 holding (beads swell and burst, leaving smears), 5 crackling. */
function frost(p, f) {
  const grow = f === 0 ? 0.7 : 1;
  const crack = f === 5;
  // A rime mat between the needles' feet, so the frost is a sheet and not a fence: rows -5 to -8, lace-holed.
  for (let x = 0; x < TW; x++) {
    const top = -8 + (rand(x, 23) < 0.3 ? 1 : 0);
    for (let y = top; y <= -5; y++) {
      if (y === top && rand(x, 29) < 0.25) continue;
      p.px(x, y, f === 0 ? FROST : y === top ? STEEL : (x + y) % 3 === 0 ? IND : DUSK);
    }
  }
  for (const [x, h, w, lean] of NEEDLES.back) crystal(p, x, -4, min(10, h) * grow * (crack ? 0.85 : 1), w, lean, NEEDLE_BACK, { white: f === 0 });
  for (let i = 0; i < NEEDLES.front.length; i++) {
    const [x, h, w, lean] = NEEDLES.front[i];
    crystal(p, x, -4, min(10.5, h) * grow * (crack && i % 3 === 0 ? 0.7 : 1), w, lean, NEEDLE, { white: f === 0, glint: f >= 1 && f <= 4 ? ((f * 0.3 + i * 0.37) % 1.4) : -1 });
  }
  // The crust they grow from: 4 px of solid ice on the sand, a pale skin on top, an ink line under.
  for (let x = 0; x < TW; x++) {
    for (let y = -4; y <= -1; y++) {
      const c = f === 0 ? (y === -4 ? WHITE : FROST) : y === -4 ? PALE : y === -3 ? ICE : y === -2 ? (rand(x, 41) < 0.3 ? PALE : ICE) : rand(x, 43) < 0.35 ? STEEL : CYAN;
      p.px(x, y, c);
    }
    p.px(x, 0, INK);
  }
  if (f === 0) {
    for (const x of [8, 30, 52, 76]) p.glow(x, -8, 16, WHITE, 0.45);
    return;
  }
  // Blood beads between the needles: frozen bruise welling up through the crust, swelling, then bursting in a breath
  // of violet vapour; each leaves a 2-px bruise smeared on the crust.
  const bead = (x, y, r) => {
    p.circle(x, y, r + 1, INK);
    p.circle(x, y, r, (d, ang) => (d > 0.6 && sin(ang) > 0 ? BRUISE_D : BRUISE));
    p.px(x - 1, y - 1, BRUISE_L);
    if (r >= 2) p.px(x - 1, y - 2, FROST);
  };
  for (let i = 0; i < BEADS.length; i++) {
    const x = BEADS[i], y = -6 - (i % 3) * 2, st = (f - 2 + i) % 3;
    if (f >= 2) for (const [dx, c] of [[-1, BRUISE], [0, BRUISE_D], [1, BRUISE]]) { p.px(x + dx, -3, c); p.px(x + dx - 1, -2, dx === 0 ? BRUISE : BRUISE_D); }
    if (f < 2 || crack) continue;
    if (st === 0) bead(x, y, 1.2);
    else if (st === 1) bead(x, y - 1, 2.3);
    else {
      p.disc(x, y - 4, 4, BRUISE_L, (d) => 0.5 * (1 - d * d));
      p.disc(x + 1, y - 6, 2.5, PALE, (d) => 0.35 * (1 - d));
      for (const [dx, dy] of [[-3, -1], [3, -2], [-2, -5], [2, -6], [0, -8], [-4, -4], [4, 0]]) p.px(x + dx, y + dy, dy < -4 ? BRUISE_L : BRUISE);
      p.px(x, y, BRUISE_D);
    }
  }
  if (crack)
    for (let x = 2; x < TW; x += 7) {
      p.line(x, -2, x + 2, -9, INK);
      p.px(x + 1, -10, WHITE);
    }
  for (const x of [10, 32, 54, 78]) p.glow(x, -8, 14, CYAN, 0.22);
}

// ── The crust: what the breath leaves, white frost lace going back to vapour, the bruises left in it ───────────────
const CRUST = [TW, 22];
const CRUST_O = [0, 19];
/** Frame 0-1: white lace 6-8 px tall, ice under it (held while the bells break); 2-5 going back to vapour, until only
 *  sparse dithered steel is left; the beads' bruise smears stay to the end. */
function crust(p, f) {
  const left = [1, 0.96, 0.78, 0.58, 0.4, 0.24][f];
  const TOP = [WHITE, PALE, ICE, STEEL, SPENT[3], SPENT[3]][f];
  const BODY = [[ICE, PALE], [ICE, CYAN], [CYAN, STEEL], [STEEL, DUSK], [SPENT[2], STEEL], [SPENT[2], SPENT[1]]][f];
  for (let x = 0; x < TW; x++) {
    p.px(x, 0, NIGHT);
    p.dot(x, 1, INK, 0.7);
    const top = -6 - (rand(x, 31) < 0.45 ? 1 : 0) - (rand(x, 37) < 0.25 ? 1 : 0);
    let shown = false;
    for (let y = top; y <= -1; y++) {
      if (y > top && y < -2 && (x * 2 + y * 3 + 64) % 7 === 0) continue; // the lace's holes
      if (rand(x, y + 50) > left + 0.12 && y < -1) continue; // gone to vapour
      const c = y === top ? TOP : y === -1 ? (f < 2 ? STEEL : SPENT[1]) : rand(x, y + 70) < 0.35 ? BODY[1] : BODY[0];
      if (f >= 4) p.dot(x, y, c, 0.7);
      else p.px(x, y, c);
      if (y === top) shown = true;
    }
    if (shown && f < 4) p.px(x, top - 1, INK);
  }
  // Broken stubs of the needles.
  for (let i = 0; i < NEEDLES.front.length; i++) {
    if (rand(i, 41) < 0.5) continue;
    const [x, h] = NEEDLES.front[i];
    const sh = round(h * (0.2 + 0.35 * rand(i, 43)) * left);
    if (sh < 2) continue;
    const lean = rand(i, 47) < 0.5 ? -1 : 1;
    for (let j = 0; j < sh; j++) {
      const xx = round(x) + (j > sh / 2 ? lean : 0);
      p.px(xx - 1, -8 - j, INK);
      p.px(xx, -8 - j, j === sh - 1 ? TOP : BODY[0]);
      p.px(xx + 1, -8 - j, INK);
    }
    p.px(round(x) + (sh > 2 ? lean : 0), -8 - sh, INK);
  }
  // The bruises the beads left, frozen into it.
  for (const x of BEADS) for (const [dx, dy, c] of [[-1, -2, BRUISE], [0, -2, BRUISE_D], [1, -2, BRUISE], [-2, -1, BRUISE_D], [0, -1, BRUISE]]) {
    if (f >= 4) p.dot(x + dx, dy, c, 0.75);
    else p.px(x + dx, dy, c);
  }
  // Going back to vapour.
  if (f >= 1 && f <= 4)
    for (const [x, d] of [[9, 0], [27, 1], [44, 2], [58, 0], [76, 1], [88, 2]]) p.disc(x + f, -9 - f - d, 2.5 + f * 0.4, f < 3 ? PALE : SPENT[4], (q) => 0.32 * (1 - q) * (1 - f / 5));
}

// ── The shattering: the bell rings once (her voice) and bursts into glass petals and teeth ──────────────────────
const SHAT = [96, 66];
const SHAT_O = [48, 63];
function shatterSim(o) {
  const R = new Rng(o.seed);
  const ground = () => 0;
  const bits = new Bits({ ground });
  const ps = new Particles({ rng: R, ground, sparks: ['#ffffff', '#c6f6ff', '#83f4ff', '#61ddff'], haze: '#83f4ff' });
  const lights = new Lights();
  const glass = ['#61ddff', '#83f4ff', '#c6f6ff', '#455a96', '#eeffff'];
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1, onRim = i < 14;
    const x = onRim ? side * R.range(18, 24) : R.range(-18, 18), y = onRim ? R.range(-24, -2) : R.range(-42, -28);
    bits.add({ kind: B.SHARD, x, y, vx: x * R.range(1.6, 3.2) + side * R.range(4, 18), vy: R.range(-150, -40) + (onRim ? 0 : -30), a: R.range(0, TAU), va: R.range(-24, 24), s: R.range(2, 5), c: glass[i % glass.length], drag: 1.2, bounce: 0.3, life: 6 });
  }
  const BONER = ['#2e2925', '#5e574c', '#9a917c', '#d0c6ac', '#f0e8d2'];
  bits.add({ kind: B.CHUNK, x: 0, y: -8, vx: R.range(-20, 20), vy: -110, a: 0.4, va: 9, s: 2.2, ramp: BONER, drag: 1, bounce: 0.35, life: 6 });
  for (const s of [-1, 1]) bits.add({ kind: B.CHUNK, x: s * 10, y: -20, vx: s * R.range(30, 50), vy: -90, a: 1, va: s * 12, s: 1.5, ramp: BONER, drag: 1, bounce: 0.3, life: 6 });
  for (let i = 0; i < 7; i++) bits.add({ kind: B.DRIP, x: R.range(-3, 3), y: R.range(-60, -48), vx: R.range(-6, 6), vy: R.range(0, 40), c: i % 2 ? '#1a0f1e' : '#46203f', life: 3 });
  for (let i = 0; i < 26; i++) {
    const g = R.range(0, TAU), sp = R.range(30, 90);
    ps.spawn(P.FLAKE, R.range(-20, 20), R.range(-40, -4), cos(g) * sp, sin(g) * sp - 30, R.range(0.3, 0.62), i % 3 ? '#c6f6ff' : '#ffffff', R.range(1, 2));
  }
  for (let i = 0; i < 6; i++) ps.spawn(P.VAPOUR, R.range(-18, 18), R.range(-8, -2), R.range(-24, 24), R.range(-14, -4), R.range(0.3, 0.55), '#83f4ff', R.range(1.5, 2.5));
  for (let i = 0; i < 10; i++) ps.spawn(P.GRIT, R.range(-24, 24), -2, R.range(-50, 50), R.range(-120, -50), R.range(0.3, 0.5), i % 2 ? '#2b2c5c' : '#455a96');
  for (let i = 0; i < 4; i++) ps.spawn(P.STAR, R.range(-22, 22), R.range(-40, -10), 0, 0, R.range(0.2, 0.35), '#ffffff', 2, R.range(0, 0.2));
  for (const x of [-21, 20]) lights.add(x, -12, 16, PALE, 0.7, 0.2);
  let t = 0;
  return {
    update(dt) {
      const n = 4;
      for (let i = 0; i < n; i++) { bits.update(dt / n); ps.update(dt / n); lights.update(dt / n); }
      t += dt;
    },
    drawBack(p) {
      clip(p, SHAT, SHAT_O);
      // The print where it stood: the sand under the bell kept dark and unfrosted like a grave cut in the lace, a
      // bruise rim along it where the glass bit, the gouges of its rims, and the tooth left standing in it.
      for (let x = -24; x <= 23; x++) {
        const e = min(x + 24, 23 - x);
        const top = e < 1 ? -8 : -9;
        for (let y = top; y <= 0; y++) {
          const c = y === top ? (e < 2 || (x + 64) % 5 === 0 ? BRUISE_D : BRUISE) : y === top + 1 ? (x % 3 === 0 ? BRUISE_L : BRUISE_D) : y >= -1 ? INK : (x * 3 + y * 7 + 99) % 8 === 0 ? IND : NIGHT;
          p.px(x, y, c);
        }
      }
      p.ellipse(0, -1, 24, 2, IND);
      p.ellipse(-5, -2, 10, 1, DUSK);
      for (const x of [-24, 18]) for (let i = 0; i < 6; i++) { p.px(x + i, -1, INK); p.px(x + i, 0, INK); p.px(x + i, -2, i === 0 || i === 5 ? INK : BRUISE_D); }
      for (const [x, y] of [[-20, -8], [-9, -7], [13, -8], [5, -6]]) p.px(x, y, PALE);
      fang(p, 0, -1);
      p.px(-2, -5, BONE[4]);
      ps.draw(p, 'back');
    },
    draw(p) {
      clip(p, SHAT, SHAT_O);
      if (t < 0.03) {
        // It rings: the bell's glass goes to ice, cracked through from the tooth outward, the rims flashing white;
        // the sound goes out in rings; then it is in pieces.
        const inBell = (x, y) => y <= -1 && y >= -45 && abs(x + 0.5) <= (y < -26 ? domeHW(y) : 24);
        for (let y = -45; y <= -1; y++) {
          const hw = y < -26 ? domeHW(y) : 24;
          for (let x = -Math.ceil(hw); x < Math.ceil(hw); x++) {
            const e = hw - abs(x + 0.5);
            if (e < 0) continue;
            const rim = y > -27 && (x <= -19 || x >= 18);
            if (e < 1.1 || y === -45) p.px(x, y, rim ? WHITE : PALE);
            else if (rim) p.px(x, y, y < -24 ? WHITE : x === -21 || x === 20 ? WHITE : FROST);
            else { p.blend(x, y, ICE, 0.55); if (((x + y) & 3) === 0) p.blend(x, y, PALE, 0.5); }
          }
        }
        for (let i = 0; i < 9; i++) {
          const g = -PI * (0.08 + (0.84 * i) / 8) + (i % 2 ? 0.12 : -0.06);
          let x = 0, y = -9, px0 = 0, py0 = -9;
          for (let s = 0; s < 40 && inBell(round(x), round(y)); s++) {
            const kink = s % 6 === 5 ? (i % 2 ? 0.35 : -0.35) : 0;
            x += cos(g + kink);
            y += sin(g + kink);
            if (!inBell(round(x), round(y))) break;
            p.line(round(px0), round(py0), round(x), round(y), s < 3 ? STEEL : WHITE);
            px0 = x; py0 = y;
          }
        }
        molar(p, 0, -13);
        for (const x of [-21, 20]) p.glowLine(x, -25, x, -2, 8, WHITE, 0.6);
        p.glow(0, -9, 10, PALE, 0.3);
      }
      if (t < 0.2) for (const r of [20, 28, 35]) p.ring(0, -20, r + t * 45, 1, r === 20 ? PALE : STEEL, 0.45 * (1 - t / 0.2));
      bits.draw(p);
      ps.draw(p, 'front');
      lights.draw(p);
    },
  };
}

export const ANIMS = [
  frames('rime.bell', BELL, BELL_O, 12, 9, bell),
  frames('rime.stem', STEM, STEM_O, 6, 5, stem, { light: 0.4 }),
  frames('rime.landmark', MARK, MARK_O, 8, 5, landmark),
  frames('rime.band', BAND, BAND_O, 8, 4, bandTile, { light: 0.6 }),
  frames('rime.frost', FROSTT, FROST_O, 12, 6, frost, { light: 0.45 }),
  frames('rime.crust', CRUST, CRUST_O, 2.4, 6, crust, { light: 0 }),
  { id: 'rime.shatter', size: SHAT, origin: SHAT_O, fps: 16, frames: 12, light: 0.6, seed: 7, create: shatterSim },
];
