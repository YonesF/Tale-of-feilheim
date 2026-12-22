/**
 * The Forgotten Guardian's bane (T-165): the hand still remembers. He has forgotten everything but the Ember Order's
 * seal. He tears a coal of his own ember heart out through his breastplate and, with a hand that still knows the
 * strokes, brands the seal round you: a gate with a sword driven down through its middle. The coal is a branding iron
 * through raw hide, and what it draws stays burning: first the post on his side, up out of the sand; then the lintel,
 * over your head; then the far post, down like a portcullis. The gate is shut. The coal leaps to the lintel's middle and
 * is driven down as the sword, and the iron is pressed: the hide that has been weeping across the gate between its
 * strokes sears through, the whole of both halves at once. Then the seal crusts black and flakes away, harmless.
 *
 * The whole seal is shown faintly at its true size as the warning begins (the strokes as weals, the inside as a web of
 * tallow strands), and a ghost of the coal rehearses the route in order. The answer: get out of the gate, through the
 * far side, before its post comes down; or out through the near side before the warning ends if you are already by
 * it. Caught inside, dash out through a post before the sword falls. The posts stand higher than a jump. Running out
 * under the lintel as it is drawn, keep your feet down.
 *
 * scripts/banes/guardian.mjs draws it: guardian.ghost-* (the warning bands), guardian.ink-* (the burning stroke, frame
 * by the pen's progress through a tile, then held hot), guardian.scab-* (the crust, cracking and flaking),
 * guardian.caul (the hide inside the gate: strands, the press, the sear, the tatters), and the coal, the tear in his
 * chest, the blisters at the corners and the sword's plunge.
 */
import type { Box } from '../types.ts';
import { about, frameAt, part, ramp, roll, type Bane, type Glyph } from '../bane.ts';

/** The posts stand this far either side of the gate's middle (px). */
const HALF = 88;
/** The lintel's line runs this high above the floor (px); the posts and the sword begin there. With the 8 px band it covers 49..57, clear of the Colosseum's ledge tops at 32 and 64. */
const TOP = 53;
/** The posts' and the sword's feet: their line ends this high above the floor, so the 8 px band reaches the sand. */
const LOW = 4;
/** The gate's middle is kept this far from the walls (px): a post, its band, and room to stand outside it. */
const EDGE = 112;
/** The pen's speed along the gate (px/s). */
const SPEED = 300;
/** The sword's speed down the middle (px/s). */
const PLUNGE = 420;
/** How long the pen presses at each corner, by rage (s). */
const DWELL = [0.06, 0.055, 0.045];
/** How long the coal takes to leap from the far post's foot to the lintel's middle, by rage (s). */
const LIFT = [0.3, 0.28, 0.26];
/** How long it waits there, over the hilt, before it is driven down, by rage (s). */
const HOVER = [0.18, 0.15, 0.12];
/** How high over the lintel's line the leap goes (px). */
const LEAP = 22;
/** How long the iron is pressed: the inside of the gate burns this long after the sword's point reaches the sand (s). */
const PRESS = 0.2;
/** The press's flash frame lasts this share of it; the sear the rest. */
const FLASH = 0.4;
/** The pen's box (px). */
const PEN = 12;
/** The stroke's thickness (px), as drawn. */
const THICK = 8;
/** A horizontal tile of the drawn stroke (px): guardian.*-h are drawn 44 long. */
const TILE = 44;
/** Each half of the gate's inside, as it burns: this wide and tall (px), centred between a post and the sword. */
const CELL_W = 76;
const CELL_H = 47;
/** After the seal crusts, it hangs whole this long before its first tile flakes (s). */
const HOLD = 0.3;
/** Between one tile's flaking and the next, in the order they were drawn (s). */
const STAGGER = 0.06;
/** Each of the three flaking frames lasts this long (s); the last one fades out over it. */
const STEP = 0.32;
/** The burnt tatters of the hide hang this long, fading (s). */
const TATTERS = 0.9;
/** Warning shares (k from 0 as it begins to 1 as it strikes). */
const TEAR_END = 0.3; // the breastplate splits and the coal is torn out
const FLY = [0.3, 0.45]; // the coal flies to the start of the route
const REHEARSE = [0.3, 0.9]; // the ghost coal rehearses the route, in order
const PULSE = 0.9; // from here every band pulses white
const STAGES = [0.12, 0.45]; // the bands go from the raw weal (0) to the lit dashes (1), then to the hot rim (2)
/** The strands across the gate show this strongly as the warning begins, and as it ends (they thicken as the gate is drawn). */
const WEB_ALPHA = [0.45, 0.8];
/** After the strike, the warning ahead of the pen turns to its hot rim only this long before the pen gets there (s). */
const LEAD = 0.06;
/** Scab frame 0 (blisters swelling, cracks glowing) gives way to frame 1 (blisters burst) this long after the seal crusts (s). */
const CRACK = 0.3;
/** The tear in his chest fades out between these warning shares. */
const TEAR_FADE = [0.4, 0.6];
/** The plunge's scar and puddle of fat fade out over the last this-long of the shot's life (s). */
const SCAR_FADE = 0.4;
/** Lights [radius px, strength]: the coal waiting at the start, the coal, the burning gate, the plunge and press; and how long the plunge's lasts (s). */
const LIGHT_WAIT = [26, 0.5];
const LIGHT_PEN = [40, 0.9];
const LIGHT_GATE = [70, 0.35];
const LIGHT_PLUNGE = [60, 0.9];
const PLUNGE_LIGHT = 0.6;
/** Animation rates (frames a second). */
const COAL_FPS = 16;
const CORNER_FPS = 16;
const PLUNGE_FPS = 18;
/** The held-hot stroke flickers to its weeping frame one beat in three, at this many beats a second. */
const SHIMMER = 9;

// q: [d, rage, dwell, lift, hover, bx, by, dir, then 6 vertices as x, y, floor]: the near post's foot and top, the far
// post's top and foot, the sword's hilt and point.
const Q = { d: 0, rage: 1, dwell: 2, lift: 3, hover: 4, bx: 5, by: 6, dir: 7, v: 8 } as const;

interface Route {
  x: number[];
  y: number[];
  fl: number[];
  /** The gate's three strokes: when the pen sets off along each, when it arrives, how far along it begins, its length. */
  t0: number[];
  t1: number[];
  s0: number[];
  len: number[];
  /** When the gate is shut (the far post down), its length; when the sword sets off and when its point is in the sand; when it all stops burning. */
  T: number;
  S: number;
  tS: number;
  tH: number;
  end: number;
}

const route = (q: readonly number[]): Route => {
  const r: Route = { x: [], y: [], fl: [], t0: [], t1: [], s0: [], len: [], T: 0, S: 0, tS: 0, tH: 0, end: 0 };
  for (let i = 0; i < 6; i++) {
    r.x.push(q[Q.v + i * 3]!);
    r.y.push(q[Q.v + i * 3 + 1]!);
    r.fl.push(q[Q.v + i * 3 + 2]!);
  }
  let t = 0;
  let s = 0;
  for (let i = 0; i < 3; i++) {
    const L = Math.hypot(r.x[i + 1]! - r.x[i]!, r.y[i + 1]! - r.y[i]!);
    r.t0.push(t);
    r.s0.push(s);
    r.len.push(L);
    t += L / SPEED;
    s += L;
    r.t1.push(t);
    if (i < 2) t += q[Q.dwell]!;
  }
  r.T = t;
  r.S = s;
  r.tS = t + q[Q.lift]! + q[Q.hover]!;
  r.tH = r.tS + (r.y[5]! - r.y[4]!) / PLUNGE;
  r.end = r.tH + PRESS;
  return r;
};

/** How far along the gate the pen is at age a (px). */
const distAt = (r: Route, a: number): number => {
  if (a <= 0) return 0;
  for (let i = 0; i < r.t0.length; i++) {
    if (a < r.t0[i]!) return r.s0[i]!;
    if (a <= r.t1[i]!) return r.s0[i]! + (a - r.t0[i]!) * SPEED;
  }
  return r.S;
};

/** The point of the gate at distance s, and the floor under it. */
const pointAt = (r: Route, s: number): [number, number, number] => {
  for (let i = 0; i < r.len.length; i++) {
    if (s <= r.s0[i]! + r.len[i]! || i === r.len.length - 1) {
      const u = r.len[i]! ? Math.max(0, Math.min(1, (s - r.s0[i]!) / r.len[i]!)) : 0;
      return [r.x[i]! + (r.x[i + 1]! - r.x[i]!) * u, r.y[i]! + (r.y[i + 1]! - r.y[i]!) * u, r.fl[i]! + (r.fl[i + 1]! - r.fl[i]!) * u];
    }
  }
  return [r.x[0]!, r.y[0]!, r.fl[0]!];
};

/** Where the coal is at age a (0 .. tH), and the floor under it: along the gate, leaping to the hilt, waiting, driven down. */
const coalAt = (r: Route, q: readonly number[], a: number): [number, number, number] => {
  if (a <= r.T) return pointAt(r, distAt(r, a));
  const lift = q[Q.lift]!;
  if (a < r.T + lift) {
    const u = (a - r.T) / lift;
    const e = u * u * (3 - 2 * u);
    const x = r.x[3]! + (r.x[4]! - r.x[3]!) * e;
    const y = r.y[3]! + (r.y[4]! - r.y[3]!) * e - Math.sin(Math.PI * u) * LEAP;
    return [x, y, r.fl[3]! + (r.fl[5]! - r.fl[3]!) * e];
  }
  if (a < r.tS) return [r.x[4]!, r.y[4]!, r.fl[5]!];
  const u = Math.min(1, (a - r.tS) / (r.tH - r.tS));
  return [r.x[4]!, r.y[4]! + (r.y[5]! - r.y[4]!) * u, r.fl[5]!];
};

/** The two halves of the gate's inside: their middles (x) and the sand under them. */
const cells = (r: Route): [number, number][] => {
  const mid = r.x[4]!;
  return [0, 3].map((i) => [(r.x[i]! + mid) / 2, Math.min(r.fl[5]!, r.fl[i]!)] as [number, number]);
};

/** A tile of the drawn seal: horizontal (h) or a post or the sword (v), its pivot, and when the pen enters and leaves it. */
interface Tile {
  h: boolean;
  up: boolean;
  x: number;
  y: number;
  flip: boolean;
  tIn: number;
  tOut: number;
}

const tiles = (r: Route): Tile[] => {
  const out: Tile[] = [];
  for (let i = 0; i < 3; i++) {
    const dx = r.x[i + 1]! - r.x[i]!;
    const dy = r.y[i + 1]! - r.y[i]!;
    if (Math.abs(dy) > Math.abs(dx)) {
      out.push({ h: false, up: dy < 0, x: Math.round(r.x[i]!), y: Math.round(Math.max(r.y[i]!, r.y[i + 1]!)), flip: false, tIn: r.t0[i]!, tOut: r.t1[i]! });
      continue;
    }
    const n = Math.max(1, Math.round(r.len[i]! / TILE));
    for (let j = 0; j < n; j++) {
      const u = j / n;
      out.push({
        h: true, up: false, x: Math.round(r.x[i]! + dx * u), y: Math.round(r.y[i]! + dy * u), flip: dx < 0,
        tIn: r.t0[i]! + (r.len[i]! * u) / SPEED, tOut: r.t0[i]! + (r.len[i]! * (j + 1)) / n / SPEED,
      });
    }
  }
  // The sword, driven down the middle.
  out.push({ h: false, up: false, x: Math.round(r.x[4]!), y: Math.round(r.y[5]!), flip: false, tIn: r.tS, tOut: r.tH });
  return out;
};

/** When a tile begins to flake, the seal's tiles in the order they were drawn. */
const flakeAt = (r: Route, i: number): number => r.end + HOLD + i * STAGGER;

// The corners' hisses, the gate shutting and the sword's blow, at the middle rage's tempo (the game plays them by the shot's age).
const SOUND_AT = (() => {
  const post = (TOP - LOW) / SPEED;
  const nearTop = post;
  const farTop = nearTop + DWELL[1]! + (2 * HALF) / SPEED;
  const shut = farTop + DWELL[1]! + post;
  const blow = shut + LIFT[1]! + HOVER[1]! + (TOP - LOW) / PLUNGE;
  return { nearTop, farTop, shut, lift: shut + 0.05, blow };
})();

export const bane: Bane = {
  id: 'bane.guardian',
  kind: 'guardian',
  name: 'The hand still remembers',
  tell: 1.1,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const lo = c.l + EDGE;
    const hi = c.r - EDGE;
    const C = Math.round(lo <= hi ? Math.max(lo, Math.min(hi, c.aim)) : (c.l + c.r) / 2);
    const F = c.floor(C);
    // Which post he starts from: the one on his side by his facing (so the way out is away from him); when hurt, either.
    const d = rage >= 1 && roll(c.seed, 1) >= 0.5 ? -c.dir : c.dir;
    const pts: [number, number][] = [[-HALF, LOW], [-HALF, TOP], [HALF, TOP], [HALF, LOW], [0, TOP], [0, LOW]];
    const q: number[] = [d, rage, DWELL[rage]!, LIFT[rage]!, HOVER[rage]!, Math.round(c.x), Math.round(c.y), c.dir];
    for (const [u, h] of pts) {
      const x = C + d * u;
      const fl = c.floor(x);
      // The lintel hangs from the gate's own floor; the feet stand on the sand where they are.
      q.push(x, h === TOP ? F - TOP : fl - LOW, fl);
    }
    const r = route(q);
    const life = flakeAt(r, tiles(r).length - 1) + 3 * STEP;
    return [part(bane, { x: C, y: F, life, dmg: 1, ail: 'burn', q })];
  },
  hurt: (s, a) => {
    const q = s.q!;
    const r = route(q);
    if (a >= r.end) return [];
    const out: Box[] = [];
    if (a < r.tH) {
      // The coal: a fist-sized lump, burning wherever it is until it is driven into the sand; never under the sand.
      const [px, py, fl] = coalAt(r, q, a);
      const b = about(px, py, PEN, PEN);
      b.h = Math.min(b.h, fl - b.y);
      out.push(b);
    }
    // What the pen has drawn of the gate stays burning: a box to each straight stroke, as far as it has gone.
    const s1 = distAt(r, Math.min(a, r.T));
    for (let i = 0; i < r.len.length; i++) {
      const lo = r.s0[i]!;
      const hi = Math.min(s1, r.s0[i]! + r.len[i]!);
      if (hi - lo < 0.5) continue;
      const [x0, y0, f0] = pointAt(r, lo + 1e-6);
      const [x1, y1, f1] = pointAt(r, hi - 1e-6);
      const x = Math.min(x0, x1) - THICK / 2;
      const y = Math.min(y0, y1) - THICK / 2;
      const w = Math.abs(x1 - x0) + THICK;
      const h = Math.min(Math.abs(y1 - y0) + THICK, Math.min(f0, f1) - y);
      out.push({ x, y, w, h });
    }
    if (a >= r.tS) {
      // The sword, from the hilt down to its point.
      const [, py] = coalAt(r, q, Math.min(a, r.tH));
      const y = r.y[4]! - THICK / 2;
      out.push({ x: r.x[4]! - THICK / 2, y, w: THICK, h: Math.min(py + THICK / 2, r.fl[5]!) - y });
    }
    if (a >= r.tH)
      // The press: both halves of the gate's inside, from the sand to under the lintel.
      for (const [x, fl] of cells(r)) out.push({ x: x - CELL_W / 2, y: fl - CELL_H, w: CELL_W, h: CELL_H });
    return out;
  },
  look: (s, a, t) => {
    const q = s.q!;
    const r = route(q);
    const k = ramp(a, -s.wait, 0);
    const ts = tiles(r);
    const back: Glyph[] = [];
    const mid: Glyph[] = [];
    const top: Glyph[] = [];
    // The rehearsal: a ghost of the coal runs the whole route in order (the gate, the leap, the sword) squeezed into the warning.
    const ra = a < 0 && k >= REHEARSE[0]! && k < REHEARSE[1]! ? ((k - REHEARSE[0]!) / (REHEARSE[1]! - REHEARSE[0]!)) * r.tH : -1;
    const stage = k < STAGES[0]! ? 0 : k < STAGES[1]! ? 1 : 2;
    const pulse = k >= PULSE ? (k > 0.96 || Math.floor(t * 14) % 2 ? 3 : 2) : stage;
    // The hide across the gate's inside: strands while it is warned of and drawn, the press, the sear, burnt tatters.
    // guardian.caul is drawn for the half on the near post's side of a gate drawn to the right; the other half mirrors it.
    cells(r).forEach(([x, fl], i) => {
      const flip = (i === 1) === r.x[0]! < r.x[3]!;
      const put = (f: number, alpha = 1): void => {
        back.push({ anim: 'guardian.caul', f, x: Math.round(x), y: fl, flip, alpha });
      };
      if (a < 0) put(0, WEB_ALPHA[0]! + (WEB_ALPHA[1]! - WEB_ALPHA[0]!) * k);
      else if (a < r.tH) put(0, WEB_ALPHA[1]! + (1 - WEB_ALPHA[1]!) * ramp(a, 0, r.T));
      else if (a < r.end) put(a - r.tH < FLASH * PRESS ? 1 : 2);
      else if (a < r.end + TATTERS) put(3, 1 - ramp(a, r.end + TATTERS * 0.4, r.end + TATTERS));
    });
    ts.forEach((g, i) => {
      const h = g.h;
      const ghost = h ? 'guardian.ghost-h' : 'guardian.ghost-v';
      const ink = h ? 'guardian.ink-h' : 'guardian.ink-v';
      const scab = h ? 'guardian.scab-h' : 'guardian.scab-v';
      const put = (anim: string, f: number, alpha = 1): void => {
        back.push({ anim, f, x: g.x, y: g.y, flip: g.flip, alpha });
      };
      // Ink frames: draw-on 0..2, hot 3..4; the post going up has its own five after the first.
      const o = !h && g.up ? 5 : 0;
      if (a < 0) put(ghost, ra >= g.tIn - 0.02 && ra <= g.tOut + 0.08 ? 3 : pulse);
      else if (a < g.tIn) put(ghost, g.tIn - a < LEAD ? 2 : 1);
      else if (a < g.tOut) {
        const j = Math.round(((a - g.tIn) / (g.tOut - g.tIn)) * 3) - 1;
        if (j < 0) put(ghost, 2);
        else put(ink, o + Math.min(2, j));
      } else if (a < r.end) put(ink, o + (a - g.tOut < 0.05 || Math.floor(t * SHIMMER + i) % 3 ? 3 : 4));
      else {
        const fl = flakeAt(r, i);
        // Scab frames 0..1 whole, 2..4 flaking.
        if (a < fl) put(scab, a - r.end < CRACK ? 0 : 1);
        else {
          const j = Math.floor((a - fl) / STEP);
          if (j < 3) put(scab, 2 + j, j < 2 ? 1 : 1 - ramp(a - fl, 2 * STEP, 3 * STEP));
        }
      }
    });
    // The seal's own mark, harmless: the sword's hilt over its column until the coal is driven down it.
    if (a < r.tS) mid.push({ anim: 'guardian.hilt', f: 0, x: r.x[4]!, y: r.y[4]!, alpha: a < 0 ? Math.min(1, 0.4 + k) : 1 });
    // The sword's point drives into the sand: the hero frame, then a scar and a puddle of fat that fade.
    if (a >= r.tH) back.push({ anim: 'guardian.plunge', f: Math.min(5, frameAt(a - r.tH, PLUNGE_FPS)), x: r.x[5]!, y: r.fl[5]!, alpha: 1 - ramp(a, s.life - SCAR_FADE, s.life) });
    // A blister swells and pops under the pen at every corner, and at the far post's foot as the gate shuts.
    for (let i = 1; i <= 3; i++) {
      const at = r.t1[i - 1]!;
      if (a >= at && a < at + 3 / CORNER_FPS) mid.push({ anim: 'guardian.corner', f: frameAt(a - at, CORNER_FPS), x: r.x[i]!, y: r.y[i]! });
    }
    const coal = (x: number, y: number, alpha = 1): void => {
      top.push({ anim: 'guardian.coal', f: frameAt(t, COAL_FPS), x: Math.round(x), y: Math.round(y), alpha });
    };
    if (a < 0) {
      // His chest splits and the coal is torn out on its sinew; it flies to the start and waits there, beating.
      const bx = q[Q.bx]!;
      const by = q[Q.by]! - 26;
      const dir = q[Q.dir]!;
      if (k < TEAR_FADE[1]!) mid.push({ anim: 'guardian.tear', f: Math.min(4, Math.floor((k / TEAR_END) * 5)), x: bx + dir * 2, y: by, flip: dir < 0, alpha: 1 - ramp(k, TEAR_FADE[0]!, TEAR_FADE[1]!) });
      if (k >= FLY[0]!) {
        const e = ramp(k, FLY[0]!, FLY[1]!);
        const u = 1 - (1 - e) * (1 - e);
        const sx = bx + dir * 12;
        const x = sx + (r.x[0]! - sx) * u;
        const y = by + (r.y[0]! - by) * u - Math.sin(Math.PI * u) * 22 + (e >= 1 ? Math.round(Math.sin(t * 9) * (1 - k)) : 0);
        coal(x, y);
      }
      if (ra >= 0) {
        const [x, y] = coalAt(r, q, ra);
        coal(x, y, 0.5);
      }
    } else if (a < r.tH) {
      const [x, y] = coalAt(r, q, a);
      coal(x, y);
    }
    return [...back, ...mid, ...top];
  },
  light: (s, a) => {
    const q = s.q!;
    const r = route(q);
    const out: [number, number, number, number][] = [];
    if (a < 0) {
      const k = ramp(a, -s.wait, 0);
      if (k >= FLY[1]!) out.push([r.x[0]!, r.y[0]!, LIGHT_WAIT[0]!, LIGHT_WAIT[1]! * k]);
      return out;
    }
    if (a < r.tH) {
      const [x, y] = coalAt(r, q, a);
      out.push([x, y, LIGHT_PEN[0]!, LIGHT_PEN[1]!]);
    }
    if (a < r.end) out.push([r.x[4]!, (r.y[4]! + r.fl[5]!) / 2, LIGHT_GATE[0]!, LIGHT_GATE[1]! * Math.min(1, a / r.T)]);
    if (a >= r.tH && a < r.tH + PLUNGE_LIGHT) out.push([r.x[5]!, r.fl[5]! - 20, LIGHT_PLUNGE[0]!, LIGHT_PLUNGE[1]! * (1 - (a - r.tH) / PLUNGE_LIGHT)]);
    return out;
  },
  sound: {
    // The coal torn wet out of his chest; the fire is the pen's first bite.
    tell: 'squelch',
    strike: 'fire',
    more: [
      { at: SOUND_AT.nearTop, sfx: 'hiss' },
      { at: SOUND_AT.farTop, sfx: 'hiss' },
      // The far post comes down: the gate is shut.
      { at: SOUND_AT.shut, sfx: 'gate' },
      { at: SOUND_AT.lift, sfx: 'kindle' },
      // The sword's point driven into the sand, and the iron pressed.
      { at: SOUND_AT.blow, sfx: 'slam' },
      { at: SOUND_AT.blow + 0.03, sfx: 'flare' },
    ],
  },
  until: (s) => route(s.q!).end,
};
