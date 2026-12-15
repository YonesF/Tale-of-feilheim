/**
 * Tests for the world map (T-091, D-068): the atlas (routes, places, discovery, markers, the next step) against
 * the game's real areas, and the map screen's HTML (renderWorldMap, which never touches the DOM) and haze.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import {
  INSETS,
  MAP_H,
  MAP_W,
  MARKERS,
  REGIONS,
  ROUTES,
  UNDERCROFT,
  flagOf,
  found,
  noteDiscovery,
  objective,
  placeOf,
  visibleMarkers,
} from '../src/game/worldmap/atlas.ts';
import { buildAurelheim } from '../src/game/aurelheim/world.ts';
import type { AreaDef } from '../src/game/world/types.ts';

const T = 16;

/**
 * Loads the game's areas and the screen in Node: `src/lib/url.ts` reads Vite's `import.meta.env` (TD-020) and the
 * screen imports its CSS with Vite's `?inline`, so both are shimmed while they load.
 */
async function load() {
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.endsWith('.css?inline')) return { url: 'data:text/javascript,export default ""', shortCircuit: true };
      return nextResolve(specifier, context);
    },
    load(url, context, nextLoad) {
      if (url.endsWith('/src/lib/url.ts')) {
        return {
          format: 'module',
          shortCircuit: true,
          source: "export const BASE_PREFIX = ''; export const PORTFOLIO_URL = ''; export const withBase = (p) => p;",
        };
      }
      return nextLoad(url, context);
    },
  });
  try {
    const { buildWorld } = await import('../src/game/world/areas.ts');
    const screen = await import('../src/game/worldmap/screen.ts');
    const areas: AreaDef[] = [...Object.values(buildWorld()), buildAurelheim()];
    return { areas, screen };
  } finally {
    hook.deregister();
  }
}
const loaded = load();

const inside = (p: readonly [number, number] | null) =>
  p !== null && p[0] >= 0 && p[0] <= MAP_W && p[1] >= 0 && p[1] <= MAP_H;
const inBox = (p: readonly [number, number], b: { x: number; y: number; w: number; h: number }) =>
  p[0] >= b.x && p[0] <= b.x + b.w && p[1] >= b.y && p[1] <= b.y + b.h;

function spawnColsOf(areas: AreaDef[]): Record<string, Record<string, number>> {
  return Object.fromEntries(
    areas.map((a) => [a.id, Object.fromEntries(Object.entries(a.spawns).map(([k, x]) => [k, Math.floor(x / T)]))]),
  );
}

// ── The atlas ──────────────────────────────────────────────────────────

test('every route rises in column and stays on the map', () => {
  for (const [area, route] of Object.entries(ROUTES)) {
    assert.ok(route.length >= 2, `${area} has two anchors or more`);
    for (let i = 0; i < route.length; i++) {
      const [c, x, y] = route[i]!;
      assert.ok(inside([x, y]), `${area} anchor ${i} is on the map`);
      if (i > 0) assert.ok(c > route[i - 1]![0], `${area}: columns rise at anchor ${i}`);
    }
  }
  const u = UNDERCROFT;
  assert.ok(inside([u.x, u.y]) && inside([u.x + u.w, u.y + u.h]), 'the Undercroft is on the map');
  assert.ok(inBox([u.x, u.y], INSETS.beneath) && inBox([u.x + u.w, u.y + u.h], INSETS.beneath), 'the Undercroft is in its inset');
});

test('every marker stands on the map, and the ones beneath or remembered stand in their inset', () => {
  for (const m of MARKERS) {
    const p = placeOf(m.area, m.col, m.row ?? 0);
    assert.ok(inside(p), `${m.id} is on the map`);
    if (m.area === 'crypt' || m.area === 'well') assert.ok(inBox(p!, INSETS.beneath), `${m.id} is in the inset beneath`);
    if (m.area === 'aurelheim') assert.ok(inBox(p!, INSETS.aurelheim), `${m.id} is in Aurelheim's inset`);
    assert.ok(REGIONS.some((r) => r.id === m.region), `${m.id}'s region ${m.region} exists`);
  }
  assert.equal(new Set(MARKERS.map((m) => m.id)).size, MARKERS.length, 'marker ids are unique');
  assert.equal(placeOf('nowhere', 3), null, 'an area the map does not know has no place');
});

test("a marker with a spawn stands at that spawn's column in the game's own areas", async () => {
  const { areas } = await loaded;
  const byId = new Map(areas.map((a) => [a.id as string, a]));
  let checked = 0;
  const off: string[] = [];
  for (const m of MARKERS) {
    if (!m.spawn) continue;
    const a = byId.get(m.area);
    if (!a) continue; // an area the code does not have yet
    const x = a.spawns[m.spawn];
    assert.ok(x !== undefined, `${m.area} has the spawn ${m.spawn} (${m.id})`);
    if (Math.floor(x / T) !== m.col) off.push(`${m.id}: atlas col ${m.col}, ${m.area}:${m.spawn} at col ${Math.floor(x / T)}`);
    checked++;
  }
  assert.ok(checked >= 15, `checked ${checked} spawns`);
  assert.deepEqual(off, [], 'every spawn marker matches its column');
});

test('every travel target names an existing area and spawn', async () => {
  const { areas } = await loaded;
  const byId = new Map(areas.map((a) => [a.id as string, a]));
  for (const m of MARKERS) {
    if (!m.travel) continue;
    const [area, spawn] = m.travel.split(':') as [string, string];
    const a = byId.get(area);
    if (!a) continue; // an area the code does not have yet (it is hidden on the map too)
    assert.ok(spawn in a.spawns, `${m.id} travels to ${area}'s spawn ${spawn}`);
  }
});

test('found(): always for a land with no haze; by its own flag or an older proof otherwise', () => {
  assert.equal(found({}, 'feilheim'), true);
  assert.equal(found({}, 'road'), true);
  assert.equal(found({}, 'nowhere'), true);
  assert.equal(found({}, 'vesper'), false);
  assert.equal(found({ [flagOf('vesper')]: true }, 'vesper'), true);
  assert.equal(found({ maera: true }, 'vesper'), true, 'beating Maera proves Vesperfen');
  assert.equal(found({ guardian: true }, 'crypt'), true, 'beating the Guardian proves the crypt');
  assert.equal(found({ ossuary: true }, 'crypt'), true, 'the ossuary wall broken proves the crypt');
  assert.equal(found({ aurelheimEntered: true }, 'aurelheim'), true);
  assert.equal(found({ guardian: true }, 'well'), false);
});

test('noteDiscovery() sets the region (and the Wildlands) once, and reports the change once', () => {
  const flags: Record<string, boolean> = {};
  assert.equal(noteDiscovery(flags, 'kingdom', 50), false, 'the kingdom needs no discovery');
  assert.deepEqual(flags, {});
  assert.equal(noteDiscovery(flags, 'wilds', 900), true);
  assert.equal(flags[flagOf('wilds')], true);
  assert.equal(flags[flagOf('wilds.s')], true);
  assert.equal(flags[flagOf('wilds.r')], undefined);
  assert.equal(noteDiscovery(flags, 'wilds', 1000), false, 'the same region again is no news');
  assert.equal(noteDiscovery(flags, 'wilds', 10), true, 'the Reach is new');
  assert.equal(flags[flagOf('wilds.r')], true);
  assert.equal(noteDiscovery(flags, 'crypt', 5), true);
  assert.equal(noteDiscovery(flags, 'crypt', 50), false);
  assert.equal(found(flags, 'crypt'), true);
});

test('visibleMarkers() hides undiscovered regions, unmet needs and areas the game lacks', () => {
  const all = new Set(['kingdom', 'hall', 'library', 'guild', 'crypt', 'well', 'wilds', 'vesper', 'stjernheim', 'aurelheim']);
  const fresh = visibleMarkers({}, all).map((m) => m.id);
  for (const id of ['start', 'crypt-door', 'town', 'hall', 'bonfire', 'east']) assert.ok(fresh.includes(id), `${id} shows from the start`);
  for (const id of ['crypt-shrine1', 'guardian', 'mine', 'reach', 'reed', 'au-crossing']) assert.ok(!fresh.includes(id), `${id} is hidden at first`);

  const crypt = visibleMarkers({ [flagOf('crypt')]: true }, all).map((m) => m.id);
  assert.ok(crypt.includes('guardian') && crypt.includes('crypt-shrine1'));
  assert.ok(!crypt.includes('ferry'), 'the ferry needs the Guardian beaten');
  assert.ok(visibleMarkers({ guardian: true }, all).some((m) => m.id === 'ferry'));

  const vesper = visibleMarkers({ [flagOf('vesper')]: true }, all).map((m) => m.id);
  assert.ok(!vesper.includes('reed'), "Vesperfen's places need the Guardian too");

  const every = Object.fromEntries([...REGIONS.map((r) => [flagOf(r.id), true]), ...MARKERS.flatMap((m) => m.needs ?? []).map((f) => [f, true])]);
  const noAu = new Set([...all].filter((a) => a !== 'aurelheim'));
  assert.ok(!visibleMarkers(every, noAu).some((m) => m.area === 'aurelheim'), 'no marker of an area the game lacks');
  assert.equal(visibleMarkers(every, all).length, MARKERS.length, 'everything shows once everything is found');
});

test('objective(): the Guardian, then Maera, then Sorenna, then King Aldric, then nothing', () => {
  assert.equal(objective({})?.marker, 'guardian');
  assert.equal(objective({})?.way, 'crypt-door');
  assert.equal(objective({ guardian: true })?.marker, 'maera');
  assert.equal(objective({ guardian: true })?.way, 'ferry');
  assert.equal(objective({ guardian: true, maera: true })?.marker, 'sorenna');
  assert.equal(objective({ guardian: true, maera: true })?.way, 'memory');
  assert.equal(objective({ guardian: true, maera: true, sorenna: true })?.marker, 'aldric');
  assert.equal(objective({ guardian: true, maera: true, sorenna: true })?.way, 'star-memory');
  assert.equal(objective({ guardian: true, maera: true, sorenna: true, aurelheimCompleted: true }), null);
  // A game without Vesperfen: from the Guardian to the memory.
  assert.equal(objective({ guardian: true }, new Set(['kingdom', 'crypt', 'aurelheim']))?.marker, 'aldric');
  assert.equal(objective({ guardian: true }, new Set(['kingdom', 'vesper']))?.marker, 'maera');
  const steps: Array<Record<string, boolean>> = [{}, { guardian: true }, { guardian: true, maera: true }, { guardian: true, maera: true, sorenna: true }];
  for (const f of steps) {
    const o = objective(f)!;
    assert.ok(MARKERS.some((m) => m.id === o.marker) && MARKERS.some((m) => m.id === o.way), 'both markers exist');
  }
});

// ── The screen ─────────────────────────────────────────────────────────

const ALL_AREAS = new Set(['kingdom', 'hall', 'library', 'guild', 'crypt', 'well', 'wilds', 'vesper', 'stjernheim', 'aurelheim']);
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;
const cardOf = (html: string) => {
  const i = html.indexOf('data-wm-card');
  const j = html.indexOf('class="wm-goal"', i);
  return html.slice(i, j);
};

test('renderWorldMap(): a fresh wanderer sees the kingdom, their own place and an exit, never a hidden region', async () => {
  const { areas, screen } = await loaded;
  const html = screen.renderWorldMap({
    area: 'kingdom', col: 11, row: 0, flags: {}, areas: ALL_AREAS, spawnCols: spawnColsOf(areas), touch: false,
  });
  assert.match(html, /id="g-panel-h"[^>]*>Map of Feilheim</);
  for (const id of ['start', 'crypt-door', 'town', 'smith', 'bonfire', 'east']) assert.match(html, new RegExp(`data-marker="${id}"`));
  for (const id of ['crypt-shrine1', 'guardian', 'ferry', 'mine', 'reach', 'reed', 'maera', 'au-crossing', 'aldric']) {
    assert.doesNotMatch(html, new RegExp(`data-marker="${id}"`), `${id} is not shown`);
  }
  assert.match(html, /data-marker="here"[^>]*data-autofocus/, 'the wanderer is focused first');
  assert.equal(count(html, /data-autofocus/g), 1);
  assert.match(html, /aria-label="Awakening Grounds, Where you wake"/);
  assert.match(html, /class="wm-mark wm-mark--dungeon is-goal"[^>]*data-marker="crypt-door"/, 'the way to the Guardian is ringed');
  assert.match(cardOf(html), /You are here/);
  assert.match(cardOf(html), /The Awakening Grounds/);
  assert.equal(count(html, /data-travel=/g), 0, 'the card of your own place has no travel');
  assert.equal(count(html, /data-exit/g), 1);
  assert.match(html, />Unexplored</);
  assert.doesNotMatch(html, />Vesperfen</, 'an unfound realm is not named');
  // No land under haze is named, a land inside another's haze (the Drowned Mere) included.
  for (const r of REGIONS.filter((x) => !found({}, x.id))) assert.ok(!html.includes(r.name), `${r.name} is not named`);
  assert.ok(!found({}, 'mere') && found({ [flagOf('vesper')]: true }, 'mere'), 'the Mere is found with Vesperfen');
  // West to east: the markers' order in the HTML follows their place on the map.
  const order = [...html.matchAll(/data-marker="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(order.indexOf('start') < order.indexOf('town') && order.indexOf('town') < order.indexOf('east'));
  assert.ok(order.indexOf('here') <= order.indexOf('crypt-door'));
});

test('renderWorldMap(): with no place for the wanderer, the next step is selected and only the card can travel', async () => {
  const { areas, screen } = await loaded;
  const html = screen.renderWorldMap({
    area: 'nowhere', col: 0, row: 0, flags: { guardian: true }, areas: ALL_AREAS, spawnCols: spawnColsOf(areas), touch: true,
  });
  assert.doesNotMatch(html, /data-marker="here"/);
  assert.match(html, /class="wm wm--touch"/);
  // Maera is hidden (Vesperfen is not found yet), so the ring and the focus are on the ferry, the way to her.
  assert.doesNotMatch(html, /data-marker="maera"/);
  assert.match(html, /data-marker="ferry"[^>]*data-autofocus/);
  assert.match(html, /class="[^"]*is-beaten[^"]*" data-marker="guardian"/, 'the beaten Guardian is crossed out');
  assert.equal(count(html, /data-travel=/g), 1);
  assert.match(cardOf(html), /data-travel="crypt:portal"/, 'the travel button is in the card');
  assert.doesNotMatch(html, /<button[^>]*data-marker[^>]*data-travel/);
  assert.match(cardOf(html), /On the way to the next step/);
});

test('renderWorldMap(): everything found and done shows every marker, the realms by name and no haze label', async () => {
  const { areas, screen } = await loaded;
  const flags = Object.fromEntries([...REGIONS.map((r) => [flagOf(r.id), true]), ...MARKERS.flatMap((m) => m.needs ?? []).map((f) => [f, true]), ['aurelheimCompleted', true]]);
  const html = screen.renderWorldMap({ area: 'well', col: 125, row: 61, flags, areas: ALL_AREAS, spawnCols: spawnColsOf(areas), touch: false });
  for (const m of MARKERS) assert.match(html, new RegExp(`data-marker="${m.id}"`));
  assert.doesNotMatch(html, />Unexplored</);
  for (const name of ['Vesperfen', 'The Wildlands', 'Frostfell']) assert.match(html, new RegExp(`>${name}<`));
  assert.match(html, /The tale so far is told/);
  assert.match(cardOf(html), /The Undercroft/);
  assert.match(cardOf(html), /Near Shrine of the Old Mine/);
});

test('renderWorldMap() escapes text and places markers by the game\'s spawn columns', async () => {
  const { screen } = await loaded;
  const html = screen.renderWorldMap({
    area: 'kingdom', col: 0, row: 0, flags: {}, areas: new Set(['kingdom']), spawnCols: { kingdom: { smith: 0 } }, touch: false,
  });
  assert.doesNotMatch(html, /data-marker="hall"/, 'an area the game lacks shows no marker');
  // The smith's spawn is said to be at column 0, so the marker stands where the route starts.
  const [, fx] = html.match(/data-marker="smith" style="--fx:([\d.]+)/) ?? [];
  assert.equal(Number(fx), +(ROUTES.kingdom![0]![1] / MAP_W).toFixed(5));
});

test('fogPixels(): haze over what is not found, none once all is found', async () => {
  const { screen } = await loaded;
  const fresh = screen.fogPixels({});
  assert.equal(fresh.length, MAP_W * MAP_H * 4);
  const alpha = (px: Uint8ClampedArray, x: number, y: number) => px[(y * MAP_W + x) * 4 + 3];
  const wilds = REGIONS.find((r) => r.id === 'wilds')!.fog!.at;
  assert.equal(alpha(fresh, wilds[0], wilds[1]), 255, 'the Wildlands are hazed');
  assert.equal(alpha(fresh, 246, 200), 0, 'the town is clear');
  // Aurelheim's haze covers its whole inset (the palace too) and nothing past the frame.
  const au = INSETS.aurelheim;
  let hazed = 0;
  let all = 0;
  for (let y = au.y + 4; y < au.y + au.h - 4; y++) {
    for (let x = au.x + 4; x < au.x + au.w - 4; x++, all++) if (alpha(fresh, x, y)) hazed++;
  }
  assert.ok(hazed / all > 0.97, `Aurelheim's inset hazed ${((hazed / all) * 100).toFixed(1)}%`);
  for (const [x, y] of [[138, 40], [138, 28], [138, 18], [20, 78]] as const) assert.equal(alpha(fresh, x, y), 255, `(${x},${y}) hazed`);
  const onlyAu = Object.fromEntries(REGIONS.filter((r) => r.id !== 'aurelheim').map((r) => [flagOf(r.id), true]));
  const px = screen.fogPixels(onlyAu);
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const inside = x >= au.x && x < au.x + au.w && y >= au.y && y < au.y + au.h;
      if (!inside) assert.equal(alpha(px, x, y), 0, `haze at (${x},${y}) outside Aurelheim's inset`);
    }
  }
  const every = Object.fromEntries(REGIONS.map((r) => [flagOf(r.id), true]));
  assert.ok(screen.fogPixels(every).every((v, i) => i % 4 !== 3 || v === 0), 'no haze is left');
});

test('glyphPath() draws one rect per run of cells', async () => {
  const { screen } = await loaded;
  assert.equal(screen.glyphPath(['#.##', '....', '####']), 'M0 0h1v1h-1zM2 0h2v1h-2zM0 2h4v1h-4z');
});
