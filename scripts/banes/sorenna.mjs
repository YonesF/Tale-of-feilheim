// It has been holding its breath (T-165): Sorenna's bane, drawn frame by frame on PixelFX core. The sky she stopped
// has not breathed in an age; her hour hand stabs into the sand as a pole and the sky's lung, calcified star-eyes strung
// on wet grey alveolar membrane, takes one ragged breath around it.
//   star     a star-eye: a pearl of bone with a lidless eye in a chalky socket, wet membrane roots both sides.
//            0 ghost (shut, see-through), 1 ghost lit, 2 the flare (eye cracking open, white-hot), 3-6 alive (the eye
//            rolls and twitches, ichor beads and drips), 7 the gasp (eye bulging, roots puckered)
//   hilum    her brass hour hand planted in the sand, a clot of grey lung-tissue impaled on it at shin height; frames
//            0-5 by the clot's width, 12 to 42 px (src/game/combat/banes/sorenna.ts CLOT_W); lobed and weeping, every
//            other frame a pixel taller so it breathes
//   strand   a drooping wet sheet of membrane from the pole to the first star and on to the second; 0-6 spans 14 to 56
//            by 7 (slack to nearly taut), 7-9 torn, one for each rage's last spacing (42, 50, 58)
//   band     the warning: breath fogging the air where the row will hang, a broken dashed edge top and bottom, a curled
//            wet lip of membrane dripping ichor at the pivot; 0-3 lengths 32, 64, 96, 128 (it grows outward by them),
//            4-7 the same, hot, 8 the lip alone (it keeps marking the reach in the breath)
//   span     the band's open middle, for reaches over one tile: 0 cold, 1 hot
//   breath   the hero frame: the clot tears open and exhales up and down, never along the row: star-dust, spores and
//            short ropes of ichor (all within 20 px of the pole) that snap and fall as dull drops, a pressure ring over it
//   gasp     the inhale: thick streaks sucked back from the stars along the drooping membrane and down from the cage,
//            the clot puckering like a mouth
//   husk     a dead star: 0 still alive with a crust of chalk creeping in, 1 half chalk, the eye clouding, 2-3 all chalk
//            and hairline fractures, 4-5 cracking, 6-7 two halves on the sand
//   stain    starspit where a husk landed, spent and dull: spreading, steaming, drying to a chalky ring, the flat halves
//            crumbling in it
// Numbers that place things match the .ts: the low row hangs 14 px up (its boxes floor-21 to floor-7), the cage 48 up.
import { Rng, clamp, ease, hex, mix, rand, smooth } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, round, sqrt, hypot, atan2 } = Math;
const TAU = PI * 2;

const INK = hex('#0b0a1a');
const NIGHT = ['#14122f', '#231f4c', '#3b2a6b', '#5a45a0', '#8a74d6'].map(hex);
const VIOLET = ['#28163f', '#46256a', '#6c3f9c', '#9a68cf', '#cfa6f4'].map(hex);
const BONE = ['#5c4a62', '#9a7f86', '#d6bca0', '#fff4d0', '#ffffff'].map(hex);
const GLASS = ['#173760', '#256596', '#3fa7d0', '#6fe3ff', '#e6fdff'].map(hex);
const ROSE = ['#5a2050', '#9c3b78', '#d9629f', '#ff8fc7', '#ffe0f0'].map(hex);
const BRASS = ['#3d2435', '#74422f', '#b0743a', '#e8b45a', '#ffe9a8'].map(hex);
// Wet grey alveolar membrane, the lung's own grey with the night in it.
const MEM = ['#1e1a33', '#3a2f5c', '#5c5478', '#8a7fa8', '#b8aed0'].map(hex);
const CHALK = ['#36303f', '#5a5463', '#857e8a', '#ada5aa', '#cbc3bf'].map(hex);
const KIT = hex('#b9d4ff');
const KITD = hex('#6f8fd6');
const WHITE = hex('#ffffff');

const fr = (t, fps) => round(t * fps);

/** Drawing that never leaves its canvas: local cells x in [-ox, w - ox), y in [-oy, h - oy). */
function pen(p, w, h, ox, oy) {
  const ok = (x, y) => {
    const X = floor(x), Y = floor(y);
    return X >= -ox && X < w - ox && Y >= -oy && Y < h - oy;
  };
  const q = {
    ok,
    /** Opaque at a >= 1, truly translucent below. */
    put(x, y, c, a = 1) {
      if (!ok(x, y) || a <= 0) return;
      if (a >= 1) p.px(x, y, c);
      else p.blend(x, y, c, a);
    },
    dot(x, y, c, a = 1) {
      if (ok(x, y)) p.dot(x, y, c, a);
    },
    lt(x, y, c, k) {
      if (ok(x, y) && k > 0) p.light(x, y, c, k);
    },
    glow(x, y, r, c, k) {
      for (let yy = floor(y - r); yy <= y + r; yy++)
        for (let xx = floor(x - r); xx <= x + r; xx++) {
          const d = hypot(xx + 0.5 - x, yy + 0.5 - y) / r;
          if (d < 1) q.lt(xx, yy, c, (1 - d) * (1 - d) * k);
        }
    },
    line(x0, y0, x1, y1, c, a = 1) {
      const n = max(1, ceil(max(abs(x1 - x0), abs(y1 - y0))));
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        q.put(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, typeof c === 'function' ? c(u) : c, typeof a === 'function' ? a(u) : a);
      }
    },
    disc(x, y, r, c, a) {
      for (let yy = floor(y - r); yy <= y + r; yy++)
        for (let xx = floor(x - r); xx <= x + r; xx++) {
          const d = hypot(xx + 0.5 - x, yy + 0.5 - y) / r;
          if (d < 1) q.put(xx, yy, typeof c === 'function' ? c(d, yy + 0.5 - y) : c, typeof a === 'function' ? a(d) : a);
        }
    },
  };
  return q;
}
const ceil = Math.ceil;

/** A lumpy oval of calcified flesh: whether the cell (x, y) is inside, its normal and its edge. */
function blob(rx, ry, seed, lump = 1) {
  // Worked out once over a grid round its middle: the tests below run for every pixel of every shape.
  const G = 26, grid = new Uint8Array(4 * G * G);
  for (let y = -G; y < G; y++)
    for (let x = -G; x < G; x++) {
      const dx = (x + 0.5) / rx, dy = (y + 0.5) / ry;
      const th = atan2(dy, dx);
      const r = 1 + lump * (0.07 * sin(3 * th + seed) + 0.05 * sin(5 * th + 2.1 + seed));
      grid[(y + G) * 2 * G + x + G] = dx * dx + dy * dy < r * r ? 1 : 0;
    }
  const inside = (x, y) => x >= -G && x < G && y >= -G && y < G && grid[(y + G) * 2 * G + x + G] === 1;
  return {
    inside,
    edge: (x, y) => inside(x, y) && (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)),
    rim: (x, y) => !inside(x, y) && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1)),
    /** Light from the upper left: -1 to 1. */
    lit: (x, y) => {
      const nx = (x + 0.5) / rx, ny = (y + 0.5) / ry, nz = sqrt(max(0, 1 - nx * nx - ny * ny));
      return -0.55 * nx - 0.7 * ny + 0.45 * nz;
    },
  };
}

// ── The star-eye ──────────────────────────────────────────────────────────────────────────────────────────────

/** Its wet membrane roots, both sides: q the pen, A its alpha, j the quiver phase, pull 0 (hanging) to 1 (puckered in). */
function roots(q, A, j, pull, dead = false) {
  // One wet tendril each side, thick at the pearl and tapering, sagging and quivering; puckered, it pulls in and wrinkles.
  const OA = min(1, A + 0.2);
  for (const s of [-1, 1]) {
    const L = 12 - pull * 3.5;
    const cells = [];
    for (let i = 5; i <= L; i++) {
      const u = (i - 5) / max(1, L - 5);
      const y = 0.5 + u * u * 2.2 + sin(u * PI * 1.5 + j * 1.6 + (s > 0 ? 0.9 : 0)) * (0.5 + pull * 0.9);
      const th = u < 0.3 ? 3 : u < 0.75 ? 2 : 1;
      cells.push([s * i - (s > 0 ? 0 : 1), round(y - th / 2), th, u]);
    }
    for (const [x, y, th] of cells) {
      q.put(x, y - 1, INK, OA);
      q.put(x, y + th, INK, OA);
    }
    for (const [x, y, th, u] of cells) {
      for (let k = 0; k < th; k++) q.put(x, y + k, dead ? (k ? CHALK[0] : CHALK[1]) : k === 0 ? (u < 0.5 ? MEM[4] : MEM[3]) : k === th - 1 ? MEM[1] : MEM[2], A);
      // A capillary threading it.
      if (!dead && th > 1 && (x & 3) === 1) q.put(x, y + 1, ROSE[2], A);
      if (pull > 0.5 && (x & 1)) q.put(x, y, INK, A * 0.9);
    }
    const [x, y, th] = cells[cells.length - 1];
    if (!dead && A >= 1) q.put(x, y + th + 1, (j + (s > 0 ? 1 : 0)) % 2 ? ROSE[3] : ROSE[2], 1);
  }
}

/** The bone pearl itself: B its blob, A alpha, pal the ramp, kit whether its rim is lit kit-blue. */
function pearl(q, B, A, pal, kit) {
  for (let y = -12; y < 12; y++)
    for (let x = -12; x < 12; x++) {
      if (B.rim(x, y)) {
        q.put(x, y, INK, min(1, A + 0.25));
        continue;
      }
      if (!B.inside(x, y)) continue;
      const l = B.lit(x, y);
      let c = l > 0.72 ? pal[3] : l > 0.32 ? pal[2] : l > -0.05 ? pal[1] : pal[0];
      if (B.edge(x, y)) c = kit && l > 0.05 ? KIT : l < -0.1 ? NIGHT[3] : c;
      q.put(x, y, c, A);
    }
  // Calcified ridges and a hairline or two: the pearl is old bone, not glass.
  for (const [x, y] of [[3, 4], [4, 3], [-5, 3], [-4, 4], [2, -6]]) if (B.inside(x, y) && !B.edge(x, y)) q.put(x, y, pal[0], A * 0.9);
  for (const [x, y] of [[-3, -6], [-4, -5]]) if (B.inside(x, y) && !B.edge(x, y)) q.put(x, y, pal[4] ?? pal[3], A);
}

/** The socket, and the eye in it: open 0 (shut) to 1, iris offset (ix, iy), bulge 0 or 1, cloud (dead) 0 to 1. */
function eye(q, A, open, ix, iy, bulge, cloud = 0, vein = -1) {
  const sx = 5.2 + bulge, sy = 4 + bulge * 0.7;
  // The chalky socket's lip, then the dark of it.
  for (let y = -6; y <= 5; y++)
    for (let x = -7; x <= 6; x++) {
      const d = ((x + 0.5) / sx) ** 2 + ((y + 0.5) / sy) ** 2;
      if (d < 1) q.put(x, y, NIGHT[0], A);
      else if (d < 1.45 && !bulge) q.put(x, y, y < 0 ? BONE[1] : BONE[0], A);
    }
  if (open <= 0) {
    // Shut: a seam with lids of bone over it.
    for (let x = -4; x <= 3; x++) {
      q.put(x, -1, BONE[1], A);
      q.put(x, 0, INK, A);
      q.put(x, 1, BONE[0], A);
    }
    return;
  }
  const ex = 4.3 + bulge * 1.1, ey = 3.1 * open + bulge * 0.8;
  for (let y = -5; y <= 4; y++)
    for (let x = -6; x <= 5; x++) {
      const d = ((x + 0.5) / ex) ** 2 + ((y + 0.5) / ey) ** 2;
      if (d >= 1) continue;
      const wet = y < 0 ? BONE[3] : BONE[2];
      q.put(x, y, cloud ? mix(wet, CHALK[3], cloud) : wet, A);
    }
  // Bloodshot.
  if (!cloud && vein < 0) for (const [x, y] of [[-3, 0], [-4, 1], [3, 1], [2, 0]]) if (((x + 0.5) / ex) ** 2 + ((y + 0.5) / ey) ** 2 < 0.9) q.put(x, y, ROSE[2], A);
  if (!cloud && vein >= 0) {
    // Veins crawling in from the socket's edge, thick and dark at the rim, branching thin toward the iris; they shift as
    // it twitches. The raw lower lid is wet and red.
    const sets = [
      [[[-4, -1], [-3, -1], [-2, 0]], [[-4, 1], [-3, 1], [-3, 2]], [[3, -1], [2, -1]], [[3, 1], [2, 2], [1, 2]]],
      [[[-4, 0], [-3, -1], [-2, -2]], [[-4, 1], [-3, 2]], [[3, -1], [2, 0]], [[3, 1], [2, 1], [1, 2]]],
      [[[-4, -1], [-3, 0], [-2, 0]], [[-3, 2], [-2, 2]], [[3, 0], [2, -1], [1, -2]], [[3, 1], [2, 2]]],
      [[[-4, 0], [-3, 0], [-2, -1]], [[-4, 1], [-3, 2], [-2, 2]], [[3, -1], [2, -2]], [[3, 1], [2, 1]]],
    ][vein % 4];
    for (const v of sets)
      v.forEach(([x, y], i) => {
        if (((x + 0.5) / ex) ** 2 + ((y + 0.5) / ey) ** 2 < 1) q.put(x, y, i === 0 ? ROSE[1] : ROSE[2], A);
      });
    for (let x = -3; x <= 2; x++) q.put(x, round(ey) , abs(x + 0.5) < 2 ? ROSE[1] : ROSE[0], A);
  }
  if (open < 0.5) return;
  // The iris, a pupil like a small dark star, and a wet glint.
  const r = bulge ? 1.3 : 2.1;
  for (let y = -3; y <= 3; y++)
    for (let x = -3; x <= 3; x++) {
      const d = hypot(x + 0.5 - ix, y + 0.5 - iy);
      if (d > r + 0.3) continue;
      const cx = x, cy = y;
      if (((cx + 0.5) / ex) ** 2 + ((cy + 0.5) / ey) ** 2 >= 1) continue;
      const c = cloud ? mix(GLASS[1], CHALK[2], cloud) : y + 0.5 < iy ? GLASS[3] : GLASS[2];
      q.put(cx, cy, c, A);
    }
  const px = floor(ix), py = floor(iy);
  q.put(px, py, cloud ? mix(INK, CHALK[2], cloud) : INK, A);
  if (!bulge && !cloud) {
    q.put(px - 1, py - 1, WHITE, A);
    q.lt(px - 1, py - 1, KIT, 0.5);
    // A second, wet glint low on the iris.
    if (vein >= 0) q.put(px + 1, py + 1, BONE[4], A * 0.8);
  }
}

/** A tapering spur of bone from (x0, y0) to its point (x1, y1), outlined in ink, lit on its upper side. */
function spur(q, x0, y0, x1, y1, A, dull, pal = BONE) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy;
  const cells = [];
  for (let y = floor(min(y0, y1)) - 2; y <= max(y0, y1) + 2; y++)
    for (let x = floor(min(x0, x1)) - 2; x <= max(x0, x1) + 2; x++) {
      const u = clamp(((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / L2);
      const d = hypot(x0 + dx * u - x - 0.5, y0 + dy * u - y - 0.5);
      const w = 1.35 * (1 - u) + 0.35;
      if (d < w) cells.push([x, y, u, (x + 0.5 - x0 - dx * u) * -dy + (y + 0.5 - y0 - dy * u) * dx]);
      else if (d < w + 1) cells.push([x, y, -1, 0]);
    }
  for (const [x, y, u] of cells) if (u < 0) q.put(x, y, INK, min(1, A + 0.25));
  for (const [x, y, u, side] of cells) if (u >= 0) q.put(x, y, u > 0.75 ? (dull ? pal[2] : pal[4]) : side > 0 ? pal[3] : pal[1], A);
}

/** The star's two long points, crown and keel; its roots make the other two. */
function spurs(q, A, dull, tw, pal = BONE, gap = 0) {
  spur(q, -0.5 - gap, -7, -0.5 + tw - gap, -11.5, A, dull, pal);
  spur(q, -0.5 + gap, 7.5, -0.5 - tw * 0.5 + gap, 10.5, A, dull, pal);
}

function star(p, t) {
  const f = fr(t, 10);
  const q = pen(p, 24, 24, 12, 12);
  const gasp = f === 7;
  const ghost = f <= 1;
  const A = f === 0 ? 0.42 : f === 1 ? 0.62 : 1;
  const j = f >= 3 && f <= 6 ? f - 3 : 0;
  const B = blob(gasp ? 7.6 : 7.2, gasp ? 7.6 : 8, 0.7, 0.45);
  // Light first: a cold halo round it, hot at the eye.
  if (f === 0) q.glow(0, 0, 9, KIT, 0.12);
  else if (f === 1) q.glow(0, 0, 10, KIT, 0.28);
  else if (f === 2) {
    q.glow(0, 0, 11.5, KIT, 0.75);
    q.glow(0, 0, 5, WHITE, 0.7);
  } else q.glow(0, 0, 10, KIT, gasp ? 0.45 : 0.3 + 0.06 * (j % 2));
  roots(q, ghost ? A * 0.8 : 1, j, gasp ? 1 : 0);
  pearl(q, B, A, BONE, true);
  // Calcified spurs: the four points of a star grown out of the bone, twitching with the eye.
  const tw = j === 1 ? 1 : 0;
  spurs(q, A, gasp, tw);
  if (gasp) {
    // Wrinkled, puckered round the bulging eye.
    for (const [x0, y0, x1, y1] of [[-6, -4, -4, -3], [5, -4, 3, -3], [-6, 4, -4, 3], [5, 4, 3, 3], [0, -7, 0, -5]]) q.line(x0, y0, x1, y1, BONE[0]);
    eye(q, 1, 1, 0, 0, 1);
    q.glow(0, 0, 6, ROSE[3], 0.25);
  } else if (f <= 1) {
    eye(q, A, 0, 0, 0, 0);
    if (f === 1) for (let x = -3; x <= 2; x++) q.put(x, 0, KIT, 0.85);
  } else if (f === 2) {
    // Cracking open on a white-hot slit.
    eye(q, 1, 0.45, 0, 0, 0);
    for (let x = -3; x <= 2; x++) q.put(x, 0, WHITE, 1);
    q.put(-4, 0, KIT, 1);
    q.put(3, 0, KIT, 1);
    for (let i = 1; i <= 3; i++) {
      q.lt(-4 - i, 0, WHITE, 0.6 / i);
      q.lt(3 + i, 0, WHITE, 0.6 / i);
    }
  } else {
    const [ix, iy] = [[0, 0], [1.6, 0.2], [0.6, -0.8], [-1.6, 0]][j];
    eye(q, 1, 1, ix, iy, 0, 0, j);
  }
  // A bead of ichor hanging off the keel spur: it swells on a thinning neck and falls (3 to 6), the next one starting.
  if (f >= 3 && !gasp) {
    const B2 = [[[1, 8, ROSE[3]]], [[1, 8, ROSE[1]], [1, 9, ROSE[3]], [2, 9, ROSE[2]]], [[1, 8, ROSE[1]], [1, 9, ROSE[1]], [1, 10, ROSE[3]], [2, 10, ROSE[3]], [1, 11, ROSE[2]], [2, 11, ROSE[1]]], [[1, 8, ROSE[2]], [1, 11, ROSE[3]]]][j];
    for (const [x, y, c] of B2) {
      q.put(x - 1, y, INK, 0.5);
      q.put(x, y, c, 1);
    }
    if (j === 2) q.put(1, 10, ROSE[4], 1);
    q.lt(1, 9, ROSE[3], 0.2);
  }
}

// ── The pole and the clot ─────────────────────────────────────────────────────────────────────────────────────

const CLOT_W = [12, 18, 24, 30, 36, 42];
/** The clot's lobules: cell noise over 5 x 4 px cells. kind 0 grey sac, 1 violet pith, 2 bruised rose; shade -1 to 1 lit
 *  on the lobule's upper left; crease where two lobules meet. */
function lobe(x, y) {
  const cx = floor(x / 5), cy = floor(y / 4);
  let d1 = 99, d2 = 99, best = null;
  for (let j = cy - 1; j <= cy + 1; j++)
    for (let i = cx - 1; i <= cx + 1; i++) {
      const px = (i + 0.2 + 0.6 * rand(i, j, 21)) * 5, py = (j + 0.2 + 0.6 * rand(i, j, 22)) * 4;
      const d = hypot((x + 0.5 - px) / 1.15, y + 0.5 - py);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        best = [i, j, px, py];
      } else if (d < d2) d2 = d;
    }
  const [i, j, px, py] = best;
  const r = rand(i, j, 23);
  const sh = clamp(-((x + 0.5 - px) / 2.6 + (y + 0.5 - py) / 2.2) * 0.5, -1, 1);
  return { kind: r < 0.3 ? 1 : r < 0.4 ? 2 : 0, shade: sh, crease: d2 - d1 < 0.75 };
}
function hilum(p, t) {
  const f = clamp(fr(t, 10), 0, 5);
  const q = pen(p, 48, 64, 24, 62);
  const W = CLOT_W[f];
  // The sand it is driven into: a little crater, a lip thrown up.
  for (let x = -6; x <= 5; x++) {
    q.put(x, 0, abs(x + 0.5) < 3 ? INK : MEM[1], 1);
    if (abs(x + 0.5) > 3) q.put(x, -1, MEM[3], 0.8);
    q.put(x, 1, MEM[0], 0.5);
  }
  // The hand, a short brass shaft lit like a pole, its crescent low, under the cage's row: it is no danger.
  for (let y = -28; y <= 0; y++) {
    q.put(-2, y, INK);
    q.put(-1, y, y % 9 === 0 ? BRASS[4] : BRASS[3]);
    q.put(0, y, BRASS[2]);
    q.put(1, y, BRASS[1]);
    q.put(2, y, INK);
  }
  q.glow(-1, -26, 6, BRASS[3], 0.18);
  for (let y = -44; y <= -25; y++)
    for (let x = -10; x <= 9; x++) {
      const dx = x + 0.5, dy = y + 0.5 + 34;
      const o = hypot(dx, dy) < 7.6, i = hypot(dx, dy + 3.4) < 6.3;
      const oe = hypot(dx, dy) < 8.7, ie = hypot(dx, dy + 3.4) < 5.3;
      if (o && !i) q.put(x, y, dy > 5.5 ? BONE[1] : dx < -2 ? BONE[4] : dy > 2.5 ? BONE[2] : BONE[3]);
      else if (oe && !ie && dy > -5) q.put(x, y, INK);
    }
  // Its pivot, a brass boss where crescent and shaft meet.
  for (let y = -30; y <= -24; y++)
    for (let x = -4; x <= 3; x++) {
      const d = hypot(x + 0.5, y + 0.5 + 27);
      if (d < 3.4) q.put(x, y, d > 2.4 ? INK : d < 1.1 ? BRASS[4] : x + y < -28 ? BRASS[3] : BRASS[2]);
    }
  q.glow(0, -34, 8, BONE[3], 0.2);
  // The clot: grey lung-tissue and violet star-pith, veined, weeping, a seam down it where it will split.
  // It breathes: every other frame bulges a pixel taller (never narrower: its width holds the hurt box).
  const rx = W / 2 + 0.6, ry = (f < 2 ? 8.5 : 9.5) + (f % 2 ? 1 : 0);
  const B = blob(rx, ry, 1.3 + f, 1);
  const cy = -14;
  for (let y = -26; y <= -2; y++)
    for (let x = -24; x < 24; x++) {
      const X = x, Y = y - cy;
      if (B.rim(X, Y)) {
        q.put(x, y, INK);
        continue;
      }
      if (!B.inside(X, Y)) continue;
      // Lung tissue: lobules of grey sacs and violet star-pith, each rounded and lit on its own, wet creases between.
      const L = lobe(x, y);
      const l = B.lit(X, Y) + L.shade * 0.45;
      const ramp5 = L.kind === 1 ? VIOLET : MEM;
      let c = l > 0.62 ? ramp5[L.kind === 1 ? 3 : 4] : l > 0.22 ? ramp5[3] : l > -0.18 ? ramp5[2] : ramp5[1];
      if (L.kind === 2) c = l > 0.3 ? mix(MEM[3], ROSE[2], 0.45) : mix(MEM[2], ROSE[1], 0.5);
      if (L.crease) c = (x + y) % 4 === 0 ? ROSE[0] : L.kind === 1 ? VIOLET[0] : MEM[0];
      if (B.edge(X, Y) && l < -0.1) c = MEM[0];
      q.put(x, y, c);
      // Wet, see-through light along its upper left rim.
      if (B.edge(X, Y) && l > 0.25) q.put(x, y, (x + y) % 3 ? VIOLET[4] : ROSE[4], 0.6);
    }
  // Veins branching from the seam.
  const veins = 2 + f;
  for (let i = 0; i < veins; i++) {
    const s = i % 2 ? 1 : -1;
    const y0 = cy - 5 + ((i * 7) % 11);
    let x = s, y = y0;
    const reach = rx * (0.55 + 0.3 * rand(i, f, 3));
    for (let k = 0; k < reach; k++) {
      x += s;
      if (rand(i, k, 5) < 0.4) y += rand(i, k, 6) < 0.5 ? -1 : 1;
      if (B.inside(x, y - cy) && !B.edge(x, y - cy)) q.put(x, y, k < 2 ? ROSE[2] : ROSE[1]);
    }
  }
  // Weeping pores: a dark hole with a raw rose lip, each weeping a drip that creeps down a pixel a frame.
  const pores = min(5, 3 + floor(f / 2));
  for (let i = 0; i < pores; i++) {
    const a = (i / pores) * TAU + 0.6 + 0.4 * i;
    const x = round(cos(a) * rx * 0.62), y = round(cy + sin(a) * ry * 0.5);
    if (!B.inside(x, y - cy) || abs(x) < 3) continue;
    q.put(x - 1, y, ROSE[2]);
    q.put(x + 1, y, ROSE[1]);
    q.put(x, y - 1, ROSE[2]);
    q.put(x, y, INK);
    const run = 2 + ((f + i) % 2), at = (f + i * 2) % 3;
    for (let k = 1; k <= run; k++) {
      const yy = y + at + k;
      if (B.inside(x, yy - cy) || k === 1) q.put(x, yy, k === run ? ROSE[3] : ROSE[1]);
    }
    q.lt(x, y + at + run, ROSE[3], 0.25);
  }
  // Drips hanging under it, more as it swells.
  for (let i = 0; i < f; i++) {
    const x = round((rand(i, 11) - 0.5) * W * 0.7);
    let bot = cy;
    while (B.inside(x, bot + 1 - cy)) bot++;
    const n = 1 + floor(rand(i, 12) * 3);
    for (let k = 1; k <= n; k++) q.put(x, bot + 1 + k, k === n ? ROSE[3] : ROSE[2]);
  }
  // The shaft shows through above and below the clot; the seam, wet and lit kit-blue from inside.
  let top = cy, bot = cy;
  while (B.inside(0, top - 1 - cy)) top--;
  while (B.inside(0, bot + 1 - cy)) bot++;
  for (let y = top + 1; y < bot; y++) {
    q.put(-1, y, y % 3 ? ROSE[2] : ROSE[3]);
    q.put(0, y, INK);
    q.lt(0, y, KIT, 0.25 + 0.05 * f);
  }
  q.put(-1, top + 1, KIT);
  // A wet sheen on top.
  for (let x = -floor(rx * 0.55); x < -1; x++) {
    let y = cy;
    while (B.inside(x, y - 1 - cy)) y--;
    if (x % 3) q.put(x, y + 1, MEM[4]);
  }
  q.put(-floor(rx * 0.4), cy - floor(ry * 0.5), WHITE);
  q.glow(0, cy, min(20, 8 + W * 0.3), KIT, 0.16 + 0.03 * f);
}

// ── The membrane from the pole to the first star and the second ───────────────────────────────────────────────

// Two spans in one picture: the pole to the first star, and the first star to the second (x 0 to L, L to 2L).
const SPANS = [14, 21, 28, 35, 42, 49, 56];
// The torn pictures, one for each rage's last spacing (src/game/combat/banes/sorenna.ts G2).
const TORN = [42, 50, 58];
/** A tatter of torn membrane hanging from (x0, 0), curling dir-ward and down `len` px, dripping. */
function tatter(q, x0, dir, len, ph) {
  for (let i = 0; i <= len; i++) {
    const x = x0 + dir * round(i * 0.5 + sin(i * 0.8 + ph) * 0.6), y = -1 + i * 0.9;
    const w = max(1, 3 - floor(i / 3));
    q.put(x, y - 1, INK);
    for (let k = 0; k < w; k++) q.put(x + dir * k, y, k ? MEM[1] : i % 3 === 1 ? ROSE[1] : MEM[3]);
    q.put(x + dir * w, y, INK);
  }
  const xe = x0 + dir * round(len * 0.5 + sin(len * 0.8 + ph) * 0.6), ye = -1 + len * 0.9;
  q.put(xe, ye + 1, ROSE[1]);
  q.put(xe, ye + 2, ROSE[3]);
  q.put(xe, ye + 4, ROSE[2]);
}
function strand(p, t) {
  const f = clamp(fr(t, 10), 0, SPANS.length + TORN.length - 1);
  const q = pen(p, 128, 16, 0, 8);
  if (f >= SPANS.length) {
    // Torn: tatters hanging off the pole, both sides of the first star and the second, dripping.
    const G = TORN[f - SPANS.length];
    for (const [x0, dir, len, ph] of [[1, 1, 9, 0], [G - 7, -1, 7, 1.3], [G + 7, 1, 8, 2.1], [2 * G - 7, -1, 6, 0.7]]) tatter(q, x0, dir, len, ph);
    return;
  }
  const L = SPANS[f];
  // A drooping wet sheet, not a wire: always 3 px or more, never quite taut.
  const sag = [4.5, 4, 3.4, 2.8, 2.2, 1.8, 1.5][f];
  const th = [4, 4, 3, 3, 3, 3, 3][f];
  for (let x = 0; x < 2 * L; x++) {
    const xl = x % L, u = (xl + 0.5) / L, seg = floor(x / L);
    const yc = sag * 4 * u * (1 - u);
    const y0 = round(yc - th / 2);
    q.put(x, y0 - 1, INK);
    for (let k = 0; k < th; k++) {
      // Alveoli: small dark sacs in the sheet.
      const sac = k === 1 && (x % 6 === 2 || x % 6 === 3);
      q.put(x, y0 + k, sac ? MEM[0] : k === 0 ? MEM[4] : k === th - 1 ? MEM[1] : MEM[2], k === 0 || k === th - 1 ? 1 : 0.9);
    }
    // A capillary wandering along it.
    if ((x + 1) % 5 !== 0) q.put(x, y0 + 1 + (sin(x * 0.7 + seg) > 0.5 ? 1 : 0), ROSE[2], 0.9);
    // The sheet's thin wet veil under the cord, scalloped, holed by alveoli.
    const veil = 1 + round(1.6 * sin(PI * u) * (0.6 + 0.4 * sin(x * 0.9 + seg * 2)));
    for (let k = 0; k < veil; k++) q.put(x, y0 + th + k, (x + k) % 5 === 0 ? INK : MEM[1], 0.55);
    q.put(x, y0 + th + veil, INK, 0.6);
  }
  // Drips hanging off each belly, the longer the slacker.
  for (let seg = 0; seg < 2; seg++)
    for (const u of [0.32, 0.52, 0.7]) {
      const xl = floor(u * L), x = seg * L + xl, yc = sag * 4 * u * (1 - u);
      const n = max(2, round(sag * 0.7 + rand(x, f) * 1.5));
      const yb = round(yc - th / 2) + th + 2;
      for (let k = 0; k < n; k++) q.put(x, yb + k, k === n - 1 ? ROSE[3] : ROSE[1]);
    }
  q.glow(L / 2, 1, 6, ROSE[2], 0.08);
  q.glow(L * 1.5, 1, 6, ROSE[2], 0.08);
}

// ── The warning bands ─────────────────────────────────────────────────────────────────────────────────────────

/** One column of a band at x, alpha a (0 to 1 as it fades in at its inner end), hot or cold, xs its place for the dashes.
 *  No rails: a broken, breathy edge top and bottom (2 on, 2 off, each dash in ink) round a faint fog, so it reads as
 *  breath fogging the air where the row will hang, never as a shelf of glass to stand on. */
function bandColumn(q, x, a, hot, xs) {
  if (a <= 0) return;
  const edge = hot ? KIT : ROSE[2];
  const on = ((xs % 4) + 4) % 4 < 2;
  const D = a * 0.55;
  if (on) {
    // Top edge on row -7 (the box's top), bottom edge on row 6 (its bottom), each sandwiched in ink.
    for (const [yo, y, yi] of [[-9, -7, -6], [8, 6, 5]]) {
      q.dot(x, yo, INK, D);
      q.dot(x, yo + (yo < 0 ? 1 : -1), INK, D);
      q.dot(x, y, edge, D);
      q.dot(x, yi, INK, D * 0.5);
    }
    if (hot) {
      q.lt(x, -7, KIT, 0.3 * a);
      q.lt(x, 6, KIT, 0.3 * a);
    }
  }
  // The fog: dark, barely there, breathing in slow swells.
  for (let y = -5; y <= 4; y++) {
    const fog = 0.5 + 0.5 * sin(xs * 0.19 + y * 0.9) * sin(xs * 0.07 - y * 0.4);
    q.put(x, y, hot ? VIOLET[1] : NIGHT[0], a * (0.18 + 0.06 * fog));
  }
  // A spore adrift in it every 16 px.
  const m = ((xs % 16) + 16) % 16;
  if (m === 8) {
    q.dot(x, -1, hot ? KIT : MEM[3], a * 0.6);
    q.dot(x, 0, ROSE[1], a * 0.5);
  }
}

/** The end of a band, where the last star stops: a curled wet lip of membrane, a drip of ichor hanging off it. */
function bandLip(q, hot) {
  const xc = (y) => -4 + round(2 * (1 - ((y + 0.5) / 8.5) ** 2));
  const cells = [];
  for (let y = -9; y <= 6; y++) {
    const c = xc(y);
    for (let x = c - 1; x <= c + 1; x++) cells.push([x, y, x - c]);
  }
  // Curled back toward the band at both ends, like a lip.
  for (const [x, y] of [[-6, -9], [-7, -8], [-6, 6], [-7, 5]]) cells.push([x, y, -1]);
  const has = new Set(cells.map(([x, y]) => `${x},${y}`));
  for (const [x, y] of cells)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      if (!has.has(`${x + dx},${y + dy}`)) q.put(x + dx, y + dy, INK, 0.85);
  for (const [x, y, k] of cells) q.put(x, y, k < 0 ? (hot ? KIT : MEM[4]) : k === 0 ? MEM[3] : y % 4 === 1 ? ROSE[2] : MEM[2]);
  // The drip off its lower curl: a rose neck, a bead.
  const dx = xc(6);
  q.put(dx, 7, ROSE[1]);
  q.put(dx, 8, ROSE[3]);
  q.put(dx - 1, 8, ROSE[2]);
  q.put(dx, 9, ROSE[2]);
  q.glow(-3, -1, 6, hot ? KIT : ROSE[2], hot ? 0.45 : 0.12);
}

function bandTile(p, t) {
  // 0-3 lengths 32 to 128 cold, 4-7 the same hot, 8 the lip alone (it marks the reach once the breath is out).
  const f = clamp(fr(t, 12), 0, 8);
  const hot = f >= 4 && f < 8;
  const L = f === 8 ? 0 : 32 * ((f % 4) + 1);
  const q = pen(p, 128, 20, 127, 10);
  for (let x = -L + 1; x <= -6; x++) bandColumn(q, x, clamp((x + L) / 16), hot, x);
  bandLip(q, hot);
}

function spanTile(p, t) {
  const hot = fr(t, 12) >= 1;
  const q = pen(p, 128, 20, 64, 10);
  for (let x = -64; x < 64; x++) bandColumn(q, x, clamp((64 - abs(x + 0.5)) / 16), hot, x);
}

// ── The exhale ────────────────────────────────────────────────────────────────────────────────────────────────

/** The breath's own clip: 96 x 64, pivot (48, 56), the clot at (0, -14). A star-dust mote's lit side: one step paler. */
const k2 = (c) => (c === WHITE || c === KIT ? WHITE : c === MEM[4] ? WHITE : VIOLET[4]);
const BX = 48, BTOP = 56, BBOT = 8, CY = -14, HY = -48;
function breath(o) {
  const R = new Rng(o.seed);
  // Everything it throws goes up (most) and down in a cone, never out along the row: the gaps either side stay clear.
  const motes = [];
  for (let i = 0; i < 30; i++) {
    const down = i % 4 === 0;
    const th = (down ? PI / 2 : -PI / 2) + R.range(-0.45, 0.45);
    const v = R.range(80, 210) * (down ? 0.5 : 1);
    motes.push({ x: R.range(-2, 2), y: CY + R.range(-4, 3), vx: cos(th) * v, vy: sin(th) * v, c: R.pick([VIOLET[3], VIOLET[4], KIT, MEM[4], WHITE]), life: R.range(0.25, 0.45) });
  }
  const spores = [];
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1;
    spores.push({ x: s * R.range(1, 4), y: CY + R.range(-6, 2), vx: s * R.range(8, 30), vy: -R.range(30, 95), r: R.range(1, 1.9) });
  }
  // Ropes of ichor: two whipping up and out, two slopping down, short, snapping into drops.
  const ropes = [];
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? 1 : -1;
    const up = i < 2;
    ropes.push({ s, y: CY + R.range(-4, 2), vx: s * R.range(95, 120), vy: up ? -R.range(150, 200) : R.range(-20, 10), snap: R.range(0.15, 0.19) });
  }
  const drops = [];
  const stains = [];
  let t = 0;
  const ropeAt = (r, tk, u) => [r.vx * tk * (1 - 0.15 * u), r.y + (r.vy * tk + 0.5 * 500 * tk * tk) * u];
  return {
    update(dt) {
      t += dt;
      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.vx *= 1 - 4.2 * dt;
        m.vy = m.vy * (1 - 4 * dt) + 60 * dt;
      }
      for (const s of spores) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 1 - 3 * dt;
        s.vy = s.vy * (1 - 2.5 * dt) + 40 * dt;
      }
      for (const r of ropes)
        if (!r.done && t >= r.snap) {
          r.done = true;
          // The rope snaps; its length droops and falls as drops that splat on the sand.
          for (let k = 1; k <= 3; k++) {
            const u = k / 3;
            const [x, y] = ropeAt(r, r.snap, u);
            drops.push({ x, y, vx: r.vx * 0.3 * u, vy: r.vy * 0.25 + 40 });
          }
        }
      for (const d of drops) {
        if (d.land) continue;
        d.vy += 700 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y >= 0) {
          d.land = true;
          stains.push({ x: round(d.x), w: 1 });
        }
      }
    },
    draw(p) {
      const q = pen(p, 96, BTOP + BBOT, BX, BTOP);
      const near = (x) => abs(x) <= 20;
      // Fog of the breath: grey-violet, lit on top, billowing up off the clot.
      for (const s of [-1, 1]) {
        const k = clamp(t / 0.3);
        for (let i = 0; i < 4; i++) {
          const x = s * (2 + i * 3) * (0.5 + 0.5 * ease.outCubic(k)), r = 4 + i + 4 * k;
          q.disc(x, CY - 2 - i * 5 * k, r, (d, dy) => (dy < -r * 0.3 ? MEM[4] : MEM[3]), (d) => (1 - d) * (0.32 - 0.05 * i) * (1 - smooth(0.18, 0.44, t)));
        }
      }
      // The breath's pressure: a pale ring swelling off the clot, over it, not along the row.
      {
        const u = clamp(t / 0.3);
        if (u < 1) {
          const Rr = 5 + 22 * ease.outQuart(u), a = 0.55 * (1 - u);
          for (let i = 0; i < 96; i++) {
            const th = PI + (i / 95) * PI;
            const x = cos(th) * Rr * 0.85, y = CY + sin(th) * Rr * 1.1;
            q.put(x, y, u < 0.2 ? WHITE : VIOLET[4], a);
            q.lt(x, y, KIT, 0.25 * a);
          }
        }
      }
      // Ropes of ichor whipping out of the split, until they snap.
      for (const r of ropes) {
        if (r.done) continue;
        const tt = min(t, r.snap), n = 32;
        for (let k = 0; k <= n; k++) {
          const u = k / n;
          const [x, y0] = ropeAt(r, tt * u, u);
          const y = y0 + sin(u * 5 + t * 30) * 0.7;
          if (!near(x)) continue;
          q.put(x, y - 1, u > 0.85 ? ROSE[4] : ROSE[3]);
          q.put(x, y, u > 0.85 ? ROSE[3] : ROSE[2]);
          q.put(x, y + 1, ROSE[0]);
        }
      }
      // Drops: rose and wet close by, only a dull see-through drip further out.
      for (const d of drops)
        if (!d.land) {
          if (near(d.x)) {
            q.put(d.x, d.y, ROSE[3]);
            q.put(d.x, d.y - 1, ROSE[1]);
          } else {
            q.put(d.x, d.y, ROSE[1], 0.5);
            q.put(d.x, d.y - 1, MEM[2], 0.4);
          }
        }
      for (const s of stains)
        for (let i = -s.w; i <= s.w; i++) {
          const n = near(s.x);
          q.put(s.x + i, 0, abs(i) === s.w ? (n ? ROSE[0] : MEM[2]) : ROSE[1], n ? 1 : 0.5);
          if (abs(i) < s.w && n) q.put(s.x + i, -1, ROSE[2], 0.6);
        }
      // Spores: small grey pods with a pale eye of their own, puffed up off it.
      for (const s of spores) {
        const a = 1 - smooth(0.3, 0.44, t);
        if (a <= 0) continue;
        const R2 = s.r;
        for (let yy = -2; yy <= 2; yy++)
          for (let xx = -2; xx <= 2; xx++) {
            const d = hypot(xx, yy);
            if (d > R2 + 0.6) continue;
            q.put(s.x + xx, s.y + yy, d > R2 - 0.3 ? INK : xx + yy < 0 ? MEM[4] : MEM[2], a >= 0.6 ? 1 : a);
          }
        q.put(s.x, s.y, ROSE[3], a >= 0.6 ? 1 : a);
      }
      // Star-dust: streaks with dark tails, stretched by their speed.
      for (const m of motes) {
        if (t > m.life) continue;
        const sp = hypot(m.vx, m.vy), len = clamp(sp / 45, 1, 5), ux = m.vx / (sp || 1), uy = m.vy / (sp || 1);
        const fade = 1 - t / m.life;
        for (let k = 0; k < len; k++) q.put(m.x - ux * k, m.y - uy * k, k === 0 ? m.c : k < 2 ? VIOLET[3] : NIGHT[2], k === 0 ? 1 : fade);
        if (fade > 0.35) q.put(m.x - 1, m.y, k2(m.c), 1);
        q.lt(m.x, m.y, m.c, 0.25 * fade);
      }
      // The clot tears open: wet lips peeled back from a dark split, white-hot deep inside at first.
      if (t < 0.32) {
        const k = t < 0.06 ? t / 0.06 : 1 - (t - 0.06) / 0.26;
        for (let y = CY - 8; y <= CY + 7; y++) {
          const v = 1 - abs(y + 0.5 - CY) / 8.5;
          const c = round(sin(y * 1.1) * 0.6);
          const w = round(1 + 3 * k * v);
          q.put(c - w - 1, y, ROSE[1]);
          q.put(c - w, y, y % 3 ? ROSE[3] : ROSE[2]);
          q.put(c + w - 1, y, y % 3 ? ROSE[3] : ROSE[2]);
          q.put(c + w, y, ROSE[1]);
          for (let x = c - w + 1; x < c + w - 1; x++) q.put(x, y, INK);
          if (t < 0.12 && v > 0.4 && w > 1) q.put(c - 1 + (y & 1), y, y % 2 ? WHITE : KIT);
        }
        // Strings of ichor across the split, stretching and breaking.
        for (const [yy, br] of [[CY - 3, 0.16], [CY + 2, 0.24]])
          if (t < br) {
            const w = round(1 + 3 * k);
            for (let x = -w + 1; x < w - 1; x++) q.put(x, yy + (abs(x) < 1 ? 1 : 0), ROSE[2]);
          }
        if (t < 0.12) {
          const f = 1 - t / 0.12;
          q.glow(0, CY, 16, KIT, 0.75 * f);
          q.glow(0, CY, 7, WHITE, 0.6 * f);
        } else q.glow(0, CY, 10, ROSE[3], 0.3 * k);
      }
    },
  };
}

// ── The inhale ────────────────────────────────────────────────────────────────────────────────────────────────

function gasp(p, t) {
  const q = pen(p, 96, BTOP + BBOT, BX, BTOP);
  const T = 0.5;
  // Thick streaks sucked in from the stars toward the clot, bending along the sagging membrane, from the cage too.
  for (let i = 0; i < 10; i++) {
    const s = i % 2 ? 1 : -1;
    const high = i >= 8;
    const x0 = 26 + rand(i, 1) * 20, d0 = rand(i, 2) * 0.16, dur = 0.24 + rand(i, 3) * 0.1;
    const u = (t - d0) / dur;
    if (u <= 0 || u >= 1) continue;
    const head = x0 * (1 - ease.inCubic(u));
    const len = 6 + round(4 * u);
    // The path: along the low row with the membrane's droop, or down from the cage's row into the clot.
    const path = (ax) => {
      const v = clamp(ax / x0);
      if (high) return HY + 4 + (CY - HY - 4) * (1 - v) ** 1.6;
      return CY + 1 + 2.4 * sin(PI * clamp(ax / 24)) + (rand(i, 4) - 0.5) * 3;
    };
    for (let k = len; k >= 0; k--) {
      const ax = head + k;
      if (ax > x0) continue;
      const x = s * ax - (s < 0 ? 1 : 0), y = round(path(ax));
      const c = k === 0 ? WHITE : k < 2 ? KIT : k < 5 ? VIOLET[3] : MEM[3];
      q.put(x, y, c, k < 5 ? 1 : 0.75);
      q.put(x, y + 1, k < 2 ? VIOLET[3] : k < 5 ? VIOLET[2] : MEM[1], k < 5 ? 1 : 0.6);
    }
    q.lt(s * head, path(head), KIT, 0.35);
  }
  // Spores drawn back, tumbling.
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    const u = clamp((t - rand(i, 7) * 0.12) / 0.32);
    if (u >= 1) continue;
    const x = s * (34 - 30 * ease.inQuad(u)), y = CY - 5 + rand(i, 8) * 8 + sin(u * 9 + i) * 1.5;
    q.put(x, y, INK);
    q.put(x + 1, y, MEM[3]);
    q.put(x, y - 1, MEM[4]);
    q.put(x + 1, y + 1, MEM[1]);
  }
  // The clot puckers like a sucking mouth: one big ring of wrinkles drawn in to a dark, wet hole.
  const k = sin(PI * clamp(t / T)) ** 0.6;
  if (k > 0.05) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.3 + 0.15 * sin(i * 2.3);
      const r0 = 4 + 8 * k, r1 = 2.2;
      const x0 = cos(a) * r0, y0 = CY + sin(a) * r0 * 0.85, x1 = cos(a) * r1, y1 = CY + sin(a) * r1 * 0.85;
      q.line(x0, y0, x1, y1, INK);
      q.line(x0 + (cos(a) > 0 ? -1 : 1) * 0.6, y0 - 1, x1, y1 - 1, (u) => (u < 0.4 ? MEM[4] : ROSE[1]));
    }
    for (let y = -3; y <= 2; y++) for (let x = -3; x <= 2; x++) if (abs(x + 0.5) + abs(y + 0.5) < 3.2) q.put(x, CY + y, abs(x + 0.5) + abs(y + 0.5) > 2.4 ? ROSE[1] : INK);
    q.put(-1, CY - 3, ROSE[3]);
    q.put(0, CY + 3, ROSE[2]);
    q.put(0, CY + 4, ROSE[3]);
    q.glow(0, CY, 12, VIOLET[3], 0.3 * k);
  }
}

// ── The dead star ─────────────────────────────────────────────────────────────────────────────────────────────

/** One half of a split husk lying on the sand: s which half, x its middle, y its base, tilt in px. */
function half(q, s, x, y, tilt, ichor, H = 5.2) {
  const k = H / 5.2;
  for (let yy = -5; yy <= 0; yy++)
    for (let xx = -4; xx <= 3; xx++) {
      const dx = xx + 0.5, dy = yy + 0.5 + tilt * (dx * s) * 0.25;
      const d = (dx / 4) ** 2 + ((dy - 0.5) / H) ** 2;
      const inner = (dx / 2.6) ** 2 + ((dy + 0.2) / (3 * k)) ** 2 < 1 && dy < -1 * k;
      if (d >= 1.18) continue;
      const c = d > 0.85 ? INK : inner ? (dy > -2.4 ? ROSE[1] : NIGHT[0]) : dx * -s > 1 ? CHALK[4] : dy > -1 ? CHALK[1] : CHALK[3];
      q.put(x + xx, y + yy, c);
    }
  if (ichor) q.put(x, y - 2, ROSE[3]);
}

function husk(p, t) {
  const f = clamp(fr(t, 10), 0, 7);
  const q = pen(p, 24, 24, 12, 12);
  if (f >= 6) {
    const twitch = f === 7;
    half(q, -1, -4, 8, 0, true);
    half(q, 1, 4 + (twitch ? 1 : 0), twitch ? 7 : 8, twitch ? 2 : 0, false);
    q.put(0, 8, ROSE[1]);
    q.put(-1, 8, ROSE[0]);
    return;
  }
  const B = blob(7.2, 8, 0.7, 0.45);
  // It dies with its breath held: frame 0 is still the live star, a crust of chalk creeping in 1 px from its rim; frame
  // 1 half gone to chalk, 2 px in; from 2 it is all chalk.
  const live = f === 0 ? 1 : f === 1 ? 0.45 : 0;
  const crust = f === 0 ? 1 : f === 1 ? 2 : 99;
  const pal = live ? BONE.map((c, i) => mix(CHALK[i], c, live)) : CHALK;
  const gap = f === 4 ? 1 : f === 5 ? 2 : 0;
  roots(q, 1, 0, 0.6 + 0.1 * f, f >= 1);
  spurs(q, 1, true, 0, f === 0 ? BONE : pal, gap);
  if (f === 0) q.glow(0, 0, 9, KIT, 0.15);
  // Drawn as two halves pushed apart along the main crack once it opens.
  for (let y = -12; y < 12; y++)
    for (let x = -12; x < 12; x++) {
      const side = x < 0 ? -1 : 1;
      const X = x - side * gap;
      if (gap && abs(x + 0.5) <= gap) continue;
      if (B.rim(X, y)) {
        q.put(x, y, INK);
        continue;
      }
      if (!B.inside(X, y)) continue;
      const l = B.lit(X, y);
      let near = false;
      for (let r = 1; r <= crust && !near && crust < 99; r++) near = !B.inside(X - r, y) || !B.inside(X + r, y) || !B.inside(X, y - r) || !B.inside(X, y + r);
      const c = l > 0.72 ? pal[3] : l > 0.32 ? pal[2] : l > -0.05 ? pal[1] : pal[0];
      q.put(x, y, near ? (l > 0.2 ? CHALK[4] : CHALK[2]) : f === 0 && B.edge(X, y) && l > 0.05 ? KIT : c);
    }
  // The eye: still open and wet at first, clouding over as the chalk reaches it.
  eye({ put: (x, y, c, a) => q.put(x + (x < 0 ? -gap : gap), y, c, a), lt() {} }, 1, f === 0 ? 1 : 0.8, 0, 0, 0, f === 0 ? 0 : f === 1 ? 0.55 : 1, f === 0 ? 0 : -1);
  // Hairline fractures spreading from the crown.
  const cracks = [
    [[0, -8], [0, -6], [-1, -4], [0, -2], [0, 1], [1, 3], [0, 6], [0, 8]],
    [[-5, -5], [-3, -4], [-3, -2]],
    [[4, -6], [3, -4], [4, -3]],
    [[-6, 2], [-4, 3], [-4, 5]],
    [[5, 3], [3, 5]],
  ];
  const shown = f < 2 ? 0 : f === 2 ? 2 : 5;
  for (let i = 0; i < shown; i++) {
    const c = cracks[i];
    for (let k = 1; k < c.length; k++) {
      const [x0, y0] = c[k - 1], [x1, y1] = c[k];
      q.line(x0 + (x0 < 0 ? -gap : gap), y0, x1 + (x1 < 0 ? -gap : gap), y1, INK);
    }
  }
  // A last bead of ichor at the crack.
  if (f >= 4) {
    q.put(0, 6, ROSE[3]);
    q.put(0, 7, ROSE[2]);
    if (f === 5) {
      q.put(0, 9, ROSE[3]);
      q.put(-1, 10, ROSE[1]);
    }
  }
}

// ── Starspit ──────────────────────────────────────────────────────────────────────────────────────────────────

function stain(p, t) {
  const f = clamp(fr(t, 6), 0, 5);
  const q = pen(p, 32, 20, 16, 16);
  const rx = [10, 13, 13.5, 14, 14, 14][f], ry = [2.8, 3.3, 3.4, 3.5, 3.5, 3.5][f];
  const dry = f === 5;
  for (let y = -4; y <= 3; y++)
    for (let x = -16; x < 16; x++) {
      const d = ((x + 0.5) / rx) ** 2 + ((y + 0.5) / ry) ** 2;
      const wob = 0.12 * sin(x * 1.3 + f * 0.4);
      if (d > 1 + wob) continue;
      const rim = d > 0.62 + wob;
      // Spent: a dull, sunk splat of old ichor with grey membrane edges; only its middle is still wet.
      let c;
      if (dry) c = rim ? (d > 0.85 ? CHALK[1] : CHALK[2]) : ROSE[0];
      else c = rim ? (d > 0.82 ? MEM[1] : MEM[2]) : sin(x * 0.6 + y) > 0.6 ? VIOLET[1] : d < 0.12 && f < 4 ? ROSE[2] : ROSE[1];
      q.put(x, y, c, dry && !rim ? 0.55 : 0.92);
    }
  if (!dry) {
    // A dull wet gloss, and a few grey droplets flung round it.
    if (f < 3) q.put(-5, -1, ROSE[2], 0.8);
    const spread = f === 0 ? 11 : 15;
    for (const [s, dy] of [[-1, 0], [1, 1], [1, -1]]) q.put(s * spread, dy, MEM[2]);
  }
  // The two halves of the husk lying flat in it, sinking, then crumbling.
  const sink = [0, 0, 1, 1, 1, 1][f];
  if (f < 5) {
    half(q, -1, -5, 1 + sink, 0, false, 2.6);
    half(q, 1, 5, 1 + sink, 0, false, 2.6);
  } else {
    for (const [x, y] of [[-6, 0], [-4, -1], [-3, 0], [4, 0], [5, -1], [7, 0], [1, 1]]) {
      q.put(x, y, CHALK[3]);
      q.put(x + 1, y, CHALK[1]);
    }
  }
  // Steam: two thin wisps off it, curling up.
  if (f >= 2 && f <= 4) {
    for (const [x0, ph] of [[-2, 0], [6, 1.8]]) {
      const rise = (f - 2) * 3;
      for (let k = 0; k < 10; k++) {
        const y = -3 - k - rise;
        if (y < -15) continue;
        const x = x0 + sin(k * 0.6 + ph + f) * (1 + k * 0.2);
        q.put(x, y, k < 4 ? MEM[4] : MEM[3], (0.4 - k * 0.035) * (f === 4 ? 0.7 : 1));
      }
    }
  }
}

export const ANIMS = [
  { id: 'sorenna.star', size: [24, 24], origin: [12, 12], fps: 10, frames: 8, draw: star },
  { id: 'sorenna.hilum', size: [48, 64], origin: [24, 62], fps: 10, frames: 6, draw: hilum },
  { id: 'sorenna.strand', size: [128, 16], origin: [0, 8], fps: 10, frames: 10, draw: strand },
  { id: 'sorenna.band', size: [128, 20], origin: [127, 10], fps: 12, frames: 9, draw: bandTile },
  { id: 'sorenna.span', size: [128, 20], origin: [64, 10], fps: 12, frames: 2, draw: spanTile },
  { id: 'sorenna.breath', size: [96, 64], origin: [48, 56], fps: 16, frames: 8, seed: 16, create: breath },
  { id: 'sorenna.gasp', size: [96, 64], origin: [48, 56], fps: 12, frames: 6, draw: gasp },
  { id: 'sorenna.husk', size: [24, 24], origin: [12, 12], fps: 10, frames: 8, draw: husk },
  { id: 'sorenna.stain', size: [32, 20], origin: [16, 16], fps: 6, frames: 6, draw: stain },
];
