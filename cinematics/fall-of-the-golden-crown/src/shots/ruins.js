// T15 ruins (68.6–72.6): two match cuts, locked, hard cuts. (1) The golden banner of T03 in morning sunlight, a big close
// framing on its own, the palace far off below it out of focus (68.6–69.0) → the same banner in the same box, torn,
// faded and mossed, on a leaning pole among the gate's ruins under the moon, which stands where the sun stood (69.0–70.6).
// (2) The golden throne of T06 from the long lens (70.6–70.9) → the same view ages later in pale moonlight: pillars
// broken, the sunburst lost its upper right rays and the moon shows through the gap (70.9–72.6).
// Cycles: the banners ripple on twos; dust and ash drift on ones. Narration l15 at 69.4.
import { W, H, TAU, canvas, cel, path, rgba, mix, rng, airbrush, vgrad } from '../cel.js';
import { PAL, CRIMSON } from '../pal.js';
import { T, q12, seg } from '../story.js';
import { asset } from '../assets.js';
import { celLayer } from '../layer.js';
import { banner, sunDevice } from '../kit/props.js';
import { particles, flare, fogBand } from '../fx.js';
import { drawCourt, CAMS } from '../kit/court.js';
import { palace, KEY } from '../kit/aurelheim.js';

// the banner's box (top centre x, top y, width, height): the same in both drawings, so the cut matches
export const BOX = { x: 1460, y: 60, w: 320, h: 900 };
const LEAN = -.055;                       // the ruined pole leans left (rad, about the crossbar)
// the day's sun and the night's moon stand in the same place, so across the banner's match cut the disc carries over
const SUN = [380, 150], MOON = [380, 150, 62];

// ———————————————— plates ————————————————
// A cluster of round blobs with a flat base (painted clouds), filled flat as one silhouette, then a rim on the side toward
// the light: the silhouette minus itself shifted away from the light (on scratch canvases, so overlaps never show).
const [MC, MG] = canvas(W, H), [RC, RG] = canvas(W, H);
function mass(g, cx, cy, w, h, col, seed, rim, rimD, rimA = 1) {
  const R = rng(seed), p = new Path2D(), n = Math.max(3, Math.round(w / h * 2.2));
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, r = h * (.45 + .55 * Math.sin(u * Math.PI)) * (.7 + R() * .5), x = cx - w / 2 + u * w, y = cy - r * .5; p.moveTo(x + r, y); p.arc(x, y, r, 0, TAU); }
  MG.clearRect(0, 0, W, H); MG.save(); MG.beginPath(); MG.rect(cx - w, cy - h * 3, w * 2, h * 3.05); MG.clip(); MG.fillStyle = col; MG.fill(p); MG.restore();
  if (rim) {
    RG.setTransform(1, 0, 0, 1, 0, 0); RG.globalCompositeOperation = 'source-over'; RG.clearRect(0, 0, W, H); RG.fillStyle = rim; RG.fill(p);
    RG.globalCompositeOperation = 'destination-out'; RG.translate(rimD[0], rimD[1]); RG.fill(p); RG.setTransform(1, 0, 0, 1, 0, 0); RG.globalCompositeOperation = 'source-over';
    MG.globalCompositeOperation = 'source-atop'; MG.globalAlpha = rimA; MG.drawImage(RC, 0, 0); MG.globalAlpha = 1; MG.globalCompositeOperation = 'source-over';
  }
  g.drawImage(MC, 0, 0);
}
const path2 = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
function dayPlate() {
  return asset('ruins:day', () => {
    const [c, g] = canvas(W, H), [ec, e] = canvas(W / 2, H / 2), R = rng(1501);
    e.fillStyle = '#000'; e.fillRect(0, 0, W / 2, H / 2); e.scale(.5, .5);
    vgrad(g, 0, 0, W, H, [[0, '#3570c2'], [.3, '#5f9ad8'], [.62, '#a6cdee'], [.86, '#e2eef2'], [1, '#f6ecd4']]);
    airbrush(g, SUN[0], SUN[1], 1500, 1100, '#fff0cc', .4); airbrush(g, SUN[0], SUN[1], 460, 420, '#fff8ea', .7, .6);
    // soft cumulus out of focus: pale bodies, sunlit tops
    g.save(); g.filter = 'blur(7px)';
    for (let i = 0; i < 9; i++) {
      const x = 120 + R() * 1700, y = 520 + R() * 420, w = 320 + R() * 520, h = 60 + R() * 60, near = Math.max(0, 1 - Math.hypot(x - SUN[0], y - SUN[1]) / 1400);
      mass(g, x, y, w, h, mix('#d6e2f2', '#f4ecdc', near), 1510 + i, '#ffffff', [6, 10]);
    }
    g.restore();
    // the palace of T03 far off below, out of focus behind the banner: its towers' slate cones, ivory shafts with dark
    // window slits, the Sun Tower's gold sun, hazed and blued by the distance (the kit's own palace, in the gate's morning
    // key, lit from the sun's side here), standing in front of the far clouds
    const [pc, pg] = canvas(W, H);
    palace(pg, null, 600, 1290, .86, { ...KEY.morning, side: -1 }, { win: 'dark', seed: 91 });
    pg.globalCompositeOperation = 'source-atop';
    vgrad(pg, 0, 560, W, 520, [[0, rgba('#d4e2f2', .42)], [.45, rgba('#dfe8f2', .55)], [1, rgba('#f2ecdc', .8)]]);
    airbrush(pg, SUN[0], SUN[1], 900, 820, '#fff4dc', .3);
    g.save(); g.filter = 'blur(4px)'; g.drawImage(pc, 0, 0); g.restore();
    vgrad(g, 0, 860, W, 220, [[0, rgba('#f4ead6', 0)], [1, rgba('#f4ead6', .65)]]);
    airbrush(e, SUN[0], SUN[1], 700, 600, '#ffcf80', .42); airbrush(e, SUN[0], SUN[1], 150, 150, '#ffffff', .9, .4);
    // the pole: upright, gilded, a small sun finial above the crossbar
    const G = PAL.golden.gold, x = BOX.x;
    cel(g, [[x - 8, BOX.y - 20, 1], [x + 8, BOX.y - 20, 1], [x + 9, H + 20, 1], [x - 9, H + 20, 1]], { f: G.f, s: G.s, so: [-4, 0], h: G.h, ho: [3, 0], l: G.l, lw: 2.4 });
    sunDevice(g, x, BOX.y - 30, 24, { f: G.f, s: G.s, h: G.h, l: G.l }, { lw: 2 });
    return { c, e: ec };
  });
}
// ———————————————— the night plate: painted masses under the moon ————————————————
// The light comes from the moon: every mass takes hard value steps toward it (rim, lit, half, shade), a few crisp
// highlight strokes on the edges of the break, and the distance hazes and blues it (far city → wall → near tower).
const toMoon = (x, y) => { const dx = MOON[0] - x, dy = MOON[1] - y, L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L]; };
const NV = {   // night values
  shade: '#0b0f22', half: '#151b38', lit: '#212a52', bright: '#344078', rim: '#8e9cd6', refl: '#141a36',
  vine: { base: '#3a0a1a', shade: '#1a050c', lit: '#621226', rim: '#a8405a', line: '#14040c' },
};
// a cloud bank: overlapping puffs on a flat base; a soft body, hard value steps toward the moon, a rim only on the
// moon's side (and only near it). Built on a scratch canvas from its silhouette, so the overlaps never show.
function cloudBank(g, x0, y0, len, th, seed) {
  const R = rng(seed), n = Math.max(4, Math.round(len / (th * 1.15))), box = [x0 - th, y0 - th * 2.2, len + th * 2, th * 2.6].map(Math.round);
  const [mc, m] = canvas(box[2], box[3]), [rc, r] = canvas(box[2], box[3]);
  m.save(); m.translate(-box[0], -box[1]); m.beginPath(); m.rect(box[0], box[1], box[2], y0 + th * .1 - box[1]); m.clip();
  m.fillStyle = '#fff';
  for (let i = 0; i < n; i++) {
    const u = (i + .15 + R() * .7) / n, env = Math.pow(Math.sin(Math.PI * u), .7), rx = len / n * (.8 + R() * .6), ry = th * (.24 + .5 * env) * (.8 + R() * .4);
    const x = x0 + u * len, y = y0 - ry * (.3 + R() * .45);
    m.beginPath(); m.ellipse(x, y, rx, ry, 0, 0, TAU); m.fill();
  }
  m.restore();
  const cx = x0 + len / 2, cy = y0 - th * .5, near = Math.max(0, 1 - Math.hypot(cx - MOON[0], cy - MOON[1]) / 1100), L = toMoon(cx, cy - th);
  const step = (col, d, a = 1) => {   // d > 0: the band along the edge toward the moon; d < 0: away from it
    r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, box[2], box[3]); r.drawImage(mc, 0, 0);
    r.globalCompositeOperation = 'source-in'; r.fillStyle = col; r.fillRect(0, 0, box[2], box[3]);
    r.globalCompositeOperation = 'destination-out'; r.drawImage(mc, -L[0] * d, -L[1] * d);
    m.save(); m.globalCompositeOperation = 'source-atop'; m.globalAlpha = a; m.drawImage(rc, 0, 0); m.restore();
  };
  m.globalCompositeOperation = 'source-in'; m.fillStyle = mix('#151a38', '#1c2350', near); m.fillRect(0, 0, box[2], box[3]); m.globalCompositeOperation = 'source-over';
  step('#0a0c1e', -th * .34, .75);
  step(mix('#1e2550', '#4a5898', near * near), th * .16);
  if (near > .35) step(mix('#38427a', '#e6ecff', near), 2.5 + 3 * near, Math.min(1, (near - .35) / .4));
  g.save(); g.filter = 'blur(1.6px)'; g.drawImage(mc, box[0], box[1]); g.restore();
}
// a broken top: masonry broken off in courses, ragged: ledges of 10-44 px at course heights (24 px), the height
// wandering about a slope from the low end to the high end, a tooth or two standing proud, a crumbled notch;
// returns the top profile from x0 to x1
function breakTop(x0, x1, yHi, yLo, seed, hiRight) {
  const R = rng(seed), pts = [[x0, 0]];
  let x = x0, ph = R() * 6;
  while (x < x1 - 4) {
    const bw = 10 + R() * 34, nx = Math.min(x1, x + bw), u = ((x + nx) / 2 - x0) / (x1 - x0), v = hiRight ? u : 1 - u;
    let y = yLo + (yHi - yLo) * Math.pow(v, 1.3) + Math.sin(u * 7 + ph) * 16 + (R() - .5) * 20;
    if (R() < .12) y -= 26 + R() * 16;                 // a tooth standing proud
    if (R() < .1) y += 30 + R() * 20;                  // a crumbled notch
    y = Math.round(y / 12) * 12;
    pts.push([x, y], [nx, y]); x = nx;
  }
  pts[0][1] = pts[1][1] + 30; pts.push([x1, pts[pts.length - 1][1] + 30]);
  return pts;
}
// a ruled edge roughened into worn stone: each segment cut into short steps, nudged off the line, with now and then
// a chip knocked out of it (toward side s of the segment's normal: +1 outward for a clockwise outline)
function rough(pts, seed, amp = 2.4, chip = .12, closed = false) {
  const R = rng(seed), out = [], n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [xa, ya] = pts[i], [xb, yb] = pts[(i + 1) % n], L = Math.hypot(xb - xa, yb - ya), k = Math.max(1, Math.round(L / 13)), nx = (yb - ya) / (L || 1), ny = -(xb - xa) / (L || 1);
    out.push([xa, ya, 1]);
    for (let j = 1; j < k; j++) {
      const u = j / k; let d = (R() - .5) * 2 * amp;
      if (R() < chip && L > 30) { d += 4 + R() * 7; out.push([xa + (xb - xa) * (u - .02) + nx * d * .3, ya + (yb - ya) * (u - .02) + ny * d * .3, 1]); }
      out.push([xa + (xb - xa) * u + nx * d, ya + (yb - ya) * u + ny * d, 1]);
    }
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1], 1]);
  return out;
}
// coursed masonry painted into the current clip: courses of 19-27 px, blocks of uneven width with staggered joints,
// each block its own small value step (lighter toward the moon and toward the top, where the light reaches), worn
// joints that break off, a few blocks fallen out (dark, a lit lip under them), lighter top edges on the lit side.
// cyl: the face is a cylinder (blocks narrow toward its edges); litR: the moon's side is the right
function stonework(g, x0, x1, top, base, seed, litR, cyl) {
  const R = rng(seed), w = x1 - x0, cx = (x0 + x1) / 2, X = u => cyl ? cx - Math.cos(Math.PI * u) * w / 2 : x0 + u * w;
  const J = () => (R() - .5) * 2.4;
  for (let y = base, row = 0; y > top - 30; row++) {
    const ch = 19 + R() * 8, ya = y - ch;
    let u = -R() * .12;
    while (u < 1) {
      const bu = (cyl ? .07 : 30 / w) + R() * (cyl ? .09 : 44 / w), ub = Math.min(1.02, u + bu), xa = X(Math.max(0, u)), xb = X(ub);
      const v = litR ? (u + ub) / 2 : 1 - (u + ub) / 2, hi = 1 - (base - y) / (base - top + 1);
      const q = [[xa + J(), y + J() * .5], [xb + J(), y + J() * .5], [xb + J(), ya + J() * .5], [xa + J(), ya + J() * .5]];
      const r = R();
      if (r < .045) {   // a block fallen out: the hole dark, its bottom lip catching the light
        g.fillStyle = rgba('#03040a', .62); g.fill(path2(q));
        g.fillStyle = rgba(NV.bright, .45 * v); g.fillRect(xa + 2, y - 3, xb - xa - 4, 3);
      } else {
        const lt = (R() - .42) * .16 + .14 * v * v - .06 * hi;
        g.fillStyle = lt > 0 ? rgba('#3a4886', Math.min(.32, lt)) : rgba('#03040a', Math.min(.3, -lt * 1.2)); g.fill(path2(q));
        if (R() > .14) {   // the joints under and beside it (worn: now and then left out)
          g.strokeStyle = rgba('#03040b', (.5 + R() * .2) * (.35 + .65 * v) * (1 - .4 * Math.max(0, 1 - hi * 2.5))); g.lineWidth = 1.2 + R() * .8; g.lineJoin = 'round';
          g.beginPath(); g.moveTo(q[3][0], q[3][1]); g.lineTo(q[0][0], q[0][1]); g.lineTo(q[1][0], q[1][1]); g.stroke();
        }
        if (v > .55 && R() < .7) { g.strokeStyle = rgba(NV.rim, .1 + .32 * (v - .55)); g.lineWidth = 1.2; g.beginPath(); g.moveTo(q[3][0] + 2, q[3][1] + 1.2); g.lineTo(q[2][0] - 2, q[2][1] + 1.2); g.stroke(); }
      }
      u = ub;
    }
    y = ya;
  }
}
// cracks: dark zigzags running down from the break (or from a fallen block), their lit lip on the moon's side
function cracks(g, x0, x1, top, base, seed, litR, n) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    let x = x0 + (.15 + R() * .7) * (x1 - x0), y = top + R() * (base - top) * .35;
    const pts = [[x, y]], len = 70 + R() * 190;
    for (let d = 0; d < len; d += 9 + R() * 7) { x += (R() - .5) * 12; y += 9 + R() * 7; pts.push([x, y]); if (R() < .12) { const bx = x + (R() < .5 ? -1 : 1) * (10 + R() * 14); g.strokeStyle = rgba('#02030a', .6); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, y + 10 + R() * 10); g.stroke(); } }
    const s = litR ? 1.6 : -1.6;
    g.lineJoin = 'miter'; g.strokeStyle = rgba(NV.rim, .22); g.lineWidth = 1; g.beginPath(); pts.forEach(([a, b], k) => k ? g.lineTo(a + s, b) : g.moveTo(a + s, b)); g.stroke();
    g.strokeStyle = rgba('#02030a', .78); g.lineWidth = 2; g.beginPath(); pts.forEach(([a, b], k) => k ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke();
  }
}
// moss: low cushions of small round tufts along a ledge or a foot, dark sea-green, their tops catching the moon
function moss(g, pts, seed, n = 10, sz = 1) {
  if (pts.length < 2) return;
  const R = rng(seed), at = u => { const f = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; };
  const tufts = []; for (let i = 0; i < n; i++) { const [x, y] = at(R()); tufts.push([x + (R() - .5) * 6, y + R() * 3, (3 + R() * 5) * sz]); }
  for (const [x, y, r] of tufts) { g.fillStyle = '#0a1418'; g.beginPath(); g.ellipse(x + 1, y + 1.5, r * 1.1, r * .8, 0, 0, TAU); g.fill(); }
  for (const [x, y, r] of tufts) { g.fillStyle = '#18302f'; g.beginPath(); g.ellipse(x, y, r, r * .72, 0, 0, TAU); g.fill(); }
  for (const [x, y, r] of tufts) { const L = toMoon(x, y); g.fillStyle = '#2c4a4c'; g.beginPath(); g.ellipse(x + L[0] * r * .35, y + L[1] * r * .35, r * .55, r * .35, 0, 0, TAU); g.fill(); }
}
// a round tower, broken: a battered foot, bites knocked out of its edges below the break, the shaft shaded as a
// cylinder in value steps toward the moon (the rim only high up, where the moon reaches over the ruin), darker toward
// its foot, painted stains, a few stones picked out and crisp highlights on the faces of the break; window slits with
// lit sills; returns its outline
function roundTower(g, x0, x1, base, top, seed, o = {}) {
  const L = toMoon((x0 + x1) / 2, top), litR = L[0] > 0, w = x1 - x0, R = rng(seed), bat = w * .06, hgt = base - top;
  const prof = breakTop(x0, x1, top, top + (o.drop ?? 110), seed, litR);
  const edge = (xe, s) => { const pts = []; for (let k = 0; k <= 6; k++) { const v = k / 6, y = base - (base - prof[s < 0 ? 0 : prof.length - 1][1]) * v; let xx = xe + s * bat * (1 - v); if (k > 3 && R() < .5) xx -= s * (6 + R() * 12); pts.push([xx, y, 1]); } return pts; };
  const rp = rough(prof, seed + 7, 2.2, .18), outline = rough([...edge(x0, -1), ...rp, ...edge(x1, 1).reverse()], seed + 9, 1.6, .1, true);
  const P = path(outline);
  g.save(); g.clip(P);
  const bands = [[0, NV.refl], [.08, NV.shade], [.46, NV.half], [.7, NV.lit], [.9, NV.bright]];
  for (let i = 0; i < bands.length; i++) {
    const [u0, col] = bands[i], u1 = i + 1 < bands.length ? bands[i + 1][0] : 1;
    const xa = litR ? x0 - bat + u0 * (w + 2 * bat) : x1 + bat - u1 * (w + 2 * bat), xb = litR ? x0 - bat + u1 * (w + 2 * bat) : x1 + bat - u0 * (w + 2 * bat);
    g.fillStyle = col; g.fillRect(xa, top - 200, xb - xa + .6, hgt + 260);
  }
  // the rim, only where the moon reaches over the top (fading down the shaft)
  const rx = litR ? x1 + bat * .2 - 7 : x0 - bat * .2, rg = g.createLinearGradient(0, top - 60, 0, top + hgt * .5);
  rg.addColorStop(0, rgba(NV.rim, .95)); rg.addColorStop(1, rgba(NV.rim, 0)); g.fillStyle = rg; g.fillRect(rx, top - 60, 7, hgt * .5 + 60);
  vgrad(g, x0 - bat, top - 200, w + 2 * bat, hgt + 200, [[0, rgba('#000000', 0)], [.5, rgba('#05060e', .14)], [1, rgba('#05060e', .6)]]);
  for (let i = 0; i < 7; i++) airbrush(g, x0 + R() * w, top + R() * hgt, 20 + R() * 50, 40 + R() * 90, R() < .7 ? '#05060e' : '#2a3462', .12 + R() * .14);
  // coursed stone round the shaft, cracks running down from the break
  stonework(g, x0 - bat, x1 + bat, top - 160, base, seed + 11, litR, true);
  cracks(g, x0, x1, top, base, seed + 13, litR, Math.round(w / 70));
  // window slits with their sills catching the moon
  for (const [su, sv] of o.slits ?? []) {
    const sx = x0 + su * w, sy = top + hgt * sv;
    g.fillStyle = '#04050c'; g.fillRect(sx - 6, sy, 12, 40); g.beginPath(); g.arc(sx, sy, 6, Math.PI, 0); g.fill();
    g.fillStyle = NV.bright; g.fillRect(sx - 11, sy + 40, 22, 5); g.fillStyle = NV.rim; g.fillRect(sx - 11 + (litR ? 10 : 0), sy + 40, 12, 2);
  }
  g.restore();
  // the break's faces catch the moon: crisp strokes on the ledges that face up, toward the lit side
  g.strokeStyle = NV.rim; g.lineWidth = 2.2; g.lineCap = 'butt';
  ledges(g, rp, x0, w, litR, .25);
  return { prof: rp, P };
}
// a wall seen face on: a flat face darkening toward its foot, the broken top in courses with its lit edges, joints
function wallFace(g, x0, x1, base, yHi, yLo, seed, hiRight) {
  const prof = rough(breakTop(x0, x1, yHi, yLo, seed, hiRight), seed + 7, 2.2, .18), top = Math.min(yHi, yLo);
  const P = path(rough([[x0, base], [x0, prof[0][1]], ...prof, [x1, prof[prof.length - 1][1]], [x1, base]], seed + 9, 1.4, .08));
  g.save(); g.clip(P);
  vgrad(g, x0, top - 40, x1 - x0, base - top + 40, [[0, '#1e274e'], [.25, '#161c3a'], [1, '#0b0e20']]);
  // a value step: the upper courses take the moon over the wall's top, a hard ragged edge between light and shade
  { const R = rng(seed + 3), sp = [[x0 - 5, top - 60]]; for (let x = x0 - 5; x <= x1 + 5; x += 16) sp.push([x, top + 70 + (R() - .5) * 26 + (hiRight ? -1 : 1) * (x - x0) * .08]); sp.push([x1 + 5, top - 60]);
    g.fillStyle = rgba('#2c3768', .55); g.fill(path2(sp)); }
  stonework(g, x0, x1, top - 20, base, seed + 11, !hiRight, false);
  cracks(g, x0, x1, top, base, seed + 13, !hiRight, Math.max(1, Math.round((x1 - x0) / 110)));
  vgrad(g, x0, base - 120, x1 - x0, 120, [[0, rgba('#05060e', 0)], [1, rgba('#05060e', .5)]]);
  g.restore();
  ledges(g, prof, x0, x1 - x0, !hiRight, 0);
  return { prof, P };
}
// the light on the break: crisp strokes along the stretches of a broken top that face up (gently sloped), stronger
// toward the moon's side, broken where the stone is chipped
function ledges(g, prof, x0, w, litR, vmin) {
  g.strokeStyle = NV.rim; g.lineCap = 'round';
  for (let i = 0; i < prof.length - 1; i++) {
    const [xa, ya] = prof[i], [xb, yb] = prof[i + 1], dx = xb - xa, dy = yb - ya;
    if (Math.abs(dx) < 3 || Math.abs(dy) > Math.abs(dx) * .5) continue;
    const u = ((xa + xb) / 2 - x0) / w, v = litR ? u : 1 - u; if (v < vmin) continue;
    g.globalAlpha = .35 + .6 * v; g.lineWidth = 1.6 + .8 * v; g.beginPath(); g.moveTo(xa, ya + 1); g.lineTo(xb, yb + 1); g.stroke();
  }
  g.globalAlpha = 1; g.lineCap = 'butt';
}
// crimson vines: clumps of leaf lobes (pointed ovals) hugging an edge or a sill, spreading along it, lit from the
// moon's side with a hard shadow away from it; a few short strands trail from a clump (never a line down the stone)
function lobe(g, x, y, r, ang, R) {
  const L = toMoon(x, y), V = NV.vine, ca = Math.cos(ang), sa = Math.sin(ang), w = r * (.5 + R() * .2);
  const pts = [[x - ca * r * .9, y - sa * r * .9, 1], [x - sa * w + ca * r * .1, y + ca * w + sa * r * .1], [x + ca * r * 1.1, y + sa * r * 1.1, 1], [x + sa * w + ca * r * .1, y - ca * w + sa * r * .1]];
  cel(g, pts, { f: V.base, s: V.shade, so: [L[0] * r * .5, L[1] * r * .5], h: V.lit, ho: [-L[0] * r * .3, -L[1] * r * .3], rim: { c: V.rim, d: [-L[0] * 1.4, -L[1] * 1.4] }, l: V.line, lw: 1 });
}
function vineClump(g, pts, seed, n = 9, hang = 2) {   // pts: an edge (a polyline) the clump hugs
  if (pts.length < 2) return;
  const R = rng(seed), lobes = [];
  const at = u => { const f = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), k = f - i; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; };
  for (let i = 0; i < n; i++) { const [x, y] = at(R()); lobes.push([x + (R() - .5) * 8, y + (R() - .25) * 9, 5 + R() * 5, Math.PI * (.15 + R() * .7) + (R() < .5 ? Math.PI : 0) * .3]); }
  for (let h = 0; h < hang; h++) { let [x, y] = at(R()); const k = 2 + Math.floor(R() * 3); for (let j = 0; j < k; j++) { y += 7 + R() * 5; x += (R() - .5) * 7; lobes.push([x, y, 5.5 - j * .8 + R() * 1.5, Math.PI * (.35 + R() * .3)]); } }
  lobes.sort((a, b) => a[1] - b[1]).forEach(([x, y, r, a]) => lobe(g, x, y, r, a, R));
}

function nightPlate() {
  return asset('ruins:night', () => {
    const [c, g] = canvas(W, H), [ec, e] = canvas(W / 2, H / 2), R = rng(1502);
    e.fillStyle = '#000'; e.fillRect(0, 0, W / 2, H / 2); e.scale(.5, .5);
    vgrad(g, 0, 0, W, H, [[0, '#060915'], [.32, '#0f1834'], [.62, '#222d55'], [.84, '#3a4570'], [1, '#4a5280']]);
    for (let i = 0; i < 300; i++) { const x = R() * W, y = Math.pow(R(), 1.4) * 760, dm = Math.hypot(x - MOON[0], y - MOON[1]); if (dm < 170) continue; const a = (.2 + R() * .6) * Math.min(1, dm / 600); g.fillStyle = rgba('#e6ecff', a); g.fillRect(x, y, R() < .1 ? 3 : 2, R() < .1 ? 3 : 2); if (a > .55) { e.fillStyle = rgba('#c8d4ff', .4); e.fillRect(x - 1, y - 1, 4, 4); } }
    // the moon where the day's sun stood (the banner's match cut carries the disc): a cel disc, soft maria, a hard
    // terminator; its halo painted, and on the glow
    const [mx, my, mr] = MOON;
    airbrush(g, mx, my, 560, 480, '#34447e', .34); airbrush(g, mx, my, 210, 200, '#7c8cce', .3);
    const P = new Path2D(); P.arc(mx, my, mr, 0, TAU); g.fillStyle = '#eef2ff'; g.fill(P);
    g.save(); g.clip(P);
    for (const [dx, dy, rr, a] of [[-.3, -.25, .32, .35], [.25, .1, .26, .3], [-.05, .35, .22, .25], [.35, -.35, .14, .25]]) airbrush(g, mx + dx * mr, my + dy * mr, rr * mr, rr * mr * .85, '#b4bede', a);
    g.fillStyle = rgba('#a8b2d8', .5); g.beginPath(); g.arc(mx - mr * .3, my - mr * .2, mr * 1.08, 0, TAU); g.arc(mx, my, mr * 1.2, 0, TAU, true); g.fill('evenodd');
    g.restore();
    airbrush(e, mx, my, 300, 280, '#8a9ad8', .45); airbrush(e, mx, my, mr * 1.05, mr * 1.05, '#ffffff', .8, .2);
    // three cloud banks: one passing right of the moon (rimmed on its moon side), one low under it, one far off low
    // behind the banner (no rim, only a dim lit top)
    cloudBank(g, 1180, 560, 900, 150, 1521);
    cloudBank(g, -140, 452, 640, 104, 1522);
    cloudBank(g, 560, 300, 820, 118, 1523);
    // far: the broken city on the skyline in two layers, the farther lighter and hazier (aerial depth)
    for (const [yb, col, seed, hk] of [[792, '#2a335e', 1530, 1], [812, '#1b2247', 1531, .8]]) {
      const R2 = rng(seed); g.fillStyle = col; g.beginPath(); g.moveTo(-20, H);
      for (let x = -20; x < W + 20;) {
        const w = 24 + R2() * 70, kind = R2(), h = (kind < .22 ? 60 + R2() * 90 : kind < .3 ? 120 + R2() * 60 : 16 + R2() * 40) * hk;
        if (kind >= .22 && kind < .3) { g.lineTo(x, yb - h * .55); g.lineTo(x + w * .5, yb - h); g.lineTo(x + w, yb - h * .55); }   // a broken spire
        else { g.lineTo(x, yb - h); g.lineTo(x + w * (R2() < .35 ? .45 : 1), yb - h - (R2() < .25 ? 18 : 0)); g.lineTo(x + w, yb - h * (.6 + R2() * .4)); }
        x += w;
      }
      g.lineTo(W + 20, H); g.fill();
      vgrad(g, 0, yb - 140, W, 170, [[0, rgba('#5a6898', 0)], [.7, rgba('#5a6898', .24)], [1, rgba('#5a6898', .1)]]);
    }
    // mid: the gate's ruin. The wall between the towers with the pier of the gate arch, half the arch still springing
    // from it; the stump of the far tower; all a step hazier than the near tower
    // mid: drawn on its own sheet, so the night air can lie over it as one layer (aerial depth before the near tower)
    const [mc, m] = canvas(W, H);
    wallFace(m, 330, 562, 930, 560, 604, 1543, false);
    const pierPts = rough([[560, 930], [560, 470], [586, 452], [612, 446], [640, 458], [640, 930]], 1545, 1.8, .14), pier = path(pierPts);
    const LP = toMoon(600, 450);   // the pier takes the moon on its upper left
    cel(m, pier, { f: '#161c3a', s: NV.shade, so: [LP[0] * 16, LP[1] * 16], h: NV.lit, ho: [-LP[0] * 9, -LP[1] * 9], rim: { c: NV.rim, d: [-LP[0] * 2.5, -LP[1] * 2.5] } });
    m.save(); m.clip(pier); stonework(m, 556, 644, 446, 930, 1546, false, false); cracks(m, 560, 640, 470, 930, 1547, false, 1); m.restore();
    ledges(m, pierPts.filter(([x, y]) => y < 470), 560, 80, false, 0);
    // the half arch: voussoirs springing to the right, broken off mid-span; its soffit dark, its back catching the moon
    const arch = [];   // centred over the gate's opening (640-1000), springing from the pier at y 560, broken off short of the crown
    for (let i = 0; i <= 4; i++) { const a = Math.PI + i * .24, cx = 820, cy = 560, ri = 176, ro = 244; arch.push([[cx + Math.cos(a) * ri, cy + Math.sin(a) * ri], [cx + Math.cos(a) * ro, cy + Math.sin(a) * ro]]); }
    const ring = [...arch.map(q => [...q[1], 1]), [arch[4][1][0] + 8, arch[4][1][1] + 14, 1], [arch[4][0][0] - 4, arch[4][0][1] + 20, 1], ...arch.slice(0, 4).reverse().map(q => [...q[0], 1])];
    const LA = toMoon(820, 420);
    cel(m, rough(ring, 1548, 1.6, .12, true), { f: '#161d3c', s: NV.shade, so: [LA[0] * 22, LA[1] * 22], h: NV.lit, ho: [-LA[0] * 12, -LA[1] * 12], rim: { c: NV.rim, d: [-LA[0] * 3, -LA[1] * 3] } });
    m.strokeStyle = rgba('#05060f', .6); m.lineWidth = 2; for (let i = 1; i < 4; i++) { const [p, q] = arch[i]; m.beginPath(); m.moveTo(p[0], p[1]); m.lineTo(q[0], q[1]); m.stroke(); }
    wallFace(m, 760, 1000, 930, 752, 800, 1544, true);
    roundTower(m, 990, 1140, 930, 575, 1541, { drop: 70, slits: [[.6, .4]] });
    moss(m, [[330, 928], [560, 930]], 1560, 16); moss(m, [[640, 930], [1000, 930]], 1561, 18); moss(m, [[990, 930], [1140, 928]], 1562, 10);
    moss(m, [[566, 470], [600, 452]], 1563, 5, .8);
    vineClump(m, [[566, 470], [630, 452]], 1554, 7, 2);
    vineClump(m, [[780, 790], [900, 770]], 1555, 8, 1);
    vineClump(m, [[1000, 600], [1080, 590]], 1556, 7, 2);
    { m.save(); m.globalCompositeOperation = 'source-atop'; const hg = m.createLinearGradient(0, 430, 0, 940); hg.addColorStop(0, rgba('#3c4a7e', .14)); hg.addColorStop(.7, rgba('#46548a', .26)); hg.addColorStop(1, rgba('#5a6898', .38)); m.fillStyle = hg; m.fillRect(0, 430, W, 520); m.restore(); }
    g.drawImage(mc, 0, 0);
    // the rubble at their feet, lit on top
    for (let i = 0; i < 16; i++) { const x = 300 + R() * 900, y = 900 + R() * 30, w = 40 + R() * 110, h = 16 + R() * 26; cel(g, [[x - w / 2, y + h * .3, 1], [x - w * .4, y - h * .6], [x + w * .1, y - h, 1], [x + w * .5, y - h * .3], [x + w / 2, y + h * .3, 1]], { f: R() < .5 ? '#151a34' : '#1a2040', s: NV.shade, so: [8, 6], h: NV.lit, ho: [-5, -5], rim: { c: '#5a68a2', d: [-2, -2] } }); }
    // the haze between the ruin and the near tower
    vgrad(g, 0, 780, W, 160, [[0, rgba('#4a5888', 0)], [.6, rgba('#4a5888', .16)], [1, rgba('#4a5888', .05)]]);
    // near: the round tower of the gate, broken off below the moon, darkest and crispest
    const T1 = roundTower(g, 120, 372, 940, 322, 1540, { drop: 150, slits: [[.3, .32], [.66, .58]] });
    // crimson vines in clumps: on the break, the sills, the wall's top, the pier, the stump
    const sub = (prof, u0, u1) => prof.filter(([x]) => x >= u0 && x <= u1);
    moss(g, sub(T1.prof, 200, 372), 1564, 22, .85); moss(g, [[110, 938], [380, 938]], 1565, 20, 1.2);
    vineClump(g, sub(T1.prof, 120, 260), 1550, 12, 3);
    vineClump(g, [[120 + .3 * 252 - 12, 322 + .32 * 618 + 44], [120 + .3 * 252 + 12, 322 + .32 * 618 + 44]], 1551, 6, 2);
    vineClump(g, [[120 + .66 * 252 - 12, 322 + .58 * 618 + 44], [120 + .66 * 252 + 12, 322 + .58 * 618 + 44]], 1552, 5, 1);
    vineClump(g, [[372, 700], [372, 820]], 1553, 7, 1);
    // the near ground: dark grass with crimson growth
    vgrad(g, 0, 900, W, 180, [[0, '#121628'], [1, '#080a14']]);
    for (let i = 0; i < 260; i++) { const x = R() * W, y = 905 + R() * 175, h = 14 + R() * 40 * (y - 880) / 200, cr = R() < .07; g.strokeStyle = cr ? (R() < .5 ? CRIMSON.deep : mix(CRIMSON.deep, CRIMSON.f, .35)) : (R() < .5 ? '#1a2a32' : '#26363e'); g.lineWidth = 1.6 + R() * 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (R() - .5) * 14, y - h * .6, x + (R() - .5) * 26, y - h); g.stroke(); }
    // the leaning pole: weathered dark wood, the finial broken off
    g.save(); g.translate(BOX.x, BOX.y); g.rotate(LEAN); g.translate(-BOX.x, -BOX.y);
    cel(g, [[BOX.x - 8, BOX.y - 26, 1], [BOX.x - 3, BOX.y - 40, 1], [BOX.x + 6, BOX.y - 30, 1], [BOX.x + 8, BOX.y - 22, 1], [BOX.x + 10, H + 60, 1], [BOX.x - 10, H + 60, 1]], { f: '#2a2a3a', s: '#14141f', so: [-4, 0], h: '#8a96c8', ho: [3, 0], l: '#0e0f1c', lw: 2.4 });
    g.restore();
    return { c, e: ec };
  });
}
function plate(S, P) {
  S.g.drawImage(P.c, 0, 0);
  S.e.save(); S.e.globalCompositeOperation = 'lighter'; S.e.drawImage(P.e, 0, 0, W, H); S.e.restore();
}

// ———————————————— the tableau ————————————————
export default function ruins(S) {
  const { t, g, e } = S;
  if (t < T.bannerTorn) {   // the golden banner in morning sunlight
    plate(S, dayPlate());
    celLayer(S, L => banner(L, BOX.x, BOX.y, BOX.w, BOX.h, { P: PAL.golden, t: q12(t), wind: .6, seed: 7 }));
    particles(g, e, 'petal', { n: 18, seed: 41, t: t - 60, vx: -60, vy: 40, size: [7, 14], col: '#ffd6e2', col2: '#ef9cb6', a: .9, sway: 24, spin: 1.1 });
    flare(e, SUN[0], SUN[1], .9, '#ffe2b0');
    return { haloTint: [1, .72, .4], bloom: .55 };
  }
  if (t < T.throne0) {      // the same banner torn, faded, mossed, on a leaning pole among ruins under the moon
    plate(S, nightPlate());
    celLayer(S, L => { L.save(); L.translate(BOX.x, BOX.y); L.rotate(LEAN); L.translate(-BOX.x, -BOX.y); banner(L, BOX.x, BOX.y, BOX.w, BOX.h, { P: PAL.moon, t: q12(t) * .7, wind: .35, torn: 1, moss: true, seed: 7 }); L.restore(); });
    fogBand(g, 880, 160, '#5a6898', .16, t, 10, 17);
    particles(g, e, 'ash', { n: 34, seed: 43, t, vx: 14, vy: 22, size: [3, 6], col: '#9aa2c0', a: .7, sway: 16, spin: 1.4 });
    particles(g, e, 'dust', { n: 30, seed: 44, t, vx: 6, vy: -3, size: [2, 5], col: '#c8d4ff', a: .55, glow: true, sway: 12 });
    return { haloTint: [.56, .54, 1.0], sat: .92, tint: [.95, .97, 1.06], shadowTint: [.06, .05, .14], bloom: .7 };
  }
  if (t < T.throneBroken) { // the golden throne, the long lens of T06's court
    drawCourt(S, CAMS.throne, { state: 'day', t, glare: .55 });
    return { haloTint: [1, .62, .28], bloom: .45 };
  }
  // ages later: the same view in ruin, pale moonlight, the moon in the broken sunburst; dust and ash drifting. The long
  // lens would blow the moon's glow up into an overcast day: the glare and the bloom are held down (as the day's are)
  drawCourt(S, CAMS.throne, { state: 'ruin', t, dust: .8, glare: .35 });
  particles(g, e, 'ash', { n: 30, seed: 45, t, vx: 10, vy: 26, size: [3, 6], col: '#9aa2c0', a: .6, sway: 14, spin: 1.2 });
  fogBand(g, 860, 150, '#6a78a8', .14 + .04 * seg(t, T.throneBroken, 72.6), t, 8, 19);
  return { haloTint: [.56, .54, 1.0], sat: .9, tint: [.95, .97, 1.06], shadowTint: [.06, .05, .14], bloom: .4 };
}

// build the plates and the court's day and ruin kits at load, and warm them with one off-screen draw of each drawing of
// the shot (the banner by day, torn by night, the throne by day, in ruin), so no first frame pays for them
{ const [, wg] = canvas(W, H), [, we] = canvas(W, H), T0 = 68.6, T1 = 72.6;
  for (const t of [T.banner0, T.bannerTorn, T.throne0, T.throneBroken]) ruins({ t, lt: t - T0, u: (t - T0) / (T1 - T0), t0: T0, t1: T1, g: wg, e: we, name: 'ruins', texts: [] }); }
