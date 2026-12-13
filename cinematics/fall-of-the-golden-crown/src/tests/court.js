// ?test=court — the model sheet of the open throne court in its three states, and the street of shutters (T08):
// the court by day from T06's camera, by torch night from T11's, the throne by day and in ruin from T15's, the street.
// &view=<name> shows one of them full size (names below); &sheet=court|street picks a 2×2 sheet (default: court).
import { canvas, W, H } from '../cel.js';
import { drawCourt, CAMS } from '../kit/court.js';

const qs = new URLSearchParams(location.search);
const [qc1, qg1] = canvas(W, H), [qc2, qg2] = canvas(W, H);
let ST = null, KG = null;
try { ST = await import('../kit/street.js'); } catch (err) { console.warn('[test court] street.js:', err && err.message); }
try { KG = await import('../shots/king.js'); } catch (err) { console.warn('[test court] king.js:', err && err.message); }
// &view=courtiers: T06's kneeling courtiers (shots/king.js) against a warm backlit floor: the three bodies, near and far
// colour models, at twice and at once their nearest size in the shot (about 170 px per metre)
function courtierSheet(g, e) {
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#fff4dc'); gr.addColorStop(.55, '#f0dcbc'); gr.addColorStop(1, '#c8b0a0'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const put = (sp, x, y, k, flip) => { const s = k / sp.D, dw = sp.w * s, dh = sp.h * s, x0 = flip ? x - (sp.w - sp.ax) * s : x - sp.ax * s, y0 = y - sp.ay * s;
    g.save(); if (flip) { g.translate(x0 + dw, y0); g.scale(-1, 1); g.drawImage(sp.lv[0], 0, 0, dw, dh); } else g.drawImage(sp.lv[0], x0, y0, dw, dh); g.restore(); };
  if (!KG) return;
  const big = [['upright', 0, 1, 1], ['upright', 1, 1, 0], ['bowed', 3, 1, 0], ['elder', 2, 1, 0]];
  big.forEach(([b, vi, n, bw], i) => put(KG.courtierSprite(b, vi, !!n, !!bw), 170 + i * 470, 560, 400, false));
  const small = [['upright', 4, 1, 0], ['upright', 5, 1, 1], ['bowed', 6, 1, 0], ['elder', 3, 1, 0], ['upright', 2, 0, 0], ['bowed', 1, 0, 0], ['elder', 0, 0, 0], ['upright', 3, 0, 0]];
  small.forEach(([b, vi, n, bw], i) => put(KG.courtierSprite(b, vi, !!n, !!bw), 110 + i * 230, 900, 170, i % 2 === 1));
}

const VIEWS = {
  king: S => drawCourt(S, CAMS.king, { state: 'day', t: S.t }),
  kingEnd: S => drawCourt(S, CAMS.kingEnd, { state: 'day', t: S.t }),
  stood: S => drawCourt(S, CAMS.stood, { state: 'night', t: S.t }),
  nightKing: S => drawCourt(S, CAMS.king, { state: 'night', t: S.t }),
  throne: S => drawCourt(S, CAMS.throne, { state: 'day', t: S.t }),
  ruin: S => drawCourt(S, CAMS.throne, { state: 'ruin', t: S.t }),
  ruinWide: S => drawCourt(S, CAMS.king, { state: 'ruin', t: S.t }),
  street: S => ST && ST.drawStreet(S, { t: S.t, x: qs.has('x') ? parseFloat(qs.get('x')) : 1.38 }),
  streetShut: S => ST && ST.drawStreet(S, { t: S.t, x: .62, shut: [2, 2, 2], candle: 0, since: .9 }),
  streetHalf: S => ST && ST.drawStreet(S, { t: S.t, x: 1.0, shut: [2, 1, 1], candle: .45 }),
  courtiers: S => courtierSheet(S.g, S.e),
};
const SHEETS = { court: ['king', 'stood', 'throne', 'ruin'], street: ['street', 'streetHalf', 'streetShut', 'ruinWide'] };
export default function (g, e, t) {
  const v = qs.get('view');
  if (v && VIEWS[v]) { VIEWS[v]({ g, e, t }); return; }
  (SHEETS[qs.get('sheet')] || SHEETS.court).forEach((name, i) => {
    for (const x of [qg1, qg2]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; }
    qg1.fillStyle = '#050609'; qg1.fillRect(0, 0, W, H); qg2.fillStyle = '#000'; qg2.fillRect(0, 0, W, H);
    VIEWS[name]({ g: qg1, e: qg2, t });
    const x = (i % 2) * W / 2, y = Math.floor(i / 2) * H / 2;
    g.drawImage(qc1, x, y, W / 2, H / 2); e.drawImage(qc2, x, y, W / 2, H / 2);
  });
}
