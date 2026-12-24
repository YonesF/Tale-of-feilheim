/**
 * Tests for "Start your adventure" (T-051, D-042): the markup creator-view.ts renders, its pixel icons and the altar
 * the wanderer stands on. The browser half (it fits at 1280 × 720, the preview stays crisp, the value labels and the
 * class caption follow each choice) is smoke step 2.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALTAR, HERO_AT, PLINTH_TOP, altarPixels, creatorNote, pxSvg, renderCreator,
} from '../src/game/systems/creator-view.ts';
import { signStyle } from '../src/game/systems/signs.ts';
import {
  CAPES, DEFAULT_LOOK, FACES, HAIR_COLOURS, HAIR_STYLES, HERO_CLASSES, SKIN_TONES, heroClass, type HeroLook,
} from '../src/game/data/looks.ts';
import { CLASS_SKILL, SKILLS } from '../src/game/data/skills.ts';

const LOOK: HeroLook = { ...DEFAULT_LOOK, cls: 'ember', hair: 'braid', hairColour: 'auburn', skin: 'olive', face: 'scar', cape: 'mantle', helm: false };
const OWNED = new Set(['none', 'mantle']);
const HTML = renderCreator(LOOK, OWNED);

interface Button { attrs: Record<string, string>; inner: string }

/** The buttons of the radio group named `name` (its data-setting). */
function group(name: string, html = HTML): Button[] {
  const m = html.match(new RegExp(`role="radiogroup"[^>]*data-setting="${name}">([\\s\\S]*?)</div>`));
  assert.ok(m, `no radio group ${name}`);
  return [...m[1].matchAll(/<button ([^>]*)>([\s\S]*?)<\/button>/g)].map(([, a, inner]) => ({
    attrs: Object.fromEntries([...a.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k, v ?? ''])),
    inner,
  }));
}

const FIELDS = [
  ['cls', HERO_CLASSES, LOOK.cls],
  ['hair', HAIR_STYLES, LOOK.hair],
  ['hairColour', HAIR_COLOURS, LOOK.hairColour],
  ['skin', SKIN_TONES, LOOK.skin],
  ['face', FACES, LOOK.face],
  ['cape', CAPES, LOOK.cape],
] as const;

test('renderCreator: every class and look option is a radio, once, in its own group, with one checked', () => {
  for (const [name, values, chosen] of FIELDS) {
    const buttons = group(name);
    assert.deepEqual(buttons.map((b) => b.attrs['data-value']), values.map((v) => v.id), name);
    assert.deepEqual(buttons.map((b) => b.attrs['data-name']), values.map((v) => v.name), name);
    for (const b of buttons) {
      const on = b.attrs['data-value'] === chosen;
      assert.equal(b.attrs.role, 'radio', name);
      assert.equal(b.attrs['aria-checked'], String(on), `${name} ${b.attrs['data-value']}`);
      assert.equal(b.attrs.tabindex, on ? '0' : '-1', `${name} ${b.attrs['data-value']} tabindex`);
    }
  }
  assert.equal((HTML.match(/role="switch"[^>]*data-setting="helm"/g) ?? []).length, 1, 'one helm switch');
  assert.match(HTML, /role="switch" aria-checked="false"/);
});

test('renderCreator: colours are pixel swatches named in words, and each field names its choice', () => {
  for (const [name, values] of [['hairColour', HAIR_COLOURS], ['skin', SKIN_TONES]] as const) {
    group(name).forEach((b, i) => {
      const o = values[i];
      assert.equal(b.attrs['aria-label'], o.name, `${name} ${o.id} has no spoken name`);
      assert.equal(b.attrs.title, o.name, `${name} ${o.id} has no tooltip`);
      assert.equal(b.attrs.style, `--c1:${o.ramp[0]};--c2:${o.ramp[1]};--c3:${o.ramp[2]}`, `${name} ${o.id} ramp`);
      assert.match(b.inner, /class="cr-chip"/);
    });
  }
  for (const [name, text] of [['hair', 'Braid'], ['hairColour', 'Auburn'], ['skin', 'Olive'], ['face', 'Scarred'], ['cape', 'Ashen Mantle']]) {
    assert.ok(HTML.includes(`data-creator-value="${name}">${text}</span>`), `${name} does not read ${text}`);
  }
});

test('renderCreator: capes not owned show a padlock and their price, and are locked', () => {
  for (const b of group('cape')) {
    const cape = CAPES.find((c) => c.id === b.attrs['data-value'])!;
    if (OWNED.has(cape.id)) {
      assert.ok(!('aria-disabled' in b.attrs) && !('data-locked' in b.attrs) && !b.inner.includes('cr-lock'), `${cape.id} is owned`);
      assert.match(b.inner, cape.price ? /Owned/ : /Free/);
    } else {
      assert.equal(b.attrs['aria-disabled'], 'true', `${cape.id} is not locked`);
      assert.ok('data-locked' in b.attrs, cape.id);
      assert.equal(b.attrs['aria-label'], `${cape.name}, locked: ${cape.price} souls`);
      assert.ok(b.inner.includes('cr-lock') && b.inner.includes(`${cape.price} souls`), `${cape.id} shows no padlock or price`);
    }
  }
});

test('renderCreator: the caption shows the chosen class, its strength and its skill', () => {
  for (const c of HERO_CLASSES) {
    const html = renderCreator({ ...LOOK, cls: c.id }, OWNED);
    const caption = html.match(/<figcaption id="creator-class-about">([\s\S]*?)<\/figcaption>/)?.[1] ?? '';
    assert.ok(caption.includes(`<strong data-creator-class-name>${c.name}</strong>`), c.id);
    assert.ok(caption.includes(`<p data-creator-blurb>${c.blurb.replace(/'/g, '&#39;')}</p>`), `${c.id} blurb`);
    assert.ok(caption.includes(`<span data-creator-lean>${c.lean.replace(/'/g, '&#39;')}</span>`), `${c.id} lean`);
    assert.ok(caption.includes(`<span data-creator-skill>${SKILLS[CLASS_SKILL[c.id]].name}</span>`), `${c.id} skill`);
    assert.ok(html.includes(`aria-label="${c.name} wanderer preview"`), `${c.id} preview label`);
  }
  assert.equal(heroClass(LOOK.cls).name, 'Ember');
});

test('renderCreator: trimmed and unboxed: one short note, none of the old lines, no gold frame', () => {
  for (const gone of ['frame--gold', 'The same wanderer you will see', 'Every class carries a blade', 'creator-helm-note', 'creator-cape-note', 'creator-future']) {
    assert.ok(!HTML.includes(gone), `still has ${gone}`);
  }
  assert.equal((HTML.match(/data-creator-note/g) ?? []).length, 1);
  assert.ok(HTML.includes(`data-creator-note>${creatorNote(LOOK, OWNED).replace(/'/g, '&#39;')}</p>`));
  assert.equal(creatorNote({ ...LOOK, helm: true }, OWNED), "The helm hides hair and face. Locked capes are sold at the Cloakwright's stall.");
  assert.equal(creatorNote(LOOK, OWNED), "Helm off: hair and face show. Locked capes are sold at the Cloakwright's stall.");
  assert.equal(creatorNote(LOOK, new Set(CAPES.map((c) => c.id))), 'Helm off: hair and face show.', 'a wardrobe with every cape still points to the stall');
  assert.equal((HTML.match(/class="cr-corner-at /g) ?? []).length, 4, 'four corner ornaments');
  assert.equal((HTML.match(/class="cr-rule"/g) ?? []).length, 2, 'two carved rules');
});

test('every class tile carries its own emblem from the sheet of signs (T-175)', () => {
  const styles = HERO_CLASSES.map((c) => signStyle(`class.${c.id}`));
  assert.ok(styles.every(Boolean), 'an emblem is missing from the sheet');
  assert.equal(new Set(styles).size, HERO_CLASSES.length, 'two classes share an emblem');
  const tiles = group('cls');
  HERO_CLASSES.forEach((c, i) => {
    assert.ok(tiles[i].inner.includes(`aria-hidden="true" style='${styles[i]}'`), `${c.id} emblem missing from its tile`);
    assert.ok(tiles[i].inner.includes(c.name), `${c.id} is not named on its tile`);
  });
});

test('pxSvg: whole-pixel rects with crisp edges that cover the glyph', () => {
  const rows = ['.###.', '#+++#', '#.+.#', '#####'];
  const svg = pxSvg(rows);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.match(svg, /aria-hidden="true"/);
  const rects = [...svg.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="1"\/>/g)];
  assert.equal(rects.reduce((n, r) => n + Number(r[3]), 0), rows.join('').replace(/[^#+]/g, '').length);
  assert.throws(() => pxSvg(['##', '#']), /ragged/);
});

test('altarPixels: the wanderer stands on the plinth, with only glow behind and no black', () => {
  const px = altarPixels();
  const at = new Map(px.map(([x, y, c]) => [`${x},${y}`, c]));
  assert.equal(at.size, px.length, 'a pixel painted twice');
  for (const [x, y, c] of px) {
    assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < ALTAR.w && y < ALTAR.h, `${x},${y} outside`);
    assert.match(c, /^#[0-9a-f]{6}$/);
    assert.notEqual(c, '#000000', `black at ${x},${y}`);
  }
  // HERO_AT is the point between the feet (T-172), so a wider frame leaves the wanderer where they stand.
  assert.equal(HERO_AT.x * 2, ALTAR.w, 'the wanderer is not centred');
  assert.equal(HERO_AT.y, PLINTH_TOP, 'the wanderer\'s feet are not on the top step');
  for (let x = HERO_AT.x - 8; x < HERO_AT.x + 8; x++) assert.ok(at.has(`${x},${PLINTH_TOP}`), `no step under ${x}`);
  const glow = new Set(['#141117', '#1c1418', '#261819', '#2a1b1a']);
  for (let y = HERO_AT.y - 28; y < PLINTH_TOP; y++) {
    for (let x = HERO_AT.x - 10; x < HERO_AT.x + 10; x++) {
      const c = at.get(`${x},${y}`);
      assert.ok(c === undefined || glow.has(c), `${c} behind the wanderer at ${x},${y}`);
    }
  }
  assert.equal(px.filter(([, , c]) => c === '#f6b462').length, 4, 'two lit candles');
  assert.ok(HTML.includes(`<canvas width="${ALTAR.w}" height="${ALTAR.h}" data-creator-preview`));
});
