/**
 * The title's backdrop (T-090, T-167): one dusk of the living title scene, painted once from the same maps, for when
 * that scene cannot run. The scene itself is in src/title-scene/.
 */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { bayer, hex, mix, Pixmap } from '../lib/pixmap.ts';
import { envAt } from '../../src/title-scene/clock.ts';
import { buildPalette, lightAt, recolor } from '../../src/title-scene/land-light.ts';
import { guardianSheet, withGuardian } from '../../src/title-scene/land-load.ts';
import { paintLand } from '../../src/title-scene/land-paint.ts';
import { HELM } from '../../src/title-scene/types.ts';

export function paintTitle(): Pixmap {
  const W = 640, H = 360, gx = 457, p = new Pixmap(W, H);
  const sky = ['160d24', '2c1535', '5a1c42', '97303c', 'd2633a', 'e08a55'].map((c) => hex(c)), sun = ['d8552e', 'f07c34', 'ffa648', 'ffc868'].map((c) => hex(c));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = Math.min(4.99, (y / 250) * 5), i = Math.floor(v), t = Math.floor((v - i) * 8 + bayer(x, y)) / 8;
    let c = mix(sky[i]!, sky[i + 1]!, t);
    const d = Math.hypot(x - gx - HELM.x, y - HELM.y);
    if (d < 59) c = sun[Math.max(0, Math.min(3, Math.floor((1 - (y - HELM.y + 59) / 118) * 4 + bayer(x, y) - 0.4)))]!;
    else c = mix(c, hex('ff9a50'), Math.floor(Math.max(0, 1 - (d - 59) / 120) ** 2 * 6 + bayer(x, y)) / 14);
    p.put(x, y, c);
  }
  const env = envAt(0), L = lightAt(env);
  const land = withGuardian(paintLand(), guardianSheet(inflateSync(Buffer.from(readFileSync(new URL('../../src/title-scene/guardian.txt', import.meta.url), 'utf8'), 'base64'))));
  for (const s of land.sheets) {
    const buf = new Uint32Array(s.w * s.h);
    recolor(s, buildPalette(s, L), buf);
    const ox = s.x0 + (s.name === 'cliff' ? 393 : s.name === 'edge' ? W : gx), oy = s.y0 + (s.name === 'cliff' ? H - 40 : 0);
    for (let y = Math.max(0, -oy); y < s.h && y + oy < H; y++) for (let x = Math.max(0, -ox); x < s.w && x + ox < W; x++) {
      const i = y * s.w + x, c = buf[i]!;
      if (!(c >>> 24)) continue;
      const e = Math.floor((s.emb[i]! / 255) * 9 + bayer(x, y)) / 9;
      const k = (v: number, a: number) => Math.min(255, Math.round(v + e * a));
      p.put(x + ox, y + oy, ((k(c & 255, 200) << 24) | (k((c >> 8) & 255, 88) << 16) | (k((c >> 16) & 255, 30) << 8) | 255) >>> 0);
    }
  }
  return p;
}
