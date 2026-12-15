/** The Crow & Crown · E minor · two beats to the bar, three steps to the beat. */
import { bars, hold, type Song } from '../score.ts';

// An upward fifth, a winding descent and a little turn on the raised seventh.
// The last two notes of the loop are the pickup to the very first E.
const call = `
  E4! - B4 B4 A4 G4   E4 - - . G4 A4
  B4 - G4 A4 G4 F#4   E4 - - . B3 D4`;
const hook = `${call}
  E4! - B4 B4 A4 G4   C5 - B4 A4 - G4
  F#4 G4 A4 B4 - D#4  E4 - - . B3 D4`;
const answer = `
  E4 - G4 B4 - A4     G4 E4 D4 E4 - .
  D4 G4 B4 A4 - F#4   E4 - - B3 - D4
  E4 G4 B4 E5 - D5    C5 - B4 A4 G4 E4
  F#4 - A4 D#4 - F#4  E4 - - . D4 F#4`;

// The room joins in. A brighter lift in G before B major pulls back to E minor.
const reel = `
  G4! - D5 D5 B4 G4   A4 - D5 D5 C5 A4
  B4 G4 E4 G4 - B4    C5 - B4 A4 G4 E4
  G4 - D5 E5 D5 B4    A4 - F#4 G4 A4 B4
  C5 B4 A4 B4 A4 F#4  E4 - - . D4 F#4`;
const harmony = `
  B3 - B4 B4 G4 D4    F#4 - A4 A4 A4 F#4
  G4 E4 B3 E4 - G4    A4 - G4 E4 - C4
  D4 - B4 C5 B4 G4    F#4 - D4 B3 D4 G4
  A4 G4 E4 F#4 D#4 B3 B3 - - . . .`;
const turn = `
  E4 - - G4 - F#4     E4 - C4 B3 - .
  A3 - C4 E4 - D4     D#4 - - B3 - .
  E4 - G4 B4 - A4     G4 - E4 C4 - E4
  F#4 - - E4 - D#4    B3 - - . B3 D4`;
const echo = `
  . . . . . .         G5? - - E5? - .
  . . . . . .         B4? - - . . .
  . . . E5 - D5       C5 - B4 A4 - G4
  A4 - - F#4 - D#4    E4 - - . . .`;
const home = `${call}
  E4 - B4 E5 D5 B4    A4 - G4 E4 - C4
  B3 - - D#4 - F#4    E4 - - . B3 D4`;

const refrain = 'Em C G/D Em Em Am Am/B Em';
const dance = 'G D Em Am G D Am/B Em';
const cellar = 'Em C Am B Em C B B';
const ending = 'Em C G/D Em Em Am B Em';
// Bass root, alternating bass, then the three strings of the chord.
const strings: Record<string, string[]> = {
  Em: ['E2', 'B2', 'E3', 'B3', 'G4'],
  C:  ['C2', 'G2', 'C3', 'G3', 'E4'],
  G:  ['G2', 'D2', 'G3', 'B3', 'D4'],
  Am: ['A2', 'E2', 'A3', 'C4', 'E4'],
  D:  ['D2', 'A2', 'D3', 'A3', 'F#4'],
  B:  ['B1', 'F#2', 'B2', 'F#3', 'D#4'],
};

function accompany(changes: string, style: 'pick' | 'strum' | 'bass' | 'bow'): string {
  return changes.split(' ').map((bar, i) => {
    const [first, second] = bar.split('/');
    const [root, fifth, lo, mid, hi] = strings[first]!;
    const [next, , low, middle, top] = strings[second ?? first]!;
    const beat = second ? next : fifth;
    switch (style) {
      case 'bass': return i % 4 === 3 ? `${root} . . ${beat}? . .` : `${root}! . . ${beat} . ${beat}?`;
      case 'bow': return second ? `${lo} - - ${low} - -` : hold(lo!, 6);
      case 'pick': return `${lo} ${mid}? ${hi} ${low} ${top}? ${middle}`;
      case 'strum': return `${lo} . ${mid}+${hi}? ${low}+${middle}+${top} . ${middle}?`;
    }
  }).join(' ');
}

const steps = 'o . x X . x  o . . X x .';
const feet = `${bars(steps, 3)} o . x X . x  o x x X . .`;
const shake = bars('. . x . . x  . x . X . .', 4);
const low = bars('o . . x . .  o . . . . x', 4);
const pluck = accompany(refrain, 'pick');
const strum = accompany(refrain, 'strum');
const danceStrum = accompany(dance, 'strum');
const bass = accompany(refrain, 'bass');
const dancingBass = accompany(dance, 'bass');

export const tavern: Song = {
  id: 'tavern', title: 'The Crow & Crown',
  bpm: 96, stepsPerBeat: 3, stepsPerBar: 6,
  gain: .45, reverb: .18, lowpass: 6700,
  sections: { door: 8, hearth: 8, reply: 8, reel: 8, round: 8, cellar: 8, chorus: 8, home: 8 },
  order: ['door', 'hearth', 'reply', 'reel', 'round', 'cellar', 'chorus', 'home'],
  voices: [
    { inst: 'cittern', vol: .18, pan: -.07, parts: { door: hook, reply: answer, round: reel, chorus: hook, home } },
    { inst: 'viol', vol: .135, pan: .12, parts: { hearth: hook, round: reel, cellar: turn, chorus: hook } },
    { inst: 'whistle', vol: .077, pan: -.23, parts: { reply: echo, reel, chorus: echo } },
    { inst: 'viol', vol: .063, pan: -.36, parts: { reel: harmony, round: harmony } },
    { inst: 'cittern', vol: .091, pan: -.38, parts: {
      door: pluck, hearth: strum, reply: strum, reel: danceStrum, round: danceStrum,
      cellar: accompany(cellar, 'pick'), chorus: strum, home: accompany(ending, 'pick'),
    } },
    { inst: 'bass', vol: .21, parts: { hearth: bass, reply: bass, reel: dancingBass, round: dancingBass, chorus: bass } },
    { inst: 'cello', vol: .065, pan: .23, parts: {
      door: accompany(refrain, 'bow'), cellar: accompany(cellar, 'bow'), home: accompany(ending, 'bow'),
    } },
    { inst: 'drone', vol: .038, pan: .13, parts: { hearth: hold('E3+B3', 48), chorus: hold('E3+B3', 48) } },
    { inst: 'drum', vol: .245, parts: { door: low, hearth: feet, reply: feet, reel: low, round: feet, chorus: feet, home: low } },
    { inst: 'tambour', vol: .032, pan: .35, parts: { reply: shake, round: shake, chorus: shake } },
  ],
};
