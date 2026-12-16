/**
 * Relics and crypt descent blessings balance tables (T-004).
 *
 * Ids and player-facing names/descriptions match the original code word for
 * word (CLAUDE.md / CODING_STANDARDS: content ids are save data).
 * Deep-frozen and free of browser globals.
 */
import { deepFreeze } from './freeze.ts';

/** Permanent passive relics granted by crypt relic chests and the Forgotten Guardian. */
export const RELICS = deepFreeze({
  emberheart: {
    name: 'Emberheart',
    text: 'Your heart burns brighter — one more heart.',
    /** Extra maximum hearts added to PLAYER_HEALTH.baseMaxHearts (hearts). */
    extraHearts: 1,
  },
  'phantom-sigil': {
    name: 'Phantom Sigil',
    text: 'Your dash recovers faster and shields you longer.',
    /** Dash cooldown replacing DASH.cooldown when held (s). */
    dashCooldown: 0.28,
    /** Dash shield extension past DASH.duration replacing DASH.shieldExtra when held (s). */
    dashShieldExtra: 0.12,
  },
  bloodstone: {
    name: 'Bloodstone',
    text: 'Your blade bites deeper — double damage.',
    /**
     * Blade damage added to every swing when held (HP). It replaced `bladeDamage: 2` (a replacement of BLADE.damage) in
     * T-076 so the skill tree's blade nodes stack with it; with no nodes the result is the same 2 (TD-016, D-058).
     */
    bladeBonus: 1,
  },
  'wanderers-grace': {
    name: 'Wanderer’s Grace',
    text: 'You move faster on your feet.',
    /** Run speed multiplier applied to PHYS.run when held (ratio). */
    runMultiplier: 1.15,
  },
});

// Fixed trial rewards stay outside the random crypt pool and its original achievement.
export const SEAL_RELICS = deepFreeze({
  'coal-key': { name:'Key of Ash', text:'The first swing of each chain deals +1.', opener:1 },
  'salt-cup': { name:'Salt Chalice', text:'Dash protection lasts 40 ms longer.', shield:.04 },
  'night-orb': { name:'Blind Star', text:'Skills recover 0.35 seconds sooner.', cooldown:.35 },
  'oath-quill': { name:'Quill of Absolution', text:'Gain one heart and +1 damage on chain finishers.', hearts:1, finisher:1 },
});
export const ALL_RELICS = { ...RELICS, ...SEAL_RELICS };
/**
 * What each relic costs, in souls (T-142): relics are bought at the gate towns' markets and come from nowhere else.
 * The four old ones are sold in every town; a seal relic only in the town whose road it belongs to, and only once
 * that road's keepers have fallen.
 */
export const RELIC_PRICES = deepFreeze({
  'phantom-sigil': 650, 'wanderers-grace': 750, emberheart: 950, bloodstone: 1500,
  'coal-key': 900, 'salt-cup': 1100, 'night-orb': 1400, 'oath-quill': 2000,
} satisfies Record<keyof typeof RELICS | keyof typeof SEAL_RELICS, number>);

export type RelicId = keyof typeof RELICS;

/** Ordered list of all relic ids (matches the original Object.keys(RELICS) order). */
export const RELIC_IDS = deepFreeze(Object.keys(RELICS) as RelicId[]);

/** Temporary boons granted at the first Hollow Crypt shrine for the current descent. */
export const BLESSINGS = deepFreeze({
  ward: {
    id: 'ward' as const,
    name: 'Blessing of Embers',
    text: 'A warding heart shields you on this descent.',
    /** Extra warding hearts absorbed before HP (hearts). */
    wardHearts: 1,
  },
  wind: {
    id: 'wind' as const,
    name: 'Blessing of Wind',
    text: 'Your dash recovers twice as fast on this descent.',
    /** Multiplier applied to dash cooldown (ratio). */
    dashCooldownMultiplier: 0.5,
  },
  souls: {
    id: 'souls' as const,
    name: 'Blessing of Souls',
    text: 'Fallen foes leave twice the souls on this descent.',
    /** Multiplier applied to soul drop counts before the per-drop cap (ratio). */
    soulDropMultiplier: 2,
  },
});

export type BlessingId = keyof typeof BLESSINGS;

/** Ordered list of blessings for random shrine selection (preserves original index mapping). */
export const BLESSING_LIST = deepFreeze([BLESSINGS.ward, BLESSINGS.wind, BLESSINGS.souls]);
