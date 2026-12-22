/**
 * The Screaming Cricket's bane (T-165): "Everything it used to be". Its back splits and a pale, soft, wet copy of it
 * skitters out across the sand and wriggles out of its skin at every stop, leaving a row of hollow husks crouched there.
 * Then it settles in one gap of the row, and every husk turns its empty head to look at it. On the chirr they all kick
 * at once and do not stop: each flings its long hind legs flat out behind it and saws, so everywhere in the row is legs
 * except the one gap they are all staring at, where the soft one sits.
 *
 * It does not sit still. Every so often it crawls into the open mouth of the husk beside it, through the hollow body and
 * out of the split back; that husk spins round to keep looking at it, and in spinning draws its legs out of the far gap
 * and flings them into the gap the soft one has just left. The way through is to go with it: stand at the husk whose
 * mouth it is forcing (its hind end wriggling out of the mouth, a green hook over the husk's back, the ground under you
 * outlined), and when the husk spins, slip through the hollow skin into the gap beyond. A husk can be passed through
 * only while it spins.
 *
 * Shots: the first carries the whole row, everything that wounds and everything that is seen; one more for each spin
 * wounds nothing and only lands the slap of the turned legs (its strike sound and shake).
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, stand, type Bane, type Glyph } from '../bane.ts';

/** Between the husks of the row (px): a kick reaches from one husk's seam to the next one's middle. */
const PITCH = 48;
/** The kick: from KICK_IN px behind a husk's middle to PITCH px behind it, KICK_H px over the sand. */
const KICK_IN = 6;
const KICK_H = 26;
/** The husk itself, split and full of legs while it kicks: a box this wide and high about its middle (px). */
const SEAM_W = 12;
const SEAM_H = 24;
/** Husks in the row, and spins, by rage. */
const COUNT = [5, 6, 6];
const SPINS = [2, 3, 3];
/** From the first kick to the first spin (s): time to settle in the gap the husks look at. */
const HOLD = 0.5;
/** From one spin to the next (s), by rage: the gap just left is kicked for STEP - BEAT, longer than a hop stays up. */
const STEP = [0.8, 0.74, 0.7];
/** How long a husk takes to spin round (s), by rage: the only time it can be passed through (22 px at 92 px/s, 0.24 s). */
const BEAT = [0.3, 0.28, 0.26];
/** The kicking after the last spin (s). */
const TAIL = 0.46;
/** How long before a spin the soft one forces the husk's mouth and the ground it will kick is outlined (s). */
const SHUDDER = 0.36;
/** Of that, the scuttle from the middle of the gap to the mouth (s). */
const TO_MOUTH = 0.1;
/** The last stretch before the row kicks, or a husk spins, when the marks go white-hot (s). */
const HOT = 0.15;
/** How near a wall a kick may reach (px). */
const EDGE = 8;
/**
 * How far the nearest husk stands from the boss's middle (px), walls allowing: the cricket is drawn far wider than its
 * box, and a husk under its body, in its own colours, cannot be read.
 */
const CLEAR = 64;
/** How long the shells lie after the kicking (s): slumped, drying, crumbling. Harmless. */
const AFTER = 2.0;
/** The legs drawn back as the kicking ends (s). */
const RETRACT = 0.09;
/**
 * The tell, in shares of the warning: the back tears, every first mark is printed faintly at OUT_AT, the soft one has
 * left the last husk by OUT_END (each mark flaring full as its husk is left), and is back in its gap by HOME.
 */
const OUT_AT = 0.08;
const OUT_END = 0.38;
const HOME = 0.6;
/** A mark not yet reached by the soft one: faint, but already there. */
const EARLY = 0.5;
/** Rest husks are shed skins: see-through, a little. */
const SKIN_ALPHA = 0.88;
/** How long a husk glistens wet after it is left (share of the warning). */
const WET = 0.14;

/** What every shot carries (q): [role, s, n, spins, hold, step, beat, tail, the gap before and after each spin (4), xs, floors, boss x, y, dir]. */
const HEAD = 12;
interface Row {
  /** 0: the row; j > 0: the slap after spin j - 1. */
  role: number;
  s: number;
  n: number;
  spins: number;
  hold: number;
  step: number;
  beat: number;
  tail: number;
  /** The gap the soft one sits in: gaps[0] at first, gaps[j + 1] once spin j is over (gap k lies between husks k, k + 1). */
  gaps: number[];
  xs: number[];
  fls: number[];
  bx: number;
  by: number;
  dir: number;
  /** When the kicking ends. */
  end: number;
}

function rowOf(q: readonly number[]): Row {
  const n = q[2] ?? 0;
  const o = HEAD + 2 * n;
  const spins = q[3] ?? 0, hold = q[4] ?? 0, step = q[5] ?? 1, beat = q[6] ?? 0, tail = q[7] ?? 0;
  return {
    role: q[0] ?? 0, s: q[1] ?? 1, n, spins, hold, step, beat, tail,
    gaps: q.slice(8, 12), xs: q.slice(HEAD, HEAD + n), fls: q.slice(HEAD + n, HEAD + 2 * n),
    bx: q[o] ?? 0, by: q[o + 1] ?? 0, dir: q[o + 2] ?? 1,
    end: hold + (spins - 1) * step + beat + tail,
  };
}

/** When spin j begins. */
const spinAt = (R: Row, j: number): number => R.hold + j * R.step;
/** The husk spin j turns: the one between the gap it leaves and the gap it goes to. */
const spinner = (R: Row, j: number): number => Math.max(R.gaps[j]!, R.gaps[j + 1]!);
/** Which way husk k looks with the soft one in gap g: +1 along s, -1 back toward the boss. It kicks the other way. */
const faceOf = (k: number, g: number): number => (k <= g ? 1 : -1);
/** The middle of gap g. */
const gapX = (R: Row, g: number): number => (R.xs[g]! + R.xs[g + 1]!) / 2;

/** At age a of the kicking: the gap the husks look at, and the spin under way (-1 if none) with its age. */
function stateAt(R: Row, a: number): { g: number; j: number; u: number } {
  let g = R.gaps[0]!;
  for (let j = 0; j < R.spins; j++) {
    const u = a - spinAt(R, j);
    if (u < 0) break;
    if (u < R.beat) return { g, j, u };
    g = R.gaps[j + 1]!;
  }
  return { g, j: -1, u: 0 };
}

/** Where a husk's kick lies: from KICK_IN to PITCH px behind it, on the side its legs point (way). */
function kickBox(x: number, fl: number, way: number): Box {
  const a = x + way * KICK_IN, b = x + way * PITCH;
  return { x: Math.min(a, b), y: fl - KICK_H, w: Math.abs(b - a), h: KICK_H };
}

export const bane: Bane = {
  id: 'bane.cricket',
  kind: 'cricket',
  name: 'Everything it used to be',
  tell: 1.1,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const s = Math.abs(c.aim - c.x) < 8 ? c.dir : Math.sign(c.aim - c.x);
    let n = COUNT[rage]!;
    while (n > 3 && (n + 1) * PITCH + 16 > c.r - c.l) n--;
    const ka = n >= 5 ? 2 : 1;
    // The row and its reach, from a kick behind husk 0 to one beyond the last, between the walls; the aim on husk ka.
    const back = -(ka + 1) * PITCH, fore = (n - ka) * PITCH;
    const lo = c.l + EDGE - Math.min(s * back, s * fore), hi = c.r - EDGE - Math.max(s * back, s * fore);
    let m = lo <= hi ? Math.max(lo, Math.min(hi, c.aim)) : (c.l + c.r) / 2;
    // Out from under the boss: husk 0 at least CLEAR px from its middle, then back inside the walls if they say so.
    m = s > 0 ? Math.max(m, c.x + ka * PITCH + CLEAR) : Math.min(m, c.x - ka * PITCH - CLEAR);
    if (lo <= hi) m = Math.max(lo, Math.min(hi, m));
    m = Math.round(m);
    const xs = Array.from({ length: n }, (_, k) => m + s * (k - ka) * PITCH);
    const fls = xs.map((x) => c.floor(x));
    // The soft one settles beside the husk on the aim, then goes one husk either way at every spin, never off the row.
    const spins = SPINS[rage]!;
    const gaps = [Math.max(0, Math.min(n - 2, roll(c.seed, 0) < 0.5 ? ka - 1 : ka))];
    for (let j = 0; j < spins; j++) {
      const g = gaps[j]!;
      let d = roll(c.seed, j + 1) < 0.5 ? -1 : 1;
      if (g + d < 0 || g + d > n - 2) d = -d;
      gaps.push(g + d);
    }
    while (gaps.length < 4) gaps.push(gaps[gaps.length - 1]!);
    const head = [s, n, spins, HOLD, STEP[rage]!, BEAT[rage]!, TAIL, ...gaps];
    const rest = [...xs, ...fls, c.x, c.y, c.dir];
    const R = rowOf([0, ...head, ...rest]);
    return [
      part(bane, { x: m, y: c.floor(m), life: R.end + AFTER, q: [0, ...head, ...rest] }),
      ...Array.from({ length: spins }, (_, j) =>
        part(bane, { x: xs[spinner(R, j)]!, y: fls[spinner(R, j)]!, wait: spinAt(R, j) + R.beat, life: 0.1, dmg: 0, q: [j + 1, ...head, ...rest] })),
    ];
  },
  until: (s) => (s.q?.[0] ? 0 : rowOf(s.q ?? []).end),
  hurt: (s, a) => {
    if (a < 0 || !s.q || s.q[0]) return [];
    const R = rowOf(s.q);
    if (a >= R.end) return [];
    const { g, j } = stateAt(R, a);
    const turning = j >= 0 ? spinner(R, j) : -1;
    const out: Box[] = [];
    for (let k = 0; k < R.n; k++) {
      if (k === turning) continue;
      const x = R.xs[k]!, fl = R.fls[k]!;
      out.push(stand(x, fl, SEAM_W, SEAM_H), kickBox(x, fl, -R.s * faceOf(k, g)));
    }
    return out;
  },
  look: (s, a, t) => {
    const R = rowOf(s.q ?? []);
    if (R.role) return [];
    const marks: Glyph[] = [];
    const bodies: Glyph[] = [];
    const over: Glyph[] = [];
    const flipOf = (f: number): boolean => R.s * f < 0;
    /** Husk k's danger printed on the sand while the soft one sits in gap g. */
    const mark = (k: number, g: number, fr: number, alpha: number): void => {
      marks.push({ anim: 'cricket.mark', f: fr, x: R.xs[k]!, y: R.fls[k]!, flip: flipOf(faceOf(k, g)), alpha });
    };
    const soft = (x: number, way: number, alpha: number, fast = true): void => {
      over.push({ anim: 'cricket.instar', f: Math.floor(t * (fast ? 18 : 7)), x: Math.round(x), y: R.fls[0]!, flip: way < 0, alpha });
    };

    if (a < 0) {
      // ── The warning: the back tears, the soft one runs the row and moults at every stop, the marks are printed, and
      // it settles in its gap with every empty head turned on it.
      const k = 1 + a / s.wait;
      const left = -a;
      const g0 = R.gaps[0]!;
      const open = k < 0.12 ? Math.floor(k / 0.04) : k < HOME + 0.02 ? 3 : 3 - Math.floor((k - HOME - 0.02) / 0.03);
      if (open >= 0 && k < 0.97) over.push({ anim: 'cricket.backsplit', f: Math.min(3, open), x: R.bx, y: R.by, flip: R.dir < 0 });
      const stops = [R.bx, ...R.xs];
      const far = Math.abs(stops[R.n]! - R.bx) + 1;
      const arrive = (j: number): number => OUT_AT + ((OUT_END - OUT_AT) * (Math.abs(stops[j]! - R.bx) + 1)) / far;
      const pulse = Math.sin(t * (7 + 16 * k)) > 0.7 - 0.9 * k ? 1 : 0;
      for (let j = 0; j < R.n; j++) {
        const since = k - arrive(j + 1);
        const fr = left < HOT ? 2 : since < 0 || k < 0.3 ? 0 : pulse;
        if (k >= OUT_AT) mark(j, g0, fr, EARLY * ramp(k, OUT_AT, OUT_AT + 0.04) + (1 - EARLY) * ramp(since, 0, 0.06));
        if (since >= -0.015)
          bodies.push({ anim: 'cricket.husk', f: left < HOT ? 5 : since < WET ? 0 : 1, x: R.xs[j]!, y: R.fls[j]!, flip: flipOf(faceOf(j, g0)), alpha: ramp(since, -0.015, 0.03) * SKIN_ALPHA });
      }
      if (k >= OUT_AT) {
        if (k < OUT_END) {
          // Out along the row from the torn back, easing into every stop.
          let j = 0;
          while (j < R.n - 1 && arrive(j + 1) <= k) j++;
          const u = ramp(k, j === 0 ? OUT_AT : arrive(j), arrive(j + 1));
          soft(stops[j]! + (stops[j + 1]! - stops[j]!) * (u * u * (3 - 2 * u)), R.s, 0.85 * ramp(k, OUT_AT, OUT_AT + 0.04));
        } else {
          // Back to its gap, and there it waits, shivering.
          const u = ramp(k, OUT_END, HOME);
          const x = R.xs[R.n - 1]! + (gapX(R, g0) - R.xs[R.n - 1]!) * (u * u * (3 - 2 * u));
          soft(x, u < 1 ? -R.s : R.s, 0.9, u < 1);
        }
      }
      return [...marks, ...bodies, ...over];
    }

    if (a >= R.end) {
      // ── Spent: the legs fold, the husks slump flat and split, dry and crumble; the soft one creeps home. Nothing wounds.
      const d = a - R.end;
      const g = R.gaps[R.spins]!;
      for (let k = 0; k < R.n; k++) {
        const x = R.xs[k]!, fl = R.fls[k]!, flip = flipOf(faceOf(k, g));
        if (d < RETRACT) bodies.push({ anim: 'cricket.kick', f: 5, x, y: fl, flip });
        else bodies.push({ anim: 'cricket.shell', f: Math.min(3, frameAt(d - RETRACT, 2.2)), x, y: fl, flip, alpha: 1 - ramp(d, AFTER - 0.45, AFTER) });
      }
      if (d < 0.7) {
        const u = ramp(d, 0.15, 0.7);
        soft(gapX(R, g) + (R.bx - gapX(R, g)) * u * u, d < 0.15 ? R.s : -R.s, 0.9 * (1 - ramp(d, 0.5, 0.7)), d >= 0.15);
      }
      return [...marks, ...bodies, ...over];
    }

    // ── The kicking: every husk saws its legs flat out behind it, away from the gap the soft one sits in.
    const { g, j, u } = stateAt(R, a);
    const turning = j >= 0 ? spinner(R, j) : -1;
    // The next spin, if it is near: the soft one forces the mouth of the husk it will go through.
    let nj = -1;
    for (let i = 0; i < R.spins; i++) if (a < spinAt(R, i) && a >= spinAt(R, i) - SHUDDER) nj = i;
    const forced = nj >= 0 ? spinner(R, nj) : -1;
    const lead = nj >= 0 ? spinAt(R, nj) - a : 9;
    for (let k = 0; k < R.n; k++) {
      const x = R.xs[k]!, fl = R.fls[k]!;
      if (k === turning) {
        // Spinning round, harmless: legs drawn in, the head wrung round to look behind it, a whirl end-on, and round.
        const from = faceOf(k, R.gaps[j]!);
        const p = u / R.beat;
        // Where its legs will land as it comes round: outlined, then white-hot just before.
        mark(k, R.gaps[j + 1]!, R.beat - u < HOT ? 2 : 3, 1);
        if (p < 0.2) bodies.push({ anim: 'cricket.kick', f: 5, x, y: fl, flip: flipOf(from) });
        else if (p < 0.4) bodies.push({ anim: 'cricket.husk', f: 3, x, y: fl, flip: flipOf(from), alpha: SKIN_ALPHA });
        else if (p < 0.82) bodies.push({ anim: 'cricket.husk', f: 4, x, y: fl, flip: Math.floor(u * 30) % 2 === 0, alpha: SKIN_ALPHA });
        else bodies.push({ anim: 'cricket.husk', f: 2, x, y: fl, flip: flipOf(-from), alpha: SKIN_ALPHA });
        continue;
      }
      const f = faceOf(k, g);
      // Since its legs last slapped out: the first kick for every husk, the end of its spin for one that turned.
      let since = a;
      for (let i = 0; i < R.spins; i++) if (spinner(R, i) === k && a >= spinAt(R, i) + R.beat) since = a - spinAt(R, i) - R.beat;
      const fr = since < 0.06 ? 0 : since < 0.12 ? 1 : 2 + (Math.floor(t * 14 + k * 1.7) % 3);
      bodies.push({ anim: 'cricket.kick', f: fr, x, y: fl, flip: flipOf(f) });
      if (since < 0.3) over.push({ anim: 'cricket.lymph', f: frameAt(since, 20), x, y: fl, flip: flipOf(f) });
      if (k === forced) {
        // Its mouth forced: the soft one's hind end wriggling out of it, a green hook over its back pointing the way it
        // will turn; and the ground it will kick next, where you stand now, outlined.
        if (lead < SHUDDER - TO_MOUTH) over.push({ anim: 'cricket.burrow', f: lead < 0.09 ? 2 : Math.floor(t * 12) % 2, x, y: fl, flip: flipOf(f) });
        mark(k, R.gaps[nj + 1]!, 3, ramp(SHUDDER - lead, 0, 0.06));
      }
    }
    // The soft one: sitting in its gap, scuttling to a mouth, gone into a husk, or bursting out of it into the next gap.
    if (j >= 0) {
      const x0 = R.xs[turning]!, x1 = gapX(R, R.gaps[j + 1]!);
      const p = ramp(u, 0.25 * R.beat, R.beat);
      if (u >= 0.25 * R.beat) soft(x0 + (x1 - x0) * (1 - (1 - p) * (1 - p)), Math.sign(x1 - x0), 0.9);
    } else if (nj >= 0) {
      const xm = R.xs[forced]!, toward = Math.sign(gapX(R, g) - xm);
      const p = ramp(SHUDDER - lead, 0, TO_MOUTH);
      if (lead >= SHUDDER - TO_MOUTH) soft(gapX(R, g) + (xm + toward * 16 - gapX(R, g)) * p, -toward, 0.9);
    } else soft(gapX(R, g), Math.sin(t * 3) > 0 ? 1 : -1, 0.9, false);
    return [...marks, ...bodies, ...over];
  },
  light: (s, age) => {
    const R = rowOf(s.q ?? []);
    if (R.role) return [];
    const out: [number, number, number, number][] = [];
    if (age < 0) {
      const k = 1 + age / s.wait;
      for (let j = 0; j < R.n; j++) out.push([R.xs[j]!, R.fls[j]! - 14, 22, (0.1 + 0.3 * k) * (age > -HOT ? 1.6 : 1)]);
      return out;
    }
    if (age >= R.end) return out;
    const { g, j } = stateAt(R, age);
    const turning = j >= 0 ? spinner(R, j) : -1;
    for (let k = 0; k < R.n; k++) if (k !== turning) out.push([R.xs[k]! - R.s * faceOf(k, g) * 24, R.fls[k]! - 12, 30, 0.55]);
    // The soft one glows a little, wet, in the one place nothing kicks.
    out.push([gapX(R, g), R.fls[0]! - 8, 16, 0.3]);
    return out;
  },
  // The row's first kick is the strike ('break', with the shake); each spin's shot lands its own slap the same way.
  // Before each slap, a rattle as the husk whirls round with the soft one inside it; under the tell's chirr, a squelch as
  // the cricket's back tears (the warning is 0.98 s at bout 20, so -0.88 is just after it begins); and TAIL + 0.1 after
  // the last slap, a wet squelch as the shells slump (after the earlier slaps it falls as the soft one goes through the
  // next husk).
  sound: {
    tell: 'chirr',
    strike: 'break',
    more: [
      { at: -0.88, sfx: 'squelch' },
      { at: -0.24, sfx: 'rattle' },
      { at: TAIL + 0.1, sfx: 'squelch' },
    ],
  },
};
