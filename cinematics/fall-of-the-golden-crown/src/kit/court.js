// The open throne court of Aurelheim: T06 (day), T11 (torch night), T15 (ruin, ages later).
// Not a hall: a court open to the sky on its hill. A long sky-blue carpet runs up ivory steps to a high dais and a golden
// throne whose back is a tall sunburst carrying the sun device; two colonnades of ivory pillars with gilded capitals
// and a gilded architrave recede on either side, banners hang between the pillars, braziers burn; low balustrades,
// and beyond them the sky and the land far below. Three states share one layout, so the same framing can be repainted:
//   'day'   golden: the sun low behind the throne, god rays between the pillars, a polished floor;
//   'night' torch night under a crimson-violet sky: braziers burning on twos, crimson-trimmed banners, the throne in shadow;
//   'ruin'  moonlit, ages later: pillars broken and fallen, the throne cracked and part of its sunburst gone, crimson
//           vines and grass over the stones, the carpet rotted to rags, the braziers cold and overturned.
// World: metres. X right (0 = the carpet's axis), Y up (0 = the court floor), Z away from the viewer along the carpet.
// Camera { z, y, zoom, hy?, x? }: the eye at (x, y, z), looking along +Z and level (verticals stay vertical, a background
// painter's one-point perspective); zoom 1 = a focal length of 1000 px; hy = the screen row of the horizon (a lens shift;
// default 540). Painted once per state through asset(): the sky plate, the pillars, the throne, the braziers, the banner
// drawings (colour + emissive). Per frame they are only projected, scaled and slid; the floor, the steps, the walls and
// the architraves recede, so they are projected polygons. Figures drawn on top (courtiers, knights, the king) place
// themselves with project() / throneSeat(); keep them within |X| <= 5.2 so no pillar or brazier ought to cover them.
import { canvas, path, W, H, TAU, cel, ribbon, rgba, mix, rng, airbrush, vgrad } from '../cel.js';
import { PAL, CRIMSON } from '../pal.js';
import { asset } from '../assets.js';
import { banner, sunDevice } from './props.js';
import { godRays, particles, fogBand } from '../fx.js';
import { f12 } from '../story.js';

// ———————————————— layout (metres) ————————————————
export const COURT = {
  colX: 7, colZ: [0, 6, 12, 18, 24, 30, 36], colTop: 10.5, arch: [10.5, 11.7],
  sideX: 10.5, outerX: 19, nearZ: -16, farZ: 41,
  carpetHW: 1.5,
  stair: { z0: 27, z1: 31.8, n: 16, hw: 3.6 },
  dais: { y: 4, hw: 5.6 },
  plat: { z: 33.6, y: .6 },
  throneZ: 35, seatY: 5.2,
  sunburst: { y: 7.4, rx: 2.6, ry: 3.3 },
  banners: { z: [3, 9, 15, 21, 27, 33], top: 10.15, w: 1.8, h: 5.4 },
  aisleBraz: { x: 5.75, z: [3, 9, 15, 21] },
  daisBraz: { x: 3.3, z: 34.2 },
  newel: { x: 3.95, z: 26.45, y: 1.8 },
};

// Camera presets. king: T06 (push along the carpet: interpolate king → kingEnd); stood: T11 (high, wide, from behind,
// the floor either side of the carpet free for rows of kneeling knights); throne: T15 (a long lens, locked on the throne).
export const CAMS = {
  king: { z: -11, y: 1.9, zoom: 2.2, hy: 600 },
  kingEnd: { z: -6.5, y: 1.9, zoom: 2.2, hy: 600 },
  stood: { z: -9, y: 11, zoom: 1.2, hy: 220 },
  throne: { z: 7, y: 5.5, zoom: 2.8, hy: 690 },
};
export const lerpCam = (a, b, u) => Object.fromEntries(Object.keys(a).map(k => [k, a[k] + ((b[k] ?? a[k]) - a[k]) * u]));

export function courtCam(c = {}) {
  if (c._c) return c;
  const zoom = c.zoom ?? 1;
  return { _c: 1, x: c.x ?? 0, y: c.y ?? 1.8, z: c.z ?? -10, zoom, F: 1000 * zoom, hy: c.hy ?? 540 };
}
// World point → screen: { x, y, ppm (screen px per metre at that depth), depth }.
export function project(cam, X, Y, Z) {
  cam = courtCam(cam); const d = Z - cam.z, k = cam.F / Math.max(1e-3, d);
  return { x: W / 2 + (X - cam.x) * k, y: cam.hy - (Y - cam.y) * k, ppm: k, depth: d };
}
const pj = (cam, X, Y, Z) => { const k = cam.F / (Z - cam.z); return [W / 2 + (X - cam.x) * k, cam.hy - (Y - cam.y) * k, k]; };
// A direction (tan of azimuth, tan of elevation) → screen: the sun and the moon.
const dirPx = (cam, d) => [W / 2 + d[0] * cam.F, cam.hy - d[1] * cam.F];
// the moon (ruin) hangs low behind the throne, in the middle of the gap where the broken sunburst lost its upper right
// rays (2.45 m out from the device's centre at 21° on the throne's plane, so from T15's camera it shows through the gap,
// framed by the rays left standing on either side, clear of the ring and the stubs)
export const SUN_DIR = [0, .1196], MOON_DIR = [.0817, .0992];

// The throne's seat for a figure drawn on it: (x, y) = the front-centre of the cushion's top on screen; ppm = screen px
// per metre there; feetY = the platform's top (where the feet rest); headY = the head of a seated man (seat + 0.95 m);
// burstY / burstR = the sun device crowning the back (centre, radius in px). All on the throne's own plane (Z = 35).
export function throneSeat(cam) {
  cam = courtCam(cam); const Z = COURT.throneZ, [x, y, ppm] = pj(cam, 0, COURT.seatY, Z);
  return { x, y, ppm, s: ppm / 100, feetY: pj(cam, 0, COURT.dais.y + COURT.plat.y, Z)[1], headY: pj(cam, 0, COURT.seatY + .95, Z)[1],
    burstY: pj(cam, 0, COURT.sunburst.y, Z)[1], burstR: .82 * ppm, depth: Z - cam.z };
}

// ———————————————— small tools ————————————————
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
function hramp(g, x0, x1, stops) { const gr = g.createLinearGradient(x0, 0, x1, 0); for (const [o, c] of stops) gr.addColorStop(clamp(o), c); return gr; }
function vramp(g, y0, y1, stops) { const gr = g.createLinearGradient(0, y0, 0, y1); for (const [o, c] of stops) gr.addColorStop(clamp(o), c); return gr; }
const mixRamp = (A, B, u) => A.map(([o, c], i) => [o, mix(c, B[i][1], u)]);
function fillPts(g, pts, col) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = col; g.fill(); }
function strokePts(g, pts, col, lw, closed) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (closed) g.closePath(); g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }

// A canvas covering x ∈ [x0, x1], y ∈ [y0, y1] metres (y up) at D px per metre; (0, 0) is the sprite's anchor.
function mcv(x0, x1, y0, y1, D) {
  const w = Math.ceil((x1 - x0) * D), h = Math.ceil((y1 - y0) * D), [c, g] = canvas(w, h);
  g.setTransform(D, 0, 0, -D, -x0 * D, y1 * D);
  return { c, g, D, x0, x1, y0, y1, w, h, ax: -x0 * D, ay: y1 * D };
}
function half(src) { const [c, g] = canvas(Math.max(1, Math.ceil(src.width / 2)), Math.max(1, Math.ceil(src.height / 2))); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c; }
function tinted(src, col) {   // the silhouette filled with a colour, or a vertical [bottom, top] gradient
  const [c, g] = canvas(src.width, src.height); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in';
  if (Array.isArray(col)) { const gr = g.createLinearGradient(0, c.height, 0, 0); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]); g.fillStyle = gr; } else g.fillStyle = col;
  g.fillRect(0, 0, c.width, c.height); return c;
}
// A plate sprite: mips, a black silhouette that blocks the glow behind it, an optional haze silhouette and emissive.
function sprite(M, o = {}) {
  const S = { D: M.D, ax: M.ax, ay: M.ay, w: M.w, h: M.h, lv: [M.c] };
  S.lv.push(half(S.lv[0])); S.lv.push(half(S.lv[1]));
  S.occ = tinted(S.lv[2], '#000');
  if (o.haze) S.hz = S.lv.map(c => tinted(c, o.haze));
  if (o.em) S.em = o.em;
  return S;
}
function putSprite(g, e, S, cam, X, Y, Z, o = {}) {
  const dz = Z - cam.z; if (dz < .4) return null;
  const k = cam.F / dz, s = k / S.D * (o.scale ?? 1), sx = W / 2 + (X - cam.x) * k, sy = cam.hy - (Y - cam.y) * k;   // o.scale: drawn smaller or larger about its anchor
  const dw = S.w * s, dh = S.h * s, x0 = o.flip ? sx - (S.w - S.ax) * s : sx - S.ax * s, y0 = sy - S.ay * s;
  if (x0 > W || x0 + dw < 0 || y0 > H || y0 + dh < 0) return null;
  const lv = s < .3 ? 2 : s < .6 ? 1 : 0;
  const put = (c, img, a, op) => {
    if (!img || a <= 0) return; c.save(); c.globalAlpha = a; if (op) c.globalCompositeOperation = op;
    if (o.flip) { c.translate(x0 + dw, y0); c.scale(-1, 1); c.drawImage(img, 0, 0, dw, dh); } else c.drawImage(img, x0, y0, dw, dh);
    c.restore();
  };
  put(g, S.lv[lv], o.alpha ?? 1);
  if (S.hz && o.haze) put(g, S.hz[lv], o.haze);
  if (e) { if (o.occ !== false) put(e, S.occ, 1); if (S.em) put(e, S.em, o.em ?? 1, 'lighter'); }
  return { x0, y0, dw, dh, s, k, sx, sy };
}

// Projected polygons, clipped at the near plane.
function clip3(cam, pts) {
  const near = cam.z + .25, out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], ai = a[2] >= near, bi = b[2] >= near;
    if (ai) out.push(a);
    if (ai !== bi) { const u = (near - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, near]); }
  }
  return out;
}
function path3(cam, pts) {
  const q = clip3(cam, pts); if (q.length < 3) return null;
  const p = new Path2D(); q.forEach((v, i) => { const [x, y] = pj(cam, v[0], v[1], v[2]); i ? p.lineTo(x, y) : p.moveTo(x, y); }); p.closePath(); return p;
}
function fill3(g, cam, pts, style) { const p = path3(cam, pts); if (p) { g.fillStyle = style; g.fill(p); } return p; }
function seg3(g, cam, a, b, col, lw) {
  const near = cam.z + .25; if (a[2] < near && b[2] < near) return;
  const cut = (p, q) => { const u = (near - p[2]) / (q[2] - p[2]); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, near]; };
  if (a[2] < near) a = cut(a, b); if (b[2] < near) b = cut(b, a);
  const p = pj(cam, ...a), q = pj(cam, ...b); g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke();
}
// a horizontal ellipse lying on a plane Y at (X, Z) with radius r (metres), as an affine approximation
function floorEllipse(g, cam, X, Y, Z, r, fill) {
  const dz = Z - cam.z; if (dz < .5) return;
  const [x, y, k] = pj(cam, X, Y, Z), sq = Math.abs(cam.y - Y) / dz;
  if (r * k * sq < .4) return;
  g.save(); g.translate(x, y); g.scale(1, Math.max(.02, sq)); g.fillStyle = typeof fill === 'function' ? fill(g, r * k) : fill; g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.fill(); g.restore();
}

// ———————————————— lighting per state ————————————————
const LS = {
  day: {
    haze: ['#f4dfb8', '#cfdcef'], hazeL: 150, ground: '#5d6a4e',
    floor: [[0, '#fff2d4'], [.08, '#f6e2be'], [.35, '#dfc8a6'], [.7, '#bba596'], [1, '#9d8a8a']],
    tile: ['#6a5448', .055], joint: ['#6e584c', .38], jointHi: ['#fff8e6', .3],
    carpet: [[0, '#b4d4ee'], [.25, '#80b0de'], [1, '#2c5aa0']], trim: '#e6b34c', trimS: '#94601e', trimHi: '#fff2b8',
    riser: ['#a48f8e', '#c4ad9e'], tread: '#f8e7c6', nose: '#fff9e6',
    wall: ['#9f8c8e', '#bba69c'], wallHi: '#f8e4c2', wallLo: '#7a6a70',
    gold: { f: '#cf9f46', s: '#86561e', h: '#ffe9a8', d: '#4a2c0c' },
    arch: ['#a6949a', '#8a7c8c', '#fff0cc'],
    bal: { f: '#bfad a4', s: '#988690', h: '#fff2d2' },
    refl: .3,
  },
  night: {
    haze: ['#3e1a2a', '#1c1026'], hazeL: 80, ground: '#0a060c',
    floor: [[0, '#3c1e2c'], [.2, '#2a1626'], [.6, '#1a0f1e'], [1, '#0e0912']],
    tile: ['#000000', .12], joint: ['#050208', .5], jointHi: ['#ff9a5a', .07],
    carpet: [[0, '#2a3466'], [.4, '#1a2450'], [1, '#0c1230']], trim: '#9a5a24', trimS: '#4a2410', trimHi: '#ffae6a',
    riser: ['#24141e', '#38202a'], tread: '#3c2832', nose: '#ff9050',
    wall: ['#1e121a', '#2a1822'], wallHi: '#8a4030', wallLo: '#0e080c',
    gold: { f: '#6e4628', s: '#2a1418', h: '#ffa45a', d: '#140808' },
    arch: ['#26161f', '#180e18', '#8a3a30'],
    bal: { f: '#2a1a24', s: '#160c14', h: '#b45a3a' },
    refl: .2,
  },
  ruin: {
    haze: ['#4e5886', '#242b4a'], hazeL: 110, ground: '#0e1020',
    floor: [[0, '#626c94'], [.12, '#4c547e'], [.45, '#2e3456'], [1, '#14182a']],
    tile: ['#06080f', .2], joint: ['#0a0c18', .55], jointHi: ['#b8c4ee', .16],
    carpet: [[0, '#3c4868'], [1, '#1a2036']], trim: '#626050', trimS: '#26262a', trimHi: '#a2aac4',
    riser: ['#20263f', '#2e3557'], tread: '#525c88', nose: '#b0bcea',
    wall: ['#1e2440', '#283050'], wallHi: '#8a96c8', wallLo: '#10131f',
    gold: { f: '#6e6852', s: '#26263a', h: '#c4cef0', d: '#12121c' },
    arch: ['#262c48', '#1a1e34', '#8a96c8'],
    bal: { f: '#2e3556', s: '#181c30', h: '#a2aee0' },
    refl: 0,
  },
};
LS.day.bal.f = '#bfada4';

// ———————————————— the sky plates (one per state) ————————————————
// Painted in angle space at a reference focal length: a direction (tx, ty) sits at (w/2 + tx·F, hz − ty·F); any camera
// shows it scaled by its own F / SKP.F about its horizon. The emissive plate is a quarter size (it is only ever blurred).
const SKP = { F: 1600, w: 3600, h: 1750, hz: 1180 };
const skyPx = d => [SKP.w / 2 + d[0] * SKP.F, SKP.hz - d[1] * SKP.F];

function ridge(R, x0, x1, base, amp, rough = .52, minStep = 6) {
  let pts = [[x0, base - amp * R()], [x1, base - amp * R()]], a = amp;
  while (pts[1][0] - pts[0][0] > minStep) {
    a *= rough; const np = [];
    for (let i = 0; i < pts.length - 1; i++) { np.push(pts[i]); np.push([(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2 + (R() - .5) * a * 2]); }
    np.push(pts[pts.length - 1]); pts = np;
  }
  return pts;
}
function ridgeFill(g, pts, yBot, top, bot) {
  g.beginPath(); g.moveTo(pts[0][0], yBot); for (const p of pts) g.lineTo(p[0], p[1]); g.lineTo(pts[pts.length - 1][0], yBot); g.closePath();
  const yTop = Math.min(...pts.map(p => p[1])); g.fillStyle = vramp(g, yTop, yBot, [[0, top], [1, bot]]); g.fill();
}
// A painted cloud bank: a cluster of blobs with a flat base, shaded top → base, a crisp rim on the side toward the light.
function cloud(g, cx, cy, w, h, o) {
  const R = rng(o.seed ?? 1), pad = Math.ceil(h * .9), [tc, tg] = canvas(Math.ceil(w + pad * 2), Math.ceil(h * 2.2 + pad * 2));
  const ox = pad, oy = pad + h * 1.6, n = Math.max(3, Math.round(w / h * 2.4)), U = new Path2D();
  for (let i = 0; i < n; i++) {
    const u = (i + .5 + (R() - .5) * .7) / n, env = Math.pow(Math.sin(clamp(u) * Math.PI), .6), r = h * (.28 + .72 * env) * (.6 + R() * .55);
    const bx = ox + u * w, by = oy - r * (.45 + R() * .35); U.moveTo(bx + r, by); U.arc(bx, by, r, 0, TAU);
  }
  tg.save(); tg.beginPath(); tg.rect(0, 0, tc.width, oy + h * (o.flat ?? .05)); tg.clip();
  tg.fillStyle = o.body; tg.fill(U);
  tg.globalCompositeOperation = 'source-atop';
  tg.fillStyle = vramp(tg, oy - h * 1.4, oy, [[0, rgba(o.top ?? o.body, o.topA ?? 0)], [1, rgba(o.base ?? o.body, o.baseA ?? .7)]]); tg.fillRect(0, 0, tc.width, tc.height);
  if (o.rim) {
    const [rc, rg] = canvas(tc.width, tc.height); rg.fillStyle = o.rim; rg.fill(U); rg.globalCompositeOperation = 'destination-out'; rg.translate(o.rimD[0], o.rimD[1]); rg.fill(U);
    tg.globalAlpha = o.rimA ?? 1; tg.drawImage(rc, 0, 0); tg.globalAlpha = 1;
  }
  tg.restore();
  g.save(); if (o.blur) g.filter = `blur(${o.blur}px)`; g.globalAlpha = o.alpha ?? 1; g.drawImage(tc, cx - w / 2 - ox, cy - oy); g.restore();
  return tc;
}

function paintSky(st) {
  const { w, h, hz } = SKP, [c, g] = canvas(w, h), [ec, e] = canvas(w / 4, h / 4), R = rng(st === 'day' ? 11 : st === 'night' ? 23 : 37);
  e.fillStyle = '#000'; e.fillRect(0, 0, w / 4, h / 4); e.scale(.25, .25);
  const toward = (x, y, lx, ly, d) => { const dx = x - lx, dy = y - ly, L = Math.hypot(dx, dy) || 1; return [dx / L * d, dy / L * d]; };   // rim offset: away from the light
  if (st === 'day') {
    vgrad(g, 0, 0, w, hz, [[0, '#2a55a0'], [.3, '#3a6fbc'], [.55, '#6a9cd4'], [.72, '#a6c6e2'], [.84, '#dcdccb'], [.94, '#f8e2b2'], [1, '#ffe0a8']]);
    const [sx, sy] = skyPx(SUN_DIR);
    airbrush(g, sx, sy, 1900, 760, '#ffd898', .42); airbrush(g, sx, sy, 900, 470, '#ffeec6', .58); airbrush(g, sx, sy, 330, 300, '#fffbee', .95, .5);
    // high cirrus combed by the wind
    g.save(); g.filter = 'blur(3px)';
    for (let i = 0; i < 26; i++) { const y = 240 + R() * 560, x = R() * w, L = 300 + R() * 700; g.strokeStyle = rgba(y > 600 ? '#fff4dc' : '#e4ecf8', .16 + R() * .18); g.lineWidth = 3 + R() * 9; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + L * .3, y - 20 - R() * 30, x + L * .7, y + 10, x + L, y - 10 + R() * 20); g.stroke(); }
    g.restore();
    // cloud banks: backlit near the sun (dusky bodies, blazing rims), lit gold-pink from below farther out
    for (let i = 0; i < 16; i++) {
      const x = R() * w, y = hz - 90 - R() * 330, ww = 260 + R() * 620, hh = 46 + R() * 80, near = clamp(1 - Math.abs(x - sx) / 1300);
      cloud(g, x, y, ww, hh, { seed: 100 + i, body: mix('#e6dcea', '#a898b4', near), base: mix('#f6c8a0', '#8a7a9c', near), baseA: .75, top: '#ffffff', topA: .25 * (1 - near),
        rim: mix('#fff6e0', '#fff2c4', near), rimD: toward(x, y - hh * .5, sx, sy, 6 + 12 * near), blur: 1.5 });
    }
    // a long low bank along the horizon, broken
    for (let i = 0; i < 12; i++) { const x = i / 12 * w + R() * 200, near = clamp(1 - Math.abs(x - sx) / 1100);
      cloud(g, x, hz - 14 - R() * 40, 300 + R() * 360, 26 + R() * 26, { seed: 200 + i, body: mix('#d8c8c8', '#b49aa4', near), base: '#f0c09a', baseA: .6, rim: '#fff0c8', rimD: toward(x, hz, sx, sy, 5 + 8 * near), blur: 1.2, flat: .02 }); }
    // the land far below: hazy ranges backlit by the sun, golden plains, a river toward the sun
    const far = ridge(R, -60, w + 60, hz - 8, 60, .55); ridgeFill(g, far, h, '#a7a4c4', '#e6d4b8');
    g.save(); g.globalAlpha = .7; strokePts(g, far.filter(p => Math.abs(p[0] - sx) < 700), '#fff1cc', 2.5); g.restore();
    const mid = ridge(R, -60, w + 60, hz + 22, 44, .5); ridgeFill(g, mid, h, '#8c90b4', '#c9b894');
    vgrad(g, 0, hz + 52, w, h - hz - 52, [[0, '#d8c39a'], [.25, '#a9a37c'], [.6, '#7f8664'], [1, '#5d6a4e']]);
    airbrush(g, sx, hz + 60, 900, 60, '#fff0c8', .45);
    for (let i = 0; i < 70; i++) { const y = hz + 60 + Math.pow(R(), 1.6) * (h - hz - 60), s = .4 + (y - hz) / (h - hz) * 2.2; airbrush(g, R() * w, y, (30 + R() * 60) * s, (8 + R() * 10) * s, '#3e4a38', .35 + R() * .3); }
    g.save(); g.lineCap = 'round';
    for (const [lw, col, a] of [[16, '#9ab0c8', .5], [6, '#fff4d8', .8]]) { g.strokeStyle = rgba(col, a); g.lineWidth = lw; g.beginPath(); let x = sx; for (let y = hz + 54; y < h; y += 30) { x += Math.sin(y * .02) * 50 + (y - hz) * .12 * Math.sin(y * .007 + 1); g.lineTo(x, y); } g.stroke(); }
    g.restore();
    // emissive: the sun, its halo, the brightest rims
    airbrush(e, sx, sy, 1100, 560, '#ffae58', .45); airbrush(e, sx, sy, 380, 340, '#ffe6b8', .9, .45); airbrush(e, sx, hz + 40, 700, 60, '#ffd890', .3);
  } else if (st === 'night') {
    vgrad(g, 0, 0, w, hz, [[0, '#0a0717'], [.4, '#1b1130'], [.7, '#33162f'], [.88, '#541b2e'], [1, '#6e1f2e']]);
    airbrush(g, w / 2, hz, 1700, 560, '#9a2234', .5); airbrush(g, w / 2, hz, 700, 220, '#c8343c', .35);
    for (let i = 0; i < 380; i++) { const y = Math.pow(R(), 1.5) * hz * .8, x = R() * w, a = .25 + R() * .6 * (1 - y / hz); g.fillStyle = rgba('#e8dcff', a); g.fillRect(x, y, R() < .1 ? 3 : 2, R() < .1 ? 3 : 2); if (a > .6) { e.fillStyle = rgba('#d8c8ff', .5); e.fillRect(x - 1, y - 1, 4, 4); } }
    for (let i = 0; i < 14; i++) { const x = R() * w, y = hz - 60 - R() * 420, near = clamp(1 - Math.abs(x - w / 2) / 1400);
      cloud(g, x, y, 380 + R() * 700, 40 + R() * 70, { seed: 300 + i, body: '#1c1024', base: mix('#2a1428', '#7a1e30', near), baseA: .9, rim: mix('#6a2a44', '#d23a40', near), rimD: [0, -7 - 6 * near], rimA: .8, blur: 1.5 }); }
    const far = ridge(R, -60, w + 60, hz - 6, 56, .55); ridgeFill(g, far, h, '#2a1426', '#1a0c18');
    g.save(); g.globalAlpha = .6; strokePts(g, far.filter(p => Math.abs(p[0] - w / 2) < 900), '#c0303a', 2); g.restore();
    const mid = ridge(R, -60, w + 60, hz + 24, 40, .5); ridgeFill(g, mid, h, '#160a14', '#0c060c');
    vgrad(g, 0, hz + 60, w, h - hz - 60, [[0, '#120810'], [1, '#08050a']]);
    airbrush(e, w / 2, hz, 1200, 260, '#8a1428', .35);
  } else {
    // a deep moonlit night: the sky around the throne sits near #151d3c-#28345e (as the torn banner's night); the moon's
    // halo is not in the plate (any lens would scale it up): drawSky paints it per frame around the disc
    vgrad(g, 0, 0, w, hz, [[0, '#060916'], [.35, '#0c1430'], [.65, '#151d40'], [.86, '#1e2850'], [1, '#2c3660']]);
    const [mx, my] = skyPx(MOON_DIR);
    for (let i = 0; i < 520; i++) { const y = Math.pow(R(), 1.3) * hz * .9, x = R() * w, dm = Math.hypot(x - mx, y - my); if (dm < 170) continue; const a = (.2 + R() * .65) * clamp(dm / 700) * (1 - y / hz * .7); g.fillStyle = rgba('#e6ecff', a); g.fillRect(x, y, R() < .08 ? 3 : 2, R() < .08 ? 3 : 2); if (a > .55) { e.fillStyle = rgba('#c8d4ff', .45); e.fillRect(x - 1, y - 1, 4, 4); } }
    for (let i = 0; i < 15; i++) { const x = R() * w, y = hz - 80 - R() * 460, near = clamp(1 - Math.hypot(x - mx, y - my) / 1300);
      cloud(g, x, y, 340 + R() * 660, 38 + R() * 70, { seed: 400 + i, body: mix('#1a2242', '#2a3460', near), base: '#121830', baseA: .7, top: '#3a4878', topA: .3, rim: mix('#6a7ab0', '#c8d4f4', near), rimD: toward(x, y, mx, my, 3 + 4 * near), rimA: .75, blur: 1.5 }); }
    const far = ridge(R, -60, w + 60, hz - 10, 62, .55); ridgeFill(g, far, h, '#2c3460', '#1c2244');
    g.save(); g.globalAlpha = .5; strokePts(g, far, '#9aa8d8', 1.8); g.restore();
    vgrad(g, 0, hz - 10, w, 90, [[0, rgba('#5a68a0', 0)], [.5, rgba('#5a68a0', .22)], [1, rgba('#5a68a0', 0)]]);
    const mid = ridge(R, -60, w + 60, hz + 26, 46, .5); ridgeFill(g, mid, h, '#181c38', '#0e1124');
    vgrad(g, 0, hz + 64, w, h - hz - 64, [[0, '#121628'], [1, '#0a0c18']]);
    for (let i = 0; i < 90; i++) { const y = hz + 50 + Math.pow(R(), 1.5) * (h - hz - 50), s = .4 + (y - hz) / (h - hz) * 2; airbrush(g, R() * w, y, (24 + R() * 50) * s, (8 + R() * 10) * s, R() < .5 ? '#3a0c22' : '#240a1a', .5 + R() * .3); }
    vgrad(g, 0, hz + 40, w, 140, [[0, rgba('#5a6898', 0)], [.5, rgba('#5a6898', .3)], [1, rgba('#5a6898', 0)]]);
  }
  return { c, e: ec };
}
function drawSky(g, e, K, cam, st, glare = 1) {
  const k = cam.F / SKP.F, x0 = W / 2 - SKP.w / 2 * k, y0 = cam.hy - SKP.hz * k;
  g.fillStyle = LS[st].ground; g.fillRect(0, 0, W, H);
  g.drawImage(K.sky.c, x0, y0, SKP.w * k, SKP.h * k);
  e.save(); e.globalCompositeOperation = 'lighter'; e.globalAlpha = glare; e.drawImage(K.sky.e, x0, y0, SKP.w * k, SKP.h * k); e.restore();
  if (st === 'day') {   // the sun's disc, crisp at any focal length
    const [x, y] = dirPx(cam, SUN_DIR), r = .0105 * cam.F;
    g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    e.save(); e.globalCompositeOperation = 'lighter'; e.globalAlpha = glare; const gr = e.createRadialGradient(x, y, 0, x, y, r * 7); gr.addColorStop(0, rgba('#ffffff', 1)); gr.addColorStop(.18, rgba('#fff0c8', .9)); gr.addColorStop(1, rgba('#ffb060', 0)); e.fillStyle = gr; e.fillRect(x - r * 7, y - r * 7, r * 14, r * 14); e.restore();
  } else if (st === 'ruin') {   // the moon: a cel disc with a hard terminator and soft maria, a halo on the glow
    const [x, y] = dirPx(cam, MOON_DIR), r = .0195 * cam.F;
    // its halo, painted per frame at the disc's own scale (a few radii, at any focal length), so it stays a halo
    airbrush(g, x, y, r * 8, r * 7.4, '#34447e', .34); airbrush(g, x, y, r * 3, r * 2.9, '#8494d0', .3);
    const P = new Path2D(); P.arc(x, y, r, 0, TAU);
    g.fillStyle = '#eef2ff'; g.fill(P);
    g.save(); g.clip(P);
    for (const [dx, dy, rr, a] of [[-.3, -.25, .32, .35], [.25, .1, .26, .3], [-.05, .35, .22, .25], [.35, -.35, .14, .25]]) airbrush(g, x + dx * r, y + dy * r, rr * r, rr * r * .85, '#b4bede', a);
    g.fillStyle = rgba('#a8b2d8', .55); g.beginPath(); g.arc(x - r * .28, y - r * .18, r * 1.06, 0, TAU); g.arc(x, y, r * 1.2, 0, TAU, true); g.fill('evenodd');
    g.restore();
    e.save(); e.globalCompositeOperation = 'lighter'; const gr = e.createRadialGradient(x, y, r * .6, x, y, r * 5); gr.addColorStop(0, rgba('#e8eeff', .6 * glare)); gr.addColorStop(.25, rgba('#a8b8f0', .22 * glare)); gr.addColorStop(1, rgba('#6070c0', 0)); e.fillStyle = gr; e.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    e.fillStyle = rgba('#ffffff', .7); e.beginPath(); e.arc(x, y, r * .97, 0, TAU); e.fill(); e.restore();
  }
}

// ———————————————— the pillars ————————————————
// Painted for the LEFT colonnade (the aisle to its right); the right colonnade is its mirror. Background art: no
// outlines; a cylinder ramp (rims, core shadow, bounce), flutes, tori, a gilded capital of two tiers of leaves.
const COL = {
  day: { dir: 1,
    ramp: [[0, '#ecd4a4'], [.035, '#c0aa98'], [.1, '#948698'], [.42, '#887b92'], [.7, '#958ca8'], [.85, '#bca89e'], [.925, '#eecf9c'], [.96, '#fff2d2'], [1, '#e0c08a']],
    low: ['#ffc070', .3, 3.4], top: ['#c4d8f4', .16], ivory: { f: '#a49598', s: '#857684', h: '#f6e2bc' },
    gold: { f: '#b8873a', s: '#6c4418', h: '#ffe8a4', d: '#3e2408' }, flute: ['#4a3a56', .2, '#fff0d0', .2], em: '#ffd48a' },
  night: { dir: 1,
    ramp: [[0, '#120c1a'], [.35, '#181022'], [.6, '#20142a'], [.78, '#2a1a30'], [.9, '#331f38'], [.955, '#3c2640'], [1, '#28182c']],
    warm: [[0, '#1a1222'], [.35, '#26182c'], [.6, '#462432'], [.78, '#9a4030'], [.9, '#ea7c40'], [.955, '#ffb46a'], [1, '#b2563a']],
    lightH: 6.2, low: ['#ff8a40', .16, 2.4], top: ['#1a0a24', .35], ivory: { f: '#2c1c26', s: '#150c16', h: '#e08850' },
    gold: { f: '#583826', s: '#22121a', h: '#ff9c56', d: '#100608' }, flute: ['#000000', .28, '#ff9a5a', .12] },
  ruin: { dir: 1,
    ramp: [[0, '#222948'], [.2, '#2e365e'], [.55, '#283056'], [.9, '#3a4272'], [.97, '#7884b4'], [1, '#c4d0f8']],
    low: ['#0a0c18', .4, 2.6], top: ['#6a78b0', .1], ivory: { f: '#2a3154', s: '#171c33', h: '#a8b4e2' },
    gold: { f: '#5e5a48', s: '#20202c', h: '#b4c0e4', d: '#0e0e16' }, flute: ['#06080f', .32, '#aab6e4', .12] },
};
function band(y0, y1, r, sag) { const p = new Path2D(); p.moveTo(-r, y1); p.quadraticCurveTo(0, y1 - 2 * sag, r, y1); p.lineTo(r, y0); p.quadraticCurveTo(0, y0 - 2 * sag, -r, y0); p.closePath(); return p; }
function goldRamp(G, dir) { return dir > 0 ? [[0, G.s], [.5, G.f], [.84, G.h], [.93, G.f], [1, G.s]] : [[0, G.s], [.07, G.f], [.16, G.h], [.5, G.f], [1, G.s]]; }
function goldRing(g, y0, y1, r, sag, G, dir) {
  const p = band(y0, y1, r, sag); g.fillStyle = hramp(g, -r, r, goldRamp(G, dir)); g.fill(p);
  g.save(); g.clip(p); g.fillStyle = rgba(G.d, .55); g.fill(band(y0 - .02, y0 + (y1 - y0) * .32, r, sag)); g.fillStyle = rgba(G.h, .55); g.fill(band(y1 - (y1 - y0) * .22, y1 + .02, r, sag)); g.restore();
}
function moulding(g, y0, y1, r, sag, ramp, L, kind) {
  const p = band(y0, y1, r, sag); g.fillStyle = hramp(g, -r, r, ramp); g.fill(p);
  g.save(); g.clip(p);
  if (kind === 'torus') { g.fillStyle = rgba(L.ivory.h, .32); g.fill(band(y0 + (y1 - y0) * .56, y0 + (y1 - y0) * .82, r, sag)); g.fillStyle = rgba('#000000', .2); g.fill(band(y0 - .02, y0 + (y1 - y0) * .28, r, sag)); }
  else { g.fillStyle = rgba('#000000', .32); g.fill(p); }
  g.restore();
}
function leafPts(xb, xt, y0, y1, w, curl) {
  const ym = y0 + (y1 - y0) * .45;
  return [[xb - w, y0, 1], [xb - w * 1.12 + (xt - xb) * .4, ym], [xt - w * .72, y1 - (y1 - y0) * .2], [xt - w * .18 + curl, y1 + .01, 1], [xt + w * .22 + curl * .6, y1 - (y1 - y0) * .12], [xt + w * .72, y1 - (y1 - y0) * .24], [xb + w * 1.12 + (xt - xb) * .4, ym], [xb + w, y0, 1]];
}
function paintColumn(st, seed = 3) {
  const L = COL[st], D = 150, M = mcv(-.95, .95, -.04, 10.62, D), g = M.g, R = rng(seed), dir = L.dir, G = L.gold, I = L.ivory;
  const yb = .96, yt = 9.0, rb = .52, rt = .46, rr = y => rb - (rb - rt) * Math.pow(clamp((y - yb) / (yt - yb)), 1.25);
  const rampAt = y => L.warm ? mixRamp(L.ramp, L.warm, Math.pow(clamp(1 - (y - .3) / L.lightH), 1.25)) : L.ramp;
  // the shaft, in slices so the ramp follows the entasis
  for (let y = yb; y < yt; y += .08) { const r = rr(y + .04); g.fillStyle = hramp(g, -r, r, rampAt(y + .04)); g.fillRect(-r, y, 2 * r, .086); }
  // flutes: twenty around, a shadowed wall and a lit wall each
  for (let i = 0; i < 10; i++) {
    const th = -Math.PI / 2 + (i + .5) * Math.PI / 10, d = Math.PI / 20 * .45, vis = Math.cos(th);
    for (const [side, col, a] of [[-dir, L.flute[0], L.flute[1]], [dir, L.flute[2], L.flute[3]]]) {
      g.strokeStyle = rgba(col, a * (.3 + .7 * vis)); g.lineWidth = .012 + .008 * vis; g.beginPath();
      for (let k = 0, y = yb + .1; y <= yt - .08; y += .2, k++) { const x = rr(y) * Math.sin(th + side * d); k ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
  }
  // light across the shaft: warm bounce from the floor, cooler sky toward the top, a few painted variations
  g.save(); g.globalCompositeOperation = 'source-atop';
  const v = g.createLinearGradient(0, 0, 0, 10.5);
  v.addColorStop(0, rgba(L.low[0], L.low[1])); v.addColorStop(L.low[2] / 10.5, rgba(L.low[0], 0)); v.addColorStop(.6, rgba(L.top[0], 0)); v.addColorStop(1, rgba(L.top[0], L.top[1]));
  g.fillStyle = v; g.fillRect(-1, 0, 2, 10.6);
  for (let i = 0; i < 8; i++) airbrush(g, (R() - .5) * .7, yb + R() * 7.6, .1 + R() * .16, .7 + R() * 1.8, R() < .6 ? '#000000' : '#ffffff', .025 + R() * .035);
  g.restore();
  // the base: plinth, torus, scotia, torus, a gold fillet
  const lowRamp = rampAt(.5);
  g.fillStyle = hramp(g, -.7, .7, [[0, mix(I.f, I.h, dir < 0 ? .45 : 0)], [.08, I.f], [.5, I.s], [.92, I.f], [1, mix(I.f, I.h, dir > 0 ? .5 : 0)]]); g.fillRect(-.7, 0, 1.4, .45);
  g.fillStyle = rgba('#000000', .25); g.fillRect(-.7, 0, 1.4, .035);
  g.fillStyle = I.h; g.fillRect(-.7, .415, 1.4, .035);
  moulding(g, .45, .66, .64, .03, lowRamp, L, 'torus');
  moulding(g, .66, .74, .565, .024, lowRamp, L, 'scotia');
  moulding(g, .74, .9, .6, .022, lowRamp, L, 'torus');
  goldRing(g, .9, .965, .555, .02, G, dir);
  // the capital: astragal, bell, two tiers of gilded leaves, volutes, the abacus
  goldRing(g, 9.0, 9.12, .5, -.02, G, dir);
  const bell = new Path2D(); bell.moveTo(-.47, 9.1); bell.bezierCurveTo(-.5, 9.6, -.7, 9.9, -.8, 10.12); bell.lineTo(.8, 10.12); bell.bezierCurveTo(.7, 9.9, .5, 9.6, .47, 9.1); bell.closePath();
  g.fillStyle = hramp(g, -.8, .8, goldRamp({ ...G, h: G.f }, dir)); g.fill(bell);
  g.fillStyle = rgba(G.d, .5); g.fill(bell);
  const tier = (n, ph, y0, y1, rb0, rt0, wk) => {
    const list = [];
    for (let j = 0; j < n; j++) { const th = (j + ph) / n * TAU; const s = Math.sin(th), c = Math.cos(th); if (c > -.1) list.push({ s, c }); }
    list.sort((a, b) => a.c - b.c);
    for (const { s, c } of list) {
      const xb = rb0 * s, xt = rt0 * s, w = wk * (.25 + .75 * c), curl = s * .05;
      cel(g, leafPts(xb, xt, y0, y1, w, curl), { f: G.f, s: G.s, so: [dir * w * .95, 0], h: G.h, ho: [-dir * w * .22, -.012] });
      g.strokeStyle = rgba(G.d, .7); g.lineWidth = .012; g.beginPath(); g.moveTo(xb, y0 + .02); g.quadraticCurveTo((xb + xt) / 2, (y0 + y1) / 2, xt + curl * .6, y1 - .06); g.stroke();
      // the tip folding forward: a small darker lobe
      const tp = new Path2D(); tp.ellipse(xt + curl, y1 - .035, w * .32, .04, 0, 0, TAU); g.fillStyle = G.s; g.fill(tp); g.fillStyle = rgba(G.h, .8); g.fillRect(xt + curl - w * .2, y1 - .005, w * .4, .014);
    }
  };
  tier(8, .5, 9.32, 10.06, .52, .76, .2);
  tier(8, 0, 9.1, 9.7, .47, .6, .18);
  for (const s of [-1, 1]) {
    const vx = s * .71, vy = 9.98, p = new Path2D(); p.arc(vx, vy, .105, 0, TAU);
    cel(g, p, { f: G.f, s: G.s, so: [dir * .05, 0], h: G.h, ho: [-dir * .03, .015] });
    g.strokeStyle = G.d; g.lineWidth = .014; g.beginPath(); for (let k = 0; k < 26; k++) { const a = k * .42, r2 = .088 * (1 - k / 28); g.lineTo(vx + Math.cos(a) * r2 * s, vy + Math.sin(a) * r2); } g.stroke();
  }
  g.fillStyle = hramp(g, -.84, .84, [[0, mix(I.f, I.h, dir < 0 ? .5 : 0)], [.1, I.f], [.5, I.s], [.9, I.f], [1, mix(I.f, I.h, dir > 0 ? .55 : 0)]]); g.fillRect(-.84, 10.12, 1.68, .38);
  g.fillStyle = hramp(g, -.84, .84, goldRamp(G, dir)); g.fillRect(-.84, 10.12, 1.68, .075);
  g.fillStyle = rgba(G.d, .6); g.fillRect(-.84, 10.19, 1.68, .02);
  g.fillStyle = I.h; g.fillRect(-.84, 10.455, 1.68, .045);
  // emissive: the rims the low sun sets blazing
  let em = null;
  if (st === 'day') {
    em = mcv(-.95, .95, -.04, 10.62, D / 2); const eg = em.g;
    for (let y = yb; y < yt; y += .1) { const r = rr(y); eg.fillStyle = rgba(L.em, .5 * clamp((y - 1) / 5)); eg.fillRect(r * .9, y, r * .08, .11); }
    eg.fillStyle = rgba(L.em, .55); eg.fillRect(-.84, 10.44, 1.68, .06); eg.fillRect(.5, 9.2, .3, .9);
  }
  return { M, em, D };
}
// the reflection in a polished floor: the column's lower part, mirrored below its base, blurred, fading out
function reflOf(S, hm = 4.6) {
  const src = S.lv[1], D2 = S.D / 2, r0 = S.ay / 2, hpx = Math.ceil(hm * D2), [c, g] = canvas(src.width, hpx);
  g.save(); g.filter = 'blur(2px)'; g.translate(0, r0); g.scale(1, -1); g.drawImage(src, 0, 0); g.restore();
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = vramp(g, 0, hpx, [[0, 'rgba(0,0,0,.85)'], [.35, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, 0, c.width, hpx);
  return { lv: [c, c, c], D: D2, ax: S.ax / 2, ay: 0, w: c.width, h: hpx, occ: null };
}
// ruined variants: a jagged break, crimson vines, grime and moss
function vines(g, R, top, n, reach = .75) {
  for (let k = 0; k < n; k++) {
    let x = (R() - .5) * .8, y = .1; const hgt = Math.min(top - .25, 1.6 + R() * top * reach), pts = [];
    while (y < hgt) { pts.push([x, y]); y += .11; x = clamp(x + (R() - .5) * .09 + Math.sin(y * 3.1 + k * 2) * .022, -.5, .5); }
    if (pts.length < 3) continue;
    strokePts(g, pts, '#3a0c18', .032); strokePts(g, pts, '#6a1426', .012);
    for (let i = 2; i < pts.length; i += 2) { const [px, py] = pts[i], sd = R() < .5 ? -1 : 1, sz = .045 + R() * .06; vineLeaf(g, px + sd * sz * .7, py, sz, sd, R); }
  }
}
function vineLeaf(g, x, y, s, side, R) {
  const p = new Path2D(); p.ellipse(x, y, s, s * .58, side * .7, 0, TAU);
  g.fillStyle = R() < .22 ? CRIMSON.f : mix(CRIMSON.deep, CRIMSON.f, .25); g.fill(p);
  g.save(); g.clip(p); g.fillStyle = CRIMSON.deep; g.fillRect(x - s, y - s, s * 2, s * .95); g.restore();
}
function ruinColumn(base, v) {
  const M = mcv(-.95, .95, -.04, 10.62, base.D), g = M.g, R = rng(v.seed);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(base.M.c, 0, 0); g.restore();
  if (v.top < 10.4) {
    const pts = []; for (let i = 0; i <= 10; i++) pts.push([-1 + i * .2, v.top + (R() - .5) * .55 + (i % 2 ? .14 : -.1)]);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(-1.2, 11); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(1.2, 11); g.closePath(); g.fill(); g.restore();
    g.save(); g.globalCompositeOperation = 'source-atop';
    strokePts(g, pts.map(p => [p[0], p[1] - .03]), '#98a6d6', .06); strokePts(g, pts.map(p => [p[0], p[1] - .1]), 'rgba(8,10,20,.45)', .06);
    g.restore();
    // chips knocked out of the edges below the break
    g.save(); g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 4; i++) { const y = v.top - .3 - R() * Math.min(3, v.top * .6), s = R() < .5 ? -1 : 1, d = .05 + R() * .1; fillPts(g, [[s * .7, y], [s * (.5 - d), y + .06 + R() * .1], [s * .7, y + .25]], '#000'); }
    g.restore();
  }
  // grime streaks and moss at the foot
  g.save(); g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 16; i++) { const x = (R() - .5) * .9, y1 = Math.min(v.top, 10.4) - R() * 2, L2 = .8 + R() * 3.5; g.strokeStyle = rgba('#05060c', .1 + R() * .18); g.lineWidth = .03 + R() * .08; g.beginPath(); g.moveTo(x, y1); g.lineTo(x + (R() - .5) * .04, y1 - L2); g.stroke(); }
  for (let i = 0; i < 9; i++) airbrush(g, (R() - .5) * 1.2, .2 + R() * .9, .15 + R() * .25, .08 + R() * .2, R() < .7 ? '#1e3030' : '#4a1020', .5 + R() * .3);
  g.restore();
  vines(g, R, v.top, v.vines ?? 2, v.reach ?? .7);
  return sprite(M, { haze: LS.ruin.haze });
}

// ———————————————— the throne ————————————————
// Local metres: x across, y up from the dais top (the throne's plane is Z = 35). A two-step platform, a gold seat base,
// a sky-blue cushion, scrolled armrests, a tufted back, and behind it the tall sunburst (28 rays, faceted, alternately
// straight and flame-waved) around an aureole ring and the Order's sun device.
const THR = {
  day: { gold: { f: '#c08d3c', s: '#77491a', h: '#ffe9a6', d: '#3e2408', rim: '#fff8dc' }, vel: { f: '#2f5f9e', s: '#1d3d70', h: '#7cb0e6' }, enamel: '#23508e', ivory: { f: '#ad9b98', s: '#8a7a84', h: '#f8e6c4' }, light: [-.3, 1], em: '#ffcf80' },
  night: { gold: { f: '#4e3222', s: '#1c0f15', h: '#ff9c50', d: '#0e0608', rim: '#c8303e' }, vel: { f: '#141a34', s: '#0a0d1e', h: '#3a4a7a' }, enamel: '#0e162c', ivory: { f: '#22161e', s: '#110a12', h: '#d0703e' }, light: [0, 1] },
  ruin: { gold: { f: '#6a6450', s: '#232338', h: '#c8d2f2', d: '#101018', rim: '#dfe6ff' }, vel: { f: '#1e2236', s: '#0f111d', h: '#454d6c' }, enamel: '#161c32', ivory: { f: '#2c3254', s: '#181c32', h: '#a8b4e2' }, light: [.62, .78] },
};
function facetRay(g, a, r0, r1, hw, wavy, T, eg) {
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, n = wavy ? 9 : 1, left = [], right = [], axis = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, r = r0 + (r1 - r0) * u, w = hw * (1 - u) * (wavy ? 1 + .28 * Math.sin(u * Math.PI * 2.6) : 1), off = wavy ? Math.sin(u * Math.PI * 2.4) * hw * .85 * u : 0;
    const cx = ca * r + nx * off, cy = sa * r + ny * off;
    left.push([cx + nx * w, cy + ny * w]); right.push([cx - nx * w, cy - ny * w]); axis.push([cx, cy]);
  }
  const lit = nx * T.light[0] + ny * T.light[1] > 0, G = T.gold;
  fillPts(g, [...left, ...axis.slice().reverse()], lit ? G.f : G.s);
  fillPts(g, [...axis, ...right.slice().reverse()], lit ? G.s : G.f);
  strokePts(g, lit ? left : right, G.h, hw * .2);
  if (T.skyRim) strokePts(g, (ny > 0 ? left : right).slice(1), T.skyRim, hw * .12);
  if (eg) { strokePts(eg, [...left, ...right.slice().reverse()], rgba(T.em, .55), .05, true); }
  return { left, right };
}
// a broken-off ray (the ruin): a stub with a jagged end; the broken face catches the moon
function rayStub(g, a, r0, rb, hw, T) {
  const ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, w1 = hw * .72, G = T.gold;
  const P = (r, o) => [ca * r + nx * o, sa * r + ny * o], lit = nx * T.light[0] + ny * T.light[1] > 0;
  const jag = [P(rb, w1), P(rb + .08, w1 * .35), P(rb - .04, 0), P(rb + .05, -w1 * .45), P(rb - .02, -w1)];
  fillPts(g, [P(r0, hw), ...jag, P(r0, -hw)], lit ? G.f : G.s);
  fillPts(g, [P(r0, 0), P(rb - .04, 0), P(rb - .02, -w1), P(r0, -hw)], lit ? G.s : G.f);
  strokePts(g, jag, G.h, .022);
}
// The throne sprite: local metres, (0, 0) = the middle of the seat's foot on the platform top (Y = dais + plat).
function paintThrone(st) {
  const T = THR[st], ruin = st === 'ruin', D = 130, X0 = -3.7, X1 = 3.7, Y0 = -.06, Y1 = 6.45;
  const M = mcv(X0, X1, Y0, Y1, D), g = M.g, R = rng(ruin ? 77 : 76);
  const em = st === 'day' ? mcv(X0, X1, Y0, Y1, D / 2) : null, eg = em ? em.g : null;
  const G = T.gold, V = T.vel, lw = .022, Lt = T.light;
  const so = d => [Lt[0] * d, Lt[1] * d], ho = d => [-Lt[0] * d, -Lt[1] * d];
  const gc = (pts, d = .05) => cel(g, pts, { f: G.f, s: G.s, so: so(d), h: G.h, ho: ho(d * .55), l: G.d, lw });
  const bc = COURT.sunburst.y - COURT.dais.y - COURT.plat.y, rx = COURT.sunburst.rx, ry = COURT.sunburst.ry;
  // 1. the sunburst: 28 faceted rays, alternately straight and flame-waved (ruin: the upper right ones broken off)
  g.save(); g.translate(0, bc); if (eg) { eg.save(); eg.translate(0, bc); }
  const N = 28, gone = i => ruin && i >= 3 && i <= 8;
  for (const i of [...Array(N).keys()].sort((a, b) => (a % 2) - (b % 2))) {
    const a = Math.PI / 2 - i / N * TAU, er = 1 / Math.hypot(Math.cos(a) / rx, Math.sin(a) / ry);
    const wavy = i % 2 === 1, r1 = wavy ? er * .84 : er, hw = wavy ? .15 : .13;
    if (gone(i)) rayStub(g, a, 1.02, 1.14 + (r1 - 1.14) * (.08 + R() * .26), hw, T);
    else facetRay(g, a, 1.02, r1, hw, wavy, T, eg);
  }
  const inGap = a => ruin && (a < 1.0 || a > TAU - .32);
  const ring = new Path2D();
  if (ruin) { ring.arc(0, 0, 1.17, 1.0, TAU - .32); ring.arc(0, 0, .94, TAU - .32, 1.0, true); } else { ring.arc(0, 0, 1.17, 0, TAU); ring.arc(0, 0, .94, TAU, 0, true); }
  ring.closePath();
  cel(g, ring, { f: G.f, s: G.s, so: so(.05), h: G.h, ho: ho(.03), l: G.d, lw });
  g.fillStyle = G.h;
  for (let i = 0; i < 40; i++) { const a = (i + .5) / 40 * TAU; if (inGap(a)) continue; g.beginPath(); g.arc(Math.cos(a) * 1.055, Math.sin(a) * 1.055, .03, 0, TAU); g.fill(); }
  const disc = new Path2D(); disc.arc(0, 0, .95, 0, TAU);
  cel(g, disc, { f: T.enamel, s: mix(T.enamel, '#000000', .45), so: so(.08), l: G.d, lw });
  sunDevice(g, 0, 0, .76, { f: G.f, s: G.s, h: G.h, l: G.d }, { bg: T.enamel, lw: .018 });
  if (ruin) {   // a crack through the disc, the enamel flaked away
    const ck = [[-.16, .96], [-.1, .52], [-.22, .18], [-.04, -.14], [-.15, -.52], [-.03, -.95]];
    strokePts(g, ck, '#07080f', .035); strokePts(g, ck.map(([x, y]) => [x + .025, y]), rgba(G.h, .55), .012);
    for (let i = 0; i < 7; i++) { const a = R() * TAU, r = .45 + R() * .42, s2 = .05 + R() * .08, cx = Math.cos(a) * r, cy = Math.sin(a) * r; fillPts(g, [[cx - s2, cy], [cx, cy + s2 * .8], [cx + s2, cy - s2 * .3]], '#0b0e1a'); }
  }
  if (eg) { const p = new Path2D(); p.arc(0, 0, 1.17, 0, TAU); eg.strokeStyle = rgba(T.em, .6); eg.lineWidth = .05; eg.stroke(p); }
  g.restore(); if (eg) eg.restore();
  // 2. the seat: a tufted back in a gilded frame with orb finials, scrolled armrests, a cushion, a carved apron, paws
  const back = [[-.7, .6, 1], [-.7, 1.66], [-.6, 1.96], [-.32, 2.16], [0, 2.36, 1], [.32, 2.16], [.6, 1.96], [.7, 1.66], [.7, .6, 1]];
  gc(back.map(([x, y, s]) => [x * 1.16, .6 + (y - .6) * 1.08, s]), .06);
  const bp = cel(g, back, { f: V.f, s: V.s, so: so(.09), h: V.h, ho: ho(.035), l: G.d, lw });
  g.save(); g.clip(bp); g.lineWidth = .016; g.strokeStyle = V.s;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
    const x = -.78 + i * .26 + (j % 2) * .13, y = .84 + j * .26;
    g.beginPath(); g.moveTo(x - .13, y - .26); g.lineTo(x, y); g.lineTo(x + .13, y - .26); g.stroke();
    g.fillStyle = V.s; g.beginPath(); g.ellipse(x, y - .025, .04, .025, 0, 0, TAU); g.fill();
    g.fillStyle = G.h; g.beginPath(); g.arc(x, y, .022, 0, TAU); g.fill();
  }
  if (ruin) for (let i = 0; i < 6; i++) {   // the velvet rotted through
    const cx = -.5 + R(), cy = .8 + R() * 1.3, r = .1 + R() * .2, pts = [];
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, rr = r * (.5 + R() * .7); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 1.3]); }
    fillPts(g, pts, '#080a14'); strokePts(g, pts, rgba(V.h, .5), .012, true);
  }
  g.restore();
  for (const s of [-1, 1]) {
    gc([[s * .76, .5, 1], [s * .92, .5, 1], [s * .92, 2.02, 1], [s * .76, 2.02, 1]], .04);
    const orb = new Path2D(); orb.arc(s * .84, 2.13, .1, 0, TAU); gc(orb, .04);
    gc([[s * .6, .4, 1], [s * 1.05, .4, 1], [s * 1.05, .8], [s * .99, .95], [s * .86, 1.0], [s * .6, .97, 1]], .05);
    const vol = new Path2D(); vol.arc(s * .94, .86, .09, 0, TAU); gc(vol, .03);
    g.strokeStyle = G.d; g.lineWidth = .014; g.beginPath();
    for (let k = 0; k < 22; k++) { const a = k * .45, r2 = .075 * (1 - k / 24); g.lineTo(s * .94 + Math.cos(a) * r2 * s, .86 + Math.sin(a) * r2); }
    g.stroke();
    cel(g, [[s * .6, .97, 1], [s * .86, 1.0], [s * .99, .95], [s * .9, 1.04], [s * .6, 1.05, 1]], { f: V.f, s: V.s, l: G.d, lw: lw * .8 });
  }
  gc([[-.86, .12, 1], [.86, .12, 1], [.86, .52, 1], [-.86, .52, 1]], .06);
  cel(g, [[-.66, .2, 1], [.66, .2, 1], [.66, .44, 1], [-.66, .44, 1]], { f: G.s, s: G.d, so: so(.04), l: G.d, lw: lw * .8 });
  sunDevice(g, 0, .32, .1, { f: G.f, s: G.s, h: G.h, l: G.d }, { lw: .01 });
  cel(g, [[-.74, .5, 1], [.74, .5, 1], [.76, .59], [.64, .67], [-.64, .67], [-.76, .59]], { f: V.f, s: V.s, so: so(.05), h: V.h, ho: ho(.025), l: G.d, lw });
  for (const s of [-1, 1]) gc([[s * .6, 0, 1], [s * .92, 0, 1], [s * .94, .07], [s * .86, .15], [s * .64, .14]], .03);
  if (ruin) {   // cracks, crimson vines up the left post and the right armrest, moss at the foot
    for (const ck of [[[.3, .12], [.24, .3], [.36, .4], [.3, .52]], [[-.72, 1.2], [-.58, 1.5], [-.68, 1.8], [-.52, 2.1]], [[.92, .5], [.86, .8], [.98, 1.2], [.88, 1.6]]]) {
      strokePts(g, ck, '#06070e', .03); strokePts(g, ck.map(([x, y]) => [x + .02, y + .01]), rgba(G.h, .45), .01);
    }
    g.save(); g.translate(-.86, 0); vines(g, R, 2.4, 2, .95); g.restore();
    g.save(); g.translate(.92, 0); vines(g, R, 1.25, 1, .8); g.restore();
    for (let i = 0; i < 12; i++) airbrush(g, (R() - .5) * 2.2, R() * .16, .1 + R() * .2, .05 + R() * .07, R() < .6 ? '#1c2c2c' : '#4a1020', .75);
  }
  return sprite(M, { haze: LS[st].haze, em: em ? em.c : null });
}

// ———————————————— braziers ————————————————
// Local metres: the feet at y = 0, the bowl's rim at y ≈ 1.2 (flames sit at BRAZ_RIM). A tripod of scrolled legs, a ring,
// a wide bowl with a band of studs and a heavy rim; the coals heaped above it.
const BRAZ_RIM = 1.24;
const BRZ = {
  day: { f: '#c99a46', s: '#7c5020', h: '#ffe8a8', l: '#4a2c0c', coal: '#3a1a10' },
  night: { f: '#4e3226', s: '#1c0e12', h: '#ffa058', l: '#140808', coal: '#c8401a' },
  ruin: { f: '#4a4a4e', s: '#1a1a28', h: '#aab6e0', l: '#0c0c14', coal: '#26242c' },
};
function brazierParts(g, B) {
  const lw = .016, o = { f: B.f, s: B.s, so: [0, .035], h: B.h, ho: [0, -.02], l: B.l, lw };
  for (const s of [-1, 1]) cel(g, [[s * .06, .8], [s * .28, .66], [s * .42, .38], [s * .4, .14], [s * .52, 0, 1], [s * .3, 0, 1], [s * .29, .14], [s * .3, .36], [s * .18, .6], [s * .02, .72]], o);
  cel(g, [[-.06, .8, 1], [.06, .8, 1], [.07, .4], [.12, 0, 1], [-.12, 0, 1], [-.07, .4]], o);
  cel(g, [[-.38, .32, 1], [.38, .32, 1], [.38, .38, 1], [-.38, .38, 1]], o);
  cel(g, [[-.5, 1.2], [-.3, 1.3], [-.05, 1.27], [.22, 1.32], [.5, 1.2]], { f: B.coal, l: B.l, lw });
  cel(g, [[-.64, 1.18, 1], [.64, 1.18, 1], [.55, 1.0], [.32, .86], [0, .8], [-.32, .86], [-.55, 1.0]], { ...o, so: [0, .09] });
  g.fillStyle = B.h; for (let i = -3; i <= 3; i++) { g.beginPath(); g.arc(i * .14, 1.02 - Math.abs(i) * .015, .022, 0, TAU); g.fill(); }
  cel(g, [[-.69, 1.13, 1], [.69, 1.13, 1], [.69, 1.23, 1], [-.69, 1.23, 1]], { ...o, so: [0, .03] });
}
function paintBrazier(st) { const M = mcv(-.75, .75, -.03, 1.38, 120); brazierParts(M.g, BRZ[st]); return sprite(M, { haze: LS[st].haze }); }
function paintBrazierOver() {   // the ruin: knocked over on its side, cold, the ash spilled
  const D = 120, B = BRZ.ruin, U = mcv(-.75, .75, -.03, 1.38, D); brazierParts(U.g, B);
  const M = mcv(-1.1, 1.15, -.03, 1.5, D), g = M.g, R = rng(91);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(M.ax + .12 * D, M.ay - .74 * D); g.rotate(1.72); g.drawImage(U.c, -U.w / 2, -U.h / 2); g.restore();
  for (let i = 0; i < 16; i++) { const x = .62 + R() * .5, y = R() * .1, r = .04 + R() * .07; cel(g, [[x - r, y, 1], [x, y + r * 1.2], [x + r, y, 1]], { f: R() < .3 ? '#5a5e74' : '#2a2c3c', l: B.l, lw: .01 }); }
  return sprite(M, { haze: LS.ruin.haze });
}
// A brazier's flame, drawn per frame (a 4-drawing cycle on twos): (x, y) = the coals on screen, k = px per metre.
const FLM = [0, 1, 2, 3].map(d => { const R = rng(900 + d); return Array.from({ length: 3 }, () => [R(), R(), R()]); });
export function brazierFlame(g, e, x, y, k, t, big, seed = 0) {
  const d = (((f12(t) + seed) % 4) + 4) % 4, J = FLM[d], h = (big ? 1.35 : .6) * k, w = (big ? 1.0 : .66) * k;
  const tongue = (cx, hh, ww, lean) => path([[cx - ww / 2, y, 1], [cx - ww * .42, y - hh * .35], [cx + lean * .5 - ww * .16, y - hh * .72], [cx + lean, y - hh, 1], [cx + lean * .4 + ww * .2, y - hh * .6], [cx + ww * .42, y - hh * .28], [cx + ww / 2, y, 1]]);
  const layers = big ? [['#b8301c', 1], ['#ff7a2a', .78], ['#ffd27a', .5], ['#fff6d8', .26]] : [['#e0602a', 1], ['#ffb050', .7], ['#fff0c0', .38]];
  for (const [col, s] of layers) for (let i = 0; i < 3; i++) {
    const [a, b] = J[i], cx = x + (i - 1) * w * .26 * s, hh = h * s * (i === 1 ? 1 : .55 + a * .3), ww = w * s * (i === 1 ? .7 : .45);
    g.fillStyle = col; g.fill(tongue(cx, hh, ww, (b - .5) * w * .4 * s));
  }
  if (e) {
    const r = (big ? 3.4 : 1.5) * k, cy = y - h * .4, gr = e.createRadialGradient(x, cy, 0, x, cy, r);
    gr.addColorStop(0, rgba('#ffe0a0', big ? .95 : .5)); gr.addColorStop(.22, rgba('#ff9a40', big ? .5 : .22)); gr.addColorStop(1, rgba('#ff6a20', 0));
    e.save(); e.globalCompositeOperation = 'lighter'; e.fillStyle = gr; e.fillRect(x - r, cy - r, r * 2, r * 2); e.restore();
  }
}

// ———————————————— banners, fallen drums, grass (sprites) ————————————————
function bannerSprites(st) {
  const P = st === 'day' ? PAL.golden : st === 'night' ? PAL.torch : PAL.moon, D = 110, B = COURT.banners;
  const w = B.w * D, h = B.h * D, cw = Math.ceil(w * 1.6), ch = Math.ceil(h * 1.12 + 40), out = [];
  for (let i = 0; i < 6; i++) {
    const [c, gg] = canvas(cw, ch);
    banner(gg, cw / 2, 24, w, h, { P, t: i / 6 * TAU / 5.2, wind: .45, crimson: st === 'night' ? 1 : 0, torn: st === 'ruin' ? 1 : 0, moss: st === 'ruin', seed: 11 });
    out.push(sprite({ c, D, ax: cw / 2, ay: 24, w: cw, h: ch }, { haze: LS[st].haze }));
  }
  return out;
}
// a column drum fallen on its side (axis across the view), broken at both ends: local metres, lying on y = 0
function paintDrum(seed, len) {
  const D = 100, M = mcv(-len / 2 - .2, len / 2 + .2, -.03, 1.08, D), g = M.g, R = rng(seed);
  const end = s => Array.from({ length: 6 }, (_, i) => [s * (len / 2 + (R() - .5) * .24), 1 - i / 5, 1]);
  const pts = [...end(-1), ...end(1).reverse()], P = path(pts);
  g.save(); g.clip(P);
  g.fillStyle = vramp(g, 0, 1, [[0, '#121628'], [.45, '#283056'], [.8, '#3a4272'], [.93, '#7884b4'], [1, '#c4d0f8']]); g.fillRect(-len, -.1, 2 * len, 1.2);
  for (let i = 1; i < 12; i++) { const y = .5 - .5 * Math.cos(i / 12 * Math.PI); g.fillStyle = rgba(i > 7 ? '#aab6e4' : '#06080f', .16 + .12 * Math.sin(i / 12 * Math.PI)); g.fillRect(-len, y - .007, 2 * len, .014); }
  for (let i = 0; i < 9; i++) airbrush(g, (R() - .5) * len, R() * .55, .2 + R() * .3, .08 + R() * .12, R() < .7 ? '#16242a' : '#4a1020', .55);
  g.restore();
  strokePts(g, pts.slice(0, 3), '#b8c4f0', .025); strokePts(g, pts.slice(-3), '#8a96c8', .02);
  vines(g, R, .95, 1, .5);
  for (let i = 0; i < 7; i++) { const x = (R() - .5) * (len + .3), r = .05 + R() * .09; cel(g, [[x - r, 0, 1], [x - r * .3, r * 1.3], [x + r, r * .4], [x + r * .8, 0, 1]], { f: R() < .4 ? '#4a5480' : '#262c4a', s: '#14182a', so: [0, .03], l: '#0c0e1a', lw: .012 }); }
  return sprite(M, { haze: LS.ruin.haze });
}
function paintTuft(seed, crimson) {
  const M = mcv(-.5, .5, -.02, .66, 110), g = M.g, R = rng(seed);
  for (let i = 0; i < 18; i++) {
    const x = (R() - .5) * .72, h = .12 + R() * .3, lean = (R() - .5) * .36, w = .022 + R() * .02;
    fillPts(g, [[x - w, 0], [x + lean, h], [x + w, 0]], crimson ? (R() < .5 ? mix(CRIMSON.deep, '#1a0810', .45) : mix(CRIMSON.deep, '#2a2a3a', .25)) : (R() < .5 ? '#16262c' : '#24383c'));
    if (R() < .4) strokePts(g, [[x + lean * .55, h * .55], [x + lean, h]], crimson ? '#b84a5c' : '#a8b8e0', .01);
  }
  return sprite(M, {});
}

// ———————————————— the ruin's layout ————————————————
// broken heights of the pillars (Z = 0, 6 … 36; 10.5 = still whole), left and right; the architrave pieces that still stand
// ([side, z from, z to]); the banners left hanging as rags; fallen drums [X, Y, Z, length]; grass and crimson growth.
export const RUIN = {
  L: [4.1, 10.5, 7.2, 2.6, 9.4, 10.5, 10.5], R: [8.3, 3.0, 10.5, 6.1, 10.5, 5.2, 8.6],
  arch: [[-1, 26.4, 38.3], [1, 10.1, 13.8]],
  rags: [[-1, 33]],
  drums: [[-5.3, 0, 16.6, 2.6], [5.7, 0, 7.6, 2.0], [-9.0, 0, 2.6, 1.6], [8.5, 0, 26.2, 2.2], [4.5, 4, 37.4, 1.5], [-2.7, 0, 11.2, 1.2]],
};
const TUFTS = (() => { const R = rng(515), out = [];
  for (let i = 0; i < 90; i++) { const x = (R() - .5) * 20, z = -6 + R() * 33; if (Math.abs(x) < 1.2 && R() < .6) continue; out.push([x, 0, z, R() < .35 ? 1 : 0, Math.floor(R() * 3), .7 + R() * .8]); }
  for (let i = 0; i < 14; i++) out.push([(R() - .5) * 10.4, 4, 32 + R() * 7, R() < .5 ? 1 : 0, Math.floor(R() * 3), .6 + R() * .6]);
  return out; })();

// ———————————————— one kit per state, built once ————————————————
function kit(st) {
  return asset('court:' + st, () => {
    const K = { st, sky: paintSky(st) }, col = paintColumn(st, 3);
    K.col = sprite(col.M, { haze: LS[st].haze, em: col.em ? col.em.c : null });
    if (st === 'day') K.refl = reflOf(K.col);
    if (st === 'ruin') {
      K.colL = RUIN.L.map((top, i) => ruinColumn(col, { top, seed: 60 + i, vines: 2 + (i % 2), reach: .7 }));
      K.colR = RUIN.R.map((top, i) => ruinColumn(col, { top, seed: 80 + i, vines: 1 + (i % 3), reach: .6 }));
      K.drums = RUIN.drums.map((d, i) => paintDrum(700 + i, d[3]));
      K.tufts = [0, 1, 2].map(i => [paintTuft(30 + i, false), paintTuft(40 + i, true)]);
      K.braz = paintBrazierOver();
    } else K.braz = paintBrazier(st);
    K.throne = paintThrone(st);
    K.banners = bannerSprites(st);
    return K;
  });
}
// Build a state's plates ahead of time (e.g. at a shot's first frame) so no later frame pays for it.
export const preloadCourt = st => { kit(st); };

// ———————————————— projected architecture (per frame) ————————————————
function solid(g, e, cam, pts, style) { const p = fill3(g, cam, pts, style); if (p && e) { e.fillStyle = '#000'; e.fill(p); } return p; }
function drawFloor(g, e, cam, st) {
  const L = LS[st], C = COURT, x1 = C.sideX, z1 = C.farZ, zs = Math.max(C.nearZ, cam.z + .4);
  const yFar = pj(cam, 0, 0, z1)[1];
  const P = solid(g, e, cam, [[-x1, 0, zs], [x1, 0, zs], [x1, 0, z1], [-x1, 0, z1]], vramp(g, yFar, Math.max(yFar + 60, H), L.floor));
  if (!P) return;
  g.save(); g.clip(P);
  const st5 = 1.5, z0i = Math.floor(zs / st5);
  g.fillStyle = rgba(L.tile[0], L.tile[1]);
  for (let zi = z0i; zi * st5 < z1; zi++) for (let xi = -7; xi < 7; xi++) if ((xi + zi) & 1) {
    const p = path3(cam, [[xi * st5, 0, zi * st5], [(xi + 1) * st5, 0, zi * st5], [(xi + 1) * st5, 0, (zi + 1) * st5], [xi * st5, 0, (zi + 1) * st5]]); if (p) g.fill(p);
  }
  for (let xi = -7; xi <= 7; xi++) seg3(g, cam, [xi * st5, 0, zs], [xi * st5, 0, z1], rgba(L.joint[0], L.joint[1]), 1.1);
  for (let zi = z0i + 1; zi * st5 < z1; zi++) {
    const z = zi * st5, k = cam.F / (z - cam.z), lw = clamp(k * .022, .5, 3);
    seg3(g, cam, [-x1, 0, z], [x1, 0, z], rgba(L.joint[0], L.joint[1]), lw);
    const y = pj(cam, 0, 0, z)[1] + lw; g.fillStyle = rgba(L.jointHi[0], L.jointHi[1]); g.fillRect(0, y, W, Math.max(.6, lw * .6));
  }
  if (st === 'day') {   // the low sun's sheen on the polished floor, down the axis
    airbrush(g, W / 2, yFar + 30, 1100, 160, '#fff6e0', .5); airbrush(g, W / 2, yFar + 10, 420, 60, '#ffffff', .55);
    if (e) { e.save(); e.globalCompositeOperation = 'lighter'; airbrush(e, W / 2, yFar + 20, 700, 70, '#ffd890', .35); e.restore(); }
  } else if (st === 'ruin') {   // stains, moss in the joints, moonlit puddles
    const R = rng(808);
    for (let i = 0; i < 46; i++) { const x = (R() - .5) * 20, z = -4 + R() * 44, r = .6 + R() * 1.8, c = R() < .55 ? '#06080f' : R() < .6 ? '#16282a' : '#1c1428'; floorEllipse(g, cam, x, 0, z, r, rgba(c, .35 + R() * .3)); }
    for (let i = 0; i < 6; i++) { const x = (R() - .5) * 14, z = 2 + R() * 22, r = .8 + R() * 1.3; floorEllipse(g, cam, x, 0, z, r, rgba('#8a98cc', .35)); floorEllipse(g, cam, x + .2, 0, z - .1, r * .6, rgba('#c8d4ff', .3)); }
  }
  g.restore();
}
function drawCarpet(g, cam, st) {
  const L = LS[st], C = COURT, hw = C.carpetHW, z1 = C.stair.z0, zs = Math.max(C.nearZ, cam.z + .4);
  const y1 = pj(cam, 0, 0, z1)[1], ramp = vramp(g, y1, Math.max(y1 + 60, H), L.carpet);
  if (st !== 'ruin') {
    fill3(g, cam, [[-hw, 0, zs], [hw, 0, zs], [hw, 0, z1], [-hw, 0, z1]], ramp);
    for (const s of [-1, 1]) {
      fill3(g, cam, [[s * (hw - .26), 0, zs], [s * (hw - .08), 0, zs], [s * (hw - .08), 0, z1], [s * (hw - .26), 0, z1]], L.trim);
      seg3(g, cam, [s * (hw - .26), 0, zs], [s * (hw - .26), 0, z1], L.trimS, 1.4);
      seg3(g, cam, [s * (hw - .12), 0, zs], [s * (hw - .12), 0, z1], L.trimHi, 1);
    }
    return;
  }
  // the ruin: rotted to rags, patches with frayed edges and the floor showing between them
  const R = rng(4242);
  for (let z = C.nearZ; z < z1; z += .7 + R() * .9) {
    const za = z, zb = Math.min(z1, z + .5 + R() * 1.4), xa = -hw * (.2 + R() * .8), xb = hw * (.1 + R() * .9), skip = R() < .38, j1 = R() * .3, j2 = R() * .3, j3 = R() * .3, j4 = R() * .2;
    if (skip || zb < zs) continue;
    const z0 = Math.max(za, zs), pts = [[xa, 0, z0], [xb, 0, z0 + j1], [xb - j2, 0, zb], [xa + j3, 0, zb - j4]];
    fill3(g, cam, pts, ramp); fill3(g, cam, pts.map(([x, y, z2]) => [x * .96, y, z2]), rgba('#0a0d18', .25));
  }
}
function drawBalustrades(g, e, cam, st) {
  const B = LS[st].bal, C = COURT, x1 = C.sideX, h0 = .16, h1 = .94, h2 = 1.1, zs = Math.max(C.nearZ, cam.z + .6);
  const runs = [[[-x1, C.farZ], [x1, C.farZ]], [[-x1, zs], [-x1, C.farZ]], [[x1, zs], [x1, C.farZ]]];
  for (const [[xa, za], [xb, zb]] of runs) {
    const L2 = Math.hypot(xb - xa, zb - za), n = Math.floor(L2 / .34);
    solid(g, e, cam, [[xa, 0, za], [xb, 0, zb], [xb, h0, zb], [xa, h0, za]], B.s);
    for (let i = n - 1; i >= 0; i--) {
      const u = (i + .5) / n, X = xa + (xb - xa) * u, Z = za + (zb - za) * u; if (Z - cam.z < .6) continue;
      const [x, yb, k] = pj(cam, X, h0, Z), yt = pj(cam, X, h1, Z)[1], w = Math.max(1, .13 * k);
      if (x < -w || x > W + w) continue;
      const p = path([[x - w * .45, yt, 1], [x - w * .62, yt + (yb - yt) * .55], [x - w * .3, yb, 1], [x + w * .3, yb, 1], [x + w * .62, yt + (yb - yt) * .55], [x + w * .45, yt, 1]]);
      g.fillStyle = B.f; g.fill(p);
      if (w > 3) { g.save(); g.clip(p); g.fillStyle = B.s; g.fillRect(x + w * .12, yt, w, yb - yt); g.restore(); }
    }
    solid(g, e, cam, [[xa, h1, za], [xb, h1, zb], [xb, h2, zb], [xa, h2, za]], B.f);
    seg3(g, cam, [xa, h2, za], [xb, h2, zb], B.h, 1.2);
  }
}
function drawDais(S, cam, st, K, t, o) {
  const { g, e } = S, L = LS[st], C = COURT, s = C.stair, d = C.dais, zb = 39.2, cw = C.carpetHW, ruin = st === 'ruin';
  // the dais' front wall either side of the stairs, its top, its gilded cornice
  for (const sd of [-1, 1]) {
    const wall = [[sd * 4.3, 0, s.z1], [sd * d.hw, 0, s.z1], [sd * d.hw, d.y, s.z1], [sd * 4.3, d.y, s.z1]];
    const yb = pj(cam, 0, 0, s.z1)[1], yt = pj(cam, 0, d.y, s.z1)[1];
    solid(g, e, cam, wall, vramp(g, yt, yb, [[0, L.wall[1]], [1, L.wall[0]]]));
    fill3(g, cam, [[sd * 4.3, d.y - .22, s.z1 - .02], [sd * d.hw, d.y - .22, s.z1 - .02], [sd * d.hw, d.y, s.z1 - .02], [sd * 4.3, d.y, s.z1 - .02]], L.gold.f);
    seg3(g, cam, [sd * 4.3, d.y, s.z1 - .02], [sd * d.hw, d.y, s.z1 - .02], L.gold.h, 1.2);
  }
  if (cam.y > d.y) solid(g, e, cam, [[-d.hw, d.y, s.z1], [d.hw, d.y, s.z1], [d.hw, d.y, zb], [-d.hw, d.y, zb]], L.tread);
  // the carpet across the dais to the platform
  if (!ruin && cam.y > d.y) fill3(g, cam, [[-cw, d.y, s.z1], [cw, d.y, s.z1], [cw, d.y, C.plat.z], [-cw, d.y, C.plat.z]], cpt(L, 1));
  // the platform: two steps under the throne
  for (const [hw, z0, z1, y0, y1] of [[2.5, C.plat.z, 36.9, d.y, d.y + .3], [2.0, C.plat.z + .35, 36.5, d.y + .3, d.y + C.plat.y]]) {
    solid(g, e, cam, [[-hw, y0, z0], [hw, y0, z0], [hw, y1, z0], [-hw, y1, z0]], L.riser[0]);
    if (!ruin) fill3(g, cam, [[-cw * .8, y0, z0 - .01], [cw * .8, y0, z0 - .01], [cw * .8, y1, z0 - .01], [-cw * .8, y1, z0 - .01]], cpt(L, 2));
    if (cam.y > y1) fill3(g, cam, [[-hw, y1, z0], [hw, y1, z0], [hw, y1, z1], [-hw, y1, z1]], L.tread);
    seg3(g, cam, [-hw, y1, z0], [hw, y1, z0], L.gold.h, 1.4);
  }
  // the throne, haloed by the low sun in the day
  if (o.throne !== false) {
    const [bx, by, bk] = pj(cam, 0, C.sunburst.y, C.throneZ);
    if (st === 'day') {
      const gl = o.glare ?? 1;
      g.save(); g.globalCompositeOperation = 'screen'; airbrush(g, bx, by, 3.6 * bk, 4.2 * bk, '#fff0c8', .2 * gl); g.restore();
      e.save(); e.globalCompositeOperation = 'lighter'; airbrush(e, bx, by, 3.4 * bk, 3.8 * bk, '#ffc870', .28 * gl); e.restore();
    }
    putSprite(g, e, K.throne, cam, 0, d.y + C.plat.y, C.throneZ, { haze: hazeA(cam, st, C.throneZ) });
  }
  // the dais braziers
  for (const sd of [-1, 1]) brazierAt(S, cam, st, K, sd * C.daisBraz.x, d.y, C.daisBraz.z, t, sd, 5 + sd, o.fire);
}
const cpt = (L, i) => L.carpet[Math.min(i, L.carpet.length - 1)][1];
const hazeA = (cam, st, Z) => clamp((Z - cam.z) / LS[st].hazeL * .95, 0, .6);
function brazierAt(S, cam, st, K, X, Y, Z, t, side, seed, fire, sc = 1) {
  if (st === 'ruin' && ![1, 4, 6].includes(seed)) return;   // the ruin: most were carried off; three lie where they fell
  const r = putSprite(S.g, S.e, K.braz, cam, X, Y, Z, { flip: st === 'ruin' && side > 0, haze: hazeA(cam, st, Z), scale: sc });
  if (!r || st === 'ruin') return;
  const [x, y, k0] = pj(cam, X, Y + BRAZ_RIM * sc, Z), k = k0 * sc;
  if (fire) fire(S.g, S.e, x, y, k, t, seed, { X, Y, Z, kind: 'brazier' }); else brazierFlame(S.g, S.e, x, y, k, t, st === 'night', seed);
}
function drawStairs(S, cam, st, K, t, fire) {
  const { g, e } = S, L = LS[st], C = COURT, s = C.stair, n = s.n, dz = (s.z1 - s.z0) / n, dy = C.dais.y / n, hw = s.hw, cw = C.carpetHW, ruin = st === 'ruin';
  const R = rng(321);
  for (let i = n - 1; i >= 0; i--) {
    const z = s.z0 + i * dz, y0 = i * dy, y1 = y0 + dy, r1 = R(), r2 = R(), r3 = R();
    solid(g, e, cam, [[-hw, y0, z], [hw, y0, z], [hw, y1, z], [-hw, y1, z]], L.riser[0]);
    if (cam.y > y1) fill3(g, cam, [[-hw, y1, z], [hw, y1, z], [hw, y1, z + dz], [-hw, y1, z + dz]], L.tread);
    const ca = ruin ? (r1 < .45 ? 0 : .3 + r2 * .7) : 1;   // the runner: whole, or rags on the ruined steps
    if (ca > 0) {
      const xa = ruin ? -cw * ca : -cw, xb = ruin ? cw * (.2 + r3 * .8) : cw;
      fill3(g, cam, [[xa, y0, z - .01], [xb, y0, z - .01], [xb, y1, z - .01], [xa, y1, z - .01]], cpt(L, 2));
      if (cam.y > y1) fill3(g, cam, [[xa, y1 + .005, z], [xb, y1 + .005, z], [xb, y1 + .005, z + dz], [xa, y1 + .005, z + dz]], cpt(L, 1));
      if (!ruin) for (const sd of [-1, 1]) seg3(g, cam, [sd * (cw - .14), y1 + .01, z], [sd * (cw - .14), y1 + .01, z + dz], L.trim, 2);
    }
    seg3(g, cam, [-hw, y1, z], [hw, y1, z], L.nose, clamp(cam.F / (z - cam.z) * .03, .6, 3));
  }
  // the cheek walls and the newels at the foot (day: gilded suns on them; night: small fires; ruin: broken)
  for (const sd of [-1, 1]) {
    const xi = sd * hw, xo = sd * 4.3, zA = 26.8, yA = 1.15, yB = C.dais.y + .95;
    solid(g, e, cam, [[xi, 0, zA], [xi, 0, s.z1], [xi, yB, s.z1], [xi, yA, zA]], vramp(g, pj(cam, xi, yB, s.z1)[1], pj(cam, xi, 0, zA)[1], [[0, L.wall[1]], [1, L.wall[0]]]));
    solid(g, e, cam, [[xi, yA, zA], [xo, yA, zA], [xo, yB, s.z1], [xi, yB, s.z1]], L.tread);
    seg3(g, cam, [xi, yA, zA], [xi, yB, s.z1], L.nose, 1.4);
    const nh = ruin ? 1.25 : 1.8, n0 = 26.1;
    solid(g, e, cam, [[xi, 0, n0], [xo, 0, n0], [xo, nh, n0], [xi, nh, n0]], vramp(g, pj(cam, 0, nh, n0)[1], pj(cam, 0, 0, n0)[1], [[0, L.wall[1]], [1, L.wall[0]]]));
    solid(g, e, cam, [[xi, 0, n0], [xi, 0, zA], [xi, nh, zA], [xi, nh, n0]], L.wall[0]);
    if (cam.y > nh) fill3(g, cam, [[xi, nh, n0], [xo, nh, n0], [xo, nh, zA], [xi, nh, zA]], L.tread);
    fill3(g, cam, [[xi, nh - .14, n0 - .01], [xo, nh - .14, n0 - .01], [xo, nh, n0 - .01], [xi, nh, n0 - .01]], L.gold.f);
    if (n0 - cam.z < 1) continue;
    const [fx, fy, fk] = pj(cam, (xi + xo) / 2, nh, (n0 + zA) / 2);
    if (st === 'day') sunDevice(g, fx, fy - .36 * fk, .34 * fk, { f: L.gold.f, s: L.gold.s, h: L.gold.h, l: L.gold.d }, { lw: Math.max(.8, fk * .02) });
    else if (st === 'night') { if (fire) fire(g, e, fx, fy, fk * .55, t, 2 + sd, { X: (xi + xo) / 2, Y: nh, Z: (n0 + zA) / 2, kind: 'newel' }); else brazierFlame(g, e, fx, fy, fk * .55, t, true, 2 + sd); }
  }
}
function drawArchitrave(g, e, cam, st, segs) {
  const L = LS[st], C = COURT, [y0, y1] = C.arch, xi = C.colX - .84, xo = C.colX + .84;
  for (const [s, za, zb] of segs) {
    const X = s * xi, Xo = s * xo;
    solid(g, e, cam, [[X, y0, za], [X, y0, zb], [X, y1, zb], [X, y1, za]], L.arch[0]);
    fill3(g, cam, [[X, y0, za], [X, y0, zb], [X, y0 + .17, zb], [X, y0 + .17, za]], L.gold.f);
    fill3(g, cam, [[X, y0 + .17, za], [X, y0 + .17, zb], [X, y0 + .2, zb], [X, y0 + .2, za]], L.gold.s);
    seg3(g, cam, [X, y0 + .55, za], [X, y0 + .55, zb], L.arch[1], 1.2);
    seg3(g, cam, [X, y0 + .85, za], [X, y0 + .85, zb], L.arch[1], 1.2);
    fill3(g, cam, [[X, y1 - .16, za], [X, y1 - .16, zb], [X, y1, zb], [X, y1, za]], L.arch[2]);
    if (cam.y < y0) solid(g, e, cam, [[X, y0, za], [Xo, y0, za], [Xo, y0, zb], [X, y0, zb]], L.arch[1]);
    if (za - cam.z > .5) solid(g, e, cam, [[X, y0, za], [Xo, y0, za], [Xo, y1, za], [X, y1, za]], st === 'ruin' ? L.wallLo : L.arch[1]);
  }
}

// ———————————————— the court, composed ————————————————
// drawCourt(S, cam, o): the whole court for camera cam (a CAMS preset, lerpCam(...) or any { z, y, zoom, hy, x }).
// o: { state 'day' | 'night' | 'ruin' (default 'day'), t (cycles: braziers and banners on twos; default S.t),
//      rays 0..1 (day god rays, default 1), dust 0..1 (motes in the light / embers / ash, default 1),
//      throne: false (leave the throne out), figures(S, cam): draw courtiers / knights here (|X| <= 5.2): it is called
//      after the floor, the stairs, the dais and the throne, before the colonnades, braziers and banners (far → near);
//      depth: [[Z, fn], ...] drawn in depth order among the colonnades, banners and aisle braziers (figures a far pillar
//      or brazier must not paint over); fire(g, e, x, y, k, t, seed, { X, Y, Z, kind 'brazier' | 'newel' }): paints the
//      flames in place of brazierFlame (k = px per metre, (x, y) = the coals); pools: false leaves out the night's warm
//      floor pools (the caller lights its own); bannerHaze 0..1: at least this much of the state's haze over the
//      banners (a court lit lower than the state's own fires); aisleBraz: { z: [...] (only the aisle braziers at these
//      Z of COURT.aisleBraz.z), s (their size, default 1) } }.
// Returns { cam, seat: throneSeat(cam), sun: [x, y] (day) | moon: [x, y] (ruin) }.
export function drawCourt(S, cam, o = {}) {
  const st = o.state ?? 'day', K = kit(st), C = COURT, { g, e } = S, t = o.t ?? S.t ?? 0, ruin = st === 'ruin';
  cam = courtCam(cam);
  const glare = clamp(1.25 * SKP.F / cam.F, .45, 1) * (o.glare ?? 1);
  drawSky(g, e, K, cam, st, glare);
  drawFloor(g, e, cam, st);
  if (st === 'day' && K.refl) for (const z of C.colZ) for (const s of [-1, 1]) putSprite(g, null, K.refl, cam, s * C.colX, 0, z, { flip: s > 0, alpha: LS.day.refl });
  if (st === 'night' && o.pools !== false) {   // warm pools of firelight on the floor around the braziers
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const z of C.aisleBraz.z) for (const s of [-1, 1]) floorEllipse(g, cam, s * C.aisleBraz.x, 0, z, 4.2, (c, r) => { const gr = c.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, rgba('#ff8a3a', .42)); gr.addColorStop(.4, rgba('#c8501e', .16)); gr.addColorStop(1, rgba('#801e10', 0)); return gr; });
    g.restore();
  }
  drawCarpet(g, cam, st);
  drawBalustrades(g, e, cam, st);
  drawDais(S, cam, st, K, t, o);
  drawStairs(S, cam, st, K, t, o.fire);
  if (ruin) for (const [x, y, z, cr, v] of TUFTS) if (y > 0) putSprite(g, null, K.tufts[v][cr], cam, x, y, z, { haze: hazeA(cam, st, z) * .8 });
  if (o.figures) o.figures(S, cam);
  // the colonnades, the banners and the aisle braziers, far → near
  const items = [];
  C.colZ.forEach((z, i) => { for (const s of [-1, 1]) {
    const spr = ruin ? (s < 0 ? K.colL[i] : K.colR[i]) : K.col;
    items.push([z, () => putSprite(g, e, spr, cam, s * C.colX, 0, z, { flip: s > 0 && !ruin, haze: hazeA(cam, st, z) })]);
  } });
  C.banners.z.forEach((z, i) => { for (const s of [-1, 1]) {
    if (ruin && !RUIN.rags.some(([rs, rz]) => rs === s && rz === z)) continue;
    items.push([z, () => putSprite(g, e, K.banners[(f12(t) + i * 2 + (s > 0 ? 3 : 0)) % 6], cam, s * C.colX, C.banners.top, z, { flip: s > 0, haze: Math.max(hazeA(cam, st, z), o.bannerHaze ?? 0) })]);
  } });
  const AB = o.aisleBraz ?? {};   // a tableau may leave the near aisle braziers out or draw them smaller (T06)
  C.aisleBraz.z.forEach((z, i) => { if (AB.z && !AB.z.includes(z)) return; for (const s of [-1, 1]) items.push([z, () => brazierAt(S, cam, st, K, s * C.aisleBraz.x, 0, z, t, s, i * 2 + (s > 0 ? 1 : 0), o.fire, AB.s ?? 1)]); });
  if (o.depth) for (const it of o.depth) items.push(it);
  if (ruin) {
    RUIN.drums.forEach(([x, y, z], i) => items.push([z, () => putSprite(g, e, K.drums[i], cam, x, y, z, { haze: hazeA(cam, st, z) })]));
    for (const [x, y, z, cr, v] of TUFTS) if (y === 0) items.push([z - .01, () => putSprite(g, null, K.tufts[v][cr], cam, x, y, z, { haze: hazeA(cam, st, z) * .8 })]);
  }
  items.sort((a, b) => b[0] - a[0]).forEach(([, fn]) => fn());
  drawArchitrave(g, e, cam, st, ruin ? RUIN.arch : [[-1, -.84, 36.84], [1, -.84, 36.84]]);
  // the air
  const dust = o.dust ?? 1, out = { cam, seat: throneSeat(cam) };
  if (st === 'day') {
    const [sx, sy] = dirPx(cam, SUN_DIR); out.sun = [sx, sy];
    if ((o.rays ?? 1) > 0) godRays(g, e, sx, sy, { n: 11, spread: 2.5, dir: Math.PI / 2, len: 1700, w0: 24, w1: 130, col: '#fff0c4', a: .09 * (o.rays ?? 1) * glare, ea: .2, t, seed: 4 });
    if (dust > 0) particles(g, e, 'dust', { n: 70, seed: 12, t, vx: 5, vy: -3, box: [120, 60, 1800, 940], size: [3, 7], col: '#fff2cc', a: .65 * dust, glow: true, sway: 14 });
  } else if (st === 'night') {
    if (dust > 0) particles(g, e, 'ember', { n: 36, seed: 13, t, vx: 4, vy: -38, box: [80, 120, 1840, 980], size: [2, 5], col: '#ffc070', col2: '#ff6a20', a: .8 * dust });
  } else {
    out.moon = dirPx(cam, MOON_DIR);
    if (dust > 0) particles(g, e, 'dust', { n: 60, seed: 14, t, vx: -4, vy: 5, box: [80, 40, 1840, 960], size: [2, 6], col: '#c8d4ff', a: .5 * dust, glow: true, sway: 10 });
  }
  return out;
}
