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

const GAP = 20, REST = 44, AMP = 45, LOW = 6, PINNED = REST - LOW;
const SWING = 12;
// The heads' boxes in src/game/combat/banes/maera.ts are placed by the same numbers: change both or neither.
if (GAP !== 20 || REST !== 44 || AMP !== 45 || LOW !== 6 || SWING !== 12) throw new Error('maera: GAP/REST/AMP/LOW/FRAMES must match maera.ts');
// Drowned skin gone grey as the life leaves it (the heads as the hands let go).
const ASH = ['#1a1c22', '#2f333a', '#4c5058', '#6e737a'].map(hex);

// ── Pieces ──

/** The drowned head, its middle on pixel (X, Y). eye 0 shut, 1 open, 2 sewn; jaw 0..1 how far it hangs open; flow -1 its
 *  hair streams up (falling), 1 down (rising), 0 hangs; hit 0..1 a white flash on its rim; k alpha; tone 0 drowned,
 *  1 pale (lying dead on the sand), 2 ash grey (the instant the hands let go); teeth: bone showing through sewn lips. */
function head(p, X, Y, o = {}) {
  const { eye = 0, jaw = 0, flow = 0, hit = 0, k = 1, sway = 0, tone = 0, teeth = false } = o;
  const skin = (i) => (tone === 1 ? SKIN[i >= 3 ? 5 : 4] : tone === 2 ? ASH[max(0, min(3, i - 2))] : SKIN[i]);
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
      out.c = hit > 0.5 && !inside(x - 1, y) ? WHITE : skin(l > 0.8 ? 5 : l > 0.2 ? 4 : l > -0.45 ? 3 : l > -1 ? 2 : 1);
      out.a = k;
      return;
    }
    if (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1)) {
      out.c = hit > 0 ? (hit > 0.5 ? WHITE : PEARL) : INK;
      out.a = k;
    }
  });
  // A bruise of rot down one cheek, a burst vein.
  p.dot(X + 3, Y + 1, skin(1), k);
  p.dot(X + 3, Y + 2, skin(2), k);
  p.dot(X - 4, Y - 1, skin(2), k);
  // Eyes.
  for (const s of [-1, 1]) {
    const ex = s < 0 ? X - 3 : X + 2;
    if (eye === 2) {
      // Sewn shut: a dark seam with bright stitches across it (dull thread on the dead).
      p.dot(ex, Y, INK, k);
      p.dot(ex + 1, Y, INK, k);
      p.dot(ex, Y - 1, tone === 2 ? ASH[3] : GOLD, k);
      p.dot(ex + 1, Y + 1, tone === 2 ? ASH[3] : GOLD, k);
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
  } else if (teeth) {
    // Sewn lips drawn back off a row of teeth: it still bites.
    for (let c = -2; c <= 2; c++) p.dot(X + c, Y + 3, c % 2 ? PEARL : INK, k);
    p.dot(X - 1, Y + 4, SKIN[5], k);
    p.dot(X + 1, Y + 4, PEARL, k);
    p.dot(X, Y + 2, GOLD, k);
    p.dot(X, Y + 4, GOLD, k);
  } else {
    p.dot(X - 1, Y + 3, skin(1), k);
    p.dot(X, Y + 3, INK, k);
    p.dot(X + 1, Y + 3, skin(1), k);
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
    // Three locks twisted together: a lit strand runs down across the braid every 3 px, a wet shadow after it.
    for (let r = y0 - 1; r <= y1; r++) {
      const s = ((((X + seed) - (r - y0)) % 3) + 3) % 3;
      const c = s === 0 ? (r === y0 - 1 ? HAIR[4] : HAIR[3]) : s === 1 ? HAIR[2] : r === y1 ? HAIR[0] : HAIR[1];
      p.dot(X, r, c, k);
    }
    // Loose wet hairs hang off it, a drop of bile or water at their ends.
    const XX = X + seed * 5;
    if (((XX * 7) % 11 + 11) % 11 === 3) {
      const L = 2 + (((XX * 5) % 3 + 3) % 3) + still * 2, dx = XX % 2 ? 1 : 0;
      p.line(X, y1 + 1, X + dx, y1 + L, HAIR[2], k);
      p.dot(X + dx, y1 + L + 1, (XX % 3 === 0) ? BILE[2] : KIT, k * 0.85);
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

/** Clods of wet sand and gobs of bile thrown up where a head slams the sand, each on a short arc back down, where it
 *  lies a moment; e: seconds since. Six at most, all down within 0.3 s. */
function spray(p, x, e, seed) {
  if (e < 0 || e > 0.45) return;
  const fade = 1 - clamp((e - 0.32) / 0.13), g = 1100;
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1, r1 = rand(i, seed), r2 = rand(i, seed + 1);
    const vx = side * (14 + r1 * 34), vy = -(95 + r2 * 60);
    const tl = (-2 * vy) / g, te = min(e, tl), down = e >= tl;
    const px = round(x + side * 3 + vx * te), py = round(REST - 1 + vy * te + 0.5 * g * te * te);
    if (i % 3 === 0) {
      // Bile: a gob with a tail behind it, then a bead on the sand.
      if (down) {
        p.dot(px, REST - 1, BILE[2], fade);
        p.dot(px + side, REST - 1, BILE[1], fade);
        p.dot(px, REST - 2, BILE[3], fade * 0.8);
      } else {
        const vyt = vy + g * te;
        p.dot(px, py, BILE[3], fade);
        p.dot(px - side, py - Math.sign(vyt), BILE[2], fade);
        p.dot(px - 2 * side, py - 2 * Math.sign(vyt), BILE[1], fade * 0.7);
      }
    } else {
      // A clod of wet sand, dark underneath.
      if (down) {
        p.dot(px, REST - 1, SAND[3], fade);
        p.dot(px + 1, REST - 1, SAND[2], fade);
      } else {
        p.dot(px, py, SAND[4], fade);
        p.dot(px + 1, py, SAND[3], fade);
        p.dot(px, py + 1, SAND[2], fade);
        p.dot(px + 1, py + 1, INK, fade);
      }
    }
  }
}

/** A solid 1-px arc about (cx, cy) from angle a0 to a1. */
function arcPx(p, cx, cy, r, a0, a1, c, k) {
  const n = max(4, Math.ceil(r * (a1 - a0) * 1.5));
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    p.dot(cx + cos(a) * r, cy + sin(a) * r, c, k);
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
      // The song: solid kit rings spreading off its open mouth, each with a pearl crest, the outer ones fading.
      const g = max(0, (ph % 1) - 0.62);
      const top = st.y + 0.5;
      for (let m = 0; m < 3; m++) {
        const r = 6 + g * 30 + m * 3.5;
        if (top - r < (len > 70 ? -56 : -50)) continue;
        const k = clamp(1.25 - r / 15) * (1 - m * 0.2);
        if (k <= 0.05) continue;
        arcPx(p, x + 0.5, top, r, PI * 1.15, PI * 1.85, KIT, k);
        for (let c = -1; c <= 1; c++) p.dot(x + c, top - r, c ? KIT : PEARL, k);
        p.dot(x, top - r, PEARL, k);
      }
      // A loose tooth flicked off it.
      const [qx, qy] = fly(x + 2, st.y - 5, 30, -50, g * 0.5, 500);
      p.dot(qx, qy, PEARL, clamp(1.2 - g * 4));
      p.dot(qx, qy + 1, INK, clamp(1.2 - g * 4));
    }
    p.glow(x, st.y, 9, KIT, 0.12);
  }
}

/** A loop at rest with ghosts of how far each head will swing, brightening; at the last level the jaws unhinge. */
function drawTell(p, len, level) {
  const n = round(len / GAP) - 1;
  const a = [0.7, 0.85, 1, 1][level];
  for (let j = 1; j <= n; j++) {
    const s = sin((PI * j * GAP) / len), x = j * GAP;
    const top = round(-AMP * s - 6), bot = round(min(AMP * s, PINNED) + 6);
    // The ghost-streak: a wet strand of the drowned's hair as tall as the swing, inked, a bright core, wavering a pixel
    // left or right every 6 to 9 rows like hanging hair; beads of bile and water slide down it toward the sand.
    const side = level ? KIT : TEAL, core = level === 3 ? WHITE : level === 2 ? PEARL : level ? KIT : JADE;
    const off = new Map();
    for (let y = top, o = 0, run = 0, seg = 0; y <= bot; y++, run--) {
      if (run <= 0) {
        seg++;
        run = 6 + floor(rand(j, seg, len) * 4);
        // Never off at the rope (its head sits there) nor at the sand mark.
        const want = rand(j, seg, len + 1) < 0.5 ? -1 : 1;
        o = o ? 0 : want;
      }
      off.set(y, abs(y) < 6 || y > PINNED ? 0 : o);
    }
    for (let y = top; y <= bot; y++) {
      const X = x + off.get(y), was = off.get(y - 1) ?? off.get(y);
      p.dot(X - 2, y, INK, a);
      p.dot(X + 2, y, INK, a);
      // Where it steps, close the outline round the corner.
      if (was !== off.get(y)) {
        p.dot(x + was - 2, y, INK, a);
        p.dot(x + was + 2, y, INK, a);
      }
      p.dot(X - 1, y, side, a);
      p.dot(X + 1, y, side, a);
      p.dot(X, y, core, a);
    }
    for (let b = 0; b < 3; b++) {
      const u = (b / 3 + level * 0.09 + rand(j, b, len) * 0.12) % 1;
      const yb = round(top + 3 + u * (bot - top - 8));
      if (abs(yb) < 7) continue;
      const X = x + off.get(yb);
      p.dot(X, yb - 1, PEARL, a);
      p.dot(X, yb, BILE[2], a);
      p.dot(X - 1, yb, BILE[2], a);
      p.dot(X + 1, yb, BILE[1], a);
      p.dot(X, yb + 1, BILE[1], a);
    }
    // Its frayed end at the top of the swing: three wet hairs splayed.
    const T = x + off.get(top);
    p.line(T, top - 1, T - 2, top - 4, HAIR[3], a);
    p.line(T, top - 1, T, top - 5, HAIR[4], a);
    p.line(T, top - 1, T + 2, top - 3, HAIR[3], a);
    p.dot(T - 2, top - 5, BILE[2], a * 0.8);
    p.glowLine(x, top, x, bot, 6, KIT, 0.28 * a);
    // Where it will strike the sand: a jade mark.
    if (AMP * s >= PINNED - 2) {
      for (let c = -7; c <= 7; c++) {
        p.dot(x + c, REST + 1, INK, a);
        p.dot(x + c, REST, abs(c) < 5 ? (level >= 2 ? PEARL : KIT) : JADE, a);
        p.dot(x + c, REST - 1, abs(c) < 3 ? KIT : abs(c) === 7 ? INK : TEAL, a);
      }
      p.dot(x - 8, REST - 1, INK, a);
      p.dot(x + 8, REST - 1, INK, a);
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
          // Bloated drowned flesh: a dark underside, a mid tone, a lit edge.
          p.circle(x, y, r, C[2], k);
          if (r > 0.9) p.circle(x - r * 0.35, y, r * 0.6, C[3], k);
          if (r > 1.5) {
            p.dot(x - r + 0.7, y, C[4], k);
            p.dot(x + r - 0.7, y, C[1], k);
          }
        }
      }
    }
}

/** The drowned hand: an arm up out of the sand to (hx, hy), gripping the rope, or open. Below y = 0 nothing shows. */
function drownedHand(p, hx, hy, grip, k = 1, twitch = 0) {
  const base = 0;
  // Crooked at the elbow, as if the sand still held its shoulder.
  const pts = [[-2, base + 3, 2.8], [-4.5 + hx * 0.3, (base + hy) * 0.45, 2.7], [hx - 2, hy + 9, 2.3], [hx - 1, hy + 5, 2.1]];
  // Only what is above the sand.
  const clip = (q) => q.filter(([, y]) => y < 1).map(([x, y, r]) => [x, min(y, 1), r]);
  limb(p, clip(pts), SKIN, k);
  // Veins, wrinkled creases of waterlogged skin, a burst sore, and a torn sleeve of drowned cloth.
  p.line(-2, -2, hx * 0.3 - 1, (hy - 4) * 0.6, SKIN[1], k);
  for (let y = -5; y > hy + 8; y -= 6) {
    const cx = -2 + ((hx * 0.3 + 0.5) * y) / hy;
    p.dot(cx - 1, y, SKIN[1], k);
    p.dot(cx, y + 1, SKIN[1], k);
  }
  p.dot(-1, hy * 0.35, BILE[2], k);
  p.dot(-1, hy * 0.35 + 1, BILE[0], k);
  if (hy < -12) {
    for (let i = 0; i < 4; i++) p.line(-4 + i * 1.7, -11 - (i % 2), -4.5 + i * 1.8, -6 + (i % 2) * 2, i % 2 ? PLUM : HAIR[2], k);
    p.line(-4, -6, -3, -12, HAIR[2], k);
  }
  // A wet torn collar of sand where it broke through.
  for (let c = -6; c <= 5; c++) {
    p.dot(c, -1, abs(c) > 4 ? SAND[3] : c % 3 ? SAND[1] : KIT, k);
    p.dot(c, 0, abs(c) > 5 ? SAND[2] : SAND[0], k);
  }
  p.dot(-6, -2, SAND[3], k);
  p.dot(5, -2, SAND[4], k);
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
    // Four knuckles, bone-pale, inked apart; one twitches.
    for (let i = 0; i < 4; i++) {
      const ky = Y - 3 + (i === twitch % 4 ? -1 : 0);
      p.dot(X - 2 + i, ky, i % 2 ? SKIN[5] : PEARL, k);
      p.dot(X - 2 + i, ky + 1, i % 2 ? SKIN[3] : SKIN[2], k);
    }
    p.dot(X - 1, Y - 2, INK, k);
    p.dot(X + 1, Y - 2, INK, k);
    // Nails dug in under the braid, one glinting.
    p.dot(X - 3, Y + 3, PEARL, k);
    p.dot(X - 2, Y + 4, WHITE, k);
    p.dot(X + 2, Y + 3, SKIN[5], k);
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
    // Each a pearl core in a jade skin: 2 px, the bigger ones 3.
    const X = round(bx), Y = round(by);
    if (age < 0.3 || i % 3) {
      p.dot(X, Y, PEARL, a);
      p.dot(X + 1, Y, JADE, a);
      p.dot(X, Y + 1, JADE, a);
      p.dot(X + 1, Y + 1, TEAL, a);
    } else {
      p.dot(X - 1, Y, JADE, a);
      p.dot(X + 1, Y, JADE, a);
      p.dot(X, Y - 1, JADE, a);
      p.dot(X, Y + 1, TEAL, a);
      p.dot(X, Y, PEARL, a);
      p.dot(X - 1, Y - 1, WHITE, a * 0.8);
    }
  }
}

/** A bronze bell hanging on a strand of hair from the chin of the head above it, its pivot at the knot (the strand runs
 *  3 px up to the chin), a drowned's tooth for a clapper. mode 0: dull, swaying with its head (g: which way); 1: the
 *  flash as the first pluck ends; 2: ringing, its glint walking round (g) and sound coming off it. */
function bell(p, mode, g) {
  const sw = mode === 0 ? (g % 2 ? 1 : -1) : mode === 2 ? [-1, 0, 1][g % 3] : 0;
  // The strand and its knot.
  p.dot(0, -3, HAIR[2]);
  p.dot(0, -2, HAIR[3]);
  p.dot(0, -1, HAIR[2]);
  p.dot(-1, -1, INK);
  p.dot(1, -1, INK);
  // The crown loop.
  p.dot(-1, 0, INK);
  p.dot(1, 0, INK);
  p.dot(0, 0, mode === 1 ? GOLD : BRONZE);
  p.dot(0, 1, INK);
  // The body, mouth down, flaring to its lip.
  const W = [2, 3, 3, 4, 4, 4, 5, 5, 5, 6];
  const body = mode === 1 ? GOLD : BRONZE, lit = mode === 1 ? PEARL : mode === 2 ? GOLD : mix(BRONZE, GOLD, 0.3), dark = mode === 1 ? BRONZE : PLUM;
  for (let i = 0; i < W.length; i++) {
    const y = 2 + i, w = W[i];
    p.dot(-w - 1, y, INK);
    p.dot(w + 1, y, INK);
    for (let x = -w; x <= w; x++) p.dot(x, y, x < -w + 2 ? lit : x > w - 2 ? dark : body);
  }
  p.dot(-2, 1, INK);
  p.dot(2, 1, INK);
  // Green rot of the flood on it, and a lock of hair wound round its waist.
  if (mode !== 1) {
    p.dot(2, 6, TEAL);
    p.dot(3, 7, TEAL);
    p.dot(-1, 9, TEAL);
  }
  for (let x = -4; x <= 4; x++) p.dot(x, 7 + (x > 1 ? 1 : 0), x % 2 ? HAIR[1] : HAIR[2]);
  // The lip and its shadow mouth.
  for (let x = -7; x <= 7; x++) {
    p.dot(x, 12, abs(x) > 6 ? INK : mode === 1 ? WHITE : abs(x) > 5 ? dark : lit);
    p.dot(x, 13, abs(x) > 5 ? INK : HAIR[0]);
  }
  // The clapper: a tooth on a sinew, swinging.
  p.dot(sw, 13, SKIN[2]);
  p.dot(sw, 14, PEARL);
  p.dot(sw, 15, mode === 1 ? WHITE : SKIN[5]);
  p.dot(sw - 1, 14, INK);
  p.dot(sw + 1, 14, INK);
  p.dot(sw, 16, INK);
  if (mode === 1) {
    p.glow(0, 7, 9, PEARL, 0.6);
    p.dot(-3, 4, WHITE);
    p.dot(-4, 5, WHITE);
    p.light(-3, 5, PEARL, 0.9);
  } else if (mode === 2) {
    const gx = [-3, 0, 3][g % 3], gy = [4, 3, 5][g % 3];
    p.dot(gx, gy, WHITE);
    p.light(gx, gy, PEARL, 0.8);
    p.glow(gx, gy, 5, GOLD, 0.35);
    // Sound coming off it: solid kit arcs either side.
    for (const s of [-1, 1]) {
      const r = 8 + g % 3;
      arcPx(p, 0.5, 7.5, r, s < 0 ? PI * 0.78 : -PI * 0.22, s < 0 ? PI * 1.22 : PI * 0.22, KIT, 0.85 - (g % 3) * 0.2);
    }
  }
}

// ── The animations ──

export const ANIMS = [
  // One loop of the standing wave in the first pluck: 80 px between two still points, three heads, over one swing.
  {
    id: 'maera.loop3', size: [88, 116], origin: [4, 57], fps: 24, frames: SWING, loop: true, light: 0.6,
    draw(p, t) {
      drawLoop(p, 80, (t * 24) / SWING);
    },
  },
  // The same in the second pluck: 60 px, two heads.
  {
    id: 'maera.loop4', size: [68, 110], origin: [4, 51], fps: 24, frames: SWING, loop: true, light: 0.6,
    draw(p, t) {
      drawLoop(p, 60, (t * 24) / SWING);
    },
  },
  // The warning over a first-pluck loop: the rope taut, heads dangling, a ghost of each swing; four levels.
  {
    id: 'maera.tell3', size: [88, 110], origin: [4, 57], fps: 12, frames: 4, light: 0.6,
    draw(p, t) {
      drawTell(p, 80, min(3, round(t * 12)));
    },
  },
  // The breath over a second-pluck loop: the ghosts at once, then the jaws.
  {
    id: 'maera.tell4', size: [68, 104], origin: [4, 51], fps: 12, frames: 2, light: 0.6,
    draw(p, t) {
      drawTell(p, 60, 2 + min(1, round(t * 12)));
    },
  },
  // A head at a still point: eyes sewn shut, teeth bared through sewn lips (it still bites), tied taut to the rope, a thin
  // pearl halo inked outside it. Two frames of breathing light.
  {
    id: 'maera.still', size: [32, 36], origin: [16, 18], fps: 10, frames: 2, loop: true, light: 0.6,
    draw(p, t) {
      const f = round(t * 10) % 2;
      const r = 11 + f * 0.4;
      p.glow(0.5, 0.5, 15, PEARL, 0.24 + f * 0.08);
      braid(p, () => 0, -10, 11, 1, 2, 1);
      head(p, 0, 0, { eye: 2, jaw: 0, flow: 0, teeth: true });
      // Hair pulled taut from its crown down to the rope either side: it is bound there, not resting.
      for (const s of [-1, 1]) {
        p.line(s * 3, -5, s * 9, -1, HAIR[3]);
        p.line(s * 4, -3, s * 8, 0, HAIR[2]);
        p.dot(s * 5, -3, HAIR[4]);
      }
      p.line(-1, 5, -3, 7, HAIR[3]);
      // The halo: a thin ring of pearl thread with gold stitches, inked outside so it parts from any gold behind it.
      for (let i = 0; i < 112; i++) {
        const a = (i / 112) * 2 * PI;
        if ((i + f * 3) % 14 === 0) continue;
        p.dot(0.5 + cos(a) * (r + 1), 0.5 + sin(a) * (r + 1) * 1.08, INK, 0.95);
      }
      for (let i = 0; i < 112; i++) {
        const a = (i / 112) * 2 * PI;
        if ((i + f * 3) % 14 === 0) continue;
        p.dot(0.5 + cos(a) * r, 0.5 + sin(a) * r * 1.08, (i + f * 2) % 7 === 0 ? GOLD : (i + f * 5) % 28 === 9 ? WHITE : PEARL);
      }
      p.dot(1, 7 + f * 2, KIT, 0.9);
      p.dot(1, 6 + f * 2, TEAL, 0.6);
    },
  },
  // The bell that marks a still point of the second pluck, hanging on a strand under its head: dull and swaying (0, 1),
  // the flash as the first pluck ends (2), ringing with its glint walking round (3 to 5).
  {
    id: 'maera.bell', size: [28, 30], origin: [14, 7], fps: 10, frames: 6, light: 0.7,
    draw(p, t) {
      const f = min(5, round(t * 10));
      bell(p, f < 2 ? 0 : f === 2 ? 1 : 2, f < 2 ? f : f - 3);
    },
  },
  // A drowned hand: bursting up (0), gripping (1), holding with twitching fingers (2, 3), letting go (4), going under (5, 6).
  {
    id: 'maera.anchor', size: [28, 64], origin: [12, 56], fps: 12, frames: 7, light: 0.6,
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
  // A head when the hands let go: falling ash-grey with its eyes sewn (0), slapping the sand (1), lying pale with its mouth
  // still working (2, 3), going under (4, 5), its hair slithering after (6), a wet stain with hair and a tooth left in it and
  // the last bubbles (7). The braid lies flat either side.
  {
    id: 'maera.sink', size: [32, 32], origin: [16, 19], fps: 12, frames: 8, light: 0.6,
    draw(p, t) {
      const f = min(7, round(t * 12));
      const FL = LOW; // the sand, below the head's middle once it lies there
      if (f === 0) {
        braid(p, () => 0, -11, 11, 0.85, 1);
        head(p, 0, 0, { eye: 2, jaw: 0.6, flow: -1.2, tone: 2 });
        return;
      }
      // The braid on the sand either side, until it slithers under.
      if (f < 6) braid(p, () => FL - 2, -11, 11, 1, f);
      if (f === 1) {
        splatAt(p, 0, FL, 1);
        head(p, 0, 1, { eye: 0, jaw: 1, flow: 0.6, tone: 1 });
        // Clods and a gob thrown off the slap.
        for (let i = 0; i < 4; i++) {
          const side = i % 2 ? 1 : -1, X = round(side * (7 + rand(i, 2) * 5)), Y = round(FL - 3 - rand(i, 3) * 4);
          if (i < 2) {
            p.dot(X, Y, SAND[4]);
            p.dot(X + 1, Y, SAND[3]);
            p.dot(X, Y + 1, INK);
          } else {
            p.dot(X, Y, BILE[3]);
            p.dot(X - side, Y + 1, BILE[2]);
          }
        }
        return;
      }
      splatAt(p, 0, FL, 1);
      if (f <= 3) {
        head(p, 0, 1, { eye: 1, jaw: f === 2 ? 1 : 0.25, flow: 0.4, tone: 1 });
        bubbles(p, 0, FL - 3, f * 0.2, 2, 6, 0.9);
        return;
      }
      if (f <= 5) {
        // Going under: drawn, then the sand put back over what is below it.
        const sink = f === 4 ? 5 : 9;
        head(clipBelow(p, FL), 0, 1 + sink, { eye: 1, jaw: f === 4 ? 1 : 0.4, flow: 0.4, tone: f === 4 ? 1 : 0 });
        sandOver(p, FL, 8);
        bubbles(p, 0, FL - 1, f * 0.25, 4, 7);
        return;
      }
      if (f === 6) {
        // The hair slithers under after it.
        for (let i = 0; i < 4; i++) p.line(-9 + i * 5, FL - 1, -7 + i * 5 + (i % 2), FL, HAIR[2 + (i % 2)]);
        remains(p, FL, 1);
        bubbles(p, 0, FL - 1, 0.6, 4, 8);
        return;
      }
      remains(p, FL, 0);
      bubbles(p, 0, FL - 1, 0.9, 3, 9, 0.85);
    },
  },
];

/** A wet stain on the sand at y, 26 px: dark and soaked, a wet sheen along its top, beads of bile standing on it. */
function splatAt(p, x, y, k) {
  const W = 13;
  for (let c = -W; c <= W; c++) {
    const q = abs(c) / W, rag = rand(c, 5);
    p.dot(x + c, y, q > 0.85 && rag < 0.5 ? SAND[2] : (c + 20) % 4 === 1 ? SAND[4] : KIT, k * (q < 0.85 ? 0.9 : 0.6));
    p.dot(x + c, y + 1, q < 0.75 ? SAND[0] : SAND[1], k);
    if (q < 0.6 || rag < 0.4) p.dot(x + c, y + 2, q < 0.4 ? SAND[0] : SAND[1], k);
    if (q < 0.35) p.dot(x + c, y + 3, SAND[1], k * 0.8);
  }
  // Bile beads standing on it.
  for (const [bx, s] of [[-9, 0], [-3, 1], [4, 0], [10, 1]]) {
    p.dot(x + bx, y - 1, BILE[2], k);
    p.dot(x + bx, y, BILE[s ? 3 : 1], k);
    if (s) p.dot(x + bx + 1, y - 1, BILE[1], k);
  }
}

/** What is left where a head went under: locks of its hair standing out of the wet sand, a tooth lying in the stain. */
function remains(p, y, twitch) {
  for (const [hx, L] of [[-6, 3], [-4, 4], [3, 2], [5, 4]]) {
    p.line(hx, y - 1, hx + (twitch && hx < 0 ? -1 : hx < 0 ? 0 : 1), y - L, HAIR[2]);
    p.dot(hx + (hx < 0 ? 0 : 1), y - L - 1, HAIR[3]);
  }
  p.dot(1, y - 1, PEARL);
  p.dot(2, y - 1, SKIN[5]);
  p.dot(1, y, INK);
}

/** The painter, drawing nothing below local y (what has gone under the sand). */
function clipBelow(p, lim) {
  const q = Object.create(p);
  const keep = (sx, sy) => p.fromY(sx + 0.5, sy + 0.5) < lim;
  q.put = (sx, sy, c, a) => keep(sx, sy) && p.put(sx, sy, c, a);
  q.add = (sx, sy, c, k) => keep(sx, sy) && p.add(sx, sy, c, k);
  q.blendPx = (sx, sy, c, a) => keep(sx, sy) && p.blendPx(sx, sy, c, a);
  return q;
}

/** The sand's lip drawn back over something going under: a crust line, darker and wet around the hole. */
function sandOver(p, y, w) {
  for (let c = -w; c <= w; c++) {
    p.px(c, y, abs(c) < w - 2 ? SAND[1] : SAND[2]);
    p.px(c, y + 1, SAND[0]);
    if (abs(c) > 2 && abs(c) < w - 1) p.px(c, y - 1, mix(SAND[2], SAND[3], 0.5));
  }
}
