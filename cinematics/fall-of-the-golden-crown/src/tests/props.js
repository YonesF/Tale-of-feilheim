// ?test=props — the lantern and the banner in two colour models
import { W, H, vgrad } from '../cel.js';
import { PAL } from '../pal.js';
import { lantern, banner } from '../kit/props.js';
import { q12 } from '../story.js';
export default function (g, e, t) {
  vgrad(g, 0, 0, W / 2, H, [[0, '#8fc0ec'], [1, '#f3e4c4']]);
  vgrad(g, W / 2, 0, W / 2, H, [[0, '#0c1230'], [1, '#2a3258']]);
  g.save(); g.beginPath(); g.rect(0, 0, W / 2, H); g.clip();
  banner(g, 250, 120, 260, 780, { P: PAL.golden, t: q12(t), wind: .6 });
  lantern(g, e, PAL.golden, 620, 160, { s: 260, t, rot: Math.sin(t * 2) * .08 });
  lantern(g, e, PAL.golden, 820, 520, { s: 90, t });
  lantern(g, e, PAL.golden, 880, 760, { s: 44, t });
  g.restore();
  g.save(); g.beginPath(); g.rect(W / 2, 0, W / 2, H); g.clip();
  banner(g, W / 2 + 250, 120, 260, 780, { P: PAL.moon, t: q12(t), wind: .8, torn: 1, moss: true, seed: 11 });
  lantern(g, e, PAL.moon, W / 2 + 640, 160, { s: 260, t, ember: .3 });
  lantern(g, e, PAL.moon, W / 2 + 820, 560, { s: 120, t, lit: 0 });
  g.restore();
}
