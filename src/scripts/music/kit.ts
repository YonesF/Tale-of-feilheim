/**
 * Small tools for writing songs from chords (T-139). A progression is one chord a bar (`'Dm Bb F C'`); patterns name a
 * chord's tones by number, so a part can never leave its harmony by a slip of the pen. Pure, like score.ts.
 */
import { hold, midiOf, nameOf } from './score.ts';

const QUALITY: Record<string, readonly number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  dim: [0, 3, 6],
  '5': [0, 7],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  add9: [0, 4, 7, 14],
  sus: [0, 5, 7],
};

interface Chord {
  /** The root's pitch class, 0–11 from C. */
  root: number;
  tones: readonly number[];
}

/** `Bbmaj7` → its root and the steps above it. Throws on a chord it does not know. */
export function chordOf(name: string): Chord {
  const m = /^([A-G][#b]?)(.*)$/.exec(name);
  const tones = m ? QUALITY[m[2]!] : undefined;
  if (!m || !tones) throw new Error(`music: "${name}" is not a chord`);
  return { root: midiOf(`${m[1]}4`) % 12, tones };
}

const list = (progression: string) => progression.trim().split(/[\s|]+/);
/** The lowest pitch of class `pc` at or above `base`. */
const above = (base: number, pc: number) => base + (((pc - base) % 12) + 12) % 12;

/** Takes the bar lines out of a written melody. */
export const tune = (text: string) => text.replaceAll('|', ' ').trim().split(/\s+/).join(' ');

/** Every token made `n` times as long: a lullaby's line laid over a fight at twice its speed. */
export const stretch = (part: string, n: number) =>
  part.split(' ').map((t) => [t, ...Array.from({ length: n - 1 }, () => (t === '.' ? '.' : '-'))].join(' ')).join(' ');

/**
 * One pattern a bar, its numbers read as the chord's tones upward from the root at or above `base` (0 the root, 1 the
 * third, 2 the fifth, 3 the octave…; `0+2` together). Several patterns take turns, bar by bar.
 */
export function play(progression: string, base: string, ...patterns: string[]): string {
  const low = midiOf(base);
  return list(progression).map((name, bar) => {
    const { root, tones } = chordOf(name);
    const r = above(low, root);
    const tone = (i: number) => nameOf(r + tones[i % tones.length]! + 12 * Math.floor(i / tones.length));
    return patterns[bar % patterns.length]!.trim().split(/\s+/).map((tok) => {
      if (!/^\d/.test(tok)) return tok;
      const accent = /[!?]$/.exec(tok)?.[0] ?? '';
      return tok.replace(/[!?]$/, '').split('+').map((n) => tone(Number(n))).join('+') + accent;
    }).join(' ');
  }).join(' ');
}

/** Each chord held for its bar, its tones folded into the octave above `base`, so neighbours hardly move. */
export function bed(progression: string, steps: number, base: string): string {
  const low = midiOf(base);
  return list(progression).map((name) => {
    const { root, tones } = chordOf(name);
    const notes = [...new Set(tones.map((i) => above(low, (root + i) % 12)))].sort((a, b) => a - b);
    return hold(notes.map(nameOf).join('+'), steps);
  }).join(' ');
}

/** Each chord's root held for its bar, at or above `base`. */
export function roots(progression: string, steps: number, base = 'A1'): string {
  return list(progression).map((name) => hold(nameOf(above(midiOf(base), chordOf(name).root)), steps)).join(' ');
}
