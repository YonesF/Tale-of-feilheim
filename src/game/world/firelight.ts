/**
 * Light that falls on things (T-171). A lamp used to thin the dark and hang a haze in the air; the stone beside it never
 * took its colour. Here each light brightens what it reaches by the colour it has, the way a flame does: pale stone
 * answers most, a black joint hardly at all, so carving stands out under a torch. One canvas blend and one picture a light.
 */
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** How much of its own brightness a thing gains at the heart of the light, by channel (0.5 doubles it). */
export const TONE = {
  fire: [0.66, 0.42, 0.14],
  ember: [0.62, 0.26, 0.08],
  moon: [0.2, 0.34, 0.5],
  soul: [0.44, 0.3, 0.62],
  drowned: [0.14, 0.5, 0.42],
  gold: [0.62, 0.52, 0.26],
  blood: [0.6, 0.16, 0.18],
  frost: [0.3, 0.52, 0.6],
} as const;
export type Tone = keyof typeof TONE;
const STEPS = 12;

export class Firelight {
  private discs = new Map<string, HTMLCanvasElement>();

  private disc(tone: Tone, radius: number): HTMLCanvasElement {
    const r = Math.max(8, Math.round(radius / 8) * 8);
    const key = tone + r;
    const kept = this.discs.get(key);
    if (kept) return kept;
    const c = document.createElement('canvas');
    c.width = c.height = r * 2;
    const g = c.getContext('2d')!;
    const img = g.createImageData(r * 2, r * 2);
    const t = TONE[tone];
    for (let y = 0; y < r * 2; y++)
      for (let x = 0; x < r * 2; x++) {
        // A little wider than tall, as light lies along a wall, and in steps that break up where they meet.
        const d = Math.hypot((x + 0.5 - r) * 0.96, (y + 0.5 - r) * 1.04) / r;
        const o = (y * r * 2 + x) * 4;
        img.data[o + 3] = 255;
        if (d >= 1) continue;
        const v = (1 - d) ** 1.7;
        const level = Math.floor(v * STEPS + ((BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16) * 0.8) / STEPS;
        for (let i = 0; i < 3; i++) img.data[o + i] = Math.round(Math.min(1, level) * t[i] * 255);
      }
    g.putImageData(img, 0, 0);
    this.discs.set(key, c);
    return c;
  }

  /** Readies the context; every `fall` until `end` is a light. */
  begin(g: CanvasRenderingContext2D): void {
    g.save();
    g.globalCompositeOperation = 'color-dodge';
  }

  fall(g: CanvasRenderingContext2D, tone: Tone, x: number, y: number, radius: number, strength: number): void {
    if (strength <= 0.02 || x < -radius || x > g.canvas.width + radius) return;
    const d = this.disc(tone, radius);
    g.globalAlpha = Math.min(1, strength);
    g.drawImage(d, Math.round(x - d.width / 2), Math.round(y - d.height / 2));
  }

  end(g: CanvasRenderingContext2D): void {
    g.restore();
  }
}

/** A flame's own unrest: slow breath and quick flutter, never in step with its neighbour's. `t` 0 holds it still. */
export const flutter = (t: number, seed: number): number =>
  t ? Math.sin(t * 2.3 + seed * 7.1) * 0.05 + Math.sin(t * 9.1 + seed * 3.7) * 0.05 + Math.sin(t * 17.3 + seed) * 0.03 : 0;

const SHADE = ['rgba(5, 5, 11, 0.2)', 'rgba(5, 5, 11, 0.26)', 'rgba(5, 5, 11, 0.3)'];
/** The soft dark under something that stands: `half` wide each way, thinner and paler the higher it hangs over the floor. */
export function footShadow(g: CanvasRenderingContext2D, x: number, floor: number, half: number, over = 0): void {
  const k = 1 - Math.min(1, over / 72);
  if (k <= 0.05) return;
  const w = Math.max(2, Math.round(half * (0.55 + 0.45 * k)));
  g.globalAlpha = k;
  const X = Math.round(x);
  const Y = Math.round(floor);
  g.fillStyle = SHADE[0];
  g.fillRect(X - w, Y, w * 2, 2);
  g.fillStyle = SHADE[1];
  g.fillRect(X - w + 2, Y - 1, w * 2 - 4, 3);
  g.fillStyle = SHADE[2];
  g.fillRect(X - Math.round(w * 0.6), Y, Math.round(w * 1.2), 1);
  g.globalAlpha = 1;
}
