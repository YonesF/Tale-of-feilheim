// T17 The Awakening (81.6–94.6): the Awakening Grounds by night, composed on the game's own first frame so the film
// can hand over to play. Move: a multiplane crane down from the moon (81.6–85.5; the clouds and the crimson crown slide
// past at their own speeds), settling on the game's framing, then a very slow push that lands exactly on it at the end
// (camera { 0, 0, 1 }). Cycles: grass and leaves in the wind on twos, falling leaves, drifting fog. Action: two
// heartbeats (a 2-frame pulse of the ember and of a faint warm light): the first in the wide, then an insert close on
// the captain in the grass by the lantern (86.83–89.58): the second beat, the gauntlet closing (3 drawings on threes),
// the breath (the back rising, 2 drawings on threes), the lantern's ember rising and its light spreading; cut back to
// the wide on the end of "awakens": the captain risen to one knee, the lantern in hand, as the game's first frame has
// him. Title: FEILHEIM / The Forgotten Oath.
import { T, seg, smooth, easeOut, clamp } from '../story.js';
import { title, subtitleLine } from '../hud.js';
import { awakening, wakingInsert, preloadAwakening } from '../kit/feilheim.js';

// the crane starts high and a little east, on the moon; the push starts as the crane settles and ends on the game's frame
export const CRANE = { t0: 81.6, hold: .3, t1: 85.5, x: 160, y: -1250, z0: .95, push0: 84.9, push1: 94.6, fx: 900, fy: 850 };
export function camAt(t) {
  const c = CRANE, k = 1 - smooth(seg(t, c.t0 + c.hold, c.t1));
  const zu = smooth(seg(t, c.push0, c.push1));
  return { x: c.x * k, y: c.y * k, z: c.z0 + (1 - c.z0) * zu, fx: c.fx, fy: c.fy };
}
// a heartbeat: frame 1 full, frame 2 half, then nothing
const beat = (t, tb) => { const f = Math.floor((t - tb) * 24 + 1e-6); return f === 0 ? 1 : f === 1 ? .5 : 0; };
// the insert: cut in on frame 2084 (86.833), once the l18 caption has left the screen (its span ends at 86.81: a cut
// the captions cannot see must not come under one), and back on frame 2150 (89.583), as "awakens" ends
export const INSERT = [2084 / 24, 2150 / 24];
// the breath (its sound at 87.55): the back and the shoulder rise, 2 drawings on threes, hold, and settle
const breathAt = t => { const f = Math.floor((t - 87.55) * 24 + 1e-6); return f < 0 ? 0 : f < 3 ? 1 : f < 12 ? 2 : f < 15 ? 1 : 0; };
preloadAwakening();

export default function awaken(S) {
  const { g, e, t } = S;
  const pulse = Math.max(beat(t, T.heart2), beat(t, T.heart3));
  const hand = t < T.handMove ? 0 : t < T.handMove + 3 / 24 ? 1 : 2;            // on threes: each drawing held 3 frames
  const rise = easeOut(seg(t, T.ember, T.ember + 1.2));
  const ember = .15 + .7 * rise;
  const warm = smooth(seg(t, T.ember + .1, T.ember + 1.7));
  if (t >= INSERT[0] && t < INSERT[1]) wakingInsert(S, { t, u: seg(t, INSERT[0], INSERT[1]), hand, ember, pulse, warm, breath: breathAt(t) });
  else awakening(S, camAt(t), { t, hand, ember, pulse, warm, cloudDx: (t - CRANE.t0) * 6, pose: t >= INSERT[1] ? 'kneel' : 'prone' });
  // the title, centred in the upper sky under the crown; the italic line beneath it
  if (t >= T.title2) {
    const out = seg(t, T.title2Out, T.title2Out + .8), k = smooth(clamp((t - T.title2) / 1.4));
    const star = Math.sin(Math.PI * seg(t, T.title2 + 1.0, T.title2 + 2.2));
    const box = title(g, e, 'FEILHEIM', { mode: 'silver', size: 150, k, out, star, y: 356 });
    const a = smooth(seg(t, T.title2 + .5, T.title2 + 1.3)) * (1 - out);
    const box2 = subtitleLine(g, e, 'The Forgotten Oath', { size: 54, y: 470, a });
    if (out < 1) S.texts.push({ id: 'title', ...box }, ...(a > 0 ? [{ id: 'subtitle', ...box2 }] : []));
  }
  // the moon finish: cool violet halation, a little less saturation, a cold tint
  return { haloTint: [.56, .54, 1.0], sat: .93, tint: [.96, .97, 1.05], shadowTint: [.06, .05, .14] };
}
