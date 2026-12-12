/**
 * The rare items of the catalogue (T-065, D-050). See catalogue.ts. The owner chose "Common crafted, rare found":
 * the tiers craft the plain sword, spear, bow and hammer; these named weapons are never crafted. They drop in the
 * strata's dungeons and from bosses, and each has its own template (`scripts/art/icons/rare.ts`), so no two look
 * alike. Every one is planned until equipment exists (D-021): it fights, and nothing gives it out before then.
 */
import type { CatalogueItem, ItemIcon, ItemSource } from './catalogue.ts';

/** A named weapon: one in the hand, found and never crafted. */
const rare = (id: string, name: string, family: string, source: ItemSource, note: string, icon: ItemIcon): CatalogueItem => ({
  id, name, use: 'weapon', family, stack: 1, source, status: 'planned', note, icon,
});

export const RARE_ITEMS: readonly CatalogueItem[] = [
  // Daggers: three quick cuts at close range.
  rare('ossuary-fang', 'Ossuary Fang', 'dagger', 'dungeon', 'A knife of old bone from the ossuary wall. Three quick cuts at close range.', { t: 'dagger', p: 'bone', s: 'leather', g: 0 }),
  rare('vigil-knife', 'Vigil Knife', 'dagger', 'dungeon', 'Carried by the Order on the night watch. Quick cuts that leave embers.', { t: 'dagger', p: 'ember', s: 'red', a: 'topaz', g: 1 }),
  rare('aldrics-mercy', "Aldric's Mercy", 'dagger', 'boss', "The King's own blade, kept for those who knelt too late. Strikes hardest from behind.", { t: 'dagger', p: 'gilded', s: 'white', a: 'ruby', g: 2 }),
  rare('gatewarden-shiv', "Gatewarden's Shiv", 'dagger', 'dungeon', 'Chipped from the stone of the gate. A fast blade that cuts through guards.', { t: 'dagger', p: 'obsidian', s: 'leather', a: 'amethyst', g: 2 }),
  // Greatswords: one slow, wide swing that staggers.
  rare('oath-of-the-last-flame', 'Oath of the Last Flame', 'greatsword', 'boss', "The Guardian's blade, still warm. One wide swing that staggers and burns.", { t: 'greatsword', p: 'ember', s: 'red', a: 'topaz', g: 2 }),
  rare('sunbreaker', 'Sunbreaker', 'greatsword', 'boss', "Won from the Gilded Champion. A slow swing that breaks a knight's guard.", { t: 'greatsword', p: 'gilded', s: 'leather', a: 'ruby', g: 2 }),
  rare('barrow-kings-blade', "Barrow-King's Blade", 'greatsword', 'dungeon', 'Lifted from a king beneath the moor. Heavy, wide and slow to stop.', { t: 'greatsword', p: 'stone', s: 'soil', g: 0 }),
  rare('gatesworn-greatblade', 'Gatesworn Greatblade', 'greatsword', 'dungeon', 'Forged to hold the Gate Below. Its wide arc clears a tunnel of foes.', { t: 'greatsword', p: 'gatesteel', s: 'blue', a: 'diamond', g: 2 }),
  // Rapiers: a long, narrow thrust.
  rare('courtiers-needle', "Courtier's Needle", 'rapier', 'dungeon', 'Dropped in the Royal Gardens. A long, narrow thrust that finds the gap in plate.', { t: 'rapier', p: 'silver', s: 'blue', a: 'sapphire', g: 1 }),
  rare('crimson-edict', 'Crimson Edict', 'rapier', 'dungeon', 'Nailed decrees to the shutters of the Silent Kingdom. A swift thrust that wounds with red light.', { t: 'rapier', p: 'crimson', s: 'leather', a: 'ruby', g: 2 }),
  rare('sentinels-sting', "Sentinel's Sting", 'rapier', 'dungeon', 'A Royal Sentinel\'s sidearm. Thrusts past a raised shield.', { t: 'rapier', p: 'iron', s: 'red', g: 0 }),
  // Scythes: a sweeping arc that reaches over cover.
  rare('corridor-reaper', 'Corridor Reaper', 'scythe', 'dungeon', 'Found among the restless dead of the Bone Corridor. A wide sweep that cuts a crowd.', { t: 'scythe', p: 'bone', s: 'timber', g: 0 }),
  rare('harvest-of-ash', 'Harvest of Ash', 'scythe', 'dungeon', 'Reaped the Ashen Wood when it burned. Its sweep leaves the ground smouldering.', { t: 'scythe', p: 'white', s: 'soil', a: 'fire', g: 2 }),
  rare('the-long-forgetting', 'The Long Forgetting', 'scythe', 'boss', 'Taken from what waits at the Gate Below. A slow sweep that cuts down the restless.', { t: 'scythe', p: 'obsidian', s: 'bone', a: 'soul', g: 2 }),
  // Sickles: a short hook that pulls a guard aside.
  rare('gravediggers-crook', "Gravedigger's Crook", 'sickle', 'dungeon', 'Left by the crypt\'s last keeper. A short hook that pulls a shield aside.', { t: 'sickle', p: 'iron', s: 'timber', g: 0 }),
  rare('standing-stone-sickle', 'Standing-Stone Sickle', 'sickle', 'dungeon', 'Cut from a stone of the Barrow Moor. Hooks and slashes in one motion.', { t: 'sickle', p: 'stone', s: 'leather', g: 1 }),
  rare('silent-bell-crescent', 'Silent Bell Crescent', 'sickle', 'boss', 'Hung where the Bell Spire\'s bell should be. A quick hook that rings no sound.', { t: 'sickle', p: 'silver', s: 'violet', a: 'amethyst', g: 2 }),
  // Staffs: a weak swing and a cast; boosts ember arts.
  rare('first-flame-staff', 'Staff of the First Flame', 'staff', 'dungeon', 'Kept at the Sanctuary of the First Flame. Casts a flame and lights the way ahead.', { t: 'staff', p: 'ember', s: 'timber', a: 'fire', g: 2 }),
  rare('cloister-staff', 'Cloister Staff', 'staff', 'dungeon', 'Leaned in the Broken Cloister under the moon. Casts a bolt of green light.', { t: 'staff', p: 'copper', s: 'timber', a: 'emerald', g: 1 }),
  rare('radiant-sceptre', 'Radiant Sceptre', 'staff', 'boss', "King Aldric's sceptre. Casts the false light; it burns the hand a little.", { t: 'staff', p: 'gilded', s: 'white', a: 'ruby', g: 2 }),
  rare('deepvein-staff', 'Deepvein Staff', 'staff', 'dungeon', 'Grown from a vein beneath the Buried Kingdom. Casts a shard that pierces rock-hide.', { t: 'staff', p: 'gatesteel', s: 'basalt', a: 'diamond', g: 2 }),
  // Wands: a quick, short cast.
  rare('wisp-wand', 'Wisp Wand', 'wand', 'dungeon', 'A memory caught in silver. Looses a wisp that seeks the nearest foe.', { t: 'wand', p: 'silver', s: 'white', a: 'soul', g: 1 }),
  rare('crowcall-wand', 'Crowcall Wand', 'wand', 'dungeon', 'Feathered with the crypt\'s crows. A quick cast that strikes from the side.', { t: 'wand', p: 'iron', s: 'leather', a: 'emerald', g: 0 }),
  rare('radiance-splinter', 'Splinter of Radiance', 'wand', 'boss', 'A shard of the crimson light from below. Its cast wounds; the dark around it deepens.', { t: 'wand', p: 'crimson', s: 'gilded', a: 'ruby', g: 2 }),
  rare('kindling-wand', 'Kindling Wand', 'wand', 'dungeon', 'An Order novice\'s first wand. Casts a spark and lights torches from afar.', { t: 'wand', p: 'timber', s: 'leather', a: 'fire', g: 0 }),
  // Crossbows: a slow, heavy bolt from range.
  rare('royal-arbalest', 'Royal Arbalest', 'crossbow', 'dungeon', 'Issued to the Royal Order\'s archers. A heavy bolt from range; slow to wind.', { t: 'crossbow', p: 'iron', s: 'timber', a: 'white', g: 1 }),
  rare('dawn-repeater', 'Dawn Repeater', 'crossbow', 'boss', 'The Dawn Archer\'s bow. Looses three bolts before it must be wound.', { t: 'crossbow', p: 'gilded', s: 'white', a: 'topaz', g: 2 }),
  rare('undercroft-latchbow', 'Undercroft Latchbow', 'crossbow', 'dungeon', 'Found in a flooded cellar under the town. A short bolt for a narrow tunnel.', { t: 'crossbow', p: 'copper', s: 'soil', g: 0 }),
  rare('gatebreaker-arbalest', 'Gatebreaker Arbalest', 'crossbow', 'dungeon', 'Built to hold a breach in the Gate Below. Its bolt pierces a line of foes.', { t: 'crossbow', p: 'gatesteel', s: 'basalt', a: 'glass', g: 2 }),
  // Flails: a swinging ball that ignores a raised shield.
  rare('penitents-flail', "Penitent's Flail", 'flail', 'dungeon', 'Carried by the Ember Order\'s penitents. Swings over a raised shield.', { t: 'flail', p: 'iron', s: 'leather', g: 0 }),
  rare('bellclapper', 'Bellclapper', 'flail', 'dungeon', 'The clapper torn from a bell that never rang. A heavy swing that stuns.', { t: 'flail', p: 'copper', s: 'timber', a: 'topaz', g: 2 }),
  rare('shuttered-heart', 'Shuttered Heart', 'flail', 'dungeon', 'Swung in the bolted streets of the Buried Kingdom. Its blow spreads red light.', { t: 'flail', p: 'crimson', s: 'basalt', a: 'diamond', g: 2 }),
  // Maces: a short, heavy blow that cracks armour.
  rare('guardians-knell', "Guardian's Knell", 'mace', 'boss', 'Struck the hours in the Guardian\'s Chamber. A blow that cracks armour.', { t: 'mace', p: 'stone', s: 'leather', g: 1 }),
  rare('crowns-answer', "Crown's Answer", 'mace', 'dungeon', 'Waited on the Crown\'s Approach for those who doubted. Breaks a guard in one blow.', { t: 'mace', p: 'gilded', s: 'red', a: 'ruby', g: 2 }),
  rare('cairn-breaker', 'Cairn Breaker', 'mace', 'dungeon', 'Smashed open the barrows of the moor. Its blow shakes loose rock and foes alike.', { t: 'mace', p: 'basalt', s: 'soil', a: 'fire', g: 2 }),
  rare('marrowmaul', 'Marrowmaul', 'mace', 'dungeon', 'A thighbone capped in bone. A short, heavy blow that staggers the dead.', { t: 'mace', p: 'bone', s: 'leather', g: 0 }),
  // Halberds: reach, and a chop that hooks.
  rare('kingsguard-poleaxe', 'Kingsguard Poleaxe', 'halberd', 'dungeon', 'Held at the door of the Sunlit Court. Long reach and a chop that hooks a foe in.', { t: 'halberd', p: 'silver', s: 'red', a: 'sapphire', g: 2 }),
  rare('gateward', 'Gateward', 'halberd', 'boss', 'The last ward of the gate the Order held. A long chop that holds a foe at bay.', { t: 'halberd', p: 'obsidian', s: 'basalt', a: 'amethyst', g: 2 }),
  rare('sanctuary-watch', 'Sanctuary Watch', 'halberd', 'dungeon', 'Stood guard at the Last Sanctuary. Long reach with a heavy chop.', { t: 'halberd', p: 'iron', s: 'timber', g: 0 }),
  // Glaives: a long sweeping cut.
  rare('moonlit-glaive', 'Moonlit Glaive', 'glaive', 'dungeon', 'Gleams in the Broken Cloister. A long sweeping cut ahead.', { t: 'glaive', p: 'silver', s: 'blue', a: 'diamond', g: 2 }),
  rare('emberwake', 'Emberwake', 'glaive', 'dungeon', 'Borne by the Order\'s rearguard. A long cut that leaves a trail of embers.', { t: 'glaive', p: 'ember', s: 'timber', g: 1 }),
  rare('thornreach', 'Thornreach', 'glaive', 'dungeon', 'Grown over in the Royal Gardens. A long cut with reach to spare.', { t: 'glaive', p: 'copper', s: 'green', g: 0 }),
  // Twin blades: two quick blades, one in each hand.
  rare('brothers-unremembered', 'Brothers Unremembered', 'twinblades', 'boss', 'A pair kept for a brother no one admits to. Two quick blades, one after the other.', { t: 'twinblades', p: 'silver', s: 'violet', a: 'amethyst', g: 2 }),
  rare('pendulum-pair', 'Pendulum Pair', 'twinblades', 'dungeon', 'Taken from the Trial of Steps. Two blades that swing in turn.', { t: 'twinblades', p: 'iron', s: 'leather', g: 1 }),
  rare('shutterblades', 'Shutterblades', 'twinblades', 'dungeon', 'Hidden by the resistance behind bolted shutters. Two fast cuts, then gone.', { t: 'twinblades', p: 'stone', s: 'red', g: 0 }),
  // Tomes: held in the hand; each page read looses an art.
  rare('order-codex', 'Codex of the Ember Order', 'tome', 'boss', 'The Order\'s rule, kept by the Guardian. Reading it looses a flame.', { t: 'tome', p: 'ember', s: 'parchment', a: 'fire', g: 2 }),
  rare('book-of-decrees', 'Book of Decrees', 'tome', 'dungeon', '"Doubt is the beginning of corruption." Read aloud, it strikes with light.', { t: 'tome', p: 'gilded', s: 'parchment', a: 'ruby', g: 1 }),
  rare('ossuary-ledger', 'Ossuary Ledger', 'tome', 'dungeon', 'The names of the dead, bound in bone. Reading it raises a ward of bone.', { t: 'tome', p: 'bone', s: 'parchment', g: 0 }),
  rare('litany-of-the-gate', 'Litany of the Gate', 'tome', 'dungeon', 'Written by those who held the Gate Below. Reading it looses a shadow bolt.', { t: 'tome', p: 'obsidian', s: 'red', a: 'amethyst', g: 2 }),
  // Orbs: held in the hand; a cast that lights as it strikes.
  rare('eye-of-the-radiant', 'Eye of the Radiant', 'orb', 'boss', "Aldric's light, kept in a globe. A cast that burns and lights the room red.", { t: 'orb', p: 'crimson', s: 'gilded', a: 'ruby', g: 2 }),
  rare('remembering-orb', 'Remembering Orb', 'orb', 'dungeon', 'Glows where something remembers the wanderer. A cast of pale light.', { t: 'orb', p: 'white', s: 'silver', g: 1 }),
  rare('the-last-ember', 'The Last Ember', 'orb', 'boss', 'The flame the Order let go out, still alive. A cast of fire that lights the dark.', { t: 'orb', p: 'ember', s: 'basalt', a: 'fire', g: 2 }),
  rare('awakening-moonstone', 'Awakening Moonstone', 'orb', 'dungeon', 'Found under the moonlit grounds. A cold cast that lights the way.', { t: 'orb', p: 'glass', s: 'iron', g: 0 }),
];
