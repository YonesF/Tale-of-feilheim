/**
 * Every boss's bane (T-165), one module each, and the shapes they hurt in told to the arts engine. kits.ts gives each kit
 * its bane as its last art, so the arts before it keep their numbers online.
 */
import { useBane } from '../arts.ts';
import type { Bane } from '../bane.ts';

export const BANE_LIST: readonly Bane[] = Object.freeze([]);

/** By boss. */
export const BANES: Readonly<Record<string, Bane>> = Object.freeze(Object.fromEntries(BANE_LIST.map((b) => [b.kind, b])));
/** By the name their shots carry. */
export const BANE_BY_ID: Readonly<Record<string, Bane>> = Object.freeze(Object.fromEntries(BANE_LIST.map((b) => [b.id, b])));

for (const b of BANE_LIST) useBane(b.id, { hurt: (s, a) => b.hurt(s, a), spent: b.spent, until: b.until ? (s) => b.until!(s) : undefined });
