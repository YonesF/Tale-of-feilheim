// The Royal Order's knights and their captain (TREATMENT.md §5), drawn as anime cels from one parametric figure so
// every shot shows the same armour: ivory plate with gold trim, a sky-blue tabard with the sun device, a closed
// great-helm with a T-shaped visor slit; knights wear white plumes and short sky-blue shoulder capes, the captain a
// short white crest, a long sky-blue cape with a gold border, a lantern at the left hip and a longsword.
//
// knight(g, e, P, o) draws one figure. Local units: the soles at y = 0, the top of the helm at y ≈ −1000, facing
// screen right (+x). Place it with g.translate / g.scale (or rotate); the glow follows g's transform automatically.
// See the block comment above knight() for every option and what it returns.
import { cel, path, ribbon, line, rgba, mix, TAU, LWK, W, H, canvas } from '../cel.js';
import { AMBER, CRIMSON } from '../pal.js';
import { lantern, lanternFlame, sunDevice } from './props.js';

export const KH = 1000;

// ——— an optional figure-space warp (a low camera looking up; see lowAngle()) ———
// Every shape below is drawn through celw / linew / pathw, which pass their points through WARP when one is set for the
// figure being drawn; the skeleton itself is solved unwarped.
let WARP = null;
const wp = p => { if (!WARP || !p) return p; const q = WARP(p); return [q[0], q[1], p[2] || 0]; };
const wl = pts => (WARP && Array.isArray(pts)) ? pts.map(wp) : pts;
const wk = p => WARP ? WARP.k(p) : 1;
function celw(g, pts, o) { return cel(g, wl(pts), o && WARP && (o.sh || o.hi) ? { ...o, sh: o.sh && o.sh.map(wl), hi: o.hi && o.hi.map(wl) } : o); }
const linew = (g, pts, col, lw, closed) => line(g, wl(pts), col, lw, closed);
const pathw = (pts, closed) => path(wl(pts), closed);
// lowAngle({ x0, a }): a camera low by the feet looking up. Widths shrink with height about the vertical axis x = x0
// (put x0 where the camera stands, e.g. a little in front of the figure) and heights compress to match:
// at height h (units above the soles) the scale is 1 / (1 + a·h/1000). a ≈ .3 (gentle) … .8 (steep).
export function lowAngle({ x0 = 0, a = .5 } = {}) {
  const hm = -.8 / a;   // below the soles the scale keeps growing, gently capped
  const f = p => { const h = Math.max(hm, -p[1] / 1000), k = 1 / (1 + a * h); return [x0 + (p[0] - x0) * k, -1000 * Math.log(1 + a * h) / a]; };
  f.k = p => 1 / (1 + a * Math.max(hm, -p[1] / 1000));
  return f;
}

// ——— small vector helpers ———
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const LP = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const scl = (a, k) => [a[0] * k, a[1] * k];
const vlen = a => Math.hypot(a[0], a[1]);
const nrm = a => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l]; };
const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
const circle = (x, y, r) => { const c = wp([x, y]), p = new Path2D(); p.arc(c[0], c[1], r * wk([x, y]), 0, TAU); return p; };
const qb = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];

// A local frame: origin o, rotation ang, scale (sx, sy). f(x, y, sharp) → figure point; f.p(pts) maps a list.
function fr(o, ang = 0, sx = 1, sy = 1) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const f = (x, y, sh) => [o[0] + x * sx * c - y * sy * s, o[1] + x * sx * s + y * sy * c, sh || 0];
  f.p = pts => pts.map(q => f(q[0], q[1], q[2]));
  f.v = (x, y) => [x * sx * c - y * sy * s, x * sx * s + y * sy * c];
  f.o = o; f.ang = ang; f.sx = sx; f.sy = sy;
  return f;
}
// A bone frame from joint a to joint b: F(u, v) with u in units along the bone, v in units toward the limb's front
// (the bone direction turned 90° counter-clockwise on screen: for a leg hanging down, the front is +x).
// L0: the bone's drawn length; when the joints are closer than that (a limb pointing at the viewer) the profile is
// squeezed along the bone (foreshortened), never stretched by more than 8 %.
function bone(a, b, L0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, k = L0 ? Math.min(1.08, L / L0) : 1;
  const F = (u, v = 0, sh) => [a[0] + ux * u * k + uy * v, a[1] + uy * u * k - ux * v, sh || 0];
  F.L = L; F.u = [ux, uy]; F.f = [uy, -ux]; F.ang = Math.atan2(dy, dx); F.a = a; F.b = b;
  return F;
}
// profile [[u, wFront, wBack], ...] along a bone → a closed outline (the two ends sharp)
function limbPts(F, prof) {
  const A = [], B = [], n = prof.length;
  prof.forEach((p, i) => { const sh = i === 0 || i === n - 1 ? 1 : 0; A.push(F(p[0], p[1], sh)); B.push(F(p[0], -p[2], sh)); });
  return A.concat(B.reverse());
}
function profAt(prof, u) {
  for (let i = 1; i < prof.length; i++) if (u <= prof[i][0] || i === prof.length - 1) {
    const a = prof[i - 1], b = prof[i], t = clamp((u - a[0]) / ((b[0] - a[0]) || 1)); return [u, lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }
}
function profCut(prof, u0, u1) { const out = [profAt(prof, u0)]; for (const p of prof) if (p[0] > u0 && p[0] < u1) out.push(p); out.push(profAt(prof, u1)); return out; }
// two-bone IK: root a, target c, lengths l1, l2, bend ±1 (−1 bends to the right of a→c on screen) → [joint, end]
function ik(a, c, l1, l2, bend) {
  const d0 = sub(c, a), d = clamp(vlen(d0), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), ang = Math.atan2(d0[1], d0[0]);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), a1 = ang + bend * A;
  return [[a[0] + Math.cos(a1) * l1, a[1] + Math.sin(a1) * l1], [a[0] + Math.cos(ang) * d, a[1] + Math.sin(ang) * d]];
}

// ——— the drawing context ———
// Every shape is drawn in figure space with shading offsets computed once per call from the screen-space light,
// so the light stays put however the caller scales, flips or rotates the figure.
function makeK(g, P, o) {
  const m = g.getTransform(), sc = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
  const det = m.a * m.d - m.b * m.c || 1, inv = v => [(m.d * v[0] - m.c * v[1]) / det, (-m.b * v[0] + m.a * v[1]) / det];
  const Ls = o.light ?? [-.55, -.83], Ll = nrm(inv(nrm(Ls)));
  const sd = Math.max(16, 5 / sc), hd = Math.max(6, 2.4 / sc);
  const lwPx = (2.1 + .5 * Math.min(2.2, sc)) * LWK.k;
  const rim = o.rim ? { c: o.rim.c, d: inv(o.rim.d ?? [3, 2]) } : null;
  return {
    g, P, sc, L: Ll, so: [Ll[0] * sd, Ll[1] * sd], ho: [-Ll[0] * hd, -Ll[1] * hd], sd, hd,
    lw: lwPx * (o.ova ? .6 : 1) / sc, lt: lwPx * .55 / sc, rim, lod: sc < .3 ? 0 : sc < .6 ? 1 : 2, ova: !!o.ova,
    spec: o.spec ?? mix(P.plate.h, '#ffffff', .6), litL: Ll[0] < 0, specLit: !!o.specLit,
    sweep: o.sweep == null ? null : o.sweep, offerK: o.offerK ?? 0,
  };
}
const SO = (K, k) => [K.L[0] * K.sd * k, K.L[1] * K.sd * k];
const mat = (K, M, x = {}) => ({ f: M.f, s: M.s, so: K.so, h: M.h, ho: K.ho, l: M.l, lw: K.lw, rim: K.rim, ...x });
// a plate: 3-tone cel + one specular streak (the band a light sweep can run along)
function plate(K, pts, M, x = {}) {
  const P_ = celw(K.g, pts, mat(K, M, x));
  if (x.streak && K.lod > 0) { K.g.save(); K.g.clip(P_); K.g.fillStyle = x.streakCol ?? K.spec; K.g.fill(pathw(x.streak)); K.g.restore(); }
  if (K.sweep != null && K.sweep > -.2 && K.sweep < 1.2) {   // a band of light running across the armour (o.sweep 0 → 1: left → right)
    const xc = -360 + 720 * K.sweep, b = [[xc - 30 - 250, -1150], [xc + 30 - 250, -1150], [xc + 30 + 160, 60], [xc - 30 + 160, 60]];
    K.g.save(); K.g.clip(P_); K.g.fillStyle = rgba('#ffffff', .62); K.g.fill(pathw(b.map(p => [p[0], p[1], 1]))); K.g.restore();
  }
  return P_;
}
// a gold border inside an outline (the outline's stroke, clipped inside), with a hard shadow line on it
function edgeTrim(K, P_, w, M = K.P.gold, lineCol) {
  const g = K.g; g.save(); g.clip(P_); g.strokeStyle = M.f; g.lineWidth = w * 2; g.lineJoin = 'round'; g.stroke(P_);
  g.strokeStyle = M.s; g.lineWidth = w * .45; g.translate(K.L[0] * w * .5, K.L[1] * w * .5); g.stroke(P_); g.restore();
  g.strokeStyle = lineCol ?? M.l; g.lineWidth = K.lw; g.lineJoin = 'round'; g.stroke(P_);
}
// a rolled gold edge along an open polyline, clipped to a plate
function rollEdge(K, clipP, pts, w) {
  const g = K.g, P = K.P; g.save(); if (clipP) g.clip(clipP);
  linew(g, pts, P.gold.f, w * 2 / LWK.k); linew(g, pts.map(p => [p[0] + K.L[0] * w * .5, p[1] + K.L[1] * w * .5]), P.gold.s, w * .5 / LWK.k);
  g.restore();
}
const thin = (K, pts, col, w = 1, closed = false) => linew(K.g, pts, col, K.lt * w / LWK.k, closed);
function rivet(K, p0, r0 = 4) { const g = K.g, P = K.P, p = wp(p0), r = r0 * wk(p0); g.fillStyle = P.gold.h; g.beginPath(); g.arc(p[0], p[1], r, 0, TAU); g.fill(); g.fillStyle = P.gold.s; g.beginPath(); g.arc(p[0] + K.L[0] * -r * .35, p[1] + K.L[1] * -r * .35, r * .55, 0, TAU); g.fill(); }

// ——— proportions (local units) ———
const LEN = { thigh: 245, shin: 226, upper: 184, fore: 160 };
// torso landmarks per view, in the torso frame (origin = the pelvis, between the hip joints; up = −y)
const TORSO = {
  q: { neck: [18, -336], sN: [-126, -292], sF: [104, -288], hN: [-54, 0], hF: [48, -8], head: [10, -76] },
  side: { neck: [16, -336], sN: [-4, -296], sF: [8, -300], hN: [-2, 0], hF: [8, -6], head: [12, -76] },
  back: { neck: [-14, -336], sN: [126, -292], sF: [-104, -288], hN: [54, 0], hF: [-48, -8], head: [-6, -76] },
};

// ——— poses ———
// Each returns the pose's targets in figure space: pel (pelvis), lean (torso tilt, + = forward), the wrists wN/wF
// (N = near side, F = far side), the ankles aN/aF, optional knees, foot angles, hand shapes, the sword.
const D4 = k => Math.floor((((k % 1) + 1) % 1) * 4 + 1e-6) % 4;
const D3 = k => Math.min(2, Math.max(0, Math.floor(k * 3 + 1e-6)));
function stand(view, o) {
  const q = view === 'q', b = view === 'back';
  const J = {
    pel: [0, -515], lean: 0,
    aN: q ? [-52, -40] : b ? [52, -42] : [-14, -44], aF: q ? [84, -74] : b ? [-80, -72] : [26, -54],
    footN: q ? .2 : b ? -.42 : 0, footF: q ? .05 : b ? -.55 : 0,
    wN: q ? [-128, -480] : b ? [140, -482] : [-26, -474], wF: q ? [112, -560] : b ? [-130, -484] : [52, -514], onPommel: q || view === 'side',
    handN: 'rest', handF: q || view === 'side' ? 'hilt' : 'rest', angN: .05, angF: .1, farFront: q || view === 'side',
    sword: 'sheathed', hipTilt: q ? .045 : b ? -.045 : 0, shTilt: q ? -.03 : b ? .03 : 0,
  };
  if (o.lance) { J.wN = q ? [-160, -590] : b ? [160, -590] : [62, -596]; J.handN = 'grip'; J.angN = -1.45; }
  return J;
}
const POSES = {
  stand,
  yield(view, o) {   // stands with open hands: the arms held low and forward, palms open (T10)
    const J = stand(view, o);
    if (view === 'side') { J.wN = [150, -560]; J.wF = [176, -578]; }
    else if (view === 'q') { J.wN = [-30, -566]; J.wF = [168, -596]; }
    else { J.wN = [214, -566]; J.wF = [-36, -576]; }
    J.handN = 'open'; J.handF = 'open'; J.angN = -.55; J.angF = -.55; J.headTilt = -.05; J.farFront = false;
    return J;
  },
  march(view, o) {   // 4 drawings: contact N, passing, contact F, passing (o.k = cycle phase)
    const d = D4(o.k ?? 0), side = view !== 'q', st = side ? 1 : .72, J = stand(view, o);
    const C = [
      { pel: [0, -503], aN: [150 * st, -46], aF: [-122 * st, -68], footN: -.3, footF: .62, wN: [-94 * st, -488], wF: [100 * st, -496] },
      { pel: [10, -527], aN: [12 * st, -44], aF: [46 * st, -134], footN: 0, footF: .36, wN: [-30 * st, -476], wF: [26 * st, -478] },
      { pel: [0, -503], aF: [150 * st, -46], aN: [-122 * st, -68], footF: -.3, footN: .62, wF: [-94 * st, -488], wN: [100 * st, -496] },
      { pel: [10, -527], aF: [12 * st, -44], aN: [46 * st, -134], footF: 0, footN: .36, wF: [-30 * st, -476], wN: [26 * st, -478] },
    ][d];
    Object.assign(J, C, { lean: .05, handN: 'fist', handF: 'fist', angN: .15, angF: .15, farFront: false });
    if (!side) { J.aF = add(J.aF, [0, -18]); J.wF = add(J.wF, [0, -6]); }
    if (o.lance) { J.wN = side ? [64, -596] : [-150, -600]; J.handN = 'grip'; J.angN = -1.45; }
    J.drawing = d;
    return J;
  },
  kneel(view, o) {   // on the near knee; the far foot planted forward (the oath; the court seen from behind)
    const q = view === 'q', b = view === 'back';
    const J = {
      pel: q ? [0, -300] : b ? [0, -280] : [0, -300], lean: q ? .1 : b ? .04 : .08, headTilt: q ? .18 : b ? 0 : .3, headDrop: b ? 26 : 0,
      kneeN: q ? [-30, -16] : b ? [66, -64] : [-6, -16], aN: q ? [-244, -58] : b ? [80, 34] : [-222, -46],
      kneeF: b ? [-84, -300] : null, towardN: b, aF: q ? [214, 6] : b ? [-92, -150] : [236, -40], footN: q ? -1.25 : b ? 1.3 : -1.38, footF: q ? .18 : b ? -.3 : 0,
      footSxF: b ? .5 : undefined, chain: q ? 70 : 0, hideF: b, armsInFront: b, scab: b ? 2.25 : undefined, noClamp: b,
      wN: q ? [74, -312] : b ? [30, -470] : [96, -318], wF: q ? [232, -392] : b ? [-40, -440] : [214, -330],
      handN: 'hilt', handF: q ? (o.hand ?? 'open') : 'rest', angN: 0, angF: q ? -.25 : .2, absF: q ? -.12 : undefined, sword: 'sheathed', farFront: false,
      hook: q ? [150, -24] : null,
    };
    return J;
  },
  rise(view, o) {    // 2 drawings: half risen, the head turning to the viewer; standing, looking back over the near shoulder
    const d = (o.k ?? 0) < .5 ? 0 : 1, J = stand(view, o), b = view === 'back';
    if (d === 0) Object.assign(J, { pel: [0, -430], lean: .12, kneeN: b ? [80, -150] : [-10, -170], aN: b ? [40, -30] : [-90, -40], footN: -.3,
      aF: b ? [-96, -76] : [150, -46], wN: b ? [190, -370] : [40, -390], handN: 'rest', headTurn: .5 });
    else Object.assign(J, { headTurn: 1, lean: -.02 });
    J.drawing = d; J.farFront = false;
    return J;
  },
  draw(view, o) {    // 3 drawings: the hand on the hilt; the blade half out; the blade free, pointed forward
    const d = D3(o.k ?? 0), J = stand(view, o), q = view === 'q';
    J.handN = 'grip'; J.drawing = d; J.farFront = false;
    if (d === 0) Object.assign(J, { wN: q ? [92, -512] : [76, -512], angN: 0, sword: 'hand-sheathed', wF: q ? [124, -476] : [44, -470], handF: 'fist', lean: .06 });
    else if (d === 1) Object.assign(J, { wN: q ? [196, -640] : [214, -652], angN: -.6, sword: 'half', wF: q ? [124, -476] : [40, -476], handF: 'fist', lean: .02 });
    else Object.assign(J, { wN: q ? [252, -702] : [262, -692], angN: -.28, sword: 'drawn', wF: q ? [-60, -500] : [-40, -500], handF: 'fist', lean: -.02, bladeAng: -.2 });
    J.aN = q ? [-70, -40] : [-60, -44]; J.aF = q ? [96, -62] : [70, -50];
    return J;
  },
  raise(view, o) {   // the sword raised high, point to the sky
    const J = stand(view, o), q = view === 'q', b = view === 'back';
    Object.assign(J, { wN: q ? [-176, -1080] : b ? [180, -1080] : [40, -1130], handN: 'grip', angN: -1.6, sword: 'drawn', bladeAng: -1.5,
      wF: q ? [160, -566] : b ? [-170, -566] : [120, -566], handF: 'fist', lean: -.04, headTilt: -.14, farFront: false,
      aN: q ? [-110, -40] : b ? [96, -40] : [-90, -44], aF: q ? [120, -62] : b ? [-110, -60] : [110, -50] });
    return J;
  },
  hero(view, o) {    // T12: the draw (o.k, 3 drawings), then the sword held up (o.raise 0 forward … 1 point to the sky), o.parry → a high block
    const d = D3(o.k ?? 1), J = stand(view, o), q = view === 'q';
    Object.assign(J, { lean: -.03, headTilt: -.1, farFront: false, handN: 'grip', drawing: d,
      aN: q ? [-170, -36] : [-150, -44], aF: q ? [190, -58] : [170, -50], footN: q ? .25 : 0, footF: .05, hipTilt: .03, shTilt: -.05 });
    if (d === 0) Object.assign(J, { sword: 'hand-sheathed', angN: 0, wF: q ? [150, -500] : [44, -470], handF: 'fist', lean: .04, headTilt: .04, bendF: -1 });
    else if (d === 1) Object.assign(J, { sword: 'half', angN: -.6, wN: q ? [196, -650] : [214, -652], wF: q ? [150, -500] : [40, -476], handF: 'fist', lean: .01, bendF: -1 });
    else {
      const r = clamp(o.raise ?? 0), pr = clamp(o.parry ?? 0);
      const fw = { wN: [176, -760], ang: -1.05 }, up = { wN: [-380, -1050], ang: -1.72 }, bl = { wN: [-335, -980], ang: -.14 };
      let w = LP(fw.wN, up.wN, r), a = lerp(fw.ang, up.ang, r);
      w = LP(w, bl.wN, pr); a = lerp(a, bl.ang, pr);
      Object.assign(J, { sword: 'drawn', wN: w, angN: -1.2 + .3 * r, bladeAng: a, wF: q ? [214, -452] : [150, -560], handF: 'fist', angF: .2, bendF: -1 });
    }
    return J;
  },
  guard(view, o) {   // a middle guard: both hands on the grip, the point forward and up, knees bent
    const J = stand(view, o), q = view === 'q';
    Object.assign(J, { pel: [0, -480], lean: .1, wN: q ? [112, -612] : [132, -612], wF: q ? [152, -628] : [162, -624], handN: 'grip', handF: 'grip', angN: -.5, angF: -.5,
      sword: 'drawn', bladeAng: -.72, aN: q ? [-150, -40] : [-140, -44], aF: q ? [170, -40] : [180, -44], footN: q ? .4 : .3, footF: .05, headTilt: .05, farFront: false });
    return J;
  },
  fall(view, o) {    // falling backwards; the whole figure turns about the pelvis (o.k = how far: 0 struck … 1 deep)
    const k = o.k ?? .6, J = stand(view, o);
    Object.assign(J, { pel: [0, -560], lean: -.2 - .2 * k, headTilt: -.5,
      aN: [150, -190], aF: [214, -336], footN: -.5, footF: -.9,
      wN: o.fallArmN ?? [-170, -1030], wF: [190, -900], handN: 'grip', handF: 'open', angN: -2.2, angF: -.4, sword: 'drawn', bladeAng: -2.5,
      spin: -.55 - .45 * k, capeUp: 1, farFront: false });
    return J;
  },
  lie(view, o) {     // lying on the back, the head to the left
    const J = stand(view, o);
    Object.assign(J, { spin: -Math.PI / 2, wN: [-170, -500], wF: [150, -560], handN: 'open', handF: 'rest', angN: .4, angF: .1,
      aN: [-50, -50], aF: [70, -90], headTilt: -.2, farFront: false });
    return J;
  },
};

// ——— solving the skeleton ———
function solve(view, pose, o) {
  const J = (POSES[pose] || POSES.stand)(view, o);
  const TV = TORSO[view], th = J.lean || 0, TR = fr(J.pel, th);
  J.TR = TR; J.TV = TV;
  J.neck = TR(...TV.neck); J.sN = TR(...TV.sN); J.sF = TR(...TV.sF); J.hipN = TR(...TV.hN); J.hipF = TR(...TV.hF);
  if (J.hipTilt) { J.hipN = add(J.pel, rot(sub(J.hipN, J.pel), J.hipTilt)); J.hipF = add(J.pel, rot(sub(J.hipF, J.pel), J.hipTilt)); }
  if (J.shTilt) { J.sN = add(J.neck, rot(sub(J.sN, J.neck), J.shTilt)); J.sF = add(J.neck, rot(sub(J.sF, J.neck), J.shTilt)); }
  J.headAng = th + (J.headTilt || 0);
  J.head = add(J.neck, rot(add(TV.head, [0, J.headDrop || 0]), th + (J.headTilt || 0) * .5));
  // the sword at the left hip: the scabbard's mouth, its angle, the way out; hands that hold it are placed on it
  J.hipL = view === 'q' ? TR(82, 2) : view === 'side' ? TR(12, 2) : TR(-88, 2);
  J.scabAng = (J.scab ?? (view === 'back' ? 2.0 : view === 'side' ? 1.98 : 1.9)) + th;
  J.swLen = o.captain ? 470 : 410; J.swGrip = o.captain ? 112 : 84;
  if (!J.spin && !J.noClamp) {   // the scabbard's chape rests on the ground rather than going through it
    const L = J.swLen + 20, lim = -10 - J.hipL[1];
    if (Math.sin(J.scabAng) * L > lim) J.scabAng = Math.PI - Math.asin(clamp(lim / L, -1, 1));
  }
  J.out = [Math.cos(J.scabAng + Math.PI), Math.sin(J.scabAng + Math.PI)];
  J.pommel = add(J.hipL, scl(J.out, J.swGrip + 16));
  const onto = (pt, sh, back) => sub(pt, scl(nrm(sub(pt, sh)), back));
  if (J.onPommel && pose === 'stand') { J.absF = 1.15; J.wF = sub(add(J.pommel, [2, -8]), scl([Math.cos(1.15), Math.sin(1.15)], 54)); }
  if (J.sword === 'hand-sheathed') J.wN = onto(add(J.hipL, scl(J.out, J.swGrip * .55)), TR(...TV.sN), 46);
  if (J.sword === 'half') { J.drawD = J.swLen * .5; J.wN = onto(add(J.hipL, scl(J.out, J.drawD + J.swGrip * .55)), TR(...TV.sN), 46); }
  if (J.kneeN) { J.kN = J.kneeN; J.aN2 = J.aN; } else [J.kN, J.aN2] = ik(J.hipN, J.aN, LEN.thigh, LEN.shin, -1);
  if (J.kneeF) { J.kF = J.kneeF; J.aF2 = J.aF; } else [J.kF, J.aF2] = ik(J.hipF, J.aF, LEN.thigh * .97, LEN.shin * .97, -1);
  [J.eN, J.wN2] = ik(J.sN, J.wN, LEN.upper, LEN.fore, J.bendN ?? 1);
  [J.eF, J.wF2] = ik(J.sF, J.wF, LEN.upper * .96, LEN.fore * .96, J.bendF ?? 1);
  if (J.spin) {   // a whole-figure turn about the pelvis (fall, lie)
    const c = J.pel, sp = J.spin;
    for (const k of ['neck', 'sN', 'sF', 'hipN', 'hipF', 'head', 'kN', 'aN2', 'kF', 'aF2', 'eN', 'wN2', 'eF', 'wF2'])
      J[k] = add(c, rot(sub(J[k], c), sp));
    J.hipL = add(c, rot(sub(J.hipL, c), sp)); J.scabAng += sp; J.out = rot(J.out, sp);
    J.TR = fr(J.pel, th + sp); J.headAng += sp; J.footN = (J.footN || 0) + sp; J.footF = (J.footF || 0) + sp; J.spinA = sp;
  }
  return J;
}

// ——— the helm ———
// Local frame: the helm's centre, 154 units tall (top −86, rim +70), facing +x. view: q | side | back.
const HELM = {
  q: [[-56, -26], [-46, -58], [-27, -79], [-2, -87], [22, -84], [41, -72], [53, -50], [58, -26, 1], [61, 12], [58, 42], [50, 58], [56, 70, 1], [-57, 72, 1], [-62, 46], [-61, 6]],
  side: [[-58, -26], [-50, -58], [-30, -79], [0, -87], [28, -81], [48, -64], [58, -42], [62, -26, 1], [64, 14], [62, 44], [55, 60], [58, 70, 1], [-56, 70, 1], [-62, 40], [-62, 0]],
  back: [[-58, -28], [-50, -60], [-28, -80], [0, -87], [26, -81], [46, -62], [56, -32], [58, 10], [56, 46], [50, 60], [56, 70, 1], [-56, 70, 1], [-60, 46], [-60, 6]],
};
function helm(K, H, view, o) {
  const { P, g } = K, pl = P.plate, gd = P.gold, vz = P.visor;
  const HP = plate(K, H.p(K.ova ? HELM[view].map(([x, y, f]) => [x, y < 0 ? y * 1.1 : y, f]) : HELM[view]), pl, {
    so: SO(K, 1.15),
    sh: view === 'q' ? [H.p(K.litL ? [[30, -30], [64, -30], [64, 74], [36, 74], [33, 30]] : [[-64, -30], [-16, -30], [-14, 74], [-64, 74]])] : [],
    streak: H.p(view === 'back' ? [[-44, -60], [-34, -70], [-34, 46], [-44, 44]] : view === 'side' ? (K.specLit && K.L[0] > 0 ? [[34, -68], [22, -76], [24, 52], [36, 50]] : [[-34, -68], [-22, -76], [-24, 52], [-36, 50]]) : [[-40, -62], [-30, -72], [-32, 50], [-42, 48]]),
  });
  g.save(); g.clip(HP);
  // the bottom rim band and the brow (gold)
  celw(g, H.p([[-80, 56, 1], [80, 56, 1], [80, 90, 1], [-80, 90, 1]]), mat(K, gd, { so: SO(K, .4), lw: K.lt }));
  let slit = null, eye;
  if (view === 'q') {
    celw(g, H.p([[-36, -32, 1], [66, -32, 1], [66, -9, 1], [31, -9, 1], [31, 36, 1], [10, 36, 1], [10, -9, 1], [-36, -9, 1]]), mat(K, gd, { so: SO(K, .35), lw: K.lt }));
    slit = H.p([[-30, -25, 1], [66, -25, 1], [66, -16, 1], [25, -16, 1], [25, 29, 1], [16, 29, 1], [16, -16, 1], [-30, -16, 1]]);
    celw(g, slit, { f: vz.f, s: vz.s, sh: [H.p([[-40, -27], [70, -27], [70, -22], [-40, -22]])], l: vz.l, lw: K.lt });
    eye = H(-4, -20.5);
    thin(K, H.p([[20, -84], [20, -32]]), pl.l, 1.3); thin(K, H.p([[23, -82], [23, -34]]), K.spec, 1.6);
    thin(K, H.p([[-16, -84], [-14, -40], [-14, 56]]), mix(pl.l, pl.f, .45), 1);
    if (K.ova && K.lod > 0) { thin(K, H.p([[-30, -27], [66, -27]]), vz.s ?? pl.l, 1.5); thin(K, H.p([[17, -90], [17, -32]]), pl.l, 1.1); for (let i = 0; i < 3; i++) thin(K, H.p([[36, 5 + i * 11], [54, 7 + i * 11]]), vz.f, 2.6); }
    else if (K.lod > 1) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const p = wp(H(38 + j * 9, 6 + i * 11)); g.fillStyle = vz.f; g.beginPath(); g.arc(p[0], p[1], 2.8 * wk(p), 0, TAU); g.fill(); }
  } else if (view === 'side') {
    celw(g, H.p([[22, -32, 1], [70, -32, 1], [70, -9, 1], [22, -9, 1]]), mat(K, gd, { so: SO(K, .35), lw: K.lt }));
    slit = H.p([[30, -25, 1], [70, -25, 1], [70, -16, 1], [30, -16, 1]]);
    celw(g, slit, { f: vz.f, l: vz.l, lw: K.lt });
    eye = H(48, -20.5);
    rollEdge(K, null, H.p([[62, -9], [65, 20], [62, 50]]), 4);
    if (K.ova && K.lod > 0) { thin(K, H.p([[30, -27], [70, -27]]), vz.s ?? pl.l, 1.5); thin(K, H.p([[44, -70], [56, -50], [61, -36]]), K.spec, 1.5); for (let i = 0; i < 3; i++) thin(K, H.p([[26, 5 + i * 11], [50, 7 + i * 11]]), vz.f, 2.6); }
    else if (K.lod > 1) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const p = wp(H(26 + j * 10, 6 + i * 11)); g.fillStyle = vz.f; g.beginPath(); g.arc(p[0], p[1], 2.8 * wk(p), 0, TAU); g.fill(); }
  } else {
    thin(K, H.p([[-12, -86], [-14, 60]]), pl.l, 1.2); thin(K, H.p([[-9, -84], [-11, 58]]), K.spec, 1.6);
    if (o.turnSlit) { slit = H.p([[44, -25, 1], [66, -25, 1], [66, -16, 1], [44, -16, 1]]); celw(g, slit, { f: vz.f, l: vz.l, lw: K.lt }); }
    eye = H(58, -20.5);
  }
  g.restore();
  g.strokeStyle = pl.l; g.lineWidth = K.lw; g.stroke(HP);
  if (K.ova && view !== 'back') celw(g, H.p(view === 'side' ? [[54, -35, 1], [82, -42, 1], [74, -27], [56, -29]] : [[50, -35, 1], [76, -42, 1], [68, -27], [52, -29]]), mat(K, gd, { so: SO(K, .35), lw: K.lt }));   // the brow flares
  if (K.lod > 1) for (let i = 0; i < 6; i++) { const x = -46 + i * 19; if (view === 'q' && x > 4 && x < 40) continue; rivet(K, H(x, 63), 3.2); }
  return { HP, slit, eye };
}
// the plume (knights): a full horsehair plume from a gold holder at the top-back: an under-mass in the shadow colour,
// locks over it with sharp tips, rising, arcing back and falling behind the shoulders
function plume(K, H, view, o) {
  const { g, P } = K, C = P.cloth, ph = (o.cape ?? 0) * TAU, wind = o.wind ?? .3, back = view === 'back';
  const s0 = back ? [-8, -100] : [-16, -100];
  const c1 = back ? [-26 - wind * 34, -158] : [-92 - wind * 42, -160 + wind * 26];
  const e1 = back ? [-44 - wind * 100, 60 - wind * 34] : [-168 - wind * 110, 80 - wind * 86];
  const spine = v => qb(s0, c1, e1, v);
  const strand = (off, len, ph2) => { const pts = []; for (let j = 0; j <= 14; j++) { const v = j / 14 * len, p = spine(v), d = nrm(sub(spine(Math.min(1, v + .02)), spine(Math.max(0, v - .02)))), n = [-d[1], d[0]];
    const w = off * Math.sin(Math.min(1, v * 2.2) * Math.PI / 2) + Math.sin(ph + v * 5 + ph2) * 8 * v; pts.push(H(p[0] + n[0] * w, p[1] + n[1] * w)); } return pts; };
  celw(g, ribbon(strand(0, 1, 0), v => 80 * Math.pow(1 - v, .55) * Math.min(1, v * 5 + .35) + 2), { f: C.s, s: mix(C.s, C.l, .25), so: SO(K, .5), l: C.l, lw: K.lt * 1.3, rim: K.rim });
  const locks = [[-18, .92, 34, 0], [18, .86, 34, 1.3], [-7, 1, 40, 2.1], [8, .97, 38, 3.3], [0, .82, 34, 4.1], [-24, .76, 27, 5.2], [24, .72, 27, .6], [3, .62, 30, 1.9]];
  for (const [off, len, w, p2] of locks) celw(g, ribbon(strand(off, len, p2), v => w * Math.pow(1 - v, .85) * Math.min(1, v * 5 + .35) + 1.2),
    { f: C.f, s: C.s, so: SO(K, .55), h: C.h, ho: K.ho, l: C.l, lw: K.lt * 1.2, rim: K.rim });
  celw(g, H.p([[-28, -84, 1], [4, -84, 1], [2, -106], [-24, -106]]), mat(K, P.gold, { lw: K.lt * 1.2, so: SO(K, .4) }));
}
// the captain's crest: a short white brush standing along the top of the helm, front to back
function crest(K, H, view, o) {
  const { g, P } = K, C = P.cloth, ph = (o.cape ?? 0) * TAU, wind = o.wind ?? .3;
  const arc = view === 'back' ? [[40, -70], [16, -86], [-14, -90], [-40, -80], [-56, -56]] : [[42, -72], [18, -88], [-12, -90], [-38, -80], [-56, -54]];
  const at = u => { const n = arc.length - 1, i = Math.min(n - 1, Math.floor(u * n)), t = u * n - i; return LP(arc[i], arc[i + 1], t); };
  const N = 16, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = at(u), h = 30 * Math.pow(Math.sin(Math.PI * (.06 + .9 * u)), .6) + 4, lean = -(8 + wind * 16) * (h / 34) + Math.sin(ph + u * 4) * 2.5;
    bot.push(H(p[0], p[1] + 3)); top.push(H(p[0] + lean, p[1] - h - (i % 2 ? 0 : 5), i % 2 ? 0 : 1));
  }
  celw(g, top.concat(bot.reverse()), { f: C.f, s: C.s, so: SO(K, .45), h: C.h, ho: K.ho, l: C.l, lw: K.lt * 1.3, rim: K.rim });
  if (K.lod > 0) for (let i = 3; i < N - 1; i += 3) { const u = i / N, p = at(u); thin(K, [H(p[0] - 1, p[1] - 3), H(p[0] - 6 - wind * 8, p[1] - 22 * Math.sin(Math.PI * (.06 + .9 * u)))], C.s, 1); }
  const rid = []; for (let i = 0; i <= 10; i++) { const p = at(i / 10); rid.push(H(p[0], p[1] + 5)); } for (let i = 10; i >= 0; i--) { const p = at(i / 10); rid.push(H(p[0], p[1] - 3)); }
  celw(g, rid, mat(K, P.gold, { lw: K.lt, so: SO(K, .3) }));
}

// ——— limbs ———
const PROF = {
  thigh: [[-24, 56, 58], [30, 60, 57], [90, 56, 51], [160, 47, 43], [210, 41, 38], [238, 37, 36]],
  shin: [[6, 36, 37], [40, 37, 47], [92, 35, 50], [142, 31, 40], [192, 26, 29], [226, 25, 27]],
  upper: [[0, 37, 35], [90, 35, 33], [172, 31, 30]],
  fore: [[12, 31, 33], [70, 33, 35], [150, 25, 26]],
};
// the ova detail mode's limbs (opt-in): narrower at knee, ankle, elbow and wrist, fuller between
const PROF_OVA = {
  thigh: [[-24, 58, 60], [30, 62, 60], [90, 55, 50], [160, 43, 39], [210, 34, 31], [238, 29, 28]],
  shin: [[6, 29, 30], [40, 36, 47], [92, 35, 50], [142, 28, 37], [192, 21, 24], [226, 20, 22]],
  upper: [[0, 39, 37], [90, 34, 32], [172, 26, 25]],
  fore: [[12, 28, 30], [70, 34, 36], [150, 21, 22]],
};
const profOf = (K, k) => (K.ova ? PROF_OVA : PROF)[k];
function lit(K, F) { return (F.f[0] * K.L[0] + F.f[1] * K.L[1]) > 0 ? 1 : -1; }
function streakOn(F, u0, u1, v0, v1, w = 8) { return [F(u0, v0 - w * .5), F(u0, v0 + w * .5), F(u1, v1 + w * .4), F(u1, v1 - w * .4)]; }
function leg(K, J, side, view, o) {
  const { P, g } = K, far = side === 'F', hip = far ? J.hipF : J.hipN, kn = far ? J.kF : J.kN, an = far ? J.aF2 : J.aN2;
  const sc = far ? .95 : 1, pl = P.plate, gd = P.gold;
  const prof = p => p.map(q => [q[0], q[1] * sc, q[2] * sc]);
  const toward = far ? J.towardF : J.towardN;   // the lower leg points at the viewer: drawn last, over the knee
  const lower = () => {
    if (toward) { /* the sole of the sabaton later, over the greave */ } else foot(K, an, (far ? J.footF : J.footN) || 0, view, sc, far ? J.footSxF : J.footSxN);
    const S = bone(kn, an, LEN.shin * sc), sp = prof(profOf(K, 'shin')), ls = lit(K, S);
    const GP = plate(K, limbPts(S, sp), pl, { so: SO(K, 1.6), streak: streakOn(S, 50, 190, ls * 22, ls * 15, 9) });
    if (K.lod > 0) {
      rollEdge(K, GP, [S(216, -40), S(216, 40)], 6);
      thin(K, [S(26, view === 'back' ? -10 : 12), S(200, view === 'back' ? -8 : 8)], mix(pl.l, pl.f, .4), 1.1);
    }
    if (toward) sole(K, an, S.ang, sc);
  };
  if (!toward) lower();
  // thigh (cuisse) + tasset on top
  const T = bone(hip, kn, LEN.thigh * sc), tp = prof(profOf(K, 'thigh')), lt2 = lit(K, T);
  const TP = plate(K, limbPts(T, tp), pl, { so: SO(K, 1.3), streak: streakOn(T, 50, 200, lt2 * 30, lt2 * 22, 10) });
  if (K.lod > 0) rollEdge(K, TP, [T(226, -60), T(226, 60)], 6);
  // knee cop (poleyn): an oval cop along the leg, a fan-shaped wing on the outside of the knee
  const KF = fr(kn, T.ang, sc, sc), out = view === 'q' ? (far ? 1 : -1) : view === 'back' ? (far ? -1 : 1) : -.2;
  const WP = K.ova ? celw(g, KF.p([[-28, -12 * out, 1], [-14, -60 * out], [14, -70 * out], [40, -48 * out, 1], [20, -14 * out]]), mat(K, pl, { lw: K.lt * 1.2, so: SO(K, .7) }))
    : celw(g, KF.p([[-22, -12 * out, 1], [-6, -44 * out], [16, -48 * out], [30, -34 * out, 1], [16, -14 * out]]), mat(K, pl, { lw: K.lt * 1.2, so: SO(K, .7) }));
  if (K.lod > 0 && K.ova) { rollEdge(K, WP, KF.p([[-14, -58 * out], [14, -68 * out], [38, -48 * out]]), 4); for (const [a, b] of [[[-6, -16], [-8, -56]], [[4, -16], [12, -62]], [[14, -16], [30, -50]]]) thin(K, KF.p([[a[0], a[1] * out], [b[0], b[1] * out]]), pl.l, .9); }
  else if (K.lod > 0) rollEdge(K, WP, KF.p([[-6, -42 * out], [16, -46 * out], [28, -34 * out]]), 4);
  const KP = plate(K, KF.p([[-42, 0, 1], [-26, -24], [0, -31], [26, -25], [42, 0, 1], [26, 25], [0, 31], [-26, 24]]), pl, { so: SO(K, .9), streak: KF.p([[-24, -14], [-6, -20], [18, -15], [2, -8]]) });
  if (K.lod > 0) { thin(K, KF.p([[-30, -14], [0, -20], [30, -14]]), pl.l, 1); thin(K, KF.p([[-30, 14], [0, 20], [30, 14]]), pl.l, 1); g.strokeStyle = pl.l; g.lineWidth = K.lw; g.stroke(KP); }
  if (K.lod > 1 && !K.ova) rivet(K, KF(2, 0), 5);   // OVA: the two lame lines only (a centred dot reads as an eye)
  if (toward) lower();
}
// the sabaton seen from behind, toes away: the heel cup and the leather sole, at the end of a lower leg pointing at us
function sole(K, an, ang, sc) {
  const { P } = K, F = fr(an, ang - Math.PI / 2, sc, sc);
  celw(K.g, F.p([[-40, -18, 1], [-44, 8], [-30, 30], [0, 38], [30, 30], [44, 8], [40, -18, 1]]), mat(K, P.plate, { so: SO(K, .8) }));
  celw(K.g, F.p([[-36, 14, 1], [-24, 32], [0, 40], [24, 32], [36, 14, 1], [24, 50], [0, 56], [-24, 50]]), mat(K, P.leather, { lw: K.lt * 1.2, so: SO(K, .3) }));
  if (K.lod > 0) rollEdge(K, null, F.p([[-40, -16], [0, -22], [40, -16]]), 4.5);
}
// sabaton. ang = the foot's tilt (0 = flat, toes toward +x)
function foot(K, an, ang, view, sc, sx) {
  const { P } = K, pl = P.plate;
  const lenX = sx ?? (view === 'side' ? 1 : view === 'q' ? .8 : .6);
  const F = fr(an, ang, lenX * sc, sc);
  const FP = plate(K, F.p([[-34, 44, 1], [-40, 16], [-28, -10], [0, -16], [36, -6], [76, 12], [112, 28], [136, 42, 1], [118, 46, 1], [-30, 46, 1]]), pl,
    { so: SO(K, .9), streak: F.p([[-16, -8], [20, -10], [22, -4], [-14, -2]]) });
  if (K.lod > 0) { for (const x of [32, 62, 90]) thin(K, [F(x, -6 + x * .12), F(x + 6, 44)], pl.l, 1); rollEdge(K, FP, [F(-40, 40), F(140, 42)], 5); }
}
// an arm. Split in two so a far hand can come in front of the hilt: armUpper (upper arm) and armLower (couter, forearm, gauntlet)
function armUpper(K, J, side) {
  const far = side === 'F', sh = far ? J.sF : J.sN, el = far ? J.eF : J.eN, sc = far ? .95 : 1;
  const U = bone(sh, el), up = profOf(K, 'upper').map(q => [q[0], q[1] * sc, q[2] * sc]), lu = lit(K, U);
  const UP = plate(K, limbPts(U, up), K.P.plate, { so: SO(K, 1.2), streak: streakOn(U, 30, 150, lu * 22, lu * 16, 8) });
  if (K.lod > 0) rollEdge(K, UP, [U(158, -40), U(158, 40)], 5);
}
function armLower(K, J, side, view, o) {
  const { P, g } = K, far = side === 'F', sh = far ? J.sF : J.sN, el = far ? J.eF : J.eN, wr = far ? J.wF2 : J.wN2;
  const sc = far ? .95 : 1, pl = P.plate;
  const Fb = bone(el, wr), fp = profOf(K, 'fore').map(q => [q[0], q[1] * sc, q[2] * sc]), lf = lit(K, Fb);
  celw(g, circle(el[0], el[1], 28 * sc), mat(K, P.steel, { lw: K.lt, so: SO(K, .6) }));
  plate(K, limbPts(Fb, fp), pl, { so: SO(K, 1.15), streak: streakOn(Fb, 26, 120, lf * 20, lf * 13, 7) });
  // couter: a cop on the elbow with a fan toward its outside
  const back = scl(nrm(add(nrm(sub(sh, el)), nrm(sub(wr, el)))), -1);
  const CF = fr(el, Math.atan2(back[1], back[0]), sc, sc);
  if (K.ova) {   // a ribbed fan-shaped wing on the outside of the elbow, behind the cop
    const FW = celw(g, CF.p([[-10, -30], [16, -46], [44, -42], [62, -22], [68, 0, 1], [62, 22], [44, 42], [16, 46], [-10, 30]]), mat(K, pl, { lw: K.lt * 1.2, so: SO(K, .7) }));
    if (K.lod > 0) { for (const a of [-1, -.5, 0, .5, 1]) thin(K, [CF(30 * Math.cos(a), 26 * Math.sin(a)), CF(62 * Math.cos(a), 43 * Math.sin(a))], pl.l, .9); rollEdge(K, FW, CF.p([[16, -46], [44, -42], [62, -22], [68, 0], [62, 22], [44, 42], [16, 46]]), 4); }
  }
  const CP = plate(K, CF.p([[-24, -30], [6, -36], [38, -20], [52, 0, 1], [38, 20], [6, 36], [-24, 30], [-30, 0]]), pl, { so: SO(K, .8), streak: K.ova ? CF.p([[-14, -26], [10, -31], [30, -18], [26, -12], [6, -22], [-12, -18]]) : CF.p([[-12, -22], [4, -26], [8, 12], [-8, 16]]) });   // OVA: the light along the upper edge, not a pale spot in the middle
  if (K.lod > 0) rollEdge(K, CP, CF.p([[-26, -30], [6, -38], [40, -21], [54, 0], [40, 21], [6, 38], [-26, 30]]), 4);
  // OVA: no centred rivet (a single dot on a round cop reads as an eye): a fluted cop instead, a lame line across its
  // root and three flutes fanning from it to the rim (the middle one a lit ridge), so it reads as shell-shaped plate
  if (K.ova) { if (K.lod > 0) { thin(K, CF.p([[-14, -27], [-20, 0], [-14, 27]]), pl.l, 1); thin(K, [CF(-10, -1.5), CF(48, -1.5)], K.spec, 1.3); thin(K, [CF(-10, 2), CF(48, 2)], pl.l, .9); for (const sg of [-1, 1]) thin(K, [CF(-8, 9 * sg), CF(34, 24 * sg)], pl.l, .9); } }
  else if (K.lod > 1) rivet(K, CF(6, 0), 4.5);
  const abs = far ? J.absF : J.absN, shape = far ? J.handF : J.handN, ang = abs != null ? abs + (J.spinA || 0) : Fb.ang + ((far ? J.angF : J.angN) || 0);
  const hand = () => gauntlet(K, wr, ang, sc, shape, Fb);
  return o.deferHand ? hand : hand();
}
// the gauntlet: flared cuff + hand. Shapes: rest | fist | grip | hilt | open | cup | closed | offer (opt-in)
function gauntlet(K, wr, ang, sc, shape, Fb) {
  const { P, g } = K, pl = P.plate, st = P.steel, lth = P.leather;
  const flipY = Fb.f[1] > 0 ? -1 : 1;
  const H = fr(wr, ang, sc, sc * flipY);
  const CP = K.ova ? plate(K, H.p([[-62, -48, 1], [-30, -34], [-8, -27], [4, -25, 1], [4, 25, 1], [-8, 27], [-30, 34], [-62, 48, 1], [-72, 0]]), pl, { so: SO(K, .8), streak: H.p([[-52, -32], [-10, -18], [-10, -12], [-52, -22]]) })
    : plate(K, H.p([[-54, -36, 1], [-8, -26], [4, -25, 1], [4, 25, 1], [-8, 26], [-54, 36, 1], [-60, 0]]), pl, { so: SO(K, .8), streak: H.p([[-46, -24], [-10, -17], [-10, -11], [-46, -16]]) });
  if (K.lod > 0) rollEdge(K, CP, K.ova ? H.p([[-62, -50], [-72, 0], [-62, 50]]) : H.p([[-54, -38], [-60, 0], [-54, 38]]), 5);
  if (K.lod > 0 && K.ova) thin(K, H.p([[-30, -32], [-36, 0], [-30, 32]]), pl.l, 1);   // the cuff's lame
  let palm;
  const fing = (pts, M = pl) => celw(g, H.p(pts), mat(K, M, { lw: K.lt * 1.3, so: SO(K, .45), ho: [K.ho[0] * .6, K.ho[1] * .6] }));
  if (shape === 'offer') {
    // opt-in (the oath's waiting hand): an open hand held out palm up toward the one it waits for. The palm turned up
    // (more of its leather showing than the flat 'open' hand), four fingers reaching forward, a little fanned, their
    // tips lifting toward the palm (relaxed, never curled into a fist), the thumb out and forward from the palm's edge.
    // K.offerK 0 (waiting) … 1 (opened out flat, near 'open': the drawing between them)
    const k = clamp(K.offerK), cv = 1 - k;
    celw(g, H.p([[2, -22], [42, -27], [62, -20], [66, 10], [44, 24], [2, 24]]), mat(K, pl, { lw: K.lt * 1.3, so: SO(K, .6) }));
    celw(g, H.p([[4, -22], [44, -29], [62, -23], [60, 0], [22, 3], [4, -3]]), mat(K, lth, { lw: K.lt * 1.1, so: SO(K, .3) }));
    if (K.lod > 0) thin(K, H.p([[10, -10], [30, -16], [52, -14]]), lth.s, 1);   // the palm's crease
    for (let i = 3; i >= 0; i--) {
      const y = -19 + i * 12.5, len = (30 - Math.abs(i - 1) * 4) * 1.78, fan = (i - 1.5) * 4 * cv, lift = (10 + 2 * i) * cv;
      const c0 = [54, y], c1 = [56 + len * .52, y + fan * .4 - lift * .15], c2 = [56 + len, y + fan - lift];
      const A = [], B = [], n = 6;
      for (let j = 0; j <= n; j++) {
        const u = j / n, p = qb(c0, c1, c2, u), d = nrm(sub(qb(c0, c1, c2, Math.min(1, u + .05)), qb(c0, c1, c2, Math.max(0, u - .05)))), w = lerp(6.6, 4.4, u);
        A.push([p[0] + d[1] * w, p[1] - d[0] * w, j === 0 ? 1 : 0]); B.push([p[0] - d[1] * w, p[1] + d[0] * w, j === 0 ? 1 : 0]);
        if (j === n) A.push([p[0] + d[0] * 5, p[1] + d[1] * 5]);   // the rounded tip
      }
      fing(A.concat(B.reverse()));
      if (K.ova && K.lod > 0) for (const u of [.42, .74]) { const p = qb(c0, c1, c2, u), d = nrm(sub(qb(c0, c1, c2, u + .05), qb(c0, c1, c2, u - .05))); thin(K, H.p([[p[0] + d[1] * 6, p[1] - d[0] * 6], [p[0] - d[1] * 5, p[1] + d[0] * 5]]), pl.l, .8); }
    }
    fing([[14, -20], [lerp(34, 32, k), lerp(-40, -50, k)], [lerp(55, 50, k), lerp(-49, -64, k)], [lerp(63, 58, k), lerp(-43, -58, k)], [lerp(45, 42, k), lerp(-29, -38, k)], [24, -10]]);
    palm = H(44, -24);
  } else if (shape === 'open' || shape === 'cup' || shape === 'closed') {
    // palm up: the back of the hand (plates) below, the leather palm on top; fingers extended / curled up / closed over
    celw(g, H.p([[2, -22], [42, -24], [62, -16], [64, 12], [42, 24], [2, 24]]), mat(K, pl, { lw: K.lt * 1.3, so: SO(K, .6) }));
    celw(g, H.p([[4, -22], [44, -26], [58, -20], [56, -6], [20, -4], [4, -6]]), mat(K, lth, { lw: K.lt * 1.1, so: SO(K, .3) }));
    const curl = shape === 'open' ? 0 : shape === 'cup' ? 1 : 2;
    for (let i = 3; i >= 0; i--) {
      const y = -19 + i * 12.5, L1 = 30 - Math.abs(i - 1) * 4;
      if (curl === 0) fing([[56, y - 6], [56 + L1, y - 8], [58 + L1 * 1.75, y - 8], [60 + L1 * 1.75, y], [56 + L1, y + 4], [56, y + 6]]);
      else if (curl === 1) fing([[54, y - 6], [76, y - 14], [90, y - 34 + i * 4], [98, y - 28 + i * 4], [84, y - 2], [56, y + 6]]);
      else fing([[48, y - 6], [70, y - 22], [80, y - 30], [88, y - 22], [78, y + 2], [50, y + 7]]);
      if (curl === 0 && K.ova && K.lod > 0) for (const f of [.45, 1, 1.45]) thin(K, [H(56 + L1 * f, y - 7), H(57 + L1 * f, y + 4)], pl.l, .8);   // the finger's lames
    }
    fing(curl === 2 ? [[14, -20], [38, -42], [60, -42], [62, -34], [40, -28], [22, -12]] : [[14, -20], [32, -50], [50, -64], [58, -58], [42, -38], [24, -10]]);
    palm = H(44, curl === 2 ? -28 : -24);
  } else {
    const closed = shape !== 'rest';
    celw(g, H.p([[2, -24, 1], [42, -28], [62, -20], [68, 6], [58, 24], [2, 26, 1]]), mat(K, pl, { lw: K.lt * 1.3, so: SO(K, .7) }));
    if (K.lod > 0) { thin(K, [H(18, -22), H(20, 22)], pl.l, 1); thin(K, [H(36, -26), H(40, 22)], pl.l, 1); }
    if (closed) {
      for (let i = 3; i >= 0; i--) { const y = -20 + i * 12; fing([[58, y - 5], [80, y - 8], [92, y + 2], [88, y + 12], [66, y + 10]], i % 2 ? pl : st); if (K.ova && K.lod > 0) thin(K, [H(78, y - 7), H(76, y + 11)], pl.l, .8); }
      fing([[16, 12], [48, 24], [74, 28], [80, 38], [58, 42], [20, 32]]);
    } else {
      for (let i = 3; i >= 0; i--) { const y = -19 + i * 12; fing([[56, y - 5], [80, y - 6], [96, y + 3 + i], [92, y + 13 + i], [78, y + 9], [58, y + 7]], i % 2 ? pl : st); if (K.ova && K.lod > 0) thin(K, [H(76, y - 6), H(76, y + 9)], pl.l, .8); }
      fing([[16, 14], [46, 26], [64, 34], [60, 44], [40, 40], [14, 30]]);
    }
    palm = H(76, 0);
  }
  return { palm, H };
}

// ——— the pauldron: a dome and two lames, each with a rolled gold edge; turns a little with the arm ———
function pauldron(K, J, side, view) {
  const { P, g } = K, far = side === 'F', sh = far ? J.sF : J.sN, el = far ? J.eF : J.eN;
  const sc = far ? .9 : 1, out = view === 'q' ? (far ? 1 : -1) : view === 'back' ? (far ? -1 : 1) : 1;
  const armA = Math.atan2(el[1] - sh[1], el[0] - sh[0]) - Math.PI / 2;
  const tilt = armA * .4 + (J.lean || 0) * .5 + (J.spinA || 0);
  const F = fr(add(sh, rot([out * 6 * sc, 8], tilt)), tilt, sc * out * (view === 'side' ? .9 : 1), sc);
  const lames = [
    [[-12, 56, 1], [20, 68], [50, 72], [82, 60, 1], [80, 84], [48, 98], [16, 92], [-8, 76, 1]],
    [[-30, 30, 1], [10, 44], [50, 50], [86, 36, 1], [86, 62], [48, 76], [6, 70], [-26, 54, 1]],
    [[-52, 0], [-42, -36], [-14, -58], [22, -63], [56, -50], [80, -24], [90, 8], [88, 36, 1], [44, 50], [0, 44], [-48, 26, 1]],
  ];
  const edges = [[[80, 82], [48, 96], [16, 90], [-8, 74]], [[86, 60], [48, 74], [6, 68], [-26, 52]], [[88, 34], [44, 48], [0, 42], [-48, 24]]];
  if (K.ova) {   // four lames: one more below, the others a little narrower
    lames.unshift([[-2, 80, 1], [26, 92], [52, 96], [78, 84, 1], [74, 106], [48, 118], [20, 112], [0, 98, 1]]);
    edges.unshift([[74, 104], [48, 116], [20, 110], [0, 96]]);
  }
  lames.forEach((pts, i) => {
    const dome = i === lames.length - 1;
    const LP_ = plate(K, F.p(pts), P.plate, { so: SO(K, dome ? 1.25 : .8), streak: dome ? F.p([[-14, -40], [20, -52], [26, -46], [-8, -34]]) : null });
    if (K.lod > 0) rollEdge(K, LP_, F.p(edges[i]), 6.5);
    g.strokeStyle = P.plate.l; g.lineWidth = K.lw; g.stroke(LP_);
  });
  if (K.ova && K.lod > 0) {   // a raised ridge along the dome: a lit edge and its shadow
    thin(K, F.p([[-40, -18], [-14, -46], [22, -54], [60, -40], [82, -14]]), K.spec, 1.6);
    thin(K, F.p([[-38, -12], [-12, -40], [22, -48], [58, -34], [80, -8]]), P.plate.l, 1.1);
  }
  // OVA: no rivets on the dome's face (two or three dots under the ridge read as a little face); the ridge carries it
  if (K.lod > 1 && !K.ova) for (let i = 0; i < 3; i++) rivet(K, F(-14 + i * 28, -6 - (i === 1 ? 8 : 0)), 4.5);
}

// ——— the torso: faulds, cuirass, tabard, gorget, belt ———
const CUIRASS = {
  q: [[-74, -318, 1], [-108, -306], [-134, -280], [-142, -236], [-134, -186], [-114, -146], [-90, -112], [-92, -86], [-102, -62, 1], [-40, -54], [18, -46, 1], [60, -52], [88, -60, 1], [78, -88], [74, -112], [92, -146], [108, -192], [112, -240], [104, -278], [86, -304], [62, -318, 1], [18, -328]],
  side: [[-34, -330, 1], [-60, -312], [-78, -270], [-82, -220], [-76, -160], [-62, -116], [-60, -88], [-66, -62, 1], [72, -56, 1], [66, -86], [70, -116], [88, -160], [100, -220], [94, -270], [74, -306], [44, -326, 1]],
  back: [[74, -318, 1], [108, -306], [134, -280], [142, -236], [134, -186], [114, -146], [92, -112], [94, -86], [104, -62, 1], [40, -54], [-14, -48, 1], [-58, -52], [-86, -60, 1], [-76, -88], [-72, -112], [-90, -146], [-106, -192], [-110, -240], [-102, -278], [-84, -304], [-60, -318, 1], [-14, -330]],
};
const TABARD = {
  q: [[-76, -318, 1], [-40, -322, 1], [-12, -292], [18, -284], [44, -292], [58, -320, 1], [84, -314, 1], [88, -272], [86, -210], [74, -150], [60, -104, 1], [-34, -104, 1], [-56, -150], [-66, -214], [-72, -272]],
  side: [[38, -322, 1], [76, -304], [96, -270], [102, -220], [90, -160], [72, -116], [64, -104, 1], [26, -104, 1], [28, -160], [36, -230], [34, -290]],
  sideBack: [[-30, -328, 1], [-60, -312], [-78, -270], [-82, -220], [-76, -160], [-62, -116], [-58, -104, 1], [-26, -104, 1], [-28, -170], [-26, -240], [-22, -300]],
  back: [[74, -318, 1], [40, -322, 1], [10, -312], [-18, -310], [-44, -316], [-58, -320, 1], [-84, -314, 1], [-88, -270], [-84, -200], [-72, -150], [-58, -104, 1], [42, -104, 1], [62, -150], [74, -214], [80, -272]],
};
function faulds(K, J, view) {
  const T = pts => J.TR.p(pts), pl = K.P.plate;
  for (let i = 2; i >= 0; i--) {
    const y = -86 + i * 26, wN = 4 * i, pts = view === 'side' ? [[-64 - i * 2, y, 1], [74 + i * 3, y + 4, 1], [76 + i * 3, y + 32, 1], [-66 - i * 2, y + 30, 1]]
      : view === 'q' ? [[-98 - wN, y, 1], [18, y + 8], [90 + wN, y + 2, 1], [92 + wN, y + 32, 1], [18, y + 40], [-100 - wN, y + 32, 1]]
      : [[-90 - wN, y + 2, 1], [-14, y + 8], [104 + wN, y, 1], [106 + wN, y + 32, 1], [-14, y + 40], [-92 - wN, y + 32, 1]];
    const FP = plate(K, T(pts), pl, { so: SO(K, .7) });
    if (K.lod > 0) { const b = pts.slice(Math.floor(pts.length / 2)).reverse(); rollEdge(K, FP, T(b.map(p => [p[0], p[1] - 3])), 5); K.g.strokeStyle = pl.l; K.g.lineWidth = K.lw; K.g.stroke(FP); }
  }
}
// tassets: two lames hanging from the faulds over each thigh, flaring a little
function tassets(K, J, view) {
  const pl = K.P.plate;
  for (const side of ['F', 'N']) {
    if ((view === 'side' || J.hideF) && side === 'F') continue;
    const far = side === 'F', hip = far ? J.hipF : J.hipN, kn = far ? J.kF : J.kN, sc = far ? .95 : 1, T = bone(hip, kn, LEN.thigh * sc), lt2 = lit(K, T);
    const tas = [[-30, 60 * sc, 60 * sc], [30, 66 * sc, 64 * sc], [96, 64 * sc, 62 * sc]];
    for (let i = 1; i >= 0; i--) {
      const cut = profCut(tas, -30 + i * 50, 44 + i * 52);
      const tP = plate(K, limbPts(T, cut), pl, { so: SO(K, 1), streak: i === 1 ? streakOn(T, 30, 80, lt2 * 40, lt2 * 40, 9) : streakOn(T, -18, 30, lt2 * 38, lt2 * 38, 9) });
      if (K.lod > 0) rollEdge(K, tP, [T(38 + i * 52, -72), T(38 + i * 52, 72)], 6);
      K.g.strokeStyle = pl.l; K.g.lineWidth = K.lw; K.g.stroke(tP);
      if (K.lod > 1) rivet(K, T(-10 + i * 50, 0), 4);
    }
  }
}
function torso(K, J, view, o) {
  const { P, g } = K, TR = J.TR, pl = P.plate, gd = P.gold, sk = P.sky;
  const T = pts => TR.p(pts);
  const litL = K.litL;
  // the cuirass: form shadow on the side away from the light, under the chest, a streak on the lit side
  const csh = view === 'q' ? (litL ? [[[70, -330], [130, -330], [130, -40], [66, -40], [76, -150], [86, -230]]] : [[[-150, -330], [-96, -330], [-112, -230], [-100, -120], [-120, -40], [-150, -40]]])
    : view === 'back' ? (litL ? [[[96, -330], [150, -330], [150, -40], [88, -40], [104, -140], [112, -240]]] : [[[-120, -330], [-70, -330], [-84, -230], [-74, -120], [-100, -40], [-120, -40]]])
      : (litL ? [[[60, -330], [110, -330], [110, -40], [50, -40], [70, -160]]] : [[[-90, -330], [-40, -330], [-54, -160], [-40, -40], [-90, -40]]]);
  const cu = plate(K, T(CUIRASS[view]), pl, {
    so: SO(K, 1.2), sh: csh.map(T),
    streak: T(view === 'q' ? (litL ? [[-122, -262], [-110, -270], [-100, -132], [-112, -126]] : [[60, -262], [72, -266], [64, -140], [54, -140]])
      : view === 'back' ? (litL ? [[-94, -262], [-82, -268], [-76, -132], [-88, -128]] : [[110, -262], [122, -266], [110, -140], [100, -140]])
        : [[-58, -280], [-46, -286], [-40, -140], [-52, -136]]),
  });
  if (K.lod > 0) {   // rolled gold edges at the neck and the armholes; the keel
    if (view === 'q') { rollEdge(K, cu, T([[-74, -318], [18, -328], [62, -318]]), 6); thin(K, T([[18, -300], [22, -200], [18, -60]]), mix(pl.l, pl.f, .35), 1.2); }
    if (view === 'back') { rollEdge(K, cu, T([[74, -318], [-14, -330], [-60, -318]]), 6); thin(K, T([[-14, -300], [-12, -200], [-14, -60]]), mix(pl.l, pl.f, .35), 1.2); }
    rollEdge(K, cu, T(CUIRASS[view].slice(-6, -1).concat([]).length ? CUIRASS[view].filter((p, i) => i >= 1 && i <= 3) : []), 5);
  }
  if (K.lod > 0 && view !== 'side') {
    const pk = view === 'q' ? [[-140, -168], [-100, -150], [-62, -146]] : [[140, -168], [100, -150], [62, -146]];
    rollEdge(K, cu, T(pk), 4.5); thin(K, T(pk.map(p => [p[0], p[1] - 4.5])), pl.l, 1);
    const pk2 = view === 'q' ? [[84, -150], [104, -160]] : [[-84, -150], [-102, -160]];
    rollEdge(K, cu, T(pk2), 4.5);
  }
  // the tabard: a long panel down the front (and back), the gold border, the sun device
  const tsh = view === 'q' ? (litL ? [[[54, -330], [100, -330], [100, -96], [46, -96], [60, -200]]] : [[[-90, -330], [-50, -330], [-40, -200], [-26, -96], [-90, -96]]])
    : view === 'back' ? (litL ? [[[50, -330], [100, -330], [100, -96], [34, -96], [52, -200]]] : [[[-100, -330], [-62, -330], [-56, -200], [-44, -96], [-100, -96]]]) : [];
  const tb = celw(g, T(TABARD[view]), mat(K, sk, { so: SO(K, .9), sh: tsh.map(T) }));
  edgeTrim(K, tb, 8);
  if (view === 'side') { const bk = celw(g, T(TABARD.sideBack), mat(K, sk, { so: SO(K, .9) })); edgeTrim(K, bk, 8); }
  const dv = view === 'q' ? [16, -200, .78] : view === 'back' ? [-10, -204, .76] : [68, -200, .34];
  g.save(); const c0 = TR(dv[0], dv[1]), c = wp(c0), kw = wk(c0); g.translate(c[0], c[1]); g.rotate(TR.ang); g.scale(dv[2] * kw, kw);
  sunDevice(g, 0, 0, view === 'side' ? 50 : 48, gd, { bg: sk.f, lw: K.lt * 1.2 }); g.restore();
  // the gorget: two curved lames from the collar up under the helm, a rolled gold edge on the lower one
  const gx = view === 'side' ? [-24, 46] : view === 'q' ? [-44, 62] : [-58, 50], gc = view === 'q' ? 14 : view === 'back' ? -10 : 12;
  for (let i = 1; i >= 0; i--) {
    const y = -314 - i * 17, x0 = gx[0] + i * 5, x1 = gx[1] - i * 5, cx = lerp(x0, x1, .5) + (view === 'q' ? 8 : view === 'back' ? -8 : 0);
    const gp = view === 'side' ? [[x0, y - 10, 1], [x1, y - 12, 1], [x1 + 2, y + 8, 1], [x0, y + 10, 1]]
      : [[x0, y - 4, 1], [cx, y - 14], [x1, y - 4, 1], [x1 + 1, y + 12], [cx, y + 4], [x0 - 1, y + 12]];
    const GP = plate(K, T(gp), pl, { so: SO(K, .6), streak: T(view === 'side' ? [[x0 + 8, y - 6], [x0 + 16, y - 6], [x0 + 16, y + 6], [x0 + 8, y + 6]] : [[x0 + 10, y - 2], [x0 + 22, y - 5], [x0 + 22, y + 7], [x0 + 10, y + 9]]) });
    if (K.lod > 0 && i === 0) { rollEdge(K, GP, T(view === 'side' ? [[x0, y + 8], [x1, y + 6]] : [[x0, y + 10], [cx, y + 2], [x1, y + 10]]), 4); g.strokeStyle = pl.l; g.lineWidth = K.lw; g.stroke(GP); }
  }
  // the belt and buckle
  const bp = view === 'side' ? [[-64, -116, 1], [74, -112, 1], [74, -88, 1], [-64, -92, 1]]
    : view === 'q' ? [[-94, -116, 1], [18, -108], [82, -116, 1], [84, -90, 1], [18, -82], [-96, -90, 1]]
      : [[-80, -116, 1], [-14, -108], [98, -116, 1], [100, -90, 1], [-14, -82], [-82, -90, 1]];
  celw(g, T(bp), mat(K, P.leather, { lw: K.lt * 1.4, so: SO(K, .5) }));
  if (view !== 'back') {
    const bx = view === 'q' ? 18 : 60;
    celw(g, T([[bx - 16, -112, 1], [bx + 16, -110, 1], [bx + 16, -80, 1], [bx - 16, -82, 1]]), mat(K, gd, { lw: K.lt * 1.2, so: SO(K, .3) }));
    celw(g, T([[bx - 8, -104, 1], [bx + 8, -103, 1], [bx + 8, -88, 1], [bx - 8, -89, 1]]), { f: P.leather.s, l: gd.l, lw: K.lt });
  }
}
// the sword belt: from the right hip down to the frog at the left hip
function swordBelt(K, J, view, hipL) {
  if (view === 'side') return;
  const T = J.TR, a = view === 'q' ? T(-96, -74) : T(102, -74), b = hipL;
  const d = nrm(sub(b, a)), n = [-d[1] * 11, d[0] * 11];
  celw(K.g, [[a[0] - n[0], a[1] - n[1], 1], [b[0] - n[0], b[1] - n[1], 1], [b[0] + n[0], b[1] + n[1], 1], [a[0] + n[0], a[1] + n[1], 1]], mat(K, K.P.leather, { lw: K.lt * 1.2, so: SO(K, .3) }));
}
// the tabard's skirt panels (front over the thighs, back behind them), hung from the belt
function skirt(K, J, view, which, o) {
  const { P } = K, sk = P.sky, TR = J.TR, ph = (o.cape ?? 0) * TAU, wind = o.wind ?? .3;
  const kN = J.kN, kF = J.kF, hN = J.hipN, hF = J.hipF;
  const sway = Math.sin(ph) * 5 + wind * 10;
  let top, bl, br;
  if (which === 'front') {
    if (view === 'q') { top = [TR(-26, -88), TR(62, -88)]; bl = add(LP(hN, kN, .64), [36, 0]); br = add(LP(hF, kF, .64), [26, 0]); }
    else if (view === 'side') { top = [TR(26, -88), TR(72, -88)]; const fw = kN[0] > kF[0], fk = fw ? kN : kF, fh = fw ? hN : hF; bl = add(LP(fh, fk, .62), [-6, 0]); br = add(LP(fh, fk, .62), [52, 0]); }
    else return null;
  } else {
    if (view === 'q') { top = [TR(-104, -88), TR(-40, -88)]; bl = add(LP(hN, kN, .6), [-80, 0]); br = add(LP(hN, kN, .6), [-12, 0]); }
    else if (view === 'side') { top = [TR(-62, -88), TR(-22, -88)]; const bw = kN[0] < kF[0], bk = bw ? kN : kF, bh = bw ? hN : hF; bl = add(LP(bh, bk, .58), [-70, 0]); br = add(LP(bh, bk, .58), [-8, 0]); }
    else { top = [TR(-56, -88), TR(46, -88)]; const kneel = J.pel[1] > -400; bl = add(LP(hF, kF, kneel ? .95 : .62), [-30, 0]); br = add(LP(hN, kN, kneel ? .78 : .62), [40, 0]); }
  }
  bl = add(bl, [-sway, 0]); br = add(br, [-sway, 0]);
  const mid = LP(bl, br, .5);
  const pts = [[...top[0], 1], [...top[1], 1], add(LP(top[1], br, .5), [4, 0]), [...br, 1], add(mid, [0, 10]), [...bl, 1], add(LP(top[0], bl, .5), [-4, 0])];
  const folds = [];
  for (let k = 0; k < 2; k++) {
    const u = .3 + k * .42, a = LP(top[0], top[1], u), b = LP(bl, br, u + Math.sin(ph + k * 2) * .04);
    folds.push([add(a, [-2, 10]), add(LP(a, b, .55), [-9, 0]), add(b, [-14, 2]), add(b, [8, 2]), add(LP(a, b, .55), [3, 0])]);
  }
  const SP = celw(K.g, pts, mat(K, sk, { so: SO(K, .8), sh: K.lod ? folds : [] }));
  edgeTrim(K, SP, 7.5);
  return SP;
}

// ——— capes ———
// A sheet built from two edges and a hem. A, B: the attachment points (A the leading/near shoulder side, B the other);
// HA, HB: the hem's ends; bA, bB: how far each edge bulges (a vector); ph cycle phase; amp the ripple; ground: hem lies on it.
function capeSheet(K, c) {
  const { P, g } = K, ph = c.ph * TAU, n = 9, m = 16;
  const grid = [];
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1), top = LP(c.A, c.B, s), bot0 = LP(c.HA, c.HB, s), bu = LP(c.bA, c.bB, s);
    const wave = Math.sin(ph + s * (c.hemF ?? 9.4)) * (c.scallop ?? 12);   // the hem's scallops travel with the cycle
    const bot = c.bow ? add(bot0, [c.bow[0] * Math.sin(Math.PI * s), wave + c.bow[1] * Math.sin(Math.PI * s)]) : add(bot0, [0, wave]);   // c.bow (opt-in): the hem bellies out
    const c1 = add(LP(top, bot, .3), scl(bu, .9)), c2 = add(LP(top, bot, .72), scl(bu, 1.15)), row = [];
    for (let j = 0; j <= m; j++) {
      const v = j / m, u = 1 - v;
      let p = [u * u * u * top[0] + 3 * u * u * v * c1[0] + 3 * u * v * v * c2[0] + v * v * v * bot[0], u * u * u * top[1] + 3 * u * u * v * c1[1] + 3 * u * v * v * c2[1] + v * v * v * bot[1]];
      p = add(p, [(Math.sin(ph + v * 5.2 + s * 2.6) + .45 * Math.sin(2 * ph + v * 9.5 - s * 3.1)) * c.amp * (.2 + .8 * v) * Math.min(1, v * 4) * (c.ampA != null ? lerp(c.ampA, 1, s) : 1), 0]);
      if (c.ground != null && p[1] > c.ground) p = [p[0] + c.gdir * (p[1] - c.ground) * (1.05 + .3 * (1 - s)), c.ground + (s - .5) * 26 + Math.sin(ph + s * 5) * 4];
      row.push(p);
    }
    grid.push(row);
  }
  const L0 = grid[0], L1 = grid[n - 1], hem = grid.map(r => r[m]);
  const outline = [[...L0[0], 1], ...L0.slice(1, m), [...L0[m], 1], ...hem.slice(1, n - 1), [...L1[m], 1], ...L1.slice(1, m).reverse(), [...L1[0], 1]];
  if (c.lining) {   // the lining shows where the sheet turns: a darker copy, offset toward the trailing side
    const lp = outline.map(p => [p[0] + c.lining[0], p[1] + c.lining[1], p[2]]);
    const LP2 = celw(g, lp, mat(K, P.skyDeep, { so: SO(K, .6) }));
    if (c.border) edgeTrim(K, LP2, 13);
  }
  // folds: hard shadow lenses that start thin near the shoulders and open toward the hem, between strands
  const folds = [], creases = [];
  const nf = c.folds ?? 4;
  for (let f = 0; f < nf; f++) {
    const s = (f + .5) / nf, i = Math.min(n - 2, Math.floor(s * (n - 1))), t = s * (n - 1) - i, w = (20 + 10 * Math.sin(ph + f * 2.1)) * (c.foldW ?? 1);
    const col = grid[i].map((p, j) => LP(p, grid[i + 1][j], t));
    const a = col.map((p, j) => [p[0] - w * Math.pow(j / m, 1.3), p[1] + (j === m ? 4 : 0)]), b = col.map((p, j) => [p[0] + w * .3 * Math.pow(j / m, 1.3), p[1]]).reverse();
    folds.push(a.slice(2).concat(b.slice(0, -2)));
    creases.push(col.slice(Math.round(m * .45)));
  }
  const CP = celw(g, outline, mat(K, c.M ?? P.sky, { so: SO(K, .9), sh: K.lod ? folds : [] }));
  if (K.lod > 0) { g.save(); g.clip(CP); for (const cr of creases) thin(K, cr, (c.M ?? P.sky).l, 1.1); g.restore(); }
  if (c.border) edgeTrim(K, CP, 15);
  return { CP, grid };
}
function cape(K, J, view, o, captain) {
  const ph = o.cape ?? 0, wind = o.wind ?? .3, kneel = J.pel[1] > -400;
  const ground = kneel ? -6 : null;
  if (captain) {
    if (view === 'back') {
      const A = add(J.sF, [14, 10]), B = add(J.sN, [-12, 10]), drop = kneel ? 420 : 650;
      return capeSheet(K, { A, B, HA: add(A, [-96 - wind * 70, drop]), HB: add(B, [74 - wind * 30, drop + 24]), bA: [-40, 0], bB: [30, 0], ph, amp: 12, ampA: .6, border: true, ground, gdir: -1, folds: 6, foldW: .8 });
    }
    if (J.capeUp) {   // the fall: the cape streams up and forward from the shoulders
      const A = J.sN, B = J.sF, up = J.TR.v(0, -1), cf = o.capeFall || {};   // o.capeFall (opt-in): overrides below
      return capeSheet(K, { A, B, HA: add(A, cf.HA ?? add(scl(up, 120), [380, -260])), HB: add(B, cf.HB ?? add(scl(up, 60), [520, -60])),
        bA: cf.bA ?? [40, -60], bB: cf.bB ?? [60, -20], ph, amp: cf.amp ?? 26, border: true, lining: cf.lining ?? [16, 18],
        ...(cf.scallop != null ? { scallop: cf.scallop } : {}), ...(cf.folds != null ? { folds: cf.folds } : {}), ...(cf.foldW != null ? { foldW: cf.foldW } : {}),
        ...(cf.hemF != null ? { hemF: cf.hemF } : {}), ...(cf.bow ? { bow: cf.bow } : {}) });
    }
    if (view === 'side') {
      const A = add(J.sN, [-44, 8]), B = add(J.sN, [-4, 0]), drop = 640;
      return capeSheet(K, { A, B, HA: add(A, [-150 - wind * 150, drop]), HB: add(B, [-40 - wind * 90, drop + 20]), bA: [-36, 0], bB: [-6, 0], ph, amp: 14, border: true, lining: [-18, 2], ground, gdir: -1 });
    }
    const A = add(J.sN, [-18, 8]), B = add(J.sF, [-34, 4]), drop = 640;
    return capeSheet(K, { A, B, HA: add(A, [-150 - wind * 120, drop - wind * 60]), HB: add(B, [-10 - wind * 60, drop + 30]), bA: [-50 - wind * 40, 0], bB: [-6, 0], ph, amp: 14 + 30 * wind, ampA: .8, border: true, lining: [-18, 2], ground, gdir: -1, folds: 4 + Math.round(2 * wind), scallop: 12 + 14 * wind });
  }
  // knights: a short shoulder cape to the waist (sky blue, the darker lining)
  if (view === 'back') { const A = add(J.sF, [-4, 0]), B = add(J.sN, [4, 0]); return capeSheet(K, { A, B, HA: add(A, [-30 - wind * 40, 280]), HB: add(B, [20 - wind * 20, 290]), bA: [-20, 0], bB: [16, 0], ph, amp: 8 }); }
  if (view === 'side') { const A = add(J.sN, [-40, 6]), B = add(J.sN, [-2, -2]); return capeSheet(K, { A, B, HA: add(A, [-90 - wind * 110, 270]), HB: add(B, [-30 - wind * 70, 290]), bA: [-24, 0], bB: [-4, 0], ph, amp: 10, lining: [-14, 2] }); }
  const A = add(J.sN, [-14, 6]), B = add(J.sF, [-28, 2]);
  return capeSheet(K, { A, B, HA: add(A, [-100 - wind * 100, 270]), HB: add(B, [-10 - wind * 30, 290]), bA: [-34, 0], bB: [-4, 0], ph, amp: 10, lining: [-14, 2] });
}

// ——— the sword ———
// local frame: the crossguard's centre, +x = toward the point. len = blade length; broken cuts it.
function sword(K, at, ang, o) {
  const { P, g } = K, len = o.len ?? 420, grip = o.grip ?? 84, st = P.steel, gd = P.gold;
  const F = fr(at, ang);
  const bl = o.broken ? len * .38 : len;
  let tip = F(bl, 0);
  if (!o.hiltOnly) {
    const end = o.cut ? [[len, -16, 1], [len, 16, 1]] : o.broken ? [[bl + 4, -14, 1], [bl - 14, -4, 1], [bl + 10, 3, 1], [bl - 6, 14, 1]] : [[len - 54, -15], [len, 0, 1], [len - 54, 15]];
    const mid = !o.broken && !o.cut;
    const blade = F.p([[6, -17, 1], ...(mid ? [[len * .5, -16]] : []), ...end, ...(mid ? [[len * .5, 16]] : []), [6, 17, 1]]);
    const BP = celw(g, blade, { f: st.f, s: st.s, so: SO(K, .5), h: st.h, ho: K.ho, l: st.l, lw: K.lt * 1.4, rim: K.rim });
    g.save(); g.clip(BP);
    celw(g, F.p([[8, -3.5], [bl - (o.broken ? 8 : 80), -2.5], [bl - (o.broken ? 8 : 80), 2.5], [8, 3.5]]), { f: st.s });
    g.fillStyle = mix(st.h, '#ffffff', .7); g.fill(pathw(F.p([[10, -15], [bl * .97, -11], [bl * .97, -8], [10, -10]])));
    g.restore();
  }
  const qw = o.quillon ?? 54;
  celw(g, F.p([[-10, -qw, 1], [4, -qw + 6], [10, -20], [14, 0], [10, 20], [4, qw - 6], [-10, qw, 1], [-4, qw * .6], [-10, 0], [-4, -qw * .6]]), mat(K, gd, { lw: K.lt * 1.3, so: SO(K, .4) }));
  const GP = celw(g, F.p([[-10, -12, 1], [-grip, -13, 1], [-grip, 13, 1], [-10, 12, 1]]), mat(K, P.leather, { lw: K.lt * 1.2, so: SO(K, .3) }));
  if (K.lod > 0) { g.save(); g.clip(GP); for (let x = -16; x > -grip; x -= 13) thin(K, [F(x, -14), F(x - 9, 14)], P.leather.l, 1); g.restore(); }
  const pc = F(-grip - 16, 0); celw(g, circle(pc[0], pc[1], 19), mat(K, gd, { lw: K.lt * 1.3, so: SO(K, .4) }));
  if (K.lod > 1) { const pw = wp(pc); g.fillStyle = gd.s; g.beginPath(); g.arc(pw[0], pw[1], 7 * wk(pc), 0, TAU); g.fill(); }
  return { tip, hilt: F(-grip * .5, 0) };
}
function scabbard(K, at, ang, o) {
  const { P, g } = K, len = o.len ?? 430, F = fr(at, ang);
  const SP = celw(g, F.p([[0, -21, 1], [len - 40, -16], [len, 0, 1], [len - 40, 16], [0, 21, 1]]), mat(K, P.leather, { lw: K.lt * 1.3, so: SO(K, .5) }));
  if (K.lod > 0) { g.save(); g.clip(SP); g.fillStyle = P.leather.h; g.fill(pathw(F.p([[10, -16], [len - 50, -12], [len - 50, -8], [10, -11]]))); g.restore(); }
  celw(g, F.p([[len - 74, -17, 1], [len, 0, 1], [len - 74, 17, 1], [len - 84, 0]]), mat(K, P.gold, { lw: K.lt, so: SO(K, .3) }));
  celw(g, F.p([[-2, -23, 1], [40, -22, 1], [40, 22, 1], [-2, 23, 1]]), mat(K, P.gold, { lw: K.lt, so: SO(K, .3) }));
  celw(g, F.p([[150, -19, 1], [172, -18, 1], [172, 18, 1], [150, 19, 1]]), mat(K, P.gold, { lw: K.lt, so: SO(K, .3) }));
}
// the lance with its pennant (sky blue, swallow-tailed, a gold edge): held vertical in the near hand
function lance(K, x, y0, y1, o) {
  const { P, g } = K, ph = (o.cape ?? 0) * TAU, wind = o.wind ?? .4;
  celw(g, [[x - 9, y1, 1], [x + 9, y1, 1], [x + 7, y0, 1], [x - 7, y0, 1]], mat(K, P.wood, { lw: K.lt * 1.2, so: SO(K, .3) }));
  celw(g, [[x - 9, y0, 1], [x - 12, y0 - 60], [x, y0 - 140, 1], [x + 12, y0 - 60], [x + 9, y0, 1]], mat(K, P.steel, { lw: K.lt * 1.2, so: SO(K, .4) }));
  celw(g, [[x - 13, y0 + 14, 1], [x + 13, y0 + 14, 1], [x + 11, y0 - 8, 1], [x - 11, y0 - 8, 1]], mat(K, P.gold, { lw: K.lt, so: SO(K, .3) }));
  const top = y0 + 30, n = 10, L = 270, pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([x - u * L * (.72 + .28 * wind), top + Math.sin(ph + u * 5) * 13 * u + u * u * 46 * (1 - wind)]); }
  const lo = pts.map((p, i) => [p[0] + 4, p[1] + 66 - 30 * (i / n) + Math.sin(ph + i * .8) * 3]).reverse();
  const tail = [[pts[n][0] - 12, pts[n][1] + 2, 1], [pts[n][0] + 28, (pts[n][1] + lo[0][1]) / 2, 1], [lo[0][0] - 12, lo[0][1] + 2, 1]];
  const PP = celw(g, [[x, top, 1], ...pts.slice(1, n), ...tail, ...lo.slice(1, -1), [x, top + 66, 1]], mat(K, P.sky, { so: SO(K, .5) }));
  edgeTrim(K, PP, 6);
}

// ——— knight(): one figure ———
// o = {
//   view: 'q' (3/4 front, default) | 'side' (profile) | 'back' (3/4 from behind); all face screen right (flip: true mirrors)
//   pose: 'stand' | 'march' | 'kneel' | 'rise' | 'draw' | 'raise' | 'guard' | 'yield' | 'fall' | 'lie'
//   k: progress in the pose — march: cycle phase 0..1 (4 drawings); draw: 0..1 (3 drawings); rise: <.5 | ≥.5 (2 drawings);
//      fall: 0 (struck) … 1 (falling deep)
//   captain: bool — the long gold-bordered cape, the short crest, the lantern at the left hip, the longsword
//   corrupt: 0..1 — a crimson glint in the visor slit (knights only: the captain is never lit crimson)
//   cape: cycle phase for capes, plume, skirt and pennant (e.g. q12(t) * 1.5); wind: 0..1
//   light: [dx, dy] screen direction toward the key light (shading); rim: { c, d: [dx, dy] px } a rim light
//   sword: 'sheathed' | 'drawn' | 'broken' (the pose decides where it is; 'broken' snaps the blade)
//   hand: 'open' | 'cup' | 'closed' — the oath hand (kneel: the far hand held out palm up)
//   lantern: { lit: 0..1, t: time (flicker and swing), swing: rad, ember } (captain); lance: true (stand/march)
//   sweep: 0..1 — a band of light running across the armour plates, left (0) to right (1); null = none (T04)
//   warp: lowAngle({ x0, a }) — draw the figure as seen from a low camera (see lowAngle)
//   flip: bool; glow: false → paint nothing on e now (call the returned .glow(e) after a celLayer instead)
//   opt-in (absent = the standard drawing): drop: { dx, dy, spin } — the sword hand opens and the drawn (or broken) sword
//   floats free of it, moved by (dx, dy) units and turned by spin rad; capeFall: { HA, HB, bA, bB, amp, scallop, folds,
//   foldW, lining, hemF, bow } — the fall pose's streaming cape (HA / HB: the hem's ends as offsets from the shoulders;
//   hemF: the hem's wave frequency; bow [dx, dy]: how far the hem's middle bellies out); lantern.chain (units) and
//   lantern.chainDir (unit vector): a longer chain swung out along a direction; fallArmN [x, y]: the fall pose's near
//   wrist target (pose units, before the spin); scabbard: false — no scabbard (side and 3/4 views); spec: the specular
//   streaks' colour (default: the plate's highlight toward white); specLit: true — the side-view helm's streak moves to
//   the side the light comes from (the limbs' and cuirass's streaks already follow the light); ova: true — the detailed
//   ('OVA') armour: four-lame pauldrons with a ridge, limbs tapered at the joints, ribbed fan wings on couters and
//   poleyns, flared cuffs and articulated fingers, a taller great helm (brow flare, recessed visor, breathing slits, a
//   keel), inner lines at .6× and an outer line of about 1.4× in each material's own dark }
// Returns { pt: { visor, lantern, handN, handF, tip, head, pelvis } (screen px on g's canvas), glow(e) }.
export function knight(g, e, P, o = {}) {
  const prevW = WARP; WARP = o.warp || null;
  try { return o.ova ? ovaLines(g, e, P, o) : knight_(g, e, P, o, o.offset); } finally { WARP = prevW; }
}
// the ova mode's line weights (opt-in): the figure is drawn offscreen with its inner lines at .6×, then set down over a
// ring of its own colours, darkened (each material's edge in its own dark), so its outer line reads about 1.4×. Only the
// figure's box is worked: its generous extent in figure units (BOX; the spin poses turn about the pelvis) through g's
// transform, clipped to g's canvas, in two scratch canvases that grow to the largest box seen and are then reused
// (warped figures too: lowAngle only draws a figure smaller about its axis, so the unwarped box still holds it).
const OVA = { w: 0, h: 0 };
const BOX = [-820, -1820, 820, 320], BOX_SPIN = [-1800, -2200, 1800, 1400];
function ovaLines(g, e, P, o) {
  const cw = g.canvas.width, ch = g.canvas.height, m = g.getTransform(), sc = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
  const r = Math.max(1, .8 * (2.1 + .5 * Math.min(2.2, sc)) * LWK.k), b = o.pose === 'fall' || o.pose === 'lie' ? BOX_SPIN : BOX;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]) {
    const X = m.a * x + m.c * y + m.e, Y = m.b * x + m.d * y + m.f;
    x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y);
  }
  const bx = Math.max(0, Math.floor(x0 - r - 2)), by = Math.max(0, Math.floor(y0 - r - 2));
  const bw = Math.min(cw, Math.ceil(x1 + r + 2)) - bx, bh = Math.min(ch, Math.ceil(y1 + r + 2)) - by;
  const od = o.offset || [0, 0];
  if (!(bw > 0 && bh > 0)) return knight_(g, e, P, o, od);   // wholly off the canvas: nothing of it to see
  if (OVA.w < bw + 4 || OVA.h < bh + 4) {
    const w = Math.max(OVA.w, Math.ceil((bw + 4) / 64) * 64), h = Math.max(OVA.h, Math.ceil((bh + 4) / 64) * 64), [c1, s1] = canvas(w, h), [c2, s2] = canvas(w, h);
    Object.assign(OVA, { w, h, c1, s1, c2, s2 });
  }
  // (a margin past the box is cleared too: the ring's copies land on fractional pixels and sample a texel beyond it)
  const { c1, s1, c2, s2 } = OVA;
  s1.setTransform(1, 0, 0, 1, 0, 0); s1.clearRect(0, 0, bw + 4, bh + 4); s1.setTransform(m.a, m.b, m.c, m.d, m.e - bx, m.f - by);
  const res = knight_(s1, e, P, o, [bx + od[0], by + od[1]]);
  s1.setTransform(1, 0, 0, 1, 0, 0);
  s2.setTransform(1, 0, 0, 1, 0, 0); s2.clearRect(0, 0, bw + 4, bh + 4);
  s2.filter = 'brightness(.42) saturate(1.25)'; s2.drawImage(c1, 0, 0, bw, bh, 0, 0, bw, bh); s2.filter = 'none';
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.drawImage(c2, 0, 0, bw, bh, bx + Math.cos(a) * r, by + Math.sin(a) * r, bw, bh); }
  g.drawImage(c1, 0, 0, bw, bh, bx, by, bw, bh); g.restore();
  return res;
}
// off: [dx, dy] px added to every point returned (ovaLines draws the figure in a scratch box at that offset)
function knight_(g, e, P, o, off) {
  const view = o.view || 'q', pose = o.pose || 'stand', cap = !!o.captain;
  g.save();
  if (o.flip) g.scale(-1, 1);
  const K = makeK(g, P, o);
  const J = solve(view, pose, o);
  if (o.drop && J.sword === 'drawn') J.handN = 'open';   // opt-in: the sword hand lets go
  const swordState = o.sword || J.sword || 'sheathed';
  const inHand = ['drawn', 'half', 'hand-sheathed'].includes(J.sword);
  const res = { pt: {}, glows: [] };
  const helmView = J.headTurn ? (view === 'back' ? (J.headTurn >= 1 ? 'q' : 'side') : view) : view;
  const HF = fr(J.head, J.headAng || 0, .87, .87);
  const hilt = () => sword(K, J.hipL, J.scabAng, { len: J.swLen, grip: J.swGrip, hiltOnly: true });
  // 1. behind the body: cape, plume, lance, the far arm, the scabbard, the back skirt
  if (view !== 'back') cape(K, J, view, o, cap);
  if (!cap && view !== 'back') plume(K, HF, helmView, o);
  armUpper(K, J, 'F');
  if (view !== 'back') pauldron(K, J, 'F', view);
  const farLower = armLower(K, J, 'F', view, { ...o, deferHand: !!J.farFront });
  let farHand = J.farFront ? null : farLower;
  let nearHand = null;
  if (J.armsInFront) { armUpper(K, J, 'N'); nearHand = armLower(K, J, 'N', view, o); }   // both hands in front of the body, hidden by it
  if (view !== 'back' && o.scabbard !== false) scabbard(K, J.hipL, J.scabAng, { len: J.swLen + 20 });
  if (view !== 'back') skirt(K, J, view, 'back', o);
  // 2. legs (the lantern hangs between them in depth)
  const lgx = (o.lantern || {}).ground !== undefined ? o.lantern.ground : J.lanternGround, lOnGround = lgx != null && lgx !== false;
  if (cap && view === 'q' && J.lanternBehind && !lOnGround) lanternAt(K, J, view, o, res);
  if (!J.hideF) leg(K, J, 'F', view, o);
  if (cap && view === 'side') lanternAt(K, J, view, o, res);
  leg(K, J, 'N', view, o);
  // 3. the torso, the front skirt, the belts, the hilt at the hip, a far hand resting on it, the lantern
  faulds(K, J, view);
  tassets(K, J, view);
  torso(K, J, view, o);
  skirt(K, J, view, view === 'back' ? 'back' : 'front', o);
  swordBelt(K, J, view, J.hipL);
  if (view === 'back') scabbard(K, J.hipL, J.scabAng, { len: J.swLen + 20 });
  if (!inHand || J.sword === 'hand-sheathed') hilt();
  if (J.sword === 'half') sword(K, add(J.hipL, scl(J.out, J.drawD)), J.scabAng, { len: J.drawD, grip: J.swGrip, cut: true });
  if (J.farFront) farHand = farLower();
  if (cap && view === 'q' && (!J.lanternBehind || lOnGround)) lanternAt(K, J, view, o, res);
  if (view === 'back') { cape(K, J, view, o, cap); pauldron(K, J, 'F', view); if (cap) lanternAt(K, J, view, o, res); }
  // 4. the helm
  const hm = helm(K, HF, helmView, { turnSlit: J.headTurn > 0 });
  if (cap) crest(K, HF, helmView, o); else if (view === 'back' && !J.headTurn) plume(K, HF, helmView, o);
  else if (view === 'back') plume(K, HF, helmView, o);
  res.pt.visor = hm.eye;
  if (!cap && (o.corrupt ?? 0) > 0 && hm.slit) {
    const c = o.corrupt, p = wp(hm.eye);
    g.save(); g.clip(pathw(hm.slit)); g.fillStyle = CRIMSON.f; g.beginPath(); g.ellipse(p[0], p[1], 15, 6, HF.ang, 0, TAU); g.fill();
    g.fillStyle = CRIMSON.core; g.beginPath(); g.ellipse(p[0], p[1], 5 * c + 2, 2.6, HF.ang, 0, TAU); g.fill(); g.restore();
    res.glows.push({ kind: 'glint', p, c });
  }
  // 5. the lance, the near arm and pauldron, the drawn sword
  if (o.lance && view !== 'back' && ['stand', 'march'].includes(pose)) lance(K, J.wN2[0] + (view === 'q' ? 4 : 8), -1270, -12, o);
  if (!J.armsInFront) armUpper(K, J, 'N');
  pauldron(K, J, 'N', view);
  if (J.sword === 'drawn') {
    // the blade goes behind the fist: draw it before the forearm and gauntlet
    const Fb = bone(J.eN, J.wN2), ang = Fb.ang + (J.angN || 0), H = fr(J.wN2, ang), gp = H(46, 0);
    let bang = (J.bladeAng ?? ang - Math.PI / 2) + (J.spinA || 0), gc = gp;
    if (o.drop) { bang += o.drop.spin || 0; gc = add(gp, [o.drop.dx || 0, o.drop.dy || 0]); }   // let go: free of the open hand
    const r = sword(K, add(gc, rot([J.swGrip * .5, 0], bang)), bang, { len: J.swLen, grip: J.swGrip, broken: swordState === 'broken' });
    res.pt.tip = r.tip;
  }
  if (!J.armsInFront) nearHand = armLower(K, J, 'N', view, o);
  res.pt.handN = nearHand.palm; res.pt.handF = farHand && farHand.palm;
  res.pt.head = J.head; res.pt.pelvis = J.pel;
  // to screen space
  const m = g.getTransform(), dx = off ? off[0] : 0, dy = off ? off[1] : 0;
  const toS = p => p && [m.a * p[0] + m.c * p[1] + m.e + dx, m.b * p[0] + m.d * p[1] + m.f + dy];
  for (const k of Object.keys(res.pt)) res.pt[k] = toS(k === 'lantern' ? res.pt[k] : wp(res.pt[k]));
  const glows = res.glows.map(q => ({ ...q, p: toS(q.p), sc: K.sc }));
  g.restore();
  const out = { pt: res.pt, J, glow: ee => paintGlows(ee, glows) };
  if (e && o.glow !== false) out.glow(e);
  return out;
}

// the lantern at the left hip: hangs from a short chain, swings a little; its flame and glow are protected amber
function lanternAt(K, J, view, o, res) {
  const L = o.lantern || {}, t = L.t ?? 0, lit = L.lit ?? 1;
  const gx = L.ground !== undefined ? L.ground : J.lanternGround, onGround = gx != null && gx !== false;
  const LS = L.s ?? 140;
  const hook = onGround ? [gx, -LS - 2] : J.hook ? J.TR(...J.hook) : view === 'q' ? J.TR(122, -34) : view === 'side' ? J.TR(-74, -30) : J.TR(-150, -36);
  const sw = onGround ? 0 : (L.swing ?? .07) * Math.sin(t * 2.3) - (L.chainDir ? Math.atan2(L.chainDir[0], L.chainDir[1]) : (J.spinA || 0));
  const cd = !onGround && L.chainDir ? L.chainDir : [0, 1];   // L.chain / L.chainDir (opt-in): a longer chain, swung out along a direction
  const at = add(hook, scl(cd, 10 + (onGround ? 0 : (L.chain ?? (J.chain || 0)))));
  if (!onGround) linew(K.g, [hook, at], K.P.brass.l, K.lt * 2.2 / LWK.k);
  const aw = wp(at), ls = LS * wk(at);
  lantern(K.g, null, K.P, aw[0], aw[1], { s: ls, rot: sw, lit, t, ember: L.ember });
  const fl = lanternFlame(aw[0], aw[1], { s: ls, rot: sw });
  res.pt.lantern = fl;
  if (lit > 0) res.glows.push({ kind: 'lantern', p: fl, s: ls, lit, t, ember: L.ember });
}
function paintGlows(e, glows) {
  for (const q of glows) {
    if (!q.p) continue;
    const [x, y] = q.p;
    e.save(); e.setTransform(1, 0, 0, 1, 0, 0); e.globalCompositeOperation = 'lighter';
    if (q.kind === 'lantern') {
      const fl = 1 + .08 * Math.sin(q.t * 19) + .05 * Math.sin(q.t * 31 + 1.3);
      const r = Math.max(30, .95 * q.s * q.sc * (q.ember != null ? .5 + .5 * q.ember : 1) * fl * 1.15);
      const gr = e.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgba(AMBER.core, .8 * q.lit)); gr.addColorStop(.3, rgba(AMBER.glow, .34 * q.lit)); gr.addColorStop(1, rgba(AMBER.deep, 0));
      e.fillStyle = gr; e.fillRect(x - r, y - r, r * 2, r * 2);
    } else if (q.kind === 'glint') {
      const r = Math.max(12, 70 * q.sc) * (.6 + .4 * q.c);
      const gr = e.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgba(CRIMSON.core, .95 * q.c)); gr.addColorStop(.25, rgba(CRIMSON.glow, .55 * q.c)); gr.addColorStop(1, rgba(CRIMSON.deep, 0));
      e.fillStyle = gr; e.fillRect(x - r, y - r, r * 2, r * 2);
      const L = r * 1.6 * q.c; e.strokeStyle = rgba(CRIMSON.core, .9 * q.c); e.lineCap = 'round';
      for (const [a, len, w] of [[0, L, 2.2], [Math.PI / 2, L * .55, 1.6]]) for (const s of [1, -1]) { e.lineWidth = w; e.beginPath(); e.moveTo(x, y); e.lineTo(x + Math.cos(a) * len * s, y + Math.sin(a) * len * s); e.stroke(); }
    }
    e.restore();
  }
}

// ——— T12: the raised sword, a low angle beside the captain ———
// captainSwordLowAngle(g, e, P, o): the captain from a low camera at his side, about 1.6× the frame tall and cropped:
// the draw (o.k 0..1 → 3 drawings: the hand on the hilt, half out, free), then the sword held (o.raise 0 = forward,
// 1 = point to the sky), o.parry 0..1 brings it to a high block (the clashes). Lit from below by the lantern at his hip
// (amber, fading up his figure) with the night above; o.t drives the lantern's flicker and swing, o.cape / o.wind the cape.
// Framing: by default it frames itself in the 1920×1080 frame (the soles below the frame edge); o.push 0..1 pushes in
// (≈ +12 %), o.shake [dx, dy] px offsets it (impacts); o.place = false draws in the caller's transform instead
// (the soles at the origin, 1000 units tall before the warp). o.impact 0..1 flattens the figure toward one dark tone
// with a hot rim (an impact frame). o.palette lighting: pass PAL.torch (the night court) as P.
// Draws onto g through its own offscreen (g must be a 1920×1080 canvas, e.g. inside celLayer); paints its glows on e
// unless o.glow === false (then call .glow(e) yourself after the layer). Returns { pt: { tip, mid, hilt, lantern, visor,
// handN }, glow(e) } in screen px.
let OFF = null;
const offscreen = () => OFF || (OFF = canvas(W, H));
export function captainSwordLowAngle(g, e, P, o = {}) {
  const [C, G] = offscreen();
  G.setTransform(1, 0, 0, 1, 0, 0); G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1; G.clearRect(0, 0, W, H);
  if (o.place === false) G.setTransform(g.getTransform());
  else {
    const push = clamp(o.push ?? 0), sh = o.shake || [0, 0], s = 1.5 * (1 + .14 * push);
    G.translate(W * .47 + sh[0] - 40 * push, H + 300 + 190 * push + sh[1]); G.scale(s, s);
  }
  const r = knight(G, null, P, {
    view: 'q', pose: 'hero', captain: true, k: o.k ?? 1, raise: o.raise ?? 1, parry: o.parry ?? 0,
    cape: o.cape ?? 0, wind: o.wind ?? .85, warp: lowAngle({ x0: o.x0 ?? 240, a: o.a ?? .55 }),
    light: o.light ?? [.22, .97], rim: o.rim, lantern: { lit: 1, t: o.t ?? 0, s: 150, swing: .12, ...(o.lantern || {}) }, glow: false, ova: !!o.ova,
  });
  // the blade's middle, for sparks at a clash
  if (r.pt.tip && r.pt.handN) r.pt.mid = LP(r.pt.handN, r.pt.tip, .55);
  r.pt.hilt = r.pt.handN;
  // up-light from the lantern, warm at the hip and fading up the figure; the top in the night's shadow
  G.save(); G.setTransform(1, 0, 0, 1, 0, 0); G.globalCompositeOperation = 'source-atop';
  const L = r.pt.lantern || [W * .5, H];
  let gr = G.createRadialGradient(L[0], L[1], 0, L[0], L[1], 1100);
  gr.addColorStop(0, rgba(AMBER.core, .55)); gr.addColorStop(.25, rgba(AMBER.glow, .3)); gr.addColorStop(.6, rgba(AMBER.deep, .1)); gr.addColorStop(1, rgba(AMBER.deep, 0));
  G.fillStyle = gr; G.fillRect(0, 0, W, H);
  gr = G.createLinearGradient(0, 0, 0, H * .7);
  gr.addColorStop(0, 'rgba(24,10,40,0.42)'); gr.addColorStop(1, 'rgba(24,10,40,0)');
  G.fillStyle = gr; G.fillRect(0, 0, W, H);
  const imp = clamp(o.impact ?? 0);
  if (imp > 0) { G.globalAlpha = imp; G.fillStyle = '#140814'; G.fillRect(0, 0, W, H); G.globalAlpha = 1; }
  G.restore();
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(C, 0, 0);
  if (imp > 0 && r.pt.tip && r.pt.handN) {   // the impact frame: the blade white-hot over the flattened figure
    g.globalAlpha = imp; g.strokeStyle = '#fff6e0'; g.lineCap = 'round'; g.lineWidth = 22;
    g.beginPath(); g.moveTo(...r.pt.handN); g.lineTo(...r.pt.tip); g.stroke(); g.globalAlpha = 1;
  }
  g.restore();
  const glow = ee => {
    r.glow(ee);
    if (r.pt.tip && r.pt.handN) {   // a thin lantern-warm glint along the blade's lower edge
      ee.save(); ee.setTransform(1, 0, 0, 1, 0, 0); ee.globalCompositeOperation = 'lighter';
      const a = r.pt.handN, b = LP(r.pt.handN, r.pt.tip, .5), lg = ee.createLinearGradient(a[0], a[1], b[0], b[1]);
      lg.addColorStop(0, rgba(AMBER.glow, .5)); lg.addColorStop(1, rgba(AMBER.glow, 0));
      ee.strokeStyle = lg; ee.lineWidth = 10; ee.lineCap = 'round'; ee.beginPath(); ee.moveTo(...a); ee.lineTo(...b); ee.stroke();
      ee.restore();
    }
  };
  if (e && o.glow !== false) glow(e);
  return { pt: r.pt, glow };
}

// ——— T13 (a): the gilded blade ———
// gildedBlade(g, e, P, o): a gold-plated gauntlet grips a gilded longsword raised straight up, seen from below, the blade
// rising into a white-gold blaze. Local frame: the fist's centre at the origin, the blade up (−y) with the point at
// about y = −690, the crossguard at y ≈ −95, the vambrace running down to y ≈ +600 (out of frame below). The figure is
// drawn in perspective from below (o.a, default .7: the blade narrows as it rises). Place it with g.translate / g.scale
// (e.g. translate(960, 700), scale(1.1) fills the frame; tilt up by moving the translate down over the shot). o.k 0..1: a glint running up the blade; o.blaze 0..1: the blaze swallowing the
// blade's upper half (white-gold on e); o.t time (the shimmer). The light comes from above (the blaze): rims on the
// upper edges, the lower faces in warm shadow. Paints its glow on e unless o.glow === false (then call .glow(e)).
// o.gem: 'crimson' (opt-in) sets the Crown's crimson cabochon in the crossguard, 1.5× larger, with a small crimson glow
// (default: the pale amber stone).
// Returns { pt: { tip, guard, fist }, glow(e) } in screen px.
export function gildedBlade(g, e, P, o = {}) {
  const gd = P.gold, k = o.k ?? 0, blaze = clamp(o.blaze ?? .6), t = o.t ?? 0;
  // the warp works with heights above a base (the soles for a figure): the vambrace's end sits on it, the fist 730 above;
  // after the warp everything is moved so that the fist's centre is the origin
  const base = lowAngle({ x0: 0, a: o.a ?? .7 }), f0 = base([0, -730]);
  const warpF = p => { const q = base(p); return [q[0] - f0[0], q[1] - f0[1]]; }; warpF.k = base.k;
  const prevW = WARP; WARP = warpF;
  const F = (x, y) => [x, y - 640];
  const lw0 = 2.6 / Math.max(.4, Math.sqrt(Math.abs(g.getTransform().a * g.getTransform().d)));
  const M = (base, x = {}) => ({ f: base.f, s: base.s, so: [-5, -15], h: base.h, ho: [2, 7], l: base.l, lw: lw0, ...x });
  // a horizontal ring seen from below: an arc sagging toward the viewer
  const arc = (y, hw, sag, n = 8, x0 = 0) => { const out = []; for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n; out.push(F(x0 + u * hw, y + sag * (1 - u * u))); } return out; };
  const goldPlate = { f: gd.f, s: gd.s, h: gd.h, l: gd.l };
  const darkGold = { f: mix(gd.s, gd.f, .35), s: mix(gd.s, '#2a1404', .35), h: gd.f, l: gd.l };
  try {
    const m = g.getTransform();
    // the vambrace from below the frame: a tube with fluted ridges, lit on its upper-left, a band of engraving
    const vbL = [[-122, 660], [-112, 360], [-100, 60]], vbR = [[100, 60], [114, 360], [126, 660]];
    const vb = [...vbL.map(p => F(p[0], p[1])), ...arc(60, 100, 14).slice(1, -1), ...vbR.map(p => F(p[0], p[1])), ...arc(660, 124, 30).reverse().slice(1, -1)];
    const VB = celw(g, vb, M(goldPlate, { so: [-16, 0], ho: [6, 0] }));
    g.save(); g.clip(VB);
    for (const x of [-64, -22, 22, 64]) linew(g, [F(x, 90), F(x * 1.16, 660)], mix(gd.s, gd.l, .25), 2.6);
    linew(g, [F(-80, 90), F(-90, 660)], gd.h, 5);
    celw(g, [...arc(320, 126, 24), ...arc(372, 128, 26).reverse()], { f: darkGold.f, s: darkGold.s, so: [-12, 0], l: gd.l, lw: lw0 });
    linew(g, arc(346, 127, 25), gd.h, 2);
    g.restore();
    // the gauntlet's cuff, flaring at the wrist, a rolled edge
    const cuff = [...arc(-40, 108, 16), ...arc(80, 128, 26).reverse()];
    celw(g, cuff, M(goldPlate, { so: [-14, -6] }));
    linew(g, arc(74, 126, 26), gd.h, 4); linew(g, arc(82, 128, 27), gd.l, 2);
    // the fist around the grip: four finger plates wrapping it (index at the top), the fingertips curling round on the
    // right, the back of the hand on the left with its knuckle ridge, the thumb across the index finger
    celw(g, [F(-112, 0), F(-118, -110), F(-104, -200, 1), F(-40, -214), F(60, -212), F(104, -196, 1), F(112, -100), F(108, -6)], M(darkGold));
    for (let i = 0; i < 4; i++) {
      const yc = -38 - i * 40, hw = 96 - (i === 0 ? 10 : 0);
      const top = arc(yc - 18, hw, 9, 6), bot = arc(yc + 18, hw, 11, 6).reverse();
      const tip = [F(hw + 8, yc - 10), F(hw + 12, yc + 4), F(hw + 2, yc + 17)];
      const FP = celw(g, [top[0].concat(1), ...top.slice(1), ...tip, ...bot.slice(0, -1), bot[bot.length - 1].concat(1)], M(goldPlate, { so: [-4, -12], ho: [1, 5] }));
      g.save(); g.clip(FP);
      linew(g, [F(18, yc - 16), F(24, yc + 20)], gd.s, 2.2);
      linew(g, arc(yc - 12, hw - 10, 9, 6), gd.h, 2.4);
      g.restore();
    }
    // the back of the hand (left), a plate with a ridge of knuckles running up beside the grip
    celw(g, [F(-118, 6, 1), F(-126, -100), F(-112, -206, 1), F(-74, -200), F(-62, -110), F(-70, 0, 1)], M(goldPlate, { so: [-12, -4] }));
    for (let i = 0; i < 4; i++) { const y = -36 - i * 40; celw(g, [F(-80, y - 12), F(-64, y - 16), F(-58, y), F(-66, y + 14), F(-82, y + 10)], M(goldPlate, { so: [-6, -6], lw: lw0 * .8 })); }
    // the thumb: across the top of the index finger toward the crossguard
    celw(g, [F(-110, -196), F(-70, -226), F(8, -236), F(44, -222), F(36, -204), F(-10, -200), F(-80, -176)], M(goldPlate, { so: [-4, -10] }));
    linew(g, [F(-30, -222), F(-24, -206)], gd.s, 2);
    // the crossguard: long quillons curving up at the ends, a central block with a gem
    const cgTop = arc(-262, 300, 14, 10), cgBot = arc(-236, 300, 18, 10).reverse();
    const cg = [F(-336, -282, 1), ...cgTop.slice(1, -1), F(336, -282, 1), F(318, -250), ...cgBot.slice(1, -1), F(-318, -250)];
    celw(g, cg, M(goldPlate));
    celw(g, [...arc(-282, 48, 6, 4), ...arc(-214, 52, 10, 4).reverse()], M(goldPlate, { so: [-6, -10] }));
    const gem = wp(F(0, -242)), gr0 = wk(F(0, -242));
    if (o.gem === 'crimson') {   // opt-in: the Crown's crimson cabochon (as on Aldric's crown): deep rim, body, core, specular
      const w = 24 * gr0, h = 19.5 * gr0, E = new Path2D(); E.ellipse(gem[0], gem[1], w, h, 0, 0, TAU);
      g.fillStyle = CRIMSON.deep; g.fill(E);
      g.save(); g.clip(E);
      g.fillStyle = CRIMSON.f; g.beginPath(); g.ellipse(gem[0] - w * .06, gem[1] - h * .08, w * .86, h * .86, 0, 0, TAU); g.fill();
      g.fillStyle = mix(CRIMSON.f, CRIMSON.core, .6); g.beginPath(); g.ellipse(gem[0] + w * .14, gem[1] + h * .26, w * .52, h * .44, 0, 0, TAU); g.fill();
      g.fillStyle = CRIMSON.deep; g.beginPath(); g.ellipse(gem[0] - w * .62, gem[1] - h * .62, w * .9, h * .4, -.5, 0, TAU); g.fill();
      g.restore();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(gem[0] - w * .28, gem[1] - h * .36, w * .24, h * .14, -.6, 0, TAU); g.fill();
      g.strokeStyle = mix(CRIMSON.deep, '#2a0610', .5); g.lineWidth = lw0; g.stroke(E);
    } else {
      g.fillStyle = mix(AMBER.f, '#ffffff', .3); g.beginPath(); g.ellipse(gem[0], gem[1], 16 * gr0, 13 * gr0, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(gem[0] - 5 * gr0, gem[1] - 4 * gr0, 5 * gr0, 4 * gr0, 0, 0, TAU); g.fill();
    }
    // the blade: gilded, a long fuller, the edges bright; it narrows with the taper and the point at the top
    const len = 1250, bw = 46;
    const blade = [F(-bw, -280, 1), F(-bw * .94, -280 - len * .5), F(-bw * .6, -280 - len * .92), F(0, -280 - len, 1), F(bw * .6, -280 - len * .92), F(bw * .94, -280 - len * .5), F(bw, -280, 1)];
    const BP = celw(g, blade, { f: mix(gd.f, gd.h, .45), l: gd.l, lw: lw0 });
    g.save(); g.clip(BP);
    celw(g, [F(2, -280), F(bw + 4, -280), F(bw + 4, -280 - len), F(2, -280 - len)], { f: mix(gd.f, gd.s, .25) });     // the far bevel
    celw(g, [F(-7, -300), F(-5, -280 - len * .8), F(5, -280 - len * .8), F(7, -300)], { f: mix(gd.s, gd.f, .3) });      // the fuller
    linew(g, [F(-bw * .86, -300), F(-bw * .56, -280 - len * .9)], '#fffbe8', 3.4);
    linew(g, [F(bw * .9, -300), F(bw * .56, -280 - len * .9)], mix(gd.h, gd.f, .4), 2);
    // the glint running up the blade
    if (k > 0 && k < 1) { const y = -300 - len * .9 * k; celw(g, [F(-bw, y + 60), F(bw, y + 20), F(bw, y - 20), F(-bw, y + 20)], { f: '#fffdf0' }); }
    g.restore();
    const S = p => { const q = wp(p); return [m.a * q[0] + m.c * q[1] + m.e, m.b * q[0] + m.d * q[1] + m.f]; };
    const pt = { tip: S(F(0, -280 - len)), guard: S(F(0, -242)), fist: S(F(0, -90)) };
    const glk = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
    const glint = k > 0 && k < 1 ? S(F(0, -300 - len * .9 * k)) : null;
    const glow = ee => {
      ee.save(); ee.setTransform(1, 0, 0, 1, 0, 0); ee.globalCompositeOperation = 'lighter';
      // the blaze swallowing the upper blade: a tall soft column and a white core at the point
      const [tx, ty] = pt.tip, R0 = 520 * glk * (.6 + .4 * blaze);
      let gr = ee.createRadialGradient(tx, ty, 0, tx, ty, R0);
      gr.addColorStop(0, `rgba(255,252,235,${.95 * blaze})`); gr.addColorStop(.3, `rgba(255,226,150,${.5 * blaze})`); gr.addColorStop(1, 'rgba(255,190,90,0)');
      ee.fillStyle = gr; ee.fillRect(tx - R0, ty - R0, R0 * 2, R0 * 2);
      const [gx, gy] = pt.guard, lg = ee.createLinearGradient(gx, gy, tx, ty);
      lg.addColorStop(0, 'rgba(255,220,140,0)'); lg.addColorStop(.5, `rgba(255,236,180,${.35 * blaze})`); lg.addColorStop(1, `rgba(255,250,230,${.8 * blaze})`);
      ee.strokeStyle = lg; ee.lineCap = 'round'; ee.lineWidth = 60 * glk; ee.beginPath(); ee.moveTo(gx, gy); ee.lineTo(tx, ty); ee.stroke();
      if (o.gem === 'crimson') {   // the cabochon's small crimson glow (protected colour)
        const r = 46 * glk, cg = ee.createRadialGradient(gx, gy, 0, gx, gy, r);
        cg.addColorStop(0, rgba(CRIMSON.core, .9)); cg.addColorStop(.18, rgba(CRIMSON.glow, .55)); cg.addColorStop(1, rgba(CRIMSON.deep, 0));
        ee.fillStyle = cg; ee.fillRect(gx - r, gy - r, r * 2, r * 2);
      }
      if (glint) {   // the travelling glint: a four-point star
        const L = 90 * glk * (1 + .15 * Math.sin(t * 20));
        ee.strokeStyle = 'rgba(255,253,240,.95)';
        for (const [a, l, w] of [[0, L, 3], [Math.PI / 2, L * 1.3, 3], [Math.PI / 4, L * .4, 2], [-Math.PI / 4, L * .4, 2]]) for (const sg of [1, -1]) {
          ee.lineWidth = w; ee.beginPath(); ee.moveTo(glint[0], glint[1]); ee.lineTo(glint[0] + Math.cos(a) * l * sg, glint[1] + Math.sin(a) * l * sg); ee.stroke();
        }
      }
      ee.restore();
    };
    if (e && o.glow !== false) glow(e);
    return { pt, glow };
  } finally { WARP = prevW; }
}
