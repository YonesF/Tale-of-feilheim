/**
 * Growth (T-075, D-058): XP earned from foes and discoveries, the level it reaches and the skill points
 * that come with it. The game calls `grant()` at each source; this module decides what it is worth, keeps the
 * per-area anti-grind ledger, pays each once-per-save source once, and reports any levels gained so the game can play
 * the level-up moment.
 *
 * Deterministic: no `Math.random()` and no gameplay rng, so seeded traces only move where a grant shows something.
 * Pure and Node-safe: it reads and writes the save it is given and nothing else.
 */
import { remaining, VIGILS, vigilIds } from '../data/vigils.ts';
import { LEVEL_CAP, XP, levelFromTotal, xpForLevel, xpToNext, type BossId, type DiscoveryId } from '../data/xp.ts';
import type { Save } from './save.ts';
import { spentPoints } from './tree.ts';

/** Where XP comes from. */
export type XpSource =
  /** A foe died in `area` (once per foe, by the game's rewarded set). */
  | { kind: 'kill'; foe: string; area: string }
  /**
   * A discovery. The game calls this only the first time (a chest's first opening, a milestone's first reading, a
   * relic claimed, the ossuary broken, Aurelheim's first entry), except where this module can tell for itself:
   * `illusory` is paid once by the save's `illusory` flag, and `region` once per `key` (`"areaId:title"`).
   */
  | { kind: 'discovery'; what: DiscoveryId; key?: string }
  /** A boss beaten: its lump XP and bonus point, once per save each. */
  | { kind: 'boss'; boss: BossId };

/** What a grant did. */
export interface Grant {
  /** XP added (0 when the source was worth nothing or already paid). */
  gained: number;
  /** Levels gained by it (0 or more). */
  levelsUp: number;
  /** The level after it. */
  level: number;
}

/** The level a save has reached. */
export function levelOf(save: Save): number {
  return levelFromTotal(save.progress.xp.total);
}

/** Before a road's name in `tree.bonusPoints`: its point was earned beside a friend, in their journey (T-180). */
export const ROAD_POINT = 'road.';
/** Saves of guests: the roads their flags speak of are the host's, and pay the guest nothing (T-180). */
const guests = new WeakSet<Save>();
export const asGuest = (save: Save): void => void guests.add(save);

/** Skill points spent in the tree (T-076): every rank's cost, the class's own root free. */
export function pointsSpent(save: Save): number {
  return spentPoints(save.character.tree, save.character.look?.cls ?? 'blade');
}

/**
 * Bonus points from cleared roads and bosses (one per road with its seals broken, and per boss). The relic counts too, for
 * saves from when the road gave it (T-142: it is bought now). Only the table's own keys count: `in` would also
 * find inherited names such as "toString" in a damaged save and turn the sum into NaN.
 */
export function bonusPoints(save: Save): number {
  const guest = guests.has(save);
  let n = vigilIds.filter((id) => (!guest && !remaining(id, save.progress.flags).length) || save.character.relics.includes(VIGILS[id].relic) || save.character.tree.bonusPoints.includes(ROAD_POINT + id)).length;
  for (const id of save.character.tree.bonusPoints) if (Object.hasOwn(XP.bosses, id)) n += XP.bosses[id as BossId].points;
  return n;
}

/** Skill points available: one per level above 1, plus road and boss bonus points, less those spent. */
export function pointsAvailable(save: Save): number {
  return Math.max(0, levelOf(save) - 1 + bonusPoints(save) - pointsSpent(save));
}

/** How far into the current level a save is: XP into it, XP it needs, and the share filled (1 at the cap). */
export function xpProgress(save: Save): { level: number; into: number; need: number; frac: number } {
  const total = save.progress.xp.total;
  const level = levelFromTotal(total);
  if (level >= LEVEL_CAP) return { level, into: 0, need: 0, frac: 1 };
  const into = total - xpForLevel(level);
  const need = xpToNext(level);
  return { level, into, need, frac: Math.max(0, Math.min(1, into / need)) };
}

/** XP for the `n`th kill of a kind in an area since the last level-up (n from 1), per the ledger. */
export function ledgerXp(base: number, n: number): number {
  if (n <= XP.ledger.full) return base;
  if (n <= XP.ledger.half) return Math.ceil(base / 2);
  return 0;
}

/** What a source is worth now, recording it in the save (the ledger, first kills, regions, flags, bonus points). */
function worth(save: Save, s: XpSource): number {
  const xp = save.progress.xp;
  switch (s.kind) {
    case 'kill': {
      const base = XP.kills[s.foe] ?? 0;
      if (base <= 0) return 0;
      const key = `${s.area}:${s.foe}`;
      const n = (xp.ledger[key] ?? 0) + 1;
      xp.ledger[key] = n;
      let out = ledgerXp(base, n);
      if (!xp.firstKills.includes(s.foe)) {
        xp.firstKills.push(s.foe);
        out += XP.firstKill;
      }
      return out;
    }
    case 'discovery':
      if (s.what === 'region') {
        if (!s.key || xp.seenRegions.includes(s.key)) return 0;
        xp.seenRegions.push(s.key);
      } else if (s.what === 'illusory') {
        if (save.progress.flags.illusory) return 0;
        save.progress.flags.illusory = true;
      }
      return XP.discovery[s.what];
    case 'boss': {
      const tree = save.character.tree;
      if (tree.bonusPoints.includes(s.boss)) return 0;
      tree.bonusPoints.push(s.boss);
      return XP.bosses[s.boss].xp;
    }
  }
}

/**
 * Pays a source: adds its XP to the save and returns what changed. A level-up clears the whole anti-grind ledger,
 * so every area's foes are worth their full XP again. The caller marks the save dirty when anything changed.
 */
export function grant(save: Save, source: XpSource): Grant {
  const xp = save.progress.xp;
  const before = levelFromTotal(xp.total);
  const gained = worth(save, source);
  xp.total += gained;
  const level = levelFromTotal(xp.total);
  const levelsUp = level - before;
  if (levelsUp > 0) xp.ledger = {};
  return { gained, levelsUp, level };
}
