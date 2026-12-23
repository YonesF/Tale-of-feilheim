/**
 * Node tests (T-099) for the East Road's backdrop (src/game/world/road-backdrop.ts): the painter is pure and deterministic,
 * never repeats along the road, gives every biome its own colours, cross-fades where biomes meet, and the browser
 * side caches its tiles with a bounded LRU and a per-frame build budget.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_Y,
  CACHE_MAX,
  CITADEL,
  LAYERS,
  TILE_H,
  TILE_W,
  backdropTint,
  biomeMix,
  citadelScaleIndex,
  clearRoadBackdrop,
  colForLayerX,
  drawRoadBackdrop,
  layerXForCol,
  paintCitadel,
  paintRoadSky,
  paintTile,
  paletteFor,
} from '../src/game/world/road-backdrop.ts';

const STARTS: [string, number][] = [['r', 0], ['f', 400], ['s', 820], ['m', 1280], ['b', 2040], ['c', 2800], ['t', 3560], ['h', 4320], ['d', 5120], ['g', 5760], ['n', 6400], ['a', 7040], ['e', 7680]];
const LAND = Array.from({ length: 8320 }, (_, c) => {
  let b = 'r';
  for (const [k, s] of STARTS) if (c >= s) b = k;
  return b;
}).join('');
const biomeAt = (c: number) => LAND[Math.max(0, Math.min(LAND.length - 1, Math.floor(c)))];
const tileAtCol = (layer: number, col: number) => Math.floor((layerXForCol(col, LAYERS[layer], 384, 16) - 192) / TILE_W);

function differs(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2] || a[i + 3] !== b[i + 3]) n++;
  return n / (a.length / 4);
}

test('a single crescent stays aligned as the eight old skies dissolve into each other', () => {
  for (const width of [320, 560]) {
    const skies = STARTS.slice(0, 8).map(([id]) => paintRoadSky(id, width));
    assert.deepEqual(skies[0], paintRoadSky('r', width));
    const edge = (121 * width + Math.round(width * 0.55) - 16) * 4;
    for (const sky of skies) {
      assert.deepEqual([...sky.slice(edge, edge + 4)], [255, 242, 194, 255]);
      assert.ok(sky[edge + 16 * 4] < 200);
    }
    assert.equal(new Set(skies.map((s) => s.slice(135 * width * 4, 135 * width * 4 + 3).join())).size, 8);
  }
});

test('past the Crown the moon keeps its place but not its colour, and over the Last Dark it is gone', () => {
  const width = 384;
  const lit = (121 * width + Math.round(width * 0.55) - 16) * 4;
  const at = (id: string, o: number) => [...paintRoadSky(id, width).slice(o, o + 3)];
  const colours = ['h', 'd', 'g', 'n', 'a'].map((id) => at(id, lit));
  assert.equal(new Set(colours.map(String)).size, 5);
  for (const c of colours) assert.ok(Math.max(...c) > 230, 'still a moon');
  assert.deepEqual(at('e', lit), [2, 1, 4], 'a black disc where it hung');
  assert.deepEqual(at('e', lit + 16 * 4), [2, 1, 4]);
});

test('a tile is the same bytes every time', () => {
  for (let L = 0; L < LAYERS.length; L++) {
    const i = tileAtCol(L, 2420);
    const a = paintTile(L, i, biomeAt);
    const b = paintTile(L, i, biomeAt);
    assert.equal(a.length, TILE_W * TILE_H * 4);
    assert.deepEqual(a, b);
  }
});

test('the land is drawn: the tile is solid under the ground line and partly sky above', () => {
  for (let L = 0; L < LAYERS.length; L++) {
    const t = paintTile(L, tileAtCol(L, 600), biomeAt);
    for (let x = 0; x < TILE_W; x += 17) assert.equal(t[((BASE_Y + 4) * TILE_W + x) * 4 + 3], 255, `layer ${L} x ${x}`);
    let sky = 0;
    for (let x = 0; x < TILE_W; x++) if (t[x * 4 + 3] === 0) sky++;
    assert.ok(sky > TILE_W / 2, `layer ${L} leaves the top row mostly to the sky`);
  }
});

test('the road never repeats: far-apart tiles of one biome differ', () => {
  for (let L = 0; L < LAYERS.length; L++) {
    for (const [b, s] of STARTS) {
      const end = STARTS[STARTS.indexOf(STARTS.find(([k]) => k === b) as [string, number]) + 1]?.[1] ?? 8320;
      const a = paintTile(L, tileAtCol(L, s + 60), biomeAt);
      const z = paintTile(L, tileAtCol(L, end - 60), biomeAt);
      if (tileAtCol(L, s + 60) === tileAtCol(L, end - 60)) continue;
      assert.ok(differs(a, z) > 0.02, `layer ${L} biome ${b}: ${differs(a, z)}`);
    }
    const near = paintTile(L, 3, biomeAt);
    const far = paintTile(L, 3 + 40, biomeAt);
    assert.ok(differs(near, far) > 0.02, `layer ${L} far along`);
  }
});

test('every biome has its own colours and a tint where wanted', () => {
  const bases = new Set<number>();
  for (const [b] of STARTS) for (let L = 0; L < 4; L++) bases.add(paletteFor(b, L).base);
  assert.equal(bases.size, STARTS.length * 4);
  assert.equal(backdropTint('r'), null);
  assert.match(backdropTint('s') ?? '', /^rgba\(/);
  assert.match(backdropTint('c') ?? '', /^rgba\(/);
  assert.equal(backdropTint('?'), null);
  // Far layers stand lighter than near ones against the night.
  for (const [b] of STARTS) {
    const lum = (c: number) => ((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255);
    assert.ok(lum(paletteFor(b, 0).base) > lum(paletteFor(b, 3).base), b);
  }
});

test('biomes cross-fade where they meet', () => {
  assert.deepEqual(biomeMix(200, biomeAt), { a: 'r', b: 'r', t: 0 });
  const m = biomeMix(400, biomeAt);
  assert.equal(m.a, 'r');
  assert.equal(m.b, 'f');
  assert.ok(m.t > 0.4 && m.t < 0.6);
  assert.ok(biomeMix(390, biomeAt).t < biomeMix(410, biomeAt).t);
  // Unknown letters fall back to the Reach.
  assert.equal(biomeMix(5, () => 'z').a, 'r');
});

test('layer and column projections invert each other', () => {
  for (const f of LAYERS) for (const col of [0, 777, 4321]) assert.ok(Math.abs(colForLayerX(layerXForCol(col, f, 384, 16), f, 384, 16) - (col + 0.5)) < 1e-6);
});

test('the citadel grows nearer along the Hollow Crown', () => {
  assert.equal(citadelScaleIndex(CITADEL.start - 1), -1);
  let last = -1;
  for (let c = CITADEL.start; c <= 5119; c += 40) {
    const k = citadelScaleIndex(c);
    assert.ok(k >= last);
    last = k;
  }
  assert.equal(last, 4);
  const small = paintCitadel(0.34);
  const big = paintCitadel(0.92);
  assert.ok(big.w > small.w * 2 && big.h > small.h * 2);
  assert.deepEqual(paintCitadel(0.6).data, paintCitadel(0.6).data);
});

test('drawing: a few tiles per frame, an LRU of CACHE_MAX, then only drawImage', () => {
  let made = 0;
  let draws = 0;
  let skies = 0;
  const fakeCtx = {
    createImageData: (w: number, h: number) => {
      if (w === 384) skies++;
      return { data: new Uint8ClampedArray(w * h * 4) };
    },
    putImageData: () => {},
  };
  const g = globalThis as unknown as { document?: unknown };
  const had = g.document;
  g.document = {
    createElement: () => {
      made++;
      return { width: 0, height: 0, getContext: () => fakeCtx };
    },
  };
  const ctx = {
    drawImage: () => draws++,
    fillRect: () => {},
    fillStyle: '',
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
  try {
    clearRoadBackdrop();
    const frame = (camX: number) => drawRoadBackdrop(ctx, { camX, groundY: 150, viewW: 384, viewH: 216, time: 1, biomeAt, tile: 16, reduced: true });
    frame(0);
    assert.ok(made <= 3, 'at most three tiles built in one frame');
    // The neighbours come a slice to a frame, so it takes a second or two before all of them stand ready.
    for (let i = 0; i < 120; i++) frame(0);
    const settled = made;
    draws = 0;
    frame(0);
    assert.equal(made, settled, 'a still camera builds nothing');
    assert.ok(draws >= 4 && draws <= 12, `draws ${draws}`);
    // Walking into the next land, its sky stands ready before the first of it shows: none is painted whole on the border.
    clearRoadBackdrop();
    const border = STARTS[1][1];
    const mid = (x: number) => (x + 192) / 16;
    let x = (border - 45) * 16;
    for (; biomeMix(mid(x), biomeAt).t === 0; x += 2.4) frame(x);
    const ready = skies;
    for (; mid(x) < border + 1; x += 2.4) frame(x);
    assert.equal(skies, ready, 'the next sky was painted ahead');
    // A long walk keeps the cache bounded and keeps painting new ground.
    for (let far = 0; far < 5000 * 16; far += 400) frame(far);
    assert.ok(made > settled + 20);
  } finally {
    clearRoadBackdrop();
    g.document = had;
  }
  assert.ok(CACHE_MAX >= 16);
});
