// The Awakening Grounds by night (T17, The Awakening) and the waking wanderer.
// World coordinates are the game's own first frame at 1920×1080 (its 384×216 spawn frame ×5): the ground line at
// y 880, the ruined pillar at x 240–400, the grave with its cross and crow at x 600, the great tree's trunk at x 940,
// the wanderer lying at x 750–1040 (head east), the lantern at x ~1066, the mausoleum at x 1490–1790 with the far
// spire behind it, the moon upper right. A camera { x, y, z, fx, fy } is an offset in main-plane px from that frame
// plus a zoom about the screen point (fx, fy); every multiplane layer moves by its own factor (PAR) and zooms by
// 1 + (z − 1)·factor, so at { x: 0, y: 0, z: 1 } all layers land exactly on the game's framing (the hand-over to play).
// Painted plates are pairs (colour + a half-resolution emissive canvas holding the layer's black silhouette and its
// own lights), built once through asset(); per frame they are only slid and scaled.
// The moon lights everything from the upper right and from behind: faces toward the camera are in its shadow, edges
// toward it carry a cold rim. The only warm light is the lantern's.
import { W, H, canvas, TAU, path, cel, line, ribbon, rgba, mix, rng, airbrush, vgrad } from '../cel.js';
import { PAL, AMBER } from '../pal.js';
import { asset } from '../assets.js';
import { celLayer } from '../layer.js';
import { particles, fogBand } from '../fx.js';
import { lantern, lanternFlame } from './props.js';
import { knight } from './knight.js';

export const GROUND_Y = 880;
export const MOON = { x: 1650, y: 196, r: 98 };
// multiplane factors: how far each layer slides (and zooms) for one unit of camera move on the main plane
export const PAR = { sky: .2, cloud: .38, far: .55, mid: .78, main: 1, fore: 1.15, near: 1.32 };
export const FIG = { x: 868, y: 884 };                       // the wanderer's origin: the ground under the body's middle
export const LANTERN = { x: 1070, y: 836, s: 64, rot: .08 };  // props.lantern(): the ring's top, size, lean (its base at y 900, set down among the roots)
export const CROW = { x: 598, y: 767 };                       // the crow's feet, on the gravestone's top
export const CYCLE = 6;                                       // drawings per wind cycle (6: a calm night), stepped on twos

// Feilheim by night: cold slate and indigo, moon silver, crimson grass and leaves (the corruption), ember warmth
const C = {
  stone: { hi: '#8e98c6', lit: '#56608e', mid: '#363c64', dark: '#242846', deep: '#15172a', line: '#0e1028', joint: '#161830' },
  bark: { deep: '#09070f', dark: '#120f1e', mid: '#1c182c', lit: '#2e2c4c', rim: '#6c78b0' },
  grass: ['#1a0512', '#2a0819', '#3e0c22', '#56122c', '#721a34'], grassLit: '#b0526c',
  fog: '#848cbc', ink: '#0e0c26',
};
const LIGHT = [.6, -.8];   // toward the moon, for painted masses
const cres = (P, d) => { const Q = new Path2D(); Q.addPath(P); Q.addPath(P, new DOMMatrix().translate(d[0], d[1])); return Q; };
const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = u => Math.max(0, Math.min(1, u));
const norm = (x, y) => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };

// ——— plates ———
// A world-space plate covering [x, y, x + w, y + h]: a colour canvas and (ek > 0) a reduced emissive canvas.
function plate(x, y, w, h, ek = .5) {
  const [c, g] = canvas(w, h); g.translate(-x, -y);
  if (!ek) return { c, g, x, y, w, h };
  const [ec, e] = canvas(Math.ceil(w * ek), Math.ceil(h * ek)); e.scale(ek, ek); e.translate(-x, -y);
  return { c, g, ec, e, x, y, w, h };
}
// the plate's silhouette, in black, into its emissive canvas (call before adding the plate's own lights)
function stamp(P, a = 1) {
  const e = P.e; e.save(); e.setTransform(1, 0, 0, 1, 0, 0); e.globalAlpha = a;
  e.drawImage(P.c, 0, 0, P.ec.width, P.ec.height);
  e.globalAlpha = 1; e.globalCompositeOperation = 'source-in'; e.fillStyle = '#000'; e.fillRect(0, 0, P.ec.width, P.ec.height); e.restore();
}
function soften(P, px) {
  const [t, tg] = canvas(P.w, P.h); tg.drawImage(P.c, 0, 0);
  const g = P.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, P.w, P.h); g.filter = `blur(${px}px)`; g.drawImage(t, 0, 0); g.restore();
}

// A scalloped blob: n bumps bulging outward round an ellipse (cloud puffs, moss, the moon's seas).
function scallop(cx, cy, rx, ry, R, o = {}) {
  const n = o.n ?? Math.max(6, Math.round((rx + ry) / (o.bump ?? 10))), rot = o.rot ?? 0, jit = o.jit ?? .22, bulge = o.bulge ?? .42;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i + (R() - .5) * .5) / n * TAU, k = 1 + (R() - .5) * 2 * jit, px = Math.cos(a) * rx * k, py = Math.sin(a) * ry * k;
    pts.push([cx + px * Math.cos(rot) - py * Math.sin(rot), cy + px * Math.sin(rot) + py * Math.cos(rot)]);
  }
  const p = new Path2D(); p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const A = pts[i], B = pts[(i + 1) % n], mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
    let dx = mx - cx, dy = my - cy; const d = Math.hypot(dx, dy) || 1, L = Math.hypot(B[0] - A[0], B[1] - A[1]) * bulge * (.7 + R() * .6);
    p.quadraticCurveTo(mx + dx / d * L, my + dy / d * L, B[0], B[1]);
  }
  p.closePath(); return p;
}
// Paint a union of shapes as one painted mass, the way a background painter blocks in a cloud or a tree: a base tone,
// then the shadow side and the lit side found by sliding the whole silhouette toward / away from the light.
// paths: Path2D[] in world px (any overlap); o.box = [x, y, w, h]; o.floor = cut everything below this y; o.tones =
// [{ c (colour, or fn(ctx) → a style in world px), cut: [dx, dy] (the silhouette shifted by this is removed: shifted
// toward the light it leaves the shadow side, away from it the lit side), a, blur }]. Returns the mask canvas (black).
function mass(g, paths, o) {
  const [x, y, w, h] = o.box.map(Math.round), [mc, m] = canvas(w, h), [lc, l] = canvas(w, h);
  m.translate(-x, -y); m.fillStyle = '#000'; for (const p of paths) m.fill(p);
  if (o.floor != null && o.floor < y + h) { m.globalCompositeOperation = 'destination-out'; m.fillRect(x, o.floor, w, y + h - o.floor); m.globalCompositeOperation = 'source-over'; }
  for (const T of o.tones) {
    if ((T.a ?? 1) <= 0) continue;
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, w, h); l.drawImage(mc, 0, 0);
    l.globalCompositeOperation = 'source-in'; l.setTransform(1, 0, 0, 1, -x, -y);
    l.fillStyle = typeof T.c === 'function' ? T.c(l) : T.c; l.fillRect(x, y, w, h);
    if (T.cut) { l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'destination-out'; l.drawImage(mc, T.cut[0], T.cut[1]); }
    g.save(); g.globalAlpha = T.a ?? 1; if (T.blur) g.filter = `blur(${T.blur}px)`; g.drawImage(lc, x, y); g.restore();
  }
  return mc;
}
// an ink outline just outside a mask canvas (one clean contour round a union of shapes)
function outline(g, mc, x, y, col, px = 1.4) {
  const [oc, o] = canvas(mc.width, mc.height);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; o.drawImage(mc, Math.cos(a) * px, Math.sin(a) * px); }
  o.globalCompositeOperation = 'destination-out'; o.drawImage(mc, 0, 0);
  o.globalCompositeOperation = 'source-in'; o.fillStyle = col; o.fillRect(0, 0, mc.width, mc.height);
  g.drawImage(oc, Math.round(x), Math.round(y));
}
// a tapered grass blade (or leaf) from its root (x, y): height h, tip lean (px per px of height), base width w
function blade(g, x, y, h, lean, w, col) {
  const tx = x + lean * h, ty = y - h, cx = x + lean * h * .25, cy = y - h * .62;
  g.fillStyle = col; g.beginPath(); g.moveTo(x - w / 2, y);
  g.quadraticCurveTo(cx - w * .35, cy, tx, ty); g.quadraticCurveTo(cx + w * .35, cy, x + w / 2, y); g.closePath(); g.fill();
}
// a tuft: blades fanned from one root; cols from back (dark) to front (lit); sway shifts every tip by the wind
function tuft(g, R, x, y, h, n, w, cols, lit, sway = 0, litP = .3) {
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) - .5 : 0, hh = h * (.55 + R() * .5) * (1 - Math.abs(u) * .4);
    const lean = u * .9 + (R() - .5) * .25 + .12 + sway * (.6 + hh / h * .5);
    const c = cols[Math.min(cols.length - 1, Math.floor(R() * cols.length))];
    blade(g, x + u * w * 2.2, y, hh, lean, w * (.7 + R() * .5), c);
    if (lit && R() < litP) blade(g, x + u * w * 2.2 + w * .2, y - hh * .35, hh * .62, lean * 1.04, w * .32, lit);
  }
}
// pointed leaves fanned from (x, y) round the direction a0, added to the Path2D p (every leaf is wound the same way,
// so a nonzero fill paints their union)
function spray(p, R, x, y, r, a0, spread = 2.3, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = a0 + (n > 1 ? (i / (n - 1) - .5) * spread : 0) + (R() - .5) * .5, L = r * (.55 + R() * .55), w = L * (.24 + R() * .12);
    const c = Math.cos(a), s = Math.sin(a), mx = x + c * L * .42, my = y + s * L * .42;
    p.moveTo(x, y); p.quadraticCurveTo(mx - s * w, my + c * w, x + c * L, y + s * L); p.quadraticCurveTo(mx + s * w, my - c * w, x, y); p.closePath();
  }
}
// One lobe of foliage at (x, y), radii rx × ry: a leafy silhouette painted as a mass (a base tone, its shadow side away
// from the moon, a lit band toward it), then leaf sprays catching the light, the brightest leaves, and a rim of single
// leaves on the lit edge. tone = { base, shade, band, mid, lit, rim }; o.hang: the lower leaves droop; o.leaf: leaf size.
function lobe(g, R, x, y, rx, ry, tone, o = {}) {
  const k = o.leaf ?? 1, la = Math.atan2(LIGHT[1], LIGHT[0]);
  const core = new Path2D(); core.ellipse(x, y, rx * .8, ry * .74, 0, 0, TAU);
  const edge = new Path2D(), lit = new Path2D(), hi = new Path2D(), rim = new Path2D();
  const n = Math.max(8, Math.round((rx + ry) * 3.3 / (17 * k)));
  for (let i = 0; i < n; i++) {
    const a = (i + R() * .6) / n * TAU, f = .76 + R() * .18, down = o.hang && Math.sin(a) > .2;
    spray(edge, R, x + Math.cos(a) * rx * f, y + Math.sin(a) * ry * f, (14 + R() * 10) * k * (down ? 1.25 : 1), down ? Math.PI / 2 + (R() - .5) * .9 : a + (R() - .5) * .6, 2.1, 4 + Math.floor(R() * 3));
  }
  const pad = 44 * k;
  mass(g, [core, edge], { box: [x - rx - pad, y - ry - pad, (rx + pad) * 2, (ry + pad) * 2], tones: [
    { c: tone.base },
    { c: tone.shade, cut: [LIGHT[0] * ry * .55, LIGHT[1] * ry * .55], a: .85 },
    { c: tone.band, cut: [-LIGHT[0] * ry * .32, -LIGHT[1] * ry * .32] },
  ] });
  const m = Math.round(rx * ry / (300 * k * k));
  for (let i = 0; i < m; i++) {
    const a = R() * TAU, r = Math.sqrt(R()), nx = Math.cos(a) * r, ny = Math.sin(a) * r, d = nx * LIGHT[0] + ny * LIGHT[1];
    if (d < .18 + R() * .3) continue;
    spray(d > .6 + R() * .25 ? hi : lit, R, x + nx * rx * .9, y + ny * ry * .88, (10 + R() * 9) * k, la + (R() - .5) * 2.2, 2.4, 3 + Math.floor(R() * 3));
  }
  for (let i = 0; i < n * .45; i++) {
    const a = la + (R() - .5) * 1.8, f = .88 + R() * .1;
    spray(rim, R, x + Math.cos(a) * rx * f, y + Math.sin(a) * ry * f, (7 + R() * 6) * k, a + (R() - .5) * .8, 1.5, 3);
  }
  g.fillStyle = tone.mid; g.fill(lit);
  g.fillStyle = tone.lit; g.fill(hi);
  if (tone.rim) { g.fillStyle = tone.rim; g.fill(rim); }
}
// moonlit crimson by how much a lobe faces the moon (0 in its shadow … 1 full on)
const leafTone = ex => ({
  base: mix('#1a0512', '#2c0a1d', ex), shade: '#0b0207', band: mix('#2a0919', '#55142f', ex),
  mid: mix('#370c21', '#6c1a37', ex), lit: mix('#481027', '#942b4a', ex),
  rim: ex > .45 ? mix('#5e1a36', '#cc6e8e', (ex - .45) / .55) : null,
});
// a ragged ridge line: fractal sines; returns y(x)
function ridgeFn(R, base, amp, oct = [[.004, 1], [.011, .45], [.029, .18], [.071, .07]]) {
  const ph = oct.map(() => R() * TAU);
  return x => base - amp * oct.reduce((s, [f, a], i) => s + a * Math.sin(x * f + ph[i]), 0) / oct.reduce((s, [, a]) => s + a, 0);
}

// ——— 1. the sky: gradient, moon and its glow, stars (p .2) ———
export function skyPlate() {
  return asset('fh.sky', () => {
    const X = -90, Y = -320, Wd = 2110, Hd = 1440, P = plate(X, Y, Wd, Hd), { g, e } = P, R = rng(1701), M = MOON;
    e.fillStyle = '#000'; e.fillRect(X, Y, Wd, Hd);
    vgrad(g, X, Y, Wd, Hd, [[0, '#03041a'], [.2, '#070b28'], [.4, '#0f163c'], [.58, '#1a2350'], [.72, '#2a3462'], [.82, '#3c4474'], [.92, '#4e5484'], [1, '#585c8c']]);
    airbrush(g, 600, 860, 1400, 300, '#4a2450', .24, 1);              // a violet breath low in the sky (the stained land)
    airbrush(g, M.x, M.y, 820, 680, '#2c3a7c', .4, 1);               // the moon's glow on the sky
    airbrush(g, M.x, M.y, 420, 400, '#4c5ca8', .34, 1);
    airbrush(g, M.x, M.y, 190, 190, '#8090d0', .3, 1);
    g.save(); g.filter = 'blur(10px)'; g.strokeStyle = rgba('#aab6ec', .07); g.lineWidth = 22; g.beginPath(); g.arc(M.x, M.y, 260, 0, TAU); g.stroke(); g.restore();
    // stars: denser high up, thinned and dimmed in the moon's glare; the bright few with a cross glint (also glowing)
    for (let i = 0; i < 680; i++) {
      const x = X + R() * Wd, y = Y + Math.pow(R(), 1.5) * Hd * .78;
      const dm = Math.hypot(x - M.x, y - M.y), near = Math.min(1, Math.max(0, (dm - M.r * 1.5) / 560));
      if (R() > .12 + .88 * near) continue;
      const big = R() < .045, r = big ? 1.2 + R() * .8 : .5 + R() * .7, a = (.25 + R() * .6) * (.3 + .7 * near) * Math.max(0, 1 - Math.max(0, y - 420) / 420);
      if (a <= .03) continue;
      const col = R() < .18 ? '#ffe8d4' : R() < .5 ? '#c8d6ff' : '#eef2ff';
      g.fillStyle = rgba(col, a); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      if (big) {
        for (const [ctx, k] of [[g, .5], [e, .7]]) {
          ctx.strokeStyle = rgba(col, a * k); ctx.lineWidth = .8; ctx.beginPath();
          ctx.moveTo(x - r * 5, y); ctx.lineTo(x + r * 5, y); ctx.moveTo(x, y - r * 5); ctx.lineTo(x, y + r * 5); ctx.stroke();
        }
        e.fillStyle = rgba(col, a * .8); e.beginPath(); e.arc(x, y, r * 1.5, 0, TAU); e.fill();
      }
    }
    // the moon: a pale silver disc (kept under the finish's bloom threshold so its seas survive), soft seas, small
    // craters, a cel-hard bright crescent on its upper right, a crisp limb
    const D = new Path2D(); D.arc(M.x, M.y, M.r, 0, TAU);
    const dg = g.createRadialGradient(M.x + M.r * .3, M.y - M.r * .3, M.r * .1, M.x, M.y, M.r * 1.04);
    dg.addColorStop(0, '#c6cbe2'); dg.addColorStop(.65, '#b0b6d4'); dg.addColorStop(1, '#9098c2');
    g.fillStyle = dg; g.fill(D);
    g.save(); g.clip(D);
    g.filter = 'blur(2.5px)'; g.fillStyle = rgba('#5e6694', .62);
    for (const [dx, dy, rx, ry, rot] of [[-.34, -.3, .3, .2, .3], [.0, -.46, .17, .11, 0], [.28, -.12, .24, .17, -.4], [-.12, .14, .3, .17, .2], [.36, .34, .15, .1, .5], [-.52, .1, .13, .2, 0], [.1, .5, .18, .09, .1], [-.3, .46, .12, .08, 0]])
      g.fill(scallop(M.x + dx * M.r, M.y + dy * M.r, rx * M.r, ry * M.r, R, { bump: 9, rot, jit: .3 }));
    g.filter = 'none';
    for (let k = 0; k < 16; k++) {
      const a = R() * TAU, rr = Math.sqrt(R()) * M.r * .82, cx = M.x + Math.cos(a) * rr, cy = M.y + Math.sin(a) * rr, cr = 1.6 + R() * 4.5;
      g.strokeStyle = rgba('#58608e', .55); g.lineWidth = 1.1; g.beginPath(); g.arc(cx, cy, cr, .6, 3.8); g.stroke();
      g.strokeStyle = rgba('#e2e6f6', .4); g.beginPath(); g.arc(cx, cy, cr, 3.8, 6.9); g.stroke();
    }
    g.fillStyle = rgba('#424a7c', .42); g.fill(cres(D, [M.r * .16, -M.r * .16]), 'evenodd');   // the soft shadow side
    g.fillStyle = '#e4e8f8'; g.fill(cres(D, [-6, 6]), 'evenodd');                             // the hard bright crescent
    g.restore();
    g.strokeStyle = rgba('#f4f6ff', .5); g.lineWidth = 1.3; g.stroke(D);
    // emissive: a modest disc and a wide soft glow (the finish blooms it; too much and the seas wash out)
    e.save(); e.globalCompositeOperation = 'lighter';
    const gr = e.createRadialGradient(M.x, M.y, M.r * 1.02, M.x, M.y, M.r * 4.2);
    gr.addColorStop(0, rgba('#b4c2f4', .2)); gr.addColorStop(.25, rgba('#8a9ae0', .09)); gr.addColorStop(1, rgba('#3a4a90', 0));
    e.fillStyle = gr; e.fillRect(M.x - M.r * 4.2, M.y - M.r * 4.2, M.r * 8.4, M.r * 8.4);
    e.fillStyle = rgba('#ffffff', .1); e.fill(cres(D, [-6, 6]), 'evenodd');
    e.restore();
    return P;
  });
}

// ——— 2. torn clouds (p .38, drifting east with the wind) ———
// A bank: flattened puffs on a common base, thick in the middle, torn into loose fragments at both ends, the higher
// (farther) puffs first and the lower ones over them; each lit from the moon's side, a silver rim only within ~500 px
// of the moon; strands trailing along the base. Composed opaque, then laid down with its alpha and a slight tilt
// (o.tilt, radians, about its centre); its mask (black) on the emissive dims the moon's glow behind it.
function cloudBank(g, e, R, x0, y0, len, th, o = {}) {
  const a = o.a ?? 1, cx = x0 + len / 2, cy = y0 - th * .5;
  const near = Math.max(0, 1 - Math.hypot(cx - MOON.x, cy - MOON.y) / 1250), [lx, ly] = norm(MOON.x - cx, MOON.y - cy - 260);
  const box = [x0 - len * .3, y0 - th * 2, len * 1.6, th * 2.8].map(Math.round);
  const [bc, b] = canvas(box[2], box[3]), [kc, k] = canvas(box[2], box[3]);
  b.translate(-box[0], -box[1]);
  const n = Math.max(3, Math.round(len / (th * 1.7))), puffs = [];
  for (let i = 0; i < n; i++) {
    const u = (i + .1 + R() * .8) / n, env = Math.pow(Math.sin(Math.PI * u), .7), torn = env < .55;
    const rx = len / n * (.6 + R() * .55) * (torn ? .55 : 1), ry = th * (.2 + .42 * env) * (.75 + R() * .5);
    puffs.push({ x: x0 + u * len + (torn ? (u < .5 ? -1 : 1) * R() * th : 0), y: y0 - ry * (.4 + R() * .5) + (torn ? R() * th * .3 : 0), rx, ry });
  }
  puffs.sort((p, q) => p.y - q.y);
  const tone = { body: mix('#181d40', '#1d2450', near), shade: '#0a0b20', lit: mix('#242b58', '#6e7cbd', near * near), rim: mix('#38427a', '#eef2ff', near) };
  const keep = (m, pb) => k.drawImage(m, Math.round(pb[0]) - box[0], Math.round(pb[1]) - box[1]);
  for (const p of puffs) {
    const P = scallop(p.x, p.y, p.rx, p.ry, R, { bump: Math.max(10, p.ry * (.5 + R() * .4)), bulge: .4, jit: .32 });
    const pb = [p.x - p.rx * 1.5, p.y - p.ry * 1.8, p.rx * 3, p.ry * 3.6];
    keep(mass(b, [P], { box: pb, floor: y0 + (R() - .3) * th * .15, tones: [
      { c: tone.body, blur: 1 },
      { c: tone.shade, cut: [lx * p.ry * .6, ly * p.ry * .6], a: .5, blur: 2.5 },
      { c: tone.lit, cut: [-lx * p.ry * .34, -ly * p.ry * .34], blur: .7 },
      { c: tone.rim, cut: [-lx * (1 + 2.5 * near), -ly * (1 + 2.5 * near)], a: clamp01((near - .6) / .3), blur: .4 },
    ] }), pb);
  }
  const strands = [];
  for (let i = 0; i < 2 + len / 240; i++) {
    const L = len * (.2 + R() * .45), xs = x0 - len * .2 + R() * len * .95, ys = y0 - 2 + R() * th * .3, t2 = 2.5 + R() * th * .07;
    const sp = []; for (let q = 0; q <= 8; q++) sp.push([xs + q / 8 * L, ys + Math.sin(q * .9 + i) * t2 * .5]);
    strands.push(path(ribbon(sp, u => t2 * Math.pow(Math.sin(Math.PI * u), .8))));
  }
  const sb = [x0 - len * .25, y0 - th, len * 1.5, th * 1.8];
  keep(mass(b, strands, { box: sb, tones: [{ c: tone.body, a: .85, blur: 1 }, { c: tone.lit, cut: [0, 2.2], a: .3 + .7 * near }] }), sb);
  const tilt = c => { c.translate(cx, cy); c.rotate(o.tilt ?? 0); c.translate(-cx, -cy); };
  g.save(); g.globalAlpha = a; tilt(g); g.drawImage(bc, box[0], box[1]); g.restore();
  if (e) { e.save(); e.globalAlpha = a * .9; tilt(e); e.drawImage(kc, box[0], box[1]); e.restore(); }
}
export function cloudPlate() {
  return asset('fh.clouds', () => {
    const X = -260, Y = -620, Wd = 2420, Hd = 1720, P = plate(X, Y, Wd, Hd), { g, e } = P, R = rng(4242);
    const S = [
      // [x0, base y, length, thickness, alpha, tilt]: fewer, larger banks of varied weight: the high decks (seen during
      // the crane), the moon's company (the only rimmed ones), the middle and low sky; the sky over the title's middle
      // (x 480–1440 between y 100 and 520) is left clear
      [-260, -330, 1250, 104, .85, -.02], [960, -300, 1150, 78, .8, .015], [380, -100, 820, 56, .75, -.012],
      [1220, 96, 640, 70, .85, -.025], [1600, 298, 620, 32, .9, .02],
      [-330, 540, 900, 124, .9, .018], [1460, 500, 900, 88, .9, -.015],
      [120, 668, 1000, 64, .85, -.01], [1100, 712, 1100, 50, .85, .012],
    ];
    for (const [x, y, len, th, a, tilt] of S) cloudBank(g, e, R, x, y, len, th, { a, tilt });
    return P;
  });
}

// ——— 3. the far land: ridges, the cathedral and its tall spire, forest lines, valley mist (p .55) ———
function cathedral(g, R) {
  // pale and blue with distance (aerial perspective), mist at its foot: far behind the mausoleum, never part of it
  const L = { hi: '#aab4e0', lit: '#7882b2', mid: '#5a6290', dark: '#4c5482', line: '#3e4676' };
  const base = 700, sx = 1592;
  // the nave beyond the mausoleum, east of it: buttresses, pinnacles, lancets (two still lit, ember)
  g.fillStyle = L.mid; g.beginPath(); g.moveTo(1640, base); g.lineTo(1640, 640); g.lineTo(1700, 610); g.lineTo(1960, 610); g.lineTo(1990, 640); g.lineTo(1990, base); g.closePath(); g.fill();
  for (let x = 1660; x < 1990; x += 46) {
    g.fillStyle = L.dark; g.fillRect(x - 6, 614, 12, base - 614);
    g.beginPath(); g.moveTo(x - 6, 616); g.lineTo(x, 580 - R() * 8); g.lineTo(x + 6, 616); g.fill();
    g.fillStyle = L.lit; g.fillRect(x + 3, 586, 2, base - 586);
  }
  for (let x = 1683; x < 1980; x += 46) {
    const lit = x > 1800 && x < 1900;
    g.fillStyle = lit ? '#d8884a' : '#3e4472';
    g.beginPath(); g.moveTo(x - 6, 672); g.lineTo(x - 6, 638); g.quadraticCurveTo(x, 624, x + 6, 638); g.lineTo(x + 6, 672); g.fill();
    if (lit) { g.fillStyle = '#f6c288'; g.fillRect(x - 1.5, 640, 3, 28); }
  }
  // the tower and its spire, a little west of the mausoleum's axis
  const tw = 22;
  g.fillStyle = L.mid; g.fillRect(sx - tw, 520, tw * 2, base - 520);
  g.fillStyle = L.lit; g.fillRect(sx + tw - 6, 520, 6, base - 520);
  g.fillStyle = L.dark; g.fillRect(sx - tw, 520, 8, base - 520);
  for (const yy of [520, 576]) { g.fillStyle = L.hi; g.fillRect(sx - tw - 3, yy, tw * 2 + 6, 2.5); g.fillStyle = L.line; g.fillRect(sx - tw - 3, yy + 2.5, tw * 2 + 6, 3); }
  for (const ox of [-10, 10]) { g.fillStyle = '#3e4472'; g.beginPath(); g.moveTo(sx + ox - 4, 566); g.lineTo(sx + ox - 4, 542); g.quadraticCurveTo(sx + ox, 533, sx + ox + 4, 542); g.lineTo(sx + ox + 4, 566); g.fill(); }
  for (const ox of [-tw, tw]) { g.fillStyle = ox > 0 ? L.lit : L.mid; g.beginPath(); g.moveTo(sx + ox - 5, 522); g.lineTo(sx + ox, 478); g.lineTo(sx + ox + 5, 522); g.fill(); }
  const top = 388, sw = 19;
  g.fillStyle = L.mid; g.beginPath(); g.moveTo(sx - sw, 522); g.lineTo(sx, top); g.lineTo(sx + sw, 522); g.closePath(); g.fill();
  g.fillStyle = L.lit; g.beginPath(); g.moveTo(sx + 3, 522); g.lineTo(sx, top + 6); g.lineTo(sx + sw, 522); g.closePath(); g.fill();
  g.fillStyle = L.hi; g.beginPath(); g.moveTo(sx + sw - 2.5, 522); g.lineTo(sx + .5, top + 4); g.lineTo(sx + sw, 522); g.fill();
  for (let k = 1; k < 9; k++) { const u = k / 9, y = 522 - (522 - top) * u, hw = sw * (1 - u); for (const s of [-1, 1]) { g.fillStyle = s > 0 ? L.hi : L.mid; g.beginPath(); g.arc(sx + s * (hw + 1.4), y, 1.9, 0, TAU); g.fill(); } }
  for (const y of [488, 452]) { g.fillStyle = L.dark; g.beginPath(); g.moveTo(sx - 5, y + 12); g.lineTo(sx, y); g.lineTo(sx + 5, y + 12); g.fill(); }
  g.strokeStyle = L.hi; g.lineWidth = 1.8; g.beginPath(); g.moveTo(sx, top + 2); g.lineTo(sx, top - 20); g.moveTo(sx - 5, top - 13); g.lineTo(sx + 5, top - 13); g.stroke();
  // the mist round its foot
  airbrush(g, 1700, 690, 420, 64, C.fog, .5, 1);
}
function conifers(g, R, x0, x1, yf, h0, h1, col, rimCol) {
  for (let x = x0; x < x1; x += 7 + R() * 14) {
    const h = h0 + R() * (h1 - h0), y = yf(x) + 6, w = h * (.16 + R() * .1);
    if (R() < .16) {   // a bare tree
      g.strokeStyle = col; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - .5) * 6, y - h * 1.1); g.stroke();
      for (let k = 0; k < 4; k++) { const yy = y - h * (.4 + k * .17), s = R() < .5 ? -1 : 1; g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + s * h * (.2 + R() * .15), yy - h * .18); g.stroke(); }
      continue;
    }
    g.fillStyle = col; g.beginPath(); g.moveTo(x - w, y);
    const tiers = 4 + Math.floor(R() * 3);
    for (let k = 0; k < tiers; k++) { const u = k / tiers, yy = y - h * u, ww = w * (1 - u * .85); g.lineTo(x - ww, yy); g.lineTo(x - ww * .45, yy - h / tiers * .4); }
    g.lineTo(x, y - h);
    for (let k = tiers - 1; k >= 0; k--) { const u = k / tiers, yy = y - h * u, ww = w * (1 - u * .85); g.lineTo(x + ww * .45, yy - h / tiers * .4); g.lineTo(x + ww, yy); }
    g.closePath(); g.fill();
    if (rimCol) { g.strokeStyle = rimCol; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w * .5, y - h * .45); g.stroke(); }
  }
}
export function farPlate() {
  return asset('fh.far', () => {
    const X = -200, Y = 330, Wd = 2420, Hd = 830, P = plate(X, Y, Wd, Hd), { g, e } = P, R = rng(909);
    const ridges = [
      { f: ridgeFn(R, 700, 56), top: '#3e467a', bot: '#5c6290', rim: '#7e88bc' },
      { f: ridgeFn(R, 748, 44), top: '#2e3566', bot: '#50568a', rim: '#6a76ae' },
      { f: x => ridgeFn(R, 794, 24)(x) - Math.max(0, 1 - Math.abs(x - 1700) / 560) * 96, top: '#232a56', bot: '#454c80', rim: '#5e6aa4' },
    ];
    ridges.forEach((rd, i) => {
      if (i === 1) cathedral(g, R);
      const pts = [[X, Y + Hd, 1]]; for (let x = X; x <= X + Wd; x += 12) pts.push([x, rd.f(x)]); pts.push([X + Wd, Y + Hd, 1]);
      const Pp = path(pts, true, .6);
      const gr = g.createLinearGradient(0, 660 + i * 40, 0, 880); gr.addColorStop(0, rd.top); gr.addColorStop(1, rd.bot);
      g.fillStyle = gr; g.fill(Pp);
      g.save(); g.clip(Pp); g.strokeStyle = rd.rim; g.lineWidth = 2; g.globalAlpha = .6; g.translate(-1.5, 1.5); g.stroke(Pp); g.restore();
      if (i === 0) conifers(g, R, X, X + Wd, rd.f, 10, 22, '#353d70', null);
      if (i === 1) conifers(g, R, X, X + Wd, rd.f, 16, 32, '#283060', '#5a66a0');
      if (i === 2) { conifers(g, R, X, 1440, rd.f, 22, 50, '#1c2248', '#4e5a96'); conifers(g, R, 1960, X + Wd, rd.f, 22, 46, '#1c2248', '#4e5a96'); }
      // mist pooled at each ridge's foot: the farther, the paler
      const fy = 760 + i * 36, fg = g.createLinearGradient(0, fy - 60, 0, fy + 50);
      fg.addColorStop(0, rgba(C.fog, 0)); fg.addColorStop(.6, rgba(C.fog, .42 - i * .06)); fg.addColorStop(1, rgba(C.fog, .1));
      g.fillStyle = fg; g.fillRect(X, fy - 60, Wd, 110);
    });
    airbrush(g, 1600, 790, 760, 80, '#a0a8d8', .22, 1);              // the moon's light lying on the mist below it
    stamp(P, .9);
    for (let x = 1683; x < 1980; x += 46) if (x > 1800 && x < 1900) { e.fillStyle = rgba('#ff9a3a', .75); e.beginPath(); e.arc(x, 655, 11, 0, TAU); e.fill(); }
    return P;
  });
}

// ——— 4. the graveyard behind: the meadow's far edge, an iron fence, small graves, dead trees, mist (p .78) ———
function deadTree(g, R, x, y, h, col, rim) {
  const twig = (x0, y0, a, len, w, d) => {
    if (d > 5 || len < 6) return;
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + Math.cos(a + .3) * len * .5, y0 + Math.sin(a + .3) * len * .5, x1, y1); g.stroke();
    if (rim && w > 2) { g.strokeStyle = rim; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + w * .4, y0); g.lineTo(x1 + w * .3, y1); g.stroke(); }
    const k = d < 2 ? 2 : 1 + (R() < .6 ? 1 : 0);
    for (let i = 0; i < k + 1; i++) twig(x1, y1, a + (R() - .5) * 1.3 + (i - k / 2) * .5, len * (.6 + R() * .2), w * .62, d + 1);
  };
  twig(x, y, -Math.PI / 2 + (R() - .5) * .2, h * .42, h * .055, 0);
}
export function midPlate() {
  return asset('fh.mid', () => {
    const X = -220, Y = 540, Wd = 2460, Hd = 620, P = plate(X, Y, Wd, Hd), { g } = P, R = rng(3131);
    const gy = ridgeFn(R, 850, 7);
    deadTree(g, R, 112, 858, 300, '#2c3262', '#5a66a0');
    deadTree(g, R, 1866, 860, 270, '#2c3262', '#5a66a0');
    deadTree(g, R, 1318, 855, 160, '#343a6a', '#606ca6');
    const stone = (x, h, w, kind) => {
      const y = gy(x) + 4;
      g.fillStyle = '#343a68';
      if (kind === 'x') { g.fillRect(x - 3, y - h, 6, h); g.fillRect(x - h * .32, y - h * .74, h * .64, 5); g.fillStyle = '#6a74ac'; g.fillRect(x + 1.5, y - h, 1.6, h); }
      else { g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h + w / 2); g.arc(x, y - h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w / 2, y); g.fill(); g.fillStyle = '#6a74ac'; g.fillRect(x + w / 2 - 2.5, y - h + w / 2, 2.5, h - w / 2); }
    };
    for (const [x, h, w, k] of [[452, 38, 20, 'g'], [508, 50, 0, 'x'], [700, 30, 18, 'g'], [1092, 44, 0, 'x'], [1148, 34, 22, 'g'], [1216, 56, 0, 'x'], [1390, 30, 20, 'g'], [1450, 42, 0, 'x'], [1840, 36, 20, 'g']]) stone(x, h, w, k);
    // the iron fence: posts with spear tips, two rails
    g.strokeStyle = '#262b52'; g.lineWidth = 3;
    for (const ry of [812, 840]) { g.beginPath(); for (let x = 1040; x <= 1910; x += 10) g.lineTo(x, ry + gy(x) - 850); g.stroke(); }
    for (let x = 1040; x <= 1910; x += 19) {
      const y = gy(x), tall = Math.round((x - 1040) / 19) % 4 === 0;
      g.strokeStyle = '#262b52'; g.lineWidth = tall ? 4 : 2.4; g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x, y - (tall ? 82 : 64)); g.stroke();
      g.fillStyle = '#262b52'; g.beginPath(); g.moveTo(x - 4, y - (tall ? 80 : 62)); g.lineTo(x, y - (tall ? 94 : 74)); g.lineTo(x + 4, y - (tall ? 80 : 62)); g.fill();
      g.strokeStyle = '#5a649a'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 1.2, y); g.lineTo(x + 1.2, y - (tall ? 80 : 62)); g.stroke();
    }
    // the meadow's far edge: crimson grass dulled by the mist
    const pts = [[X, Y + Hd, 1]]; for (let x = X; x <= X + Wd; x += 10) pts.push([x, gy(x)]); pts.push([X + Wd, Y + Hd, 1]);
    const gr = g.createLinearGradient(0, 836, 0, 900); gr.addColorStop(0, '#4a2c50'); gr.addColorStop(1, '#2a1432');
    g.fillStyle = gr; g.fill(path(pts));
    for (let i = 0; i < 700; i++) { const x = X + R() * Wd; tuft(g, R, x, gy(x) + 3 + R() * 10, 8 + R() * 10, 3, 1.6, ['#4a2446', '#5a2a4e', '#6a3054'], null); }
    const fg = g.createLinearGradient(0, 740, 0, 900); fg.addColorStop(0, rgba(C.fog, 0)); fg.addColorStop(.62, rgba(C.fog, .34)); fg.addColorStop(1, rgba(C.fog, .08));
    g.fillStyle = fg; g.fillRect(X, 740, Wd, 160);
    stamp(P, .85);
    return P;
  });
}

// ——— 5. the main plane: the great tree, the pillar, the grave, the mausoleum, the meadow (p 1) ———
// The tree's wood (trunk, limbs, branches) is one union painted as one mass, so the limbs grow out of the trunk with no
// seams; bark ridges follow the wood; the crown is built of leafy lobes over it.
function tree(g, R) {
  const B = C.bark;
  const trunk = path([
    [742, 904], [808, 895], [852, 880], [878, 856], [890, 818], [894, 760], [890, 696], [894, 628], [900, 566], [898, 510], [890, 470],
    [904, 440], [944, 428], [984, 438],
    [998, 470], [994, 520], [990, 578], [992, 642], [988, 710], [992, 772], [1000, 820], [1020, 856], [1060, 882], [1116, 896], [1164, 906],
  ], true, .8);
  const limbs = [
    [[[916, 476], [896, 420], [858, 362], [806, 310], [752, 266], [704, 226], [664, 182], [636, 130], [620, 70]], 56, 18],          // the west limb
    [[[972, 470], [990, 420], [1030, 364], [1084, 314], [1142, 268], [1196, 226], [1238, 182], [1268, 128], [1282, 70]], 54, 17],  // the east limb
    [[[944, 450], [940, 380], [950, 310], [944, 240], [956, 170], [950, 90]], 46, 16],                                             // the leader
    [[[806, 312], [776, 282], [756, 246], [746, 206], [744, 160]], 22, 8],
    [[[1142, 270], [1172, 238], [1190, 200], [1198, 158]], 20, 8],
    [[[858, 364], [826, 352], [798, 346], [776, 348]], 13, 5],                                                                      // a broken stub
    [[[1030, 366], [1062, 352], [1090, 350]], 12, 4],
    [[[704, 228], [676, 214], [650, 210]], 12, 5], [[[1196, 228], [1228, 214], [1256, 212]], 12, 5],
  ];
  const paths = [trunk, ...limbs.map(([sp, w0, w1]) => path(ribbon(sp, u => lerp(w0, w1, Math.pow(u, .75)))))];
  const box = [420, -80, 1100, 1000], L = LIGHT;
  const mc = mass(g, paths, { box, tones: [
    { c: B.mid },
    { c: B.dark, cut: [L[0] * 70, L[1] * 70] },          // the half away from the moon
    { c: B.lit, cut: [-L[0] * 15, -L[1] * 15] },         // the side toward it
    { c: B.rim, cut: [-L[0] * 3.2, -L[1] * 3.2] },       // its rim
  ] });
  // bark: long ridges and fissures that follow the trunk and spread into the roots, knots, the shade under the crown,
  // the dark root bowl; all clipped to the wood
  const [bc, b] = canvas(box[2], box[3]); b.translate(-box[0], -box[1]);
  for (let k = 0; k < 54; k++) {
    const u = R(), x0 = lerp(894, 996, u), pts = [];
    for (let y = 904; y > 380; y -= 16) {
      const spread = Math.max(0, (y - 800) / 100), xx = x0 + (x0 - 944) * spread * 1.9 + Math.sin(y * .021 + k) * 4;
      pts.push([xx + (R() - .5) * 2, y]);
    }
    const s = Math.floor(R() * pts.length * .7), sg = pts.slice(s, s + 4 + Math.floor(R() * 14));
    line(b, sg, u > .78 ? rgba(B.rim, .4) : u > .5 ? rgba(B.lit, .7) : rgba(B.deep, .9), 1 + R() * 2.6);
  }
  for (const [sp, w0] of limbs.slice(0, 5)) for (let k = 0; k < 4; k++) {   // a few ridges along the great limbs
    const off = (R() - .5) * .6, i0 = Math.floor(R() * 3), pts = [];
    for (let i = i0; i < Math.min(sp.length, i0 + 4 + Math.floor(R() * 3)); i++) {
      const a = sp[Math.max(0, i - 1)], c = sp[Math.min(sp.length - 1, i + 1)], [dx, dy] = norm(c[0] - a[0], c[1] - a[1]);
      pts.push([sp[i][0] - dy * w0 * .5 * off, sp[i][1] + dx * w0 * .5 * off]);
    }
    line(b, pts, off < 0 ? rgba(B.lit, .6) : rgba(B.deep, .9), 1.2 + R() * 1.4);
  }
  for (const [x, y, rx, ry] of [[922, 706, 9, 15], [966, 610, 7, 11], [926, 532, 6, 9]]) {
    b.fillStyle = B.deep; b.beginPath(); b.ellipse(x, y, rx, ry, 0, 0, TAU); b.fill();
    b.strokeStyle = rgba(B.rim, .7); b.lineWidth = 1.5; b.beginPath(); b.ellipse(x, y, rx + 2, ry + 2, 0, -1.2, .6); b.stroke();
  }
  airbrush(b, 960, 220, 640, 130, '#030207', .75, 1);                                                // in the crown's shade
  airbrush(b, 944, 900, 230, 60, '#040308', .8, 1);                                                  // the root bowl
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'destination-in'; b.drawImage(mc, 0, 0);
  g.drawImage(bc, box[0], box[1]);
  outline(g, mc, box[0], box[1], rgba(C.ink, .9), 1.3);
  crown(g, R);
}
// The crimson crown: one deep mass, then leafy lobes laid from the top down, so each lower lobe's moonlit top shows
// against the shadowed underside of the one above; ragged lobes hang along the lower edge.
function crown(g, R) {
  const cx = 960, cy = -120, RX = 610, RT = 400, RB = 330;
  const bottom = x => cy + RB * Math.pow(1 - Math.pow(Math.min(1, Math.abs(x - cx) / RX), 4), .25);
  const lobes = [];
  for (let gy = cy - RT, row = 0; gy < cy + RB; gy += 80, row++) for (let gx = cx - RX - 40 + (row % 2) * 70; gx < cx + RX + 40; gx += 140) {
    const x = gx + (R() - .5) * 70, y = gy + (R() - .5) * 40, rx = 110 + R() * 60, ry = 72 + R() * 34, dx = (x - cx) / RX;
    if (Math.abs(dx) > .97) continue;
    if (y < cy ? ((y - cy) / RT) ** 2 + dx * dx < .92 + .08 * Math.sin(x * .013 + 1.3) : y < bottom(x) - ry * .9) lobes.push({ x, y, rx, ry });
  }
  for (let x = cx - RX + 40; x < cx + RX - 30; x += 54 + R() * 40) lobes.push({ x, y: bottom(x) - 24 + R() * 30, rx: 44 + R() * 34, ry: 30 + R() * 18, hang: true });
  lobes.sort((a, b) => a.y - b.y);
  const back = new Path2D();
  for (const k of lobes) { back.moveTo(k.x + k.rx * .9, k.y); back.ellipse(k.x, k.y, k.rx * .9, k.ry * .85, 0, 0, TAU); }
  g.fillStyle = '#0a0207'; g.fill(back);
  for (const k of lobes) {
    const ex = clamp01(.5 + .45 * (k.x - cx) / RX - .5 * (k.y - cy) / RB) * (k.hang ? .7 : 1);
    lobe(g, R, k.x, k.y, k.rx, k.ry, leafTone(ex), { hang: k.hang });
  }
}
// stone helpers: block courses inside a clip, joints dark with a lit lower lip
function courses(g, R, x0, x1, y0, y1, h0, o = {}) {
  for (let y = y1, row = 0; y > y0; row++) {
    const h = h0 * (.8 + R() * .4), yt = Math.max(y0, y - h);
    g.strokeStyle = o.joint ?? C.stone.joint; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, yt); g.lineTo(x1, yt); g.stroke();
    g.strokeStyle = rgba(o.lip ?? C.stone.lit, o.lipA ?? .25); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, yt + 2); g.lineTo(x1, yt + 2); g.stroke();
    let x = x0 + (row % 2 ? (o.bw ?? 60) * .5 : 0) + (R() - .5) * 10;
    while (x < x1) {
      x += (o.bw ?? 60) * (.75 + R() * .5); if (x >= x1 - 6) break;
      g.strokeStyle = o.joint ?? C.stone.joint; g.lineWidth = 2; g.beginPath(); g.moveTo(x, yt); g.lineTo(x, y); g.stroke();
      if (R() < .3) { g.fillStyle = rgba(C.stone.deep, .3); g.fillRect(x - 16 - R() * 22, yt + 3, 14 + R() * 22, h - 6); }
      else if (R() < .2) { g.fillStyle = rgba(C.stone.lit, .1); g.fillRect(x - 16 - R() * 22, yt + 3, 14 + R() * 22, h - 6); }
    }
    y = yt;
  }
}
function crack(g, R, x, y, len, a0) {
  const pts = [[x, y]]; let a = a0;
  for (let i = 0; i < len / 12; i++) { a += (R() - .5) * 1.1; x += Math.cos(a) * 12; y += Math.sin(a) * 12; pts.push([x, y]); }
  line(g, pts, C.stone.deep, 1.8); line(g, pts.map(([px, py]) => [px + 1.4, py + 1]), rgba(C.stone.lit, .4), .9);
}
function vine(g, R, x, y, h, dir = 1, n = 30) {   // a crimson creeper climbing a wall, in the stone's shade
  let px = x, py = y; const pts = [[px, py]];
  for (let i = 0; i < n; i++) { px += (R() - .5) * 10 + dir * 1.2; py -= h / n; pts.push([px, py]); }
  line(g, pts, '#1c0812', 2);
  for (let i = 0; i < n * 2; i++) {
    const [vx, vy] = pts[Math.floor(R() * pts.length)], s = 3 + R() * 4.5, a = R() * TAU;
    g.save(); g.translate(vx + (R() - .5) * 14, vy + (R() - .5) * 10); g.rotate(a);
    g.fillStyle = R() < .25 ? '#4a1028' : R() < .5 ? '#34091c' : '#220614'; g.beginPath(); g.ellipse(0, 0, s, s * .6, 0, 0, TAU); g.fill();
    if (R() < .2) { g.fillStyle = '#6e1e3a'; g.beginPath(); g.ellipse(s * .3, -s * .2, s * .45, s * .2, 0, 0, TAU); g.fill(); }
    g.restore();
  }
}
function moss(g, R, x0, x1, y, h) {
  for (let i = 0; i < (x1 - x0) / 5; i++) { const x = x0 + R() * (x1 - x0); g.fillStyle = R() < .5 ? '#1c262e' : '#2c1424'; g.beginPath(); g.ellipse(x, y - R() * h, 3 + R() * 6, 2 + R() * 3, 0, 0, TAU); g.fill(); }
}
function pillar(g, R) {
  const S = C.stone, xl = 244, xr = 370, sd = 26, base = 884;
  const top = [[xl, 92, 1], [xl + 18, 78, 1], [xl + 40, 86, 1], [xl + 58, 70, 1], [xl + 76, 96, 1], [xl + 96, 104, 1], [xl + 110, 128, 1], [xr, 140, 1], [xr + sd, 128, 1]];
  const front = [[xl, base, 1], ...top.slice(0, 8), [xr, base, 1]];
  const side = [[xr, 140, 1], [xr + sd, 128, 1], [xr + sd, base - 6, 1], [xr, base, 1]];
  // the east face, toward the moon
  const SP = path(side);
  let gr = g.createLinearGradient(0, 120, 0, base); gr.addColorStop(0, S.hi); gr.addColorStop(.3, S.lit); gr.addColorStop(1, mix(S.lit, S.dark, .6));
  g.fillStyle = gr; g.fill(SP);
  g.save(); g.clip(SP); courses(g, R, xr, xr + sd, 130, base, 62, { bw: 200, joint: '#2e3458', lip: S.hi, lipA: .35 }); g.restore();
  // the front face, in the moon's shadow (the moon is beyond the scene)
  const FP = path(front);
  gr = g.createLinearGradient(0, 80, 0, base); gr.addColorStop(0, '#2e345c'); gr.addColorStop(.5, '#23284a'); gr.addColorStop(1, '#171a32');
  g.fillStyle = gr; g.fill(FP);
  g.save(); g.clip(FP);
  airbrush(g, xr, 260, 60, 380, '#3a4272', .3, 1);
  courses(g, R, xl, xr, 80, base, 62, { bw: 66, joint: '#10122a', lipA: .18 });
  for (let i = 0; i < 16; i++) { const x = xl + R() * (xr - xl); g.fillStyle = rgba(S.deep, .22 + R() * .2); g.fillRect(x, 120 + R() * 380, 2 + R() * 6, 60 + R() * 200); }
  g.fillStyle = rgba(S.lit, .6); g.fill(cres(FP, [-3, 0]), 'evenodd');                                          // the east arris catching the moon
  g.restore();
  const pl = [[xl - 16, base, 1], [xl - 16, 818, 1], [xl - 8, 810, 1], [xl - 8, 800, 1], [xr + 8, 800, 1], [xr + 8, 810, 1], [xr + 16, 818, 1], [xr + 16, base, 1]];
  cel(g, path(pl), { f: S.dark, s: S.deep, so: [6, -2], h: S.mid, ho: [-3, 4], l: S.line, lw: 2 });
  g.fillStyle = S.lit; g.fillRect(xl - 8, 800, xr - xl + 16, 2.5); g.fillRect(xl - 16, 818, xr - xl + 32, 2);
  g.fillStyle = S.deep; g.fillRect(xl - 8, 811, xr - xl + 16, 5);
  const sc = [[xl - 10, 486, 1], [xr + sd + 10, 480, 1], [xr + sd + 10, 504, 1], [xl - 10, 506, 1]];
  cel(g, path(sc), { f: S.dark, s: S.deep, so: [0, -7], h: S.lit, ho: [0, 5], l: S.line, lw: 2 });
  for (let x = xl - 4; x < xr + sd; x += 14) { g.fillStyle = S.deep; g.fillRect(x, 506, 8, 7); g.fillStyle = S.mid; g.fillRect(x + 6, 506, 2, 7); }
  g.fillStyle = rgba(S.deep, .6); g.fillRect(xl, 513, xr - xl, 10);
  const nx = (xl + xr) / 2, niche = [[nx - 30, 440, 1], [nx - 30, 330], [nx, 284, 1], [nx + 30, 330], [nx + 30, 440, 1]];
  const NP = path(niche, true, .9);
  g.fillStyle = '#0a0b1e'; g.fill(NP);
  g.save(); g.clip(NP); airbrush(g, nx + 20, 340, 40, 80, '#222850', .5, 1); g.restore();
  g.strokeStyle = S.lit; g.lineWidth = 2; g.save(); g.clip(cres(NP, [-3, 0])); g.stroke(NP); g.restore();
  line(g, [[nx - 34, 444], [nx + 34, 444]], S.mid, 3); line(g, [[nx - 34, 448], [nx + 34, 448]], S.deep, 3);
  g.strokeStyle = S.line; g.lineWidth = 2; g.stroke(NP);
  crack(g, R, xl + 70, 104, 260, 1.4); crack(g, R, xl + 30, 560, 140, 1.7); crack(g, R, xr - 10, 660, 90, 2.2);
  g.strokeStyle = S.line; g.lineWidth = 2.2; g.stroke(FP); g.stroke(SP);
  line(g, top.slice(0, 9).map(([x, y]) => [x, y + 1.5]), S.hi, 2.5);                                         // the broken top in the moonlight
  cel(g, path([[xl + 70, 92, 1], [xl + 112, 70, 1], [xl + 128, 98, 1], [xl + 88, 116, 1]]), { f: S.dark, s: S.deep, so: [5, -4], h: S.hi, ho: [-3, 3], l: S.line, lw: 2 });
  for (const [x, w, h] of [[214, 40, 24], [404, 34, 18], [430, 22, 12]]) cel(g, path([[x, base + 4, 1], [x + 4, base - h, 1], [x + w * .6, base - h - 6, 1], [x + w, base - h * .4, 1], [x + w, base + 4, 1]]), { f: S.dark, s: S.deep, so: [5, -3], h: S.lit, ho: [-3, 3], l: S.line, lw: 1.8 });
  vine(g, R, xl + 4, base - 20, 420, .3, 34); vine(g, R, xl + 40, base - 40, 180, -.2, 16);
  moss(g, R, xl - 14, xr + sd, base - 4, 30);
}
function grave(g, R) {
  const S = C.stone, cx = 600, base = 886, w = 76, h = 118;
  g.save(); g.translate(cx, base); g.rotate(-.06);
  const face = path([[-w / 2, 0, 1], [-w / 2, -h + w / 2], [-w * .36, -h + 6], [0, -h - 8], [w * .36, -h + 6], [w / 2, -h + w / 2], [w / 2, 0, 1]], true, .9);
  g.save(); g.translate(10, -3); cel(g, face, { f: S.lit, s: S.mid, so: [4, 0], l: S.line, lw: 2 }); g.restore();   // its moonlit side
  const gr = g.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, '#323a64'); gr.addColorStop(.6, '#262b4c'); gr.addColorStop(1, '#191c34');
  cel(g, face, { f: gr, l: S.line, lw: 2.2 });
  g.save(); g.clip(face);
  const crs = path([[-6, -96, 1], [6, -96, 1], [6, -78, 1], [22, -78, 1], [22, -66, 1], [6, -66, 1], [6, -26, 1], [-6, -26, 1], [-6, -66, 1], [-22, -66, 1], [-22, -78, 1], [-6, -78, 1]]);
  cel(g, crs, { f: '#363e66', s: S.deep, so: [3, -3], h: S.lit, ho: [-2, 2], l: rgba(S.line, .8), lw: 1.4 });
  for (const y of [-16, -9]) line(g, [[-24, y], [24, y]], rgba(S.deep, .7), 1.6);
  for (let i = 0; i < 7; i++) { g.fillStyle = rgba(S.deep, .3); g.fillRect(-w / 2 + R() * w, -h + R() * 40, 2 + R() * 4, 30 + R() * 60); }
  g.fillStyle = rgba(S.hi, .55); g.fill(cres(face, [-2.5, 2]), 'evenodd');
  moss(g, R, -w / 2, w / 2, -2, 26);
  g.restore();
  g.restore();
}
function mausoleum(g, R) {
  const S = C.stone, xl = 1500, xr = 1780, cx = 1640, base = 884, eave = 692, apex = 588;
  const gr = (y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  const side = path([[xl - 14, base, 1], [xl - 14, eave + 14, 1], [xl, eave, 1], [xl, base, 1]]);
  g.fillStyle = S.deep; g.fill(side); g.strokeStyle = S.line; g.lineWidth = 2; g.stroke(side);
  // the front, in the moon's shadow; its east edges catch the rim
  const wall = path([[xl, base, 1], [xl, eave, 1], [xr, eave, 1], [xr, base, 1]]);
  g.fillStyle = gr(eave, base, '#2a3054', '#181b34'); g.fill(wall);
  g.save(); g.clip(wall); courses(g, R, xl, xr, eave, base, 34, { bw: 52, joint: '#10122a', lipA: .16 }); airbrush(g, xr - 30, eave + 40, 120, 140, '#4a5488', .22, 1); g.restore();
  const gab = path([[xl - 10, eave + 4, 1], [cx, apex, 1], [xr + 10, eave + 4, 1]]);
  g.fillStyle = gr(apex, eave, '#2c335a', '#20254a'); g.fill(gab);
  g.save(); g.clip(gab); courses(g, R, xl, xr, apex, eave, 26, { bw: 46, joint: '#10122a', lipA: .16 }); g.restore();
  for (const s of [-1, 1]) {   // the raking copings, crockets along them
    const x0 = cx, y0 = apex - 4, x1 = s < 0 ? xl - 20 : xr + 20, y1 = eave + 6, ny = -12;
    const cp = path([[x0, y0 + ny, 1], [x1, y1 + ny, 1], [x1, y1 + 4, 1], [x0, y0 + 6, 1]]);
    cel(g, cp, { f: s > 0 ? S.mid : S.dark, s: S.deep, so: [0, -4], h: S.hi, ho: [0, 3], l: S.line, lw: 2 });
    for (let k = 1; k < 6; k++) {
      const u = k / 6, x = lerp(x0, x1, u), y = lerp(y0 + ny, y1 + ny, u);
      cel(g, path([[x - 5, y + 2], [x - 4, y - 8], [x + 3 * s, y - 12], [x + 6 * s, y - 6], [x + 2 * s, y - 4], [x + 4, y + 2]]), { f: s > 0 ? S.lit : S.mid, s: S.dark, so: [2, -1], l: S.line, lw: 1.5 });
    }
  }
  const oc = new Path2D(); for (const [dx, dy] of [[0, -11], [11, 0], [0, 11], [-11, 0]]) { oc.moveTo(cx + dx + 11, 650 + dy); oc.arc(cx + dx, 650 + dy, 11, 0, TAU); }
  g.fillStyle = '#080a1c'; g.fill(oc); g.strokeStyle = S.mid; g.lineWidth = 2; g.stroke(oc);
  g.strokeStyle = S.line; g.lineWidth = 1.2; g.beginPath(); g.arc(cx, 650, 26, 0, TAU); g.stroke();
  cel(g, path([[cx - 4, apex - 6, 1], [cx - 4, apex - 40, 1], [cx - 14, apex - 40, 1], [cx - 14, apex - 50, 1], [cx - 4, apex - 50, 1], [cx - 4, apex - 62, 1], [cx + 4, apex - 62, 1], [cx + 4, apex - 50, 1], [cx + 14, apex - 50, 1], [cx + 14, apex - 40, 1], [cx + 4, apex - 40, 1], [cx + 4, apex - 6, 1]]),
    { f: S.dark, s: S.deep, so: [3, -2], h: S.hi, ho: [-2, 1], l: S.line, lw: 1.8 });
  cel(g, path([[xl - 16, eave - 2, 1], [xr + 16, eave - 2, 1], [xr + 16, eave + 14, 1], [xl - 16, eave + 14, 1]]), { f: S.dark, s: S.deep, so: [0, -6], h: S.lit, ho: [0, 4], l: S.line, lw: 2 });
  for (const [bx, lit] of [[xl + 4, false], [xr - 4, true]]) {   // buttresses and their pinnacles
    const b = path([[bx - 17, base, 1], [bx - 17, eave + 40, 1], [bx - 12, eave + 20, 1], [bx + 12, eave + 20, 1], [bx + 17, eave + 40, 1], [bx + 17, base, 1]]);
    cel(g, b, { f: lit ? S.dark : '#1c2040', s: S.deep, so: [6, 0], h: lit ? S.lit : S.mid, ho: [-5, 0], l: S.line, lw: 2 });
    for (const y of [780, 830]) { g.fillStyle = lit ? S.lit : S.mid; g.fillRect(bx - 17, y, 34, 2.5); g.fillStyle = S.deep; g.fillRect(bx - 17, y + 2.5, 34, 4); }
    const pin = path([[bx - 11, eave + 22, 1], [bx - 9, eave - 30, 1], [bx, eave - 72, 1], [bx + 9, eave - 30, 1], [bx + 11, eave + 22, 1]]);
    cel(g, pin, { f: S.dark, s: S.deep, so: [4, 0], h: lit ? S.hi : S.lit, ho: [-3, 0], l: S.line, lw: 1.8 });
    for (let k = 0; k < 4; k++) { const y = eave - 20 - k * 13, ww = 9 - k * 2; for (const s of [-1, 1]) { g.fillStyle = s > 0 && lit ? S.hi : S.lit; g.beginPath(); g.arc(bx + s * ww, y, 2.4, 0, TAU); g.fill(); } }
  }
  for (const bx of [1556, 1724]) {   // blind lancets
    const bl = path([[bx - 13, 838, 1], [bx - 13, 742], [bx, 718, 1], [bx + 13, 742], [bx + 13, 838, 1]], true, .9);
    g.fillStyle = '#121530'; g.fill(bl); g.save(); g.clip(bl); g.fillStyle = S.deep; g.fill(cres(bl, [-4, 3]), 'evenodd'); g.restore();
    g.strokeStyle = S.line; g.lineWidth = 1.8; g.stroke(bl); line(g, [[bx - 15, 840], [bx + 15, 840]], S.mid, 2.5);
  }
  for (let k = 0; k < 3; k++) {   // the stepped portal arch
    const dw = 56 - k * 9, top = 700 + k * 9, spr = 764;
    const arch = path([[cx - dw, base - 34, 1], [cx - dw, spr], [cx, top, 1], [cx + dw, spr], [cx + dw, base - 34, 1]], true, .92);
    g.fillStyle = k === 0 ? S.dark : k === 1 ? '#1e2244' : '#191c3a'; g.fill(arch);
    g.save(); g.clip(arch); g.fillStyle = S.deep; g.fill(cres(arch, [6, -2]), 'evenodd'); g.fillStyle = S.lit; g.globalAlpha = .7; g.fill(cres(arch, [-2.5, 2]), 'evenodd'); g.restore();
    g.strokeStyle = S.line; g.lineWidth = 1.8; g.stroke(arch);
  }
  const door = path([[cx - 28, base - 34, 1], [cx - 28, 772], [cx, 728, 1], [cx + 28, 772], [cx + 28, base - 34, 1]], true, .92);
  g.fillStyle = gr(728, base, '#03040a', '#080914'); g.fill(door);
  g.save(); g.clip(door); airbrush(g, cx + 6, 830, 30, 40, '#1a1730', .6, 1);
  g.strokeStyle = '#20243e'; g.lineWidth = 2; for (let x = cx - 24; x < cx + 6; x += 8) { g.beginPath(); g.moveTo(x, 760); g.lineTo(x, base - 34); g.stroke(); }
  g.beginPath(); g.moveTo(cx - 26, 790); g.lineTo(cx + 4, 786); g.stroke(); g.restore();
  g.strokeStyle = S.line; g.lineWidth = 2.2; g.stroke(door);
  for (const [x0, x1, y0, y1, f] of [[xl - 30, xr + 30, base - 34, base - 18, S.dark], [xl - 40, xr + 40, base - 18, base + 2, '#1c2040']]) {
    cel(g, path([[x0, y1, 1], [x0, y0, 1], [x1, y0, 1], [x1, y1, 1]]), { f, s: S.deep, so: [0, -5], h: S.mid, ho: [0, 3], l: S.line, lw: 2 });
  }
  g.save(); g.clip(wall); g.fillStyle = rgba(S.lit, .7); g.fill(cres(wall, [-3, 0]), 'evenodd'); g.restore();
  g.strokeStyle = S.line; g.lineWidth = 2.2; g.stroke(wall); g.stroke(gab);
  line(g, [[cx + 2, apex + 2], [xr + 8, eave + 3]], rgba(S.hi, .8), 1.6);                                      // the moon along the east rake
  crack(g, R, xl + 40, eave + 30, 120, 1.3); crack(g, R, xr - 60, 760, 80, 1.9);
  for (let i = 0; i < 14; i++) { const x = xl + R() * (xr - xl); g.fillStyle = rgba(S.deep, .25); g.fillRect(x, eave + 16, 3 + R() * 5, 40 + R() * 100); }
  vine(g, R, xl + 2, base - 30, 220, .15, 26); vine(g, R, xl + 30, eave + 8, 60, 1.6, 12); vine(g, R, xr - 10, base - 36, 90, -.4, 12);
  moss(g, R, xl - 40, xr + 40, base - 16, 10);
}
export function mainPlate() {
  return asset('fh.main', () => {
    const X = -100, Y = -620, Wd = 2270, Hd = 1780, P = plate(X, Y, Wd, Hd), { g } = P, R = rng(777);
    // the meadow: a crimson ground receding into the mist behind the ground line, then near grass down to the frame's foot
    const edge = x => 836 + Math.sin(x * .013) * 4 + Math.sin(x * .047) * 3;
    const gr = g.createLinearGradient(0, 826, 0, 1160);
    gr.addColorStop(0, '#3e2444'); gr.addColorStop(.1, '#2e1028'); gr.addColorStop(.25, '#220a1c'); gr.addColorStop(.55, '#140610'); gr.addColorStop(1, '#0a050c');
    g.fillStyle = gr; g.beginPath(); g.moveTo(X, 1160); for (let x = X; x <= X + Wd; x += 8) g.lineTo(x, edge(x)); g.lineTo(X + Wd, 1160); g.closePath(); g.fill();
    for (let row = 0; row < 26; row++) {   // tufts in rows: small and misty at the back, larger and darker toward the viewer
      const y = 842 + row * row * .42 + row * 3, k = row / 25, mist = Math.max(0, 1 - row / 6);
      const cols = C.grass.map(c => mix(mix(c, '#5a4070', mist * .45), '#0a0408', k * .55));
      for (let x = X; x < X + Wd; x += (7 + R() * 10) * (1 + k * 1.6)) tuft(g, R, x, y + R() * 5, (9 + R() * 12) * (1 + k * 1.8), 3 + Math.floor(R() * 3), 1.6 + k * 2.4, cols, row < 10 ? mix(C.grassLit, '#8a7aa8', mist * .5) : null, 0, .2);
    }
    pillar(g, R); grave(g, R); mausoleum(g, R); tree(g, R);
    const fg = g.createLinearGradient(0, 770, 0, 900); fg.addColorStop(0, rgba(C.fog, 0)); fg.addColorStop(.7, rgba(C.fog, .12)); fg.addColorStop(1, rgba(C.fog, .03));
    g.fillStyle = fg; g.fillRect(X, 770, Wd, 130);
    soften(P, .4);
    stamp(P);
    return P;
  });
}

// ——— 6. grass cycles (CYCLE drawings, stepped on twos): behind the figure, in front of it, the near foreground ———
// the wind blows east; drawing k bends every tuft by a wave travelling east, phase k·2π/CYCLE
function grassStrip(key, o) {
  return asset(key, () => {
    const out = [];
    for (let k = 0; k < CYCLE; k++) {
      const P = plate(o.x, o.y, o.w, o.h, 0), { g } = P, R = rng(o.seed), R2 = rng(o.seed + 1);
      for (let i = 0; i < o.n; i++) {
        const x = o.x + R() * o.w, gate = o.gate ? o.gate(x, R) : 1, root = o.root(x, R), h = o.hgt(x, R), depth = R(), ph = R() * TAU;
        if (gate <= 0) continue;
        const sway = (o.sway ?? .2) * Math.sin(ph + x * .004 - k * TAU / CYCLE);
        const ci = Math.min(o.cols.length - 1, Math.floor(depth * o.cols.length));
        tuft(g, R2, x, root, h * gate, o.blades ?? 4, o.bw, o.cols.slice(Math.max(0, ci - 1), ci + 1), depth > .6 ? o.lit : null, sway, o.litP ?? .3);
      }
      if (o.post) o.post(g);
      out.push(P);
    }
    return out;
  });
}
export function grassBack() {
  return grassStrip('fh.grassBack', {
    x: -100, y: 780, w: 2270, h: 130, n: 900, seed: 51, bw: 2.6, sway: .18, blades: 4,
    root: (x, R) => 884 + R() * 8, hgt: (x, R) => 16 + R() * 26,
    cols: ['#240818', '#360c20', '#4c1028', '#661830', '#7e1e36'], lit: '#c05a78', litP: .35,
  });
}
export function grassFront() {
  return grassStrip('fh.grassFront', {
    x: -100, y: 800, w: 2270, h: 130, n: 760, seed: 52, bw: 2.8, sway: .2, blades: 4,
    gate: (x, R) => (x > 1000 && x < 1094) ? (R() < .5 ? .5 : 0) : (x > 740 && x < 1000 ? .9 : 1),   // lower at the hand and the lantern
    root: (x, R) => 896 + R() * 14, hgt: (x, R) => 14 + R() * 22,
    cols: ['#1a0510', '#2a0818', '#3e0c22', '#58142c', '#701c34'], lit: '#b0506c', litP: .3,
  });
}
export function grassFore() {
  return grassStrip('fh.grassFore', {
    x: -140, y: 640, w: 2360, h: 580, n: 360, seed: 53, bw: 6.5, sway: .12, blades: 5,
    root: (x, R) => 1070 + R() * 140,
    hgt: (x, R) => { const edge = Math.min(1, Math.abs(x - 920) / 860); return (50 + R() * 60) + edge * edge * (120 + R() * 200); },
    cols: ['#070309', '#0e050c', '#180710', '#240a16'], lit: '#5a2038', litP: .25,
    post: (g) => { const gr = g.createLinearGradient(0, 960, 0, 1220); gr.addColorStop(0, rgba('#08050c', 0)); gr.addColorStop(1, rgba('#050308', .85)); g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(-140, 960, 2360, 260); g.globalCompositeOperation = 'source-over'; },
  });
}

// ——— 7. the near overlay: a bough of the great tree in the top left corner (p 1.32), CYCLE sway drawings ———
export function nearBranch() {
  return asset('fh.near', () => {
    const out = [];
    for (let k = 0; k < CYCLE; k++) {
      const P = plate(-300, -460, 760, 620, 0), { g } = P, R = rng(61), ph = k * TAU / CYCLE;
      const sw = u => Math.sin(ph + u * 2) * 3.5 * u;
      const sp = [[-300, -170], [-170, -130], [-50, -84], [60, -44], [150, -6]].map(([x, y], i) => [x + sw(i / 4), y + sw(i / 4) * .4]);
      const wood = mass(g, [path(ribbon(sp, u => lerp(34, 8, u)))], { box: [-320, -260, 500, 300], tones: [
        { c: '#0c0a14' }, { c: '#1e1c32', cut: [-LIGHT[0] * 6, -LIGHT[1] * 6] }, { c: '#4a5284', cut: [-LIGHT[0] * 2, -LIGHT[1] * 2] },
      ] });
      outline(g, wood, -320, -260, rgba(C.ink, .9), 1.2);
      const dark = { base: '#0c0208', shade: '#050104', band: '#1c0512', mid: '#26081a', lit: '#3a0e26', rim: '#5a1a34' };
      for (const [u, dy, rx, ry] of [[.05, -30, 120, 70], [.3, 10, 100, 62], [.55, 30, 84, 52], [.8, 46, 64, 40], [.18, -80, 90, 50], [.45, -40, 70, 44]]) {
        const i = Math.min(3, Math.floor(u * 4)), f = u * 4 - i, x = lerp(sp[i][0], sp[i + 1][0], f), y = lerp(sp[i][1], sp[i + 1][1], f) + dy;
        lobe(g, R, x + sw(u) * 1.5, y, rx, ry, dark, { hang: true, leaf: 1.15 });
      }
      out.push(P);
    }
    return out;
  });
}

// ——— the crow (cel, facing east toward the wanderer): local units, feet at (0, 0), y up negative ———
export function crow(g, x, y, o = {}) {
  const s = o.s ?? 1, k = o.k ?? 0, P = { f: '#151830', s: '#080a18', h: '#363f6c', l: '#0c0a24' }, lw = 1.5 / s;
  const rim = { c: '#a4b2ea', d: [-1.6, 1.6] }, ruffle = Math.sin(k / CYCLE * TAU);
  g.save(); g.translate(x, y); g.scale(s, s);
  cel(g, [[-8, -13], [-30, -6 + ruffle * .8, 1], [-27, -3 + ruffle * .6, 1], [-6, -9]], { f: P.f, s: P.s, so: [0, -2], l: P.l, lw });
  cel(g, [[-14, -13], [-8, -22], [4, -28], [12, -27], [16, -20], [10, -12], [0, -9], [-10, -9]], { f: P.f, s: P.s, so: [2, -3], h: P.h, ho: [-1, 2], rim, l: P.l, lw });
  cel(g, [[2, -25], [-6, -20 - ruffle * .6], [-20, -12, 1], [-6, -14], [6, -17]], { f: P.s, h: P.h, ho: [0, 1.5], l: P.l, lw });
  const hd = new Path2D(); hd.ellipse(14, -29, 6.5, 6, 0, 0, TAU);
  cel(g, hd, { f: P.f, s: P.s, so: [2, -2], h: P.h, ho: [-1, 1.5], rim, l: P.l, lw });
  cel(g, [[19, -31, 1], [29, -28, 1], [19, -26, 1]], { f: '#2a2c44', h: '#6a7098', ho: [0, 1], l: P.l, lw });
  g.fillStyle = '#dfe6ff'; g.beginPath(); g.arc(15.5, -30, 1, 0, TAU); g.fill();
  line(g, [[-1, -9], [-1.5, -1], [-5, 0]], '#34365a', 1.6 / s); line(g, [[4, -9], [4, -1], [7.5, 0]], '#34365a', 1.6 / s);
  g.restore();
}

// ——— the waking figure: look-neutral (TREATMENT.md §1, §5) ———
// The game opens from black on the player's own look (class, helm and cape are the player's choice), so the waking
// figure wears none of the Order's marks: ages have passed, and the crest, the colours and the gilt are gone. Dull dark
// iron and a dark slate cloak; a cool moon rim on the top edges, the lantern's amber on the edges that face it. Helmed
// and faceless always: the slit stays dark and is never lit crimson. His lantern (T04, T05) is what says it is the captain.
export const WAKE = {
  iron: { f: '#2a3046', s: '#131726', h: '#465074', l: '#0b0d22' },
  ironD: { f: '#21263a', s: '#0e111e', h: '#383f60', l: '#090a1c' },   // the deeper plates: the rim band, the far fingers, the couter's wing
  cloak: { f: '#20253a', s: '#0b0d18', h: '#353d5c', l: '#08081c' },
  slit: '#04050c', spec: '#8e9ac8', moon: '#b4c4ff', moonCloth: '#8f9bd8',
};
// the great helm in profile, facing +x (east): local units, centre (0, 0); the keel's top at y −106, the rim at +72, the
// brow flare's tip at x 81. An OVA great helm: a raised keel over the crown, a brow that flares over the slit, the slit
// recessed in the brow's shadow, breathing slits on the cheek, the face plate's seam, a flared rim band. No crest, no gilt.
const GH = {
  shell: [[-58, 72, 1], [-63, 44], [-65, 4], [-61, -36], [-50, -68], [-30, -90], [-4, -99], [24, -94], [46, -80], [60, -58], [66, -42, 1], [64, -32, 1], [64, -22, 1], [72, -19, 1], [76, 4], [72, 34], [64, 52], [70, 64, 1], [66, 72, 1]],
  keel: [[-56, -60], [-40, -84], [-12, -100], [18, -98], [42, -86], [57, -66], [64, -50]],
  brow: [[26, -52, 1], [62, -47], [81, -42, 1], [73, -32, 1], [26, -37, 1]],
  slit: [[18, -37, 1], [70, -35, 1], [70, -22, 1], [18, -24, 1]],
  under: [[18, -25, 1], [70, -23, 1], [75, -14, 1], [18, -15, 1]],     // the brow's hard shadow under the slit
  seam: [[22, -95], [14, -62], [12, -40]], seam2: [[12, -14], [14, 22], [19, 58]],
  band: [[-80, 54, 1], [90, 54, 1], [90, 92, 1], [-80, 92, 1]],
  sheen: [[-44, -60], [-30, -76], [-24, -40], [-26, 46], [-38, 44], [-38, -36]],
};
// greatHelm(g, x, y, s, rot, o): centre (x, y), scale s, turned by rot (+ tips the face down). Offsets and widths in o are
// in the caller's units: o = { lw (the inner line), so (toward the light), ho, rim: { c, d }, warm: { style, d } (the
// lantern's light, see edgeLight), detail (breathing slits, rivets, the sheen) }. Returns the shell's Path2D.
function greatHelm(g, x, y, s, rot, o = {}) {
  const M = WAKE.iron, D = WAKE.ironD, cs = Math.cos(rot), sn = Math.sin(rot), det = o.detail ?? true;
  const toL = v => [(v[0] * cs + v[1] * sn) / s, (-v[0] * sn + v[1] * cs) / s];
  const lw = (o.lw ?? 2) / s, so = toL(o.so ?? [4, -6]), ho = toL(o.ho ?? [-1.5, 2.5]), rim = o.rim ? { c: o.rim.c, d: toL(o.rim.d) } : null;
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  // the shell: dull iron, a hard shadow away from the moon, the moon's rim along the top
  const SH = cel(g, GH.shell, { ...M, so, ho, rim, lw });
  g.save(); g.clip(SH);
  if (det) { g.fillStyle = mix(M.f, M.h, .25); g.fill(path(GH.sheen)); }                   // a dull sheen down the skull
  cel(g, GH.band, { ...D, so: [so[0] * .5, so[1] * .5], ho, lw: lw * .9 });              // the rim band, flared
  if (det) for (let i = 0; i < 5; i++) { const rx = -46 + i * 19; g.fillStyle = D.h; g.beginPath(); g.arc(rx, 64, 3, 0, TAU); g.fill(); g.fillStyle = D.s; g.beginPath(); g.arc(rx + 1, 65, 1.6, 0, TAU); g.fill(); }
  // the slit, recessed: black, the brow's hard shadow under it, the lit lip of the face plate below
  g.fillStyle = WAKE.slit; g.fill(path(GH.slit));
  g.fillStyle = M.s; g.fill(path(GH.under));
  line(g, [[20, -14], [76, -12.5]], M.h, lw * .9);
  // the face plate's seam (its rear edge, a lit lip beside it); the prow, the keel running down the face
  for (const sm of [GH.seam, GH.seam2]) { line(g, sm, M.l, lw * .8); line(g, sm.map(p => [p[0] + 3.2, p[1]]), M.h, lw * .7); }
  line(g, [[71, -10], [74, 4], [70, 32], [63, 50]], mix(M.h, '#ffffff', .2), lw * .8);
  // breathing slits on the cheek, each with its lit lower lip
  if (det) for (let i = 0; i < 4; i++) { const y0 = 2 + i * 9; g.fillStyle = WAKE.slit; g.fill(path([[32, y0, 1], [54, y0 - 7, 1], [54, y0 - 4.4, 1], [32, y0 + 2.6, 1]])); line(g, [[33, y0 + 4.2], [54, y0 - 2.6]], M.h, lw * .6); }
  g.restore();
  if (o.warm) edgeLight(g, SH, o.warm);
  // the brow flaring over the slit, and the keel over the crown
  const BR = cel(g, GH.brow, { ...M, so, ho, rim, lw });
  if (o.warm) edgeLight(g, BR, o.warm);
  const KL = cel(g, ribbon(GH.keel, u => 11 * Math.pow(Math.sin(Math.PI * (.05 + .9 * u)), .5) + 1.5), { ...M, so: [so[0] * .45, so[1] * .45], ho, rim, lw });
  if (o.warm) edgeLight(g, KL, o.warm);
  g.restore();
  return SH;
}
// an iron rivet: a dome, its shadow side, a glint
function g_rivet(g, x, y, r, M) { g.fillStyle = M.s; g.beginPath(); g.arc(x + r * .25, y + r * .25, r, 0, TAU); g.fill(); g.fillStyle = M.h; g.beginPath(); g.arc(x - r * .15, y - r * .15, r * .72, 0, TAU); g.fill(); }
// the lantern's light on a cel: a hard band along the edges of P that face it (P minus P slid away from the light),
// filled with W.style (a fill style in canvas px, e.g. a radial gradient round the flame). W.d = [dx, dy] canvas px: the
// direction toward the light × the band's width. P is in the current transform.
function edgeLight(g, P, W) {
  const iv = g.getTransform().inverse(), a = iv.transformPoint(new DOMPoint(0, 0)), b = iv.transformPoint(new DOMPoint(-W.d[0], -W.d[1]));
  g.save(); g.clip(P); g.clip(cres(P, [b.x - a.x, b.y - a.y]), 'evenodd');
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = W.style; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore();
}
// the OVA line weights (as knight.js's ova mode draws them): the cels are drawn with thin inner lines on an offscreen,
// then set down over a ring of their own colours darkened, r canvas px wide, so the outer contour reads about 1.4×
// (each material's edge in a deep blue-violet over its own dark, never black)
let OVR = null;
function ovaSet(c, draw, r) {
  if (!OVR) { const [c1, x1] = canvas(W, H), [c2, x2] = canvas(W, H); OVR = { c1, x1, c2, x2 }; }
  const { c1, x1, c2, x2 } = OVR;
  x1.setTransform(1, 0, 0, 1, 0, 0); x1.globalCompositeOperation = 'source-over'; x1.globalAlpha = 1; x1.filter = 'none'; x1.clearRect(0, 0, W, H);
  draw(x1);
  x1.setTransform(1, 0, 0, 1, 0, 0);
  x2.setTransform(1, 0, 0, 1, 0, 0); x2.clearRect(0, 0, W, H); x2.filter = 'brightness(.5) saturate(1.2)'; x2.drawImage(c1, 0, 0); x2.filter = 'none';
  // the ring lifted to a saturated deep blue-violet (STYLE: coloured lines, never black), a little of each material kept
  x2.globalCompositeOperation = 'source-atop'; x2.fillStyle = 'rgba(30, 26, 76, .78)'; x2.fillRect(0, 0, W, H); x2.globalCompositeOperation = 'source-over';
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.drawImage(c2, Math.cos(a) * r, Math.sin(a) * r); }
  c.drawImage(c1, 0, 0); c.restore();
}

// ——— the captain, waking (look-neutral: WAKE) ———
// Prone in the grass, head east, his cloak over him with its hem spread on the grass, the near arm reaching east toward
// the lantern, an iron gauntlet; his great helm in profile, resting on the earth with the face tipped toward it (no
// face: the slit is dark). Local units ≈ px at s = 1; origin = the ground under the body's middle; x east, y up
// negative; the figure spans x −123…176, y −60…11. Backlit by the moon (dark body, a cold rim along the top), warmed
// from the east by the lantern.
// o: { s, hand: 0 open | 1 curling | 2 closed on grass, warm 0..1 (the lantern's light), lit: [x, y] of that light in
// local units (default: the lantern's flame) }
export function wanderer(g, x, y, o = {}) {
  const s = o.s ?? 1, lw = (o.lw ?? 1.6) / s, hand = o.hand ?? 0;
  const ink = '#0d0b2a', rim = { c: '#9aa8e6', d: [-1.4, 2.2] };
  const K = { f: '#1b1f31', s: '#0b0d18', h: '#2c3249', l: ink, lw };            // the cloak (WAKE.cloak, deeper in the wide's shade)
  const Bt = { f: '#1d1b2a', s: '#0d0c15', h: '#3c3954', l: ink, lw };            // boots
  const St = { ...WAKE.iron, lw };
  g.save(); g.translate(x, y); g.scale(s, s);
  // the boots at the west end, soles up, toes in the grass; the far one a little higher, behind
  const boot = (dx, dy, B) => cel(g, [[-84 + dx, -21 + dy], [-102 + dx, -22 + dy], [-108 + dx, -27 + dy, 1], [-116 + dx, -30 + dy], [-122 + dx, -25 + dy, 1], [-121 + dx, -12 + dy], [-116 + dx, -1 + dy, 1], [-108 + dx, 1 + dy], [-104 + dx, -4 + dy], [-96 + dx, -5 + dy], [-84 + dx, -6 + dy]],
    { ...B, so: [3, -5], ho: [-1, 3], rim });
  boot(8, -6, { ...Bt, f: '#14121e', h: '#2a283e' });
  boot(0, 0, Bt);
  line(g, [[-109, -28], [-121, -24], [-120, -12], [-116, -2]], '#5a5676', 1.2 / s);   // the sole's edge, catching the moon
  line(g, [[-99, -21.5], [-97, -5.5]], rgba(ink, .9), 1 / s);                          // a strap
  // the cloak over the body: calves, the rise of the hips, the dip of the back, the shoulder blades; its near side falls
  // to the ground and its hem spreads on the grass in shallow waves
  const body = [[-90, -20], [-76, -25], [-60, -27], [-46, -32], [-32, -38], [-18, -41], [-4, -38], [8, -34], [22, -36], [36, -41], [50, -45], [62, -45], [72, -41],
    [79, -32], [82, -18], [80, -4], [74, 6], [62, 9], [50, 6], [38, 10], [24, 8], [10, 11], [-6, 8], [-20, 11], [-34, 8], [-48, 10], [-62, 7], [-76, 8], [-88, 4], [-93, -8]];
  const folds = [   // hard shadow folds falling from the high points (hips, shoulders) to the hem, widening as they fall
    [[-28, -35], [-35, -14], [-45, 9], [-36, 9], [-29, -12]],
    [[-7, -35], [-9, -12], [-11, 10], [-3, 10], [-3, -12]],
    [[30, -37], [24, -14], [14, 9], [24, 9], [30, -12]],
    [[68, -39], [66, -16], [58, 8], [68, 7], [72, -16]],
    [[-64, -24], [-68, -8], [-74, 7], [-66, 7], [-62, -8]],
    [[46, -31], [44, -12], [40, 6], [46, 6], [48, -10]],
  ];
  cel(g, body, { ...K, so: [2, -11], sh: folds, ho: [0, 6], rim });
  for (const f of folds) line(g, [[f[0][0] + 3, f[0][1] + 7], [f[4][0] + 3.2, f[4][1]], [f[3][0] + 2.5, f[3][1] - 5]], rgba(K.h, .9), 1.5 / s);   // the ridge beside each fold
  // the head: the great helm in profile, resting on the grass, the face tipped toward the earth and the lantern
  greatHelm(g, 95, -25, .3, .42, { lw, so: [2, -4], ho: [-.6, 1.4], rim, detail: s > 2 });
  // the reaching arm: a dark sleeve from under the cloak, then the iron vambrace and the gauntlet
  cel(g, [[62, -30], [76, -31], [92, -24], [106, -19], [110, -11], [106, -3], [92, -4], [78, -9], [66, -16]], { ...K, f: '#1d2134', so: [1, -7], ho: [0, 3], rim });
  line(g, [[84, -27], [89, -8]], rgba(ink, .8), 1 / s); line(g, [[97, -21], [100, -4]], rgba(ink, .7), 1 / s);
  cel(g, [[104, -19], [116, -18.5], [127, -16.5], [128, -4], [116, -2], [104, -3]], { ...St, so: [0, -6], ho: [0, 2.5], rim });
  line(g, [[110, -18.5], [110, -3]], St.l, .9 / s); line(g, [[121, -17.5], [121.5, -3]], St.l, .9 / s);
  g.fillStyle = WAKE.spec; g.fillRect(106, -16.4, 13, 1.3);                                                     // the plate's specular streak
  gauntlet(g, hand, St, s, rim);
  // the lantern's light: warm on everything facing east (light moves, not drawings)
  if ((o.warm ?? 0) > 0) {
    const [lx, ly] = o.lit ?? lanternFlame(LANTERN.x - FIG.x, LANTERN.y - FIG.y, LANTERN);
    g.save(); g.globalCompositeOperation = 'source-atop';
    const gr = g.createRadialGradient(lx, ly, 2, lx, ly, 150);
    gr.addColorStop(0, rgba(AMBER.f, .8 * o.warm)); gr.addColorStop(.35, rgba(AMBER.glow, .36 * o.warm)); gr.addColorStop(1, rgba(AMBER.deep, 0));
    g.fillStyle = gr; g.fillRect(lx - 160, ly - 160, 320, 320); g.restore();
  }
  g.restore();
}
// the gauntlet, palm down in the grass, seen from the little-finger side: 0 open (the fingers laid flat toward the
// lantern), 1 curling (the tips digging in), 2 closed (a fist on a few blades of grass)
function gauntlet(g, d, S, s, rim) {
  const fs = { ...S, lw: S.lw * .85 };
  if (d === 2) for (const [x, h, a] of [[156, 12, .5], [160, 15, .25], [163, 10, -.05], [158, 8, -.5]]) blade(g, x, 2, h, a, 2, '#7e1c34');
  cel(g, [[126, -20], [136, -21.5], [138, -11], [137, -1], [126, 0]], { ...S, so: [0, -5], ho: [0, 2], rim });   // the cuff
  line(g, [[130.5, -20.5], [131, -.5]], S.l, .8 / s);
  if (d === 0) {
    cel(g, [[150, -12], [160, -11], [170, -8.5], [176, -6], [175, -4], [168, -6.5], [152, -8]], { ...fs, f: S.s });                                  // the fingers beyond
    cel(g, [[136, -16], [145, -15.5], [151, -12], [153, -5], [151, -1], [137, -1]], { ...S, so: [0, -5], ho: [-1, 2], rim });                         // the back of the hand
    cel(g, [[150, -9], [158, -8.5], [166, -7], [172, -4.5], [174, -2], [170, -.5], [158, -1], [150, -2]], { ...fs, so: [0, -3], ho: [0, 1.5], rim });   // the little finger, flat
    for (const x of [157, 163.5, 169]) line(g, [[x, -8.4 + (x - 150) * .2], [x + .5, -1]], S.l, .7 / s);
  } else if (d === 1) {
    cel(g, [[150, -12], [157, -12], [163, -9], [167, -4], [166, 1], [162, 0], [160, -5], [152, -8]], { ...fs, f: S.s });
    cel(g, [[136, -17], [145, -16.5], [152, -13], [154, -5], [151, -1], [137, -1]], { ...S, so: [0, -5], ho: [-1, 2], rim });
    cel(g, [[151, -10], [157, -10], [162, -7], [165, -2], [164, 3], [160, 3], [158, -2], [152, -3]], { ...fs, so: [0, -3], ho: [0, 1.5], rim });
    for (const [x0, y0, x1, y1] of [[156, -10, 155, -3], [161.5, -7.5, 159.5, -1]]) line(g, [[x0, y0], [x1, y1]], S.l, .7 / s);
  } else {
    cel(g, [[136, -18], [146, -18], [154, -15], [158, -9], [157, -2], [150, 1], [138, 0]], { ...S, so: [0, -5], ho: [-1, 2], rim });                  // the fist, knuckles raised
    cel(g, [[150, -12], [156, -11], [160, -6], [159, 0], [154, 2], [150, -2]], { ...fs, so: [0, -3], ho: [-.5, 1.5], rim });                          // the curled fingers
    for (const y of [-8, -4]) line(g, [[151, y], [159.5, y + .8]], S.l, .7 / s);
  }
  g.fillStyle = WAKE.spec; g.fillRect(138, -14.4, 8, 1.1);
}

// ——— the whole ground, framed by a camera ———
// layerMatrix(cam, p): the world → screen transform of a layer with multiplane factor p
export function layerMatrix(cam, p) {
  const z = 1 + (cam.z - 1) * p, ox = cam.x * p, oy = cam.y * p, fx = cam.fx ?? 900, fy = cam.fy ?? 850;
  return [z, 0, 0, z, fx - (ox + fx) * z, fy - (oy + fy) * z];
}
function put(S, P, M, dx = 0) {
  S.g.setTransform(...M); S.g.drawImage(P.c, P.x + dx, P.y);
  S.e.setTransform(...M); S.e.drawImage(P.ec, P.x + dx, P.y, P.w, P.h);
}
function putC(S, P, M) { S.g.setTransform(...M); S.g.drawImage(P.c, P.x, P.y); }
const LW = 900, LH = 560;   // the lantern-light pass's working area (world px round the flame)

// ——— the captain kneeling (the wide after the insert, composed on the game's first frame) ———
// knight() in profile on one knee, facing east as the game's hero stands, at the game's hero scale (~105 px kneeling,
// his feet on the ground line, the body centred near x 840), the lantern hanging from the far hand on the raised knee:
// at his hip's height, where the game's hero carries it.
// Look-neutral (WAKE): knight() in a colour model of dull dark iron and a dark slate cloak (its gilt dulled to iron, no
// Order colours), drawn with the region above his brow cut away (no crest), then the great helm over his own.
export const KNEEL = { x: 836, y: 883, s: .132 };
const KPAL = { ...PAL.moon, plate: WAKE.iron, steel: WAKE.ironD, cloth: WAKE.iron, sky: WAKE.cloak,
  gold: { f: '#343a54', s: '#171b2b', h: '#525c82', l: '#0b0d22' }, visor: { f: WAKE.slit, s: '#020206', h: '#10142a', l: '#020208' },
  skyDeep: { f: '#14172a', s: '#090a14', h: '#20253c', l: '#06061a' } };
const kneelOpt = t => ({ view: 'side', pose: 'kneel', captain: true, light: LIGHT, rim: { c: '#a4b2ea', d: [-1.4, 1.8] },
  cape: Math.floor(t * 12 + 1e-6) / 12 * .7, wind: .3, lantern: { lit: 0, s: .01 }, glow: false });
// his helm's frame in the figure's units (the pose is fixed): found once on a scratch canvas
const kneelHead = () => asset('fh.kneel.head', () => { const [, c] = canvas(4, 4), r = knight(c, null, KPAL, kneelOpt(0)); return { p: r.J.head, a: r.J.headAng || 0 }; });
function kneelingCaptain(c, t) {
  const hd = kneelHead();
  c.save(); c.translate(KNEEL.x, KNEEL.y); c.scale(KNEEL.s, KNEEL.s);
  const cut = new Path2D(), hole = new Path2D(); cut.rect(-1e5, -1e5, 2e5, 2e5); hole.rect(-100, -175, 192, 137);
  cut.addPath(hole, new DOMMatrix().translate(hd.p[0], hd.p[1]).rotate(hd.a * 180 / Math.PI).scale(.87));
  c.save(); c.clip(cut, 'evenodd');
  const r = knight(c, null, KPAL, kneelOpt(t));
  c.restore();
  const m = c.getTransform(), k = 1 / (Math.hypot(m.a, m.b) || 1);   // figure units per px
  greatHelm(c, hd.p[0], hd.p[1], .87, hd.a, { lw: 1.5 * k, so: [1.6 * k, -2.4 * k], ho: [-.5 * k, .8 * k], rim: { c: '#a4b2ea', d: [-1.4 * k, 1.8 * k] }, detail: false });
  c.restore(); return r;
}
// where his lantern hangs (world px: the ring's top, size, lean), under the far hand; found once by posing him on a scratch canvas
export const kneelLantern = () => asset('fh.kneel.lantern', () => {
  const [, c] = canvas(4, 4), r = kneelingCaptain(c, 0), h = r.pt.handF ?? r.pt.handN;
  return { x: h[0] + 2, y: h[1] + 1, s: 24, rot: .05 };
});
// the Old Wanderer (the game's travelling merchant, who speaks to the player): a dim hooded figure with a staff and a
// pack, standing in the mist east of the captain where the game's first frame has him; facing west, no face, no light.
// He stands there through both wides (no pop across the insert): built once as a sprite, drawn at its full value in the
// kneel wide and veiled, deeper in the mist, during the crane and the prone wide (k 0 | 1).
export const ELDER = { x: 1240, y: 884 };
const EL = { w: 100, h: 160, ox: 52, oy: 150 };   // the sprite's size and its origin (the ground under his feet)
const elderSprite = () => asset('fh.elder', () => {
  const [c, g] = canvas(EL.w, EL.h), F = { f: '#272c56', s: '#1a1d40', h: '#343b6c', l: '#13163a', lw: 1.3 }, rim = { c: '#6c78b4', d: [-1.2, 1.6] };
  g.translate(EL.ox, EL.oy);
  line(g, [[-31, 3], [-35, -126]], F.l, 3.4); line(g, [[-35, -126], [-39, -133], [-33, -139], [-27, -134]], F.l, 3);   // the staff, a crook at its head
  line(g, [[-30, 1], [-34, -124]], '#3e4680', 1);
  cel(g, [[6, -98], [28, -102], [38, -86], [36, -58], [22, -48], [6, -58]], { ...F, so: [2, -3], rim });                  // the pack on his back
  cel(g, [[-14, -98], [-2, -104], [10, -98], [18, -78], [22, -40], [27, 1, 1], [-22, 1, 1], [-20, -32], [-17, -68]], { ...F, so: [2, -5], ho: [0, 2], rim });   // the long coat
  cel(g, [[-23, -98], [-17, -113], [-6, -120], [5, -115], [11, -102], [6, -92], [-10, -89], [-21, -91]], { ...F, f: '#20244c', so: [2, -3], rim });   // the hood, bowed
  cel(g, [[-15, -84], [-27, -76], [-34, -71], [-30, -65], [-18, -70], [-9, -75]], { ...F, so: [1, -2], rim });             // the arm to the staff
  return c;
});
// the same figure veiled by the mist: opaque (the fence does not show through him), his values pulled toward the fog's colour
const elderVeiled = () => asset('fh.elder.veil', () => {
  const [c, g] = canvas(EL.w, EL.h); g.drawImage(elderSprite(), 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba(C.fog, .42); g.fillRect(0, 0, EL.w, EL.h);
  return c;
});
function elder(g, x, y, k = 0) {
  g.drawImage(k > 0 ? elderVeiled() : elderSprite(), x - EL.ox, y - EL.oy);
  airbrush(g, x, y - 50, 70 + 20 * k, 110, C.fog, .2 + .22 * k, 1);   // the mist he stands in
}
// a soft, flattened contact shadow (multiply) where something stands on the ground: dark at the middle, gone at the rim
function contactShadow(g, x, y, rx, ry) {
  g.save(); g.globalCompositeOperation = 'multiply'; g.translate(x, y); g.scale(1, ry / rx);
  const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, 'rgba(18,6,20,.9)'); q.addColorStop(.55, 'rgba(40,14,40,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = q; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
}
// awakening(S, cam, o): S = { g, e, t }; cam = { x, y, z, fx, fy }; o = { t (cycles and fog), figure (default true),
// pose: 'prone' (default: the captain lying in the grass) | 'kneel' (risen to one knee, the lantern in hand, the Old
// Wanderer in the mist: the game's first frame), crow (default true), leaves (default true), hand 0|1|2, ember 0..1
// (the lantern's ember), pulse 0..1 (a heartbeat), warm 0..1 (the lantern's light spreading on the grass and the
// roots), cloudDx (the clouds' drift, px), elder (default true: the Old Wanderer, dim in the mist while the captain lies
// prone, clear once he kneels) }
export function awakening(S, cam, o = {}) {
  const { g, e } = S, t = o.t ?? S.t, dk = Math.floor(t * 12 + 1e-6) % CYCLE;
  const Ms = k => layerMatrix(cam, PAR[k]);
  put(S, skyPlate(), Ms('sky'));
  put(S, cloudPlate(), Ms('cloud'), o.cloudDx ?? 0);
  put(S, farPlate(), Ms('far'));
  g.setTransform(...Ms('far')); fogBand(g, 800, 150, '#8890c0', .16, t, 7, 21);
  put(S, midPlate(), Ms('mid'));
  if (o.leaves !== false) { g.setTransform(...Ms('mid')); particles(g, null, 'leaf', { n: 14, seed: 81, t, vx: 26, vy: 30, box: [-200, -300, 2200, 1000], size: [3, 5], col: '#6a1830', col2: '#3a0a1a', a: .7, sway: 20, spin: 2 }); }
  const Mm = Ms('main'), MP = mainPlate();
  put(S, MP, Mm);
  putC(S, grassBack()[dk], Mm);
  const warm = o.warm ?? 0, ember = o.ember ?? .15, pulse = o.pulse ?? 0, figure = o.figure !== false, kneel = figure && o.pose === 'kneel';
  if (figure && o.elder !== false) { g.setTransform(...Mm); elder(g, ELDER.x, ELDER.y, kneel ? 0 : 1); }
  g.setTransform(...Mm); fogBand(g, 866, 90, '#8a92c4', .16, t, 12, 33);
  const LT = kneel ? kneelLantern() : LANTERN, [flx, fly] = lanternFlame(LT.x, LT.y, LT);
  if (figure) {
    // the lantern's light on the main plane (the roots, the trunk, the grass, the stones), masked to that plane
    const r = 150 + 330 * warm + 50 * pulse, a = .1 + .32 * warm + .28 * pulse;
    const [lc, l] = asset('fh.light', () => canvas(LW, LH)), bx = flx - LW / 2, by = fly - LH * .62;
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, LW, LH);
    const gr = l.createRadialGradient(LW / 2, LH * .62, 0, LW / 2, LH * .62, r);
    gr.addColorStop(0, rgba(AMBER.glow, a)); gr.addColorStop(.4, rgba(AMBER.deep, a * .45)); gr.addColorStop(1, rgba(AMBER.deep, 0));
    l.fillStyle = gr; l.fillRect(0, 0, LW, LH);
    l.globalCompositeOperation = 'destination-in'; l.drawImage(MP.c, MP.x - bx, MP.y - by);
    g.setTransform(...Mm); g.save(); g.globalCompositeOperation = 'screen'; g.drawImage(lc, bx, by); g.restore();
    // and its pool on the grass round its foot (centred on the ground under it, not on the flame)
    const pr = 80 + 250 * warm + 30 * pulse, pa = .1 + .18 * warm + .14 * pulse, py = kneel ? KNEEL.y + 4 : LANTERN.y + LANTERN.s - 2;
    for (const ctx of [g, e]) {
      ctx.setTransform(...Mm); ctx.save(); ctx.globalCompositeOperation = ctx === g ? 'screen' : 'lighter';
      ctx.translate(flx, py); ctx.scale(1, .4);
      const q = ctx.createRadialGradient(0, 0, 0, 0, 0, pr); q.addColorStop(0, rgba(AMBER.f, pa * (ctx === g ? 1 : .6))); q.addColorStop(.45, rgba(AMBER.glow, pa * .4)); q.addColorStop(1, rgba(AMBER.deep, 0));
      ctx.fillStyle = q; ctx.fillRect(-pr, -pr, pr * 2, pr * 2); ctx.restore();
    }
    // set down in the grass: a dark, flattened contact shadow under its base
    if (!kneel) { g.setTransform(...Mm); contactShadow(g, LANTERN.x + 2, LANTERN.y + LANTERN.s, 34, 7); }
  }
  const [za, , , , ex, ey] = Mm;
  celLayer(S, c => {
    c.setTransform(za, 0, 0, za, ex, ey);
    if (o.crow !== false) crow(c, CROW.x, CROW.y, { k: dk });
    if (kneel) {
      kneelingCaptain(c, t);
      // the lantern's warmth on him, strongest at the knee and the hip where it hangs
      const wk = Math.min(1, .35 + .65 * warm + pulse * .5);
      c.save(); c.globalCompositeOperation = 'source-atop';
      const gr = c.createRadialGradient(flx, fly, 2, flx, fly, 120);
      gr.addColorStop(0, rgba(AMBER.f, .75 * wk)); gr.addColorStop(.35, rgba(AMBER.glow, .32 * wk)); gr.addColorStop(1, rgba(AMBER.deep, 0));
      c.fillStyle = gr; c.fillRect(flx - 130, fly - 130, 260, 260); c.restore();
    } else if (figure) wanderer(c, FIG.x, FIG.y, { hand: o.hand ?? 0, warm: Math.min(1, .18 + .82 * warm + pulse * .5) });
  });
  if (figure) {
    g.setTransform(...Mm); e.setTransform(...Mm);
    const swing = kneel ? .06 * Math.sin(Math.floor(t * 12 + 1e-6) / 12 * 2.3) : 0;   // it hangs from his hand: a slight swing, on twos
    lantern(g, e, PAL.moon, LT.x, LT.y, { s: LT.s, rot: LT.rot + swing, t, ember: Math.min(1, ember + pulse * .35), glowR: kneel ? 2.4 : 1.2 });
    if (!kneel) for (const [bx, bh, bl] of [[1055, 17, .3], [1065, 23, .08], [1078, 15, -.18], [1088, 20, .26]])   // blades across its base
      blade(g, bx, 907, bh, bl + .14 * Math.sin(dk / CYCLE * TAU + bx * .1), 2.6, '#3e0c22');
  }
  putC(S, grassFront()[dk], Mm);
  g.setTransform(...Ms('fore')); fogBand(g, 980, 150, '#6a6e9c', .08, t, 18, 47);
  putC(S, grassFore()[dk], Ms('fore'));
  if (o.leaves !== false) { g.setTransform(...Ms('fore')); particles(g, null, 'leaf', { n: 10, seed: 82, t, vx: 40, vy: 44, box: [-200, -400, 2200, 1100], size: [6, 10], col: '#80203a', col2: '#40091a', a: .9, sway: 26, spin: 2.4 }); }
  putC(S, nearBranch()[dk], Ms('near'));
  g.setTransform(1, 0, 0, 1, 0, 0); e.setTransform(1, 0, 0, 1, 0, 0);
}

// ——— T17 insert: the captain close (the heartbeats, the gauntlet closing, the ember rising) ———
// A low camera in the grass at his left side, the moon behind him: the great helm in profile (faceless, the slit dark),
// resting on the earth and tipped toward it; the pauldron and the cape over his back going off to the left; the near
// arm laid out east along the ground to the gauntlet; the lantern standing in the grass beyond his fingers. Back to
// front: a soft painted night (out of focus), back grass (CYCLE drawings on twos), the figure (cels), the lantern, front
// grass (on twos, out of focus), leaves (on ones). The moon rims him from the upper right; the lantern warms what faces
// it. Drawn in px of a 1920×1080 layout, framed by a zoom about INS.push: 1.2 at the cut, pushing to 1.25.
export const INS = { helm: [850, 690, 1.6, .3], gaunt: [596, 872, 3.3], lan: { x: 1392, y: 548, s: 260, rot: .03 }, push: [1000, 760], z: [1.2, 1.25], moon: [1680, 150, 74] };
const blurPlate = (g, px) => { const c = g.canvas, [tc, tg] = canvas(c.width, c.height); tg.drawImage(c, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.filter = `blur(${px}px)`; g.drawImage(tc, 0, 0); g.restore(); };
function insertBack() {
  return asset('fh.ins.back', () => {
    const X = -90, Y = -60, Wd = 2100, Hd = 1210, P = plate(X, Y, Wd, Hd, .5), { g, e } = P, R = rng(4401), [mx, my, mr] = INS.moon;
    // the sky: deep indigo, the moon's light high on the right
    const sk = g.createLinearGradient(0, Y, 0, 620);
    sk.addColorStop(0, '#060816'); sk.addColorStop(.45, '#10163a'); sk.addColorStop(.82, '#262e5e'); sk.addColorStop(1, '#3c4476');
    g.fillStyle = sk; g.fillRect(X, Y, Wd, 700);
    airbrush(g, mx - 40, my + 20, 900, 560, '#4a58a4', .34, 1);
    // the moon, out of focus and kept under the bloom threshold (as in the wide's sky)
    g.save(); g.filter = 'blur(4px)';
    const mg = g.createRadialGradient(mx - 14, my - 10, 4, mx, my, mr); mg.addColorStop(0, '#c6cbe2'); mg.addColorStop(.75, '#a6acd2'); mg.addColorStop(1, '#8a92c0');
    g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill(); g.restore();
    // far and out of focus: the great tree's dark mass at the upper left, a grave and its cross, the mausoleum's gable
    const [fc, f] = canvas(Wd, Hd); f.translate(-X, -Y);
    f.fillStyle = '#0a0916';
    for (const [cx, cy, rx, ry] of [[-60, 60, 380, 230], [260, -20, 420, 200], [560, 30, 300, 140], [780, -50, 260, 120], [120, 220, 260, 130]]) { f.beginPath(); f.ellipse(cx, cy, rx, ry, 0, 0, TAU); f.fill(); }
    f.beginPath(); f.moveTo(150, 600); f.lineTo(176, 200); f.lineTo(240, 180); f.lineTo(266, 600); f.closePath(); f.fill();
    f.fillStyle = '#1e2246'; f.fillRect(1120, 470, 64, 110); f.fillRect(1206, 430, 12, 150); f.fillRect(1180, 466, 64, 12);
    f.fillStyle = '#1a1e40'; f.beginPath(); f.moveTo(1700, 600); f.lineTo(1700, 330); f.lineTo(1850, 250); f.lineTo(2010, 330); f.lineTo(2010, 600); f.closePath(); f.fill();
    f.strokeStyle = '#5a66a4'; f.lineWidth = 5; f.beginPath(); f.moveTo(1704, 330); f.lineTo(1850, 252); f.stroke();
    g.save(); g.filter = 'blur(7px)'; g.drawImage(fc, X, Y); g.restore();
    // the meadow: crimson under the mist, darkening toward us
    const gr = g.createLinearGradient(0, 520, 0, Y + Hd);
    gr.addColorStop(0, '#3e2444'); gr.addColorStop(.12, '#2c0e26'); gr.addColorStop(.4, '#1c0718'); gr.addColorStop(1, '#0a0409');
    g.fillStyle = gr; g.beginPath(); g.moveTo(X, Y + Hd); for (let x = X; x <= X + Wd; x += 20) g.lineTo(x, 540 + Math.sin(x * .006) * 8 + Math.sin(x * .021) * 4); g.lineTo(X + Wd, Y + Hd); g.closePath(); g.fill();
    // the grass beyond him, out of focus
    const [tc, tg] = canvas(Wd, Hd); tg.translate(-X, -Y);
    for (let i = 0; i < 520; i++) {
      const x = X + R() * Wd, y = 548 + Math.pow(R(), 1.6) * 230, k = (y - 548) / 230;
      tuft(tg, R, x, y, 8 + k * 46 + R() * 14, 3 + Math.floor(R() * 3), 1.6 + k * 4, ['#3a1430', '#4a1a38', '#5a2040', '#6a2848'].map(c => mix(c, '#5a4c7a', .35 * (1 - k))), R() < .4 ? '#9a5a80' : null, .1, .3);
    }
    g.save(); g.filter = 'blur(3px)'; g.drawImage(tc, X, Y); g.restore();
    // mist lying on the meadow's far edge
    for (const [y, h, a] of [[548, 70, .3], [600, 110, .16]]) { const fg = g.createLinearGradient(0, y - h, 0, y + h); fg.addColorStop(0, rgba(C.fog, 0)); fg.addColorStop(.5, rgba(C.fog, a)); fg.addColorStop(1, rgba(C.fog, 0)); g.fillStyle = fg; g.fillRect(X, y - h, Wd, h * 2); }
    stamp(P, .9);
    airbrush(e, mx, my, mr * 2.4, mr * 2.4, '#9fb2ff', .14, 1);
    return P;
  });
}
const insGrassBack = () => grassStrip('fh.ins.gb', {
  x: -90, y: 560, w: 2100, h: 300, n: 300, seed: 4411, bw: 6, sway: .2, blades: 5,
  root: (x, R) => 772 + R() * 56, hgt: (x, R) => 46 + R() * 88,
  cols: ['#2c0a1c', '#3e0c22', '#561430', '#6c1a36', '#82223e'], lit: '#c25c7a', litP: .3,
  post: g => {   // leaves fallen on the ground among the roots
    const R = rng(4415);
    for (let i = 0; i < 30; i++) {
      const x = -60 + R() * 2040, y = 800 + R() * 40, s = 7 + R() * 7;
      g.save(); g.translate(x, y); g.rotate((R() - .5) * 1.2); g.scale(1, .45);
      g.fillStyle = R() < .5 ? '#5a1028' : '#3c0a1c'; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .7, s, 0); g.quadraticCurveTo(0, s * .7, -s, 0); g.fill(); g.restore();
    }
  },
});
const insGrassFront = () => grassStrip('fh.ins.gf', {
  x: -120, y: 500, w: 2160, h: 640, n: 190, seed: 4421, bw: 11, sway: .14, blades: 5,
  gate: (x, R) => (x > 560 && x < 1500) ? (R() < .45 ? .55 : 0) : 1,   // low and sparse in front of the arm, the hand and the lantern
  root: (x, R) => 930 + R() * 180,
  hgt: (x, R) => { const ed = clamp01((Math.abs(x - 1030) - 380) / 420); return 70 + R() * 90 + ed * ed * (170 + R() * 230); },
  cols: ['#0a0309', '#12050d', '#1c0812', '#2a0c18'], lit: '#5a2038', litP: .25,
  post: g => {
    const gr = g.createLinearGradient(0, 960, 0, 1140); gr.addColorStop(0, rgba('#08050c', 0)); gr.addColorStop(1, rgba('#050308', .8));
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(-120, 960, 2160, 180); g.globalCompositeOperation = 'source-over';
    blurPlate(g, 2);   // nearer than the focus
  },
});
// the grass just in front of him (roots along the forearm's near side): it nestles the arm, the hand and the lantern's
// foot in the meadow; low and sparse at the gauntlet so its three drawings read
const insGrassMid = () => grassStrip('fh.ins.gm', {
  x: -90, y: 700, w: 2100, h: 220, n: 260, seed: 4431, bw: 5, sway: .22, blades: 5,
  gate: (x, R) => (x > 1030 && x < 1210) ? (R() < .35 ? .45 : 0) : 1,
  root: (x, R) => 862 + R() * 34, hgt: (x, R) => x < 720 ? 46 + R() * 84 : 26 + R() * 52,   // taller in front of the cloak
  cols: ['#240816', '#34091e', '#4a1028', '#5e1630'], lit: '#a84a68', litP: .3,
});
// the grass round the helm: in front of it and behind the arm, it half hides the helm's foot
const insGrassHelm = () => grassStrip('fh.ins.gh', {
  x: 560, y: 600, w: 520, h: 250, n: 110, seed: 4461, bw: 6, sway: .2, blades: 5,
  gate: (x, R) => x > 990 ? 0 : 1,
  root: (x, R) => 800 + R() * 24, hgt: (x, R) => 34 + R() * 66 * (1 - .5 * clamp01((x - 860) / 130)),
  cols: ['#2a0a1a', '#3a0c20', '#4e122a', '#64182f'], lit: '#b04e6e', litP: .3,
});
// the mist lying on the ground round him, in front of the cloak and the helm's foot (behind the arm): drifting, on ones
function groundMist(g, M, t) {
  g.setTransform(...M);
  for (const [x, y, rx, ry, a, v] of [[40, 836, 380, 64, .22, 9], [420, 846, 400, 60, .2, 6], [770, 812, 280, 52, .17, 10]])
    airbrush(g, x + (t - 86.8) * v, y, rx, ry, C.fog, a, 1);
}
// the insert's figure, in px of the 1920×1080 layout (framed by the zoom about INS.push), in two layers so the grass and
// the mist can lie between them. Backlit by the moon: in his own shade, a hard cold rim on every edge toward the sky;
// warmed on the edges that face the lantern (wl(x, y, w) → { style, d } for a part at (x, y), or null).
// insertBody: the cloak over his back, hips and shoulder, the gorget, the great helm resting on the earth, tipped toward it.
// o.breath 0|1|2: the back rises (2 drawings on threes).
function insertBody(c, o, wl) {
  const K = WAKE, lw = 1.6, rim = { c: K.moon, d: [-6, 9] }, crim = { c: K.moonCloth, d: [-6, 9] }, bh = [0, 4, 8][o.breath ?? 0];
  const up = (pts, k = 1) => pts.map(([x, y, s]) => [x, y - bh * k * clamp01((x + 60) / 640), s]);
  // the cloak: its near side falls to the grass and the hem spreads in shallow waves; at the front it rounds over the
  // shoulder and falls past the elbow. Three hard folds fall from the high points (the hip, the shoulder blade, the
  // shoulder), each with its lit ridge beside it
  const capeTop = [[-140, 704], [-60, 660], [20, 628], [110, 620], [190, 636], [262, 652], [334, 640], [410, 616], [500, 596], [580, 590], [650, 604], [702, 640], [732, 700]];
  const hem = [[748, 836], [700, 852], [620, 842], [540, 856], [452, 844], [364, 858], [276, 846], [188, 860], [100, 850], [10, 862], [-70, 852], [-140, 860]];
  // the shoulder-blade and shoulder folds (the two in frame) are the deep ones: broad wedges with a darker core, and a
  // broad lit ridge along each (a tapered band of the cloak's light, a moonlit edge line on its crest); the hip fold
  // (out of frame left) stays a light one
  const folds = [[[420, 612], [400, 652], [378, 712], [340, 852], [500, 850], [484, 712], [458, 652]],
    [[600, 592], [584, 640], [566, 700], [546, 846], [678, 842], [664, 700], [640, 640]],
    [[100, 624], [84, 724], [48, 860], [146, 856], [132, 724]]];
  const cores = [[[424, 626], [410, 668], [396, 726], [372, 852], [452, 850], [446, 726], [440, 668]],
    [[604, 608], [594, 652], [584, 712], [572, 846], [628, 842], [622, 712], [616, 652]]];
  const ridges = [[[464, 628], [488, 676], [504, 740], [520, 848]], [[642, 606], [662, 654], [674, 718], [684, 840]]];
  const CP = cel(c, [...up(capeTop), [748, 780], ...hem], { ...K.cloak, so: [4, -18], sh: folds.map(f => up(f, .6)), s2: '#06071a', sh2: cores.map(f => up(f, .6)), ho: [0, 7], rim: crim, lw });
  c.save(); c.clip(CP);
  for (const r of ridges) {
    const sp = up(r, .6), RB = path(ribbon(sp, u => 4 + 18 * Math.min(1, u * 2.5)));
    c.fillStyle = mix(K.cloak.h, K.moonCloth, .12); c.fill(RB);
    line(c, sp.map(([x, y], i) => [x - 5 - i * 3, y]), mix(K.cloak.h, K.moonCloth, .6), 3.2);
  }
  { const f = folds[2], rd = up([[f[0][0] + 14, f[0][1] + 10], [f[4][0] + 12, f[4][1]], [f[3][0] + 9, f[3][1] - 16]], .6); line(c, rd, K.cloak.h, 7); line(c, rd.map(([x, y]) => [x + 2, y]), mix(K.cloak.h, K.moonCloth, .35), 2.4); }
  c.restore();
  // the gorget under the helm, in shade: two lames
  const GO = cel(c, [[706, 726], [790, 716], [872, 744], [916, 800], [880, 830], [760, 832], [712, 790]], { ...K.ironD, so: [3, -8], ho: [-1, 3], rim, lw });
  line(c, [[716, 768], [800, 754], [884, 782]], K.ironD.l, lw); line(c, [[718, 772], [800, 758], [884, 786]], K.ironD.h, lw * .8);
  if (wl) edgeLight(c, GO, wl(810, 780, 4));
  // the great helm, resting on the earth behind the arm, tipped toward it; the slit dark
  const [hx, hy, hs, hr] = INS.helm;
  greatHelm(c, hx, hy, hs, hr, { lw, so: [5, -9], ho: [-2, 4], rim, warm: wl && wl(hx, hy, 4.5) });
}
// insertArm: the forearm laid out east along the ground from under the cloak (the couter with its ribbed wing, the
// vambrace tapering to the wrist), the gauntlet (o.hand 0 open | 1 curling | 2 closed on grass; on threes)
function insertArm(c, o, wl) {
  const K = WAKE, I = K.iron, D = K.ironD, lw = 1.6, rim = { c: K.moon, d: [-5, 8] }, cx = 762, cy = 846;
  // the couter's wing: a ribbed shell fanned out behind the cop, toward the cloak, its edge gently lobed
  const wing = [[cx + 4, cy - 26]];
  for (let i = 0; i <= 8; i++) { const a = (140 + i * 11) * Math.PI / 180, r = i % 2 ? 46 : 49; wing.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8]); }
  wing.push([cx + 4, cy + 26]);
  cel(c, wing, { ...D, so: [2, -6], ho: [-1, 2.5], rim: { c: mix(rim.c, D.h, .4), d: [-2, 3.5] }, lw });
  for (let i = 1; i < 8; i += 2) { const a = (140 + i * 11) * Math.PI / 180; line(c, [[cx + Math.cos(a) * 28, cy + Math.sin(a) * 23], [cx + Math.cos(a) * 44, cy + Math.sin(a) * 35]], D.l, lw * .8); }
  // the vambrace, tapering from the elbow (78 px) to the wrist (44): its top face catches the sky above the medial
  // ridge, a specular streak along the ridge, a lame at the wrist
  const VA = cel(c, [[744, 850], [766, 808], [850, 813], [940, 820], [1010, 826], [1038, 829, 1], [1040, 873, 1], [1010, 875], [930, 880], [840, 886], [768, 889]], { ...I, so: [2, -11], ho: [-1, 3], rim, lw });
  c.save(); c.clip(VA);
  c.fillStyle = mix(I.f, I.h, .55); c.fill(path([[730, 790, 1], [1050, 816, 1], [1050, 845, 1], [1030, 846], [940, 840], [850, 834], [772, 830], [730, 828, 1]]));
  c.restore();
  line(c, [[772, 831], [850, 835], [940, 841], [1030, 846]], I.l, lw * .8);
  line(c, [[780, 827], [880, 832], [960, 837]], K.spec, 2.4);
  line(c, [[994, 826], [999, 850], [996, 874]], I.l, lw * .8); line(c, [[998, 826], [1003, 850], [1000, 874]], I.h, lw * .7);
  if (wl) edgeLight(c, VA, wl(900, 846, 4));
  // the cop on the elbow and its rolled edge
  const cp = new Path2D(); cp.ellipse(cx, cy, 34, 31, -.2, 0, TAU);
  const CO = cel(c, cp, { ...I, so: [4, -9], ho: [-2, 4], rim: { c: rim.c, d: [-3.5, 6] }, lw });
  g_rivet(c, cx + 3, cy - 2, 5, I);
  if (wl) edgeLight(c, CO, wl(cx, cy, 4));
  insGauntlet(c, o.hand ?? 0, lw, rim, wl && wl(1100, 848, 4));
}
// the insert's gauntlet, palm down in the grass, seen from the little-finger side (px of the layout, its wrist at
// (1040, 851)): a flared cuff with a lame and a rolled edge, the back of the hand in three plates under a knuckle ridge,
// four fingers of articulated lames (the far ones in shade). d: 0 open (laid flat toward the lantern), 1 curling (the
// knuckles rise, the tips dig in), 2 closed (a fist on a few blades of grass)
const GAUNT = [
  { back: [[4, -24], [26, -28], [46, -25], [60, -17, 1], [62, 14], [40, 21], [4, 22]], kn: [[56, -18], [59, 12]],
    fingers: [[[48, -14], [74, -15], [96, -13], [114, -9]], [[50, -7], [78, -7], [102, -4], [123, 1]], [[52, 1], [78, 3], [100, 6], [119, 11]], [[54, 9], [76, 11], [94, 14], [110, 19]]] },
  { back: [[4, -25], [26, -31], [46, -31], [60, -24, 1], [63, 10], [40, 20], [4, 22]], kn: [[56, -25], [60, 8]],
    fingers: [[[48, -24], [72, -26], [90, -16], [97, -1]], [[50, -16], [76, -17], [95, -6], [101, 9]], [[52, -7], [76, -7], [94, 3], [99, 17]], [[54, 2], [74, 3], [89, 12], [93, 23]]] },
  { back: [[4, -26], [26, -34], [46, -36], [60, -30, 1], [64, 6], [40, 19], [4, 22]], kn: [[56, -31], [61, 4]],
    fingers: [[[48, -30], [66, -28], [73, -15], [66, -5]], [[50, -22], [69, -19], [75, -6], [67, 3]], [[52, -13], [70, -9], [75, 4], [66, 12]], [[54, -4], [69, 0], [72, 12], [63, 20]]] },
];
function insGauntlet(c, d, lw, rim, wl) {
  const I = WAKE.iron, D = WAKE.ironD, G = GAUNT[d];
  c.save(); c.translate(1040, 851);
  // grass caught in the fist, behind the fingers
  if (d === 2) for (const [x, h, a] of [[62, 40, .55], [70, 52, .3], [77, 36, .05], [66, 30, -.35]]) blade(c, x, 22, h, a, 4.5, '#7e1c34');
  // the cuff, flared toward the forearm over the vambrace's end: a lame, a rolled edge
  const CU = cel(c, [[-38, -36], [-24, -32], [-10, -27], [6, -23, 1], [6, 23, 1], [-10, 26], [-24, 30], [-38, 33], [-45, -1]], { ...I, so: [2, -8], ho: [-1, 2.5], rim: { c: rim.c, d: [-3, 5] }, lw });
  line(c, [[-20, -30], [-24, -2], [-20, 28]], I.l, lw * .8); line(c, [[-17, -29], [-21, -2], [-17, 27]], I.h, lw * .7);
  line(c, [[-37, -34], [-43, -1], [-37, 31]], I.h, lw * 1.2);
  if (wl) edgeLight(c, CU, wl);
  // the fingers beyond (index, middle, ring), then the back of the hand, then the little finger, nearest
  const finger = (sp, w0, w1, M) => {
    for (let i = sp.length - 2; i >= 0; i--) {   // tip first: each lame laps over the next one out
      const a = sp[i], b = sp[i + 1], [ux, uy] = norm(b[0] - a[0], b[1] - a[1]), nx = -uy, ny = ux, n = sp.length - 1;
      const wa = lerp(w0, w1, i / n) / 2, wb = lerp(w0, w1, (i + 1) / n) / 2, last = i === n - 1, ex = last ? 0 : 4, bx = b[0] + ux * ex, by = b[1] + uy * ex;
      const pts = last ? [[a[0] + nx * wa, a[1] + ny * wa, 1], [bx + nx * wb * .6, by + ny * wb * .6], [bx + ux * 6, by + uy * 6, 1], [bx - nx * wb * .7, by - ny * wb * .7], [a[0] - nx * wa, a[1] - ny * wa, 1]]
        : [[a[0] + nx * wa, a[1] + ny * wa, 1], [bx + nx * wb, by + ny * wb, 1], [bx - nx * wb, by - ny * wb, 1], [a[0] - nx * wa, a[1] - ny * wa, 1]];
      const P = cel(c, pts, { ...M, so: [1, -3.5], ho: [-.4, 1.4], rim: M.rim === false ? null : { c: rim.c, d: [-1.3, 2.2] }, lw: lw * .85 });
      if (wl) edgeLight(c, P, wl);
    }
  };
  finger(G.fingers[0], 10, 6, { ...D, rim: false }); finger(G.fingers[1], 11, 6, { ...D, f: mix(D.f, I.f, .5), rim: false }); finger(G.fingers[2], 12, 6, { ...I, f: mix(I.f, D.f, .35) });
  const BK = cel(c, G.back, { ...I, so: [2, -8], ho: [-1, 3], rim, lw });
  c.save(); c.clip(BK);
  for (const x of [20, 36]) { line(c, [[x, -32], [x + 2, 24]], I.l, lw * .8); line(c, [[x + 3, -32], [x + 5, 24]], I.h, lw * .7); }
  c.restore();
  line(c, G.kn, I.h, lw * 1.4);
  if (wl) edgeLight(c, BK, wl);
  finger(G.fingers[3], 12, 6, I);
  c.restore();
}
// wakingInsert(S, o): o = { t, u (0..1 through the insert: the push), hand 0|1|2, ember 0..1, pulse 0..1, warm 0..1, breath 0|1|2 }
export function wakingInsert(S, o = {}) {
  const { g, e } = S, t = o.t ?? S.t, dk = Math.floor(t * 12 + 1e-6) % CYCLE;
  const z = lerp(INS.z[0], INS.z[1], o.u ?? 0), [px, py] = INS.push, M = f => { const zz = 1 + (z - 1) * f; return [zz, 0, 0, zz, px - px * zz, py - py * zz]; };
  const warm = o.warm ?? 0, pulse = o.pulse ?? 0, ember = o.ember ?? .15, L = INS.lan, [flx, fly] = lanternFlame(L.x, L.y, L);
  put(S, insertBack(), M(.45));
  g.setTransform(...M(.6)); fogBand(g, 560, 120, '#8890c0', .14, t, 10, 91);
  putC(S, insGrassBack()[dk], M(.95));
  // the lantern's pool on the ground round its foot
  const pr = 260 + 420 * warm + 60 * pulse, pa = .08 + .22 * warm + .16 * pulse;
  for (const ctx of [g, e]) {
    ctx.setTransform(...M(.95)); ctx.save(); ctx.globalCompositeOperation = ctx === g ? 'screen' : 'lighter';
    ctx.translate(L.x, L.y + L.s + 6); ctx.scale(1, .26);
    const q = ctx.createRadialGradient(0, 0, 0, 0, 0, pr); q.addColorStop(0, rgba(AMBER.f, pa * (ctx === g ? 1 : .5))); q.addColorStop(.45, rgba(AMBER.glow, pa * .4)); q.addColorStop(1, rgba(AMBER.deep, 0));
    ctx.fillStyle = q; ctx.fillRect(-pr, -pr, pr * 2, pr * 2); ctx.restore();
  }
  // the captain: the body (the cloak, the gorget, the helm), the grass and the mist round the helm's foot, then the arm.
  // The lantern's light on him: a hard amber band (3-5 px) on the edges that face it, growing with warm (from 88.3)
  // and with each heartbeat, and a soft wash nearest the flame
  const Mf = M(1), sx = Mf[0] * flx + Mf[4], sy = Mf[3] * fly + Mf[5], wk = Math.min(1, .25 + .75 * warm + .6 * pulse);
  const amb = Math.min(1, .1 + .9 * warm + .5 * pulse);
  const wl = ctx => {
    const st = ctx.createRadialGradient(sx, sy, 0, sx, sy, 1050);
    st.addColorStop(0, rgba(AMBER.f, amb)); st.addColorStop(.3, rgba(AMBER.glow, .9 * amb)); st.addColorStop(.75, rgba(AMBER.deep, .5 * amb)); st.addColorStop(1, rgba(AMBER.deep, .2 * amb));
    return (x, y, w) => { const [dx, dy] = norm(flx - x, fly - y), k = w * z; return { style: st, d: [dx * k, dy * k] }; };
  };
  const wash = c => {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop';
    const wg = c.createRadialGradient(sx, sy, 0, sx, sy, 760); wg.addColorStop(0, rgba(AMBER.glow, .4 * wk)); wg.addColorStop(.4, rgba(AMBER.deep, .14 * wk)); wg.addColorStop(1, rgba(AMBER.deep, 0));
    c.fillStyle = wg; c.fillRect(0, 0, W, H); c.restore();
  };
  celLayer(S, c => { ovaSet(c, x => { x.setTransform(...Mf); insertBody(x, o, amb > .02 ? wl(x) : null); }, 2.3 * z); wash(c); });
  putC(S, insGrassHelm()[dk], Mf);
  groundMist(g, Mf, t);
  celLayer(S, c => { ovaSet(c, x => { x.setTransform(...Mf); insertArm(x, o, amb > .02 ? wl(x) : null); }, 2.3 * z); wash(c); });
  // the lantern, set down in the grass: a contact shadow, the lantern, blades across its base
  g.setTransform(...Mf); e.setTransform(...Mf);
  contactShadow(g, L.x + 6, L.y + L.s + 2, 100, 16);
  lantern(g, e, PAL.moon, L.x, L.y, { s: L.s, rot: L.rot, t, ember: Math.min(1, ember + pulse * .35), glowR: 1.05 });
  { const R = rng(4441), sw = Math.sin(dk / CYCLE * TAU); for (let i = 0; i < 4; i++) tuft(g, R, L.x - 70 + i * 46 + R() * 10, L.y + L.s + 10 + R() * 8, 50 + R() * 30, 4, 5.5, ['#2a0818', '#3e0c22', '#58142c'], '#b0506c', .12 * sw, .3); }
  putC(S, insGrassMid()[dk], M(1.03));
  putC(S, insGrassFront()[dk], M(1.15));
  g.setTransform(...M(1.2)); particles(g, null, 'leaf', { n: 9, seed: 4451, t, vx: 70, vy: 46, box: [-200, -200, 2200, 1200], size: [9, 16], col: '#7a1c36', col2: '#3c0818', a: .9, sway: 34, spin: 2.2 });
  // the lantern's light in the mist round it
  g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.globalCompositeOperation = 'screen';
  const r = 420 + 520 * warm + 80 * pulse, a = .05 + .14 * warm + .12 * pulse;
  const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r); gr.addColorStop(0, rgba(AMBER.glow, a)); gr.addColorStop(.5, rgba(AMBER.deep, a * .35)); gr.addColorStop(1, rgba(AMBER.deep, 0));
  g.fillStyle = gr; g.fillRect(sx - r, sy - r, r * 2, r * 2); g.restore();
  g.setTransform(1, 0, 0, 1, 0, 0); e.setTransform(1, 0, 0, 1, 0, 0);
}
// build the insert's plates and pose the kneeling captain ahead of time (called when the shot module loads), so no
// build lands on a frame
// every plate of T17 (the wide's layers and the insert's), built at load: the shot's first frame pays for none
export function preloadAwakening() {
  skyPlate(); cloudPlate(); farPlate(); midPlate(); mainPlate(); grassBack(); grassFront(); grassFore();
  insertBack(); insGrassBack(); insGrassHelm(); insGrassMid(); insGrassFront(); kneelLantern(); elderSprite(); elderVeiled();
}
export { lanternFlame };
