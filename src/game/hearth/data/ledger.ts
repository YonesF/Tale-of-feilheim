/** The stall's good name (T-176): what it is worth, who leaves notes at the counter, what may be fetched and what a day's work costs. */
import { still } from './still.ts';

/** How far the stall is spoken of. Every step brings more guests with fuller purses, and one thing of its own. */
export interface Rank { readonly at: number; readonly name: string; readonly opens: string; readonly guests: number; readonly purse: number; readonly notes: number }
export const RANKS = still<Rank[]>([
  { at: 0, name: 'A light in the dark', opens: 'Nobody has heard of it yet.', guests: 0, purse: 1, notes: 0 },
  { at: 8, name: 'Whispered of', opens: 'Somebody leaves a note at the counter now and then, asking for a thing.', guests: 1, purse: 1.08, notes: 1 },
  { at: 34, name: 'Known by its lamp', opens: 'Two notes at a time. Whatever you have held can be fetched for you by morning.', guests: 2, purse: 1.18, notes: 2 },
  { at: 95, name: 'Sought after', opens: 'Collectors come. They pay half as much again for what is fine, rare or from before.', guests: 3, purse: 1.3, notes: 2 },
  { at: 210, name: 'Crossed the land for', opens: 'Three notes, and those who write them pay in things no glint can buy.', guests: 4, purse: 1.45, notes: 3 },
  { at: 420, name: 'The last lamp on the road', opens: 'Every seventh night the whole procession stops here.', guests: 5, purse: 1.65, notes: 3 },
]);
export const CREDIT = still({ bargain: 2, fair: 1, dear: 0, no: -1, note: 9, late: -4, given: 8, robbed: -14, overnight: 0.5 });
export const NOTES = still({
  /** Days a note waits, and what it pays over what the goods are worth. */
  days: [3, 5], pays: 1.75, perRank: 0.08,
  /** What a note is worth at a Hearth of one, and how it grows with the Hearth. */
  worth: 34, grow: 1.75,
  extra: 0.45,
  /** The most of one kind anybody asks for: a dozen loaves, but not a dozen beds. */
  most: { part: 12, raw: 10, food: 8, drink: 6, draught: 4, ammo: 40, tool: 2, weapon: 2, offhand: 2, armour: 2, object: 3 } as Readonly<Record<string, number>>,
});
/** What comes with the glints: by the stall's rank, from the plain to the rare. */
export const EXTRAS = still<ReadonlyArray<ReadonlyArray<readonly [string, number]>>>([
  [['seed-honeyberry', 4], ['rope', 4], ['resin', 3]],
  [['memory-splinter', 1], ['mending-draught', 2], ['seed-sunsquash', 3], ['honey', 5]],
  [['memory-splinter', 2], ['brass-line', 12], ['heartglass', 1], ['delvers-draught', 2]],
  [['memory-splinter', 3], ['royal-velvet', 2], ['crystal-dust', 6], ['rough-sapphire', 2]],
  [['heartglass', 1], ['star-raw', 2], ['cut-ruby', 2], ['ember-core', 1], ['memory-splinter', 5]],
  [['heartglass', 1], ['star-raw', 4], ['crimson-raw', 6], ['cut-emerald', 3], ['memory-splinter', 7]],
]);
export const FETCH = still({ price: 2.3, most: 60, rank: 2, lots: [1, 10] });
export const WAGE = still({ base: 20, each: 22, perLevel: 9, by: 2 });
export const COLLECT = still({ rank: 3, chance: 0.14, purse: 3.2, pays: 0.5 });
export const PROCESSION = still({ rank: 5, every: 7, guests: 1.7 });
/** Who left it, in their own hand. `%` is the thing. */
export const HANDS = still([
  'I had one once. I should like to see if I still know what it is for.', 'For my mother’s table. She will be along presently.', 'Do not ask. I will pay what it says.',
  'We are eleven on the road and there is one between us.', 'The last keeper had them. You are the new one?', 'It has to be yours. The others fall to pieces when one stops looking.',
  'I promised. I have forgotten whom, but I promised.', 'There is a wedding. I think it is mine.', 'For the child. It is older than I am, but still.',
  'I shall come at dusk, when nobody looks at one’s hands.', 'If you make them well, I will tell the others. If not, also.', 'Leave it by the lamp. I know the lamp.',
  'It is for a grave. It is for mine, but there is no hurry.', 'Somebody asked me for this and I said yes, and then it was very late.',
]);
