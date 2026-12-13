// ?test=aurelheim — the kingdom's model sheet: the golden panorama, the palace gate, the palace at night, the
// Feilheim end state (four quarters). &view=pano|gate|night|feil|crane|ages shows one of them full size
// (&c=0..1 sets the crane for view=crane; &a=72.6..81.6 the moment of T16's time-lapse for view=ages).
import { canvas, W, H } from '../cel.js';
import { panorama, PANO, drawGate, drawFollowed } from '../kit/aurelheim.js';
import ages from '../shots/ages.js';

const qs = new URLSearchParams(location.search);
const [qc1, qg1] = canvas(W, H), [qc2, qg2] = canvas(W, H);

function pano(S, c = 1) {
  panorama(S, { c, t: S.t, sky: 0, sun: PANO.sun, clouds: { golden: 1 }, land: { golden: 1 }, ground: { golden: 1 }, city: [['golden:0', 1]],
    pennants: true, glints: 1, branches: { slide: 1 }, nearClouds: 1 });
}
// T16 at an absolute moment of its span (the tableau itself, so the sheet shows exactly what the film shows)
const agesAt = (S, ta) => ages({ ...S, t: ta, lt: ta - 72.6, u: (ta - 72.6) / 9, t0: 72.6, t1: 81.6, name: 'ages', texts: [] });
const VIEWS = {
  pano: S => pano(S, 1),
  crane: S => pano(S, parseFloat(qs.get('c') ?? '0')),
  gate: S => drawGate(S, { t: S.t, push: 0, wind: .5 }),
  night: S => drawFollowed(S, { t: S.t, push: 0 }),
  feil: S => agesAt(S, 81.4),
  ages: S => agesAt(S, parseFloat(qs.get('a') ?? '76.2')),
};
export default function (g, e, t) {
  const v = qs.get('view');
  if (v && VIEWS[v]) { VIEWS[v]({ g, e, t }); return; }
  ['pano', 'gate', 'night', 'feil'].forEach((name, i) => {
    for (const x of [qg1, qg2]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; }
    qg1.fillStyle = '#050609'; qg1.fillRect(0, 0, W, H); qg2.fillStyle = '#000'; qg2.fillRect(0, 0, W, H);
    VIEWS[name]({ g: qg1, e: qg2, t });
    const x = (i % 2) * W / 2, y = Math.floor(i / 2) * H / 2;
    g.drawImage(qc1, x, y, W / 2, H / 2); e.drawImage(qc2, x, y, W / 2, H / 2);
  });
}
