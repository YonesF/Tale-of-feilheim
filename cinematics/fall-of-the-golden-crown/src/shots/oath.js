// T05 The Oath (17.6–23.6): in the palace orchard the captain (helmed, faceless) kneels on one knee before a child of
// Aurelheim, seen from behind, who holds up a sprig of blossom to him; the sun stands high behind them between the
// blossom trees and rims both in gold; the lantern at his belt glows softly; petals drift. Move: a slow multiplane push
// toward the hands (on ones). Cycles on twos: the cape, the child's tails and ribbons, the lantern's flame, the bough.
// The child has just stepped up to him: the shot opens on the end of the step (2 drawings on threes: the heel comes
// down at 17.75, the smock's hem swings). Action: at T.handOpen the captain's gauntlet opens beneath the blossom
// (closed → cup → open, on threes), the child lowers the sprig onto it (2 drawings) and lets go: on the last drawing
// (22.0) the sprig lies across his open palm and the child's hands draw back; at 22.125 his hand closes round the stem.
// Backlit day: both figures are lit by a darker set than PAL.golden (built here from pal.js BASE), so they stand
// against the bright sky and lawn, with wide gold rims; the near lawn lies in the canopies' cool shade.
import { canvas, rgba, hex, airbrush, TAU } from '../cel.js';
import { BASE, RIM } from '../pal.js';
import { T, seg, smooth, q12 } from '../story.js';
import { celLayer } from '../layer.js';
import { particles, godRays, flare } from '../fx.js';
import { asset } from '../assets.js';
import { knight } from '../kit/knight.js';
import { child, sprigAlone } from '../kit/child.js';
import { ORCH, LZ, drawPlateZ, skyPlate, farPlate, orchardPlate, drawBough } from '../kit/orchard.js';

const T0 = 17.6, T1 = 23.6;
// the push: 20 % over the shot toward the hands, already moving at the cut, easing out at the end
export const zoomAt = t => { const u = seg(t, T0, T1); return 1 + .2 * (.45 * u + .55 * smooth(u)); };
export const CAPT = { x: 600, y: 928, s: .95 };    // the captain: the ground under his knee, screen px at push 0 (the lantern's base stays above y 880)
export const KID = { x: 1150, y: 980, s: 1.02 };   // the child's soles
export const LAID = T.handOpen + 9 / 24;           // 21.975: the sprig lies in his palm, the child lets go (frame 528)
export const CLOSE = LAID + 3 / 24;                // 22.1: his hand closes round the stem (frame 531, 22.125)
// the oath hand: held out open, palm up, waiting (knight.js hand 'offer'); at T.handOpen it opens out flat on threes (the
// waiting hand → half open → 'open'), the sprig is laid in it, and at CLOSE the fingers close round the stem ('cup')
export const handAt = t => t < T.handOpen + 3 / 24 ? 'offer' : t < CLOSE ? 'open' : 'cup';
const offerK = t => t < T.handOpen ? 0 : .55;
// the child's step ends as the shot opens: heel still up, then down at 17.75 (the footstep), on threes
export const settleAt = t => t < 17.75 ? 1 : t < 17.875 ? 2 : 0;
// the backlit day: the figures between us and the high sun (lit / shade / line multipliers, as pal.js LIGHTS)
export const BACKDAY = { lit: [.8, .7, .72], shade: [.55, .45, .56], line: [.62, .48, .56] };
const PB = (() => {
  const mul = (c, m) => '#' + hex(c).map((x, i) => Math.max(0, Math.min(255, Math.round(x * m[i]))).toString(16).padStart(2, '0')).join('');
  const out = {};
  for (const [k, v] of Object.entries(BASE)) { out[k] = {}; for (const [kk, c] of Object.entries(v)) out[k][kk] = mul(c, kk === 's' ? BACKDAY.shade : kk === 'l' ? BACKDAY.line : BACKDAY.lit); }
  return Object.assign(out, { name: 'backDay', lights: BACKDAY });
})();
const KLIGHT = { light: [.35, -.94], rim: { c: RIM.golden, d: [-7, 7] } };    // the sun up and right of him, behind
const CLIGHT = { light: [-.45, -.9], rim: { c: RIM.golden, d: [7, 7] } };     // up and left of the child, ahead of it
// the oath hand in the captain's local units, measured once: the open palm, and the hand's own axes (from the palm
// points of the three shapes: H(44, −24) open, H(44, −28) closed) — ex toward the fingertips, ey out of the back of
// the hand (−ey is up out of the palm), o the wrist
const handLocal = () => asset('oath:hand', () => {
  const [, cg] = canvas(4, 4), [, ce] = canvas(4, 4);
  const at = hand => { const r = knight(cg, ce, PB, { view: 'q', pose: 'kneel', captain: true, hand, glow: false, lantern: { lit: 0 } }); return r && r.pt && r.pt.handF; };
  const po = at('open'), pc = at('closed');
  if (!po || !pc) return { palm: po || [300, -400], o: null };
  const ey = [(pc[0] - po[0]) / -4, (pc[1] - po[1]) / -4], ex0 = [-ey[1], ey[0]], ex = ex0[0] >= 0 ? ex0 : [-ex0[0], -ex0[1]];
  return { palm: po, ex, ey, o: [po[0] - 44 * ex[0] + 24 * ey[0], po[1] - 44 * ex[1] + 24 * ey[1]] };
});

export default function oath(S) {
  const { t, g, e } = S, z = zoomAt(t), C = ORCH.C, q = q12(t);
  const lz = k => 1 + (z - 1) * k, at = (x, y, k) => [C[0] + (x - C[0]) * lz(k), C[1] + (y - C[1]) * lz(k)];

  // the plates: sky (the sun), far haze, the orchard
  drawPlateZ(S, skyPlate(), lz(LZ.sky), C, false);
  drawPlateZ(S, farPlate(), lz(LZ.far));
  drawPlateZ(S, orchardPlate(), lz(LZ.trees));
  const sun = at(ORCH.sun[0], ORCH.sun[1], LZ.sky);
  godRays(g, e, sun[0], sun[1], { n: 8, dir: Math.PI / 2 + .04, spread: 1.3, len: 1200, w0: 24, w1: 120, col: '#fff0c0', a: .16, ea: .14, t, seed: 9 });
  flare(e, sun[0], sun[1], .55, '#ffe2b0', { ghosts: false, streak: 760, spikes: 6, rot: .2 });   // the figures will block it
  particles(g, e, 'petal', { n: 34, seed: 51, t: t - T0, vx: 46, vy: 30, size: [3, 6], col: '#ffd8e4', col2: '#ef9cb6', a: .85, sway: 20, spin: 1.2 });

  // the figures, on one cel layer (they block the light behind them; the bloom wraps their rims)
  const fz = lz(LZ.fig), [cx, cy] = at(CAPT.x, CAPT.y, LZ.fig), cs = CAPT.s * fz, [kx, ky] = at(KID.x, KID.y, LZ.fig), ks = KID.s * fz;
  g.save(); g.fillStyle = rgba('#5a6a92', .32);   // contact shadows, thrown toward us and away from the sun
  g.beginPath(); g.ellipse(cx - 70 * cs, cy + 14 * cs, 330 * cs, 30 * cs, -.04, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(kx + 46 * ks, ky + 8 * ks, 112 * ks, 15 * ks, .05, 0, TAU); g.fill();
  g.restore();
  const HL = handLocal(), palm = HL.palm, pS = [cx + palm[0] * cs, cy + palm[1] * cs];
  // once the gauntlet is open the child lays the sprig in it: the same action's follow-through, 2 drawings on threes;
  // on the last one it lets go
  const lay = t < T.handOpen + 6 / 24 ? 0 : t < LAID ? .55 : 1, released = t >= LAID && HL.o;
  const to = [(pS[0] + (8 + 6 * lay) * fz - kx) / ks, (pS[1] - (92 - 50 * lay) * fz - ky) / ks];
  // the laid sprig: along the hand, the stem's end just past his fingertips, the blossoms back over his wrist; once
  // the hand closes, the stem is hidden where the fingers and the thumb curl round it
  const hp = (x, y) => [cx + (HL.o[0] + x * HL.ex[0] + y * HL.ey[0]) * cs, cy + (HL.o[1] + x * HL.ex[1] + y * HL.ey[1]) * cs];
  const laid = lg => {
    const G = hp(60, -27), d = [-HL.ex[0] + .05 * HL.ey[0], -HL.ex[1] + .05 * HL.ey[1]];
    lg.save();
    if (handAt(t) === 'cup') {   // outside the fingers and the thumb only (evenodd: the frame minus the hand's grip)
      const clip = new Path2D(); clip.rect(0, 0, lg.canvas.width, lg.canvas.height);
      for (const poly of [[[52, -58], [102, -58], [102, 28], [52, 28]], [[12, -22], [30, -54], [50, -68], [62, -60], [46, -36], [26, -8]]]) poly.forEach((p, i) => { const s_ = hp(...p); i ? clip.lineTo(...s_) : clip.moveTo(...s_); });
      lg.clip(clip, 'evenodd');
    }
    lg.translate(kx, ky); lg.scale(ks, ks);
    // lying flat the stem crosses the light: a thin rim (the child's wide one would cover the whole stem)
    const r = sprigAlone(lg, null, PB, { at: [(G[0] - kx) / ks, (G[1] - ky) / ks], aim: d, shade: 1.4, light: CLIGHT.light, rim: { c: RIM.golden, d: [2, 2.5] } });
    lg.restore();
    return r;
  };
  let rk = null, rc = null, rs = null;
  celLayer(S, lg => {
    lg.save(); lg.translate(cx, cy); lg.scale(cs, cs);
    rk = knight(lg, e, PB, { view: 'q', pose: 'kneel', captain: true, hand: handAt(t), offerK: offerK(t), ova: true, cape: q * 1.2, wind: .3, ...KLIGHT,
      lantern: { lit: .6, t: q, swing: .03 * Math.sin(q * 2.1) }, glow: false });
    lg.restore();
    if (released) rs = laid(lg);
    lg.save(); lg.translate(kx, ky); lg.scale(ks, ks);
    rc = child(lg, e, PB, { wind: q, to, shade: 1.4, ...CLIGHT, glow: false, release: !!released, settle: settleAt(t) });
    lg.restore();
  });
  if (rk && rk.glow) rk.glow(e);
  if (rc && rc.glow) rc.glow(e);
  if (rs) { const gr = 62 * rs.sc; airbrush(e, rs.cluster[0], rs.cluster[1], gr, gr, '#ffd8cc', .26); airbrush(e, rs.cluster[0], rs.cluster[1], gr * .35, gr * .35, '#fff4ec', .31); }

  // near: big petals crossing the lens, the bough in the top-right corner swaying as a whole (on twos)
  particles(g, e, 'petal', { n: 7, seed: 77, t: t - T0, vx: 90, vy: 52, size: [14, 24], col: '#ffd2e0', col2: '#e78aaa', a: .95, sway: 40, spin: 1.0 });
  drawBough(S, lz(LZ.near), .012 * Math.sin(q * TAU / 3.4));
  return { haloTint: [1, .68, .44], bloom: .8, halo: .2 };
}
