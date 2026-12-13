// T09 The March (38.6–43.6): the knights of the Royal Order march in lockstep along a raised causeway, silhouettes
// against a crimson dusk and a low swollen sun, a crimson glint in every visor. In the foreground a dark stone arch
// frames the shot; the captain stands in its shadow, seen from behind, rim-lit, the lantern the only warm light.
// Move: locked, then from 41.0 a slow multiplane push toward the captain (the camera on ones).
// The march: the kit's 4-drawing walk stepped on twos (a new drawing every 3 twos: 4 a second, a step every 0.5 s,
// on the mixer's boots) while the column slides on ones at exactly one stride per cycle. The causeway's parapet hides
// the feet, so no planted foot is ever seen sliding.
// Speed: the plates (sky, the land beyond, the causeway, the near plain) are painted once, cropped to their bands, and
// only scaled per frame; the column is in lockstep, so each frame draws the walking knight four times (two capes'
// phases × the rim on the sun's left or right side) and stamps those cels along the causeway.
import { W, H, TAU, canvas, rgba, mix, hex, vgrad, airbrush, rng, path } from '../cel.js';
import { PAL, BASE, RIM, SKY, AMBER, CRIMSON } from '../pal.js';
import { q12, seg } from '../story.js';
import { asset } from '../assets.js';
import { knight } from '../kit/knight.js';
import { banner } from '../kit/props.js';
import { particles } from '../fx.js';

const T0 = 38.6;
const PUSH = [41.0, 43.6], ZMAX = .2, F = [450, 560];   // the push: zoom about the captain's shoulders
const HOR = 762;                                         // the horizon (behind the causeway)
const SUN = [1210, 520, 250];                            // the low swollen sun: centre, radius
const ROAD = 704, COPE = 650;                            // the knights' soles; the parapet's coping (hides their feet)
const FOOT = 914;                                        // the causeway's foot on the plain
const CORN = 714, SPAN = 730;                            // the cornice; the spandrel's top
const KS = .23, GAP = 150, NK = 22, X0 = -140;           // the column: knight scale, spacing, count, first x at T0
const STRIDE = 544, CYC = 1.0;                           // units per cycle (two steps, from the kit's drawings); s per cycle
const V = STRIDE * KS / CYC;                             // px per second: the column slides exactly one stride per cycle
const CAP = { x: 430, y: 1012, s: .64 };                 // the captain under the arch
const ARCH = { cx: 1500, cy: 742, r: 1290, ring: 150, jamb: 210 };   // the foreground arch: intrados circle, ring depth
const SILL = 986;                                        // the gate's sill: the shadowed floor is in front of it
const P_SKY = .18, P_FAR = .32, P_CW = .6, P_NEAR = .64, P_FG = 1;   // multiplane factors

// the captain in the arch's shadow: the livery dimmed to a violet shade (never lit crimson); a pale cold rim
const mulc = (c, m) => '#' + hex(c).map((x, i) => Math.max(0, Math.min(255, Math.round(x * m[i]))).toString(16).padStart(2, '0')).join('');
function palOf(L) {
  const out = {};
  for (const [k, v] of Object.entries(BASE)) { out[k] = {}; for (const [kk, c] of Object.entries(v)) out[k][kk] = mulc(c, kk === 's' ? L.shade : kk === 'l' ? L.line : L.lit); }
  return out;
}
const PCAP = palOf({ lit: [.19, .16, .27], shade: [.11, .09, .17], line: [.34, .24, .5] });
const CAP_RIM = '#efe2ff';
const KRIM = mix(RIM.backCrimson, '#8a0f22', .3);   // the knights' rim: the crimson sky, a little deeper

// ———————————————— layers ————————————————
const zoomAt = t => { const u = seg(t, ...PUSH); return 1 + ZMAX * (.55 * u * u * (3 - 2 * u) + .45 * u * u); };
const lay = (Z, p) => { const z = 1 + (Z - 1) * p; return [z, F[0] * (1 - z), F[1] * (1 - z)]; };
const setL = (c, L) => c.setTransform(L[0], 0, 0, L[0], L[1], L[2]);
const reset = (...cs) => { for (const c of cs) c.setTransform(1, 0, 0, 1, 0, 0); };
function maskOf(c) { const [m, mg] = canvas(c.width, c.height); mg.drawImage(c, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = '#000'; mg.fillRect(0, 0, c.width, c.height); return m; }
// a plate cropped to the band y0..y1 of the frame: colour, emissive (optional), and its black mask for the glow
function band(y0, y1, paint, o = {}) {
  const h = y1 - y0, [c, g] = canvas(W, h), [ce, e] = canvas(W, h);
  g.translate(0, -y0); e.translate(0, -y0); paint(g, e);
  return { c, e: ce, m: o.mask === false ? null : maskOf(c), y0 };
}
function drawPlate(S, pl, L) {
  const { g, e } = S, y0 = pl.y0 || 0;
  setL(g, L); g.drawImage(pl.c, 0, y0);
  setL(e, L);
  if (pl.m) e.drawImage(pl.m, 0, y0);
  if (pl.e) { e.globalCompositeOperation = 'lighter'; e.drawImage(pl.e, 0, y0); e.globalCompositeOperation = 'source-over'; }
  reset(g, e);
}
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
// a long thin cloud bar: a lens, flat below, pointed at both ends
function bar(x, y, L, th, R) {
  const a = .15 + R() * .2;
  return path([[x - L / 2, y, 1], [x - L * (.5 - a), y - th * .8], [x, y - th], [x + L * .3, y - th * .7], [x + L / 2, y, 1], [x + L * .2, y + th * .28], [x - L * .25, y + th * .22]]);
}

// ———————————————— plates ————————————————
function skyPlate() {
  const [c, g] = canvas(W, H), [ce, e] = canvas(W, H), K = SKY.crimsonDusk, [sx, sy, sr] = SUN, R = rng(9091);
  vgrad(g, 0, 0, W, H, [[0, K[0]], [.2, K[1]], [.4, K[2]], [.53, K[3]], [HOR / H, K[4]], [1, '#f6a04a']]);
  airbrush(g, 260, 80, 900, 300, '#0e0614', .55);
  airbrush(g, sx, sy + 80, 1100, 480, '#ff6a3a', .32);
  airbrush(g, sx, HOR - 20, 1300, 150, '#ffb060', .35);
  // a dry-brush grain: long faint horizontal strokes lighten and darken the gradient, so the sky reads painted
  g.save(); g.globalCompositeOperation = 'overlay';
  for (let i = 0; i < 520; i++) {
    const y = R() * H, x = R() * W - 200, L = 120 + R() * 520;
    g.fillStyle = rgba(R() < .5 ? '#ffffff' : '#000000', .04 + R() * .06); g.fillRect(x, y, L, 1 + R() * 3);
  }
  g.restore();
  // high strata: long dark bands broken into segments, each with a hard lit underside (a cel two-tone), warmer near the sun
  for (const [y, th] of [[92, 44], [168, 32], [236, 24], [292, 15]]) {
    for (let x = -260 + R() * 220; x < W + 200;) {
      const L = 320 + R() * 720, yy = y + (R() - .5) * 24, tt = th * (.6 + R() * .6), cx = x + L / 2, P = bar(cx, yy, L, tt, R);
      const warm = Math.max(0, 1 - Math.abs(cx - sx) / 1100);
      g.fillStyle = mix('#1c0a1e', '#46142a', (y - 92) / 220); g.fill(P);
      g.save(); g.clip(P); g.fillStyle = mix('#b8383a', '#ff9a5a', warm * .8); g.translate(0, tt * .62); g.fill(bar(cx, yy, L * .94, tt * .42, rng(Math.round(x)))); g.restore();
      x += L + 40 + R() * 300;
    }
  }
  // the sun: a flat swollen disc with a hot core, two painted halo rings
  g.fillStyle = rgba('#ff7a40', .22); disc(g, sx, sy, sr * 1.22);
  g.fillStyle = rgba('#ffa060', .28); disc(g, sx, sy, sr * 1.08);
  const gr = g.createRadialGradient(sx, sy - sr * .2, 0, sx, sy, sr);
  gr.addColorStop(0, '#ffe8b4'); gr.addColorStop(.45, '#ffc47a'); gr.addColorStop(.85, '#ff9450'); gr.addColorStop(1, '#ff7a44');
  g.fillStyle = gr; disc(g, sx, sy, sr);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  airbrush(e, sx, sy, sr * 2.6, sr * 2.2, '#ff4a2a', .42);
  airbrush(e, sx, sy, sr * 1.5, sr * 1.5, '#ff7a34', .4);
  e.fillStyle = rgba('#ff9a50', .5); disc(e, sx, sy, sr);
  airbrush(e, sx, HOR, 1400, 120, '#ff6a30', .3);
  // thin cloud bars crossing the sun and the lower sky: dark crimson-violet, lit along the lower edge
  for (let i = 0; i < 16; i++) {
    const y = 340 + R() * 380, near = Math.abs(y - sy) < sr ? 1 : 0;
    const x = near && i % 2 ? sx + (R() - .5) * sr * 1.4 : -200 + R() * (W + 400), L = 240 + R() * 720, th = 5 + R() * 13;
    const P = bar(x, y, L, th, R);
    g.fillStyle = mix('#3a0c24', '#6a1a30', (y - 340) / 380); g.fill(P);
    g.save(); g.clip(P); g.fillStyle = rgba('#ffb07a', .8); g.translate(0, th * .62); g.fill(bar(x, y, L * .9, th * .35, rng(i + 70))); g.restore();
    e.fillStyle = '#000'; e.fill(P);
  }
  return { c, e: ce };
}

// the land beyond the causeway (seen through its arches): far hills on the horizon, the plain lit by the low sun
const farPlate = () => band(HOR - 60, FOOT + 40, (g, e) => {
  const R = rng(5150), [sx] = SUN;
  const ridge = (y0, amp, col, seed) => {
    const Rr = rng(seed), pts = [[-20, FOOT + 40, 1]];
    for (let x = -20; x <= W + 20; x += 40) pts.push([x, y0 - amp * (.5 + .5 * Math.sin(x * .004 + seed)) - Rr() * amp * .35]);
    pts.push([W + 20, FOOT + 40, 1]);
    g.fillStyle = col; g.fill(path(pts));
  };
  ridge(HOR - 6, 26, '#b2463e', 3);
  ridge(HOR + 4, 18, '#7a2236', 7);
  vgrad(g, 0, HOR + 14, W, FOOT - HOR + 30, [[0, '#c8543a'], [.35, '#8e2e34'], [1, '#4a1426']]);
  // the glare under the sun, and furrows of light across the plain
  airbrush(g, sx, HOR + 40, 300, 70, '#ffc07a', .75);
  for (let i = 0; i < 26; i++) {
    const y = HOR + 22 + Math.pow(R(), 1.5) * (FOOT - HOR), w = 80 + R() * 400, x = R() * W;
    g.fillStyle = rgba(R() < .5 ? '#e46a44' : '#3a0e20', .45); g.fillRect(x, y, w, 2 + (y - HOR) * .02);
  }
  airbrush(e, sx, HOR + 40, 320, 80, '#ff8a40', .55);
}, { mask: false });

// the causeway: coping, parapet, cornice, spandrel and a long arcade on piers, a dark mass rimmed by the low sun;
// the arch openings are cut through so the land beyond shows
const OPEN = { w: 128, pitch: 196, x0: -40, spring: 822 };
const causewayPlate = () => band(COPE - 8, FOOT + 4, (g, e) => {
  const R = rng(733), body = '#2c1028', shade = '#200a1e', joint = '#46203a', rim = '#ff8058';
  g.fillStyle = body; g.fillRect(0, COPE, W, FOOT - COPE);
  for (let i = 0; i < 40; i++) airbrush(g, R() * W, COPE + R() * (FOOT - COPE), 60 + R() * 160, 14 + R() * 40, R() < .5 ? '#3c1632' : '#180616', .35);
  // block joints on the parapet and the spandrel, slightly lighter, a cool violet
  g.fillStyle = shade; g.fillRect(0, COPE + 14, W, 6); g.fillRect(0, CORN, W, SPAN - CORN);
  for (let x = -40; x < W; x += 92 + R() * 30) { g.fillStyle = joint; g.fillRect(x, COPE + 22, 2, CORN - COPE - 26); }
  for (let x = -20; x < W; x += 120 + R() * 40) { g.fillStyle = rgba(joint, .7); g.fillRect(x, SPAN + 4, 2, 40); }
  // cut the arch openings, then rim each one along its intrados (light coming through toward us)
  const opening = x => { const r = OPEN.w / 2, p = new Path2D(); p.moveTo(x - r, FOOT + 6); p.lineTo(x - r, OPEN.spring); p.arc(x, OPEN.spring, r, Math.PI, 0); p.lineTo(x + r, FOOT + 6); p.closePath(); return p; };
  const xs = []; for (let x = OPEN.x0; x < W + OPEN.pitch; x += OPEN.pitch) xs.push(x);
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (const x of xs) g.fill(opening(x));
  g.restore();
  for (const x of xs) {
    const r = OPEN.w / 2;
    g.strokeStyle = rgba(joint, .9); g.lineWidth = 2;   // voussoir joints around the opening
    for (let a = Math.PI + .3; a < TAU - .2; a += .42) { g.beginPath(); g.moveTo(x + Math.cos(a) * (r + 3), OPEN.spring + Math.sin(a) * (r + 3)); g.lineTo(x + Math.cos(a) * (r + 30), OPEN.spring + Math.sin(a) * (r + 30)); g.stroke(); }
    const rp = new Path2D(); rp.moveTo(x - r - 2, FOOT); rp.lineTo(x - r - 2, OPEN.spring); rp.arc(x, OPEN.spring, r + 2, Math.PI, 0); rp.lineTo(x + r + 2, FOOT);
    g.strokeStyle = rgba(rim, .85); g.lineWidth = 3; g.stroke(rp);
    e.strokeStyle = rgba('#ff5a3a', .35); e.lineWidth = 6; e.stroke(rp);
  }
  // the lit top edges: the coping and the cornice catch the sun from behind
  g.fillStyle = rim; g.fillRect(0, COPE, W, 3); g.fillStyle = rgba(rim, .55); g.fillRect(0, CORN - 2, W, 2);
  g.fillStyle = '#16061a'; g.fillRect(0, COPE + 3, W, 4);
  e.fillStyle = rgba('#ff4a30', .5); e.fillRect(0, COPE - 2, W, 6);
});

// the near plain between the causeway and the gate: dark ground, long shadows of the piers, light through the arches
const nearPlate = () => band(FOOT - 4, H + 140, (g, e) => {
  const [sx] = SUN, y0 = FOOT - 2, y1 = H + 140;
  vgrad(g, 0, y0, W, y1 - y0, [[0, '#3c1020'], [.35, '#22091a'], [1, '#10040b']]);
  const at = (x, y) => x + (x - sx) * (y - y0) / (y0 - HOR);
  for (let x = OPEN.x0; x < W + OPEN.pitch * 3; x += OPEN.pitch) {
    const r = OPEN.w / 2 - 6, q = [[x - r, y0], [x + r, y0], [at(x + r, y1), y1], [at(x - r, y1), y1]];
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, '#a83c34'); gr.addColorStop(.12, '#7c2832'); gr.addColorStop(.5, rgba('#4e1626', .75)); gr.addColorStop(1, rgba('#4e1626', 0));
    g.fillStyle = gr; g.beginPath(); q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.closePath(); g.fill();
  }
  // tufts and stones catching the light, each with its own long shadow toward us
  const R = rng(441);
  for (let i = 0; i < 40; i++) {
    const y = y0 + 6 + Math.pow(R(), 1.4) * 70, x = R() * W, s = .4 + (y - y0) / 120;
    g.fillStyle = '#16050f'; g.beginPath(); g.moveTo(x - 6 * s, y); g.lineTo(at(x, y + 60 * s) - 2, y + 60 * s); g.lineTo(at(x, y + 60 * s) + 2, y + 60 * s); g.lineTo(x + 6 * s, y); g.fill();
    g.fillStyle = '#2a0c1a'; g.beginPath(); g.ellipse(x, y, 8 * s, 4 * s, 0, 0, TAU); g.fill();
    g.fillStyle = '#ff8a5a'; g.fillRect(x - 5 * s, y - 4 * s, 10 * s, 1.5);
  }
});

// ———————————————— the column (lockstep: one walking drawing per variant, stamped along the causeway) ————————————————
const SPR = { w: 460, h: 500, ox: 170, oy: 440 };   // sprite canvas and the soles' point in it (px)
const sprites = [0, 1, 2, 3].map(() => ({ c: canvas(SPR.w, SPR.h), m: canvas(SPR.w, SPR.h), visor: null }));
function walkers(t, k, sc) {
  for (let v = 0; v < 4; v++) {
    const sp = sprites[v], [c, g] = sp.c, [m, mg] = sp.m, side = v < 2 ? 1 : -1;   // side 1: left of the sun (rim on the right)
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, SPR.w, SPR.h);
    g.setTransform(sc, 0, 0, sc, SPR.ox, SPR.oy);
    const r = knight(g, null, PAL.sil, { view: 'side', pose: 'march', k, flip: true, lance: true, corrupt: 1,
      cape: q12(t) * 1.5 + (v % 2) * .45, wind: .6, light: [.7 * side, -.7], rim: { c: KRIM, d: [1.5 * side, -1.6] }, glow: false });
    g.setTransform(1, 0, 0, 1, 0, 0);
    sp.visor = r.pt.visor && [r.pt.visor[0] - SPR.ox, r.pt.visor[1] - SPR.oy];
    mg.setTransform(1, 0, 0, 1, 0, 0); mg.globalCompositeOperation = 'source-over'; mg.clearRect(0, 0, SPR.w, SPR.h);
    mg.drawImage(c, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = '#000'; mg.fillRect(0, 0, SPR.w, SPR.h);
    mg.globalCompositeOperation = 'source-over';
  }
}
// the crimson visor glint on the glow canvas (as the kit paints it: a hot core, a halo, a horizontal streak)
function glint(e, x, y, sc, c = 1) {
  const r = Math.max(12, 70 * sc) * (.6 + .4 * c);
  e.save(); e.globalCompositeOperation = 'lighter';
  const gr = e.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(CRIMSON.core, .95 * c)); gr.addColorStop(.25, rgba(CRIMSON.glow, .55 * c)); gr.addColorStop(1, rgba(CRIMSON.deep, 0));
  e.fillStyle = gr; e.fillRect(x - r, y - r, r * 2, r * 2);
  const L = r * 1.6 * c; e.strokeStyle = rgba(CRIMSON.core, .9 * c); e.lineCap = 'round';
  for (const [a, len, w] of [[0, L, 2.2], [Math.PI / 2, L * .55, 1.6]]) for (const s of [1, -1]) { e.lineWidth = w; e.beginPath(); e.moveTo(x, y); e.lineTo(x + Math.cos(a) * len * s, y + Math.sin(a) * len * s); e.stroke(); }
  e.restore();
}
function column(S, t, Z) {
  const { g, e } = S, L = lay(Z, P_CW), sc = KS * L[0];
  walkers(t, (q12(t) - q12(T0)) / CYC, sc);
  const shift = V * (t - T0), at = [];
  for (let i = 0; i < NK; i++) {
    const x = X0 + i * GAP - shift, X = L[0] * x + L[1], Y = L[0] * ROAD + L[2];
    if (X < -SPR.w || X > W + SPR.w) continue;
    const sp = sprites[(x < SUN[0] ? 0 : 2) + (i % 2)];
    g.drawImage(sp.c[0], X - SPR.ox, Y - SPR.oy);
    e.drawImage(sp.m[0], X - SPR.ox, Y - SPR.oy);
    if (sp.visor) at.push([X + sp.visor[0], Y + sp.visor[1]]);
  }
  return () => { for (const [x, y] of at) { glint(e, x, y, sc * 1.5); g.fillStyle = CRIMSON.core; g.beginPath(); g.ellipse(x, y, 2.6 * L[0], 1.5 * L[0], 0, 0, TAU); g.fill(); } };
}

// the new standards of the Crown on the causeway's parapet: tall poles, dark banners with crimson trim and a crimson
// sun, rippling on twos; on the glow canvas they cut the sun and their trim smoulders faintly
const STD = [[742, 1], [1716, 2]];
const BLACK = Object.fromEntries(['sky', 'gold'].map(k => [k, { f: '#000000', s: '#000000', h: '#000000', l: '#000000' }]));
function standards(S, t, L) {
  const { g, e } = S, top = 332, bw = 78, bh = 236;
  for (const [x, seed] of STD) {
    for (const c of [g, e]) {
      setL(c, L);
      c.fillStyle = c === g ? '#1a0814' : '#000'; c.fillRect(x - 3.5, top - 18, 7, COPE - top + 18);
      c.beginPath(); c.moveTo(x, top - 46); c.lineTo(x + 7, top - 20); c.lineTo(x, top - 14); c.lineTo(x - 7, top - 20); c.closePath(); c.fill();
    }
    g.fillStyle = KRIM; g.fillRect(x + 1.5, top - 16, 1.6, COPE - top + 14);
    banner(g, x, top, bw, bh, { P: PAL.sil, t: q12(t) + seed * .37, wind: .55, crimson: 1, seed, light: [0, -1] });
    banner(e, x, top, bw, bh, { P: BLACK, t: q12(t) + seed * .37, wind: .55, crimson: .35, seed });
    reset(g, e);
  }
}

// ———————————————— the foreground: the gate's floor and arch (vector, crisp under the push) ————————————————
function archPath() {
  const A = ARCH, a1 = Math.PI + Math.asin((A.cy + 300) / A.r), p = new Path2D();
  p.moveTo(-300, H + 300); p.lineTo(A.jamb, H + 300); p.lineTo(A.jamb, A.cy);
  p.arc(A.cx, A.cy, A.r, Math.PI, a1); p.lineTo(-300, -300); p.closePath();
  return [p, a1];
}
function floor(S, L) {
  const { g, e } = S;
  for (const c of [g, e]) setL(c, L);
  g.fillStyle = '#180914'; g.fillRect(-300, SILL, W + 600, H - SILL + 300);
  g.fillStyle = '#26101e'; g.fillRect(-300, SILL - 10, W + 600, 12);
  g.fillStyle = rgba('#ff7a58', .6); g.fillRect(ARCH.jamb, SILL - 11, W + 300, 2);
  g.strokeStyle = '#2a1020'; g.lineWidth = 2;
  for (let i = 0; i < 10; i++) { const x = -60 + i * 260; g.beginPath(); g.moveTo(x, SILL + 2); g.lineTo(x - 140, H + 60); g.stroke(); }
  g.beginPath(); g.moveTo(-300, SILL + 44); g.lineTo(W + 300, SILL + 38); g.stroke();
  e.fillStyle = '#000'; e.fillRect(-300, SILL - 11, W + 600, H - SILL + 320);
  reset(g, e);
}
function arch(S, L, lantern) {
  const { g, e } = S, A = ARCH, [wall, a1] = archPath(), ro = A.r + A.ring;
  for (const c of [g, e]) setL(c, L);
  g.fillStyle = '#170914'; g.fill(wall);
  e.fillStyle = '#000'; e.fill(wall);
  // the jamb's stone courses and the ring's voussoirs (coloured joints, a lighter face on alternate stones)
  g.save(); g.clip(wall);
  for (let y = A.cy + 40, i = 0; y < H + 200; y += 112, i++) { g.fillStyle = i % 2 ? '#1d0c19' : '#150812'; g.fillRect(-300, y, A.jamb + 300, 112); g.fillStyle = '#3a1830'; g.fillRect(-300, y, A.jamb + 300, 2); }
  for (let a = Math.PI, i = 0; a < a1; a += .055, i++) {
    const b = Math.min(a1, a + .055), v = new Path2D();
    v.moveTo(A.cx + Math.cos(a) * A.r, A.cy + Math.sin(a) * A.r); v.lineTo(A.cx + Math.cos(a) * ro, A.cy + Math.sin(a) * ro);
    v.lineTo(A.cx + Math.cos(b) * ro, A.cy + Math.sin(b) * ro); v.lineTo(A.cx + Math.cos(b) * A.r, A.cy + Math.sin(b) * A.r); v.closePath();
    g.fillStyle = i % 2 ? '#211020' : '#1a0a18'; g.fill(v); g.strokeStyle = '#3c1a32'; g.lineWidth = 2; g.stroke(v);
  }
  g.strokeStyle = '#341628'; g.lineWidth = 3; g.beginPath(); g.arc(A.cx, A.cy, ro + 4, Math.PI, a1); g.stroke();
  g.restore();
  reset(g, e);
  // the jamb warmed by the lantern (screen px)
  if (lantern) {
    g.save(); setL(g, L); g.clip(wall); reset(g); g.globalCompositeOperation = 'screen';
    const r = 460 * L[0], gr = g.createRadialGradient(lantern[0], lantern[1], 0, lantern[0], lantern[1], r);
    gr.addColorStop(0, rgba(AMBER.glow, .36)); gr.addColorStop(.45, rgba(AMBER.deep, .13)); gr.addColorStop(1, rgba(AMBER.deep, 0));
    g.fillStyle = gr; g.fillRect(lantern[0] - r, lantern[1] - r, r * 2, r * 2); g.restore();
  }
  // the rim of sky light along the intrados
  for (const c of [g, e]) setL(c, L);
  const rim = new Path2D(); rim.moveTo(A.jamb + 1, SILL - 10); rim.lineTo(A.jamb + 1, A.cy); rim.arc(A.cx, A.cy, A.r - 1, Math.PI, a1);
  g.strokeStyle = '#ff7a5a'; g.lineWidth = 3; g.stroke(rim);
  e.strokeStyle = rgba('#ff5a3a', .45); e.lineWidth = 5; e.stroke(rim);
  reset(g, e);
}

// the lantern's protected amber glow, as the kit paints it (its own painter resets the transform, so it is redone here)
function lanternGlow(e, x, y, sc, t) {
  const fl = 1 + .08 * Math.sin(t * 19) + .05 * Math.sin(t * 31 + 1.3), r = Math.max(30, .95 * 140 * sc * fl * 1.15);
  e.save(); e.setTransform(1, 0, 0, 1, 0, 0); e.globalCompositeOperation = 'lighter';
  const gr = e.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(AMBER.core, .8)); gr.addColorStop(.3, rgba(AMBER.glow, .34)); gr.addColorStop(1, rgba(AMBER.deep, 0));
  e.fillStyle = gr; e.fillRect(x - r, y - r, r * 2, r * 2); e.restore();
}
// ———————————————— the captain: a cel layer cropped to his box (cuts the glow behind him) ————————————————
const CB = { x0: 0, y0: 200, w: 1000, h: 880 };   // screen box that always holds him (at any zoom of the push)
const [CC, CG] = canvas(CB.w, CB.h), [CM, CMG] = canvas(CB.w, CB.h);
function captain(S, t, L) {
  const { g, e } = S;
  CG.setTransform(1, 0, 0, 1, 0, 0); CG.globalCompositeOperation = 'source-over'; CG.clearRect(0, 0, CB.w, CB.h);
  CG.setTransform(L[0] * CAP.s, 0, 0, L[0] * CAP.s, L[0] * CAP.x + L[1] - CB.x0, L[0] * CAP.y + L[2] - CB.y0);
  const r = knight(CG, null, PCAP, { view: 'back', captain: true, cape: q12(t) * 1.1, wind: .3, lantern: { t, lit: 1, swing: .05 },
    light: [.85, -.4], rim: { c: CAP_RIM, d: [3.4, -2.6] }, ova: true, glow: false });
  CG.setTransform(1, 0, 0, 1, 0, 0);
  const lp = r.pt.lantern;
  if (lp) {   // the lantern warms the cels it can see
    CG.globalCompositeOperation = 'source-atop';
    const rr = 240 * L[0], gr = CG.createRadialGradient(lp[0], lp[1], 0, lp[0], lp[1], rr);
    gr.addColorStop(0, rgba(AMBER.glow, .6)); gr.addColorStop(.45, rgba(AMBER.deep, .22)); gr.addColorStop(1, rgba(AMBER.deep, 0));
    CG.fillStyle = gr; CG.fillRect(lp[0] - rr, lp[1] - rr, rr * 2, rr * 2); CG.globalCompositeOperation = 'source-over';
  }
  g.drawImage(CC, CB.x0, CB.y0);
  CMG.globalCompositeOperation = 'source-over'; CMG.clearRect(0, 0, CB.w, CB.h); CMG.drawImage(CC, 0, 0);
  CMG.globalCompositeOperation = 'source-in'; CMG.fillStyle = '#000'; CMG.fillRect(0, 0, CB.w, CB.h); CMG.globalCompositeOperation = 'source-over';
  e.drawImage(CM, CB.x0, CB.y0);
  // the kit's glow positions are in the crop's px: shift them to the frame
  const at = lp && [lp[0] + CB.x0, lp[1] + CB.y0], sc = CAP.s * L[0];
  return { lantern: at, glow: () => at && lanternGlow(e, at[0], at[1], sc, t) };
}

export default function march(S) {
  const { t, g, e } = S;
  const Z = zoomAt(t);
  const sky = asset('march:sky', skyPlate), far = asset('march:far', farPlate), cw = asset('march:causeway', causewayPlate), near = asset('march:near', nearPlate);
  drawPlate(S, sky, lay(Z, P_SKY));
  drawPlate(S, far, lay(Z, P_FAR));
  const glints = column(S, t, Z);
  drawPlate(S, cw, lay(Z, P_CW));
  glints();
  standards(S, t, lay(Z, P_CW));
  drawPlate(S, near, lay(Z, P_NEAR));
  // the gate: its floor, the captain under the arch seen from behind, then the arch itself (warmed by the lantern)
  const Lf = lay(Z, P_FG);
  floor(S, Lf);
  const cap = captain(S, t, Lf);
  arch(S, Lf, cap.lantern);
  if (cap.lantern) {   // a warm pool on the floor under the lantern
    const [lx] = cap.lantern, fy = Lf[0] * (CAP.y + 4) + Lf[2], s = Lf[0];
    g.save(); g.globalCompositeOperation = 'screen'; g.translate(lx, fy); g.scale(1, .22);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 300 * s);
    gr.addColorStop(0, rgba(AMBER.glow, .5)); gr.addColorStop(.5, rgba(AMBER.deep, .18)); gr.addColorStop(1, rgba(AMBER.deep, 0));
    g.fillStyle = gr; g.fillRect(-400 * s, -400 * s, 800 * s, 800 * s); g.restore();
    airbrush(e, lx, fy, 260 * s, 60 * s, AMBER.deep, .25);
  }
  cap.glow();
  // dust hanging in the low light
  particles(g, e, 'dust', { n: 26, seed: 19, t: t - T0, vx: -10, vy: -5, box: [0, 240, W, 880], size: [2, 5], col: '#ffb486', a: .55, glow: true, sway: 10 });
  return { haloTint: [1, .36, .28], bloom: .8, halo: .26, sat: 1.0, tint: [1.02, .96, .98], shadowTint: [.1, .03, .1] };
}

// built at load (as dawn, ages and awaken do), so the shot's first frame pays for nothing
asset('march:sky', skyPlate); asset('march:far', farPlate); asset('march:causeway', causewayPlate); asset('march:near', nearPlate);
