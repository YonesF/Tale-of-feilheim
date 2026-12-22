/**
 * The Thousand-Legged King's bane (T-165): "They still keep step". Cut off, strung on sinew, his legs still know the
 * drill, and they take the wanderer for one of their own: three ranks of four fall in over him, a regiment hanging in
 * tiers (36, 70 and 104 px up), every rank two files of two with a gap for one man between, and he is in the gap. The
 * drill calls, all ranks in unison: STEP (every rank a half-pace forward, always the same way, never back) or DOWN
 * (every rank drops a tier: the one above stamps into the prints, and the one on the sand falls out). A rank on the sand
 * stamps; a rank at head height hangs over the same feet; nothing hurts while they move.
 *
 * Two verbs, then. On a STEP the gap moves a half-pace forward (its back is stamped, the file ahead lifts out of the
 * way): the wanderer steps with it. On a DOWN the rank falling out goes limp and its two inner legs splay, their dead
 * claws skidding into the gap from both sides at ankle height (DRAG_H) and crossing: the wanderer hops in place, straight
 * up, where nothing hangs (the head-height claws hang only over the files). So: hold, step, hop, step, hop, step, hop,
 * and a beat's rest after every hop to land. Stepping back runs into the rear file, stepping early into the front one,
 * a pair of feet is too wide to jump, and a file is no shelter from the drag (it stamps again before the claws are
 * still). Or he leaves the ranks before the first stamp.
 *
 * Its shape: one shot per rank. q = [rank, way, grace, gap, mask, floor at each of the eight spots]. Spot m lies
 * (m - GAP) half-paces from the gap's first place, along the way of the march. Drill call k (k = 0..6) lands at
 * AT[k] beats and begins MOVE before; even k is DOWN, odd k is STEP. Rank r falls out at call 2r + 2 and drags then.
 */
import type { Box } from '../types.ts';
import { about, frameAt, part, ramp, roll, stand, type Bane } from '../bane.ts';

/** Ranks of legs (shots). Every rank stamps for two beats, so the drill lasts 2 * RANKS beats. */
const RANKS = 3;
/** Legs to a rank: two files of two, on these spots from the rank's offset, and the gap for one man (GAP) between. */
const LEG_AT = [0, 1, 3, 4] as const;
const LEGS = LEG_AT.length;
const GAP = 2;
/** A half-pace (px): the distance between neighbouring drill spots. */
const HALF = 22;
/** Drill spots: a rank covers five, and it marches three half-paces (one on every STEP), so eight in all. */
const MARCH = 3;
const SPOTS = 5 + MARCH;
/** The beat (s): the drill's calls fall on it. The same at every rage, so the stamps fall on the sound's beat. */
const BEAT = 0.34;
/** The beat each call lands on (k = 0..6): a DOWN that drags (k = 2, 4, 6) is followed by a beat's rest, time to land a
 * full jump (0.63 s) before the next STEP. */
const AT = [0, 1, 2, 4, 5, 7, 8] as const;
/** The drag (a DOWN with a rank falling out): from DRAG_FROM s after the stamp lands, for DRAG_LEN s, the dead claws
 * skid into the gap from both sides, DRAG_MID px in for the first half (from each side), then across all of it. Their
 * wound is DRAG_H px tall (the limp tarsus lying on its side, as drawn) and the gap's width (DRAG_W). */
const DRAG_FROM = -0.02;
const DRAG_LEN = 0.11;
const DRAG_W = 24;
const DRAG_H = 7;
const DRAG_MID = 9;
/** Before a DOWN that drags, the planted rank's inner legs sag this long (s) into the gap, this far (px) in and down. */
const SAG = 0.12;
const SAG_IN = 2;
const SAG_DOWN = 2;
/** How long a call's move takes (s): every leg in motion, nothing hurts. A leg lands MOVE after its call. */
const MOVE = 0.1;
/** After a stamp lands, how long before it wounds (s), by rage: the window to step is MOVE + this. */
const GRACE = [0.06, 0.05, 0.04];
/** Each tier's height (px above the sand) for a hanging claw's tip: the sand, head height, and two above. */
const TIER = [0, 36, 70, 104];
/** A planted leg's wound (px): a box this wide and tall on the sand, as wide as its drawn stamp (centipede.mjs FOOT). A
 * file of two is 42 px of stamps, too wide to jump; the gap between the files leaves 24 px of open sand, room for one. */
const FOOT_W = 20;
const FOOT_H = 24;
/** A claw hanging at head height wounds this box (px wide, and from/to px above the sand), over the feet it will replace. */
const HEAD_W = 12;
const HEAD_LO = 36;
const HEAD_HI = 58;
/** In the warning, by its progress (0 to 1): the legs fall in until this, the drill ground fades in by FALL_IN. */
const FALL_IN = 0.3;
/** From this progress of the warning, the ranks that will hurt first wear the orange rim on their hurting part. */
const RIM_FROM = 0.45;
/** Their claws (and the drill ground) go white-hot this long (s) before the first rank moves: from the second count. */
const WHITE_HOT = BEAT - MOVE;
/** The count: on the two beats before the first stamp every leg jerks up this far (px) in unison. */
const COUNT_JERK = 4;
/** On the first count the drill ground flashes white-hot this long (s): the same set that stamps first, brighter. */
const FLASH = 0.07;
/** The legs fall in one after another, rank by rank (these steps, in warning progress), and settle by about 0.25. */
const FALL_RANK = 0.03;
const FALL_LEG = 0.01;
const FALL_DROP = 0.07;
const FALL_BOUNCE = 0.06;
/** Before a STEP the legs lift their knees this long (s) and this far (px): the call is seen coming, not only heard. */
const KNEES = 0.09;
const KNEES_UP = 3;
/** The ranks hanging out of reach (tiers 2 and 3) hang this far (px) back and forth off their file, so a column of legs
 * reads as a regiment and not as one long leg; the ranks that can hurt hang true. */
const STAGGER = 5;
/** After the last rank falls out: its remains twitch on for STILL s, then sink over SINK s; it is gone AFTER s past it. */
const STILL = 0.6;
const SINK = 1.2;
const AFTER = 2.2;

/** When call k lands (its stamps bite, GRACE later they wound), and when it begins. */
const land = (k: number): number => AT[k]! * BEAT;
const call = (k: number): number => land(k) - MOVE;
/** The last drill call begun at age a (-1 before the first). */
const stateAt = (a: number): number => {
  let k = -1;
  while (k < 2 * RANKS && a >= call(k + 1)) k++;
  return k;
};
/** The drag of rank r: when it begins to wound, and when it stops. */
const dragFrom = (r: number): number => land(2 * r + 2) + DRAG_FROM;
const dragTo = (r: number): number => dragFrom(r) + DRAG_LEN;
/** A rank's tier after call k: below 0 it has fallen out. */
const tierAt = (i: number, k: number): number => (k < 0 ? i + 1 : i - Math.floor(k / 2));
/** Every rank's offset (its legs stand on spots off + LEG_AT) after call k: every STEP (k = 1, 3, 5) one more, never back. */
const offAt = (k: number): number => (k < 0 ? 0 : Math.floor((k + 1) / 2));
const ease = (u: number): number => u * u;

const lastCall = call(2 * RANKS);

/**
 * The drill ground (scripts/banes/centipede.mjs GROUND): a strip of five pegs under the floor rank, from its offset, and
 * the march still to come ahead of it, faint. The strip's frame for each state of the drill (0..5): head band or not,
 * and in the gap the next call's mark (a chevron: STEP comes; up-chevrons over an ankle-high band across the gap: a
 * DOWN that drags comes, hop). The band goes white-hot as the inner legs sag (GROUND_SAG). Before age 0: faint, then the
 * first set with the toe line (hold: the first DOWN does not drag), white-hot from the count. The march ahead: by the
 * offset (0..3).
 */
const GROUND_FAINT = 0;
const GROUND_AT = [2, 9, 2, 9, 3, 4] as const;
const GROUND_SAG: Readonly<Record<number, number>> = { 9: 10, 4: 11 };
/** The last drag, no rank left to stamp: the band alone. */
const GROUND_LAST = 12;
const GROUND_FIRST = 1;
const GROUND_HOT = 5;
const AHEAD_AT = [6, 7, 8, -1] as const;
/** The drag's frames (centipede.mjs DRAG): 0 buckling, 1-2 skidding (they wound), 3 lying, 4 a twitch, 5 sinking,
 * 6 a wet stain. */
const DRAG_SINK = 5;
const DRAG_STAIN = 6;

const spotX = (q: readonly number[], m: number): number => q[3]! + q[1]! * (m - GAP) * HALF;
const used = (q: readonly number[], m: number): boolean => ((q[4]! >> m) & 1) === 1;
const floorAt = (q: readonly number[], m: number): number => q[5 + m]!;

type Glyph = ReturnType<Bane['look']>[number];

/** Where a leg of a rank at this tier hangs (px): on its spot, or staggered off it when it hangs out of reach. */
const legX = (q: readonly number[], m: number, tier: number): number =>
  spotX(q, m) + (tier >= 2 ? (tier === 2 ? -1 : 1) * STAGGER * q[1]! : 0);

/**
 * Leg j of rank r once it has fallen out (null before, or if its spot is off the ground): its thread snapped at its call,
 * it buckles flat, then lies with the others twitching in time until they sink. Harmless, drawn by the first rank. The
 * march lays every rank's remains a half-pace further on than the last's. Only the outer legs (j = 0 and 3): the inner
 * two are the drag.
 */
function fallen(s: Parameters<Bane['look']>[0], r: number, j: number, a: number, k: number): Glyph | null {
  const q = s.q!;
  const way = q[1]!;
  const kf = 2 * r + 2;
  if (k < kf || j === 1 || j === 2) return null;
  const m = offAt(kf - 1) + LEG_AT[j]!;
  if (!used(q, m)) return null;
  const since = a - call(kf);
  // the middle rank falls the other way, so the fallen cross rather than stack
  const at = { x: spotX(q, m), y: floorAt(q, m), flip: r === 1 ? way > 0 : way < 0 };
  if (since < 0.5) return { anim: 'centipede.drill.fallout', f: frameAt(since, 12), ...at };
  const after = a - lastCall;
  let f: number;
  let alpha = 1;
  if (after < STILL) {
    // twitching on the beat, weaker as it goes
    const beat = ((a % BEAT) + BEAT) % BEAT;
    const strong = since < 1.0;
    f = beat < 0.08 ? (strong ? 1 : 3) : strong ? 0 : 2;
  } else if (after < STILL + SINK) {
    const u = (after - STILL) / SINK;
    f = u < 0.3 ? 4 : u < 0.55 ? 5 : u < 0.8 ? 6 : 7;
  } else {
    f = 7;
    alpha = 1 - ramp(after, STILL + SINK, AFTER);
  }
  return { anim: 'centipede.drill.remains', f, ...at, alpha };
}

/**
 * The inner legs of rank r once it has fallen out: one sprite about the gap they flanked. They buckle as the thread
 * snaps, their dead claws skid in from both prints and cross (they wound then, as drawn: frames 1 and 2, see hurt()),
 * then they lie crossed in the gap, wet, twitching in time with the others until they sink. Drawn by the first rank.
 */
function dragged(s: Parameters<Bane['look']>[0], r: number, a: number, k: number): Glyph | null {
  const q = s.q!;
  const kf = 2 * r + 2;
  if (k < kf) return null;
  const m = offAt(kf) + GAP;
  if (!used(q, m)) return null;
  const at = { x: spotX(q, m), y: floorAt(q, m), flip: q[1]! < 0 };
  if (a < dragFrom(r)) return { anim: 'centipede.drill.drag', f: 0, ...at };
  // while the claws skid they are drawn over the wanderer and the band: what hurts is never hidden behind him
  if (a < dragTo(r)) return { anim: 'centipede.drill.drag', f: a < dragFrom(r) + DRAG_LEN / 2 ? 1 : 2, ...at, front: true };
  const after = a - lastCall;
  if (after < STILL) {
    const beat = ((a % BEAT) + BEAT) % BEAT;
    return { anim: 'centipede.drill.drag', f: beat < 0.08 && a - dragTo(r) > 0.1 ? 4 : 3, ...at };
  }
  if (after < STILL + SINK) return { anim: 'centipede.drill.drag', f: after < STILL + SINK * 0.6 ? 3 : DRAG_SINK, ...at };
  return { anim: 'centipede.drill.drag', f: DRAG_STAIN, ...at, alpha: 1 - ramp(after, STILL + SINK, AFTER) };
}

export const bane: Bane = {
  id: 'bane.centipede',
  kind: 'centipede',
  name: 'They still keep step',
  tell: 1.1,
  make: (c) => {
    // The gap falls in on the wanderer and marches away from the King, unless a wall is nearer that way than the other:
    // then it marches the way that keeps the gap nearest the wanderer. The whole march (eight spots) stays off the walls.
    const fit = (way: number): [number, number] => {
      const back = GAP * HALF + FOOT_W / 2 + 1;
      const fore = (SPOTS - 1 - GAP) * HALF + FOOT_W / 2 + 1;
      return way > 0 ? [c.l + back, c.r - fore] : [c.l + fore, c.r - back];
    };
    const place = (way: number): number => {
      const [lo, hi] = fit(way);
      return lo <= hi ? Math.max(lo, Math.min(hi, c.aim)) : (lo + hi) / 2;
    };
    const way = Math.abs(place(-c.dir) - c.aim) + 1 < Math.abs(place(c.dir) - c.aim) ? -c.dir : c.dir;
    const gap = place(way);
    let mask = 0;
    const fl: number[] = [];
    for (let m = 0; m < SPOTS; m++) {
      const x = gap + way * (m - GAP) * HALF;
      if (x - FOOT_W / 2 >= c.l + 1 && x + FOOT_W / 2 <= c.r - 1) mask |= 1 << m;
      fl.push(c.floor(x));
    }
    const grace = GRACE[Math.max(0, Math.min(2, Math.round(c.rage)))]!;
    return Array.from({ length: RANKS }, (_, i) =>
      part(bane, { x: gap, y: c.floor(gap), life: lastCall + AFTER, q: [i, way, grace, gap, mask, ...fl], p: roll(c.seed, i) }),
    );
  },
  hurt: (s, a) => {
    const q = s.q!;
    const i = q[0]!;
    const k = stateAt(a);
    // Falling out, this rank drags its dead claws into the gap from both sides at ankle height, then across it.
    if (a >= dragFrom(i) && a < dragTo(i)) {
      const m = offAt(2 * i + 2) + GAP;
      if (!used(q, m)) return [];
      const x = spotX(q, m);
      const f = floorAt(q, m);
      if (a >= dragFrom(i) + DRAG_LEN / 2) return [stand(x, f, DRAG_W, DRAG_H)];
      const e = DRAG_W / 2 - DRAG_MID / 2;
      return [stand(x - e, f, DRAG_MID, DRAG_H), stand(x + e, f, DRAG_MID, DRAG_H)];
    }
    if (k < 0 || k >= 2 * RANKS || a < land(k) + q[2]!) return [];
    const tier = tierAt(i, k);
    if (tier !== 0 && tier !== 1) return [];
    const out: Box[] = [];
    for (let j = 0; j < LEGS; j++) {
      const m = offAt(k) + LEG_AT[j]!;
      if (!used(q, m)) continue;
      const x = spotX(q, m);
      const f = floorAt(q, m);
      out.push(tier === 0 ? stand(x, f, FOOT_W, FOOT_H) : about(x, f - (HEAD_LO + HEAD_HI) / 2, HEAD_W, HEAD_HI - HEAD_LO));
    }
    return out;
  },
  look: (s, a) => {
    const q = s.q!;
    const i = q[0]!;
    const way = q[1]!;
    const flip = way < 0;
    const out: ReturnType<Bane['look']> = [];
    const kp = a < 0 ? 1 + a / s.wait : 1;
    const k = stateAt(a);
    const off = offAt(k);
    if (i === 0) {
      // Drawn by the first rank, under every live leg: every rank's fallen legs, then the drill ground over them, so the
      // pegs that stamp now are never buried under the remains.
      for (let r = 0; r < RANKS; r++) {
        for (let j = 0; j < LEGS; j++) {
          const g = fallen(s, r, j, a, k);
          if (g) out.push(g);
        }
        const d = dragged(s, r, a, k);
        if (d) out.push(d);
      }
      let f: number = GROUND_FAINT;
      let alpha = 1;
      let ahead = 0.55;
      if (a < 0) {
        // fading in, faint, every spot of the march; then the first set solid and the march ahead faint. On the first
        // count it flashes white-hot, from the second count it stays white-hot.
        alpha = ramp(kp, 0.03, FALL_IN);
        ahead = alpha * 0.8;
        const flash = a >= -2 * BEAT && a < -2 * BEAT + FLASH;
        if (flash || a >= -MOVE - WHITE_HOT) {
          f = GROUND_HOT;
          alpha = 1;
        } else f = kp < FALL_IN ? GROUND_FAINT : GROUND_FIRST;
      } else {
        // the drag's band white-hot from the moment the inner legs sag until the claws lie still
        const dragging = k >= 2 && k % 2 === 0 && a < dragTo(k / 2 - 1);
        if (k >= 2 * RANKS) f = GROUND_LAST;
        else if (dragging) f = GROUND_SAG[GROUND_AT[k - 1]!]!;
        else {
          f = GROUND_AT[Math.max(0, k)]!;
          if (k % 2 === 1 && a >= call(k + 1) - SAG) f = GROUND_SAG[f] ?? f;
        }
        alpha = 0.6 * (1 - ramp(a, dragTo(RANKS - 1), dragTo(RANKS - 1) + 0.12));
        ahead = alpha;
      }
      if (alpha > 0.02) out.push({ anim: 'centipede.drill.ground', f, x: spotX(q, off), y: floorAt(q, off), flip, alpha });
      const fa = AHEAD_AT[Math.min(MARCH, off)]!;
      if (fa >= 0 && ahead > 0.02) out.push({ anim: 'centipede.drill.ground', f: fa, x: spotX(q, off + 5), y: floorAt(q, off + 5), flip, alpha: ahead });
    }
    // This rank has fallen out: the first rank draws it.
    if (k >= 2 * i + 2) return out;
    const tw = (j: number, n: number): number => (((Math.floor(a * 7 + roll(s.p * 97 + i, j) * 4 + n) % 4) + 4) % 4);
    /** A hanging leg's frame: rimmed when it can hurt, dull and cool when it hangs out of reach. */
    const hang = (j: number, tier: number, rim: boolean): number => (rim ? 4 + tw(j, 0) : tier >= 2 ? 9 + tw(j, 0) : tw(j, 0));
    const tier = tierAt(i, k);
    // Before a STEP every hanging leg lifts its knee and leans into the march: the call is seen as it comes.
    const next = call(k + 1);
    const knees = k >= 0 && k % 2 === 0 && k + 1 < 2 * RANKS && a >= next - KNEES && a < next;
    // Before a DOWN that drags, the planted rank's inner legs sag into the gap: going limp, about to fall out.
    const sag = k % 2 === 1 && tier === 0 && a >= next - SAG && a < next ? ramp(a, next - SAG, next - SAG / 2) : 0;
    for (let j = 0; j < LEGS; j++) {
      const m = off + LEG_AT[j]!;
      if (!used(q, m)) continue;
      const x = legX(q, m, tier);
      const y = floorAt(q, m) - TIER[Math.max(0, tier)]!;
      // In the warning: falling in, each in its turn, from above the screen onto its thread.
      if (a < -MOVE) {
        const start = 0.02 + i * FALL_RANK + j * FALL_LEG + roll(s.p * 31 + i, j) * 0.01;
        if (kp < start) continue;
        if (kp < start + FALL_DROP) {
          const u = (kp - start) / FALL_DROP;
          out.push({ anim: 'centipede.drill.smear', f: 0, x, y: y - 140 * (1 - ease(u)), flip });
          continue;
        }
        const v = ramp(kp, start + FALL_DROP, start + FALL_DROP + FALL_BOUNCE);
        let dy = v < 1 ? 6 * Math.sin(Math.PI * 2 * v) * (1 - v) : 0;
        if ((a >= -2 * BEAT && a < -2 * BEAT + 0.07) || (a >= -BEAT && a < -BEAT + 0.07)) dy -= COUNT_JERK;
        const white = i === 0 && a >= -MOVE - WHITE_HOT;
        out.push({ anim: 'centipede.drill.hang', f: white ? 8 : hang(j, tier, i <= 1 && kp >= RIM_FROM), x, y: y + dy, flip });
        continue;
      }
      // Moving on a call: every leg at once, nothing hurts. Only the ranks that land in reach smear; the far ones just move.
      const t0 = call(k);
      if (a < t0 + MOVE) {
        const u = (a - t0) / MOVE;
        const t0r = tierAt(i, k - 1);
        const x0 = legX(q, offAt(k - 1) + LEG_AT[j]!, t0r);
        const y0 = floorAt(q, m) - TIER[Math.max(0, t0r)]!;
        if (k % 2 === 0) {
          // DOWN: a drop, accelerating into the stamp
          const yy = y0 + (y - y0) * ease(u);
          const xx = x0 + (x - x0) * u;
          if (tier >= 2) out.push({ anim: 'centipede.drill.hang', f: hang(j, tier, false), x: xx, y: yy, flip });
          else out.push({ anim: u < 0.12 ? 'centipede.drill.hang' : 'centipede.drill.smear', f: u < 0.12 ? hang(j, t0r, t0r === 1) : 0, x: xx, y: yy, flip });
        } else {
          // STEP: knees up, a half-pace forward (the planted rank lifts its claws clear of the sand)
          const xs = x0 + (x - x0) * (1 - (1 - u) * (1 - u));
          const lift = tier === 0 ? 12 * Math.sin(Math.PI * u) : 3 * Math.sin(Math.PI * u);
          const yy = y0 + (y - y0) * u - lift;
          if (tier >= 2) out.push({ anim: 'centipede.drill.hang', f: hang(j, tier, false), x: xs, y: yy, flip });
          else out.push({ anim: 'centipede.drill.smear', f: 1, x: xs, y: yy, flip });
        }
        continue;
      }
      if (tier === 0) {
        const since = a - land(k);
        const inward = j === 1 ? way : j === 2 ? -way : 0;
        out.push({ anim: 'centipede.drill.plant', f: since < 0.15 ? frameAt(since, 20) : 3 + (frameAt(since, 12) % 2), x: x + inward * SAG_IN * sag, y: y + SAG_DOWN * sag, flip });
      } else {
        const kx = knees ? way * 2 : 0;
        out.push({ anim: 'centipede.drill.hang', f: hang(j, tier, tier === 1), x: x + kx, y: y - (knees ? KNEES_UP : 0), flip });
      }
    }
    return out;
  },
  light: (s, a) => {
    const q = s.q!;
    const i = q[0]!;
    const k = stateAt(a);
    const out: [number, number, number, number][] = [];
    if (k < 0 || k >= 2 * RANKS || tierAt(i, k) !== 0 || a < land(k)) {
      if (i === 0 && a < 0 && a >= -MOVE - WHITE_HOT)
        for (const at of LEG_AT) if (used(q, at)) out.push([spotX(q, at), floorAt(q, at) - TIER[1]! - 4, 16, 0.6]);
      return out;
    }
    for (const at of LEG_AT) {
      const m = offAt(k) + at;
      if (used(q, m)) out.push([spotX(q, m), floorAt(q, m) - 6, 20, 0.5]);
    }
    return out;
  },
  sound: {
    tell: 'rattle',
    strike: 'thud',
    more: [
      // the count: the crowd stamps the drill's tempo on the two beats before the first stamp
      { at: -2 * BEAT, sfx: 'galleryStamp' },
      { at: -BEAT, sfx: 'galleryStamp' },
      ...[1, 2, 3, 4, 5].map((k) => ({ at: land(k), sfx: 'thud' as const })),
      // every STEP call: the legs skitter a half-pace forward
      ...[1, 3, 5].map((k) => ({ at: call(k), sfx: 'skitter' as const })),
      // every DOWN that drags: the dead claws scrape wet through the gap
      ...[0, 1, 2].map((r) => ({ at: dragFrom(r), sfx: 'squelch' as const })),
      { at: lastCall + STILL, sfx: 'skitter' },
    ],
  },
  until: (s) => Math.max(call(2 * s.q![0]! + 2), dragTo(s.q![0]!)),
};
