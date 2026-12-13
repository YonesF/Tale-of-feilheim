// The palace orchard of Aurelheim in late-morning backlight (T05 The Oath; builder "order"). Blossom trees frame the
// top corners, the sun stands high in the gap between them, behind the two figures, and lights the canopies' edges
// from behind; a clipped hedge closes the lawn (a dark ground for the gauntlet and the blossom to read against), over
// it a white garden pavilion and far blossom in the haze. Long shadows run from the trunks toward the viewer.
//
// Coordinates: screen px at push 0 (no push). Every layer is a plate pair (colour + emissive) painted once through
// asset(); per frame a layer is only zoomed about the push centre ORCH.C by 1 + (zoom − 1)·LZ[layer] (multiplane push).
import { W, H, TAU, canvas, cel, path, ribbon, rgba, mix, rng, airbrush, vgrad } from '../cel.js';
import { asset } from '../assets.js';

export const ORCH = { sun: [884, 214], hedge: [552, 640], C: [880, 680] };   // C: the push centre, between the hands
export const LZ = { sky: .14, far: .3, trees: .58, lawn: .8, fig: 1, near: 1.32 };
const BL = { dark: '#b5809f', mid: '#eeb3c7', lit: '#ffe3ea', hot: '#fff8f2', line: '#8a4a6a', speck: '#fff2f6' };
const BARK = { f: '#6c4b57', s: '#45303c', l: '#2e1c26', rim: '#ffd890' };

function plate(w, h, x0 = 0, y0 = 0, emissive = true) {
  const [c, g] = canvas(w, h); g.translate(-x0, -y0);
  let ec = null, e = null;
  if (emissive) { [ec, e] = canvas(w, h); e.translate(-x0, -y0); }
  return { c, g, ec, e, x0, y0, w, h };
}
// the plate's silhouette in black, built once: drawn source-over on the glow it blocks the light behind the plate and
// keeps the glow canvas opaque (a destination-out hole would be uploaded un-premultiplied: faint glow in it at full strength)
export function occOf(P) {
  if (!P.occ) { const [oc, og] = canvas(P.w, P.h); og.drawImage(P.c, 0, 0); og.globalCompositeOperation = 'source-in'; og.fillStyle = '#000'; og.fillRect(0, 0, P.w, P.h); P.occ = oc; }
  return P.occ;
}
// draw a plate zoomed by z about C (its opaque pixels cut the glow behind it, then its own emissive is added)
export function drawPlateZ(S, P, z, C = ORCH.C, occlude = true, a = 1) {
  const tf = x => { x.translate(C[0], C[1]); x.scale(z, z); x.translate(-C[0], -C[1]); };
  S.g.save(); tf(S.g); S.g.globalAlpha = a; S.g.drawImage(P.c, P.x0, P.y0); S.g.restore();
  S.e.save(); tf(S.e); S.e.globalAlpha = a;
  if (occlude) S.e.drawImage(occOf(P), P.x0, P.y0);
  if (P.ec) { S.e.globalCompositeOperation = 'lighter'; S.e.drawImage(P.ec, P.x0, P.y0); }
  S.e.restore();
}
const toSun = (x, y) => { const dx = ORCH.sun[0] - x, dy = ORCH.sun[1] - y, l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
// a scalloped round mass (blossom puffs, hedges, far trees)
function scallop(x, y, r, R, n = 9, sy = 1) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i + R() * .3) / n * TAU, a2 = a + TAU / n * .5;
    pts.push([x + Math.cos(a) * r * (.95 + R() * .12), y + Math.sin(a) * r * (.95 + R() * .12) * sy]);
    pts.push([x + Math.cos(a2) * r * (.8 + R() * .06), y + Math.sin(a2) * r * (.8 + R() * .06) * sy, 1]);
  }
  return path(pts);
}

// ——— 1. the sky: warm and bright around the high sun, cooler blue toward the zenith ———
export function skyPlate() {
  return asset('orch:sky', () => {
    const P = plate(W, H), { g, e } = P, [sx, sy] = ORCH.sun;
    vgrad(g, 0, 0, W, H, [[0, '#8dbde8'], [.22, '#b9d6ec'], [.45, '#f4e8d2'], [.6, '#fff1d6'], [1, '#fbe2bc']]);
    airbrush(g, sx, sy, 1100, 820, '#fff3da', .55);
    airbrush(g, sx, sy, 640, 520, '#ffe4a4', .32);
    airbrush(g, sx, sy, 380, 340, '#fffaf0', .8);
    airbrush(g, sx, sy, 120, 120, '#ffffff', 1, .4);
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(sx, sy, 50, 0, TAU); g.fill();
    airbrush(e, sx, sy, 92, 92, '#fff6dc', .85, .45);
    airbrush(e, sx, sy, 300, 260, '#ffd79a', .16);
    // thin warm clouds low in the sky
    for (const [x, y, w, h, a] of [[260, 470, 520, 26, .5], [1380, 440, 640, 30, .45], [1650, 330, 380, 20, .35], [520, 360, 300, 16, .35]]) {
      airbrush(g, x, y, w, h, '#fffaf0', a);
      airbrush(g, x + 30, y + 8, w * .8, h * .6, '#f2d6c8', a * .5);
    }
    return P;
  });
}

// ——— 2. far: a white garden pavilion and far blossom in the haze, above the hedge line ———
export function farPlate() {
  return asset('orch:far', () => {
    const P = plate(W, H), { g, e } = P, R = rng(5150);
    // far blossom and green treetops, soft
    g.save(); g.filter = 'blur(3px)';
    for (let i = 0; i < 26; i++) {
      const x = -60 + i * 80 + R() * 40, y = 500 + R() * 50, r = 50 + R() * 60, pink = R() < .62;
      g.fillStyle = pink ? mix('#f0c6d4', '#f6e6e4', R() * .5) : mix('#b9c79a', '#dfe2c6', R() * .5);
      g.fill(scallop(x, y, r, R, 8, .7));
    }
    g.restore();
    // the pavilion (a round tholos): steps, eight columns, an entablature, a gilded dome and finial
    const px = 0, py = 0, s = 1;
    g.save(); g.translate(1520, 557); g.scale(.62, .62);
    const ivory = { f: '#ece2e6', s: '#c4b6cc', l: '#9a8aa8' }, gold = { f: '#efcf86', s: '#c79a5a', l: '#8a6a48' };
    cel(g, [[px - 150, py, 1], [px + 150, py, 1], [px + 136, py - 16, 1], [px - 136, py - 16, 1]], { f: ivory.f, s: ivory.s, so: [-10, 0], l: ivory.l, lw: 1.4 });
    for (let i = 0; i < 6; i++) {
      const u = -1 + i * .4, x = px + u * 112 * s, w = 9 * (1 - Math.abs(u) * .25);
      cel(g, [[x - w, py - 16, 1], [x + w, py - 16, 1], [x + w, py - 132, 1], [x - w, py - 132, 1]], { f: ivory.f, s: ivory.s, so: [-w * .9, 0], l: ivory.l, lw: 1.2 });
    }
    cel(g, [[px - 132, py - 132, 1], [px + 132, py - 132, 1], [px + 128, py - 156, 1], [px - 128, py - 156, 1]], { f: ivory.f, s: ivory.s, so: [0, 6], l: ivory.l, lw: 1.3 });
    cel(g, [[px - 120, py - 156], [px - 96, py - 214], [px - 40, py - 246], [px, py - 252], [px + 40, py - 246], [px + 96, py - 214], [px + 120, py - 156]], { f: gold.f, s: gold.s, so: [-14, 6], h: '#fff4cc', ho: [6, -4], l: gold.l, lw: 1.5 });
    cel(g, [[px - 3, py - 252, 1], [px + 3, py - 252, 1], [px + 2, py - 290, 1], [px - 2, py - 290, 1]], { f: gold.f, s: gold.s, l: gold.l, lw: 1.1 });
    g.fillStyle = gold.f; g.beginPath(); g.arc(px, py - 294, 7, 0, TAU); g.fill();
    g.restore();
    airbrush(e, 1520 + 37, 557 - 136, 44, 26, '#ffe6b0', .14);
    // the haze over everything far: lighter and warmer toward the sun
    g.save(); g.globalCompositeOperation = 'source-atop';
    vgrad(g, 0, 300, W, 300, [[0, rgba('#fff1dc', .55)], [1, rgba('#fbe8d6', .35)]]);
    g.restore();
    return P;
  });
}

// ——— 3. the orchard: the hedge, the lawn with petals and long shadows toward us, three blossom trees ———
function trunk(g, spine, w0, w1) {
  const pts = ribbon(spine, u => w0 + (w1 - w0) * u), mid = spine[Math.floor(spine.length / 2)], d = toSun(mid[0], mid[1]);
  const TP = cel(g, pts, { f: BARK.f, s: BARK.s, so: [d[0] * 10, d[1] * 10], rim: { c: BARK.rim, d: [-d[0] * 4, -d[1] * 4] }, l: BARK.l, lw: 2 });
  g.save(); g.clip(TP); g.strokeStyle = rgba(BARK.l, .55); g.lineCap = 'round';
  for (let k = 0; k < 5; k++) { const off = (k / 4 - .5) * w0 * .7; g.lineWidth = 1.4 + (k % 2); g.beginPath(); spine.forEach((p, i) => { const u = i / (spine.length - 1), o2 = off * (1 - u * .6) + Math.sin(i * 1.7 + k) * 3; g[i ? 'lineTo' : 'moveTo'](p[0] + o2, p[1]); }); g.stroke(); }
  g.restore();
}
function canopy(g, e, puffs, seed) {
  const R = rng(seed), sh = puffs.map(([x, y, r]) => ({ x, y, r, d: toSun(x, y), p: scallop(x, y, r, R, 10) }));
  g.fillStyle = BL.dark; for (const s of sh) g.fill(s.p);
  for (const s of sh) {
    g.save(); g.clip(s.p);
    g.fillStyle = BL.lit; g.fill(s.p);
    g.translate(-s.d[0] * s.r * .14, -s.d[1] * s.r * .14); g.fillStyle = BL.mid; g.fill(s.p);
    g.translate(-s.d[0] * s.r * .3, -s.d[1] * s.r * .3); g.fillStyle = BL.dark; g.fill(s.p);
    g.restore();
    g.strokeStyle = rgba(BL.line, .55); g.lineWidth = 1.6; g.stroke(s.p);
  }
  // single blossoms speckling the masses, brighter toward the sun
  for (const s of sh) {
    for (let i = 0; i < s.r * .5; i++) {
      const a = R() * TAU, rr = Math.sqrt(R()) * s.r * .92, x = s.x + Math.cos(a) * rr, y = s.y + Math.sin(a) * rr;
      const lit = (Math.cos(a) * s.d[0] + Math.sin(a) * s.d[1]) * rr / s.r;
      g.fillStyle = lit > .35 ? BL.hot : lit > -.1 ? BL.speck : mix(BL.mid, BL.dark, .3);
      g.beginPath(); g.arc(x, y, 2 + R() * 2.6, 0, TAU); g.fill();
    }
    const near = 1 / (1 + Math.hypot(s.x - ORCH.sun[0], s.y - ORCH.sun[1]) / 380);
    airbrush(e, s.x + s.d[0] * s.r * .75, s.y + s.d[1] * s.r * .75, s.r * .55, s.r * .55, '#ffd6dc', .2 * near);
  }
}
export function orchardPlate() {
  return asset('orch:trees', () => {
    const P = plate(W, H), { g, e } = P, R = rng(6262), [h0, h1] = ORCH.hedge, [sx] = ORCH.sun;
    // the lawn: bright and hazy far off, golden-green where the backlight grazes it, deeper toward us
    vgrad(g, 0, h1 - 10, W, H - h1 + 10, [[0, '#d6dd96'], [.25, '#b9cf7c'], [.6, '#94b866'], [1, '#76a05c']]);
    airbrush(g, sx, h1 + 40, 900, 150, '#ffe9a0', .5);
    // long shadows of the trunks toward the viewer
    for (const [bx, by, w] of [[150, 770, 70], [1760, 750, 64], [520, 655, 30]]) {
      const dx = (bx - sx) * .55;
      g.fillStyle = rgba('#5f7398', .3);
      g.beginPath(); g.moveTo(bx - w * .4, by); g.lineTo(bx + w * .4, by); g.lineTo(bx + dx + w * 1.4, H + 10); g.lineTo(bx + dx - w * 1.2, H + 10); g.closePath(); g.fill();
    }
    // grass strokes, small white flowers, fallen petals
    for (let i = 0; i < 900; i++) {
      const y = h1 + Math.pow(R(), .7) * (H - h1), x = R() * W, k = (y - h1) / (H - h1), l = 4 + k * 16;
      g.strokeStyle = R() < .3 ? rgba('#e8eca0', .7) : rgba(mix('#6f9a52', '#4f7a48', R()), .55); g.lineWidth = .8 + k * 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .4) * l * .5, y - l); g.stroke();
    }
    for (let i = 0; i < 260; i++) {
      const y = h1 + 8 + Math.pow(R(), .8) * (H - h1 - 8), x = R() * W, k = (y - h1) / (H - h1), r = 1.5 + k * 5.5;
      g.fillStyle = R() < .7 ? mix('#ffd6e2', '#f4a8c0', R()) : '#fffaf0';
      g.beginPath(); g.ellipse(x, y, r, r * .55, R() * 3, 0, TAU); g.fill();
    }
    // the near lawn in the shade of the great trees' canopies (the sun is ahead of us): a cool band over the bottom
    // third, its edge scalloped by the leaves, a few sun flecks let through; deeper still toward the lens
    const edge = [];
    for (let x = -20; x <= W + 40; x += 40) edge.push([x, 724 + Math.sin(x * .013 + 1.1) * 16 + Math.sin(x * .041) * 7 + (R() - .5) * 8]);
    g.fillStyle = rgba('#45568c', .3); g.beginPath(); g.moveTo(-20, H + 10); edge.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(W + 40, H + 10); g.closePath(); g.fill();
    vgrad(g, 0, 860, W, H - 860, [[0, rgba('#3c4a80', 0)], [1, rgba('#3c4a80', .2)]]);
    for (let i = 0; i < 14; i++) { const x = R() * W, y = 760 + R() * 280; g.fillStyle = rgba('#e8eaa0', .22); g.beginPath(); g.ellipse(x, y, 16 + R() * 26, 4 + R() * 5, 0, 0, TAU); g.fill(); }
    // the hedge: a clipped green wall, dark on our side, its top lit from behind
    const top = [];
    for (let x = -20; x <= W + 20; x += 30) top.push([x, h0 + Math.sin(x * .021) * 5 + (R() - .5) * 6]);
    g.fillStyle = '#4c6a58'; g.beginPath(); g.moveTo(-20, h1); top.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(W + 20, h1); g.closePath(); g.fill();
    for (let i = 0; i < 160; i++) { const x = R() * W, y = h0 + 10 + R() * (h1 - h0 - 14); g.fillStyle = rgba(R() < .5 ? '#3f5a50' : '#5d7c62', .8); g.fill(scallop(x, y, 8 + R() * 10, R, 6)); }
    g.strokeStyle = '#e4eca2'; g.lineWidth = 3.2; g.beginPath(); top.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1] + 1.5)); g.stroke();
    g.strokeStyle = rgba('#fff6c8', .8); g.lineWidth = 1.2; g.beginPath(); top.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke();
    e.strokeStyle = rgba('#fff0b0', .14); e.lineWidth = 5; e.beginPath(); top.forEach((p, i) => e[i ? 'lineTo' : 'moveTo'](p[0], p[1])); e.stroke();
    vgrad(g, 0, h1 - 6, W, 22, [[0, rgba('#2e4038', .0)], [.5, rgba('#2e4038', .28)], [1, rgba('#2e4038', 0)]]);
    // the trees: a small one far left behind the captain, the two great ones framing the corners
    trunk(g, [[520, 656], [528, 610], [540, 560], [548, 520]], 22, 12);
    canopy(g, e, [[470, 500, 70], [560, 480, 76], [630, 520, 56], [520, 540, 50]], 71);
    trunk(g, [[140, 775], [150, 640], [180, 500], [230, 380], [300, 280], [380, 190]], 78, 26);
    trunk(g, [[226, 400], [180, 300], [120, 220], [60, 170]], 30, 14);
    trunk(g, [[300, 290], [400, 250], [480, 200], [560, 150]], 26, 12);
    canopy(g, e, [[-40, 300, 150], [60, 160, 170], [190, 60, 170], [330, 140, 140], [440, 60, 150], [560, 120, 120], [640, 40, 110], [250, 250, 110], [-20, 440, 110], [120, 380, 90], [420, 200, 80], [700, -20, 110]], 72);
    trunk(g, [[1770, 755], [1756, 620], [1730, 480], [1690, 360], [1640, 260], [1560, 180]], 74, 24);
    trunk(g, [[1712, 430], [1800, 330], [1880, 260]], 28, 12);
    trunk(g, [[1650, 280], [1520, 240], [1420, 190]], 24, 11);
    canopy(g, e, [[1960, 300, 160], [1860, 160, 170], [1730, 60, 170], [1600, 140, 140], [1480, 70, 140], [1370, 140, 110], [1280, 60, 100], [1700, 250, 110], [1940, 450, 110], [1820, 380, 90], [1510, 210, 80], [1200, -10, 100]], 73);
    return P;
  });
}

// ——— 4. near: a bough across the top-right corner, dark against the light, its blossoms glowing (sways as a whole) ———
function flower(g, x, y, r, a0, col) {
  g.fillStyle = col.f; g.beginPath();
  for (let i = 0; i < 5; i++) { const a = a0 + i * TAU / 5; g.ellipse(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, r * .55, r * .4, a, 0, TAU); }
  g.fill();
  g.fillStyle = col.s; g.beginPath(); g.arc(x + r * .12, y + r * .14, r * .34, 0, TAU); g.fill();
  g.fillStyle = '#ffd860'; g.beginPath(); g.arc(x, y, r * .16, 0, TAU); g.fill();
}
export const BOUGH = { anchor: [1990, -40] };
export function boughPlate() {
  return asset('orch:bough', () => {
    const P = plate(W, 640), { g, e } = P, R = rng(8383);
    const sp = [[1990, -40], [1880, 40], [1760, 92], [1640, 120], [1520, 128], [1430, 116]];
    g.save();
    const pts = ribbon(sp, u => 34 - 26 * u);
    cel(g, pts, { f: '#4d3242', s: '#33202c', so: [6, 8], rim: { c: '#ffe0a0', d: [4, 3] }, l: '#23131c', lw: 2.4 });
    for (const [i, a, L] of [[1, 1.9, 90], [2, 2.3, 80], [3, 1.4, 70], [4, 2.0, 60]]) {
      const b = sp[i], tw = [b, [b[0] + Math.cos(a) * L * .5, b[1] + Math.sin(a) * L * .5], [b[0] + Math.cos(a) * L, b[1] + Math.sin(a) * L]];
      cel(g, ribbon(tw, u => 11 - 8 * u), { f: '#4d3242', s: '#33202c', rim: { c: '#ffe0a0', d: [3, 2] }, l: '#23131c', lw: 1.8 });
    }
    // clusters of blossom along it: backlit (darker pink faces, glowing edges toward the sun on the left)
    const cols = [{ f: '#f2b6c8', s: '#c7809e' }, { f: '#f8cad6', s: '#d6909f' }, { f: '#e9a7bc', s: '#b77892' }];
    for (let i = 0; i < 46; i++) {
      const k = R(), seg = Math.min(sp.length - 2, Math.floor(k * (sp.length - 1))), u = k * (sp.length - 1) - seg;
      const bx = sp[seg][0] + (sp[seg + 1][0] - sp[seg][0]) * u + (R() - .5) * 90, by = sp[seg][1] + (sp[seg + 1][1] - sp[seg][1]) * u + (R() - .2) * 80;
      const r = 13 + R() * 11;
      flower(g, bx, by, r, R() * TAU, cols[i % 3]);
      g.fillStyle = rgba('#fff4f0', .85); g.beginPath(); g.arc(bx - r * .45, by - r * .35, r * .3, 0, TAU); g.fill();
      airbrush(e, bx - r * .3, by - r * .3, r * 1.4, r * 1.4, '#ffd8e0', .14);
    }
    g.restore();
    return P;
  });
}
export function drawBough(S, z, rot) {
  const P = boughPlate(), C = ORCH.C, [ax, ay] = BOUGH.anchor;
  for (const x of [S.g, S.e]) {
    x.save(); x.translate(C[0], C[1]); x.scale(z, z); x.translate(-C[0], -C[1]);
    x.translate(ax, ay); x.rotate(rot); x.translate(-ax, -ay);
  }
  S.g.drawImage(P.c, 0, 0);
  S.e.drawImage(occOf(P), 0, 0); S.e.globalCompositeOperation = 'lighter'; S.e.drawImage(P.ec, 0, 0);
  S.g.restore(); S.e.restore();
}
