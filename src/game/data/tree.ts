/**
 * The skill tree, "Embers of Craft" (T-076, D-058; spec in docs/design/SKILL_TREE.md): its 40 nodes, what each rank
 * costs and does, the gates between tiers, the respec price and the rules every node obeys (the boss hit cap, the
 * cooldown floors). Step B (T-076) built every node but the four new abilities at tier 4; step C (T-077) built those
 * (their numbers are in data/abilities.ts, apart from the class skills' pinned table).
 *
 * Effects are entries the pure aggregate `computeMods()` (src/game/systems/mods.ts) adds up; behaviour that is more
 * than a number (Burn, Exposed, Close Call and the rest) is marked with a `rule` entry and tuned by `TREE_FX` below.
 * Node ids are saved (`character.tree.ranks`), so never rename one. Names and lines live in the string table
 * (src/content/strings.ts, TD-007). Pure, deep-frozen and free of browser globals (pinned in tests/tree.test.ts).
 */
import { deepFreeze } from './freeze.ts';
import type { SkillId } from './skills.ts';
import type { ClassId } from './looks.ts';

export type Branch = 'blade' | 'wind' | 'ember' | 'bulwark';
export type NodeBranch = Branch | 'hybrid';
export type NodeKind = 'ability' | 'stat' | 'upgrade' | 'notable' | 'keystone';
/** Where a node sits in its column: the root, the two halves of tiers 2 and 3, the two abilities and the keystone. */
export type NodeSpot = 't1' | 't2l' | 't2r' | 't3l' | 't3r' | 't4' | 't4r' | 't5' | 't5r' | 'hybrid';

/** One rank's effect. Numbers are summed or multiplied by `computeMods()`; a `rule` switches on a behaviour. */
export type ModEffect =
  /** Maximum hearts (hearts). */
  | { k: 'maxHearts'; add: number }
  /** Run speed (ratio, multiplied). */
  | { k: 'run'; mul: number }
  /** Dash cooldown (ratio, multiplied; never below `TREE_RULES.dashCooldownFloor`). */
  | { k: 'dashCooldown'; mul: number }
  /** Dash cooldown added after the floor (s). */
  | { k: 'dashCooldownAdd'; add: number }
  /** Blade damage on chain swing 1 or 2 (HP). */
  | { k: 'swing'; swing: 1 | 2; add: number }
  /** Every ability hit that is not flat (HP). */
  | { k: 'abilityDamage'; add: number }
  /** One skill's damage (HP). */
  | { k: 'skillDamage'; skill: SkillId; add: number }
  /** Every ability's cooldown (s, added; never below `TREE_RULES.abilityCooldownFloor`). */
  | { k: 'abilityCooldown'; add: number }
  /** One skill's base cooldown, replacing `SKILL_RULES.cooldown` (s). */
  | { k: 'skillCooldown'; skill: SkillId; set: number }
  /** The Shield Bash's stun (s, replacing). */
  | { k: 'bashStun'; set: number }
  /** The Phantom Step's travel time (s, replacing). */
  | { k: 'phantomTravel'; set: number }
  /** Air dashes per airtime (dashes). */
  | { k: 'airDashes'; add: number }
  /** A behaviour, tuned in `TREE_FX` (none). */
  | { k: 'rule'; rule: TreeRule };

export type TreeRule =
  | 'arc-launch'
  | 'opening-strike'
  | 'third-cut'
  | 'edge'
  | 'echo-twice'
  | 'close-call'
  | 'gale-dancer'
  | 'twin-splash'
  | 'twin-bolt'
  | 'scorch'
  | 'cinder-feast'
  | 'wildfire'
  | 'bash-through'
  | 'aegis-flask'
  | 'ward-riposte'
  | 'last-stand'
  | 'drawing-cut'
  | 'cinder-wake'
  | 'anvil-strike'
  | 'hearth-ward';

export interface TreeNode {
  id: string;
  branch: NodeBranch;
  kind: NodeKind;
  tier: 1 | 2 | 3 | 4 | 5;
  spot: NodeSpot;
  /** Ranks it can be learned to. */
  ranks: number;
  /** Points for each rank, first rank first. A root's is a foreign class's price; your own class's root is free. */
  cost: readonly number[];
  /** Owned nodes needed in each branch before it can be learned (the root counts). */
  needsOwned: Readonly<Partial<Record<Branch, number>>>;
  /** The class skill this node is (roots) or upgrades. */
  root?: SkillId;
  /** One list per rank: what that rank adds. */
  effects: readonly (readonly ModEffect[])[];
  /** Built in a later step: shown, but it cannot be learned yet (no node is, since T-077 built the four abilities). */
  soon?: boolean;
}

/** Rules every node obeys (spec §3, §8). */
export const TREE_RULES = deepFreeze({
  /** One hit on a boss deals at most this, Bloodstone and every node included (HP). */
  bossHitCap: 3,
  /** No ability recharges faster than this (s). */
  abilityCooldownFloor: 2,
  /** The tree never brings the dash's cooldown below this; a relic or blessing that already did keeps its value (s). */
  dashCooldownFloor: 0.3,
  /** A class's own root is owned from the start; another class's costs this (points). */
  foreignRootCost: 2,
  /** Ward hearts held at once, from every source (hearts). */
  wardCap: 1,
  /** Branch columns on the screen, left to right. */
  branches: ['blade', 'wind', 'ember', 'bulwark'] as Branch[],
});

/** Each class's own branch. */
export const CLASS_BRANCH: Readonly<Record<ClassId, Branch>> = deepFreeze({ blade: 'blade', wind: 'wind', ember: 'ember', bulwark: 'bulwark' });

/** Each branch's root (its class skill). */
export const BRANCH_ROOT: Readonly<Record<Branch, SkillId>> = deepFreeze({
  blade: 'rising-arc',
  wind: 'phantom-step',
  ember: 'ember-bolt',
  bulwark: 'shield-bash',
});

/** `respecCost(n) = min(cap, round(base × growth^n))` souls, n = respecs paid, less one per level gained since. */
export const RESPEC = deepFreeze({
  /** The first respec's price (souls). */
  base: 20,
  /** Each respec paid multiplies the next price by this (ratio). */
  growth: 1.8,
  /** The price never goes above this (souls). */
  cap: 300,
});

/** The price of the next respec, `n` being `character.tree.respecs` (souls): 20, 36, 65, 117, 210, then 300. */
export function respecCost(n: number): number {
  return Math.min(RESPEC.cap, Math.round(RESPEC.base * RESPEC.growth ** Math.max(0, Math.floor(n))));
}

/** The keywords and the behaviour nodes, tuned (s, px, px/s, HP, hearts). */
export const TREE_FX = deepFreeze({
  /** Burn: 1 damage a second for `ticks` seconds (Wildfire: `wildfireTicks`); reapplied, it starts over. */
  burn: { damage: 1, interval: 1, ticks: 2, wildfireTicks: 3, frameRate: 8 },
  /** Exposed: for this long after a non-boss is launched or thrown back (s). */
  exposed: { thrown: 0.5 },
  /** High Crescent II: the Arc launches non-bosses upward (px/s). */
  arcLaunch: { vy: 180 },
  /** Opening Strike: a blade hit on an Exposed foe (HP, s). */
  openingStrike: { bonus: 1, hitstop: 0.03 },
  /** Third Cut: the third chain swing (s, HP, px/s). It can start at `BLADE.chainAt` into swing 2. */
  thirdCut: { activeStart: 0.06, activeEnd: 0.16, doneAt: 0.32, bonus: 1, throwVx: 160 },
  /** Duelist's Oath: a blade hit within `window` of the last raises Edge, up to `max`; at `max` hits deal `bonus`. */
  edge: { window: 1.5, max: 3, bonus: 1 },
  /** Long Shadow II: the phantom cuts again this long after its first cut (s). */
  echoTwice: { delay: 0.15 },
  /** Close Call: the cooldown taken off, how long every foe on screen is Exposed, the teal flash (s). */
  closeCall: { cooldownCut: 1.5, exposed: 1, flash: 0.22 },
  /** Gale Dancer: the dash's damage, at most once per foe per `every` (HP, s). */
  galeDancer: { damage: 1, every: 1 },
  /** Twin Bolt: the burst's flat splash and its reach; the second bolt's delay, rise and damage (HP, px, s). */
  twinBolt: { splash: 1, radius: 20, delay: 0.14, rise: 4, damage: 1 },
  /** Cinder Feast: an Ember kill leaves a mote that heals, at most once per `every` (hearts, s). */
  cinderFeast: { heal: 1, every: 20, life: 6, reach: 10 },
  /** Wildfire: an Ember kill sets every foe this close burning (px). */
  wildfire: { radius: 56 },
  /** Ward Riposte: the pulse when a guard or a ward takes a blow (px, HP, s). */
  wardRiposte: { w: 72, h: 16, damage: 1, stun: 0.6, every: 1, show: 0.16 },
  /** Last Stand: a blow that would take the last heart (px, s). */
  lastStand: { radius: 72, stun: 1.5, invulnerable: 1 },
  /** Drawing Cut: the first swing started this soon after a dash or Phantom Step ends (s, HP). */
  drawingCut: { window: 0.4, bonus: 1 },
  /** Cinder Wake: burning ground behind a dash (s, px, tiles). */
  cinderWake: { life: 1.2, spacing: 16, max: 8, h: 8 },
  /** Anvil Strike: a blade hit on a stunned foe (s). */
  anvilStrike: { stunAdd: 0.4, cooldownCut: 0.5 },
  /** Hearth Ward: an Ember kill grants a ward heart, at most once per `every` (s). */
  hearthWard: { every: 12 },
});

const rule = (r: TreeRule): ModEffect => ({ k: 'rule', rule: r });

const N = (n: TreeNode): TreeNode => n;

/** Every node, in the screen's focus order: Blade, Wind, Ember, Bulwark (T1, T2L, T2R, T3L, T3R, T4, T5), then the hybrids. */
export const TREE: readonly TreeNode[] = deepFreeze([
  // ── Blade (steel and gold): melee punisher ──
  N({ id: 'rising-arc', branch: 'blade', kind: 'ability', tier: 1, spot: 't1', ranks: 1, cost: [2], needsOwned: {}, root: 'rising-arc', effects: [[]] }),
  N({ id: 'keen-edge', branch: 'blade', kind: 'stat', tier: 2, spot: 't2l', ranks: 3, cost: [1, 2, 2], needsOwned: { blade: 1 }, effects: [[{ k: 'swing', swing: 2, add: 1 }], [{ k: 'swing', swing: 1, add: 1 }], [{ k: 'swing', swing: 2, add: 1 }]] }),
  N({
    id: 'high-crescent',
    branch: 'blade',
    kind: 'upgrade',
    tier: 2,
    spot: 't2r',
    ranks: 3,
    cost: [1, 1, 2],
    needsOwned: { blade: 1 },
    root: 'rising-arc',
    effects: [[{ k: 'skillDamage', skill: 'rising-arc', add: 1 }], [{ k: 'skillCooldown', skill: 'rising-arc', set: 3.5 }, rule('arc-launch')], [{ k: 'skillCooldown', skill: 'rising-arc', set: 2.9 }]],
  }),
  N({ id: 'opening-strike', branch: 'blade', kind: 'notable', tier: 3, spot: 't3l', ranks: 1, cost: [2], needsOwned: { blade: 2 }, effects: [[rule('opening-strike')]] }),
  N({ id: 'third-cut', branch: 'blade', kind: 'notable', tier: 3, spot: 't3r', ranks: 1, cost: [2], needsOwned: { blade: 2 }, effects: [[rule('third-cut')]] }),
  N({ id: 'iron-gyre', branch: 'blade', kind: 'ability', tier: 4, spot: 't4', ranks: 1, cost: [2], needsOwned: { blade: 3 }, effects: [[]] }),
  N({ id: 'rift-cross', branch: 'blade', kind: 'ability', tier: 4, spot: 't4r', ranks: 1, cost: [2], needsOwned: { blade: 3 }, effects: [[]] }),
  N({ id: 'duelists-oath', branch: 'blade', kind: 'keystone', tier: 5, spot: 't5', ranks: 1, cost: [3], needsOwned: { blade: 5 }, effects: [[rule('edge'), { k: 'maxHearts', add: -1 }]] }),
  N({ id: 'crownfall', branch: 'blade', kind: 'ability', tier: 5, spot: 't5r', ranks: 1, cost: [3], needsOwned: { blade: 5 }, effects: [[]] }),
  // ── Wind (teal): mobility and evasion ──
  N({ id: 'phantom-step', branch: 'wind', kind: 'ability', tier: 1, spot: 't1', ranks: 1, cost: [2], needsOwned: {}, root: 'phantom-step', effects: [[]] }),
  N({
    id: 'fleet-foot',
    branch: 'wind',
    kind: 'stat',
    tier: 2,
    spot: 't2l',
    ranks: 3,
    cost: [1, 2, 2],
    needsOwned: { wind: 1 },
    effects: [
      [{ k: 'run', mul: 1.05 }, { k: 'dashCooldown', mul: 0.85 }],
      [{ k: 'run', mul: 1.05 }, { k: 'dashCooldown', mul: 0.85 }], [{ k: 'dashCooldown', mul: 0.88 }]],
  }),
  N({
    id: 'long-shadow',
    branch: 'wind',
    kind: 'upgrade',
    tier: 2,
    spot: 't2r',
    ranks: 3,
    cost: [1, 1, 2],
    needsOwned: { wind: 1 },
    root: 'phantom-step',
    effects: [[{ k: 'phantomTravel', set: 0.29 }], [rule('echo-twice')], [{ k: 'skillDamage', skill: 'phantom-step', add: 1 }]],
  }),
  N({ id: 'close-call', branch: 'wind', kind: 'notable', tier: 3, spot: 't3l', ranks: 1, cost: [2], needsOwned: { wind: 2 }, effects: [[rule('close-call')]] }),
  N({ id: 'second-wind', branch: 'wind', kind: 'notable', tier: 3, spot: 't3r', ranks: 1, cost: [1], needsOwned: { wind: 2 }, effects: [[{ k: 'airDashes', add: 1 }]] }),
  N({ id: 'lingering-shade', branch: 'wind', kind: 'ability', tier: 4, spot: 't4', ranks: 1, cost: [2], needsOwned: { wind: 3 }, effects: [[]] }),
  N({ id: 'gale-snare', branch: 'wind', kind: 'ability', tier: 4, spot: 't4r', ranks: 1, cost: [2], needsOwned: { wind: 3 }, effects: [[]] }),
  N({
    id: 'gale-dancer',
    branch: 'wind',
    kind: 'keystone',
    tier: 5,
    spot: 't5',
    ranks: 1,
    cost: [3],
    needsOwned: { wind: 5 },
    effects: [[rule('gale-dancer'), { k: 'dashCooldownAdd', add: 0.15 }]],
  }),
  N({ id: 'echo-wing', branch: 'wind', kind: 'ability', tier: 5, spot: 't5r', ranks: 1, cost: [3], needsOwned: { wind: 5 }, effects: [[]] }),
  // ── Ember (flame): ranged and Burn ──
  N({ id: 'ember-bolt', branch: 'ember', kind: 'ability', tier: 1, spot: 't1', ranks: 1, cost: [2], needsOwned: {}, root: 'ember-bolt', effects: [[]] }),
  N({
    id: 'kindled-will',
    branch: 'ember',
    kind: 'stat',
    tier: 2,
    spot: 't2l',
    ranks: 3,
    cost: [1, 2, 2],
    needsOwned: { ember: 1 },
    effects: [[{ k: 'abilityDamage', add: 1 }], [{ k: 'abilityCooldown', add: -1 }], [{ k: 'abilityCooldown', add: -0.5 }]],
  }),
  N({
    id: 'twin-bolt',
    branch: 'ember',
    kind: 'upgrade',
    tier: 2,
    spot: 't2r',
    ranks: 3,
    cost: [1, 1, 2],
    needsOwned: { ember: 1 },
    root: 'ember-bolt',
    effects: [[rule('twin-splash')], [rule('twin-bolt')], [{ k: 'skillDamage', skill: 'ember-bolt', add: 1 }]],
  }),
  N({ id: 'scorch', branch: 'ember', kind: 'notable', tier: 3, spot: 't3l', ranks: 1, cost: [2], needsOwned: { ember: 2 }, effects: [[rule('scorch')]] }),
  N({ id: 'cinder-feast', branch: 'ember', kind: 'notable', tier: 3, spot: 't3r', ranks: 1, cost: [1], needsOwned: { ember: 2 }, effects: [[rule('cinder-feast')]] }),
  N({ id: 'kindling-pillar', branch: 'ember', kind: 'ability', tier: 4, spot: 't4', ranks: 1, cost: [2], needsOwned: { ember: 3 }, effects: [[]] }),
  N({ id: 'ash-comet', branch: 'ember', kind: 'ability', tier: 4, spot: 't4r', ranks: 1, cost: [2], needsOwned: { ember: 3 }, effects: [[]] }),
  N({
    id: 'wildfire',
    branch: 'ember',
    kind: 'keystone',
    tier: 5,
    spot: 't5',
    ranks: 1,
    cost: [3],
    needsOwned: { ember: 5 },
    effects: [[rule('wildfire'), { k: 'abilityCooldown', add: 1 }]],
  }),
  N({ id: 'pyre-heart', branch: 'ember', kind: 'ability', tier: 5, spot: 't5r', ranks: 1, cost: [3], needsOwned: { ember: 5 }, effects: [[]] }),
  // ── Bulwark (ward blue): survival and stun ──
  N({ id: 'shield-bash', branch: 'bulwark', kind: 'ability', tier: 1, spot: 't1', ranks: 1, cost: [2], needsOwned: {}, root: 'shield-bash', effects: [[]] }),
  N({
    id: 'stout-heart',
    branch: 'bulwark',
    kind: 'stat',
    tier: 2,
    spot: 't2l',
    ranks: 3,
    cost: [1, 2, 2],
    needsOwned: { bulwark: 1 },
    effects: [[{ k: 'maxHearts', add: 1 }], [{ k: 'maxHearts', add: 1 }], [{ k: 'maxHearts', add: 1 }]],
  }),
  N({
    id: 'iron-bash',
    branch: 'bulwark',
    kind: 'upgrade',
    tier: 2,
    spot: 't2r',
    ranks: 3,
    cost: [1, 1, 2],
    needsOwned: { bulwark: 1 },
    root: 'shield-bash',
    effects: [[{ k: 'bashStun', set: 1.8 }], [rule('bash-through')], [{ k: 'bashStun', set: 2.3 }]],
  }),
  N({ id: 'aegis-flask', branch: 'bulwark', kind: 'notable', tier: 3, spot: 't3l', ranks: 1, cost: [1], needsOwned: { bulwark: 2 }, effects: [[rule('aegis-flask')]] }),
  N({ id: 'ward-riposte', branch: 'bulwark', kind: 'notable', tier: 3, spot: 't3r', ranks: 1, cost: [2], needsOwned: { bulwark: 2 }, effects: [[rule('ward-riposte')]] }),
  N({ id: 'warding-bell', branch: 'bulwark', kind: 'ability', tier: 4, spot: 't4', ranks: 1, cost: [2], needsOwned: { bulwark: 3 }, effects: [[]] }),
  N({ id: 'frostwake', branch: 'bulwark', kind: 'ability', tier: 4, spot: 't4r', ranks: 1, cost: [2], needsOwned: { bulwark: 3 }, effects: [[]] }),
  N({
    id: 'last-stand',
    branch: 'bulwark',
    kind: 'keystone',
    tier: 5,
    spot: 't5',
    ranks: 1,
    cost: [3],
    needsOwned: { bulwark: 5 },
    effects: [[rule('last-stand'), { k: 'run', mul: 0.95 }]],
  }),
  N({ id: 'star-aegis', branch: 'bulwark', kind: 'ability', tier: 5, spot: 't5r', ranks: 1, cost: [3], needsOwned: { bulwark: 5 }, effects: [[]] }),
  // ── Hybrid keystones: 3 owned in each of two branches ──
  N({ id: 'drawing-cut', branch: 'hybrid', kind: 'keystone', tier: 5, spot: 'hybrid', ranks: 1, cost: [3], needsOwned: { blade: 3, wind: 3 }, effects: [[rule('drawing-cut')]] }),
  N({ id: 'cinder-wake', branch: 'hybrid', kind: 'keystone', tier: 5, spot: 'hybrid', ranks: 1, cost: [3], needsOwned: { wind: 3, ember: 3 }, effects: [[rule('cinder-wake')]] }),
  N({ id: 'hearth-ward', branch: 'hybrid', kind: 'keystone', tier: 5, spot: 'hybrid', ranks: 1, cost: [3], needsOwned: { ember: 3, bulwark: 3 }, effects: [[rule('hearth-ward')]] }),
  N({ id: 'anvil-strike', branch: 'hybrid', kind: 'keystone', tier: 5, spot: 'hybrid', ranks: 1, cost: [3], needsOwned: { blade: 3, bulwark: 3 }, effects: [[rule('anvil-strike')]] }),
]);

/** Nodes by id. */
export const TREE_NODES: ReadonlyMap<string, TreeNode> = new Map(TREE.map((n) => [n.id, n]));

/** A node by id, or undefined for an id the tree does not know (an older save's). */
export function treeNode(id: string): TreeNode | undefined {
  return TREE_NODES.get(id);
}

/**
 * Hit points the info pane's breakpoint line counts against (spec §6), by foe `kind`: a test pins each equal to the
 * foe's own table, so this never imports `data/aurelheim.ts` (rule 6) and still cannot drift (HP).
 */
export const DISPLAY_HP: Readonly<Record<string, { name: string; hp: number }>> = deepFreeze({
  crow: { name: 'Crow', hp: 1 },
  skeleton: { name: 'Skeleton', hp: 3 },
  rarch: { name: 'Archer', hp: 3 },
  rsword: { name: 'Swordsman', hp: 4 },
  rsent: { name: 'Sentinel', hp: 5 },
  rchamp: { name: 'Champion', hp: 9 },
});
