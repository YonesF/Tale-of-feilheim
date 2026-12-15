/**
 * The wanderer's classes and looks (T-044, D-036): the option data, the saved look, which layers a look stacks and
 * how it is recoloured, and the layer sheet against the atlas's own hero frames.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodePNG } from '../scripts/lib/png-decode.ts';
import {
  CAPES,
  CLASS_LEANS,
  cleanLook,
  DEFAULT_LOOK,
  drawsAsAtlas,
  FACES,
  HAIR_COLOURS,
  HAIR_STYLES,
  HERO_CLASSES,
  SKIN_TONES,
  type HeroLook,
} from '../src/game/data/looks.ts';
import { isRecoloured, lookLayers, lookRecolour } from '../src/game/systems/look.ts';
import { emptyBag, emptySave, emptyTree, migrate } from '../src/game/systems/save.ts';
import { PIECES } from '../src/game/data/armor.ts';
import { HERO_LOOK } from '../src/generated/hero-look.ts';
import { FRAMES } from '../src/generated/atlas.ts';

const bare: HeroLook = { ...DEFAULT_LOOK, helm: false };

test('every option id is unique and every class has a lean; the Blade is today’s wanderer', () => {
  for (const list of [HERO_CLASSES, HAIR_STYLES, HAIR_COLOURS, SKIN_TONES, FACES, CAPES]) {
    const ids = list.map((o) => o.id);
    assert.equal(new Set(ids).size, ids.length);
  }
  assert.deepEqual(HERO_CLASSES.map((c) => c.id), ['blade', 'wind', 'ember', 'bulwark']);
  assert.deepEqual(Object.keys(CLASS_LEANS).sort(), ['blade', 'bulwark', 'ember', 'wind']);
  assert.deepEqual(CLASS_LEANS.blade, { extraHearts: 0, runScale: 1, dashCooldownScale: 1, flaskBonus: 0 });
  assert.deepEqual(CLASS_LEANS.wind, { extraHearts: 0, runScale: 1, dashCooldownScale: 0.8, flaskBonus: 0 });
  assert.deepEqual(CLASS_LEANS.ember, { extraHearts: 0, runScale: 1, dashCooldownScale: 1, flaskBonus: 1 });
  assert.deepEqual(CLASS_LEANS.bulwark, { extraHearts: 1, runScale: 0.94, dashCooldownScale: 1, flaskBonus: 0 });
  // The Blade's cloak and scarf are the wanderer's own colours, so its body layer is the atlas's.
  assert.deepEqual(HERO_CLASSES[0].cloak, ['#1e2131', '#33374d', '#454962', '#555876']);
  assert.deepEqual(HERO_CLASSES[0].scarf, ['#622427', '#873838', '#a6443c']);
  assert.deepEqual(DEFAULT_LOOK, { cls: 'blade', hair: 'cropped', hairColour: 'ash', skin: 'fair', face: 'plain', cape: 'none', helm: true });
  assert.equal(CAPES[0].id, 'none');
  assert.equal(CAPES[0].price, 0);
  for (const c of CAPES.slice(1)) assert.ok(c.price > 0, `${c.id} costs souls`);
});

test('cleanLook keeps valid fields, falls back field by field, and refuses what is not a record', () => {
  const full: HeroLook = { cls: 'ember', hair: 'braid', hairColour: 'frost', skin: 'umber', face: 'beard', cape: 'royal', helm: false };
  assert.deepEqual(cleanLook(full), full);
  assert.deepEqual(cleanLook({}), DEFAULT_LOOK);
  assert.deepEqual(cleanLook({ cls: 'necromancer', hair: 'braid', helm: 'yes', skin: 7 }), { ...DEFAULT_LOOK, hair: 'braid' });
  assert.deepEqual(cleanLook({ hair: 'Braid', hairColour: 'ASH', face: 'scar ' }), DEFAULT_LOOK);
  for (const raw of [null, undefined, 3, 'blade', ['blade'], true]) assert.equal(cleanLook(raw), null);
});

test('the save keeps a cleaned look, leaves it out until a character is made, and drops one that is not a record', () => {
  assert.equal('look' in emptySave().character, false);
  const base = { version: 1, createdAt: '2026-12-11T00:00:00Z', updatedAt: '2026-12-11T00:00:00Z', progress: {}, character: { relics: [], souls: 4 } };
  assert.equal('look' in migrate(base).character, false);
  const kept = migrate({ ...base, character: { ...base.character, look: { cls: 'wind', hair: 'long', cape: 'gilded', helm: false } } });
  assert.deepEqual(kept.character, { relics: [], souls: 4, look: { ...DEFAULT_LOOK, cls: 'wind', hair: 'long', helm: false }, bag: emptyBag(), tree: emptyTree() });
  const dropped = migrate({ ...base, character: { ...base.character, look: 'wind' } });
  assert.deepEqual(dropped.character, { relics: [], souls: 4, bag: emptyBag(), tree: emptyTree() });
  // A save from before T-044 loads as before: no look, so the game draws today's wanderer.
  assert.deepEqual(migrate({ souls: 3, relics: ['emberheart'] }, '2026-12-11T00:00:00Z').character, { relics: ['emberheart'], souls: 3, bag: emptyBag(), tree: emptyTree() });
});

test('a look stacks its layers back to front: cape, body, helm or head, face and hair, then the raised blade', () => {
  assert.deepEqual(lookLayers(DEFAULT_LOOK), ['body.blade', 'helm.blade', 'front']);
  assert.deepEqual(lookLayers({ ...DEFAULT_LOOK, cls: 'bulwark', cape: 'mantle' }), ['cape.mantle', 'body.bulwark', 'helm.bulwark', 'front']);
  assert.deepEqual(lookLayers({ ...bare, face: 'scar', hair: 'long' }), ['body.blade', 'head', 'face.scar', 'hair.long', 'front']);
  assert.deepEqual(lookLayers({ ...bare, face: 'plain', hair: 'shorn' }), ['body.blade', 'head', 'front']);
  // With the helm on, hair and face don't show.
  assert.deepEqual(lookLayers({ ...DEFAULT_LOOK, face: 'beard', hair: 'wild' }), lookLayers(DEFAULT_LOOK));
});

test('every option has its layer in the sheet, and the sheet has no other layer', () => {
  const want = [
    ...HERO_CLASSES.map((c) => `body.${c.id}`),
    ...HERO_CLASSES.map((c) => `helm.${c.id}`),
    'head',
    ...FACES.filter((f) => f.id !== 'plain').map((f) => `face.${f.id}`),
    ...HAIR_STYLES.filter((h) => h.id !== 'shorn').map((h) => `hair.${h.id}`),
    ...CAPES.filter((c) => c.id !== 'none').map((c) => `cape.${c.id}`),
    ...PIECES.map(p => 'armor.' + p.id),
    'front',
  ];
  assert.deepEqual([...HERO_LOOK.layers], want);
  for (const cls of HERO_CLASSES)
    for (const hair of HAIR_STYLES)
      for (const face of FACES)
        for (const cape of CAPES)
          for (const helm of [true, false]) {
            const look = { ...DEFAULT_LOOK, cls: cls.id, hair: hair.id, face: face.id, cape: cape.id, helm };
            for (const layer of lookLayers(look)) assert.ok(HERO_LOOK.layers.includes(layer as never), layer);
          }
});

test('only the default class, helm and no cape draw as the atlas', () => {
  assert.equal(drawsAsAtlas(DEFAULT_LOOK), true);
  assert.equal(drawsAsAtlas({ ...DEFAULT_LOOK, hair: 'wild', hairColour: 'frost', skin: 'umber', face: 'scar' }), true);
  assert.equal(drawsAsAtlas({ ...DEFAULT_LOOK, cls: 'wind' }), false);
  assert.equal(drawsAsAtlas({ ...DEFAULT_LOOK, helm: false }), false);
  assert.equal(drawsAsAtlas({ ...DEFAULT_LOOK, cape: 'mantle' }), false);
});

test('the recolour maps the sheet’s first hair and skin ramps to the look’s, shade for shade', () => {
  const rgb = (hex: string) => parseInt(hex.slice(1), 16);
  const first = lookRecolour({ ...DEFAULT_LOOK, hairColour: 'ash', skin: 'pale' });
  for (const [from, to] of first) assert.equal(from, to);
  const look = { ...DEFAULT_LOOK, hairColour: 'auburn', skin: 'bronze' };
  const map = lookRecolour(look);
  assert.equal(map.size, 6);
  const hair = HAIR_COLOURS.find((c) => c.id === 'auburn')!.ramp;
  const skin = SKIN_TONES.find((c) => c.id === 'bronze')!.ramp;
  HAIR_COLOURS[0].ramp.forEach((c, i) => assert.equal(map.get(rgb(c)), rgb(hair[i])));
  SKIN_TONES[0].ramp.forEach((c, i) => assert.equal(map.get(rgb(c)), rgb(skin[i])));
  assert.deepEqual(
    HERO_LOOK.layers.filter((l) => isRecoloured(l)),
    HERO_LOOK.layers.filter((l) => l === 'head' || l.startsWith('face.') || l.startsWith('hair.')),
  );
});

test('the sheet covers every hero frame, and the default layers rebuild the atlas’s hero pixel for pixel', () => {
  const heroKeys = Object.keys(FRAMES).filter((k) => k.startsWith('hero.'));
  assert.deepEqual([...HERO_LOOK.frames].sort(), heroKeys.sort());
  const sheet = decodePNG(readFileSync(new URL('../public/art/hero-look.png', import.meta.url)));
  const atlas = decodePNG(readFileSync(new URL('../public/art/atlas.png', import.meta.url)));
  assert.equal(sheet.w, HERO_LOOK.frames.length * HERO_LOOK.cell);
  assert.equal(sheet.h, HERO_LOOK.layers.length * HERO_LOOK.cell);
  const px = (img: { w: number; data: Uint8Array }, x: number, y: number) => {
    const i = (y * img.w + x) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
  };
  const layers = lookLayers(DEFAULT_LOOK).map((l) => HERO_LOOK.layers.indexOf(l as never));
  HERO_LOOK.frames.forEach((key, col) => {
    const [fx, fy, fw, fh] = FRAMES[key];
    assert.ok(fw <= HERO_LOOK.cell && fh <= HERO_LOOK.cell, `${key} fits a cell`);
    for (let y = 0; y < fh; y++)
      for (let x = 0; x < fw; x++) {
        let got = [0, 0, 0, 0];
        for (const row of layers) {
          const p = px(sheet, col * HERO_LOOK.cell + x, row * HERO_LOOK.cell + y);
          if (p[3]) got = p;
        }
        assert.deepEqual(got, px(atlas, fx + x, fy + y), `${key} at ${x},${y}`);
      }
  });
});

test('a named wanderer keeps their new features, eyes and dye through save migration', () => {
  const look: HeroLook = { ...DEFAULT_LOOK, name: 'Åsa', hair: 'coils', face: 'freckles', skin: 'walnut',
    hairColour: 'copper', eyes: 'ice', dye: 'wine', helm: false };
  const save = emptySave();
  save.character.look = look;
  const restored = migrate(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(restored?.character.look, look);
  assert.deepEqual(lookLayers(look), ['body.blade', 'head', 'face.freckles', 'hair.coils', 'front']);
  assert.equal(drawsAsAtlas({ ...look, helm: true }), false);
  assert.deepEqual(cleanLook({ name: '  ', eyes: 'unknown', dye: 'unknown' }), DEFAULT_LOOK);
  assert.equal(cleanLook({ name: '  Astrid\u0000  ' })?.name, 'Astrid');
  assert.equal(cleanLook({ name: 'a'.repeat(30) })?.name?.length, 18);
});
