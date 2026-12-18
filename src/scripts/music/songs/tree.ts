import { hold, type Song } from '../score.ts';

// What plays over the skill tree (T-156): a winner's fanfare. A trumpet calls on the notes of C major in the long-short
// rhythm of a herald, horns hold the chords under it, a low string walks root and fifth, and a drum marks the step.
// Sixteen steps to the bar. The last section is the fanfare remembered quietly, without the drum, so that a long look
// at the tree is not a parade; its last three notes call the trumpet back in.
const bed = (...chords: string[]) => chords.map((notes) => hold(notes, 16)).join(' ');
const walk = (...bars: [string, string][]) => bars.map(([root, fifth]) => `${root} - - - ${fifth} - - - ${root} - - - ${fifth} - - -`).join('  ');
const march = (n: number) => Array.from({ length: n }, () => 'X . . x x . X . . . x . X . x x').join('  ');

export const tree: Song = {
  id: 'tree',
  title: 'Laurels',
  bpm: 100, stepsPerBeat: 4, stepsPerBar: 16,
  gain: 0.32, reverb: 0.38,
  sections: { call: 4, answer: 4, crown: 4, rest: 4 },
  order: ['call', 'answer', 'crown', 'rest'],
  voices: [
    { inst: 'trumpet', vol: 0.15, pan: 0.1, parts: {
      call: 'G4 - - G4 G4 - C5 - - - E5 - G5 - - -  E5 - - E5 G5 - C6 - - - - - . . . .  A5 - - A5 G5 - F5 - E5 - D5 - E5 - F5 -  G5 - - - - - - - . . G4 - G4 - G4 -',
      answer: 'C5 - - C5 E5 - G5 - - - C6 - - - G5 -  A5 - - - F5 - A5 - C6 - - - A5 - - -  G5 - - G5 E5 - G5 - B5 - - - D6 - - -  C6 - - - - - - - - - - - . . . .',
      crown: 'F5 - A5 - C6 - - - A5 - F5 - A5 - - -  G5 - B5 - D6 - - - B5 - G5 - B5 - - -  E5 - G5 - C6 - - C6 C6 - D6 - E6 - - -  D6 - - - B5 - - - C6 - - - - - - -',
      rest: 'E5? - - - C5? - - - . . . . G4? - - -  A4? - - - F4? - - - . . . . . . . .  G4? - - - D5? - - - B4? - - - G4? - - -  C5? - - - - - - - . . G4 - G4 - G4 -',
    } },
    { inst: 'horn', vol: 0.085, pan: -0.22, parts: {
      call: bed('C4+E4', 'C4+G4', 'F4+A4', 'G4+B4'),
      answer: bed('C4+E4', 'F4+A4', 'G4+B4', 'C4+E4+G4'),
      crown: bed('F4+A4', 'G4+B4', 'C4+E4', 'G4+C5'),
      rest: bed('C4+E4?', 'F4+A4?', 'G4+B4?', 'C4+E4?'),
    } },
    { inst: 'cello', vol: 0.12, pan: -0.05, parts: {
      call: walk(['C3', 'G2'], ['C3', 'G2'], ['F2', 'C3'], ['G2', 'D3']),
      answer: walk(['C3', 'G2'], ['F2', 'C3'], ['G2', 'D3'], ['C3', 'G2']),
      crown: walk(['F2', 'C3'], ['G2', 'D3'], ['C3', 'G2'], ['G2', 'C3']),
      rest: 'C3 - - - - - - - G2? - - - - - - -  F2 - - - - - - - C3? - - - - - - -  G2 - - - - - - - D3? - - - - - - -  C3 - - - - - - - . . . . . . . .',
    } },
    { inst: 'drum', vol: 0.11, parts: { call: march(4), answer: march(4), crown: march(4) } },
  ],
};
