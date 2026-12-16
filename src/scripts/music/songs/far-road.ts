/**
 * The Far Road's five songs (T-139), one to a land. Original, slow and mostly empty, so there is room to be afraid in.
 * Each is built on one tune, hummed or bowed; the horror of that land sings the same tune in songs/horrors.ts, faster
 * and with everything behind it. The voices hum with closed lips. There are no words anywhere.
 */
import { bed, play, roots, stretch, tune } from '../kit.ts';
import { bars, type Song } from '../score.ts';

// ── The Sunken Shore ───────────────────────────────────────────────────────────────────
export const SHORE = {
  A: tune('A4 - - D5 - E5 | F5 - - E5 - D5 | C5 - - A4 - C5 | G4 - - - - . | A4 - - D5 - E5 | D5 - G5 - F5 D5 | E5 - - C#5 - - | A4 - - - - .'),
  B: tune('D5 - - F5 - D5 | E5 - - G5 - E5 | A5 - - - G5 F5 | C5 - - F5 - . | Bb5 - - A5 - G5 | F5 - - D5 - - | E5 - - - - C#5 | D5 - - - - .'),
  chordsA: 'Dm Bb F C Dm Gm A A',
  chordsB: 'Bb C Dm F Gm Dm A Dm',
};
const SHORE_REST = 'Gm Dm Bb F Gm A Dm Dm';
const rock = '0 2 3 4 3 2';

/** A wedding lullaby for someone who went out with the tide: a woman hums, a harp rocks, a bell goes under. */
export const shore: Song = {
  id: 'shore',
  title: 'Low Tide Lullaby',
  bpm: 44,
  stepsPerBeat: 3,
  stepsPerBar: 6,
  gain: 0.42,
  lowpass: 5200,
  reverb: 0.66,
  sections: { A: 8, B: 8, R: 8 },
  order: ['A', 'B', 'A', 'R'],
  voices: [
    { inst: 'hum', vol: 0.15, pan: 0.08, octave: -1, parts: { A: SHORE.A, B: SHORE.B } },
    { inst: 'harp', vol: 0.07, pan: -0.28, parts: { A: play(SHORE.chordsA, 'D3', rock), B: play(SHORE.chordsB, 'D3', rock), R: play(SHORE_REST, 'D3', '0 . 3 . 2 .') } },
    { inst: 'cello', vol: 0.085, parts: { A: roots(SHORE.chordsA, 6), B: roots(SHORE.chordsB, 6), R: roots(SHORE_REST, 6) } },
    { inst: 'choir', vol: 0.045, pan: -0.1, parts: { B: bed(SHORE.chordsB, 6, 'A3'), R: bed(SHORE_REST, 6, 'A3') } },
    { inst: 'bell', vol: 0.026, pan: 0.4, parts: { A: tune('D5 - - - - - | . . . . . . | A4? - - - - - | . . . . . . | D5 - - - - - | . . . . . . | A4 - - - - - | . . . . . .'), R: tune('D4 - - - - - | . . . A4? - - | D4 - - - - - | . . . . . . | D4 - - - - - | . . . C#5? - - | D4 - - - - - | . . . . . .') } },
    { inst: 'drip', vol: 0.018, pan: 0.55, parts: { R: tune('. . . D6 . . | . . . . . . | . A5? . . . . | . . . . C6 . | . . . . . . | . . E6? . . . | . . . . . D6 | . . . . . .') } },
  ],
};

// ── The Gallowmarch ────────────────────────────────────────────────────────────────────
export const MARCH = {
  A: tune('E4 - - B4 - - A4 G4 | F#4 - - - E4 - - . | F4 - - C5 - - A4 F4 | E4 - - - - - . . | G4 - - E5 - - D5 C5 | B4 - A4 - F#4 - D#4 - | E4 - - - G4 - F#4 - | E4 - - - - - . .'),
  B: tune('C5 - - - E5 - D5 C5 | B4 - - - G4 - - - | A4 - - - C5 - F5 - | E5 - - - - - D5 - | C5 - - B4 A4 - - - | B4 - - - D#5 - F#5 - | E5 - - - - - - - | B4 - - - . . . .'),
  chordsA: 'Em Em F Em C B Em Em',
  chordsB: 'Am Em F C Am B Em Em',
};
const MARCH_REST = 'Em F Em F Am Em B Em';

/** A slow step toward something everyone has come to watch. Men hum it because no one will sing it. */
export const gallowmarch: Song = {
  id: 'gallowmarch',
  title: 'Everyone Who Turned Back',
  bpm: 62,
  stepsPerBeat: 2,
  stepsPerBar: 8,
  gain: 0.45,
  lowpass: 4600,
  reverb: 0.5,
  sections: { A: 8, B: 8, R: 8 },
  order: ['A', 'B', 'R'],
  voices: [
    { inst: 'viol', vol: 0.11, pan: 0.16, parts: { A: MARCH.A, B: MARCH.B } },
    { inst: 'chant', vol: 0.085, pan: -0.1, parts: { B: bed(MARCH.chordsB, 8, 'E3'), R: play(MARCH_REST, 'E2', '0+2 - - - - - 1 -', '0+2 - - - - - . .') } },
    { inst: 'lute', vol: 0.055, pan: -0.34, parts: { A: play(MARCH.chordsA, 'E3', '0 . 2 . 3 . 2 .'), B: play(MARCH.chordsB, 'E3', '0 . 2 3 4 . 2 .'), R: play(MARCH_REST, 'E3', '0 . . . 2 . . .') } },
    { inst: 'cello', vol: 0.09, parts: { A: roots(MARCH.chordsA, 8), B: roots(MARCH.chordsB, 8), R: roots(MARCH_REST, 8) } },
    { inst: 'taiko', vol: 0.09, parts: { A: bars('o . . . . . x? .', 8), B: bars('o . . . o? . x? .', 8), R: bars('o . . . . . . .', 8) } },
    { inst: 'bell', vol: 0.02, pan: 0.42, parts: { R: tune('E4 - - - - - - - | . . . . . . . . | E4 - - - - - - - | . . . . . . . . | A4 - - - - - - - | . . . . . . . . | F#4 - - - - - - - | . . . . . . . .') } },
  ],
};

// ── The Glass Nave ─────────────────────────────────────────────────────────────────────
export const NAVE = {
  A: tune('D5 - - - Bb4 - C5 - | Bb4 - - - G4 - - - | F4 - Bb4 - D5 - F5 - | C5 - - - A4 - - - | Eb5 - - - D5 - C5 - | D5 - - - Bb4 - - - | A4 - - - D5 - C5 - | A4 - - - F#4 - - -'),
  B: tune('G5 - - - F5 - Eb5 - | F5 - - - C5 - - - | D5 - - - G5 - F5 - | D5 - - - F5 - - - | G5 - - - Bb5 - G5 - | Eb5 - - - C5 - Eb5 - | D5 - - - F#5 - - - | D5 - - - - - . .'),
  chordsA: 'Gm Eb Bb F Cm Gm D D',
  chordsB: 'Eb F Gm Bb Eb Cm D G',
};

/** A hymn still going round a church whose walls have left. The last chord is major, and it does not help. */
export const nave: Song = {
  id: 'nave',
  title: 'The Hymn Has Not Stopped',
  bpm: 56,
  stepsPerBeat: 2,
  stepsPerBar: 8,
  gain: 0.38,
  lowpass: 6400,
  reverb: 0.78,
  sections: { A: 8, B: 8, R: 4 },
  order: ['A', 'B', 'R'],
  voices: [
    { inst: 'hum', vol: 0.1, pan: 0.2, parts: { A: NAVE.A } },
    { inst: 'hum', vol: 0.12, pan: -0.2, octave: -1, parts: { B: NAVE.B } },
    { inst: 'organ', vol: 0.05, parts: { A: bed(NAVE.chordsA, 8, 'F3'), B: bed(NAVE.chordsB, 8, 'F3'), R: bed('Gm Eb Cm D', 8, 'F3') } },
    { inst: 'organ', vol: 0.055, parts: { A: roots(NAVE.chordsA, 8, 'C2'), B: roots(NAVE.chordsB, 8, 'C2'), R: roots('G G G G', 8, 'C2') } },
    { inst: 'glass', vol: 0.026, pan: 0.38, parts: { A: play(NAVE.chordsA, 'G5', '. . . . 2 - - -', '. . 1 - - - - -'), R: play('Gm Eb Cm D', 'G5', '1 - - - 2 - - -') } },
    { inst: 'choir', vol: 0.05, pan: -0.12, parts: { B: bed(NAVE.chordsB, 8, 'A3'), R: bed('Gm Eb Cm D', 8, 'A3') } },
    { inst: 'box', vol: 0.03, pan: -0.42, parts: { B: play(NAVE.chordsB, 'G4', '0 . 2 . 3 . 2 .') } },
  ],
};

// ── The Pale Orchard ───────────────────────────────────────────────────────────────────
export const ORCHARD = {
  A: tune('F#5 - D5 - B4 - | D5 - B4 - G4 - | A4 - D5 - F#5 - | E5 - - - C#5 - | D5 - F#5 - B5 - | G5 - - - E5 - | F#5 - - - E5 - | C#5 - - - A#4 -'),
  B: tune('B5 - - - A5 G5 | A5 - E5 - C#5 - | F#5 - - - E5 D5 | D5 - B4 - F#4 - | G4 - B4 - E5 - | G5 - - - E5 C5 | C#5 - - - A#4 - | B4 - - - - -'),
  chordsA: 'Bm G D A Bm Em F# F#',
  chordsB: 'G A D Bm Em C F# Bm',
};
const ORCHARD_REST = 'G D Em Bm C Bm F# F#';

/** A music box under a tree in flower, a waltz for two. One chord in it is wrong, and it comes round every time. */
export const orchard: Song = {
  id: 'orchard',
  title: 'What the Blossom Drinks',
  bpm: 80,
  stepsPerBeat: 2,
  stepsPerBar: 6,
  swing: 0.05,
  gain: 0.45,
  lowpass: 7000,
  reverb: 0.52,
  sections: { A: 8, A2: 8, B: 8, R: 8 },
  order: ['A', 'A2', 'B', 'R'],
  voices: [
    { inst: 'box', vol: 0.085, pan: 0.22, parts: { A: ORCHARD.A, B: ORCHARD.B } },
    { inst: 'hum', vol: 0.115, pan: -0.06, octave: -1, parts: { A2: ORCHARD.A } },
    { inst: 'hum', vol: 0.07, pan: -0.3, octave: -1, parts: { B: ORCHARD.B } },
    { inst: 'harp', vol: 0.06, pan: -0.26, parts: { A: play(ORCHARD.chordsA, 'B2', '0 . 2+4 . 2+4 .'), A2: play(ORCHARD.chordsA, 'B2', '0 2 3 4 3 2'), B: play(ORCHARD.chordsB, 'B2', '0 2 3 4 3 2'), R: play(ORCHARD_REST, 'B2', '0 . 2+4 . . .') } },
    { inst: 'cello', vol: 0.075, parts: { A2: roots(ORCHARD.chordsA, 6), B: roots(ORCHARD.chordsB, 6), R: roots(ORCHARD_REST, 6) } },
    { inst: 'viol', vol: 0.05, pan: 0.3, parts: { R: tune('B4 - - - D5 - | A4 - - - F#4 - | G4 - - - B4 - | F#4 - - - - - | G4 - - - C5 - | B4 - - - D5 - | C#5 - - - - - | A#4 - - - - .') } },
  ],
};

// ── The Last Dark ──────────────────────────────────────────────────────────────────────
export const DARK = {
  A: tune('A4 - - - - - F4 - | Db5 - - - - - Bb4 - | A4 - - - D5 - - - | Bb4 - - - G4 - Eb4 - | G4 - - - Bb4 - D5 - | Db5 - - - F5 - - - | E5 - - - - - C#5 - | A4 - - - - - . .'),
  chords: 'Dm Bbm Dm Eb Gm Bbm A A',
};
const DARK_REST = 'Dm Dm Bbm Bbm';

/** Almost nothing: a low crowd humming one note to keep each other company, and one voice that answers from the wrong side. */
export const dark: Song = {
  id: 'dark',
  title: 'Where the Sun Went',
  bpm: 46,
  stepsPerBeat: 2,
  stepsPerBar: 8,
  gain: 0.43,
  lowpass: 3200,
  reverb: 0.82,
  sections: { R: 4, A: 8 },
  order: ['R', 'A'],
  voices: [
    { inst: 'drone', vol: 0.06, parts: { R: stretch('D2+A2 D2+A2', 16), A: stretch('D2+A2 D2+A2 D2+A2 A1+E2', 16) } },
    { inst: 'chant', vol: 0.09, pan: -0.14, parts: { R: bed(DARK_REST, 8, 'F2'), A: bed(DARK.chords, 8, 'F2') } },
    { inst: 'hum', vol: 0.14, pan: 0.16, octave: -1, parts: { A: DARK.A } },
    { inst: 'glass', vol: 0.02, pan: 0.5, parts: { R: tune('. . . . A5 - - - | - - - - . . . . | . . . . Db6 - - - | - - - - . . . .'), A: play(DARK.chords, 'D5', '. . . . 2 - - -', '. . 1? - - - . .') } },
    { inst: 'bell', vol: 0.022, pan: -0.4, parts: { R: tune('D4 - - - - - - - | . . . . . . . . | D4? - - - - - - - | . . . . . . . .'), A: tune('D4? - - - - - - - | . . . . . . . . | D4? - - - - - - - | . . . . . . . . | G4? - - - - - - - | . . . . . . . . | A4? - - - - - - - | . . . . . . . .') } },
    { inst: 'taiko', vol: 0.07, parts: { R: tune('o . . . . . . . | . . . . . . . . | o? . . . . . . . | . . . . . . . .') } },
  ],
};
