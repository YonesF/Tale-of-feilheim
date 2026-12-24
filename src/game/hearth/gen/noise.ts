/**
 * The generator's own dice (T-176). A world is made once and its seed shared between friends, so nothing here may ever
 * change: the scenery's helpers may, which is why they are not used.
 */
export function mix(seed: number, a: number, b: number, salt: number): number {
  let h = (seed ^ Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}
export const unit = (seed: number, a: number, b: number, salt: number): number => mix(seed, a, b, salt) / 4294967296;
const ease = (t: number) => t * t * (3 - 2 * t);
/** Smooth value noise, 0 to 1, one feature every `sx` by `sy` cells. */
export function vnoise(seed: number, salt: number, x: number, y: number, sx: number, sy: number): number {
  const u = x / sx;
  const v = y / sy;
  const a = Math.floor(u);
  const b = Math.floor(v);
  const fu = ease(u - a);
  const fv = ease(v - b);
  const n00 = unit(seed, a, b, salt);
  const n10 = unit(seed, a + 1, b, salt);
  const n01 = unit(seed, a, b + 1, salt);
  const n11 = unit(seed, a + 1, b + 1, salt);
  return (n00 + (n10 - n00) * fu) * (1 - fv) + (n01 + (n11 - n01) * fu) * fv;
}
export function vfbm(seed: number, salt: number, x: number, y: number, sx: number, sy: number, octaves: number): number {
  let sum = 0;
  let amp = 1;
  let all = 0;
  for (let o = 0; o < octaves; o++) {
    sum += vnoise(seed, salt + o * 101, x, y, Math.max(1.01, sx / (1 << o)), Math.max(1.01, sy / (1 << o))) * amp;
    all += amp;
    amp *= 0.5;
  }
  return sum / all;
}
export interface Dice {
  next(): number;
  /** Whole number from a to b, both included. */
  int(a: number, b: number): number;
  chance(p: number): boolean;
  pick<T>(list: readonly T[]): T;
  shuffle<T>(list: T[]): T[];
}
/** A stream of its own for every part of the work, so that changing one part leaves the others as they were. */
export function dice(seed: number, name: string): Dice {
  let h = seed >>> 0;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193) >>> 0;
  let s = h || 1;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (a: number, b: number) => a + Math.floor(next() * (b - a + 1));
  return {
    next, int,
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)]!,
    shuffle: (list) => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [list[i], list[j]] = [list[j]!, list[i]!]; } return list; },
  };
}
/** What somebody typed as a seed: digits are the number itself, words become one. */
export function seedOf(text: string): number {
  const t = text.trim();
  if (/^\d{1,10}$/.test(t) && Number(t) < 4294967296) return Number(t) >>> 0;
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0;
  return h >>> 0;
}
