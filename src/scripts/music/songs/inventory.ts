import { hold, type Song } from '../score.ts';

// A two-note pickup answers the falling fifth. Leave the last bar almost empty
// so the opening chord feels like a resolution when the phrase comes round.
const bed = (...chords: string[]) => chords.map((notes) => hold(notes, 8)).join(' ');
const home = 'D3 - A3 - F4? - A3? -  Bb2 - F3 - A3? - . .  F3 - C4 - A3? - C4? -  C3 - G3 - E4? - . .';

export const inventory: Song = {
  id: 'inventory',
  title: 'Where the Lantern Rests',
  bpm: 60, stepsPerBeat: 2, stepsPerBar: 8,
  gain: 0.44, lowpass: 2400, reverb: 0.56,
  sections: { dusk: 4, echo: 4, lift: 4, home: 4, rest: 4 },
  order: ['dusk', 'echo', 'lift', 'home', 'rest'],
  voices: [
    { inst: 'felt', vol: 0.16, pan: 0.09, parts: {
      dusk: '. E5 A4 - - . C5? D5?  F5 - E5? - D5 - - .  C5 - - A4? - . G4? -  E4 - - . . . G4? C5?',
      echo: 'E5 - A4 - - . C5 D5  A5 - - G5? F5 - D5? -  C5 - A4 - G4 - . .  G4+E5 - - - . . D5? C5?',
      lift: 'D5 - - . F5 A5 - -  G5 - - E5? - . C5? -  A4+F5 - - E5 D5 - C5? -  A4 - - - . . C5? D5?',
      home: 'E5 - A4 - - . G4? -  F4+D5 - - . A4? - . .  G4+C5 - - A4? - . G4? -  E4 - - - . . . .',
      rest: '. . F4? - A4 - - .  C5 - - . A4? - G4? -  E4+A4? - - - . . . .  . . . . . . . .',
    } },
    { inst: 'felt', vol: 0.115, pan: -0.19, parts: {
      dusk: home, echo: home, home,
      lift: 'G3 - D4 - A3? - D4? -  C3 - G3 - C4 - E4? -  F3 - C4 - F4? - C4? -  Bb2 - F3 - C4 - . .',
      rest: 'Bb2 - F3 - - . . .  F3 - C4 - - . . .  A2 - E3 - - . . .  A3? - - - . . . .',
    } },
    { inst: 'choir', vol: 0.048, pan: -0.06, parts: {
      dusk: bed('D4+A4', 'D4+F4', 'C4+A4', 'C4+G4'),
      echo: bed('F4+A4', 'D4+A4', 'F4+C5', 'E4+G4'),
      lift: bed('Bb3+F4', 'E4+G4', 'C4+A4', 'D4+F4'),
      home: bed('D4+A4', 'D4+F4', 'C4+A4', 'C4+G4'),
      rest: bed('D4+F4?', 'C4+F4?', 'C4+E4?', 'A3+E4?'),
    } },
    { inst: 'harp', vol: 0.048, pan: 0.36, parts: {
      echo: '. . . . E5? . . .  . . D5? . . . . .  . . . . . C5? . .  . . . . G5? . . .',
      lift: '. . D4? . . . . F5?  . . . . G4? . . .  . . C5? . . . . .  . . . . F4? . . .',
    } },
  ],
};
