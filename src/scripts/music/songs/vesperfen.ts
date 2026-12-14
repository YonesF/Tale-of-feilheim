/**
 * "Bells Beneath the Flood": Realm II's theme (T-089). Original, in B minor at 64: drowned bells ring
 * a falling figure over a far choir and a deep cello, water drips in the dark, and a glassy whistle
 * sings over the second half while the low bells answer. Kept in B minor and G so it sits with
 * Vesperfen's own bell sounds (D, G and B) instead of against them.
 */
import { bars, hold, type Song } from '../score.ts';

const BAR = 8;

const BELLS = [
  'F#5 . . . D5 . B4 .',
  'D5 . . . . . G4 .',
  'A4 . . . F#4 . . .',
  'E5 . . . C#5 . . .',
  'F#5 . . . D5 . B4 .',
  'G5 . . . E5 . B4 .',
  'D5 . . . B4 . G4 .',
  'A#4 . . . C#5 . F#4 .',
].join(' ');

// The same bells over the song's chords, under the whistle, for its second time.
const BELLS_LOW = [
  'D5 . . . B4 . G4 .',
  'A4 . . . F#4 . D4 .',
  'G4 . . . E4 . B3 .',
  'D5 . . . B4 . F#4 .',
  'D5 . . . B4 . G4 .',
  'A4 . . . F#4 . D4 .',
  'B4 . . . G4 . E4 .',
  'C#5 . . . A#4 . F#4 .',
].join(' ');

const SONG = [
  'B4 - - - D5 - - -',
  'F#5 - - - E5 - D5 -',
  'E5 - - - - - G5 -',
  'F#5 - - - - - - -',
  'B4 - - - D5 - - -',
  'A5 - - - F#5 - D5 -',
  'E5 - - - G5 - E5 -',
  'A#4 - - - C#5 - - -',
].join(' ');

const CHOIR: Record<string, string> = {
  Bm: 'B3+D4+F#4',
  G: 'G3+B3+D4',
  D: 'A3+D4+F#4',
  A: 'A3+C#4+E4',
  Em: 'G3+B3+E4',
  'F#': 'F#3+A#3+C#4',
};
const LOW: Record<string, string> = { Bm: 'B2', G: 'G2', D: 'D2', A: 'A2', Em: 'E2', 'F#': 'F#2' };
const BELL_CHORDS = 'Bm G D A Bm Em G F#';
const SONG_CHORDS = 'G D Em Bm G D Em F#';

const pad = (p: string) => p.split(' ').map((c) => hold(CHOIR[c]!, BAR)).join(' ');
const deep = (p: string) => p.split(' ').map((c) => hold(LOW[c]!, BAR)).join(' ');
// The low bells answer the song: each bar's root, an octave under the choir.
const toll = (p: string) => p.split(' ').map((c) => `${LOW[c]!.replace('2', '3')} . . . . . . .`).join(' ');

const DRIPS = bars('. . . B6 . . . .  . . . . . F#6 . .  . D7 . . . . . .  . . . . . . A6 .', 2);

export const vesperfen: Song = {
  id: 'vesperfen',
  title: 'Bells Beneath the Flood',
  bpm: 64,
  stepsPerBeat: 2,
  stepsPerBar: BAR,
  gain: 0.4,
  lowpass: 5200,
  reverb: 0.7,
  sections: { A: 8, B: 8, B2: 8 },
  order: ['A', 'B', 'A', 'B2'],
  voices: [
    { inst: 'bell', vol: 0.05, pan: 0.25, parts: { A: BELLS } },
    { inst: 'bell', vol: 0.025, pan: 0.35, parts: { B2: BELLS_LOW } },
    { inst: 'whistle', vol: 0.1, pan: -0.15, parts: { B: SONG, B2: SONG } },
    { inst: 'choir', vol: 0.07, parts: { A: pad(BELL_CHORDS), B: pad(SONG_CHORDS), B2: pad(SONG_CHORDS) } },
    { inst: 'cello', vol: 0.09, parts: { A: deep(BELL_CHORDS), B: deep(SONG_CHORDS), B2: deep(SONG_CHORDS) } },
    { inst: 'bell', vol: 0.04, pan: -0.3, parts: { B: toll(SONG_CHORDS), B2: toll(SONG_CHORDS) } },
    { inst: 'drip', vol: 0.03, pan: -0.4, parts: { A: DRIPS, B: DRIPS } },
  ],
};
