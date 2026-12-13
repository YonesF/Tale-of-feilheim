// T10 Brother Against Brother (43.6–46.6): a profile two-shot at dusk on the palace rampart. Two knights of the Order
// face each other; at T.draw1 the left one draws on the right one (3 drawings on threes), the blade comes to rest
// pointing at his brother's throat and a glint runs along it. The right one stands with open hands, unarmed. The
// drawer's visor glints crimson (it flares as the blade comes free), the other's does not. Locked frame; capes and
// plumes stir on twos.
// Background (one plate, painted once): the dusk sky, the palace's silhouette between them, the crenellated parapet.
import { W, H, TAU, canvas, rgba, mix, hex, vgrad, airbrush, rng, path } from '../cel.js';
import { BASE, SKY, CRIMSON } from '../pal.js';
import { T, q12, seg } from '../story.js';
import { celLayer } from '../layer.js';
import { asset } from '../assets.js';
import { knight } from '../kit/knight.js';
import { palace, KEY } from '../kit/aurelheim.js';
import { particles, godRays } from '../fx.js';

const T0 = 43.6;
const HOR = 812;                              // the horizon, hidden behind the parapet
const SUNG = [960, 806];                      // where the sun has just gone down: behind the palace
const PAL_AT = [960, 850, .58];               // the palace: base centre, scale
const MERLON = { top: 742, crenel: 808, w: 138, gap: 92, x0: -30 };   // the parapet behind them
const KS = 1.2, SOLE = 1462;                  // the knights' scale and sole line (the frame cuts them at the knee)
const XL = 470, XR = 1450;                    // the left knight (the drawer) and the right one (open hands)

// the knights against the afterglow: backlit, so the livery goes dark and dusky, the lines a deep plum; the edges
// that face the palace's glow (the drawer's right, his brother's left) carry a hard warm rim, and only there do the
// plates catch a streak of it
const mulc = (c, m) => '#' + hex(c).map((x, i) => Math.max(0, Math.min(255, Math.round(x * m[i]))).toString(16).padStart(2, '0')).join('');
function palOf(L) {
  const out = {};
  for (const [k, v] of Object.entries(BASE)) { out[k] = {}; for (const [kk, c] of Object.entries(v)) out[k][kk] = kk === 'l' && L.lineCol ? mix(L.lineCol, mulc(c, L.line), .3) : mulc(c, kk === 's' ? L.shade : kk === 'l' ? L.line : L.lit); }
  return out;
}
const PK = palOf({ lit: [.24, .18, .28], shade: [.14, .1, .18], line: [.42, .25, .44], lineCol: '#4a2444' });
const KRIM = '#ffc894', KSPEC = mix(KRIM, '#6a4058', .5);   // the rim, and the streaks the glow puts on the plates

const bar = (x, y, L, th) => path([[x - L / 2, y, 1], [x - L * .3, y - th * .8], [x + L * .1, y - th], [x + L / 2, y, 1], [x + L * .2, y + th * .3], [x - L * .2, y + th * .25]]);
function maskOf(c) { const [m, mg] = canvas(c.width, c.height); mg.drawImage(c, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = '#000'; mg.fillRect(0, 0, c.width, c.height); return m; }

// ———————————————— the plate: sky, palace, parapet ————————————————
function plate() {
  const [c, g] = canvas(W, H), [ce, e] = canvas(W, H), D = SKY.dusk, C = SKY.crimsonDusk, R = rng(1043);
  vgrad(g, 0, 0, W, H, [[0, '#1a1030'], [.22, mix(D[1], C[1], .45)], [.48, mix(D[2], C[2], .6)], [.64, D[3]], [HOR / H, D[4]], [1, D[4]]]);
  airbrush(g, SUNG[0], SUNG[1], 1200, 380, '#ffb070', .45);
  airbrush(g, SUNG[0], SUNG[1] - 30, 560, 230, '#fff0c0', .55);
  airbrush(g, 160, 40, 900, 320, '#120c28', .55);
  airbrush(g, 1780, 40, 900, 320, '#120c28', .55);
  // dry-brush grain so the gradient reads painted
  g.save(); g.globalCompositeOperation = 'overlay';
  for (let i = 0; i < 480; i++) { g.fillStyle = rgba(R() < .5 ? '#ffffff' : '#000000', .04 + R() * .06); g.fillRect(R() * W - 200, R() * H, 120 + R() * 520, 1 + R() * 3); }
  g.restore();
  // strata: dark violet bands, a hard lit underside that warms toward the afterglow
  for (const [y, th] of [[96, 58], [214, 40], [348, 26], [470, 18], [590, 12]]) {
    for (let x = -300 + R() * 300; x < W + 200;) {
      const L = 420 + R() * 900, yy = y + (R() - .5) * 40, tt = th * (.55 + R() * .7), cx = x + L / 2, P = bar(cx, yy, L, tt);
      const warm = Math.max(0, 1 - Math.abs(cx - SUNG[0]) / 1200) * (y / 610);
      g.fillStyle = mix('#241a40', '#7a3a5e', y / 640); g.fill(P);
      g.save(); g.clip(P); g.fillStyle = mix('#c86a7a', '#ffd49a', warm); g.translate(0, tt * .6); g.fill(bar(cx, yy, L * .94, tt * .42)); g.restore();
      x += L + 120 + R() * 420;
    }
  }
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  airbrush(e, SUNG[0], SUNG[1], 1000, 280, '#ff8a40', .42);
  airbrush(e, SUNG[0], SUNG[1] - 20, 460, 160, '#ffe0a0', .5);
  // the afterglow fans up from behind the palace in soft rays
  godRays(g, e, SUNG[0], SUNG[1] + 20, { n: 9, dir: -Math.PI / 2, spread: 1.5, len: 1000, w0: 30, w1: 110, col: '#ffd4a0', a: .1, ea: .25, seed: 17 });
  // far land on the horizon; the palace on its hill, backlit: drawn in the dusk key, then veiled toward the haze so it
  // reads as one dark silhouette, a few windows still lit
  g.fillStyle = '#5a3a5e'; g.fill(path([[-20, H, 1], [-20, HOR - 14], [400, HOR - 30], [760, HOR - 22], [1200, HOR - 34], [1600, HOR - 18], [W + 20, HOR - 26], [W + 20, H, 1]]));
  const [pc, pg] = canvas(W, H), [pe, peg] = canvas(W, H);
  pg.fillStyle = '#3e2a4e'; pg.fill(path([[540, HOR + 40, 1], [700, HOR - 36], [860, PAL_AT[1] - 18], [1060, PAL_AT[1] - 18], [1220, HOR - 32], [1400, HOR + 40, 1]]));
  palace(pg, peg, PAL_AT[0], PAL_AT[1], PAL_AT[2], KEY.dusk, { win: 'paint', lit: .3, seed: 31 });
  pg.globalCompositeOperation = 'source-atop'; pg.fillStyle = rgba('#3a2448', .7); pg.fillRect(0, 0, W, H);
  // a thin rim of afterglow along the palace's upper edges (the light is behind it)
  pg.globalCompositeOperation = 'source-over';
  const rim = maskOf(pc), [rc, rg] = canvas(W, H);
  rg.drawImage(pc, 0, 0); rg.globalCompositeOperation = 'destination-out'; rg.drawImage(pc, 0, 3); rg.globalCompositeOperation = 'source-in';
  rg.fillStyle = rgba('#ffc890', .85); rg.fillRect(0, 0, W, H);
  g.drawImage(pc, 0, 0); g.drawImage(rc, 0, 0);
  e.drawImage(rim, 0, 0);
  e.globalCompositeOperation = 'lighter'; e.globalAlpha = .3; e.drawImage(pe, 0, 0); e.globalAlpha = 1; e.globalCompositeOperation = 'source-over';
  // the parapet behind the knights: merlons against the sky, the wall below, in shadow, the tops rimmed by the afterglow
  const wall = '#46304e', side = '#523a58', top = '#ffb88a', joint = '#3a2642';
  g.fillStyle = wall; g.fillRect(0, MERLON.crenel, W, H - MERLON.crenel);
  for (let i = 0; i < 30; i++) airbrush(g, R() * W, MERLON.crenel + R() * 260, 80 + R() * 160, 20 + R() * 40, R() < .5 ? '#56405e' : '#38243e', .35);
  for (let x = MERLON.x0; x < W; x += MERLON.w + MERLON.gap) {
    const cx = x + MERLON.w / 2, toward = cx < SUNG[0] ? 1 : -1;   // the face toward the glow catches a sliver of it
    g.fillStyle = wall; g.fillRect(x, MERLON.top, MERLON.w, MERLON.crenel - MERLON.top + 2);
    g.fillStyle = side; g.fillRect(toward > 0 ? x + MERLON.w - 18 : x, MERLON.top + 3, 18, MERLON.crenel - MERLON.top);
    g.fillStyle = top; g.fillRect(x, MERLON.top, MERLON.w, 3);
    g.fillStyle = rgba(top, .8); g.fillRect(toward > 0 ? x + MERLON.w - 2 : x, MERLON.top, 2, MERLON.crenel - MERLON.top);
    g.fillStyle = rgba(top, .6); g.fillRect(x + MERLON.w + 2, MERLON.crenel, MERLON.gap - 4, 2);
    g.fillStyle = joint; g.fillRect(x, MERLON.top + 34, MERLON.w, 2);
  }
  for (let y = MERLON.crenel + 56, r = 0; y < H; y += 58, r++) {
    g.fillStyle = joint; g.fillRect(0, y, W, 2);
    for (let x = (r % 2) * 70 - 40; x < W; x += 140) g.fillRect(x, y - 56, 2, 56);
  }
  e.fillStyle = '#000'; e.fillRect(0, MERLON.crenel, W, H);
  for (let x = MERLON.x0; x < W; x += MERLON.w + MERLON.gap) e.fillRect(x, MERLON.top, MERLON.w, MERLON.crenel - MERLON.top + 2);
  return { c, e: ce };
}

// the draw: 3 drawings on threes from T.draw1 (k for the kit's 'draw' pose: 0, .5, 1)
const drawK = t => t < T.draw1 ? null : Math.min(2, Math.floor((t - T.draw1) * 8 + 1e-6)) / 2;
const FREE = T.draw1 + 2 / 8;                 // the blade comes free (the third drawing)

// a star-shaped glint on the glow canvas (and a small hot core on the picture)
function star(g, e, x, y, r, col, a, ang = 0) {
  e.save(); e.globalCompositeOperation = 'lighter';
  const gr = e.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(mix(col, '#ffffff', .55), .95 * a)); gr.addColorStop(.22, rgba(col, .6 * a)); gr.addColorStop(1, rgba(col, 0));
  e.fillStyle = gr; e.beginPath(); e.arc(x, y, r, 0, TAU); e.fill();
  e.strokeStyle = rgba(mix(col, '#ffffff', .6), .9 * a); e.lineCap = 'round';
  for (const [da, len, w] of [[0, 1.7, 3], [Math.PI / 2, .9, 2]]) for (const s of [1, -1]) {
    e.lineWidth = w; e.beginPath(); e.moveTo(x, y); e.lineTo(x + Math.cos(ang + da) * r * len * s, y + Math.sin(ang + da) * r * len * s); e.stroke();
  }
  e.restore();
  if (g) { g.fillStyle = rgba('#ffffff', a); g.beginPath(); g.arc(x, y, Math.max(2, r * .09), 0, TAU); g.fill(); }
}

export default function brothers(S) {
  const { t, g, e } = S;
  const pl = asset('brothers:plate', plate);
  g.drawImage(pl.c, 0, 0);
  e.globalCompositeOperation = 'lighter'; e.drawImage(pl.e, 0, 0); e.globalCompositeOperation = 'source-over';
  const k = drawK(t), cape = q12(t) * 1.5;
  let L = null, R = null;
  celLayer(S, LG => {
    LG.setTransform(KS, 0, 0, KS, XR, SOLE);
    R = knight(LG, null, PK, { view: 'side', pose: 'yield', flip: true, corrupt: 0, cape: cape + .4, wind: .5,
      light: [-.95, -.3], rim: { c: KRIM, d: [5.5, -1.5] }, spec: KSPEC, specLit: true, ova: true, glow: false });
    LG.setTransform(KS, 0, 0, KS, XL, SOLE);
    L = knight(LG, null, PK, { view: 'side', pose: k == null ? 'stand' : 'draw', k: k ?? 0, corrupt: 1, cape, wind: .5,
      light: [.95, -.3], rim: { c: KRIM, d: [-5.5, -1.5] }, spec: KSPEC, specLit: true, ova: true, glow: false });
    LG.setTransform(1, 0, 0, 1, 0, 0);
  });
  // the drawer's visor: a sharp crimson glint (painted here rather than the kit's soft halo), flaring as the blade
  // comes free (light on ones); the other's visor stays dark
  if (L.pt.visor) {
    const fl = seg(t, FREE, FREE + .05) * (1 - seg(t, FREE + .12, FREE + .55)), [vx, vy] = L.pt.visor;
    star(null, e, vx, vy, 34 + 46 * fl, CRIMSON.glow, .75 + .25 * fl);
    g.fillStyle = CRIMSON.core; g.beginPath(); g.ellipse(vx, vy, 5, 2.6, 0, 0, TAU); g.fill();
  }
  // a glint runs along the drawn blade, from the guard to the point (light on ones)
  const gu = seg(t, FREE + .25, FREE + .85);
  if (k === 1 && gu > 0 && gu < 1 && L.pt.tip && L.pt.handN) {
    const [hx, hy] = L.pt.handN, [tx, ty] = L.pt.tip, u = .15 + .85 * gu;
    star(g, e, hx + (tx - hx) * u, hy + (ty - hy) * u, 64, '#ffe6b0', Math.sin(Math.PI * gu), Math.atan2(ty - hy, tx - hx));
  }
  particles(g, e, 'dust', { n: 16, seed: 43, t: t - T0, vx: 14, vy: -6, box: [0, 200, W, 900], size: [2, 4], col: '#ffd0a0', a: .45, glow: true, sway: 12 });
  return { haloTint: [1, .52, .4], bloom: .7, halo: .22, tint: [1.01, .97, 1.0] };
}
