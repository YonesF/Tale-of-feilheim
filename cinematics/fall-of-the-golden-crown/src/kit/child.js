// A child of Aurelheim, seen from behind (TREATMENT.md §5): a small figure in a plain linen smock (P.smock), auburn hair in
// two short tails tied with sky-blue ribbons (P.hairChild, P.sky), bare arms (P.skinChild) holding up a sprig of pink
// blossom toward someone in front of it. Never a face: the back of the head, the parting, the tails, the nape.
//
// child(g, e, P, o) draws one figure. Local units match knight.js (KH = 1000 = a standing knight's height): the soles at
// y = 0, the crown of the head at y ≈ −600 (a child of about six), the body centred on x = 0, y down. The child stands
// with its back to the camera, turned a little toward screen LEFT (3/4 from behind), and offers the sprig forward-left:
// put the one it offers it to on its left (o.flip: true mirrors the figure to face screen right). Place it with
// g.translate / g.scale; shading, rim and line weight follow g's transform (as in knight.js).
// o = {
//   wind     cycle phase for the tails, the ribbons and the smock's hem: pass q12(t) (it steps on twos); windAmp 0..2
//   reach    0..1: the arms from held close to the chest (0) to stretched out forward-left and up (1); default .7
//   to       [x, y] local: the point the sprig's tip reaches for (instead of reach; clamped to the arms' length)
//   aim      [dx, dy] local: the sprig's direction, from the hands to its tip (default [-.8, -.6], up toward the left)
//   light    [dx, dy] screen direction toward the key light (default [-.5, -.85]: up-left, in front of the child)
//   rim      { c, d: [dx, dy] px } a rim light (as cel(): d points away from the light, the rim lies on the light side)
//   shade    multiplier of the hard shadow's width (backlit figures: 1.5–2)
//   blossom  { f, s, h, l } the blossom's colours (default: pink, relit by P's lighting set)
//   glow     false → paint nothing on e now (call the returned .glow(e) after a celLayer); glowA 0..2 its strength
//   release  true: the child has let go of the sprig: no sprig, the hands drawn open and drawn back a little from where
//            they held it (draw the sprig where it now lies with sprigAlone())
//   settle   0 | 1 | 2: the end of a step, two drawings: 1 = the right heel still raised, the smock's hem swung left;
//            2 = the heel down, the hem swinging back past the middle; 0 = standing }
// Returns { pt: { head, nape, hands, sprig (the blossom cluster's centre), tip }, glow(e) } in screen px on g's canvas.
// P may carry its own lighting set as P.lights ({ lit, shade, line }, as pal.js LIGHTS) for the colours relit here.
//
// sprigAlone(g, e, P, o) draws the sprig by itself (the same drawing the child holds), in the child's local units:
// o.at = the point where the hands held it, o.aim = its direction from there to the tip, light / rim / shade / blossom
// as child(). Returns { tip, cluster } in screen px.
import { cel, path, ribbon, flutter, line, hex, airbrush, TAU, LWK } from '../cel.js';
import { LIGHTS } from '../pal.js';

export const CH = 600;   // the child's height in knight units
export const CHILD = { head: [-4, -530], nape: [-2, -470], shoulderF: [-52, -438], shoulderN: [56, -436], hem: -222, top: -600 };
const ARM = { a: 92, b: 82 };   // upper arm, forearm (shoulder → wrist)
const STEM = 150;               // the sprig, from the hands to its tip

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const nrm = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mulv = (a, k) => [a[0] * k, a[1] * k];

// colours the palette does not carry: specified like pal.js BASE and relit by the figure's lighting set
const BLOSSOM = { f: '#ffd2df', s: '#ee96b6', h: '#fff7fa', l: '#a8446e' };
const LEAF = { f: '#a4d074', s: '#5f9454', h: '#e4f6b2', l: '#2f5232' };
const STAMEN = '#ffd23c';
function relit(M, P) {
  const L = (P && P.lights) || LIGHTS[P && P.name] || LIGHTS.golden;
  const m = (c, k) => '#' + hex(c).map((x, i) => clamp(Math.round(x * k[i]), 0, 255).toString(16).padStart(2, '0')).join('');
  return { f: m(M.f, L.lit), s: m(M.s, L.shade), h: m(M.h, L.lit), l: m(M.l, L.line) };
}

// shading, line weight and rim in local units, from g's current transform
function makeK(g, P, o) {
  const m = g.getTransform(), det = m.a * m.d - m.b * m.c || 1, sc = Math.sqrt(Math.abs(det)) || 1;
  const inv = v => [(m.d * v[0] - m.c * v[1]) / det, (-m.b * v[0] + m.a * v[1]) / det];
  const L = nrm(inv(nrm(o.light ?? [-.5, -.85])));
  const sd = Math.max(10, 5 / sc) * (o.shade ?? 1), hd = Math.max(4, 2.2 / sc);
  const lwPx = (2.0 + .5 * Math.min(2.2, sc)) * LWK.k;
  const rim = o.rim ? { c: o.rim.c, d: inv(o.rim.d ?? [3, 2]) } : null;
  const scr = p => [m.a * p[0] + m.c * p[1] + m.e, m.b * p[0] + m.d * p[1] + m.f];
  return { g, P, sc, L, sd, so: [L[0] * sd, L[1] * sd], ho: [-L[0] * hd, -L[1] * hd], lw: lwPx / sc, lt: lwPx * .6 / sc, rim, scr };
}
const mat = (K, M, x = {}) => ({ f: M.f, s: M.s, so: K.so, h: M.h, ho: K.ho, l: M.l, lw: K.lw, rim: K.rim, ...x });
const soK = (K, k) => [K.so[0] * k, K.so[1] * k];

// a tapered limb A → B (widths wa, wb) with rounded ends
function limb(A, B, wa, wb) {
  const d = nrm(sub(B, A)), n = [-d[1], d[0]];
  return [add(A, mulv(n, wa / 2)), add(B, mulv(n, wb / 2)), add(B, mulv(d, wb * .48)), sub(B, mulv(n, wb / 2)), sub(A, mulv(n, wa / 2)), sub(A, mulv(d, wa * .4))];
}
// two-bone reach: shoulder S toward wrist target T; bend −1 hangs the elbow below the line
function reachArm(S, T, bend = -1) {
  const v = sub(T, S), d0 = Math.hypot(v[0], v[1]), d = clamp(d0, Math.abs(ARM.a - ARM.b) + 2, ARM.a + ARM.b - 2);
  const th = Math.atan2(v[1], v[0]), al = Math.acos(clamp((ARM.a * ARM.a + d * d - ARM.b * ARM.b) / (2 * ARM.a * d), -1, 1));
  return { E: [S[0] + ARM.a * Math.cos(th + bend * al), S[1] + ARM.a * Math.sin(th + bend * al)], W: [S[0] + d * Math.cos(th), S[1] + d * Math.sin(th)] };
}

function arm(K, S, T) {
  const { E, W } = reachArm(S, T), M = K.P.skinChild;
  cel(K.g, limb(S, E, 27, 22), mat(K, M, { so: soK(K, .8) }));
  cel(K.g, limb(E, W, 22, 17), mat(K, M, { so: soK(K, .8) }));
  return W;
}
// a small fist closed round the stem (dir = the stem's direction)
function fist(K, W, dir) {
  const n = [-dir[1], dir[0]], c = add(W, mulv(dir, 4)), at = (a, b) => add(add(c, mulv(dir, a)), mulv(n, b));
  cel(K.g, [at(0, -11), at(12, -8), at(15, 0), at(12, 9), at(0, 12), at(-10, 8), at(-12, 0), at(-9, -9)], mat(K, K.P.skinChild, { so: soK(K, .5) }));
  line(K.g, [at(3, -9), at(4, 6)], K.P.skinChild.l, K.lt * .9);
}
// a small open hand, the fingers along dir (it has just let go)
function openHand(K, W, dir) {
  const n = [-dir[1], dir[0]], at = (a, b) => add(add(W, mulv(dir, a)), mulv(n, b));
  cel(K.g, [at(-2, -10), at(14, -10), at(27, -7), at(31, -1), at(27, 6), at(14, 9), at(6, 12), at(-1, 15), at(-5, 9), at(-6, 0)], mat(K, K.P.skinChild, { so: soK(K, .5) }));
  line(K.g, [at(13, -4), at(25, -3)], K.P.skinChild.l, K.lt * .8);
  line(K.g, [at(13, 3), at(24, 3)], K.P.skinChild.l, K.lt * .8);
}
// one five-petalled blossom (r = radius in local units, a0 = turn)
function flower(K, c, r, a0, B) {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const a = a0 + i * TAU / 5, P = (aa, rr, sh) => [c[0] + Math.cos(aa) * r * rr, c[1] + Math.sin(aa) * r * rr, sh];
    pts.push(P(a - .628, .36, 1), P(a - .4, .96), P(a - .12, 1.0), P(a, .84, 1), P(a + .12, 1.0), P(a + .4, .96));
  }
  cel(K.g, pts, mat(K, B, { lw: K.lt, so: soK(K, .45), ho: mulv(K.ho, .7) }));
  const g = K.g;
  g.fillStyle = B.s; g.beginPath(); g.arc(c[0], c[1], r * .27, 0, TAU); g.fill();
  g.fillStyle = STAMEN;
  for (let i = 0; i < 6; i++) { const a = a0 + .5 + i * TAU / 6; g.beginPath(); g.arc(c[0] + Math.cos(a) * r * .34, c[1] + Math.sin(a) * r * .34, r * .075 + .8, 0, TAU); g.fill(); }
}
function bud(K, c, r, ang, B) {
  const d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]];
  cel(K.g, [add(c, mulv(d, -r)), add(c, mulv(n, r * .72)), add(c, mulv(d, r * 1.25)), add(c, mulv(n, -r * .72))], mat(K, { ...B, f: B.s, s: B.l }, { lw: K.lt, so: soK(K, .3), ho: null }));
}
function leaf(K, b, ang, L, w, M) {
  const d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]];
  cel(K.g, [[...b, 1], add(add(b, mulv(d, L * .45)), mulv(n, w / 2)), [...add(b, mulv(d, L)), 1], add(add(b, mulv(d, L * .5)), mulv(n, -w / 2))], mat(K, M, { lw: K.lt, so: soK(K, .35) }));
  line(K.g, [add(b, mulv(d, 3)), add(b, mulv(d, L * .8))], M.l, K.lt * .8);
}

// the sprig: stem from below the hands to the tip, two side twigs, blossoms, buds and leaves near the tip
function sprig(K, H, dir, B, LF) {
  const n = [-dir[1], dir[0]], base = sub(H, mulv(dir, 46)), tip = add(H, mulv(dir, STEM));
  const at = u => add(add(base, mulv(dir, (STEM + 46) * u)), mulv(n, Math.sin(u * Math.PI) * 7));
  const spine = Array.from({ length: 9 }, (_, i) => at(i / 8));
  cel(K.g, ribbon(spine, u => 9 - 5 * u), mat(K, K.P.wood, { lw: K.lt, so: soK(K, .25), ho: null }));
  const tw1 = at(.62), tw2 = at(.78), d1 = nrm(add(dir, mulv(n, .85))), d2 = nrm(add(dir, mulv(n, -.9)));
  const e1 = add(tw1, mulv(d1, 42)), e2 = add(tw2, mulv(d2, 34));
  cel(K.g, ribbon([tw1, add(tw1, mulv(d1, 22)), e1], u => 5 - 2.5 * u), mat(K, K.P.wood, { lw: K.lt * .9, so: null, ho: null }));
  cel(K.g, ribbon([tw2, add(tw2, mulv(d2, 18)), e2], u => 5 - 2.5 * u), mat(K, K.P.wood, { lw: K.lt * .9, so: null, ho: null }));
  leaf(K, at(.5), Math.atan2(d2[1], d2[0]) + .5, 34, 15, LF);
  leaf(K, at(.7), Math.atan2(d1[1], d1[0]) - .35, 28, 13, LF);
  bud(K, add(e2, mulv(d2, 4)), 6, Math.atan2(d2[1], d2[0]), B);
  bud(K, add(at(.9), mulv(n, -14)), 5, Math.atan2(-n[1], -n[0]), B);
  flower(K, add(at(.56), mulv(n, -15)), 15, .4, B);
  flower(K, e1, 17, 1.1, B);
  flower(K, add(at(.84), mulv(n, 12)), 16, 2.0, B);
  flower(K, add(tip, mulv(dir, 4)), 19, .2, B);
  flower(K, add(at(.95), mulv(n, -17)), 14, 2.7, B);
  return { tip, cluster: add(at(.86), mulv(n, 2)) };
}

// a hair tail: a tapered lock hanging from the tie A, swinging outward (side −1 left, +1 right)
function tail(K, A, side, ph, wa, M) {
  const sw = i => Math.sin(ph + i * .85 + (side > 0 ? 1.4 : 0)) * (1.5 + i * 2.4) * wa;
  const sp = [A, [A[0] + side * 20, A[1] + 9], [A[0] + side * 33 + sw(1), A[1] + 30], [A[0] + side * 38 + sw(2), A[1] + 56], [A[0] + side * 33 + sw(3), A[1] + 80]];
  const w = u => (u < .28 ? 22 + 36 * u : 32 * Math.pow(Math.max(0, 1 - (u - .28) / .72), .7)) + 1.5;
  cel(K.g, ribbon(sp, w), mat(K, M, { so: soK(K, .7) }));
  const sp2 = sp.map((p, i) => [p[0] - side * i * 3.2, p[1] + i * 1.5 + (i > 2 ? 3 : 0)]);
  cel(K.g, ribbon(sp2.slice(1), u => 20 * Math.pow(1 - u, .8) + 1), mat(K, M, { so: soK(K, .6) }));
  line(K.g, [sp[1], [sp[2][0] - side * 4, sp[2][1]], [sp[3][0] - side * 6, sp[3][1] + 4]], M.s, K.lt * 1.1);
}
// a ribbon bow at the tie A: two loops, a knot and two streamers in the wind
function bow(K, A, side, ph, wa, M) {
  for (const [k, len, lean] of [[0, 40, .5], [1, 31, .12]]) {
    const sp = flutter(A[0], A[1] + 2, Math.PI / 2 - side * lean, len, 7, 3.2 * wa, .9, ph * 1.3 + k * 1.7, 0);
    cel(K.g, ribbon(sp, u => 9 - 3.5 * u), mat(K, M, { lw: K.lt, so: soK(K, .35) }));
  }
  for (const [dx, dy] of [[side * .78, -.62], [side * .92, .3]]) {
    const d = nrm([dx, dy]), n = [-d[1], d[0]], L = 19;
    cel(K.g, [[...A, 1], add(add(A, mulv(d, L * .45)), mulv(n, 7)), add(add(A, mulv(d, L)), mulv(n, 2.5)), add(add(A, mulv(d, L)), mulv(n, -3.5)), add(add(A, mulv(d, L * .5)), mulv(n, -7))], mat(K, M, { lw: K.lt, so: soK(K, .35) }));
  }
  cel(K.g, [[A[0] - 5, A[1] - 5], [A[0] + 5, A[1] - 5], [A[0] + 5, A[1] + 5], [A[0] - 5, A[1] + 5]], mat(K, M, { lw: K.lt, so: soK(K, .3) }));
}

export function child(g, e, P, o = {}) {
  g.save();
  if (o.flip) g.scale(-1, 1);
  const K = makeK(g, P, o), ph = (o.wind ?? 0) * TAU * .8, wa = o.windAmp ?? 1;
  const B = o.blossom || relit(BLOSSOM, P), LF = relit(LEAF, P);
  const M = { smock: P.smock, hair: P.hairChild, skin: P.skinChild, rib: P.sky, shoe: P.leather };

  // where the hands meet and the sprig points
  const dir = nrm(o.aim ?? [-.8, -.6]), reach = clamp(o.reach ?? .7);
  let Hh = o.to ? sub(o.to, mulv(dir, STEM)) : [lerp(-64, -186, reach), lerp(-430, -520, reach)];
  const SF = CHILD.shoulderF, SN = CHILD.shoulderN, maxR = ARM.a + ARM.b - 6;
  if (o.release) Hh = add(Hh, add(mulv(dir, -22), [10, -8]));   // let go: the hands drawn back a little and up off the stem
  const dv = sub(Hh, SF), dl = Math.hypot(dv[0], dv[1]);
  if (dl > maxR) Hh = add(SF, mulv(dv, maxR / dl));

  // 1. behind the body: the near arm (mostly hidden), the far arm, the sprig, the fists on its stem (or the open hands)
  const Hn = add(Hh, mulv(dir, -26));
  const Wn = arm(K, SN, Hn);
  const Wf = arm(K, SF, Hh);
  let sp = null;
  if (o.release) { if (Math.hypot(...sub(Wn, Hn)) < 14) openHand(K, Wn, dir); openHand(K, Wf, dir); }
  else {
    sp = sprig(K, Hh, dir, B, LF);
    if (Math.hypot(...sub(Wn, Hn)) < 14) fist(K, Hn, dir);
    fist(K, Wf, dir);
  }

  // 2. legs and shoes (heels toward us); settle 1: the right heel still up at the end of a step
  const st = o.settle ?? 0;
  for (const [x0, x1, side] of [[-34, -27, -1], [30, 25, 1]]) {
    const up = st === 1 && side > 0 ? 18 : 0, k0 = up ? 6 : 0;
    cel(g, [[x0 - 14, -228], [x0 + 14, -228], [x1 + 10, -120], [x1 + 8, -52 - up], [x1 - 9, -52 - up], [x1 - 12, -120]], mat(K, M.skin, { so: soK(K, .7) }));
    line(g, [[x0 - 8, -184], [x0, -181], [x0 + 8, -184]], M.skin.s, K.lt);
    // the heel lifted: the shoe's back rises and narrows, its sole tilting away from us
    cel(g, [[x1 - 15 + k0 * .5, -54 - up, 1], [x1 + 13 - k0 * .5, -54 - up, 1], [x1 + 16 - k0 * .3, -22 - up * .8], [x1 + 12 - k0 * .4, -up * .45, 1], [x1 - 14 + k0 * .4, -up * .45, 1], [x1 - 18 + k0 * .3, -22 - up * .8]], mat(K, M.shoe, { so: soK(K, .5) }));
    if (up) line(g, [[x1 - 12, -up * .45 - 3], [x1 + 10, -up * .45 - 3]], M.shoe.s, K.lt * 1.2);   // the sole's edge, seen
  }
  // 3. the neck, under the collar and the hair
  cel(g, [[-17, -486], [15, -486], [19, -452], [-21, -452]], mat(K, M.skin, { so: soK(K, .5) }));

  // 4. the smock: an A-line linen smock to the knee, a gathered yoke, short puffed sleeves; the hem sways on twos
  // (settle: the hem swung left by the step, then swinging back past the middle; the far corner lifts as it swings)
  const hw = i => Math.sin(ph * .9 + i * 1.3) * 3.2 * wa;
  const sx = st === 1 ? -11 : st === 2 ? 7 : 0, lift = i => st === 1 ? (i < 4 ? -6 + i * 1.5 : 0) : st === 2 ? (i > 4 ? -(i - 4) * 1.8 : 0) : 0;
  const body = [[-24, -462], [-52, -448], [-62, -408], [-66, -340], [-84 + sx * .4, -280],
    ...[[-104, -226], [-76, -219], [-46, -224], [-14, -217], [16, -223], [48, -216], [78, -222], [100, -228]].map(([x, y], i) => [x + sx, y + hw(i) + lift(i)]),
    [82 + sx * .4, -284], [68, -342], [66, -408], [56, -448], [24, -462], [0, -456]];
  const BP = cel(g, body, mat(K, M.smock, { so: soK(K, 1.1) }));
  g.save(); g.clip(BP);
  g.fillStyle = M.smock.s;
  for (const [xa, xb, w] of [[-40, -68, 9], [-6, -24, 7], [28, 44, 8], [56, 82, 6]]) g.fill(path([[xa - w * .3, -404, 1], [xa + w * .3, -404, 1], [xb + sx + w, -214], [xb + sx - w, -214]]));
  g.fillStyle = M.smock.h;
  for (const [xa, xb] of [[-22, -40], [12, 20]]) g.fill(path([[xa, -400, 1], [xa + 3, -400, 1], [xb + sx * .5 + 4, -300], [xb + sx * .5, -300]]));
  g.restore();
  line(g, [[-60, -404], [-20, -398], [20, -398], [62, -404]], M.smock.l, K.lt);
  for (let x = -50; x <= 52; x += 12.5) line(g, [[x, -399], [x + 1, -388]], M.smock.s, K.lt * .8);
  // sleeves (puffs), left and right
  for (const s of [-1, 1]) {
    const x = s * 58, Sp = [[x - s * 10, -452], [x + s * 14, -444], [x + s * 24, -424], [x + s * 20, -400], [x + s * 2, -396], [x - s * 8, -410]];
    cel(g, Sp, mat(K, M.smock, { so: soK(K, .8) }));
    line(g, [[x + s * 3, -399], [x + s * 18, -402]], M.smock.l, K.lt);
  }

  // 5. the head from behind: tails, the hair mass, the parting and strands toward the ties, the sheen, the bows
  const AL = [-58, -522], AR = [54, -518];
  tail(K, AL, -1, ph, wa, M.hair);
  tail(K, AR, 1, ph + .7, wa, M.hair);
  const hair = [[-4, -598], [30, -592], [54, -570], [64, -538], [60, -506], [46, -484], [24, -470, 1], [14, -478], [3, -464, 1], [-8, -478], [-20, -468, 1], [-34, -478], [-54, -492], [-66, -524], [-62, -560], [-42, -588]];
  const HP = cel(g, hair, mat(K, M.hair, { so: soK(K, 1.0) }));
  g.save(); g.clip(HP);
  g.fillStyle = M.hair.h;   // the sheen: a broken band across the crown
  g.fill(path([[-60, -566], [-30, -586], [10, -590], [48, -574], [62, -556], [50, -552, 1], [40, -560, 1], [30, -552, 1], [18, -562, 1], [6, -553, 1], [-6, -563, 1], [-18, -554, 1], [-30, -566, 1], [-44, -556, 1], [-58, -552]]));
  g.restore();
  line(g, [[-6, -596], [-4, -560], [-2, -520], [1, -478]], M.hair.l, K.lt * 1.1);
  for (const s of [-1, 1]) {
    const A = s < 0 ? AL : AR;
    line(g, [[s * 3 - 4, -584], [s * 26, -566], [A[0] - s * 6, A[1] - 6]], M.hair.s, K.lt);
  }
  bow(K, AL, -1, ph, wa, M.rib);
  bow(K, AR, 1, ph + .7, wa, M.rib);

  const pt = { head: K.scr(CHILD.head), nape: K.scr(CHILD.nape), hands: K.scr(Hh), sprig: sp ? K.scr(sp.cluster) : null, tip: sp ? K.scr(sp.tip) : null };
  const gr = 62 * K.sc, ga = sp ? .26 * (o.glowA ?? 1) : 0;
  g.restore();
  const glow = ee => {
    if (!ee || ga <= 0) return;
    ee.save(); ee.setTransform(1, 0, 0, 1, 0, 0);
    airbrush(ee, pt.sprig[0], pt.sprig[1], gr, gr, '#ffd8cc', ga);
    airbrush(ee, pt.sprig[0], pt.sprig[1], gr * .35, gr * .35, '#fff4ec', ga * 1.2);
    ee.restore();
  };
  if (e && o.glow !== false) glow(e);
  return { pt, glow };
}

// the sprig alone (see the header): where it lies once the child has let go of it
export function sprigAlone(g, e, P, o = {}) {
  g.save();
  if (o.flip) g.scale(-1, 1);
  const K = makeK(g, P, o), B = o.blossom || relit(BLOSSOM, P), LF = relit(LEAF, P);
  const sp = sprig(K, o.at ?? [0, 0], nrm(o.aim ?? [-.8, -.6]), B, LF);
  const out = { tip: K.scr(sp.tip), cluster: K.scr(sp.cluster), sc: K.sc };
  g.restore();
  return out;
}
