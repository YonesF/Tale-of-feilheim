/**
 * Every item of the Hearthwild (T-176): one frozen table, built from short lists. An item's picture is either a cell of
 * the game's item catalogue (whose 530 pictures the story mostly keeps for later) or one of the sandbox's own.
 *
 * `worth` is what a plain guest thinks fair, in glints. Raw things carry theirs here; what is made gets it from what
 * went into it (data/recipes.ts), so nothing can be bought, turned into something else and sold in a circle.
 */
import { CATALOGUE } from '../../data/catalogue.ts';
import { MATERIALS, MATERIAL_IDS, type MaterialId } from './materials.ts';
import { KITS } from './kits.ts';
import { OBJECTS } from './objects.ts';
import { TILES, WALLS } from './tiles.ts';

export type Kind = 'raw' | 'part' | 'tool' | 'weapon' | 'armour' | 'trinket' | 'offhand' | 'ammo' | 'food' | 'drink' | 'draught' | 'seed' | 'block' | 'wall' | 'object' | 'keepsake' | 'curio' | 'key' | 'plan' | 'use';
export type Lean = 'growth' | 'vein' | 'guest' | 'wake' | 'sky' | 'hush';
export type Arms = 'sword' | 'spear' | 'warhammer' | 'bow' | 'dagger' | 'greatsword' | 'rapier' | 'scythe' | 'sickle' | 'staff' | 'wand' | 'crossbow' | 'flail' | 'mace' | 'halberd' | 'glaive' | 'twinblades' | 'tome' | 'orb';

/** What food, draughts, trinkets, suits and rooms may change. Shares are added to 1; the rest is plain. */
export interface Boon {
  readonly hearts?: number;
  /** Hearts mended a minute. */
  readonly mend?: number;
  /** Size of the carried ember, and how fast it burns down. */
  readonly ember?: number;
  readonly drain?: number;
  readonly speed?: number;
  readonly leap?: number;
  readonly dig?: number;
  readonly might?: number;
  readonly guard?: number;
  readonly luck?: number;
  /** Tiles added to the light you carry. */
  readonly light?: number;
  readonly price?: number;
  readonly reach?: number;
  /** Share of damage given back as life. */
  readonly leech?: number;
  readonly crit?: number;
  /** Ore within so many tiles shows through the rock. */
  readonly sight?: number;
  readonly breath?: number;
  readonly fall?: number;
}
export type Icon = { readonly cat: number } | { readonly own: string };

export interface Item {
  readonly id: string;
  readonly name: string;
  readonly kind: Kind;
  readonly icon: Icon;
  readonly stack: number;
  readonly note: string;
  readonly worth: number;
  readonly tier: number;
  readonly tags: readonly string[];
  readonly tile?: number;
  readonly wall?: number;
  readonly object?: string;
  /** A whole building (data/kits.ts). */
  readonly kit?: string;
  readonly mat?: MaterialId;
  readonly tool?: { readonly pick?: number; readonly axe?: number; readonly speed: number; readonly does?: 'hoe' | 'can' | 'bucket' | 'rod' | 'mallet' };
  readonly arms?: { readonly kind: Arms; readonly might: number; readonly gift?: string };
  readonly slot?: 'helm' | 'cuirass' | 'greaves' | 'trinket' | 'offhand';
  readonly guard?: number;
  readonly boon?: Boon;
  /** Minutes a meal, drink or draught lasts. */
  readonly lasts?: number;
  /** Mended at once: hearts, and share of the ember. */
  readonly heals?: number;
  readonly warms?: number;
  readonly grows?: string;
  readonly keepsake?: { readonly of: string; readonly step: 1 | 2 | 3; readonly tells: string };
  readonly use?: string;
  /** Kindling it gives the Hearth, and what the land remembers by it. */
  readonly burn: number;
  readonly lean?: Lean;
}

type Draft = { -readonly [K in keyof Item]: Item[K] };
const table = new Map<string, Draft>();
const catIndex = new Map(CATALOGUE.map((c, i) => [c.id, i]));
const catOf = (id: string): Icon => {
  const i = catIndex.get(id);
  if (i === undefined) throw new Error(`The catalogue has no ${id}`);
  return { cat: i };
};
const own = (key: string): Icon => ({ own: key });
function put(id: string, name: string, kind: Kind, icon: Icon, worth: number, note: string, r: Partial<Draft> = {}): Draft {
  if (table.has(id)) throw new Error(`Item ${id} twice`);
  const d: Draft = { id, name, kind, icon, stack: 999, note, worth, tier: 0, tags: [], burn: 0, ...r };
  table.set(id, d);
  return d;
}
/** Pictured by the catalogue under the same id. */
const cat = (id: string, name: string, kind: Kind, worth: number, note: string, r: Partial<Draft> = {}) => put(id, name, kind, catOf(id), worth, note, r);

// ── Raw things ──────────────────────────────────────────────────────────────
put('wood', 'Wood', 'raw', catOf('stick'), 1, 'Every tree remembers being a forest.', { burn: 2, tags: ['wood'] });
put('stone', 'Stone', 'raw', catOf('stone'), 1, 'Plenty of it.', { tags: ['rock'] });
put('soil', 'Earth', 'block', catOf('soil'), 1, 'Good for filling holes and growing things.', { tile: 16, tags: ['ground'] });
put('rubble', 'Rubble', 'block', own('rubble'), 1, 'Loose stone, for filling holes that ought to stay filled.', { tile: 17, tags: ['ground'] });
put('bone', 'Bone', 'raw', catOf('bone-raw'), 2, 'Somebody’s. They have stopped using it.', { burn: 2, lean: 'wake' });
put('sand', 'Sand', 'block', catOf('sand'), 1, 'Glass that has not made up its mind.', { tile: 20, tags: ['ground'] });
put('clay', 'Clay', 'raw', catOf('clay'), 2, 'Cold, heavy, willing.', {});
put('coal', 'Coal', 'raw', catOf('coal'), 3, 'Trees, remembered very hard.', { burn: 5, tags: ['fuel'] });
for (const [id, name, w, tier, note] of [
  ['copper', 'Copper ore', 4, 4, 'Green at the edges.'], ['iron', 'Iron ore', 6, 5, 'Rust and weight.'], ['silver', 'Silver ore', 10, 6, 'Bright even in the dark.'],
  ['ember', 'Ember ore', 15, 7, 'Still warm.'], ['gilded', 'Gold ore', 20, 8, 'Nobody has ever thrown it back.'], ['gatesteel', 'Gatesteel ore', 32, 12, 'It hums when a door opens somewhere.'],
] as const) {
  cat(`${id}-raw`, name, 'raw', w, note, { tier, burn: 3, lean: 'vein', tags: ['ore'] });
  cat(`${id}-bar`, `${MATERIALS[id].name} bar`, 'part', 0, MATERIALS[id].gift, { tier, burn: 4, lean: 'vein', mat: id, tags: ['bar'] });
}
cat('crimson-raw', 'Bloodglass', 'raw', 40, 'Warm, and faintly in time with your pulse.', { tier: 9, burn: 6, lean: 'vein', tags: ['bar'] });
cat('basalt-raw', 'Basalt', 'raw', 6, 'Fire that held its breath.', { tier: 10, tags: ['bar'] });
cat('obsidian-raw', 'Nightglass', 'raw', 55, 'You can see yourself in it, a moment late.', { tier: 11, burn: 6, lean: 'vein', tags: ['bar'] });
put('star-raw', 'Star iron', 'raw', own('star-raw'), 60, 'It fell a long way to get here.', { tier: 9, burn: 12, lean: 'sky', tags: ['ore'] });
put('star-bar', 'Star iron bar', 'part', own('star-bar'), 0, 'Weighs nothing at midnight.', { tier: 9, burn: 14, lean: 'sky', tags: ['bar'] });
for (const [g, w] of [['ruby', 30], ['sapphire', 30], ['emerald', 32], ['amethyst', 24], ['topaz', 24], ['diamond', 60], ['moonpearl', 45]] as const) {
  const n = g[0].toUpperCase() + g.slice(1);
  cat(`rough-${g}`, `Rough ${g}`, 'raw', w, 'It needs a wheel and a patient hand.', { tier: 5, tags: ['gem'], burn: 5, lean: 'sky' });
  cat(`cut-${g}`, n, 'part', 0, 'Light goes in and is in no hurry to leave.', { tier: 6, tags: ['gem', 'cut'], burn: 8, lean: 'sky' });
}
put('salt', 'Salt', 'raw', own('salt'), 3, 'A sea was here.', { tags: ['kitchen'] });
cat('brimstone', 'Brimstone', 'raw', 5, 'Smells of argument.', { burn: 8, tags: ['fuel'] });
cat('emberdust', 'Ember dust', 'raw', 6, 'Keeps its glow in a closed fist.', { burn: 10, tags: ['fuel'] });
cat('crystal-dust', 'Crystal dust', 'raw', 5, 'Catches in the lines of your hands.', { lean: 'sky', burn: 3 });
cat('bonemeal', 'Bonemeal', 'part', 0, 'The dead are generous to a garden.', { lean: 'wake', burn: 2 });
cat('grave-ash', 'Quiet ash', 'raw', 4, 'Take a handful and you forget why.', { lean: 'hush', burn: 2 });
cat('resin', 'Resin', 'raw', 2, 'What a tree says when it is hurt.', { burn: 4, tags: ['fuel'] });
cat('tallow', 'Tallow', 'raw', 3, 'Candles, soap, boots.', { burn: 4 });
put('flax', 'Flax', 'raw', own('flax'), 2, 'Blue flowers, grey thread.', { lean: 'growth', burn: 1 });
put('reed', 'Reed', 'raw', own('reed'), 1, 'Baskets, thatch, whistles.', { lean: 'growth', burn: 1 });
put('petal', 'Petals', 'raw', own('petal'), 2, 'They fall all year in the Orchard.', { lean: 'growth', burn: 1 });
put('snowbell', 'Snowbell', 'raw', own('snowbell'), 5, 'Opens only where it is cold enough to be left alone.', { lean: 'hush', burn: 2 });
put('nightrose', 'Nightrose', 'raw', own('nightrose'), 14, 'Its scent is always somebody you knew.', { lean: 'hush', burn: 6, tags: ['flower'] });
put('parchment-bark', 'Bark paper', 'raw', own('parchment-bark'), 2, 'Peels off in sheets, ready to write on.', { burn: 1 });
put('acorn', 'Acorn', 'seed', own('acorn'), 2, 'A very slow plan.', { grows: 'tree-oak', object: 'sprout', lean: 'growth', burn: 1 });
put('sapling', 'Sapling', 'seed', own('sapling'), 2, 'Becomes whatever tree the land there remembers.', { grows: 'tree', object: 'sprout', lean: 'growth', burn: 2 });
for (const [id, name, w, note] of [['bloodcap', 'Bloodcap', 3, 'Good for the heart. Cook it first.'], ['palecap', 'Palecap', 2, 'Mild. Goes in everything.'], ['firecap', 'Firecap', 5, 'Warm all the way down.'], ['gloomcap', 'Gloomcap', 4, 'Best eaten sitting.']] as const) cat(id, name, 'raw', w, note, { lean: 'growth', burn: 1, tags: ['mushroom'] });
cat('cave-moss', 'Moss', 'raw', 1, 'Soft, damp, patient.', { lean: 'growth', burn: 1 });
cat('glowmoss', 'Glowmoss', 'raw', 4, 'Remembers the light it has seen.', { lean: 'growth', burn: 2 });
for (const [id, name, w, note] of [['madder-dye', 'Madder', 4, 'Red, from a root.'], ['woad-dye', 'Woad', 4, 'Blue, from a leaf.'], ['weld-dye', 'Weld', 4, 'Yellow, from a weed.'], ['lichen-dye', 'Lichen green', 5, 'Green, from patience.'], ['gloom-dye', 'Gloom violet', 6, 'Violet, from a mushroom nobody should eat.'], ['chalk-dye', 'Chalk white', 3, 'White, from old sea floors.'], ['soot-dye', 'Soot black', 3, 'Black, from the chimney.']] as const) cat(id, name, 'raw', w, note, { tags: ['dye'] });
cat('cave-silk', 'Silk thread', 'raw', 5, 'The spider has moved out.', {});
cat('gloom-silk', 'Gloom silk', 'raw', 9, 'Darkness, spun fine.', {});
cat('moor-hide', 'Hide', 'raw', 4, 'Thick, brown, honest.', {});
cat('pale-hide', 'Pale hide', 'raw', 8, 'Off something that never saw the sun.', {});
cat('tanned-leather', 'Leather', 'part', 0, 'Creaks when it is new.', {});
cat('linen', 'Linen', 'part', 0, 'Clean cloth. You had forgotten.', { burn: 2, lean: 'hush' });
cat('royal-velvet', 'Velvet', 'part', 0, 'Wine-dark and heavier than it looks.', { burn: 3, lean: 'hush' });
cat('rope', 'Rope', 'part', 0, 'Three strands, all pulling the same way.', {});
cat('chain', 'Chain', 'part', 0, 'As strong as you made it.', {});
cat('glass', 'Glass', 'part', 0, 'Sand, once persuaded.', {});
cat('crow-feather', 'Crow feather', 'raw', 3, 'The crow will want to know what you are using it for.', { lean: 'sky', burn: 2 });
cat('dawn-plume', 'Dawn plume', 'raw', 22, 'Warm at the quill.', { lean: 'sky', burn: 12 });
cat('soul-shard', 'Hollow shard', 'raw', 6, 'What is left when one of the faceless comes apart.', { lean: 'wake', burn: 5 });
cat('memory-splinter', 'Memory splinter', 'raw', 18, 'A kitchen, a voice, rain. Then only glass again.', { lean: 'hush', burn: 12, tags: ['memory'] });
cat('bog-ichor', 'Fen ichor', 'raw', 7, 'Do not lick your thumb.', { lean: 'wake', burn: 4 });
cat('radiant-ichor', 'Bright ichor', 'raw', 16, 'Red as a held breath.', { lean: 'wake', burn: 8 });
cat('gloom-ichor', 'Gloom ichor', 'raw', 12, 'It leans away from the light.', { lean: 'wake', burn: 7 });

// ── Parts ───────────────────────────────────────────────────────────────────
put('nails', 'Nails', 'part', own('nails'), 0, 'You always need a few more.', {});
put('gear', 'Iron gear', 'part', own('gear'), 0, 'One is useless. Two are a machine.', { tier: 5 });
put('brass-line', 'Brass line', 'block', own('brass-line'), 0, 'Carries turn, and things. Lay it from machine to machine.', { tile: 22, tier: 4, tags: ['engine'] });
put('spring', 'Mainspring', 'part', own('spring'), 0, 'It would rather not be coiled.', { tier: 6 });
put('lens', 'Ground lens', 'part', own('lens'), 0, 'Brings far things near, and one near thing far.', { tier: 6 });
put('ember-core', 'Ember core', 'part', own('ember-core'), 0, 'A heart for a machine.', { tier: 7, burn: 20 });
put('kindled-ember', 'Kindled ember', 'use', own('kindled-ember'), 0, 'A coal from the Hearth itself. Fills your ember wherever you are.', { stack: 20, warms: 1, use: 'warm', burn: 6 });
put('root-heart', 'Root heart', 'part', own('root-heart'), 140, 'The Rootmother’s. It still wants to climb.', { tier: 6, tags: ['relic'] });
put('cistern-pearl', 'Cistern pearl', 'part', own('cistern-pearl'), 180, 'The tide in it has not noticed the sea is gone.', { tier: 7, tags: ['relic'] });
put('lantern-eye', 'Lantern eye', 'part', own('lantern-eye'), 220, 'It goes on looking.', { tier: 8, tags: ['relic'] });
put('kiln-heart', 'Kiln heart', 'part', own('kiln-heart'), 280, 'Too hot to hold and too fine to drop.', { tier: 9, tags: ['relic'] });
put('quarter-seal', 'Seal of the Quarter', 'part', own('quarter-seal'), 340, 'The last warden’s. Every door down there obeyed it.', { tier: 10, tags: ['relic'] });
put('nameless-mask', 'The Nameless’ mask', 'part', own('nameless-mask'), 800, 'Smooth inside and out. It was never worn; it was grown.', { tier: 12, tags: ['relic'] });

// ── Field and pot ───────────────────────────────────────────────────────────
/** Crops: id, name, worth, days to ripen, note. The planted crop is drawn from its own strip. */
export const CROPS: ReadonlyArray<readonly [string, string, number, number, string, Lean | null]> = [
  ['emberwheat', 'Emberwheat', 2, 2, 'Red-gold, and warm if you lie down in it.', null],
  ['roundroot', 'Roundroot', 3, 2, 'Sweet if it has had a frost.', null],
  ['honeyberry', 'Honeyberry', 3, 3, 'Bears again and again.', null],
  ['moonbean', 'Moonbean', 6, 3, 'Opens its pods at night.', null],
  ['sunsquash', 'Sunsquash', 9, 4, 'Heavy as a small child, and as pleased with itself.', null],
  ['cindercorn', 'Cindercorn', 7, 3, 'Pops on the stalk in hot weather.', null],
  ['fogleaf', 'Fogleaf', 5, 3, 'There is always a little weather inside.', null],
  ['glowgourd', 'Glowgourd', 14, 4, 'A lantern you can eat.', null],
  ['flax', 'Flax', 2, 2, 'Blue flowers, grey thread.', null],
  ['nightrose', 'Nightrose', 14, 5, 'Its scent is always somebody you knew.', null],
  ['sorrowgrape', 'Sorrowgrape', 11, 4, 'Makes a wine that is mostly weather.', null],
  ['rememberance', 'Rememberance', 20, 5, 'Small, blue, and quite sure of you.', null],
];
for (const [id, name, w, , note] of CROPS) {
  if (!table.has(id)) put(id, name, id === 'rememberance' ? 'raw' : 'food', own(id), w, note, id === 'rememberance' ? { lean: 'hush', burn: 10, tags: ['flower'] } : { tags: ['crop'], heals: 0.5, boon: {}, lasts: 0, lean: 'guest', burn: 1 });
  put(`seed-${id}`, `${name} seed`, 'seed', own(`seed-${id}`), Math.max(1, Math.round(w / 3)), `Sow it in tilled earth. Ripe in about ${CROPS.find((c) => c[0] === id)![3]} days, sooner when watered.`, { grows: id, lean: 'growth', burn: 1, tags: ['seeds'] });
}
put('orchard-apple', 'Orchard apple', 'food', own('orchard-apple'), 4, 'Pink all the way through.', { heals: 1, boon: {}, lasts: 0, lean: 'guest', burn: 1, tags: ['fruit'] });
put('meat', 'Raw meat', 'raw', own('meat'), 4, 'Cook it.', { lean: 'guest', burn: 1 });
put('honey', 'Honeycomb', 'food', own('honey'), 8, 'The whole summer, in small rooms.', { heals: 1, boon: { mend: 1 }, lasts: 2, lean: 'guest', burn: 3 });
put('flour', 'Flour', 'part', own('flour'), 0, 'Gets everywhere.', { lean: 'guest', burn: 1 });
export const FISH: ReadonlyArray<readonly [string, string, number, string, string]> = [
  ['mud-tench', 'Mud tench', 4, 'surface', 'Looks disappointed. Always has.'],
  ['silver-dace', 'Silver dace', 6, 'surface', 'A shoal of one.'],
  ['ice-char', 'Ice char', 9, 'frost', 'Pink-bellied, slow, delicious.'],
  ['fen-eel', 'Fen eel', 9, 'mire', 'Ties itself in a knot to think.'],
  ['orchard-koi', 'Orchard koi', 14, 'petal', 'Petals for scales, or the other way about.'],
  ['blind-cavefish', 'Blind cavefish', 11, 'cistern', 'Knows exactly where you are.'],
  ['lantern-angler', 'Lantern angler', 20, 'lantern', 'Fishes back.'],
  ['ember-loach', 'Ember loach', 26, 'kiln', 'Swims in things that are not water, for preference.'],
  ['clockwork-carp', 'Clockwork carp', 38, 'quarter', 'Needs winding. Nobody will say how it breeds.'],
  ['quiet-fish', 'Quiet fish', 60, 'quiet', 'You cannot remember catching it.'],
];
for (const [id, name, w, , note] of FISH) put(id, name, 'raw', own(id), w, note, { tags: ['fish'], lean: 'guest', burn: 2 });

const meal = (id: string, name: string, heals: number, lasts: number, boon: Boon, note: string, kind: 'food' | 'drink' = 'food', more: Partial<Draft> = {}) =>
  put(id, name, kind, own(id), 0, note, { heals, lasts, boon, stack: 50, lean: 'guest', burn: 5, tags: ['meal'], ...more });
put('egg', 'Egg', 'raw', own('egg'), 7, 'Still warm.', { tags: ['food'], lean: 'guest', burn: 1 });
put('fleece', 'Fleece', 'raw', own('fleece'), 16, 'Greasy, heavy, and it smells of hillside.', { tags: ['cloth'], lean: 'guest', burn: 3 });
put('ribbon-spool', 'Spool of ribbon', 'use', own('ribbon-spool'), 0, 'Six colours. In the hand, it ties a lever to whatever ought to answer: gates, trapdoors, lamps, lifts, machines.', { stack: 1, use: 'ribbon', tags: ['engine'] });
meal('bread', 'Ember bread', 1, 4, { hearts: 1 }, 'The smell alone brings guests.');
meal('roast', 'Roast meat', 2, 5, { hearts: 1, might: 0.1 }, 'Salt, fire, time.');
meal('skewer', 'Mushroom skewer', 1, 4, { mend: 1, dig: 0.1 }, 'Three kinds on one stick.');
meal('berry-tart', 'Honeyberry tart', 1.5, 5, { speed: 0.08, hearts: 1 }, 'The corner piece.');
meal('root-stew', 'Roundroot stew', 2, 7, { hearts: 2, drain: -0.15 }, 'Sticks to the ribs, and to the spoon.');
meal('fish-supper', 'Fish supper', 2, 6, { mend: 2, breath: 1 }, 'With the head left on, for luck.');
meal('squash-pie', 'Sunsquash pie', 2.5, 8, { hearts: 2, price: 0.05 }, 'Enough for guests, which is the point of it.');
meal('moonbean-soup', 'Moonbean soup', 2, 7, { light: 2, sight: 7 }, 'After a bowl you can see in the dark a little.');
meal('cinder-curry', 'Cinder curry', 2, 7, { might: 0.2, drain: -0.2 }, 'You will be warm until Thursday.');
meal('fogleaf-rolls', 'Fogleaf rolls', 1.5, 6, { leap: 0.12, speed: 0.06 }, 'Light. Very light.');
meal('honey-cake', 'Honey cake', 2, 7, { luck: 0.2, hearts: 1 }, 'For somebody’s birthday. Pick somebody.');
meal('glow-jelly', 'Glowgourd jelly', 1.5, 8, { light: 4 }, 'Glows for as long as you do.');
meal('delvers-pasty', "Delver's pasty", 2.5, 9, { dig: 0.25, hearts: 1 }, 'The crust is a handle. Throw it to the knockers when you are done.');
meal('bone-broth', 'Bone broth', 3, 7, { guard: 0.1, hearts: 1 }, 'Simmered a day and a night.');
meal('salt-fish', 'Salt fish', 1, 10, { drain: -0.25 }, 'Keeps for ever. Tastes of it.');
meal('candied-petals', 'Candied petals', 1, 6, { luck: 0.15, price: 0.05 }, 'Eat them one at a time.');
meal('feast', 'Harvest feast', 6, 14, { hearts: 4, might: 0.15, mend: 2, speed: 0.06 }, 'Everything the year had, on one table.', 'food', { stack: 10 });
meal('fried-eggs', 'Fried eggs', 1.5, 5, { hearts: 1, speed: 0.05 }, 'Both yolks whole. A good sign.');
meal('custard', 'Honey custard', 2, 7, { mend: 2, luck: 0.08 }, 'It has a skin. People have fallen out over the skin.');
meal('griddle-cakes', 'Griddle cakes', 2, 8, { dig: 0.15, hearts: 1 }, 'The first one is always for the hound.');
meal('frost-tea', 'Snowbell tea', 0.5, 6, { drain: -0.2, leap: 0.06 }, 'Clears the head.', 'drink');
meal('toddy', 'Ember toddy', 1, 6, { ember: 0.35 }, 'Carry a second fire inside.', 'drink', { warms: 0.5 });
meal('mead', 'Honey mead', 1, 7, { might: 0.12, speed: -0.03 }, 'Songs become better after it.', 'drink');
meal('sorrow-wine', 'Sorrow wine', 1, 9, { luck: 0.25 }, 'You will remember something you had put away.', 'drink');
meal('remembering-tea', 'Remembering tea', 1, 10, { ember: 0.5, drain: -0.3, light: 2 }, 'For a whole evening nothing slips.', 'drink', { warms: 1 });

const draught = (id: string, name: string, lasts: number, boon: Boon, note: string, more: Partial<Draft> = {}) => cat(id, name, 'draught', 0, note, { lasts, boon, stack: 30, tags: ['draught'], burn: 4, ...more });
draught('mending-draught', 'Mending draught', 0, {}, 'Three hearts, at once.', { heals: 3 });
draught('deep-mending-draught', 'Deep mending draught', 0, {}, 'Six hearts, at once.', { heals: 6 });
draught('warding-draught', 'Warding draught', 5, { guard: 0.15 }, 'Skin like oak bark, for a while.');
draught('ironhide-draught', 'Ironhide draught', 6, { guard: 0.28, speed: -0.05 }, 'You clank slightly.');
draught('delvers-draught', "Delver's draught", 6, { dig: 0.35 }, 'The rock agrees with you.');
draught('veinsight-tonic', 'Veinsight tonic', 5, { sight: 14 }, 'Ore glows through the stone.');
draught('quickstep-draught', 'Quickstep draught', 5, { speed: 0.2 }, 'Your feet arrive first.');
draught('wildblood-draught', 'Wildblood draught', 4, { might: 0.35, leech: 0.03 }, 'You will be sorry tomorrow.');
draught('soulward-draught', 'Soulward draught', 6, { drain: -0.6 }, 'The Forgetting cannot find you.');
draught('tonic-of-embers', 'Tonic of embers', 6, { ember: 0.6 }, 'A larger fire to carry.', { warms: 1 });
draught('kindling-tonic', 'Kindling tonic', 0, {}, 'Fills your ember.', { warms: 1 });
draught('sunwater-draught', 'Sunwater draught', 8, { light: 6 }, 'You shine a bit.');
draught('clearsight-draught', 'Clearsight draught', 6, { crit: 0.2 }, 'You see where to put it.');
draught('stillwater-draught', 'Stillwater draught', 8, { breath: 9, fall: 1 }, 'Breathe under water; fall like a leaf.');
cat('wildfire-flask', 'Wildfire flask', 'use', 0, 'Thrown, it burns what it lands on.', { use: 'throw-fire', stack: 50, tags: ['thrown'] });
cat('frostwater-phial', 'Frostwater phial', 'use', 0, 'Thrown, it stops what it lands on.', { use: 'throw-frost', stack: 50, tags: ['thrown'] });
cat('gloom-phial', 'Gloom phial', 'use', 0, 'Break it and nothing sees you for a while.', { use: 'veil', stack: 30, tags: ['thrown'] });
cat('flash-phial', 'Homeward phial', 'use', 0, 'Break it and you stand at your Hearth.', { use: 'home', stack: 20, tags: ['travel'] });
put('blast-charge', 'Blast charge', 'use', own('blast-charge'), 0, 'Clears a room’s worth of rock. Light it and step back.', { use: 'blast', stack: 50, tags: ['thrown'] });
put('grapple', 'Grapple line', 'use', own('grapple'), 0, 'Throw it at a ledge and it takes you there.', { use: 'grapple', stack: 1, tier: 5, tags: ['travel'] });

// ── Tools, arms and armour of the twelve materials ──────────────────────────
const TITLE = (id: MaterialId) => MATERIALS[id].name;
for (const id of MATERIAL_IDS) {
  const q = MATERIALS[id];
  const g = { mat: id, tier: q.tier, stack: 1 } as const;
  cat(`${id}-pick`, `${TITLE(id)} pick`, 'tool', 0, q.gift, { ...g, tool: { pick: q.power, speed: q.speed }, tags: ['pick'] });
  cat(`${id}-axe`, `${TITLE(id)} axe`, 'tool', 0, q.gift, { ...g, tool: { axe: q.power, speed: q.speed }, tags: ['axe'] });
  cat(`${id}-sword`, `${TITLE(id)} sword`, 'weapon', 0, q.gift, { ...g, arms: { kind: 'sword', might: q.edge } });
  cat(`${id}-spear`, `${TITLE(id)} spear`, 'weapon', 0, q.gift, { ...g, arms: { kind: 'spear', might: q.edge * 0.9 } });
  cat(`${id}-warhammer`, `${TITLE(id)} warhammer`, 'weapon', 0, q.gift, { ...g, arms: { kind: 'warhammer', might: q.edge * 1.7 } });
  cat(`${id}-bow`, `${TITLE(id)} bow`, 'weapon', 0, q.gift, { ...g, arms: { kind: 'bow', might: q.edge * 0.8 } });
  cat(`${id}-arrows`, `${TITLE(id)} arrows`, 'ammo', 0, 'Most can be picked up again.', { mat: id, tier: q.tier, tags: ['arrow'] });
  cat(`${id}-shield`, `${TITLE(id)} shield`, 'offhand', 0, 'Turns one blow outright, then needs a moment.', { ...g, slot: 'offhand', guard: q.guard * 0.4 + 0.03, tags: ['shield'] });
  if (id !== 'timber') {
    cat(`${id}-helm`, `${TITLE(id)} helm`, 'armour', 0, q.gift, { ...g, slot: 'helm', guard: q.guard * 0.28 });
    cat(`${id}-cuirass`, `${TITLE(id)} cuirass`, 'armour', 0, q.gift, { ...g, slot: 'cuirass', guard: q.guard * 0.44 });
    cat(`${id}-greaves`, `${TITLE(id)} greaves`, 'armour', 0, q.gift, { ...g, slot: 'greaves', guard: q.guard * 0.28 });
  }
}
/** What wearing three pieces of one material does. */
export const SUITS: Readonly<Record<Exclude<MaterialId, 'timber'>, { readonly name: string; readonly boon: Boon; readonly says: string }>> = Object.freeze({
  stone: { name: 'Standing stones', boon: { guard: 0.05 }, says: 'Blows push you half as far.' },
  bone: { name: 'Old company', boon: { speed: 0.08 }, says: 'You run a little faster than the living do.' },
  copper: { name: 'Coppersmith', boon: { dig: 0.2 }, says: 'You dig a fifth faster.' },
  iron: { name: 'Ironclad', boon: { hearts: 1 }, says: 'One more heart.' },
  silver: { name: 'Mirror mail', boon: { drain: -0.3 }, says: 'The Forgetting slides off: your ember lasts a third longer.' },
  ember: { name: 'Furnace heart', boon: { ember: 0.5, light: 2 }, says: 'Your ember is half as large again.' },
  gilded: { name: 'Golden tongue', boon: { price: 0.12, luck: 0.15 }, says: 'Guests pay more, and chests hold more.' },
  crimson: { name: 'Second pulse', boon: { hearts: 2, mend: 2 }, says: 'Two hearts, and they mend by themselves.' },
  basalt: { name: 'Bedrock', boon: { guard: 0.1, hearts: 1 }, says: 'Nothing moves you.' },
  obsidian: { name: 'Night walker', boon: { crit: 0.2, speed: 0.08 }, says: 'You strike twice as hard one time in five.' },
  gatesteel: { name: 'Gatewarden', boon: { hearts: 2, might: 0.15, ember: 0.4 }, says: 'Every door is a little bit yours.' },
});

// ── Arms with names ─────────────────────────────────────────────────────────
const named = (id: string, name: string, kind: Arms, tier: number, might: number, worth: number, note: string, gift?: string) =>
  cat(id, name, 'weapon', worth, note, { stack: 1, tier, arms: { kind, might, ...(gift ? { gift } : {}) }, tags: ['named'], burn: 10, lean: 'wake' });
named('ossuary-fang', 'Ossuary Fang', 'dagger', 3, 1.6, 60, 'Filed from something’s tooth.', 'behind');
named('gravediggers-crook', "Gravedigger's Crook", 'scythe', 3, 1.9, 70, 'Good for hedges, and for the other thing.', 'reap');
named('standing-stone-sickle', 'Standing-stone Sickle', 'sickle', 3, 1.5, 60, 'Cuts at the full moon.', 'harvest');
named('penitents-flail', "Penitent's Flail", 'flail', 4, 2.4, 80, 'Swings a little after you do.');
named('barrow-kings-blade', "Barrow King's Blade", 'greatsword', 5, 4, 130, 'He was buried holding it. He has loosened his grip.', 'wake');
named('crowcall-wand', 'Crowcall Wand', 'wand', 4, 1.7, 90, 'Three crows, no questions.', 'crows');
named('cloister-staff', 'Cloister Staff', 'staff', 5, 2.6, 120, 'Grew leaves again last spring.', 'root');
named('ossuary-ledger', 'Ossuary Ledger', 'tome', 5, 2.6, 130, 'Every page is a name. Read one aloud.', 'bones');
named('courtiers-needle', "Courtier's Needle", 'rapier', 6, 2.9, 150, 'For arguments that must look like dancing.', 'pierce');
named('vigil-knife', 'Vigil Knife', 'dagger', 6, 2.7, 150, 'It does not like to be put down at night.', 'behind');
named('silent-bell-crescent', 'Silent Bell Crescent', 'sickle', 6, 3, 150, 'Rings after the cut, not before.', 'stun');
named('undercroft-latchbow', 'Undercroft Latchbow', 'crossbow', 6, 4.6, 170, 'Made to be fired once, by somebody frightened.');
named('bellclapper', 'Bellclapper', 'flail', 6, 3.6, 170, 'Taken from the last bell. It is still ringing, very low.', 'stun');
named('kingsguard-poleaxe', 'Kingsguard Poleaxe', 'halberd', 6, 4, 180, 'For keeping people exactly this far away.');
named('moonlit-glaive', 'Moonlit Glaive', 'glaive', 7, 3.9, 200, 'Sharper at night, by a hair.', 'moon');
named('kindling-wand', 'Kindling Wand', 'wand', 7, 2.8, 200, 'Lights lamps, fires and tempers.', 'burn');
named('first-flame-staff', 'First Flame Staff', 'staff', 7, 3.8, 220, 'The knob on the end is older than fire.', 'burn');
named('emberwake', 'Emberwake', 'glaive', 7, 4.2, 860, 'Leaves the air hot behind it.', 'burn');
named('guardians-knell', "Guardian's Knell", 'mace', 7, 5, 230, 'One blow, one toll.', 'stun');
named('deepvein-staff', 'Deepvein Staff', 'staff', 8, 4.4, 260, 'It points at ore when you are not looking.', 'vein');
named('eye-of-the-radiant', 'Eye of the Radiant', 'orb', 8, 3.4, 280, 'It blinks when you do.');
named('corridor-reaper', 'Corridor Reaper', 'scythe', 8, 5.4, 290, 'Made for places too narrow to miss in.', 'reap');
named('cairn-breaker', 'Cairn Breaker', 'mace', 8, 6, 290, 'The stones were asked to move first.', 'quake');
named('royal-arbalest', 'Royal Arbalest', 'crossbow', 8, 7, 300, 'It took two to carry and one to regret.');
named('sentinels-sting', "Sentinel's Sting", 'rapier', 9, 5, 330, 'Four hundred years on duty and still straight.', 'pierce');
named('brothers-unremembered', 'Brothers Unremembered', 'twinblades', 9, 4.4, 350, 'Two swords. Nobody knows which was the elder.');
named('litany-of-the-gate', 'Litany of the Gate', 'tome', 9, 4.8, 350, 'Read it to a door and see.', 'gate');
named('harvest-of-ash', 'Harvest of Ash', 'scythe', 9, 6.6, 370, 'What it cuts was finished anyway.', 'burn');
named('sanctuary-watch', 'Sanctuary Watch', 'halberd', 9, 6.4, 380, 'Stands up by itself when you sleep.', 'guard');
named('pendulum-pair', 'Pendulum Pair', 'twinblades', 10, 5.2, 420, 'One falls as the other rises.');
named('sunbreaker', 'Sunbreaker', 'greatsword', 10, 9.4, 1900, 'It was not a figure of speech.', 'burn');
named('radiance-splinter', 'Radiance Splinter', 'wand', 10, 4.6, 440, 'A piece of a very large mistake.', 'burn');
named('remembering-orb', 'Remembering Orb', 'orb', 10, 5, 480, 'It shows whoever you were about to think of.', 'leech');
named('shuttered-heart', 'Shuttered Heart', 'flail', 11, 7.8, 560, 'Open it only when you mean it.', 'leech');
named('dawn-repeater', 'Dawn Repeater', 'crossbow', 11, 6, 580, 'Says the same thing five times, quickly.', 'swift');
named('gatesworn-greatblade', 'Gatesworn Greatblade', 'greatsword', 12, 12.5, 2300, 'It opens things.', 'gate');
named('the-long-forgetting', 'The Long Forgetting', 'scythe', 12, 10.8, 900, 'The Nameless used it for gardening.', 'reap');
named('the-last-ember', 'The Last Ember', 'orb', 12, 7.6, 900, 'All of them were this one, in the end.', 'burn');

// ── Trinkets ────────────────────────────────────────────────────────────────
const trinket = (id: string, name: string, tier: number, worth: number, boon: Boon, note: string) => cat(id, name, 'trinket', worth, note, { stack: 1, tier, slot: 'trinket', boon, tags: ['trinket'], burn: 8, lean: 'sky' });
const pin = (id: string, name: string, tier: number, boon: Boon, note: string) => put(id, name, 'trinket', own(id), 90, note, { stack: 1, tier, slot: 'trinket', boon, tags: ['trinket', 'feast'], burn: 8, lean: 'sky' });
pin('thaw-pin', 'Sower’s pin', 5, { mend: 1.5, speed: 0.06 }, 'A bud, cast in green copper. Given out at First Sowing, to whoever brought the seed.');
pin('high-pin', 'Long Table pin', 5, { hearts: 1, ember: 0.12 }, 'A small sun with a smaller face. Everybody at the table had one.');
pin('fall-pin', 'Lamp-night pin', 5, { light: 2.5, drain: -0.12 }, 'A leaf with a flame in it. It is worn on the side toward the road.');
pin('white-pin', 'Stillest Evening pin', 5, { luck: 0.12, guard: 0.05 }, 'A star of six points, wrapped in somebody else’s ribbon.');
put('woollen-scarf', 'Woollen scarf', 'trinket', own('woollen-scarf'), 0, 'Too long on purpose.', { stack: 1, tier: 3, slot: 'trinket', boon: { drain: -0.22, hearts: 1 }, tags: ['trinket'], burn: 8 });
put('sunnivas-lamp', "Sunniva's lamp", 'trinket', own('sunnivas-lamp'), 900, 'It has been carried by one other person. It is not heavy at all.', { stack: 1, tier: 10, slot: 'trinket', boon: { light: 5, ember: 0.45, luck: 0.1 }, tags: ['trinket'], burn: 20 });
trinket('diggers-band', "Digger's Band", 4, 60, { dig: 0.2 }, 'Worn smooth on the inside.');
trinket('lamplighters-ring', "Lamplighter's Ring", 5, 80, { light: 3 }, 'It is always a little warm.');
trinket('wardens-ring', "Warden's Ring", 6, 120, { guard: 0.08 }, 'Heavy, for a ring.');
trinket('hearthfire-ring', 'Hearthfire Ring', 7, 170, { ember: 0.4 }, 'A ring of fire that has agreed to behave.');
trinket('oathkeepers-ring', "Oathkeeper's Ring", 8, 220, { hearts: 1, guard: 0.05 }, 'Promise it something.');
trinket('false-sun-signet', 'False Sun Signet', 10, 380, { might: 0.2, light: 2 }, 'It rises when it suits it.');
trinket('ossuary-pendant', 'Ossuary Pendant', 4, 70, { leech: 0.02 }, 'It grins at the right moments.');
trinket('tidewater-amulet', 'Tidewater Amulet', 6, 130, { breath: 9 }, 'Hold it to your ear.');
trinket('kindling-amulet', 'Kindling Amulet', 7, 170, { drain: -0.35 }, 'A fire that eats less.');
trinket('deepwatch-amulet', 'Deepwatch Amulet', 8, 240, { sight: 9 }, 'It looks down when you do not.');
trinket('last-flame-amulet', 'Last Flame Amulet', 10, 420, { ember: 0.5, mend: 2 }, 'Somebody kept this alight for a very long time.');
trinket('crowbone-charm', 'Crowbone Charm', 3, 40, { fall: 1 }, 'Falling is only flying with an opinion.');
trinket('miners-charm', "Miner's Charm", 5, 90, { luck: 0.15, dig: 0.08 }, 'Kiss it twice on the way down.');
trinket('verdant-charm', 'Verdant Charm', 5, 90, { mend: 2 }, 'It has budded.');
trinket('spark-charm', 'Spark Charm', 6, 130, { speed: 0.12 }, 'It bites, slightly.');
trinket('pilgrims-charm', "Pilgrim's Charm", 6, 130, { leap: 0.15 }, 'Worn on the hat, on long roads.');
trinket('gloom-charm', 'Gloom Charm', 9, 300, { crit: 0.15 }, 'Things underestimate you.');

// ── Keys, plans and charts ──────────────────────────────────────────────────
for (const [id, name, tier, worth, note] of [
  ['cellar-key', 'Cellar key', 3, 20, 'Opens the old cellars of the Rootways.'], ['wellgrate-key', 'Well-grate key', 5, 40, 'Opens the grates of the Cisterns.'],
  ['spire-key', 'Lantern key', 6, 60, 'Opens the shrines of the Lantern Hollows.'], ['wardens-key', "Warden's key", 8, 90, 'Opens the strongrooms of the Kiln Deeps.'],
  ['key-of-the-gate', 'Key of the Gate', 10, 140, 'Opens the vaults of the Sunken Quarter.'],
] as const) cat(id, name, 'key', worth, note, { tier, stack: 20, tags: ['key'] });
for (const [id, name, note, worth] of [
  ['jewellers-folio', "Jeweller's folio", 'Teaches the setting of rings and amulets.', 60], ['brewers-notes', "Brewer's notes", 'Teaches the stronger draughts.', 60],
  ['weavers-pattern', "Weaver's pattern", 'Teaches velvet, tapestry and papered walls.', 50], ['rite-of-kindling', 'Rite of kindling', 'Teaches wands, staffs and things that burn.', 90],
  ['founders-plans', "Founder's plans", 'Teaches the great pieces: fountain, organ, fireplace, statues.', 80],
] as const) cat(id, name, 'plan', worth, note, { stack: 5, use: 'learn', tags: ['plan'] });
for (const [id, name, note, worth] of [['undercroft-chart', 'Chart of the deep', 'Marks the landings of the Deep Well.', 40], ['buried-kingdom-chart', 'Chart of vaults', 'Marks locked rooms you have not opened.', 60], ['barrow-moor-chart', 'Chart of the lands', 'Uncovers the land to either side.', 40]] as const) cat(id, name, 'use', worth, note, { stack: 10, use: `chart-${id}`, tags: ['chart'] });
put('heartglass', 'Heartglass', 'use', own('heartglass'), 0, 'Hold it until it stops. One more heart, for good.', { use: 'heart', stack: 10, tier: 6 });
put('blank-plan', 'Blank plan', 'part', own('blank-plan'), 0, 'For drawing a building you would like to see again.', { stack: 50 });

// ── Things to work with ─────────────────────────────────────────────────────
put('hoe', 'Hoe', 'tool', own('hoe'), 0, 'Tills earth, so that something may be sown in it.', { stack: 1, tool: { speed: 1, does: 'hoe' } });
put('watering-can', 'Watering can', 'tool', own('watering-can'), 0, 'Fill it at any water. Watered crops ripen half as fast again.', { stack: 1, tool: { speed: 1, does: 'can' } });
put('bucket', 'Bucket', 'tool', own('bucket'), 0, 'Moves water from where it is to where it ought to be.', { stack: 1, tool: { speed: 1, does: 'bucket' } });
put('fishing-rod', 'Fishing rod', 'tool', own('fishing-rod'), 0, 'Cast, wait, and pull when the float goes under.', { stack: 1, tool: { speed: 1, does: 'rod' } });

// ── Keepsakes: three for each of the twelve who can remember themselves ─────
export const KEEPSAKES: ReadonlyArray<readonly [string, string, string, 1 | 2 | 3, string]> = [
  ['ladle', 'Dented ladle', 'halla', 1, 'Somebody banged it on a pot to call people in.'],
  ['salt-cellar', 'Pewter salt cellar', 'halla', 2, 'Never quite empty. There were always eleven at the table.'],
  ['torn-recipe', 'Torn recipe', 'halla', 3, 'The last line is missing. Any cook would know what it said.'],
  ['matchbox', 'Tin matchbox', 'wick', 1, 'One match left. It was being saved.'],
  ['lamp-key', 'Gas-lamp key', 'wick', 2, 'Forty lamps, twice a night, whatever the weather.'],
  ['blue-chimney', 'Blue lamp glass', 'wick', 3, 'The lamp at the harbour was the blue one.'],
  ['seed-tin', 'Seed tin', 'tamsin', 1, 'Labelled in pencil: “late ones, do not give up on.”'],
  ['pruning-knife', 'Pruning knife', 'tamsin', 2, 'The handle has been worn to one particular hand.'],
  ['straw-ribbon', 'Hat ribbon', 'tamsin', 3, 'Green once. It blew off on a good day.'],
  ['candle-stub', 'Last candle', 'orrin', 1, 'Miners keep the stub of the candle that saw them out.'],
  ['lucky-pickhead', 'Lucky pick-head', 'orrin', 2, 'Four initials cut in it. Three are crossed out.'],
  ['tin-whistle', 'Tin whistle', 'orrin', 3, 'For telling the ones above: still here.'],
  ['prayer-beads', 'Prayer beads', 'ebba', 1, 'One bead has been counted more than the others.'],
  ['bandage-roll', 'Rolled bandage', 'ebba', 2, 'Boiled, rolled and put by, on a quiet afternoon.'],
  ['spectacles', 'Wire spectacles', 'ebba', 3, 'Folded inside a book, to keep the place.'],
  ['loaded-dice', 'Loaded dice', 'jory', 1, 'They only ever lose to children.'],
  ['peddlers-ledger', "Peddler's ledger", 'jory', 2, 'Debts, mostly forgiven.'],
  ['brass-weight', 'Brass weight', 'jory', 3, 'A little heavy. In the customer’s favour.'],
  ['pocket-compass', 'Pocket compass', 'maren', 1, 'Points at something. Not north.'],
  ['folded-map', 'Folded map', 'maren', 2, 'One village has been drawn with much more care than the rest.'],
  ['inkhorn', 'Inkhorn', 'maren', 3, 'Dried up in the middle of a coastline.'],
  ['clockwork-bird', 'Clockwork bird', 'bertil', 1, 'Turns its head. Would like to sing.'],
  ['loupe', "Watchmaker's loupe", 'bertil', 2, 'There is a very small scratch, and somebody hated it.'],
  ['handless-watch', 'Watch without hands', 'bertil', 3, 'Engraved: “for when it does not matter.”'],
  ['thimble', 'Silver thimble', 'isolde', 1, 'Pricked nearly through in one place.'],
  ['silver-needle', 'Silver needle', 'isolde', 2, 'Still threaded, with red.'],
  ['small-mitten', 'Small mitten', 'isolde', 3, 'One of two.'],
  ['campaign-medal', 'Campaign medal', 'garrick', 1, 'The ribbon was cut off on purpose.'],
  ['whetstone', 'Whetstone', 'garrick', 2, 'Hollowed by one blade, kept sharp and never used.'],
  ['torn-pennon', 'Torn pennon', 'garrick', 3, 'Carried back by somebody who did not have to go back for it.'],
  ['honey-spoon', 'Honey spoon', 'liv', 1, 'Pear wood. The bees have been at it again.'],
  ['cork-bee', 'Cork bee', 'liv', 2, 'Carved from a stopper, on a slow evening.'],
  ['tankard-lid', 'Tankard lid', 'liv', 3, 'Dented by a toast.'],
  ['tuning-fork', 'Tuning fork', 'corvin', 1, 'Strike it, and everything near it agrees for a moment.'],
  ['fiddle-bow', 'Broken fiddle bow', 'corvin', 2, 'Broken over a knee, then kept.'],
  ['sheet-music', 'Unfinished tune', 'corvin', 3, 'Four bars, and then a coffee ring.'],
];
for (const [id, name, of, step, tells] of KEEPSAKES) put(id, name, 'keepsake', own(id), 40 + step * 30, tells, { stack: 1, tier: step * 2, keepsake: { of, step, tells }, tags: ['keepsake'], burn: 30, lean: 'hush' });

for (const [id, name, worth, note] of [
  ['cracked-crown', 'Cracked crown', 90, 'It fits nobody.'], ['silver-spoon', 'Silver spoon', 26, 'From a set of twelve.'], ['painted-tile', 'Painted tile', 18, 'Half a ship.'],
  ['coin-purse', 'Purse of old coin', 34, 'No one knows the king.'], ['sextant', 'Broken sextant', 48, 'Found a very long way from any sea.'], ['porcelain-cat', 'Porcelain cat', 40, 'Smug.'],
  ['ivory-comb', 'Ivory comb', 36, 'A long red hair in it.'], ['dried-posy', 'Dried posy', 14, 'Tied with kitchen string.'], ['button-tin', 'Tin of buttons', 16, 'No two alike.'],
  ['toy-soldier', 'Tin soldier', 24, 'Missing the drum.'], ['snuff-box', 'Enamel snuff box', 44, 'Makes you sneeze, still.'], ['tiny-portrait', 'Portrait in a locket', 58, 'The face is gone. The frame is lovely.'],
  ['crest-brooch', 'Crest brooch', 52, 'Two hares and a tower.'], ['stained-shard', 'Stained-glass shard', 30, 'The blue of one saint’s sleeve.'], ['chess-king', 'Ebony king', 46, 'Tipped over, some time ago.'], ['star-chart', 'Pocket star chart', 64, 'The stars have moved since.'],
] as const) put(id, name, 'curio', own(id), worth, note, { stack: 50, tags: ['curio'], burn: 6, lean: 'hush' });

// ── What is built and placed ────────────────────────────────────────────────
for (const t of TILES) {
  if (!t || t.wild || !t.drop || table.has(t.drop)) continue;
  const mat = MATERIAL_IDS.find((m) => t.id.startsWith(`${m}-`));
  const icon = catIndex.has(t.drop) && !['basalt-raw'].includes(t.drop) ? catOf(t.drop) : t.id === 'basalt-block' ? own('basalt-block') : own(t.drop);
  put(t.drop, t.name, 'block', icon, 0, BLOCK_NOTE(t.id), { tile: t.n, ...(mat ? { mat, tier: MATERIALS[mat].tier } : {}), tags: ['build'] });
}
function BLOCK_NOTE(id: string): string {
  if (id.endsWith('platform')) return 'Stand on it, or drop through it.';
  if (id.endsWith('ladder')) return 'Up, and down.';
  if (id.endsWith('roof')) return 'Slopes by itself at its ends. Keeps the weather off.';
  if (id === 'lamp-block') return 'Stone that kept the light it was cut in.';
  return 'For walls that are meant to stay.';
}
for (const w of WALLS) if (w && w.drop && !table.has(w.drop) && !w.wild && w.n) put(w.drop, w.name, 'wall', own(w.drop), 0, w.clear ? 'Set it behind a room. Lets the day in.' : 'Set it behind a room, to make it one.', { wall: w.n, tags: ['build'] });
for (const d of OBJECTS.values()) {
  if (d.cat === 'wild' || d.id === 'road-door' || table.has(d.id)) continue;
  const id = d.id;
  const pictured = catIndex.has(id) && !['hearth'].includes(id);
  const special: Record<string, string> = { workbench: 'timber-station', furnace: 'stone-station', anvil: 'iron-station', deepforge: 'basalt-station' };
  put(id, d.name, 'object', special[id] ? catOf(special[id]) : pictured ? catOf(id) : own(id), d.kind?.startsWith('night-') ? 140 : id === 'cabinet-of-days' ? 900 : 0, d.note, { object: id, stack: 99, ...(d.mat ? { mat: d.mat, tier: MATERIALS[d.mat].tier } : {}), tags: ['build', ...d.tags] });
}

for (const k of KITS) put(k.id, k.name, 'object', own(k.id), 0, k.note, { kit: k.id, stack: 9, tags: ['build', 'kit'] });

/** Things that must be single, whatever the lists say. */
for (const id of ['hearth']) table.get(id)!.stack = 1;

export const ITEMS: ReadonlyMap<string, Item> = table;
/** Sets the worth of what is made: called once by data/recipes.ts, before the table is frozen. */
export function settleWorth(worth: ReadonlyMap<string, number>): void {
  for (const [id, w] of worth) { const d = table.get(id); if (d && !Object.isFrozen(d)) d.worth = w; }
  for (const d of table.values()) Object.freeze(d);
}
export const itemOf = (id: string): Item => {
  const d = table.get(id);
  if (!d) throw new Error(`No item ${id}`);
  return d;
};
export const ITEM_IDS: readonly string[] = Object.freeze([...table.keys()]);
/** Every picture the sandbox must paint for itself. */
export const OWN_ICONS: readonly string[] = Object.freeze([...new Set([...table.values()].flatMap((d) => ('own' in d.icon ? [d.icon.own] : [])))]);
