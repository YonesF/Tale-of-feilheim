/**
 * The Choir of Glass's bane (T-165): turn to hymn seventeen. The Choir makes the ring its hymn sheet: glass mullions
 * punch up through the sand and split it into choir stalls, wet tendons string each stall into a stave, and two voices
 * (decani in rose, cantoris in cobalt) sing a short hymn, in antiphony when it is whole and in counterpoint when it is
 * hurt. Every note is a band at a height: a low note tears stained-glass teeth up through the sand (jump it), a high
 * note bursts a row of the congregation's faces through the upper tendon, screaming at jump height (stay down). A hymn
 * board over the ring shows both lines, and a finger-bone baton taps the beat, so each stall is read left to right.
 *
 * What hurts is one band of one stall at a time, exactly the band its stave marks; the mullions, tendons, the board, the
 * snap, the slack faces and the stains are only to be looked at. Nothing moves and nothing follows the wanderer: the
 * safety is in height and in time.
 *
 * The high ledge is a deliberate refuge. A cast only knows c.floor(), which looks for solid ground, and the Colosseum's
 * ledges are one-way, so the song cannot see them; feet on the high ledge (64 px) stand over HIGH1 and are out of the
 * hymn. Getting there takes two jumps and leaves the boss out of reach for the whole song. The low ledge (32 px) is no
 * refuge: a body on it stands inside the high band and must drop off for every high note.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, type Bane, type Glyph } from '../bane.ts';
import type { Shot } from '../arts.ts';

/** A stall's width (px): a mullion at each edge, the bands between. */
const STALL = 96;
/** The most stalls (6 cover the Colosseum's ring of 576 px wall to wall). */
const MOST = 6;
/** How far a band stays from a mullion (px): 4 px of glass between stalls that no band crosses. */
const INSET = 2;
/** A low note's band (px over the sand): 0 to LOW. Jumped by a wanderer whose feet are higher. */
const LOW = 14;
/** A high note's band (px over the sand): HIGH0 to HIGH1. A standing wanderer (22 px) keeps 14 px of air under it, and
 *  the ledge tops (32 and 64 px) stay clear of it. */
const HIGH0 = 36;
const HIGH1 = 58;
/** How long a note wounds (s): a low note, a high note, each half of a quaver. */
const LOW_LIVE = 0.22;
const HIGH_LIVE = 0.2;
const Q_LIVE = 0.16;
/** One beat (s): the Choir's own toccata at 118 bpm. One tempo at every rage, so the bell on each beat (sound.more)
 *  keeps time; rage makes the hymn harder. */
const BEAT = 0.508;
/** Beats in every hymn, and so bells. */
const BEATS = 6;
/** A note's cue (s): it charges for a beat before it, never less than CUE_MIN, never during the note before it. So a
 *  high note right after a quaver gets a shorter cue (about 0.1 s): both mean "stay down", and the cue begins the moment
 *  the quaver stops, so the stall is never idle between them. */
const CUE_MIN = 0.28;
/** The staves string themselves in this share of the warning; the board unfurls from BOARD0 to BOARD1 of it. */
const STRING = 0.25;
const BOARD0 = 0.25;
const BOARD1 = 0.6;
/** A stall whose sand rises or falls more than this (px) across it stays mute. */
const UNEVEN = 4;
/** What is left after the last note (s): the snap, the slack faces, the stains; it does not wound. */
const AFTER = 1.6;
/** The hymn board's lower edge over the sand (px). */
const BOARD_UP = 118;
/** Light of a striking stall, and the most a cue's light rises to: the strike is always the brightest thing in a stall. */
const STRIKE_LIGHT = 0.75;
const CUE_LIGHT = 0.2;
/** A stall that has sung its last note dims its stave to this while the other voice finishes. */
const DONE_ALPHA = 0.5;

/**
 * The hymnal, by rage: two hymns each, every hymn a pair of lines (voice A, voice B), one character a beat: L low, H high,
 * Q two quick highs (a beat's halves), - rest. Rules every line keeps: every L is followed by a rest in its voice (so a
 * jumper has landed before that voice's next note); a Q is never under 2 beats before an L; an H may come right before an
 * L (about 0.25 s to take off). Every beat has a note in some voice, so each bell rings with something, and every hymn
 * keeps one meter that the bells can tell by ear: a low in some voice on the even beats (0, 2, 4: 'break'), only highs on
 * the odd ones (1, 3, 5: 'chime'). Rage 0 never sings both voices on one beat.
 */
const HYMNAL: readonly (readonly (readonly [string, string])[])[] = [
  [['L--HL-', '-HL--H'], ['L-L--H', '-H-HL-']],
  [['L-HHL-', 'HHL-HH'], ['L-L-HH', 'HH-HL-']],
  [['L-QHL-', 'HHL-HQ'], ['QHL-L-', 'L-HQHH']],
];
const CODE: Record<string, number> = { '-': 0, L: 1, H: 2, Q: 3 };

/** A note as it is seen: its kind (1 low, 2 high, 3 quaver), when it begins and when it stops wounding (s of age). */
interface Note {
  k: number;
  t0: number;
  t1: number;
}
/** A stall: its pivot, the sand under it, its voice and whether it is mute. */
interface Stall {
  x: number;
  l: number;
  top: number;
  bot: number;
  v: number;
  mute: boolean;
}
interface Song {
  role: number;
  n: number;
  beat: number;
  end: number;
  phrase: number;
  boardY: number;
  lines: [number[], number[]];
  stalls: Stall[];
}

/** What a shot fixed when it began: q = [role, n, l0, stall, beat, beats, end, phrase, boardY, ...A, ...B, ...stalls]. */
function song(s: Shot): Song {
  const q = s.q ?? [];
  const [role = 0, n = 0, l0 = 0, w = STALL, beat = BEAT, nb = 0, end = 0, phrase = 0, boardY = 0] = q;
  const lines: [number[], number[]] = [q.slice(9, 9 + nb), q.slice(9 + nb, 9 + 2 * nb)];
  const stalls: Stall[] = [];
  for (let k = 0; k < n; k++) {
    const o = 9 + 2 * nb + 4 * k;
    stalls.push({ x: l0 + k * w + w / 2, l: l0 + k * w, v: q[o]!, top: q[o + 1]!, bot: q[o + 2]!, mute: q[o + 3]! > 0 });
  }
  return { role, n, beat, end, phrase, boardY, lines, stalls };
}

/** A line's notes as they are seen (a quaver is one note of two strokes). */
function notesOf(line: readonly number[], beat: number): Note[] {
  const out: Note[] = [];
  line.forEach((k, b) => {
    if (k === 1) out.push({ k, t0: b * beat, t1: b * beat + LOW_LIVE });
    else if (k === 2) out.push({ k, t0: b * beat, t1: b * beat + HIGH_LIVE });
    else if (k === 3) out.push({ k, t0: b * beat, t1: b * beat + beat / 2 + Q_LIVE });
  });
  return out;
}

/** Whether a note wounds at age a (a quaver only in its two strokes). */
function sounding(n: Note, a: number, beat: number): boolean {
  if (n.k !== 3) return a >= n.t0 && a < n.t1;
  const u = a - n.t0;
  return (u >= 0 && u < Q_LIVE) || (u >= beat / 2 && u < beat / 2 + Q_LIVE);
}

/** The last moment anything wounds (s of age). */
function lastOf(lines: readonly (readonly number[])[], beat: number): number {
  let end = 0;
  for (const line of lines) for (const n of notesOf(line, beat)) end = Math.max(end, n.t1);
  return end;
}

/** When a note's cue begins: a beat before it, after the note before it in its voice, at least CUE_MIN before it
 *  (unless the note before is still sounding), never before the staves are strung. */
function cueOf(notes: readonly Note[], i: number, beat: number, wait: number): number {
  const n = notes[i]!;
  const prev = i > 0 ? notes[i - 1]!.t1 : -Infinity;
  return Math.max(-wait * (1 - STRING), prev, Math.min(n.t0 - beat, n.t0 - CUE_MIN));
}

/** A strike's frame at u s into it: low (choir.low, 6 at 18 fps) or high (choir.high, 6 at 18 fps; a quaver snaps open,
 *  shut, open: frames 0-2, 4, then 1-5 again). */
function strikeFrame(n: Note, u: number, beat: number): number {
  if (n.k !== 3) return Math.min(5, frameAt(u, 18));
  const h = beat / 2;
  if (u < Q_LIVE) return Math.min(2, frameAt(u, 18));
  if (u < h) return 4;
  return Math.min(5, 1 + frameAt(u - h, 18));
}
/** How long a strike's picture lasts (s): its live time, then its spent frames. */
const SHOWN = 6 / 18;

const box = (st: Stall, k: number): Box =>
  k === 1
    ? { x: st.l + INSET, y: st.top - LOW, w: STALL - 2 * INSET, h: LOW + st.bot - st.top }
    : { x: st.l + INSET, y: st.top - HIGH1, w: STALL - 2 * INSET, h: HIGH1 - HIGH0 };

export const bane: Bane = {
  id: 'bane.choir',
  kind: 'choir',
  name: 'Turn to hymn seventeen',
  tell: 1.1,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const span = c.r - c.l;
    const n = Math.max(1, Math.min(MOST, 2 * Math.floor(span / (2 * STALL)) || Math.floor(span / STALL)));
    const rw = n * STALL;
    const l0 = Math.round(Math.max(c.l, Math.min(c.aim - rw / 2, c.r - rw)));
    const phrase = roll(c.seed, 0) < 0.5 ? 0 : 1;
    const [a, b] = HYMNAL[rage]![phrase]!;
    const lines = [a, b].map((s) => [...s].map((ch) => CODE[ch] ?? 0));
    const swap = roll(c.seed, 1) < 0.5 ? 1 : 0;
    const end = lastOf(lines, BEAT);
    const mid = l0 + rw / 2;
    const fl = c.floor(mid);
    const stalls: number[] = [];
    for (let k = 0; k < n; k++) {
      const x = l0 + k * STALL + STALL / 2;
      const v = ((c.dir > 0 ? k : n - 1 - k) + swap) % 2;
      const ys = [c.floor(x), c.floor(x - 40), c.floor(x + 40)];
      const top = Math.min(...ys);
      const bot = Math.max(...ys);
      const out = l0 + k * STALL < c.l || l0 + (k + 1) * STALL > c.r;
      stalls.push(v, top, bot, bot - top > UNEVEN || out ? 1 : 0);
    }
    const head = [n, l0, STALL, BEAT, BEATS, end, rage * 2 + phrase, fl - BOARD_UP, ...lines[0]!, ...lines[1]!, ...stalls];
    const life = end + AFTER;
    return [
      part(bane, { x: mid, y: fl, life, dmg: 1, q: [0, ...head] }),
      part(bane, { x: mid, y: fl, life, dmg: 1, q: [1, ...head] }),
      part(bane, { x: mid, y: fl, life, dmg: 0, q: [2, ...head] }),
    ];
  },
  until: (s) => song(s).end,
  hurt: (s, a) => {
    const g = song(s);
    if (g.role > 1 || a < 0) return [];
    const out: Box[] = [];
    const notes = notesOf(g.lines[g.role]!, g.beat);
    for (const st of g.stalls) {
      if (st.mute || st.v !== g.role) continue;
      for (const n of notes) if (sounding(n, a, g.beat)) out.push(box(st, n.k));
    }
    return out;
  },
  look: (s, a, t) => {
    const g = song(s);
    const k = ramp(a, -s.wait, 0);
    const out: Glyph[] = [];
    const after = a - g.end;
    if (g.role === 2) {
      // The hymn board over the ring, and the baton on the beat; it cracks and sifts down when the hymn is done.
      const st = g.stalls[0]!;
      const x = Math.round(st.l + (g.n * STALL) / 2);
      if (after >= 0) {
        if (after < 0.9) out.push({ anim: 'choir.shatter', f: Math.min(3, frameAt(after, 6)), x, y: g.boardY, alpha: 1 - ramp(after, 0.6, 0.9) });
        return out;
      }
      const up = ramp(k, BOARD0, BOARD1);
      if (up <= 0) return out;
      const y = Math.round(g.boardY + 6 * (1 - up) * (1 - up));
      out.push({ anim: 'choir.board', f: g.phrase, x, y, alpha: Math.min(1, up * 1.4) });
      // The current beat: a lamp through both staves of its column (bright as it is struck, dimming through the beat;
      // a slow pulse on column 0 while the warning runs), and the baton's nail on the column's tick in the rim.
      const col = Math.max(0, Math.min(BEATS - 1, Math.floor(a / g.beat)));
      const cx = x - 38 + col * 16;
      const lit = a >= 0 ? 1 - 0.45 * ramp(a - col * g.beat, 0, g.beat) : 0.35 + 0.3 * (Math.floor(t * (2 + 6 * k)) % 2);
      out.push({ anim: 'choir.lamp', f: 0, x: cx, y: y - 4, alpha: up * lit });
      const tap = a >= 0 ? (a - col * g.beat < 0.12 ? 1 : 0) : Math.floor(t * (2 + 6 * k)) % 2;
      out.push({ anim: 'choir.baton', f: tap, x: cx, y: y - 43, alpha: up });
      return out;
    }
    const notes = notesOf(g.lines[g.role]!, g.beat);
    const stringing = ramp(k, 0, STRING);
    for (const st of g.stalls) {
      if (st.v !== g.role) continue;
      const anim = g.role ? 'choir.staveB' : 'choir.staveA';
      if (st.mute) {
        // A mute stall keeps its mullions, sewn shut.
        if (after < 0) out.push({ anim: 'choir.staveA', f: 5, x: st.x, y: st.bot, alpha: ramp(k, 0, 0.12) });
        continue;
      }
      if (after >= 0) {
        // The tendons snap and dangle, the mullions craze and slump; what the stall last sang is left behind.
        const fade = 1 - ramp(after, AFTER - 0.5, AFTER);
        out.push({ anim: 'choir.snap', f: Math.min(5, frameAt(after, 8)), x: st.x, y: st.bot, alpha: fade });
        const last = notes[notes.length - 1];
        if (last?.k === 1) out.push({ anim: 'choir.stain', f: Math.min(3, frameAt(after, 3)), x: st.x, y: st.bot, alpha: 1 - ramp(after, AFTER - 0.6, AFTER) });
        else out.push({ anim: 'choir.slack', f: Math.min(3, frameAt(after, 4)), x: st.x, y: st.bot, alpha: 1 - ramp(after, AFTER - 0.5, AFTER) });
        continue;
      }
      // The stave: mullions punch up and tendons string themselves, then tremble, faster as the hymn nears.
      const sf = stringing < 1 ? Math.min(2, Math.floor(stringing * 3)) : 3 + (Math.floor(t * (a < 0 ? 4 + 8 * k : 12)) % 2);
      const done = notes.length > 0 && a >= notes[notes.length - 1]!.t1 ? DONE_ALPHA : 1;
      out.push({ anim, f: sf, x: st.x, y: st.bot, alpha: ramp(k, 0, 0.06) * done });
      // Its note: the one sounding, else the next one's cue, else what is left of the last.
      let shown = false;
      for (let i = 0; i < notes.length && !shown; i++) {
        const n = notes[i]!;
        const u = a - n.t0;
        if (u >= 0 && a < n.t1) {
          out.push(strike(n, u, st, g.beat));
          shown = true;
        }
      }
      if (shown) continue;
      const i = notes.findIndex((n) => n.t0 > a);
      if (i >= 0) {
        const n = notes[i]!;
        const c0 = cueOf(notes, i, g.beat, s.wait);
        if (a >= c0) {
          const f = Math.min(2, Math.floor(ramp(a, c0, n.t0) * 3));
          out.push(n.k === 1 ? { anim: 'choir.cueLow', f, x: st.x, y: st.bot } : { anim: 'choir.cueHigh', f, x: st.x, y: st.bot - 32 });
          continue;
        }
      }
      const j = i < 0 ? notes.length - 1 : i - 1;
      const prev = notes[j];
      if (prev && a - prev.t0 < (prev.k === 3 ? g.beat / 2 : 0) + SHOWN) out.push(strike(prev, a - prev.t0, st, g.beat));
    }
    return out;
  },
  light: (s, a) => {
    const g = song(s);
    const out: [number, number, number, number][] = [];
    if (g.role === 2) {
      if (a < g.end) out.push([g.stalls[0]!.l + (g.n * STALL) / 2, g.boardY - 24, 50, 0.3 * ramp(a, -s.wait * (1 - BOARD0), -s.wait * (1 - BOARD1))]);
      return out;
    }
    const notes = notesOf(g.lines[g.role]!, g.beat);
    for (const st of g.stalls) {
      if (st.v !== g.role || st.mute || a >= g.end + 0.4) continue;
      const on = notes.find((n) => a >= n.t0 && a < n.t1);
      const next = notes.find((n) => n.t0 > a);
      // What hurts is always the brightest: a strike's light well over any cue's.
      if (on) out.push([st.x, st.bot - (on.k === 1 ? 8 : 47), 40, STRIKE_LIGHT]);
      else if (next) out.push([st.x, st.bot - (next.k === 1 ? 8 : 47), 32, CUE_LIGHT * (0.4 + 0.6 * ramp(a, next.t0 - g.beat, next.t0))]);
    }
    return out;
  },
  // The precentor's bell as the stalls rise; its shriek on the downbeat; then the meter every hymn keeps: glass breaking
  // on the even beats (a low somewhere), a glass chime on the odd ones (only highs); the tendons' wet snap when the
  // hymn is done (the latest any hymn ends).
  sound: {
    tell: 'answerBell',
    strike: 'shriek',
    more: [
      ...Array.from({ length: BEATS - 1 }, (_, i) => ({ at: (i + 1) * BEAT, sfx: (i + 1) % 2 ? ('chime' as const) : ('break' as const) })),
      { at: Math.max(...HYMNAL.flat().map((h) => lastOf(h.map((l) => [...l].map((ch) => CODE[ch] ?? 0)), BEAT))), sfx: 'squelch' as const },
    ],
  },
};

/** A stall's strike picture at u s into its note. */
function strike(n: Note, u: number, st: Stall, beat: number): Glyph {
  const f = strikeFrame(n, u, beat);
  return n.k === 1 ? { anim: 'choir.low', f, x: st.x, y: st.bot } : { anim: 'choir.high', f, x: st.x, y: st.bot - 28 };
}
