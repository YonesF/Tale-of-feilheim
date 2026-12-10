/**
 * Seeded randomness for gameplay (T-011, D-014). Spawn groups, drops, relic order, the blessing and foe choices
 * draw from one `Rng` that Game creates from its seed, so the same seed and the same inputs play out the same.
 * Cosmetic effects (particles, sound, the idle animation of props) keep calling Math.random().
 * Pure and free of browser globals, so Node tests import it directly.
 */

/** A stream of numbers in [0, 1), drawn the way Math.random() is. */
export interface Rng {
  next(): number;
}

/** Seeds are whole numbers from 0 to 4,294,967,295 (32 bits). */
export const MAX_SEED = 0xffff_ffff;

/**
 * A seeded generator: sfc32, with its four 32-bit state words filled from the seed by splitmix32.
 * The same seed always gives the same sequence, in every browser and in Node.
 */
export function createRng(seed: number): Rng {
  let s = seed >>> 0;
  const split = (): number => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return (z ^ (z >>> 15)) >>> 0;
  };
  let a = split();
  let b = split();
  let c = split();
  let d = split();
  const next = (): number => {
    const t = (((a + b) >>> 0) + d) >>> 0;
    d = (d + 1) >>> 0;
    a = (b ^ (b >>> 9)) >>> 0;
    b = (c + (c << 3)) >>> 0;
    c = ((c << 21) | (c >>> 11)) >>> 0;
    c = (c + t) >>> 0;
    return t / 4294967296;
  };
  // A short warm-up, so neighbouring seeds part ways from the first draw.
  for (let i = 0; i < 12; i++) next();
  return { next };
}

/** A fresh seed for a new game: from crypto.getRandomValues() where it exists, otherwise from Math.random(). */
export function randomSeed(): number {
  const c = globalThis.crypto as Crypto | undefined;
  if (typeof c?.getRandomValues === 'function') return c.getRandomValues(new Uint32Array(1))[0];
  return Math.floor(Math.random() * (MAX_SEED + 1));
}

/** Reads a seed written as a whole number from 0 to 4,294,967,295 (spaces around it are fine); null otherwise. */
export function parseSeed(text: string | null | undefined): number | null {
  const t = (text ?? '').trim();
  if (!/^\d{1,10}$/.test(t)) return null;
  const n = Number(t);
  return n <= MAX_SEED ? n : null;
}
