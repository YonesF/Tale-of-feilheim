/**
 * The verge of the East Road (T-171): the ground that lies between the road and the far country, carved for every land
 * by scripts/art/scenery/lands.ts. It passes at a little over half the road's pace, nearer than the painted distance and
 * farther than anything one can touch, and its earth goes on down to the foot of the view. Where two lands meet, one
 * gives way to the other along the ground, as one walks, rather than all at once.
 */
import { SCENERY } from '../../generated/scenery.ts';
import { biomeMix, paletteFor } from './road-backdrop.ts';

const SHEETS = SCENERY.lands as unknown as ReadonlyArray<{ at: Readonly<Record<string, readonly number[]>> }>;
const PACE = 0.58;
/** How far down each picture its ground lies, and how far above the road's horizon that is set. */
const GROUND = 76;
const RISE = 13;
const STRIP = 16;
const EMBER = new Set(['f', 'c', 'e']);

export interface VergeView { camX: number; groundY: number; viewW: number; viewH: number; time: number; tile: number; biomeAt: (col: number) => string; reduced: boolean }

const foot = new Map<string, string>();
const footOf = (b: string): string => { let c = foot.get(b); if (!c) foot.set(b, c = `#${paletteFor(b, 3).dark.toString(16).padStart(6, '0')}`); return c; };

export function drawVerge(g: CanvasRenderingContext2D, sheets: readonly HTMLImageElement[], o: VergeView): void {
  const top = Math.round(o.groundY) - GROUND - RISE;
  if (top >= o.viewH) return;
  const off = Math.round(o.camX * PACE);
  /** Part of one land's verge, from screen column x for w pixels. */
  const lay = (land: string, x: number, w: number, alpha: number): void => {
    const i = SHEETS.findIndex((s) => `verge.${land}` in s.at);
    if (i < 0 || alpha <= 0) return;
    const [sx, sy, W, H] = SHEETS[i].at[`verge.${land}`];
    g.globalAlpha = alpha;
    if (top + H < o.viewH) { g.fillStyle = footOf(land); g.fillRect(x, top + H, w, o.viewH - top - H); }
    for (let k = 0; k < w;) {
      const from = (((off + x + k) % W) + W) % W, n = Math.min(W - from, w - k);
      g.drawImage(sheets[i], sx + from, sy, n, H, x + k, top, n, H);
      k += n;
    }
    // What still burns in the ground breathes: the same picture laid over itself, a little, in light.
    if (!o.reduced && EMBER.has(land)) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = alpha * (0.1 + Math.sin(o.time * 1.3) * 0.08);
      for (let k = 0; k < w;) { const from = (((off + x + k) % W) + W) % W, n = Math.min(W - from, w - k); g.drawImage(sheets[i], sx + from, sy + 10, n, GROUND + 6, x + k, top + 10, n, GROUND + 6); k += n; }
      g.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = 1;
  };
  // Which land lies at each strip of the view: its own column is nearer the middle than the road's, as it is farther off.
  const mixAt = (x: number) => biomeMix((o.camX + o.viewW / 2 + (x + STRIP / 2 - o.viewW / 2) / PACE) / o.tile, o.biomeAt);
  const first = mixAt(0), last = mixAt(o.viewW - STRIP);
  if (first.t === 0 && last.t === 0 && first.a === last.a) { lay(first.a, 0, o.viewW, 1); return; }
  let start = 0;
  let run = '';
  for (let x = 0; x < o.viewW; x += STRIP) {
    const m = mixAt(x), land = m.t === 0 ? m.a : m.t === 1 ? m.b : '';
    if (run && land !== run) lay(run, start, x - start, 1);
    if (land !== run) { run = land; start = x; }
    if (land) continue;
    // Both stand whole in the middle; each has gone where the other's country begins.
    if (m.t < 0.5) { lay(m.a, x, STRIP, 1); lay(m.b, x, STRIP, m.t * 2); } else { lay(m.b, x, STRIP, 1); lay(m.a, x, STRIP, (1 - m.t) * 2); }
  }
  if (run) lay(run, start, o.viewW - start, 1);
}
