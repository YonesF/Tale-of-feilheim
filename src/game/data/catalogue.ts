/**
 * The item catalogue (T-065, D-050): every item the game knows, its use, its stack, where it comes from, its recipe
 * and its icon. The owner chose "Tiers × families": twelve material tiers, each giving the same families of tools,
 * blocks, weapons, armour, light and furniture; and "Common crafted, rare found": each tier crafts a basic sword,
 * spear, bow and hammer, while named and rare weapons only drop in dungeons and from bosses (`items-rare.ts`).
 * Potions, gems, trinkets, drops and decor are in `items-misc.ts`.
 *
 * Every item builds, digs, fights or lights something (R-P1). An item is `live` once the system that uses it is in
 * the game; until then it is `planned`: it has its icon and its recipe here, but no recipe offers it and nothing
 * drops it, so the player never holds an item that does nothing. Since D-148 the story holds no items at all: only the
 * Hearthwild reads this catalogue, for its icons.
 *
 * Ids are stable: a save holds them (Save v2, D-049). A renamed id goes in `ITEM_ALIASES`. Pure data, Node-safe.
 */
import { RARE_ITEMS } from './items-rare.ts';
import { MISC_ITEMS } from './items-misc.ts';

/** The twelve material tiers, in order: the surface, the Undercroft, the Buried Kingdom and the Gate Below. */
export const MATERIALS = [
  { id: 'timber', name: 'Timber', kind: 'wood', stratum: 'surface' },
  { id: 'stone', name: 'Stone', kind: 'rock', stratum: 'surface' },
  { id: 'bone', name: 'Bone', kind: 'bone', stratum: 'undercroft' },
  { id: 'copper', name: 'Copper', kind: 'metal', stratum: 'undercroft' },
  { id: 'iron', name: 'Iron', kind: 'metal', stratum: 'undercroft' },
  { id: 'silver', name: 'Silver', kind: 'metal', stratum: 'undercroft' },
  { id: 'ember', name: 'Emberforged', kind: 'metal', stratum: 'buried' },
  { id: 'gilded', name: 'Gilded', kind: 'metal', stratum: 'buried' },
  { id: 'crimson', name: 'Crimson', kind: 'crystal', stratum: 'buried' },
  { id: 'basalt', name: 'Basalt', kind: 'rock', stratum: 'gate' },
  { id: 'obsidian', name: 'Obsidian', kind: 'crystal', stratum: 'gate' },
  { id: 'gatesteel', name: 'Gate-steel', kind: 'metal', stratum: 'gate' },
] as const;

export type MaterialId = (typeof MATERIALS)[number]['id'];
export type MaterialKind = (typeof MATERIALS)[number]['kind'];

/** What an item does in the hand or in the world. */
export type ItemUse =
  | 'tool' // digs (picks) or fells (axes)
  | 'block' // placed as a tile
  | 'material' // crafts other things
  | 'weapon'
  | 'armour'
  | 'light'
  | 'furniture' // placed in a home or a camp
  | 'station' // placed; crafting near it unlocks its recipes
  | 'consumable'
  | 'trinket' // worn: rings, amulets, charms
  | 'decor'
  | 'key';

export type ItemSource = 'gather' | 'craft' | 'dungeon' | 'boss' | 'drop' | 'merchant';

export interface ItemIcon {
  /** The template in `scripts/art/icons/` (checked at build time). */
  readonly t: string;
  /** Primary, secondary and accent ramps (`RAMPS` in `scripts/art/icons/core.ts`). */
  readonly p: string;
  readonly s?: string;
  readonly a?: string;
  /** Grade: 0 basic (tiers 1–4), 1 fine (5–8), 2 ornate (9–12). */
  readonly g: number;
}

export interface CatalogueItem {
  readonly id: string;
  readonly name: string;
  readonly use: ItemUse;
  /** The family it belongs to (pick, sword, door, potion …). */
  readonly family: string;
  /** Its material tier, 1–12, for tiered items. */
  readonly tier?: number;
  readonly material?: MaterialId;
  /** The tile a block placed while the story could be built in (until D-148). */
  readonly places?: string;
  /** A pick's power: it breaks ground whose hardness is no higher. */
  readonly power?: number;
  readonly stack: number;
  readonly source: ItemSource;
  /** `live` once a system uses it; `planned` until then (never offered, never dropped). */
  readonly status: 'live' | 'planned';
  /** One line for the bag: what it is for. */
  readonly note: string;
  readonly icon: ItemIcon;
}

export interface CatalogueRecipe {
  readonly id: string;
  readonly makes: string;
  readonly count: number;
  readonly needs: Readonly<Record<string, number>>;
  /** Where it is made: by hand, or near a station's family (workbench, furnace, anvil …). */
  readonly at: 'hand' | 'workbench' | 'furnace' | 'anvil';
}

const STACK = { block: 999, material: 999, gear: 1, light: 99, furniture: 99, consumable: 20, trinket: 1, decor: 99 } as const;

/** The families every tier makes, the materials each applies to, and how each is named and made. */
interface Family {
  readonly id: string;
  readonly use: ItemUse;
  readonly stack: number;
  readonly kinds?: readonly MaterialKind[];
  readonly skip?: readonly MaterialId[];
  /** The item's name from the material's. */
  readonly name: (m: string, kind: MaterialKind) => string;
  readonly note: (m: string, kind: MaterialKind) => string;
  /** The template (by material kind where they differ). */
  readonly t: (kind: MaterialKind, mat: MaterialId) => string;
  /** The secondary/accent ramps for its icon. */
  readonly s?: string;
  readonly a?: string;
}

const lower = (s: string) => s.toLowerCase();

export const FAMILIES: readonly Family[] = [
  // Raw and refined materials.
  {
    id: 'raw', use: 'material', stack: STACK.material,
    name: (m, k) => (k === 'wood' ? 'Stick' : k === 'rock' ? m : k === 'bone' ? 'Bone' : k === 'crystal' ? `${m} shard` : m === 'Emberforged' ? 'Emberstone' : `${m} ore`),
    note: (m, k) => (k === 'metal' ? `Raw ${lower(m)} from the vein. Smelted into bars.` : k === 'crystal' ? `A shard of ${lower(m)}. Cut, set and worked into gear.` : k === 'bone' ? 'Old bone from the ossuaries. Tools, charms and grim furniture.' : 'Gathered, then crafted.'),
    t: (k) => (k === 'wood' ? 'log' : k === 'rock' ? 'block' : k === 'bone' ? 'bones' : k === 'crystal' ? 'crystal' : 'ore'),
  },
  {
    id: 'bar', use: 'material', stack: STACK.material, kinds: ['metal'],
    name: (m) => `${m} bar`, note: (m) => `Smelted ${lower(m)}. Tools, weapons and armour are made from bars.`, t: () => 'bar',
  },
  {
    id: 'block', use: 'block', stack: STACK.block, skip: ['stone', 'basalt'],
    name: (m) => `${m} block`, note: (m) => `A solid block of ${lower(m)}. Builds walls and floors.`, t: () => 'block',
  },
  {
    id: 'brick', use: 'block', stack: STACK.block, skip: ['timber'],
    name: (m) => `${m} bricks`, note: (m) => `Dressed ${lower(m)}. A finer wall for a home.`, t: () => 'brick',
  },
  {
    id: 'platform', use: 'block', stack: STACK.block,
    name: (m, k) => (k === 'wood' ? 'Plank' : `${m} platform`), note: () => 'A thin platform: stand on it, or drop through it.', t: () => 'platform',
  },
  {
    id: 'pillar', use: 'block', stack: STACK.block,
    name: (m) => `${m} pillar`, note: () => 'A column to stand in a wall or a hall. You can walk behind it.', t: () => 'pillar',
  },
  {
    id: 'door', use: 'furniture', stack: STACK.furniture,
    name: (m) => `${m} door`, note: () => 'Opens to the wanderer, closes to what lives in the dark.', t: () => 'door', s: 'iron',
  },
  {
    id: 'ladder', use: 'block', stack: STACK.block,
    name: (m, k) => (k === 'metal' ? `${m} chain ladder` : `${m} ladder`), note: () => 'Climb up and down a shaft you dug.', t: () => 'ladder',
  },
  // Tools.
  {
    id: 'pick', use: 'tool', stack: STACK.gear,
    name: (m) => `${m} pick`, note: (m) => `Breaks soil and rock, and veins up to ${lower(m)}'s hardness. Ward stone never yields.`, t: () => 'pick', s: 'timber',
  },
  {
    id: 'axe', use: 'tool', stack: STACK.gear,
    name: (m) => `${m} axe`, note: () => 'Fells dead trees and old beams for timber.', t: () => 'axe', s: 'timber',
  },
  // Weapons: each tier crafts these four (and arrows for its bow).
  { id: 'sword', use: 'weapon', stack: STACK.gear, name: (m) => `${m} sword`, note: () => 'A blade for the strike: quick and even.', t: () => 'sword', s: 'leather' },
  { id: 'spear', use: 'weapon', stack: STACK.gear, name: (m) => `${m} spear`, note: () => 'Long reach ahead, slower to recover.', t: () => 'spear', s: 'timber' },
  { id: 'bow', use: 'weapon', stack: STACK.gear, name: (m) => `${m} bow`, note: () => 'Looses arrows from a distance.', t: () => 'bow', s: 'white' },
  { id: 'warhammer', use: 'weapon', stack: STACK.gear, name: (m) => `${m} hammer`, note: () => 'Heavy and slow; staggers what it hits.', t: () => 'warhammer', s: 'timber' },
  { id: 'arrows', use: 'weapon', stack: 999, name: (m) => `${m} arrows`, note: () => 'For any bow. Better heads strike harder.', t: () => 'arrows', s: 'timber', a: 'white' },
  // Armour.
  { id: 'helm', use: 'armour', stack: STACK.gear, skip: ['timber'], name: (m) => `${m} helm`, note: () => 'Worn on the head.', t: () => 'helm', s: 'leather' },
  { id: 'cuirass', use: 'armour', stack: STACK.gear, skip: ['timber'], name: (m) => `${m} cuirass`, note: () => 'Worn on the body.', t: () => 'cuirass', s: 'leather' },
  { id: 'greaves', use: 'armour', stack: STACK.gear, skip: ['timber'], name: (m) => `${m} greaves`, note: () => 'Worn on the legs.', t: () => 'greaves', s: 'leather' },
  { id: 'shield', use: 'armour', stack: STACK.gear, name: (m) => `${m} shield`, note: () => 'Held in the off hand: a guard that holds.', t: () => 'shield', s: 'timber' },
  // Light: the only pressure in the dark (DIGGING_AND_BUILDING).
  { id: 'torch', use: 'light', stack: STACK.light, name: (m) => `${m} torch`, note: () => 'Set on a wall or the ground. Holds the dark back.', t: () => 'torch', a: 'fire' },
  { id: 'lantern', use: 'light', stack: STACK.light, name: (m) => `${m} lantern`, note: () => 'Hangs from a ceiling or a post. A steady light.', t: () => 'lantern', s: 'glass', a: 'fire' },
  { id: 'candle', use: 'light', stack: STACK.light, name: (m) => `${m} candlestick`, note: () => 'A small light for a table or a shelf.', t: () => 'candle', s: 'white', a: 'fire' },
  { id: 'chandelier', use: 'light', stack: STACK.light, name: (m) => `${m} chandelier`, note: () => 'Lights a whole hall from above.', t: () => 'chandelier', a: 'fire' },
  // Furniture: what makes a home (D-044).
  { id: 'chair', use: 'furniture', stack: STACK.furniture, name: (m) => `${m} chair`, note: () => 'A seat. A home needs one.', t: () => 'chair' },
  { id: 'table', use: 'furniture', stack: STACK.furniture, name: (m) => `${m} table`, note: () => 'A table. A home needs one.', t: () => 'table' },
  { id: 'bed', use: 'furniture', stack: STACK.furniture, name: (m) => `${m} bed`, note: () => 'Rest here. A home needs one.', t: () => 'bed', s: 'red' },
  { id: 'chest', use: 'furniture', stack: STACK.furniture, name: (m) => `${m} chest`, note: () => 'Stores what the bag cannot carry.', t: () => 'chest', s: 'iron' },
  { id: 'bookcase', use: 'furniture', stack: STACK.furniture, name: (m) => `${m} bookcase`, note: () => 'Shelves for books and finds.', t: () => 'bookcase', s: 'red', a: 'blue' },
  {
    id: 'station', use: 'station', stack: STACK.furniture,
    name: (m, k) => (k === 'wood' ? 'Workbench' : k === 'rock' ? `${m} furnace` : `${m} anvil`),
    note: (m, k) => (k === 'wood' ? 'Build near it: furniture, doors and ladders.' : k === 'rock' ? 'Smelts ore into bars.' : `Forges ${lower(m)} tools, weapons and armour.`),
    t: (k) => (k === 'wood' ? 'workbench' : k === 'rock' ? 'furnace' : 'anvil'), a: 'fire',
  },
];

/** The tiles today's live blocks place, and the ids they keep from T-055 (saves hold them). */
const LIVE: Readonly<Record<string, { id: string; places?: string; power?: number; note?: string }>> = {
  'timber:raw': { id: 'stick', note: 'Dry roots. Three, with three stones, make a pick; one makes two planks.' },
  'stone:raw': { id: 'stone', places: 'r', note: 'Loose stone. Three, with three sticks, make a pick; it also builds a wall.' },
  'timber:platform': { id: 'plank', places: 'p', note: 'A plank to stand on and to jump up through.' },
  'stone:pick': { id: 'stone-pick', power: 2 },
  // Crafting v2 (T-063): the stations, the Undercroft's ores and bars, a pick for each, and a block for each to build with.
  'timber:station': { id: 'timber-station', places: 'n' },
  'stone:station': { id: 'stone-station', places: 'f' },
  'copper:station': { id: 'copper-station', places: 'a' },
  'timber:block': { id: 'timber-block', places: 'h' },
  'stone:brick': { id: 'stone-brick', places: 's' },
  'bone:raw': { id: 'bone-raw' },
  'bone:brick': { id: 'bone-brick', places: 'j' },
  'bone:pick': { id: 'bone-pick' },
  'copper:raw': { id: 'copper-raw' },
  'copper:bar': { id: 'copper-bar' },
  'copper:brick': { id: 'copper-brick', places: 'c' },
  'copper:pick': { id: 'copper-pick' },
  'iron:raw': { id: 'iron-raw' },
  'iron:bar': { id: 'iron-bar' },
  'iron:brick': { id: 'iron-brick', places: 'x' },
  'iron:pick': { id: 'iron-pick' },
  'silver:raw': { id: 'silver-raw' },
  'silver:bar': { id: 'silver-bar' },
  'silver:brick': { id: 'silver-brick', places: 'y' },
  'silver:pick': { id: 'silver-pick' },
  'ember:raw': { id: 'ember-raw' },
  'ember:bar': { id: 'ember-bar' },
  'ember:brick': { id: 'ember-brick', places: 'z' },
  'ember:pick': { id: 'ember-pick' },
};

/** Ids that changed: a save holding the old id gets the new item (Save v2 restores through this). */
export const ITEM_ALIASES: Readonly<Record<string, string>> = Object.freeze({ pick: 'stone-pick' });

/** A part in the item's own material would blur into it (a timber pick's head on a timber haft): it takes a darker one. */
const apart = (s: string, material: string) => (s !== material ? s : material === 'timber' ? 'leather' : 'basalt');

const grade = (tier: number) => (tier <= 4 ? 0 : tier <= 8 ? 1 : 2);

function tiered(): CatalogueItem[] {
  const out: CatalogueItem[] = [];
  MATERIALS.forEach((m, i) => {
    const tier = i + 1;
    for (const f of FAMILIES) {
      if (f.kinds && !(f.kinds as readonly string[]).includes(m.kind)) continue;
      if (f.skip?.includes(m.id)) continue;
      const live = LIVE[`${m.id}:${f.id}`];
      const t = f.t(m.kind, m.id);
      out.push({
        id: live?.id ?? `${m.id}-${f.id}`,
        name: f.name(m.name, m.kind),
        use: m.kind === 'rock' && f.id === 'raw' ? 'block' : f.use,
        family: f.id,
        tier,
        material: m.id,
        ...(live?.places ? { places: live.places } : {}),
        ...(f.id === 'pick' ? { power: live?.power ?? tier } : {}),
        stack: f.stack,
        source: f.id === 'raw' ? 'gather' : 'craft',
        status: live ? 'live' : 'planned',
        note: live?.note ?? f.note(m.name, m.kind),
        icon: { t, p: m.id, ...(f.s ? { s: apart(f.s, m.id) } : {}), ...(f.a ? { a: f.a } : {}), g: grade(tier) },
      });
    }
  });
  return out;
}

/** Soil: the one live block outside the tiers (T-055). */
const SOIL: CatalogueItem = {
  id: 'soil', name: 'Soil', use: 'block', family: 'raw', places: 'd', stack: STACK.block, source: 'gather', status: 'live',
  note: 'Packed earth. Fills a gap or builds a step.', icon: { t: 'block', p: 'soil', g: 0 },
};

/** Every item, tiered first (tier by tier), then soil, then the rare and the miscellaneous. */
export const CATALOGUE: readonly CatalogueItem[] = Object.freeze([...tiered(), SOIL, ...RARE_ITEMS, ...MISC_ITEMS]);

/** An item by id (or an alias of one). */
const BY_ID = new Map(CATALOGUE.map((it) => [it.id, it]));
export function item(id: string): CatalogueItem | undefined {
  return BY_ID.get(ITEM_ALIASES[id] ?? id);
}

/** Its place in the icon sheet: the catalogue's order. */
export const ICON_INDEX: ReadonlyMap<string, number> = new Map(CATALOGUE.map((it, i) => [it.id, i]));

const id = (m: MaterialId, f: string) => CATALOGUE.find((it) => it.material === m && it.family === f)?.id;

/**
 * The recipes. Live today (T-055): the stone pick and planks, by hand. The rest are the tiers' recipes, planned with
 * their stations (T-063): a bar from two ore at a furnace; tools, weapons and armour from bars and sticks at the
 * tier's anvil; blocks, light and furniture from the material at a workbench.
 */
function recipes(): CatalogueRecipe[] {
  const out: CatalogueRecipe[] = [
    { id: 'pick', makes: 'stone-pick', count: 1, needs: { stick: 3, stone: 3 }, at: 'hand' },
    { id: 'plank', makes: 'plank', count: 2, needs: { stick: 1 }, at: 'hand' },
  ];
  const cost: Readonly<Record<string, [number, number, number]>> = {
    // [material, sticks, count made]
    block: [1, 0, 1], brick: [2, 0, 1], platform: [1, 0, 2], pillar: [2, 0, 1], door: [6, 0, 1], ladder: [1, 1, 3],
    pick: [3, 2, 1], axe: [3, 2, 1], sword: [4, 1, 1], spear: [3, 3, 1], bow: [3, 2, 1], warhammer: [6, 2, 1], arrows: [1, 1, 20],
    helm: [5, 0, 1], cuirass: [8, 0, 1], greaves: [6, 0, 1], shield: [6, 1, 1],
    torch: [1, 1, 4], lantern: [3, 0, 1], candle: [2, 0, 1], chandelier: [6, 0, 1],
    chair: [4, 0, 1], table: [6, 0, 1], bed: [10, 0, 1], chest: [8, 0, 1], bookcase: [10, 0, 1], station: [10, 0, 1],
  };
  for (const m of MATERIALS) {
    const raw = id(m.id, 'raw')!;
    const bar = m.kind === 'metal' ? id(m.id, 'bar')! : raw;
    if (m.kind === 'metal') out.push({ id: `${m.id}-bar`, makes: bar, count: 1, needs: { [raw]: 2 }, at: 'furnace' });
    for (const f of FAMILIES) {
      const makes = id(m.id, f.id);
      if (!makes || f.id === 'raw' || f.id === 'bar' || (f.id === 'platform' && m.id === 'timber') || (f.id === 'pick' && m.id === 'stone')) continue;
      const [n, sticks, count] = cost[f.id];
      // Timber's material is the stick itself, so its sticks add to the count.
      const needs: Record<string, number> = { [bar]: n };
      if (sticks) needs.stick = (needs.stick ?? 0) + sticks;
      const gear = ['pick', 'axe', 'sword', 'spear', 'bow', 'warhammer', 'arrows', 'helm', 'cuirass', 'greaves', 'shield'].includes(f.id);
      const at = f.id === 'station' && m.kind === 'wood' ? 'hand' : gear && m.kind === 'metal' ? 'anvil' : 'workbench';
      out.push({ id: makes, makes, count, needs, at });
    }
  }
  return out;
}

export const CATALOGUE_RECIPES: readonly CatalogueRecipe[] = Object.freeze(recipes());
