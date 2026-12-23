// Run with Node 24 and the pixelfx checkout pinned in skills-lock.json beside this repo.
// Plain builds consume the checked-in PNG. No pixelfx code is loaded by the game.
import { writeFileSync, copyFileSync } from 'node:fs';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { createFx, createFrame, composite, clearFrame, fit } from '../../pixelfx/src/core/index.js';
import { Heat, cracks, flare, slash } from './lib/spell.mjs';

const jade = ['#141026', '#193450', '#15546a', '#157e85', '#39cead', '#7bead1', '#eaffdc', '#ffffff'];
const rose = ['#231332', '#512043', '#982b55', '#ed5848', '#ff9451', '#ffd379', '#fff6bc', '#ffffff'];
// id, clip start/end (seconds), source crop and options. Leave even padding for light.
const clips = [
  ['water/water-orb', 0, 3, [18, 16, 64, 64], { palette: jade }],
  null, // the sweep and the pillar are painted below
  null,
  ['water/splash', 0.18, 1.64, [8, 0, 160, 100], { palette: jade, stone: false }],
  ['water/wave-crash', 0.62, 1.65, [16, 0, 192, 104], { palette: jade }],
];
const count = 16,
  sheet = new Pixmap(96 * count, 112 * clips.length);
for (const [row, clip] of clips.entries()) {
  if (!clip) continue;
  const [id, start, end, [x, y, w, h], opts] = clip;
  const mod = await import('../../pixelfx/src/fx/' + id + '.js');
  const { size, origin } = mod.meta;
  const frame = createFrame(...size),
    data = new Uint8ClampedArray(size[0] * size[1] * 4);
  const effect = createFx(mod, { ...opts, x: origin[0], y: origin[1], light: 0.32 });
  let last = 0;
  for (let i = 0; i < count; i++) {
    const time = start + ((end - start) * i) / (mod.meta.loop ? count : count - 1);
    effect.update(time - last);
    last = time;
    effect.draw(clearFrame(frame));
    composite(frame, data);
    // Keep the most opaque sample in each 2x2 group so one-pixel tracery survives.
    for (let v = 0; v < h; v += 2)
      for (let u = 0; u < w; u += 2) {
        let k = 4 * ((v + y) * size[0] + u + x);
        const a = k;
        for (const d of [1, size[0], size[0] + 1]) if (data[a + d * 4 + 3] > data[k + 3]) k = a + d * 4;
        if (data[k + 3] < 26) continue;
        const dest = 4 * ((112 * row + v / 2) * sheet.w + i * 96 + u / 2);
        for (let j = 0; j < 4; j++) sheet.data[dest + j] = data[k + j];
      }
  }
}
const { sin, cos, PI, min, max, abs } = Math;
const out = (v) => 1 - (1 - max(0, min(1, v))) ** 3;
/** Sixteen frames painted straight at the size of the cell, round (36, y). */
function own(row, y, ramp, paint) {
  const C = fit(ramp, 6);
  for (let i = 0; i < count; i++) {
    const frame = createFrame(96, 112), cell = new Pixmap(96, 112);
    createFx({ meta: { name: 'own', size: [96, 112], origin: [36, y], duration: 1, fps: 30, loop: false }, draw: (p) => paint(p, i, C) }, { x: 36, y, light: 0.32 }).draw(frame);
    composite(frame, cell.data);
    for (let v = 0; v < 112; v++) for (let u = 72; u < 96; u++) cell.put(u, v, 0);
    sheet.blit(cell, i * 96, row * 112);
  }
}
// The singer's sleeve, thrown right round. Two frames gathering, four of the turn, then it hangs and tears.
own(1, 18, ['#1c0c1a', '#5a1d3c', '#b8344a', '#ff7a4c', '#ffd284', '#fffbe6'], (p, f, C) => {
  if (f < 3) { for (const d of [0, PI]) slash(p, 0, 0, 27 - f * 4, d - f * 0.9 - 1.4, d - f * 0.9, 1.2 + f * 0.6, C, 1, 0.36, 4 + f); return; }
  const a1 = -0.6 + 2 * PI * out((f - 2) / 5), k = f < 8 ? 1 : max(0, 1 - (f - 7) / 9), a0 = f < 8 ? max(-0.6, a1 - 5.4) : a1 - 5.4 * k;
  for (const far of [1, 0]) for (const [r, w, seed] of [[27, 5.4, 3], [19, 2.4, 9]]) for (let s = 0; s < 4; s++) {
    // Quarter by quarter, so the far side can go behind and stay darker.
    const b0 = max(a0, s * PI / 2 - 0.6), b1 = min(a1, (s + 1) * PI / 2 - 0.6), mid = sin((b0 + b1) / 2) < 0; if (b1 - b0 < 0.12 || mid !== !!far) continue;
    slash(p, 0, 0, r, b0, b1 + 0.1, w * (0.3 + 0.7 * k) * (mid ? 0.66 : 1), mid ? C.slice(0, 5) : C, k, 0.36, seed + s);
  }
  if (f > 3 && f < 13) for (let i = 0; i < 12; i++) { const g = i * 0.55 + f * 0.3, r = 28 + (f - 4) * (0.6 + (i % 3) * 0.3); p.dot(cos(g) * r, sin(g) * r * 0.4 - (f - 4) * 0.6, C[3 + (i % 3)], k); }
});
// The note she holds: drowned light from the floor to the vault. The cell is drawn half as wide and half again as tall.
own(2, 101, ['#071520', '#10404e', '#1c8482', '#4fdcba', '#baffe6', '#fbfff4'], (p, f, C) => {
  const warn = f < 3, k = warn ? 0 : f < 11 ? min(1, (f - 2) / 1.5) : max(0, 1 - (f - 10) / 5.5), h = new Heat();
  cracks(p, 0, 0, 34, min(1, (f + 1) / 4), C, { seed: 4, arms: 8, sy: 0.08, hot: warn ? 0.5 : k });
  if (warn) { for (let i = 0; i < 5; i++) p.line((i - 2) * 11, 0, (i - 2) * 11, -4 - f * 5 - (i % 2) * 5, C[3]); p.line(0, 0, 0, -100, C[2], 0.3 + f * 0.2); return; }
  const w = 26 * (0.3 + 0.7 * k);
  h.limb([[0, 2, w], [sin(f) * 1.5, -30, w * 0.86], [-sin(f) * 1.5, -66, w * 0.9], [0, -104, w]]);
  for (let i = -3; i <= 3; i++) h.lick(i * 8, 2, (20 - abs(i) * 3) * k, 6, i * 5, f + i);
  h.draw(p, C, { grain: 0.55, rise: f * 9, eat: (1 - k) * 0.6, gain: 1.25, size: 7, seed: 11, bright: 1.7 });
  // Three throats in it, one above another, all holding the same note.
  if (k > 0.4) for (const [i, y] of [-24, -52, -80].entries()) { const s = sin(f * 0.9 + i) * 3; p.poly([[s - 9, y - 4], [s - 3, y - 5.4], [s - 4, y - 2.6]], C[0]); p.poly([[s + 9, y - 4], [s + 3, y - 5.4], [s + 4, y - 2.6]], C[0]); p.ellipse(s, y + 2.4, 4, 2.6 + sin(f + i) * 0.6, C[0]); }
  for (let i = 0; i < 10; i++) { const v = (i * 0.37 + f * 0.09) % 1; p.rect(-32 + ((i * 29) % 64), -v * 98, 2, 1, C[4 + (i & 1)], k); }
  if (f < 5) flare(p, 0, -3, 24, 1, C, 6);
});
writeFileSync(new URL('../src/game/world/vesper-fx.png', import.meta.url), encodePNG(sheet));
copyFileSync(
  new URL('../../pixelfx/LICENSE', import.meta.url),
  new URL('../public/licenses/pixelfx.txt', import.meta.url),
);
