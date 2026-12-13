// The palace courtyard of Aurelheim in morning light (T04 The Royal Order; builder "order"). A paved parade court: on
// its far side a one-storey ivory arcade (round arches on slender columns, gilded sun medallions in the spandrels, a
// cornice and a balustraded roof terrace) from which sky-blue banners hang; beyond it the palace's domes and towers
// (aurelheim.palace, the same design as every other shot) against a blue morning sky with soft clouds; a round fountain
// to the right. The sun stands off-frame to the upper right (the gate's sun, T03): light from the right, shadows to the left.
//
// World: metres. X right, Y up (0 = the paving), Z away from the camera. The camera trucks along X (cx), its eye CY.h
// above the paving, looking along +Z and level; CY.f = focal length in px; CY.hy = the horizon's screen row.
// project(cx, X, Y, Z) → [x, y, ppm] (screen px; ppm = px per metre at that depth). Plates are painted once at cx = 0
// (colour + emissive) and per frame only slid by −f·cx/Z (their own depth); the paving is sheared (its slide grows
// with depth row by row: x' = x − (cx / h)·(y − hy)).
import { W, H, TAU, canvas, cel, path, line, rgba, mix, rng, airbrush, vgrad } from '../cel.js';
import { asset } from '../assets.js';
import { palace, KEY } from './aurelheim.js';
import { sunDevice } from './props.js';

export const CY = { f: 1100, h: 1.3, hy: 470, wallZ: 24, palZ: 110, fount: [8.9, 15.5], poleZ: 1.5 };
export const project = (cx, X, Y, Z) => [W / 2 + CY.f * (X - cx) / Z, CY.hy + CY.f * (CY.h - Y) / Z, CY.f / Z];
export const slideAt = (cx, Z) => -CY.f * cx / Z;
const K = () => KEY.morning;

// ——— plates: a colour canvas (+ emissive) whose context is pre-translated to screen coordinates at cx = 0 ———
function plate(w, h, x0, y0, emissive = true) {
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
// draw a plate slid by dx: its opaque pixels cut the glow behind it, then its own emissive is added
export function drawPlate(S, P, dx = 0, dy = 0, occlude = true) {
  const x = P.x0 + dx, y = P.y0 + dy;
  S.g.drawImage(P.c, x, y);
  S.e.save();
  if (occlude) S.e.drawImage(occOf(P), x, y);
  if (P.ec) { S.e.globalCompositeOperation = 'lighter'; S.e.drawImage(P.ec, x, y); }
  S.e.restore();
}
function fillPts(g, pts, col) { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fill(); }

// ——— 1. the sky (fixed): the morning gradient, the sun's light flooding the upper right ———
export function skyPlate() {
  return asset('cy:sky', () => {
    const P = plate(W, H, 0, 0), { g, e } = P, k = K();
    vgrad(g, 0, 0, W, 600, [[0, '#2a56a8'], [.3, '#4a7fc8'], [.62, '#8cb6e4'], [.85, '#d4e4f0'], [1, '#fbf0d8']]);
    g.fillStyle = '#fbf0d8'; g.fillRect(0, 600, W, H - 600);
    airbrush(g, 2040, -90, 1000, 700, '#fff6e2', .5);
    airbrush(g, 1990, -50, 420, 330, '#ffffff', .55);
    airbrush(e, 1990, -50, 560, 420, '#ffe6b0', .32);
    vgrad(g, 0, 300, W, 260, [[0, rgba(k.haze, 0)], [1, rgba(k.haze, .5)]]);
    return P;
  });
}
// soft cumulus: lumps with a flat base, a cool shaded underside and a sunlit crown toward the right
function cloud(g, e, x, y, w, h, R) {
  const pad = 40, [c, cg] = canvas(Math.ceil(w + pad * 2), Math.ceil(h * 1.6 + pad * 2));
  cg.translate(pad, pad + h * 1.3);
  const n = 5 + Math.floor(R() * 3), L = [];
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, r = h * (.32 + .5 * Math.sin(Math.PI * u)) * (.8 + R() * .4); L.push([u * w, -r * .7, r]); }
  cg.fillStyle = '#c3cce6'; for (const [lx, ly, r] of L) { cg.beginPath(); cg.arc(lx, ly, r, 0, TAU); cg.fill(); }
  cg.fillStyle = '#e8edf8'; for (const [lx, ly, r] of L) { cg.beginPath(); cg.arc(lx + r * .1, ly - r * .16, r * .9, 0, TAU); cg.fill(); }
  cg.fillStyle = '#ffffff'; for (const [lx, ly, r] of L) { cg.beginPath(); cg.arc(lx + r * .22, ly - r * .3, r * .7, 0, TAU); cg.fill(); }
  cg.globalCompositeOperation = 'destination-out'; cg.fillRect(-pad, 0, w + pad * 2, pad + 10); cg.globalCompositeOperation = 'source-over';
  g.save(); g.filter = 'blur(2px)'; g.drawImage(c, x - pad, y - pad - h * 1.3); g.restore();
  e.save(); e.globalAlpha = .18; e.filter = 'blur(5px)'; e.drawImage(c, x - pad, y - pad - h * 1.3); e.restore();
}
export function cloudPlate() {
  return asset('cy:clouds', () => {
    const P = plate(W + 900, 420, -450, 0), { g, e } = P, R = rng(4411);
    for (const [x, y, w, h] of [[-380, 150, 420, 70], [120, 96, 360, 64], [560, 190, 300, 52], [880, 70, 420, 76], [1330, 170, 360, 60], [1720, 110, 420, 70], [2100, 200, 300, 50]])
      cloud(g, e, x, y, w, h, R);
    return P;
  });
}

// ——— 2. the palace beyond the arcade (Z ≈ 110: it hardly slides) ———
export const PAL_AT = [1210, 446, .74];
export function palacePlate() {
  return asset('cy:palace', () => {
    const P = plate(W + 240, H, -120, 0), { g, e } = P, [x, y, s] = PAL_AT;
    palace(g, e, x, y, s, K(), { win: 'dark', seed: 91 });
    g.save(); g.globalCompositeOperation = 'source-atop'; vgrad(g, -120, 0, W + 240, 460, [[0, rgba('#e4ecf8', .16)], [1, rgba('#e4ecf8', .46)]]); g.restore();
    return P;
  });
}

// ——— 3. the arcade on the far side of the court (Z = CY.wallZ) ———
export const ARC = { bay: 3.2, col: .42, spring: 3.3, top: 5.3, cornice: 5.62, rail: 6.5, x0: -27, x1: 27 };
export const BANNERS = [-9.6, -3.2, 3.2, 9.6, 16].map(X => ({ X, Y: ARC.rail + .05, w: 2.0, h: 4.4 }));   // hung from the balustrade
export function arcadePlate() {
  return asset('cy:arcade', () => {
    const k = K(), Z = CY.wallZ, P = plate(W + 240, 620, -120, 0), { g, e } = P;
    const pr = (X, Y) => project(0, X, Y, Z), ppm = CY.f / Z, C = k.wall, G = k.gold;
    const [xa, yb] = pr(ARC.x0, 0), [xb] = pr(ARC.x1, 0);
    const yS = pr(0, ARC.spring)[1], yT = pr(0, ARC.top)[1], yC = pr(0, ARC.cornice)[1], yR = pr(0, ARC.rail)[1];
    // the gallery's depth seen through the arches: a cool shaded back wall, warm patches where the sun gets in
    g.fillStyle = '#9b93b9'; g.fillRect(xa, yT, xb - xa, yb - yT);
    vgrad(g, xa, yS, xb - xa, yb - yS, [[0, rgba('#7d7aa6', .0)], [1, rgba('#7d7aa6', .45)]]);
    const bays = [];
    for (let X = ARC.x0 + ARC.bay / 2; X < ARC.x1; X += ARC.bay) bays.push(X);
    const r = (ARC.bay - ARC.col) / 2 * ppm;
    for (const X of bays) {   // the sunlit patch on the back wall, an arch shape thrown to the left
      const cx = pr(X, 0)[0], dx = -.95 * ppm;
      g.fillStyle = '#eed9c4'; g.beginPath(); g.moveTo(cx - r + dx + 8, yb - 6); g.lineTo(cx - r + dx + 8, yS + 10); g.arc(cx + dx + 8, yS + 10, r - 8, Math.PI, 0); g.lineTo(cx + r + dx, yb - 6); g.closePath(); g.fill();
      g.fillStyle = '#d8c2b2'; g.fillRect(cx - r + dx + 8, yb - 14, 2 * r - 8, 8);
    }
    // the facade: wall with the arch openings cut out (evenodd), spandrels lit from the right
    const F = new Path2D(); F.rect(xa, yC, xb - xa, yb - yC);
    for (const X of bays) { const cx = pr(X, 0)[0]; F.moveTo(cx - r, yb); F.lineTo(cx - r, yS); F.arc(cx, yS, r, Math.PI, 0); F.lineTo(cx + r, yb); F.closePath(); }
    g.fillStyle = C.half; g.fill(F, 'evenodd');
    g.save(); g.clip(F, 'evenodd');
    for (const X of bays) {   // the arches' soffits: a lit inner band on the left jamb, a shaded one on the right
      const cx = pr(X, 0)[0];
      g.fillStyle = C.lit; g.beginPath(); g.arc(cx, yS, r + 7, Math.PI, Math.PI * 1.5); g.lineTo(cx, yS - r); g.arc(cx, yS, r, Math.PI * 1.5, Math.PI, true); g.closePath(); g.fill();
      g.fillStyle = C.shade; g.beginPath(); g.arc(cx, yS, r + 6, Math.PI * 1.5, 0); g.lineTo(cx + r, yS); g.arc(cx, yS, r, 0, Math.PI * 1.5, true); g.closePath(); g.fill();
    }
    g.fillStyle = rgba(C.deep, .55); g.fillRect(xa, yT, xb - xa, 9);           // the cornice's hard shadow
    g.restore();
    g.strokeStyle = C.line; g.lineWidth = 1.6; g.stroke(F);
    // columns: a base, a shaft lit on the right, a gilded capital
    for (const X of bays) {
      const xl = pr(X - ARC.bay / 2, 0)[0] - ARC.col * ppm / 2, cw = ARC.col * ppm;
      cel(g, [[xl, yb, 1], [xl + cw, yb, 1], [xl + cw, yS, 1], [xl, yS, 1]], { f: C.half, s: C.shade, so: [5, 0], h: C.lit, ho: [-3, 0], l: C.line, lw: 1.5 });
      g.fillStyle = C.lit; g.fillRect(xl + cw * .62, yS + 4, cw * .22, yb - yS - 10);
      cel(g, [[xl - 5, yS - 4, 1], [xl + cw + 5, yS - 4, 1], [xl + cw + 2, yS + 9, 1], [xl - 2, yS + 9, 1]], { f: G.lit, s: G.shade, so: [3, 2], l: G.line, lw: 1.3 });
      cel(g, [[xl - 4, yb - 10, 1], [xl + cw + 4, yb - 10, 1], [xl + cw + 5, yb, 1], [xl - 5, yb, 1]], { f: C.lit, s: C.shade, so: [3, 0], l: C.line, lw: 1.3 });
      // a gilded sun medallion in the spandrel above
      const mx = xl + cw / 2, my = (yS - r * .62 + yT) / 2 + 2;
      sunDevice(g, mx, my, 15, { f: G.lit, s: G.shade, l: G.line }, { bg: C.half });
      airbrush(e, mx, my, 16, 16, '#ffe9a8', .16);
    }
    // the cornice with a gold fillet, its underside in shadow
    cel(g, [[xa, yT, 1], [xb, yT, 1], [xb, yC, 1], [xa, yC, 1]], { f: C.lit, s: C.shade, so: [0, 4], l: C.line, lw: 1.5 });
    g.fillStyle = G.half; g.fillRect(xa, yT + (yC - yT) * .38, xb - xa, 3);
    g.fillStyle = G.hi; g.fillRect(xa, yT + (yC - yT) * .38, xb - xa, 1);
    // the balustrade on the roof terrace: plinth, vase balusters, top rail (the palace shows between them)
    const yP = yC - .12 * ppm, yQ = yR + .16 * ppm;
    cel(g, [[xa, yP, 1], [xb, yP, 1], [xb, yC, 1], [xa, yC, 1]], { f: C.half, s: C.shade, so: [0, 2], l: C.line, lw: 1.3 });
    for (let X = ARC.x0; X < ARC.x1; X += .34) {
      const bx = pr(X, 0)[0], bw = .2 * ppm, h = yP - yQ;
      cel(g, [[bx - bw * .35, yP], [bx - bw * .55, yP - h * .22], [bx - bw * .22, yP - h * .55], [bx - bw * .3, yQ], [bx + bw * .3, yQ], [bx + bw * .22, yP - h * .55], [bx + bw * .55, yP - h * .22], [bx + bw * .35, yP]],
        { f: C.half, s: C.shade, so: [3, 0], h: C.lit, ho: [-2, 0], l: C.line, lw: 1.1 });
    }
    cel(g, [[xa, yR, 1], [xb, yR, 1], [xb, yQ, 1], [xa, yQ, 1]], { f: C.lit, s: C.shade, so: [0, 3], l: C.line, lw: 1.4 });
    for (const X of bays) {   // gilded finials on the posts
      const px = pr(X - ARC.bay / 2, 0)[0];
      cel(g, [[px - 7, yR, 1], [px + 7, yR, 1], [px + 5, yR - 12, 1], [px, yR - 22], [px - 5, yR - 12, 1]], { f: G.lit, s: G.shade, so: [2, 1], l: G.line, lw: 1.1 });
    }
    // the shade at the wall's foot where it meets the paving
    vgrad(g, xa, yb - 16, xb - xa, 16, [[0, rgba('#6e6794', 0)], [1, rgba('#6e6794', .35)]]);
    return P;
  });
}

// ——— 4. the paving: large ivory flags in running bond, painted once at cx = 0 and sheared per frame ———
export function floorPlate() {
  return asset('cy:floor', () => {
    const y0 = 520, P = plate(W + 520, H - y0, -260, y0, false), { g } = P, R = rng(717);
    const cols = ['#efe2c8', '#eadcc1', '#f3e8d2', '#e7d7bb', '#eee1cb', '#e9dbc4'];
    g.fillStyle = '#e8dac0'; g.fillRect(-260, y0, W + 520, H - y0);
    for (let Z = 1.0; Z < CY.wallZ; Z += 1.0) {
      const Z1 = Math.min(CY.wallZ, Z + 1.0), off = (Math.round(Z) % 2) * .5;
      const yA = project(0, 0, 0, Z)[1], yB = project(0, 0, 0, Z1)[1];
      if (yA < y0) continue;
      const half = (W / 2 + 300) * Z / CY.f + 2;
      for (let X = Math.floor(-half) - off; X < half; X += 1.0) {
        const a = project(0, X, 0, Z), b = project(0, X + 1, 0, Z), c = project(0, X + 1, 0, Z1), d = project(0, X, 0, Z1);
        fillPts(g, [a, b, c, d], cols[Math.floor(R() * cols.length)]);
        const lw = Math.max(.6, 2.4 / Z);
        g.strokeStyle = rgba('#b9a383', Math.min(.75, .25 + 1.2 / Z)); g.lineWidth = lw;
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(d[0], d[1]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
        if (R() < .18) { g.fillStyle = rgba('#fffaf0', .35); const m = (u, v) => [a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v, a[1] + (d[1] - a[1]) * v]; fillPts(g, [m(.2, .3), m(.55, .3), m(.5, .5), m(.15, .5)], g.fillStyle); }
      }
    }
    // a sky-blue and gold border band running across the court (a processional line), and the far floor's haze
    for (const [Z, w, col] of [[7.0, .55, '#7fb2e0'], [7.0, .08, '#e9b949'], [7.55, .08, '#e9b949']]) {
      const ya = project(0, 0, 0, Z)[1], yb = project(0, 0, 0, Z + w)[1];
      g.fillStyle = col; g.fillRect(-260, yb, W + 520, ya - yb);
    }
    vgrad(g, -260, y0, W + 520, 120, [[0, rgba('#eef0f6', .55)], [1, rgba('#eef0f6', 0)]]);
    vgrad(g, -260, 760, W + 520, H - 760, [[0, rgba('#6a6294', 0)], [1, rgba('#6a6294', .2)]]);
    airbrush(g, 1700, 600, 700, 120, '#fff8ea', .35);
    return P;
  });
}
export function drawFloor(S, cx) {
  const P = floorPlate(), k = cx / CY.h, g = S.g;
  g.save(); g.transform(1, 0, -k, 1, k * CY.hy, 0); g.drawImage(P.c, P.x0, P.y0); g.restore();
}

// ——— 5. the fountain: a round basin, a pedestal with two bowls and a gilded sun finial (plate) + its water (per frame) ———
export function fountainPlate() {
  return asset('cy:fountain', () => {
    const k = K(), [FX, FZ] = CY.fount, C = k.wall, G = k.gold, P = plate(700, 560, 1220, 200), { g, e } = P;
    const pr = (X, Y) => project(0, FX + X, Y, FZ), ppm = CY.f / FZ;
    const [bx, by] = pr(0, 0), R2 = 2.3 * ppm, rimY = pr(0, .7)[1], ry = 7;
    // its shadow on the paving, thrown to the left
    g.fillStyle = rgba('#6a6198', .3); g.beginPath(); g.ellipse(bx - R2 * .55, by + 3, R2 * 1.25, 10, 0, 0, TAU); g.fill();
    // the basin wall: a lit right flank, a shaded left one
    const wallP = [[bx - R2, rimY, 1], [bx + R2, rimY, 1], [bx + R2, by - 2], [bx, by + 6], [bx - R2, by - 2]];
    cel(g, wallP, { f: C.half, s: C.shade, so: [26, 0], h: C.lit, ho: [-8, 0], l: C.line, lw: 1.6 });
    g.fillStyle = G.half; g.fillRect(bx - R2, rimY + 7, R2 * 2, 3);
    // the water's surface in the basin and the rim's top
    g.fillStyle = '#a8c8e6'; g.beginPath(); g.ellipse(bx, rimY, R2 - 6, ry - 2, 0, Math.PI, TAU); g.fill();
    g.strokeStyle = C.lit; g.lineWidth = 4; g.beginPath(); g.ellipse(bx, rimY, R2 - 2, ry, 0, Math.PI, TAU); g.stroke();
    g.strokeStyle = C.line; g.lineWidth = 1.4; g.beginPath(); g.ellipse(bx, rimY, R2, ry + 2, 0, Math.PI, TAU); g.stroke();
    // the pedestal and the lower bowl (1.75 m), the upper stem and bowl (2.55 m), the gilded sun (2.95 m)
    const col = (y0, y1, w) => cel(g, [[bx - w, y0, 1], [bx + w, y0, 1], [bx + w * .8, y1, 1], [bx - w * .8, y1, 1]], { f: C.half, s: C.shade, so: [w * .55, 0], h: C.lit, ho: [-3, 0], l: C.line, lw: 1.4 });
    col(rimY + 2, pr(0, 1.6)[1], .26 * ppm);
    const bowl = (Y, rr, d) => { const [, yy] = pr(0, Y); cel(g, [[bx - rr * ppm, yy, 1], [bx + rr * ppm, yy, 1], [bx + rr * ppm * .55, yy + d * ppm], [bx, yy + d * ppm * 1.15], [bx - rr * ppm * .55, yy + d * ppm]], { f: C.half, s: C.shade, so: [12, 0], h: C.lit, ho: [-4, 0], l: C.line, lw: 1.5 }); g.fillStyle = G.half; g.fillRect(bx - rr * ppm, yy - 2, rr * ppm * 2, 4); return yy; };
    const yB1 = bowl(1.75, 1.05, .3);
    col(yB1 - 2, pr(0, 2.4)[1], .12 * ppm);
    const yB2 = bowl(2.55, .48, .18);
    const [, ys] = pr(0, 2.98);
    cel(g, [[bx - 4, yB2, 1], [bx + 4, yB2, 1], [bx + 3, ys + 10, 1], [bx - 3, ys + 10, 1]], { f: G.half, s: G.shade, so: [2, 0], l: G.line, lw: 1.2 });
    sunDevice(g, bx, ys, 16, { f: G.lit, s: G.shade, l: G.line }, { bg: C.half });
    airbrush(e, bx, ys, 30, 30, '#ffe9a0', .3);
    P.at = { bx, by, rimY, yB1, yB2, ys, R2, r1: 1.05 * ppm, r2: .48 * ppm };
    return P;
  });
}
// the water: the jet above the sun, sheets falling from both bowls, splashes and glints; d = drawing (cycle of 3 on twos)
export function drawWater(S, dx, d, t) {
  const P = fountainPlate(), A = P.at, g = S.g, e = S.e, R = rng(900 + d);
  g.save(); g.translate(dx, 0); e.save(); e.translate(dx, 0);
  const sheet = (y0, y1, r, n) => {
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, x = A.bx + (u - .5) * 2 * r * .96, w = 3 + R() * 3, wob = (R() - .5) * 5;
      g.fillStyle = rgba('#e8f4ff', .55 + R() * .3);
      g.beginPath(); g.moveTo(x - w, y0); g.quadraticCurveTo(x + (u - .5) * 22 + wob, (y0 + y1) / 2, x + (u - .5) * 30 - w * .5, y1); g.lineTo(x + (u - .5) * 30 + w * .5, y1); g.quadraticCurveTo(x + (u - .5) * 22 + wob + w, (y0 + y1) / 2, x + w, y0); g.fill();
    }
  };
  sheet(A.yB2 + 2, A.yB1 - 4, A.r2, 7);
  sheet(A.yB1 + 4, A.rimY - 2, A.r1, 12);
  // the jet: a thin rising column that breaks into droplets at its crown
  g.fillStyle = rgba('#f4faff', .8); g.fillRect(A.bx - 2, A.ys - 62, 4, 44);
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (R() - .5) * 2.2, rr = 10 + R() * 28, x = A.bx + Math.cos(a) * rr * 1.3, y = A.ys - 62 + Math.abs(Math.sin(a)) * 0 + (1 - Math.abs(Math.sin(a))) * 26 + R() * 30 - Math.sin(a) * rr * .4;
    g.fillStyle = rgba('#ffffff', .85); g.beginPath(); g.arc(x, y, 1.6 + R() * 1.6, 0, TAU); g.fill();
  }
  // splashes on the basin and glints (the sun from the right: the right halves sparkle)
  for (let i = 0; i < 16; i++) {
    const x = A.bx + (R() - .5) * 2 * A.r1 * 1.1, y = A.rimY - 2 - R() * 10;
    g.fillStyle = rgba('#ffffff', .8); g.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  for (let i = 0; i < 7; i++) {
    const x = A.bx + R() * A.r1 * 1.2 - A.r1 * .2, y = A.yB1 + R() * (A.rimY - A.yB1), s = 3 + R() * 4;
    g.fillStyle = '#ffffff'; g.fillRect(x - s, y - .7, s * 2, 1.4); g.fillRect(x - .7, y - s, 1.4, s * 2);
    airbrush(e, x, y, s * 3.2, s * 3.2, '#fff6dc', .5);
  }
  e.restore(); g.restore();
}

// ——— 6. the near poles: the Order's standard poles a step from the lens (Z = CY.poleZ), sliding fastest ———
// A round shaft in deep sky-blue lacquer (cel: a hard shadow core away from the sun, a lit flank and a hot rim on its
// right, a cool reflected light on the far edge), gilded rings drawn as seen from the camera's height (their edges
// arch up above the eye line and sag below it), and two streamers (sky blue and gold) knotted under the top ring that
// flutter to the left on twos (q = q12(t)).
export const POLES = [.78, 1.95];
const LACQ = { f: '#36508a', s: '#1f2c58', h: '#7190cc', l: '#141a38', refl: '#5a6ea8', rim: '#ffe4ac' };
const STREAM = [{ f: '#5aa6e4', s: '#3a70b6', l: '#1c3a66', edge: '#e9b949' }, { f: '#e9b949', s: '#a5732a', l: '#5a3a10', edge: '#fff1b5' }];
// e (optional): the glow canvas, stamped black under each pole so no light shows through it
export function drawPoles(g, cx, e, q = 0) {
  const k = K(), G = k.gold;
  for (const X of POLES) {
    const [x, , ppm] = project(cx, X, 0, CY.poleZ), w = .052 * ppm;
    if (x < -w * 6 || x > W + w * 3) continue;
    const yAt = Y => project(cx, X, Y, CY.poleZ)[1], sag = Y => (Y - CY.h) * CY.f * .052 / (CY.poleZ * CY.poleZ);
    if (e) { e.fillStyle = '#000'; e.fillRect(x - w - 4, 0, w * 2 + 8, H); }
    // the shaft
    const shaft = [[x - w, -20, 1], [x + w, -20, 1], [x + w, H + 20, 1], [x - w, H + 20, 1]];
    cel(g, shaft, { f: LACQ.f, s: LACQ.s, so: [w * .85, 0], h: LACQ.h, ho: [-w * .42, 0], l: LACQ.l, lw: 2.6, rim: { c: LACQ.rim, d: [-4, 0] } });
    g.fillStyle = LACQ.refl; g.fillRect(x - w + 3, -20, w * .16, H + 40);             // the cool light reflected off the paving
    g.fillStyle = rgba('#ffffff', .55); g.fillRect(x + w * .5, -20, w * .07, H + 40);  // the lacquer's specular line
    // gilded rings at heights in metres: a band whose edges arch by the eye height, lit on the right
    const ring = (Y0, Y1, rw) => {
      const y0 = yAt(Y1), y1 = yAt(Y0), a = sag((Y0 + Y1) / 2), xl = x - w - rw, xr = x + w + rw;
      const pts = [[xl, y0 + a, 1], [x, y0 - a * .2], [xr, y0 + a, 1], [xr, y1 + a, 1], [x, y1 - a * .2], [xl, y1 + a, 1]];
      cel(g, pts, { f: G.half, s: G.shade, so: [(w + rw) * .8, 0], h: G.hi, ho: [-(w + rw) * .3, 0], l: G.line, lw: 2, rim: { c: '#fff6d8', d: [-3, 0] } });
      g.fillStyle = rgba(G.line, .55); g.fillRect(xl + 2, (y0 + y1) / 2 - 1 + a * .4, xr - xl - 4, 2);   // a fillet
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x + w * .45, (y0 + y1) / 2 + a * .3, 2.6, (y1 - y0) * .3, 0, 0, TAU); g.fill();
      if (e) airbrush(e, x + w * .45, (y0 + y1) / 2, 14, 10, '#ffe6b0', .25);
    };
    ring(1.86, 1.93, 4); ring(1.74, 1.79, 3); ring(1.1, 1.15, 3); ring(.6, .66, 4);
    // two streamers knotted under the top ring, fluttering to the left
    const ax = x - w * .2, ay = yAt(1.84) + 4, ph = q * Math.PI * 2 * .85;
    STREAM.forEach((M, i) => {
      const sp = flutterPts(ax - i * 6, ay + i * 4, Math.PI * (.73 + i * .06), 230 - i * 40, 8, 14 + i * 4, 1.1, ph + i * 1.3, 40 + i * 14);
      const P = path(ribbonPts(sp, u => (22 - i * 4) * (1 - .45 * u)));
      cel(g, P, { f: M.f, s: M.s, so: [0, 6], l: M.l, lw: 1.8, rim: { c: M.edge, d: [0, 3] } });
      if (e) { e.save(); e.fillStyle = '#000'; e.fill(P); e.restore(); }
    });
    cel(g, [[ax - 12, ay - 6], [ax + 8, ay - 8], [ax + 10, ay + 8], [ax - 10, ay + 10]], { f: G.half, s: G.shade, so: [4, 0], l: G.line, lw: 1.6 });   // the knot
  }
}
// small local copies of cel.js's flutter / ribbon (centre line → closed outline)
function flutterPts(x, y, ang, len, n, amp, waves, phase, droop) {
  const pts = [], ca = Math.cos(ang), sa = Math.sin(ang);
  for (let i = 0; i < n; i++) { const u = i / (n - 1), s = u * len, off = Math.sin(u * waves * TAU - phase) * amp * Math.pow(u, .8) + droop * u * u; pts.push([x + ca * s - sa * off, y + sa * s + ca * off]); }
  return pts;
}
function ribbonPts(spine, width) {
  const n = spine.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const ww = width(i / (n - 1)) / 2; L.push([spine[i][0] - dy * ww, spine[i][1] + dx * ww]); R.push([spine[i][0] + dy * ww, spine[i][1] - dx * ww]);
  }
  const tail = R.reverse(); tail[0] = [...tail[0], 1]; L[L.length - 1] = [...L[L.length - 1], 1];
  return L.concat(tail);
}
// where the near poles' cast shadows lie on the paving (they fall to the left): quads in screen px
export function poleShadows(cx) {
  const out = [];
  for (const X of POLES) {
    const q = [[X - .05, CY.poleZ], [X + .05, CY.poleZ], [X - 7.4 + .05, CY.poleZ + 3.1], [X - 7.4 - .05, CY.poleZ + 3.1]].map(([x, z]) => project(cx, x, 0, z));
    out.push([q[0], q[1], q[2], q[3]]);
  }
  return out;
}
export { fillPts, path, line };
