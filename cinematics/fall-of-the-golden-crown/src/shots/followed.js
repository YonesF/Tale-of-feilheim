// T14 followed (65.6–68.6): the palace on its hill at night under a crimson-violet sky; its lit windows go out one by
// one (stepped, never faded) from T.windowsOut, the last high in the Sun Tower, which goes out with the frame at
// T.black2. Locked, a slow push toward the Sun Tower.
// Silence: no particles.
import { T, seg } from '../story.js';
import { drawFollowed, nightPalacePlate, nightWindows } from '../kit/aurelheim.js';

// built at load (the plate paints the city twice), so the shot's first frame does not pay for it
nightPalacePlate(); nightWindows(T.windowsOut, T.black2);

export default function followed(S) {
  const { t } = S;
  // the last light (high in the Sun Tower) goes out on the black frame
  drawFollowed(S, { t, push: seg(t, 65.6, 68.6), t0: T.windowsOut, t1: T.black2 });
  return { fade: t >= T.black2 ? 1 : 0, tint: [.95, .92, 1.04], sat: 1 };
}
