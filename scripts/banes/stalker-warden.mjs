// "Too many elbows" (T-165), the bane of the Usher of the Undercrown, drawn frame by frame on PixelFX core: a seam sewn
// shut in the air whose stitches pop one by one, the arm that comes out of it (one sewn segment at every angle, the elbows
// split and weeping), the hand with too many fingers that drives the needle in, the scrape, the scratch it leaves, and
// the seam sewing itself shut again. src/game/combat/banes/stalker-warden.ts places them; SEG, WRIST and POSE are the same
// there.
import { Rng, rand, clamp, hex, mix, cycle, fly, sparkle, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, round, floor, hypot, sqrt, PI } = Math;
const R = (l) => l.map(hex);
/** The Undercrown's violet, dark rim to white core: every warning is drawn in it. */
const VIO = R(['#0e0920', '#35236a', '#6f4cc0', '#b48cff', '#e4ddd6', '#ffffff']);
/** Grey skin a long time dead, a little violet in its shadows. */
const SKIN = R(['#0c0911', '#211b28', '#383040', '#564d5f', '#7b7283', '#a59ba6', '#d2c8c8']);
/** What weeps out of it. */
const ICH = R(['#0a0310', '#22073a', '#441268', '#7026a8', '#a65fe2']);
const STEEL = R(['#0a0b11', '#22242e', '#444753', '#747784', '#b1b3bc', '#efede6']);
const BRASS = R(['#2d1f2e', '#7a5636', '#b48a4e', '#ecd08a']);
const NAIL = R(['#241819', '#6a4f48', '#ad927f', '#e6d6c0']);
const SAND = R(['#2b1e15', '#4c3826', '#6c4f36', '#8f6f4c', '#b6936a']);
const THREAD = hex('#050308');
const DUST = hex('#9a8a7c');

// The same as in combat/banes/stalker-warden.ts.
const SEG = 22;
const WRIST = 34;
const POSE = { 3: [-6, 28], 4: [-20, 25], 5: [-26, 20] };
const SHORT = 8;
function laid(n) {
  const [t1, b] = POSE[n];
  const J = [[0, 0]];
  for (let k = 0; k < n; k++) {
    const t = ((t1 + k * b) * PI) / 180;
    J.push([J[k][0] + SEG * cos(t), J[k][1] + SEG * sin(t)]);
  }
  return J;
}

const at = (t, fps) => round(t * fps);
const norm = (x, y) => { const l = hypot(x, y) || 1; return [x / l, y / l]; };
const LIGHT = norm(-0.35, -1);

// ── One segment of the arm, at an angle: grey skin over a long bone, sewn round its middle to the next arm along. ──
function segment(p, th) {
  const c = cos(th), s = sin(th), nx = -s, ny = c, H = SEG / 2;
  const side = nx * LIGHT[0] + ny * LIGHT[1];
  const shape = (al, ac) => {
    const q = abs(al);
    if (q <= H) {
      const r = 2.25 + 1.05 * (q / H) ** 4;
      return { d: abs(ac) - r, v: ac / r, q };
    }
    const r = 3.3;
    const d = hypot(q - H, ac) - r;
    return { d, v: ac / r, q };
  };
  p.shade(-16, -16, 16, 16, (x, y, o) => {
    const al = x * c + y * s, ac = x * nx + y * ny, { d, v, q } = shape(al, ac);
    if (d > 1) return;
    if (d > 0) return SKIN[0];
    const lit = v * side;
    let i = lit > 0.62 && abs(v) < 0.9 ? 6 : lit > 0.2 ? 5 : lit > -0.22 ? 4 : lit > -0.62 ? 3 : 2;
    if (d > -0.75 && lit < 0) i = min(i, 1 + (lit > -0.5 ? 1 : 0));
    // The bone's knobs under the skin at both ends, catching the light.
    if (q > H - 3.2 && lit > -0.1) i = min(6, i + 1);
    // A crease of wrinkles before each knob, on the shadow side.
    if (abs(q - (H - 4.6)) < 0.5 && lit < 0.1 && lit > -0.8) i = max(1, i - 2);
    return SKIN[i];
  });
  // The suture round its middle: a crease and three stitches across it.
  const ax = (al, ac) => [al * c + ac * nx, al * s + ac * ny];
  p.line(...ax(-0.4, -2.2), ...ax(-0.4, 2.2), SKIN[1]);
  for (const k of [-1.7, 0, 1.7]) p.line(...ax(-1.4, k - 0.35), ...ax(1.2, k + 0.35), THREAD);
  p.px(...ax(1.6, side > 0 ? 2.2 : -2.2), SKIN[1]);
}

// ── An elbow: a knuckle sewn shut over a split that weeps. Frames 0-2 it snaps open, 3-5 it weeps. ──
function elbow(p, f) {
  const snap = f < 3, sq = f === 0 ? 0.85 : 1;
  if (snap) {
    // The puff of dust as it snaps open, swelling and thinning.
    const r = [3.5, 6, 8][f], a = [0.5, 0.32, 0.14][f];
    for (let i = 0; i < 6; i++) {
      const g = (i / 6) * 2 * PI + 0.4;
      p.disc(cos(g) * r * 0.8, sin(g) * r * 0.55 - 0.5, 1.8 + f * 0.7, DUST, a);
    }
  }
  p.shade(-6, -6, 6, 6, (x, y) => {
    const dx = x / (4.3 / sq), dy = y / (3.9 * sq), d = sqrt(dx * dx + dy * dy);
    if (d > 1.24) return;
    if (d > 1) return SKIN[0];
    const lit = -(dx * 0.55 + dy * 0.83);
    return SKIN[lit > 0.55 ? 6 : lit > 0.15 ? 5 : lit > -0.25 ? 4 : lit > -0.6 ? 3 : 2];
  });
  // The split across it: hot the moment it snaps, then wet dark violet.
  const open = f === 0 ? 0 : f === 1 ? 1 : 0.6;
  for (let x = -3; x <= 3; x++) {
    const y = round(x * 0.3);
    p.px(x, y, f === 0 ? (abs(x) < 2 ? WHITE : VIO[4]) : ICH[abs(x) === 3 ? 1 : 2]);
    if (open > 0.5 && abs(x) < 3) p.px(x, y + 1, ICH[1]);
    if (f !== 0 && (x === -1 || x === 1 + (f % 2))) p.px(x, y - (open > 0.5 ? 0 : 0), ICH[3]);
  }
  p.px(f % 2 ? -1 : 1, round((f % 2 ? -1 : 1) * 0.3), f === 0 ? WHITE : ICH[4]);
  // Two black stitches holding it.
  for (const x of [-2, 2]) {
    p.px(x - 1, round(x * 0.3) - 2, THREAD);
    p.px(x, round(x * 0.3) - 1, THREAD);
    p.px(x + 1, round(x * 0.3) + 1 + (open > 0.5 ? 1 : 0), THREAD);
  }
  if (f === 0) p.glow(0, 0, 7, VIO[3], 0.55);
  if (snap) {
    // Ichor flung from the split.
    for (let i = 0; i < 4; i++) {
      const g = -PI * (0.15 + 0.7 * rand(i, 31)), sp = 5 + rand(i, 32) * 4, q = f + 0.6;
      const x = cos(g) * sp * q * 0.7, y = sin(g) * sp * q * 0.6 + q * q * 0.9;
      if (f > 0) p.px(x, y, ICH[i % 2 ? 3 : 2]);
    }
  } else {
    // A drop swells at its lowest point, hangs, falls, and the next begins.
    const w = f - 3;
    p.px(0, 4, ICH[3]);
    if (w >= 1) p.px(0, 5, ICH[2]);
    if (w === 1) p.px(0, 6, ICH[3]);
    if (w === 2) { p.px(0, 9, ICH[3]); p.px(0, 10, ICH[1]); }
    p.light(0, 4, VIO[3], 0.25);
  }
}

// ── The seam in the air. Frames 0-6: the warning, a stitch popping at each; 7: it tears; 8-9: held open. ──
const STITCH_Y = [-17, -12, -7, -2, 3, 8, 13];
const POP = [3, 1, 5, 0, 6, 2, 4];
const POPPED = [0, 1, 2, 3, 4, 5, 7];
function seam(p, f, close = -1) {
  const Y0 = -22, Y1 = 18, YC = (Y0 + Y1) / 2, HL = (Y1 - Y0) / 2;
  const prof = (y) => { const u = (y + 0.5 - YC) / HL; return abs(u) >= 1 ? 0 : sqrt(1 - u * u); };
  const tell = f < 7 && close < 0, hero = f === 7, open = f >= 8;
  const shut = close >= 0;
  const G = shut ? [0.6, 0.2, 0, 0, 0, 0, 0, 0][close] : tell ? [0, 0, 0.4, 0.6, 1, 1.3, 1.8][f] : hero ? 4.6 : f === 8 ? 3.4 : 3.9;
  const Wd = shut ? [5, 4.8, 4.6, 4.4, 3.6, 2.6, 1.4, 0][close] : hero ? 6.4 : open ? 5.8 : 5;
  const fade = shut ? [1, 1, 1, 1, 0.9, 0.75, 0.5, 0][close] : 1;
  if (fade <= 0) return;
  // Light leaking from within, growing with the warning.
  const glowK = shut ? [0.25, 0.1, 0.04, 0, 0, 0, 0, 0][close] : tell ? 0.08 + f * 0.045 : hero ? 0.75 : f === 8 ? 0.3 : 0.4;
  if (glowK > 0) {
    p.glow(0, YC, 14, VIO[3], glowK * 0.8);
    p.glowLine(0, Y0 + 3, 0, Y1 - 3, hero ? 9 : 5, VIO[hero ? 4 : 3], glowK);
  }
  p.shade(-9, Y0 - 1, 9, Y1 + 1, (x, y, o) => {
    const pr = prof(y), w = Wd * pr, g = (G * pr) / 2, ax = abs(x);
    if (w <= 0.2 || ax > w + 1) return;
    o.a = fade;
    if (ax > w) return SKIN[0];
    if (ax < g) {
      // Inside the wound.
      if (hero) return ax < g - 1.6 ? WHITE : VIO[4];
      if (open) return ax > g - 1 ? VIO[3] : ax > g - 2 ? VIO[2] : (floor(y) + (f === 9 ? 1 : 0)) % 6 === 0 ? ICH[2] : ICH[0];
      if (shut) return ICH[1];
      return ax < 0.6 && G > 0.9 ? WHITE : VIO[f >= 4 ? 4 : 3];
    }
    if (G < 0.3 && ax < 0.5) return THREAD;
    // A lip: a rounded ridge, lit on its left, wet and dark where it meets the wound.
    const q = (ax - g) / max(0.6, w - g);
    const left = x < 0;
    if (q < 0.22) return open || hero ? ICH[2] : SKIN[1];
    if (q > 0.82) return SKIN[left ? 2 : 1];
    const hi = left ? (q < 0.55 ? 5 : 4) : q < 0.5 ? 3 : 2;
    return SKIN[shut ? max(1, hi - (close > 3 ? 2 : 1)) : hi];
  });
  // The stitches: those that hold, those that popped (loose ends), and the one popping now.
  const count = shut ? [0, 2, 4, 7, 7, 7, 7, 7][close] : tell ? POPPED[f] : 7;
  for (let j = 0; j < 7; j++) {
    const i = POP[j], y = STITCH_Y[i], w = Wd * prof(y);
    if (w < 1) continue;
    const holds = shut ? i < count : tell ? j >= count : false;
    const a = shut ? fade : 1;
    if (holds) {
      p.line(-w + 0.5, y - 1, w - 0.5, y + 1, THREAD, a);
      p.dot(-w + 0.5, y - 1, SKIN[0], a);
      p.dot(w - 0.5, y + 1, SKIN[0], a);
      if (shut && i === count - 1 && close < 4) p.dot(0, y, VIO[4], a);
      else p.dot(round(-w * 0.4), y - 1, SKIN[3], a);
    } else if (!shut) {
      // Snapped: the ends curl away from the wound; the one that just went throws a spark.
      p.line(-w, y - 1, -w - 1.5, y - 2.5, THREAD);
      p.line(w, y + 1, w + 1.5, y + 2.5, THREAD);
      if (tell && j === count - 1) sparkle(p, 0, y, 2, VIO[4], VIO[3], 0.35);
      if (open) p.px(round(w + 1.5), y + 3 + (f === 9 ? 1 : 0), THREAD);
    }
  }
  // Too many fingertips curling out of the gap in the last of the warning.
  if (tell && f >= 5) {
    const tips = f === 5 ? [-9, -3, 3, 9] : [-13, -9, -5, -1, 3, 7, 11];
    for (const [k, y] of tips.entries()) {
      const g = (G * prof(y)) / 2, L = f === 5 ? 2 + (k % 2) : 3 + (k % 3);
      for (let i = 0; i <= L; i++) p.px(round(g) + i, y + (i >= L - 1 ? 1 : 0), i === L ? NAIL[2] : SKIN[i < 2 ? 4 : 5]);
      p.px(round(g) + L, y + 2, SKIN[0]);
      p.px(round(g) + 1, y - 1, SKIN[0]);
    }
  }
  if (hero) {
    // It tears: threads fly, ichor spatters, white down its length.
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1, y = -18 + i * 3.6, x = s * (7 + rand(i, 5) * 3);
      p.line(x, y, x + s * 2, y - 1 - rand(i, 6) * 2, THREAD);
      p.px(s * (9 + rand(i, 7) * 4), y + rand(i, 8) * 3, ICH[i % 3 ? 3 : 4]);
    }
    p.glow(0, YC, 15, WHITE, 0.35);
  }
  if (open) for (const [x, y] of [[-2, 16], [1, 17]]) p.px(x, y + (f === 9 ? 1 : 0), ICH[3]);
}

// ── The seam sewing itself shut, once the needle is spent: re-knotted, drained, gone; what dripped stays on the sand. ──
const SAND_Y = 57;
function closing(p, f) {
  seam(p, 0, f);
  // Drops of ichor running off it to the sand, and a fingernail split off in the scrape, tumbling after them.
  const drop = (t0, x) => {
    const t = f - t0;
    if (t < 0) return;
    const y = 18 + 4 * t * t + 3 * t;
    if (y < SAND_Y - 1) { p.px(x, y, ICH[3]); p.px(x, y - 1, ICH[2]); if (t > 0.5) p.px(x, y - 2, ICH[1]); }
    else for (let i = -1; i <= 1; i++) p.dot(x + i, SAND_Y, ICH[abs(i) ? 1 : 2], f > 6 ? 0.7 : 1);
  };
  drop(0, -1);
  drop(2, 1);
  const nt = f - 1;
  if (nt >= 0) {
    const y = min(SAND_Y - 1, 10 + 5 * nt * nt + 2 * nt), x = 2 + nt * 1.3, flat = y >= SAND_Y - 1;
    const c = NAIL[3], d = NAIL[1];
    if (flat) { p.px(x, y, c); p.px(x + 1, y, NAIL[2]); p.px(x + 2, y, d); p.px(x + 1, y - 1, NAIL[2]); p.px(x + 2, y + 1, SAND[1]); }
    else if (nt % 2) { p.px(x, y, c); p.px(x, y + 1, NAIL[2]); p.px(x + 1, y + 1, d); }
    else { p.px(x, y, c); p.px(x + 1, y, NAIL[2]); p.px(x + 1, y - 1, d); }
  }
  if (f === 0) for (let i = 0; i < 6; i++) p.disc((rand(i, 3) - 0.5) * 8, -10 + i * 4.5, 2.2, ICH[2], 0.35);
}

// ── The warning on the sand and in the air: the arm's path, the needle's mark, its scrape back to the seam. ──
function mark(p, f, n) {
  const J = laid(n), hs = WRIST + J[n][1], reach = J[n][0], u = f / 5, hot = f >= 4;
  // The arm's path overhead, dashed, flowing out of the seam the way it will reach.
  let s = 0;
  for (let k = 1; k <= n; k++) {
    const [x0, y0] = J[k - 1], [x1, y1] = J[k], L = hypot(x1 - x0, y1 - y0);
    for (let d = 0; d < L; d += 1) {
      const x = x0 + ((x1 - x0) * d) / L, y = y0 + ((y1 - y0) * d) / L - hs, on = (s + d - f * 1.5) % 5 < 2.5;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) p.dot(x + dx, y + dy, VIO[0], 0.75);
      if (on) p.dot(x, y, hot ? VIO[5] : VIO[3], 0.55 + 0.45 * u);
      else p.dot(x, y, VIO[1], 0.6);
    }
    s += L;
  }
  for (let k = 1; k < n; k++) {
    const [x, y0] = J[k], y = y0 - hs;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (abs(dx) + abs(dy) === 2) p.dot(x + dx, y + dy, VIO[0], 0.9);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(x + dx, y + dy, dx || dy ? VIO[3] : hot || f >= 2 ? VIO[5] : VIO[4], 0.6 + 0.4 * u);
  }
  // The needle's mark: brackets round the box it will stand in, from the sand up to the wrist, and an arrow down.
  const x0 = reach - 4, x1 = reach + 3;
  for (let y = -WRIST; y <= 0; y++) {
    const dash = (y + f * 2) % 4 !== 0 || y > -3 || y === -WRIST;
    for (const [x, out] of [[x0, -1], [x1, 1]]) {
      p.dot(x + out, y, VIO[0], 0.85);
      if (dash) p.dot(x, y, hot && y > -6 ? VIO[5] : VIO[3], 0.5 + 0.5 * u);
    }
  }
  for (let x = x0; x <= x1; x++) {
    p.dot(x, -WRIST - 1, VIO[0], 0.85);
    p.dot(x, -WRIST, VIO[3], 0.6 + 0.4 * u);
    p.dot(x, 0, hot ? VIO[5] : VIO[4], 0.7 + 0.3 * u);
    p.dot(x, 1, VIO[0], 0.9);
  }
  const ay = -10 + f;
  for (let r = 0; r < 4; r++) for (let x = -3 + r; x <= 3 - r; x++) p.dot(reach + x - 0.5, ay + r, r === 3 || abs(x) < 2 - r * 0 ? (hot ? VIO[5] : VIO[4]) : VIO[3], 0.4 + 0.6 * u);
  // The scrape back to the seam: a dashed line on the sand, chevrons pointing home.
  for (let x = SHORT - 3; x < x0; x++) {
    p.dot(x, -1, VIO[0], 0.7);
    if ((x + f) % 3) p.dot(x, 0, hot ? VIO[4] : VIO[3], 0.5 + 0.5 * u);
    p.dot(x, 1, VIO[0], 0.8);
  }
  for (let c = SHORT + 4 + ((12 - ((f * 2) % 12)) % 12); c < x0 - 3; c += 12) {
    for (let r = -2; r <= 2; r++) {
      const x = c + abs(r), y = -4 + r;
      p.dot(x + 1, y, VIO[0], 0.8);
      p.dot(x, y, r === 0 && hot ? VIO[5] : VIO[3], 0.45 + 0.55 * u);
    }
  }
  for (let y = -6; y <= 0; y++) { p.dot(SHORT - 4, y, VIO[3], 0.5 + 0.5 * u); p.dot(SHORT - 5, y, VIO[0], 0.8); }
  p.glow(reach - 0.5, -3, 11, VIO[3], 0.1 + 0.05 * f);
  p.glowLine(SHORT, 0, reach - 4, 0, 4, VIO[2], 0.04 + 0.025 * f);
}

// ── The hand: six long fingers on the needle. 0-2 it turns the needle down, 3 drives it in, 4-5 drags it. ──
function hand(p, f) {
  const lift = f === 2 ? 6 : 0, wy = -WRIST - lift;
  // The needle, by frame: pointing on, then down, then in.
  const ang = [0, PI / 4, PI / 2, PI / 2, PI / 2, PI / 2][f];
  const ca = cos(ang), sa = sin(ang), gx = 0, gy = wy + 3;
  const L = 31;
  const at = (d, w) => [gx + ca * d - sa * w, gy + sa * d + ca * w];
  if (f >= 3) {
    // Straight down into the sand: an honest blade, edge lit on the left.
    for (let y = gy + 1; y <= -1; y++) {
      const from = -1 - y, hw = from < 9 ? 0.6 + from * 0.17 : 2.1;
      for (let x = -3; x <= 2; x++) {
        const cx = x + 0.5, ax = abs(cx + 0.5);
        if (ax > hw + 1) continue;
        if (ax > hw) { p.px(x, y, STEEL[0]); continue; }
        const glint = (y + f * 5) % 11 === 0;
        p.px(x, y, cx < -0.6 ? (glint ? WHITE : STEEL[5]) : cx < 0.6 ? STEEL[3] : STEEL[2]);
      }
    }
  } else {
    for (let d = 2; d <= L; d += 0.5) {
      const hw = d > L - 9 ? 0.6 + (L - d) * 0.17 : 2.1;
      for (let w = -hw - 0.9; w <= hw + 0.9; w += 0.5) p.dot(...at(d, w), abs(w) > hw ? STEEL[0] : w < -0.6 ? STEEL[5] : w < 0.6 ? STEEL[3] : STEEL[2]);
    }
    if (f === 2) for (let i = 0; i < 3; i++) p.line(-4 + i * 4, wy - 4 - i, -4 + i * 4, wy - 9 - i, VIO[2], 0.5);
  }
  // The guard and the grip.
  for (let w = -3; w <= 3; w++) p.dot(...at(1.5, w), abs(w) === 3 ? BRASS[1] : w < 0 ? BRASS[3] : BRASS[2]);
  for (let d = -5; d <= 0; d++) p.dot(...at(d, 0), d === -5 ? BRASS[3] : STEEL[1]);
  // The fist: sewn on at the wrist, four fingers round the grip, two more, too long, hanging down beside the blade.
  const fx = 0, fy = wy;
  p.shade(-6, fy - 6, 5, fy + 4, (x, y) => {
    const dx = (x - fx + 0.5) / 4.6, dy = (y - fy - 0.2) / 3.9, d = sqrt(dx * dx + dy * dy);
    if (d > 1.22) return;
    if (d > 1) return SKIN[0];
    const lit = -(dx * 0.6 + dy * 0.8);
    return SKIN[lit > 0.5 ? 6 : lit > 0.1 ? 5 : lit > -0.3 ? 4 : 3];
  });
  for (let i = 0; i < 4; i++) {
    const y = fy - 2 + i * 1.4;
    p.px(fx + 3, y, SKIN[5]);
    p.px(fx + 4, y, i % 2 ? SKIN[3] : SKIN[4]);
    p.px(fx - 4, y, NAIL[i % 2 ? 1 : 2]);
  }
  for (let x = -4; x <= 3; x += 2) p.px(fx + x, fy - 4, THREAD);
  p.px(fx - 3, fy - 5, THREAD);
  p.px(fx + 1, fy - 5, THREAD);
  const twitch = f === 5 ? 1 : 0;
  for (const [k, len] of [[0, 9], [1, 12]]) {
    const x0 = fx + 4 + k, y0 = fy + 2;
    for (let j = 0; j < len; j++) {
      const x = x0 + (j > len - 4 ? (k ? 1 + twitch : twitch) : j > 4 ? 1 : 0), y = y0 + j;
      if (y > -1) break;
      p.px(x, y, j === len - 1 ? NAIL[3] : j === len - 2 ? NAIL[2] : SKIN[j % 3 === 2 ? 2 : 4]);
      p.px(x + 1, y, SKIN[0]);
    }
  }
  if (f === 3) {
    // Driven in: a white bite at the tip, sand thrown up both ways, light.
    sparkle(p, 0, -2, 5, VIO[4], VIO[3], 0.6);
    p.glow(0, -2, 13, VIO[3], 0.6);
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1, g = 0.25 + rand(i, 9) * 0.55, sp = 6 + rand(i, 10) * 7;
      p.px(s * (2 + cos(g) * sp * 0.9), -1 - sin(g) * sp * 0.8, SAND[2 + (i % 3)]);
    }
    p.disc(-3, -2, 2.6, SAND[3], 0.4);
    p.disc(3, -2, 2.6, SAND[3], 0.4);
  }
  if (f >= 4) {
    // Dragging: the sand heaps up before the blade.
    p.px(-3, -1, SAND[4]);
    p.px(-4, -1, SAND[3]);
    p.px(-3, -2, SAND[3]);
    if (f === 5) p.px(-5, -2, SAND[2]);
  }
}

// ── The scrape: the fresh scratch white behind the needle, sparks thrown back, grit before it. A loop. ──
function scrape(p, t) {
  for (let x = 1; x <= 33; x++) {
    const c = x < 4 ? WHITE : x < 10 ? VIO[4] : x < 19 ? VIO[3] : VIO[2], a = x < 24 ? 1 : (34 - x) / 10;
    p.dot(x, 0, c, a);
    p.dot(x, 1, VIO[0], a);
    if (rand(x, floor(t * 16)) < 0.18) p.dot(x, -1, SAND[4], a);
  }
  p.glowLine(1, 0, 22, 0, 3, VIO[3], 0.3);
  p.glow(0, -1, 8, VIO[4], 0.45);
  for (let x = -5; x <= -1; x++) { p.px(x, -1, SAND[x === -1 ? 4 : 3]); if (x > -4) p.px(x, -2, SAND[2]); }
  cycle(t, 0.25, 9, 7, (r) => r.range(0.1, 0.2), (age, life, r) => {
    const vx = r.range(70, 170), vy = -r.range(25, 110);
    const [x, y] = fly(0, -1, vx, vy, age, 420, 5), k = 1 - age / life;
    const [x2, y2] = fly(0, -1, vx, vy, max(0, age - 0.025), 420, 5);
    if (y > 1) return;
    p.line(x2, y2, x, y, k > 0.5 ? VIO[4] : VIO[3]);
    p.px(x, y, k > 0.6 ? WHITE : VIO[4]);
  });
  cycle(t, 0.25, 8, 11, (r) => r.range(0.16, 0.25), (age, life, r) => {
    const [x, y] = fly(-1, -1, -r.range(30, 85), -r.range(35, 95), age, 600, 1.5);
    if (y > 0) return;
    p.px(x, y, SAND[1 + floor(r.range(0, 3.99))]);
  });
}

// ── The scratch, cooling from white-violet to a grey scar. ──
function scar(p, f) {
  const core = [WHITE, VIO[4], VIO[3], VIO[2], hex('#4a3f4d'), hex('#3c3029')][f];
  const under = f < 4 ? VIO[0] : hex('#261c17');
  const a = f < 5 ? 1 : 0.75;
  for (let x = -16; x < 16; x++) {
    p.dot(x, 0, core, a);
    p.dot(x, 1, under, a);
    if (rand(x + 40, 3) < 0.22) p.dot(x, -1, SAND[4], a * 0.9);
    if (rand(x + 40, 4) < 0.12) p.dot(x, 2, SAND[1], a * 0.8);
  }
  if (f < 3) p.glowLine(-16, 0, 15, 0, 2.5, VIO[3], [0.45, 0.25, 0.1][f]);
}

const N = (id) => `stalker-warden.${id}`;
const pure = (id, size, origin, fps, frames, draw, more = {}) => ({ id: N(id), size, origin, fps, frames, light: 0.5, draw, ...more });

export const ANIMS = [
  pure('seam', [32, 56], [16, 32], 10, 10, (p, t) => seam(p, at(t, 10))),
  pure('close', [32, 92], [16, 32], 10, 8, (p, t) => closing(p, at(t, 10))),
  pure('mark4', [96, 76], [8, 72], 10, 6, (p, t) => mark(p, at(t, 10), 4)),
  pure('mark5', [116, 80], [8, 76], 10, 6, (p, t) => mark(p, at(t, 10), 5)),
  pure('seg', [32, 32], [16, 16], 10, 10, (p, t) => segment(p, (at(t, 10) * 10 * PI) / 180)),
  pure('elbow', [20, 24], [10, 9], 10, 6, (p, t) => elbow(p, at(t, 10))),
  pure('hand', [48, 52], [12, 47], 10, 6, (p, t) => hand(p, at(t, 10))),
  pure('scrape', [52, 18], [12, 14], 16, 4, (p, t) => scrape(p, t), { loop: true }),
  pure('scar', [36, 6], [18, 2], 6, 6, (p, t) => scar(p, at(t, 6))),
];
void Rng; void clamp; void mix;
