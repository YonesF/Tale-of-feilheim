/**
 * Data-driven foe registry (T-005, D-025).
 * Maps open foe kind ids to stateless `{ def, create }` entries so adding a foe
 * never requires editing Game. Free of browser globals so Node tests import it
 * directly.
 */
import type { FoeKind } from '../world/types.ts';
import type { Foe } from './foes.ts';
import type { Rng } from '../engine/rng.ts';

/** Read-only context passed to foe factories when spawning an area. */
export interface FoeSpawnContext {
  readonly tileSize: number;
  readonly flags: Readonly<Record<string, boolean>>;
  /** A roaming boss is home for certain (the Colosseum, T-146). */
  readonly certain?: boolean;
  /** Gameplay randomness for what a foe rolls as it spawns, such as its idle phase (T-011). */
  readonly rng: Rng;
}

/** Identity descriptor for a registered foe kind (stats stay in src/game/data/). */
export interface FoeDef {
  readonly kind: FoeKind;
}

/** Stateless registry entry: a foe's descriptor and factory function. */
export interface FoeRegistryEntry {
  readonly def: FoeDef;
  create(x: number, y: number, ctx: FoeSpawnContext): Foe;
}

/** Registry mapping foe kind ids to factories, owned by Game or a test harness. */
export class FoeRegistry {
  private readonly entries = new Map<FoeKind, FoeRegistryEntry>();

  constructor(initial?: readonly FoeRegistryEntry[]) {
    if (initial) this.registerAll(initial);
  }

  /**
   * Registers one foe entry. Re-registering the exact same entry object is a
   * no-op; registering a different entry for a kind already taken throws.
   */
  register(entry: FoeRegistryEntry): void {
    const existing = this.entries.get(entry.def.kind);
    if (existing === entry) return;
    if (existing) {
      throw new Error(`Foe kind "${entry.def.kind}" is already registered with a different entry.`);
    }
    this.entries.set(entry.def.kind, entry);
  }

  /** Registers every entry in a realm's list. */
  registerAll(entries: readonly FoeRegistryEntry[]): void {
    for (const entry of entries) this.register(entry);
  }

  get(kind: FoeKind): FoeRegistryEntry | undefined {
    return this.entries.get(kind);
  }

  has(kind: FoeKind): boolean {
    return this.entries.has(kind);
  }

  kinds(): FoeKind[] {
    return [...this.entries.keys()];
  }

  /** Spawns a foe for `kind`, or returns null when `kind` has no entry. */
  spawn(kind: FoeKind | undefined, x: number, y: number, ctx: FoeSpawnContext): Foe | null {
    if (!kind) return null;
    const entry = this.entries.get(kind);
    return entry ? entry.create(x, y, ctx) : null;
  }
}
