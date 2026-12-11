/**
 * Capes bought with souls (T-046, D-038): the owned-capes key, what pressing a cape does, the stall's panel, the
 * stall's frame in the atlas and its place in Feilheim.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { CAPES } from '../src/game/data/looks.ts';
import { FRAMES } from '../src/generated/atlas.ts';
import {
  CAPES_KEY, capeAction, capeRows, loadOwnedCapes, pressCape, renderWardrobe, saveOwnedCapes, type CapeStore,
} from '../src/game/systems/wardrobe.ts';

function memory(initial?: string): CapeStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(CAPES_KEY, initial);
  return { data, get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v) };
}

test('owned capes always include No cape and keep only known ids', () => {
  assert.deepEqual([...loadOwnedCapes(memory())], ['none']);
  assert.deepEqual([...loadOwnedCapes(memory('not json'))], ['none']);
  assert.deepEqual([...loadOwnedCapes(memory('{"mantle":true}'))], ['none']);
  assert.deepEqual([...loadOwnedCapes(memory('["royal", 7, "crown", "mantle", null]'))], ['none', 'royal', 'mantle']);
});

test('saving writes the owned capes in shop order, without No cape, and loads back the same', () => {
  const s = memory();
  saveOwnedCapes(new Set(['none', 'royal', 'mantle']), s);
  assert.equal(s.data.get(CAPES_KEY), '["mantle","royal"]');
  assert.deepEqual([...loadOwnedCapes(s)].sort(), ['mantle', 'none', 'royal']);
});

test('the key lives outside the save, so a New game never touches it', () => {
  assert.equal(CAPES_KEY, 'capes');
  assert.ok(!CAPES_KEY.startsWith('adventure'), 'save keys and their backups start with "adventure"');
});

test('each row says what pressing it would do', () => {
  const rows = capeRows(new Set(['none', 'long']), 90, 'long');
  assert.deepEqual(rows.map((r) => [r.cape.id, r.state]), [
    ['none', 'owned'], ['mantle', 'buy'], ['long', 'worn'], ['tattered', 'buy'], ['ember', 'poor'], ['royal', 'poor'],
  ]);
  assert.deepEqual(rows.map(capeAction), ['Take off', 'Buy and wear · 30 souls', 'Wearing', 'Buy and wear · 90 souls', '140 souls', '220 souls']);
  assert.equal(capeRows(new Set(['none']), 0, 'none')[0].state, 'worn');
});

test('pressing wears an owned cape, buys an affordable one at its price, and refuses the rest', () => {
  const owned = new Set(['none', 'mantle']);
  assert.deepEqual(pressCape('mantle', owned, 0), { kind: 'wear', cape: CAPES[1] });
  assert.deepEqual(pressCape('none', owned, 0), { kind: 'wear', cape: CAPES[0] });
  assert.deepEqual(pressCape('long', owned, 60), { kind: 'buy', cape: CAPES[2], souls: 0 });
  assert.deepEqual(pressCape('royal', owned, 219), { kind: 'poor', cape: CAPES[5], short: 1 });
  assert.deepEqual(pressCape('crown', owned, 999), { kind: 'unknown' });
});

test('the panel marks the worn cape, locks what is too dear, and escapes its note', () => {
  const rows = capeRows(new Set(['none', 'mantle']), 1, 'mantle');
  const html = renderWardrobe(rows, 1, undefined, '<b>');
  assert.match(html, /You carry <strong>1 soul<\/strong>/);
  assert.match(html, /data-cape="mantle" data-state="worn" aria-current="true" data-autofocus>/);
  assert.equal(html.match(/aria-disabled="true"/g)?.length, 4, 'the four capes dearer than 1 soul are locked');
  assert.match(html, /data-cape="none" data-state="owned">/);
  assert.match(html, /&lt;b&gt;/);
  assert.ok(!html.includes('<b>'));
  const focused = renderWardrobe(rows, 1, 'royal');
  assert.match(focused, /data-cape="royal" data-state="poor" aria-disabled="true" data-autofocus>/);
  assert.equal(focused.match(/data-autofocus/g)?.length, 1);
});

test('the stall has a row of its own: every other frame ends above it or starts below it', () => {
  const stall = FRAMES['prop.capestall.0'];
  assert.ok(stall, 'prop.capestall.0 is in the atlas');
  assert.deepEqual(stall.slice(2), [44, 42]);
  for (const [name, f] of Object.entries(FRAMES)) {
    if (name !== 'prop.capestall.0') assert.ok(f[1] + f[3] < stall[1] || f[1] > stall[1] + stall[3], `${name} reaches the stall's row`);
  }
});

test('the stall stands on flat ground in Feilheim, clear of its neighbours, with a way to travel to it', async () => {
  // buildWorld() reads Vite's BASE_URL through src/lib/url.ts, as in foe-registry.test.ts.
  const hook = registerHooks({
    load(url, context, nextLoad) {
      if (url.endsWith('/src/lib/url.ts')) {
        return { format: 'module', shortCircuit: true, source: "export const BASE_PREFIX = ''; export const PORTFOLIO_URL = ''; export const withBase = (p) => p;" };
      }
      return nextLoad(url, context);
    },
  });
  try {
    const { buildWorld, T } = await import('../src/game/world/areas.ts');
    const k = buildWorld().kingdom;
    const stalls = k.entities.filter((e) => e.kind === 'stall');
    assert.equal(stalls.length, 1);
    const s = stalls[0];
    assert.equal(s.sprite, 'prop.capestall');
    const [, , w] = FRAMES['prop.capestall.0'];
    const left = s.x - w / 2;
    const right = s.x + w / 2;
    for (let c = Math.floor(left / T); c <= Math.floor(right / T); c++) {
      assert.equal(k.tiles.findIndex((row) => row[c] !== '.'), Math.round(s.y / T), `column ${c} is not level with the stall`);
    }
    for (const e of k.entities) {
      if (e === s || e.kind === 'trigger' || !e.sprite) continue;
      const f = FRAMES[`${e.sprite}.0`] ?? FRAMES[e.sprite];
      if (!f) continue;
      assert.ok(e.x + f[2] / 2 <= left || e.x - f[2] / 2 >= right, `${e.sprite} at ${e.x} overlaps the stall`);
    }
    assert.ok(Math.abs(k.spawns.cloakwright - s.x) <= 2 * T, 'the map lands the wanderer beside the stall');
  } finally {
    hook.deregister();
  }
});
