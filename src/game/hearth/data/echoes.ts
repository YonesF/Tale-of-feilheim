/** Whoever kept the Hearth before (T-176). Twelve moments, told in order, wherever one happens to come upon them. */
import { still } from './still.ts';
export const ECHO_AT = still<Record<string, { look: string; more: number; does: 'stand' | 'walk' | 'pair' }>>({
  cottage: { look: 'guest-lady', more: 0, does: 'walk' }, tower: { look: 'guest-lady', more: 0, does: 'stand' }, farm: { look: 'guest-lady', more: 1, does: 'pair' },
  barrow: { look: 'guest-lady', more: 0, does: 'stand' }, forge: { look: 'guest-lady', more: 1, does: 'pair' }, camp: { look: 'guest-lady', more: 2, does: 'pair' },
  wreck: { look: 'guest-lady', more: 0, does: 'walk' }, dig: { look: 'guest-lady', more: 0, does: 'walk' }, hall: { look: 'guest-lady', more: 2, does: 'walk' },
  pump: { look: 'guest-lady', more: 0, does: 'stand' }, shrine: { look: 'guest-lady', more: 0, does: 'stand' }, foundry: { look: 'guest-lady', more: 1, does: 'pair' },
  house: { look: 'guest-lady', more: 1, does: 'pair' }, nave: { look: 'guest-lady', more: 0, does: 'walk' },
});
export const ECHO_NAME = 'Sunniva, who kept the Hearth before you';
export const ECHOES = still([
  'She sets a lamp on a wall that is no longer there, and counts the houses. She gets to forty.',
  'She is showing a child how to bank a fire. “Small,” she says. “It only has to be small.”',
  'She paints a name on a door, then the next, then the next. At the last one she has to ask.',
  'Thirty houses. She walks past ten of them as if they were field.',
  'She is behind a counter, giving a man his own hat back. They both laugh, for different reasons.',
  'She rings a bell, and listens, and rings it again. She writes down “nobody”, and crosses it out.',
  'Eleven houses. She no longer counts aloud.',
  'She is going down. She ties a ribbon at every landing, so that she will know she was there.',
  'She holds a lamp up to a face and says that she is sorry, she ought to know this one.',
  'One house. She sits in it with the door open.',
  'She breaks the Hearth apart with her own hands and gives a piece to everybody who is left, with an ember in each. “Go in different directions,” she says.',
  'She is looking straight at you. “Oh, good,” she says. “One of them got there.”',
]);
