// T11 The One Who Stood (46.6–52.6): the open throne court of T06 at torch night under a crimson-violet sky, high and
// wide from behind: rows of knights kneel on both sides of the carpet; at the end of the carpet, the throne in shadow
// and two crimson points, the king's eyes; the braziers burn low and red, the nearest pair lowest. One figure stands in
// the aisle: the captain, from behind, the lantern at his hip the one warm, golden light. Move: a slow crane up and
// back, still through the silence, then easing in and out (47.6–52.2) to past CAMS.stood: further back, higher and
// wider, so the ranks turned on him fill the frame, ending below the architraves (their soffits frame the top, the
// court open to the sky between them). Cycles: braziers and banners on twos, capes, embers and fog. Action: at T.rise
// the knights rise and turn to him (2 drawings on threes, a wave running out from him, the nearest on the beat), their
// visors glinting crimson. One heartbeat (T.heart1), lub-dub, pulses the lantern.
//
// The court is kit/court.js's own (drawCourt, state 'night'): the same colonnades, face-on banners, braziers, carpet,
// stairs, dais and throne T06 shows by day, so the place reads as the one the audience has seen. This tableau brings
// its own fires (drawCourt's fire option: low red flames, not the lantern's gold), its own light pools (pools: false),
// the king in darkness on the throne's seat (figures), and the knights and the captain, placed in depth among the
// colonnades, banners and braziers (depth). The knights are knight() drawings rendered once into sprites (colour +
// where the visor is); the captain is drawn live.
import { W, H, TAU, canvas, rgba, rng, hash, hex, airbrush } from '../cel.js';
import { BASE, AMBER, CRIMSON } from '../pal.js';
import { T, q12, seg, smooth, clamp } from '../story.js';
import { asset } from '../assets.js';
import { celLayer } from '../layer.js';
import { particles, fogBand } from '../fx.js';
import { knight } from '../kit/knight.js';
import { COURT, CAMS, courtCam, lerpCam, drawCourt, throneSeat, preloadCourt } from '../kit/court.js';

const T0 = 46.6;
// ——— the camera: from a little closer and lower (the captain's feet near y 820, the throne's sunburst in frame), still
// through the silence, easing in and out to further back, higher and wider, and staying below the architraves ———
const CAM0 = { z: -3, y: 6.2, zoom: 1.15, hy: 250 };
const CAM1 = { z: CAMS.stood.z - 1, y: 9.8, zoom: CAMS.stood.zoom - .1, hy: CAMS.stood.hy - 50 };   // COURT.arch[0] = 10.5
const camAt = t => courtCam(lerpCam(CAM0, CAM1, smooth(seg(t, 47.6, 52.2))));
const pj = (c, X, Y, Z) => { const k = c.F / Math.max(.05, Z - c.z); return [W / 2 + (X - c.x) * k, c.hy - (Y - c.y) * k, k]; };

// ——— a local colour model for the night court: dark plum-violet bodies, lines kept coloured ———
const mulc = (c, m) => '#' + hex(c).map((v, i) => Math.max(0, Math.min(255, Math.round(v * m[i]))).toString(16).padStart(2, '0')).join('');
function nightPal(lit, shade, line) {
  const out = {};
  for (const [k, v] of Object.entries(BASE)) { out[k] = {}; for (const [kk, c] of Object.entries(v)) out[k][kk] = mulc(c, kk === 's' ? shade : kk === 'l' ? line : lit); }
  out.name = 'courtNight'; return out;
}
const PK = nightPal([.36, .27, .4], [.15, .1, .22], [.4, .22, .4]);     // the kneeling knights
const PC = nightPal([.5, .4, .56], [.2, .14, .28], [.5, .3, .5]);      // the captain (his own light does the rest)

// ——— the fires: low and red, deep red-orange, not the lantern's gold; 4 drawings cycled on twos. drawCourt calls fire()
// for its braziers and the newels' fires in place of its own bright night flames ———
function flame(g, e, x, y, s, d, a = 1, ea = .24) {
  const R = rng(900 + d * 13), tongues = 5;
  g.save(); g.globalAlpha = a;
  for (const [col, k] of [['#7a1812', 1], ['#c03a1c', .68], ['#e8683a', .34]]) {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i < tongues; i++) {
      const u = (i + .5) / tongues - .5, hgt = (.55 + R() * .55) * (1 - Math.abs(u) * 1.1) * k, lean = (R() - .5) * .25;
      const bx = x + u * .8 * s * k, w = .14 * s * k;
      g.moveTo(bx - w, y); g.quadraticCurveTo(bx - w * .6 + lean * s, y - hgt * s * .6, bx + lean * s * 1.4, y - hgt * s); g.quadraticCurveTo(bx + w * .6 + lean * s, y - hgt * s * .5, bx + w, y);
    }
    g.fill();
  }
  g.restore();
  if (e) {
    const r = 1.3 * s, gr = e.createRadialGradient(x, y - .25 * s, 0, x, y - .25 * s, r);
    gr.addColorStop(0, rgba('#ff6a30', ea * a)); gr.addColorStop(.4, rgba('#b8301e', ea * .375 * a)); gr.addColorStop(1, 'rgba(120,20,20,0)');
    e.fillStyle = gr; e.fillRect(x - r, y - .25 * s - r, r * 2, r * 2);
  }
}
const NEAR = 12;   // the aisle braziers nearer than this burn lowest (the pair the crane ends over); the dais pair as ever
function fire(g, e, x, y, k, t, seed, w) {
  const d = (Math.floor(t * 12 + 1e-6) + seed) % 4;
  if (w.kind === 'newel') flame(g, e, x, y, .42 * k, d, .7);
  else if (w.Y === 0 && w.Z < NEAR) flame(g, e, x, y, .25 * k, d, .45, .1);
  else flame(g, e, x, y, .42 * k, d, .85);
}
// a soft ellipse lying on the floor (light pools, contact shadows), composited with op
function pool(g, c, X, Y, Z, r, col, a, op = 'lighter') {
  const [x, y, k] = pj(c, X, Y, Z), rx = r * k, ry = rx * clamp((c.y - Y) / (Z - c.z), .05, 1);
  g.save(); g.globalCompositeOperation = op; airbrush(g, x, y, rx, ry, col, a); g.restore();
}
// the light on the floor: dim red pools and reflections under the braziers (the nearest at half), the lantern's warm pool
function floorLights(g, c, beat) {
  const L = COURT, zn = c.z + 1.2;
  for (const s of [-1, 1]) for (const Z of L.aisleBraz.z) if (Z > zn + 1.5) pool(g, c, s * L.aisleBraz.x, 0, Z, 2.4, '#8a2a1a', Z < NEAR ? .08 : .16);
  for (const s of [-1, 1]) pool(g, c, s * L.daisBraz.x, L.dais.y, L.daisBraz.z, 2.2, '#9a341a', .2);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const s of [-1, 1]) for (const Z of L.aisleBraz.z) {
    if (Z < zn + 1.5) continue;
    const [x, y0, k] = pj(c, s * L.aisleBraz.x, 0, Z);
    airbrush(g, x, y0 + .55 * k, .2 * k, .7 * k, '#c8462a', Z < NEAR ? .1 : .2);
  }
  g.restore();
  // the lantern's pool of light on the floor: the one warm, golden light
  pool(g, c, CAPT.X + .25, 0, CAPT.Z, 3.4 + .6 * beat, AMBER.glow, .32 + .14 * beat);
  pool(g, c, CAPT.X + .25, 0, CAPT.Z, 1.6, AMBER.core, .16 + .1 * beat);
}

// ——— the king in darkness on the throne's seat: a seated silhouette, the crown's points edged by the fires (local
// metres on the throne's plane: x across, y up from the platform top); returns where the eyes are ———
function kingDark(g, c) {
  const S = throneSeat(c), k = S.ppm, st = COURT.seatY - (COURT.dais.y + COURT.plat.y), X = x => S.x + x * k, Y = y => S.feetY - y * k;
  g.fillStyle = '#07040b'; g.beginPath();
  g.moveTo(X(-.62), Y(-.02)); g.lineTo(X(-.5), Y(st + .1)); g.lineTo(X(-.34), Y(st + .62)); g.lineTo(X(-.28), Y(st + .74)); g.lineTo(X(-.12), Y(st + .8));
  g.lineTo(X(-.13), Y(st + .98)); g.lineTo(X(.13), Y(st + .98)); g.lineTo(X(.12), Y(st + .8)); g.lineTo(X(.28), Y(st + .74)); g.lineTo(X(.34), Y(st + .62)); g.lineTo(X(.5), Y(st + .1)); g.lineTo(X(.62), Y(-.02)); g.closePath(); g.fill();
  // the crown: tall sun-ray points
  g.beginPath(); g.moveTo(X(-.14), Y(st + .97));
  for (let i = 0; i <= 6; i++) { const u = i / 6, x = -.14 + u * .28, hgt = i % 2 ? .2 : .32 - Math.abs(u - .5) * .16; g.lineTo(X(x), Y(st + .97 + hgt)); if (i < 6) g.lineTo(X(x + .023), Y(st + 1.02)); }
  g.lineTo(X(.14), Y(st + .97)); g.closePath(); g.fill();
  const lw = Math.max(.6, k / 35);
  g.strokeStyle = '#3a1622'; g.lineWidth = lw; g.stroke();
  g.strokeStyle = rgba('#c85a3a', .55); g.lineWidth = lw * .75;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * .34), Y(st + .62)); g.lineTo(X(s * .5), Y(st + .1)); g.stroke(); }
  return { x: S.x, y: Y(st + .86), k };
}

// ——— the knights: drawn once into sprites (colour + where the visor is, and a black copy that hides the glow behind
// them), placed per frame by projection ———
const KS = .2;          // sprite px per knight unit (1000 units = a standing knight's height)
function knightSprite(pose, k, flip, ph) {
  const w = 280, hh = 250, ox = 140, oy = 236, [c, g] = canvas(w, hh);
  g.translate(ox, oy); g.scale(KS, KS);
  const r = knight(g, null, PK, { view: 'back', pose, k, flip, cape: ph, wind: .15, corrupt: pose === 'rise' ? 1 : 0, light: [0, -1], rim: { c: '#b85a3e', d: [flip ? 2 : -2, -1] }, ova: true, glow: false });
  const v = r.pt.visor ? [r.pt.visor[0] - ox, r.pt.visor[1] - oy] : null;
  const [oc, og] = canvas(w, hh); og.drawImage(c, 0, 0); og.globalCompositeOperation = 'source-in'; og.fillStyle = '#000'; og.fillRect(0, 0, w, hh);
  return { c, occ: oc, ox, oy, v };
}
const sprites = () => asset('stood:knights', () => {
  const out = {};
  for (const flip of [false, true]) for (const ph of [0, 1]) {
    const f = flip ? 1 : 0;
    out[`kneel${f}${ph}`] = knightSprite('kneel', 0, flip, ph * .5);
    out[`rise0${f}${ph}`] = knightSprite('rise', .25, flip, ph * .5);
    out[`rise1${f}${ph}`] = knightSprite('rise', .75, flip, ph * .5);
  }
  return out;
});
// the ranks: rows ahead of the captain on both sides of the carpet, and a few beside him (the ring)
const CAPT = { X: 0, Z: 9.5 };
const RANKS = (() => {
  const out = [];
  for (let row = 0; row < 8; row++) for (const side of [-1, 1]) for (let col = 0; col < 3; col++) {
    const i = out.length, Z = 11.2 + row * 1.7 + (hash(i * 3.1) - .5) * .16, X = side * (2.35 + col * 1.15 + (hash(i * 7.7) - .5) * .12);
    out.push({ X, Z, side, i });
  }
  for (const [X, Z] of [[-3.5, 8.6], [3.5, 8.8], [-4.65, 9.4], [4.65, 9.2]]) out.push({ X, Z, side: Math.sign(X), i: out.length });
  for (const q of out) {   // the rise runs out from the captain like a wave, on the 8 fps grid; the nearest rise on the beat
    const d = Math.hypot(q.X - CAPT.X, q.Z - CAPT.Z);
    q.tr = T.rise + Math.max(0, Math.floor(Math.max(0, d - 2.2) * .55 + hash(q.i * 1.37) * 1.6) - 1) / 8;
  }
  return out;
})();
// the heartbeat: lub (1 at T.heart1) dub (.7 a quarter second later), each dying over four frames
const pulse = dt => { const f = Math.floor(dt * 24 + 1e-6); return f < 0 ? 0 : [1, .6, .3, .1][f] ?? 0; };

export default function stood(S) {
  const { t, g, e } = S;
  const c = camAt(t), SP = sprites(), glints = [], cyc = Math.floor(t * 12 + 1e-6);
  const beat = pulse(t - T.heart1) + .7 * pulse(t - T.heart1 - .24);
  let cap = null, king = null;
  // the figures in depth among the colonnades, banners and braziers (far → near, drawCourt sorts them in)
  const depth = RANKS.map(q => [q.Z, () => {
    const [x, y, k] = pj(c, q.X, 0, q.Z), ks = k * 1.95 / 1000 / KS;
    if (q.Z > c.z + 2) pool(g, c, q.X, 0, q.Z, .55, '#000000', .45, 'source-over');   // the contact shadow
    const dr = t < q.tr ? 0 : t < q.tr + .125 ? 1 : 2, f = q.side > 0 ? 1 : 0, p2 = (cyc + q.i) % 4 < 2 ? 0 : 1;
    const sp = SP[(dr === 0 ? 'kneel' : dr === 1 ? 'rise0' : 'rise1') + f + p2], x0 = x - sp.ox * ks, y0 = y - sp.oy * ks, w = sp.c.width * ks, h = sp.c.height * ks;
    g.drawImage(sp.c, x0, y0, w, h); e.drawImage(sp.occ, x0, y0, w, h);
    if (dr > 0 && sp.v) glints.push({ x: x + sp.v[0] * ks, y: y + sp.v[1] * ks, s: ks, a: dr === 1 ? .55 : 1, fresh: t - q.tr - .125 });
  }]);
  depth.push([CAPT.Z, () => {
    pool(g, c, CAPT.X, 0, CAPT.Z, .5, '#000000', .5, 'source-over');
    celLayer(S, G => {
      const [x, y, k] = pj(c, CAPT.X, 0, CAPT.Z), s = k * 1.95 / 1000;   // screen px per knight unit
      G.save(); G.translate(x, y); G.scale(s, s);
      cap = knight(G, null, PC, { view: 'back', captain: true, cape: q12(t) * 1.2, wind: .2, light: [0, -1], rim: { c: '#9a86c8', d: [-2, -2] }, lantern: { t, lit: 1, swing: .05 }, ova: true, glow: false });
      G.restore();
      // the lantern lights what stands near it (a warm wash over the layer, only where the figure is)
      if (cap && cap.pt.lantern) {
        const [lx, ly] = cap.pt.lantern, r = 2.6 * k;
        G.save(); G.globalCompositeOperation = 'source-atop';
        const lg = G.createRadialGradient(lx, ly, 0, lx, ly, r);
        lg.addColorStop(0, rgba(AMBER.f, .42 + .15 * beat)); lg.addColorStop(.18, rgba(AMBER.glow, .2)); lg.addColorStop(1, rgba(AMBER.deep, 0));
        G.fillStyle = lg; G.fillRect(lx - r, ly - r, r * 2, r * 2); G.restore();
      }
    });
  }]);
  // fog lying in the far court, drifting (on ones), behind everything nearer than the foot of the stairs
  depth.push([26, () => {
    g.save(); g.globalCompositeOperation = 'screen'; g.beginPath(); g.rect(W * .2, 0, W * .6, H); g.clip();
    fogBand(g, pj(c, 0, 0, 26)[1], 70, '#3a1430', .28, t - T0, 10, 31);
    g.restore();
  }]);
  drawCourt(S, c, { state: 'night', t, dust: 0, pools: false, bannerHaze: .62, fire, depth, figures: () => { floorLights(g, c, beat); king = kingDark(g, c); } });
  if (cap) {   // the lantern's glow (with the heartbeat's pulse)
    cap.glow(e);
    if (beat && cap.pt.lantern) { const [lx, ly] = cap.pt.lantern; airbrush(e, lx, ly, 90, 90, AMBER.glow, .35 * Math.min(1, beat)); }
  }
  // the visor glints: crimson points as they turn (a brief flare when each one lands)
  e.save(); e.globalCompositeOperation = 'lighter';
  for (const q of glints) {
    const fresh = q.fresh >= 0 && q.fresh < .17, r = Math.max(10, 22 * q.s) * (fresh ? 1.4 : 1);
    const gr = e.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
    gr.addColorStop(0, rgba(CRIMSON.core, q.a)); gr.addColorStop(.22, rgba(CRIMSON.glow, .6 * q.a)); gr.addColorStop(1, rgba(CRIMSON.deep, 0));
    e.fillStyle = gr; e.fillRect(q.x - r, q.y - r, r * 2, r * 2);
    if (fresh) { e.strokeStyle = rgba(CRIMSON.core, .8); e.lineWidth = 1.6; e.beginPath(); e.moveTo(q.x - r * 1.3, q.y); e.lineTo(q.x + r * 1.3, q.y); e.stroke(); }
  }
  e.restore();
  // the king's eyes: two crimson points in the dark of the throne
  if (king) {
    const sep = Math.max(11, .22 * king.k), a = .75 + .25 * smooth(seg(t, T0, T0 + 1.5));
    for (const sx of [-1, 1]) {
      const x = king.x + sx * sep / 2, ey = king.y;
      g.fillStyle = CRIMSON.core; g.beginPath(); g.ellipse(x, ey, 2.6, 1.6, 0, 0, TAU); g.fill();
      const gr = e.createRadialGradient(x, ey, 0, x, ey, 15);
      gr.addColorStop(0, rgba(CRIMSON.core, a)); gr.addColorStop(.3, rgba(CRIMSON.glow, .5 * a)); gr.addColorStop(1, rgba(CRIMSON.deep, 0));
      e.fillStyle = gr; e.fillRect(x - 15, ey - 15, 30, 30);
    }
  }
  // embers rising from the braziers
  particles(g, e, 'ember', { n: 26, seed: 1146, t: t - T0, vx: 6, vy: -36, sway: 16, box: [0, 120, W, H * .8], size: [2, 4], col: '#ff9a5a', col2: '#c0402a', a: .6 });
  // the torch-night finish: crimson-violet halation, a cold tint, a little less saturation
  return { haloTint: [.8, .3, .42], sat: .92, tint: [.97, .96, 1.04], shadowTint: [.08, .04, .13] };
}

// built at load (as dawn, ages and awaken do), so the shot's first frame pays for nothing: the night court's plates and
// the knights' sprites
preloadCourt('night'); sprites();
