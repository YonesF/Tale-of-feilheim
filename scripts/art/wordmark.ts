import { Pixmap, hex, mix, rng } from '../lib/pixmap.ts';

// Cut serifs, extended outer stems and chipped gold leaf. Keep the accessible name in HTML.
export function paintWordmark() {
  const p = new Pixmap(190, 44);
  const gold = hex('ffdc8e'),
    bright = hex('fff2ce'),
    bronze = hex('a95b31'),
    rand = rng(31);
  let x = 0;
  for (const ch of 'FEILIHEIM') {
    const tall = ch === 'F' || ch === 'M';
    const y = tall ? 1 : 6,
      b = tall ? 37 : 33;
    const w = ch === 'I' ? 11 : ch === 'M' ? 30 : ch === 'H' ? 24 : 20;
    function stem(u: number, tail = false) {
      p.rect(u, y, 5, b - y + 1, gold);
      for (let i = 0; i < 3; i++) {
        p.hline(u - 3 + i, u + 7 - i, y + i, gold);
        p.hline(u - 3 + i, u + 7 - i, b - i, gold);
      }
      if (tail) for (let i = 0; i < 6; i++) p.hline(u + i, u + 4, b + i, gold);
    }
    stem(x + 3, ch === 'F');
    if (ch === 'H' || ch === 'M') stem(x + w - 8, ch === 'M');
    if (ch === 'F' || ch === 'E' || ch === 'L') {
      for (let j = 0; j < 7; j++) {
        const left = j < 3 ? x + 5 : x + w - 7 + j;
        if (ch !== 'L') p.hline(left, x + w - 1, y + j, gold);
        if (ch !== 'F') p.hline(left, x + w - 1, b - j, gold);
      }
    }
    if (ch === 'E' || ch === 'H' || ch === 'F') {
      p.rect(x + 7, 18, ch === 'H' ? 10 : 9, 3, gold);
      if (ch !== 'H') for (let i = 0; i < 4; i++) p.vline(x + 15 - i, 15 + i, 23 - i, gold);
    }
    if (ch === 'M')
      for (let j = 0; j < 28; j++) {
        const dx = Math.floor(j * 0.35);
        p.hline(x + 3 + dx, x + 8 + dx, y + j, gold);
        p.hline(x + 20 - dx, x + 23 - dx, y + j, gold);
      }
    x += w + 2;
  }
  const out = new Pixmap(x - 2, p.h);
  for (let v = 0; v < p.h; v++)
    for (let u = 0; u < p.w; u++)
      if (p.get(u, v)) {
        const bevel = !p.get(u - 1, v) || !p.get(u, v - 1);
        const shadow = !p.get(u + 1, v) || !p.get(u, v + 1);
        const k = Math.min(1, Math.max(0, (v - 14) / 24 + rand() * 0.17));
        out.set(u, v + 2, hex('572638'));
        out.set(u, v, bevel ? bright : shadow ? bronze : mix(v < 18 ? bright : gold, bronze, k));
      }
  return out;
}
