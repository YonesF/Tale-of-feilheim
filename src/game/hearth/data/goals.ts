/**
 * What there is to do (T-176, T-177). The main line is one thing at a time and always ends at the fire: it is what the
 * plaque on the glass and the spark show. Everything else is a thing to try, and waits in the Book until it is wanted.
 */
import type { Realm } from '../state.ts';
/** What a goal comes down to, for rules/next.ts to find the next thing the hands can do about it. */
export type Aim = readonly ['light' | 'feed' | 'sleep' | 'sell' | 'keepsake' | 'back' | 'well' | 'neighbour' | 'nameless'] | readonly ['set', string];
export interface Goal { readonly id: string; readonly title: string; readonly says: string; readonly done: (s: Realm) => boolean; readonly gives: ReadonlyArray<readonly [string, number]>; readonly part: string; /** What it looks like, in one picture. */ readonly icon: string; /** Only on the main line. */ readonly aim?: Aim; /** The Hearth a thing to try begins to make sense at. */ readonly from: number }
const has = (s: Realm, id: string) => s.done.includes(id);
const n = (s: Realm, k: string) => s.tally[k] ?? 0;
const folk = (s: Realm) => Object.values(s.folk).filter((f) => f.home).length;
const main = (part: string, id: string, icon: string, title: string, says: string, aim: Aim, done: Goal['done'], gives: Goal['gives'] = []): Goal => Object.freeze({ part, id, icon, title, says, done, gives, aim, from: 1 });
const t = (from: number, id: string, icon: string, title: string, says: string, done: Goal['done'], gives: Goal['gives'] = []): Goal => Object.freeze({ part: 'Things to try', id, icon, title, says, done, gives, from });
const level = (at: number) => (s: Realm) => s.hearth.level >= at;
export const GOALS: readonly Goal[] = Object.freeze([
  main('The fire', 'hearth', 'hearth', 'Light the fire', 'Put it down where you would like to live.', ['light'], (s) => has(s, 'hearth'), [['timber-axe', 1], ['timber-pick', 1]]),
  main('The fire', 'wood', 'wood', 'Feed it wood', 'Trees give wood.', ['feed'], (s) => s.hearth.level >= 2 || (s.hearth.given.wood ?? 0) >= 12, [['timber-torch', 6]]),
  main('The fire', 'level2', 'stone', 'Feed it stone', 'With all it wants inside it, it grows.', ['feed'], level(2), [['bread', 2]]),
  main('A home', 'bench', 'workbench', 'Build a workbench', 'Most things are made at one.', ['set', 'workbench'], (s) => n(s, 'made:workbench') > 0 || s.hearth.level >= 3),
  main('A home', 'room', 'cottage', 'Build a house', 'It goes up by itself. Or build your own, wall by wall: a floor, walls behind, a door, a light.', ['set', 'cottage'], (s) => has(s, 'room'), [['red-rug', 1]]),
  main('A home', 'sleep', 'timber-bed', 'Sleep until morning', 'Night is when they come. In a bed it is over in a breath.', ['sleep'], (s) => n(s, 'slept') > 0 || s.day > 2, [['seed-emberwheat', 6]]),
  main('A home', 'level3', 'copper-bar', 'Feed it copper and clay', 'Copper lies under the hills, green at its edges.', ['feed'], level(3), [['mending-draught', 2]]),
  main('Company', 'stall', 'market', 'Sell something', 'At night the lost come to the light. They buy what they half remember.', ['sell'], (s) => n(s, 'sold') > 0, [['shop-sign', 1]]),
  main('Company', 'keepsake', 'timber-chest', 'Find a keepsake', 'They lie in old chests, and in earth that glints. Each belonged to somebody.', ['keepsake'], (s) => has(s, 'keepsake'), [['keepsake-table', 1]]),
  main('Company', 'back', 'memory-splinter', 'Give one back', 'Keep it with you, and see who comes to the stand at night.', ['back'], (s) => n(s, 'given') > 0, [['memory-splinter', 2]]),
  main('Company', 'bell1', 'alarm-bell', 'Ring the bell in the Well', 'The Deep Well goes down six strata. Iron begins at the first.', ['well'], (s) => s.bells.length >= 1, [['delvers-draught', 2]]),
  main('Company', 'neighbour', 'timber-bed', 'A neighbour moves in', 'Whoever has two keepsakes back stays, if there is a bed for them.', ['neighbour'], (s) => folk(s) >= 1, [['heartglass', 1]]),
  main('Company', 'level4', 'iron-bar', 'Feed it iron and glass', 'Four lamps, one for each quarter.', ['feed'], level(4), [['flash-phial', 2]]),
  main('The light', 'level5', 'silver-bar', 'A Hearth of five', 'Two colours in one flame.', ['feed'], level(5), [['royal-velvet', 4]]),
  main('The light', 'level6', 'ember-bar', 'A Hearth of six', 'You will hear it breathe.', ['feed'], level(6), [['heartglass', 1]]),
  main('The light', 'level7', 'gilded-bar', 'A Hearth of seven', 'It throws shadows of people who are not there yet.', ['feed'], level(7), [['memory-splinter', 6]]),
  main('The light', 'level8', 'gatesteel-bar', 'A Hearth of eight', 'Nothing casts a shadow near it.', ['feed'], level(8), [['heartglass', 2]]),
  main('The light', 'nameless', 'nameless-mask', 'Meet the Nameless', 'It was the first to be forgotten.', ['nameless'], (s) => s.keepers.includes('nameless')),
  main('The light', 'whole', 'hearth', 'Give the land its name', 'Feed the fire one last time.', ['feed'], (s) => s.whole),

  t(2, 'meal', 'bread', 'Cook a meal', 'At a cookfire, out of what grows. A meal lasts you a good while.', (s) => ['bread', 'roast', 'skewer', 'berry-tart', 'root-stew', 'fish-supper'].some((k) => n(s, `made:${k}`) > 0), [['seed-roundroot', 4]]),
  t(2, 'sow', 'emberwheat', 'Sow a field', 'Till the earth with a hoe, then sow. Water helps.', (s) => n(s, 'sown') >= 4, [['compost', 1]]),
  t(3, 'offer', 'coal', 'Burn something', 'What the fire has tonight decides what the land gives tomorrow.', (s) => n(s, 'burned') > 0, [['seed-honeyberry', 3]]),
  t(3, 'animal', 'coop', 'Somebody for the coop', 'Build a coop, a manger, a basket or a kennel, and leave something they like in a chest near the fire.', (s) => s.herd.length > 0, [['honey', 3]]),
  t(3, 'way', 'waylight', 'Raise a waylight', 'A second light to remember by. Walk from one to the other in a breath.', (s) => has(s, 'waylight'), [['flash-phial', 2]]),
  t(3, 'tide', 'soul-shard', 'Hold against the Blank Tide', 'It comes every few nights. It puts out lamps, and whoever is slow.', (s) => s.tide.beaten >= 1, [['bell-bow', 1], ['iron-arrows', 30]]),
  t(3, 'note', 'folded-map', 'Answer a note', 'Once the stand is spoken of, the lost leave notes at the counter: what they want, and by when.', (s) => n(s, 'notes') > 0, [['honey', 4]]),
  t(3, 'feast', 'berry-tart', 'Keep a feast', 'On the fourth day of every season nobody works. The fire says what they ask for.', (s) => n(s, 'feasts') >= 1, [['string-lights', 3]]),
  t(3, 'fine', 'mirror', 'A fine room', 'Comfort counts one of each kind of thing. Fourteen makes a room fine.', (s) => has(s, 'fine'), [['harp', 1]]),
  t(4, 'vault', 'ribbon-spool', 'Understand a locked room', 'Some rooms below have no lock and no key, only something written by the door.', (s) => n(s, 'vaults') >= 1, [['lever', 1], ['ribbon-spool', 1]]),
  t(4, 'line', 'windwheel', 'Set something turning', 'A wheel, a brass line, a machine. It will work while you are away.', (s) => n(s, 'worked') >= 5, [['gear', 6]]),
  t(4, 'keeper', 'quarter-seal', 'Lay a keeper to rest', 'At the bottom of every stratum somebody is still doing their duty.', (s) => s.keepers.length >= 1, [['memory-splinter', 5]]),
  t(4, 'star', 'star-raw', 'Reach a fallen star', 'They come down every few nights. A telescope sees them early.', (s) => s.known.includes('star-raw'), [['gilded-bar', 4]]),
  t(4, 'four', 'chimney', 'Four neighbours', 'A place with four chimneys is a village.', (s) => folk(s) >= 4, [['string-lights', 6]]),
  t(5, 'sought', 'shop-sign', 'Be sought after', 'Fair prices, answered notes, and things given back. Word goes round.', (s) => s.stall.name >= 95, [['plinth', 1]]),
  t(5, 'before', 'blank-plan', 'The one before', 'Somebody kept the fire before you. Stand in the places they stood; there are twelve moments of it.', (s) => n(s, 'echoes') >= 12, [['memory-splinter', 8]]),
  t(6, 'bells', 'bellclapper', 'Ring all six bells', 'Down to the Quiet, where there is nothing left to forget.', (s) => s.bells.length >= 6, [['deep-mending-draught', 4]]),
  t(7, 'twelve', 'moon-lamp', 'Everybody home', 'All twelve, and somebody to wind the clocks.', (s) => folk(s) >= 12, [['moon-lamp', 4]]),
]);
export const MAIN: readonly Goal[] = Object.freeze(GOALS.filter((q) => q.aim));
export const TRY: readonly Goal[] = Object.freeze(GOALS.filter((q) => !q.aim));
/** So many kinds of thing held, and what somebody puts by for whoever has held them. */
export const MILES: ReadonlyArray<readonly [number, string, number]> = Object.freeze([
  [50, 'string-lights', 6], [100, 'memory-splinter', 4], [175, 'heartglass', 1], [250, 'patchwork-quilt', 1], [325, 'gilded-bar', 8], [400, 'heartglass', 2], [500, 'star-bar', 6], [600, 'gilded-chandelier', 2], [700, 'cabinet-of-days', 1],
] as const);
