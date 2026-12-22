/**
 * The Drowned Bride's bane (T-165): the first dance. Her reflection steps up out of the wet sand with the groom the water
 * gave her, a drowned man in a rotted suit, and the two waltz toward you and past you. They swing apart and come
 * together on every turn; only as they pass through each other is there a body's width of room. Wait for the turn and
 * dash through it, or back away ahead of them. On the last pass he dips her and they pour back into the sand, and the
 * sand keeps their footprints a while.
 *
 * The shape: two boxes, her double and the groom, standing on the sand at middle ± swing·cos(turn), the middle drifting
 * toward and past you. Its pictures are scripts/banes/bride.mjs.
 */
import type { Shot } from '../arts.ts';
import type { Box } from '../types.ts';
import { part, ramp, stand, type Bane, type Glyph } from '../bane.ts';

/** One whole turn of the waltz (s), a bar of three beats: they pass through each other twice in it, and that is the way through. */
const TURN = 1.2;
/** How long they dance once the warning is over (s): a turn and three quarters, so it ends as they pass a fourth time. */
const DANCE = TURN * 1.75;
/** The end, harmless: he holds her in the dip (s), they pour into the sand (s), and the black pool they leave, with a lily on it, fades (s). */
const DIP_HOLD = 0.3;
const POUR = 0.5;
const POOL = 1.3;
/** How long the wet trail stays after the dance (s), harmless: the dip and pour first, then the prints sink. */
const AFTER = 2.3;
/** Where the couple rises: this far short of you toward the Bride, after taking NEAR off the gap between you (px). */
const REACH = [30, 72] as const;
const NEAR = 26;
/** How fast the couple drifts toward you and past you, by rage (px/s). You run 92. */
const SPEED = [52, 56, 60] as const;
/** How far each dancer swings out from the middle at the widest, by rage (px). */
const SWING = [22, 24, 26] as const;
/** Each dancer's hurt box (px): a body's width, and taller than any jump. */
const BODY_W = 12;
const BODY_H = 44;
/** The middle of the couple keeps this far, past the swing, from either wall (px). */
const MARGIN = 8;
/** The trail of footprints (the warning) runs this far past where the boxes reach, at either end (px). */
const LANE_PAD = 8;
/** One tile of the footprint trail (px), as wide as its picture. */
const TILE = 32;
/** The share of the warning after which the couple rises out of the sand to bow: early, so their height is the first thing read. */
const RISE = 0.12;
/** Their see-through while they rise and bow (harmless, so never solid): from the first to the second, reached at RISE_FULL of the warning. */
const GHOST = [0.35, 0.62] as const;
const RISE_FULL = 0.6;
/** The count-in: three drips land on the place they rise from, on the waltz's beat, so the third lands as the dance begins (in beats before age 0). */
const DRIPS = [2, 1, 0] as const;
/** How long a drip takes to fall, and to splash (s). */
const DRIP_FALL = 0.2;
const DRIP_SPLASH = 0.2;
/** Either side of a pass (rad of the turn) the two show as one column with a hot rim, by rage: the wider swing at rage 2 merges for less of the turn. */
const PASS = [0.5, 0.45, 0.4] as const;
/** How long the water and bile flung off at the end of a swing show (s), how opaque, and the frames of its picture. */
const FLING = 0.3;
const FLING_ALPHA = 0.7;
const FLING_FRAMES = 8;
/** The footprints print from the couple's end of the trail to the far end between these shares of the warning. */
const PRINT = [0.02, 0.2] as const;
/** After a footprint is printed, how much further into the warning (as a share of it) it splashes (frame 0), and until it is lit. */
const SPLASH = 0.04;
const LIT = 0.08;
/** As the dance begins each foot prints a fresh splash for this long (s); the splash stands this far into a trail tile (px). */
const STEP_OFF = 0.12;
const STEP_AT = 21;
/** The drowned feeling up through a spent print: the frames it goes through, and how long each shows (s). */
const GROPE = [4, 5, 6, 5] as const;
const GROPE_STEP = 0.2;
/** In the dip she is carried this far on past him (px), so that she lies back over his arm. */
const DIP = 7;
/** Between two floor samples (px): the ground is read once, all along the trail. */
const SAMPLE = 16;

/** q: [way, swing, speed, lowest middle, highest middle, where the middle stops, first sample's x, pass (rad), floors...]. */
const way = (s: Shot): number => s.q![0]!;
const swing = (s: Shot): number => s.q![1]!;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** The middle of the couple at age a. */
const middle = (s: Shot, a: number): number => clamp(s.x + way(s) * s.q![2]! * clamp(a, 0, DANCE), s.q![3]!, s.q![4]!);
/** How far round the waltz has turned at age a (rad). */
const turned = (a: number): number => (2 * Math.PI * clamp(a, 0, DANCE)) / TURN;
/** Where her double and the groom stand at age a. */
function dancers(s: Shot, a: number): [double: number, groom: number] {
  const m = middle(s, a);
  const d = way(s) * swing(s) * Math.cos(turned(a));
  return [m + d, m - d];
}
/** The ground under x, from the samples make() took. */
function ground(s: Shot, x: number): number {
  const q = s.q!;
  return q[8 + clamp(Math.round((x - q[6]!) / SAMPLE), 0, q.length - 9)]!;
}
/** The footprint trail: where it starts and how long it runs (in the couple's way). */
function lane(s: Shot): { from: number; len: number } {
  const w = way(s);
  const pad = swing(s) + BODY_W / 2 + LANE_PAD;
  return { from: s.x - w * pad, len: Math.abs(s.q![5]! - s.x) + 2 * pad };
}
/** Where the tiles of the trail start along it: the first at its start, the last ending at its end. */
function tiles(len: number): number[] {
  const n = Math.max(2, Math.ceil(len / TILE));
  return Array.from({ length: n }, (_, i) => (i * (len - TILE)) / (n - 1));
}

export const bane: Bane = {
  id: 'bane.bride',
  kind: 'bride',
  name: 'The first dance',
  tell: 1,
  make: (c) => {
    const w = c.dir;
    const k = clamp(Math.round(c.rage), 0, 2);
    const rho = SWING[k];
    const lo = c.l + rho + MARGIN;
    const hi = c.r - rho - MARGIN;
    const x0 = clamp(c.aim - w * clamp(Math.abs(c.aim - c.x) - NEAR, REACH[0], REACH[1]), lo, hi);
    const x1 = clamp(x0 + w * SPEED[k] * DANCE, lo, hi);
    const pad = rho + BODY_W / 2 + LANE_PAD;
    const first = Math.min(x0, x1) - pad;
    const floors = Array.from({ length: Math.ceil((Math.abs(x1 - x0) + 2 * pad) / SAMPLE) + 1 }, (_, i) => c.floor(first + i * SAMPLE));
    return [part(bane, { x: x0, y: c.floor(x0), life: DANCE + AFTER, ail: 'mire', q: [w, rho, SPEED[k], lo, hi, x1, first, PASS[k], ...floors] })];
  },
  hurt: (s, a) => {
    if (a < 0 || a > DANCE) return [];
    return dancers(s, a).map((x): Box => stand(x, ground(s, x), BODY_W, BODY_H));
  },
  until: () => DANCE,
  look: (s, a, t) => {
    const out: Glyph[] = [];
    const w = way(s);
    const flip = w < 0;
    const k = a < 0 ? 1 + a / s.wait : 1;
    const beat = TURN / 3;
    const fade = clamp((DANCE + AFTER - a) / 0.7, 0, 1);

    // The trail: printed along their whole path in the warning, step by step as if by feet no one can see; ahead of them
    // it pulses on the beat, and where they have gone by it lies wet, the drowned feeling up through it.
    const { from, len } = lane(s);
    const travel = Math.abs(s.q![5]! - s.x);
    const starts = tiles(len);
    starts.forEach((p, i) => {
      const at = PRINT[0] + ((PRINT[1] - PRINT[0]) * i) / (starts.length - 1);
      if (k < at) return;
      const x = from + w * p;
      let f: number;
      if (a < 0) f = k < at + SPLASH ? 0 : k < at + LIT ? 1 : 2 + (Math.floor(t * (5 + 7 * k)) & 1);
      else {
        // A tile is spent once the trailing dancer's box is past its far end, or once the dance is over.
        const behind = p + TILE - LANE_PAD;
        const spent = behind <= travel ? Math.min(behind / s.q![2]!, DANCE + 0.1) : DANCE + 0.1;
        // On the first beat the whole lane flares as they step off.
        f = a < beat ? 2 : a < spent ? 2 + (Math.floor(a / (beat / 2)) & 1) : GROPE[(Math.floor((a - spent) / GROPE_STEP) + (i % 2) * 2) % 4]!;
        if (a > DANCE + AFTER - 0.7) f = 7;
      }
      out.push({ anim: 'bride.lane', f, x, y: ground(s, x + (w * TILE) / 2), flip, alpha: fade });
    });

    // The count-in: one, two, three drips onto the place they will rise from.
    for (const d of DRIPS) {
      const land = -d * beat;
      if (a >= land - DRIP_FALL && a < land + DRIP_SPLASH) out.push({ anim: 'bride.drip', f: Math.floor(((a - land + DRIP_FALL) / (DRIP_FALL + DRIP_SPLASH)) * 6), x: s.x, y: s.y, flip });
    }

    // The two of them: risen and bowing in the warning, turning in the dance, dipped and poured away together after it.
    const [xd, xg] = dancers(s, a);
    const th = turned(a);
    if (a < 0) {
      if (k >= RISE) {
        // Half-risen, then bowing: tall at once, so the height of what comes is read first, but never solid while harmless.
        const f = Math.min(2, Math.floor(((k - RISE) / (RISE_FULL - RISE)) * 3));
        const alpha = GHOST[0] + (GHOST[1] - GHOST[0]) * ramp(k, RISE, RISE_FULL);
        out.push({ anim: 'bride.groom', f, x: xg, y: ground(s, xg), flip, alpha }, { anim: 'bride.double', f, x: xd, y: ground(s, xd), flip, alpha });
      }
    } else if (a <= DANCE + POUR + POOL) {
      const gone = a - DANCE - POUR;
      const f = a <= DANCE ? 3 + (Math.round((th / (2 * Math.PI)) * 8) % 8) : a < DANCE + DIP_HOLD ? 11 : a < DANCE + POUR ? 12 : 13;
      const alpha = gone > 0 ? 1 - (gone / POOL) ** 2 : 1;
      // The one on the near side of the turn is drawn over the other; in the dip she lies over his arm.
      const near = a > DANCE || Math.sin(th) >= 0;
      const dip = a > DANCE ? w * DIP : 0;
      const g: Glyph = { anim: 'bride.groom', f, x: xg, y: ground(s, xg), flip, alpha };
      const d: Glyph = { anim: 'bride.double', f, x: xd + dip, y: ground(s, xd + dip), flip, alpha };
      out.push(...(near ? [g, d] : [d, g]));
    }

    // They step off together: each foot prints a fresh splash.
    if (a >= 0 && a < STEP_OFF)
      for (const x of [xd, xg]) out.push({ anim: 'bride.lane', f: 0, x: x - w * STEP_AT, y: ground(s, x), flip });
    if (a >= 0 && a <= DANCE) {
      // Each swing out flings the water and the groom's bile off them, and plants a foot in a black puddle.
      const m = Math.floor(th / Math.PI);
      const at = (m * TURN) / 2;
      if (m >= 1 && a - at < FLING) {
        const f = Math.floor(((a - at) / FLING) * FLING_FRAMES);
        const [pd, pg] = dancers(s, at);
        const outward = w * (m % 2 ? -1 : 1);
        out.push({ anim: 'bride.fling', f, x: pd, y: ground(s, pd), flip: outward < 0, alpha: FLING_ALPHA }, { anim: 'bride.fling', f, x: pg, y: ground(s, pg), flip: outward > 0, alpha: FLING_ALPHA });
      }
      // As they pass through each other: one dark column with a white-hot rim; on the first, the skull behind her veil.
      const n = Math.round((th - Math.PI / 2) / Math.PI);
      const off = th - (Math.PI / 2 + n * Math.PI);
      const pass = s.q![7]!;
      if (n >= 0 && Math.abs(off) < pass) {
        const u = Math.min(4, Math.floor(((off + pass) / (2 * pass)) * 5));
        const m2 = middle(s, a);
        out.push({ anim: 'bride.pass', f: n === 0 || u !== 1 ? u : 2, x: m2, y: ground(s, m2), flip: n % 2 === 1 ? !flip : flip });
      }
    }
    return out;
  },
  light: (s, a) => {
    if (a < 0) return [[s.x, s.y - 12, 44, 0.25 + 0.5 * (1 + a / s.wait)]];
    if (a > DANCE) return [[middle(s, DANCE), s.y - 6, 40, 0.5 * clamp((DANCE + AFTER - a) / AFTER, 0, 1)]];
    return dancers(s, a).map((x): [number, number, number, number] => [x, ground(s, x) - 30, 36, 0.65]);
  },
  // The count-in drips, wet; the wedding bell low on the downbeat; a high bell at every pass (the way through); soft steps
  // on the two other beats of each bar, so the three-four is heard; the squelch as he dips her.
  sound: {
    tell: 'undertow',
    strike: 'deepBell',
    more: [
      ...DRIPS.filter((d) => d > 0).map((d) => ({ at: (-d * TURN) / 3, sfx: 'squelch' as const })),
      ...[0, 1, 2, 3].map((n) => ({ at: TURN / 4 + (n * TURN) / 2, sfx: 'reedBell' as const })),
      ...[0, 1].flatMap((b) => [1, 2].map((j) => ({ at: b * TURN + (j * TURN) / 3, sfx: 'step' as const }))),
      { at: TURN, sfx: 'deepBell' as const },
      { at: DANCE + DIP_HOLD, sfx: 'squelch' as const },
    ],
  },
};
