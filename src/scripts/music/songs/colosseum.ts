/**
 * The Colosseum's two songs (T-146). Above: a games' march in D minor for drums, horns and a crowd that hums because it
 * has no tongues; voices join as the rings go down (`heat`). Below, in the Pit: the same tune with its spine out, in
 * seven, on glass, teeth and too many little feet. Nobody sings a word in either.
 */
import { bed, play, roots, stretch, tune } from '../kit.ts';
import { bars, type Song } from '../score.ts';

/** The tune of the house: up like a thumb, down like one. */
const CALL = tune('D4 - A4 - F4 - E4 - | D4 - - - C4 - D4 - | F4 - C5 - A4 - G4 - | F4 - - - E4 - - - | D4 - A4 - Bb4 - A4 - | G4 - - - F4 - G4 - | A4 - F4 - E4 - C#4 - | D4 - - - - - . .');
const ANSWER = tune('Bb4 - - - A4 - G4 - | A4 - - - F4 - - - | G4 - - - F4 - E4 - | F4 - - - D4 - - - | Bb4 - - - C5 - D5 - | C5 - - - A4 - - - | G4 - Bb4 - A4 - G4 - | A4 - - - - - - -');
const CHORDS = 'Dm Dm F F Dm Gm A Dm';
const CHORDS_B = 'Bb F C Dm Bb F Gm A';
const STAMP = '0! . 0 0 . 0 2 . 0! . 0 0 3 2 1 2';

export const games: Song = {
  id: 'colosseum',
  title: 'The House of Bones',
  bpm: 112,
  stepsPerBeat: 4,
  stepsPerBar: 16,
  gain: 0.38,
  reverb: 0.36,
  sections: { I: 8, A: 8, B: 8 },
  order: ['I', 'A', 'B', 'A'],
  voices: [
    { inst: 'taiko', vol: 0.21, parts: { I: bars('X . . . X . . . X . x . X . x x', 8), A: bars('X . . x . . o . X . . x o . o .', 8), B: bars('X . . . o . x . X . . . o . x x', 8) } },
    { inst: 'cello', vol: 0.12, parts: { I: roots(CHORDS, 16), A: roots(CHORDS, 16), B: roots(CHORDS_B, 16) } },
    { inst: 'chant', vol: 0.12, pan: -0.18, parts: { I: play(CHORDS, 'D3', '0+2! - - - . . . . 0+2! - - - . . . .', '0+2! - - - 1+2 - - - 0+2! - - - - - . .'), B: bed(CHORDS_B, 16, 'D3') } },
    { inst: 'horn', vol: 0.13, pan: 0.16, octave: -1, parts: { A: stretch(CALL, 2) } },
    { inst: 'hum', vol: 0.18, pan: 0.04, octave: -1, parts: { B: stretch(ANSWER, 2) } },
    { inst: 'viol', vol: 0.08, pan: 0.26, parts: { A: stretch(CALL, 2), B: stretch(ANSWER, 2) } },
    { inst: 'bite', vol: 0.1, pan: -0.12, heat: 1, parts: { I: play(CHORDS, 'D2', STAMP), A: play(CHORDS, 'D2', STAMP), B: play(CHORDS_B, 'D2', STAMP) } },
    { inst: 'anvil', vol: 0.045, pan: 0.36, heat: 2, parts: { I: bars('. . . . X . . . . . . . X . . .', 8), A: bars('. . . . X . . . . . . . X . x .', 8), B: bars('. . . . X . . . . . . . X . . .', 8) } },
    { inst: 'organ', vol: 0.065, pan: 0.1, heat: 3, parts: { I: bed(CHORDS, 16, 'D3'), A: bed(CHORDS, 16, 'D3'), B: bed(CHORDS_B, 16, 'D3') } },
    { inst: 'fiddle', vol: 0.05, pan: -0.34, heat: 3, parts: { A: play(CHORDS, 'D5', '0 1 2 1 0 1 2 1 3 2 1 2 3 2 1 0'), B: play(CHORDS_B, 'D5', '0 1 2 1 0 1 2 1 3 2 1 2 3 2 1 0') } },
  ],
};

// Seven to the bar: it never puts all its feet down at once.
const P_CHORDS = 'Dm Eb Dm Eb Gm Eb A Dm';
const P_LOW = 'Dm Dm Eb Dm Bbm Gm A A';
const SCUTTLE = '0! 1 0 1 2 1 0 0! 1 0 3 2 1 0';
/** The tune of the house, what is left of it. */
const REMAINS = tune('D4 - - A4 - - - Ab4 - - - F4 - - | Eb4 - - - - - - D4 - - - . . . | D4 - - A4 - - - Bb4 - - - Ab4 - - | G4 - - - - - - . . . . . . . | G4 - - D5 - - - C#5 - - - Bb4 - - | Eb5 - - - - - - D5 - - - . . . | C#5 - - - Bb4 - - A4 - - - E4 - - | D4 - - - - - - . . . . . . .');

export const pit: Song = {
  id: 'vermin',
  title: 'What the Sand Was Hiding',
  bpm: 138,
  stepsPerBeat: 2,
  stepsPerBar: 14,
  gain: 0.4,
  reverb: 0.3,
  sections: { I: 8, A: 8, B: 8 },
  order: ['I', 'A', 'B'],
  voices: [
    { inst: 'bite', vol: 0.12, pan: -0.1, parts: { I: play(P_LOW, 'D2', SCUTTLE), A: play(P_CHORDS, 'D2', SCUTTLE), B: play(P_LOW, 'D2', SCUTTLE) } },
    { inst: 'taiko', vol: 0.21, parts: { I: bars('X . x . X . . X . x . X x .', 8), A: bars('X . x . o . x X . x . o x x', 8), B: bars('X . . x X . . X . . x X x x', 8) } },
    { inst: 'glass', vol: 0.06, pan: 0.36, parts: { I: play(P_LOW, 'D5', '0 . . 1 . . . 2 . . . 1 . .'), A: play(P_CHORDS, 'D5', '3 . 2 . 1 . . 3 . 2 . 1 . 0') } },
    { inst: 'hum', vol: 0.17, pan: -0.06, octave: -1, parts: { A: REMAINS, B: REMAINS } },
    { inst: 'viol', vol: 0.09, pan: 0.24, parts: { A: REMAINS } },
    { inst: 'chant', vol: 0.12, pan: -0.22, parts: { I: play(P_LOW, 'D3', '0+2! - - - . . . 0+2 - - - . . .', '1+2! - - - - - - . . . . . . .'), B: bed(P_LOW, 14, 'D3') } },
    { inst: 'cello', vol: 0.12, parts: { I: roots(P_LOW, 14), A: roots(P_CHORDS, 14), B: roots(P_LOW, 14) } },
    { inst: 'fiddle', vol: 0.05, pan: -0.36, heat: 1, parts: { I: play(P_LOW, 'D5', '0 1 0 1 0 1 0 2 1 2 1 2 1 0'), A: play(P_CHORDS, 'D5', '0 1 0 1 0 1 0 2 1 2 1 2 1 0'), B: play(P_LOW, 'D5', '3 2 3 2 3 2 1 3 2 3 2 3 2 1') } },
    { inst: 'horn', vol: 0.09, pan: 0.28, heat: 2, parts: { A: bed(P_CHORDS, 14, 'D3'), B: bed(P_LOW, 14, 'D3') } },
    { inst: 'anvil', vol: 0.045, pan: 0.4, heat: 2, parts: { I: bars('. . X . . . X . . X . . X .', 8), A: bars('. . X . . . X . . X . . X .', 8), B: bars('. . X . X . X . . X . X X .', 8) } },
  ],
};
