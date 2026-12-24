/**
 * The twelve materials of the Hearthwild (T-176), in the catalogue's tier order. Each has a use of its own, so finding
 * a new ore always changes what you can do and never only a number.
 */
export type MaterialId =
  | 'timber' | 'stone' | 'bone' | 'copper' | 'iron' | 'silver' | 'ember' | 'gilded' | 'crimson' | 'basalt' | 'obsidian' | 'gatesteel';

export interface Material {
  readonly id: MaterialId;
  readonly name: string;
  readonly tier: number;
  /** What things of it are made from. */
  readonly unit: string;
  /** Where it is worked. */
  readonly at: 'hand' | 'workbench' | 'anvil' | 'deepforge';
  /** What its tools can break (the tiles' `need`), and how fast. */
  readonly power: number;
  readonly speed: number;
  /** Damage of a plain sword of it. */
  readonly edge: number;
  /** Share of a blow a full suit turns. */
  readonly guard: number;
  /** What a room furnished in it alone does for the homestead. */
  readonly nature: string;
  /** The gift its tools and arms carry, in words. */
  readonly gift: string;
}

const m = (id: MaterialId, name: string, tier: number, unit: string, at: Material['at'], power: number, speed: number, edge: number, guard: number, gift: string, nature: string): Material =>
  Object.freeze({ id, name, tier, unit, at, power, speed, edge, guard, gift, nature });

export const MATERIALS: Readonly<Record<MaterialId, Material>> = Object.freeze({
  timber: m('timber', 'Timber', 1, 'wood', 'workbench', 1, 1, 1, 0, 'Cheap, and it grows back.', 'Warm: meals eaten here last a quarter longer.'),
  stone: m('stone', 'Stone', 2, 'stone', 'workbench', 2, 1.15, 1.35, 0.08, 'Heavy enough for copper.', 'Steady: the Blank Tide comes a quarter weaker.'),
  bone: m('bone', 'Bone', 3, 'bone', 'workbench', 2, 1.4, 1.7, 0.12, 'Light in the hand. The dead leave a little more behind.', 'Remembering: the lost linger longer at your stall.'),
  copper: m('copper', 'Copper', 4, 'copper-bar', 'anvil', 3, 1.35, 2.1, 0.17, 'Carries what is sent through it: brass lines are drawn from it.', 'Busy: machines turn a fifth faster.'),
  iron: m('iron', 'Iron', 5, 'iron-bar', 'anvil', 4, 1.5, 2.7, 0.23, 'Holds. Gears, hinges and gates are made of it.', 'Guarded: your watch lamps reach further.'),
  silver: m('silver', 'Silver', 6, 'silver-bar', 'anvil', 5, 1.65, 3.2, 0.28, 'Bites the faceless half as deep again.', 'Clear: every keepsake shows whose it was.'),
  ember: m('ember', 'Ember', 7, 'ember-bar', 'anvil', 6, 1.75, 3.9, 0.32, 'Ore it breaks comes out as metal. What it cuts burns.', 'Bright: the Hearth reaches six paces further.'),
  gilded: m('gilded', 'Gold', 8, 'gilded-bar', 'anvil', 6, 2.6, 4.2, 0.34, 'The fastest tools there are, for as far as they can bite.', 'Splendid: guests pay a tenth more.'),
  crimson: m('crimson', 'Bloodglass', 9, 'crimson-raw', 'deepforge', 7, 1.9, 5.2, 0.4, 'Gives back a little of the life it takes.', 'Living: sleep mends every heart, and one beyond.'),
  basalt: m('basalt', 'Basalt', 10, 'basalt-raw', 'deepforge', 7, 1.8, 5.6, 0.46, 'Blows from it shake the ground.', 'Banked: what burns in the Hearth lasts twice as long.'),
  obsidian: m('obsidian', 'Nightglass', 11, 'obsidian-raw', 'deepforge', 9, 2.1, 6.8, 0.48, 'An edge that finds the gap: one blow in five strikes twice as hard.', 'Hushed: nothing hostile rises within the light.'),
  gatesteel: m('gatesteel', 'Gatesteel', 12, 'gatesteel-bar', 'deepforge', 10, 2.3, 7.8, 0.55, 'Remembers every door. Gates are cut from it.', 'Open: from any waylight you can step to every bell you have rung in the Well.'),
});

export const MATERIAL_IDS = Object.freeze(Object.keys(MATERIALS)) as readonly MaterialId[];
