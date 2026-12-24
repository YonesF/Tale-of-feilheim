/**
 * What one might do next (T-176): the thread through the first hours, one thing at a time, and the long aims after them.
 * Nothing waits on these but a small present; whoever wants to wander, wanders.
 */
import type { Realm } from '../state.ts';
export interface Goal { readonly id: string; readonly title: string; readonly says: string; readonly done: (s: Realm) => boolean; readonly gives: ReadonlyArray<readonly [string, number]>; readonly part: string }
const has = (s: Realm, id: string) => s.done.includes(id);
const n = (s: Realm, k: string) => s.tally[k] ?? 0;
const folk = (s: Realm) => Object.values(s.folk).filter((f) => f.home).length;
const g = (part: string, id: string, title: string, says: string, done: Goal['done'], gives: Goal['gives'] = []): Goal => Object.freeze({ part, id, title, says, done, gives });
export const GOALS: readonly Goal[] = Object.freeze([
  g('First light', 'hearth', 'Set down the Hearth', 'It is in your bag, and lit. Choose a place you would like to remember, and put it there.', (s) => has(s, 'hearth'), [['timber-torch', 6]]),
  g('First light', 'fell', 'Fell three trees', 'Hold the axe against the trunk.', (s) => n(s, 'felled') >= 3, [['seed-emberwheat', 6]]),
  g('First light', 'bench', 'Build a workbench', 'Open the crafting book and make one from wood; everything begins there.', (s) => n(s, 'made:workbench') > 0, [['rope', 4]]),
  g('First light', 'dig', 'Dig out twenty stones', 'Below the grass, with the pick.', (s) => n(s, 'made:furnace') > 0 || s.known.includes('stone') && n(s, 'dug') >= 20, [['coal', 6]]),
  g('First light', 'furnace', 'Build a furnace, and smelt copper', 'Copper lies close under the hills, green at its edges. It wants a stone pick.', (s) => n(s, 'made:copper-bar') > 0, [['mending-draught', 2]]),
  g('A house', 'level2', 'Raise the Hearth', 'Stand at it and see what it asks for. Every level pushes the Forgetting further off.', (s) => s.hearth.level >= 2, [['timber-door', 1], ['timber-lantern', 1]]),
  g('A house', 'room', 'Close a room', 'Walls behind, a floor, a door and a light. What stands in a room decides what it is, and what it does for you.', (s) => has(s, 'room'), [['red-rug', 1]]),
  g('A house', 'offer', 'Lay something in the fire', 'What you burn tonight decides what the land gives tomorrow.', (s) => n(s, 'burned') > 0, [['seed-honeyberry', 3]]),
  g('A house', 'meal', 'Cook a meal', 'A cookfire, and something from the field or the fen. Eat before you leave the light.', (s) => ['bread', 'roast', 'skewer', 'berry-tart', 'root-stew', 'fish-supper'].some((k) => n(s, `made:${k}`) > 0), [['seed-roundroot', 4]]),
  g('A house', 'sow', 'Sow a field', 'Till with a hoe, sow, and water it if there is no rain.', (s) => n(s, 'sown') >= 4, [['compost', 1]]),
  g('A house', 'animal', 'Somebody for the coop', 'Build a coop, a manger, a basket or a kennel, and leave something they like in a chest near the Hearth. Somebody will come in the night.', (s) => s.herd.length > 0, [['honey', 3]]),
  g('The night stall', 'stall', 'Sell something to the lost', 'A counter and a shelf. Put goods on it, name a price, and light the lamp at dusk.', (s) => n(s, 'sold') > 0, [['shop-sign', 1]]),
  g('The night stall', 'keepsake', 'Find a keepsake', 'They lie in old chests, and in dark earth that glints. Each belonged to somebody.', (s) => has(s, 'keepsake'), [['keepsake-table', 1]]),
  g('The night stall', 'back', 'Give one back', 'Lay it on a shelf, or carry it, and see who stops at the stall.', (s) => n(s, 'given') > 0, [['memory-splinter', 2]]),
  g('The night stall', 'note', 'Answer a note', 'Once the stall is spoken of, the lost leave notes at the counter. The board tells what they want, and by when.', (s) => n(s, 'notes') > 0, [['honey', 4]]),
  g('The night stall', 'way', 'Raise a waylight', 'A second light to remember by. Walk from one to the other in a breath.', (s) => has(s, 'waylight'), [['flash-phial', 2]]),
  g('The night stall', 'neighbour', 'A neighbour moves in', 'Whoever has two of their memories back will stay, if there is a room they like.', (s) => folk(s) >= 1, [['heartglass', 1]]),
  g('The Well', 'bell1', 'Ring the first bell', 'The Deep Well goes down six strata. Ring the bell at a landing and the winch will know it.', (s) => s.bells.length >= 1, [['delvers-draught', 2]]),
  g('The Well', 'tide', 'Hold against the Blank Tide', 'It comes every few nights. It puts out lamps, and whoever is slow.', (s) => s.tide.beaten >= 1, [['bell-bow', 1], ['iron-arrows', 30]]),
  g('The Well', 'vault', 'Understand a room', 'Some rooms below have no lock and no key, only something written by the door.', (s) => n(s, 'vaults') >= 1, [['lever', 1], ['ribbon-spool', 1]]),
  g('The Well', 'keeper', 'Lay a keeper to rest', 'At the bottom of every stratum somebody is still doing their duty.', (s) => s.keepers.length >= 1, [['memory-splinter', 5]]),
  g('The Well', 'line', 'Set something turning', 'A wheel, a brass line, a machine. It will work while you are away.', (s) => n(s, 'worked') >= 5, [['gear', 6]]),
  g('The Well', 'level5', 'A Hearth of five lamps', 'Two colours in one flame.', (s) => s.hearth.level >= 5, [['royal-velvet', 4]]),
  g('The Well', 'sought', 'Be sought after', 'Fair prices, answered notes, and things given back. Word goes round.', (s) => s.stall.name >= 95, [['plinth', 1]]),
  g('Remembering', 'feast', 'Keep a feast', 'On the fourth day of every season nobody works. The Hearth says what they ask for.', (s) => n(s, 'feasts') >= 1, [['string-lights', 3]]),
  g('Remembering', 'four', 'Four neighbours', 'A place with four chimneys is a village.', (s) => folk(s) >= 4, [['string-lights', 6]]),
  g('Remembering', 'fine', 'A fine room', 'Comfort counts one of each kind. Fourteen makes a room fine.', (s) => has(s, 'fine'), [['harp', 1]]),
  g('Remembering', 'star', 'Reach a fallen star', 'They come down every few nights. The telescope sees them early.', (s) => s.known.includes('star-raw'), [['gilded-bar', 4]]),
  g('Remembering', 'bells', 'Ring all six bells', 'Down to the Quiet, where there is nothing left to forget.', (s) => s.bells.length >= 6, [['deep-mending-draught', 4]]),
  g('Remembering', 'twelve', 'Everybody home', 'All twelve, and somebody to wind the clocks.', (s) => folk(s) >= 12, [['moon-lamp', 4]]),
  g('Remembering', 'before', 'The one before', 'Somebody kept the Hearth before you. Stand in the places they stood; there are twelve moments of it.', (s) => n(s, 'echoes') >= 12, [['memory-splinter', 8]]),
  g('Remembering', 'nameless', 'Meet the Nameless', 'It was the first to be forgotten.', (s) => s.keepers.includes('nameless'), []),
  g('Remembering', 'whole', 'Give the land its name', 'Raise the Hearth one last time.', (s) => s.whole, []),
]);
/** So many kinds of thing held, and what somebody puts by for whoever has held them. */
export const MILES: ReadonlyArray<readonly [number, string, number]> = Object.freeze([
  [50, 'string-lights', 6], [100, 'memory-splinter', 4], [175, 'heartglass', 1], [250, 'patchwork-quilt', 1], [325, 'gilded-bar', 8], [400, 'heartglass', 2], [500, 'star-bar', 6], [600, 'gilded-chandelier', 2], [700, 'cabinet-of-days', 1],
] as const);
