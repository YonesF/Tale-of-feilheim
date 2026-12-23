/** What hangs in the realms' air (T-170): shafts of light and low mist, in even bands, laid over the scene by adding. */
import { bayer, hex, Pixmap, type Color } from '../../lib/pixmap.ts';
import { grainOf, ramp } from './carve.ts';

export const BEAM = { w: 132, h: 176 } as const;
export const MIST = { w: 512, h: 56 } as const;
/** Moonlight, ember glass, and the gold of a hall's lamps. */
const LIGHTS = ramp('9db4e6 e8783a e8c284');

const band = (a: number, x: number, y: number, step = 4): number => Math.floor(a / step + 0.25 + bayer(x, y) * 0.5) * step;

/** The shafts side by side, then two layers of mist under them. */
export function airSheet(): Pixmap {
  const out = new Pixmap(Math.max(MIST.w, BEAM.w * LIGHTS.length), BEAM.h + MIST.h * 2);
  const n = grainOf(31);
  LIGHTS.forEach((c: Color, k) => {
    for (let y = 0; y < BEAM.h; y++)
      for (let x = 0; x < BEAM.w; x++) {
        const v = y / BEAM.h;
        // Falls to the right, and spreads a little; two bars of shadow where the mullions stand.
        const u = (x - 30 - v * 52) / (24 + v * 16);
        if (Math.abs(u) >= 1) continue;
        const side = Math.min(1, (1 - Math.abs(u)) * 3.2);
        const bars = 1 - 0.5 * Math.max(0, 1 - Math.abs(Math.abs(u) - 0.36) * 9);
        const fade = Math.min(1, v * 7) * (1 - v) ** 0.8;
        const dust = 0.72 + n(x / 13, y / 26) * 0.5;
        const a = band(62 * side * bars * fade * dust, x, y);
        if (a > 0) out.put(k * BEAM.w + x, y, ((c & 0xffffff00) | a) >>> 0);
      }
  });
  for (let layer = 0; layer < 2; layer++) {
    const c = hex(layer ? '8a90ac' : '767c98');
    for (let y = 0; y < MIST.h; y++)
      for (let x = 0; x < MIST.w; x++) {
        const at = (X: number) => n(X / 70 + layer * 40, y / 15) * 0.6 + n(X / 27 + 9, y / 6 + layer * 9) * 0.4;
        const w = x / MIST.w;
        const q = at(x) * (1 - w) + at(x - MIST.w) * w;
        const v = y / MIST.h;
        const body = Math.sin(Math.PI * Math.min(1, v * 0.66)) ** 1.8 * (v > 0.76 ? (1 - v) / 0.24 : 1);
        const a = band(Math.max(0, q - 0.47) * 330 * body, x, y, 5);
        if (a > 0) out.put(x, BEAM.h + layer * MIST.h + y, ((c & 0xffffff00) | Math.min(96, a)) >>> 0);
      }
  }
  return out;
}
