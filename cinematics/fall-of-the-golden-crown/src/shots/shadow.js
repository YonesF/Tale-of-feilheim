// T07 The Shadow (28.6–33.6): King Aldric's bust in 3/4 against the open court's sky and ivory pillars, in the warm gold
// of the anthem. The sun behind him sinks and the light dims, golden → dusk (29.4–31.4: the same held cel drawn in both
// colour models and cross-faded, the painted plates likewise), then a hard shadow band slides down over his face
// (shadowBand 0 → .7, on ones) while the camera pushes in slowly; the crown's jewel is a gem catching the low sun (a
// small glow) and the band darkens it with the rest of the crown. At T.eyeCut (32.1) a hard cut to the extreme close-up
// of his eye, in the shadow; at T.glint (32.4) a crimson glint flares at the rim of the pupil (0 → 1, then it passes
// like a reflection, settling at .35) and the iris's faint crimson tint rises only a little (.15 → .3): the corruption
// is glimpsed, not exposed. Restrained: a noble, composed face; the dread comes from the light and the stillness.
// Cycle: hair, beard and brow locks stir on twos. Multiplane: the plate pushes less than the bust.
import { W, H, canvas, vgrad, airbrush, rgba, mix, rng, cel } from '../cel.js';
import { PAL, RIM, CRIMSON } from '../pal.js';
import { T, seg, smooth, easeOut, clamp, q12 } from '../story.js';
import { asset } from '../assets.js';
import { godRays } from '../fx.js';
import { aldricBust, aldricEye, BUST, EYE } from '../kit/aldric.js';

const DIM = [30.0, 31.6];          // golden → dusk (1.4 s of the warm, composed king first)
const BAND = [30.75, 32.02];       // the shadow band slides down to .7
const PUSH = [28.6, 32.1];         // the push on the bust (camera on ones)
const FOCUS = [850, 474];          // the near eye holds this screen point through the push
const HZ = 724;                    // the horizon of the land far below
const SUN0 = [585, 300], SUN1 = [548, 452];
const SHADOW = 'rgba(34,16,58,.56)';
const lerp = (a, b, u) => a + (b - a) * u;
const cosEase = u => (1 - Math.cos(Math.PI * clamp(u))) / 2;

// ———————————————— the painted plates: golden and dusk, one composition ————————————————
const KEYS = {
  golden: {
    sky: [[0, '#3a67b0'], [.3, '#79a2d4'], [.52, '#cfc8b8'], [.66, '#f4d498'], [.8, '#f8c584'], [1, '#e9b48a']],
    cloud: { top: '#fcefdc', base: '#c4b0c8', s: '#a08fb6', h: '#fffbea', halo: '#fff0d0', glow: '#ffe0a0' }, haze: ['#f6d29c', '#c9adba'], hill: ['#bba6c2', '#9f8db2'],
    stone: { rim: '#fff4cf', s: '#a597ad', core: '#8b7e9c', f: '#e8dbc8', h: '#fff8ea', joint: '#7a6c88' },
    gold: { f: '#d4a046', s: '#855a24', h: '#ffefb2', d: '#5a3a16' }, floor: ['#d8c4a6', '#a6928c'], em: { rim: '#ffe0a0', a: 1 },
  },
  dusk: {
    sky: [[0, '#2a2350'], [.28, '#503869'], [.5, '#9c4c6c'], [.66, '#d8785e'], [.8, '#f0a062'], [1, '#c8786a']],
    cloud: { top: '#8e6286', base: '#c4707a', s: '#4a3264', h: '#ffbc84', halo: '#ff9a70', glow: '#ff9060' }, haze: ['#e8946a', '#6e4c72'], hill: ['#674a78', '#4a3664'],
    stone: { rim: '#ffaa74', s: '#64507a', core: '#4e3e68', f: '#b8929a', h: '#eab8a0', joint: '#45345e' },
    gold: { f: '#ac7038', s: '#55301f', h: '#ffb874', d: '#35191a' }, floor: ['#9c7682', '#5e4868'], em: { rim: '#ff9060', a: .55 },
  },
};
// [cx, cy, w, h, seed]
const CLOUDS = [[260, 150, 620, 92, 3], [1500, 96, 760, 104, 5], [1240, 330, 520, 64, 7], [180, 470, 460, 58, 9], [1660, 520, 560, 70, 11],
  [820, 620, 900, 54, 13], [360, 640, 520, 40, 15]];

// a cloud bank: the upper envelope of a few squashed half-discs over a gently bulging base, as one outline
function cloudPts(cx, cy, w, h, seed) {
  const R = rng(seed), n = 4 + Math.floor(R() * 4), B = [], pts = [];
  for (let i = 0; i < n; i++) { const u = (i + .5) / n; B.push([cx - w / 2 + u * w + (R() - .5) * w / n * .5, w / n * (.62 + R() * .45), .45 + .55 * Math.sin(Math.PI * u) * (.8 + R() * .3)]); }
  for (let j = 0; j <= 56; j++) {
    const x = cx - w / 2 + j / 56 * w; let y = cy;
    for (const [bx, br, hk] of B) { const dx = x - bx; if (Math.abs(dx) < br) y = Math.min(y, cy - Math.sqrt(br * br - dx * dx) / br * h * hk); }
    pts.push([x, y]);
  }
  for (let j = 12; j >= 0; j--) { const u = j / 12; pts.push([cx - w / 2 + u * w, cy + h * Math.sin(u * Math.PI) * (.1 + .16 * Math.abs(Math.sin(u * Math.PI * 3 + seed * .7))), j === 0 || j === 12 ? 1 : 0]); }
  return pts;
}
// a painted cloud: a soft halo on the sun's side, a body shaded top to base, a hard shadow away from the sun and a hard
// rim toward it; the rim also on the glow canvas
function paintCloud(g, e, cx, cy, w, h, seed, sun, C, ea) {
  const pts = cloudPts(cx, cy, w, h, seed), dx = sun[0] - cx, dy = sun[1] - cy, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
  airbrush(g, cx + ux * w * .12, cy - h * .3 + uy * h * .3, w * .62, h * 1.25, C.halo, .2);
  const gr = g.createLinearGradient(0, cy - h, 0, cy + h * .15); gr.addColorStop(0, C.top); gr.addColorStop(1, C.base);
  cel(g, pts, { f: gr, s: C.s, so: [ux * h * .2, uy * h * .2], h: C.h, ho: [-ux * h * .1, -uy * h * .1] });
  if (e) { e.save(); e.globalAlpha = ea; cel(e, pts, { h: C.glow, ho: [-ux * h * .1, -uy * h * .1] }); e.restore(); }
}
// a fluted column (background art: no outlines): a cylinder ramp lit from the right with the sun's rim on the left,
// an astragal, a gilded bell capital with two tiers of leaves and corner volutes, the abacus, and the architrave above
function column(g, cx, r, yCap, K, archX0, archX1) {
  const S = K.stone, G = K.gold, top = yCap + 14;
  const gr = g.createLinearGradient(cx - r, 0, cx + r, 0);
  [[0, S.rim], [.05, S.s], [.4, S.core], [.62, S.s], [.74, S.f], [.92, S.h], [1, S.f]].forEach(([o, c]) => gr.addColorStop(o, c));
  g.fillStyle = gr; g.fillRect(cx - r, top, 2 * r, H - top);
  for (let k = -5; k <= 5; k++) {   // flutes: a shade line and a lit line beside it
    const x = cx + r * Math.sin(k * Math.PI / 12);
    g.fillStyle = rgba(S.joint, .32); g.fillRect(x - r * .025, top, r * .05, H - top);
    g.fillStyle = rgba(S.h, k > 0 ? .4 : .12); g.fillRect(x + r * .03, top, r * .03, H - top);
  }
  const cyl = (y0, y1, rr, c0, c1, c2) => { const q = g.createLinearGradient(cx - rr, 0, cx + rr, 0); q.addColorStop(0, c0); q.addColorStop(.55, c1); q.addColorStop(.85, c2); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(cx - rr, y0, 2 * rr, y1 - y0); };
  cyl(yCap - 2, yCap + 16, r * 1.04, G.s, G.f, G.h);                                   // the astragal
  // the bell: widening upward in a gold ramp; two tiers of acanthus leaves curling out at their tips, lit on the right
  const bh = r * 1.02, b0 = yCap, b1 = yCap - bh, L = cx - r * 1.45, Rr = cx + r * 1.45, at = x => clamp((x - L) / (Rr - L));
  const bell = g.createLinearGradient(L, 0, Rr, 0); bell.addColorStop(0, G.d); bell.addColorStop(.5, G.s); bell.addColorStop(.86, G.f); bell.addColorStop(1, G.s);
  g.fillStyle = bell; g.beginPath(); g.moveTo(cx - r, b0); g.lineTo(cx + r, b0); g.lineTo(cx + r * 1.42, b1); g.lineTo(cx - r * 1.42, b1); g.closePath(); g.fill();
  for (const [n, hk, y0, wk, ph] of [[6, .98, b0 - bh * .28, 1.22, 0], [7, .6, b0, 1.0, .5]]) {
    for (let i = 0; i < n; i++) {
      const u = ph ? (i + .5) / n - .5 : i / (n - 1) - .5, x = cx + u * 2 * r * wk, yt = b0 - bh * hk, lw2 = r * 1.9 / n, side = Math.sign(x - cx) || 1;
      const tipx = x + side * lw2 * .55, tipy = yt + bh * .06, k = at(x), col = mix(G.s, G.h, Math.pow(k, 1.6)), dk = mix(G.d, G.s, k);
      g.fillStyle = col; g.beginPath(); g.moveTo(x - lw2 * .55, y0);
      g.bezierCurveTo(x - lw2 * .7, y0 - bh * .35, x - lw2 * .3, yt, x, yt - bh * .04); g.quadraticCurveTo(tipx, yt - bh * .06, tipx, tipy);
      g.bezierCurveTo(x + lw2 * .45, yt + bh * .2, x + lw2 * .6, y0 - bh * .3, x + lw2 * .55, y0); g.closePath(); g.fill();
      g.strokeStyle = rgba(dk, .8); g.lineWidth = Math.max(1.2, r * .025); g.stroke();
      g.beginPath(); g.moveTo(x, y0 - 2); g.quadraticCurveTo(x - lw2 * .05, yt + bh * .3, x, yt + bh * .06); g.stroke();
      if (k > .55) { g.fillStyle = rgba(G.h, .9); g.beginPath(); g.moveTo(x + lw2 * .12, y0 - 3); g.quadraticCurveTo(x + lw2 * .34, yt + bh * .3, x + lw2 * .06, yt + bh * .05); g.quadraticCurveTo(x + lw2 * .2, yt + bh * .32, x + lw2 * .02, y0 - 3); g.fill(); }
    }
  }
  for (const d of [-1, 1]) {   // the volutes: a coiled scroll at each corner
    const vx = cx + d * r * 1.32, vy = b1 + r * .2, rr = r * .2;
    g.fillStyle = d > 0 ? G.f : G.s; g.beginPath(); g.arc(vx, vy, rr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = d > 0 ? G.h : mix(G.s, G.f, .5); g.lineWidth = Math.max(1.5, r * .035); g.beginPath();
    for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 3.2, q = rr * (1 - k / 46); g.lineTo(vx + Math.cos(a) * q * d, vy + Math.sin(a) * q); }
    g.stroke();
  }
  cyl(b1 - r * .22, b1, r * 1.62, S.s, S.f, S.h);                                       // the abacus
  g.fillStyle = rgba(S.h, .9); g.fillRect(cx - r * 1.62, b1 - r * .22, r * 3.24, 3);
  // the architrave: ivory fascias, a gilded frieze, the cornice's shadow line
  const a1 = b1 - r * .22;
  g.fillStyle = S.f; g.fillRect(archX0, 0, archX1 - archX0, a1);
  g.fillStyle = S.s; g.fillRect(archX0, a1 - 12, archX1 - archX0, 12);
  g.fillStyle = G.f; g.fillRect(archX0, a1 * .25, archX1 - archX0, a1 * .42);
  g.fillStyle = G.h; g.fillRect(archX0, a1 * .67 - 4, archX1 - archX0, 4);
  g.fillStyle = G.s; g.fillRect(archX0, a1 * .25, archX1 - archX0, 5);
}
function plate(stage) {
  return asset('shadow:' + stage, () => {
    const K = KEYS[stage], S = K.stone;
    const [bc, bg] = canvas(W, H); vgrad(bg, 0, 0, W, HZ + 40, K.sky);
    const [mc, mg] = canvas(W, H), [sc, sg] = canvas(W, H), [ec, eg] = canvas(W, H);
    // the clouds, lit from the sun's side
    for (const [cx, cy, w, h, seed] of CLOUDS) {
      paintCloud(mg, eg, cx, cy, w, h, seed, stage === 'golden' ? SUN0 : SUN1, K.cloud, .5 * K.em.a);
    }
    // the land far below: haze and two ranges
    vgrad(sg, 0, HZ, W, 120, [[0, K.haze[0]], [1, K.haze[1]]]);
    const R = rng(21);
    for (const [y0, amp, col, a] of [[HZ + 8, 26, K.hill[0], .7], [HZ + 44, 30, K.hill[1], .9]]) {
      sg.fillStyle = rgba(col, a); sg.beginPath(); sg.moveTo(0, H);
      for (let x = 0; x <= W; x += 40) sg.lineTo(x, y0 - Math.abs(Math.sin(x * .004 + y0) * amp) - R() * amp * .3);
      sg.lineTo(W, H); sg.closePath(); sg.fill();
    }
    // the balustrade behind him: rail, balusters lit from the right, plinth; the court floor below it
    sg.fillStyle = S.s; sg.fillRect(0, 888, W, 24);
    for (let x = 14; x < W; x += 42) {
      cel(sg, [[x - 9, 838, 1], [x + 9, 838, 1], [x + 6, 848], [x + 14, 868], [x + 9, 884], [x + 11, 890, 1], [x - 11, 890, 1], [x - 9, 884], [x - 14, 868], [x - 6, 848]],
        { f: S.f, s: S.s, so: [6, -2] });
    }
    sg.fillStyle = S.f; sg.fillRect(0, 814, W, 26); sg.fillStyle = S.h; sg.fillRect(0, 814, W, 4); sg.fillStyle = rgba(S.joint, .6); sg.fillRect(0, 838, W, 4);
    vgrad(sg, 0, 912, W, H - 912, [[0, K.floor[0]], [1, K.floor[1]]]);
    // the pillars: one near on the left, two on the right, the architraves running off the frame
    column(sg, 168, 80, 188, K, 0, 392);
    column(sg, 1598, 76, 150, K, 1420, W);
    column(sg, 1880, 64, 136, K, 1420, W);
    mg.drawImage(sc, 0, 0);
    eg.save(); eg.filter = 'brightness(0)'; eg.drawImage(sc, 0, 0); eg.restore();
    const [oc, og] = canvas(W, H); og.filter = 'brightness(0)'; og.drawImage(sc, 0, 0);
    // the horizon's own glow above the land
    eg.save(); eg.globalCompositeOperation = 'destination-over';
    const hz = eg.createLinearGradient(0, HZ - 170, 0, HZ + 10); hz.addColorStop(0, rgba(K.em.rim, 0)); hz.addColorStop(1, rgba(K.em.rim, .28 * K.em.a));
    eg.fillStyle = hz; eg.fillRect(0, HZ - 170, W, 180); eg.restore();
    return { back: bc, mid: mc, e: ec, occ: oc };
  });
}

// the sun behind him: sinking and reddening as the light dims (d 0 → 1)
function sunGlow(g, e, d) {
  const x = lerp(SUN0[0], SUN1[0], d), y = lerp(SUN0[1], SUN1[1], d), a = 1 - .5 * d;
  airbrush(g, x, y, 420, 350, mix('#ffe6b0', '#ff8a5a', d), .42 * a);
  airbrush(g, x, y, 132, 124, mix('#fffbea', '#ffc896', d), .92 * a);
  airbrush(e, x, y, 340, 300, mix('#ffc070', '#ff6a40', d), .6 * a);
  airbrush(e, x, y, 112, 104, mix('#fff2d0', '#ffa070', d), .95 * a);
  return [x, y];
}
function layer(g, img, k, a = 1) {
  if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.translate(FOCUS[0], FOCUS[1]); g.scale(k, k); g.translate(-FOCUS[0], -FOCUS[1]); g.drawImage(img, 0, 0); g.restore();
}

const [TC, TG] = canvas(W, H);   // scratch: the dusk bust before it is faded over the golden one
function bustShot(S) {
  const { g, e, t } = S;
  const d = smooth(seg(t, ...DIM)), p = cosEase(seg(t, ...PUSH));
  const sb = .7 * cosEase(seg(t, ...BAND));
  const kP = 1 + .028 * p, s = .8 + .1 * p;                        // the plate pushes less than the bust
  const G = plate('golden'), D = plate('dusk');
  layer(g, G.back, kP); layer(g, D.back, kP, d);
  g.save(); e.save();
  for (const c of [g, e]) { c.translate(FOCUS[0], FOCUS[1]); c.scale(kP, kP); c.translate(-FOCUS[0], -FOCUS[1]); }
  const [sx, sy] = sunGlow(g, e, d);
  g.restore(); e.restore();
  layer(g, G.mid, kP); layer(g, D.mid, kP, d);
  layer(e, G.e, kP, 1 - d); layer(e, D.e, kP, d);
  if (d > 0 && d < 1) layer(e, G.occ, kP);          // mid-fade the two half occluders would let the sun's glow through
  // god rays from the sun behind his head, fading as the light dims
  if (d < 1) godRays(g, e, FOCUS[0] + (sx - FOCUS[0]) * kP, FOCUS[1] + (sy - FOCUS[1]) * kP,
    { n: 9, dir: .55, spread: 2.6, len: 1500, w0: 26, w1: 120, col: '#fff0c4', a: .13 * (1 - d), ea: .4, t, seed: 17 });
  // the held cel, lit golden then dusk; the shadow band slides over both
  const x = FOCUS[0] - s * BUST.eyeNear[0], y = FOCUS[1] - s * BUST.eyeNear[1], wind = q12(t);
  const o = { x, y, s, expr: 'benevolent', wind, windAmp: .8, shadowBand: sb, shadowCol: SHADOW, crimson: .15 + .07 * cosEase(seg(t, ...BAND)),
    jewelGlow: .2, jewelUnderBand: true };
  if (d < 1) aldricBust(g, e, PAL.golden, { ...o, rim: { c: RIM.golden, d: [3, 2] } });
  if (d > 0) {
    if (d >= 1) aldricBust(g, e, PAL.dusk, { ...o, rim: { c: RIM.dusk, d: [3, 1] } });
    else {
      TG.setTransform(1, 0, 0, 1, 0, 0); TG.clearRect(0, 0, W, H);
      aldricBust(TG, null, PAL.dusk, { ...o, rim: { c: RIM.dusk, d: [3, 1] } });
      g.save(); g.globalAlpha = d; g.drawImage(TC, 0, 0); g.restore();
    }
  }
  return { haloTint: [lerp(1, .92, d), lerp(.6, .4, d), lerp(.25, .42, d)], bloom: .85 - .1 * d, tint: [1, lerp(.99, .96, d), lerp(.97, 1.0, d)],
    shadowTint: [.12, .07, .17 + .03 * d], vig: .32 + .08 * d };
}

// the glint: up on ones over three frames, then passing like a reflection, settling to .35
function glintAt(t) {
  const u = t - T.glint;
  if (u < 0) return 0;
  if (u < .125) return easeOut(u / .125);
  return 1 - .65 * smooth(clamp((u - .125) / .6));
}
function eyeShot(S) {
  const { g, e, t } = S;
  const s = 1 + .045 * smooth(seg(t, T.eyeCut, S.t1));          // a creeping push on the iris
  const IX = 1000, IY = 468;
  const gl = glintAt(t);
  const R = aldricEye(g, e, PAL.dusk, { x: IX - EYE.iris[0] * s, y: IY - EYE.iris[1] * s, s, glint: gl, crimson: .15 + .15 * smooth(seg(t, T.glint, T.glint + .9)),
    wind: q12(t), windAmp: .7, shadowBand: .68, shadowCol: SHADOW });
  // a little more bloom round the star, kept small and in the deep crimson (the kit's own glow carries the flare)
  if (gl > 0) { airbrush(e, R.glint[0], R.glint[1], 70 * gl, 64 * gl, CRIMSON.deep, .25 * gl * gl); airbrush(e, R.glint[0], R.glint[1], 22 * gl, 22 * gl, CRIMSON.f, .45 * gl); }
  return { haloTint: [1, .18, .22], bloom: .9, tint: [1, .95, 1.0], shadowTint: [.1, .04, .14], vig: .46, sat: .98 };
}

export default function shadow(S) {
  return S.t >= T.eyeCut ? eyeShot(S) : bustShot(S);
}
