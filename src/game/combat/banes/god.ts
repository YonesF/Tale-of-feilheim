/**
 * The Devoured God's bane (T-165): what goes down. Its gag reflex made into a rite. Lipped mouths tear open in the sand
 * in a row, and between them others hang in the air, each sewn to one in the sand by a wet gut-cord that arches over;
 * the sun it ate is passed from mouth to mouth like a coal nobody can hold. One after another, from the boss's side,
 * a floor mouth heaves its lips up and nips, swallows, and is sewn shut; a lump of the sun climbs its cord; and its
 * hanging pair retches it up as a rope of burning bile that crowns on the sand somewhere else. A reading attack: the
 * bite is here, the burn is there, and the cord and the glowing lump say where and when. The sewn mouths are islands.
 *
 * What hurts: each floor mouth's risen lips for three frames (its boxes follow the lips: low and wide, tall, clamped),
 * and each air mouth's pour (the falling rope, then the rope and its splash dome, then the torn tail and the dome). The
 * hanging mouths, the cords, the travelling lump, the sewn mouths and the cooling crust are only to be looked at.
 */
import type { Box } from '../types.ts';
import { frameAt, part, ramp, roll, stand, type Bane, type Glyph } from '../bane.ts';

/** Between neighbouring mouths (px): floor and air mouths take turns along the row. */
const G = 40;
/** How many floor-and-air pairs, by rage; fewer if the room is too narrow. */
const PAIRS = [3, 3, 4];
/** Room kept between the outermost mouth and a wall (px). */
const EDGE = 24;
/**
 * Between one floor mouth's bite and the next (s). One pace at every rage, so the fixed sound cues (sound.more) land on
 * the real bites and pours; rage adds a fourth pair instead.
 */
const SP = 0.45;
/** One frame of a bite (s): low and wide, tall and gaping, clamped. Three frames in all. */
const BITE_FR = 0.08;
const BITE = 3 * BITE_FR;
/** Its boxes by frame, from the sand up: [w, h]. The lips drawn in god.maw frames 3 to 5. */
const BITE_BOX: readonly (readonly [number, number])[] = [[30, 10], [28, 18], [20, 18]];
/** From the bite until the swallowed lump leaves the floor mouth (s): once the clamp is over, so it is in one place only. */
const GULP = BITE;
/**
 * From each bite to its pour (s), whatever the cord: pours come in bite order, each this long after its own bite. A
 * long cord's lump simply climbs faster. The lump is swallowed into the sac SWALLOW before the pour.
 */
const RETCH_AT = 1.1;
const SWALLOW = 0.12;
/** One frame of a retch (s): four of the falling rope, two of the splash, one of the tail. */
const POUR_FR = 0.075;
const RETCH = 7 * POUR_FR;
/** Where the pour leaves the hanging lip (px over the sand); the mouth's centre hangs 92 up, its lips 84. */
const LIP = 86;
/** Half the falling rope's width (px): drawn about 13 wide. */
const ROPE = 6;
/** The splash dome's width (px): first as it crowns, then once it spreads; how tall; how much of the rope the tail keeps. */
const SPLASH = [30, 44];
const SPLASH_H = 10;
const TAIL = 40;
/** How long before its bite a floor mouth sucks its lips in (s), and its air mouth gags before the retch (s). */
const SUCK = 0.25;
const GAG = 0.3;
/** After the last pour, how long the sewn mouths and the crust stay (s): harmless, fading. */
const MAW_AFTER = 1.3;
const AIR_AFTER = 1.6;
/** When the warning's parts come in, as shares of it: floor mouths, air mouths, cords; and when it starts to pulse. */
const IN_MAW = 0.15;
const IN_AIR = [0.1, 0.3];
const IN_CORD = [0.2, 0.45];
const PULSE = 0.7;
/** How fast the bile drops slide down the marked columns (frames a second, four to a cycle). */
const DRIP_FPS = 10;

/**
 * Which air slot each floor slot is sewn to, by pairs: one table is drawn from three. Every cord reaches one slot over
 * (40 px) or three (120 px), and every table crosses at least two cords.
 */
const TABLES: readonly (readonly (readonly [number, number])[])[][] = [
  [],
  [[[0, 1]]],
  [[[0, 3], [2, 1]]],
  [
    [[0, 3], [2, 1], [4, 5]],
    [[0, 1], [2, 5], [4, 3]],
    [[0, 3], [2, 5], [4, 1]],
  ],
  [
    [[0, 3], [2, 1], [4, 7], [6, 5]],
    [[0, 1], [2, 5], [4, 3], [6, 7]],
    [[0, 3], [2, 5], [4, 1], [6, 7]],
  ],
];

/** The cords' spines, short (one slot) and long (three, running high and flat over the sac between), twins of god.mjs. */
const SPINE_SHORT: readonly (readonly [number, number])[] = [[0, -4], [1, -46], [4, -88], [12, -110], [22, -114], [28, -108], [30, -99]];
const SPINE_LONG: readonly (readonly [number, number])[] = [[0, -4], [1, -50], [4, -94], [12, -112], [28, -118], [60, -119], [88, -116], [103, -108], [110, -99]];
/** The cord's spine, the twin of cordAt() in scripts/banes/god.mjs: from the floor mouth up, over, into the sac's shoulder. */
function cordAt(D: number, u: number): [number, number] {
  const P = D > 60 ? SPINE_LONG : SPINE_SHORT, n = P.length - 1;
  const pt = (i: number): readonly [number, number] => P[Math.max(0, Math.min(n, i))]!;
  const s = Math.min(n - 1, Math.floor(u * n)), t = u * n - s;
  const p0 = pt(s - 1), p1 = pt(s), p2 = pt(s + 1), p3 = pt(s + 2);
  const c = (k: 0 | 1): number =>
    0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
  return [c(0), c(1)];
}
const smooth = (v: number): number => v * v * (3 - 2 * v);

interface Pair {
  xF: number;
  flF: number;
  xA: number;
  flA: number;
  /** Cord length in slots (1 or 3). */
  span: number;
  bite: number;
  /** When the lump leaves the floor mouth, when it is swallowed into the sac, and when the air mouth retches. */
  go: number;
  arrive: number;
  retch: number;
}

/** q: [role (0 floor mouths, 1 air mouths), pairs, then per pair: xF, flF, xA, flA, span, bite, carry]. */
function pairs(s: { q?: number[] }): Pair[] {
  const q = s.q ?? [];
  const n = q[1] ?? 0;
  const out: Pair[] = [];
  for (let k = 0; k < n; k++) {
    const [xF = 0, flF = 0, xA = 0, flA = 0, span = 1, bite = 0, carry = RETCH_AT - GULP] = q.slice(2 + 7 * k, 9 + 7 * k);
    out.push({ xF, flF, xA, flA, span, bite, go: bite + GULP, arrive: bite + GULP + carry - SWALLOW, retch: bite + GULP + carry });
  }
  return out;
}
const lastBite = (ps: Pair[]): number => Math.max(0, ...ps.map((p) => p.bite)) + BITE;
const lastPour = (ps: Pair[]): number => Math.max(0, ...ps.map((p) => p.retch)) + RETCH;

export const bane: Bane = {
  id: 'bane.god',
  kind: 'god',
  name: 'What goes down',
  tell: 1.1,
  make: (c) => {
    const rage = Math.max(0, Math.min(2, Math.round(c.rage)));
    const room = Math.floor(((c.r - c.l - 2 * EDGE) / G + 1) / 2);
    const n = Math.max(1, Math.min(PAIRS[rage]!, room));
    const span = (2 * n - 1) * G;
    const lo = c.l + EDGE + span / 2, hi = c.r - EDGE - span / 2;
    const c0 = lo > hi ? (c.l + c.r) / 2 : Math.max(lo, Math.min(hi, c.aim));
    const slot = (j: number): number => Math.round(c0 + c.dir * (j - (2 * n - 1) / 2) * G);
    const tables = TABLES[n]!;
    const table = tables[Math.min(tables.length - 1, Math.floor(roll(c.seed, 0) * tables.length))]!;
    const q: number[] = [0, n];
    table.forEach(([f, a], k) => {
      const xF = slot(f), xA = slot(a), sp = Math.abs(a - f);
      q.push(xF, c.floor(xF), xA, c.floor(xA), sp, k * SP, RETCH_AT - GULP);
    });
    const ps = pairs({ q });
    const end = lastPour(ps);
    const x0 = ps[0]!.xF;
    return [
      part(bane, { x: x0, y: c.floor(x0), life: end + MAW_AFTER, dmg: 1, q }),
      part(bane, { x: ps[0]!.xA, y: c.floor(ps[0]!.xA), life: end + AIR_AFTER, dmg: 1, ail: 'burn', q: [1, ...q.slice(1)] }),
    ];
  },
  until: (s) => ((s.q?.[0] ?? 0) === 0 ? lastBite(pairs(s)) : lastPour(pairs(s))),
  hurt: (s, a) => {
    if (a < 0) return [];
    const out: Box[] = [];
    const air = s.q?.[0] === 1;
    for (const p of pairs(s)) {
      if (!air) {
        const u = a - p.bite;
        if (u < 0 || u >= BITE) continue;
        const [w, h] = BITE_BOX[Math.min(2, Math.floor(u / BITE_FR))]!;
        out.push(stand(p.xF, p.flF, w, h));
        continue;
      }
      const u = a - p.retch;
      if (u < 0 || u >= RETCH) continue;
      const m = Math.min(6, Math.floor(u / POUR_FR));
      const top = p.flA - LIP;
      if (m < 4) out.push({ x: p.xA - ROPE, y: top, w: 2 * ROPE, h: (LIP * (m + 1)) / 4 });
      else if (m < 6) out.push({ x: p.xA - ROPE, y: top, w: 2 * ROPE, h: LIP - SPLASH_H }, stand(p.xA, p.flA, SPLASH[m - 4]!, SPLASH_H));
      else out.push({ x: p.xA - ROPE, y: p.flA - TAIL, w: 2 * ROPE, h: TAIL - SPLASH_H }, stand(p.xA, p.flA, SPLASH[1]!, SPLASH_H));
    }
    return out;
  },
  look: (s, a, t) => {
    const ps = pairs(s);
    const k = 1 + a / Math.max(0.01, s.wait);
    // In the warning's last share the marks pulse faster and faster; after the strike they keep its full pace.
    const hz = 5 + 7 * ramp(k, PULSE, 1);
    const pulse = k >= PULSE ? Math.floor(t * hz * 2) % 2 : 0;
    const out: Glyph[] = [];
    if (s.q?.[0] !== 1) {
      const end = lastPour(ps);
      for (const p of ps) {
        const u = a - p.bite;
        let f: number;
        let alpha = ramp(k, 0, IN_MAW);
        if (u < -SUCK) f = pulse;
        else if (u < 0) f = 2;
        else if (u < BITE) f = 3 + Math.floor(u / BITE_FR);
        else if (u < BITE + 0.5) f = 6;
        else if (a < end) f = 7;
        else {
          f = 8;
          alpha = 1 - ramp(a, end + 0.3, end + MAW_AFTER);
        }
        out.push({ anim: 'god.maw', f, x: p.xF, y: p.flF, alpha });
      }
      return out;
    }
    const cords: Glyph[] = [], mouths: Glyph[] = [], lumps: Glyph[] = [];
    // Bile drops slide down every marked column (four frames a cycle).
    const drip = Math.floor(t * DRIP_FPS) % 4;
    for (const [i, p] of ps.entries()) {
      // The cord: slithers out and up into its pair, twitching; swells ahead of the lump while it carries; slack, then
      // drawn back down, gone with its sac.
      let cf = Math.floor(t * 6 + i * 0.7) % 2, ca = 0.3 + 0.7 * ramp(k, IN_CORD[0]!, IN_CORD[1]!);
      if (a >= p.bite && a < p.arrive) cf = 2 + Math.min(3, Math.floor(4 * smooth(ramp(a, p.go, p.arrive))));
      else if (a >= p.retch) {
        cf = 6;
        ca = 1 - ramp(a, p.retch + RETCH, p.retch + RETCH + 1.0);
      }
      if (k >= IN_CORD[0]! && ca > 0)
        cords.push({ anim: p.span > 1 ? 'god.cord3' : 'god.cord1', f: cf, x: p.xF, y: p.flF, flip: p.xA < p.xF, alpha: ca });
      // The lump of sun climbing the cord: harmless, the fuse. Swallowed into the sac's shoulder as it gets there.
      if (a >= p.go && a < p.arrive) {
        const v = smooth(ramp(a, p.go, p.arrive));
        const [cx, cy] = cordAt(p.span * G, v);
        lumps.push({ anim: 'god.bolus', f: frameAt(a, 10), x: Math.round(p.xF + (p.xA < p.xF ? -cx : cx)), y: Math.round(p.flF + cy) });
      }
      // The air mouth: opens, drools over its marked column, flares white as it is next, gags round the lump, pours,
      // and then its sac sags, drops and rots away over the cooling crust.
      const u = a - p.retch;
      let f: number;
      let alpha = ramp(k, IN_AIR[0]!, IN_AIR[1]!);
      if (u < -GAG) f = drip + 4 * pulse;
      else if (a < p.arrive) f = 8;
      else if (u < 0) f = 9;
      else if (u < RETCH) f = 10 + Math.floor(u / POUR_FR);
      else {
        const d = u - RETCH;
        f = d < 0.35 ? 17 : d < 0.65 ? 18 : d < 1.0 ? 19 : 20;
        alpha = 1 - ramp(d, AIR_AFTER - 0.5, AIR_AFTER);
      }
      if (k >= IN_AIR[0]! && alpha > 0) mouths.push({ anim: 'god.gullet', f, x: p.xA, y: p.flA, alpha });
    }
    return [...cords, ...mouths, ...lumps];
  },
  light: (s, a) => {
    const out: [number, number, number, number][] = [];
    const k = 1 + a / Math.max(0.01, s.wait);
    for (const p of pairs(s)) {
      if (s.q?.[0] !== 1) {
        if (a < p.bite) out.push([p.xF, p.flF - 8, 18, 0.15 + 0.3 * Math.min(1, k)]);
        else if (a < p.bite + BITE) out.push([p.xF, p.flF - 12, 24, 0.6]);
        continue;
      }
      if (a >= p.go && a < p.arrive) {
        const [cx, cy] = cordAt(p.span * G, smooth(ramp(a, p.go, p.arrive)));
        out.push([p.xF + (p.xA < p.xF ? -cx : cx), p.flF + cy, 18, 0.8]);
      }
      const u = a - p.retch;
      if (u < 0) out.push([p.xA, p.flA - 92, 14, 0.2 + 0.2 * Math.min(1, k)]);
      else if (u < RETCH) out.push([p.xA, p.flA - 40, 40, 0.9]);
      else if (u < RETCH + 1) out.push([p.xA, p.flA - 4, 24, 0.35 * (1 - (u - RETCH))]);
    }
    return out;
  },
  // Wet mouths tearing open; the first bite; the next two bites; its voice as the first lump climbs; each of the first
  // three pours as it leaves the lip, and its bile hissing as it crowns on the sand. One pace at every rage, so they are
  // all exact; at rage 2 the fourth bite and pour have no cue of their own (the fourth hiss lands on its splash, and at
  // rages 0 and 1 on the third puddle's crust).
  sound: {
    tell: 'squelch',
    strike: 'mandible',
    more: [
      { at: 0.2, sfx: 'charge' },
      { at: SP, sfx: 'squelch' },
      { at: 2 * SP, sfx: 'squelch' },
      ...[0, 1, 2].map((k) => ({ at: RETCH_AT + k * SP, sfx: 'fire' as const })),
      ...[0, 1, 2, 3].map((k) => ({ at: RETCH_AT + k * SP + 4 * POUR_FR, sfx: 'hiss' as const })),
    ],
  },
};
