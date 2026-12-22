// The Lord of Flies' bane (T-165): The way you would catch a fly. Drawn from scratch on PixelFX core, frame by frame:
// his people pour down out of the dark and pack themselves into a hand of flies hanging palm down on an arm of flies,
// wings glinting and a red eye in every head; under it his amber spit wets the sand and the fingertips of a second hand
// wriggle up through it, and a thread of flies hangs where the two will meet. The hand above comes down, the hand below
// comes up out of the sand full of flies, they clap shut in a white seam, and the fist jerks up dripping and bursts into
// a cloud of flies, spit and dead flies raining onto a sticky smear. (Over the spot he catches twice, fly.ts hangs a
// second, mirrored fly.lid dim behind the first; the first fist goes back up into it and the last two fly.gather frames
// pack it into a hand again, so the second clap needs no frames of its own.) The palette is his kit's amber over the Pit's black,
// his wings' grey-green, his red eyes and his yellow pus.
import { Rng, Particles, Lights, P, clamp, ease, hex, rand, noise2, TAU } from '../../../pixelfx/src/core/index.js';

const { sin, cos, abs, max, min, floor, round, sqrt, PI, hypot } = Math;

// ── Colours ──
const INK = hex('#08070b');
const D1 = hex('#1c1a22');
const D2 = hex('#3d3941');
const MUD = hex('#7a6a4a');
const AMB = hex('#ffb03a');
const AMBD = hex('#b8641c');
const AMBK = hex('#5a3010');
const HOT = hex('#fff0b0');
const WHITE = hex('#ffffff');
const EYE = hex('#e0503c');
const EYEL = hex('#ff9a6a');
const WING = hex('#7a9595');
const WINGL = hex('#c4dcd0');
const PUS = ['#42431c', '#757a33', '#aab055', '#d9dc8c', '#fbfbd2'].map(hex);
const BILE = hex('#2a1a0c');
const BILE2 = hex('#46301a');
const HAZE = hex('#4a4226');

// ── Small tools ──
/** The local box of a canvas: [left, top, right, bottom), from its size and origin. */
const boxOf = (size, origin) => [-origin[0], -origin[1], size[0] - origin[0], size[1] - origin[1]];
/** Glow kept inside box b: its radius cut to what fits round (x, y). */
function glowIn(p, b, x, y, r, c, k) {
  const R = min(r, x - b[0] - 0.6, b[2] - x - 0.6, y - b[1] - 0.6, b[3] - y - 0.6);
  if (R >= 1.5 && k > 0) p.glow(x, y, R, c, k);
}
/** Runs fn with nothing it paints landing outside box b (for what flies where it will). */
function clipped(p, b, fn) {
  const { put, add, blendPx } = p;
  const x0 = round(p.tx) + b[0], y0 = round(p.ty) + b[1], x1 = round(p.tx) + b[2], y1 = round(p.ty) + b[3];
  const ok = (sx, sy) => sx >= x0 && sx < x1 && sy >= y0 && sy < y1;
  p.put = (sx, sy, c, a) => ok(sx, sy) && put.call(p, sx, sy, c, a);
  p.add = (sx, sy, c, k) => ok(sx, sy) && add.call(p, sx, sy, c, k);
  p.blendPx = (sx, sy, c, a) => ok(sx, sy) && blendPx.call(p, sx, sy, c, a);
  try {
    fn();
  } finally {
    delete p.put;
    delete p.add;
    delete p.blendPx;
  }
}
/** A mask of whole local pixels over [x0, x1) x [y0, y1): inside(x, y) asked at each pixel's centre. */
function maskOf(x0, y0, x1, y1, inside) {
  const w = x1 - x0, h = y1 - y0, data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = inside(x0 + x + 0.5, y0 + y + 0.5) ? 1 : 0;
  const at = (x, y) => {
    x -= x0;
    y -= y0;
    return x >= 0 && y >= 0 && x < w && y < h && data[y * w + x] === 1;
  };
  return { x0, y0, x1, y1, at };
}

/**
 * The flesh of his people: a mass of packed, crawling flies. A dark, wet seethe of bodies with a glint of pus here and
 * there, and in every cell of 5 x 5 a fly big enough to see: a pair of wings over a head (a pair of red eyes, often) over
 * a body. The flies keep their places and twitch a pixel each frame, their wings flickering. `ph` the frame of the
 * seethe, `warm` how far this pixel is lit by the amber of the catch (0 to 1).
 */
function flesh(x, y, ph, warm) {
  const n = noise2(x * 0.45 + ph * 0.9, y * 0.5 - ph * 0.6, 7);
  let c = n < 0.32 ? INK : n < 0.58 ? D1 : n < 0.8 ? (warm > 0.55 ? AMBK : D2) : n < 0.9 ? (warm > 0.55 ? MUD : D2) : PUS[1];
  const cx = floor(x / 5), cy = floor(y / 5);
  const r = rand(cx, cy, 11);
  if (r < 0.82) {
    const jx = [0, 1, 0, -1][(ph + cx * 3 + cy) & 3], jy = [0, 0, 1, -1][(ph * 3 + cx + cy * 2) & 3];
    const fx = cx * 5 + 1 + floor(rand(cx, cy, 12) * 2) + jx, fy = cy * 5 + 2 + jy;
    const dx = x - fx, dy = y - fy;
    if (dx >= 0 && dx < 2) {
      if (dy === -1) c = dx === (ph + cx + cy) % 2 ? WINGL : WING;
      else if (dy === 0) c = r < 0.4 ? EYE : dx ? D1 : INK;
      else if (dy === 1) c = dx ? INK : warm > 0.55 ? AMBK : INK;
    }
  }
  return c;
}

/**
 * Paints a mask as a body of flies: a line round it (`line(x, y)`, ink unless told), a rim inside the line (rim(nx, ny)
 * gives its colour from the way it faces: nx, ny point out of the body), packed flies within. Rows at or under `ground`
 * get no line. `crawl`: the share of the line where a fly crawls out over it, so the edge never holds still.
 */
function swarmBody(p, m, ph, rim, warmAt, ground = 1, opt = {}) {
  const { at } = m;
  const line = opt.line ?? (() => INK);
  const crawl = opt.crawl ?? 0;
  const out = [];
  for (let y = m.y0 - 1; y <= m.y1; y++)
    for (let x = m.x0 - 1; x <= m.x1; x++) {
      if (at(x, y)) continue;
      if (y >= ground) continue;
      if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) {
        p.px(x, y, line(x, y));
        if (crawl && y < ground - 2 && rand(x, y, ph, 21) < crawl && !(opt.sides && !at(x - 1, y) && !at(x + 1, y))) out.push([x, y, at(x - 1, y) ? 1 : at(x + 1, y) ? -1 : 0, at(x, y + 1) ? -1 : 0]);
      }
    }
  for (let y = m.y0; y < m.y1; y++)
    for (let x = m.x0; x < m.x1; x++) {
      if (!at(x, y)) continue;
      const nx = (at(x + 1, y) ? 0 : 1) - (at(x - 1, y) ? 0 : 1);
      const ny = (at(x, y + 1) || y >= ground - 1 ? 0 : 1) - (at(x, y - 1) ? 0 : 1);
      let c = 0;
      if (nx || ny) c = rim(nx, ny, x, y, 1);
      else {
        // One pixel further in: a second, softer rim on the side that faces the catch.
        const nx2 = (at(x + 2, y) ? 0 : 1) - (at(x - 2, y) ? 0 : 1);
        if (nx2) c = rim(nx2, 0, x, y, 2);
      }
      p.px(x, y, c || flesh(x, y, ph, warmAt(x, y)));
    }
  // Flies crawling out over the edge: a body of two and a wing, a step out from the line.
  for (const [x, y, ox, oy] of out) {
    const bx = x + ox, by = y + oy;
    const put = (px, py, c) => !at(px, py) && p.px(px, py, c);
    put(bx, by, INK);
    put(bx + (ox < 0 ? -1 : 1), by, rand(x, y, ph, 22) < 0.35 ? EYE : D1);
    put(bx + ((x + y + ph) % 2 ? 1 : 0) * (ox < 0 ? -1 : 1), by - 1, (x + ph) % 2 ? WINGL : WING);
  }
}

// ── The hand above (palm down, its fingers reaching +x; mirrored for the other way), hung from an arm of flies ──
/** The hand's box (fly.ts LID_W x LID_H): its lowest edge at y = 0, its back 12 px up; the arm goes up and back from it. */
const LID = { w: 48, h: 12, arm: 34 };
function lidInside(x, y, ph) {
  const h = -y;
  if (h < -0.5) return false;
  if (h < LID.h + 0.5) {
    if (abs(x) > LID.w / 2) return false;
    // The back of the hand, domed, the knuckles bumping along its front half.
    const top = LID.h - 4.5 * (x / 24) ** 2 + (x > 2 ? 0.6 * sin(x * 0.95 + ph * 1.5708) : 0);
    if (h > top) return false;
    // Four fingers curled down at the front, each to the lowest edge, apart below their knuckles, round at the tips.
    if (x > 5) {
      const fx = (x - 5) % 4.75;
      if (fx > 3.8 && h < 6.5) return false;
      if (h < 1.3 && (fx < 0.8 || fx > 3)) return false;
      return true;
    }
    // The thumb at the back, hanging apart from the heel of the palm.
    if (x < -14.5) return !(h < 1.3 && x < -22.5);
    if (x < -12.5) return h > 7;
    // Under the palm, between them: a hollow.
    return h >= 3.2 * sin(PI * clamp((x + 12.5) / 17.5));
  }
  // The arm of flies it hangs from, going up and back into the dark, fraying into loose flies as it goes.
  const k = (h - LID.h) / LID.arm;
  if (k > 1) return false;
  const ax = -5 - 7 * k + 0.9 * sin(h * 0.45 + ph * 1.5708);
  const half = 6.5 - 2.5 * k;
  if (abs(x - ax) > half) return false;
  return k < 0.5 || rand(floor(x / 2), floor((y - ph * 2) / 2), 31) > (k - 0.5) * 2.2;
}

/** Faint amber ring a pixel outside a mask's line: the halo of what is live. */
function halo(p, m, x0, y0, x1, y1, c, k) {
  const near = (x, y) => !m.at(x, y) && (m.at(x - 1, y) || m.at(x + 1, y) || m.at(x, y - 1) || m.at(x, y + 1));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++)
      if (!m.at(x, y) && !near(x, y) && (near(x - 1, y) || near(x + 1, y) || near(x, y - 1) || near(x, y + 1))) p.blend(x, y, c, k);
}

/** Flies that will not settle, buzzing round a body: n of them on an ellipse about (cx, cy). */
function buzz(p, m, ph, n, cx, cy, rx, ry, lit, lo = -99, hi = 99) {
  for (let i = 0; i < n; i++) {
    const a = rand(i, 3) * TAU, r1 = rx + rand(i, 4) * 3, r2 = ry + rand(i, 5) * 3;
    const x = round(cx + cos(a) * r1 + 2 * sin(ph * 1.5708 + i * 2.1)), y = round(cy + sin(a) * r2 + 1.5 * cos(ph * 1.5708 * (1 + (i % 2)) + i));
    if (m.at(x, y) || m.at(x + 1, y) || m.at(x, y + 1) || m.at(x + 1, y + 1) || y < lo || y > hi) continue;
    p.px(x, y, INK);
    p.px(x + 1, y, i % 3 ? D1 : EYE);
    p.px(x, y + 1, INK);
    p.px(x + 1, y + 1, INK);
    p.px(x + (i % 2), y - 1, lit ? HOT : WINGL);
  }
}

/**
 * The hand above. mode 0: waiting, its catch to come (amber only on the palm, which faces down at you; the back his
 * wings' grey-green). 2: live, coming down: a hot line all round it and an amber halo, so the hand that falls now never
 * looks like the ones that wait.
 */
function lid(p, b, ph, mode) {
  const live = mode === 2;
  const m = maskOf(-25, -LID.h - LID.arm - 1, 26, 1, (x, y) => lidInside(x, y, ph));
  // The amber the palm throws down, toward what it will catch.
  glowIn(p, b, 0, 2, live ? 20 : 14, AMB, live ? 0.4 : 0.16);
  if (live) halo(p, m, -27, -LID.h - 4, 27, 3, AMB, 0.55);
  clipped(p, b, () =>
    swarmBody(
      p, m, ph,
      (nx, ny, x, y, ring) => {
        if (ring === 2) return 0;
        // The palm, underneath: his amber, white-hot when it comes down.
        if (ny > 0) return live ? (x % 3 === ph % 3 ? WHITE : HOT) : (x + ph) % 4 ? AMB : AMBD;
        // Wet fingertips at the front, pus glistening.
        if (nx > 0 && y > -8) return (x + y + ph) % 3 ? PUS[2] : PUS[3];
        if (ny < 0) return y > -LID.h - 1 ? ((x + ph) % 3 ? WING : WINGL) : D2;
        if (nx < 0) return live ? AMBD : (y + ph) % 4 ? D2 : WING;
        return D2;
      },
      (x, y) => clamp((y + 5) / 5),
      99,
      live ? { line: (x, y) => ((x + y + ph) % 3 ? HOT : WHITE), crawl: 0.12 } : { crawl: 0.22 },
    ),
  );
  // Knuckles along the back, lit grey-green.
  for (const kx of [4, 9, 14, 19]) {
    const y = -round(LID.h - 2.6 * (kx / 24) ** 2) - 1;
    if (m.at(kx, y + 1)) p.px(kx, y + 1, WINGL), p.px(kx + 1, y + 1, WING);
  }
  // Spit hanging off the fingertips and the heel, a fat bead at the end.
  const dl = [1, 2, 3, 2][ph];
  for (const [dx, k] of [[17, 0], [21, 1], [-20, 2]]) {
    const n = 1 + ((dl + k) % 3);
    for (let j = 0; j < n; j++) p.px(dx, j + 1, j === n - 1 ? PUS[4] : PUS[2]);
  }
  buzz(p, m, ph, 7, 0, -8, 24, 9, live, -LID.h - LID.arm, 4);
}

/** The swarm pouring down out of the dark and packing into the hand above, t 0 to 0.42 s. */
function gather(p, b, t) {
  const top = -LID.h - LID.arm;
  const m0 = maskOf(-25, top - 1, 26, 1, (x, y) => lidInside(x, y, 0));
  // The arm packs first, from the top down, then the hand.
  const due = (x, y) => 0.03 + 0.22 * clamp((y - top) / -top) + 0.15 * rand(floor(x / 3), floor(y / 2), 5);
  const here = maskOf(-25, top - 1, 26, 1, (x, y) => m0.at(floor(x), floor(y)) && t >= due(floor(x), floor(y)));
  const k = clamp((t - 0.12) / 0.3);
  glowIn(p, b, 0, 2, 8 + 6 * k, AMB, 0.06 + 0.1 * k);
  swarmBody(
    p, here, floor(t * 12) % 4,
    (nx, ny, x, y, ring) => {
      if (k < 0.45 || ring === 2) return 0;
      if (ny > 0) return AMB;
      if (ny < 0 || nx) return AMBK;
      return 0;
    },
    (x, y) => clamp((y + 5) / 5) * k,
    99,
  );
  // Those still coming: down out of the dark, each to its own place in the hand, weaving.
  clipped(p, b, () => {
    for (let cy = floor(top / 2); cy < 1; cy++)
      for (let cx = -8; cx < 9; cx++) {
        const x = cx * 3 + 1, y = cy * 2;
        if (!m0.at(x, y)) continue;
        const left = due(x, y) - t;
        if (left <= 0 || left > 0.26) continue;
        const a = -PI / 2 + (rand(cx, cy, 8) - 0.5) * 2.2;
        const d = 5 + 70 * left;
        const wob = 3 * sin(left * 40 + cx * 2 + cy);
        const fx = x + cos(a) * d - sin(a) * wob, fy = y + sin(a) * d + cos(a) * wob;
        p.px(fx, fy, INK);
        p.px(fx + 1, fy, D1);
        p.px(fx, fy - 1, rand(cx, cy, 9) < 0.3 ? AMB : WINGL);
        p.dot(fx - cos(a) * 2, fy - sin(a) * 2, AMBD, 0.5);
      }
  });
}

// ── The hand below (palm up, its fingers curled up at the front, +x), coming up out of the sand full of flies ──
/** Its box (fly.ts CUP_W x MEET): 44 wide, its rim 24 px over the sand when it has risen all the way. */
const CUP = { w: 44, h: 24 };
function cupInside(x, y, ph) {
  const h = -y;
  if (h < -0.5 || h > CUP.h + 0.5) return false;
  // Its sides lean in a little toward the rim.
  const half = CUP.w / 2 - (h > 17 ? (h - 17) * 0.55 : 0);
  if (abs(x) > half) return false;
  // Four fingers curled up at the front, apart at their tips, round at the ends.
  if (x > 4) {
    const fx = (x - 4) % 4.6;
    const tip = CUP.h - (x > 15 ? (x - 15) * 0.4 : 0);
    if (h > tip) return false;
    if (fx > 3.7 && h > CUP.h - 7) return false;
    return !(h > tip - 1.3 && (fx < 0.7 || fx > 3));
  }
  // The thumb at the back, standing apart from the palm, leaning in.
  if (x < -11.5) {
    const tip = CUP.h - 1 - (x < -16 ? (-16 - x) * 0.6 : 0);
    if (h > tip) return false;
    if (x > -13 && h > 13) return false;
    return !(h > tip - 1.3 && (x < -20 || x > -13.6));
  }
  // His people heaped in the palm between, crawling.
  return h <= CUP.h - 4.5 + 1.8 * noise2(x * 0.45 + ph * 0.7, 2, 3);
}
/**
 * The hand below, risen `rise` px of its 24 (the rest still under the sand), at seethe ph. It is always live when it
 * shows: a hot line all round what is above the sand, sand and flies thrown off its edges as it comes up.
 */
function cup(p, b, rise, ph) {
  const s = CUP.h - rise;
  const m = maskOf(-23, -CUP.h - 1, 24, 0, (x, y) => y < 0 && cupInside(x, y - s, ph));
  glowIn(p, b, 0, -rise, 12 + rise / 3, AMB, 0.3);
  halo(p, m, -25, -CUP.h - 3, 25, -1, AMB, 0.5);
  clipped(p, b, () =>
    swarmBody(
      p, m, ph,
      (nx, ny, x, y, ring) => {
        if (ring === 2) return 0;
        // The palm's catch, open to the sky: his amber, hot; the fingertips over it wet with pus.
        if (ny < 0) return x > 5 || x < -12 ? ((x + ph) % 3 ? PUS[2] : PUS[3]) : (x + ph) % 3 ? HOT : AMB;
        if (nx > 0) return (y + ph) % 4 ? WING : WINGL;
        if (nx < 0) return (y + ph) % 4 ? D2 : WING;
        return D2;
      },
      (x, y) => clamp((y + s + CUP.h - 3) / -6 + 1),
      0,
      { line: (x, y) => ((x + y + ph) % 3 ? HOT : WHITE), crawl: 0.15 },
    ),
  );
  // Sand and flies thrown off its edges as it breaks the surface.
  if (rise < CUP.h)
    for (let i = 0; i < 10; i++) {
      const sd = i % 2 ? 1 : -1;
      const x = sd * (21 + floor(rand(i, rise, 3) * 6)), y = -1 - floor(rand(i, rise, 4) * (4 + rise / 3));
      if (rand(i, rise, 5) < 0.4) p.px(x, y, INK), p.px(x, y - 1, (i + ph) % 2 ? WINGL : WING);
      else p.px(x, y, rand(i, 6) < 0.5 ? MUD : D2), p.px(x + sd, y + 1, D1);
    }
  buzz(p, m, ph, 5, 0, -rise - 4, 18, 4, true, -CUP.h - 6, -1);
}

// ── The sand under the hand above: a smear of his amber spit, as wide as the hand below, its fingertips wriggling up ──
function mark(p, b, ph) {
  const W = CUP.w / 2;
  for (let x = -W; x < W; x++) {
    // Its lip above the sand, its wet body on it, a dark rim under; blotched, and a gloss sliding across it.
    const n = noise2((x + 30) * 0.18, 3, 5);
    const thick = n > 0.55 ? 1 : 0;
    const slide = (x + 40 + ph * 3) % 12;
    p.px(x, -2 - thick, INK);
    if (thick) p.px(x, -2, AMBK);
    p.px(x, -1, n > 0.45 ? AMB : AMBD);
    p.px(x, 0, slide < 2 && n > 0.3 ? HOT : AMB);
    p.px(x, 1, noise2((x + 30) * 0.3, 7, 5) < 0.4 ? AMBD : AMB);
    p.px(x, 2, AMBD);
    p.px(x, 3, n < 0.4 ? AMBK : BILE2);
    p.px(x, 4, INK);
    if ((x + W) % 6 === 0) glowIn(p, b, x + 0.5, 0.5, 3.5, AMB, 0.1);
  }
  // Its ends: a bead of spit standing up at each, so its width is plain.
  for (const ex of [-W - 1, W]) {
    p.px(ex, 1, INK);
    p.px(ex, 0, AMBD);
    p.px(ex, -1, HOT);
    p.px(ex, -2, PUS[3]);
    p.px(ex, -3, INK);
  }
  // The fingertips of the hand below wriggling up through it: the thumb at the back, four fingers at the front.
  for (const [fx, k] of [[-18, 0], [6, 1], [10, 2], [14, 3], [18, 0]]) {
    const up = 2 + ((ph + k) % 3);
    const lean = (ph + k) % 2;
    for (let j = 0; j < up; j++) {
      const x = fx + (j > 1 ? lean : 0);
      p.px(x - 1, -2 - j, INK);
      p.px(x, -2 - j, j === up - 1 ? PUS[3] : D2);
      p.px(x + 1, -2 - j, j === up - 1 ? PUS[2] : D1);
      p.px(x + 2, -2 - j, INK);
    }
    p.px(fx + (up > 2 ? lean : 0), -2 - up, INK);
    p.px(fx + 1 + (up > 2 ? lean : 0), -2 - up, INK);
  }
  // Flies crawling over it.
  for (let i = 0; i < 4; i++) {
    const x = ((i * 11 + 5 + ph * 3) % (2 * W - 4)) - W + 1;
    p.px(x, -4, INK);
    p.px(x, -3, INK);
    p.px(x + 1, -3, INK);
    p.px(x + 2, -3, D1);
    p.px(x + 1, -5, (i + ph) % 2 ? WINGL : WING);
    p.px(x, -4, i % 3 ? INK : EYE);
  }
}

// ── Where the hands will meet: a thread of flies hanging across the air at that height, drool down to the sand at its ends ──
function seam(p, b, ph) {
  const W = CUP.w / 2;
  for (let x = -W - 1; x <= W; x++) {
    const w = round(0.7 * sin(x * 0.42 + ph * 1.5708));
    const lit = (x + 40 + ph * 3) % 8 < 2;
    p.px(x, w - 2, INK);
    p.px(x, w - 1, AMBD);
    p.px(x, w, lit ? WHITE : HOT);
    p.px(x, w + 1, AMBD);
    p.px(x, w + 2, INK);
    if ((x * 7 + ph * 5 + 77) % 11 === 0) p.px(x, w - 3, INK), p.px(x + ((x + ph) % 2 ? 1 : -1), w - 4, WINGL);
  }
  glowIn(p, b, 0, 0, 10, AMB, 0.25);
  // Drool running down from its ends to the sand: the edges of what will close.
  for (const ex of [-W - 1, W]) {
    for (let y = 3; y < 24; y++) {
      const drip = (y + ph * 3) % 6;
      if (drip === 5) continue;
      p.dot(ex, y, drip < 2 ? PUS[3] : PUS[1], drip < 2 ? 0.9 : 0.6);
    }
  }
  // A bead of spit running along it.
  const bx = ((ph * 11 + 3) % (2 * W)) - W;
  p.px(bx, -1, PUS[4]);
  p.px(bx + 1, -1, PUS[3]);
}

// ── The shut fist: two hands clasped, four finger ends over the top, thumbs pressed up the front, flies squeezing out ──
/** The fist's four finger ends over the top: their middles (px from the fist's middle) and the dome they sit on. */
const KNUCKLES = [-9.5, -3.2, 3.1, 9.4];
/** The height of the knuckle row's middle at x: nearly flat, the outer two a little lower. */
const domeOf = (x) => 36.6 + 1.2 * sqrt(max(0, 1 - (x / 14) ** 2));
function fistInside(x, y, ph) {
  const h = -y;
  if (h < -0.5 || h > 44) return false;
  const sx = x - [0, 1, 0, -1][ph];
  // A wrist at the bottom, the swell of the clasped palms, a dome cut down between the finger ends.
  let half;
  if (h < 6) half = 9 + 0.4 * h;
  else if (h < 10) half = 11.4 + 2.4 * ((h - 6) / 4);
  else if (h < 33) half = 13.8 + 0.8 * sin(PI * clamp((h - 10) / 23));
  else half = 13.8 - 1.6 * clamp((h - 33) / 3);
  if (abs(sx) < half && h < 36) return true;
  // The four finger ends, notched apart.
  for (const kx of KNUCKLES) if (hypot(sx - kx, h - domeOf(kx)) < 3.2) return true;
  return false;
}
function fist(p, b, ph) {
  const m = maskOf(-17, -46, 18, 1, (x, y) => fistInside(x, y, ph));
  const off = [0, 1, 0, -1][ph];
  glowIn(p, b, off, -20, 24, AMB, 0.16);
  clipped(p, b, () =>
    swarmBody(
      p, m, ph,
      (nx, ny, x, y, ring) => {
        if (ring === 2) return 0;
        // The finger ends lit grey-green on top, wet with pus here and there; the sides his wings' grey-green, spit running.
        if (ny < 0) return (x * 3 + ph) % 5 === 0 ? PUS[3] : (x + ph) % 3 ? WING : WINGL;
        if (nx) return -y < 8 ? D2 : (y + ph) % 6 === 0 ? AMBD : x * nx > 0 ? D2 : WING;
        return D2;
      },
      (x) => clamp(1 - abs(x - off) / 5) * 0.7,
      99,
      { crawl: 0.22, sides: true },
    ),
  );
  // The gaps between the finger ends running down the front, each lit on one side.
  for (let k = 0; k < 3; k++) {
    const gx = off + round((KNUCKLES[k] + KNUCKLES[k + 1]) / 2);
    const top = round(domeOf(gx - off));
    for (let h = top; h > top - 8; h--) {
      if (!m.at(gx, -h) || !m.at(gx + 1, -h)) continue;
      p.px(gx, -h, INK);
      p.px(gx + 1, -h, h > top - 3 ? WING : D2);
    }
  }
  // The fingers of the far hand wrapped round the sides: knuckle creases slanting down, lit along their tops.
  for (const k of [0, 1, 2])
    for (let ax = 6; ax <= 13; ax++)
      for (const sd of [-1, 1]) {
        const x = off + sd * ax, y = -round(14 + k * 6 - (ax - 5) * 0.5);
        if (!m.at(x, y) || !m.at(x, y - 1) || !m.at(x, y + 1)) continue;
        p.px(x, y, INK);
        p.px(x, y - 1, ax > 11 ? WINGL : ax > 8 ? WING : D2);
      }
  // The thumbs, standing proud up the front, pressed together over the seam, a wet nail on each.
  for (const sd of [-1, 1])
    for (let h = 9; h <= 20; h++) {
      const tip = h >= 19;
      p.px(off + sd * 4, -h, INK);
      p.px(off + sd * 3, -h, tip ? INK : h >= 17 ? PUS[2] : h > 13 ? D2 : D1);
      p.px(off + sd * 2, -h, h === 20 ? INK : h >= 17 ? PUS[3] : h > 11 ? WING : D2);
      p.px(off + sd * 1, -h, h === 20 ? INK : h >= 18 ? PUS[1] : D1);
    }
  // The seam between the palms over the thumbs: a dark crack, amber and pus leaking through it.
  for (let h = 21; h < 35; h++) {
    const x = off + round(0.6 * sin(h * 0.5 + ph));
    p.px(x, -h, (h + ph) % 4 === 0 ? AMB : (h + ph * 2) % 7 === 0 ? PUS[3] : INK);
  }
  for (let h = 3; h < 9; h++) p.px(off, -h, (h + ph) % 2 ? AMB : INK);
  // Flies squeezing out between the fingers: out of the notches on top and the creases at the sides, a step further each frame.
  const holes = [
    [KNUCKLES[0] / 2 + KNUCKLES[1] / 2, 0, -1],
    [KNUCKLES[1] / 2 + KNUCKLES[2] / 2, 0, -1],
    [KNUCKLES[2] / 2 + KNUCKLES[3] / 2, 0, -1],
    [-14.5, 20, 0],
    [14.5, 25, 0],
  ];
  for (let i = 0; i < holes.length; i++) {
    if ((i + ph) % 5 === 4) continue;
    const [hx, hh, up] = holes[i];
    const s = (ph + i * 2) % 3;
    const x = round(off + hx + (up ? 0 : Math.sign(hx) * (1 + s))), y = up ? -round(domeOf(hx) - 1 + s) : -hh - (s > 1 ? 1 : 0);
    p.px(x, y, INK);
    p.px(x + 1, y, (i + ph) % 2 ? EYE : D1);
    p.px(x, y + 1, INK);
    p.px(x + 1, y + 1, INK);
    p.px(x + ((i + ph) % 2), y - 1, WINGL);
    p.px(x + 1 - ((i + ph) % 2), y - 1, WING);
  }
  // Yellow spit dripping off the wrist.
  for (const [dx, n0] of [[-7, 2], [-2, 4], [4, 3], [8, 1]]) {
    const n = n0 + ((ph + dx) & 3);
    for (let i = 0; i < n; i++) p.px(off + dx, i, i === n - 1 ? PUS[3] : PUS[2]);
    if (n > 3) p.px(off + dx, n + 1, PUS[4]);
  }
}

// ── What sticks to the sand after: a glossy smear of pus and bile, the dead lying on their backs, twitching ──
function smear(p, b, t) {
  const f = round(t * 3);
  const dry = clamp(f / 5);
  const RX = 27;
  for (let x = -RX - 1; x <= RX + 1; x++) {
    const q = abs(x + 0.5) / RX;
    if (q > 1) continue;
    // Thick and wet in the middle, thinning to a single wet line at the ends.
    const top = -round((1 - q * q) * 2.4 + noise2(x * 0.3, 1, 4) * 1.2);
    const bot = round((1 - q * q) * 3.2 + noise2(x * 0.25, 5, 4) * 1.4);
    for (let y = top; y <= bot; y++) {
      let c;
      if (y === top) c = q > 0.8 ? PUS[2] : noise2(x * 0.5, 9, 2) < 0.55 - dry * 0.3 ? PUS[3] : PUS[2];
      else if (y === bot && bot > top + 1) c = BILE;
      else {
        const n = noise2(x * 0.22, y * 0.5, 3);
        c = n < 0.3 ? BILE2 : n < 0.62 ? (dry > 0.7 ? PUS[1] : PUS[2]) : n < 0.8 ? PUS[1] : AMBD;
      }
      p.px(x, y, c);
    }
    // Drips hanging off the ends and the belly of it.
    if (q > 0.55 && rand(x, 31) < 0.3) {
      const L = 1 + floor(rand(x, 32) * 2) + (dry < 0.5 ? 1 : 0);
      for (let j = 1; j <= L; j++) p.px(x, bot + j, j === L ? PUS[3] : PUS[1]);
    }
  }
  // Gloss on fresh spit: a few hot pixels that dry out.
  for (let i = 0; i < 3; i++) {
    if (dry > 0.25 + i * 0.25) continue;
    const x = -14 + i * 13 + floor(rand(i, 2) * 4);
    p.px(x, -1, HOT);
    p.px(x + 1, -1, PUS[4]);
  }
  for (let x = -RX + 3; x <= RX - 3; x += 8) p.glow(x, 0, 4, PUS[2], 0.12 * (1 - dry));
  // The dead: on their backs, red eyes, wings splayed, legs in the air; now and then one kicks.
  for (let i = 0; i < 7; i++) {
    const x = round(-23 + i * 7.3 + (rand(i, 6) - 0.5) * 3), y = round(-1 + rand(i, 7) * 2);
    const kick = rand(i, f, 9) < 0.4;
    p.px(x, y - 1, EYE);
    p.px(x + 1, y - 1, D1);
    p.px(x + 2, y - 1, INK);
    p.px(x, y, INK);
    p.px(x + 1, y, D2);
    p.px(x + 2, y, INK);
    p.px(x - 1, y + (i % 2), WINGL);
    p.px(x + 3, y + ((i + 1) % 2), WINGL);
    p.px(x + 3, y - ((i + 1) % 2), WING);
    // Legs: up and bent, or kicked straight.
    p.px(x + 1, y - 2, INK);
    p.px(kick ? x + 2 : x, y - 3, INK);
    if (kick) p.px(x + 3, y - 4, INK);
    else p.px(x + 2, y - 2, INK);
  }
}

// ── Simulated: the clap, and the burst ──
/** A fly in flight: a dark body, wings that catch the light every other frame, sometimes a red eye. */
function flyDot(p, x, y, i, f, a = 1, big = true) {
  p.dot(x, y, INK, a);
  if (big) p.dot(x + 1, y, (i + f) % 4 ? D1 : EYE, a);
  p.dot(x + ((i + f) % 2), y - 1, (i + f) % 3 ? WING : WINGL, a * 0.8);
}
/** A fat fly, big enough to see: a body of 2 x 2 with a red eye, a wing over it. */
function fatFly(p, x, y, i, f, a = 1) {
  p.dot(x, y, (i + f) % 3 ? EYE : INK, a);
  p.dot(x + 1, y, D1, a);
  p.dot(x, y + 1, INK, a);
  p.dot(x + 1, y + 1, INK, a);
  p.dot(x + ((i + f) % 2), y - 1, WINGL, a * 0.9);
  p.dot(x + 1 - ((i + f) % 2), y - 1, WING, a * 0.7);
}

/** The clap, its pivot where the hands meet (MEET px over the sand, so the sand is at y = 24). */
const CLAP = { size: [112, 60], origin: [56, 34] };
const BURST = { size: [112, 122], origin: [56, 116] };

export const ANIMS = [
  {
    id: 'fly.gather', size: [64, 56], origin: [32, 46], fps: 12, frames: 6, light: 0.6,
    draw(p, t) {
      gather(p, boxOf([64, 56], [32, 46]), t);
    },
  },
  {
    // Frames 0 to 3: the hand above seething, its catch to come. 4 to 7: live, coming down (and the first catch's last moment).
    id: 'fly.lid', size: [64, 56], origin: [32, 46], fps: 12, frames: 8, loop: true, light: 0.6,
    draw(p, t) {
      const f = round(t * 12) % 8;
      lid(p, boxOf([64, 56], [32, 46]), f % 4, f < 4 ? 0 : 2);
    },
  },
  {
    // Frame 2k + s: the hand below risen 6 (k + 1) px out of the sand (fly.ts cupAt), at seethe s.
    id: 'fly.cup', size: [56, 40], origin: [28, 33], fps: 16, frames: 8, light: 0.6,
    draw(p, t) {
      const f = min(7, round(t * 16));
      cup(p, boxOf([56, 40], [28, 33]), 6 * (floor(f / 2) + 1), (f % 2) * 2);
    },
  },
  {
    id: 'fly.mark', size: [60, 12], origin: [30, 6], fps: 8, frames: 4, loop: true, light: 0.5,
    draw(p, t) {
      mark(p, boxOf([60, 12], [30, 6]), round(t * 8) % 4);
    },
  },
  {
    id: 'fly.seam', size: [56, 32], origin: [28, 6], fps: 8, frames: 4, loop: true, light: 0.6,
    draw(p, t) {
      seam(p, boxOf([56, 32], [28, 6]), round(t * 8) % 4);
    },
  },
  {
    id: 'fly.fist', size: [44, 60], origin: [22, 48], fps: 16, frames: 4, loop: true, light: 0.6,
    draw(p, t) {
      fist(p, boxOf([44, 60], [22, 48]), round(t * 16) % 4);
    },
  },
  {
    // The hands meet: a white seam across, spit and flies squeezed out of it sideways, over the sand 24 px below.
    id: 'fly.clap', size: CLAP.size, origin: CLAP.origin, fps: 24, frames: 6, seed: 23, light: 0.7,
    create(o) {
      const R = new Rng(o.seed);
      const b = boxOf(CLAP.size, CLAP.origin);
      const ps = new Particles({ rng: R, ground: () => 24, sparks: [HOT, PUS[3], PUS[2], PUS[1]] });
      const lights = new Lights();
      lights.add(0, 0, 34, AMB, 0.8, 0.2);
      for (let i = 0; i < 30; i++) {
        const s = R.sign(), a = (s > 0 ? 0 : PI) - s * R.range(-0.25, 0.6), sp = R.range(90, 230);
        ps.spawn(P.SPARK, s * R.range(16, 24), R.range(-3, 3), cos(a) * sp, sin(a) * sp, R.range(0.12, 0.3));
      }
      const flies = [];
      for (let i = 0; i < 22; i++) {
        const s = i % 2 ? 1 : -1, a = (s > 0 ? 0 : PI) - s * R.range(-0.4, 0.9);
        flies.push({ x: s * R.range(14, 24), y: R.range(-4, 4), vx: cos(a) * R.range(60, 170), vy: sin(a) * R.range(60, 170), i });
      }
      let t = 0;
      return {
        update(dt) {
          t += dt;
          ps.update(dt);
          lights.update(dt);
          for (const f of flies) {
            f.vx *= Math.exp(-5 * dt);
            f.vy *= Math.exp(-5 * dt);
            f.x += f.vx * dt;
            f.y += f.vy * dt;
          }
        },
        draw(p) {
          clipped(p, b, () => {
            const f = round(t * 24);
            if (f === 0) {
              // The hero frame: white where the hands meet, the swarm's light squeezed out of the seam.
              p.rect(-27, -3, 54, 6, HOT);
              p.rect(-25, -1, 50, 2, WHITE);
              glowIn(p, b, 0, 0, 30, HOT, 0.7);
            } else if (f === 1) {
              p.rect(-25, -2, 50, 4, HOT);
              p.rect(-22, -1, 44, 1, WHITE);
              glowIn(p, b, 0, 0, 22, AMB, 0.5);
            }
            for (const fl of flies) flyDot(p, fl.x, fl.y, fl.i, f, 1 - t / 0.3);
            ps.draw(p);
            lights.draw(p);
          });
        },
      };
    },
  },
  {
    // The fist opens high up: his people burst out and scatter and thin, spit and dead flies rain onto the sand.
    id: 'fly.burst', size: BURST.size, origin: BURST.origin, fps: 8, frames: 10, seed: 41, light: 0.6,
    create(o) {
      const R = new Rng(o.seed);
      const b = boxOf(BURST.size, BURST.origin);
      // High enough to be clear of every head, low enough to burst in front of the stands (fly.ts BURST_Y).
      const C = [0, -64];
      const lights = new Lights();
      lights.add(C[0], C[1], 40, AMBD, 0.45, 0.35);
      const flies = [];
      for (let i = 0; i < 120; i++) {
        const a = R.range(0, TAU), r0 = R.range(0, 1);
        const sp = R.range(30, 130) * (0.5 + r0 * 0.6);
        flies.push({ x: C[0] + cos(a) * 13 * r0, y: C[1] + sin(a) * 18 * r0, vx: cos(a) * sp, vy: sin(a) * sp * 0.8 - 10, life: R.range(0.5, 1.2), age: 0, i, ph: R.range(0, TAU) });
      }
      const haze = [];
      for (let i = 0; i < 8; i++) {
        const a = R.range(0, TAU);
        haze.push({ x: C[0] + cos(a) * R.range(2, 12), y: C[1] + sin(a) * R.range(2, 14), vx: cos(a) * 14, vy: sin(a) * 8 - 6, r: R.range(6, 10), life: R.range(0.8, 1.15) });
      }
      const drops = [];
      for (let i = 0; i < 14; i++) drops.push({ x: C[0] + R.range(-12, 12), y: C[1] + R.range(-10, 18), vx: R.range(-30, 30), vy: R.range(-50, 10), i, land: -1, dead: i < 6 });
      let t = 0;
      const step = (dt) => {
        t += dt;
        lights.update(dt);
        for (const f of flies) {
          f.age += dt;
          f.vx *= Math.exp(-3.2 * dt);
          f.vy *= Math.exp(-3.2 * dt);
          f.x += f.vx * dt;
          f.y += f.vy * dt;
        }
        for (const h of haze) {
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.vx *= Math.exp(-2 * dt);
          h.vy *= Math.exp(-2 * dt);
        }
        for (const d of drops) {
          if (d.land >= 0) continue;
          d.vy += (d.dead ? 380 : 560) * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          if (d.y >= 0) {
            d.y = 0;
            d.land = t;
          }
        }
      };
      step(0.04);
      return {
        update: step,
        drawBack(p) {
          clipped(p, b, () => {
            for (const h of haze) {
              const k = clamp(t / h.life);
              if (k >= 1) continue;
              const r = h.r * (1 + 1.4 * ease.outCubic(k));
              p.disc(h.x, h.y, r, (d) => (d < 0.45 ? D1 : HAZE), (d) => 0.45 * (1 - k) * (1 - d * d));
            }
          });
        },
        draw(p) {
          clipped(p, b, () => {
            const f = round(t * 8);
            for (const fl of flies) {
              const k = fl.age / fl.life;
              if (k >= 1) continue;
              const bz = 1.3 * sin(t * 40 + fl.ph);
              const fa = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
              if (fl.i % 2 && k < 0.8) fatFly(p, fl.x + bz, fl.y + bz * 0.6, fl.i, f, fa);
              else flyDot(p, fl.x + bz, fl.y + bz * 0.6, fl.i, f, fa, k < 0.7);
            }
            for (const d of drops) {
              if (d.land >= 0) {
                const s = t - d.land;
                if (d.dead) {
                  if (s < 0.9) fatFly(p, d.x, -2, d.i, 0, 1 - s / 0.9);
                } else if (s < 0.22) {
                  p.px(d.x - 1, 0, PUS[2]);
                  p.px(d.x, 0, PUS[3]);
                  p.px(d.x + 1, 0, PUS[2]);
                  if (s < 0.1) p.px(d.x, -1, PUS[4]);
                }
                continue;
              }
              if (d.dead) {
                // Tumbling down, wings out.
                const sp = floor(t * 16 + d.i) % 2;
                p.px(d.x, d.y, INK);
                p.px(d.x + 1, d.y, EYE);
                p.px(d.x, d.y + 1, INK);
                p.px(d.x + 1, d.y + 1, D1);
                p.px(d.x + (sp ? -1 : 2), d.y - 1, WINGL);
                p.px(d.x + (sp ? 2 : -1), d.y + 1, WING);
              } else {
                const L = clamp(d.vy / 120, 0, 3);
                p.line(d.x, d.y - L - 1, d.x, d.y - 1, PUS[1]);
                p.px(d.x, d.y, PUS[3]);
                p.px(d.x, d.y + 1, PUS[4]);
              }
            }
            lights.draw(p);
          });
        },
      };
    },
  },
  {
    id: 'fly.smear', size: [64, 14], origin: [32, 7], fps: 3, frames: 6, light: 0.4,
    draw(p, t) {
      smear(p, boxOf([64, 14], [32, 7]), t);
    },
  },
];
