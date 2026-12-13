// ?test=child — the child of Aurelheim's model sheet (kit/child.js), seen from behind.
// t 0–1: reach 0, .5, 1 in golden light; mirrored (flip); backlit with a rim; the wind cycle steps through on twos
// t 1–2: large, as in T05 (backlit by the sun ahead, a golden rim), offering the sprig to a marker
import { W, H, vgrad, airbrush } from '../cel.js';
import { PAL, RIM } from '../pal.js';
import { child } from '../kit/child.js';
import { q12 } from '../story.js';

function at(g, x, y, s, fn) { g.save(); g.translate(x, y); g.scale(s, s); const r = fn(); g.restore(); return r; }
function label(g, x, y, s) { g.save(); g.font = '600 20px Georgia, serif'; g.fillStyle = 'rgba(40,30,60,.75)'; g.textAlign = 'center'; g.fillText(s, x, y); g.restore(); }
function mark(g, p, col = 'rgba(200,60,90,.7)') { g.save(); g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 9, 0, Math.PI * 2); g.stroke(); g.restore(); }

export default function (g, e, t) {
  const page = Math.floor(t), wind = q12(t);
  vgrad(g, 0, 0, W, H, [[0, '#f4dca8'], [1, '#f3e8cc']]);
  airbrush(g, W * .3, H * .2, 700, 400, '#fff6dc', .8);
  const lt = { light: [-.5, -.85], rim: { c: RIM.golden, d: [3, 3] } };
  if (page === 0) {
    g.fillStyle = 'rgba(120,100,80,.25)'; g.fillRect(0, 800, W, 3);
    const rows = [[260, { reach: 0 }, 'reach 0'], [620, { reach: .5 }, 'reach .5'], [980, { reach: 1 }, 'reach 1'],
      [1340, { reach: .7, flip: true }, 'flip (faces right)'], [1680, { reach: .8, shade: 1.8 }, 'backlit (shade 1.8)']];
    for (const [x, o, s] of rows) {
      const r = at(g, x, 800, .95, () => child(g, e, PAL.golden, { wind, ...lt, ...o }));
      mark(g, r.pt.tip); mark(g, r.pt.hands, 'rgba(60,90,200,.7)');
      label(g, x, 850, s);
    }
    return;
  }
  // page 1: large, offering the sprig to a point (a stand-in for the captain's palm)
  const palm = [700, 520];
  g.save(); g.fillStyle = 'rgba(90,110,150,.35)'; g.beginPath(); g.ellipse(palm[0], palm[1] + 14, 40, 12, 0, 0, Math.PI * 2); g.fill(); g.restore();
  const sx = 1100, sy = 1060, s = 1.1;
  const to = [(palm[0] - 4 - sx) / s, (palm[1] - 30 - sy) / s];
  const r = at(g, sx, sy, s, () => child(g, e, PAL.golden, { wind, to, shade: 1.5, ...lt }));
  mark(g, r.pt.tip); mark(g, palm, 'rgba(60,90,200,.7)');
  label(g, sx, 1050 - 680, 'T05: offering the sprig (to = the palm, from the left)');
}
