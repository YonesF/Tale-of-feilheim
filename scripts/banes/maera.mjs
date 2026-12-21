// The choir, on a string (T-165): Maera's bane, drawn frame by frame on PixelFX core. A rope of braided drowned hair,
// eleven heads of her lost choir threaded on it, hauled taut by two drowned hands; the rope sings in a standing wave.
// The rope is drawn a loop at a time (one standing-wave loop between two still points, over one swing), so its glyphs
// can be laid end to end in any mode; the still heads, the hands, the bells and the sinking heads are their own.
// Numbers that place things must match src/game/combat/banes/maera.ts.
import { clamp, hex, mix, rand, fly } from '../../../pixelfx/src/core/index.js';

const { sin, cos, PI, abs, max, min, floor, round, sqrt, asin } = Math;

// Her ink, bronze, gold and pearl over jade; the drowned's skin, hair, wet sand and bile.
const INK = hex('#100f23'), PLUM = hex('#472840'), BRONZE = hex('#ac5b46'), GOLD = hex('#ffbd69'), PEARL = hex('#fff2bd');
const JADE = hex('#53ddbe'), TEAL = hex('#2e8081'), KIT = hex('#88dfb3'), WHITE = hex('#ffffff');
const SKIN = ['#16242c', '#2b474c', '#4d7570', '#7ea395', '#adcbb5', '#dcecd0'].map(hex);
const HAIR = ['#0a0916', '#131a2e', '#1d3144', '#2e8081', '#53ddbe'].map(hex);
const SAND = ['#121d1b', '#1d2c28', '#2a3f39', '#46625a', '#86b6a2', '#d4f3e2'].map(hex);
const BILE = ['#373c18', '#6b752a', '#a6b546', '#e2ea8c'].map(hex);

const GAP = 20, REST = 34, AMP = 34, LOW = 6, PINNED = REST - LOW;
const SWING = 12;

// ── Pieces ──

/** The drowned head, its middle on pixel (X, Y). eye 0 shut, 1 open, 2 sewn; jaw 0..1 how far it hangs open; flow -1 its
 *  hair streams up (falling), 1 down (rising), 0 hangs; hit 0..1 a white flash on its rim; k alpha. */
function head(p, X, Y, o = {}) {
  const { eye = 0, jaw = 0, flow = 0, hit = 0, k = 1, sway = 0 } = o;
  X = round(X);
  Y = round(Y);
  const J = round(jaw * 4);
  const cx = X + 0.5, cy = Y + 0.5;
  const inC = (x, y) => ((x - cx) / 4.7) ** 2 + ((y - cy + 0.8) / 5.1) ** 2 <= 1;
  const inJ = (x, y) => ((x - cx) / 3.3) ** 2 + ((y - cy - 2.2 - J * 0.5) / (2.5 + J * 0.5)) ** 2 <= 1;
  const inside = (x, y) => inC(x, y) || inJ(x, y);
  mane(p, X, Y, flow, k, sway, false);
  p.shade(X - 7, Y - 8, X + 8, Y + 8 + J, (x, y, out) => {
    if (inside(x, y)) {
      const u = (x - cx) / 5, v = (y - cy) / 6;
      const l = -u * 0.7 - v * 0.95;
      out.c = hit > 0.5 && !inside(x - 1, y) ? WHITE : l > 0.8 ? SKIN[5] : l > 0.2 ? SKIN[4] : l > -0.45 ? SKIN[3] : l > -1 ? SKIN[2] : SKIN[1];
      out.a = k;
      return;
    }
    if (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1)) {
      out.c = hit > 0 ? (hit > 0.5 ? WHITE : PEARL) : INK;
      out.a = k;
    }
  });
  // A bruise of rot down one cheek, a burst vein.
  p.dot(X + 3, Y + 1, SKIN[1], k);
  p.dot(X + 3, Y + 2, SKIN[2], k);
  p.dot(X - 4, Y - 1, SKIN[2], k);
  // Eyes.
  for (const s of [-1, 1]) {
    const ex = s < 0 ? X - 3 : X + 2;
    if (eye === 2) {
      // Sewn shut: a dark seam with bright stitches across it.
      p.dot(ex, Y, INK, k);
      p.dot(ex + 1, Y, INK, k);
      p.dot(ex, Y - 1, GOLD, k);
      p.dot(ex + 1, Y + 1, GOLD, k);
    } else if (eye === 1) {
      p.dot(ex, Y - 1, INK, k);
      p.dot(ex + 1, Y - 1, INK, k);
      p.dot(ex, Y, s < 0 ? PEARL : WHITE, k);
      p.dot(ex + 1, Y, s < 0 ? WHITE : PEARL, k);
      p.light(ex + 0.5, Y, KIT, 0.5 * k);
      p.glow(ex + 1, Y + 0.5, 3, KIT, 0.35 * k);
    } else {
      p.dot(ex, Y, INK, k);
      p.dot(ex + 1, Y, INK, k);
      p.dot(ex, Y - 1, SKIN[2], k);
      p.dot(ex + 1, Y - 1, SKIN[2], k);
    }
  }
  // The mouth: a seam, or the jaw unhinged on a long dark slot with teeth at its rim.
  if (J > 0) {
    for (let r = Y + 2; r <= Y + 2 + J; r++) for (let c = X - 1; c <= X + 1; c++) p.dot(c, r, r === Y + 2 + J && c === X ? TEAL : INK, k);
    p.dot(X - 1, Y + 2, PEARL, k);
    p.dot(X + 1, Y + 2, SKIN[5], k);
    if (J > 2) p.dot(X, Y + 2 + J, PEARL, k);
    p.light(X + 0.5, Y + 3 + J * 0.5, JADE, 0.25 * k);
  } else {
    p.dot(X - 1, Y + 3, SKIN[1], k);
    p.dot(X, Y + 3, INK, k);
    p.dot(X + 1, Y + 3, SKIN[1], k);
  }
  mane(p, X, Y, flow, k, sway, true);
}

/** Long wet hair from the crown. Behind the head, then a cap and the strands that fall in front of it. */
function mane(p, X, Y, flow, k, sway, front) {
  const cx = X + 0.5, cy = Y + 0.5;
  if (front) {
    // The wet cap of hair over the crown, parted, with a sheen.
    for (let c = X - 4; c <= X + 4; c++) {
      const top = cy - 0.8 - 5.1 * sqrt(max(0, 1 - ((c + 0.5 - cx) / 4.7) ** 2));
      const T = round(top);
      p.dot(c, T, HAIR[1], k);
      p.dot(c, T + 1, abs(c - X) < 3 ? HAIR[0] : HAIR[1], k);
      if (abs(c - X) >= 3) p.dot(c, T + 2, HAIR[0], k);
    }
    p.dot(X - 1, Y - 5, HAIR[3], k);
    p.dot(X + 2, Y - 4, HAIR[2], k);
    // Two strands plastered down across the face.
    p.line(X - 3, Y - 3, X - 4, Y + 3, HAIR[1], k);
    p.line(X + 3, Y - 3, X + 4, Y + 1 + (flow > 0.3 ? 3 : 0), HAIR[1], k);
    return;
  }
  // flow < 0: streams up off a falling head; > 0: trails under a rising one; 0: hangs down the sides.
  const up = flow < -0.15;
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) * 2 - 1;
    const rx = cx + u * 4.2, ry = cy - 4 + abs(u) * 2.2;
    const len = 7 + rand(i, 11) * 5;
    let tx, ty;
    if (up) {
      tx = rx + u * (2.5 + 2 * -flow) + sway;
      ty = ry - len * (0.5 + 0.6 * -flow);
    } else {
      const hang = 0.7 + 0.5 * max(0, flow);
      tx = rx + u * (3.2 + (1 - abs(flow)) * 1.6) + sway * 0.5;
      ty = ry + len * hang + abs(u) * 2;
    }
    const mx = (rx + tx) / 2 + sin(i * 2.3) * 1.4, my = (ry + ty) / 2 + (up ? 0 : 1);
    const pts = [];
    for (let s = 0; s <= 1.0001; s += 0.12) pts.push([(1 - s) * (1 - s) * rx + 2 * (1 - s) * s * mx + s * s * tx, (1 - s) * (1 - s) * ry + 2 * (1 - s) * s * my + s * s * ty]);
    p.polyline(pts, (q) => (q > 0.85 ? HAIR[2] : HAIR[i % 2]), k);
    if (i % 3 === 1) p.dot(pts[5][0], pts[5][1], HAIR[3], k);
    if (!up && i % 2 === 0) p.dot(tx, ty + 1, i % 4 ? HAIR[3] : JADE, k * 0.8);
  }
}

/** The braided hair rope through a curve y = f(x) from x0 to x1: inked, twisted, wet, with loose hairs hanging. */
function braid(p, f, x0, x1, k = 1, seed = 0, still = 0) {
  for (let X = floor(x0); X < x1; X++) {
    const a = f(X), b = f(X + 1), y0 = round(min(a, b)), y1 = max(y0 + 1, round(max(a, b)));
    p.dot(X, y0 - 2, INK, k);
    p.dot(X, y1 + 1, INK, k);
    for (let r = y0 - 1; r <= y1; r++) {
      const s = (((X + seed) + (r - y0) * 2) % 4 + 4) % 4;
      const c = r === y0 - 1 ? (s === 0 ? HAIR[3] : HAIR[2]) : s === 1 ? HAIR[2] : s === 3 ? HAIR[0] : HAIR[1];
      p.dot(X, r, c, k);
    }
    if ((X + seed * 3) % 9 === 4) p.dot(X, y0 - 1, JADE, k);
    // Loose hairs hang off it, dripping.
    if ((X * 7 + seed) % 13 === 5) {
      const L = 2 + ((X * 5) % 4) + still * 2;
      p.line(X, y1 + 1, X + (X % 2 ? 1 : -1), y1 + L, HAIR[1], k);
      if (still) p.dot(X + (X % 2 ? 1 : -1), y1 + L + 2, JADE, k * 0.7);
    }
  }
  for (let X = x0 + 6; X < x1; X += 14) p.glow(X, f(X), 7, TEAL, 0.16 * k);
}

/** A rope of `len` px whose heads sit at GAP steps: the standing-wave loop at phase ph (0..1). */
function loopShape(len, ph) {
  const lift = sin(2 * PI * ph);
  return (x) => min(PINNED + 1, AMP * sin((PI * clamp(x, 0, len)) / len) * lift);
}

/** Where a head of a loop is (local y, down from the rope's rest line), whether it lies on the sand, and how it moves. */
function headState(len, j, ph) {
  const s = sin((PI * j * GAP) / len);
  const raw = AMP * s * sin(2 * PI * ph);
  const v = s * cos(2 * PI * ph);
  return { s, y: min(PINNED, raw), pinned: raw >= PINNED, v };
}

/** The phase at which a head of loudness s first lies on the sand (or -1 if it never reaches it). */
const slamAt = (s) => (AMP * s < PINNED ? -1 : asin(PINNED / (AMP * s)) / (2 * PI));

/** Wet sand, bile, water and a tooth thrown up where a head slams the sand; e: seconds since. */
function spray(p, x, e, seed) {
  if (e < 0 || e > 0.42) return;
  const fade = 1 - clamp((e - 0.25) / 0.17);
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1, r1 = rand(i, seed), r2 = rand(i, seed + 1), r3 = rand(i, seed + 2);
    const kind = i < 8 ? 0 : i < 12 ? 1 : i < 15 ? 2 : 3;
    const vx = side * (18 + r1 * (kind === 2 ? 70 : 52)), vy = -(70 + r2 * (kind === 0 ? 95 : 130));
    const [px, py] = fly(x + side * (2 + r3 * 3), REST - 1, vx, vy, e, 720, 1.4);
    if (py > REST) continue;
    const c = kind === 0 ? SAND[1 + (i % 3)] : kind === 1 ? BILE[2 + (i % 2)] : kind === 2 ? (i % 2 ? PEARL : KIT) : WHITE;
    p.dot(px, py, c, fade);
    if (kind === 0 && i % 3 === 0) p.dot(px + 1, py, SAND[1], fade);
    if (kind === 1) p.dot(px, py - 1, BILE[1], fade * 0.8);
    if (kind === 3) p.dot(px, py + 1, SKIN[4], fade);
  }
}

/** The wet splat a slam leaves on the sand, fading. */
function splat(p, x, e) {
  if (e < 0 || e > 0.6) return;
  const k = 1 - clamp((e - 0.25) / 0.35), w = 5 + min(1, e / 0.06) * 4;
  for (let c = -w; c <= w; c++) {
    const q = abs(c) / w;
    p.dot(x + c, REST, q < 0.7 ? SAND[0] : SAND[1], k);
    if (q < 0.5) p.dot(x + c, REST + 1, SAND[1], k * 0.8);
    if (rand(c, 31) < 0.25 && q < 0.9) p.dot(x + c, REST - 1, rand(c, 9) < 0.5 ? BILE[1] : SAND[1], k);
  }
  p.dot(x - 2, REST, BILE[2], k);
  p.dot(x + 3, REST, BILE[1], k);
}

/** A loop of the rope with its heads, swinging: the rope, then each head by its state, slams, song. */
function drawLoop(p, len, ph) {
  const n = round(len / GAP) - 1;
  const shape = loopShape(len, ph);
  const D = 0.5;
  // Splats and spray behind, on the sand.
  for (let j = 1; j <= n; j++) {
    const s = sin((PI * j * GAP) / len), at = slamAt(s);
    if (at < 0) continue;
    const e = (((ph - at) % 1) + 1) % 1 * D;
    splat(p, j * GAP, e);
  }
  braid(p, shape, -1, len + 1, 1, round(ph * 7));
  for (let j = 1; j <= n; j++) {
    const st = headState(len, j, ph);
    const x = j * GAP;
    const at = slamAt(st.s);
    const e = at < 0 ? -1 : ((((ph - at) % 1) + 1) % 1) * D;
    const hit = e >= 0 && e < 0.045 ? 1 : e >= 0 && e < 0.09 ? 0.4 : 0;
    // The song: at the top of its swing the loudest gape widest and a ring of jade sound comes off them.
    const top = sin(2 * PI * ph) * st.s < -0.8;
    head(p, x, st.y, { eye: 1, jaw: st.pinned ? 1 : top ? 1 : 0.55 + 0.35 * abs(st.v), flow: -st.v * 1.1, hit, sway: st.v * 1.5 });
    if (hit) {
      p.glow(x, PINNED + 3, 18, PEARL, 0.7 * hit);
      for (let c = -6; c <= 6; c++) p.dot(x + c, REST - 1, abs(c) < 3 ? WHITE : PEARL, hit);
      p.line(x - 9, REST - 3, x - 5, REST - 1, PEARL, hit);
      p.line(x + 9, REST - 3, x + 5, REST - 1, PEARL, hit);
    }
    spray(p, x, e, 17 + j);
    // The song comes off the loudest at the top of the swing.
    const sing = st.s * sin(2 * PI * ph);
    if (st.s > 0.85 && sing < -0.5) {
      const g = (ph % 1) - (st.s > 0 ? 0.62 : 0.12);
      const r = 6 + max(0, g) * 46;
      p.arc(x + 0.5, st.y + 0.5, r, 1, PI * 1.08, PI * 1.92, KIT, clamp(1.3 - r / 16));
      p.arc(x + 0.5, st.y + 0.5, r - 3, 1, PI * 1.15, PI * 1.85, PEARL, clamp(1 - r / 16));
      // Water and a loose tooth flicked off it.
      for (let i = 0; i < 4; i++) {
        const [qx, qy] = fly(x + (i - 1.5) * 2, st.y - 5, (i - 1.5) * 26, -40 - i * 9, max(0, g) * 0.5, 500);
        p.dot(qx, qy, i === 3 ? WHITE : i % 2 ? PEARL : KIT, clamp(1.2 - g * 4));
      }
    }
    p.glow(x, st.y, 9, KIT, 0.12);
  }
}

/** A loop at rest with ghosts of how far each head will swing, brightening; at the last level the jaws unhinge. */
function drawTell(p, len, level) {
  const n = round(len / GAP) - 1;
  const a = [0.32, 0.6, 1, 1][level];
  for (let j = 1; j <= n; j++) {
    const s = sin((PI * j * GAP) / len), x = j * GAP;
    const top = -AMP * s - 5, bot = min(AMP * s, PINNED) + 6;
    // The ghost-streak: a jade column with a pearl core, as long as the swing; dashes run toward the sand.
    for (let y = round(top); y <= round(bot); y++) {
      const dash = ((y + level * 3) % 5 + 5) % 5;
      p.dot(x - 1, y, KIT, a * 0.75);
      p.dot(x + 1, y, KIT, a * 0.75);
      p.dot(x, y, level === 3 ? WHITE : dash < 3 ? PEARL : KIT, a);
    }
    p.dot(x - 2, round(top), KIT, a * 0.5);
    p.dot(x + 2, round(top), KIT, a * 0.5);
    p.glowLine(x, top, x, bot, 5, KIT, 0.22 * a);
    // Where it will strike the sand: a jade mark.
    if (AMP * s >= PINNED - 2) {
      for (let c = -6; c <= 6; c++) p.dot(x + c, REST, abs(c) < 4 ? KIT : JADE, a);
      p.dot(x - 7, REST - 1, KIT, a * 0.7);
      p.dot(x + 7, REST - 1, KIT, a * 0.7);
      p.glow(x, REST - 1, 10, KIT, 0.25 * a);
    }
  }
  braid(p, () => 0, -1, len + 1, 1, 0, 1);
  for (let j = 1; j <= n; j++) head(p, j * GAP, 0, { eye: level === 3 ? 1 : 0, jaw: level === 3 ? 1 : 0, flow: 0, sway: 0 });
}

/** A tapered limb along points [x, y, r]: inked, a lit upper edge. */
function limb(p, pts, C, k = 1) {
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0, r0] = pts[i], [x1, y1, r1] = pts[i + 1], n = max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
      for (let j = 0; j <= n; j++) {
        const t = j / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = r0 + (r1 - r0) * t;
        if (!pass) p.circle(x, y, r + 0.9, INK, k);
        else {
          p.circle(x, y, r, C[2], k);
          if (r > 0.9) p.circle(x - r * 0.45, y - r * 0.2, r * 0.5, C[3], k);
        }
      }
    }
}

/** The drowned hand: an arm up out of the sand to (hx, hy), gripping the rope, or open. Below y = 0 nothing shows. */
function drownedHand(p, hx, hy, grip, k = 1, twitch = 0) {
  const base = 0;
  const pts = [[-2, base + 3, 2.6], [-1.5 + hx * 0.3, (base + hy) * 0.5, 2.3], [hx - 1, hy + 6, 1.9]];
  // Only what is above the sand.
  const clip = (q) => q.filter(([, y]) => y < 1).map(([x, y, r]) => [x, min(y, 1), r]);
  limb(p, clip(pts), SKIN, k);
  // Veins and a torn sleeve of drowned cloth.
  p.line(-2, -2, hx * 0.3 - 1, (hy - 4) * 0.6, SKIN[1], k);
  p.dot(-1, hy * 0.35, TEAL, k);
  if (hy < -12) {
    p.line(-4, -6, -3, -12, HAIR[2], k);
    p.line(1, -5, 1, -10, HAIR[2], k);
  }
  // The hand.
  const X = round(hx), Y = round(hy);
  if (grip) {
    // A fist round the braid: knuckles over it, nails dug in under it.
    p.shade(X - 4, Y - 4, X + 4, Y + 5, (x, y, out) => {
      const d = ((x - X - 0.5) / 3.6) ** 2 + ((y - Y - 0.6) / 3.8) ** 2;
      if (d > 1.35) return;
      out.c = d > 1 ? INK : y < Y ? SKIN[4] : x < X ? SKIN[3] : SKIN[2];
      out.a = k;
    });
    for (let i = 0; i < 4; i++) p.dot(X - 2 + i, Y - 3 + (i === twitch % 4 ? -1 : 0), i % 2 ? SKIN[5] : SKIN[4], k);
    p.dot(X - 3, Y + 3, PEARL, k);
    p.dot(X - 1, Y + 4, BILE[3], k);
    p.dot(X + 1, Y + 4, BILE[3], k);
    p.dot(X + 2 + (twitch % 2), Y - 4, SKIN[3], k);
  } else {
    // Open, fingers splayed and crooked.
    p.circle(X, Y + 1, 2.6, INK, k);
    p.circle(X, Y + 1, 1.8, SKIN[3], k);
    for (let i = 0; i < 4; i++) {
      const a = -PI / 2 + (i - 1.5) * 0.45;
      const L = 5 + (i === 1 ? 1 : 0);
      p.line(X + cos(a) * 1.5, Y + sin(a) * 1.5, X + cos(a) * L, Y + sin(a) * L, SKIN[4], k);
      p.dot(X + cos(a) * (L + 1), Y + sin(a) * (L + 1), BILE[3], k);
    }
  }
  p.glow(X, Y, 8, KIT, 0.18 * k);
}

/** A torn place in the sand where something came up or went down: a dark wet hole with a crust. */
function hole(p, w, k = 1) {
  for (let c = -w; c <= w; c++) {
    const q = abs(c) / w;
    p.dot(c, 0, q < 0.6 ? SAND[0] : SAND[1], k);
    p.dot(c, 1, SAND[1], k * (1 - q));
    if (q > 0.6) p.dot(c, -1, q > 0.85 ? SAND[2] : SAND[3], k);
  }
}

/** A few bubbles rising; e seconds since they began. */
function bubbles(p, x, y, e, n, seed, k = 1) {
  for (let i = 0; i < n; i++) {
    const age = (e * (0.9 + rand(i, seed) * 0.6) + rand(i, seed + 1) * 0.8) % 1.1;
    const by = y - age * 18, bx = x + sin(age * 9 + i) * 1.6 + (rand(i, seed + 2) - 0.5) * 6;
    const a = k * clamp(1.4 - age * 1.2);
    if (age < 0.3 || i % 3) p.dot(bx, by, i % 2 ? KIT : PEARL, a);
    else {
      p.dot(bx - 1, by, KIT, a);
      p.dot(bx + 1, by, KIT, a);
      p.dot(bx, by - 1, KIT, a);
      p.dot(bx, by + 1, TEAL, a);
    }
  }
}

/** A little bronze bell standing mouth down in the sand; g: where its glint is (0..2). */
function bell(p, g) {
  const W = [2, 3, 3, 4, 4, 4, 5, 5];
  p.dot(0, -10, INK);
  p.dot(-1, -9, INK);
  p.dot(1, -9, INK);
  p.dot(0, -9, BRONZE);
  for (let i = 0; i < W.length; i++) {
    const y = -8 + i, w = W[i];
    p.dot(-w - 1, y, INK);
    p.dot(w + 1, y, INK);
    for (let x = -w; x <= w; x++) p.dot(x, y, x < -w + 2 ? GOLD : x > w - 2 ? PLUM : BRONZE);
    if (i < 3) p.dot(-w + 1, y, PEARL);
  }
  for (let x = -6; x <= 6; x++) {
    p.dot(x, 0, abs(x) > 5 ? INK : GOLD);
    p.dot(x, 1, INK);
  }
  // The glint walks round its shoulder.
  const gx = [-3, 0, 3][g % 3], gy = [-6, -7, -5][g % 3];
  p.dot(gx, gy, WHITE);
  p.light(gx, gy, PEARL, 0.8);
  p.glow(gx, gy, 6, GOLD, 0.35);
  p.glow(0, -1, 11, KIT, 0.28);
}

// ── The animations ──

export const ANIMS = [
  // One loop of the standing wave in the first pluck: 80 px between two still points, three heads, over one swing.
  {
    id: 'maera.loop3', size: [96, 96], origin: [8, 56], fps: 24, frames: SWING, loop: true, light: 0.6,
    draw(p, t) {
      drawLoop(p, 80, (t * 24) / SWING);
    },
  },
  // The same in the second pluck: 60 px, two heads.
  {
    id: 'maera.loop4', size: [76, 96], origin: [8, 56], fps: 24, frames: SWING, loop: true, light: 0.6,
    draw(p, t) {
      drawLoop(p, 60, (t * 24) / SWING);
    },
  },
  // The warning over a first-pluck loop: the rope taut, heads dangling, a ghost of each swing; four levels.
  {
    id: 'maera.tell3', size: [96, 96], origin: [8, 56], fps: 12, frames: 4, light: 0.6,
    draw(p, t) {
      drawTell(p, 80, min(3, round(t * 12)));
    },
  },
  // The breath over a second-pluck loop: the ghosts at once, then the jaws.
  {
    id: 'maera.tell4', size: [76, 96], origin: [8, 56], fps: 12, frames: 2, light: 0.6,
    draw(p, t) {
      drawTell(p, 60, 2 + min(1, round(t * 12)));
    },
  },
  // A head at a still point: eyes sewn shut, a pearl halo, a drip. Two frames of breathing light.
  {
    id: 'maera.still', size: [32, 36], origin: [16, 18], fps: 10, frames: 2, loop: true, light: 0.6,
    draw(p, t) {
      const f = round(t * 10) % 2;
      const r = 8.5 + f * 0.6;
      p.glow(0.5, 0.5, 15, PEARL, 0.3 + f * 0.1);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * 2 * PI;
        p.dot(0.5 + cos(a) * r, 0.5 + sin(a) * r * 1.08, i % 5 === f * 2 ? WHITE : i % 2 ? PEARL : GOLD, i % 2 ? 0.9 : 0.6);
      }
      braid(p, () => 0, -10, 11, 1, 2, 1);
      head(p, 0, 0, { eye: 2, jaw: 0, flow: 0 });
      p.dot(1, 7 + f * 2, KIT, 0.9);
      p.dot(1, 6 + f * 2, TEAL, 0.6);
    },
  },
  // The bell that marks a still point of the second pluck, standing in the sand; its glint walks round it.
  {
    id: 'maera.bell', size: [16, 16], origin: [8, 12], fps: 10, frames: 3, loop: true, light: 0.7,
    draw(p, t) {
      bell(p, round(t * 10));
    },
  },
  // A drowned hand: bursting up (0), gripping (1), holding with twitching fingers (2, 3), letting go (4), going under (5, 6).
  {
    id: 'maera.anchor', size: [28, 52], origin: [12, 44], fps: 12, frames: 7, light: 0.6,
    draw(p, t) {
      const f = min(6, round(t * 12));
      const HY = -REST;
      if (f === 0) {
        hole(p, 6);
        drownedHand(p, 0, -7, true, 1, 0);
        for (let i = 0; i < 12; i++) {
          const a = -PI / 2 + (rand(i, 3) - 0.5) * 2.4, d = 5 + rand(i, 4) * 10;
          p.dot(cos(a) * d, -2 + sin(a) * d * 1.2, SAND[1 + (i % 3)]);
        }
        p.glow(0, -4, 12, KIT, 0.3);
        return;
      }
      if (f <= 3) {
        hole(p, 5);
        drownedHand(p, 0, HY, true, 1, f === 3 ? 2 : f === 2 ? 0 : 1);
        if (f === 1) for (let i = 0; i < 8; i++) p.dot(-4 + rand(i, 8) * 8, HY + 8 + rand(i, 9) * 22, SAND[2 + (i % 2)]);
        // Water runs down the arm.
        p.dot(-3, HY + 12 + f * 3, KIT, 0.8);
        p.dot(0, HY + 20 + f * 2, PEARL, 0.7);
        return;
      }
      if (f === 4) {
        hole(p, 5);
        drownedHand(p, 0, HY + 6, false, 1);
        return;
      }
      hole(p, 5, f === 5 ? 1 : 0.6);
      if (f === 5) drownedHand(p, 1, -10, false, 1);
      bubbles(p, 0, -1, f === 5 ? 0.3 : 0.75, 5, 4);
    },
  },
  // A head when the hands let go: falling (0), slapping the sand (1), lying with its mouth still working (2, 3), going
  // under (4, 5), its hair slithering after (6), a wet stain and the last bubbles (7). The braid lies flat either side.
  {
    id: 'maera.sink', size: [44, 32], origin: [22, 20], fps: 12, frames: 8, light: 0.6,
    draw(p, t) {
      const f = min(7, round(t * 12));
      const FL = LOW; // the sand, below the head's middle once it lies there
      if (f === 0) {
        braid(p, () => 0, -11, 11, 1, 1);
        head(p, 0, 0, { eye: 1, jaw: 1, flow: -1.2 });
        return;
      }
      // The braid on the sand either side, until it slithers under.
      if (f < 6) braid(p, (x) => FL - 2 + (abs(x) > 6 ? 0 : 0), -11, 11, 1, f);
      if (f === 1) {
        splatAt(p, 0, FL, 1);
        head(p, 0, 1, { eye: 1, jaw: 1, flow: 0.6, hit: 0.6 });
        for (let i = 0; i < 10; i++) {
          const side = i % 2 ? 1 : -1;
          p.dot(side * (4 + rand(i, 2) * 8), FL - 2 - rand(i, 3) * 7, i % 3 ? SAND[2] : BILE[2]);
        }
        return;
      }
      splatAt(p, 0, FL, f < 7 ? 1 : 0.5);
      if (f <= 3) {
        head(p, 0, 1, { eye: 1, jaw: f === 2 ? 1 : 0.25, flow: 0.4 });
        bubbles(p, 0, FL - 3, f * 0.2, 2, 6, 0.8);
        return;
      }
      if (f <= 5) {
        // Going under: drawn, then the sand put back over what is below it.
        const sink = f === 4 ? 5 : 9;
        head(p, 0, 1 + sink, { eye: 1, jaw: f === 4 ? 1 : 0.4, flow: 0.4 });
        for (let r = FL; r < FL + 14; r++) for (let c = -8; c <= 8; c++) p.dot(c, r, 0);
        sandOver(p, FL, 8);
        bubbles(p, 0, FL - 1, f * 0.25, 4, 7);
        return;
      }
      if (f === 6) {
        // The hair slithers under after it.
        for (let i = 0; i < 4; i++) p.line(-9 + i * 5, FL - 1, -7 + i * 5 + (i % 2), FL, HAIR[1 + (i % 2)]);
        bubbles(p, 0, FL - 1, 0.6, 5, 8);
        return;
      }
      bubbles(p, 0, FL - 1, 0.9, 3, 9, 0.7);
    },
  },
];

/** A wet stain on the sand at y. */
function splatAt(p, x, y, k) {
  for (let c = -8; c <= 8; c++) {
    const q = abs(c) / 8;
    p.dot(x + c, y, q < 0.6 ? SAND[0] : SAND[1], k);
    if (q < 0.4) p.dot(x + c, y + 1, SAND[1], k * 0.7);
  }
  p.dot(x - 3, y, BILE[1], k);
  p.dot(x + 4, y, BILE[2], k);
}

/** The sand's lip drawn back over something going under: a crust line, darker and wet around the hole. */
function sandOver(p, y, w) {
  for (let c = -w; c <= w; c++) {
    p.px(c, y, abs(c) < w - 2 ? SAND[1] : SAND[2]);
    p.px(c, y + 1, SAND[0]);
    if (abs(c) > 2 && abs(c) < w - 1) p.px(c, y - 1, mix(SAND[2], SAND[3], 0.5));
  }
}
