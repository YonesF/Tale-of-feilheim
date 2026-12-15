import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hudSkies } from '../scripts/art/hud-scenes.ts';
import { hudSceneRow, HUD_SCENES } from '../src/game/data/hud-scenes.ts';
import { BIOMES } from '../src/game/world/wilds.ts';
import { AURELHEIM_REGIONS } from '../src/game/aurelheim/world.ts';
import { realmCrest, realmFrame, realmHearts, realmSky } from '../scripts/art/realm-hud.ts';

test('realm HUD art matches the CSS pixel sizes and the night sky bakes deterministically', () => {
  const crest = realmCrest(), frame = realmFrame(), sky = realmSky();
  assert.deepEqual([crest.w, crest.h, frame.w, frame.h, sky.w, sky.h], [29, 32, 23, 23, 94, 27]);
  assert.deepEqual(sky.data, realmSky().data);
  assert.equal(frame.get(11, 11), 0);
  assert.equal(frame.get(3, 1) & 255, 255);
});

test('health, lost health and ward have distinct fills with identical silhouettes', () => {
  const sheet = realmHearts();
  assert.deepEqual([sheet.w, sheet.h], [33, 10]);
  const colors = new Set<number>();
  for (let x = 0; x < 33; x += 11) {
    colors.add(sheet.get(x + 5, 4));
    for (let j = 0; j < 10; j++) for (let i = 0; i < 11; i++)
      assert.equal(sheet.get(i, j) & 255, sheet.get(x + i, j) & 255);
  }
  assert.equal(colors.size, 3);
});

test('every named location has its own deterministic panorama in the HUD sheet', () => {
  const names = new Set<string>(HUD_SCENES);
  for (const biome of BIOMES) assert.ok(names.has(biome.name), biome.name);
  for (const [, title] of AURELHEIM_REGIONS) assert.ok(names.has(title), title);
  const sheet = hudSkies();
  assert.deepEqual([sheet.w, sheet.h], [94, names.size * 27]);
  assert.deepEqual(sheet.data, hudSkies().data);
  const size = 94 * 27 * 4;
  const slices = new Set<string>();
  for (const name of names) {
    const offset = hudSceneRow(name) * size;
    slices.add(Buffer.from(sheet.data.slice(offset, offset + size)).toString('base64'));
  }
  assert.equal(slices.size, names.size);
  assert.equal(hudSceneRow('Unknown'), 0);
});
