// Run with Node 24 and the pixelfx checkout pinned in skills-lock.json beside this repo.
// Plain builds consume the checked-in PNG. No pixelfx code is loaded by the game.
import { writeFileSync, copyFileSync } from 'node:fs';
import { Pixmap } from './lib/pixmap.ts';
import { encodePNG } from './lib/png.ts';
import { createFx, createFrame, composite, clearFrame } from '../../pixelfx/src/core/index.js';

const jade = ['#141026', '#193450', '#15546a', '#157e85', '#39cead', '#7bead1', '#eaffdc', '#ffffff'];
const rose = ['#231332', '#512043', '#982b55', '#ed5848', '#ff9451', '#ffd379', '#fff6bc', '#ffffff'];
// id, clip start/end (seconds), source crop and options. Leave even padding for light.
const clips = [
  ['water/water-orb', 0, 3, [18, 16, 64, 64], { palette: jade }],
  ['melee/spin-slash', 0, 0.54, [32, 30, 144, 72], { palette: rose }],
  ['holy/holy-pillar', 0.08, 2.95, [24, 0, 144, 224], { palette: jade }],
  ['water/splash', 0.18, 1.64, [8, 0, 160, 100], { palette: jade, stone: false }],
  ['water/wave-crash', 0.62, 1.65, [16, 0, 192, 104], { palette: jade }],
];
const count = 16,
  sheet = new Pixmap(96 * count, 112 * clips.length);
for (const [row, [id, start, end, [x, y, w, h], opts]] of clips.entries()) {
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
writeFileSync(new URL('../src/game/world/vesper-fx.png', import.meta.url), encodePNG(sheet));
copyFileSync(
  new URL('../../pixelfx/LICENSE', import.meta.url),
  new URL('../public/licenses/pixelfx.txt', import.meta.url),
);
