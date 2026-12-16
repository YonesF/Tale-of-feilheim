/**
 * Tests for the foe registry and both realms' entry lists (T-005, D-025).
 * Runs in Node against the real area builders (`buildWorld()` via a narrow
 * url.ts shim for TD-020, and `buildAurelheim()` directly).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { deepFreeze } from '../src/game/data/freeze.ts';
import { CROW } from '../src/game/data/feilheim.ts';
import { FEILHEIM_FOES, Foe } from '../src/game/combat/foes.ts';
import { KEEPER_FOES } from '../src/game/combat/keepers.ts';
import { CRYPT_NEW_FOES } from '../src/game/combat/crypt-foes.ts';
import { DREAD_FOES } from '../src/game/combat/dreads.ts';
import { HORROR_FOES } from '../src/game/combat/horrors.ts';
import { WRETCH_FOES } from '../src/game/combat/wretches.ts';
import { ROAD_FOES } from '../src/game/combat/road.ts';
import { SINGERS } from '../src/game/combat/vesper.ts';
import { STAR_FOES } from '../src/game/combat/stars.ts';
import { SORENNA_FOE } from '../src/game/combat/sorenna.ts';
import { FoeRegistry, type FoeRegistryEntry, type FoeSpawnContext } from '../src/game/combat/registry.ts';
import type { Box, World } from '../src/game/combat/types.ts';
import type { Renderer } from '../src/game/engine/core.ts';
import { createRng, type Rng } from '../src/game/engine/rng.ts';
import { AURELHEIM_FOES } from '../src/game/aurelheim/foes.ts';
import { buildAurelheim } from '../src/game/aurelheim/world.ts';
import type { AreaDef } from '../src/game/world/types.ts';

const T = 16;
const DEFAULT_CTX: FoeSpawnContext = Object.freeze({ tileSize: T, flags: Object.freeze({}), rng: createRng(1016) });

/**
 * Loads `buildWorld()` in Node by shimming `src/lib/url.ts`, which reads
 * Vite's `import.meta.env.BASE_URL` (TD-020).
 */
async function loadAllAreas(): Promise<AreaDef[]> {
  const hook = registerHooks({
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
    return [...Object.values(buildWorld()), buildAurelheim()];
  } finally {
    hook.deregister();
  }
}

test('every foe placed in any Feilheim or Aurelheim area has a registry entry', async () => {
  const registry = new FoeRegistry(FEILHEIM_FOES);
  registry.registerAll(CRYPT_NEW_FOES);
  registry.registerAll(KEEPER_FOES);
  registry.registerAll(AURELHEIM_FOES);
  registry.registerAll(SINGERS);
  registry.registerAll(ROAD_FOES);
  registry.registerAll(WRETCH_FOES);
  registry.registerAll(DREAD_FOES);
  registry.registerAll(HORROR_FOES);
  registry.registerAll([...STAR_FOES, SORENNA_FOE]);

  const areas = await loadAllAreas();
  assert.ok(areas.length >= 6, 'expected all Feilheim areas plus Aurelheim');

  const placedKinds = new Set<string>();
  for (const area of areas) {
    for (const ent of area.entities) {
      if (ent.kind !== 'foe') continue;
      assert.ok(ent.foe, `foe entity in ${area.id} at (${ent.x}, ${ent.y}) must declare a foe kind`);
      assert.ok(registry.has(ent.foe), `missing registry entry for foe kind "${ent.foe}" in area "${area.id}"`);
      placedKinds.add(ent.foe);
    }
  }
  const expectedKinds = ['skeleton', 'crow', 'ashen-acolyte', 'crypt-wraith', 'oathbound', 'guardian', 'dummy', 'rsword', 'rsent', 'rarch', 'rchamp', 'aldric'];
  for (const kind of expectedKinds) {
    assert.ok(placedKinds.has(kind), `expected known foe kind "${kind}" to be placed in at least one area`);
  }
});

test('every realm entry creates a foe whose kind matches its def and honours spawn context', () => {
  const registry = new FoeRegistry(FEILHEIM_FOES);
  registry.registerAll(CRYPT_NEW_FOES);
  registry.registerAll(KEEPER_FOES);
  registry.registerAll(AURELHEIM_FOES);

  for (const entry of [...FEILHEIM_FOES, ...CRYPT_NEW_FOES, ...AURELHEIM_FOES]) {
    assert.deepEqual(Object.keys(entry.def), ['kind'], `entry def for "${entry.def.kind}" holds only kind`);
    const foe = registry.spawn(entry.def.kind, 320, 192, DEFAULT_CTX);
    assert.ok(foe instanceof Foe, `entry "${entry.def.kind}" must create a Foe`);
    assert.equal(foe.kind, entry.def.kind);
    assert.equal(foe.x, 320);
    assert.equal(foe.y, 192);
  }

  // Crow roam bounds derive from CROW.roamTiles * ctx.tileSize.
  const crow = registry.spawn('crow', 500, 144, { tileSize: 20, flags: {}, rng: createRng(1016) }) as unknown as { x0: number; x1: number };
  assert.equal(crow.x0, 500 - CROW.roamTiles * 20);
  assert.equal(crow.x1, 500 + CROW.roamTiles * 20);

  // Guardian respects ctx.flags.guardian (undefeated vs defeated).
  const undefeated = registry.spawn('guardian', 400, 192, { tileSize: T, flags: { guardian: false }, rng: createRng(1016) });
  const defeated = registry.spawn('guardian', 400, 192, { tileSize: T, flags: { guardian: true }, rng: createRng(1016) });
  assert.ok(undefeated && defeated);
  assert.equal(undefeated.state, 'dormant');
  assert.equal(undefeated.dead, false);
  assert.equal(undefeated.hp, undefeated.maxHp);
  assert.equal(defeated.state, 'defeated');
  assert.equal(defeated.dead, true);
  assert.equal(defeated.hp, 0);
});

test('an unregistered or missing foe kind spawns nothing', () => {
  const registry = new FoeRegistry(FEILHEIM_FOES);
  assert.equal(registry.spawn(undefined, 100, 192, DEFAULT_CTX), null);
  // Aurelheim kinds are absent before Aurelheim registers its entries.
  assert.equal(registry.spawn('rsword', 100, 192, DEFAULT_CTX), null);
  assert.equal(registry.spawn('nonexistent-foe', 100, 192, DEFAULT_CTX), null);
});

test('adding the same entry twice is harmless and a conflicting entry throws', () => {
  const registry = new FoeRegistry(FEILHEIM_FOES);
  // Re-registering identical entries (individual or whole realm list) is a no-op.
  assert.doesNotThrow(() => {
    registry.register(FEILHEIM_FOES[0]);
    registry.registerAll(FEILHEIM_FOES);
  });

  // A different entry object for an already-taken kind throws.
  const duplicate: FoeRegistryEntry = {
    def: { kind: 'skeleton' },
    create: FEILHEIM_FOES[0].create,
  };
  assert.throws(() => registry.register(duplicate), /already registered/);
});

test('a new foe registers with only its own class, data and entry', () => {
  const SHADE_DATA = deepFreeze({ hp: 6, damage: 2 });
  const SHADE_KIND = 'test-shade';

  class TestShade extends Foe {
    readonly kind = SHADE_KIND;
    constructor(x: number, y: number, rng: Rng) {
      super(x, y, rng, SHADE_DATA.hp, 'idle');
      this.damage = SHADE_DATA.damage;
    }
    hurtbox(): Box | null {
      return this.dead ? null : { x: this.x - 5, y: this.y - 20, w: 10, h: 20 };
    }
    update(_dt: number, _w: World): void {}
    draw(_r: Renderer, _camX: number, _camY: number, _time: number): void {}
    hit(dmg: number, _dir: number, _w: World): boolean {
      this.hp -= dmg;
      if (this.hp <= 0) this.dead = true;
      return true;
    }
  }

  const entry: FoeRegistryEntry = Object.freeze<FoeRegistryEntry>({
    def: Object.freeze({ kind: SHADE_KIND }),
    create: (x, y, ctx) => new TestShade(x, y, ctx.rng),
  });

  const registry = new FoeRegistry(FEILHEIM_FOES);
  registry.register(entry);
  assert.equal(registry.has(SHADE_KIND), true);

  const spawned = registry.spawn(SHADE_KIND, 240, 192, DEFAULT_CTX);
  assert.ok(spawned instanceof TestShade);
  assert.equal(spawned.kind, SHADE_KIND);
  assert.equal(spawned.hp, SHADE_DATA.hp);
  assert.equal(spawned.damage, SHADE_DATA.damage);
});

test("spawning rolls each foe's start from ctx.rng in order, never from Math.random()", () => {
  const registry = new FoeRegistry([...FEILHEIM_FOES, ...CRYPT_NEW_FOES, ...AURELHEIM_FOES]);
  // Every foe rolls its idle phase first; a skeleton then rolls its facing and a crow its first wait.
  const expected: Record<string, number> = {
    skeleton: 2,
    crow: 2,
    'ashen-acolyte': 1,
    'crypt-wraith': 1,
    oathbound: 1,
    guardian: 1,
    dummy: 1,
    rsword: 1,
    rsent: 1,
    rarch: 1,
    rchamp: 1,
    aldric: 1,
  };
  assert.deepEqual(registry.kinds().sort(), Object.keys(expected).sort(), 'every registered kind is covered');
  const origRandom = Math.random;
  Math.random = () => {
    throw new Error('a foe rolled Math.random() as it spawned');
  };
  try {
    for (const kind of registry.kinds()) {
      const rolls = [0.4, 0.3];
      let draws = 0;
      const rng: Rng = { next: () => rolls[draws++] ?? assert.fail(`${kind} rolled more than twice`) };
      const foe = registry.spawn(kind, 320, 192, { tileSize: T, flags: {}, rng }) as unknown as { phase: number; facing: number; wait: number; bossPhase: number };
      assert.equal(draws, expected[kind], `${kind} rolls`);
      // King Aldric too: his fight's phase is `bossPhase` (TD-021), so it no longer replaces his roll.
      assert.equal(foe.phase, 4, `${kind} phase`);
      if (kind === 'aldric') assert.equal(foe.bossPhase, 1, 'his fight starts in Phase I');
      if (kind === 'skeleton') assert.equal(foe.facing, -1, 'the second roll (0.3) faces it left');
      if (kind === 'crow') assert.equal(foe.wait, CROW.hover.waitMin + 0.3 * CROW.hover.waitSpan, 'the second roll sets its first wait');
    }
  } finally {
    Math.random = origRandom;
  }
});
