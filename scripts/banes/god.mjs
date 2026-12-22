// The Devoured God's bane (T-165): "What goes down", drawn from scratch on PixelFX core.
// Its gag reflex made into a rite. Lipped mouths tear open in the sand; others hang in the air on wet gut-cords, each
// sewn to one in the sand. A floor mouth nips and swallows, a lump of the sun it ate climbs the cord, and the hanging
// mouth retches it up as a rope of burning bile somewhere else. Bruised plum flesh, bone needle teeth, and inside every
// mouth the gold of the swallowed sun, as in the god's own second mouth; ink rims keep it off the lilac sand.
// The warnings are lines and light: thin ink-and-gold outlines round a faint gold haze, so the flesh shows through.
import { rand, noise2, clamp, TAU, hex, mix } from '../../../pixelfx/src/core/index.js';

const { sin, cos, hypot, max, min, round, floor, abs, sqrt, exp, atan2, PI } = Math;

// The sun it ate: ink, deep, crimson, orange, the kit's own gold, white-hot.
const INK = hex('#0a0105');
const DEEP = hex('#3b0a18');
const WINE = hex('#5c1526');
const CRIM = hex('#a52f2c');
const ORNG = hex('#e8752e');
const GOLD = hex('#ffd98a');
const HOT = hex('#fff6d2');
// Its flesh: bruised plum to a swollen, wet pink lip.
const FL = ['#0a0105', '#25060f', '#3b0a18', '#5c1526', '#7f2433', '#a8414a', '#cf6d6a', '#f0a08a'].map(hex);
// Old bruises pooled under the skin: dusky violet, the Crowned Ring's own lilac gone bad.
const BRUISE = ['#22102a', '#3f1f3d', '#5e3653', '#7d5468'].map(hex);
// Teeth and the little bone hands: the god's own bone.
const BONE = ['#2b1a1d', '#5c3f3d', '#8b6a5b', '#bda183', '#e8d7ae', '#fffbdd'].map(hex);
// Gut-thread the sewn mouths and the cords' knots are stitched with.
const THREAD = ['#4a2a22', '#b48a6a', '#e9cfa6'].map(hex);
// Spit and saliva: pale, glassy, a little pink.
const SPIT = hex('#f6c9b8');
// Steam over cooling bile: the Crowned Ring's lilac haze.
const STEAM = hex('#d9c8e0');

/** The light falls from the upper left, as on every PixelFX effect. */
const LX = -0.55, LY = -0.65;

/** Frame index of a pure animation at t. */
const fr = (t, fps) => round(t * fps);
const smooth = (v) => v * v * (3 - 2 * v);

/**
 * Distance to the outside of a shape, in whole pixels up to `R` (R + 1 for deeper): `inside(x, y)` sampled once
 * into a mask over the box, so any shape gets bands cheaply. `paint(x, y, d)` is called for every pixel inside.
 */
function bands(p, inside, x0, y0, x1, y1, R, paint, paintIn = inside) {
  const X0 = floor(x0) - R, Y0 = floor(y0) - R, MW = floor(x1) - X0 + R + 1, MH = floor(y1) - Y0 + R + 1;
  const mask = new Uint8Array(MW * MH);
  for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) mask[j * MW + i] = inside(X0 + i + 0.5, Y0 + j + 0.5) ? 1 : 0;
  const isIn = (x, y) => {
    const i = x - X0, j = y - Y0;
    return i >= 0 && j >= 0 && i < MW && j < MH && mask[j * MW + i] === 1;
  };
  for (let y = floor(y0); y <= y1; y++)
    for (let x = floor(x0); x <= x1; x++) {
      if (!paintIn(x + 0.5, y + 0.5)) continue;
      let d = R + 1;
      for (let r = 1; r <= R && d === R + 1; r++)
        for (let k = -r; k <= r && d === R + 1; k++)
          if (!isIn(x + k, y - r) || !isIn(x + k, y + r) || !isIn(x - r, y + k) || !isIn(x + r, y + k)) d = r;
      paint(x, y, d);
    }
}

/** Tone of a warning: 0 dim, 1 bright, 2 white-hot (this one is next). */
const EDGE = [ORNG, GOLD, HOT];
const INNER = [CRIM, ORNG, GOLD];

// ─────────────────────────────────────────── the floor mouth ───────────────────────────────────────────
// 0 open, ghost dim; 1 open, ghost bright; 2 lips sucked in, ghost white-hot (it bites next);
// 3 lips half up (30 x 10); 4 lips full up, gaping (28 x 18), the hero frame; 5 clamped round the lump (20 x 18);
// 6 sewn shut with gut-thread; 7 ichor seeping between the stitches; 8 sinking into the sand.

/** Where the bite will reach: the risen lips' silhouette, 30 wide to 10 up, 28 wide to 18 up, a rolled lip on top. */
const ghostHW = (y) => (y > -10 ? 15.5 : y > -14 ? 14.4 : 14.9);
const ghostTop = (x) => -18.6 + (abs(x) > 11.8 ? (abs(x) - 11.8) ** 2 * 0.3 : 0);
const ghostIn = (x, y) => y <= 0 && y >= ghostTop(x) && abs(x) <= ghostHW(y);

/**
 * The bite's ghost: a thin outline of the risen lips (ink, then gold) round a faint gold haze, open at the sand so the
 * wet hole below shows through; the rim of the mouth it will open drawn as one fine ring with a few needles.
 */
function ghost(p, tone) {
  const edge = EDGE[tone], fill = [0.14, 0.2, 0.27][tone];
  bands(p, (x, y) => (y > 0 ? abs(x) <= 15.5 : ghostIn(x, y)), -17, -21, 16, 0, 2, (x, y, d) => {
    if (d === 1) p.blend(x, y, INK, 0.85);
    else if (d === 2) p.px(x, y, edge);
    else p.blend(x, y, GOLD, fill);
    if (d <= 2 && tone === 2) p.light(x, y, GOLD, 0.25);
  }, ghostIn);
  // The mouth it will gape: a fine ring, the throat a darker haze, needles round it pointing in.
  const cy = -15.5;
  for (let y = floor(cy - 4); y <= cy + 4; y++)
    for (let x = -11; x <= 11; x++) {
      const e = sqrt(((x + 0.5) / 10) ** 2 + ((y + 0.5 - cy) / 3) ** 2);
      if (e > 1) continue;
      if (e > 0.78) p.blend(x, y, edge, 0.8);
      else p.blend(x, y, INK, 0.3);
    }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3, x = cos(a) * 8, y = cy + sin(a) * 2.2;
    p.blend(x, y, i % 2 ? BONE[4] : edge, 0.8);
  }
}

/** The mouth on the sand: a puckered ring of lips round a wet black hole lit gold deep down, needle teeth inward. */
function sandMouth(p, open, pucker) {
  const RX = 15 - pucker * 3, RY = 4.6 - pucker * 0.8, hx = 8.5 * open, hy = 2.6 * open;
  // A torn rim of dark sand round it.
  p.shade(-RX - 2, -RY - 3, RX + 2, RY + 1, (x, y) => {
    const e = (x / (RX + 1.6)) ** 2 + ((y + 1) / (RY + 1.4)) ** 2;
    if (e <= 1) return INK;
  });
  // The lips: a lumpy torus, lit from the upper left on the near lip, gold from inside on the far lip's inner face.
  p.shade(-RX - 1, -RY - 2, RX + 1, RY, (x, y, o) => {
    const dy = y + 1, a = atan2(dy / RY, x / RX), lump = 1 + 0.07 * sin(a * 7 + 0.4) + 0.04 * sin(a * 13);
    const e = sqrt((x / (RX * lump)) ** 2 + (dy / (RY * lump)) ** 2);
    if (e > 1) return;
    const ih = hx > 0 ? sqrt((x / hx) ** 2 + (dy / max(0.1, hy)) ** 2) : 9;
    if (ih < 1) return; // the hole
    if (e > 0.9) return FL[1];
    // Radial creases of the pucker.
    const crease = sin(a * (11 + pucker * 6)) > 0.75 ? -1 : 0;
    const far = dy < 0;
    if (far && ih < 1.6) {
      // The inner face of the far lip, lit by the sun inside.
      o.l = ORNG;
      o.k = 0.25 * open;
      return ih < 1.25 && open > 0.6 ? ORNG : FL[clamp(5 + crease, 2, 6)];
    }
    const lam = (x / RX) * LX + (dy / RY) * LY;
    // A wet glint on the near lip's lit shoulder.
    if (!far && x < -RX * 0.35 && x > -RX * 0.55 && e > 0.6 && e < 0.75) return FL[7];
    return FL[clamp(round(4 + lam * 2.2 + (1 - e) * 1.2 + crease), 2, 7)];
  });
  if (hx <= 0) return;
  // The hole, and the gold of the swallowed sun far down in it.
  p.shade(-hx, -hy - 1, hx, hy - 1, (x, y, o) => {
    const dy = y + 1, e = sqrt((x / hx) ** 2 + (dy / hy) ** 2);
    if (e > 1) return;
    if (e > 0.55 || dy < -hy * 0.2) return INK;
    o.l = GOLD;
    o.k = 0.5 * open;
    return e < 0.25 ? GOLD : ORNG;
  });
  // Needle teeth round the hole's edge, pointing in.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.2, tx = cos(a) * (hx + 0.6), ty = -1 + sin(a) * (hy + 0.6);
    p.px(tx, ty, sin(a) < 0 ? BONE[4] : BONE[3]);
    if (abs(cos(a)) > 0.4) p.px(tx - cos(a) * 1.2, ty, BONE[sin(a) < 0 ? 3 : 2]);
  }
  p.glow(0, -4, 6 * open, ORNG, 0.22 * open);
}

/**
 * The lips heaved up out of the sand: a ragged, wet collar of flesh `h` tall, `wb` wide at the sand and `wt` at the
 * top, ringed with folds; its opening an ellipse `ox` wide under a rolled, glossy lip with needle teeth pointing in
 * (0 for clamped shut, where it narrows to a puckered point). `str` 1 draws strings of saliva across the gape
 * stretched, 2 snapped and hanging.
 */
function risenLips(p, h, wb, wt, ox, gold, str = 0) {
  const top = -h, shut = ox <= 0;
  const halfW = (y) => {
    const v = clamp((y - top) / h); // 0 top, 1 sand
    const rag = 0.6 * sin(y * 1.35 + 0.8) + 0.35 * sin(y * 2.9);
    if (shut) return (wb / 2) * (0.38 + 0.62 * sqrt(sin(clamp(v * 0.95 + 0.05) * PI * 0.5))) + rag * 0.6;
    return wt / 2 + (wb / 2 - wt / 2) * v - 0.9 * sin(v * PI) + rag;
  };
  const oy = shut ? 0 : max(2.2, h * 0.22);
  const RX = ox / 2 + 2.8, RY = oy + 1.7; // the rolled lip round the opening
  p.shade(-wb / 2 - 3, top - RY - 1, wb / 2 + 3, 1, (x, y, o) => {
    const hw = halfW(y);
    let inRim = false, R = 9;
    if (!shut) {
      const a = atan2((y - top) / RY, x / RX);
      R = sqrt((x / RX) ** 2 + ((y - top) / RY) ** 2) / (1 + 0.07 * sin(a * 7 + 1.1) + 0.04 * sin(a * 12));
      inRim = R <= 1;
    }
    if ((y < top || y > 0.5 || abs(x) > hw + 0.5) && !inRim) return;
    if (shut && y < top + 1 && abs(x) > 1.5) return;
    if (!shut) {
      // The opening: a black throat with the sun far down in it.
      const e = sqrt((x / (ox / 2)) ** 2 + ((y - top) / oy) ** 2);
      if (e <= 1) {
        const deep = e < 0.45 && y > top - oy * 0.2;
        if (deep) {
          o.l = GOLD;
          o.k = 0.6 * gold;
          return e < 0.22 ? HOT : GOLD;
        }
        return e < 0.7 ? DEEP : INK;
      }
      if (inRim) {
        // The rolled lip: swollen, glossy, its outer edge ink; a specular rim on its upper left.
        if (R > 0.88) return INK;
        const a = atan2(y - top, x);
        const lam = -cos(a) * 0.55 - sin(a) * 0.65; // facing the light
        if (R > 0.62 && R < 0.8 && lam > 0.55) return x < -RX * 0.6 && y < top - RY * 0.5 ? BONE[5] : FL[7];
        if (e < 1.25) return FL[4]; // the lip's inner edge, wet and dark
        return FL[clamp(round(5.6 + lam * 1.2), 5, 7)];
      }
    }
    if (abs(x) > hw - 0.6 || y > -0.2) return INK;
    // The collar: lit from the upper left, ringed with folds of skin, wet down its lit side.
    const u = x / hw, v = (y - top) / h;
    const fold = sin(y * 1.7 + 0.5 * sin(x * 0.4) + (shut ? x * 0.3 : 0));
    let i = round(4.3 - u * 1.8 - v * 1.4);
    if (fold > 0.82) i -= 2; // deep in the fold
    else if (fold < -0.75) i += 1; // the ridge of skin above it
    if (u < -0.5 && u > -0.75 && fold < 0.3 && v < 0.75) i = 7; // wet sheen down the lit side
    return FL[clamp(i, 1, 7)];
  });
  if (shut) return;
  // Needle teeth round the opening, pointing in.
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.15, bx = cos(a) * (ox / 2), by = top + sin(a) * oy;
    const tx = cos(a) * (ox / 2) * 0.82, ty = top + sin(a) * oy * 0.62;
    p.line(bx, by, tx, ty, sin(a) < 0 ? BONE[3] : BONE[2]);
    p.px(tx, ty, sin(a) < 0 ? BONE[5] : BONE[4]);
  }
  // Saliva: stretched across the gape, or snapped and hanging from the lips.
  const xs = [-ox * 0.3, ox * 0.05, ox * 0.28];
  for (const [k, sx] of xs.entries()) {
    if (str === 1) {
      const yt = top - oy * 0.75, yb = top + oy * 0.8;
      for (let y = yt; y <= yb; y += 0.5) {
        const sag = sin(((y - yt) / (yb - yt)) * PI) * (1 + k * 0.4);
        p.blend(sx + sag * 0.6, y, SPIT, 0.55);
      }
      p.px(sx + 0.4, top + 0.5, SPIT);
    } else if (str === 2) {
      // Snapped: a short string curled off the far lip, and a long one off the near lip down the collar.
      for (let j = 0; j < 2; j++) p.blend(sx + j * 0.5, top - oy * 0.7 + j, SPIT, 0.7);
      const L = 3 + k * 2;
      for (let j = 0; j < L; j++) p.blend(sx + 0.3 * sin(j * 0.9), top + oy + 1.5 + j, j === L - 1 ? FL[7] : SPIT, j === L - 1 ? 1 : 0.6);
    }
  }
}

/** Black spit thrown from the bite: drops flung up and out, falling back, each with a short wet trail. */
function spit(p, tau, n, y0, seed) {
  const at = (i, tt) => {
    const vx = (rand(i, seed, 2) - 0.5) * 130, vy = -60 - rand(i, seed, 3) * 85;
    return [vx * tt, y0 + vy * tt + 0.5 * 700 * tt * tt];
  };
  for (let i = 0; i < n; i++) {
    const tt = tau - rand(i, seed, 1) * 0.04;
    if (tt <= 0) continue;
    const [x, y] = at(i, tt);
    if (y > -1 || abs(x) > 21 || y < -36) continue;
    // Its trail: where it was one and two steps ago, fading.
    for (const [k, back] of [[0.55, 0.025], [0.3, 0.05]]) {
      if (tt - back <= 0) continue;
      const [qx, qy] = at(i, tt - back);
      if (qy < -36 || abs(qx) > 21) continue;
      p.blend(qx, qy, DEEP, k);
    }
    const big = rand(i, seed, 4) > 0.5;
    p.px(x, y, INK);
    if (big) {
      p.px(x, y - 1, DEEP);
      p.px(x - 0.5, y - 1, FL[5]); // a wet glint
    }
  }
}

/** The sewn mouth: a low puckered mound, a seam across it, crossed stitches of gut-thread. */
function sewn(p, h, ichor, sink) {
  // Its stain on the sand: ink rim, wine body, wetter as the ichor seeps.
  const SW = 18 + ichor * 2 + sink * 1;
  p.shade(-SW - 1, -4, SW + 1, 3, (x, y) => {
    const e = (x / SW) ** 2 + ((y + 0.5) / 3.4) ** 2;
    if (e > 1) return;
    if (e > 0.7) return INK;
    const n = noise2(x * 0.35, y * 0.7, 17);
    // Wet ichor pooled in the stain: a dull crimson sheen, never hot.
    if (ichor && n > 0.7) return CRIM;
    return n > 0.5 - ichor * 0.15 ? FL[3] : FL[2];
  });
  if (h > 0.5) {
    const W = 14 - sink * 3;
    p.shade(-W - 1, -h - 1, W + 1, 0.5, (x, y) => {
      const v = -y / h, hw = W * sqrt(max(0, 1 - v * v));
      if (y > 0.5 || abs(x) > hw + 0.4 || v > 1) return;
      if (abs(x) > hw - 0.7 || v > 0.9) return INK;
      const lam = (x / W) * LX + v * 0.9;
      const crease = sin(x * 1.3 + v * 3) > 0.85 ? -1 : 0;
      return FL[clamp(round(2.6 + lam * 2 + crease - sink), 1, 5)];
    });
    // The seam and its stitches.
    const sy = -h * 0.62;
    p.line(-W + 3, sy, W - 3, sy, INK);
    for (let i = -2; i <= 2; i++) {
      const x = i * 4.8;
      p.line(x - 1.5, sy - 2, x + 1.5, sy + 1.5, THREAD[sink > 0.5 ? 0 : 1]);
      p.line(x + 1.5, sy - 2, x - 1.5, sy + 1.5, THREAD[sink > 0.5 ? 0 : 1]);
      if (sink < 0.5) p.px(x - 1.5, sy - 2, THREAD[2]);
      if (ichor > 0) {
        // Ichor beads oozing between the stitches, and runnels down the mound.
        const bx = x + 2.1, len = round(ichor * (2 + rand(i, 3, 9) * 3));
        p.px(bx, sy, DEEP);
        for (let k = 1; k <= len; k++) p.px(bx + (k > 2 ? 0.5 : 0), sy + k, k === len ? WINE : DEEP);
        p.px(bx - 0.5, sy - 0.5, CRIM);
      }
    }
  } else {
    // Sunk flat: only the stitches still show in the stain.
    for (let i = -2; i <= 2; i++) {
      const x = i * 4.2;
      p.px(x - 1, -1, THREAD[0]);
      p.px(x + 1, 0, THREAD[0]);
      p.px(x, -0.5, THREAD[1]);
    }
  }
}

const maw = {
  id: 'god.maw', size: [44, 38], origin: [22, 32], fps: 12.5, frames: 9, light: 0.55,
  draw(p, t) {
    const f = fr(t, 12.5);
    if (f <= 2) {
      // Its warning: the wet mouth in the sand, and over it the thin ghost of the lips' full reach.
      sandMouth(p, f === 2 ? 0.55 : 1, f === 2 ? 1 : 0);
      ghost(p, f);
      if (f === 2) p.glow(0, -10, 12, GOLD, 0.2);
      return;
    }
    if (f === 3) {
      // Half up: a ragged collar of lips 10 tall bursts from the sand, saliva stretched across its gape.
      risenLips(p, 10, 30, 26, 22, 0.7, 1);
      spit(p, 0.05, 8, -8, 3);
      p.glow(0, -10, 10, ORNG, 0.3);
      // Sand thrown up round its foot.
      for (let i = 0; i < 6; i++) p.px((i - 2.5) * 6 + rand(i, 7) * 2, -1 - floor(rand(i, 8) * 2), FL[1]);
      return;
    }
    if (f === 4) {
      // The hero frame: the lamprey funnel at full height, gaping, the strings snapped, black spit flying.
      risenLips(p, 18, 24, 28, 24, 1, 2);
      spit(p, 0.12, 12, -14, 4);
      p.glow(0, -16, 14, GOLD, 0.5);
      p.glow(0, -16, 5, HOT, 0.5);
      return;
    }
    if (f === 5) {
      // Clamped shut round its mouthful: the gulped lump glows through the stretched neck.
      risenLips(p, 18, 20, 4, 0, 0);
      p.shade(-5, -12, 5, -2, (x, y, o) => {
        const e = hypot(x / 4.2, (y + 7) / 4.2);
        if (e > 1) return;
        o.l = GOLD;
        o.k = 0.4;
        o.a = e > 0.7 ? 0.6 : 1;
        return e < 0.45 ? GOLD : ORNG;
      });
      // Interlocked needle tips poking out of the pucker.
      for (const k of [-1, 1]) p.px(k, -17, BONE[4]);
      p.px(0, -18, BONE[3]);
      spit(p, 0.2, 10, -14, 5);
      return;
    }
    if (f === 6) return sewn(p, 9, 0, 0);
    if (f === 7) return sewn(p, 8, 1, 0);
    sewn(p, 3, 1, 1);
  },
};

// ─────────────────────────────────────────── the air mouth and its pour ───────────────────────────────────────────
// Its mouth hangs 92 px over the sand (the tear's middle about 90), its torn lower lip 84 up; the pour falls from 86.
// 0 to 3 drooling sac over its marked column, bile drops falling down it (dim); 4 to 7 the same, bright;
// 8 white-hot: this one is next, the sac twitching; 9 gag, the sac swollen round the arrived lump;
// 10 to 13 the pour's head at a quarter, half, three quarters, the sand; 14 splash crown 30 wide; 15 crown 44 wide;
// 16 the tail torn off the lip; 17 to 20 the crust cooling and cracking, while the slack sac sags, drops and dies.
const MY = -92;
const LIPY = -84;
const POUR = 86;

/** The column it will pour down, under the lip, and the dome its splash will make. */
const colIn = (x, y) => abs(x) <= 7 && y >= -83 && y <= 0;
const domeIn = (x, y) => y <= 0 && (x / 22.5) ** 2 + (y / 11) ** 2 <= 1;

/**
 * The pour's warning: the column a thin ink-and-gold outline round a faint haze with drops of bile-gold sliding down
 * it (`ph` 0 to 3, their fall); the splash dome on the sand the one strong shape, banded. While it pours (`yb`, the
 * head), the column under the head is a dashed outline only.
 */
function pourMark(p, tone, ph, yb = null) {
  const edge = EDGE[tone], inner = INNER[tone];
  const colFill = [0.08, 0.12, 0.17][tone], domeFill = [0.24, 0.32, 0.4][tone];
  const pouring = yb !== null;
  const shape = (x, y) => (colIn(x, y) && (!pouring || y > yb + 2)) || domeIn(x, y);
  // Open at the top, where it hangs from the lip: no lid on it.
  const reach = (x, y) => shape(x, y) || (!pouring && abs(x) <= 7 && y < -83 && y > -90);
  bands(p, reach, -24, -84, 23, 0, 3, (x, y, d) => {
    const cx = x + 0.5, cy = y + 0.5;
    if (domeIn(cx, cy) && cy > -10) {
      // The splash dome: ink, edge, inner step, a gold haze.
      if (d === 1) p.px(x, y, INK);
      else if (d === 2) p.px(x, y, edge);
      else if (d === 3) p.px(x, y, inner);
      else p.blend(x, y, GOLD, domeFill);
      if (d <= 2) p.light(x, y, GOLD, tone === 2 ? 0.3 : 0.12);
      return;
    }
    if (pouring) {
      // Under the falling head: only a dashed outline, so the fire never stands on a plinth.
      if (d <= 2 && floor(cy / 2) % 2 === 0) p.blend(x, y, d === 1 ? INK : edge, d === 1 ? 0.5 : 0.75);
      else if (d > 2) p.blend(x, y, GOLD, 0.06);
      return;
    }
    if (d === 1) p.blend(x, y, INK, 0.8);
    else if (d === 2) p.px(x, y, edge);
    else p.blend(x, y, GOLD, colFill);
    if (d <= 2 && tone === 2) p.light(x, y, GOLD, 0.2);
  }, shape);
  if (pouring) return;
  // Drops of bile-gold sliding down inside the column, each a bright head over a thinning tail.
  for (let k = 0; k < 8; k++) {
    const x = [-3, 2, -1, 3, -2, 1, 3, -3][k];
    const y = -80 + ((k * 9 + ph * 4 + (k % 2) * 5) % 66);
    const head = tone === 2 ? HOT : GOLD;
    p.blend(x, y, head, 0.9);
    p.blend(x, y - 1, ORNG, 0.6);
    p.blend(x, y - 2, CRIM, 0.35);
    if (tone) p.light(x, y, GOLD, 0.2);
  }
}

/**
 * The hanging sac: a bruised, lopsided bag of flesh wider than tall, a ragged horizontal tear across its lower part
 * whose torn lower lip sags; two small bone hands pull the tear's corners apart. `gape` 0 shut to 1 peeled back to the
 * gums; `swell` how far it bulges; `lump` the sun showing through; `spent` 0 to 1 darkens and deflates it; `drool` the
 * strings' length; `drop` px it has sagged down; `fade` how much is left of it.
 */
function gullet(p, { gape = 0.15, swell = 0, lump = 0, spent = 0, drool = 0, drop = 0, fade = 1, ph = 0 }) {
  const cy = -95.5 + drop;
  const k = 1 + swell * 0.14 - spent * 0.14;
  const RXL = 13.4 * k, RXR = 12.4 * k, RYT = 9.4 * (1 + swell * 0.1 - spent * 0.32), RYB = 7.6 * (1 - spent * 0.1);
  const MW = 7.6 + gape * 2; // the tear's half width: it rips wider as it gapes
  // The tear: ragged and a little askew, its lower lip a heavy pouch that sags.
  const ym = (x) => cy + 5.4 + 0.1 * x + 0.45 * sin(x * 0.9 + 0.3);
  const q = (x) => (abs(x) >= MW ? 0 : sqrt(1 - (x / MW) ** 2) * (1 + 0.2 * sin(x * 2.3 + 0.4)));
  const yU = (x) => ym(x) - (0.35 + gape * 2.6) * q(x);
  const yL = (x) => ym(x) + (0.5 + gape * 3.2) * q(x);
  const lipBot = (x) => {
    const v = 1 - (x / 9) ** 2;
    return v <= 0 ? -99 : -84.8 + drop + (3.3 + spent * 2) * v ** 1.3 + 0.6 * abs(sin(x * 1.9 + 0.3)) - 0.08 * x;
  };
  const body = (x, y) => {
    const dy = (y - cy) / (y < cy ? RYT : RYB);
    // It hangs: a little narrower near the top, fullest low down.
    const dx = x / ((x < 0 ? RXL : RXR) * (dy < 0 ? 0.9 + 0.1 * (1 + dy) : 1));
    const a = atan2(dy, dx);
    const wob = 1 + 0.05 * sin(a * 5 + 0.7) + 0.035 * sin(a * 11 + 2) + spent * 0.07 * sin(a * 15);
    return hypot(dx, dy) / wob;
  };
  const inside = (x, y) => body(x, y) <= 1 || (y > cy && y <= lipBot(x));
  const dark = round(spent * 2);
  p.shade(-RXL - 1, cy - RYT - 1, RXR + 1, -78 + drop, (x, y, o) => {
    if (!inside(x, y)) return;
    o.a = fade;
    // The tear: a black throat, gums at its lips, the sun far down in it.
    const top = yU(x), bot = yL(x);
    if (abs(x) < MW && y > top && y < bot) {
      if (gape > 0.4 && (y < top + 1 || y > bot - 1)) return FL[6];
      if (gape > 0.3 && abs(x) < MW * 0.45 && y > ym(x) - 1) {
        o.l = GOLD;
        o.k = 0.5 * gape;
        return gape > 0.7 ? HOT : GOLD;
      }
      return abs(x) < MW * 0.6 && gape > 0.25 ? DEEP : INK;
    }
    // Ink round the outside.
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) return INK;
    // The lips round the tear: swollen; the lower one a heavy, wet pouch.
    if (abs(x) < MW + 0.6) {
      if (y > top - 1 && y <= top + 0.5 && gape > 0.5) return INK;
      if (y >= bot - 0.5 && y < bot + 1) return FL[clamp(2 - dark, 1, 7)];
      if (y > top - 1.5 && y <= top + 0.5) return FL[clamp(6 - dark - (x > 3 ? 1 : 0), 2, 7)];
      if (y >= bot + 1) {
        if (y < bot + 2 && x < -1.5 && x > -5) return FL[7]; // a wet glint on the sagging lip
        return FL[clamp(round(5.2 - (y - bot) * 0.45 - (x > 2 ? 0.8 : 0)) - dark, 2, 7)];
      }
    }
    if (y > cy + RYB * 0.6 && body(x, y) > 1) return FL[clamp(4 - dark, 1, 6)]; // the pouch's flank
    const e = min(1, body(x, y));
    const dy = (y - cy) / (y < cy ? RYT : RYB), dx = x / (x < 0 ? RXL : RXR);
    const lam = (dx * LX + dy * LY) * min(1, e * 1.2);
    let i = round(3.5 + lam * 2.5 + (1 - e) * 0.7) - dark;
    // Folds of bruise down its right and under its belly, not mirrored.
    const fold = sin(x * 0.55 - (y - cy) * 0.85 + 1.4 * sin((y - cy) * 0.4) + ph * 0.3);
    if (x > -3 && e > 0.25) {
      if (fold > 0.88) return BRUISE[0];
      if (fold > 0.62) i -= 1;
      else if (fold < -0.82) i += 1;
    }
    // Veins under the skin.
    if (abs(sin(x * 0.9 + sin(y * 0.5) * 2.2 + (y - cy) * 0.35)) < 0.08 && e > 0.35 && e < 0.92) i -= 1;
    // A small wet glint on its upper left.
    if (!spent && abs(dx + 0.5) < 0.12 && abs(dy + 0.6) < 0.1) return dx < -0.5 ? BONE[5] : FL[7];
    // The swallowed sun glowing through the stretched skin.
    if (lump > 0) {
      const d = hypot(x + 1, y - (cy - 1));
      if (d < 7 * lump) {
        o.l = ORNG;
        o.k = 0.35 * lump * (1 - d / 7);
        return d < 3 * lump ? GOLD : d < 5 * lump ? ORNG : CRIM;
      }
    }
    // An old bruise pooled in the skin.
    const bn = noise2(x * 0.28 + 3, y * 0.3, 7 + floor(drop));
    if (bn > 0.62 && (x > 2 || y > cy + 2)) return BRUISE[clamp(round(1 + lam * 1.5 + (bn > 0.75 ? 0 : 1)) - dark, 0, 3)];
    return FL[clamp(i, 1, 6)];
  });
  const pxa = (x, y, c) => (fade >= 1 ? p.px(x, y, c) : p.dot(x, y, c, fade));
  // Needle teeth along the tear, pointing in: down from the upper lip, and up from the lower once it parts.
  for (let x = -MW + 2.5; x <= MW - 2; x += 3) {
    const t0 = yU(x), b0 = yL(x);
    if (b0 - t0 < 1.5) continue;
    pxa(x, t0 + 0.6, BONE[spent > 0.5 ? 1 : gape > 0.5 ? 4 : 3]);
    if (gape > 0.5) pxa(x, t0 + 1.6, BONE[3]);
    if (gape > 0.3) pxa(x + 1.5, b0 - 0.6, BONE[spent > 0.5 ? 1 : 3]);
  }
  // Two small bone hands, their forearms grown out of the sac, hook the tear's corners and pull them apart.
  if (spent < 0.7)
    for (const s of [-1, 1]) {
      const cx = s * (MW + 0.4 + gape * 0.8), c0 = ym(cx);
      p.line(s * (MW - 1.5), c0 + 4, s * (MW + 2.4), c0 + 1.5, BONE[1]); // the forearm, out of the flesh
      pxa(s * (MW + 2.4), c0 + 0.5, BONE[2]); // the palm
      pxa(s * (MW + 2.4), c0 - 0.5, BONE[3]);
      pxa(s * (MW + 3.4), c0 - 0.5, INK);
      // Fingers curled over the corner into the tear.
      pxa(cx + s * 1, c0 - 1.5, BONE[3]);
      pxa(cx, c0 - 1.5, BONE[3]);
      pxa(cx - s * 1, c0 - 0.5, BONE[4]);
      pxa(cx + s * 1, c0 + 0.5, BONE[2]);
      pxa(cx - s * 0.2, c0 + 1, BONE[3]);
    }
  // Strings of drool off the sagging lip, each ending in a bead.
  if (drool > 0)
    for (const [j, sx] of [-4.5, 0.5, 4].entries()) {
      const L = round(drool * [0.85, 1, 0.65][j] + sin(ph * 1.7 + j * 2) * 1.2);
      if (L < 2) continue;
      const y0 = lipBot(sx) + 0.5;
      for (let i = 1; i <= L; i++) {
        const x = sx + 0.45 * sin(i * 0.55 + ph + j);
        const c = i === L ? ORNG : i > L - 2 ? CRIM : i < 3 ? FL[4] : WINE;
        if (fade >= 1) p.px(x, y0 + i, c);
        else p.dot(x, y0 + i, c, fade);
      }
      if (fade >= 1) p.px(sx + 0.45 * sin(L * 0.55 + ph + j), y0 + L + 1, INK);
    }
}

/** The rope of molten sun-bile from the lip down to `yb`; `yt` its top (the lip, or where the tail tore). */
function stream(p, yt, yb, f, head, torn = false) {
  p.shade(-9, yt, 9, yb + (head ? 4 : 0), (x, y, o) => {
    const cx = 0.7 * sin(y * 0.31 + f * 1.9);
    let hw = 6.2 + 0.9 * sin(y * 0.47 + f * 2.3) + 0.5 * sin(y * 0.13 - f);
    // Thinner where it leaves the lip; a bulb at its falling head.
    hw *= torn ? clamp((y - yt) / 12 + 0.15 * sin(x * 2.1 + f)) : 0.75 + 0.25 * clamp((y - yt) / 8);
    if (head) {
      const dh = y - (yb - 4);
      if (dh > -6) hw = max(hw, sqrt(max(0, 64 - dh * dh)) * (dh > 0 ? 1 : 0.95));
      if (dh > 4) return;
    } else if (y > yb) return;
    const dx = abs(x - cx);
    if (dx > hw) return;
    const u = dx / hw;
    // Char flecks carried down in it.
    const fl = noise2(x * 0.9, (y - f * 6.5) * 0.09, 31);
    if (u < 0.7 && u > 0.2 && fl > 0.78) return fl > 0.86 ? INK : CRIM;
    o.l = u < 0.4 ? HOT : GOLD;
    o.k = u < 0.4 ? 0.25 : 0.1;
    if (u > 0.86) return INK;
    if (u > 0.7) return CRIM;
    if (u > 0.5) return ORNG;
    if (u > 0.24) return GOLD;
    return HOT;
  });
}

/** The molten dome where it lands: `rx` half-wide, `ry` tall, with a crown of droplet spires round it. */
function dome(p, rx, ry, crown, f) {
  p.shade(-rx - 1, -ry - 1, rx + 1, 1, (x, y, o) => {
    const e = (x / rx) ** 2 + (y / ry) ** 2;
    if (y > 0.5 || e > 1) return;
    const u = sqrt(e);
    o.l = u < 0.5 ? HOT : GOLD;
    o.k = (1 - u) * 0.4;
    if (u > 0.9 || y > -0.3) return INK;
    if (u > 0.74) return CRIM;
    if (u > 0.52) return ORNG;
    return u > 0.3 ? GOLD : HOT;
  });
  // Spires of the crown: thin sheets thrown up from the rim, each with a droplet at its tip.
  for (let i = 0; i < crown; i++) {
    const s = i % 2 ? 1 : -1, k = floor(i / 2);
    const bx = s * (rx * (0.55 + 0.4 * (k / max(1, crown / 2 - 1)))), h = 5 + rand(i, f, 3) * 6 - k * 1.2;
    const tx = bx + s * (2 + k * 1.5);
    p.line(bx, -ry * 0.4, tx, -ry * 0.4 - h, ORNG);
    p.line(bx - s, -ry * 0.4, tx - s, -ry * 0.4 - h + 1, INK);
    p.px(tx, -ry * 0.4 - h - 1, GOLD);
    p.px(tx + s, -ry * 0.4 - h - 1, INK);
    p.light(tx, -ry * 0.4 - h - 1, GOLD, 0.4);
  }
}

/** Molten droplets flung from the landing, `tau` s after it; ballistic, each a hot head over an ink tail. */
function droplets(p, tau, n, seed) {
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1, vx = s * (45 + rand(i, seed, 1) * 90), vy = -(70 + rand(i, seed, 2) * 90);
    const x = s * 6 + vx * tau, y = -4 + vy * tau + 0.5 * 600 * tau * tau;
    if (y > 0 || abs(x) > 30) continue;
    const pvx = vx, pvy = vy + 600 * tau, sp = hypot(pvx, pvy);
    p.px(x - (pvx / sp) * 1.5, y - (pvy / sp) * 1.5, CRIM);
    p.px(x, y, rand(i, seed, 3) > 0.4 ? GOLD : HOT);
    p.light(x, y, GOLD, 0.35);
  }
}

/**
 * The cooled puddle: a low crust 6 to 7 px tall with a raised, cracked rim where the splash crowned, cracked across in
 * hairline fractures that glow `heat` (1 orange-hot, then crimson, then wine), with burst bubbles in its skin.
 */
function crust(p, heat, g) {
  const RX = 23;
  const hTop = (x) => {
    const v = abs(x) / RX;
    if (v >= 1) return -1;
    return 4.2 * sqrt(1 - v * v) + 2.6 * exp(-(((v - 0.78) / 0.13) ** 2)) + 0.6 * sin(x * 0.9 + 0.5) + 0.4;
  };
  const inC = (x, y) => y <= 0.5 && y >= -hTop(x);
  p.shade(-RX - 1, -8, RX + 1, 1, (x, y, o) => {
    if (!inC(x, y)) return;
    if (!inC(x, y - 1) || !inC(x - 1, y) || !inC(x + 1, y) || y > -0.4) return INK;
    // Cells of crust: a crack where two of the nearest cell centres are about equally near.
    let d1 = 99, d2 = 99;
    for (let i = 0; i < 12; i++) {
      const cx = -21 + i * 3.8 + (rand(i, 21) - 0.5) * 3, cy = -2.5 + (rand(i, 22) - 0.5) * 4;
      const d = hypot((x - cx) * 0.9, (y - cy) * 1.4);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    if (d2 - d1 < 0.75) {
      if (heat > 0.66) {
        o.l = ORNG;
        o.k = 0.45 * heat;
        return d2 - d1 < 0.35 ? GOLD : ORNG;
      }
      if (heat > 0.4) {
        o.l = CRIM;
        o.k = 0.2;
        return CRIM;
      }
      return heat > 0.2 ? WINE : DEEP;
    }
    // Burst bubbles: black pits with a lit lip.
    const b = noise2(x * 0.7, y * 1.1, 61);
    if (b > 0.8) return INK;
    if (b > 0.74) return FL[4];
    // The skin: lit on top and on the raised rim, darker down its front.
    const topRow = !inC(x, y - 2);
    const rim = abs(x) / RX > 0.62 && abs(x) / RX < 0.9;
    let i = topRow ? 2 + (x < 4 ? 1 : 0) : 1;
    if (rim && topRow) i += 1;
    if (noise2(x * 0.5, y, 23) > 0.66) i -= 1;
    return [INK, DEEP, WINE, FL[4], FL[5]][clamp(i + (heat > 0.66 ? 1 : 0), 0, 4)];
  });
  // Embers lifting off it, and a thin steam.
  for (let i = 0; i < 7; i++) {
    const life = (g + rand(i, 41)) / 3.2;
    if (life <= 0 || life >= 1 || heat < 0.15) continue;
    const x = -18 + rand(i, 42) * 36 + sin(life * 5 + i) * 1.5, y = -4 - life * (14 + rand(i, 43) * 12);
    p.px(x, y, life < 0.5 ? ORNG : CRIM);
    p.light(x, y, ORNG, 0.4 * (1 - life));
  }
  for (let i = 0; i < 5; i++) {
    const life = (g + rand(i, 51) * 1.5) / 4.5;
    if (life <= 0 || life >= 1) continue;
    const x = -14 + rand(i, 52) * 28 + sin(life * 4 + i) * 2, y = -6 - life * 26;
    p.disc(x, y, 3.5 + life * 5, STEAM, (d) => 0.24 * sin(life * PI) * (1 - d * d));
  }
}

const air = {
  id: 'god.gullet', size: [64, 122], origin: [32, 117], fps: 13.3, frames: 21, light: 0.6,
  draw(p, t) {
    const f = fr(t, 13.3);
    if (f <= 8) {
      // Its warning: where it will pour and where it will splash; the sac drooling over it.
      const tone = f <= 3 ? 0 : f <= 7 ? 1 : 2, ph = f % 4;
      pourMark(p, tone, ph);
      gullet(p, { gape: tone === 2 ? 0.3 : 0.2, drool: 7 + (ph % 2) * 2, ph, swell: tone === 2 ? 0.25 : 0 });
      if (tone === 2) p.glow(0, MY - 2, 14, GOLD, 0.25);
      return;
    }
    if (f === 9) {
      // Gag: the lump has arrived, the sac swells round it and the tear starts to part.
      pourMark(p, 2, 1);
      gullet(p, { gape: 0.4, swell: 1, lump: 1, drool: 9, ph: 2 });
      p.glow(0, MY - 4, 14, GOLD, 0.35);
      return;
    }
    if (f <= 13) {
      // The pour: the lips peel back to the gums and the head of molten bile falls; below it a dashed line still marks.
      const m = f - 9; // 1 to 4
      const yb = -POUR + (POUR * m) / 4;
      pourMark(p, 1, 0, m < 4 ? yb : -1);
      gullet(p, { gape: 1, swell: m === 1 ? 0.6 : 0.1, ph: m });
      stream(p, LIPY - 2, min(-1, yb), f, true);
      p.glow(0, (LIPY + yb) / 2, 16, GOLD, 0.3);
      p.glow(0, min(yb - 3, -6), 8, HOT, 0.45);
      if (m === 4) droplets(p, 0.02, 8, 9);
      return;
    }
    if (f <= 15) {
      // It crowns on the sand: the dome swells 30 then 44 wide, throwing molten drops.
      gullet(p, { gape: 1, ph: f });
      stream(p, LIPY - 2, -4, f, false);
      if (f === 14) dome(p, 15.5, 10.5, 6, f);
      else dome(p, 22.5, 10.5, 8, f);
      droplets(p, (f - 13) * 0.075, 14, 9);
      p.glow(0, -12, 16, ORNG, 0.45);
      p.glow(0, -7, 7, HOT, 0.4);
      return;
    }
    if (f === 16) {
      // The tail torn off the lip, falling into the slumping dome; the lip drools after it.
      gullet(p, { gape: 0.6, drool: 6, ph: 3 });
      stream(p, -42, -4, f, false, true);
      dome(p, 22.5, 10.5, 4, f);
      droplets(p, 0.3, 14, 9);
      p.glow(0, -12, 16, ORNG, 0.35);
      return;
    }
    // Spent: the crust cools and cracks; the emptied sac sags, deflates, drops and rots away.
    const g = f - 17; // 0 to 3
    crust(p, [1, 0.55, 0.3, 0.1][g], g);
    if (g === 0) gullet(p, { gape: 0.3, spent: 0.45, drool: 10, ph: 1 });
    else if (g === 1) gullet(p, { gape: 0.2, spent: 0.75, drool: 8, drop: 4, ph: 2 });
    else if (g === 2) gullet(p, { gape: 0.1, spent: 1, drool: 5, drop: 9, fade: 0.55, ph: 3 });
  },
};

// ─────────────────────────────────────────── the gut-cords ───────────────────────────────────────────
// From the floor mouth (0, 0) straight up, over, and down into the shoulder of its air mouth, D px across.
// 0, 1 twitching (the middle thrown 2 px one way, then the other); 2 to 5 carrying, a swelling pushed ahead of the
// lump at a quarter, half, three quarters and the end, drips falling off it; 6 slack and spent.

/** The spines' points, short (one slot, 40 px) and long (three slots, 120 px): the long one runs high and flat over the sac between. */
const SPINE_SHORT = [[0, -4], [1, -46], [4, -88], [12, -110], [22, -114], [28, -108], [30, -99]];
const SPINE_LONG = [[0, -4], [1, -50], [4, -94], [12, -112], [28, -118], [60, -119], [88, -116], [103, -108], [110, -99]];

/**
 * The cord's spine at u (0 the floor mouth, 1 the sac's shoulder): a Catmull-Rom curve through the points above.
 * Its twin is in combat/banes/god.ts (cordAt) and must stay in step. `slack` sags it, for drawing only.
 */
export function cordAt(D, u, slack = 0) {
  const P = D > 60 ? SPINE_LONG : SPINE_SHORT, n = P.length - 1;
  const pt = (i) => {
    const j = clamp(i, 0, n), w = sin((PI * j) / n);
    return [P[j][0] - slack * w * 3, P[j][1] + slack * w * 14];
  };
  const s = min(n - 1, floor(u * n)), t = u * n - s;
  const p0 = pt(s - 1), p1 = pt(s), p2 = pt(s + 1), p3 = pt(s + 2);
  const c = (k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
  return [c(0), c(1)];
}

function cord(p, D, f) {
  const slack = f === 6 ? 1 : 0, carry = f >= 2 && f <= 5 ? f - 2 : -1;
  const tw = f === 0 ? 1 : f === 1 ? -1 : carry >= 0 ? (carry % 2 ? 0.35 : -0.35) : 0;
  // Sample the spine finely, by arc length.
  const pts = [];
  let len = 0, prev = cordAt(D, 0, slack);
  const NS = round(180 + D * 1.4);
  for (let i = 0; i <= NS; i++) {
    const u = i / NS, q = cordAt(D, u, slack);
    len += hypot(q[0] - prev[0], q[1] - prev[1]);
    pts.push({ u, x: q[0], y: q[1], s: len });
    prev = q;
  }
  const uB = carry >= 0 ? min(0.93, (carry + 1) / 4 + 0.04) : -9; // the swelling pushed ahead of the lump
  const out = pts.map((q, i) => {
    const n = pts[min(pts.length - 1, i + 1)], m = pts[max(0, i - 1)];
    const tx = n.x - m.x, ty = n.y - m.y, tl = hypot(tx, ty) || 1;
    const nx = -ty / tl, ny = tx / tl;
    // Twitch: the middle thrown sideways, nothing at either end.
    const w = tw * 2 * sin(PI * q.u) + 0.4 * sin(q.s * 0.12 + f * 2) * sin(PI * q.u);
    // Tapered: thin where it leaves the floor mouth, fat where it feeds the sac.
    let r = (1.5 + 2 * smooth(clamp(q.u * 1.15))) * (slack ? 0.85 : 1);
    if (carry >= 0) {
      r *= 1 + 0.6 * exp(-(((q.u - uB) / 0.035) ** 2)); // peristalsis: the gut swelling ahead
      r *= 1 - 0.3 * exp(-(((q.u - (uB - 0.09)) / 0.02) ** 2)); // and wrung tight behind
    }
    return { x: q.x + nx * w, y: q.y + ny * w, nx, ny, r, s: q.s, u: q.u };
  });
  const ks = len - 6; // where the knot sits, just outside the sac's skin
  // Ink rim first, a fatter one round the knot, then the tube shaded across its width.
  for (const q of out) p.circle(q.x, q.y, q.r + 1, INK);
  for (const q of out) if (abs(q.s - ks) < 2) p.circle(q.x, q.y, q.r + 2.2, INK);
  for (const q of out) {
    const lit = q.nx * LX + q.ny * LY > 0 ? 1 : -1; // which side of the normal faces the light
    const ring = q.s % 5.5, crease = ring < 0.9, ridge = ring >= 0.9 && ring < 1.7;
    for (let k = -q.r; k <= q.r + 0.01; k += 0.5) {
      const v = (k / q.r) * lit; // -1 shadow side, 1 lit side
      let i = round(3.4 + v * 1.7 - abs(k / q.r) * 0.7) - slack;
      if (crease && abs(v) < 0.9) i = 1 + (v > 0.3 ? 1 : 0) - slack;
      else if (ridge && v > -0.2) i += 1;
      p.px(q.x + q.nx * k, q.y + q.ny * k, FL[clamp(i, 1, 6)]);
    }
  }
  // One unbroken wet highlight down its lit side.
  for (const q of out) {
    if (q.u < 0.04) continue;
    const lit = q.nx * LX + q.ny * LY > 0 ? 1 : -1, o = max(0.6, q.r - 1);
    p.px(q.x + q.nx * lit * o, q.y + q.ny * lit * o, slack ? FL[5] : FL[7]);
  }
  // The knot where it plugs into the sac: a puckered sphincter, stitched round with gut-thread.
  const kq = out.reduce((a, b) => (abs(b.s - ks) < abs(a.s - ks) ? b : a));
  const tx = -kq.ny, ty = kq.nx; // along the cord
  for (let k = -kq.r - 1.2; k <= kq.r + 1.2; k += 0.5) {
    const v = k / (kq.r + 1.2);
    for (const a of [-1, 0, 1]) p.px(kq.x + kq.nx * k + tx * a, kq.y + kq.ny * k + ty * a, FL[a === 0 ? (abs(v) > 0.6 ? 4 : 5) : 3]);
  }
  for (const j of [-1, 0, 1]) {
    const bx = kq.x + kq.nx * j * (kq.r * 0.7), by = kq.y + kq.ny * j * (kq.r * 0.7);
    p.line(bx - tx * 1.6 - kq.nx * 0.8, by - ty * 1.6 - kq.ny * 0.8, bx + tx * 1.6 + kq.nx * 0.8, by + ty * 1.6 + kq.ny * 0.8, slack ? THREAD[0] : THREAD[1]);
    p.px(bx + tx * 1.6, by + ty * 1.6, slack ? THREAD[1] : THREAD[2]);
  }
  // Drips off its underside: falling while it carries, hanging when it is spent.
  if (carry >= 0 || slack)
    for (let j = 0; j < 3; j++) {
      const uu = slack ? 0.3 + j * 0.2 : clamp(uB - 0.05 - j * 0.12 + rand(j, D, 4) * 0.04, 0.2, 0.92);
      const q = out[floor(uu * (out.length - 1))];
      if (q.y > -20) continue;
      const below = q.ny > 0 ? 1 : -1; // the normal's downward side
      if (abs(q.ny) < 0.5) continue;
      const bx = q.x + q.nx * below * q.r, by = q.y + q.ny * below * q.r;
      const L = 2 + floor(rand(j, D, 5) * 3);
      for (let k = 1; k <= L; k++) p.px(bx, by + k, k === L ? CRIM : WINE);
      if (!slack) {
        // A drop already let go, falling.
        const fall = 4 + ((carry * 3 + j * 5) % 9);
        p.px(bx, by + L + fall, CRIM);
        p.px(bx, by + L + fall - 1, WINE);
      } else p.px(bx, by + L + 1, INK);
    }
}

const cord1 = {
  id: 'god.cord1', size: [56, 128], origin: [7, 125], fps: 8, frames: 7, light: 0.5,
  draw(p, t) { cord(p, 40, fr(t, 8)); },
};
const cord3 = {
  id: 'god.cord3', size: [128, 128], origin: [4, 125], fps: 8, frames: 7, light: 0.5,
  draw(p, t) { cord(p, 120, fr(t, 8)); },
};

// ─────────────────────────────────────────── the swallowed lump ───────────────────────────────────────────
const bolus = {
  id: 'god.bolus', size: [20, 20], origin: [10, 10], fps: 10, frames: 2, loop: true, light: 0.7,
  draw(p, t) {
    const f = fr(t, 10) % 2;
    // A gob of the sun through the stretched gut wall: ink rim, a translucent crimson membrane, a white-hot core.
    const ax = f ? 7.4 : 6.4, ay = f ? 6.2 : 7.4, tilt = f ? 0.3 : -0.3;
    p.shade(-9, -9, 9, 9, (x, y, o) => {
      const xr = x * cos(tilt) + y * sin(tilt), yr = -x * sin(tilt) + y * cos(tilt);
      const e = sqrt((xr / ax) ** 2 + (yr / ay) ** 2);
      if (e > 1) return;
      if (e > 0.82) return INK;
      o.l = GOLD;
      o.k = 0.5 * (1 - e);
      if (e > 0.62) return mix(CRIM, ORNG, x < 0 && y < 0 ? 0.6 : 0);
      if (e > 0.4) return ORNG;
      return e > 0.2 ? GOLD : HOT;
    });
    // Veins of the gut wall drawn tight over it.
    p.line(-4, -5 + f, 3, 4 - f, WINE);
    p.line(4, -3, 2 - f, 5, WINE);
    p.px(-3, -3, HOT);
    p.px(-2, -3, HOT);
    p.glow(0, 0, 9, ORNG, 0.35);
  },
};

export const ANIMS = [maw, air, cord1, cord3, bolus];
