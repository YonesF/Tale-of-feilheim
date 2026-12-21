/**
 * The Moor King's bane (T-165): the moor breathes for him. The peat under the sand is full of his drowned court, and he
 * lets it breathe: mounds heave up across the ring in turn like a standing wave, the odd ones, then the even ones (yours),
 * then the odd again, each splitting to show a bog body's face that gasps marsh gas before it sucks back down. Between
 * the mounds lie nodes of still sand where the dead lie quiet. Hurt by a 2-hourglass rule: a broad foot half the mound's
 * height and a narrower crown its full height, so it hurts what the dome covers. At rage 2 the moor takes a second breath
 * on the old nodes, and the sunk mounds are then the still ground.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, stand, type Bane, type Glyph } from '../bane.ts';

/** Between two mounds of one breath (px); the still sand (a node) lies halfway between them. */
const PITCH = 72;
/** A mound's foot (px): its lower half hurts this wide. */
const BASE = 44;
/** A mound's crown (px): it hurts this wide up to its full height. */
const CROWN = 28;
/** Mounds of the first breath at most, by rage, the nearest to where you stood (fewer at rage 2, where a second follows). */
const MOST = [7, 7, 5];
/** One half-breath by rage (s): how long one set of mounds is up, from first stir to the dimple. */
const HALF = [0.5, 0.45, 0.4];
/** At rage 2, how long the moor lies still between its two breaths (s). */
const STILL = 0.1;
/** Kept this far off the walls (px): half a foot and a little. */
const EDGE = 24;
/** The wet peat, a hand or a jaw still in it, lies this long after a mound's last breath (s). */
const REMAIN = 1.9;
/**
 * The mound's height in each of the heave's frames (px), one half-breath spread evenly over them: it heaves, holds while
 * the face gasps, and sucks back down. What is drawn in a frame is what hurts in it (scripts/banes/moorking.mjs draws the
 * same table).
 */
const HEIGHT = [5, 13, 21, 27, 31, 32, 32, 29, 23, 15, 8, 2];
/** Lower than this the moor only stirs (px): no hurt. */
const LEAST = 5;
/** The marsh gas leaves the mouth at this share of a half-breath (the skin tears) and hangs so long (s). */
const GASP = 0.42;
const GAS = 0.4;
/** The heave's gas sits on the mound's mouth this high (px). */
const MOUTH = 15;
/** The warning's marks loop at this rate (frames a second), four frames a turn. */
const MARK_FPS = 8;
/** The remains play at this rate (frames a second); the gas at this. */
const REMAINS_FPS = 6;
const GAS_FPS = 15;

/** A mound in a shot's q: where, its floor, when it rises (one or two half-breaths, -1 for none), which set, mirrored. */
const W = 6;
/** Kinds of mound: of the first breath (with no second-breath mound to its right, or with one), or of the second breath. */
const FIRST = 0;
const FIRST_B = 1;
const SECOND = 2;

interface Mound {
  x: number;
  fl: number;
  r1: number;
  r2: number;
  kind: number;
  flip: number;
}

const mounds = (q: readonly number[]): Mound[] => {
  const out: Mound[] = [];
  for (let i = 2; i + W <= q.length; i += W) out.push({ x: q[i]!, fl: q[i + 1]!, r1: q[i + 2]!, r2: q[i + 3]!, kind: q[i + 4]!, flip: q[i + 5]! });
  return out;
};
/** When a mound's last half-breath is over. */
const endOf = (m: Mound, half: number): number => Math.max(m.r1, m.r2) + half;
/** The heave's frame at age a, or -1 if the mound lies down. */
const heaveAt = (m: Mound, half: number, a: number): number => {
  for (const r of [m.r1, m.r2])
    if (r >= 0 && a >= r && a < r + half) return Math.min(HEIGHT.length - 1, Math.floor(((a - r) / half) * HEIGHT.length));
  return -1;
};

/** Its two boxes at a height: the broad foot half up, the crown all the way. */
const boxes = (x: number, fl: number, h: number): Box[] => [stand(x, fl, BASE, Math.round(h / 2)), stand(x, fl, CROWN, h)];

export const bane: Bane = {
  id: 'bane.moorking',
  kind: 'moorking',
  name: 'The moor breathes for him',
  tell: 1.05,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, c.rage));
    const half = HALF[rage]!;
    const lo = c.l + EDGE;
    const hi = Math.max(lo, c.r - EDGE);
    const P = Math.max(lo, Math.min(hi, c.aim));
    // The first breath: the nearest mounds to where you stood, P among them, the odd ones first.
    const ks: number[] = [];
    for (let k = -12; k <= 12; k++) if (P + k * PITCH >= lo - 1e-6 && P + k * PITCH <= hi + 1e-6) ks.push(k);
    ks.sort((a, b) => Math.abs(a) - Math.abs(b) || a - b);
    const first = ks.slice(0, MOST[rage]).sort((a, b) => a - b);
    const q: number[] = [half, rage];
    const put = (x: number, r1: number, r2: number, kind: number, i: number): void => {
      q.push(Math.round(x), c.floor(Math.round(x)), r1, r2, kind, (i + (c.seed % 2)) % 2);
    };
    const odd = (k: number): boolean => Math.abs(k) % 2 === 1;
    if (rage < 2) {
      // Three half-breaths: odd, even, odd.
      for (const k of first) put(P + k * PITCH, odd(k) ? 0 : half, odd(k) ? 2 * half : -1, FIRST, k);
    } else {
      // Two half-breaths on the first set, the moor still a moment, then two on a second set on the old nodes, odd first.
      const second = first.filter((k) => first.includes(k + 1));
      const b0 = 2 * half + STILL;
      for (const k of first) put(P + k * PITCH, odd(k) ? 0 : half, -1, second.includes(k) ? FIRST_B : FIRST, k);
      for (const k of second) put(P + PITCH / 2 + k * PITCH, odd(k) ? b0 : b0 + half, -1, SECOND, k + 1);
    }
    const ms = mounds(q);
    const last = Math.max(...ms.map((m) => endOf(m, half)));
    return [part(bane, { x: P, y: c.floor(P), life: last + REMAIN, dmg: 1, ail: 'mire', q })];
  },
  hurt: (s, a) => {
    const q = s.q!;
    const half = q[0]!;
    const out: Box[] = [];
    for (const m of mounds(q)) {
      const f = heaveAt(m, half, a);
      if (f >= 0 && HEIGHT[f]! >= LEAST) out.push(...boxes(m.x, m.fl, HEIGHT[f]!));
    }
    return out;
  },
  look: (s, a, t) => {
    const q = s.q!;
    const half = q[0]!;
    const ms = mounds(q);
    // Warning: 0 as it begins, 1 as it strikes. The marks breathe in the order and tempo to come, ever deeper.
    const k = ramp(a, -s.wait, 0);
    const loop = Math.floor(t * MARK_FPS) % 4;
    const ground: Glyph[] = [];
    const up: Glyph[] = [];
    const gas: Glyph[] = [];
    // Which set breathes in the rehearsal: the phase of the standing wave, counted in half-breaths from the strike.
    const phase = a / half;
    const odd = Math.floor(phase) % 2 === 0;
    const swell = Math.sin(Math.PI * (phase - Math.floor(phase)));
    for (const m of ms) {
      const end = endOf(m, half);
      const flip = m.flip === 1;
      if (a >= end) {
        // What it leaves: wet peat, a hand or a jaw sinking, bubbles that pop into little green flames.
        const u = a - end;
        if (u < REMAIN) ground.push({ anim: 'moorking.remains', f: frameAt(u, REMAINS_FPS), x: m.x, y: m.fl, flip, alpha: 1 - ramp(u, REMAIN - 0.55, REMAIN) });
      } else if (m.kind === SECOND) {
        // A second breath's mark is first drawn faintly by the mound to its left; once that one has sunk, its own.
        const host = ms.find((n) => n.kind === FIRST_B && Math.abs(n.x + PITCH / 2 - m.x) < 2);
        if (!host || a >= endOf(host, half)) ground.push({ anim: 'moorking.mark', f: loop, x: m.x, y: m.fl });
      } else {
        // The mark where it will heave: grave-green on a stain of bubbling peat, brighter as the strike nears, and
        // brighter still in time with the breath to come. At rage 2 a second breath's mark at its right, faint, from halfway.
        const variant = m.kind === FIRST_B && k >= 0.5 ? 4 : 0;
        const beat = a < 0 && (m.r1 === 0) === odd ? swell * (0.2 + 0.45 * k) : 0;
        const alpha = a < 0 ? 0.35 + 0.4 * k + beat : 1;
        ground.push({ anim: 'moorking.mark', f: variant + loop, x: m.x, y: m.fl, alpha: Math.min(1, alpha) });
      }
      const f = heaveAt(m, half, a);
      if (f >= 0) up.push({ anim: 'moorking.heave', f, x: m.x, y: m.fl, flip });
      for (const r of [m.r1, m.r2]) {
        const g = a - (r + GASP * half);
        if (r >= 0 && g >= 0 && g < GAS) gas.push({ anim: 'moorking.gas', f: frameAt(g, GAS_FPS), x: m.x + (flip ? 1 : -1), y: m.fl - MOUTH, flip });
      }
    }
    return [...ground, ...up, ...gas];
  },
  light: (s, a) => {
    const q = s.q!;
    const half = q[0]!;
    const out: [number, number, number, number][] = [];
    const k = ramp(a, -s.wait, 0);
    for (const m of mounds(q)) {
      const f = heaveAt(m, half, a);
      if (f >= 0) out.push([m.x, m.fl - HEIGHT[f]! / 2 - 4, 34, 0.55]);
      else if (a < endOf(m, half) && (a < 0 ? m.kind !== SECOND : true)) out.push([m.x, m.fl - 4, 22, 0.12 + 0.3 * k]);
    }
    return out.slice(0, 10);
  },
  sound: { tell: 'deepBell', strike: 'undertow', more: [{ at: 0.2, sfx: 'hiss' }, { at: 0.45, sfx: 'squelch' }, { at: 0.92, sfx: 'undertow' }] },
  until: (s) => {
    const q = s.q!;
    const half = q[0]!;
    return Math.max(...mounds(q).map((m) => endOf(m, half)));
  },
};
