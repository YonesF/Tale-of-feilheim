/**
 * What may happen on an ordinary day (T-176): small things that nobody asked for. One at a time, never during a Tide,
 * never twice the same within a few days. events.ts makes them happen.
 */
import { still } from './still.ts';
export type HappeningId = 'stag' | 'procession' | 'fogbell' | 'cart' | 'crows' | 'eclipse' | 'child' | 'letter' | 'lode' | 'delver' | 'challenger' | 'lodger' | 'moths' | 'singer';
export interface Happening {
  readonly id: HappeningId; readonly name: string; readonly icon: string;
  /** Said when it begins. */
  readonly says: string;
  readonly when: 'day' | 'dusk' | 'night' | 'dark' | 'any';
  readonly where: 'home' | 'land' | 'deep';
  /** Least Hearth, how likely, and how many days before it may come again. */
  readonly level: number; readonly weight: number; readonly rest: number;
  readonly weather?: string;
}
const h = (id: HappeningId, name: string, icon: string, when: Happening['when'], where: Happening['where'], level: number, weight: number, rest: number, says: string, weather?: string): Happening => ({ id, name, icon, says, when, where, level, weight, rest, ...(weather ? { weather } : {}) });
export const HAPPENINGS = still<Happening[]>([
  h('stag', 'The white elk', 'pale-hide', 'dark', 'land', 1, 3, 4, 'A white elk is standing a little way off, looking back at you.'),
  h('procession', 'The procession', 'soul-shard', 'night', 'land', 1, 2.5, 5, 'Lights are coming along the ground, one behind the other, at a walk.'),
  h('fogbell', 'The bell in the mist', 'alarm-bell', 'day', 'land', 1, 6, 3, 'Somebody is ringing a hand-bell in the mist.', 'mist'),
  h('cart', 'A broken wheel', 'handcart', 'day', 'land', 2, 2.6, 5, 'There is a cart on the road with one wheel off, and somebody sitting beside it.'),
  h('crows', 'A parliament of crows', 'crow-feather', 'day', 'land', 1, 2.6, 4, 'Crows have come down in a ring. They seem to be deciding something.'),
  h('eclipse', 'The false evening', 'nightrose', 'day', 'home', 2, 1.1, 12, 'The birds have stopped. It is getting dark, and it is not evening.'),
  h('child', 'Somebody small', 'guest-child', 'night', 'land', 1, 2.8, 3, 'Somebody small is standing out there, where the light ends.'),
  h('letter', 'A letter', 'folded-map', 'day', 'home', 1, 2, 4, 'A bird has dropped something, and is pretending that it did not.'),
  h('lode', 'Something shifts', 'copper-raw', 'any', 'deep', 1, 4, 1, 'The rock groans, and settles. Something glitters that did not before.'),
  h('delver', 'The delver’s halt', 'delvers-draught', 'any', 'deep', 1, 2.2, 3, 'You can smell tea. Down here.'),
  h('challenger', 'A salute', 'iron-sword', 'day', 'land', 3, 1.7, 5, 'Somebody in old armour has stopped in the road, and saluted.'),
  h('lodger', 'A bed for the night', 'timber-bed', 'dusk', 'home', 2, 2.4, 5, 'A traveller has stopped at the edge of the light, and does not like to come nearer without being asked.'),
  h('moths', 'Lights in the grass', 'firefly-jar', 'dark', 'land', 1, 2.6, 3, 'Small lights have gathered over one patch of ground, and will not leave it.'),
  h('singer', 'A voice by the fire', 'soul-shard', 'night', 'home', 3, 1.8, 5, 'One of the lost has sat down by the Hearth, and is singing. It has most of the words.'),
]);
export const HAPPEN = still({
  /** Seconds before the first, and between two, and how long one waits to be found. */
  first: 200, wait: [240, 420], lasts: 170,
  cart: [['plank', 6], ['rope', 1]] as ReadonlyArray<readonly [string, number]>,
  eclipse: 62, grows: 0.3,
  crows: ['silver-spoon', 'crest-brooch', 'button-tin', 'cut-amethyst', 'rough-sapphire', 'silver-raw', 'gear'],
});
export const LETTERS = still([
  'To whoever keeps the light now. I have put the good things under the ground, because they would only have been taken. There is a mark on your map. I am sorry about the handwriting.',
  'My dear. By the time you read this I shall have gone back for the box. If I have not come, go and fetch it. It is where we said. You will have forgotten where we said, so I have drawn it.',
  'RECEIVED, one chest, to be held until called for. Nobody has called for it. The office has closed, and the town, and I think the county. Kindly collect.',
  'I dug a hole today, and could not remember why, so I filled it in again. I had something with me when I went out. I have drawn where the hole is.',
]);
