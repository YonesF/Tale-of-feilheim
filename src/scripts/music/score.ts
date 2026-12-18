/**
 * The written side of the music (T-089, D-066): songs as step grids, and the rule that picks a song for a
 * place. Pure: no WebAudio here, so the tests can read every song.
 *
 * A voice's part is one string per section, one token per step, split by spaces:
 *   `.`  rest            `-`  hold the last note one more step
 *   `D5` a note          `F#4`, `Bb3` sharps and flats     `D3+A3` notes struck together
 *   `o` `x` `X` hits for the drums (low, light, accent)
 *   a `!` after a token plays it louder, a `?` softer.
 */

/** The Far Road's lands (T-139), and the horrors who wait in them: a song each. */
export type LandTrack = 'shore' | 'gallowmarch' | 'nave' | 'orchard' | 'dark';
export type HorrorTrack = 'bride' | 'gallows' | 'choir' | 'marrow' | 'god';
export type TrackId = 'inventory' | 'pause' | 'cards' | 'tree' | 'tavern' | 'feilheim' | 'feilheim-below' | 'vesperfen' | 'stjernheim' | 'colosseum' | 'vermin' | LandTrack | HorrorTrack;

export type Instrument =
  | 'cittern'
  | 'viol'
  | 'felt'
  | 'lute'
  | 'harp'
  | 'fiddle'
  | 'whistle'
  | 'drone'
  | 'bass'
  | 'cello'
  | 'choir'
  | 'bell'
  | 'drip'
  | 'drum'
  | 'tambour'
  // T-139: two voices that hum with closed lips (never a word), and what the Far Road and the pause menu play on.
  | 'hum'
  | 'chant'
  | 'organ'
  | 'horn'
  // T-156: the skill tree's fanfare.
  | 'trumpet'
  | 'bite'
  | 'glass'
  | 'box'
  | 'pad'
  | 'keys'
  | 'taiko'
  | 'anvil';

export interface Voice {
  inst: Instrument;
  /** Level of one note at normal strength, before the song's gain. */
  vol: number;
  /** -1 (left) to 1 (right). */
  pan?: number;
  /** Octaves to move every note by. */
  octave?: number;
  /** Silent until the fight is this hot: a boss's rages bring in the voices that wait (T-139). */
  heat?: number;
  /** Section name → tokens. A section the voice leaves out is silent for it. */
  parts: Record<string, string>;
}

export interface Song {
  id: TrackId;
  title: string;
  bpm: number;
  /** Steps in one beat: 3 for a jig's 6/8 (the beat is a dotted quarter), 2 for eighths. */
  stepsPerBeat: number;
  stepsPerBar: number;
  /** 0–0.3: how late every second step of a pair comes (only with an even stepsPerBeat). */
  swing?: number;
  /** The whole song's level on the music bus. Kept low: the music sits under the game. */
  gain: number;
  /** A low-pass over the whole song in Hz (the far-off, underground sound). */
  lowpass?: number;
  /** How much of the song goes to the reverb, 0–1. */
  reverb: number;
  /** Section name → bars. */
  sections: Record<string, number>;
  /** The sections in the order they loop. */
  order: readonly string[];
  voices: readonly Voice[];
}

export interface NoteEvent {
  /** Step from the top of the loop. */
  step: number;
  /** Steps it sounds for (a held note counts its holds). */
  len: number;
  voice: number;
  /** MIDI notes, or empty for a drum hit. */
  notes: number[];
  hit: 'o' | 'x' | 'X' | null;
  vel: number;
}

export interface Compiled {
  song: Song;
  events: NoteEvent[];
  loopSteps: number;
  stepSeconds: number;
}

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** `F#4` → 66. Throws on anything else. */
export function midiOf(name: string): number {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) throw new Error(`music: "${name}" is not a note`);
  return (Number(m[3]) + 1) * 12 + LETTER[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function hzOf(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** The steps of one part, checked against the section's length. */
export function tokens(part: string, expect: number, where: string): string[] {
  const list = part.trim().split(/\s+/).filter(Boolean);
  if (list.length !== expect) throw new Error(`music: ${where} has ${list.length} steps, not ${expect}`);
  return list;
}

/** The song as one list of notes over its loop. Throws on a bad token or a part of the wrong length. */
export function compile(song: Song): Compiled {
  const events: NoteEvent[] = [];
  let at = 0;
  for (const name of song.order) {
    const bars = song.sections[name];
    if (!bars) throw new Error(`music: ${song.id} plays "${name}", which it does not define`);
    const steps = bars * song.stepsPerBar;
    song.voices.forEach((v, vi) => {
      const part = v.parts[name];
      if (part === undefined) return;
      let open: NoteEvent | null = null;
      tokens(part, steps, `${song.id} ${v.inst} ${name}`).forEach((raw, i) => {
        if (raw === '-') {
          if (open) open.len++;
          return;
        }
        open = null;
        if (raw === '.') return;
        const vel = raw.endsWith('!') ? 1.3 : raw.endsWith('?') ? 0.6 : 1;
        const tok = raw.replace(/[!?]$/, '');
        const ev: NoteEvent = { step: at + i, len: 1, voice: vi, notes: [], hit: null, vel };
        if (tok === 'o' || tok === 'x' || tok === 'X') ev.hit = tok;
        else ev.notes = tok.split('+').map((n) => midiOf(n) + 12 * (v.octave ?? 0));
        events.push(ev);
        open = ev;
      });
    });
    at += steps;
  }
  events.sort((a, b) => a.step - b.step || a.voice - b.voice);
  return { song, events, loopSteps: at, stepSeconds: 60 / song.bpm / song.stepsPerBeat };
}

/** Seconds from the top of the loop to `step`, with the swing. */
export function stepTime(c: Compiled, step: number): number {
  const swing = c.song.swing && c.song.stepsPerBeat % 2 === 0 && step % 2 === 1 ? c.song.swing : 0;
  return (step + swing) * c.stepSeconds;
}

/**
 * The song for a place in the game: Realm I (Feilheim, its town, rooms and the Wildlands) has its
 * theme, and the same theme from below in the crypt, the Undercroft and the well; Realm II has Vesperfen's
 * and Realm III Stjernheim's.
 * Aurelheim keeps the score it already has (AurelheimAudio), and an arena's boss fight has no theme under it.
 * On the Far Road each land has its own song, and the horror being fought there brings its own in place of it.
 */
export function trackFor(areaId: string, theme: string, bossFight: boolean, far: { land?: string | null; horror?: HorrorTrack | null } = {}): TrackId | null {
  if (bossFight || areaId === 'aurelheim') return null;
  if (areaId === 'wilds') return far.horror ?? LANDS[far.land ?? ''] ?? 'feilheim';
  // The Colosseum (T-146): a horror brings its own song there too, and the Pit has one nobody asked for.
  if (areaId === 'colosseum') return far.horror ?? (far.land === 'pit' ? 'vermin' : 'colosseum');
  if (areaId === 'vesper') return 'vesperfen';
  if (areaId === 'stjernheim') return 'stjernheim';
  if (theme === 'crypt' || theme === 'cave') return 'feilheim-below';
  return 'feilheim';
}

/** The Wildlands' biome letters (world/wilds.ts) that have a song of their own. */
const LANDS: Readonly<Record<string, LandTrack>> = { d: 'shore', g: 'gallowmarch', n: 'nave', a: 'orchard', e: 'dark' };

/** A chord's tones as one token: `chord('D3', [0, 3, 7])` → `D3+F3+A3`. */
export function chord(root: string, intervals: readonly number[]): string {
  const base = midiOf(root);
  return intervals.map((i) => nameOf(base + i)).join('+');
}

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export function nameOf(midi: number): string {
  return `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

/** One token held for `steps` steps. */
export function hold(token: string, steps: number): string {
  return [token, ...Array.from({ length: steps - 1 }, () => '-')].join(' ');
}

/** Repeats one bar's pattern `n` times. */
export function bars(pattern: string, n: number): string {
  return Array.from({ length: n }, () => pattern.trim()).join(' ');
}
