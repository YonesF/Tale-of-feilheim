/** The Hearthwild stands apart (T-176): the story, the Colosseum and the first city neither know it nor lose anything to it. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import test from 'node:test';
import { DB } from '../src/game/hearth/store.ts';

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : f.name.endsWith('.ts') ? [`${dir}/${f.name}`] : []));
const imports = (f: string): string[] => [...readFileSync(f, 'utf8').matchAll(/(?:from|import\()\s*'(\.[^'?]+)/g)].map((m) => posix.normalize(posix.join(posix.dirname(f), m[1]!)));

test('only the title opens it, and only when it is chosen', () => {
  const rest = files('src').filter((f) => !f.startsWith('src/game/hearth/') && f !== 'src/generated/hearth.ts');
  assert.deepEqual(rest.filter((f) => imports(f).some((to) => to.startsWith('src/game/hearth/') || to === 'src/generated/hearth.ts')), ['src/main.ts']);
  const main = readFileSync('src/main.ts', 'utf8');
  assert.match(main, /await import\('\.\/game\/hearth\/index\.ts'\)/);
  assert.doesNotMatch(main, /^import .*hearth/m);
});
test('it borrows the look and the controls of the game, and none of its rules', () => {
  // Everything it may reach for outside its own folder: pictures, sound, settings, the pad, the frame of a window.
  const may = new Set([
    'src/generated/hearth.ts', 'src/generated/hero-look.ts', 'src/generated/item-icons.ts', 'src/scripts/desktop.ts', 'src/scripts/settings.ts', 'src/scripts/sound.ts', 'src/scripts/music/player.ts',
    // The style sheet every window of the game shares, and how fast a wanderer walks and leaps.
    'src/game/index.ts', 'src/game/data/player.ts',
    'src/game/data/armor.ts', 'src/game/data/catalogue.ts', 'src/game/data/freeze.ts', 'src/game/data/looks.ts',
    'src/game/engine/core.ts', 'src/game/engine/feel.ts', 'src/game/engine/gamepad.ts', 'src/game/engine/keybinds.ts', 'src/game/engine/physics.ts',
    // The room friends meet in, and how the list of them and the invitation look (T-180): neither knows what is played in it.
    'src/game/net/room.ts', 'src/game/net/company.ts',
    'src/game/systems/look.ts', 'src/game/systems/pause.ts', 'src/game/systems/ui.ts', 'src/game/systems/widgets.ts', 'src/game/systems/styles.ts',
  ]);
  const strangers = new Set(files('src/game/hearth').flatMap((f) => imports(f).filter((to) => to.endsWith('.ts') && !to.startsWith('src/game/hearth/') && !may.has(to)).map((to) => `${f} → ${to}`)));
  assert.deepEqual([...strangers], []);
  assert.match(readFileSync('src/game/hearth/index.ts', 'utf8'), /import \{ injectGameStyles \} from '\.\.\/index\.ts'/);
});
test('it keeps its worlds in a cupboard of its own', () => {
  assert.equal(DB, 'feiliheim-hearthwild');
  for (const f of files('src').filter((f) => !f.startsWith('src/game/hearth/'))) assert.ok(!readFileSync(f, 'utf8').includes(DB), f);
  for (const f of files('src/game/hearth')) assert.doesNotMatch(readFileSync(f, 'utf8'), /localStorage|sessionStorage|document\.cookie/, f);
});
test('its art lies in files of its own', () => {
  const sheets = readFileSync('src/generated/hearth.ts', 'utf8').match(/art\/[\w-]+\.png/g) ?? [];
  assert.ok(sheets.length >= 10);
  for (const s of sheets) assert.match(s, /^art\/hearth-/);
});
test('its style sheet touches nothing but its own', () => {
  const css = readFileSync('src/game/hearth/hearth.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const loose: string[] = [];
  for (const [, head] of css.matchAll(/([^{}]+)\{/g)) {
    const h = head!.trim();
    if (h.startsWith('@') || /^(from|to|[\d.]+%)/.test(h)) continue;
    // A comma inside brackets does not part two selectors.
    let depth = 0, one = '';
    for (const ch of `${h},`) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { if (!one.includes('.hw-')) loose.push(one.trim()); one = ''; } else one += ch; }
  }
  assert.deepEqual(loose, []);
});
