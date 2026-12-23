/**
 * Aurelheim's repainted sprites (T-049, D-040): redrawn frame by frame in T-172, with coloured outlines instead of black,
 * sky-blue cloth instead of burgundy, and crimson kept for the king's corruption.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pixmap, type Color } from '../scripts/lib/pixmap.ts';
import { A } from '../scripts/art/aurelheim-palette.ts';
import { CLOTH, CRIM, GOLD, STEEL, outlineOf, selout } from '../scripts/art/aurelheim-paint.ts';
import { aldricFrames, archerFrames, aurelheimFx, championFrames, sentinelFrames, swordsmanFrames } from '../scripts/art/aurelheim-actors.ts';
import { aurelheimProps, aurelheimTiles, portalFrames } from '../scripts/art/aurelheim-world.ts';
import { AURELHEIM_ART, AURELHEIM_FRAMES } from '../src/generated/aurelheim-atlas.ts';

const actors = { rsword: swordsmanFrames(), rsent: sentinelFrames(), rarch: archerFrames(), rchamp: championFrames(), aldric: aldricFrames() };
const fx = aurelheimFx();
const props = aurelheimProps();
const tiles = aurelheimTiles();

/** Every sprite the Aurelheim atlas packs, named the way build-art names it. */
function allSprites(): Map<string, Pixmap> {
  const out = new Map<string, Pixmap>();
  for (const [name, img] of Object.entries(tiles)) out.set(name, img);
  for (const [name, frs] of Object.entries(props)) frs.forEach((f, i) => out.set(`${name}.${i}`, f));
  for (const [who, anims] of Object.entries(actors))
    for (const [anim, frs] of Object.entries(anims)) frs.forEach((f, i) => out.set(`${who}.${anim}.${i}`, f));
  for (const [name, frs] of Object.entries(fx)) frs.forEach((f, i) => out.set(`${name}.${i}`, f));
  return out;
}

const rgb = (c: Color) => c >>> 8;
function pixels(img: Pixmap): Color[] {
  const out: Color[] = [];
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.get(x, y) & 255) out.push(img.get(x, y));
  return out;
}
const has = (img: Pixmap, set: readonly Color[]) => {
  const want = new Set(set.map(rgb));
  return pixels(img).some((c) => want.has(rgb(c)));
};
const CRIMSON = [A.crim0, A.crim1, A.crim2, A.crim3, A.crim4, A.crim5];
const BURGUNDY = [A.burg0, A.burg1, A.burg2, A.burg3, A.burg4];

test('the atlas holds every painted frame, in the size it was painted, on one 512 × 1683 sheet', () => {
  const sprites = allSprites();
  assert.deepEqual([...sprites.keys()].sort(), Object.keys(AURELHEIM_FRAMES).sort());
  for (const [name, img] of sprites) {
    const [, , w, h] = AURELHEIM_FRAMES[name];
    assert.deepEqual([img.w, img.h], [w, h], name);
  }
  assert.equal(sprites.size, 232);
  assert.deepEqual([AURELHEIM_ART.atlas.w, AURELHEIM_ART.atlas.h], [512, 1683]);
  // The frame counts the foes' animations play.
  const counts = Object.fromEntries(Object.entries(actors).map(([who, a]) => [who, Object.values(a).map((f) => f.length).join('')]));
  assert.deepEqual(counts, { rsword: '481121111113', rsent: '4811211111113', rarch: '4421113', rchamp: '481111111111113', aldric: '44812111111111111' });
});

test('selout edges each part in its own ramp’s darkest shade, never in black', () => {
  const img = new Pixmap(9, 5);
  img.rect(1, 1, 3, 3, STEEL[3]);
  img.rect(5, 1, 3, 3, GOLD[4]);
  selout(img);
  assert.equal(img.get(0, 2), outlineOf(STEEL[3]));
  assert.equal(img.get(8, 2), outlineOf(GOLD[4]));
  assert.notEqual(rgb(outlineOf(STEEL[3])), rgb(outlineOf(GOLD[4])));
  for (const c of [outlineOf(STEEL[3]), outlineOf(GOLD[4]), outlineOf(CLOTH[2])]) assert.notEqual(rgb(c), rgb(A.ink));
  // Between two parts the darker outline wins, so a seam never lightens.
  assert.equal(img.get(4, 2), outlineOf(STEEL[3]));
});

test('no Aurelheim character, effect, prop or portal frame uses the old black outline', () => {
  const ink = [A.ink, A.inkSoft];
  for (const [name, img] of allSprites()) if (!/^au\.(grass|earth|cobble|marble|wall|bridge|water|ledge|gate|plate|tuft)/.test(name)) assert.ok(!has(img, ink), name);
  portalFrames().forEach((img, i) => assert.ok(!has(img, ink), `portal ${i}`));
});

test('each character’s silhouette is edged in several colours, not one', () => {
  for (const [who, anims] of Object.entries(actors))
    for (const [anim, frs] of Object.entries(anims))
      frs.forEach((img, i) => {
        const edge = new Set<number>();
        for (let y = 0; y < img.h; y++)
          for (let x = 0; x < img.w; x++) {
            if (!(img.get(x, y) & 255)) continue;
            const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !(img.get(x + dx, y + dy) & 255));
            if (open) edge.add(rgb(img.get(x, y)));
          }
        assert.ok(edge.size >= 3, `${who}.${anim}.${i}: ${edge.size} edge colours`);
      });
});

test('the Order wears sky blue, and burgundy is gone from every Aurelheim sprite', () => {
  for (const who of ['rsword', 'rsent', 'rarch', 'rchamp', 'aldric'] as const) assert.ok(has(actors[who].idle[0], CLOTH), who);
  for (const name of ['au.banner.0', 'au.stall.0', 'au.throne.0', 'au.portrait.0', 'au.house-1.0', 'au.barricade-0']) assert.ok(has(allSprites().get(name)!, CLOTH), name);
  for (const [name, img] of allSprites()) assert.ok(!has(img, BURGUNDY), name);
});

test('crimson marks only the corruption', () => {
  // Aldric's eyes burn in every frame; the corrupted effects carry it and the radiant ones never do.
  for (const [anim, frs] of Object.entries(actors.aldric)) frs.forEach((img, i) => assert.ok(has(img, CRIM), `aldric.${anim}.${i}`));
  for (const name of ['fx.cslash', 'fx.cbeam', 'fx.corb', 'glow.crimson']) assert.ok(fx[name].every((img) => has(img, CRIMSON)), name);
  for (const name of ['fx.arrow', 'fx.gslash', 'fx.beam', 'fx.orb', 'glow.sun']) assert.ok(fx[name].every((img) => !has(img, CRIMSON)), name);
  // Among the props, only the king's clues: his decree's seal, his portrait's eyes, the note's mark, the statue's flower.
  const crimsonProps = Object.entries(props).filter(([, frs]) => frs.some((img) => has(img, CRIMSON))).map(([name]) => name).sort();
  assert.deepEqual(crimsonProps, ['au.decree', 'au.note', 'au.portrait', 'au.statue-broken']);
  for (const [name, img] of Object.entries(tiles)) assert.ok(!has(img, CRIMSON), name);
});
