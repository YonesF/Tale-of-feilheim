// The kingdom of Aurelheim: its painted plates and their fate (world builder "aurelheim"; TREATMENT.md §6 T02, T03,
// T14, T16). Everything heavy is painted once into plates (asset cache) and per frame only slid, dissolved and relit.
//
// THE PANORAMA. World coordinates = screen px in ONE framing: the locked end of the dawn crane (T02), which T16
// returns to. During the crane every layer slides down by PANO.D[layer]·(1 − c), c = crane progress (0 = high in the
// clouds, 1 = the locked panorama), so far layers move least (multiplane). The light comes from the right at dawn
// (the sun breaks behind the far mountains at PANO.sun), from the left at dusk, from the moon at night.
//
// Colour stages (one land, two ages): 'golden' (dawn), 'day', 'dusk', 'night', 'fallen' (night with crimson growth).
// The city is painted intact per stage, then ruined ('ruin1' spires broken, 'ruin2' domes fallen, 'ruin3' walls
// broken), then buried under the swelling hill ('mound1'..'mound3'); Feilheim is a different, gothic silhouette
// painted separately and dissolved in on the same hill. The palace is never morphed into Feilheim.

import { canvas, W, H, TAU, path, poly, cel, line, rgba, mix, rng, hash, airbrush, vgrad } from '../cel.js';
import { asset } from '../assets.js';
import { godRays, flare } from '../fx.js';
import { banner } from './props.js';
import { PAL } from '../pal.js';
import { celLayer } from '../layer.js';
import { f12, q12, clamp, smooth } from '../story.js';

// ———————————————————————————————— helpers ————————————————————————————————
const lerp = (a, b, u) => a + (b - a) * u;
const norm3 = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const wrapX = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));
// A plate: a colour canvas (+ an optional emissive one) whose context is pre-translated so painters use world coords.
function plate(w, h, x0, y0, emissive = true) {
  const [c, g] = canvas(w, h); g.translate(-x0, -y0);
  let ec = null, e = null;
  if (emissive) { [ec, e] = canvas(w, h); e.translate(-x0, -y0); }
  return { c, g, ec, e, x0, y0, w, h };
}
// Cut the glow behind an opaque image: erase it, then back-fill the hole with black, so the glow canvas stays opaque.
// (The finish uploads the glow canvas un-premultiplied: a half-erased pixel holding a little glow added afterwards
// would come out at full strength, a faint airbrush blowing up into a hot spot.)
function cutGlow(e, img, x, y, w, h) {
  e.globalCompositeOperation = 'destination-out'; e.drawImage(img, x, y, w, h);
  const a = e.globalAlpha; e.globalAlpha = 1; e.globalCompositeOperation = 'destination-over'; e.fillStyle = '#000'; e.fillRect(x, y, w, h); e.globalAlpha = a;
}
// Draw a plate at its world place (+dx, dy). Its opaque pixels cut the glow behind it (no light bleeds through the
// land), then its own emissive is added.
export function drawPlate(S, P, dx = 0, dy = 0, a = 1, occlude = true) {
  if (!P || a <= 0) return;
  const x = P.x0 + dx, y = P.y0 + dy;
  S.g.save(); S.g.globalAlpha = a; S.g.drawImage(P.c, x, y); S.g.restore();
  S.e.save(); S.e.globalAlpha = a;
  if (occlude) cutGlow(S.e, P.c, x, y, P.w, P.h);
  if (P.ec) { S.e.globalCompositeOperation = 'lighter'; S.e.drawImage(P.ec, x, y); }
  S.e.restore();
}
function fillPts(g, pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fill(); }
function strokePts(g, pts, col, lw, closed = false) {
  g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (closed) g.closePath(); g.stroke();
}
function blob(g, x, y, rx, ry, col) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
// a lumpy round path (foliage, clouds, rubble)
function lumpy(x, y, r, R, n = 9, jit = .28, sy = 1) {
  const p = new Path2D();
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU, rr = r * (1 - jit / 2 + R() * jit);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * sy;
    if (i === 0) p.moveTo(px, py); else p.lineTo(px, py);
  }
  p.closePath(); return p;
}
// arched window, (x, y) = bottom centre
function archWin(g, x, y, w, h, col) {
  const r = w / 2; g.fillStyle = col; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r, y - h + r);
  g.arc(x, y - h + r, r, Math.PI, 0); g.lineTo(x + r, y); g.closePath(); g.fill();
}
const glowRect = (e, x, y, w, h, col, a) => { if (!e) return; e.fillStyle = rgba(col, a); e.fillRect(x, y, w, h); };

// ———————————————————————————————— colour keys ————————————————————————————————
// L: light vector (x right, y up, z toward the viewer). side: which screen side the light comes from.
export const KEY = {
  golden: {
    name: 'golden', L: norm3([.82, .42, -.08]), side: 1,
    sky: ['#1c2c68', '#3c56a0', '#9c7aa6', '#f0a47c', '#ffe6b2'],
    sun: { core: '#fffbe8', glow: '#ffd08a', halo: '#ff9e70' },
    cloud: { body: '#7c72ac', top: '#5c5c98', lit: '#ffc28e', rim: '#fff2cc', away: [-7, -12], glow: .2 },
    mtn: { far: '#a4a0d2', farBase: '#e6bdc6', near: '#7b74b0', nearBase: '#c99fb8', lit: '#f6c2a4', litNear: '#e8a690', snow: '#fff1e4', snowS: '#b9b4dc', rim: '#fff0c0', gully: '#8a84bc' },
    haze: '#f4cbb8',
    land: { b: ['#c4b0c8', '#ada4c2', '#97a0ae', '#80968a', '#728c76', '#67836c', '#5c7864'], lit: '#ecd488', forest: '#4a5c66', forestLit: '#a2ae7c', field: ['#a8b076', '#c2b682', '#92a66e', '#ccb47a', '#9eae7e'] },
    hill: { lit: '#c9c874', half: '#98a66e', shade: '#6c7c82', deep: '#4e5878' },
    wall: { lit: '#fff4de', half: '#f2dccb', shade: '#b8a9c9', deep: '#8f85ab', line: '#7a6178', hi: '#ffffff' },
    roof: { lit: '#98b6e2', half: '#7690c6', shade: '#4f5e96', line: '#323c6a' },
    rose: { lit: '#f2a48a', half: '#d8827a', shade: '#9c5c7a' },
    gold: { lit: '#ffd862', half: '#eeac48', shade: '#a86a38', hi: '#fff8d4', line: '#6e4426' },
    tree: { dark: '#3e5654', mid: '#6b8858', lit: '#cfd27c' },
    blossom: { dark: '#c88aa2', mid: '#f6c0ce', lit: '#fff2f2' },
    water: { far: '#b8a8d2', near: '#8480bc', deep: '#5c5a9c', glint: '#fff4cc', bank: '#4e5a64' },
    win: { dark: '#6c5c84', lit: '#ffd890', sun: '#fff4c8' },
    road: { lit: '#f0dcbc', shade: '#b8a6a8' },
  },
  day: null, dusk: null, night: null, fallen: null,
};
KEY.dusk = {
  ...KEY.golden, name: 'dusk', L: norm3([-.84, .34, -.06]), side: -1,
  sky: ['#1c1840', '#45306a', '#a04868', '#e67e5a', '#f8c070'],
  sun: { core: '#fff0d0', glow: '#ffa060', halo: '#ff6a50' },
  cloud: { body: '#6a4672', top: '#442e5c', lit: '#ff9a6c', rim: '#ffd4a0', away: [7, -12], glow: .32 },
  mtn: { far: '#6c5a8a', farBase: '#c47c80', near: '#4e3e6e', nearBase: '#9a6278', lit: '#f29a72', litNear: '#d4786a', snow: '#ffc8a8', snowS: '#7c5c8c', rim: '#ffc890', gully: '#4a3a66' },
  haze: '#e0907e',
  land: { b: ['#b87a84', '#9c6a7e', '#7e5c74', '#6a546a', '#5e4c62', '#56485e', '#4e4258'], lit: '#e8946a', forest: '#2e2a44', forestLit: '#b0705a', field: ['#8a5e5a', '#9a6a5c', '#7a5658', '#a8745c', '#86605e'] },
  hill: { lit: '#c88458', half: '#8a6466', shade: '#4e4064', deep: '#382e54' },
  wall: { lit: '#ffcc9c', half: '#dca290', shade: '#7c6292', deep: '#5a4878', line: '#4a3050', hi: '#ffe6c4' },
  roof: { lit: '#b07c98', half: '#806690', shade: '#3e3868', line: '#24203e' },
  rose: { lit: '#f07a64', half: '#c06068', shade: '#6e3c5e' },
  gold: { lit: '#ffb454', half: '#dc8440', shade: '#8a4a3c', hi: '#ffe4b0', line: '#4a2a1c' },
  tree: { dark: '#2a2440', mid: '#4e3c4e', lit: '#cc7c56' },
  blossom: { dark: '#8a5070', mid: '#e48c8c', lit: '#ffc8a8' },
  water: { far: '#e09078', near: '#b0607a', deep: '#5a3a64', glint: '#ffd8a0', bank: '#3a2a40' },
  win: { dark: '#4a3858', lit: '#ffc46a', sun: '#ffd8a0' },
  road: { lit: '#e0a888', shade: '#7a5a76' },
};
KEY.night = {
  ...KEY.golden, name: 'night', L: norm3([.55, .62, .3]), side: 1,
  sky: ['#060914', '#0c142c', '#18234a', '#2a3762', '#465482'],
  sun: { core: '#e8f0ff', glow: '#9fb4ff', halo: '#6070c0' },
  cloud: { body: '#262c4c', top: '#1a1f3a', lit: '#6a78ac', rim: '#c4d4ff', away: [-6, 7], glow: .12 },
  mtn: { far: '#2c3458', farBase: '#3e4874', near: '#1e2444', nearBase: '#2e3660', lit: '#5e6c9e', litNear: '#46527e', snow: '#a8b6de', snowS: '#4a5684', rim: '#c8d6ff', gully: '#1a2040' },
  haze: '#3c4670',
  land: { b: ['#34406a', '#2c375e', '#252f52', '#1f2848', '#1b2340', '#181f3a', '#161c34'], lit: '#4c5c86', forest: '#10162a', forestLit: '#3a4a70', field: ['#222c4a', '#283252', '#1e2844', '#2c3656', '#242e4c'] },
  hill: { lit: '#3e4c72', half: '#2c3656', shade: '#1c2340', deep: '#141a32' },
  wall: { lit: '#9aa6cc', half: '#6a7298', shade: '#3a3e64', deep: '#2a2c4e', line: '#1c1e3c', hi: '#c8d8ff' },
  roof: { lit: '#5a6a9c', half: '#3e4a7a', shade: '#232a50', line: '#141a34' },
  rose: { lit: '#6e5a86', half: '#4e4068', shade: '#2a2446' },
  gold: { lit: '#b8ae86', half: '#86806a', shade: '#46424e', hi: '#e2e8f4', line: '#24202c' },
  tree: { dark: '#10162a', mid: '#222c46', lit: '#4a5a82' },
  blossom: { dark: '#3a3456', mid: '#6a6488', lit: '#a8a8cc' },
  water: { far: '#46527e', near: '#36406c', deep: '#1e2448', glint: '#d8e4ff', bank: '#10142a' },
  win: { dark: '#242440', lit: '#ffb45c', sun: '#ffb45c' },
  road: { lit: '#5a6488', shade: '#2a3050' },
};
KEY.fallen = {
  ...KEY.night, name: 'fallen',
  land: { ...KEY.night.land, field: ['#2a2244', '#3a1e36', '#242a4a', '#3a2040', '#262446'] },
  crimson: { dark: '#2a0819', mid: '#56122c', lit: '#942b4a', glow: '#ff2e48' },
};
KEY.day = {
  ...KEY.golden, name: 'day', L: norm3([.3, .8, .3]), side: 1,
  sky: ['#2a5fb4', '#4a86d0', '#80b4e4', '#c4def0', '#eef2ea'],
  // noon cumulus painted as masses: sunlit tops, a cool body, a blue-grey belly, a white lit rim toward the high sun
  cloud: { body: '#c9d3e9', top: '#eef2fa', belly: '#97a5c8', lit: '#ffffff', rim: '#ffffff', away: [-5, 9], glow: .08 },
  // the land under a high white sun (T16's noon): a cool, clear haze, greener fields, white walls, the rose gone
  // from the shadows
  sun: { core: '#ffffff', glow: '#fff2d6', halo: '#ffe2b0' },
  mtn: { far: '#9aaed4', farBase: '#d2dcea', near: '#7488b8', nearBase: '#b0bed8', lit: '#f2f4fa', litNear: '#d6deec', snow: '#ffffff', snowS: '#b4c0e0', rim: '#ffffff', gully: '#7080b0' },
  haze: '#e2e8f2',
  land: { b: ['#b8c6d8', '#a2b8c4', '#8cac9e', '#7aa282', '#6e9872', '#628e68', '#5a8460'], lit: '#eaeaa4', forest: '#3c5a52', forestLit: '#a2bc7c', field: ['#aac476', '#c6c880', '#98b66c', '#d2c87e', '#a2bc7e'] },
  hill: { lit: '#cad884', half: '#9ab474', shade: '#6a848a', deep: '#4c5c7c' },
  wall: { lit: '#ffffff', half: '#f0eef4', shade: '#b4b6d0', deep: '#8a8eae', line: '#6c6a86', hi: '#ffffff' },
  roof: { lit: '#94bcf0', half: '#7098d4', shade: '#4c62a4', line: '#30406e' },
  water: { far: '#b0c8e8', near: '#86aadc', deep: '#5276b8', glint: '#ffffff', bank: '#4a5a64' },
  win: { dark: '#5e6688', lit: '#ffd890', sun: '#ffffff' },
};
// The sky of the time-lapse: a (0 golden dawn → 1 day → 2 dusk → 3 night) → five stops, zenith → horizon.
export const SKY_Y = [-460, -90, 250, 452, 552];
export function skyStops(a) {
  const ks = [KEY.golden, KEY.day, KEY.dusk, KEY.night];
  const i = Math.min(2, Math.floor(clamp(a, 0, 2.999))), u = clamp(a - i, 0, 1);
  return ks[i].sky.map((c, j) => mix(c, ks[i + 1].sky[j], u));
}

// ———————————————————————————————— the panorama's geometry ————————————————————————————————
export const PANO = {
  horizon: 552,                // the far plain's horizon (mountain feet), world y
  sun: [1392, 482],            // the dawn sun breaking behind the far mountains (centre)
  sunR: 34,
  hill: { cx: 792, crown: 576, footL: [150, 900], footR: [1440, 880] },
  palace: [790, 594, .48],     // base centre x, y and scale of the palace in the panorama
  // crane offsets (px at c = 0); the sky also carries the sun and the far clouds' band
  D: { sky: 200, sun: 200, cloudsFar: 380, mtn: 250, mid: 380, birds: 430, cloudsNear: 980, city: 940, ground: 1060, branches: 0 },
  river: [[1960, 586], [1830, 606], [1700, 634], [1590, 668], [1510, 712], [1468, 760], [1440, 800], [1360, 846], [1240, 884],
    [1100, 918], [960, 948], [800, 984], [640, 1030], [500, 1090], [400, 1170]],
};
export const craneDy = (layer, c) => PANO.D[layer] * (1 - c);

// ———————————————————————————————— primitive painters ————————————————————————————————
// three-tone pick from a lambert term (hard steps, as a background painter would block in light)
const tone = (C, l) => l > .42 ? C.lit : l > -.2 ? C.half : C.shade;

// A vertical cylinder (tower shaft, drum): x centre, yTop, yBot (bottom), half-width r; side = light side (+1 right).
function cylinder(g, x, y0, y1, r, C, side, o = {}) {
  const ey = r * (o.ell ?? .18);
  const body = new Path2D(); body.moveTo(x - r, y0); body.lineTo(x - r, y1); body.ellipse(x, y1, r, ey, 0, Math.PI, 0, true); body.lineTo(x + r, y0); body.closePath();
  g.fillStyle = C.lit; g.fill(body);
  g.save(); g.clip(body);
  const term = x - side * r * .18;                                // the hard terminator, a little past the axis
  g.fillStyle = C.shade; if (side > 0) g.fillRect(x - r - 1, y0 - 2, term - (x - r) + 1, y1 - y0 + ey + 4); else g.fillRect(term, y0 - 2, x + r - term + 1, y1 - y0 + ey + 4);
  g.fillStyle = C.half ?? C.lit; const hw = r * .3;                // a half-tone band beside the terminator
  if (side > 0) g.fillRect(term, y0 - 2, hw, y1 - y0 + ey + 4); else g.fillRect(term - hw, y0 - 2, hw, y1 - y0 + ey + 4);
  g.fillStyle = C.hi ?? C.lit; const hx = x + side * r * .55;       // a crisp highlight streak
  g.fillRect(hx - Math.max(.6, r * .07), y0, Math.max(1.1, r * .14), y1 - y0 + ey * .6);
  g.fillStyle = rgba(C.half ?? C.lit, .55); g.fillRect(side > 0 ? x - r : x + r - Math.max(1, r * .12), y0, Math.max(1, r * .12), y1 - y0);   // reflected light on the dark edge
  g.restore();
  if (o.line) { g.strokeStyle = o.line; g.lineWidth = o.lw ?? 1; g.stroke(body); }
  return body;
}
// A conical or needle roof: base centre (x, y), half-width r, height h; split lit / shade at the axis.
function cone(g, x, y, r, h, C, side, o = {}) {
  const ey = r * (o.ell ?? .18), tip = [x, y - h];
  const P = new Path2D(); P.moveTo(x - r, y); P.lineTo(tip[0], tip[1]); P.lineTo(x + r, y); P.ellipse(x, y, r, ey, 0, 0, Math.PI, false); P.closePath();
  g.fillStyle = C.shade; g.fill(P);
  g.save(); g.clip(P);
  const m = x - side * r * .15;
  g.fillStyle = C.lit; g.beginPath(); g.moveTo(tip[0], tip[1] - 1);
  if (side > 0) { g.lineTo(m, y + ey + 2); g.lineTo(x + r + 2, y + ey + 2); g.lineTo(x + r + 2, y - 2); }
  else { g.lineTo(m, y + ey + 2); g.lineTo(x - r - 2, y + ey + 2); g.lineTo(x - r - 2, y - 2); }
  g.closePath(); g.fill();
  if (C.hi) { g.strokeStyle = C.hi; g.lineWidth = Math.max(.8, r * .1); g.beginPath(); g.moveTo(tip[0] + side * .3, tip[1] + h * .04); g.lineTo(x + side * r * .55, y + ey * .4); g.stroke(); }
  g.restore();
  if (o.line) { g.strokeStyle = o.line; g.lineWidth = o.lw ?? .8; g.stroke(P); }
  return tip;
}
// A dome profile (base centre x, y; half-width r; height h; point 0..1 = how pointed): Path2D
function domePath(x, y, r, h, point = .25, bulge = 0) {
  const P = new Path2D(); P.moveTo(x - r, y);
  const N = 18;
  for (let i = 1; i < N; i++) {
    const a = i / N * Math.PI;                     // 0 → π: left base → right base over the top
    const sx = -Math.cos(a), sy = Math.sin(a);
    const rr = r * (1 + bulge * Math.sin(a) * .2);
    P.lineTo(x + sx * rr * (1 - point * .25 * sy * sy), y - Math.pow(sy, 1 - point * .5) * h * (1 - point * .3));
    if (i === N / 2) P.lineTo(x, y - h);
  }
  P.lineTo(x + r, y); P.closePath();
  return P;
}
// A dome with hard shading, ribs, a crisp specular stroke (and its glint on the glow canvas)
function dome(g, e, x, y, r, h, C, side, o = {}) {
  const P = domePath(x, y, r, h, o.point ?? .3, o.bulge ?? 0);
  cel(g, P, { f: C.lit, s: C.shade, so: [side * r * .62, -h * .02], h: C.hi, ho: [-side * r * .1, h * .14], l: o.line, lw: o.lw ?? .9 });
  // half tone band next to the terminator
  g.save(); g.clip(P); g.globalAlpha = .9;
  g.fillStyle = C.half; const tx = x - side * r * .38;
  g.beginPath(); g.ellipse(tx, y, r * .22, h * 1.02, 0, 0, TAU); g.fill();
  g.globalAlpha = 1;
  // ribs
  if (o.ribs) {
    g.strokeStyle = rgba(C.line ?? C.shade, .55); g.lineWidth = Math.max(.6, r * .025);
    for (let k = 1; k < o.ribs; k++) {
      const u = -1 + 2 * k / o.ribs;                       // -1..1 across
      g.beginPath(); g.moveTo(x + u * r, y);
      g.quadraticCurveTo(x + u * r * .92, y - h * .7, x, y - h); g.stroke();
    }
  }
  // specular: a crisp curved streak on the lit shoulder
  g.strokeStyle = C.hi; g.lineWidth = Math.max(1, r * .07); g.lineCap = 'round';
  g.beginPath(); g.ellipse(x, y, r * .72, h * .86, 0, side > 0 ? -Math.PI * .42 : -Math.PI * .58, side > 0 ? -Math.PI * .16 : -Math.PI * .84, side < 0); g.stroke();
  g.restore();
  if (e && o.glint) {
    e.save(); e.strokeStyle = rgba(C.hi, o.glint); e.lineWidth = Math.max(2, r * .16); e.lineCap = 'round';
    e.beginPath(); e.ellipse(x, y, r * .72, h * .86, 0, side > 0 ? -Math.PI * .42 : -Math.PI * .58, side > 0 ? -Math.PI * .16 : -Math.PI * .84, side < 0); e.stroke(); e.restore();
  }
  return P;
}
// a little gold finial (ball + spike)
function finial(g, x, y, s, C) {
  g.fillStyle = C.half; g.fillRect(x - .5 * s, y - 6 * s, 1 * s, 6 * s);
  g.fillStyle = C.lit; g.beginPath(); g.arc(x, y - 7 * s, 2.2 * s, 0, TAU); g.fill();
  g.fillStyle = C.hi; g.beginPath(); g.arc(x + .7 * s, y - 7.6 * s, .8 * s, 0, TAU); g.fill();
  g.strokeStyle = C.lit; g.lineWidth = .7 * s; g.beginPath(); g.moveTo(x, y - 9 * s); g.lineTo(x, y - 15 * s); g.stroke();
  return [x, y - 15 * s];
}
// Painted foliage mass: dark base lumps, mid-tone lumps pushed toward the light, lit dabs, crisp highlight strokes.
function foliage(g, x, y, r, C, R, side = 1, o = {}) {
  const n = o.n ?? 6, sy = o.sy ?? .8;
  const lumps = [];
  for (let i = 0; i < n; i++) { const a = R() * TAU, d = R() * r * .55; lumps.push([x + Math.cos(a) * d * 1.1, y + Math.sin(a) * d * sy, r * (.42 + R() * .3)]); }
  g.fillStyle = C.dark; for (const [lx, ly, lr] of lumps) { g.fill(lumpy(lx, ly, lr, R, 8, .3, sy)); }
  g.fillStyle = C.mid; for (const [lx, ly, lr] of lumps) { g.fill(lumpy(lx + side * lr * .22, ly - lr * .25, lr * .72, R, 8, .32, sy)); }
  g.fillStyle = C.lit; for (const [lx, ly, lr] of lumps) if (R() < .75) g.fill(lumpy(lx + side * lr * .42, ly - lr * .42, lr * .36, R, 7, .4, sy));
  if (o.strokes !== false && r > 6) {
    g.strokeStyle = C.lit; g.lineWidth = Math.max(.7, r * .05); g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + side * (.3 + R() * .8), rr = r * (.55 + R() * .3); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * sy;
      g.beginPath(); g.arc(px, py + r * .1, r * .18, Math.PI * 1.1, Math.PI * 1.7); g.stroke(); }
  }
}
// a slender cypress
function cypress(g, x, y, h, C, side) {
  const w = h * .16;
  const P = path([[x, y - h, 1], [x + w * .7, y - h * .6], [x + w, y - h * .25], [x + w * .5, y], [x - w * .5, y], [x - w, y - h * .25], [x - w * .7, y - h * .6]]);
  cel(g, P, { f: C.mid, s: C.dark, so: [side * w * .9, 0] });
  g.save(); g.clip(P); g.strokeStyle = C.lit; g.lineWidth = Math.max(.6, w * .14);
  g.beginPath(); g.moveTo(x + side * w * .2, y - h * .9); g.quadraticCurveTo(x + side * w * .75, y - h * .55, x + side * w * .5, y - h * .15); g.stroke(); g.restore();
}

// ———————————————————————————————— the palace ————————————————————————————————
// The palace of Aurelheim (one design for every shot): an asymmetric castle-palace. The Sun Tower (the tallest, left of
// the axis, a slate needle crowned by a gold sun), a second tall tower on the right, two round corner towers, two wings
// under steep slate roofs with dormers and gold cupolas, and in the middle the great hall with its portal under a gold
// dome on a drum, a lantern and a gold spire.
// (x, y) = base centre in px, s = scale (panorama .48; the night tableau ~1; behind the gate ~.9).
// Local units (s = 1): Sun Tower tip 822 above the base, right tower tip 650, dome top 386, spire tip 527, corner
// towers' tips ~430; half-width 370 with the corner towers. Light from K.side (+1 = from the right).
// K = colour key. o: { dmg 0..3, win 'paint' (lit / sun-catching windows chosen by K) | 'dark' (all dark, for
//   per-frame lighting), winList [] (receives [x, y, w, h, kind, i] in px), lit 0..1 (share lit at dusk / night),
//   seed, pennants [] (receives pennant anchors [x, y, s] in px) }
export const PALACE_TIPS = { sunTower: [-112, -790], rightTower: [128, -620], spire: [0, -527], dome: [0, -386] };
export function palace(g, e, x, y, s, K, o = {}) {
  const side = K.side, dmg = o.dmg ?? 0, R = rng(o.seed ?? 77), Rd = rng((o.seed ?? 77) + 999);
  const C = { lit: K.wall.lit, half: K.wall.half, shade: K.wall.shade, hi: K.wall.hi, deep: K.wall.deep };
  const G = K.gold, RF = { lit: K.roof.lit, half: K.roof.half, shade: K.roof.shade, hi: mix(K.roof.lit, '#ffffff', .45) };
  const wins = o.winList, pens = o.pennants;
  const toPx = (lx, ly) => [x + lx * s, y + ly * s];
  g.save(); g.translate(x, y); g.scale(s, s);
  const front = C.half, sideCol = side > 0 ? C.lit : C.shade;
  let wi = 0;
  const win = (wx, wy, ww, wh, faceLit) => {
    let col = K.win.dark, kind = 'dark';
    if (o.win === 'paint') {
      if (K.name === 'golden' || K.name === 'day') { if (faceLit && R() < .6) { col = K.win.sun; kind = 'sun'; } }
      else if (K.name === 'dusk' || K.name === 'night') { if (R() < (o.lit ?? .55)) { col = K.win.lit; kind = 'lit'; } }
    }
    archWin(g, wx, wy, ww, wh, col);
    g.fillStyle = rgba(C.shade, .9); g.fillRect(wx - ww * .65, wy, ww * 1.3, Math.max(1.2, ww * .14));
    if (kind !== 'dark') { g.fillStyle = rgba('#ffffff', .4); g.fillRect(wx - ww * .28, wy - wh * .72, ww * .16, wh * .42); }
    if (e && kind !== 'dark') { const [px, py] = toPx(wx - ww / 2, wy - wh); glowRect(e, px, py, ww * s, wh * s, kind === 'sun' ? K.win.sun : K.win.lit, kind === 'sun' ? .5 : .75); }
    if (wins) { const [px, py] = toPx(wx - ww / 2, wy - wh); wins.push([px, py, ww * s, wh * s, kind, wi++]); }
  };
  const jag = (xa, xb, yt, depth) => { const pts = []; const n = Math.max(3, Math.round(Math.abs(xb - xa) / 10)); for (let i = 0; i <= n; i++) pts.push([lerp(xa, xb, i / n), yt + Rd() * depth * (i % 2 ? 1 : .3)]); return pts; };
  const goldBand = (x0, x1, yb, h = 3) => { g.fillStyle = G.half; g.fillRect(x0, yb, x1 - x0, h); g.fillStyle = G.lit; g.fillRect(x0, yb, x1 - x0, h * .45); };
  // round tower: shaft with slit windows, corbelled gallery with merlons, belfry, conical roof, finial, pennant
  const tower = (tx, yb, yTop, r, roofH, o2 = {}) => {
    const broke = o2.broke ?? 0, top = broke ? lerp(yb, yTop, broke) : yTop;
    cylinder(g, tx, top, yb, r, C, side, { ell: .2 });
    for (let wy = yb - 52; wy > top + 64; wy -= 66) { win(tx + side * r * .28, wy, r * .3, r * .8, side > 0); g.fillStyle = rgba(C.shade, .55); g.fillRect(tx - r, wy + 10, r * 2, 2); }
    if (broke) { fillPts(g, [[tx - r, top + 3], ...jag(tx - r, tx + r, top - 8, 18), [tx + r, top + 3]], C.shade); return; }
    // machicolations: a corbelled band just under the eave, with a row of small windows
    cylinder(g, tx, top + 2, top + 26, r * 1.12, C, side, { ell: .2 });
    g.fillStyle = C.shade; for (let k = -3; k <= 3; k++) g.fillRect(tx + k * r * .32 - r * .05, top + 26, r * .1, 8);
    for (let k = -1; k <= 1; k++) win(tx + k * r * .5, top + 22, r * .2, 13, side * k > 0);
    goldBand(tx - r * 1.12, tx + r * 1.12, top, 3);
    const roofC = o2.gold ? { lit: G.lit, shade: G.half, hi: G.hi } : RF;
    g.save();
    if (dmg >= 1) {  // the roof has snapped: keep only what lies below a jagged break
      const cutY = top - roofH * (.3 + Rd() * .22), clip = new Path2D();
      clip.moveTo(tx - r * 3, top + 30); jag(tx - r * 3, tx + r * 3, cutY, 14).forEach(p => clip.lineTo(p[0], p[1])); clip.lineTo(tx + r * 3, top + 30); clip.closePath();
      g.clip(clip);
    }
    const tip = cone(g, tx, top + 1, r * 1.3, roofH, roofC, side, { ell: .22 });
    g.strokeStyle = G.half; g.lineWidth = 2.6; g.beginPath(); g.ellipse(tx, top + 1, r * 1.32, r * .29, 0, 0, Math.PI); g.stroke();
    g.restore();
    if (dmg >= 1) return;
    const ft = finial(g, tip[0], tip[1] + 2, o2.big ? 2 : 1.5, G);
    if (o2.sun) {   // the gold sun crowning the Sun Tower
      const cy = tip[1] - 14;
      g.fillStyle = G.half; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, rr = k % 2 ? 8 : 15; g.lineTo(tip[0] + Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.closePath(); g.fill();
      g.fillStyle = G.lit; g.beginPath(); g.arc(tip[0], cy, 6, 0, TAU); g.fill();
      g.fillStyle = G.hi; g.beginPath(); g.arc(tip[0] + side * 1.5, cy - 1.5, 2.6, 0, TAU); g.fill();
      if (e && (K.name === 'golden' || K.name === 'day' || K.name === 'dusk')) { const [px, py] = toPx(tip[0], cy); airbrush(e, px, py, Math.max(6, 26 * s), Math.max(6, 26 * s), G.hi, .55); }
    }
    if (pens) pens.push([...toPx(ft[0], ft[1] + 7), s * (o2.big ? 1.3 : 1)]);
  };
  // a block with a front face and a side face on the right (the palace is seen a little from its right)
  const block = (x0, x1, y0, y1, sd, brk) => {
    let top = [[x0, y0], [x1, y0]];
    if (brk) top = jag(x0, x1, y0 + brk[0], brk[1]);
    const sdY = sd * .3, yR = top[top.length - 1][1];
    fillPts(g, [[x1, y1], [x1 + sd, y1 - sdY], [x1 + sd, yR - sdY], [x1, yR]], sideCol);
    fillPts(g, [[x0, y1], ...top, [x1, y1]], front);
    g.fillStyle = rgba(C.shade, .45); g.fillRect(x0, y1 - 7, x1 - x0, 7);
    g.fillStyle = rgba(C.shade, .6); g.fillRect(x0, lerp(y0, y1, .52), x1 - x0, 2.4);
    if (!brk) { g.fillStyle = rgba(C.shade, .8); g.fillRect(x0, y0 + 3, x1 - x0, 5); g.fillStyle = side > 0 ? C.hi : C.lit; g.fillRect(x0, y0, x1 - x0, 1.8); goldBand(x0, x1, y0 + 8, 2.2); }
    if (side > 0) { g.fillStyle = C.hi; g.fillRect(x1 + sd - 1.4, yR - sdY, 1.4, y1 - yR); }
  };
  // a steep slate roof over a wing, seen from the front, with dormers and a gilded ridge
  const wingRoof = (x0, x1, yE, hgt, dormers) => {
    const inset = hgt * .7, ridge = yE - hgt;
    fillPts(g, [[x0 - 4, yE], [x1 + 4, yE], [x1 - inset, ridge], [x0 + inset, ridge]], RF.half);
    if (side > 0) fillPts(g, [[x1 + 4, yE], [x1 + 16, yE - 4], [x1 - inset + 6, ridge - 2], [x1 - inset, ridge]], RF.lit);
    else fillPts(g, [[x0 - 4, yE], [x0 + inset, ridge], [x0 + inset - 6, ridge - 2], [x0 - 10, yE - 4]], RF.lit);
    g.strokeStyle = rgba(RF.shade, .5); g.lineWidth = 1.2;
    for (let k = 1; k < 5; k++) { const yy = lerp(yE, ridge, k / 5), d = inset * k / 5; g.beginPath(); g.moveTo(x0 - 4 + d, yy); g.lineTo(x1 + 4 - d, yy); g.stroke(); }
    strokePts(g, [[x0 + inset, ridge], [x1 - inset, ridge]], G.lit, 2.6);
    g.fillStyle = rgba(RF.shade, .9); g.fillRect(x0 - 4, yE - 3, x1 - x0 + 8, 3);
    for (let k = 0; k < dormers; k++) {
      const dx = lerp(x0 + inset * .8, x1 - inset * .8, (k + .5) / dormers), dy = yE - hgt * .35;
      fillPts(g, [[dx - 9, dy + 12], [dx + 9, dy + 12], [dx + 9, dy - 6], [dx, dy - 16], [dx - 9, dy - 6]], front);
      win(dx, dy + 10, 8, 14, false);
      strokePts(g, [[dx - 11, dy - 5], [dx, dy - 17], [dx + 11, dy - 5]], RF.shade, 2.6);
    }
  };
  const cupola = (cx, yb, r) => {
    cylinder(g, cx, yb - r * .9, yb, r * .8, C, side, { ell: .2 });
    for (let k = -1; k <= 1; k++) archWin(g, cx + k * r * .45, yb - 2, r * .22, r * .55, K.win.dark);
    dome(g, e, cx, yb - r * .9, r, r * 1.25, G, side, { ribs: 4, glint: K.name === 'golden' ? .55 : 0, point: .4, line: G.line, lw: .8 / s });
    finial(g, cx, yb - r * .9 - r * 1.25, 1.1, G);
  };
  const brk3 = dmg >= 3;
  // —— far: the Sun Tower and the right tower rise behind the hall ——
  tower(-112, -150, -506, 31, 250, { sun: true, big: true, broke: brk3 ? .45 + Rd() * .1 : 0 });
  tower(128, -150, -420, 25, 200, { broke: brk3 ? .35 + Rd() * .1 : 0 });
  // —— the drum and the great dome ——
  if (dmg < 2) {
    cylinder(g, 0, -262, -186, 82, C, side, { ell: .14 });
    g.fillStyle = rgba(C.shade, .5); for (let k = -4; k <= 4; k++) g.fillRect(k * 17 - 1.5, -258, 3, 62);
    for (let k = -2; k <= 2; k++) win(k * 32, -204, 13, 38, side * k > 0);
    goldBand(-82, 82, -266, 4);
    dome(g, e, 0, -264, 92, 122, G, side, { ribs: 9, glint: K.name === 'golden' ? .9 : K.name === 'dusk' ? .5 : 0, point: .22, line: G.line, lw: .9 / s });
    if (dmg < 1) {
      cylinder(g, 0, -420, -382, 15, C, side, { ell: .25 });
      for (let k = -1; k <= 1; k++) archWin(g, k * 8, -388, 4.5, 22, K.win.dark);
      dome(g, e, 0, -420, 18, 18, G, side, { point: .5 });
      cone(g, 0, -437, 6, 90, { lit: G.lit, shade: G.half, hi: G.hi }, side, { ell: .3 });
      g.fillStyle = G.lit; g.beginPath(); g.arc(0, -452, 7, 0, TAU); g.fill(); g.fillStyle = G.hi; g.beginPath(); g.arc(side * 2.2, -455, 2.6, 0, TAU); g.fill();
    } else {
      cylinder(g, 0, -404, -382, 15, C, side, { ell: .25 });
      fillPts(g, [[-15, -402], ...jag(-15, 15, -410, 10), [15, -402]], C.shade);
    }
  } else {
    cylinder(g, 0, -236, -186, 82, C, side, { ell: .14 });
    const shell = [[-92, -236], [-88, -286], [-72, -318], [-56, -300], [-48, -262], [-20, -250], [12, -276], [30, -246], [56, -256], [66, -290], [80, -272], [90, -248], [92, -236]];
    fillPts(g, brk3 ? shell.map(([a, b]) => [a, lerp(b, -236, .5)]) : shell, G.shade);
    g.strokeStyle = G.half; g.lineWidth = 3; for (const rx of [-72, 66]) { g.beginPath(); g.moveTo(rx, -238); g.lineTo(rx + (rx < 0 ? 8 : -6), brk3 ? -276 : -316); g.stroke(); }
  }
  // —— the wings, their roofs, dormers and cupolas ——
  for (const sx of [-1, 1]) {
    const x0 = sx < 0 ? -330 : 150, x1 = sx < 0 ? -150 : 330, yT = -150;
    block(x0, x1, yT, 0, 12, brk3 ? [14 + Rd() * 20, 50] : null);
    for (let row = 0; row < 2; row++) for (let k = 0; k < 5; k++) {
      const wx = x0 + 22 + k * ((x1 - x0 - 44) / 4), wy = row ? -22 : -90;
      if (brk3 && row === 0 && Rd() < .6) continue;
      win(wx, wy, 13, 36, false);
    }
    if (dmg < 2) { wingRoof(x0, x1, yT, 84, 3); if (dmg < 1) cupola((x0 + x1) / 2, yT - 84 + 2, 17); }
    else if (!brk3) fillPts(g, [[x0 - 4, yT], ...jag(x0 + 10, x1 - 10, yT - 46, 30), [x1 + 4, yT]], RF.shade);
  }
  // —— the corner towers ——
  tower(-342, 0, -262, 30, 170, { broke: brk3 ? .4 + Rd() * .2 : 0 });
  tower(342, 0, -242, 28, 160, { broke: brk3 ? .35 + Rd() * .2 : 0 });
  // —— the great hall: the front with the portal ——
  block(-150, 150, -196, 0, 14, brk3 ? [10 + Rd() * 16, 64] : null);
  if (!brk3) {   // balustrade + a pediment with the sun device
    g.fillStyle = front; g.fillRect(-150, -208, 300, 12);
    g.fillStyle = rgba(C.shade, .8); for (let bx = -146; bx < 146; bx += 8) g.fillRect(bx, -205, 3.4, 8);
    fillPts(g, [[-70, -196], [0, -246], [70, -196]], front);
    fillPts(g, [[0, -246], [70, -196], [62, -196], [0, -238]], side > 0 ? C.lit : C.shade);
    strokePts(g, [[-74, -195], [0, -249], [74, -195]], G.half, 3);
    g.fillStyle = G.lit; g.beginPath(); for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, rr = k % 2 ? 7 : 13; g.lineTo(Math.cos(a) * rr, -215 + Math.sin(a) * rr); } g.closePath(); g.fill();
    g.fillStyle = G.hi; g.beginPath(); g.arc(0, -215, 4, 0, TAU); g.fill();
  }
  g.fillStyle = rgba(C.shade, .45); for (let k = -3; k <= 3; k++) if (k) g.fillRect(k * 40 - 2, brk3 ? -120 : -186, 4, brk3 ? 120 : 186);
  for (let row = 0; row < 2; row++) for (let k = -3; k <= 3; k++) {
    if (k === 0 || (Math.abs(k) === 1 && row === 1)) continue;
    if (brk3 && row === 0) continue;
    win(k * 40 + (k > 0 ? -20 : 20), row ? -24 : -104, 14, 42, false);
  }
  archWin(g, 0, 0, 56, 98, K.win.dark);
  g.strokeStyle = G.half; g.lineWidth = 4; g.beginPath(); g.moveTo(-31, 0); g.lineTo(-31, -70); g.arc(0, -70, 31, Math.PI, 0); g.lineTo(31, 0); g.stroke();
  g.strokeStyle = G.lit; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -70, 32.5, Math.PI * 1.05, Math.PI * 1.6); g.stroke();
  // turrets where the wings meet the hall
  if (!brk3) for (const sx of [-1, 1]) {
    cylinder(g, sx * 152, -236, -140, 11, C, side, { ell: .2 });
    if (dmg < 1) cone(g, sx * 152, -237, 13, 60, RF, side, { ell: .22 });
  }
  if (brk3) fillPts(g, [[-200, 0], [-160, -40], [-100, -58], [-40, -34], [20, -66], [90, -44], [150, -20], [190, 0]], C.deep);
  g.restore();
}


// ———————————————————————————————— the city on its hill ————————————————————————————————
// 3D-lite: the hill is a cone wrapped by three ring walls; houses are boxes on rings, seen from slightly above
// (a point (X, level, Z) lands on screen at (X, level + Z·EL)). Ring "level" = screen y of the ring's centre.
const EL = .14;
const RINGS = [
  { cx: 790, lv: 598, R: 196, wallH: 20, towers: 5, tr: 8 },
  { cx: 794, lv: 666, R: 336, wallH: 24, towers: 7, tr: 11 },
  { cx: 800, lv: 748, R: 474, wallH: 32, towers: 9, tr: 14, gate: true },
];
// hill profile: level as a function of the radius from the axis (piecewise, then the slope to the plain)
const HILL_R = [[0, 578], [196, 598], [336, 666], [474, 748], [560, 826], [640, 880], [760, 914]];
function hillLevel(r) {
  r = Math.abs(r);
  for (let i = 1; i < HILL_R.length; i++) if (r <= HILL_R[i][0]) { const [r0, y0] = HILL_R[i - 1], [r1, y1] = HILL_R[i]; return lerp(y0, y1, (r - r0) / (r1 - r0)); }
  return HILL_R[HILL_R.length - 1][1];
}
export function hillOutline(cx = 796, swell = 0) {
  const pts = [];
  for (let x = cx - 760; x <= cx + 760; x += 12) {
    const r = Math.abs(x - cx); let y = hillLevel(r) + 5 - swell * Math.max(0, 1 - r / 760) * 40;
    pts.push([x, y]);
  }
  return pts;
}
function cityLayout() {
  return asset('aur:city:layout', () => {
    const R = rng(1187), items = [];
    const ringOf = i => RINGS[i];
    // houses on sub-rings between ring walls
    const bands = [{ a: 0, b: 1, rs: [224, 256, 290, 320] }, { a: 1, b: 2, rs: [364, 396, 428, 456] }];
    for (const bd of bands) {
      const A = ringOf(bd.a), B = ringOf(bd.b);
      for (const r of bd.rs) {
        const u = (r - A.R) / (B.R - A.R), lv = lerp(A.lv, B.lv, u), cx = lerp(A.cx, B.cx, u);
        let th = .06 + R() * .03;
        while (th < Math.PI - .06) {
          const w = 13 + R() * 13, d = 10 + R() * 8, h = 11 + R() * 11, rh = 5 + R() * 7;
          const X = cx + r * Math.cos(th), Z = r * Math.sin(th);
          const kind = R();
          if (kind < .07) items.push({ t: 'tree', X, Z, lv, r: 7 + R() * 5, seed: R() * 1e6 | 0 });
          else if (kind < .12) items.push({ t: 'cypress', X, Z, lv, h: 22 + R() * 14, seed: R() * 1e6 | 0 });
          else items.push({ t: 'house', X, Z, lv, th, w, d, h, rh, roof: R() < .62 ? 'gable' : R() < .8 ? 'hip' : 'flat', mat: R() < .2 ? 'rose' : 'roof', seed: R() * 1e6 | 0 });
          th += (w * .9 + 2 + R() * 4) / r;
        }
      }
    }
    // landmarks: temple domes and slender spires among the houses
    for (const [r, th, kind] of [[300, .5, 'temple'], [420, 2.35, 'temple'], [430, 1.05, 'spire'], [270, 2.5, 'spire'], [380, 1.75, 'spire'], [455, .32, 'temple'], [250, 1.25, 'spire'], [350, 2.95, 'spire']]) {
      const A = ringOf(r < 336 ? 0 : 1), B = ringOf(r < 336 ? 1 : 2), u = (r - A.R) / (B.R - A.R);
      items.push({ t: kind, X: lerp(A.cx, B.cx, u) + r * Math.cos(th), Z: r * Math.sin(th) + 2, lv: lerp(A.lv, B.lv, u), seed: (r * 31 + th * 1000) | 0 });
    }
    return items;
  });
}
// draw one house box with the light of key K
function house(g, e, K, hs, dmg, winOut) {
  const { X, Z, lv, th, w, d, h, rh } = hs;
  const n = [Math.cos(th), Math.sin(th)], t = [-Math.sin(th), Math.cos(th)];
  const R = rng(hs.seed), Rd = rng(hs.seed + 5);
  const ruin = dmg >= 3 ? 2 : dmg >= 2 && R() < .5 ? 1 : 0;    // 1 roofless, 2 rubble
  const P3 = (a, b, y) => { const x = X + n[0] * a + t[0] * b, z = Z + n[1] * a + t[1] * b; return [x, lv + z * EL - y]; };
  const Lv = K.L, mat = K[hs.mat] || K.roof;
  const V = [0, EL, Math.sqrt(1 - EL * EL)];
  const faceTone = (nx, ny, nz, C) => tone(C, dot3(Lv, [nx, ny, nz]));
  const hd = d / 2, hw = w / 2;
  if (ruin === 2) {     // a rubble heap with a broken wall stub
    const pts = []; for (let i = 0; i <= 8; i++) { const b = lerp(-hw, hw, i / 8); pts.push(P3(hd, b, (i % 2 ? 3 : 6) * (.5 + Rd()))); }
    fillPts(g, [P3(hd, -hw, 0), ...pts, P3(hd, hw, 0)], K.wall.deep);
    if (Rd() < .6) fillPts(g, [P3(hd, -hw * .6, 0), P3(hd, -hw * .6, h * (.3 + Rd() * .4)), P3(hd, -hw * .1, h * (.2 + Rd() * .3)), P3(hd, -hw * .1, 0)], faceTone(n[0], 0, n[1], K.wall));
    return;
  }
  const hh = ruin ? h * (.55 + Rd() * .3) : h;
  // gable end (±t face) visible on the viewer side
  const sT = t[1] >= 0 ? 1 : -1, tN = [t[0] * sT, t[1] * sT];
  const gable = hs.roof === 'gable' && !ruin;
  const endFace = gable ? [P3(-hd, sT * hw, 0), P3(hd, sT * hw, 0), P3(hd, sT * hw, hh), P3(0, sT * hw, hh + rh), P3(-hd, sT * hw, hh)]
    : [P3(-hd, sT * hw, 0), P3(hd, sT * hw, 0), P3(hd, sT * hw, hh), P3(-hd, sT * hw, hh)];
  const endCol = faceTone(tN[0], 0, tN[1], K.wall);
  fillPts(g, endFace, endCol);
  // front (outward) face
  const frontCol = faceTone(n[0], 0, n[1], K.wall);
  const front = [P3(hd, -hw, 0), P3(hd, hw, 0), P3(hd, hw, hh), P3(hd, -hw, hh)];
  fillPts(g, front, frontCol);
  // eave shadow on the walls, a darker footing
  const shadeOf = c => c === K.wall.lit ? K.wall.half : c === K.wall.half ? K.wall.shade : K.wall.deep;
  if (!ruin) fillPts(g, [P3(hd, -hw, hh - 2.6), P3(hd, hw, hh - 2.6), P3(hd, hw, hh), P3(hd, -hw, hh)], shadeOf(frontCol));
  // windows
  const nWin = Math.max(1, Math.floor(w / 7)), rows = hh > 15 ? 2 : 1;
  const lit = dot3(Lv, [n[0], 0, n[1]]) > .42;
  for (let rI = 0; rI < rows; rI++) for (let k = 0; k < nWin; k++) {
    const b = lerp(-hw, hw, (k + .5) / nWin), v = rows === 2 ? (rI ? hh * .22 : hh * .58) : hh * .35, ww = 2.1, wh = 3.4;
    let col = K.win.dark, kind = 'dark';
    if (!ruin && !dmg) {
      if ((K.name === 'golden' || K.name === 'day') && lit && R() < .22) { col = K.win.sun; kind = 'sun'; }
      else if (K.name === 'dusk' && R() < .4) { col = K.win.lit; kind = 'lit'; }
      else if (K.name === 'night' && R() < .2) { col = K.win.lit; kind = 'lit'; }
    }
    const q = [P3(hd + .05, b - ww / 2, v), P3(hd + .05, b + ww / 2, v), P3(hd + .05, b + ww / 2, v + wh), P3(hd + .05, b - ww / 2, v + wh)];
    fillPts(g, q, ruin ? K.wall.deep : col);
    if (kind !== 'dark' && e) { e.fillStyle = rgba(col, kind === 'sun' ? .7 : .85); e.beginPath(); q.forEach((p, i) => e[i ? 'lineTo' : 'moveTo'](p[0], p[1])); e.closePath(); e.fill(); }
    if (winOut && kind !== 'dark') winOut.push([q[3][0], q[3][1], Math.max(1.5, Math.abs(q[1][0] - q[0][0])), wh, kind]);
  }
  // highlight on lit faces' top edge and light-side corner
  if (frontCol === K.wall.lit) strokePts(g, [P3(hd, -hw, hh), P3(hd, hw, hh)], K.wall.hi, .8);
  if (ruin) {   // roofless: a jagged top in the dark tone
    const pts = []; for (let i = 0; i <= 6; i++) pts.push(P3(hd, lerp(-hw, hw, i / 6), hh + (i % 2 ? -3 : 1) * Rd() * 3));
    strokePts(g, pts, K.wall.deep, 1.2);
    return;
  }
  // roof
  const roofC = mat, ridgeY = hh + rh;
  if (hs.roof === 'flat') {
    fillPts(g, [P3(hd, -hw, hh), P3(hd, hw, hh), P3(-hd, hw, hh), P3(-hd, -hw, hh)], tone(K.wall, dot3(Lv, [0, 1, 0])));
    strokePts(g, [P3(hd, -hw, hh + 1.5), P3(hd, hw, hh + 1.5)], K.wall.lit, 1.2);
    return;
  }
  const inset = hs.roof === 'hip' ? Math.min(hw * .7, hd) : 0;
  // back slope (visible when the house turns side-on)
  const nb = norm3([-n[0] * rh, hd, -n[1] * rh]);
  if (dot3(nb, V) > 0) fillPts(g, [P3(-hd, -hw, hh), P3(-hd, hw, hh), P3(0, hw - inset, ridgeY), P3(0, -hw + inset, ridgeY)], tone(roofC, dot3(Lv, nb)));
  if (inset > 0) {   // hip end triangle on the visible side
    const nh = norm3([tN[0] * rh, hw, tN[1] * rh]);
    fillPts(g, [P3(-hd, sT * hw, hh), P3(hd, sT * hw, hh), P3(0, sT * (hw - inset), ridgeY)], tone(roofC, dot3(Lv, nh)));
  }
  const nf = norm3([n[0] * rh, hd, n[1] * rh]);
  const fcol = tone(roofC, dot3(Lv, nf));
  fillPts(g, [P3(hd + 1, -hw - .8, hh - .5), P3(hd + 1, hw + .8, hh - .5), P3(0, hw - inset, ridgeY), P3(0, -hw + inset, ridgeY)], fcol);
  // ridge highlight and eave line
  strokePts(g, [P3(0, -hw + inset, ridgeY), P3(0, hw - inset, ridgeY)], fcol === roofC.lit ? K.wall.hi : roofC.lit, .9);
  strokePts(g, [P3(hd + 1, -hw - .8, hh - .5), P3(hd + 1, hw + .8, hh - .5)], roofC.shade, .8);
}
function wallSegment(g, K, ring, th0, th1, dmg, R) {
  const { cx, lv, R: rr, wallH } = ring;
  const pt = (th, y) => [cx + rr * Math.cos(th), lv + rr * Math.sin(th) * EL - y];
  const thm = (th0 + th1) / 2, l = dot3(K.L, [Math.cos(thm), 0, Math.sin(thm)]);
  const col = tone(K.wall, l);
  let hA = wallH, hB = wallH;
  if (dmg >= 3) { hA = wallH * (.25 + R() * .6); hB = wallH * (.25 + R() * .6); if (R() < .3) return; }
  fillPts(g, [pt(th0, 0), pt(th1, 0), pt(th1, hB), pt(th0, hA)], col);
  // base course, string course
  fillPts(g, [pt(th0, 0), pt(th1, 0), pt(th1, 4), pt(th0, 4)], col === K.wall.lit ? K.wall.half : K.wall.shade);
  if (dmg < 3) {
    strokePts(g, [pt(th0, wallH - 5), pt(th1, wallH - 5)], rgba(K.wall.shade, .7), 1.4);
    // merlons
    const n = Math.max(1, Math.round((th1 - th0) * rr / 6.5));
    for (let k = 0; k < n; k++) {
      const a = lerp(th0, th1, (k + .2) / n), b = lerp(th0, th1, (k + .62) / n);
      fillPts(g, [pt(a, wallH), pt(b, wallH), pt(b, wallH + 3.6), pt(a, wallH + 3.6)], col);
    }
    if (col === K.wall.lit) strokePts(g, [pt(th0, wallH), pt(th1, wallH)], K.wall.hi, .9);
  } else {
    strokePts(g, [pt(th0, hA), pt(th1, hB)], K.wall.deep, 1.2);
  }
}
function ringTower(g, e, K, ring, th, dmg, R, pens, o = {}) {
  const { cx, lv, R: rr, wallH, tr } = ring;
  const x = cx + rr * Math.cos(th), yb = lv + rr * Math.sin(th) * EL;
  const r = tr * (o.big ? 1.25 : 1), hgt = wallH + 14 + (o.big ? 12 : 0);
  const C = { lit: K.wall.lit, half: K.wall.half, shade: K.wall.shade, hi: K.wall.hi };
  let top = yb - hgt;
  if (dmg >= 3) top = yb - hgt * (.35 + R() * .4);
  cylinder(g, x, top, yb, r, C, K.side, { ell: .2 });
  if (dmg >= 3) { fillPts(g, [[x - r, top + 2], [x - r * .5, top - 5], [x, top + 1], [x + r * .4, top - 7], [x + r, top + 2]], K.wall.shade); return; }
  for (let k = -1; k <= 1; k += 2) archWin(g, x + k * r * .35, top + hgt * .45, 1.8, 3.4, K.win.dark);
  if (o.roof && dmg < 1) {
    const tip = cone(g, x, top, r * 1.12, r * 2.6, { lit: K.roof.lit, shade: K.roof.shade, hi: K.wall.hi }, K.side);
    g.strokeStyle = K.gold.lit; g.lineWidth = 1; g.beginPath(); g.moveTo(tip[0], tip[1]); g.lineTo(tip[0], tip[1] - 5); g.stroke();
    if (pens && o.pennant) pens.push([tip[0], tip[1] - 4, .34]);
  } else if (o.roof && dmg >= 1) {
    cone(g, x, top, r * 1.12, r * 1.1, { lit: K.roof.lit, shade: K.roof.shade }, K.side);
    fillPts(g, [[x - r * .5, top - r * 1.0], [x, top - r * 1.5], [x + r * .5, top - r * .9]], K.roof.shade);
  } else {
    // crenellated top
    for (let k = -2; k <= 2; k++) { g.fillStyle = k * K.side > 0 ? K.wall.lit : K.wall.half; g.fillRect(x + k * r * .42 - r * .14, top - 3.4, r * .28, 3.6); }
  }
}
function temple(g, e, K, it, dmg) {
  const x = it.X, yb = it.lv + it.Z * EL, R = rng(it.seed);
  const r = 11 + R() * 5;
  const C = { lit: K.wall.lit, half: K.wall.half, shade: K.wall.shade, hi: K.wall.hi };
  // a portico block + drum + gold dome
  const w = r * 2.3, hh = 16;
  fillPts(g, [[x - w, yb], [x + w, yb], [x + w, yb - hh], [x - w, yb - hh]], K.wall.half);
  fillPts(g, [[x + w, yb], [x + w + 6, yb - 2], [x + w + 6, yb - hh - 2], [x + w, yb - hh]], K.side > 0 ? K.wall.lit : K.wall.shade);
  g.fillStyle = rgba(K.wall.shade, .7); for (let k = -3; k <= 3; k++) g.fillRect(x + k * w / 3.6 - .8, yb - hh + 4, 1.6, hh - 5);
  if (dmg >= 3) return;
  cylinder(g, x, yb - hh - 9, yb - hh + 1, r, C, K.side, { ell: .2 });
  if (dmg >= 2) { fillPts(g, [[x - r, yb - hh - 8], [x - r * .4, yb - hh - 16], [x + r * .2, yb - hh - 10], [x + r, yb - hh - 14], [x + r, yb - hh - 8]], K.gold.shade); return; }
  dome(g, e, x, yb - hh - 9, r * 1.05, r * 1.3, K.gold, K.side, { ribs: 5, glint: K.name === 'golden' ? .7 : 0, point: .35 });
  if (dmg < 1) finial(g, x, yb - hh - 9 - r * 1.3, .9, K.gold);
}
function citySpire(g, e, K, it, dmg, pens) {
  const x = it.X, yb = it.lv + it.Z * EL, R = rng(it.seed);
  const r = 5 + R() * 2.5, hgt = 46 + R() * 30;
  const C = { lit: K.wall.lit, half: K.wall.half, shade: K.wall.shade, hi: K.wall.hi };
  let top = yb - hgt; if (dmg >= 1) top = yb - hgt * (dmg >= 3 ? .3 : .75);
  cylinder(g, x, top, yb, r, C, K.side, { ell: .2 });
  if (dmg >= 1) { fillPts(g, [[x - r, top + 1], [x - r * .2, top - 6], [x + r, top + 1]], K.wall.shade); return; }
  archWin(g, x, top + 12, 2.4, 6, K.win.dark);
  g.fillStyle = K.gold.half; g.fillRect(x - r, top - 1, r * 2, 2);
  const tip = cone(g, x, top - 1, r * 1.2, r * 5.6, { lit: R() < .5 ? K.gold.lit : K.roof.lit, shade: R() < .5 ? K.gold.half : K.roof.shade, hi: K.wall.hi }, K.side);
  if (pens) pens.push([tip[0], tip[1], .3]);
}
// The city plate for a colour key and a damage level (0 intact, 1 spires broken, 2 domes fallen, 3 walls broken).
// Returns { c, e, x0, y0, wins: [[x, y, w, h, kind]...], pens: [[x, y, s]...] } in world px.
export function cityPlate(stage, dmg = 0) {
  return asset(`aur:city:${stage}:${dmg}`, () => {
    const K = KEY[stage], P = plate(1520, 980, 40, 180), { g, e } = P;
    const wins = [], pens = [], Rh = rng(3301), Rd = rng(4400 + dmg);
    // —— the hill ——
    const out = hillOutline();
    const hp = new Path2D(); hp.moveTo(out[0][0], 1180); out.forEach(p => hp.lineTo(p[0], p[1])); hp.lineTo(out[out.length - 1][0], 1180); hp.closePath();
    const gr = g.createLinearGradient(PANO.hill.cx - 700, 0, PANO.hill.cx + 700, 0);
    const Hc = K.hill, s = K.side;
    const stops = s > 0 ? [[0, Hc.deep], [.38, Hc.shade], [.52, Hc.half], [.7, Hc.lit], [1, Hc.lit]] : [[0, Hc.lit], [.3, Hc.lit], [.48, Hc.half], [.62, Hc.shade], [1, Hc.deep]];
    for (const [o, c] of stops) gr.addColorStop(o, c);
    g.fillStyle = gr; g.fill(hp);
    g.save(); g.clip(hp);
    // aerial depth toward the foot and the plain beyond (the plate's lower part shows in the crane)
    vgrad(g, 0, 840, 1920, 340, [[0, rgba(K.land.b[4], 0)], [.35, rgba(K.land.b[4], .7)], [1, K.land.b[5]]]);
    // terraced gardens on the slopes outside the walls: soft contour bands, lit on the light side
    for (let k = 0; k < 7; k++) {
      const rr = 496 + k * 22, lvk = hillLevel(rr) - 2, pts = [];
      for (let th = .03; th < Math.PI - .03; th += 6 / rr) pts.push([PANO.hill.cx + rr * Math.cos(th), lvk + rr * Math.sin(th) * EL, Math.cos(th) * s]);
      for (let i = 1; i < pts.length; i++) {
        const l = pts[i][2];
        g.strokeStyle = rgba(l > .3 ? K.tree.lit : l > -.35 ? K.tree.mid : K.tree.dark, .45); g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(pts[i - 1][0], pts[i - 1][1]); g.lineTo(pts[i][0], pts[i][1]); g.stroke();
      }
    }
    // groves on the lower slopes
    for (let i = 0; i < 46; i++) {
      const th = .05 + Rh() * (Math.PI - .1), rr = 500 + Rh() * 150, x = PANO.hill.cx + rr * Math.cos(th), y = hillLevel(rr) + rr * Math.sin(th) * EL - 4;
      if (y > 1000) continue;
      foliage(g, x, y, 7 + Rh() * 7, K.tree, Rh, s, { n: 4 });
    }
    g.restore();
    // a light-side rim along the hill's crest
    strokePts(g, out.filter(p => (p[0] - PANO.hill.cx) * s > 60), rgba(Hc.lit, .9), 2);
    // —— elements, far to near ——
    const items = [];
    items.push({ z: -50, draw: () => palace(g, e, ...PANO.palace.slice(0, 2), PANO.palace[2], K, { dmg, win: 'paint', lit: dmg ? 0 : .6, pennants: pens, seed: 77 }) });
    for (const it of cityLayout()) {
      const z = it.Z;
      if (it.t === 'house') items.push({ z, draw: () => house(g, e, K, it, dmg, wins) });
      else if (it.t === 'tree') items.push({ z, draw: () => { const R = rng(it.seed); foliage(g, it.X, it.lv + it.Z * EL - it.r * .6, it.r, K.tree, R, s, { n: 4 }); } });
      else if (it.t === 'cypress') items.push({ z, draw: () => cypress(g, it.X, it.lv + it.Z * EL, it.h, K.tree, s) });
      else if (it.t === 'temple') items.push({ z, draw: () => temple(g, e, K, it, dmg) });
      else if (it.t === 'spire') items.push({ z, draw: () => citySpire(g, e, K, it, dmg, pens) });
    }
    RINGS.forEach((ring, ri) => {
      const N = Math.round(ring.R / 13);
      for (let k = 0; k < N; k++) {
        const th0 = .015 + (Math.PI - .03) * k / N, th1 = .015 + (Math.PI - .03) * (k + 1) / N;
        if (ring.gate && Math.abs((th0 + th1) / 2 - Math.PI / 2) < .03) continue;    // the gate gap
        items.push({ z: ring.R * Math.sin((th0 + th1) / 2) + .5, draw: () => wallSegment(g, K, ring, th0, th1, dmg, Rd) });
      }
      for (let k = 0; k <= ring.towers; k++) {
        const th = .02 + (Math.PI - .04) * k / ring.towers;
        if (ring.gate && Math.abs(th - Math.PI / 2) < .1) continue;
        items.push({ z: ring.R * Math.sin(th) + 3, draw: () => ringTower(g, e, K, ring, th, dmg, Rd, pens, { roof: k % 2 === 0 || ri === 0, pennant: ri < 2 && k % 2 === 0 }) });
      }
      if (ring.gate) for (const dth of [-.045, .045]) items.push({ z: ring.R + 4, draw: () => ringTower(g, e, K, ring, Math.PI / 2 + dth, dmg, Rd, pens, { roof: true, big: true, pennant: true }) });
    });
    items.sort((a, b) => a.z - b.z);
    for (const it of items) it.draw();
    // the outer gate's arch between its towers
    if (dmg < 3) {
      const gx = RINGS[2].cx, gy = RINGS[2].lv + RINGS[2].R * EL;
      fillPts(g, [[gx - 15, gy], [gx - 15, gy - 30], [gx + 15, gy - 30], [gx + 15, gy]], tone(K.wall, dot3(K.L, [0, 0, 1])));
      archWin(g, gx, gy, 14, 22, K.name === 'golden' ? '#7a5a5a' : K.win.dark);
      g.fillStyle = K.gold.half; g.fillRect(gx - 15, gy - 31, 30, 2.5);
    }
    // the light washes over the whole hill: warm on the light side, cool haze on the far side (painted light)
    g.save(); g.globalCompositeOperation = 'source-atop';
    const lx = s > 0 ? 1500 : 100;
    const wash = g.createRadialGradient(lx, 420, 50, lx, 420, 1100);
    wash.addColorStop(0, rgba(K.sun.glow, K.name === 'night' ? .0 : .22)); wash.addColorStop(1, rgba(K.sun.glow, 0));
    g.fillStyle = wash; g.fillRect(0, 0, 1920, 1200);
    vgrad(g, 0, 180, 1920, 700, [[0, rgba(K.haze, K.name === 'night' ? .12 : .2)], [.5, rgba(K.haze, .06)], [1, rgba(K.haze, 0)]]);
    g.restore();
    return { ...P, wins, pens };
  });
}

// ———————————————————————————————— sky, sun, moon, stars (per frame) ————————————————————————————————
export function drawSky(S, stops, dy = 0, o = {}) {
  const { g, e } = S;
  const gr = g.createLinearGradient(0, SKY_Y[0] + dy, 0, SKY_Y[4] + dy);
  stops.forEach((c, i) => gr.addColorStop((SKY_Y[i] - SKY_Y[0]) / (SKY_Y[4] - SKY_Y[0]), c));
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // horizon glow band on the glow canvas
  if (o.horizonGlow) {
    const hg = e.createLinearGradient(0, SKY_Y[3] + dy - 120, 0, SKY_Y[4] + dy + 40);
    hg.addColorStop(0, rgba(o.horizonCol ?? '#ffb070', 0)); hg.addColorStop(.75, rgba(o.horizonCol ?? '#ffb070', o.horizonGlow)); hg.addColorStop(1, rgba(o.horizonCol ?? '#ffb070', 0));
    e.fillStyle = hg; e.fillRect(0, 0, W, H);
  }
  if (o.stars) {
    const R = rng(808); g.save();
    for (let i = 0; i < 220; i++) {
      const x = R() * W, y = R() * 520 + dy - 60, r = R() < .08 ? 1.6 : .9, tw = .6 + .4 * Math.sin(i * 7.1 + (o.t ?? 0) * (1 + R() * 2));
      g.fillStyle = rgba('#e8ecff', o.stars * (.3 + R() * .5) * tw); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    g.restore();
  }
}
// The sun: a disc with a hot core and a big airbrushed glow; on the glow canvas, the light that blooms.
export function drawSun(S, x, y, r, C, a = 1) {
  const { g, e } = S;
  if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  airbrush(g, x, y, r * 16, r * 9, C.halo, .22);
  airbrush(g, x, y, r * 7, r * 5, C.glow, .45);
  airbrush(g, x, y, r * 2.6, r * 2.4, C.core, .8);
  g.fillStyle = C.core; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.restore();
  e.save(); e.globalAlpha = a; e.globalCompositeOperation = 'lighter';
  airbrush(e, x, y, r * 11, r * 6, C.glow, .3);
  airbrush(e, x, y, r * 3.4, r * 3.2, C.core, .85);
  e.restore();
}
// o (optional): { disc: colour, maria: alpha, ring: true = the glow only as a halo outside the disc (the disc itself
// stays under the bloom threshold, so its maria read) }
export function drawMoon(S, x, y, r, a = 1, glow = 1, o = {}) {
  const { g, e } = S;
  if (a <= 0) return;
  g.save(); g.globalAlpha = a;
  airbrush(g, x, y, r * 4.2, r * 4.2, '#8a9ad8', .16);
  airbrush(g, x, y, r * 1.9, r * 1.9, '#c8d4ff', .28);
  g.fillStyle = o.disc ?? '#eef2ff'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  // painted maria and a hard terminator crescent (the moon a little past full)
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  const R = rng(12);
  for (let i = 0; i < 9; i++) { const a2 = R() * TAU, d = R() * r * .65; blob(g, x + Math.cos(a2) * d, y + Math.sin(a2) * d, r * (.12 + R() * .2), r * (.1 + R() * .16), rgba(o.disc ? '#8c96c0' : '#a8b2d8', o.maria ?? .45)); }
  g.fillStyle = rgba('#7a86b8', .5); g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x - r * .22, y - r * .06, r * 1.02, 0, TAU); g.fill('evenodd');
  g.restore();
  g.restore();
  e.save(); e.globalAlpha = a; e.globalCompositeOperation = 'lighter';
  if (o.ring) {
    airbrush(e, x, y, r * 3, r * 3, '#9fb2ff', .26 * glow); airbrush(e, x, y, r * 1.45, r * 1.45, '#c8d4ff', .4 * glow);
    e.globalCompositeOperation = 'destination-out'; e.fillStyle = '#000'; e.beginPath(); e.arc(x, y, r * .97, 0, TAU); e.fill();
  } else { airbrush(e, x, y, r * 3, r * 3, '#9fb2ff', .22 * glow); airbrush(e, x, y, r * 1.15, r * 1.15, '#e8eeff', .75 * glow); }
  e.restore();
}

// ———————————————————————————————— clouds ————————————————————————————————
// Cloud sprites: soft airbrushed bodies (a cool top, a warmer belly), a lit crescent on the side facing the light
// (the undersides at dawn and dusk), a few crisp broken highlight strokes along it, the lit part on the glow canvas.
// The canvas is sized to the lumps' own box plus room for the softest blur, so no lump is ever cut by its edge; the
// sprite's nominal top-left (x, y in CLOUDS) sits at (padX, padY) inside it. The lit crescent is as deep as the bank is
// tall (a dawn bank 260 px high carries ~30 px of light, not a 12 px tube), its soft bleed widens with it, and, given
// lightX (the light's x relative to the sprite's nominal left), it is brightest nearest the sun and fades away from it.
function cloudSprite(seed, w, h, kind, stage, lightX = null) {
  const lk = lightX == null ? 'n' : Math.round(lightX / 50) * 50;
  return asset(`aur:cloud:${stage}:${seed}:${kind}:${w}:${lk}`, () => {
    const K = KEY[stage].cloud, R = rng(seed);
    const B = [];   // lumps [x, y, rx, ry] about the sprite's nominal top-left
    if (kind === 'cu') {
      const n = 7 + Math.floor(R() * 5);
      for (let i = 0; i < n; i++) {
        const u = (i + .5) / n, top = Math.pow(Math.sin(u * Math.PI), .55), r = h * (.18 + .36 * top) * (.75 + R() * .5);
        B.push([w * (.05 + u * .9) + (R() - .5) * w * .06, h - r * .8 - h * .1, r * 1.15, r * .88]);
      }
      for (let i = 0; i < 5; i++) B.push([w * (.12 + R() * .76), h * .84, w * (.14 + R() * .12), h * .13]);
      for (let i = 0; i < 3; i++) B.push([w * (R() < .5 ? .02 + R() * .1 : .88 + R() * .1), h * (.62 + R() * .2), h * .12, h * .1]);
    } else {
      const n = 8 + Math.floor(R() * 5);
      for (let i = 0; i < n; i++) B.push([w * (.04 + R() * .92), h * (.36 + R() * .3), w * (.08 + R() * .16), h * (.2 + R() * .2)]);
    }
    const M = 30;   // room beyond the lumps for the body's blur (5–7 px) and the rim strokes
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y, rx, ry] of B) { x0 = Math.min(x0, x - rx); x1 = Math.max(x1, x + rx); y0 = Math.min(y0, y - ry); y1 = Math.max(y1, y + ry); }
    const padX = Math.ceil(M - x0), padY = Math.ceil(M - y0), CW = Math.ceil(x1 - x0) + 2 * M, CH = Math.ceil(y1 - y0) + 2 * M;
    for (const L of B) { L[0] += padX; L[1] += padY; }
    const shape = ctx => { ctx.beginPath(); for (const [x, y, rx, ry] of B) { ctx.moveTo(x + rx, y); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); } ctx.fill(); };
    const [mc, mg] = canvas(CW, CH); mg.filter = `blur(${kind === 'cu' ? 5 : 7}px)`; mg.fillStyle = '#fff'; shape(mg); mg.filter = 'none';
    const [hc, hg] = canvas(CW, CH); hg.fillStyle = '#fff'; shape(hg);                                   // hard mask
    const ak = (kind === 'cu' ? 1 : .45) * Math.max(.6, Math.min(2.4, h / 125)), aw = [K.away[0] * ak, K.away[1] * ak];
    const [lc, lg] = canvas(CW, CH); lg.drawImage(hc, 0, 0); lg.globalCompositeOperation = 'destination-out'; lg.drawImage(hc, aw[0], aw[1]);
    if (kind === 'st') {   // the light catches the deck in places
      const [vc, vg] = canvas(CW, CH); vg.fillStyle = 'rgba(255,255,255,.3)'; vg.fillRect(0, 0, CW, CH);
      for (let k = 0; k < 6; k++) airbrush(vg, padX + R() * w, padY + h * .6, w * (.07 + R() * .12), h * 1.2, '#ffffff', .9);
      lg.globalCompositeOperation = 'destination-in'; lg.drawImage(vc, 0, 0);
    }
    if (lightX != null) {  // the crescent's strength along the bank: full nearest the light, a third of it far away
      const [fc, fg] = canvas(CW, CH), fgr = fg.createLinearGradient(0, 0, CW, 0);
      for (let k = 0; k <= 12; k++) { const x = k / 12 * CW, d = (x - padX - lightX) / 650; fgr.addColorStop(k / 12, `rgba(255,255,255,${(.32 + .68 * Math.exp(-d * d)).toFixed(3)})`); }
      fg.fillStyle = fgr; fg.fillRect(0, 0, CW, CH);
      lg.globalCompositeOperation = 'destination-in'; lg.drawImage(fc, 0, 0);
    }
    const [c, cg] = canvas(CW, CH);
    cg.drawImage(mc, 0, 0); cg.globalCompositeOperation = 'source-in';
    const gr = cg.createLinearGradient(0, padY, 0, padY + h); gr.addColorStop(0, K.top); gr.addColorStop(.55, K.body); gr.addColorStop(1, K.belly ?? mix(K.body, K.lit, .25));
    cg.fillStyle = gr; cg.fillRect(0, 0, CW, CH);
    // light bleeding into the body (soft, as wide as the bank is deep), then the crisp lit crescent
    const tint = (src, col, blur) => { const [tc, tg] = canvas(CW, CH); if (blur) tg.filter = `blur(${blur}px)`; tg.drawImage(src, 0, 0); tg.filter = 'none'; tg.globalCompositeOperation = 'source-in'; tg.fillStyle = col; tg.fillRect(0, 0, CW, CH); return tc; };
    cg.globalCompositeOperation = 'source-atop';
    const soft = tint(lc, K.lit, kind === 'cu' ? Math.max(9, h * (K.softBlur ?? .08)) : 9); cg.globalAlpha = kind === 'cu' ? (K.softA ?? .55) : .4; cg.drawImage(soft, 0, 0); cg.globalAlpha = 1;
    const crisp = tint(lc, kind === 'cu' ? K.lit : mix(K.body, K.lit, .7), 1.2); cg.drawImage(crisp, 0, 0);
    // broken rim strokes inside the lit part
    const [rc, rg] = canvas(CW, CH); rg.strokeStyle = K.rim; rg.lineWidth = 1.3; rg.lineCap = 'round';
    const a0 = Math.atan2(-K.away[1], -K.away[0]);
    for (const [x, y, rx, ry] of B) { if (kind === 'st' || R() < .35) continue; const span = .25 + R() * .4, off = (R() - .5) * .8; rg.beginPath(); rg.ellipse(x, y, rx * .94, ry * .94, 0, a0 + off - span, a0 + off + span); rg.stroke(); }
    rg.globalCompositeOperation = 'destination-in'; rg.drawImage(lc, 0, 0);
    cg.globalCompositeOperation = 'source-over'; cg.globalAlpha = .85; cg.drawImage(rc, 0, 0); cg.globalAlpha = 1;
    const [ec, eg] = canvas(CW, CH);
    const gk = kind === 'cu' ? .5 : .3;
    eg.globalAlpha = K.glow * gk; eg.drawImage(crisp, 0, 0); eg.globalAlpha = K.glow * .6 * gk; eg.drawImage(soft, 0, 0);
    return { c, e: ec, w: CW, h: CH, pad: padX, padX, padY };
  });
}
// The cloud field: far clouds (thin high decks; cumulus banks lower down, lit from below) and near cloud banks above
// the locked framing (the crane passes through them).
const CLOUDS = [
  // [layer, x, y (world, end framing: the sprite's top-left inside its padding), w, h, kind, seed]
  ['far', -60, 30, 660, 84, 'st', 11], ['far', 700, 70, 560, 76, 'st', 12], ['far', 1320, 16, 700, 92, 'st', 13],
  ['far', 40, 178, 600, 128, 'cu', 14], ['far', 940, 196, 520, 112, 'cu', 15], ['far', 1580, 236, 440, 96, 'cu', 16],
  ['far', 520, 312, 380, 70, 'st', 17], ['far', 1160, 348, 320, 60, 'st', 18], ['far', 1760, 112, 420, 80, 'st', 19],
  ['near', -80, -900, 980, 260, 'cu', 21], ['near', 880, -820, 1080, 280, 'cu', 22], ['near', 260, -560, 820, 220, 'cu', 23], ['near', 1260, -500, 860, 230, 'cu', 24],
  ['near', -140, -260, 700, 170, 'cu', 25], ['near', 1460, -230, 700, 170, 'cu', 26], ['near', 640, -330, 600, 140, 'cu', 27],
];
// Build a stage's panorama plates ahead of use (the mountains and middle land, the near land, the city at the given
// damage steps, the far cloud sprites (o.clouds) and the near ones (o.near), the corner boughs), so no frame pays.
export function preloadStage(stage, dmgs = [0], o = {}) {
  const land = stage === 'fallen' ? 'night' : stage;
  mountainPlate(land); midPlate(land); groundPlate(stage);
  for (const d of dmgs) cityPlate(stage, d);
  for (const [ly, x, , w, h, kind, seed] of CLOUDS) if ((ly === 'far' && o.clouds) || (ly === 'near' && o.near)) cloudSprite(seed, w, h, kind, stage, stageSunX(stage) - x);
  for (const sk of ['L', 'R']) branchSprite(sk, stage);
}
export function drawClouds(S, layer, stage, o = {}) {
  const { g, e } = S, dy = o.dy ?? 0, sx = o.sx ?? 0, a = o.a ?? 1;
  for (const [ly, x, y, w, h, kind, seed] of CLOUDS) {
    if (ly !== layer) continue;
    const sp = cloudSprite(seed, w, h, kind, stage, stageSunX(stage) - x);
    const px = wrapX(x + sx * (layer === 'near' ? 1.6 : 1) * (.8 + hash(seed) * .4), -sp.w, W + 240) - sp.padX, py = y + dy - sp.padY;
    if (py > H || py + sp.h < 0) continue;
    g.save(); g.globalAlpha = a; g.drawImage(sp.c, px, py); g.restore();
    e.save(); e.globalAlpha = a; e.globalCompositeOperation = 'lighter'; e.drawImage(sp.e, px, py); e.restore();
  }
}

// ———————————————————————————————— mountains ————————————————————————————————
function ridgeLine(R, keys, iters, rough) {
  let pts = keys.map(p => [p[0], p[1]]);
  for (let it = 0; it < iters; it++) {
    const np = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0];
      np.push([(a[0] + b[0]) / 2 + (R() - .5) * dx * .25, (a[1] + b[1]) / 2 + (R() - .5) * Math.abs(dx) * rough]);
      np.push(b);
    }
    pts = np;
  }
  return pts;
}
const stageSunX = st => st === 'golden' ? PANO.sun[0] : st === 'dusk' ? 330 : st === 'day' ? 900 : 1250;
// One range: a body gradient, soft lit faces (main face + spurs) per peak on the light side, crisp snow caps with a
// lit and a shaded half, soft gullies, haze at the feet, a glowing rim along the ridge near the light.
function mountainRange(g, e, K, R, o) {
  const side = K.side, M = K.mtn;
  const ridge = ridgeLine(R, o.keys, 6, o.rough ?? .36);
  const P = new Path2D(); P.moveTo(ridge[0][0], o.base); ridge.forEach(p => P.lineTo(p[0], p[1])); P.lineTo(ridge[ridge.length - 1][0], o.base); P.closePath();
  const top = Math.min(...ridge.map(p => p[1]));
  const gr = g.createLinearGradient(0, top, 0, o.base); gr.addColorStop(0, o.c0); gr.addColorStop(1, o.c1);
  g.fillStyle = gr; g.fill(P);
  g.save(); g.clip(P);
  const step = 2 ** 6;
  for (let k = 1; k < o.keys.length - 1; k++) {
    if (o.keys[k][1] > o.keys[k - 1][1] || o.keys[k][1] > o.keys[k + 1][1]) continue;
    const ip = k * step, iv = (side > 0 ? k + 1 : k - 1) * step, [px, py] = ridge[ip], fh = o.base - py;
    // the main lit face: from the peak along the ridge to the next valley, back up a wavering fall line
    const fall = []; for (let j = 0; j <= 14; j++) { const u = j / 14; fall.push([px - side * fh * (.2 + .1 * Math.sin(u * 5 + k)) * u + (R() - .5) * 8 * (j > 0 && j < 14), py + fh * u]); }
    const face = []; for (let i = ip; side > 0 ? i <= iv : i >= iv; i += side > 0 ? 1 : -1) face.push(ridge[i]);
    face.push([ridge[iv][0], o.base]); for (let j = 14; j >= 0; j--) face.push(fall[j]);
    const lg = g.createLinearGradient(0, py, 0, o.base); lg.addColorStop(0, o.lit); lg.addColorStop(.55, rgba(o.lit, .5)); lg.addColorStop(1, rgba(o.lit, 0));
    g.save(); g.filter = 'blur(1.4px)'; g.fillStyle = lg; g.beginPath(); face.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fill(); g.restore();
    // spurs: darker ribs inside the lit face, catching less light (painted with the body colour)
    for (let sp = 0; sp < 2; sp++) {
      const u0 = .25 + R() * .3, [sx0, sy0] = fall[Math.round(u0 * 14)], len = fh * (.35 + R() * .3);
      const rib = [[sx0, sy0], [sx0 + side * len * .35, sy0 + len * .5], [sx0 + side * len * .5, sy0 + len], [sx0 + side * len * .2, sy0 + len], [sx0 + side * 3, sy0 + len * .4]];
      g.save(); g.filter = 'blur(1px)'; fillPts(g, rib, rgba(o.c0, .35)); g.restore();
    }
    // soft gullies on the shade side
    g.save(); g.filter = 'blur(1.5px)'; g.strokeStyle = rgba(M.gully, .35); g.lineWidth = 2.2;
    for (let j = 0; j < 4; j++) { const gx = px - side * (10 + R() * fh * .5), gy = py + 14 + R() * fh * .25; g.beginPath(); g.moveTo(gx, gy); g.quadraticCurveTo(gx - side * 6, gy + 20, gx - side * (4 + R() * 10), gy + 34 + R() * 40); g.stroke(); }
    g.restore();
    // snow cap
    if (o.snow && py < o.snow) {
      const span = Math.min(step * .9, 50), cap = [], under = [];
      const depth = (o.snow - py) * .55 + 10;
      for (let i = Math.max(0, ip - span); i <= Math.min(ridge.length - 1, ip + span); i++) {
        const [x, y] = ridge[i], fade = 1 - Math.abs(i - ip) / span;
        if (y > py + depth * .9) continue;
        cap.push([x, y - 1]); under.push([x, Math.min(o.base, y + depth * Math.pow(fade, .7) * (.55 + R() * .55))]);
      }
      if (cap.length > 2) {
        const snowP = [...cap, ...under.reverse()];
        fillPts(g, snowP, M.snowS);
        g.save(); g.beginPath(); face.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.clip(); fillPts(g, snowP, M.snow); g.restore();
        // crisp highlight along the lit snow ridge
        strokePts(g, cap.filter(p => (p[0] - px) * side >= 0), rgba(M.rim, .8), 1.2);
      }
    }
  }
  vgrad(g, 0, top, 1920, o.base - top, [[0, rgba(K.haze, 0)], [.5, rgba(K.haze, o.haze * .3)], [1, rgba(K.haze, o.haze)]]);
  g.restore();
  if (o.rimAt) {
    const [sx, sw, ra] = o.rimAt;
    for (let i = 1; i < ridge.length; i++) {
      const d = Math.abs(ridge[i][0] - sx) / sw; if (d > 1) continue;
      const a = Math.pow(1 - d, 1.6) * (ra ?? 1);
      g.strokeStyle = rgba(M.rim, .95 * a); g.lineWidth = 2;
      g.beginPath(); g.moveTo(ridge[i - 1][0], ridge[i - 1][1]); g.lineTo(ridge[i][0], ridge[i][1]); g.stroke();
      if (e) { e.strokeStyle = rgba(M.rim, .85 * a); e.lineWidth = 4; e.beginPath(); e.moveTo(ridge[i - 1][0], ridge[i - 1][1]); e.lineTo(ridge[i][0], ridge[i][1]); e.stroke(); }
    }
  }
  return ridge;
}
export function mountainPlate(stage) {
  return asset(`aur:mtn:${stage}`, () => {
    const K = KEY[stage], P = plate(1920, 560, 0, 240), { g, e } = P, M = K.mtn, sunX = stageSunX(stage);
    const moon = stage === 'night' || stage === 'fallen';
    mountainRange(g, e, K, rng(52), { keys: [[-40, 470], [120, 368], [290, 436], [470, 312], [640, 414], [800, 356], [960, 440], [1110, 342], [1270, 428], [1350, 474], [1440, 458], [1560, 344], [1720, 414], [1850, 336], [1980, 424]],
      base: 596, c0: M.far, c1: M.farBase, lit: M.lit, snow: 404, haze: .92, rough: .34, rimAt: stage === 'day' ? null : [sunX, moon ? 300 : 360, moon ? .6 : 1] });
    mountainRange(g, e, K, rng(53), { keys: [[-40, 524], [140, 480], [330, 516], [520, 468], [700, 522], [900, 484], [1080, 528], [1250, 494], [1400, 530], [1580, 478], [1760, 516], [1980, 472]],
      base: 604, c0: M.near, c1: M.nearBase, lit: M.litNear, haze: .8, rough: .3, rimAt: null });
    // the hazy plain continues under the ranges' feet (hidden by the middle land in the locked framing; the crane's
    // parallax opens a strip of it)
    vgrad(g, 0, 598, 1920, 202, [[0, mix(M.nearBase, K.haze, .55)], [1, mix(K.land.b[1], K.haze, .3)]]);
    // the light's haze glowing over the feet of the range
    if (!moon) { g.save(); g.globalCompositeOperation = 'source-atop'; airbrush(g, sunX, 560, 520, 90, K.sun.glow, .35); g.restore(); }
    return P;
  });
}

// ———————————————————————————————— the middle land (plains, woods, the far river) ————————————————————————————————
function riverPts(a, b) { return PANO.river.filter(p => p[1] >= a && p[1] <= b); }
const riverW = y => 2 + Math.max(0, y - 576) * .17;
function riverPath(pts, wf = riverW) {
  const L = [], Rr = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = wf(pts[i][1]) / 2;
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rr.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return path([...L, ...Rr.reverse()]);
}
// a patch of woodland along a contour: dark masses, a lit crown on the light side, crisp dabs
function woods(g, pts, i0, i1, size, rows, C, side, R, haze, ha) {
  const dark = mix(C.forest, haze, ha), mid = mix(mix(C.forest, C.forestLit, .42), haze, ha), lit = mix(C.forestLit, haze, ha * .8);
  const a = Math.max(0, i0), b = Math.min(pts.length - 1, i1); if (b - a < 2) return;
  // crowns scattered in an irregular patch below the crest, thinning toward its ends; far crowns first
  const crowns = [], n = Math.round((b - a) * (1.2 + rows * .9));
  for (let k = 0; k < n; k++) {
    const u = R(), [x, y] = pts[Math.round(lerp(a, b, u))], edge = Math.pow(Math.sin(u * Math.PI), .6);
    crowns.push([x + (R() - .5) * 8, y + R() * size * (rows + .5) * edge, size * (.45 + R() * .55) * (.45 + .55 * edge)]);
  }
  crowns.sort((p, q) => p[1] - q[1]);
  for (const [x, y, r] of crowns) blob(g, x - side * r * 1.3, y + r * .55, r * 1.4, r * .38, rgba(dark, .3));
  for (const [x, y, r] of crowns) {
    blob(g, x, y, r, r * .86, dark);
    blob(g, x + side * r * .28, y - r * .3, r * .6, r * .5, mid);
    if (r > 2.5 && R() < .5) blob(g, x + side * r * .46, y - r * .48, r * .26, r * .2, lit);
  }
}
export function midPlate(stage) {
  return asset(`aur:mid:${stage}`, () => {
    const K = KEY[stage], P = plate(1920, 780, 0, 520), { g, e } = P, R = rng(61), Ld = K.land, side = K.side, sunX = stageSunX(stage);
    const bands = [[566, 4, 0, .55], [586, 8, 1, .42], [614, 13, 2, .3], [654, 18, 3, .2], [706, 22, 4, .12], [778, 26, 5, .05], [868, 30, 6, 0], [972, 34, 6, 0]];
    for (const [y0, amp, ci, ha] of bands) {
      const ph1 = R() * 9, ph2 = R() * 9, pts = [];
      for (let x = -20; x <= 1940; x += 8) pts.push([x, y0 + Math.sin(x * .004 + ph1) * amp + Math.sin(x * .013 + ph2) * amp * .4]);
      const B = new Path2D(); B.moveTo(-20, 1300); pts.forEach(p => B.lineTo(p[0], p[1])); B.lineTo(1940, 1300); B.closePath();
      const col = Ld.b[Math.min(6, ci)];
      g.fillStyle = col; g.fill(B);
      // a soft lit crest on the light side of each swell
      g.save(); g.clip(B); g.filter = 'blur(3px)';
      g.strokeStyle = rgba(mix(col, Ld.lit, .6), .7); g.lineWidth = 6;
      g.beginPath(); pts.forEach((p, i) => { const sl = i ? (p[1] - pts[i - 1][1]) * side : 0; if (sl < 0) { g.moveTo(pts[i - 1][0], pts[i - 1][1] + 3); g.lineTo(p[0], p[1] + 3); } }); g.stroke();
      g.filter = 'none';
      // fields on the nearer bands: soft patchwork
      if (ci >= 3) for (let k = 0; k < 14; k++) {
        const fx = R() * 1920, fy = y0 + 10 + R() * 50, fw = 70 + R() * 170, fh = 12 + R() * 14 + ci * 4;
        g.fillStyle = rgba(Ld.field[Math.floor(R() * Ld.field.length)], .42 - ha * .3);
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + fw, fy - 4); g.lineTo(fx + fw + 16, fy + fh); g.lineTo(fx + 8, fy + fh + 4); g.closePath(); g.fill();
      }
      g.restore();
      // woods in patches along the crest
      let i = Math.floor(R() * 12);
      while (i < pts.length) {
        const len = 6 + Math.floor(R() * (ci < 2 ? 30 : 22));
        if (R() < .62) woods(g, pts, i, i + len, 2 + ci * 1.7, 1 + Math.floor(R() * (ci < 3 ? 2 : 3)), Ld, side, R, K.haze, ha);
        i += len + 4 + Math.floor(R() * 26);
      }
      // a village now and then: white houses with blue roofs
      if (ci >= 3 && ci <= 5) for (let v = 0; v < 2; v++) {
        const vx = 60 + R() * 1800, vi = Math.round((vx + 20) / 8);
        if (Math.abs(vx - 800) < 560) continue;
        for (let h = 0; h < 7; h++) {
          const hx = vx + (R() - .5) * 46, hy = pts[Math.min(pts.length - 1, vi)][1] + 4 + R() * 10, hw = 3 + ci * .8;
          fillPts(g, [[hx, hy], [hx + hw, hy], [hx + hw, hy - hw * .8], [hx, hy - hw * .8]], mix(K.wall.half, K.haze, ha));
          fillPts(g, [[hx - .6, hy - hw * .8], [hx + hw + .6, hy - hw * .8], [hx + hw * .5, hy - hw * 1.4]], mix(K.roof.half, K.haze, ha));
        }
      }
    }
    // the far river: a bright thread reflecting the sky, sunlit under the sun
    const rpp = riverPts(560, 830), rp = riverPath(rpp);
    g.fillStyle = K.water.far; g.fill(rp);
    g.save(); g.clip(rp); vgrad(g, 0, 560, 1920, 280, [[0, mix(K.water.far, K.haze, .3)], [1, K.water.near]]);
    airbrush(g, sunX, 640, 200, 160, K.water.glint, stage === 'night' || stage === 'fallen' ? .3 : .7);
    g.restore();
    strokePts(g, rpp.map(([x, y]) => [x - riverW(y) / 2 - .5, y + .5]), rgba(K.water.bank, .35), 1.4);
    // aerial perspective: everything near the horizon dissolves into the light
    g.save(); g.globalCompositeOperation = 'source-atop'; vgrad(g, 0, 556, 1920, 240, [[0, rgba(K.haze, .62)], [.4, rgba(K.haze, .22)], [1, rgba(K.haze, 0)]]); g.restore();
    if (stage !== 'night' && stage !== 'fallen') { g.save(); g.globalCompositeOperation = 'source-atop'; airbrush(g, sunX, 600, 700, 180, K.sun.glow, .3); g.restore(); }
    return P;
  });
}

// ———————————————————————————————— the near land: meadows, orchards, the river, the road ————————————————————————————————
export function groundPlate(stage) {
  return asset(`aur:ground:${stage}`, () => {
    const K = KEY[stage], P = plate(1920, 440, 0, 760), { g, e } = P, R = rng(71), Ld = K.land, side = K.side, sunX = stageSunX(stage);
    const fallen = stage === 'fallen', dark = stage === 'night' || fallen;
    // the top edge: a hedge-and-tree line hiding the hill's foot, rising to the right meadows
    const edgeY = x => x < 300 ? 822 - (300 - x) * .05 : x < 1380 ? 850 + Math.sin(x * .02) * 3 : 850 - Math.min(72, (x - 1380) * .22);
    const edge = []; for (let x = -10; x <= 1930; x += 8) edge.push([x, edgeY(x)]);
    const G = new Path2D(); G.moveTo(-10, 1210); edge.forEach(p => G.lineTo(p[0], p[1])); G.lineTo(1930, 1210); G.closePath();
    const gr = g.createLinearGradient(0, 780, 0, 1200); gr.addColorStop(0, Ld.b[4]); gr.addColorStop(.35, Ld.b[5]); gr.addColorStop(1, mix(Ld.b[6], K.hill.deep, .35));
    g.fillStyle = gr; g.fill(G);
    g.save(); g.clip(G);
    // fields: broad, soft-edged patches in perspective (left and right of the river and the road)
    const rows = [[790, 34], [826, 44], [872, 56], [930, 70], [1002, 88], [1092, 110]];
    for (const [fy, fh] of rows) {
      let fx = -60 + R() * 80;
      while (fx < 1980) {
        const fw = 160 + R() * 260 + fh * 2.2, col = Ld.field[Math.floor(R() * Ld.field.length)];
        if (!(fx + fw > 330 && fx < 1250 && fy < 880)) {
          const fg = g.createLinearGradient(0, fy, 0, fy + fh);
          fg.addColorStop(0, rgba(mix(col, K.haze, .25), .55)); fg.addColorStop(1, rgba(col, .4));
          g.fillStyle = fg; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + fw, fy - 3); g.lineTo(fx + fw + fh * .45, fy + fh); g.lineTo(fx + fh * .15, fy + fh + 3); g.closePath(); g.fill();
          if (R() < .45) {   // furrows
            g.strokeStyle = rgba(mix(col, Ld.forest, .4), .22); g.lineWidth = 1;
            for (let k = 1; k < 7; k++) { const u = k / 7; g.beginPath(); g.moveTo(lerp(fx, fx + fh * .15, u), lerp(fy, fy + fh + 3, u)); g.lineTo(lerp(fx + fw, fx + fw + fh * .45, u), lerp(fy - 3, fy + fh, u)); g.stroke(); }
          }
        }
        fx += fw + 4;
      }
      // a hedgerow along some field edges
      let hx = -20; while (hx < 1960) { const len = 40 + R() * 200; if (R() < .5) for (let x = hx; x < hx + len; x += 5 + R() * 4) { const r = 2 + fh * .045 + R() * 1.5; blob(g, x, fy + R() * 2, r, r * .7, Ld.forest); blob(g, x + side * r * .3, fy - r * .35, r * .5, r * .35, Ld.forestLit); } hx += len + 30 + R() * 120; }
    }
    // the light across the meadows from its side; morning shade on the far side
    const lw = g.createLinearGradient(side > 0 ? 1920 : 0, 0, side > 0 ? 0 : 1920, 0);
    lw.addColorStop(0, rgba(Ld.lit, dark ? .12 : .42)); lw.addColorStop(.55, rgba(Ld.lit, .08)); lw.addColorStop(1, rgba(K.hill.deep, dark ? 0 : .18));
    g.fillStyle = lw; g.fillRect(0, 760, 1920, 450);
    if (!dark) airbrush(g, sunX, 800, 520, 120, K.sun.glow, .22);
    g.restore();
    // the near river with the light's reflection
    const rpts = riverPts(780, 1200), rp = riverPath(rpts);
    g.fillStyle = K.water.near; g.fill(rp);
    g.save(); g.clip(rp);
    vgrad(g, 0, 780, 1920, 420, [[0, K.water.far], [.45, K.water.near], [1, K.water.deep]]);
    airbrush(g, sunX - 30, 830, 300, 110, K.water.glint, dark ? .22 : .6);
    // reflected bank shadows and ripples
    for (let i = 0; i < 120; i++) { const p = rpts[Math.floor(R() * (rpts.length - 1))]; const y = p[1] + R() * 24, x = p[0] + (R() - .5) * riverW(y) * .9; g.fillStyle = rgba(R() < .7 ? K.water.glint : K.water.deep, .18 + R() * .22); g.fillRect(x, y, 4 + R() * 20, 1.2); }
    g.restore();
    const bankL = rpts.map(([x, y]) => [x - riverW(y) / 2, y]), bankR = rpts.map(([x, y]) => [x + riverW(y) / 2, y]);
    strokePts(g, bankL, K.water.bank, 3.2); strokePts(g, bankR, K.water.bank, 2.6); strokePts(g, bankR.map(([x, y]) => [x + 2.5, y - 2]), rgba(Ld.lit, .45), 1.4);
    // reeds along the banks
    for (let i = 0; i < 90; i++) { const b = R() < .5 ? bankL : bankR, k = Math.floor(R() * (b.length - 1)), u = R(); const x = lerp(b[k][0], b[k + 1][0], u), y = lerp(b[k][1], b[k + 1][1], u), l = 3 + (y - 780) * .03;
      g.strokeStyle = rgba(R() < .5 ? Ld.forest : Ld.forestLit, .8); g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 3, y - l); g.stroke(); }
    // the road from the city's gate down toward the viewer, over a stone bridge
    if (!fallen) {
      const road = [[800, 822], [812, 846], [840, 878], [880, 912], [916, 946], [954, 984], [1000, 1030], [1052, 1080], [1110, 1140], [1160, 1210]];
      const rw = y => 6 + (y - 820) * .15;
      const rL = road.map(([x, y]) => [x - rw(y) / 2, y]), rR = road.map(([x, y]) => [x + rw(y) / 2, y]);
      fillPts(g, [...rL, ...rR.slice().reverse()], K.road.shade);
      fillPts(g, [...road.map(([x, y]) => [x - rw(y) * .1, y]), ...rR.slice().reverse()], K.road.lit);
      strokePts(g, rL, rgba(K.hill.deep, .5), 1.2);
      const bx = 932, by = 966, bw = 104;
      fillPts(g, [[bx - bw / 2 - 16, by - 14], [bx + bw / 2 + 20, by - 22], [bx + bw / 2 + 24, by + 6], [bx - bw / 2 - 12, by + 14]], tone(K.wall, dot3(K.L, [0, 0, 1])));
      for (let k = 0; k < 3; k++) { const ax = bx - bw / 2 + 12 + k * 38; g.fillStyle = mix(K.water.deep, K.hill.deep, .4); g.beginPath(); g.ellipse(ax + 8, by + 12 - k * 2.8, 13, 15, 0, Math.PI, 0); g.fill(); }
      fillPts(g, [[bx - bw / 2 - 16, by - 20], [bx + bw / 2 + 20, by - 28], [bx + bw / 2 + 20, by - 22], [bx - bw / 2 - 16, by - 14]], K.wall.lit);
      for (let k = 0; k < 11; k++) { const u = k / 10; g.fillStyle = K.wall.shade; g.fillRect(lerp(bx - bw / 2 - 14, bx + bw / 2 + 18, u), lerp(by - 26, by - 34, u), 2.2, 7); }
      strokePts(g, [[bx - bw / 2 - 16, by - 27], [bx + bw / 2 + 20, by - 35]], K.wall.hi, 1.6);
    }
    // orchards: rows of blossoming trees on the left, long shadows away from the light
    const tc = fallen ? { dark: '#1a0512', mid: '#3e0c22', lit: '#6c1a37' } : stage === 'golden' || stage === 'day' ? K.blossom : K.tree;
    const orch = [];
    for (let row = 0; row < 6; row++) {
      const y = 846 + row * row * 6.5 + row * 14, n = 8 - Math.floor(row / 2);
      for (let k = 0; k < n; k++) { if (R() < .18) continue; orch.push([10 + k * (74 + row * 22) + (row % 2) * 36 + (R() - .5) * 22, y + (R() - .5) * 6, (10 + row * 4) * (.8 + R() * .4)]); }
    }
    const [, orchSink] = canvas(1, 1);
    orch.forEach(([x, y, r], i) => {
      if (x > 600 - (y - 850) * .5) return;
      blob(g, x - side * r * 1.5, y + r * .25, r * 1.9, r * .32, rgba(K.hill.deep, dark ? .3 : .42));
      // fallen: the corruption's trees, as on Feilheim's mound (a gnarled trunk, bare limbs, a broken crimson crown:
      // the crowns stopped at various sizes, so the limbs show through)
      // (the blossom's draws still run, on a scratch canvas, so every later element of the plate keeps its place in each stage)
      if (fallen) { crimsonTree(g, null, x, y + r * .1, r / 40, .66 + .3 * ((i * .618) % 1), 700 + i); foliage(orchSink, x, y - r * .75, r, tc, R, side, { n: 6, strokes: false }); return; }
      g.fillStyle = mix('#5a3a34', K.hill.deep, dark ? .6 : 0); g.fillRect(x - r * .09, y - r * .45, r * .18, r * .7);
      foliage(g, x, y - r * .75, r, tc, R, side, { n: 6, strokes: false });
    });
    // trees and copses on the right meadows
    for (let i = 0; i < 14; i++) {
      const x = 1240 + R() * 690, y = 812 + R() * 250, r = 7 + (y - 780) * .05 + R() * 5;
      if (Math.abs(x - (1440 - (y - 800) * 1.55)) < 80) continue;
      blob(g, x - side * r * 1.6, y + r * .3, r * 1.9, r * .3, rgba(K.hill.deep, .4));
      for (let k = 0; k < (R() < .4 ? 3 : 1); k++) foliage(g, x + k * r * 1.1, y - r * .6 + k * 2, r * (1 - k * .15), K.tree, R, side, { n: 5 });
    }
    // the tree line along the top edge
    for (const [x, y] of edge) { if (R() < .3) continue; const r = 4 + R() * 6 + (x > 1380 ? 2 : 0); foliage(g, x + R() * 6, y + 2, r, K.tree, R, side, { n: 3, strokes: false }); }
    // the foreground: a grassy rise in shadow across the bottom frames the valley (and keeps the captions legible)
    const bank = []; for (let x = -10; x <= 1930; x += 12) bank.push([x, 1046 + Math.sin(x * .006 + 1) * 14 + Math.sin(x * .021) * 6]);
    const BK = new Path2D(); BK.moveTo(-10, 1210); bank.forEach(p => BK.lineTo(p[0], p[1])); BK.lineTo(1930, 1210); BK.closePath();
    const bg2 = g.createLinearGradient(0, 1030, 0, 1100); bg2.addColorStop(0, mix(Ld.b[6], K.hill.deep, .45)); bg2.addColorStop(1, mix(Ld.b[6], K.hill.deep, .8));
    g.fillStyle = bg2; g.fill(BK);
    strokePts(g, bank.filter(p => (p[0] - 960) * side > -200), rgba(Ld.lit, dark ? .25 : .55), 1.6);
    for (let i = 0; i < 160; i++) { const [bx, by] = bank[Math.floor(R() * bank.length)]; const l = 6 + R() * 12; g.strokeStyle = rgba(R() < .4 ? Ld.lit : mix(Ld.forest, K.hill.deep, .3), .7); g.lineWidth = 1.3; g.beginPath(); g.moveTo(bx, by + 4); g.quadraticCurveTo(bx + side * l * .2, by - l * .5, bx + side * l * .45, by - l); g.stroke(); }
    // the meadow below (the caption zone: texture only): grass strokes, a few flowers
    for (let i = 0; i < 700; i++) {
      const x = R() * 1920, y = 1010 + R() * 190, l = 3 + (y - 1000) * .05;
      g.strokeStyle = rgba(R() < .45 ? Ld.lit : Ld.forest, .3); g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + side * l * .3, y - l); g.stroke();
    }
    if (!dark) for (let i = 0; i < 140; i++) { const x = R() * 1920, y = 970 + R() * 220; g.fillStyle = rgba(R() < .6 ? K.blossom.lit : '#ffe8a0', .7); g.fillRect(x, y, 2.2, 1.6); }
    return P;
  });
}


// ———————————————————————————————— foreground blossom branches (cels) ————————————————————————————————
// A branch sprite (painted as a cel: flat fills, hard shadows, coloured lines). side 'L' enters the top-left corner,
// 'R' the top-right. Stage: 'golden' blossom, 'dusk' backlit blossom, 'night' bare, 'fallen' crimson leaves.
const BR = {
  L: { w: 820, h: 560, pivot: [-30, -40], seed: 91, main: [[-30, -40], [90, 40], [210, 92], [330, 120], [460, 150], [600, 168], [760, 172]], subs: [[2, [[240, 60], [300, 10], [360, -20]]], [3, [[400, 230], [470, 300], [560, 350]]], [4, [[560, 100], [640, 70]]], [1, [[120, 140], [160, 230], [230, 300]]], [5, [[660, 230], [720, 290]]]] },
  R: { w: 760, h: 520, pivot: [790, -40], seed: 93, main: [[790, -40], [680, 50], [560, 96], [440, 124], [300, 150], [160, 160], [40, 150]], subs: [[2, [[500, 40], [440, -10]]], [3, [[380, 220], [320, 300], [250, 340]]], [1, [[640, 160], [600, 250], [560, 310]]], [4, [[200, 90], [120, 60]]]] },
};
function branchSprite(sideKey, stage) {
  if (stage === 'day') return branchSprite(sideKey, 'golden');   // the same blossoming boughs at noon
  return asset(`aur:branch:${sideKey}:${stage}`, () => {
    const B = BR[sideKey], [c, g] = canvas(B.w, B.h), R = rng(B.seed);
    const K = KEY[stage === 'fallen' ? 'fallen' : stage];
    const light = stage === 'dusk' ? -1 : 1;
    const bark = stage === 'golden' ? { f: '#6e4a4e', s: '#432a3a', h: '#c08a78', l: '#2e1a26' }
      : stage === 'dusk' ? { f: '#3a2638', s: '#24162a', h: '#ff9a6a', l: '#180c1a' }
        : { f: '#232842', s: '#141830', h: '#8a9ad0', l: '#0a0c1c' };
    const bloom = stage === 'golden' ? { f: '#ffd6e0', s: '#e898b0', h: '#ffffff', l: '#b0607a', c: '#ffcf6a' }
      : stage === 'dusk' ? { f: '#f0a0a0', s: '#8a4a6a', h: '#ffd0a0', l: '#4a2440', c: '#ffb060' } : null;
    const leaf = stage === 'fallen' ? { f: '#8a1a34', s: '#3e0a1c', h: '#d0587a', l: '#24060f' } : stage === 'golden' ? { f: '#8aa858', s: '#55703e', h: '#d8e08a', l: '#2e4020' } : null;
    const limb = (pts, w0, w1) => {
      const L = [], Rr = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        const w = lerp(w0, w1, i / (pts.length - 1)) / 2 * (1 + .15 * Math.sin(i * 2.3));
        L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rr.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
      }
      cel(g, [...L, ...Rr.reverse()], { f: bark.f, s: bark.s, so: [0, -4], h: bark.h, ho: [light * 2, 3], l: bark.l, lw: 2.2 });
    };
    limb(B.main, 46, 8);
    for (const [i0, pts] of B.subs) limb([B.main[i0], ...pts], 16, 4);
    // twigs + blossom clusters (or leaves) along the limbs
    const ends = [B.main[B.main.length - 1], ...B.subs.map(s => s[1][s[1].length - 1]), ...B.subs.map(s => s[1][0]), B.main[3], B.main[4], B.main[5]];
    for (const [ex, ey] of ends) {
      const n = 5 + Math.floor(R() * 6);
      for (let k = 0; k < n; k++) {
        const a = R() * TAU, d = 6 + R() * 34, fx = ex + Math.cos(a) * d, fy = ey + Math.sin(a) * d * .8;
        if (bloom) {
          const r = 8 + R() * 6, rot = R() * TAU;
          const petals = [];
          for (let p = 0; p < 5; p++) { const pa = rot + p * TAU / 5; petals.push([fx + Math.cos(pa) * r * .55, fy + Math.sin(pa) * r * .55, r * .5]); }
          for (const [px, py, pr] of petals) { const pp = new Path2D(); pp.ellipse(px, py, pr, pr * .82, Math.atan2(py - fy, px - fx), 0, TAU); cel(g, pp, { f: bloom.f, s: bloom.s, so: [light * 2.4, 2.4], l: bloom.l, lw: 1.1 }); }
          blob(g, fx, fy, r * .2, r * .2, bloom.c);
          g.fillStyle = bloom.h; g.beginPath(); g.arc(fx - light * r * .35, fy - r * .35, r * .14, 0, TAU); g.fill();
        } else if (leaf) {
          const r = 9 + R() * 7, rot = R() * TAU, lp = [];
          lp.push([fx, fy], [fx + Math.cos(rot - .4) * r, fy + Math.sin(rot - .4) * r], [fx + Math.cos(rot) * r * 1.8, fy + Math.sin(rot) * r * 1.8, 1], [fx + Math.cos(rot + .4) * r, fy + Math.sin(rot + .4) * r]);
          cel(g, lp, { f: leaf.f, s: leaf.s, so: [light * 2, 2], h: leaf.h, ho: [-light * 1.5, -1.5], l: leaf.l, lw: 1.1 });
        } else {
          // bare twigs
          g.strokeStyle = bark.f; g.lineWidth = 2; g.beginPath(); g.moveTo(ex, ey); g.lineTo(fx, fy); g.stroke();
        }
      }
    }
    if (stage !== 'golden') {   // the backlit rim
      g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .9;
      const rimC = stage === 'dusk' ? '#ffb070' : '#b8c8ff';
      const [mc, mg] = canvas(B.w, B.h); mg.drawImage(c, 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.restore();
      const [rc, rg] = canvas(B.w, B.h); rg.drawImage(mc, 0, 0); rg.globalCompositeOperation = 'source-in'; rg.fillStyle = rimC; rg.fillRect(0, 0, B.w, B.h);
      rg.globalCompositeOperation = 'destination-out'; rg.drawImage(mc, light * 3, 3);
      g.drawImage(rc, 0, 0);
    }
    return { c, w: B.w, h: B.h, pivot: B.pivot };
  });
}
// Draw the two corner branches. slide 0..1 (0 = above the frame, 1 = settled), dy = px below the settled place (a
// near plane drifting with a camera move), t = time (sway on twos), stage weights {golden: 1} etc. Drawn through
// celLayer so they block the glow behind them.
export function drawBranches(S, o = {}) {
  const slide = o.slide ?? 1; if (slide <= 0) return;
  const sway = Math.sin(f12(o.t ?? 0) / 12 * 1.7) * .012, sway2 = Math.sin(f12(o.t ?? 0) / 12 * 1.4 + 1) * .01;
  const st = o.stages ?? { golden: 1 };
  celLayer(S, c => {
    for (const [sk, a] of Object.entries(st)) {
      if (a <= 0) continue;
      c.globalAlpha = a;
      for (const sideKey of ['L', 'R']) {
        const sp = branchSprite(sideKey, sk), off = (1 - smooth(slide)) * (sideKey === 'L' ? 360 : 330);
        const px = sideKey === 'L' ? -60 : W - sp.w + 70, py = -70 - off + (o.dy ?? 0);
        c.save(); c.translate(px + sp.pivot[0], py + sp.pivot[1]); c.rotate(sideKey === 'L' ? sway : -sway2); c.drawImage(sp.c, -sp.pivot[0], -sp.pivot[1]); c.restore();
      }
    }
    c.globalAlpha = 1;
  });
}

// ———————————————————————————————— little life: birds, pennants, glints ————————————————————————————————
// A bird in 4 drawings (d: 0 up, 1 mid, 2 down, 3 mid); (x, y) body; s scale; col fill.
export function bird(g, x, y, s, d, col) {
  const wy = [-1, -.15, .75, -.15][d % 4] * 7 * s, wx = 10 * s;
  g.fillStyle = col; g.beginPath();
  g.moveTo(x - wx, y + wy); g.quadraticCurveTo(x - wx * .45, y - 2.4 * s + wy * .25, x - 1.2 * s, y - .6 * s);
  g.lineTo(x + 1.6 * s, y - .9 * s);
  g.quadraticCurveTo(x + wx * .45, y - 2.4 * s + wy * .25, x + wx, y + wy);
  g.quadraticCurveTo(x + wx * .35, y + 1.4 * s + wy * .15, x, y + 1.8 * s);
  g.quadraticCurveTo(x - wx * .35, y + 1.4 * s + wy * .15, x - wx, y + wy);
  g.fill();
}
// The flock crossing the panorama: tq = time on twos (s) since it entered, dy = layer offset
// drawFlock(S, tq, dy, o): tq = seconds since the flock entered, raw (the birds travel on ones); each bird's wing
// drawing steps on twos (floor(tq·12)).
export function drawFlock(S, tq, dy, o = {}) {
  const { g } = S, n = o.n ?? 8, col = o.col ?? '#3a2a4e', R = rng(o.seed ?? 404);
  for (let i = 0; i < n; i++) {
    const fx = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 26 + R() * 10, fy = Math.ceil(i / 2) * 15 + R() * 8;
    const x = (o.x0 ?? 2000) - tq * (o.v ?? 330) + Math.abs(fx) * 1.2 + i * 4, y = (o.y0 ?? 360) + fy + Math.sin(tq * 1.3 + i) * 6 - tq * 12 + dy;
    const d = Math.floor(tq * 12 + i * 1.7) % 4;
    bird(g, x, y, (o.s ?? 1) * (.85 + R() * .3), d, col);
  }
}
// A small swallow-tailed pennant streaming from a pole tip (x, y), s = scale; ph = phase (cycle on twos)
export function pennant(g, x, y, s, ph, col = '#5aa6e4', dark = '#2c5a9a') {
  const L = 24 * s, h = 7 * s, pts = [], bot = [];
  for (let i = 0; i <= 6; i++) { const u = i / 6, wv = Math.sin(u * 4.5 - ph) * 2.2 * s * u; pts.push([x + L * u, y + wv - h * .5 * (1 - u * .35)]); bot.push([x + L * u, y + wv + h * .5 * (1 - u * .35)]); }
  const tail = [x + L * .8, y + Math.sin(3.6 - ph) * 2 * s];
  const P = [...pts, tail, ...bot.reverse()];
  fillPts(g, P, col);
  g.strokeStyle = dark; g.lineWidth = Math.max(.6, s * .9); g.beginPath(); g.moveTo(x, y - 5 * s); g.lineTo(x, y + 4 * s); g.stroke();
}
// River glints that twinkle on twos: dense under the light's reflection axis (lx), sparse elsewhere
export function drawGlints(S, dyMid, dyGround, t, o = {}) {
  const { g, e } = S, lx = o.lx ?? PANO.sun[0], d = f12(t) % 4, a = o.a ?? 1, col = o.col ?? '#fff6d0';
  const pts = PANO.river; if (a <= 0) return;
  for (let i = 0; i < 150; i++) {
    const k = Math.floor(hash(i * 3.7) * (pts.length - 1)), u = hash(i * 9.1), p0 = pts[k], p1 = pts[k + 1];
    const y = lerp(p0[1], p1[1], u), x = lerp(p0[0], p1[0], u) + (hash(i * 5.3) - .5) * riverW(y) * .8;
    const near = Math.exp(-Math.pow((x - lx) / 170, 2));
    if (hash(i * 13.7 + d * 31.1) > .25 + near * .6) continue;
    const w = (3 + hash(i * 2.2) * 9) * (1 + near) * (.5 + (y - 560) / 500), bright = (.35 + .65 * near) * a;
    const dy = y < 800 ? dyMid : dyGround;
    g.fillStyle = rgba(col, bright); g.fillRect(x - w / 2, y + dy, w, 1.4 + near);
    e.fillStyle = rgba(col, bright * .8); e.fillRect(x - w / 2 - 1, y + dy - 1, w + 2, 3 + near);
  }
}

// ———————————————————————————————— the panorama, composed ————————————————————————————————
// st (all optional): {
//   c: crane 0..1 (1 = the locked panorama), t: time (cycles), sky: 0..3 (golden → day → dusk → night),
//   sun: [x, y] world (null = none), sunA, sunCol, moon: [x, y, r], moonA, moonGlow (its bloom, 1), stars 0..1, rays 0..1,
//   cloudX: px of drift, clouds: { golden: w, day: w, dusk: w, night: w } colour stages (weights), near clouds a,
//   land: { golden|day|dusk|night|fallen: w } mountains + middle land, ground: { ...: w },
//   city: [[plateKey, alpha], ...] e.g. [['golden:0', 1]], extra(S, dyCity) drawn after the city,
//   branches: { slide 0..1, stages: {...} }, birds: tq (time on twos since the flock entered) or null,
//   pennants: true (intact city only), glints 0..1, glintX, shadows: [{x, a}] cloud shadows sweeping the land }
export function panorama(S, st = {}) {
  const c = st.c ?? 1, t = st.t ?? 0;
  const dy = k => craneDy(k, c);
  // sky
  drawSky(S, skyStops(st.sky ?? 0), dy('sky'), { horizonGlow: st.horizonGlow ?? .45, horizonCol: st.horizonCol, stars: st.stars ?? 0, t });
  if (st.moon) drawMoon(S, st.moon[0], st.moon[1] + dy('sky'), st.moon[2], st.moonA ?? 1, st.moonGlow ?? 1, st.moonOpts);
  if (st.sun) drawSun(S, st.sun[0], st.sun[1] + dy('sun'), PANO.sunR, st.sunCol ?? KEY.golden.sun, st.sunA ?? 1);
  const cw = st.clouds ?? { golden: 1 };
  for (const [k, a] of Object.entries(cw)) if (a > 0) drawClouds(S, 'far', k, { dy: dy('cloudsFar'), sx: st.cloudX ?? 0, a });
  if (st.sun && (st.rays ?? 1) > 0) godRays(S.g, S.e, st.sun[0], st.sun[1] + dy('sun') + 10, { n: 9, dir: -Math.PI / 2 - .25, spread: 2.5, len: 1500, w0: 30, w1: 140, col: st.rayCol ?? '#ffe6b0', a: .13 * (st.rays ?? 1), ea: .3, t, seed: 5 });
  // land: mountains, middle land
  const lw = st.land ?? { golden: 1 };
  for (const [k, a] of Object.entries(lw)) drawPlate(S, mountainPlate(k === 'fallen' ? 'night' : k), 0, dy('mtn'), a);
  for (const [k, a] of Object.entries(lw)) drawPlate(S, midPlate(k === 'fallen' ? 'night' : k), 0, dy('mid'), a);
  if (st.birds != null) drawFlock(S, st.birds, dy('birds'), st.flock ?? {});
  // cloud shadows sweeping the land (time-lapse)
  // the city on its hill
  const cityDy = dy('city');
  for (const [key, a] of st.city ?? [['golden:0', 1]]) {
    const [stage, dmg] = key.split(':');
    if (stage === 'plate' && st.plates?.[dmg]) drawPlate(S, st.plates[dmg], 0, cityDy, a);
    else drawPlate(S, cityPlate(stage, +dmg || 0), 0, cityDy, a);
  }
  if (st.pennants) {
    const pl = cityPlate('golden', 0), ph = f12(t) / 12 * 7;
    for (const [px, py, s] of pl.pens) pennant(S.g, px, py + cityDy, s * 1.1, ph + px * .05, '#69b4ee', '#2a5a9a');
  }
  if (st.extra) st.extra(S, cityDy);
  // the near land
  const gw = st.ground ?? { golden: 1 };
  for (const [k, a] of Object.entries(gw)) drawPlate(S, groundPlate(k), 0, dy('ground'), a);
  if ((st.glints ?? 0) > 0) drawGlints(S, dy('mid'), dy('ground'), t, { lx: st.glintX, a: st.glints, col: st.glintCol });
  // near clouds (the crane passes through them)
  if ((st.nearClouds ?? 0) > 0) drawClouds(S, 'near', Object.keys(cw)[0], { dy: dy('cloudsNear'), sx: (st.cloudX ?? 0) * 1.4, a: st.nearClouds });
  if (st.branches) drawBranches(S, { t, ...st.branches });
}

// ———————————————————————————————— T03: the palace gate ————————————————————————————————
// Morning. The great gate in the ivory walls: two round gate towers under slate cones (the banners hang from them),
// the gatehouse between them, the portcullis raised and the studded doors open on a sunlit inner court; the palace's
// towers and spires rise far behind against the bright sky; a paved approach between flower beds. Screen px at push 0.
// GATE.banners: [x top centre, y top, w, h] for props.banner; GATE.pushC: the push's centre; GATE.sun: the flare.
// The gatehouse is painted in local units (base centre [960, 930]) and placed by GATE.k about GATE.org (screen); at
// k .7 the cones' tips stand near y 318 and the palace (its base hidden at y 690) tops out near y 238, so the title
// sits above the skyline on clear sky. GATE.cityDy: the upper city's drop to stay just over the lower wall; GATE.vy:
// the eye line (a little low: the gate looms); GATE.roadVP / roadVP2: the vanishing points of the diagonal approach
// on that line (D6).
export const GATE = {
  base: 930, towers: [600, 1320], tr: 108, eave: 330, arch: [960, 694, 150], sun: [1760, 84], palace: [960, 690, .55],
  k: .7, org: [960, 952], ground: 952, pushC: [1060, 600], cityDy: 40, vy: 800,
  roadVP: [-460, 800], roadVP2: [4200, 800],   // the approach comes in diagonally: its edges and its courses
  bannersL: [[600, 384, 132, 420], [1320, 384, 132, 420]],
};
const gateXY = (x, y) => [GATE.org[0] + (x - 960) * GATE.k, GATE.org[1] + (y - 930) * GATE.k];
GATE.banners = GATE.bannersL.map(([x, y, w, h]) => [...gateXY(x, y), w * GATE.k, h * GATE.k]);
KEY.morning = {
  ...KEY.golden, name: 'golden', L: norm3([.55, .55, .35]), side: 1,
  sky: ['#1b3a8c', '#3466b8', '#80acdf', '#d2e2ee', '#fdf0d4'],
  haze: '#e6ecf4',
  wall: { lit: '#fff6e6', half: '#efdfcc', shade: '#b6a8c6', deep: '#87799e', line: '#6e5a74', hi: '#ffffff' },
  grass: { lit: '#b4c47e', mid: '#87a06a', shade: '#5c7466', deep: '#3f5462' },
};
// The gate's own morning (T03): the court's light (KEY.morning, which the courtyard keeps), warmed: the sky goes to
// gold toward the wall line, the walls' shade is rose-violet, the clouds are warm-white with rosy bellies, the sun's
// glow is wide. The cut from the golden dawn to the gate and on to the warm court no longer drops into cold blue.
KEY.gate = {
  ...KEY.morning,
  sky: ['#2a4a9a', '#4a72ba', '#94aed4', '#f0d6a8', '#ffe6b8'],
  haze: '#f6e2c6',
  wall: { ...KEY.morning.wall, shade: '#c4a6b4', deep: '#9a7a92', line: '#6e5068' },
  cloud: { body: '#efd9cc', top: '#fbf1e6', belly: '#b9a0b2', lit: '#fff2d6', rim: '#ffffff', away: [-6, 9], glow: .12 },
};
function gateSky() {
  return asset('aur:gate:sky', () => {
    const K = KEY.gate, P = plate(W, H, 0, 0), { g, e } = P;
    vgrad(g, 0, 0, W, 780, K.sky.map((c, i) => [i / 4, c])); g.fillStyle = K.sky[4]; g.fillRect(0, 780, W, H - 780);
    airbrush(g, GATE.sun[0], GATE.sun[1], 520, 420, '#ffe8b8', .42);
    airbrush(g, GATE.sun[0], GATE.sun[1], 240, 200, '#fff4d0', .4);
    airbrush(e, GATE.sun[0], GATE.sun[1], 170, 150, '#ffd890', .24);
    // (none in the title's band, y 100–240 between x 420 and 1500)
    for (const [seed, x, y, w, h] of [[31, -60, 470, 620, 150], [32, 1340, 500, 640, 140], [33, 250, 262, 420, 96], [34, 1520, 238, 340, 80], [35, 1180, 330, 360, 90]]) {
      const sp = cloudSprite(seed, w, h, 'cu', 'gate');
      g.drawImage(sp.c, x - sp.padX, y - sp.padY); e.globalAlpha = .4; e.drawImage(sp.e, x - sp.padX, y - sp.padY); e.globalAlpha = 1;
    }
    // haze low in the sky behind the walls
    vgrad(g, 0, 420, W, 200, [[0, rgba(K.haze, 0)], [1, rgba(K.haze, .55)]]);
    return P;
  });
}
// The upper city seen over the curtain wall (screen px; the wall's merlons run at y 629–656): a few slim turrets under
// slate cones and a temple dome, then rows of roofs, gables toward us, lit from the morning sun on the right.
function upperCity(g, K, pens) {
  const R = rng(92), C = { lit: K.wall.lit, half: K.wall.half, shade: K.wall.shade, hi: K.wall.hi };
  const RF = { lit: K.roof.lit, shade: K.roof.shade, hi: K.wall.hi };
  for (const [x, yb, r, h] of [[118, 640, 13, 150], [352, 646, 11, 118], [1586, 644, 12, 136], [1822, 640, 14, 160]]) {
    cylinder(g, x, yb - h, yb, r, C, 1, { ell: .2 });
    for (const yy of [yb - h * .45, yb - h * .8]) archWin(g, x + r * .2, yy, 3, 7, K.win.dark);
    const tip = cone(g, x, yb - h, r * 1.25, r * 3.4, RF, 1);
    g.strokeStyle = K.gold.lit; g.lineWidth = 1.2; g.beginPath(); g.moveTo(tip[0], tip[1]); g.lineTo(tip[0], tip[1] - 8); g.stroke();
    pens.push([tip[0], tip[1] - 7, .6]);
  }
  { const x = 1700, yb = 646, r = 30; fillPts(g, [[x - r - 8, yb], [x - r - 8, yb - 34], [x + r + 8, yb - 34], [x + r + 8, yb]], K.wall.half); fillPts(g, [[x + 8, yb], [x + 8, yb - 34], [x + r + 8, yb - 34], [x + r + 8, yb]], K.wall.lit);
    dome(g, null, x, yb - 34, r, r * 1.2, K.gold, 1, { ribs: 6, glint: .4, point: .3 }); finial(g, x, yb - 34 - r * 1.2, .9, K.gold); }
  for (const [yb, sc] of [[622, .6], [636, .72], [650, .86]]) {
    for (let x = -30 + R() * 40; x < W + 30; x += (34 + R() * 40) * sc) {
      const w = (30 + R() * 34) * sc, h = (12 + R() * 16) * sc, rh = (10 + R() * 9) * sc, yt = yb - h - R() * 8 * sc;
      fillPts(g, [[x, yb], [x, yt], [x + w, yt], [x + w, yb]], R() < .5 ? K.wall.half : K.wall.lit);
      g.fillStyle = K.win.dark; for (let k = 0; k < Math.floor(w / (10 * sc)); k++) g.fillRect(x + 4 * sc + k * 10 * sc, yt + h * .35, 2.4 * sc, 4 * sc);
      if (R() < .3) {   // a gable toward us
        fillPts(g, [[x - 2 * sc, yt + 1], [x + w / 2, yt - rh * 1.5], [x + w + 2 * sc, yt + 1]], K.wall.lit);
        strokePts(g, [[x - 2 * sc, yt + 1], [x + w / 2, yt - rh * 1.5], [x + w + 2 * sc, yt + 1]], K.roof.half, 2.4 * sc);
      } else {          // eaves toward us: a slate roof, its ridge catching the sun
        fillPts(g, [[x - 3 * sc, yt + 1], [x + rh * .55, yt - rh], [x + w - rh * .55, yt - rh], [x + w + 3 * sc, yt + 1]], R() < .6 ? K.roof.half : K.roof.lit);
        fillPts(g, [[x + w - rh * .55, yt - rh], [x + w + 3 * sc, yt + 1], [x + w - 2 * sc, yt + 1], [x + w - rh * .7, yt - rh + 2]], K.roof.lit);
        strokePts(g, [[x + rh * .55, yt - rh], [x + w - rh * .55, yt - rh]], K.wall.hi, 1.2);
      }
      if (R() < .35) { const cx = x + w * (.25 + R() * .5); fillPts(g, [[cx, yt - rh * .4], [cx, yt - rh * 1.25], [cx + 5 * sc, yt - rh * 1.25], [cx + 5 * sc, yt - rh * .2]], K.wall.shade); }
    }
  }
}
function gatePalace() {
  return asset('aur:gate:palace', () => {
    const K = KEY.gate, P = plate(W, H, 0, 0), { g, e } = P, [x, y, s] = GATE.palace, pens = [];
    palace(g, e, x, y, s, K, { win: 'dark', seed: 91, pennants: pens });
    const n0 = pens.length; g.save(); g.translate(0, GATE.cityDy); upperCity(g, K, pens); g.restore();
    for (let i = n0; i < pens.length; i++) pens[i][1] += GATE.cityDy;
    // morning haze over the palace and, thicker, over the upper city at the wall (aerial perspective: they sit back)
    g.save(); g.globalCompositeOperation = 'source-atop'; vgrad(g, 0, 200, W, 520, [[0, rgba(K.haze, .14)], [.7, rgba(K.haze, .4)], [1, rgba(K.haze, .58)]]); g.restore();
    P.pens = pens;
    return P;
  });
}
// one round gate tower: battered plinth, shaft with courses and arrow slits, machicolations, slate cone, finial
function gateTower(g, e, x, K, RF, R) {
  const C = { lit: K.wall.lit, half: K.wall.half, shade: K.wall.shade, hi: K.wall.hi }, G = K.gold, r = GATE.tr, base = GATE.base, eave = GATE.eave;
  const pl = new Path2D(); pl.moveTo(x - r * 1.2, base + 6); pl.lineTo(x - r * 1.02, base - 96); pl.lineTo(x + r * 1.02, base - 96); pl.lineTo(x + r * 1.2, base + 6); pl.closePath();
  const pg = g.createLinearGradient(x - r * 1.2, 0, x + r * 1.2, 0); pg.addColorStop(0, C.shade); pg.addColorStop(.42, C.shade); pg.addColorStop(.47, C.half); pg.addColorStop(.6, C.lit); pg.addColorStop(1, C.half);
  g.fillStyle = pg; g.fill(pl);
  cylinder(g, x, eave + 40, base - 92, r, C, 1, { ell: .16 });
  g.strokeStyle = rgba(K.wall.deep, .6); g.lineWidth = 3; g.beginPath(); g.ellipse(x, base - 94, r * 1.02, r * .16, 0, 0, Math.PI); g.stroke();
  // masonry courses (curved), a few staggered joints
  for (let y = base - 120; y > eave + 60; y -= 26) {
    g.strokeStyle = rgba(K.wall.deep, .16); g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r, r * .16, 0, .15, Math.PI - .15); g.stroke();
    for (let k = 0; k < 4; k++) { const th = .3 + R() * 2.5, jx = x + Math.cos(th) * r; g.fillStyle = rgba(K.wall.deep, .14); g.fillRect(jx, y + Math.sin(th) * r * .16, 1, 26); }
  }
  // a string course with a gold band and arrow slits
  for (const y of [base - 300, eave + 150]) { g.strokeStyle = rgba(K.wall.deep, .5); g.lineWidth = 5; g.beginPath(); g.ellipse(x, y + 3, r, r * .16, 0, 0, Math.PI); g.stroke(); g.strokeStyle = K.wall.hi; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, r, r * .16, 0, .1, Math.PI * .5); g.stroke(); }
  for (const [dx, y, h] of [[-.35, base - 200, 56], [.3, base - 420, 52], [-.05, eave + 100, 46]]) {
    const sx = x + dx * r; g.fillStyle = K.win.dark; g.fillRect(sx - 4, y - h, 8, h); g.fillStyle = rgba(K.wall.deep, .7); g.fillRect(sx - 10, y + 1, 20, 4);
    g.fillStyle = K.wall.hi; g.fillRect(sx + 4, y - h, 2, h);
  }
  // machicolations: corbelled band under the eave, corbels and slots
  cylinder(g, x, eave + 2, eave + 40, r * 1.1, C, 1, { ell: .16 });
  for (let k = -5; k <= 5; k++) { const th = k / 5 * 1.3, cx = x + Math.sin(th) * r * 1.06, w = Math.cos(th) * 8; g.fillStyle = k < 0 ? K.wall.deep : rgba(K.wall.deep, .75); g.fillRect(cx - w / 2, eave + 40, w, 14); }
  for (let k = -4; k <= 4; k++) { const th = k / 4 * 1.2, cx = x + Math.sin(th) * r * 1.1, w = Math.cos(th) * 10; g.fillStyle = K.win.dark; g.fillRect(cx - w / 2, eave + 14, w, 16); }
  g.fillStyle = G.half; g.fillRect(x - r * 1.1, eave, r * 2.2, 4); g.fillStyle = G.lit; g.fillRect(x, eave, r * 1.1, 2);
  // the slate cone with a gilded eave and ridge ribs, a gold finial
  const tip = cone(g, x, eave + 2, r * 1.24, 252, RF, 1, { ell: .2 });
  g.save(); g.beginPath(); g.moveTo(x - r * 1.24, eave + 2); g.lineTo(tip[0], tip[1]); g.lineTo(x + r * 1.24, eave + 2); g.ellipse(x, eave + 2, r * 1.24, r * .25, 0, 0, Math.PI); g.clip();
  g.strokeStyle = rgba(RF.shade, .45); g.lineWidth = 1.2;
  for (let k = 1; k < 9; k++) { const yy = lerp(eave + 2, tip[1], k / 9), rr = r * 1.24 * (1 - k / 9); g.beginPath(); g.ellipse(x, yy, rr, rr * .25, 0, .05, Math.PI - .05); g.stroke(); }
  g.restore();
  g.strokeStyle = G.half; g.lineWidth = 4; g.beginPath(); g.ellipse(x, eave + 2, r * 1.25, r * .25, 0, 0, Math.PI); g.stroke();
  g.strokeStyle = G.lit; g.lineWidth = 2; g.beginPath(); g.ellipse(x, eave + 2, r * 1.25, r * .25, 0, .1, Math.PI * .45); g.stroke();
  const ft = finial(g, tip[0], tip[1] + 2, 2.6, G);
  if (e) airbrush(e, ft[0], ft[1] + 8, 18, 18, G.hi, .5);
  return [ft[0], ft[1] + 9];
}
function gateHouse() {
  return asset('aur:gate:house', () => {
    const K = KEY.gate, P = plate(W, H, 0, 0), { g, e } = P, R = rng(303), G = K.gold, base = GATE.base;
    const RF = { lit: K.roof.lit, half: K.roof.half, shade: K.roof.shade, hi: mix(K.roof.lit, '#ffffff', .5) };
    for (const x of [g, e]) { x.translate(GATE.org[0], GATE.org[1]); x.scale(GATE.k, GATE.k); x.translate(-960, -930); }
    const [ax, ay, ar] = GATE.arch, [tl, tr] = GATE.towers;
    const wallFace = (x0, x1, top) => {
      g.fillStyle = K.wall.half; g.fillRect(x0, top, x1 - x0, base - top + 8);
      const hg = g.createLinearGradient(-460, 0, W + 460, 0); hg.addColorStop(0, rgba(K.wall.shade, .55)); hg.addColorStop(.55, rgba(K.wall.lit, 0)); hg.addColorStop(1, rgba(K.wall.lit, .6));
      g.fillStyle = hg; g.fillRect(x0, top, x1 - x0, base - top + 8);
      const vg2 = g.createLinearGradient(0, top, 0, base); vg2.addColorStop(0, rgba('#fff2d8', .35)); vg2.addColorStop(.5, rgba('#fff2d8', 0)); vg2.addColorStop(1, rgba(K.wall.deep, .25));
      g.fillStyle = vg2; g.fillRect(x0, top, x1 - x0, base - top);
      for (let y = top + 30; y < base; y += 30) for (let x = x0 + ((y / 30) % 2) * 32; x < x1; x += 64) {
        const v = R(); if (v < .25) { g.fillStyle = rgba(K.wall.lit, .5); g.fillRect(x + 1, y + 1, 62, 28); } else if (v > .85) { g.fillStyle = rgba(K.wall.shade, .22); g.fillRect(x + 1, y + 1, 62, 28); }
        g.fillStyle = rgba(K.wall.deep, .13); g.fillRect(x, y, 64, 1.2); g.fillRect(x, y, 1.2, 30);
      }
      g.save(); g.filter = 'blur(3px)';
      for (let x = x0 + 10; x < x1; x += 46) if (R() < .55) { const l = 40 + R() * 160; const sg = g.createLinearGradient(0, top, 0, top + l); sg.addColorStop(0, rgba(K.wall.deep, .22)); sg.addColorStop(1, rgba(K.wall.deep, 0)); g.fillStyle = sg; g.fillRect(x + R() * 20, top, 6 + R() * 10, l); }
      g.restore();
      g.fillStyle = rgba(K.wall.deep, .4); g.fillRect(x0, top, x1 - x0, 10);
      for (let x = x0 + 6; x < x1 - 20; x += 46) { g.fillStyle = K.wall.half; g.fillRect(x, top - 34, 28, 34); g.fillStyle = K.wall.lit; g.fillRect(x + 22, top - 34, 6, 34); g.fillStyle = K.wall.hi; g.fillRect(x, top - 34, 28, 2); g.fillStyle = rgba(K.wall.deep, .3); g.fillRect(x, top - 4, 28, 4); }
      // the batter at the foot
      g.fillStyle = K.wall.shade; g.fillRect(x0, base - 44, x1 - x0, 52); g.fillStyle = K.wall.lit; g.fillRect(x0, base - 46, x1 - x0, 3);
    };
    // the curtain wall to both sides, the gatehouse block between the towers
    wallFace(-460, tl, 560); wallFace(tr, W + 460, 560);
    const pilaster = (x, top) => {
      fillPts(g, [[x - 20, top - 8], [x + 20, top - 8], [x + 26, base - 40], [x - 26, base - 40]], K.wall.half);
      fillPts(g, [[x + 4, top - 8], [x + 20, top - 8], [x + 26, base - 40], [x + 6, base - 40]], K.wall.lit);
      fillPts(g, [[x - 20, top - 8], [x - 8, top - 8], [x - 10, base - 40], [x - 26, base - 40]], K.wall.shade);
      fillPts(g, [[x - 24, top - 14], [x + 24, top - 14], [x + 22, top - 4], [x - 22, top - 4]], K.wall.lit);
      g.fillStyle = rgba(K.wall.deep, .28); g.beginPath(); g.moveTo(x - 26, top); g.lineTo(x - 70, top + 26); g.lineTo(x - 76, base - 40); g.lineTo(x - 26, base - 40); g.fill();
      strokePts(g, [[x + 20, top - 8], [x + 26, base - 40]], K.wall.hi, 1.6);
    };
    const slit = (x, y) => { g.fillStyle = K.win.dark; g.fillRect(x - 4, y - 44, 8, 44); g.fillStyle = K.wall.hi; g.fillRect(x + 4, y - 44, 2, 44); g.fillStyle = rgba(K.wall.deep, .6); g.fillRect(x - 9, y, 18, 4); };
    const ivy = (x, y0, hgt) => {
      for (let k = 0; k < 46; k++) { const u = Math.pow(R(), .8), yy = y0 - u * hgt, xx = x + (R() - .5) * 90 * (1 - u * .6) + Math.sin(u * 9) * 10, r = 5 + R() * 6; blob(g, xx, yy, r, r * .8, K.grass.deep); blob(g, xx + r * .3, yy - r * .3, r * .6, r * .5, K.grass.mid); if (R() < .4) blob(g, xx + r * .45, yy - r * .4, r * .25, r * .2, K.grass.lit); }
    };
    for (const x of [-410, -150, 150, 400]) pilaster(x, 560);
    for (const x of [1560, 1810, 2080, 2330]) pilaster(x, 560);
    for (const x of [10, 275, 1690, 1950]) slit(x, 760);
    ivy(330, base - 40, 230); ivy(1700, base - 40, 170); ivy(-60, base - 40, 140);
    wallFace(tl, tr, 436);
    for (let x = tl + 14; x < tr - 14; x += 24) {
      g.fillStyle = K.wall.lit; g.fillRect(x, 436, 13, 20); g.fillStyle = K.wall.shade; g.fillRect(x, 452, 13, 4);
      g.fillStyle = K.win.dark; g.fillRect(x + 15, 438, 7, 14);
    }
    g.fillStyle = rgba(K.wall.deep, .45); g.fillRect(tl, 456, tr - tl, 5);
    { const x0 = 960 - 190, x1 = 960 + 190, t2 = 372;
      fillPts(g, [[x0, 436], [x0, t2], [x1, t2], [x1, 436]], K.wall.half); fillPts(g, [[960, 436], [960, t2], [x1, t2], [x1, 436]], K.wall.lit);
      for (let x = x0 + 4; x < x1 - 16; x += 30) { g.fillStyle = x < 960 ? K.wall.half : K.wall.lit; g.fillRect(x, t2 - 26, 18, 26); g.fillStyle = K.wall.hi; g.fillRect(x, t2 - 26, 18, 2); }
      g.fillStyle = rgba(K.wall.deep, .4); g.fillRect(x0, t2, x1 - x0, 6);
      for (const wx of [870, 1050]) { archWin(g, wx, 426, 18, 36, K.win.dark); g.fillStyle = K.wall.hi; g.fillRect(wx + 9, 390, 2, 36); } }
    // the gatehouse's gallery: small arched windows, a gold band, a sculpted sun over the keystone
    g.fillStyle = G.half; g.fillRect(tl, 470, tr - tl, 4); g.fillStyle = G.lit; g.fillRect(ax, 470, tr - ax, 2);
    for (const wx of [720, 800, 1120, 1200]) { archWin(g, wx, 540, 26, 52, K.win.dark); g.fillStyle = rgba(K.wall.deep, .7); g.fillRect(wx - 18, 541, 36, 5); g.fillStyle = K.wall.hi; g.fillRect(wx + 13, 488, 2, 52); }
    // the arch: the passage (in shade), the far opening onto the sunlit court, the open doors, the raised portcullis
    let farKeep = null;
    const archP = r => { const p = new Path2D(); p.moveTo(ax - r, base); p.lineTo(ax - r, ay); p.arc(ax, ay, r, Math.PI, 0); p.lineTo(ax + r, base); p.closePath(); return p; };
    const O = archP(ar);
    g.fillStyle = '#6c6488'; g.fill(O);
    g.save(); g.clip(O);
    const far = new Path2D(), fr = ar * .78, fy = ay + 34; farKeep = far; far.moveTo(ax - fr, base - 26); far.lineTo(ax - fr, fy); far.arc(ax, fy, fr, Math.PI, 0); far.lineTo(ax + fr, base - 26); far.closePath();
    // passage walls and floor
    fillPts(g, [[ax - ar, ay - 10], [ax - fr, fy], [ax - fr, base - 26], [ax - ar, base]], '#5a5478');
    fillPts(g, [[ax + ar, ay - 10], [ax + fr, fy], [ax + fr, base - 26], [ax + ar, base]], '#8a7ea0');
    fillPts(g, [[ax - ar, base], [ax - fr, base - 26], [ax + fr, base - 26], [ax + ar, base]], '#9a8ca6');
    // the court beyond, overexposed by the morning sun
    const cg = g.createLinearGradient(0, fy - fr, 0, base); cg.addColorStop(0, '#ecd6aa'); cg.addColorStop(.6, '#dcbf8e'); cg.addColorStop(1, '#c4a276');
    g.fillStyle = cg; g.fill(far);
    g.save(); g.clip(far);
    fillPts(g, [[ax - 120, fy + 30], [ax + 120, fy + 30], [ax + 120, base - 70], [ax - 120, base - 70]], '#e8d2ae');
    for (let k = -2; k <= 2; k++) { g.fillStyle = '#a894b0'; g.beginPath(); g.moveTo(ax + k * 44 - 13, base - 70); g.lineTo(ax + k * 44 - 13, fy + 70); g.arc(ax + k * 44, fy + 70, 13, Math.PI, 0); g.lineTo(ax + k * 44 + 13, base - 70); g.fill(); }
    for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#f0dcb8' : '#d6bc96'; g.fillRect(ax - 140, base - 70 + k * 9, 280, 9); }
    g.restore();
    airbrush(e, ax, base - 110, 120, 140, '#fff0c8', .1);
    // doors swung open against the passage walls
    for (const sd of [-1, 1]) {
      const x0 = ax + sd * ar, x1 = ax + sd * (ar - 34);
      const leaf = [[x0, base + 2], [x1, base - 12], [x1, ay + 6], [x0, ay - 16]];
      fillPts(g, leaf, sd < 0 ? '#4c3438' : '#6e4c46');
      g.fillStyle = G.half; for (let j = 0; j < 7; j++) for (let i2 = 0; i2 < 2; i2++) { const u = (i2 + .5) / 2, yy = lerp(ay, base, (j + .5) / 7); g.beginPath(); g.arc(lerp(x0, x1, u), yy - lerp(16, 12, u) * (1 - (j + .5) / 7), 2.2, 0, TAU); g.fill(); }
      strokePts(g, [[x0, base - 70], [x1, base - 76]], G.half, 3); strokePts(g, [[x0, ay + 50], [x1, ay + 52]], G.half, 3);
    }
    // portcullis teeth below the apex
    g.fillStyle = '#3a3448';
    for (let x = ax - ar + 10; x < ax + ar; x += 20) { g.fillRect(x - 3, ay - ar, 6, 112); g.beginPath(); g.moveTo(x - 4, ay - ar + 112); g.lineTo(x, ay - ar + 126); g.lineTo(x + 4, ay - ar + 112); g.fill(); }
    g.fillRect(ax - ar, ay - ar + 60, ar * 2, 7); g.fillRect(ax - ar, ay - ar + 96, ar * 2, 6);
    g.fillStyle = rgba('#a8a0c0', .8); for (let x = ax - ar + 10; x < ax + ar; x += 20) g.fillRect(x + 2, ay - ar, 1.5, 112);
    g.restore();
    // voussoirs and a gold keystone with the sun
    const N = 17;
    for (let i = 0; i < N; i++) {
      const a0 = Math.PI + i / N * Math.PI, a1 = Math.PI + (i + 1) / N * Math.PI, r0 = ar, r1 = ar + 40;
      g.fillStyle = i % 2 ? K.wall.lit : K.wall.half; if (i > N * .6) g.fillStyle = i % 2 ? K.wall.hi : K.wall.lit;
      g.beginPath(); g.arc(ax, ay, r1, a0, a1); g.arc(ax, ay, r0, a1, a0, true); g.closePath(); g.fill();
      g.strokeStyle = rgba(K.wall.deep, .55); g.lineWidth = 1.4; g.beginPath(); g.moveTo(ax + Math.cos(a0) * r0, ay + Math.sin(a0) * r0); g.lineTo(ax + Math.cos(a0) * r1, ay + Math.sin(a0) * r1); g.stroke();
    }
    g.strokeStyle = K.wall.deep; g.lineWidth = 3; g.beginPath(); g.arc(ax, ay, ar + 1, Math.PI, 0); g.stroke();
    g.strokeStyle = G.half; g.lineWidth = 4; g.beginPath(); g.arc(ax, ay, ar + 42, Math.PI, 0); g.stroke();
    for (const [dr, col, lw] of [[52, K.wall.shade, 10], [50, K.wall.lit, 4], [62, rgba(K.wall.deep, .5), 3]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.arc(ax, ay, ar + dr, Math.PI * 1.02, Math.PI * 1.98); g.stroke(); }
    g.strokeStyle = K.wall.hi; g.lineWidth = 2; g.beginPath(); g.arc(ax, ay, ar + 47, Math.PI * 1.55, Math.PI * 1.98); g.stroke();
    for (const sd of [-1, 1]) { g.fillStyle = sd < 0 ? K.wall.shade : K.wall.lit; g.fillRect(ax + sd * (ar + 20) - 20, ay, 40, base - ay); g.fillStyle = G.half; g.fillRect(ax + sd * (ar + 20) - 24, ay - 4, 48, 8); }
    fillPts(g, [[ax - 28, ay - ar - 48], [ax + 28, ay - ar - 48], [ax + 20, ay - ar + 4], [ax - 20, ay - ar + 4]], G.half);
    fillPts(g, [[ax, ay - ar - 48], [ax + 28, ay - ar - 48], [ax + 20, ay - ar + 4], [ax, ay - ar + 4]], G.lit);
    const sy = ay - ar - 82;
    g.fillStyle = G.half; g.beginPath(); for (let k = 0; k < 24; k++) { const a = k / 24 * TAU, rr = k % 2 ? 26 : 44; g.lineTo(ax + Math.cos(a) * rr, sy + Math.sin(a) * rr); } g.closePath(); g.fill();
    g.fillStyle = G.lit; g.beginPath(); g.arc(ax, sy, 24, 0, TAU); g.fill(); g.fillStyle = G.hi; g.beginPath(); g.arc(ax + 6, sy - 6, 9, 0, TAU); g.fill();
    g.strokeStyle = G.line ?? '#7a4a1a'; g.lineWidth = 2; g.beginPath(); g.arc(ax, sy, 24, 0, TAU); g.stroke();
    airbrush(e, ax, sy, 50, 50, '#ffe6a0', .12);
    // climbing roses on the walls beside the towers and along the foot
    const rose = (x, y, r) => { blob(g, x, y, r, r * .8, K.grass.deep); blob(g, x + r * .25, y - r * .25, r * .6, r * .45, K.grass.mid); for (let k = 0; k < 5; k++) { g.fillStyle = R() < .6 ? '#f6a0b8' : '#fff0f2'; g.beginPath(); g.arc(x + (R() - .5) * r * 1.5, y + (R() - .5) * r, 2.4 + R() * 2, 0, TAU); g.fill(); } };
    for (const [x0, x1] of [[-300, tl - 140], [tr + 140, W + 300]]) {
      for (let x = x0; x < x1; x += 30 + R() * 26) rose(x, base - 18 - R() * 16, 20 + R() * 14);
    }
    // the towers (they shade the wall to their left)
    const fin = [];
    for (const x of [tl, tr]) {
      const top = x === tr ? 440 : 560;
      g.fillStyle = rgba(K.wall.deep, x === tr ? .4 : .3); g.beginPath(); g.moveTo(x - GATE.tr, top); g.lineTo(x - GATE.tr - 90, top + 40); g.lineTo(x - GATE.tr - 90, base); g.lineTo(x - GATE.tr, base); g.fill();
      fin.push(gateTower(g, e, x, K, RF, R));
    }
    // backlit: the facades toward us lie in the morning's cool shade, the sunward edges catch a warm rim
    g.save(); const cl = new Path2D(); cl.rect(-400, -300, W + 800, H + 600); cl.addPath(farKeep); g.clip(cl, 'evenodd');
    g.globalCompositeOperation = 'source-atop';
    const og = g.createLinearGradient(-320, 0, W + 320, 0); og.addColorStop(0, rgba('#55538a', .44)); og.addColorStop(.62, rgba('#646496', .26)); og.addColorStop(1, rgba('#8a7aa2', .12));
    g.fillStyle = og; g.fillRect(-400, -300, W + 800, H + 600);
    const tg = g.createLinearGradient(0, 0, 0, base); tg.addColorStop(0, rgba('#fff0d0', .12)); tg.addColorStop(.5, rgba('#fff0d0', 0)); g.fillStyle = tg; g.fillRect(-400, -300, W + 800, base + 300);
    g.restore();
    for (const x of [tl, tr]) {
      const r = GATE.tr;
      strokePts(g, [[x + r - 1.5, GATE.eave + 42], [x + r - 1.5, base - 96]], '#ffe6b8', 3.5);
      strokePts(g, [[x + r * 1.02 - 1, base - 96], [x + r * 1.2 - 1, base + 4]], '#ffe6b8', 3);
      strokePts(g, [[x + r * 1.1 - 1.5, GATE.eave + 4], [x + r * 1.1 - 1.5, GATE.eave + 40]], '#ffe6b8', 3);
      strokePts(g, [[x + r * 1.24 - 2, GATE.eave + 1], [x + 1, GATE.eave - 250]], rgba('#fff0d0', .9), 3);
    }
    strokePts(g, [[tr, 436], [W + 320, 436]], rgba('#ffe6b8', .5), 2);
    P.fins = fin.map(([x, y]) => gateXY(x, y));
    return P;
  });
}
function gateGround() {
  return asset('aur:gate:ground', () => {
    const K = KEY.gate, P = plate(W, H, 0, 0), { g, e } = P, R = rng(404), Gr = K.grass, base = GATE.ground, ax = 960;
    const gg = g.createLinearGradient(0, base, 0, H); gg.addColorStop(0, Gr.mid); gg.addColorStop(1, Gr.shade);
    g.fillStyle = gg; g.fillRect(0, base - 4, W, H - base + 4);
    // steps up to the gate
    for (let k = 0; k < 4; k++) {
      const y = base + k * 11, hw = 162 + k * 24;
      g.fillStyle = K.wall.shade; g.fillRect(ax - hw, y + 4, hw * 2, 9); g.fillStyle = K.wall.lit; g.fillRect(ax - hw, y, hw * 2, 5);
    }
    // the paved approach (D6): a straight road coming in diagonally from the lower right to the steps. Its edges run to
    // a vanishing point on the eye line far to the left (GATE.roadVP), its courses to one far to the right, so it lies
    // on the ground in perspective and leads the eye from the corner to the gate; its far end is the bottom step.
    const top = base + 44, [vpx, vpy] = GATE.roadVP, vp2 = GATE.roadVP2, yB = H + 40;
    const edgeX = (x0, y) => vpx + (x0 - vpx) * (y - vpy) / (top - vpy);        // an edge through (x0, top) and the VP
    const xl0 = ax - 236, xr0 = ax + 236;
    const edgeL = [[xl0, top], [edgeX(xl0, yB), yB]], edgeR = [[xr0, top], [edgeX(xr0, yB), yB]];
    const edgeAt = (E, y) => edgeX(E === edgeL ? xl0 : xr0, y);
    const roadP = new Path2D(); roadP.moveTo(...edgeL[0]); roadP.lineTo(...edgeL[1]); roadP.lineTo(...edgeR[1]); roadP.lineTo(...edgeR[0]); roadP.closePath();
    g.fillStyle = '#e6d6c2'; g.fill(roadP);
    g.save(); g.clip(roadP);
    // the sun from the upper right: the road's far side pale and warm, its near-left side in the gatehouse's cool shade
    const rg = g.createLinearGradient(ax - 260, 0, ax + 1000, 0); rg.addColorStop(0, rgba(K.wall.deep, .38)); rg.addColorStop(.38, rgba(K.wall.lit, 0)); rg.addColorStop(1, rgba('#fff4dc', .55));
    g.fillStyle = rg; g.fillRect(0, top, W, H);
    g.strokeStyle = rgba(K.wall.deep, .34); g.lineWidth = 1.2;
    for (let k = 1; k < 12; k++) { const x0 = lerp(xl0, xr0, k / 12); g.beginPath(); g.moveTo(x0, top); g.lineTo(edgeX(x0, yB), yB); g.stroke(); }
    // courses: lines toward the second vanishing point, from points down the left edge spaced wider as they come near
    const m = (xr0 - vpx) / (top - vpy);
    for (let y = top + 3, d = 5; y < yB; d *= 1.3, y += d) {
      // from (xa, y) on the left edge toward vp2, to where that line meets the right edge
      const xa = edgeX(xl0, y), s = (edgeX(xr0, y) - xa) / ((vp2[0] - xa) - m * (vp2[1] - y));
      g.beginPath(); g.moveTo(xa, y); g.lineTo(xa + s * (vp2[0] - xa), y + s * (vp2[1] - y)); g.stroke();
    }
    g.restore();
    strokePts(g, edgeL, K.wall.lit, 4); strokePts(g, edgeR, K.wall.lit, 4);
    // flower beds and clipped hedges: the left bed runs out to the corner, the right one narrows above the bend
    const flowers = ['#ffd45e', '#fff6ec', '#f49ab4', '#ffb868', '#9cbcff'];
    for (const sd of [-1, 1]) {
      for (let row = 0; row < 7; row++) {
        const y = top + 6 + row * row * 2.2 + row * 8, s = .8 + row * .3;
        const a = edgeAt(edgeL, y), b = edgeAt(edgeR, y), x0 = sd < 0 ? -30 : b + 18 * s, x1 = sd < 0 ? a - 18 * s : W + 30;
        for (let x = x0; x < x1; x += 15 * s) {
          const r = (11 + R() * 6) * s;
          blob(g, x, y, r, r * .72, Gr.shade); blob(g, x + r * .25, y - r * .3, r * .7, r * .48, Gr.mid);
          if (R() < .5) blob(g, x + r * .45, y - r * .45, r * .3, r * .2, Gr.lit);
          const fc = flowers[Math.floor(R() * flowers.length)];
          for (let k = 0; k < 4; k++) { g.fillStyle = fc; g.beginPath(); g.arc(x + (R() - .5) * r * 1.4, y - r * (.2 + R() * .5), (1.6 + R() * 1.6) * s, 0, TAU); g.fill(); }
        }
      }
      // a clipped hedge along the road's edge, growing as it comes near
      const E = sd < 0 ? edgeL : edgeR;
      for (let y = top; y <= H + 10; y += 3) {
        const x = edgeAt(E, y) + sd * 10, s = .5 + clamp((y - top) / (H - top)) * 1.1;
        blob(g, x, y - 6 * s, 14 * s, 10 * s, Gr.deep); blob(g, x + 4 * s, y - 10 * s, 9 * s, 6 * s, Gr.mid);
      }
    }
    vgrad(g, 0, 1000, W, 80, [[0, rgba('#2e3458', 0)], [1, rgba('#2e3458', .4)]]);
    // the gatehouse's shadow across the left of the approach
    g.save(); g.globalCompositeOperation = 'source-atop'; const sg = g.createLinearGradient(0, 0, W * .6, 0); sg.addColorStop(0, rgba('#3a3c6a', .32)); sg.addColorStop(1, rgba('#3a3c6a', 0)); g.fillStyle = sg; g.fillRect(0, base, W, H - base); g.restore();
    return P;
  });
}
// The near foreground (D6): a great blossoming cherry at the frame's left edge, the nearest thing in the tableau and
// out of focus. Its trunk is a dark backlit mass (the sun is ahead, upper right) with a warm rim on the sunward edge;
// its boughs and blossom clouds fill the top-left corner and stop short of the title band (x > 400 only above y 85);
// a lower bough droops across the left wall. The push moves it fastest (it slides out to the left, past the camera),
// it sways on twos, and big soft petals fall from it (nearPetals). GATE_NEAR.tree: the sway pivot and the blur.
// (The two thin gilded poles are gone: `poles` stays, empty, for any old reader.)
export const GATE_NEAR = { tree: { pivot: [30, 1200], blur: 5 }, poles: [] };
// a tapering limb along a spine: [Path2D, its right edge points]
function limbRibbon(pts, w0, w1, wob = 0, R = null) {
  const L = [], Rt = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const w = lerp(w0, w1, i / (pts.length - 1)) / 2 * (1 + wob * (R ? R() - .5 : 0));
    L.push([pts[i][0] - dy * w, pts[i][1] + dx * w]); Rt.push([pts[i][0] + dy * w, pts[i][1] - dx * w]);
  }
  return [path([...L, ...Rt.slice().reverse()]), Rt, L];
}
function gateNear() {
  return asset('aur:gate:near', () => {
    const P = plate(W, H, 0, 0), { g, e } = P, R = rng(515);
    // the bark in the morning's shade (we look toward the sun), a warm rim on the sunward edge
    const BK = { f: '#4c3848', s: '#34263a', d: '#2a1e30', ridge: '#251a2a', lift: '#6c5262', rim: '#ffd6a2', rim2: '#f4ac7c' };
    // the blossom: a rose-violet shade, a mid pink, a pale lit side toward the sun, a few white florets
    const BL = { sh: '#b97c9e', mid: '#efaec4', lit: '#ffdfe8', hi: '#fff8f2', core: '#ffcf78' };
    const LX = .97, LY = -.24;   // toward the sun (screen), from the tree
    const trunk = [[14, 1200], [38, 1010], [60, 830], [74, 670], [86, 530], [102, 392]];
    const limbs = [
      [trunk, 372, 196, 0],
      [[[98, 420], [82, 270], [56, 130], [30, -10], [8, -130]], 178, 104, .12],             // up and out of the frame
      // the main bough: it climbs, then arches right above the title band and out of the frame
      [[[118, 440], [168, 344], [206, 254], [244, 172], [296, 104], [364, 56], [446, 26], [536, 8], [640, -24]], 124, 26, .12],
      [[[140, 620], [222, 578], [304, 556], [384, 562], [440, 584]], 62, 14, .15],          // a lower bough, drooping
      [[[226, 210], [200, 128], [196, 50], [214, -30]], 40, 12, .1],                          // limbs rising off the bough
      [[[364, 56], [384, 10], [372, -40]], 22, 8, .1],
      [[[206, 254], [270, 240], [322, 252]], 26, 8, .1],
    ];
    const shapes = limbs.map(([pts, w0, w1, wob]) => limbRibbon(pts, w0, w1, wob, R));
    // the bark, as one silhouette (a mask, so overlapping limbs never cancel): flat fill, a broad hard shadow on the
    // side away from the sun, ridges and knots, then the warm rim on the sunward edge
    const [mc, mg] = canvas(W, H); mg.fillStyle = '#fff'; for (const [p] of shapes) mg.fill(p);
    const cres = (dx, dy, col) => { const [cc, cx2] = canvas(W, H); cx2.drawImage(mc, 0, 0); cx2.globalCompositeOperation = 'destination-out'; cx2.drawImage(mc, dx, dy); cx2.globalCompositeOperation = 'source-in'; cx2.fillStyle = col; cx2.fillRect(0, 0, W, H); return cc; };
    const [bc, bg] = canvas(W, H); bg.drawImage(mc, 0, 0); bg.globalCompositeOperation = 'source-in'; bg.fillStyle = BK.f; bg.fillRect(0, 0, W, H);
    bg.globalCompositeOperation = 'source-atop'; bg.drawImage(cres(64, -10, BK.s), 0, 0);
    for (const [, Rt, L] of shapes.slice(0, 3)) {    // ridges and fissures running along the trunk and big limbs
      for (let k = 0; k < 9; k++) {
        const u = .08 + k / 9 * .84, pts = Rt.map((p, i) => [lerp(L[i][0], p[0], u) + Math.sin(i * 1.7 + k) * 4, lerp(L[i][1], p[1], u)]);
        strokePts(bg, pts, rgba(k % 3 === 2 ? BK.lift : BK.ridge, k % 3 === 2 ? .35 : .55), 2.5 + R() * 4);
      }
    }
    for (const [x, y, rx, ry] of [[60, 760, 22, 34], [92, 470, 16, 24], [30, 980, 26, 40]]) { blob(bg, x, y, rx, ry, BK.d); blob(bg, x + 5, y - 4, rx * .5, ry * .55, BK.ridge); strokePts(bg, [[x + rx * .6, y - ry * .9], [x + rx * 1.05, y]], rgba(BK.lift, .7), 3); }
    bg.drawImage(cres(-6, 2, BK.rim), 0, 0);
    g.drawImage(bc, 0, 0);
    // a second, softer warm line inside the rim (the sun's bounce) and the rim's glow on the emissive canvas
    for (const [, Rt] of shapes.slice(0, 4)) { strokePts(g, Rt.map(([x, y]) => [x - 9, y + 2]), rgba(BK.rim2, .3), 5); strokePts(e, Rt.map(([x, y]) => [x - 2, y]), rgba('#ffc890', .2), 7); }
    // twigs reaching into the blossom
    for (const [x0, y0, x1, y1] of [[296, 104, 330, 30], [446, 26, 470, -30], [536, 8, 590, -40], [170, 352, 96, 262], [250, 560, 318, 498], [384, 562, 412, 520], [60, 160, -10, 220], [200, 70, 150, 10], [322, 252, 360, 214]]) {
      strokePts(g, [[x0, y0], [(x0 + x1) / 2 + 6, (y0 + y1) / 2 - 4], [x1, y1]], BK.f, 7); strokePts(g, [[x0 + 2, y0 - 1], [x1 + 2, y1 - 1]], rgba(BK.rim, .6), 2);
    }
    // the blossom clouds: overlapping florets in three values, the sunward side pale, the far side in rose shade
    const CL = [[24, 132, 150], [176, 34, 132], [262, 176, 86], [326, 64, 74], [424, 6, 66], [530, -16, 58], [624, -44, 48],
      [-44, 330, 112], [206, 296, 74], [104, 236, 92], [334, 522, 68], [410, 556, 50], [246, 500, 54], [-10, 30, 120], [330, 236, 44]];
    for (const pass of [0, 1, 2]) for (const [cx, cy, r] of CL) {
      const Rc = rng(cx * 7 + cy * 13 + 517), n = Math.round(r * .55);
      for (let i = 0; i < n; i++) {
        const a = Rc() * TAU, d = Math.sqrt(Rc()), x = cx + Math.cos(a) * d * r, y = cy + Math.sin(a) * d * r * .78, fr = 11 + Rc() * 13;
        const l = (Math.cos(a) * LX + Math.sin(a) * LY) * d;   // the floret's place on the cloud toward the sun
        const tone = l > .28 ? 2 : l > -.32 ? 1 : 0;
        if (tone !== pass) continue;
        if (x > 400 && y + fr > 86) continue;                   // the title band stays clear sky
        blob(g, x, y, fr, fr * .86, [BL.sh, BL.mid, BL.lit][tone]);
        if (tone === 2 && Rc() < .45) { blob(g, x + fr * .2, y - fr * .2, fr * .42, fr * .38, BL.hi); blob(g, x + fr * .2, y - fr * .2, fr * .12, fr * .12, BL.core); }
      }
    }
    // backlit petals glow a little where the sun comes through the cloud's edge
    for (const [cx, cy, r] of CL) if (cx > 120) airbrush(e, cx + r * .5, cy - r * .2, r * .6, r * .45, '#ffd8e4', .07);
    // out of focus: the whole near plate, softened
    const [tc, tg] = canvas(W, H); tg.drawImage(P.c, 0, 0);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.filter = `blur(${GATE_NEAR.tree.blur}px)`; g.drawImage(tc, 0, 0); g.restore();
    const [te, teg] = canvas(W, H); teg.drawImage(P.ec, 0, 0);
    e.save(); e.setTransform(1, 0, 0, 1, 0, 0); e.clearRect(0, 0, W, H); e.filter = 'blur(6px)'; e.drawImage(te, 0, 0); e.restore();
    return P;
  });
}
// Big soft petals falling from the near tree (on ones), in the near plane: out of focus like the tree, drifting right
// with the wind (the pennants stream right), tumbling. Drawn after the near layer, in its transform.
function nearPetals(g, e, t) {
  const R = rng(733);
  for (let i = 0; i < 9; i++) {
    const x0 = 40 + R() * 520, y0 = -80 + R() * 500, vx = 34 + R() * 40, vy = 62 + R() * 46, ph = R() * TAU, sz = 13 + R() * 12;
    const span = 1260, y = -120 + ((y0 + 120 + vy * t) % span + span) % span, x = x0 + vx * t + Math.sin(t * 1.6 + ph) * 26 + (y - y0) * .05;
    if (x > W + 40 || y > H + 40) continue;
    const flip = .35 + .65 * Math.abs(Math.sin(t * 2.6 + ph)), rot = ph + t * (R() - .5) * 2.4;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, flip);
    airbrush(g, 0, 0, sz, sz * .62, '#f6bccd', .9, .7); airbrush(g, sz * .2, -sz * .12, sz * .55, sz * .32, '#ffe8ef', .8, .8);
    g.restore();
    // a petal before the sun dims the glow behind it (painted over in black: the glow canvas stays opaque)
    if (e) { e.save(); e.fillStyle = 'rgba(0,0,0,.6)'; e.beginPath(); e.ellipse(x, y, sz * .7, sz * .45 * flip, rot, 0, TAU); e.fill(); e.restore(); }
  }
}
// The gate tableau at push k 0..1 (multiplane: sky 2 %, palace 3.5 %, gatehouse 6 %, the approach 10 %, the near
// tree 18 %, about a centre right of the axis, so the tree slides out to the left past the camera); o: { t, push,
// wind, mid(g, e): mid-air life drawn behind the tree } — the banners ripple and the tree sways on twos, its petals fall
// on ones.
export function drawGate(S, o = {}) {
  const { g, e } = S, t = o.t ?? 0, k = o.push ?? 0, [cx, cy] = GATE.pushC;
  const at = s => [cx - cx * s, cy - cy * s, W * s, H * s];
  const layer = (P, s) => {
    const [x, y, w, h] = at(s); g.drawImage(P.c, x, y, w, h);
    e.save(); cutGlow(e, P.c, x, y, w, h);
    if (P.ec) { e.globalCompositeOperation = 'lighter'; e.drawImage(P.ec, x, y, w, h); } e.restore();
  };
  const tf = (s, fn) => { g.save(); g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy); fn(); g.restore(); };
  const sS = 1 + .02 * k, sP = 1 + .035 * k, sG = 1 + .06 * k, sF = 1 + .1 * k, tq = q12(t);
  layer(gateSky(), sS);
  const pal = gatePalace(); layer(pal, sP);
  tf(sP, () => { for (const [px, py, s] of pal.pens) pennant(g, px, py, s * 1.2, f12(t) / 12 * 7 + px * .05, '#69b4ee', '#2a5a9a'); });
  const gh = gateHouse(); layer(gh, sG);
  tf(sG, () => {
    for (const [fx, fy] of gh.fins) pennant(g, fx, fy, 2.4, f12(t) / 12 * 7 + fx * .01, '#69b4ee', '#2a5a9a');
    GATE.banners.forEach(([bx, by, bw, bh], i) => banner(g, bx, by, bw, bh, { P: PAL.golden, t: tq + i * .37, wind: o.wind ?? .5, seed: 11 + i }));
  });
  layer(gateGround(), sF);
  const [sx, sy] = [cx + (GATE.sun[0] - cx) * sS, cy + (GATE.sun[1] - cy) * sS];
  flare(e, sx, sy, .42, '#ffe6b0', { ghostA: .45, rot: .2, streak: 1500 });
  if (o.mid) o.mid(g, e);   // the tableau's mid-air life (its petals), behind the near tree
  // the near tree, in front of everything (also of the flare's glow): pushed fastest, swaying about its foot on twos
  const sN = 1 + .18 * k, nr = gateNear(), [pvx, pvy] = GATE_NEAR.tree.pivot, ft = f12(t) / 12;
  const sway = Math.sin(ft * 1.3) * .0024 + Math.sin(ft * 2.3 + 1) * .0009;
  for (const x of [g, e]) { x.save(); x.translate(cx, cy); x.scale(sN, sN); x.translate(-cx, -cy); x.translate(pvx, pvy); x.rotate(sway); x.translate(-pvx, -pvy); }
  g.drawImage(nr.c, 0, 0);
  cutGlow(e, nr.c, 0, 0, W, H); e.globalCompositeOperation = 'lighter'; e.drawImage(nr.ec, 0, 0); e.globalCompositeOperation = 'source-over';
  g.restore(); e.restore();
  for (const x of [g, e]) { x.save(); x.translate(cx, cy); x.scale(sN, sN); x.translate(-cx, -cy); }
  nearPetals(g, e, t - 8.6);
  g.restore(); e.restore();
}

// ———————————————————————————————— T14: the palace at night (followed) ————————————————————————————————
// The palace close on its hilltop under a crimson-violet night, the upper city's roofs dark around its feet. The plate
// keeps every window dark and records it; nightWindows() lists the lit ones with the time each goes out (stepped on
// twos, the city's first, the palace's after, the last high in the Sun Tower).
export const NIGHT = { palace: [960, 890, .95], pushC: [840, 380], cityMaxY: 930, glowX: 1040 };   // glowX: the horizon glow behind the palace
KEY.followed = {
  ...KEY.night, name: 'followed', side: -1,
  wall: { lit: '#58527e', half: '#38365e', shade: '#22223c', deep: '#16162a', line: '#0e0e1e', hi: '#8c76a6' },
  roof: { lit: '#3a3a66', half: '#28284e', shade: '#171832', line: '#0c0c1c' },
  gold: { lit: '#6c6066', half: '#4a4252', shade: '#26222f', hi: '#a894aa', line: '#16121c' },
  win: { dark: '#141228', lit: '#ffb45c', sun: '#ffb45c' },
  // (cloud: the round-2 night banks, no longer drawn; the plate paints its own heaps, NIGHT_HEAPS / nightHeap)
  cloud: { body: '#36203f', top: '#221634', belly: '#6a2444', lit: '#b8384a', rim: '#d86070', away: [0, -30], glow: .1, softA: .85, softBlur: .2 },
};
const NIGHT_SKY = ['#0b0818', '#1c1230', '#3a1834', '#682038', '#8a2a3a'];
// The night heaps (R3-09, round 3): heaped cumulus masses standing on flat bases, lit from below by the burning
// horizon behind the palace. [x, y (top-left of the nominal box), w, h, seed, depth (0 far … 1 near), peaks [[u, height
// 0..1, width]]], drawn far to near. Far heaps are small, low and hazed toward the sky; near ones tall and darker.
const NIGHT_HEAPS = [
  [1150, 470, 300, 130, 91, 0, [[.4, 1, .22], [.75, .7, .16]]],
  [380, 430, 280, 120, 92, .1, [[.55, 1, .25]]],
  [-120, 250, 640, 330, 93, .6, [[.32, 1, .17], [.62, .78, .16], [.85, .45, .12]]],
  [1300, 150, 700, 400, 94, 1, [[.28, .62, .14], [.52, 1, .17], [.8, .72, .15]]],
];
const HEAP = { top: '#3a2b52', body: '#4a2346', belly: '#782646', shade: '#26173a', lit: '#bc3a50', rim: '#e8707a' };
// One heap as a sprite: big puffs in rows from the flat base up under an envelope of peaks (billows heaped on billows).
// V3-01 (round 4): the puffs are unioned at full alpha into one opaque silhouette first, so the heap reads as a solid
// mass, never as overlapping translucent discs. The whole mass is then shaded at once with the dim-top-to-crimson-belly
// gradient (source-atop); inside it only a few soft value steps (the front billows' tops a little dimmer, blurred: no
// inner cel edges, no inner crescents); the lit crescent and a broken rim go on the outer contour only, on the side
// toward the horizon glow (lx, ly). The crown is cooled toward the sky and its edge softened.
function nightHeap(seed, w, h, lx, ly, depth, peaks) {
  return asset(`aur:night:heap:${seed}`, () => {
    const R = rng(seed);
    const env = u => { let v = .22; for (const [pu, ph, pw] of peaks) v = Math.max(v, ph * Math.exp(-(((u - pu) / pw) ** 2))); return v; };
    const r0 = Math.min(h * .27, 105), P = [];
    for (let yy = 0, row = 0; yy < h; row++) {
      const fr = yy / h, r = r0 * (1 - .4 * fr), step = r * 1.35;
      for (let x = (row % 2 ? step * .5 : 0) + R() * step * .4; x <= w; x += step * (.85 + R() * .35)) {
        if (yy + r * .45 > env(x / w) * h) continue;
        P.push([x + (R() - .5) * r * .4, h - yy - r * .45 + (R() - .5) * r * .2, r * (.75 + R() * .5), fr]);
      }
      yy += r * .72;
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y, r] of P) { x0 = Math.min(x0, x - r * 1.14); x1 = Math.max(x1, x + r * 1.14); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
    const M = 24, padX = Math.ceil(M - Math.min(0, x0)), padY = Math.ceil(M - Math.min(0, y0));
    const CW = Math.ceil(Math.max(w, x1) + padX + M), CH = Math.ceil(Math.max(h, y1) + padY + M), base = padY + h;
    for (const p of P) { p[0] += padX; p[1] += padY; }
    const haze = mix(NIGHT_SKY[2], NIGHT_SKY[3], .5), hz = (1 - depth) * .45, C = {};
    for (const k in HEAP) C[k] = mix(HEAP[k], haze, k === 'lit' || k === 'rim' ? hz * .5 : hz);
    const sideL = Math.sign(lx + padX - CW / 2);
    // the union of a set of puffs, opaque, on its own canvas
    const union = (keep) => {
      const [uc, ug] = canvas(CW, CH); ug.fillStyle = '#000'; ug.beginPath();
      for (const [x, y, r, fr] of P) if (keep(fr)) { ug.moveTo(x + r * 1.14, y); ug.ellipse(x, y, r * 1.14, r * .9, 0, 0, TAU); }
      ug.fill('nonzero'); return uc;
    };
    // a mask = a minus a shifted by (sx, sy), optionally blurred
    const rim = (src, sx, sy, blur) => {
      const [mc, mg] = canvas(CW, CH); if (blur) mg.filter = `blur(${blur}px)`;
      mg.drawImage(src, 0, 0); mg.globalCompositeOperation = 'destination-out'; mg.drawImage(src, sx, sy); mg.filter = 'none'; return mc;
    };
    const tint = (src, col, blur = 0) => { const [tc, tg] = canvas(CW, CH); if (blur) tg.filter = `blur(${blur}px)`; tg.drawImage(src, 0, 0); tg.filter = 'none'; tg.globalCompositeOperation = 'source-in'; tg.fillStyle = col; tg.fillRect(0, 0, CW, CH); return tc; };
    const [c, g] = canvas(CW, CH), [ec, e] = canvas(CW, CH);
    // the mass: one opaque silhouette, then one gradient over it
    const sil = union(() => true);
    g.drawImage(sil, 0, 0);
    g.save(); g.globalCompositeOperation = 'source-in';
    const gr = g.createLinearGradient(0, padY, 0, base); gr.addColorStop(0, C.top); gr.addColorStop(.55, C.body); gr.addColorStop(1, C.belly);
    g.fillStyle = gr; g.fillRect(0, 0, CW, CH); g.restore();
    // a few soft value steps inside: the front (lower) billows' tops a shade dimmer where they stand before the higher
    g.save(); g.globalCompositeOperation = 'source-atop';
    for (const [thr, a] of [[.3, .5], [.58, .4]]) {
      const lower = union(fr => fr < thr), band = rim(lower, 0, r0 * .38, r0 * .1);
      g.globalAlpha = a; g.drawImage(tint(band, C.shade), 0, 0);
    }
    g.restore();
    // the belly: the horizon's glow bleeding up into the mass from below, strongest on the side toward it
    g.save(); g.globalCompositeOperation = 'source-atop';
    airbrush(g, padX + w * (sideL > 0 ? .68 : .32), base, w * .6, h * .36, C.lit, .34);
    g.restore();
    // the lit underside of the whole mass, on the outer contour only: the silhouette minus itself shifted toward the
    // light, falling off up the mass and away from the glow's side; a thin broken rim on its very edge
    { let hx = lx - w / 2, hy = ly - h; const hl = Math.hypot(hx, hy) || 1, L = Math.max(12, h * .085); hx /= hl; hy /= hl;
      const fade = (m, top) => { const mg = m.getContext('2d'); mg.globalCompositeOperation = 'destination-in';
        const vf = mg.createLinearGradient(0, padY, 0, base); vf.addColorStop(0, `rgba(0,0,0,${top})`); vf.addColorStop(.5, 'rgba(0,0,0,.36)'); vf.addColorStop(1, 'rgba(0,0,0,1)'); mg.fillStyle = vf; mg.fillRect(0, 0, CW, CH);
        const hf = mg.createLinearGradient(0, 0, CW, 0), n = sideL > 0; hf.addColorStop(0, `rgba(0,0,0,${n ? .35 : 1})`); hf.addColorStop(1, `rgba(0,0,0,${n ? 1 : .35})`); mg.fillStyle = hf; mg.fillRect(0, 0, CW, CH); return m; };
      const lit = fade(rim(sil, -hx * L, -hy * L), .06), edge = fade(rim(sil, -hx * 2.6, -hy * 2.6), .0);
      // break the rim: keep it only on stretches (deterministic)
      { const eg = edge.getContext('2d'); eg.globalCompositeOperation = 'destination-out'; eg.fillStyle = '#000';
        for (let x = 0; x < CW; x += 26 + R() * 30) if (R() < .35) eg.fillRect(x, 0, 14 + R() * 26, CH); }
      const soft = tint(lit, C.lit, L * 1.4), crisp = tint(lit, C.lit, 1), rl = tint(edge, C.rim);
      g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .45; g.drawImage(soft, 0, 0); g.globalAlpha = .88; g.drawImage(crisp, 0, 0);
      g.globalAlpha = .75; g.drawImage(rl, 0, 0); g.restore();
      e.save(); e.globalAlpha = .3 * (.4 + .6 * depth); e.drawImage(crisp, 0, 0); e.globalAlpha = .25 * (.4 + .6 * depth); e.drawImage(rl, 0, 0); e.restore(); }
    // the crown cooled toward the sky behind it, and the whole edge softened a little (a painted, not cut, edge)
    g.save(); g.globalCompositeOperation = 'source-atop';
    const cg = g.createLinearGradient(0, padY - 10, 0, padY + h * .5); cg.addColorStop(0, rgba(NIGHT_SKY[1], .55)); cg.addColorStop(1, rgba(NIGHT_SKY[1], 0));
    g.fillStyle = cg; g.fillRect(0, 0, CW, CH); g.restore();
    const [oc, og] = canvas(CW, CH); og.filter = 'blur(1.6px)'; og.drawImage(c, 0, 0); og.filter = 'none';
    og.globalAlpha = .7; og.drawImage(c, 0, 0); og.globalAlpha = 1;
    return { c: oc, e: ec, padX, padY };
  });
}
// a horizontal haze band (night mist pooling between the city's tiers), centred on y, hh half-height
const hazeBand = (g, y, hh, a, col = '#3a1836') => vgrad(g, 0, y - hh, W, hh * 2, [[0, rgba(col, 0)], [.5, rgba(col, a)], [1, rgba(col, 0)]]);
// The night city's planes (R3-09), far to near: the upper town on the hill's flanks beside the palace (hazed toward the
// sky's glow, its towers and a dome on the skyline, a few lit windows), the middle town around the ward wall (darker,
// towers, a belfry, gables and chimneys, a few lit windows), the near roofs in silhouette (the caption band). Mist
// pools between the planes. C: wall, roof, rim (the sky glow on the edges toward it), ra (its alpha), lw.
const NIGHT_PLANES = [
  { wall: '#432645', roof: '#38223f', shade: '#2c1a36', rim: '#d0607e', ra: .55, lw: 1.6, win: [5, 8], pWin: .85 },
  { wall: '#271b35', roof: '#1f1630', shade: '#170f26', rim: '#b0507a', ra: .42, lw: 1.8, win: [7, 12], pWin: .7 },
  { wall: '#140f21', roof: '#0f0b1a', shade: '#0a0814', rim: '#7a3458', ra: .32, lw: 2, win: [9, 15], pWin: 0 },
];
// One building of the night city (screen px): x left, yb base (its foot is hidden by the plane in front), w, h wall
// height, rh roof height, kind; C a plane. Windows are drawn dark; some are recorded as candidates to light (wins).
function nightBuilding(g, R, x, yb, w, h, rh, kind, C, wins, K) {
  const top = yb - h, rim = rgba(C.rim, C.ra), edge = (pts) => strokePts(g, pts, rim, C.lw);
  const far = x + w / 2 < NIGHT.glowX ? -1 : 1;   // the side away from the glow behind the palace (in shade)
  const box = (x0, x1, t0) => { fillPts(g, [[x0, yb + 90], [x0, t0], [x1, t0], [x1, yb + 90]], C.wall); const xs = far < 0 ? x0 : x1, xm = lerp(xs, far < 0 ? x1 : x0, .22); fillPts(g, [[xs, yb + 90], [xs, t0], [xm, t0], [xm, yb + 90]], C.shade); };
  const winsOn = (x0, x1, t0, n) => {
    const [ww, wh] = C.win;
    for (let k = 0; k < n; k++) {
      const wx = lerp(x0, x1, (k + .5) / n) + (R() - .5) * 4, wy = t0 + 14 + R() * Math.max(4, (yb - t0) * .45) + wh;
      if (wy > yb - 2) continue;
      archWin(g, wx, wy, ww, wh, K.win.dark);
      if (C.pWin && R() < C.pWin) wins.push([wx - ww / 2, wy - wh, ww, wh, 'city', wins.length]);
    }
  };
  if (kind === 'tower') {                        // a slim round tower under a tall cone, a finial
    const r = w * .5, cx = x + r, t0 = top - rh * .4;
    box(cx - r, cx + r, t0); edge([[cx + r, t0], [cx + r, t0 + 26]]);
    fillPts(g, [[cx - r * 1.25, t0 + 2], [cx, t0 - rh * 1.6], [cx + r * 1.25, t0 + 2]], C.roof);
    fillPts(g, [[cx + far * r * 1.25, t0 + 2], [cx, t0 - rh * 1.6], [cx + far * r * .2, t0 + 2]], C.shade);
    edge([[cx - r * 1.25, t0 + 2], [cx, t0 - rh * 1.6], [cx + r * 1.25, t0 + 2]]);
    strokePts(g, [[cx, t0 - rh * 1.6], [cx, t0 - rh * 1.6 - 12]], rim, 1.4);
    winsOn(cx - r * .4, cx + r * .4, t0 + 10, 1); winsOn(cx - r * .4, cx + r * .4, t0 + 60, 1);
    return;
  }
  if (kind === 'square') {                       // a square tower with crenellations
    const t0 = top - rh * .9; box(x, x + w, t0);
    for (let mx = x; mx < x + w - 4; mx += 12) fillPts(g, [[mx, t0], [mx, t0 - 9], [mx + 7, t0 - 9], [mx + 7, t0]], C.wall);
    edge([[x - 1, t0 - 9], [x + w + 1, t0 - 9]]); winsOn(x + 6, x + w - 6, t0 + 6, 2); winsOn(x + 6, x + w - 6, t0 + 70, 1);
    return;
  }
  if (kind === 'belfry') {                       // a square belfry: the open arch shows the glowing sky, a pyramid roof
    const t0 = top - rh * .7; box(x, x + w, t0);
    const aw = w * .42, ax = x + w / 2, ay = t0 + 44;
    archWin(g, ax, ay, aw, 34, mix(C.rim, C.wall, .5)); fillPts(g, [[ax - 4, ay], [ax - 4, ay - 18], [ax + 4, ay - 18], [ax + 4, ay]], C.wall);
    fillPts(g, [[x - 5, t0 + 2], [ax, t0 - rh * 1.1], [x + w + 5, t0 + 2]], C.roof); fillPts(g, [[far < 0 ? x - 5 : x + w + 5, t0 + 2], [ax, t0 - rh * 1.1], [ax + far * 3, t0 + 2]], C.shade);
    edge([[x - 5, t0 + 2], [ax, t0 - rh * 1.1], [x + w + 5, t0 + 2]]); winsOn(x + 6, x + w - 6, t0 + 64, 1);
    return;
  }
  if (kind === 'dome') {                         // a domed hall with a small lantern
    box(x, x + w, top); const r = w * .38, cx = x + w / 2;
    g.fillStyle = C.roof; g.beginPath(); g.ellipse(cx, top + 1, r, r * 1.05, 0, Math.PI, 0); g.fill();
    g.fillStyle = C.shade; g.beginPath(); if (far < 0) g.ellipse(cx, top + 1, r, r * 1.05, 0, Math.PI, Math.PI * 1.45); else g.ellipse(cx, top + 1, r, r * 1.05, 0, Math.PI * 1.55, Math.PI * 2); g.lineTo(cx, top + 1); g.fill();
    g.strokeStyle = rim; g.lineWidth = C.lw; g.beginPath(); if (far < 0) g.ellipse(cx, top + 1, r, r * 1.05, 0, Math.PI * 1.15, Math.PI * 1.95); else g.ellipse(cx, top + 1, r, r * 1.05, 0, Math.PI * 1.05, Math.PI * 1.85); g.stroke();
    fillPts(g, [[cx - 4, top - r * 1.05 + 2], [cx - 4, top - r * 1.05 - 10], [cx + 4, top - r * 1.05 - 10], [cx + 4, top - r * 1.05 + 2]], C.wall);
    edge([[cx, top - r * 1.05 - 10], [cx, top - r * 1.05 - 20]]); winsOn(x + 8, x + w - 8, top + 4, 3);
    return;
  }
  if (kind === 'wall') {                         // a stretch of wall walk with merlons
    box(x, x + w, top);
    for (let mx = x; mx < x + w - 4; mx += 14) fillPts(g, [[mx, top], [mx, top - 10], [mx + 8, top - 10], [mx + 8, top]], C.wall);
    edge([[x, top - 10], [x + w, top - 10]]);
    return;
  }
  box(x, x + w, top);
  let roof;
  if (kind === 'hip') roof = [[x - 6, top + 2], [x + w * .28, top - rh * .7], [x + w * .72, top - rh * .7], [x + w + 6, top + 2]];
  else if (kind === 'steep') roof = [[x - 4, top + 2], [x + w / 2, top - rh * 1.5], [x + w + 4, top + 2]];
  else roof = [[x - 5, top + 2], [x + w / 2, top - rh], [x + w + 5, top + 2]];
  fillPts(g, roof, C.roof);
  if (far < 0) fillPts(g, [roof[0], roof[1], [roof[1][0] - 2, top + 2]], C.shade); else { const n = roof.length; fillPts(g, [roof[n - 1], roof[n - 2], [roof[n - 2][0] + 2, top + 2]], C.shade); }
  edge(roof.slice(kind === 'hip' ? 1 : 0, kind === 'hip' ? 3 : 3));
  if (kind === 'steep' || R() < .35) {          // a chimney
    const cx = x + w * (.62 + R() * .2), cy = top - rh * (kind === 'steep' ? .55 : .45);
    fillPts(g, [[cx, cy + 16], [cx, cy - 16], [cx + 8, cy - 16], [cx + 8, cy + 16]], C.wall); edge([[cx, cy - 16], [cx + 8, cy - 16]]);
  }
  winsOn(x + 6, x + w - 6, top, Math.max(1, Math.floor(w / 34)));
}
// The night palace plate: the sky, the banks, the hill, then the palace and the city in three planes with mist pooling
// between them. The city is painted twice: first without the mist on a scratch canvas, to find which windows stay
// visible (later layers cover some), then with it for the plate.
export function nightPalacePlate() {
  return asset('aur:night:palace', () => {
    const K = KEY.followed, P = plate(W, H, 0, 0), { g, e } = P, R = rng(1401), [px, py, ps] = NIGHT.palace;
    vgrad(g, 0, 0, W, 900, NIGHT_SKY.map((c, i) => [i / 4, c])); g.fillStyle = NIGHT_SKY[4]; g.fillRect(0, 900, W, H - 900);
    for (let i = 0; i < 160; i++) { const x = R() * W, y = R() * R() * 560, a = .25 + R() * .6; g.fillStyle = rgba('#e8e0ff', a * (1 - y / 600)); g.fillRect(x, y, 1.6, 1.6); }
    airbrush(g, px + 80, 860, 900, 260, '#b0303c', .32); airbrush(e, px + 80, 880, 700, 160, '#8a2030', .18);
    // the heaps (far to near), lit from below by that glow, their lit undersides on the glow canvas faintly
    for (const [x, y, w, h, seed, depth, peaks] of NIGHT_HEAPS) {
      const sp = nightHeap(seed, w, h, NIGHT.glowX - x, 880 - y, depth, peaks);
      g.drawImage(sp.c, x - sp.padX, y - sp.padY); e.save(); e.globalCompositeOperation = 'lighter'; e.drawImage(sp.e, x - sp.padX, y - sp.padY); e.restore();
    }
    // the hilltop under the palace
    const hillY = x => 900 - Math.cos((x - px) / 1100 * Math.PI / 2) * 60 + Math.sin(x * .013) * 6;
    const hill = []; for (let x = -20; x <= W + 20; x += 16) hill.push([x, hillY(x)]);
    fillPts(g, [...hill, [W + 20, H + 10], [-20, H + 10]], '#120f22');
    const city = (g, e, mist) => {
      const Rr = rng(1402), wins = [];
      palace(g, e, px, py, ps, K, { win: 'dark', winList: wins, seed: 77 });
      if (mist) hazeBand(g, py + 2, 40, .3);
      // plane A: the upper town on the flanks, standing on the hill; slim towers and a dome on the skyline
      const A = NIGHT_PLANES[0], itemsA = [];
      for (const [x0, x1] of [[-40, 586], [1336, 1960]]) {
        let x = x0 + Rr() * 20;
        while (x < x1) {
          const w = 44 + Rr() * 46, r = Rr(), kind = r < .5 ? 'gable' : r < .78 ? 'hip' : 'steep';
          itemsA.push([x, w, 40 + Rr() * 44, 18 + Rr() * 22, kind]); x += w * (.82 + Rr() * .3);
        }
      }
      for (const [x, w, h, rh, kind] of [[112, 26, 120, 56, 'tower'], [404, 24, 104, 50, 'tower'], [1568, 28, 128, 60, 'tower'], [1822, 24, 110, 52, 'tower'], [1680, 84, 60, 0, 'dome'], [236, 46, 98, 28, 'square']]) itemsA.push([x, w, h, rh, kind]);
      itemsA.sort((a, b) => (a[4] === 'tower' || a[4] === 'square' || a[4] === 'dome' ? 0 : 1) - (b[4] === 'tower' || b[4] === 'square' || b[4] === 'dome' ? 0 : 1));
      for (const [x, w, h, rh, kind] of itemsA) nightBuilding(g, Rr, x, hillY(x + w / 2) + 26, w, h, rh, kind, A, wins, K);
      if (mist) { hazeBand(g, 884, 44, .46, '#6a2446'); hazeBand(g, 872, 20, .22, '#8a3050'); }
      // plane B: the ward wall with its two round towers before the palace, the middle town to either side of it
      fillPts(g, [[px - 520, 905], [px + 520, 905], [px + 520, 1000], [px - 520, 1000]], '#1e1832');
      g.fillStyle = '#1e1832'; for (let x = px - 516; x < px + 510; x += 26) g.fillRect(x, 893, 14, 13);
      strokePts(g, [[px - 520, 893], [px + 520, 893]], rgba('#a04a72', .32), 1.4);
      for (const tx of [px - 520, px + 520]) { cylinder(g, tx, 820, 1000, 34, { lit: '#2c2a4c', half: '#22203c', shade: '#141326', hi: '#4a3e66' }, -1, { ell: .2 }); cone(g, tx, 821, 42, 120, { lit: '#262648', shade: '#121228' }, -1, { ell: .2 }); }
      const B = NIGHT_PLANES[1];
      for (const [x0, x1] of [[-50, 410], [1506, 1970]]) {
        let x = x0 + Rr() * 16;
        while (x < x1) {
          const w = 62 + Rr() * 70, r = Rr(), kind = r < .42 ? 'gable' : r < .72 ? 'hip' : 'steep';
          nightBuilding(g, Rr, x, 962 + Rr() * 12, w, 70 + Rr() * 52, 26 + Rr() * 30, kind, B, wins, K); x += w * (.78 + Rr() * .3);
        }
      }
      for (const [x, yb, w, h, rh, kind] of [[300, 968, 56, 150, 46, 'belfry'], [1620, 970, 52, 140, 30, 'square'], [10, 960, 210, 64, 0, 'wall'], [1760, 966, 58, 160, 44, 'belfry']]) nightBuilding(g, Rr, x, yb, w, h, rh, kind, B, wins, K);
      if (mist) hazeBand(g, 968, 36, .4, '#5a2042');
      // plane C: the near roofs in silhouette (the caption band; their windows stay dark)
      const Cn = NIGHT_PLANES[2];
      let x = -60 + Rr() * 30;
      while (x < W + 40) {
        const w = 90 + Rr() * 110, r = Rr(), kind = r < .45 ? 'gable' : r < .8 ? 'hip' : 'steep';
        nightBuilding(g, Rr, x, 1060 + Rr() * 20, w, 60 + Rr() * 40, 34 + Rr() * 40, kind, Cn, wins, K); x += w * (.74 + Rr() * .3);
      }
      return wins;
    };
    // the windows still visible, from the mist-free pass
    const [sc, sg] = canvas(W, H), [, se] = canvas(W, H), wins = city(sg, se, false);
    const img = sg.getImageData(0, 0, W, H).data, wd = [20, 18, 40];
    for (let i = wins.length - 1; i >= 0; i--) {
      const [x, y, w, h] = wins[i], ix = Math.round(x + w / 2), iy = Math.round(y + h * .62), o = (iy * W + ix) * 4;
      if (ix < 0 || iy < 0 || ix >= W || iy >= H || img[o + 3] < 250 || Math.abs(img[o] - wd[0]) + Math.abs(img[o + 1] - wd[1]) + Math.abs(img[o + 2] - wd[2]) > 12) wins.splice(i, 1);
    }
    city(g, e, true);
    // a faint crimson-violet rim from the sky glow behind, on the palace's upper edges
    g.save(); g.globalCompositeOperation = 'source-atop'; vgrad(g, 0, 0, W, 900, [[0, rgba('#000000', 0)], [.6, rgba('#3a1836', .18)], [1, rgba('#5a1e36', .3)]]); g.restore();
    P.wins = wins;
    return P;
  });
}
// lit windows with the time each goes out: [x, y, w, h, tOff] (screen px at push 0), stepped on twos from the first
// step at or after t0; the city's windows in the bottom band (below NIGHT.cityMaxY) stay dark. The last, the highest
// window of the palace (in the Sun Tower), goes out on the first frame at or after t1 (the black frame).
export function nightWindows(t0 = 66.6, t1 = 68.1) {
  return asset(`aur:night:wins:${t0}:${t1}`, () => {
    const P = nightPalacePlate(), lit = [];
    let top = -1; P.wins.forEach((wv, k) => { if (wv[4] !== 'city' && (top < 0 || wv[1] < P.wins[top][1])) top = k; });
    for (const [x, y, w, h, kind, i] of P.wins) {
      if (kind === 'city' && y + h / 2 > NIGHT.cityMaxY) continue;
      if (i === P.wins[top][5] || hash(i * 7.31 + (kind === 'city' ? 3 : 0)) < (kind === 'city' ? .72 : .58)) lit.push([x, y, w, h, kind, i]);
    }
    const last = lit.findIndex(wv => wv[5] === P.wins[top][5]);
    const city = lit.filter(w => w[4] === 'city'), pal = lit.filter((w, k) => w[4] !== 'city' && k !== last);
    const order = a => a.map((w, k) => [w, hash(k * 3.17 + w[0] * .01)]).sort((p, q) => p[1] - q[1]).map(p => p[0]);
    const out = [], tc = lerp(t0, t1, .42), first = Math.ceil(t0 * 12 - 1e-6) / 12;
    order(city).forEach((w, k, a) => out.push([w[0], w[1], w[2], w[3], Math.max(first, Math.floor((t0 + (tc - t0) * (k + 1) / (a.length + 1)) * 12) / 12)]));
    order(pal).forEach((w, k, a) => out.push([w[0], w[1], w[2], w[3], Math.floor((t0 + .25 + (t1 - .2 - t0 - .25) * (k + 1) / (a.length + 1)) * 12) / 12]));
    const L = lit[last]; out.push([L[0], L[1], L[2], L[3], Math.ceil(t1 * 24 - 1e-6) / 24]);
    return out;
  });
}
// The tableau: o { t, push 0..1, t0, t1 } — windows lit until their time (stepped), drawn warm with glow; the last
// carries a small halo (~40 px) that goes with it. The push closes in on the Sun Tower (NIGHT.pushC), 6 %.
export function drawFollowed(S, o = {}) {
  const { g, e } = S, t = o.t ?? 0, k = o.push ?? 0, [cx, cy] = NIGHT.pushC, s = 1 + .06 * k;
  const P = nightPalacePlate(), x0 = cx - cx * s, y0 = cy - cy * s;
  g.drawImage(P.c, x0, y0, W * s, H * s);
  e.save(); e.globalCompositeOperation = 'lighter'; e.drawImage(P.ec, x0, y0, W * s, H * s); e.restore();
  g.save(); g.translate(x0, y0); g.scale(s, s); e.save(); e.translate(x0, y0); e.scale(s, s);
  const wl = nightWindows(o.t0 ?? 66.6, o.t1 ?? 68.1), L = wl[wl.length - 1];
  if (t < L[4]) { const lx = L[0] + L[2] / 2, ly = L[1] + L[3] / 2; airbrush(g, lx, ly, 40, 40, '#ff9a48', .16); airbrush(e, lx, ly, 40, 40, '#ffae58', .3); }
  for (const [x, y, w, h, tOff] of wl) {
    if (t >= tOff) continue;
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#ffd890'); gr.addColorStop(1, '#ff9a48');
    archWin(g, x + w / 2, y + h, w, h, gr);
    g.fillStyle = rgba('#fff2c8', .8); g.fillRect(x + w * .3, y + h * .35, w * .4, h * .45);
    glowRect(e, x, y, w, h, '#ffae58', .9);
  }
  g.restore(); e.restore();
}

// ———————————————————————————————— T16: the ages pass ————————————————————————————————
// World coords of the locked panorama (= screen). The earth closes over the ruins in three steps (moundPlate(k): its
// front rises from the hill's foot to above the broken palace: night earth under crimson grass, broken stones of the
// old city half-buried in it, a cold rim along the crest); crimson trees grow on its slopes; Feilheim, a different
// gothic silhouette (a cathedral with twin west towers, flying buttresses, a transept with a rose window, a crossing
// tower with a needle spire and an apse; steep-gabled houses, thin towers, a crenellated wall with a gate and a road
// down the hill), stands upon it under a large moon. Everything is backlit by the moon (AGES.moon): the faces toward
// us are in shadow, the edges toward the moon carry a silver rim. The palette is T17's (the Awakening Grounds).
export const AGES = { cx: 796, moon: [1010, 262, 150], moonFrom: [1520, 700], mound: [[700, 690], [612, 730], [452, 800]] };
export function moundTop(k, x) {
  const [cr, hw] = AGES.mound[k - 1], u = Math.min(1, Math.abs(x - AGES.cx) / hw);
  return Math.min(930, cr + (918 - cr) * Math.pow(u, 1.9) + Math.sin(x * .021 + k * 1.7) * 4 * k + Math.sin(x * .057 + k) * 2.5);
}
const AN = {
  stone: { hi: '#8e98c6', lit: '#56608e', mid: '#363c64', dark: '#242846', deep: '#15172a', line: '#0e1028' },
  grass: ['#1a0512', '#2a0819', '#3e0c22', '#56122c', '#721a34'], grassLit: '#b0526c',
  bark: { deep: '#09070f', dark: '#120f1e', mid: '#1c182c', lit: '#2e2c4c', rim: '#6c78b0' },
  leaf: { base: '#2c0a1d', band: '#55142f', lit: '#942b4a', rim: '#cc6e8e', line: '#16040e' },
  earth: ['#0b0a17', '#121126', '#1a1934', '#24234a'], rim: '#b4c2f0',
};
// the unit vector toward the moon from (x, y)
const toMoon = (x, y) => { const dx = AGES.moon[0] - x, dy = AGES.moon[1] - y, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
// how much a point on the crest faces the moon: 1 under it, falling off to the sides
const moonNear = x => .3 + .7 * Math.exp(-Math.pow((x - AGES.moon[0]) / 460, 2));
// a broken stone of Aurelheim half-buried in the earth: kind 0 a column stump, 1 a toppled drum, 2 a wall stub with
// an arch; (x, y) where it meets the earth, s scale. The moon is behind: a dark face, a rim on the edges toward it.
function ruinStone(g, R, x, y, s, kind) {
  const C = AN.stone, [mx] = toMoon(x, y), side = mx > 0 ? 1 : -1;
  const rimmed = (pts, col) => {
    const p = poly(pts); g.save(); g.clip(p); g.fillStyle = C.lit; g.fill(p);
    g.translate(-side * 2.2 * s, 1.6 * s); g.fillStyle = col; g.fill(p); g.restore();
    g.strokeStyle = C.line; g.lineWidth = Math.max(.8, s * .9); g.lineJoin = 'round'; g.stroke(p);
  };
  if (kind === 0) {
    const r = (5 + R() * 4) * s, h = (14 + R() * 22) * s, top = [];
    for (let i = 0; i <= 4; i++) top.push([x - r + i * r / 2, y - h + (i % 2 ? -1 : 1) * (1 + R() * 4) * s - (i === 1 ? 5 * s : 0)]);
    rimmed([[x - r, y + 4 * s], ...top, [x + r, y + 4 * s]], C.dark);
    g.fillStyle = rgba(C.deep, .7); for (let k = -1; k <= 1; k += 2) g.fillRect(x + k * r * .4 - .6, y - h + 6 * s, 1.2, h - 6 * s);
    // the old capital's moulding, fallen beside it
    if (R() < .5) rimmed([[x + side * r * 1.3, y + 4 * s], [x + side * r * 1.4, y - 4 * s], [x + side * r * 2.8, y - 5 * s], [x + side * r * 3, y + 4 * s]], C.mid);
  } else if (kind === 1) {
    const L = (24 + R() * 20) * s, r = (5 + R() * 3) * s, a = (R() - .5) * .5, ca = Math.cos(a), sa = Math.sin(a);
    const P2 = (u, v) => [x + u * ca - v * sa, y + u * sa + v * ca];
    rimmed([P2(-L / 2, 3 * s), P2(-L / 2, -2 * r), P2(L / 2, -2 * r), P2(L / 2, 3 * s)], C.dark);
    g.save(); g.translate(...P2(L / 2, -r)); g.rotate(a); g.fillStyle = C.mid; g.beginPath(); g.ellipse(0, 0, r * .45, r, 0, 0, TAU); g.fill();
    g.strokeStyle = C.line; g.lineWidth = .9; g.stroke(); g.restore();
  } else {
    const w = (16 + R() * 14) * s, h = (18 + R() * 18) * s, top = [];
    for (let i = 0; i <= 5; i++) top.push([x - w / 2 + i * w / 5, y - h * (i === 2 || i === 3 ? 1 : .5 + R() * .4)]);
    rimmed([[x - w / 2, y + 4 * s], ...top, [x + w / 2, y + 4 * s]], C.dark);
    const aw = w * .32, ah = h * .5;     // the arched window, dark
    g.fillStyle = C.deep; g.beginPath(); g.moveTo(x - aw / 2, y + 2 * s); g.lineTo(x - aw / 2, y - ah + aw / 2); g.arc(x, y - ah + aw / 2, aw / 2, Math.PI, 0); g.lineTo(x + aw / 2, y + 2 * s); g.closePath(); g.fill();
  }
}
// crimson grass: a clump of blades rooted along a contour, dark in the moon's shadow, the tips lit on the crest
function grassClump(g, R, x, y, w, n, h, lit) {
  for (let i = 0; i < n; i++) {
    const bx = x + (R() - .5) * w, by = y + (R() - .5) * w * .12, bh = h * (.5 + R() * .7), lean = (R() - .45) * .5;
    g.strokeStyle = AN.grass[Math.min(4, Math.floor(R() * 3) + (lit > .5 ? 1 : 0))]; g.lineWidth = 1 + R() * .9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + lean * bh * .3, by - bh * .6, bx + lean * bh, by - bh); g.stroke();
    if (lit > 0 && R() < lit) { g.strokeStyle = rgba(AN.grassLit, .55 * lit); g.lineWidth = .9; g.beginPath(); g.moveTo(bx + lean * bh * .7, by - bh * .8); g.lineTo(bx + lean * bh, by - bh); g.stroke(); }
  }
}
export function moundPlate(k) {
  return asset(`aur:mound:${k}`, () => {
    const P = plate(1840, 780, -40, 400), { g, e } = P, R = rng(900 + k), cx = AGES.cx, [crown, hw] = AGES.mound[k - 1];
    const top = []; for (let x = -40; x <= 1800; x += 6) top.push([x, moundTop(k, x)]);
    const BP = poly([...top, [1800, 1180], [-40, 1180]]);
    // the earth in the moon's shadow: a cold haze on the upper slopes, darker toward the foot and the far (left) side
    const gr = g.createLinearGradient(0, crown, 0, crown + 520);
    gr.addColorStop(0, AN.earth[3]); gr.addColorStop(.22, AN.earth[2]); gr.addColorStop(.6, AN.earth[1]); gr.addColorStop(1, AN.earth[0]);
    g.fillStyle = gr; g.fill(BP);
    g.save(); g.clip(BP);
    const gh = g.createLinearGradient(cx - 900, 0, cx + 900, 0);
    gh.addColorStop(0, rgba('#04030a', .5)); gh.addColorStop(.5, rgba('#04030a', 0)); gh.addColorStop(.72, rgba('#3a3a6c', .14)); gh.addColorStop(1, rgba('#04030a', .2));
    g.fillStyle = gh; g.fillRect(-40, 400, 1840, 780);
    // the moon's spill just under the crest
    for (let i = 0; i < 5; i++) strokePts(g, top.map(([x, y]) => [x, y + 5 + i * 9]), rgba('#3a3c6e', (.16 - i * .03) * 1), 10);
    // the buried terraces: soft folds following the crest, a lit lip toward the moon over a shadowed hollow
    for (let i = 0; i < 8; i++) {
      const d = 46 + i * 40 + R() * 14, fold = top.map(([x, y]) => [x, y + d * (.55 + .45 * Math.min(1, Math.abs(x - cx) / hw)) + Math.sin(x * .013 + i) * 6]);
      strokePts(g, fold, rgba('#06050e', .32), 7);
      strokePts(g, fold.map(([x, y]) => [x, y - 5]), rgba('#2c2c58', .22), 2.4);
    }
    // crimson grass in clumps along the folds, denser toward the crest
    for (let i = 0; i < 260 + k * 60; i++) {
      const x = cx + (R() - .5) * hw * 2.1, d = Math.pow(R(), 1.7) * 380, y = moundTop(k, x) + 8 + d;
      grassClump(g, R, x, y, 26 + R() * 40, 8 + Math.floor(R() * 10), 7 + R() * 7 + d * .02, d < 40 ? moonNear(x) : 0);
    }
    // the old city's broken stones half-buried in the earth (more while the burial is young)
    const nr = [16, 12, 7][k - 1];
    for (let i = 0; i < nr; i++) {
      const x = cx + (R() - .5) * hw * (k === 3 ? 1.7 : 1.5), d = 16 + Math.pow(R(), 1.4) * (k === 3 ? 260 : 200), y = moundTop(k, x) + d;
      if (k === 3 && Math.abs(x - cx) < 300 && d < 90) continue;      // the crown is Feilheim's
      ruinStone(g, R, x, y, .8 + d / 260 + R() * .3, Math.floor(R() * 3));
      grassClump(g, R, x, y + 4, 40, 10, 8, 0);
    }
    // crimson brambles: low tangled masses, dark, a few leaves catching the moon; a breath of glow
    for (let i = 0; i < 14 + k * 4; i++) {
      const x = cx + (R() - .5) * hw * 1.9, y = moundTop(k, x) + 14 + R() * R() * 260, r = 7 + R() * 10;
      g.fillStyle = AN.grass[1]; g.fill(lumpy(x, y, r * 1.5, R, 16, .55, .36)); g.fillStyle = AN.grass[2]; g.fill(lumpy(x - r * .2, y - r * .22, r * .95, R, 14, .6, .3));
      for (let j = 0; j < 4; j++) { g.strokeStyle = AN.grass[1]; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + (R() - .5) * r * 2, y); g.quadraticCurveTo(x + (R() - .5) * r * 3, y - r * (.6 + R()), x + (R() - .5) * r * 3, y - r * .2); g.stroke(); }
      if (R() < .5) blob(g, x + r * .3, y - r * .45, r * .3, r * .14, AN.leaf.lit);
      airbrush(e, x, y, r * 2.4, r * 1.2, '#ff2e48', .035);
    }
    g.restore();
    // the crest: tufts against the sky, and the moon's silver rim along it (strongest toward the moon)
    for (const [x, y] of top) {
      if (R() < .35) continue;
      const h = 3 + R() * 8, lean = (R() - .5) * 4;
      g.strokeStyle = AN.grass[0]; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y + 3); g.lineTo(x + lean, y - h); g.stroke();
      if (R() < moonNear(x)) { g.strokeStyle = rgba(AN.grassLit, .6); g.lineWidth = .9; g.beginPath(); g.moveTo(x + lean * .6, y - h * .6); g.lineTo(x + lean, y - h); g.stroke(); }
    }
    for (let i = 1; i < top.length; i++) {
      const [x0, y0] = top[i - 1], [x1, y1] = top[i]; if (y0 > 905) continue;
      g.strokeStyle = rgba(AN.rim, .75 * moonNear(x0)); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x0, y0 + .5); g.lineTo(x1, y1 + .5); g.stroke();
    }
    return P;
  });
}
// one leafy lobe of a crimson crown: rim → lit band → mid band → base, each shifted further from the moon (hard
// steps, as a background painter blocks a backlit mass), then a dark line
function crimsonLobe(g, R, x, y, r) {
  if (r < 1.2) return;
  const p = lumpy(x, y, r, R, 14, .34, .78), [mx, my] = toMoon(x, y), L = AN.leaf;
  g.save(); g.clip(p);
  g.fillStyle = L.rim; g.fill(p);
  g.translate(-mx * 1.8, -my * 1.8); g.fillStyle = L.lit; g.fill(p);
  g.translate(-mx * r * .16, -my * r * .16); g.fillStyle = L.band; g.fill(p);
  g.translate(-mx * r * .26, -my * r * .26); g.fillStyle = L.base; g.fill(p);
  g.restore();
  g.strokeStyle = L.line; g.lineWidth = 1; g.lineJoin = 'round'; g.stroke(p);
}
// A crimson tree growing (grow 0..1: trunk, limbs, then the crown swelling; the caller steps grow on twos). A gnarled
// trunk and limbs in dark bark with a moon rim, a crown of crimson lobes lit from the moon's side. Shape fixed by seed.
export function crimsonTree(g, e, x, y, s, grow, seed) {
  if (grow <= 0) return;
  const R = rng(seed), K = AN.bark;
  const tg = smooth(clamp(grow / .4)), lg = smooth(clamp((grow - .18) / .42)), cg = smooth(clamp((grow - .42) / .58));
  const th = (52 + R() * 20) * s, lean = (R() - .5) * .4, tx = x + lean * th * tg, ty = y - th * tg;
  const side = toMoon(x, y - th)[0] > 0 ? 1 : -1, w0 = 6 * s, w1 = 2.2 * s, mx = lerp(x, tx, .5) + (R() - .5) * 7 * s, my = lerp(y, ty, .5);
  const trunk = [[x - w0 * 1.9, y + 3], [x - w0, y - 5 * s], [mx - w0 * .65, my], [tx - w1, ty], [tx + w1, ty], [mx + w0 * .65, my], [x + w0, y - 5 * s], [x + w0 * 2, y + 3]];
  fillPts(g, trunk, K.dark);
  strokePts(g, side > 0 ? trunk.slice(4, 8) : trunk.slice(0, 4), rgba(K.rim, .85), 1.2);
  const nL = 4 + Math.floor(R() * 2), ends = [];
  for (let i = 0; i < nL; i++) {
    const u = .55 + R() * .45, bx = lerp(x, tx, u), by = lerp(y, ty, u);
    const a = -Math.PI / 2 + (i - (nL - 1) / 2) * .62 + (R() - .5) * .3, L = (22 + R() * 20) * s * lg;
    const ex = bx + Math.cos(a) * L, ey = by + Math.sin(a) * L, kx = (bx + ex) / 2 + Math.cos(a + 1.3) * 5 * s, ky = (by + ey) / 2 + Math.sin(a + 1.3) * 5 * s;
    if (L > 1) {
      g.strokeStyle = K.dark; g.lineWidth = Math.max(1, 3.4 * s * (1 - i * .06)); g.lineCap = 'round';
      g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(kx, ky, ex, ey); g.stroke();
      if (Math.cos(a) * side > 0) { g.strokeStyle = rgba(K.rim, .6); g.lineWidth = .9; g.beginPath(); g.moveTo(bx, by - 1.2 * s); g.quadraticCurveTo(kx, ky - 1.2 * s, ex, ey - 1.2 * s); g.stroke(); }
    }
    ends.push([ex, ey, (13 + R() * 9) * s]);
  }
  if (cg <= 0) return;
  // the crown: the back lobes first (higher), the front ones over them
  const lobes = [];
  for (const [ex, ey, r0] of ends) { lobes.push([ex, ey - r0 * .3, r0]); if (R() < .7) lobes.push([ex + (R() - .5) * r0 * 1.2, ey - r0 * .9, r0 * .72]); }
  lobes.push([tx, ty - 16 * s, 17 * s]);
  lobes.sort((p, q) => p[1] - q[1]);
  for (const [lx, ly, r0] of lobes) crimsonLobe(g, R, lx, ly + (1 - cg) * r0 * .5, r0 * cg);
  if (e) airbrush(e, tx, ty - 18 * s, 46 * s * cg, 34 * s * cg, '#ff2e48', .045 * cg);
}
// where the crimson trees stand: on the slopes outside Feilheim's wall (x, y on the mound's surface, scale, seed)
export const TREES = [[262, 0, 1.0, 21], [338, 0, .82, 22], [410, 0, 1.08, 23], [1228, 0, 1.0, 24], [1312, 0, .86, 25], [1396, 0, 1.12, 26], [1478, 0, .8, 27]].map(([x, , s, seed]) => [x, moundTop(3, x) + 8, s, seed]);
// Feilheim on the mound: dark indigo, moon-silver rims on the edges toward the moon. Built from hard-cornered polygons
// (gothic: pointed gables, spires, pinnacles); no dome, no gold. Cold and forgotten: the cathedral dark, its rose
// window holding only the moon, the north-west tower's spire snapped, one bay of the nave roofless (its bare ribs
// against the moon); a handful of embers in the houses, nothing more.
export function feilheimPlate() {
  return asset('aur:feilheim', () => {
    const P = plate(1400, 760, 120, 40), { g, e } = P, R = rng(1611);
    const B = { far: '#272d50', back: '#1e2344', body: '#161a35', front: '#191d3b', roof: '#0f1229', rim: '#c4d2ff', hole: '#0a0c1c', win: '#ffb45c' };
    const gy = x => moundTop(3, x) + 6;
    const wins = [], EMBERS = 4; let embers = 0;
    const win = (x, y, w, h, a = 1) => wins.push([x, y, w, h, a]);
    // a house window: an ember (dim, warm) while the few are not spent, else a dark hole (one draw from R either way)
    const hwin = (x, y, w, h, lit) => { if (R() < lit && embers < EMBERS) { embers++; win(x, y, w, h, .35); } else { g.fillStyle = B.hole; g.fillRect(x, y, w, h); } };
    // rim trick: the silhouette in the rim colour, then the body over it shifted away from the moon
    const solid = (pts, col, rimA = .85, rw = 2.2) => {
      const p = poly(pts); let sx = 0, sy = 0; for (const q of pts) { sx += q[0]; sy += q[1]; }
      const [mx, my] = toMoon(sx / pts.length, sy / pts.length);
      g.save(); g.clip(p); if (rimA > 0) { g.fillStyle = rgba(B.rim, rimA); g.fill(p); }
      g.translate(-mx * rw, -my * rw); g.fillStyle = col; g.fill(p); g.restore();
    };
    // a lancet (pointed) opening, (x, y) its top-left
    const lancet = (x, y, w, h, col = B.hole) => fillPts(g, [[x, y + h], [x, y + w * .7], [x + w / 2, y], [x + w, y + w * .7], [x + w, y + h]], col);
    const pinnacle = (x, yb, w, h, col = B.body) => solid([[x - w / 2, yb], [x - w / 2, yb - h * .3], [x, yb - h], [x + w / 2, yb - h * .3], [x + w / 2, yb]], col, .9, 1.4);
    const cross = (x, y, h) => { g.strokeStyle = rgba(B.rim, .9); g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.moveTo(x - h * .3, y - h * .68); g.lineTo(x + h * .3, y - h * .68); g.stroke(); };
    // a spire: a tall narrow pyramid with crockets on its edges and a lucarne at its foot
    const spire = (x, yb, w, h, col = B.roof) => {
      solid([[x - w / 2, yb], [x, yb - h], [x + w / 2, yb]], col, .95);
      for (let k = 1; k <= 5; k++) { const u = k / 6.5, hw = w / 2 * (1 - u), yy = yb - h * u; for (const sd of [-1, 1]) fillPts(g, [[x + sd * hw, yy], [x + sd * (hw + 3), yy - 4], [x + sd * hw * .9, yy - 6]], col); }
      solid([[x - 4.5, yb + 1], [x - 4.5, yb - 9], [x, yb - 16], [x + 4.5, yb - 9], [x + 4.5, yb + 1]], B.body, .8, 1.2);
      cross(x, yb - h, 16);
    };
    // a gabled house, its gable toward us: (x, yb) the bottom-left corner, w, h wall height, rh roof height
    const house = (x, yb, w, h, rh, col, rimA, lit = .45) => {
      solid([[x, yb], [x, yb - h], [x + w / 2, yb - h - rh], [x + w, yb - h], [x + w, yb]], col, rimA);
      if (R() < .45) solid([[x + w * .68, yb - h - rh * .35], [x + w * .68, yb - h - rh * .9], [x + w * .8, yb - h - rh * .9], [x + w * .8, yb - h - rh * .1]], col, rimA, 1.4);
      const nw = Math.max(1, Math.floor(w / 15)), rows = h > 30 ? 2 : 1;
      for (let r = 0; r < rows; r++) for (let i = 0; i < nw; i++) {
        const wx = x + (i + .5) * w / nw - 2.5, wy = yb - h + 7 + r * 14;
        hwin(wx, wy, 5, 7, lit);
      }
      if (rh > 20 && R() < .5) hwin(x + w / 2 - 2, yb - h - rh * .5, 4, 6, lit);
    };
    // a slim tower: a shaft, a corbelled gallery, a steep cone; a lit window high up
    const slim = (x, yb, w, h, col, rimA, lit) => {
      solid([[x - w / 2, yb], [x - w / 2, yb - h], [x + w / 2, yb - h], [x + w / 2, yb]], col, rimA * .8);
      solid([[x - w / 2 - 4, yb - h + 8], [x - w / 2 - 4, yb - h - 4], [x + w / 2 + 4, yb - h - 4], [x + w / 2 + 4, yb - h + 8], [x, yb - h + 14]], col, rimA);
      solid([[x - w / 2 - 5, yb - h - 3], [x, yb - h - 3 - w * 2.6], [x + w / 2 + 5, yb - h - 3]], B.roof, rimA);
      cross(x, yb - h - 3 - w * 2.6, 10);
      if (lit) win(x - 2.5, yb - h + 22, 5, 11, .9); else lancet(x - 2.5, yb - h + 22, 5, 11);
      lancet(x - 2.5, yb - h * .5, 5, 12);
    };
    // —— the far town behind the cathedral, hazier ——
    for (let i = 0; i < 19; i++) {
      const x = 452 + i * 40 + R() * 14, w = 28 + R() * 20, h = 18 + R() * 24, rh = 20 + R() * 22;
      house(x, gy(x + w / 2) - 2, w, h, rh, B.far, .4, 0);
    }
    slim(566, gy(566) - 4, 22, 168, B.back, .6, false);
    slim(1120, gy(1120) - 4, 20, 146, B.back, .6, false);
    // —— the cathedral, side-on: the twin west towers left, the apse right ——
    const base = 488;
    solid([[736, base], [736, 418], [998, 418], [998, base]], B.body, .45);                // the aisle
    solid([[731, 421], [740, 404], [994, 404], [1003, 421]], B.roof, .7);                  // its lean-to roof
    solid([[740, 406], [740, 352], [994, 352], [994, 406]], B.body, .65);                  // the clerestory
    for (const bx of [760, 803, 846, 941, 978]) lancet(bx + 8, 362, 9, 36);
    for (const bx of [760, 803, 846, 941]) { lancet(bx + 10, 430, 8, 30); }
    solid([[733, 355], [752, 288], [978, 288], [999, 355]], B.roof, .95);                  // the nave's steep roof
    for (let x = 758; x < 976; x += 11) fillPts(g, [[x - 2, 289], [x, 282], [x + 2, 289]], B.roof);   // ridge cresting
    for (let y = 296; y < 352; y += 7) {      // slate courses, and the moon's sheen along the ridge
      const u = (355 - y) / 67; g.strokeStyle = rgba('#2a3058', .55); g.lineWidth = 1; g.beginPath(); g.moveTo(733 + u * 19 + 2, y); g.lineTo(999 - u * 21 - 2, y); g.stroke();
    }
    fillPts(g, [[753, 288], [978, 288], [981, 298], [750, 298]], rgba(B.rim, .13));
    // one bay roofless, against the moon: the slates gone between two piers, the bare ribs (the rafters, a broken
    // purlin) left as dark lines with a cold rim
    { const x0 = 944, x1 = 984;
      g.save(); g.globalCompositeOperation = 'destination-out'; fillPts(g, [[x0, 281], [x1, 281], [x1 + 4, 351], [x0 - 2, 351]], '#000'); g.restore();
      for (const [xa, xb] of [[x0 + 1, x0 + 3], [x0 + 14, x0 + 17], [x0 + 27, x0 + 31], [x1 - 2, x1 + 2]]) {
        strokePts(g, [[xa, 287], [xb, 352]], B.roof, 3); strokePts(g, [[xa + 1.4, 287], [xb + 1.4, 352]], rgba(B.rim, .55), 1);
      }
      strokePts(g, [[x0 - 2, 289], [x0 + 22, 291], [x0 + 30, 300]], B.roof, 3.2); strokePts(g, [[x0 - 2, 288], [x0 + 22, 290]], rgba(B.rim, .5), 1);
      strokePts(g, [[x0, 320], [x0 + 12, 321]], B.roof, 2.4); strokePts(g, [[x1 - 9, 322], [x1 + 3, 321]], B.roof, 2.4);
    }
    // the piers with their pinnacles, and the flyers leaping from them to the clerestory
    for (const bx of [756, 799, 842, 937, 980]) {
      solid([[bx - 5, base], [bx - 5, 412], [bx + 5, 412], [bx + 5, base]], B.body, .8, 1.6);
      pinnacle(bx, 414, 9, 36);
      g.strokeStyle = B.body; g.lineWidth = 5; g.lineCap = 'butt'; g.beginPath(); g.moveTo(bx + 4, 414); g.quadraticCurveTo(bx + 16, 382, bx + 24, 360); g.stroke();
      g.strokeStyle = rgba(B.rim, .7); g.lineWidth = 1.3; g.beginPath(); g.moveTo(bx + 5, 411); g.quadraticCurveTo(bx + 17, 379, bx + 25, 357); g.stroke();
    }
    // the twin west towers: stepped buttresses, lancets, belfries, a pinnacled parapet, crocketed spires
    for (const [tx, tw, top, sp] of [[620, 50, 238, 132], [678, 50, 226, 146]]) {
      const snapped = tx === 620;   // the north-west tower's spire, snapped
      solid([[tx - 5, base], [tx - 5, top + 150], [tx - 1, top + 140], [tx - 1, top + 60], [tx + 1, top + 54], [tx + 1, top], [tx + tw - 1, top], [tx + tw - 1, top + 54], [tx + tw + 1, top + 60], [tx + tw + 1, top + 140], [tx + tw + 5, top + 150], [tx + tw + 5, base]], B.body, .85);
      lancet(tx + tw * .3 - 4, top + 178, 8, 26); lancet(tx + tw * .7 - 4, top + 178, 8, 26);
      lancet(tx + tw / 2 - 5, top + 100, 10, 38);
      lancet(tx + 9, top + 14, 10, 44); lancet(tx + tw - 19, top + 14, 10, 44);

      solid([[tx - 3, top + 3], [tx - 3, top - 7], [tx + tw + 3, top - 7], [tx + tw + 3, top + 3]], B.body, .9, 1.6);
      for (const px of [tx + 1, tx + tw - 1]) pinnacle(px, top - 5, 7, 30);
      if (!snapped) spire(tx + tw / 2, top - 6, tw - 16, sp);
      else {
        // the stub: the spire broken off at about a third of its height, a jagged top, two crockets left
        const x = tx + tw / 2, yb = top - 6, w = tw - 16, hb = sp * .34, hw = w / 2 * (1 - .34);
        solid([[x - w / 2, yb], [x - hw, yb - hb + 4], [x - hw * .4, yb - hb - 6], [x - hw * .05, yb - hb + 2], [x + hw * .35, yb - hb - 11], [x + hw * .7, yb - hb - 1], [x + hw, yb - hb + 6], [x + w / 2, yb]], B.roof, .95);
        for (const sd of [-1, 1]) { const hw2 = w / 2 * (1 - .15), yy = yb - sp * .15; fillPts(g, [[x + sd * hw2, yy], [x + sd * (hw2 + 3), yy - 4], [x + sd * hw2 * .9, yy - 6]], B.roof); }
        solid([[x - 4.5, yb + 1], [x - 4.5, yb - 9], [x, yb - 16], [x + 4.5, yb - 9], [x + 4.5, yb + 1]], B.body, .8, 1.2);
      }
    }
    // the transept's gable toward us with its rose window; buttress turrets
    solid([[856, base], [856, 352], [886, 302], [916, 352], [916, base]], B.body, .85);
    for (const px of [852, 920]) { solid([[px - 5, base], [px - 5, 330], [px + 5, 330], [px + 5, base]], B.body, .85, 1.6); pinnacle(px, 332, 10, 40); }
    lancet(869, 412, 11, 46); lancet(890, 412, 11, 46);
    wins.push([871, 363, 30, 30, 1, 'rose']);
    // the crossing tower: a lantern of tall lancets, pinnacles, the needle spire (the city's highest point)
    solid([[868, 302], [868, 238], [904, 238], [904, 302]], B.body, .85);
    lancet(873, 248, 9, 40); lancet(890, 248, 9, 40);
    for (const px of [868, 904]) pinnacle(px, 240, 7, 30);
    spire(886, 238, 30, 162);
    // the apse: a polygonal east end, its half-cone roof, buttresses with pinnacles, a radiating chapel
    solid([[1056, base], [1056, 426], [1092, 432], [1096, base]], B.body, .7);
    solid([[1052, 428], [1074, 398], [1100, 434]], B.roof, .8);
    solid([[998, base], [998, 360], [1050, 368], [1062, 386], [1062, base]], B.body, .85);
    solid([[992, 360], [1002, 292], [1014, 292], [1068, 388]], B.roof, .95);
    for (const [px, w] of [[1014, 8], [1040, 8]]) { lancet(px, 396, w, 44); }
    for (const px of [1004, 1030, 1058]) { solid([[px - 4, base], [px - 4, 380], [px + 4, 380], [px + 4, base]], B.body, .8, 1.4); pinnacle(px, 382, 8, 30); }
    // —— the town in front: steep gables stepping down the crown (low before the cathedral, so its flanks show) ——
    const front = [];
    for (let i = 0; i < 34; i++) {
      const x = 446 + R() * 760, w = 26 + R() * 18, mid = x > 640 && x < 1070;
      front.push([x, w, (mid ? 16 : 22) + R() * (mid ? 10 : 20), (mid ? 14 : 20) + R() * (mid ? 10 : 18), 18 + R() * 16]);
    }
    front.sort((a, b) => a[4] - b[4]);
    for (const [x, w, h, rh, d] of front) house(x, gy(x + w / 2) + d, w, h, rh, B.front, .7, .06);
    slim(470, gy(470) + 24, 24, 118, B.front, .75, false);
    slim(1196, gy(1196) + 24, 22, 104, B.front, .75, false);
    // —— the wall about the crown: crenellated, round towers, the gate with a warm lamp; the road down the hill ——
    const wy = x => gy(x) + 40;
    const road = [[800, wy(800) + 14], [826, 540], [880, 588], [944, 640], [990, 700], [1010, 760], [1016, 800]];
    const rw = y => 8 + (y - 500) * .07, rL = road.map(([x, y]) => [x - rw(y), y]), rR = road.map(([x, y]) => [x + rw(y), y]);
    fillPts(g, [...rL, ...rR.reverse()], '#262a4c');
    strokePts(g, road.map(([x, y]) => [x + rw(y) * .8, y]), rgba(B.rim, .25), 1.4);
    const wall = []; for (let x = 450; x <= 1184; x += 8) wall.push([x, wy(x)]);
    solid([...wall.map(([x, y]) => [x, y - 15]), ...wall.slice().reverse().map(([x, y]) => [x, y + 15])], B.body, .6);
    for (const [x, y] of wall) if (Math.round(x / 8) % 2 === 0) solid([[x - 2.5, y - 14], [x - 2.5, y - 21], [x + 2.5, y - 21], [x + 2.5, y - 14]], B.body, .7, 1.2);
    strokePts(g, wall.map(([x, y]) => [x, y - 9]), rgba('#0a0c1c', .6), 1.2);
    for (const tx of [452, 598, 1006, 1182]) {
      const yb = wy(tx) + 16, h = 50;
      solid([[tx - 12, yb], [tx - 12, yb - h], [tx + 12, yb - h], [tx + 12, yb]], B.body, .75);
      for (let k = -1; k <= 1; k++) solid([[tx + k * 8 - 3, yb - h], [tx + k * 8 - 3, yb - h - 7], [tx + k * 8 + 3, yb - h - 7], [tx + k * 8 + 3, yb - h]], B.body, .8, 1.2);
      lancet(tx - 2.5, yb - h + 14, 5, 10);
    }
    // the gatehouse: two towers under steep caps, a pointed arch, a lamp burning in it
    for (const tx of [772, 828]) {
      const yb = wy(tx) + 18;
      solid([[tx - 13, yb], [tx - 13, yb - 66], [tx + 13, yb - 66], [tx + 13, yb]], B.body, .8);
      solid([[tx - 16, yb - 64], [tx, yb - 104], [tx + 16, yb - 64]], B.roof, .9);
      lancet(tx - 3, yb - 50, 6, 13);
    }
    solid([[784, wy(800) + 18], [784, wy(800) - 26], [816, wy(800) - 26], [816, wy(800) + 18]], B.body, .7);
    lancet(790, wy(800) - 18, 20, 36, '#1c1420');
    win(795, wy(800) - 8, 10, 22, .55);
    // the embers and the gate's lamp, and their glow; the rose window cold
    for (const [x, y, w, h, a, kind] of wins) {
      if (kind === 'rose') {
        const cx2 = x + w / 2, cy2 = y + h / 2, r = w / 2;
        g.fillStyle = B.hole; g.beginPath(); g.arc(cx2, cy2, r + 2.5, 0, TAU); g.fill();
        const rg2 = g.createRadialGradient(cx2 + r * .3, cy2 - r * .3, 0, cx2, cy2, r); rg2.addColorStop(0, '#6a78b0'); rg2.addColorStop(1, '#4a5890');
        g.fillStyle = rg2; g.beginPath(); g.arc(cx2, cy2, r, 0, TAU); g.fill();
        g.strokeStyle = '#0e1028'; g.lineWidth = 1.4; for (let k = 0; k < 8; k++) { const an = k / 8 * TAU; g.beginPath(); g.moveTo(cx2, cy2); g.lineTo(cx2 + Math.cos(an) * r, cy2 + Math.sin(an) * r); g.stroke(); }
        g.beginPath(); g.arc(cx2, cy2, r * .45, 0, TAU); g.stroke();
        airbrush(e, cx2, cy2, 22, 22, '#9fb2ff', .2);
        continue;
      }
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#ffd890'); gr.addColorStop(1, '#ff9a48');
      g.fillStyle = gr; g.globalAlpha = .55 + .45 * a; g.fillRect(x, y, w, h); g.globalAlpha = 1;
      glowRect(e, x - 1, y - 1, w + 2, h + 2, B.win, .7 * a);
    }
    return P;
  });
}
// stage weights along a timeline [[t, stage], ...] (a cross-dissolve: the old stage at 1, the new one at u)
export function stageAt(t, seq) {
  if (t <= seq[0][0]) return { [seq[0][1]]: 1 };
  for (let i = 0; i < seq.length - 1; i++) {
    const [ta, a] = seq[i], [tb, b] = seq[i + 1];
    if (t < tb) return a === b ? { [a]: 1 } : { [a]: 1, [b]: (t - ta) / (tb - ta) };
  }
  return { [seq[seq.length - 1][1]]: 1 };
}
