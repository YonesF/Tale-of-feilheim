import { deepFreeze } from '../../data/freeze.ts';
/** `deepFreeze` that keeps the type it was given, tuples and all. */
export const still = <T extends object>(x: T): T => deepFreeze(x) as T;
