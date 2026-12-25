/**
 * Nothing is dug, built, gathered or crafted in the story (T-179, D-148): that is the Hearthwild's alone. The Well in
 * the city leads nowhere, no place can be changed, and an old journey keeps every item and every edit it held.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { posix } from 'node:path';
import { buildAurelheim } from '../src/game/aurelheim/world.ts';
import { DELVE_IDS } from '../src/game/data/delves.ts';
import { PROTOCOL } from '../src/game/net/room.ts';
import { controlRows } from '../src/game/systems/prompts.ts';
import { SAVE_KEY, SaveManager, createLocalStorageSaveStore } from '../src/game/systems/save.ts';
import { buildDelve } from '../src/game/world/delves.ts';
import type { AreaDef } from '../src/game/world/types.ts';

/** Every place of the story, as the game builds them (`src/lib/url.ts` reads Vite's `import.meta.env`: TD-020). */
async function places(): Promise<AreaDef[]> {
  const hook = registerHooks({
    load(url, context, next) {
      return url.endsWith('/src/lib/url.ts')
        ? { format: 'module', shortCircuit: true, source: "export const BASE_PREFIX = ''; export const PORTFOLIO_URL = ''; export const withBase = (p) => p;" }
        : next(url, context);
    },
  });
  try {
    const { buildWorld } = await import('../src/game/world/areas.ts');
    return [...Object.values(buildWorld()), ...DELVE_IDS.map((id) => buildDelve(id)), buildAurelheim()];
  } finally {
    hook.deregister();
  }
}
const all = places();

test('the Well stands in the city, and nobody goes down it', async () => {
  const areas = await all;
  const kingdom = areas.find((a) => a.id === 'kingdom')!;
  const well = kingdom.entities.filter((e) => e.sprite === 'dig.well');
  assert.equal(well.length, 1, 'it still stands in the square');
  assert.equal(well[0]!.kind, 'decor');
  for (const k of ['to', 'verb', 'lines', 'name', 'panel'] as const) assert.equal(well[0]![k], undefined, `the Well has no ${k}`);
  assert.equal('well' in kingdom.spawns, false);
  const ids = new Set<string>(areas.map((a) => a.id));
  assert.equal(ids.has('well'), false, 'there is no Undercroft to be in');
  for (const a of areas) for (const e of a.entities) if (e.to) assert.notEqual(String(e.to.area), 'well', `${a.id}: a way down at ${e.x}`);
});

test('no place of the story can be changed: nothing marks it, and nothing built stands in it', async () => {
  for (const a of await all) {
    for (const k of ['editable', 'forage', 'regrow']) assert.equal(k in a, false, `${a.id} has ${k}`);
    if (a.theme === 'aurelheim') continue; // Aurelheim has a tile legend of its own.
    // Blocks, bricks, planks, stations and warded air were tiles only a hand, or the Undercroft, set down.
    assert.deepEqual([...new Set(a.tiles.join(''))].filter((ch) => 'hsjcxyznfap:'.includes(ch)), [], `${a.id} holds something built`);
  }
});

test('the story loads no items and no recipes: only the Hearthwild does', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : f.name.endsWith('.ts') ? [`${dir}/${f.name}`] : []));
  const rest = files('src').filter((f) => !f.startsWith('src/game/hearth/') && !f.startsWith('src/game/data/items-') && f !== 'src/game/data/catalogue.ts');
  const asks = rest.filter((f) => [...readFileSync(f, 'utf8').matchAll(/(?:from|import\()\s*'(\.[^'?]+)/g)]
    .some((m) => /\/(catalogue|items-[a-z]+|item-icons|craft|hand|dig|edits|undercroft|bag-ui)\.ts$/.test(posix.join(posix.dirname(f), m[1]!)) && !m[1]!.includes('generated/dig')));
  assert.deepEqual(asks, []);
  const game = readFileSync('src/game/game.ts', 'utf8');
  assert.doesNotMatch(game, /'contextmenu', *\(?e\)? *=> *\{|button === 2|'wheel'|hotbar/i, 'right click, the wheel and the number keys do nothing');
});

test('no list of controls speaks of digging, placing, a hotbar or crafting', () => {
  for (const d of ['keyboard', 'touch', 'gamepad'] as const)
    for (const row of controlRows(d)) assert.doesNotMatch(row.join(' '), /\b(dig|pick|block|place|hotbar|craft\w*|item)\b/i);
});

test('a build that can still dig is not let into a room with one that cannot', () => {
  // It was 1 when there was still ground to dig in the story.
  assert.ok(PROTOCOL >= 2);
});

test('an old journey keeps its bag, its finds, its edits and what it left lying, through play and back', () => {
  const kept = {
    bag: { counts: [['stone', 412], ['stone-pick', 1], ['plank', 30]], hotbar: ['stone-pick', 'stone', null, 'plank', null, null, null, null, null], selected: 3 },
    gathered: ['well:3336,160', 'wilds:4040,640'],
    world: { edits: { well: { '6,0': 'deadbeef|3,2.' }, wilds: { '1,1': 'deadbeef|10,4h' } }, drops: { well: [['soil', 3336, 176]], wilds: [['stick', 800, 640]] } },
  };
  const text = JSON.stringify({
    version: 3, createdAt: '2026-12-14T10:00:00.000Z', updatedAt: '2026-12-22T10:00:00.000Z',
    progress: { chests: ['trial'], read: [], flags: { guardian: true, 'map.well': true }, gathered: kept.gathered },
    character: { relics: ['emberheart'], souls: 30, bag: kept.bag }, world: kept.world,
  });
  const data = new Map([[SAVE_KEY, text]]);
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  const saves = new SaveManager(createLocalStorageSaveStore(storage), { now: () => '2026-12-25T10:00:00.000Z', schedule: () => 0 as unknown as ReturnType<typeof setTimeout>, cancel: () => undefined });
  assert.equal(saves.loadResult.status, 'ok');
  saves.save.character.souls += 5;
  saves.markDirty();
  assert.equal(saves.flush(), true);
  const now = JSON.parse(data.get(SAVE_KEY)!);
  assert.equal(now.version, 3);
  assert.equal(now.character.souls, 35);
  assert.deepEqual(now.character.bag, kept.bag);
  assert.deepEqual(now.progress.gathered, kept.gathered);
  assert.deepEqual(now.world, kept.world);
  assert.equal(now.progress.flags['map.well'], true);
});
