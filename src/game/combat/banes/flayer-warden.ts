/**
 * He takes your measure (T-165), the bane of the Headsman, the hangmen's hangman, who measures every drop. He drives two
 * iron hook-posts into the sand, strings a hangman's rope between them over your head and slings on it a strip flayed
 * from the last one he measured. It inches along the rope like a measuring worm: at every step its tail slides up to its
 * head and the wet slack sags into a noose that hangs to the sand, then the head lunges on and the noose snaps up flat.
 *
 * What hurts: the strip itself, wherever it is drawn. Lying flat it is over your head and only a jump meets it; the
 * noose, while it hangs, takes whoever stands under its knot. The rope, the posts, the knots, the blood and the rind it
 * leaves are only to be looked at.
 *
 * The way through: the knots tied into the rope show where each noose will drop, and light in the order it reaches them.
 * Be past its last knot, or behind where it began, or wait beside a noose and walk under the strip as it snaps up; a
 * dash goes through it. With room behind you it comes from behind and drives you toward his cleaver; cornered, it comes
 * from him and measures you against the wall.
 *
 * Its pictures are scripts/banes/flayer-warden.mjs, which keeps LEN, STEP, NOOSE_X and the strip's nine poses alike with
 * POSES here (each pose's boxes are what that picture shows, measured).
 */
import type { Shot } from '../arts.ts';
import type { Box } from '../types.ts';
import { frameAt, part, ramp, type Bane, type Glyph } from '../bane.ts';

// ── Tuning knobs ──
/**
 * How high over the sand the rope hangs (px): the flat strip hangs from it, 35 to 46 px up. A wanderer stands 19 high and
 * jumps 42. It runs clear of the Colosseum's ledges, whose tops are 32 px up (low) and 64 (high): the rope and the flat
 * strip lie in the open wall between them, and a wanderer on a low ledge stands visibly in the strip's way, not clipped
 * by its edge. The .mjs keeps the same number (SAND).
 */
const ROPE = 44;
/** The strip lying flat: how far its tail is behind its head (px), as drawn. */
const LEN = 40;
/** How far its head lunges at a step (px): the knots, and the nooses, are this far apart. */
const STEP = 28;
/** Where a noose hangs, behind the head (px): its knot. */
const NOOSE_X = -6;
/** How many nooses it drops before it lets go: one under each knot. */
const STEPS = 4;
/** One step (s): gather, noose, lunge, rest. You run 92 px/s; it gets on at STEP / GAIT, 50. */
const GAIT = 0.56;
/** The shares of a step at which it changes pose: the slack sags (1), hangs half way (2), drops as a noose (3), hangs (4), the head lunges and snaps it up (5, the hero frame), whips flat (6), drips (7, 8), lies still (0). */
const PHASE = [0, 0.08, 0.18, 0.3, 0.46, 0.52, 0.62, 0.74, 0.86] as const;
/** The share of a step from which it lies still (pose 0). */
const STILL = PHASE[8];
/** The share of a step at which the head has lunged and the noose is up: on the last step it lets go of the rope then. */
const SNAP = PHASE[5];
/** The share of a step at which the noose begins to fly up: its wet snap and its sound, and its knot goes dark. */
const WHIP = PHASE[4];
/** Where its first noose drops: this far from you, on the side it comes from (px). Its third drops where you stood. */
const LEAD = 2 * STEP;
/** How many strips, by rage (0, 1, 2). */
const COUNT = [1, 2, 2] as const;
/** How far behind the first the second follows (px): two steps, so its knots fall on the first one's. */
const GAP = 2 * STEP;
/** The second strip sets out this long after the first (s), by rage: in rage 2 half a step, so one noose hangs while the other lunges. */
const LAG = [0.2, 0.2, 0.28] as const;
/** The posts stand this far past the strips' tails and past their last heads (px), and no nearer a wall than EDGE. */
const POST_BACK = 6;
const POST_FRONT = 16;
const EDGE = 4;
/** How long what it leaves is seen after the last noose lets go (s): the rind, the spots, the rusting posts. Harmless. */
const AFTER = 2.8;
/** After the last strip lets go (s): the posts rust (frame 3), lean in after the slack rope (4), lie in the sand (5). */
const T_RUST = 0.5;
const T_LEAN = 0.8;
const T_DOWN = 1.0;
/** Where a leaning post's hook holds the rope on frame 4: this far in from its foot, this high over the sand (px); the .mjs's POST_H and LEAN4. */
const LEAN_IN = 35;
const LEAN_UP = 28;
/** The rind, after it lets go (s): when each of its frames shows. It slaps down, curls, twitches three times, crumbles. */
const RIND: readonly (readonly [number, number])[] = [[0, 0], [0.12, 1], [0.24, 2], [0.36, 3], [0.5, 4], [0.62, 5], [0.76, 4], [0.88, 3], [1.02, 4], [1.14, 5], [1.4, 6], [1.7, 7]];
/** How high the rind lets go from (its pivot over the sand, px), and how long it takes to fall. */
const RIND_UP = 21;
const RIND_FALL = 0.16;
/** The shares of its warning at which the far post bites, the near post bites, the rope snaps taut, the strip is slung on, the knots are tied, the first knot lights and the last, they all flare, and the strip draws its head back. */
const T_POST = 0.0;
const T_POST2 = 0.05;
const T_ROPE = 0.1;
const T_KNOTS = 0.13;
const T_STRIP = 0.18;
const T_LIT = [0.22, 0.62] as const;
const T_FLARE = 0.88;
const T_COIL = 0.86;
/** One tile of the rope (px), as wide as its picture. */
const TILE = 64;

type Rect = readonly [number, number, number, number];
/**
 * The strip's nine poses, as its pictures draw them: how far its head is past where the step began (px), and where it
 * hurts, as boxes [left, right, top, bottom] in the picture's own px (the head at 0, facing right; the rope at y 0).
 */
const POSES: readonly { on: number; boxes: readonly Rect[] }[] = [
  { on: STEP, boxes: [[-40, 2, -2, 9]] },
  { on: 0, boxes: [[-34, -27, -2, 3], [-7, 2, -2, 3], [-34, 2, 3, 8], [-31, -6, 8, 11]] },
  { on: 0, boxes: [[-23, -16, -2, 8], [-8, 1, -2, 8], [-21, -2, 8, 10], [-19, -4, 10, 12]] },
  { on: 0, boxes: [[-15, -8, -2, 8], [-5, 3, -2, 8], [-12, -1, 8, 29], [-14, 1, 29, 39]] },
  { on: 0, boxes: [[-15, -8, -2, 8], [-5, 3, -2, 8], [-12, -1, 8, 27], [-15, 2, 27, 38]] },
  { on: STEP / 2, boxes: [[-29, -21, -2, 4], [-12, 2, -2, 4], [-29, 0, 4, 8], [-27, -10, 8, 10], [-26, -18, 10, 14]] },
  { on: STEP, boxes: [[-40, 2, -1, 9]] },
  { on: STEP, boxes: [[-40, 2, -2, 9]] },
  { on: STEP, boxes: [[-40, 2, -2, 9]] },
];

const K = 'flayer-warden.';

/** Its numbers: q = [the way it crawls, its nooses, which strip it is, the rope's left end, its right end, when the last strip lets go (its own age)]. */
const read = (s: Shot) => {
  const [m = 1, steps = STEPS, idx = 0, x0 = s.x, x1 = s.x, done = 0] = s.q ?? [];
  // It lets go as its last noose would snap up.
  const last = (steps - 1 + SNAP) * GAIT;
  return { m, steps, idx, x0, x1, done, last, ry: s.y - ROPE };
};

/** Its pose at age a (0 to its letting go): which picture, and where its head is. */
function pose(s: Shot, a: number): { f: number; hx: number } {
  const { m, steps } = read(s);
  const i = Math.max(0, Math.min(steps - 1, Math.floor(a / GAIT)));
  const u = Math.max(0, a / GAIT - i);
  let f = 0;
  for (let j = 1; j < PHASE.length; j++) if (u >= PHASE[j - 1]!) f = j;
  if (u >= STILL) f = 0;
  return { f, hx: s.x + m * (i * STEP + POSES[f]!.on) };
}

/** A box of the picture placed in the world at (x, y), mirrored about its pivot as the sprite is when it crawls left. */
const place = ([l, r, t, b]: Rect, x: number, y: number, flip: boolean): Box => ({ x: flip ? x - r : x + l, y: y + t, w: r - l, h: b - t });

/** Where a noose hangs: the knot over it (px). */
const knotAt = (s: Shot, i: number): number => s.x + read(s).m * (i * STEP + NOOSE_X);

export const bane: Bane = {
  id: 'bane.flayer-warden',
  kind: 'flayer-warden',
  name: 'He takes your measure',
  tell: 1,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const lo = c.l + EDGE;
    const hi = c.r - EDGE;
    const aim = Math.max(lo, Math.min(hi, c.aim));
    let n: number = COUNT[rage]!;
    const gap = GAP;
    const lag = LAG[rage]!;
    /** From the far post to the first head, and from the first head to the near post. */
    const back = (k: number): number => LEN + POST_BACK + gap * (k - 1);
    let steps = STEPS;
    const front = (): number => (steps - 1) * STEP + POST_FRONT;
    while (steps > 1 && back(1) + front() > hi - lo) steps--;
    // With room behind you it comes from behind, toward him; cornered, it comes from him, toward the wall.
    const behind = c.dir > 0 ? hi - aim : aim - lo;
    const before = c.dir > 0 ? aim - lo : hi - aim;
    let m = -c.dir;
    const reach = (k: number): number => LEAD + NOOSE_X + back(k);
    if (behind < reach(1)) m = c.dir;
    while (n > 1 && (back(n) + front() > hi - lo || (m === -c.dir ? behind : before) < reach(n))) n--;
    // Its first head: its first knot LEAD from you; then held between the walls, posts and all.
    let h0 = aim - m * (LEAD + NOOSE_X);
    const least = m > 0 ? lo + back(n) : lo + front();
    const most = m > 0 ? hi - front() : hi - back(n);
    h0 = Math.round(Math.max(least, Math.min(Math.max(least, most), h0)));
    const y = c.floor(aim);
    const x0 = m > 0 ? h0 - back(n) : h0 - front();
    const x1 = m > 0 ? h0 + front() : h0 + back(n);
    const live = (steps - 1 + SNAP) * GAIT;
    const done = (n - 1) * lag + live;
    const out: Shot[] = [];
    for (let k = 0; k < n; k++) {
      const wait = k * lag;
      out.push(part(bane, { x: h0 - m * gap * k, y, wait, life: (k ? live : done) + AFTER, q: [m, steps, k, x0, x1, done - wait] }));
    }
    return out;
  },
  until: (s) => read(s).last,
  hurt: (s, a) => {
    const { m, last, ry } = read(s);
    if (a >= last) return [];
    const { f, hx } = pose(s, a);
    return POSES[f]!.boxes.map((b) => place(b, hx, ry, m < 0));
  },
  look: (s, a) => {
    const { m, steps, idx, x0, x1, done, last, ry } = read(s);
    const flip = m < 0;
    const out: Glyph[] = [];
    const k = a < 0 ? Math.max(0, Math.min(1, 1 + a / s.wait)) : 1;
    const fade = 1 - ramp(a, s.life - 0.5, s.life);
    /** Since the last strip let go (s): the posts rust, lean in after the slack rope and lie in the sand with it. */
    const since = a - done;
    /** The posts' frame: driven in during the warning, then standing, rusting, leaning in, down. */
    const pf = since < T_RUST ? 2 : since < T_LEAN ? 3 : since < T_DOWN ? 4 : 5;
    /** The rope fades out where it lies in the sand. */
    const gone = 1 - ramp(since, T_DOWN + 0.6, T_DOWN + 1.2);
    if (idx === 0) {
      // The posts and the rope, the first strip's to show: driven in, strung, and after the last strip rusting, toppling, gone.
      const far = m > 0 ? x0 : x1;
      const near = m > 0 ? x1 : x0;
      for (const [x, from] of [[far, T_POST], [near, T_POST2]] as const) {
        if (k < from) continue;
        const f = a < 0 ? (k < from + 0.05 ? 0 : k < from + 0.11 ? 1 : 2) : pf;
        out.push({ anim: `${K}post`, f, x, y: s.y, flip: x === x1, alpha: fade });
        // Sparks and sand as it bites.
        const bit = (k - from) * s.wait;
        if (a < 0 && bit < 0.3) out.push({ anim: `${K}bite`, f: frameAt(bit, 20), x, y: s.y });
      }
      if (k >= T_ROPE && gone > 0) {
        // Strung between the hooks; as the posts lean in it comes down and in with their hooks; then it lies in the sand
        // from foot to foot, under the fallen posts.
        const inset = pf === 4 ? LEAN_IN : 0;
        const ra = x0 + inset;
        const span = x1 - inset - ra;
        const tiles = Math.max(1, Math.ceil(span / TILE));
        const y = pf <= 3 ? ry : pf === 4 ? s.y - LEAN_UP : s.y - 2;
        // It twangs as it snaps taut, and each time a noose snaps up; slack once the strip has let go.
        const beat = a < 0 ? (k - T_ROPE) * s.wait : (((a / GAIT) % 1) - WHIP) * GAIT;
        const twang = a < last + 0.1 && beat >= 0 && beat < 0.14 && frameAt(beat, 20) % 2 === 0;
        for (let i = 0; i < tiles; i++)
          out.push({ anim: `${K}rope`, f: twang || pf >= 3 ? 1 : 0, x: ra + Math.min(i * TILE, Math.max(0, span - TILE)), y: y + (pf === 3 ? 1 : 0), alpha: gone });
      }
    }
    if (a < 0) {
      // Its warning: the knots tied where each noose will drop, lighting in the order it reaches them, then all flaring; the strip slung on, twitching.
      if (k >= T_KNOTS) {
        const lit = k < T_LIT[0] ? 0 : Math.min(STEPS, 1 + Math.floor(ramp(k, T_LIT[0], T_LIT[1]) * (STEPS - 1) + 1e-9));
        const f = k >= T_FLARE && frameAt(a, 12) % 2 === 0 ? 5 : lit;
        out.push({ anim: `${K}knots`, f, x: knotAt(s, 0), y: ry, flip, alpha: 0.7 + 0.3 * ramp(k, T_KNOTS, T_KNOTS + 0.06) });
      }
      if (k >= T_STRIP) {
        const t = (k - T_STRIP) * s.wait;
        out.push({ anim: `${K}twitch`, f: k >= T_COIL ? 3 : frameAt(t, 9) % 3, x: s.x, y: ry - 5 * (1 - ramp(t, 0, 0.07)), flip });
      }
      return out;
    }
    // The knots: each goes dark as its noose lets go of it, its drops on the sand under it; then the spots soak in.
    const passed = Math.min(steps, Math.floor(a / GAIT + 1 - WHIP + 1e-9));
    const soak = a - last;
    // The knots go with the rope as it comes down; the spots under them stay, soak in and leave a dark stain.
    const kf = since < T_LEAN ? (passed ? 5 + passed : 4) : since < T_LEAN + 0.7 ? 10 : since < T_LEAN + 1.4 ? 11 : 12;
    out.push({ anim: `${K}knots`, f: kf, x: knotAt(s, 0), y: ry, flip, alpha: since < T_LEAN ? 1 - 0.4 * ramp(since, T_LEAN - 0.2, T_LEAN) : fade });
    if (a < last) {
      const { f, hx } = pose(s, a);
      out.push({ anim: `${K}strip`, f, x: hx, y: ry, flip });
    } else {
      // It lets go: the noose drops to the sand, curls like a shed rind, twitches three times and crumbles.
      const fall = ramp(soak, 0, RIND_FALL);
      let rf = 0;
      for (const [at, f] of RIND) if (soak >= at) rf = f;
      out.push({ anim: `${K}rind`, f: rf, x: knotAt(s, steps - 1), y: s.y - RIND_UP * (1 - fall * fall), flip, alpha: fade });
    }
    // The wet snap under a knot as its noose flies up.
    for (let i = 0; i < steps - 1; i++) {
      const t = a - (i + WHIP) * GAIT;
      if (t >= 0 && t < 0.3) out.push({ anim: `${K}snap`, f: frameAt(t, 20), x: knotAt(s, i), y: ry, flip });
    }
    return out;
  },
  light: (s, a) => {
    const { last, ry } = read(s);
    if (a >= last) return [];
    if (a < 0) return [[s.x, ry + 6, 40, 0.25 + 0.4 * Math.max(0, 1 + a / s.wait)]];
    const { f, hx } = pose(s, a);
    return [[hx, ry + (f === 3 || f === 4 ? 26 : 8), f === 5 ? 56 : 40, f === 5 ? 0.9 : f === 3 || f === 4 ? 0.7 : 0.45]];
  },
  // The posts ring as they bite; the rope rattles taut as the strip first takes its weight on it; every noose snaps up
  // wet; the last one slaps onto the sand as it lets go; the posts go over in a crumble of rust.
  sound: {
    tell: 'metal',
    strike: 'rattle',
    more: [
      ...[0, 1, 2].map((i) => ({ at: (i + WHIP) * GAIT, sfx: 'squelch' as const })),
      { at: (STEPS - 1 + SNAP) * GAIT + RIND_FALL, sfx: 'thud' as const },
      { at: (STEPS - 1 + SNAP) * GAIT + T_LEAN, sfx: 'crumble' as const },
    ],
  },
};
