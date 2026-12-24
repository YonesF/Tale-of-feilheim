/**
 * Everything that stands, hangs or lies in the Hearthwild and is larger than a tile (T-176): stations, furniture, lamps,
 * the stall, machines, plants and what the ground hides. Sizes are in tiles. An object's picture has the same name.
 */
import { MATERIALS, MATERIAL_IDS, type MaterialId } from './materials.ts';

export type Category = 'station' | 'store' | 'trade' | 'comfort' | 'light' | 'garden' | 'machine' | 'watch' | 'wonder' | 'wild';
/** What an object needs to stay where it is put. */
export type Support = 'floor' | 'wall' | 'ceiling' | 'torch' | 'free' | 'soil' | 'pot';
export type StationId =
  | 'hand' | 'workbench' | 'furnace' | 'anvil' | 'cookfire' | 'alembic' | 'loom' | 'jeweller' | 'tinker' | 'kiln' | 'scriptorium' | 'deepforge';

export interface MachineDef {
  /** Turn it makes (+) or takes (−) while running. */
  readonly turn: number;
  readonly kind: 'wind' | 'water' | 'boiler' | 'smelter' | 'drill' | 'harvester' | 'sprinkler' | 'mill' | 'hopper' | 'assembler' | 'lure' | 'crusher';
  /** Seconds for one piece of work. */
  readonly every: number;
}

export interface Obj {
  readonly id: string;
  readonly name: string;
  readonly w: number;
  readonly h: number;
  readonly cat: Category;
  readonly on: Support;
  /** 0 hangs behind what stands in the room, 1 stands in it. */
  readonly layer: 0 | 1;
  readonly note: string;
  /** Pictures it steps through, and how many a second; 0 holds the first. */
  readonly frames: number;
  readonly fps: number;
  readonly mat?: MaterialId;
  readonly station?: StationId;
  /** Slots it keeps. */
  readonly slots?: number;
  /** Light: strength 0 to 15, warm or cold. */
  readonly light?: readonly [number, 'warm' | 'cold' | 'violet' | 'green'];
  readonly comfort?: number;
  /** Things of a kind count for less each time: comfort is counted once a kind. */
  readonly kind?: string;
  readonly tags: readonly string[];
  /** One may stand on it (tables, counters). */
  readonly top?: boolean;
  readonly machine?: MachineDef;
  /** Goods it shows at the stall. */
  readonly shows?: number;
  /** Reach of what it does, in tiles: a waylight's light, a sprinkler's water, a scarecrow's peace. */
  readonly reach?: number;
  readonly wild?: WildDef;
  /** May be turned to face the other way. */
  readonly flips: boolean;
}

export interface WildDef {
  readonly tool: 'axe' | 'pick' | 'hand';
  readonly need: number;
  readonly hp: number;
  /** [item, least, most, chance]. */
  readonly drops: ReadonlyArray<readonly [string, number, number, number]>;
  /** Comes back in remembered land after so many dawns. */
  readonly back?: number;
  /** A sheet of the older scenery it is drawn from, and how far its trunk stands from the left. */
  readonly tree?: boolean;
}

const all = new Map<string, Obj>();
type Rest = Partial<Omit<Obj, 'id' | 'name' | 'w' | 'h' | 'cat' | 'on' | 'note'>>;
function o(id: string, name: string, w: number, h: number, cat: Category, on: Support, note: string, r: Rest = {}): void {
  if (all.has(id)) throw new Error(`Object ${id} twice`);
  all.set(id, Object.freeze({ layer: 1, frames: 1, fps: 0, tags: [], flips: true, ...r, id, name, w, h, cat, on, note }) as Obj);
}

// ── The heart of the place ─────────────────────────────────────────────────
o('hearth', 'The Hearth', 3, 3, 'wonder', 'floor', 'The land remembers itself as far as its light goes.', { frames: 24, fps: 8, light: [21, 'warm'], tags: ['hearth', 'fire'], flips: false });
o('waylight', 'Waylight', 1, 3, 'wonder', 'floor', 'A second light to remember by, wherever you raise it. Walk from one to another.', { frames: 4, fps: 5, light: [15, 'warm'], reach: 18, tags: ['way'], flips: false });
o('well-winch', 'Well winch', 3, 3, 'wonder', 'floor', 'Lowers you to any landing of the Deep Well whose bell you have rung.', { tags: ['winch'], flips: false });
o('gate', 'Gate of ways', 3, 4, 'wonder', 'floor', 'Two gates know each other wherever they stand.', { frames: 4, fps: 6, light: [10, 'cold'], tags: ['gate'], flips: false });

// ── Stations ────────────────────────────────────────────────────────────────
o('workbench', 'Workbench', 3, 2, 'station', 'floor', 'Planks, tools, the first of everything.', { station: 'workbench', tags: ['work'], top: false });
o('furnace', 'Stone furnace', 2, 3, 'station', 'floor', 'Ore goes in, metal comes out.', { station: 'furnace', frames: 4, fps: 7, light: [9, 'warm'], tags: ['work', 'fire'] });
o('anvil', 'Iron anvil', 2, 1, 'station', 'floor', 'Tools, arms and armour of every metal.', { station: 'anvil', tags: ['work', 'forge'] });
o('cookfire', 'Cookfire', 2, 2, 'station', 'floor', 'A pot over a fire. A meal eaten before the road is worth an hour of it.', { station: 'cookfire', frames: 4, fps: 7, light: [8, 'warm'], tags: ['kitchen', 'fire'] });
o('alembic', 'Alembic', 2, 2, 'station', 'floor', 'Draughts and dyes, a drop at a time.', { station: 'alembic', frames: 4, fps: 4, light: [4, 'green'], tags: ['brew'] });
o('loom', 'Loom', 2, 3, 'station', 'floor', 'Thread to cloth, cloth to curtains and warm coats.', { station: 'loom', tags: ['weave'] });
o('jeweller', 'Lapidary wheel', 2, 2, 'station', 'floor', 'Cuts stones and sets them.', { station: 'jeweller', tags: ['jewel'] });
o('kiln', 'Beehive kiln', 2, 2, 'station', 'floor', 'Sand to glass, clay to tile.', { station: 'kiln', frames: 4, fps: 6, light: [8, 'warm'], tags: ['work', 'fire'] });
o('tinker', "Tinker's bench", 3, 2, 'station', 'floor', 'Gears, brass lines, and things that work while you sleep.', { station: 'tinker', tags: ['work', 'engine'] });
o('scriptorium', "Scrivener's desk", 2, 2, 'station', 'floor', 'Maps, plans, and the names of things.', { station: 'scriptorium', light: [5, 'warm'], tags: ['books'] });
o('deepforge', 'Deep forge', 3, 3, 'station', 'floor', 'Burns hot enough for what lies below the kilns.', { station: 'deepforge', frames: 4, fps: 8, light: [12, 'warm'], tags: ['work', 'forge', 'fire'] });

// ── The stall ───────────────────────────────────────────────────────────────
o('counter', 'Stall counter', 3, 2, 'trade', 'floor', 'Light its lamp at dusk and the lost will come. One is enough.', { tags: ['shop', 'counter'], light: [7, 'warm'], frames: 1 });
o('shelf-plain', 'Trader’s shelf', 2, 2, 'trade', 'floor', 'Shows three goods.', { shows: 3, tags: ['shop', 'shelf'], slots: 3 });
o('shelf-iron', 'Iron étagère', 2, 3, 'trade', 'floor', 'Shows four goods, a little above eye level: they pay a little more.', { shows: 4, tags: ['shop', 'shelf', 'fine'], slots: 4 });
o('shelf-gold', 'Gilded vitrine', 2, 3, 'trade', 'floor', 'Shows four goods behind glass. Anything looks precious in it.', { shows: 4, light: [6, 'warm'], tags: ['shop', 'shelf', 'splendid'], slots: 4 });
o('plinth', 'Keepsake plinth', 1, 2, 'trade', 'floor', 'Shows one thing, and shows it well. The lost look here first.', { shows: 1, light: [5, 'violet'], tags: ['shop', 'plinth'], slots: 1 });
o('shop-sign', 'Hanging sign', 1, 2, 'trade', 'wall', 'More of the lost find their way.', { layer: 0, tags: ['shop', 'sign'], comfort: 1, kind: 'sign' });
o('till', 'Strongbox', 1, 1, 'trade', 'floor', 'Keeps the takings, and draws interest: one glint in twenty each dawn.', { tags: ['shop', 'till'] });
o('keepsake-table', 'Keepsake table', 2, 2, 'trade', 'floor', 'Clean a keepsake here and learn whose hands it knew.', { station: 'hand', tags: ['shop', 'memory'], light: [5, 'violet'] });

// ── Keeping things ──────────────────────────────────────────────────────────
o('crate', 'Crate', 1, 1, 'store', 'floor', 'Keeps ten kinds of things.', { slots: 10, tags: ['store'], top: true });
o('barrel', 'Barrel', 1, 1, 'store', 'floor', 'Keeps ten kinds of things, and looks the part in a kitchen.', { slots: 10, tags: ['store', 'kitchen'], comfort: 1, kind: 'barrel' });
o('icebox', 'Ice chest', 2, 1, 'store', 'floor', 'Food kept here feeds you a quarter longer.', { slots: 15, tags: ['store', 'kitchen', 'cold'] });
o('arms-rack', 'Arms rack', 2, 2, 'store', 'wall', 'Eight blades within reach of the door.', { layer: 0, slots: 8, tags: ['store', 'guard'], comfort: 1, kind: 'rack' });
o('hopper-chest', 'Sorting chest', 1, 1, 'store', 'floor', 'Set what it holds and it accepts nothing else. A brass line fills it before any other chest.', { slots: 12, tags: ['store', 'engine', 'sort'] });
o('satchel-lost', 'What you forgot', 1, 1, 'wild', 'free', 'You dropped this where you fell. It waits.', { frames: 4, fps: 5, light: [6, 'violet'], slots: 45, tags: ['lost'], flips: false });

// ── Furniture in twelve materials ───────────────────────────────────────────
for (const id of MATERIAL_IDS) {
  const q = MATERIALS[id];
  const n = q.name;
  const c = 1 + Math.floor((q.tier - 1) / 3);
  const mat = id;
  o(`${id}-chair`, `${n} chair`, 1, 2, 'comfort', 'floor', 'Sit a while.', { mat, comfort: c, kind: 'seat', tags: ['seat'] });
  o(`${id}-table`, `${n} table`, 2, 1, 'comfort', 'floor', 'Things may stand on it.', { mat, comfort: c, kind: 'table', tags: ['table'], top: true });
  o(`${id}-bed`, `${n} bed`, 3, 2, 'comfort', 'floor', 'Sleep until dawn. A neighbour needs one of their own.', { mat, comfort: c + 1, kind: 'bed', tags: ['bed'] });
  o(`${id}-chest`, `${n} chest`, 2, 1, 'store', 'floor', `Keeps ${20 + q.tier * 2} kinds of things.`, { mat, slots: 20 + q.tier * 2, tags: ['store', 'chest'], comfort: 1, kind: 'chest' });
  o(`${id}-bookcase`, `${n} bookcase`, 2, 3, 'comfort', 'floor', 'Every book in it was somebody’s.', { mat, comfort: c + 1, kind: 'books', tags: ['books'] });
  o(`${id}-door`, `${n} door`, 1, 3, 'comfort', 'floor', 'Opens for you and for guests, and for nothing else.', { mat, tags: ['door'], frames: 2 });
  o(`${id}-pillar`, `${n} pillar`, 1, 3, 'comfort', 'floor', 'Holds nothing up, handsomely.', { mat, layer: 0, comfort: 1, kind: 'pillar', tags: ['pillar'], flips: false });
  o(`${id}-torch`, id === 'timber' ? 'Torch' : `${n} torch`, 1, 1, 'light', 'torch', 'Pitch on a stick, and a circle of day.', { mat, frames: 4, fps: 8, light: [10, 'warm'], tags: ['light'] });
  o(`${id}-lantern`, `${n} lantern`, 1, 1, 'light', 'ceiling', 'Hangs. Burns steady in any wind.', { mat, light: [12, 'warm'], comfort: 1, kind: 'lantern', tags: ['light'], flips: false });
  o(`${id}-candle`, `${n} candlestick`, 1, 1, 'light', 'floor', 'A small light for a table.', { mat, frames: 4, fps: 6, light: [7, 'warm'], comfort: 1, kind: 'candle', tags: ['light'] });
  o(`${id}-chandelier`, `${n} chandelier`, 3, 2, 'light', 'ceiling', 'Lights a whole hall from above.', { mat, frames: 4, fps: 6, light: [17, 'warm'], comfort: c + 1, kind: 'chandelier', tags: ['light', 'grand'], flips: false });
}

// ── Comfort ─────────────────────────────────────────────────────────────────
const deco = (id: string, name: string, w: number, h: number, on: Support, comfort: number, kind: string, note: string, r: Rest = {}) =>
  o(id, name, w, h, 'comfort', on, note, { comfort, kind, tags: [], ...r });
deco('fireplace', 'Great fireplace', 3, 3, 'floor', 4, 'fireplace', 'The room gathers round it.', { frames: 4, fps: 7, light: [11, 'warm'], tags: ['fire', 'grand'] });
deco('wardrobe', 'Wardrobe', 2, 3, 'floor', 2, 'wardrobe', 'Someone’s coats still hang in it.', { slots: 12, tags: ['store'] });
deco('dresser', 'Dresser', 2, 2, 'floor', 2, 'dresser', 'Plates below, a mirror above.', { tags: ['kitchen'], slots: 8 });
deco('tall-clock', 'Longcase clock', 1, 3, 'floor', 3, 'clock', 'Tells the hour, which out here takes some doing.', { frames: 2, fps: 1, tags: ['clock'] });
deco('mirror', 'Standing mirror', 1, 2, 'floor', 2, 'mirror', 'It remembers you, at least.', { tags: ['fine'] });
deco('bathtub', 'Copper bath', 3, 1, 'floor', 3, 'bath', 'Hot water. An hour in it is worth a night’s sleep.', { tags: ['bath'] });
deco('washstand', 'Washstand', 1, 2, 'floor', 1, 'wash', 'Jug, bowl, towel.', { tags: ['bath'] });
deco('screen', 'Folding screen', 2, 2, 'floor', 2, 'screen', 'Cranes on silk.', { tags: ['fine'] });
deco('settle', 'High-backed settle', 2, 2, 'floor', 2, 'sofa', 'Room for two and a dog.', { tags: ['seat'] });
deco('stool', 'Milking stool', 1, 1, 'floor', 1, 'stool', 'Three legs never wobble.', { tags: ['seat'] });
deco('longbench', 'Long bench', 2, 1, 'floor', 1, 'bench', 'For a hall, or for waiting.', { tags: ['seat'], top: true });
deco('writing-desk', 'Writing desk', 2, 2, 'floor', 2, 'desk', 'Ink, a lamp, a letter never sent.', { tags: ['books'], light: [5, 'warm'] });
deco('globe', 'Terrestrial globe', 1, 2, 'floor', 2, 'globe', 'Half of it is blank.', { tags: ['books'] });
deco('telescope', 'Brass telescope', 1, 2, 'floor', 3, 'telescope', 'Shows which night the next star falls.', { tags: ['books', 'sky'] });
deco('harp', 'Harp', 1, 2, 'floor', 3, 'music', 'Plays itself when the wind is in the west.', { tags: ['music'] });
deco('organ', 'Reed organ', 2, 3, 'floor', 4, 'music', 'Breathes like something asleep.', { tags: ['music', 'grand'] });
deco('music-box-stand', 'Music box', 1, 1, 'floor', 2, 'music', 'Four bars of a tune nobody finished.', { tags: ['music'] });
deco('hanging-herbs', 'Hanging herbs', 2, 1, 'ceiling', 1, 'herbs', 'Thyme, rue, and something sweeter.', { tags: ['kitchen', 'brew'] });
deco('wall-shelf', 'Wall shelf', 2, 1, 'wall', 1, 'wallshelf', 'Jars, mostly.', { layer: 0, tags: ['kitchen'], top: true });
deco('pot-rack', 'Pot rack', 2, 1, 'ceiling', 1, 'pots', 'Copper pans, all sizes.', { tags: ['kitchen'] });
deco('wash-basin', 'Stone sink', 2, 1, 'floor', 1, 'sink', 'Drains into the garden.', { tags: ['kitchen'], top: true });
deco('red-rug', 'Red rug', 3, 1, 'floor', 1, 'rug', 'Warm underfoot.', { layer: 0, tags: ['rug'], flips: false });
deco('blue-rug', 'Blue rug', 3, 1, 'floor', 1, 'rug', 'The colour of evening.', { layer: 0, tags: ['rug'], flips: false });
deco('green-rug', 'Green rug', 3, 1, 'floor', 1, 'rug', 'Leaves, knotted by hand.', { layer: 0, tags: ['rug'], flips: false });
deco('violet-rug', 'Violet rug', 3, 1, 'floor', 1, 'rug', 'It watches back a little.', { layer: 0, tags: ['rug'], flips: false });
deco('red-curtain', 'Red curtains', 2, 2, 'wall', 1, 'curtain', 'Keep the dark on its own side.', { layer: 0, tags: ['cloth'], flips: false });
deco('blue-curtain', 'Blue curtains', 2, 2, 'wall', 1, 'curtain', 'Keep the dark on its own side.', { layer: 0, tags: ['cloth'], flips: false });
deco('moonlit-vale', 'Moonlit Vale', 2, 2, 'wall', 2, 'painting', 'Oil on board. The river is still wet.', { layer: 0, tags: ['fine'], flips: false });
deco('sunlit-crossing', 'Sunlit Crossing', 2, 2, 'wall', 2, 'painting', 'A bridge that must have stood somewhere.', { layer: 0, tags: ['fine'], flips: false });
deco('dusk-over-the-moor', 'Dusk over the Moor', 2, 2, 'wall', 2, 'painting', 'Whoever painted it was in no hurry to go home.', { layer: 0, tags: ['fine'], flips: false });
deco('portrait-unknown', 'Portrait of nobody', 1, 2, 'wall', 2, 'portrait', 'The face has been forgotten. The collar is very fine.', { layer: 0, tags: ['fine'], flips: false });
deco('tapestry', 'Hunt tapestry', 3, 2, 'wall', 3, 'tapestry', 'The stag gets away.', { layer: 0, tags: ['fine', 'grand'], flips: false });
for (const [id, name, note] of [['red-banner', 'Red banner', 'A cross of old gold.'], ['blue-banner', 'Blue banner', 'The moon, for sailors.'], ['green-banner', 'Green banner', 'A branch, for those who plant.'], ['violet-banner', 'Violet banner', 'An open eye.'], ['white-banner', 'White banner', 'For those who come in peace.'], ['banner-of-the-order', 'Banner of the Order', 'One flame on ash.'], ['sunburst-banner', 'Sunburst banner', 'Aurelheim’s, a long way from home.']] as const)
  deco(id, name, 1, 2, 'wall', 1, 'banner', note, { layer: 0, tags: ['cloth'], flips: false });
for (const [id, name, note] of [['banner-motes', 'Banner of Small Things', 'Four hundred dots. You counted.'], ['banner-moths', 'Moth Night banner', 'It has been darned where the wings are.'], ['banner-march', 'Banner of the Slow March', 'One boot. The other is still walking.'], ['banner-kiln', 'Kiln Walk banner', 'Warm to the touch, always on the same side.'], ['banner-eyes', 'Banner of Looking', 'Hang it facing the wall if you want to sleep.'], ['banner-nobody', 'Banner of the Procession', 'The empty place in the middle was woven in on purpose.']] as const)
  deco(id, name, 1, 2, 'wall', 2, `night-${id}`, note, { layer: 0, tags: ['cloth', 'trophy'], flips: false });
deco('patchwork-quilt', 'Patchwork quilt', 2, 2, 'wall', 2, 'quilt', 'Every square was somebody’s sleeve.', { layer: 0, tags: ['cloth'], flips: false });
deco('potted-fern', 'Potted fern', 1, 1, 'floor', 1, 'plant', 'Asks for very little.', { tags: ['plant'] });
deco('potted-glowmoss', 'Potted glowmoss', 1, 1, 'floor', 1, 'plant', 'A night light that needs water.', { light: [6, 'green'], tags: ['plant'] });
deco('potted-heather', 'Potted heather', 1, 1, 'floor', 1, 'plant', 'Smells of open country.', { tags: ['plant'] });
deco('potted-tree', 'Potted orange tree', 1, 2, 'floor', 2, 'tree', 'It has never seen the south either.', { tags: ['plant'] });
deco('founders-bust', "Founder's bust", 1, 2, 'floor', 2, 'bust', 'Stern, and a little chipped.', { tags: ['fine'] });
deco('pale-bust', 'Pale bust', 1, 2, 'floor', 2, 'bust', 'Marble. Asleep, or pretending.', { tags: ['fine'] });
deco('knight-statue', 'Knight in stone', 2, 3, 'floor', 3, 'statue', 'Still on guard.', { tags: ['guard', 'grand'] });
deco('mourner-statue', 'Mourner in stone', 2, 3, 'floor', 3, 'statue', 'Nobody remembers for whom.', { tags: ['fine', 'grand'] });
deco('clay-vase', 'Clay vase', 1, 1, 'floor', 1, 'vase', 'Turned by thumb.', {});
deco('royal-vase', 'Royal vase', 1, 1, 'floor', 2, 'vase', 'Survived a palace.', { tags: ['fine'] });
deco('funeral-urn', 'Funeral urn', 1, 1, 'floor', 1, 'vase', 'Occupied.', { tags: ['dead'] });
deco('old-skull', 'Old skull', 1, 1, 'floor', 1, 'skull', 'Good listener.', { tags: ['dead'] });
deco('fish-tank', 'Glass tank', 2, 2, 'floor', 3, 'tank', 'Three fish who have settled their differences.', { frames: 4, fps: 3, light: [6, 'cold'], tags: ['fine'] });
deco('trophy-heart', 'Root-heart mount', 2, 2, 'wall', 4, 'trophy', 'It still beats, now and then.', { layer: 0, tags: ['trophy', 'grand'], flips: false });
deco('trophy-pearl', 'Pearl on a stand', 2, 2, 'floor', 4, 'trophy', 'The tide goes in and out of it.', { light: [8, 'cold'], tags: ['trophy', 'grand'], flips: false });
deco('trophy-mask', 'A face on the wall', 2, 2, 'wall', 6, 'trophy', 'It has a face now. Yours, slightly.', { layer: 0, light: [8, 'violet'], tags: ['trophy', 'grand'], flips: false });

// ── Lamps ───────────────────────────────────────────────────────────────────
o('lamp-post', 'Lamp post', 1, 3, 'light', 'floor', 'Marks a path worth walking.', { light: [13, 'warm'], tags: ['light'], comfort: 1, kind: 'lamppost', flips: false });
o('brazier', 'Brazier', 1, 2, 'light', 'floor', 'Iron, coals, and a good deal of heat.', { frames: 4, fps: 8, light: [13, 'warm'], tags: ['light', 'fire'], comfort: 1, kind: 'brazier' });
o('string-lights', 'String of lamps', 3, 1, 'light', 'free', 'For no reason but pleasure.', { frames: 4, fps: 2, light: [9, 'warm'], layer: 0, tags: ['light'], comfort: 2, kind: 'string', flips: false });
o('firefly-jar', 'Firefly jar', 1, 1, 'light', 'floor', 'They may leave whenever they like. They stay.', { frames: 4, fps: 3, light: [8, 'green'], tags: ['light'], comfort: 1, kind: 'jar', flips: false });
o('moon-lamp', 'Moonpearl lamp', 1, 2, 'light', 'floor', 'Cold light, very even. Good for reading.', { light: [14, 'cold'], tags: ['light', 'fine'], comfort: 2, kind: 'moonlamp', flips: false });

// ── Garden and yard ─────────────────────────────────────────────────────────
o('planter', 'Planter box', 2, 1, 'garden', 'floor', 'Good earth anywhere, even indoors.', { tags: ['plant', 'soil'], comfort: 1, kind: 'planter' });
// On the roof, over the door and under the window: what makes a house look lived in from the road.
o('chimney', 'Stone chimney', 1, 2, 'garden', 'floor', 'Smokes while a fire burns somewhere under it. The lost see it from far off: one more finds the stall for each of two.', { tags: ['yard', 'chimney'], kind: 'chimney' });
o('clay-chimney', 'Clay chimney pots', 1, 2, 'garden', 'floor', 'Two pots on a brick foot. Smokes, and beckons, like the other.', { tags: ['yard', 'chimney'], kind: 'chimney' });
o('weathercock', 'Weathercock', 1, 2, 'garden', 'floor', 'Knows where the wind is going, and disapproves.', { frames: 4, fps: 3, layer: 0, tags: ['yard'], comfort: 1, kind: 'flag' });
o('awning', 'Striped awning', 3, 1, 'trade', 'wall', 'Keeps the rain off whoever has not made up their mind.', { frames: 4, fps: 4, layer: 0, tags: ['cloth', 'yard'], comfort: 1, kind: 'awning' });
o('window-box', 'Window box', 2, 1, 'garden', 'wall', 'Red, white, red. Somebody waters it.', { layer: 0, tags: ['green', 'yard'], comfort: 1, kind: 'pot' });
deco('cabinet-of-days', 'Cabinet of days', 3, 3, 'floor', 6, 'trophy', 'A drawer for every kind of thing you ever held. Somebody else wrote the labels.', { light: [6, 'warm'], tags: ['trophy', 'grand', 'fine'], flips: false });
o('scarecrow', 'Scarecrow', 1, 3, 'garden', 'floor', 'Crops within twelve paces are left alone.', { reach: 12, tags: ['yard'] });
o('beehive', 'Straw skep', 1, 1, 'garden', 'floor', 'Honey every second dawn, more where flowers grow.', { tags: ['yard', 'bees'], slots: 1, frames: 4, fps: 6 });
o('compost', 'Compost bin', 2, 1, 'garden', 'floor', 'Turns what is left over into good earth.', { tags: ['yard'], slots: 1 });
o('coop', 'Hen coop', 3, 2, 'garden', 'floor', 'Room for three hens. Grain in a chest brings the first of them.', { tags: ['yard', 'pen'], comfort: 1, kind: 'coop' });
o('manger', 'Manger', 2, 1, 'garden', 'floor', 'Room for two ewes. They give a fleece every second dawn.', { tags: ['yard', 'pen'], comfort: 1, kind: 'manger' });
o('cat-basket', 'Cat basket', 1, 1, 'garden', 'floor', 'You may put it wherever you like. The cat will decide.', { tags: ['pen'], comfort: 1, kind: 'basket' });
o('kennel', 'Kennel', 2, 2, 'garden', 'floor', 'For a hound, if one should come. A hound walks with you, and bites what bites.', { tags: ['yard', 'pen', 'guard'], comfort: 1, kind: 'kennel' });
o('timber-fence', 'Paling fence', 1, 1, 'garden', 'floor', 'More of a suggestion.', { tags: ['fence', 'yard'], layer: 0, flips: false });
o('iron-fence', 'Iron railing', 1, 1, 'garden', 'floor', 'Spear points all along the top.', { tags: ['fence', 'yard'], layer: 0, flips: false });
o('drystone', 'Dry stone wall', 1, 1, 'garden', 'floor', 'No mortar. Two hundred years so far.', { tags: ['fence', 'yard'], layer: 0, flips: false });
o('garden-arch', 'Rose arch', 3, 3, 'garden', 'floor', 'Walk under it slowly.', { layer: 0, comfort: 2, kind: 'arch', tags: ['yard'], flips: false });
o('trellis', 'Vine trellis', 1, 3, 'garden', 'floor', 'Sorrow grapes like the height.', { layer: 0, tags: ['yard', 'plant'], comfort: 1, kind: 'trellis', flips: false });
o('birdbath', 'Bird bath', 1, 1, 'garden', 'floor', 'Birds are the first to remember.', { tags: ['yard', 'birds'], comfort: 1, kind: 'birdbath' });
o('fountain', 'Fountain', 3, 2, 'garden', 'floor', 'Water that has nothing to do.', { frames: 4, fps: 7, tags: ['yard', 'grand', 'water'], comfort: 4, kind: 'fountain', flips: false });
o('garden-bench', 'Garden bench', 2, 1, 'garden', 'floor', 'Faces west.', { tags: ['yard', 'seat'], comfort: 1, kind: 'bench' });
o('hay-bale', 'Hay bale', 2, 1, 'garden', 'floor', 'Smells of August.', { tags: ['yard'], top: true, comfort: 1, kind: 'hay' });
o('handcart', 'Handcart', 2, 2, 'garden', 'floor', 'It carried a whole household, once.', { tags: ['yard'], comfort: 1, kind: 'cart' });
o('draw-well', 'Draw well', 2, 3, 'garden', 'floor', 'Fills the can. Keeps the garden wet within eight paces.', { reach: 8, tags: ['yard', 'water'], comfort: 2, kind: 'well' });
o('wayboard', 'Signpost', 1, 2, 'garden', 'floor', 'Say where things are.', { tags: ['yard'] });
o('windchime', 'Wind chime', 1, 1, 'garden', 'ceiling', 'Rings before a storm does.', { frames: 4, fps: 3, tags: ['yard', 'music'], comfort: 1, kind: 'chime', flips: false });
o('flagpole', 'Flagpole', 1, 4, 'garden', 'floor', 'So you can find home from the next hill.', { frames: 4, fps: 6, layer: 0, tags: ['yard'], comfort: 1, kind: 'flag' });

// ── Machines on the brass line ──────────────────────────────────────────────
const mach = (id: string, name: string, w: number, h: number, on: Support, kind: MachineDef['kind'], turn: number, every: number, note: string, r: Rest = {}) =>
  o(id, name, w, h, 'machine', on, note, { machine: Object.freeze({ kind, turn, every }), tags: ['engine'], frames: 4, fps: 6, ...r });
mach('windwheel', 'Wind wheel', 3, 4, 'floor', 'wind', 4, 0, 'Turns with the weather: four turns in a breeze, eight in a storm, none under ground.');
mach('waterwheel', 'Water wheel', 3, 3, 'floor', 'water', 6, 0, 'Six turns, day and night, wherever its foot stands in water.');
mach('boiler', 'Ember boiler', 2, 3, 'floor', 'boiler', 12, 40, 'Twelve turns for as long as it is fed: coal, brimstone or ember.', { slots: 2, light: [9, 'warm'] });
mach('auto-smelter', 'Line furnace', 2, 2, 'floor', 'smelter', -3, 5, 'Smelts whatever ore the line brings, without being asked.', { slots: 6, light: [8, 'warm'] });
mach('drill', 'Brass borer', 2, 3, 'floor', 'drill', -4, 16, 'Bores the ground beneath it for ever and brings up what lies in that stratum.', { slots: 6 });
mach('harvester', 'Reaping arm', 2, 2, 'floor', 'harvester', -2, 6, 'Cuts what is ripe within ten paces and sows it again.', { slots: 8, reach: 10 });
mach('sprinkler', 'Line sprinkler', 1, 1, 'floor', 'sprinkler', -1, 10, 'Waters six paces to each side.', { reach: 6 });
mach('mill', 'Millstone', 2, 2, 'floor', 'mill', -2, 5, 'Grain to flour, bones to meal, brimstone to powder.', { slots: 4 });
mach('crusher', 'Stamp mill', 2, 3, 'floor', 'crusher', -4, 6, 'Crushes ore and pours it in one go: three bars from four lumps, and no coal.', { slots: 4 });
mach('hopper', 'Line mouth', 1, 1, 'floor', 'hopper', 0, 1.5, 'Joins a brass line to the chests on every side of it.', { frames: 1, fps: 0 });
mach('assembler', 'Clockwork hands', 2, 2, 'floor', 'assembler', -3, 6, 'Makes one thing, over and over, from what the line brings.', { slots: 6 });
// Ribbons: what pulls, what answers, and what carries one about.
const engine = (id: string, name: string, w: number, h: number, on: Support, tags: readonly string[], note: string, r: Rest = {}) => o(id, name, w, h, 'machine', on, note, { tags: ['engine', ...tags], ...r });
engine('lever', 'Lever', 1, 1, 'floor', ['pulls'], 'Tie a ribbon to it, and the same ribbon to a gate. Then pull.', { frames: 2 });
engine('floor-plate', 'Floor plate', 2, 1, 'floor', ['pulls'], 'Pulls its ribbon while somebody, or something, stands on it.', { frames: 2, layer: 0, flips: false });
engine('dusk-eye', 'Dusk eye', 1, 1, 'wall', ['pulls'], 'Opens when it grows dark, and pulls its ribbon until morning.', { frames: 2, layer: 0, flips: false });
engine('hatch', 'Trapdoor', 2, 1, 'free', ['door', 'hatch'], 'A door in a floor. Hollows cannot work the ring.', { frames: 2 });
engine('lift-wheel', 'Rope lift', 2, 2, 'free', ['lift'], 'Hang it at the top of a shaft two wide. Its boards go up and down with you, as far as there is air below it.', { flips: false });
engine('ropeway', 'Ropeway post', 1, 4, 'floor', ['rope'], 'Raise two within sixty paces, and a rope runs between them. Take hold and let the hill do the work.', { flips: false });
mach('soul-lure', 'Night bell', 2, 3, 'floor', 'lure', -2, 0, 'While it turns, two more of the lost find your stall each night.', { light: [6, 'violet'] });

// ── The watch ───────────────────────────────────────────────────────────────
o('spike-row', 'Spike row', 2, 1, 'watch', 'floor', 'Whatever walks over it regrets it. You step between.', { tags: ['trap'] });
o('watch-lamp', 'Watch lamp', 1, 3, 'watch', 'floor', 'Silver light: the faceless burn in it.', { light: [13, 'cold'], reach: 9, tags: ['guard'] });
o('bell-bow', 'Bell bow', 2, 2, 'watch', 'floor', 'Looses a bolt at anything hostile it can see. Feed it arrows.', { slots: 1, reach: 14, tags: ['guard', 'turret'] });
o('alarm-bell', 'Alarm bell', 1, 2, 'watch', 'wall', 'Rings when something crosses into the light.', { layer: 0, reach: 30, tags: ['guard'], flips: false });
o('portcullis', 'Portcullis', 1, 3, 'watch', 'floor', 'The Tide forces every other door, given time. Not this one.', { frames: 2, tags: ['door', 'guard'] });
o('ward-stone', 'Ward stone', 1, 2, 'watch', 'floor', 'Nothing hostile rises from the ground within twelve paces.', { reach: 12, light: [5, 'violet'], tags: ['guard', 'ward'], flips: false });

// ── What grows ──────────────────────────────────────────────────────────────
type Drops = WildDef['drops'];
const wild = (id: string, name: string, w: number, h: number, on: Support, tool: WildDef['tool'], need: number, hp: number, drops: Drops, back: number | undefined, r: Rest = {}, note = '') =>
  o(id, name, w, h, 'wild', on, note, { wild: Object.freeze({ tool, need, hp, drops: Object.freeze(drops), ...(back ? { back } : {}), ...(id.startsWith('tree-') ? { tree: true } : {}) }), tags: [], ...r });
const WOOD = (least: number, most: number, more: Drops = []): Drops => [['wood', least, most, 1], ['sapling', 0, 2, 0.6], ...more];
wild('tree-oak', 'Oak', 1, 5, 'soil', 'axe', 0, 2.2, WOOD(6, 10, [['acorn', 0, 2, 0.5]]), 4);
wild('tree-birch', 'Birch', 1, 5, 'soil', 'axe', 0, 1.6, WOOD(5, 8, [['parchment-bark', 1, 2, 0.6]]), 4);
wild('tree-rust', 'Rust maple', 1, 5, 'soil', 'axe', 0, 2.2, WOOD(6, 10, [['resin', 1, 3, 0.8]]), 4);
wild('tree-pine', 'Pale pine', 1, 5, 'floor', 'axe', 0, 2.4, WOOD(7, 11, [['resin', 1, 2, 0.6]]), 4);
wild('tree-fen', 'Fen willow', 1, 4, 'soil', 'axe', 0, 2, WOOD(5, 8, [['cave-silk', 1, 2, 0.5]]), 4);
wild('tree-rib', 'Rib tree', 1, 5, 'soil', 'pick', 0, 2.2, [['bone', 5, 9, 1]], 5);
wild('tree-petal', 'Petal tree', 1, 5, 'soil', 'axe', 0, 2.2, WOOD(5, 8, [['orchard-apple', 1, 3, 1], ['petal', 2, 4, 1]]), 4);
wild('tree-glass', 'Glass tree', 1, 5, 'floor', 'pick', 1, 2.4, [['crystal-dust', 3, 6, 1], ['rough-amethyst', 0, 1, 0.3]], 5);
wild('tree-char', 'Char tree', 1, 5, 'floor', 'axe', 0, 1.8, [['wood', 3, 5, 1], ['coal', 2, 5, 1], ['emberdust', 1, 2, 0.6]], 4);
wild('tree-cap', 'Lantern cap', 1, 5, 'floor', 'axe', 1, 2.4, [['gloomcap', 3, 6, 1], ['glowmoss', 2, 4, 1]], 4, { light: [10, 'cold'] });
wild('bush-honeyberry', 'Honeyberry bush', 2, 1, 'soil', 'hand', 0, 0.3, [['honeyberry', 2, 4, 1], ['seed-honeyberry', 0, 1, 0.3]], 2);
wild('flax', 'Pale flax', 1, 1, 'soil', 'hand', 0, 0.2, [['flax', 1, 3, 1], ['seed-flax', 0, 1, 0.35]], 2);
wild('emberwheat-wild', 'Wild emberwheat', 1, 1, 'soil', 'hand', 0, 0.2, [['emberwheat', 1, 2, 1], ['seed-emberwheat', 1, 2, 0.8]], 2);
wild('roundroot-wild', 'Wild roundroot', 1, 1, 'soil', 'hand', 0, 0.2, [['roundroot', 1, 2, 1], ['seed-roundroot', 1, 2, 0.7]], 2);
wild('madder', 'Madder', 1, 1, 'soil', 'hand', 0, 0.2, [['madder-dye', 1, 2, 1]], 3);
wild('woad', 'Woad', 1, 1, 'soil', 'hand', 0, 0.2, [['woad-dye', 1, 2, 1]], 3);
wild('weld', 'Weld', 1, 1, 'soil', 'hand', 0, 0.2, [['weld-dye', 1, 2, 1]], 3);
wild('reeds', 'Reeds', 1, 2, 'floor', 'hand', 0, 0.2, [['reed', 2, 4, 1], ['cave-moss', 0, 1, 0.4]], 2);
wild('nightrose-wild', 'Nightrose', 1, 1, 'soil', 'hand', 0, 0.3, [['nightrose', 1, 1, 1], ['seed-nightrose', 0, 1, 0.4]], 4, { light: [4, 'violet'] });
wild('snowbell', 'Snowbell', 1, 1, 'floor', 'hand', 0, 0.2, [['snowbell', 1, 2, 1]], 3);
wild('sunsquash-wild', 'Wild sunsquash', 2, 1, 'soil', 'hand', 0, 0.3, [['sunsquash', 1, 1, 1], ['seed-sunsquash', 1, 2, 0.8]], 4);
wild('cindercorn-wild', 'Wild cindercorn', 1, 2, 'floor', 'hand', 0, 0.3, [['cindercorn', 1, 2, 1], ['seed-cindercorn', 1, 2, 0.8]], 3);
wild('bloodcap', 'Bloodcap', 1, 1, 'floor', 'hand', 0, 0.2, [['bloodcap', 1, 2, 1]], 3);
wild('palecap', 'Palecap', 1, 1, 'floor', 'hand', 0, 0.2, [['palecap', 1, 2, 1]], 2);
wild('firecap', 'Firecap', 1, 1, 'floor', 'hand', 0, 0.2, [['firecap', 1, 2, 1]], 3, { light: [5, 'warm'] });
wild('gloomcap', 'Gloomcap', 1, 1, 'floor', 'hand', 0, 0.2, [['gloomcap', 1, 2, 1]], 3, { light: [4, 'violet'] });
wild('glowmoss', 'Glowmoss', 1, 1, 'floor', 'hand', 0, 0.2, [['glowmoss', 1, 2, 1]], 2, { light: [7, 'green'] });
wild('cave-moss', 'Cave moss', 1, 1, 'floor', 'hand', 0, 0.2, [['cave-moss', 1, 2, 1]], 2);
wild('moonbean-wild', 'Wild moonbean', 1, 2, 'floor', 'hand', 0, 0.3, [['moonbean', 1, 3, 1], ['seed-moonbean', 1, 2, 0.8]], 3, { light: [5, 'cold'] });
wild('glowgourd-wild', 'Wild glowgourd', 2, 1, 'floor', 'hand', 0, 0.3, [['glowgourd', 1, 1, 1], ['seed-glowgourd', 1, 1, 0.8]], 4, { light: [8, 'green'] });
wild('fallen-log', 'Fallen log', 2, 1, 'floor', 'axe', 0, 0.8, [['wood', 3, 5, 1], ['palecap', 0, 2, 0.4]], 3);
wild('stone-heap', 'Stones', 2, 1, 'floor', 'pick', 0, 0.8, [['stone', 4, 7, 1]], 3);
wild('bone-heap', 'Bones', 2, 1, 'floor', 'hand', 0, 0.5, [['bone', 2, 5, 1]], 3);
wild('crystal-cluster', 'Crystals', 2, 2, 'floor', 'pick', 2, 1.4, [['crystal-dust', 2, 4, 1], ['gem', 1, 1, 0.5]], 5, { light: [7, 'violet'] });
wild('ember-vent', 'Ember vent', 2, 1, 'floor', 'pick', 3, 1.2, [['emberdust', 2, 4, 1], ['brimstone', 1, 2, 0.6]], 4, { light: [9, 'warm'], frames: 4, fps: 6 });
o('crop', 'Crop', 1, 1, 'wild', 'soil', 'Ripens in the light, sooner when watered.', { tags: ['crop'], flips: false });
wild('sprout', 'Sapling', 1, 1, 'soil', 'hand', 0, 0.2, [['sapling', 1, 1, 1]], undefined, {}, 'A tree, in a few days, if the land remembers how.');

// ── What people left ────────────────────────────────────────────────────────
const cache = (id: string, name: string, w: number, h: number, hp: number, r: Rest = {}) =>
  o(id, name, w, h, 'wild', 'floor', '', { tags: ['cache'], wild: Object.freeze({ tool: 'hand', need: 0, hp, drops: Object.freeze([]) }), ...r });
cache('urn', 'Urn', 1, 1, 0.15);
cache('cache-wood', 'Travelling chest', 2, 1, 0, { frames: 2 });
cache('cache-stone', 'Cistern coffer', 2, 1, 0, { frames: 2 });
cache('cache-bone', 'Reliquary', 2, 1, 0, { frames: 2 });
cache('cache-gold', 'King’s coffer', 2, 1, 0, { frames: 2, light: [5, 'warm'] });
cache('cache-quiet', 'Sealed coffer', 2, 1, 0, { frames: 2, light: [5, 'violet'] });
o('well-bell', 'Landing bell', 1, 3, 'wild', 'floor', 'Ring it, and the winch will know this landing.', { tags: ['bell'], frames: 2, light: [7, 'warm'], flips: false });
o('glyph-lamp', 'Marked lamp', 1, 2, 'wild', 'floor', 'There is a sign cut into its foot.', { frames: 8, tags: ['lore'], light: [9, 'warm'], flips: false });
o('glyph-mural', 'The wall that remembers', 4, 2, 'wild', 'wall', 'Four people, each with a lamp, one behind another.', { frames: 24, layer: 0, tags: ['lore'], flips: false });
o('lore-stone', 'Written stone', 1, 2, 'wild', 'floor', 'Somebody wanted this remembered.', { tags: ['lore'], light: [4, 'cold'], flips: false });
o('keeper-seal', "Keeper's seal", 3, 2, 'wild', 'floor', 'Something below this stone is still keeping its watch.', { tags: ['seal'], frames: 2, light: [8, 'violet'], flips: false });
o('road-door', 'The last milestone', 3, 4, 'wonder', 'floor', 'The way back to the East Road.', { tags: ['exit'], frames: 4, fps: 5, light: [9, 'warm'], flips: false });
o('camp-ring', 'Cold camp', 2, 1, 'wild', 'floor', 'Somebody slept here. Light it, and rest a while.', { tags: ['camp'], frames: 5, light: [0, 'warm'], flips: false });

export const OBJECTS: ReadonlyMap<string, Obj> = all;
export const objOf = (id: string): Obj => {
  const d = all.get(id);
  if (!d) throw new Error(`No object ${id}`);
  return d;
};
export const OBJECT_IDS: readonly string[] = Object.freeze([...all.keys()]);
