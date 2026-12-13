// ?test=feilheim — model sheet for the Awakening Grounds (T17) and the waking captain.
// t < 1: a 2×2 sheet of panels 1–4. t in 1..6: one panel at full size —
//   1 the final framing (the game's first frame): the captain kneeling, the lantern in hand, the Old Wanderer in the mist (also veiled in the prone wide),
//   2 the same without the figure, 3 the prone figure close (the helm, the three gauntlet drawings, the crow beneath),
//   4 the crane's start (the moon), 5 the insert (the captain close by the lantern; t 5..6 runs it from its start).
import { W, H, canvas, vgrad, airbrush } from '../cel.js';
import { PAL } from '../pal.js';
import { awakening, wakingInsert, wanderer, crow, LANTERN, FIG } from '../kit/feilheim.js';
import { lantern } from '../kit/props.js';
import { CRANE, INSERT } from '../shots/awaken.js';

const T0 = 88.9;   // a moment after the ember has risen
function panel(n, S) {
  const t = S.t;
  if (n === 1) awakening(S, { x: 0, y: 0, z: 1 }, { t, pose: 'kneel', ember: .85, warm: 1, cloudDx: 40 });
  else if (n === 5) { const u = S.u ?? .6; wakingInsert(S, { t: INSERT[0] + u * (INSERT[1] - INSERT[0]), u, hand: u < .15 ? 0 : 2, ember: .15 + .6 * u, warm: u * .9, breath: 0 }); }
  else if (n === 2) awakening(S, { x: 0, y: 0, z: 1 }, { t, figure: false, cloudDx: 40 });
  else if (n === 4) awakening(S, { x: CRANE.x, y: CRANE.y, z: CRANE.z0, fx: CRANE.fx, fy: CRANE.fy }, { t, cloudDx: 0 });
  else {
    const { g, e } = S;
    vgrad(g, 0, 0, W, H, [[0, '#141a3a'], [.62, '#3a3c66'], [.64, '#3a1428'], [1, '#14060e']]);
    airbrush(g, 1500, 200, 700, 500, '#5a6ab4', .3, 1);
    g.save(); g.fillStyle = '#c8d2f4'; g.font = 'italic 400 30px "IM Fell English"';
    g.fillText('The captain, waking · look-neutral (WAKE: dull iron, slate cloak, no crest) · lit by the moon (rim, upper right) and the lantern (warm, east)', 60, 56);
    g.fillText('gauntlet: 0 open · 1 curling · 2 closed on grass (on threes)', 60, 820);
    g.fillText('the crow (a 6-drawing ruffle on twos)', 1340, 820); g.restore();
    const s = 3.7, ox = 960 - 50 * s, oy = 640;
    wanderer(g, ox, oy, { s, hand: 0, warm: .7 });
    lantern(g, e, PAL.moon, ox + (LANTERN.x - FIG.x) * s, oy + (LANTERN.y - FIG.y) * s, { s: LANTERN.s * s, rot: LANTERN.rot, t, ember: .55 });
    for (let d = 0; d < 3; d++) {
      g.save(); g.beginPath(); g.rect(60 + d * 400, 850, 380, 210); g.clip();
      g.fillStyle = '#1a1030'; g.fillRect(60 + d * 400, 850, 380, 210);
      wanderer(g, 60 + d * 400 + 190 - 142 * 7, 1028, { s: 7, hand: d, warm: .7 });
      g.restore();
    }
    for (let k = 0; k < 3; k++) crow(g, 1330 + k * 190, 990, { s: 3, k: k * 2 });
  }
}

const [pc, pg] = canvas(W, H), [qc, qg] = canvas(W, H);
export default function (g, e, t) {
  const n = Math.floor(t);
  if (n >= 1 && n <= 5) { panel(n, { g, e, t: T0 + (t - n), u: t - n, texts: [] }); return; }
  for (let i = 0; i < 4; i++) {
    for (const x of [pg, qg]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; }
    pg.fillStyle = '#050609'; pg.fillRect(0, 0, W, H); qg.fillStyle = '#000'; qg.fillRect(0, 0, W, H);
    panel(i + 1, { g: pg, e: qg, t: T0, texts: [] });
    const x = (i % 2) * W / 2, y = Math.floor(i / 2) * H / 2;
    g.drawImage(pc, x, y, W / 2, H / 2); e.drawImage(qc, x, y, W / 2, H / 2);
  }
}
