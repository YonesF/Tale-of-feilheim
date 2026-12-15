/**
 * Tests for the desktop edition's town (T-130, D-110): the web edition's town, with other words. The files are swapped
 * here as vite.desktop.config.ts swaps them for the build, so both towns stand side by side in one test.
 */
import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { privateDetails } from '../scripts/lib/private-details.ts';
import type { AreaDef, EntityDef } from '../src/game/world/types.ts';
import { SWAPS, isLeftOut } from '../vite.desktop.config.ts';

const ROOT = new URL('..', import.meta.url).href;
/** Marks a module of the desktop edition, so Node loads it apart from the web's. */
const MARK = '?desktop';

const world = () => import('../src/game/world/areas.ts');
const atlas = () => import('../src/game/worldmap/atlas.ts');
const panels = () => import('../src/desktop/panels.ts');
interface Edition {
  areas: Record<string, AreaDef>;
  markers: Awaited<ReturnType<typeof atlas>>['MARKERS'];
}
let web: Edition;
let desktop: Edition;
let ui: Awaited<ReturnType<typeof panels>>;
const loaded: string[] = [];

before(async () => {
  const hook = registerHooks({
    resolve(specifier, context, next) {
      const found = next(specifier, context);
      if (!context.parentURL?.endsWith(MARK) && !specifier.endsWith(MARK)) return found;
      const file = found.url.replace(MARK, '').replace(ROOT, '');
      loaded.push(SWAPS[file] ?? file);
      return { ...found, url: ROOT + (SWAPS[file] ?? file) + MARK };
    },
    load(url, context, next) {
      if (!url.endsWith('/src/lib/url.ts')) return next(url, context);
      return { format: 'module', shortCircuit: true, source: 'export const withBase = (p) => p;' };
    },
  });
  try {
    web = { areas: (await world()).buildWorld(), markers: (await atlas()).MARKERS };
    const from = (file: string) => import(ROOT + file + MARK);
    desktop = {
      areas: ((await from('src/game/world/areas.ts')) as Awaited<ReturnType<typeof world>>).buildWorld(),
      markers: ((await from('src/game/worldmap/atlas.ts')) as Awaited<ReturnType<typeof atlas>>).MARKERS,
    };
    ui = (await from('src/game/systems/panels.ts')) as Awaited<ReturnType<typeof panels>>;
  } finally {
    hook.deregister();
  }
});

const entities = (edition: Edition): Array<[string, EntityDef]> =>
  Object.entries(edition.areas).flatMap(([id, area]) => area.entities.map((e): [string, EntityDef] => [id, e]));

test('the town, the map and the panels load none of the files the desktop edition leaves out', () => {
  assert.ok(loaded.includes('src/desktop/town.ts') && loaded.includes('src/desktop/panels.ts'));
  assert.deepEqual(loaded.filter(isLeftOut), []);
  for (const file of ['profile', 'projects', 'arsenal', 'index', 'town', 'journey', 'skills', 'a file that comes later']) assert.ok(isLeftOut(`src/content/${file}.ts`), file);
  for (const file of ['src/content/strings.ts', 'src/content/achievements.ts', 'src/desktop/town.ts', 'src/game/game.ts']) assert.ok(!isLeftOut(file), file);
});

test('the same things stand in the same places, so the world, its art and its saves are one', () => {
  assert.deepEqual(Object.keys(desktop.areas), Object.keys(web.areas));
  const theirs = entities(web);
  const ours = entities(desktop);
  assert.equal(ours.length, theirs.length);
  ours.forEach(([area, e], i) => {
    const [, w] = theirs[i];
    const where = `${area}, ${w.kind} at ${w.x}`;
    for (const part of ['x', 'y', 'sprite', 'verb', 'to', 'back', 'flip'] as const) assert.deepEqual(e[part], w[part], `${where}: ${part}`);
    // The stones along the road have names of their own; what else a save remembers keeps its name.
    if (w.kind !== 'milestone') assert.equal(e.id, w.id, where);
    // The quest board opens the gate-town ledger directly in both editions.
    assert.equal(e.kind, w.kind, where);
  });
  for (const [id, area] of Object.entries(web.areas)) assert.deepEqual(desktop.areas[id].tiles, area.tiles, id);
  assert.deepEqual(desktop.markers.map(({ about: _about, ...m }) => m), web.markers.map(({ about: _about, ...m }) => m));
});

test('whatever could be used in the web town still answers: with a panel that is there, or with words', () => {
  const mute: string[] = [];
  const panelsSeen = new Set<string>();
  const theirs = entities(web);
  entities(desktop).forEach(([area, e], i) => {
    const w = theirs[i][1];
    if ((w.panel || w.lines) && !e.panel && !e.lines?.length) mute.push(`${area}: ${e.kind} at ${e.x}`);
    if (!e.panel) return;
    const html = ui.renderPanel(e.panel);
    assert.ok(!html.includes('Worn away'), `${area}: no panel for ${JSON.stringify(e.panel)}`);
    assert.match(html, /<h2 class="g-panel-title" id="g-panel-h">[^<]+<\/h2>/);
    panelsSeen.add(html);
  });
  assert.deepEqual(mute, []);
  // Nine milestones, six tomes, two chests, the bonfire: each says something of its own, but the stones' text repeats.
  assert.equal(panelsSeen.size, 9 + 6 + 2 + 1);
});

test('a request the desktop town never makes shows a closed book and not an empty frame', () => {
  for (const req of [{ kind: 'about' }, { kind: 'arsenal' }, { kind: 'quests' }, { kind: 'skills', branch: 'x' }, { kind: 'journey', id: 'x' }] as const)
    assert.match(ui.renderPanel(req as Parameters<typeof ui.renderPanel>[0]), /Worn away/);
});

test('no milestone or chest of the desktop town shares an id with the web town’s own', () => {
  const read = (edition: Edition) =>
    entities(edition).flatMap(([, e]) => (e.panel?.kind === 'journey' || e.panel?.kind === 'loot' ? [e.panel.id] : []));
  const theirs = new Set(read(web));
  assert.deepEqual(read(desktop).filter((id) => theirs.has(id)), ['secret']);
});

test('nothing in the desktop town says who made it, where they work or what they studied', async () => {
  const said = JSON.stringify([
    entities(desktop).map(([, e]) => [e.name, e.title, e.subtitle, e.lines, e.panel && ui.renderPanel(e.panel)]),
    Object.values(desktop.areas).map((area) => [area.name, area.subtitle, area.landmarks]),
    desktop.markers.map((m) => [m.name, m.about]),
    ['keyboard', 'gamepad', 'touch'].map((device) => ui.renderHelp(device as Parameters<typeof ui.renderHelp>[0])),
  ]);
  const { texts, names } = await privateDetails();
  const found = [...texts, 'portfolio', 'developer', 'CV'].filter((text) => said.includes(text));
  assert.deepEqual([...found, ...(said.match(names) ?? [])], []);
});
