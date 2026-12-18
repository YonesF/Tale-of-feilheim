import { hold, type Song } from '../score.ts';

// What plays while the house deals its cards in the Colosseum (T-154): a slow, sly waltz on a music box over a
// plucked bass. It is in D minor, goes to F for a moment as if a good card had turned up, and comes back.
// Six steps to the bar (three beats). The last bar of every section is left open, so a choice can be made in a breath.
const bed = (...chords: string[]) => chords.map((notes) => hold(notes, 6)).join(' ');
const D = 'D2 . A2? . F3? .';
const G = 'G2 . D3? . Bb2? .';
const A = 'A2 . E3? . C#3? .';
const Bb = 'Bb2 . F3? . D3? .';
const F = 'F2 . C3? . A2? .';
const C = 'C3 . G3? . E3? .';
const walk = [D, D, G, A, D, Bb, 'A2 . E3? . G3? .', 'D2 . A2? . D3? .'].join('  ');

export const cards: Song = {
  id: 'cards',
  title: 'The House Deals',
  bpm: 92, stepsPerBeat: 2, stepsPerBar: 6,
  gain: 0.4, lowpass: 3200, reverb: 0.42,
  sections: { deal: 8, raise: 8, turn: 8 },
  order: ['deal', 'raise', 'turn'],
  voices: [
    { inst: 'box', vol: 0.15, pan: 0.12, parts: {
      deal: 'D5 - F5 - A5 -  G5 - F5 E5 D5 -  Bb4 - D5 - G5 -  E5 - C#5 - A4 -  D5 - F5 - A5 -  Bb5 - A5 G5 F5 -  E5 - G5 F5 E5 C#5  D5 - - - . .',
      raise: 'A5 - - G5 F5 -  E5 - G5 - C6 -  A5 - F5 - D5 -  C#5 - E5 - A5 -  Bb5 - - A5 G5 -  F5 - A5 - C6 -  Bb5 - G5 - E5 C#5  D5 - - - . .',
      turn: 'D5 . . F5? . .  . . A4? . . .  G5 . . Bb4? . .  . . C#5? . E5? .  D5 . . F5? . .  Bb4 . . D5? . .  A4 . C#5? . E5? .  D5 - - - . .',
    } },
    { inst: 'bass', vol: 0.14, pan: -0.08, parts: {
      deal: walk,
      raise: [F, C, D, A, Bb, F, 'G2 . D3? . A2 .', 'D2 . A2? . D3? .'].join('  '),
      turn: walk,
    } },
    { inst: 'pad', vol: 0.05, pan: -0.2, parts: {
      deal: bed('D4+F4', 'D4+A4', 'D4+G4', 'C#4+E4', 'D4+F4', 'D4+F4', 'C#4+E4', 'D4+F4'),
      raise: bed('C4+F4', 'C4+E4', 'D4+F4', 'C#4+E4', 'D4+F4', 'C4+F4', 'D4+G4', 'D4+F4'),
      turn: bed('D4+F4?', 'D4+A4?', 'D4+G4?', 'C#4+E4?', 'D4+F4?', 'D4+F4?', 'C#4+E4?', 'D4+F4?'),
    } },
    { inst: 'glass', vol: 0.045, pan: 0.38, parts: {
      raise: '. . . . . .  . . . . E6? .  . . . . . .  . . . . . .  . . . . . .  . . . . F6? .  . . . . . .  . . D6? . . .',
      turn: '. . . . A5? .  . . D6? . . .  . . . . G5? .  . . . E6? . .  . . . . A5? .  . . F6? . . .  . . . . E6? .  . . D6? . . .',
    } },
  ],
};
