/**
 * Aurelheim's repainted backdrops (T-050, D-041): the same layers in the same sizes with the peaks where they were,
 * layers that wrap without a seam, a smooth snow line, one landmark on the far cliff (the Sun Cathedral, not a second
 * palace), the sun in view, sky-blue cloth on the palace and no near-black pixels.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Color, Pixmap } from '../scripts/lib/pixmap.ts';
import { A } from '../scripts/art/aurelheim-palette.ts';
import { CLOTH } from '../scripts/art/aurelheim-paint.ts';
import { AU_H, AU_SUN, AU_W, paintAurelheimFar, paintAurelheimMid, paintAurelheimPalace, paintAurelheimSky } from '../scripts/art/aurelheim-scenes.ts';
import { AURELHEIM_ART } from '../src/generated/aurelheim-atlas.ts';

const sky = paintAurelheimSky();
const far = paintAurelheimFar();
const mid = paintAurelheimMid();
const palace = paintAurelheimPalace();

const lum = (c: Color) => ((c >>> 24) & 255) * 0.3 + ((c >>> 16) & 255) * 0.59 + ((c >>> 8) & 255) * 0.11;
const top = (img: Pixmap, x: number) => {
  for (let y = 0; y < img.h; y++) if (img.get(x, y) & 255) return y;
  return img.h;
};
const columnDiff = (img: Pixmap, a: number, b: number) => {
  let k = 0;
  for (let y = 0; y < img.h; y++) if (img.get(a, y) !== img.get(b, y)) k++;
  return k;
};

/** The six snow peaks: summit x, summit y, half-width (unmoved by T-050). */
const PEAKS = [[75, 108, 120], [215, 86, 138], [350, 104, 128], [485, 118, 118], [855, 96, 130], [940, 114, 110]] as const;

test('the backdrops keep their sizes, and the peaks keep their summits', () => {
  for (const img of [sky, far, mid]) assert.deepEqual([img.w, img.h], [AU_W, AU_H]);
  assert.deepEqual([AU_W, AU_H], [960, 270]);
  assert.deepEqual([palace.w, palace.h], [480, 224]);
  const art = AURELHEIM_ART as unknown as Record<string, { w: number; h: number }>;
  for (const [key, img] of [['sky', sky], ['far', far], ['mid', mid], ['palace', palace]] as const)
    assert.deepEqual([art[key].w, art[key].h], [img.w, img.h], `${key} in the generated atlas data`);
  for (const [px, py] of PEAKS) assert.ok(Math.abs(top(far, px) - py) <= 2, `the peak at x ${px} tops out at row ${top(far, px)}, not ${py}`);
});

test('the wide layers wrap without a seam', () => {
  for (const [name, img] of [['far', far], ['mid', mid]] as const)
    assert.ok(Math.abs(top(img, AU_W - 1) - top(img, 0)) <= 3, `${name}: the skyline steps from row ${top(img, AU_W - 1)} to ${top(img, 0)} at the seam`);
  for (const [name, img] of [['sky', sky], ['far', far], ['mid', mid]] as const) {
    // Column pairs a step away from the edge, so a stripe painted on the edge column cannot raise its own yardstick.
    const local = Math.max(columnDiff(img, AU_W - 4, AU_W - 3), columnDiff(img, AU_W - 3, AU_W - 2), columnDiff(img, 1, 2), columnDiff(img, 2, 3));
    const seam = columnDiff(img, AU_W - 1, 0);
    assert.ok(seam <= local * 1.5 + 8, `${name}: ${seam} rows change across the seam, against ${local} beside it`);
  }
});

test('the snow ends in a smooth line, not in teeth', () => {
  let all = 0;
  for (const [px, , hw] of PEAKS) {
    const bottoms: number[] = [];
    for (let x = px + 2; x < px + hw * 0.6; x++) {
      let y = top(far, x);
      while (y < far.h && lum(far.get(x, y)) >= 205) y++;
      bottoms.push(y);
    }
    let jumps = 0;
    for (let i = 1; i < bottoms.length; i++) if (Math.abs(bottoms[i] - bottoms[i - 1]) > 4) jumps++;
    if (px === 215) assert.ok(jumps <= 3, `the tallest peak's snow line jumps ${jumps} times`);
    all += jumps;
  }
  assert.ok(all <= 28, `the snow lines jump ${all} times across the six peaks`);
});

test('the far cliff carries one landmark, the Sun Cathedral, not a second palace', () => {
  let x0 = Infinity;
  let x1 = -Infinity;
  for (let y = 0; y < 170; y++)
    for (let x = 0; x < far.w; x++) {
      const c = far.get(x, y);
      if (!(c & 255) || (c >>> 24) - ((c >>> 8) & 255) <= 60) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
    }
  assert.ok(x1 - x0 <= 90, `gilded building spans x ${x0}..${x1}, wider than one cathedral`);
  assert.ok(Math.abs((x0 + x1) / 2 - 676) <= 10, `the landmark is centred on x ${(x0 + x1) / 2}, not on the cliff at 676`);
});

test('the sun is in view from the first screen', () => {
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let y = 0; y < sky.h; y++)
    for (let x = 0; x < sky.w; x++)
      if (sky.get(x, y) >>> 8 === A.sun4 >>> 8) {
        sx += x;
        sy += y;
        n++;
      }
  assert.ok(n > 60, 'the sun has a white-gold core');
  assert.deepEqual([Math.round(sx / n), Math.round(sy / n)], [AU_SUN.x, AU_SUN.y]);
  // The sky is drawn 28 rows above the screen's top and scrolls at 0.03 of the camera: x 0..427 is the first screen.
  assert.ok(AU_SUN.x >= 40 && AU_SUN.x + 14 <= 427, `the sun at x ${AU_SUN.x} is off the first screen`);
  assert.ok(AU_SUN.y - 28 >= 16 && AU_SUN.y <= 110, `the sun at row ${AU_SUN.y} is off the top or behind the peaks`);
});

test('the palace wears sky blue, and burgundy is gone from every backdrop', () => {
  const burgundy = new Set([A.burg0, A.burg1, A.burg2, A.burg3, A.burg4].map((c) => c >>> 8));
  const cloth = new Set(CLOTH.map((c) => c >>> 8));
  let blue = 0;
  for (const [name, img] of [['sky', sky], ['far', far], ['mid', mid], ['palace', palace]] as const)
    for (let y = 0; y < img.h; y++)
      for (let x = 0; x < img.w; x++) {
        const c = img.get(x, y);
        if (!(c & 255)) continue;
        assert.ok(!burgundy.has(c >>> 8), `${name} has burgundy at ${x},${y}`);
        if (img === palace && cloth.has(c >>> 8)) blue++;
      }
  assert.ok(blue > 400, `only ${blue} sky-blue pixels on the palace's banners, pennants, glass and carpet`);
});

test('no backdrop pixel is near-black', () => {
  for (const [name, img] of [['sky', sky], ['far', far], ['mid', mid], ['palace', palace]] as const)
    for (let y = 0; y < img.h; y++)
      for (let x = 0; x < img.w; x++) {
        const c = img.get(x, y);
        if (c & 255) assert.ok(lum(c) >= 40, `${name} is near-black at ${x},${y}`);
      }
});
