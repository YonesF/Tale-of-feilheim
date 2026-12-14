/**
 * "Embers of Feilheim": Realm I's theme (T-089). An original slow waltz in A minor: a low whistle sings
 * over a harp's turning arpeggio and a cello that holds each chord's root, with a far bell every few
 * bars. Moonlit and cold, with a warm lift in the middle.
 *
 * `feilheimBelow` is the same tune heard from under the ground (the crypt, the Undercroft, the well):
 * slower, muffled, sparser, the whistle only for its second half.
 */
import { bars, chord, hold, midiOf, nameOf, type Song } from '../score.ts';

const BAR = 6;

const SONG = 'E5 - - - A4 B4  C5 - - - B4 A4  G4 - - - E4 G4  D5 - - - - -  E5 - - - A5 G5  F5 - - - E5 D5  D5 - C5 - B4 G#4  A4 - - - - -';
const LIFT = 'A4 - C5 - F5 -  G5 - - - F5 E5  E5 - - - D5 C5  B4 - - - - -  A4 - C5 - F5 -  G5 - - - A5 B5  C6 - B5 - G#5 -  A5 - - - - -';

const SONG_CHORDS = 'Am F C G Am F Dm/E Am';
const LIFT_CHORDS = 'F G Am E F G Am/E Am';
const REST_CHORDS = 'Am F Dm E';

const QUALITY: Record<string, [string, number]> = {
  Am: ['A3', 3],
  F: ['F3', 4],
  C: ['C3', 4],
  G: ['G3', 4],
  Dm: ['D3', 3],
  E: ['E3', 4],
};

/** The harp's turn over one bar: root, fifth, octave, tenth, octave, fifth. A split bar changes on the third beat. */
function arp(progression: string, sparse = false): string {
  return progression
    .split(' ')
    .map((bar) => {
      const [a = bar, b] = bar.split('/');
      const tones = (c: string) => {
        const [root, third] = QUALITY[c]!;
        return [0, 7, 12, 12 + third, 12, 7].map((i) => nameOf(midiOf(root) + i));
      };
      const t = tones(a);
      const steps = b ? [...t.slice(0, 4), ...tones(b).slice(0, 2)] : t;
      return (sparse ? steps.map((n, i) => (i % 2 ? '.' : n)) : steps).join(' ');
    })
    .join(' ');
}

/** The cello: each bar's root, held. */
function roots(progression: string): string {
  return progression
    .split(' ')
    .map((bar) => {
      const [a = bar, b] = bar.split('/');
      const low = (c: string) => nameOf(midiOf(QUALITY[c]![0]) - 12);
      return b ? `${hold(low(a), 4)} ${hold(low(b), 2)}` : hold(low(a), BAR);
    })
    .join(' ');
}

const TOLL = `${hold('E5', 24)} ${hold('A4', 24)}`;
const REST_TOLL = `${hold(chord('A4', [0]), 12)} ${hold('E5', 12)}`;

export const feilheim: Song = {
  id: 'feilheim',
  title: 'Embers of Feilheim',
  bpm: 84,
  stepsPerBeat: 2,
  stepsPerBar: BAR,
  swing: 0.04,
  gain: 0.34,
  reverb: 0.4,
  sections: { A: 8, A2: 8, B: 8, I: 4 },
  order: ['A', 'A2', 'B', 'I'],
  voices: [
    { inst: 'whistle', vol: 0.13, pan: 0.15, parts: { A: SONG, B: LIFT } },
    // The second time, a bowed voice an octave down carries it, and the whistle rests.
    { inst: 'fiddle', vol: 0.08, pan: -0.2, octave: -1, parts: { A2: SONG } },
    { inst: 'harp', vol: 0.085, pan: -0.25, parts: { A: arp(SONG_CHORDS), A2: arp(SONG_CHORDS), B: arp(LIFT_CHORDS), I: arp(REST_CHORDS) } },
    { inst: 'cello', vol: 0.1, parts: { A: roots(SONG_CHORDS), A2: roots(SONG_CHORDS), B: roots(LIFT_CHORDS), I: roots(REST_CHORDS) } },
    { inst: 'bell', vol: 0.03, pan: 0.4, parts: { A: TOLL, A2: TOLL, I: REST_TOLL } },
  ],
};

export const feilheimBelow: Song = {
  id: 'feilheim-below',
  title: 'Embers of Feilheim (from below)',
  bpm: 70,
  stepsPerBeat: 2,
  stepsPerBar: BAR,
  gain: 0.36,
  lowpass: 1500,
  reverb: 0.65,
  sections: { A: 8, B: 8, I: 4 },
  order: ['A', 'B', 'I'],
  voices: [
    { inst: 'whistle', vol: 0.09, pan: 0.2, octave: -1, parts: { B: LIFT } },
    { inst: 'harp', vol: 0.085, pan: -0.25, parts: { A: arp(SONG_CHORDS, true), B: arp(LIFT_CHORDS, true), I: arp(REST_CHORDS, true) } },
    { inst: 'cello', vol: 0.11, parts: { A: roots(SONG_CHORDS), B: roots(LIFT_CHORDS), I: roots(REST_CHORDS) } },
    { inst: 'drone', vol: 0.03, parts: { A: hold('A2+E3', 48), B: hold('A2+E3', 48), I: hold('A2', 24) } },
    { inst: 'bell', vol: 0.035, pan: 0.4, parts: { A: TOLL, I: bars('E4 - - - - -', 4) } },
  ],
};
