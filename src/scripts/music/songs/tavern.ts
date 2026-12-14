/**
 * 'The Last Lantern': the main menu's theme (T-089). An original tavern jig in D minor, in 6/8 at
 * 108 dotted quarters: a fiddle hook over lute, frame drum and a hurdy-gurdy drone, a brighter turn
 * in F for the whistle, then a dark four-bar stomp on the low strings before it comes round again.
 */
import { bars, chord, hold, type Song } from '../score.ts';

const BAR = 6;

// The hook. Bars 1 and 5 are the same, so it sticks; the last bar leads back in or on.
const HOOK = 'D5 - A4 D5 E5 F5  E5 - D5 C5 - A4  Bb4 - A4 G4 A4 Bb4  A4 - - A4 Bb4 C#5  D5 - A4 D5 E5 F5  G5 - F5 E5 - C5  Bb4 D5 G5 E5 - C#5';
const A1 = `${HOOK}  D5 - - . A4 C#5`;
const A2 = `${HOOK}  D5 - - D5 E5 -`;

// The turn to F: the same rhythm, answered higher.
const TURN = 'F5 - E5 F5 G5 A5  G5 - F5 E5 - C5  D5 - C5 Bb4 C5 D5  C5 - A4 F4 - A4  D5 - F5 Bb5 - A5  A5 - G5 F5 - C5  E5 F5 G5 F5 E5 C#5';
const B1 = `${TURN}  D5 - - . E5 -`;
const B2 = `${TURN}  D5 - - D5 - -`;
// A third under the turn, for the second fiddle.
const B2_LOW = 'D5 - C5 D5 E5 F5  E5 - D5 C5 - A4  Bb4 - A4 G4 A4 Bb4  A4 - F4 C4 - F4  Bb4 - D5 F5 - F5  F5 - E5 D5 - A4  C#5 D5 E5 D5 C#5 A4  A4 - - A4 - -';
// While the whistle has the turn, the fiddle holds the chord's top under it.
const B1_HOLD = `${hold('A4', 6)} ${hold('G4', 6)} ${hold('F4', 6)} ${hold('A4', 6)} ${hold('F4', 6)} ${hold('A4', 6)} ${hold('E4', 3)} ${hold('C#5', 3)} ${hold('D5', 6)}`;

// The stomp: the low strings alone.
const STOMP = 'D3 - D3 F3 - E3  D3 - D3 C3 - A2  Bb2 - Bb2 A2 - C#3  D3 - - A2 - -';

const MINOR = [0, 3, 7, 12];
const MAJOR = [0, 4, 7, 12];
const CHORDS: Record<string, [string, readonly number[]]> = {
  Dm: ['D3', MINOR],
  C: ['C3', MAJOR],
  Gm: ['G3', MINOR],
  A: ['A2', MAJOR],
  F: ['F3', MAJOR],
  Bb: ['Bb2', MAJOR],
};
const ROOT: Record<string, [string, string]> = {
  Dm: ['D2', 'A2'],
  C: ['C2', 'G2'],
  Gm: ['G2', 'D2'],
  A: ['A2', 'E2'],
  F: ['F2', 'C2'],
  Bb: ['Bb2', 'F2'],
};
const top = (c: string) => {
  const [root, iv] = CHORDS[c]!;
  return chord(root, [iv[iv.length - 1]! + iv[1]!]);
};
const full = (c: string) => chord(...CHORDS[c]!);

/** Lute: a strum on each beat, the top string between. `Gm/A` changes chord on the second beat. */
function lute(progression: string): string {
  return progression
    .split(' ')
    .map((bar) => {
      const [a = bar, b = a] = bar.split('/');
      return `${full(a)}! . ${top(a)}? ${full(b)} . ${top(b)}?`;
    })
    .join(' ');
}
/** Lute in the stomp: one hard chord on each beat. */
function chop(progression: string): string {
  return progression
    .split(' ')
    .map((bar) => {
      const [a = bar, b = a] = bar.split('/');
      return `${full(a)}! . . ${full(b)} . .`;
    })
    .join(' ');
}
/** Upright bass: root on the first beat, fifth (or the next chord) on the second. */
function bass(progression: string): string {
  return progression
    .split(' ')
    .map((bar) => {
      const [a = bar, b] = bar.split('/');
      return `${ROOT[a]![0]} . . ${b ? ROOT[b]![0] : ROOT[a]![1]} . .`;
    })
    .join(' ');
}

const HOOK_CHORDS = 'Dm C Gm A Dm C Gm/A Dm';
const TURN_CHORDS = 'F C Bb F Bb F A Dm';
const STOMP_CHORDS = 'Dm Dm Bb/A Dm';
const HOOK_LUTE = lute(HOOK_CHORDS);
const HOOK_BASS = bass(HOOK_CHORDS);
const TURN_LUTE = lute(TURN_CHORDS);
const TURN_BASS = bass(TURN_CHORDS);

// The frame drum: the jig pulse, lighter the first time through, with a roll into the turn and the stomp.
const PULSE = 'o . x X . x';
const LIGHT = bars('o . . x . .', 8);
const FULL = bars(PULSE, 8);
const ROLL = `${bars(PULSE, 7)} o x x X x x`;
const STOMP_DRUM = `${bars('o . o X . x', 3)} o x x X X X`;
const JINGLE = '. . x . . x';

export const tavern: Song = {
  id: 'tavern',
  title: 'The Last Lantern',
  bpm: 108,
  stepsPerBeat: 3,
  stepsPerBar: BAR,
  gain: 0.42,
  reverb: 0.22,
  sections: { A: 8, A2: 8, B: 8, B2: 8, C: 4 },
  order: ['A', 'A2', 'B', 'B2', 'C'],
  voices: [
    // The fiddle has the hook, holds under the whistle, then takes the turn itself.
    { inst: 'fiddle', vol: 0.15, pan: 0.15, parts: { A: A1, A2, B: B1_HOLD, B2 } },
    // A second fiddle a third under the turn, the second time.
    { inst: 'fiddle', vol: 0.09, pan: -0.35, parts: { B2: B2_LOW } },
    // The whistle doubles the hook an octave up, leads the turn, and shadows it after.
    { inst: 'whistle', vol: 0.07, pan: -0.2, octave: 1, parts: { A2 } },
    { inst: 'whistle', vol: 0.12, pan: -0.2, parts: { B: B1, B2: B2 } },
    { inst: 'lute', vol: 0.13, pan: -0.1, parts: { A: HOOK_LUTE, A2: HOOK_LUTE, B: TURN_LUTE, B2: TURN_LUTE, C: chop(STOMP_CHORDS) } },
    { inst: 'bass', vol: 0.2, parts: { A: HOOK_BASS, A2: HOOK_BASS, B: TURN_BASS, B2: TURN_BASS } },
    { inst: 'cello', vol: 0.16, pan: 0.1, parts: { C: STOMP } },
    { inst: 'drone', vol: 0.045, parts: { A: hold('D3+A3', 48), A2: hold('D3+A3', 48), B: hold('D3+A3', 48), B2: hold('D3+A3', 48), C: hold('D2+A2', 24) } },
    { inst: 'drum', vol: 0.24, parts: { A: LIGHT, A2: ROLL, B: FULL, B2: ROLL, C: STOMP_DRUM } },
    { inst: 'tambour', vol: 0.035, pan: 0.3, parts: { A2: bars(JINGLE, 8), B2: bars(JINGLE, 8), C: bars('x . x X . x', 4) } },
  ],
};
