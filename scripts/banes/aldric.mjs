// The line of succession (T-165): King Aldric's bane, drawn frame by frame on PixelFX core. Every king before him steps
// out of him in order, the same crown on every head, each longer dead than the last: gilt over grey, gilt flaking off
// grey flesh with grubs at the collar, rotting rags over open ribs, a bent skeleton with the crown grown into the skull,
// a crawling thing on all fours, a ribcage on its arms dragging the crown, and last a grub-sac with a crowned skull for a
// head, skittering on finger bones. Gold #ffd76a always rimmed in crimson #a51f32 and ink #1b0a10, so it reads on ivory
// marble as on the Pit's sand.
// Numbers that place or size things must match src/game/combat/banes/aldric.ts.
import { Bits, B, Particles, P, Rng, clamp, hex, mix, rand, lerp } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, round } = Math;

// ── Colours ──
const INK = hex('#1b0a10');
const WHITE = hex('#fffbe8');
const PURE = hex('#ffffff');
const CRIM = ['#2e0a14', '#5c0f1d', '#a51f32', '#e0404e', '#ff8a8a'].map(hex);
const GOLD = ['#2a1d0c', '#4a3a1c', '#8a6a2a', '#d4af58', '#ffd76a', '#fffbe8'].map(hex);
const IVORY = ['#2b2228', '#4e4448', '#7a6e6a', '#a89a88', '#cfc4ac', '#ebe3cc'].map(hex);
const RAG = ['#1f1418', '#33242a', '#4c3a3a', '#6a5650', '#8c7a6a'].map(hex);
const FLESH = ['#1a1a1e', '#33373a', '#525a58', '#76806f', '#a0a890'].map(hex);
const BONE = ['#2a2420', '#5e5446', '#9a8c72', '#cfc2a0', '#f1e8cc'].map(hex);
const ROT = ['#1e0c12', '#3d1620', '#64283a'].map(hex);
const SKY = ['#1e3a5c', '#3f74a8', '#86c0e8'].map(hex);
const HAIR = ['#4a4650', '#8f8a90', '#cfcac4', '#f0ece4'].map(hex);
const GRUB = ['#6a5a3e', '#c9bb92', '#efe6c8', '#fffbe8'].map(hex);
const SAC = ['#3a1e1c', '#7a5a44', '#b89a70', '#e2d0a0', '#f8eed0'].map(hex);

const tone = (R, v) => R[clamp(round(v), 0, R.length - 1)];

// ── A little raster: shapes are built as pixel maps, then drawn with an ink outline round them ──
class Spr {
  constructor() {
    this.m = new Map();
  }
  key(x, y) {
    return (x + 512) * 4096 + (y + 512);
  }
  set(x, y, c) {
    x = round(x);
    y = round(y);
    this.m.set(this.key(x, y), [x, y, c]);
  }
  has(x, y) {
    return this.m.has(this.key(round(x), round(y)));
  }
  del(x, y) {
    this.m.delete(this.key(round(x), round(y)));
  }
  rect(x0, y0, x1, y1, c) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
  }
  oval(cx, cy, rx, ry, c) {
    for (let y = floor(cy - ry); y <= cy + ry; y++)
      for (let x = floor(cx - rx); x <= cx + rx; x++)
        if (((x - cx) / (rx + 0.3)) ** 2 + ((y - cy) / (ry + 0.3)) ** 2 <= 1) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
  }
  line(x0, y0, x1, y1, c) {
    const n = max(abs(x1 - x0), abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(lerp(x0, x1, i / n), lerp(y0, y1, i / n), typeof c === 'function' ? c(i / n) : c);
  }
  /** Draws it at (ox, oy): an ink outline round it, then its pixels. `lit`: a rim of light outside the ink on its top
   *  and back (the side toward him, whose gold lights them), so a dark body still has a silhouette on a dark wall; none
   *  above litTop (the crown stays clean gold). */
  draw(p, ox = 0, oy = 0, a = 1, rim = INK, lit = null, litTop = -99) {
    const out = new Map();
    for (const [x, y] of this.m.values())
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!this.has(x + dx, y + dy)) out.set(this.key(x + dx, y + dy), [x + dx, y + dy]);
    if (lit)
      for (const [x, y] of out.values())
        for (const [dx, dy] of [[0, -1], [-1, 0]]) {
          const X = x + dx;
          const Y = y + dy;
          if (Y > -1 || Y < litTop || this.has(X, Y) || out.has(this.key(X, Y))) continue;
          // Only where the body's top or back really faces out (not into a notch between the legs).
          if (dy === 0 && Y > -3) continue;
          p.dot(ox + X, oy + Y, lit, a);
        }
    for (const [x, y] of out.values()) p.dot(ox + x, oy + y, rim, a);
    for (const [x, y, c] of this.m.values()) p.dot(ox + x, oy + y, c, a);
  }
}

// ── The crown: the same on every head ──
/** A crown whose band sits on y = base, centred on cx: a gold band, three tall spires and two short, the crimson jewel.
 *  tilt shears it (px at the top), fused grows bone through it, hot whitens it (the flare). */
function crown(s, cx, base, { tilt = 0, fused = 0, hot = 0 } = {}) {
  const G = (v) => (hot ? (v > 2.5 ? PURE : WHITE) : tone(GOLD, v));
  const sh = (y) => round(((base - y) / 6) * tilt);
  for (let x = cx - 4; x <= cx + 4; x++) {
    s.set(x + sh(base - 1), base - 1, G(x < cx ? 2.6 : 3));
    s.set(x + sh(base - 2), base - 2, G(x < cx - 1 ? 3.4 : 4.2));
  }
  const spire = (x, h, w = 1) => {
    for (let y = 1; y <= h; y++) for (let k = 0; k < w; k++) s.set(x + k + sh(base - 2 - y), base - 2 - y, G(y === h ? 5 : k ? 3 : 4));
  };
  spire(cx - 4, 2);
  spire(cx - 2, 1);
  spire(cx - 1, 4, 3);
  spire(cx + 2, 1);
  spire(cx + 4, 2);
  s.set(cx + sh(base - 6), base - 6, G(5));
  // The jewel.
  s.set(cx + sh(base - 2), base - 2, hot ? CRIM[4] : CRIM[3]);
  s.set(cx + sh(base - 1), base - 1, hot ? CRIM[3] : CRIM[2]);
  if (fused) {
    // Bone grown up through the band: the skull has swallowed it.
    s.set(cx - 3 + sh(base - 1), base - 1, BONE[3]);
    s.set(cx + 2 + sh(base - 1), base - 1, BONE[2]);
    s.set(cx - 2 + sh(base - 3), base - 3, BONE[4]);
    s.set(cx + 3 + sh(base - 3), base - 3, BONE[3]);
  }
}
/** Light round a crown and the eyes. */
function crownLight(p, cx, base, hot, k = 1) {
  p.glow(cx, base - 3, hot ? 7 : 4, GOLD[4], (hot ? 0.75 : 0.22) * k);
  if (hot) p.light(cx, base - 4, PURE, 0.8);
}

// ── The walking kings (ranks 1 to 4) ──
const WALKERS = {
  1: { H: 46, stoop: 0, rot: 0 },
  2: { H: 40, stoop: 2, rot: 1 },
  3: { H: 34, stoop: 3, rot: 2 },
  4: { H: 28, stoop: 5, rot: 3 },
};

/** A walking king, feet at (0, 0), facing right. f 0 and 1 the strides, 2 the crown flared white. */
function walker(p, rank, f) {
  const { H, stoop, rot } = WALKERS[rank];
  const s = new Spr();
  const hot = f === 2;
  const stride = f === 1 ? 1 : 0;
  const top = -H; // the top of the head
  const sy = top + (rot >= 3 ? 8 : 10); // the shoulders
  const hx = stoop; // the head's centre
  const hem = rot >= 3 ? -7 : -2;
  const R = rot === 0 ? IVORY : rot === 1 ? IVORY : RAG;
  const lo = rot === 0 ? 1.4 : rot === 1 ? 0.8 : 1.9; // the rotting ones a step lighter, so they read on the dark wall

  // Feet and legs: gold greaves under the robe, or bone.
  const feet = stride ? [-1, 2] : [-4, 4];
  if (rot >= 3) {
    // Bent bony legs under short rags, knees forward.
    for (const [i, fx] of feet.entries()) {
      const kx = fx + 2;
      const ky = -6;
      s.line(fx - 1 + (i ? 1 : 0), hem + 1, kx, ky, BONE[i ? 3 : 2]);
      s.line(kx, ky, fx, -1, BONE[i ? 3 : 2]);
      s.set(fx + 1, 0, BONE[i ? 3 : 1]);
      s.set(fx, 0, BONE[i ? 2 : 1]);
    }
  } else {
    for (const [i, fx] of feet.entries()) {
      s.rect(fx - 1, -1, fx + 2, 0, (x) => tone(rot ? GOLD : GOLD, (i ? 3.4 : 2.4) + (x > fx ? 0.6 : 0) - rot * 0.8));
    }
  }

  // The robe: from the shoulders to the hem, widening, swaying with the stride; ragged as it rots.
  for (let y = sy; y <= hem; y++) {
    const t = (y - sy) / max(1, hem - sy);
    const cx = lerp(stoop * 0.7, 0, t) + (stride ? 0 : t * 0.8);
    const hw = lerp(rot >= 3 ? 4.5 : 5, rot >= 3 ? 6.5 : 7, t);
    for (let x = floor(cx - hw); x <= cx + hw; x++) {
      // Tatters: long strips missing at the hem, holes as it rots.
      if (rot >= 2 && y > hem - 6 && rand(x, 31, rank) < 0.25 + rot * 0.08 && y > hem - 6 + rand(x, 7) * 5) continue;
      const u = (x - (cx - hw)) / (2 * hw);
      const fold = sin(x * 1.3 + t * 2) * 0.5;
      let c = tone(R, lo + u * 2.6 + fold - t * 0.6);
      // Gold trim down the front edge and along the hem.
      if (rot < 2 && (x >= cx + hw - 0.5 || y === hem)) c = tone(GOLD, rot ? 2.4 : 3.2 - (y === hem ? 0.6 : 0));
      // Rot: gold leaf peeled to grey flesh, dark wet patches.
      if (rot === 1 && rand(x >> 1, y >> 1, 5) < 0.22) c = tone(FLESH, 1.6 + u * 2);
      if (rot >= 2 && rand(x, y >> 1, 9) < 0.14) c = ROT[1 + ((x + y) & 1)];
      s.set(x, y, c);
    }
  }
  // The sky-blue stole, faded to grey on the second, gone after.
  if (rot <= 1)
    for (let y = sy + 1; y <= hem - 2; y++) {
      const t = (y - sy) / (hem - sy);
      const x = round(lerp(stoop * 0.7, 0, t) + (stride ? 0 : t * 0.8)) + 2;
      s.set(x, y, rot ? mix(SKY[0], FLESH[2], 0.5) : SKY[1]);
      s.set(x + 1, y, rot ? mix(SKY[1], FLESH[3], 0.5) : SKY[2]);
    }
  // The chest: a gold breastplate; flaking on the second; open ribs after.
  const cx0 = round(stoop * 0.7);
  if (rot === 0) s.rect(cx0 - 3, sy + 1, cx0 + 4, sy + 7, (x, y) => tone(GOLD, 2.6 + (x - cx0 + 3) * 0.3 - (y - sy) * 0.08));
  else if (rot === 1) {
    s.rect(cx0 - 3, sy + 1, cx0 + 4, sy + 7, (x, y) => (rand(x, y, 3) < 0.35 ? tone(FLESH, 2 + (x - cx0) * 0.3) : tone(GOLD, 2.2 + (x - cx0 + 3) * 0.25)));
    // Gilt curling off: bright flakes lifted from the plate.
    s.set(cx0 + 5, sy + 2, GOLD[5]);
    s.set(cx0 + 6, sy + 4, GOLD[4]);
  } else {
    // Open ribs: bone bars over a wet dark cavity.
    s.rect(cx0 - 3, sy + 1, cx0 + 3, sy + 8, ROT[0]);
    for (let r = 0; r < 4; r++) s.line(cx0 - 3, sy + 2 + r * 2, cx0 + 3, sy + 1 + r * 2, (u) => tone(BONE, 2.2 + u * 1.8));
    s.line(cx0 - 1, sy + 1, cx0 - 1, sy + 8, BONE[1]);
  }
  // Grubs at the collar and dropping from the sleeve.
  if (rot >= 1) {
    s.set(cx0 - 2, sy, GRUB[2]);
    s.set(cx0 + 1, sy - 1 + stride, GRUB[3]);
    s.set(cx0 + 2, sy, GRUB[1]);
  }

  // The arm: a sleeve from the shoulder, the hand swinging with the stride.
  const ax = cx0 + 2;
  const hand = stride ? [cx0 + 6, sy + 12] : [cx0 - 1, sy + 13];
  if (rot >= 2) {
    s.line(ax, sy + 1, (ax + hand[0]) / 2, sy + 7, RAG[2]);
    s.line(ax + 1, sy + 1, (ax + hand[0]) / 2 + 1, sy + 7, RAG[3]);
    s.line((ax + hand[0]) / 2, sy + 7, hand[0], hand[1], BONE[3]);
    s.set(hand[0] + 1, hand[1] + 1, BONE[2]);
    s.set(hand[0] - 1, hand[1] + 1, BONE[2]);
    // Maggots spill from the sleeve.
    s.set((ax + hand[0]) / 2, sy + 9 + stride, GRUB[2]);
    s.set((ax + hand[0]) / 2 + 1, sy + 11 - stride, GRUB[1]);
  } else {
    for (let k = 0; k < 3; k++) s.line(ax + k - 1, sy + 1, hand[0] + k - 1, hand[1] - 2, tone(IVORY, 2.5 + k * 0.8 - rot));
    s.rect(hand[0], hand[1] - 1, hand[0] + 1, hand[1], tone(FLESH, 3 - rot));
  }

  // Hair behind the head, down past the shoulders.
  if (rot <= 2)
    for (let y = top + 1; y <= sy + (rot ? 2 : 5); y++) {
      const w = rot === 2 ? 1 : 3;
      for (let x = hx - 4 - w + 1; x <= hx - 3; x++) if (rot < 2 || (x + y) % 2) s.set(x, y, tone(HAIR, (rot ? 1.2 : 2.2) + (x - hx + 4) * 0.4));
    }

  // The head.
  const hy = top;
  if (rot <= 1) {
    s.rect(hx - 3, hy + 1, hx + 3, hy + 7, (x, y) => tone(FLESH, (rot ? 2.2 : 2.8) + (x - hx) * 0.3 - (y - hy) * 0.1));
    // Brow, sunk eyes, crimson.
    s.set(hx + 1, hy + 3, INK);
    s.set(hx + 3, hy + 3, INK);
    s.set(hx + 1, hy + 4, rot ? CRIM[2] : CRIM[3]);
    s.set(hx + 3, hy + 4, rot ? CRIM[2] : CRIM[3]);
    if (hot) {
      s.set(hx + 1, hy + 4, CRIM[4]);
      s.set(hx + 3, hy + 4, CRIM[4]);
    }
    // The beard: long and white, then thin and grey, grubs in it.
    const bl = rot ? 6 : 10;
    for (let y = hy + 6; y <= hy + 6 + bl; y++) {
      const w = y < hy + 9 ? 3 : y < hy + 12 ? 2 : 1;
      for (let x = hx + 3 - w * 2; x <= hx + 3; x++) if (!rot || (x + y) % 2 === 0) s.set(x, y, tone(HAIR, (rot ? 1.4 : 2.4) + (x - hx) * 0.3 - (y - hy) * 0.04));
    }
    if (rot) s.set(hx + 1, hy + 9, GRUB[3]);
  } else if (rot === 2) {
    // Half a face: grey flesh to the back, the skull bared to the front, the jaw hanging.
    s.rect(hx - 3, hy + 1, hx + 3, hy + 6, (x, y) => (x >= hx + 1 ? tone(BONE, 3.2 + (x - hx) * 0.2 - (y - hy) * 0.1) : tone(FLESH, 2 + (x - hx) * 0.3)));
    s.set(hx + 1, hy + 3, INK);
    s.set(hx + 2, hy + 3, INK);
    s.set(hx + 1, hy + 4, CRIM[4]);
    s.set(hx + 2, hy + 4, CRIM[4]);
    s.rect(hx, hy + 7, hx + 3, hy + 9, (x, y) => (y === hy + 8 && x > hx ? ROT[0] : tone(BONE, 2.6)));
    s.set(hx + 2, hy + 7, BONE[4]);
  } else {
    // A skull, the crown grown into it.
    s.oval(hx, hy + 4, 3, 3, (x, y) => tone(BONE, 3 + (x - hx) * 0.35 - (y - hy - 2) * 0.25));
    s.set(hx + 1, hy + 4, INK);
    s.set(hx + 2, hy + 4, INK);
    s.set(hx + 1, hy + 5, CRIM[4]);
    s.set(hx + 2, hy + 5, CRIM[4]);
    s.set(hx + 3, hy + 6, INK);
    s.rect(hx, hy + 7, hx + 3, hy + 8, (x) => (x % 2 ? BONE[3] : BONE[1]));
  }
  crown(s, hx, hy + 1, { tilt: rot === 2 ? -2 : rot === 3 ? 1 : 0, fused: rot >= 3, hot });

  shadow(p, 0, 9);
  s.draw(p, 0, 0, 1, INK, rot >= 2 ? CRIM[3] : null, hy + 2);
  // Shed as it strides: gilt flakes, grubs, falling behind it.
  if (f < 2) shed(p, f, [rot <= 1 && GOLD[4], rot >= 1 && GRUB[2], rot >= 3 && BONE[3]], -8, sy + 2, hem);
  // Light: the crown, the eyes.
  crownLight(p, hx, hy + 1, hot);
  p.light(hx + 2, hy + 4, CRIM[3], hot ? 0.9 : 0.4);
  if (rot >= 1) p.glow(hx + 2, hy + 4, 2.5, CRIM[2], 0.25);
}

/** What falls off a striding king, behind it (x from bx back): a few pixels of each colour given, lower in the second
 *  stride frame than in the first, between heights y0 and y1. */
function shed(p, f, cols, bx, y0, y1) {
  let k = 0;
  for (const c of cols) {
    if (!c) continue;
    for (let j = 0; j < 2; j++, k++) {
      const x = bx - 1 - round(rand(k, 41) * 5) - f;
      const y = round(lerp(y0, y1, (k * 0.37 + rand(k, 43) * 0.4) % 1)) + f * 4;
      if (y > -1) continue;
      p.px(x, y, c);
      if (rand(k, 47) < 0.5) p.px(x, y + 1, INK);
    }
  }
}
/** A wet smear on the sand behind a crawler, from x0 back to x1 (x1 < x0): rot with a crimson glint. */
function smear(p, f, x0, x1) {
  for (let x = x1; x <= x0; x++) {
    const e = (x - x1) / (x0 - x1);
    p.blend(x, 1, ROT[1], 0.6 + 0.35 * e);
    if (e > 0.3) p.blend(x, 0, ROT[2], 0.5 * e);
    if (rand(x, 53) < 0.25) p.blend(x, 2, ROT[0], 0.5);
  }
  p.px(x0 - 3 - f * 2, 0, CRIM[2]);
  p.px(x1 + 2 + f, 1, CRIM[3]);
}

/** A soft dark stain under whatever stands on the sand. */
function shadow(p, x, w) {
  for (let i = -w; i <= w; i++) {
    const a = 0.55 * (1 - (i / (w + 1)) ** 2);
    p.blend(x + i, 1, INK, a);
    if (abs(i) < w - 2) p.blend(x + i, 2, INK, a * 0.6);
  }
}

// ── The crawling kings (ranks 5 to 7) ──
/** Rank 5, 22 high: a skeleton in rags on all fours, its spine humped, its crowned skull thrust forward. */
function crawler(p, f) {
  const s = new Spr();
  const hot = f === 2;
  const st = f === 1 ? 1 : 0;
  // Four bone limbs to the sand, drawn first so the body hangs over them.
  const legs = st ? [[-7, -3], [-4, 1], [4, 3], [7, 8]] : [[-8, -6], [-5, -2], [4, 6], [7, 10]];
  for (const [i, [hip, foot]] of legs.entries()) {
    const kx = (hip + foot) / 2 + (i < 2 ? -2 : 2);
    s.line(hip, -9, kx, -5, BONE[i % 2 ? 3 : 2]);
    s.line(kx, -5, foot, 0, BONE[i % 2 ? 3 : 2]);
    s.set(foot + 1, 0, BONE[1]);
  }
  // The back: humped, rags draped over it and hanging in strips; lit along its ridge.
  for (let x = -8; x <= 6; x++) {
    const y0 = round(-13 - sin(((x + 8) / 14) * PI) * 5);
    const hang = -6 + (rand(x, 3) < 0.5 ? round(rand(x, 4) * 5) : 0);
    for (let y = y0; y <= hang; y++) {
      const d = y - y0;
      s.set(x, y, d === 0 ? (x % 2 ? BONE[3] : BONE[2]) : rand(x, y, 9) < 0.1 ? ROT[2] : tone(RAG, 4.2 - d * 0.26));
    }
  }
  // Ribs through the rags, a gash of wet rot.
  for (let r = 0; r < 3; r++) s.line(-4 + r * 3, -15 - (r === 1 ? 1 : 0), -5 + r * 3, -10, BONE[2]);
  s.set(0, -9, ROT[2]);
  s.set(1, -9, ROT[1]);
  // Grubs dropping from the belly.
  s.set(-2, -5 + st, GRUB[2]);
  s.set(2, -4 - st, GRUB[3]);
  // The skull, forward and low, the crown on it.
  const hx = 9;
  const hy = -16;
  s.oval(hx, hy, 3, 2.6, (x, y) => tone(BONE, 3 + (x - hx) * 0.35 - (y - hy) * 0.3));
  s.set(hx + 1, hy, INK);
  s.set(hx + 2, hy, CRIM[4]);
  s.set(hx + 2, hy + 1, CRIM[4]);
  s.rect(hx, hy + 3, hx + 3, hy + 3, (x) => (x % 2 ? BONE[3] : BONE[1]));
  crown(s, hx - 1, hy - 2, { tilt: 1, fused: 1, hot });
  shadow(p, 0, 11);
  if (f < 2) smear(p, f, -10, -21);
  s.draw(p, 0, 0, 1, INK, CRIM[3], hy - 1);
  if (f < 2) shed(p, f, [BONE[3], GRUB[2]], -9, -16, -4);
  crownLight(p, hx - 1, hy - 2, hot);
  p.light(hx + 2, hy, CRIM[3], hot ? 0.9 : 0.5);
}

/** Rank 6, 16 high: a ribcage hauling itself on two long arms, the crown dragged behind it on a sinew. */
function ribcage(p, f) {
  const s = new Spr();
  const hot = f === 2;
  const st = f === 1 ? 1 : 0;
  // The crown, dragged behind on the sand.
  crown(s, -10, 0, { tilt: -3, hot });
  // The sinew to it, wet.
  s.line(-8, -4, -6, -8, ROT[2]);
  s.line(-9, -3, -8, -4, ROT[2]);
  // The cage: curved ribs over a dark gut sac.
  s.oval(-1, -8, 6.5, 5, (x, y) => tone(ROT, 0.6 + (y + 8) * -0.15 + (x + 1) * 0.06));
  for (let r = -5; r <= 5; r += 2) {
    const x = r - 1;
    s.line(x, -13 + abs(r) * 0.4, x + (r > 0 ? 1 : -1), -4, (u) => tone(BONE, 3.4 - u * 1.6));
  }
  s.line(-6, -12, 5, -13, BONE[3]);
  // Grubs squeezing out between the ribs.
  s.set(-2, -4, GRUB[2]);
  s.set(1, -3 + st, GRUB[3]);
  s.set(3, -5, GRUB[1]);
  // A skull slung low at the front.
  s.oval(7, -9, 2.6, 2.4, (x, y) => tone(BONE, 3 + (x - 7) * 0.3 - (y + 9) * 0.3));
  s.set(8, -9, INK);
  s.set(9, -9, CRIM[4]);
  s.set(9, -8, CRIM[4]);
  s.set(8, -6, BONE[1]);
  // Two long arms reaching forward and dragging.
  const reach = st ? [[4, -11, 9, -15, 14, 0], [2, -10, 6, -12, 10, 0]] : [[4, -11, 11, -13, 15, 0], [2, -10, 5, -9, 8, 0]];
  for (const [i, [sx, sy, ex, ey, hx, hy]] of reach.entries()) {
    s.line(sx, sy, ex, ey, BONE[i ? 2 : 3]);
    s.line(ex, ey, hx, hy, BONE[i ? 2 : 3]);
    s.set(hx + 1, hy, BONE[1]);
    s.set(hx - 1, hy, BONE[2]);
  }
  shadow(p, 0, 12);
  if (f < 2) smear(p, f, -15, -21);
  s.draw(p, 0, 0, 1, INK, GOLD[3]);
  if (f < 2) shed(p, f, [GRUB[2], BONE[3]], -6, -13, -4);
  crownLight(p, -10, 0, hot);
  p.light(9, -9, CRIM[3], 0.6);
}

/** Rank 7, 14 high: a bloated grub-sac with a crowned skull for a head, skittering on six finger bones. */
function grubsac(p, f) {
  const s = new Spr();
  const hot = f === 2;
  const st = f === 1 ? 1 : 0;
  // Finger-bone legs, insect-jointed, three a side alternating.
  for (let i = 0; i < 3; i++) {
    const bx = -6 + i * 4;
    const lift = (i + st) % 2;
    const far = [bx - 3, -10, bx - 5 + i, -lift];
    const near = [bx + 2, -11, bx + 4 + i, -(1 - lift)];
    s.line(bx, -5, far[0], far[1], BONE[2]);
    s.line(far[0], far[1], far[2], far[3], BONE[2]);
    s.line(bx + 1, -5, near[0], near[1], BONE[3]);
    s.line(near[0], near[1], near[2], near[3], BONE[3]);
  }
  // The sac: swollen, ringed in creases, wet and pale, its belly dark and raw.
  const cx = -2 + st * 0.5;
  s.oval(cx, -6, 7, 5, (x, y) => {
    const ring = (x + 21 + st) % 3 === 0;
    const d = (y + 6) / 5;
    if (d > 0.55) return ROT[d > 0.8 ? 1 : 2];
    return ring ? SAC[1] : tone(SAC, 3.2 - (d + 1) * 1.1 + (x - cx) * 0.06);
  });
  // A wet sheen, dark things moving under the skin.
  s.set(cx - 3, -10, PURE);
  s.set(cx - 2, -10, SAC[4]);
  s.set(cx + 1, -9, SAC[4]);
  s.set(cx - 1, -7, ROT[2]);
  s.set(cx + 2 - st, -6, ROT[2]);
  // The skull at its front.
  const hx = 7;
  const hy = -7;
  s.oval(hx, hy, 3, 3, (x, y) => tone(BONE, 3 + (x - hx) * 0.3 - (y - hy) * 0.3));
  s.set(hx + 1, hy, INK);
  s.set(hx + 2, hy, CRIM[4]);
  s.set(hx + 2, hy + 1, CRIM[4]);
  s.set(hx + 1, hy + 2, INK);
  s.set(hx + 3, hy + 2, INK);
  crown(s, hx, hy - 2, { tilt: 0, fused: 1, hot });
  shadow(p, 0, 10);
  if (f < 2) smear(p, f, -9, -20);
  s.draw(p, 0, 0, 1, INK, GOLD[3], hy - 1);
  if (f < 2) shed(p, f, [GRUB[3], GRUB[2]], -9, -11, -3);
  crownLight(p, hx, hy - 2, hot);
  p.light(hx + 2, hy, CRIM[3], 0.6);
}

// ── Kneeling: turned back to face him (to the left), bowed low, half as high ──
const KNEEL_H = { 1: 23, 2: 20, 3: 17, 4: 14, 5: 11, 6: 8, 7: 7 };
function kneel(p, rank) {
  const s = new Spr();
  const H = KNEEL_H[rank];
  if (rank <= 4) {
    // A bowed back: highest over the hips, falling to the bent head in front (left) and the heels behind; the robe spread
    // on the sand. Lit along the curve of the back; gold trim on it while there is gilt left, bone knuckles of spine after.
    const R = rank <= 2 ? IVORY : RAG;
    const peak = rank <= 2 ? H - 6 : H - 3;
    const prof = (x) => (x <= 2 ? peak * (1 - ((x - 2) / 10) ** 2) : peak * (1 - ((x - 2) / 7.5) ** 2));
    for (let x = -7; x <= 8; x++) {
      const h = max(3, round(prof(x)));
      for (let y = -h; y <= 0; y++) {
        if (rank >= 3 && y > -3 && rand(x, 13, rank) < 0.3) continue;
        const d = y + h; // depth under the back's surface
        let c = tone(R, (rank <= 2 ? 3.6 : 2.6) - d * 0.22 - (x > 4 ? 0.6 : 0));
        if (d === 0) c = rank <= 2 ? tone(GOLD, rank === 1 ? 3.6 : 2.8) : x % 2 ? BONE[3] : RAG[3];
        if (rank === 2 && d > 1 && rand(x >> 1, y >> 1, 17) < 0.22) c = tone(FLESH, 2.4 - d * 0.1);
        if (rank >= 3 && d > 1 && rand(x, y, 19) < 0.14) c = ROT[1 + ((x + y) & 1)];
        if (y === 0 && rank <= 2) c = GOLD[2];
        s.set(x, y, c);
      }
    }
    // The stole hanging off the shoulder to the sand, or ribs showing through the rags.
    if (rank === 1) for (let y = -peak + 4; y <= -1; y++) (s.set(-3, y, SKY[1]), s.set(-2, y, SKY[2]));
    if (rank >= 3) for (let r = 0; r < 3; r++) s.line(r * 2 - 1, -peak + 3, r * 2 - 2, -peak + 7, BONE[2]);
    if (rank >= 2) (s.set(-1, -peak + 1, GRUB[3]), s.set(1, -peak + 2, GRUB[2]));
    // The bent head, forehead to the sand, and a hand flat before it.
    const hx = -8;
    const hy = -round(prof(-7)) + 2;
    if (rank <= 2) {
      s.oval(hx, hy, 2.6, 3, (x, y) => tone(FLESH, 2.6 - (y - hy) * 0.3 - rank * 0.3));
      for (let y = hy - 2; y <= hy + 3; y++) s.set(hx + 2, y, tone(HAIR, 3 - rank * 0.6));
      for (let y = hy + 2; y <= -1; y++) s.set(hx - 1 + (y % 2), y, tone(HAIR, 3 - rank * 0.6));
      s.set(hx - 2, hy, CRIM[3]);
    } else {
      s.oval(hx, hy, 2.6, 2.8, (x, y) => tone(BONE, 3.2 - (y - hy) * 0.35));
      s.set(hx - 2, hy - 1, INK);
      s.set(hx - 2, hy, CRIM[3]);
      s.set(hx - 1, hy + 2, INK);
    }
    s.rect(-11, -1, -9, 0, rank <= 2 ? FLESH[3] : BONE[3]);
    crown(s, hx - 2, hy - 2, { tilt: -3, fused: rank >= 4 });
    shadow(p, 0, 11);
    s.draw(p);
    crownLight(p, hx - 2, hy - 2, 0, 0.8);
    p.light(hx - 2, hy, CRIM[3], 0.5);
    return;
  }
  // The crawlers press themselves flat, the crown pushed forward on the sand.
  const w = rank === 5 ? 9 : 8;
  for (let x = -w + 2; x <= w; x++) {
    const h = round((H - 2) * sin(((x + w - 2) / (2 * w - 2)) * PI) + 1);
    for (let y = -h; y <= 0; y++) {
      const d = y + h;
      const c = rank === 7 ? (y > -2 ? ROT[1] : d === 0 ? SAC[3] : (x + 9) % 3 ? SAC[2] : SAC[1]) : d === 0 ? (x % 2 ? BONE[3] : RAG[3]) : tone(RAG, 2.4 - d * 0.35);
      s.set(x, y, c);
    }
  }
  s.oval(-w + 1, -3, 2.6, 2.4, (x, y) => tone(BONE, 3 - (x + w) * 0.1 - (y + 3) * 0.3));
  s.set(-w, -3, INK);
  s.set(-w, -2, CRIM[3]);
  crown(s, -w - 3, 0, { tilt: -2, fused: 1 });
  shadow(p, 0, 11);
  s.draw(p);
  crownLight(p, -w - 3, 0, 0, 0.8);
}
/** Frame f of aldric.king: rank floor(f / 4) + 1, pose f % 4 (stride, stride, flare, kneel). */
function king(p, f) {
  const rank = floor(f / 4) + 1;
  const pose = f % 4;
  if (pose === 3) return kneel(p, rank);
  if (rank <= 4) return walker(p, rank, pose);
  if (rank === 5) return crawler(p, pose);
  if (rank === 6) return ribcage(p, pose);
  return grubsac(p, pose);
}

// ── The gilded strips: frame f is 14 + 12 f px long, from x 0 to the right; its outer end marked. The first SOLID_N are
// solid (a king too tall to hop: dash through or keep away), the next HOP_N dashed with up-chevrons (hop it) ──
const STRIP_MIN = 14;
const STRIP_STEP = 12;
const SOLID_N = 5;
const HOP_N = 10;
function strip(p, f) {
  const hop = f >= SOLID_N;
  const L = STRIP_MIN + (hop ? f - SOLID_N : f) * STRIP_STEP;
  for (let x = 0; x < L; x++) {
    const end = x >= L - 2;
    if (hop) {
      // Dashes of gold, 5 on and 3 off, on a thin crimson line that runs through the gaps.
      const on = (L - 1 - x) % 8 < 5 || end;
      if (on) {
        p.px(x, -2, INK);
        p.px(x, -1, end ? PURE : GOLD[3]);
        p.px(x, 0, end ? GOLD[5] : GOLD[2]);
        p.px(x, 1, CRIM[2]);
        p.px(x, 2, INK);
        if ((L - 1 - x) % 8 === 2) p.px(x, -1, GOLD[4]);
      } else {
        p.px(x, 0, INK);
        p.px(x, 1, CRIM[1]);
        p.px(x, 2, INK);
      }
      continue;
    }
    const head = x < 2;
    p.px(x, -3, INK);
    p.px(x, -2, CRIM[2]);
    p.px(x, -1, end ? PURE : GOLD[4]);
    p.px(x, 0, end ? GOLD[5] : GOLD[3]);
    p.px(x, 1, CRIM[2]);
    p.px(x, 2, INK);
    if (head) {
      p.px(x, -1, GOLD[3]);
      p.px(x, 0, GOLD[2]);
    }
    // Glints of gold leaf running along it.
    if (x % 9 === 4) p.px(x, -1, WHITE);
  }
  if (hop) {
    // Crimson chevrons pointing up, standing in the gaps: over this one, jump.
    for (let x = L - 1 - 6; x > 3; x -= 16) {
      p.px(x, -5, CRIM[4]);
      p.px(x - 1, -4, CRIM[3]);
      p.px(x + 1, -4, CRIM[3]);
      p.px(x - 2, -3, CRIM[2]);
      p.px(x + 2, -3, CRIM[2]);
      p.px(x, -4, INK);
      p.px(x, -3, INK);
    }
  } else {
    // Chevrons, pointing the way the king will stride.
    for (let x = 6; x < L - 6; x += 10) {
      p.px(x, -1, CRIM[1]);
      p.px(x + 1, -1, CRIM[1]);
      p.px(x + 1, 0, CRIM[1]);
      p.px(x + 2, 0, CRIM[1]);
      p.px(x - 1, -1, GOLD[5]);
    }
    p.glowLine(3, -0.5, L - 4, -0.5, 3, GOLD[4], 0.3);
  }
  // The outer end: a crimson post, where it will stop.
  for (let y = -4; y <= 3; y++) {
    p.px(L - 1, y, y === -4 || y === 3 ? INK : CRIM[3]);
    p.px(L, y, INK);
  }
  p.px(L - 2, -4, INK);
  p.px(L - 2, 3, INK);
}

// ── The rise: as the strike falls, the king snaps solid out of its husk: a white core at its feet and up its body, a
// ring of gilt dust thrown out flat along the sand, and a spray of ichor that spatters it. 64 x 28, feet at (32, 23) ──
function rise(p, f) {
  const t = f / 20;
  // Kept inside its canvas (x -32 to 31, y -23 to 4).
  const inn = (x, y) => x >= -31 && x <= 30 && y >= -22 && y <= 3;
  const blob = (x, y, c, a = 1, big = true) => {
    for (const [dx, dy] of big ? [[0, 0], [1, 0], [0, -1], [1, -1]] : [[0, 0]]) if (inn(x + dx, y + dy)) p.dot(round(x) + dx, round(y) + dy, c, a);
  };
  // The white core: one frame, a hard flash flat on the sand and a column up the body's line.
  if (f === 0) {
    for (let x = -15; x <= 15; x++) {
      const e = 1 - (x / 16) ** 2;
      const h = round(e * 4);
      for (let y = -h; y <= 1; y++) p.px(x, y, y === -h ? GOLD[5] : e > 0.5 ? PURE : WHITE);
      if (abs(x) > 12) p.px(x, 0, GOLD[4]);
    }
    for (let y = -21; y <= -4; y++) {
      const w = y < -16 ? 1 : 2;
      for (let x = -w; x <= w; x++) p.blend(x, y, abs(x) < 2 ? PURE : WHITE, 0.95 - (y + 21) * 0.01 - (y < -16 ? (-16 - y) * 0.12 : 0));
    }
    p.glow(0, -6, 12, GOLD[4], 0.9);
    // Sparks of ink and crimson at the rim.
    for (let i = 0; i < 6; i++) p.px(-18 + i * 7, -1 - (i % 2) * 2, i % 2 ? CRIM[3] : INK);
    return;
  }
  // The dust ring: clumps of gilt thrown out flat along the sand, darkening and thinning as they go.
  const r = 9 + (t - 0.05) * 110;
  const k = 1 - (t - 0.05) / 0.2;
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * 2 * PI + rand(i, 90) * 0.2;
    if (rand(i, 91) < (f - 1) * 0.22) continue;
    const x = cos(ang) * r * (0.85 + rand(i, 99) * 0.3);
    const up = sin(ang) < 0;
    const y = up ? sin(ang) * (3 + r * 0.22) : sin(ang) * 1.5;
    const c = f === 1 ? (rand(i, 92) < 0.4 ? GOLD[5] : GOLD[4]) : f === 2 ? (rand(i, 92) < 0.3 ? GOLD[4] : GOLD[3]) : rand(i, 92) < 0.4 ? GOLD[3] : GOLD[2];
    blob(x, y, c, clamp(0.5 + k, 0, 1), f < 4 && rand(i, 93) < 0.7);
    if (f < 3 && rand(i, 94) < 0.5) blob(x * 0.7, y * 0.6 + 1, GOLD[2], 0.8, false);
  }
  // A low pall of dust over the sand where it stood.
  for (let x = -r * 0.7; x <= r * 0.7; x++) if (inn(x, -1)) p.blend(x, -1, GOLD[2], 0.35 * k + 0.1);
  // Ichor: fat droplets flung up and out, falling, each with a tail.
  for (let i = 0; i < 12; i++) {
    const vx = (rand(i, 95) - 0.5) * 2 * 120;
    const vy = 90 + rand(i, 96) * 110;
    const e = t - 0.02;
    const x = vx * e;
    const y = -vy * e + 520 * e * e - 4;
    if (y > 1 || !inn(x, y) || !inn(x - vx * 0.02, y + vy * 0.02)) continue;
    blob(x, y, i % 3 ? CRIM[2] : CRIM[3], 1, i % 2 === 0);
    p.dot(round(x - vx * 0.02), round(y + vy * 0.02 - 520 * e * 0.04), CRIM[1]);
    if (i % 4 === 0) p.dot(round(x) + 1, round(y) - 1, CRIM[4]);
  }
  // Spatter landing on the sand.
  for (let i = 0; i < 9; i++) {
    if (t < 0.07 + i * 0.012) continue;
    const x = round((rand(i, 97) - 0.5) * 50);
    p.px(x, 1, CRIM[2]);
    p.px(x + 1, 1, CRIM[1]);
    if (i % 3 === 0) p.px(x, 0, CRIM[3]);
  }
}

// ── The husk: a gilded shell of a king, split down the spine; its halves sag apart, ichor strings snapping ──
function husk(p, t) {
  const D = 5 / 12;
  const u = clamp(t / D, 0, 1);
  // The shell's silhouette (a standing king with his crown), as a test.
  const inside = (x, y) => {
    if (y > 0 || y < -52) return false;
    if (y < -46) return abs(x) <= 4 && (y >= -48 || abs(x) <= 1 || ((x === -4 || x === 4) && y >= -50) || (x === 0 && y >= -52));
    if (y < -37) return x >= -4 && x <= 4;
    if (y < -34) return x >= -2 && x <= 3;
    const hw = lerp(5.5, 7, (y + 34) / 34);
    return x >= -hw && x <= hw;
  };
  const edge = (x, y) => !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1);
  const fade = 1 - clamp((u - 0.55) / 0.45, 0, 1);
  const sag = 1 - 0.55 * u * u;
  for (let y = -52; y <= 0; y++)
    for (let x = -8; x <= 8; x++) {
      if (!inside(x, y)) continue;
      const side = x < 0 ? -1 : 1;
      // Each half leans away from the split about its own foot, and the whole shell sags as it empties.
      const ang = side * 0.32 * u;
      const yy = y * sag;
      const X = x * cos(ang) - yy * sin(ang) + side * u * 2.5;
      const Y = x * sin(ang) * 0.3 + yy * cos(ang);
      const split = x === 0 || x === -1;
      if (split && u > 0.05) continue;
      if (edge(x, y) || (split && u <= 0.05)) p.dot(X, Y, u < 0.2 ? PURE : y < -46 ? GOLD[5] : GOLD[4], fade);
      else p.blend(X, Y, (x + y) % 5 ? GOLD[3] : GOLD[4], 0.3 * fade);
    }
  // Ichor strings across the split, stretching and snapping.
  for (let i = 0; i < 4; i++) {
    const y0 = -12 - i * 9;
    if (u > 0.3 + i * 0.12 || u < 0.08) continue;
    const y = y0 * sag;
    const w = 1.5 + u * 2.5 - y * 0.32 * u * 0.4;
    for (let x = -w; x <= w; x += 0.5) p.dot(x, y + (1 - (x / w) ** 2) * u * 4, x > -0.5 && x < 0.5 ? CRIM[3] : CRIM[2]);
  }
  // Gold leaf shed as it goes.
  for (let i = 0; i < 12; i++) {
    const e = t - rand(i, 61) * 0.2;
    if (e < 0) continue;
    const x = (rand(i, 62) - 0.5) * 14 + sin(e * 14 + i) * 2;
    const y = -8 - rand(i, 63) * 36 + e * e * 120;
    if (y > 0) continue;
    p.dot(x, y, i % 3 ? GOLD[4] : WHITE, 1 - clamp((e - 0.25) / 0.15, 0, 1));
  }
  p.glow(0, -26, 12, GOLD[4], 0.45 * (1 - u));
}

// ── The ruin: a kneeling king cracks along hairline fractures and falls in on itself, a heap of gold leaf, bone and grubs
// on a blood-dark stain; its crown rolls off and tips over; the grubs squirm out and burrow; the heap sinks ──
/** The ruin's own time: 12 fps for the crumble (its first 5 frames), then slow (the heap's frames at 2.5 fps). */
const FAST = 5 / 12;
const SLOW = 12 / 2.5;
const warp = (T) => (T < FAST ? T : FAST + (T - FAST) * SLOW);
const BONES = ['#2a2420', '#5e5446', '#9a8c72', '#cfc2a0', '#f1e8cc'];

function ruin(o) {
  const R = new Rng(o.seed);
  const ground = () => 0;
  const bits = new Bits({ ground });
  const ps = new Particles({ rng: R, ground });
  let spilled = false;
  const spill = () => {
    // The body gives: gold leaf flutters off, bone tumbles out, dust puffs low.
    for (let i = 0; i < 16; i++)
      bits.add({ kind: B.SHARD, x: R.range(-6, 6), y: R.range(-13, -3), vx: R.range(-28, 28), vy: R.range(-46, -8), a: R.range(0, PI), va: R.range(-14, 14), s: R.range(1.5, 3), c: i % 4 ? '#ffd76a' : '#fffbe8', g: 0.22, drag: 3.5, life: R.range(0.8, 2) });
    for (let i = 0; i < 8; i++)
      bits.add({ kind: B.CHUNK, x: R.range(-6, 6), y: R.range(-12, -3), vx: R.range(-30, 30), vy: R.range(-50, -5), a: R.range(0, PI), va: R.range(-10, 10), s: R.range(1, 1.8), ramp: BONES, g: 1, drag: 0.6, bounce: 0.25, life: R.range(2, 2.6) });
    for (let i = 0; i < 7; i++) ps.spawn(P.DUST, R.range(-8, 8), R.range(-5, -1), R.range(-20, 20), R.range(-12, -3), R.range(0.7, 1.2), hex('#4a3a30'), R.range(2, 3.5));
  };
  // Grubs: they spill out of the heap, squirm across the stain and burrow.
  const grubs = Array.from({ length: 9 }, (_, i) => ({ x: R.range(-6, 6), d: i % 2 ? 1 : -1, sp: R.range(3, 7), ph: R.range(0, 6), born: 0.3 + i * 0.06, gone: R.range(1.7, 2.3) }));
  const roll = R.sign();
  let T = 0;
  let t = 0;
  return {
    update(dt) {
      const t1 = warp(T + dt);
      let d = t1 - t;
      T += dt;
      t = t1;
      while (d > 0) {
        const h = min(d, 1 / 60);
        if (!spilled && t - d + h >= 0.08) (spilled = true), spill();
        bits.update(h);
        ps.update(h);
        d -= h;
      }
    },
    drawBack(p) {
      // The stain soaks out across the sand, 34 px wide when it has spread: blood-dark, a lit crimson lip on its far edge,
      // a wet glint, flecked with gold leaf. It does not fade here (the glyph fades it out at the end).
      const w = 10 + min(1, t / 0.45) * 7;
      const rows = [0.86, 1, 0.92, 0.66];
      for (let r = 0; r < 4; r++) {
        const hw = round(w * rows[r]);
        for (let x = -hw; x <= hw; x++) {
          const edge = abs(x) >= hw - 1;
          let c = r === 0 ? CRIM[2] : edge ? CRIM[0] : (x + r * 3) % 7 === 0 ? CRIM[0] : CRIM[1];
          if (r === 3 && edge) c = INK;
          p.blend(x, r, c, 0.85);
        }
      }
      // Wet highlights, and gold leaf stuck in it.
      p.px(round(-w * 0.45), 1, CRIM[4]);
      p.px(round(-w * 0.45) + 1, 1, CRIM[3]);
      p.px(round(w * 0.5), 2, CRIM[3]);
      for (let x = round(-w) + 2; x < w - 2; x++) if (rand(x, 71) < 0.12) p.px(x, 1 + (x & 1), GOLD[3]);
      ps.draw(p, 'back');
    },
    draw(p) {
      const s = new Spr();
      if (t < 0.12) {
        // The kneeling body, cracked: hairline fractures glowing gold, the halves easing apart.
        const u = t / 0.12;
        const gap = round(u * 2);
        for (let x = -7; x <= 7; x++) {
          const h = round(12 * (1 - (x / 9) ** 2)) - round(u * 3);
          for (let y = -h; y <= 0; y++) {
            const crack = x === round(sin(y * 0.9) * 1.2) || (y === round(-h * 0.5 + x * 0.4) && abs(x) < 5);
            const X = x + (x < 0 ? -gap : x > 0 ? gap : 0);
            s.set(X, y, crack ? (u < 0.5 ? PURE : GOLD[4]) : y === -h ? BONE[3] : tone(RAG, 2.8 - (y + h) * 0.2));
          }
        }
      }
      // The heap: piles up as the body falls in, squirms, then sinks into the stain.
      const rise = clamp((t - 0.06) / 0.3, 0, 1);
      const sink = clamp((t - 1.3) / 1.1, 0, 1);
      const H = (1 - (1 - rise) ** 2) * 8 * (1 - sink * 0.8);
      const W = 11;
      if (H > 0.5) {
        // A smooth mound of rags and rot, lit on top; on it lie clustered flakes of gold leaf and pieces of bone.
        const top = [];
        for (let x = -W; x <= W; x++) {
          const h = max(0, round(H * (1 - (x / (W + 1)) ** 2) + (rand(x >> 1, 83) - 0.5) * 1.2));
          top[x + W] = h;
          for (let y = -h; y <= 0; y++) {
            const d = y + h;
            s.set(x, y, d === 0 ? RAG[4] : d === 1 ? RAG[3] : (x + 3 * y) % 7 === 0 && d > 2 ? ROT[2] : tone(RAG, 2.4 - d * 0.35));
          }
        }
        for (let i = 0; i < 6; i++) {
          const x = round((rand(i, 87) - 0.5) * 2 * (W - 2));
          const y = -top[x + W];
          if (top[x + W] < 1) continue;
          if (i % 3 === 2) {
            // A bone: pale, a dark underside.
            s.set(x, y, BONE[4]);
            s.set(x + 1, y, BONE[3]);
            s.set(x - 1, y, BONE[3]);
            s.set(x, y + 1, BONE[1]);
          } else {
            s.set(x, y, GOLD[5]);
            s.set(x + 1, y, GOLD[4]);
            s.set(x + 1, y + 1, GOLD[2]);
          }
        }
      }
      const fade = 1;
      s.draw(p, 0, 0, fade);
      bits.draw(p);
      ps.draw(p, 'front');
      // The crown: drops onto the heap, rolls off it and tips over on the sand.
      {
        const fall = clamp(t / 0.3, 0, 1);
        const rollU = clamp((t - 0.3) / 0.5, 0, 1);
        const cx = round(roll * (1 + (1 - (1 - rollU) ** 2) * 10));
        const c = new Spr();
        // It rolls off the heap and comes to rest tipped over, leaning on its spires.
        crown(c, cx, round(t < 0.3 ? lerp(-12, -H, fall * fall) : -H * (1 - min(1, rollU * 1.6))), { tilt: round(roll * min(1, rollU * 1.4) * 4) });
        c.draw(p, 0, 0, fade);
        p.light(cx, -3, GOLD[4], 0.4 * fade);
        p.glow(cx, -3, 5, GOLD[4], 0.3);
      }
      // The grubs: fat, pale, bending as they crawl, then gone into the sand.
      for (const g of grubs) {
        const e = t - g.born;
        if (e < 0 || t > g.gone) continue;
        const x = round(g.x + g.d * min(e * g.sp, 9));
        const y = e < 0.2 ? round(-H * 0.8 * (1 - e / 0.2)) : 0;
        const w = sin(e * 10 + g.ph) > 0 ? 1 : 0;
        const bur = t > g.gone - 0.25;
        p.px(x + g.d * 2, y - 1, INK);
        p.px(x + g.d, y - 1 - w, GRUB[3]);
        p.px(x, y - 1, GRUB[2]);
        if (!bur) p.px(x - g.d, y - 1 + (w ? 0 : -1), GRUB[1]);
        p.px(x + g.d, y, INK);
      }
      // The flash as it breaks.
      if (t < 0.12) p.glow(0, -7, 9, GOLD[4], 0.6 * (1 - t / 0.12));
    },
  };
}
export const ANIMS = [
  { id: 'aldric.king', size: [44, 64], origin: [22, 59], fps: 6, frames: 28, light: 0.6, draw: (p, t) => king(p, round(t * 6)) },
  { id: 'aldric.stride', size: [128, 10], origin: [0, 5], fps: 8, frames: SOLID_N + HOP_N, light: 0.5, draw: (p, t) => strip(p, round(t * 8)) },
  { id: 'aldric.peel', size: [44, 64], origin: [22, 59], fps: 12, frames: 5, light: 0.6, draw: (p, t) => husk(p, t) },
  { id: 'aldric.rise', size: [64, 28], origin: [32, 23], fps: 20, frames: 5, light: 0.7, draw: (p, t) => rise(p, round(t * 20)) },
  { id: 'aldric.ruin', size: [44, 34], origin: [22, 26], fps: 12, frames: 10, seed: 7, light: 0.5, create: (o) => ruin(o) },
];
