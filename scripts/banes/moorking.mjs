// The Moor King's bane (T-165), "They played this as boys", written frame by frame on PixelFX core: his drowned soldiers
// playing leapfrog. The peat pit and hollow landing silhouette over every mark, a soldier dragging himself up out of the
// pit (and, played backwards, sinking into it), the crouched back he offers, the vaulter in flight (bog water you can see
// his bones through, a loop of gut swinging under him), the slap of a landing, the handprints left in a vacated pit, and
// the rusted helmet an eel slides out of on the last mark. Every figure faces right (the way the column travels).
import { Rng, hex, mix, clamp, ease, TAU } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, round, hypot, sqrt } = Math;

// ── Colours ──────────────────────────────────────────────────────────────────────
// Peat, black to dry; the drowned men's rotted gambesons (the King's moss greens); bone; grave-fire; rusted iron; leech
// and gut; bog water.
const PEAT = ['#0d1110', '#1a140f', '#2b2016', '#4e3b26', '#8a6a44'].map(hex);
const CLOTH = ['#111917', '#1f2b27', '#2f4039', '#465a51', '#62806f'].map(hex);
const BONE = ['#5d6a5f', '#9fb0a0', '#dde8d4'].map(hex);
const FIRE = ['#0e2e22', '#1d6a47', '#5fe09a', '#a8f5c8', '#e8ffef'].map(hex);
const RUST = ['#2a180c', '#5a3c22', '#7a5524', '#a8763c'].map(hex);
const LEECH = ['#1c0c10', '#3d1a1e', '#6e2e34'].map(hex);
const GUT = ['#4a2626', '#7a4a44', '#b07e70'].map(hex);
const WATER = ['#1b2a22', '#2c4034', '#45604c', '#6f8f72'].map(hex);
const EYE = hex('#c8ffe0');
const INK = PEAT[0];

// ── A tiny raster: shapes are built in it, then outlined and laid down clipped to the canvas ──────────────────────
class Ras {
  constructor() {
    this.m = new Map();
  }
  key(x, y) {
    return (y + 300) * 1000 + x + 500;
  }
  put(x, y, c, tag = 0) {
    if (!c) return;
    x = floor(x);
    y = floor(y);
    this.m.set(this.key(x, y), { x, y, c, tag });
  }
  has(x, y) {
    return this.m.has(this.key(x, y));
  }
  /** A capsule from a to b of radius r; col(side, u, d) or a colour. side > 0 is the side left of a->b (up, for a->b to the right). */
  cap(ax, ay, bx, by, r, col, tag = 0) {
    const dx = bx - ax, dy = by - ay, L = hypot(dx, dy) || 1;
    for (let y = floor(min(ay, by) - r - 1); y <= max(ay, by) + r + 1; y++)
      for (let x = floor(min(ax, bx) - r - 1); x <= max(ax, bx) + r + 1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const u = clamp(((px - ax) * dx + (py - ay) * dy) / (L * L));
        const qx = ax + dx * u, qy = ay + dy * u, d = hypot(px - qx, py - qy);
        if (d > r) continue;
        const side = ((px - ax) * dy - (py - ay) * dx) / L;
        this.put(x, y, typeof col === 'function' ? col(side, u, d) : col, tag);
      }
  }
  disc(cx, cy, r, col, tag = 0) {
    for (let y = floor(cy - r - 1); y <= cy + r + 1; y++)
      for (let x = floor(cx - r - 1); x <= cx + r + 1; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = hypot(dx, dy);
        if (d <= r) this.put(x, y, typeof col === 'function' ? col(dx, dy, d / r) : col, tag);
      }
  }
  line(x0, y0, x1, y1, c, tag = 0) {
    const n = max(1, ceilAbs(x1 - x0, y1 - y0));
    for (let i = 0; i <= n; i++) this.put(round(x0 + ((x1 - x0) * i) / n - 0.01), round(y0 + ((y1 - y0) * i) / n - 0.01), c, tag);
  }
  /**
   * Lays it down: a 1 px outline (4-neighbours) of `outline` round it, then its pixels. Cells tagged 1 (flesh) are laid at
   * `fleshA` (truly translucent), the rest solid. Only inside the canvas box B = [x0, y0, x1, y1] (local, x1/y1 exclusive).
   */
  flush(p, B, { outline = INK, fleshA = 1, outlineA = 1 } = {}) {
    const inB = (x, y) => x >= B[0] && y >= B[1] && x < B[2] && y < B[3];
    if (outline)
      for (const { x, y } of this.m.values())
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + ox, ny = y + oy;
          if (this.has(nx, ny) || !inB(nx, ny)) continue;
          if (outlineA >= 1) p.px(nx, ny, outline);
          else p.blend(nx, ny, outline, outlineA);
        }
    for (const { x, y, c, tag } of this.m.values()) {
      if (!inB(x, y)) continue;
      if (tag === 1 && fleshA < 1) p.blend(x, y, c, fleshA);
      else p.px(x, y, c);
    }
  }
}
const ceilAbs = (dx, dy) => Math.ceil(max(abs(dx), abs(dy)));

/** Glow clipped to the canvas box. */
function glow(p, B, x, y, r, c, k) {
  if (k <= 0.004) return;
  for (let sy = floor(y - r); sy <= y + r; sy++)
    for (let sx = floor(x - r); sx <= x + r; sx++) {
      if (sx < B[0] || sy < B[1] || sx >= B[2] || sy >= B[3]) continue;
      const d = hypot(sx + 0.5 - x, sy + 0.5 - y) / r;
      if (d < 1) p.light(sx, sy, c, (1 - d) * (1 - d) * k);
    }
}
const inside = (B, x, y) => x >= B[0] && y >= B[1] && x < B[2] && y < B[3];
const px = (p, B, x, y, c) => {
  if (inside(B, floor(x), floor(y))) p.px(x, y, c);
};
const bl = (p, B, x, y, c, a) => {
  if (inside(B, floor(x), floor(y))) p.blend(x, y, c, a);
};
const boxOf = (size, origin) => [-origin[0], -origin[1], size[0] - origin[0], size[1] - origin[1]];

// ── The peat pit ────────────────────────────────────────────────────────────────
/** A pit of black peat water in the sand, rx wide each way, its wet near lip catching light; `lit` 0..1 greens its skin. */
function pit(p, B, rx, lit, seed = 0) {
  const ry = 2.4;
  for (let y = -2; y <= 2; y++)
    for (let x = -ceilAbs(rx, 0) - 1; x <= rx + 1; x++) {
      const dx = (x + 0.5) / rx, dy = (y + 0.5 - 0.3) / ry, d = sqrt(dx * dx + dy * dy);
      if (d > 1) continue;
      let c = d < 0.55 ? PEAT[0] : d < 0.8 ? PEAT[1] : PEAT[2];
      // the near lip (lower edge) is wet and lighter, the far lip in shadow
      if (d >= 0.8 && y >= 1) c = PEAT[3];
      if (d >= 0.85 && y <= -1) c = PEAT[1];
      px(p, B, x, y, c);
    }
  // wet glints on the black skin, green when lit
  const gl = [[-5, 0], [3, -1], [6, 1], [-2, 1]];
  for (let i = 0; i < gl.length; i++) {
    const [gx, gy] = gl[(i + seed) % gl.length];
    if (abs(gx) > rx - 2) continue;
    px(p, B, gx, gy, lit > 0.2 ? (lit > 0.7 ? FIRE[3] : FIRE[1]) : PEAT[3]);
    if (lit > 0.2) px(p, B, gx + 1, gy, lit > 0.7 ? FIRE[2] : FIRE[0]);
  }
  if (lit > 0) glow(p, B, 0, 0, rx * 0.8, FIRE[2], 0.25 * lit);
}

// ── The drowned soldier ─────────────────────────────────────────────────────────
// A figure from a few joints (facing right): far limbs dark, the rotted gambeson split along the spine over knuckled
// vertebrae, a pale skull in a rusted kettle helmet with one grave-lit eye, bony hands, a leech at the neck.
// J: { hip, sh, head, kn, ft, kf, ff, el, hn, ef, hf } as [x, y]; o: { tilt, see, leech, crack, twitch, drip, open }.
function soldier(R, J, o = {}) {
  const tag = o.see ? 1 : 0;
  const far = (side) => (side > 0.6 ? CLOTH[2] : CLOTH[1]);
  const near = (side) => (side > 0.5 ? CLOTH[3] : side < -0.6 ? CLOTH[1] : CLOTH[2]);
  // far arm and leg
  if (J.ef) {
    R.cap(...J.sh, ...J.ef, 1, far, tag);
    R.cap(...J.ef, ...J.hf, 0.9, far, tag);
  }
  if (J.kf) {
    R.cap(...J.hip, ...J.kf, 1.4, far, tag);
    R.cap(...J.kf, ...J.ff, 1.1, far, tag);
    R.put(J.ff[0] + 1, J.ff[1], CLOTH[1], tag);
  }
  // the torso: a gambeson, lit on its back, the spine showing through a split along it
  const [hx, hy] = J.hip, [sx, sy] = J.sh;
  R.cap(hx, hy, sx, sy, 3.3, (side) => (side > 2.2 ? CLOTH[3] : side > 0.6 ? CLOTH[2] : side < -1.8 ? CLOTH[1] : CLOTH[2]), tag);
  // tattered skirt hanging from the hip
  for (let i = -1; i <= 1; i++) {
    const len = 3 + ((i + 2) % 2) * 2;
    R.line(hx + i * 1.2 - 1, hy + 1, hx + i * 1.2 - 1.6, hy + 1 + len, i ? CLOTH[1] : CLOTH[2], tag);
  }
  // near leg
  if (J.kn) {
    // a dark seam where the near leg crosses the body
    R.cap(...J.kn, ...J.hip, 2.4, INK, tag);
    R.cap(...J.kn, ...J.ft, 2, INK, tag);
    R.cap(...J.hip, ...J.kn, 1.6, near, tag);
    R.cap(...J.kn, ...J.ft, 1.2, near, tag);
    R.put(J.ft[0] + 1, J.ft[1], CLOTH[0], tag);
    R.put(J.ft[0] + 2, J.ft[1], CLOTH[1], tag);
  }
  // the split and the vertebrae: along the back's top line
  const dx = sx - hx, dy = sy - hy, L = hypot(dx, dy) || 1, nx = dy / L, ny = -dx / L;
  const top = 2.2;
  for (let s = 1.5; s < L - 1; s += 2) {
    const bx = hx + (dx * s) / L + nx * top, by = hy + (dy * s) / L + ny * top;
    R.put(bx, by, o.lit ? FIRE[3] : BONE[1], 0);
    R.put(bx + nx * 0.9, by + ny * 0.9, o.lit ? ((s | 0) % 4 < 2 ? BONE[2] : FIRE[4]) : (s | 0) % 4 < 2 ? BONE[2] : BONE[1], 0);
    R.put(bx + (dx / L) * 1, by + (dy / L) * 1, PEAT[0], 0);
  }
  if (o.crack) {
    const m = 0.55, cx = hx + dx * m + nx * (top + 1), cy = hy + dy * m + ny * (top + 1);
    R.put(cx, cy, FIRE[4], 0);
    R.put(cx + nx, cy + ny, FIRE[4], 0);
    R.put(cx - 1, cy, BONE[2], 0);
  }
  // head: a skull in a rusted kettle helmet; tilt turns it on the broken neck
  const [kx, ky] = J.head, tl = o.tilt ?? 0;
  R.cap(sx, sy, kx, ky, 1.1, CLOTH[1], tag);
  R.disc(kx, ky, 2.7, (x, y) => (x + y < -1.5 ? BONE[2] : x + y > 2 ? BONE[0] : BONE[1]), 0);
  // the face: sockets toward the front, the jaw hanging
  const fx = cos(tl), fy = sin(tl);
  R.put(kx + fx * 1.2 - fy * 0.3, ky + fy * 1.2 - 0.6, INK, 0);
  R.put(kx + fx * 1.4 - fy * 0.3 + 1, ky + fy * 1.4 - 0.6, INK, 0);
  R.put(kx + fx * 1.2 - fy * 0.3, ky + fy * 1.2 - 0.6, o.eye === false ? INK : EYE, 0);
  if (o.open) {
    R.put(kx + fx * 1.5 + fy * 2.2, ky + fy * 1.5 + 2.2, INK, 0);
    R.put(kx + fx * 0.5 + fy * 2.6, ky + fy * 0.5 + 2.6, BONE[0], 0);
  }
  // the helmet: a dome over the back of the skull, a brim
  for (let a = -PI; a <= 0.01; a += PI / 10) {
    const ang = a + tl - 0.35;
    R.put(kx + cos(ang) * 3.3, ky + sin(ang) * 3.3, a < -PI * 0.55 ? RUST[3] : a < -PI * 0.25 ? RUST[2] : RUST[1], 0);
    R.put(kx + cos(ang) * 2.4, ky + sin(ang) * 2.4, a < -PI * 0.6 ? RUST[2] : RUST[1], 0);
  }
  const b0 = tl - 0.35 - PI, b1 = tl - 0.35;
  R.line(kx + cos(b0) * 4.6, ky + sin(b0) * 4.6, kx + cos(b1) * 4.2, ky + sin(b1) * 4.2, RUST[1], 0);
  R.put(kx + cos(b0) * 4.6, ky + sin(b0) * 4.6, RUST[3], 0);
  // the near arm: down to a bony hand
  if (J.el) {
    R.cap(...J.el, ...J.hn, 1.9, INK, tag);
    R.cap(...J.sh, ...J.el, 1.2, near, tag);
    R.cap(...J.el, ...J.hn, 1, near, tag);
    const tw = o.twitch ?? 0;
    R.put(J.hn[0], J.hn[1], BONE[1], 0);
    R.put(J.hn[0] + 1, J.hn[1] + (tw ? 0 : 1), BONE[2], 0);
    R.put(J.hn[0] + (tw === 2 ? 2 : 1), J.hn[1] + 1 + (tw === 1 ? 1 : 0), BONE[1], 0);
    R.put(J.hn[0] - 1, J.hn[1] + 1, BONE[0], 0);
  }
  // a leech at the neck, swollen
  if (o.leech) {
    const lx = sx + (kx - sx) * 0.45 - 1, ly = sy + (ky - sy) * 0.45 + 1;
    R.disc(lx, ly, o.leech, (x, y) => (y < -0.4 && x < 0.5 ? LEECH[2] : LEECH[1]), 0);
    R.put(lx - o.leech, ly + 0.4, LEECH[0], 0);
  }
}

/** Peat sheeting off a body: dark streaks down from where it is, `n` of them. */
function sheets(R, x0, x1, y0, len, seed) {
  const r = new Rng(seed);
  for (let i = 0; i < 4; i++) {
    const x = round(x0 + r.range(0, x1 - x0)), l = round(len * r.range(0.5, 1));
    R.line(x, y0, x, y0 + l, i % 2 ? PEAT[2] : PEAT[1]);
    R.put(x, y0 + l + 1, PEAT[3]);
  }
}

/** A drowned hand clawing up out of the peat: sleeve, bony wrist, palm and hooked fingers, h px tall (from y0 up). */
function claw(R, x, y0, h, tw) {
  const arm = max(0, h - 5);
  for (let j = 0; j < arm; j++) {
    R.put(x, y0 - j, CLOTH[1]);
    R.put(x + 1, y0 - j, j === arm - 1 ? CLOTH[3] : CLOTH[2]);
  }
  if (h < 2) return;
  const top = y0 - arm;
  // palm
  R.put(x, top, BONE[1]);
  R.put(x + 1, top, BONE[1]);
  R.put(x - 1, top - 1, BONE[1]);
  R.put(x, top - 1, BONE[2]);
  R.put(x + 1, top - 1, BONE[1]);
  R.put(x + 2, top - 1, BONE[0]);
  if (h < 4) return;
  // four fingers hooked over toward the front, the thumb back; they twitch
  const fing = [[-2, 3, -1], [0, 4, 1], [1, 4, 1], [3, 3, 1]];
  fing.forEach(([fx, len, hook], i) => {
    const l = min(len - (tw === i % 3 ? 1 : 0), h - 2);
    for (let j = 0; j < l; j++) R.put(x + fx + (j === l - 1 ? hook : 0), top - 2 - j, j === l - 1 ? BONE[2] : BONE[1]);
  });
}

// ── The mark: a pit, and over it the hollow shape of the soldier who will come down on it ─────────────────────────
const MARK = { size: [24, 32], origin: [12, 28] };
/**
 * The landing silhouette, 16 x 24 (x -8..7, y -24..-1): the vaulter's own landing pose (frog-vault's last frame), a
 * drowned man coming down with his arms flung up, the front one higher, his head lolled over on a broken neck, knees
 * splayed. Not a sign: a body still to come.
 */
const FIG = [
  '...........#.#..', // -24: the front hand's fingers, the full height
  '...........####.', // -23
  '...........###..', // -22
  '#.#.........##..', // -21: the back hand, lower
  '.###........##..', // -20
  '.###........#...', // -19
  '..##..##...##...', // -18: the head, lolled over toward the back on a broken neck
  '...##.###..##...', // -17
  '...##.####..#...', // -16
  '....##.###..#...', // -15
  '....#########...', // -14: the shoulders
  '....#########...', // -13
  '.....#######....', // -12
  '.....#######....', // -11
  '.....######.....', // -10
  '.....######.....', // -9
  '....########....', // -8: the hips
  '....###..###....', // -7
  '...###....##....', // -6
  '...##......##...', // -5
  '..##........##..', // -4
  '..##........###.', // -3
  '.###.........##.', // -2
  '.###.........###', // -1
];
function inFigure(x, y) {
  if (y < -24 || y > -1 || x < -8 || x > 7) return false;
  return FIG[y + 24][x + 8] === '#';
}
/** Hairline cracks: stroke cells left dark. */
const CRACKS = new Set(['-3,-11', '5,-4', '2,-14']);
/** A path of stroke cells running down from (x, y): water finds its way down the outline. */
function runDown(x, y, n) {
  const path = [[x, y]];
  while (path.length < n) {
    const [px0, py0] = path[path.length - 1];
    const nx = [0, -1, 1].map((o) => px0 + o).find((xx) => inFigure(xx, py0 + 1));
    if (nx === undefined) break;
    path.push([nx, py0 + 1]);
  }
  return path;
}
const DRIPS = [runDown(5, -23, 12), runDown(-6, -20, 9), runDown(-2, -8, 8)];
function drawMark(p, t) {
  const B = boxOf(MARK.size, MARK.origin);
  const f = round(t * 8) % 6;
  // 0-1 dim (its turn is still to come), 2-3 lit (equally bright: only the water moves), 4-5 white-hot (next to land)
  const lvl = f >> 1, odd = f & 1;
  const lit = lvl === 0 ? 0 : lvl === 1 ? 0.65 : 0.9 + 0.1 * odd;
  pit(p, B, 10.5, lit, f);
  // the depth of each figure cell: 1 at its edge, 2 inside that
  const depth = (x, y) => {
    if (!inFigure(x, y)) return 0;
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (!inFigure(x + ox, y + oy)) return 1;
    return 2;
  };
  const S1 = [FIRE[1], FIRE[2], odd ? FIRE[4] : FIRE[3]][lvl];
  const S2 = [FIRE[0], FIRE[1], odd ? 0xffffffff : FIRE[4]][lvl];
  for (let y = -25; y <= 0; y++)
    for (let x = -9; x <= 8; x++) {
      const d = depth(x, y);
      if (!d) {
        if (inFigure(x + 1, y) || inFigure(x - 1, y) || inFigure(x, y + 1) || inFigure(x, y - 1)) px(p, B, x, y, INK);
        continue;
      }
      if (CRACKS.has(`${x},${y}`)) {
        px(p, B, x, y, INK);
        continue;
      }
      if (y === -24) {
        px(p, B, x, y, lvl ? (lvl === 2 ? 0xffffffff : FIRE[4]) : FIRE[2]);
        continue;
      }
      if (d === 1) px(p, B, x, y, S1);
      else {
        // inside the stroke: one more ring of colour, then the hollow, where water runs off a body still to come
        const deep = depth(x + 1, y) === 2 && depth(x - 1, y) === 2 && depth(x, y + 1) === 2 && depth(x, y - 1) === 2;
        if (!deep) px(p, B, x, y, S2);
        else if (lvl && (x === -1 || x === 1) && (y + f * 2 + (x > 0 ? 3 : 0)) % 6 < 4) bl(p, B, x, y, lvl === 2 ? FIRE[2] : FIRE[1], lvl === 2 ? 0.5 : 0.6);
      }
    }
  // its height, the top of what will hurt: a faint broken line at 24 px between the hands
  if (lvl) for (let x = -6; x <= 2; x += 2) bl(p, B, x, -24, FIRE[3], 0.3 + 0.15 * lvl);
  // light on the head and the body to come
  if (lvl) {
    glow(p, B, 0, -21, 6, FIRE[3], 0.2 + 0.15 * lvl);
    glow(p, B, 0, -12, 11, FIRE[2], 0.12 * lvl + 0.05 * odd);
  }
  // peat water running down the stroke, a lit bead behind it, at every level
  DRIPS.forEach((path, i) => {
    const at = (f * 2 + i * 4) % (path.length + 2);
    if (at >= path.length) return;
    const [x, y] = path[at];
    px(p, B, x, y, PEAT[3]);
    if (at > 0) px(p, B, ...path[at - 1], lvl ? FIRE[2] : PEAT[2]);
  });
  // a bubble in the pit
  if (lvl === 2) {
    px(p, B, 2 - odd * 5, -1, FIRE[4]);
    glow(p, B, 2 - odd * 5, -1, 4, FIRE[2], 0.4);
  }
}

// ── A starting back's mark: its pit, and the hollow shape of the crouch that hurts there from the first moment ──────
const BACKMARK = { size: [24, 18], origin: [12, 15] };
/** The crouch, 14 x 13 (x -7..6, y -13..-1): the back's own hurt box, a hunched back, the head low at the front. */
const CROUCH = [
  '...######.....', // -13: its height
  '.##########...', // -12
  '############..', // -11
  '#############.', // -10
  '##############', // -9
  '##############', // -8
  '##############', // -7
  '#############.', // -6
  '############..', // -5
  '.####...####..', // -4
  '.###.....###..', // -3
  '.###.....###..', // -2
  '####....####..', // -1
];
const inCrouch = (x, y) => y >= -13 && y <= -1 && x >= -7 && x <= 6 && CROUCH[y + 13][x + 7] === '#';
function drawBackmark(p, t) {
  const B = boxOf(BACKMARK.size, BACKMARK.origin);
  const f = round(t * 8) % 4;
  pit(p, B, 9.5, 0.8, f);
  // the pit's rim, lit grave-green all round
  const inPit = (x, y) => ((x + 0.5) / 9.5) ** 2 + ((y + 0.5 - 0.3) / 2.4) ** 2 <= 1;
  for (let y = -2; y <= 2; y++)
    for (let x = -10; x <= 10; x++)
      if (inPit(x, y) && (!inPit(x + 1, y) || !inPit(x - 1, y) || !inPit(x, y + 1) || !inPit(x, y - 1))) px(p, B, x, y, (x + 20 + f * 3) % 7 === 0 ? FIRE[3] : FIRE[2]);
  const edge = (x, y) => inCrouch(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([ox, oy]) => !inCrouch(x + ox, y + oy));
  const ring2 = (x, y) => inCrouch(x, y) && !edge(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => edge(x + ox, y + oy));
  // a crawl of brighter light round the outline, so the eye finds it
  const crawl = (x, y) => (x * 3 + y * 5 + f * 4 + 64) % 16 < 3;
  for (let y = -14; y <= 0; y++)
    for (let x = -8; x <= 7; x++) {
      if (!inCrouch(x, y)) {
        if (inCrouch(x + 1, y) || inCrouch(x - 1, y) || inCrouch(x, y + 1) || inCrouch(x, y - 1)) px(p, B, x, y, INK);
        continue;
      }
      if (y === -13) px(p, B, x, y, FIRE[4]);
      else if (edge(x, y)) px(p, B, x, y, crawl(x, y) ? FIRE[4] : FIRE[3]);
      else if (ring2(x, y)) px(p, B, x, y, FIRE[2]);
      else bl(p, B, x, y, FIRE[1], (y + f) % 4 < 2 ? 0.35 : 0.2);
    }
  glow(p, B, 0, -7, 10, FIRE[2], 0.3 + 0.05 * (f % 2));
}

// ── Rising out of the pit (and, backwards, sinking into it) ───────────────────────────────────────────────────────
const RISE = { size: [28, 28], origin: [14, 24] };
const RISE_POSE = [
  null,
  { hip: [-2, 6], sh: [-1, 1], head: [-1, -2], el: [3, -2], hn: [4, -6], tilt: 0.3 },
  { hip: [-1, 3], sh: [-1, -4], head: [0, -8], el: [4, -3], hn: [6, 0], ef: [-5, -2], hf: [-7, 0], tilt: 0.1 },
  { hip: [-1, 0], sh: [0, -9], head: [1, -14], el: [5, -5], hn: [7, 0], ef: [-5, -6], hf: [-7, 0], tilt: -0.2, open: 1 },
  { hip: [-2, -5], sh: [0, -13], head: [3, -17], kn: [3, -2], ft: [-3, 0], kf: [-6, -1], ff: [-8, 0], el: [3, -9], hn: [3, -5], tilt: 1.2, open: 1 },
  { hip: [-4, -9], sh: [2, -14], head: [6, -15], kn: [5, -5], ft: [3, 0], kf: [-2, -5], ff: [-5, 0], el: [6, -10], hn: [5, -6], ef: [-1, -10], hf: [-2, -6], tilt: 0.9 },
];
function drawRise(p, t) {
  const B = boxOf(RISE.size, RISE.origin);
  const f = min(5, round(t * 12));
  pit(p, B, 10, 0.75, f);
  const R = new Ras();
  if (f === 0) {
    // a hand claws up through the peat's skin, and the crown of a helmet
    claw(R, 3, -1, 6, 0);
    for (let x = -4; x <= 0; x++) R.put(x, -1, x === -2 ? RUST[3] : RUST[2]);
    for (let x = -3; x <= -1; x++) R.put(x, -2, RUST[1]);
  } else {
    const J = RISE_POSE[f];
    soldier(R, J, { tilt: J.tilt, open: J.open, leech: f >= 3 ? 1.2 : 0, twitch: f % 3 });
    sheets(R, J.sh[0] - 3, J.sh[0] + 3, J.sh[1] + 1, 5, 17 + f);
  }
  // the peat closes over what is still under it: nothing is drawn below its skin
  for (const k of [...R.m.keys()]) if (R.m.get(k).y >= 0) R.m.delete(k);
  R.flush(p, [B[0], B[1], B[2], 0]);
  // peat slopping off into the pit
  if (f >= 1) for (const [x, y] of [[-6, -1], [6, -1], [-3, -2]]) px(p, B, x + (f % 2), y, PEAT[3]);
}

// ── The back he offers ──────────────────────────────────────────────────────────
const BACK = { size: [24, 20], origin: [12, 17] };
const BACK_POSE = { hip: [-4, -11], sh: [3, -10], head: [6, -7], kn: [3, -5], ft: [0, 0], kf: [0, -5], ff: [-3, 0], el: [5, -7], hn: [3, -4] };
function drawBack(p, t) {
  const B = boxOf(BACK.size, BACK.origin);
  const f = min(5, round(t * 8)) % 6;
  pit(p, B, 9, 0.8, f);
  const R = new Ras();
  const flinch = f === 5;
  const J = flinch ? { ...BACK_POSE, hip: [-4, -10], sh: [3, -9], head: [7, -5], el: [4, -5] } : BACK_POSE;
  soldier(R, J, { tilt: flinch ? 0.9 : 0.6, leech: [1.2, 1.6, 2, 1.6, 1.3][f] ?? 1.4, twitch: f % 3, crack: flinch, open: 1, lit: true });
  // a lit rim along the top of the back, so its height (what hurts) reads at a glance
  for (let x = J.hip[0] - 3; x <= J.sh[0] + 1; x++) {
    let top = null;
    for (const v of R.m.values()) if (v.x === x && (top === null || v.y < top.y)) top = v;
    if (top && top.y < J.sh[1] - 1) top.c = (x + f) % 5 === 0 ? FIRE[3] : FIRE[2];
  }
  // a pale skull's jaw hanging open under the helmet's rim, facing out: the upper teeth, the hinge, the dropped jaw
  const [kx, ky] = J.head, jx = kx, jy = ky + 2;
  R.put(jx, jy, BONE[2], 0);
  R.put(jx + 1, jy, BONE[2], 0);
  R.put(jx + 2, jy, BONE[1], 0);
  R.put(jx, jy + 1, BONE[1], 0);
  R.put(jx + 1, jy + 1, INK, 0);
  R.put(jx + 2, jy + 1, INK, 0);
  R.put(jx, jy + 2, BONE[1], 0);
  R.put(jx + 1, jy + 2, flinch ? INK : BONE[2], 0);
  // the far hand, a skeleton's, on the far knee (the near one is the soldier's own), its fingers twitching
  const tw = f % 3, [fx, fy] = J.kf;
  R.put(fx - 1, fy, BONE[0], 0);
  R.put(fx, fy, BONE[1], 0);
  for (let i = 0; i < 2; i++) for (let j = 1; j <= 2 - ((tw + i) % 3 === 0 ? 1 : 0); j++) R.put(fx - 1 + i * 2, fy + j, j === 2 ? BONE[1] : BONE[0], 0);
  // peat water dripping off the jaw
  if (!flinch) {
    const dy = [0, 1, 3, 5, 7][f];
    if (dy < 7) R.put(jx + 1, jy + 3 + dy, dy > 2 ? PEAT[3] : WATER[3]);
  }
  R.flush(p, B);
  // grave-fire glowing through the split along his spine: what is lit hurts
  glow(p, B, -0.5, -12.5, 7, FIRE[2], 0.4 + 0.08 * (f % 2));
  if (flinch) {
    // chips of spine off the crack
    px(p, B, -1, -16, BONE[2]);
    px(p, B, 2, -17, BONE[1]);
    glow(p, B, 0, -13, 5, FIRE[3], 0.5);
  }
}

// ── The vaulter ────────────────────────────────────────────────────────────────
// Pivot: under him (his feet when he lands). In flight a smear of bog water, his bones showing through, the knees folded
// the wrong way like a frog's, peat strings and a loop of gut trailing; he firms up as he tucks to land.
const VAULT = { size: [40, 32], origin: [20, 26] };
const VAULT_POSE = [
  { hip: [-6, -10], sh: [3, -16], head: [7, -19], kn: [-9, -4], ft: [-12, -1], kf: [-4, -4], ff: [-7, 0], el: [7, -11], hn: [8, -6], ef: [5, -12], hf: [7, -7], see: 0.8 },
  { hip: [-9, -9], sh: [5, -13], head: [10, -15], kn: [-14, -14], ft: [-17, -8], kf: [-11, -15], ff: [-15, -11], el: [10, -15], hn: [15, -16], ef: [9, -12], hf: [13, -11], see: 0.55 },
  { hip: [-11, -8], sh: [7, -10], head: [13, -11], kn: [-15, -14], ft: [-19, -8], kf: [-12, -14], ff: [-17, -11], el: [12, -12], hn: [17, -11], ef: [11, -9], hf: [16, -7], see: 0.5 },
  { hip: [-11, -8], sh: [7, -9], head: [13, -9], kn: [-14, -15], ft: [-18, -10], kf: [-12, -13], ff: [-16, -8], el: [12, -10], hn: [17, -8], ef: [11, -7], hf: [16, -5], see: 0.5 },
  { hip: [-9, -10], sh: [6, -7], head: [11, -5], kn: [-10, -16], ft: [-13, -11], kf: [-7, -15], ff: [-10, -10], el: [10, -6], hn: [13, -2], ef: [9, -4], hf: [12, -1], see: 0.55 },
  { hip: [-6, -12], sh: [5, -9], head: [9, -6], kn: [-3, -14], ft: [-4, -7], kf: [-1, -13], ff: [0, -7], el: [9, -8], hn: [11, -4], ef: [7, -5], hf: [9, -2], see: 0.55 },
  { hip: [-2, -10], sh: [1, -17], head: [3, -21], kn: [4, -6], ft: [3, -1], kf: [-4, -6], ff: [-4, -1], el: [6, -17], hn: [7, -21], ef: [-4, -15], hf: [-7, -19], see: 0.85 },
  { hip: [0, -9], sh: [1, -16], head: [2, -20], kn: [6, -5], ft: [6, 0], kf: [-5, -5], ff: [-6, 0], el: [7, -16], hn: [8, -20], ef: [-5, -15], hf: [-8, -19], see: 1 },
];
function drawVault(p, t) {
  const B = boxOf(VAULT.size, VAULT.origin);
  const f = min(7, round(t * 12));
  const J = VAULT_POSE[f], see = J.see;
  // the smear: what he was a moment ago, bog water thinning behind him
  if (f >= 1 && f <= 5) {
    for (const [k, a] of [[8, 0.14], [4, 0.24]]) {
      const G = new Ras();
      G.cap(J.hip[0] - k, J.hip[1], J.sh[0] - k, J.sh[1], 3.2, WATER[1], 1);
      G.disc(J.head[0] - k, J.head[1], 2.8, WATER[1], 1);
      G.flush(p, B, { outline: 0, fleshA: a });
    }
  }
  const R = new Ras();
  soldier(R, J, { tilt: f >= 6 ? -0.3 : 0.25, leech: 1.2, open: 1, see: see < 1, twitch: f % 3 });
  // in the water you see the bones: spine, ribs, pelvis, thigh bones
  if (see < 1) {
    for (const v of R.m.values()) if (v.tag === 1) v.c = mix(v.c, WATER[3], 0.55);
    const [hx, hy] = J.hip, [sx, sy] = J.sh, L = hypot(sx - hx, sy - hy) || 1, ux = (sx - hx) / L, uy = (sy - hy) / L;
    for (let s = 0; s <= L; s += 1) R.put(hx + ux * s, hy + uy * s, s % 2 < 1 ? BONE[2] : BONE[1]);
    for (let s = L * 0.45; s < L - 1; s += 2) {
      R.put(hx + ux * s - uy * 1.2, hy + uy * s + ux * 1.2, BONE[1]);
      R.put(hx + ux * s - uy * 2.3 - ux * 0.6, hy + uy * s + ux * 2.3 - uy * 0.6, BONE[0]);
    }
    R.disc(hx, hy, 1.4, BONE[1]);
    for (const [a, b] of [[J.hip, J.kn], [J.kn, J.ft]]) if (a && b) R.line(a[0], a[1], b[0], b[1], BONE[0]);
  }
  // a loop of gut swinging under him
  if (f >= 1 && f <= 5) {
    const [hx, hy] = J.hip, [sx, sy] = J.sh, mx = hx + (sx - hx) * 0.4, my = hy + (sy - hy) * 0.4 + 3;
    const sw = [0, 1, 2, 1, -1, -2][f];
    let lx = mx, ly = my;
    const thick = f === 2 || f === 3;
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * PI, x = mx - 4 + (i / 12) * 7 + sin(a) * sw * 0.8, y = my + sin(a) * 5;
      if (thick) R.line(lx, ly + 1, x, y + 1, GUT[0]);
      R.line(lx, ly, x, y, thick ? (i % 3 === 0 ? GUT[2] : GUT[1]) : i % 4 === 0 ? GUT[2] : GUT[1]);
      if (thick && i % 3 === 1) R.put(x, y - 1, GUT[2]);
      lx = x;
      ly = y;
    }
  }
  // peat strings off the trailing feet, dripping
  if (f >= 1 && f <= 6) {
    for (const ft of [J.ft, J.ff]) {
      const len = f <= 3 ? 5 : 3;
      for (let i = 1; i <= len; i++) R.put(ft[0] - i, ft[1] + floor(i * 0.6), i === len ? PEAT[3] : PEAT[2]);
    }
  }
  if (f === 2 || f === 3) {
    // the hero frames: a fat leech on his neck, glistening
    const [sx, sy] = J.sh, [kx, ky] = J.head, lx = round(sx + (kx - sx) * 0.5), ly = round(sy + (ky - sy) * 0.5) + 1;
    for (let y = 0; y < 3; y++) for (let x = 0; x < 2; x++) R.put(lx + x, ly + y, y === 2 ? LEECH[1] : LEECH[2]);
    R.put(lx, ly - 1, LEECH[1]);
    R.put(lx + 1, ly, FIRE[3]);
  }
  R.flush(p, B, { fleshA: see, outlineA: see < 1 ? 0.3 : 1 });
  if (f === 2) {
    // the hero frame: grave-light runs along his spine
    glow(p, B, J.hip[0] + 8, J.hip[1] - 1, 9, FIRE[2], 0.35);
  }
}

// ── The slap of a landing ───────────────────────────────────────────────────────
// t 0: the pit heaves up to meet him; then a crown of black peat water and bone chips, marsh gas puffing up and popping
// into a lick of grave-fire, droplets falling back as dark spatter.
const SLAM = { size: [48, 28], origin: [24, 24] };
function makeSlam(o) {
  const R = new Rng(o.seed ?? 5), B = boxOf(SLAM.size, SLAM.origin), G = 520;
  const drops = [], chips = [], spat = [];
  let t = 0, burst = false;
  return {
    update(dt) {
      t += dt;
      if (!burst && t >= 0.06) {
        burst = true;
        for (let i = 0; i < 26; i++) {
          const s = R.sign(), x = s * R.range(3, 9), v = R.range(70, 150), a = -PI / 2 + s * R.range(0.15, 0.75);
          drops.push({ x, y: -1, vx: cos(a) * v * 0.6, vy: sin(a) * v, c: R.chance(0.3) ? FIRE[1] : R.chance(0.5) ? PEAT[1] : PEAT[2], s: R.chance(0.3) ? 2 : 1 });
        }
        for (let i = 0; i < 3; i++) {
          const s = R.sign();
          chips.push({ x: s * R.range(1, 4), y: -4, vx: s * R.range(20, 50), vy: -R.range(90, 150), a: R.range(0, TAU), va: R.range(-20, 20) });
        }
      }
      for (const d of drops) {
        if (d.done) continue;
        d.vy += G * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y >= 0 && d.vy > 0) {
          d.done = true;
          spat.push({ x: d.x, born: t });
        }
      }
      for (const c of chips) {
        c.vy += G * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.a += c.va * dt;
        if (c.y > 0) {
          c.y = 0;
          c.vy *= -0.3;
          c.vx *= 0.5;
        }
      }
    },
    draw(p) {
      // the crown: sheets of black peat water thrown up round the body
      const k = clamp((t - 0.06) / 0.3);
      if (t < 0.06) {
        // the heave: a dome of black water rising out of the pit, lit from under
        // (the bog sucks up to meet him), hairline cracks of grave-light in its skin
        const h = 9 + t * 40;
        for (let x = -9; x <= 9; x++) {
          const top = -round(h * sqrt(max(0, 1 - (x / 9.5) ** 2)));
          for (let y = top - 1; y <= 1; y++) px(p, B, x, y, y === top - 1 ? INK : y === top ? (x < 0 ? PEAT[3] : PEAT[2]) : y < top + 2 ? PEAT[1] : PEAT[0]);
        }
        for (const [cx, c1, c2] of [[-4, -6, -2], [2, -8, -3], [5, -5, -1]]) for (let y = c1; y <= c2; y++) px(p, B, cx + (y % 2 ? 0 : 1), y, y === c1 ? FIRE[3] : FIRE[2]);
        glow(p, B, 0, -4, 11, FIRE[2], 0.5);
      } else if (k < 1) {
        // jets of black water curling outward from his feet, lit green along their tops; they tear off the ground and
        // break into beads
        const grow = ease.outCubic(min(1, k * 2.4)), tear = clamp((k - 0.3) / 0.5);
        const jet = (s, i, u) => {
          const a = 0.22 + i * 0.21 + (s > 0 ? 0.05 : 0), bx = s * (3 + i * 1.6), L = (21 - i * 2.8) * grow;
          const q = L * (tear * 0.9 + (1 - tear * 0.9) * u), droop = 0.006 + 0.016 * k;
          return [bx + s * q * sin(a) + s * 0.015 * q * q, -q * cos(a) + droop * q * q];
        };
        // the sheet of water between the jets: thin, dark, see-through
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++)
            for (let u = 0; u <= 0.92; u += 0.08) {
              const [x0, y0] = jet(s, i, u), [x1, y1] = jet(s, i + 1, u * 0.95);
              const n = max(1, ceilAbs(x1 - x0, y1 - y0));
              for (let j = 0; j <= n; j++) bl(p, B, x0 + ((x1 - x0) * j) / n, y0 + ((y1 - y0) * j) / n, u > 0.7 ? WATER[1] : PEAT[1], 0.55 * (1 - tear));
            }
        for (const s of tear < 0.7 ? [-1, 1] : [])
          for (let i = 0; i < 4; i++) {
            const a = 0.22 + i * 0.21 + (s > 0 ? 0.05 : 0), bx = s * (3 + i * 1.6), L = (21 - i * 2.8) * grow;
            const q0 = L * tear * 0.9, droop = 0.006 + 0.016 * k;
            let last = null;
            for (let q = q0; q <= L; q += 0.5) {
              const x = bx + s * q * sin(a) + s * 0.015 * q * q, y = -q * cos(a) + droop * q * q;
              const thick = q < L * 0.6 ? 2 : 1;
              if (q < L * 0.3) px(p, B, x + s, y, PEAT[0]);
              const lit = k < 0.35 ? FIRE[2] : FIRE[1];
              px(p, B, x, y - 1, thick > 1 ? lit : PEAT[2]);
              px(p, B, x, y, PEAT[1]);
              if (thick > 1) px(p, B, x - s, y + 1, PEAT[0]);
              last = [x, y];
            }
            if (last && L > 2) {
              px(p, B, last[0] + s, last[1] - 1, k < 0.35 ? FIRE[3] : PEAT[3]);
              px(p, B, last[0] + s, last[1], PEAT[2]);
            }
          }
        // the pool he stands in, spreading
        const rx = 9 + 6 * ease.outCubic(k);
        for (let x = -rx; x <= rx; x++) for (let y = -1; y <= 1; y++) if ((x / rx) ** 2 + (y / 1.8) ** 2 <= 1) px(p, B, x, y, y === 1 ? PEAT[2] : PEAT[0]);
      }
      // the hero frame: grave-light bursting up out of the peat under him
      if (t >= 0.06 && t < 0.13) {
        for (let x = -6; x <= 6; x++) px(p, B, x, -1, abs(x) < 3 ? 0xffffffff : FIRE[3]);
        glow(p, B, 0, -4, 14, FIRE[3], 0.8);
        glow(p, B, 0, -2, 6, 0xffffffff, 0.6);
      }
      // marsh gas: a pale green puff swelling up, popping into grave-fire
      if (t >= 0.12) {
        const g = clamp((t - 0.12) / 0.3), y = -6 - 10 * ease.outQuad(g), r = 3 + 4 * g;
        if (g < 0.75) {
          for (let yy = -r; yy <= r; yy++)
            for (let xx = -r; xx <= r; xx++) {
              const d = hypot(xx, yy) / r;
              if (d <= 1) bl(p, B, xx, y + yy, d < 0.5 && yy < 0 ? WATER[3] : FIRE[1], (1 - d * d) * 0.45 * (1 - g * 0.8));
            }
        } else {
          // the pop: a lick of grave-fire where the gas was
          const fl = (1 - (g - 0.75) / 0.25);
          for (let j = 0; j < 5; j++) {
            const w = j < 2 ? 1 : 0;
            for (let xx = -w; xx <= w; xx++) px(p, B, xx + (j > 2 ? 1 : 0), y + 2 - j, j === 4 ? FIRE[4] : j > 1 ? FIRE[3] : FIRE[2]);
          }
          glow(p, B, 0, y, 7, FIRE[2], 0.6 * fl);
        }
      }
      // late on (from frame 4) everything left in the air falls as short streaks, fading out by the last frame, and the
      // spray settles into a dark wet ring at his feet that the prints take over
      const late = t >= 0.25, fadeA = late ? clamp(1 - (t - 0.25) / 0.125) : 1;
      if (k >= 1) {
        const rx = 15 - 3 * clamp((t - 0.36) / 0.1);
        for (let x = -rx; x <= rx; x++)
          for (let y = -1; y <= 1; y++) {
            const d = (x / rx) ** 2 + (y / 1.8) ** 2;
            if (d <= 1) bl(p, B, x, y, d > 0.6 ? PEAT[1] : y < 0 ? WATER[1] : PEAT[0], 0.85 - 0.35 * clamp((t - 0.36) / 0.08));
          }
      }
      // droplets, stretched by their speed
      for (const d of drops) {
        if (d.done) continue;
        if (late) {
          if (fadeA <= 0.05) continue;
          bl(p, B, d.x, d.y, d.c, fadeA);
          bl(p, B, d.x, d.y - 1, d.c === FIRE[1] ? FIRE[2] : PEAT[3], fadeA * 0.7);
          continue;
        }
        px(p, B, d.x, d.y, d.c);
        if (d.s > 1) px(p, B, d.x - d.vx * 0.012, d.y - d.vy * 0.012, d.c === FIRE[1] ? FIRE[2] : PEAT[3]);
        if (d.c === FIRE[1]) glow(p, B, d.x, d.y, 3, FIRE[2], 0.3);
      }
      // dark spatter where they land (gone into the wet ring late on)
      if (!late) for (const s of spat) if (t - s.born < 0.3) px(p, B, s.x, 0, PEAT[1]);
      // chips of bone, tumbling, then lying in the ring and fading
      for (const c of chips) {
        if (late) {
          bl(p, B, c.x, c.y, BONE[2], fadeA);
          bl(p, B, c.x + 1, c.y, BONE[1], fadeA);
          continue;
        }
        px(p, B, c.x, c.y, BONE[2]);
        px(p, B, c.x + cos(c.a), c.y + sin(c.a), BONE[1]);
      }
    },
  };
}

// ── What a vacated pit keeps ───────────────────────────────────────────────────
// f0 the peat slopping back in; f1-3 handprints and knee-pits in wet black peat, a drowned hand left clawing up out of
// it, bubbles popping into tiny grave-flames; f4-7 drying away to cracked dust, the hand sinking.
const REMAINS = { size: [32, 16], origin: [16, 11] };
function drawRemains(p, t) {
  remains(p, min(7, round(t * 5)), true);
}
/** The same pit without the hand: wet (a bubble rising), wet (it pops into a flame), drying, dry. */
function drawPrints(p, t) {
  remains(p, [1, 2, 5, 7][min(3, round(t * 4))], false);
}
function remains(p, f, hand) {
  const B = boxOf(REMAINS.size, REMAINS.origin);
  const dry = f >= 4 ? (f - 3) / 4 : 0;
  const rx = 12 - dry * 3;
  // the stain, its dark rim, drying lighter from the edge in
  for (let y = -2; y <= 3; y++)
    for (let x = -13; x <= 13; x++) {
      const d = sqrt(((x + 0.5) / rx) ** 2 + ((y - 0.3) / 2.8) ** 2);
      if (d > 1) continue;
      let c = d > 0.86 ? PEAT[0] : d > 0.65 ? PEAT[1] : PEAT[0];
      // drying from the edge in, but staying a dark stain on the sand
      if (dry) c = d > 1 - dry * 0.9 ? PEAT[2] : d > 0.86 ? PEAT[0] : PEAT[1];
      if (!dry && d > 0.86 && y >= 2) c = PEAT[3];
      // while wet, its skin shines: a sheen of bog water along the far side, grave-green glints in it
      if (!dry && y === -1 && d < 0.8) c = (x + f * 3 + 40) % 7 === 0 ? FIRE[1] : (x + 40) % 3 === 0 ? WATER[3] : WATER[1];
      px(p, B, x, y, c);
    }
  if (dry) {
    // hairline cracks across the drying peat
    for (const [x0, y0, x1, y1] of [[-7, 0, -3, 2], [-3, 2, 1, 0], [2, -1, 6, 1], [6, 1, 8, -1]]) if (abs(x0) < rx - 1) for (let i = 0; i <= 4; i++) px(p, B, round(x0 + ((x1 - x0) * i) / 4), round(y0 + ((y1 - y0) * i) / 4), PEAT[0]);
  }
  // handprints (pushed off from) and knee-pits, pressed into it
  if (f >= 1 && dry < 0.75) {
    const c = dry ? PEAT[1] : PEAT[2];
    for (const hx of [-8, 3]) {
      for (let i = 0; i < 4; i++) px(p, B, hx + i, 1, c);
      for (let i = 0; i < 4; i++) px(p, B, hx + i, 0, i % 2 ? PEAT[0] : c);
      px(p, B, hx + 4, 0, c);
      for (const fx of [0, 1, 3]) px(p, B, hx + fx - (fx === 0 ? 1 : 0), -1, c);
    }
    for (const kx of [-3, 7]) {
      px(p, B, kx, 2, PEAT[0]);
      px(p, B, kx + 1, 2, PEAT[0]);
      px(p, B, kx, 1, dry ? PEAT[2] : PEAT[3]);
    }
  }
  // a drowned hand left clawing up out of it
  const handH = [3, 7, 8, 7, 6, 4, 2, 0][f];
  if (handH && hand) {
    const R = new Ras();
    claw(R, -1, 0, handH, f % 3);
    R.flush(p, B);
  }
  // marsh bubbles while it is wet: a ring of bog water swells, then pops into a tiny grave-flame
  const ring = (bx) => {
    for (const [x, y] of [[0, -2], [1, -2], [-1, -1], [2, -1], [0, 0], [1, 0]]) px(p, B, bx + x, y, WATER[3]);
    px(p, B, bx, -1, FIRE[1]);
    px(p, B, bx + 1, -1, PEAT[0]);
  };
  const flame = (bx) => {
    px(p, B, bx, -1, FIRE[2]);
    px(p, B, bx, -2, FIRE[3]);
    px(p, B, bx + 1, -2, FIRE[2]);
    px(p, B, bx, -3, FIRE[4]);
    glow(p, B, bx, -2, 5, FIRE[2], 0.45);
  };
  if (f === 1) ring(6);
  if (f === 2) (flame(6), ring(-8));
  if (f === 3) flame(-8);
  if (f === 4) ring(9);
  if (f === 0) {
    // the slop: peat folding back into the pit
    for (const [x, y] of [[-10, -1], [-6, -2], [5, -2], [10, -1], [0, -3]]) {
      px(p, B, x, y, PEAT[3]);
      px(p, B, x, y + 1, PEAT[2]);
    }
  }
}

// ── The helmet on the last mark, an eel sliding out of it ──────────────────────────────────────────────────────
const HELMET = { size: [28, 16], origin: [12, 12] };
function drawHelmet(p, t) {
  const B = boxOf(HELMET.size, HELMET.origin);
  const f = min(7, round(t * 5));
  const sink = f >= 6 ? f - 5 : 0;
  // a kettle hat tipped over in the peat, its brim up on one side, its dark mouth toward the front, rusted through
  const R = new Ras(), tip = -0.32, c0 = cos(tip), s0 = sin(tip);
  for (let y = -10; y <= 1; y++)
    for (let x = -9; x <= 8; x++) {
      const dx = x + 0.5 + 1, dy = y + 0.5 + 2 - sink, u = dx * c0 + dy * s0, v = -dx * s0 + dy * c0;
      if (v < -0.6 && hypot(u, v * 1.1) < 4.6) R.put(x, y, u + v < -4 ? RUST[3] : u + v < -1 ? RUST[2] : u > 2.5 ? RUST[0] : RUST[1]);
      else if (abs(v) <= 0.6 && abs(u) <= 7.2) R.put(x, y, u < -2 ? RUST[3] : u < 3 ? RUST[2] : RUST[1]);
      else if (v > 0.6 && v < 2.2 && abs(u) < 5 - v) R.put(x, y, PEAT[0]);
    }
  // holes rusted through the crown, and its rivets
  for (const [x, y] of [[-3, -5], [0, -6]]) R.put(x, y + sink, PEAT[0]);
  R.put(-1, -4 + sink, RUST[3]);
  // the eel: out of the helmet's mouth, along the ground, into the sand
  const eel = [0, 3, 6, 9, 12, 14, 15, 15][f];
  if (eel) {
    for (let i = 0; i < 12; i++) {
      const s = eel - i;
      if (s < 0) break;
      const x = 2 + s, y = round(sin(s * 0.9 + f * 1.7) * 1);
      const head = i === 0;
      R.put(x, y, head ? CLOTH[3] : i % 3 === 0 ? CLOTH[2] : CLOTH[1]);
      R.put(x, y + 1, head ? CLOTH[2] : BONE[0]);
      if (head) R.put(x + 1, y, EYE);
    }
  }
  R.flush(p, B);
  // peat round it
  for (let x = -6; x <= 5; x++) px(p, B, x, 1, x % 3 ? PEAT[1] : PEAT[2]);
}

/**
 * A pure effect worked out once, as the module loads, and replayed: every frame's pixels and light are recorded from
 * its draw function (frame f at t = f / fps), so baking it is only laying them down.
 */
function baked(draw, fps, frames) {
  const cache = [];
  for (let f = 0; f < frames; f++) {
    const ops = [];
    draw({ px: (x, y, c) => ops.push([0, x, y, c, 1]), blend: (x, y, c, a) => ops.push([1, x, y, c, a]), light: (x, y, c, k) => ops.push([2, x, y, c, k]) }, f / fps);
    cache.push(ops);
  }
  return (p, t) => {
    for (const [k, x, y, c, a] of cache[round(t * fps) % frames]) {
      if (k === 0) p.px(x, y, c);
      else if (k === 1) p.blend(x, y, c, a);
      else p.light(x, y, c, a);
    }
  };
}

export const ANIMS = [
  { id: 'moorking.frog-helmet', ...HELMET, fps: 5, frames: 8, light: 1, draw: baked(drawHelmet, 5, 8) },
  { id: 'moorking.frog-mark', ...MARK, fps: 8, frames: 6, loop: true, light: 1, draw: baked(drawMark, 8, 6) },
  { id: 'moorking.frog-backmark', ...BACKMARK, fps: 8, frames: 4, loop: true, light: 1, draw: baked(drawBackmark, 8, 4) },
  { id: 'moorking.frog-rise', ...RISE, fps: 12, frames: 6, light: 1, draw: baked(drawRise, 12, 6) },
  { id: 'moorking.frog-back', ...BACK, fps: 8, frames: 6, loop: true, light: 1, draw: baked(drawBack, 8, 6) },
  { id: 'moorking.frog-vault', ...VAULT, fps: 12, frames: 8, light: 1, draw: baked(drawVault, 12, 8) },
  { id: 'moorking.frog-slam', ...SLAM, fps: 16, frames: 8, light: 1, seed: 5, create: makeSlam },
  { id: 'moorking.frog-remains', ...REMAINS, fps: 5, frames: 8, light: 1, draw: baked(drawRemains, 5, 8) },
  { id: 'moorking.frog-prints', ...REMAINS, fps: 4, frames: 4, light: 1, draw: baked(drawPrints, 4, 4) },
];
