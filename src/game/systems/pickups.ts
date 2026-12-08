/**
 * Pickups, drops and breakable urns (T-024, D-028): owns souls, ember flasks
 * and relics behind a narrow, Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim.
 */
import type { Body } from '../engine/physics.ts';
import type { Feel } from '../engine/feel.ts';
import { BLESSINGS, RELIC_IDS } from '../data/relics.ts';
import { DROPS } from '../data/drops.ts';
import type { PlayerCombat } from './combat.ts';
import type { SaveV1 } from './save.ts';
import type { Sfx } from '../../scripts/sound.ts';

export interface Pickup {
  kind: 'soul' | 'flask' | 'relic';
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  id?: string;
  taken: boolean;
}

/** Side-effect and live game-state host provided by Game (stubbed in Node tests). */
export interface LootHost {
  sfx(name: Sfx): void;
  burst(x: number, y: number, n: number, colors: readonly string[], speed: number, kind?: 1 | 3 | 4, life?: number): void;
  emitParticle(x: number, y: number, vx: number, vy: number, life: number, color: string, size?: number, kind?: 0 | 1 | 2 | 3 | 4): void;
  showTitle(title: string, subtitle: string): void;
  unlockRelicsAchievement(): void;
  groundAt(x: number, y: number): boolean;
  readonly time: number;
  hasSoulsBlessing(): boolean;
  readonly maxHp: number;
  hasRelic(id: string): boolean;
  writeSave(): void;
}

export class Loot {
  readonly body: Body;
  readonly combat: PlayerCombat;
  readonly feel: Feel;
  readonly save: SaveV1;
  readonly tileSize: number;
  readonly host: LootHost;

  /** Active and recently collected pickups (assignable for compaction and harness setup). */
  pickups: Pickup[] = [];

  constructor(body: Body, combat: PlayerCombat, feel: Feel, save: SaveV1, tileSize: number, host: LootHost) {
    this.body = body;
    this.combat = combat;
    this.feel = feel;
    this.save = save;
    this.tileSize = tileSize;
    this.host = host;
  }

  /** Clears pickups when building an area (preserves BUG-005 / T-019 semantics). */
  clearForArea(): void {
    this.pickups = [];
  }

  /** Places a stationary area flask ready for immediate collection (t = 1). */
  placeFlask(x: number, y: number): void {
    this.pickups.push({ kind: 'flask', x, y, vx: 0, vy: 0, t: 1, taken: false });
  }

  /** Spawns souls (doubled under Blessing of Souls, then capped) and rolls an optional flask. */
  drop(x: number, y: number, souls: number, flaskChance: number): void {
    const n = Math.min(DROPS.maxSoulsPerDrop, this.host.hasSoulsBlessing() ? souls * BLESSINGS.souls.soulDropMultiplier : souls);
    for (let i = 0; i < n; i++)
      this.pickups.push({ kind: 'soul', x, y, vx: (Math.random() - 0.5) * 130, vy: -60 - Math.random() * 100, t: 0, taken: false });
    if (Math.random() < flaskChance) this.pickups.push({ kind: 'flask', x, y, vx: (Math.random() - 0.5) * 40, vy: -120, t: 0, taken: false });
  }

  /** A relic rises from a chest (or the fallen Guardian): one you do not have yet, at random. */
  relicFrom(x: number, y: number): void {
    const missing = RELIC_IDS.filter((id) => !this.host.hasRelic(id));
    if (!missing.length) {
      this.drop(x, y, DROPS.relicChestFallback.souls, DROPS.relicChestFallback.flaskChance);
      return;
    }
    const id = missing[Math.floor(Math.random() * missing.length)];
    this.pickups.push({ kind: 'relic', id, x, y, vx: 0, vy: 0, t: 0, taken: false });
  }
}
