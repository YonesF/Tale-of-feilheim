/** A foreground bough in the top right corner. Cache each season at native resolution. */
import { SEASONS, type Env, type Frame, type SeasonId } from './types.ts';
import { h01 } from './land-util.ts';

const leaves = {
  autumn: ['#21101b', '#481826', '#893020', '#cf5d24', '#ffac48'],
  winter: ['#141325', '#252238', '#474163', '#938bab', '#d4d8e7'],
  spring: ['#261628', '#51203a', '#9a4056', '#e57b85', '#ffc6ac'],
  summer: ['#0d1421', '#142a30', '#255047', '#57804c', '#afbf60'],
};
const painted: Partial<Record<SeasonId, HTMLCanvasElement>> = {};

function paint(season: SeasonId): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 148;
  c.height = 60;
  const g = c.getContext('2d')!;
  const pal = leaves[season], frost = season === 'winter';

  function spray(x: number, y: number, r: number): void {
    for (let i = 0; i < r * 6; i++) {
      const a = h01(x, y, i) * 6.28;
      const d = Math.sqrt(h01(y, i, x)) * r;
      const u = x + Math.round(Math.cos(a) * d), v = y + Math.round(Math.sin(a) * d * .65);
      const tone = Math.max(0, Math.floor(2.8 * (v - y) / r + h01(x, i) * 2));
      g.fillStyle = pal[tone];
      g.fillRect(u, v, 3, 2);
      g.fillRect(u + 1, v + 2, 1, 1);
      if (tone === 3) {
        g.fillStyle = pal[4];
        g.fillRect(u + 2, v + 1, 1, 1);
      }
    }
  }
  function limb(points: number[][]): void {
    for (let n = 1; n < points.length; n++) {
      const [x, y, w] = points[n - 1], [end, bottom, thin] = points[n];
      for (let u = x; u < end; u++) {
        const t = (u - x) / (end - x);
        const v = Math.round(y + (bottom - y) * t), h = Math.round(w + (thin - w) * t);
        g.fillStyle = '#100c18';
        g.fillRect(u, v - h, 1, h + 1);
        g.fillStyle = h01(u, y) > .7 ? '#593041' : '#301a28';
        g.fillRect(u, v, 1, 1);
        if (frost) {
          g.fillStyle = pal[3];
          g.fillRect(u, v - h - 1, 1, h01(u, v) > .3 ? 2 : 1);
        }
      }
      if (!frost) spray(end, bottom - thin, thin + 4);
    }
  }
  if (!frost) for (let i = 0; i < 11; i++) spray(i * 12, 3, 18 - i);
  limb([[0, 46, 21], [17, 29, 12], [39, 24, 8], [52, 15, 7], [89, 7, 5], [102, -2, 3]]);
  limb([[0, 27, 12], [11, 12, 6], [27, 1, 4], [29, -2, 3]]);
  limb([[8, 35, 5], [27, 36, 3], [35, 42, 2], [52, 39, 1]]);
  limb([[23, 32, 3], [43, 32, 1], [54, 26, 1]]);
  limb([[60, 13, 4], [74, 21, 3], [91, 22, 2], [100, 28, 1]]);
  limb([[83, 21, 2], [98, 15, 1], [112, 16, 1]]);
  limb([[84, 6, 3], [109, 9, 2], [120, 5, 1], [135, 7, 1]]);
  return c;
}

let shown = '';
export function drawBough(f: Frame, env: Env): void {
  if (f.tall) { f.planes.hide('bough'); shown = ''; return; }
  // Painted again only when the season or the light has moved enough to see.
  const key = [f.planes.version, ...SEASONS.map((id) => Math.round(env.weights[id] * (.78 + env.light * .22) * 100))].join();
  if (key === shown) return;
  shown = key;
  const g = f.planes.open('bough', f.viewR - 148, f.viewT, f.viewR, f.viewT + 60, 0);
  if (!g) return;
  g.save();
  g.translate(f.viewR, f.viewT);
  g.scale(-1, 1);
  for (const id of SEASONS) {
    if (!env.weights[id]) continue;
    g.globalAlpha = env.weights[id] * (.78 + env.light * .22);
    g.drawImage(painted[id] ??= paint(id), 0, 0);
  }
  g.restore();
}
