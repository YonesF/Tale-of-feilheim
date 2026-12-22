// The Forgotten Guardian's bane (T-165): the hand still remembers. Written frame by frame on PixelFX core: the seal's
// warning bands, the branded stroke (white-hot at the pen, then held hot and weeping until the iron is lifted, then
// crusting black), the scab it leaves (hairline fractures, popping blisters, tallow strings, flakes falling to ash), the
// caul of hide across the gate's inside (weeping strands, the press, the sear, the burnt tatters), the coal of his ember
// heart that is the pen, the tear in his breastplate it is ripped from, the blister at every corner and the sword's
// point driven into the sand. src/game/combat/banes/guardian.ts places them.
import { Particles, Lights, P, Rng, sparkle, clamp, hex, rand, noise, noise2, ease } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, min, max, floor, round, hypot, atan2 } = Math;
const H = hex;

// ── Colour: his amber and ember on a dark ink; raw hide, tallow and char for the brand ────────────────────────────
const INK = H('#1a1014');
const DEEP = H('#4a2a22');
const RED = H('#8c3a2a');
const AMBER = H('#f6b462');
const GOLD = H('#fde3a0');
const WHITE = H('#fff6d2');
const ORANGE = H('#e0702e');
const RAW = ['#3a0c12', '#6e1c20', '#a3302c', '#cf4f3e', '#ec8668'].map(H);
const WET = H('#ffc4a8');
const TALLOW = ['#6e5030', '#b48c52', '#e6cc88', '#fff2c4'].map(H);
const CRUST = ['#140c0e', '#24161a', '#3a2420', '#57382c', '#7c5a48'].map(H);
const ASH = ['#3c3538', '#5e5558', '#857b78', '#aca29a'].map(H);
const STONE = ['#24222a', '#3c3a44', '#58565f', '#77757c', '#9a989c'].map(H);
const TRIM = ['#5a3a12', '#a0702a', '#e0b050'].map(H);
const FIRE = [RED, ORANGE, AMBER, GOLD, WHITE];

/** Keeps whatever an animation paints inside its own canvas. */
function clip(p, [w, h], [ox, oy]) {
  if (p.clipped) return p;
  const x0 = round(p.tx) - ox, y0 = round(p.ty) - oy;
  const inside = (sx, sy) => sx >= x0 && sy >= y0 && sx < x0 + w && sy < y0 + h;
  const put = p.put, add = p.add, bl = p.blendPx;
  p.put = function (sx, sy, c, a) { if (inside(sx, sy)) put.call(this, sx, sy, c, a); };
  p.add = function (sx, sy, c, k) { if (inside(sx, sy)) add.call(this, sx, sy, c, k); };
  p.blendPx = function (sx, sy, c, a) { if (inside(sx, sy)) bl.call(this, sx, sy, c, a); };
  p.clipped = true;
  return p;
}

/** An animation drawn frame by frame: fn(p, f) for its frame f. */
const frames = (id, size, origin, fps, n, fn, o = {}) => ({
  id, size, origin, fps, frames: n, light: o.light ?? 0.55, seed: o.seed ?? 1, loop: Boolean(o.loop),
  draw(p, t) { fn(clip(p, size, origin), min(n - 1, round(t * fps))); },
});

// ── The stroke, painted in its own frame: s along the way the pen went, r across (-4..3 the 8 px band) ────────────
const LEN_H = 44;
const LEN_V = 49;
const SPEED = 300;
const TAU = 0.28;

class Band {
  constructor(len) {
    this.len = len;
    this.s0 = -8;
    this.r0 = -9;
    this.w = len + 16;
    this.h = 20;
    this.c = new Uint32Array(this.w * this.h);
    this.k = new Float32Array(this.w * this.h);
  }
  i(s, r) {
    s = floor(s) - this.s0;
    r = floor(r) - this.r0;
    return s < 0 || r < 0 || s >= this.w || r >= this.h ? -1 : r * this.w + s;
  }
  set(s, r, c, k = 0) {
    const i = this.i(s, r);
    if (i >= 0 && c) {
      this.c[i] = c;
      this.k[i] = k;
    }
  }
  get(s, r) {
    const i = this.i(s, r);
    return i < 0 ? 0 : this.c[i];
  }
  /** A 1 px ink rim round everything painted. */
  outline(c = INK) {
    const add = [];
    for (let r = this.r0; r < this.r0 + this.h; r++)
      for (let s = this.s0; s < this.s0 + this.w; s++) {
        if (this.get(s, r)) continue;
        if (this.get(s - 1, r) || this.get(s + 1, r) || this.get(s, r - 1) || this.get(s, r + 1)) add.push([s, r]);
      }
    for (const [s, r] of add) this.set(s, r, c);
  }
  /** Onto the painter through map(s, r) -> [x, y]; light where k > 0. */
  blit(p, map, light = 1) {
    for (let r = this.r0; r < this.r0 + this.h; r++)
      for (let s = this.s0; s < this.s0 + this.w; s++) {
        const i = this.i(s, r);
        const c = this.c[i];
        if (!c) continue;
        const [x, y] = map(s, r);
        p.px(x, y, c);
        if (this.k[i] > 0) p.light(x, y, c, this.k[i] * light);
      }
  }
}

const MAP_H = (s, r) => [s, r];
const MAP_DOWN = (s, r) => [r, -LEN_V + s];
const MAP_UP = (s, r) => [r, -s];

/** Whether (s, r) lies in the band with its rounded caps. */
const inBand = (len, s, r) => {
  if (r < -4 || r > 3 || s < -4 || s >= len + 4) return false;
  const edge = r === -4 || r === 3;
  return !(edge && (s < -2 || s >= len + 2));
};

/**
 * The warning band: raw hide marked for the iron, never a bright fill (a filled bright band is reserved for what hurts,
 * guardian.ink-*). Stage 0 a raw weal pricked with punctures; 1 the weal swelling, its lip lit in dashes; 2 a dark
 * swollen weal with a hot gold rim; 3 the same with a white rim (the last pulse). Barbs of pinched, puckered skin lean
 * the way the pen will go (h only).
 */
function ghost(B, stage, barbs, from = -99) {
  const len = B.len;
  for (let r = -4; r <= 3; r++)
    for (let s = -4; s < len + 4; s++) {
      if (!inBand(len, s, r) || s < from) continue;
      // Mottling in patches, not per pixel, so the barbs and punctures read on it.
      const n = noise2(s * 0.22, r * 0.45, 70);
      const g = noise(s * 0.35, 71);
      let c = 0;
      if (stage === 0) {
        // A raw weal, wet along its top: where the iron will bite.
        c = r === -3 ? (g > 0.25 ? WET : RAW[4]) : r >= -2 && r <= 1 ? (n > 0.3 ? RAW[3] : RAW[2]) : r === -4 ? RAW[2] : RAW[1];
      } else if (stage === 1) {
        // Swelling: the lip catches the heat in dashes.
        const dash = ((s + 400) % 7) < 4;
        c = r === -4 ? (dash ? AMBER : RAW[3]) : r === -3 ? (g > 0.3 ? WET : RAW[4]) : r >= -2 && r <= 1 ? (n > 0.3 ? RAW[3] : RAW[2]) : r === 3 && dash ? ORANGE : RAW[1];
      } else {
        // Swollen dark, the rim hot: gold (2), white (3) on top, a darker ember rim underneath.
        c = r === -4 ? (stage === 3 ? WHITE : GOLD) : r === 3 ? (stage === 3 ? AMBER : ORANGE) : r === -3 ? RAW[2] : n > 0.25 ? RAW[0] : RAW[1];
      }
      B.set(s, r, c, r === -4 && stage >= 2 ? (stage === 3 ? 0.45 : 0.25) : 0);
    }
  if (stage === 0) {
    // Paired punctures, irregular: a dark pit and the lit pixel of its lip.
    for (let s = 2; s < len; s += 7) {
      const j = floor(hs(s, 0, 71) * 3) - 1;
      const x = s + j;
      if (x < from) continue;
      for (const r of [-2, 0]) {
        B.set(x, r, INK);
        B.set(x - 1, r - 1, GOLD);
      }
    }
  }
  if (barbs && stage >= 1)
    for (let cx = 6; cx < len; cx += 11) {
      if (cx - 3 < from) continue;
      // A pinch of skin: lit lips folding toward a dark pit, a wet drip run on downstream.
      const lip = stage === 3 ? GOLD : stage === 2 ? AMBER : WET;
      const low = stage >= 2 ? RAW[3] : RAW[1];
      const fold = [[-3, -3], [-2, -2], [-1, -1], [-1, 0], [-2, 1], [-3, 2]];
      for (const [ds, r] of fold) {
        B.set(cx + ds + 1, r, INK);
        B.set(cx + ds, r, r < 0 ? lip : low);
      }
      B.set(cx, -1, INK);
      // The drip it weeps, run on downstream.
      B.set(cx + 1, -1, WET);
      B.set(cx + 1, 0, WET);
      B.set(cx + 2, 0, stage >= 2 ? WET : RAW[4]);
      B.set(cx + 3, 0, RAW[4]);
    }
}

/** Little hashes for a tile's own marks (the same in every frame of it). */
const hs = (s, r, n = 0) => rand(floor(s) + 101, floor(r) + 37, n);

/** The burning stroke where age(s) >= 0 (seconds since the pen passed); crust where age >= TAU. */
function burn(B, age, salt) {
  const len = B.len;
  for (let r = -4; r <= 3; r++)
    for (let s = -4; s < len + 4; s++) {
      if (!inBand(len, s, r)) continue;
      const a = age(clamp(s, 0, len));
      if (a < 0) continue;
      if (a >= TAU) {
        B.set(s, r, crustAt(s, r, salt, 1 - clamp((a - TAU) / 0.25)));
        continue;
      }
      const h = clamp(1 - a / TAU + 0.07 * noise(s * 0.45, salt));
      const edge = r === -4 || r === 3;
      const wall = r === -3 || r === 2;
      let c, k = 0;
      if (edge) {
        // The hide either side, raw and lifting into blisters as it cools.
        c = h > 0.55 ? RAW[4] : RAW[3];
        if (h < 0.6 && r === -4 && hs(s, r, salt) < 0.28) c = TALLOW[2];
        if (r === 3) c = h > 0.55 ? RAW[3] : RAW[2];
        k = h * 0.15;
      } else if (wall) {
        c = h > 0.72 ? AMBER : h > 0.45 ? ORANGE : h > 0.22 ? RAW[3] : RAW[2];
        if (r === 2 && h < 0.5) c = RAW[1];
        k = h * 0.35;
      } else {
        c = h > 0.84 ? WHITE : h > 0.66 ? GOLD : h > 0.5 ? AMBER : h > 0.34 ? ORANGE : h > 0.16 ? RAW[3] : RAW[2];
        // Weeping: wet glints and dark pits in the raw groove.
        if (h < 0.4 && r === -2 && hs(s, r, salt + 3) < 0.3) c = WET;
        if (h < 0.3 && r === 1 && hs(s, r, salt + 5) < 0.25) c = RAW[0];
        k = h * 0.55;
      }
      B.set(s, r, c, k);
      if (edge && hs(s, r, salt + 20) < 0.2) {
        // The hide curling up off the stroke in ragged lifts, higher as it cools.
        const out = r < 0 ? -1 : 1;
        B.set(s, r + out, h > 0.55 ? RAW[4] : RAW[3], k * 0.5);
        if (hs(s, r, salt + 21) < 0.4 && h < 0.75) B.set(s + (r < 0 ? 1 : 0), r + 2 * out, r < 0 ? WET : RAW[2]);
      }
    }
}

/**
 * A cooling crust pixel: char under a pale, calcified rim along its top (the left side of a column), so the scab still
 * reads on the Colosseum's dark brick; hairline fractures with a dim ember seam while fresh.
 */
function crustAt(s, r, salt, fresh = 0) {
  if (crack(s, r, salt)) return fresh > 0.3 && r > -4 && r < 3 ? RED : r === -4 ? ASH[1] : INK;
  if (r === -4) return hs(s, r, salt + 9) < 0.45 ? ASH[3] : ASH[2];
  if (r === -3) return hs(s, r, salt + 11) < 0.35 ? ASH[2] : hs(s, r, salt + 12) < 0.5 ? ASH[1] : CRUST[4];
  if (r === 3) return CRUST[1];
  const n = hs(s, r, salt + 13);
  return n < 0.07 ? ASH[1] : n < 0.2 ? CRUST[3] : r === 2 ? CRUST[1] : CRUST[2];
}

/** The ember seams in the cracks stay lit this much through the whole hold (scab frame 1). */
const SEAM = 0.4;

/** Hairline fractures: a few jagged cross cracks and one that wanders along the band. */
function crack(s, r, salt) {
  const n = 4;
  for (let i = 0; i < n; i++) {
    const at = 3 + floor(i * 12.5 + rand(i, salt, 7) * 9);
    const x = at + round(noise(r * 0.6 + i * 3, salt) * 2.2);
    const top = rand(i, salt, 8) < 0.5 ? -4 : -1;
    const bot = rand(i, salt, 9) < 0.5 ? 3 : 0;
    if (floor(s) === x && r >= top && r <= bot) return true;
  }
  const y = round(noise(s * 0.16, salt + 2) * 1.6) - 1;
  return floor(r) === y && noise(s * 0.27, salt + 4) > 0.2;
}

/** Hanging strings of tallow under a horizontal stroke (len along s), longer with sag. */
function drips(B, sag, salt, kind = 'tallow') {
  for (let i = 0; i < 4; i++) {
    const s = 4 + floor(rand(i, salt, 3) * (B.len - 6));
    const L = round((1 + rand(i, salt, 5) * 3) * sag);
    if (L < 1) continue;
    for (let j = 0; j < L; j++) B.set(s, 5 + j, j === L - 1 ? (kind === 'tallow' ? TALLOW[2] : RAW[3]) : kind === 'tallow' ? TALLOW[1] : RAW[2]);
    if (L >= 3) B.set(s, 5 + L, kind === 'tallow' ? TALLOW[3] : WET);
  }
}

/** Each band raster is worked out once, when this module loads (they are the slow part: noise in every pixel). */
const memo = (fn) => {
  const m = new Map();
  return (...a) => {
    const k = a.join(',');
    if (!m.has(k)) m.set(k, fn(...a));
    return m.get(k);
  };
};

// ── The warning bands ──
const ghostBand = memo((len, f, h) => {
  const B = new Band(len);
  ghost(B, f, h);
  // A column is an incision sewn shut: crossed stitch pairs, a pale knot where they cross, their ends through the hide.
  if (!h)
    for (let s = 4; s < LEN_V - 2; s += 8) {
      for (let r = -5; r <= 4; r++) {
        if (r === -1 || r === 0) continue;
        const o = round((r + 0.5) * 0.45);
        B.set(s + o, r, INK);
        B.set(s - o, r, INK);
      }
      B.set(s, -1, TALLOW[2]);
      B.set(s, 0, f >= 2 ? TALLOW[3] : TALLOW[1]);
    }
  B.outline();
  return B;
});

// A faint ember breath only on the last pulse; otherwise the warning stays a dark band (what glows, burns).
const GHOST_H = frames('guardian.ghost-h', [56, 24], [6, 10], 8, 4, (p, f) => {
  ghostBand(LEN_H, f, 1).blit(p, MAP_H);
  if (f === 3) p.glowLine(0, -3, LEN_H, -3, 4, ORANGE, 0.16);
});

const GHOST_V = frames('guardian.ghost-v', [16, 64], [8, 58], 8, 4, (p, f) => {
  ghostBand(LEN_V, f, 0).blit(p, MAP_DOWN);
  if (f === 3) p.glowLine(-3, -LEN_V, -3, 0, 4, ORANGE, 0.16);
});

// ── The burning stroke: draw-on by the pen's progress, then hot, then the crust sweeping after it ──
/** Ages along a tile: for draw-on frames the pen at L, for later ones e seconds after it left the far end. */
const drawOn = (len, j) => {
  const L = (len * (j + 1)) / 3;
  return { L, age: (s) => (s <= L ? (L - s) / SPEED : -1) };
};
const after = (len, e) => ({ L: len, age: (s) => e + (len - s) / SPEED });

function specOf(len, f) {
  let spec;
  if (f < 3) spec = drawOn(len, f);
  else if (f < 5) spec = after(len, f === 3 ? 0.03 : 0.1);
  else {
    // The crust front a quarter, then three quarters of the way along.
    const sc = len * (f === 5 ? 0.3 : 0.75);
    spec = { L: len, age: (s) => TAU + (sc - s) / SPEED };
  }
  return spec;
}

const inkBand = memo((len, f, salt) => {
  const B = new Band(len);
  const spec = specOf(len, f);
  // What the pen has not reached yet stays marked.
  if (spec.L < len) ghost(B, 2, len === LEN_H, spec.L);
  burn(B, spec.age, salt);
  B.outline();
  return B;
});

function inkFrame(p, len, map, f, salt) {
  const spec = specOf(len, f);
  inkBand(len, f, salt).blit(p, map);
  // Light along what burns, hottest at the newest end.
  const hot = (s) => clamp(1 - spec.age(s) / TAU);
  for (let s = 0; s < spec.L; s += 4) {
    const k = hot(s);
    if (k <= 0) continue;
    const [x, y] = map(s, -0.5);
    p.glow(x, y, 5 + k * 3, k > 0.6 ? GOLD : AMBER, 0.12 + k * 0.22);
  }
  if (f === 3 || f === 4) {
    const e = f - 3;
    for (let i = 0; i < 3; i++) {
      // Greasy smoke curling up off the hide, and steam: 1 px wisps that rise and lean.
      const s = floor(((i + 0.3 + rand(i, salt, 30) * 0.5) * len) / 3);
      const side = len === LEN_H || i % 2 === 0 ? -5 : 4;
      const [x, y] = map(s, side);
      const rise = 2 + e * 2 + floor(rand(i, salt, 31) * 2);
      for (let j = 0; j < 4; j++) {
        const sx = x + round(sin(j * 1.4 + i * 2 + e) * 1.2) + (len === LEN_H ? 0 : side < 0 ? -1 : 1) * (j > 1 ? 1 : 0);
        p.blend(sx, y - rise - j, j < 2 ? ASH[3] : ASH[2], 0.9 - j * 0.15);
      }
    }
    if (len === LEN_H)
      for (let i = 0; i < 3; i++) {
        // Fat running off its underside: a string of tallow, cooling as it lengthens.
        const s = 5 + floor(rand(i, salt, 33) * (len - 10));
        const L = 2 + floor(rand(i, salt, 34) * 2) + e;
        for (let j = 0; j < L; j++) p.px(s, 4 + j, j === L - 1 ? TALLOW[3] : j === 0 ? TALLOW[1] : TALLOW[2]);
      }
  }
  if (f < 3) {
    // The iron's bite at the head of the stroke.
    const [x, y] = map(spec.L, -0.5);
    sparkle(p, x, y, 3, WHITE, GOLD, 0.6);
    p.glow(x, y, 8, GOLD, 0.5);
  }
}

// Draw-on 0..2 and held hot 3..4 (the iron stays on until it is pressed; then the scab takes over at once).
const INK_H = frames('guardian.ink-h', [56, 24], [6, 10], 10, 5, (p, f) => inkFrame(p, LEN_H, MAP_H, f, 3), { light: 0.6 });
// 0..4 drawn downward (the far post, the sword), 5..9 upward (the near post).
const INK_V = frames('guardian.ink-v', [16, 64], [8, 58], 10, 10, (p, f) => inkFrame(p, LEN_V, f < 5 ? MAP_DOWN : MAP_UP, f % 5, f < 5 ? 5 : 6), { light: 0.6 });

// ── The scab: whole and cracking, blisters popping, flaking, ash, a stain ──
const scabBand = memo((len, f, horiz, air) => {
  const B = new Band(len);
  const salt = horiz ? 3 : 5;
  if (f <= 1) {
    for (let r = -4; r <= 3; r++) for (let s = -4; s < len + 4; s++) if (inBand(len, s, r)) B.set(s, r, crustAt(s, r, salt, f === 0 ? 0.5 : SEAM));
    // Blisters along its top edge: swelling (0), burst into dark craters (1).
    for (let i = 0; i < 3; i++) {
      const s = 6 + i * floor(len / 3) + floor(rand(i, salt, 21) * 6);
      if (f === 0) {
        B.set(s, -5, TALLOW[2]);
        B.set(s + 1, -5, TALLOW[1]);
        B.set(s, -6, TALLOW[3]);
        B.set(s - 1, -4, TALLOW[1]);
        B.set(s + 2, -4, TALLOW[1]);
      } else {
        B.set(s, -4, INK);
        B.set(s + 1, -4, INK);
        B.set(s, -3, RAW[1]);
        B.set(s - 1, -5, CRUST[4]);
        B.set(s + 2, -5, CRUST[4]);
        // The next ones up: pale caps of fat still swelling between the burst ones.
        const c = s + floor(len / 6);
        if (c < len - 1) {
          B.set(c, -5, TALLOW[2]);
          B.set(c + 1, -5, TALLOW[1]);
          B.set(c, -6, TALLOW[3]);
        }
      }
    }
    if (horiz && air) drips(B, f === 0 ? 1 : 1.6, salt);
    B.outline();
    if (horiz && !air)
      // The sand under it scorched brown-black, a ragged stain.
      for (let s = -3; s < len + 3; s++) for (let r = 5; r <= 6; r++) if (r === 5 ? hs(s, r, 40) < 0.8 : (s + f) % 2 === 0 && hs(s, r, 41) < 0.6) B.set(s, r, r === 5 ? CRUST[1] : CRUST[2]);
    return B;
  }
  // Flaking: the crust lifts in curling scales (pale where they lift), drops away, and leaves a stain.
  const keep = f === 2 ? -0.25 : f === 3 ? 0.18 : 2;
  const N = (s, r) => noise2(s * 0.2, r * 0.3, salt + 17);
  for (let r = -4; r <= 3; r++)
    for (let s = -4; s < len + 4; s++) {
      if (!inBand(len, s, r)) continue;
      if (N(s, r) > keep) {
        // A scale still clinging: its edge lifts pale where the one above it has gone.
        const lifted = r > -4 && N(s, r - 1) <= keep;
        B.set(s, r, lifted ? ASH[2] : f === 3 ? (r === -4 ? ASH[2] : r === -3 ? ASH[1] : CRUST[1]) : crustAt(s, r, salt, 0));
      } else if (r > -3 && r < 2 && (f < 4 || (s + r) % 2 === 0)) B.set(s, r, f === 4 ? CRUST[1] : CRUST[0]);
    }
  if (f < 4) B.outline();
  return B;
});

function scabFrame(p, len, map, f, horiz, air = true) {
  const salt = horiz ? 3 : 5;
  scabBand(len, f, horiz ? 1 : 0, air ? 1 : 0).blit(p, map, f <= 1 ? 0.6 : 0);
  if (f <= 1) {
    if (f === 1)
      for (let i = 0; i < 3; i++) {
        // Motes out of the popped blisters.
        const s = 6 + i * floor(len / 3) + floor(rand(i, salt, 21) * 6);
        const [x, y] = map(s + 1, -8 - i);
        p.px(x, y, i % 2 ? ASH[3] : TALLOW[2]);
      }
    return;
  }
  // Scales on their way down, grey, tumbling.
  for (let i = 0; i < 7; i++) {
    const s = 2 + floor(rand(i, salt, 60) * (len - 4));
    const d = (f - 2) * 7 + 3 + floor(rand(i, salt, 61) * 6);
    const [x, y] = horiz ? map(s, 4 + d) : map(s + d * 0.6, (i % 2 ? 6 : -7));
    if (!horiz && s + d * 0.6 > len + 3) continue;
    p.px(x, y, f === 4 ? ASH[1] : ASH[2]);
    if (f < 4 && i % 2) p.px(x + 1, y, ASH[1]);
  }
}

const SCAB_H = frames('guardian.scab-h', [56, 24], [6, 10], 3, 5, (p, f) => scabFrame(p, LEN_H, MAP_H, f, true), { light: 0.4 });
const SCAB_V = frames('guardian.scab-v', [16, 64], [8, 58], 3, 5, (p, f) => scabFrame(p, LEN_V, MAP_DOWN, f, false), { light: 0.4 });

// ── The caul: the hide across the gate's inside, one half (the post at its left, the sword at its right) ──────────
// Drawn from the sand (y 0) to the lintel's underside (y -49), between a post's band (x -40) and the sword's (x 39).
// 0: the warning, strands of tallow and sinew weeping across the gate between its strokes, a film in the corners;
// 1: the iron pressed, the whole half a white-hot sheet of hide; 2: the sear, raw hide blistering and burning through;
// 3: what is left, charred tatters hanging off the lintel and the posts, ash falling. Only 1 and 2 are ever live.
const CW = 40;
const CT = 49;
/** The strands: from (x0, y0) to (x1, y1), sagging this far. */
const STRANDS = [
  [-40, -42, 39, -38, 9],
  [-31, -49, 9, -49, 13],
  [-40, -22, -8, -49, 4],
  [39, -20, 16, -49, 4],
  [-40, -9, 39, -27, 7],
  [-40, -31, 39, -12, 6],
  [20, -49, 39, -40, 3],
];
const strandAt = ([x0, y0, x1, y1, sag], u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + sin(PI * u) * sag];

function caulWeb(p) {
  // A film of hide in the top corners, thin enough to see the sand through.
  for (const [cx, side] of [[-40, 1], [39, -1]])
    for (let y = -CT; y < -CT + 12; y++)
      for (let i = 0; i < 12 - (y + CT); i++) {
        const x = cx + side * i;
        const n = noise2(x * 0.3, y * 0.3, 77);
        if (n > -0.35) p.blend(x, y, n > 0.3 ? RAW[2] : RAW[1], 0.55);
      }
  STRANDS.forEach((st, k) => {
    const n = 160;
    let px0 = null;
    for (let i = 0; i <= n; i++) {
      const [x, y] = strandAt(st, i / n);
      const X = round(x), Y = round(y);
      if (px0 && px0[0] === X && px0[1] === Y) continue;
      px0 = [X, Y];
      p.px(X, Y + 1, RAW[1]);
      p.px(X, Y, hs(X, Y, k) < 0.1 ? WET : hs(X, Y, k + 9) < 0.3 ? RAW[3] : TALLOW[1]);
    }
    // Beads of fat sliding down the sag, and a drop or two hanging off it.
    for (let j = 0; j < 2; j++) {
      const u = 0.3 + 0.4 * rand(j, k, 90);
      const [x, y] = strandAt(st, u);
      p.px(round(x), round(y), TALLOW[3]);
      p.px(round(x) + 1, round(y), TALLOW[2]);
      const L = 1 + floor(rand(j, k, 91) * 4);
      for (let i = 1; i <= L; i++) p.px(round(x), round(y) + i, i === L ? TALLOW[2] : TALLOW[1]);
    }
  });
}

function caulPress(p) {
  p.shade(-CW, -CT, CW - 1, 0, (x, y, o) => {
    const edge = min(x + CW, CW - 1 - x, y + CT, -y);
    // Skin under the iron: pores in rows, veins of amber, the middle white.
    const vein = abs(noise2(x * 0.22, y * 0.22, 9)) < 0.055;
    const pore = (x * 3 + y * 7) % 11 === 0 && noise2(x * 0.5, y * 0.5, 4) > -0.2;
    const core = clamp(edge / 14) * (0.75 + 0.25 * noise2(x * 0.1, y * 0.1, 5));
    o.k = 0.3 + core * 0.4;
    if (edge < 1) return INK;
    if (edge < 2) return ORANGE;
    if (vein) return core > 0.6 ? AMBER : ORANGE;
    if (pore) return core > 0.5 ? GOLD : AMBER;
    return core > 0.62 ? WHITE : core > 0.3 ? GOLD : AMBER;
  });
  // The strands it was warned by, burnt white into the sheet.
  for (const st of STRANDS)
    for (let i = 0; i <= 30; i++) {
      const [x, y] = strandAt(st, i / 30);
      p.px(round(x), round(y), WHITE);
    }
  p.glow(0, -CT / 2, 30, GOLD, 0.45);
}

const BLISTERS = Array.from({ length: 9 }, (_, i) => [round(-33 + rand(i, 1, 80) * 66), round(-44 + rand(i, 2, 80) * 38), 1.2 + rand(i, 3, 80) * 1.8]);
const HOLES = Array.from({ length: 5 }, (_, i) => [round(-30 + rand(i, 4, 80) * 60), round(-38 + rand(i, 5, 80) * 30), 1.5 + rand(i, 6, 80) * 1.5]);

function caulSear(p) {
  p.shade(-CW, -CT, CW - 1, 0, (x, y, o) => {
    const edge = min(x + CW, CW - 1 - x, y + CT, -y);
    for (const [hx, hy, r] of HOLES) {
      const d = hypot(x - hx, (y - hy) * 1.2);
      // Burning through: a black hole with a lit, curling lip.
      if (d < r) return INK;
      if (d < r + 1.2) {
        o.k = 0.5;
        return d < r + 0.6 ? GOLD : ORANGE;
      }
    }
    const crackle = abs(noise2(x * 0.2, y * 0.2, 13)) < 0.05;
    const n = noise2(x * 0.16, y * 0.16, 14);
    o.k = 0.12;
    if (edge < 1) return INK;
    if (crackle) {
      o.k = 0.45;
      return edge > 6 ? GOLD : ORANGE;
    }
    if (edge < 3) return RAW[1];
    if (hs(x, y, 82) < 0.03) return WET;
    return n > 0.35 ? RAW[4] : n > -0.1 ? RAW[3] : n > -0.5 ? RAW[2] : RAW[1];
  });
  for (const [bx, by, r] of BLISTERS)
    p.shade(bx - r - 1, by - r - 1, bx + r + 1, by + r + 1, (x, y) => {
      // A pustule of lymph: a raw pink rim, a sagging pale-yellow sac, a wet highlight, a dark seep under it.
      const d = hypot(x - bx, (y - by) * 1.15);
      if (d > r + 1) return;
      if (d > r) return y > by ? RAW[0] : RAW[4];
      const lit = -((x - bx) * 0.6 + (y - by) * 0.8) / r;
      if (lit > 0.4 && d < r * 0.55) return WHITE;
      return lit > 0.1 ? TALLOW[3] : lit > -0.4 ? TALLOW[2] : WET;
    });
  // Fat running out of the bottom of it onto the sand.
  for (let i = 0; i < 6; i++) {
    const x = round(-34 + rand(i, 7, 80) * 68);
    p.px(x, 1, TALLOW[2]);
    p.px(x + 1, 1, TALLOW[1]);
  }
  p.glow(0, -CT / 2, 24, ORANGE, 0.3);
}

function caulTatters(p) {
  // Charred tatters off the lintel, ragged, a few still with an ember at the tip.
  for (let i = 0; i < 10; i++) {
    const x0 = round(-37 + i * 8 + rand(i, 8, 80) * 4);
    const L = 5 + floor(rand(i, 9, 80) * 18);
    const w = 2 + floor(rand(i, 10, 80) * 2);
    for (let j = 0; j < L; j++) {
      const sway = round(sin(j * 0.35 + i) * (j / L) * 2);
      const ww = max(1, round(w * (1 - j / (L + 2))));
      for (let k = 0; k < ww; k++) p.px(x0 + sway + k, -CT + j, k === 0 ? ASH[2] : j % 3 === 0 ? CRUST[3] : CRUST[2]);
      p.px(x0 + sway + ww, -CT + j, INK);
    }
    const tip = -CT + L;
    p.px(x0 + round(sin(L * 0.35 + i) * 2), tip, i % 3 === 0 ? RED : ASH[1]);
  }
  // Shreds still clinging to the post and the sword.
  for (const [x, side] of [[-40, 1], [39, -1]])
    for (let i = 0; i < 4; i++) {
      const y = round(-40 + i * 11 + rand(i, 11, 80) * 4);
      const L = 3 + floor(rand(i, 12, 80) * 5);
      for (let j = 0; j < L; j++) p.px(x + side * j, y + floor(j / 2), j === L - 1 ? ASH[1] : CRUST[2]);
    }
  // Ash coming down, and the sand under it scorched.
  for (let i = 0; i < 16; i++) p.px(round(-38 + rand(i, 13, 80) * 76), round(-40 + rand(i, 14, 80) * 40), i % 3 ? ASH[2] : ASH[3]);
  for (let x = -38; x < 38; x++) if (hs(x, 0, 84) < 0.7) p.px(x, 0, hs(x, 1, 85) < 0.3 ? CRUST[2] : CRUST[1]);
  for (let i = 0; i < 3; i++) p.disc(-20 + i * 20, -30 - i * 4, 4, ASH[1], 0.25);
}

const CAUL = frames('guardian.caul', [80, 52], [40, 50], 10, 4, (p, f) => [caulWeb, caulPress, caulSear, caulTatters][f](p), { light: 0.55 });

// ── The coal: a beating lump of his ember heart, veined, torn vessels on top, tallow dripping ──
function heart(p, f, x0 = 0, y0 = 0, big = 1, spit = false) {
  const beat = [0.0, 1, 0.55, 0.15, 0.05, 0][f];
  const sc = (1 + beat * 0.16) * big;
  const R = (a) => (5.3 + 0.7 * sin(3 * a + 1) + 0.4 * sin(5 * a + 2)) * sc;
  // Torn vessels first, so the lump overlaps their roots.
  const stub = (ax, ay, bx, by, w) => {
    p.beam(x0 + ax, y0 + ay, x0 + bx, y0 + by, w + 2, INK);
    p.beam(x0 + ax, y0 + ay, x0 + bx, y0 + by, w, RAW[3]);
    p.line(x0 + ax - 1, y0 + ay, x0 + bx - 1, y0 + by, RAW[4]);
    // The torn mouth of the vessel: a pale lip round a dark hole.
    p.px(x0 + bx - 1, y0 + by - 1, RAW[4]);
    p.px(x0 + bx + 1, y0 + by - 1, RAW[4]);
    p.px(x0 + bx, y0 + by - 1, INK);
    p.px(x0 + bx, y0 + by, RAW[0]);
  };
  stub(-1, -4, -3, -9 - beat, 2);
  stub(2, -4, 4, -8 - beat * 0.5, 1.5);
  // Sinew fibres trailing, twitching.
  for (let i = 0; i < 2; i++) {
    const ph = f / 6 + i * 0.4;
    const pts = [];
    for (let j = 0; j <= 5; j++) pts.push([x0 - 5 - j * 0.9, y0 + 2 + i * 2 + j * 0.8 + sin(ph * 6.28 + j) * 0.9]);
    p.polyline(pts, i ? RAW[2] : RAW[3]);
  }
  p.shade(x0 - 10, y0 - 10, x0 + 10, y0 + 10, (x, y) => {
    const dx = x - x0, dy = (y - y0) / 1.08, d = hypot(dx, dy), a = atan2(dy, dx), rr = R(a);
    if (d > rr + 1) return;
    if (d > rr) return INK;
    const u = d / rr;
    const lit = -(dx * 0.55 + dy * 0.83) / rr;
    // Fissures of the ember inside, brightest as it beats.
    const fis = abs(noise2(x * 0.55 + 3, y * 0.55, 11));
    const heat = (1 - u) * (0.75 + beat * 0.5);
    if (fis < 0.075 && u < 0.85) return heat > 0.6 ? WHITE : heat > 0.4 ? GOLD : heat > 0.2 ? AMBER : ORANGE;
    // Veins over the muscle.
    if (abs(noise2(x * 0.8, y * 0.8, 4)) < 0.07 && u > 0.35) return RAW[0];
    if (u < 0.22) return beat > 0.4 ? WHITE : GOLD;
    const i = clamp(floor(2 + lit * 2.2 + (1 - u) * 1.2), 1, 4);
    return lit > 0.55 && u > 0.6 ? WET : RAW[i];
  });
  // A bead of tallow forming underneath and dropping away.
  const by = y0 + R(PI / 2) * 1.08;
  if (f <= 3) {
    const L = [1, 1, 2, 3][f];
    for (let j = 0; j < L; j++) p.px(x0 + 1, by + j, j === L - 1 ? TALLOW[2] : TALLOW[1]);
  } else {
    p.px(x0 + 1, by, TALLOW[1]);
    p.px(x0 + 1, by + 2 + (f - 4) * 2, TALLOW[3]);
    p.px(x0 + 1, by + 3 + (f - 4) * 2, TALLOW[2]);
  }
  if (spit) {
    // Fat spitting off it, and a wisp of greasy smoke.
    for (let i = 0; i < 4; i++) {
      const ph = (f / 6 + i / 4) % 1;
      const a = -PI / 2 + (rand(i, 3) - 0.5) * 2.6;
      const d = 7 + ph * 4;
      const x = x0 + cos(a) * d, y = y0 + sin(a) * d + ph * ph * 3;
      p.px(x, y, ph < 0.3 ? WHITE : ph < 0.6 ? AMBER : RED);
      if (ph < 0.5) p.px(x - cos(a), y - sin(a), ORANGE);
    }
    const ph = f / 6;
    p.disc(x0 + 1 + sin(ph * 6.28) * 1.5, y0 - 8 - ph * 2, 2 + ph, ASH[1], 0.35 * (1 - ph * 0.7));
  }
  p.glow(x0, y0, 11, AMBER, 0.24 + beat * 0.22);
  p.glow(x0, y0, 5, WHITE, 0.25 + beat * 0.3);
}

const COAL = frames('guardian.coal', [24, 24], [12, 12], 16, 6, (p, f) => heart(p, f, 0, 0, 1.18, true), { loop: true, light: 0.7 });

// ── The tear: his breastplate splits and the coal is ripped out on its sinew (faces right) ──
// Five frames: the seam, the coal bared in the split, pulled out on its sinew, the sinew snapping, the stubs.
const TEAR = frames('guardian.tear', [32, 32], [16, 16], 15, 5, (p, g) => {
  const f = [0, 2, 3, 4, 5][g];
  const gap = [0, 1.5, 3, 3.5, 3.5, 3][f];
  // The plate's edges peeled back either side of the split (his own breastplate lies under this).
  if (f >= 1)
    for (const side of [-1, 1]) {
      const x = side * (gap / 2 + 1);
      for (let y = -7; y <= 7; y++) {
        const j = round(sin(y * 1.9 + side) * 0.9) + (abs(y) > 5 ? side : 0);
        p.px(x + j + side, y, INK);
        if ((y + 9) % 3) p.px(x + j, y, y < -2 ? STONE[4] : STONE[3]);
        else p.px(x + j, y, RAW[2]);
      }
    }
  // The split: a white-hot seam that opens onto the ember behind.
  for (let y = -7; y <= 7; y++) {
    const x = round(sin(y * 1.3) * 0.8);
    if (gap < 1) {
      p.px(x, y, abs(y) < 5 ? WHITE : GOLD);
    } else {
      for (let dx = -floor(gap / 2); dx <= floor(gap / 2); dx++) p.px(x + dx, y, abs(dx) < gap / 2 - 0.5 ? (abs(y) < 4 ? GOLD : AMBER) : ORANGE);
    }
  }
  p.glowLine(0, -7, 0, 7, 4 + gap * 1.5, AMBER, 0.3 + gap * 0.08);
  // Molten drips running down out of the split.
  if (f >= 1) for (let i = 0; i < 2; i++) p.line(i ? 1 : -1, 6, i ? 1 : -1, 7 + f * (i ? 1 : 0.7), i ? AMBER : ORANGE);
  if (f === 2) heart(p, 0, 2, 0);
  if (f === 3) {
    // Pulled out, still tied in by sinew.
    for (let i = 0; i < 3; i++) p.line(1, -2 + i * 2, 7, -1 + i, i === 1 ? RAW[3] : RAW[2]);
    heart(p, 2, 9, 0);
  }
  if (f === 4) {
    // The sinew snaps: curled ends, a spit of sparks and fat.
    p.polyline([[1, -2], [3, -3], [4, -5]], RAW[3]);
    p.polyline([[1, 2], [3, 3], [3, 5]], RAW[2]);
    sparkle(p, 6, 0, 4, WHITE, GOLD, 0.7);
    for (let i = 0; i < 5; i++) p.px(6 + cos(i * 1.3 - 1.6) * (4 + i % 2), sin(i * 1.3 - 1.6) * (4 + i % 3), i % 2 ? TALLOW[2] : RAW[3]);
    heart(p, 1, 12, -1);
  }
  if (f === 5) {
    // Gone: the stubs hang out of the split and twitch.
    p.polyline([[1, -2], [3, -1], [3, 1]], RAW[3]);
    p.polyline([[1, 2], [2, 4], [1, 6]], RAW[2]);
  }
}, { light: 0.6 });

// ── The corner: the iron presses, a blister swells under it and pops with a spit of fat ──
const CORNER = frames('guardian.corner', [24, 24], [12, 12], 16, 3, (p, g) => {
  const f = g + 1;
  if (f <= 1) {
    const r = f === 0 ? 4.5 : 6.5;
    p.shade(-r - 1, -r - 1, r + 1, r + 1, (x, y) => {
      const d = hypot(x, y);
      if (d > r + 1) return;
      if (d > r) return INK;
      const lit = -(x * 0.6 + y * 0.8) / r;
      if (d > r - 1.2) return RAW[2];
      if (d > r - 2.4) return RAW[4];
      if (lit > 0.5 && d < r * 0.55 && d > r * 0.2) return WHITE;
      if (abs(noise2(x * 0.7, y * 0.7, 8)) < 0.09) return RAW[3];
      return lit > 0.2 ? TALLOW[2] : lit > -0.3 ? RAW[4] : RAW[3];
    });
    p.glow(0, 0, 9, AMBER, 0.25);
    return;
  }
  // Burst: torn skin curling back, fat spat outward, the crater weeping.
  const R = f === 2 ? 6 : 7.5;
  p.ellipse(0, 0, R - 1, R - 1, INK);
  p.ellipse(0, 0, R - 2.5, R - 2.5, f === 2 ? RAW[3] : RAW[1]);
  if (f === 2) p.ellipse(0, 0, 2, 2, WHITE);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 2 * PI + 0.4;
    const fx = cos(a) * R, fy = sin(a) * R;
    p.line(fx, fy, fx + cos(a + 0.9) * 2, fy + sin(a + 0.9) * 2, i % 2 ? CRUST[3] : RAW[2]);
    p.px(fx + cos(a + 0.9) * 2, fy + sin(a + 0.9) * 2, INK);
  }
  // Fat spat out of it: streaks to 11 px and heavy droplets that fall back.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * PI + 1.1 + rand(i, 50) * 0.4;
    const d0 = 7.5, d = f === 2 ? 10 + rand(i, 51) * 1.5 : 11;
    const x = cos(a) * d, y = sin(a) * d + (f === 3 ? 2 : 0);
    if (f === 2) p.line(cos(a) * d0, sin(a) * d0, x, y, i % 3 ? TALLOW[2] : WET);
    p.px(x, y, f === 2 ? TALLOW[3] : TALLOW[1]);
  }
  for (let i = 0; i < 3; i++) {
    // Droplets: 2 px blobs.
    const a = -PI / 2 + (i - 1) * 1.1 + rand(i, 52) * 0.3;
    const d = f === 2 ? 9 : 10.5;
    const x = round(cos(a) * d), y = round(sin(a) * d + (f === 3 ? 3 : 0));
    p.px(x, y, TALLOW[3]);
    p.px(x + 1, y, TALLOW[2]);
    p.px(x, y + 1, TALLOW[1]);
  }
  if (f === 2) {
    sparkle(p, 0, 0, 5, WHITE, GOLD, 0.7);
    p.glow(0, 0, 11, GOLD, 0.45);
  } else {
    p.disc(1, -4, 3, ASH[1], 0.35);
    p.glow(0, 0, 7, RED, 0.25);
  }
}, { light: 0.6 });

// ── The seal's mark: the sword's hilt over its column ──
const HILT = frames('guardian.hilt', [16, 10], [8, 8], 1, 1, (p) => {
  // A crossguard and grip of old Order bronze: plain metal, outlined, nothing like a band of hide.
  p.rect(-7, -3, 15, 4, INK);
  p.rect(-6, -2, 13, 2, TRIM[1]);
  p.rect(-6, -2, 13, 1, TRIM[2]);
  p.px(-6, -1, TRIM[0]);
  p.px(6, -1, TRIM[0]);
  p.rect(-2, -8, 5, 6, INK);
  p.rect(-1, -7, 3, 5, TRIM[0]);
  p.rect(-1, -7, 1, 5, STONE[3]);
  p.px(0, -6, TRIM[1]);
  p.px(0, -4, TRIM[1]);
  p.rect(-1, -7, 3, 1, TRIM[2]);
  p.px(0, -1, STONE[4]);
}, { light: 0.2 });

// ── The plunge: the sword's point drives into the sand, which ruptures in curling charred-skin flaps ──
const PLUNGE = {
  id: 'guardian.plunge', size: [64, 48], origin: [32, 40], fps: 18, frames: 6, light: 0.65, seed: 8,
  create(o) {
    const R = new Rng(o.seed);
    const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, GOLD, AMBER, ORANGE, RED] });
    const lights = new Lights();
    lights.add(0, -4, 30, GOLD, 0.9, 0.3);
    for (let i = 0; i < 16; i++) {
      const a = -PI / 2 + R.range(-1.15, 1.15), sp = R.range(70, 150);
      ps.spawn(P.SPARK, R.range(-2, 2), -2, cos(a) * sp * 0.6, sin(a) * sp, R.range(0.15, 0.3));
    }
    for (let i = 0; i < 6; i++) ps.spawn(P.EMBER, R.range(-6, 6), -3, R.range(-25, 25), R.range(-60, -30), R.range(0.25, 0.33), AMBER);
    // Fat flung out: heavy pale droplets on low arcs.
    const fat = Array.from({ length: 9 }, (_, i) => ({ vx: (i % 2 ? 1 : -1) * R.range(30, 85), vy: -R.range(40, 110), s: R.chance(0.4) ? 2 : 1 }));
    // Flaps of charred skin round the wound.
    const flaps = Array.from({ length: 8 }, (_, i) => ({ side: i % 2 ? 1 : -1, r: 5 + (i >> 1) * 3.2 + R.range(0, 1.5), len: R.range(3, 5) }));
    let t = 0;
    return {
      update(dt) {
        t += dt;
        ps.update(dt);
        lights.update(dt);
      },
      draw(p) {
        clip(p, [64, 48], [32, 40]);
        const u = clamp(t / 0.28);
        // The wound in the sand: a dark mouth, weeping, its rim raw.
        const rx = 6 + 5 * ease.outCubic(u);
        p.ellipse(0, 1, rx + 1, 3, INK);
        p.ellipse(0, 1, rx, 2, t < 0.12 ? ORANGE : RAW[1]);
        p.ellipse(0, 1, rx * 0.5, 1, t < 0.12 ? GOLD : RAW[0]);
        // The hilt-shaped char scar burnt into the sand either side: black, its edge calcified pale.
        p.rect(-rx - 5, 3, 2 * rx + 10, 2, INK);
        p.rect(-rx - 4, 3, 2 * rx + 8, 1, CRUST[1]);
        p.rect(-2, 3, 5, 4, INK);
        p.rect(-1, 4, 3, 2, CRUST[0]);
        for (let i = 0; i < 2 * rx + 10; i += 3) p.px(-rx - 5 + i, 2, i % 2 ? ASH[3] : ASH[2]);
        // A puddle of fat on the near side, sizzling, pale enough to show on the sand.
        p.ellipse(5, 5, 5, 1.5, TALLOW[1]);
        p.ellipse(5, 5, 4, 1, TALLOW[2]);
        p.px(4, 4, TALLOW[3]);
        p.px(7, 5, TALLOW[3]);
        if (t >= 0.2) p.px(3 + floor(t * 40) % 5, 3, WET);
        // Flaps: torn up, curling outward, falling back limp.
        for (const fl of flaps) {
          const lift = sin(PI * clamp(t / 0.3)) * fl.len * (t < 0.3 ? 1 : 0.35) + (t >= 0.3 ? 1 : 0);
          const bx = fl.side * fl.r * (0.6 + 0.4 * ease.outCubic(u));
          const tx = bx + fl.side * (1 + lift * 0.6), ty = -lift;
          p.line(bx, 0, tx, ty, INK);
          p.line(bx, -0.01 - 1, tx, ty - 1, CRUST[3]);
          p.px(tx, ty - 1, RAW[3]);
        }
        if (t < 0.06) {
          // Hero frame: the strike's white column and flash.
          p.rect(-1, -36, 3, 36, WHITE);
          p.rect(-2, -20, 5, 20, GOLD);
          sparkle(p, 0, -1, 11, WHITE, GOLD, 0.9);
          p.ellipse(0, 0, 15, 3, GOLD);
          p.ellipse(0, 0, 10, 2, WHITE);
          p.glow(0, -6, 22, GOLD, 0.8);
        }
        for (const d of fat) {
          const x = d.vx * t, y = min(0, -4 + d.vy * t + 475 * t * t);
          if (t < 0.05) continue;
          p.px(x, y, y >= 0 ? TALLOW[1] : TALLOW[3]);
          if (d.s > 1) p.px(x + 1, y, TALLOW[2]);
        }
        if (t > 0.1 && t < 0.25) {
          const k = clamp((t - 0.1) / 0.25);
          p.disc(-3, -5 - k * 10, 3 + k * 3, ASH[1], 0.4 * (1 - k * 0.6));
          p.disc(4, -4 - k * 7, 2 + k * 3, ASH[0], 0.35 * (1 - k * 0.6));
        }
        ps.draw(p);
        lights.draw(p);
      },
    };
  },
};

// Work every band out now, so that drawing a frame only lays it down.
for (let f = 0; f < 4; f++) {
  ghostBand(LEN_H, f, 1);
  ghostBand(LEN_V, f, 0);
}
for (let f = 0; f < 5; f++) {
  inkBand(LEN_H, f, 3);
  inkBand(LEN_V, f, 5);
  inkBand(LEN_V, f, 6);
}
for (let f = 0; f < 5; f++) {
  scabBand(LEN_H, f, 1, 1);
  scabBand(LEN_V, f, 0, 1);
}

export const ANIMS = [GHOST_H, GHOST_V, INK_H, INK_V, SCAB_H, SCAB_V, CAUL, COAL, TEAR, CORNER, PLUNGE, HILT];
