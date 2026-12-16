/**
 * The five horrors' songs (T-139). Each takes the tune its land hums (songs/far-road.ts) and runs at you with it. Voices
 * marked `heat` wait for the boss to rage. The voices hum; they have no words, and neither does the thing they follow.
 */
import { bed, play, roots, stretch, tune } from '../kit.ts';
import { bars, type Song } from '../score.ts';
import { DARK, MARCH, NAVE, ORCHARD, SHORE } from './far-road.ts';

// ── The Drowned Bride: her lullaby in a storm, twelve to the bar ─────────────────────────────
const surge = '0! 2 1 0 2 1 0! 2 1 3 2 1';
const B_IN = 'Dm Dm Bb Bb Gm Gm A A';
export const bride: Song = {
  id: 'bride',
  title: 'Wed to the Water',
  bpm: 124,
  stepsPerBeat: 3,
  stepsPerBar: 12,
  gain: 0.4,
  reverb: 0.34,
  sections: { I: 8, A: 8, B: 8 },
  order: ['I', 'A', 'B'],
  voices: [
    { inst: 'bite', vol: 0.1, pan: -0.14, parts: { I: play(B_IN, 'D2', surge), A: play(SHORE.chordsA, 'D2', surge), B: play(SHORE.chordsB, 'D2', surge) } },
    { inst: 'hum', vol: 0.2, pan: 0.08, octave: -1, parts: { A: stretch(SHORE.A, 2), B: stretch(SHORE.B, 2) } },
    { inst: 'viol', vol: 0.075, pan: 0.24, parts: { A: stretch(SHORE.A, 2), B: stretch(SHORE.B, 2) } },
    { inst: 'chant', vol: 0.085, pan: -0.2, parts: { I: play(B_IN, 'D3', '0+2! - - - - - 0+2 - - - - -', '0+2! - - 1+2 - - 0+2 - - . . .'), B: bed(SHORE.chordsB, 12, 'F3') } },
    { inst: 'cello', vol: 0.11, parts: { I: roots(B_IN, 12), A: roots(SHORE.chordsA, 12), B: roots(SHORE.chordsB, 12) } },
    { inst: 'taiko', vol: 0.2, parts: { I: bars('X . . o . x o . . X . x', 8), A: bars('X . . o . x o . x o . x', 8), B: bars('X . x o . x X . x o o x', 8) } },
    { inst: 'bell', vol: 0.045, pan: 0.38, parts: { I: play(B_IN, 'D4', '0! - - - - - - - - - - -', '. . . . . . . . . . . .'), B: play(SHORE.chordsB, 'D4', '0 - - - - - - - - - - -') } },
    { inst: 'fiddle', vol: 0.05, pan: 0.3, heat: 1, parts: { I: play(B_IN, 'D5', '3 2 1 2 1 0 3 2 1 2 1 0'), A: play(SHORE.chordsA, 'D5', '0 1 2 3 2 1 0 1 2 3 2 1'), B: play(SHORE.chordsB, 'D5', '3 2 1 2 1 0 3 2 1 2 1 0') } },
    { inst: 'horn', vol: 0.075, pan: -0.3, heat: 1, parts: { I: bed(B_IN, 12, 'D3'), A: bed(SHORE.chordsA, 12, 'D3'), B: bed(SHORE.chordsB, 12, 'D3') } },
  ],
};

// ── The Gallows King: the march, with the crowd stamping ─────────────────────────────────────
const stamp = '0! . 0 0 . 0 2 . 0! . 0 0 2 . 1 0';
const noose = tune('E2! . E2 E2 . E2 F2 . E2! . E2 E2 B2 . F2 E2 | E2! . E2 E2 . E2 F2 . G2! . F2 F2 E2 . F2 E2');
export const gallows: Song = {
  id: 'gallows',
  title: 'The Crowd Goes Quiet',
  bpm: 126,
  stepsPerBeat: 4,
  stepsPerBar: 16,
  gain: 0.4,
  reverb: 0.24,
  sections: { I: 8, A: 8, B: 8 },
  order: ['I', 'A', 'B'],
  voices: [
    { inst: 'bite', vol: 0.12, pan: -0.1, parts: { I: bars(noose, 4), A: play(MARCH.chordsA, 'E2', stamp), B: play(MARCH.chordsB, 'E2', stamp) } },
    { inst: 'horn', vol: 0.12, pan: 0.16, octave: -1, parts: { A: stretch(MARCH.A, 2) } },
    { inst: 'viol', vol: 0.1, pan: 0.24, parts: { B: stretch(MARCH.B, 2) } },
    { inst: 'chant', vol: 0.12, pan: -0.16, parts: { I: bars(tune('E3+B3! - - - . . . . E3+B3 - - - F3+C4 - - - | E3+B3! - - - - - - - . . . . . . . .'), 4), B: bed(MARCH.chordsB, 16, 'E3') } },
    { inst: 'taiko', vol: 0.21, parts: { I: bars('X . . x . . X . . x X . . . x x', 8), A: bars('X . . x . . o . X . . x . . o .', 8), B: bars('X . . x o . o . X . . x o . x x', 8) } },
    { inst: 'anvil', vol: 0.055, pan: 0.32, parts: { I: bars('. . . . X . . . . . . . X . . .', 8), A: bars('. . . . X . . . . . . . X . . .', 8), B: bars('. . . . X . . . . . . . X . x .', 8) } },
    { inst: 'cello', vol: 0.1, parts: { I: roots('Em Em F Em Em Em F Em', 16), A: roots(MARCH.chordsA, 16), B: roots(MARCH.chordsB, 16) } },
    { inst: 'fiddle', vol: 0.052, pan: -0.34, heat: 1, parts: { I: bars(play('Em F', 'E4', '0 2 1 2 0 2 1 2 0 2 1 2 3 2 1 2'), 4), A: play(MARCH.chordsA, 'E4', '0 2 1 2 0 2 1 2 0 2 1 2 3 2 1 2'), B: play(MARCH.chordsB, 'E4', '0 2 1 2 0 2 1 2 0 2 1 2 3 2 1 2') } },
    { inst: 'bell', vol: 0.05, pan: 0.4, heat: 1, parts: { I: bars(play('Em Em', 'E4', '0! - - - - - - - - - - - - - - -'), 4), A: play(MARCH.chordsA, 'E4', '0! - - - - - - - - - - - - - - -') } },
  ],
};

// ── The Choir of Glass: a toccata, every pipe at once ───────────────────────────────────────
const run = '0 1 2 1 3 2 1 2 0 1 2 1 4 3 2 1';
const N_IN = 'Gm Gm Eb Eb Cm Cm D D';
export const choir: Song = {
  id: 'choir',
  title: 'One Mouth, All Voices',
  bpm: 118,
  stepsPerBeat: 4,
  stepsPerBar: 16,
  gain: 0.36,
  reverb: 0.5,
  sections: { I: 8, A: 8, B: 8, F: 4 },
  order: ['I', 'A', 'B', 'F'],
  voices: [
    { inst: 'organ', vol: 0.075, pan: 0.14, parts: { I: play(N_IN, 'G3', run), A: play(NAVE.chordsA, 'G3', run), B: play(NAVE.chordsB, 'G3', '4 3 2 1 3 2 1 0 4 3 2 1 3 2 1 2'), F: play('Gm F#dim F C', 'G3', run) } },
    { inst: 'organ', vol: 0.085, parts: { I: roots(N_IN, 16, 'C2'), A: roots(NAVE.chordsA, 16, 'C2'), B: roots(NAVE.chordsB, 16, 'C2'), F: roots('G F# F E', 16, 'C2') } },
    { inst: 'hum', vol: 0.14, pan: -0.1, parts: { A: stretch(NAVE.A, 2) } },
    { inst: 'hum', vol: 0.17, pan: -0.1, octave: -1, parts: { B: stretch(NAVE.B, 2) } },
    { inst: 'viol', vol: 0.075, pan: 0.26, parts: { B: stretch(NAVE.B, 2) } },
    { inst: 'chant', vol: 0.11, pan: -0.2, parts: { I: play(N_IN, 'G2', '0+2! - - - 0+2 - - - 1+2! - - - - - - -', '0+2! - - - - - - - . . . . . . . .'), B: bed(NAVE.chordsB, 16, 'G3'), F: bed('Gm F#dim F C', 16, 'G3') } },
    { inst: 'taiko', vol: 0.19, parts: { I: bars('X . . . x . . . o . . x X . . .', 8), A: bars('X . . . x . . o . . o . x . . .', 8), B: bars('X . . x x . o . X . . x x . o x', 8), F: bars('X . . . X . . . X . X . X X X X', 4) } },
    { inst: 'bell', vol: 0.04, pan: 0.42, parts: { I: play(N_IN, 'G4', '0! - - - - - - - - - - - - - - -'), B: play(NAVE.chordsB, 'G4', '0 - - - - - - - 2 - - - - - - -') } },
    { inst: 'bite', vol: 0.085, pan: -0.24, heat: 1, parts: { I: play(N_IN, 'G2', '0! . 0 . 2 . 0 . 0! . 0 . 3 . 2 .'), A: play(NAVE.chordsA, 'G2', '0! . 0 . 2 . 0 . 0! . 0 . 3 . 2 .'), B: play(NAVE.chordsB, 'G2', '0! 0 2 0 3 0 2 0 0! 0 2 0 3 0 2 0'), F: play('Gm F#dim F C', 'F2', '0! 0 2 0 3 0 2 0 0! 0 2 0 3 0 2 0') } },
    { inst: 'horn', vol: 0.085, pan: 0.28, heat: 2, parts: { I: play(N_IN, 'G2', '0+2 - - - - - - - 0+1 - - - - - - -'), A: bed(NAVE.chordsA, 16, 'D3'), B: bed(NAVE.chordsB, 16, 'D3'), F: bed('Gm F#dim F C', 16, 'D3') } },
  ],
};

// ── The Marrow Queen: the waltz at a run, on too many legs ──────────────────────────────────
const M_IN = 'Bm Bm C C Bm Bm F# F#';
const scuttle = '0! 2 1 2 3 2';
export const marrow: Song = {
  id: 'marrow',
  title: 'She Feeds the Orchard',
  bpm: 172,
  stepsPerBeat: 2,
  stepsPerBar: 6,
  gain: 0.4,
  reverb: 0.28,
  sections: { I: 8, A: 8, B: 8, C: 8 },
  order: ['I', 'A', 'B', 'I', 'A', 'C', 'B'],
  voices: [
    { inst: 'bite', vol: 0.11, pan: -0.12, parts: { I: play(M_IN, 'B1', scuttle), A: play(ORCHARD.chordsA, 'B1', scuttle), B: play(ORCHARD.chordsB, 'B1', scuttle), C: play('Bm G Em F# Bm G C F#', 'B1', '0! . 0 . 0 .') } },
    { inst: 'fiddle', vol: 0.085, pan: 0.22, parts: { A: ORCHARD.A, B: ORCHARD.B } },
    { inst: 'box', vol: 0.075, pan: 0.36, parts: { I: play(M_IN, 'B4', '4 3 2 3 2 1'), B: play(ORCHARD.chordsB, 'B4', '0 1 2 3 2 1') } },
    { inst: 'hum', vol: 0.16, pan: -0.08, parts: { C: tune('F#4 - - - - - | G4 - - - B4 - | E5 - - - - - | C#5 - - - A#4 - | D5 - - - - - | B4 - - - G4 - | C5 - - - - E5 | C#5 - - - - -') } },
    { inst: 'chant', vol: 0.1, pan: -0.24, parts: { I: play(M_IN, 'B2', '0+2! - - - . .'), C: bed('Bm G Em F# Bm G C F#', 6, 'F#3') } },
    { inst: 'taiko', vol: 0.2, parts: { I: bars('X . x . x .', 8), A: bars('X . x . o x', 8), B: bars('X . x o x .', 8), C: bars('X . . . . . o . . . x x', 4) } },
    { inst: 'cello', vol: 0.1, parts: { I: roots(M_IN, 6), A: roots(ORCHARD.chordsA, 6), B: roots(ORCHARD.chordsB, 6), C: roots('Bm G Em F# Bm G C F#', 6) } },
    { inst: 'anvil', vol: 0.032, pan: 0.4, heat: 1, parts: { I: bars('. . X . X .', 8), A: bars('. . X . X .', 8), B: bars('. . X . X .', 8) } },
    { inst: 'horn', vol: 0.085, pan: -0.3, heat: 1, parts: { A: bed(ORCHARD.chordsA, 6, 'B2'), B: bed(ORCHARD.chordsB, 6, 'B2') } },
    { inst: 'fiddle', vol: 0.045, pan: -0.4, heat: 2, parts: { I: play(M_IN, 'B5', '0 1 0 1 0 1'), A: play(ORCHARD.chordsA, 'F#5', '2 1 0 2 1 0'), B: play(ORCHARD.chordsB, 'F#5', '2 1 0 2 1 0') } },
  ],
};

// ── The Devoured God: everything, slowly, and then everything ───────────────────────────────
const G_IN = 'Dm Dm Bbm Bbm Dm Eb Gm A';
const G_RISE = 'Bb C Dm Bbm Gm Eb A A';
const engine = '0! 0 2 0 3 0 2 0 0! 0 2 0 4 3 2 1';
export const god: Song = {
  id: 'god',
  title: 'It Ate the Sun',
  bpm: 92,
  stepsPerBeat: 4,
  stepsPerBar: 16,
  gain: 0.4,
  reverb: 0.4,
  sections: { I: 8, A: 8, B: 8 },
  order: ['I', 'A', 'B'],
  voices: [
    { inst: 'bite', vol: 0.11, pan: -0.14, parts: { I: play(G_IN, 'D2', engine), A: play(DARK.chords, 'D2', engine), B: play(G_RISE, 'D2', engine) } },
    { inst: 'horn', vol: 0.13, pan: 0.16, octave: -1, parts: { I: tune('D4! - - - - - - - - - - - F4 - E4 - | D4 - - - - - - - - - - - . . . . | Db4! - - - - - - - - - - - F4 - Eb4 - | Db4 - - - - - - - Bb3 - - - - - - - | D4! - - - - - - - A4 - - - - - - - | G4 - - - - - - - Bb4 - - - - - - - | Bb4 - - - A4 - - - G4 - - - D4 - - - | C#4! - - - - - - - E4 - - - - - - -') } },
    { inst: 'hum', vol: 0.17, pan: 0.05, parts: { A: stretch(DARK.A, 2) } },
    { inst: 'chant', vol: 0.13, pan: -0.18, parts: { I: play(G_IN, 'D3', '0+2! - - - . . . . 0+2 - - - 0+1 - - -'), A: bed(DARK.chords, 16, 'D3'), B: play(G_RISE, 'D3', '0+2! - - - - - - - 1+2 - - - - - - -') } },
    { inst: 'choir', vol: 0.09, pan: 0.2, parts: { B: bed(G_RISE, 16, 'A3') } },
    { inst: 'viol', vol: 0.1, pan: 0.26, parts: { B: tune('D5 - - - - - - - F5 - - - - - - - | G5 - - - - - E5 - C5 - - - - - - - | A5 - - - - - - - F5 - - - D5 - - - | Db5 - - - - - - - F5 - - - Bb5 - - - | Bb5 - - - A5 - - - G5 - - - D5 - - - | G5 - - - - - - - Eb5 - - - Bb4 - - - | C#5 - - - - - - - E5 - - - - - - - | A5 - - - - - - - - - - - . . . .') } },
    { inst: 'taiko', vol: 0.23, parts: { I: bars('X . . . . . x . o . . x X . x x', 8), A: bars('X . . x . . o . X . . x . . o x', 8), B: bars('X . x . o . x . X . x . o o X x', 8) } },
    { inst: 'cello', vol: 0.12, parts: { I: roots(G_IN, 16), A: roots(DARK.chords, 16), B: roots(G_RISE, 16) } },
    { inst: 'bell', vol: 0.05, pan: -0.4, parts: { I: play(G_IN, 'D4', '0! - - - - - - - - - - - - - - -'), B: play(G_RISE, 'D4', '0! - - - - - - - - - - - - - - -') } },
    { inst: 'organ', vol: 0.07, pan: 0.1, heat: 1, parts: { I: bed(G_IN, 16, 'D3'), A: bed(DARK.chords, 16, 'D3'), B: bed(G_RISE, 16, 'D4') } },
    { inst: 'anvil', vol: 0.05, pan: 0.36, heat: 1, parts: { I: bars('. . . . X . . . . . . . X . . .', 8), A: bars('. . . . X . . . . . . . X . . .', 8), B: bars('. . . . X . . . . . . . X . X .', 8) } },
    { inst: 'fiddle', vol: 0.055, pan: -0.32, heat: 2, parts: { I: play(G_IN, 'D5', '0 1 2 1 0 1 2 1 3 2 1 2 3 2 1 0'), A: play(DARK.chords, 'D5', '0 1 2 1 0 1 2 1 3 2 1 2 3 2 1 0'), B: play(G_RISE, 'D5', '0 1 2 1 0 1 2 1 3 2 1 2 3 2 1 0') } },
  ],
};
