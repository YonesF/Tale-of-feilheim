/**
 * The modifier aggregate (T-076, D-058; the first slice of TD-016): one pure function that adds up what the relics,
 * the Blessing of Wind, the class lean and the skill tree's ranks do to the wanderer, so every system reads one
 * `Mods` record instead of its own relic checks.
 *
 * On a save with no ranks it is the identity: every number comes out exactly as the old inline checks computed it,
 * in the same order of operations, so floating-point results and `npm run measure` stay exact (tests/mods.test.ts).
 * Pure and Node-safe.
 */
import { BLADE, DASH, PLAYER_HEALTH } from '../data/player.ts';
import { BLESSINGS, RELICS, SEAL_RELICS } from '../data/relics.ts';
import { SKILL_RULES, SKILLS, type SkillId } from '../data/skills.ts';
import { ABILITIES, type AbilityId, type ActionId } from '../data/abilities.ts';
import type { ClassLean } from '../data/looks.ts';
import { TREE_FX, TREE_RULES, treeNode, type TreeRule } from '../data/tree.ts';
import type { Foe } from '../combat/foes.ts';
import type { World } from '../combat/types.ts';

import type { Bonus } from '../data/armor.ts';

export interface ModsInput {
  armor?: Bonus;
  relics: readonly string[];
  lean: ClassLean;
  /** Ranks learned per node id (the class's own root need not be listed). */
  ranks: Readonly<Record<string, number>>;
  windBlessing: boolean;
}

export interface Mods {
  set?: Bonus['set'];
  /** Maximum hearts (hearts). */
  maxHearts: number;
  /** Run speed factors, kept apart so `PHYS.run × relic × lean × tree` multiplies in the old order (ratios). */
  runRelic: number;
  runLean: number;
  runTree: number;
  runArmor: number;
  /** The dash's cooldown after it ends (s). */
  dashCooldown: number;
  /** The dash's shield past its travel (s). */
  dashShieldExtra: number;
  /** Air dashes per airtime (dashes). */
  airDashes: number;
  /** Added to every blade swing (Bloodstone) (HP). */
  bladeBonus: number;
  /** Added to chain swing 1 and 2 (Keen Edge) (HP). */
  swing1: number;
  swing2: number;
  /** Each skill's and ability's damage before Kindled Will (HP; the Lingering Shade's is the blade's, so 0 here). */
  skillDamage: Readonly<Record<ActionId, number>>;
  /** Added to every ability hit that is not flat (Kindled Will) (HP). */
  abilityBonus: number;
  /** Each skill's and ability's cooldown, floor applied (s). */
  cooldown: Readonly<Record<ActionId, number>>;
  /** The Shield Bash's stun (s). */
  bashStun: number;
  /** The Phantom Step's travel time (s). */
  phantomTravel: number;
  /** Untouchable for longer after a blow: the Colosseum's cards (T-148) (s). */
  safe?: number;
  /** Behaviours switched on by the ranks. */
  rules: ReadonlySet<TreeRule>;
  /** The ranks it was built from. */
  ranks: Readonly<Record<string, number>>;
}

const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
const ABILITY_IDS = Object.keys(ABILITIES) as AbilityId[];
/** The base damage of each new ability (T-077): the shade strikes with the blade, so it has none of its own. */
const abilityDamage = (id: AbilityId): number => ('damage' in ABILITIES[id] ? (ABILITIES[id] as { damage: number }).damage : 0);

/** Adds up relics, the wind blessing, the class lean and the tree's ranks. */
export function computeMods(input: ModsInput): Mods {
  const has = (id: string) => input.relics.includes(id);
  let maxHearts = PLAYER_HEALTH.baseMaxHearts + (has('emberheart') ? RELICS.emberheart.extraHearts : 0) + input.lean.extraHearts;
  let runTree = 1;
  let dashTree = 1;
  let dashAdd = 0;
  let airDashes = 1;
  let swing1 = has('coal-key') ? SEAL_RELICS['coal-key'].opener : 0;
  let swing2 = has('oath-quill') ? SEAL_RELICS['oath-quill'].finisher : 0;
  if (has('oath-quill')) maxHearts += SEAL_RELICS['oath-quill'].hearts;
  let abilityBonus = 0;
  let cooldownAdd = has('night-orb') ? -SEAL_RELICS['night-orb'].cooldown : 0;
  let bashStun: number = SKILLS['shield-bash'].stun;
  let phantomTravel: number = SKILLS['phantom-step'].duration;
  const skillDamage = Object.fromEntries([...SKILL_IDS.map((id) => [id, SKILLS[id].damage]), ...ABILITY_IDS.map((id) => [id, abilityDamage(id)])]) as Record<ActionId, number>;
  const baseCooldown = Object.fromEntries([
    ...SKILL_IDS.map((id) => [id, SKILL_RULES.cooldown]),
    ...ABILITY_IDS.map((id) => [id, ABILITIES[id].cooldown]),
  ]) as Record<ActionId, number>;
  const rules = new Set<TreeRule>();
  for (const [id, rank] of Object.entries(input.ranks)) {
    const node = treeNode(id);
    if (!node || node.soon) continue;
    for (let r = 0; r < Math.min(rank, node.ranks); r++)
      for (const e of node.effects[r]) {
        switch (e.k) {
          case 'maxHearts':
            maxHearts += e.add;
            break;
          case 'run':
            runTree *= e.mul;
            break;
          case 'dashCooldown':
            dashTree *= e.mul;
            break;
          case 'dashCooldownAdd':
            dashAdd += e.add;
            break;
          case 'swing':
            if (e.swing === 1) swing1 += e.add;
            else swing2 += e.add;
            break;
          case 'abilityDamage':
            abilityBonus += e.add;
            break;
          case 'skillDamage':
            skillDamage[e.skill] += e.add;
            break;
          case 'abilityCooldown':
            cooldownAdd += e.add;
            break;
          case 'skillCooldown':
            baseCooldown[e.skill] = e.set;
            break;
          case 'bashStun':
            bashStun = e.set;
            break;
          case 'phantomTravel':
            phantomTravel = e.set;
            break;
          case 'airDashes':
            airDashes += e.add;
            break;
          case 'rule':
            rules.add(e.rule);
            break;
        }
      }
  }
  // The old order: (Sigil's or the base cooldown) × wind × lean. The tree's scale cannot take it under the floor, but
  // a relic or blessing that already did keeps its value; Gale Dancer's drawback is added after.
  const dashBase =
    (has('phantom-sigil') ? RELICS['phantom-sigil'].dashCooldown : DASH.cooldown) *
    (input.windBlessing ? BLESSINGS.wind.dashCooldownMultiplier : 1) *
    input.lean.dashCooldownScale;
  const dashCooldown = (dashTree === 1 ? dashBase : Math.min(dashBase, Math.max(TREE_RULES.dashCooldownFloor, dashBase * dashTree))) + dashAdd;
  const gear = input.armor;
  const set = gear?.set;
  const forge = gear?.forge;
  const quick = (set?.dash ?? 0) + (forge?.dash ?? 0);
  if (gear) maxHearts += gear.hearts;
  const cooldown = Object.fromEntries(
    [...SKILL_IDS, ...ABILITY_IDS].map((id) => [id, cooldownAdd === 0 ? baseCooldown[id] : Math.max(TREE_RULES.abilityCooldownFloor, baseCooldown[id] + cooldownAdd)]),
  ) as Record<ActionId, number>;
  if (gear?.haste) for (const id of Object.keys(cooldown) as ActionId[]) {
    cooldown[id] = Math.max(TREE_RULES.abilityCooldownFloor, cooldown[id] * (1 - gear.haste / 100));
  }
  return {
    maxHearts: Math.max(1, maxHearts),
    runRelic: has('wanderers-grace') ? RELICS['wanderers-grace'].runMultiplier : 1,
    runLean: input.lean.runScale,
    runTree,
    runArmor: 1 + (gear?.speed ?? 0) / 100,
    ...(set ? {set} : {}),
    dashCooldown: quick ? Math.min(dashCooldown, Math.max(TREE_RULES.dashCooldownFloor, dashCooldown * (1 - quick / 100))) : dashCooldown,
    dashShieldExtra: (has('phantom-sigil') ? RELICS['phantom-sigil'].dashShieldExtra : DASH.shieldExtra) + ((set?.shield ?? 0) + (forge?.shield ?? 0))/1000 +
      (has('salt-cup') ? SEAL_RELICS['salt-cup'].shield : 0),
    airDashes,
    bladeBonus: (has('bloodstone') ? RELICS.bloodstone.bladeBonus : 0) + (gear?.blade ?? 0),
    swing1: swing1 + (set?.opener ?? 0) + (forge?.opener ?? 0),
    swing2: swing2 + (set?.finisher ?? 0) + (forge?.finisher ?? 0),
    skillDamage,
    abilityBonus: abilityBonus + (set?.magic ?? 0) + (forge?.magic ?? 0),
    cooldown,
    bashStun,
    phantomTravel,
    rules,
    ranks: input.ranks,
  };
}

/** The neutral lean (the Blade's): what a host with no class reads. */
export const NO_LEAN: ClassLean = Object.freeze({ extraHearts: 0, runScale: 1, dashCooldownScale: 1, flaskBonus: 0 });

/** Mods for a host that only answers relic and blessing questions (Node tests' stubs): no ranks. */
export function hostMods(host: { hasRelic(id: string): boolean; hasWindBlessing?(): boolean; lean?(): ClassLean }): Mods {
  return computeMods({
    relics: Object.keys(RELICS).filter((id) => host.hasRelic(id)),
    lean: host.lean?.() ?? NO_LEAN,
    ranks: {},
    windBlessing: host.hasWindBlessing?.() ?? false,
  });
}

/** Blade damage of chain swing `n` (1, 2 or the Third Cut's 3), before the hit's own bonuses (HP). */
export function swingDamage(m: Mods, n: number): number {
  const two = BLADE.damage + m.bladeBonus + m.swing2;
  if (n === 3) return two + TREE_FX.thirdCut.bonus;
  return n === 2 ? two : BLADE.damage + m.bladeBonus + m.swing1;
}

/** A skill or ability hit's damage: its own, plus Kindled Will unless the hit is flat (HP). */
export function skillHit(m: Mods, id: ActionId): number {
  return m.skillDamage[id] + m.abilityBonus;
}

/** The boss hit cap (spec §3): one hit on a boss deals at most `TREE_RULES.bossHitCap`. Integer damage everywhere. */
export function capped(f: Foe, dmg: number): number {
  const d = Math.max(0, Math.round(dmg));
  // A champion of the Colosseum has its staying power counted in damage: there every point does its work (T-148).
  return f.isBoss && f.vigor === 1 ? Math.min(TREE_RULES.bossHitCap, d) : d;
}

/** Hits a foe through the cap: the only way the tree's damage reaches any foe, Aurelheim's included (rule 6). */
export function strike(f: Foe, dmg: number, dir: number, w: World): boolean {
  return f.hit(capped(f, dmg) / f.vigor, dir, w);
}
