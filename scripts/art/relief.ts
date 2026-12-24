/**
 * Carved things (T-167): a small sculptor for the title's stone, bronze and gold. A shape is a height for every
 * pixel and a material; its slopes catch a cool light from the upper left and a warm one from the right, where the
 * sun stands in the scene, and every shade is a step of the material's own ramp.
 */
import { bayer, hex, Pixmap, type Color } from '../lib/pixmap.ts';

/** Ramps from the deepest shade to the glint. The warm light adds its own hue on the last steps of stone. */
const ramp = (s: string): Color[] => s.split(' ').map((c) => hex(c));
export const RAMPS = {
  stone: ramp('0b0912 14111e 1e1a2b 2a253a 393249 4d435b 685a70 8f7c88'),
  dark: ramp('07060c 0c0a14 12101c 1a1626 241f32 312940 43384f 5a4b60'),
  bronze: ramp('1a0c12 33171a 552a20 7e4427 a96632 d18f45 f0c06c ffeab0'),
  gold: ramp('3a1420 6a2a24 9c4a2a c8742f e8a344 fbcb6b ffe9a6 fffbe6'),
  crimson: ramp('1c0610 32091a 4d0f22 6e182a 932630 b83a36 da5a3e ff9156'),
  steel: ramp('1c1a2c 34324a 55546e 7c7c94 a5a5b6 c9c8d0 e8e6e4 ffffff'),
  bone: ramp('1c1218 3a2a2e 66503f 93795a bda37c dcc9a2 f1e6c8 fffbea'),
  moss: ramp('0b120f 141f16 20301c 334624 4b602c 6a7c38 8f9a4c bcbf74'),
  ember: ramp('5a1012 8f1f14 c63c18 ee6620 ff9434 ffbf55 ffe28e fffbdc'),
} as const;
export type Ramp = keyof typeof RAMPS;

export interface Relief { w: number; h: number; z: Float32Array; mat: (Ramp | null)[]; tint: Float32Array; glow: Float32Array }

export function relief(w: number, h: number): Relief {
  return { w, h, z: new Float32Array(w * h), mat: new Array<Ramp | null>(w * h).fill(null), tint: new Float32Array(w * h), glow: new Float32Array(w * h) };
}

/** Sets a pixel: its material, height, and how much lighter (+) or darker (-) than its slope alone. */
export function lay(r: Relief, x: number, y: number, mat: Ramp | null, z: number, tint = 0): void {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= r.w || y >= r.h) return;
  const i = y * r.w + x;
  r.mat[i] = mat; r.z[i] = z; r.tint[i] = tint;
}

/** Lights the relief. `warm` is the strength of the sun from the right; `ember` pixels shine by themselves. */
export function light(r: Relief, o: { warm?: number; base?: number; gain?: number; dither?: number } = {}): Pixmap {
  const p = new Pixmap(r.w, r.h), { warm = 0.5, base = 0.4, gain = 1, dither = 0.5 } = o;
  const at = (x: number, y: number, z: number): number => {
    if (x < 0 || y < 0 || x >= r.w || y >= r.h || !r.mat[y * r.w + x]) return z - 1.2;
    return r.z[y * r.w + x]!;
  };
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const i = y * r.w + x, m = r.mat[i];
    if (!m) continue;
    const z = r.z[i]!, ramp = RAMPS[m];
    const gx = (at(x + 1, y, z) - at(x - 1, y, z)) * 0.5, gy = (at(x, y + 1, z) - at(x, y - 1, z)) * 0.5;
    const n = 1 / Math.hypot(gx, gy, 1), nx = -gx * n, ny = -gy * n;
    let v = m === 'ember' ? r.tint[i]! : base + gain * (0.52 * (-nx * 0.5 - ny * 0.86) + warm * 0.34 * Math.max(0, nx * 0.95 - ny * 0.2)) + r.tint[i]!;
    v = v * (ramp.length - 1) + (bayer(x, y) - 0.5) * dither;
    let c = ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(v)))]!;
    // Firelight spilled on it, from `glow`: warm, in steps.
    const g = Math.floor(Math.min(1, r.glow[i]!) * 6 + bayer(x, y) * 0.9) / 6;
    if (g > 0) {
      const add = (k: number, a: number) => Math.min(255, ((c >>> k) & 255) * (1 + g * (k === 24 ? 0.6 : k === 16 ? 0.1 : -0.55)) + g * a);
      c = ((add(24, 150) << 24) | (add(16, 62) << 16) | (add(8, 12) << 8) | 255) >>> 0;
    }
    p.put(x, y, c);
  }
  return p;
}
