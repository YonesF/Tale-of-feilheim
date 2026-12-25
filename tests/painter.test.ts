/**
 * The world painter's primitives (T-059, D-051): the same for everyone, every time, and never the game's dice. The land
 * they paint is pinned in tests/wilds.test.ts; the Undercroft they were first made for left the game in D-148.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_SEED, fbm, hash32, noise, rand01 } from '../src/game/world/paint.ts';

test('the painter is the same every time and never rolls the game dice', () => {
  const real = Math.random;
  Math.random = () => {
    throw new Error('the painter must not use Math.random');
  };
  try {
    assert.equal(WORLD_SEED, 0x5eedf311, 'another seed is another world');
    assert.equal(hash32(WORLD_SEED, 3, 4, 5), hash32(WORLD_SEED, 3, 4, 5));
    assert.notEqual(hash32(WORLD_SEED, 3, 4, 5), hash32(WORLD_SEED, 3, 4, 6), 'each layer has its own salt');
    for (let i = 0; i < 200; i++)
      for (const v of [rand01(WORLD_SEED, i, 7, 1), noise(WORLD_SEED, 1, i * 0.37, 3.25, 8, 8), fbm(WORLD_SEED, 2, i, 50, 30, 13)]) assert.ok(v >= 0 && v < 1, String(v));
  } finally {
    Math.random = real;
  }
});
