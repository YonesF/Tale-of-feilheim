// T03 gate (8.6–11.6): the palace gate in the morning, a slow multiplane push past a great blossoming tree at the left
// edge (the nearest plane, out of focus, sliding out fastest); the banners ripple, petals drift right with the wind
// (the pennants stream right), the sun flares; AURELHEIM glows in (T.title1) and holds to the cut.
import { H } from '../cel.js';
import { T, seg, easeOut } from '../story.js';
import { particles } from '../fx.js';
import { title } from '../hud.js';
import { drawGate } from '../kit/aurelheim.js';

export default function gate(S) {
  const { t, g, e } = S, u = seg(t, 8.6, 11.6);
  // the mid-air petals go behind the near tree (drawGate's mid hook)
  drawGate(S, { t, push: (1 - Math.cos(Math.PI * u)) / 2 * .6 + u * .4, wind: .5,
    mid: (g2, e2) => particles(g2, e2, 'petal', { n: 26, seed: 31, t: t - 8.6, vx: 64, vy: 46, size: [6, 13], col: '#ffd6e2', col2: '#ef9cb6', a: .95, sway: 26, spin: 1.1 }) });
  // the title on clear sky above the skyline; it holds to the cut (a fading gold title goes grey, R1-15), and its box is
  // reported for the reading checks
  const k = easeOut(seg(t, T.title1, T.title1 + 1.2)), star = Math.sin(seg(t, T.title1 + 1.0, T.title1 + 1.7) * Math.PI);
  if (t >= T.title1) S.texts.push({ id: 'title', ...title(g, e, 'AURELHEIM', { mode: 'gold', size: 124, y: H * .16, k, star }) });
  // a golden morning grade: warm halation, a warm tint (the gate sits between the golden dawn and the warm court)
  return { haloTint: [1, .62, .3], tint: [1.04, 1, .93], bloom: .5 };
}
