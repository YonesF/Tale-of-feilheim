// The Cinder Wyrm's bane (T-165), "It comes to a head", written frame by frame on PixelFX core: the marks painted on
// the sand where each slag boil will burst (its whole stepped dome, skirt and core, with one, two or three molten pips
// for the beat it goes on), the blister (a cracked ash seed swelling into a long low welt of cooked skin over boiling slag,
// veined, whiteheads on its crown, a wyrmling kicking the length of it, so wide that neighbours all but meet), the bursts (a white tear, a spout of slag-pus up the core, a low sheet
// sloshed out to the skirt, the skin flaps torn back, drops and steam), and the remains (a crater of peeled skin with
// the half-cooked wyrmling twitching in it, steam, a splash of slag cooling from red to black glass to ash).
// src/game/combat/banes/wyrm.ts hurts with the same sizes.
import { Rng, hex, noise, noise2, rand, bolt, forks, WHITE } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, ceil, round, pow, exp } = Math;

// The wyrm's own colours: charred scales, the molten belly from deep red to its pale eye, its ash; the boil's cooked skin.
const CH = hex('#140e0e');
const SC = ['#140e0e', '#2c1e1c', '#4a302a', '#6b443a'].map(hex);
const EM = ['#4a2a22', '#9c3c1e', '#e0742e', '#f6b462', '#fde3a0', '#fff2cf'].map(hex);
const ASH = ['#2b2624', '#4a4340', '#6e6560'].map(hex);
const FLESH = ['#3a1c18', '#5e2a20', '#8a3f2a', '#b5603c', '#d98a5a'].map(hex);
/** A cold glint on black slag glass, and its pale highlight (it must read on the dark wall's foot). */
const GLASS = hex('#8a7c84');
const SHEEN = hex('#b9aab0');

/** The boils by size (px): as in src/game/combat/banes/wyrm.ts. W x H the ripe welt (its footprint is marked on the sand), R and hs the skirt's half-reach
 * and height, c and hc the core's half-width and height; n its pips (the beat it bursts on). */
const SIZES = {
  s: { W: 30, H: 8, R: 22, hs: 8, c: 11, hc: 18, n: 1 },
  m: { W: 44, H: 9, R: 34, hs: 9, c: 16, hc: 22, n: 2 },
  l: { W: 52, H: 10, R: 46, hs: 10, c: 22, hc: 26, n: 3 },
};

const coreProf = (u) => (u >= 1 ? 0 : pow(1 - pow(u, 2.4), 0.45));
const skirtProf = (u) => (u >= 1 ? 0 : pow(1 - pow(u, 6), 0.5));
/** The stepped dome's height over x: the tall core over the wide low skirt. */
const domeTop = (z, x) => max(z.hc * coreProf(abs(x) / z.c), z.hs * skirtProf(abs(x) / z.R));

/** A glow kept inside the canvas B = [x0, y0, x1, y1]. */
function glowIn(p, B, x, y, r, c, k) {
  const m = min(x - B[0], B[2] - x, y - B[1], B[3] - y) - 1;
  if (m >= 1.5) p.glow(x, y, min(r, m), c, k);
}
const inB = (B, x, y) => x >= B[0] && x < B[2] && y >= B[1] && y < B[3];

// ── The mark ────────────────────────────────────────────────────────────────────
// The whole burst to come, on the sand: its stepped dome edged in char and a molten amber line, and inside it the ground
// seared like skin: a thin festering wash, pocked, and a network of hairline fractures running out from the seed, lit
// from below. The pips over the apex say which beat it goes on. Frames 0-1 the dim warning (the cracks gathering),
// 2-3 the bright flare as the strike nears, 4 'ripe': white-hot, shown in flickers just before its own beat.
const GROW = [0.42, 0.68, 1, 1, 1];
function markOf(id, z) {
  const w = 2 * z.R + 8, ox = z.R + 4, oy = z.hc + 11, h = z.hc + 14;
  const B = [-ox, -oy, w - ox, h - oy];
  const inn = (x, y) => {
    const hy = -(y + 0.5);
    return hy > 0 && hy < domeTop(z, x + 0.5);
  };
  // How deep each pixel lies inside the dome (1 at its edge), or how far outside it (-1, -2), once.
  const D = [];
  const depth = new Map();
  for (let y = B[1]; y < 0; y++)
    for (let x = B[0]; x < B[2]; x++) {
      const i = inn(x, y);
      let d = i ? 4 : 0;
      for (let r = 1; r <= 3 && (i ? d === 4 : d === 0); r++)
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++) {
            if (max(abs(dx), abs(dy)) !== r) continue;
            if (i && !inn(x + dx, y + dy) && d === 4) d = r;
            if (!i && r <= 2 && inn(x + dx, y + dy) && d === 0) d = -r;
          }
      if (d) {
        D.push([x, y, d, (noise2(x * 0.22, y * 0.3, 40 + z.n) + 1) / 2, rand(x * 13 + y, 61 + z.n)]);
        if (d >= 2) depth.set(`${x},${y}`, d);
      }
    }
  // The fractures: seeded jagged lines from the seed out toward the rim (the skirt's ends too), forking; each pixel
  // keeps how far along its crack it lies (0 at the seed, 1 at the tip), so the network can grow frame by frame.
  const FR = new Map();
  {
    const R = new Rng(30 + 7 * z.n);
    const lay = (pts, p0, p1) => {
      let L = 0;
      const seg = [];
      for (let i = 1; i < pts.length; i++) {
        const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        seg.push(l);
        L += l;
      }
      let run = 0;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = max(1, ceil(seg[i - 1] * 2));
        for (let j = 0; j <= n; j++) {
          const x = floor(ax + ((bx - ax) * j) / n), y = floor(ay + ((by - ay) * j) / n);
          const key = `${x},${y}`;
          if (!depth.has(key)) continue;
          const pr = p0 + (p1 - p0) * ((run + (seg[i - 1] * j) / n) / (L || 1));
          if (!FR.has(key) || FR.get(key)[2] > pr) FR.set(key, [x, y, pr]);
        }
        run += seg[i - 1];
      }
    };
    const n = 6 + 2 * z.n, ends = [];
    for (let i = 0; i < n; i++) {
      const u = ((i + R.range(0.25, 0.75)) / n) * 2 - 1;
      const tx = u * (abs(u) > 0.45 ? z.R - 3 : z.c * 1.1);
      const ty = -max(1.5, domeTop(z, tx) * R.range(0.45, 0.85));
      const main = bolt(R, R.range(-1.5, 1.5), -2, tx, ty, { jag: 0.3, depth: 3 });
      ends.push(main[floor(main.length * 0.6)]);
      lay(main, 0, 0.7 + R.range(0, 0.25));
      for (const fk of forks(R, main, { count: 2, len: 4 + z.n * 2, jag: 0.35, spread: 1 })) lay(fk, 0.4, 0.95);
    }
    // cross-cracks between neighbouring runs, so it reads as a crazed web of skin, not a tree
    for (let i = 1; i < ends.length; i++) {
      const [ax, ay] = ends[i - 1], [bx, by] = ends[i];
      if (R.chance(0.75)) lay(bolt(R, ax, ay, bx, by, { jag: 0.35, depth: 2 }), 0.55, 1);
    }
  }
  const cracks = [...FR.values()];
  return {
    id: `wyrm.mark-${id}`, size: [w, h], origin: [ox, oy], fps: 8, frames: 5, loop: true,
    draw(p, t) {
      const f = round(t * 8) % 5, bright = f >= 2, ripe = f === 4, ph = f % 2, G = GROW[f];
      glowIn(p, B, 0, -z.hs * 0.5, z.R * 0.55, EM[2], ripe ? 0.4 : bright ? 0.26 : 0.1);
      glowIn(p, B, 0, -z.hc * 0.55, z.c * 1.1, EM[3], ripe ? 0.45 : bright ? 0.28 : 0.1);
      // the sand under it seared: a char seam, embers in it
      for (let x = -z.R - 1; x < z.R + 1; x++) {
        p.px(x, 0, CH);
        const e = rand(x, 5 + z.n);
        p.px(x, 1, bright && e < 0.22 ? EM[1] : e < 0.6 ? SC[1] : CH);
      }
      for (const [x, y, d, nz, rr] of D) {
        if (d < 0) {
          // the char outline, two pixels: it reads on the pale sand and against the dark wall
          p.px(x, y, CH);
          continue;
        }
        if (d === 1) p.px(x, y, ripe ? WHITE : bright ? EM[5] : EM[3]);
        else if (d === 2) p.blend(x, y, ripe ? EM[5] : bright ? EM[3] : EM[2], ripe ? 0.9 : bright ? 0.6 : 0.42);
        else {
          // inside: a thin festering wash, mottled, pocked with dark blisters of seared skin
          if (ripe) p.blend(x, y, nz > 0.5 ? EM[5] : EM[4], 0.62);
          else p.blend(x, y, nz > 0.55 ? EM[2] : EM[1], (bright ? 0.3 : 0.2) + 0.12 * nz);
          if (rr < 0.025 && d >= 4) p.blend(x, y, CH, ripe ? 0.3 : 0.55);
          else if (rr > 0.985 && d >= 4) p.blend(x, y, EM[4], bright ? 0.6 : 0.3);
        }
      }
      // the welt's footprint: how far the skin will lift, a raw seam along the sand with a hot tick at either end
      for (let x = -z.W / 2; x < z.W / 2; x++) p.px(x, -1, ripe ? EM[5] : bright ? EM[4] : (x & 1) ? EM[3] : EM[2]);
      for (const sd of [-1, 1]) {
        const sx = sd > 0 ? z.W / 2 : -z.W / 2 - 1;
        for (let y = -5; y < 0; y++) {
          p.px(sx, y, ripe ? WHITE : bright ? EM[5] : EM[4]);
          p.px(sx + sd, y, CH);
        }
      }
      // the fractures, gathering out from the seed: lit from the slag below, a hot point at each growing tip
      for (const [x, y, pr] of cracks) {
        if (pr > G) continue;
        const tip = G < 1 && pr > G - 0.08;
        const c = ripe ? (pr < 0.5 ? WHITE : EM[5]) : tip ? EM[4] : bright ? (pr < 0.4 || (x + y + ph) % 5 === 0 ? EM[4] : EM[3]) : pr < 0.35 ? EM[3] : EM[2];
        p.px(x, y, c);
      }
      // the pips: one, two or three molten drops over the apex, the beat it goes on
      const py = -(z.hc + 5);
      for (let i = 0; i < z.n; i++) {
        const x = (i - (z.n - 1) / 2) * 6;
        p.circle(x, py, 2.7, CH);
        p.circle(x, py, 1.7, ripe ? WHITE : bright ? EM[4] : EM[3]);
        p.px(x - 1, py - 1, bright ? WHITE : EM[5]);
        glowIn(p, B, x, py, 5, ripe ? EM[4] : EM[3], ripe ? 0.8 : bright ? 0.5 : 0.25);
      }
      // threads of steam off the hot sand, as the flare comes
      if (bright)
        for (let i = 0; i < 3; i++) {
          const x0 = (i - 1) * z.c * 0.8 + (f === 3 ? 1 : 0), y0 = -domeTop(z, x0) - 2;
          for (let j = 0; j < 8; j++) {
            const x = x0 + round(sin(j * 0.8 + f * 1.7 + i * 2) * 1.2), y = y0 - j;
            if (inB(B, x, y)) p.blend(x, y, EM[4], (ripe ? 0.7 : 0.5) * (1 - j / 8));
          }
        }
    },
  };
}

// ── The blister ─────────────────────────────────────────────────────────────────
// Frame 0: the seed, a cracked ash bump with molten veins. Frames 1-12: a long low welt 8 + 4k wide, 5 + ceil(0.7k)
// high, of cooked skin stretched over boiling slag, thinner and brighter as it swells; veins stand out on it, whiteheads
// ripen along its crown, and inside a half-formed wyrmling lies the length of it, the skin riding up over its coils
// (mirrored eight times a second in the game: it kicks). Its hurt box is always narrower and lower than the frame shown.
const VEINS = (() => {
  const R = new Rng(17), out = [];
  for (let i = 0; i < 7; i++) {
    const x0 = R.range(-0.55, 0.55), x1 = x0 * 0.4 + R.range(-0.5, 0.5), y1 = R.range(0.45, 0.95);
    out.push({ pts: bolt(R, x0, 0.04, x1, y1, { jag: 0.28, depth: 3 }), at: i / 7 });
  }
  return out;
})();

function drawSeed(p) {
  const top = (x) => 5 * pow(max(0, 1 - pow(abs(x) / 4.5, 2)), 0.6);
  for (let x = -7; x < 7; x++) p.px(x, 0, abs(x + 0.5) < 6 ? ASH[0] : SC[1]);
  for (let y = -6; y < 0; y++)
    for (let x = -6; x < 6; x++) {
      const cx = x + 0.5, hy = -(y + 0.5), tp = top(cx);
      if (hy < tp) p.px(x, y, cx < -1.5 && hy > tp - 1.5 ? ASH[2] : cx > 1.5 || hy < 1 ? ASH[0] : ASH[1]);
      else if (hy < tp + 1 || (hy < 1 && abs(cx) < 5.5)) p.px(x, y, CH);
    }
  // a crack, molten inside, and a vein of it running down into the sand
  for (const [x, y, c] of [[-3, -2, EM[1]], [-2, -3, EM[2]], [-1, -3, EM[3]], [0, -4, EM[4]], [1, -3, EM[3]], [2, -2, EM[2]], [2, -1, EM[1]], [-1, -2, EM[1]]]) p.px(x, y, c);
  p.px(-4, 0, EM[1]);
  p.px(3, 0, EM[2]);
  p.glow(0, -3, 5, EM[3], 0.35);
}

function curled(p, cx, cy, rr, span, a0, body, belly, eye, fat = 1) {
  // a curled little serpent: thick at the head, thin to the tail, a molten seam on its inside
  const n = max(8, round(rr * 9));
  for (let i = n; i >= 0; i--) {
    const u = i / n, a = a0 + u * span, r = rr * (1 - 0.18 * u);
    const x = cx + cos(a) * r, y = cy + sin(a) * r * 0.85, th = (1.5 * (1 - u) + 0.55) * fat;
    p.circle(x, y, th, body);
    if (belly && i % 2 === 0 && u < 0.85) p.px(cx + cos(a) * (r - th * 0.6), cy + sin(a) * (r - th * 0.6) * 0.85, belly);
  }
  const hx = cx + cos(a0) * rr, hy = cy + sin(a0) * rr * 0.85;
  p.circle(hx, hy, (rr > 2.5 ? 1.8 : 1.3) * fat, body);
  if (eye) {
    const ex = hx + (cos(a0) > 0 ? 0 : -1);
    p.px(ex, hy - 1, eye);
    if (fat > 1 || fat === 0.75) p.px(ex + (cos(a0) > 0 ? 1 : -1), hy - 1, eye);
  }
}

// The welt's frames: k = 1..WELTS is drawn 8 + 4k px wide (src/game/combat/banes/wyrm.ts picks it from the body's width).
const WELTS = 12;
const weltW = (k) => 8 + 4 * k;
const weltH = (k) => 5 + ceil(0.7 * k);

function drawBlister(p, t) {
  const k = min(WELTS, round(t * 10));
  const B = [-30, -17, 30, 3];
  if (k === 0) return drawSeed(p);
  // Frames 1-12: a long low welt of cooked skin, blunt at its ends, stretched over boiling slag; the wyrmling inside
  // has uncurled the length of it and the skin rides up over its coils; veins, whiteheads ripening along its crown.
  const w = weltW(k), hw = w / 2, h = weltH(k), thin = k / WELTS;
  // the wyrmling's spine: a slow S along the welt, its head at +x; the skin is pushed up over each crest
  const L = hw * 0.78, amp = h * (0.1 + 0.06 * thin), sy = -h * 0.42;
  const spine = (x) => sy - sin((x / L) * PI * 1.25 + 0.6) * amp;
  const crest = (x) => (k >= 4 && abs(x) < L ? max(0, -sin((x / L) * PI * 1.25 + 0.6) - 0.55) * 2.6 * thin : 0);
  const top = (x) => h * pow(max(0, 1 - pow(abs(x) / hw, 4)), 0.5) + crest(x);
  // the ash it has pushed up, torn round its foot
  for (let x = -hw - 2; x < hw + 2; x++) {
    p.px(x, 0, abs(x + 0.5) < hw - 1 ? CH : ASH[0]);
    if (abs(x + 0.5) > hw - 1.5) p.px(x, -1, ASH[1]);
  }
  p.px(-hw - 2, -1, ASH[2]);
  p.px(hw + 1, -1, ASH[0]);
  // the slag glows through the skin round the body inside, brighter as the skin thins
  const inner = (cx, hy) => {
    const d = abs(-hy - spine(cx)) / (h * 0.6), e = abs(cx) / hw;
    return max(0, 1 - d * d - pow(e, 6)) * (0.35 + 0.65 * thin);
  };
  const RAMP = [SC[1], FLESH[0], FLESH[1], FLESH[2], EM[2], EM[3], EM[4]];
  for (let y = -h - 4; y < 0; y++)
    for (let x = -hw - 1; x < hw + 1; x++) {
      const cx = x + 0.5, hy = -(y + 0.5), tp = top(cx);
      if (hy >= tp) {
        if (hy < tp + 1 || (abs(cx) < hw + 1 && hy < 1.5 && abs(cx) >= hw - 0.5)) p.px(x, y, CH);
        continue;
      }
      const e = tp - hy, lit = -(cx / hw) * 0.35 + (hy / h - 0.45) * 0.7;
      let v = 1.3 + inner(cx, hy) * (k >= 5 ? 6 : 5) + lit * 0.8;
      if (e < 1 || abs(cx) > hw - 1) {
        // the skin at its edge: from frame 3 so thin the slag shows through it as a bright rim
        if (k >= 3 && e < 1) {
          p.px(x, y, lit > -0.15 ? EM[4] : EM[3]);
          continue;
        }
        v = lit > 0.15 ? 3.4 : lit > -0.3 ? 2 : 0.5;
      }
      // seared blotches on the skin, darker
      if (noise2(cx * 0.3, hy * 0.45, 13) > 0.7 && e > 1.5) v -= 0.9;
      p.px(x, y, RAMP[max(0, min(6, floor(v)))]);
    }
  // veins standing out on the skin, dark across the glow, climbing from the sand
  for (const vn of VEINS) {
    if (thin < vn.at * 0.8) continue;
    for (const s of [-1, 1]) {
      const pts = vn.pts.map(([x, y]) => [x * hw * 0.55 + s * hw * 0.42, -y * h]);
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        if (-y1 > top(x1) - 1.2 || -y1 < 0.5 || abs(x1) > hw - 1.5) continue;
        p.line(x0, y0, x1, y1, inner(x1, -y1) > 0.35 ? FLESH[1] : SC[1]);
      }
    }
  }
  // the wyrmling, the length of it: a shadow at first, then a black body against the white-hot slag, a molten belly
  // seam, nubs of limbs, a pale eye at its blunt head
  if (k >= 2) {
    const body = k < 5 ? FLESH[0] : CH, th = 0.6 + 0.06 * k;
    for (let x = -L; x <= L; x += 0.5) {
      const u = (x + L) / (2 * L), y = spine(x), r = th * (0.45 + 0.75 * u);
      p.circle(x, y, r, body);
      if (k >= 5 && floor(x * 2) % 2 === 0 && u < 0.9) p.px(x, y + r - 0.2, EM[1]);
    }
    const hx = L + 0.5, hy = spine(L);
    p.circle(hx, hy, th + 0.9, body);
    if (k >= 4) {
      p.px(hx + 1, hy - 1, EM[5]);
      if (k >= 8) p.px(hx, hy - 1, EM[5]);
    }
    if (k >= 6)
      for (const fx of [-0.45, 0.1, 0.55]) {
        const x = fx * L, y = spine(x);
        p.px(x - 1, y + th + 1, body);
        p.px(x + 1, y - th - 1, body);
      }
  }
  // whiteheads ripening along its crown: a dark ring, yellow pus, a white point
  if (k >= 4)
    for (let i = 0, n = 1 + floor(k / 4); i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w * 0.7 + (i % 2 ? 2 : -2);
      const y = -floor(top(x)) - 0.5;
      p.circle(x, y, 1.5, FLESH[1]);
      p.circle(x, y, 0.9, EM[3]);
      p.px(x, y - 1, k >= 9 ? EM[5] : EM[4]);
    }
  // a wet gloss along its shoulder
  for (let i = 0; i < 2 + floor(k / 3); i++) {
    const x = -hw + 3 + i * 2.5;
    if (x < hw - 2) p.px(x, -top(x) + 1.5, i === 1 && k >= 5 ? WHITE : EM[5]);
  }
  glowIn(p, B, 0, -h * 0.45, 5 + k * 1.4, EM[3], 0.2 + 0.03 * k);
}

// ── The burst ───────────────────────────────────────────────────────────────────
// Five frames at 28 a second, all while it hurts: a white tear (the hero frame), then slag-pus heaving up the core while
// a low sheet of it sloshes out to the skirt, crust riding on it, the torn skin flapping back; globs, drops of slag and
// clots of black ichor flung beyond it, steam rising. Every frame fills the core and the skirt it hurts with.
const HS = [0.9, 1.06, 1.02, 0.97, 0.94];
const WS = [0.92, 1.0, 1.04, 1.02, 0.98];
const SR = [0.84, 0.99, 1.03, 1.03, 1.01];
const SH = [0.95, 1.12, 1.06, 0.96, 0.88];
const CREST = [0, 0.72, 0.86, 0.95, 1.0];
const FLAP = [0.25, 0.5, 0.75, 0.95, 1.1];

/** A torn flap of skin from its root (x0, y0), s the side, a its lean from upright, L its length: a separate petal of
 * cooked skin, its outer face lit, its raw underside dark, its tip charred. Returns its tip, or nothing if it would
 * leave the canvas. */
function flap(p, B, x0, y0, s, a, L) {
  const tx = x0 + s * sin(a) * L, ty = y0 - cos(a) * L + (a > 1.1 ? 1.5 : 0);
  if (!inB(B, tx - 2, ty - 2) || !inB(B, tx + 2, ty + 2) || !inB(B, x0 - 3, y0 - 3) || !inB(B, x0 + 3, y0 + 2)) return null;
  const ux = x0 - s * 1.2, uy = y0 - 1, lx = x0 + s * 1.8, ly = y0 + 1;
  p.tri(ux - s, uy - 1, lx + s, ly + 1, tx + s * 0.8, ty - 1, CH);
  p.tri(ux, uy, lx, ly, tx, ty, FLESH[3]);
  p.line(ux, uy, tx, ty, FLESH[4]);
  p.line(ux + s * 0.9, uy, tx, ty, FLESH[4]);
  p.line(lx, ly, tx, ty, CH);
  p.line(lx - s * 0.8, ly - 0.3, tx - s * 0.2, ty + 0.6, FLESH[1]);
  p.px(tx, ty, SC[1]);
  return [tx, ty];
}

function burstOf(id, z) {
  const w = 2 * z.R + 16, ox = z.R + 8, oy = z.hc + 16, h = z.hc + 20;
  const B = [-ox, -oy, w - ox, h - oy];
  return {
    id: `wyrm.burst-${id}`, size: [w, h], origin: [ox, oy], fps: 28, frames: 5, seed: 3 + z.n,
    create(o) {
      const R = new Rng(o.seed);
      const drops = [];
      for (let i = 0; i < 8 + 5 * z.n; i++) {
        const fromCore = i % 3 !== 2;
        const s = R.sign();
        drops.push(fromCore
          ? { x: R.range(-z.c * 0.6, z.c * 0.6), y: -z.hc * R.range(0.55, 0.95), vx: R.range(-1, 1) * (35 + 18 * z.n), vy: -R.range(70, 150), dark: R.chance(0.3), big: R.chance(0.35) }
          : { x: s * z.R * R.range(0.55, 0.9), y: -z.hs * 0.8, vx: s * R.range(30, 80), vy: -R.range(40, 90), dark: R.chance(0.4), big: false });
      }
      for (const d of drops) {
        d.px = d.x;
        d.py = d.y;
      }
      const clots = [];
      for (let i = 0; i < 2 + z.n; i++) clots.push({ x: R.range(-z.c * 0.7, z.c * 0.7), y: -z.hc * R.range(0.2, 0.7), r: R.range(0.9, 1.6), vy: R.range(8, 20) });
      const bubbles = [];
      for (let i = 0; i < 2 + z.n; i++) bubbles.push({ x: R.range(-z.c * 0.6, z.c * 0.6), y: -z.hc * R.range(0.3, 0.7), r: R.range(1.2, 2), pop: R.int(2, 4) });
      const globs = [];
      for (let i = 0; i < 2 + z.n; i++) globs.push({ x: R.range(-z.c * 0.5, z.c * 0.5), vx: R.range(-30, 30), vy: -R.range(90, 140), r: R.range(1.3, 2.2 + z.n * 0.3) });
      const crust = [];
      for (let i = 0; i < 3 + 2 * z.n; i++) crust.push({ u: R.range(0.3, 0.92) * R.sign(), w: R.range(2, 4 + z.n) });
      // the tear up the hero frame's white dome: a jagged split
      const split = bolt(R, R.range(-1, 1), -1.5, R.range(-2, 2), -z.hc * 0.88, { jag: 0.3, depth: 3 });
      const fling = R.sign();
      const puffs = [];
      for (let i = 0; i < 4 + 2 * z.n; i++) puffs.push({ x: R.range(-1, 1) * z.R * 0.85, y: -z.hs - R.range(0, 4), r: R.range(2, 3.5 + z.n * 0.5), vy: -R.range(30, 60), at: R.range(0.02, 0.08) });
      let t = 0;
      return {
        update(dt) {
          t += dt;
          for (const d of drops) {
            d.px = d.x;
            d.py = d.y;
            d.vy += 520 * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
          }
          for (const q of puffs) if (t > q.at) q.y += q.vy * dt;
        },
        draw(p) {
          const f = min(4, round(t * 28));
          const hero = f === 0;
          glowIn(p, B, 0, -z.hc * 0.5, z.hc * 0.9, EM[3], hero ? 0.85 : 0.6 - f * 0.08);
          for (const s of [-1, 1]) glowIn(p, B, s * z.R * 0.6, -z.hs * 0.5, z.R * 0.45, EM[2], 0.4 - f * 0.05);
          const Tc = (cx) => z.hc * HS[f] * coreProf(abs(cx) / (z.c * WS[f])) * (1 + (hero ? 0 : 0.07 * sin(cx * 0.75 + f * 1.9) + 0.04 * sin(cx * 1.9 - f)));
          const Ts = (cx) => {
            const u = abs(cx) / (z.R * SR[f]);
            return z.hs * SH[f] * skirtProf(u) + (f ? z.hs * 0.3 * exp(-(((u - CREST[f]) / 0.1) ** 2)) * (u < 1 ? 1 : 0) : 0);
          };
          // the sand under it scorched
          for (let x = -ceil(z.R * SR[f]) - 1; x < ceil(z.R * SR[f]) + 1; x++) {
            p.px(x, 0, CH);
            if (rand(x, 9) < 0.5) p.px(x, 1, SC[1]);
          }
          const X = ceil(z.R * 1.07) + 1, Y = ceil(z.hc * 1.15) + 2;
          // the core's and the skirt's heights, column by column
          const TC = [], TS = [];
          for (let x = -X; x < X; x++) {
            TC.push(Tc(x + 0.5));
            TS.push(Ts(x + 0.5));
          }
          for (let y = -Y; y < 0; y++)
            for (let x = -X; x < X; x++) {
              const cx = x + 0.5, hy = -(y + 0.5), tc = TC[x + X], ts = TS[x + X], tp = max(tc, ts);
              if (hy > tp + 1) continue;
              if (hy >= tp) {
                if (hy < tp + 1 && tp > 0.4) p.px(x, y, hero ? EM[3] : CH);
                continue;
              }
              const e = tp - hy, core = tc >= ts, ax = abs(cx);
              let heat;
              if (hero) {
                // the skin stretched white over the slag: its edge still flesh, the sheet just spilling out red-orange
                if (core) p.px(x, y, e < 1 ? FLESH[4] : e < 2 || hy < z.hc * 0.22 ? EM[4] : hy < z.hc * 0.4 ? EM[5] : WHITE);
                else p.px(x, y, e < 1.2 ? EM[3] : hy < 1.5 ? EM[1] : EM[2]);
                continue;
              }
              if (!core) {
                // the skirt: a low wet sheet of slag-pus, red-orange, gloss streaks running along its top edge
                const n = (noise2(cx * 0.22, (hy + f * 1.5) * 0.4, 21 + z.n) + 1) / 2;
                let c = n > 0.64 ? EM[2] : n < 0.26 ? EM[0] : EM[1];
                if (e < 1.2) c = (floor(cx + f * 2) & 7) < 5 ? EM[3] : EM[4];
                else if (e < 2.2 && (floor(cx * 0.7 + f * 3) & 7) < 2) c = EM[3];
                else if (hy < 1.5) c = EM[0];
                p.px(x, y, c);
                continue;
              }
              {
                // the column white-hot at its heart, the sheet cooler outward; slag-pus churning in slow blobs
                heat = 4.8 - (ax / z.c) * 1.8 - f * 0.2;
                const n = noise2(cx * 0.2, (hy + f * 2.5) * 0.24, 11 + z.n);
                if (n > 0.66) heat += 1;
                else if (n < 0.3) heat -= 1;
                if (e < 1.2) heat = max(heat + 0.8, 4);
                if (hy < 1.5) heat -= 1;
                heat = max(3, heat);
              }
              p.px(x, y, EM[max(1, min(5, round(heat)))]);
            }
          if (!hero) {
            // crust riding on the sheet, cooling as it spreads
            for (const c of crust) {
              const cx = c.u * z.R * SR[f] * (0.9 + f * 0.03), tp = Ts(cx);
              if (Tc(cx) > tp || f < 2) continue;
              for (let i = 0; i < c.w; i++) {
                const x = cx + i - c.w / 2, ty = -max(1, round(Ts(x)));
                p.px(x, ty, f >= 3 ? SC[1] : EM[0]);
                p.px(x, ty + 1, EM[0]);
              }
            }
            // clots of black ichor riding up in the column; bubbles of pus that swell and pop
            for (const c of clots) {
              const y = c.y * HS[f] - f * c.vy * 0.04;
              if (-y < Tc(c.x) - 2) {
                p.circle(c.x, y, c.r, SC[1]);
                p.px(c.x - 0.5, y - c.r + 0.5, EM[1]);
              }
            }
            for (const b of bubbles) {
              if (f > b.pop) continue;
              const r = b.r * (0.8 + f * 0.15), y = b.y * HS[f];
              if (-y + r > Tc(b.x) - 1) continue;
              if (f === b.pop) p.circle(b.x, y, r * 0.7, EM[0]);
              else {
                p.circle(b.x, y, r, EM[5]);
                p.circle(b.x + 0.3, y + 0.3, r * 0.55, EM[3]);
              }
            }
            // globs of slag tearing off the top, rising and falling
            for (const g of globs) {
              const tt = f / 28, x = g.x + g.vx * tt, y = -z.hc * HS[f] * 0.85 + g.vy * tt + 260 * tt * tt;
              if (f < 1 || -y < Tc(x) + 0.5 || !inB(B, x - g.r - 1, y - g.r - 1)) continue;
              p.circle(x, y, g.r + 1, CH);
              p.circle(x, y, g.r, EM[3]);
              p.px(x - 0.5, y - 0.5, EM[5]);
            }
          }
          // the torn skin, flapping back off the core in separate petals, strings of slag still stretched between
          if (!hero)
            for (const s of [-1, 1])
              for (let j = 0; j < (z.n > 1 ? 2 : 1); j++) {
                const rx = s * (z.c * 0.92 * WS[f] + j * 5), ry = -Ts(rx) + 1.5;
                const tip = flap(p, B, rx, ry, s, FLAP[f] + j * 0.35, 6 + z.n * 0.7 - j * 1.5);
                if (tip && f <= 3) {
                  const kx = s * z.c * 0.7 * WS[f], ky = -z.hc * HS[f] * (0.45 - j * 0.12);
                  const mx = (tip[0] + kx) / 2, my = (tip[1] + ky) / 2 + 1.5 + f * 0.5;
                  if (f < 3 || j === 0) {
                    p.line(tip[0], tip[1], mx, my, f >= 3 ? EM[1] : EM[3]);
                    p.line(mx, my, kx, ky, f >= 3 ? EM[1] : EM[2]);
                  }
                }
              }
          // the wyrmling flung up out of the middling and fat ones, curled, a black thing with a pale eye
          if (z.n > 1 && f >= 1 && f <= 3) {
            const wx = fling * (1 + f * 2), wy = -z.hc * HS[f] - [0, 5, 8, 6][f], rr = 1.6 + z.n * 0.4;
            if (inB(B, wx - rr - 2, wy - rr - 2) && inB(B, wx + rr + 2, wy + rr + 2)) {
              curled(p, wx, wy - 1, rr + 0.7, PI * 1.4, f * 1.9, FLESH[3], 0, 0, 0.8);
              curled(p, wx, wy, rr + 0.7, PI * 1.4, f * 1.9, CH, 0, 0, 0.8);
              curled(p, wx, wy, rr, PI * 1.4, f * 1.9, SC[1], EM[1], EM[5], 0.75);
            }
          }
          // the hero frame: the split, white, light raying out of it
          if (hero) {
            for (let i = 0; i < 7; i++) {
              const a = -PI / 2 + (i - 3) * 0.42, L = 5 + (i % 2) * 3 + z.n;
              for (let j = 2; j < L; j++) {
                const x = cos(a) * j, y = -z.hc * 0.75 + sin(a) * j;
                if (inB(B, x, y)) p.px(x, y, j < L * 0.6 ? WHITE : EM[4]);
              }
            }
            for (const vn of VEINS) {
              const pts = vn.pts.map(([x, y]) => [x * z.c * 1.4, -y * z.hc * 0.85]);
              for (let i = 1; i < pts.length; i++) {
                const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
                if (-y1 > z.hc * HS[0] * coreProf(abs(x1) / (z.c * WS[0])) - 2 || -y1 < 1) continue;
                p.line(x0, y0, x1, y1, FLESH[3], 0.8);
              }
            }
            for (let i = 1; i < split.length; i++) {
              const [x0, y0] = split[i - 1], [x1, y1] = split[i], deep = -y1 < z.hc * 0.6;
              p.line(x0 - 1, y0, x1 - 1, y1, FLESH[3]);
              p.line(x0 + 1, y0, x1 + 1, y1, FLESH[2]);
              if (deep) {
                p.line(x0 - 2, y0, x1 - 2, y1, FLESH[4]);
                p.line(x0 + 2, y0, x1 + 2, y1, FLESH[3]);
              }
              p.line(x0, y0, x1, y1, CH);
              if (deep) p.line(x0 + 0.99, y0, x1 + 0.99, y1, CH);
            }
          }
          // drops of slag and clots of ichor, flung, falling
          for (const d of drops) {
            if (d.y > -0.5 || !inB(B, d.x, d.y) || !inB(B, d.px, d.py)) continue;
            p.line(d.px, d.py, d.x, d.y, d.dark ? SC[1] : EM[2]);
            p.px(d.x, d.y, d.dark ? EM[0] : EM[4]);
            if (d.big && inB(B, d.x + 1, d.y)) p.px(d.x + 1, d.y, d.dark ? SC[1] : EM[3]);
          }
          // steam off the hot sheet
          if (f >= 2)
            for (const q of puffs) {
              if (!inB(B, q.x - q.r, q.y - q.r) || !inB(B, q.x + q.r, q.y + q.r)) continue;
              p.disc(q.x, q.y, q.r, (d) => (d < 0.5 ? EM[4] : ASH[2]), (d) => (1 - d) * 0.32);
            }
        },
      };
    },
  };
}

// ── The remains ─────────────────────────────────────────────────────────────────
// A crater, the burst skin flopped open either side of it in two fat lips, the half-cooked wyrmling lying curled in
// the pit, twitching twice (frames 1 and 3); steam threads rising; across the reach a splash of slag cooling from red
// to black glass to ash. Six frames at 3.5 a second.
function remainsOf(id, z) {
  const w = 2 * z.R + 10, ox = z.R + 5, oy = 19, h = 22;
  const B = [-ox, -oy, w - ox, h - oy];
  const cr = z.c * 0.4 + 1, rimH = 3 + z.n;
  const R0 = new Rng(50 + z.n);
  const blots = [];
  for (let i = 0; i < 4 + 2 * z.n; i++) blots.push({ x: R0.sign() * z.R * R0.range(0.55, 1.0), r: R0.range(0.8, 1.5) });
  // molten cracks running out through the splash from the crater, still lit as it cools
  const cracks = [];
  for (const sd of [-1, 1])
    for (let i = 0; i < 1 + z.n; i++) {
      const pts = bolt(R0, sd * (cr + 1), -1.5, sd * z.R * R0.range(0.55, 0.92), -R0.range(0.8, 2.2), { jag: 0.25, depth: 3 });
      for (let k = 1; k < pts.length; k++) {
        const [ax, ay] = pts[k - 1], [bx, by] = pts[k], n = max(1, ceil(abs(bx - ax) * 2));
        for (let j = 0; j <= n; j++) cracks.push([floor(ax + ((bx - ax) * j) / n), floor(ay + ((by - ay) * j) / n), rand(cracks.length, 70 + z.n)]);
      }
    }
  return {
    id: `wyrm.remains-${id}`, size: [w, h], origin: [ox, oy], fps: 3.5, frames: 6,
    draw(p, t) {
      const f = min(5, round(t * 3.5)), u = f / 5;
      // the splash across the reach, cooling: red, dark, black glass, ash
      const POOL = [[EM[2], EM[1], EM[3]], [EM[1], EM[0], EM[2]], [SC[2], CH, SHEEN], [SC[2], CH, SHEEN], [ASH[1], ASH[0], GLASS], [ASH[1], ASH[0], ASH[1]]][f];
      const tops = [];
      const reach = z.R * (1 - 0.1 * u);
      for (let x = -ceil(reach); x < ceil(reach); x++) {
        const cx = x + 0.5, ax = abs(cx) / reach;
        if (ax >= 1) continue;
        const th = 0.6 + (1 - pow(ax, 2)) * (f >= 4 ? 1.2 : 3.1) + (noise(cx * 0.15, 7 + z.n) - 0.5) * 0.8;
        const n = max(1, round(th));
        p.px(x, -n - 1, CH);
        for (let j = n; j >= 1; j--) p.px(x, -j, j === n ? POOL[0] : POOL[1]);
        p.px(x, 0, POOL[1]);
        p.px(x, 1, CH);
        tops[x] = -n;
        // the black glass catches the light in pale streaks along its top; the wet slag in glints
        if (f >= 2 && f <= 4 && (floor((cx + 40) * 0.5 + z.n) % 3 === 0 || ax < 0.2) && (f < 4 || floor(cx + 40) % 5 === 0)) p.px(x, -n, SHEEN);
        else if (f < 5 && abs(((cx + 3 * z.n) % 9) - 4) < 1 && ax < 0.85) p.px(x, -n, POOL[2]);
      }
      // the cracks through it: molten lines, then a few embers, then nothing
      if (f <= 4)
        for (const [x, y, r] of cracks) {
          if (tops[x] === undefined || y < tops[x] || y > 0) continue;
          if (f <= 2) p.px(x, y, [EM[4], EM[3], EM[2]][f]);
          else if (r < (f === 3 ? 0.35 : 0.12)) p.px(x, y, f === 3 ? EM[2] : EM[1]);
        }
      // spatters flung past the pool's edge
      for (const b of blots) if (abs(b.x) < reach + 1 && f < 5) {
        p.px(b.x, -1, POOL[0]);
        p.px(b.x + (b.x > 0 ? 1 : -1), -1, POOL[1]);
        if (b.r > 1.1) p.px(b.x, -2, CH);
      }
      // the crater: a dark pit, the burst skin flopped open either side of it in two fat lips, curling back at the ends
      const SK = f <= 1 ? [FLESH[1], FLESH[2], FLESH[3], FLESH[4]] : f <= 3 ? [SC[1], FLESH[1], FLESH[2], FLESH[3]] : [ASH[0], SC[2], SC[3], ASH[2]];
      for (let x = -ceil(cr); x < ceil(cr); x++) for (let j = -2; j <= 1; j++) p.px(x, j, CH);
      if (f <= 1) for (let x = -ceil(cr) + 2; x < ceil(cr) - 2; x++) p.px(x, -1, f ? EM[0] : EM[1]);
      const lipW = 3 + z.n * 1.3, lipH = (2 + z.n * 0.7) * (f >= 5 ? 0.5 : 1);
      for (const s of [-1, 1]) {
        const lx = s * (cr + lipW - 1);
        for (let x = floor(lx - lipW - 1); x <= ceil(lx + lipW + 1); x++)
          for (let y = -ceil(lipH * 2) - 2; y <= 0; y++) {
            const cx = x + 0.5, hy = -(y + 0.5), dx = (cx - lx) / lipW, tp = lipH * 2 * (1 - dx * dx) * (1 + 0.25 * s * dx);
            if (abs(dx) > 1.15 || hy > tp + 1) continue;
            if (hy >= tp) {
              if (abs(dx) <= 1) p.px(x, y, CH);
              continue;
            }
            const e = tp - hy, lit = -dx * 0.6 * s + (hy / (lipH * 2)) - (s > 0 ? 0.25 : 0);
            // its top edge lit (pale cooked skin while it is fresh) so the lip reads against dark stone
            p.px(x, y, e < 1 ? (f <= 3 ? FLESH[4] : lit > 0 ? SK[3] : SK[2]) : lit > 0.2 ? SK[2] : lit > -0.3 ? SK[1] : SK[0]);
          }
        // its torn edge toward the pit, still molten at first; its far end curled over
        const ex = s * (cr + 0.5);
        for (let j = 0; j < lipH * 1.6; j++) p.px(ex, -1 - j, f === 0 ? EM[2] : f === 1 ? EM[1] : SK[0]);
        if (f < 5) {
          const cx = s * (cr + 2 * lipW - 0.5), cy = -lipH - 0.5;
          p.circle(cx, cy, 1.9, CH);
          p.circle(cx, cy, 1.1, SK[2]);
          p.px(cx - s, cy - 1, SK[3]);
        }
      }
      if (f <= 1) glowIn(p, B, 0, -2, cr + 3, EM[2], 0.4 - f * 0.18);
      // the wyrmling, half-cooked, curled in the pit: pink-brown cooked flesh on the black, a molten seam, its eye
      // cooling; it twitches twice
      const tw = f === 1 || f === 3;
      const body = f <= 1 ? FLESH[3] : f <= 3 ? FLESH[2] : f <= 4 ? SC[3] : SC[2];
      const rr = 1.6 + z.n * 0.75, cy = -2.5 - z.n * 0.7;
      const span = PI * (tw ? 1.1 : 1.45), a0 = tw ? -PI * 0.55 : -PI * 0.3, wx = tw ? 1 : 0;
      if (f <= 3) curled(p, wx, cy - 1, rr + 0.8, span, a0, FLESH[4], 0, 0);
      curled(p, wx, cy, rr + 0.8, span, a0, CH, 0, 0);
      curled(p, wx, cy, rr, span, a0, body, f <= 2 ? EM[2 - min(1, f)] : SC[1], f === 0 ? EM[5] : f <= 2 ? EM[3] : 0);
      if (tw) {
        p.px(-rr - 2, cy - rr, CH);
        p.px(-rr - 1, cy - rr + 1, body);
      }
      // threads of steam rising off it, thinning
      if (f <= 4)
        for (let i = 0; i < 2 + (z.n > 1 ? 1 : 0); i++) {
          const x0 = (i - 0.5 - (z.n > 1 ? 0.5 : 0)) * (cr + 2), H = 9 + z.n * 2 - f;
          for (let j = 0; j < H; j++) {
            const x = x0 + round(sin(j * 0.6 + f * 1.3 + i * 2.2) * 1.4), y = -rimH - 3 - j - f;
            if (inB(B, x, y)) p.blend(x, y, j < 3 ? EM[4] : ASH[2], (0.6 - u * 0.4) * (1 - j / H));
          }
        }
    },
  };
}


// The blister first: thirteen cheap frames take the renderer's warm-up.
export const ANIMS = [
  { id: 'wyrm.blister', size: [60, 20], origin: [30, 17], fps: 10, frames: WELTS + 1, draw: drawBlister },
  remainsOf('l', SIZES.l),
  remainsOf('m', SIZES.m),
  remainsOf('s', SIZES.s),
  markOf('s', SIZES.s),
  markOf('m', SIZES.m),
  markOf('l', SIZES.l),
  burstOf('s', SIZES.s),
  burstOf('m', SIZES.m),
  burstOf('l', SIZES.l),
];
