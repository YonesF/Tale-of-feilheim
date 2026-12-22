/**
 * The Widow of Rime's bane (T-165): she still sends flowers. Every widower's grave gets them from her: lilies of the
 * valley in frosted glass, each bell as wide as a coffin's end, a dead husband's tooth for its clapper, hung on a stem
 * of frozen veins. She flicks a tooth into the sand where each will stand, lets three of them down round the wanderer
 * one after another (the one at hand last), and then breathes on the graves: the open sand freezes into hoarfrost
 * needles, and only the inside of a bell is out of the cold. Then the bells ring together and shatter.
 *
 * What hurts: each bell's two glass rims (6 px wide, 26 px tall) from the moment its stem lets go until it shatters,
 * falling and then standing in the sand; and the hard frost, the open sand of the frost's reach from the floor to
 * 14 px up, between its breath and the shattering. The lace dome over the rims, the inside of a bell, the stems, the
 * teeth, the landing marks, the frost-to-come and the crust it leaves are only to be looked at.
 *
 * The answer: get in under a bell (within SNUG, 13 px, of its centre) before it comes down, or stand past the frost's
 * ends. Standing still is always hit. Every place is fixed at the cast; nothing follows the wanderer.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, type Bane, type Glyph } from '../bane.ts';

/** Its base warning (s), before the ring scales it. */
const TELL = 1.0;
/** A bell's half-width at its mouth (px), and its glass rims: RIM wide, RIM_H tall. Inside, 2·(R − RIM) = 36 px clear. */
const R = 24;
const RIM = 6;
const RIM_H = 26;
/** How high the bells hang (their mouths over the sand, px) before they fall: over anything a jump reaches. */
const HANG = 96;
/** How long a bell falls (s): its mouth at HANG·(1 − (τ/FALL)²). */
const FALL = 0.45;
/** Between one bell's release and the next (s): the far bell first, then the other far one, the one at hand last. */
const STEP = 0.26;
/** From the last bell settling to the hard frost (s): time to get in under it. */
const GAP = 0.26;
/** When the frost bites (s after the first release) and how long it lasts: then the bells ring and shatter. */
const FROST_AT = 2 * STEP + FALL + GAP;
const FROST = 0.6;
const SHATTER = FROST_AT + FROST;
/** How high the hard frost hurts (px). */
const FROST_H = 14;
/** How far the frost reaches past the outermost bells (px), by rage: stand beyond it, or under a bell. */
const REACH = [64, 80, 96];
/** Where the bells are let down, from the wanderer (px, toward the boss is negative): the one at hand, the boss side,
 *  the far side. Whole, the bell at hand comes down with its near rim on the wanderer (a short step in, or out); hurt,
 *  she sets it farther off, so the shelter must be run for (20 px and more at rage 2) across sand that will freeze.
 *  By rage the two far bells are set a little farther out. */
const AT_HAND = [18, 30, 42];
const NEAR_SIDE = [100, 104, 112];
const FAR_SIDE = [124, 128, 136];
/** Bells never closer than this, centre to centre (px): 32 px of open sand between them. */
const APART = 2 * R + 32;
/** A body standing this near a bell's centre (px) is wholly inside it, out of reach of its rims: R − RIM less half
 *  the wanderer's 10-px width. The bell at hand is never set this near, so standing still is always hit. */
const SNUG = R - RIM - 5;
/** Bells stand on a 16-px grid (centres at 8 + 16k) so the frost's tiles meet cleanly. */
const GRID = 16;
/** How near a wall a bell's rim may come (px). */
const EDGE = 6;
/** What is left after the shattering (s): glass, teeth, crust; it does not wound. */
const AFTER = 2.5;
/** The bells ring apart one after another, this far apart (s), from the bell let down first. */
const SHATTER_STEP = 0.04;
/** The frost to come: how strong it lies while the bells come down (alpha), and when it rises to full strength and
 *  turns white (s before the frost bites), so that it says plainly when the frost will bite. */
const BAND_LOW = 0.45;
const BAND_RISE = 0.5;
const BAND_TWITCH = 0.3;
/** How long the crust it leaves stays white before it goes back to vapour (s). */
const CRUST_HOLD = 0.5;
/** The tiles the frost is drawn in (px): rime.band, rime.frost and rime.crust are this wide, and their patterns
 *  repeat every 2·BEAT px; tiles are set on that beat (in the Colosseum on 16 px), so they meet without a seam. */
const TILE = 96;
const BEAT = 8;

/** A bell: its centre, the sand under it, and when its stem lets go (s, age). */
interface Bell { x: number; fl: number; at: number }
/** A stretch of open sand that freezes: from a to b, its floor, and whether a bell stands at its left or right end. */
interface Span { a: number; b: number; fl: number; bl: boolean; br: boolean }

const bellsOf = (q: readonly number[]): Bell[] => {
  const out: Bell[] = [];
  for (let i = 0; i < 3; i++) if (q[i * 3]) out.push({ x: q[i * 3 + 1]!, fl: q[i * 3 + 2]!, at: i * STEP });
  return out;
};
const spansOf = (q: readonly number[]): Span[] => {
  const out: Span[] = [];
  for (let i = 0; i < (q[9] ?? 0); i++) {
    const j = 10 + i * 4;
    const k = q[j + 3]!;
    out.push({ a: q[j]!, b: q[j + 1]!, fl: q[j + 2]!, bl: (k & 1) > 0, br: (k & 2) > 0 });
  }
  return out;
};
/** A bell's mouth over the sand (px) at age a. */
const mouth = (b: Bell, a: number): number => (a < b.at ? HANG : a < b.at + FALL ? HANG * (1 - ((a - b.at) / FALL) ** 2) : 0);
/**
 * Where the tiles of a stretch go (their left ends), each TILE wide, on the beat, never past the frost's ends (lo, hi):
 * a short stretch's tile spills over the bell beside it (under the bell's dark glass, or its mark's pool) and on into
 * the next stretch, which is frost too.
 */
function tiles(s: Span, lo: number, hi: number): number[] {
  const a = BEAT * Math.floor(s.a / BEAT), b = BEAT * Math.ceil(s.b / BEAT);
  if (b - a <= TILE) {
    const want = s.bl && !s.br ? b - TILE : a;
    const from = Math.max(b - TILE, BEAT * Math.floor(lo / BEAT)), to = Math.min(a, BEAT * Math.ceil(hi / BEAT) - TILE);
    return [from <= to ? Math.max(from, Math.min(to, want)) : want];
  }
  const out: number[] = [];
  for (let x = a; x + TILE < b; x += TILE) out.push(x);
  out.push(b - TILE);
  return out;
}

export const bane: Bane = {
  id: 'bane.rime', kind: 'rime', name: 'She still sends flowers', tell: TELL,
  make: (c) => {
    const w = c.dir;
    const rage = Math.max(0, Math.min(2, c.rage));
    const lo = GRID * Math.ceil((c.l + R + EDGE - GRID / 2) / GRID) + GRID / 2;
    const hi = GRID * Math.floor((c.r - R - EDGE - GRID / 2) / GRID) + GRID / 2;
    const snap = (x: number): number => Math.max(lo, Math.min(hi, GRID * Math.round((x - GRID / 2) / GRID) + GRID / 2));
    // In the order the at-hand bell, the boss side, the far side: each kept where it is wanted, else pushed off the bell
    // it would crowd, else set beyond the outermost bells, else left out.
    const want = [c.aim + AT_HAND[rage]! * w, c.aim - NEAR_SIDE[rage]! * w, c.aim + FAR_SIDE[rage]! * w];
    const kept: (number | null)[] = [null, null, null];
    const fits = (x: number): boolean => x >= lo && x <= hi && kept.every((k) => k === null || Math.abs(k - x) >= APART);
    /** The bell at hand, off a grid point that would swallow a wanderer who stands still: a step on, else back. */
    const unsnug = (x: number): number => {
      if (Math.abs(x - c.aim) > SNUG) return x;
      const tries = [x + GRID * w, x - GRID * w, x + 2 * GRID * w, x - 2 * GRID * w];
      return tries.find((t) => t >= lo && t <= hi && Math.abs(t - c.aim) > SNUG) ?? x;
    };
    for (let i = 0; i < 3; i++) {
      const x = i === 0 ? unsnug(snap(want[i]!)) : snap(want[i]!);
      if (hi < lo) break;
      if (fits(x)) { kept[i] = x; continue; }
      const crowd = kept.find((k) => k !== null && Math.abs(k - x) < APART) ?? x;
      const away = x === crowd ? (i === 1 ? -w : w) : Math.sign(x - crowd);
      const tries = [crowd + away * APART, crowd - away * APART];
      const all = kept.filter((k): k is number => k !== null);
      if (all.length) tries.push(Math.max(...all) + APART, Math.min(...all) - APART);
      tries.sort((p, q) => Math.abs(p - want[i]!) - Math.abs(q - want[i]!));
      const got = tries.find(fits);
      if (got !== undefined) kept[i] = got;
    }
    // Let down in the order: boss side, far side, the one at hand last (slots 0, 1, 2).
    const order = [kept[1], kept[2], kept[0]];
    const q: number[] = [];
    for (const x of order) q.push(x === null ? 0 : 1, x ?? 0, x === null ? 0 : c.floor(x));
    // The frost's reach: past the outermost bells, as far as the sand runs level, between the walls.
    const xs = order.filter((x): x is number => x !== null).sort((p, q2) => p - q2);
    const spans: number[] = [];
    if (xs.length) {
      const reach = REACH[rage]!;
      const left = xs[0]! - R, right = xs[xs.length - 1]! + R;
      const f0 = c.floor(xs[0]!), f1 = c.floor(xs[xs.length - 1]!);
      const aEnd = Math.max(c.l, left - reach), bEnd = Math.min(c.r, right + reach);
      let a0 = left, b0 = right;
      while (a0 > aEnd) {
        const nx = Math.max(aEnd, a0 - GRID);
        if (c.floor((nx + a0) / 2) !== f0) break;
        a0 = nx;
      }
      while (b0 < bEnd) {
        const nx = Math.min(bEnd, b0 + GRID);
        if (c.floor((nx + b0) / 2) !== f1) break;
        b0 = nx;
      }
      const edges: [number, number, boolean, boolean][] = [];
      let from = a0, fromBell = false;
      for (const x of xs) {
        if (x - R > from) edges.push([from, x - R, fromBell, true]);
        from = x + R;
        fromBell = true;
      }
      if (b0 > from) edges.push([from, b0, true, false]);
      for (const [a, b, bl, br] of edges.slice(0, 4)) spans.push(a, b, c.floor((a + b) / 2), (bl ? 1 : 0) | (br ? 2 : 0));
    }
    q.push(spans.length / 4, ...spans);
    const x0 = kept[0] ?? xs[0] ?? c.aim;
    return [part(bane, { x: x0, y: c.floor(x0), life: SHATTER + AFTER, ail: 'chill', q })];
  },

  hurt: (s, a) => {
    if (a < 0 || a >= SHATTER) return [];
    const q = s.q ?? [];
    const out: Box[] = [];
    for (const b of bellsOf(q)) {
      if (a < b.at) continue;
      const top = b.fl - mouth(b, a) - RIM_H;
      out.push({ x: b.x - R, y: top, w: RIM, h: RIM_H }, { x: b.x + R - RIM, y: top, w: RIM, h: RIM_H });
    }
    if (a >= FROST_AT) for (const sp of spansOf(q)) out.push({ x: sp.a, y: sp.fl - FROST_H, w: sp.b - sp.a, h: FROST_H });
    return out;
  },

  look: (s, a, t) => {
    const q = s.q ?? [];
    const bells = bellsOf(q);
    const spans = spansOf(q);
    const out: Glyph[] = [];
    const k = s.wait > 0 && a < 0 ? 1 + a / s.wait : 1;
    // The ground first: the frost to come, then the hard frost, then what it leaves.
    const lo = Math.min(...spans.map((sp) => sp.a)), hi = Math.max(...spans.map((sp) => sp.b));
    // The frost to come: struck in bright as the teeth go in, then lying low (BAND_LOW) under the bells while they
    // come down, then rising to full strength over its last BAND_RISE s, when it turns white and twitches (BAND_TWITCH).
    const bandAlpha = Math.max(1 - (1 - BAND_LOW) * ramp(a, -s.wait + 0.1, -s.wait + 0.35), ramp(a, FROST_AT - BAND_RISE, FROST_AT - BAND_TWITCH));
    for (const sp of spans)
      for (const x of tiles(sp, lo, hi)) {
        if (a < FROST_AT) {
          const twitch = a >= FROST_AT - BAND_TWITCH;
          const rate = 4 + 8 * k;
          out.push({ anim: 'rime.band', f: (twitch ? 2 : 0) + (Math.floor(t * (twitch ? 14 : rate)) % 2), x, y: sp.fl, alpha: bandAlpha });
        } else if (a < SHATTER) {
          const f = frameAt(a - FROST_AT, 12);
          out.push({ anim: 'rime.frost', f: a > SHATTER - 0.08 ? 5 : f < 2 ? f : 2 + (Math.floor(t * 10 + x / TILE) % 3), x, y: sp.fl });
        } else {
          // What it leaves: white lace held for CRUST_HOLD s, then going back to vapour frame by frame and fading out.
          const u = a - SHATTER;
          const f = u < CRUST_HOLD / 2 ? 0 : u < CRUST_HOLD ? 1 : Math.min(5, 2 + Math.floor((u - CRUST_HOLD) / 0.4));
          out.push({ anim: 'rime.crust', f, x, y: sp.fl, alpha: 1 - ramp(a, s.life - 0.9, s.life) });
        }
      }
    for (const b of bells) {
      const hot = a >= b.at - 0.15 && a < b.at;
      // Its landing, marked from the first moment until it is down.
      if (a < b.at + FALL) out.push({ anim: 'rime.landmark', f: hot ? 4 : a < -s.wait + 0.12 ? 0 : 1 + (Math.floor(t * (6 + 10 * k)) % 3), x: b.x, y: b.fl });
    }
    bells.forEach((b, i) => {
      // They ring apart one after another, SHATTER_STEP s between (it no longer hurts: what stands is only glass).
      const u = a - SHATTER - SHATTER_STEP * i;
      if (u >= 0) {
        if (u < 0.4) out.push({ anim: 'rime.stem', f: 3, x: b.x, y: b.fl - 44 - 900 * u * u - 60 * u });
        out.push({ anim: 'rime.shatter', f: frameAt(u, 16), x: b.x, y: b.fl, alpha: 1 - ramp(a, s.life - 0.8, s.life) });
        return;
      }
      // The bells come down out of the dark from 40 % of the warning, then hang swaying over their marks.
      const come = a < 0 ? ramp(k, 0.4, 0.62) : 1;
      if (come <= 0) return;
      const m = mouth(b, a) + 120 * (1 - come) ** 2;
      const hanging = a < b.at;
      const sway = hanging ? Math.round(Math.sin(t * 2.6 + b.x * 0.05) * 1.5) : 0;
      const x = b.x + sway;
      const y = b.fl - m;
      const land = a - b.at - FALL;
      const f = hanging ? (a >= b.at - 0.15 ? 3 : [0, 1, 2, 1][Math.floor(t * 6 + b.x * 0.1) % 4]!)
        : land < 0 ? 4 : land < 0.07 ? 5 : land < 0.2 ? 6 : 7 + (Math.floor(t * 4 + b.x * 0.03) % 2);
      // The stem sways, and now and then twitches (its frame 4); once the bell is down it is drawn taut.
      out.push({ anim: 'rime.stem', f: hanging ? [0, 1, 2, 1, 4, 1][Math.floor(t * 5 + b.x * 0.07) % 6]! : 3, x, y: y - 44 });
      out.push({ anim: 'rime.bell', f, x, y });
    });
    return out;
  },

  light: (s, a) => {
    const q = s.q ?? [];
    const out: [number, number, number, number][] = [];
    for (const b of bellsOf(q)) if (a < SHATTER + 0.4) out.push([b.x, b.fl - mouth(b, Math.max(a, 0)) - 14, 34, a >= SHATTER ? 0.8 * (1 - (a - SHATTER) / 0.4) : 0.5]);
    if (a >= FROST_AT && a < SHATTER) for (const sp of spansOf(q)) out.push([(sp.a + sp.b) / 2, sp.fl - 6, Math.max(20, (sp.b - sp.a) / 2), 0.55]);
    return out;
  },

  sound: {
    // The stems letting down; her voice as the first lets go; glass biting the sand; her breath; the blood beads
    // bursting in the frost; the bells ringing apart.
    tell: 'bellChain',
    strike: 'chime',
    more: [
      { at: FALL, sfx: 'clang' },
      { at: STEP + FALL, sfx: 'clang' },
      { at: 2 * STEP + FALL, sfx: 'clang' },
      { at: FROST_AT, sfx: 'hiss' },
      { at: FROST_AT + 0.15, sfx: 'squelch' },
      { at: SHATTER, sfx: 'break' },
    ],
  },

  until: () => SHATTER,
};
