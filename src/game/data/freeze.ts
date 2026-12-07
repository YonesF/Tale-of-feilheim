/**
 * Runtime deep-freeze helper for balance data tables in src/game/data/.
 * Pure TypeScript with no browser globals so Node tests can import data directly.
 */

export type DeepReadonly<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly (infer U)[]
    ? readonly DeepReadonly<U>[]
    : T extends object
      ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
      : T;

/** Recursively freezes an object and all nested objects/arrays in place. */
export function deepFreeze<T extends object>(value: T): DeepReadonly<T> {
  Object.freeze(value);
  for (const prop of Object.values(value)) {
    if (typeof prop === 'object' && prop !== null && !Object.isFrozen(prop)) {
      deepFreeze(prop as object);
    }
  }
  return value as DeepReadonly<T>;
}
