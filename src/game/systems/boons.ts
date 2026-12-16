/** The Colosseum's cards at work (T-148): dealing them, and what a hand of them does to the wanderer. Pure. */
import { BOON_IDS, BOON_RULES, BOON_SUITS, BOONS, type Boon, type BoonId } from '../data/boons.ts';
import type { TreeRule } from '../data/tree.ts';
import type { ActionId } from '../data/abilities.ts';
import type { Mods } from './mods.ts';

type Amount = { [K in keyof Boon]-?: Boon[K] extends number | undefined ? K : never }[keyof Boon];

export const countOf = (hand: readonly BoonId[], id: BoonId): number => hand.filter((c) => c === id).length;
/** What a hand adds up to of one kind. */
export const sumOf = (hand: readonly BoonId[], key: Amount): number => hand.reduce((n, id) => n + (BOONS[id]?.[key] ?? 0), 0);

const pick = (from: readonly BoonId[], random: () => number): BoonId => from[Math.min(from.length - 1, Math.floor(random() * from.length))]!;
function open(hand: readonly BoonId[], hearts: number, id: BoonId): boolean {
  const b = BOONS[id]!;
  return countOf(hand, id) < (b.max ?? Infinity) && hearts + (b.hearts ?? 0) >= BOON_RULES.fewestHearts;
}

/** Four cards, one of each suit. `random` is 0–1; `hearts` is the most the wanderer has now. */
export function deal(hand: readonly BoonId[], hearts: number, random: () => number): BoonId[] {
  return BOON_SUITS.map((suit) => pick(BOON_IDS.filter((id) => BOONS[id]!.suit === suit && open(hand, hearts, id)), random));
}

/** What taking a card puts in the hand: itself, and for the Blind Bet two that nobody sees first. */
export function take(hand: readonly BoonId[], id: BoonId, hearts: number, random: () => number): BoonId[] {
  const got = [id];
  for (let i = 0; i < (BOONS[id]?.bet ?? 0); i++) got.push(pick(BOON_IDS.filter((c) => !BOONS[c]!.bet && open([...hand, ...got], hearts + sumOf(got, 'hearts'), c)), random));
  return got;
}

/** Blade hits to a heart with this hand; 0 when nothing in it drinks. */
export function thirstOf(hand: readonly BoonId[]): number {
  const n = countOf(hand, 'thirst');
  const t = BOONS.thirst!.thirst!;
  return n ? Math.max(t.least, t.every - t.per * (n - 1)) : 0;
}

/** The wanderer with a hand of cards over everything else they are. */
export function withBoons(m: Mods, hand: readonly BoonId[]): Mods {
  if (!hand.length) return m;
  const quick = (key: 'haste' | 'dash') => Math.max(BOON_RULES.quickest, hand.reduce((k, id) => k * (1 - (BOONS[id]![key] ?? 0) / 100), 1));
  const haste = quick('haste');
  const rules = new Set<TreeRule>(m.rules);
  if (hand.some((id) => BOONS[id]!.burn)) rules.add('scorch');
  return {
    ...m,
    maxHearts: Math.max(BOON_RULES.fewestHearts, m.maxHearts + sumOf(hand, 'hearts')),
    bladeBonus: m.bladeBonus + sumOf(hand, 'blade'),
    swing1: m.swing1 + sumOf(hand, 'opener'),
    swing2: m.swing2 + sumOf(hand, 'finisher'),
    abilityBonus: m.abilityBonus + sumOf(hand, 'magic'),
    runArmor: m.runArmor * (1 + sumOf(hand, 'speed') / 100),
    cooldown: Object.fromEntries(Object.entries(m.cooldown).map(([id, s]) => [id, s * haste])) as Record<ActionId, number>,
    dashCooldown: m.dashCooldown * quick('dash'),
    dashShieldExtra: m.dashShieldExtra + sumOf(hand, 'shield'),
    airDashes: m.airDashes + sumOf(hand, 'airDash'),
    safe: sumOf(hand, 'safe'),
    rules,
  };
}
