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
import { part, stand, type Bane, type Glyph } from '../bane.ts';

/** One whole turn of the waltz (s), a bar of three beats: they pass through each other twice in it, and that is the way through. */
const TURN = 1.2;
/** How long they dance once the warning is over (s): a turn and three quarters, so it ends as they pass a fourth time. */
const DANCE = TURN * 1.75;
/** The dip at the end, as they pour back into the sand together (s); harmless. */
const POUR = 0.5;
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
/** The share of the warning after which the couple rises out of the sand to bow. */
const RISE = 0.55;
/** The count-in: three drips land on the place they rise from, at these shares of the warning. */
const DRIPS = [0.3, 0.48, 0.66] as const;
/** How long a drip takes to fall, and to splash (s). */
const DRIP_FALL = 0.2;
const DRIP_SPLASH = 0.2;
/** Either side of a pass (rad of the turn) the two show as one column with a hot rim. */
const PASS = 0.5;
/** How long the water and bile flung off at the end of a swing show (s). */
const FLING = 0.3;
/** Between two floor samples (px): the ground is read once, all along the trail. */
const SAMPLE = 16;

/** q: [way, swing, speed, lowest middle, highest middle, where the middle stops, first sample's x, floors...]. */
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
  return q[7 + clamp(Math.round((x - q[6]!) / SAMPLE), 0, q.length - 8)]!;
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
    return [part(bane, { x: x0, y: c.floor(x0), life: DANCE + AFTER, ail: 'mire', q: [w, rho, SPEED[k], lo, hi, x1, first, ...floors] })];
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
      const at = 0.04 + (0.42 * i) / (starts.length - 1);
      if (k < at) return;
      const x = from + w * p;
      let f: number;
      if (a < 0) f = k < at + 0.08 ? 0 : k < 0.6 ? 1 : 2 + (Math.floor(t * (5 + 7 * k)) & 1);
      else {
        // A tile is spent once the trailing dancer's box is past its far end, or once the dance is over.
        const behind = p + TILE - LANE_PAD;
        const spent = behind <= travel ? Math.min(behind / s.q![2]!, DANCE + 0.1) : DANCE + 0.1;
        f = a < spent ? 2 + (Math.floor(a / (beat / 2)) & 1) : Math.min(6, 4 + Math.floor((a - spent) / 0.18));
        if (a > DANCE + AFTER - 0.7) f = 7;
      }
      out.push({ anim: 'bride.lane', f, x, y: ground(s, x + (w * TILE) / 2), flip, alpha: fade });
    });

    // The count-in: one, two, three drips onto the place they will rise from.
    if (a < 0)
      for (const d of DRIPS) {
        const land = -s.wait * (1 - d);
        if (a >= land - DRIP_FALL && a < land + DRIP_SPLASH) out.push({ anim: 'bride.drip', f: Math.floor(((a - land + DRIP_FALL) / (DRIP_FALL + DRIP_SPLASH)) * 6), x: s.x, y: s.y, flip });
      }

    // The two of them: risen and bowing in the warning, turning in the dance, dipped and poured away together after it.
    const [xd, xg] = dancers(s, a);
    const th = turned(a);
    if (a < 0) {
      if (k >= RISE) {
        const f = Math.min(2, Math.floor(((k - RISE) / (1 - RISE)) * 3));
        out.push({ anim: 'bride.groom', f, x: xg, y: ground(s, xg), flip }, { anim: 'bride.double', f, x: xd, y: ground(s, xd), flip });
      }
    } else if (a <= DANCE + POUR) {
      const f = a <= DANCE ? 3 + (Math.round((th / (2 * Math.PI)) * 8) % 8) : 11 + Math.min(2, Math.floor(((a - DANCE) / POUR) * 3));
      // The one on the near side of the turn is drawn over the other; in the dip she lies over his arm.
      const near = a > DANCE || Math.sin(th) >= 0;
      const g: Glyph = { anim: 'bride.groom', f, x: xg, y: ground(s, xg), flip };
      const d: Glyph = { anim: 'bride.double', f, x: xd, y: ground(s, xd), flip };
      out.push(...(near ? [g, d] : [d, g]));
    }

    if (a >= 0 && a <= DANCE) {
      // Each swing out flings the water and the groom's bile off them, and plants a foot in a black puddle.
      const m = Math.floor(th / Math.PI);
      const at = (m * TURN) / 2;
      if (m >= 1 && a - at < FLING) {
        const f = Math.floor(((a - at) / FLING) * 6);
        const [pd, pg] = dancers(s, at);
        const outward = w * (m % 2 ? -1 : 1);
        out.push({ anim: 'bride.fling', f, x: pd, y: ground(s, pd), flip: outward < 0 }, { anim: 'bride.fling', f, x: pg, y: ground(s, pg), flip: outward > 0 });
      }
      // As they pass through each other: one dark column with a white-hot rim; on the first, the skull behind her veil.
      const n = Math.round((th - Math.PI / 2) / Math.PI);
      const off = th - (Math.PI / 2 + n * Math.PI);
      if (n >= 0 && Math.abs(off) < PASS) {
        const u = Math.min(4, Math.floor(((off + PASS) / (2 * PASS)) * 5));
        const m2 = middle(s, a);
        out.push({ anim: 'bride.pass', f: n === 0 || u !== 1 ? u : 2, x: m2, y: ground(s, m2), flip: n % 2 === 1 ? !flip : flip, front: true });
      }
    }
    return out;
  },
  light: (s, a) => {
    if (a < 0) return [[s.x, s.y - 12, 44, 0.25 + 0.5 * (1 + a / s.wait)]];
    if (a > DANCE) return [[middle(s, DANCE), s.y - 6, 40, 0.5 * clamp((DANCE + AFTER - a) / AFTER, 0, 1)]];
    return dancers(s, a).map((x): [number, number, number, number] => [x, ground(s, x) - 30, 36, 0.65]);
  },
  sound: { tell: 'undertow', strike: 'answerBell', more: [{ at: TURN / 4, sfx: 'reedBell' }, { at: DANCE, sfx: 'squelch' }] },
};
