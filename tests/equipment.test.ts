/** The equipment screen (T-179): the bag screen's hero and numbers without the bag, the hotbar and the crafting. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { starterArmor } from '../src/game/data/armor.ts';
import { cleanLook } from '../src/game/data/looks.ts';
import { ALL_RELICS } from '../src/game/data/relics.ts';
import { purse, renderGear, type GearHero, type GearView } from '../src/game/systems/equipment.ts';
import { NO_LEAN, computeMods } from '../src/game/systems/mods.ts';

const hero = (over: Partial<GearHero> = {}): GearHero => ({
  look: { ...cleanLook({ cls: 'blade' })!, name: 'Yrsa' }, armor: starterArmor('blade'),
  mods: computeMods({ relics: [], windBlessing: false, lean: NO_LEAN, ranks: {} } as Parameters<typeof computeMods>[0]),
  hp: 3, ward: 1, souls: 12480, relics: ['emberheart'], xp: { level: 9, into: 192, need: 212, frac: 192 / 212 },
  skills: ['rising-arc', null], points: 2, ...over,
});
const show = (view: GearView = {}, over: Partial<GearHero> = {}, note = '') => renderGear(hero(over), note, view);
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

test('it shows the wanderer, four pieces of armour, every relic’s place, the skills, the souls and the numbers', () => {
  const html = show();
  assert.match(html, /<b>Yrsa<\/b>/);
  assert.equal(count(html, /data-gear="slot-/g), 4);
  assert.match(html, /Emberheart/);
  assert.equal(count(html, /aria-label="Relic slot"/g), Object.keys(ALL_RELICS).length - 1);
  assert.match(html, /aria-label="12480 souls"/, 'the whole purse is told, though the socket has room for 12k');
  assert.match(html, />12k</);
  for (const what of ['Health', 'Experience', 'Blade damage', 'Move speed', '1 heart<']) assert.ok(html.includes(what), what);
  for (const page of ['stats', 'skills', 'sets', 'tree', 'helm', 'cape']) assert.match(html, new RegExp(`data-gear="${page}"`));
});

test('there is no bag, no hotbar, no bin and no crafting in it', () => {
  for (const view of [{}, { skillPage: true }, { sets: 'blade' as const }, { armorView: { slot: 'boots' as const } }]) {
    const html = show(view);
    assert.doesNotMatch(html, /data-(item|hslot|bin|tab|recipe|craft|unhold)\b/);
    assert.doesNotMatch(html, /\b(bag|hotbar|mining|crafting|recipe)\b/i);
  }
});

test('every socket says what it is in the line along the foot, and a note stands beside it', () => {
  const html = show({}, {}, 'Helm <equipped>.');
  const said = [...html.matchAll(/data-info="([^"]*)"/g)].map((m) => m[1]!.split('|'));
  assert.ok(said.length >= 6 + 4 + Object.keys(ALL_RELICS).length);
  for (const [name, text] of said) assert.ok(name && text && text.length > 4, `${name}: ${text}`);
  assert.match(html, /role="status">Helm &lt;equipped&gt;\.</);
});

test('the page of sets, the skills and an armour slot each take the right-hand side', () => {
  assert.match(show({ skillPage: true }), /Open skill tree/);
  assert.match(show({ sets: 'wind' }), /g-set-list/);
  assert.match(show({ armorView: { slot: 'boots' } }), /g-armor-list/);
});

test('a purse is told whole up to four figures, then in thousands', () => {
  assert.deepEqual([0, 1, 9999, 10000, 12480, 250999].map(purse), ['0', '1', '9999', '10k', '12k', '250k']);
});
