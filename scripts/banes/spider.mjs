// The Widow of Hooks' bane (T-165), "Faces she has finished with", written frame by frame on PixelFX core: the faces
// pressed out of her back tear loose and go off on long bone hooks. Here: a face pushing up through the sand while bone
// hooks claw up out of a wet bulge round it; her silk strung across the lane at the height the faces will run, and its
// fall; the barbed hook at a face's next drop; the face reared up on its hooks like a harvestman and stalking, half up
// as it rears or drops, squatting to listen, and coiled to go; the ichor it flicks as it comes down and the wet drag its
// hooks leave behind; and its death, flipped onto its back like an insect, hooks curling in, sinking into a face-shaped
// stain.
import { hex, rand, noise, noise2, fly } from '../../../pixelfx/src/core/index.js';

const { sin, PI, abs, max, min, round, sqrt, hypot, atan2, floor } = Math;

// Her own colours: the faces on her back (pale ash masks, SKIN), her hide (HAIR), the hooks on her feet (BONE), her
// split belly and what runs out of it (GORE), and the kit's red with its white-hot core.
const INK = hex('#16060b');
const HAIR = ['#07050a', '#140d16', '#261825', '#402838', '#653f4e', '#976a70'].map(hex);
const SKIN = ['#2a0f18', '#4a2230', '#6b3e4a', '#8a6068', '#ab8784', '#c9aaa2'].map(hex);
const BONE = ['#1b1520', '#3a2c36', '#6b5350', '#a08569', '#cdb894', '#efe6c6'].map(hex);
const GORE = ['#240610', '#3a0d18', '#6e1826', '#a62d35', '#dc5c50', '#ffb096'].map(hex);
const KIT = hex('#ff4a5c');
const HOTW = hex('#fff4ec');
const DRYC = ['#1c0b0c', '#3a1c18', '#5a3024', '#7a4a34'].map(hex);

const frameOf = (t, fps) => round(t * fps);

// ── The face ────────────────────────────────────────────────────────────────────
// One of the faces off her back, the same ash-pale mask with black sockets and a slack dark mouth, peeled off her: a
// ragged rim of raw red flesh where it tore (her black-violet hide still on its top, a few of her hairs trailing), the
// ink outline that keeps it off the sand, hairline cracks, and a jaw that drops when it stops.
// (cx, cy) its middle; o: eyes 0 dark sockets, 1 an ember lit deep in each, 2 white; gape 0..1; lean (px, its top
// forward); white (its rim flashes); rim (a colour for the rim) and glint (white on its leading side); clip (draw only
// above this y: the sand in front of it); sq (squash, px).
function face(p, cx, cy, o = {}) {
  const sq = o.sq ?? 0, rx = 7.5 + sq * 0.5, ry = 5.6 - sq, lean = o.lean ?? 0, clip = o.clip ?? 99, seed = o.seed ?? 3;
  const sh = (y) => (lean * (cy - y)) / (ry * 2);
  const rim = o.white ? HOTW : o.rim;
  const at = (x, y, c) => {
    const Y = cy + y;
    if (Y < clip) p.px(cx + x + sh(Y), Y, c);
  };
  // her hairs, still rooted in the scrap of hide on its top, trailing back
  for (const s of [[[-3.5, -ry - 0.8], [-5.5, -ry - 2.6], [-8.5, -ry - 3], [-10.5, -ry - 1.6]], [[0, -ry - 0.8], [-1.2, -ry - 2.6], [-3.4, -ry - 3.4]], [[-rx - 1.2, -0.5], [-rx - 2.8, 1.2], [-rx - 3.2, 3.5]]]) {
    for (let i = 1; i < s.length; i++) {
      const [x0, y0] = s[i - 1], [x1, y1] = s[i], n = max(1, round(hypot(x1 - x0, y1 - y0) * 1.5));
      for (let j = 0; j <= n; j++) at(round(x0 + ((x1 - x0) * j) / n), round(y0 + ((y1 - y0) * j) / n), i === s.length - 1 && j === n ? HAIR[5] : HAIR[3]);
    }
  }
  // the torn rim: raw red flesh, ragged, longest at the back (left) where it tore from her
  p.shade(cx - 14, cy - 11, cx + 13, cy + 10, (x, y) => {
    if (y >= clip) return;
    const X = x - cx - sh(y), Y = y - cy, ang = atan2(Y, X);
    const rag = 1.3 + (noise(ang * 3.1 + 9, seed) * 0.5 + 0.5) * 1.6 + (X < 0 ? 1.1 * (-X / rx) : 0);
    const d = hypot(X / (rx + rag), Y / (ry + rag * 0.85));
    if (d > 1 || hypot(X / rx, Y / ry) <= 1) return;
    if (rim && d > 0.8) return o.glint && X > rx * 0.35 && Y < ry * 0.2 ? HOTW : rim;
    if (d > 0.84) return INK;
    const r = rand(round(x), round(y), seed);
    // raw where it tore (the back and the underside), her dark hide still on the rest
    if (X < -rx * 0.25 || Y > ry * 0.45) return r < 0.12 ? GORE[4] : r < 0.6 ? GORE[3] : GORE[2];
    return Y < -ry * 0.5 ? (r < 0.3 ? HAIR[4] : HAIR[3]) : r < 0.2 ? GORE[2] : HAIR[2];
  });
  // tags of flesh hanging off its torn underside
  for (const [x, l] of [[-5, 2], [-2, 1], [4, 1]]) {
    for (let y = 1; y <= l; y++) at(x, round(ry) + y, y === l ? GORE[3] : GORE[2]);
    at(x, round(ry) + l + 1, INK);
  }
  // the skin: ash-pale, lit from the upper left, bruised toward the tear
  p.shade(cx - rx - 2, cy - ry - 1, cx + rx + 2, cy + ry + 1, (x, y) => {
    if (y >= clip) return;
    const X = x - cx - sh(y), Y = y - cy, d = hypot(X / rx, Y / ry);
    if (d > 1) return;
    if (o.white && d > 0.84) return HOTW;
    const nz = sqrt(max(0, 1 - d * d));
    const l = (-X / rx) * 0.38 + (-Y / ry) * 0.55 + nz * 0.6;
    let i = l > 0.6 ? 5 : l > 0.2 ? 4 : l > -0.15 ? 3 : 2;
    if (d > 0.9) i = min(i, 3);
    if (X < -rx * 0.35 && d > 0.6 && rand(round(x), round(y), seed + 4) < 0.35) i = max(1, i - 2);
    return SKIN[i];
  });
  // hairline cracks where it was pressed out of her
  at(-6, -1, SKIN[1]); at(-5, -2, SKIN[1]); at(-5, -3, SKIN[2]); at(-4, -4, SKIN[2]); at(5, 1, SKIN[1]); at(6, 2, SKIN[1]); at(4, 4, SKIN[2]);
  // the sockets: black hollows under a brow, sunken bags below; an ember deep inside once open
  for (const ex of [-3, 2]) {
    at(ex, -4, SKIN[2]); at(ex + 1, -4, SKIN[2]); at(ex + 2, -4, SKIN[3]);
    for (let y = -3; y <= -2; y++) for (let x = ex; x <= ex + 2; x++) at(x, y, INK);
    at(ex, -1, ex < 0 ? INK : SKIN[2]); at(ex + 1, -1, SKIN[1]); at(ex + 2, -1, SKIN[2]);
    if (o.eyes) {
      at(ex + 1, -2, o.eyes === 2 ? HOTW : KIT);
      p.glow(cx + ex + 1 + sh(cy - 2) + 0.5, cy - 1.5, o.eyes === 2 ? 4 : 2.5, o.eyes === 2 ? HOTW : KIT, o.eyes === 2 ? 0.8 : 0.45);
    }
  }
  // the nose: two holes
  at(0, 0, SKIN[1]); at(1, 0, SKIN[0]);
  // the mouth: slack, dark, its jaw dropping out of the face as it gapes
  const g = o.gape ?? 0, x0 = -1, x1 = g >= 0.5 ? 2 : 1, mh = round(g * 3);
  for (let x = x0; x <= x1; x++) {
    for (let y = 0; y <= mh; y++) at(x, 2 + y, INK);
    at(x, 3 + mh, (x === x0 || x === x1) && mh ? SKIN[1] : SKIN[2]);
  }
  if (mh >= 2) {
    at(x0, 3, BONE[3]);
    at(x1, 2 + mh, GORE[3]);
  }
}

// Six legs under it, three a side, arched out like hers: hairy black-violet from hips hidden behind the mask up to a knee
// past its rim, then bone down to a hooked foot on the sand. legs[j] (j 0..5: left 0..2, right 3..5): dx (px, along the
// run), lift (px), tuck (px, drawn in toward the face).
function hooks(p, cx, legs, o = {}) {
  const clip = o.clip ?? 99;
  for (let j = 0; j < 6; j++) {
    const s = j < 3 ? -1 : 1, k = j % 3, L = legs[j] ?? {}, dx = L.dx ?? 0, lift = L.lift ?? 0, tuck = L.tuck ?? 0;
    const hip = [cx + s * (3 + k * 1.5), -6 - k * 0.5];
    const knee = [cx + s * (7.8 + k * 2.4 - tuck * 0.4) + dx * 0.4, -12 + k * 2.6 - lift * 0.5];
    const foot = [cx + s * (8.5 + k * 2.8 - tuck) + dx, -lift];
    if (knee[1] >= clip) continue;
    p.line(hip[0], hip[1] + 1, knee[0], knee[1] + 1, INK);
    p.line(hip[0], hip[1], knee[0], knee[1], HAIR[4]);
    p.px(knee[0], knee[1] - 1, INK);
    p.px(knee[0] - s, knee[1] - 1, INK);
    p.px(knee[0], knee[1], HAIR[5]);
    p.line(knee[0] + s, knee[1] + 1, foot[0] + s, foot[1], INK);
    p.line(knee[0], knee[1] + 1, foot[0], foot[1], BONE[4]);
    p.px(foot[0] - s, foot[1], BONE[5]);
    p.px(foot[0] - s, foot[1] - 1, INK);
  }
}

/** Legs walking: a tripod gait over a 4-frame turn, `u` 0..1. */
function gait(u) {
  const out = [];
  for (let j = 0; j < 6; j++) {
    const tri = (j === 0 || j === 2 || j === 4) ? 0 : 0.5;
    const v = (u + tri) % 1;
    if (v < 0.5) out.push({ dx: round(2 - 8 * v), lift: 0 });
    else {
      const w = (v - 0.5) * 2;
      out.push({ dx: round(-2 + 4 * w), lift: round(2.6 * sin(PI * w)) });
    }
  }
  return out;
}

// ── The rise (warning) ──────────────────────────────────────────────────────────
// The sand heaves as a wet black blister, cracks red, splits, and a face pushes up out of it, sockets dark; either side
// a wet bulge of sand swells and her bone hooks claw up out of it and curl in over the face. Frames 0-4 it rises, 5 it
// twitches, 6 the eyes light white (the hero frame), 7 they burn red; the hooks' points run red-hot from 5 on.
function boneHook(p, bx, s, h, reach, grow, lvl, twitch) {
  // a curved hook from its root in the bulge (bx, 0) up and over toward the face, its point turned down
  const tip = [bx - s * reach, -h + 1 + twitch], ctl = [bx + s * 2.5, -h - 4];
  const pts = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    if (t > grow) break;
    const a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t;
    pts.push([t, round(a * bx + b * ctl[0] + c * tip[0]), round(b * ctl[1] + c * tip[1])]);
  }
  for (const [t, x, y] of pts) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.px(x + dx, y + dy, INK);
    if (t < 0.45) p.px(x + 2 * s, y, INK);
  }
  for (const [t, x, y] of pts) {
    let c = t < 0.15 ? GORE[2] : t < 0.55 ? BONE[2] : t < 0.85 ? BONE[3] : BONE[4];
    if (lvl && t > 0.7) c = lvl === 2 && t > 0.88 ? HOTW : t > 0.85 ? KIT : GORE[3];
    p.px(x, y, c);
    if (t < 0.45) p.px(x + s, y, t < 0.15 ? GORE[1] : BONE[1]);
  }
  if (grow >= 1 && lvl) p.glow(tip[0], tip[1], 3, KIT, lvl === 2 ? 0.6 : 0.3);
}

function bulge(p, s, hgt, seed) {
  // a dark wet swelling of sand at the hooks' roots, ooze beading on its lip
  if (hgt <= 0) return;
  const c0 = s * 11.5, w = 4.8;
  for (let x = round(c0 - w); x <= round(c0 + w); x++) {
    const v = 1 - ((x - c0) / w) ** 2;
    if (v <= 0) continue;
    const top = -round(hgt * sqrt(v));
    p.px(x, top - 1, INK);
    for (let y = top; y <= 0; y++) p.px(x, y, y === top ? HAIR[3] : rand(x, y, seed) < 0.25 ? GORE[1] : HAIR[1]);
    if (rand(x, seed + 2) < 0.38) { p.px(x, top - 1, GORE[2]); if (rand(x, seed + 3) < 0.4) p.px(x, top - 2, GORE[4]); }
  }
}

function blister(p, h, split, seed) {
  // a dome of wet black skin rising out of the sand, red cracks through it
  if (h <= 0) return;
  const rx = 9 + h * 0.4;
  p.shade(-rx - 1, -h - 1, rx + 1, 1, (x, y) => {
    const top = -h * sqrt(max(0, 1 - (x / rx) ** 2));
    if (y < top - 0.5 || y > 0.5) return;
    if (split && abs(x) < split && y < -0.5) return;
    if (y < top + 0.6) return INK;
    const crack = abs(noise(x * 0.5 + seed, seed) * 3 - (y + h * 0.4)) < 0.55;
    if (crack) return h > 3 ? KIT : GORE[3];
    return x < -2 && y < top + 1.6 ? HAIR[3] : HAIR[1];
  });
}

function drawRise(p, t) {
  const f = frameOf(t, 10);
  const H = [2, 4, 5, 4, 0, 0, 0, 0][f], d = [99, 99, 9, 4, 0, 1, 0, 0][f];
  const lvl = f >= 6 ? (f === 6 ? 2 : 1) : f === 5 ? 1 : 0;
  const grow = [0.25, 0.5, 0.72, 0.9, 1, 1, 1, 1][f], bh = [1, 2, 3, 3, 3, 3, 3, 3][f];
  // the hooks behind the face, the bulges in front of their roots
  for (const s of [-1, 1]) {
    for (const [bx, h, reach, tw] of [[9, 13, 4, 1], [11.5, 11, 5, 0], [14, 8, 4, 1]]) boneHook(p, s * bx, s, h, reach, grow, lvl, f === 5 ? tw : 0);
    bulge(p, s, bh, 7 + s);
  }
  if (H) blister(p, H, f >= 2 ? 4 + f : 0, 5);
  if (d < 99) {
    const clip = 0;
    if (f >= 3) hooks(p, 0, (f === 3 ? gait(0.25) : f === 5 ? gait(0.6) : gait(0).map(() => ({}))).map((l) => ({ ...l, tuck: 4 })), { clip });
    face(p, 0, -8 + d, { eyes: f === 6 ? 2 : f === 7 ? 1 : 0, gape: f === 5 ? 0.4 : f >= 6 ? 0.8 : 0, clip, white: f === 6, sq: f === 5 ? 0.6 : 0 });
    if (d > 0) {
      // sand and slime round its neck as it pushes through
      for (let x = -7; x <= 7; x++) p.px(x, -1, (x + f) % 3 ? HAIR[1] : GORE[2]);
      for (let x = -9; x <= 9; x += 2) p.px(x, 0, INK);
    }
  }
  if (f >= 6) p.glow(0, -8, 9, KIT, f === 6 ? 0.5 : 0.25);
}

// ── The run ────────────────────────────────────────────────────────────────────
// To go it rears up on its hooks like a harvestman: the face carried at the height of a face (its middle 31 px over the
// sand, where the silk is strung), six long thin legs knuckled up over it and down to hooked feet on the sand, stepping
// in a tripod gait, a smear of its rim and a string of drops trailing off its torn edge. Frames 0-3 the stride, 4 its
// first step (white-rimmed, white-eyed), 5 half up: rearing before a run, or dropping onto a stop (its middle 17 px up).
// The legs are thin and dark and the face pale and lit, so what hurts (the face) reads apart from what does not.
function stilts(p, cx, cy, legs, o = {}) {
  const reach = o.reach ?? 1;
  for (let j = 0; j < 6; j++) {
    const s = j < 3 ? -1 : 1, k = j % 3, L = legs[j] ?? {}, dx = L.dx ?? 0, lift = L.lift ?? 0;
    const hip = [cx + s * (3 + k * 1.5), cy + 1 - k * 0.5];
    const knee = [cx + s * (9 + k * 3) * reach + dx * 0.35, cy - 9 - (k === 1 ? 3 : k === 0 ? 2 : 0) * reach - lift * 0.3];
    const foot = [cx + s * (12 + k * 3.5) * reach + dx, -lift];
    // the far side of each limb in ink, the near side lit
    p.line(hip[0], hip[1] + 1, knee[0], knee[1] + 1, INK);
    p.line(hip[0], hip[1], knee[0], knee[1], HAIR[4]);
    p.px(knee[0], knee[1] - 1, INK);
    p.px(knee[0] + s, knee[1] - 1, INK);
    p.px(knee[0], knee[1], HAIR[5]);
    p.line(knee[0] + s, knee[1] + 1, foot[0] + s, foot[1], INK);
    p.line(knee[0], knee[1] + 1, foot[0], foot[1] - 2, BONE[2]);
    p.px(foot[0], foot[1] - 1, BONE[3]);
    // the hooked foot, its point turned in
    p.px(foot[0] - s, foot[1], BONE[5]);
    p.px(foot[0] - s, foot[1] - 1, INK);
    if (!lift) p.px(foot[0], foot[1] + 1, GORE[1]);
  }
}

/** Stilt legs striding: a tripod gait over a 4-frame turn, `u` 0..1. */
function stride(u) {
  const out = [];
  for (let j = 0; j < 6; j++) {
    const tri = (j === 0 || j === 2 || j === 4) ? 0 : 0.5;
    const v = (u + tri) % 1;
    if (v < 0.5) out.push({ dx: round(3 - 12 * v), lift: 0 });
    else {
      const w = (v - 0.5) * 2;
      out.push({ dx: round(-3 + 6 * w), lift: round(4 * sin(PI * w)) });
    }
  }
  return out;
}

function drawRun(p, t) {
  const f = frameOf(t, 12) % 6;
  if (f === 5) {
    // half up: legs bent under it, knees high, the face between, eyes lit, jaw open
    const cy = -17;
    stilts(p, 0, cy, stride(0.1).map((l) => ({ dx: l.dx >> 1, lift: 0 })), { reach: 0.85 });
    face(p, 0, cy, { eyes: 1, gape: 0.7, lean: 1, sq: 0.4, seed: 3 });
    for (const [y, len, c] of [[cy - 6, 4, HAIR[3]], [cy + 2, 5, GORE[3]]])
      for (let i = 0; i < len; i++) p.dot(-9 - i, y + i, c, 1 - i / len);
    p.glow(1, cy + 2, 6, KIT, 0.2);
    return;
  }
  const hero = f === 4, u = (f % 4) / 4, bob = f % 2;
  const cy = -31 - bob;
  // the smear it leaves at the height of its face, and drops strung off its torn edge
  for (const [y, len, c] of [[cy - 5, 7, HAIR[3]], [cy - 1, 11, GORE[3]], [cy + 3, 8, SKIN[2]]])
    for (let i = 0; i < len; i++) p.dot(-9 - i, y, c, 1 - i / len);
  stilts(p, 0, cy, stride(u));
  face(p, 0, cy, { eyes: hero ? 2 : 1, gape: 0.35 + 0.25 * bob, lean: 2, white: hero, seed: 3 });
  const drops = [[-9, cy + 7 + ((f * 3) % 7), GORE[3]], [-12, cy + 6 + ((f * 5) % 9), GORE[2]], [-6, cy + 9 + ((f * 2) % 5), GORE[4]]];
  for (const [x, y, c] of drops) { p.px(x, y, c); p.px(x, y - 1, INK); }
  p.glow(1, cy + 1, 8, KIT, hero ? 0.55 : 0.18);
}

// ── The freeze ─────────────────────────────────────────────────────────────────
// Stopped dead to listen: its jaw hanging and working, a hook tapping, a twitch through it (frames 0-2). Frame 3: the
// coil, just before it goes again: hooks bunched in under it, its body sunk a pixel, its rim run red with a white glint
// on the side it will go.
function drawFreeze(p, t) {
  const F = frameOf(t, 12);
  if (F === 3) {
    hooks(p, 0, [0, 1, 2, 3, 4, 5].map((j) => ({ tuck: 2.5, dx: j < 3 ? 1 : -1 })));
    face(p, 0, -7, { eyes: 1, gape: 0.2, sq: 0.7, rim: KIT, glint: true, lean: 1, seed: 3 });
    p.glow(3, -8, 10, KIT, 0.4);
    return;
  }
  const f = F % 3;
  const legs = gait(0.1).map(() => ({ dx: 0, lift: 0 }));
  legs[3 + f] = { dx: 1, lift: 3 };
  legs[f === 1 ? 0 : 1] = { dx: 0, lift: 1 };
  hooks(p, 0, legs);
  face(p, f === 1 ? 1 : 0, -8 + (f === 2 ? 0.6 : 0), { eyes: 1, gape: [0.6, 1, 0.8][f], sq: f === 2 ? 0.5 : 0, seed: 3 });
  if (f) p.px(1 + (f === 1 ? 1 : 0), -1, GORE[f === 1 ? 4 : 3]);
  p.glow(1, -6, 6, KIT, 0.1 + 0.06 * (f === 1));
}

// ── The spatter and the drag ──────────────────────────────────────────────────
// Stopping dead flicks a gob of red-black ichor on forward off its torn rim: beads arc ahead and land in splats, the
// biggest in a pool. Behind the stop, the wet drag its hooks left over the last stretch: a smear thinning to nothing,
// clawed through by hook-scratches. Frames 0-4 the flick and the flight, 5 all landed (held while it fades).
const BEADS = Array.from({ length: 5 }, (_, i) => {
  // spread in an arc ahead of it, low enough that every bead is down by the last frame
  const vx = 22 + (i / 4) * 60 + rand(i, 61) * 8, vy = -55 + rand(i, 62) * 40, y0 = -9 + rand(i, 63) * 2, G = 700;
  // where it lands (y = -1)
  const tl = (-vy + sqrt(vy * vy + 2 * G * (-1 - y0))) / G;
  return { vx, vy, y0, lx: min(21, round(11 + vx * tl)), c: rand(i, 65) < 0.35 ? 1 : 0 };
});
// Its ichor is darker than her red, near black, glossy, so it shows on the red smear it lands on.
function splat(p, x, w, c) {
  for (let i = -w - 1; i <= w + 1; i++) p.px(x + i, 0, abs(i) > w ? INK : GORE[0]);
  for (let i = -w; i <= w; i++) p.px(x + i, -1, abs(i) === w ? INK : GORE[1]);
  p.px(x, -2, INK);
  p.px(x - 1 + (w > 1 ? 1 : 0), -1, c);
}
function drag(p, f, seed) {
  for (let x = -24; x <= -3; x++) {
    const u = (x + 24) / 21, n = noise(x * 0.31, seed);
    const th = u > 0.55 ? 2 : u > 0.18 ? 1 : n > -0.1 ? 1 : 0;
    if (!th) continue;
    p.px(x, 1, INK);
    p.px(x, 0, GORE[0]);
    if (th > 1) p.px(x, -1, n > 0.3 ? (f < 5 ? GORE[5] : GORE[4]) : n > -0.2 ? GORE[1] : GORE[2]);
    p.px(x, -th, INK);
    // the hooks' scratches through it, ahead of the smear
    if (rand(x, seed + 1) < 0.22 && u > 0.1) { p.px(x, -th - 1, GORE[1]); p.px(x - 1, -th - 1, INK); }
  }
}
function drawSpatter(p, t) {
  const f = frameOf(t, 20), tt = f / 20;
  drag(p, f, 13);
  if (f <= 1) {
    const x0 = 12 + f * 3;
    for (let y = -11; y <= -5; y++) for (let x = x0 - 3; x <= x0 + 3; x++) {
      const d = abs(x - x0) + abs(y + 8);
      if (d > 3) continue;
      p.px(x, y, d === 3 ? INK : d === 0 ? (f ? KIT : HOTW) : d === 1 ? KIT : GORE[3]);
    }
    p.line(6, -8, x0 - 3, -8, GORE[2]);
    p.glow(x0, -8, 4, KIT, f ? 0.3 : 0.6);
  }
  if (f >= 5) {
    // the pool where the gob came down, and every bead in its own splat
    const px0 = 12;
    for (let x = px0 - 1; x <= px0 + 6; x++) p.px(x, 0, x === px0 - 1 || x === px0 + 6 ? INK : GORE[0]);
    for (let x = px0; x <= px0 + 5; x++) p.px(x, -1, x === px0 || x === px0 + 5 ? INK : x === px0 + 2 ? GORE[5] : x === px0 + 3 ? GORE[3] : GORE[1]);
    for (let x = px0 + 1; x <= px0 + 4; x++) p.px(x, -2, INK);
    for (const b of BEADS) splat(p, b.lx, 1, b.c ? GORE[3] : KIT);
    return;
  }
  for (const b of BEADS) {
    let [x, y] = fly(11, b.y0, b.vx, b.vy, tt + 0.02, 700);
    x = min(x, 21);
    if (y >= -1) { splat(p, b.lx, 1, b.c ? GORE[3] : KIT); continue; }
    // a 2-px bead, inked round, lit on top
    p.px(x - 1, y, INK); p.px(x + 2, y, INK); p.px(x - 1, y + 1, INK); p.px(x + 2, y + 1, INK);
    p.px(x, y - 1, INK); p.px(x + 1, y - 1, INK); p.px(x, y + 2, INK); p.px(x + 1, y + 2, INK);
    p.px(x, y, b.c ? GORE[4] : KIT); p.px(x + 1, y, GORE[3]); p.px(x, y + 1, GORE[3]); p.px(x + 1, y + 1, GORE[2]);
  }
}

// ── The sink (aftermath) ───────────────────────────────────────────────────────
// It flips onto its back: a human profile lying face-up on the sand, nose and lips to the sky, the hooks underneath now
// in the air, curling in like a dead insect's. The mouth keeps working. Then it sinks, leaving a damp face-shaped stain
// with a dark rim, a wet halo soaking out round it at first, and one curled hook standing in it, which dries and fades.
const PROFILE = { '-9': 3, '-8': 4, '-7': 5, '-6': 4, '-5': 5, '-4': 4, '-3': 4, '-2': 5, '-1': 5, 0: 6, 1: 8, 2: 6, 3: 4, 4: 5, 5: 5, 6: 5, 7: 5, 8: 4, 9: 4, 10: 3 };
function profile(p, x0, base, mouth, curl, clip, seed) {
  for (let j = 0; j < 6; j++) {
    const s = j < 3 ? -1 : 1, k = j % 3, tw = (j * 7 + seed) % 3 === 0 && curl < 1 ? 1 : 0;
    const hx = x0 + s * (5 + k * 2), hy = base - 2;
    const kx = hx + s * (2 - curl), ky = hy - 4 - k + curl - tw;
    const fx = kx - s * (1 + curl * 2), fy = ky + curl * 2;
    if (ky >= clip) continue;
    p.line(hx + s, hy, kx + s, ky, INK);
    p.line(hx, hy, kx, ky, HAIR[4]);
    p.px(kx, ky - 1, INK);
    p.line(kx, ky, fx, fy, HAIR[5]);
    p.px(fx, fy + 1, BONE[5]);
  }
  for (let X = -9; X <= 10; X++) {
    let h = PROFILE[X];
    if (X === -4 || X === -3) h -= round(mouth * 2);
    const x = x0 + X;
    for (let y = base - h - 1; y <= base; y++) {
      if (y >= clip) continue;
      const r = base - y;
      let c;
      if (y === base - h - 1) c = INK;
      else if (r <= 1) c = rand(x, y, seed) < 0.5 ? GORE[2] : GORE[3];
      else if (y === base - h) c = X >= -1 && X <= 1 ? SKIN[5] : SKIN[4];
      else c = r === 2 ? SKIN[2] : y === base - h + 1 ? SKIN[4] : SKIN[3];
      if ((X === -4 || X === -3) && r >= 2 && mouth > 0.3) c = y === base - h ? INK : c;
      if ((X === 3 || X === 4) && y === base - h) c = INK;
      p.px(x, y, c);
    }
  }
  if (base - PROFILE[3] + 1 < clip) p.px(x0 + 3, base - PROFILE[3] + 1, mouth > 0.1 ? KIT : GORE[3]);
  if (base + 1 < clip) for (let X = -9; X <= 10; X++) p.px(x0 + X, base + 1, INK);
}

function stain(p, k, halo, seed) {
  // the damp face-shaped stain on the sand: dark rim, wet middle, socket and mouth hollows; k 1 wet .. 0 gone
  if (k <= 0) return;
  const rx = 13, ry = 2.6;
  p.shade(-rx - 4, -3, rx + 4, 3, (x, y) => {
    const d = hypot(x / rx, (y - 0.5) / ry);
    const n = noise2(x * 0.35, y * 0.7, seed) * 0.25;
    if (d > 1 + n * 0.3) {
      // the wet halo soaking out into the sand
      if (halo && d < 1.3 + n && y >= 0 && rand(round(x), round(y), seed + 3) < 0.7) return GORE[1];
      return;
    }
    if (d > (1 - 0.25) * k + n * 0.1 && k < 0.5 && rand(round(x), round(y), seed) > k * 2) return;
    if (d > 0.84) return INK;
    const hollow = ((abs(x - 3.5) < 1.6 || abs(x + 2.5) < 1.6) && abs(y) < 0.8) || (abs(x - 0.5) < 2 && y > 0.5 && y < 1.6);
    if (hollow) return INK;
    return k > 0.6 ? (y < 0 ? GORE[2] : GORE[1]) : y < 0 ? DRYC[2] : DRYC[1];
  });
}

function drawSink(p, t) {
  const f = frameOf(t, 6);
  const seed = 9;
  if (f === 0) {
    hooks(p, 0, [0, 1, 2, 3, 4, 5].map(() => ({ lift: 3, tuck: 4 })));
    face(p, 0, -10, { eyes: 1, gape: 1, sq: 2.2, lean: -2, seed: 3 });
    return;
  }
  const sinkBy = [0, 0, 0, 0, 0, 1, 3, 5, 99, 99][f];
  if (f >= 4) stain(p, f <= 7 ? 1 : f === 8 ? 0.6 : 0.3, f <= 6, seed);
  if (sinkBy < 99) {
    const mouth = [0, 1, 0.3, 1, 0.2, 0.6, 0.2, 0][f];
    const curl = min(1, (f - 1) / 4);
    profile(p, 0, -2 + sinkBy, mouth, curl, 0, seed);
    if (sinkBy) for (let x = -10; x <= 10; x += 3) p.px(x, -1, GORE[2]);
  } else {
    const c = f === 8 ? BONE[4] : BONE[3];
    p.px(4, -1, INK); p.px(4, -2, c); p.px(4, -3, c); p.px(4, -4, c); p.px(3, -5, c); p.px(2, -5, c); p.px(2, -4, BONE[5]);
    p.px(5, -2, INK); p.px(5, -3, INK); p.px(5, -4, INK);
  }
}

// ── The silk (warning) ────────────────────────────────────────────────────────
// Her silk strung across the lane at exactly the height the faces will run: an upper strand over the top of their faces
// (38 px over the sand) and a lower one under them (24 px), wet and beaded with red, with loose threads zigzagging
// between, so the band between the strands is what will hurt and the sand under it is not. Warm, hot, and white at the
// strike, when the beads flash and a white core runs along both strands. Two variants (A, B) from different noise, so
// the mirrored last tile is not the first one reflected. Frames: A warm 0-1, A hot 2-3, B warm 4-5, B hot 6-7, and the
// strike, A 8, B 9.
const SEEDS = [17, 53];
const TOP = -38, BOT = -24;
const SILK = [hex('#5c4a52'), hex('#a8969a'), hex('#e6dad6')];
/** Where a strand runs at x: its base, give or take a pixel of sag between her anchors. */
function strandY(x, base, sd, k) {
  const e = x < 8 ? 0 : 1;
  return base + e * round((noise(x * 0.045 + k * 3, sd) * 0.5 + 0.5) * 1.2);
}
const BEADS_AT = SEEDS.map((sd) => Array.from({ length: 128 }, (_, x) => rand(x, sd + 31) < 0.11 ? (rand(x, sd + 32) < 0.35 ? 2 : 1) : 0));
const ZIGS = SEEDS.map((sd) => {
  const out = [];
  for (let x = 6; x < 124; ) {
    const w = 6 + floor(rand(x, sd + 40) * 9);
    out.push([x, min(127, x + w), rand(x, sd + 41) < 0.5]);
    x += w + floor(rand(x, sd + 42) * 6);
  }
  return out;
});
function strand(p, base, k, sd, v, hot, white, ph) {
  for (let x = 0; x < 128; x++) {
    const y = strandY(x, base, sd, k);
    p.px(x, y - 1, INK);
    p.px(x, y + 1, INK);
    p.px(x, y, white ? HOTW : x < 6 ? SILK[0] : (x + ph * 3) % 9 === 0 ? SILK[2] : SILK[1]);
    const b = BEADS_AT[v][(x + k * 41) % 128];
    if (b && x > 6 && x < 125) {
      // a bead of her red hanging off it
      p.px(x, y + 1, white ? HOTW : hot ? KIT : GORE[3]);
      if (b > 1) { p.px(x, y + 2, hot || white ? KIT : GORE[2]); p.px(x, y + 3, INK); p.px(x - 1, y + 2, INK); p.px(x + 1, y + 2, INK); }
      else p.px(x, y + 2, INK);
      if (hot || white) p.glow(x, y + 1, 2.5, KIT, white ? 0.6 : 0.3);
    }
    if ((hot || white) && x % 3 === 0) p.light(x, y, KIT, white ? 0.35 : 0.12);
  }
}
function drawSilk(p, t) {
  const F = frameOf(t, 6), v = F >= 8 ? F - 8 : F >> 2, sd = SEEDS[v];
  const white = F >= 8, hot = white || (F & 2) > 0, ph = F & 1;
  // loose threads between the strands, faint, so the band reads as one thing
  for (const [x0, x1, up] of ZIGS[v]) {
    const ya = strandY(x0, up ? BOT : TOP, sd, up ? 1 : 0), yb = strandY(x1, up ? TOP : BOT, sd, up ? 0 : 1);
    p.line(x0, ya, x1, yb, white ? SILK[2] : SILK[0], hot ? 0.9 : 0.7);
  }
  strand(p, TOP, 0, sd, v, hot, white, ph);
  strand(p, BOT, 1, sd, v, hot, white, ph);
}

// ── Its fall (aftermath) ──────────────────────────────────────────────────────
// When the last face is done the silk lets go: both strands snap into lengths that sag, drop and drape onto the sand,
// then shrivel brown and break up, the beads drying to scabs. Frames 0-5 of variant A, 6-11 of B.
const CUTS = SEEDS.map((sd) => {
  const out = [0];
  for (let x = 0; x < 128; ) { x += 18 + floor(rand(x, sd + 50) * 22); out.push(min(128, x)); }
  return out;
});
function drawFall(p, t) {
  const F = frameOf(t, 3), v = F >= 6 ? 1 : 0, f = F - v * 6, sd = SEEDS[v];
  const drop = [3, 10, 22, 99, 99, 99][f], sag = [3, 6, 9, 0, 0, 0][f];
  for (const [k, base] of [[0, TOP], [1, BOT]]) {
    const cuts = CUTS[v];
    for (let c = 0; c + 1 < cuts.length; c++) {
      const a = cuts[c] + 1 + k * 2, b = cuts[c + 1] - 1;
      const late = rand(c, sd + 60 + k) * 0.6;
      for (let x = a; x < b; x++) {
        const u = (x - a) / max(1, b - a);
        let y = strandY(x, base, sd, k) + round(drop * (1 + late) + sag * sin(PI * u));
        const lying = y >= -1;
        if (lying) y = -1 + (rand(x, sd + 61 + k) < 0.3 ? -1 : 0) - (k ? 0 : (noise(x * 0.3, sd + 62) > 0.4 ? 1 : 0));
        if (f >= 4 && rand(x, sd + 63 + k) < (f === 4 ? 0.3 : 0.6)) continue;
        p.px(x, y + 1, INK);
        p.px(x, y, f >= 4 ? DRYC[2] : f === 3 ? SILK[0] : SILK[1]);
        const bd = BEADS_AT[v][(x + k * 41) % 128];
        if (bd && x > a) { p.px(x, y - 1, INK); p.px(x, y, f >= 3 ? DRYC[1] : GORE[2]); }
      }
    }
  }
}

// ── The tick ───────────────────────────────────────────────────────────────────
// Where a face will next stop: one of her foot-hooks driven into the sand, dark wet bone with a barbed point leaning the
// way the face will come, and a little dark puncture pool at its foot. Three heights (11, 13, 15 px) so ticks close
// together do not stand in a row; each warm and hot. Frame = height * 2 + hot.
function drawTick(p, t) {
  const f = frameOf(t, 8), hh = [11, 13, 15][f >> 1], hot = f & 1;
  const tip = hot ? HOTW : KIT, red = hot ? KIT : GORE[3];
  // the puncture pool
  for (let x = -4; x <= 2; x++) p.px(x, 0, x === -4 || x === 2 ? INK : GORE[0]);
  for (let x = -3; x <= 1; x++) p.px(x, -1, x === -3 || x === 1 ? INK : x === -2 ? GORE[3] : GORE[1]);
  // the shank
  const top = -hh + 3;
  for (let y = top; y <= -2; y++) { p.px(-2, y, INK); p.px(-1, y, BONE[3]); p.px(0, y, BONE[2]); p.px(1, y, INK); }
  // its barbed point, leaning forward
  for (const [x, y] of [[-1, top - 1], [0, top - 2], [1, top - 3], [2, top - 4], [3, top - 3], [3, top - 2], [2, top - 1], [1, top], [-2, top - 1]]) p.px(x, y, INK);
  p.px(0, top - 1, BONE[3]); p.px(1, top - 1, BONE[2]); p.px(1, top - 2, red); p.px(2, top - 3, tip); p.px(2, top - 2, red);
  // the barb: a thorn off the shank turned back down
  p.px(1, top + 2, BONE[3]); p.px(2, top + 3, red); p.px(2, top + 2, INK); p.px(3, top + 3, INK); p.px(2, top + 4, INK); p.px(1, top + 3, INK);
  // her red run down it
  for (let y = top + 1; y <= top + 3; y++) p.px(-1, y, y === top + 3 ? GORE[2] : red);
  p.px(-1, -2, GORE[2]); p.px(0, -2, GORE[1]);
  p.glow(2, top - 3, 4, KIT, hot ? 0.6 : 0.3);
}

export const ANIMS = [
  { id: 'spider.face.rise', size: [36, 19], origin: [18, 17], fps: 10, frames: 8, seed: 1, draw: drawRise },
  { id: 'spider.silk', size: [128, 24], origin: [0, 41], fps: 6, frames: 10, loop: true, seed: 1, draw: drawSilk },
  { id: 'spider.lane.tick', size: [11, 21], origin: [5, 20], fps: 8, frames: 6, seed: 1, draw: drawTick },
  { id: 'spider.face.run', size: [48, 50], origin: [24, 48], fps: 12, frames: 6, loop: true, seed: 1, draw: drawRun },
  { id: 'spider.face.freeze', size: [34, 19], origin: [17, 17], fps: 12, frames: 4, seed: 1, draw: drawFreeze },
  { id: 'spider.face.spatter', size: [48, 20], origin: [24, 18], fps: 20, frames: 6, seed: 1, draw: drawSpatter },
  { id: 'spider.face.sink', size: [34, 21], origin: [17, 17], fps: 6, frames: 10, seed: 1, draw: drawSink },
  { id: 'spider.silk.fall', size: [128, 44], origin: [0, 41], fps: 3, frames: 12, seed: 1, draw: drawFall },
];
