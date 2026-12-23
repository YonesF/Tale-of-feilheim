/**
 * Node tests (T-170) for the carved scenery: every solid tile of every place is cut from a block that exists, chunks
 * meet without a seam, a dug tile changes nothing outside what is repainted, every fixture has its picture inside the
 * sheet, and the far scenes and the towns' fronts keep their places.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENERY } from '../src/generated/scenery.ts';
import { ambience, hasWall, layMass, lays, massOf, REACH } from '../src/game/world/scenery.ts';
import { drawDrips, drawHung, survey } from '../src/game/world/life.ts';
import { fixture, picture, sunFixture, takeTurns } from '../src/game/world/fixtures.ts';
import { paintScene, sceneAt, SCENES, STONE, type SceneKind } from '../src/game/world/road-scenes.ts';
import { BIOMES } from '../src/game/world/wilds.ts';
import { HAVENS, services } from '../src/game/world/havens.ts';
import type { AreaDef } from '../src/game/world/types.ts';
import { RINGS } from '../src/game/data/colosseum.ts';
import { VIGILS } from '../src/game/data/vigils.ts';
import { town } from '../scripts/art/scenery/towns.ts';

const T = 16;
// areas.ts reads Vite's import.meta.env through lib/url.ts (TD-020).
const hook = registerHooks({
  load: (url, context, next) => (url.endsWith('/src/lib/url.ts') ? { format: 'module', shortCircuit: true, source: "export const BASE_PREFIX = ''; export const PORTFOLIO_URL = ''; export const withBase = (p) => p;" } : next(url, context)),
});
const { buildWorld } = await import('../src/game/world/areas.ts');
hook.deregister();
const world = buildWorld() as Record<string, AreaDef>;
const DELVES = ['barrow', 'cellar', 'cradle', 'foundry', 'hush', 'moonwell', 'oubliette', 'rootvault', 'undercrown'] as const;

type Op = readonly [x: number, y: number, w: number, h: number, what: string];
/** A canvas that only writes down what it is asked for. */
function ink(): { g: CanvasRenderingContext2D; ops: Op[] } {
  const ops: Op[] = [];
  const g = {
    fillStyle: '', globalCompositeOperation: 'source-over', globalAlpha: 1,
    drawImage(_: unknown, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w: number, h: number) { ops.push([x, y, w, h, `${sx},${sy},${sw},${sh},${g.globalCompositeOperation}`]); },
    fillRect(x: number, y: number, w: number, h: number) { ops.push([x, y, w, h, String(g.fillStyle)]); },
  };
  return { g: g as unknown as CanvasRenderingContext2D, ops };
}
const SHEET = {} as HTMLImageElement;
const lay = (a: AreaDef, c0: number, r0: number, c1: number, r1: number): Op[] => { const { g, ops } = ink(); layMass(g, SHEET, a, c0, r0, c1, r1); return ops; };
const within = (ops: Op[], c0: number, r0: number, c1: number, r1: number) => ops.filter(([x, y, w, h]) => x < c1 * T && x + w > c0 * T && y < r1 * T && y + h > r0 * T);
/** A column with ground in it, for each place a different one. */
const PLACES: ReadonlyArray<readonly [string, number, number]> = [['crypt', 72, 0], ['wilds', 392, 32], ['wilds', 2032, 40], ['well', 120, 60], ['moonwell', 20, 4], ['foundry', 16, 0], ['hartgate', 8, 8]];

test('every solid tile is cut from a block on the sheet, and each place from its own', () => {
  const ids = SCENERY.mass.ids as readonly string[];
  const generic: string[] = [];
  for (const [name, a] of Object.entries(world)) {
    const used = new Set<string>();
    for (let r = 0; r < a.rows; r++)
      for (let c = 0; c < a.cols; c += a.cols > 2000 ? 7 : 1) {
        const ch = a.tiles[r][c];
        if (!lays(ch)) continue;
        const m = massOf(a, c, ch, r);
        assert.ok(Number.isInteger(m) && m >= 0 && m < ids.length, `${name} ${c},${r} "${ch}"`);
        used.add(ids[m]);
      }
    // The Colosseum's sand and wall are painted whole in colosseum-art.ts.
    if (name !== 'crypt' && name !== 'colosseum' && used.has('crypt')) generic.push(name);
  }
  assert.deepEqual(generic, [], 'places that fell back to the crypt\'s stone');
  for (const b of BIOMES) assert.ok(ids.includes(b.id), `land "${b.id}" has no ground of its own`);
});

test('chunks meet without a seam', () => {
  for (const [id, c, r] of PLACES) {
    const a = world[id];
    const whole = lay(a, c - 4, r - 4, c + 36, r + 36);
    for (const [c0, r0] of [[c, r], [c + 16, r], [c, r + 16]] as const) {
      if (r0 >= a.rows) continue;
      const c1 = Math.min(a.cols, c0 + 16), r1 = Math.min(a.rows, r0 + 16);
      assert.deepEqual(within(lay(a, c0, r0, c1, r1), c0, r0, c1, r1), within(whole, c0, r0, c1, r1), `${id} at ${c0},${r0}`);
    }
  }
});

test('a dug tile changes nothing outside what is repainted', () => {
  for (const [id, c0, r0] of PLACES) {
    const a = world[id];
    let r = r0;
    while (r < a.rows - 2 && !lays(a.tiles[r][c0 + 12])) r++;
    const c = c0 + 12;
    const dug = { ...a, tiles: a.tiles.map((row, i) => (i === r + 1 ? row.slice(0, c) + '.' + row.slice(c + 1) : row)) };
    const count = (ops: Op[]) => { const m = new Map<string, number>(); for (const o of ops) { const k = o.join('|'); m.set(k, (m.get(k) ?? 0) + 1); } return m; };
    const before = count(lay(a, c - 14, r - 14, c + 15, r + 15)), after = count(lay(dug, c - 14, r - 14, c + 15, r + 15));
    let changed = 0;
    for (const k of new Set([...before.keys(), ...after.keys()])) {
      if (before.get(k) === after.get(k)) continue;
      changed++;
      const [x, y, w, h] = k.split('|').map(Number);
      assert.ok(x >= (c - REACH) * T && x + w <= (c + REACH + 1) * T && y >= (r + 1 - REACH) * T && y + h <= (r + 2 + REACH) * T, `${id}: ${k} changed too far from ${c},${r + 1}`);
    }
    assert.ok(changed > 0, id);
  }
});

test('no painting of the ground lies beside itself', () => {
  const a = world.wilds;
  const r = a.rows - 9 - (a.rows % 8);
  let pairs = 0;
  let last = '';
  for (let c = 0; c < 2400; c += 8) {
    if (!lays(a.tiles[r][c]) || !lays(a.tiles[r - 1][c])) { last = ''; continue; }
    const body = lay(a, c, r, c + 1, r + 1).find(([x, y, w, h, what]) => x === c * T && y === r * T && w === T && h === T && what.endsWith('source-over'))![4];
    if (last) { pairs++; assert.notEqual(body, last, `columns ${c - 8} and ${c}`); }
    last = body;
  }
  assert.ok(pairs > 100, `only ${pairs} pairs looked at`);
});

test('every fixture in the world has its picture', () => {
  // Drawn by the renderer itself, moving or lit in ways a still picture cannot be.
  const own = new Set(['prop.blade', 'prop.trophy', 'prop.crow', 'prop.wisp', 'prop.medal', 'prop.scroll', 'prop.flask', 'prop.chain']);
  const missing = new Set<string>();
  for (const [name, a] of Object.entries(world))
    for (const e of a.entities) {
      if (!e.sprite?.startsWith('prop.') || own.has(e.sprite)) continue;
      for (const state of [{}, { lit: true }, { read: true }, { opened: true }]) if (!fixture({ ...e, phase: 0.4, ...state }, 1.7, name, a.biomes?.[Math.floor(e.x / T)])) missing.add(`${name}: ${e.kind} ${e.sprite}`);
    }
  assert.deepEqual([...missing], []);
});

test('two of a kind side by side are cut differently', () => {
  const row = [40, 8, 24, 72].map((x) => ({ kind: 'decor' as const, sprite: 'prop.bush', x, y: 0, phase: 0 }));
  const turns = takeTurns(row);
  const seen = [...row].sort((a, b) => a.x - b.x).map((e) => fixture(e, 0, 'wilds', 'f', turns.get(e)));
  assert.deepEqual(seen, ['prop.bush.ash.0', 'prop.bush.ash.1', 'prop.bush.ash.0', 'prop.bush.ash.1']);
});

test('the pictures lie inside their sheets and never on one another', () => {
  const sheets = { props: SCENERY.props, walls: SCENERY.walls, sun: SCENERY.sun, star: SCENERY.star, life: SCENERY.life, cities: SCENERY.cities, ...SCENERY.lands };
  for (const [key, s] of Object.entries(sheets) as unknown as Array<[string, { w: number; h: number; at: Record<string, readonly number[]> }]>) {
    const all = Object.entries(s.at);
    for (const [name, [x, y, w, h, ax]] of all) assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= s.w && y + h <= s.h && ax >= 0 && ax <= w, `${key} ${name}`);
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) {
        const [a, p] = all[i], [b, q] = all[j];
        assert.ok(p[0] + p[2] <= q[0] || q[0] + q[2] <= p[0] || p[1] + p[3] <= q[1] || q[1] + q[3] <= p[1], `${a} on ${b}`);
      }
  }
  for (const [n, frames] of [['fire', 8], ['torch', 6], ['lamp', 6], ['way', 8], ['flame', 6]] as const) for (let i = 0; i < frames; i++) assert.ok(picture(`${n}.${i}`), `${n}.${i}`);
  for (const d of DELVES) assert.ok(hasWall(d), `no wall behind ${d}`);
  for (const v of Object.keys(VIGILS)) assert.ok(hasWall(`arcade.${v}`), `no arcade over ${v}`);
  RINGS.forEach((_, n) => assert.ok(hasWall(`hallbay${n}`), `no bay for ring ${n}`));
  assert.ok(hasWall('hallend') && picture('hall.door.0'));
});

test('the crypt\'s air changes little by little', () => {
  let last = ambience(world.crypt, 0)!;
  for (let c = 1; c < world.crypt.cols; c++) {
    const now = ambience(world.crypt, c)!;
    assert.ok(now.keep > 0.5 && now.keep <= 1);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(now.shade[i] - last.shade[i]) <= 3, `shade jumps at column ${c}`);
    assert.ok(Math.abs(now.keep - last.keep) < 0.03 && Math.abs(now.mist - last.mist) < 0.08, `air jumps at column ${c}`);
    last = now;
  }
});

test('the far scenes stand on the ground, every land has some, and the same numbers give the same ruin', () => {
  const rand = (n: number) => () => ((n = Math.imul(n ^ (n >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 2 ** 32;
  for (const b of BIOMES) assert.ok(SCENES[b.id]?.every((l) => l.length > 0), `nothing far off in "${b.id}"`);
  for (const b of BIOMES) for (const layer of [1, 2] as const) for (let k = -9; k < 9; k++)
    assert.notEqual(sceneAt(b.id, layer, k), sceneAt(b.id, layer, k + 1), `two alike side by side in "${b.id}"`);
  const kinds = new Set<SceneKind>(Object.values(SCENES).flat(2));
  for (const kind of kinds)
    for (const [k, seed] of [[0.55, 3], [1, 11], [1.7, 29]] as const) {
      const s = paintScene(kind, k, rand(seed));
      assert.deepEqual(s.m, paintScene(kind, k, rand(seed)).m, `${kind} is not the same twice`);
      let foot = 0, all = 0;
      for (let i = 0; i < s.m.length; i++) if (s.m[i]) { all++; if (i < s.w && s.m[i] === STONE) foot++; }
      assert.ok(foot >= 4 * k, `${kind} × ${k} hangs in the air`);
      assert.ok(all > 150 * k * k, `${kind} × ${k} is hardly there`);
    }
});

test('the towns\' fronts keep the doors, flues and lamp shelf haven-art lights', () => {
  HAVENS.forEach((id, n) => {
    const fronts = Object.fromEntries(town(id).map((p) => [p.name, p.img]));
    for (const s of [...services, 'arch']) assert.ok(picture(`town.${id}.${s}`) && fronts[`town.${id}.${s}`], `${id} ${s}`);
    const smith = fronts[`town.${id}.smith`];
    const solid = (x: number, y: number) => smith.data[(y * smith.w + x) * 4 + 3] > 0;
    for (let i = 0; i < 3; i++) {
      // The street's ground is row 192, and smoke rises from row 72 on.
      const x = smith.w / 2 + 19 + i * 15, y = smith.h - 1 - 120 + ((i + n) % 3) * 16;
      assert.ok(solid(x, y + 3), `${id}: no flue ${i} under its smoke`);
    }
  });
});

test('every land has its verge, its trees and its stones, and every vigil its own city', () => {
  const lands = new Set(SCENERY.lands.flatMap((s) => Object.keys(s.at)));
  const life = SCENERY.life.at as unknown as Record<string, readonly number[]>;
  for (const { id } of BIOMES) {
    for (const k of ['verge.', 'tree.', 'rock.']) assert.ok([...lands].some((n) => n === k + id || n.startsWith(`${k}${id}.`)), `no ${k}${id}`);
    for (const cut of [0, 1]) for (let bend = 0; bend < 5; bend++) assert.ok(`tuft.${id}.${cut}.${bend}` in life, `no grass ${id} ${cut} ${bend}`);
  }
  for (const v of Object.keys(VIGILS)) assert.ok(`city.${v}` in SCENERY.cities.at, `no city beyond ${v}`);
});

test('every fixture of Aurelheim has its picture at any moment', () => {
  const sun = SCENERY.sun.at as unknown as Record<string, readonly number[]>;
  for (const s of ['au.fountain', 'au.banner', 'au.statue-king', 'au.throne', 'au.stall']) for (let t = 0; t < 4; t += 0.13) {
    const key = sunFixture(s, t, 1.7);
    assert.ok(key && key in sun, `${s} at ${t}: ${key}`);
  }
});

test('every shop has its room, and its flames burn inside it', () => {
  const at = SCENERY.shops.at as unknown as Record<string, readonly number[]>;
  const flames = SCENERY.shops.flames as unknown as Record<string, ReadonlyArray<readonly number[]>>;
  for (const h of HAVENS) for (const s of services) {
    const room = at[`${h}.${s}`];
    // Every room is the whole of its area: 26 tiles by 15.
    assert.ok(room && room[0] + 26 * T <= SCENERY.shops.w && room[1] + 15 * T <= SCENERY.shops.h, `no room for ${h}.${s}`);
    for (const [x, y] of flames[`${h}.${s}`]) assert.ok(x > 0 && x < 26 * T && y > 0 && y < 15 * T, `${h}.${s} burns outside itself at ${x},${y}`);
  }
});

test('what hangs, hangs from whole stone with free air under it, and never over a thing of the game', () => {
  const life = SCENERY.life.at as unknown as Record<string, readonly number[]>;
  let hung = 0;
  for (const a of Object.values(world)) {
    if (a.id === 'aurelheim') continue;
    for (const o of survey(a).hung) {
      hung++;
      const p = life[o.key];
      assert.ok(p, `no picture ${o.key}`);
      for (let k = 0; k * T < p[3]; k++) assert.match(a.tiles[o.r + k][o.c], /[.:]/, `${o.key} in ${a.id} at ${o.c} runs into the ground`);
      for (const e of a.entities) assert.ok(Math.abs(e.x - o.x) >= 22 || e.y <= o.y || e.y - 44 >= o.y + p[3], `${o.key} in ${a.id} at ${o.c} hangs in the way of ${e.kind}`);
    }
  }
  assert.ok(hung > 40, `only ${hung} things hang in the whole world`);
});

test('hung things and water stand still when the clock does', () => {
  const a = world.crypt;
  const at = (t: number, draw: 'hung' | 'drips') => { const { g, ops } = ink(); if (draw === 'hung') drawHung(g, SHEET, a, 0, 0, 1200, 240, t); else drawDrips(g, a, 0, 0, 1200, 240, t); return ops; };
  assert.ok(at(0, 'hung').length > 0);
  assert.deepEqual(at(0, 'hung'), at(0, 'hung'));
  assert.notDeepEqual(at(1.3, 'hung'), at(0, 'hung'));
  assert.equal(at(0, 'drips').length, 0);
});
