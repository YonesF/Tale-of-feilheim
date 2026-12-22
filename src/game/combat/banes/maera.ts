/**
 * Maera's bane (T-165): the choir she lost to the flood, on a string. Two drowned hands haul a rope of braided hair taut
 * across the sand at chest height, eleven heads threaded on it like beads. She tolls and the rope sings in a standing
 * wave: the heads at its still points hang quiet with their eyes sewn shut, every other one swings down to the sand and
 * back with its jaw unhinged. First in three loops, a still breath, then in four: walk under a sewn head (or out past a
 * hand), stand, never jump; in the breath step to the nearest head with a bell hanging under it.
 *
 * What hurts is the heads alone, each a box where its picture is (scripts/banes/maera.mjs draws the rope a loop at a
 * time, frame by frame, and a head moves as its frames do); the rope, the hands and the bells are only to be looked at.
 */
import type { Box } from '../types.ts';
import { about, part, ramp, roll, type Bane, type Glyph } from '../bane.ts';

/** The rope between the two hands (px), and how many heads hang on it, evenly. */
const SPAN = 240;
const HEADS = 11;
const GAP = SPAN / (HEADS + 1);
/** A head's middle over the sand while the rope hangs still (px): a standing wanderer (19 px) passes under, a jump does not.
 *  Its box (38 to 50 px up) keeps clear of the Colosseum's ledge tops (32 and 64 px up), so the rope never reads as a ledge. */
const REST = 44;
/** How far the loudest head swings from REST (px): past the sand, so the loudest of both plucks slam it and lie there a moment, their middle LOW up. */
const AMP = 45;
const LOW = 6;
/** A head's hurt box (px, square). */
const SIZE = 12;
/** Each pluck (s): a whole number of half swings at every rage, so it ends with the rope still. */
const PLUCK = 0.75;
/** One swing down and back (s), by rage: three half swings to a pluck, four when she is hurt worst. */
const PERIOD = [0.5, 0.5, 0.375];
/** The still breath between the plucks (s), by rage: the time to step to a bell. */
const BREATH = [0.4, 0.36, 0.3];
/** Loops of the standing wave in the first and the second pluck: their still points are 20 px apart. */
const FIRST = 3;
const SECOND = 4;
/** The still heads of each pluck. */
const STILL1 = [4, 8] as const;
const STILL2 = [3, 6, 9] as const;
/** No still point may hang within KEEP px of Maera herself (her gold crown would swallow its halo): the rope slides half a
 *  gap at a time, nearest first, until none does. */
const KEEP = 22;
/** Pictures to a swing (scripts/banes/maera.mjs): where a head hurts steps with them. */
const FRAMES = 12;
/** What is left after (s): the heads drop, sink and bubble; it does not wound. */
const AFTER = 2.5;
/** How fast the heads fall when the hands let go (px/s²): they are down in about 0.17 s. */
const FALL = 2600;
/** The wet stains and remains hold full until STAIN s after the drop, then fade out by AFTER. */
const STAIN = 1.6;
/** A bell hangs under each still head of the second pluck: its pivot BELL px under the head's middle, on a strand of hair;
 *  it is BELL_LEN px long, and when its head slams the sand in the first pluck its rim rests on the sand instead. */
const BELL = 9;
const BELL_LEN = 16;
/** The bells flash as the first pluck ends (s): the cue to step. */
const FLASH = 0.1;

/** Where a head is over the sand (px): still, or in a pluck of `n` loops at the swing's frame `q` (0 to 1). */
function heightOf(i: number, n: number, q: number): number {
  if (!n) return REST;
  return Math.max(LOW, REST - AMP * Math.sin((n * Math.PI * i) / (HEADS + 1)) * Math.sin(2 * Math.PI * q));
}

/** The pluck at age a: its loops (0 between the plucks) and the frame of its swing it shows, as a share of a swing. */
function pluckAt(s: { q?: number[] }, a: number): { n: number; f: number } {
  const [, P = 0.5, B = 0.4] = s.q ?? [];
  if (a < PLUCK) return { n: FIRST, f: Math.floor((FRAMES * a) / P) };
  if (a < PLUCK + B) return { n: 0, f: 0 };
  return { n: SECOND, f: Math.floor((FRAMES * (a - PLUCK - B)) / P) };
}

/** Until the heads drop (s). */
const lastOf = (s: { q?: number[] }): number => PLUCK + (s.q?.[2] ?? 0.4) + PLUCK;

export const bane: Bane = {
  id: 'bane.maera',
  kind: 'maera',
  name: 'The choir, on a string',
  tell: 0.9,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    // The rope hangs centred on the wanderer, inside the walls; in a hall too narrow for it, centred on the hall. Then it
    // slides half a gap at a time (nearest first) until no still point of either pluck hangs over Maera herself.
    const narrow = c.r - c.l < SPAN + 8;
    const fit = (v: number): number => (narrow ? (c.l + c.r) / 2 - SPAN / 2 : Math.max(c.l + 4, Math.min(c.r - SPAN - 4, v)));
    // How near Maera the nearest still point hangs; and whether the wanderer is still under the heads (it must not slide
    // the whole rope off them). If no place is clear of her with the wanderer under it, the clearest such place.
    const near = (v: number): number => Math.min(...[...STILL1, ...STILL2].map((i) => Math.abs(v + i * GAP - c.x)));
    const under = (v: number): boolean => c.aim >= v + GAP && c.aim <= v + SPAN - GAP;
    const at = c.aim - SPAN / 2;
    let xL = fit(at);
    if (!narrow && near(xL) < KEEP) {
      let best = xL;
      for (let k = 1; k <= 24; k++) {
        const v = [fit(at - (k * GAP) / 2), fit(at + (k * GAP) / 2)].filter(under);
        const ok = v.find((w) => near(w) >= KEEP);
        if (ok !== undefined) {
          best = ok;
          break;
        }
        for (const w of v) if (near(w) > near(best)) best = w;
      }
      xL = best;
    }
    const x = Math.round(xL + SPAN / 2);
    const P = PERIOD[rage]!;
    const B = BREATH[rage]!;
    // The drowned twitch at their own times: only to be looked at.
    const twitch = Math.floor(roll(c.seed, 1) * 8);
    return [part(bane, { x, y: c.floor(x), life: PLUCK + B + PLUCK + AFTER, dmg: 1, ail: 'hush', q: [Math.round(xL), P, B, twitch] })];
  },
  until: (s) => lastOf(s),
  hurt: (s, a) => {
    if (a < 0 || a >= lastOf(s)) return [];
    const xL = s.q![0]!;
    const { n, f } = pluckAt(s, a);
    const q = (f % FRAMES) / FRAMES;
    const out: Box[] = [];
    for (let i = 1; i <= HEADS; i++) {
      const x = xL + i * GAP;
      if (x - SIZE / 2 < s.l - 4 || x + SIZE / 2 > s.r + 4) continue;
      out.push(about(x, s.y - heightOf(i, n, q), SIZE, SIZE));
    }
    return out;
  },
  look: (s, a, t) => {
    const [xL = s.x - SPAN / 2, , B = 0.4, twitch = 0] = s.q ?? [];
    const fl = s.y;
    const y = fl - REST;
    const end = lastOf(s);
    const out: Glyph[] = [];
    const inside = (x: number): boolean => x > s.l - 8 && x < s.r + 8;
    const hand = (f: number, alpha = 1): void => {
      out.push({ anim: 'maera.anchor', f, x: xL, y: fl, alpha });
      out.push({ anim: 'maera.anchor', f, x: xL + SPAN, y: fl, flip: true, alpha });
    };
    // The bells hang on a strand under heads 3, 6 and 9 and move with them: dull and swaying (frames 0, 1) while they are
    // not yet the place to be, a flash (2) as the first pluck ends, ringing (3 to 5) through the breath and the second pluck.
    const bells = (alpha: number, frame: (i: number) => number, height: (i: number) => number = () => REST, drop = 0): void => {
      for (const i of STILL2) {
        const x = xL + i * GAP;
        if (inside(x)) out.push({ anim: 'maera.bell', f: frame(i), x, y: Math.min(fl - height(i) + BELL + drop, fl - BELL_LEN), alpha });
      }
    };
    const dull = (i: number): number => Math.floor(t * 4 + i) % 2;
    const ring = (i: number): number => 3 + (Math.floor(t * 10 + i) % 3);
    const still = (heads: readonly number[]): void => {
      for (const i of heads) if (inside(xL + i * GAP)) out.push({ anim: 'maera.still', f: Math.floor(t * 5 + i * 0.5), x: xL + i * GAP, y });
    };
    // Only the swinging heads are drawn over the wanderer; the ghosts of the warning stay behind it.
    const loops = (n: number, anim: string, f: (k: number) => number, front = false): void => {
      const L = SPAN / n;
      for (let k = 0; k < n; k++) if (inside(xL + k * L + L / 2)) out.push({ anim, f: f(k), x: xL + k * L, y, front });
    };
    const grip = 2 + (Math.floor(t * 9 + twitch) % 2);
    if (a < 0) {
      // The warning: hands burst up, the rope snaps taut, the first pluck's still heads sewn shut and haloed, a ghost of
      // every swing, and the second pluck's bells hanging dull under their heads. It brightens toward the toll; in its
      // last quarter second the heads that will swing open their eyes and unhinge their jaws.
      const k = 1 + a / s.wait;
      const since = a + s.wait;
      bells(0.5, dull);
      hand(since < 0.06 ? 0 : since < 0.13 ? 1 : grip);
      const level = a > -0.25 ? 3 : k < 0.3 ? 0 : k < 0.6 ? 1 : 2;
      loops(FIRST, 'maera.tell3', () => (since < 0.06 ? 0 : level));
      still(STILL1);
      return out;
    }
    if (a < end) {
      const { n, f } = pluckAt(s, a);
      if (!n) {
        // The breath: the rope hangs still, the bells flash then ring, the second pluck's ghosts and still heads show at once.
        hand(grip);
        loops(SECOND, 'maera.tell4', () => (a - PLUCK < B * 0.45 ? 0 : 1));
        still(STILL2);
        bells(1, (i) => (a - PLUCK < FLASH ? 2 : ring(i)));
        return out;
      }
      hand(grip);
      if (n === FIRST) {
        // The bells ride their swinging heads, dull; drawn first so the swing covers them.
        const q = (f % FRAMES) / FRAMES;
        bells(0.5, dull, (i) => heightOf(i, FIRST, q));
      }
      loops(n, n === FIRST ? 'maera.loop3' : 'maera.loop4', (k) => f + (k % 2 ? FRAMES / 2 : 0), true);
      still(n === FIRST ? STILL1 : STILL2);
      if (n === SECOND) bells(0.9, ring);
      return out;
    }
    // After: the hands let go, the heads drop to the sand in a line and sink, mouths still working; bubbles, wet stains.
    const d = a - end;
    const drop = Math.min(REST - LOW, (FALL * d * d) / 2);
    bells(1 - ramp(d, 0.15, 0.5), () => 0, () => REST, drop);
    hand(d < 0.12 ? 4 : d < 0.55 ? 5 : 6, 1 - ramp(d, STAIN, AFTER));
    const landed = Math.sqrt((2 * (REST - LOW)) / FALL);
    for (let i = 1; i <= HEADS; i++) {
      const x = xL + i * GAP;
      if (!inside(x)) continue;
      const e = d - landed;
      // Each sinks at its own time; the braid between them lies on the sand until it slithers under.
      const late = roll(i, 7 + twitch) * 0.35;
      const f = e < 0 ? 0 : e < 0.1 ? 1 : e < 0.7 + late ? 2 + (Math.floor((e + i * 0.13) * 7) % 2) : e < 1.05 + late ? 4 : e < 1.4 + late ? 5 : e < 1.85 + late ? 6 : 7;
      out.push({ anim: 'maera.sink', f, x, y: y + drop, alpha: e < 0 ? 0.7 : 1 - ramp(d, STAIN, AFTER) });
    }
    return out;
  },
  light: (s, a) => {
    const [xL = s.x - SPAN / 2, , B = 0.4] = s.q ?? [];
    const y = s.y - REST;
    const end = lastOf(s);
    if (a >= end) return [[s.x, s.y - 8, 90, 0.35 * (1 - ramp(a - end, 0.3, 1.6))]];
    const heads = a < PLUCK ? STILL1 : STILL2;
    const out: [number, number, number, number][] = heads.map((i) => [xL + i * GAP, y, 36, 0.55]);
    const flash = a >= PLUCK && a < PLUCK + FLASH;
    const lit = a >= PLUCK && a < PLUCK + B;
    for (const i of STILL2) out.push([xL + i * GAP, y + BELL + 7, 22, flash ? 1 : lit ? 0.6 : a >= PLUCK ? 0.35 : 0.12]);
    return out;
  },
  // reedBell marks the breath, deepBell tolls the second pluck in (never late: the shortest breath is 0.3 s), and the
  // undertow comes as the hands let go (at the slowest rage's drop; at most 0.1 s after it at the others).
  sound: {
    tell: 'answerBell',
    strike: 'deepBell',
    more: [
      { at: 0.08, sfx: 'squelch' },
      { at: PLUCK, sfx: 'reedBell' },
      { at: PLUCK + Math.min(...BREATH), sfx: 'deepBell' },
      { at: PLUCK + BREATH[0]! + PLUCK, sfx: 'undertow' },
    ],
  },
};
