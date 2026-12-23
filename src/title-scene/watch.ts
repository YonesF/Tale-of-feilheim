/** The wanderer's camp: the fire, and the ribbons tied to the swords of the Order's dead. */
import type { Env } from './types.ts';

type Brush = CanvasRenderingContext2D;
function mark(g: Brush, colour: string, x: number, y: number, w = 1, h = 1): void {
  g.fillStyle = colour;
  g.fillRect(x, y, w, h);
}

/** A faded red ribbon on each grave sword (feet at `swords`), streaming with the wind. */
export function drawPennants(g: Brush, env: Env, t: number, fade: number, swords: readonly { x: number; y: number }[]): void {
  g.globalAlpha = fade * (0.6 + 0.4 * env.light);
  swords.forEach((s, k) => {
    const top = s.y - [17, 13, 15][k]!, dir = env.wind < -0.05 ? -1 : 1, blow = Math.min(1, Math.abs(env.wind) + 0.25);
    for (let i = 0; i < 9 - k; i++) {
      const wave = Math.sin(t * (3.2 + blow * 2) - i * 0.8 + k * 2) * (i / 9) * 1.8;
      const x = Math.round(s.x + 2 + dir * i * (0.45 + 0.55 * blow)), y = Math.round(top + i * (1 - blow) * 0.9 + wave);
      mark(g, wave > 0.3 ? '#b23a37' : '#7c2130', x, y, 1, i > 6 ? 1 : 2);
    }
  });
  g.globalAlpha = 1;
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
