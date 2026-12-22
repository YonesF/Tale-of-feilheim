/**
 * The stored achievements (`yf:ach`, SAVE-6): any value, even valid JSON of the wrong kind, must let the module load,
 * since the title screen imports it at start-up. Each case imports a fresh copy of the module over its own storage.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

let fresh = 0;
async function loadWith(raw: string | null): Promise<typeof import('../src/scripts/achievements.ts')> {
  const data = new Map<string, string>();
  if (raw !== null) data.set('yf:ach', raw);
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
  return import(`../src/scripts/achievements.ts?case=${fresh++}`);
}

test('a yf:ach that is not a list of strings neither throws nor counts as achievements', async () => {
  for (const raw of ['{}', '7', 'true', '"awakened"', 'null', 'not json', null]) {
    const m = await loadWith(raw);
    assert.equal(m.unlockedCount(), 0, `yf:ach = ${raw}`);
  }
});

test('a stored list keeps its strings and skips anything else', async () => {
  const m = await loadWith('["a", 7, null, "b", {"c":1}]');
  assert.equal(m.unlockedCount(), 2);
});
