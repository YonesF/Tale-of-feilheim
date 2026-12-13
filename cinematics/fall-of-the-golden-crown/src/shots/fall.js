// T13 The Fall (58.6–65.6): the defeat told in five fragments cut on the beat (TREATMENT §6, §7). No duel, no figure
// standing over the captain, no words on screen; whoever wields the golden blade stays out of frame.
//   (a) 58.6–59.8  a gilded blade raised into a white-gold blaze; the camera tilts up it while a glint runs to the point
//   (b) 59.8–60.8  a ring of helms around us in the dark, silhouettes against a crimson haze; their visor slits catch
//                  fire from the middle outward, pair by pair (on threes), under a slow push; once the ring has closed
//                  (60.458) a cut to the king's eyes in the dark: two almond eyes (Aldric's, as in T07), their crimson
//                  irises flaring in, one sharp glint; nothing else of him
//   (c) 60.8–61.6  the captain's sword breaks: an impact frame (2 frames, monochrome, inverted), a return flash (.55, .22),
//                  then the blade in two pieces, shards and sparks flying (on ones), a short shake, the hand recoiling;
//                  his steel carries the lantern's amber along its lower edge, never crimson
//   (d) 61.6–64.6  the fall: the captain falling backwards, a backlit silhouette against a crimson sky, the cape
//                  streaming, held as a painted freeze-frame (a harmony still) under a slow multiplane push; the core of
//                  light swells with the climax chord (62.2)
//   (e) 64.6–65.6  insert, high angle on the flagstones: the lantern rolls away in a slowing arc (clunking over the
//                  corners of its cage, on twos), still lit, and comes to rest with a small rock
// Halation: golden on (a), crimson on (b)–(d) (the captain himself is never lit crimson: his rim is the white-gold of
// the core behind him), amber on (e). One flash in the whole tableau (the break, at 60.8).
// Local helpers only (no kit file is changed): painted cloud banks, a silhouette splitter and edge bands (rims), the
// sword in close-up, a floor projection; the captain's empty scabbard is cut away here, from the kit's solved skeleton.
import { W, H, TAU, canvas, poly, cel, line, hex, rgba, mix, rng, airbrush, vgrad } from '../cel.js';
import { PAL, AMBER, CRIMSON } from '../pal.js';
import { T, seg, clamp, smooth, easeOut, q12 } from '../story.js';
import { celLayer } from '../layer.js';
import { asset } from '../assets.js';
import { particles, godRays, speedLines, flare } from '../fx.js';
import { lantern, lanternFlame } from '../kit/props.js';
import { knight, gildedBlade } from '../kit/knight.js';
import { aldricEye } from '../kit/aldric.js';

const lerp = (a, b, u) => a + (b - a) * u;
const FR = { a: 58.6, b: T.fragB, c: T.fragC, d: T.fragD, e: T.fragE, end: T.hardSilence };

// ———————————————— shared tools ————————————————
// a camera: the plate point (fx, fy) lands on the screen point (cx, cy), zoomed z, rolled r (rad)
function camOn(x, c) { x.translate(c.cx, c.cy); if (c.r) x.rotate(c.r); if (c.z !== 1) x.scale(c.z, c.z); x.translate(-c.fx, -c.fy); }
function camPt(c, p) {
  const dx = (p[0] - c.fx) * c.z, dy = (p[1] - c.fy) * c.z, cs = Math.cos(c.r || 0), sn = Math.sin(c.r || 0);
  return [c.cx + dx * cs - dy * sn, c.cy + dx * sn + dy * cs];
}
function drawAt(x, img, c, o = {}) {
  x.save(); camOn(x, c); if (o.a != null) x.globalAlpha = o.a; if (o.op) x.globalCompositeOperation = o.op;
  x.drawImage(img, o.dx || 0, o.dy || 0); x.restore();
}
const stops = (gr, list) => { for (const [o, c] of list) gr.addColorStop(o, c); return gr; };
const disc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
// a black copy of a layer: drawn on the glow canvas it stops the light behind the layer from blooming through it
function maskOf(src) {
  const [m, g] = canvas(src.width, src.height);
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, m.width, m.height);
  return m;
}
// the edge band of a layer on the side facing a light: the layer minus itself shifted away from the light by d (px)
function edgeBand(src, d, col) {
  const [c, g] = canvas(src.width, src.height);
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'destination-out'; g.drawImage(src, d[0], d[1]);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return c;
}
// Split a drawn layer (built once, at load): the pixels keep(r, g, b) accepts (a burning slit, a lantern's glass and
// flame) are copied to a second canvas; every pixel of the layer is flattened toward col, keeping `form` of its own
// colour so the plates still read faintly through the silhouette.
function splitLayer(src, col, keep, form = 0) {
  const w = src.width, h = src.height, sg = src.getContext('2d'), id = sg.getImageData(0, 0, w, h), d = id.data;
  const [kc, kg] = canvas(w, h), kd = kg.createImageData(w, h), o = kd.data, [cr, cg, cb] = hex(col);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    if (keep && keep(r, gg, b)) { o[i] = r; o[i + 1] = gg; o[i + 2] = b; o[i + 3] = d[i + 3]; }
    d[i] = cr + (r - cr) * form; d[i + 1] = cg + (gg - cg) * form; d[i + 2] = cb + (b - cb) * form;
  }
  sg.putImageData(id, 0, 0); kg.putImageData(kd, 0, 0);
  return kc;
}
// A painted cloud bank (plates and the harmony still), lit −1: from above, +1: from below. The band breaks into two or
// three heaps with gaps between them; each heap is a few big lobes and many small ones of uneven size and spacing,
// highest in its middle. Its body is airbrushed: lit tone at the top fading to a shadow tone and then to nothing at the
// base (no hard base, no line there); soft lit swells inside the big lobes and soft shadows under them. Only the edge
// toward the light carries a hard lit rim, widest where the edge faces the light (lx: the light's x relative to the bank,
// px) and gone where it turns away; a fine coloured line runs over the lit top only. o: b0 lit tone, b1 shadow tone,
// h rim, hw rim width, l line, lw, bend, haze, lx.
function cloudMass(g, R, x, y, len, th, o) {
  const lit = o.lit ?? -1, hw = o.hw ?? 5, x0 = -len / 2;
  const nm = Math.min(3, (len > 900 ? 3 : 2) - (R() < .25 ? 1 : 0) + (R() < .2 ? 1 : 0)) || 1;
  const wts = []; for (let i = 0; i < nm; i++) wts.push(.6 + R() * .9);
  const gap = o.gap ? len * (o.gap[0] + R() * (o.gap[1] - o.gap[0])) : len * (.02 + R() * .05), sw = wts.reduce((a, b) => a + b, 0), avail = len - gap * (nm - 1);
  g.save(); g.translate(x, y); g.scale(1, -lit);   // local frame: the light above (−y)
  airbrush(g, 0, -th * .1, len * .56, th * 1.4, o.b1, o.haze ?? .3, .95);
  let at = x0;
  const bend = xx => { const u = clamp((xx - x0) / len); return (o.bend ?? 0) * 4 * u * (1 - u) * -lit; };
  for (let i = 0; i < nm; i++) {
    const ml = avail * wts[i] / sw, mc = at + ml / 2, mth = th * (.65 + R() * .6) * (nm > 1 && i !== Math.floor(nm / 2) ? .85 : 1.1);
    heap(g, R, mc, (R() - .5) * th * .45 + bend(mc), ml, mth, o, hw, (o.lx ?? 0) - mc);
    at += ml + gap;
  }
  g.restore();
}
// o.vary heaps (the harmony still) are painted on a scratch layer and faded to nothing above their base before they are
// laid on the plate, and their outline is sampled across the full width of their lobes: no straight clip edge anywhere.
let heapScratch = null;
function heap(g, R, cx, cy, len, th, o, hw, lx) {
  if (!o.vary) return heapPaint(g, R, cx, cy, len, th, o, hw, lx);
  const W0 = g.canvas.width, H0 = g.canvas.height;
  if (!heapScratch || heapScratch[0].width !== W0 || heapScratch[0].height !== H0) heapScratch = canvas(W0, H0);
  const [sc, sg] = heapScratch;
  sg.setTransform(1, 0, 0, 1, 0, 0); sg.clearRect(0, 0, W0, H0); sg.setTransform(g.getTransform());
  heapPaint(sg, R, cx, cy, len, th, o, hw, lx, g);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sc, 0, 0); g.restore();
}
function heapPaint(g, R, cx, cy, len, th, o, hw, lx, g0) {
  const env = u => Math.pow(Math.sin(Math.PI * clamp(u)), .7), lobes = [], vary = !!g0;
  const nb = 2 + Math.floor(R() * 1.5 + len / 420), vy = o.vary;   // the big lobes, then the small ones, uneven in size and spacing
  // (o.vary: one dominant lobe, the others much smaller and unevenly spaced, few small ones: a heap, not a row of scallops)
  const big = vy ? Math.floor(R() * nb) : -1;
  for (let i = 0; i < nb; i++) {
    const u = vy ? .14 + .72 * (i + .1 + R() * .8) / nb : .18 + .64 * (i + .2 + R() * .6) / nb;
    const rk = vy ? (i === big ? 1.05 + R() * .35 : .32 + Math.pow(R(), 1.5) * .5) : .55 + R() * .5;
    lobes.push([u, th * rk * (.55 + .45 * env(u)), 1]);
  }
  const ns = vy ? 2 + Math.floor(R() * 4 + len / 220) : 6 + Math.floor(R() * 6 + len / 80);
  for (let i = 0; i < ns; i++) { const u = .04 + R() * .92, r = th * (.14 + Math.pow(R(), vy ? 2.2 : 1.6) * (vy ? .3 : .42)) * (.5 + .5 * env(u)); lobes.push([u, r, 0]); }
  const L = lobes.map(([u, r, big]) => [cx - len / 2 + len * u, cy - th * .42 * env(u) + r * (.35 + R() * .25), r, big]);
  const n = Math.max(40, Math.round(len / 5)), top = [], base = [], onLobe = [], ph = R() * TAU;
  // (vary: sampled from the leftmost lobe's edge to the rightmost one's, so no lobe is cut by a vertical edge)
  const xa = vary ? Math.min(cx - len / 2, ...L.map(q => q[0] - q[2])) - 2 : cx - len / 2, xb = vary ? Math.max(cx + len / 2, ...L.map(q => q[0] + q[2])) + 2 : cx + len / 2;
  for (let i = 0; i <= n; i++) {
    const xx = xa + (xb - xa) * i / n, u = (xx - (cx - len / 2)) / len;
    let yt = cy + th * .1 - th * .12 * env(u), on = false;
    for (const [lx2, ly, r] of L) { const d = xx - lx2; if (d * d < r * r) { const y2 = ly - Math.sqrt(r * r - d * d); if (y2 < yt) { yt = y2; on = true; } } }
    top.push([xx, yt]); onLobe.push(on); base.push([xx, cy + th * (.3 + .08 * Math.sin(u * 7 + ph)) * env(u) + th * .05]);
  }
  const body = poly([...top, ...base.slice().reverse()]);
  const ytop = Math.min(...top.map(q => q[1]));
  // the body: lit tone at the top, shadow tone below, fading out toward the base
  airbrush(vary ? g0 : g, cx, cy + th * .05, len * .62, th * .7, o.b1, .4, 1);   // the heap's body sinking into the haze below it
  const gr = g.createLinearGradient(0, ytop, 0, cy + th * .3);
  gr.addColorStop(0, mix(o.b0, o.b1, .15)); gr.addColorStop(.4, mix(o.b0, o.b1, .6)); gr.addColorStop(.62, rgba(o.b1, .8)); gr.addColorStop(.9, rgba(o.b1, 0));
  g.fillStyle = gr; g.fill(body);
  g.save(); g.clip(body);
  // soft swells inside the big lobes (toward the light), soft shadows under them
  for (const [lx2, ly, r, big] of L) {
    if (!big) continue;
    airbrush(g, lx2 + Math.sign(lx || 1) * r * .12, ly - r * .3, r * .85, r * .5, o.b0, .55, .9);
    airbrush(g, lx2 - Math.sign(lx || 1) * r * .2, ly + r * .55, r * 1.1, r * .35, o.b1, .45, .9);
  }
  for (let i = 0; i < 10; i++) airbrush(g, cx + (R() - .5) * len * .8, cy - R() * th * .5, 30 + R() * len * .08, 8 + R() * th * .2, R() < .5 ? o.b0 : o.b1, .18);
  g.restore();
  // the hard lit rim and the fine line, along the top only, where the edge faces the light
  const Lp = o.ly != null ? [o.lx, -o.ly] : [lx, -th * 5 + cy], rt = o.rimT ?? .15, band = [], inner = [], w = [];
  for (let i = 0; i <= n; i++) {
    const a = top[Math.max(0, i - 1)], b = top[Math.min(n, i + 1)], sl = (b[1] - a[1]) / ((b[0] - a[0]) || 1), nl = Math.hypot(sl, 1);
    const nx = sl / nl, ny = -1 / nl, dx = Lp[0] - top[i][0], dy = Lp[1] - top[i][1], dl = Math.hypot(dx, dy) || 1;
    const f = clamp(((nx * dx + ny * dy) / dl - rt) / (1 - rt)), fade = env(i / n);
    w.push(vary && !onLobe[i] ? 0 : hw * Math.pow(f, .8) * (.4 + .6 * fade));   // (vary: the rim and line ride the lobes only)
  }
  top.forEach((q, i) => { band.push(q); inner.push([q[0], q[1] + w[i]]); });
  g.save(); g.clip(body); g.fillStyle = o.h; g.fill(poly([...band, ...inner.reverse()])); g.restore();
  g.strokeStyle = o.l; g.lineWidth = o.lw ?? 1.4; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); let on = false;
  top.forEach((q, i) => { if (w[i] > hw * .15) { on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); on = true; } else on = false; });
  g.stroke();
  if (!vary) return;
  // fade the whole heap out above its shallowest base, so neither the base nor a lobe cut by it shows as an edge
  const yB = cy + th * .05, yA = Math.min(cy - th * .3, ytop + (yB - ytop) * .55);
  const fm = g.createLinearGradient(0, yA, 0, yB); fm.addColorStop(0, '#000'); fm.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.globalCompositeOperation = 'destination-in'; g.fillStyle = fm; g.fillRect(xa - 4000, ytop - 4000, xb - xa + 8000, 8000); g.restore();
}

// ———————————————— (a) the gilded blade ————————————————
// The plate is taller than the frame: the tilt slides it down (screen y = plate y − y0) with the blade.
const A = { w: W, h: 1580, core: [1004, 330], fist: [1000, 1180], s: 1.12, rot: -.035, y0: 500, y1: 80 };
function blazePlate() {
  return asset('fall:blaze', () => {
    const { w, h } = A, [cx, cy] = A.core, [c, g] = canvas(w, h), [ce, e] = canvas(w, h);
    vgrad(g, 0, 0, w, h, [[0, '#e8a868'], [.22, '#b05848'], [.45, '#5a2040'], [.7, '#24102c'], [1, '#0c0614']]);
    g.fillStyle = stops(g.createRadialGradient(cx, cy, 0, cx, cy, 1250), [[0, 'rgba(255,252,240,1)'], [.05, 'rgba(255,238,196,1)'],
      [.18, 'rgba(255,196,120,.8)'], [.42, 'rgba(214,104,70,.35)'], [1, 'rgba(110,36,60,0)']]);
    g.fillRect(0, 0, w, h);
    // painted cloud banks under the blaze, their tops lit by it; the far ones thin and high, the near ones heavy and low
    const R = rng(1307);
    for (let i = 0; i < 10; i++) {
      const y = 520 + i * 104 + R() * 40, x = (i % 2 ? .62 : .3) * w + (R() - .5) * 700, len = 560 + R() * 700 + i * 50, th = 46 + i * 11 + R() * 28;
      const k = clamp(1 - Math.hypot(x - cx, y - cy) / 1150);
      cloudMass(g, R, x, y, len, th, { lit: -1, bend: (R() - .5) * 40, b0: mix('#4a1c34', '#a04e50', k), b1: mix('#1a0a1e', '#4a1c34', k),
        h: mix('#c86858', '#ffe6b0', k), hw: 4 + 6 * k, l: mix('#12060e', '#3a1420', k), haze: .25, lx: cx - x });
    }
    e.fillStyle = '#000'; e.fillRect(0, 0, w, h);
    godRays(g, e, cx, cy, { n: 16, spread: TAU, dir: 0, len: 1500, w0: 10, w1: 56, col: '#fff0c4', a: .11, ea: .24, seed: 21 });
    e.globalCompositeOperation = 'lighter';
    e.fillStyle = stops(e.createRadialGradient(cx, cy, 0, cx, cy, 640), [[0, 'rgba(255,250,232,.8)'], [.18, 'rgba(255,226,160,.45)'],
      [.5, 'rgba(240,150,80,.12)'], [1, 'rgba(160,60,40,0)']]);
    e.fillRect(0, 0, w, h); e.globalCompositeOperation = 'source-over';
    return { c, ce };
  });
}
function fragA(S) {
  const { g, e, t } = S, u = seg(t, FR.a, FR.b), k = 1 - (1 - u) * (1 - u);   // the tilt starts moving on the cut
  const y0 = lerp(A.y0, A.y1, k), P = blazePlate();
  g.drawImage(P.c, 0, -y0); e.drawImage(P.ce, 0, -y0);
  const blaze = .45 + .4 * smooth(seg(t, FR.a, FR.b - .15));
  let r;
  celLayer(S, G => {
    G.translate(A.fist[0], A.fist[1] - y0); G.rotate(A.rot); G.scale(A.s, A.s);
    r = gildedBlade(G, null, PAL.golden, { k: seg(t, FR.a + .08, FR.b - .12), blaze, t, glow: false, gem: 'crimson' });
  });
  r.glow(e);
  particles(g, e, 'dust', { n: 40, seed: 58, t: t - FR.a, vx: 5, vy: -60, size: [3, 8], col: '#fff1cc', a: .75, glow: true, sway: 12 });
  const [tx, ty] = r.pt.tip;
  flare(e, tx, ty, .45 + .4 * blaze, '#ffe0a0', { ghosts: false, streak: 600, spikes: 8, rot: .25 + (t - FR.a) * .3 });
  return { haloTint: [1, .66, .32], bloom: .9, halo: .3 };
}

// ———————————————— (b) the ring of visors ————————————————
// A low camera inside a ring of knights: the near ones loom at the frame's edges, the far ones stand small in the middle
// against a crimson haze; all are silhouettes (the kit's figure flattened) with a thin crimson rim along their tops.
// Their slits are split off at load into a second plate, laid in helm by helm as each catches fire.
const B = { m: 110, push: [960, 450] };
const RING = [   // [visor x, visor y (screen at push 0), scale, flip, depth 0 far … 1 near]
  [962, 458, .74, false, 0],
  [742, 446, .96, false, .2], [1184, 442, .96, true, .2],
  [462, 404, 1.42, false, .5], [1466, 396, 1.42, true, .5],
  [118, 322, 2.3, false, 1], [1812, 308, 2.3, true, 1],
];
function ringPlate() {
  return asset('fall:ring', () => {
    const m = B.m, w = W + 2 * m, h = H + 2 * m;
    const [c0, g0] = canvas(w, h), [c1, g1] = canvas(w, h), [ce, e] = canvas(w, h), [mc] = canvas(8, 8);
    // the dark: near-black, a crimson-violet haze low behind the far helms, smoke
    g0.fillStyle = '#060309'; g0.fillRect(0, 0, w, h);
    g0.fillStyle = stops(g0.createRadialGradient(960 + m, 560 + m, 0, 960 + m, 560 + m, 900), [[0, '#4a1834'], [.35, '#2a0c24'], [.75, '#10060f'], [1, 'rgba(6,3,9,0)']]);
    g0.save(); g0.translate(0, 560 + m); g0.scale(1, .55); g0.translate(0, -(560 + m)); g0.fillRect(0, 0, w, h * 2); g0.restore();
    const R = rng(4402);
    for (let i = 0; i < 16; i++) airbrush(g0, 960 + m + (R() - .5) * 1700, 520 + m + (R() - .5) * 360, 220 + R() * 300, 50 + R() * 70, R() < .5 ? '#4a1a34' : '#140810', .22);
    e.fillStyle = '#000'; e.fillRect(0, 0, w, h);
    e.fillStyle = stops(e.createRadialGradient(960 + m, 540 + m, 0, 960 + m, 540 + m, 620), [[0, 'rgba(150,34,62,.26)'], [1, 'rgba(60,10,30,0)']]);
    e.fillRect(0, 0, w, h);
    const v0 = { false: knight(mc.getContext('2d'), null, PAL.sil, { view: 'q', pose: 'stand', ova: true, glow: false }).pt.visor,
      true: knight(mc.getContext('2d'), null, PAL.sil, { view: 'q', pose: 'stand', ova: true, flip: true, glow: false }).pt.visor };
    const knights = [];
    RING.forEach(([vx, vy, s, flip, dep], i) => {
      const [tc, tg] = canvas(w, h), v = v0[flip];
      tg.translate(vx + m - v[0] * s, vy + m - v[1] * s); tg.scale(s, s);
      knight(tg, null, PAL.sil, { view: 'q', pose: 'stand', ova: true, flip, corrupt: 1, cape: i * .23, wind: .25, light: [flip ? -.5 : .5, -.8], glow: false });
      const slit = splitLayer(tc, mix('#2a1228', '#09040b', dep), (r, gg, b) => r > 150 && r - gg > 70 && r - b > 40, .1);
      // the rim: the crimson haze catching the tops of the helms, plumes and pauldrons
      const tg2 = tc.getContext('2d'); tg2.setTransform(1, 0, 0, 1, 0, 0);
      tg2.save(); tg2.globalCompositeOperation = 'source-atop'; tg2.globalAlpha = .85;
      tg2.drawImage(edgeBand(tc, [flip ? 2 : -2, 4 + 2 * dep], mix('#8a2a48', '#c03a58', dep)), 0, 0); tg2.restore();
      g0.drawImage(tc, 0, 0); g1.drawImage(slit, 0, 0);
      e.globalCompositeOperation = 'destination-out'; e.drawImage(tc, 0, 0); e.globalCompositeOperation = 'source-over';
      knights.push({ v: [vx + m, vy + m], s, flip });
    });
    return { c0, c1, ce, knights };
  });
}
function visorGlow(e, p, k, star) {
  e.save(); e.globalCompositeOperation = 'lighter'; e.translate(p[0], p[1]);
  const r = 40 * k;
  e.save(); e.scale(1, .4);     // a slit, not an eye: the burn spreads sideways
  e.fillStyle = stops(e.createRadialGradient(0, 0, 0, 0, 0, r), [[0, rgba(CRIMSON.core, .95)], [.3, rgba(CRIMSON.glow, .55)], [1, rgba(CRIMSON.deep, 0)]]);
  e.fillRect(-r, -r, 2 * r, 2 * r); e.restore();
  if (star > 0) {
    e.strokeStyle = rgba(CRIMSON.core, .9 * star); e.lineCap = 'round';
    for (const [dx, dy, L, wd] of [[1, 0, 150, 3], [0, 1, 46, 2]]) {
      e.lineWidth = wd; e.beginPath(); e.moveTo(-dx * L * k * star, -dy * L * k * star); e.lineTo(dx * L * k * star, dy * L * k * star); e.stroke();
    }
  }
  e.restore();
}
function fragB(S) {
  const { g, e, t } = S, u = seg(t, FR.b, FR.c), P = ringPlate();
  const c = { cx: B.push[0], cy: B.push[1], z: 1 + .07 * u, r: .02 * u, fx: B.push[0] + B.m, fy: B.push[1] + B.m };
  drawAt(g, P.c0, c); drawAt(e, P.ce, c);
  P.knights.forEach((kn, i) => {
    const ti = FR.b + .125 * (1 + Math.ceil(i / 2));            // from the middle outward, pair by pair, on threes
    if (t < ti - 1e-6) return;
    g.save(); camOn(g, c); g.clip(disc(kn.v[0], kn.v[1], 70 * kn.s)); g.drawImage(P.c1, 0, 0); g.restore();
    const age = t - ti, star = age < .125 ? 1 - age / .125 * .5 : 0;
    visorGlow(e, camPt(c, kn.v), (.45 + .55 * kn.s) * (.85 + .15 * Math.sin(t * 9 + i * 2.1)), star);
  });
  return { haloTint: [1, .16, .22], bloom: .95, halo: .38 };
}

// ———————————————— (b′) the king's eyes in the dark ————————————————
// The ring closed, a cut to the dark: Aldric's eyes (the kit's T07 eye, twice, mirrored), faintly lit by their own
// crimson, nothing else of him (no face, no crown, no duel). The irises flare in on ones; one sharp crimson glint in the
// screen-right eye, as in T07. A small flare only, no large-area flash. The cut lands on frame 1451, on the visors' threes.
const EY = { t: 60 + 11 / 24, s: .4, y: 420, dx: 410 };
// the eyes' own colour model: in the dark, lit only by their crimson from within (the skin near black with faint lit
// planes, dusky whites, the brows' white locks catching the glow from below); the iris ring stays the protected CRIMSON
const PE = { ...PAL.backCrimson,
  skinOld: { f: '#2a1220', s: '#14070e', h: '#5e2438', l: '#0c0408' },
  hairWhite: { f: '#82425c', s: '#3e1a2c', h: '#d88aa0', l: '#1a0610' },
  eyeOld: { f: '#4a1c2c', s: '#1e0a14', h: '#b05068', l: '#0a0306' },
  cloth: { f: '#b07280', s: '#6a3244', h: '#f0b8c4', l: '#2a0c18' },
};
function eyesPlate() {
  return asset('fall:eyes', () => {
    const [c, g] = canvas(W, H), eyes = [];
    g.fillStyle = '#050207'; g.fillRect(0, 0, W, H);
    for (const dir of [1, -1]) {   // dir 1: the screen-left eye (the nose to its right); −1 mirrored
      eyes.push(aldricEye(g, null, PE, { x: 960 - dir * EY.dx, y: EY.y, s: EY.s, dir, crimson: 1, expr: 'cold', lid: .4, look: [0, .14] }));
    }
    // the darkness: the pool of their own light round each eye (brow to cheek), black beyond
    const [mc, mg] = canvas(W, H);
    mg.fillStyle = '#000'; mg.fillRect(0, 0, W, H); mg.globalCompositeOperation = 'lighter';
    for (const dir of [1, -1]) {
      mg.save(); mg.translate(960 - dir * EY.dx - dir * 20, EY.y - 30); mg.scale(1, .66);
      mg.fillStyle = stops(mg.createRadialGradient(0, 0, 0, 0, 0, 400), [[0, 'rgba(255,255,255,1)'], [.45, 'rgba(255,255,255,.9)'], [.75, 'rgba(150,120,140,.35)'], [1, 'rgba(0,0,0,0)']]);
      mg.fillRect(-420, -420, 840, 840); mg.restore();
    }
    g.globalCompositeOperation = 'multiply'; g.drawImage(mc, 0, 0); g.globalCompositeOperation = 'source-over';
    return { c, eyes: eyes.map(r => ({ iris: r.iris, glint: r.glint })) };
  });
}
function fragEyes(S) {
  const { g, e, t } = S, P = eyesPlate(), f = Math.floor((t - EY.t) * 24 + 1e-6), u = seg(t, EY.t, FR.c);
  const c = { cx: 960, cy: EY.y, z: 1 + .03 * u, r: 0, fx: 960, fy: EY.y };
  g.fillStyle = '#050207'; g.fillRect(0, 0, W, H);
  drawAt(g, P.c, c);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  // the irises: their glow comes up over four frames (light on ones), then breathes a little
  const k = Math.min(1, (f + 1) / 4) * (.92 + .08 * Math.sin(t * 11));
  e.save(); e.globalCompositeOperation = 'lighter';
  for (const q of P.eyes) {
    const [x, y] = camPt(c, q.iris), r = 96;
    e.fillStyle = stops(e.createRadialGradient(x, y, 0, x, y, r), [[0, rgba(CRIMSON.core, .5 * k)], [.3, rgba(CRIMSON.glow, .26 * k)], [1, rgba(CRIMSON.deep, 0)]]);
    e.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  e.restore();
  // one sharp glint in the screen-right eye (a four-point star cel, as in T07), flaring over frames 2–6
  const gl = f < 2 ? 0 : Math.sin(Math.PI * clamp((f - 1.5) / 5));
  if (gl > .02) {
    const [gx, gy] = camPt(c, P.eyes[1].glint), r = 48 * gl, st = [];
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2, rr = i % 2 ? r * .15 : r * (i % 4 ? .6 : 1); st.push([gx + Math.cos(a) * rr, gy + Math.sin(a) * rr, 1]); }
    cel(g, st, { f: CRIMSON.f, l: CRIMSON.deep, lw: 2 });
    g.fillStyle = CRIMSON.core; g.beginPath(); g.arc(gx, gy, r * .16, 0, TAU); g.fill();
    visorGlow(e, [gx, gy], .5 + .3 * gl, 0);
  }
  return { haloTint: [1, .16, .22], bloom: .95, halo: .38 };
}

// ———————————————— (c) the sword breaks ————————————————
// The captain's longsword in close-up (the kit's design drawn large: a steel blade with a fuller and a bright edge, gold
// quillons, a leather grip, a gold disc pommel), in kit units ×C.k; the crossguard at C.at, the blade toward the upper
// right. Night colours: cool steel catching the crimson sky along its lower edge. Light from above (local −y).
const C = { at: [372, 842], ang: -.42, k: 3.9, len: 420, brk: .39, grip: 84 };
const CC = {
  steel: { f: '#c9c5da', s: '#7a7194', h: '#ffffff', l: '#2a2240' }, fuller: '#958cb0', amber: AMBER.f,
  gold: { f: '#d9a244', s: '#8a5626', h: '#ffe6a0', l: '#4a280c' }, leather: { f: '#5a3428', s: '#36201a', l: '#1a0c08' },
  plate: { f: '#8a7a9c', s: '#4a3c60', h: '#d6c8e4', l: '#221830' },   // the gauntlet, turned away from the burst
};
const ZIG = [[2, -17], [-9, -6], [6, 2], [-4, 10], [3, 17]];   // the break across the blade (x relative to the break)
function bladeOutline(part) {
  const L = C.len, bx = L * C.brk, z = ZIG.map(([x, y]) => [bx + x, y, 1]);
  if (part === 'stub') return [[6, -17, 1], ...z, [6, 17, 1]];
  if (part === 'piece') return [...z.slice().reverse(), [L * .5, 16], [L - 54, 15], [L, 0, 1], [L - 54, -15], [L * .5, -16]];
  return [[6, -17, 1], [L * .5, -16], [L - 54, -15], [L, 0, 1], [L - 54, 15], [L * .5, 16], [6, 17, 1]];
}
function drawBlade(g, part, hot = 0) {
  const st = CC.steel, lw = 2.6 / C.k;
  const BP = cel(g, bladeOutline(part), { f: st.f, s: st.s, so: [0, -3.4], h: st.h, ho: [0, 1.4], l: st.l, lw });
  g.save(); g.clip(BP);
  g.fillStyle = CC.fuller; g.fill(poly([[8, -3.5], [C.len - 80, -2.5], [C.len - 80, 2.5], [8, 3.5]]));                   // the fuller
  // the lantern's amber along the lower edge, fading toward the point (as T12 lights the blade; never crimson: his steel)
  const am = g.createLinearGradient(8, 0, C.len * .9, 0);
  am.addColorStop(0, rgba(CC.amber, .55)); am.addColorStop(.55, rgba(CC.amber, .24)); am.addColorStop(1, rgba(CC.amber, 0));
  g.fillStyle = am; g.fill(poly([[8, 9], [C.len * .9, 7.5], [C.len * .9, 11], [8, 13]]));
  g.fillStyle = '#ffffff'; g.fill(poly([[10, -15], [C.len * .97, -11.5], [C.len * .97, -9.5], [10, -12]]));              // the edge
  if (hot > 0) {   // the broken end still white-hot
    const bx = C.len * C.brk, gr = g.createLinearGradient(bx - 40, 0, bx + 40, 0);
    gr.addColorStop(0, 'rgba(255,200,120,0)'); gr.addColorStop(.5, rgba('#ffe8c0', .95 * hot)); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(bx - 40, -20, 80, 40);
  }
  g.restore();
  return BP;
}
function drawHilt(g) {
  const gd = CC.gold, lw = 2.6 / C.k, qw = 54, grip = C.grip, G = { f: gd.f, s: gd.s, so: [0, -4], h: gd.h, ho: [0, 2], l: gd.l, lw };
  cel(g, [[-10, -qw, 1], [4, -qw + 6], [10, -20], [14, 0], [10, 20], [4, qw - 6], [-10, qw, 1], [-4, qw * .6], [-10, 0], [-4, -qw * .6]], G);
  const GP = cel(g, [[-10, -12, 1], [-grip, -13, 1], [-grip, 13, 1], [-10, 12, 1]], { f: CC.leather.f, s: CC.leather.s, so: [0, -4], l: CC.leather.l, lw });
  g.save(); g.clip(GP); for (let x = -16; x > -grip; x -= 13) line(g, [[x, -14], [x - 9, 14]], CC.leather.l, 2 / C.k); g.restore();
  cel(g, disc(-grip - 16, 0, 19), G);
  g.fillStyle = gd.s; g.beginPath(); g.arc(-grip - 16, 0, 7, 0, TAU); g.fill();
}
// the gauntlet closed on the grip: the back of the hand toward us, four finger plates across the grip, the cuff
function drawFist(g) {
  const pl = CC.plate, lw = 2.6 / C.k, M = { f: pl.f, s: pl.s, so: [-2, -3], h: pl.h, ho: [1, 1.5], l: pl.l, lw };
  cel(g, [[-30, 20, 1], [-96, 26], [-150, 70, 1], [-170, 40, 1], [-100, -8], [-40, -20]], { ...M, so: [-3, -4] });   // the cuff
  cel(g, [[-22, -22, 1], [-74, -26, 1], [-86, 10], [-80, 30, 1], [-24, 30, 1], [-16, 4]], M);                        // the back of the hand
  for (let i = 0; i < 4; i++) { const x = -24 - i * 14.5; cel(g, [[x, -30, 1], [x - 12, -30, 1], [x - 13, 26], [x - 6, 33, 1], [x + 1, 26]], M); }
  cel(g, [[-14, -26, 1], [-6, -34], [8, -30, 1], [10, -22], [-12, -14, 1]], M);                                       // the thumb
}
function breakPlate() {
  return asset('fall:breakBg', () => {
    const m = 40, [c, g] = canvas(W + 2 * m, H + 2 * m);
    const bx = C.at[0] + Math.cos(C.ang) * C.len * C.brk * C.k, by = C.at[1] + Math.sin(C.ang) * C.len * C.brk * C.k;
    g.fillStyle = stops(g.createRadialGradient(bx + m, by + m, 0, bx + m, by + m, 1300), [[0, '#6a1a34'], [.25, '#3a0e2a'], [.6, '#1a0a1e'], [1, '#08050c']]);
    g.fillRect(0, 0, W + 2 * m, H + 2 * m);
    speedLines(g, 0, { type: 'radial', cx: bx + m, cy: by + m, n: 110, col: '#8a1e3a', a: .32, r0: 260, seed: 5 });
    return { c, m, b: [bx, by] };
  });
}
// the impact frame (STYLE §5): the picture drained of colour and inverted, dark radial lines over it
function monoImpact(g, cx, cy, f) {
  g.save();
  g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'difference'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = '#fff0e6'; g.fillRect(0, 0, W, H);
  g.restore();
  speedLines(g, f, { type: 'radial', cx, cy, n: 90, col: '#3a0a16', a: .85, r0: 150, seed: 9 });
}
// the shards and sparks: seeded once; each a pure function of the time since the break
const SHARDS = (() => {
  const R = rng(6060), out = [];
  for (let i = 0; i < 20; i++) {
    const a = -.42 + (R() < .55 ? -Math.PI / 2 : Math.PI / 2) + (R() - .5) * 2.0, v = 500 + R() * 1200, sz = 12 + R() * 30;
    const pts = [], nv = 3 + Math.floor(R() * 2);
    for (let j = 0; j < nv; j++) { const aa = j / nv * TAU + (R() - .5) * .9, rr = sz * (.5 + R() * .6); pts.push([Math.cos(aa) * rr, Math.sin(aa) * rr * .55, 1]); }
    out.push({ a, v, pts, spin: (R() - .5) * 18, r0: R() * TAU, glint: R() < .45 });
  }
  return out;
})();
const SPARKS = (() => { const R = rng(7171), out = []; for (let i = 0; i < 40; i++) out.push({ a: R() * TAU, v: 700 + R() * 1600, life: .22 + R() * .4, w: 1.5 + R() * 2.5 }); return out; })();
const SHAKE = [[0, 0], [0, 0], [16, -10], [-12, 8], [9, -6], [-6, 4], [4, -2], [-2, 1], [1, 0]];
function fragC(S) {
  const { g, e, t } = S, f = Math.floor((t - FR.c) * 24 + 1e-6), bg = breakPlate();
  const imp = f < 2, sh = SHAKE[f] || [0, 0], [bx, by] = bg.b, tt = t - FR.c;
  g.save(); g.translate(sh[0], sh[1]);
  g.drawImage(bg.c, -bg.m, -bg.m);
  // the hand and the stub (two drawings on threes: the recoil after the break)
  const rec = !imp && t >= FR.c + 5 / 24 ? 1 : 0, hot = imp ? 0 : Math.exp(-tt / .3);
  g.save(); g.translate(C.at[0] - 16 * rec, C.at[1] + 20 * rec); g.rotate(C.ang + .07 * rec); g.scale(C.k, C.k);
  drawBlade(g, imp ? 'full' : 'stub', hot); drawHilt(g); drawFist(g);
  g.restore();
  if (imp) {   // the instant of the break: a white crack across the blade, then the picture inverted over radial lines
    g.translate(bx, by); g.rotate(C.ang); g.strokeStyle = '#fff8e8'; g.lineWidth = 9; g.lineJoin = 'miter';
    g.beginPath(); ZIG.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * C.k, y * C.k)); g.stroke();
    g.restore();
    monoImpact(g, bx, by, f);
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
    return { haloTint: [1, .16, .22], bloom: .3, halo: .05 };
  }
  // the upper blade knocked up and away, turning (on twos), a few speed lines trailing it
  const tq = q12(t) - FR.c, L = C.len, cm = (L * C.brk + L) / 2;
  const p0 = [C.at[0] + Math.cos(C.ang) * cm * C.k, C.at[1] + Math.sin(C.ang) * cm * C.k], drift = 1 - Math.exp(-tq / .45);
  const px = p0[0] - 60 * drift + 90 * tq, py = p0[1] - 300 * drift + 260 * tq * tq;
  g.save(); g.strokeStyle = rgba('#e8d8ff', .22); g.lineCap = 'round'; g.lineWidth = 3;
  for (let i = 0; i < 5; i++) { const o = (i - 2) * 60, Lr = 120 + i * 24; g.beginPath(); g.moveTo(px + o, py + 260 + Lr); g.lineTo(px + o * .8, py + 240); g.stroke(); }
  g.restore();
  g.save(); g.translate(px, py); g.rotate(C.ang - 3.2 * tq); g.scale(C.k, C.k); g.translate(-cm, 0);
  drawBlade(g, 'piece', hot); g.restore();
  // shards (on ones), steel with a hard light half; some glint
  for (const s of SHARDS) {
    const d = s.v * .32 * (1 - Math.exp(-tt / .32)), x = bx + Math.cos(s.a) * d, y = by + Math.sin(s.a) * d + 240 * tt * tt;
    g.save(); g.translate(x, y); g.rotate(s.r0 + s.spin * tt);
    cel(g, s.pts, { f: CC.steel.f, s: CC.steel.s, so: [0, -3], h: '#ffffff', ho: [0, 2], l: CC.steel.l, lw: 1.8 });
    g.restore();
    if (s.glint && Math.floor(tt * 12 + s.r0) % 2 === 0) {
      e.save(); e.globalCompositeOperation = 'lighter'; e.fillStyle = rgba('#ffe8b8', .85); e.beginPath(); e.arc(x + sh[0], y + sh[1], 12, 0, TAU); e.fill(); e.restore();
    }
  }
  // sparks: streaks from the break, fading
  for (const s of SPARKS) {
    const k = tt / s.life; if (k >= 1) continue;
    const d = s.v * .25 * (1 - Math.exp(-tt / .25)), x = bx + Math.cos(s.a) * d, y = by + Math.sin(s.a) * d, len = s.v * .035 * (1 - k);
    line(g, [[x - Math.cos(s.a) * len, y - Math.sin(s.a) * len], [x, y]], mix('#fff4d0', '#ffb050', k), s.w);
    e.save(); e.globalCompositeOperation = 'lighter'; e.strokeStyle = rgba('#ffb050', .8 * (1 - k)); e.lineWidth = s.w * 4; e.lineCap = 'round';
    e.beginPath(); e.moveTo(x + sh[0] - Math.cos(s.a) * len, y + sh[1] - Math.sin(s.a) * len); e.lineTo(x + sh[0], y + sh[1]); e.stroke(); e.restore();
  }
  g.restore();
  // the burst at the break, fading; the hot ends glow
  const bk = Math.exp(-tt / .22);
  e.save(); e.globalCompositeOperation = 'lighter';
  e.fillStyle = stops(e.createRadialGradient(bx + sh[0], by + sh[1], 0, bx + sh[0], by + sh[1], 460), [[0, rgba('#fff6e0', .9 * bk)], [.22, rgba('#ffc070', .42 * bk)], [1, 'rgba(255,120,60,0)']]);
  e.fillRect(0, 0, W, H); e.restore();
  flare(e, bx + sh[0], by + sh[1], .5 * bk + .05, '#ffd0a0', { ghosts: false, streak: 900, spikes: 6, rot: .1 });
  const flash = f === 2 ? .55 : f === 3 ? .22 : 0;
  return { haloTint: [1, .16, .22], bloom: .95, halo: .35, flash };
}

// ———————————————— (d) the fall: a harmony still ————————————————
// Three painted layers pushed at their own rates (multiplane): the crimson sky with its white-gold core (the core sits
// behind the captain's chest), the captain falling, and frozen embers and ash in front. Nothing moves but the camera and
// the light. The captain is the kit's figure (the OVA armour, the fall pose) without its cape, over a cape drawn here
// streaming up from his back, so the two are lit apart: the body (cuirass, pauldrons, limbs) a value step lighter, every
// plate edge toward the core catching a hard warm rim; the cape darker and cooler, its hem two soft waves; a line of light
// between them. His helm is redrawn larger over the kit's, in profile, with its crest, so the head reads at a glance; the
// near hand is flung up open, the broken blade tumbles free. Then it is painted (a wash of the core's light, brush
// strokes, a soft glow inside the edges): a harmony still.
const D = {
  k: .8, extra: -.62, s: .92, pelAt: [1060, 470], push: [880, 460], m: 60, helm: 1.42,
  light: [.05, 1],                   // shading toward the core, which lies below the body (screen)
  armN: [94, -1097],                 // the near wrist's target (pose units): the hand flung up and back over him
  drop: { dx: -63, dy: -192, spin: 1.24 },   // the broken blade, let go, tumbling up and away from the open hand
  // the cape: its root a quarter of the way from the neck to the pelvis (hidden by the body), its spine (screen px from
  // the root) rising in a slow S between the raised arms and the legs, its width at the root and at the hem
  cape: { at: .25, spine: [[0, 0], [22, -130], [60, -250], [30, -380]], w: [120, 330] },
};
// the freeze's colour models: the body backlit by the core (the faces toward us in shade, the edges toward the core lit
// warm white-gold, never crimson: this is the captain); the cape a value step darker and cooler, its gold border dulled
// (the finish veils the figure in the core's bloom, so these sit low)
const PB = { ...PAL.sil,
  plate: { f: '#22161f', s: '#140b13', h: '#5e3a3c', l: '#0b050c' },
  steel: { f: '#30222c', s: '#1c1119', h: '#966860', l: '#0b050c' },
  visor: { f: '#0c060b', s: '#070306', h: '#2a1620', l: '#040203' },
  gold: { f: '#4a301f', s: '#2a190f', h: '#c08850', l: '#140a05' },
  sky: { f: '#1d1626', s: '#100b17', h: '#4e3246', l: '#08050e' },
  skyDeep: { f: '#1d1626', s: '#110c18', h: '#4a3046', l: '#08050e' },
  cloth: { f: '#8a5c52', s: '#4a2c2e', h: '#ffe2c0', l: '#12080e' },   // the crest: dark against the blaze, its edges lit
  leather: { f: '#24150f', s: '#140b08', h: '#6a4430', l: '#0a0503' },
  brass: { f: '#5a3e22', s: '#32220f', h: '#e0b878', l: '#140c04' },
};
const PC = {
  sky: { f: '#110d1f', s: '#0a0814', h: '#241c3c', l: '#05040a' },
  skyDeep: { f: '#0c0918', s: '#07050f', h: '#1c1630', l: '#040308' },
  gold: { f: '#3a281e', s: '#22160f', h: '#7a5a40', l: '#0c0705' },
};
const RIM_B = '#ffdcaa', SLIT = '#fff0cc';   // the hard warm rim on the plate edges toward the core
// an inner band of a silhouette, all round (the light is straight behind it): the mask minus the mask eroded by r px
function innerBand(mask, r, n = 12) {
  const [ec, eg] = canvas(mask.width, mask.height), [bc, bg] = canvas(mask.width, mask.height);
  eg.drawImage(mask, 0, 0); eg.globalCompositeOperation = 'destination-in';
  for (let i = 0; i < n; i++) { const a = i / n * TAU; eg.drawImage(mask, Math.cos(a) * r, Math.sin(a) * r); }
  bg.drawImage(mask, 0, 0); bg.globalCompositeOperation = 'destination-out'; bg.drawImage(ec, 0, 0);
  return bc;
}
// colour a black band with a radial falloff from a light: list = gradient stops [[o, rgba], ...] about (x, y), radius R
function tintBand(band, x, y, R, list) {
  const g = band.getContext('2d'); g.globalCompositeOperation = 'source-in';
  g.fillStyle = stops(g.createRadialGradient(x, y, 0, x, y, R), list); g.fillRect(0, 0, band.width, band.height);
  return band;
}
// the captain's helm in profile (the kit's side-view great helm in its OVA cut: a taller dome, the gold brow band and
// the slit, the brow flare, breathing slits, the rolled edge of the face plate, a gold rim; the white crest along the
// top), redrawn larger over the kit's. hp(x, y): helm units → screen; k: px per unit; Ld: toward the light (screen);
// lean: the crest's lean (helm units at full height, + toward the face)
const HELM_SIDE = [[-58, -26], [-50, -58], [-30, -79], [0, -87], [28, -81], [48, -64], [58, -42], [62, -26, 1], [64, 14], [62, 44], [55, 60], [58, 70, 1], [-56, 70, 1], [-62, 40], [-62, 0]];
const CREST_ARC = [[42, -72], [18, -88], [-12, -90], [-38, -80], [-56, -54]];
function helmProfile(g, hp, k, Ld, P, lean) {
  const T = pts => pts.map(([x, y, f]) => [...hp(x, y), f || 0]);
  const so = (m = 1) => [Ld[0] * 15 * k * m, Ld[1] * 15 * k * m], ho = [-Ld[0] * 5 * k, -Ld[1] * 5 * k], rim = { c: RIM_B, d: [-Ld[0] * 3, -Ld[1] * 3] };
  const lw = 2.6, lt = 1.6, M = (m, x = {}) => ({ f: m.f, s: m.s, so: so(), h: m.h, ho, l: m.l, lw, rim, ...x });
  const at = u => { const n = CREST_ARC.length - 1, i = Math.min(n - 1, Math.floor(u * n)), t = u * n - i; return [lerp(CREST_ARC[i][0], CREST_ARC[i + 1][0], t), lerp(CREST_ARC[i][1], CREST_ARC[i + 1][1], t) * 1.1]; };
  const HP = cel(g, T(HELM_SIDE.map(([x, y, f]) => [x, y < 0 ? y * 1.1 : y, f])), M(P.plate, { so: so(1.15) }));
  g.save(); g.clip(HP);
  cel(g, T([[-80, 56, 1], [80, 56, 1], [80, 90, 1], [-80, 90, 1]]), M(P.gold, { lw: lt, so: so(.4) }));                          // the rim band
  cel(g, T([[22, -32, 1], [70, -32, 1], [70, -9, 1], [22, -9, 1]]), M(P.gold, { lw: lt, so: so(.35) }));                          // the brow band
  const slit = T([[24, -25, 1], [70, -25, 1], [70, -16, 1], [24, -16, 1]]);
  cel(g, slit, { f: SLIT, l: P.visor.l, lw: lt });                                                                                 // the slit, the core's light through it (white-gold: a gap, not an eye)
  line(g, T([[56, -14], [58, 20], [56, 48]]), SLIT, 3.4);                                                                          // the face plate's seam, lit through: the visor's T on its side
  for (let i = 0; i < 3; i++) line(g, T([[26, 5 + i * 11], [50, 7 + i * 11]]), P.visor.f, 2.8);                                   // breathing slits
  line(g, T([[44, -76], [56, -54], [61, -38]]), P.plate.h, 2);                                                                      // the keel catching the light
  g.restore();
  g.strokeStyle = P.plate.l; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(HP);
  cel(g, T([[54, -35, 1], [82, -42, 1], [74, -27], [56, -29]]), M(P.gold, { lw: lt, so: so(.35) }));                               // the brow flare
  // the crest: a short white brush standing along the top, its tips swept back by the wind, on a gold holder
  const N = 16, top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, p = at(u), h = 64 * Math.pow(Math.sin(Math.PI * (.1 + .85 * u)), .5) + 8;
    bot.push([p[0], p[1] + 3]); top.push([p[0] + lean * h / 44 * (1 + u), p[1] - h * 1.45 - (i % 4 ? 0 : 14), i % 4 ? 0 : 1]);
  }
  cel(g, T(top.concat(bot.reverse())), M(P.cloth, { lw: lt * 1.2 }));
  const rid = []; for (let i = 0; i <= 10; i++) { const p = at(i / 10); rid.push([p[0], p[1] + 5]); } for (let i = 10; i >= 0; i--) { const p = at(i / 10); rid.push([p[0], p[1] - 3]); }
  cel(g, T(rid), M(P.gold, { lw: lt, so: so(.3) }));
  return { HP, slit };
}
// the cape, streaming up from his back (drawn behind the body, which hides its root): a sheet along an S-curved spine,
// widening to a hem of two soft waves with pointed corners; its lining turned over along the trailing edge; hard fold
// shadows opening toward the hem, a lit ridge beside each; a dulled gold border and its own line. root: screen px;
// o = D.cape; P: the cape's colour model; Ld: toward the light (screen)
function streamCape(g, root, o, P, Ld) {
  const S = o.spine, bz = u => { const v = 1 - u; return [0, 1].map(i => v * v * v * S[0][i] + 3 * v * v * u * S[1][i] + 3 * v * u * u * S[2][i] + u * u * u * S[3][i]); };
  const at = (u, a) => {   // the point at u along the spine, a (px) across it (+ to the right of the rising spine)
    const p = bz(u), q = bz(Math.min(1, u + .01)), r = bz(Math.max(0, u - .01)), tx = q[0] - r[0], ty = q[1] - r[1], tl = Math.hypot(tx, ty) || 1;
    return [root[0] + p[0] - ty / tl * a, root[1] + p[1] + tx / tl * a];
  };
  const wid = u => lerp(o.w[0], o.w[1], Math.pow(u, .8)) / 2, n = 18, Lf = [], Rt = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    Lf.push([...at(u, -(wid(u) + 26 * u * Math.sin(u * 6.5 + .6))), i === 0 || i === n ? 1 : 0]);
    Rt.push([...at(u, wid(u) + 30 * u * Math.sin(u * 5.5 + 2.3)), i === 0 || i === n ? 1 : 0]);
  }
  // the hem: two soft waves between the corners, its middle bellied up (along the spine's last tangent)
  const t1 = bz(1), t0 = bz(.97), tl = Math.hypot(t1[0] - t0[0], t1[1] - t0[1]) || 1, up = [(t1[0] - t0[0]) / tl, (t1[1] - t0[1]) / tl], hem = [];
  for (let i = 1; i < 12; i++) {
    const t = i / 12, a = Lf[n], b = Rt[n], k = 40 * Math.sin(TAU * 1.6 * t + .7) + 30 * Math.sin(Math.PI * t);
    hem.push([lerp(a[0], b[0], t) + up[0] * k, lerp(a[1], b[1], t) + up[1] * k]);
  }
  const outline = [...Lf, ...hem, ...Rt.slice().reverse()];
  const so = [Ld[0] * 16, Ld[1] * 16], ho = [-Ld[0] * 6, -Ld[1] * 6];
  const border = (CP, bw, M) => { g.save(); g.clip(CP); g.strokeStyle = M.f; g.lineWidth = bw * 2; g.lineJoin = 'round'; g.stroke(CP);
    g.strokeStyle = M.s; g.lineWidth = bw * .45; g.translate(Ld[0] * bw * .5, Ld[1] * bw * .5); g.stroke(CP); g.restore(); };
  // the lining, turned over along the trailing (right) edge and the hem
  const LP2 = cel(g, outline.map(([x, y, f]) => [x + 16, y + 10, f]), { f: P.skyDeep.f, s: P.skyDeep.s, so, l: P.skyDeep.l, lw: 2.4 });
  border(LP2, 8, P.gold);
  const CP = cel(g, outline, { f: P.sky.f, s: P.sky.s, so, h: P.sky.h, ho, l: P.sky.l, lw: 2.6 });
  g.save(); g.clip(CP);
  for (const [a0, a1, ph] of [[-.3, -.42, .4], [.02, .06, 1.7], [.3, .4, 3.1]]) {   // folds: across-offsets at the root and the hem
    const ax = u => lerp(a0, a1, u) * wid(u) * 2 + 10 * Math.sin(u * 5 + ph), fw = u => 3 + 26 * u * u, A = [], B = [], ridge = [];
    for (let i = 3; i <= 12; i++) { const u = i / 12; A.push(at(u, ax(u) - fw(u))); B.push(at(u, ax(u) + fw(u) * .35)); ridge.push(at(u, ax(u) + fw(u) * .35 + 7)); }
    g.fillStyle = P.sky.s; g.fill(poly([...A, ...B.reverse()]));
    line(g, ridge, P.sky.h, 2);
  }
  g.restore();
  border(CP, 9, P.gold);
  g.strokeStyle = P.sky.l; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke(CP);
}
function harmonyFigure() {
  return asset('fall:hfig', () => {
    const base = { view: 'side', pose: 'fall', captain: true, ova: true, k: D.k, sword: 'broken', cape: .35, wind: 1, light: D.light, glow: false,
      spec: '#6e4a58', rim: { c: RIM_B, d: [-D.light[0] * 3, -D.light[1] * 3] }, scabbard: false, fallArmN: D.armN, drop: D.drop,
      lantern: { lit: 1, t: 0, chain: 110, chainDir: [-.79, .61] } };
    const noCape = { ...base, capeFall: { HA: [0, 0], HB: [0, 0], bA: [0, 0], bB: [0, 0], amp: 0, scallop: 0, lining: [0, 0] } };   // (the kit's cape as a sheet of no area: the cape is drawn here)
    // measure once, then frame the figure so its pelvis lands on D.pelAt
    const [mc] = canvas(8, 8), MG = mc.getContext('2d');
    MG.rotate(D.extra); MG.scale(D.s, D.s);
    const p0 = knight(MG, null, PB, { ...noCape, ova: false }).pt.pelvis;
    const place = x => { x.translate(D.pelAt[0] - p0[0], D.pelAt[1] - p0[1]); x.rotate(D.extra); x.scale(D.s, D.s); };
    // the body without its cape, then the cape behind it, its root a quarter of the way from the neck to the pelvis
    const [cc, cg] = canvas(W, H), [bc, bg] = canvas(W, H), [c, g] = canvas(W, H), [ce, e] = canvas(W, H);
    place(bg); const M = bg.getTransform(), r = knight(bg, null, PB, noCape); bg.setTransform(1, 0, 0, 1, 0, 0);   // (no scabbard: empty, it would read as a second, whole sword)
    const toS = p => [M.a * p[0] + M.c * p[1] + M.e, M.b * p[0] + M.d * p[1] + M.f];
    const nk = toS(r.J.neck), pv = toS(r.J.pel);
    streamCape(cg, [lerp(nk[0], pv[0], D.cape.at), lerp(nk[1], pv[1], D.cape.at)], D.cape, PC, D.light);
    const head = r.pt.head, pel = r.pt.pelvis, ax = head[0] - pel[0], ay = head[1] - pel[1], al = Math.hypot(ax, ay) || 1;
    const core = [lerp(pel[0], head[0], .56) + ay / al * 34, lerp(pel[1], head[1], .56) - ax / al * 34];   // behind the chest, toward his back
    // the helm, larger, over the kit's: grown from its rim so it stays on the gorget
    const vz = r.pt.visor, wv = [vz[0] - head[0], vz[1] - head[1]], th = Math.atan2(wv[1], wv[0]) - Math.atan2(-20.5, 48), sg = Math.hypot(...wv) / Math.hypot(48, 20.5);
    const hk = sg * D.helm, cs = Math.cos(th), sn = Math.sin(th), an = [head[0] - sg * 64 * sn, head[1] + sg * 64 * cs];
    const hp = (x, y) => [an[0] + hk * (x * cs - (y - 64) * sn), an[1] + hk * (x * sn + (y - 64) * cs)];
    const hl = helmProfile(bg, hp, hk, D.light, PB, -Math.sign(sn || 1) * 26);
    const helmC = hp(0, -10);
    // the body painted: a wash of the core's light, brush strokes along the fall, a soft glow inside the edges
    const mB = maskOf(bc);
    bg.save(); bg.globalCompositeOperation = 'source-atop';
    bg.fillStyle = stops(bg.createRadialGradient(core[0], core[1], 0, core[0], core[1], 760), [[0, 'rgba(255,170,120,.28)'], [.35, 'rgba(190,88,96,.14)'], [.75, 'rgba(40,14,40,.1)'], [1, 'rgba(8,3,12,.3)']]);
    bg.fillRect(0, 0, W, H);
    const R = rng(4242), ang = Math.atan2(head[1] - pel[1], head[0] - pel[0]);
    for (let i = 0; i < 1200; i++) {
      const x = pel[0] - 760 + R() * 1520, y = pel[1] - 620 + R() * 1180, k = clamp(1 - Math.hypot(x - core[0], y - core[1]) / 650);
      const a = ang + (R() - .5) * .6, L = 12 + R() * 38;
      bg.strokeStyle = rgba(mix(R() < .5 ? '#1a0a1c' : '#3a1a34', '#c06a60', k * (.4 + .6 * R())), .04 + .07 * k + R() * .03); bg.lineWidth = 2 + R() * 5; bg.lineCap = 'round';
      bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); bg.stroke();
    }
    // the arms read as arms, not as round shapes: a value dip over each couter (the elbow sinks into the arm's shade, so
    // the helm's lit slit stays the brightest small shape) and one soft light along the arm from shoulder to hand
    for (const sd of ['N', 'F']) {
      const sh = toS(r.J['s' + sd]), el = toS(r.J['e' + sd]), wr = toS(r.J['w' + sd + '2'] || r.J['w' + sd]), ua = Math.hypot(el[0] - sh[0], el[1] - sh[1]);
      bg.fillStyle = stops(bg.createRadialGradient(el[0], el[1], 0, el[0], el[1], ua * .8), [[0, 'rgba(14,7,13,.8)'], [.5, 'rgba(14,7,13,.6)'], [1, 'rgba(14,7,13,0)']]);
      bg.fillRect(el[0] - ua, el[1] - ua, ua * 2, ua * 2);
      bg.save(); bg.filter = 'blur(6px)'; bg.strokeStyle = 'rgba(150,96,92,.22)'; bg.lineWidth = ua * .16; bg.lineCap = bg.lineJoin = 'round';
      bg.beginPath(); bg.moveTo(...sh); bg.quadraticCurveTo(el[0] * 2 - (sh[0] + wr[0]) / 2, el[1] * 2 - (sh[1] + wr[1]) / 2, ...wr); bg.stroke(); bg.restore();
    }
    const soft = tintBand(innerBand(mB, 16), core[0], core[1], 720, [[0, 'rgba(255,196,140,.95)'], [.45, 'rgba(255,136,96,.45)'], [1, 'rgba(200,70,60,0)']]);
    bg.filter = 'blur(7px)'; bg.globalAlpha = .4; bg.drawImage(soft, 0, 0); bg.filter = 'none'; bg.globalAlpha = 1;
    bg.restore();
    // the hard white-gold rim all round the body, the line of light between it and the cape too (never crimson)
    const hard = tintBand(innerBand(mB, 3.5), core[0], core[1], 820, [[0, 'rgba(255,250,230,1)'], [.35, 'rgba(255,224,176,.92)'], [.7, 'rgba(255,186,128,.42)'], [1, 'rgba(255,170,110,.1)']]);
    bg.drawImage(hard, 0, 0);
    // the cape: darker and cooler, the core's light only along its outer edge (thinner and pinker than the body's)
    cg.save(); cg.globalCompositeOperation = 'source-atop';
    cg.fillStyle = stops(cg.createRadialGradient(core[0], core[1], 0, core[0], core[1], 900), [[0, 'rgba(210,120,140,.14)'], [.5, 'rgba(60,40,110,.12)'], [1, 'rgba(10,8,30,.28)']]);
    cg.fillRect(0, 0, W, H); cg.restore();
    const crim = tintBand(innerBand(maskOf(cc), 2.5), core[0], core[1], 900, [[0, 'rgba(255,206,170,.9)'], [.45, 'rgba(240,146,136,.5)'], [1, 'rgba(180,80,110,.14)']]);
    cg.drawImage(crim, 0, 0);
    g.drawImage(cc, 0, 0); g.drawImage(bc, 0, 0);
    e.globalAlpha = .5; e.drawImage(hard, 0, 0); e.globalAlpha = .22; e.drawImage(soft, 0, 0); e.globalAlpha = .2; e.drawImage(crim, 0, 0); e.globalAlpha = 1;
    // the slit's light blooms (white-gold, never crimson): a tight core and a wider halo, so it is the brightest small
    // shape on the figure and the eye lands on the helm
    e.save(); e.globalCompositeOperation = 'lighter'; const sl = poly(hl.slit.map(q => [q[0], q[1]]));
    e.fillStyle = rgba('#fff0cc', .9); e.filter = 'blur(3px)'; e.fill(sl);
    e.fillStyle = rgba('#ffd8a0', .6); e.filter = 'blur(12px)'; e.fill(sl); e.filter = 'none'; e.restore();
    r.glow(e);
    return { c, ce, m: maskOf(c), core, head: helmC };
  });
}
function harmonySky() {
  return asset('fall:hsky', () => {
    const fig = harmonyFigure(), m = D.m, w = W + 2 * m, h = H + 2 * m, cx = fig.core[0] + m, cy = fig.core[1] + m;
    const [c, g] = canvas(w, h), [ce, e] = canvas(w, h);
    g.fillStyle = stops(g.createRadialGradient(cx, cy, 0, cx, cy, 1500), [[0, '#fff6e0'], [.022, '#ffe4ac'], [.065, '#f9a85c'], [.16, '#e45a34'],
      [.33, '#b42830'], [.52, '#72142a'], [.75, '#3a0a20'], [1, '#14050f']]);
    g.fillRect(0, 0, w, h);
    const R = rng(9097);
    for (const [x, y, rx, ry] of [[0, 0, 900, 420], [w, -40, 800, 380], [0, h, 1100, 420], [w, h, 1000, 400]]) airbrush(g, x, y, rx, ry, '#1a0610', .8, .9);
    godRays(g, e, cx, cy, { n: 22, spread: TAU, dir: 0, len: 1700, w0: 8, w1: 46, col: '#ffd8a0', a: .1, ea: .18, seed: 33 });
    // cloud banks: above the core lit from below, below it lit from above; nearer the core, hotter
    for (let i = 0; i < 10; i++) {
      const above = i % 2 === 0, j = Math.floor(i / 2), dy = 170 + j * 96 + R() * 50, y = cy + (above ? -dy : dy);
      const x = cx + (R() - .5) * 1700, len = 620 + R() * 820, th = 46 + j * 17 + R() * 24, k = clamp(1 - Math.hypot(x - cx, (y - cy) * 1.5) / 1250);
      cloudMass(g, R, x, y, len, th, { lit: above ? 1 : -1, bend: (above ? 1 : -1) * (12 + R() * 30), b0: mix('#5a1426', '#c8583e', k), b1: mix('#1c0510', '#5a1426', k),
        h: mix('#e06a40', '#fff0c0', k), hw: 4 + 6 * k, l: mix('#3a0a18', '#a04a3a', k), lw: 1, haze: .3, lx: cx - x,
        ly: dy, rimT: .42, gap: [.1, .22], vary: true });
    }
    // a painterly grain: short strokes in the local tone
    for (let i = 0; i < 2600; i++) {
      const x = R() * w, y = R() * h, k = clamp(1 - Math.hypot(x - cx, y - cy) / 1300), a = R() * TAU, L = 10 + R() * 30;
      g.strokeStyle = rgba(mix('#2a0818', '#ffb070', k * k), .05 + R() * .05); g.lineWidth = 3 + R() * 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L * .4); g.stroke();
    }
    e.globalCompositeOperation = 'lighter';
    e.fillStyle = stops(e.createRadialGradient(cx, cy, 0, cx, cy, 640), [[0, 'rgba(255,248,226,.95)'], [.08, 'rgba(255,214,150,.6)'], [.3, 'rgba(240,110,60,.2)'], [1, 'rgba(160,30,40,0)']]);
    e.fillRect(0, 0, w, h); e.globalCompositeOperation = 'source-over';
    return { c, ce };
  });
}
function harmonyFore() {
  return asset('fall:hfore', () => {
    const [c, g] = canvas(W, H), [ce, e] = canvas(W, H), R = rng(5151), fg = harmonyFigure(), hd = fg.head;
    const fm = fg.m.getContext('2d').getImageData(0, 0, W, H).data, onFig = (x, y) => fm[(Math.round(clamp(y, 0, H - 1)) * W + Math.round(clamp(x, 0, W - 1))) * 4 + 3] > 0;
    // frozen embers and ash in the air (none on the helm or the figure: an ember there would read as an eye or a rivet)
    for (let i = 0; i < 64; i++) {
      const x = R() * W, y = R() * (H - 170), s = 2 + R() * 6;
      if (Math.hypot(x - hd[0], y - hd[1]) < 170 || onFig(x, y)) { R(); R(); R(); continue; }
      if (R() < .6) {
        g.fillStyle = mix('#ffcf8a', '#ff7a3a', R()); g.beginPath(); g.ellipse(x, y, s, s * .6, R() * TAU, 0, TAU); g.fill();
        e.fillStyle = rgba('#ff9a4a', .5); e.beginPath(); e.arc(x, y, s * 2.2, 0, TAU); e.fill();
      } else { g.fillStyle = rgba('#1a0810', .85); g.save(); g.translate(x, y); g.rotate(R() * TAU); g.fillRect(-s, -s * .3, s * 2, s * .6); g.restore(); }
    }
    return { c, ce };
  });
}
function fragD(S) {
  const { g, e, t } = S, u = seg(t, FR.d, FR.e), k = smooth(u), m = D.m;
  const fig = harmonyFigure(), sky = harmonySky(), fore = harmonyFore();
  const cam = (z, dx, dy = 0) => ({ cx: D.push[0] + dx, cy: D.push[1] + dy, z, r: 0, fx: D.push[0], fy: D.push[1] });
  // (the figure drifts slowly down and back against the sky as it falls)
  const cs = cam(1 + .025 * k, -14 * k), cf = cam(1 + .065 * k, -30 * k - 10 * u, 26 * u), cp = cam(1 + .11 * k, -52 * k);
  drawAt(g, sky.c, cs, { dx: -m, dy: -m }); drawAt(e, sky.ce, cs, { dx: -m, dy: -m });
  // the core blooms on the climax chord (a fast attack), then settles under 'The captain fell.'
  const swell = .32 * easeOut(seg(t, T.climax, T.climax + .25)) * (1 - .5 * seg(t, 62.9, FR.e));
  if (swell > 0) {
    const p = camPt(cs, fig.core);
    e.save(); e.globalCompositeOperation = 'lighter';
    e.fillStyle = stops(e.createRadialGradient(p[0], p[1], 0, p[0], p[1], 700), [[0, rgba('#fff4dc', swell)], [.3, rgba('#ffb070', swell * .4)], [1, 'rgba(200,60,40,0)']]);
    e.fillRect(0, 0, W, H); e.restore();
  }
  drawAt(g, fig.c, cf); drawAt(e, fig.m, cf); drawAt(e, fig.ce, cf, { op: 'lighter' });
  drawAt(g, fore.c, cp); drawAt(e, fore.ce, cp, { op: 'lighter' });
  return { haloTint: [1, .2, .24], bloom: .9, halo: .34 };
}

// ———————————————— (e) the lantern on the stones ————————————————
// A high camera looking down on the court's flagstones (a ground plane in perspective, metres). The lantern lies on its
// side and rolls away from us in a slowing arc (a lantern is a little conical, so it rolls around a far point and its
// axis turns), then stops, still lit; its light moves with it across the stones. The cape's corner lies bottom left.
const E = { h: .75, pitch: 50 * Math.PI / 180, f: 1100, cx: 960, cy: 540, len: .3 };
function proj(X, Z) {
  const cs = Math.cos(E.pitch), sn = Math.sin(E.pitch), yc = -E.h * cs + Z * sn, zc = E.h * sn + Z * cs;
  return [E.cx + E.f * X / zc, E.cy - E.f * yc / zc, E.f / zc];
}
function floorPlate() {
  return asset('fall:floor', () => {
    const [c, g] = canvas(W, H), [ce, e] = canvas(W, H), R = rng(8181);
    g.fillStyle = '#120c16'; g.fillRect(0, 0, W, H);
    // flagstones in running bond: rows 0.3 m deep, stones 0.46 m wide, worn and chipped
    for (let row = -1; row < 12; row++) {
      const z0 = .06 + row * .3, z1 = z0 + .3, off = (row % 2) * .23 + (R() - .5) * .06;
      for (let col = -7; col < 7; col++) {
        const x0 = col * .46 + off, x1 = x0 + .46, j = () => (R() - .5) * .014, gp = .008;
        const q = [proj(x0 + gp + j(), z0 + gp + j()), proj(x1 - gp + j(), z0 + gp + j()), proj(x1 - gp + j(), z1 - gp + j()), proj(x0 + gp + j(), z1 - gp + j())];
        if (q.every(p => p[1] < -40) || q.every(p => p[0] < -100) || q.every(p => p[0] > W + 100) || q.every(p => p[1] > H + 40)) continue;
        const base = mix('#3a2c40', '#504052', R()), pts = q.map(p => [p[0], p[1], 1]);
        if (R() < .35) { const ci = Math.floor(R() * 4), a = pts[ci], b = pts[(ci + 1) % 4]; pts.splice(ci + 1, 0, [lerp(a[0], b[0], .25 + R() * .2), lerp(a[1], b[1], .25 + R() * .2) + 6, 1]); }
        cel(g, pts, { f: base, s: mix(base, '#140c1a', .5), so: [-5, -7], h: mix(base, '#9a6a88', .3), ho: [3, 3], l: '#0e080f', lw: 2.6 });
        g.save(); g.clip(poly(pts));
        const cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2, sc = q[2][2] / 1000;
        airbrush(g, cx + (R() - .5) * 120 * sc, cy + (R() - .5) * 60 * sc, (70 + R() * 110) * sc, (30 + R() * 40) * sc, R() < .5 ? '#20152a' : '#6a5468', .32);
        for (let k = 0; k < 7; k++) { g.fillStyle = rgba(R() < .5 ? '#140c18' : '#7a6478', .35); g.beginPath(); g.ellipse(cx + (R() - .5) * 300 * sc, cy + (R() - .5) * 140 * sc, (2 + R() * 4) * sc, (1.5 + R() * 3) * sc, 0, 0, TAU); g.fill(); }
        if (R() < .3) {
          const a = q[0], b = q[2], u0 = .2 + R() * .3;
          line(g, [[lerp(a[0], b[0], u0), lerp(a[1], b[1], u0)], [lerp(a[0], b[0], u0 + .15) + 14 * sc, lerp(a[1], b[1], u0 + .15) - 6 * sc], [lerp(a[0], b[0], u0 + .3), lerp(a[1], b[1], u0 + .3) + 4 * sc]], '#0e080f', 1.8);
        }
        g.restore();
      }
    }
    // the far stones fade into the dark
    vgrad(g, 0, 0, W, 470, [[0, 'rgba(8,5,11,.9)'], [1, 'rgba(8,5,11,0)']]);
    // the corner of the captain's cape on the stones, bottom left (he lies beyond the frame): the sky-blue cloth gone
    // slate in the night, its top plane a little lighter toward the lantern's side; three folds run in from the hem as hard
    // shadow cels (each with a lit ridge beside it) and cross the gold border, which darkens where they pass
    const P = PAL.torch, edge = [[-1.1, .1], [-.8, .12], [-.64, .16], [-.56, .23], [-.53, .3], [-.55, .36], [-.63, .42], [-.82, .48], [-1.1, .52]].map(([X, Z]) => proj(X, Z));
    const E2 = edge.map(p => [p[0], p[1]]), top = mix(P.sky.f, '#3a3050', .35), deep = mix(P.skyDeep.s, '#0a0614', .3);
    const cg = g.createLinearGradient(E2[4][0], E2[4][1], 0, H);
    cg.addColorStop(0, top); cg.addColorStop(.55, mix(top, deep, .45)); cg.addColorStop(1, deep);
    const cloth = [[-300, H + 300, 1], ...E2, [-300, E2[E2.length - 1][1], 1]];
    cel(g, cloth, { f: cg, l: P.skyDeep.l, lw: 2.6 });
    const inner = E2.map(([x, y], i) => { const p = E2[Math.max(0, i - 1)], n = E2[Math.min(E2.length - 1, i + 1)], tx = n[0] - p[0], ty = n[1] - p[1], L = Math.hypot(tx, ty) || 1; return [x - ty / L * 22, y + tx / L * 22]; });
    const border = [...E2, ...inner.slice().reverse()];
    cel(g, border, { f: mix(P.gold.f, '#2a1a30', .25), s: mix(P.gold.s, '#1a0c18', .3), so: [-4, -6], h: P.gold.h, ho: [2, 2], l: P.gold.l, lw: 2.2 });
    const cp = new Path2D(); cp.addPath(poly(cloth.map(q => [q[0], q[1]]))); cp.addPath(poly(border)); g.save(); g.clip(cp);
    for (const [fi, L, w] of [[2.55, 230, 30], [4.45, 290, 26], [6.35, 250, 32]]) {
      const i = Math.floor(fi), t = fi - i, V = [lerp(E2[i][0], E2[i + 1][0], t), lerp(E2[i][1], E2[i + 1][1], t)];
      const ex = E2[i + 1][0] - E2[i][0], ey = E2[i + 1][1] - E2[i][1], el = Math.hypot(ex, ey) || 1, e1 = [ex / el, ey / el], d = [-.86, .5];
      const n0 = [-e1[1] * 26, e1[0] * 26];   // out past the border, so the fold crosses it
      g.fillStyle = rgba('#0a0818', .62);
      g.fill(poly([[V[0] - e1[0] * w + n0[0], V[1] - e1[1] * w + n0[1]], [V[0] + e1[0] * w * .35 + n0[0], V[1] + e1[1] * w * .35 + n0[1]], [V[0] + d[0] * L, V[1] + d[1] * L]]));
      line(g, [[V[0] + e1[0] * w * .8, V[1] + e1[1] * w * .8], [V[0] + d[0] * L * .7 + e1[0] * 10, V[1] + d[1] * L * .7 + e1[1] * 10]], mix(P.sky.h, '#6a6a90', .45), 2.4);
    }
    g.restore();
    // two shards of the blade lying on the stones, catching the light
    for (const [X, Z, a, k] of [[.42, .5, -.3, 1], [-.34, .78, .5, .6]]) {
      const sp = proj(X, Z), S2 = sp[2] / 1000 * k, ca = Math.cos(a), sa = Math.sin(a), P2 = (x, y) => [sp[0] + (x * ca - y * sa) * S2, sp[1] + (x * sa + y * ca) * S2 * .6, 1];
      airbrush(g, sp[0] + 10 * S2, sp[1] + 14 * S2, 90 * S2, 16 * S2, '#0c0610', .35);
      cel(g, [P2(-80, 6), P2(-20, -14), P2(76, -10), P2(92, 4), P2(10, 16)], { f: CC.steel.f, s: CC.steel.s, so: [0, -4], h: '#ffe6c8', ho: [0, 3], l: CC.steel.l, lw: 2 });
    }
    e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
    return { c, ce };
  });
}
// the roll: around a centre on the ground, the axis pointing at it; slowing, then at rest. A rolling prop is effects
// animation, not acting: it steps on twos (the rock as it settles too), its flicker and light on ones.
const ROLL = { c: [1.37, .41], r: 1.49, b0: Math.PI + .03, b1: Math.PI - .33, t1: 65.4 };
function fragE(S) {
  const { g, e, t } = S, F = floorPlate(), tq = q12(t);
  g.drawImage(F.c, 0, 0); e.drawImage(F.ce, 0, 0);
  const v = seg(tq, FR.e, ROLL.t1), u = 1 - (1 - v) * (1 - v), b = lerp(ROLL.b0, ROLL.b1, u);
  const X = ROLL.c[0] + Math.cos(b) * ROLL.r, Z = ROLL.c[1] + Math.sin(b) * ROLL.r;
  const p = proj(X, Z), q = proj(X + Math.cos(b) * .05, Z + Math.sin(b) * .05);   // toward the base
  const rock = tq > ROLL.t1 ? .05 * Math.exp(-(tq - ROLL.t1) * 6) * Math.cos((tq - ROLL.t1) * 30) : 0;
  const rot = Math.atan2(-(q[0] - p[0]), q[1] - p[1]) + rock;
  const s = E.len * p[2];                       // screen px per 100 lantern units
  // the cage is square: rolling, it clunks over its corners (its centre rises and drops each quarter turn)
  const qt = ROLL.r * (ROLL.b0 - b) / .15, th = (qt - Math.floor(qt) - .5) * Math.PI / 2, bob = tq < ROLL.t1 ? .055 * (1 / Math.cos(th) - 1) : 0;
  const cxy = [p[0], p[1] - (.03 + bob) * p[2]];  // the body's centre, a little above the stones
  const x = cxy[0] + Math.sin(rot) * .52 * s, y = cxy[1] - Math.cos(rot) * .52 * s;   // the ring's top
  // its light on the stones (moves with it), a soft contact shadow, then the lantern itself
  const fl = lanternFlame(x, y, { s, rot }), fk = 1 + .06 * Math.sin(t * 19) + .04 * Math.sin(t * 31 + 1.3);
  g.save(); g.globalCompositeOperation = 'screen';
  g.fillStyle = stops(g.createRadialGradient(fl[0], fl[1], 0, fl[0], fl[1], 2.2 * s * fk), [[0, rgba('#ffb45a', .5)], [.3, rgba('#c8642a', .26)], [1, 'rgba(120,40,20,0)']]);
  g.fillRect(0, 0, W, H); g.restore();
  airbrush(g, p[0], p[1] + .005 * p[2], s * .66, s * .2, '#0c0610', .6 - 6 * bob);   // the shadow stays on the stones
  lantern(g, e, PAL.torch, x, y, { s, rot, lit: 1, t, glowR: .9 });
  e.save(); e.globalCompositeOperation = 'lighter';
  e.fillStyle = stops(e.createRadialGradient(fl[0], fl[1], 0, fl[0], fl[1], 1.4 * s * fk), [[0, rgba(AMBER.glow, .3)], [1, 'rgba(200,90,30,0)']]);
  e.fillRect(0, 0, W, H); e.restore();
  return { haloTint: [1, .56, .24], bloom: .85, halo: .26 };
}

export default function fall(S) {
  const t = S.t;
  if (t < FR.b) return fragA(S);
  if (t < FR.c) return t < EY.t - 1e-6 ? fragB(S) : fragEyes(S);
  if (t < FR.d) return fragC(S);
  if (t < FR.e) return fragD(S);
  return fragE(S);
}

// every plate built at load (as dawn, ages and awaken do), so no fragment's first frame pays for its plate (the figure
// is built inside harmonySky, the ring's knights inside ringPlate)
blazePlate(); ringPlate(); eyesPlate(); breakPlate(); harmonySky(); harmonyFore(); floorPlate();
