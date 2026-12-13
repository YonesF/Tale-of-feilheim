// T02 dawn (1.6–8.6): a slit of light opens on the sunrise horizon, then the multiplane crane comes down from the high
// clouds past the mountains to the white city on its hill and settles on the locked panorama (T16 returns to it).
import { W, H, rgba } from '../cel.js';
import { clamp, seg, ease, easeOut, smooth } from '../story.js';
import { panorama, PANO, craneDy, preloadStage } from '../kit/aurelheim.js';

// the golden panorama's plates and sprites, built at load (the shot's first frame does not pay for them)
preloadStage('golden', [0], { clouds: true, near: true });

const SLIT = [1.6, 2.4];      // the slit opens
const CRANE = [1.9, 8.3];     // the crane runs, then holds
// crane progress: a sine ease in and out (camera on ones)
export const craneAt = t => (1 - Math.cos(Math.PI * seg(t, ...CRANE))) / 2;
// the sun rises a little through the shot (world y offset, 0 at the end)
const sunLift = t => 70 * (1 - easeOut(seg(t, 1.6, 7.4)));

export default function dawn(S) {
  const { t, g, e } = S, c = craneAt(t);
  panorama(S, {
    c, t, sky: 0, sun: [PANO.sun[0], PANO.sun[1] + sunLift(t)], rays: smooth(seg(t, 2.2, 4.6)),
    clouds: { golden: 1 }, land: { golden: 1 }, ground: { golden: 1 }, city: [['golden:0', 1]], pennants: true,
    // the flock travels on ones (its wing drawings step on twos inside drawFlock)
    glints: seg(t, 3.4, 5), nearClouds: 1, birds: t > 3.9 ? t - 3.9 : null, flock: { n: 9, y0: 330, x0: 2060, v: 320, s: 1.3 },
    // the blossoming boughs frame the corners from the cut and drift up as the crane comes down (the nearest plane
    // moves with the camera, never against it), locking with the panorama at the end
    branches: { slide: 1, dy: 120 * (1 - c) },
  });
  // the slit: a hard-edged band centred on the sunrise horizon opens from a line to the full frame
  if (t < SLIT[1]) {
    const k = seg(t, ...SLIT), half = 1 + 789 * ease(k), yc = 470 + craneDy('mtn', c);
    const top = Math.max(0, yc - half), bot = Math.min(H, yc + half);
    g.fillStyle = '#050609'; g.fillRect(0, 0, W, top); g.fillRect(0, bot, W, H - bot);
    e.fillStyle = '#000'; e.fillRect(0, 0, W, top); e.fillRect(0, bot, W, H - bot);
    const ga = Math.pow(1 - k, 1.4);
    for (const y of [top, bot]) {
      const gr = e.createLinearGradient(0, y - 14, 0, y + 14);
      gr.addColorStop(0, rgba('#ffc870', 0)); gr.addColorStop(.5, rgba('#ffe0a0', .9 * ga)); gr.addColorStop(1, rgba('#ffc870', 0));
      e.fillStyle = gr; e.fillRect(0, y - 14, W, 28);
      g.fillStyle = rgba('#fff0c8', .85 * ga); g.fillRect(0, y - 1, W, 2);
    }
  }
  return { haloTint: [1, .6, .25], bloom: .85 };
}
