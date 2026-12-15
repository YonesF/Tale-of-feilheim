/** The night watch. All positions are local to their painted parallax sheet. */
import type { Env } from './types.ts';

type Brush = CanvasRenderingContext2D;
function mark(g: Brush, colour: string, x: number, y: number, w = 1, h = 1): void {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
}

export function drawWatch(g: Brush, env: Env, t: number, fade: number, glow: HTMLCanvasElement): void {
  const light = 1 - env.light * .52;
  // Two swallowtails beneath the bell chamber. A wave travels down each fold.
  g.globalAlpha = fade * (.55 + .35 * env.light);
  for (const x of [387, 405]) {
    mark(g, '#35202e', x - 1, 101, 8, 2);
    mark(g, '#cf8554', x - 1, 101, 8);
    for (let i = 0; i < 22; i++) {
      const wave = Math.sin(t * 3 - i * .32 + x);
      const u = x + Math.round(i * env.wind * (.09 + .07 * wave));
      const y = 102 + i;
      mark(g, '#50192c', u, y, 6);
      mark(g, wave > 0 ? '#a43134' : '#812336', u + 1, y, 3);
      mark(g, '#da8050', u + 5, y);
      if (i >= 5 && i <= 11) {
        const d = Math.floor(Math.abs(i - 8) / 2);
        mark(g, '#ffe29a', u + 1 + d, y, 4 - 2 * d);
      }
      if (i >= 19) mark(g, '#372030', u + 2 - (i - 19), y, 2 + (i - 19) * 2);
    }
  }
  // Rose of the Order, leaded panes with a candlelit heart.
  g.globalAlpha = fade;
  for (let i = -5; i <= 5; i++) {
    const d = Math.round(Math.sqrt(27 - i * i));
    mark(g, '#201929', 398 - d, 60 + i, 2 * d + 1);
    mark(g, '#b87851', 398 + d, 60 + i);
  }
  g.globalAlpha = fade * light;
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    mark(g, i % 2 ? '#ff9461' : '#ffd882', 397 + Math.round(3 * Math.cos(a)), 59 + Math.round(3 * Math.sin(a)), 2, 2);
  }
  mark(g, '#fff7c2', 397, 59, 2, 2);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = fade * light * (.57 + .08 * Math.sin(t * 2));
  g.drawImage(glow, 382, 44, 32, 32);
  // A patrol emerges from the west tower, then disappears into the gate.
  const head = (t * 4 + 49) % 132;
  for (const offset of [0, 8, 19]) {
    const pos = head - offset;
    if (pos < 0 || pos > 78) continue;
    const x = 250 + Math.floor(pos), y = 143 + Math.floor(pos * 1.5) % 2;
    const a = fade * Math.min(1, pos / 5, (78 - pos) / 6);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = a;
    mark(g, '#291d31', x, y - 2, 2, 149 - y);
    mark(g, '#532038', x - 1, y, 2, 3);
    mark(g, '#df9061', x + 1, y - 2);
    if (offset === 8) continue;
    mark(g, '#4a2633', x + 3, y - 2, 1, 5);
    mark(g, '#ff842e', x + 3, y - 4, 1, 2);
    mark(g, '#ffefac', x + 3, y - 3);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = a * light * (.72 + .12 * Math.sin(t * 13 + offset));
    g.drawImage(glow, x - 6, y - 12, 19, 19);
  }
}

export function drawHearth(g: Brush, env: Env, t: number, fade: number, glow: HTMLCanvasElement): void {
  const tick = Math.floor(t * 12);
  const pulse = .84 + .09 * Math.cos(tick * .8) + .06 * Math.sin(tick * 1.7);
  g.globalAlpha = fade;
  mark(g, '#1f1220', -7, 0, 15, 3);
  for (const x of [-6, -3, 1, 5]) {
    mark(g, '#512534', x, -1, 3, 3);
    mark(g, '#de6732', x, -1, 2);
    mark(g, '#ffae45', x + 2, 0);
  }
  for (let j = -4; j <= 4; j++) {
    const height = Math.round((10 - Math.abs(j) * 1.7) * (.87 + .31 * Math.sin(tick * .7 + j * 2)));
    for (let i = 1; i <= height; i++) {
      const x = j + Math.round(i * (.24 * env.wind + .13 * Math.sin(i * .65 - tick)));
      mark(g, i === height ? '#de4022' : i > height * .55 ? '#ff8326' : i > height * .28 ? '#ffd043' : '#fff6b2', x, -i);
    }
  }
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = fade * pulse * (1 - .38 * env.light);
  g.drawImage(glow, -23, -26, 46, 44);
  g.drawImage(glow, -23, -5, 49, 13);
  for (let j = 0; j < 9; j++) {
    const age = (t * (.42 + j * .025) + j * .39) % 1;
    g.globalAlpha = fade * (1 - age);
    mark(g, '#ffb335', Math.round(12 * age * env.wind + Math.sin(j * 9 + age * 6) * 4), -5 - Math.floor(22 * age));
  }
}
