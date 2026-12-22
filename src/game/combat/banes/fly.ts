/**
 * The Lord of Flies' bane (T-165): the way you would catch a fly. Not from the sides: from above and below. His people
 * pour down out of the dark and pack themselves into a hand hanging over you, palm down, on an arm of flies; under it
 * his amber spit wets the sand and fingertips wriggle up through it, and a thread of flies hangs in the air where the
 * two will meet. Then the hand comes down, slow and then quick, and the other comes up out of the sand under it,
 * cupped and full of flies, and they clap shut on whatever was between; the fist jerks up with it and bursts high up
 * into a cloud of flies, spit and dead flies raining onto the sand. Then he drinks. But the way you catch a fly is
 * twice: a second hand hangs to one side of you, and a third arm hangs dim behind the first hand, mirrored,
 * over the very same spot. The first fist does not burst: it goes back up into that arm, the flies pack into a hand
 * again, the spit under it is wet again, and it claps the same spot a second time.
 *
 * Keep your feet on the sand, read which side the second hand hangs, walk out of the shadow the other way and stay out:
 * the spot you left is caught again, and the side with the second hand is caught too. The hand above takes the air
 * (a jump meets it), the hand below takes the sand (standing in its spit is caught), and the two meet at the thread,
 * 24 px up. The hand above never comes lower than the thread, so under its edge, off the spit, you stand untouched;
 * dashing through either works too, and so does running past the second hand before it closes.
 *
 * What hurts is the hand above as it comes down, the hand below as it rises (in steps of 6 px, each a frame), and the
 * shut fist as it lifts, each a box where its picture is (scripts/banes/fly.mjs); the spit, the thread, the arm of flies
 * over the hand, the loose flies, the burst and the smear are only to be looked at.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, stand, type Bane, type Glyph } from '../bane.ts';

/**
 * When each catch begins to close after the first (s): the extra wait of its shot, by rage (quicker at the last). The
 * third is the first hand again: its fist goes back up into the waiting hand (AGAIN) and comes down on the same spot.
 */
const START = [
  [0, 0.6, 1.3],
  [0, 0.55, 1.2],
  [0, 0.5, 1.1],
];
/** How far the second and third catches stand from the first (px): their spit all but touches, no room to stand between. */
const OFF = 50;
/** The least room a catch keeps from a wall (px): enough that a body (8 px) stands clear of the cup on the wall side. */
const EDGE = 34;
/** Where the hands meet (px over the sand): the hand below rises to it, the hand above comes down to it. */
const MEET = 24;
/** The hand below (px): as wide as its spit, rising in steps of STEP px (fly.cup frames). */
const CUP_W = 44;
const STEP = 6;
/** The hand above (px): its hurt box, and how high its lowest edge hangs while it waits (over any jump, 42.6 + 19, and over a body on the 64 px ledge). */
const LID_W = 48;
const LID_H = 12;
const LID_HI = 86;
/** The time the hands take to close (s): the hand above comes down slow then quick; the hand below rises from CUP_AT. */
const CLOSE = 0.55;
const CUP_AT = 0.25;
/** The shut fist (px), how long it squeezes on the sand, how long it takes to lift (s) and how high (px). */
const FIST_W = 28;
const FIST_H = 40;
const SQUEEZE = 0.06;
const LIFT = 0.3;
const RISE = 60;
/** The swarm packing into the hand above as the warning begins (s), and the white-hot last of the warning (s). */
const GATHER = 0.5;
const HOT = 0.25;
/** A later catch waits dim and pulsing until this long before it closes (s), then stands firmer: next, not now. */
const PACK = 0.45;
/** How strongly a later catch shows: while it waits (dim, and at its pulses), and in the last PACK s before it closes. */
const DIM = 0.5;
const FLASH = 0.85;
const NEXT = 0.75;
/** The frames of fly.lid: waiting (0 to 3), coming down (4 to 7). */
const COOL = 0;
const LIVE = 4;
/** The first fist going back up into the hand that waits over the same spot (s): fly.gather frames REFORM on. */
const AGAIN = 0.17;
const REFORM = 4;
/** What is left after the fist bursts (s): the cloud, then the smear from SMEAR_AT on; it does not wound. */
const AFTER = 2.6;
const BURST = 1.25;
const SMEAR_AT = 0.4;
/** How high over the sand the fist bursts (px; scripts/banes/fly.mjs fly.burst C): in front of the stands, not among them. */
const BURST_Y = 64;

/** How high the lowest edge of the hand above hangs at age a (px over the sand): slow, then quick, down to MEET. */
function lidAt(a: number): number {
  const u = Math.max(0, Math.min(1, a / CLOSE));
  return Math.round(MEET + (LID_HI - MEET) * (1 - u * u));
}
/** How high the hand below has risen at age a (px): 0 until CUP_AT, then up to MEET in whole steps (its frames). */
function cupAt(a: number): number {
  return STEP * Math.ceil((MEET / STEP) * ramp(a, CUP_AT, CLOSE) - 1e-9);
}
/** How high the fist has lifted (px), b s after the hands shut: a squeeze, then a jerk up. */
function liftAt(b: number): number {
  const v = Math.max(0, Math.min(1, (b - SQUEEZE) / (LIFT - SQUEEZE)));
  return Math.round(RISE * (1 - (1 - v) ** 3));
}
/** A later catch, while it waits: dim, flashing once (the second) or twice (the third) every 0.7 s. */
function pulse(t: number, j: number): number {
  const ph = ((t % 0.7) + 0.7) % 0.7;
  for (let i = 0; i < j; i++) if (ph >= i * 0.14 && ph < i * 0.14 + 0.07) return FLASH;
  return DIM;
}

export const bane: Bane = {
  id: 'bane.fly',
  kind: 'fly',
  name: 'The way you would catch a fly',
  tell: 1,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const lo = c.l + EDGE;
    const hi = c.r - EDGE;
    const fit = (x: number): number => Math.round(Math.min(hi, Math.max(lo, x)));
    const ok = (x: number): boolean => x >= lo && x <= hi;
    const x1 = fit(c.aim);
    // The second waits on one side of you, the dice decide which (if a wall is there, on the other side), so its dim hand
    // must be read; the third is the first again, on the very same spot. Only the side away from the second hand stays clear.
    const want = roll(c.seed, 2) < 0.5 ? c.dir : -c.dir;
    const side = ok(x1 + want * OFF) ? want : -want;
    const xs = [x1, fit(x1 + side * OFF), x1];
    const w = START[rage]!;
    // Which way his people's flies twitch: only to be looked at.
    const twitch = Math.floor(roll(c.seed, 1) * 4);
    // The third is made first so that it is drawn first: its dim arm hangs behind the first hand, never over it.
    return [2, 0, 1].map((i) => {
      const x = xs[i]!;
      // q: which catch, the twitch, which way the hand above reaches (fingers toward him, away, then the first hand
      // mirrored, so two arms hang over the one spot), and for the first and third how long between their claps (s).
      return part(bane, {
        x,
        y: c.floor(x),
        wait: w[i],
        life: i === 0 ? CLOSE + LIFT : CLOSE + LIFT + AFTER,
        dmg: 1,
        ail: 'root',
        l: c.l,
        r: c.r,
        q: [i, twitch, i === 0 ? -c.dir : c.dir, i === 1 ? 0 : w[2]! - w[0]!],
      });
    });
  },
  until: () => CLOSE + LIFT,
  hurt: (s, a) => {
    if (a < 0) return [];
    const fl = s.y;
    if (a < CLOSE) {
      const lid = lidAt(a);
      const out: Box[] = [{ x: s.x - LID_W / 2, y: fl - lid - LID_H, w: LID_W, h: LID_H }];
      const cup = cupAt(a);
      if (cup > 0) out.push(stand(s.x, fl, CUP_W, cup));
      return out;
    }
    const b = a - CLOSE;
    if (b < LIFT) return [stand(s.x, fl - liftAt(b), FIST_W, FIST_H)];
    return [];
  },
  look: (s, a, t) => {
    const [j = 0, twitch = 0, face = 1, gap = 0] = s.q ?? [];
    const cx = s.x;
    const fl = s.y;
    const flip = face < 0;
    const out: Glyph[] = [];
    const seethe = (fps: number): number => frameAt(t, fps) + twitch;
    if (a < 0 && j === 2 && gap > 0) {
      // The first hand again. Until the first fist is done, a dim second arm hangs mirrored over the first hand, its
      // palm on the same spot, pulsing twice: this spot is caught twice. Then the first fist goes back up into it, the
      // flies pack again, the spit under it is wet again, and it hangs hot over the spot as the first did.
      const r = a + gap - CLOSE - LIFT;
      if (r < 0) {
        const since = a + s.wait;
        if (since < GATHER) out.push({ anim: 'fly.gather', f: frameAt(since, 12), x: cx, y: fl - LID_HI, flip, alpha: NEXT });
        else out.push({ anim: 'fly.lid', f: COOL + (seethe(12) % 4), x: cx, y: fl - LID_HI, flip, alpha: pulse(t, j) });
        return out;
      }
      const wet = ramp(r, 0, AGAIN);
      out.push({ anim: 'fly.mark', f: seethe(8), x: cx, y: fl, flip, alpha: 0.4 + 0.6 * wet });
      out.push({ anim: 'fly.seam', f: seethe(8), x: cx, y: fl - MEET, alpha: 0.3 + 0.55 * wet });
      if (r < AGAIN) out.push({ anim: 'fly.gather', f: REFORM + frameAt(r, 12), x: cx, y: fl - LID_HI, flip });
      else out.push({ anim: 'fly.lid', f: (a > -HOT ? LIVE : COOL) + (seethe(12) % 4), x: cx, y: fl - LID_HI, flip });
      return out;
    }
    if (a < 0) {
      // The warning: the swarm pours down and packs into the hand above; the spit wets the sand under it and the
      // fingertips of the hand below wriggle up through it; the thread hangs where they will meet. All of it brightens
      // toward the catch, white-hot in its last quarter second. A later catch hangs dim, pulsing its number, then firmer
      // (but never hot) in its last PACK s: next, not now.
      const k = 1 + a / s.wait;
      const since = a + s.wait;
      const waiting = j > 0 && a < -PACK;
      const ghost = waiting ? pulse(t, j) : j > 0 ? NEXT : 1;
      const mk = j > 0 ? (waiting ? 0.6 * ghost : 0.65 + 0.3 * ramp(a, -PACK, 0)) : 0.6 + 0.4 * k;
      out.push({ anim: 'fly.mark', f: seethe(8), x: cx, y: fl, flip, alpha: mk });
      out.push({ anim: 'fly.seam', f: seethe(8), x: cx, y: fl - MEET, alpha: (j > 0 ? 0.6 : 0.35 + 0.5 * k) * ghost });
      if (since < GATHER) {
        // Every catch's swarm pours in and packs at once as the warning begins.
        out.push({ anim: 'fly.gather', f: frameAt(since, 12), x: cx, y: fl - LID_HI, flip, alpha: j > 0 ? Math.max(ghost, NEXT) : 1 });
      } else {
        const f = (j === 0 && a > -HOT ? LIVE : COOL) + (seethe(12) % 4);
        out.push({ anim: 'fly.lid', f, x: cx, y: fl - LID_HI, flip, alpha: ghost });
      }
      return out;
    }
    if (a < CLOSE) {
      // The catch: the hand above comes down, hot; the hand below breaks the sand and rises to meet it.
      const cup = cupAt(a);
      const dry = 1 - ramp(a, CUP_AT, CUP_AT + 0.12);
      if (dry > 0) out.push({ anim: 'fly.mark', f: seethe(8), x: cx, y: fl, flip, alpha: dry });
      out.push({ anim: 'fly.seam', f: seethe(12), x: cx, y: fl - MEET, alpha: 0.85 });
      out.push({ anim: 'fly.lid', f: LIVE + (seethe(16) % 4), x: cx, y: fl - lidAt(a), flip });
      if (cup > 0) out.push({ anim: 'fly.cup', f: (cup / STEP - 1) * 2 + (seethe(16) % 2), x: cx, y: fl, flip });
      return out;
    }
    const b = a - CLOSE;
    if (b < LIFT) {
      // Shut: a white seam where the hands meet, spit and flies squeezed out sideways; the fist squeezes, then jerks up.
      out.push({ anim: 'fly.fist', f: seethe(16), x: cx, y: fl - liftAt(b), front: true });
      if (b < 0.25) out.push({ anim: 'fly.clap', f: frameAt(b, 24), x: cx, y: fl - MEET, front: true });
      return out;
    }
    // After: high up, the fist bursts into a cloud that thins; spit and dead flies rain onto a sticky smear.
    const e = b - LIFT;
    if (e < BURST) out.push({ anim: 'fly.burst', f: frameAt(e, 8), x: cx, y: fl });
    if (e >= SMEAR_AT) out.push({ anim: 'fly.smear', f: Math.min(5, frameAt(e - SMEAR_AT, 3)), x: cx, y: fl, alpha: 1 - ramp(e, AFTER - 0.6, AFTER) });
    return out;
  },
  light: (s, a) => {
    const fl = s.y;
    if (a < 0) {
      // A later catch's light stays low while it waits: the hands that close now are the bright ones.
      const [j = 0, , , gap = 0] = s.q ?? [];
      const low = j === 2 && gap > 0 ? a + gap < CLOSE + LIFT : j > 0 && a < -PACK;
      const k = (1 + a / s.wait) * (low ? 0.5 : 1);
      return [
        [s.x, fl - LID_HI - 6, 30, 0.15 + 0.3 * k],
        [s.x, fl - 4, 24, 0.1 + 0.3 * k],
      ];
    }
    if (a < CLOSE) {
      return [
        [s.x, fl - lidAt(a) - 6, 32, 0.8],
        [s.x, fl - Math.max(4, cupAt(a) / 2), 26, 0.3 + 0.5 * (cupAt(a) / MEET)],
      ];
    }
    const b = a - CLOSE;
    if (b < LIFT) return [[s.x, fl - liftAt(b) - 20, 44, b < 0.08 ? 0.9 : 0.55]];
    const e = b - LIFT;
    return [[s.x, fl - BURST_Y + Math.min(BURST_Y, e * 60), 56, 0.45 * (1 - ramp(e, 0.2, 1.6))]];
  },
  // 'buzz' only ever means a catch is coming; the hands setting off skitter, the clap squelches, the fist bursting chirrs.
  sound: { tell: 'buzz', strike: 'skitter', more: [{ at: CLOSE, sfx: 'squelch' }, { at: CLOSE + LIFT, sfx: 'chirr' }] },
};
