/**
 * "The Fire Is Still Lit": the pause menu (T-139). Everything stops, and for a while nobody is hunting anyone. Original:
 * a soft electric piano over a warm bed that drifts like old tape, a low voice humming to itself, no drum anywhere. In
 * the third part the first line of "Embers of Feilheim" comes back over kinder chords, the way a town is remembered.
 */
import { bed, play, roots, tune } from '../kit.ts';
import type { Song } from '../score.ts';

const A = 'Fmaj7 G Em7 Am7 Fmaj7 G Cadd9 Cadd9';
const B = 'Dm7 Em7 Fmaj7 G Dm7 Em7 Am7 G';
const HOME = 'Am7 Fmaj7 Cadd9 G Am7 Fmaj7 G Fmaj7';

const SMALL = tune('. . E5 - C5 - B4 - | D5 - - - B4 - G4 - | . . B4 - D5 - E5 - | C5 - - - - - . . | . . E5 - G5 - A5 - | G5 - - - D5 - B4 - | C5 - - - - - D5? E5? | G4 - - - - - . .');
const LOW = tune('A4 - - - C5 - D5 - | E5 - - - B4 - - - | C5 - - - A4 - C5 - | B4 - - - D5 - - - | F5 - - - E5 - D5 - | E5 - - - D5 - B4 - | C5 - - - - - A4 - | B4 - - - - - - .');
/** The town's own tune, slower than anyone there ever sang it. */
const EMBERS = tune('E5 - - - - - A4 B4 | C5 - - - - - B4 A4 | G4 - - - - - E4 G4 | D5 - - - - - - . | E5 - - - - - A5 G5 | F5 - - - - - E5 D5 | D5 - - - B4 - - - | A4 - - - - - - .');

const touch = '0 . 2 . 3 . 1? .';

export const pause: Song = {
  id: 'pause',
  title: 'The Fire Is Still Lit',
  bpm: 58,
  stepsPerBeat: 2,
  stepsPerBar: 8,
  gain: 0.44,
  lowpass: 3400,
  reverb: 0.6,
  sections: { A: 8, B: 8, C: 8 },
  order: ['A', 'B', 'C'],
  voices: [
    { inst: 'keys', vol: 0.14, pan: 0.1, parts: { A: SMALL } },
    { inst: 'keys', vol: 0.075, pan: -0.16, parts: { A: play(A, 'C3', touch), B: play(B, 'C3', touch), C: play(HOME, 'C3', '0 . 2 . 3 . . .') } },
    { inst: 'pad', vol: 0.13, parts: { A: bed(A, 8, 'E3'), B: bed(B, 8, 'E3'), C: bed(HOME, 8, 'E3') } },
    { inst: 'hum', vol: 0.12, pan: 0.04, octave: -1, parts: { B: LOW } },
    { inst: 'felt', vol: 0.12, pan: 0.14, parts: { C: EMBERS } },
    { inst: 'hum', vol: 0.075, pan: -0.12, octave: -1, parts: { C: EMBERS } },
    { inst: 'cello', vol: 0.05, parts: { B: roots(B, 8, 'C2'), C: roots(HOME, 8, 'C2') } },
    { inst: 'harp', vol: 0.028, pan: 0.4, parts: { B: play(B, 'C5', '. . . . . . 2? .', '. . . 3? . . . .'), C: play(HOME, 'C5', '. . . . 2? . . .') } },
  ],
};
