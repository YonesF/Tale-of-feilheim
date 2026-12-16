/**
 * Experience and levels (T-075, D-058): the curve, what each foe, tile and discovery is worth, the per-area
 * anti-grind ledger and the bosses' lump sums and bonus points.
 *
 * The owner's decision (D-058, 2026-12-12): skill points come from XP and levels, and XP comes from foes, digging,
 * ore and discoveries. Souls stay a currency (they pay for a respec in step B). Only `progress.xp.total` is saved;
 * the level is derived from it, so the curve can be retuned without touching a save.
 *
 * Foe XP is keyed by the foe's `kind` string, so this table never imports `data/aurelheim.ts` (CLAUDE.md rule 6) and
 * the pinned foe tables stay as they are. Pure, deep-frozen and free of browser globals (pinned in
 * tests/balance.test.ts).
 */
import { KEEPERS } from './vigils.ts';
import { deepFreeze } from './freeze.ts';
import { ROAD_BOSS_XP, ROAD_XP } from './road.ts';
import { VERMIN } from './vermin.ts';
import { WRETCHES } from './wretches.ts';
import { STAR_XP } from './stjernheim.ts';

/** The level curve: `xpToNext(L) = round(base + linear·(L−1) + quad·(L−1)²)`. */
export const XP_CURVE = deepFreeze({
  /** XP from level 1 to 2 (XP). */
  base: 20,
  /** XP added per level above 1 (XP/level). */
  linear: 12,
  /** XP added per level above 1, squared (XP/level²). */
  quad: 1.5,
  /** The highest level; XP keeps counting past it, so the cap can be raised later (level). */
  levelCap: 30,
});

/** The highest level (level). */
export const LEVEL_CAP = XP_CURVE.levelCap;

/** XP needed to go from level `level` to `level + 1` (XP). */
export function xpToNext(level: number): number {
  const n = Math.max(0, Math.floor(level) - 1);
  return Math.round(XP_CURVE.base + XP_CURVE.linear * n + XP_CURVE.quad * n * n);
}

/** Total XP needed to reach `level` from level 1 (XP): 0 for level 1, 20 for level 2, 54 for level 3. */
export function xpForLevel(level: number): number {
  let total = 0;
  for (let l = 1; l < Math.min(level, LEVEL_CAP); l++) total += xpToNext(l);
  return total;
}

/** The level a total of XP reaches, from 1 up to LEVEL_CAP (level). */
export function levelFromTotal(total: number): number {
  let level = 1;
  let need = 0;
  while (level < LEVEL_CAP) {
    need += xpToNext(level);
    if (total < need) break;
    level++;
  }
  return level;
}

/** What each source is worth (XP), and the ledger's limits. */
export const XP = deepFreeze({
  /** XP for a kill, by the foe's `kind` string. Bosses give theirs as a lump (`bosses`); the dummy gives none (XP). */
  kills: {
    crow: 2,
    skeleton: 5,
    /** Ashen Acolyte (Hollow Crypt caster, XP). */
    'ashen-acolyte': 8,
    /** Crypt Wraith (Hollow Crypt stalker, XP). */
    'crypt-wraith': 9,
    /** Oathbound Sentinel (Hollow Crypt elite, XP). */
    oathbound: 16,
    sexton: KEEPERS.sexton.xp, mourner: KEEPERS.mourner.xp, augur: KEEPERS.augur.xp, herald: KEEPERS.herald.xp,
    /** Dawn Archer (XP). */
    rarch: 6,
    /** Royal Swordsman (XP). */
    rsword: 7,
    /** Royal Sentinel (XP). */
    rsent: 9,
    /** Gilded Champion (XP). */
    rchamp: 16,
    dummy: 0,
    skiff: 7, cantor: 6, maera: 0,
    guardian: 0,
    aldric: 0,
    /** The East Road's foes and its rare bosses (T-099, D-077): a boss's lump is its kill XP, under the same ledger. */
    ...ROAD_XP,
    ...ROAD_BOSS_XP,
    /** The Colosseum's own (T-146), by how long each stands (XP). */
    ...Object.fromEntries(Object.entries(VERMIN).map(([id, d]) => [id, d.hp * 4])),
    /** The wretches of the road and its delves, and their wardens (T-142). */
    ...Object.fromEntries(Object.entries(WRETCHES).map(([id, d]) => [id, d.xp])),
    /** Stjernheim's foes and their elites (D-089); Sorenna's XP is her lump below. */
    ...STAR_XP,
  } as Readonly<Record<string, number>>,
  /** Added to the first kill of each kind worth XP, once per save (XP). */
  firstKill: 8,
  /**
   * The anti-grind ledger, per area and foe kind: kills 1..`full` give the whole XP, kills up to `half` give
   * `Math.ceil(xp / 2)`, later kills none. The whole ledger is cleared on every level-up (kills).
   */
  ledger: { full: 3, half: 6 },
  /**
   * XP for breaking a tile with the hand, by tile character (XP). Bone and ore only: they are painted from a fixed
   * seed and stay dug, so dig XP is finite. Every tile an item places, and forage, gives 0 (checked by a test).
   */
  dig: { k: 1, u: 2, i: 4, v: 6, e: 10 } as Readonly<Record<string, number>>,
  /** XP for each discovery, once per save (XP). */
  discovery: {
    /** The first opening of a chest (XP). */
    chest: 15,
    /** A milestone read for the first time (XP). */
    milestone: 10,
    /** A relic claimed (XP). */
    relic: 30,
    /** The ossuary's hollow wall broken (XP). */
    ossuary: 25,
    /** The kingdom's illusory wall found (XP). */
    illusory: 15,
    /** Aurelheim entered for the first time (XP). */
    aurelheim: 40,
    /** Stjernheim: one of its twelve star shards, a lens lit, a trial won for the first time (XP). */
    shard: 10,
    lens: 30,
    trial: 25,
    /** A cursed stone's ordeal won for the first time (XP). */
    ordeal: 25,
    /** A region's title card seen for the first time (XP). */
    region: 10,
  },
  /** The bosses' lump XP and bonus skill points, once per save each. */
  bosses: {
    /** The Forgotten Guardian, on `BossArena.winBoss` (XP, points). */
    maera: { xp: 160, points: 1 },
    /** Sorenna, who keeps Stjernheim's stopped sky (XP, points). */
    sorenna: { xp: 180, points: 1 },
    guardian: { xp: 120, points: 1 },
    /** King Aldric, when the memory of Aurelheim is completed (XP, points). */
    aldric: { xp: 200, points: 1 },
  },
});

export type DiscoveryId = keyof typeof XP.discovery;
export type BossId = keyof typeof XP.bosses;

/** The level-up moment (T-075, spec §7): no hitstop, slow motion, shake or pause, so it never costs a dodge. */
export const LEVELUP_FX = deepFreeze({
  /** How long each of `fx.kindleup`'s 3 frames shows (s). */
  frame: 0.15,
  /** Its frames (frames). */
  frames: 3,
  /** How long the disc of light at the feet lasts (s). */
  light: 0.3,
  /** The disc's radius (px). */
  lightRadius: 28,
  /** The disc's strength (0..1). */
  lightStrength: 0.7,
  /** Embers rising off the wanderer, halved under reduced motion (particles). */
  embers: 6,
  /** Hearts restored per level gained, up to the maximum (hearts). */
  hearts: 1,
  /** How long the HUD's "Level N · a skill point" line shows (s). */
  note: 2.5,
});
