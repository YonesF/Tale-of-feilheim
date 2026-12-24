/** Rooms that want to be understood before they open (T-176): what is written at the door of each. */
import { still } from './still.ts';
export type VaultHow = 'order' | 'lights' | 'song' | 'weigh' | 'moon';
export const VAULTS = still<Record<VaultHow, { name: string; clue: string; again: string }>>({
  order: { name: 'The wall remembers', clue: 'Four of us carried the light in, one after another. The wall remembers who came first.', again: 'All four go out, politely. That was not how it went.' },
  lights: { name: 'Good neighbours', clue: 'None of us ever woke alone. Whoever was called, called next door.', again: '' },
  song: { name: 'Listen first', clue: 'Touch this stone and we will show you. Then show us.', again: 'They go out. Touch the stone, and they will begin again.' },
  weigh: { name: 'Three to a gate', clue: 'It took three of us to hold this open. We never asked what for. Two may be crates.', again: '' },
  moon: { name: 'The shy gate', clue: 'It opens for whoever the sun has stopped looking at.', again: '' },
});
/** Every order four lamps can have been lit in: the number of the picture on the wall. */
export const ORDERS: readonly string[] = Object.freeze([0, 1, 2, 3].flatMap((a) => [0, 1, 2, 3].flatMap((b) => [0, 1, 2, 3].flatMap((c) => [0, 1, 2, 3].flatMap((d) => (new Set([a, b, c, d]).size === 4 ? [`${a}${b}${c}${d}`] : []))))));
export const GLYPHS = still(['the sun', 'the moon', 'the star', 'the tree']);
/** What a room gives for having been understood, besides what lies in it. */
export const VAULT_GIVES = still({ splinters: 2, credit: 0, step: 0.62 });
