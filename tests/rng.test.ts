/**
 * Tests for the seeded gameplay randomness (T-011, D-014): createRng() replays a seed exactly, its numbers are pinned
 * so a recorded seed keeps meaning the same game, randomSeed() gives 32-bit seeds, and parseSeed() reads `?seed=`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, MAX_SEED, parseSeed, randomSeed } from '../src/game/engine/rng.ts';

const draw = (seed: number, n: number): number[] => {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => rng.next());
};

test('createRng() replays a seed exactly, and two generators never share state', () => {
  assert.deepEqual(draw(20261210, 1000), draw(20261210, 1000));

  const a = createRng(5);
  const b = createRng(5);
  const fromA = [a.next(), a.next(), a.next()];
  assert.deepEqual([b.next(), b.next(), b.next()], fromA, 'drawing from one generator leaves the other untouched');
  assert.deepEqual(draw(5, 3), fromA);
});

test('createRng() gives the same numbers as when T-011 recorded them, so a seed keeps its game', () => {
  assert.deepEqual(draw(0, 3), [0.1276340070180595, 0.2554530606139451, 0.5167204516474158]);
  assert.deepEqual(draw(42, 3), [0.8907801888417453, 0.4310670436825603, 0.3220651443116367]);
  assert.deepEqual(draw(MAX_SEED, 3), [0.5230384916067123, 0.5021922227460891, 0.47517324006184936]);
  assert.deepEqual(draw(-1, 3), draw(MAX_SEED, 3), 'seeds wrap to 32 bits like `>>> 0`');
});

test('createRng() stays in [0, 1), spreads evenly, and neighbouring seeds part ways from the first draw', () => {
  const rng = createRng(7);
  const tenths = new Array<number>(10).fill(0);
  let sum = 0;
  for (let i = 0; i < 100_000; i++) {
    const x = rng.next();
    assert.ok(x >= 0 && x < 1, `draw ${i} is ${x}`);
    sum += x;
    tenths[Math.floor(x * 10)]++;
  }
  assert.ok(Math.abs(sum / 100_000 - 0.5) < 0.005, `mean ${sum / 100_000}`);
  for (const [i, n] of tenths.entries()) assert.ok(Math.abs(n - 10_000) < 500, `tenth ${i} holds ${n}`);

  const firsts = new Set(Array.from({ length: 100 }, (_, seed) => createRng(seed).next()));
  assert.equal(firsts.size, 100, 'seeds 0–99 all start differently');
});

test('randomSeed() takes a 32-bit seed from crypto.getRandomValues(), or from Math.random() without it', () => {
  for (let i = 0; i < 50; i++) {
    const s = randomSeed();
    assert.ok(Number.isInteger(s) && s >= 0 && s <= MAX_SEED, `seed ${s}`);
  }

  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
  const origRandom = Math.random;
  try {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: {
        getRandomValues: (words: Uint32Array) => {
          words[0] = 3_000_000_000;
          return words;
        },
      },
    });
    Math.random = () => {
      throw new Error('Math.random() must not be used while crypto exists');
    };
    assert.equal(randomSeed(), 3_000_000_000);

    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
    Math.random = () => 0.5;
    assert.equal(randomSeed(), 2_147_483_648);
    Math.random = () => 0.9999999999;
    assert.equal(randomSeed(), MAX_SEED);
  } finally {
    Object.defineProperty(globalThis, 'crypto', original);
    Math.random = origRandom;
  }
});

test('parseSeed() reads whole numbers from 0 to 4,294,967,295 and nothing else', () => {
  assert.equal(parseSeed('0'), 0);
  assert.equal(parseSeed('42'), 42);
  assert.equal(parseSeed(' 7 '), 7);
  assert.equal(parseSeed('007'), 7);
  assert.equal(parseSeed('4294967295'), MAX_SEED);
  for (const text of ['4294967296', '99999999999', '-1', '+1', '1.5', '1e3', '0x10', '', ' ', 'abc', '12abc', null, undefined]) {
    assert.equal(parseSeed(text), null, `${JSON.stringify(text)} is no seed`);
  }
});
