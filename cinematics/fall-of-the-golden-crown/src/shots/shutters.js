// T08 shutters (33.6–38.6): the street at dusk under the new crimson-trimmed banners, the low sun at the street's end and
// long shadows; no one in it (they hide). One move: a slow lateral drift to the left (the camera on ones; true parallax
// from the near doors to the wall at the end). Cycles: banners on twos, the candle's flame on twos, dust in the light.
// Action: three shutters close at T.shutters[0..2], far → near, each the one lit window on its storey (open → half, held
// three frames → closed on the beat); the last is the candle's house, so the candle below it goes out next, at T.candle (a smaller flame for three frames, then dark and a thin wisp of smoke). Narration l07 at 33.8.
import { W, H, canvas } from '../cel.js';
import { T, seg } from '../story.js';
import { particles } from '../fx.js';
import { drawStreet } from '../kit/street.js';

const T0 = 33.6, T1 = 38.6, X0 = 1.38, X1 = .62;
// the drift: a steady glide with a gentle ease in and out
export const camX = t => { const u = seg(t, T0, T1); return X0 + (X1 - X0) * (u * .8 + .2 * (1 - Math.cos(Math.PI * u)) / 2); };
// a shutter's drawing at t: 0 open, 1 half (the three frames before the slam, on threes), 2 closed from the slam's frame
// (tc is the slam the mixer plays, so the closed drawing lands with the sound, not three frames after it)
const shutAt = (t, tc) => t < tc - 3 / 24 ? 0 : t < tc ? 1 : 2;

export default function shutters(S) {
  const { t, g, e } = S;
  const shut = T.shutters.map(tc => shutAt(t, tc));
  const dt = t - T.candle, candle = dt < 0 ? 1 : dt < 3 / 24 ? .45 : 0, since = Math.max(0, dt - 3 / 24);
  drawStreet(S, { t, x: camX(t), shut, candle, since });
  particles(g, e, 'dust', { n: 46, seed: 18, t, vx: -6, vy: -2, box: [380, 240, 1500, 880], size: [2, 5], col: '#ffe0b0', a: .5, glow: true, sway: 12 });
  // the dusk finish: warm halation, violet shadows
  return { haloTint: [1, .5, .32], tint: [1.0, .97, .95], shadowTint: [.14, .07, .18], sat: 1.02, bloom: .62 };
}

// build the street's plates and warm every sprite at load (the first frame cost ~450 ms): the tableau drawn once off
// screen at its first frame and with the shutters closed and the candle out
{ const [, wg] = canvas(W, H), [, we] = canvas(W, H);
  for (const t of [T0, T.candle + .3]) shutters({ t, lt: t - T0, u: (t - T0) / (T1 - T0), t0: T0, t1: T1, g: wg, e: we, name: 'shutters', texts: [] }); }
