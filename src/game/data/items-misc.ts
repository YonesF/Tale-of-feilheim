/**
 * The misc items of the catalogue (T-065, D-050). See catalogue.ts. Draughts and tonics, gems, trinkets, keys and
 * charts, what foes and the ground give up, dyes, and the decor that makes a home. All `planned`: their systems
 * (brewing, setting, homes' wishes) come later. Each note says what the item is for (R-P1): it builds, digs, fights
 * or lights something. Icon templates are in `scripts/art/icons/misc.ts`.
 */
import type { CatalogueItem, ItemIcon, ItemSource, ItemUse } from './catalogue.ts';

type Grade = 0 | 1 | 2;
const make = (use: ItemUse, family: string, stack: number) =>
  (id: string, name: string, source: ItemSource, note: string, icon: ItemIcon): CatalogueItem =>
    ({ id, name, use, family, stack, source, status: 'planned', note, icon });

const potion = make('consumable', 'potion', 20);
const gem = make('material', 'gem', 999);
const ring = make('trinket', 'ring', 1);
const amulet = make('trinket', 'amulet', 1);
const charm = make('trinket', 'charm', 1);
const key = make('key', 'key', 1);
const writ = make('key', 'scroll', 1);
const chart = make('key', 'map', 1);
const stuff = (family: string) => make('material', family, 999);
const dye = make('material', 'dye', 999);
const decor = (family: string) => make('decor', family, 99);

const ic = (t: string, p: string, g: Grade = 0, s?: string, a?: string): ItemIcon => ({ t, p, ...(s ? { s } : {}), ...(a ? { a } : {}), g });

export const MISC_ITEMS: readonly CatalogueItem[] = [
  // Draughts, tonics and thrown phials (brewed at a furnace once the brewer's notes are found).
  potion('mending-draught', 'Mending draught', 'craft', 'Restores some health. Brewed from bloodcaps.', ic('potion-flask', 'ruby')),
  potion('deep-mending-draught', 'Deep mending draught', 'craft', 'Restores much of your health, slowly.', ic('potion-bottle', 'ruby', 1)),
  potion('wildblood-draught', 'Wildblood draught', 'dungeon', 'You strike harder for a while, but bleed a little.', ic('potion-cone', 'ruby', 1)),
  potion('warding-draught', 'Warding draught', 'craft', 'Blows wound you less for a while. Brewed from palecaps.', ic('potion-flask', 'sapphire')),
  potion('stillwater-draught', 'Stillwater draught', 'craft', 'Holds off the wounding dark of the Gate Below for a while.', ic('potion-bottle', 'sapphire', 1)),
  potion('frostwater-phial', 'Frostwater phial', 'craft', 'Thrown: it bursts and slows the foes it wets.', ic('potion-cone', 'sapphire')),
  potion('delvers-draught', "Delver's draught", 'craft', 'Your pick bites faster for a while. Brewed from bog ichor.', ic('potion-flask', 'emerald')),
  potion('quickstep-draught', 'Quickstep draught', 'craft', 'Your dash recovers faster for a while.', ic('potion-bottle', 'emerald')),
  potion('veinsight-tonic', 'Veinsight tonic', 'craft', 'Ore veins glint through the rock around you for a while.', ic('potion-cone', 'emerald', 1)),
  potion('soulward-draught', 'Soulward draught', 'craft', 'Crimson light wounds you less for a while. Brewed from radiant ichor.', ic('potion-flask', 'amethyst', 1)),
  potion('ironhide-draught', 'Ironhide draught', 'craft', 'Your shield holds more for a while.', ic('potion-bottle', 'amethyst')),
  potion('gloom-phial', 'Gloom phial', 'craft', 'Thrown: a cloud of dark that foes cannot see through.', ic('potion-cone', 'amethyst')),
  potion('tonic-of-embers', 'Tonic of embers', 'craft', "Widens your lantern's circle of light for a while. Brewed from firecaps.", ic('potion-flask', 'topaz')),
  potion('kindling-tonic', 'Kindling tonic', 'craft', 'Torches you place burn twice as wide while it lasts.', ic('potion-bottle', 'topaz', 1)),
  potion('wildfire-flask', 'Wildfire flask', 'craft', 'Thrown: sets the ground alight where it breaks. Needs brimstone.', ic('potion-cone', 'topaz')),
  potion('sunwater-draught', 'Sunwater draught', 'dungeon', 'Burns away crimson taint at once and lights you briefly.', ic('potion-flask', 'diamond', 2)),
  potion('flash-phial', 'Flash phial', 'craft', 'Thrown: a burst of white light that stuns foes of the dark.', ic('potion-bottle', 'diamond')),
  potion('clearsight-draught', 'Clearsight draught', 'merchant', 'Lights the dark around you as if by day, briefly.', ic('potion-cone', 'diamond', 1)),

  // Gems: dug as rough stones, cut at a workbench, set into charms, trinkets and ornate gear.
  gem('rough-ruby', 'Rough ruby', 'gather', 'Raw ruby from the Buried Kingdom. Cut at a workbench.', ic('gem-rough', 'ruby')),
  gem('rough-sapphire', 'Rough sapphire', 'gather', 'Raw sapphire from deep wells. Cut at a workbench.', ic('gem-rough', 'sapphire')),
  gem('rough-emerald', 'Rough emerald', 'gather', 'Raw emerald from mossy veins. Cut at a workbench.', ic('gem-rough', 'emerald')),
  gem('rough-amethyst', 'Rough amethyst', 'gather', 'Raw amethyst from the Gate Below. Cut at a workbench.', ic('gem-rough', 'amethyst')),
  gem('rough-topaz', 'Rough topaz', 'gather', 'Raw topaz from the Undercroft. Cut at a workbench.', ic('gem-rough', 'topaz')),
  gem('rough-diamond', 'Rough diamond', 'gather', 'Raw diamond from the deepest rock. Cut at a workbench.', ic('gem-rough', 'diamond')),
  gem('rough-moonpearl', 'Rough moonpearl', 'drop', 'A pale stone from the Barrow Moor. Cut at a workbench.', ic('gem-rough', 'white')),
  gem('cut-ruby', 'Cut ruby', 'craft', 'Sets into rings and ornate gear: strength and fire.', ic('gem-cut', 'ruby')),
  gem('cut-sapphire', 'Cut sapphire', 'craft', 'Sets into rings and ornate gear: warding.', ic('gem-cut', 'sapphire')),
  gem('cut-emerald', 'Cut emerald', 'craft', 'Sets into charms and ornate gear: digging and recovery.', ic('gem-cut', 'emerald')),
  gem('cut-amethyst', 'Cut amethyst', 'craft', 'Sets into amulets and ornate gear: the dark and the soul.', ic('gem-cut', 'amethyst')),
  gem('cut-topaz', 'Cut topaz', 'craft', 'Sets into amulets and ornate gear: light.', ic('gem-cut', 'topaz')),
  gem('cut-diamond', 'Cut diamond', 'craft', 'Sets into gate-steel gear and the finest trinkets.', ic('gem-cut', 'diamond')),
  gem('cut-moonpearl', 'Cut moonpearl', 'craft', 'Sets into charms that ward against the restless dead.', ic('gem-cut', 'white')),

  // Trinkets: worn, one small rule each.
  ring('diggers-band', "Digger's band", 'craft', 'Worn: your pick bites a little faster.', ic('trinket-ring', 'copper', 0, undefined, 'topaz')),
  ring('lamplighters-ring', "Lamplighter's ring", 'craft', "Worn: your lantern's circle reaches a tile further.", ic('trinket-ring', 'silver', 1, undefined, 'topaz')),
  ring('wardens-ring', "Warden's ring", 'craft', 'Worn: your shield holds a little more.', ic('trinket-ring', 'iron', 1, undefined, 'sapphire')),
  ring('hearthfire-ring', 'Hearthfire ring', 'dungeon', 'Worn: health returns slowly while you stand in placed light.', ic('trinket-ring', 'ember', 1, undefined, 'ruby')),
  ring('oathkeepers-ring', "Oathkeeper's ring", 'boss', 'Worn: the deepest dark wounds you more slowly.', ic('trinket-ring', 'gatesteel', 2, undefined, 'diamond')),
  ring('false-sun-signet', 'Signet of the false sun', 'boss', 'Worn: you strike harder in crimson light, and it wounds you more.', ic('trinket-ring', 'gilded', 2, undefined, 'ruby')),
  amulet('ossuary-pendant', 'Ossuary pendant', 'dungeon', 'Worn: the restless dead wake a little later.', ic('trinket-amulet', 'bone', 0, undefined, 'amethyst')),
  amulet('tidewater-amulet', 'Tidewater amulet', 'craft', 'Worn: warding and stillwater draughts last longer.', ic('trinket-amulet', 'silver', 1, undefined, 'sapphire')),
  amulet('kindling-amulet', 'Kindling amulet', 'craft', 'Worn: torches you place light a wider circle.', ic('trinket-amulet', 'copper', 1, undefined, 'topaz')),
  amulet('deepwatch-amulet', 'Deepwatch amulet', 'dungeon', 'Worn: ore veins glint from further off in the dark.', ic('trinket-amulet', 'obsidian', 2, undefined, 'amethyst')),
  amulet('last-flame-amulet', 'Amulet of the last flame', 'boss', 'Worn: once per rest, a killing blow is turned aside.', ic('trinket-amulet', 'ember', 2, undefined, 'ruby')),
  charm('crowbone-charm', 'Crowbone charm', 'craft', 'Worn: your arrows strike a little harder.', ic('trinket-charm', 'bone', 0, 'leather', 'emerald')),
  charm('miners-charm', "Miner's charm", 'craft', 'Worn: broken veins sometimes give an extra ore.', ic('trinket-charm', 'iron', 0, 'leather', 'topaz')),
  charm('verdant-charm', 'Verdant charm', 'craft', 'Worn: health returns while you rest in a home.', ic('trinket-charm', 'copper', 1, 'leather', 'emerald')),
  charm('spark-charm', 'Spark charm', 'dungeon', 'Worn: foes you strike sometimes catch fire.', ic('trinket-charm', 'ember', 1, 'leather', 'topaz')),
  charm('pilgrims-charm', "Pilgrim's charm", 'craft', 'Worn: shrines you rest at light a wider circle.', ic('trinket-charm', 'silver', 1, 'leather', 'diamond')),
  charm('gloom-charm', 'Gloom charm', 'dungeon', 'Worn: foes of the dark notice you later.', ic('trinket-charm', 'obsidian', 2, 'leather', 'amethyst')),

  // Keys: ward stone never yields to a pick, so warded doors and chests need these.
  key('ossuary-key', 'Ossuary key', 'dungeon', 'Opens the warded gates of the ossuaries in the Undercroft.', ic('key-ward', 'bone')),
  key('cellar-key', 'Cellar key', 'dungeon', 'Opens the locked cellars under Feilheim.', ic('key-ward', 'iron')),
  key('wellgrate-key', 'Wellgrate key', 'dungeon', 'Opens the grate at the bottom of the Old Well.', ic('key-ward', 'copper')),
  key('barrow-key', 'Barrow key', 'dungeon', 'Opens a sealed barrow of the Barrow Moor.', ic('key-ward', 'stone')),
  key('spire-key', 'Spire key', 'dungeon', 'Opens the door of the Bell Spire.', ic('key-ward', 'iron', 1)),
  key('wardens-key', "Warden's key", 'dungeon', 'Opens the warded chests the Ember Order left in the deep.', ic('key-ward', 'silver', 1)),
  key('cathedral-key', 'Cathedral key', 'boss', "Opens the Sun Cathedral's doors in the Buried Kingdom.", ic('key-ward', 'gilded', 2, undefined, 'topaz')),
  key('crimson-vault-key', 'Key to the red vault', 'boss', 'Opens the vault where Aldric kept the false light.', ic('key-ward', 'crimson', 2, undefined, 'ruby')),
  key('key-of-the-gate', 'Key of the gate below', 'boss', 'Turns the lock of the gate the Ember Order held.', ic('key-ward', 'gatesteel', 2, undefined, 'diamond')),

  // Writs and charts: found, never sold; each teaches recipes or marks the map.
  writ('jewellers-folio', "Jeweller's folio", 'dungeon', 'Teaches the workbench to cut gems and set rings, amulets and charms.', ic('scroll-roll', 'parchment', 0, 'blue')),
  writ('brewers-notes', "Brewer's notes", 'dungeon', 'Teaches the furnace to brew draughts, tonics and phials.', ic('scroll-roll', 'parchment', 0, 'green')),
  writ('weavers-pattern', "Weaver's pattern", 'merchant', 'Teaches the workbench to weave cloth, rugs, banners and pennants.', ic('scroll-roll', 'parchment', 0, 'violet')),
  writ('rite-of-kindling', 'Rite of kindling', 'dungeon', "Teaches the rite that rekindles a cold shrine's flame.", ic('scroll-roll', 'parchment', 0, 'red')),
  writ('founders-plans', "Founders' plans", 'dungeon', 'Teaches how to mend the old lifts in the mine shafts.', ic('scroll-roll', 'bone', 0, 'red')),
  chart('undercroft-chart', 'Chart of the Undercroft', 'dungeon', "Marks the Undercroft's wells, mine heads and veins on your map.", ic('map-folded', 'parchment', 0, 'red')),
  chart('buried-kingdom-chart', 'Chart of the Buried Kingdom', 'dungeon', "Marks Aurelheim's buried streets and the Sun Cathedral on your map.", ic('map-folded', 'parchment', 0, 'blue')),
  chart('barrow-moor-chart', 'Chart of the Barrow Moor', 'merchant', 'Marks the barrows worth digging into on your map.', ic('map-folded', 'bone', 0, 'green')),

  // What foes and the ground give up: each feeds a recipe.
  stuff('feather')('crow-feather', 'Crow feather', 'drop', 'From the cursed crows. Fletches arrows.', ic('feather', 'basalt', 0, 'bone')),
  stuff('feather')('dawn-plume', 'Dawn plume', 'drop', "From the dawn archers' helms. Fletches true arrows; trims fine helms.", ic('feather', 'topaz', 0, 'bone')),
  stuff('hide')('moor-hide', 'Moor hide', 'drop', 'A raw hide from the Barrow Moor. Tanned into leather at a workbench.', ic('pelt', 'soil')),
  stuff('hide')('pale-hide', 'Pale hide', 'drop', 'The hide of a cave beast. Tanned into leather; lines beds.', ic('pelt', 'bone')),
  stuff('cloth')('tanned-leather', 'Tanned leather', 'craft', 'Straps, grips and sword hilts; chairs and beds.', ic('cloth-bolt', 'leather', 0, 'timber')),
  stuff('cloth')('linen', 'Linen', 'craft', 'Plain cloth for beds, rugs and banners. Takes any dye.', ic('cloth-bolt', 'white', 0, 'parchment')),
  stuff('cloth')('royal-velvet', 'Royal velvet', 'drop', 'Torn from Aurelheim. Lines fine beds and the royal banner.', ic('cloth-bolt', 'red', 1, 'gilded')),
  stuff('silk')('cave-silk', 'Cave silk', 'drop', 'Spun by cave spiders. Bowstrings, and linen at a workbench.', ic('silk-spool', 'white', 0, 'timber')),
  stuff('silk')('gloom-silk', 'Gloom silk', 'drop', 'Silk from the Gate Below. Strings the finest bows.', ic('silk-spool', 'violet', 1, 'basalt')),
  stuff('ichor')('radiant-ichor', 'Radiant ichor', 'drop', 'Drips from what the crimson light has changed. Brews soulward draughts.', ic('ichor-drop', 'crimson')),
  stuff('ichor')('bog-ichor', 'Bog ichor', 'drop', "From the moor's crawling things. Brews delver's draughts.", ic('ichor-drop', 'green')),
  stuff('ichor')('gloom-ichor', 'Gloom ichor', 'drop', 'Black ichor from foes of the dark. Brews gloom phials.', ic('ichor-drop', 'obsidian')),
  stuff('shard')('soul-shard', 'Soul shard', 'drop', 'What is left when the restless dead are laid to rest. Wakes ornate gear at an anvil.', ic('soul-shard', 'soul')),
  stuff('shard')('memory-splinter', 'Memory splinter', 'boss', 'A golden splinter of a memory. Raises a kindled shrine\'s light.', ic('soul-shard', 'topaz')),
  stuff('dust')('emberdust', 'Emberdust', 'gather', 'Ground emberstone. Torches that never go out; the tonic of embers.', ic('dust-heap', 'ember')),
  stuff('dust')('crystal-dust', 'Crystal dust', 'craft', 'Left from cutting gems. Glass for lanterns, and flash phials.', ic('dust-heap', 'diamond')),
  stuff('dust')('bonemeal', 'Bonemeal', 'craft', 'Ground bone. Feeds potted plants; mixed into clay for urns.', ic('dust-heap', 'bone')),
  stuff('dust')('sand', 'Sand', 'gather', 'Dug from the riverbed under the town. Smelted into glass.', ic('dust-heap', 'topaz')),
  stuff('dust')('grave-ash', 'Grave ash', 'gather', 'Ash from the Ashen Wood. Soot-black dye, and wildfire flasks.', ic('dust-heap', 'stone')),
  stuff('lump')('coal', 'Coal', 'gather', 'Fuels the furnace; with a stick, it makes torches.', ic('lump', 'basalt')),
  stuff('lump')('clay', 'Clay', 'gather', 'Fired at a furnace into pots, vases and dye pots.', ic('lump', 'red')),
  stuff('lump')('resin', 'Resin', 'gather', 'From the dead trees of the Ashen Wood. Torches burn longer; seals barrels.', ic('lump', 'copper')),
  stuff('lump')('brimstone', 'Brimstone', 'gather', 'Yellow rock from near the Gate Below. Fires wildfire flasks.', ic('lump', 'topaz')),
  stuff('lump')('tallow', 'Tallow', 'drop', 'Rendered fat. Candles for candlesticks and chandeliers.', ic('lump', 'bone')),
  stuff('rope')('rope', 'Rope', 'craft', 'Ladders, mended lifts and bowstrings.', ic('rope-coil', 'parchment')),
  stuff('chain')('chain', 'Chain', 'craft', 'Hangs lanterns and chandeliers; chain ladders and lifts.', ic('chain-links', 'iron')),
  stuff('glass')('glass', 'Glass', 'craft', 'Smelted from sand. Lanterns, windows and bottles for draughts.', ic('glass-pane', 'glass', 0, 'iron')),
  stuff('moss')('cave-moss', 'Cave moss', 'gather', 'Soft moss from damp tunnels. Stuffs beds; fills potted plants.', ic('moss-tuft', 'green', 0, 'soil')),
  stuff('moss')('glowmoss', 'Glowmoss', 'gather', 'Moss that glows faintly. Brews veinsight tonics; a dim light in a pot.', ic('moss-tuft', 'emerald', 0, 'stone')),
  stuff('mushroom')('bloodcap', 'Bloodcap', 'gather', 'A red cave mushroom. Brews mending draughts.', ic('mushroom', 'red', 0, 'bone')),
  stuff('mushroom')('palecap', 'Palecap', 'gather', 'A pale cave mushroom. Brews warding draughts.', ic('mushroom', 'white', 0, 'bone')),
  stuff('mushroom')('firecap', 'Firecap', 'gather', 'A mushroom warm to the touch. Brews the tonic of embers.', ic('mushroom', 'ember', 0, 'parchment')),
  stuff('mushroom')('gloomcap', 'Gloomcap', 'gather', 'A dark mushroom of the deep. Brews gloom phials.', ic('mushroom', 'violet', 0, 'stone')),

  // Dyes: colour linen, banners, rugs, pennants and beds at a workbench.
  dye('madder-dye', 'Madder red', 'craft', 'Dyes linen, banners, rugs and beds red.', ic('dye-pot', 'red', 0, 'copper')),
  dye('woad-dye', 'Woad blue', 'craft', 'Dyes linen, banners, rugs and beds blue.', ic('dye-pot', 'blue', 0, 'copper')),
  dye('weld-dye', 'Weld yellow', 'craft', 'Dyes linen, banners, rugs and beds yellow.', ic('dye-pot', 'topaz', 0, 'copper')),
  dye('lichen-dye', 'Lichen green', 'craft', 'Dyes linen, banners, rugs and beds green.', ic('dye-pot', 'green', 0, 'copper')),
  dye('gloom-dye', 'Gloom violet', 'craft', 'Dyes linen, banners, rugs and beds violet.', ic('dye-pot', 'violet', 0, 'copper')),
  dye('chalk-dye', 'Chalk white', 'craft', 'Bleaches linen, banners, rugs and beds white.', ic('dye-pot', 'white', 0, 'stone')),
  dye('soot-dye', 'Soot black', 'craft', 'Dyes linen, banners, rugs and beds black.', ic('dye-pot', 'basalt', 0, 'stone')),

  // Decor: placed in a home. A townsperson may wish for one; a home with them draws people back.
  decor('banner')('red-banner', 'Red banner', 'craft', 'Hangs on a wall. Linen, madder and a stick.', ic('banner', 'red', 0, 'timber', 'gilded')),
  decor('banner')('blue-banner', 'Blue banner', 'craft', 'Hangs on a wall. Linen, woad and a stick.', ic('banner', 'blue', 0, 'timber', 'silver')),
  decor('banner')('green-banner', 'Green banner', 'craft', 'Hangs on a wall. Linen, lichen and a stick.', ic('banner', 'green', 0, 'timber', 'gilded')),
  decor('banner')('violet-banner', 'Violet banner', 'craft', 'Hangs on a wall. Linen, gloom dye and a stick.', ic('banner', 'violet', 0, 'timber', 'silver')),
  decor('banner')('white-banner', 'White banner', 'craft', 'Hangs on a wall. Linen, chalk and a stick.', ic('banner', 'white', 0, 'timber', 'topaz')),
  decor('banner')('banner-of-the-order', 'Banner of the Ember Order', 'dungeon', 'The Order\'s flame on a wall. Hangs in a hall.', ic('banner', 'basalt', 1, 'iron', 'ember')),
  decor('banner')('sunburst-banner', 'Sunburst banner', 'dungeon', "Aldric's sun on royal velvet. Hangs on a wall.", ic('banner', 'crimson', 2, 'gilded', 'topaz')),
  decor('rug')('red-rug', 'Red rug', 'craft', 'Lies on a floor. Linen and madder.', ic('rug', 'red', 0, 'white', 'gilded')),
  decor('rug')('blue-rug', 'Blue rug', 'craft', 'Lies on a floor. Linen and woad.', ic('rug', 'blue', 0, 'white', 'silver')),
  decor('rug')('green-rug', 'Green rug', 'craft', 'Lies on a floor. Linen and lichen.', ic('rug', 'green', 0, 'white', 'topaz')),
  decor('rug')('violet-rug', 'Violet rug', 'craft', 'Lies on a floor. Linen and gloom dye.', ic('rug', 'violet', 0, 'white', 'gilded')),
  decor('plant')('potted-fern', 'Potted fern', 'craft', 'Stands on a floor or a table. Clay, cave moss and bonemeal.', ic('potted-plant', 'green', 0, 'copper')),
  decor('plant')('potted-glowmoss', 'Potted glowmoss', 'craft', 'Gives a dim green light in a home. Clay and glowmoss.', ic('potted-plant', 'emerald', 0, 'stone')),
  decor('plant')('potted-heather', 'Potted heather', 'craft', 'Heather from the moor in a pot. Clay and bonemeal.', ic('potted-plant', 'violet', 0, 'copper')),
  decor('statue')('founders-bust', "Founder's bust", 'craft', 'A stone likeness of a founder of Feilheim. Stands in a hall.', ic('statue', 'stone')),
  decor('statue')('pale-bust', 'Pale bust', 'craft', 'A likeness in pale stone. Stands in a hall.', ic('statue', 'white')),
  decor('statue')('bust-of-the-radiant-king', 'Bust of the Radiant King', 'dungeon', 'Aldric in gold, dug from the Buried Kingdom. A trophy for a hall.', ic('statue', 'gilded', 2)),
  decor('painting')('moonlit-vale', 'Moonlit vale', 'merchant', 'Hangs on a wall. Feilheim under the moon.', ic('painting', 'blue', 0, 'timber', 'green')),
  decor('painting')('sunlit-crossing', 'The Sunlit Crossing', 'dungeon', 'Hangs on a wall. Aurelheim as it was, too bright.', ic('painting', 'topaz', 1, 'gilded', 'emerald')),
  decor('painting')('dusk-over-the-moor', 'Dusk over the moor', 'merchant', 'Hangs on a wall. The barrows at sundown.', ic('painting', 'ember', 0, 'iron', 'basalt')),
  decor('barrel')('oak-barrel', 'Barrel', 'craft', 'Stands in a cellar or a kitchen. Timber, iron and resin.', ic('barrel', 'timber', 0, 'iron')),
  decor('barrel')('ale-cask', 'Ale cask', 'craft', 'A cask on its stand for a hall or a tavern.', ic('barrel', 'timber', 0, 'copper')),
  decor('crate')('supply-crate', 'Supply crate', 'craft', 'Stacks in a store room. Timber and iron.', ic('crate', 'timber', 0, 'iron')),
  decor('crate')('royal-crate', 'Royal crate', 'dungeon', 'A crate stamped with the Crown, dug from the Buried Kingdom.', ic('crate', 'timber', 1, 'gilded')),
  decor('skull')('old-skull', 'Old skull', 'drop', 'From the ossuaries. Grim decor for a shelf.', ic('skull', 'bone')),
  decor('skull')('golden-skull', 'Golden skull', 'dungeon', 'A gilded skull from a royal tomb. A trophy for a shelf.', ic('skull', 'gilded', 1)),
  decor('vase')('clay-vase', 'Clay vase', 'craft', 'Stands on a floor or a table. Fired clay.', ic('vase', 'copper', 0, undefined, 'parchment')),
  decor('vase')('royal-vase', 'Royal vase', 'dungeon', 'White and gold, from the Buried Kingdom.', ic('vase', 'white', 1, undefined, 'gilded')),
  decor('vase')('funeral-urn', 'Funeral urn', 'craft', 'An urn in the Ember Order\'s way. Clay, bonemeal and soot.', ic('vase', 'basalt', 0, undefined, 'ember')),
  decor('sign')('wayboard', 'Wayboard', 'craft', 'Marks a path or a home. Set it in the ground or on a wall.', ic('signpost', 'timber')),
  decor('sign')('waymarker', 'Waymarker', 'craft', 'A stone marker for a tunnel or a crossing.', ic('signpost', 'stone')),
  decor('flag')('red-pennant', 'Red pennant', 'craft', 'Flies from a roof or a tower. Linen, madder and a stick.', ic('flag', 'red', 0, 'timber')),
  decor('flag')('blue-pennant', 'Blue pennant', 'craft', 'Flies from a roof or a tower. Linen, woad and a stick.', ic('flag', 'blue', 0, 'timber')),
  decor('flag')('pennant-of-the-order', 'Pennant of the Ember Order', 'dungeon', "The Order's colours, for a roof or a tower.", ic('flag', 'ember', 1, 'iron')),
];
