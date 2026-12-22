// "Too many elbows" (T-165), the bane of the Usher of the Undercrown, drawn frame by frame on PixelFX core: a seam of grey
// skin sewn shut in the air whose stitches pop one by one until too many fingertips pry it open, the arm that comes out of
// it (forearm after forearm sewn end to end, the elbows knuckled, split and weeping, splinters of bone broken out of its
// underside where it wounds a jumper all the way home), the six-fingered hand wrapped round the
// Usher's needle, the bite of it in the sand, the scrape, the scratch it leaves and what it weeps onto the sand, the seam
// sewing itself shut again, and the violet marks that warn of all of it.
// src/game/combat/banes/stalker-warden.ts places them; SEG and WRIST are the same there.
import { rand, clamp, hex, cycle, fly, sparkle, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, round, floor, hypot, sqrt, PI } = Math;
const R = (l) => l.map(hex);
/** The Undercrown's violet, dark rim to white core: every warning is drawn in it. */
const VIO = R(['#0e0920', '#35236a', '#6f4cc0', '#b48cff', '#e4ddd6', '#ffffff']);
/** Grey skin a long time dead: dark rim, underside, shadow, body, lit, highlight. */
const FLESH = R(['#0e0920', '#3a3145', '#5a5064', '#81778a', '#ada3ad', '#e4ddd6']);
/** What weeps out of it. */
const ICH = R(['#0a0310', '#22073a', '#441268', '#7026a8', '#a65fe2']);
/** The Usher's own: its needle, the needle's guard, its bone, its torn veil (scripts/bake-wretches.mjs). */
const STEEL = R(['#0a0b11', '#22242e', '#444753', '#747784', '#b1b3bc', '#efede6']);
const BRASS = R(['#2d1f2e', '#7a5636', '#b48a4e', '#ecd08a']);
const BONE = R(['#1b1520', '#3a2c36', '#6b5350', '#a08569', '#cdb894', '#efe6c6']);
const VEIL = R(['#07050f', '#120d22', '#21183a', '#372857', '#57407f', '#8468b0']);
const SAND = R(['#2b1e15', '#4c3826', '#6c4f36', '#8f6f4c', '#b6936a']);
const THREAD = hex('#050308');
/** Dust off the sand, two tones: its shadowed underside and its lit top. */
const DUSK = hex('#6f625c');
const DUST = hex('#a89886');

// The same as in combat/banes/stalker-warden.ts.
const SEG = 22;
const WRIST = 34;

const at = (t, fps) => round(t * fps);
const norm = (x, y) => { const l = hypot(x, y) || 1; return [x / l, y / l]; };
const LIGHT = norm(-0.35, -1);

// ── One segment of the arm, at an angle: a forearm in a sheath of grey skin, lit along its top, a dark line along its
//    underside, puckered where it meets the elbows, and sewn round its middle to the next forearm along with two black
//    stitches; rags of the Usher's veil hang and drip from it. ──
function segment(p, th) {
  const c = cos(th), s = sin(th), nx = -s, ny = c, H = SEG / 2;
  const side = nx * LIGHT[0] + ny * LIGHT[1];
  const g = side >= 0 ? max(side, 0.5) : min(side, -0.5);
  const ax = (al, ac) => [al * c + ac * nx, al * s + ac * ny];
  // The veil's rags hang straight down, whatever the arm does, and drip.
  for (const [al, len, lean] of [[-6, 7, -1], [5, 5, 1], [-1, 3, 0]]) {
    const [x0, y0] = ax(al, 0);
    for (let j = 0; j <= len; j++) {
      const x = round(x0 + (lean * j) / 5), y = round(y0) + 2 + j;
      p.px(x, y, j === len ? VEIL[3] : j % 3 === 1 ? VEIL[5] : VEIL[4]);
      if (j > 0 && j < len - 1 && len > 4) p.px(x + 1, y, VEIL[3]);
    }
    if (len > 5) p.px(round(x0 + (lean * len) / 5) - 1, round(y0) + 3 + len, VEIL[3]);
  }
  // The sheath: about five pixels of skin, a little fuller near the shoulder end, swelling at the puckers by the joints.
  const rad = (al) => 2.45 - 0.35 * (al / H) + (abs(abs(al) - (H - 5)) < 0.9 ? 0.45 : 0);
  p.shade(-16, -16, 16, 16, (x, y) => {
    const al = x * c + y * s, ac = x * nx + y * ny, q = abs(al);
    if (q > H + 3.5) return;
    const r = rad(clamp(al, -H, H));
    const d = q <= H ? abs(ac) - r : hypot(q - H, ac) - r;
    if (d > 1) return;
    if (d > 0) return FLESH[0];
    const lit = clamp(ac / r, -1, 1) * g;
    let i = lit > 0.62 ? 4 : lit > -0.05 ? 4 : lit > -0.42 ? 3 : 2;
    // The dark line along its underside.
    if (lit < -0.72) i = 1;
    // The bone's ridge just under the skin on the lit side, broken where the skin has sunk.
    if (lit > 0.28 && lit <= 0.62 && q > 1.5 && q < H - 2 && floor(q) % 5 !== 0) i = 5;
    // Puckered rings by the joints.
    if (abs(q - (H - 5)) < 0.5) i = max(1, i - 2);
    return FLESH[i];
  });
  // The suture round its middle: a puckered crease and two black stitches across it, weeping on the low side.
  const r0 = rad(0) + 0.6;
  p.line(...ax(0, -r0), ...ax(0, r0), FLESH[1]);
  for (const k of [-1.4, 1.4]) p.line(...ax(k - 1, -r0), ...ax(k + 1, r0), THREAD);
  const low = ny >= 0 ? 1 : -1;
  p.px(...ax(0.6, low * 3.2), ICH[3]);
  p.px(...ax(-1.4, low * 3), ICH[2]);
  // Where it wounds a jumper (the beads, a quarter and three quarters along it): the splintered ends of the elbows it
  // has too many of, broken out through the skin of its underside, hooked down, wet at the root.
  const [dx, dy] = norm(nx * low * 0.6, ny * low * 0.6 + 1);
  for (const al of [-H / 2, H / 2]) {
    const [bx, by] = ax(al, low * (rad(al) + 0.4));
    for (let j = 0; j <= 3; j++) {
      const x = round(bx + dx * j), y = round(by + dy * j);
      if (j === 0) { p.px(x, y, ICH[3]); continue; }
      p.px(x + 1, y, FLESH[0]);
      if (j < 3) p.px(x - 1, y, FLESH[0]);
      p.px(x, y, BONE[j === 3 ? 5 : j === 2 ? 4 : 3]);
    }
    p.px(round(bx + dx * 4), round(by + dy * 4), FLESH[0]);
  }
}

// ── An elbow: a swollen, knuckled knob of skin about ten pixels across, split across its middle to the bone, wet violet
//    in the split. Frame 0 it snaps open (white-hot), 1 the dust and the ichor flung from it, 2-4 it weeps: a drop swells,
//    hangs, falls. ──
function elbow(p, f) {
  if (f < 2) {
    const r = [5, 8][f], a = [0.45, 0.22][f];
    for (let i = 0; i < 6; i++) {
      const q = (i / 6) * 2 * PI + 0.4;
      p.disc(cos(q) * r * 0.8, sin(q) * r * 0.55 - 0.5, 2 + f * 0.8, DUST, a);
    }
  }
  if (f === 0) p.glow(0, 0, 9, VIO[3], 0.6);
  const inside = (x, y) =>
    hypot(x / 5.1, (y - 0.3) / 4.5) < 1 || hypot((x + 2.7) / 2.3, (y + 3.7) / 1.9) < 1 || hypot((x - 0.4) / 2.3, (y + 4.4) / 1.9) < 1 || hypot((x - 3.3) / 2.1, (y + 3.2) / 1.8) < 1;
  p.shade(-9, -8, 9, 7, (x, y) => {
    if (!inside(x, y)) return inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1) ? FLESH[0] : 0;
    const lit = -(x * 0.42 + y * 0.9) / 4.2;
    // The knuckles' creases between their bumps.
    if (y < -3 && (abs(x + 1.3) < 0.5 || abs(x - 1.9) < 0.5)) return FLESH[2];
    return FLESH[lit > 0.6 ? 5 : lit > 0.15 ? 4 : lit > -0.35 ? 3 : lit > -0.75 ? 2 : 1];
  });
  // The split across it: white-hot the moment it snaps, then wet violet, the bone's end pale inside it.
  for (let x = -4; x <= 4; x++) {
    const y = round(x * 0.3);
    if (f === 0) {
      p.px(x, y, abs(x) < 3 ? WHITE : VIO[4]);
      if (abs(x) < 4) p.px(x, y + 1, VIO[3]);
      continue;
    }
    if (abs(x) < 4) p.px(x, y - 1, abs(x) < 2 ? VIO[3] : VIO[2]);
    p.px(x, y, abs(x) === 4 ? ICH[2] : ICH[3]);
    if (abs(x) < 4) p.px(x, y + 1, abs(x) < 3 ? ICH[0] : ICH[1]);
  }
  if (f > 0) {
    p.px(0, 0, BONE[5]);
    p.px(1, 0, BONE[4]);
    p.px(-1, 0, BONE[4]);
    p.px(f % 2 ? -3 : 3, round((f % 2 ? -3 : 3) * 0.3) - 1, VIO[4]);
  }
  // The stitches that held it, snapped, their ends curling off the knob.
  for (const k of [-1, 1]) {
    p.px(k * 4, -4, THREAD);
    p.px(k * 5, -5, THREAD);
    p.px(k * 3 + (f % 2 && f > 1 ? k : 0), 4, THREAD);
  }
  if (f === 1) {
    // Ichor flung from the split.
    for (let i = 0; i < 5; i++) {
      const q = -PI * (0.15 + 0.7 * rand(i, 31)), sp = 7 + rand(i, 32) * 2.5;
      p.px(cos(q) * sp, sin(q) * sp * 0.8 + 1, ICH[i % 2 ? 4 : 3]);
    }
  } else if (f >= 2) {
    const w = f - 2;
    p.px(0, 2, ICH[3]);
    p.px(0, 5, ICH[3]);
    if (w >= 1) { p.px(0, 6, ICH[3]); p.px(0, 7, ICH[4]); p.px(-1, 6, ICH[2]); }
    if (w === 2) { p.px(0, 9, ICH[3]); p.px(0, 10, ICH[4]); p.px(0, 8, ICH[1]); }
    p.light(0, 5 + w * 2, VIO[3], 0.3);
  }
}

// ── The seam in the air: two crescent lips of grey skin about a narrow slit, sewn across with six black X-stitches. The
//    violet and the white leak only through the slit. Frames 0-6: the warning, a stitch popping at each, too many
//    fingertips prying at the lips in 5-6; 7: it tears; 8-9: held open. ──
const STY = [-15, -9, -3, 3, 9, 15];
const POPS = [2, 4, 0, 5, 1, 3];
const SY0 = -22, SY1 = 18, SYC = (SY0 + SY1) / 2, SHL = (SY1 - SY0) / 2;
const sprof = (y) => { const u = (y - SYC) / SHL; return abs(u) >= 1 ? 0 : sqrt(1 - u * u); };
/** A lip's thickness at the middle (px). */
const LIP = 3.4;
function seam(p, f, close = -1) {
  const shut = close >= 0, tell = !shut && f < 7, hero = !shut && f === 7, open = !shut && f >= 8;
  const G = shut ? [3.6, 2.4, 1.4, 0.8, 0.5, 0.2, 0][close] : tell ? [0.8, 1, 1.3, 1.6, 2, 2.4, 2.9][f] : hero ? 5.4 : f === 8 ? 3.8 : 4.2;
  const fade = shut ? [1, 1, 1, 1, 0.85, 0.6, 0][close] : 1;
  if (fade <= 0) return;
  const glowK = shut ? [0.3, 0.15, 0.05, 0, 0, 0, 0][close] : tell ? 0.25 + f * 0.05 : hero ? 0.8 : 0.3;
  if (glowK > 0) p.glowLine(0, SY0 + 5, 0, SY1 - 5, hero ? 7 : 1.5 + G * 0.5, VIO[hero ? 4 : 3], glowK);
  if (hero) p.glow(0, SYC, 12, WHITE, 0.3);
  p.shade(-12, SY0 - 1, 12, SY1 + 1, (x, y, o) => {
    const pr = sprof(y);
    if (pr <= 0) return;
    const g = (G * pr) / 2, lw = LIP * sqrt(pr), ax = abs(x);
    if (ax > g + lw + 1) return;
    o.a = fade;
    if (ax > g + lw) return VIO[0];
    if (ax < g) {
      // The slit: the only place the light comes through.
      if (hero) return ax < g - 1.2 ? WHITE : VIO[4];
      if (open) return ax > g - 0.8 ? VIO[3] : (floor(y) + (f === 9 ? 1 : 0)) % 5 === 0 ? ICH[2] : ICH[0];
      if (shut) return close < 2 ? ICH[2] : ICH[1];
      return ax < 0.5 && f >= 2 ? WHITE : VIO[f >= 4 ? 4 : 3];
    }
    // A lip: a rounded ridge of skin, wet where it meets the slit, lit from above and the left.
    const q = (ax - g) / lw;
    if (q < 0.25) return hero ? VIO[4] : open ? ICH[2] : tell ? VIO[2] : FLESH[1];
    let i = x < 0 ? (q < 0.65 ? 5 : 3) : q < 0.6 ? 4 : 2;
    if (y > SYC + 0.45 * SHL) i = max(1, i - 1);
    if (q > 0.85) i = max(1, i - 1);
    if (shut) i = max(1, i - (close > 2 ? 2 : 1));
    return FLESH[i];
  });
  // The stitches: those that hold, those that popped (loose ends, empty holes), the one popping now.
  const popped = shut ? 0 : tell ? f : 6;
  const knotted = shut ? [0, 1, 2, 4, 6, 6, 6][close] : 0;
  for (let j = 0; j < 6; j++) {
    const y = STY[POPS[j]], pr = sprof(y);
    if (pr < 0.2) continue;
    const w = (G * pr) / 2 + LIP * sqrt(pr) * 0.7;
    const holds = shut ? j < knotted : j >= popped;
    if (holds) {
      p.line(-w, y - 2.5, w, y + 2.5, THREAD, fade);
      p.line(-w, y + 2.5, w, y - 2.5, THREAD, fade);
      if (shut && j === knotted - 1 && close < 4) p.dot(0, y, VIO[4], fade);
    } else if (!shut) {
      p.dot(-w, y - 2.5, VIO[0]);
      p.dot(w, y + 2.5, VIO[0]);
      p.line(-w - 0.5, y - 2.5, -w - 2.5, y - 4, THREAD);
      p.line(w + 0.5, y + 2.5, w + 2.5, y + 4, THREAD);
      if (tell && j === popped - 1) sparkle(p, 0, y, 2, VIO[4], VIO[3], 0.35);
    }
  }
  // Too many fingertips curling out over the lips in the last of the warning, prying it open.
  if (tell && f >= 5) {
    const tips = f === 5 ? [[-1, -11], [1, -5], [-1, 4], [1, 10]] : [[1, -14], [-1, -11], [1, -6], [-1, 0], [1, 5], [-1, 11]];
    for (const [sd, y0] of tips) fingertip(p, sd, y0, G, f === 6 ? 1 : 0);
  }
  if (hero) {
    // It tears: threads fly, ichor spatters, white down its length.
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1, y = -18 + i * 3.6, x = s * (7 + rand(i, 5) * 3);
      p.line(x, y, x + s * 2, y - 1 - rand(i, 6) * 2, THREAD);
      p.px(s * (9 + rand(i, 7) * 4), y + rand(i, 8) * 3, ICH[i % 3 ? 3 : 4]);
    }
  }
  if (open) for (const [x, y] of [[-1, 16], [1, 17]]) p.px(x, y + (f === 9 ? 1 : 0), ICH[3]);
}

// A fingertip out of the slit, hooked over a lip: three pixels thick, four long, its tip curling down with a pale nail;
// darker than the lip so it reads against it.
function fingertip(p, sd, y0, G, more) {
  const g = (G * sprof(y0)) / 2, x0 = max(1, floor(g)), L = 4 + more;
  const X = (i) => (sd > 0 ? x0 + i : -1 - x0 - i);
  for (let i = 0; i < L; i++) {
    const tip = i === L - 1, dy = tip ? 1 : 0;
    p.dot(X(i), y0 - 2 + dy, VIO[0], 0.95);
    p.px(X(i), y0 - 1 + dy, tip ? FLESH[3] : i === 1 ? FLESH[2] : FLESH[4]);
    p.px(X(i), y0 + dy, tip ? BONE[5] : FLESH[3]);
    p.px(X(i), y0 + 1 + dy, FLESH[1]);
    p.dot(X(i), y0 + 2 + dy, VIO[0], 0.95);
  }
  for (let y = y0; y <= y0 + 2; y++) p.dot(X(L), y, VIO[0], 0.95);
}

// ── The seam sewing itself shut once the needle is spent: re-knotted, drained, gone. Ichor runs off it onto the sand and
//    stains it, and a fingernail split off in the scrape tumbles down after and lies there. ──
const SAND_Y = 57;
function closing(p, f) {
  seam(p, 0, f);
  const drop = (t0, x) => {
    const t = f - t0;
    if (t < 0) return;
    const y = 18 + 4 * t * t + 3 * t;
    if (y < SAND_Y - 1) { p.px(x, y, ICH[3]); p.px(x, y - 1, ICH[2]); if (t > 0.5) p.px(x, y - 2, ICH[1]); return; }
    // The stain it leaves.
    for (let i = -1; i <= 1; i++) { p.px(x + i, SAND_Y - 1, i ? VIO[1] : ICH[2]); p.px(x + i, SAND_Y, abs(i) ? VIO[0] : VIO[1]); }
    p.px(x + 2, SAND_Y, VIO[1]);
  };
  drop(0, -2);
  drop(2, 1);
  const nt = f - 1;
  if (nt >= 0) {
    const y = min(SAND_Y - 1, 10 + 5 * nt * nt + 2 * nt), x = 3 + round(nt * 1.3), flat = y >= SAND_Y - 1;
    if (flat) {
      // A split fingernail lying on the sand: pale, cracked down its middle, a dark root.
      for (let i = -1; i <= 4; i++) p.dot(x + i, y - 2, VIO[0], 0.8);
      p.px(x, y - 1, BONE[5]); p.px(x + 1, y - 1, BONE[5]); p.px(x + 2, y - 1, BONE[4]); p.px(x + 3, y - 1, BONE[3]);
      p.px(x, y, BONE[4]); p.px(x + 1, y, VIO[0]); p.px(x + 2, y, BONE[4]); p.px(x + 3, y, ICH[2]);
      p.dot(x - 1, y - 1, VIO[0], 0.8); p.dot(x - 1, y, VIO[0], 0.8); p.dot(x + 4, y - 1, VIO[0], 0.8); p.dot(x + 4, y, VIO[0], 0.8);
    } else if (nt % 2) { p.px(x, y, BONE[5]); p.px(x, y + 1, BONE[4]); p.px(x + 1, y + 1, BONE[2]); }
    else { p.px(x, y, BONE[5]); p.px(x + 1, y, BONE[4]); p.px(x + 1, y - 1, BONE[2]); }
  }
  if (f === 0) for (let i = 0; i < 6; i++) p.disc((rand(i, 3) - 0.5) * 8, -10 + i * 4.5, 2.2, ICH[2], 0.35);
}

// ── The hand, sewn on at the wrist: a long grey palm and six thin fingers wrapped round the needle's shank below its eye,
//    their nails pale. Frame 0 it brings the needle over, level; 1 cocked, the needle drawn up through the fist; 2 driven
//    in; 3-4 dragging. The wrist is at (0, -WRIST), the sand at y = 0; along the needle is `a`, across it `b`. ──
const FINGERS = [[-3, 7], [-1, 6], [1, 8], [3, 6], [5, 7], [7, 5]];
function hand(p, f) {
  const wy = -WRIST, level = f === 0, cock = f === 1 ? 6 : 0;
  const put = (a, b, c) => (level ? p.px(a, wy + b, c) : p.px(b, wy + a, c));
  const dim = (a, b, c, k) => (level ? p.dot(a, wy + b, c, k) : p.dot(b, wy + a, c, k));
  // The needle: an iron spike with a blood groove, its lit edge bare, tapering over its last nine pixels.
  const tip = WRIST - 1 - cock;
  for (let a = 10 - cock; a <= tip; a++) {
    const from = tip - a, hw = from < 9 ? 0.6 + from * 0.17 : 2.1;
    for (let b = -3; b <= 2; b++) {
      const d = abs(b + 1);
      if (d > hw + 1) continue;
      if (d > hw) { put(a, b, STEEL[0]); continue; }
      const glint = (a + f * 7) % 13 === 0;
      put(a, b, b === -3 ? STEEL[4] : b === -2 ? (glint ? WHITE : STEEL[5]) : b === -1 ? STEEL[3] : b === 0 ? (a % 5 === 2 && from > 9 ? ICH[2] : STEEL[1]) : STEEL[3]);
    }
  }
  // Its guard, and above it the shank up to the eye.
  for (let b = -4; b <= 2; b++) put(9 - cock, b, abs(b + 1) > 2 ? BRASS[1] : b === -2 ? BRASS[3] : BRASS[2]);
  for (let a = -6 - cock; a <= 8 - cock; a++) { put(a, -3, STEEL[0]); put(a, -2, STEEL[4]); put(a, -1, STEEL[3]); put(a, 0, STEEL[1]); put(a, 1, STEEL[0]); }
  const e0 = -9 - cock;
  for (const b of [-2, -1, 0]) { put(e0, b, STEEL[3]); put(e0 + 2, b, STEEL[2]); }
  put(e0 + 1, -2, STEEL[4]); put(e0 + 1, -1, VIO[0]); put(e0 + 1, 0, STEEL[2]);
  for (const b of [-3, 1]) for (let a = e0; a <= e0 + 2; a++) put(a, b, STEEL[0]);
  for (let b = -3; b <= 1; b++) put(e0 - 1, b, STEEL[0]);
  // The palm: long and flat along the seam's side of the shank, knuckled along its back, sewn on at the wrist.
  for (let a = -5; a <= 8; a++) {
    const knuckle = FINGERS.some(([fa]) => fa === a);
    put(a, -7, knuckle ? FLESH[3] : FLESH[0]);
    put(a, -6, a < -2 ? FLESH[4] : FLESH[5]);
    put(a, -5, FLESH[4]);
    put(a, -4, FLESH[3]);
  }
  for (let b = -7; b <= -4; b++) { put(-6, b, FLESH[0]); put(9, b, FLESH[0]); }
  put(-8, -6, FLESH[0]); put(-7, -6, FLESH[3]); put(-7, -5, FLESH[2]);
  for (const b of [-7, -6, -5, -4, -3]) put(-4, b, b % 2 ? THREAD : FLESH[1]);
  put(-5, -3, THREAD); put(-3, -8, THREAD);
  put(-2, -5, ICH[3]);
  // Six fingers wrapped round the shank and curled to the front: a solid fist creased between them, of not quite the
  // same length, each tip hooked down over the next with a pale nail.
  for (const [a, len] of FINGERS) {
    for (let i = 0; i < len; i++) {
      put(a, -3 + i, i === len - 1 ? BONE[5] : i === 0 ? FLESH[2] : i === 2 ? FLESH[5] : FLESH[4]);
      if (i < len - 1) put(a + 1, -3 + i, i === 0 ? FLESH[1] : FLESH[2]);
    }
    put(a + 1, -4 + len, FLESH[3]);
    dim(a, -3 + len, VIO[0], 0.9);
    dim(a + 1, -3 + len, VIO[0], 0.9);
    dim(a - 1, -4 + len, VIO[0], 0.6);
  }
  dim(-4, 1, VIO[0], 0.9); dim(-4, 2, VIO[0], 0.9); dim(-4, 3, VIO[0], 0.9);
  if (f === 1) for (let i = 0; i < 3; i++) p.line(-5 + i * 4, -8 - i * 2, -5 + i * 4, -3, VIO[2], 0.5);
  if (f === 2) {
    // Driven in: a white bite at the point.
    sparkle(p, 0, -2, 3, VIO[4], VIO[3], 0.55);
    p.glowLine(-1, -22, -1, -4, 4, VIO[3], 0.3);
  }
  if (f >= 3) {
    // Dragging: the sand heaps up before the blade.
    p.px(-4, -1, SAND[4]); p.px(-5, -1, SAND[3]); p.px(-4, -2, SAND[3]);
    if (f === 4) p.px(-6, -1, SAND[2]);
  }
}

// ── The bite: what the needle throws up as it is driven into the sand. A white flash and sparks off the stone under the
//    sand, two fans of grit, then three puffs of dust that swell, drift apart and thin, the grit settling in small heaps. ──
function puff(p, x, y, r, a) {
  if (r <= 0.6 || a <= 0) return;
  p.disc(x, y, r, DUSK, a);
  p.disc(x - r * 0.25, y - r * 0.3, r * 0.7, DUST, a);
}
function bite(p, f) {
  if (f === 0) {
    p.glow(0, -2, 10, VIO[3], 0.8);
    p.glow(0, -2, 5, WHITE, 0.7);
    for (const s of [-1, 1]) { p.px(s * 3, -1, SAND[4]); p.px(s * 4, -2, SAND[3]); p.px(s * 4, -1, SAND[3]); p.px(s * 5, 0, SAND[1]); }
  }
  // Sparks: streaks flying up and out, shorter and dimmer each frame.
  if (f < 3) {
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, q = 0.35 + 0.18 * (i >> 1), r = 4 + f * 4 + (i >> 1);
      const x = s * cos(q) * r, y = -1 - sin(q) * r * 1.1;
      const x2 = s * cos(q) * (r - 3), y2 = -1 - sin(q) * (r - 3) * 1.1;
      p.line(x2, y2, x, y, f ? VIO[3] : VIO[4]);
      p.px(x, y, f < 2 ? WHITE : VIO[4]);
      if (f < 2) p.light(x, y, VIO[3], 0.4);
    }
  }
  // Grit: two fans, clumped, rising then falling, then heaped.
  const fan = [[0.55, 1], [0.8, 0.75], [1.05, 0.55]];
  for (const s of [-1, 1])
    for (const [q, k] of fan) {
      if (f === 0) continue;
      const t = f * 0.067, vx = s * cos(q) * 120 * k, vy = -sin(q) * 130 * k;
      const [x, y] = fly(s * 2, -1, vx, vy, t, 900, 2);
      if (f >= 3 || y >= 0) continue;
      p.px(x, y, SAND[4]); p.px(x + s, y, SAND[3]); p.px(x, y + 1, SAND[2]);
    }
  if (f >= 3) for (const s of [-1, 1]) { p.px(s * 10, -1, SAND[4]); p.px(s * 11, -1, SAND[3]); p.px(s * 10 + s * 2, 0, SAND[2]); p.px(s * 9, 0, SAND[3]); p.px(s * 15, 0, SAND[3]); }
  // Dust: three puffs, shaped, two-toned.
  const k = [0, 0.55, 1, 0.85, 0.55][f], r = [0, 2.2, 3.3, 3.1, 2.4][f], d = [0, 3, 6, 8.5, 10.5][f], h = [0, 2.5, 4, 5.5, 6.5][f];
  puff(p, -d, -h, r, k);
  puff(p, d * 0.9, -h - 0.5, r * 0.95, k);
  puff(p, 0.5, -h - 3 - f, r * 0.8, k * 0.9);
}

// ── The scrape: the needle's point white in the sand, the sand heaped before it, sparks thrown back off the stone
//    beneath, grit thrown forward. A loop; the needle goes toward -x. ──
function scrape(p, t) {
  for (let x = 1; x <= 9; x++) {
    p.px(x, 0, x < 3 ? WHITE : x < 6 ? VIO[4] : VIO[3]);
    p.px(x, 1, VIO[0]);
  }
  p.glowLine(1, 0, 9, 0, 3, VIO[3], 0.35);
  p.glow(0, -1, 6, VIO[4], 0.5);
  const lift = floor(t * 16) % 2;
  for (let x = -6; x <= -1; x++) p.px(x, -1, x > -3 ? SAND[4] : SAND[3]);
  for (let x = -4; x <= -2; x++) p.px(x, -2, x === -3 ? SAND[4] : SAND[3]);
  p.px(-3 - lift, -3, SAND[4]);
  p.px(-7, 0, SAND[1]);
  cycle(t, 0.25, 9, 7, (r) => r.range(0.1, 0.2), (age, life, r) => {
    const vx = r.range(60, 160), vy = -r.range(25, 105);
    const [x, y] = fly(0, -1, vx, vy, age, 420, 5), k = 1 - age / life;
    const [x2, y2] = fly(0, -1, vx, vy, max(0, age - 0.025), 420, 5);
    if (y > 0) return;
    p.line(x2, y2, x, y, k > 0.5 ? VIO[4] : VIO[3]);
    p.px(x, y, k > 0.6 ? WHITE : VIO[4]);
    p.light(x, y, VIO[3], 0.4 * k);
  });
  cycle(t, 0.25, 7, 11, (r) => r.range(0.14, 0.22), (age, life, r) => {
    const [x, y] = fly(-2, -2, -r.range(20, 55), -r.range(35, 90), age, 600, 1.5);
    if (y > 0) return;
    p.px(x, y, SAND[1 + floor(r.range(0, 3.99))]);
  });
}

// ── The scratch, a 32-px tile: a two-pixel groove cut dark into the sand under a pale lip of turned-up skin-grey sand,
//    ichor stained in beside it. Frames 0-1 it is being cut (from its far end); 2 whole and white-hot; then it cools: 3
//    violet, 4 dim, 5 a dark violet-grey scar, which stays. ──
function scar(p, f) {
  const x0 = f === 0 ? 5 : f === 1 ? -6 : -16, heat = max(0, f - 2);
  for (let x = x0; x <= 15; x++) {
    const r = rand(x + 40, 3), lip = rand(x + 40, 5);
    const top = heat === 0 ? (x < x0 + 4 || r < 0.6 ? WHITE : VIO[4]) : heat === 1 ? (r < 0.3 ? VIO[4] : VIO[3]) : heat === 2 ? (r < 0.3 ? VIO[3] : VIO[2]) : r < 0.25 ? hex('#4a3f5d') : VIO[1];
    const bot = heat === 0 ? VIO[3] : heat === 1 ? VIO[2] : heat === 2 ? VIO[1] : VIO[0];
    p.px(x, 0, top);
    p.px(x, 1, bot);
    // The lip turned up along its upper edge, broken here and there; a rim of dark under it.
    if (lip > 0.12) p.px(x, -1, heat === 0 ? VIO[4] : heat < 3 || lip > 0.35 ? FLESH[5] : FLESH[4]);
    if (lip > 0.6 && heat >= 2) p.px(x, -2, FLESH[4]);
    p.dot(x, 2, VIO[0], 0.55);
  }
  if (heat < 2) p.glowLine(max(-14, x0), 0, 13, 0, 3, VIO[3], heat ? 0.25 : 0.5);
  // What wept from the elbows above, stained into the sand beside it: wet at first, drying dark.
  if (f >= 2) {
    const wet = heat < 2;
    for (const [x, y, w] of [[-10, 2, 3], [4, 2, 2], [11, -3, 2]]) {
      for (let i = 0; i < w; i++) { p.px(x + i, y, wet ? ICH[3] : VIO[1]); p.px(x + i, y + (y > 0 ? 1 : -1), i === 1 ? VIO[0] : wet ? ICH[2] : VIO[1]); }
      p.px(x + w, y, VIO[0]);
    }
  }
  // Motes of the violet rising off it as it cools.
  if (f >= 2 && f <= 4) {
    for (let i = 0; i < 4; i++) {
      const x = -13 + i * 8.5 + rand(i, 5) * 3 + ((f + i) % 2), rise = 3 + (f - 2) * (2 + rand(i, 6) * 1.2);
      p.px(x, -rise, f === 2 ? VIO[4] : f === 3 ? VIO[3] : VIO[2]);
      if (f < 4) p.light(x, -rise, VIO[3], 0.35);
    }
  }
}

// ── The warnings, in the Undercrown's violet on a dark rim. ──
// A pip where the arm will lie: 0 waiting, 1 lit, 2 flaring.
function pip(p, f) {
  const r = f === 0 ? 2 : 3;
  for (let y = -r - 1; y <= r + 1; y++)
    for (let x = -r - 1; x <= r + 1; x++) {
      const d = abs(x) + abs(y);
      if (d > r + 1) continue;
      if (d === r + 1) p.dot(x, y, VIO[0], 0.85);
      else if (f === 0) p.px(x, y, d === 2 ? VIO[2] : d === 1 ? VIO[3] : VIO[4]);
      else if (f === 1) p.px(x, y, d === 3 ? VIO[2] : d === 2 ? VIO[3] : d === 1 ? VIO[4] : WHITE);
      else p.px(x, y, d === 3 ? VIO[3] : d === 2 ? VIO[4] : WHITE);
    }
  if (f === 1) p.glow(0, 0, 5, VIO[3], 0.35);
  if (f === 2) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { p.px(dx * 5, dy * 5, VIO[4]); p.px(dx * 6, dy * 6, VIO[3]); }
    p.glow(0, 0, 7, VIO[3], 0.6);
  }
}

// Where the needle comes down: a column from the wrist to the sand that fills with violet from the sand up (frames 0-3).
function fall(p, f) {
  const H = [14, 23, 30, WRIST][f], hot = f === 3;
  for (let y = -WRIST; y <= 0; y++) {
    const on = (y - f * 2) % 4 !== 0 || y > -3;
    for (const [x, out] of [[-4, -1], [3, 1]]) {
      p.dot(x + out, y, VIO[0], 0.85);
      if (on) p.px(x, y, hot && y > -8 ? VIO[5] : y > -H ? VIO[3] : VIO[2]);
      else p.px(x, y, VIO[1]);
    }
    if (y > -H) {
      const k = 1 + y / H;
      for (let x = -3; x <= 2; x++) p.blend(x, y, VIO[3], (0.14 + 0.1 * f) * (0.45 + 0.55 * k));
      // The needle to come, a bright thread down its middle.
      if (f >= 1) p.blend(-1, y, hot ? VIO[5] : VIO[4], 0.35 + 0.2 * f);
    }
  }
  for (let x = -5; x <= 4; x++) {
    p.dot(x, -WRIST - 1, VIO[0], 0.85);
    if (abs(x + 0.5) < 4.5) p.px(x, -WRIST, x < -2 || x > 1 ? VIO[3] : VIO[1]);
    p.px(x, 0, hot ? VIO[5] : VIO[4]);
    p.dot(x, 1, VIO[0], 0.9);
  }
  p.px(-6, 0, VIO[3]); p.px(5, 0, VIO[3]);
  // Chevrons falling down it.
  for (const y0 of [-27 + f * 6, -41 + f * 6]) {
    if (y0 < -WRIST + 2 || y0 > -5) continue;
    for (let r = 0; r < 3; r++) for (const s of [-1, 1]) { p.px(-0.5 + s * (2.5 - r), y0 + r, hot ? VIO[5] : VIO[4]); p.dot(-0.5 + s * (2.5 - r), y0 + r - 1, VIO[0], 0.7); }
  }
  p.glow(-0.5, -1, 6, VIO[3], 0.18 + 0.12 * f);
}

// The way the needle will be dragged, a 48-px tile laid end to end: a groove in the sand, violet about a white core on a
// dark rim, and three violet chevrons (white-cored, dark-rimmed, 7 px tall) marching along it toward the seam (-x).
// Frames 0-3 the march (a seamless loop, 4 px a frame); 4 the white flash as the needle goes in.
const CHEV = 16;
function trail(p, f) {
  const flash = f === 4, m = flash ? 0 : f;
  for (let x = -24; x <= 23; x++) {
    const on = (((x + m * 4) % 8) + 8) % 8 < 6;
    p.dot(x, -2, VIO[0], 0.9);
    p.px(x, -1, flash ? VIO[4] : VIO[3]);
    p.px(x, 0, flash || on ? WHITE : VIO[4]);
    p.px(x, 1, flash ? VIO[4] : VIO[3]);
    p.dot(x, 2, VIO[0], 0.9);
  }
  for (let j = -1; j <= 3; j++) {
    const cx = -24 + j * CHEV + CHEV - ((m * 4) % CHEV);
    // Only whole chevrons: the tiles overlap, so a neighbour carries the one cut off here.
    if (cx - 1 < -24 || cx + 6 > 23) continue;
    for (let r = -3; r <= 3; r++) {
      const x = cx + abs(r), y = -7 + r;
      const put = (X, c) => { if (X >= -24 && X <= 23) p.px(X, y, c); };
      const rim = (X) => { if (X >= -24 && X <= 23) p.dot(X, y, VIO[0], 0.9); };
      rim(x - 1);
      put(x, flash ? VIO[4] : VIO[3]);
      put(x + 1, WHITE);
      put(x + 2, flash ? VIO[4] : VIO[3]);
      rim(x + 3);
    }
    for (const X of [cx + 3, cx + 4]) if (X >= -24 && X <= 23) { p.dot(X, -11, VIO[0], 0.9); p.dot(X, -3, VIO[0], 0.9); }
  }
  p.glowLine(-23, 0, 22, 0, flash ? 4 : 2, VIO[flash ? 4 : 3], flash ? 0.6 : 0.25);
}

const N = (id) => `stalker-warden.${id}`;
const pure = (id, size, origin, fps, frames, draw, more = {}) => ({ id: N(id), size, origin, fps, frames, light: 0.5, draw, ...more });

export const ANIMS = [
  pure('seam', [32, 56], [16, 32], 10, 10, (p, t) => seam(p, at(t, 10))),
  pure('close', [32, 92], [16, 32], 10, 7, (p, t) => closing(p, at(t, 10))),
  pure('seg', [32, 36], [16, 16], 10, 10, (p, t) => segment(p, (at(t, 10) * 10 * PI) / 180)),
  pure('elbow', [22, 24], [11, 10], 10, 5, (p, t) => elbow(p, at(t, 10))),
  pure('hand', [52, 61], [14, 50], 10, 5, (p, t) => hand(p, at(t, 10))),
  pure('bite', [48, 28], [24, 18], 15, 5, (p, t) => bite(p, at(t, 15))),
  pure('scrape', [56, 28], [16, 21], 16, 4, (p, t) => scrape(p, t), { loop: true }),
  pure('scar', [36, 16], [18, 11], 6, 6, (p, t) => scar(p, at(t, 6))),
  pure('pip', [15, 15], [7, 7], 10, 3, (p, t) => pip(p, at(t, 10))),
  pure('fall', [21, 52], [10, 44], 10, 4, (p, t) => fall(p, at(t, 10))),
  pure('trail', [52, 16], [26, 12], 12, 5, (p, t) => trail(p, at(t, 12))),
];
