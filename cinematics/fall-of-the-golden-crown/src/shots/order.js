// T04 The Royal Order (11.6–17.6): a rank of the Order's knights in the palace courtyard, morning. Nine figures in a
// line abreast in 3/4 (knight view 'q', standing) recede from the near left to the far right toward the fountain. The
// second from the camera is the captain (RANK[1]): no lance, the long gold-bordered sky-blue cape, the short white
// crest, the lantern at his left hip (the only warm light in the rank); the others hold lances with pennants. Behind
// them the ivory arcade with its banners, the palace's domes and towers, a blue sky.
// Move: a lateral multiplane track to the right (0.5 m, on ones): the near knight and the foreground pole slide fast,
// the rank by depth, the arcade slowly, the palace and the sky hardly at all. Cycles on twos: pennants, plumes, capes,
// banners, the pole's streamers, the fountain, the lantern.
// Action: from T.bandSweep a band of sunlight runs along the rank from its far end toward the camera, knight by
// knight (knight.js's hard per-plate band, a thin hot core on the glow), a small kira on each helm as it passes. It
// ends on the captain: his helm's kira is the last and the brightest (KIRA[1] ≈ 16.56: the horn's G4, 'Royal Order');
// the band then runs off the near knight (no kira) and out of the frame by about 17.35. KIRA lists each knight's kira
// time (the armour sounds are keyed to them).
import { W, H, canvas, airbrush, rgba } from '../cel.js';
import { PAL, RIM } from '../pal.js';
import { T, clamp, seg, smooth, q12, f12 } from '../story.js';
import { celLayer } from '../layer.js';
import { asset } from '../assets.js';
import { particles } from '../fx.js';
import { knight } from '../kit/knight.js';
import { banner } from '../kit/props.js';
import { CY, project, slideAt, drawPlate, skyPlate, cloudPlate, palacePlate, arcadePlate, drawFloor, fountainPlate, drawWater,
  drawPoles, poleShadows, BANNERS, fillPts } from '../kit/courtyard.js';

const T0 = 11.6, T1 = 17.6;
// the track: the camera trucks right along the rank, 0.5 m in all, easing in and out (camera on ones)
export const camX = t => { const u = seg(t, T0, T1); return -.25 + .5 * (.5 * u + .5 * smooth(u)); };
// the rank: nine figures in a line abreast, receding from the near left to the far right; RANK[1] is the captain
export const RANK = Array.from({ length: 9 }, (_, i) => ({ i, X: -1.75 + i * .75, Z: 2.6 + i * 1.05, ph: (i * .37) % 1, captain: i === 1 }));
const SLANT = .34;                                   // the band's lean (screen dx per dy), as knight.js draws its sweep band
const LIGHT = [.8, -.6], SUNRIM = { c: RIM.golden, d: [-3, 2] };
const KS = 1.9 / 1000;                               // a knight is 1.9 m tall: metres per knight unit
const HELM = [67.5, -979];                           // the kira's place: the helm's sunlit upper right (knight units from the soles; stand pose)

// The band's place along the rank, r (knight index): one place beyond the far knight at T.bandSweep, then toward the
// camera, quick at the far end and slowing as it nears the captain (the knights' spacing on screen grows toward the
// camera, so the band's screen speed stays about even): r = 1 + 8·g(u), g(u) = .25u + .75u², u = (KIRA_C − t) / (KIRA_C −
// T.bandSweep). On the captain at KIRA_C, still moving; past him it speeds up, crosses the near knight (no kira) and leaves
// the frame (r ≈ −1.6) by about 17.35. KIRA[i] = the time the band's centre crosses knight i's helm.
export const KIRA_C = 16.56;
const RD = KIRA_C - T.bandSweep;
const rankAt = t => {
  if (t < T.bandSweep) return null;
  if (t <= KIRA_C) { const u = (KIRA_C - t) / RD; return 1 + 8 * (.25 * u + .75 * u * u); }
  const dc = t - KIRA_C; return 1 - 1.2 * dc - 2.65 * dc * dc;
};
export const KIRA = RANK.map(k => { if (k.i === 0) return null; const g = (k.i - 1) / 8, u = (-.25 + Math.sqrt(.0625 + 3 * g)) / 1.5; return +(KIRA_C - u * RD).toFixed(3); });
// the band's screen x at the frame's mid-height for rank place r: through each knight's kira anchor, so the band's
// centre crosses knight i's helm exactly when r = i (extrapolated beyond both ends of the rank)
function bandX(cx, r) {
  const A = RANK.map(k => { const [x, y, ppm] = project(cx, k.X, 0, k.Z), s = ppm * KS; return x + HELM[0] * s - SLANT * (y + HELM[1] * s - H / 2); });
  if (r >= 8) return A[8] + (r - 8) * (A[8] - A[7]);
  if (r <= 0) return A[0] + r * (A[1] - A[0]);
  const i = Math.floor(r), u = r - i;
  return A[i] + (A[i + 1] - A[i]) * u;
}

// ——— the rank's cels (the OVA armour, knight.js ova) ———
// The track only slides each knight sideways: his size and height on screen hold all shot long, and of his drawing only
// the cape cycle changes (cape = q·1.5 + ph: 8 drawings on twos, the same for capes, plumes, skirts and pennants). So
// each knight is drawn once per drawing into a canvas of his own (built at load) and per frame only placed. The knights
// the band of sunlight is crossing (their plates catch it) and the captain (his lantern flickers and swings) are drawn
// live, the same way, into a scratch canvas of the same size, so all nine are set down alike.
const BX = [-560, -1500, 340, 130], BXC = [-700, -1200, 390, 130];   // a cel's extent in knight units: lance knights, the captain
const CEL = RANK.map(k => {
  const s = KS * CY.f / k.Z, b = k.captain ? BXC : BX, y = project(0, k.X, 0, k.Z)[1], ox = Math.ceil(-b[0] * s) + 8, oy = Math.ceil(-b[1] * s) + 8;
  return { s, ox, oy, fy: y - Math.floor(y), w: ox + Math.ceil(b[2] * s) + 8, h: oy + Math.ceil(b[3] * s) + 8 };
});
const knightOpts = (k, d, sweep) => ({ view: 'q', pose: 'stand', cape: d * .125 + k.ph, wind: .5, light: LIGHT, rim: SUNRIM, sweep, ova: true, glow: false,
  ...(k.captain ? { captain: true, lance: false } : { lance: true }) });
// knight k's drawing d (0..7) into a canvas: his soles at (ox, oy + fy), so it is set down at (x − ox, ⌊y⌋ − oy)
function drawCel(cg, k, o) {
  const c = CEL[k.i];
  cg.setTransform(1, 0, 0, 1, 0, 0); cg.clearRect(0, 0, c.w, c.h);
  cg.setTransform(c.s, 0, 0, c.s, c.ox, c.oy + c.fy);
  const r = knight(cg, null, PAL.golden, o);
  cg.setTransform(1, 0, 0, 1, 0, 0);
  return r;
}
const celOf = (k, d) => asset(`order:k${k.i}:${d}`, () => { const [c, cg] = canvas(CEL[k.i].w, CEL[k.i].h); drawCel(cg, k, knightOpts(k, d, null)); return c; });
const [SC, SG] = canvas(Math.max(...CEL.map(c => c.w)), Math.max(...CEL.map(c => c.h)));
for (const k of RANK) if (!k.captain) for (let d = 0; d < 8; d++) celOf(k, d);   // built at load

const [BC, BG] = canvas(W / 2, H / 2);
// a four-pointed glint (kira) where the band crosses a helm; hot: the captain's (longer rays, a wider bloom)
function kira(g, e, x, y, r, a, hot = false) {
  g.save(); g.globalAlpha = a; g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(x - r, y); g.lineTo(x, y - r * .09); g.lineTo(x + r, y); g.lineTo(x, y + r * .09); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x, y - r * .75); g.lineTo(x + r * .08, y); g.lineTo(x, y + r * .75); g.lineTo(x - r * .08, y); g.closePath(); g.fill();
  if (hot) {   // two short diagonal rays and a hot centre
    const d = r * .34;
    g.beginPath(); g.moveTo(x - d, y - d); g.lineTo(x + r * .04, y - r * .02); g.lineTo(x + d, y + d); g.lineTo(x - r * .04, y + r * .02); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x + d, y - d); g.lineTo(x + r * .02, y + r * .04); g.lineTo(x - d, y + d); g.lineTo(x - r * .02, y - r * .04); g.closePath(); g.fill();
    g.beginPath(); g.arc(x, y, r * .09, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  if (!hot) { airbrush(e, x, y, r * .9, r * .9, '#fff4d8', .45 * a); return; }
  // the captain's: a small hot core and the rays themselves on the glow, so the bloom draws a star, not a haze
  airbrush(e, x, y, r * .4, r * .4, '#fff6e0', .6 * a);
  e.save(); e.globalAlpha = .55 * a; e.strokeStyle = '#ffeccc'; e.lineCap = 'round';
  for (const [dx, dy, w] of [[r * .95, 0, 3], [0, r * .7, 2.4]]) { e.lineWidth = w; e.beginPath(); e.moveTo(x - dx, y - dy); e.lineTo(x + dx, y + dy); e.stroke(); }
  e.restore();
}

export default function order(S) {
  const { t, g, e } = S, cx = camX(t), P = PAL.golden, q = q12(t), r = rankAt(t), B = r == null ? null : bandX(cx, r);
  const banding = B != null && B > -400;

  // the far planes: sky, drifting clouds, the palace, the arcade and its banners
  drawPlate(S, skyPlate(), 0, 0, false);
  drawPlate(S, cloudPlate(), -(t - T0) * 6 + slideAt(cx, 400), 0, false);
  drawPlate(S, palacePlate(), slideAt(cx, CY.palZ));
  drawPlate(S, arcadePlate(), slideAt(cx, CY.wallZ));
  BANNERS.forEach((b, i) => {
    const [x, y, ppm] = project(cx, b.X, b.Y, CY.wallZ - .15);
    if (x < -120 || x > W + 120) return;
    banner(g, x, y, b.w * ppm, b.h * ppm, { P, t: q + i * .21, wind: .45, seed: 11 + i, light: LIGHT });
  });
  // the paving (sheared by depth), the fountain and its water (3 drawings on twos)
  drawFloor(S, cx);
  const fdx = slideAt(cx, CY.fount[1]);
  drawPlate(S, fountainPlate(), fdx);
  drawWater(S, fdx, f12(t) % 3, t);

  // cast shadows on the paving: the sun is to the right, so they fall to the left and a little away
  g.save();
  for (const [a, b, c, d] of poleShadows(cx)) fillPts(g, [a, b, c, d], rgba('#5b5491', .2));
  for (const k of RANK) {
    const sh = [[k.X - .24, k.Z - .06], [k.X + .2, k.Z + .1], [k.X - 2.05, k.Z + 1.22], [k.X - 2.42, k.Z + 1.0]].map(([x, z]) => project(cx, x, 0, z));
    fillPts(g, sh, rgba('#5b5491', .27));
    const ln = [[k.X - .3, k.Z - .02], [k.X - .26, k.Z + .02], [k.X - 3.3, k.Z + 1.62], [k.X - 3.36, k.Z + 1.58]].map(([x, z]) => project(cx, x, 0, z));
    fillPts(g, ln, rgba('#5b5491', .2));
    if (k.captain) {   // his cape's shadow, longer behind him
      const cp = [[k.X - .5, k.Z + .02], [k.X - .05, k.Z + .14], [k.X - 1.6, k.Z + 1.0], [k.X - 2.0, k.Z + .8]].map(([x, z]) => project(cx, x, 0, z));
      fillPts(g, cp, rgba('#5b5491', .14));
    }
  }
  g.restore();

  // the rank, far to near, on one cel layer (it blocks the glow behind it); the captain's lantern glows after it
  const glints = [];
  let capt = null;
  const d = f12(t) % 8;                              // the cape cycle's drawing (cape = q·1.5 + ph)
  const LC = celLayer(S, lg => {
    for (const k of [...RANK].reverse()) {
      const [x, y, ppm] = project(cx, k.X, 0, k.Z), s = ppm * KS, c = CEL[k.i], at = [x - c.ox, Math.floor(y) - c.oy];
      let sweep = null;
      if (banding) {
        const xc = (B + SLANT * (y - 545 * s - H / 2) - x) / s + 45, sw = (xc + 360) / 720;
        if (sw > -.25 && sw < 1.25) sweep = sw;
      }
      if (sweep == null && !k.captain) lg.drawImage(celOf(k, d), at[0], at[1]);
      else {
        const res = drawCel(SG, k, { ...knightOpts(k, d, sweep), offset: at, ...(k.captain ? { lantern: { lit: 1, t: q, swing: .05 } } : {}) });
        lg.drawImage(SC, 0, 0, c.w, c.h, at[0], at[1], c.w, c.h);
        if (k.captain) capt = res;
      }
      if (r != null && k.i > 0) glints.push({ i: k.i, x: x + HELM[0] * s, y: y + HELM[1] * s, s });
    }
    // the band itself: a narrow hard streak of sunlight and a thinner one trailing beside it, laid only over the
    // figures (source-atop), at a strength that keeps their drawing; its width follows the depth it has reached
    if (banding) {
      const i0 = clamp(Math.floor(r), 0, 7), u = clamp(r - i0, -1, 2), sAt = k => CY.f / RANK[k].Z * KS, sr = Math.max(.15, sAt(i0) + (sAt(i0 + 1) - sAt(i0)) * u);
      const xt = B - SLANT * H / 2, xb = B + SLANT * H / 2;
      lg.save(); lg.globalCompositeOperation = 'source-atop';
      for (const [off, bw, a] of [[0, 30 * sr, .42], [34 * sr, 9 * sr, .3]]) {
        lg.fillStyle = rgba('#fffaec', a); lg.beginPath();
        lg.moveTo(xt + off - bw / 2, 0); lg.lineTo(xt + off + bw / 2, 0); lg.lineTo(xb + off + bw / 2, H); lg.lineTo(xb + off - bw / 2, H); lg.closePath(); lg.fill();
      }
      lg.restore();
    }
  });
  if (capt && capt.glow) capt.glow(e);
  // the band's glow: a thin hot core with the same lean, masked by the figures' silhouettes, at half resolution
  if (banding) {
    BG.setTransform(1, 0, 0, 1, 0, 0); BG.globalCompositeOperation = 'source-over'; BG.clearRect(0, 0, W / 2, H / 2);
    BG.drawImage(LC, 0, 0, W / 2, H / 2);
    BG.globalCompositeOperation = 'source-in';
    const nl = Math.hypot(1, SLANT), nx = 1 / nl, ny = -SLANT / nl, w = 14, c0 = [B / 2, H / 4];
    const gr = BG.createLinearGradient(c0[0] - nx * w, c0[1] - ny * w, c0[0] + nx * w, c0[1] + ny * w);
    gr.addColorStop(0, 'rgba(255,236,190,0)'); gr.addColorStop(.5, 'rgba(255,250,232,1)'); gr.addColorStop(1, 'rgba(255,236,190,0)');
    BG.fillStyle = gr; BG.fillRect(0, 0, W / 2, H / 2);
    BG.globalCompositeOperation = 'source-over';
    e.save(); e.globalCompositeOperation = 'lighter'; e.globalAlpha = .2; e.drawImage(BC, 0, 0, W, H); e.restore();
  }
  // the kira on each helm as the band crosses it (none on the near knight: the captain's is the last)
  for (const k of glints) {
    const cap = k.i === 1, a0 = clamp(1 - Math.abs(r - k.i) / (cap ? .62 : .42)), a = cap ? a0 * a0 : a0;
    if (a <= 0) continue;
    kira(g, e, k.x, k.y, (64 * k.s + 10) * (cap ? 1.45 : 1), a * (cap ? 1 : .55 + .3 * k.s / .45), cap);
  }
  // dust in the sunlight (on ones), then the near pole sliding fastest
  particles(g, e, 'dust', { n: 46, seed: 12, t: t - T0, vx: 5, vy: -4, box: [-40, 60, W + 40, 900], size: [3, 7], col: '#fff4d6', a: .55, glow: true, sway: 14 });
  drawPoles(g, cx, e, q);
  return { haloTint: [1, .7, .38], bloom: .62 };
}
