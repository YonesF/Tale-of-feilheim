/**
 * A foe as a message (T-143). Every foe is a class of its own with its own timers and marks, so instead of naming each
 * field, what a foe holds in plain numbers, words, lists and records is sent as it stands, and laid over the same kind
 * of foe at the other end, which then draws and strikes exactly alike. Its functions, sets and the frozen balance tables
 * it points to are left out: the other game has those already.
 */
import type { Foe } from '../combat/foes.ts';

type Plain = number | string | boolean | null | Plain[] | { [k: string]: Plain };
export type Packed = { [k: string]: Plain };

/**
 * Never sent: the kind is sent apart, these never change after birth, and a boss's arts are told of one by one (T-151).
 * `spent` marks a blow that has struck: each game keeps its own, or a blow that found one of you would pass through the
 * rest (T-180).
 */
const SKIP = new Set(['kind', 'maxHp', 'phase', 'home', 'origin', 'near', 'arsenal', 'spent']);
const NAME = /^[a-zA-Z_]\w*$/;

const isPlain = (v: object): boolean => {
  const p = Object.getPrototypeOf(v) as unknown;
  return p === Object.prototype || p === null;
};

function pack(v: unknown, depth: number): Plain | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 100) / 100 : undefined;
  if (typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v !== 'object' || depth > 4 || Object.isFrozen(v)) return undefined;
  if (Array.isArray(v)) {
    if (v.length > 64) return undefined;
    const out: Plain[] = [];
    for (const x of v) {
      const p = pack(x, depth + 1);
      if (p === undefined) return undefined;
      out.push(p);
    }
    return out;
  }
  if (!isPlain(v)) return undefined;
  const out: { [k: string]: Plain } = {};
  for (const [k, x] of Object.entries(v)) {
    const p = pack(x, depth + 1);
    if (p !== undefined) out[k] = p;
  }
  return out;
}

export function packFoe(f: Foe): Packed {
  const out: Packed = {};
  for (const [k, v] of Object.entries(f)) {
    if (SKIP.has(k)) continue;
    const p = pack(v, 0);
    if (p !== undefined) out[k] = p;
  }
  return out;
}

/** Lays a message over `f`: only fields it already has, and never over a function or something of another sort. */
export function applyFoe(f: Foe, data: unknown): void {
  if (!data || typeof data !== 'object') return;
  const into = f as unknown as Record<string, unknown>;
  // A new blow may strike again.
  const { state, t } = data as Packed;
  if (into.spent === true && (state !== into.state || (typeof t === 'number' && t < f.t - 0.05))) into.spent = false;
  for (const [k, v] of Object.entries(data)) {
    if (SKIP.has(k) || !NAME.test(k) || !Object.hasOwn(into, k)) continue;
    const now = into[k];
    if (typeof now === 'function') continue;
    if (typeof now === 'object' && now !== null && Object.isFrozen(now) && v !== null && typeof v === 'object') continue;
    // A number stays a number and a word a word; what was empty may become anything plain, and the other way round.
    if (now !== null && now !== undefined && v !== null && typeof now !== typeof v) continue;
    if (typeof now === 'number' && v === null) continue;
    // A list stays a list and a record a record: a foe that walks its list each frame would throw on a record (NET-6).
    if (now !== null && now !== undefined && v !== null && Array.isArray(now) !== Array.isArray(v)) continue;
    into[k] = v;
  }
}
