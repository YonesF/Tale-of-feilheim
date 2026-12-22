/**
 * Pickups, drops and breakable urns (T-024, D-028): owns souls, ember flasks
 * and relics behind a narrow, Node-safe interface.
 * No browser globals at import time; nothing imported from Aurelheim.
 */
import type { Body } from '../engine/physics.ts';
import type { Renderer } from '../engine/core.ts';
import type { Feel } from '../engine/feel.ts';
import type { Lighting } from '../engine/light.ts';
import { PLAYER_HEALTH } from '../data/player.ts';
import { ALL_RELICS, BLESSINGS, RELICS, RELIC_IDS } from '../data/relics.ts';
import { DROPS } from '../data/drops.ts';
import { overlap, type Box } from '../combat/types.ts';
import type { PlayerAttack } from './player.ts';
import type { PlayerCombat } from './combat.ts';
import type { Save } from './save.ts';
import type { Sfx } from '../../scripts/sound.ts';
import type { Rng } from '../engine/rng.ts';

const CLAY = ['#5d4331', '#7a5a40', '#443024'] as const;
const SOUL = ['#b39cd0', '#8a71a8', '#f6f1e6'] as const;

export interface UrnTarget {
  kind: string;
  x: number;
  y: number;
  done: boolean;
}

export interface Pickup {
  kind: 'soul' | 'flask' | 'relic';
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  id?: string;
  taken: boolean;
  /** A relic already saved when it appeared (BUG-005, T-019): collecting it only shows it. */
  claimed?: boolean;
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
  /** Hearts the class adds to each ember flask (T-044); 0 when left out. */
  flaskBonus?(): number;
  /** Gameplay randomness (T-011): urn souls, where drops fly, flask rolls and which relic comes. */
  readonly rng: Rng;
  /** A relic was claimed for the first time (T-075: its discovery XP). */
  relicClaimed?(id: string): void;
  /** An ember flask was drunk (T-076: Aegis Flask grants a ward heart with it). */
  flaskTaken?(): void;
  soulTaken?(n?: number): void;
  relicShown?(id: string): void;
}

export class Loot {
  readonly body: Body;
  readonly combat: PlayerCombat;
  readonly feel: Feel;
  readonly save: Save;
  readonly tileSize: number;
  readonly host: LootHost;

  /** Active and recently collected pickups (assignable for compaction and harness setup). */
  pickups: Pickup[] = [];
  private soulSfxT = 0;

  constructor(body: Body, combat: PlayerCombat, feel: Feel, save: Save, tileSize: number, host: LootHost) {
    this.body = body;
    this.combat = combat;
    this.feel = feel;
    this.save = save;
    this.tileSize = tileSize;
    this.host = host;
  }

  /** Clears pickups when building an area. A relic still in flight is already saved (T-019). */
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
      this.pickups.push({ kind: 'soul', x, y, vx: (this.host.rng.next() - 0.5) * 130, vy: -60 - this.host.rng.next() * 100, t: 0, taken: false });
    // Flasks are scarce (T-142): every uncertain one is rarer still. One roll either way, as before.
    const chance = flaskChance < 1 ? flaskChance * DROPS.scarcity.flask : flaskChance;
    if (this.host.rng.next() < chance) this.pickups.push({ kind: 'flask', x, y, vx: (this.host.rng.next() - 0.5) * 40, vy: -120, t: 0, taken: false });
  }

  /**
   * A hoard (T-142): souls paid straight into the purse, so none can roll into a pit or be left behind. The shower of
   * light is only for show. It is written with the chest or the victory that earned it.
   */
  hoard(x: number, y: number, souls: number): void {
    if (souls <= 0) return;
    this.save.character.souls += souls;
    this.host.writeSave();
    this.host.sfx('relic');
    this.host.soulTaken?.(souls);
    this.host.burst(x, y, 26, SOUL, 95, 3, 0.9);
  }

  /**
   * No chest calls this since relics are bought (T-142); the measuring harness still does (TD-048).
   * A relic rises from a chest (or the fallen Guardian): one you do not have yet, at random. It is saved at once, in
   * the same write as the opened chest or the Guardian's defeat, so leaving or closing the game before it reaches you
   * cannot lose it (BUG-005, T-019); reaching you only shows it.
   */
  relicFrom(x: number, y: number): void {
    const missing = RELIC_IDS.filter((id) => !this.host.hasRelic(id));
    if (!missing.length) {
      this.drop(x, y, DROPS.relicChestFallback.souls, DROPS.relicChestFallback.flaskChance);
      return;
    }
    const id = missing[Math.floor(this.host.rng.next() * missing.length)];
    this.claim(id);
    this.pickups.push({ kind: 'relic', id, x, y, vx: 0, vy: 0, t: 0, taken: false, claimed: true });
  }

  /** Grants a relic: saves it, then shows it. A relic already held is a complete no-op. */
  grant(id: string): void {
    if (this.claim(id)) this.reveal(id);
  }

  /**
   * Saves a relic you do not hold yet, applies Emberheart's extra heart and unlocks 'relics' once all are held.
   * Returns false, changing nothing, for a relic already held.
   */
  claim(id: string): boolean {
    if (this.host.hasRelic(id)) return false;
    this.save.character.relics.push(id);
    this.settle(id);
    return true;
  }

  /** What a relic does as it becomes yours, however it came: its heart, its XP, and the deed once all four are held. */
  settle(id: string): void {
    this.host.writeSave();
    if (id === 'emberheart') this.combat.hp = Math.min(this.host.maxHp, this.combat.hp + RELICS.emberheart.extraHearts);
    if (RELIC_IDS.every((r) => this.host.hasRelic(r))) this.host.unlockRelicsAchievement();
    this.host.relicClaimed?.(id);
  }

  /** Shows a relic reaching you: its sound, a hitstop, its title card and a ring of particles. Saves nothing. */
  reveal(id: string): void {
    this.host.sfx('relic');
    this.feel.stop(0.06);
    const relicName = id in ALL_RELICS ? ALL_RELICS[id as keyof typeof ALL_RELICS].name : id;
    const relicText = id in ALL_RELICS ? ALL_RELICS[id as keyof typeof ALL_RELICS].text : '';
    this.host.relicShown?.(id);
    this.host.showTitle(relicName, relicText);
    const p = this.body;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.host.emitParticle(p.x + p.w / 2, p.y + 10, Math.cos(a) * 70, Math.sin(a) * 70, 0.8, i % 2 ? '#e3c891' : '#f6f1e6', 1, 3);
    }
  }

  /** Advances pickup motion, soul magnet, collection and >60 compaction on scaled dt. */
  updatePickups(dt: number): void {
    const p = this.body;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const box = this.combat.hurtBox();
    const T = this.tileSize;
    for (const k of this.pickups) {
      if (k.taken) continue;
      k.t += dt;
      const pk = DROPS.pickup;
      if (k.kind === 'relic') {
        // Rises, hangs in the air, then flies to you.
        if (k.t < pk.relicRiseDuration) k.y -= dt * pk.relicRiseSpeed;
        else {
          k.x += (pcx - k.x) * Math.min(1, dt * pk.relicChaseRate);
          k.y += (pcy - k.y) * Math.min(1, dt * pk.relicChaseRate);
        }
        if (k.t > pk.relicRiseDuration && Math.hypot(pcx - k.x, pcy - k.y) < pk.relicCollectRadius) {
          k.taken = true;
          if (k.claimed) this.reveal(k.id!);
          else this.grant(k.id!);
        }
        continue;
      }
      const dx = pcx - k.x;
      const dy = pcy - k.y;
      const d = Math.hypot(dx, dy) || 1;
      const pulled = k.kind === 'soul' && k.t > pk.soulMagnetDelay && d < pk.soulMagnetRadius && !this.combat.dying;
      if (pulled) {
        const s = pk.soulMagnetAccelMax * (1 - d / pk.soulMagnetRadius) + pk.soulMagnetAccelBase;
        k.vx += (dx / d) * s * dt;
        k.vy += (dy / d) * s * dt;
        k.vx *= Math.max(0, 1 - pk.soulMagnetDrag * dt);
        k.vy *= Math.max(0, 1 - pk.soulMagnetDrag * dt);
      } else k.vy = Math.min(pk.maxFall, k.vy + pk.gravity * dt);
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      if (!pulled && k.vy > 0 && this.host.groundAt(k.x, k.y)) {
        k.y = Math.floor(k.y / T) * T;
        k.vy = Math.abs(k.vy) < pk.bounceMinVy ? 0 : -k.vy * pk.bounceRestitution;
        k.vx *= pk.bounceFriction;
      }
      if (k.kind === 'soul' && k.t > pk.collectDelay && d < pk.soulCollectRadius) {
        k.taken = true;
        this.save.character.souls++;
        this.host.soulTaken?.();
        this.host.writeSave();
        if (this.host.time - this.soulSfxT > 0.05) {
          this.host.sfx('soul');
          this.soulSfxT = this.host.time;
        }
        this.host.burst(k.x, k.y, 2, SOUL, 30, 3, 0.3);
      } else if (
        k.kind === 'flask' &&
        k.t > pk.collectDelay &&
        // Not by the fallen: the flask stays lying for when they rise (BUG-037).
        !this.combat.dying &&
        this.combat.hp < this.host.maxHp &&
        overlap(box, { x: k.x - pk.flaskBox.halfWidth, y: k.y - pk.flaskBox.height, w: pk.flaskBox.width, h: pk.flaskBox.height })
      ) {
        k.taken = true;
        this.combat.hp = Math.min(this.host.maxHp, this.combat.hp + PLAYER_HEALTH.flaskHeal + (this.host.flaskBonus?.() ?? 0));
        this.host.sfx('heal');
        this.host.flaskTaken?.();
        for (let i = 0; i < 14; i++)
          this.host.emitParticle(pcx + (Math.random() - 0.5) * 10, p.y + p.h - Math.random() * 20, 0, -20 - Math.random() * 30, 0.9, i % 2 ? '#f6b462' : '#fde3a0', 1, 0);
      }
    }
    if (this.pickups.length > 60) this.pickups = this.pickups.filter((k) => !k.taken);
  }

  /** Draws untaken pickups within camX - 20 .. camX + w + 20. */
  drawPickups(r: Renderer, camX: number, camY: number, t: number): void {
    const w = r.w;
    for (const k of this.pickups) {
      if (k.taken || k.x < camX - 20 || k.x > camX + w + 20) continue;
      if (k.kind === 'soul') r.drawFeet(`prop.soul.${Math.floor(t * 10 + k.x) % 4}`, k.x - camX, k.y - camY + Math.round(Math.sin(t * 5 + k.x) * 1.5));
      else if (k.kind === 'flask') r.drawFeet(`prop.flask.${Math.floor(t * 3) % 2}`, k.x - camX, k.y - camY + 1);
      else if (k.kind === 'relic') {
        const bob = Math.round(Math.sin(t * 4) * 2);
        r.draw(`relic.${k.id}`, k.x - 8 - camX, k.y - 8 - camY + bob);
      }
    }
  }

  /** Draws soul and relic glows after entity glows, with the same horizontal culling. */
  drawGlows(r: Renderer, camX: number, camY: number, t: number): void {
    const w = r.w;
    for (const k of this.pickups) {
      if (k.taken || k.x < camX - 20 || k.x > camX + w + 20) continue;
      if (k.kind === 'soul') r.glow('glow.soul', k.x - camX, k.y - 5 - camY, 0.5);
      else if (k.kind === 'relic') r.glow('glow.fire', k.x - camX, k.y - camY, 0.6 + Math.sin(t * 6) * 0.15);
    }
  }

  /** Adds crypt darkness cutout lights for every untaken soul and relic (unculled). */
  addLights(L: Lighting, camX: number, camY: number): void {
    for (const k of this.pickups) if (!k.taken && k.kind !== 'flask') L.light(k.x - camX, k.y - 5 - camY, k.kind === 'relic' ? 40 : 12, 0.7);
  }

  /** Shatters breakable urns overlapping the blade box, once per swing (called before wall/barricades). */
  strikeUrns(box: Box, a: PlayerAttack, ents: readonly UrnTarget[]): void {
    for (const e of ents) {
      if (e.kind !== 'urn' || e.done || a.hit.has(e)) continue;
      if (!overlap(box, { x: e.x - DROPS.urn.box.halfWidth, y: e.y - DROPS.urn.box.height, w: DROPS.urn.box.width, h: DROPS.urn.box.height })) continue;
      a.hit.add(e);
      e.done = true;
      this.host.sfx('break');
      this.host.burst(e.x, e.y - 6, 10, CLAY, 90, 4, 0.8);
      this.drop(e.x, e.y - 8, DROPS.urn.soulsMin + Math.floor(this.host.rng.next() * DROPS.urn.soulsSpan), DROPS.urn.flaskChance);
      this.feel.stop(0.03);
    }
  }
}
