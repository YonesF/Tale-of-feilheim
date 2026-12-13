// ?test=knights2 — the two dedicated close-ups of kit/knight.js: the raised sword from a low angle (T12) and the gilded
// blade against the blaze (T13 a). t picks the page: 0–1 the draw and the raise, 1–2 the parry and an impact frame,
// 2–3 the gilded blade, 3–4 both at a glance (half frames).
import { W, H, vgrad, airbrush, canvas } from '../cel.js';
import { PAL, CRIMSON, AMBER } from '../pal.js';
import { captainSwordLowAngle, gildedBlade } from '../kit/knight.js';
import { q12 } from '../story.js';

function nightSky(g) {   // a stand-in for the court plate: crimson-violet sky, torch haze low down
  vgrad(g, 0, 0, W, H, [[0, '#120a26'], [.55, '#3a1438'], [1, '#6a2234']]);
  airbrush(g, W * .78, H * .9, 700, 260, '#ff7a3a', .22);
}
function blazeSky(g) {   // a stand-in for the blaze plate: white-gold at the top, warm toward the bottom
  vgrad(g, 0, 0, W, H, [[0, '#fff6dc'], [.35, '#ffd58a'], [.75, '#c4703a'], [1, '#5a2418']]);
  airbrush(g, W * .5, 0, 900, 420, '#ffffff', .8);
}

export default function (g, e, t) {
  const page = Math.floor(t), f = t - page;
  const P = PAL.torch;
  if (page === 0) {   // the draw (3 drawings over the first half), then the raise
    nightSky(g);
    const k = Math.min(1, f * 2), raise = f < .5 ? 0 : Math.min(1, (f - .5) * 3);
    captainSwordLowAngle(g, e, P, { k, raise: q12(raise * 2) / 2, t, cape: q12(t) * 1.4, push: f });
    return;
  }
  if (page === 1) {   // the held pose into the parry; an impact frame at f ≥ .8
    nightSky(g);
    const parry = Math.min(1, Math.max(0, (f - .3) * 3));
    captainSwordLowAngle(g, e, P, { k: 1, raise: 1, parry, t, cape: q12(t) * 1.4, push: 1, impact: f >= .8 ? 1 : 0, shake: f >= .8 ? [14, -9] : [0, 0] });
    return;
  }
  if (page === 2) {   // the gilded blade, the glint running up
    blazeSky(g);
    g.save(); g.translate(W * .5, H * .62 + 120 * (1 - f)); g.scale(1.05, 1.05);
    gildedBlade(g, e, PAL.golden, { k: f, blaze: .7, t });
    g.restore();
    return;
  }
  // page 3: both at half size, side by side
  const [C, G] = canvas(W, H);
  nightSky(G);
  captainSwordLowAngle(G, e ? null : null, P, { k: 1, raise: 1, t, cape: q12(t) * 1.4 });
  g.drawImage(C, 0, 0, W, H, 0, H * .25, W / 2, H / 2);
  g.save(); g.beginPath(); g.rect(W / 2, 0, W / 2, H); g.clip();
  vgrad(g, W / 2, 0, W / 2, H, [[0, '#fff6dc'], [.35, '#ffd58a'], [.75, '#c4703a'], [1, '#5a2418']]);
  g.translate(W * .75, H * .62); g.scale(.55, .55);
  gildedBlade(g, e, PAL.golden, { k: .4, blaze: .7, t });
  g.restore();
}
