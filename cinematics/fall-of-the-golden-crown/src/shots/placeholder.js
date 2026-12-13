// A labelled card for a tableau not drawn yet, so the whole film renders end to end from the first day.
import { W, H, vgrad } from '../cel.js';
export function placeholder(code, title, desc) {
  return S => {
    const { g, u } = S;
    vgrad(g, 0, 0, W, H, [[0, '#1b1830'], [1, '#3a2a40']]);
    g.save(); g.fillStyle = '#f4ead2'; g.textAlign = 'center';
    g.font = '400 84px "IM Fell English"'; g.fillText(`${code} · ${title}`, W / 2, H * .38 + Math.sin(u * 3) * 4);
    g.font = 'italic 400 38px "IM Fell English"'; g.globalAlpha = .75;
    const words = desc.split(' '); let line = '', y = H * .5;
    for (const w of words) { if (g.measureText(line + w).width > 1400) { g.fillText(line, W / 2, y); y += 50; line = ''; } line += w + ' '; }
    g.fillText(line, W / 2, y); g.restore();
    return {};
  };
}
