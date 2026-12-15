/**
 * "The Day That Would Not End": Realm III's theme (T-111). Original, in D with a raised fourth, at 72: a harp turns
 * the same slow wheel over and over, as a stopped clock would, while a bell counts hours that do not pass. The fiddle
 * asks to go on, the choir holds it back, and in the last part the wheel moves at last, a step down to B minor.
 */
import { hold, type Song } from '../score.ts';

const BAR = 8;

const CHOIR: Record<string, string> = {
  D: 'F#3+A3+D4',
  E: 'G#3+B3+E4',
  G: 'G3+B3+D4',
  A: 'A3+C#4+E4',
  Bm: 'F#3+B3+D4',
  'F#m': 'F#3+A3+C#4',
  Em: 'G3+B3+E4',
};
const LOW: Record<string, string> = { D: 'D2', E: 'E2', G: 'G2', A: 'A2', Bm: 'B2', 'F#m': 'F#2', Em: 'E2' };
/** The wheel: each chord as a turning figure of eight. */
const WHEEL: Record<string, string> = {
  D: 'D4 A4 F#5 A4 E5 A4 F#5 A4',
  E: 'E4 B4 G#5 B4 F#5 B4 G#5 B4',
  G: 'D4 B4 G5 B4 F#5 B4 D5 B4',
  A: 'E4 A4 C#5 A4 E5 A4 C#5 A4',
  Bm: 'D4 B4 F#5 B4 D5 B4 F#5 B4',
  'F#m': 'C#4 A4 F#5 A4 C#5 A4 E5 A4',
  Em: 'E4 B4 G5 B4 E5 B4 G5 B4',
};
const STILL = 'D E D E D E G A';
const ASK = 'G A F#m Bm G E A A';
const MOVE = 'Bm G D A Em Bm G A';

const wheel = (p: string) => p.split(' ').map((c) => WHEEL[c]!).join(' ');
const pad = (p: string) => p.split(' ').map((c) => hold(CHOIR[c]!, BAR)).join(' ');
const deep = (p: string) => p.split(' ').map((c) => hold(LOW[c]!, BAR)).join(' ');
/** One stroke to a bar, always the same note: the hour that stays. */
const HOUR = Array.from({ length: 8 }, (_, i) => `A5${i % 2 ? '?' : ''} . . . . . . .`).join(' ');

const FIRST = [
  '. . . . A4 - B4 -',
  'G#4 - - - - - . .',
  '. . . . F#4 - A4 -',
  'B4 - - - - - . .',
  '. . . . A4 - D5 -',
  'C#5 - - - B4 - G#4 -',
  'A4 - - - - - B4 -',
  'A4 - - - - - - -',
].join(' ');
const SONG = [
  'D5 - - - B4 - D5 -',
  'E5 - - - C#5 - - -',
  'A4 - - - C#5 - E5 -',
  'D5 - - - - - B4 -',
  'G5 - - - F#5 - D5 -',
  'E5 - - - G#5 - - -',
  'F#5 - E5 - - - C#5 -',
  'A4 - - - - - - -',
].join(' ');
const RELEASE = [
  'F#5 - - - D5 - B4 -',
  'B4 - - - D5 - G5 -',
  'F#5 - - - - - E5 -',
  'C#5 - - - E5 - - -',
  'G5 - - - E5 - B4 -',
  'D5 - - - F#5 - - -',
  'G4 - B4 - D5 - F#5 -',
  'E5 - - - - - . .',
].join(' ');

export const stjernheim: Song = {
  id: 'stjernheim',
  title: 'The Day That Would Not End',
  bpm: 72,
  stepsPerBeat: 2,
  stepsPerBar: BAR,
  gain: 0.38,
  lowpass: 7200,
  reverb: 0.6,
  sections: { A: 8, B: 8, C: 8 },
  order: ['A', 'B', 'A', 'C'],
  voices: [
    { inst: 'harp', vol: 0.075, pan: -0.2, parts: { A: wheel(STILL), B: wheel(ASK), C: wheel(MOVE) } },
    { inst: 'bell', vol: 0.028, pan: 0.35, parts: { A: HOUR, B: HOUR } },
    { inst: 'fiddle', vol: 0.06, pan: 0.1, parts: { B: SONG, C: RELEASE } },
    { inst: 'whistle', vol: 0.055, pan: 0.2, parts: { A: FIRST } },
    { inst: 'choir', vol: 0.06, parts: { A: pad(STILL), B: pad(ASK), C: pad(MOVE) } },
    { inst: 'cello', vol: 0.08, parts: { A: deep(STILL), B: deep(ASK), C: deep(MOVE) } },
  ],
};
